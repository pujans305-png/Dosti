import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  BadgeCheck,
  Ban,
  Bot,
  CheckCircle2,
  Coins,
  CreditCard,
  Crown,
  Flag,
  Gem,
  Gift,
  Hash,
  Lock,
  Megaphone,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Upload,
  Users,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import { collection, doc, limit, onSnapshot, query } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import { uploadCustomAsset } from '../lib/avatarUpload';
import {
  fetchSystemHealthMetrics,
  getAutoHealHistory,
  runAutoHeal,
  subscribeAutoHealHistory,
  type AutoHealRecord,
  type SystemHealthMetrics,
} from '../lib/autoHealAi';
import {
  adminAdjustUserCoins,
  adminAdjustUserDiamonds,
  adminAssignSellerId,
  adminAssignUserSvip,
  adminCustomizeUserProfile,
  adminDeleteRoom,
  adminFindUserByIdNumber,
  adminRemoveUserMedals,
  adminResolveReport,
  adminRevokeSellerId,
  adminSaveSiteCustomization,
  adminSendCoinsByIdNumber,
  adminSetRoomStatus,
  adminSetUserBan,
  adminSetUserGlobalRole,
  adminStripUserFrameAndMedals,
  adminUpdateRoomNumber,
  adminUpdateSeller,
  adminUpdateUserIdNumber,
} from '../lib/firestoreService';
import {
  getMergedPrivateFrames,
  getMergedStoreFrames,
  subscribeLiveStoreCatalog,
} from '../lib/storeCatalog';
import type {
  AvatarFrameKey,
  CoinSeller,
  GiftCatalogItem,
  GlobalRole,
  ModerationReport,
  PublicProfile,
  RoomStatus,
  SiteCustomization,
  VoiceRoom,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { AdminStoreManager } from './AdminStoreManager';
import { AdminGiftManager } from './AdminGiftManager';
import { AdminBannerManager } from './AdminBannerManager';
import { AdminRocketManager } from './AdminRocketManager';
import { AdminCoinRateManager } from './AdminCoinRateManager';
import { AdminPrivateFrameStore } from './AdminPrivateFrameStore';
import { AdminSvipManager } from './AdminSvipManager';
import { AdminPaymentGatewayManager } from './AdminPaymentGatewayManager';

export type AdminSection =
  | 'users'
  | 'payment_gateway'
  | 'svip_panel'
  | 'private_frames'
  | 'coin_rates'
  | 'rocket'
  | 'banners'
  | 'store'
  | 'sellers'
  | 'customize'
  | 'rooms'
  | 'reports'
  | 'gifts'
  | 'ai_healer';

interface AdminDashboardScreenProps {
  adminProfile: PublicProfile;
  initialSection?: AdminSection;
  onBack: () => void;
}

const MEDAL_PRESETS = [
  'VIP King',
  'Official',
  'Verified',
  'Top Host',
  'Founder',
  'Queen',
  'DOSTI Star',
  'Legend',
];

export function AdminDashboardScreen({
  adminProfile,
  initialSection = 'users',
  onBack,
}: AdminDashboardScreenProps) {
  const { isSuperAdmin } = useAuth();
  const [section, setSection] = useState<AdminSection>(initialSection);
  const [users, setUsers] = useState<PublicProfile[]>([]);
  const [sellers, setSellers] = useState<CoinSeller[]>([]);
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [gifts, setGifts] = useState<GiftCatalogItem[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [remoteAdminMatches, setRemoteAdminMatches] = useState<PublicProfile[]>([]);
  const [catalogTick, setCatalogTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const liveFrameOptions = useMemo<{ key: AvatarFrameKey; label: string }[]>(() => {
    void catalogTick;
    const seen = new Set<string>(['none']);
    const list: { key: AvatarFrameKey; label: string }[] = [{ key: 'none', label: 'No Frame' }];
    [...getMergedStoreFrames(true), ...getMergedPrivateFrames(true)].forEach((f) => {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        list.push({
          key: f.id,
          label: f.isPrivate ? `${f.name} (Private)` : f.name,
        });
      }
    });
    return list;
  }, [catalogTick]);

  // Assign Seller ID form
  const [sellerUserUid, setSellerUserUid] = useState('');
  const [sellerCodeInput, setSellerCodeInput] = useState('');
  const [sellerBadgeInput, setSellerBadgeInput] = useState('LEADER');
  const [sellerCountryInput, setSellerCountryInput] = useState('India');
  const [sellerWhatsappInput, setSellerWhatsappInput] = useState('');
  const [sellerInitialCoins, setSellerInitialCoins] = useState('0');
  const [sellerBusy, setSellerBusy] = useState(false);

  // Coin / Diamond adjustment modal
  const [coinTarget, setCoinTarget] = useState<PublicProfile | null>(null);
  const [currencyMode, setCurrencyMode] = useState<'coins' | 'diamonds'>('coins');
  const [coinDelta, setCoinDelta] = useState('50000000');
  const [coinNote, setCoinNote] = useState('Admin promotional virtual coins');
  const [coinBusy, setCoinBusy] = useState(false);

  // Instant Send Coins by ID Number bar (own ID or any user ID)
  const [fastCoinIdInput, setFastCoinIdInput] = useState(() => formatDisplayId(adminProfile.yariId));
  const [fastCoinAmount, setFastCoinAmount] = useState('50000000');
  const [fastCoinNote, setFastCoinNote] = useState('');
  const [fastCoinBusy, setFastCoinBusy] = useState(false);

  // Per-User "Attach Anything" Customization Studio Modal
  const [customTarget, setCustomTarget] = useState<PublicProfile | null>(null);
  const [customYariId, setCustomYariId] = useState('');
  const [customName, setCustomName] = useState('');
  const [customLevel, setCustomLevel] = useState('1');
  const [customVipTier, setCustomVipTier] = useState('0');
  const [customVipDays, setCustomVipDays] = useState('30');
  const [customFrame, setCustomFrame] = useState<AvatarFrameKey>('none');
  const [customTitle, setCustomTitle] = useState('');
  const [customFamilyName, setCustomFamilyName] = useState('');
  const [customFamilyLevel, setCustomFamilyLevel] = useState('1');
  const [customCpPartner, setCustomCpPartner] = useState('');
  const [customMedals, setCustomMedals] = useState<string[]>([]);
  const [newMedalInput, setNewMedalInput] = useState('');
  const [customBusy, setCustomBusy] = useState(false);

  // Quick Modify Any User ID Number Studio & Modal
  const [lookupIdInput, setLookupIdInput] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [idEditTarget, setIdEditTarget] = useState<PublicProfile | null>(null);
  const [newIdInput, setNewIdInput] = useState('');
  const [idEditBusy, setIdEditBusy] = useState(false);

  // Modify Room ID Number Modal
  const [roomIdTarget, setRoomIdTarget] = useState<VoiceRoom | null>(null);
  const [newRoomIdInput, setNewRoomIdInput] = useState('');
  const [roomIdBusy, setRoomIdBusy] = useState(false);

  // App-Wide "App & Events" Customization Form
  const [homeBannerEnabled, setHomeBannerEnabled] = useState(false);
  const [homeBannerTitle, setHomeBannerTitle] = useState('');
  const [homeBannerSubtitle, setHomeBannerSubtitle] = useState('');
  const [homeBannerImageUrl, setHomeBannerImageUrl] = useState('');
  const [announcementText, setAnnouncementText] = useState('');
  const [profileEventEnabled, setProfileEventEnabled] = useState(true);
  const [profileEventLabel, setProfileEventLabel] = useState('Recharge Event');
  const [profileEventTarget, setProfileEventTarget] = useState<
    SiteCustomization['profileEventTarget']
  >('wallet');
  const [siteSaving, setSiteSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const bannerFileRef = useRef<HTMLInputElement | null>(null);
  const [aiHealLogs, setAiHealLogs] = useState<AutoHealRecord[]>(() => getAutoHealHistory());
  const [healthMetrics, setHealthMetrics] = useState<SystemHealthMetrics | null>(null);
  const [aiScanBusy, setAiScanBusy] = useState(false);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const unsubHeal = subscribeAutoHealHistory(() => {
      setAiHealLogs(getAutoHealHistory());
    });
    return unsubHeal;
  }, []);

  useEffect(() => {
    if (section !== 'ai_healer') return;
    let active = true;
    void fetchSystemHealthMetrics().then((m) => {
      if (active && m) setHealthMetrics(m);
    });
    return () => {
      active = false;
    };
  }, [section]);

  useEffect(() => {
    const unsubUsers = onSnapshot(
      query(collection(db, 'public_profiles'), limit(250)),
      (snap) => setUsers(snap.docs.map((d) => d.data() as PublicProfile)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'public_profiles')
    );

    const unsubRooms = onSnapshot(
      query(collection(db, 'rooms'), limit(200)),
      (snap) => setRooms(snap.docs.map((d) => d.data() as VoiceRoom)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'rooms')
    );

    const unsubReports = onSnapshot(
      query(collection(db, 'reports'), limit(100)),
      (snap) =>
        setReports(
          snap.docs
            .map((d) => d.data() as ModerationReport)
            .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports')
    );

    const unsubGifts = onSnapshot(
      query(collection(db, 'gifts_catalog'), limit(500)),
      (snap) =>
        setGifts(
          snap.docs
            .map((d) => d.data() as GiftCatalogItem)
            .sort((a, b) => a.sortOrder - b.sortOrder)
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'gifts_catalog')
    );

    const unsubSellers = onSnapshot(
      query(collection(db, 'sellers'), limit(100)),
      (snap) =>
        setSellers(
          snap.docs
            .map((d) => d.data() as CoinSeller)
            .sort((a, b) => (b.ordersCompleted || 0) - (a.ordersCompleted || 0))
        ),
      (err) => handleFirestoreError(err, OperationType.LIST, 'sellers')
    );

    const unsubSiteConfig = onSnapshot(
      doc(db, 'app_config', 'site_customization'),
      (snap) => {
        if (!snap.exists()) return;
        const cfg = snap.data() as SiteCustomization;
        setHomeBannerEnabled(Boolean(cfg.homeBannerEnabled));
        setHomeBannerTitle(cfg.homeBannerTitle || '');
        setHomeBannerSubtitle(cfg.homeBannerSubtitle || '');
        setHomeBannerImageUrl(cfg.homeBannerImageUrl || '');
        setAnnouncementText(cfg.announcementText || '');
        setProfileEventEnabled(Boolean(cfg.profileEventEnabled));
        setProfileEventLabel(cfg.profileEventLabel || 'Recharge Event');
        setProfileEventTarget(cfg.profileEventTarget || 'wallet');
      },
      () => undefined
    );

    const unsubStoreCatalog = subscribeLiveStoreCatalog(() => setCatalogTick((t) => t + 1));

    return () => {
      unsubUsers();
      unsubRooms();
      unsubReports();
      unsubGifts();
      unsubSellers();
      unsubSiteConfig();
      unsubStoreCatalog();
    };
  }, []);

  const sellerByUid = useMemo(() => {
    const map = new Map<string, CoinSeller>();
    for (const s of sellers) map.set(s.uid, s);
    return map;
  }, [sellers]);

  const userByUid = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    for (const u of users) map.set(u.uid, u);
    return map;
  }, [users]);

  useEffect(() => {
    const q = userSearch.trim();
    const digits = q.replace(/[^0-9]/g, '');
    if (!q || !digits) {
      setRemoteAdminMatches([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const found = await adminFindUserByIdNumber(q);
      if (!cancelled) {
        setRemoteAdminMatches(found ? [found] : []);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [userSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const digits = q.replace(/[^0-9]/g, '');
    const pool = new Map<string, PublicProfile>();
    for (const u of remoteAdminMatches) pool.set(u.uid, u);
    for (const u of users) {
      if (!pool.has(u.uid)) pool.set(u.uid, u);
    }
    const list = Array.from(pool.values());
    if (!q) return list;
    return list.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.yariId.toLowerCase().includes(q) ||
        formatDisplayId(u.yariId).toLowerCase().includes(q) ||
        (digits.length > 0 && formatDisplayId(u.yariId).includes(digits)) ||
        (u.familyName || '').toLowerCase().includes(q)
    );
  }, [users, remoteAdminMatches, userSearch]);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? null : p)), 4000);
  };

  const openCustomizeModal = (u: PublicProfile) => {
    setCustomTarget(u);
    setCustomYariId(formatDisplayId(u.yariId));
    setCustomName(u.displayName);
    setCustomLevel(String(u.level || 1));
    setCustomVipTier(String(u.vipTier || 0));
    setCustomVipDays('30');
    setCustomFrame(u.avatarFrame || 'none');
    setCustomTitle(u.customTitle || '');
    setCustomFamilyName(u.familyName || '');
    setCustomFamilyLevel(String(u.familyLevel || 1));
    setCustomCpPartner(u.cpPartnerName || '');
    setCustomMedals(u.medals ? [...u.medals] : []);
    setNewMedalInput('');
  };

  const openIdEditModal = (u: PublicProfile) => {
    setIdEditTarget(u);
    setNewIdInput(formatDisplayId(u.yariId));
  };

  const handleLookupById = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = lookupIdInput.trim().replace(/[^0-9]/g, '');
    if (!digits) {
      flash('Enter a current user ID number to find and modify.');
      return;
    }
    setLookupBusy(true);
    try {
      const localMatch = users.find((u) => formatDisplayId(u.yariId) === digits);
      const found = localMatch || (await adminFindUserByIdNumber(digits));
      if (!found) {
        flash(`No user found with ID number ${digits}.`);
        return;
      }
      openIdEditModal(found);
      setLookupIdInput('');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to find user ID.');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleSaveUserIdNumber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idEditTarget) return;
    setIdEditBusy(true);
    try {
      const saved = await adminUpdateUserIdNumber(idEditTarget.uid, newIdInput);
      flash(`Modified ${idEditTarget.displayName}'s ID number to ${saved}.`);
      setIdEditTarget(null);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to update ID number.');
    } finally {
      setIdEditBusy(false);
    }
  };

  const handleSaveRoomIdNumber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomIdTarget) return;
    setRoomIdBusy(true);
    try {
      const saved = await adminUpdateRoomNumber(roomIdTarget.id, newRoomIdInput);
      flash(`Modified room "${roomIdTarget.title}" ID to ${saved}.`);
      setRoomIdTarget(null);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to update room ID number.');
    } finally {
      setRoomIdBusy(false);
    }
  };

  const handleSaveUserCustomization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTarget) return;
    setCustomBusy(true);
    try {
      await adminCustomizeUserProfile(customTarget.uid, {
        yariId: customYariId,
        displayName: customName,
        level: Number(customLevel) || 1,
        vipTier: Number(customVipTier) || 0,
        vipDays: Number(customVipDays) || 30,
        avatarFrame: customFrame,
        customTitle,
        familyName: customFamilyName,
        familyLevel: customFamilyName.trim() ? Number(customFamilyLevel) || 1 : 0,
        cpPartnerName: customCpPartner,
        medals: customMedals,
      });
      flash(`Updated profile, badges & VIP settings for ${customName}.`);
      setCustomTarget(null);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to save user customization.');
    } finally {
      setCustomBusy(false);
    }
  };

  const toggleMedal = (label: string) => {
    const clean = label.trim().slice(0, 24);
    if (!clean) return;
    setCustomMedals((prev) =>
      prev.includes(clean) ? prev.filter((m) => m !== clean) : [...prev, clean].slice(0, 12)
    );
  };

  const handleQuickRemoveMedal = async (u: PublicProfile, medal?: string) => {
    try {
      await adminRemoveUserMedals(u.uid, medal);
      if (medal) {
        flash(`Instantly removed medal "${medal}" from ${u.displayName}.`);
      } else {
        flash(`Instantly removed all medals & title from ${u.displayName}.`);
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to remove medal.');
    }
  };

  const handleQuickRemoveFrame = async (u: PublicProfile) => {
    try {
      await adminStripUserFrameAndMedals({
        targetUid: u.uid,
        removeFrame: true,
        removeAllMedals: false,
        clearTitle: true,
      });
      flash(`Instantly removed Frame from ${u.displayName} (ID: ${formatDisplayId(u.yariId)}).`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to remove frame.');
    }
  };

  const prefillSellerFormForUser = (u: PublicProfile) => {
    const existing = sellerByUid.get(u.uid);
    setSellerUserUid(u.uid);
    setSellerCodeInput(
      existing?.sellerCode || `SID-${u.yariId.replace(/[^0-9]/g, '').slice(-4) || '1001'}`
    );
    setSellerBadgeInput(existing?.badgeLabel || 'LEADER');
    setSellerCountryInput(existing?.country || u.country || 'India');
    setSellerWhatsappInput(existing?.whatsappNumber || '');
    setSellerInitialCoins('0');
    setSection('sellers');
  };

  const handleAssignSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = userByUid.get(sellerUserUid);
    if (!target) {
      flash('Select a registered user first.');
      return;
    }
    setSellerBusy(true);
    try {
      await adminAssignSellerId({
        adminProfile,
        targetProfile: target,
        sellerCode: sellerCodeInput,
        badgeLabel: sellerBadgeInput,
        country: sellerCountryInput,
        whatsappNumber: sellerWhatsappInput,
        initialCoinStock: Number(sellerInitialCoins) || 0,
      });
      flash(
        `Assigned Official Seller ID ${sellerCodeInput.trim().toUpperCase()} to ${target.displayName}.`
      );
      setSellerUserUid('');
      setSellerCodeInput('');
      setSellerWhatsappInput('');
      setSellerInitialCoins('0');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to assign Seller ID.');
    } finally {
      setSellerBusy(false);
    }
  };

  const handleCoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coinTarget) return;
    const parsed = Number(coinDelta);
    if (!Number.isFinite(parsed) || parsed === 0) return;
    setCoinBusy(true);
    try {
      if (currencyMode === 'coins') {
        await adminAdjustUserCoins({
          adminProfile,
          targetProfile: coinTarget,
          deltaCoins: parsed,
          note: coinNote,
        });
        flash(
          `Updated ${coinTarget.displayName}'s Coins by ${parsed > 0 ? '+' : ''}${parsed.toLocaleString()}.`
        );
      } else {
        await adminAdjustUserDiamonds({
          adminProfile,
          targetProfile: coinTarget,
          deltaDiamonds: parsed,
          note: coinNote,
        });
        flash(
          `Updated ${coinTarget.displayName}'s Diamonds by ${parsed > 0 ? '+' : ''}${parsed.toLocaleString()}.`
        );
      }
      setCoinTarget(null);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Wallet adjustment failed.');
    } finally {
      setCoinBusy(false);
    }
  };

  const handleFastCoinSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.trunc(Number(fastCoinAmount));
    if (!fastCoinIdInput.trim()) {
      flash('Enter your own ID or any user ID number.');
      return;
    }
    if (!Number.isFinite(parsed) || parsed === 0) {
      flash('Enter a non-zero coin amount.');
      return;
    }
    setFastCoinBusy(true);
    try {
      const res = await adminSendCoinsByIdNumber({
        adminProfile,
        targetIdInput: fastCoinIdInput,
        deltaCoins: parsed,
        note: fastCoinNote || 'Admin instant coin credit',
      });
      flash(
        `${parsed > 0 ? 'Credited +' : 'Deducted -'}${res.actualAmount.toLocaleString()} coins to ${res.targetProfile.displayName} (ID: ${formatDisplayId(res.targetProfile.yariId)}) · New Balance: ${res.newBalance.toLocaleString()}`
      );
      setFastCoinNote('');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Instant coin credit failed.');
    } finally {
      setFastCoinBusy(false);
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingBanner(true);
    try {
      const url = await uploadCustomAsset(file);
      setHomeBannerImageUrl(url);
      flash('Banner image uploaded. Tap Save Live Changes to publish.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to upload banner image.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSiteSaving(true);
    try {
      await adminSaveSiteCustomization({
        homeBannerEnabled,
        homeBannerTitle,
        homeBannerSubtitle,
        homeBannerImageUrl,
        announcementText,
        profileEventEnabled,
        profileEventLabel,
        profileEventTarget,
      });
      flash('Live app banners, announcement & event badge saved for all users.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to save app customization.');
    } finally {
      setSiteSaving(false);
    }
  };

  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#120F1C] border border-white/[0.08] flex items-center justify-center text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">DOSTI Admin Panel</h1>
            <p className="text-xs text-[#9C92B3]">
              Attach VIP IDs, Medals, Frames, Family, Coins/Diamonds, Sellers & Live Banners
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#120F1C] border border-white/[0.08] overflow-x-auto">
          <button
            type="button"
            onClick={() => setSection('users')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'users' ? 'bg-[#7C3AED] text-white' : 'text-[#A59BBF]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Users ({users.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('svip_panel')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'svip_panel'
                ? 'bg-gradient-to-r from-[#D946EF] via-[#A855F7] to-[#FACC15] text-[#110818] font-black'
                : 'text-fuchsia-300'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>SVIP Panel (1–9)</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('private_frames')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'private_frames'
                ? 'bg-gradient-to-r from-emerald-400 via-sky-400 to-[#FACC15] text-[#071117] font-black'
                : 'text-emerald-300'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Private Frames</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('payment_gateway')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'payment_gateway'
                ? 'bg-gradient-to-r from-emerald-400 via-[#FACC15] to-amber-500 text-[#0B0812] font-black'
                : 'text-emerald-300'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Payment Gateway</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('coin_rates')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'coin_rates'
                ? 'bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#F59E0B] text-[#0B0812] font-black'
                : 'text-[#FDE047]'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Coin Rates</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('rocket')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'rocket'
                ? 'bg-gradient-to-r from-[#EA580C] via-[#F59E0B] to-[#FDE047] text-[#1A0D02] font-black'
                : 'text-amber-300'
            }`}
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>Rocket</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('banners')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'banners'
                ? 'bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#EA580C] text-[#1A0D02] font-black'
                : 'text-[#FDE047]'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Banners / Patti</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('store')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'store'
                ? 'bg-gradient-to-r from-[#38BDF8] to-[#7C3AED] text-white'
                : 'text-[#7DD3FC]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Store &amp; Bag</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('sellers')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'sellers' ? 'bg-[#D4AF37] text-[#0B0812]' : 'text-[#F3D27A]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Sellers ({sellers.filter((s) => s.isActive).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('customize')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'customize'
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812]'
                : 'text-[#F3D27A]'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>App & Events</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('rooms')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'rooms' ? 'bg-[#7C3AED] text-white' : 'text-[#A59BBF]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Rooms</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('reports')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'reports' ? 'bg-[#7C3AED] text-white' : 'text-[#A59BBF]'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Reports{openReportsCount > 0 ? ` (${openReportsCount})` : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('gifts')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'gifts'
                ? 'bg-gradient-to-r from-[#EC4899] to-[#F59E0B] text-white'
                : 'text-pink-300'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Gifts ({gifts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('ai_healer')}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
              section === 'ai_healer'
                ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 text-[#071117] font-black'
                : 'text-emerald-300'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Auto-Heal</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
          <p className="text-xs text-[#9C92B3]">Registered Users</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
            {users.length}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
          <p className="text-xs text-[#9C92B3]">Active Official Sellers</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#F3D27A] mt-1">
            {sellers.filter((s) => s.isActive).length}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
          <p className="text-xs text-[#9C92B3]">Active Rooms</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-emerald-300 mt-1">
            {rooms.filter((r) => r.status === 'active').length}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
          <p className="text-xs text-[#9C92B3]">Open Reports</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-rose-300 mt-1">
            {openReportsCount}
          </p>
        </div>
      </div>

      {toast && (
        <div className="sticky top-2 z-40 p-3.5 rounded-2xl bg-[#191428]/95 backdrop-blur border border-[#D4AF37]/50 text-sm font-semibold text-[#F3D27A] shadow-xl">
          {toast}
        </div>
      )}

      {/* SECTION: USERS (ID MODIFIER & ATTACH ANYTHING PER USER) */}
      {section === 'users' && (
        <div className="space-y-4">
          {/* Instant Send Coins to Any ID Number (Own ID or Any User ID) */}
          <form
            onSubmit={handleFastCoinSend}
            className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#1A1530] via-[#171229] to-[#23191A] border border-emerald-400/35 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-emerald-300 flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-[#F3D27A]" />
                  Instant Send Coins to Any ID (Own ID or Any User)
                </h2>
                <p className="text-xs text-[#B8AED0]">
                  Enter your own ID ({formatDisplayId(adminProfile.yariId)}) or any user&apos;s ID number for instant coin credit &amp; fast testing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFastCoinIdInput(formatDisplayId(adminProfile.yariId))}
                className="min-h-[32px] px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[11px] font-mono font-extrabold text-emerald-200"
              >
                Use My ID ({formatDisplayId(adminProfile.yariId)})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={fastCoinIdInput}
                onChange={(e) => setFastCoinIdInput(e.target.value)}
                placeholder={`User ID (e.g. ${formatDisplayId(adminProfile.yariId)})`}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0913] border border-white/15 text-sm font-mono font-bold text-[#F3D27A] placeholder:text-[#786E91]"
              />
              <input
                type="number"
                required
                value={fastCoinAmount}
                onChange={(e) => setFastCoinAmount(e.target.value)}
                placeholder="Coins (+ add / - deduct)"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0913] border border-white/15 text-sm font-mono font-bold text-white placeholder:text-[#786E91]"
              />
              <button
                type="submit"
                disabled={fastCoinBusy}
                className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-[#F3D27A] text-[#0B0812] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {fastCoinBusy ? 'Sending...' : 'Send Coins Instantly'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '+5 Cr', val: '50000000' },
                { label: '+10 Cr', val: '100000000' },
                { label: '+50 Cr', val: '500000000' },
                { label: '+100 Cr', val: '1000000000' },
                { label: '-5 Cr', val: '-50000000' },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setFastCoinAmount(p.val)}
                  className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-mono font-bold transition ${
                    fastCoinAmount === p.val
                      ? 'bg-[#F3D27A] text-[#0B0812]'
                      : 'bg-white/[0.07] hover:bg-white/[0.14] text-[#F3D27A]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <input
                type="text"
                maxLength={120}
                value={fastCoinNote}
                onChange={(e) => setFastCoinNote(e.target.value)}
                placeholder="Optional note (e.g. Fast test coins)"
                className="flex-1 min-w-[160px] min-h-[28px] px-3 rounded-lg bg-[#0B0913] border border-white/10 text-[11px] text-white placeholder:text-[#786E91]"
              />
            </div>
          </form>

          {/* Direct Modify Any ID Number Bar */}
          <form
            onSubmit={handleLookupById}
            className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#1A1330] via-[#151026] to-[#1D1528] border border-[#D4AF37]/35 flex flex-col md:flex-row md:items-center justify-between gap-3.5"
          >
            <div className="space-y-0.5">
              <h2 className="text-sm font-extrabold text-[#F3D27A] flex items-center gap-1.5">
                <Hash className="w-4 h-4" />
                Modify Any User ID Number
              </h2>
              <p className="text-xs text-[#B8AED0]">
                Enter any user&apos;s current ID number to assign a VIP / fancy ID (e.g. 1, 777, 334433, 888888) or click Edit ID below.
              </p>
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-56">
                <Search className="w-4 h-4 text-[#9C92B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={20}
                  value={lookupIdInput}
                  onChange={(e) => setLookupIdInput(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Enter current ID..."
                  className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#0B0913] border border-white/15 text-sm font-mono text-white placeholder:text-[#786E91]"
                />
              </div>
              <button
                type="submit"
                disabled={lookupBusy}
                className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-xs font-extrabold flex items-center gap-1.5 shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                {lookupBusy ? 'Finding...' : 'Find & Edit ID'}
              </button>
            </div>
          </form>

          <input
            type="search"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search user by name, ID number, or family..."
            className="w-full sm:max-w-md min-h-[44px] px-4 rounded-2xl bg-[#120F1C] border border-white/[0.08] text-sm text-white placeholder:text-[#786E91]"
          />

          <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
            {filteredUsers.map((u) => (
              <div
                key={u.uid}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    name={u.displayName}
                    avatarUrl={u.avatarUrl}
                    vipTier={u.vipTier}
                    avatarFrame={u.avatarFrame}
                    isOnline={u.isOnline}
                    size="md"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-white truncate">
                        {u.displayName} {u.isBanned ? '· BANNED' : ''}
                      </p>
                      {u.customTitle && (
                        <span className="px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[10px] font-bold text-[#F3D27A]">
                          {u.customTitle}
                        </span>
                      )}
                      {u.familyName && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-[10px] font-bold text-purple-200">
                          Lv.{u.familyLevel || 1} {u.familyName}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9C92B3] font-mono tabular-nums truncate">
                      ID: {formatDisplayId(u.yariId)} · Lv.{u.level} · SVIP {u.vipTier} · Role: {u.globalRole}
                      {u.medals && u.medals.length > 0 ? ` · ${u.medals.length} medals` : ''}
                    </p>
                    {((u.medals && u.medals.length > 0) ||
                      (u.avatarFrame && u.avatarFrame !== 'none')) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {u.avatarFrame && u.avatarFrame !== 'none' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-bold text-emerald-200">
                            <span>Frame: {u.avatarFrame.replace(/^private_/, '').replace(/_/g, ' ')}</span>
                            <button
                              type="button"
                              onClick={() => void handleQuickRemoveFrame(u)}
                              title="Remove Frame from ID"
                              aria-label={`Remove frame from ${u.displayName}`}
                              className="ml-0.5 w-4 h-4 rounded-full bg-rose-500/30 hover:bg-rose-500/55 text-rose-100 flex items-center justify-center transition"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        )}
                        {u.medals &&
                          u.medals.map((medal, idx) => (
                            <span
                              key={`${u.uid}-${medal}-${idx}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1C1630] border border-[#F3D27A]/45 text-[10px] font-bold text-[#F3D27A]"
                            >
                              <Award className="w-2.5 h-2.5" />
                              <span>{medal}</span>
                              <button
                                type="button"
                                onClick={() => void handleQuickRemoveMedal(u, medal)}
                                title={`Remove ${medal}`}
                                aria-label={`Remove medal ${medal} from ${u.displayName}`}
                                className="ml-0.5 w-4 h-4 rounded-full bg-rose-500/25 hover:bg-rose-500/50 text-rose-200 flex items-center justify-center transition"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          ))}
                        {u.medals && u.medals.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleQuickRemoveMedal(u)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/40 text-[10px] font-bold text-rose-200 transition"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                            Remove All Medals
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openIdEditModal(u)}
                    className="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit ID
                  </button>

                  <button
                    type="button"
                    onClick={() => openCustomizeModal(u)}
                    className="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Customize / Attach
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCoinTarget(u);
                      setCurrencyMode('coins');
                      setCoinDelta('50000000');
                      setCoinNote('Admin virtual coin grant');
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-xs font-semibold text-[#F3D27A] flex items-center gap-1.5"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    Coins / Gems
                  </button>

                  <button
                    type="button"
                    onClick={() => prefillSellerFormForUser(u)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                      sellerByUid.has(u.uid)
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-white/[0.05] border-white/10 text-[#D8D2E8] hover:text-white'
                    }`}
                  >
                    <BadgeCheck className="w-3.5 h-3.5" />
                    {sellerByUid.has(u.uid) ? sellerByUid.get(u.uid)?.sellerCode : 'Seller ID'}
                  </button>

                  <select
                    aria-label={`SVIP tier for ${u.displayName}`}
                    value={String(u.vipTier || 0)}
                    onChange={async (e) => {
                      const nextTier = Number(e.target.value) || 0;
                      try {
                        const res = await adminAssignUserSvip({
                          adminProfile,
                          targetIdInput: formatDisplayId(u.yariId) || u.yariId,
                          vipTier: nextTier,
                          days: 30,
                          syncMonthlyPointsToTier: false,
                        });
                        flash(
                          nextTier > 0
                            ? `Granted SVIP ${res.vipTier} (+ Bag Ride & Frame) to ${u.displayName}.`
                            : `Cleared SVIP tier for ${u.displayName}.`
                        );
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Unable to update SVIP tier.');
                      }
                    }}
                    className="min-h-[38px] px-2.5 rounded-xl bg-[#1A1330] border border-[#FACC15]/35 text-xs font-bold text-[#FDE047]"
                  >
                    <option value="0">SVIP 0</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => (
                      <option key={t} value={String(t)}>
                        SVIP {t}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Global role for ${u.displayName}`}
                    value={u.globalRole}
                    onChange={async (e) => {
                      await adminSetUserGlobalRole(u.uid, e.target.value as GlobalRole);
                      flash(`Updated ${u.displayName}'s role to ${e.target.value}.`);
                    }}
                    className="min-h-[38px] px-2.5 rounded-xl bg-[#0B0913] border border-white/10 text-xs text-white"
                  >
                    <option value="user">User</option>
                    <option value="moderator">Moderator</option>
                    <option value="admin">Admin</option>
                  </select>

                  {u.uid !== adminProfile.uid && (
                    <button
                      type="button"
                      onClick={async () => {
                        await adminSetUserBan(u.uid, !u.isBanned);
                        flash(`${u.isBanned ? 'Unbanned' : 'Banned'} ${u.displayName}.`);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                        u.isBanned
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-200'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {u.isBanned ? 'Unban' : 'Ban'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: SVIP 1-9 THRESHOLD & BAG CONTROL PANEL */}
      {section === 'svip_panel' && (
        <AdminSvipManager adminProfile={adminProfile} onFlash={flash} />
      )}

      {/* SECTION: PRIVATE OFFICIAL FRAME STORE (ROOM SUPPORT, OFFICIAL, COUNTRY MANAGER) */}
      {section === 'private_frames' && (
        <AdminPrivateFrameStore
          adminProfile={adminProfile}
          users={users}
          onFeedback={flash}
        />
      )}

      {/* SECTION: ONLINE PAYMENT GATEWAY & DIAMOND EXCHANGE ADMIN STUDIO */}
      {section === 'payment_gateway' && (
        <AdminPaymentGatewayManager adminProfile={adminProfile} onFlash={flash} />
      )}

      {/* SECTION: DYNAMIC COIN RATE & RECHARGE PACKAGE BALANCE ADMIN PANEL */}
      {section === 'coin_rates' && <AdminCoinRateManager onFlash={flash} />}

      {/* SECTION: 5-LEVEL ROCKET ADMIN PANEL (COINS, LOOT POOLS & LIVE ROOM CONTROL) */}
      {section === 'rocket' && (
        <AdminRocketManager
          adminProfile={adminProfile}
          rooms={rooms}
          onFlash={flash}
        />
      )}

      {/* SECTION: TOP PATTI & HIRING BANNER ADMIN STUDIO (BD HIRING, COIN SELLER HIRING) */}
      {section === 'banners' && <AdminBannerManager onFlash={flash} />}

      {/* SECTION: STORE & BAG ADMIN STUDIO (CUSTOM FRAMES, ENTRY RIDES & USER BAGS) */}
      {section === 'store' && (
        <AdminStoreManager
          adminProfile={adminProfile}
          users={users}
          onFeedback={flash}
        />
      )}

      {/* SECTION: APP & EVENTS CUSTOMIZATION (GLOBAL BANNERS, ANNOUNCEMENTS, FLOATING BADGE) */}
      {section === 'customize' && (
        <form
          onSubmit={handleSaveSiteConfig}
          className="p-5 sm:p-6 rounded-3xl bg-[#120F1C] border border-[#D4AF37]/30 space-y-5"
        >
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#F3D27A]" />
              Live App Banners, Announcements & Event Badges
            </h2>
            <p className="text-xs text-[#9C92B3] mt-0.5">
              Publish custom Home banners, ticker announcements, or Profile floating event buttons live for all DOSTI users.
            </p>
          </div>

          <input
            ref={bannerFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleBannerUpload(e)}
            className="hidden"
          />

          {/* 1. Live Global Announcement Bar */}
          <div className="p-4 rounded-2xl bg-[#0B0913] border border-white/[0.08] space-y-2">
            <label className="text-xs font-bold text-[#F3D27A] block">
              Home Top Announcement Notice (leave empty to hide)
            </label>
            <input
              type="text"
              maxLength={200}
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="e.g. Welcome to DOSTI! Official Coin Sellers are now live in Wallet."
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white"
            />
          </div>

          {/* 2. Custom Home Promo Banner */}
          <div className="p-4 rounded-2xl bg-[#0B0913] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-white">Custom Home Promo Banner</p>
                <p className="text-xs text-[#9C92B3]">
                  Appears first in the Home screen hero banner carousel
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F3D27A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={homeBannerEnabled}
                  onChange={(e) => setHomeBannerEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#D4AF37]"
                />
                Enabled
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Banner Title</label>
                <input
                  type="text"
                  maxLength={80}
                  value={homeBannerTitle}
                  onChange={(e) => setHomeBannerTitle(e.target.value)}
                  placeholder="Mega Recharge Event"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Banner Subtitle</label>
                <input
                  type="text"
                  maxLength={160}
                  value={homeBannerSubtitle}
                  onChange={(e) => setHomeBannerSubtitle(e.target.value)}
                  placeholder="Contact Official Sellers for instant coin top-ups"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#B8AED0]">Banner Image (Upload from Gallery or URL)</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={homeBannerImageUrl}
                  onChange={(e) => setHomeBannerImageUrl(e.target.value)}
                  placeholder="https://... or upload an image"
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white"
                />
                <button
                  type="button"
                  disabled={uploadingBanner}
                  onClick={() => bannerFileRef.current?.click()}
                  className="min-h-[42px] px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Upload className="w-4 h-4" />
                  {uploadingBanner ? 'Uploading...' : 'Upload Photo'}
                </button>
              </div>
              {homeBannerImageUrl && (
                <div className="mt-2 h-28 rounded-xl overflow-hidden border border-white/10">
                  <img
                    src={homeBannerImageUrl}
                    alt="Banner preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>
          </div>

          {/* 3. Profile Floating Event Badge */}
          <div className="p-4 rounded-2xl bg-[#0B0913] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-white">Profile Floating Event Badge</p>
                <p className="text-xs text-[#9C92B3]">
                  Customize the floating golden badge shown on the Me / Profile screen
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F3D27A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={profileEventEnabled}
                  onChange={(e) => setProfileEventEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#D4AF37]"
                />
                Show Badge
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Badge Label</label>
                <input
                  type="text"
                  maxLength={32}
                  value={profileEventLabel}
                  onChange={(e) => setProfileEventLabel(e.target.value)}
                  placeholder="Recharge Event"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Opens Screen On Tap</label>
                <select
                  value={profileEventTarget}
                  onChange={(e) =>
                    setProfileEventTarget(e.target.value as SiteCustomization['profileEventTarget'])
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white"
                >
                  <option value="wallet">Wallet & Official Sellers</option>
                  <option value="svip">SVIP Club</option>
                  <option value="rankings">Global Rankings</option>
                  <option value="home">Home Voice Rooms</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={siteSaving}
              className="min-h-[44px] px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-extrabold disabled:opacity-50"
            >
              {siteSaving ? 'Publishing...' : 'Save Live Changes'}
            </button>
          </div>
        </form>
      )}

      {/* SECTION: OFFICIAL SELLERS (ADMIN SELLER ID ASSIGNMENT) */}
      {section === 'sellers' && (
        <div className="space-y-5">
          <div className="p-5 rounded-3xl bg-[#120F1C] border border-[#D4AF37]/25 space-y-4">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <BadgeCheck className="w-5 h-5 text-[#F3D27A]" />
                Assign Official Seller ID
              </h2>
              <p className="text-xs text-[#9C92B3] mt-0.5">
                Only users with an active Seller ID appear in the Wallet Official Sellers list and can transfer virtual coins from their own coin stock.
              </p>
            </div>

            <form
              onSubmit={handleAssignSeller}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Select User</label>
                <select
                  required
                  value={sellerUserUid}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setSellerUserUid(uid);
                    const picked = userByUid.get(uid);
                    if (picked) {
                      const existing = sellerByUid.get(uid);
                      setSellerCodeInput(
                        existing?.sellerCode ||
                          `SID-${picked.yariId.replace(/[^0-9]/g, '').slice(-4) || '1001'}`
                      );
                      setSellerBadgeInput(existing?.badgeLabel || 'LEADER');
                      setSellerCountryInput(existing?.country || picked.country || 'India');
                      setSellerWhatsappInput(existing?.whatsappNumber || '');
                    }
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                >
                  <option value="">-- Choose Registered User --</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} (ID: {formatDisplayId(u.yariId)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Seller ID Code</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  value={sellerCodeInput}
                  onChange={(e) => setSellerCodeInput(e.target.value.toUpperCase())}
                  placeholder="SID-1001"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Badge Label</label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={sellerBadgeInput}
                  onChange={(e) => setSellerBadgeInput(e.target.value)}
                  placeholder="LEADER"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Region / Country</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={sellerCountryInput}
                  onChange={(e) => setSellerCountryInput(e.target.value)}
                  placeholder="India"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">WhatsApp Number (optional, digits)</label>
                <input
                  type="text"
                  maxLength={20}
                  value={sellerWhatsappInput}
                  onChange={(e) => setSellerWhatsappInput(e.target.value)}
                  placeholder="919876543210"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Initial Coin Stock (optional)</label>
                <input
                  type="number"
                  min={0}
                  max={100000000000}
                  value={sellerInitialCoins}
                  onChange={(e) => setSellerInitialCoins(e.target.value)}
                  placeholder="50000000"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-white"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={sellerBusy}
                  className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <BadgeCheck className="w-4 h-4" />
                  {sellerBusy ? 'Saving Seller ID...' : 'Assign Official Seller ID'}
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
            {sellers.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#9C92B3]">
                No Official Sellers assigned yet. Select a user above to issue their Seller ID.
              </div>
            ) : (
              sellers.map((s) => {
                const targetProfile = userByUid.get(s.uid);
                return (
                  <div
                    key={s.uid}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        name={targetProfile?.displayName || s.displayName}
                        avatarUrl={targetProfile?.avatarUrl || s.avatarUrl}
                        vipTier={targetProfile?.vipTier || 0}
                        avatarFrame={targetProfile?.avatarFrame}
                        isOnline={targetProfile?.isOnline || false}
                        size="md"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-white truncate">
                            {targetProfile?.displayName || s.displayName}
                          </p>
                          <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[10px] font-mono font-bold text-[#F3D27A]">
                            {s.sellerCode} · {s.badgeLabel}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              s.isActive
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {s.isActive ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="text-xs text-[#9C92B3] font-mono tabular-nums truncate">
                          {s.country || 'India'} · Orders: {s.ordersCompleted.toLocaleString()} · Sent:{' '}
                          {s.totalCoinsTransferred.toLocaleString()} coins
                          {s.whatsappNumber ? ` · WA: +${s.whatsappNumber}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {targetProfile && (
                        <button
                          type="button"
                          onClick={() => {
                            setCoinTarget(targetProfile);
                            setCurrencyMode('coins');
                            setCoinDelta('10000');
                            setCoinNote(`Official Seller stock top-up (${s.sellerCode})`);
                          }}
                          className="min-h-[36px] px-3 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-xs font-semibold text-[#F3D27A] flex items-center gap-1.5"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          Stock Coins
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdateSeller(s.uid, { isActive: !s.isActive });
                          flash(
                            `${s.displayName}'s Seller ID (${s.sellerCode}) ${
                              s.isActive ? 'paused' : 'activated'
                            }.`
                          );
                        }}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                          s.isActive
                            ? 'bg-amber-500/20 text-amber-200'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {s.isActive ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" />
                            Pause
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            Activate
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminRevokeSellerId(s.uid);
                          flash(`Revoked Seller ID ${s.sellerCode} from ${s.displayName}.`);
                        }}
                        aria-label={`Revoke Seller ID for ${s.displayName}`}
                        className="min-h-[36px] px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Revoke
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SECTION: ROOMS */}
      {section === 'rooms' && (
        <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
          {rooms.length === 0 ? (
            <p className="p-6 text-sm text-[#9C92B3]">No voice rooms created yet.</p>
          ) : (
            rooms.map((r) => (
              <div
                key={r.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{r.title}</p>
                  <p className="text-xs text-[#9C92B3] font-mono tabular-nums">
                    ID {r.roomNumber} · Host {r.hostName} · {r.maxSeats} mics · Status: {r.status}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setRoomIdTarget(r);
                      setNewRoomIdInput(r.roomNumber);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit ID
                  </button>
                  {(['active', 'closed', 'suspended'] as RoomStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={r.status === st}
                      onClick={async () => {
                        await adminSetRoomStatus(r.id, st);
                        flash(`Room "${r.title}" set to ${st}.`);
                      }}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold capitalize ${
                        r.status === st
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-white/[0.06] text-[#B8AED0] hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={async () => {
                      await adminDeleteRoom(r.id);
                      flash(`Deleted room "${r.title}".`);
                    }}
                    aria-label={`Delete room ${r.title}`}
                    title="Delete room permanently"
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION: REPORTS */}
      {section === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="p-8 rounded-3xl bg-[#120F1C] border border-white/[0.08] text-center text-sm text-[#9C92B3]">
              No user or room complaints filed yet.
            </div>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="p-5 rounded-2xl bg-[#120F1C] border border-white/[0.08] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-white">
                      {rep.targetType === 'room' ? 'Room' : 'User'}: {rep.targetName}
                    </p>
                    <p className="text-xs text-[#9C92B3]">
                      Reason: {rep.reason.replace('_', ' ')} · Filed by {rep.reporterName} · Status:{' '}
                      <span className="text-[#F3D27A] font-semibold">{rep.status}</span>
                    </p>
                  </div>
                </div>
                {rep.details && <p className="text-xs text-[#C7BFD9]">{rep.details}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  {(['reviewed', 'resolved', 'dismissed'] as ModerationReport['status'][]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={async () => {
                          await adminResolveReport(
                            rep.id,
                            st,
                            `Marked ${st} by ${adminProfile.displayName}`
                          );
                          flash(`Report marked ${st}.`);
                        }}
                        className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold capitalize ${
                          rep.status === st
                            ? 'bg-[#D4AF37] text-[#0B0812]'
                            : 'bg-white/[0.07] text-[#D8D2E8]'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION: GIFTS & CUSTOM CUSTOMER GIFT UPLOAD STUDIO */}
      {section === 'gifts' && (
        <AdminGiftManager
          adminProfile={adminProfile}
          gifts={gifts}
          isSuperAdmin={isSuperAdmin}
          onFeedback={flash}
        />
      )}

      {/* SECTION: GEMINI AI AUTO-HEAL & PRODUCTION CAPACITY GUARDIAN */}
      {section === 'ai_healer' && (
        <div className="space-y-4">
          <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#0E1E24] via-[#12162A] to-[#1A1330] border border-emerald-400/35 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                <Bot className="w-4 h-4" />
                <span>Gemini AI Auto-Heal Guardian</span>
              </div>
              <h2 className="text-xl font-extrabold text-white">
                Automatic Crash Prevention &amp; 1M+ Scale Health
              </h2>
              <p className="text-xs text-[#B8AED0]">
                Silently fixes corrupt cache, stalled gift queues, offline drops, and audio blocks automatically for every user.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={aiScanBusy}
                onClick={async () => {
                  setAiScanBusy(true);
                  try {
                    const [rec, metrics] = await Promise.all([
                      runAutoHeal('Manual Admin full-app health check & optimization', {
                        route: 'AdminDashboard/ai_healer',
                        context: `users:${users.length} rooms:${rooms.length} gifts:${gifts.length}`,
                        force: true,
                      }),
                      fetchSystemHealthMetrics(),
                    ]);
                    if (metrics) setHealthMetrics(metrics);
                    flash(`AI Guardian (${rec.source.toUpperCase()}): ${rec.fixSummary}`);
                  } finally {
                    setAiScanBusy(false);
                  }
                }}
                className="min-h-[42px] px-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 text-[#071117] text-xs font-extrabold flex items-center gap-1.5 shadow disabled:opacity-50"
              >
                <Wrench className="w-4 h-4" />
                <span>{aiScanBusy ? 'Scanning & Fixing...' : 'Run AI System Check & Auto-Fix'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const m = await fetchSystemHealthMetrics();
                  if (m) setHealthMetrics(m);
                  flash('Live server capacity metrics refreshed.');
                }}
                className="min-h-[42px] px-3.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Storage & Runtime Capacity Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
              <p className="text-xs text-[#9C92B3] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-300" />
                Upload MB Limits
              </p>
              <p className="font-mono text-sm font-extrabold text-white mt-1.5">
                Video {healthMetrics?.limits.videoMb ?? 250} MB
              </p>
              <p className="text-[11px] text-[#A59BBF] mt-0.5">
                Art {healthMetrics?.limits.assetMb ?? 45} MB · Photo {healthMetrics?.limits.avatarMb ?? 15} MB
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
              <p className="text-xs text-[#9C92B3]">Live Sync Capacity</p>
              <p className="font-mono text-sm font-extrabold text-[#F3D27A] mt-1.5">
                500 Gifts / 500 Store
              </p>
              <p className="text-[11px] text-[#A59BBF] mt-0.5">
                All users see identical live catalogs
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
              <p className="text-xs text-[#9C92B3]">Voice Server Load</p>
              <p className="font-mono text-sm font-extrabold text-sky-300 mt-1.5">
                {healthMetrics ? `${healthMetrics.activeVoicePeers} peers · ${healthMetrics.activeVoiceRooms} rooms` : 'Ready (WebSocket)'}
              </p>
              <p className="text-[11px] text-[#A59BBF] mt-0.5">
                {healthMetrics ? `RAM ${healthMetrics.heapUsedMb}/${healthMetrics.rssMb} MB` : 'Rate-limited & leak-guarded'}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
              <p className="text-xs text-[#9C92B3]">AI Guardian Engine</p>
              <p className="font-mono text-sm font-extrabold text-emerald-300 mt-1.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{healthMetrics?.aiReady === false ? 'Local Guardian Active' : 'Gemini AI Active'}</span>
              </p>
              <p className="text-[11px] text-[#A59BBF] mt-0.5">
                Zero client API key exposure
              </p>
            </div>
          </div>

          {/* Auto-Repaired Incidents Log */}
          <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-300" />
              <span>Recent Automatic Recoveries ({aiHealLogs.length})</span>
            </h3>
            {aiHealLogs.length === 0 ? (
              <p className="text-xs text-[#9C92B3]">
                No runtime issues detected in this session. Tap &quot;Run AI System Check &amp; Auto-Fix&quot; above to test Gemini AI diagnostics.
              </p>
            ) : (
              <div className="space-y-2.5">
                {aiHealLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-2xl bg-[#0B0913] border border-white/[0.08] space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-emerald-300 uppercase">
                        {log.source} · {log.severity} · {log.route}
                      </span>
                      <span className="text-[10px] text-[#9C92B3]">
                        {new Date(log.atMs).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-xs text-white font-semibold">{log.diagnosis}</p>
                    <p className="text-xs text-[#BEB5D4]">{log.fixSummary}</p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {log.actions.map((act) => (
                        <span
                          key={act}
                          className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono text-emerald-200"
                        >
                          {act}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ADMIN CUSTOMIZE USER ("ATTACH ANYTHING") MODAL ==================== */}
      {customTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCustomTarget(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#120F1C] border border-[#D4AF37]/35 rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  name={customName || customTarget.displayName}
                  avatarUrl={customTarget.avatarUrl}
                  vipTier={Number(customVipTier) || 0}
                  avatarFrame={customFrame}
                  size="lg"
                />
                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold text-white truncate">
                    Customize User
                  </h3>
                  <p className="text-xs text-[#F3D27A] truncate">
                    Attach VIP ID, SVIP, Level, Frame, Family & Medals
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomTarget(null)}
                className="w-9 h-9 rounded-xl bg-white/[0.07] text-[#B8AED0] hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserCustomization} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">ID Number (1–20 digits)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    minLength={1}
                    maxLength={20}
                    value={customYariId}
                    onChange={(e) => setCustomYariId(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="334433"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-[#F3D27A]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">Display Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">Level (1-200)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={customLevel}
                    onChange={(e) => setCustomLevel(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">SVIP Tier</label>
                  <select
                    value={customVipTier}
                    onChange={(e) => setCustomVipTier(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                  >
                    <option value="0">None (0)</option>
                    <option value="1">SVIP 1</option>
                    <option value="2">SVIP 2</option>
                    <option value="3">SVIP 3</option>
                    <option value="4">SVIP 4</option>
                    <option value="5">SVIP 5</option>
                    <option value="6">SVIP 6</option>
                    <option value="7">SVIP 7</option>
                    <option value="8">SVIP 8</option>
                    <option value="9">SVIP 9</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">SVIP Days</label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={customVipDays}
                    onChange={(e) => setCustomVipDays(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-white"
                  />
                </div>
              </div>

              {/* Avatar Frame Selector */}
              <div className="space-y-1.5">
                <label className="text-xs text-[#B8AED0]">
                  Avatar Frame ({liveFrameOptions.length - 1} Store &amp; Private)
                </label>
                <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                  {liveFrameOptions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setCustomFrame(opt.key)}
                      className={`min-h-[38px] px-2.5 rounded-xl text-xs font-bold border transition truncate ${
                        customFrame === opt.key
                          ? 'bg-[#D4AF37]/25 border-[#F3D27A] text-[#FEF08A]'
                          : 'bg-[#0B0913] border-white/10 text-[#B8AED0]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Family & Title & CP */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1">
                  <label className="text-xs text-[#B8AED0]">Family Name</label>
                  <input
                    type="text"
                    maxLength={32}
                    value={customFamilyName}
                    onChange={(e) => setCustomFamilyName(e.target.value)}
                    placeholder="RAJPUTANA GR"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">Family Lv.</label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={customFamilyLevel}
                    onChange={(e) => setCustomFamilyLevel(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">Custom Title Tag</label>
                  <input
                    type="text"
                    maxLength={32}
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Founder / VIP King"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">CP Partner Name</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={customCpPartner}
                    onChange={(e) => setCustomCpPartner(e.target.value)}
                    placeholder="Optional CP Name"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              {/* Medals / Badges */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-[#B8AED0] flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#F3D27A]" />
                    Attach / Remove Medals &amp; Badges ({customMedals.length}/12)
                  </label>
                  {customMedals.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomMedals([])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-[11px] font-bold text-rose-200 transition"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove All Medals
                    </button>
                  )}
                </div>

                {customMedals.length > 0 && (
                  <div className="rounded-xl bg-[#0B0913] border border-white/10 p-2.5 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#A59BBF]">
                      Currently Attached Medals (Click Remove to delete)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {customMedals.map((m) => (
                        <span
                          key={m}
                          className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-full bg-[#1C1630] border border-[#F3D27A]/50 text-[11px] font-bold text-[#F3D27A]"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{m}</span>
                          <button
                            type="button"
                            onClick={() => toggleMedal(m)}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-500/25 hover:bg-rose-500/45 text-rose-100 text-[10px] font-bold transition"
                            aria-label={`Remove ${m}`}
                          >
                            <X className="w-2.5 h-2.5" />
                            Remove
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {MEDAL_PRESETS.map((m) => {
                    const active = customMedals.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMedal(m)}
                        className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-bold border transition ${
                          active
                            ? 'bg-[#D4AF37] border-[#FDE047] text-[#0B0812]'
                            : 'bg-[#0B0913] border-white/10 text-[#C7BFD9]'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {m}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={newMedalInput}
                    onChange={(e) => setNewMedalInput(e.target.value)}
                    placeholder="Add any custom badge text..."
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newMedalInput.trim()) return;
                      toggleMedal(newMedalInput);
                      setNewMedalInput('');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCustomTarget(null)}
                  className="flex-1 min-h-[46px] rounded-2xl bg-white/[0.07] text-sm font-semibold text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={customBusy}
                  className="flex-1 min-h-[46px] rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-extrabold"
                >
                  {customBusy ? 'Applying...' : 'Apply Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Adjust Coins & Diamonds Modal */}
      {coinTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCoinTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-[#120F1C] border border-white/10 rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-lg font-bold text-white">Adjust Wallet Balance</h3>
              <p className="text-xs text-[#9C92B3]">
                User: {coinTarget.displayName} (ID: {formatDisplayId(coinTarget.yariId)})
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0B0913] border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setCurrencyMode('coins');
                  setCoinNote('Admin virtual coin grant');
                }}
                className={`min-h-[36px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                  currencyMode === 'coins' ? 'bg-[#D4AF37] text-[#0B0812]' : 'text-[#A59BBF]'
                }`}
              >
                <Coins className="w-3.5 h-3.5" />
                Coins
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrencyMode('diamonds');
                  setCoinNote('Admin diamond grant');
                }}
                className={`min-h-[36px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                  currencyMode === 'diamonds' ? 'bg-[#7C3AED] text-white' : 'text-[#A59BBF]'
                }`}
              >
                <Gem className="w-3.5 h-3.5" />
                Diamonds
              </button>
            </div>

            <form onSubmit={handleCoinSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">
                  Delta Amount (positive to add, negative to deduct)
                </label>
                <input
                  type="number"
                  required
                  value={coinDelta}
                  onChange={(e) => setCoinDelta(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white font-mono"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    { label: '+5 Cr', val: '50000000' },
                    { label: '+10 Cr', val: '100000000' },
                    { label: '+50 Cr', val: '500000000' },
                    { label: '+100 Cr', val: '1000000000' },
                    { label: '-5 Cr', val: '-50000000' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setCoinDelta(p.val)}
                      className="min-h-[28px] px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-[11px] font-mono font-bold text-[#F3D27A]"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Ledger Note</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={coinNote}
                  onChange={(e) => setCoinNote(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCoinTarget(null)}
                  className="flex-1 min-h-[44px] rounded-xl bg-white/[0.07] text-sm font-semibold text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={coinBusy}
                  className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-bold"
                >
                  {coinBusy ? 'Applying...' : 'Apply'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Dedicated Modify User ID Number Modal */}
      {idEditTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIdEditTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-[#120F1C] border border-[#D4AF37]/40 rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  name={idEditTarget.displayName}
                  avatarUrl={idEditTarget.avatarUrl}
                  vipTier={idEditTarget.vipTier}
                  avatarFrame={idEditTarget.avatarFrame}
                  size="md"
                />
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-white truncate">
                    Modify User ID Number
                  </h3>
                  <p className="text-xs text-[#9C92B3] truncate">
                    {idEditTarget.displayName} · Current ID:{' '}
                    <span className="font-mono text-[#F3D27A]">
                      {formatDisplayId(idEditTarget.yariId)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIdEditTarget(null)}
                className="w-8 h-8 rounded-xl bg-white/[0.07] text-[#B8AED0] hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserIdNumber} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#B8AED0]">
                  New ID Number (1–20 digits)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  minLength={1}
                  maxLength={20}
                  autoFocus
                  value={newIdInput}
                  onChange={(e) => setNewIdInput(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 1, 777, 334433, 888888"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0913] border border-[#D4AF37]/40 text-base font-mono font-bold text-[#F3D27A] tracking-wider"
                />
                {newIdInput &&
                  (() => {
                    const conflict = users.find(
                      (u) =>
                        u.uid !== idEditTarget.uid && formatDisplayId(u.yariId) === newIdInput
                    );
                    if (conflict) {
                      return (
                        <p className="text-[11px] text-rose-300 font-semibold">
                          Already used by {conflict.displayName}
                        </p>
                      );
                    }
                    return (
                      <p className="text-[11px] text-emerald-300 font-semibold">
                        ID {newIdInput} is available
                      </p>
                    );
                  })()}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] text-[#9C92B3]">Quick Fancy / VIP IDs</p>
                <div className="flex flex-wrap gap-1.5">
                  {['1', '77', '111', '777', '1111', '334433', '777777', '888888', '999999'].map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setNewIdInput(preset)}
                        className="min-h-[28px] px-2.5 rounded-lg bg-white/[0.07] hover:bg-[#D4AF37]/25 border border-white/10 text-[11px] font-mono font-bold text-[#F3D27A]"
                      >
                        {preset}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIdEditTarget(null)}
                  className="flex-1 min-h-[44px] rounded-xl bg-white/[0.07] text-sm font-semibold text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={idEditBusy || !newIdInput}
                  className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-extrabold disabled:opacity-50"
                >
                  {idEditBusy ? 'Saving...' : 'Save New ID'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dedicated Modify Room ID Number Modal */}
      {roomIdTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRoomIdTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-[#120F1C] border border-[#D4AF37]/40 rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-white truncate">
                  Modify Room ID Number
                </h3>
                <p className="text-xs text-[#9C92B3] truncate">
                  {roomIdTarget.title} · Current ID:{' '}
                  <span className="font-mono text-[#F3D27A]">{roomIdTarget.roomNumber}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoomIdTarget(null)}
                className="w-8 h-8 rounded-xl bg-white/[0.07] text-[#B8AED0] hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRoomIdNumber} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#B8AED0]">
                  New Room &amp; Owner ID Number (1–20 digits)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  minLength={1}
                  maxLength={20}
                  autoFocus
                  value={newRoomIdInput}
                  onChange={(e) => setNewRoomIdInput(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 101, 777, 8888"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0913] border border-[#D4AF37]/40 text-base font-mono font-bold text-[#F3D27A] tracking-wider"
                />
                <p className="text-[11px] text-[#9C92B3]">
                  Updates both the Room ID and Owner&apos;s User ID together so they stay identical.
                </p>
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setRoomIdTarget(null)}
                  className="flex-1 min-h-[44px] rounded-xl bg-white/[0.07] text-sm font-semibold text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={roomIdBusy || !newRoomIdInput}
                  className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-extrabold disabled:opacity-50"
                >
                  {roomIdBusy ? 'Saving...' : 'Save Room ID'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
