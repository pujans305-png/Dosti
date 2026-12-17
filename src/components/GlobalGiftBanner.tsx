import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Crown, Sparkles } from 'lucide-react';
import { formatCompactCoins } from '../lib/roomGiftCatalog';
import type { GlobalGiftBanner as GlobalGiftBannerDoc } from '../types/yari';

interface GlobalGiftBannerProps {
  activeGiftBanners: GlobalGiftBannerDoc[];
  currentRoomId: string | null;
  serverOffsetMs?: number;
  topOffsetPx?: number;
  onGoToGiftRoom: (banner: GlobalGiftBannerDoc) => void;
}

function getGiftEmblemEmoji(iconKey: string): string {
  switch (iconKey) {
    case 'crown':
      return '👑';
    case 'diamond':
      return '💎';
    case 'royal_car':
      return '🏎️';
    case 'castle':
      return '🏰';
    case 'phoenix':
      return '🦅';
    case 'fireworks':
      return '🎆';
    case 'microphone':
      return '🎙️';
    default:
      return '🎁';
  }
}

export function GlobalGiftBanner({
  activeGiftBanners,
  currentRoomId,
  serverOffsetMs = 0,
  topOffsetPx = 10,
  onGoToGiftRoom,
}: GlobalGiftBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const firstSeenRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, []);

  const adjustedNow = nowMs + serverOffsetMs;

  const GIFT_BANNER_DISPLAY_MS = 3_000;

  const liveBanners = activeGiftBanners
    .filter((b) => {
      if ((b.totalCoins || 0) < 3_000_000) return false;
      const serverCreatedMs = b.createdAt?.toMillis?.();
      const effectiveStartMs = serverCreatedMs || b.createdAtMs;
      if (!effectiveStartMs || effectiveStartMs + GIFT_BANNER_DISPLAY_MS <= adjustedNow) {
        return false;
      }
      let firstSeen = firstSeenRef.current.get(b.id);
      if (!firstSeen) {
        firstSeen = nowMs;
        firstSeenRef.current.set(b.id, firstSeen);
        if (firstSeenRef.current.size > 50) {
          const cutoff = nowMs - 15_000;
          for (const [k, ts] of firstSeenRef.current.entries()) {
            if (ts < cutoff) firstSeenRef.current.delete(k);
          }
        }
      }
      return firstSeen + GIFT_BANNER_DISPLAY_MS > nowMs;
    })
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
    .slice(0, 1);

  if (liveBanners.length === 0) return null;

  return (
    <div
      style={{ top: `${topOffsetPx}px` }}
      className="fixed left-1/2 -translate-x-1/2 z-[76] w-[calc(100%-16px)] max-w-xl flex flex-col gap-2 pointer-events-none transition-all duration-200"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {liveBanners.map((banner) => {
          const serverCreatedMs = banner.createdAt?.toMillis?.();
          const effectiveStartMs = serverCreatedMs || banner.createdAtMs;
          const effectiveEndsAtMs = effectiveStartMs + GIFT_BANNER_DISPLAY_MS;
          const localSeen = firstSeenRef.current.get(banner.id) ?? nowMs;
          const remainingMs = Math.max(
            0,
            Math.min(effectiveEndsAtMs - adjustedNow, localSeen + GIFT_BANNER_DISPLAY_MS - nowMs)
          );
          const secLeft = Math.max(1, Math.min(3, Math.ceil(remainingMs / 1000)));
          const progressPct = Math.max(
            0,
            Math.min(100, (remainingMs / GIFT_BANNER_DISPLAY_MS) * 100)
          );
          const initial = (banner.senderName || 'Y').trim().charAt(0).toUpperCase();
          const inSameRoom = currentRoomId === banner.roomId;
          const isMega = banner.totalCoins >= 50_000_000;

          return (
            <motion.div
              key={`global-gift-patti-${banner.id}`}
              initial={{ opacity: 0, x: 110, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -110, scale: 0.94 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto"
            >
              <button
                type="button"
                onClick={() => onGoToGiftRoom(banner)}
                className={`group relative w-full text-left rounded-full p-[2px] ${
                  isMega
                    ? 'bg-gradient-to-r from-[#FFF7B0] via-[#FACC15] to-[#EC4899] shadow-[0_12px_38px_rgba(245,158,11,0.7)]'
                    : 'bg-gradient-to-r from-[#FEF08A] via-[#F59E0B] to-[#A855F7] shadow-[0_10px_34px_rgba(168,85,247,0.62)]'
                } active:scale-[0.99] transition`}
              >
                <div
                  className={`relative overflow-hidden rounded-full px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                    isMega
                      ? 'bg-gradient-to-r from-[#7F1D1D] via-[#9333EA] to-[#B45309]'
                      : 'bg-gradient-to-r from-[#4C1D95] via-[#7E22CE] to-[#9A3412]'
                  }`}
                >
                  {/* Golden sweep */}
                  <motion.div
                    animate={{ x: ['-120%', '220%'] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
                    className="pointer-events-none absolute inset-y-0 w-28 bg-gradient-to-r from-transparent via-[#FFF7B0]/35 to-transparent -skew-x-12"
                  />

                  {/* Bottom countdown bar */}
                  <div className="pointer-events-none absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-black/25 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#FFF7B0] via-[#FDE047] to-[#FB7185] transition-[width] duration-100 ease-linear"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  {/* Left: Sender Avatar + VIP / 3M+ Crown */}
                  <div className="relative shrink-0">
                    <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-b from-[#FFFBEB] via-[#FACC15] to-[#B45309] shadow-[0_0_14px_rgba(253,224,71,0.75)]">
                      {banner.senderAvatar ? (
                        <img
                          src={banner.senderAvatar}
                          alt={banner.senderName}
                          className="w-full h-full rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full rounded-full bg-[#241142] flex items-center justify-center text-sm font-black text-[#FEF08A]">
                          {initial}
                        </div>
                      )}
                    </div>
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#FFF7B0] to-[#F59E0B] text-[#451A03] text-[8px] font-black leading-none shadow whitespace-nowrap flex items-center gap-0.5">
                      <Crown className="w-2 h-2" />
                      {formatCompactCoins(banner.totalCoins)}
                    </span>
                  </div>

                  {/* Center: Sender sent Gift to Recipient + Room ID */}
                  <div className="min-w-0 flex-1 pr-1">
                    <div className="flex items-center gap-1 min-w-0 text-[11px] sm:text-xs font-extrabold leading-tight">
                      <span className="text-[#FEF08A] truncate max-w-[92px]">
                        {banner.senderName}
                      </span>
                      <span className="text-white/85 shrink-0 font-semibold">sent</span>
                      <span className="text-white truncate">
                        {banner.giftName}
                        {banner.quantity > 1 ? ` ×${banner.quantity}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0 text-[10px] sm:text-[11px] font-bold text-[#FFF7CC]">
                      <span className="truncate">
                        to <strong className="text-[#FDE047]">{banner.recipientName}</strong>
                      </span>
                      <span className="text-white/50 shrink-0">·</span>
                      <span className="font-mono text-[#E9D5FF] shrink-0">
                        ID:{banner.roomNumber || 'Room'}
                      </span>
                    </div>
                  </div>

                  {/* Right: 3s Countdown Pill + Gift Preview + Sparkle + Golden Go CTA */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div
                      className="w-6 h-6 rounded-full bg-black/45 border border-[#FEF08A]/75 flex items-center justify-center shadow"
                      title={`${secLeft}s remaining`}
                    >
                      <span className="font-mono text-[11px] font-black text-[#FEF08A] leading-none tabular-nums">
                        {secLeft}
                      </span>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-black/30 border border-[#FEF08A]/55 flex items-center justify-center overflow-hidden shadow">
                      {banner.giftImageUrl ? (
                        <img
                          src={banner.giftImageUrl}
                          alt={banner.giftName}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-lg leading-none">
                          {getGiftEmblemEmoji(banner.giftIconKey)}
                        </span>
                      )}
                    </div>

                    <span className="px-3 py-1.5 rounded-full bg-gradient-to-b from-[#FFF7B0] via-[#FACC15] to-[#EA8C00] border border-[#FFFBEB] text-[#5C1A00] text-xs font-black shadow-[0_3px_10px_rgba(92,26,0,0.45)] flex items-center gap-0.5 group-hover:brightness-110 transition">
                      <Sparkles className="w-3 h-3" />
                      <span>{inSameRoom ? 'Here' : 'Go'}</span>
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
