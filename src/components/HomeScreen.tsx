import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck,
  Search,
  Plus,
  Lock,
  Mic,
  Coins,
  UserPlus,
  MessageSquare,
  Crown,
  RotateCcw,
  Flame,
  Megaphone,
  Share2,
  Shield,
  X,
} from 'lucide-react';
import { collection, doc, getDoc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import { getSvipIdClass, getSvipNameClass, ROOM_BACKGROUND_META, YARI_ASSETS } from '../lib/assets';
import {
  closeVoiceRoom,
  deduplicateRoomsByHost,
  getDailyRewardClaims,
  getTodayDailyRewardDateKey,
  pickPrimaryRoomForHost,
  reopenOwnVoiceRoom,
  searchActiveRoomsByNumber,
  searchUsersByIdNumber,
  sortPromoBanners,
  verifyAndJoinRoom,
} from '../lib/firestoreService';
import { getBannerTheme } from '../lib/promoBannerThemes';
import { getListBorderSpec, resolveRoomThemeBackdrop } from '../lib/roomThemeCatalog';
import { isUserLiveOnline } from '../lib/presence';
import { syncUserDecorations } from '../lib/storeCatalog';
import type {
  CpBond,
  FamilyGroup,
  PromoBanner,
  PublicProfile,
  SiteCustomization,
  UserFollow,
  VoiceRoom,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { CreateRoomModal } from './CreateRoomModal';
import { UserProfileModal } from './UserProfileModal';
import { PromoBannerApplyModal } from './PromoBannerApplyModal';
import { DailyRewardModal } from './DailyRewardModal';

interface HomeScreenProps {
  profile: PublicProfile;
  coinBalance: number;
  isAdmin: boolean;
  onEnterRoom: (roomId: string) => void;
  onOpenWallet: () => void;
  onOpenSvip: () => void;
  onOpenRankings: (tab?: 'gifting' | 'cp' | 'family') => void;
  onOpenCp?: () => void;
  onOpenFamily?: () => void;
  onOpenFriends: () => void;
  onOpenAdmin: () => void;
  onOpenBannerAdmin?: () => void;
  onOpenShareApp?: () => void;
  onStartDm: (peer: PublicProfile) => void;
}

const HOME_CATEGORY_TABS: { id: string; label: string }[] = [
  { id: 'All', label: 'Popular' },
  { id: 'Gaming', label: 'Game' },
  { id: 'Music', label: 'Video/Music' },
];

const HEX_CLIP = 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';

interface RecentRoomEntry {
  id: string;
  roomNumber: string;
  title: string;
  announcement: string;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  roomAvatar: string;
  backgroundKey: VoiceRoom['backgroundKey'];
  maxSeats: number;
  visitedAt: number;
}

function getCountryFlag(country?: string): string {
  const c = (country || '').trim().toLowerCase();
  if (c.includes('india')) return '🇮🇳';
  if (c.includes('pakistan')) return '🇵🇰';
  if (c.includes('bangladesh')) return '🇧🇩';
  if (c.includes('nepal')) return '🇳🇵';
  if (c.includes('uae') || c.includes('dubai') || c.includes('emirates')) return '🇦🇪';
  if (c.includes('saudi')) return '🇸🇦';
  if (c.includes('usa') || c.includes('united states')) return '🇺🇸';
  if (c.includes('uk') || c.includes('united kingdom') || c.includes('britain')) return '🇬🇧';
  if (c.includes('indonesia')) return '🇮🇩';
  if (c.includes('egypt')) return '🇪🇬';
  if (c.includes('philippines')) return '🇵🇭';
  if (c.includes('malaysia')) return '🇲🇾';
  if (c.includes('turkey')) return '🇹🇷';
  return '🇮🇳';
}

function readRecentRooms(uid: string): RecentRoomEntry[] {
  try {
    const raw = window.localStorage.getItem(`yari_recent_rooms_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is RecentRoomEntry => Boolean(item && typeof item.id === 'string'));
  } catch {
    return [];
  }
}

function saveRecentRoom(uid: string, room: VoiceRoom): RecentRoomEntry[] {
  if (room.hostId === uid) return readRecentRooms(uid);
  const current = readRecentRooms(uid).filter((r) => r.id !== room.id);
  const entry: RecentRoomEntry = {
    id: room.id,
    roomNumber: room.roomNumber,
    title: room.title,
    announcement: room.announcement || '',
    hostId: room.hostId,
    hostName: room.hostName,
    hostAvatar: room.hostAvatar || '',
    roomAvatar: room.roomAvatar || '',
    backgroundKey: room.backgroundKey || 'royal',
    maxSeats: room.maxSeats || 10,
    visitedAt: Date.now(),
  };
  const next = [entry, ...current].slice(0, 30);
  try {
    window.localStorage.setItem(`yari_recent_rooms_${uid}`, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

function isValidPhotoUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  );
}

function TilePhoto({
  src,
  name,
  className = 'w-full h-full',
  textClass = 'text-[10px]',
}: {
  src?: string;
  name?: string;
  className?: string;
  textClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initial = (name || 'Y').trim().charAt(0).toUpperCase() || 'Y';
  if (isValidPhotoUrl(src) && !failed) {
    return (
      <img
        src={src}
        alt={name || 'User'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }
  return (
    <span
      className={`${className} flex items-center justify-center bg-gradient-to-br from-[#3B2667] to-[#1A1030] font-extrabold text-[#FDE68A] select-none ${textClass}`}
    >
      {initial}
    </span>
  );
}

function RoomHouseIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 12.2L14 4.5L23.5 12.2V20.5C23.5 22.15 22.15 23.5 20.5 23.5H7.5C5.85 23.5 4.5 22.15 4.5 20.5V12.2Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 18.2V14.8M14 18.2V12.2M17.5 18.2V15.4"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AudioBarsIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <rect x="2" y="8" width="2.4" height="6" rx="1.2" />
      <rect x="6.8" y="3.5" width="2.4" height="10.5" rx="1.2" />
      <rect x="11.6" y="6" width="2.4" height="8" rx="1.2" />
    </svg>
  );
}

export function HomeScreen({
  profile,
  coinBalance,
  isAdmin,
  onEnterRoom,
  onOpenWallet,
  onOpenSvip,
  onOpenRankings,
  onOpenCp,
  onOpenFamily,
  onOpenFriends,
  onOpenAdmin,
  onOpenBannerAdmin,
  onOpenShareApp,
  onStartDm,
}: HomeScreenProps) {
  const [activeFeed, setActiveFeed] = useState<'popular' | 'mine'>('popular');
  const [mineSubTab, setMineSubTab] = useState<'recently' | 'follow'>('recently');
  const [recentRooms, setRecentRooms] = useState<RecentRoomEntry[]>(() => readRecentRooms(profile.uid));
  const [followedHostUids, setFollowedHostUids] = useState<Set<string>>(new Set());
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [myRoom, setMyRoom] = useState<VoiceRoom | null>(null);
  const [loadingMyRoom, setLoadingMyRoom] = useState(true);
  const [allUsers, setAllUsers] = useState<PublicProfile[]>([]);
  const [activeCpBonds, setActiveCpBonds] = useState<CpBond[]>([]);
  const [activeFamilies, setActiveFamilies] = useState<FamilyGroup[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [remoteUserMatches, setRemoteUserMatches] = useState<PublicProfile[]>([]);
  const [remoteRoomMatches, setRemoteRoomMatches] = useState<VoiceRoom[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [passwordRoom, setPasswordRoom] = useState<VoiceRoom | null>(null);
  const [roomPasswordInput, setRoomPasswordInput] = useState('');
  const [joiningError, setJoiningError] = useState<string | null>(null);
  const [joiningBusy, setJoiningBusy] = useState(false);
  const [selectedUserCard, setSelectedUserCard] = useState<PublicProfile | null>(null);
  const [siteConfig, setSiteConfig] = useState<SiteCustomization | null>(null);
  const [adminPattiBanners, setAdminPattiBanners] = useState<PromoBanner[]>([]);
  const [topStripIdx, setTopStripIdx] = useState(0);
  const [selectedApplyBanner, setSelectedApplyBanner] = useState<PromoBanner | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [showDailyReward, setShowDailyReward] = useState(false);
  const [dailyRewardClaimedToday, setDailyRewardClaimedToday] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const bannerScrollRef = useRef<HTMLDivElement | null>(null);
  const cleanedDuplicateRoomIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const id = window.setInterval(() => setPresenceNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const todayKey = getTodayDailyRewardDateKey();
    void getDailyRewardClaims(profile.uid)
      .then((claims) => {
        if (!cancelled) {
          setDailyRewardClaimedToday(claims.some((c) => c.dateKey === todayKey));
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [profile.uid]);

  useEffect(() => {
    const roomsQ = query(
      collection(db, 'rooms'),
      where('status', '==', 'active'),
      limit(60)
    );
    const unsubRooms = onSnapshot(
      roomsQ,
      (snap) => {
        const rawList = snap.docs.map((d) => d.data() as VoiceRoom);
        setRooms(deduplicateRoomsByHost(rawList));
        setLoadingRooms(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'rooms')
    );

    const myRoomsQ = query(
      collection(db, 'rooms'),
      where('hostId', '==', profile.uid),
      limit(20)
    );
    const unsubMyRoom = onSnapshot(
      myRoomsQ,
      (snap) => {
        const owned = snap.docs.map((d) => d.data() as VoiceRoom);
        const preferred = pickPrimaryRoomForHost(owned, profile.uid);
        setMyRoom(preferred);
        setLoadingMyRoom(false);

        // Auto-close any extra legacy active rooms owned by this user so only 1 room remains live
        if (preferred) {
          for (const extra of owned) {
            if (
              extra.id !== preferred.id &&
              extra.status === 'active' &&
              !cleanedDuplicateRoomIdsRef.current.has(extra.id)
            ) {
              cleanedDuplicateRoomIdsRef.current.add(extra.id);
              void closeVoiceRoom(extra.id).catch(() => {
                // Best-effort cleanup of legacy duplicate room
              });
            }
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'rooms')
    );

    const usersQ = query(
      collection(db, 'public_profiles'),
      where('isBanned', '==', false),
      limit(120)
    );
    const unsubUsers = onSnapshot(
      usersQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PublicProfile);
        syncUserDecorations(list);
        setAllUsers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'public_profiles')
    );

    const unsubSiteConfig = onSnapshot(
      doc(db, 'app_config', 'site_customization'),
      (snap) => {
        setSiteConfig(snap.exists() ? (snap.data() as SiteCustomization) : null);
      },
      () => setSiteConfig(null)
    );

    const promoQ = query(
      collection(db, 'promo_banners'),
      where('isActive', '==', true),
      limit(30)
    );
    const unsubPromoBanners = onSnapshot(
      promoQ,
      (snap) => {
        setAdminPattiBanners(sortPromoBanners(snap.docs.map((d) => d.data() as PromoBanner)));
      },
      () => setAdminPattiBanners([])
    );

    const cpQ = query(
      collection(db, 'cp_bonds'),
      where('status', '==', 'active'),
      limit(50)
    );
    const unsubCpBonds = onSnapshot(
      cpQ,
      (snap) => {
        setActiveCpBonds(snap.docs.map((d) => d.data() as CpBond));
      },
      () => setActiveCpBonds([])
    );

    const familiesQ = query(
      collection(db, 'families'),
      where('status', '==', 'active'),
      limit(100)
    );
    const unsubFamilies = onSnapshot(
      familiesQ,
      (snap) => {
        setActiveFamilies(snap.docs.map((d) => d.data() as FamilyGroup));
      },
      () => setActiveFamilies([])
    );

    const followsQ = query(
      collection(db, 'follows'),
      where('followerUid', '==', profile.uid),
      limit(200)
    );
    const unsubFollows = onSnapshot(
      followsQ,
      (snap) => {
        const uids = new Set<string>();
        snap.docs.forEach((d) => {
          const data = d.data() as UserFollow;
          if (data.followingUid) uids.add(data.followingUid);
        });
        setFollowedHostUids(uids);
      },
      () => setFollowedHostUids(new Set())
    );

    return () => {
      unsubRooms();
      unsubMyRoom();
      unsubUsers();
      unsubSiteConfig();
      unsubPromoBanners();
      unsubCpBonds();
      unsubFamilies();
      unsubFollows();
    };
  }, [profile.uid]);

  // Keep Recently visited rooms fresh when returning to Mine tab
  useEffect(() => {
    setRecentRooms(readRecentRooms(profile.uid));
  }, [profile.uid, activeFeed]);

  const onlineUsers = useMemo(
    () => allUsers.filter((u) => isUserLiveOnline(u, presenceNowMs, profile.uid)),
    [allUsers, presenceNowMs, profile.uid]
  );

  // Count strictly real, live online users currently inside each room
  const liveRoomCountById = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of onlineUsers) {
      if (u.currentRoomId) {
        counts.set(u.currentRoomId, (counts.get(u.currentRoomId) ?? 0) + 1);
      }
    }
    return counts;
  }, [onlineUsers]);

  // ONLY rooms with at least 1 genuinely online user appear in Popular / Live feeds
  const liveRooms = useMemo(() => {
    return rooms
      .filter((r) => (liveRoomCountById.get(r.id) ?? 0) > 0)
      .sort((a, b) => {
        const diff = (liveRoomCountById.get(b.id) ?? 0) - (liveRoomCountById.get(a.id) ?? 0);
        if (diff !== 0) return diff;
        return (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0);
      });
  }, [rooms, liveRoomCountById]);

  const userByUid = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    for (const u of allUsers) map.set(u.uid, u);
    map.set(profile.uid, profile);
    return map;
  }, [allUsers, profile]);

  const topRankedUsers = useMemo(
    () =>
      [...allUsers]
        .sort((a, b) => {
          const giftDiff =
            b.coinsReceivedTotal + b.coinsSentTotal - (a.coinsReceivedTotal + a.coinsSentTotal);
          if (giftDiff !== 0) return giftDiff;
          const xpDiff = (b.xp || 0) - (a.xp || 0);
          if (xpDiff !== 0) return xpDiff;
          return (isValidPhotoUrl(b.avatarUrl) ? 1 : 0) - (isValidPhotoUrl(a.avatarUrl) ? 1 : 0);
        })
        .slice(0, 3),
    [allUsers]
  );

  // Top CP couple photos for Home CP Tile (uses live active cp_bonds + latest profile photos, falls back to top 2 users)
  const topCpPairPhotos = useMemo(() => {
    const sorted = [...activeCpBonds].sort((a, b) => {
      const typeDiff = (b.bondType === 'cp' ? 1 : 0) - (a.bondType === 'cp' ? 1 : 0);
      if (typeDiff !== 0) return typeDiff;
      if ((b.intimacyExp || 0) !== (a.intimacyExp || 0)) {
        return (b.intimacyExp || 0) - (a.intimacyExp || 0);
      }
      return (b.level || 1) - (a.level || 1);
    });
    if (sorted.length > 0) {
      const top = sorted[0];
      const leftUser = userByUid.get(top.requesterUid);
      const rightUser = userByUid.get(top.recipientUid);
      return {
        left: {
          name: leftUser?.displayName || top.requesterName,
          avatarUrl: leftUser?.avatarUrl || top.requesterAvatar,
        },
        right: {
          name: rightUser?.displayName || top.recipientName,
          avatarUrl: rightUser?.avatarUrl || top.recipientAvatar,
        },
      };
    }
    const u0 = topRankedUsers[0];
    const u1 = topRankedUsers[1] || profile;
    return {
      left: { name: u0?.displayName || 'CP', avatarUrl: u0?.avatarUrl || '' },
      right: { name: u1?.displayName || 'CP', avatarUrl: u1?.avatarUrl || '' },
    };
  }, [activeCpBonds, userByUid, topRankedUsers, profile]);

  // Top Family showcase photos for Home Family Tile (top family hex cover + real member/family photos)
  const familyTileShowcase = useMemo(() => {
    const familyGiftScore = new Map<string, number>();
    const membersByFamily = new Map<string, PublicProfile[]>();
    for (const u of allUsers) {
      if (u.familyId) {
        const score = (u.coinsSentTotal || 0) + (u.coinsReceivedTotal || 0);
        familyGiftScore.set(u.familyId, (familyGiftScore.get(u.familyId) || 0) + score);
        const list = membersByFamily.get(u.familyId) || [];
        list.push(u);
        membersByFamily.set(u.familyId, list);
      }
    }
    const sortedFamilies = [...activeFamilies].sort((a, b) => {
      const aTotal = (a.activePoints || 0) + (familyGiftScore.get(a.id) || 0);
      const bTotal = (b.activePoints || 0) + (familyGiftScore.get(b.id) || 0);
      if (bTotal !== aTotal) return bTotal - aTotal;
      if (b.level !== a.level) return b.level - a.level;
      return b.memberCount - a.memberCount;
    });

    const leadFamily = sortedFamilies[0];
    const leadLeader = leadFamily ? userByUid.get(leadFamily.leaderUid) : undefined;
    const heroPhoto = {
      name: leadFamily?.name || topRankedUsers[0]?.displayName || 'Family',
      src:
        (isValidPhotoUrl(leadFamily?.coverUrl) ? leadFamily?.coverUrl : '') ||
        leadLeader?.avatarUrl ||
        leadFamily?.leaderAvatar ||
        topRankedUsers[0]?.avatarUrl ||
        '',
    };

    const cluster: { key: string; name: string; src: string }[] = [];
    const seenKeys = new Set<string>();
    // First add other top families' covers or members from lead family
    const leadMembers = leadFamily ? membersByFamily.get(leadFamily.id) || [] : [];
    for (const m of leadMembers) {
      if (cluster.length >= 5) break;
      if (!seenKeys.has(m.uid)) {
        seenKeys.add(m.uid);
        cluster.push({ key: m.uid, name: m.displayName, src: m.avatarUrl || '' });
      }
    }
    for (const fam of sortedFamilies.slice(1)) {
      if (cluster.length >= 5) break;
      const ldr = userByUid.get(fam.leaderUid);
      const src =
        (isValidPhotoUrl(fam.coverUrl) ? fam.coverUrl : '') ||
        ldr?.avatarUrl ||
        fam.leaderAvatar ||
        '';
      if (!seenKeys.has(fam.id)) {
        seenKeys.add(fam.id);
        cluster.push({ key: fam.id, name: fam.name, src });
      }
    }
    for (const u of topRankedUsers) {
      if (cluster.length >= 5) break;
      if (!seenKeys.has(u.uid)) {
        seenKeys.add(u.uid);
        cluster.push({ key: u.uid, name: u.displayName, src: u.avatarUrl || '' });
      }
    }
    return { heroPhoto, cluster: cluster.slice(0, 5) };
  }, [activeFamilies, allUsers, userByUid, topRankedUsers]);

  useEffect(() => {
    const q = searchTerm.trim();
    const digits = q.replace(/[^0-9]/g, '');
    if (!q || !digits) {
      setRemoteUserMatches([]);
      setRemoteRoomMatches([]);
      setSearchingRemote(false);
      return;
    }

    let cancelled = false;
    setSearchingRemote(true);
    const timer = window.setTimeout(async () => {
      try {
        const [foundUsers, foundRooms] = await Promise.all([
          searchUsersByIdNumber(q, { isAdmin }),
          searchActiveRoomsByNumber(q),
        ]);
        if (!cancelled) {
          setRemoteUserMatches(foundUsers);
          setRemoteRoomMatches(foundRooms);
        }
      } finally {
        if (!cancelled) setSearchingRemote(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchTerm, isAdmin]);

  const matchedUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const digits = q.replace(/[^0-9]/g, '');

    const pool = new Map<string, PublicProfile>();
    for (const u of remoteUserMatches) pool.set(u.uid, u);
    for (const u of allUsers) {
      if (!pool.has(u.uid)) pool.set(u.uid, u);
    }
    if (!pool.has(profile.uid)) pool.set(profile.uid, profile);

    const results = Array.from(pool.values()).filter((u) => {
      const cleanId = formatDisplayId(u.yariId).toLowerCase();
      return (
        (digits.length > 0 && cleanId.includes(digits)) ||
        cleanId.includes(q) ||
        u.yariId.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q)
      );
    });

    // Put exact ID matches at the very top
    results.sort((a, b) => {
      const aExact = digits.length > 0 && formatDisplayId(a.yariId) === digits ? 0 : 1;
      const bExact = digits.length > 0 && formatDisplayId(b.yariId) === digits ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      const aLive = isUserLiveOnline(a, presenceNowMs, profile.uid) ? 1 : 0;
      const bLive = isUserLiveOnline(b, presenceNowMs, profile.uid) ? 1 : 0;
      return bLive - aLive;
    });

    return results.slice(0, 15);
  }, [searchTerm, remoteUserMatches, allUsers, profile, presenceNowMs]);

  const filteredRooms = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const digits = q.replace(/[^0-9]/g, '');

    const pool = new Map<string, VoiceRoom>();
    if (q) {
      // During explicit search, also consider remote room matches that currently have live users
      for (const r of remoteRoomMatches) {
        if ((liveRoomCountById.get(r.id) ?? 0) > 0) pool.set(r.id, r);
      }
    }
    for (const r of liveRooms) {
      if (!pool.has(r.id)) pool.set(r.id, r);
    }

    return Array.from(pool.values()).filter((r) => {
      const catMatch = q ? true : selectedCategory === 'All' || r.category === selectedCategory;
      const textMatch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.roomNumber.includes(q) ||
        (digits.length > 0 && r.roomNumber.includes(digits)) ||
        r.hostName.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [liveRooms, liveRoomCountById, remoteRoomMatches, selectedCategory, searchTerm]);

  const activeRoomByHostUid = useMemo(() => {
    const map = new Map<string, VoiceRoom>();
    for (const r of liveRooms) map.set(r.hostId, r);
    return map;
  }, [liveRooms]);

  const otherActiveRooms = useMemo(
    () => liveRooms.filter((r) => r.hostId !== profile.uid),
    [liveRooms, profile.uid]
  );

  const roomById = useMemo(() => {
    const map = new Map<string, VoiceRoom>();
    for (const r of rooms) map.set(r.id, r);
    return map;
  }, [rooms]);

  const followedRooms = useMemo(() => {
    if (followedHostUids.size === 0) return [];
    return rooms
      .filter((r) => r.hostId !== profile.uid && followedHostUids.has(r.hostId))
      .sort(
        (a, b) =>
          (liveRoomCountById.get(b.id) ?? 0) - (liveRoomCountById.get(a.id) ?? 0) ||
          (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0)
      );
  }, [rooms, followedHostUids, profile.uid, liveRoomCountById]);

  const handleRoomTap = async (room: VoiceRoom) => {
    setJoiningError(null);
    if (room.isPrivate && room.hostId !== profile.uid && room.passwordHash) {
      setPasswordRoom(room);
      setRoomPasswordInput('');
      return;
    }
    setJoiningBusy(true);
    try {
      await verifyAndJoinRoom(room, profile);
      setRecentRooms(saveRecentRoom(profile.uid, room));
      onEnterRoom(room.id);
    } catch (err) {
      setActionToast(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setJoiningBusy(false);
    }
  };

  const handleRecentRoomEntryTap = async (entry: RecentRoomEntry) => {
    if (joiningBusy) return;
    const live = roomById.get(entry.id);
    if (live) {
      await handleRoomTap(live);
      return;
    }
    setJoiningBusy(true);
    try {
      const snap = await getDoc(doc(db, 'rooms', entry.id));
      if (!snap.exists()) {
        setActionToast('This voice room is no longer available.');
        return;
      }
      const freshRoom = snap.data() as VoiceRoom;
      if (freshRoom.status !== 'active') {
        setActionToast('This voice room is currently closed.');
        return;
      }
      setJoiningBusy(false);
      await handleRoomTap(freshRoom);
    } catch (err) {
      setActionToast(err instanceof Error ? err.message : 'Unable to enter room.');
    } finally {
      setJoiningBusy(false);
    }
  };

  const handleOpenOrCreateMyRoom = async () => {
    if (loadingMyRoom || joiningBusy) return;
    if (!myRoom) {
      setShowCreateModal(true);
      return;
    }
    if (myRoom.status === 'suspended') {
      setActionToast('Your voice room is suspended by an administrator. Each user can create only one room.');
      return;
    }
    setJoiningBusy(true);
    try {
      if (myRoom.status === 'closed') {
        await reopenOwnVoiceRoom(myRoom, profile);
      } else {
        await verifyAndJoinRoom(myRoom, profile);
      }
      onEnterRoom(myRoom.id);
    } catch (err) {
      setActionToast(err instanceof Error ? err.message : 'Unable to open your voice room.');
    } finally {
      setJoiningBusy(false);
    }
  };

  const handlePrivateJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordRoom) return;
    setJoiningBusy(true);
    setJoiningError(null);
    try {
      await verifyAndJoinRoom(passwordRoom, profile, roomPasswordInput);
      const targetId = passwordRoom.id;
      setPasswordRoom(null);
      setRoomPasswordInput('');
      onEnterRoom(targetId);
    } catch (err) {
      setJoiningError(err instanceof Error ? err.message : 'Incorrect password.');
    } finally {
      setJoiningBusy(false);
    }
  };

  const getRoomBackdrop = (key: VoiceRoom['backgroundKey']) => {
    const img = YARI_ASSETS.roomBackgrounds[key];
    const meta = ROOM_BACKGROUND_META.find((b) => b.key === key);
    return { img, gradient: meta?.fallbackGradient || 'from-[#2A1748] to-[#0B0814]' };
  };

  const handleAdminPromoTap = async (banner: PromoBanner) => {
    if (banner.actionType === 'wallet') {
      onOpenWallet();
      return;
    }
    if (banner.actionType === 'svip') {
      onOpenSvip();
      return;
    }
    if (banner.actionType === 'rankings') {
      onOpenRankings();
      return;
    }
    if (banner.actionType === 'room' && banner.targetRoomNumber.trim()) {
      const targetNo = banner.targetRoomNumber.trim();
      const localMatch = rooms.find((r) => r.roomNumber === targetNo);
      if (localMatch) {
        void handleRoomTap(localMatch);
        return;
      }
      try {
        const remote = await searchActiveRoomsByNumber(targetNo);
        if (remote.length > 0) {
          void handleRoomTap(remote[0]);
          return;
        }
      } catch {
        // fallback below
      }
      setActionToast(`Room ID ${targetNo} is currently offline.`);
      return;
    }
    setSelectedApplyBanner(banner);
  };

  const topStripPattis = useMemo(
    () => adminPattiBanners.filter((b) => b.placement === 'top_strip' || b.placement === 'both'),
    [adminPattiBanners]
  );

  const carouselAdminPattis = useMemo(
    () => adminPattiBanners.filter((b) => b.placement === 'carousel' || b.placement === 'both'),
    [adminPattiBanners]
  );

  useEffect(() => {
    if (topStripPattis.length <= 1) {
      setTopStripIdx(0);
      return;
    }
    const id = window.setInterval(() => {
      setTopStripIdx((prev) => (prev + 1) % topStripPattis.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [topStripPattis.length]);

  const basePromoBanners = [
    {
      id: 'friends-night',
      badge: 'LIVE STAGE',
      badgeClass: 'bg-[#D4AF37] text-[#0B0812]',
      ctaClass: 'bg-[#D4AF37] text-[#0B0812]',
      title: 'DOSTI Friends Night',
      subtitle: 'Live 20-mic voice rooms · Send stage gifts in real time',
      cta: liveRooms.length > 0 ? 'Join Top Room' : myRoom ? 'Enter My Room' : 'Create My Room',
      image: YARI_ASSETS.roomBackgrounds.royal,
      gradient: 'from-[#2D1458] via-[#4C1D95] to-[#1E1B4B]',
      onClick: () => {
        if (liveRooms.length > 0) {
          void handleRoomTap(liveRooms[0]);
        } else {
          void handleOpenOrCreateMyRoom();
        }
      },
    },
    {
      id: 'vip-sovereign',
      badge: 'SVIP CLUB',
      badgeClass: 'bg-[#FDE047] text-[#1A0D02]',
      ctaClass: 'bg-[#D4AF37] text-[#0B0812]',
      title: 'Sovereign SVIP Club',
      subtitle: 'Unlock royal avatar frames, animated room entrances & XP boosts',
      cta: 'Explore SVIP',
      image: YARI_ASSETS.svip.imperialEntrance,
      gradient: 'from-[#422006] via-[#78350F] to-[#1C122C]',
      onClick: onOpenSvip,
    },
    {
      id: 'charm-rankings',
      badge: 'LEADERBOARD',
      badgeClass: 'bg-pink-300 text-[#280515]',
      ctaClass: 'bg-[#D4AF37] text-[#0B0812]',
      title: 'Charm & Wealth Rankings',
      subtitle: 'Climb the live leaderboard with verified gift diamonds',
      cta: 'View Rankings',
      image: YARI_ASSETS.roomBackgrounds.velvet,
      gradient: 'from-[#500724] via-[#701A75] to-[#1A102E]',
      onClick: () => onOpenRankings('gifting'),
    },
  ];

  const mappedAdminCarousel = carouselAdminPattis.map((b) => {
    const theme = getBannerTheme(b.themeKey);
    return {
      id: `patti-${b.id}`,
      badge: b.badge,
      badgeClass: theme.badgeClass,
      ctaClass: theme.ctaClass,
      title: b.title,
      subtitle: b.subtitle || 'Official DOSTI Announcement',
      cta: b.ctaLabel || 'Apply Now',
      image: b.imageUrl || '',
      gradient: theme.heroGradient,
      onClick: () => void handleAdminPromoTap(b),
    };
  });

  const legacyCustomBanner =
    siteConfig?.homeBannerEnabled && siteConfig.homeBannerTitle.trim()
      ? [
          {
            id: 'admin-custom-banner',
            badge: 'OFFICIAL EVENT',
            badgeClass: 'bg-[#FDE047] text-[#1A0D02]',
            ctaClass: 'bg-[#D4AF37] text-[#0B0812]',
            title: siteConfig.homeBannerTitle,
            subtitle: siteConfig.homeBannerSubtitle || 'Official DOSTI Special Event',
            cta: 'Explore Now',
            image: siteConfig.homeBannerImageUrl || YARI_ASSETS.roomBackgrounds.royal,
            gradient: 'from-[#78350F] via-[#581C87] to-[#1E1B4B]',
            onClick: () => {
              if (siteConfig.profileEventTarget === 'wallet') onOpenWallet();
              else if (siteConfig.profileEventTarget === 'rankings') onOpenRankings();
              else onOpenSvip();
            },
          },
        ]
      : [];

  const promoBanners = [...mappedAdminCarousel, ...legacyCustomBanner, ...basePromoBanners];

  const handleBannerScroll = () => {
    const el = bannerScrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / (el.clientWidth * 0.88));
    setActiveBannerIdx(Math.max(0, Math.min(promoBanners.length - 1, idx)));
  };

  const scrollToBanner = (idx: number) => {
    setActiveBannerIdx(idx);
    const el = bannerScrollRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * (el.clientWidth * 0.88), behavior: 'smooth' });
  };

  // Smooth auto-slide for the Home Hero Banner Carousel
  useEffect(() => {
    if (promoBanners.length <= 1 || activeFeed !== 'popular') return;
    const id = window.setInterval(() => {
      setActiveBannerIdx((prev) => {
        const next = (prev + 1) % promoBanners.length;
        const el = bannerScrollRef.current;
        if (el) {
          el.scrollTo({ left: next * (el.clientWidth * 0.88), behavior: 'smooth' });
        }
        return next;
      });
    }, 5200);
    return () => window.clearInterval(id);
  }, [promoBanners.length, activeFeed]);

  return (
    <div className="pb-24 lg:pb-10">
      {/* Top Radiant Champagne-Gold Header Bar: [My Room Icon] — Mine | Popular — [Search] */}
      <div className="sticky top-0 z-30 bg-gradient-to-b from-[#D4AF37]/25 via-[#191229]/95 to-[#07060B]/95 backdrop-blur-md border-b border-white/[0.06] lg:rounded-3xl lg:border lg:border-[#D4AF37]/20 lg:mb-5">
        <div className="h-[56px] px-3 sm:px-5 flex items-center justify-between gap-2">
          {/* Left: My Room / One-Time Create Room House-Wave Button */}
          <button
            type="button"
            disabled={loadingMyRoom || joiningBusy}
            onClick={() => void handleOpenOrCreateMyRoom()}
            aria-label={myRoom ? 'Open my voice room' : 'Create my voice room'}
            title={myRoom ? `My Room: ${myRoom.title}` : 'Create your permanent voice room'}
            className="min-h-[44px] min-w-[44px] px-2 rounded-2xl flex items-center justify-center gap-1.5 text-[#F3D27A] hover:bg-white/10 active:scale-95 transition shrink-0"
          >
            <RoomHouseIcon className="w-6 h-6" />
            <span className="hidden sm:inline text-xs font-bold text-[#F3D27A] whitespace-nowrap">
              {myRoom ? 'My Room' : 'Create'}
            </span>
          </button>

          {/* Center: Mine | Popular Tabs with active indicator */}
          <nav aria-label="Home feed" className="flex items-center gap-7 sm:gap-9">
            <button
              type="button"
              onClick={() => setActiveFeed('mine')}
              className={`relative min-h-[44px] px-1 flex flex-col items-center justify-center text-base sm:text-lg transition whitespace-nowrap ${
                activeFeed === 'mine'
                  ? 'font-extrabold text-white'
                  : 'font-medium text-[#B8AED0] hover:text-white'
              }`}
            >
              <span>Mine</span>
              {activeFeed === 'mine' && (
                <span className="absolute bottom-1.5 w-5 h-1 rounded-full bg-[#F3D27A]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveFeed('popular')}
              className={`relative min-h-[44px] px-1 flex flex-col items-center justify-center text-base sm:text-lg transition whitespace-nowrap ${
                activeFeed === 'popular'
                  ? 'font-extrabold text-white'
                  : 'font-medium text-[#B8AED0] hover:text-white'
              }`}
            >
              <span>Popular</span>
              {activeFeed === 'popular' && (
                <span className="absolute bottom-1.5 w-5 h-1 rounded-full bg-[#F3D27A]" />
              )}
            </button>
          </nav>

          {/* Right: Share App Link + Admin Shield + Search Toggle */}
          <div className="flex items-center gap-1 shrink-0">
            {onOpenShareApp && (
              <button
                type="button"
                onClick={onOpenShareApp}
                aria-label="Share DOSTI app link"
                title="Share DOSTI App Link"
                className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-[#F3D27A] hover:bg-white/10 active:scale-95 transition"
              >
                <Share2 className="w-5 h-5" />
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label="Open Admin Console"
                className="lg:hidden min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-[#F3D27A] hover:bg-white/10 transition"
              >
                <Shield className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowSearchBar((prev) => !prev);
                if (showSearchBar) setSearchTerm('');
              }}
              aria-label={showSearchBar ? 'Close search' : 'Search voice rooms'}
              className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-[#F5F3FA] hover:bg-white/10 active:scale-95 transition"
            >
              {showSearchBar ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Expandable Search Input */}
        {showSearchBar && (
          <div className="px-4 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8D82A8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search any User ID number, name, or Room ID..."
                className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#0B0913]/90 border border-[#D4AF37]/35 text-sm text-white placeholder:text-[#8D82A8] focus:outline-none focus:border-[#F3D27A]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Main Content Container */}
      <div className="px-3.5 sm:px-5 lg:px-0 pt-3.5 lg:pt-0 space-y-4 sm:space-y-5">
        {/* Instant Global User ID & Room Search Results */}
        {showSearchBar && searchTerm.trim().length > 0 && (
          <section
            aria-label="Search results"
            className="p-4 rounded-3xl bg-[#141022] border border-[#D4AF37]/40 space-y-4 shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Search className="w-4 h-4 text-[#F3D27A] shrink-0" />
                <h2 className="text-sm font-extrabold text-white truncate">
                  Search Results for &ldquo;{searchTerm.trim()}&rdquo;
                </h2>
              </div>
              {searchingRemote && (
                <span className="text-[11px] font-semibold text-[#F3D27A] animate-pulse shrink-0">
                  Searching ID...
                </span>
              )}
            </div>

            {/* Matching Users by ID or Name */}
            {matchedUsers.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9C92B3]">
                  Users ({matchedUsers.length})
                </p>
                <div className="space-y-2">
                  {matchedUsers.map((u) => {
                    const cleanId = formatDisplayId(u.yariId);
                    const isExact =
                      searchTerm.trim().replace(/[^0-9]/g, '') === cleanId && cleanId.length > 0;
                    const liveHostRoom = activeRoomByHostUid.get(u.uid);
                    return (
                      <div
                        key={u.uid}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition ${
                          isExact
                            ? 'bg-[#D4AF37]/15 border-[#F3D27A]/60'
                            : 'bg-[#0D0A17] border-white/[0.08]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedUserCard(u)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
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
                            isOnline={isUserLiveOnline(u, presenceNowMs, profile.uid)}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className={`text-sm font-bold truncate ${getSvipNameClass(u.vipTier, 'text-white')}`}>
                                {u.displayName}
                                {u.uid === profile.uid ? ' (You)' : ''}
                              </p>
                              {isExact && (
                                <span className="px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#0B0812] text-[10px] font-extrabold">
                                  ID Match
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-mono tabular-nums text-[#F3D27A] truncate">
                              ID{' '}
                              <span className={`selectable-id ${getSvipIdClass(u.vipTier, 'text-[#F3D27A]')}`}>
                                {cleanId}
                              </span>{' '}
                              · Lv.{u.level} ·{' '}
                              {isUserLiveOnline(u, presenceNowMs, profile.uid) ? 'Online' : 'Offline'}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {liveHostRoom && (
                            <button
                              type="button"
                              onClick={() => void handleRoomTap(liveHostRoom)}
                              className="min-h-[36px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1"
                            >
                              <Mic className="w-3.5 h-3.5" />
                              Room
                            </button>
                          )}
                          {u.uid !== profile.uid && (
                            <button
                              type="button"
                              onClick={() => onStartDm(u)}
                              className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.08] hover:bg-white/15 text-white flex items-center justify-center"
                              title="Message"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedUserCard(u)}
                            className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-xs font-extrabold"
                          >
                            View
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Matching Live Rooms */}
            {filteredRooms.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9C92B3]">
                  Live Voice Rooms ({filteredRooms.length})
                </p>
                <div className="space-y-2">
                  {filteredRooms.slice(0, 6).map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      disabled={joiningBusy}
                      onClick={() => void handleRoomTap(room)}
                      className="w-full p-3 rounded-2xl bg-[#0D0A17] border border-white/[0.08] hover:border-[#D4AF37]/50 text-left flex items-center justify-between gap-3 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          uid={room.hostId}
                          name={room.hostName}
                          avatarUrl={room.hostAvatar}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{room.title}</p>
                          <p className="text-xs text-[#9C92B3] font-mono tabular-nums truncate">
                            Room ID <span className="selectable-id">{room.roomNumber}</span> · Host {room.hostName}
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold shrink-0">
                        Join
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!searchingRemote && matchedUsers.length === 0 && filteredRooms.length === 0 && (
              <p className="text-xs text-[#9C92B3] py-2 text-center">
                No user or live room found for &ldquo;{searchTerm.trim()}&rdquo;.
              </p>
            )}
          </section>
        )}
        {/* Live Admin Top Patti Strip (BD Hiring, Coin Seller Hiring, Agency Recruitment) */}
        {topStripPattis.length > 0 && (() => {
          const activeStrip = topStripPattis[topStripIdx % topStripPattis.length];
          const stripTheme = getBannerTheme(activeStrip.themeKey);
          return (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => void handleAdminPromoTap(activeStrip)}
                className={`relative w-full overflow-hidden rounded-2xl px-3.5 py-2.5 bg-gradient-to-r ${stripTheme.stripBg} border ${stripTheme.stripBorder} flex items-center justify-between gap-2.5 text-left shadow-[0_8px_24px_rgba(0,0,0,0.45)] hover:brightness-110 active:scale-[0.99] transition`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider shrink-0 shadow ${stripTheme.badgeClass}`}
                  >
                    {activeStrip.badge}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                      {activeStrip.title}
                    </p>
                    {activeStrip.subtitle && (
                      <p className="text-[10px] sm:text-xs text-white/80 truncate">
                        {activeStrip.subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <span
                  className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wide shrink-0 shadow ${stripTheme.ctaClass}`}
                >
                  {activeStrip.ctaLabel}
                </span>
              </button>
              {topStripPattis.length > 1 && (
                <div className="flex items-center justify-center gap-1">
                  {topStripPattis.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={`View top notice ${idx + 1}`}
                      onClick={() => setTopStripIdx(idx)}
                      className={`h-1 rounded-full transition-all ${
                        topStripIdx % topStripPattis.length === idx
                          ? 'w-4 bg-[#FDE047]'
                          : 'w-1.5 bg-white/25'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {siteConfig?.announcementText?.trim() && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-[#D4AF37]/20 via-[#25183C] to-[#161026] border border-[#F3D27A]/35 flex items-center gap-2.5">
            <Megaphone className="w-4 h-4 text-[#F3D27A] shrink-0" />
            <p className="text-xs font-semibold text-[#FEF08A] leading-snug">
              {siteConfig.announcementText}
            </p>
          </div>
        )}

        {actionToast && (
          <div className="p-3.5 rounded-2xl bg-[#191428] border border-[#D4AF37]/40 text-xs sm:text-sm text-[#F3D27A] flex items-center justify-between gap-3">
            <span>{actionToast}</span>
            <button
              type="button"
              onClick={() => setActionToast(null)}
              className="text-xs text-[#A59BBF] hover:text-white px-2 py-1 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeFeed === 'popular' ? (
          <>
            {/* 1. Hero Promotional Banner Carousel (Admin BD/Coin Seller Pattis + Default Events) */}
            <section aria-label="Featured events" className="relative">
              <div
                ref={bannerScrollRef}
                onScroll={handleBannerScroll}
                className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {promoBanners.map((banner) => (
                  <button
                    key={banner.id}
                    type="button"
                    onClick={banner.onClick}
                    className={`relative shrink-0 w-[92%] sm:w-[76%] lg:w-[48%] h-36 sm:h-44 rounded-2xl overflow-hidden text-left border border-[#D4AF37]/30 snap-start group bg-gradient-to-r ${banner.gradient}`}
                  >
                    {banner.image && (
                      <img
                        src={banner.image}
                        alt={banner.title}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#090612]/90 via-[#090612]/50 to-transparent" />
                    <div className="relative z-10 h-full p-4 sm:p-5 flex flex-col justify-between max-w-[82%]">
                      <div className="space-y-1">
                        {banner.badge && (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${banner.badgeClass}`}
                          >
                            {banner.badge}
                          </span>
                        )}
                        <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#FDE68A] drop-shadow-sm leading-tight line-clamp-1">
                          {banner.title}
                        </h2>
                        <p className="text-xs text-[#E5E0F3] line-clamp-2 leading-snug">
                          {banner.subtitle}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                        <span className={`px-3 py-1 rounded-lg font-black ${banner.ctaClass}`}>
                          {banner.cta}
                        </span>
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Carousel Pagination Dots + Quick Admin Patti Shortcut */}
              <div className="flex items-center justify-between gap-2 mt-2">
                <div className="flex-1 flex items-center justify-center gap-1.5">
                  {promoBanners.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-label={`View banner ${idx + 1}`}
                      onClick={() => scrollToBanner(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        activeBannerIdx === idx ? 'w-5 bg-[#F3D27A]' : 'w-1.5 bg-white/25'
                      }`}
                    />
                  ))}
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => (onOpenBannerAdmin ? onOpenBannerAdmin() : onOpenAdmin())}
                    className="px-2.5 py-1 rounded-full bg-[#D4AF37]/20 border border-[#F3D27A]/45 text-[#FDE047] text-[10px] font-black flex items-center gap-1 hover:bg-[#D4AF37]/30 transition shrink-0"
                  >
                    <Megaphone className="w-3 h-3" />
                    <span>Manage Patti</span>
                  </button>
                )}
              </div>
            </section>

            {/* 2. Three Vibrant Feature Tiles: Ranking · CP · Family */}
            <section aria-label="Quick portals" className="grid grid-cols-3 gap-2.5 sm:gap-4">
              {/* Tile 1: Ranking (Amber-Gold with real top 3 crowned podium photos) */}
              <button
                type="button"
                onClick={() => onOpenRankings('gifting')}
                className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#FFCC33] via-[#F59E0B] to-[#D97706] p-2 sm:p-3.5 text-center flex flex-col justify-between min-h-[112px] sm:min-h-[130px] border border-[#FEF08A]/55 shadow-[0_6px_18px_rgba(245,158,11,0.28)] hover:brightness-105 active:scale-[0.98] transition"
              >
                <span className="text-xs sm:text-sm font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
                  Ranking
                </span>
                <div className="flex items-end justify-center gap-0.5 sm:gap-1.5 pt-2 pb-0.5">
                  {[1, 0, 2].map((rankIdx) => {
                    const u = topRankedUsers[rankIdx];
                    const isFirst = rankIdx === 0;
                    const medal = rankIdx === 0 ? '1' : rankIdx === 1 ? '2' : '3';
                    const ringBorder =
                      rankIdx === 0
                        ? 'border-[#FEF08A] ring-2 ring-[#F59E0B]/60'
                        : rankIdx === 1
                          ? 'border-[#E0F2FE]'
                          : 'border-[#FED7AA]';
                    const crownBg =
                      rankIdx === 0
                        ? 'bg-[#FACC15] text-[#422006]'
                        : rankIdx === 1
                          ? 'bg-[#CBD5E1] text-[#0F172A]'
                          : 'bg-[#FDBA74] text-[#431407]';
                    return (
                      <div
                        key={medal}
                        className={`flex flex-col items-center ${isFirst ? '-translate-y-1 z-10' : ''}`}
                      >
                        <span
                          className={`px-1 rounded-full text-[8px] font-black leading-tight mb-0.5 shadow-xs ${crownBg}`}
                        >
                          {medal}
                        </span>
                        <div
                          className={`rounded-full overflow-hidden border-2 flex items-center justify-center bg-[#1A1030] shadow-md ${ringBorder} ${
                            isFirst
                              ? 'w-10 h-10 sm:w-12 sm:h-12'
                              : 'w-7 h-7 sm:w-9 sm:h-9'
                          }`}
                        >
                          <TilePhoto
                            src={u?.avatarUrl}
                            name={u?.displayName || `Top ${medal}`}
                            textClass={isFirst ? 'text-xs' : 'text-[9px]'}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </button>

              {/* Tile 2: CP (Vibrant Rose-Pink with Twin Winged Crowned Hearts + Real Couple Photos) */}
              <button
                type="button"
                onClick={() => onOpenRankings('cp')}
                className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#FF63A5] via-[#EC4899] to-[#BE185D] p-2 sm:p-3.5 text-center flex flex-col justify-between min-h-[112px] sm:min-h-[130px] border border-pink-200/50 shadow-[0_6px_18px_rgba(236,72,153,0.28)] hover:brightness-105 active:scale-[0.98] transition"
              >
                <span className="text-xs sm:text-sm font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
                  CP
                </span>
                <div className="relative flex items-center justify-center pt-1.5 pb-1">
                  {/* Left & Right Golden Wings behind the couple */}
                  <svg
                    viewBox="0 0 120 48"
                    fill="none"
                    className="absolute inset-x-0 w-full h-11 sm:h-12 pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M30 26C17 24 8 17 5 9C14 11 22 15 29 20M28 32C17 32 9 28 4 21C12 22 20 24 27 27"
                      stroke="#FDE68A"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M90 26C103 24 112 17 115 9C106 11 98 15 91 20M92 32C103 32 111 28 116 21C108 22 100 24 93 27"
                      stroke="#FDE68A"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>

                  {/* Twin Crowned Couple Photos */}
                  <div className="relative z-10 flex items-center justify-center">
                    <div className="relative flex flex-col items-center -mr-1.5">
                      <Crown className="w-3 h-3 text-[#FEF08A] fill-[#FACC15] -mb-0.5 drop-shadow" />
                      <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full overflow-hidden border-2 border-[#FEF08A] shadow-md bg-[#2A1030]">
                        <TilePhoto
                          src={topCpPairPhotos.left.avatarUrl}
                          name={topCpPairPhotos.left.name}
                          textClass="text-[10px]"
                        />
                      </div>
                    </div>

                    {/* Center Glowing Heart */}
                    <span className="relative z-20 -mx-1 mt-2 w-5 h-5 rounded-full bg-gradient-to-b from-[#FB7185] to-[#E11D48] border border-[#FEF08A] flex items-center justify-center text-[10px] shadow">
                      ❤
                    </span>

                    <div className="relative flex flex-col items-center -ml-1.5">
                      <Crown className="w-3 h-3 text-[#FEF08A] fill-[#FACC15] -mb-0.5 drop-shadow" />
                      <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full overflow-hidden border-2 border-[#FEF08A] shadow-md bg-[#2A1030]">
                        <TilePhoto
                          src={topCpPairPhotos.right.avatarUrl}
                          name={topCpPairPhotos.right.name}
                          textClass="text-[10px]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </button>

              {/* Tile 3: Family (Bright Sky-Cyan-Blue with Top Family Hex Photo + Real Member Photos) */}
              <button
                type="button"
                onClick={() => (onOpenFamily ? onOpenFamily() : onOpenRankings('family'))}
                className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#22D3EE] via-[#0EA5E9] to-[#2563EB] p-2 sm:p-3.5 text-center flex flex-col justify-between min-h-[112px] sm:min-h-[130px] border border-cyan-200/50 shadow-[0_6px_18px_rgba(14,165,233,0.28)] hover:brightness-105 active:scale-[0.98] transition"
              >
                <span className="text-xs sm:text-sm font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
                  Family
                </span>
                <div className="flex items-center justify-center gap-1.5 pt-1.5 pb-0.5">
                  {/* Left: Top Family Crowned Hexagon Cover Photo */}
                  <div className="flex flex-col items-center shrink-0">
                    <span className="px-1 rounded-full bg-[#FEF08A] text-[#422006] text-[8px] font-black leading-tight -mb-1 z-10 shadow-xs">
                      1
                    </span>
                    <div
                      className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center p-[2px]"
                      style={{
                        clipPath: HEX_CLIP,
                        background: 'linear-gradient(155deg, #FEF08A 0%, #38BDF8 100%)',
                      }}
                    >
                      <div
                        className="w-full h-full overflow-hidden bg-[#1A1030]"
                        style={{ clipPath: HEX_CLIP }}
                      >
                        <TilePhoto
                          src={familyTileShowcase.heroPhoto.src}
                          name={familyTileShowcase.heroPhoto.name}
                          textClass="text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right: Cluster of Real Member / Family Photos */}
                  <div className="grid grid-cols-2 gap-1 shrink-0">
                    {familyTileShowcase.cluster.slice(0, 4).map((item) => (
                      <div
                        key={item.key}
                        className="w-5 h-5 sm:w-6 sm:h-6 rounded-full overflow-hidden border border-white/80 bg-[#1A1030] shadow-xs"
                      >
                        <TilePhoto
                          src={item.src}
                          name={item.name}
                          textClass="text-[8px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </button>
            </section>

            {/* 3. Horizontal Category Filter Tabs (Popular | Game | Video/Music | ...) */}
            <section className="space-y-3.5">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {HOME_CATEGORY_TABS.map((tab) => {
                  const active = selectedCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedCategory(tab.id)}
                      className={`min-h-[38px] px-4 rounded-full text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                        active
                          ? 'bg-gradient-to-r from-[#22D3EE] to-[#06B6D4] text-[#071018] shadow-[0_4px_16px_rgba(34,211,238,0.3)]'
                          : 'bg-[#141022] text-[#B8AED0] border border-white/[0.08] hover:text-white'
                      }`}
                    >
                      {tab.id === 'All' && (
                        <Flame
                          className={`w-3.5 h-3.5 ${active ? 'text-[#EA580C] fill-[#F97316]' : 'text-[#F97316]'}`}
                        />
                      )}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 4. 2-Column Square Room Cover Grid (Matches Screenshot Card Layout) */}
              {loadingRooms ? (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                  {[1, 2, 3, 4].map((idx) => (
                    <div key={idx} className="space-y-2">
                      <div className="aspect-square rounded-2xl bg-[#141022] border border-white/[0.06] animate-pulse" />
                      <div className="h-4 w-3/4 rounded bg-[#141022] animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : filteredRooms.length === 0 ? (
                <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-7 sm:p-10 text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 mx-auto flex items-center justify-center text-[#C4B5FD]">
                    <Mic className="w-7 h-7" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <h3 className="text-base sm:text-lg font-bold text-white">
                      No live voice rooms yet
                    </h3>
                    <p className="text-xs sm:text-sm text-[#9C92B3]">
                      DOSTI displays only real active rooms. Launch your permanent voice room with up to 20 microphone seats to go live.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingMyRoom || joiningBusy || myRoom?.status === 'suspended'}
                    onClick={() => void handleOpenOrCreateMyRoom()}
                    className="min-h-[46px] px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-bold inline-flex items-center gap-2 hover:brightness-105 transition disabled:opacity-50"
                  >
                    {!myRoom ? (
                      <>
                        <Plus className="w-4 h-4" />
                        Create Your Voice Room
                      </>
                    ) : myRoom.status === 'closed' ? (
                      <>
                        <RotateCcw className="w-4 h-4" />
                        Reopen My Room
                      </>
                    ) : myRoom.status === 'suspended' ? (
                      'Room Suspended'
                    ) : (
                      <>
                        <Crown className="w-4 h-4" />
                        Open My Room
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                  {filteredRooms.map((room) => {
                    const backdrop = getRoomBackdrop(room.backgroundKey);
                    const themeBackdrop = resolveRoomThemeBackdrop(room);
                    const listBorder = getListBorderSpec(room.listBorder);
                    const coverImg = themeBackdrop.imageUrl || backdrop.img;
                    const isMine = room.hostId === profile.uid;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        disabled={joiningBusy}
                        onClick={() => void handleRoomTap(room)}
                        className="group text-left space-y-2 focus-visible:outline-none"
                      >
                        {/* Square Room Cover */}
                        <div
                          className={`relative aspect-square w-full rounded-2xl overflow-hidden border-2 transition bg-gradient-to-br ${backdrop.gradient} ${
                            listBorder.id !== 'default'
                              ? listBorder.cardBorderClass
                              : isMine
                                ? 'border-[#F3D27A]/70'
                                : 'border-white/[0.08] group-hover:border-[#D4AF37]/60'
                          }`}
                          style={!coverImg ? { background: themeBackdrop.overlayGradient } : undefined}
                        >
                          {coverImg && (
                            <img
                              src={coverImg}
                              alt={room.title}
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-[1.04] transition-transform duration-300"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25" />

                          {/* Centered Iconic Room / Host Portrait */}
                          <div className="absolute inset-0 flex items-center justify-center p-4">
                            <div className="p-1.5 rounded-full bg-black/35 backdrop-blur-xs border border-[#F3D27A]/45 shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
                              <UserAvatar
                                uid={!room.roomAvatar ? room.hostId : undefined}
                                name={room.title || room.hostName}
                                avatarUrl={room.roomAvatar || room.hostAvatar}
                                size="xl"
                              />
                            </div>
                          </div>

                          {/* Top-Left Lock / Own Room Indicator */}
                          {(room.isPrivate || isMine) && (
                            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 text-white drop-shadow">
                              {isMine && <Crown className="w-4 h-4 text-[#F3D27A]" />}
                              {room.isPrivate && <Lock className="w-3.5 h-3.5 text-[#F3D27A]" />}
                            </div>
                          )}

                          {/* Bottom-Left Category / Room ID subtle text */}
                          <span className="absolute bottom-2.5 left-2.5 text-[11px] font-medium text-white/90 drop-shadow truncate max-w-[58%]">
                            {room.category}
                          </span>

                          {/* Bottom-Right Audio Bars + Real Live Online Count */}
                          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 text-white drop-shadow">
                            <AudioBarsIcon className="w-3.5 h-3.5 text-[#F3D27A]" />
                            <span className="font-mono tabular-nums text-xs font-extrabold">
                              {liveRoomCountById.get(room.id) ?? 0}
                            </span>
                          </div>
                        </div>

                        {/* Single-Line Room Title & Quiet Host Sub-line Below Cover */}
                        <div className="px-0.5 space-y-0.5">
                          <p className="text-[13px] sm:text-sm font-bold text-white truncate group-hover:text-[#F3D27A] transition-colors">
                            {room.title}
                          </p>
                          <p className="text-[11px] text-[#9C92B3] truncate">
                            {room.hostName} ·{' '}
                            <span className="font-mono tabular-nums">{room.maxSeats} mics</span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : (
          /* MINE TAB VIEW: Matches Reference Screenshot (My Room Card + Recently | Follow Sub-Tabs) */
          <div className="rounded-3xl bg-[#F6F5F0] text-[#1D1825] p-3.5 sm:p-5 min-h-[68vh] space-y-5 shadow-[0_8px_32px_rgba(0,0,0,0.28)]">
            {/* 1. Top Card: User's Own Voice Room (Compact Screenshot Card) */}
            <button
              type="button"
              disabled={loadingMyRoom || joiningBusy || myRoom?.status === 'suspended'}
              onClick={() => void handleOpenOrCreateMyRoom()}
              className="w-full rounded-2xl bg-white p-3.5 shadow-[0_2px_12px_rgba(24,20,38,0.06)] border border-[#ECEAE2] flex items-center gap-3.5 text-left hover:shadow-md active:scale-[0.99] transition disabled:opacity-60"
            >
              {/* Left: Square Rounded Room Cover */}
              <div className="relative w-[82px] h-[82px] rounded-2xl overflow-hidden shrink-0 bg-[#1B142B] shadow-xs">
                <TilePhoto
                  src={
                    myRoom?.roomAvatar ||
                    myRoom?.hostAvatar ||
                    (myRoom ? getRoomBackdrop(myRoom.backgroundKey).img : '') ||
                    profile.avatarUrl
                  }
                  name={myRoom?.title || profile.displayName}
                  textClass="text-xl"
                />
                {myRoom && (
                  <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-black/55 backdrop-blur-xs text-[9px] font-mono font-bold text-white flex items-center gap-0.5 leading-none">
                    <AudioBarsIcon className="w-2.5 h-2.5 text-white" />
                    {myRoom.maxSeats}
                  </span>
                )}
              </div>

              {/* Middle: Room Title · Country Flag + Emblem · Welcome Text */}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  {myRoom?.isPrivate && (
                    <Lock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                  )}
                  <h2 className="text-[15px] sm:text-base font-extrabold text-[#1A1523] truncate">
                    {myRoom ? myRoom.title : 'Create My Voice Room'}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-base leading-none" title={profile.country || 'India'}>
                    {getCountryFlag(profile.country)}
                  </span>
                  <span className="w-6 h-6 rounded-full bg-[#E8EEF5] border border-[#D8E2EE] flex items-center justify-center text-[#5B708B] shrink-0">
                    {myRoom ? (
                      <Crown className="w-3.5 h-3.5 text-[#D97706]" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-[#5B708B]" />
                    )}
                  </span>
                  {myRoom && (
                    <span className="text-[11px] font-mono text-[#948FA0] truncate">
                      ID <span className="selectable-id">{myRoom.roomNumber}</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#908B9A] truncate">
                  {myRoom
                    ? myRoom.status === 'suspended'
                      ? 'Room suspended by admin'
                      : myRoom.announcement || "Welcome to my room, let's chat!"
                    : 'Tap to create your personal 20-mic voice room'}
                </p>
              </div>

              {/* Right: Golden Audio Bars + Live Online Count (or Create CTA) */}
              <div className="shrink-0 flex items-center gap-1.5 pl-1">
                {myRoom ? (
                  <>
                    <AudioBarsIcon className="w-4 h-4 text-[#F5C518]" />
                    <span className="font-mono tabular-nums text-xs font-bold text-[#6E6A78]">
                      {liveRoomCountById.get(myRoom.id) ?? 0}
                    </span>
                  </>
                ) : (
                  <span className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#FFE14D] to-[#F5B915] text-[#221706] text-xs font-extrabold shadow-xs">
                    Create
                  </span>
                )}
              </div>
            </button>

            {/* 2. Sub-Tabs: Recently | Follow (Matches Reference Screenshot) */}
            <div className="grid grid-cols-2 max-w-md mx-auto pt-1">
              <button
                type="button"
                onClick={() => setMineSubTab('recently')}
                className="relative py-2 flex flex-col items-center justify-center transition"
              >
                <span
                  className={`text-[15px] transition ${
                    mineSubTab === 'recently'
                      ? 'font-extrabold text-[#1A1523]'
                      : 'font-medium text-[#8C8796] hover:text-[#4A4554]'
                  }`}
                >
                  Recently
                </span>
                {mineSubTab === 'recently' && (
                  <span className="mt-1 w-5 h-1 rounded-full bg-[#F5C518]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setMineSubTab('follow')}
                className="relative py-2 flex flex-col items-center justify-center transition"
              >
                <span
                  className={`text-[15px] transition ${
                    mineSubTab === 'follow'
                      ? 'font-extrabold text-[#1A1523]'
                      : 'font-medium text-[#8C8796] hover:text-[#4A4554]'
                  }`}
                >
                  Follow
                </span>
                {mineSubTab === 'follow' && (
                  <span className="mt-1 w-5 h-1 rounded-full bg-[#F5C518]" />
                )}
              </button>
            </div>

            {/* 3. Room Cards List for Recently or Follow */}
            {mineSubTab === 'recently' ? (
              recentRooms.length === 0 ? (
                <div className="rounded-2xl bg-white/80 border border-[#ECEAE2] p-8 text-center space-y-1.5">
                  <p className="text-sm font-bold text-[#3B3646]">No recently visited rooms</p>
                  <p className="text-xs text-[#8C8796]">
                    Voice rooms you enter will appear here for quick one-tap rejoin.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentRooms.map((item) => {
                    const liveRoom = roomById.get(item.id);
                    const hostProfile = userByUid.get(item.hostId);
                    const displayTitle = liveRoom?.title || item.title;
                    const displayAnnouncement =
                      liveRoom?.announcement ||
                      item.announcement ||
                      "Welcome to my room, let's chat!";
                    const displayPhoto =
                      liveRoom?.roomAvatar ||
                      liveRoom?.hostAvatar ||
                      item.roomAvatar ||
                      item.hostAvatar ||
                      getRoomBackdrop(liveRoom?.backgroundKey || item.backgroundKey).img ||
                      '';
                    const onlineCount = liveRoomCountById.get(item.id) ?? 0;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={joiningBusy}
                        onClick={() => void handleRecentRoomEntryTap(item)}
                        className="w-full rounded-2xl bg-white p-3.5 shadow-[0_2px_12px_rgba(24,20,38,0.05)] border border-[#ECEAE2] flex items-center gap-3.5 text-left hover:shadow-md active:scale-[0.99] transition"
                      >
                        <div className="w-[82px] h-[82px] rounded-2xl overflow-hidden shrink-0 bg-[#1B142B]">
                          <TilePhoto
                            src={displayPhoto}
                            name={displayTitle}
                            textClass="text-xl"
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {liveRoom?.isPrivate && (
                              <Lock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                            )}
                            <p className="text-[15px] font-bold text-[#1A1523] truncate">
                              {displayTitle}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className="text-base leading-none"
                              title={hostProfile?.country || 'India'}
                            >
                              {getCountryFlag(hostProfile?.country)}
                            </span>
                            {hostProfile?.familyName && (
                              <span className="text-[10px] font-bold text-[#9A6304] bg-[#FFF4CC] px-1.5 py-0.5 rounded truncate max-w-[110px]">
                                {hostProfile.familyName}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#908B9A] truncate">
                            {displayAnnouncement}
                          </p>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5 pl-1 self-end pb-1">
                          <AudioBarsIcon className="w-4 h-4 text-[#F5C518]" />
                          <span className="font-mono tabular-nums text-xs font-bold text-[#6E6A78]">
                            {onlineCount}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )
            ) : followedRooms.length === 0 ? (
              <div className="rounded-2xl bg-white/80 border border-[#ECEAE2] p-8 text-center space-y-1.5">
                <p className="text-sm font-bold text-[#3B3646]">No followed rooms yet</p>
                <p className="text-xs text-[#8C8796]">
                  Follow hosts whose rooms you enjoy and their voice rooms will show up here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {followedRooms.map((room) => {
                  const hostProfile = userByUid.get(room.hostId);
                  const displayPhoto =
                    room.roomAvatar ||
                    room.hostAvatar ||
                    getRoomBackdrop(room.backgroundKey).img ||
                    '';
                  const onlineCount = liveRoomCountById.get(room.id) ?? 0;

                  return (
                    <button
                      key={room.id}
                      type="button"
                      disabled={joiningBusy}
                      onClick={() => void handleRoomTap(room)}
                      className="w-full rounded-2xl bg-white p-3.5 shadow-[0_2px_12px_rgba(24,20,38,0.05)] border border-[#ECEAE2] flex items-center gap-3.5 text-left hover:shadow-md active:scale-[0.99] transition"
                    >
                      <div className="w-[82px] h-[82px] rounded-2xl overflow-hidden shrink-0 bg-[#1B142B]">
                        <TilePhoto
                          src={displayPhoto}
                          name={room.title}
                          textClass="text-xl"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {room.isPrivate && (
                            <Lock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                          )}
                          <p className="text-[15px] font-bold text-[#1A1523] truncate">
                            {room.title}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className="text-base leading-none"
                            title={hostProfile?.country || 'India'}
                          >
                            {getCountryFlag(hostProfile?.country)}
                          </span>
                          <span className="text-[11px] font-medium text-[#7D7888] truncate">
                            {room.hostName}
                          </span>
                        </div>

                        <p className="text-xs text-[#908B9A] truncate">
                          {room.announcement || "Welcome to my room, let's chat!"}
                        </p>
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5 pl-1 self-end pb-1">
                        <AudioBarsIcon className="w-4 h-4 text-[#F5C518]" />
                        <span className="font-mono tabular-nums text-xs font-bold text-[#6E6A78]">
                          {onlineCount}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Bottom-Right Daily Sign-In Button + Quick Wallet Shortcut */}
      <button
        type="button"
        onClick={() => setShowDailyReward(true)}
        aria-label="Open 7-Day Daily Rewards"
        title="Daily Sign-In Rewards (Day 1–7)"
        className="fixed bottom-[138px] right-4 lg:bottom-[82px] lg:right-6 z-30 w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FDE047] via-[#FACC15] to-[#EAB308] text-[#1A0D02] shadow-[0_10px_28px_rgba(250,204,21,0.45)] border-2 border-white/85 flex items-center justify-center hover:brightness-105 active:scale-95 transition"
      >
        <CalendarCheck className="w-6 h-6 text-[#1E3A8A]" />
        {!dailyRewardClaimedToday && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-white animate-pulse" />
        )}
      </button>

      <button
        type="button"
        onClick={onOpenWallet}
        aria-label="Open Virtual Coin Wallet"
        title={`Wallet: ${coinBalance.toLocaleString()} coins`}
        className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-30 min-h-[48px] min-w-[48px] px-3 rounded-2xl bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#D97706] text-[#0B0812] shadow-[0_10px_28px_rgba(212,175,55,0.42)] border border-[#FEF08A]/70 flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-95 transition"
      >
        <Coins className="w-5 h-5 shrink-0" />
        <span className="font-mono tabular-nums text-xs font-extrabold">
          {coinBalance.toLocaleString()}
        </span>
      </button>

      {/* Private Room Password Prompt */}
      {passwordRoom && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#120F1C] border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">Private Voice Room</h3>
              <p className="text-xs text-[#9C92B3]">
                Enter the password for "{passwordRoom.title}"
              </p>
            </div>
            {joiningError && (
              <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
                {joiningError}
              </p>
            )}
            <form onSubmit={handlePrivateJoin} className="space-y-4">
              <input
                type="password"
                autoFocus
                required
                value={roomPasswordInput}
                onChange={(e) => setRoomPasswordInput(e.target.value)}
                placeholder="Room password"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0913] border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
              />
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setPasswordRoom(null)}
                  className="flex-1 min-h-[44px] rounded-xl bg-white/[0.06] text-sm font-semibold text-[#D8D2E8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={joiningBusy}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#D4AF37] text-[#0B0812] text-sm font-bold"
                >
                  {joiningBusy ? 'Checking...' : 'Unlock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Online User Full Profile Card (records real Profile Visit + Follow/Unfollow) */}
      {selectedUserCard && (
        <UserProfileModal
          viewer={profile}
          targetUid={selectedUserCard.uid}
          initialProfile={selectedUserCard}
          onOpenCp={onOpenCp}
          onClose={() => setSelectedUserCard(null)}
          onStartDm={(peer) => {
            setSelectedUserCard(null);
            onStartDm(peer);
          }}
        />
      )}

      {showCreateModal && (
        <CreateRoomModal
          profile={profile}
          onClose={() => setShowCreateModal(false)}
          onCreated={(roomId) => {
            setShowCreateModal(false);
            onEnterRoom(roomId);
          }}
        />
      )}

      {/* Official BD Hiring / Coin Seller Hiring Apply Popup */}
      <PromoBannerApplyModal
        banner={selectedApplyBanner}
        currentUid={profile.uid}
        onClose={() => setSelectedApplyBanner(null)}
        onStartDm={onStartDm}
        onOpenWallet={onOpenWallet}
      />

      {/* 7-Day Daily Sign-In Rewards Modal */}
      <DailyRewardModal
        isOpen={showDailyReward}
        profile={profile}
        onClose={() => setShowDailyReward(false)}
        onClaimed={() => setDailyRewardClaimedToday(true)}
      />
    </div>
  );
}
