import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Camera,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  Crown,
  Gem,
  Gift,
  Heart,
  HeartHandshake,
  HelpCircle,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  getSvipBadgeClass,
  getSvipIdChipClass,
  getSvipIdClass,
  getSvipNameClass,
} from '../lib/assets';
import { formatDisplayId } from '../lib/crypto';
import {
  equipBagItem,
  followUser,
  recordProfileVisit,
  sendCoinsToUser,
  sendCpOrFriendInvite,
  unfollowUser,
  updateOwnProfile,
} from '../lib/firestoreService';
import { uploadProfilePhoto } from '../lib/avatarUpload';
import { getCpLevelsCatalog } from '../lib/cpCatalog';
import {
  getStarsForRarity,
  getStoreEntryById,
  getStoreFrameById,
  subscribeLiveStoreCatalog,
  syncUserDecorations,
} from '../lib/storeCatalog';
import { isUserLiveOnline } from '../lib/presence';
import type {
  CoinTransaction,
  CpBond,
  GiftCatalogItem,
  GiftWallEntry,
  PublicProfile,
  StoreInventoryItem,
  UserPrivate,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { CustomizedGiftFrame } from './CustomizedGiftFrame';
import { LevelBadgeEmblem } from './LevelScreen';
import { CpCrestEmblem } from './CpArtwork';
import { EntryRideArtwork } from './EntryRideArtwork';
import { GoldStarRating, OrnateAvatarFrameSvg } from './StoreArtwork';
import { ProfileModifyModal } from './ProfileModifyModal';
import {
  computeBondDays,
  computeProfileMedals,
  FamilyCrestEmblem,
  getCountryFlag,
  GiftWallArtwork,
  ProfileMedalBadgeSvg,
} from './ProfileShowcaseArt';

interface UserProfileModalProps {
  viewer: PublicProfile;
  targetUid: string;
  initialProfile?: PublicProfile | null;
  onClose: () => void;
  onStartDm: (peer: PublicProfile) => void;
  onOpenStore?: (tab?: 'frames' | 'entry' | 'bag') => void;
  onOpenCp?: () => void;
}

const TOTAL_FRIENDSHIP_SLOTS = 9;

export function UserProfileModal({
  viewer,
  targetUid,
  initialProfile = null,
  onClose,
  onStartDm,
  onOpenStore,
  onOpenCp,
}: UserProfileModalProps) {
  const [navStack, setNavStack] = useState<string[]>([targetUid]);
  const activeUid = navStack[navStack.length - 1] || targetUid;

  const [target, setTarget] = useState<PublicProfile | null>(
    activeUid === targetUid ? initialProfile : null
  );
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [visitorsCount, setVisitorsCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);

  const [activeBonds, setActiveBonds] = useState<CpBond[]>([]);
  const [cpPartnerProfile, setCpPartnerProfile] = useState<PublicProfile | null>(null);
  const [inventory, setInventory] = useState<StoreInventoryItem[]>([]);
  const [giftWall, setGiftWall] = useState<GiftWallEntry[]>([]);
  const [ownGiftTxs, setOwnGiftTxs] = useState<CoinTransaction[]>([]);
  const [giftCatalog, setGiftCatalog] = useState<GiftCatalogItem[]>([]);
  const [, setCatalogVersion] = useState(0);

  const [followBusy, setFollowBusy] = useState(false);
  const [inviteBusyUid, setInviteBusyUid] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [equipBusyId, setEquipBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [showModifyModal, setShowModifyModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState<'cp' | 'friend' | null>(null);
  const [inviteSearch, setInviteSearch] = useState('');
  const [recommendUsers, setRecommendUsers] = useState<PublicProfile[]>([]);
  const [showAllMedals, setShowAllMedals] = useState(false);
  const [helpTopic, setHelpTopic] = useState<'cp' | 'friend' | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [showSendCoinsModal, setShowSendCoinsModal] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [coinSendInput, setCoinSendInput] = useState('10000');
  const [coinSendBusy, setCoinSendBusy] = useState(false);
  const [viewerCoinBalance, setViewerCoinBalance] = useState<number>(0);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const isSelf = viewer.uid === activeUid;

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'user_private', viewer.uid),
      (snap) => {
        if (snap.exists()) {
          setViewerCoinBalance(Math.max(0, Number((snap.data() as UserPrivate).coinBalance || 0)));
        }
      },
      () => {}
    );
    return unsub;
  }, [viewer.uid]);

  // Sync if prop targetUid changes externally
  useEffect(() => {
    setNavStack([targetUid]);
    setTarget(initialProfile);
  }, [targetUid]);

  // Subscribe to store catalog updates so dynamic admin frames/vehicles render accurately
  useEffect(() => subscribeLiveStoreCatalog(() => setCatalogVersion((v) => v + 1)), []);

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  // 1. Live Target Profile
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'public_profiles', activeUid),
      (snap) => {
        if (snap.exists()) {
          const prof = snap.data() as PublicProfile;
          syncUserDecorations(prof);
          setTarget(prof);
        }
      },
      () => undefined
    );
    return unsub;
  }, [activeUid]);

  // 2. Record profile visit when opening someone else's profile
  useEffect(() => {
    if (!target || target.uid !== activeUid || isSelf) return;
    void recordProfileVisit(viewer, target);
  }, [viewer.uid, target?.uid, activeUid, isSelf]);

  // 3. Live Followers, Following, Visitors & Follow Status
  useEffect(() => {
    const unsubFollowers = onSnapshot(
      query(collection(db, 'follows'), where('followingUid', '==', activeUid), limit(200)),
      (snap) => setFollowersCount(snap.size),
      () => undefined
    );

    const unsubFollowing = onSnapshot(
      query(collection(db, 'follows'), where('followerUid', '==', activeUid), limit(200)),
      (snap) => setFollowingCount(snap.size),
      () => undefined
    );

    const unsubVisits = onSnapshot(
      query(collection(db, 'profile_visits'), where('targetUid', '==', activeUid), limit(200)),
      (snap) => {
        const total = snap.docs.reduce((acc, d) => {
          const data = d.data() as { visitCount?: number };
          return acc + Math.max(1, Number(data.visitCount) || 1);
        }, 0);
        setVisitorsCount(total);
      },
      () => setVisitorsCount(0)
    );

    const unsubMyFollow = !isSelf
      ? onSnapshot(
          doc(db, 'follows', `${viewer.uid}_${activeUid}`),
          (snap) => setIsFollowing(snap.exists()),
          () => undefined
        )
      : () => undefined;

    return () => {
      unsubFollowers();
      unsubFollowing();
      unsubVisits();
      unsubMyFollow();
    };
  }, [activeUid, viewer.uid, isSelf]);

  // 4. Live Active CP & Friendship Bonds (automatically "sticks" on BOTH users' profiles!)
  useEffect(() => {
    const bondsQ = query(
      collection(db, 'cp_bonds'),
      where('members', 'array-contains', activeUid),
      where('status', '==', 'active'),
      limit(30)
    );
    const unsub = onSnapshot(
      bondsQ,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CpBond)
          .sort((a, b) => (b.intimacyExp || 0) - (a.intimacyExp || 0));
        setActiveBonds(list);
      },
      () => setActiveBonds([])
    );
    return unsub;
  }, [activeUid]);

  const activeCpBond = useMemo(
    () => activeBonds.find((b) => b.bondType === 'cp') || null,
    [activeBonds]
  );

  const activeFriendBonds = useMemo(
    () => activeBonds.filter((b) => b.bondType === 'friend').slice(0, TOTAL_FRIENDSHIP_SLOTS),
    [activeBonds]
  );

  const cpPartnerUid = useMemo(() => {
    if (!activeCpBond) return null;
    return activeCpBond.requesterUid === activeUid
      ? activeCpBond.recipientUid
      : activeCpBond.requesterUid;
  }, [activeCpBond, activeUid]);

  // Subscribe to CP partner's live profile (so their live avatar frame & level show in the CP hero header!)
  useEffect(() => {
    if (!cpPartnerUid) {
      setCpPartnerProfile(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'public_profiles', cpPartnerUid),
      (snap) => {
        const partner = snap.exists() ? (snap.data() as PublicProfile) : null;
        if (partner) syncUserDecorations(partner);
        setCpPartnerProfile(partner);
      },
      () => setCpPartnerProfile(null)
    );
    return unsub;
  }, [cpPartnerUid]);

  // 5. Live Owned Vehicles & Frames from store_inventory
  useEffect(() => {
    const invQ = query(
      collection(db, 'store_inventory'),
      where('uid', '==', activeUid),
      limit(80)
    );
    const unsub = onSnapshot(
      invQ,
      (snap) => {
        const nowMs = Date.now();
        const items = snap.docs
          .map((d) => d.data() as StoreInventoryItem)
          .filter((item) => item.expiresAtMs === 0 || item.expiresAtMs > nowMs);
        setInventory(items);
      },
      () => setInventory([])
    );
    return unsub;
  }, [activeUid]);

  // 6. Live Public Gift Wall (+ own historical received gift transactions fallback)
  useEffect(() => {
    const wallQ = query(
      collection(db, 'gift_wall'),
      where('recipientUid', '==', activeUid),
      limit(60)
    );
    const unsubWall = onSnapshot(
      wallQ,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as GiftWallEntry)
          .sort((a, b) => (b.count || 0) - (a.count || 0));
        setGiftWall(list);
      },
      () => setGiftWall([])
    );

    const unsubOwnTx = isSelf
      ? onSnapshot(
          query(
            collection(db, 'transactions'),
            where('recipientUid', '==', activeUid),
            where('type', '==', 'gift'),
            limit(100)
          ),
          (snap) => setOwnGiftTxs(snap.docs.map((d) => d.data() as CoinTransaction)),
          () => setOwnGiftTxs([])
        )
      : () => undefined;

    return () => {
      unsubWall();
      unsubOwnTx();
    };
  }, [activeUid, isSelf]);

  // Load live gift catalog once so Customized & photo gifts show full-bleed artwork on Gift Wall
  useEffect(() => {
    let active = true;
    void getDocs(query(collection(db, 'gifts_catalog'), where('isActive', '==', true), limit(500)))
      .then((snap) => {
        if (!active) return;
        setGiftCatalog(snap.docs.map((d) => d.data() as GiftCatalogItem));
      })
      .catch(() => {
        if (active) setGiftCatalog([]);
      });
    return () => {
      active = false;
    };
  }, []);

  // 7. Recommend users when Friend / CP Invite sheet is open
  useEffect(() => {
    if (!showInviteModal) return;
    const unsub = onSnapshot(
      query(collection(db, 'public_profiles'), where('isBanned', '==', false), limit(60)),
      (snap) => {
        const users = snap.docs
          .map((d) => d.data() as PublicProfile)
          .filter((u) => u.uid !== viewer.uid);
        setRecommendUsers(users);
      },
      () => setRecommendUsers([])
    );
    return unsub;
  }, [showInviteModal, viewer.uid]);

  // Derived Showcase Lists
  const ownedVehicles = useMemo(() => {
    const ids = new Set<string>();
    const list: { id: string; name: string; artType: NonNullable<ReturnType<typeof getStoreEntryById>>['artType']; accentHex: string; secondaryHex: string; customImageUrl?: string; stars: 1 | 2 | 3 }[] = [];

    const pushVehicle = (itemId: string, fallbackName?: string) => {
      if (!itemId || itemId === 'none' || ids.has(itemId)) return;
      ids.add(itemId);
      const spec = getStoreEntryById(itemId);
      list.push({
        id: itemId,
        name: spec?.name || fallbackName || itemId,
        artType: spec?.artType || 'supercar',
        accentHex: spec?.accentHex || '#38BDF8',
        secondaryHex: spec?.secondaryHex || '#6366F1',
        customImageUrl: spec?.customImageUrl,
        stars: spec ? getStarsForRarity(spec.rarity, spec.stars) : 2,
      });
    };

    if (target?.entryEffect && target.entryEffect !== 'none') {
      pushVehicle(target.entryEffect);
    }
    inventory
      .filter((i) => i.itemType === 'entry')
      .forEach((i) => pushVehicle(i.itemId, i.itemName));

    return list;
  }, [inventory, target?.entryEffect]);

  const ownedFrames = useMemo(() => {
    const ids = new Set<string>();
    const list: {
      id: string;
      name: string;
      accentHex: string;
      secondaryHex: string;
      customImageUrl?: string;
      stars: 1 | 2 | 3;
      exclusiveRole?: string;
      badgeLabel?: string;
      isPrivate?: boolean;
    }[] = [];

    const pushFrame = (itemId: string, fallbackName?: string) => {
      if (!itemId || itemId === 'none' || ids.has(itemId)) return;
      ids.add(itemId);
      const spec = getStoreFrameById(itemId);
      list.push({
        id: itemId,
        name: spec?.name || fallbackName || itemId,
        accentHex: spec?.accentHex || '#FACC15',
        secondaryHex: spec?.secondaryHex || '#A855F7',
        customImageUrl: spec?.customImageUrl,
        stars: spec ? getStarsForRarity(spec.rarity, spec.stars) : 2,
        exclusiveRole: spec?.exclusiveRole,
        badgeLabel: spec?.badgeLabel,
        isPrivate: spec?.isPrivate || itemId.startsWith('private_'),
      });
    };

    if (target?.avatarFrame && target.avatarFrame !== 'none') {
      pushFrame(target.avatarFrame);
    }
    inventory
      .filter((i) => i.itemType === 'frame')
      .forEach((i) => pushFrame(i.itemId, i.itemName));

    return list;
  }, [inventory, target?.avatarFrame]);

  const profileMedals = useMemo(
    () => (target ? computeProfileMedals(target, activeBonds) : []),
    [target, activeBonds]
  );

  const mergedGifts = useMemo(() => {
    const map = new Map<string, { id: string; name: string; iconKey: string; count: number }>();
    for (const g of giftWall) {
      map.set(g.giftId, {
        id: g.giftId,
        name: g.giftName,
        iconKey: g.iconKey,
        count: g.count,
      });
    }
    if (isSelf && ownGiftTxs.length > 0 && map.size === 0) {
      for (const tx of ownGiftTxs) {
        const key = tx.giftId || 'gift';
        const matchName = tx.description.match(/Sent\s+(.+?)\s+to\s+/i);
        const rawLabel = (matchName ? matchName[1] : key).replace(/\s*×\d+$/, '').trim();
        const qtyMatch = tx.description.match(/×(\d+)/);
        const qty = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1;
        const prev = map.get(key);
        map.set(key, {
          id: key,
          name: prev?.name || rawLabel || 'Gift',
          iconKey: prev?.iconKey || key,
          count: (prev?.count || 0) + qty,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [giftWall, ownGiftTxs, isSelf]);

  const filteredRecommend = useMemo(() => {
    const q = inviteSearch.trim().toLowerCase();
    if (!q) return recommendUsers.slice(0, 25);
    return recommendUsers.filter((u) => {
      const dispId = formatDisplayId(u.yariId).toLowerCase();
      return (
        u.displayName.toLowerCase().includes(q) ||
        dispId.includes(q) ||
        u.yariId.toLowerCase().includes(q)
      );
    });
  }, [recommendUsers, inviteSearch]);

  // Handlers
  const handleBack = () => {
    if (navStack.length > 1) {
      setNavStack((prev) => prev.slice(0, -1));
    } else {
      onClose();
    }
  };

  const navigateToUser = (uid: string) => {
    if (!uid || uid === activeUid) return;
    setNavStack((prev) => [...prev, uid]);
  };

  const handleCopyId = async () => {
    if (!target) return;
    try {
      await navigator.clipboard.writeText(formatDisplayId(target.yariId));
      setCopiedId(true);
      showNotice(`ID ${formatDisplayId(target.yariId)} copied.`);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleToggleFollow = async () => {
    if (!target || isSelf || followBusy) return;
    setFollowBusy(true);
    try {
      if (isFollowing) {
        await unfollowUser(viewer.uid, target.uid);
        showNotice(`Unfollowed ${target.displayName}.`);
      } else {
        await followUser(viewer, target);
        showNotice(`Now following ${target.displayName}.`);
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to update follow status.');
    } finally {
      setFollowBusy(false);
    }
  };

  const handleSendBondInvite = async (recipient: PublicProfile, type: 'cp' | 'friend') => {
    if (inviteBusyUid) return;
    setInviteBusyUid(recipient.uid);
    try {
      await sendCpOrFriendInvite({
        sender: viewer,
        target: recipient,
        bondType: type,
      });
      showNotice(
        type === 'cp'
          ? `CP invitation sent to ${recipient.displayName}! Once accepted, it will appear on both profiles.`
          : `Friendship invitation sent to ${recipient.displayName}! Once accepted, it will appear on both profiles.`
      );
      setShowInviteModal(null);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to send invitation.');
    } finally {
      setInviteBusyUid(null);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isSelf) return;
    setUploadingCover(true);
    try {
      const url = await uploadProfilePhoto(file);
      await updateOwnProfile(viewer.uid, { coverPhotoUrl: url });
      showNotice('Profile cover photo updated.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to upload cover photo.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleAddGalleryPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isSelf || !target) return;
    const current = target.galleryPhotos || [];
    if (current.length >= 6) {
      showNotice('Maximum 6 gallery photos allowed.');
      return;
    }
    setUploadingPhoto(true);
    try {
      const url = await uploadProfilePhoto(file);
      await updateOwnProfile(viewer.uid, { galleryPhotos: [...current, url] });
      showNotice('Photo added to your profile gallery.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeleteGalleryPhoto = async (photoUrl: string) => {
    if (!isSelf || !target) return;
    const next = (target.galleryPhotos || []).filter((p) => p !== photoUrl);
    try {
      await updateOwnProfile(viewer.uid, { galleryPhotos: next });
      setLightboxPhoto(null);
      showNotice('Photo removed from gallery.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to remove photo.');
    }
  };

  const handleEquipFrame = async (frameId: string) => {
    if (!isSelf || equipBusyId) return;
    setEquipBusyId(frameId);
    try {
      await equipBagItem({ uid: viewer.uid, itemType: 'frame', itemId: frameId });
      showNotice('Avatar frame equipped!');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to equip frame.');
    } finally {
      setEquipBusyId(null);
    }
  };

  const handleEquipVehicle = async (entryId: string) => {
    if (!isSelf || equipBusyId) return;
    setEquipBusyId(entryId);
    try {
      await equipBagItem({ uid: viewer.uid, itemType: 'entry', itemId: entryId });
      showNotice('Room entry vehicle equipped!');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to equip vehicle.');
    } finally {
      setEquipBusyId(null);
    }
  };

  const galleryPhotos = target?.galleryPhotos || [];
  const cpPartnerName = activeCpBond
    ? activeCpBond.requesterUid === activeUid
      ? activeCpBond.recipientName
      : activeCpBond.requesterName
    : '';
  const cpPartnerAvatar =
    cpPartnerProfile?.avatarUrl ||
    (activeCpBond
      ? activeCpBond.requesterUid === activeUid
        ? activeCpBond.recipientAvatar
        : activeCpBond.requesterAvatar
      : '');
  const cpDays = activeCpBond ? computeBondDays(activeCpBond) : 0;
  const cpCatalog = useMemo(() => getCpLevelsCatalog('cp'), []);
  const cpLevelSpec =
    cpCatalog[Math.max(0, Math.min(cpCatalog.length - 1, (activeCpBond?.level || 1) - 1))] ||
    cpCatalog[0];

  return (
    <div className="fixed inset-0 z-[60] bg-[#0D0E16] text-white flex flex-col overflow-hidden">
      {/* Hidden File Inputs for Cover Photo & Gallery Photo */}
      <input
        ref={coverInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleCoverUpload(e)}
        className="hidden"
        aria-label="Upload cover picture"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleAddGalleryPhoto(e)}
        className="hidden"
        aria-label="Add gallery photo"
      />

      {/* Scrollable Main Container */}
      <div className="flex-1 overflow-y-auto pb-24">
        <div className="max-w-3xl mx-auto">
          {/* ================= TOP HERO COVER HEADER ================= */}
          <div className="relative overflow-hidden">
            {/* Background Cover Image or Luxury Dark Aurora */}
            {target?.coverPhotoUrl ? (
              <img
                src={target.coverPhotoUrl}
                alt="Profile cover"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div
                className="absolute inset-0"
                style={{
                  background: activeCpBond
                    ? 'radial-gradient(circle at 70% 18%, rgba(244,114,182,0.34), transparent 55%), radial-gradient(circle at 20% 20%, rgba(250,204,21,0.22), transparent 52%), linear-gradient(180deg, #1E1832 0%, #141522 68%, #0D0E16 100%)'
                    : 'radial-gradient(circle at 75% 15%, rgba(56,189,248,0.2), transparent 52%), radial-gradient(circle at 20% 25%, rgba(168,85,247,0.2), transparent 50%), linear-gradient(180deg, #1A202E 0%, #12141F 70%, #0D0E16 100%)',
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-[#0D0E16]/55 to-[#0D0E16]" />

            {/* Top Floating Action Bar */}
            <div className="relative z-10 flex items-center justify-between px-3 sm:px-5 pt-3.5 pb-2">
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go back"
                className="min-w-[44px] min-h-[44px] rounded-full bg-black/35 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/55 transition"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              {isSelf ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{uploadingCover ? 'Uploading...' : 'Picture'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowModifyModal(true)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowMoreMenu((v) => !v)}
                    aria-label="Profile options"
                    className="min-w-[44px] min-h-[44px] rounded-full bg-black/35 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/55 transition"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                  {showMoreMenu && target && (
                    <div
                      className="absolute right-0 mt-1.5 w-48 rounded-2xl bg-[#161422] border border-white/15 shadow-2xl py-1.5 z-50"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          void handleCopyId();
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-white hover:bg-white/10 flex items-center gap-2"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#FDE047]" />
                        <span>Copy ID ({formatDisplayId(target.yariId)})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          setShowSendCoinsModal(true);
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-amber-200 hover:bg-white/10 flex items-center gap-2"
                      >
                        <Coins className="w-3.5 h-3.5 text-[#FACC15]" />
                        <span>Send Coins</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          void handleSendBondInvite(target, 'cp');
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-pink-200 hover:bg-white/10 flex items-center gap-2"
                      >
                        <HeartHandshake className="w-3.5 h-3.5 text-pink-400" />
                        <span>CP Invitation</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          void handleSendBondInvite(target, 'friend');
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-sky-200 hover:bg-white/10 flex items-center gap-2"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-sky-400" />
                        <span>Friend Invitation</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {!target ? (
              <div className="relative z-10 py-16 text-center text-sm text-[#B8AED0]">
                Loading full profile...
              </div>
            ) : (
              <div className="relative z-10 px-4 sm:px-6 pt-3 pb-5 space-y-3.5">
                {/* Avatar Row: Couple CP Hero when bound, or Solo Framed Avatar */}
                {activeCpBond ? (
                  <div className="flex items-center justify-center sm:justify-start gap-3 sm:gap-5 pt-2">
                    <div className="relative flex flex-col items-center">
                      <UserAvatar
                        uid={target.uid}
                        name={target.displayName}
                        avatarUrl={target.avatarUrl}
                        vipTier={target.vipTier}
                        avatarFrame={target.avatarFrame}
                        avatarCrop={target.avatarCrop}
                        frameCustom={target.frameCustom}
                        isOnline={isUserLiveOnline(target, Date.now(), viewer.uid)}
                        size="xl"
                      />
                    </div>

                    <div className="flex flex-col items-center shrink-0">
                      <CpCrestEmblem
                        level={activeCpBond.level}
                        primaryHex={cpLevelSpec.primaryHex}
                        secondaryHex={cpLevelSpec.secondaryHex}
                        gemHex={cpLevelSpec.gemHex}
                        wingHex={cpLevelSpec.wingHex}
                        className="w-20 h-20"
                      />
                      <span className="-mt-1 text-[11px] font-extrabold text-pink-200 drop-shadow">
                        {cpDays} {cpDays === 1 ? 'Day' : 'Days'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => cpPartnerUid && navigateToUser(cpPartnerUid)}
                      className="relative flex flex-col items-center group focus-visible:outline-none"
                      title={`View ${cpPartnerName}'s profile`}
                    >
                      <UserAvatar
                        uid={cpPartnerUid || undefined}
                        name={cpPartnerName || 'CP'}
                        avatarUrl={cpPartnerAvatar}
                        vipTier={cpPartnerProfile?.vipTier || 0}
                        avatarFrame={cpPartnerProfile?.avatarFrame}
                        avatarCrop={cpPartnerProfile?.avatarCrop}
                        frameCustom={cpPartnerProfile?.frameCustom}
                        size="xl"
                      />
                      <span className="mt-1 text-[11px] font-bold text-pink-200 truncate max-w-[84px] group-hover:underline">
                        {cpPartnerName}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="pt-2 flex items-center gap-4">
                    <div className="relative">
                      <UserAvatar
                        uid={target.uid}
                        name={target.displayName}
                        avatarUrl={target.avatarUrl}
                        vipTier={target.vipTier}
                        avatarFrame={target.avatarFrame}
                        avatarCrop={target.avatarCrop}
                        frameCustom={target.frameCustom}
                        isOnline={isUserLiveOnline(target, Date.now(), viewer.uid)}
                        size="xl"
                      />
                      {isSelf && (
                        <button
                          type="button"
                          onClick={() => setShowModifyModal(true)}
                          aria-label="Edit avatar"
                          className="absolute -bottom-0.5 -right-0.5 z-40 w-7 h-7 rounded-full bg-[#FACC15] text-[#14101D] border-2 border-[#0D0E16] flex items-center justify-center shadow"
                        >
                          <Camera className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Name + Verified Official Check + Gender Icon */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1
                      className={`text-[22px] sm:text-2xl font-extrabold tracking-tight ${getSvipNameClass(
                        target.vipTier,
                        target.avatarFrame?.startsWith('private_') || (target.medals && target.medals.length > 0)
                          ? 'text-[#FDE047]'
                          : 'text-white'
                      )}`}
                    >
                      {target.displayName}
                    </h1>
                    {(target.avatarFrame?.startsWith('private_') ||
                      (target.medals && target.medals.length > 0)) && (
                      <BadgeCheck
                        className="w-5 h-5 text-[#3B82F6] fill-[#3B82F6] stroke-white shrink-0"
                        aria-label="Official Verified"
                      />
                    )}
                    {target.gender === 'female' && (
                      <span
                        className="w-5 h-5 rounded-full bg-pink-500 text-white text-xs font-black inline-flex items-center justify-center"
                        title="Female"
                      >
                        ♀
                      </span>
                    )}
                    {target.gender === 'male' && (
                      <span
                        className="w-5 h-5 rounded-full bg-sky-500 text-white text-xs font-black inline-flex items-center justify-center"
                        title="Male"
                      >
                        ♂
                      </span>
                    )}
                    {target.customTitle && (
                      <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1D1003] text-[10px] font-black uppercase">
                        {target.customTitle}
                      </span>
                    )}
                  </div>

                  {/* ID + Level Badge */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => void handleCopyId()}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold transition ${
                        target.vipTier >= 3
                          ? getSvipIdChipClass(target.vipTier)
                          : target.vipTier > 0
                            ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1C0F06]'
                            : 'bg-white/10 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      <span className="font-mono tabular-nums">
                        <span className={target.vipTier >= 3 ? 'text-[#FEF08A]/85' : ''}>Id:</span>
                        <span
                          className={`selectable-id ${getSvipIdClass(
                            target.vipTier,
                            target.vipTier > 0 ? 'text-[#1C0F06]' : 'text-slate-200'
                          )}`}
                        >
                          {formatDisplayId(target.yariId)}
                        </span>
                      </span>
                      {copiedId ? (
                        <Check className={`w-3 h-3 ${target.vipTier >= 3 ? 'text-emerald-300' : ''}`} />
                      ) : (
                        <Copy
                          className={`w-3 h-3 ${
                            target.vipTier >= 3 ? 'text-[#FEF08A]/85' : 'opacity-80'
                          }`}
                        />
                      )}
                    </button>

                    <LevelBadgeEmblem level={target.level} size="sm" animated />

                    {target.vipTier > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 ${getSvipBadgeClass(
                          target.vipTier
                        )}`}
                      >
                        <Crown className="w-3 h-3 text-[#FDE047]" />
                        SVIP {target.vipTier}
                      </span>
                    )}
                  </div>

                  {/* Family Pill + Country Flag */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {target.familyName && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C2D12] via-[#B45309] to-[#78350F] border border-[#FDE047]/60 text-[11px] font-black text-[#FEF08A] uppercase tracking-wide">
                        <span className="px-1 rounded bg-[#451A03] text-[#FDE047] font-mono text-[10px]">
                          {target.familyLevel || 1}
                        </span>
                        {target.familyName}
                      </span>
                    )}
                    <span className="text-base leading-none" title={target.country || 'India'}>
                      {getCountryFlag(target.country)}
                    </span>
                    <span className="text-xs text-slate-400">
                      {target.country || 'India'} ·{' '}
                      {isUserLiveOnline(target, Date.now(), viewer.uid) ? 'Online' : 'Offline'}
                    </span>
                  </div>
                </div>

                {/* Horizontal Ornate Medal Showcase Strip (Matches 10-slot Current Medal showcase!) */}
                {profileMedals.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {profileMedals.slice(0, 10).map((m) => (
                      <div key={m.id} className="shrink-0 flex flex-col items-center" title={m.subtitle || m.label}>
                        <ProfileMedalBadgeSvg medal={m} size={52} />
                      </div>
                    ))}
                  </div>
                )}

                {/* 3-Column Stats Strip: Follower | Following | Visitors */}
                <div className="flex items-center gap-8 pt-1">
                  <div>
                    <p className="font-mono tabular-nums text-lg font-extrabold text-white leading-tight">
                      {followersCount.toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-400">Follower</p>
                  </div>
                  <div>
                    <p className="font-mono tabular-nums text-lg font-extrabold text-white leading-tight">
                      {followingCount.toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-400">Following</p>
                  </div>
                  <div>
                    <p className="font-mono tabular-nums text-lg font-extrabold text-white leading-tight">
                      {visitorsCount.toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-400">Visitors</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ================= TOAST FEEDBACK ================= */}
          {toast && (
            <div className="mx-4 mb-3 px-4 py-2.5 rounded-2xl bg-[#1D182F] border border-[#F3D27A]/40 text-xs font-semibold text-[#FDE68A] flex items-center justify-between gap-2">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ================= PROFILE CONTENT SHEET ================= */}
          {target && (
            <div className="bg-[#12131C] rounded-t-[28px] border-t border-white/[0.06] px-4 sm:px-6 pt-4 pb-8 space-y-6">
              {/* Profile Tab Heading with Gold Underline */}
              <div className="border-b border-white/[0.07] pb-2.5">
                <span className="relative inline-block text-[17px] font-extrabold text-white pb-2">
                  Profile
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-1 rounded-full bg-[#FACC15]" />
                </span>
              </div>

              {/* 1. ABOUT ME */}
              <section className="space-y-2.5">
                <h2 className="text-[15px] font-extrabold text-white">About Me</h2>
                {target.bio ? (
                  <p className="text-[13.5px] leading-relaxed text-[#D7D9E8] whitespace-pre-wrap">
                    {target.bio}
                  </p>
                ) : !isSelf ? (
                  <div className="rounded-2xl bg-[#1B1D29] px-4 py-3.5 flex items-center gap-3 text-xs text-slate-400">
                    <Pencil className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>No biography provided yet</span>
                  </div>
                ) : null}

                {isSelf && (
                  <button
                    type="button"
                    onClick={() => setShowModifyModal(true)}
                    className="w-full min-h-[44px] rounded-2xl bg-[#202231] hover:bg-[#282B3D] text-sm font-semibold text-white flex items-center justify-center gap-2 transition"
                  >
                    <Pencil className="w-4 h-4 text-[#FACC15]" />
                    <span>Edit</span>
                  </button>
                )}
              </section>

              {/* 2. FAMILY */}
              <section className="space-y-2.5">
                <h2 className="text-[15px] font-extrabold text-white">Family</h2>
                {target.familyName ? (
                  <div className="rounded-2xl bg-gradient-to-r from-[#2D2316] via-[#261D15] to-[#1A1614] border border-[#D4AF37]/40 p-3.5 flex items-center gap-3.5 shadow-lg">
                    <FamilyCrestEmblem level={target.familyLevel || 1} size={60} />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C2D12] to-[#B45309] border border-[#FDE047]/60 text-xs font-black text-[#FEF08A] uppercase truncate max-w-[200px]">
                          {target.familyLevel || 1} {target.familyName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/35 text-[10px] font-bold text-sky-200">
                          Member
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs font-bold text-[#FDE68A]">
                        <span>Lv.{target.familyLevel || 1}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Family ID:{' '}
                          <span className="selectable-id">{formatDisplayId(target.yariId)}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#1B1D29] px-4 py-4 flex items-center gap-3.5 text-xs text-slate-400">
                    <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-slate-500 shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <span>
                      {isSelf
                        ? 'You have not joined a Family yet.'
                        : 'Not in a Family yet.'}
                    </span>
                  </div>
                )}
              </section>

              {/* 3. CP SHOWCASE CARD (Automatically sticks on BOTH users' profiles!) */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold text-white">CP</h2>
                  <button
                    type="button"
                    onClick={() => setHelpTopic('cp')}
                    aria-label="CP Rules"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white transition"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                </div>

                {activeCpBond ? (
                  <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#C81E65] via-[#E11D6D] to-[#9D174D] border border-pink-300/35 px-4 pt-6 pb-5 shadow-xl">
                    {/* Top Ribbon Pill */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 px-5 py-0.5 rounded-b-xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#F59E0B] text-[#451A03] text-[11px] font-black shadow">
                      Lv.{activeCpBond.level}
                    </div>

                    <div className="grid grid-cols-3 items-center gap-2 pt-1">
                      {/* Left: Target User */}
                      <div className="flex flex-col items-center text-center">
                        <UserAvatar
                          uid={target.uid}
                          name={target.displayName}
                          avatarUrl={target.avatarUrl}
                          vipTier={target.vipTier}
                          avatarFrame={target.avatarFrame}
                          avatarCrop={target.avatarCrop}
                          frameCustom={target.frameCustom}
                          medalCustom={target.medalCustom}
                          size="lg"
                        />
                        <p className="mt-1.5 text-xs font-extrabold text-white truncate max-w-[92px]">
                          {target.displayName}
                        </p>
                      </div>

                      {/* Center: CP Crest + Days */}
                      <button
                        type="button"
                        onClick={() => {
                          if (isSelf && onOpenCp) {
                            onClose();
                            onOpenCp();
                          }
                        }}
                        className="flex flex-col items-center text-center focus-visible:outline-none"
                      >
                        <CpCrestEmblem
                          level={activeCpBond.level}
                          primaryHex={cpLevelSpec.primaryHex}
                          secondaryHex={cpLevelSpec.secondaryHex}
                          gemHex={cpLevelSpec.gemHex}
                          wingHex={cpLevelSpec.wingHex}
                          className="w-20 h-20"
                        />
                        <span className="mt-0.5 text-xs font-extrabold text-white drop-shadow">
                          {cpDays} {cpDays === 1 ? 'Day' : 'Days'}
                        </span>
                      </button>

                      {/* Right: CP Partner */}
                      <button
                        type="button"
                        onClick={() => cpPartnerUid && navigateToUser(cpPartnerUid)}
                        className="flex flex-col items-center text-center group focus-visible:outline-none"
                      >
                        <UserAvatar
                          uid={cpPartnerUid || undefined}
                          name={cpPartnerName || 'CP'}
                          avatarUrl={cpPartnerAvatar}
                          vipTier={cpPartnerProfile?.vipTier || 0}
                          avatarFrame={cpPartnerProfile?.avatarFrame}
                          avatarCrop={cpPartnerProfile?.avatarCrop}
                          frameCustom={cpPartnerProfile?.frameCustom}
                          medalCustom={cpPartnerProfile?.medalCustom}
                          size="lg"
                        />
                        <p className="mt-1.5 text-xs font-extrabold text-white truncate max-w-[92px] group-hover:underline">
                          {cpPartnerName}
                        </p>
                      </button>
                    </div>
                  </div>
                ) : isSelf ? (
                  <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#BE185D] via-[#DB2777] to-[#831843] border border-pink-300/35 px-4 pt-6 pb-5 shadow-xl">
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 px-5 py-0.5 rounded-b-xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#F59E0B] text-[#451A03] text-[11px] font-black shadow">
                      CP
                    </div>
                    <div className="grid grid-cols-3 items-center gap-2 pt-1">
                      <div className="flex flex-col items-center text-center">
                        <UserAvatar
                          uid={target.uid}
                          name={target.displayName}
                          avatarUrl={target.avatarUrl}
                          vipTier={target.vipTier}
                          avatarFrame={target.avatarFrame}
                          avatarCrop={target.avatarCrop}
                          frameCustom={target.frameCustom}
                          medalCustom={target.medalCustom}
                          size="lg"
                        />
                        <p className="mt-1.5 text-xs font-extrabold text-white truncate max-w-[92px]">
                          {target.displayName}
                        </p>
                      </div>

                      <div className="flex flex-col items-center">
                        <CpCrestEmblem
                          level={1}
                          primaryHex={cpCatalog[0].primaryHex}
                          secondaryHex={cpCatalog[0].secondaryHex}
                          gemHex={cpCatalog[0].gemHex}
                          wingHex={cpCatalog[0].wingHex}
                          className="w-18 h-18"
                        />
                      </div>

                      <div className="flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setInviteSearch('');
                            setShowInviteModal('cp');
                          }}
                          aria-label="Invite CP Partner"
                          className="w-16 h-16 rounded-full bg-white/20 hover:bg-white/30 border-2 border-white/70 flex items-center justify-center text-white transition active:scale-95"
                        >
                          <Plus className="w-7 h-7" />
                        </button>
                        <span className="mt-1.5 text-xs font-bold text-pink-100">Invite</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#1B1D29] px-4 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-slate-500">
                        <Heart className="w-5 h-5" />
                      </div>
                      <span>He/she doesn&apos;t have CP yet.</span>
                    </div>
                    <button
                      type="button"
                      disabled={inviteBusyUid === target.uid}
                      onClick={() => void handleSendBondInvite(target, 'cp')}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-pink-500 hover:bg-pink-600 text-white text-xs font-bold shrink-0 transition"
                    >
                      {inviteBusyUid === target.uid ? 'Sending...' : '+ Invite CP'}
                    </button>
                  </div>
                )}
              </section>

              {/* 4. FRIENDSHIP X/9 (Ornate Royal-Blue Gold-Framed 9-Slot Showcase!) */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold text-white">
                    Friendship{' '}
                    <span className="font-mono tabular-nums text-[#93C5FD]">
                      {activeFriendBonds.length}/{TOTAL_FRIENDSHIP_SLOTS}
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setHelpTopic('friend')}
                    aria-label="Friendship Rules"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white transition"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                </div>

                {/* Royal Blue Ornate Double-Bordered Frame matching 0:24 & 0:59 */}
                <div className="relative rounded-3xl p-[2px] bg-gradient-to-b from-[#FDE047] via-[#3B82F6] to-[#1D4ED8] shadow-[0_12px_35px_rgba(29,78,216,0.3)]">
                  {/* Top Ornamental Golden Diamond Gem */}
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-5 h-5 rotate-45 rounded-sm bg-gradient-to-br from-[#FEF08A] via-[#38BDF8] to-[#2563EB] border border-[#FEF08A] shadow" />

                  <div className="rounded-[22px] bg-gradient-to-b from-[#0E2066] via-[#0B1850] to-[#08123D] p-4 sm:p-5">
                    <div className="grid grid-cols-3 gap-x-3 gap-y-5">
                      {Array.from({ length: TOTAL_FRIENDSHIP_SLOTS }).map((_, slotIdx) => {
                        const bond = activeFriendBonds[slotIdx];
                        if (bond) {
                          const partnerUid =
                            bond.requesterUid === activeUid
                              ? bond.recipientUid
                              : bond.requesterUid;
                          const partnerName =
                            bond.requesterUid === activeUid
                              ? bond.recipientName
                              : bond.requesterName;
                          const partnerAvatar =
                            bond.requesterUid === activeUid
                              ? bond.recipientAvatar
                              : bond.requesterAvatar;
                          const days = computeBondDays(bond);

                          return (
                            <button
                              key={bond.id}
                              type="button"
                              onClick={() => navigateToUser(partnerUid)}
                              className="flex flex-col items-center text-center group focus-visible:outline-none"
                            >
                              <div className="relative">
                                <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#F59E0B] via-[#FEF08A] to-[#38BDF8] shadow">
                                  <UserAvatar
                                    uid={partnerUid}
                                    name={partnerName}
                                    avatarUrl={partnerAvatar}
                                    vipTier={0}
                                    size="md"
                                  />
                                </div>
                                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-[1px] rounded-full bg-gradient-to-r from-[#2563EB] to-[#6366F1] border border-sky-200/70 text-[9px] font-black text-white whitespace-nowrap shadow">
                                  Lv.{bond.level}
                                </span>
                              </div>
                              <p className="mt-2.5 text-xs font-extrabold text-white truncate max-w-[92px] group-hover:text-[#FDE047] transition">
                                {partnerName}
                              </p>
                              <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-pink-200">
                                <HeartHandshake className="w-3 h-3 text-pink-400 shrink-0" />
                                <span className="font-mono tabular-nums">
                                  {days} {days === 1 ? 'Day' : 'Days'}
                                </span>
                              </p>
                            </button>
                          );
                        }

                        // Empty Friendship Slot (+ Invite)
                        return (
                          <button
                            key={`slot_${slotIdx}`}
                            type="button"
                            onClick={() => {
                              if (isSelf) {
                                setInviteSearch('');
                                setShowInviteModal('friend');
                              } else {
                                void handleSendBondInvite(target, 'friend');
                              }
                            }}
                            className="flex flex-col items-center text-center group focus-visible:outline-none"
                          >
                            <span className="w-14 h-14 rounded-full bg-[#1C327A]/80 group-hover:bg-[#27449F] border border-sky-300/30 flex items-center justify-center text-sky-200 transition active:scale-95">
                              <Plus className="w-6 h-6" />
                            </span>
                            <span className="mt-2 text-xs font-bold text-sky-200/90">Invite</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Locked 10th Expansion Slot (matching 0:28) */}
                    {isSelf && (
                      <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-11 h-11 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-slate-400">
                            <Lock className="w-4 h-4" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-slate-200">
                              Friendship Slots ({activeFriendBonds.length}/9)
                            </p>
                            <p className="text-[11px] text-sky-200/70">
                              Accepted friendships appear on both profiles automatically
                            </p>
                          </div>
                        </div>
                        {onOpenCp && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenCp();
                            }}
                            className="px-3 py-1.5 rounded-full bg-[#FACC15] text-slate-950 text-[11px] font-black shrink-0"
                          >
                            Manage
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* 5. PHOTOS */}
              <section className="space-y-2.5">
                <h2 className="text-[15px] font-extrabold text-white">Photos</h2>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {galleryPhotos.map((photoUrl, idx) => (
                    <button
                      key={`${photoUrl}_${idx}`}
                      type="button"
                      onClick={() => setLightboxPhoto(photoUrl)}
                      className="aspect-square rounded-2xl overflow-hidden bg-[#1D1F2C] border border-white/10 hover:brightness-110 transition"
                    >
                      <img
                        src={photoUrl}
                        alt={`${target.displayName} gallery ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}

                  {isSelf && galleryPhotos.length < 6 && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => galleryInputRef.current?.click()}
                      className="aspect-square rounded-2xl bg-[#1D1F2C] hover:bg-[#272A3B] border border-white/10 flex flex-col items-center justify-center gap-1 text-[#FACC15] transition"
                    >
                      <Plus className="w-7 h-7" />
                      {uploadingPhoto && (
                        <span className="text-[10px] font-bold text-slate-300">Uploading...</span>
                      )}
                    </button>
                  )}

                  {!isSelf && galleryPhotos.length === 0 && (
                    <div className="col-span-3 sm:col-span-4 rounded-2xl bg-[#1B1D29] px-4 py-4 text-xs text-slate-400">
                      No gallery photos uploaded yet.
                    </div>
                  )}
                </div>
              </section>

              {/* 6. VEHICLE */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold text-white">Vehicle</h2>
                  {ownedVehicles.length > 0 && (
                    <span className="text-xs font-mono text-slate-400">
                      {ownedVehicles.length} owned
                    </span>
                  )}
                </div>

                {ownedVehicles.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2.5">
                    {ownedVehicles.map((v) => {
                      const equipped = target.entryEffect === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          disabled={!isSelf || equipBusyId === v.id}
                          onClick={() => isSelf && void handleEquipVehicle(v.id)}
                          className={`rounded-2xl bg-[#1B1D2B] p-2.5 flex flex-col items-center justify-between gap-1.5 border transition ${
                            equipped
                              ? 'border-[#FACC15]/70 shadow-[0_0_16px_rgba(250,204,21,0.18)]'
                              : 'border-white/[0.06] hover:border-white/20'
                          }`}
                        >
                          <div className="w-full aspect-square flex items-center justify-center">
                            <EntryRideArtwork
                              artType={v.artType}
                              accentHex={v.accentHex}
                              secondaryHex={v.secondaryHex}
                              customImageUrl={v.customImageUrl}
                              className="w-14 h-14 sm:w-16 sm:h-16"
                            />
                          </div>
                          <GoldStarRating stars={v.stars} />
                          <span className="text-[10px] font-bold text-slate-200 truncate w-full text-center">
                            {v.name}
                          </span>
                        </button>
                      );
                    })}

                    {isSelf && onOpenStore && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenStore('entry');
                        }}
                        className="rounded-2xl bg-[#1B1D2B] hover:bg-[#232638] border border-dashed border-white/15 p-2.5 flex flex-col items-center justify-center gap-1.5 text-[#FACC15] transition"
                      >
                        <Car className="w-7 h-7 opacity-70" />
                        <span className="text-[11px] font-extrabold">+ Buy</span>
                      </button>
                    )}
                  </div>
                ) : isSelf ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenStore) {
                        onClose();
                        onOpenStore('entry');
                      }
                    }}
                    className="w-full max-w-[260px] min-h-[72px] rounded-2xl bg-[#1B1D2B] hover:bg-[#232638] border border-white/[0.07] px-5 py-3 flex items-center justify-between gap-4 transition"
                  >
                    <Car className="w-12 h-12 text-slate-500/70" />
                    <span className="text-sm font-extrabold text-[#FACC15] inline-flex items-center gap-1">
                      <Plus className="w-4 h-4" />
                      Buy
                    </span>
                  </button>
                ) : (
                  <div className="rounded-2xl bg-[#1B1D29] px-4 py-4 text-xs text-slate-400">
                    No room entry vehicles yet.
                  </div>
                )}
              </section>

              {/* 7. FRAME */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold text-white">Frame</h2>
                  {isSelf && onOpenStore && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStore('frames');
                      }}
                      className="text-xs font-semibold text-slate-400 hover:text-white inline-flex items-center gap-0.5"
                    >
                      Store <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {ownedFrames.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2.5">
                    {ownedFrames.map((f) => {
                      const equipped = target.avatarFrame === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={!isSelf || equipBusyId === f.id}
                          onClick={() => isSelf && void handleEquipFrame(f.id)}
                          className={`rounded-2xl bg-[#1B1D2B] p-2.5 flex flex-col items-center justify-between gap-1.5 border transition ${
                            equipped
                              ? 'border-[#FACC15]/75 shadow-[0_0_16px_rgba(250,204,21,0.2)]'
                              : 'border-white/[0.06] hover:border-white/20'
                          }`}
                        >
                          <div className="w-14 h-14 sm:w-16 sm:h-16 relative flex items-center justify-center">
                            {f.customImageUrl ? (
                              <img
                                src={f.customImageUrl}
                                alt={f.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <OrnateAvatarFrameSvg
                                frameId={f.id}
                                accentHex={f.accentHex}
                                secondaryHex={f.secondaryHex}
                                roleLabel={f.exclusiveRole || f.badgeLabel}
                                isPrivate={Boolean(f.isPrivate || f.id.startsWith('private_'))}
                                className="w-full h-full"
                              />
                            )}
                          </div>
                          <GoldStarRating stars={f.stars} />
                          <span className="text-[10px] font-bold text-slate-200 truncate w-full text-center">
                            {equipped ? 'Equipped' : f.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#1B1D29] px-4 py-4 flex items-center justify-between gap-3 text-xs text-slate-400">
                    <span>No avatar frames owned yet.</span>
                    {isSelf && onOpenStore && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenStore('frames');
                        }}
                        className="text-xs font-extrabold text-[#FACC15]"
                      >
                        + Browse Frames
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* 8. MEDAL */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold text-white">Medal</h2>
                  {profileMedals.length > 8 && (
                    <button
                      type="button"
                      onClick={() => setShowAllMedals((v) => !v)}
                      className="text-xs font-semibold text-slate-400 hover:text-white inline-flex items-center gap-0.5"
                    >
                      {showAllMedals ? 'Less' : 'More'}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {(showAllMedals ? profileMedals : profileMedals.slice(0, 8)).map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-2xl p-2 flex flex-col items-center justify-between gap-1 border ${
                        m.variant === 'official_shield'
                          ? 'bg-gradient-to-b from-[#2A1E0A] to-[#14101A] border-[#FDE047]/35'
                          : 'bg-gradient-to-b from-[#1E1938] to-[#141322] border-indigo-400/15'
                      }`}
                    >
                      <ProfileMedalBadgeSvg medal={m} size={60} />
                      <GoldStarRating stars={m.stars} />
                      <span className="text-[10px] font-bold text-slate-200 truncate w-full text-center">
                        {m.subtitle || m.label}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* 9. GIFT WALL */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold text-white">Gift</h2>
                  {mergedGifts.length > 0 && (
                    <span className="text-xs font-mono text-slate-400">
                      {mergedGifts.reduce((s, g) => s + g.count, 0).toLocaleString()} received
                    </span>
                  )}
                </div>

                {mergedGifts.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2.5">
                    {mergedGifts.map((g) => {
                      const catalogMatch =
                        giftCatalog.find((c) => c.id === g.id) ||
                        giftCatalog.find(
                          (c) => c.name.trim().toLowerCase() === g.name.trim().toLowerCase()
                        );
                      const isCustom =
                        catalogMatch?.category === 'Customized' || g.id.startsWith('custom_slot_');
                      const slotMatch = (catalogMatch?.id || g.id).match(/custom_slot_(\d+)/);
                      const slotNum = slotMatch ? Number(slotMatch[1]) : undefined;
                      return (
                        <div
                          key={g.id}
                          className={`rounded-2xl p-2 flex flex-col items-center text-center gap-1 border ${
                            isCustom
                              ? 'bg-gradient-to-b from-[#1F1730] to-[#130E1F] border-[#FDE047]/35'
                              : 'bg-[#1A1C2A] border-white/[0.06]'
                          }`}
                        >
                          <div className="w-14 h-14 flex items-center justify-center">
                            {isCustom ? (
                              <CustomizedGiftFrame
                                rankSlot={slotNum}
                                tag={catalogMatch?.tag}
                                imageUrl={catalogMatch?.imageUrl}
                                emblem={catalogMatch?.emblem || '👑'}
                                name={g.name}
                                accentFrom={catalogMatch?.accentFrom}
                                accentTo={catalogMatch?.accentTo}
                                durationSec={catalogMatch?.durationSec}
                                hasVideo={Boolean(catalogMatch?.videoUrl)}
                                size="sm"
                              />
                            ) : catalogMatch?.imageUrl ? (
                              <div className="w-13 h-13 rounded-xl overflow-hidden border border-[#FDE047]/40 bg-[#120D1B]">
                                <img
                                  src={catalogMatch.imageUrl}
                                  alt={g.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                            ) : (
                              <GiftWallArtwork iconKey={g.iconKey} giftName={g.name} size={48} />
                            )}
                          </div>
                          <p className="text-[11px] font-bold text-white truncate w-full">
                            {g.name}
                          </p>
                          <p className="font-mono tabular-nums text-[10px] font-bold text-slate-400">
                            x{g.count.toLocaleString()}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#1B1D29] px-4 py-5 flex items-center gap-3 text-xs text-slate-400">
                    <Gift className="w-5 h-5 text-pink-400 shrink-0" />
                    <span>Gifts received in voice rooms will appear here automatically.</span>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>

      {/* ================= STICKY BOTTOM ACTION BAR (FOLLOW + CHAT ONLY) ================= */}
      {!isSelf && target && (
        <div className="shrink-0 bg-[#11121B]/95 backdrop-blur-md border-t border-white/10 px-4 py-2 pb-safe">
          <div className="max-w-3xl mx-auto flex items-center justify-center gap-16 sm:gap-24">
            <button
              type="button"
              disabled={followBusy}
              onClick={() => void handleToggleFollow()}
              className={`min-h-[46px] px-6 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition ${
                isFollowing
                  ? 'text-[#FACC15] hover:bg-white/[0.06]'
                  : 'text-[#FACC15] hover:bg-[#FACC15]/10'
              }`}
            >
              {isFollowing ? (
                <>
                  <UserCheck className="w-5 h-5" />
                  <span className="text-[12px] font-bold">Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-5 h-5" />
                  <span className="text-[12px] font-extrabold">Follow</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onStartDm(target);
              }}
              className="min-h-[46px] px-6 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[#FDE047] hover:bg-white/[0.06] transition"
            >
              <MessageCircle className="w-5 h-5" />
              <span className="text-[12px] font-extrabold">Chat</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= FULLSCREEN PROFILE MODIFY SCREEN ================= */}
      {showModifyModal && target && isSelf && (
        <ProfileModifyModal
          profile={target}
          onClose={() => setShowModifyModal(false)}
          onSaved={(msg) => showNotice(msg)}
        />
      )}

      {/* ================= FULLSCREEN CP / FRIEND INVITATION OVERLAY (0:31-0:32) ================= */}
      {showInviteModal && (
        <div className="fixed inset-0 z-[75] bg-gradient-to-b from-[#DDE8FF] via-[#EEF3FF] to-[#F6F8FC] text-slate-900 flex flex-col">
          <header className="shrink-0 h-14 px-3 sm:px-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowInviteModal(null)}
              aria-label="Close invitation screen"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-800 hover:bg-black/5"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h2 className="text-[17px] font-extrabold text-slate-900">
              {showInviteModal === 'cp' ? 'CP invitation' : 'Friend invitation'}
            </h2>
            <span className="w-11" />
          </header>

          <div className="px-4 sm:px-6 max-w-xl w-full mx-auto">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inviteSearch}
                onChange={(e) => setInviteSearch(e.target.value)}
                placeholder="Enter ID to search"
                className="w-full h-11 pl-10 pr-4 rounded-full bg-white text-sm text-slate-900 placeholder:text-slate-400 shadow-sm border border-slate-200/70 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 max-w-xl w-full mx-auto space-y-3">
            <h3 className="text-sm font-extrabold text-slate-800">Recommend</h3>
            <div className="rounded-3xl bg-white shadow-sm border border-slate-100 divide-y divide-slate-100 overflow-hidden">
              {filteredRecommend.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  No users found matching &ldquo;{inviteSearch}&rdquo;.
                </p>
              ) : (
                filteredRecommend.map((u) => {
                  const alreadyFriend = activeFriendBonds.some((b) => b.members.includes(u.uid));
                  const alreadyCp = activeCpBond?.members.includes(u.uid);
                  const bound = showInviteModal === 'cp' ? alreadyCp : alreadyFriend;
                  return (
                    <div
                      key={u.uid}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowInviteModal(null);
                          navigateToUser(u.uid);
                        }}
                        className="flex items-center gap-3 min-w-0 text-left"
                      >
                        <UserAvatar
                          uid={u.uid}
                          name={u.displayName}
                          avatarUrl={u.avatarUrl}
                          vipTier={u.vipTier}
                          avatarFrame={u.avatarFrame}
                          avatarCrop={u.avatarCrop}
                          frameCustom={u.frameCustom}
                          medalCustom={u.medalCustom}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-slate-900 truncate">
                            {u.displayName}
                          </p>
                          <p className="font-mono tabular-nums text-xs text-slate-500">
                            ID:{' '}
                            <span className="selectable-id">{formatDisplayId(u.yariId)}</span>
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(bound) || inviteBusyUid === u.uid}
                        onClick={() => void handleSendBondInvite(u, showInviteModal)}
                        className={`min-h-[36px] px-5 py-1.5 rounded-full text-xs font-extrabold shrink-0 transition ${
                          bound
                            ? 'bg-slate-100 text-slate-400 cursor-default'
                            : 'bg-[#FACC15] hover:bg-[#EAB308] text-slate-950 shadow-sm'
                        }`}
                      >
                        {bound
                          ? 'Bound'
                          : inviteBusyUid === u.uid
                            ? 'Sending...'
                            : 'Invite'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= GALLERY LIGHTBOX ================= */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[85] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="max-w-lg w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-end gap-2">
              {isSelf && (
                <button
                  type="button"
                  onClick={() => void handleDeleteGalleryPhoto(lightboxPhoto)}
                  className="px-3 py-1.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxPhoto}
              alt="Profile gallery preview"
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* ================= CP / FRIENDSHIP HELP POPUP ================= */}
      {helpTopic && (
        <div
          className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setHelpTopic(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#181726] border border-white/15 p-5 space-y-3 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FACC15]" />
                {helpTopic === 'cp' ? 'CP Bond Rules' : 'Friendship (9 Slots) Rules'}
              </h3>
              <button
                type="button"
                onClick={() => setHelpTopic(null)}
                className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {helpTopic === 'cp' ? (
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>1. Each user can bind 1 exclusive CP Partner at a time.</li>
                <li>2. Once accepted, the CP Crest, Level, Days counter, and both avatars automatically display on both profiles.</li>
                <li>3. Gift rings in the CP / Friend Ring Gallery to level up from Lv.1 to Lv.15!</li>
              </ul>
            ) : (
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>1. You can attach up to 9 Best Friends on your Friendship showcase grid.</li>
                <li>2. As soon as your friend accepts the invitation, their avatar, level, and days badge stick automatically onto both profiles.</li>
                <li>3. Manage pending invitations or level up your Friendship bond anytime from CP / Friend.</li>
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ================= SEND COINS TO RECIPIENT DIAMONDS MODAL ================= */}
      {showSendCoinsModal && target && !isSelf && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSendCoinsModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#181726] border border-[#F59E0B]/40 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#FDE047] text-[#1A0D02] flex items-center justify-center shadow">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">Send Coins</h3>
                  <p className="text-[11px] text-slate-400">
                    To {target.displayName} (ID {formatDisplayId(target.yariId)})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSendCoinsModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center"
                aria-label="Close Send Coins"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-sky-500/10 border border-sky-400/25 px-3 py-2 flex items-center gap-2 text-[11px] text-sky-200">
              <Gem className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                Sent coins go straight into <b>{target.displayName}</b>&apos;s Diamonds so they can convert them to Coins.
              </span>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Your Wallet Balance</span>
              <span className="font-mono font-extrabold text-[#FDE047]">
                {viewerCoinBalance.toLocaleString()} Coins
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {[
                { label: '1K', val: 1_000 },
                { label: '10K', val: 10_000 },
                { label: '100K', val: 100_000 },
                { label: '1M', val: 1_000_000 },
                { label: '10M', val: 10_000_000 },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => setCoinSendInput(String(preset.val))}
                  className={`min-h-[38px] rounded-xl text-xs font-mono font-extrabold border transition ${
                    Number(coinSendInput) === preset.val
                      ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02] border-white/60'
                      : 'bg-white/5 text-slate-200 border-white/10 hover:border-[#F59E0B]/50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-300 block mb-1">
                Coin Amount
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={coinSendInput}
                onChange={(e) => setCoinSendInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-black/35 border border-white/15 px-3 text-sm font-mono font-bold text-white outline-none focus:border-[#F59E0B]"
                placeholder="Enter coins to send"
              />
            </div>

            <button
              type="button"
              disabled={coinSendBusy}
              onClick={async () => {
                const amt = Math.floor(Number(coinSendInput) || 0);
                if (amt < 1) {
                  showNotice('Enter a valid coin amount.');
                  return;
                }
                setCoinSendBusy(true);
                try {
                  const res = await sendCoinsToUser({
                    senderProfile: viewer,
                    recipientProfile: target,
                    amount: amt,
                  });
                  setShowSendCoinsModal(false);
                  showNotice(
                    `Sent ${res.amount.toLocaleString()} Coins to ${target.displayName}'s Diamonds!`
                  );
                } catch (err) {
                  showNotice(err instanceof Error ? err.message : 'Unable to send coins.');
                } finally {
                  setCoinSendBusy(false);
                }
              }}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#FB923C] text-[#1A0D02] font-black text-sm shadow-lg disabled:opacity-60 transition active:scale-95"
            >
              {coinSendBusy
                ? 'Sending Coins...'
                : `Send ${Math.max(0, Math.floor(Number(coinSendInput) || 0)).toLocaleString()} Coins`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
