import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { updateUserWornMedals } from '../lib/firestoreService';
import {
  buildAdminMedalToken,
  evaluateAllMedals,
  getDefaultWornMedalIds,
  MEDAL_CATALOG,
  parseAdminMedalToken,
  readLocalGameMedalStats,
  type EvaluatedMedal,
  type MedalCategory,
} from '../lib/medalCatalog';
import type { CpBond, FriendRequest, PublicProfile } from '../types/yari';
import {
  buildPrivateRoleMedalDisplay,
  CatalogMedalBadgeSvg,
  ProfileMedalBadgeSvg,
} from './ProfileShowcaseArt';

interface MedalScreenProps {
  profile: PublicProfile;
  onBack: () => void;
}

function StarRow({ count, size = 13 }: { count: number; size?: number }) {
  return (
    <div className="flex items-center justify-center gap-0.5">
      {Array.from({ length: count }).map((_, idx) => (
        <Star
          key={idx}
          style={{ width: size, height: size }}
          className="fill-[#FACC15] text-[#FACC15] drop-shadow-[0_1px_4px_rgba(250,204,21,0.45)]"
        />
      ))}
    </div>
  );
}

export function MedalScreen({ profile, onBack }: MedalScreenProps) {
  const [activeCategory, setActiveCategory] = useState<MedalCategory>('achievement');
  const [selectedMedalId, setSelectedMedalId] = useState<string | null>(null);
  const [previewLevel, setPreviewLevel] = useState<number>(1);
  const [showWearSheet, setShowWearSheet] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [savingWorn, setSavingWorn] = useState(false);

  const [activeBonds, setActiveBonds] = useState<CpBond[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [friendsCount, setFriendsCount] = useState(0);
  const [localGameStats, setLocalGameStats] = useState(() =>
    readLocalGameMedalStats(profile.uid)
  );

  // Live subscriptions for bond, social, and game progress metrics
  useEffect(() => {
    const uid = profile.uid;
    if (!uid) return;

    const unsubBonds = onSnapshot(
      query(collection(db, 'cp_bonds'), where('members', 'array-contains', uid), limit(30)),
      (snap) => {
        setActiveBonds(
          snap.docs
            .map((d) => d.data() as CpBond)
            .filter((b) => b.status === 'active')
        );
      },
      () => setActiveBonds([])
    );

    const unsubFollowers = onSnapshot(
      query(collection(db, 'follows'), where('followingUid', '==', uid), limit(200)),
      (snap) => setFollowersCount(snap.size),
      () => setFollowersCount(0)
    );

    const unsubFollowing = onSnapshot(
      query(collection(db, 'follows'), where('followerUid', '==', uid), limit(200)),
      (snap) => setFollowingCount(snap.size),
      () => setFollowingCount(0)
    );

    const unsubFriends = onSnapshot(
      query(
        collection(db, 'friend_requests'),
        where('participants', 'array-contains', uid),
        limit(100)
      ),
      (snap) => {
        setFriendsCount(
          snap.docs
            .map((d) => d.data() as FriendRequest)
            .filter((f) => f.status === 'accepted').length
        );
      },
      () => setFriendsCount(0)
    );

    const refreshLocalStats = () => setLocalGameStats(readLocalGameMedalStats(uid));
    window.addEventListener('yari_game_stats_updated', refreshLocalStats);

    return () => {
      unsubBonds();
      unsubFollowers();
      unsubFollowing();
      unsubFriends();
      window.removeEventListener('yari_game_stats_updated', refreshLocalStats);
    };
  }, [profile.uid]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2400);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const evaluated = useMemo(
    () =>
      evaluateAllMedals({
        profile,
        activeBonds,
        followersCount,
        followingCount,
        friendsCount,
        localGameStats,
      }),
    [profile, activeBonds, followersCount, followingCount, friendsCount, localGameStats]
  );

  const evalMap = useMemo(() => {
    const m = new Map<string, EvaluatedMedal>();
    evaluated.forEach((ev) => m.set(ev.def.id, ev));
    return m;
  }, [evaluated]);

  const adminMedalTokens = useMemo(
    () =>
      (profile.medals || [])
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label) => buildAdminMedalToken(label)),
    [profile.medals]
  );

  const unlockedCatalog = useMemo(
    () => evaluated.filter((ev) => ev.unlocked),
    [evaluated]
  );

  const totalObtainedCount = adminMedalTokens.length + unlockedCatalog.length;

  // Optimistic local state mirrored from profile.wornMedals (0..10 slots)
  const resolvedInitialWorn = useMemo(
    () =>
      Array.isArray(profile.wornMedals)
        ? profile.wornMedals.slice(0, 10)
        : getDefaultWornMedalIds(profile, evaluated),
    [profile, evaluated]
  );
  const [wornTokens, setWornTokens] = useState<string[]>(resolvedInitialWorn);

  useEffect(() => {
    setWornTokens(resolvedInitialWorn);
  }, [resolvedInitialWorn]);

  const wornSet = useMemo(() => new Set(wornTokens), [wornTokens]);

  const filteredMedals = useMemo(
    () =>
      evaluated
        .filter((ev) => ev.def.category === activeCategory)
        .sort((a, b) => {
          if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
          return 0;
        }),
    [evaluated, activeCategory]
  );

  const selectedEvaluated = selectedMedalId ? evalMap.get(selectedMedalId) || null : null;

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  const persistWornList = async (nextList: string[], feedback: string) => {
    const prev = wornTokens;
    const clamped = nextList.slice(0, 10);
    setWornTokens(clamped);
    setSavingWorn(true);
    try {
      await updateUserWornMedals(profile.uid, clamped);
      showToast(feedback);
    } catch (err) {
      setWornTokens(prev);
      showToast(err instanceof Error ? err.message : 'Could not update worn medals.');
    } finally {
      setSavingWorn(false);
    }
  };

  const handleToggleWearToken = async (token: string) => {
    if (savingWorn) return;
    if (wornSet.has(token)) {
      const next = wornTokens.filter((t) => t !== token);
      await persistWornList(next, 'Wearing canceled');
    } else if (wornTokens.length < 10) {
      const next = [...wornTokens, token];
      await persistWornList(next, 'Wearing successful');
    } else {
      // Replace oldest worn slot (10-slot showcase cap)
      const next = [...wornTokens.slice(0, 9), token];
      await persistWornList(next, 'Replacement successful');
    }
  };

  const openDetailFor = (ev: EvaluatedMedal) => {
    setSelectedMedalId(ev.def.id);
    setPreviewLevel(ev.unlocked ? ev.currentLevel : 1);
  };

  return (
    <div className="min-h-screen bg-[#0B0617] text-white pb-24 lg:pb-12">
      {/* Global Toast */}
      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[100] px-5 py-2.5 rounded-xl bg-black/85 border border-[#FACC15]/50 text-xs font-extrabold text-white shadow-2xl backdrop-blur-md">
          {toastMsg}
        </div>
      )}

      {/* ==================== TOP HEADER ==================== */}
      <div className="sticky top-0 z-30 bg-[#100822]/95 backdrop-blur-md border-b border-white/[0.06] px-4 h-[54px] flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Me"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[17px] font-extrabold tracking-tight text-white">Medal</h1>
        <button
          type="button"
          onClick={() => setShowWearSheet(true)}
          className="text-xs font-bold text-[#FACC15] hover:text-[#FEF08A] px-2 py-1 rounded-lg hover:bg-white/[0.06] transition"
        >
          Manage
        </button>
      </div>

      {/* ==================== CURRENT MEDAL 10-SLOT SHOWCASE STAGE ==================== */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#1B1037] via-[#130B27] to-[#0B0617] px-3 sm:px-6 pt-4 pb-5 border-b border-white/[0.06]">
        {/* Subtle Cosmic Radial Aura */}
        <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full bg-[#7C3AED]/20 blur-3xl" />

        <p className="relative text-center text-[13px] font-bold text-[#EAE4F8] tracking-wide mb-3">
          Current Medal
        </p>

        {/* 10-Slot Grid (5 x 2) matching Video 00:06–00:47 */}
        <div className="relative max-w-md mx-auto grid grid-cols-5 gap-2 sm:gap-2.5">
          {Array.from({ length: 10 }).map((_, slotIdx) => {
            const token = wornTokens[slotIdx];
            if (!token) {
              return (
                <button
                  key={`slot-empty-${slotIdx}`}
                  type="button"
                  onClick={() => setShowWearSheet(true)}
                  aria-label="Equip a medal in this slot"
                  className="aspect-square rounded-2xl border border-dashed border-white/15 bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center text-white/40 hover:text-[#FACC15] transition"
                >
                  <Plus className="w-5 h-5" />
                </button>
              );
            }

            const adminLabel = parseAdminMedalToken(token);
            if (adminLabel) {
              const display = buildPrivateRoleMedalDisplay(adminLabel, slotIdx);
              return (
                <button
                  key={`slot-admin-${token}-${slotIdx}`}
                  type="button"
                  onClick={() => setShowWearSheet(true)}
                  title={`${adminLabel} · Tap to manage worn medals`}
                  className="aspect-square rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] flex items-center justify-center p-0.5 transition active:scale-95"
                >
                  <ProfileMedalBadgeSvg medal={display} size={56} />
                </button>
              );
            }

            const ev = evalMap.get(token);
            if (!ev) {
              return (
                <button
                  key={`slot-missing-${slotIdx}`}
                  type="button"
                  onClick={() => setShowWearSheet(true)}
                  className="aspect-square rounded-2xl border border-dashed border-white/15 bg-white/[0.04] flex items-center justify-center text-white/40"
                >
                  <Plus className="w-5 h-5" />
                </button>
              );
            }

            return (
              <button
                key={`slot-cat-${token}-${slotIdx}`}
                type="button"
                onClick={() => openDetailFor(ev)}
                title={`${ev.def.name} Lv.${ev.currentLevel || 1}`}
                className="aspect-square rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] flex items-center justify-center p-0.5 transition active:scale-95"
              >
                <CatalogMedalBadgeSvg
                  medal={ev.def}
                  level={ev.unlocked ? ev.currentLevel : 1}
                  unlocked={ev.unlocked}
                  size={56}
                />
              </button>
            );
          })}
        </div>

        {/* Obtained Medal(s) Bar */}
        <div className="relative mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setShowWearSheet(true)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-[#E5E0F5] transition active:scale-95"
          >
            <span>Obtained Medal(s):</span>
            <span className="font-mono font-extrabold text-white">{totalObtainedCount}</span>
            <span className="text-[#FACC15] inline-flex items-center gap-0.5 ml-1">
              Check
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      </div>

      {/* ==================== CATEGORY TABS: Achievement | Gift | Activity ==================== */}
      <div className="sticky top-[54px] z-20 bg-[#0B0617]/95 backdrop-blur-md border-b border-white/[0.06] px-4">
        <div className="max-w-md mx-auto grid grid-cols-3">
          {(
            [
              { id: 'achievement', label: 'Achievement' },
              { id: 'gift', label: 'Gift' },
              { id: 'activity', label: 'Activity' },
            ] as { id: MedalCategory; label: string }[]
          ).map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`relative py-3 text-sm font-extrabold transition ${
                  active ? 'text-[#FACC15]' : 'text-[#8F85AD] hover:text-white'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full bg-[#FACC15]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== MEDAL GRID (2 COLUMNS) ==================== */}
      <div className="max-w-md mx-auto px-3.5 pt-4 grid grid-cols-2 gap-3">
        {filteredMedals.map((ev) => {
          const isWorn = wornSet.has(ev.def.id);
          return (
            <button
              key={ev.def.id}
              type="button"
              onClick={() => openDetailFor(ev)}
              className={`relative rounded-2xl p-3.5 flex flex-col items-center text-center transition active:scale-[0.98] border ${
                ev.unlocked
                  ? 'bg-gradient-to-b from-[#1A1134] to-[#110B22] border-[#FACC15]/25 hover:border-[#FACC15]/55 shadow-[0_8px_24px_rgba(0,0,0,0.35)]'
                  : 'bg-[#120C22]/80 border-white/[0.06] hover:border-white/15'
              }`}
            >
              {isWorn && (
                <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-[#FACC15]/20 border border-[#FACC15]/45 text-[9px] font-black text-[#FACC15]">
                  Worn
                </span>
              )}

              <div className="my-1">
                <CatalogMedalBadgeSvg
                  medal={ev.def}
                  level={ev.unlocked ? ev.currentLevel : 1}
                  unlocked={ev.unlocked}
                  size={96}
                />
              </div>

              <div className="mt-1">
                <StarRow count={ev.currentStars} size={13} />
              </div>

              <p
                className={`mt-1.5 text-[13px] font-extrabold truncate w-full ${
                  ev.unlocked ? 'text-white' : 'text-[#7C7399]'
                }`}
              >
                {ev.def.name}
              </p>
            </button>
          );
        })}
      </div>

      {/* ==================== MEDAL DETAIL FULL SHEET (Video 00:11–00:25) ==================== */}
      {selectedEvaluated && (
        <div className="fixed inset-0 z-50 bg-[#0A0516] flex flex-col overflow-y-auto">
          <div className="sticky top-0 z-20 bg-[#0A0516]/90 backdrop-blur-md px-4 h-[54px] flex items-center justify-between border-b border-white/[0.06]">
            <button
              type="button"
              onClick={() => setSelectedMedalId(null)}
              aria-label="Close medal detail"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white hover:bg-white/10"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h2 className="text-[17px] font-extrabold text-white">
              {selectedEvaluated.def.name}
            </h2>
            <div className="w-9" />
          </div>

          {(() => {
            const tierIdx = Math.max(
              0,
              Math.min(selectedEvaluated.def.tiers.length - 1, previewLevel - 1)
            );
            const activeTier = selectedEvaluated.def.tiers[tierIdx];
            const tierObtained = selectedEvaluated.currentLevel >= activeTier.level;
            const progressPct = Math.min(
              100,
              Math.max(
                0,
                Math.round((selectedEvaluated.currentValue / Math.max(1, activeTier.target)) * 100)
              )
            );
            const isWorn = wornSet.has(selectedEvaluated.def.id);

            return (
              <div className="flex-1 flex flex-col justify-between max-w-md w-full mx-auto px-5 pt-6 pb-8 space-y-6">
                {/* Glowing Big Medal Centerpiece */}
                <div className="flex flex-col items-center text-center space-y-3">
                  <div className="relative py-2">
                    <div
                      className="pointer-events-none absolute inset-0 rounded-full blur-3xl opacity-45"
                      style={{ background: selectedEvaluated.def.palette.accentHex }}
                    />
                    <div className="relative">
                      <CatalogMedalBadgeSvg
                        medal={selectedEvaluated.def}
                        level={activeTier.level}
                        unlocked={tierObtained}
                        size={172}
                      />
                    </div>
                  </div>

                  <h3 className="text-xl font-black text-white">
                    {selectedEvaluated.def.name}
                  </h3>
                  <StarRow count={activeTier.stars} size={16} />

                  <p className="text-xs font-semibold text-[#DCD6EE] max-w-xs leading-relaxed">
                    {activeTier.requirementText}
                  </p>

                  {/* Progress Bar */}
                  <div className="w-full pt-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs font-mono font-bold">
                      <span className="text-white">
                        {selectedEvaluated.currentValue.toLocaleString()}
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FACC15] to-[#FEF08A] transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <span className="text-[#C7BFD9]">
                        {activeTier.target.toLocaleString()}
                      </span>
                    </div>

                    <p className="text-[11px] font-semibold text-[#9C92B3] pt-1">
                      {tierObtained
                        ? `Obtained on: ${selectedEvaluated.obtainedDateLabel || 'Today'}`
                        : `Not obtained yet · ${(Math.max(0, activeTier.target - selectedEvaluated.currentValue)).toLocaleString()} ${selectedEvaluated.def.unitLabel} remaining`}
                    </p>
                  </div>
                </div>

                {/* Horizontal Level 1 .. Level N Cards (Matches Video 00:12–00:24) */}
                <div className="space-y-4">
                  <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x">
                    {selectedEvaluated.def.tiers.map((tier) => {
                      const isSelected = tier.level === activeTier.level;
                      const unlockedTier = selectedEvaluated.currentLevel >= tier.level;
                      return (
                        <button
                          key={tier.level}
                          type="button"
                          onClick={() => setPreviewLevel(tier.level)}
                          className={`snap-center shrink-0 w-[104px] rounded-2xl p-2.5 flex flex-col items-center gap-1.5 border transition ${
                            isSelected
                              ? 'bg-[#221445] border-[#FACC15] shadow-[0_0_20px_rgba(250,204,21,0.22)]'
                              : unlockedTier
                                ? 'bg-[#160E2E] border-white/15 hover:border-white/30'
                                : 'bg-[#110A21] border-white/[0.06] opacity-70'
                          }`}
                        >
                          <CatalogMedalBadgeSvg
                            medal={selectedEvaluated.def}
                            level={tier.level}
                            unlocked={unlockedTier}
                            size={66}
                          />
                          <StarRow count={tier.stars} size={10} />
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                              isSelected
                                ? 'bg-[#FACC15] text-[#140B29]'
                                : unlockedTier
                                  ? 'bg-white/10 text-white'
                                  : 'bg-white/5 text-[#8B81A8]'
                            }`}
                          >
                            Level {tier.level}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Wear / Remove Action */}
                  {selectedEvaluated.unlocked ? (
                    <button
                      type="button"
                      disabled={savingWorn}
                      onClick={() => void handleToggleWearToken(selectedEvaluated.def.id)}
                      className={`w-full min-h-[48px] rounded-full text-sm font-black transition active:scale-[0.98] ${
                        isWorn
                          ? 'bg-white/10 hover:bg-rose-500/20 border border-white/15 text-rose-200'
                          : 'bg-gradient-to-r from-[#F59E0B] via-[#FACC15] to-[#FEF08A] text-[#140B29] shadow-[0_8px_24px_rgba(250,204,21,0.3)]'
                      }`}
                    >
                      {isWorn ? 'Remove from Current Medal' : 'Wear Medal on Profile'}
                    </button>
                  ) : (
                    <div className="w-full min-h-[46px] rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-xs font-bold text-[#9C92B3]">
                      Complete {MEDAL_CATALOG.find((m) => m.id === selectedEvaluated.def.id)?.tiers[0]?.requirementText || 'milestone'} to unlock
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ==================== WEAR MEDAL BOTTOM SHEET MODAL (Video 00:27–00:47) ==================== */}
      {showWearSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowWearSheet(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[82vh] flex flex-col bg-[#160F2A] border border-white/10 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-4 pb-3 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-white">Wear medal</h2>
                <p className="text-[11px] text-[#A89FC4]">
                  {wornTokens.length}/10 worn on Profile · Tap any medal to equip or remove
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWearSheet(false)}
                aria-label="Close wear medal modal"
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/15 flex items-center justify-center text-[#B8AED0] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {totalObtainedCount === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Sparkles className="w-8 h-8 text-[#FACC15] mx-auto" />
                  <p className="text-sm font-bold text-white">No medals obtained yet</p>
                  <p className="text-xs text-[#9C92B3]">
                    Play Greedy / Lucky777 / Lucky Fruit, send gifts, or check in daily to unlock medals!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {/* Admin / Official Shield Role Medals */}
                  {adminMedalTokens.map((token, idx) => {
                    const label = parseAdminMedalToken(token) || 'Official';
                    const display = buildPrivateRoleMedalDisplay(label, idx);
                    const isWorn = wornSet.has(token);
                    return (
                      <button
                        key={token}
                        type="button"
                        disabled={savingWorn}
                        onClick={() => void handleToggleWearToken(token)}
                        className={`relative rounded-2xl p-2.5 flex flex-col items-center text-center border transition active:scale-95 ${
                          isWorn
                            ? 'bg-[#221642] border-[#FACC15]/70'
                            : 'bg-white/[0.03] border-white/[0.07] hover:border-white/20'
                        }`}
                      >
                        {isWorn && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#FACC15] text-[#140B29] flex items-center justify-center shadow">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </span>
                        )}
                        <ProfileMedalBadgeSvg medal={display} size={66} />
                        <div className="mt-1">
                          <StarRow count={3} size={10} />
                        </div>
                        <p className="mt-1 text-[11px] font-bold text-white truncate w-full">
                          {label}
                        </p>
                        <p className="text-[9.5px] text-[#9C92B3]">Official Role</p>
                      </button>
                    );
                  })}

                  {/* Unlocked Catalog Medals */}
                  {unlockedCatalog.map((ev) => {
                    const isWorn = wornSet.has(ev.def.id);
                    return (
                      <button
                        key={ev.def.id}
                        type="button"
                        disabled={savingWorn}
                        onClick={() => void handleToggleWearToken(ev.def.id)}
                        className={`relative rounded-2xl p-2.5 flex flex-col items-center text-center border transition active:scale-95 ${
                          isWorn
                            ? 'bg-[#221642] border-[#FACC15]/70'
                            : 'bg-white/[0.03] border-white/[0.07] hover:border-white/20'
                        }`}
                      >
                        {isWorn && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#FACC15] text-[#140B29] flex items-center justify-center shadow">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </span>
                        )}
                        <CatalogMedalBadgeSvg
                          medal={ev.def}
                          level={ev.currentLevel}
                          unlocked
                          size={66}
                        />
                        <div className="mt-1">
                          <StarRow count={ev.currentStars} size={10} />
                        </div>
                        <p className="mt-1 text-[11px] font-bold text-white truncate w-full">
                          {ev.def.name}
                        </p>
                        <p className="text-[9.5px] text-[#9C92B3]">
                          {ev.obtainedDateLabel || 'Unlocked'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
