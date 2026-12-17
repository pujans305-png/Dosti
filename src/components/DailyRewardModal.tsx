import React, { useEffect, useState } from 'react';
import { Check, Crown, Lock, Sparkles, X } from 'lucide-react';
import {
  claimDailyReward,
  DAILY_REWARD_SCHEDULE,
  getDailyRewardClaims,
  getTodayDailyRewardDateKey,
  isDailyRewardVipEligible,
} from '../lib/firestoreService';
import type { DailyRewardClaim, PublicProfile } from '../types/yari';

interface DailyRewardModalProps {
  isOpen: boolean;
  profile: PublicProfile;
  onClose: () => void;
  onClaimed?: () => void;
}

function CoinPileSvg({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="drCoinGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="40" r="14" fill="url(#drCoinGrad)" stroke="#FFFBEB" strokeWidth="2" />
      <circle cx="40" cy="41" r="14" fill="url(#drCoinGrad)" stroke="#FFFBEB" strokeWidth="2" />
      <circle cx="32" cy="28" r="15" fill="url(#drCoinGrad)" stroke="#FFFBEB" strokeWidth="2.5" />
      <text
        x="32"
        y="33"
        textAnchor="middle"
        fontSize="14"
        fontWeight="900"
        fill="#78350F"
        fontFamily="sans-serif"
      >
        $
      </text>
    </svg>
  );
}

function FramePreviewBadge({ label }: { label: string }) {
  return (
    <div className="relative w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-[#38BDF8]/25 via-[#A855F7]/20 to-[#FACC15]/30 border-2 border-[#38BDF8] shadow-inner">
      <span className="text-[18px] leading-none">{label === 'Diamond Crown' ? '👑' : '🌙'}</span>
    </div>
  );
}

export function DailyRewardModal({
  isOpen,
  profile,
  onClose,
  onClaimed,
}: DailyRewardModalProps) {
  const [claims, setClaims] = useState<DailyRewardClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setFeedback(null);
    void getDailyRewardClaims(profile.uid)
      .then((list) => {
        if (!cancelled) setClaims(list);
      })
      .catch(() => {
        if (!cancelled) setClaims([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, profile.uid]);

  if (!isOpen) return null;

  const todayKey = getTodayDailyRewardDateKey();
  const claimedToday = claims.some((c) => c.dateKey === todayKey);
  const completedInCycle = claims.length === 0 ? 0 : claims.length % 7 === 0 ? (claimedToday ? 7 : 0) : claims.length % 7;
  const activeDayNumber = claimedToday
    ? Math.max(1, completedInCycle)
    : ((claims.length % 7) + 1);
  const vipEligible = isDailyRewardVipEligible(profile);

  const handleClaim = async () => {
    if (claiming || claimedToday || loading) return;
    setClaiming(true);
    setFeedback(null);
    try {
      const res = await claimDailyReward({ profile });
      setClaims((prev) => [...prev, res.claim]);
      const parts: string[] = [];
      if (res.totalCoins > 0) parts.push(`+${res.totalCoins.toLocaleString()} Coins`);
      for (const g of res.grantedItems) {
        parts.push(`${g.itemName} (${g.durationDays}d)`);
      }
      setFeedback({
        type: 'ok',
        text: `Day ${res.claim.dayNumber} Claimed! ${parts.join(' · ')} added!`,
      });
      onClaimed?.();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to claim daily reward right now.',
      });
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex flex-col items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[390px] rounded-[28px] overflow-hidden bg-gradient-to-b from-[#69A7FF] via-[#91C2FF] to-[#EEF6FF] shadow-[0_24px_80px_rgba(0,0,0,0.75)] border-2 border-white/75"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Mascot Banner Header */}
        <div className="relative px-5 pt-4 pb-3 bg-gradient-to-r from-[#2D75E8] via-[#4C95F7] to-[#74B4FF] text-white">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[24px] font-black tracking-tight drop-shadow-[0_2px_0_rgba(14,50,122,0.55)] leading-none">
                Daily Reward
              </h2>
              <p className="text-[12px] font-bold text-[#E0F2FE] mt-1.5">
                Sign in for 7 days for rich rewards
              </p>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-white/20 border border-white/40 flex items-center justify-center shadow-inner shrink-0">
              <span className="text-4xl leading-none select-none" role="img" aria-label="Mascot">
                🐘
              </span>
            </div>
          </div>
        </div>

        {/* White Schedule Card */}
        <div className="mx-3 mb-3 mt-1 rounded-[22px] bg-white px-3 pt-3 pb-3.5 shadow-[0_8px_24px_rgba(30,64,175,0.16)] text-[#1E293B]">
          {/* Column Headers: Normal + VIP+ */}
          <div className="grid grid-cols-[54px_1fr_20px_1fr] items-center gap-1 pb-2 border-b border-slate-100">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider text-center">
              Day
            </span>
            <div className="mx-auto px-3 py-1 rounded-full bg-gradient-to-r from-[#5EA5FF] to-[#3B82F6] text-white text-[11px] font-black shadow-xs">
              Normal
            </div>
            <span className="text-center text-sm font-black text-amber-500">+</span>
            <div className="mx-auto px-3 py-1 rounded-full bg-gradient-to-r from-[#FDE047] via-[#F59E0B] to-[#D97706] text-[#451A03] text-[11px] font-black flex items-center gap-1 shadow-xs">
              <Crown className="w-3 h-3" />
              <span>VIP +</span>
            </div>
          </div>

          {feedback && (
            <div
              className={`mt-2 px-3 py-2 rounded-xl text-[11px] font-extrabold text-center ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* 7-Day Schedule Rows */}
          <div className="mt-2 space-y-2 max-h-[305px] overflow-y-auto pr-0.5">
            {DAILY_REWARD_SCHEDULE.map((row) => {
              const isClaimed = row.day <= completedInCycle;
              const isTodayTarget = !claimedToday && row.day === activeDayNumber;

              return (
                <div
                  key={row.day}
                  className={`grid grid-cols-[54px_1fr_20px_1fr] items-center gap-1 p-1.5 rounded-2xl border transition ${
                    isTodayTarget
                      ? 'bg-[#EFF6FF] border-[#3B82F6] shadow-xs'
                      : isClaimed
                        ? 'bg-emerald-50/50 border-emerald-200/80'
                        : 'bg-[#F8FAFC] border-slate-100'
                  }`}
                >
                  {/* Day Label */}
                  <div className="text-center">
                    <span
                      className={`text-[11px] font-black ${
                        isTodayTarget
                          ? 'text-[#2563EB]'
                          : isClaimed
                            ? 'text-emerald-600'
                            : 'text-slate-500'
                      }`}
                    >
                      Day {row.day}
                    </span>
                  </div>

                  {/* Normal Reward Cell */}
                  <div className="relative rounded-xl bg-white border border-slate-100 p-1.5 flex items-center justify-center gap-1.5 min-h-[62px]">
                    <div className="flex flex-col items-center justify-center">
                      {row.normalCoins > 0 && (
                        <div className="flex flex-col items-center">
                          <CoinPileSvg className="w-8 h-8" />
                          <span className="text-[10px] font-mono font-black text-amber-700 leading-tight">
                            {row.normalCoins.toLocaleString()}
                          </span>
                        </div>
                      )}
                      {row.gear.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap justify-center">
                          {row.gear.map((g) => (
                            <div key={g.itemId} className="flex flex-col items-center">
                              {g.itemType === 'frame' ? (
                                <FramePreviewBadge label={g.itemName} />
                              ) : g.itemType === 'entry' ? (
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-100 to-indigo-100 border border-sky-200 flex items-center justify-center text-lg">
                                  {g.itemId === 'motorcycle' ? '🏍️' : '🐘'}
                                </div>
                              ) : (
                                <div className="w-8 h-10 rounded-lg bg-gradient-to-b from-[#312E81] via-[#7C3AED] to-[#EC4899] border border-indigo-200 flex items-center justify-center text-sm text-white shadow-xs">
                                  🌃
                                </div>
                              )}
                              <span className="text-[9px] font-extrabold text-slate-600 leading-tight mt-0.5">
                                ×{g.durationDays} {g.durationDays === 1 ? 'Day' : 'Days'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {isClaimed && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shadow">
                        <Check className="w-2.5 h-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </div>

                  {/* Plus */}
                  <div className="flex items-center justify-center">
                    <Sparkles className="w-3 h-3 text-amber-400" />
                  </div>

                  {/* VIP+ Bonus Cell */}
                  <div className="relative rounded-xl bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7]/60 border border-amber-200/80 p-1.5 flex flex-col items-center justify-center min-h-[62px]">
                    <CoinPileSvg className="w-8 h-8" />
                    <span className="text-[10px] font-mono font-black text-amber-800 leading-tight">
                      {row.vipBonusCoins.toLocaleString()}
                    </span>
                    {!vipEligible && !isClaimed && (
                      <span
                        title="Unlock SVIP 1+ or VIP+ recharge tier to earn extra VIP+ bonus coins"
                        className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-900/75 text-[#FDE047] flex items-center justify-center"
                      >
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {isClaimed && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center shadow">
                        <Check className="w-2.5 h-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary Sign-In CTA */}
          <div className="mt-3.5 space-y-1.5">
            <button
              type="button"
              disabled={loading || claiming || claimedToday}
              onClick={() => void handleClaim()}
              className={`w-full min-h-[46px] rounded-full font-black text-sm tracking-wide transition shadow-md ${
                claimedToday
                  ? 'bg-slate-200 text-slate-500 cursor-default shadow-none'
                  : 'bg-gradient-to-r from-[#2563EB] via-[#3B82F6] to-[#F59E0B] text-white hover:brightness-105 active:scale-[0.98]'
              }`}
            >
              {loading
                ? 'Loading schedule...'
                : claiming
                  ? 'Claiming Reward...'
                  : claimedToday
                    ? 'Signed in today'
                    : `Sign in & Claim Day ${activeDayNumber}`}
            </button>
            <p className="text-[10px] font-semibold text-center text-slate-500">
              {vipEligible
                ? 'VIP+ Active: You receive both Normal & VIP+ rewards!'
                : 'Unlock SVIP 1+ to also receive daily VIP+ bonus coins!'}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Circular Dismiss Button (matching video layout) */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close Daily Rewards"
        className="mt-4 w-10 h-10 rounded-full border-2 border-white/80 bg-black/40 text-white flex items-center justify-center hover:bg-black/60 transition"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}
