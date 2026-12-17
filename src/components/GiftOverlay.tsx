import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Crown, Film, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { GiftAnimationStyle, GiftCategoryKey, GiftIconKey } from '../types/yari';
import { GiftIcon } from './GiftIcons';
import { CustomizedGiftFrame } from './CustomizedGiftFrame';
import { formatCompactCoins } from '../lib/roomGiftCatalog';

export interface QueuedGiftEvent {
  id: string;
  burstKey?: string;
  senderName: string;
  recipientName: string;
  giftName: string;
  giftCoins: number;
  quantity: number;
  comboCount?: number;
  iconKey: GiftIconKey;
  category?: GiftCategoryKey;
  emblem?: string;
  imageUrl?: string;
  videoUrl?: string;
  durationSec?: number;
  customerNote?: string;
  animationStyle: GiftAnimationStyle;
  accentFrom?: string;
  accentTo?: string;
  luckyBonusLabel?: string;
  enqueuedAtMs?: number;
}

interface GiftOverlayProps {
  event: QueuedGiftEvent | null;
  queueLength: number;
  onDismiss: () => void;
}

const SAFE_VIDEO_URL_PATTERN = /^(\/api\/assets\/video\/|\/assets\/|https:\/\/)/;
const BURST_ANGLES = [0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 264, 288, 312, 336];
const FLOAT_OFFSETS = [-145, -100, -55, -10, 35, 80, 125];
const CINEMA_FIREWORK_SPOTS = [
  { left: '18%', top: '24%', delay: 0.2, color: '#FDE047' },
  { left: '82%', top: '26%', delay: 1.4, color: '#F472B6' },
  { left: '24%', top: '62%', delay: 2.8, color: '#38BDF8' },
  { left: '78%', top: '58%', delay: 4.1, color: '#C084FC' },
  { left: '50%', top: '20%', delay: 5.5, color: '#FB923C' },
  { left: '16%', top: '44%', delay: 6.9, color: '#34D399' },
  { left: '84%', top: '42%', delay: 8.1, color: '#FDE047' },
];
const CINEMA_SHOWER_LANES = [-44, -34, -24, -14, -4, 6, 16, 26, 36, 44];

export function isExtendedCinematicGift(event: QueuedGiftEvent | null): boolean {
  if (!event) return false;
  return (
    Boolean(event.videoUrl && SAFE_VIDEO_URL_PATTERN.test(event.videoUrl)) ||
    event.category === 'Customized' ||
    (typeof event.durationSec === 'number' && event.durationSec >= 10)
  );
}

export function getGiftEventDurationMs(event: QueuedGiftEvent): number {
  if (isExtendedCinematicGift(event)) {
    const secs = Math.max(10, Math.min(60, Math.round(event.durationSec ?? 10)));
    return secs * 1000;
  }
  return 3000;
}

export function GiftOverlay({ event, queueLength, onDismiss }: GiftOverlayProps) {
  const isCinematicShow = isExtendedCinematicGift(event);
  const safeVideoUrl =
    event?.videoUrl && SAFE_VIDEO_URL_PATTERN.test(event.videoUrl) ? event.videoUrl : null;

  const [videoFailed, setVideoFailed] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const totalDurationMs = event ? getGiftEventDurationMs(event) : 0;

  // Reset playback state and drive live 10s+ cinema countdown timer
  useEffect(() => {
    setVideoFailed(false);
    setElapsedMs(0);
    if (!event || !isCinematicShow) return;

    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      setElapsedMs(Math.min(totalDurationMs, Date.now() - startedAt));
    }, 100);
    return () => window.clearInterval(interval);
  }, [event?.id, isCinematicShow, totalDurationMs]);

  // Ensure smooth autoplay even under strict mobile/browser audio policies
  useEffect(() => {
    if (!safeVideoUrl || videoFailed || !videoRef.current) return;
    const vid = videoRef.current;
    try {
      vid.currentTime = 0;
    } catch {
      // Ignore if metadata not loaded yet
    }
    vid.muted = false;
    setIsMuted(false);
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback to muted autoplay so the 10-second video NEVER freezes on start
        vid.muted = true;
        setIsMuted(true);
        void vid.play().catch(() => {
          setVideoFailed(true);
        });
      });
    }
  }, [event?.id, safeVideoUrl, videoFailed]);

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !isMuted;
    vid.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      void vid.play().catch(() => {
        vid.muted = true;
        setIsMuted(true);
      });
    }
  };

  const isGrand =
    event &&
    !isCinematicShow &&
    (Boolean(event.imageUrl) ||
      event.animationStyle === 'royal' ||
      event.animationStyle === 'spotlight' ||
      event.giftCoins >= 10000);

  const multiplierNumber = event ? Math.max(event.comboCount ?? 1, event.quantity) : 1;
  const progressPct = totalDurationMs > 0 ? Math.min(100, (elapsedMs / totalDurationMs) * 100) : 0;
  const remainingSec = Math.max(0, Math.ceil((totalDurationMs - elapsedMs) / 1000));
  const actLabel =
    progressPct < 28
      ? 'GRAND ENTRANCE'
      : progressPct < 78
        ? 'VIP VIDEO CELEBRATION'
        : 'GRAND FINALE';

  return (
    <>
      {/* 1. Sleek Flying Gift Combo Banner (for standard gifts) */}
      <AnimatePresence mode="popLayout">
        {event && !isCinematicShow && (
          <motion.div
            key={`banner-${event.id}`}
            initial={{ opacity: 0, x: -90, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.94 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="fixed left-3 top-[42%] z-[75] pointer-events-none max-w-[320px]"
            aria-live="polite"
          >
            <div
              className="relative flex items-center gap-2.5 pl-2 pr-4 py-1.5 rounded-full border border-[#F6C85F]/65 shadow-[0_10px_30px_rgba(0,0,0,0.65)] backdrop-blur-md"
              style={{
                background: `linear-gradient(100deg, rgba(24,14,42,0.94) 0%, ${event.accentTo ?? '#581C87'}CC 55%, rgba(212,175,55,0.28) 100%)`,
              }}
            >
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border border-[#F6C85F]/75 shadow-[0_0_20px_rgba(246,200,95,0.5)] overflow-hidden ${
                  event.imageUrl ? 'p-0 bg-[#120D1B]' : 'p-1'
                }`}
                style={
                  event.imageUrl
                    ? undefined
                    : {
                        background: `radial-gradient(circle, ${event.accentFrom ?? '#F59E0B'}55 0%, rgba(16,10,30,0.95) 80%)`,
                      }
                }
              >
                {event.imageUrl ? (
                  <img
                    src={event.imageUrl}
                    alt={event.giftName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : event.emblem ? (
                  <span className="text-2xl leading-none select-none">{event.emblem}</span>
                ) : (
                  <GiftIcon iconKey={event.iconKey} className="w-6 h-6" />
                )}
              </div>

              <div className="min-w-0 pr-1">
                <p className="text-xs font-extrabold text-white truncate max-w-[140px]">
                  {event.senderName}
                </p>
                <p className="text-[11px] text-[#FDE68A] truncate max-w-[155px]">
                  Sent to <span className="font-semibold text-white">{event.recipientName}</span>
                </p>
                <p className="text-[10px] font-semibold text-amber-200/90 truncate max-w-[155px]">
                  {event.giftName} · {formatCompactCoins(event.giftCoins)}
                </p>
              </div>

              <motion.div
                key={`x-${multiplierNumber}`}
                initial={{ scale: 1.7, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                className="shrink-0 pl-1"
              >
                <span className="font-display italic font-black text-2xl bg-gradient-to-b from-[#FEF08A] via-[#FB923C] to-[#EA580C] bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(234,88,12,0.8)]">
                  ×{multiplierNumber}
                </span>
              </motion.div>
            </div>

            {event.luckyBonusLabel && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-1.5 inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white text-[11px] font-extrabold shadow-lg"
              >
                <Sparkles className="w-3 h-3" />
                <span>{event.luckyBonusLabel}</span>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Standard Grand Showcase (for non-customized luxury/royal/spotlight gifts) */}
      <AnimatePresence mode="wait">
        {event && isGrand && (
          <motion.div
            key={`stage-${event.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[75] pointer-events-none flex items-center justify-center p-4 overflow-hidden"
            aria-live="polite"
          >
            {event.animationStyle === 'royal' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.78, 0.56] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65 }}
                className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(246,200,95,0.26)_0%,rgba(147,51,234,0.22)_40%,rgba(7,6,11,0.58)_78%)]"
              />
            )}

            {(event.animationStyle === 'spotlight' || event.animationStyle === 'royal') && (
              <>
                <motion.div
                  initial={{ opacity: 0, rotate: -28 }}
                  animate={{ opacity: [0, 0.75, 0.45], rotate: [-28, -8, -14] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute -top-24 left-1/4 w-48 h-[130vh] origin-top bg-gradient-to-b from-[#F3D27A]/40 via-[#9333EA]/18 to-transparent blur-2xl"
                />
                <motion.div
                  initial={{ opacity: 0, rotate: 28 }}
                  animate={{ opacity: [0, 0.75, 0.45], rotate: [28, 8, 14] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute -top-24 right-1/4 w-48 h-[130vh] origin-top bg-gradient-to-b from-[#9333EA]/40 via-[#D4AF37]/18 to-transparent blur-2xl"
                />
              </>
            )}

            <div className="absolute inset-0 flex items-center justify-center">
              <motion.div
                initial={{ scale: 0.2, opacity: 0.9 }}
                animate={{ scale: 3.1, opacity: 0 }}
                transition={{ duration: 1.35, ease: [0.16, 1, 0.3, 1] }}
                className="w-40 h-40 rounded-full border-2 border-[#F6C85F]/80"
              />
              {BURST_ANGLES.map((deg, idx) => {
                const rad = (deg * Math.PI) / 180;
                const dist = idx % 2 === 0 ? 170 : 120;
                const tx = Math.cos(rad) * dist;
                const ty = Math.sin(rad) * dist;
                return (
                  <motion.span
                    key={deg}
                    initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                    animate={{ x: tx, y: ty, scale: [0.4, 1.3, 0], opacity: [1, 1, 0] }}
                    transition={{
                      duration: 1.25,
                      delay: 0.03 * (idx % 4),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`absolute w-2.5 h-2.5 rounded-full ${
                      idx % 3 === 0
                        ? 'bg-[#FDE047]'
                        : idx % 3 === 1
                          ? 'bg-[#F472B6]'
                          : 'bg-[#A78BFA]'
                    }`}
                  />
                );
              })}
            </div>

            <div className="absolute inset-0 flex items-end justify-center pb-12">
              {FLOAT_OFFSETS.map((offsetX, idx) => (
                <motion.div
                  key={offsetX}
                  initial={{ x: offsetX, y: 40, opacity: 0, scale: 0.7 }}
                  animate={{
                    x: offsetX + (idx % 2 === 0 ? 20 : -20),
                    y: -380 - (idx % 3) * 60,
                    opacity: [0, 0.95, 0.85, 0],
                    scale: [0.7, 1.15, 0.9],
                  }}
                  transition={{
                    duration: 2.5,
                    delay: idx * 0.11,
                    ease: 'easeOut',
                  }}
                  className="absolute text-2xl select-none"
                >
                  {event.imageUrl ? (
                    <img
                      src={event.imageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-xl object-cover object-top border border-[#FDE047]/65 shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
                    />
                  ) : event.emblem ? (
                    <span>{event.emblem}</span>
                  ) : (
                    <GiftIcon iconKey={event.iconKey} className="w-7 h-7 opacity-85" />
                  )}
                </motion.div>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.84 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.94 }}
              transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto relative w-full max-w-xs rounded-3xl bg-[#130C24]/92 backdrop-blur-xl border border-[#F6C85F]/70 p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.8)]"
            >
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss gift animation"
                className="absolute top-3 right-3 min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#A59BBF] hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="relative w-32 h-32 mx-auto mb-3.5 flex items-center justify-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border-2 border-dashed border-[#F6C85F]/65"
                />
                <motion.div
                  initial={{ scale: 0.6, rotate: -12 }}
                  animate={{ scale: [0.6, 1.15, 1], rotate: [-12, 5, 0] }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className={`w-26 h-26 rounded-full border-2 border-[#F6C85F]/80 flex items-center justify-center shadow-[0_0_45px_rgba(246,200,95,0.45)] overflow-hidden ${
                    event.imageUrl ? 'p-0 bg-[#120D1B]' : 'p-2'
                  }`}
                  style={
                    event.imageUrl
                      ? undefined
                      : {
                          background: `radial-gradient(circle at 35% 30%, ${event.accentFrom ?? '#F59E0B'}66 0%, ${event.accentTo ?? '#4C1D95'}AA 65%, #120B22 100%)`,
                        }
                  }
                >
                  {event.imageUrl ? (
                    <img
                      src={event.imageUrl}
                      alt={event.giftName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : event.emblem ? (
                    <span className="text-5xl leading-none select-none drop-shadow-lg">
                      {event.emblem}
                    </span>
                  ) : (
                    <GiftIcon iconKey={event.iconKey} className="w-11 h-11" />
                  )}
                </motion.div>
                {multiplierNumber > 1 && (
                  <motion.span
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: [0.4, 1.3, 1], opacity: 1 }}
                    transition={{ delay: 0.15, duration: 0.35 }}
                    className="absolute -bottom-1 -right-1 px-2.5 py-0.5 rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#FB923C] text-[#1A0D02] font-mono tabular-nums text-xs font-black shadow-lg"
                  >
                    ×{multiplierNumber}
                  </motion.span>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-bold text-[#F6C85F] flex items-center justify-center gap-1.5">
                  {event.animationStyle === 'royal' ? (
                    <Crown className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{event.giftName}</span>
                </p>

                {event.customerNote && (
                  <p className="text-[11px] font-semibold text-amber-200/95 bg-white/[0.06] border border-[#F6C85F]/25 rounded-full px-3 py-0.5 inline-block max-w-full truncate">
                    {event.customerNote}
                  </p>
                )}

                <h3 className="text-base font-bold text-white leading-snug">
                  {event.senderName}{' '}
                  <span className="font-normal text-[#BEB5D4]">gifted</span>{' '}
                  {event.recipientName}
                </h3>

                <p className="font-mono tabular-nums text-sm font-extrabold text-[#FDE047] pt-0.5">
                  {event.giftCoins.toLocaleString()} DOSTI Coins
                </p>

                {queueLength > 0 && (
                  <p className="text-[11px] text-[#9C92B3] pt-1">
                    +{queueLength} more {queueLength === 1 ? 'gift' : 'gifts'} queued
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. 10-SECOND+ FULL-SCREEN CINEMATIC VIDEO & THEATRICAL CUSTOMIZED GIFT SHOW */}
      <AnimatePresence mode="wait">
        {event && isCinematicShow && (
          <motion.div
            key={`cinema-${event.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-[90] flex flex-col items-center justify-between overflow-hidden bg-[#06030E]/94 backdrop-blur-md"
            aria-live="polite"
          >
            {/* Ambient Stage Lighting Background */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 50% 44%, ${event.accentFrom ?? '#F59E0B'}38 0%, ${event.accentTo ?? '#6D28D9'}34 45%, rgba(6,3,14,0.96) 85%)`,
              }}
            />

            {/* MODE A: REAL UPLOADED FULL-SCREEN VIDEO PLAYER (10s+ LOOPED SEAMLESSLY) */}
            {safeVideoUrl && !videoFailed ? (
              <div className="absolute inset-0 flex items-center justify-center p-0 sm:p-6">
                <motion.div
                  initial={{ scale: 0.92, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="relative w-full h-full sm:max-w-lg sm:max-h-[88vh] sm:rounded-[32px] overflow-hidden border-0 sm:border-2 border-[#F6C85F]/75 shadow-[0_0_90px_rgba(246,200,95,0.35)] bg-black"
                >
                  <video
                    key={`${event.id}-${safeVideoUrl}`}
                    ref={videoRef}
                    src={safeVideoUrl}
                    preload="auto"
                    autoPlay
                    playsInline
                    loop
                    muted={isMuted}
                    onError={() => setVideoFailed(true)}
                    className="w-full h-full object-cover"
                  />
                  {/* Soft top & bottom theater vignette for legibility */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/80 via-black/30 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
                </motion.div>
              </div>
            ) : (
              /* MODE B: MULTI-ACT 10-SECOND THEATRICAL VIDEO-STYLE SHOW */
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                {/* Sweeping Dual Cinema Spotlights (Continuous 10s Choreo) */}
                <motion.div
                  animate={{
                    rotate: [-34, 12, -22, 16, -28],
                    opacity: [0.45, 0.85, 0.55, 0.9, 0.5],
                  }}
                  transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute -top-24 left-[14%] w-56 h-[135vh] origin-top blur-2xl"
                  style={{
                    background: `linear-gradient(180deg, ${event.accentFrom ?? '#FDE047'}66 0%, ${event.accentTo ?? '#7C3AED'}22 55%, transparent 100%)`,
                  }}
                />
                <motion.div
                  animate={{
                    rotate: [34, -12, 22, -16, 28],
                    opacity: [0.45, 0.85, 0.55, 0.9, 0.5],
                  }}
                  transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute -top-24 right-[14%] w-56 h-[135vh] origin-top blur-2xl"
                  style={{
                    background: `linear-gradient(180deg, ${event.accentTo ?? '#C084FC'}66 0%, ${event.accentFrom ?? '#F59E0B'}22 55%, transparent 100%)`,
                  }}
                />

                {/* Rotating Golden Sunburst Rays behind Center Hero */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                  className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full opacity-35"
                  style={{
                    background: `repeating-conic-gradient(from 0deg, ${event.accentFrom ?? '#FDE047'}36 0deg 10deg, transparent 10deg 24deg)`,
                  }}
                />

                {/* Repeating Pulsing Shockwave Rings across all 10+ seconds */}
                {[0, 1, 2].map((wave) => (
                  <motion.div
                    key={wave}
                    initial={{ scale: 0.25, opacity: 0.85 }}
                    animate={{ scale: 3.6, opacity: 0 }}
                    transition={{
                      duration: 2.8,
                      delay: wave * 0.95,
                      repeat: Infinity,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full border-2"
                    style={{
                      borderColor: wave % 2 === 0 ? '#FDE047' : event.accentFrom ?? '#F472B6',
                    }}
                  />
                ))}

                {/* Multi-Wave Choreographed Fireworks across the Full 10s Stage */}
                {CINEMA_FIREWORK_SPOTS.map((spot, sIdx) => (
                  <div
                    key={sIdx}
                    className="absolute"
                    style={{ left: spot.left, top: spot.top }}
                  >
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
                      const rad = (angle * Math.PI) / 180;
                      const tx = Math.cos(rad) * 76;
                      const ty = Math.sin(rad) * 76;
                      return (
                        <motion.span
                          key={angle}
                          initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                          animate={{
                            x: [0, tx * 0.65, tx],
                            y: [0, ty * 0.65, ty + 14],
                            scale: [0, 1.35, 0],
                            opacity: [0, 1, 0],
                          }}
                          transition={{
                            duration: 1.5,
                            delay: spot.delay,
                            repeat: Infinity,
                            repeatDelay: 2.2,
                            ease: 'easeOut',
                          }}
                          className="absolute w-2.5 h-2.5 rounded-full shadow-[0_0_12px_currentColor]"
                          style={{ backgroundColor: spot.color, color: spot.color }}
                        />
                      );
                    })}
                  </div>
                ))}

                {/* Continuous Rising Celebration Shower (Emblems, Stars & Sparkles) */}
                {CINEMA_SHOWER_LANES.map((lanePct, idx) => (
                  <motion.div
                    key={lanePct}
                    initial={{ y: '105vh', opacity: 0, scale: 0.7 }}
                    animate={{
                      y: '-18vh',
                      opacity: [0, 1, 0.95, 0],
                      scale: [0.7, 1.2, 0.95],
                      rotate: idx % 2 === 0 ? [0, 20, -14, 10] : [0, -20, 14, -10],
                    }}
                    transition={{
                      duration: 4.2 + (idx % 3) * 0.7,
                      delay: idx * 0.42,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                    className="absolute text-2xl select-none"
                    style={{ left: `${50 + lanePct}%` }}
                  >
                    {idx % 3 === 0 ? (
                      event.imageUrl ? (
                        <img
                          src={event.imageUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl object-cover object-top border border-[#FDE047]/70 shadow-[0_4px_12px_rgba(0,0,0,0.7)]"
                        />
                      ) : (
                        <span>{event.emblem || '🎁'}</span>
                      )
                    ) : idx % 3 === 1 ? (
                      <span>✨</span>
                    ) : (
                      <span>🪙</span>
                    )}
                  </motion.div>
                ))}

                {/* Centerpiece 3D-Orbiting Hero Showcase Medallion */}
                <div className="absolute inset-0 flex items-center justify-center pb-20">
                  <motion.div
                    initial={{ scale: 0.25, y: 80, opacity: 0 }}
                    animate={{
                      scale: [0.25, 1.18, 1, 1.07, 1, 1.12, 1],
                      y: [80, -14, 0, -10, 4, -8, 0],
                      rotate: [-12, 6, 0, -4, 4, 0, 0],
                      opacity: 1,
                    }}
                    transition={{
                      duration: Math.max(10, totalDurationMs / 1000),
                      times: [0, 0.1, 0.2, 0.42, 0.64, 0.85, 1],
                      ease: 'easeInOut',
                    }}
                    className="relative w-60 h-60 sm:w-72 sm:h-72 flex items-center justify-center"
                  >
                    {/* Outer Spinning Royal Halo */}
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                      className="absolute inset-0 rounded-full border-[3px] border-dashed border-[#FDE047]/80 shadow-[0_0_50px_rgba(250,204,21,0.4)]"
                    />
                    <motion.div
                      animate={{ rotate: -360 }}
                      transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
                      className="absolute inset-3 rounded-full border-2 border-dotted border-pink-400/70"
                    />

                    {/* Luminous Hero Stage Core */}
                    {event.category === 'Customized' ? (
                      <div className="relative z-10">
                        <CustomizedGiftFrame
                          rankSlot={
                            event.customerNote?.includes('TOP 1')
                              ? 1
                              : event.customerNote?.includes('TOP 2')
                                ? 2
                                : event.customerNote?.includes('TOP 3')
                                  ? 3
                                  : undefined
                          }
                          imageUrl={event.imageUrl}
                          emblem={event.emblem || '👑'}
                          name={event.giftName}
                          accentFrom={event.accentFrom}
                          accentTo={event.accentTo}
                          durationSec={event.durationSec}
                          hasVideo={Boolean(event.videoUrl)}
                          size="xl"
                        />
                      </div>
                    ) : (
                      <div
                        className={`relative w-48 h-48 sm:w-56 sm:h-56 rounded-full border-[3px] border-[#FDE047] flex items-center justify-center overflow-hidden shadow-[0_0_80px_rgba(250,204,21,0.55)] ${
                          event.imageUrl ? 'p-0 bg-[#120D1B]' : 'p-4'
                        }`}
                        style={
                          event.imageUrl
                            ? undefined
                            : {
                                background: `radial-gradient(circle at 35% 30%, ${event.accentFrom ?? '#F59E0B'}99 0%, ${event.accentTo ?? '#581C87'}DD 65%, #0D071A 100%)`,
                              }
                        }
                      >
                        {event.imageUrl ? (
                          <img
                            src={event.imageUrl}
                            alt={event.giftName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : event.emblem ? (
                          <span className="text-[96px] sm:text-[112px] leading-none select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]">
                            {event.emblem}
                          </span>
                        ) : (
                          <GiftIcon iconKey={event.iconKey} className="w-24 h-24" />
                        )}
                      </div>
                    )}

                    {/* Fiery Multiplier Badge */}
                    {multiplierNumber > 1 && (
                      <motion.div
                        animate={{ scale: [1, 1.18, 1] }}
                        transition={{ duration: 1.2, repeat: Infinity }}
                        className="absolute -bottom-2 right-2 px-3.5 py-1 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#FB923C] text-[#1A0D02] font-mono tabular-nums text-base font-black shadow-[0_6px_22px_rgba(245,158,11,0.7)] border border-white/60"
                      >
                        ×{multiplierNumber}
                      </motion.div>
                    )}
                  </motion.div>
                </div>
              </div>
            )}

            {/* TOP CINEMA HUD BAR (Countdown + Progress Bar + Sound & Skip Controls) */}
            <div className="relative z-20 w-full max-w-lg px-4 pt-4 space-y-2.5">
              {/* Smooth Golden Cinema Progress Track */}
              <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden backdrop-blur-sm">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#EC4899] transition-[width] duration-100 ease-linear shadow-[0_0_12px_rgba(253,224,71,0.8)]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-[#F6C85F]/55 text-[#FDE047] text-[11px] font-black tracking-wide uppercase">
                    <Film className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{safeVideoUrl && !videoFailed ? 'VIP VIDEO GIFT' : actLabel}</span>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 font-mono tabular-nums text-xs font-extrabold text-white">
                    {remainingSec}s
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {safeVideoUrl && !videoFailed && (
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? 'Unmute gift video' : 'Mute gift video'}
                      className="min-h-[40px] px-3 rounded-full bg-black/65 backdrop-blur-md border border-[#F6C85F]/50 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-black/80 transition"
                    >
                      {isMuted ? (
                        <>
                          <VolumeX className="w-4 h-4 text-amber-300" />
                          <span>Sound</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4 text-emerald-300" />
                          <span>On</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Skip gift show"
                    className="min-h-[40px] min-w-[40px] px-3 rounded-full bg-black/65 backdrop-blur-md border border-white/20 text-white/90 hover:text-white hover:bg-white/15 text-xs font-bold flex items-center justify-center gap-1 transition"
                  >
                    <X className="w-4 h-4" />
                    <span className="hidden sm:inline">Skip</span>
                  </button>
                </div>
              </div>
            </div>

            {/* BOTTOM ROYAL CELEBRATION MARQUEE CARD */}
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-20 w-full max-w-md px-4 pb-6 sm:pb-8"
            >
              <div
                className="rounded-3xl border border-[#F6C85F]/75 p-4 backdrop-blur-xl shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
                style={{
                  background: `linear-gradient(125deg, rgba(16,9,30,0.92) 0%, ${event.accentTo ?? '#4C1D95'}99 60%, rgba(245,158,11,0.28) 100%)`,
                }}
              >
                <div className="flex items-center gap-3.5">
                  {event.category === 'Customized' ? (
                    <div className="shrink-0">
                      <CustomizedGiftFrame
                        rankSlot={
                          event.customerNote?.includes('TOP 1')
                            ? 1
                            : event.customerNote?.includes('TOP 2')
                              ? 2
                              : event.customerNote?.includes('TOP 3')
                                ? 3
                                : undefined
                        }
                        imageUrl={event.imageUrl}
                        emblem={event.emblem || '👑'}
                        name={event.giftName}
                        accentFrom={event.accentFrom}
                        accentTo={event.accentTo}
                        durationSec={event.durationSec}
                        hasVideo={Boolean(event.videoUrl)}
                        size="sm"
                      />
                    </div>
                  ) : (
                    <div
                      className={`w-14 h-14 rounded-2xl border-2 border-[#FDE047]/80 flex items-center justify-center shrink-0 overflow-hidden shadow-[0_0_24px_rgba(250,204,21,0.45)] ${
                        event.imageUrl ? 'p-0 bg-[#120D1B]' : 'p-1.5'
                      }`}
                      style={
                        event.imageUrl
                          ? undefined
                          : {
                              background: `radial-gradient(circle, ${event.accentFrom ?? '#F59E0B'}66 0%, #120B22 85%)`,
                            }
                      }
                    >
                      {event.imageUrl ? (
                        <img
                          src={event.imageUrl}
                          alt={event.giftName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : event.emblem ? (
                        <span className="text-3xl leading-none select-none">{event.emblem}</span>
                      ) : (
                        <GiftIcon iconKey={event.iconKey} className="w-8 h-8" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-[#FDE047] shrink-0" />
                      <span className="text-xs font-black uppercase tracking-wide text-[#FDE047] truncate">
                        {event.giftName}
                      </span>
                      {multiplierNumber > 1 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#FDE047] text-[#1A0D02] font-mono text-[10px] font-black shrink-0">
                          ×{multiplierNumber}
                        </span>
                      )}
                    </div>

                    <p className="text-sm sm:text-base font-extrabold text-white leading-snug truncate mt-0.5">
                      {event.senderName}{' '}
                      <span className="font-normal text-[#DDD6FE]">gifted</span>{' '}
                      {event.recipientName}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="font-mono tabular-nums text-xs font-black text-[#FDE047]">
                        {event.giftCoins.toLocaleString()} DOSTI Coins
                      </span>
                      {event.customerNote && (
                        <span className="text-[11px] font-semibold text-amber-100/95 bg-white/10 border border-[#F6C85F]/30 rounded-full px-2.5 py-0.5 truncate max-w-[200px]">
                          {event.customerNote}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {queueLength > 0 && (
                  <p className="mt-2.5 pt-2 border-t border-white/10 text-center text-[11px] font-semibold text-[#D8D2E8]">
                    +{queueLength} more {queueLength === 1 ? 'gift show' : 'gift shows'} queued next
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
