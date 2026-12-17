import { useEffect, useState } from 'react';
import { ChevronRight, Coins, Sparkles, Users, X } from 'lucide-react';
import type { LuckyBagDrop } from '../types/yari';
import { LuckyBagPouchArtwork } from './GlobalLuckyBagBanner';

export interface LuckyBagGrabOutcome {
  status: 'won' | 'missed';
  coins: number;
  message: string;
}

interface LuckyBagEnvelopeModalProps {
  bag: LuckyBagDrop | null;
  currentUid: string;
  cachedOutcome?: LuckyBagGrabOutcome | null;
  onGrab: (bag: LuckyBagDrop) => Promise<LuckyBagGrabOutcome>;
  onClose: () => void;
}

export function LuckyBagEnvelopeModal({
  bag,
  currentUid,
  cachedOutcome = null,
  onGrab,
  onClose,
}: LuckyBagEnvelopeModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claiming, setClaiming] = useState(false);
  const [outcome, setOutcome] = useState<LuckyBagGrabOutcome | null>(cachedOutcome);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    setOutcome(cachedOutcome);
    setShowDetails(false);
    setClaiming(false);
  }, [bag?.id, cachedOutcome]);

  useEffect(() => {
    if (!bag) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [bag]);

  if (!bag) return null;

  const waitMs = Math.max(0, bag.bannerEndsAtMs - nowMs);
  const waitSec = Math.ceil(waitMs / 1000);
  const expireMs = Math.max(0, bag.expiresAtMs - nowMs);
  const expireSec = Math.ceil(expireMs / 1000);

  const claimedList = Array.isArray(bag.claimedUids) ? bag.claimedUids : [];
  const alreadyClaimedByMe = claimedList.includes(currentUid);
  const isWaiting = waitMs > 0;
  const isExpired = !isWaiting && expireMs <= 0;
  const isSoldOut = bag.remainingUsers <= 0;

  // Determine if we should show the Cream-Gold Result Card (won / missed / sold out / expired)
  const effectiveOutcome: LuckyBagGrabOutcome | null =
    outcome ??
    (alreadyClaimedByMe
      ? {
          status: 'missed',
          coins: 0,
          message: 'You already grabbed this Lucky Bag!',
        }
      : !isWaiting && (isSoldOut || isExpired)
        ? {
            status: 'missed',
            coins: 0,
            message: isSoldOut
              ? 'Oops! Better luck next time!'
              : 'This Lucky Bag has expired!',
          }
        : null);

  const senderInitial = (bag.senderName || 'Y').trim().charAt(0).toUpperCase();
  const grabbedCount = Math.max(0, bag.totalUsers - bag.remainingUsers);
  const avgShare = Math.max(100, Math.round(bag.totalCoins / Math.max(1, bag.totalUsers)));

  const handleTapOpen = async () => {
    if (claiming || isWaiting || isExpired || isSoldOut || alreadyClaimedByMe) return;
    setClaiming(true);
    try {
      const res = await onGrab(bag);
      setOutcome(res);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/72 backdrop-blur-[2px] flex flex-col items-center justify-center p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[310px] flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {effectiveOutcome ? (
          /* ==================== RESULT CARD (WON OR BETTER LUCK NEXT TIME) ==================== */
          <div className="relative w-full rounded-[28px] overflow-hidden bg-gradient-to-b from-[#FFFDF7] via-[#FFF6E5] to-[#FFE8C2] border-2 border-[#FDE047] shadow-[0_24px_70px_rgba(0,0,0,0.75)] text-[#4A1D0B]">
            {/* Top Crimson-Gold Curved Banner */}
            <div className="relative bg-gradient-to-b from-[#E11D2E] via-[#C81629] to-[#9E0F24] pt-5 pb-8 px-4 text-center">
              <div className="mx-auto w-14 h-14 rounded-full p-[2px] bg-gradient-to-b from-[#FFF7B0] via-[#FACC15] to-[#B45309] shadow-lg mb-2">
                {bag.senderAvatar ? (
                  <img
                    src={bag.senderAvatar}
                    alt={bag.senderName}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#7C2D12] flex items-center justify-center text-lg font-black text-[#FEF08A]">
                    {senderInitial}
                  </div>
                )}
              </div>
              <p className="text-sm font-black text-white truncate">{bag.senderName}</p>
              <p className="text-[11px] font-semibold text-[#FEF08A]/95">
                {bag.totalCoins.toLocaleString()} Coins Lucky Bag
              </p>
              <div className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 w-[125%] h-10 rounded-[100%] bg-[#FFFDF7] border-t-2 border-[#FACC15]/70" />
            </div>

            <div className="relative px-5 pt-3 pb-5 text-center space-y-3">
              {effectiveOutcome.status === 'won' ? (
                <>
                  <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-[11px] font-black text-amber-800">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Congratulations!</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#7C2D12]">You grabbed</p>
                    <p className="mt-1 font-mono text-3xl font-black text-[#C81D25] flex items-center justify-center gap-1.5">
                      <Coins className="w-6 h-6 text-[#F59E0B]" />
                      <span>+{effectiveOutcome.coins.toLocaleString()}</span>
                    </p>
                    <p className="text-[11px] font-bold text-[#9A3412] mt-0.5">
                      Coins added to your balance!
                    </p>
                  </div>
                </>
              ) : (
                <div className="py-3 space-y-2">
                  <div className="mx-auto w-14 h-14 flex items-center justify-center opacity-85">
                    <LuckyBagPouchArtwork className="w-14 h-14" />
                  </div>
                  <p className="text-base font-black text-[#B91C1C]">
                    {effectiveOutcome.message}
                  </p>
                  <p className="text-[11px] font-semibold text-[#8C5335]">
                    {grabbedCount} / {bag.totalUsers} Lucky Bags grabbed
                  </p>
                </div>
              )}

              {/* Check the details > toggle matching video 0:59 */}
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="mx-auto inline-flex items-center gap-0.5 text-xs font-extrabold text-[#D97706] hover:text-[#B45309] transition"
              >
                <span>{showDetails ? 'Hide details' : 'Check the details'}</span>
                <ChevronRight
                  className={`w-3.5 h-3.5 transition-transform ${showDetails ? 'rotate-90' : ''}`}
                />
              </button>

              {showDetails && (
                <div className="rounded-2xl bg-white/85 border border-[#F5D0A9] p-3 text-left text-[11px] space-y-1.5 text-[#5C3422]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#8C5335]">Total Pool</span>
                    <span className="font-mono font-black text-[#C81D25]">
                      {bag.totalCoins.toLocaleString()} Coins
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#8C5335]">Grabbed</span>
                    <span className="font-mono font-black">
                      {grabbedCount} / {bag.totalUsers} Users
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#8C5335]">Avg. Reward</span>
                    <span className="font-mono font-black text-[#B45309]">
                      ~{avgShare.toLocaleString()} Coins
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ==================== RED-ORANGE LUCKY BAG ENVELOPE (COUNTDOWN -> OPEN) ==================== */
          <div className="relative w-full rounded-[28px] overflow-hidden bg-gradient-to-b from-[#FF5630] via-[#E52B28] to-[#B9121B] border-2 border-[#FDE047]/80 shadow-[0_24px_75px_rgba(220,38,38,0.55)] text-white">
            {/* Soft golden highlight glow */}
            <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-[#FEF08A]/20 blur-2xl" />

            {/* Top Half: Sender Avatar + Name + Subtitle */}
            <div className="relative pt-7 pb-10 px-5 text-center">
              <div className="mx-auto w-16 h-16 rounded-full p-[2.5px] bg-gradient-to-b from-[#FFF7B0] via-[#FACC15] to-[#D97706] shadow-[0_0_20px_rgba(253,224,71,0.55)]">
                {bag.senderAvatar ? (
                  <img
                    src={bag.senderAvatar}
                    alt={bag.senderName}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#7C2D12] flex items-center justify-center text-xl font-black text-[#FEF08A]">
                    {senderInitial}
                  </div>
                )}
              </div>

              <h3 className="mt-3 text-base font-black text-white drop-shadow truncate">
                {bag.senderName}
              </h3>
              <p className="mt-0.5 text-xs font-semibold text-[#FFE8D6]">
                Sent you a Lucky Bag
              </p>

              <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/20 border border-[#FDE047]/45 text-[11px] font-black text-[#FEF08A]">
                <span className="inline-flex items-center gap-1 font-mono">
                  <Coins className="w-3.5 h-3.5 text-[#FDE047]" />
                  {bag.totalCoins.toLocaleString()}
                </span>
                <span className="text-white/40">·</span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Users className="w-3.5 h-3.5 text-[#FDE047]" />
                  {bag.remainingUsers}/{bag.totalUsers}
                </span>
              </div>
            </div>

            {/* Curved Golden Envelope Flap Divider + Center 3D Button */}
            <div className="relative pb-7 pt-2 bg-gradient-to-b from-[#C81623] to-[#9E0B18]">
              {/* Curved golden arc along top of lower flap */}
              <div className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 w-[135%] h-14 rounded-[100%] bg-[#E52B28] border-b-[3px] border-[#FACC15]/80 shadow-[0_6px_18px_rgba(0,0,0,0.28)]" />

              {/* Center Medallion Button: Silver Countdown vs Glowing Golden OPEN */}
              <div className="relative z-10 -mt-10 flex justify-center">
                {isWaiting ? (
                  <div
                    className="w-24 h-24 rounded-full p-1 bg-gradient-to-b from-[#F3F4F6] via-[#D1D5DB] to-[#9CA3AF] shadow-[0_10px_28px_rgba(0,0,0,0.45)] flex items-center justify-center select-none"
                    aria-label={`Available after ${waitSec} seconds`}
                  >
                    <div className="w-full h-full rounded-full bg-gradient-to-b from-[#E5E7EB] via-[#D1D5DB] to-[#9CA3AF] border border-white/70 flex flex-col items-center justify-center text-[#374151]">
                      <span className="font-mono text-2xl font-black leading-none">
                        {waitSec}s
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => void handleTapOpen()}
                    className="w-24 h-24 rounded-full p-1 bg-gradient-to-b from-[#FFF7B0] via-[#FACC15] to-[#D97706] shadow-[0_0_32px_rgba(250,204,21,0.85)] active:scale-92 hover:scale-105 transition flex items-center justify-center disabled:opacity-75"
                  >
                    <div className="w-full h-full rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#EA8C00] border-2 border-[#FFFBEB] flex items-center justify-center">
                      <span className="text-xl font-black tracking-wide text-[#7A2000] drop-shadow-sm">
                        {claiming ? '...' : 'OPEN'}
                      </span>
                    </div>
                  </button>
                )}
              </div>

              {/* Footer Status Line matching video 0:32 & 0:58 */}
              <p className="mt-5 text-center text-xs font-bold text-[#FFE8D6] px-4">
                {isWaiting
                  ? `Available after ${waitSec}s`
                  : `The Lucky Bags will expire in ${expireSec}s`}
              </p>
            </div>
          </div>
        )}

        {/* Bottom Circular X Dismiss Button matching video */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Lucky Bag"
          className="mt-5 w-10 h-10 rounded-full bg-black/55 border border-white/45 text-white flex items-center justify-center hover:bg-black/75 active:scale-95 transition shadow-lg"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
