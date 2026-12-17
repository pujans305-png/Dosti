import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronRight,
  Coins,
  Gift,
  HelpCircle,
  Settings,
  Sparkles,
  Star,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  claimRocketLoot,
  getNextRocketLevel,
  getRocketExpForLevel,
  getRocketLevelConfig,
} from '../lib/firestoreService';
import {
  getRocketRewardCards,
  ROCKET_LEVEL_VISUAL_THEMES,
  type RocketLevelNum,
  type RocketRewardTab,
} from '../lib/rocketRewards';
import {
  playRocketCountdownTick,
  playRocketLiftoffBoom,
  playRocketRewardFanfare,
  startRocketEngineRoar,
} from '../lib/rocketAudio';
import { formatCompactCoins } from '../lib/roomGiftCatalog';
import type {
  PublicProfile,
  RocketClaim,
  RocketContributor,
  RocketEvent,
  RocketSettings,
  UserPrivate,
} from '../types/yari';
import {
  RocketLaunchPadArt,
  RocketRankMedallion,
  RocketRewardIconArt,
  RocketShipArt,
} from './RocketArtwork';
import { UserAvatar } from './UserAvatar';

// ==================== 1. FULL-SCREEN 9->1 ROCKET COUNTDOWN & BLAST-OFF ====================

interface RocketLiftoffOverlayProps {
  rocket: RocketEvent | null;
  rocketSettings?: RocketSettings | null;
  onDismiss: () => void;
  onCountdownComplete: (rocket: RocketEvent) => void;
}

const STAR_STREAKS = [-165, -125, -85, -42, 8, 52, 92, 132, 168];
const RISING_COINS = [
  { x: -135, delay: 0.0, size: 24 },
  { x: -95, delay: 0.22, size: 28 },
  { x: -55, delay: 0.45, size: 22 },
  { x: -18, delay: 0.12, size: 26 },
  { x: 24, delay: 0.36, size: 24 },
  { x: 64, delay: 0.16, size: 28 },
  { x: 102, delay: 0.5, size: 22 },
  { x: 140, delay: 0.28, size: 26 },
];

export function RocketLiftoffOverlay({
  rocket,
  rocketSettings,
  onDismiss,
  onCountdownComplete,
}: RocketLiftoffOverlayProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [muted, setMuted] = useState(false);
  const [blastingOff, setBlastingOff] = useState(false);

  const lastTickSecRef = useRef<number>(-1);
  const completedLaunchRef = useRef<string>('');
  const stopEngineRef = useRef<(() => void) | null>(null);

  const launchId = rocket?.currentLaunchId || '';
  const lvl = (Math.min(5, Math.max(1, rocket?.rocketLevel || 1)) as RocketLevelNum);
  const cfg = getRocketLevelConfig(lvl, rocketSettings);
  const theme = ROCKET_LEVEL_VISUAL_THEMES[lvl];

  // Reset per launch
  useEffect(() => {
    if (!rocket || !launchId) return;
    setBlastingOff(false);
    setNowMs(Date.now());
    lastTickSecRef.current = -1;
  }, [rocket, launchId]);

  // Fast 100ms clock for crisp 9 -> 8 -> ... -> 1 countdown
  useEffect(() => {
    if (!rocket) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [rocket]);

  // Continuous Rocket Engine Thruster Roar while counting down
  useEffect(() => {
    if (!rocket || muted || blastingOff) {
      stopEngineRef.current?.();
      stopEngineRef.current = null;
      return;
    }
    const stop = startRocketEngineRoar(lvl);
    stopEngineRef.current = stop;
    return () => {
      stop();
      if (stopEngineRef.current === stop) {
        stopEngineRef.current = null;
      }
    };
  }, [rocket, launchId, lvl, muted, blastingOff]);

  const rawRemainingMs = rocket ? Math.max(0, rocket.endsAtMs - nowMs) : 0;
  // Cap displayed countdown cleanly to 9 -> 1 (matches the reference video 9..1 blastoff)
  const secondsLeft = rawRemainingMs > 0 ? Math.min(9, Math.ceil(rawRemainingMs / 1000)) : 0;

  // Play crisp countdown tick on every second transition 9 -> 8 -> ... -> 1
  useEffect(() => {
    if (!rocket || blastingOff) return;
    if (secondsLeft >= 1 && secondsLeft <= 9 && lastTickSecRef.current !== secondsLeft) {
      lastTickSecRef.current = secondsLeft;
      if (!muted) {
        playRocketCountdownTick(secondsLeft, lvl);
      }
    }
  }, [rocket, secondsLeft, lvl, muted, blastingOff]);

  // Trigger dramatic Liftoff Blast-Off at 0 -> then open Auto-Reward Popup!
  useEffect(() => {
    if (!rocket || !launchId) return;
    if (rawRemainingMs > 0) return;
    if (completedLaunchRef.current === launchId) return;

    completedLaunchRef.current = launchId;
    setBlastingOff(true);
    stopEngineRef.current?.();
    stopEngineRef.current = null;
    if (!muted) {
      playRocketLiftoffBoom(lvl);
    }

    const rocketSnapshot = rocket;
    const t = window.setTimeout(() => {
      onCountdownComplete(rocketSnapshot);
    }, 850);
    return () => window.clearTimeout(t);
  }, [rocket, launchId, rawRemainingMs, lvl, muted, onCountdownComplete]);

  const top1Contributor =
    rocket?.contributors && rocket.contributors.length > 0 ? rocket.contributors[0] : null;
  const top1Name = top1Contributor?.displayName || rocket?.lastLauncherName || 'Top 1';
  const top1Avatar = top1Contributor?.avatarUrl || rocket?.lastLauncherAvatar || '';

  return (
    <AnimatePresence>
      {rocket && (
        <motion.div
          key={`liftoff-${launchId}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[68] flex flex-col items-center justify-between py-12 px-4 overflow-hidden bg-gradient-to-b from-[#160718]/78 via-[#26110B]/74 to-[#3B1406]/82 backdrop-blur-[2px]"
        >
          {/* Radiant Cosmic Planet & Firestorm Glow */}
          <motion.div
            animate={{
              opacity: blastingOff ? [0.85, 1, 0] : [0.55, 0.85, 0.65],
              scale: blastingOff ? [1, 1.65] : [0.95, 1.08, 0.95],
            }}
            transition={{
              duration: blastingOff ? 0.75 : 2.2,
              repeat: blastingOff ? 0 : Infinity,
              ease: 'easeInOut',
            }}
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 62%, rgba(255,168,38,0.58) 0%, ${theme.glowRgba} 34%, rgba(35,10,32,0.55) 66%, rgba(8,4,16,0.88) 100%)`,
            }}
          />

          {/* Orbiting Cosmic Planet Silhouette behind Rocket */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 w-[340px] h-[340px] rounded-full opacity-35 blur-[1px]"
            style={{
              background: `radial-gradient(circle at 35% 30%, ${theme.primaryHex}88 0%, rgba(124,58,237,0.35) 48%, transparent 72%)`,
              boxShadow: `inset -24px -18px 60px rgba(0,0,0,0.65), 0 0 80px ${theme.glowRgba}`,
            }}
          />

          {/* Blazing Warp Speed Streaks */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {STAR_STREAKS.map((x, idx) => (
              <motion.div
                key={x}
                initial={{ x, y: -380, opacity: 0 }}
                animate={{ x, y: 460, opacity: [0, 0.95, 0] }}
                transition={{
                  duration: blastingOff ? 0.35 : 0.75,
                  repeat: Infinity,
                  delay: idx * 0.08,
                  ease: 'linear',
                }}
                className="absolute w-[2px] h-28 rounded-full bg-gradient-to-b from-transparent via-[#FDE047] to-transparent"
              />
            ))}
          </div>

          {/* Rising Golden Coin Shower around Igniting Rocket */}
          <div className="pointer-events-none absolute inset-0 flex items-end justify-center overflow-hidden">
            {RISING_COINS.map((coin, idx) => (
              <motion.div
                key={`rcoin-${idx}`}
                initial={{ x: coin.x, y: 40, opacity: 0, rotate: 0 }}
                animate={{
                  x: coin.x + (idx % 2 === 0 ? 22 : -22),
                  y: -520,
                  opacity: [0, 1, 1, 0],
                  rotate: [0, 180, 360],
                }}
                transition={{
                  duration: 1.9,
                  repeat: Infinity,
                  delay: coin.delay,
                  ease: 'easeOut',
                }}
                className="absolute bottom-6 flex items-center justify-center rounded-full bg-gradient-to-br from-[#FFF7B0] via-[#FACC15] to-[#D97706] border-2 border-[#FEF9C3] shadow-[0_0_16px_rgba(250,204,21,0.85)]"
                style={{ width: coin.size, height: coin.size }}
              >
                <span className="text-[11px] font-black text-[#78350F]">★</span>
              </motion.div>
            ))}
          </div>

          {/* Subtle Corner Sound & Dismiss Controls */}
          <div className="absolute top-16 right-4 z-20 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              aria-label={muted ? 'Unmute rocket launch sound' : 'Mute rocket launch sound'}
              className="w-9 h-9 rounded-full bg-black/45 border border-amber-300/40 text-amber-200 hover:text-white flex items-center justify-center backdrop-blur-md"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Hide countdown overlay"
              className="w-9 h-9 rounded-full bg-black/45 border border-white/25 text-white/80 hover:text-white flex items-center justify-center backdrop-blur-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* TOP: Winged Golden "Top 1" Crown Crest (Matches Reference Video!) */}
          <motion.div
            initial={{ y: -40, opacity: 0, scale: 0.85 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center pt-4"
          >
            <div className="relative flex items-center justify-center">
              {/* Ornate Golden Wings SVG behind Top 1 Avatar */}
              <svg
                aria-hidden="true"
                viewBox="0 0 280 120"
                className="w-[260px] h-[112px] drop-shadow-[0_6px_24px_rgba(245,158,11,0.75)]"
              >
                <defs>
                  <linearGradient id="yariTop1WingGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFBEB" />
                    <stop offset="35%" stopColor="#FDE047" />
                    <stop offset="70%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#9A3412" />
                  </linearGradient>
                  <linearGradient id="yariTop1RibbonRed" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#991B1B" />
                    <stop offset="50%" stopColor="#EA580C" />
                    <stop offset="100%" stopColor="#991B1B" />
                  </linearGradient>
                </defs>
                {/* Left Wing Feathers */}
                <path
                  d="M95 58 C65 22, 22 18, 6 24 C24 38, 42 44, 62 52 C38 48, 22 50, 14 58 C34 64, 54 66, 74 68 C52 72, 38 78, 30 86 C54 88, 76 84, 96 76 Z"
                  fill="url(#yariTop1WingGold)"
                  stroke="#FFF7B0"
                  strokeWidth="1.5"
                />
                {/* Right Wing Feathers */}
                <path
                  d="M185 58 C215 22, 258 18, 274 24 C256 38, 238 44, 218 52 C242 48, 258 50, 266 58 C246 64, 226 66, 206 68 C228 72, 242 78, 250 86 C226 88, 204 84, 184 76 Z"
                  fill="url(#yariTop1WingGold)"
                  stroke="#FFF7B0"
                  strokeWidth="1.5"
                />
                {/* Royal Crown on top */}
                <path
                  d="M118 22 L125 6 L140 16 L155 6 L162 22 Z"
                  fill="url(#yariTop1WingGold)"
                  stroke="#FFFBEB"
                  strokeWidth="1.5"
                />
                <circle cx="140" cy="14" r="3" fill="#EF4444" />
                {/* Glowing Golden Ring */}
                <circle
                  cx="140"
                  cy="56"
                  r="38"
                  fill="#271209"
                  stroke="url(#yariTop1WingGold)"
                  strokeWidth="5"
                />
                {/* Bottom Top 1 Ribbon */}
                <path
                  d="M84 82 L196 82 L188 106 L140 112 L92 106 Z"
                  fill="url(#yariTop1RibbonRed)"
                  stroke="#FDE047"
                  strokeWidth="2.2"
                />
              </svg>

              {/* Top 1 User Avatar centered inside Golden Ring */}
              <div className="absolute top-[19px] left-1/2 -translate-x-1/2 w-[68px] h-[68px] rounded-full overflow-hidden border-2 border-[#FFF7B0] shadow-inner">
                {top1Avatar ? (
                  <img
                    src={top1Avatar}
                    alt={top1Name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#7C2D12] to-[#1E1035] flex items-center justify-center text-xl font-black text-[#FEF08A]">
                    {top1Name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              {/* Crisp "Top 1" Label on Ribbon */}
              <span className="absolute bottom-[10px] left-1/2 -translate-x-1/2 text-sm font-black tracking-wide text-[#FFFBEB] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                Top 1
              </span>
            </div>

            <div className="mt-1 px-3 py-0.5 rounded-full bg-black/50 border border-amber-300/45 text-[11px] font-extrabold text-[#FEF08A] backdrop-blur-sm">
              {theme.badgeLabel} {cfg.name} · {top1Name}
            </div>
          </motion.div>

          {/* CENTER: Giant 3D Metallic Golden Countdown 9 -> 8 -> ... -> 1 */}
          <div className="relative z-10 flex items-center justify-center h-32">
            <AnimatePresence mode="wait">
              {secondsLeft > 0 ? (
                <motion.div
                  key={`sec-${secondsLeft}`}
                  initial={{ scale: 2.1, opacity: 0, y: -12 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.55, opacity: 0 }}
                  transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                  className="relative flex items-center justify-center"
                >
                  {/* Golden Shockwave Ring */}
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0.9 }}
                    animate={{ scale: 2.3, opacity: 0 }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    className="pointer-events-none absolute w-28 h-28 rounded-full border-4 border-[#FDE047]"
                  />
                  <span
                    className="font-black text-[96px] sm:text-[116px] leading-none select-none tracking-tighter bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] to-[#EA580C] bg-clip-text text-transparent"
                    style={{
                      filter:
                        'drop-shadow(0 6px 0 #7C2D12) drop-shadow(0 0 28px rgba(250,204,21,0.9))',
                    }}
                  >
                    {secondsLeft}
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key="liftoff-go"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: [1.15, 1.35], opacity: [1, 0] }}
                  transition={{ duration: 0.75 }}
                  className="text-4xl sm:text-5xl font-black tracking-widest uppercase bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] to-[#FB923C] bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(253,224,71,0.95)]"
                >
                  LIFTOFF!
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* BOTTOM -> SHOOTING UP: Giant 5-Level Igniting Rocket with Twin Blazing Exhaust */}
          <motion.div
            animate={
              blastingOff
                ? { y: -760, scale: [1.15, 0.9], opacity: [1, 1, 0] }
                : {
                    x:
                      secondsLeft <= 3
                        ? [-4, 4, -3, 3, -4, 2, 0]
                        : [-1.5, 1.5, -1, 1, 0],
                    y: [0, -6, 2, -4, 0],
                  }
            }
            transition={
              blastingOff
                ? { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
                : {
                    duration: secondsLeft <= 3 ? 0.25 : 0.6,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }
            }
            className="relative z-10 flex flex-col items-center pb-4"
          >
            {/* Fiery Booster Halo behind Rocket */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 w-64 h-64 rounded-full blur-2xl opacity-85"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,247,176,0.95) 0%, rgba(251,146,60,0.75) 45%, rgba(234,88,12,0) 75%)',
              }}
            />

            {/* Main 5-Level Metallic Rocket Art */}
            <RocketShipArt
              level={lvl}
              size="hero"
              animated
              className="w-56 h-64 sm:w-64 sm:h-72 drop-shadow-[0_0_38px_rgba(251,146,60,0.9)]"
            />

            {/* Twin Blazing Plasma Exhaust Columns */}
            <div className="pointer-events-none -mt-12 flex items-start justify-center gap-6">
              {[0, 1, 2].map((jet) => (
                <motion.div
                  key={jet}
                  animate={{
                    scaleY: blastingOff ? [1.2, 2.4] : [0.85, 1.35, 0.95, 1.25],
                    opacity: [0.85, 1, 0.8],
                  }}
                  transition={{
                    duration: 0.18 + jet * 0.04,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className={`${
                    jet === 1 ? 'w-12 h-32' : 'w-7 h-24'
                  } origin-top rounded-b-full bg-gradient-to-b from-[#FFFFFF] via-[#FDE047] via-45% to-transparent blur-[2px]`}
                />
              ))}
            </div>

            <p className="mt-2 text-xs font-extrabold text-[#FEF08A] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              Stay in room · Rewards drop automatically at 0!
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ==================== 2. AUTO-POPUP TEAL 5-LEVEL ROCKET REWARD MODAL (EXACT VIDEO UI) ====================

export interface RocketPersonalPayout {
  rewardCoins: number;
  rankPosition: number;
  rewardExp: number;
  loading?: boolean;
  error?: string | null;
}

interface RocketRewardResultModalProps {
  open: boolean;
  rocket: RocketEvent | null;
  rocketSettings?: RocketSettings | null;
  personalPayout: RocketPersonalPayout | null;
  onClose: () => void;
}

export function RocketRewardResultModal({
  open,
  rocket,
  rocketSettings,
  personalPayout,
  onClose,
}: RocketRewardResultModalProps) {
  const [claims, setClaims] = useState<RocketClaim[]>([]);
  const playedFanfareRef = useRef<string>('');

  const launchId = rocket?.currentLaunchId || '';
  const lvl = (Math.min(5, Math.max(1, rocket?.rocketLevel || 1)) as RocketLevelNum);
  const theme = ROCKET_LEVEL_VISUAL_THEMES[lvl];
  const cfg = getRocketLevelConfig(lvl, rocketSettings);

  // Live subscribe to everyone in the room who received rewards for this Rocket launch
  useEffect(() => {
    if (!open || !launchId) {
      setClaims([]);
      return;
    }
    const q = query(
      collection(db, 'rocket_claims'),
      where('launchId', '==', launchId),
      limit(60)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as RocketClaim)
          .sort((a, b) => (b.rewardCoins || 0) - (a.rewardCoins || 0));
        setClaims(rows);
      },
      () => setClaims([])
    );
    return () => unsub();
  }, [open, launchId]);

  // Play celebratory coin fanfare when the user's payout arrives
  useEffect(() => {
    if (!open || !launchId || !personalPayout || personalPayout.loading) return;
    if (playedFanfareRef.current === launchId) return;
    playedFanfareRef.current = launchId;
    playRocketRewardFanfare((personalPayout.rankPosition || 0) > 0);
  }, [open, launchId, personalPayout]);

  // Build Top 1-3 showcase rows merged with actual claim data so Top 1, Top 2, Top 3 ALWAYS appear at top
  const contributors = useMemo(
    () => (Array.isArray(rocket?.contributors) ? rocket!.contributors.slice(0, 3) : []),
    [rocket]
  );

  const claimsByUid = useMemo(() => {
    const map = new Map<string, RocketClaim>();
    for (const c of claims) {
      map.set(c.uid, c);
    }
    return map;
  }, [claims]);

  const topWinnerRows = useMemo(() => {
    const rankCoins = [theme.top1Coins, theme.top2Coins, theme.top3Coins];
    return contributors.map((contrib, idx) => {
      const rank = (idx + 1) as 1 | 2 | 3;
      const actual = claimsByUid.get(contrib.uid);
      const displayCoins = actual?.rewardCoins || Math.min(cfg.maxClaim, rankCoins[idx] || cfg.maxClaim);
      return {
        rank,
        uid: contrib.uid,
        name: contrib.displayName,
        avatar: contrib.avatarUrl,
        coins: displayCoins,
        exp: actual?.rewardExp || theme.top3ExpReward,
        itemDays: theme.itemDays,
        hasEntryRide: rank === 1,
        hasFrame: rank === 1 || rank === 2,
      };
    });
  }, [contributors, claimsByUid, theme, cfg.maxClaim]);

  const topUids = useMemo(() => new Set(topWinnerRows.map((r) => r.uid)), [topWinnerRows]);
  const otherRoomClaims = useMemo(
    () => claims.filter((c) => !topUids.has(c.uid)),
    [claims, topUids]
  );

  const totalRecipients = Math.max(
    claims.length,
    topWinnerRows.length + otherRoomClaims.length,
    rocket?.lootClaimsCount || 0
  );

  const myRank = personalPayout?.rankPosition || 0;
  const myCoins = personalPayout?.rewardCoins || 0;
  const myExp = personalPayout?.rewardExp || 0;

  return (
    <AnimatePresence>
      {open && rocket && (
        <motion.div
          key={`reward-modal-${launchId}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/72 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.84, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 18 }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[385px] max-h-[82vh] flex flex-col rounded-[26px] bg-gradient-to-b from-[#0E5664]/98 via-[#0A3E4A]/98 to-[#062730]/99 border-2 border-[#53F6F0]/65 shadow-[0_24px_80px_rgba(14,165,165,0.45)] text-white overflow-visible"
          >
            {/* Top Centered Metallic Teal Header Notch (Matches Video 00:20!) */}
            <div className="relative -mt-4 mx-auto px-7 py-1.5 rounded-2xl bg-gradient-to-b from-[#1EA8B6] via-[#0F6E7D] to-[#0A4A57] border-2 border-[#7AFBF5] shadow-[0_6px_22px_rgba(83,246,240,0.45)] flex items-center gap-2">
              <RocketShipArt level={lvl} size="badge" animated={false} className="w-6 h-6 -my-1" />
              <span className="text-base font-black tracking-wide text-white drop-shadow">
                Reward
              </span>
              <span className="px-1.5 py-0.5 rounded-md bg-black/35 text-[10px] font-black text-[#FEF08A]">
                {theme.badgeLabel}
              </span>
            </div>

            {/* Close X Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reward popup"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-cyan-100 flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Personal Reward Highlight Section */}
            <div className="px-5 pt-4 pb-3 text-center space-y-3">
              <p className="text-xs font-bold text-[#CFFAFE]/90">
                You&apos;ve got rewards below
              </p>

              {personalPayout?.loading ? (
                <div className="mx-auto w-28 h-28 rounded-2xl bg-[#0C4E5C]/80 border border-[#53F6F0]/45 flex flex-col items-center justify-center gap-2 animate-pulse">
                  <Sparkles className="w-6 h-6 text-[#FDE047] animate-spin" />
                  <span className="text-[11px] font-bold text-cyan-100">Settling...</span>
                </div>
              ) : myCoins > 0 ? (
                <div className="flex items-center justify-center gap-2.5 flex-wrap">
                  {/* Main Coin Reward Tile */}
                  <motion.div
                    initial={{ scale: 0.75, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                    className="w-[104px] rounded-2xl bg-gradient-to-b from-[#126273] to-[#0A3F4C] border border-[#67E8F9]/60 p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex flex-col items-center gap-1"
                  >
                    <RocketRewardIconArt kind="coins" level={lvl} />
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#D97706] text-[#5C1A00] text-[8px] font-black flex items-center justify-center">
                        ★
                      </span>
                      <span className="font-mono text-xs font-black text-[#FEF08A] tabular-nums">
                        {myCoins.toLocaleString()}
                      </span>
                    </div>
                  </motion.div>

                  {/* Top 1-3 Exclusive 15 Times EXP Tile */}
                  {myRank > 0 && myExp > 0 && (
                    <motion.div
                      initial={{ scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.08, type: 'spring', stiffness: 320, damping: 20 }}
                      className="w-[104px] rounded-2xl bg-gradient-to-b from-[#126273] to-[#0A3F4C] border border-[#FB923C]/70 p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex flex-col items-center gap-1"
                    >
                      <RocketRewardIconArt kind="exp" level={lvl} />
                      <span className="text-[9px] font-extrabold text-[#FDE68A] leading-none">
                        15 Times EXP
                      </span>
                      <span className="font-mono text-[11px] font-black text-[#FB923C] tabular-nums">
                        {myExp.toLocaleString()}
                      </span>
                    </motion.div>
                  )}

                  {/* Top 1-2 Frame / Ride Days Tile */}
                  {(myRank === 1 || myRank === 2) && (
                    <motion.div
                      initial={{ scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.14, type: 'spring', stiffness: 320, damping: 20 }}
                      className="w-[104px] rounded-2xl bg-gradient-to-b from-[#126273] to-[#0A3F4C] border border-[#53F6F0]/60 p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex flex-col items-center gap-1"
                    >
                      <RocketRewardIconArt kind="frame" level={lvl} />
                      <span className="text-[10px] font-black text-[#FEF08A]">
                        X {theme.itemDays} Days
                      </span>
                    </motion.div>
                  )}
                </div>
              ) : (
                <div className="mx-auto max-w-[260px] rounded-2xl bg-[#093844]/85 border border-cyan-300/25 px-4 py-3 text-xs text-cyan-100/85">
                  {personalPayout?.error || 'All coins from this launch were claimed!'}
                </div>
              )}

              {/* Recipient Count Divider */}
              <div className="flex items-center justify-center gap-2 pt-1 text-[11px] font-bold text-[#A5F3FC]">
                <span className="text-[#53F6F0]">◆</span>
                <span>
                  {totalRecipients} {totalRecipients === 1 ? 'person' : 'person'} received reward
                </span>
                <span className="text-[#53F6F0]">◆</span>
              </div>
            </div>

            {/* Scrollable Winner Breakdown List (TOP 1, TOP 2, TOP 3 + All Room Members) */}
            <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-2.5">
              {/* TOP 1, TOP 2, TOP 3 Rows */}
              {topWinnerRows.map((winner) => {
                const badgeStyle =
                  winner.rank === 1
                    ? 'from-[#FDE047] via-[#F59E0B] to-[#D97706] text-[#451A03]'
                    : winner.rank === 2
                      ? 'from-[#E0F2FE] via-[#7DD3FC] to-[#0284C7] text-[#082F49]'
                      : 'from-[#FDBA74] via-[#EA580C] to-[#9A3412] text-white';

                return (
                  <div
                    key={`top-${winner.rank}-${winner.uid}`}
                    className="rounded-2xl bg-[#073440]/85 border border-[#53F6F0]/25 p-2.5 flex items-center gap-2.5"
                  >
                    {/* Left: Avatar + Name + TOP1/2/3 Pill */}
                    <div className="flex items-center gap-2.5 min-w-0 w-[132px] shrink-0">
                      <UserAvatar
                        name={winner.name}
                        avatarUrl={winner.avatar}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-white truncate">
                          {winner.name}
                        </p>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded-md bg-gradient-to-r ${badgeStyle} text-[9px] font-black tracking-wide shadow`}
                        >
                          TOP{winner.rank}
                        </span>
                      </div>
                    </div>

                    {/* Right: Horizontally Scrollable Reward Tiles */}
                    <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {/* Coins Tile */}
                      <div className="shrink-0 w-[76px] rounded-xl bg-[#0D4D5C]/90 border border-[#53F6F0]/35 px-1.5 py-1.5 flex flex-col items-center">
                        <div className="scale-75 -my-1.5">
                          <RocketRewardIconArt kind="coins" level={lvl} />
                        </div>
                        <span className="font-mono text-[10px] font-black text-[#FEF08A] tabular-nums mt-0.5">
                          {winner.coins.toLocaleString()}
                        </span>
                      </div>

                      {/* 15 Times EXP Tile */}
                      <div className="shrink-0 w-[80px] rounded-xl bg-[#0D4D5C]/90 border border-[#FB923C]/45 px-1.5 py-1.5 flex flex-col items-center">
                        <div className="scale-75 -my-1.5">
                          <RocketRewardIconArt kind="exp" level={lvl} />
                        </div>
                        <span className="text-[8px] font-bold text-amber-200 leading-none">
                          15 Times EXP
                        </span>
                        <span className="font-mono text-[10px] font-black text-[#FDE047] tabular-nums">
                          {winner.exp.toLocaleString()}
                        </span>
                      </div>

                      {/* Frame X Days Tile (Top 1 & Top 2) */}
                      {winner.hasFrame && (
                        <div className="shrink-0 w-[72px] rounded-xl bg-[#0D4D5C]/90 border border-[#53F6F0]/35 px-1.5 py-1.5 flex flex-col items-center">
                          <div className="scale-75 -my-1.5">
                            <RocketRewardIconArt kind="frame" level={lvl} />
                          </div>
                          <span className="text-[9px] font-black text-[#FEF08A] mt-0.5">
                            X {winner.itemDays} Days
                          </span>
                        </div>
                      )}

                      {/* Entry Ride X Days Tile (Top 1) */}
                      {winner.hasEntryRide && (
                        <div className="shrink-0 w-[72px] rounded-xl bg-[#0D4D5C]/90 border border-[#FDE047]/45 px-1.5 py-1.5 flex flex-col items-center">
                          <div className="scale-75 -my-1.5">
                            <RocketRewardIconArt kind="entry" level={lvl} />
                          </div>
                          <span className="text-[9px] font-black text-[#FEF08A] mt-0.5">
                            X {winner.itemDays} Days
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* All Other Room Recipients */}
              {otherRoomClaims.map((claim) => (
                <div
                  key={claim.id}
                  className="rounded-2xl bg-[#073440]/65 border border-white/10 px-3 py-2 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      name={claim.userName}
                      avatarUrl={claim.userAvatar}
                      size="sm"
                    />
                    <p className="text-xs font-bold text-white truncate">
                      {claim.userName}
                    </p>
                  </div>
                  <div className="shrink-0 w-[78px] rounded-xl bg-[#0D4D5C]/90 border border-[#53F6F0]/30 px-1.5 py-1.5 flex flex-col items-center">
                    <div className="scale-75 -my-1.5">
                      <RocketRewardIconArt kind="coins" level={lvl} />
                    </div>
                    <span className="font-mono text-[10px] font-black text-[#FEF08A] tabular-nums mt-0.5">
                      {claim.rewardCoins.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}

              {topWinnerRows.length === 0 && otherRoomClaims.length === 0 && (
                <div className="py-6 text-center text-xs text-cyan-200/70">
                  Distributing Lv.{lvl} Rocket rewards to everyone in the room...
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ==================== 2. SCI-FI 5-LEVEL ROCKET STUDIO MODAL (EXACT VIDEO UI) ====================

interface RoomRocketModalProps {
  open: boolean;
  onClose: () => void;
  roomId: string;
  profile: PublicProfile;
  userPrivate: UserPrivate;
  rocket: RocketEvent | null;
  rocketSettings?: RocketSettings | null;
  isAdmin?: boolean;
  onOpenWallet: () => void;
  onOpenGiftDrawer: () => void;
  onOpenRocketAdmin?: () => void;
  onToast: (msg: string) => void;
}

const LEVELS_DESC: RocketLevelNum[] = [5, 4, 3, 2, 1];

const REWARD_TABS: { id: RocketRewardTab; label: string }[] = [
  { id: 'top1', label: 'TOP1' },
  { id: 'top2', label: 'TOP2' },
  { id: 'top3', label: 'TOP3' },
  { id: 'in_room', label: 'IN ROOM' },
];

function formatHmsCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')} : ${String(m).padStart(2, '0')} : ${String(s).padStart(2, '0')}`;
}

function getMsUntilUtcMidnight(nowMs: number): number {
  const d = new Date(nowMs);
  const next = new Date(d);
  next.setHours(24, 0, 0, 0);
  return Math.max(0, next.getTime() - nowMs);
}

export function RoomRocketModal({
  open,
  onClose,
  roomId,
  profile,
  userPrivate,
  rocket,
  rocketSettings,
  isAdmin = false,
  onOpenWallet,
  onOpenGiftDrawer,
  onOpenRocketAdmin,
  onToast,
}: RoomRocketModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claims, setClaims] = useState<RocketClaim[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wonInfo, setWonInfo] = useState<{ coins: number; exp: number; rank: number } | null>(null);
  const [rewardTab, setRewardTab] = useState<RocketRewardTab>('top1');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showRecordModal, setShowRecordModal] = useState(false);

  const isFlying =
    Boolean(rocket) &&
    rocket!.status === 'launched' &&
    nowMs < rocket!.endsAtMs &&
    rocket!.lootPoolRemaining >= 1_000;

  const activeLevel: RocketLevelNum = !rocket
    ? 1
    : isFlying
      ? ((rocket.rocketLevel || 1) as RocketLevelNum)
      : rocket.status === 'charging'
        ? ((rocket.rocketLevel || 1) as RocketLevelNum)
        : (getNextRocketLevel(rocket.rocketLevel || 1) as RocketLevelNum);

  const [selectedLevel, setSelectedLevel] = useState<RocketLevelNum>(activeLevel);

  // Sync preview level to active room rocket level when modal opens
  useEffect(() => {
    if (open) {
      setSelectedLevel(activeLevel);
      setError(null);
      setWonInfo(null);
    }
  }, [open, activeLevel]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const currentLaunchId = rocket?.currentLaunchId || '';

  useEffect(() => {
    if (!open || !currentLaunchId) {
      setClaims([]);
      return;
    }
    const q = query(
      collection(db, 'rocket_claims'),
      where('launchId', '==', currentLaunchId),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as RocketClaim)
          .sort((a, b) => (b.claimedAt?.toMillis() ?? 0) - (a.claimedAt?.toMillis() ?? 0));
        setClaims(list);
      },
      () => setClaims([])
    );
    return unsub;
  }, [open, currentLaunchId]);

  const activeCfg = getRocketLevelConfig(activeLevel, rocketSettings);
  const viewTheme = ROCKET_LEVEL_VISUAL_THEMES[selectedLevel];
  const viewCfg = getRocketLevelConfig(selectedLevel, rocketSettings);

  // Fuel percentage for the currently active room rocket (or 100% if viewing an already cleared level / 0% for future locked level)
  const currentFuel = rocket && rocket.status === 'charging' ? rocket.fuelCoins : 0;
  const activeFuelPct = isFlying
    ? 100
    : Math.min(100, Math.round((currentFuel / Math.max(1, activeCfg.targetCoins)) * 100));

  const displayFuelPct =
    selectedLevel === activeLevel
      ? activeFuelPct
      : selectedLevel < activeLevel
        ? 100
        : 0;

  // Live cycle contributors (Top 1, Top 2, Top 3 gift senders for this rocket)
  const contributors: RocketContributor[] = useMemo(() => {
    if (!rocket) return [];
    const showContributors = isFlying || rocket.status === 'charging';
    if (!showContributors || !Array.isArray(rocket.contributors)) return [];
    return [...rocket.contributors].sort((a, b) => b.coins - a.coins);
  }, [rocket, isFlying]);

  const top1 = contributors[0] ?? null;
  const top2 = contributors[1] ?? null;
  const top3 = contributors[2] ?? null;
  const myRankIdx = contributors.findIndex((c) => c.uid === profile.uid);
  const myRank = myRankIdx >= 0 ? myRankIdx + 1 : 0;
  const isMyRankTop3 = myRank >= 1 && myRank <= 3;

  const rewardCards = useMemo(
    () => getRocketRewardCards(selectedLevel, rewardTab, rocketSettings),
    [selectedLevel, rewardTab, rocketSettings]
  );

  const myClaim = claims.find((c) => c.uid === profile.uid) ?? null;

  if (!open) return null;

  const countdownLabel = isFlying ? 'Loot countdown' : 'Reset countdown';
  const countdownValue = isFlying
    ? formatHmsCountdown(Math.max(0, rocket!.endsAtMs - nowMs))
    : formatHmsCountdown(getMsUntilUtcMidnight(nowMs));

  const activeTop3Exp = getRocketExpForLevel(activeLevel);

  const handleClaim = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await claimRocketLoot({ profile, roomId });
      setWonInfo({
        coins: res.rewardCoins,
        exp: res.rewardExp,
        rank: res.rankPosition,
      });
      if (res.rankPosition > 0 && res.rewardExp > 0) {
        onToast(
          `🏆 TOP #${res.rankPosition} REWARD! +${res.rewardCoins.toLocaleString()} Coins & +${res.rewardExp.toLocaleString()} EXP added to your Level!`
        );
      } else {
        onToast(
          `🪙 Looted +${res.rewardCoins.toLocaleString()} DOSTI Coins from Lv.${activeLevel} Rocket!`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim reward right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#020E16]/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-[440px] max-h-[95vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-gradient-to-b from-[#062130]/95 via-[#072B3B]/96 to-[#041822]/98 border border-[#38E8E2]/45 shadow-[0_24px_90px_rgba(0,0,0,0.9)] text-white"
      >
        {/* Subtle Ambient Cyan & Level Radial Glow */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-72 opacity-55"
          style={{
            background: `radial-gradient(circle at 50% 38%, ${viewTheme.glowRgba} 0%, rgba(12,74,94,0.28) 48%, transparent 78%)`,
          }}
        />

        {/* ==================== TOP STAGE AREA (LEFT RAIL + HERO ROCKET + RIGHT ENERGY TUBE) ==================== */}
        <div className="relative pt-3 pb-2 px-3">
          {/* Top Bar Controls: Left (?, Record>) — Right (Admin, Close) */}
          <div className="relative z-20 flex items-start justify-between">
            <div className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => setShowRulesModal(true)}
                aria-label="Rocket rules"
                className="w-9 h-9 rounded-full bg-[#0A4958]/85 border border-[#53F6F0]/65 flex items-center justify-center text-[#A5F3FC] hover:text-white shadow-[0_0_14px_rgba(83,246,240,0.3)] transition active:scale-95"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowRecordModal(true)}
                className="-ml-3 pl-3 pr-2.5 h-7 rounded-r-full bg-gradient-to-r from-[#0F7E8E] to-[#0A5362] border-y border-r border-[#53F6F0]/65 text-[11px] font-extrabold text-white flex items-center gap-0.5 shadow-md hover:brightness-110 active:scale-95 transition whitespace-nowrap"
              >
                <span>Record</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#A5F3FC]" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {isAdmin && onOpenRocketAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRocketAdmin();
                  }}
                  className="h-9 px-2.5 rounded-full bg-[#0A4958]/85 border border-[#FDE047]/60 text-[#FEF08A] text-[11px] font-extrabold flex items-center gap-1 hover:brightness-110 transition"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close rocket modal"
                className="w-9 h-9 rounded-full bg-black/45 border border-white/20 text-cyan-100 hover:text-white flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3-Column Stage: [Left LV.5..LV.1 Rail] — [Center Animated Rocket & Pad] — [Right Energy Tube] */}
          <div className="relative z-10 mt-1 grid grid-cols-[62px_1fr_52px] items-center gap-1">
            {/* LEFT VERTICAL 5-LEVEL ROCKET SELECTOR RAIL */}
            <div className="flex flex-col items-center gap-1.5 py-1">
              {LEVELS_DESC.map((lvl) => {
                const t = ROCKET_LEVEL_VISUAL_THEMES[lvl];
                const isSelected = selectedLevel === lvl;
                const isRoomActive = activeLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSelectedLevel(lvl)}
                    className={`relative w-[56px] rounded-xl pt-1 pb-1 px-1 flex flex-col items-center transition-all active:scale-95 border ${
                      isSelected
                        ? 'bg-[#0C5060]/95 border-[#53F6F0] shadow-[0_0_16px_rgba(83,246,240,0.45)] scale-105'
                        : 'bg-[#072633]/75 border-cyan-300/20 opacity-80 hover:opacity-100'
                    }`}
                  >
                    {isRoomActive && (
                      <span
                        className="absolute -top-1 -right-1 px-1 py-0.2 rounded bg-[#FDE047] text-[#1A0D02] text-[7px] font-black leading-tight shadow"
                        title="Current Active Room Rocket"
                      >
                        NOW
                      </span>
                    )}
                    <RocketShipArt
                      level={lvl}
                      size="thumb"
                      animated={false}
                      className="w-9 h-9"
                    />
                    <span
                      className="mt-0.5 w-full rounded text-center text-[9px] font-black tracking-tight text-white py-0.5 leading-none"
                      style={{ background: t.pillBg }}
                    >
                      {t.badgeLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* CENTER HERO ANIMATED ROCKET & HOLOGRAPHIC LAUNCH PAD */}
            <div className="relative flex flex-col items-center justify-end min-h-[250px] pt-2">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`hero-rocket-${selectedLevel}`}
                  initial={{ opacity: 0, y: 36, scale: 0.86 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -28, scale: 0.9 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-10 flex flex-col items-center"
                >
                  {/* Floating Hover Bobbing Animation */}
                  <motion.div
                    animate={{ y: [0, -10, 0] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="relative"
                  >
                    <RocketShipArt
                      level={selectedLevel}
                      size="hero"
                      animated
                      className="w-44 h-52 sm:w-48 sm:h-56 drop-shadow-[0_12px_32px_rgba(0,0,0,0.6)]"
                    />
                  </motion.div>
                </motion.div>
              </AnimatePresence>

              {/* Glowing Holographic Launch Platform */}
              <RocketLaunchPadArt level={selectedLevel} />
            </div>

            {/* RIGHT VERTICAL GLASS ENERGY PROGRESS TUBE */}
            <div className="flex flex-col items-center justify-end self-stretch pb-3">
              <div className="relative w-7 h-44 rounded-full bg-gradient-to-b from-white/15 via-cyan-950/55 to-black/60 border border-cyan-300/45 p-1 flex flex-col justify-end overflow-hidden shadow-inner">
                {/* Liquid Plasma Fill */}
                <motion.div
                  initial={false}
                  animate={{ height: `${Math.max(displayFuelPct > 0 ? 10 : 0, displayFuelPct)}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  className="w-full rounded-full"
                  style={{
                    background: `linear-gradient(180deg, #A5F3FC 0%, ${viewTheme.primaryHex} 50%, ${viewTheme.secondaryHex} 100%)`,
                    boxShadow: `0 0 14px ${viewTheme.glowRgba}`,
                  }}
                />
                {/* Glass Highlight Line */}
                <div className="pointer-events-none absolute top-2 bottom-2 left-1.5 w-1 rounded-full bg-white/25" />
              </div>

              {/* Glowing Cyan % Pill + Iridescent Crystal Sphere (matches video bottom-right orb!) */}
              <div className="-mt-4 relative z-10 flex flex-col items-center">
                <span className="px-2 py-0.5 rounded-md bg-[#0E7490] border border-[#67E8F9]/85 font-mono tabular-nums text-[10px] font-black text-white shadow-[0_2px_10px_rgba(34,211,238,0.65)] mb-0.5">
                  {displayFuelPct}%
                </span>
                <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-b from-[#CFFAFE] via-[#22D3EE] to-[#0E7490] shadow-[0_0_20px_rgba(34,211,238,0.75)]">
                  <div className="w-full h-full rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFFFFF_0%,#67E8F9_35%,#0E7490_75%,#042F3E_100%)]" />
                </div>
              </div>
            </div>
          </div>

          {/* RESET / LOOT COUNTDOWN STRIP (Exact Video Placement) */}
          <div className="mt-1 flex items-center justify-center gap-2 text-xs font-bold text-cyan-100/95">
            <Timer className="w-3.5 h-3.5 text-[#53F6F0]" />
            <span>{countdownLabel}</span>
            <span className="font-mono tabular-nums font-black text-white tracking-wider">
              {countdownValue}
            </span>
          </div>

          {/* COMPACT LIVE FUEL & ACTION BAR */}
          <div className="mt-2.5 px-1 space-y-2">
            {error && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/50 text-xs text-rose-100 text-center">
                {error}
              </div>
            )}

            {isFlying && rocket ? (
              <div className="rounded-2xl bg-[#073644]/90 border border-[#FDE047]/65 p-3 space-y-2.5 shadow-[0_0_24px_rgba(250,204,21,0.2)]">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-extrabold text-[#FEF08A] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                    LV.{activeLevel} Rocket Loot LIVE!
                  </span>
                  <span className="font-mono tabular-nums font-bold text-cyan-100">
                    {formatCompactCoins(rocket.lootPoolRemaining)} / {formatCompactCoins(rocket.lootPoolTotal)} left
                  </span>
                </div>

                {myClaim || wonInfo ? (
                  <div className="px-3 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-100 text-xs font-extrabold flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>
                      Claimed +{(myClaim?.rewardCoins || wonInfo?.coins || 0).toLocaleString()} Coins
                      {(myClaim?.rewardExp || wonInfo?.exp || 0) > 0
                        ? ` & +${(myClaim?.rewardExp || wonInfo?.exp || 0).toLocaleString()} EXP (Top #${myClaim?.rankPosition || wonInfo?.rank})!`
                        : '!'}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleClaim()}
                    className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#FB923C] text-[#1A0D02] font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_6px_24px_rgba(250,204,21,0.45)] active:scale-[0.98] transition disabled:opacity-60"
                  >
                    <Gift className="w-4 h-4" />
                    <span>
                      {busy
                        ? 'Claiming Reward...'
                        : isMyRankTop3
                          ? `CLAIM TOP #${myRank} (+${formatCompactCoins(activeTop3Exp)} EXP + COINS)`
                          : `LOOT IN-ROOM COINS (${formatCompactCoins(activeCfg.minClaim)}–${formatCompactCoins(activeCfg.maxClaim)})`}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#07303D]/90 border border-[#38E8E2]/35 px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-cyan-200 truncate">
                    Active {ROCKET_LEVEL_VISUAL_THEMES[activeLevel].badgeLabel} Fuel:{' '}
                    <span className="font-mono tabular-nums text-white font-extrabold">
                      {formatCompactCoins(currentFuel)}
                    </span>{' '}
                    / {formatCompactCoins(activeCfg.targetCoins)}
                  </p>
                  <p className="text-[10px] text-amber-200/90 truncate mt-0.5">
                    {isMyRankTop3
                      ? `You are TOP #${myRank} — Eligible for +${formatCompactCoins(activeTop3Exp)} EXP!`
                      : `Top 1–3 gift senders win +${formatCompactCoins(activeTop3Exp)} EXP on launch`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenGiftDrawer}
                  className="shrink-0 min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] via-[#14B8A6] to-[#22D3EE] text-[#031A24] font-black text-xs flex items-center gap-1.5 shadow-[0_4px_16px_rgba(20,184,166,0.45)] active:scale-95 transition whitespace-nowrap"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>Send Gift</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ==================== SECTION 1: SCI-FI BEVELED "REWARD" PANEL ==================== */}
        <div className="px-3 pb-3">
          <div className="relative rounded-2xl bg-gradient-to-b from-[#0A4654]/95 via-[#073440]/96 to-[#062732]/98 border border-[#3FE8E0]/55 shadow-[inset_0_1px_0_rgba(165,243,252,0.3)] pt-3 pb-3.5 px-3">
            {/* Centered Sci-Fi Trapezoid "Reward" Header Banner with Luminous Side Wings */}
            <div className="flex items-center justify-center gap-2 -mt-6 mb-2.5">
              <span className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-[#53F6F0]/70 to-[#53F6F0]" />
              <div className="px-9 py-1 rounded-b-2xl rounded-t-md bg-gradient-to-b from-[#137486] to-[#073E4B] border border-[#67E8F9]/85 shadow-[0_4px_16px_rgba(34,211,238,0.35)]">
                <h3 className="text-sm font-black tracking-wide text-white text-center">
                  Reward
                </h3>
              </div>
              <span className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-[#53F6F0]/70 to-[#53F6F0]" />
            </div>

            {/* TOP1 | TOP2 | TOP3 | IN ROOM Tab Switcher */}
            <div className="grid grid-cols-4 border-b border-cyan-300/20 mb-3">
              {REWARD_TABS.map((tab) => {
                const active = rewardTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRewardTab(tab.id)}
                    className={`relative min-h-[38px] text-xs font-extrabold tracking-wide transition whitespace-nowrap ${
                      active ? 'text-[#53F6F0]' : 'text-cyan-100/70 hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {active && (
                      <span className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-[#53F6F0] shadow-[0_0_8px_#53F6F0]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Horizontal Scrollable Reward Cards */}
            <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1.5 scrollbar-none">
              {rewardCards.map((card) => (
                <div
                  key={card.id}
                  className="relative w-[112px] sm:w-[118px] shrink-0 rounded-xl bg-gradient-to-b from-[#0C4F5E]/90 via-[#083844]/95 to-[#062730] border border-[#3FE8E0]/35 overflow-hidden flex flex-col justify-between"
                >
                  {/* Top Possibility Banner (Ship Card Only: 8% / 15% / 30% / 45% / 50%) */}
                  {card.possibilityLabel && (
                    <div className="w-full py-0.5 px-1 bg-gradient-to-r from-[#C27803] via-[#F59E0B] to-[#C27803] text-center text-[10px] font-black text-white leading-tight">
                      {card.possibilityLabel}
                    </div>
                  )}

                  {/* Artwork & Sub-label / Stars */}
                  <div className="px-2 pt-2.5 pb-1.5 flex-1 flex flex-col items-center justify-center">
                    <RocketRewardIconArt kind={card.kind} level={selectedLevel} />

                    {card.subLabel && (
                      <p className="mt-1 text-[10px] font-bold text-cyan-100/90 text-center leading-tight whitespace-nowrap">
                        {card.subLabel}
                      </p>
                    )}

                    {card.stars && card.stars > 0 && (
                      <div className="mt-1 flex items-center justify-center gap-0.5">
                        {Array.from({ length: card.stars }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="w-2.5 h-2.5 fill-[#FDE047] text-[#F59E0B]"
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Bottom Value Ribbon */}
                  <div className="w-full py-1.5 px-1.5 bg-[#04212B]/90 border-t border-cyan-300/20 flex items-center justify-center gap-1">
                    {card.kind === 'ship' && (
                      <span className="inline-flex w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#D97706] items-center justify-center text-[8px] text-[#451A03] font-black shrink-0">
                        $
                      </span>
                    )}
                    <span
                      className={`font-mono tabular-nums text-[11px] font-extrabold truncate ${
                        card.kind === 'ship'
                          ? 'text-[#FDE047]'
                          : card.kind === 'exp'
                            ? 'text-[#FED7AA]'
                            : 'text-white'
                      }`}
                    >
                      {card.valueLabel}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Subtle Info Note Clarifying EXP Exclusivity */}
            <div className="mt-2 flex items-center justify-between text-[10px] text-cyan-200/80">
              <span>
                {rewardTab === 'in_room'
                  ? 'In-Room listeners receive Coins only (EXP is Top 1–3 exclusive).'
                  : `LV.${selectedLevel} ${rewardTab.toUpperCase()} receives +${viewTheme.top3ExpReward.toLocaleString()} EXP on launch.`}
              </span>
              <span className="font-mono text-[#FDE047] shrink-0 ml-2">
                Target: {formatCompactCoins(viewCfg.targetCoins)}
              </span>
            </div>
          </div>
        </div>

        {/* ==================== SECTION 2: SCI-FI BEVELED "RANKING" PODIUM ==================== */}
        <div className="px-3 pb-4">
          <div className="relative rounded-2xl bg-gradient-to-b from-[#0A4654]/95 via-[#073440]/96 to-[#062732]/98 border border-[#3FE8E0]/55 shadow-[inset_0_1px_0_rgba(165,243,252,0.3)] pt-4 pb-4 px-3">
            {/* Centered Sci-Fi Trapezoid "Ranking" Header Banner with Luminous Side Wings */}
            <div className="flex items-center justify-center gap-2 -mt-7 mb-3">
              <span className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-[#53F6F0]/70 to-[#53F6F0]" />
              <div className="px-9 py-1 rounded-b-2xl rounded-t-md bg-gradient-to-b from-[#137486] to-[#073E4B] border border-[#67E8F9]/85 shadow-[0_4px_16px_rgba(34,211,238,0.35)]">
                <h3 className="text-sm font-black tracking-wide text-white text-center">
                  Ranking
                </h3>
              </div>
              <span className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-[#53F6F0]/70 to-[#53F6F0]" />
            </div>

            {/* Top 3 Senders Podium: #2 Left | #1 Center Raised | #3 Right */}
            <div className="grid grid-cols-3 items-start gap-2 pt-3 pb-2">
              <RocketRankMedallion
                rank={2}
                name={top2?.displayName}
                avatarUrl={top2?.avatarUrl}
                coins={top2?.coins}
                isCurrentUser={top2?.uid === profile.uid}
              />
              <RocketRankMedallion
                rank={1}
                name={top1?.displayName}
                avatarUrl={top1?.avatarUrl}
                coins={top1?.coins}
                isCurrentUser={top1?.uid === profile.uid}
              />
              <RocketRankMedallion
                rank={3}
                name={top3?.displayName}
                avatarUrl={top3?.avatarUrl}
                coins={top3?.coins}
                isCurrentUser={top3?.uid === profile.uid}
              />
            </div>

            {/* Ranks #4+ Compact List (if more than 3 people gifted in this cycle) */}
            {contributors.length > 3 && (
              <div className="mt-3 pt-2.5 border-t border-cyan-300/15 space-y-1.5 max-h-36 overflow-y-auto">
                {contributors.slice(3, 10).map((sender, idx) => (
                  <div
                    key={sender.uid}
                    className="px-2.5 py-1.5 rounded-xl bg-black/25 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-cyan-300 w-5 text-center">
                        #{idx + 4}
                      </span>
                      <UserAvatar name={sender.displayName} avatarUrl={sender.avatarUrl} size="xs" />
                      <span className="font-semibold text-white truncate">{sender.displayName}</span>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] font-bold text-[#FDE047] shrink-0">
                      {sender.coins.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Footer Wallet Bar */}
            <div className="mt-3 pt-2.5 border-t border-cyan-300/15 flex items-center justify-between text-xs">
              <span className="text-cyan-100/85 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-[#FDE047]" />
                <span>Wallet:</span>
                <span className="font-mono tabular-nums font-extrabold text-[#FDE047]">
                  {userPrivate.coinBalance.toLocaleString()}
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWallet();
                }}
                className="text-xs font-extrabold text-[#53F6F0] hover:text-white transition"
              >
                + Recharge Coins
              </button>
            </div>
          </div>
        </div>

        {/* ==================== SUB-OVERLAY: "?" ROCKET RULES ==================== */}
        {showRulesModal && (
          <div
            className="absolute inset-0 z-30 bg-[#03131C]/92 backdrop-blur-md p-5 flex items-center justify-center rounded-[28px]"
            onClick={() => setShowRulesModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-2xl bg-[#07313E] border border-[#53F6F0]/60 p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-base font-black text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#FDE047]" />
                  5-Level Rocket & EXP Rules
                </h4>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(false)}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 text-xs text-cyan-100/90 leading-relaxed">
                <p>
                  <strong className="text-[#53F6F0]">1. Gift-Only Charging:</strong> Send any virtual
                  gift inside this Voice Room to charge the Rocket from 0% to 100% (LV.1 → LV.5).
                </p>
                <p>
                  <strong className="text-[#FDE047]">2. Top 1–3 Exclusive EXP:</strong> Only the{' '}
                  <strong>Top 1, Top 2, and Top 3</strong> gift senders of each rocket cycle win the
                  massive 15× EXP boost (9M → 144M EXP) to level up fast!
                </p>
                <p>
                  <strong className="text-emerald-300">3. In-Room Coin Rain:</strong> Once launched,
                  a Global Top Banner brings everyone into the room to loot real DOSTI Coins!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="w-full min-h-[42px] rounded-xl bg-[#14B8A6] text-[#031A24] font-black text-xs"
              >
                Got It
              </button>
            </div>
          </div>
        )}

        {/* ==================== SUB-OVERLAY: "Record >" LAUNCH & CLAIM HISTORY ==================== */}
        {showRecordModal && (
          <div
            className="absolute inset-0 z-30 bg-[#03131C]/92 backdrop-blur-md p-5 flex items-center justify-center rounded-[28px]"
            onClick={() => setShowRecordModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[80vh] flex flex-col rounded-2xl bg-[#07313E] border border-[#53F6F0]/60 p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-base font-black text-white">
                  Rocket Claim Record ({claims.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setShowRecordModal(false)}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {claims.length === 0 ? (
                <p className="py-8 text-center text-xs text-cyan-200/75">
                  No loot claims recorded for this launch yet. Launch the rocket to start the coin &
                  EXP rain!
                </p>
              ) : (
                <div className="space-y-2 overflow-y-auto pr-1">
                  {claims.map((c) => (
                    <div
                      key={c.id}
                      className="px-3 py-2 rounded-xl bg-black/30 border border-cyan-300/20 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar name={c.userName} avatarUrl={c.userAvatar} size="xs" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {c.userName}
                            {c.rankPosition && c.rankPosition > 0 ? ` · TOP #${c.rankPosition}` : ''}
                          </p>
                          {c.rewardExp && c.rewardExp > 0 ? (
                            <p className="font-mono text-[10px] font-bold text-[#FB923C]">
                              +{c.rewardExp.toLocaleString()} EXP
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-extrabold text-[#FDE047] shrink-0">
                        +{c.rewardCoins.toLocaleString()} 🪙
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
