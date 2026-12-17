import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Check,
  CheckSquare,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Globe2,
  Hash,
  History,
  Infinity as InfinityIcon,
  Layers,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { collection, doc, limit, onSnapshot, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import { uploadCustomAsset } from '../lib/avatarUpload';
import {
  adminAssignUserCustomization,
  adminDeleteStoreCatalogItem,
  adminFindUserByIdNumber,
  adminResetUserCustomization,
  adminRevokePrivateFrameGrant,
  adminSavePrivateRoleTags,
  adminSeedPrivateOfficialFrames,
  adminStripUserFrameAndMedals,
  adminUpsertStoreCatalogItem,
} from '../lib/firestoreService';
import {
  DEFAULT_PRIVATE_ROLE_TAGS,
  getMergedPrivateFrames,
  getMergedPrivateRoleTags,
  getRarityBadgeStyle,
  getStoreFrameById,
  sanitizeAvatarCrop,
  sanitizeFrameCustom,
  subscribeLivePrivateRoleTags,
  subscribeLiveStoreCatalog,
  syncUserDecorations,
  type StoreDurationDays,
  type StoreFrameItem,
} from '../lib/storeCatalog';
import type {
  AvatarCropConfig,
  FrameCustomConfig,
  FrameEffectType,
  PrivateFrameGrant,
  PrivateRoleTagConfig,
  PublicProfile,
  StoreRarity,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { OrnateAvatarFrameSvg } from './StoreArtwork';

interface AdminPrivateFrameStoreProps {
  adminProfile: PublicProfile;
  users: PublicProfile[];
  onFeedback: (msg: string) => void;
}

type PrivateStoreSubTab = 'send' | 'tags' | 'catalog' | 'history';
type StudioPanelTab = 'frame' | 'crop';

const RARITY_OPTIONS: StoreRarity[] = ['RARE', 'EPIC', 'LEGENDARY', 'MYTHIC'];

const DURATION_OPTIONS: { days: StoreDurationDays; label: string }[] = [
  { days: 7, label: '7 Days' },
  { days: 30, label: '30 Days' },
  { days: 90, label: '90 Days' },
  { days: 365, label: '1 Year' },
  { days: 0, label: 'Permanent' },
];

const EFFECT_OPTIONS: { value: FrameEffectType; label: string }[] = [
  { value: 'spin_halo', label: 'Spinning Halo' },
  { value: 'pulse_glow', label: 'Pulse Glow' },
  { value: 'rainbow_shimmer', label: 'Rainbow Shimmer' },
  { value: 'sparkle_orbit', label: 'Sparkle Orbit' },
  { value: 'float_breath', label: 'Float Breath' },
  { value: 'none', label: 'Static (None)' },
];

const DEFAULT_CROP: AvatarCropConfig = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  sizePct: 100,
};

const DEFAULT_FRAME_CFG: FrameCustomConfig = {
  frameScale: 1.44,
  offsetX: 0,
  offsetY: 0,
  innerPhotoScale: 92,
  rotationDeg: 0,
  effect: 'spin_halo',
  glowIntensity: 78,
  accentHex: '#10B981',
  secondaryHex: '#FACC15',
  customImageUrl: '',
};

function getRoleBadgeClass(role: string): string {
  const lower = role.toLowerCase();
  if (lower.includes('support')) return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40';
  if (lower.includes('country')) return 'bg-amber-500/20 text-amber-200 border-amber-400/50';
  if (lower.includes('official')) return 'bg-amber-500/25 text-[#FEF08A] border-[#FDE047]/55';
  if (lower.includes('bd')) return 'bg-purple-500/20 text-purple-200 border-purple-400/45';
  if (lower.includes('agency')) return 'bg-pink-500/20 text-pink-200 border-pink-400/45';
  if (lower.includes('admin') || lower.includes('founder')) {
    return 'bg-rose-500/20 text-rose-200 border-rose-400/50';
  }
  return 'bg-[#D4AF37]/20 text-[#FDE047] border-[#D4AF37]/45';
}

function getRoleIcon(role: string) {
  const lower = role.toLowerCase();
  if (lower.includes('support')) return <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />;
  if (lower.includes('country')) return <Globe2 className="w-3.5 h-3.5 text-amber-300" />;
  if (lower.includes('official')) return <BadgeCheck className="w-3.5 h-3.5 text-[#FDE047]" />;
  return <Crown className="w-3.5 h-3.5 text-[#FDE047]" />;
}

export function AdminPrivateFrameStore({
  adminProfile,
  users,
  onFeedback,
}: AdminPrivateFrameStoreProps) {
  const isAuthorizedAdmin =
    adminProfile.globalRole === 'admin' || adminProfile.globalRole === 'moderator';

  const [subTab, setSubTab] = useState<PrivateStoreSubTab>('send');
  const [studioTab, setStudioTab] = useState<StudioPanelTab>('frame');
  const [catalogTick, setCatalogTick] = useState(0);
  const [roleTagsTick, setRoleTagsTick] = useState(0);
  const [tagsDraft, setTagsDraft] = useState<PrivateRoleTagConfig[]>(() =>
    getMergedPrivateRoleTags(true)
  );
  const [savingTags, setSavingTags] = useState(false);
  const [grants, setGrants] = useState<PrivateFrameGrant[]>([]);
  const [seeding, setSeeding] = useState(false);

  // Target user selection (supports single ID search + multi-user checkbox batch assignment)
  const [idQuery, setIdQuery] = useState('');
  const [searchingId, setSearchingId] = useState(false);
  const [recipient, setRecipient] = useState<PublicProfile | null>(null);
  const [selectedUsersMap, setSelectedUsersMap] = useState<Record<string, PublicProfile>>({});

  // Frame and Photo Fit live studio state
  const [selectedFrameId, setSelectedFrameId] = useState<string>('private_room_support');
  const [equipFrameNow, setEquipFrameNow] = useState(true);
  const [frameCfg, setFrameCfg] = useState<FrameCustomConfig>(() => ({ ...DEFAULT_FRAME_CFG }));
  const [cropCfg, setCropCfg] = useState<AvatarCropConfig>(() => ({ ...DEFAULT_CROP }));
  const [saveCropOnAssign, setSaveCropOnAssign] = useState(true);

  const [sendDuration, setSendDuration] = useState<StoreDurationDays>(0);
  const [setOfficialTitle, setSetOfficialTitle] = useState(true);
  const [customRoleOverride, setCustomRoleOverride] = useState('');
  const [sendNote, setSendNote] = useState('');
  const [sending, setSending] = useState(false);
  const [stripping, setStripping] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ pct: number; label: string } | null>(null);
  const [localBanner, setLocalBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const studioFrameFileRef = useRef<HTMLInputElement | null>(null);

  // History filter state
  const [historySearch, setHistorySearch] = useState('');
  const [historyRoleFilter, setHistoryRoleFilter] = useState<string>('ALL');
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Vault Create / Edit Private Frame Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingExisting, setEditingExisting] = useState(false);
  const [formId, setFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formRole, setFormRole] = useState<string>('Room Support');
  const [formRarity, setFormRarity] = useState<StoreRarity>('MYTHIC');
  const [formAccentHex, setFormAccentHex] = useState('#10B981');
  const [formSecondaryHex, setFormSecondaryHex] = useState('#FACC15');
  const [formCustomImageUrl, setFormCustomImageUrl] = useState('');
  const [formIsPrivate, setFormIsPrivate] = useState(true);
  const [formIsActive, setFormIsActive] = useState(true);
  const [formSortOrder, setFormSortOrder] = useState('1');
  const [formFrameCfg, setFormFrameCfg] = useState<FrameCustomConfig>(() => ({ ...DEFAULT_FRAME_CFG }));
  const [savingVaultItem, setSavingVaultItem] = useState(false);
  const [uploadingVaultImg, setUploadingVaultImg] = useState(false);
  const vaultFileRef = useRef<HTMLInputElement | null>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setLocalBanner({ type, text });
    onFeedback(text);
    window.setTimeout(() => {
      setLocalBanner((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  useEffect(() => {
    syncUserDecorations(users);
  }, [users]);

  useEffect(() => {
    return subscribeLiveStoreCatalog(() => setCatalogTick((t) => t + 1));
  }, []);

  useEffect(() => {
    return subscribeLivePrivateRoleTags(() => {
      setRoleTagsTick((t) => t + 1);
      setTagsDraft(getMergedPrivateRoleTags(true));
    });
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'private_frame_grants'), limit(150));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PrivateFrameGrant)
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setGrants(list);
      },
      () => setGrants([])
    );
  }, []);

  // Watch live recipient profile updates
  useEffect(() => {
    if (!recipient?.uid) return;
    return onSnapshot(
      doc(db, 'public_profiles', recipient.uid),
      (snap) => {
        if (snap.exists()) {
          const updated = snap.data() as PublicProfile;
          syncUserDecorations(updated);
          setRecipient(updated);
        }
      },
      () => undefined
    );
  }, [recipient?.uid]);

  const hydrateStudioFromUser = (u: PublicProfile) => {
    if (u.avatarFrame && u.avatarFrame !== 'none') {
      setSelectedFrameId(u.avatarFrame);
      const spec = getStoreFrameById(u.avatarFrame);
      setFrameCfg(
        sanitizeFrameCustom({
          ...DEFAULT_FRAME_CFG,
          ...(spec?.frameConfig || {}),
          accentHex: spec?.accentHex || DEFAULT_FRAME_CFG.accentHex,
          secondaryHex: spec?.secondaryHex || DEFAULT_FRAME_CFG.secondaryHex,
          customImageUrl: spec?.customImageUrl || '',
          ...(u.frameCustom || {}),
        })
      );
    }
    setCropCfg(sanitizeAvatarCrop(u.avatarCrop || DEFAULT_CROP));
    if (u.customTitle) {
      setCustomRoleOverride(u.customTitle);
    }
  };

  // Auto-resolve exact ID match while typing
  useEffect(() => {
    const raw = idQuery.trim();
    const digits = raw.replace(/[^0-9]/g, '');
    if (!digits || digits.length < 3) return;
    if (recipient && formatDisplayId(recipient.yariId) === digits) return;

    const localExact = users.find((u) => formatDisplayId(u.yariId) === digits);
    if (localExact) {
      setRecipient(localExact);
      hydrateStudioFromUser(localExact);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const remote = await adminFindUserByIdNumber(raw);
        if (!cancelled && remote) {
          setRecipient(remote);
          hydrateStudioFromUser(remote);
        }
      } catch {
        // Ignore transient typing lookup errors
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [idQuery, users, recipient]);

  const privateFrames = useMemo(() => {
    void catalogTick;
    return getMergedPrivateFrames(true);
  }, [catalogTick]);

  const roleTags = useMemo(() => {
    void roleTagsTick;
    return getMergedPrivateRoleTags(true);
  }, [roleTagsTick]);

  const activeRoleTags = useMemo(
    () => roleTags.filter((t) => t.isActive !== false),
    [roleTags]
  );

  const selectedFrame = useMemo(
    () =>
      selectedFrameId === 'none'
        ? null
        : privateFrames.find((f) => f.id === selectedFrameId) || privateFrames[0] || null,
    [privateFrames, selectedFrameId]
  );

  const applyFramePresetToStudio = (frame: StoreFrameItem) => {
    setSelectedFrameId(frame.id);
    const isCustomArt = Boolean(frame.frameConfig?.customImageUrl || frame.customImageUrl);
    setFrameCfg(
      sanitizeFrameCustom({
        ...DEFAULT_FRAME_CFG,
        innerPhotoScale: isCustomArt ? 88 : 94,
        frameScale: isCustomArt ? 1.38 : 1.54,
        accentHex: frame.accentHex,
        secondaryHex: frame.secondaryHex,
        customImageUrl: frame.frameConfig?.customImageUrl || frame.customImageUrl || '',
        ...(frame.frameConfig || {}),
      })
    );
    if (!customRoleOverride.trim() && frame.exclusiveRole) {
      setCustomRoleOverride(frame.exclusiveRole);
    }
  };

  const activeGrantsCount = useMemo(
    () => grants.filter((g) => g.status === 'active').length,
    [grants]
  );

  const filteredGrants = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return grants.filter((g) => {
      if (historyRoleFilter !== 'ALL' && g.roleTag !== historyRoleFilter) return false;
      if (!q) return true;
      return (
        g.recipientName.toLowerCase().includes(q) ||
        formatDisplayId(g.recipientYariId).toLowerCase().includes(q) ||
        g.recipientYariId.toLowerCase().includes(q) ||
        g.frameName.toLowerCase().includes(q) ||
        g.roleTag.toLowerCase().includes(q)
      );
    });
  }, [grants, historySearch, historyRoleFilter]);

  const quickPickUsers = useMemo(() => {
    const q = idQuery.trim().toLowerCase();
    const digits = q.replace(/[^0-9]/g, '');
    if (!q) return users.slice(0, 14);
    return users
      .filter(
        (u) =>
          formatDisplayId(u.yariId).includes(digits || q) ||
          u.yariId.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [users, idQuery]);

  const selectedTargetsList = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    Object.values(selectedUsersMap).forEach((u) => map.set(u.uid, u));
    if (recipient) map.set(recipient.uid, recipient);
    return Array.from(map.values());
  }, [selectedUsersMap, recipient]);

  const toggleUserSelection = (u: PublicProfile) => {
    setSelectedUsersMap((prev) => {
      const next = { ...prev };
      if (next[u.uid]) {
        delete next[u.uid];
      } else {
        next[u.uid] = u;
      }
      return next;
    });
    setRecipient(u);
    setIdQuery(formatDisplayId(u.yariId));
    hydrateStudioFromUser(u);
  };

  const resolveUserFromQuery = async (rawInput: string): Promise<PublicProfile | null> => {
    const raw = rawInput.trim();
    if (!raw) return null;
    const digits = raw.replace(/[^0-9]/g, '');
    const qLower = raw.toLowerCase();

    if (digits) {
      const localExact = users.find((u) => formatDisplayId(u.yariId) === digits);
      if (localExact) return localExact;
      const remoteExact = await adminFindUserByIdNumber(raw);
      if (remoteExact) return remoteExact;
    }

    return (
      users.find(
        (u) =>
          formatDisplayId(u.yariId).toLowerCase() === qLower ||
          u.yariId.toLowerCase().includes(qLower) ||
          u.displayName.toLowerCase().includes(qLower)
      ) || null
    );
  };

  const handleFindById = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = idQuery.trim();
    if (!raw) {
      notify('err', 'Enter a DOSTI ID number (e.g. 100001) or tap users below.');
      return;
    }
    setSearchingId(true);
    try {
      const found = await resolveUserFromQuery(raw);
      if (found) {
        setRecipient(found);
        hydrateStudioFromUser(found);
        notify('ok', `Loaded ${found.displayName} (ID: ${formatDisplayId(found.yariId)}).`);
      } else {
        notify('err', `No user found with ID "${raw}".`);
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to search user ID.');
    } finally {
      setSearchingId(false);
    }
  };

  const handleStudioAssetUpload = async (file: File) => {
    setUploadProgress({ pct: 8, label: 'Preparing frame PNG/GIF...' });
    try {
      const url = await uploadCustomAsset(file, (pct, stage) => {
        setUploadProgress({ pct, label: stage });
      });
      setFrameCfg((prev) => ({
        ...prev,
        customImageUrl: url,
        innerPhotoScale: (prev.innerPhotoScale ?? 93) >= 93 ? 86 : (prev.innerPhotoScale ?? 86),
      }));
      notify('ok', 'Custom PNG/GIF frame artwork uploaded! Check live preview before saving.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadProgress(null);
    }
  };

  const handleAutoFitPhoto = () => {
    const isCustomArt = Boolean(frameCfg.customImageUrl || selectedFrame?.customImageUrl);
    setFrameCfg((prev) => ({
      ...prev,
      innerPhotoScale: isCustomArt ? 86 : 93,
      offsetX: 0,
      offsetY: 0,
    }));
    setCropCfg({ ...DEFAULT_CROP });
    notify('ok', 'Photo automatically centered and fitted inside frame.');
  };

  const handleSaveAndAssignCustomization = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      let targets = [...selectedTargetsList];
      const rawQuery = idQuery.trim();
      const queryDigits = rawQuery.replace(/[^0-9]/g, '');
      if (
        targets.length === 0 ||
        (targets.length === 1 &&
          recipient &&
          queryDigits &&
          formatDisplayId(recipient.yariId) !== queryDigits)
      ) {
        const resolved = await resolveUserFromQuery(rawQuery);
        if (resolved) {
          targets = [resolved];
          setRecipient(resolved);
        }
      }

      if (targets.length === 0) {
        notify('err', 'Select at least one user (or enter a DOSTI ID) before saving.');
        return;
      }

      const effectiveRole =
        customRoleOverride.trim() || selectedFrame?.exclusiveRole || 'Official';
      const cleanedFrameId = equipFrameNow && selectedFrame ? selectedFrame.id : 'none';

      const count = await adminAssignUserCustomization({
        adminProfile,
        targetProfiles: targets,
        frameId: cleanedFrameId,
        frameName: selectedFrame?.name || 'Custom Frame',
        equipFrame: equipFrameNow,
        frameCustom: equipFrameNow ? sanitizeFrameCustom(frameCfg) : null,
        avatarCrop: saveCropOnAssign ? sanitizeAvatarCrop(cropCfg) : undefined,
        medalCustom: null,
        customMedals: [],
        roleTag: effectiveRole,
        setOfficialTitle: setOfficialTitle && equipFrameNow,
        durationDays: sendDuration,
        note:
          sendNote.trim() ||
          `Private frame customization (${cleanedFrameId !== 'none' ? selectedFrame?.name : 'No Frame'})`,
      });

      if (recipient && targets.some((t) => t.uid === recipient.uid)) {
        setRecipient((prev) =>
          prev
            ? {
                ...prev,
                avatarFrame: cleanedFrameId,
                frameCustom: equipFrameNow ? sanitizeFrameCustom(frameCfg) : undefined,
                avatarCrop: saveCropOnAssign ? sanitizeAvatarCrop(cropCfg) : prev.avatarCrop,
                medalCustom: undefined,
                customMedals: [],
                customTitle: setOfficialTitle && equipFrameNow ? effectiveRole : prev.customTitle,
              }
            : null
        );
      }

      notify(
        'ok',
        `Saved & applied custom frame and photo fit permanently to ${count} ${
          count === 1 ? 'user' : 'users'
        }!`
      );
      setSendNote('');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to save customization.');
    } finally {
      setSending(false);
    }
  };

  const handleResetRecipientCustom = async (opts: {
    resetFrame?: boolean;
    resetCrop?: boolean;
  }) => {
    if (!recipient || stripping) return;
    setStripping(true);
    try {
      await adminResetUserCustomization(recipient.uid, opts);
      if (opts.resetFrame) {
        setSelectedFrameId('none');
        setFrameCfg({ ...DEFAULT_FRAME_CFG });
      }
      if (opts.resetCrop) {
        setCropCfg({ ...DEFAULT_CROP });
      }
      notify('ok', `Removed selected customizations from ${recipient.displayName}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to remove customization.');
    } finally {
      setStripping(false);
    }
  };

  const handleStripRecipientFrame = async () => {
    if (!recipient || stripping) return;
    setStripping(true);
    try {
      const res = await adminStripUserFrameAndMedals({
        targetUid: recipient.uid,
        removeFrame: true,
        removeAllMedals: false,
        clearTitle: true,
      });
      await adminResetUserCustomization(recipient.uid, {
        resetFrame: true,
        resetMedal: true,
        resetCrop: false,
      });
      setRecipient((prev) =>
        prev
          ? {
              ...prev,
              avatarFrame: res.avatarFrame,
              customTitle: res.customTitle,
              medals: res.medals,
              frameCustom: undefined,
              medalCustom: undefined,
              customMedals: [],
            }
          : null
      );
      notify('ok', `Removed Frame & Official Title from ${recipient.displayName}!`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to remove frame.');
    } finally {
      setStripping(false);
    }
  };

  const handleRevokeGrant = async (g: PrivateFrameGrant) => {
    if (revokingId) return;
    setRevokingId(g.id);
    try {
      await adminRevokePrivateFrameGrant({
        grantId: g.id,
        recipientUid: g.recipientUid,
        frameId: g.frameId,
        clearCustomTitle: true,
        removeRoleMedal: g.roleTag,
      });
      notify(
        'ok',
        `Revoked "${g.frameName}" from ${g.recipientName} (ID: ${formatDisplayId(g.recipientYariId)}).`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to revoke frame.');
    } finally {
      setRevokingId(null);
    }
  };

  // Vault Modal Openers & Handlers
  const openCreateModal = () => {
    setEditingExisting(false);
    setFormId(`private_${Date.now().toString(36).slice(-5)}`);
    setFormName('');
    setFormSubtitle('');
    setFormRole('Room Support');
    setFormRarity('MYTHIC');
    setFormAccentHex('#10B981');
    setFormSecondaryHex('#FACC15');
    setFormCustomImageUrl('');
    setFormIsPrivate(true);
    setFormIsActive(true);
    setFormSortOrder(String(privateFrames.length + 1));
    setFormFrameCfg({ ...DEFAULT_FRAME_CFG });
    setEditorOpen(true);
  };

  const openEditFrameModal = (frame: StoreFrameItem) => {
    setEditingExisting(true);
    setFormId(frame.id);
    setFormName(frame.name);
    setFormSubtitle(frame.subtitle);
    setFormRole(frame.exclusiveRole || 'Official');
    setFormRarity(frame.rarity);
    setFormAccentHex(frame.accentHex);
    setFormSecondaryHex(frame.secondaryHex);
    setFormCustomImageUrl(frame.customImageUrl || '');
    setFormIsPrivate(frame.isPrivate !== false);
    setFormIsActive(frame.isActive !== false);
    setFormSortOrder(String(frame.sortOrder ?? 1));
    setFormFrameCfg(
      sanitizeFrameCustom({
        ...DEFAULT_FRAME_CFG,
        accentHex: frame.accentHex,
        secondaryHex: frame.secondaryHex,
        customImageUrl: frame.customImageUrl || '',
        ...(frame.frameConfig || {}),
      })
    );
    setEditorOpen(true);
  };

  const handleUploadVaultArt = async (file: File) => {
    setUploadingVaultImg(true);
    setUploadProgress({ pct: 8, label: 'Uploading PNG/GIF...' });
    try {
      const url = await uploadCustomAsset(file, (pct, stage) => {
        setUploadProgress({ pct, label: stage });
      });
      setFormCustomImageUrl(url);
      setFormFrameCfg((prev) => ({
        ...prev,
        customImageUrl: url,
        innerPhotoScale: 86,
      }));
      notify('ok', 'Uploaded transparent PNG / GIF frame artwork!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingVaultImg(false);
      setUploadProgress(null);
    }
  };

  const handleSaveVaultItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      notify('err', 'Enter a Private Frame name.');
      return;
    }
    setSavingVaultItem(true);
    try {
      const savedId = await adminUpsertStoreCatalogItem({
        id: formId,
        itemType: 'frame',
        name: formName,
        subtitle:
          formSubtitle.trim() ||
          `Exclusive ${formRole.trim() || 'Official'} frame — Admin Private Vault`,
        arrivalPhrase: '',
        rarity: formRarity,
        price7d: 0,
        price30d: 0,
        pricePerm: 0,
        accentHex: formAccentHex,
        secondaryHex: formSecondaryHex,
        artType: 'dragon',
        customImageUrl: formCustomImageUrl,
        isActive: formIsActive,
        sortOrder: Number(formSortOrder) || 1,
        isPrivate: formIsPrivate,
        exclusiveRole: formRole.trim() || 'Official',
        frameConfig: sanitizeFrameCustom({
          ...formFrameCfg,
          accentHex: formAccentHex,
          secondaryHex: formSecondaryHex,
          customImageUrl: formCustomImageUrl,
        }),
      });
      setSelectedFrameId(savedId);
      setEditorOpen(false);
      notify(
        'ok',
        `Saved ${formIsPrivate ? 'Private' : 'Store'} Frame "${formName.trim()}"!`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to save frame.');
    } finally {
      setSavingVaultItem(false);
    }
  };

  const handleTogglePrivateFrameVisibility = async (frame: StoreFrameItem) => {
    try {
      await adminUpsertStoreCatalogItem({
        id: frame.id,
        itemType: 'frame',
        name: frame.name,
        subtitle: frame.subtitle,
        arrivalPhrase: '',
        rarity: frame.rarity,
        price7d: 0,
        price30d: 0,
        pricePerm: 0,
        accentHex: frame.accentHex,
        secondaryHex: frame.secondaryHex,
        artType: 'dragon',
        customImageUrl: frame.customImageUrl || '',
        isActive: frame.isActive === false,
        sortOrder: frame.sortOrder ?? 1,
        isPrivate: true,
        exclusiveRole: frame.exclusiveRole || 'Official',
        frameConfig: frame.frameConfig,
      });
      notify('ok', `${frame.name} is now ${frame.isActive === false ? 'ACTIVE' : 'HIDDEN'}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to update visibility.');
    }
  };

  const handleDeleteVaultItem = async (id: string, label: string, isFromDb?: boolean) => {
    if (isFromDb === false) {
      notify('err', 'Built-in official items can be edited or hidden instead of deleted.');
      return;
    }
    try {
      await adminDeleteStoreCatalogItem(id);
      notify('ok', `Deleted "${label}".`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to delete item.');
    }
  };

  const handleSyncPrivateDefaults = async () => {
    setSeeding(true);
    try {
      const added = await adminSeedPrivateOfficialFrames();
      notify(
        'ok',
        added > 0
          ? `Synced ${added} missing Official Private Frames & Tags to Firestore!`
          : 'All 10 Official Private Frames & 10 Role Tags are already synced in Firestore!'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to sync default private frames.');
    } finally {
      setSeeding(false);
    }
  };

  const handleAddRoleTagDraft = () => {
    const nextOrder = tagsDraft.length + 1;
    setTagsDraft((prev) => [
      ...prev,
      {
        id: `tag_custom_${Date.now().toString(36).slice(-4)}`,
        label: `Official Tag ${nextOrder}`,
        accentHex: '#FACC15',
        secondaryHex: '#10B981',
        isActive: true,
        sortOrder: nextOrder,
      },
    ]);
  };

  const handleUpdateRoleTagDraft = (
    idx: number,
    patch: Partial<PrivateRoleTagConfig>
  ) => {
    setTagsDraft((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveRoleTagDraft = (idx: number) => {
    if (tagsDraft.length <= 1) {
      notify('err', 'At least 1 role tag must remain.');
      return;
    }
    setTagsDraft((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAllRoleTags = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingTags(true);
    try {
      const saved = await adminSavePrivateRoleTags(tagsDraft);
      setTagsDraft(saved);
      notify('ok', `Saved ${saved.length} editable Official Role Tags permanently to Firestore!`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to save role tags.');
    } finally {
      setSavingTags(false);
    }
  };

  if (!isAuthorizedAdmin) {
    return (
      <div className="rounded-3xl bg-[#120F1C] border border-rose-500/35 p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-rose-400 mx-auto" />
        <p className="text-base font-extrabold text-white">Admin Access Required</p>
        <p className="text-xs text-[#A59BBF]">
          Private frames and custom avatar decorations can only be created, edited, and assigned by DOSTI Admins.
        </p>
      </div>
    );
  }

  const previewUser = recipient || adminProfile;
  const previewFrameId = equipFrameNow && selectedFrame ? selectedFrame.id : 'none';
  const previewRoleLabel =
    customRoleOverride.trim() || selectedFrame?.exclusiveRole || 'Official';

  return (
    <div className="space-y-5">
      {/* Hidden Upload Input for Studio */}
      <input
        ref={studioFrameFileRef}
        type="file"
        accept="image/png,image/webp,image/gif"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleStudioAssetUpload(f);
        }}
        className="hidden"
      />

      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1C1233] via-[#130D24] to-[#0B0914] border border-[#FDE047]/30 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 via-sky-400 to-[#FACC15] flex items-center justify-center text-[#0A0812] shadow-lg shrink-0">
              <Lock className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2 flex-wrap">
                Private Frame Store
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-extrabold text-emerald-300">
                  PRIVATE BY DEFAULT · ADMIN ONLY
                </span>
              </h2>
              <p className="text-xs text-[#A59BBF]">
                Customize PNG/GIF frames, photo auto-fit &amp; crop, and animated effects — preview across all screens &amp; assign to single or multiple users.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSyncPrivateDefaults()}
              className="min-h-[38px] px-3 rounded-xl bg-white/[0.06] border border-white/15 text-xs font-bold text-[#FEF08A] hover:bg-white/10 disabled:opacity-50"
            >
              {seeding ? 'Syncing...' : 'Sync Official Set'}
            </button>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 text-[#081018] text-xs font-black inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              New Private Frame
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 rounded-2xl bg-black/50 border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setSubTab('send')}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'send'
                ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 text-[#051817]'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Studio &amp; Assign</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('tags')}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'tags'
                ? 'bg-gradient-to-r from-sky-400 to-indigo-400 text-[#061224]'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Tags ({roleTags.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('catalog')}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'catalog'
                ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A1002]'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Frames ({privateFrames.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`min-h-[40px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'history'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Sent ({activeGrantsCount})</span>
          </button>
        </div>

        {uploadProgress && (
          <div className="rounded-2xl bg-[#0D0A18] border border-sky-400/40 px-4 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-sky-200">
              <span>{uploadProgress.label}</span>
              <span className="font-mono">{uploadProgress.pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all"
                style={{ width: `${uploadProgress.pct}%` }}
              />
            </div>
          </div>
        )}

        {localBanner && (
          <div
            className={`rounded-2xl border px-3.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${
              localBanner.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
            }`}
          >
            <span>{localBanner.text}</span>
            <button
              type="button"
              onClick={() => setLocalBanner(null)}
              className="text-xs opacity-75 hover:opacity-100 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* ==================== TAB 1: STUDIO CUSTOMIZATION & MULTI-USER ASSIGN ==================== */}
      {subTab === 'send' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT COLUMN: Step 1 Target Users + Step 2 Full Customizer */}
          <div className="lg:col-span-7 space-y-4">
            {/* Step 1: Select Single or Multiple Recipients */}
            <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Hash className="w-4 h-4 text-emerald-400" />
                  1. Select User(s) by ID or Multi-Select
                </h3>
                {selectedTargetsList.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-black text-emerald-200 inline-flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {selectedTargetsList.length} Selected
                    </span>
                    {Object.keys(selectedUsersMap).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedUsersMap({})}
                        className="text-[11px] font-bold text-rose-300 hover:underline"
                      >
                        Clear Batch
                      </button>
                    )}
                  </div>
                )}
              </div>

              <form onSubmit={(e) => void handleFindById(e)} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#9C92B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={idQuery}
                    onChange={(e) => setIdQuery(e.target.value)}
                    placeholder="Search DOSTI ID (e.g. 100001) or name..."
                    className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#09070F] border border-white/15 text-sm font-mono text-white placeholder:font-sans placeholder-[#7B7294] focus:outline-none focus:border-emerald-400/70"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searchingId}
                  className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 text-[#041819] text-xs font-black shrink-0 disabled:opacity-50"
                >
                  {searchingId ? 'Finding...' : 'Find ID'}
                </button>
              </form>

              {/* Multi-select User Pills */}
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                {quickPickUsers.map((u) => {
                  const inBatch = Boolean(selectedUsersMap[u.uid]);
                  const isFocused = recipient?.uid === u.uid;
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      onClick={() => toggleUserSelection(u)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                        inBatch || isFocused
                          ? 'bg-emerald-500/20 border-emerald-400 text-white'
                          : 'bg-white/[0.03] border-white/10 text-[#CFC7E3] hover:bg-white/[0.08]'
                      }`}
                    >
                      {inBatch ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-white/30 shrink-0" />
                      )}
                      <span className="font-mono text-[#FDE047]">{formatDisplayId(u.yariId)}</span>
                      <span className="truncate max-w-[95px]">{u.displayName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Frame & Photo Crop Customizer Tabs */}
            <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FDE047]" />
                  2. Customize Frame &amp; Photo Fit
                </h3>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/50 border border-white/10 text-[11px] font-extrabold">
                  {(
                    [
                      { id: 'frame', label: 'Frame' },
                      { id: 'crop', label: 'Photo Fit' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setStudioTab(t.id)}
                      className={`px-3.5 py-1.5 rounded-lg transition ${
                        studioTab === t.id
                          ? 'bg-[#FDE047] text-[#1A1002]'
                          : 'text-[#A59BBF] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ---- STUDIO TAB A: FRAME CUSTOMIZATION ---- */}
              {studioTab === 'frame' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={equipFrameNow}
                        onChange={(e) => setEquipFrameNow(e.target.checked)}
                        className="w-4 h-4 accent-emerald-400"
                      />
                      <span>Equip Private Frame on User Avatar</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => studioFrameFileRef.current?.click()}
                      className="min-h-[34px] px-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload PNG / GIF Frame
                    </button>
                  </div>

                  {/* Frame Presets Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                    {privateFrames.map((frame) => {
                      const isSel = selectedFrame?.id === frame.id && equipFrameNow;
                      const roleLabel = frame.exclusiveRole || 'Official';
                      return (
                        <button
                          key={frame.id}
                          type="button"
                          onClick={() => {
                            setEquipFrameNow(true);
                            applyFramePresetToStudio(frame);
                          }}
                          className={`text-left rounded-2xl bg-gradient-to-b ${frame.cardBg} border p-2.5 flex flex-col items-center gap-1.5 transition ${
                            isSel
                              ? 'border-[#FDE047] ring-2 ring-[#FDE047]/35'
                              : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[9px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${getRoleBadgeClass(roleLabel)}`}
                          >
                            {getRoleIcon(roleLabel)}
                            <span className="truncate max-w-[85px]">{roleLabel}</span>
                          </span>
                          <div className="py-1.5">
                            <UserAvatar
                              name={previewUser.displayName}
                              avatarUrl={previewUser.avatarUrl}
                              avatarFrame={frame.id}
                              showMedalOverlay={false}
                              size="sm"
                            />
                          </div>
                          <p className="text-[11px] font-extrabold text-white text-center line-clamp-1">
                            {frame.name}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Frame Size, Position, Colors, Animation & Effects */}
                  <div className="rounded-2xl bg-[#09070F] border border-white/10 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#FDE047]">
                        Frame Size, Position, Color &amp; Effects
                      </span>
                      <button
                        type="button"
                        onClick={handleAutoFitPhoto}
                        className="text-[11px] font-bold text-emerald-300 hover:underline inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Auto-Fit Photo
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <div className="flex justify-between text-[#C9C0DC]">
                          <span>Frame Size</span>
                          <span className="font-mono text-[#FDE047]">
                            {(frameCfg.frameScale ?? 1.44).toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.85}
                          max={2.05}
                          step={0.02}
                          value={frameCfg.frameScale ?? 1.44}
                          onChange={(e) =>
                            setFrameCfg((p) => ({ ...p, frameScale: Number(e.target.value) }))
                          }
                          className="w-full accent-[#FDE047]"
                        />
                      </label>

                      <label className="space-y-1">
                        <div className="flex justify-between text-[#C9C0DC]">
                          <span>Inner Photo Fit</span>
                          <span className="font-mono text-emerald-300">
                            {frameCfg.innerPhotoScale ?? 92}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={65}
                          max={105}
                          step={1}
                          value={frameCfg.innerPhotoScale ?? 92}
                          onChange={(e) =>
                            setFrameCfg((p) => ({
                              ...p,
                              innerPhotoScale: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-400"
                        />
                      </label>

                      <label className="space-y-1">
                        <div className="flex justify-between text-[#C9C0DC]">
                          <span>Frame Pos X</span>
                          <span className="font-mono">{frameCfg.offsetX ?? 0}%</span>
                        </div>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          step={1}
                          value={frameCfg.offsetX ?? 0}
                          onChange={(e) =>
                            setFrameCfg((p) => ({ ...p, offsetX: Number(e.target.value) }))
                          }
                          className="w-full accent-sky-400"
                        />
                      </label>

                      <label className="space-y-1">
                        <div className="flex justify-between text-[#C9C0DC]">
                          <span>Frame Pos Y</span>
                          <span className="font-mono">{frameCfg.offsetY ?? 0}%</span>
                        </div>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          step={1}
                          value={frameCfg.offsetY ?? 0}
                          onChange={(e) =>
                            setFrameCfg((p) => ({ ...p, offsetY: Number(e.target.value) }))
                          }
                          className="w-full accent-sky-400"
                        />
                      </label>

                      <label className="space-y-1">
                        <div className="flex justify-between text-[#C9C0DC]">
                          <span>Rotation</span>
                          <span className="font-mono">{frameCfg.rotationDeg ?? 0}°</span>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={5}
                          value={frameCfg.rotationDeg ?? 0}
                          onChange={(e) =>
                            setFrameCfg((p) => ({ ...p, rotationDeg: Number(e.target.value) }))
                          }
                          className="w-full accent-purple-400"
                        />
                      </label>

                      <label className="space-y-1">
                        <div className="flex justify-between text-[#C9C0DC]">
                          <span>Glow Intensity</span>
                          <span className="font-mono">{frameCfg.glowIntensity ?? 78}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={2}
                          value={frameCfg.glowIntensity ?? 78}
                          onChange={(e) =>
                            setFrameCfg((p) => ({
                              ...p,
                              glowIntensity: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-amber-400"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#A59BBF]">Animation Effect</label>
                        <select
                          value={frameCfg.effect || 'spin_halo'}
                          onChange={(e) =>
                            setFrameCfg((p) => ({
                              ...p,
                              effect: e.target.value as FrameEffectType,
                            }))
                          }
                          className="w-full min-h-[36px] px-2.5 rounded-xl bg-[#141024] border border-white/10 text-xs text-white"
                        >
                          {EFFECT_OPTIONS.map((ef) => (
                            <option key={ef.value} value={ef.value}>
                              {ef.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] text-[#A59BBF]">Primary Color</label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={frameCfg.accentHex || '#10B981'}
                            onChange={(e) =>
                              setFrameCfg((p) => ({ ...p, accentHex: e.target.value }))
                            }
                            className="w-9 h-9 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={frameCfg.accentHex || '#10B981'}
                            onChange={(e) =>
                              setFrameCfg((p) => ({ ...p, accentHex: e.target.value }))
                            }
                            className="flex-1 min-h-[36px] px-2 rounded-xl bg-[#141024] border border-white/10 text-xs font-mono text-white"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] text-[#A59BBF]">Secondary Color</label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={frameCfg.secondaryHex || '#FACC15'}
                            onChange={(e) =>
                              setFrameCfg((p) => ({ ...p, secondaryHex: e.target.value }))
                            }
                            className="w-9 h-9 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={frameCfg.secondaryHex || '#FACC15'}
                            onChange={(e) =>
                              setFrameCfg((p) => ({ ...p, secondaryHex: e.target.value }))
                            }
                            className="flex-1 min-h-[36px] px-2 rounded-xl bg-[#141024] border border-white/10 text-xs font-mono text-white"
                          />
                        </div>
                      </div>
                    </div>

                    {frameCfg.customImageUrl && (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px]">
                        <span className="text-emerald-300 truncate">
                          Custom PNG/GIF Frame Active
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFrameCfg((p) => ({ ...p, customImageUrl: '' }))
                          }
                          className="text-rose-300 font-bold hover:underline shrink-0"
                        >
                          Clear Image
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ---- STUDIO TAB B: PHOTO ZOOM, POSITION & CROP ---- */}
              {studioTab === 'crop' && (
                <div className="rounded-2xl bg-[#09070F] border border-white/10 p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveCropOnAssign}
                        onChange={(e) => setSaveCropOnAssign(e.target.checked)}
                        className="w-4 h-4 accent-emerald-400"
                      />
                      <span>Apply Photo Zoom, Position &amp; Crop Settings</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setCropCfg({ ...DEFAULT_CROP })}
                      className="text-xs font-bold text-[#FDE047] hover:underline inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset Center Fit
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    <label className="space-y-1">
                      <div className="flex justify-between text-[#C9C0DC]">
                        <span>Photo Zoom</span>
                        <span className="font-mono text-[#FDE047]">{cropCfg.zoom.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={2.6}
                        step={0.05}
                        value={cropCfg.zoom}
                        onChange={(e) =>
                          setCropCfg((p) => ({ ...p, zoom: Number(e.target.value) }))
                        }
                        className="w-full accent-[#FDE047]"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex justify-between text-[#C9C0DC]">
                        <span>Photo Fit Size %</span>
                        <span className="font-mono text-emerald-300">{cropCfg.sizePct}%</span>
                      </div>
                      <input
                        type="range"
                        min={68}
                        max={110}
                        step={1}
                        value={cropCfg.sizePct}
                        onChange={(e) =>
                          setCropCfg((p) => ({ ...p, sizePct: Number(e.target.value) }))
                        }
                        className="w-full accent-emerald-400"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex justify-between text-[#C9C0DC]">
                        <span>Photo Offset X (Left / Right)</span>
                        <span className="font-mono">{cropCfg.offsetX}%</span>
                      </div>
                      <input
                        type="range"
                        min={-45}
                        max={45}
                        step={1}
                        value={cropCfg.offsetX}
                        onChange={(e) =>
                          setCropCfg((p) => ({ ...p, offsetX: Number(e.target.value) }))
                        }
                        className="w-full accent-sky-400"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex justify-between text-[#C9C0DC]">
                        <span>Photo Offset Y (Up / Down)</span>
                        <span className="font-mono">{cropCfg.offsetY}%</span>
                      </div>
                      <input
                        type="range"
                        min={-45}
                        max={45}
                        step={1}
                        value={cropCfg.offsetY}
                        onChange={(e) =>
                          setCropCfg((p) => ({ ...p, offsetY: Number(e.target.value) }))
                        }
                        className="w-full accent-sky-400"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: LIVE MULTI-SCREEN PREVIEW + ASSIGN & REMOVE CONTROLS */}
          <form
            onSubmit={(e) => void handleSaveAndAssignCustomization(e)}
            className="lg:col-span-5 rounded-3xl bg-[#120F1C] border border-[#FDE047]/35 p-5 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#FDE047] flex items-center gap-1.5">
                <Layers className="w-4 h-4" />
                3. Live Multi-Screen Preview &amp; Save
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
                Real-Time Fit
              </span>
            </div>

            {/* SCREEN 1: Profile Hero Preview */}
            <div className="rounded-2xl bg-gradient-to-b from-[#1A242D] via-[#121620] to-[#0D0E16] border border-white/10 p-4 space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                Profile Hero Preview
              </p>
              <div className="flex items-center gap-4">
                <div className="py-2 pl-1 shrink-0">
                  <UserAvatar
                    name={previewUser.displayName}
                    avatarUrl={previewUser.avatarUrl}
                    avatarFrame={previewFrameId}
                    roleLabelOverride={previewRoleLabel}
                    avatarCrop={cropCfg}
                    frameCustom={frameCfg}
                    vipTier={previewUser.vipTier || 0}
                    size="xl"
                  />
                </div>
              </div>

              <div className="space-y-0.5">
                <p className="text-sm font-black text-white truncate">
                  {previewUser.displayName}
                </p>
                <p className="text-[11px] font-mono font-bold text-[#FDE047]">
                  id:{formatDisplayId(previewUser.yariId)} · Lv.{previewUser.level}
                </p>
              </div>
            </div>

            {/* SCREENS 2 & 3: Voice Room Mic Seat + DM Chat Row Previews */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#160D2B] border border-white/10 p-3 flex flex-col items-center gap-1.5">
                <p className="text-[9px] font-bold uppercase tracking-wider text-white/50">
                  Room Seat
                </p>
                <UserAvatar
                  name={previewUser.displayName}
                  avatarUrl={previewUser.avatarUrl}
                  avatarFrame={previewFrameId}
                  roleLabelOverride={previewRoleLabel}
                  avatarCrop={cropCfg}
                  frameCustom={frameCfg}
                  size="md"
                />
                <span className="text-[10px] font-bold text-white truncate max-w-full">
                  {previewUser.displayName}
                </span>
              </div>

              <div className="rounded-2xl bg-[#130E21] border border-white/10 p-3 flex flex-col justify-between gap-2">
                <p className="text-[9px] font-bold uppercase tracking-wider text-white/50">
                  Chat Row
                </p>
                <div className="flex items-center gap-2 min-w-0">
                  <UserAvatar
                    name={previewUser.displayName}
                    avatarUrl={previewUser.avatarUrl}
                    avatarFrame={previewFrameId}
                    avatarCrop={cropCfg}
                    frameCustom={frameCfg}
                    isOnline
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-white truncate">
                      {previewUser.displayName}
                    </p>
                    <p className="text-[9px] text-[#9C92B3] truncate">Online now</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Instant Removal Controls for Focused Recipient */}
            {recipient && (
              <div className="rounded-2xl bg-[#09070F] border border-white/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-white/90">
                    Active on ID {formatDisplayId(recipient.yariId)}
                  </span>
                  <button
                    type="button"
                    disabled={stripping}
                    onClick={() => void handleStripRecipientFrame()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-[10px] font-extrabold text-rose-100 transition disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove Frame &amp; Title
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  {recipient.avatarFrame && recipient.avatarFrame !== 'none' && (
                    <button
                      type="button"
                      disabled={stripping}
                      onClick={() => void handleResetRecipientCustom({ resetFrame: true })}
                      className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold"
                    >
                      Remove Frame
                    </button>
                  )}
                  {recipient.avatarCrop && (
                    <button
                      type="button"
                      disabled={stripping}
                      onClick={() => void handleResetRecipientCustom({ resetCrop: true })}
                      className="px-2 py-1 rounded-lg bg-white/10 text-white/80 font-bold"
                    >
                      Reset Photo Crop
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Validity, Role Override & Options */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#C9C0DC] block">Validity Duration</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 gap-1.5">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setSendDuration(opt.days)}
                    className={`min-h-[34px] px-2 rounded-xl text-[11px] font-extrabold border transition ${
                      sendDuration === opt.days
                        ? 'bg-[#FDE047] text-[#1A1002] border-[#FDE047]'
                        : 'bg-[#09070F] text-white/80 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-[#C9C0DC] block">
                  Quick Pick Official Tag ({activeRoleTags.length} available)
                </span>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                  {activeRoleTags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => {
                        setCustomRoleOverride(tag.label);
                        setFrameCfg((p) => ({
                          ...p,
                          accentHex: tag.accentHex,
                          secondaryHex: tag.secondaryHex,
                        }));
                      }}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition ${
                        customRoleOverride.trim().toLowerCase() === tag.label.toLowerCase()
                          ? 'bg-[#FDE047]/20 border-[#FDE047] text-[#FEF08A]'
                          : 'bg-[#09070F] border-white/10 text-white/80 hover:border-white/30'
                      }`}
                    >
                      {tag.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                maxLength={32}
                value={customRoleOverride}
                onChange={(e) => setCustomRoleOverride(e.target.value)}
                placeholder="Official Title (e.g. Room Support, Country Manager)"
                className="w-full min-h-[38px] px-3 rounded-xl bg-[#09070F] border border-white/10 text-white placeholder:text-[#6D6487]"
              />
              <input
                type="text"
                maxLength={160}
                value={sendNote}
                onChange={(e) => setSendNote(e.target.value)}
                placeholder="Admin Audit Note (optional)"
                className="w-full min-h-[38px] px-3 rounded-xl bg-[#09070F] border border-white/10 text-white placeholder:text-[#6D6487]"
              />
              <label className="flex items-center gap-2 text-white/85 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={setOfficialTitle}
                  onChange={(e) => setSetOfficialTitle(e.target.checked)}
                  className="w-4 h-4 accent-sky-400"
                />
                <span>Set Official Designation badge on profile</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-400 via-sky-400 to-[#FACC15] text-[#071117] text-sm font-black shadow-[0_8px_24px_rgba(16,185,129,0.3)] hover:brightness-105 active:scale-[0.99] transition disabled:opacity-45 flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>
                {sending
                  ? 'Saving & Assigning...'
                  : selectedTargetsList.length > 1
                    ? `Save & Assign to ${selectedTargetsList.length} Selected Users`
                    : recipient
                      ? `Save & Assign to ID ${formatDisplayId(recipient.yariId)}`
                      : idQuery.trim()
                        ? `Save & Assign to ID ${idQuery.trim()}`
                        : 'Select User ID First'}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* ==================== TAB 1B: EDITABLE ROLE TAGS (10+ TAGS) ==================== */}
      {subTab === 'tags' && (
        <form onSubmit={(e) => void handleSaveAllRoleTags(e)} className="space-y-4">
          <div className="rounded-3xl bg-[#120F1C] border border-sky-400/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                <Tag className="w-4 h-4 text-sky-400" />
                <span>Editable Official Role Tags ({tagsDraft.length})</span>
              </h3>
              <p className="text-xs text-[#A59BBF] mt-0.5">
                Edit any role tag name &amp; colors (Room Support, Official, Country Manager, BD, Agency, Super Admin, etc.) or add new tags — synced permanently to Firestore.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTagsDraft([...DEFAULT_PRIVATE_ROLE_TAGS])}
                className="min-h-[38px] px-3 rounded-xl bg-white/[0.06] border border-white/15 text-xs font-bold text-white/80 hover:bg-white/10"
              >
                Reset 10 Defaults
              </button>
              <button
                type="button"
                onClick={handleAddRoleTagDraft}
                className="min-h-[38px] px-3.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-xs font-extrabold text-sky-200 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Tag
              </button>
              <button
                type="submit"
                disabled={savingTags}
                className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-[#FACC15] text-[#071117] text-xs font-black disabled:opacity-50 inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                {savingTags ? 'Saving...' : 'Save All Tags'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {tagsDraft.map((tag, idx) => (
              <div
                key={`${tag.id}_${idx}`}
                className={`rounded-2xl bg-[#120F1C] border p-4 space-y-3 ${
                  tag.isActive === false ? 'border-white/10 opacity-65' : 'border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-mono text-[#9C92B3]">#{idx + 1}</span>
                    <span
                      className="px-2.5 py-0.5 rounded-lg text-[11px] font-black border"
                      style={{
                        backgroundColor: `${tag.accentHex}24`,
                        borderColor: `${tag.accentHex}88`,
                        color: tag.accentHex,
                      }}
                    >
                      {tag.label || `Tag ${idx + 1}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tag.isActive !== false}
                        onChange={(e) =>
                          handleUpdateRoleTagDraft(idx, { isActive: e.target.checked })
                        }
                        className="w-3.5 h-3.5 accent-emerald-400"
                      />
                      Active
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRemoveRoleTagDraft(idx)}
                      className="w-7 h-7 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                      aria-label={`Remove ${tag.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] text-[#A59BBF]">Tag Name</label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={tag.label}
                      onChange={(e) =>
                        handleUpdateRoleTagDraft(idx, { label: e.target.value })
                      }
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#09070F] border border-white/10 text-xs font-bold text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#A59BBF]">Order</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={tag.sortOrder}
                      onChange={(e) =>
                        handleUpdateRoleTagDraft(idx, {
                          sortOrder: Number(e.target.value) || idx + 1,
                        })
                      }
                      className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#09070F] border border-white/10 text-xs font-mono text-white text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#09070F] border border-white/10 text-[11px]">
                    <span className="text-white/70">Primary</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-white/60">{tag.accentHex}</span>
                      <input
                        type="color"
                        value={tag.accentHex}
                        onChange={(e) =>
                          handleUpdateRoleTagDraft(idx, { accentHex: e.target.value })
                        }
                        className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                      />
                    </div>
                  </label>
                  <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#09070F] border border-white/10 text-[11px]">
                    <span className="text-white/70">Secondary</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-white/60">{tag.secondaryHex}</span>
                      <input
                        type="color"
                        value={tag.secondaryHex}
                        onChange={(e) =>
                          handleUpdateRoleTagDraft(idx, { secondaryHex: e.target.value })
                        }
                        className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                      />
                    </div>
                  </label>
                </div>
              </div>
            ))}
          </div>
        </form>
      )}

      {/* ==================== TAB 2: PRIVATE VAULT (FRAMES ONLY) ==================== */}
      {subTab === 'catalog' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FDE047]" />
              <span>Private Frames ({privateFrames.length})</span>
            </h3>

            <button
              type="button"
              onClick={() => openCreateModal()}
              className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-[#FACC15] text-[#081018] text-xs font-black inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Create Private Frame
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {privateFrames.map((frame) => {
              const hidden = frame.isActive === false;
              const roleLabel = frame.exclusiveRole || 'Official';
              return (
                <div
                  key={frame.id}
                  className={`rounded-2xl bg-gradient-to-b ${frame.cardBg} border p-4 flex flex-col justify-between gap-3.5 ${
                    hidden ? 'border-white/10 opacity-60' : frame.borderClass
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="py-1 pl-1 shrink-0">
                      <UserAvatar
                        name={adminProfile.displayName}
                        avatarUrl={adminProfile.avatarUrl}
                        avatarFrame={frame.id}
                        roleLabelOverride={roleLabel}
                        size="lg"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[9px] font-black uppercase inline-flex items-center gap-1 ${getRoleBadgeClass(roleLabel)}`}
                        >
                          {getRoleIcon(roleLabel)}
                          {roleLabel}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(frame.rarity)}`}
                        >
                          {frame.rarity}
                        </span>
                        {hidden && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 text-[9px] font-bold">
                            HIDDEN
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-black text-white truncate">{frame.name}</p>
                      <p className="text-[11px] text-white/65 line-clamp-2">{frame.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        applyFramePresetToStudio(frame);
                        setEquipFrameNow(true);
                        setStudioTab('frame');
                        setSubTab('send');
                      }}
                      className="flex-1 min-h-[36px] rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 text-[#051817] text-xs font-black inline-flex items-center justify-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Customize &amp; Assign
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditFrameModal(frame)}
                      className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTogglePrivateFrameVisibility(frame)}
                      className="min-h-[36px] px-2.5 rounded-xl bg-white/[0.07] hover:bg-white/15 text-sky-200 flex items-center justify-center"
                    >
                      {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    {frame.isFromDb && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteVaultItem(frame.id, frame.name, frame.isFromDb)}
                        className="min-h-[36px] px-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SENT HISTORY & ACTIVE HOLDERS ==================== */}
      {subTab === 'history' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#9C92B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search sent frames by ID number, user name, or role..."
                className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#120F1C] border border-white/10 text-xs sm:text-sm text-white placeholder-[#7B7294]"
              />
            </div>

            <select
              value={historyRoleFilter}
              onChange={(e) => setHistoryRoleFilter(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-xs font-bold text-white"
            >
              <option value="ALL">All Official Roles ({grants.length})</option>
              {roleTags.map((r) => (
                <option key={r.id} value={r.label}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {filteredGrants.length === 0 ? (
            <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-8 text-center space-y-2">
              <UserCheck className="w-8 h-8 text-emerald-300 mx-auto opacity-80" />
              <p className="text-sm font-bold text-white">No Private Grants Recorded Yet</p>
              <p className="text-xs text-[#9C92B3]">
                Use &quot;Studio &amp; Assign&quot; to assign private frames to selected user IDs.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
              {filteredGrants.map((g) => {
                const isPerm = g.expiresAtMs === 0;
                const daysLeft = isPerm
                  ? 0
                  : Math.max(0, Math.ceil((g.expiresAtMs - Date.now()) / (24 * 60 * 60 * 1000)));
                const isRevoked = g.status === 'revoked';

                return (
                  <div
                    key={g.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isRevoked ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        name={g.recipientName}
                        avatarUrl={g.recipientAvatar}
                        avatarFrame={isRevoked ? 'none' : g.frameId}
                        size="md"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-extrabold text-white truncate">
                            {g.recipientName}
                          </p>
                          <span className="font-mono text-xs font-bold text-[#FDE047]">
                            ID: {formatDisplayId(g.recipientYariId)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-black ${getRoleBadgeClass(g.roleTag)}`}
                          >
                            {g.roleTag}
                          </span>
                          {isRevoked ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                              REVOKED
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold inline-flex items-center gap-0.5">
                              <Check className="w-3 h-3" />
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#C9C0DC] flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-white">{g.frameName}</span>
                          <span className="text-white/40">·</span>
                          <span className="inline-flex items-center gap-1 text-[#FDE047]">
                            {isPerm ? (
                              <>
                                <InfinityIcon className="w-3 h-3" /> Permanent
                              </>
                            ) : (
                              <>
                                <Clock className="w-3 h-3 text-sky-300" /> {daysLeft}d left
                              </>
                            )}
                          </span>
                          {g.note && (
                            <>
                              <span className="text-white/40">·</span>
                              <span className="text-[#9C92B3] truncate max-w-[220px]">{g.note}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {!isRevoked && (
                      <button
                        type="button"
                        disabled={revokingId === g.id}
                        onClick={() => void handleRevokeGrant(g)}
                        className="min-h-[36px] px-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {revokingId === g.id ? 'Revoking...' : 'Revoke'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== CREATE / EDIT PRIVATE FRAME MODAL ==================== */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !savingVaultItem && setEditorOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSaveVaultItem(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#151024] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400" />
                {editingExisting ? 'Edit Private Frame' : 'Create Private Frame'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Preview */}
            <div className="rounded-2xl bg-[#0A0714] border border-white/10 p-4 flex items-center gap-4">
              <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                <UserAvatar
                  name={adminProfile.displayName}
                  avatarUrl={adminProfile.avatarUrl}
                  avatarFrame={formId || 'private_custom'}
                  frameCustom={{
                    ...formFrameCfg,
                    accentHex: formAccentHex,
                    secondaryHex: formSecondaryHex,
                    customImageUrl: formCustomImageUrl,
                  }}
                  roleLabelOverride={formRole || 'Official'}
                  size="lg"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1 pl-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-black ${getRoleBadgeClass(formRole)}`}
                  >
                    {formRole || 'Official'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(formRarity)}`}
                  >
                    {formRarity}
                  </span>
                </div>
                <p className="text-sm font-black text-white truncate">
                  {formName || 'Private Frame Preview'}
                </p>
                <p className="text-[11px] text-emerald-300 flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  {formIsPrivate ? 'Private · Hidden from Public Store' : 'Visible in Public Store'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activeRoleTags.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setFormRole(preset.label);
                    setFormAccentHex(preset.accentHex);
                    setFormSecondaryHex(preset.secondaryHex);
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                    formRole === preset.label
                      ? `${getRoleBadgeClass(preset.label)} ring-1 ring-white/50`
                      : 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Name</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Country Manager Crown"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Rarity Tier</label>
                <select
                  value={formRarity}
                  onChange={(e) => setFormRarity(e.target.value as StoreRarity)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                >
                  {RARITY_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Primary Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={formAccentHex}
                    onChange={(e) => setFormAccentHex(e.target.value)}
                    className="w-10 h-10 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={formAccentHex}
                    onChange={(e) => setFormAccentHex(e.target.value)}
                    className="flex-1 min-h-[40px] px-2.5 rounded-xl bg-[#0B0913] border border-white/10 text-xs font-mono text-white"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Secondary Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={formSecondaryHex}
                    onChange={(e) => setFormSecondaryHex(e.target.value)}
                    className="w-10 h-10 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={formSecondaryHex}
                    onChange={(e) => setFormSecondaryHex(e.target.value)}
                    className="flex-1 min-h-[40px] px-2.5 rounded-xl bg-[#0B0913] border border-white/10 text-xs font-mono text-white"
                  />
                </div>
              </div>
            </div>

            {/* Transparent PNG / Animated GIF Upload */}
            <div className="space-y-1.5">
              <label className="text-xs text-[#B8AED0]">
                Transparent PNG or Animated GIF Artwork (Optional)
              </label>
              <input
                ref={vaultFileRef}
                type="file"
                accept="image/png,image/webp,image/gif"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadVaultArt(f);
                }}
                className="hidden"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={formCustomImageUrl}
                  onChange={(e) => setFormCustomImageUrl(e.target.value)}
                  placeholder="https://... or upload PNG/GIF"
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={uploadingVaultImg}
                  onClick={() => vaultFileRef.current?.click()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingVaultImg ? 'Uploading...' : 'PNG / GIF'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap pt-2">
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-emerald-300 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsPrivate}
                    onChange={(e) => setFormIsPrivate(e.target.checked)}
                    className="w-4 h-4 accent-emerald-400"
                  />
                  Private (Admin Only)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-white/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-4 h-4 accent-sky-400"
                  />
                  Active
                </label>
              </div>

              <button
                type="submit"
                disabled={savingVaultItem}
                className="min-h-[42px] px-6 rounded-xl bg-gradient-to-r from-emerald-400 via-sky-400 to-[#FACC15] text-[#071117] text-xs font-black disabled:opacity-50"
              >
                {savingVaultItem ? 'Saving...' : 'Save Frame'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
