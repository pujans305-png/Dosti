import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  Gift,
  HelpCircle,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import {
  bindReferralByCode,
  claimReferralCoins,
  INVITE_FRIEND_BASE_COINS,
  INVITE_RECHARGE_BONUS_COINS,
  INVITE_RECHARGE_THRESHOLD,
  withdrawReferralCashAsCoins,
} from '../lib/firestoreService';
import {
  buildAppShareUrl,
  buildShareMessage,
  buildWhatsAppShareHref,
  copyTextToClipboard,
} from '../lib/shareLinks';
import type { CoinTransaction, PublicProfile, ReferralRecord } from '../types/yari';

interface InviteFriendsScreenProps {
  profile: PublicProfile;
  initialTab?: 'coins' | 'cash';
  onBack: () => void;
}

const CASH_LEVEL_TIERS = [
  { level: 1, label: 'Lv.1', usdLabel: '$0.20', rechargeCoins: 1_000_000, rewardUsdCents: 20 },
  { level: 2, label: 'Lv.2', usdLabel: '$0.40', rechargeCoins: 5_000_000, rewardUsdCents: 40 },
  { level: 3, label: 'Lv.3', usdLabel: '$0.80', rechargeCoins: 15_000_000, rewardUsdCents: 80 },
  { level: 4, label: 'Lv.4', usdLabel: '$1.40', rechargeCoins: 40_000_000, rewardUsdCents: 140 },
] as const;

function formatShortDateFromMs(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

function formatRecordDate(rec: ReferralRecord): string {
  if (rec.createdAt && typeof rec.createdAt.toMillis === 'function') {
    return formatShortDateFromMs(rec.createdAt.toMillis());
  }
  return formatShortDateFromMs(Date.now());
}

export function InviteFriendsScreen({
  profile,
  initialTab = 'coins',
  onBack,
}: InviteFriendsScreenProps) {
  const [tab, setTab] = useState<'coins' | 'cash'>(initialTab);
  const [myRecords, setMyRecords] = useState<ReferralRecord[]>([]);
  const [globalRecords, setGlobalRecords] = useState<ReferralRecord[]>([]);
  const [claimHistory, setClaimHistory] = useState<CoinTransaction[]>([]);
  const [selectedCashTier, setSelectedCashTier] = useState(0);
  const [recordsPage, setRecordsPage] = useState(0);
  const [bdPage, setBdPage] = useState(0);

  const [inviterCodeInput, setInviterCodeInput] = useState('');
  const [bindingCode, setBindingCode] = useState(false);
  const [claimingCoins, setClaimingCoins] = useState(false);
  const [claimingCash, setClaimingCash] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showShareDrawer, setShowShareDrawer] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [countdown, setCountdown] = useState({ d: 6, h: 14, m: 32, s: 18 });

  const displayId = formatDisplayId(profile.yariId);
  const inviteUrl = useMemo(() => buildAppShareUrl(displayId), [displayId]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Countdown tick to end of current weekly Sunday cycle
  useEffect(() => {
    const compute = () => {
      const now = new Date();
      const day = now.getDay(); // 0=Sun..6=Sat
      const daysUntilSun = day === 0 ? 7 : 7 - day;
      const target = new Date(now);
      target.setDate(now.getDate() + daysUntilSun);
      target.setHours(23, 59, 59, 999);
      const diff = Math.max(0, target.getTime() - now.getTime());
      const d = Math.floor(diff / 86_400_000);
      const h = Math.floor((diff % 86_400_000) / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1_000);
      setCountdown({ d, h, m, s });
    };
    compute();
    const id = window.setInterval(compute, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Subscribe to my referral records + global referral leaderboard
  useEffect(() => {
    const unsubMine = onSnapshot(
      query(
        collection(db, 'referral_records'),
        where('inviterUid', '==', profile.uid),
        limit(100)
      ),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ReferralRecord)
          .sort(
            (a, b) =>
              (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
          );
        setMyRecords(list);
      },
      () => setMyRecords([])
    );

    const unsubGlobal = onSnapshot(
      query(
        collection(db, 'referral_records'),
        orderBy('coinsRewardedTotal', 'desc'),
        limit(100)
      ),
      (snap) => {
        setGlobalRecords(snap.docs.map((d) => d.data() as ReferralRecord));
      },
      () => setGlobalRecords([])
    );

    const unsubHistory = onSnapshot(
      query(
        collection(db, 'transactions'),
        where('recipientUid', '==', profile.uid),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CoinTransaction)
          .filter((t) => t.type === 'referral_reward')
          .sort(
            (a, b) =>
              (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
          );
        setClaimHistory(list);
      },
      () => setClaimHistory([])
    );

    return () => {
      unsubMine();
      unsubGlobal();
      unsubHistory();
    };
  }, [profile.uid]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const totalCoinsRewarded = useMemo(
    () => myRecords.reduce((sum, r) => sum + Math.max(0, r.coinsRewardedTotal || 0), 0),
    [myRecords]
  );

  const availableCoinsToWithdraw = useMemo(
    () =>
      myRecords.reduce(
        (sum, r) => sum + Math.max(0, (r.coinsRewardedTotal || 0) - (r.coinsClaimed || 0)),
        0
      ),
    [myRecords]
  );

  const totalFriendRechargeCoins = useMemo(
    () => myRecords.reduce((sum, r) => sum + Math.max(0, r.inviteeRechargeCoins || 0), 0),
    [myRecords]
  );

  const totalCashRewardCents = useMemo(
    () => myRecords.reduce((sum, r) => sum + Math.max(0, r.cashRewardUsdCents || 0), 0),
    [myRecords]
  );

  const availableCashCents = useMemo(
    () =>
      myRecords.reduce(
        (sum, r) =>
          sum + Math.max(0, (r.cashRewardUsdCents || 0) - (r.cashClaimedUsdCents || 0)),
        0
      ),
    [myRecords]
  );

  const cashLevel = useMemo(() => {
    let lv = 0;
    CASH_LEVEL_TIERS.forEach((tier) => {
      if (totalFriendRechargeCoins >= tier.rechargeCoins) lv = tier.level;
    });
    return lv;
  }, [totalFriendRechargeCoins]);

  // Aggregate Top Inviters leaderboard from real Firestore referral_records
  const topInviters = useMemo(() => {
    const map = new Map<
      string,
      { uid: string; name: string; yariId: string; totalUsdValue: number; invites: number }
    >();
    globalRecords.forEach((r) => {
      const prev = map.get(r.inviterUid) || {
        uid: r.inviterUid,
        name: r.inviterName || 'DOSTI Star',
        yariId: r.inviterYariId,
        totalUsdValue: 0,
        invites: 0,
      };
      // Convert coins + cash into a unified USD display score
      const fromCash = (r.cashRewardUsdCents || 0) / 100;
      const fromCoins = (r.coinsRewardedTotal || 0) / 100_000;
      prev.totalUsdValue += Math.max(fromCash, fromCoins * 0.15);
      prev.invites += 1;
      map.set(r.inviterUid, prev);
    });
    return Array.from(map.values())
      .sort((a, b) => b.totalUsdValue - a.totalUsdValue)
      .slice(0, 10);
  }, [globalRecords]);

  const tickerText = useMemo(() => {
    if (tab === 'coins') {
      if (topInviters.length > 0) {
        return `Congratulations! ${topInviters[0].name} earned ${INVITE_FRIEND_BASE_COINS.toLocaleString()} coins · Invite ID: ${displayId}`;
      }
      return `Invite friends with ID ${displayId} & earn ${INVITE_FRIEND_BASE_COINS.toLocaleString()} Coins per friend!`;
    }
    return `Invite friends to recharge & unlock up to $100 USD Bonus · Share DOSTI ID ${displayId}`;
  }, [tab, topInviters, displayId]);

  const handleWithdrawCoins = async () => {
    if (claimingCoins) return;
    setClaimingCoins(true);
    try {
      const res = await claimReferralCoins(profile, myRecords);
      setToastMsg(
        `Withdrew +${res.claimedCoins.toLocaleString()} Coins! Wallet: ${res.newBalance.toLocaleString()}`
      );
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Unable to withdraw coins yet.');
    } finally {
      setClaimingCoins(false);
    }
  };

  const handleWithdrawCash = async () => {
    if (claimingCash) return;
    setClaimingCash(true);
    try {
      const res = await withdrawReferralCashAsCoins(profile, myRecords);
      setToastMsg(
        `Withdrew $${(res.usdCents / 100).toFixed(2)} USD (+${res.coinsCredited.toLocaleString()} DOSTI Coins)!`
      );
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Unable to withdraw cash yet.');
    } finally {
      setClaimingCash(false);
    }
  };

  const handleBindCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviterCodeInput.trim() || bindingCode) return;
    setBindingCode(true);
    try {
      const res = await bindReferralByCode(profile, inviterCodeInput.trim());
      setInviterCodeInput('');
      setToastMsg(
        `Bound inviter ${res.inviterName} (ID ${res.inviterYariId})! Rewards unlocked.`
      );
    } catch (err) {
      setToastMsg(err instanceof Error ? err.message : 'Could not bind invite ID.');
    } finally {
      setBindingCode(false);
    }
  };

  const handleInviteShare = async () => {
    const msg = buildShareMessage({ url: inviteUrl, inviterName: profile.displayName });
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Join me on DOSTI Voice Chat!',
          text: msg,
          url: inviteUrl,
        });
        return;
      } catch {
        // Fallback to copy + share sheet
      }
    }
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setToastMsg('Invite link copied! Share with friends to earn rewards.');
    }
    setShowShareDrawer(true);
  };

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(myRecords.length / pageSize));
  const pagedCoinRecords = myRecords.slice(
    recordsPage * pageSize,
    recordsPage * pageSize + pageSize
  );
  const pagedBdRecords = myRecords.slice(bdPage * pageSize, bdPage * pageSize + pageSize);

  const isCoins = tab === 'coins';

  return (
    <div
      className={`min-h-screen pb-28 lg:pb-16 ${
        isCoins
          ? 'bg-gradient-to-b from-[#6F0D14] via-[#48060B] to-[#2B0306] text-white'
          : 'bg-gradient-to-b from-[#FB923C] via-[#F97316] to-[#C2410C] text-white'
      }`}
    >
      {/* Floating Toast */}
      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[100] max-w-sm w-[90%] px-4 py-2.5 rounded-2xl bg-black/90 border border-[#FACC15]/60 text-xs font-extrabold text-[#FEF08A] text-center shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* ==================== STICKY SEGMENTED HEADER ==================== */}
      <div
        className={`sticky top-0 z-30 h-[56px] px-3 flex items-center justify-between backdrop-blur-md border-b border-white/15 ${
          isCoins ? 'bg-[#5A0A10]/90' : 'bg-[#EA580C]/90'
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-white hover:bg-white/15"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        {/* Segmented Control: Get Coins | Get Cash */}
        <div className="inline-flex p-1 rounded-full bg-black/30 border border-white/15">
          <button
            type="button"
            onClick={() => setTab('coins')}
            className={`px-4 py-1.5 rounded-full text-xs font-black transition ${
              isCoins
                ? 'bg-gradient-to-r from-[#FEF08A] to-[#F59E0B] text-[#450A0A] shadow'
                : 'text-white/85 hover:text-white'
            }`}
          >
            Get Coins
          </button>
          <button
            type="button"
            onClick={() => setTab('cash')}
            className={`px-4 py-1.5 rounded-full text-xs font-black transition ${
              !isCoins
                ? 'bg-white text-[#C2410C] shadow'
                : 'text-white/85 hover:text-white'
            }`}
          >
            Get Cash
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowShareDrawer(true)}
          aria-label="Share invite link"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-white hover:bg-white/15"
        >
          <Share2 className="w-5 h-5" />
        </button>
      </div>

      {/* ==================== GET COINS VIEW (Video 00:58–01:02) ==================== */}
      {isCoins ? (
        <div className="max-w-md mx-auto px-3.5 pt-3 space-y-4">
          {/* Treasure Chest Hero Banner */}
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-b from-[#991B1B] via-[#7F1D1D] to-[#450A0A] border-2 border-[#FDE047]/70 p-4 text-center shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
            <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-64 h-40 rounded-full bg-[#FACC15]/25 blur-2xl" />
            <div className="relative inline-block px-5 py-1.5 rounded-full bg-gradient-to-r from-[#FFF7C2] via-[#FACC15] to-[#D97706] text-[#450A0A] shadow-lg border border-white/60">
              <p className="text-base font-black tracking-tight uppercase">
                Invite Friends To Get Coins
              </p>
            </div>

            {/* Golden Chest Vector Art */}
            <div className="relative my-3 flex justify-center">
              <svg width="160" height="104" viewBox="0 0 180 120" fill="none" aria-hidden="true">
                <ellipse cx="90" cy="108" rx="68" ry="10" fill="rgba(0,0,0,0.45)" />
                {/* Overflowing Gold Coins */}
                <circle cx="58" cy="52" r="12" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
                <circle cx="78" cy="44" r="14" fill="#FEF08A" stroke="#B45309" strokeWidth="2" />
                <circle cx="102" cy="44" r="14" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
                <circle cx="122" cy="52" r="12" fill="#FDE047" stroke="#92400E" strokeWidth="2" />
                {/* Chest Base */}
                <rect x="42" y="54" width="96" height="50" rx="10" fill="#92400E" stroke="#FDE047" strokeWidth="3" />
                <rect x="42" y="54" width="96" height="14" rx="4" fill="#B45309" />
                <rect x="82" y="60" width="16" height="22" rx="4" fill="#FACC15" stroke="#451A03" strokeWidth="2" />
                <circle cx="90" cy="70" r="3.5" fill="#451A03" />
                {/* Sparkles */}
                <circle cx="32" cy="36" r="3" fill="#FEF08A" />
                <circle cx="148" cy="32" r="3.5" fill="#FEF08A" />
                <circle cx="90" cy="20" r="3" fill="#FFF" />
              </svg>
            </div>

            <div className="relative rounded-full bg-black/40 border border-[#FDE047]/35 px-3 py-1.5 text-[11px] font-bold text-[#FEF08A] truncate">
              🎉 {tickerText}
            </div>
          </div>

          {/* Card 1: How to get rewards */}
          <div className="rounded-3xl bg-[#54090E]/95 border border-[#FACC15]/45 p-4 space-y-2.5 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#FDE047] to-[#D97706] text-[#450A0A] text-xs font-black">
                <Sparkles className="w-3.5 h-3.5" />
                How to get rewards
              </div>
              <button
                type="button"
                onClick={() => setShowRulesModal(true)}
                aria-label="Reward rules"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#FDE047]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 pt-1">
              {[
                {
                  title: 'Invite 1 friend',
                  reward: INVITE_FRIEND_BASE_COINS.toLocaleString(),
                },
                {
                  title: 'Friends do recharge',
                  reward: INVITE_RECHARGE_BONUS_COINS.toLocaleString(),
                },
                {
                  title: 'Friends send gifts',
                  reward: '5%',
                },
              ].map((row) => (
                <div
                  key={row.title}
                  className="rounded-2xl bg-[#3D060A] border border-[#FACC15]/25 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold text-white">{row.title}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#FDE047]">
                    <span className="text-[#FDE68A] font-semibold">Get</span>
                    <Coins className="w-4 h-4 text-[#FACC15]" />
                    <span className="font-mono text-sm">{row.reward}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Invitation Rewards + Withdraw */}
          <div className="rounded-3xl bg-[#54090E]/95 border border-[#FACC15]/45 p-4 space-y-4 shadow-xl text-center">
            <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-gradient-to-r from-[#FDE047] to-[#D97706] text-[#450A0A] text-xs font-black">
              Invitation Rewards
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#FDE68A]">Coins to withdraw</p>
              <div className="flex items-center justify-center gap-2">
                <Coins className="w-6 h-6 text-[#FACC15]" />
                <span className="font-mono text-2xl font-black text-white">
                  {availableCoinsToWithdraw.toLocaleString()}
                </span>
              </div>
              <button
                type="button"
                disabled={claimingCoins || availableCoinsToWithdraw <= 0}
                onClick={() => void handleWithdrawCoins()}
                className={`min-h-[42px] px-10 rounded-full text-sm font-black transition ${
                  availableCoinsToWithdraw > 0
                    ? 'bg-gradient-to-r from-[#FACC15] to-[#F59E0B] text-[#450A0A] shadow-[0_6px_20px_rgba(250,204,21,0.4)] hover:brightness-105 active:scale-95'
                    : 'bg-white/25 text-white/75 cursor-not-allowed'
                }`}
              >
                {claimingCoins ? 'Withdrawing...' : 'Withdraw'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#3D060A] border border-white/10 p-3 space-y-1">
                <p className="font-mono text-xl font-black text-white">
                  {myRecords.length}
                </p>
                <p className="text-[11px] font-semibold text-[#FDE68A]">
                  Number of Invitations
                </p>
              </div>
              <div className="rounded-2xl bg-[#3D060A] border border-white/10 p-3 space-y-1">
                <p className="font-mono text-xl font-black text-[#FACC15]">
                  {totalCoinsRewarded.toLocaleString()}
                </p>
                <p className="text-[11px] font-semibold text-[#FDE68A]">
                  Total coins rewarded
                </p>
              </div>
            </div>
          </div>

          {/* Card 3: Invited Friend's Record Table */}
          <div className="rounded-3xl bg-[#54090E]/95 border border-[#FACC15]/45 p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#FDE047] to-[#D97706] text-[#450A0A] text-xs font-black">
                Invited Friend&apos;s Record
              </span>
              <span className="text-[11px] font-mono text-[#FDE68A]">
                ID: {displayId}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[10.5px] text-center">
                <thead>
                  <tr className="text-[#FDE68A] border-b border-white/10">
                    <th className="py-2 text-left">ID</th>
                    <th className="py-2">Invite</th>
                    <th className="py-2">Day 3 Login</th>
                    <th className="py-2">Recharge ≥3M</th>
                    <th className="py-2">Send Gifts</th>
                    <th className="py-2 text-right">Coins</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {pagedCoinRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-xs text-white/70">
                        No invited friends recorded yet. Share your link below!
                      </td>
                    </tr>
                  ) : (
                    pagedCoinRecords.map((rec) => (
                      <tr key={rec.id} className="text-white/95">
                        <td className="py-2.5 text-left font-mono font-bold text-[#FEF08A]">
                          <span className="selectable-id">
                            {formatDisplayId(rec.inviteeYariId).slice(0, 7)}..
                          </span>
                        </td>
                        <td className="py-2.5">
                          <Check className="w-3.5 h-3.5 text-emerald-400 mx-auto" />
                        </td>
                        <td className="py-2.5">
                          {rec.day3Login ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 mx-auto" />
                          ) : (
                            <span className="text-white/40">—</span>
                          )}
                        </td>
                        <td className="py-2.5">
                          {rec.inviteeRechargeCoins >= INVITE_RECHARGE_THRESHOLD ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 mx-auto" />
                          ) : (
                            <span className="text-white/40">—</span>
                          )}
                        </td>
                        <td className="py-2.5">
                          {rec.inviteeGiftsSent > 0 ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 mx-auto" />
                          ) : (
                            <span className="text-white/40">—</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right font-mono font-extrabold text-[#FACC15]">
                          {rec.coinsRewardedTotal.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-4 pt-1 text-xs font-bold">
                <button
                  type="button"
                  disabled={recordsPage === 0}
                  onClick={() => setRecordsPage((p) => Math.max(0, p - 1))}
                  className="px-2 py-1 rounded bg-white/10 disabled:opacity-40"
                >
                  &lt;
                </button>
                <span className="font-mono">
                  {recordsPage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={recordsPage >= totalPages - 1}
                  onClick={() => setRecordsPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-2 py-1 rounded bg-white/10 disabled:opacity-40"
                >
                  &gt;
                </button>
              </div>
            )}
          </div>

          {/* Optional Enter Inviter Code Card */}
          <div className="rounded-3xl bg-[#3D060A]/90 border border-[#FACC15]/30 p-4 space-y-2">
            {profile.invitedByUid ? (
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#FDE68A] font-semibold">Invited By Friend ID</span>
                <span className="font-mono font-black text-[#FACC15] selectable-id">
                  {formatDisplayId(profile.invitedByYariId || '') || 'Linked'}
                </span>
              </div>
            ) : (
              <form onSubmit={(e) => void handleBindCode(e)} className="space-y-2">
                <label className="text-xs font-bold text-[#FDE68A] block">
                  Have a Friend&apos;s Invite ID? Enter below
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inviterCodeInput}
                    onChange={(e) => setInviterCodeInput(e.target.value)}
                    placeholder="Enter Friend DOSTI ID (e.g. 334433)"
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/45"
                  />
                  <button
                    type="submit"
                    disabled={bindingCode || !inviterCodeInput.trim()}
                    className="px-4 rounded-xl bg-gradient-to-r from-[#FACC15] to-[#F59E0B] text-[#450A0A] text-xs font-black disabled:opacity-50"
                  >
                    {bindingCode ? '...' : 'Bind'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : (
        /* ==================== GET CASH VIEW (Video 01:03–01:06) ==================== */
        <div className="max-w-md mx-auto px-3.5 pt-3 space-y-4">
          {/* Cash Hero Banner */}
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#FDBA74] via-[#F97316] to-[#B91C1C] border-2 border-[#FEF08A] p-4 text-center shadow-xl">
            <p className="text-[11px] font-black uppercase tracking-widest text-[#FEF08A]">
              DOSTI Partner Program
            </p>
            <h2 className="text-2xl font-black text-white drop-shadow mt-0.5">
              Invite Friend Earn 100USD
            </h2>
            <p className="text-xs font-bold text-[#FFFBEB] mt-1">
              Earn USD cash rewards whenever your invited friends recharge coins!
            </p>
            <div className="mt-3 rounded-full bg-black/30 border border-white/25 px-3 py-1.5 text-[11px] font-bold text-[#FEF08A] truncate">
              💵 {tickerText}
            </div>
          </div>

          {/* Reward Rules Card */}
          <div className="rounded-3xl bg-white text-[#2A1205] p-4 space-y-3 shadow-xl border-2 border-[#FDBA74]">
            <div className="text-center space-y-1">
              <span className="inline-block px-4 py-1 rounded-full bg-gradient-to-r from-[#F97316] to-[#EA580C] text-white text-xs font-black">
                Reward Rules
              </span>
              <p className="text-[11px] font-bold text-[#9A3412] pt-1 font-mono">
                Countdown: {countdown.d} Days | {String(countdown.h).padStart(2, '0')} :{' '}
                {String(countdown.m).padStart(2, '0')} : {String(countdown.s).padStart(2, '0')}
              </p>
              <p className="text-xs font-semibold text-[#7C2D12]">
                Invite friends to recharge and you can get the following rewards
              </p>
            </div>

            {/* 3 Summary Stats */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] p-2.5 text-center">
              <div>
                <p className="text-[10px] font-bold text-[#9A3412]">Current Level</p>
                <p className="font-mono text-sm font-black text-[#EA580C]">Lv.{cashLevel}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-[#9A3412]">Friend Recharge</p>
                <p className="font-mono text-sm font-black text-[#EA580C]">
                  {Math.floor(totalFriendRechargeCoins / 100_000)} USD
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-[#9A3412]">Total Cash</p>
                <p className="font-mono text-sm font-black text-[#16A34A]">
                  {(totalCashRewardCents / 100).toFixed(2)} USD
                </p>
              </div>
            </div>

            {/* 4 Tier Buttons (Lv.1 .. Lv.4) */}
            <div className="grid grid-cols-4 gap-2">
              {CASH_LEVEL_TIERS.map((tier, idx) => {
                const selected = selectedCashTier === idx;
                return (
                  <button
                    key={tier.level}
                    type="button"
                    onClick={() => setSelectedCashTier(idx)}
                    className={`rounded-2xl p-2 text-center border-2 transition ${
                      selected
                        ? 'bg-[#FFF1DB] border-[#EA580C] shadow'
                        : 'bg-[#FFFBF5] border-[#FDE68A]'
                    }`}
                  >
                    <p className="text-[10px] font-bold text-[#9A3412]">{tier.label}</p>
                    <p className="font-mono text-sm font-black text-[#EA580C]">
                      {tier.usdLabel}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#FFF7ED] px-3 py-2 text-center text-xs font-bold text-[#7C2D12]">
              {CASH_LEVEL_TIERS[selectedCashTier].label} Reward:{' '}
              <span className="text-[#EA580C]">
                {CASH_LEVEL_TIERS[selectedCashTier].usdLabel} USD
              </span>{' '}
              when friend recharges ≥{' '}
              <span className="font-mono">
                {CASH_LEVEL_TIERS[selectedCashTier].rechargeCoins.toLocaleString()}
              </span>{' '}
              coins
            </div>
          </div>

          {/* How to get cash */}
          <div className="rounded-3xl bg-white text-[#2A1205] p-4 space-y-2.5 shadow-xl border-2 border-[#FDBA74]">
            <h3 className="text-sm font-black text-center text-[#EA580C]">
              How to get cash
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { step: '1', text: 'Share Invite Link / ID' },
                { step: '2', text: 'Friend Joins & Recharges' },
                { step: '3', text: 'Withdraw Cash or Coins' },
              ].map((s) => (
                <div
                  key={s.step}
                  className="rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] p-2.5 space-y-1"
                >
                  <span className="w-6 h-6 rounded-full bg-[#EA580C] text-white text-xs font-black inline-flex items-center justify-center">
                    {s.step}
                  </span>
                  <p className="text-[11px] font-bold text-[#7C2D12] leading-tight">
                    {s.text}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* My Cash Balance Card */}
          <div className="rounded-3xl bg-white text-[#2A1205] p-4 shadow-xl border-2 border-[#FDBA74] flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-extrabold text-[#9A3412]">My Cash Balance</p>
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(true)}
                  className="text-[11px] font-bold text-[#EA580C] inline-flex items-center"
                >
                  History <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-mono text-2xl font-black text-[#18181B] mt-0.5">
                {(availableCashCents / 100).toFixed(2)}{' '}
                <span className="text-sm font-bold text-[#9A3412]">USD</span>
              </p>
            </div>
            <button
              type="button"
              disabled={claimingCash || availableCashCents <= 0}
              onClick={() => void handleWithdrawCash()}
              className={`min-h-[42px] px-5 rounded-full text-xs font-black transition ${
                availableCashCents > 0
                  ? 'bg-gradient-to-r from-[#FACC15] to-[#EA580C] text-white shadow hover:brightness-105'
                  : 'bg-zinc-200 text-zinc-500 cursor-not-allowed'
              }`}
            >
              {claimingCash ? 'Processing...' : 'Withdraw'}
            </button>
          </div>

          {/* My BD Team / Invite Records */}
          <div className="rounded-3xl bg-white text-[#2A1205] p-4 space-y-3 shadow-xl border-2 border-[#FDBA74]">
            <h3 className="text-sm font-black text-center text-[#EA580C]">
              My BD Team ({myRecords.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-[10.5px] text-center">
                <thead>
                  <tr className="text-[#9A3412] border-b border-[#FED7AA]">
                    <th className="py-2 text-left">Name</th>
                    <th className="py-2">ID</th>
                    <th className="py-2">Invited Time</th>
                    <th className="py-2 text-right">Recharge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FFEDD5]">
                  {pagedBdRecords.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-5 text-xs text-[#9A3412]/70">
                        Invite friends to grow your BD Team & earn weekly cash!
                      </td>
                    </tr>
                  ) : (
                    pagedBdRecords.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2 text-left font-bold truncate max-w-[80px]">
                          {rec.inviteeName}
                        </td>
                        <td className="py-2 font-mono text-[#7C2D12]">
                          <span className="selectable-id">
                            {formatDisplayId(rec.inviteeYariId)}
                          </span>
                        </td>
                        <td className="py-2 font-mono text-[#9A3412]">
                          {formatRecordDate(rec)}
                        </td>
                        <td className="py-2 text-right font-mono font-black text-[#16A34A]">
                          ${((rec.cashRewardUsdCents || 0) / 100).toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-4 text-xs font-bold text-[#9A3412]">
                <button
                  type="button"
                  disabled={bdPage === 0}
                  onClick={() => setBdPage((p) => Math.max(0, p - 1))}
                  className="px-2 py-1 rounded bg-[#FFF7ED] disabled:opacity-40"
                >
                  &lt;
                </button>
                <span className="font-mono">
                  {bdPage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={bdPage >= totalPages - 1}
                  onClick={() => setBdPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-2 py-1 rounded bg-[#FFF7ED] disabled:opacity-40"
                >
                  &gt;
                </button>
              </div>
            )}
          </div>

          {/* Ranking Leaderboard */}
          <div className="rounded-3xl bg-white text-[#2A1205] p-4 space-y-2.5 shadow-xl border-2 border-[#FDBA74]">
            <div className="flex items-center justify-center gap-1.5 text-[#EA580C]">
              <Trophy className="w-4 h-4" />
              <h3 className="text-sm font-black">Ranking</h3>
            </div>
            {topInviters.length === 0 ? (
              <p className="text-xs text-center text-[#9A3412]/70 py-4">
                Be the first on the Top Inviters ranking!
              </p>
            ) : (
              <div className="space-y-2">
                {topInviters.map((row, idx) => (
                  <div
                    key={row.uid}
                    className="rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full font-black flex items-center justify-center text-[11px] shrink-0 ${
                          idx === 0
                            ? 'bg-[#FACC15] text-[#451A03]'
                            : idx === 1
                              ? 'bg-zinc-300 text-zinc-800'
                              : idx === 2
                                ? 'bg-amber-600 text-white'
                                : 'bg-[#FFEDD5] text-[#9A3412]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-extrabold truncate">{row.name}</p>
                        <p className="text-[10px] text-[#9A3412]">
                          {row.invites} invite{row.invites > 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono font-black text-[#EA580C]">
                      ${row.totalUsdValue.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== STICKY BOTTOM INVITE CTA ==================== */}
      <div className="fixed bottom-16 lg:bottom-4 left-0 right-0 z-30 px-4 pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto">
          <button
            type="button"
            onClick={() => void handleInviteShare()}
            className="w-full min-h-[52px] rounded-full bg-gradient-to-r from-[#FFF3B0] via-[#FACC15] to-[#F59E0B] text-[#3B1704] border-2 border-white/80 font-black text-sm shadow-[0_12px_30px_rgba(0,0,0,0.55)] flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition"
          >
            <Gift className="w-5 h-5 text-[#991B1B]" />
            <span>{isCoins ? 'Invite friends to get coins' : 'Invite friends to get cash'}</span>
          </button>
        </div>
      </div>

      {/* ==================== RULES MODAL ==================== */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#190D16] border border-[#FACC15]/40 p-5 space-y-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#FACC15]">Invite Reward Rules</h3>
              <button type="button" onClick={() => setShowRulesModal(false)}>
                <X className="w-5 h-5 text-white/70" />
              </button>
            </div>
            <ul className="text-xs text-[#E5E0F5] space-y-2 leading-relaxed list-disc pl-4">
              <li>
                <b>Invite 1 Friend (+1,000,000 Coins):</b> When a new member opens your invite link or enters your DOSTI ID ({displayId}).
              </li>
              <li>
                <b>Friend Recharges (+1,000,000 Coins & USD Cash):</b> When your invited friend recharges 3,000,000+ coins via Official Seller, you earn +1,000,000 Coins + USD cash level rewards.
              </li>
              <li>
                <b>5% Gift Commission:</b> Receive 5% bonus coins on gifts your invited friends send in rooms!
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* ==================== CLAIM HISTORY MODAL ==================== */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowHistoryModal(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[75vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#160F24] border border-white/15 p-5 space-y-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Withdrawal History</h3>
              <button type="button" onClick={() => setShowHistoryModal(false)}>
                <X className="w-5 h-5 text-white/70" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {claimHistory.length === 0 ? (
                <p className="text-xs text-white/60 text-center py-8">
                  No invite withdrawals claimed yet.
                </p>
              ) : (
                claimHistory.map((tx) => (
                  <div
                    key={tx.id}
                    className="rounded-2xl bg-white/[0.06] border border-white/10 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <p className="text-white/90 font-semibold truncate">{tx.description}</p>
                    <span className="font-mono font-black text-[#FACC15] shrink-0">
                      +{tx.amount.toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SHARE LINK DRAWER ==================== */}
      {showShareDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowShareDrawer(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#170F26] border border-[#FACC15]/35 p-5 space-y-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#FACC15]" />
                <h3 className="text-base font-extrabold">Share Your Invite Link</h3>
              </div>
              <button type="button" onClick={() => setShowShareDrawer(false)}>
                <X className="w-5 h-5 text-white/70" />
              </button>
            </div>

            <div className="rounded-2xl bg-black/40 border border-white/10 p-3 space-y-1">
              <p className="text-[11px] text-[#A89FC4]">Your Invite DOSTI ID</p>
              <p className="font-mono text-lg font-black text-[#FACC15]">{displayId}</p>
              <p className="text-[11px] text-white/70 break-all">{inviteUrl}</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void copyTextToClipboard(inviteUrl);
                  setToastMsg('Invite link copied!');
                  setShowShareDrawer(false);
                }}
                className="min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4" />
                Copy Link
              </button>
              <a
                href={buildWhatsAppShareHref(
                  buildShareMessage({ url: inviteUrl, inviterName: profile.displayName })
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] rounded-2xl bg-[#25D366] text-[#052E16] text-xs font-black flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4" />
                WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
