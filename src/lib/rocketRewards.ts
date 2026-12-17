import type { RocketSettings } from '../types/yari';
import { getRocketLevelConfig } from './firestoreService';
import { formatCompactCoins } from './roomGiftCatalog';

export type RocketLevelNum = 1 | 2 | 3 | 4 | 5;
export type RocketRewardTab = 'top1' | 'top2' | 'top3' | 'in_room';

export type RocketRewardKind = 'ship' | 'coins' | 'exp' | 'entry' | 'frame' | 'loot_bag';

export interface RocketRewardCardItem {
  id: string;
  kind: RocketRewardKind;
  title: string;
  valueLabel: string;
  subLabel?: string;
  possibilityLabel?: string;
  stars?: number;
  accentColor: string;
}

export interface RocketLevelVisualTheme {
  level: RocketLevelNum;
  badgeLabel: string;
  tierTitle: string;
  shipPossibilityPct: number;
  shipValueCoins: number;
  top1Coins: number;
  top2Coins: number;
  top3Coins: number;
  top3ExpReward: number;
  itemDays: number;
  entryName: string;
  frameName: string;
  /** Primary metallic palette for rocket + pad glow */
  primaryHex: string;
  secondaryHex: string;
  glowRgba: string;
  padCoreHex: string;
  pillBg: string;
}

/**
 * Exact 5-Level Rocket rewards matching the reference video:
 * - EXP (15 times EXP) is awarded EXCLUSIVELY to Top 1, Top 2, and Top 3 gift senders!
 * - Lv.1: 9,000,000 EXP | Lv.2: 18,000,000 EXP | Lv.3: 54,000,000 EXP | Lv.4: 90,000,000 EXP | Lv.5: 144,000,000 EXP
 */
export const ROCKET_LEVEL_VISUAL_THEMES: Record<RocketLevelNum, RocketLevelVisualTheme> = {
  1: {
    level: 1,
    badgeLabel: 'LV.1',
    tierTitle: 'Emerald Striker',
    shipPossibilityPct: 8,
    shipValueCoins: 6_000_000,
    top1Coins: 500_000,
    top2Coins: 200_000,
    top3Coins: 100_000,
    top3ExpReward: 9_000_000,
    itemDays: 1,
    entryName: 'Cyber Supercar',
    frameName: 'Emerald Crest',
    primaryHex: '#14F1D9',
    secondaryHex: '#0D9488',
    glowRgba: 'rgba(20, 241, 217, 0.55)',
    padCoreHex: '#FDE047',
    pillBg: 'linear-gradient(90deg, #0D9488, #14B8A6)',
  },
  2: {
    level: 2,
    badgeLabel: 'LV.2',
    tierTitle: 'Amethyst Nova',
    shipPossibilityPct: 15,
    shipValueCoins: 6_000_000,
    top1Coins: 800_000,
    top2Coins: 400_000,
    top3Coins: 200_000,
    top3ExpReward: 18_000_000,
    itemDays: 2,
    entryName: 'Starlight Interceptor',
    frameName: 'Amethyst Halo',
    primaryHex: '#C084FC',
    secondaryHex: '#7C3AED',
    glowRgba: 'rgba(192, 132, 252, 0.55)',
    padCoreHex: '#E879F9',
    pillBg: 'linear-gradient(90deg, #6D28D9, #A855F7)',
  },
  3: {
    level: 3,
    badgeLabel: 'LV.3',
    tierTitle: 'Crimson Vanguard',
    shipPossibilityPct: 30,
    shipValueCoins: 6_000_000,
    top1Coins: 2_400_000,
    top2Coins: 1_200_000,
    top3Coins: 600_000,
    top3ExpReward: 54_000_000,
    itemDays: 3,
    entryName: 'Solaris Rocket Ride',
    frameName: 'Phoenix Flame Frame',
    primaryHex: '#FB7185',
    secondaryHex: '#EA580C',
    glowRgba: 'rgba(251, 113, 133, 0.55)',
    padCoreHex: '#FB923C',
    pillBg: 'linear-gradient(90deg, #C2410C, #F43F5E)',
  },
  4: {
    level: 4,
    badgeLabel: 'LV.4',
    tierTitle: 'Sapphire Sovereign',
    shipPossibilityPct: 45,
    shipValueCoins: 6_000_000,
    top1Coins: 4_000_000,
    top2Coins: 2_000_000,
    top3Coins: 1_000_000,
    top3ExpReward: 90_000_000,
    itemDays: 4,
    entryName: 'Sapphire Starjet',
    frameName: 'Ocean Sovereign Frame',
    primaryHex: '#38BDF8',
    secondaryHex: '#2563EB',
    glowRgba: 'rgba(56, 189, 248, 0.6)',
    padCoreHex: '#60A5FA',
    pillBg: 'linear-gradient(90deg, #1D4ED8, #38BDF8)',
  },
  5: {
    level: 5,
    badgeLabel: 'LV.5',
    tierTitle: 'Imperial Emperor',
    shipPossibilityPct: 60,
    shipValueCoins: 6_000_000,
    top1Coins: 6_000_000,
    top2Coins: 3_000_000,
    top3Coins: 1_600_000,
    top3ExpReward: 144_000_000,
    itemDays: 5,
    entryName: 'Imperial Dreadnought',
    frameName: 'Emperor Crown Frame',
    primaryHex: '#FDE047',
    secondaryHex: '#9333EA',
    glowRgba: 'rgba(253, 224, 71, 0.65)',
    padCoreHex: '#FACC15',
    pillBg: 'linear-gradient(90deg, #D97706, #FACC15)',
  },
};

const LEVEL_ITEM_STARS: Record<RocketLevelNum, number> = {
  1: 2,
  2: 3,
  3: 3,
  4: 4,
  5: 5,
};

export function getRocketRewardCards(
  level: RocketLevelNum,
  tab: RocketRewardTab,
  rocketSettings?: RocketSettings | null
): RocketRewardCardItem[] {
  const theme = ROCKET_LEVEL_VISUAL_THEMES[level];
  const cfg = getRocketLevelConfig(level, rocketSettings);
  const itemStars = LEVEL_ITEM_STARS[level];

  if (tab === 'top1') {
    return [
      {
        id: `lv${level}_top1_ship`,
        kind: 'ship',
        title: 'Golden Cruise Ship',
        valueLabel: theme.shipValueCoins.toString(),
        possibilityLabel: `${theme.shipPossibilityPct}% Possibility`,
        accentColor: '#FDE047',
      },
      {
        id: `lv${level}_top1_coins`,
        kind: 'coins',
        title: 'Top 1 Coins',
        valueLabel: theme.top1Coins.toString(),
        accentColor: '#FACC15',
      },
      {
        id: `lv${level}_top1_exp`,
        kind: 'exp',
        title: '15 times EXP',
        valueLabel: theme.top3ExpReward.toString(),
        subLabel: '15 times EXP',
        accentColor: '#FB923C',
      },
      {
        id: `lv${level}_top1_entry`,
        kind: 'entry',
        title: theme.entryName,
        valueLabel: `X ${theme.itemDays} Days`,
        stars: itemStars,
        accentColor: theme.primaryHex,
      },
      {
        id: `lv${level}_top1_frame`,
        kind: 'frame',
        title: theme.frameName,
        valueLabel: `X ${theme.itemDays} Days`,
        stars: itemStars,
        accentColor: theme.primaryHex,
      },
    ];
  }

  if (tab === 'top2') {
    return [
      {
        id: `lv${level}_top2_coins`,
        kind: 'coins',
        title: 'Top 2 Coins',
        valueLabel: theme.top2Coins.toString(),
        accentColor: '#FACC15',
      },
      {
        id: `lv${level}_top2_exp`,
        kind: 'exp',
        title: '15 times EXP',
        valueLabel: theme.top3ExpReward.toString(),
        subLabel: '15 times EXP',
        accentColor: '#FB923C',
      },
      {
        id: `lv${level}_top2_frame`,
        kind: 'frame',
        title: theme.frameName,
        valueLabel: `X ${theme.itemDays} Days`,
        stars: itemStars,
        accentColor: theme.primaryHex,
      },
    ];
  }

  if (tab === 'top3') {
    return [
      {
        id: `lv${level}_top3_coins`,
        kind: 'coins',
        title: 'Top 3 Coins',
        valueLabel: theme.top3Coins.toString(),
        accentColor: '#FACC15',
      },
      {
        id: `lv${level}_top3_exp`,
        kind: 'exp',
        title: '15 times EXP',
        valueLabel: theme.top3ExpReward.toString(),
        subLabel: '15 times EXP',
        accentColor: '#FB923C',
      },
    ];
  }

  // IN ROOM tab: Everyone in room gets Lucky Coin Loot Drop — NO EXP (EXP is Top 1–3 exclusive!)
  return [
    {
      id: `lv${level}_inroom_loot`,
      kind: 'coins',
      title: 'Room Coin Drop',
      valueLabel: `${formatCompactCoins(cfg.minClaim)}–${formatCompactCoins(cfg.maxClaim)}`,
      subLabel: 'Lucky Loot',
      accentColor: '#FACC15',
    },
    {
      id: `lv${level}_inroom_pool`,
      kind: 'loot_bag',
      title: 'Total Loot Pool',
      valueLabel: formatCompactCoins(cfg.lootPool),
      subLabel: 'In-Room Rain',
      accentColor: '#34D399',
    },
  ];
}
