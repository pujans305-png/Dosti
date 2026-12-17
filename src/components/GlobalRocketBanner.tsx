import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { getRocketLevelConfig } from '../lib/firestoreService';
import { formatCompactCoins } from '../lib/roomGiftCatalog';
import { RocketShipArt } from './RocketArtwork';
import { unlockRocketAudio } from '../lib/rocketAudio';
import type { RocketLevelNum } from '../lib/rocketRewards';
import type { RocketEvent, RocketSettings } from '../types/yari';

interface GlobalRocketBannerProps {
  activeRockets: RocketEvent[];
  rocketSettings?: RocketSettings | null;
  currentRoomId: string | null;
  serverOffsetMs?: number;
  topOffsetPx?: number;
  onJoinRocketRoom: (roomId: string) => void;
  onOpenCurrentRoomRocket?: () => void;
}

const ROCKET_BANNER_THEMES: Record<
  RocketLevelNum,
  {
    outerBorder: string;
    innerBg: string;
    shadow: string;
    avatarRing: string;
    badgeBg: string;
    badgeText: string;
    timerBg: string;
    shimmer: string;
  }
> = {
  1: {
    outerBorder: 'from-[#A7F3D0] via-[#FDE047] to-[#14B8A6]',
    innerBg: 'from-[#0B6E68] via-[#0F8A7E] to-[#084C61]',
    shadow: 'shadow-[0_10px_32px_rgba(20,184,166,0.55)]',
    avatarRing: 'from-[#FEF08A] via-[#2DD4BF] to-[#0F766E]',
    badgeBg: 'from-[#FFF7B0] to-[#34D399]',
    badgeText: 'text-[#052E16]',
    timerBg: 'bg-[#042F2E]/90',
    shimmer: 'via-[#A7F3D0]/35',
  },
  2: {
    outerBorder: 'from-[#F5D0FE] via-[#FACC15] to-[#9333EA]',
    innerBg: 'from-[#6D28D9] via-[#9333EA] to-[#4C1D95]',
    shadow: 'shadow-[0_10px_34px_rgba(147,51,234,0.6)]',
    avatarRing: 'from-[#FFF7B0] via-[#E879F9] to-[#6B21A8]',
    badgeBg: 'from-[#FFF7B0] to-[#E879F9]',
    badgeText: 'text-[#3B0764]',
    timerBg: 'bg-[#3B0764]/90',
    shimmer: 'via-[#F5D0FE]/35',
  },
  3: {
    outerBorder: 'from-[#FFF099] via-[#FB923C] to-[#E11D48]',
    innerBg: 'from-[#C81D25] via-[#EA580C] to-[#991B1B]',
    shadow: 'shadow-[0_10px_34px_rgba(234,88,12,0.62)]',
    avatarRing: 'from-[#FFF7B0] via-[#FACC15] to-[#B91C1C]',
    badgeBg: 'from-[#FFF7B0] to-[#FB923C]',
    badgeText: 'text-[#7C2D12]',
    timerBg: 'bg-[#7F1D1D]/90',
    shimmer: 'via-[#FEF08A]/40',
  },
  4: {
    outerBorder: 'from-[#FEF08A] via-[#38BDF8] to-[#1D4ED8]',
    innerBg: 'from-[#1D4ED8] via-[#2563EB] to-[#172554]',
    shadow: 'shadow-[0_10px_36px_rgba(37,99,235,0.62)]',
    avatarRing: 'from-[#FFF7B0] via-[#60A5FA] to-[#1E3A8A]',
    badgeBg: 'from-[#FFF7B0] to-[#38BDF8]',
    badgeText: 'text-[#172554]',
    timerBg: 'bg-[#172554]/90',
    shimmer: 'via-[#BAE6FD]/38',
  },
  5: {
    outerBorder: 'from-[#FFF7B0] via-[#FACC15] to-[#EC4899]',
    innerBg: 'from-[#B45309] via-[#9333EA] to-[#BE123C]',
    shadow: 'shadow-[0_12px_40px_rgba(245,158,11,0.7)]',
    avatarRing: 'from-[#FFFBEB] via-[#FACC15] to-[#A855F7]',
    badgeBg: 'from-[#FFFBEB] via-[#FDE047] to-[#F59E0B]',
    badgeText: 'text-[#451A03]',
    timerBg: 'bg-[#4A044E]/90',
    shimmer: 'via-[#FFF7B0]/45',
  },
};

function formatCountdownLabel(remainingMs: number): string {
  const sec = Math.max(1, Math.ceil(remainingMs / 1000));
  if (sec <= 99) return `${sec}`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function GlobalRocketBanner({
  activeRockets,
  rocketSettings,
  currentRoomId,
  serverOffsetMs = 0,
  topOffsetPx = 10,
  onJoinRocketRoom,
  onOpenCurrentRoomRocket,
}: GlobalRocketBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const firstSeenRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, []);

  const adjustedNow = nowMs + serverOffsetMs;
  const ROCKET_BANNER_DISPLAY_MS = 3_000;

  // Show up to 2 live launched rocket banners for exact 3 seconds max across all rooms & users
  const liveFlying = activeRockets
    .filter((r) => {
      if (r.status !== 'launched' || r.endsAtMs <= adjustedNow || r.lootPoolRemaining < 1_000) {
        return false;
      }
      const launchStartMs = r.updatedAt?.toMillis?.() || r.launchedAtMs || 0;
      if (!launchStartMs) return false;
      const bannerEndsMs = Math.min(r.endsAtMs, launchStartMs + ROCKET_BANNER_DISPLAY_MS);
      if (bannerEndsMs <= adjustedNow) return false;
      const key = r.currentLaunchId || r.id;
      let firstSeen = firstSeenRef.current.get(key);
      if (!firstSeen) {
        firstSeen = nowMs;
        firstSeenRef.current.set(key, firstSeen);
        if (firstSeenRef.current.size > 50) {
          const cutoff = nowMs - 15_000;
          for (const [k, ts] of firstSeenRef.current.entries()) {
            if (ts < cutoff) firstSeenRef.current.delete(k);
          }
        }
      }
      return firstSeen + ROCKET_BANNER_DISPLAY_MS > nowMs;
    })
    .sort((a, b) => (b.launchedAtMs || 0) - (a.launchedAtMs || 0))
    .slice(0, 2);

  if (liveFlying.length === 0) return null;

  return (
    <div
      style={{ top: `${topOffsetPx}px` }}
      className="fixed left-1/2 -translate-x-1/2 z-[72] w-[calc(100%-16px)] max-w-xl flex flex-col gap-2 pointer-events-none transition-all duration-200"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {liveFlying.map((rocket) => {
          const level = Math.min(5, Math.max(1, rocket.rocketLevel || 1)) as RocketLevelNum;
          const cfg = getRocketLevelConfig(level, rocketSettings);
          const theme = ROCKET_BANNER_THEMES[level];
          const launchStartMs = rocket.updatedAt?.toMillis?.() || rocket.launchedAtMs || 0;
          const bannerEndsMs = Math.min(rocket.endsAtMs, launchStartMs + ROCKET_BANNER_DISPLAY_MS);
          const localSeen = firstSeenRef.current.get(rocket.currentLaunchId || rocket.id) ?? nowMs;
          const remainingMs = Math.max(
            0,
            Math.min(bannerEndsMs - adjustedNow, localSeen + ROCKET_BANNER_DISPLAY_MS - nowMs)
          );
          const progressPct = Math.max(
            0,
            Math.min(100, (remainingMs / ROCKET_BANNER_DISPLAY_MS) * 100)
          );
          const initial = (rocket.lastLauncherName || 'Y').trim().charAt(0).toUpperCase();
          const inSameRoom = currentRoomId === rocket.roomId;
          const timerLabel = formatCountdownLabel(Math.min(ROCKET_BANNER_DISPLAY_MS, remainingMs));

          return (
            <motion.div
              key={`rocket-patti-${rocket.currentLaunchId || rocket.id}`}
              initial={{ opacity: 0, x: 96, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -96, scale: 0.94 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto"
            >
              <button
                type="button"
                onClick={() => {
                  unlockRocketAudio();
                  if (inSameRoom && onOpenCurrentRoomRocket) {
                    onOpenCurrentRoomRocket();
                  } else {
                    onJoinRocketRoom(rocket.roomId);
                  }
                }}
                className={`group relative w-full text-left rounded-full p-[2px] bg-gradient-to-r ${theme.outerBorder} ${theme.shadow} active:scale-[0.99] transition`}
              >
                {/* Metallic Cosmic Patti Ribbon */}
                <div
                  className={`relative overflow-hidden rounded-full bg-gradient-to-r ${theme.innerBg} px-2.5 py-1.5 flex items-center justify-between gap-2`}
                >
                  {/* Animated Golden Shimmer Sweep */}
                  <motion.div
                    animate={{ x: ['-120%', '220%'] }}
                    transition={{
                      duration: level === 5 ? 1.35 : 1.75,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                    className={`pointer-events-none absolute inset-y-0 w-28 bg-gradient-to-r from-transparent ${theme.shimmer} to-transparent -skew-x-12`}
                  />

                  {/* Subtle twinkling cosmic stars along the ribbon */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 360 56"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
                    preserveAspectRatio="none"
                  >
                    <circle cx="74" cy="11" r="1.4" fill="#FFF7B0" />
                    <circle cx="152" cy="44" r="1.2" fill="#FEF08A" />
                    <circle cx="235" cy="10" r="1.6" fill="#FFFFFF" />
                    <path
                      d="M272 13L273.5 16.5L277 18L273.5 19.5L272 23L270.5 19.5L267 18L270.5 16.5L272 13Z"
                      fill="#FEF08A"
                    />
                    <path
                      d="M112 36L113.2 38.8L116 40L113.2 41.2L112 44L110.8 41.2L108 40L110.8 38.8L112 36Z"
                      fill="#FFFBEB"
                    />
                  </svg>

                  {/* Bottom Live Countdown Progress Strip */}
                  <div className="pointer-events-none absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-black/25 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#FFF7B0] via-[#FDE047] to-[#FB923C] transition-[width] duration-100 ease-linear"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  {/* Left: Launcher Avatar in Double Metallic Gold Ring + Level Crest */}
                  <div className="relative shrink-0">
                    <div
                      className={`w-10 h-10 rounded-full p-[2px] bg-gradient-to-b ${theme.avatarRing} shadow-[0_0_14px_rgba(253,224,71,0.75)]`}
                    >
                      {rocket.lastLauncherAvatar ? (
                        <img
                          src={rocket.lastLauncherAvatar}
                          alt={rocket.lastLauncherName}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full rounded-full bg-[#1E1035] flex items-center justify-center text-sm font-black text-[#FEF08A]">
                          {initial}
                        </div>
                      )}
                    </div>
                    <span
                      className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-gradient-to-r ${theme.badgeBg} ${theme.badgeText} text-[8px] font-black leading-none shadow-md whitespace-nowrap`}
                    >
                      LV.{level}
                    </span>
                  </div>

                  {/* Center: Room ID + Rocket About to Launch Copy (Matches Reference Video) */}
                  <div className="min-w-0 flex-1 pr-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs sm:text-[13px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] truncate">
                        Room ID:{rocket.roomNumber || rocket.roomTitle}
                      </span>
                      <span className="text-[10px] text-[#FFF7CC]/80 shrink-0" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[11px] font-extrabold text-[#FEF08A] truncate">
                        {cfg.name}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs font-extrabold text-[#FFF7CC] drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] truncate">
                      The rocket is about to launch ·{' '}
                      <span className="font-mono font-black text-[#FEF08A]">
                        {formatCompactCoins(rocket.lootPoolRemaining)}
                      </span>{' '}
                      Loot
                    </p>
                  </div>

                  {/* Right: Countdown Circle + Real Animated 5-Level Rocket Art + Golden Go CTA */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Crisp Live Countdown Badge (10 -> 9 -> ... -> 1) */}
                    <div
                      className={`min-w-[28px] h-7 px-1 rounded-full ${theme.timerBg} border-2 border-[#FEF08A] flex items-center justify-center shadow-[0_0_12px_rgba(254,240,138,0.65)]`}
                      title={`${timerLabel}s remaining`}
                    >
                      <span className="font-mono text-[11px] font-black text-[#FEF08A] leading-none tabular-nums">
                        {timerLabel}
                      </span>
                    </div>

                    {/* Flying 5-Level Metallic Rocket Artwork */}
                    <motion.div
                      animate={{ y: [2, -2.5, 2], rotate: [18, 24, 18] }}
                      transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-10 h-10 -my-1.5 flex items-center justify-center shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]"
                    >
                      <RocketShipArt level={level} size="badge" animated={false} className="w-9 h-10" />
                    </motion.div>

                    {/* Glossy Golden Go / Loot CTA */}
                    <span className="px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#FFF7B0] via-[#FACC15] to-[#EA8C00] border border-[#FFFBEB] text-[#5C1A00] text-xs font-black shadow-[0_3px_10px_rgba(92,26,0,0.45)] group-hover:brightness-110 transition">
                      {inSameRoom ? 'Loot' : 'Go'}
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
