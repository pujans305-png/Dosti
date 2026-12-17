import type { CpBond, PublicProfile } from '../types/yari';

export type MedalCategory = 'achievement' | 'gift' | 'activity';

export type MedalEmblemKind =
  | 'greedy_star'
  | 'gift_master'
  | 'charm_luminary'
  | 'gift_hero'
  | 'charm_master'
  | 'lucky_fruit'
  | 'lucky777'
  | 'gift_legend'
  | 'charm_star'
  | 'lucky_gift_king'
  | 'gift_king'
  | 'charm_legend'
  | 'rocket_star'
  | 'sign_in_star'
  | 'gift_star'
  | 'lucky_gift_star'
  | 'room_star'
  | 'mic_star'
  | 'social_expert'
  | 'lv5_cp'
  | 'lv6_friend'
  | 'star_gifter'
  | 'regular_gifter'
  | 'charm_lord'
  | 'rocket_collector'
  | 'gift_giver'
  | 'yari_1st'
  | 'first_recharge'
  | 'vip_pioneer'
  | 'top_room_admin'
  | 'star_follower'
  | 'crown_star';

export interface MedalPaletteTheme {
  accentHex: string;
  wingHex: string;
  coreFrom: string;
  coreTo: string;
  ribbonFrom: string;
  ribbonTo: string;
  ribbonText: string;
  glow: string;
}

export interface MedalTierDefinition {
  level: number;
  target: number;
  stars: 1 | 2 | 3 | 4 | 5;
  requirementText: string;
}

export interface MedalDefinition {
  id: string;
  name: string;
  category: MedalCategory;
  emblemKind: MedalEmblemKind;
  ribbonTop?: string;
  palette: MedalPaletteTheme;
  metricKey:
    | 'greedyCoins'
    | 'fruitCoins'
    | 'lucky777Coins'
    | 'gameCoins'
    | 'coinsSent'
    | 'coinsReceived'
    | 'level'
    | 'vipTier'
    | 'loginDays'
    | 'socialCount'
    | 'cpLevel'
    | 'friendLevel'
    | 'rechargePoints'
    | 'verifiedAccount';
  unitLabel: string;
  tiers: MedalTierDefinition[];
}

export interface EvaluatedMedal {
  def: MedalDefinition;
  currentValue: number;
  currentLevel: number; // 0 = locked, 1..max = unlocked level
  currentStars: 1 | 2 | 3 | 4 | 5;
  unlocked: boolean;
  maxLevel: number;
  nextTier: MedalTierDefinition;
  obtainedDateLabel: string | null;
}

export interface MedalUserContext {
  profile: PublicProfile;
  activeBonds?: CpBond[];
  followersCount?: number;
  followingCount?: number;
  friendsCount?: number;
  localGameStats?: {
    gameCoinsTotal?: number;
    greedyCoinsTotal?: number;
    lucky777CoinsTotal?: number;
    fruitCoinsTotal?: number;
  };
}

const PALETTES: Record<string, MedalPaletteTheme> = {
  gold: {
    accentHex: '#FACC15',
    wingHex: '#FDE047',
    coreFrom: '#4A2204',
    coreTo: '#160902',
    ribbonFrom: '#FFF3B0',
    ribbonTo: '#D97706',
    ribbonText: '#230D02',
    glow: 'rgba(250, 204, 21, 0.5)',
  },
  crimson: {
    accentHex: '#FB7185',
    wingHex: '#FDE047',
    coreFrom: '#580B1F',
    coreTo: '#1C030A',
    ribbonFrom: '#FFE4E6',
    ribbonTo: '#E11D48',
    ribbonText: '#29030E',
    glow: 'rgba(244, 63, 94, 0.52)',
  },
  violet: {
    accentHex: '#C084FC',
    wingHex: '#FDE047',
    coreFrom: '#3B0F66',
    coreTo: '#130526',
    ribbonFrom: '#F3E8FF',
    ribbonTo: '#7E22CE',
    ribbonText: '#1A0433',
    glow: 'rgba(168, 85, 247, 0.52)',
  },
  emerald: {
    accentHex: '#34D399',
    wingHex: '#FDE047',
    coreFrom: '#064E3B',
    coreTo: '#022018',
    ribbonFrom: '#D1FAE5',
    ribbonTo: '#059669',
    ribbonText: '#022C22',
    glow: 'rgba(16, 185, 129, 0.5)',
  },
  sky: {
    accentHex: '#38BDF8',
    wingHex: '#FDE047',
    coreFrom: '#0C4A6E',
    coreTo: '#061B2E',
    ribbonFrom: '#E0F2FE',
    ribbonTo: '#0284C7',
    ribbonText: '#041E30',
    glow: 'rgba(56, 189, 248, 0.5)',
  },
  pink: {
    accentHex: '#F472B6',
    wingHex: '#FDE047',
    coreFrom: '#701A4B',
    coreTo: '#240619',
    ribbonFrom: '#FCE7F3',
    ribbonTo: '#DB2777',
    ribbonText: '#2E051B',
    glow: 'rgba(244, 114, 182, 0.54)',
  },
  amber: {
    accentHex: '#FB923C',
    wingHex: '#FDE047',
    coreFrom: '#662407',
    coreTo: '#220A02',
    ribbonFrom: '#FFEDD5',
    ribbonTo: '#EA580C',
    ribbonText: '#2A0E03',
    glow: 'rgba(249, 115, 22, 0.5)',
  },
};

function makeCoinTiers(
  actionPrefix: string,
  targets: number[],
  starsMap?: (1 | 2 | 3 | 4 | 5)[]
): MedalTierDefinition[] {
  return targets.map((target, idx) => {
    const level = idx + 1;
    const defaultStar: 1 | 2 | 3 | 4 | 5 =
      level >= 9 ? 5 : level >= 7 ? 4 : level >= 5 ? 3 : level >= 3 ? 2 : 1;
    return {
      level,
      target,
      stars: starsMap ? starsMap[idx] ?? defaultStar : defaultStar,
      requirementText: `${actionPrefix} ${target.toLocaleString()} coins`,
    };
  });
}

function makeSimpleTiers(
  targets: number[],
  formatter: (target: number) => string,
  starsMap?: (1 | 2 | 3 | 4 | 5)[]
): MedalTierDefinition[] {
  return targets.map((target, idx) => {
    const level = idx + 1;
    const defaultStar: 1 | 2 | 3 | 4 | 5 =
      level >= 8 ? 5 : level >= 6 ? 4 : level >= 4 ? 3 : level >= 2 ? 2 : 1;
    return {
      level,
      target,
      stars: starsMap ? starsMap[idx] ?? defaultStar : defaultStar,
      requirementText: formatter(target),
    };
  });
}

const GAME_TARGETS_10 = [
  50_000,
  200_000,
  1_000_000,
  5_000_000,
  20_000_000,
  60_000_000,
  150_000_000,
  300_000_000,
  500_000_000,
  1_000_000_000,
];

const CHARM_TARGETS_10 = [
  50_000,
  250_000,
  1_000_000,
  5_000_000,
  25_000_000,
  80_000_000,
  180_000_000,
  320_000_000,
  440_000_000,
  540_000_000,
];

const GIFT_HIGH_TARGETS_10 = [
  100_000,
  500_000,
  2_000_000,
  10_000_000,
  40_000_000,
  100_000_000,
  250_000_000,
  500_000_000,
  750_000_000,
  1_000_000_000,
];

export const MEDAL_CATALOG: MedalDefinition[] = [
  // ==================== ACHIEVEMENT TAB ====================
  {
    id: 'greedy_star',
    name: 'Greedy Star',
    category: 'achievement',
    emblemKind: 'greedy_star',
    palette: PALETTES.amber,
    metricKey: 'greedyCoins',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Participating in Greedy gameplay consumes', GAME_TARGETS_10, [1, 2, 2, 3, 3, 4, 4, 5, 5, 5]),
  },
  {
    id: 'gift_master',
    name: 'Gift Master',
    category: 'achievement',
    emblemKind: 'gift_master',
    palette: PALETTES.violet,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Sent a total of', GIFT_HIGH_TARGETS_10, [1, 1, 2, 2, 3, 3, 4, 4, 4, 4]),
  },
  {
    id: 'charm_luminary',
    name: 'Charm Luminary',
    category: 'achievement',
    emblemKind: 'charm_luminary',
    palette: PALETTES.pink,
    metricKey: 'coinsReceived',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Received a total of', GIFT_HIGH_TARGETS_10, [1, 1, 2, 2, 3, 3, 4, 4, 4, 4]),
  },
  {
    id: 'gift_hero',
    name: 'Gift Hero',
    category: 'achievement',
    emblemKind: 'gift_hero',
    palette: PALETTES.crimson,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Sending room gifts reaches', CHARM_TARGETS_10, [1, 2, 2, 3, 3, 3, 4, 4, 4, 4]),
  },
  {
    id: 'charm_master',
    name: 'Charm Master',
    category: 'achievement',
    emblemKind: 'charm_master',
    palette: PALETTES.pink,
    metricKey: 'coinsReceived',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Charm prestige reaches', CHARM_TARGETS_10, [1, 1, 2, 2, 2, 3, 3, 3, 3, 3]),
  },
  {
    id: 'lucky_fruit_star',
    name: 'Lucky Fruit Star',
    category: 'achievement',
    emblemKind: 'lucky_fruit',
    palette: PALETTES.crimson,
    metricKey: 'fruitCoins',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Participating in Lucky Fruit gameplay consumes', GAME_TARGETS_10, [1, 2, 2, 3, 3, 4, 4, 5, 5, 5]),
  },
  {
    id: 'lucky777_star',
    name: 'Lucky777 Star',
    category: 'achievement',
    emblemKind: 'lucky777',
    palette: PALETTES.gold,
    metricKey: 'lucky777Coins',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Participating in Lucky777 gameplay consumes', [
      50_000,
      200_000,
      1_000_000,
      30_000_000,
      100_000_000,
      200_000_000,
      300_000_000,
      450_000_000,
      650_000_000,
      1_000_000_000,
    ], [1, 2, 2, 3, 3, 4, 4, 5, 5, 5]),
  },
  {
    id: 'gift_legend',
    name: 'Gift Legend',
    category: 'achievement',
    emblemKind: 'gift_legend',
    palette: PALETTES.emerald,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Gifted room friends totaling', GIFT_HIGH_TARGETS_10, [1, 1, 2, 2, 2, 3, 3, 3, 3, 3]),
  },
  {
    id: 'charm_star',
    name: 'Charm Star',
    category: 'achievement',
    emblemKind: 'charm_star',
    palette: PALETTES.violet,
    metricKey: 'coinsReceived',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Received a total of', CHARM_TARGETS_10, [1, 1, 1, 2, 2, 2, 2, 2, 2, 2]),
  },
  {
    id: 'lucky_gift_king',
    name: 'Lucky Gift King',
    category: 'achievement',
    emblemKind: 'lucky_gift_king',
    palette: PALETTES.amber,
    metricKey: 'gameCoins',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Lucky Games & Gift wagers consume', GAME_TARGETS_10, [1, 1, 1, 2, 2, 2, 2, 2, 2, 2]),
  },
  {
    id: 'gift_king',
    name: 'Gift King',
    category: 'achievement',
    emblemKind: 'gift_king',
    palette: PALETTES.sky,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Royal wealth gifting reaches', [
      5_000_000,
      20_000_000,
      60_000_000,
      150_000_000,
      300_000_000,
      600_000_000,
      1_000_000_000,
      2_000_000_000,
      3_500_000_000,
      5_000_000_000,
    ], [2, 2, 3, 3, 4, 4, 5, 5, 5, 5]),
  },
  {
    id: 'charm_legend',
    name: 'Charm Legend',
    category: 'achievement',
    emblemKind: 'charm_legend',
    palette: PALETTES.violet,
    metricKey: 'coinsReceived',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Iconic star charm reaches', [
      5_000_000,
      20_000_000,
      60_000_000,
      150_000_000,
      300_000_000,
      600_000_000,
      1_000_000_000,
      2_000_000_000,
      3_500_000_000,
      5_000_000_000,
    ], [2, 2, 3, 3, 4, 4, 5, 5, 5, 5]),
  },
  {
    id: 'rocket_star',
    name: 'Rocket Star',
    category: 'achievement',
    emblemKind: 'rocket_star',
    palette: PALETTES.sky,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Room Rocket fuel & launches reach', [
      100_000,
      1_000_000,
      5_000_000,
      20_000_000,
      50_000_000,
      100_000_000,
      200_000_000,
      350_000_000,
      500_000_000,
      1_000_000_000,
    ], [1, 2, 2, 3, 3, 4, 4, 4, 4, 4]),
  },
  {
    id: 'sign_in_star',
    name: 'Sign In Star',
    category: 'achievement',
    emblemKind: 'sign_in_star',
    palette: PALETTES.emerald,
    metricKey: 'loginDays',
    unitLabel: 'days',
    tiers: makeSimpleTiers(
      [1, 3, 7, 14, 30, 60, 100, 180, 270, 365],
      (t) => `Active daily check-ins on DOSTI reach ${t} day${t > 1 ? 's' : ''}`,
      [1, 1, 2, 2, 2, 3, 3, 3, 4, 5]
    ),
  },
  {
    id: 'gift_star',
    name: 'Gift Star',
    category: 'achievement',
    emblemKind: 'gift_star',
    palette: PALETTES.sky,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Total gifts sent reach', [
      1_000,
      10_000,
      50_000,
      200_000,
      1_000_000,
      5_000_000,
      20_000_000,
      60_000_000,
      150_000_000,
      400_000_000,
    ], [1, 1, 2, 2, 2, 2, 3, 3, 4, 4]),
  },
  {
    id: 'lucky_gift_star',
    name: 'Lucky Gift Star',
    category: 'achievement',
    emblemKind: 'lucky_gift_star',
    palette: PALETTES.gold,
    metricKey: 'gameCoins',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Participating in all DOSTI mini-games consumes', [
      10_000,
      50_000,
      250_000,
      1_000_000,
      5_000_000,
      20_000_000,
      60_000_000,
      150_000_000,
      300_000_000,
      600_000_000,
    ], [1, 1, 2, 2, 2, 3, 3, 4, 4, 5]),
  },
  {
    id: 'room_star',
    name: 'Room Star',
    category: 'achievement',
    emblemKind: 'room_star',
    ribbonTop: 'Dosti 1st',
    palette: PALETTES.amber,
    metricKey: 'level',
    unitLabel: 'Lv',
    tiers: makeSimpleTiers(
      [1, 3, 6, 10, 15, 22, 30, 40, 55, 80],
      (t) => `Reach Wealth Level ${t} in Voice Rooms`,
      [1, 1, 2, 2, 2, 3, 3, 4, 4, 5]
    ),
  },
  {
    id: 'mic_star',
    name: 'Mic Star',
    category: 'achievement',
    emblemKind: 'mic_star',
    ribbonTop: 'Dosti 1st',
    palette: PALETTES.amber,
    metricKey: 'level',
    unitLabel: 'Lv',
    tiers: makeSimpleTiers(
      [2, 5, 8, 12, 18, 25, 35, 45, 65, 90],
      (t) => `Stage speaker & Level ${t} milestone`,
      [1, 1, 2, 2, 2, 3, 3, 4, 4, 5]
    ),
  },
  {
    id: 'social_expert',
    name: 'Social Expert',
    category: 'achievement',
    emblemKind: 'social_expert',
    ribbonTop: 'Dosti 1st',
    palette: PALETTES.sky,
    metricKey: 'socialCount',
    unitLabel: 'connections',
    tiers: makeSimpleTiers(
      [1, 3, 6, 12, 25, 50, 100, 200, 350, 500],
      (t) => `Build ${t} Followers & Friends connections`,
      [1, 1, 2, 2, 3, 3, 3, 4, 4, 5]
    ),
  },
  {
    id: 'lv5_cp',
    name: 'Lv.5 CP',
    category: 'achievement',
    emblemKind: 'lv5_cp',
    palette: PALETTES.pink,
    metricKey: 'cpLevel',
    unitLabel: 'Lv',
    tiers: makeSimpleTiers(
      [1, 2, 3, 4, 5],
      (t) => `Raise your Couple (CP) Bond to Level ${t}`,
      [1, 2, 2, 3, 4]
    ),
  },
  {
    id: 'lv6_friend',
    name: 'Lv.6 Friend',
    category: 'achievement',
    emblemKind: 'lv6_friend',
    palette: PALETTES.emerald,
    metricKey: 'friendLevel',
    unitLabel: 'Lv',
    tiers: makeSimpleTiers(
      [1, 2, 3, 4, 5, 6],
      (t) => `Raise a Best Friend Bond to Level ${t}`,
      [1, 2, 2, 3, 3, 4]
    ),
  },

  // ==================== GIFT TAB ====================
  {
    id: 'gift_giver',
    name: 'Gift Giver',
    category: 'gift',
    emblemKind: 'gift_giver',
    ribbonTop: 'Dosti 1st',
    palette: PALETTES.amber,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Gift friends & hosts totaling', [
      100,
      5_000,
      50_000,
      250_000,
      1_000_000,
      5_000_000,
      25_000_000,
      80_000_000,
      250_000_000,
      600_000_000,
    ], [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]),
  },
  {
    id: 'regular_gifter',
    name: 'Regular Gifter',
    category: 'gift',
    emblemKind: 'regular_gifter',
    palette: PALETTES.gold,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Consistent room gifting reaches', [
      25_000,
      150_000,
      750_000,
      3_000_000,
      15_000_000,
      50_000_000,
      150_000_000,
      400_000_000,
    ], [1, 2, 2, 3, 3, 4, 4, 5]),
  },
  {
    id: 'star_gifter',
    name: 'Star Gifter',
    category: 'gift',
    emblemKind: 'star_gifter',
    ribbonTop: 'Dosti 1st',
    palette: PALETTES.sky,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Star Gifter milestone reaches', [
      500_000,
      2_500_000,
      10_000_000,
      35_000_000,
      100_000_000,
      300_000_000,
      750_000_000,
      1_500_000_000,
    ], [2, 2, 3, 3, 4, 4, 5, 5]),
  },
  {
    id: 'charm_lord',
    name: 'Charm Lord',
    category: 'gift',
    emblemKind: 'charm_lord',
    palette: PALETTES.violet,
    metricKey: 'coinsReceived',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Received luxury room gifts totaling', [
      100_000,
      500_000,
      2_500_000,
      10_000_000,
      50_000_000,
      150_000_000,
      400_000_000,
      1_000_000_000,
    ], [1, 2, 2, 3, 3, 4, 4, 5]),
  },
  {
    id: 'rocket_collector',
    name: 'Rocket Collector',
    category: 'gift',
    emblemKind: 'rocket_collector',
    ribbonTop: 'Dosti 1st',
    palette: PALETTES.crimson,
    metricKey: 'coinsSent',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Contribute room gifts toward Rocket launches', [
      200_000,
      2_000_000,
      10_000_000,
      50_000_000,
      150_000_000,
      400_000_000,
    ], [1, 2, 3, 3, 4, 5]),
  },

  // ==================== ACTIVITY TAB ====================
  {
    id: 'yari_1st',
    name: 'Dosti 1st',
    category: 'activity',
    emblemKind: 'yari_1st',
    palette: PALETTES.sky,
    metricKey: 'verifiedAccount',
    unitLabel: 'account',
    tiers: [
      {
        level: 1,
        target: 1,
        stars: 3,
        requirementText: 'Verified DOSTI Social Voice member badge',
      },
    ],
  },
  {
    id: 'first_recharge',
    name: 'First recharge',
    category: 'activity',
    emblemKind: 'first_recharge',
    palette: PALETTES.sky,
    metricKey: 'rechargePoints',
    unitLabel: 'coins',
    tiers: makeCoinTiers('Recharge coins in Wallet / Seller center', [
      10_000,
      500_000,
      5_000_000,
      80_000_000,
      300_000_000,
    ], [1, 2, 3, 4, 5]),
  },
  {
    id: 'vip_pioneer',
    name: 'Crown Star',
    category: 'activity',
    emblemKind: 'crown_star',
    palette: PALETTES.gold,
    metricKey: 'vipTier',
    unitLabel: 'SVIP',
    tiers: makeSimpleTiers(
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      (t) => `Unlock Noble SVIP Tier ${t}`,
      [1, 2, 2, 3, 3, 4, 4, 5, 5]
    ),
  },
  {
    id: 'top_room_admin',
    name: 'Top RoomAdmin',
    category: 'activity',
    emblemKind: 'top_room_admin',
    palette: PALETTES.amber,
    metricKey: 'level',
    unitLabel: 'Lv',
    tiers: makeSimpleTiers(
      [1, 5, 10, 20, 35, 50],
      (t) => `Reach Level ${t} as an active Room Host / Admin`,
      [1, 2, 2, 3, 4, 5]
    ),
  },
  {
    id: 'star_follower',
    name: 'Star Follower',
    category: 'activity',
    emblemKind: 'star_follower',
    palette: PALETTES.violet,
    metricKey: 'socialCount',
    unitLabel: 'connections',
    tiers: makeSimpleTiers(
      [1, 5, 15, 30, 60, 120],
      (t) => `Follow & connect with ${t} DOSTI creators`,
      [1, 2, 2, 3, 4, 5]
    ),
  },
];

export function getMedalDefinitionById(id: string): MedalDefinition | undefined {
  return MEDAL_CATALOG.find((m) => m.id === id);
}

const LOCAL_GAME_STATS_PREFIX = 'yari_game_medal_stats_v1_';
const OBTAINED_DATES_PREFIX = 'yari_medal_dates_v1_';

export interface LocalGameMedalStats {
  gameCoinsTotal: number;
  greedyCoinsTotal: number;
  lucky777CoinsTotal: number;
  fruitCoinsTotal: number;
}

export function readLocalGameMedalStats(uid: string): LocalGameMedalStats {
  if (typeof window === 'undefined' || !uid) {
    return { gameCoinsTotal: 0, greedyCoinsTotal: 0, lucky777CoinsTotal: 0, fruitCoinsTotal: 0 };
  }
  try {
    const raw = window.localStorage.getItem(`${LOCAL_GAME_STATS_PREFIX}${uid}`);
    if (!raw) return { gameCoinsTotal: 0, greedyCoinsTotal: 0, lucky777CoinsTotal: 0, fruitCoinsTotal: 0 };
    const p = JSON.parse(raw) as Partial<LocalGameMedalStats>;
    return {
      gameCoinsTotal: Math.max(0, Number(p.gameCoinsTotal) || 0),
      greedyCoinsTotal: Math.max(0, Number(p.greedyCoinsTotal) || 0),
      lucky777CoinsTotal: Math.max(0, Number(p.lucky777CoinsTotal) || 0),
      fruitCoinsTotal: Math.max(0, Number(p.fruitCoinsTotal) || 0),
    };
  } catch {
    return { gameCoinsTotal: 0, greedyCoinsTotal: 0, lucky777CoinsTotal: 0, fruitCoinsTotal: 0 };
  }
}

export function recordLocalGameWager(
  uid: string,
  gameKey: string,
  wageredCoins: number
): LocalGameMedalStats {
  const prev = readLocalGameMedalStats(uid);
  if (!uid || wageredCoins <= 0) return prev;
  const low = gameKey.toLowerCase();
  const next: LocalGameMedalStats = {
    gameCoinsTotal: prev.gameCoinsTotal + wageredCoins,
    greedyCoinsTotal:
      prev.greedyCoinsTotal + (low.includes('greedy') ? wageredCoins : 0),
    lucky777CoinsTotal:
      prev.lucky777CoinsTotal + (low.includes('lucky777') || low.includes('lucky77') ? wageredCoins : 0),
    fruitCoinsTotal:
      prev.fruitCoinsTotal + (low.includes('fruit') ? wageredCoins : 0),
  };
  try {
    window.localStorage.setItem(`${LOCAL_GAME_STATS_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function readObtainedDateMap(uid: string): Record<string, string> {
  if (typeof window === 'undefined' || !uid) return {};
  try {
    const raw = window.localStorage.getItem(`${OBTAINED_DATES_PREFIX}${uid}`);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function formatShortDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function evaluateAllMedals(ctx: MedalUserContext): EvaluatedMedal[] {
  const { profile, activeBonds = [], followersCount = 0, followingCount = 0, friendsCount = 0, localGameStats } = ctx;

  const greedyCoins = Math.max(profile.greedyCoinsTotal || 0, localGameStats?.greedyCoinsTotal || 0);
  const lucky777Coins = Math.max(profile.lucky777CoinsTotal || 0, localGameStats?.lucky777CoinsTotal || 0);
  const fruitCoins = Math.max(profile.fruitCoinsTotal || 0, localGameStats?.fruitCoinsTotal || 0);
  const gameCoins = Math.max(profile.gameCoinsTotal || 0, localGameStats?.gameCoinsTotal || 0);
  const coinsSent = Math.max(0, profile.coinsSentTotal || 0);
  const coinsReceived = Math.max(0, profile.coinsReceivedTotal || 0);
  const level = Math.max(1, profile.level || 1);
  const vipTier = Math.max(0, profile.vipTier || 0);
  const loginDays = Math.max(1, profile.loginStreakDays || 1);
  const socialCount = Math.max(0, followersCount + followingCount + friendsCount);
  const rechargePoints = Math.max(
    profile.monthlyRechargePoints || 0,
    vipTier > 0 ? 80_000_000 : 0
  );

  let maxCpLevel = profile.cpPartnerName ? 1 : 0;
  let maxFriendLevel = friendsCount > 0 ? 1 : 0;
  activeBonds.forEach((b) => {
    if (b.status !== 'active') return;
    if (b.bondType === 'cp') maxCpLevel = Math.max(maxCpLevel, b.level || 1);
    if (b.bondType === 'friend') maxFriendLevel = Math.max(maxFriendLevel, b.level || 1);
  });

  const metricMap: Record<MedalDefinition['metricKey'], number> = {
    greedyCoins,
    fruitCoins,
    lucky777Coins,
    gameCoins,
    coinsSent,
    coinsReceived,
    level,
    vipTier,
    loginDays,
    socialCount,
    cpLevel: maxCpLevel,
    friendLevel: maxFriendLevel,
    rechargePoints,
    verifiedAccount: 1,
  };

  const savedDates = readObtainedDateMap(profile.uid);
  const fallbackDate =
    profile.createdAt && typeof profile.createdAt.toDate === 'function'
      ? formatShortDate(profile.createdAt.toDate())
      : formatShortDate(new Date());
  let datesDirty = false;

  const evaluated = MEDAL_CATALOG.map((def): EvaluatedMedal => {
    const currentValue = metricMap[def.metricKey] ?? 0;
    let currentLevel = 0;
    for (const tier of def.tiers) {
      if (currentValue >= tier.target) {
        currentLevel = tier.level;
      }
    }
    const unlocked = currentLevel > 0;
    const maxLevel = def.tiers.length;
    const activeTier = unlocked
      ? def.tiers[currentLevel - 1]
      : def.tiers[0];
    const nextTier =
      currentLevel < maxLevel ? def.tiers[currentLevel] : def.tiers[maxLevel - 1];

    let obtainedDateLabel: string | null = null;
    if (unlocked) {
      if (savedDates[def.id]) {
        obtainedDateLabel = savedDates[def.id];
      } else {
        obtainedDateLabel = fallbackDate;
        savedDates[def.id] = obtainedDateLabel;
        datesDirty = true;
      }
    }

    return {
      def,
      currentValue,
      currentLevel,
      currentStars: activeTier.stars,
      unlocked,
      maxLevel,
      nextTier,
      obtainedDateLabel,
    };
  });

  if (datesDirty && typeof window !== 'undefined' && profile.uid) {
    try {
      window.localStorage.setItem(
        `${OBTAINED_DATES_PREFIX}${profile.uid}`,
        JSON.stringify(savedDates)
      );
    } catch {
      // ignore
    }
  }

  return evaluated;
}

export function buildAdminMedalToken(label: string): string {
  return `admin_medal:${label.trim()}`;
}

export function parseAdminMedalToken(token: string): string | null {
  if (!token.startsWith('admin_medal:')) return null;
  const label = token.slice('admin_medal:'.length).trim();
  return label || null;
}

export function getDefaultWornMedalIds(
  profile: PublicProfile,
  evaluated: EvaluatedMedal[]
): string[] {
  const result: string[] = [];
  (profile.medals || []).forEach((raw) => {
    const clean = raw.trim();
    if (clean && result.length < 10) {
      result.push(buildAdminMedalToken(clean));
    }
  });
  evaluated
    .filter((m) => m.unlocked)
    .sort((a, b) => b.currentLevel - a.currentLevel || b.currentStars - a.currentStars)
    .forEach((m) => {
      if (result.length < 10 && !result.includes(m.def.id)) {
        result.push(m.def.id);
      }
    });
  return result.slice(0, 10);
}
