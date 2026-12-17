import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { LuckyBagDrop } from '../types/yari';

interface GlobalLuckyBagBannerProps {
  activeLuckyBags: LuckyBagDrop[];
  hasRocketBanner?: boolean;
  topOffsetPx?: number;
  serverOffsetMs?: number;
  currentRoomId: string | null;
  onGoToLuckyBagRoom: (bag: LuckyBagDrop) => void;
}

/** Festive 3D Red-Gold Lucky Bag & Gold Coins SVG emblem matching the reference Patti Banner */
export function LuckyBagPouchArtwork({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="lbagGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lbagRed" x1="18" y1="14" x2="62" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5252" />
          <stop offset="45%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
        <linearGradient id="lbagGold" x1="20" y1="10" x2="62" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7B0" />
          <stop offset="48%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="42" r="36" fill="url(#lbagGlow)" />
      {/* Pouch ruffle top */}
      <path
        d="M27 14C31 19 36 20 40 16C44 20 49 19 53 14L49 27H31L27 14Z"
        fill="url(#lbagRed)"
        stroke="#FDE047"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Pouch round body */}
      <path
        d="M30 26C19 33 14 48 18 60C22 69 31 72 40 72C49 72 58 69 62 60C66 48 61 33 50 26H30Z"
        fill="url(#lbagRed)"
        stroke="#FDE047"
        strokeWidth="2"
      />
      {/* Golden drawstring ribbon */}
      <rect x="27" y="24" width="26" height="6" rx="3" fill="url(#lbagGold)" />
      <path d="M40 28L33 36M40 28L47 36" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
      {/* Center lucky gold medallion */}
      <circle cx="40" cy="50" r="12" fill="url(#lbagGold)" stroke="#92400E" strokeWidth="1.5" />
      <circle cx="40" cy="50" r="8.5" fill="none" stroke="#FFFBEB" strokeWidth="1" strokeDasharray="2 2" />
      <path
        d="M40 43L42 48L47 48.5L43.2 51.8L44.3 56.5L40 54L35.7 56.5L36.8 51.8L33 48.5L38 48L40 43Z"
        fill="#B91C1C"
      />
      {/* Stacked gold coins on bottom right */}
      <ellipse cx="60" cy="63" rx="10" ry="5" fill="#D97706" stroke="#FEF08A" strokeWidth="1.2" />
      <ellipse cx="60" cy="59" rx="10" ry="5" fill="url(#lbagGold)" stroke="#FFFBEB" strokeWidth="1.2" />
      <ellipse cx="20" cy="64" rx="8" ry="4" fill="url(#lbagGold)" stroke="#FFFBEB" strokeWidth="1" />
      {/* Sparkle stars */}
      <path d="M14 26L15.6 29.4L19 31L15.6 32.6L14 36L12.4 32.6L9 31L12.4 29.4L14 26Z" fill="#FEF08A" />
      <path d="M67 24L68.2 26.8L71 28L68.2 29.2L67 32L65.8 29.2L63 28L65.8 26.8L67 24Z" fill="#FFF7B0" />
    </svg>
  );
}

export function GlobalLuckyBagBanner({
  activeLuckyBags,
  hasRocketBanner = false,
  topOffsetPx,
  serverOffsetMs = 0,
  currentRoomId,
  onGoToLuckyBagRoom,
}: GlobalLuckyBagBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const firstSeenRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, []);

  const adjustedNow = nowMs + serverOffsetMs;
  const LP_BANNER_DISPLAY_MS = 3_000;

  // Show LP Bag global broadcast banner across ALL users & rooms for exact 3 seconds max
  const liveBanners = activeLuckyBags
    .filter((bag) => {
      if (bag.remainingUsers <= 0) return false;
      const serverCreatedMs = bag.createdAt?.toMillis?.();
      const effectiveStartMs = serverCreatedMs || bag.createdAtMs;
      if (!effectiveStartMs || effectiveStartMs + LP_BANNER_DISPLAY_MS <= adjustedNow) {
        return false;
      }
      let firstSeen = firstSeenRef.current.get(bag.id);
      if (!firstSeen) {
        firstSeen = nowMs;
        firstSeenRef.current.set(bag.id, firstSeen);
        if (firstSeenRef.current.size > 50) {
          const cutoff = nowMs - 15_000;
          for (const [k, ts] of firstSeenRef.current.entries()) {
            if (ts < cutoff) firstSeenRef.current.delete(k);
          }
        }
      }
      return firstSeen + LP_BANNER_DISPLAY_MS > nowMs;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 2);

  if (liveBanners.length === 0) return null;

  const computedTopPx = typeof topOffsetPx === 'number' ? topOffsetPx : hasRocketBanner ? 68 : 10;

  return (
    <div
      style={{ top: `${computedTopPx}px` }}
      className="fixed left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-16px)] max-w-xl flex flex-col gap-2 pointer-events-none transition-all duration-200"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {liveBanners.map((bag) => {
          const serverCreatedMs = bag.createdAt?.toMillis?.();
          const effectiveStartMs = serverCreatedMs || bag.createdAtMs;
          const bannerEndsMs = effectiveStartMs + LP_BANNER_DISPLAY_MS;
          const localSeen = firstSeenRef.current.get(bag.id) ?? nowMs;
          const remainingMs = Math.max(
            0,
            Math.min(bannerEndsMs - adjustedNow, localSeen + LP_BANNER_DISPLAY_MS - nowMs)
          );
          const isOpenNow = adjustedNow >= (bag.bannerEndsAtMs || bannerEndsMs);
          const secLeft = Math.max(1, Math.min(3, Math.ceil(remainingMs / 1000)));
          const progressPct = Math.max(0, Math.min(100, (remainingMs / LP_BANNER_DISPLAY_MS) * 100));
          const initial = (bag.senderName || 'Y').trim().charAt(0).toUpperCase();
          const inSameRoom = currentRoomId === bag.roomId;

          return (
            <motion.div
              key={`lucky-bag-patti-${bag.id}`}
              initial={{ opacity: 0, x: 90, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -90, scale: 0.94 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto"
            >
              <button
                type="button"
                onClick={() => onGoToLuckyBagRoom(bag)}
                className="group relative w-full text-left rounded-full p-[2px] bg-gradient-to-r from-[#FFF099] via-[#FACC15] to-[#FF6A00] shadow-[0_10px_32px_rgba(255,106,0,0.6)] active:scale-[0.99] transition"
              >
                {/* Fiery Orange-Gold Festive Patti Ribbon */}
                <div className="relative overflow-hidden rounded-full bg-gradient-to-r from-[#EA580C] via-[#FF7A18] to-[#D9381E] px-2.5 py-1.5 flex items-center justify-between gap-2">
                  {/* Continuous Golden Shimmer Sweep */}
                  <motion.div
                    animate={{ x: ['-120%', '220%'] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                    className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-[#FFF7B0]/35 to-transparent -skew-x-12"
                  />

                  {/* Countdown progress strip */}
                  <div className="pointer-events-none absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-black/20 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#FFF7B0] to-[#FDE047] transition-[width] duration-100 ease-linear"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  {/* Left: Sender Avatar in Double Gold Ring */}
                  <div className="relative shrink-0">
                    <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-b from-[#FFF7B0] via-[#FACC15] to-[#B45309] shadow-[0_0_14px_rgba(253,224,71,0.75)]">
                      {bag.senderAvatar ? (
                        <img
                          src={bag.senderAvatar}
                          alt={bag.senderName}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full rounded-full bg-[#7C2D12] flex items-center justify-center text-sm font-black text-[#FEF08A]">
                          {initial}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Center: Sender Name + "Send a X coins Lucky Bag" */}
                  <div className="min-w-0 flex-1 pr-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs sm:text-[13px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] truncate">
                        {bag.senderName}
                      </span>
                      <span className="px-1.5 py-[1px] rounded-full bg-black/25 border border-[#FFF7B0]/40 text-[9px] font-extrabold text-[#FEF08A] shrink-0">
                        {isOpenNow ? 'OPEN NOW' : 'LP BAG'}
                      </span>
                      <span className="text-[10px] font-mono text-[#FEF08A]/90 shrink-0">
                        Room {bag.roomNumber}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs font-extrabold text-[#FFF7CC] drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)] truncate">
                      Sent{' '}
                      <span className="font-mono font-black text-white">
                        {bag.totalCoins.toLocaleString()}
                      </span>{' '}
                      coins LP Bag · {bag.remainingUsers} left
                    </p>
                  </div>

                  {/* Right: Countdown Pill + 3D Lucky Bag Artwork + Golden "Go" / "Open" CTA */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div
                      className={`w-7 h-7 rounded-full border-2 border-[#FEF08A] flex items-center justify-center shadow-[0_0_12px_rgba(254,240,138,0.65)] ${
                        isOpenNow ? 'bg-emerald-700/95' : 'bg-[#7F1D1D]/90'
                      }`}
                      title={`${secLeft}s remaining`}
                    >
                      <span className="font-mono text-xs font-black text-[#FEF08A] leading-none">
                        {secLeft}
                      </span>
                    </div>

                    <LuckyBagPouchArtwork className="w-10 h-10 -my-1 drop-shadow-[0_3px_8px_rgba(0,0,0,0.45)] shrink-0" />

                    <span className="px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#FFF7B0] via-[#FACC15] to-[#EA8C00] border border-[#FFFBEB] text-[#7A2000] text-xs font-black shadow-[0_3px_10px_rgba(122,32,0,0.4)] group-hover:brightness-110 transition">
                      {inSameRoom ? (isOpenNow ? 'Open' : 'View') : 'Go'}
                    </span>
                  </div>
                </div>
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
