import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  Camera,
  Check,
  ChevronRight,
  Coins,
  Copy,
  Crown,
  Eye,
  Gem,
  Gift,
  HeartHandshake,
  LogOut,
  MessageSquare,
  Shield,
  ShoppingBag,
  Backpack,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { collection, doc, getDoc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getSvipIdChipClass,
  getSvipIdClass,
  getSvipNameClass,
  YARI_ASSETS,
} from '../lib/assets';
import { formatDisplayId } from '../lib/crypto';
import { uploadProfilePhoto } from '../lib/avatarUpload';
import {
  followUser,
  pickPrimaryRoomForHost,
  reopenOwnVoiceRoom,
  unfollowUser,
  updateNotificationPreference,
  updateOwnProfile,
  verifyAndJoinRoom,
} from '../lib/firestoreService';
import type {
  CpBond,
  FriendRequest,
  GenderOption,
  ProfileVisit,
  PublicProfile,
  SiteCustomization,
  UserFollow,
  UserPrivate,
  VoiceRoom,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { UserProfileModal } from './UserProfileModal';
import { LevelBadgeEmblem } from './LevelScreen';

interface ProfileScreenProps {
  profile: PublicProfile;
  userPrivate: UserPrivate;
  isAdmin: boolean;
  onOpenWallet: () => void;
  onOpenInviteFriends: (tab?: 'coins' | 'cash') => void;
  onOpenMedals: () => void;
  onOpenSvip: () => void;
  onOpenLevel: () => void;
  onOpenStore: (tab?: 'frames' | 'entry' | 'bag') => void;
  onOpenRankings: () => void;
  onOpenCp?: () => void;
  onOpenFamily: () => void;
  onOpenFriends: () => void;
  onOpenHome: () => void;
  onEnterRoom: (roomId: string) => void;
  onStartDm: (peer: PublicProfile) => void;
  onOpenAdmin: () => void;
  onLogout: () => Promise<void>;
}

type SocialDrawerTab = 'followers' | 'following' | 'visitors';

function formatVisitTime(v: ProfileVisit): string {
  if (!v.visitedAt || typeof v.visitedAt.toDate !== 'function') return 'Just now';
  return v.visitedAt.toDate().toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ProfileScreen({
  profile,
  userPrivate,
  isAdmin,
  onOpenWallet,
  onOpenInviteFriends,
  onOpenMedals,
  onOpenSvip,
  onOpenLevel,
  onOpenStore,
  onOpenRankings,
  onOpenCp,
  onOpenFamily,
  onOpenFriends,
  onOpenHome,
  onEnterRoom,
  onStartDm,
  onOpenAdmin,
  onLogout,
}: ProfileScreenProps) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showLevelModal, setShowLevelModal] = useState(false);
  const [socialDrawerTab, setSocialDrawerTab] = useState<SocialDrawerTab | null>(null);
  const [inspectUid, setInspectUid] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [followers, setFollowers] = useState<UserFollow[]>([]);
  const [following, setFollowing] = useState<UserFollow[]>([]);
  const [visitors, setVisitors] = useState<ProfileVisit[]>([]);
  const [friendsCount, setFriendsCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [activeCpPartnerName, setActiveCpPartnerName] = useState('');
  const [pendingBondCount, setPendingBondCount] = useState(0);
  const [myRoom, setMyRoom] = useState<VoiceRoom | null>(null);
  const [siteConfig, setSiteConfig] = useState<SiteCustomization | null>(null);
  const [enteringRoom, setEnteringRoom] = useState(false);
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [gender, setGender] = useState<GenderOption>(profile.gender);
  const [country, setCountry] = useState(profile.country);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const unsubFollowers = onSnapshot(
      query(collection(db, 'follows'), where('followingUid', '==', profile.uid), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as UserFollow)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setFollowers(list);
      },
      () => setFollowers([])
    );

    const unsubFollowing = onSnapshot(
      query(collection(db, 'follows'), where('followerUid', '==', profile.uid), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as UserFollow)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setFollowing(list);
      },
      () => setFollowing([])
    );

    const unsubVisitors = onSnapshot(
      query(collection(db, 'profile_visits'), where('targetUid', '==', profile.uid), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ProfileVisit)
          .sort((a, b) => (b.visitedAt?.toMillis?.() ?? 0) - (a.visitedAt?.toMillis?.() ?? 0));
        setVisitors(list);
      },
      () => setVisitors([])
    );

    const friendsQ = query(
      collection(db, 'friend_requests'),
      where('participants', 'array-contains', profile.uid),
      limit(100)
    );
    const unsubFriends = onSnapshot(
      friendsQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as FriendRequest);
        setFriendsCount(list.filter((f) => f.status === 'accepted').length);
        setPendingCount(
          list.filter((f) => f.status === 'pending' && f.toUid === profile.uid).length
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friend_requests')
    );

    const myRoomQ = query(
      collection(db, 'rooms'),
      where('hostId', '==', profile.uid),
      limit(20)
    );
    const unsubRoom = onSnapshot(
      myRoomQ,
      (snap) => {
        const owned = snap.docs.map((d) => d.data() as VoiceRoom);
        setMyRoom(pickPrimaryRoomForHost(owned, profile.uid));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'rooms')
    );

    const unsubSiteConfig = onSnapshot(
      doc(db, 'app_config', 'site_customization'),
      (snap) => {
        setSiteConfig(snap.exists() ? (snap.data() as SiteCustomization) : null);
      },
      () => setSiteConfig(null)
    );

    const cpQ = query(
      collection(db, 'cp_bonds'),
      where('members', 'array-contains', profile.uid),
      limit(30)
    );
    const unsubCp = onSnapshot(
      cpQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CpBond);
        const activeCp = list.find((b) => b.bondType === 'cp' && b.status === 'active');
        setActiveCpPartnerName(
          activeCp
            ? activeCp.requesterUid === profile.uid
              ? activeCp.recipientName
              : activeCp.requesterName
            : ''
        );
        setPendingBondCount(
          list.filter((b) => b.status === 'pending' && b.recipientUid === profile.uid).length
        );
      },
      () => undefined
    );

    return () => {
      unsubFollowers();
      unsubFollowing();
      unsubVisitors();
      unsubFriends();
      unsubRoom();
      unsubSiteConfig();
      unsubCp();
    };
  }, [profile.uid]);

  const followingUidSet = useMemo(
    () => new Set(following.map((f) => f.followingUid)),
    [following]
  );

  const totalVisitCount = useMemo(
    () => visitors.reduce((sum, v) => sum + Math.max(1, v.visitCount || 1), 0),
    [visitors]
  );

  const latestVisitor = visitors[0] || null;

  const showNotice = (text: string) => {
    setToast(text);
    window.setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 3200);
  };

  const displayId = formatDisplayId(profile.yariId);

  const handleCopyId = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(displayId);
      setCopied(true);
      showNotice(`Copied ID ${displayId}`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showNotice(`Your ID is ${displayId}`);
    }
  };

  const handleOpenMyRoom = async () => {
    if (enteringRoom) return;
    if (!myRoom) {
      onOpenHome();
      return;
    }
    if (myRoom.status === 'suspended') {
      showNotice('Your voice room is suspended by an administrator.');
      return;
    }
    setEnteringRoom(true);
    try {
      if (myRoom.status === 'closed') {
        await reopenOwnVoiceRoom(myRoom, profile);
      } else {
        await verifyAndJoinRoom(myRoom, profile);
      }
      onEnterRoom(myRoom.id);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to open your room.');
    } finally {
      setEnteringRoom(false);
    }
  };

  const handleToggleFollowByUid = async (targetUid: string) => {
    if (targetUid === profile.uid || followBusyUid) return;
    setFollowBusyUid(targetUid);
    try {
      if (followingUidSet.has(targetUid)) {
        await unfollowUser(profile.uid, targetUid);
      } else {
        const snap = await getDoc(doc(db, 'public_profiles', targetUid));
        if (!snap.exists()) throw new Error('User profile not found.');
        await followUser(profile, snap.data() as PublicProfile);
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to update follow status.');
    } finally {
      setFollowBusyUid(null);
    }
  };

  const handleChatByUid = async (targetUid: string) => {
    try {
      const snap = await getDoc(doc(db, 'public_profiles', targetUid));
      if (!snap.exists()) {
        showNotice('User profile not found.');
        return;
      }
      setSocialDrawerTab(null);
      onStartDm(snap.data() as PublicProfile);
    } catch {
      showNotice('Unable to start chat.');
    }
  };

  const openEditModal = () => {
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setGender(profile.gender);
    setCountry(profile.country);
    setAvatarUrl(profile.avatarUrl);
    setEditing(true);
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const uploadedUrl = await uploadProfilePhoto(file);
      await updateOwnProfile(profile.uid, { avatarUrl: uploadedUrl });
      setAvatarUrl(uploadedUrl);
      showNotice('Profile photo updated.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to upload profile photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    try {
      await updateOwnProfile(profile.uid, { avatarUrl: '' });
      setAvatarUrl('');
      setShowPhotoModal(false);
      showNotice('Profile photo removed.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to remove photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnProfile(profile.uid, {
        displayName,
        bio,
        gender,
        country,
        avatarUrl,
      });
      setEditing(false);
      showNotice('Profile updated.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleNotifications = async () => {
    const next = !userPrivate.notificationsEnabled;
    if (next && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore browser notification denial
      }
    }
    await updateNotificationPreference(profile.uid, next);
    showNotice(next ? 'Notifications enabled.' : 'Notifications muted.');
  };

  const handleFloatingEventClick = () => {
    const target = siteConfig?.profileEventTarget || 'svip';
    if (target === 'wallet') onOpenWallet();
    else if (target === 'rankings') onOpenRankings();
    else if (target === 'home') onOpenHome();
    else onOpenSvip();
  };

  const nextLevelXp = Math.pow(profile.level, 2) * 250;
  const currentLevelBase = Math.pow(profile.level - 1, 2) * 250;
  const levelProgress = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        ((profile.xp - currentLevelBase) / Math.max(1, nextLevelXp - currentLevelBase)) * 100
      )
    )
  );

  const medalsList = profile.medals || [];
  const showFloatingBadge = siteConfig ? siteConfig.profileEventEnabled : true;
  const floatingLabel = siteConfig?.profileEventLabel || 'SVIP Club';

  return (
    <div className="pb-24 lg:pb-10 max-w-3xl mx-auto">
      {/* Top Radiant Champagne-Gold Hero Profile Header (Matches Screenshot Me Tab) */}
      <div className="bg-gradient-to-b from-[#D4AF37]/28 via-[#1B132B] to-[#07060B] px-4 sm:px-6 pt-6 pb-5 lg:rounded-3xl lg:border lg:border-[#D4AF37]/25 space-y-5">
        {/* Hidden File Input for Gallery / Camera Photo Upload */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => void handlePhotoFileChange(e)}
          className="hidden"
          aria-label="Upload profile photo"
        />

        {/* User Avatar + Name + Custom Title + Golden ID Badge + Open Full Profile Chevron */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setInspectUid(profile.uid)}
              aria-label="Open full profile showcase"
              className="relative shrink-0 group focus-visible:outline-none"
            >
              <UserAvatar
                uid={profile.uid}
                name={profile.displayName}
                avatarUrl={profile.avatarUrl}
                vipTier={profile.vipTier}
                avatarFrame={profile.avatarFrame}
                avatarCrop={profile.avatarCrop}
                frameCustom={profile.frameCustom}
                medalCustom={profile.medalCustom}
                isOnline={profile.isOnline}
                size="xl"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-gradient-to-br from-[#FDE047] to-[#D97706] text-[#0B0812] border-2 border-[#120F1C] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>

            <div
              role="button"
              tabIndex={0}
              onClick={() => setInspectUid(profile.uid)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setInspectUid(profile.uid);
                }
              }}
              className="min-w-0 space-y-2 cursor-pointer"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <h1
                  className={`text-2xl font-extrabold tracking-tight truncate ${getSvipNameClass(
                    profile.vipTier,
                    'text-white'
                  )}`}
                >
                  {profile.displayName}
                </h1>
                {profile.customTitle && (
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1C0F06] text-[10px] font-black uppercase tracking-wide">
                    {profile.customTitle}
                  </span>
                )}
              </div>

              {/* Iconic ID Crest Chip with 1-Tap Copy & SVIP Prism/Rainbow Shine */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={(e) => void handleCopyId(e)}
                  className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full text-xs font-extrabold shadow-sm hover:brightness-110 transition ${
                    profile.vipTier >= 3
                      ? getSvipIdChipClass(profile.vipTier)
                      : 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1C0F06]'
                  }`}
                  aria-label="Copy DOSTI ID"
                >
                  <span className="px-1.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-black leading-none">
                    ID
                  </span>
                  <span
                    className={`font-mono tabular-nums selectable-id ${getSvipIdClass(
                      profile.vipTier,
                      'text-[#1C0F06]'
                    )}`}
                  >
                    {displayId}
                  </span>
                  {copied ? (
                    <Check
                      className={`w-3.5 h-3.5 ${
                        profile.vipTier >= 3 ? 'text-emerald-300' : 'text-emerald-900'
                      }`}
                    />
                  ) : (
                    <Copy
                      className={`w-3 h-3 ${
                        profile.vipTier >= 3 ? 'text-[#FEF08A]/85' : 'opacity-80'
                      }`}
                    />
                  )}
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setInspectUid(profile.uid)}
            aria-label="Open full profile"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#B8AED0] hover:text-white hover:bg-white/10 transition shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {profile.bio && (
          <p className="text-xs sm:text-sm text-[#D8D2E8] leading-relaxed -mt-1">
            {profile.bio}
          </p>
        )}

        {/* Admin-Assigned Medals Preview Row (if any assigned) */}
        {medalsList.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap -mt-1">
            {medalsList.slice(0, 5).map((medal, idx) => (
              <span
                key={`${medal}-${idx}`}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1C1630]/90 border border-[#D4AF37]/45 text-[11px] font-bold text-[#F3D27A]"
              >
                <Sparkles className="w-3 h-3" />
                {medal}
              </span>
            ))}
          </div>
        )}

        {/* EXACT 3-STAT SOCIAL ROW FROM SCREENSHOT: Followers | Following | Visitors + Circular Avatar */}
        <div className="grid grid-cols-4 items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSocialDrawerTab('followers')}
            className="min-h-[52px] flex flex-col items-center justify-center rounded-2xl hover:bg-white/[0.06] active:scale-95 transition"
          >
            <span className="font-mono tabular-nums text-[20px] leading-tight font-extrabold text-white">
              {followers.length.toLocaleString()}
            </span>
            <span className="text-xs text-[#A59BBF] mt-0.5">Followers</span>
          </button>

          <button
            type="button"
            onClick={() => setSocialDrawerTab('following')}
            className="min-h-[52px] flex flex-col items-center justify-center rounded-2xl hover:bg-white/[0.06] active:scale-95 transition"
          >
            <span className="font-mono tabular-nums text-[20px] leading-tight font-extrabold text-white">
              {following.length.toLocaleString()}
            </span>
            <span className="text-xs text-[#A59BBF] mt-0.5">Following</span>
          </button>

          <button
            type="button"
            onClick={() => setSocialDrawerTab('visitors')}
            className="min-h-[52px] flex flex-col items-center justify-center rounded-2xl hover:bg-white/[0.06] active:scale-95 transition"
          >
            <span className="font-mono tabular-nums text-[20px] leading-tight font-extrabold text-[#F3D27A]">
              {totalVisitCount.toLocaleString()}
            </span>
            <span className="text-xs text-[#A59BBF] mt-0.5">Visitors</span>
          </button>

          <button
            type="button"
            onClick={() =>
              latestVisitor ? setSocialDrawerTab('visitors') : void handleOpenMyRoom()
            }
            title={
              latestVisitor
                ? `Latest visitor: ${latestVisitor.visitorName}`
                : myRoom
                  ? `Enter ${myRoom.title}`
                  : 'Create your personal voice room'
            }
            className="flex flex-col items-center justify-center group"
          >
            <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-[#7DD3FC] shadow-[0_0_20px_rgba(125,211,252,0.3)] group-hover:scale-105 transition-transform bg-[#1B142C] flex items-center justify-center">
              {latestVisitor?.visitorAvatar ? (
                <img
                  src={latestVisitor.visitorAvatar}
                  alt={latestVisitor.visitorName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={
                    myRoom
                      ? YARI_ASSETS.roomBackgrounds[myRoom.backgroundKey] || YARI_ASSETS.logo
                      : YARI_ASSETS.logo
                  }
                  alt="My Voice Room"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-black/20 flex items-end justify-center pb-0.5">
                {latestVisitor ? (
                  <Eye className="w-3.5 h-3.5 text-white drop-shadow" />
                ) : (
                  <Crown className="w-3.5 h-3.5 text-[#FDE047] drop-shadow" />
                )}
              </div>
            </div>
            <span className="text-[10px] font-semibold text-[#C7BFD9] mt-1 truncate max-w-[70px]">
              {latestVisitor ? 'Visited' : myRoom ? 'My Room' : 'Launch'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Rounded Menu List Sheet */}
      <div className="px-3.5 sm:px-5 lg:px-0 mt-3 lg:mt-5 space-y-4">
        {toast && (
          <div className="p-3.5 rounded-2xl bg-[#191428] border border-[#D4AF37]/40 text-xs sm:text-sm text-[#F3D27A] flex items-center justify-between gap-3">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs text-[#A59BBF] hover:text-white shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Prominent Admin Panel Banner Card (Visible Immediately for Admin) */}
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-full p-4 rounded-3xl bg-gradient-to-r from-[#D4AF37]/25 via-[#2A1D42] to-[#1A132B] border border-[#F3D27A]/50 flex items-center justify-between gap-3 text-left hover:brightness-110 transition shadow-lg"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FDE047] to-[#D97706] text-[#0B0812] flex items-center justify-center shrink-0 shadow">
                <Shield className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#FEF08A]">Admin Panel · Full Control</p>
                <p className="text-xs text-[#D3CBE5] truncate">
                  Attach VIP IDs, Medals, Frames, Family, Coins, Sellers & Banners
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#F3D27A] shrink-0" />
          </button>
        )}

        <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] divide-y divide-white/[0.05] overflow-hidden">
          {/* 1. Wallet */}
          <button
            type="button"
            onClick={onOpenWallet}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center text-[#F59E0B] shrink-0">
                <Wallet className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">Wallet</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono tabular-nums text-xs font-bold text-[#F3D27A]">
                {userPrivate.coinBalance.toLocaleString()} coins
              </span>
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 2. Invite Friends */}
          <button
            type="button"
            onClick={() => onOpenInviteFriends('coins')}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-rose-500/15 flex items-center justify-center text-[#FB7185] shrink-0">
                <Gift className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">Invite Friends</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1C0F06] text-[11px] font-black inline-flex items-center gap-1 shadow-sm">
                <Coins className="w-3 h-3" />
                Earn Coins
              </span>
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 2b. Earn Cash */}
          <button
            type="button"
            onClick={() => onOpenInviteFriends('cash')}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center text-[#FACC15] shrink-0">
                <Coins className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">Earn Cash</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold text-[#F3D27A]">Up to $100</span>
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 3. Medal */}
          <button
            type="button"
            onClick={onOpenMedals}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-purple-500/15 flex items-center justify-center text-[#A855F7] shrink-0">
                <Award className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">Medal</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-[#F3D27A] font-semibold">
                {Array.isArray(profile.wornMedals) && profile.wornMedals.length > 0
                  ? `${profile.wornMedals.length} worn`
                  : medalsList.length > 0
                    ? `${medalsList.length} official`
                    : 'Medal Center'}
              </span>
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 4. SVIP */}
          <button
            type="button"
            onClick={onOpenSvip}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#1D162E] border border-[#D4AF37]/40 flex items-center justify-center text-[#F3D27A] shrink-0">
                <Gem className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">SVIP</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-[#F3D27A]">
                {profile.vipTier > 0 ? `SVIP ${profile.vipTier} Active` : 'Join now'}
              </span>
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 5. Level */}
          <button
            type="button"
            onClick={onOpenLevel}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-orange-500/15 flex items-center justify-center text-[#FB923C] shrink-0">
                <Crown className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">Level</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <LevelBadgeEmblem level={profile.level} size="sm" animated />
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 6. CP / Friend */}
          <button
            type="button"
            onClick={onOpenCp || onOpenFriends}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-pink-500/15 flex items-center justify-center text-[#F472B6] shrink-0">
                <HeartHandshake className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">CP / Friend</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-[#F472B6] font-semibold truncate max-w-[130px]">
                {activeCpPartnerName || profile.cpPartnerName
                  ? `CP · ${activeCpPartnerName || profile.cpPartnerName}`
                  : pendingCount + pendingBondCount > 0
                    ? `${pendingCount + pendingBondCount} pending`
                    : `${friendsCount} friends`}
              </span>
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 7. Family (Opens Family Directory / My Family Dashboard) */}
          <button
            type="button"
            onClick={onOpenFamily}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-yellow-600/20 flex items-center justify-center text-[#D97706] shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">Family</span>
            </div>
            <div className="flex items-center gap-2 min-w-0 shrink-0">
              {profile.familyName ? (
                <span className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#312E81] via-[#6D28D9] to-[#7C3AED] border border-[#F3D27A]/70 text-[11px] font-extrabold text-[#FEF08A] truncate max-w-[165px]">
                  <span className="px-1.5 py-0.5 rounded bg-[#F59E0B] text-[#1C0F06] font-mono text-[10px] font-black leading-none">
                    {profile.familyLevel || 1}
                  </span>
                  <span className="truncate uppercase">{profile.familyName}</span>
                </span>
              ) : (
                <span className="text-xs font-medium text-[#9C92B3]">Join Now</span>
              )}
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 8. Store (Frames & Entry Effects) */}
          <button
            type="button"
            onClick={() => onOpenStore('frames')}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-sky-500/15 flex items-center justify-center text-[#38BDF8] shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">Store</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-[#FDE047] font-semibold">
                Frames · Entry
              </span>
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 8b. My Bag (Separate Frame Bag & Entry Bag) */}
          <button
            type="button"
            onClick={() => onOpenStore('bag')}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-fuchsia-500/15 flex items-center justify-center text-[#F472B6] shrink-0">
                <Backpack className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">My Bag</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-[#9C92B3] truncate max-w-[160px]">
                {profile.avatarFrame && profile.avatarFrame !== 'none'
                  ? `Frame: ${profile.avatarFrame.replace(/_/g, ' ')}`
                  : profile.entryEffect && profile.entryEffect !== 'none'
                    ? `Entry: ${profile.entryEffect.replace(/_/g, ' ')}`
                    : 'Frame Bag · Entry Bag'}
              </span>
              <ChevronRight className="w-4 h-4 text-[#786E91]" />
            </div>
          </button>

          {/* 9. Notifications */}
          <button
            type="button"
            onClick={() => void handleToggleNotifications()}
            className="w-full min-h-[58px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-white/[0.06] flex items-center justify-center text-[#E5E0F3] shrink-0">
                <Bell className="w-5 h-5" />
              </span>
              <span className="text-[15px] font-semibold text-white">Notifications</span>
            </div>
            <span
              className={`text-xs font-bold ${
                userPrivate.notificationsEnabled ? 'text-emerald-400' : 'text-[#817799]'
              }`}
            >
              {userPrivate.notificationsEnabled ? 'On' : 'Off'}
            </span>
          </button>

          {/* 10. Sign Out */}
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full min-h-[56px] px-4 sm:px-5 py-3 flex items-center gap-3.5 text-rose-300 hover:bg-rose-500/10 transition text-left"
          >
            <span className="w-9 h-9 rounded-xl bg-rose-500/10 flex items-center justify-center shrink-0">
              <LogOut className="w-5 h-5" />
            </span>
            <span className="text-[15px] font-semibold">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Floating Bottom-Right Customizable Event / SVIP Shortcut */}
      {showFloatingBadge && (
        <button
          type="button"
          onClick={handleFloatingEventClick}
          aria-label={floatingLabel}
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-30 min-h-[50px] px-3.5 rounded-2xl bg-gradient-to-br from-[#FDE047] via-[#D97706] to-[#991B1B] text-white border border-[#FEF08A]/80 shadow-[0_12px_30px_rgba(212,175,55,0.45)] flex items-center gap-2 hover:brightness-105 active:scale-95 transition"
        >
          <Crown className="w-5 h-5 text-[#FEF08A] shrink-0" />
          <span className="text-xs font-extrabold tracking-tight text-white">{floatingLabel}</span>
        </button>
      )}

      {/* ==================== FOLLOWERS / FOLLOWING / VISITORS FULL SHEET ==================== */}
      {socialDrawerTab && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSocialDrawerTab(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[88vh] flex flex-col bg-[#120F1C] border border-white/10 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-4 pb-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-white capitalize">
                {socialDrawerTab === 'visitors' ? 'Profile Visitors' : socialDrawerTab}
              </h2>
              <button
                type="button"
                onClick={() => setSocialDrawerTab(null)}
                aria-label="Close list"
                className="w-9 h-9 rounded-xl bg-white/[0.06] text-[#B8AED0] hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Tabs inside drawer */}
            <div className="grid grid-cols-3 gap-1 p-2 bg-[#0B0913] border-b border-white/[0.06]">
              {(
                [
                  { id: 'followers', label: `Followers (${followers.length})` },
                  { id: 'following', label: `Following (${following.length})` },
                  { id: 'visitors', label: `Visitors (${visitors.length})` },
                ] as { id: SocialDrawerTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSocialDrawerTab(tab.id)}
                  className={`min-h-[38px] px-2 rounded-xl text-xs font-bold transition ${
                    socialDrawerTab === tab.id
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-[#A59BBF] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {socialDrawerTab === 'followers' && (
                followers.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <Users className="w-8 h-8 text-[#786E91] mx-auto" />
                    <p className="text-sm font-semibold text-white">No followers yet</p>
                    <p className="text-xs text-[#9C92B3]">
                      Share your ID ({displayId}) or host a voice room to grow your followers.
                    </p>
                  </div>
                ) : (
                  followers.map((f) => {
                    const isFollowingBack = followingUidSet.has(f.followerUid);
                    return (
                      <div
                        key={f.id}
                        className="p-3 rounded-2xl bg-[#181426] border border-white/[0.07] flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => setInspectUid(f.followerUid)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <UserAvatar
                            uid={f.followerUid}
                            name={f.followerName}
                            avatarUrl={f.followerAvatar}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              {f.followerName}
                            </p>
                            <p className="text-xs text-[#9C92B3] font-mono truncate">
                              ID:{' '}
                              <span className="selectable-id">
                                {formatDisplayId(f.followerYariId) || '—'}
                              </span>
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleChatByUid(f.followerUid)}
                            className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.07] hover:bg-white/15 text-white flex items-center justify-center"
                            aria-label={`Chat with ${f.followerName}`}
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={followBusyUid === f.followerUid}
                            onClick={() => void handleToggleFollowByUid(f.followerUid)}
                            className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 ${
                              isFollowingBack
                                ? 'bg-white/10 text-[#D8D2E8]'
                                : 'bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812]'
                            }`}
                          >
                            {isFollowingBack ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                Mutual
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3.5 h-3.5" />
                                Follow Back
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              )}

              {socialDrawerTab === 'following' && (
                following.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <UserPlus className="w-8 h-8 text-[#786E91] mx-auto" />
                    <p className="text-sm font-semibold text-white">Not following anyone yet</p>
                    <p className="text-xs text-[#9C92B3]">
                      Open Friends → Find Users to discover and follow DOSTI members.
                    </p>
                  </div>
                ) : (
                  following.map((f) => (
                    <div
                      key={f.id}
                      className="p-3 rounded-2xl bg-[#181426] border border-white/[0.07] flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectUid(f.followingUid)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <UserAvatar
                          uid={f.followingUid}
                          name={f.followingName}
                          avatarUrl={f.followingAvatar}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">
                            {f.followingName}
                          </p>
                          <p className="text-xs text-[#9C92B3] font-mono truncate">
                            ID:{' '}
                            <span className="selectable-id">
                              {formatDisplayId(f.followingYariId) || '—'}
                            </span>
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleChatByUid(f.followingUid)}
                          className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.07] hover:bg-white/15 text-white flex items-center justify-center"
                          aria-label={`Chat with ${f.followingName}`}
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={followBusyUid === f.followingUid}
                          onClick={() => void handleToggleFollowByUid(f.followingUid)}
                          className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-rose-500/20 text-xs font-bold text-[#D8D2E8] hover:text-rose-200"
                        >
                          Unfollow
                        </button>
                      </div>
                    </div>
                  ))
                )
              )}

              {socialDrawerTab === 'visitors' && (
                visitors.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <Eye className="w-8 h-8 text-[#786E91] mx-auto" />
                    <p className="text-sm font-semibold text-white">No profile visitors yet</p>
                    <p className="text-xs text-[#9C92B3]">
                      Whenever another user views your profile, they appear here automatically with timestamp.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Champagne-Gold Visitor Spotlight Banner (Matching Video 0:51) */}
                    <div className="rounded-3xl bg-gradient-to-b from-[#FFF9E6] via-[#FFF4D6] to-[#FBEEC8] border border-[#E5C97B]/60 p-4 text-center space-y-3 shadow-sm">
                      <p className="text-xs font-bold text-[#8A6D2F] tracking-wide">
                        — {totalVisitCount.toLocaleString()} Visitors —
                      </p>
                      <div className="flex items-center justify-center -space-x-2">
                        {visitors.slice(0, 5).map((v) => (
                          <button
                            key={`top_${v.id}`}
                            type="button"
                            onClick={() => setInspectUid(v.visitorUid)}
                            title={`View ${v.visitorName}'s full profile`}
                            className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-white shadow hover:scale-105 transition-transform bg-[#1C1630]"
                          >
                            <UserAvatar
                              uid={v.visitorUid}
                              name={v.visitorName}
                              avatarUrl={v.visitorAvatar}
                              vipTier={v.visitorVipTier}
                              size="sm"
                            />
                          </button>
                        ))}
                      </div>
                      <p className="text-xs font-semibold text-[#6E5422]">
                        <span className="font-mono font-extrabold text-[#B45309]">
                          {totalVisitCount.toLocaleString()}
                        </span>{' '}
                        users have visited your homepage. Tap any visitor below to open their full profile.
                      </p>
                      {profile.vipTier === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSocialDrawerTab(null);
                            onOpenSvip();
                          }}
                          className="w-full min-h-[40px] rounded-full bg-gradient-to-r from-[#E5C272] via-[#F2D58C] to-[#D4A74A] text-[#3B2606] text-xs font-extrabold shadow-sm hover:brightness-105 transition"
                        >
                          Enable VIP+
                        </button>
                      )}
                    </div>

                    {visitors.map((v) => {
                      const isFollowingVisitor = followingUidSet.has(v.visitorUid);
                      return (
                        <div
                          key={v.id}
                          className="p-3 rounded-2xl bg-[#181426] border border-white/[0.07] flex items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => setInspectUid(v.visitorUid)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left"
                          >
                            <UserAvatar
                              uid={v.visitorUid}
                              name={v.visitorName}
                              avatarUrl={v.visitorAvatar}
                              vipTier={v.visitorVipTier}
                              size="md"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate">
                                {v.visitorName}
                              </p>
                              <p className="text-[11px] text-[#9C92B3] truncate">
                                {formatVisitTime(v)} · {v.visitCount}{' '}
                                {v.visitCount === 1 ? 'visit' : 'visits'}
                              </p>
                            </div>
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleChatByUid(v.visitorUid)}
                              className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.07] hover:bg-white/15 text-white flex items-center justify-center"
                              aria-label={`Chat with ${v.visitorName}`}
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={followBusyUid === v.visitorUid}
                              onClick={() => void handleToggleFollowByUid(v.visitorUid)}
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 ${
                                isFollowingVisitor
                                  ? 'bg-white/10 text-[#D8D2E8]'
                                  : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                              }`}
                            >
                              {isFollowingVisitor ? 'Following' : 'Follow'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Full Profile Showcase Modal (Own Profile OR Any Visitor/Follower/Following) */}
      {inspectUid && (
        <UserProfileModal
          viewer={profile}
          targetUid={inspectUid}
          onClose={() => setInspectUid(null)}
          onOpenStore={onOpenStore}
          onOpenCp={onOpenCp}
          onStartDm={(peer) => {
            setInspectUid(null);
            setSocialDrawerTab(null);
            onStartDm(peer);
          }}
        />
      )}

      {/* Level & XP Progress Modal */}
      {showLevelModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowLevelModal(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-[#120F1C] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#F3D27A]" />
                <h2 className="text-lg font-bold text-white">Level {profile.level}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLevelModal(false)}
                aria-label="Close level dialog"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#A59BBF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A59BBF]">Progress to Level {profile.level + 1}</span>
                <span className="font-mono tabular-nums text-[#F3D27A] font-bold">
                  {profile.xp.toLocaleString()} / {nextLevelXp.toLocaleString()} XP
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#F3D27A]"
                  style={{ width: `${levelProgress}%` }}
                />
              </div>
              <p className="text-xs text-[#9C92B3] leading-relaxed pt-1">
                Level does not grow automatically — earn EXP strictly by sending virtual gifts to speakers on stage, and claim Coins Rewards at EXP milestones. Total gifted:{' '}
                <span className="font-mono tabular-nums text-white font-semibold">
                  {profile.coinsSentTotal.toLocaleString()} coins
                </span>
                .
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowLevelModal(false);
                onOpenWallet();
              }}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-bold"
            >
              Open Wallet & VIP
            </button>
          </div>
        </div>
      )}

      {/* Profile Photo Preview & Change Modal */}
      {showPhotoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowPhotoModal(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-[#120F1C] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 space-y-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Profile Photo</h2>
              <button
                type="button"
                onClick={() => setShowPhotoModal(false)}
                aria-label="Close photo preview"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#A59BBF] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="w-48 h-48 mx-auto rounded-full overflow-hidden border-2 border-[#D4AF37]/70 bg-[#1B142C] flex items-center justify-center shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
              {profile.avatarUrl &&
              (profile.avatarUrl.startsWith('https://') ||
                profile.avatarUrl.startsWith('http://') ||
                profile.avatarUrl.startsWith('/')) ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-6xl font-extrabold text-[#F3D27A]">
                  {(profile.displayName || 'Y').trim().charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-bold flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-60"
              >
                <Upload className="w-4 h-4" />
                {uploadingPhoto ? 'Uploading Photo...' : 'Change Photo from Gallery'}
              </button>

              {profile.avatarUrl && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => void handleRemovePhoto()}
                  className="w-full min-h-[44px] rounded-2xl bg-rose-500/15 text-rose-200 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-rose-500/25 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Current Photo
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditing(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto bg-[#120F1C] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="Close edit profile modal"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#A59BBF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#0B0913] border border-white/[0.08]">
              <UserAvatar
                uid={profile.uid}
                name={displayName || profile.displayName}
                avatarUrl={avatarUrl}
                vipTier={profile.vipTier}
                avatarFrame={profile.avatarFrame}
                avatarCrop={profile.avatarCrop}
                frameCustom={profile.frameCustom}
                medalCustom={profile.medalCustom}
                size="lg"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <p className="text-xs font-semibold text-white">Profile Photo</p>
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {uploadingPhoto ? 'Uploading...' : 'Choose from Gallery'}
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Display Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Bio</label>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as GenderOption)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                  >
                    <option value="unspecified">Unspecified</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">Country</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">Or Paste Image URL (optional)</label>
                <input
                  type="text"
                  maxLength={500}
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://... or /api/avatars/..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-bold"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
