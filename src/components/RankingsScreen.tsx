import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Coins, Crown, Flame, Heart, Trophy, Users } from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import { getSvipNameClass } from '../lib/assets';
import type { CpBond, FamilyGroup, PublicProfile } from '../types/yari';
import { UserProfileModal } from './UserProfileModal';

export type RankingPrimaryTab = 'gifting' | 'cp' | 'family';

interface RankingsScreenProps {
  viewer: PublicProfile;
  initialTab?: RankingPrimaryTab;
  onBack: () => void;
  onStartDm: (peer: PublicProfile) => void;
  onOpenCp?: () => void;
  onOpenFamily?: () => void;
}

const HEX_CLIP = 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';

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

function RankPhoto({
  src,
  name,
  className = 'w-full h-full',
  textClass = 'text-sm',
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
      className={`${className} flex items-center justify-center bg-gradient-to-br from-[#3B2667] to-[#170F2B] font-extrabold text-[#FDE68A] select-none ${textClass}`}
    >
      {initial}
    </span>
  );
}

function formatCompactCoins(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export function RankingsScreen({
  viewer,
  initialTab = 'gifting',
  onBack,
  onStartDm,
  onOpenCp,
  onOpenFamily,
}: RankingsScreenProps) {
  const [primaryTab, setPrimaryTab] = useState<RankingPrimaryTab>(initialTab);
  const [giftingSubTab, setGiftingSubTab] = useState<'wealth' | 'charm'>('wealth');
  const [allUsers, setAllUsers] = useState<PublicProfile[]>([]);
  const [cpBonds, setCpBonds] = useState<CpBond[]>([]);
  const [families, setFamilies] = useState<FamilyGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspectUid, setInspectUid] = useState<string | null>(null);

  useEffect(() => {
    setPrimaryTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const usersQ = query(
      collection(db, 'public_profiles'),
      where('isBanned', '==', false),
      limit(120)
    );
    const unsubUsers = onSnapshot(
      usersQ,
      (snap) => {
        setAllUsers(snap.docs.map((d) => d.data() as PublicProfile));
        setLoading(false);
      },
      () => setLoading(false)
    );

    const cpQ = query(
      collection(db, 'cp_bonds'),
      where('status', '==', 'active'),
      limit(50)
    );
    const unsubCp = onSnapshot(
      cpQ,
      (snap) => {
        setCpBonds(snap.docs.map((d) => d.data() as CpBond));
      },
      () => setCpBonds([])
    );

    const famQ = query(
      collection(db, 'families'),
      where('status', '==', 'active'),
      limit(100)
    );
    const unsubFam = onSnapshot(
      famQ,
      (snap) => {
        setFamilies(snap.docs.map((d) => d.data() as FamilyGroup));
      },
      () => setFamilies([])
    );

    return () => {
      unsubUsers();
      unsubCp();
      unsubFam();
    };
  }, []);

  const userByUid = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    for (const u of allUsers) map.set(u.uid, u);
    map.set(viewer.uid, viewer);
    return map;
  }, [allUsers, viewer]);

  // 1. Gifting Leaderboard (Wealth = Sent, Charm = Received)
  const giftingLeaders = useMemo(() => {
    const field = giftingSubTab === 'wealth' ? 'coinsSentTotal' : 'coinsReceivedTotal';
    return [...allUsers]
      .sort((a, b) => {
        const diff = (b[field] || 0) - (a[field] || 0);
        if (diff !== 0) return diff;
        const totalDiff =
          b.coinsSentTotal + b.coinsReceivedTotal - (a.coinsSentTotal + a.coinsReceivedTotal);
        if (totalDiff !== 0) return totalDiff;
        return (b.xp || 0) - (a.xp || 0);
      })
      .slice(0, 50);
  }, [allUsers, giftingSubTab]);

  // 2. CP Gifting Leaderboard (resolves latest real photos from public_profiles)
  const cpLeaders = useMemo(() => {
    return [...cpBonds]
      .map((bond) => {
        const left = userByUid.get(bond.requesterUid);
        const right = userByUid.get(bond.recipientUid);
        const leftPhoto = left?.avatarUrl || bond.requesterAvatar || '';
        const rightPhoto = right?.avatarUrl || bond.recipientAvatar || '';
        const leftName = left?.displayName || bond.requesterName;
        const rightName = right?.displayName || bond.recipientName;
        const pairGiftScore =
          (bond.intimacyExp || 0) > 0
            ? bond.intimacyExp
            : ((left?.coinsSentTotal || 0) + (right?.coinsSentTotal || 0));
        return {
          bond,
          leftUid: bond.requesterUid,
          rightUid: bond.recipientUid,
          leftName,
          rightName,
          leftPhoto,
          rightPhoto,
          score: pairGiftScore,
        };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (b.bond.level || 1) - (a.bond.level || 1);
      });
  }, [cpBonds, userByUid]);

  // 3. Family Gifting Leaderboard (aggregates activePoints + real members' gifting totals & photos)
  const familyLeaders = useMemo(() => {
    const membersByFamily = new Map<string, PublicProfile[]>();
    for (const u of allUsers) {
      if (u.familyId) {
        const arr = membersByFamily.get(u.familyId) || [];
        arr.push(u);
        membersByFamily.set(u.familyId, arr);
      }
    }

    return [...families]
      .map((fam) => {
        const famMembers = (membersByFamily.get(fam.id) || []).sort(
          (a, b) =>
            b.coinsSentTotal + b.coinsReceivedTotal - (a.coinsSentTotal + a.coinsReceivedTotal)
        );
        const leaderProfile = userByUid.get(fam.leaderUid);
        const memberGiftingTotal = famMembers.reduce(
          (sum, m) => sum + (m.coinsSentTotal || 0) + (m.coinsReceivedTotal || 0),
          0
        );
        const totalGiftingPoints = (fam.activePoints || 0) + memberGiftingTotal;
        const coverPhoto =
          (isValidPhotoUrl(fam.coverUrl) ? fam.coverUrl : '') ||
          leaderProfile?.avatarUrl ||
          fam.leaderAvatar ||
          famMembers[0]?.avatarUrl ||
          '';

        // Collect up to 3 real member photos for each family
        const top3Members: { uid: string; name: string; avatarUrl: string }[] = [];
        const seen = new Set<string>();
        if (leaderProfile) {
          seen.add(leaderProfile.uid);
          top3Members.push({
            uid: leaderProfile.uid,
            name: leaderProfile.displayName,
            avatarUrl: leaderProfile.avatarUrl || '',
          });
        }
        for (const m of famMembers) {
          if (top3Members.length >= 3) break;
          if (!seen.has(m.uid)) {
            seen.add(m.uid);
            top3Members.push({
              uid: m.uid,
              name: m.displayName,
              avatarUrl: m.avatarUrl || '',
            });
          }
        }

        return {
          family: fam,
          coverPhoto,
          totalGiftingPoints,
          top3Members,
        };
      })
      .sort((a, b) => {
        if (b.totalGiftingPoints !== a.totalGiftingPoints) {
          return b.totalGiftingPoints - a.totalGiftingPoints;
        }
        if (b.family.level !== a.family.level) return b.family.level - a.family.level;
        return b.family.memberCount - a.family.memberCount;
      });
  }, [families, allUsers, userByUid]);

  const headerTheme =
    primaryTab === 'cp'
      ? 'from-[#BE185D] via-[#831843] to-[#1A0D1D]'
      : primaryTab === 'family'
        ? 'from-[#0284C7] via-[#1D4ED8] to-[#0F172A]'
        : 'from-[#D97706] via-[#92400E] to-[#1A120B]';

  const podiumOrder = [1, 0, 2]; // #2 Left, #1 Center Elevated, #3 Right

  return (
    <div className="min-h-screen bg-[#09070F] text-white pb-24 lg:pb-10 lg:rounded-3xl lg:overflow-hidden lg:border lg:border-white/10">
      {/* Themed Royal Top Header + 3 Main Ranking Tabs */}
      <div className={`bg-gradient-to-b ${headerTheme} px-4 pt-4 pb-6 space-y-4`}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] min-w-[42px] rounded-full bg-black/25 hover:bg-black/40 border border-white/15 flex items-center justify-center text-white transition"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-1.5">
            <Trophy className="w-5 h-5 text-[#FDE047]" />
            <h1 className="text-lg font-extrabold tracking-tight text-white">Ranking</h1>
          </div>

          <div className="min-w-[42px] flex justify-end">
            {primaryTab === 'cp' && onOpenCp ? (
              <button
                type="button"
                onClick={onOpenCp}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-pink-200/40 text-[11px] font-extrabold text-white whitespace-nowrap transition"
              >
                My CP
              </button>
            ) : primaryTab === 'family' && onOpenFamily ? (
              <button
                type="button"
                onClick={onOpenFamily}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-cyan-200/40 text-[11px] font-extrabold text-white whitespace-nowrap transition"
              >
                My Family
              </button>
            ) : null}
          </div>
        </div>

        {/* 3 Primary Tabs: Gifting · CP Gifting · Family Gifting */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/30 border border-white/15 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => setPrimaryTab('gifting')}
            className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              primaryTab === 'gifting'
                ? 'bg-gradient-to-r from-[#FFE14D] to-[#F59E0B] text-[#1F1203] shadow'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Gifting</span>
          </button>
          <button
            type="button"
            onClick={() => setPrimaryTab('cp')}
            className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              primaryTab === 'cp'
                ? 'bg-gradient-to-r from-[#FF75B5] to-[#EC4899] text-white shadow'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>CP Gifting</span>
          </button>
          <button
            type="button"
            onClick={() => setPrimaryTab('family')}
            className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              primaryTab === 'family'
                ? 'bg-gradient-to-r from-[#38BDF8] to-[#2563EB] text-white shadow'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Family Gifting</span>
          </button>
        </div>

        {/* Sub-Switch for Gifting (Wealth Sent vs Charm Received) */}
        {primaryTab === 'gifting' && (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setGiftingSubTab('wealth')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                giftingSubTab === 'wealth'
                  ? 'bg-white text-[#2A1805] shadow'
                  : 'bg-black/25 text-white/80 hover:text-white'
              }`}
            >
              Wealth (Sent)
            </button>
            <button
              type="button"
              onClick={() => setGiftingSubTab('charm')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                giftingSubTab === 'charm'
                  ? 'bg-white text-[#2A1805] shadow'
                  : 'bg-black/25 text-white/80 hover:text-white'
              }`}
            >
              Charm (Received)
            </button>
          </div>
        )}

        {/* =================================================================
            TOP 3 PODIUM SHOWCASE (Real Photos for All 3 Leaders!)
           ================================================================= */}
        {!loading && primaryTab === 'gifting' && (
          <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-3 max-w-xl mx-auto">
            {podiumOrder.map((idx) => {
              const user = giftingLeaders[idx];
              const rank = idx + 1;
              const isFirst = rank === 1;
              const val = user
                ? giftingSubTab === 'wealth'
                  ? user.coinsSentTotal || 0
                  : user.coinsReceivedTotal || 0
                : 0;
              const ringClass =
                rank === 1
                  ? 'border-[#FDE047] ring-4 ring-[#F59E0B]/40'
                  : rank === 2
                    ? 'border-[#E2E8F0] ring-2 ring-slate-300/30'
                    : 'border-[#FDBA74] ring-2 ring-amber-600/30';
              const badgeClass =
                rank === 1
                  ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#2A1503]'
                  : rank === 2
                    ? 'bg-gradient-to-b from-[#F1F5F9] to-[#94A3B8] text-[#0F172A]'
                    : 'bg-gradient-to-b from-[#FED7AA] to-[#C2410C] text-white';

              return (
                <button
                  key={rank}
                  type="button"
                  disabled={!user}
                  onClick={() => user && setInspectUid(user.uid)}
                  className={`flex flex-col items-center text-center rounded-2xl p-2.5 sm:p-3 bg-black/25 border border-white/15 transition hover:bg-black/35 ${
                    isFirst ? '-translate-y-2 pb-4' : ''
                  }`}
                >
                  <div className="relative mb-2">
                    <Crown
                      className={`w-5 h-5 mx-auto mb-0.5 ${
                        rank === 1
                          ? 'text-[#FDE047] fill-[#FACC15]'
                          : rank === 2
                            ? 'text-slate-200 fill-slate-300'
                            : 'text-amber-400 fill-amber-500'
                      }`}
                    />
                    <div
                      className={`rounded-full overflow-hidden border-[3px] shadow-xl ${ringClass} ${
                        isFirst ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-13 h-13 sm:w-16 sm:h-16'
                      }`}
                    >
                      <RankPhoto
                        src={user?.avatarUrl}
                        name={user?.displayName || `Top ${rank}`}
                        textClass={isFirst ? 'text-xl' : 'text-base'}
                      />
                    </div>
                    <span
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-black shadow ${badgeClass}`}
                    >
                      #{rank}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs sm:text-sm font-extrabold text-white truncate w-full">
                    {user?.displayName || 'Open Spot'}
                  </p>
                  <p className="text-[10px] text-[#FEF08A] font-mono tabular-nums flex items-center justify-center gap-0.5 mt-0.5">
                    <Coins className="w-3 h-3 shrink-0" />
                    {formatCompactCoins(val)}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {!loading && primaryTab === 'cp' && (
          <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-3 max-w-xl mx-auto">
            {podiumOrder.map((idx) => {
              const entry = cpLeaders[idx];
              const rank = idx + 1;
              const isFirst = rank === 1;
              const badgeClass =
                rank === 1
                  ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#2A1503]'
                  : rank === 2
                    ? 'bg-gradient-to-b from-[#F1F5F9] to-[#94A3B8] text-[#0F172A]'
                    : 'bg-gradient-to-b from-[#FED7AA] to-[#C2410C] text-white';

              return (
                <button
                  key={rank}
                  type="button"
                  disabled={!entry}
                  onClick={() => entry && setInspectUid(entry.leftUid)}
                  className={`flex flex-col items-center text-center rounded-2xl p-2 sm:p-3 bg-black/25 border border-pink-200/20 transition hover:bg-black/35 ${
                    isFirst ? '-translate-y-2 pb-4' : ''
                  }`}
                >
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black shadow mb-2 ${badgeClass}`}
                  >
                    #{rank}
                  </span>

                  {/* Twin Couple Real Photos */}
                  <div className="flex items-center justify-center mb-2">
                    <div
                      className={`rounded-full overflow-hidden border-2 border-[#FEF08A] shadow-md -mr-2 z-10 ${
                        isFirst ? 'w-11 h-11 sm:w-13 sm:h-13' : 'w-9 h-9 sm:w-11 sm:h-11'
                      }`}
                    >
                      <RankPhoto
                        src={entry?.leftPhoto}
                        name={entry?.leftName || 'CP'}
                        textClass="text-xs"
                      />
                    </div>
                    <span className="relative z-20 w-4 h-4 rounded-full bg-rose-500 border border-[#FEF08A] text-[9px] flex items-center justify-center shadow">
                      ❤
                    </span>
                    <div
                      className={`rounded-full overflow-hidden border-2 border-[#FEF08A] shadow-md -ml-2 z-10 ${
                        isFirst ? 'w-11 h-11 sm:w-13 sm:h-13' : 'w-9 h-9 sm:w-11 sm:h-11'
                      }`}
                    >
                      <RankPhoto
                        src={entry?.rightPhoto}
                        name={entry?.rightName || 'CP'}
                        textClass="text-xs"
                      />
                    </div>
                  </div>

                  <p className="text-[11px] sm:text-xs font-extrabold text-white truncate w-full">
                    {entry ? `${entry.leftName} & ${entry.rightName}` : 'Open CP Spot'}
                  </p>
                  <p className="text-[10px] text-pink-200 font-mono tabular-nums mt-0.5">
                    {entry
                      ? `Lv.${entry.bond.level} · ${formatCompactCoins(entry.score)}`
                      : 'Send CP Gift'}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {!loading && primaryTab === 'family' && (
          <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-3 max-w-xl mx-auto">
            {podiumOrder.map((idx) => {
              const entry = familyLeaders[idx];
              const rank = idx + 1;
              const isFirst = rank === 1;
              const badgeClass =
                rank === 1
                  ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#2A1503]'
                  : rank === 2
                    ? 'bg-gradient-to-b from-[#F1F5F9] to-[#94A3B8] text-[#0F172A]'
                    : 'bg-gradient-to-b from-[#FED7AA] to-[#C2410C] text-white';

              return (
                <button
                  key={rank}
                  type="button"
                  onClick={() => (onOpenFamily ? onOpenFamily() : undefined)}
                  className={`flex flex-col items-center text-center rounded-2xl p-2 sm:p-3 bg-black/25 border border-cyan-200/20 transition hover:bg-black/35 ${
                    isFirst ? '-translate-y-2 pb-4' : ''
                  }`}
                >
                  <div className="relative mb-2">
                    <div
                      className={`p-[2.5px] flex items-center justify-center ${
                        isFirst ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-13 h-13 sm:w-16 sm:h-16'
                      }`}
                      style={{
                        clipPath: HEX_CLIP,
                        background:
                          rank === 1
                            ? 'linear-gradient(155deg, #FEF08A 0%, #F59E0B 100%)'
                            : rank === 2
                              ? 'linear-gradient(155deg, #F8FAFC 0%, #94A3B8 100%)'
                              : 'linear-gradient(155deg, #FED7AA 0%, #EA580C 100%)',
                      }}
                    >
                      <div
                        className="w-full h-full overflow-hidden bg-[#170F2B]"
                        style={{ clipPath: HEX_CLIP }}
                      >
                        <RankPhoto
                          src={entry?.coverPhoto}
                          name={entry?.family.name || `Family #${rank}`}
                          textClass={isFirst ? 'text-lg' : 'text-sm'}
                        />
                      </div>
                    </div>
                    <span
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-black shadow ${badgeClass}`}
                    >
                      #{rank}
                    </span>
                  </div>

                  <p className="mt-1 text-xs sm:text-sm font-extrabold text-white truncate w-full">
                    {entry?.family.name || 'Open Spot'}
                  </p>

                  {/* Mini strip of up to 3 real family member photos */}
                  {entry && entry.top3Members.length > 0 && (
                    <div className="flex items-center justify-center -space-x-1.5 mt-1">
                      {entry.top3Members.map((m) => (
                        <div
                          key={m.uid}
                          className="w-5 h-5 rounded-full overflow-hidden border border-white/80 bg-[#170F2B]"
                        >
                          <RankPhoto src={m.avatarUrl} name={m.name} textClass="text-[8px]" />
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-[10px] text-cyan-200 font-mono tabular-nums mt-1">
                    {entry
                      ? `Lv.${entry.family.level} · ${formatCompactCoins(entry.totalGiftingPoints)}`
                      : 'Create Family'}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* =================================================================
          RANKED LIST (#4 ONWARD OR ALL ROWS)
         ================================================================= */}
      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-3">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 rounded-2xl bg-[#141022] animate-pulse" />
            ))}
          </div>
        ) : primaryTab === 'gifting' ? (
          giftingLeaders.length === 0 ? (
            <EmptyRankCard
              title="No gifting rankings yet"
              subtitle="Send or receive gifts in live voice rooms to climb the leaderboard."
            />
          ) : (
            <div className="rounded-3xl bg-[#131020] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
              {giftingLeaders.map((user, idx) => {
                const val =
                  giftingSubTab === 'wealth'
                    ? user.coinsSentTotal || 0
                    : user.coinsReceivedTotal || 0;
                return (
                  <button
                    key={user.uid}
                    type="button"
                    onClick={() => setInspectUid(user.uid)}
                    className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 text-center font-mono tabular-nums text-sm font-black shrink-0 ${
                          idx === 0
                            ? 'text-[#FDE047]'
                            : idx === 1
                              ? 'text-slate-300'
                              : idx === 2
                                ? 'text-amber-400'
                                : 'text-[#8D82A8]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="w-11 h-11 rounded-full overflow-hidden border border-white/20 shrink-0 bg-[#1C1530]">
                        <RankPhoto src={user.avatarUrl} name={user.displayName} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className={`text-sm font-bold truncate ${getSvipNameClass(user.vipTier, 'text-white')}`}>
                            {user.displayName}
                          </p>
                          {idx === 0 && <Crown className="w-3.5 h-3.5 text-[#FDE047] shrink-0" />}
                        </div>
                        <p className="text-xs text-[#9C92B3] font-mono tabular-nums truncate">
                          ID {formatDisplayId(user.yariId)} · Lv.{user.level}
                          {user.vipTier > 0 ? ` · SVIP ${user.vipTier}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-extrabold text-[#FDE047]">
                        {val.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-[#8D82A8]">
                        {giftingSubTab === 'wealth' ? 'Coins Sent' : 'Gifts Received'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : primaryTab === 'cp' ? (
          cpLeaders.length === 0 ? (
            <EmptyRankCard
              title="No CP Gifting rankings yet"
              subtitle="Form a CP / Friend bond and gift CP rings to appear on the top 3 CP podium!"
              actionLabel={onOpenCp ? 'Open CP / Friend' : undefined}
              onAction={onOpenCp}
            />
          ) : (
            <div className="rounded-3xl bg-[#131020] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
              {cpLeaders.map((entry, idx) => (
                <div
                  key={entry.bond.id}
                  className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 text-center font-mono tabular-nums text-sm font-black shrink-0 ${
                        idx === 0
                          ? 'text-[#FDE047]'
                          : idx === 1
                            ? 'text-slate-300'
                            : idx === 2
                              ? 'text-amber-400'
                              : 'text-[#8D82A8]'
                      }`}
                    >
                      {idx + 1}
                    </span>

                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => setInspectUid(entry.leftUid)}
                        className="w-10 h-10 rounded-full overflow-hidden border-2 border-pink-300/70 -mr-2 z-10 bg-[#1C1530]"
                      >
                        <RankPhoto src={entry.leftPhoto} name={entry.leftName} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectUid(entry.rightUid)}
                        className="w-10 h-10 rounded-full overflow-hidden border-2 border-pink-300/70 bg-[#1C1530]"
                      >
                        <RankPhoto src={entry.rightPhoto} name={entry.rightName} />
                      </button>
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {entry.leftName} ❤ {entry.rightName}
                      </p>
                      <p className="text-xs text-pink-300/90 font-mono tabular-nums">
                        {entry.bond.bondType === 'cp' ? 'CP Bond' : 'Friend Bond'} · Lv.
                        {entry.bond.level}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-sm font-extrabold text-pink-300">
                      {entry.score.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-[#8D82A8]">CP Gifting EXP</p>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : familyLeaders.length === 0 ? (
          <EmptyRankCard
            title="No Family Gifting rankings yet"
            subtitle="Create or join a Family so your family members' gifting counts toward the Family Ranking!"
            actionLabel={onOpenFamily ? 'Explore Families' : undefined}
            onAction={onOpenFamily}
          />
        ) : (
          <div className="rounded-3xl bg-[#131020] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
            {familyLeaders.map((entry, idx) => (
              <div
                key={entry.family.id}
                className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 text-center font-mono tabular-nums text-sm font-black shrink-0 ${
                      idx === 0
                        ? 'text-[#FDE047]'
                        : idx === 1
                          ? 'text-slate-300'
                          : idx === 2
                            ? 'text-amber-400'
                            : 'text-[#8D82A8]'
                    }`}
                  >
                    {idx + 1}
                  </span>

                  <div
                    className="w-11 h-11 shrink-0 p-[2px] flex items-center justify-center"
                    style={{
                      clipPath: HEX_CLIP,
                      background: 'linear-gradient(155deg, #FEF08A 0%, #38BDF8 100%)',
                    }}
                  >
                    <div
                      className="w-full h-full overflow-hidden bg-[#1C1530]"
                      style={{ clipPath: HEX_CLIP }}
                    >
                      <RankPhoto src={entry.coverPhoto} name={entry.family.name} />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-white truncate">
                        {entry.family.name}
                      </p>
                      <span className="text-[10px] font-bold text-cyan-300 shrink-0">
                        Lv.{entry.family.level}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-[#9C92B3] font-mono tabular-nums">
                        {entry.family.memberCount} members
                      </span>
                      {entry.top3Members.length > 0 && (
                        <div className="flex items-center -space-x-1.5">
                          {entry.top3Members.map((m) => (
                            <button
                              key={m.uid}
                              type="button"
                              onClick={() => setInspectUid(m.uid)}
                              className="w-5 h-5 rounded-full overflow-hidden border border-white/70 bg-[#1C1530]"
                              title={m.name}
                            >
                              <RankPhoto
                                src={m.avatarUrl}
                                name={m.name}
                                textClass="text-[8px]"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="font-mono tabular-nums text-sm font-extrabold text-cyan-300">
                    {entry.totalGiftingPoints.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-[#8D82A8]">Family Gifting</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tap any ranked user / couple / family member to view their Full Profile */}
      {inspectUid && (
        <UserProfileModal
          targetUid={inspectUid}
          viewer={viewer}
          onClose={() => setInspectUid(null)}
          onStartDm={onStartDm}
          onOpenCp={onOpenCp}
        />
      )}
    </div>
  );
}

function EmptyRankCard({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="p-8 rounded-3xl bg-[#131020] border border-white/[0.08] text-center space-y-3">
      <Trophy className="w-8 h-8 text-[#FDE047] mx-auto" />
      <p className="text-base font-bold text-white">{title}</p>
      <p className="text-xs text-[#9C92B3] max-w-xs mx-auto">{subtitle}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFE14D] to-[#F59E0B] text-[#1F1203] text-xs font-extrabold shadow"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
