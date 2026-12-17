import type { RoomBackgroundKey, SvipSettings } from '../types/yari';

export const YARI_ASSETS = {
  logo: '/dosti-logo.png',
  vipBanner: '/src/assets/images/vip_banner_gold_1797100878813.jpg',
  svip: {
    monarchCrest: '/src/assets/images/svip_monarch_crest_1797141709202.jpg',
    imperialEntrance: '/src/assets/images/svip_imperial_entrance_1797141710341.jpg',
    privilegeMedallion: '/src/assets/images/svip_privilege_medallion_1797141708936.jpg',
    vipPlus: '/src/assets/images/vip_plus_horse_crest_1797417527260.jpg',
    guardians: {
      1: '/src/assets/images/svip1_wolf_crest_1797142131227.jpg',
      2: '/src/assets/images/svip2_leopard_crest_1797142131053.jpg',
      3: '/src/assets/images/svip3_bear_crest_1797142132474.jpg',
      4: '/src/assets/images/svip4_lion_crest_1797142133183.jpg',
      5: '/src/assets/images/svip5_dragon_crest_1797142135850.jpg',
      6: '/src/assets/images/svip6_gorilla_crest_1797417528446.jpg',
      7: '/src/assets/images/svip7_elephant_crest_1797417528234.jpg',
      8: '/src/assets/images/svip8_fire_dragon_crest_1797417529684.jpg',
      9: '/src/assets/images/svip9_sovereign_knight_crest_1797417530344.jpg',
    } as Record<number, string>,
  },
  roomBackgrounds: {
    royal: '/src/assets/images/room_bg_royal_1797100878231.jpg',
    midnight: '/src/assets/images/room_bg_midnight_1797100879811.jpg',
    velvet: '/src/assets/images/room_bg_velvet_1797100877994.jpg',
    obsidian: '',
  } as Record<RoomBackgroundKey, string>,
};

export const ROOM_BACKGROUND_META: {
  key: RoomBackgroundKey;
  label: string;
  fallbackGradient: string;
}[] = [
  {
    key: 'royal',
    label: 'Royal Amethyst Lounge',
    fallbackGradient: 'from-[#1B102E] via-[#0E091A] to-[#07060B]',
  },
  {
    key: 'midnight',
    label: 'Midnight Twilight Arch',
    fallbackGradient: 'from-[#14112B] via-[#0B0917] to-[#07060B]',
  },
  {
    key: 'velvet',
    label: 'Velvet Acoustic Stage',
    fallbackGradient: 'from-[#22122A] via-[#100917] to-[#07060B]',
  },
  {
    key: 'obsidian',
    label: 'Obsidian Gold Minimal',
    fallbackGradient: 'from-[#16131E] via-[#0B0910] to-[#07060B]',
  },
];

export const ROOM_CATEGORIES = [
  'Chat',
  'Music',
  'Gaming',
  'Dating',
  'Poetry',
  'Language',
  'VIP Lounge',
] as const;

export interface CoinRatePackage {
  id: string;
  inr: number;
  coins: number;
  sellerBonusCoins: number;
  shortLabel: string;
  tag?: string;
}

/** Official DOSTI coin rate: ₹100 = 10 Million (1 Crore) Coins · ₹800 = 80M unlocks SVIP 1 automatically */
export const COIN_RATE_PACKAGES: CoinRatePackage[] = [
  { id: 'pack_100', inr: 100, coins: 10_000_000, sellerBonusCoins: 11_000_000, shortLabel: '10M', tag: 'Starter' },
  { id: 'pack_300', inr: 300, coins: 30_000_000, sellerBonusCoins: 33_000_000, shortLabel: '30M' },
  { id: 'pack_500', inr: 500, coins: 50_000_000, sellerBonusCoins: 55_000_000, shortLabel: '50M', tag: 'Popular' },
  { id: 'pack_800', inr: 800, coins: 80_000_000, sellerBonusCoins: 88_000_000, shortLabel: '80M', tag: 'SVIP 1 Auto' },
  { id: 'pack_2000', inr: 2000, coins: 200_000_000, sellerBonusCoins: 220_000_000, shortLabel: '200M', tag: 'VIP Bulk' },
];

export const VIP_PLUS_THRESHOLD_POINTS = 40_000_000; // ₹400 = 40M Coins
export const SVIP_AUTO_THRESHOLDS: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, number> = {
  1: 80_000_000,     // ₹800 = 80M Coins -> SVIP 1 Auto
  2: 160_000_000,    // ₹1,600 = 160M Coins -> SVIP 2 Auto
  3: 300_000_000,    // ₹3,000 = 300M Coins -> SVIP 3 Auto
  4: 500_000_000,    // ₹5,000 = 500M Coins -> SVIP 4 Auto
  5: 1_000_000_000,  // ₹10,000 = 1B Coins -> SVIP 5 Auto
  6: 3_000_000_000,  // 3B Coins -> SVIP 6 Auto
  7: 5_100_000_000,  // 5.1B Coins -> SVIP 7 Auto
  8: 8_100_000_000,  // 8.1B Coins -> SVIP 8 Auto
  9: 13_500_000_000, // 13.5B Coins -> SVIP 9 Auto
};

export const DEFAULT_SVIP_SETTINGS: SvipSettings = {
  id: 'svip_settings',
  vipPlusThreshold: VIP_PLUS_THRESHOLD_POINTS,
  svip1Threshold: SVIP_AUTO_THRESHOLDS[1],
  svip2Threshold: SVIP_AUTO_THRESHOLDS[2],
  svip3Threshold: SVIP_AUTO_THRESHOLDS[3],
  svip4Threshold: SVIP_AUTO_THRESHOLDS[4],
  svip5Threshold: SVIP_AUTO_THRESHOLDS[5],
  svip6Threshold: SVIP_AUTO_THRESHOLDS[6],
  svip7Threshold: SVIP_AUTO_THRESHOLDS[7],
  svip8Threshold: SVIP_AUTO_THRESHOLDS[8],
  svip9Threshold: SVIP_AUTO_THRESHOLDS[9],
  validityDays: 30,
  autoUnlockOnRecharge: true,
  autoGrantBagItems: true,
  autoEquipOnUnlock: true,
  updatedAt: null,
};

let liveSvipSettings: SvipSettings = DEFAULT_SVIP_SETTINGS;
const svipSettingsListeners = new Set<(settings: SvipSettings) => void>();

export function getLiveSvipSettings(): SvipSettings {
  return liveSvipSettings;
}

export function setLiveSvipSettings(next: Partial<SvipSettings> | null | undefined): void {
  if (!next) {
    liveSvipSettings = DEFAULT_SVIP_SETTINGS;
  } else {
    liveSvipSettings = {
      ...DEFAULT_SVIP_SETTINGS,
      ...next,
      id: 'svip_settings',
    };
  }
  svipSettingsListeners.forEach((fn) => fn(liveSvipSettings));
}

export function subscribeLiveSvipSettings(listener: (settings: SvipSettings) => void): () => void {
  svipSettingsListeners.add(listener);
  listener(liveSvipSettings);
  return () => {
    svipSettingsListeners.delete(listener);
  };
}

export function getTierThresholdFromSettings(tier: number, settings: SvipSettings = liveSvipSettings): number {
  switch (tier) {
    case 0:
      return Math.max(100, Number(settings.vipPlusThreshold || DEFAULT_SVIP_SETTINGS.vipPlusThreshold));
    case 1:
      return Math.max(100, Number(settings.svip1Threshold || DEFAULT_SVIP_SETTINGS.svip1Threshold));
    case 2:
      return Math.max(100, Number(settings.svip2Threshold || DEFAULT_SVIP_SETTINGS.svip2Threshold));
    case 3:
      return Math.max(100, Number(settings.svip3Threshold || DEFAULT_SVIP_SETTINGS.svip3Threshold));
    case 4:
      return Math.max(100, Number(settings.svip4Threshold || DEFAULT_SVIP_SETTINGS.svip4Threshold));
    case 5:
      return Math.max(100, Number(settings.svip5Threshold || DEFAULT_SVIP_SETTINGS.svip5Threshold));
    case 6:
      return Math.max(100, Number(settings.svip6Threshold || DEFAULT_SVIP_SETTINGS.svip6Threshold));
    case 7:
      return Math.max(100, Number(settings.svip7Threshold || DEFAULT_SVIP_SETTINGS.svip7Threshold));
    case 8:
      return Math.max(100, Number(settings.svip8Threshold || DEFAULT_SVIP_SETTINGS.svip8Threshold));
    case 9:
      return Math.max(100, Number(settings.svip9Threshold || DEFAULT_SVIP_SETTINGS.svip9Threshold));
    default:
      return Math.max(100, Number(settings.svip1Threshold || DEFAULT_SVIP_SETTINGS.svip1Threshold));
  }
}

export function formatCompactCoins(value: number): string {
  const num = Number(value || 0);
  if (num >= 1_000_000_000) {
    const b = num / 1_000_000_000;
    return `${Number.isInteger(b) ? b.toFixed(0) : b.toFixed(1).replace(/\.0$/, '')}B`;
  }
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `${Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (num >= 1_000) {
    const k = num / 1_000;
    return `${Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return num.toLocaleString();
}

export interface SvipTierSpec {
  tier: number;
  roman: string;
  shortName: string;
  guardianName: string;
  name: string;
  title: string;
  cost: number;
  inrTarget: number;
  validityDays: number;
  perks: string;
  entranceLabel: string;
  frameLabel: string;
  chatStyleLabel: string;
  pageBg: string;
  stageGradient: string;
  cardGradient: string;
  identityCardBg: string;
  borderAccent: string;
  accentText: string;
  accentHex: string;
  secondaryHex: string;
  ribbonGradient: string;
  ringGradient: string;
  glowColor: string;
  emblemImage: string;
}

export const DEFAULT_VIP_TIERS: SvipTierSpec[] = [
  {
    tier: 1,
    roman: 'I',
    shortName: 'Wolf',
    guardianName: 'Silverfang Wolf',
    name: 'SVIP 1 · Bronze Wolf',
    title: 'Bronze Wolf Guardian',
    cost: 80_000_000,
    inrTarget: 800,
    validityDays: 30,
    perks: 'Bronze wolf medal, gilded avatar frame, priority seat badge & 30-day VIP status',
    entranceLabel: 'Bronze Wolf Arrival Sweep',
    frameLabel: 'Bronze Wolf Winged Halo',
    chatStyleLabel: 'Obsidian Bronze Chat Frame',
    pageBg: '#19120E',
    stageGradient: 'from-[#352217] via-[#21150F] to-[#120C09]',
    cardGradient: 'from-[#2E1E16] via-[#1D130E] to-[#120C09]',
    identityCardBg: 'bg-[#261A13]/90',
    borderAccent: 'border-[#D49B6A]/45',
    accentText: 'text-[#F5CBA3]',
    accentHex: '#E8A872',
    secondaryHex: '#9A633C',
    ribbonGradient: 'from-[#8C5A37] via-[#D99F6C] to-[#7D4B2B]',
    ringGradient: 'from-[#FDE68A] via-[#D99F6C] to-[#78350F]',
    glowColor: 'rgba(224, 159, 103, 0.42)',
    emblemImage: YARI_ASSETS.svip.guardians[1],
  },
  {
    tier: 2,
    roman: 'II',
    shortName: 'Leopard',
    guardianName: 'Amethyst Leopard',
    name: 'SVIP 2 · Royal Leopard',
    title: 'Amethyst Leopard Noble',
    cost: 160_000_000,
    inrTarget: 1600,
    validityDays: 30,
    perks: 'Royal violet entrance banner, amethyst leopard medal, crystal frame & priority mic halo',
    entranceLabel: 'Royal Amethyst Spotlight Entry',
    frameLabel: 'Faceted Amethyst Halo',
    chatStyleLabel: 'Royal Violet Crystal Bubble',
    pageBg: '#190C28',
    stageGradient: 'from-[#3D1563] via-[#240E3D] to-[#130820]',
    cardGradient: 'from-[#341455] via-[#200C36] to-[#12081E]',
    identityCardBg: 'bg-[#26113E]/90',
    borderAccent: 'border-[#C084FC]/50',
    accentText: 'text-[#E9D5FF]',
    accentHex: '#C084FC',
    secondaryHex: '#7E22CE',
    ribbonGradient: 'from-[#6B21A8] via-[#C084FC] to-[#581C87]',
    ringGradient: 'from-[#F3E8FF] via-[#A855F7] to-[#D4AF37]',
    glowColor: 'rgba(168, 85, 247, 0.48)',
    emblemImage: YARI_ASSETS.svip.guardians[2],
  },
  {
    tier: 3,
    roman: 'III',
    shortName: 'Polar Bear',
    guardianName: 'Glacier Polar Bear',
    name: 'SVIP 3 · Frost Bear',
    title: 'Arctic Frost Sovereign',
    cost: 300_000_000,
    inrTarget: 3000,
    validityDays: 30,
    perks: 'Glacier frost arrival effect, ice crystal avatar ring, room chat bubble & VIP crest',
    entranceLabel: 'Glacier Frost Shimmer Arrival',
    frameLabel: 'Arctic Diamond Ice Ring',
    chatStyleLabel: 'Frost Sapphire Chat Frame',
    pageBg: '#08182C',
    stageGradient: 'from-[#0E3661] via-[#0B2240] to-[#061224]',
    cardGradient: 'from-[#0F3157] via-[#0A1F39] to-[#061120]',
    identityCardBg: 'bg-[#0C2340]/90',
    borderAccent: 'border-[#38BDF8]/55',
    accentText: 'text-[#BAE6FD]',
    accentHex: '#38BDF8',
    secondaryHex: '#0284C7',
    ribbonGradient: 'from-[#0369A1] via-[#38BDF8] to-[#0C4A6E]',
    ringGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#1D4ED8]',
    glowColor: 'rgba(56, 189, 248, 0.46)',
    emblemImage: YARI_ASSETS.svip.guardians[3],
  },
  {
    tier: 4,
    roman: 'IV',
    shortName: 'Lion',
    guardianName: 'Solaris Royal Lion',
    name: 'SVIP 4 · Golden Lion',
    title: 'Sovereign Golden Lion',
    cost: 500_000_000,
    inrTarget: 5000,
    validityDays: 30,
    perks: 'Molten gold lion aura, sovereign stage arrival, gilded room card & royal chat frame',
    entranceLabel: 'Molten Gold Lion Stage Entry',
    frameLabel: 'Sovereign Flame Gold Halo',
    chatStyleLabel: 'Imperial Crimson-Gold Bubble',
    pageBg: '#241008',
    stageGradient: 'from-[#5A240B] via-[#351509] to-[#1B0A05]',
    cardGradient: 'from-[#4B1F0A] via-[#2D1207] to-[#190904]',
    identityCardBg: 'bg-[#33160A]/90',
    borderAccent: 'border-[#F59E0B]/60',
    accentText: 'text-[#FDE68A]',
    accentHex: '#F59E0B',
    secondaryHex: '#B91C1C',
    ribbonGradient: 'from-[#991B1B] via-[#F59E0B] to-[#92400E]',
    ringGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#DC2626]',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    emblemImage: YARI_ASSETS.svip.guardians[4],
  },
  {
    tier: 5,
    roman: 'V',
    shortName: 'Dragon',
    guardianName: 'Imperial Monarch Dragon',
    name: 'SVIP 5 · Imperial Dragon',
    title: 'Grand Monarch Dragon',
    cost: 1_000_000_000,
    inrTarget: 10000,
    validityDays: 30,
    perks: 'Supreme crowned dragon wings, full crimson-gold stage takeover & sovereign room aura',
    entranceLabel: 'Imperial Dragon Sovereign Arrival',
    frameLabel: 'Crowned Dragon Winged Halo',
    chatStyleLabel: 'Grand Monarch Crimson Decree',
    pageBg: '#230816',
    stageGradient: 'from-[#5C0E34] via-[#340A24] to-[#190512]',
    cardGradient: 'from-[#4E0D2D] via-[#2C0920] to-[#170511]',
    identityCardBg: 'bg-[#350B21]/90',
    borderAccent: 'border-[#FDE047]/70',
    accentText: 'text-[#FEF08A]',
    accentHex: '#FDE047',
    secondaryHex: '#BE123C',
    ribbonGradient: 'from-[#881337] via-[#F59E0B] to-[#701A75]',
    ringGradient: 'from-[#FFFBEB] via-[#FDE047] to-[#BE123C]',
    glowColor: 'rgba(253, 224, 71, 0.52)',
    emblemImage: YARI_ASSETS.svip.guardians[5],
  },
  {
    tier: 6,
    roman: 'VI',
    shortName: 'Gorilla',
    guardianName: 'Emerald Titan Gorilla',
    name: 'SVIP 6 · Emerald Gorilla',
    title: 'Emerald Titan Sovereign',
    cost: 3_000_000_000,
    inrTarget: 30000,
    validityDays: 30,
    perks: 'Silverback Gorilla guardian ride, emerald crown frame, mic skin, mic wave & room card',
    entranceLabel: 'Emerald Gorilla Titan Entry',
    frameLabel: 'Emerald Gorilla Laurels',
    chatStyleLabel: 'Emerald Titan Bubble',
    pageBg: '#071F14',
    stageGradient: 'from-[#0D4A2E] via-[#092B1B] to-[#05170F]',
    cardGradient: 'from-[#0D422A] via-[#092619] to-[#05140E]',
    identityCardBg: 'bg-[#0B2E1E]/90',
    borderAccent: 'border-[#34D399]/60',
    accentText: 'text-[#A7F3D0]',
    accentHex: '#34D399',
    secondaryHex: '#059669',
    ribbonGradient: 'from-[#065F46] via-[#34D399] to-[#047857]',
    ringGradient: 'from-[#D1FAE5] via-[#10B981] to-[#FACC15]',
    glowColor: 'rgba(16, 185, 129, 0.55)',
    emblemImage: YARI_ASSETS.svip.guardians[6],
  },
  {
    tier: 7,
    roman: 'VII',
    shortName: 'Elephant',
    guardianName: 'Imperial Tusker Elephant',
    name: 'SVIP 7 · Indigo Elephant',
    title: 'Imperial Golden Elephant',
    cost: 5_100_000_000,
    inrTarget: 51000,
    validityDays: 30,
    perks: 'Golden-tusked Elephant ride, royal room border, indigo crown frame, mic wave & mic skin',
    entranceLabel: 'Imperial Elephant Procession',
    frameLabel: 'Golden Tusk Royal Ring',
    chatStyleLabel: 'Royal Indigo Imperial Bubble',
    pageBg: '#160B32',
    stageGradient: 'from-[#3B1D80] via-[#22104F] to-[#110829]',
    cardGradient: 'from-[#32186E] via-[#1E0E45] to-[#100726]',
    identityCardBg: 'bg-[#251254]/90',
    borderAccent: 'border-[#A78BFA]/65',
    accentText: 'text-[#DDD6FE]',
    accentHex: '#A78BFA',
    secondaryHex: '#4F46E5',
    ribbonGradient: 'from-[#4338CA] via-[#A78BFA] to-[#6D28D9]',
    ringGradient: 'from-[#EDE9FE] via-[#8B5CF6] to-[#FACC15]',
    glowColor: 'rgba(139, 92, 246, 0.58)',
    emblemImage: YARI_ASSETS.svip.guardians[7],
  },
  {
    tier: 8,
    roman: 'VIII',
    shortName: 'Fire Dragon',
    guardianName: 'Blazing Fire Dragon',
    name: 'SVIP 8 · Blazing Dragon',
    title: 'Celestial Fire Dragon',
    cost: 8_100_000_000,
    inrTarget: 81000,
    validityDays: 30,
    perks: 'Fire Dragon stage takeover, animated shimmering name, customized frame, room border & mic skin',
    entranceLabel: 'Blazing Fire Dragon Arrival',
    frameLabel: 'Crimson Dragon Horns Halo',
    chatStyleLabel: 'Blazing Magenta-Gold Decree',
    pageBg: '#2C071B',
    stageGradient: 'from-[#7A1044] via-[#450928] to-[#210514]',
    cardGradient: 'from-[#690D3B] via-[#3A0722] to-[#1E0412]',
    identityCardBg: 'bg-[#480A2B]/90',
    borderAccent: 'border-[#FB7185]/70',
    accentText: 'text-[#FECDD3]',
    accentHex: '#FB7185',
    secondaryHex: '#E11D48',
    ribbonGradient: 'from-[#BE123C] via-[#FB7185] to-[#F59E0B]',
    ringGradient: 'from-[#FFF1F2] via-[#F43F5E] to-[#FDE047]',
    glowColor: 'rgba(244, 63, 94, 0.62)',
    emblemImage: YARI_ASSETS.svip.guardians[8],
  },
  {
    tier: 9,
    roman: 'IX',
    shortName: 'Knight',
    guardianName: 'Sovereign Crowned Knight',
    name: 'SVIP 9 · Sovereign Knight',
    title: 'Supreme Golden Sovereign',
    cost: 13_500_000_000,
    inrTarget: 135000,
    validityDays: 30,
    perks: 'Sovereign Knight entrance, animated golden flame name, homepage effects, gift & upgrade alerts',
    entranceLabel: 'Sovereign Knight Royal Arrival',
    frameLabel: '24K Sovereign Crown Halo',
    chatStyleLabel: 'Supreme Scarlet-Gold Decree',
    pageBg: '#2B080A',
    stageGradient: 'from-[#7D1418] via-[#470A0D] to-[#210406]',
    cardGradient: 'from-[#6B1115] via-[#3B080B] to-[#1D0405]',
    identityCardBg: 'bg-[#490B0E]/92',
    borderAccent: 'border-[#FDE047]/80',
    accentText: 'text-[#FEF08A]',
    accentHex: '#FDE047',
    secondaryHex: '#DC2626',
    ribbonGradient: 'from-[#991B1B] via-[#FDE047] to-[#B45309]',
    ringGradient: 'from-[#FFFBEB] via-[#FDE047] to-[#DC2626]',
    glowColor: 'rgba(253, 224, 71, 0.68)',
    emblemImage: YARI_ASSETS.svip.guardians[9],
  },
];

export function getEffectiveSvipTiers(settings: SvipSettings = liveSvipSettings): SvipTierSpec[] {
  const validity = Math.max(1, Number(settings.validityDays || 30));
  return DEFAULT_VIP_TIERS.map((spec) => {
    const cost = getTierThresholdFromSettings(spec.tier, settings);
    return {
      ...spec,
      cost,
      inrTarget: Math.max(1, Math.round(cost / 100_000)),
      validityDays: validity,
    };
  });
}

/**
 * SVIP Name Colors:
 * - SVIP 3, 4, 5 & 6: Golden with prismatic multi-color animated shine
 * - SVIP 7, 8 & 9: Full rainbow multi-color animated shine
 */
export function getSvipNameClass(vipTier?: number, fallbackClass = 'text-white'): string {
  const tier = Math.floor(Number(vipTier) || 0);
  if (tier >= 7) return 'svip-name-rainbow font-extrabold';
  if (tier >= 3) return 'svip-name-gold-prism font-extrabold';
  return fallbackClass;
}

/**
 * SVIP ID Number Text Colors:
 * - SVIP 3, 4, 5 & 6: Golden prismatic multi-color animated shine
 * - SVIP 7, 8 & 9: Rainbow multi-color animated shine (same as name)
 */
export function getSvipIdClass(vipTier?: number, fallbackClass = 'text-[#FDE047]'): string {
  const tier = Math.floor(Number(vipTier) || 0);
  if (tier >= 7) return 'svip-name-rainbow font-extrabold';
  if (tier >= 3) return 'svip-name-gold-prism font-extrabold';
  return fallbackClass;
}

/**
 * Dark luxury jewel pill container for ID chips so shining gold/rainbow IDs pop crisply
 */
export function getSvipIdChipClass(vipTier?: number): string {
  const tier = Math.floor(Number(vipTier) || 0);
  if (tier >= 7) {
    return 'bg-[#120926]/95 border border-[#FDE047]/75 shadow-[0_0_16px_rgba(192,132,252,0.45)]';
  }
  if (tier >= 3) {
    return 'bg-[#1A1105]/95 border border-[#FACC15]/75 shadow-[0_0_14px_rgba(250,204,21,0.4)]';
  }
  if (tier === 2) {
    return 'bg-[#210D38]/90 border border-[#C084FC]/50 text-[#E9D5FF]';
  }
  if (tier === 1) {
    return 'bg-[#26160D]/90 border border-[#D49B6A]/50 text-[#F5CBA3]';
  }
  return 'bg-white/10 border border-white/15 text-slate-200';
}

/**
 * Distinct per-tier SVIP badge pill gradient & shine (SVIP 1..9)
 */
export function getSvipBadgeClass(vipTier?: number): string {
  const tier = Math.floor(Number(vipTier) || 0);
  if (tier >= 9) {
    return 'bg-gradient-to-r from-[#991B1B] via-[#F59E0B] to-[#B45309] border-[#FDE047] text-[#FFFBEB] svip-medal-rainbow';
  }
  if (tier === 8) {
    return 'bg-gradient-to-r from-[#BE123C] via-[#FB7185] to-[#D97706] border-rose-300/70 text-white svip-medal-rainbow';
  }
  if (tier === 7) {
    return 'bg-gradient-to-r from-[#4338CA] via-[#8B5CF6] to-[#EC4899] border-violet-300/70 text-white svip-medal-rainbow';
  }
  if (tier === 6) {
    return 'bg-gradient-to-r from-[#065F46] via-[#10B981] to-[#F59E0B] border-[#FDE047]/75 text-white svip-medal-gold-prism';
  }
  if (tier === 5) {
    return 'bg-gradient-to-r from-[#881337] via-[#F59E0B] to-[#991B1B] border-[#FDE047]/75 text-[#FFFBEB] svip-medal-gold-prism';
  }
  if (tier === 4) {
    return 'bg-gradient-to-r from-[#991B1B] via-[#F59E0B] to-[#92400E] border-[#FDE047]/70 text-[#FFFBEB] svip-medal-gold-prism';
  }
  if (tier === 3) {
    return 'bg-gradient-to-r from-[#0369A1] via-[#38BDF8] to-[#F59E0B] border-[#FEF08A]/70 text-white svip-medal-gold-prism';
  }
  if (tier === 2) {
    return 'bg-gradient-to-r from-[#6B21A8] via-[#A855F7] to-[#7E22CE] border-[#C084FC]/60 text-white';
  }
  return 'bg-gradient-to-r from-[#7D4B2B] via-[#D99F6C] to-[#8C5A37] border-[#D49B6A]/60 text-white';
}

