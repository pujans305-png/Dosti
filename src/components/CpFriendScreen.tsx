import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  Coins,
  Heart,
  HeartOff,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import {
  CP_LEVEL_THRESHOLDS,
  CP_RING_GALLERY,
  getCpLevelsCatalog,
  getCpNextLevelThreshold,
  getCpRingById,
  type CpLevelSpec,
  type CpPrivilegeItem,
  type CpRingItem,
} from '../lib/cpCatalog';
import {
  acceptCpOrFriendInvite,
  endOrCancelCpBond,
  equipCpBondRing,
  giftCpRingToBond,
  searchUsersByIdNumber,
  sendCpOrFriendInvite,
} from '../lib/firestoreService';
import type { CpBond, CpBondType, PublicProfile, UserPrivate } from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { CpCrestEmblem, CpPrivilegeVisual, CpRingArtwork } from './CpArtwork';
import cpArchBg from '../assets/images/cp_romantic_archway_1797344048429.jpg';
import friendArchBg from '../assets/images/friend_sky_archway_1797344049008.jpg';

interface CpFriendScreenProps {
  profile: PublicProfile;
  userPrivate: UserPrivate;
  initialMode?: CpBondType;
  onBack: () => void;
  onOpenWallet: () => void;
}

type MainPanelTab = 'privileges' | 'rings';

function formatCompactNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString();
}

export function CpFriendScreen({
  profile,
  userPrivate,
  initialMode = 'cp',
  onBack,
  onOpenWallet,
}: CpFriendScreenProps) {
  const [mode, setMode] = useState<CpBondType>(initialMode);
  const [panelTab, setPanelTab] = useState<MainPanelTab>('privileges');
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [bonds, setBonds] = useState<CpBond[]>([]);
  const [selectedFriendBondId, setSelectedFriendBondId] = useState<string>('');

  // Invite overlay (exact video 0:07 - 0:14)
  const [inviteOpen, setInviteOpen] = useState(false);
  const [proposalRingId, setProposalRingId] = useState<string>('ring_promise_silver');
  const [searchQuery, setSearchQuery] = useState('');
  const [recommendedUsers, setRecommendedUsers] = useState<PublicProfile[]>([]);
  const [remoteMatches, setRemoteMatches] = useState<PublicProfile[]>([]);
  const [searching, setSearching] = useState(false);

  // Modals & busy states
  const [rulesOpen, setRulesOpen] = useState(false);
  const [previewPriv, setPreviewPriv] = useState<{
    item: CpPrivilegeItem;
    spec: CpLevelSpec;
  } | null>(null);
  const [confirmUnbindBond, setConfirmUnbindBond] = useState<CpBond | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  };

  // Subscribe to all CP & Friend bonds involving the current user
  useEffect(() => {
    const q = query(
      collection(db, 'cp_bonds'),
      where('members', 'array-contains', profile.uid),
      limit(40)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CpBond)
          .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
        setBonds(list);
      },
      () => undefined
    );
  }, [profile.uid]);

  // Load recommended registered users for the Invite screen
  useEffect(() => {
    if (!inviteOpen) return;
    const q = query(
      collection(db, 'public_profiles'),
      where('isBanned', '==', false),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PublicProfile)
          .filter((u) => u.uid !== profile.uid)
          .sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || b.level - a.level);
        setRecommendedUsers(list);
      },
      () => undefined
    );
  }, [inviteOpen, profile.uid]);

  // Live remote search by exact DOSTI ID when typing in "Enter ID to search"
  useEffect(() => {
    if (!inviteOpen) return;
    const raw = searchQuery.trim();
    const digits = raw.replace(/[^0-9]/g, '');
    if (!digits) {
      setRemoteMatches([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await searchUsersByIdNumber(raw);
        if (!cancelled) {
          setRemoteMatches(found.filter((u) => u.uid !== profile.uid));
        }
      } catch {
        if (!cancelled) setRemoteMatches([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inviteOpen, searchQuery, profile.uid]);

  const levelsCatalog = useMemo(() => getCpLevelsCatalog(mode), [mode]);
  const activeLevelSpec = useMemo(
    () => levelsCatalog.find((l) => l.level === selectedLevel) || levelsCatalog[0],
    [levelsCatalog, selectedLevel]
  );

  // Filter bonds for the current mode ('cp' or 'friend')
  const modeBonds = useMemo(
    () => bonds.filter((b) => b.bondType === mode && b.status !== 'ended'),
    [bonds, mode]
  );

  const activeBonds = useMemo(
    () => modeBonds.filter((b) => b.status === 'active'),
    [modeBonds]
  );
  const incomingInvites = useMemo(
    () => modeBonds.filter((b) => b.status === 'pending' && b.recipientUid === profile.uid),
    [modeBonds, profile.uid]
  );
  const outgoingInvites = useMemo(
    () => modeBonds.filter((b) => b.status === 'pending' && b.requesterUid === profile.uid),
    [modeBonds, profile.uid]
  );

  const primaryBond: CpBond | null = useMemo(() => {
    if (mode === 'cp') return activeBonds[0] || null;
    if (selectedFriendBondId) {
      const picked = activeBonds.find((b) => b.id === selectedFriendBondId);
      if (picked) return picked;
    }
    return activeBonds[0] || null;
  }, [mode, activeBonds, selectedFriendBondId]);

  const primaryPartner = useMemo(() => {
    if (!primaryBond) return null;
    const isReq = primaryBond.requesterUid === profile.uid;
    return {
      uid: isReq ? primaryBond.recipientUid : primaryBond.requesterUid,
      name: isReq ? primaryBond.recipientName : primaryBond.requesterName,
      avatar: isReq ? primaryBond.recipientAvatar : primaryBond.requesterAvatar,
      yariId: isReq ? primaryBond.recipientYariId : primaryBond.requesterYariId,
    };
  }, [primaryBond, profile.uid]);

  const currentBondLevel = primaryBond?.level || 0;
  const currentBondExp = primaryBond?.intimacyExp || 0;
  const nextExpTarget = primaryBond ? getCpNextLevelThreshold(primaryBond.level) : null;
  const prevExpFloor = primaryBond
    ? CP_LEVEL_THRESHOLDS[Math.max(0, primaryBond.level - 1)] ?? 0
    : 0;
  const expProgressPct =
    primaryBond && nextExpTarget
      ? Math.min(
          100,
          Math.max(
            4,
            Math.round(
              ((currentBondExp - prevExpFloor) / Math.max(1, nextExpTarget - prevExpFloor)) * 100
            )
          )
        )
      : primaryBond
        ? 100
        : 0;

  const activeRingSpec = useMemo(
    () => getCpRingById(primaryBond?.ringId || '') || CP_RING_GALLERY[0],
    [primaryBond?.ringId]
  );

  // Merge remote ID matches + recommended users for Invite list
  const inviteCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digits = q.replace(/[^0-9]/g, '');
    const map = new Map<string, PublicProfile>();
    for (const u of remoteMatches) map.set(u.uid, u);
    for (const u of recommendedUsers) {
      if (!map.has(u.uid)) map.set(u.uid, u);
    }
    const all = Array.from(map.values());
    if (!q) return all;
    return all.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        formatDisplayId(u.yariId).toLowerCase().includes(q) ||
        (digits.length > 0 && formatDisplayId(u.yariId).includes(digits))
    );
  }, [remoteMatches, recommendedUsers, searchQuery]);

  const handleSendInvite = async (target: PublicProfile) => {
    if (busyId) return;
    setBusyId(target.uid);
    try {
      await sendCpOrFriendInvite({
        sender: profile,
        target,
        bondType: mode,
        ringId: proposalRingId,
      });
      flash(
        'ok',
        `${mode === 'cp' ? 'CP' : 'Friend'} invitation sent to ${target.displayName} (ID: ${formatDisplayId(target.yariId)})!`
      );
      setInviteOpen(false);
      setSearchQuery('');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to send invitation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAcceptInvite = async (bond: CpBond) => {
    if (busyId) return;
    setBusyId(bond.id);
    try {
      await acceptCpOrFriendInvite({ bond, accepter: profile });
      flash(
        'ok',
        `Congratulations! You and ${bond.requesterName} are now ${bond.bondType === 'cp' ? 'CP Partners' : 'Best Friends'} (Lv.1)!`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEndOrCancel = async (bond: CpBond) => {
    if (busyId) return;
    setBusyId(bond.id);
    try {
      await endOrCancelCpBond({ bond, actorUid: profile.uid });
      setConfirmUnbindBond(null);
      flash(
        'ok',
        bond.status === 'pending'
          ? 'Invitation removed.'
          : `${bond.bondType === 'cp' ? 'CP' : 'Friend'} bond has been unbound.`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to update bond.');
    } finally {
      setBusyId(null);
    }
  };

  const handleGiftRing = async (ring: CpRingItem) => {
    if (!primaryBond) {
      setProposalRingId(ring.id);
      setInviteOpen(true);
      flash('ok', `Select a partner to propose with ${ring.name}!`);
      return;
    }
    if (busyId) return;
    setBusyId(ring.id);
    try {
      const res = await giftCpRingToBond({
        bond: primaryBond,
        sender: profile,
        ringId: ring.id,
      });
      setSelectedLevel(res.newLevel);
      flash(
        'ok',
        `Gifted ${ring.name}! +${ring.intimacyBoost.toLocaleString()} EXP · Now Lv.${res.newLevel}!`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to gift Ring.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEquipRing = async (ring: CpRingItem) => {
    if (!primaryBond || busyId) return;
    setBusyId(`equip-${ring.id}`);
    try {
      await equipCpBondRing(primaryBond.id, ring.id);
      flash('ok', `${ring.name} is now displayed on your ${mode === 'cp' ? 'CP' : 'Friend'} bond!`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to equip ring.');
    } finally {
      setBusyId(null);
    }
  };

  const isCp = mode === 'cp';
  const heroBgImage = isCp ? cpArchBg : friendArchBg;

  return (
    <div
      className={`min-h-screen pb-20 lg:pb-10 lg:rounded-3xl lg:overflow-hidden relative transition-colors duration-300 ${
        isCp
          ? 'bg-gradient-to-b from-[#F4A6D7] via-[#F7B5E2] to-[#FBCFE8]'
          : 'bg-gradient-to-b from-[#93C5FD] via-[#C4B5FD] to-[#E9D5FF]'
      }`}
    >
      {/* ==================== TOP ROMANTIC / CELESTIAL ARCHWAY HERO STAGE ==================== */}
      <div className="relative overflow-hidden">
        {/* Generated Angel Archway / Celestial Castle Backdrop */}
        <img
          src={heroBgImage}
          alt={isCp ? 'CP Romantic Archway' : 'Friendship Sky Sanctuary'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className={`absolute inset-0 ${
            isCp
              ? 'bg-gradient-to-b from-[#E879B9]/40 via-[#F4A6D7]/25 to-[#F7B5E2]'
              : 'bg-gradient-to-b from-[#3B82F6]/35 via-[#A78BFA]/25 to-[#C4B5FD]'
          }`}
        />

        {/* Top Bar: Back | CP / Friend Tabs | Rules */}
        <header className="relative z-20 h-[56px] px-2 sm:px-5 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white drop-shadow hover:scale-105 active:scale-95 transition"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.4]" />
          </button>

          <nav className="flex items-center gap-7 sm:gap-10" aria-label="Bond Type">
            <button
              type="button"
              onClick={() => setMode('cp')}
              className={`min-h-[44px] px-1 flex flex-col items-center justify-center transition whitespace-nowrap shrink-0 ${
                isCp
                  ? 'text-white text-[18px] font-extrabold drop-shadow'
                  : 'text-white/75 text-[17px] font-semibold hover:text-white'
              }`}
            >
              <span>CP</span>
              <span
                className={`mt-0.5 h-[3px] w-5 rounded-full transition-opacity ${
                  isCp ? 'bg-white opacity-100' : 'opacity-0'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => setMode('friend')}
              className={`min-h-[44px] px-1 flex flex-col items-center justify-center transition whitespace-nowrap shrink-0 ${
                !isCp
                  ? 'text-white text-[18px] font-extrabold drop-shadow'
                  : 'text-white/75 text-[17px] font-semibold hover:text-white'
              }`}
            >
              <span>Friend</span>
              <span
                className={`mt-0.5 h-[3px] w-6 rounded-full transition-opacity ${
                  !isCp ? 'bg-white opacity-100' : 'opacity-0'
                }`}
              />
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="min-h-[34px] px-3.5 -mr-2 sm:mr-0 rounded-l-full sm:rounded-full bg-white/75 hover:bg-white text-[#C2185B] text-xs font-extrabold shadow-sm transition whitespace-nowrap shrink-0"
          >
            Rules
          </button>
        </header>

        {/* Center Couple / Best Friend Stage */}
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-8 pt-6 pb-8 sm:pt-8 sm:pb-10">
          <div className="flex items-center justify-between sm:justify-around gap-3 sm:gap-6">
            {/* Left Slot: Current User */}
            <div className="flex flex-col items-center gap-2 w-24 sm:w-32 shrink-0">
              <div className="p-[3px] rounded-full bg-white/90 shadow-[0_8px_22px_rgba(190,24,93,0.28)]">
                <UserAvatar
                  name={profile.displayName}
                  avatarUrl={profile.avatarUrl}
                  avatarFrame={profile.avatarFrame}
                  vipTier={profile.vipTier}
                  size="lg"
                />
              </div>
              <span className="max-w-[96px] sm:max-w-[128px] truncate px-3 py-0.5 rounded-full bg-gradient-to-r from-[#F472B6]/85 to-[#EC4899]/85 text-white text-xs font-bold shadow-sm">
                {profile.displayName}
              </span>
            </div>

            {/* Center Luminous Heart / Active Bond Level Emblem */}
            <div className="flex-1 flex flex-col items-center justify-center text-center min-w-0">
              {primaryBond ? (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="relative flex items-center justify-center">
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/35 backdrop-blur-sm flex items-center justify-center shadow-[0_0_32px_rgba(255,255,255,0.75)]">
                      <CpCrestEmblem
                        level={primaryBond.level}
                        primaryHex={
                          levelsCatalog[Math.min(14, Math.max(0, primaryBond.level - 1))].primaryHex
                        }
                        secondaryHex={
                          levelsCatalog[Math.min(14, Math.max(0, primaryBond.level - 1))]
                            .secondaryHex
                        }
                        gemHex={
                          levelsCatalog[Math.min(14, Math.max(0, primaryBond.level - 1))].gemHex
                        }
                        wingHex={
                          levelsCatalog[Math.min(14, Math.max(0, primaryBond.level - 1))].wingHex
                        }
                        className="w-20 h-20 sm:w-24 sm:h-24 drop-shadow-lg"
                      />
                    </div>
                  </div>
                  <div className="w-32 sm:w-44 space-y-1">
                    <div className="h-2 rounded-full bg-white/45 overflow-hidden shadow-inner">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FB7185] via-[#EC4899] to-[#FACC15] transition-all duration-300"
                        style={{ width: `${expProgressPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-extrabold text-white drop-shadow font-mono tabular-nums">
                      {formatCompactNum(currentBondExp)}
                      {nextExpTarget ? ` / ${formatCompactNum(nextExpTarget)} EXP` : ' MAX'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="relative flex items-center justify-center py-2">
                  {/* Soft luminous rose heart matching the video's angel heart center */}
                  <div
                    className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full blur-2xl opacity-75 ${
                      isCp ? 'bg-[#FB7185]' : 'bg-[#60A5FA]'
                    }`}
                  />
                  <svg
                    viewBox="0 0 120 110"
                    fill="none"
                    className="w-24 h-22 sm:w-28 sm:h-26 absolute drop-shadow-[0_10px_28px_rgba(244,63,94,0.45)]"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id="hero-heart-glow" cx="45%" cy="38%" r="60%">
                        <stop offset="0%" stopColor="#FFF0F6" />
                        <stop offset="48%" stopColor={isCp ? '#FF7AA8' : '#818CF8'} />
                        <stop offset="100%" stopColor={isCp ? '#F43F5E' : '#4F46E5'} />
                      </radialGradient>
                    </defs>
                    <path
                      d="M60 98 C25 76 12 56 15 35 C18 19 32 10 47 14 C53 16 57 20 60 25 C63 20 67 16 73 14 C88 10 102 19 105 35 C108 56 95 76 60 98 Z"
                      fill="url(#hero-heart-glow)"
                      fillOpacity="0.92"
                    />
                  </svg>
                </div>
              )}
            </div>

            {/* Right Slot: Active Partner OR Pending OR "+ Invite" Circle (Exact Video Layout) */}
            <div className="flex flex-col items-center gap-2 w-24 sm:w-32 shrink-0">
              {primaryBond && primaryPartner ? (
                <>
                  <div className="relative">
                    <div className="p-[3px] rounded-full bg-white/90 shadow-[0_8px_22px_rgba(190,24,93,0.28)]">
                      <UserAvatar
                        name={primaryPartner.name}
                        avatarUrl={primaryPartner.avatar}
                        size="lg"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmUnbindBond(primaryBond)}
                      title={`Unbind ${mode === 'cp' ? 'CP' : 'Friend'}`}
                      aria-label={`Unbind ${primaryPartner.name}`}
                      className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-white/90 hover:bg-rose-50 text-rose-500 shadow flex items-center justify-center transition"
                    >
                      <HeartOff className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="max-w-[96px] sm:max-w-[128px] truncate px-3 py-0.5 rounded-full bg-gradient-to-r from-[#EC4899]/85 to-[#A855F7]/85 text-white text-xs font-bold shadow-sm">
                    {primaryPartner.name}
                  </span>
                </>
              ) : outgoingInvites.length > 0 ? (
                <>
                  <div className="relative">
                    <div className="p-[3px] rounded-full bg-white/80 opacity-90 shadow-md">
                      <UserAvatar
                        name={outgoingInvites[0].recipientName}
                        avatarUrl={outgoingInvites[0].recipientAvatar}
                        size="lg"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busyId === outgoingInvites[0].id}
                      onClick={() => void handleEndOrCancel(outgoingInvites[0])}
                      aria-label="Cancel pending invite"
                      className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-white text-rose-600 shadow flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="max-w-[96px] truncate px-3 py-0.5 rounded-full bg-white/75 text-[#BE185D] text-[11px] font-extrabold shadow-sm">
                    Pending...
                  </span>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setInviteOpen(true)}
                    aria-label={isCp ? 'Invite CP Partner' : 'Invite Best Friend'}
                    className={`w-[64px] h-[64px] rounded-full border-2 border-white/85 flex items-center justify-center text-white shadow-[0_8px_24px_rgba(236,72,153,0.35)] hover:scale-105 active:scale-95 transition ${
                      isCp
                        ? 'bg-gradient-to-br from-[#F9A8D4]/90 to-[#F472B6]/90'
                        : 'bg-gradient-to-br from-[#93C5FD]/90 to-[#818CF8]/90'
                    }`}
                  >
                    <Plus className="w-7 h-7 stroke-[2.8]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setInviteOpen(true)}
                    className="px-4 py-0.5 rounded-full bg-gradient-to-r from-[#F472B6]/85 to-[#EC4899]/85 text-white text-xs font-bold shadow-sm hover:brightness-105 transition"
                  >
                    Invite
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Multi-Friend Slot Strip (only in Friend mode when user already has Best Friends) */}
          {!isCp && activeBonds.length > 0 && (
            <div className="mt-4 flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {activeBonds.map((b) => {
                const pName = b.requesterUid === profile.uid ? b.recipientName : b.requesterName;
                const selected = primaryBond?.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedFriendBondId(b.id)}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-bold whitespace-nowrap transition ${
                      selected
                        ? 'bg-white text-[#4F46E5] shadow'
                        : 'bg-white/45 text-white hover:bg-white/65'
                    }`}
                  >
                    {pName} · Lv.{b.level}
                  </button>
                );
              })}
              {activeBonds.length < 5 && (
                <button
                  type="button"
                  onClick={() => setInviteOpen(true)}
                  className="min-h-[34px] px-3 rounded-full bg-white/35 hover:bg-white/55 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Friend
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ==================== MAIN CONTENT CONTAINER ==================== */}
      <div className="max-w-4xl mx-auto px-3.5 sm:px-6 -mt-2 relative z-20 space-y-4">
        {/* Inline Toast Banner */}
        {toast && (
          <div
            className={`rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold shadow-lg flex items-center justify-between gap-2 ${
              toast.type === 'ok'
                ? 'bg-white text-[#9D174D] border border-pink-200'
                : 'bg-rose-600 text-white'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="opacity-70 hover:opacity-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Incoming Pending CP / Friend Invitations */}
        {incomingInvites.length > 0 && (
          <div className="rounded-3xl bg-white/95 backdrop-blur p-3.5 shadow-[0_8px_24px_rgba(190,24,93,0.16)] border border-pink-100 space-y-2.5">
            <p className="text-xs font-extrabold text-[#BE185D] px-1">
              Incoming {isCp ? 'CP' : 'Friend'} Invitation
            </p>
            {incomingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-3 bg-[#FFF1F7] rounded-2xl p-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar
                    name={inv.requesterName}
                    avatarUrl={inv.requesterAvatar}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#1F1229] truncate">
                      {inv.requesterName}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-[#831843]">
                      ID: {formatDisplayId(inv.requesterYariId)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === inv.id}
                    onClick={() => void handleEndOrCancel(inv)}
                    className="min-h-[36px] px-3 rounded-full bg-white text-[#6B7280] text-xs font-bold border border-pink-200 hover:bg-pink-50"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={busyId === inv.id}
                    onClick={() => void handleAcceptInvite(inv)}
                    className="min-h-[36px] px-4 rounded-full bg-gradient-to-r from-[#FF8A5B] via-[#FF4D8D] to-[#EC4899] text-white text-xs font-extrabold shadow"
                  >
                    {busyId === inv.id ? '...' : 'Accept'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ==================== SEGMENTED PILL BAR: PRIVILEGES | RING GALLERY ==================== */}
        <div className="rounded-full bg-white/55 backdrop-blur-md p-1 grid grid-cols-2 gap-1 shadow-[0_6px_20px_rgba(190,24,93,0.14)]">
          <button
            type="button"
            onClick={() => setPanelTab('privileges')}
            className={`min-h-[44px] rounded-full text-sm sm:text-[15px] font-extrabold transition whitespace-nowrap ${
              panelTab === 'privileges'
                ? 'bg-gradient-to-r from-[#FFA05C] via-[#FF5E8E] to-[#EC4899] text-white shadow-[0_6px_16px_rgba(236,72,153,0.38)]'
                : 'text-[#C2185B] hover:text-[#9D174D]'
            }`}
          >
            Privileges
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('rings')}
            className={`min-h-[44px] rounded-full text-sm sm:text-[15px] font-extrabold transition whitespace-nowrap ${
              panelTab === 'rings'
                ? 'bg-gradient-to-r from-[#FFA05C] via-[#FF5E8E] to-[#EC4899] text-white shadow-[0_6px_16px_rgba(236,72,153,0.38)]'
                : 'text-[#C2185B] hover:text-[#9D174D]'
            }`}
          >
            Ring Gallery
          </button>
        </div>

        {/* ==================== TAB 1: PRIVILEGES (LV.1 -> LV.15) ==================== */}
        {panelTab === 'privileges' && (
          <section className="rounded-[28px] bg-white shadow-[0_14px_38px_rgba(190,24,93,0.14)] p-4 sm:p-5 space-y-4">
            {/* Horizontal Scrollable Lv.1 to Lv.15 Crest Selector (Exact Video Layout) */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 overflow-x-auto pb-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {levelsCatalog.map((lvlSpec) => {
                const isSelected = selectedLevel === lvlSpec.level;
                const isUnlocked = currentBondLevel >= lvlSpec.level;
                return (
                  <button
                    key={lvlSpec.level}
                    type="button"
                    onClick={() => setSelectedLevel(lvlSpec.level)}
                    className={`min-w-[56px] sm:min-w-[64px] py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 shrink-0 transition ${
                      isSelected
                        ? 'bg-[#FFF0F7] ring-1 ring-[#F472B6]/45 scale-[1.03]'
                        : 'hover:bg-[#FDF2F8]'
                    }`}
                  >
                    <CpCrestEmblem
                      level={lvlSpec.level}
                      primaryHex={lvlSpec.primaryHex}
                      secondaryHex={lvlSpec.secondaryHex}
                      gemHex={lvlSpec.gemHex}
                      wingHex={lvlSpec.wingHex}
                      grayscale={!isSelected && !isUnlocked}
                      showLevelText={false}
                      variant="mini"
                      className="w-10 h-9 sm:w-11 sm:h-10"
                    />
                    <span
                      className={`text-xs font-mono tabular-nums whitespace-nowrap ${
                        isSelected
                          ? 'text-[#E11D74] font-extrabold'
                          : isUnlocked
                            ? 'text-[#9D174D] font-bold'
                            : 'text-[#6B7280] font-semibold'
                      }`}
                    >
                      Lv.{lvlSpec.level}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quiet Unboxed Level Summary Metadata Row */}
            <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280] px-0.5">
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                <span className="font-bold text-[#9D174D]">
                  Lv.{activeLevelSpec.level} {isCp ? activeLevelSpec.title : activeLevelSpec.friendTitle}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeLevelSpec.requiredExp === 0
                    ? 'Unlock on Bind'
                    : `${activeLevelSpec.requiredExp.toLocaleString()} EXP`}
                </span>
              </div>
              <span
                className={`font-bold shrink-0 ${
                  currentBondLevel >= activeLevelSpec.level
                    ? 'text-emerald-600'
                    : 'text-[#C2185B]'
                }`}
              >
                {currentBondLevel >= activeLevelSpec.level
                  ? 'Unlocked'
                  : `${activeLevelSpec.privileges.length} Rewards`}
              </span>
            </div>

            {/* 3-Column Sunburst Lavender-Pink Privilege Cards Grid (Exact Video Match) */}
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
              {activeLevelSpec.privileges.map((priv) => {
                const unlocked = currentBondLevel >= priv.unlockLevel;
                return (
                  <button
                    key={priv.id}
                    type="button"
                    onClick={() => setPreviewPriv({ item: priv, spec: activeLevelSpec })}
                    className={`group relative rounded-2xl overflow-hidden bg-gradient-to-b ${activeLevelSpec.cardTint} p-2.5 pt-3.5 pb-2.5 flex flex-col items-center justify-between min-h-[128px] sm:min-h-[144px] border border-[#F5B7E8]/80 shadow-sm hover:brightness-[1.03] active:scale-[0.98] transition text-center`}
                  >
                    {/* Subtle Sunburst Rays Backdrop matching video tiles */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-30"
                      style={{
                        background:
                          'repeating-conic-gradient(from 0deg at 50% 42%, rgba(255,255,255,0.65) 0deg 10deg, transparent 10deg 22deg)',
                      }}
                    />

                    {unlocked && (
                      <span
                        title="Unlocked"
                        className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}

                    {/* Center Artwork */}
                    <div className="relative z-10 flex-1 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <CpPrivilegeVisual category={priv.category} spec={activeLevelSpec} />
                    </div>

                    {/* Label */}
                    <p className="relative z-10 mt-1.5 text-[11px] sm:text-xs font-extrabold text-[#A21CAF] leading-tight line-clamp-2">
                      {priv.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ==================== TAB 2: RING GALLERY ==================== */}
        {panelTab === 'rings' && (
          <section className="rounded-[28px] bg-white shadow-[0_14px_38px_rgba(190,24,93,0.14)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-pink-100">
              <div>
                <h2 className="text-base font-extrabold text-[#1F1229]">
                  {isCp ? 'CP Ring Gallery' : 'Friendship Keepsakes'}
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Gift rings to boost Intimacy EXP and unlock Lv.1–Lv.15 privileges together.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenWallet}
                className="min-h-[38px] px-3.5 rounded-full bg-[#FFF1F7] border border-pink-200 text-xs font-extrabold text-[#9D174D] inline-flex items-center gap-1.5 hover:bg-pink-100 transition"
              >
                <Coins className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span className="font-mono tabular-nums">
                  {formatCompactNum(userPrivate.coinBalance)} Coins
                </span>
              </button>
            </div>

            {primaryBond && (
              <div className="rounded-2xl bg-gradient-to-r from-[#FFF0F7] via-[#FDF2F8] to-[#F5F3FF] border border-pink-200/70 p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CpRingArtwork ring={activeRingSpec} className="w-12 h-12 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-[#831843] font-semibold">
                      Active {isCp ? 'CP' : 'Friend'} Ring
                    </p>
                    <p className="text-sm font-extrabold text-[#1F1229] truncate">
                      {activeRingSpec.name}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums font-extrabold text-[#C2185B] shrink-0">
                  Lv.{primaryBond.level} · {formatCompactNum(primaryBond.intimacyExp)} EXP
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {CP_RING_GALLERY.map((ring) => {
                const isUnlocked = Boolean(primaryBond?.unlockedRings?.includes(ring.id));
                const isWearing = primaryBond?.ringId === ring.id;
                const canAfford = userPrivate.coinBalance >= ring.costCoins;

                return (
                  <div
                    key={ring.id}
                    className={`rounded-2xl p-3 flex flex-col justify-between gap-2.5 border transition ${
                      isWearing
                        ? 'bg-gradient-to-b from-[#FFF0F7] to-[#FCE7F3] border-[#EC4899]/50 shadow-sm'
                        : 'bg-[#FDF7FB] border-pink-100 hover:border-pink-300'
                    }`}
                  >
                    <div className="flex flex-col items-center text-center gap-1">
                      <div className="relative w-20 h-20 flex items-center justify-center">
                        <CpRingArtwork ring={ring} className="w-20 h-20 drop-shadow" />
                      </div>
                      <p className="text-sm font-extrabold text-[#1F1229] truncate w-full">
                        {ring.name}
                      </p>
                      <p className="text-[11px] text-[#6B7280] font-mono tabular-nums">
                        {ring.rarity} · +{formatCompactNum(ring.intimacyBoost)} EXP
                      </p>
                      <p className="text-xs font-mono tabular-nums font-extrabold text-[#BE185D]">
                        {ring.costCoins.toLocaleString()} Coins
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      {primaryBond && isUnlocked && !isWearing && (
                        <button
                          type="button"
                          disabled={busyId === `equip-${ring.id}`}
                          onClick={() => void handleEquipRing(ring)}
                          className="w-full min-h-[34px] rounded-full bg-white border border-pink-300 text-[#BE185D] text-xs font-bold hover:bg-pink-50 transition"
                        >
                          Wear Ring
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === ring.id}
                        onClick={() => void handleGiftRing(ring)}
                        className={`w-full min-h-[38px] rounded-full text-xs font-extrabold transition ${
                          !primaryBond
                            ? 'bg-gradient-to-r from-[#FF9A62] to-[#EC4899] text-white shadow-sm'
                            : canAfford
                              ? 'bg-gradient-to-r from-[#FF8A5B] via-[#FF5E8E] to-[#EC4899] text-white shadow-sm hover:brightness-105'
                              : 'bg-pink-100 text-[#9D174D]'
                        }`}
                      >
                        {busyId === ring.id
                          ? 'Gifting...'
                          : !primaryBond
                            ? 'Propose with Ring'
                            : isWearing
                              ? 'Gift Again (+EXP)'
                              : 'Gift Ring'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* ==================== CP / FRIEND INVITATION FULLSCREEN OVERLAY (VIDEO 0:07 - 0:14) ==================== */}
      <AnimatePresence>
        {inviteOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-[#F7F8FA] text-[#18181B] flex flex-col"
          >
            {/* Header */}
            <header className="h-[56px] px-2 sm:px-6 bg-white border-b border-black/[0.06] flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close invitation screen"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#18181B]"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h2 className="text-[17px] font-bold text-[#18181B]">
                {isCp ? 'CP invitation' : 'Friend invitation'}
              </h2>
              <div className="w-11" />
            </header>

            <div className="flex-1 overflow-y-auto max-w-2xl w-full mx-auto px-4 py-4 space-y-4">
              {/* Search by ID Input (Exact Video Layout) */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Enter ID to search"
                  className="w-full min-h-[46px] pl-11 pr-10 rounded-full bg-white border border-black/[0.06] text-sm text-[#18181B] placeholder:text-[#9CA3AF] shadow-xs focus:outline-none focus:border-[#FACC15]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Recommend Section */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-[15px] font-bold text-[#18181B]">Recommend</h3>
                  {searching && (
                    <span className="text-xs text-[#6B7280]">Searching ID...</span>
                  )}
                </div>

                {inviteCandidates.length === 0 ? (
                  <div className="rounded-2xl bg-white p-8 text-center space-y-2 border border-black/[0.05]">
                    <UserPlus className="w-8 h-8 text-[#D1D5DB] mx-auto" />
                    <p className="text-sm font-bold text-[#374151]">No users found</p>
                    <p className="text-xs text-[#6B7280]">
                      Type an exact DOSTI ID number (e.g. 334433) to find your partner.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {inviteCandidates.map((u) => {
                      const alreadyPending = modeBonds.some(
                        (b) => b.status === 'pending' && b.members.includes(u.uid)
                      );
                      const alreadyBound = modeBonds.some(
                        (b) => b.status === 'active' && b.members.includes(u.uid)
                      );

                      return (
                        <div
                          key={u.uid}
                          className="rounded-2xl bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <UserAvatar
                              name={u.displayName}
                              avatarUrl={u.avatarUrl}
                              avatarFrame={u.avatarFrame}
                              isOnline={u.isOnline}
                              size="md"
                            />
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-[15px] font-bold text-[#18181B] truncate">
                                {u.displayName}
                              </p>
                              <p className="text-xs font-mono tabular-nums text-[#6B7280]">
                                ID: {formatDisplayId(u.yariId)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busyId === u.uid || alreadyPending || alreadyBound}
                            onClick={() => void handleSendInvite(u)}
                            className={`min-h-[38px] px-5 rounded-full text-xs sm:text-sm font-bold shrink-0 transition ${
                              alreadyBound
                                ? 'bg-emerald-100 text-emerald-700'
                                : alreadyPending
                                  ? 'bg-gray-100 text-gray-500'
                                  : 'bg-[#FDE047] hover:bg-[#FACC15] text-[#1A1202] shadow-xs active:scale-95'
                            }`}
                          >
                            {busyId === u.uid
                              ? 'Sending...'
                              : alreadyBound
                                ? 'Bound'
                                : alreadyPending
                                  ? 'Invited'
                                  : 'Invite'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== PRIVILEGE PREVIEW MODAL ==================== */}
      <AnimatePresence>
        {previewPriv && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewPriv(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-xs rounded-3xl bg-white p-6 text-center space-y-4 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setPreviewPriv(null)}
                aria-label="Close privilege preview"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-pink-50 text-[#9D174D] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>

              <div
                className={`w-36 h-36 mx-auto rounded-3xl bg-gradient-to-b ${previewPriv.spec.cardTint} flex items-center justify-center shadow-inner relative overflow-hidden`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-35"
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.65) 0deg 10deg, transparent 10deg 22deg)',
                  }}
                />
                <div className="relative z-10 scale-125">
                  <CpPrivilegeVisual
                    category={previewPriv.item.category}
                    spec={previewPriv.spec}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-[#C2185B]">
                  Lv.{previewPriv.item.unlockLevel}{' '}
                  {isCp ? previewPriv.spec.title : previewPriv.spec.friendTitle}
                </p>
                <h3 className="text-lg font-extrabold text-[#1F1229]">
                  {previewPriv.item.label}
                </h3>
                <p className="text-xs text-[#6B7280] leading-relaxed">
                  {previewPriv.item.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPreviewPriv(null);
                  if (!primaryBond) {
                    setInviteOpen(true);
                  } else {
                    setPanelTab('rings');
                  }
                }}
                className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#FF9A62] via-[#FF5E8E] to-[#EC4899] text-white text-sm font-extrabold shadow-md flex items-center justify-center gap-1.5"
              >
                {currentBondLevel >= previewPriv.item.unlockLevel ? (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Unlocked · Gift Ring to Upgrade</span>
                  </>
                ) : !primaryBond ? (
                  <>
                    <Heart className="w-4 h-4" />
                    <span>Invite Partner to Unlock</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Gift Ring to Reach Lv.{previewPriv.item.unlockLevel}</span>
                  </>
                )}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== RULES MODAL ==================== */}
      <AnimatePresence>
        {rulesOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setRulesOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-2xl text-[#1F1229]"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-[#9D174D]">CP &amp; Friend Rules</h3>
                <button
                  type="button"
                  onClick={() => setRulesOpen(false)}
                  aria-label="Close rules"
                  className="w-9 h-9 rounded-full bg-pink-50 text-[#9D174D] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs text-[#4B5563] leading-relaxed">
                <p>
                  <strong className="text-[#1F1229]">1. Invite &amp; Bind:</strong> Tap{' '}
                  <strong>+ Invite</strong> and search any user by their DOSTI ID number. Once they
                  accept, you unlock Lv.1 CP or Best Friend status immediately.
                </p>
                <p>
                  <strong className="text-[#1F1229]">2. Level Up (Lv.1 to Lv.15):</strong> Gift
                  luxury rings from the <strong>Ring Gallery</strong> to earn Intimacy EXP together
                  and unlock higher-tier Icons, Badges, Frames, Seat Effects, Vehicles, Chat
                  Bubbles, Room Cards, and Mic Effects.
                </p>
                <p>
                  <strong className="text-[#1F1229]">3. CP vs. Friend Slots:</strong> You can bind
                  1 exclusive CP partner and up to 5 Best Friends at the same time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#FF9A62] to-[#EC4899] text-white text-sm font-extrabold"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== CONFIRM UNBIND MODAL ==================== */}
      <AnimatePresence>
        {confirmUnbindBond && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmUnbindBond(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-3xl bg-white p-6 space-y-4 text-center shadow-2xl"
            >
              <HeartOff className="w-10 h-10 text-rose-500 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-[#1F1229]">
                  Unbind {confirmUnbindBond.bondType === 'cp' ? 'CP Partner' : 'Best Friend'}?
                </h3>
                <p className="text-xs text-[#6B7280]">
                  This ends your current bond so you can invite a new partner.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmUnbindBond(null)}
                  className="flex-1 min-h-[40px] rounded-full bg-gray-100 text-[#374151] text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyId === confirmUnbindBond.id}
                  onClick={() => void handleEndOrCancel(confirmUnbindBond)}
                  className="flex-1 min-h-[40px] rounded-full bg-rose-500 text-white text-xs font-extrabold"
                >
                  {busyId === confirmUnbindBond.id ? 'Unbinding...' : 'Unbind'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
