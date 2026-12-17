import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Flame,
  Gift,
  Lock,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  formatDisplayId,
  getLevelProgress,
  getTotalExpForLevel,
  LEVEL_COINS_REWARD_MILESTONES,
} from '../lib/crypto';
import {
  claimLevelCoinsReward,
  DEFAULT_COIN_RATE_SETTINGS,
  formatIndianCoinLabel,
} from '../lib/firestoreService';
import type { CoinRateSettings, LevelRewardClaim, PublicProfile } from '../types/yari';
import { UserAvatar } from './UserAvatar';

interface LevelScreenProps {
  profile: PublicProfile;
  coinBalance: number;
  onBack: () => void;
  onOpenWallet: () => void;
  onOpenSvip: () => void;
}

export interface LevelTierBand {
  minLevel: number;
  maxLevel: number;
  title: string;
  pillGradient: string;
  gemPrimary: string;
  gemSecondary: string;
  wingGold: string;
  glowRgba: string;
  iconType: 'shield' | 'diamond' | 'star' | 'wingstar' | 'crown' | 'flamecrown' | 'dragon';
}

export const LEVEL_TIER_BANDS: LevelTierBand[] = [
  {
    minLevel: 1,
    maxLevel: 9,
    title: 'Bronze Seeker',
    pillGradient: 'from-[#64748B] to-[#334155]',
    gemPrimary: '#94A3B8',
    gemSecondary: '#475569',
    wingGold: '#CBD5E1',
    glowRgba: 'rgba(148, 163, 184, 0.45)',
    iconType: 'shield',
  },
  {
    minLevel: 10,
    maxLevel: 19,
    title: 'Silver Voice',
    pillGradient: 'from-[#0EA5E9] to-[#0369A1]',
    gemPrimary: '#38BDF8',
    gemSecondary: '#0284C7',
    wingGold: '#E2E8F0',
    glowRgba: 'rgba(56, 189, 248, 0.5)',
    iconType: 'shield',
  },
  {
    minLevel: 20,
    maxLevel: 29,
    title: 'Teal Vanguard',
    pillGradient: 'from-[#14B8A6] to-[#0F766E]',
    gemPrimary: '#2DD4BF',
    gemSecondary: '#0D9488',
    wingGold: '#FDE68A',
    glowRgba: 'rgba(45, 212, 191, 0.5)',
    iconType: 'diamond',
  },
  {
    minLevel: 30,
    maxLevel: 39,
    title: 'Amber Knight',
    pillGradient: 'from-[#F59E0B] to-[#B45309]',
    gemPrimary: '#FBBF24',
    gemSecondary: '#D97706',
    wingGold: '#FEF08A',
    glowRgba: 'rgba(251, 191, 36, 0.52)',
    iconType: 'diamond',
  },
  {
    minLevel: 40,
    maxLevel: 49,
    title: 'Golden Champion',
    pillGradient: 'from-[#EA580C] to-[#9A3412]',
    gemPrimary: '#FB923C',
    gemSecondary: '#C2410C',
    wingGold: '#FDE047',
    glowRgba: 'rgba(251, 146, 60, 0.55)',
    iconType: 'diamond',
  },
  {
    minLevel: 50,
    maxLevel: 59,
    title: 'Copper Sovereign',
    pillGradient: 'from-[#D97706] via-[#B45309] to-[#78350F]',
    gemPrimary: '#FDBA74',
    gemSecondary: '#EA580C',
    wingGold: '#FCD34D',
    glowRgba: 'rgba(249, 115, 22, 0.58)',
    iconType: 'diamond',
  },
  {
    minLevel: 60,
    maxLevel: 69,
    title: 'Emerald Star',
    pillGradient: 'from-[#22C55E] via-[#15803D] to-[#14532D]',
    gemPrimary: '#4ADE80',
    gemSecondary: '#16A34A',
    wingGold: '#FDE047',
    glowRgba: 'rgba(34, 197, 94, 0.58)',
    iconType: 'star',
  },
  {
    minLevel: 70,
    maxLevel: 79,
    title: 'Sapphire Crest',
    pillGradient: 'from-[#3B82F6] via-[#2563EB] to-[#1E3A8A]',
    gemPrimary: '#60A5FA',
    gemSecondary: '#2563EB',
    wingGold: '#FDE68A',
    glowRgba: 'rgba(59, 130, 246, 0.62)',
    iconType: 'wingstar',
  },
  {
    minLevel: 80,
    maxLevel: 89,
    title: 'Amethyst Monarch',
    pillGradient: 'from-[#9333EA] via-[#6D28D9] to-[#4C1D95]',
    gemPrimary: '#C084FC',
    gemSecondary: '#7E22CE',
    wingGold: '#FDE047',
    glowRgba: 'rgba(168, 85, 247, 0.64)',
    iconType: 'crown',
  },
  {
    minLevel: 90,
    maxLevel: 99,
    title: 'Crimson Emperor',
    pillGradient: 'from-[#F97316] via-[#DC2626] to-[#991B1B]',
    gemPrimary: '#FB7185',
    gemSecondary: '#DC2626',
    wingGold: '#FEF08A',
    glowRgba: 'rgba(244, 63, 94, 0.66)',
    iconType: 'flamecrown',
  },
  {
    minLevel: 100,
    maxLevel: 109,
    title: 'Solar Titan',
    pillGradient: 'from-[#F59E0B] via-[#EA580C] to-[#7C2D12]',
    gemPrimary: '#FDE047',
    gemSecondary: '#EA580C',
    wingGold: '#FFFBEB',
    glowRgba: 'rgba(250, 204, 21, 0.72)',
    iconType: 'dragon',
  },
  {
    minLevel: 110,
    maxLevel: 119,
    title: 'Celestial Phoenix',
    pillGradient: 'from-[#EC4899] via-[#BE185D] to-[#831843]',
    gemPrimary: '#F472B6',
    gemSecondary: '#DB2777',
    wingGold: '#FEF08A',
    glowRgba: 'rgba(236, 72, 153, 0.66)',
    iconType: 'flamecrown',
  },
  {
    minLevel: 120,
    maxLevel: 129,
    title: 'Astral Warden',
    pillGradient: 'from-[#06B6D4] via-[#0284C7] to-[#1E3A8A]',
    gemPrimary: '#22D3EE',
    gemSecondary: '#0284C7',
    wingGold: '#FDE68A',
    glowRgba: 'rgba(34, 211, 238, 0.66)',
    iconType: 'wingstar',
  },
  {
    minLevel: 130,
    maxLevel: 149,
    title: 'Imperial Overlord',
    pillGradient: 'from-[#A855F7] via-[#7E22CE] to-[#3B0764]',
    gemPrimary: '#E879F9',
    gemSecondary: '#9333EA',
    wingGold: '#FEF08A',
    glowRgba: 'rgba(217, 70, 239, 0.68)',
    iconType: 'crown',
  },
  {
    minLevel: 150,
    maxLevel: 169,
    title: 'Eternal Dragon',
    pillGradient: 'from-[#F43F5E] via-[#E11D48] to-[#881337]',
    gemPrimary: '#FDA4AF',
    gemSecondary: '#E11D48',
    wingGold: '#FEF08A',
    glowRgba: 'rgba(251, 113, 133, 0.72)',
    iconType: 'dragon',
  },
  {
    minLevel: 170,
    maxLevel: 189,
    title: 'Mythic Immortal',
    pillGradient: 'from-[#FACC15] via-[#D97706] to-[#78350F]',
    gemPrimary: '#FEF08A',
    gemSecondary: '#D97706',
    wingGold: '#FFFFFF',
    glowRgba: 'rgba(250, 204, 21, 0.78)',
    iconType: 'dragon',
  },
  {
    minLevel: 190,
    maxLevel: 200,
    title: 'Supreme Legend',
    pillGradient: 'from-[#FDE047] via-[#F97316] to-[#BE123C]',
    gemPrimary: '#FFFBEB',
    gemSecondary: '#F43F5E',
    wingGold: '#FEF08A',
    glowRgba: 'rgba(253, 224, 71, 0.85)',
    iconType: 'dragon',
  },
];

export function getTierForLevel(level: number): LevelTierBand {
  return (
    LEVEL_TIER_BANDS.find((b) => level >= b.minLevel && level <= b.maxLevel) ||
    LEVEL_TIER_BANDS[0]
  );
}

/** Reusable Animated Level Badge Emblem (wings + faceted crest + metallic shimmer pill) */
export function LevelBadgeEmblem({
  level,
  size = 'md',
  animated = true,
}: {
  level: number;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}) {
  const tier = getTierForLevel(level);
  const uid = `lvl-${tier.minLevel}-${size}`;

  const dims =
    size === 'sm'
      ? { crest: 'w-6 h-6', pill: 'pl-5 pr-2 py-0.5 text-[10px]', wrapper: 'h-6' }
      : size === 'lg'
        ? { crest: 'w-14 h-14', pill: 'pl-11 pr-5 py-1.5 text-base', wrapper: 'h-14' }
        : { crest: 'w-9 h-9', pill: 'pl-7 pr-3 py-1 text-xs', wrapper: 'h-9' };

  return (
    <div
      className={`relative inline-flex items-center ${dims.wrapper} select-none ${
        animated ? 'level-badge-breathe' : ''
      }`}
    >
      {/* Metallic Pill Body */}
      <div
        className={`relative overflow-hidden rounded-r-full rounded-l-xl bg-gradient-to-r ${tier.pillGradient} border border-white/25 font-mono tabular-nums font-extrabold text-white leading-none shadow-md ${dims.pill}`}
        style={{ boxShadow: `0 4px 16px ${tier.glowRgba}` }}
      >
        {animated && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent svip-shimmer-sweep"
          />
        )}
        <span className="relative z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
          Lv.{level}
        </span>
      </div>

      {/* Overlapping Winged Gemstone Crest */}
      <div
        className={`absolute -left-1.5 top-1/2 -translate-y-1/2 ${dims.crest} flex items-center justify-center`}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_3px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF7CC" />
              <stop offset="48%" stopColor={tier.wingGold} />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id={`${uid}-gem`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
              <stop offset="35%" stopColor={tier.gemPrimary} />
              <stop offset="100%" stopColor={tier.gemSecondary} />
            </linearGradient>
          </defs>

          {/* Outer Ornate Wings */}
          <path
            d="M4 22 L17 16 L22 30 L12 42 L7 33 Z M60 22 L47 16 L42 30 L52 42 L57 33 Z"
            fill={`url(#${uid}-gold)`}
          />
          {/* Lower Ribbons / Laurels */}
          <path
            d="M15 44 C20 53 26 57 32 58 C38 57 44 53 49 44 L44 41 C40 48 36 51 32 52 C28 51 24 48 20 41 Z"
            fill={`url(#${uid}-gold)`}
          />
          {/* Main Shield / Medallion Frame */}
          <path
            d="M32 7 L51 16 L47 41 L32 53 L17 41 L13 16 Z"
            fill="#14182B"
            stroke={`url(#${uid}-gold)`}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Center Tier Symbol */}
          {tier.iconType === 'diamond' && (
            <path
              d="M32 16 L43 27 L32 43 L21 27 Z"
              fill={`url(#${uid}-gem)`}
              stroke="#FFFBEB"
              strokeWidth="1.4"
            />
          )}
          {tier.iconType === 'star' && (
            <path
              d="M32 15 L36.5 24.5 L47 26 L39.2 33.2 L41 43.5 L32 38.4 L23 43.5 L24.8 33.2 L17 26 L27.5 24.5 Z"
              fill={`url(#${uid}-gem)`}
              stroke="#FFFBEB"
              strokeWidth="1.2"
            />
          )}
          {tier.iconType === 'wingstar' && (
            <>
              <circle cx="32" cy="30" r="12" fill={`url(#${uid}-gem)`} opacity="0.3" />
              <path
                d="M32 14 L36 24 L46 25 L38.5 32 L40.5 43 L32 37.5 L23.5 43 L25.5 32 L18 25 L28 24 Z"
                fill={`url(#${uid}-gem)`}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </>
          )}
          {(tier.iconType === 'crown' || tier.iconType === 'flamecrown') && (
            <path
              d="M19 38 L21 22 L28 29 L32 18 L36 29 L43 22 L45 38 Z"
              fill={`url(#${uid}-gem)`}
              stroke="#FFFBEB"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          )}
          {tier.iconType === 'dragon' && (
            <>
              <path
                d="M17 37 L20 20 L27 28 L32 14 L37 28 L44 20 L47 37 Z"
                fill={`url(#${uid}-gem)`}
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="32" cy="32" r="4" fill="#FFFBEB" />
            </>
          )}
          {tier.iconType === 'shield' && (
            <path
              d="M32 17 L41 22 L39 36 L32 42 L25 36 L23 22 Z"
              fill={`url(#${uid}-gem)`}
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
          )}
        </svg>
      </div>
    </div>
  );
}

/** Stacked 3D-style Golden Coin Icon for Coins Reward Cards */
function StackedCoinsGraphic({ delayMs = 0 }: { delayMs?: number }) {
  return (
    <div
      className="relative w-20 h-20 mx-auto level-coin-bob"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-2 rounded-full bg-[#FACC15]/30 blur-xl"
      />
      <svg viewBox="0 0 96 96" className="relative z-10 w-full h-full drop-shadow-[0_8px_14px_rgba(234,179,8,0.45)]">
        <defs>
          <linearGradient id="coinStackRim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7AE" />
            <stop offset="45%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <linearGradient id="coinStackFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
        {/* Back Stack */}
        <ellipse cx="62" cy="70" rx="22" ry="9" fill="#B45309" />
        <ellipse cx="62" cy="64" rx="22" ry="9" fill="#D97706" />
        <ellipse cx="62" cy="58" rx="22" ry="9" fill="#F59E0B" />
        <ellipse cx="62" cy="52" rx="22" ry="9" fill="#FACC15" />
        <ellipse cx="62" cy="46" rx="22" ry="9" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.5" />
        {/* Front Hero Standing Coin */}
        <circle cx="40" cy="54" r="28" fill="url(#coinStackRim)" />
        <circle cx="40" cy="54" r="22" fill="url(#coinStackFace)" stroke="#FFF7CC" strokeWidth="2.5" />
        {/* Y Crown Mark on Coin */}
        <path
          d="M29 61 L32 45 L38 51 L40 41 L42 51 L48 45 L51 61 Z"
          fill="#FFFBEB"
          opacity="0.92"
        />
        <rect x="30" y="63" width="20" height="3.2" rx="1.6" fill="#FFFBEB" opacity="0.9" />
        {/* Glint Star */}
        <path
          d="M22 25 L24 30 L29 32 L24 34 L22 39 L20 34 L15 32 L20 30 Z"
          fill="#FFFBEB"
        />
      </svg>
    </div>
  );
}

export function LevelScreen({
  profile,
  coinBalance,
  onBack,
  onOpenWallet,
  onOpenSvip,
}: LevelScreenProps) {
  const [showAllTiers, setShowAllTiers] = useState(false);
  const [showHowToUpgrade, setShowHowToUpgrade] = useState(false);
  const [previewBand, setPreviewBand] = useState<LevelTierBand | null>(null);
  const [heroBurstKey, setHeroBurstKey] = useState(0);
  const [claimedLevels, setClaimedLevels] = useState<Set<number>>(() => new Set());
  const [claimingLevel, setClaimingLevel] = useState<number | null>(null);
  const [claimFeedback, setClaimFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [coinRateSettings, setCoinRateSettings] = useState<Partial<CoinRateSettings> | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'app_config', 'coin_rates'),
      (snap) => {
        setCoinRateSettings(snap.exists() ? (snap.data() as CoinRateSettings) : null);
      },
      () => setCoinRateSettings(null)
    );
    return unsub;
  }, []);

  const liveCoinRate = useMemo(
    () => ({ ...DEFAULT_COIN_RATE_SETTINGS, ...(coinRateSettings || {}) }),
    [coinRateSettings]
  );

  useEffect(() => {
    const q = query(
      collection(db, 'level_reward_claims'),
      where('uid', '==', profile.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next = new Set<number>();
        snap.docs.forEach((d) => {
          const data = d.data() as LevelRewardClaim;
          if (typeof data.level === 'number') {
            next.add(data.level);
          }
        });
        setClaimedLevels(next);
      },
      () => {
        // Keep current state on transient error
      }
    );
    return unsub;
  }, [profile.uid]);

  const progress = useMemo(
    () => getLevelProgress(profile.xp, profile.level),
    [profile.xp, profile.level]
  );

  const currentTier = useMemo(
    () => getTierForLevel(progress.currentLevel),
    [progress.currentLevel]
  );

  const claimableCount = useMemo(
    () =>
      LEVEL_COINS_REWARD_MILESTONES.filter(
        (m) => progress.currentLevel >= m.level && !claimedLevels.has(m.level)
      ).length,
    [progress.currentLevel, claimedLevels]
  );

  const handleClaimReward = async (milestoneLevel: number) => {
    if (claimingLevel !== null) return;
    setClaimingLevel(milestoneLevel);
    setClaimFeedback(null);
    try {
      const res = await claimLevelCoinsReward({
        profile,
        milestoneLevel,
      });
      setClaimFeedback({
        type: 'ok',
        text: `+${res.rewardCoins.toLocaleString()} Coins claimed for Lv.${milestoneLevel}! Added to your Wallet.`,
      });
    } catch (err) {
      setClaimFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to claim Coins Reward right now.',
      });
    } finally {
      setClaimingLevel(null);
    }
  };

  // Default 6-card showcase mirrors screenshot (Lv.50 ~ Lv.109), or expand to all 17 bands (Lv.1 ~ Lv.200)
  const displayedBands = useMemo(() => {
    if (showAllTiers) return LEVEL_TIER_BANDS;
    const defaultStart = LEVEL_TIER_BANDS.findIndex((b) => b.minLevel === 50);
    return LEVEL_TIER_BANDS.slice(defaultStart, defaultStart + 6);
  }, [showAllTiers]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#081F3D] via-[#061428] to-[#040C1A] text-white pb-24 lg:pb-12">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 h-[56px] px-3 sm:px-6 bg-[#071B35]/85 backdrop-blur-md border-b border-white/[0.06] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Profile"
          className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-white/90 hover:bg-white/10 active:scale-95 transition shrink-0"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <h1 className="text-lg font-extrabold tracking-tight text-white">Level</h1>

        <button
          type="button"
          onClick={onOpenWallet}
          className="min-h-[36px] px-3 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A1002] text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:brightness-105 transition shrink-0"
        >
          <Coins className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono tabular-nums whitespace-nowrap">
            {coinBalance.toLocaleString()}
          </span>
        </button>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 space-y-8">
        {/* ==================== HERO ANIMATED LEVEL CARD ==================== */}
        <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#19A2DE] via-[#1078B1] to-[#11598E] border border-[#7DD3FC]/35 p-5 sm:p-6 shadow-[0_18px_45px_rgba(6,182,212,0.22)]">
          {/* Ambient Animated Light Sweep Across Hero Card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent svip-shimmer-sweep"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#FDE047]/20 blur-3xl svip-aura-pulse"
          />

          <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-5">
            {/* Left Info & Glowing Progress Bar */}
            <div className="min-w-0 flex-1 space-y-3">
              {/* Avatar + Name */}
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  name={profile.displayName}
                  avatarUrl={profile.avatarUrl}
                  vipTier={profile.vipTier}
                  avatarFrame={profile.avatarFrame}
                  isOnline={profile.isOnline}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="text-xl sm:text-2xl font-extrabold text-[#FEF9C3] truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">
                    {profile.displayName}
                  </p>
                  <p className="text-xs font-semibold text-sky-100/85 truncate">
                    {currentTier.title} · ID {formatDisplayId(profile.yariId)}
                  </p>
                </div>
              </div>

              {/* Frosted Dark EXP Counter Pill */}
              <div className="inline-flex items-center max-w-full px-3.5 py-1.5 rounded-full bg-[#072642]/75 border border-sky-200/20 shadow-inner">
                <span className="font-mono tabular-nums text-xs sm:text-sm font-extrabold text-[#FDE047] truncate">
                  {progress.currentExp.toLocaleString()}
                </span>
                <span className="mx-1.5 text-xs text-sky-200/60">/</span>
                <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-white/95 truncate">
                  {progress.nextLevelTarget.toLocaleString()}
                </span>
              </div>

              {/* Glowing Animated Progress Bar + Next Level */}
              <div className="flex items-center gap-2.5 max-w-md">
                <div className="relative flex-1 h-3.5 rounded-full bg-[#072946]/80 border border-sky-200/35 p-0.5 overflow-hidden shadow-inner">
                  <div
                    className="relative h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#67E8F9] to-[#FEF08A] transition-all duration-700"
                    style={{ width: `${Math.max(6, progress.percent)}%` }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/75 to-transparent level-bar-sheen"
                    />
                    {/* Glowing Leading Orb */}
                    <span
                      aria-hidden="true"
                      className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-[0_0_12px_3px_rgba(255,255,255,0.95)]"
                    />
                  </div>
                </div>
                <span className="font-mono tabular-nums text-sm sm:text-base font-extrabold text-white shrink-0 drop-shadow">
                  Lv.{progress.nextLevel}
                </span>
              </div>

              {/* Massive EXP Remaining Line */}
              <p className="text-xs sm:text-sm font-medium text-sky-50/90 leading-snug">
                {progress.isMaxLevel ? (
                  <span>Maximum Supreme Level 200 achieved!</span>
                ) : (
                  <>
                    Need{' '}
                    <span className="font-mono tabular-nums font-extrabold text-[#FEF08A]">
                      {progress.remaining.toLocaleString()}
                    </span>{' '}
                    EXP to reach the next level
                  </>
                )}
              </p>

              {/* How to upgrade? Button */}
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowHowToUpgrade(true)}
                  className="inline-flex items-center gap-2 min-h-[36px] px-4 rounded-full bg-[#082B4B]/75 hover:bg-[#082B4B] border border-sky-200/25 text-xs sm:text-sm font-bold text-white transition active:scale-95"
                >
                  <span>How to upgrade?</span>
                  <span className="w-5 h-5 rounded-full bg-[#FACC15] text-[#1A1002] flex items-center justify-center">
                    <ArrowUp className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                </button>
              </div>
            </div>

            {/* Right Huge Animated Golden Hexagonal Trophy Crest */}
            <button
              type="button"
              key={heroBurstKey}
              onClick={() => {
                setHeroBurstKey((k) => k + 1);
                setPreviewBand(currentTier);
              }}
              aria-label={`Preview Level ${progress.currentLevel} crest animation`}
              className="relative w-28 h-28 sm:w-36 sm:h-36 shrink-0 flex items-center justify-center group focus:outline-none"
            >
              {/* Spinning Golden Sunburst Aura */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 rounded-full opacity-75 level-rays-spin"
                style={{
                  background:
                    'conic-gradient(from 0deg, transparent 0deg, rgba(254,240,138,0.45) 18deg, transparent 36deg, transparent 72deg, rgba(250,204,21,0.4) 90deg, transparent 108deg, transparent 144deg, rgba(254,240,138,0.45) 162deg, transparent 180deg, transparent 216deg, rgba(250,204,21,0.4) 234deg, transparent 252deg, transparent 288deg, rgba(254,240,138,0.45) 306deg, transparent 324deg)',
                  maskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
                }}
              />

              {/* Floating Twinkling Sparkles */}
              <span
                aria-hidden="true"
                className="level-sparkle absolute -top-1 right-2 text-[#FFFBEB] text-sm"
                style={{ '--sparkle-dur': '2.1s', '--sparkle-delay': '0.2s' } as React.CSSProperties}
              >
                ✦
              </span>
              <span
                aria-hidden="true"
                className="level-sparkle absolute bottom-4 -left-1 text-[#FEF08A] text-xs"
                style={{ '--sparkle-dur': '2.8s', '--sparkle-delay': '0.9s' } as React.CSSProperties}
              >
                ✦
              </span>
              <span
                aria-hidden="true"
                className="level-sparkle absolute top-7 -left-2 text-[#BAE6FD] text-[10px]"
                style={{ '--sparkle-dur': '2.4s', '--sparkle-delay': '1.4s' } as React.CSSProperties}
              >
                ✦
              </span>

              {/* 3D Golden Hexagon Trophy Crest */}
              <div className="relative z-10 w-full h-full level-trophy-float group-hover:scale-105 transition-transform">
                <svg
                  viewBox="0 0 160 160"
                  className="w-full h-full drop-shadow-[0_12px_20px_rgba(120,53,15,0.48)]"
                >
                  <defs>
                    <linearGradient id="heroHexOuter" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FFFBEB" />
                      <stop offset="35%" stopColor="#FDE047" />
                      <stop offset="75%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#B45309" />
                    </linearGradient>
                    <linearGradient id="heroHexInner" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FBBF24" />
                      <stop offset="50%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#D97706" />
                    </linearGradient>
                    <linearGradient id="heroTrophy" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FFFBEB" />
                      <stop offset="55%" stopColor="#FDE047" />
                      <stop offset="100%" stopColor="#EAB308" />
                    </linearGradient>
                    <linearGradient id="heroRibbon" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#FDE047" />
                      <stop offset="50%" stopColor="#FFF5B8" />
                      <stop offset="100%" stopColor="#F59E0B" />
                    </linearGradient>
                  </defs>

                  {/* Outer Rounded Hexagon */}
                  <path
                    d="M80 10 L138 42 Q144 46 144 53 L144 108 Q144 115 138 119 L80 151 L22 119 Q16 115 16 108 L16 53 Q16 46 22 42 Z"
                    fill="url(#heroHexOuter)"
                  />
                  {/* Inner Faceted Gold Shield */}
                  <path
                    d="M80 21 L129 48 L129 103 L80 130 L31 103 L31 48 Z"
                    fill="url(#heroHexInner)"
                    stroke="#FFF7CC"
                    strokeWidth="2.5"
                  />

                  {/* Trophy Handles */}
                  <path
                    d="M52 52 C38 52 38 74 54 76 M108 52 C122 52 122 74 106 76"
                    fill="none"
                    stroke="#FEF08A"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                  />
                  {/* Trophy Cup */}
                  <path
                    d="M52 44 H108 L102 74 C100 86 91 93 80 93 C69 93 60 86 58 74 Z"
                    fill="url(#heroTrophy)"
                  />
                  {/* Trophy Stem & Base */}
                  <rect x="74" y="91" width="12" height="14" rx="2" fill="#FDE047" />
                  <rect x="61" y="102" width="38" height="8" rx="4" fill="#FFFBEB" />

                  {/* Center Star on Trophy */}
                  <path
                    d="M80 55 L83.4 62.5 L91.5 63.5 L85.5 69 L87 77 L80 73 L73 77 L74.5 69 L68.5 63.5 L76.6 62.5 Z"
                    fill="#FFFFFF"
                  />

                  {/* Bottom Ribbon Banner */}
                  <path
                    d="M22 108 L36 108 L32 132 L22 128 Z M138 108 L124 108 L128 132 L138 128 Z"
                    fill="#D97706"
                  />
                  <rect
                    x="32"
                    y="104"
                    width="96"
                    height="32"
                    rx="10"
                    fill="url(#heroRibbon)"
                    stroke="#FFFBEB"
                    strokeWidth="2.2"
                  />
                  <text
                    x="80"
                    y="126"
                    textAnchor="middle"
                    fill="#78350F"
                    fontWeight="900"
                    fontSize="21"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    Lv.{progress.currentLevel}
                  </text>
                </svg>
              </div>
            </button>
          </div>
        </section>

        {/* ==================== SECTION 1: LEVEL BADGE TIERS ==================== */}
        <section className="space-y-4">
          {/* Ornate Section Title Divider: — •• Level •• — */}
          <div className="flex items-center justify-center gap-3">
            <div className="h-[1.5px] w-16 sm:w-24 bg-gradient-to-r from-transparent to-sky-400/70" />
            <span className="w-1.5 h-1.5 rounded-full bg-sky-300" />
            <span className="w-2 h-2 rounded-full bg-[#FDE047]" />
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white px-1">
              Level
            </h2>
            <span className="w-2 h-2 rounded-full bg-[#FDE047]" />
            <span className="w-1.5 h-1.5 rounded-full bg-sky-300" />
            <div className="h-[1.5px] w-16 sm:w-24 bg-gradient-to-l from-transparent to-sky-400/70" />
          </div>

          <p className="text-center text-xs text-sky-200/70">
            Tap any Level crest to preview its full animated aura & EXP requirement
          </p>

          {/* 3-Column Tier Grid (expands cleanly on desktop) */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {displayedBands.map((band) => {
              const isUnlocked = progress.currentLevel >= band.minLevel;
              const isCurrent =
                progress.currentLevel >= band.minLevel &&
                progress.currentLevel <= band.maxLevel;

              return (
                <button
                  key={band.minLevel}
                  type="button"
                  onClick={() => setPreviewBand(band)}
                  className={`group relative overflow-hidden rounded-[18px] bg-gradient-to-b from-[#0E2642] via-[#0B1E36] to-[#08172B] border text-center flex flex-col justify-between transition hover:-translate-y-0.5 active:scale-[0.98] ${
                    isCurrent
                      ? 'border-[#FDE047]/70 shadow-[0_0_24px_rgba(253,224,71,0.22)]'
                      : isUnlocked
                        ? 'border-sky-300/35'
                        : 'border-white/[0.08]'
                  }`}
                >
                  {/* Top Range Pill Header */}
                  <div className="w-full py-1.5 px-1 bg-gradient-to-r from-[#2D5876]/85 via-[#3B6B8C]/90 to-[#2D5876]/85 border-b border-white/[0.08]">
                    <span className="font-mono tabular-nums text-[10px] sm:text-xs font-bold text-sky-100 whitespace-nowrap">
                      Lv.{band.minLevel} ~ Lv.{band.maxLevel}
                    </span>
                  </div>

                  {/* Center Animated Level Emblem */}
                  <div className="relative py-5 sm:py-6 px-2 flex flex-col items-center justify-center">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-16 h-16 rounded-full blur-xl opacity-45 group-hover:opacity-80 transition-opacity"
                      style={{ backgroundColor: band.glowRgba }}
                    />
                    <LevelBadgeEmblem level={band.minLevel} size="md" animated />
                    <span className="mt-2 text-[10px] font-semibold text-sky-200/75 truncate max-w-full">
                      {band.title}
                    </span>
                  </div>

                  {/* Bottom Lock / Unlocked Bar */}
                  <div className="px-2.5 pb-3 pt-1">
                    {isUnlocked ? (
                      <div className="w-full min-h-[28px] rounded-full bg-gradient-to-r from-emerald-500/25 to-cyan-500/25 border border-emerald-400/45 text-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>{isCurrent ? 'Current' : 'Unlocked'}</span>
                      </div>
                    ) : (
                      <div className="w-full min-h-[28px] rounded-full bg-white/[0.05] border border-white/[0.12] text-sky-200/75 flex items-center justify-center">
                        <Lock className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Centered View More > Toggle Button */}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setShowAllTiers((prev) => !prev)}
              className="min-h-[40px] px-7 rounded-full border border-white/35 bg-white/[0.04] hover:bg-white/[0.1] text-sm font-bold text-white inline-flex items-center gap-1.5 transition active:scale-95"
            >
              <span>{showAllTiers ? 'Show Featured Tiers' : 'View More'}</span>
              <ChevronRight
                className={`w-4 h-4 transition-transform ${showAllTiers ? 'rotate-90' : ''}`}
              />
            </button>
          </div>
        </section>

        {/* ==================== SECTION 2: COINS REWARD ==================== */}
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-center gap-3">
            <div className="h-[1.5px] w-14 sm:w-20 bg-gradient-to-r from-transparent to-sky-400/70" />
            <span className="w-1.5 h-1.5 rounded-full bg-sky-300" />
            <span className="w-2 h-2 rounded-full bg-[#FDE047]" />
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white px-1">
              Coins Reward
            </h2>
            <span className="w-2 h-2 rounded-full bg-[#FDE047]" />
            <span className="w-1.5 h-1.5 rounded-full bg-sky-300" />
            <div className="h-[1.5px] w-14 sm:w-20 bg-gradient-to-l from-transparent to-sky-400/70" />
          </div>

          {/* Available Coins & Claimable Rewards Strip */}
          <div className="rounded-2xl bg-[#0A2240]/90 border border-sky-300/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-sky-100/85">
              {claimableCount > 0 ? (
                <span className="text-[#FDE047] font-bold">
                  {claimableCount} EXP Coins Reward{claimableCount > 1 ? 's' : ''} ready to claim!
                </span>
              ) : (
                <span>Gift coins to earn EXP & unlock claimable Coins Rewards.</span>
              )}
            </p>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/35 border border-[#FDE047]/35">
              <Coins className="w-3.5 h-3.5 text-[#FDE047]" />
              <span className="text-[11px] text-sky-100/75">Wallet:</span>
              <span className="font-mono tabular-nums text-xs font-extrabold text-[#FEF08A]">
                {coinBalance.toLocaleString()}
              </span>
            </div>
          </div>

          {claimFeedback && (
            <div
              className={`rounded-2xl border px-3.5 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-2 ${
                claimFeedback.type === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/45 text-rose-100'
              }`}
            >
              <span>{claimFeedback.text}</span>
              <button
                type="button"
                onClick={() => setClaimFeedback(null)}
                className="text-xs font-bold opacity-80 hover:opacity-100 shrink-0"
              >
                OK
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {LEVEL_COINS_REWARD_MILESTONES.map((item, idx) => {
              const reached = progress.currentLevel >= item.level;
              const isClaimed = claimedLevels.has(item.level);
              const isClaiming = claimingLevel === item.level;
              return (
                <div
                  key={item.level}
                  className={`relative overflow-hidden rounded-[18px] bg-gradient-to-b from-[#0E2642] via-[#091A30] to-[#061224] border p-2.5 sm:p-3.5 text-center flex flex-col justify-between gap-2 ${
                    isClaimed
                      ? 'border-emerald-400/45'
                      : reached
                        ? 'border-[#FDE047]/75 shadow-[0_0_20px_rgba(253,224,71,0.18)]'
                        : 'border-white/[0.08]'
                  }`}
                >
                  {/* Top-Left Level Tag */}
                  <div className="flex items-center justify-between gap-1">
                    <span className="px-2 py-0.5 rounded-br-xl rounded-tl-lg bg-[#2D5876]/85 font-mono tabular-nums text-[10px] sm:text-xs font-extrabold text-sky-100">
                      Lv.{item.level}
                    </span>
                    {isClaimed ? (
                      <span className="text-[10px] font-bold text-emerald-300 inline-flex items-center gap-0.5">
                        <Check className="w-3 h-3" />
                        Done
                      </span>
                    ) : reached ? (
                      <span className="text-[10px] font-extrabold text-[#FDE047]">Ready</span>
                    ) : (
                      <Lock className="w-3 h-3 text-sky-200/45" />
                    )}
                  </div>

                  {/* Orange-Gold Reward Amount Capsule */}
                  <div className="inline-flex items-center justify-center gap-1 max-w-full mx-auto px-2 py-1 rounded-full bg-gradient-to-r from-[#C2410C] via-[#EA580C] to-[#B45309] border border-[#FDE047]/70 shadow-sm">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#FDE047] text-[#78350F] flex items-center justify-center shrink-0">
                      <Coins className="w-2.5 h-2.5" />
                    </span>
                    <span className="font-mono tabular-nums text-[10px] sm:text-xs font-black text-white truncate">
                      {item.rewardCoins.toLocaleString()}
                    </span>
                  </div>

                  {/* Animated 3D Stacked Golden Coins */}
                  <StackedCoinsGraphic delayMs={idx * 180} />

                  {/* Claim Action Button */}
                  {isClaimed ? (
                    <div className="w-full min-h-[30px] rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] sm:text-xs font-bold flex items-center justify-center gap-1">
                      <Check className="w-3 h-3" />
                      <span>Claimed</span>
                    </div>
                  ) : reached ? (
                    <button
                      type="button"
                      disabled={claimingLevel !== null}
                      onClick={() => void handleClaimReward(item.level)}
                      className="w-full min-h-[32px] px-2 rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FACC15] to-[#FDE047] text-[#1A1002] text-[10px] sm:text-xs font-black shadow-[0_4px_14px_rgba(250,204,21,0.35)] hover:brightness-105 active:scale-95 transition disabled:opacity-60"
                    >
                      {isClaiming ? 'Claiming...' : 'Claim Coins'}
                    </button>
                  ) : (
                    <div className="w-full min-h-[30px] px-1.5 rounded-full bg-white/[0.05] border border-white/[0.1] text-sky-200/70 text-[10px] font-semibold flex items-center justify-center gap-1">
                      <Lock className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">Unlock Lv.{item.level}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* ==================== INTERACTIVE LEVEL CREST ANIMATION PREVIEW MODAL ==================== */}
      {previewBand && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewBand(null)}
        >
          <div
            className="level-modal-pop relative w-full max-w-sm overflow-hidden rounded-3xl bg-gradient-to-b from-[#0F2C52] via-[#0A1D38] to-[#061224] border border-[#FDE047]/45 p-6 text-center space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewBand(null)}
              aria-label="Close level preview"
              className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-widest text-[#FDE047]">
                Lv.{previewBand.minLevel} ~ Lv.{previewBand.maxLevel} Crest
              </p>
              <h3 className="text-2xl font-extrabold text-white">{previewBand.title}</h3>
            </div>

            {/* Animated Stage Showcase */}
            <div className="relative h-44 flex items-center justify-center">
              {/* Outer Rotating Orbital Ring */}
              <div
                aria-hidden="true"
                className="absolute w-40 h-40 rounded-full border-2 border-dashed border-[#FDE047]/45 level-rays-spin"
              />
              {/* Counter-Rotating Inner Ring */}
              <div
                aria-hidden="true"
                className="absolute w-28 h-28 rounded-full border border-sky-300/45 level-orbit-reverse"
              />
              {/* Glowing Aura */}
              <div
                aria-hidden="true"
                className="absolute w-32 h-32 rounded-full blur-2xl svip-aura-pulse"
                style={{ backgroundColor: previewBand.glowRgba }}
              />
              {/* Floating Sparkles */}
              <span
                aria-hidden="true"
                className="level-sparkle absolute top-4 left-12 text-[#FFFBEB] text-base"
                style={{ '--sparkle-dur': '2s', '--sparkle-delay': '0s' } as React.CSSProperties}
              >
                ✦
              </span>
              <span
                aria-hidden="true"
                className="level-sparkle absolute bottom-5 right-12 text-[#FDE047] text-sm"
                style={{ '--sparkle-dur': '2.4s', '--sparkle-delay': '0.8s' } as React.CSSProperties}
              >
                ✦
              </span>
              <span
                aria-hidden="true"
                className="level-sparkle absolute top-10 right-10 text-sky-300 text-xs"
                style={{ '--sparkle-dur': '1.9s', '--sparkle-delay': '0.4s' } as React.CSSProperties}
              >
                ✦
              </span>

              <div className="relative z-10 level-trophy-float">
                <LevelBadgeEmblem level={previewBand.minLevel} size="lg" animated />
              </div>
            </div>

            {/* Hard-Core EXP Breakdown */}
            <div className="rounded-2xl bg-[#051122]/85 border border-white/10 p-4 space-y-2 text-left">
              <div className="flex items-center justify-between text-xs">
                <span className="text-sky-200/75">Total EXP Required</span>
                <span className="font-mono tabular-nums font-extrabold text-[#FDE047]">
                  {getTotalExpForLevel(previewBand.minLevel).toLocaleString()} EXP
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-sky-200/75">Your Current EXP</span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {progress.currentExp.toLocaleString()} EXP
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-white/10">
                <span className="text-sky-200/75">Remaining to Unlock</span>
                <span className="font-mono tabular-nums font-extrabold text-sky-300">
                  {Math.max(
                    0,
                    getTotalExpForLevel(previewBand.minLevel) - progress.currentExp
                  ).toLocaleString()}{' '}
                  EXP
                </span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setPreviewBand(null)}
                className="flex-1 min-h-[44px] rounded-2xl bg-white/10 text-sm font-bold text-white hover:bg-white/15"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewBand(null);
                  onOpenWallet();
                }}
                className="flex-1 min-h-[44px] rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A1002] text-sm font-extrabold"
              >
                Get Coins
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== HOW TO UPGRADE MODAL ==================== */}
      {showHowToUpgrade && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowHowToUpgrade(false)}
        >
          <div
            className="level-modal-pop w-full sm:max-w-md bg-[#0A1C34] border border-sky-300/25 rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#FDE047]" />
                <h3 className="text-lg font-extrabold text-white">How to Upgrade Level</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHowToUpgrade(false)}
                className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-sm text-sky-100/90">
              <div className="p-3.5 rounded-2xl bg-[#061326] border border-white/10 flex items-start gap-3">
                <Gift className="w-5 h-5 text-pink-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">Gift Coins on Stage (Only Way to Level Up)</p>
                  <p className="text-xs text-sky-200/75 mt-0.5">
                    Level never increases automatically. Every 1 DOSTI Coin gifted to a speaker awards <span className="text-[#FDE047] font-bold">1 EXP</span> and upgrades your Level.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#061326] border border-emerald-400/30 flex items-start gap-3">
                <Coins className="w-5 h-5 text-[#FDE047] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">Claim Coins Rewards from EXP Milestones</p>
                  <p className="text-xs text-sky-200/75 mt-0.5">
                    As your EXP unlocks Lv.2, Lv.5, Lv.10, Lv.25, Lv.46, Lv.50, Lv.53 and higher, tap <span className="text-[#FDE047] font-bold">Claim Coins</span> to add those Coins straight into your available Wallet balance.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#061326] border border-[#FDE047]/30 flex items-start gap-3">
                <Flame className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#FEF08A]">
                    Affordable Coins · {formatIndianCoinLabel(liveCoinRate.coinsPerBase)} /{' '}
                    {liveCoinRate.currencySymbol}{liveCoinRate.basePriceInr.toLocaleString()}
                  </p>
                  <p className="text-xs text-sky-200/80 mt-0.5">
                    Get{' '}
                    <span className="font-mono font-bold text-white">
                      {liveCoinRate.coinsPerBase.toLocaleString()} (
                      {formatIndianCoinLabel(liveCoinRate.coinsPerBase)})
                    </span>{' '}
                    Coins per {liveCoinRate.currencySymbol}
                    {liveCoinRate.basePriceInr.toLocaleString()} through Official Coin Sellers in
                    your Wallet.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowHowToUpgrade(false);
                  onOpenSvip();
                }}
                className="min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4 text-[#FDE047]" />
                Open SVIP
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowHowToUpgrade(false);
                  onOpenWallet();
                }}
                className="min-h-[44px] rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A1002] text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Coins className="w-4 h-4" />
                Recharge Coins
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
