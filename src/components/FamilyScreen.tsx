import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  CalendarCheck,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  HelpCircle,
  Loader2,
  LogOut,
  Radio,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import { getSvipNameClass } from '../lib/assets';
import { uploadProfilePhoto } from '../lib/avatarUpload';
import {
  createFamilyGroup,
  disbandFamilyGroup,
  FAMILY_CREATE_COST_COINS,
  joinOrApplyFamily,
  leaveFamilyGroup,
  recordDailyCheckIn,
  removeFamilyMember,
  reviewFamilyApplication,
  updateFamilySettings,
} from '../lib/firestoreService';
import type {
  FamilyApplication,
  FamilyGroup,
  FamilyJoinMode,
  FamilyMember,
  PublicProfile,
  UserPrivate,
  VoiceRoom,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { UserProfileModal } from './UserProfileModal';

export type FamilyViewMode = 'directory' | 'create' | 'my_family' | 'support' | 'honor';

interface FamilyScreenProps {
  profile: PublicProfile;
  userPrivate: UserPrivate;
  isAdmin: boolean;
  initialView?: FamilyViewMode;
  onBack: () => void;
  onOpenWallet: () => void;
  onStartDm: (peer: PublicProfile) => void;
  onEnterRoom?: (roomId: string) => void;
}

const HEX_CLIP = 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';
const JOIN_LEVEL_OPTIONS = [1, 5, 10, 20, 30, 50, 70];
const SUPPORT_QUALIFY_COINS = 600_000;

interface SupportTierSpec {
  level: number;
  minScore: number;
  rewardPool: number;
}

const SUPPORT_TIERS: SupportTierSpec[] = [
  { level: 1, minScore: 0, rewardPool: 300_000 },
  { level: 2, minScore: 1_000_000, rewardPool: 600_000 },
  { level: 3, minScore: 3_000_000, rewardPool: 1_200_000 },
  { level: 4, minScore: 6_000_000, rewardPool: 2_000_000 },
  { level: 5, minScore: 12_000_000, rewardPool: 3_500_000 },
  { level: 6, minScore: 25_000_000, rewardPool: 5_500_000 },
  { level: 7, minScore: 50_000_000, rewardPool: 8_000_000 },
  { level: 8, minScore: 100_000_000, rewardPool: 12_000_000 },
];

function getCountryFlag(country?: string): string {
  const c = (country || '').trim().toLowerCase();
  if (c.includes('india')) return '🇮🇳';
  if (c.includes('pakistan')) return '🇵🇰';
  if (c.includes('bangladesh')) return '🇧🇩';
  if (c.includes('nepal')) return '🇳🇵';
  if (c.includes('uae') || c.includes('dubai') || c.includes('emirates')) return '🇦🇪';
  if (c.includes('saudi')) return '🇸🇦';
  if (c.includes('usa') || c.includes('united states')) return '🇺🇸';
  if (c.includes('uk') || c.includes('united kingdom')) return '🇬🇧';
  if (c.includes('indonesia')) return '🇮🇩';
  if (c.includes('egypt')) return '🇪🇬';
  if (c.includes('philippines')) return '🇵🇭';
  if (c.includes('malaysia')) return '🇲🇾';
  if (c.includes('turkey')) return '🇹🇷';
  return '🌍';
}

function formatCompactCoins(num: number): string {
  const val = Math.max(0, Math.floor(num || 0));
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2).replace(/\.00$/, '')}B`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return val.toLocaleString();
}

function getWeeklyCountdown(nowMs: number): {
  days: number;
  hours: string;
  mins: string;
  secs: string;
} {
  const d = new Date(nowMs);
  const utcDay = d.getUTCDay(); // 0=Sun..6=Sat
  const daysUntilNextMonday = utcDay === 0 ? 1 : 8 - utcDay;
  const nextReset = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + daysUntilNextMonday,
    0,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextReset - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = String(Math.floor((diffSec % 86400) / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return { days, hours, mins, secs };
}

function HexCover({
  src,
  name,
  size = 64,
  borderColor = '#E7BE62',
}: {
  src?: string;
  name: string;
  size?: number;
  borderColor?: string;
}) {
  const initial = (name || 'F').trim().slice(0, 1).toUpperCase();
  return (
    <div
      className="relative shrink-0 flex items-center justify-center"
      style={{
        width: size,
        height: size,
        clipPath: HEX_CLIP,
        background: `linear-gradient(155deg, #FFF3B0 0%, ${borderColor} 52%, #B67D1E 100%)`,
        padding: 2.5,
      }}
    >
      <div
        className="w-full h-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#2B2046] via-[#4C1D95] to-[#1E1433]"
        style={{ clipPath: HEX_CLIP }}
      >
        {src ? (
          <img
            src={src}
            alt={name}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span
            className="font-black text-[#FDE68A] tracking-tight select-none"
            style={{ fontSize: Math.round(size * 0.36) }}
          >
            {initial}
          </span>
        )}
      </div>
    </div>
  );
}

/** Ornate emerald-and-gold Family Crest Badge */
export function FamilyCrestBadge({
  level,
  name,
  variant = 'emerald',
}: {
  level: number;
  name: string;
  variant?: 'emerald' | 'royal';
}) {
  const bg =
    variant === 'emerald'
      ? 'from-[#065F46] via-[#059669] to-[#10B981] border-[#F3D27A]'
      : 'from-[#312E81] via-[#6D28D9] to-[#7C3AED] border-[#F3D27A]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-md bg-gradient-to-r ${bg} border shadow-[0_2px_8px_rgba(0,0,0,0.22)] max-w-[190px]`}
    >
      <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-sm bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#1C0F06] font-mono text-[10px] font-black leading-none shadow-inner">
        {Math.max(1, level || 1)}
      </span>
      <span className="text-[11px] font-extrabold tracking-wide text-[#FFFBEB] uppercase truncate">
        {name || 'FAMILY'}
      </span>
    </span>
  );
}

/** Ornamental Gold Winged Crest around HexCover for Royal Family Hub */
function RoyalWingedCrest({ src, name }: { src?: string; name: string }) {
  return (
    <div className="relative flex items-center justify-center w-[124px] h-[90px] shrink-0">
      <svg
        viewBox="0 0 180 110"
        className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_4px_12px_rgba(245,185,21,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="yariWingGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7C2" />
            <stop offset="50%" stopColor="#F3C548" />
            <stop offset="100%" stopColor="#9C650D" />
          </linearGradient>
        </defs>
        <path
          d="M52 54 C28 46, 10 30, 6 16 C20 26, 36 30, 56 32 C34 20, 22 10, 18 4 C34 14, 48 22, 62 28 L58 64 C36 66, 20 74, 14 82 C26 68, 40 62, 54 60 Z"
          fill="url(#yariWingGold)"
          opacity="0.92"
        />
        <path
          d="M128 54 C152 46, 170 30, 174 16 C160 26, 144 30, 124 32 C146 20, 158 10, 162 4 C146 14, 132 22, 118 28 L122 64 C144 66, 160 74, 166 82 C154 68, 140 62, 126 60 Z"
          fill="url(#yariWingGold)"
          opacity="0.92"
        />
        <path
          d="M72 16 L80 6 L90 14 L100 6 L108 16 L104 22 L76 22 Z"
          fill="url(#yariWingGold)"
        />
      </svg>
      <div className="relative z-10 mt-1">
        <HexCover src={src} name={name} size={74} borderColor="#FDE047" />
      </div>
    </div>
  );
}

interface EnrichedMemberRow {
  member: FamilyMember;
  profile?: PublicProfile;
  contributionCoins: number;
  qualified: boolean;
}

export function FamilyScreen({
  profile,
  userPrivate,
  isAdmin,
  initialView,
  onBack,
  onOpenWallet,
  onStartDm,
  onEnterRoom,
}: FamilyScreenProps) {
  const hasFamily = Boolean(profile.familyId && profile.familyName);
  const [view, setView] = useState<FamilyViewMode>(
    initialView || (hasFamily ? 'my_family' : 'directory')
  );
  const [activeFamilies, setActiveFamilies] = useState<FamilyGroup[]>([]);
  const [loadingFamilies, setLoadingFamilies] = useState(true);
  const [myFamily, setMyFamily] = useState<FamilyGroup | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [pendingAppsForLeader, setPendingAppsForLeader] = useState<FamilyApplication[]>([]);
  const [myApplications, setMyApplications] = useState<FamilyApplication[]>([]);

  // Live Profiles & Active Rooms (for Member Room & Support/Honor rankings)
  const [profileMap, setProfileMap] = useState<Record<string, PublicProfile>>({});
  const [activeRooms, setActiveRooms] = useState<VoiceRoom[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Directory UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [subscribeTarget, setSubscribeTarget] = useState<FamilyGroup | null>(null);
  const [joiningFamilyId, setJoiningFamilyId] = useState<string | null>(null);

  // My Family UI state
  const [showManageMembersModal, setShowManageMembersModal] = useState(false);
  const [manageTab, setManageTab] = useState<'members' | 'requests'>('members');
  const [inspectUid, setInspectUid] = useState<string | null>(null);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'leave' | 'disband' | null>(null);
  const [submittingLeaveOrDisband, setSubmittingLeaveOrDisband] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Family Support & Honor tabs
  const [supportTab, setSupportTab] = useState<'this_week' | 'last_week' | 'rules'>('this_week');
  const [honorTab, setHonorTab] = useState<'this_week' | 'last_week' | 'reward'>('this_week');
  const [showHonorInfoModal, setShowHonorInfoModal] = useState(false);

  // Daily Family Sign-in local state (persisted per user+family)
  const [signInState, setSignInState] = useState<{ lastDate: string; streak: number }>({
    lastDate: '',
    streak: 0,
  });

  // Create Family form state
  const [createCoverUrl, setCreateCoverUrl] = useState<string>(profile.avatarUrl || '');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createAnnouncement, setCreateAnnouncement] = useState('');
  const [createJoinMode, setCreateJoinMode] = useState<FamilyJoinMode>('review');
  const [createMinLevel, setCreateMinLevel] = useState<number>(5);
  const [showJoinModeSheet, setShowJoinModeSheet] = useState(false);
  const [showLevelSheet, setShowLevelSheet] = useState(false);
  const [creating, setCreating] = useState(false);
  const createFileInputRef = useRef<HTMLInputElement | null>(null);

  // Edit Family form state
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [editName, setEditName] = useState('');
  const [editAnnouncement, setEditAnnouncement] = useState('');
  const [editJoinMode, setEditJoinMode] = useState<FamilyJoinMode>('review');
  const [editMinLevel, setEditMinLevel] = useState<number>(5);
  const [savingEdit, setSavingEdit] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3600);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Live 1s countdown tick for Support & Honor views
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Load daily family sign-in status
  useEffect(() => {
    if (!myFamily?.id) {
      setSignInState({ lastDate: '', streak: 0 });
      return;
    }
    try {
      const raw = localStorage.getItem(`yari_family_signin_${profile.uid}_${myFamily.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as { lastDate?: string; streak?: number };
        setSignInState({
          lastDate: parsed.lastDate || '',
          streak: Math.max(0, Number(parsed.streak) || 0),
        });
      } else {
        setSignInState({ lastDate: '', streak: 0 });
      }
    } catch {
      setSignInState({ lastDate: '', streak: 0 });
    }
  }, [profile.uid, myFamily?.id]);

  // Subscribe to all active families
  useEffect(() => {
    const q = query(
      collection(db, 'families'),
      where('status', '==', 'active'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as FamilyGroup);
        setActiveFamilies(list);
        setLoadingFamilies(false);
      },
      () => {
        setLoadingFamilies(false);
      }
    );
    return () => unsub();
  }, []);

  // Subscribe to public profiles (for real contribution scores, avatars, member clusters)
  useEffect(() => {
    const q = query(
      collection(db, 'public_profiles'),
      where('isBanned', '==', false),
      limit(150)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, PublicProfile> = {};
        snap.docs.forEach((d) => {
          const p = d.data() as PublicProfile;
          next[p.uid] = p;
        });
        next[profile.uid] = profile;
        setProfileMap(next);
      },
      () => {
        setProfileMap({ [profile.uid]: profile });
      }
    );
    return () => unsub();
  }, [profile]);

  // Subscribe to active voice rooms (for Member Room section)
  useEffect(() => {
    const q = query(
      collection(db, 'rooms'),
      where('status', '==', 'active'),
      limit(60)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as VoiceRoom);
        list.sort((a, b) => (b.activeCount || 0) - (a.activeCount || 0));
        setActiveRooms(list);
      },
      () => {
        setActiveRooms([]);
      }
    );
    return () => unsub();
  }, []);

  // Subscribe to user's own family doc if profile.familyId is set
  useEffect(() => {
    if (!profile.familyId) {
      setMyFamily(null);
      setMembers([]);
      return;
    }
    const famRef = doc(db, 'families', profile.familyId);
    const unsub = onSnapshot(
      famRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as FamilyGroup;
          if (data.status === 'active') {
            setMyFamily(data);
          } else {
            setMyFamily(null);
          }
        } else {
          setMyFamily(null);
        }
      },
      () => {
        setMyFamily(null);
      }
    );
    return () => unsub();
  }, [profile.familyId]);

  // Subscribe to members of user's family
  useEffect(() => {
    if (!myFamily?.id) {
      setMembers([]);
      return;
    }
    const q = query(
      collection(db, 'families', myFamily.id, 'members'),
      where('familyId', '==', myFamily.id),
      limit(200)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as FamilyMember);
        const roleRank = { leader: 0, co_leader: 1, member: 2 };
        list.sort((a, b) => {
          const rDiff = (roleRank[a.role] ?? 2) - (roleRank[b.role] ?? 2);
          if (rDiff !== 0) return rDiff;
          return (b.level || 1) - (a.level || 1);
        });
        setMembers(list);
      },
      () => {
        setMembers([]);
      }
    );
    return () => unsub();
  }, [myFamily?.id]);

  // Subscribe to incoming applications where current user is the leader
  useEffect(() => {
    const q = query(
      collection(db, 'family_applications'),
      where('leaderUid', '==', profile.uid),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as FamilyApplication)
          .filter((a) => a.status === 'pending' && (!myFamily || a.familyId === myFamily.id));
        setPendingAppsForLeader(list);
      },
      () => {
        setPendingAppsForLeader([]);
      }
    );
    return () => unsub();
  }, [profile.uid, myFamily?.id]);

  // Subscribe to current user's own pending applications
  useEffect(() => {
    const q = query(
      collection(db, 'family_applications'),
      where('applicantUid', '==', profile.uid),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMyApplications(snap.docs.map((d) => d.data() as FamilyApplication));
      },
      () => {
        setMyApplications([]);
      }
    );
    return () => unsub();
  }, [profile.uid]);

  const pendingAppFamilyIds = useMemo(() => {
    return new Set(
      myApplications.filter((a) => a.status === 'pending').map((a) => a.familyId)
    );
  }, [myApplications]);

  // Compute live family scores & ranked families using real public_profiles activity + family activePoints
  const familyProfilesByFamilyId = useMemo(() => {
    const grouped: Record<string, PublicProfile[]> = {};
    Object.values(profileMap).forEach((p) => {
      if (!p.familyId) return;
      if (!grouped[p.familyId]) grouped[p.familyId] = [];
      grouped[p.familyId].push(p);
    });
    Object.values(grouped).forEach((arr) =>
      arr.sort(
        (a, b) =>
          (b.coinsSentTotal || 0) +
          (b.coinsReceivedTotal || 0) -
          ((a.coinsSentTotal || 0) + (a.coinsReceivedTotal || 0))
      )
    );
    return grouped;
  }, [profileMap]);

  const rankedFamilies = useMemo(() => {
    return activeFamilies
      .map((fam) => {
        const famProfiles = familyProfilesByFamilyId[fam.id] || [];
        const memberContribution = famProfiles.reduce(
          (sum, p) => sum + (p.coinsSentTotal || 0) + (p.coinsReceivedTotal || 0),
          0
        );
        const honorScore =
          memberContribution +
          (fam.activePoints || 0) +
          (fam.level || 1) * 50_000 +
          (fam.memberCount || 1) * 10_000;
        return {
          family: fam,
          honorScore,
          topAvatars: famProfiles.slice(0, 4),
        };
      })
      .sort((a, b) => {
        if (b.honorScore !== a.honorScore) return b.honorScore - a.honorScore;
        if (b.family.level !== a.family.level) return b.family.level - a.family.level;
        return b.family.memberCount - a.family.memberCount;
      });
  }, [activeFamilies, familyProfilesByFamilyId]);

  const filteredFamilies = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    const sorted = rankedFamilies.map((r) => r.family);
    if (!term) return sorted;
    return sorted.filter(
      (f) =>
        f.name.toLowerCase().includes(term) ||
        f.familyCode.toLowerCase().includes(term) ||
        f.announcement.toLowerCase().includes(term)
    );
  }, [rankedFamilies, searchQuery]);

  // Enrich my family members with live profiles & contribution scores
  const memberRows = useMemo<EnrichedMemberRow[]>(() => {
    return members
      .map((m) => {
        const liveProf = profileMap[m.uid];
        const contributionCoins = liveProf
          ? (liveProf.coinsSentTotal || 0) + (liveProf.coinsReceivedTotal || 0)
          : (m.level || 1) * 25_000;
        return {
          member: m,
          profile: liveProf,
          contributionCoins,
          qualified: contributionCoins >= SUPPORT_QUALIFY_COINS,
        };
      })
      .sort((a, b) => b.contributionCoins - a.contributionCoins);
  }, [members, profileMap]);

  const myFamilySupport = useMemo(() => {
    const totalScore =
      memberRows.reduce((s, r) => s + r.contributionCoins, 0) +
      (myFamily?.activePoints || 0);
    let currentTier = SUPPORT_TIERS[0];
    let nextTier: SupportTierSpec | null = SUPPORT_TIERS[1];
    for (let i = 0; i < SUPPORT_TIERS.length; i++) {
      if (totalScore >= SUPPORT_TIERS[i].minScore) {
        currentTier = SUPPORT_TIERS[i];
        nextTier = SUPPORT_TIERS[i + 1] || null;
      }
    }
    const progressPct = nextTier
      ? Math.min(
          100,
          Math.max(
            4,
            Math.round(
              ((totalScore - currentTier.minScore) /
                Math.max(1, nextTier.minScore - currentTier.minScore)) *
                100
            )
          )
        )
      : 100;

    return {
      totalScore,
      level: currentTier.level,
      rewardPool: currentTier.rewardPool,
      nextTier,
      progressPct,
    };
  }, [memberRows, myFamily?.activePoints]);

  const myFamilyHonorRankIndex = useMemo(() => {
    if (!myFamily) return -1;
    return rankedFamilies.findIndex((r) => r.family.id === myFamily.id);
  }, [rankedFamilies, myFamily]);

  // Rooms hosted by any member (or leader) of myFamily
  const memberRooms = useMemo(() => {
    if (!myFamily) return [];
    const uidSet = new Set(members.map((m) => m.uid));
    uidSet.add(myFamily.leaderUid);
    return activeRooms.filter((r) => uidSet.has(r.hostId));
  }, [activeRooms, members, myFamily]);

  const countdown = useMemo(() => getWeeklyCountdown(nowMs), [nowMs]);
  const todayUtc = new Date(nowMs).toISOString().slice(0, 10);
  const signedInToday = signInState.lastDate === todayUtc;

  const isFreeCreate = isAdmin || (profile.vipTier || 0) >= 4;
  const isLeaderOfMyFamily = Boolean(myFamily && myFamily.leaderUid === profile.uid);

  const handleDailyFamilySignIn = async () => {
    if (!myFamily) return;
    if (signedInToday) {
      showToast('Already signed in for today! Come back tomorrow.');
      return;
    }
    const nextStreak = Math.max(1, signInState.streak + 1);
    const updated = { lastDate: todayUtc, streak: nextStreak };
    setSignInState(updated);
    try {
      localStorage.setItem(
        `yari_family_signin_${profile.uid}_${myFamily.id}`,
        JSON.stringify(updated)
      );
    } catch {
      // ignore storage quota errors
    }
    await recordDailyCheckIn(
      profile.uid,
      profile.loginStreakDays || 0,
      profile.lastCheckInDate || ''
    );
    showToast(`Family Sign-in complete! Day ${nextStreak} streak active.`);
  };

  const handleCoverUpload = async (
    file: File | undefined,
    target: 'create' | 'edit'
  ) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const url = await uploadProfilePhoto(file);
      if (target === 'create') {
        setCreateCoverUrl(url);
      } else {
        setEditCoverUrl(url);
      }
      showToast('Family cover updated!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to upload family cover.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleConfirmSubscribe = async () => {
    if (!subscribeTarget || joiningFamilyId) return;
    const target = subscribeTarget;
    setSubscribeTarget(null);
    setJoiningFamilyId(target.id);
    try {
      const outcome = await joinOrApplyFamily({ user: profile, family: target });
      if (outcome === 'joined') {
        showToast(`Welcome to ${target.name}!`);
        setView('my_family');
      } else {
        showToast(
          'Application submitted! Please wait for Family Leader approval.'
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not join this family.');
    } finally {
      setJoiningFamilyId(null);
    }
  };

  const handleCreateSubmit = async () => {
    if (creating) return;
    const trimmed = createName.trim();
    if (trimmed.length < 2) {
      showToast('Please enter a Family Name (at least 2 characters).');
      return;
    }
    if (!isFreeCreate && userPrivate.coinBalance < FAMILY_CREATE_COST_COINS) {
      showToast(
        `You need ${FAMILY_CREATE_COST_COINS.toLocaleString()} coins (or SVIP 4+ for free).`
      );
      return;
    }
    setCreating(true);
    try {
      await createFamilyGroup({
        creator: profile,
        isAdmin,
        name: trimmed,
        announcement: createAnnouncement.trim(),
        coverUrl: createCoverUrl,
        joinMode: createJoinMode,
        minJoinLevel: createMinLevel,
      });
      showToast(`Family "${trimmed}" created successfully!`);
      setCreateName('');
      setCreateAnnouncement('');
      setView('my_family');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create family.');
    } finally {
      setCreating(false);
    }
  };

  const handleReviewApp = async (app: FamilyApplication, approve: boolean) => {
    if (!myFamily || busyAppId) return;
    setBusyAppId(app.id);
    try {
      await reviewFamilyApplication({
        leader: profile,
        family: myFamily,
        application: app,
        approve,
      });
      showToast(
        approve
          ? `${app.applicantName} joined ${myFamily.name}!`
          : `Declined ${app.applicantName}'s request.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update application.');
    } finally {
      setBusyAppId(null);
    }
  };

  const handleRemoveMember = async (member: FamilyMember) => {
    if (!myFamily || !isLeaderOfMyFamily) return;
    try {
      await removeFamilyMember({
        leader: profile,
        family: myFamily,
        targetMember: member,
      });
      showToast(`${member.displayName} was removed from ${myFamily.name}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove member.');
    }
  };

  const handleConfirmLeaveOrDisband = async () => {
    if (!myFamily || !confirmAction || submittingLeaveOrDisband) return;
    setSubmittingLeaveOrDisband(true);
    try {
      if (confirmAction === 'disband') {
        await disbandFamilyGroup({ leader: profile, family: myFamily });
        showToast(`Family "${myFamily.name}" has been disbanded.`);
      } else {
        await leaveFamilyGroup({ user: profile, family: myFamily });
        showToast(`You have left the "${myFamily.name}" family.`);
      }
      setConfirmAction(null);
      setView('directory');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setSubmittingLeaveOrDisband(false);
    }
  };

  const openEditModal = () => {
    if (!myFamily) return;
    setEditCoverUrl(myFamily.coverUrl || '');
    setEditName(myFamily.name);
    setEditAnnouncement(myFamily.announcement);
    setEditJoinMode(myFamily.joinMode);
    setEditMinLevel(myFamily.minJoinLevel);
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!myFamily || savingEdit) return;
    setSavingEdit(true);
    try {
      await updateFamilySettings({
        familyId: myFamily.id,
        leaderUid: profile.uid,
        name: editName.trim(),
        announcement: editAnnouncement.trim(),
        coverUrl: editCoverUrl,
        joinMode: editJoinMode,
        minJoinLevel: editMinLevel,
      });
      setShowEditModal(false);
      showToast('Family settings updated!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  const renderToast = () =>
    toastMsg ? (
      <div className="fixed inset-x-4 bottom-24 z-50 flex justify-center pointer-events-none">
        <div className="max-w-sm px-5 py-3 rounded-2xl bg-[#181520]/95 text-white text-xs sm:text-sm font-medium text-center shadow-2xl border border-[#F3D27A]/25">
          {toastMsg}
        </div>
      </div>
    ) : null;

  // ===========================================================================
  // VIEW 1: CREATE FAMILY SCREEN
  // ===========================================================================
  if (view === 'create') {
    return (
      <div className="min-h-screen bg-[#FAF7F0] text-[#1F1812] pb-28 lg:rounded-3xl lg:overflow-hidden lg:border lg:border-amber-200/40 lg:shadow-2xl relative">
        <div className="sticky top-0 z-20 bg-gradient-to-b from-[#F5DA92] via-[#FAE7B4] to-[#FAF7F0] px-4 pt-4 pb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView(myFamily ? 'my_family' : 'directory')}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#2B2010] hover:bg-black/5 transition"
            aria-label="Back"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[17px] font-extrabold text-[#2B2010] tracking-tight">
            Create Family
          </h1>
          <div className="w-11" />
        </div>

        <div className="max-w-lg mx-auto px-4 pt-3 space-y-5">
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => createFileInputRef.current?.click()}
              disabled={uploadingCover}
              className="relative group focus:outline-none"
            >
              <HexCover
                src={createCoverUrl}
                name={createName || profile.displayName}
                size={96}
                borderColor="#E5B64C"
              />
              <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#2B2010] text-[#FDE047] border-2 border-[#FAF7F0] flex items-center justify-center shadow-md group-hover:scale-105 transition">
                {uploadingCover ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
              </span>
            </button>
            <p className="mt-2.5 text-xs font-medium text-[#8B7D6B]">
              Tap to change family cover
            </p>
            <input
              ref={createFileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleCoverUpload(e.target.files?.[0], 'create');
                e.target.value = '';
              }}
            />
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-[0_2px_12px_rgba(31,24,18,0.05)] border border-[#EFE6D5] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#2B2010]">Family Name</span>
              <span className="text-xs font-mono text-[#9A8C7A]">
                {createName.length}/15
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <input
                type="text"
                maxLength={15}
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="Enter family name..."
                className="flex-1 min-w-0 bg-[#FAF7F0] border border-[#E9DFC9] rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1F1812] placeholder:text-[#AFA292] focus:outline-none focus:border-[#E5B64C]"
              />
              <FamilyCrestBadge level={1} name={createName.trim() || 'DOSTI'} variant="emerald" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-[0_2px_12px_rgba(31,24,18,0.05)] border border-[#EFE6D5] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#2B2010]">Family Announcement</span>
              <span className="text-xs font-mono text-[#9A8C7A]">
                {createAnnouncement.length}/200
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={200}
              value={createAnnouncement}
              onChange={(e) => setCreateAnnouncement(e.target.value)}
              placeholder="Write a warm welcome message or family rules..."
              className="w-full resize-none bg-[#FAF7F0] border border-[#E9DFC9] rounded-xl px-3.5 py-2.5 text-sm text-[#1F1812] placeholder:text-[#AFA292] focus:outline-none focus:border-[#E5B64C]"
            />
          </div>

          <div className="bg-white rounded-2xl shadow-[0_2px_12px_rgba(31,24,18,0.05)] border border-[#EFE6D5] divide-y divide-[#F3ECE0] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowJoinModeSheet(true)}
              className="w-full min-h-[56px] px-4 flex items-center justify-between gap-3 hover:bg-[#FAF7F0] transition text-left"
            >
              <span className="text-sm font-bold text-[#2B2010]">Join Mode</span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-[#7A6A55]">
                {createJoinMode === 'free' ? 'Join Freely' : 'Owner/Admin Review'}
                <ChevronRight className="w-4 h-4 text-[#B1A391]" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowLevelSheet(true)}
              className="w-full min-h-[56px] px-4 flex items-center justify-between gap-3 hover:bg-[#FAF7F0] transition text-left"
            >
              <span className="text-sm font-bold text-[#2B2010]">
                Join level Requirements
              </span>
              <span className="flex items-center gap-1.5 text-sm font-extrabold text-[#C27803]">
                LV{createMinLevel}
                <ChevronRight className="w-4 h-4 text-[#B1A391]" />
              </span>
            </button>
          </div>

          <div className="pt-1 space-y-2.5">
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreateSubmit()}
              className="w-full min-h-[52px] rounded-full bg-gradient-to-r from-[#FFE14D] via-[#FFD12E] to-[#F5B915] hover:brightness-105 active:scale-[0.99] text-[#221706] font-extrabold text-[15px] shadow-[0_8px_22px_rgba(245,185,21,0.38)] flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {creating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isFreeCreate ? (
                <>
                  <Crown className="w-5 h-5 text-[#92400E]" />
                  <span>Create Free (SVIP 4+)</span>
                </>
              ) : (
                <>
                  <Coins className="w-5 h-5 text-[#92400E]" />
                  <span>Create with {FAMILY_CREATE_COST_COINS} coins</span>
                </>
              )}
            </button>

            {!isFreeCreate && (
              <div className="flex items-center justify-between px-1 text-xs text-[#7D6E5B]">
                <span>
                  Your Coins:{' '}
                  <strong className="font-mono text-[#2B2010]">
                    {userPrivate.coinBalance.toLocaleString()}
                  </strong>
                </span>
                {userPrivate.coinBalance < FAMILY_CREATE_COST_COINS && (
                  <button
                    type="button"
                    onClick={onOpenWallet}
                    className="font-bold text-[#B45309] underline"
                  >
                    Recharge Coins
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="px-1 pt-1 space-y-2 text-[12px] leading-relaxed text-[#8B7D6B]">
            <p>1. Only SVIP4 and above users can create a family for free</p>
            <p>
              2. The family will be automatically disbanded if the number of family
              members is 1 for 7 consecutive days
            </p>
            <p>
              3. The family portrait and family name can be modified only once a month
            </p>
          </div>
        </div>

        {showJoinModeSheet && (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
            onClick={() => setShowJoinModeSheet(false)}
          >
            <div
              className="w-full max-w-lg bg-white rounded-t-3xl p-5 pb-8 space-y-3 text-[#1F1812]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-1">
                <h3 className="text-base font-extrabold">Select Join Mode</h3>
                <button
                  type="button"
                  onClick={() => setShowJoinModeSheet(false)}
                  className="p-1.5 rounded-full hover:bg-black/5"
                >
                  <X className="w-5 h-5 text-[#7A6A55]" />
                </button>
              </div>
              {(
                [
                  {
                    value: 'free' as FamilyJoinMode,
                    title: 'Join Freely',
                    desc: 'Eligible users who meet the level requirement join immediately.',
                  },
                  {
                    value: 'review' as FamilyJoinMode,
                    title: 'Owner/Admin Review',
                    desc: 'Applicants wait for approval from the family Leader/Co-Leader.',
                  },
                ] as const
              ).map((opt) => {
                const active = createJoinMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setCreateJoinMode(opt.value);
                      setShowJoinModeSheet(false);
                    }}
                    className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition ${
                      active
                        ? 'bg-[#FFF9E6] border-[#F5B915]'
                        : 'bg-[#FAF7F0] border-[#EFE6D5] hover:bg-[#F5EFE2]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-[#1F1812]">{opt.title}</p>
                      <p className="text-xs text-[#7D6E5B] mt-0.5">{opt.desc}</p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                        active
                          ? 'bg-[#F5B915] border-[#D97706] text-[#1F1812]'
                          : 'border-[#C6B8A6]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {showLevelSheet && (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
            onClick={() => setShowLevelSheet(false)}
          >
            <div
              className="w-full max-w-lg bg-white rounded-t-3xl p-5 pb-8 space-y-4 text-[#1F1812]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold">Join Level Requirements</h3>
                <button
                  type="button"
                  onClick={() => setShowLevelSheet(false)}
                  className="p-1.5 rounded-full hover:bg-black/5"
                >
                  <X className="w-5 h-5 text-[#7A6A55]" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {JOIN_LEVEL_OPTIONS.map((lvl) => {
                  const active = createMinLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setCreateMinLevel(lvl);
                        setShowLevelSheet(false);
                      }}
                      className={`min-h-[46px] rounded-xl font-extrabold text-sm border transition ${
                        active
                          ? 'bg-gradient-to-r from-[#FFE14D] to-[#F5B915] border-[#D97706] text-[#1F1812] shadow-sm'
                          : 'bg-[#FAF7F0] border-[#EFE6D5] text-[#5C4E3D] hover:bg-[#F3ECE0]'
                      }`}
                    >
                      LV{lvl}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {renderToast()}
      </div>
    );
  }

  // ===========================================================================
  // VIEW 2: FAMILY SUPPORT SUB-VIEW (Bonus Tiers, 600K Rule, Rankings)
  // ===========================================================================
  if (view === 'support' && myFamily) {
    const myRankIdx = memberRows.findIndex((r) => r.member.uid === profile.uid);
    const myRow = myRankIdx >= 0 ? memberRows[myRankIdx] : null;
    const top3Pool = Math.round(myFamilySupport.rewardPool * 0.65);
    const top4to10Pool = myFamilySupport.rewardPool - top3Pool;

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0E0919] via-[#150E26] to-[#0B0813] text-white pb-28 lg:rounded-3xl lg:overflow-hidden lg:border lg:border-[#F3D27A]/20 lg:shadow-2xl relative">
        {/* Sticky Header */}
        <div className="sticky top-0 z-20 bg-[#120C21]/90 backdrop-blur-md border-b border-white/[0.07] px-4 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setView('my_family')}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 transition"
            aria-label="Back to My Family"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <div className="text-center min-w-0">
            <h1 className="text-base font-extrabold tracking-tight text-[#FFF7D6] truncate">
              Family Support
            </h1>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#F3D27A]/90">
              <Clock className="w-3 h-3" />
              <span>
                {countdown.days}d {countdown.hours}:{countdown.mins}:{countdown.secs}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setView('honor')}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#F3D27A] hover:bg-white/10 transition"
            aria-label="Family Honor"
          >
            <Trophy className="w-5 h-5" />
          </button>
        </div>

        <div className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
          {/* Support Level & Reward Bonus Card */}
          <div className="rounded-3xl bg-gradient-to-br from-[#281A45] via-[#1E1434] to-[#140D24] border border-[#F3D27A]/30 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <HexCover
                  src={myFamily.coverUrl}
                  name={myFamily.name}
                  size={56}
                  borderColor="#F3D27A"
                />
                <div className="min-w-0">
                  <p className="text-xs text-[#C7B7E2]">
                    {myFamily.name} · This Week Level
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xl font-black text-[#FFE066]">
                      Lv.{myFamilySupport.level}
                    </span>
                    <span className="text-xs text-white/65 font-mono tabular-nums">
                      Score: {formatCompactCoins(myFamilySupport.totalScore)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-right">
                <p className="text-[11px] text-[#C7B7E2]">Weekly Reward Pool</p>
                <p className="text-lg font-black text-[#FFE066] font-mono tabular-nums flex items-center justify-end gap-1">
                  <Coins className="w-4 h-4 text-[#F5B915]" />
                  {myFamilySupport.rewardPool.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="h-2.5 rounded-full bg-black/45 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FFE066] to-[#FFF3B0] transition-all"
                  style={{ width: `${myFamilySupport.progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#C7B7E2] font-mono tabular-nums">
                <span>Current: {formatCompactCoins(myFamilySupport.totalScore)}</span>
                <span>
                  {myFamilySupport.nextTier
                    ? `Next Lv.${myFamilySupport.nextTier.level}: ${formatCompactCoins(
                        myFamilySupport.nextTier.minScore
                      )}`
                    : 'Max Support Level Reached'}
                </span>
              </div>
            </div>

            {/* Top1-3 & Top4-10 Bonus Table */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl bg-black/30 border border-[#F3D27A]/25 p-3">
                <div className="flex items-center justify-between text-xs font-bold text-[#FDE68A]">
                  <span>Top 1–3 Bonus</span>
                  <span>65%</span>
                </div>
                <p className="mt-1 text-base font-black text-white font-mono tabular-nums">
                  {formatCompactCoins(top3Pool)} Coins
                </p>
                <p className="text-[11px] text-white/60 mt-0.5">
                  Split 50% / 30% / 20%
                </p>
              </div>
              <div className="rounded-2xl bg-black/30 border border-white/10 p-3">
                <div className="flex items-center justify-between text-xs font-bold text-[#D8C6F7]">
                  <span>Top 4–10 Bonus</span>
                  <span>35%</span>
                </div>
                <p className="mt-1 text-base font-black text-white font-mono tabular-nums">
                  {formatCompactCoins(top4to10Pool)} Coins
                </p>
                <p className="text-[11px] text-white/60 mt-0.5">
                  Shared equally if ≥ 600K
                </p>
              </div>
            </div>
          </div>

          {/* Qualification Rule Notice */}
          <div className="rounded-2xl bg-[#271A3C]/90 border border-[#F3D27A]/25 px-4 py-3 flex items-start gap-2.5">
            <Award className="w-4 h-4 text-[#FFE066] shrink-0 mt-0.5" />
            <p className="text-xs text-[#EFE5FF] leading-relaxed">
              Only members who contribute more than{' '}
              <strong className="text-[#FFE066]">600K</strong> per week can receive the
              Top 10 rewards.
            </p>
          </div>

          {/* Segmented Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#1A122B] border border-white/10">
            {(
              [
                { id: 'this_week', label: 'This week ranking' },
                { id: 'last_week', label: 'Last week ranking' },
                { id: 'rules', label: 'Bonus / Rules' },
              ] as const
            ).map((tab) => {
              const active = supportTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSupportTab(tab.id)}
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-extrabold whitespace-nowrap truncate transition ${
                    active
                      ? 'bg-gradient-to-r from-[#FFE066] to-[#E5A00D] text-[#1F1304] shadow-sm'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          {supportTab === 'rules' ? (
            <div className="rounded-3xl bg-[#1A122B] border border-white/10 p-5 space-y-4">
              <h3 className="text-sm font-extrabold text-[#FFE066]">
                Family Support Level Rewards
              </h3>
              <div className="divide-y divide-white/[0.07]">
                {SUPPORT_TIERS.map((tier) => {
                  const isCurrent = tier.level === myFamilySupport.level;
                  return (
                    <div
                      key={tier.level}
                      className={`py-2.5 flex items-center justify-between text-xs ${
                        isCurrent ? 'text-[#FFE066] font-bold' : 'text-white/80'
                      }`}
                    >
                      <span>
                        Support Lv.{tier.level}{' '}
                        {isCurrent && <span className="text-[#34D399]">(Current)</span>}
                      </span>
                      <span className="font-mono tabular-nums text-white/60">
                        {formatCompactCoins(tier.minScore)}+ pts
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[#FDE68A]">
                        {formatCompactCoins(tier.rewardPool)} Coins
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-white/65 leading-relaxed pt-1">
                Weekly cycles reset every Monday at 00:00 UTC. Top 10 contributors with at
                least 600K coins contributed share the weekly Family Support reward pool.
              </p>
            </div>
          ) : supportTab === 'last_week' ? (
            <div className="rounded-3xl bg-[#1A122B] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-white/65 px-1">
                <span>Last settled cycle leaders</span>
                <span className="font-mono tabular-nums">Min 600K to claim</span>
              </div>
              {memberRows.filter((r) => r.qualified).length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <p className="text-sm font-bold text-white/85">
                    No 600K+ qualifiers recorded yet
                  </p>
                  <p className="text-xs text-white/55">
                    Send gifts in member rooms this week to qualify for the Top 10 pool.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {memberRows
                    .filter((r) => r.qualified)
                    .slice(0, 10)
                    .map((row, idx) => (
                      <button
                        key={row.member.uid}
                        type="button"
                        onClick={() => setInspectUid(row.member.uid)}
                        className="w-full py-3 flex items-center gap-3 text-left hover:bg-white/[0.03] rounded-xl px-2 transition"
                      >
                        <span className="w-7 text-center font-mono text-xs font-black text-[#FFE066]">
                          No.{idx + 1}
                        </span>
                        <UserAvatar
                          name={row.profile?.displayName || row.member.displayName}
                          avatarUrl={row.profile?.avatarUrl || row.member.avatarUrl}
                          vipTier={row.profile?.vipTier ?? row.member.vipTier}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-bold truncate ${getSvipNameClass(
                              row.profile?.vipTier ?? row.member.vipTier,
                              'text-white'
                            )}`}
                          >
                            {row.profile?.displayName || row.member.displayName}
                          </p>
                          <p className="text-[11px] text-emerald-300">
                            Qualified ≥ 600K
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-xs font-extrabold text-[#FDE68A]">
                          {formatCompactCoins(row.contributionCoins)}
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl bg-[#1A122B] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
              {memberRows.length === 0 ? (
                <div className="py-12 text-center text-sm text-white/60">
                  No family members found yet.
                </div>
              ) : (
                memberRows.map((row, idx) => {
                  const rank = idx + 1;
                  return (
                    <button
                      key={row.member.uid}
                      type="button"
                      onClick={() => setInspectUid(row.member.uid)}
                      className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-white/[0.04] transition"
                    >
                      <span
                        className={`w-8 text-center font-mono text-xs font-black shrink-0 ${
                          rank === 1
                            ? 'text-[#FFE066]'
                            : rank === 2
                              ? 'text-[#E5E7EB]'
                              : rank === 3
                                ? 'text-[#FDBA74]'
                                : 'text-white/55'
                        }`}
                      >
                        {rank <= 3 ? `No.${rank}` : rank}
                      </span>

                      <UserAvatar
                        name={row.profile?.displayName || row.member.displayName}
                        avatarUrl={row.profile?.avatarUrl || row.member.avatarUrl}
                        vipTier={row.profile?.vipTier ?? row.member.vipTier}
                        size="sm"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-sm font-bold truncate ${getSvipNameClass(
                              row.profile?.vipTier ?? row.member.vipTier,
                              'text-white'
                            )}`}
                          >
                            {row.profile?.displayName || row.member.displayName}
                          </span>
                          {row.member.role === 'leader' && (
                            <Crown className="w-3.5 h-3.5 text-[#FFE066] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-white/60 mt-0.5">
                          Lv.{row.profile?.level ?? row.member.level} ·{' '}
                          {row.qualified ? (
                            <span className="text-emerald-300 font-semibold">
                              Eligible for Top 10
                            </span>
                          ) : (
                            <span>
                              Need{' '}
                              {formatCompactCoins(
                                Math.max(0, SUPPORT_QUALIFY_COINS - row.contributionCoins)
                              )}{' '}
                              more
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-xs font-black font-mono tabular-nums text-[#FFE066]">
                          {formatCompactCoins(row.contributionCoins)}
                        </p>
                        <p className="text-[10px] text-white/50">Coins</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Sticky Self Rank Footer */}
        <div className="fixed bottom-0 inset-x-0 z-30 bg-[#150E26]/95 backdrop-blur-md border-t border-[#F3D27A]/25 px-4 py-3">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono text-xs font-black text-[#FFE066] shrink-0">
                {myRankIdx >= 0 ? `No.${myRankIdx + 1}` : 'No.--'}
              </span>
              <UserAvatar
                name={profile.displayName}
                avatarUrl={profile.avatarUrl}
                vipTier={profile.vipTier}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {profile.displayName} (You)
                </p>
                <p className="text-[11px] text-white/60">
                  {myRow?.qualified ? 'Qualified (≥ 600K)' : 'Below 600K threshold'}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-black font-mono tabular-nums text-[#FFE066]">
                {formatCompactCoins(
                  myRow?.contributionCoins ??
                    (profile.coinsSentTotal || 0) + (profile.coinsReceivedTotal || 0)
                )}
              </p>
              <p className="text-[10px] text-white/55">Your Contribution</p>
            </div>
          </div>
        </div>

        {inspectUid && (
          <UserProfileModal
            targetUid={inspectUid}
            viewer={profile}
            onClose={() => setInspectUid(null)}
            onStartDm={onStartDm}
          />
        )}
        {renderToast()}
      </div>
    );
  }

  // ===========================================================================
  // VIEW 3: FAMILY HONOR RANKING VIEW (Golden Armored Shield + Podium + List)
  // ===========================================================================
  if (view === 'honor') {
    const top1 = rankedFamilies[0];
    const top2 = rankedFamilies[1];
    const top3 = rankedFamilies[2];
    const restFamilies = rankedFamilies.slice(3);
    const myHonorEntry =
      myFamilyHonorRankIndex >= 0 ? rankedFamilies[myFamilyHonorRankIndex] : null;

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0A0712] via-[#170F2B] to-[#0B0714] text-white pb-28 lg:rounded-3xl lg:overflow-hidden lg:border lg:border-[#F3D27A]/25 lg:shadow-2xl relative">
        {/* Sticky Top Bar */}
        <div className="sticky top-0 z-20 bg-[#100A1C]/90 backdrop-blur-md border-b border-white/[0.07] px-4 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setView(myFamily ? 'my_family' : 'directory')}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 transition"
            aria-label="Back"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <h1 className="text-base font-black tracking-[0.14em] text-[#FFE066] uppercase">
            Family Honor
          </h1>

          <button
            type="button"
            onClick={() => setShowHonorInfoModal(true)}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:bg-white/10 transition"
            aria-label="Honor Rules"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>

        <div className="max-w-3xl mx-auto px-4 pt-4 space-y-5">
          {/* Golden Armored Shield Podium */}
          <div className="rounded-3xl bg-gradient-to-b from-[#2E1E4A] via-[#1C1232] to-[#120B21] border border-[#F3D27A]/35 p-5 shadow-[0_18px_40px_rgba(0,0,0,0.45)] relative overflow-hidden">
            <div className="text-center space-y-1">
              <p className="text-[11px] font-extrabold tracking-[0.22em] text-[#FDE68A] uppercase">
                This Week Top 1
              </p>
              <div className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-white/75">
                <Clock className="w-3.5 h-3.5 text-[#F5B915]" />
                <span>
                  Reset in {countdown.days}d {countdown.hours}:{countdown.mins}:{countdown.secs}
                </span>
              </div>
            </div>

            {/* Podium Grid: Top 2 — Shielded Top 1 — Top 3 */}
            {rankedFamilies.length === 0 ? (
              <div className="py-12 text-center text-sm text-white/65">
                No active families ranked yet. Create a family to claim Top 1!
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-3 items-end gap-2 sm:gap-4">
                {/* TOP 2 */}
                <div className="flex flex-col items-center text-center">
                  {top2 ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (profile.familyId === top2.family.id) {
                          setView('my_family');
                        } else if (!profile.familyId) {
                          setSubscribeTarget(top2.family);
                        }
                      }}
                      className="flex flex-col items-center group"
                    >
                      <span className="text-[11px] font-black text-[#E5E7EB] mb-1.5">
                        TOP 2
                      </span>
                      <HexCover
                        src={top2.family.coverUrl}
                        name={top2.family.name}
                        size={60}
                        borderColor="#CBD5E1"
                      />
                      <p className="mt-2 text-xs font-extrabold text-white truncate max-w-[96px] group-hover:text-[#FFE066]">
                        {top2.family.name}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-white/70">
                        {formatCompactCoins(top2.honorScore)}
                      </p>
                    </button>
                  ) : (
                    <div className="py-6 text-xs text-white/35">Top 2 Open</div>
                  )}
                </div>

                {/* TOP 1 Armored Shield Centerpiece */}
                <div className="flex flex-col items-center text-center -mt-2">
                  {top1 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (profile.familyId === top1.family.id) {
                          setView('my_family');
                        } else if (!profile.familyId) {
                          setSubscribeTarget(top1.family);
                        }
                      }}
                      className="flex flex-col items-center group"
                    >
                      <div className="relative flex items-center justify-center w-[112px] h-[112px]">
                        <svg
                          viewBox="0 0 120 120"
                          className="absolute inset-0 w-full h-full drop-shadow-[0_6px_18px_rgba(245,185,21,0.45)]"
                          aria-hidden="true"
                        >
                          <defs>
                            <linearGradient id="yariHonorShield" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#FFF7C2" />
                              <stop offset="50%" stopColor="#F5B915" />
                              <stop offset="100%" stopColor="#854D0E" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M60 6 L104 22 L100 66 C98 92, 60 112, 60 112 C60 112, 22 92, 20 66 L16 22 Z"
                            fill="url(#yariHonorShield)"
                            fillOpacity="0.24"
                            stroke="url(#yariHonorShield)"
                            strokeWidth="3"
                          />
                        </svg>
                        <HexCover
                          src={top1.family.coverUrl}
                          name={top1.family.name}
                          size={72}
                          borderColor="#FFE066"
                        />
                        <span className="absolute -top-2 inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-gradient-to-r from-[#FFF3B0] to-[#E5A00D] text-[#221706] text-[10px] font-black shadow">
                          <Crown className="w-3 h-3" />
                          TOP 1
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-black text-[#FFE066] truncate max-w-[116px]">
                        {top1.family.name}
                      </p>
                      <p className="text-xs font-mono tabular-nums font-bold text-white/90">
                        {formatCompactCoins(top1.honorScore)}
                      </p>
                    </button>
                  )}
                </div>

                {/* TOP 3 */}
                <div className="flex flex-col items-center text-center">
                  {top3 ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (profile.familyId === top3.family.id) {
                          setView('my_family');
                        } else if (!profile.familyId) {
                          setSubscribeTarget(top3.family);
                        }
                      }}
                      className="flex flex-col items-center group"
                    >
                      <span className="text-[11px] font-black text-[#FDBA74] mb-1.5">
                        TOP 3
                      </span>
                      <HexCover
                        src={top3.family.coverUrl}
                        name={top3.family.name}
                        size={56}
                        borderColor="#EA580C"
                      />
                      <p className="mt-2 text-xs font-extrabold text-white truncate max-w-[96px] group-hover:text-[#FFE066]">
                        {top3.family.name}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-white/70">
                        {formatCompactCoins(top3.honorScore)}
                      </p>
                    </button>
                  ) : (
                    <div className="py-6 text-xs text-white/35">Top 3 Open</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Honor Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#1A122B] border border-white/10">
            {(
              [
                { id: 'this_week', label: 'This Week Ranking' },
                { id: 'last_week', label: 'Last Week Ranking' },
                { id: 'reward', label: 'Reward' },
              ] as const
            ).map((tab) => {
              const active = honorTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHonorTab(tab.id)}
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-extrabold whitespace-nowrap truncate transition ${
                    active
                      ? 'bg-gradient-to-r from-[#FFE066] to-[#E5A00D] text-[#1F1304] shadow-sm'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Honor Tab Content */}
          {honorTab === 'reward' ? (
            <div className="rounded-3xl bg-[#1A122B] border border-white/10 p-5 space-y-3.5">
              <h3 className="text-sm font-extrabold text-[#FFE066] flex items-center gap-2">
                <Trophy className="w-4 h-4" />
                Weekly Family Honor Rewards
              </h3>
              {[
                {
                  rank: 'No.1 Champion Family',
                  reward: 'Golden Armored Crest · 10,000,000 Family Pool · Home Spotlight',
                },
                {
                  rank: 'No.2 Silver Family',
                  reward: 'Silver Honor Frame · 5,000,000 Family Pool',
                },
                {
                  rank: 'No.3 Bronze Family',
                  reward: 'Bronze Honor Frame · 3,000,000 Family Pool',
                },
                {
                  rank: 'Top 4–10 Families',
                  reward: 'Honor Crest Badge · Weekly Support Bonus Multiplier',
                },
              ].map((item) => (
                <div
                  key={item.rank}
                  className="rounded-2xl bg-black/30 border border-white/10 p-3.5"
                >
                  <p className="text-xs font-extrabold text-[#FDE68A]">{item.rank}</p>
                  <p className="text-xs text-white/75 mt-1">{item.reward}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl bg-[#1A122B] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
              {(honorTab === 'last_week' ? rankedFamilies : restFamilies).length === 0 ? (
                <div className="py-10 text-center text-sm text-white/60">
                  {rankedFamilies.length > 0
                    ? 'Top 3 families are showcased on the Honor Podium above.'
                    : 'No ranked families yet.'}
                </div>
              ) : (
                (honorTab === 'last_week' ? rankedFamilies : restFamilies).map(
                  (entry, i) => {
                    const rankNum = honorTab === 'last_week' ? i + 1 : i + 4;
                    const fam = entry.family;
                    const isMine = profile.familyId === fam.id;
                    return (
                      <button
                        key={fam.id}
                        type="button"
                        onClick={() => {
                          if (isMine) {
                            setView('my_family');
                          } else if (!profile.familyId) {
                            setSubscribeTarget(fam);
                          }
                        }}
                        className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-white/[0.04] transition"
                      >
                        <span className="w-8 text-center font-mono text-xs font-black text-white/65 shrink-0">
                          {rankNum}
                        </span>
                        <HexCover src={fam.coverUrl} name={fam.name} size={46} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-extrabold text-white truncate">
                              {fam.name}
                            </p>
                            <span className="text-xs">{getCountryFlag(fam.country)}</span>
                            <span className="text-[11px] font-bold text-[#FFE066]">
                              Lv.{fam.level}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            {entry.topAvatars.length > 0 && (
                              <div className="flex -space-x-1.5">
                                {entry.topAvatars.map((av) => (
                                  <img
                                    key={av.uid}
                                    src={av.avatarUrl}
                                    alt={av.displayName}
                                    referrerPolicy="no-referrer"
                                    className="w-4 h-4 rounded-full object-cover border border-[#1A122B] bg-[#2D1F4B]"
                                  />
                                ))}
                              </div>
                            )}
                            <span className="text-[11px] text-white/60">
                              {fam.memberCount} members
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-black font-mono tabular-nums text-[#FFE066]">
                            {formatCompactCoins(entry.honorScore)}
                          </p>
                          <p className="text-[10px] text-white/45">Honor</p>
                        </div>
                      </button>
                    );
                  }
                )
              )}
            </div>
          )}
        </div>

        {/* Sticky Own-Family Bar */}
        <div className="fixed bottom-0 inset-x-0 z-30 bg-[#150E26]/95 backdrop-blur-md border-t border-[#F3D27A]/25 px-4 py-3">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            {myFamily && myHonorEntry ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs font-black text-[#FFE066] shrink-0">
                    No.{myFamilyHonorRankIndex + 1}
                  </span>
                  <HexCover src={myFamily.coverUrl} name={myFamily.name} size={40} />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white truncate">
                      {myFamily.name}
                    </p>
                    <p className="text-[11px] text-white/60">
                      Lv.{myFamily.level} · {myFamily.memberCount} members
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setView('my_family')}
                  className="px-4 py-2 rounded-full bg-gradient-to-r from-[#FFE066] to-[#E5A00D] text-[#1F1304] text-xs font-extrabold shrink-0"
                >
                  {formatCompactCoins(myHonorEntry.honorScore)} · Open
                </button>
              </>
            ) : (
              <>
                <p className="text-xs text-white/75 truncate">
                  Join or create a family to compete on the Honor leaderboard!
                </p>
                <button
                  type="button"
                  onClick={() => setView('directory')}
                  className="px-4 py-2 rounded-full bg-gradient-to-r from-[#FFE066] to-[#E5A00D] text-[#1F1304] text-xs font-extrabold shrink-0"
                >
                  Browse Families
                </button>
              </>
            )}
          </div>
        </div>

        {/* Honor Info Modal */}
        {showHonorInfoModal && (
          <div
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowHonorInfoModal(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-[#1A122B] border border-[#F3D27A]/30 p-5 space-y-3 text-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#FFE066]">
                  Family Honor Rules
                </h3>
                <button
                  type="button"
                  onClick={() => setShowHonorInfoModal(false)}
                  className="p-1.5 rounded-full hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-white/80 leading-relaxed">
                Family Honor ranks all active families by total member gifting, received
                gifts, family activity points, and family level. Every Monday at 00:00 UTC,
                Top 10 families unlock weekly reward pools and crest honors.
              </p>
            </div>
          </div>
        )}

        {/* Subscribe Modal if tapping unjoined family from Honor */}
        {subscribeTarget && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-5"
            onClick={() => setSubscribeTarget(null)}
          >
            <div
              className="w-full max-w-[310px] bg-white rounded-3xl p-6 text-center space-y-4 shadow-2xl text-[#1F1812]"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-[17px] font-extrabold">Subscribe</h3>
              <p className="text-sm text-[#6E6254] leading-relaxed">
                Join {subscribeTarget.name} and climb the Honor podium together
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setSubscribeTarget(null)}
                  className="min-h-[42px] rounded-full bg-[#F3F0EA] text-[#6E6254] text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmSubscribe()}
                  className="min-h-[42px] rounded-full bg-gradient-to-r from-[#FFE14D] to-[#FFC629] text-[#221706] text-sm font-extrabold"
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}

        {renderToast()}
      </div>
    );
  }

  // ===========================================================================
  // VIEW 4: MY FAMILY ROYAL HUB (Dark Royal Luxury matching Reference Video)
  // ===========================================================================
  if (view === 'my_family' && myFamily) {
    const rankLabel =
      myFamilyHonorRankIndex >= 0
        ? myFamilyHonorRankIndex < 99
          ? `No.${myFamilyHonorRankIndex + 1}`
          : 'No.99+'
        : 'No.99+';
    const top3Contributors = memberRows.slice(0, 3);
    const top3Shares = ['50%', '30%', '20%'];

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0E0A18] via-[#171026] to-[#0D0916] text-white pb-28 lg:rounded-3xl lg:overflow-hidden lg:border lg:border-[#F3D27A]/20 lg:shadow-2xl relative">
        {/* Sticky Dark Royal Header */}
        <div className="sticky top-0 z-20 bg-[#120D1F]/90 backdrop-blur-md border-b border-white/[0.07] px-4 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 transition"
            aria-label="Back"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <h1 className="text-[17px] font-extrabold text-[#FFF7D6] tracking-tight truncate">
            {myFamily.name}
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setView('directory')}
              className="min-h-[38px] px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-[#EFEAF8] transition"
            >
              Browse
            </button>
            <button
              type="button"
              onClick={() => setView('honor')}
              className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FFE066] to-[#D97706] text-[#221706] flex items-center justify-center shadow-md hover:brightness-105 transition"
              aria-label="Family Honor"
              title="Family Honor"
            >
              <Trophy className="w-4 h-4" />
            </button>
            {isLeaderOfMyFamily && (
              <button
                type="button"
                onClick={openEditModal}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 text-[#F3D27A] flex items-center justify-center transition"
                aria-label="Edit Family"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="max-w-3xl lg:max-w-4xl mx-auto px-4 pt-4 space-y-4">
          {/* Royal Winged Crest Hero Card */}
          <div className="rounded-3xl bg-gradient-to-br from-[#2B1B47] via-[#1F1435] to-[#130C22] border border-[#F3D27A]/35 p-5 shadow-[0_16px_42px_rgba(0,0,0,0.45)] relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <RoyalWingedCrest src={myFamily.coverUrl} name={myFamily.name} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-black text-white truncate">
                      {myFamily.name}
                    </h2>
                    <span className="text-base" title={myFamily.country}>
                      {getCountryFlag(myFamily.country)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <FamilyCrestBadge
                      level={myFamily.level}
                      name={myFamily.name}
                      variant="royal"
                    />
                    <span className="text-xs font-mono text-[#D6CBE6]">
                      ID: {myFamily.familyCode}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-[#E9D5FF]/85">
                    <button
                      type="button"
                      onClick={() => setView('honor')}
                      className="font-bold text-[#FFE066] hover:underline"
                    >
                      Rank {rankLabel}
                    </button>
                    <span aria-hidden="true">·</span>
                    <span>
                      {myFamily.joinMode === 'free' ? 'Join Freely' : 'Review Mode'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>LV{myFamily.minJoinLevel}+</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isLeaderOfMyFamily ? (
                  <>
                    <button
                      type="button"
                      onClick={openEditModal}
                      className="min-h-[40px] px-4 rounded-full bg-gradient-to-r from-[#FFE14D] to-[#F5B915] text-[#221706] text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:brightness-105 transition"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction('disband')}
                      className="min-h-[40px] px-3.5 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Disband
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmAction('leave')}
                    className="min-h-[40px] px-4 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Leave Family
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Pending Requests Banner for Leader */}
          {isLeaderOfMyFamily && pendingAppsForLeader.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setManageTab('requests');
                setShowManageMembersModal(true);
              }}
              className="w-full rounded-2xl bg-[#3B1E36] border border-rose-400/40 px-4 py-3 flex items-center justify-between gap-3 text-left hover:brightness-110 transition"
            >
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-rose-300 shrink-0" />
                <span className="text-xs font-bold text-white">
                  {pendingAppsForLeader.length} pending family join{' '}
                  {pendingAppsForLeader.length === 1 ? 'request' : 'requests'} waiting for
                  approval
                </span>
              </div>
              <span className="text-xs font-extrabold text-[#FFE066] shrink-0">
                Review &gt;
              </span>
            </button>
          )}

          {/* Task & Reward Card */}
          <div className="rounded-3xl bg-[#191129] border border-white/[0.08] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#F59E0B]/25 to-[#FDE047]/15 border border-[#F3D27A]/35 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-5 h-5 text-[#FFE066]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-white">Task &amp; Reward</p>
                <p className="text-xs text-[#C7B7E2] truncate">
                  Daily Family Sign-in · Streak{' '}
                  <strong className="text-[#FFE066] font-mono tabular-nums">
                    {signInState.streak}d
                  </strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleDailyFamilySignIn()}
              className={`min-h-[42px] px-5 rounded-full text-xs font-extrabold shrink-0 transition ${
                signedInToday
                  ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                  : 'bg-gradient-to-r from-[#FFE14D] to-[#F5B915] text-[#221706] shadow-sm hover:brightness-105'
              }`}
            >
              {signedInToday ? 'Signed' : 'Go'}
            </button>
          </div>

          {/* Family Member Strip */}
          <div className="rounded-3xl bg-[#191129] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#FFE066]" />
                <h3 className="text-sm font-extrabold text-white">
                  Family Member{' '}
                  <span className="font-mono tabular-nums text-[#F3D27A]">
                    {members.length || myFamily.memberCount}/{myFamily.maxMembers}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setManageTab('members');
                  setShowManageMembersModal(true);
                }}
                className="min-h-[36px] px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-xs font-bold text-[#F3D27A] flex items-center gap-1 transition"
              >
                <span>{isLeaderOfMyFamily ? 'Manage' : 'All'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {members.length === 0 ? (
              <p className="text-xs text-white/55 py-2">Loading family members...</p>
            ) : (
              <div className="flex items-start gap-3 overflow-x-auto pb-1">
                {members.slice(0, 14).map((m) => {
                  const liveProf = profileMap[m.uid];
                  const avatar = liveProf?.avatarUrl || m.avatarUrl;
                  const name = liveProf?.displayName || m.displayName;
                  const vipTier = liveProf?.vipTier ?? m.vipTier;
                  return (
                    <button
                      key={m.uid}
                      type="button"
                      onClick={() => setInspectUid(m.uid)}
                      className="flex flex-col items-center w-16 shrink-0 group"
                    >
                      <div className="relative">
                        <UserAvatar
                          name={name}
                          avatarUrl={avatar}
                          vipTier={vipTier}
                          size="sm"
                        />
                        {m.role === 'leader' && (
                          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded bg-gradient-to-r from-[#FFE066] to-[#D97706] text-[#1C0F06] text-[9px] font-black leading-tight whitespace-nowrap">
                            Owner
                          </span>
                        )}
                        {m.role === 'co_leader' && (
                          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded bg-purple-500 text-white text-[9px] font-black leading-tight whitespace-nowrap">
                            Admin
                          </span>
                        )}
                      </div>
                      <span className="mt-2 text-[11px] font-semibold text-white/85 truncate w-full text-center group-hover:text-[#FFE066]">
                        {name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Family Notification */}
          <div className="rounded-3xl bg-[#191129] border border-white/[0.08] p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/20 border border-purple-400/25 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-[#E9D5FF]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-white">Family Notification</h3>
                <span className="text-[11px] text-white/50">Leader Notice</span>
              </div>
              <p className="mt-1 text-xs text-[#D6CBE6] leading-relaxed">
                {myFamily.announcement ||
                  'Welcome to our family! Join voice rooms daily and send gifts to grow our weekly Family Support pool.'}
              </p>
            </div>
          </div>

          {/* Family Support Summary Card */}
          <button
            type="button"
            onClick={() => setView('support')}
            className="w-full text-left rounded-3xl bg-gradient-to-br from-[#281A45] via-[#1C1232] to-[#150E26] border border-[#F3D27A]/35 p-5 space-y-3 hover:border-[#FFE066]/65 transition shadow-lg"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#FFE066]" />
                <h3 className="text-base font-extrabold text-[#FFF7D6]">
                  Family Support
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#FFE066]">
                Details
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-[#C7B7E2]">This week level</p>
                <p className="text-lg font-black text-white">
                  Lv.{myFamilySupport.level}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#C7B7E2]">Reward Coins</p>
                <p className="text-lg font-black text-[#FFE066] font-mono tabular-nums">
                  {formatCompactCoins(myFamilySupport.rewardPool)}
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <div className="h-2 rounded-full bg-black/45 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FFE066] to-[#FFF3B0]"
                  style={{ width: `${myFamilySupport.progressPct}%` }}
                />
              </div>
              <p className="text-[11px] text-white/60 flex items-center justify-between font-mono tabular-nums">
                <span>Weekly pts: {formatCompactCoins(myFamilySupport.totalScore)}</span>
                <span>
                  {myFamilySupport.nextTier
                    ? `Next Lv.${myFamilySupport.nextTier.level}: ${formatCompactCoins(
                        myFamilySupport.nextTier.minScore
                      )}`
                    : 'Max Tier'}
                </span>
              </p>
            </div>
          </button>

          {/* Top 3 Users of This Week Will Share Reward Coins */}
          <div className="rounded-3xl bg-[#191129] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Gift className="w-4 h-4 text-[#FFE066] shrink-0" />
                <h3 className="text-xs sm:text-sm font-extrabold text-white truncate">
                  Top 3 users of this week will share Reward Coins
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setView('support')}
                className="text-xs font-bold text-[#F3D27A] shrink-0"
              >
                Rank &gt;
              </button>
            </div>

            {top3Contributors.length === 0 ? (
              <p className="text-xs text-white/55 py-4 text-center">
                No contributors recorded this week yet.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {top3Contributors.map((row, idx) => {
                  const name = row.profile?.displayName || row.member.displayName;
                  const avatar = row.profile?.avatarUrl || row.member.avatarUrl;
                  const vipTier = row.profile?.vipTier ?? row.member.vipTier;
                  return (
                    <button
                      key={row.member.uid}
                      type="button"
                      onClick={() => setInspectUid(row.member.uid)}
                      className="rounded-2xl bg-[#22173A]/85 border border-[#F3D27A]/20 p-3 flex flex-col items-center text-center hover:border-[#FFE066]/60 transition"
                    >
                      <span className="text-[10px] font-black text-[#FFE066] mb-1.5">
                        TOP {idx + 1} · {top3Shares[idx]}
                      </span>
                      <UserAvatar
                        name={name}
                        avatarUrl={avatar}
                        vipTier={vipTier}
                        size="sm"
                      />
                      <p
                        className={`mt-2 text-xs font-bold truncate w-full ${getSvipNameClass(
                          vipTier,
                          'text-white'
                        )}`}
                      >
                        {name}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#FDE68A] mt-0.5">
                        {formatCompactCoins(row.contributionCoins)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Member Room Grid */}
          <div className="rounded-3xl bg-[#191129] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-extrabold text-white">Member Room</h3>
              </div>
              <span className="text-xs text-white/55 font-mono tabular-nums">
                {memberRooms.length} live
              </span>
            </div>

            {memberRooms.length === 0 ? (
              <div className="rounded-2xl bg-black/25 border border-white/[0.06] py-8 px-4 text-center space-y-1">
                <p className="text-xs font-bold text-white/80">
                  No member voice rooms are live right now
                </p>
                <p className="text-[11px] text-white/50">
                  When any {myFamily.name} member goes live in a room, you can enter it
                  directly from here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {memberRooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      if (onEnterRoom) {
                        onEnterRoom(room.id);
                      } else {
                        showToast(`Opening room ${room.title}...`);
                      }
                    }}
                    className="rounded-2xl bg-[#24183D] hover:bg-[#2D1F4B] border border-white/10 hover:border-[#F3D27A]/40 p-3 flex items-center gap-3 text-left transition"
                  >
                    <img
                      src={room.roomAvatar || room.hostAvatar}
                      alt={room.title}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover bg-[#130C22] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-white truncate">
                        {room.title}
                      </p>
                      <p className="text-[11px] text-[#C7B7E2] truncate">
                        Host: {room.hostName} · {room.category}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-emerald-300 mt-0.5">
                        {room.activeCount} listening
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#F3D27A] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Members & Pending Requests Drawer Modal */}
        {showManageMembersModal && (
          <div
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
            onClick={() => setShowManageMembersModal(false)}
          >
            <div
              className="w-full max-w-lg bg-[#191129] text-white rounded-t-3xl sm:rounded-3xl border border-[#F3D27A]/25 max-h-[85vh] flex flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#FFF7D6]">
                  Family Members ({members.length || myFamily.memberCount})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowManageMembersModal(false)}
                  className="p-1.5 rounded-full hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {isLeaderOfMyFamily && (
                <div className="grid grid-cols-2 gap-1.5 p-2 bg-[#120C1F]">
                  <button
                    type="button"
                    onClick={() => setManageTab('members')}
                    className={`min-h-[40px] rounded-xl text-xs font-extrabold transition ${
                      manageTab === 'members'
                        ? 'bg-gradient-to-r from-[#FFE14D] to-[#F5B915] text-[#221706]'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    Members ({members.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManageTab('requests')}
                    className={`min-h-[40px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                      manageTab === 'requests'
                        ? 'bg-gradient-to-r from-[#FFE14D] to-[#F5B915] text-[#221706]'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    <span>Requests</span>
                    {pendingAppsForLeader.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                        {pendingAppsForLeader.length}
                      </span>
                    )}
                  </button>
                </div>
              )}

              <div className="overflow-y-auto divide-y divide-white/[0.06] flex-1">
                {manageTab === 'members' ? (
                  members.map((m) => (
                    <div
                      key={m.uid}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03]"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectUid(m.uid)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <UserAvatar
                          name={profileMap[m.uid]?.displayName || m.displayName}
                          avatarUrl={profileMap[m.uid]?.avatarUrl || m.avatarUrl}
                          vipTier={profileMap[m.uid]?.vipTier ?? m.vipTier}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-sm font-bold truncate ${getSvipNameClass(
                                profileMap[m.uid]?.vipTier ?? m.vipTier,
                                'text-white'
                              )}`}
                            >
                              {profileMap[m.uid]?.displayName || m.displayName}
                            </span>
                            {m.role === 'leader' ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-[#FFE066] text-[10px] font-extrabold inline-flex items-center gap-0.5">
                                <Crown className="w-2.5 h-2.5" />
                                Owner
                              </span>
                            ) : m.role === 'co_leader' ? (
                              <span className="px-1.5 py-0.5 rounded bg-purple-400/20 text-purple-200 text-[10px] font-extrabold inline-flex items-center gap-0.5">
                                <Shield className="w-2.5 h-2.5" />
                                Admin
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-white/55 font-mono">
                            ID: {formatDisplayId(m.yariId)} · Lv.
                            {profileMap[m.uid]?.level ?? m.level}
                          </p>
                        </div>
                      </button>

                      {isLeaderOfMyFamily && m.uid !== profile.uid && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveMember(m)}
                          className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/15 transition"
                          title="Remove member"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                ) : pendingAppsForLeader.length === 0 ? (
                  <div className="py-12 px-5 text-center space-y-1">
                    <p className="text-sm font-bold text-white/85">No Pending Requests</p>
                    <p className="text-xs text-white/55">
                      New applicants wishing to join {myFamily.name} will appear here.
                    </p>
                  </div>
                ) : (
                  pendingAppsForLeader.map((app) => (
                    <div
                      key={app.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectUid(app.applicantUid)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <UserAvatar
                          name={app.applicantName}
                          avatarUrl={app.applicantAvatar}
                          vipTier={app.applicantVipTier}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">
                            {app.applicantName}
                          </p>
                          <p className="text-[11px] text-white/60 font-mono">
                            ID: {formatDisplayId(app.applicantYariId)} · Lv.
                            {app.applicantLevel}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyAppId === app.id}
                          onClick={() => void handleReviewApp(app, false)}
                          className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition disabled:opacity-50"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={busyAppId === app.id}
                          onClick={() => void handleReviewApp(app, true)}
                          className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#FFE14D] to-[#F5B915] text-[#221706] text-xs font-extrabold transition disabled:opacity-50"
                        >
                          {busyAppId === app.id ? '...' : 'Approve'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Confirm Leave / Disband Modal */}
        {confirmAction && (
          <div
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => !submittingLeaveOrDisband && setConfirmAction(null)}
          >
            <div
              className="w-full max-w-xs bg-[#1E1433] border border-[#F3D27A]/30 rounded-3xl p-6 text-center space-y-4 shadow-2xl text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-extrabold">
                {confirmAction === 'disband' ? 'Disband Family?' : 'Leave Family?'}
              </h3>
              <p className="text-xs text-white/75 leading-relaxed">
                {confirmAction === 'disband'
                  ? `Are you sure you want to permanently disband "${myFamily.name}"?`
                  : `Are you sure you want to leave "${myFamily.name}"?`}
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submittingLeaveOrDisband}
                  onClick={() => setConfirmAction(null)}
                  className="min-h-[42px] rounded-full bg-white/10 text-white text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingLeaveOrDisband}
                  onClick={() => void handleConfirmLeaveOrDisband()}
                  className="min-h-[42px] rounded-full bg-rose-500 text-white text-sm font-bold flex items-center justify-center"
                >
                  {submittingLeaveOrDisband ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    'Confirm'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit Family Settings Modal (Leader) */}
        {showEditModal && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowEditModal(false)}
          >
            <div
              className="w-full max-w-md bg-white rounded-3xl p-5 space-y-4 text-[#1F1812] max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold">Edit Family</h3>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="p-1.5 rounded-full hover:bg-black/5"
                >
                  <X className="w-5 h-5 text-[#7A6A55]" />
                </button>
              </div>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => editFileInputRef.current?.click()}
                  className="relative"
                >
                  <HexCover src={editCoverUrl} name={editName} size={82} />
                  <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#2B2010] text-[#FDE047] flex items-center justify-center border-2 border-white">
                    <Camera className="w-3.5 h-3.5" />
                  </span>
                </button>
                <input
                  ref={editFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleCoverUpload(e.target.files?.[0], 'edit');
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#6B5D4D]">Family Name</label>
                <input
                  type="text"
                  maxLength={15}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-[#FAF7F0] border border-[#E9DFC9] rounded-xl px-3.5 py-2.5 text-sm font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#6B5D4D]">Announcement</label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={editAnnouncement}
                  onChange={(e) => setEditAnnouncement(e.target.value)}
                  className="w-full bg-[#FAF7F0] border border-[#E9DFC9] rounded-xl px-3.5 py-2.5 text-sm resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#6B5D4D]">Join Mode</label>
                  <select
                    value={editJoinMode}
                    onChange={(e) => setEditJoinMode(e.target.value as FamilyJoinMode)}
                    className="w-full bg-[#FAF7F0] border border-[#E9DFC9] rounded-xl px-3 py-2.5 text-xs font-bold"
                  >
                    <option value="free">Join Freely</option>
                    <option value="review">Owner/Admin Review</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#6B5D4D]">Min Level</label>
                  <select
                    value={editMinLevel}
                    onChange={(e) => setEditMinLevel(Number(e.target.value))}
                    className="w-full bg-[#FAF7F0] border border-[#E9DFC9] rounded-xl px-3 py-2.5 text-xs font-bold"
                  >
                    {JOIN_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        LV{lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveEdit()}
                className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#FFE14D] to-[#F5B915] text-[#221706] font-extrabold text-sm shadow-sm flex items-center justify-center"
              >
                {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
              </button>
            </div>
          </div>
        )}

        {inspectUid && (
          <UserProfileModal
            targetUid={inspectUid}
            viewer={profile}
            onClose={() => setInspectUid(null)}
            onStartDm={onStartDm}
          />
        )}

        {renderToast()}
      </div>
    );
  }

  // ===========================================================================
  // VIEW 5: FAMILY DIRECTORY SCREEN
  // ===========================================================================
  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1F1812] pb-32 lg:rounded-3xl lg:overflow-hidden lg:border lg:border-amber-200/40 lg:shadow-2xl relative">
      <div className="sticky top-0 z-20 bg-gradient-to-b from-[#F5DA92] via-[#FAE7B4] to-[#FAF7F0] px-4 pt-4 pb-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#2B2010] hover:bg-black/5 transition"
            aria-label="Back"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <h1 className="text-[18px] font-extrabold text-[#2B2010] tracking-tight">
            Family
          </h1>

          <button
            type="button"
            onClick={() => setView('honor')}
            className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FFE066] to-[#E5A00D] text-[#3B2305] flex items-center justify-center shadow-[0_3px_10px_rgba(229,160,13,0.38)] hover:brightness-105 transition"
            aria-label="Family Honor"
            title="Family Honor"
          >
            <Trophy className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-3 max-w-2xl mx-auto relative">
          <Search className="w-4 h-4 text-[#9B8B76] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search family name or ID..."
            className="w-full h-10 pl-10 pr-4 rounded-full bg-white/90 border border-[#EBDAB2] text-sm text-[#1F1812] placeholder:text-[#A49583] focus:outline-none focus:border-[#E5B64C] shadow-xs"
          />
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-2 space-y-2.5">
        {loadingFamilies ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-[#8B7D6B]">
            <Loader2 className="w-6 h-6 animate-spin text-[#D97706]" />
            <span className="text-xs font-medium">Loading families...</span>
          </div>
        ) : filteredFamilies.length === 0 ? (
          <div className="py-14 px-6 bg-white rounded-3xl border border-[#EFE6D5] text-center space-y-3 shadow-xs">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFF6D6] text-[#C27803] flex items-center justify-center">
              <Sparkles className="w-7 h-7" />
            </div>
            <h2 className="text-base font-extrabold text-[#2B2010]">
              {searchQuery ? 'No matching families found' : 'Be the First to Create a Family'}
            </h2>
            <p className="text-xs text-[#8B7D6B] max-w-xs mx-auto leading-relaxed">
              Gather your voice room friends, set your family crest, and rise to the top of
              the Family Honor ranking!
            </p>
          </div>
        ) : (
          filteredFamilies.map((fam) => {
            const isMember = profile.familyId === fam.id;
            const isPending = pendingAppFamilyIds.has(fam.id);
            const isJoining = joiningFamilyId === fam.id;

            return (
              <div
                key={fam.id}
                onClick={() => {
                  if (isMember) setView('my_family');
                }}
                className={`bg-white rounded-2xl p-3.5 border border-[#EFE6D5] shadow-[0_2px_10px_rgba(31,24,18,0.04)] flex items-center gap-3.5 transition ${
                  isMember ? 'cursor-pointer hover:border-[#E5B64C]' : ''
                }`}
              >
                <HexCover src={fam.coverUrl} name={fam.name} size={62} />

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-[15px] font-extrabold text-[#1F1812] truncate">
                      {fam.name}
                    </h3>
                    <span className="text-sm shrink-0" title={fam.country}>
                      {getCountryFlag(fam.country)}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#9A5B06] shrink-0">
                      Lv.{fam.level}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#8B7D6B]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#5C4E3D]">
                      <Users className="w-3.5 h-3.5 text-[#D97706]" />
                      {fam.memberCount}
                    </span>
                    <span className="text-[#C7B9A5]">·</span>
                    <span className="font-semibold">LV{fam.minJoinLevel}+</span>
                    {fam.joinMode === 'review' && (
                      <>
                        <span className="text-[#C7B9A5]">·</span>
                        <span>Review</span>
                      </>
                    )}
                  </div>

                  <p className="text-xs text-[#8D7F6E] truncate">
                    {fam.announcement || 'Welcome to our family!'}
                  </p>
                </div>

                <div className="shrink-0">
                  {isMember ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setView('my_family');
                      }}
                      className="px-4 py-1.5 rounded-full bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] text-xs font-extrabold"
                    >
                      Joined
                    </button>
                  ) : isPending ? (
                    <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#F5EFE2] text-[#8B7D6B] text-xs font-bold">
                      Pending
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isJoining}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSubscribeTarget(fam);
                      }}
                      className="min-w-[66px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FFE14D] to-[#FFC629] hover:brightness-105 active:scale-95 text-[#221706] text-xs font-extrabold shadow-[0_3px_10px_rgba(255,198,41,0.35)] transition disabled:opacity-60"
                    >
                      {isJoining ? '...' : 'Join'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Floating Bottom CTA */}
      <div className="fixed bottom-20 lg:bottom-8 inset-x-0 z-30 flex justify-center px-4 pointer-events-none">
        <button
          type="button"
          onClick={() => {
            if (myFamily) {
              setView('my_family');
            } else {
              setView('create');
            }
          }}
          className="pointer-events-auto min-h-[50px] px-7 rounded-full bg-gradient-to-r from-[#FFE45E] via-[#FFD233] to-[#F5B716] hover:brightness-105 active:scale-[0.98] text-[#221706] font-extrabold text-[15px] shadow-[0_10px_28px_rgba(245,183,22,0.45)] border border-[#FFF3B0] flex items-center gap-2.5 transition"
        >
          <span
            className="w-7 h-7 flex items-center justify-center bg-[#2B2010] text-[#FFE14D]"
            style={{ clipPath: HEX_CLIP }}
          >
            <Crown className="w-3.5 h-3.5" />
          </span>
          <span>{myFamily ? 'Open My Family' : 'Create My Family'}</span>
        </button>
      </div>

      {/* Subscribe Confirmation Dialog */}
      {subscribeTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-5"
          onClick={() => setSubscribeTarget(null)}
        >
          <div
            className="w-full max-w-[310px] bg-white rounded-3xl p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-extrabold text-[#1F1812]">Subscribe</h3>
            <p className="text-sm text-[#6E6254] leading-relaxed">
              Join our family and play together
            </p>
            <div className="flex items-center justify-center gap-2 text-xs text-[#8B7D6B] bg-[#FAF7F0] rounded-xl py-2 px-3">
              <span className="font-bold text-[#2B2010] truncate">
                {subscribeTarget.name}
              </span>
              <span>·</span>
              <span className="font-semibold text-[#B45309]">
                LV{subscribeTarget.minJoinLevel}+
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSubscribeTarget(null)}
                className="min-h-[42px] rounded-full bg-[#F3F0EA] hover:bg-[#E7E2D8] text-[#6E6254] text-sm font-bold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSubscribe()}
                className="min-h-[42px] rounded-full bg-gradient-to-r from-[#FFE14D] to-[#FFC629] hover:brightness-105 text-[#221706] text-sm font-extrabold shadow-sm transition"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {renderToast()}
    </div>
  );
}
