import type {
  AvatarCropConfig,
  AvatarFrameKey,
  EntryArtType,
  FrameCustomConfig,
  MedalCustomConfig,
  PrivateRoleTagConfig,
  PublicProfile,
  StoreCatalogDoc,
  StoreRarity,
} from '../types/yari';

export type { StoreRarity };
export type StoreDurationDays = 3 | 7 | 15 | 30 | 90 | 365 | 0; // 0 = Permanent

export interface StoreFrameItem {
  id: string;
  name: string;
  subtitle: string;
  rarity: StoreRarity;
  stars?: 1 | 2 | 3;
  price3d?: number;
  price7d: number;
  price15d?: number;
  price30d: number;
  pricePerm: number;
  accentHex: string;
  secondaryHex: string;
  glowRgba: string;
  ringGradient: string;
  badgeLabel: string;
  cardBg: string;
  borderClass: string;
  customImageUrl?: string;
  isActive?: boolean;
  sortOrder?: number;
  isFromDb?: boolean;
  isPrivate?: boolean;
  exclusiveRole?: string;
  frameConfig?: FrameCustomConfig;
  medalConfig?: MedalCustomConfig;
}

export interface StoreEntryItem {
  id: string;
  name: string;
  subtitle: string;
  arrivalPhrase: string;
  rarity: StoreRarity;
  stars?: 1 | 2 | 3;
  price3d?: number;
  price7d: number;
  price15d?: number;
  price30d: number;
  pricePerm: number;
  accentHex: string;
  secondaryHex: string;
  glowRgba: string;
  bannerGradient: string;
  borderClass: string;
  artType: EntryArtType;
  customImageUrl?: string;
  isActive?: boolean;
  sortOrder?: number;
  isFromDb?: boolean;
}

export interface StoreThemeItem {
  id: string;
  name: string;
  subtitle: string;
  rarity: StoreRarity;
  stars: 1 | 2 | 3;
  price3d: number;
  price7d: number;
  price15d: number;
  price30d: number;
  pricePerm: number;
  accentHex: string;
  secondaryHex: string;
  glowRgba: string;
  gradientBg: string;
  sceneType:
    | 'ocean_fantasy'
    | 'cyber_nights'
    | 'enchanted_garden'
    | 'imperial_glory'
    | 'skybound_future'
    | 'midnight_sports_car'
    | 'ganesha_temple'
    | 'burj_khalifa'
    | 'wolf_moon'
    | 'midnight_city'
    | 'glacier_night'
    | 'nightclub_pulse';
  imageUrl?: string;
  isActive?: boolean;
  sortOrder?: number;
  isFromDb?: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(250, 204, 21, ${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getStarsForRarity(rarity: StoreRarity, explicit?: 1 | 2 | 3): 1 | 2 | 3 {
  if (explicit) return explicit;
  if (rarity === 'MYTHIC' || rarity === 'LEGENDARY') return 3;
  if (rarity === 'EPIC') return 2;
  return 1;
}

export const STORE_FRAMES: StoreFrameItem[] = [
  {
    id: 'diamond_crown',
    name: 'Diamond Crown',
    subtitle: 'Jeweled gold ring crowned with crystal petals & royal amethyst diamond',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FACC15',
    secondaryHex: '#E879F9',
    glowRgba: 'rgba(250, 204, 21, 0.62)',
    ringGradient: 'from-[#FEF08A] via-[#F472B6] to-[#A855F7]',
    badgeLabel: 'CROWN',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-amber-300/45',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'speed_legend',
    name: 'Speed Legend',
    subtitle: 'Golden supercar racing frame with sculpted dragon speed crest',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F59E0B',
    secondaryHex: '#FEF08A',
    glowRgba: 'rgba(245, 158, 11, 0.65)',
    ringGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#92400E]',
    badgeLabel: 'SPEED',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-amber-400/50',
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'sweet_bunny',
    name: 'Sweet Bunny',
    subtitle: 'Plush snow-white floppy bunny hood holding a scarlet rose',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F9A8D4',
    secondaryHex: '#F8FAFC',
    glowRgba: 'rgba(249, 168, 212, 0.6)',
    ringGradient: 'from-[#FFFFFF] via-[#FBCFE8] to-[#F472B6]',
    badgeLabel: 'BUNNY',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-pink-300/45',
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'mystic_moon',
    name: 'Mystic Moon',
    subtitle: 'Emerald crescent moon & golden starlight charm aura',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#34D399',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(52, 211, 153, 0.64)',
    ringGradient: 'from-[#A7F3D0] via-[#10B981] to-[#FACC15]',
    badgeLabel: 'MYSTIC',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-emerald-400/50',
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'hidden_treasure',
    name: 'Hidden Treasure',
    subtitle: 'Ruby palace archway overflowing with sparkling gold coins & gems',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#FB7185',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(251, 113, 133, 0.6)',
    ringGradient: 'from-[#FDE047] via-[#F97316] to-[#E11D48]',
    badgeLabel: 'TREASURE',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-rose-400/45',
    isActive: true,
    sortOrder: 5,
  },
  {
    id: 'phoenix_flame',
    name: 'Phoenix Flame',
    subtitle: 'Blazing violet-gold phoenix wings sweeping in a radiant halo',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FDE047',
    secondaryHex: '#A855F7',
    glowRgba: 'rgba(250, 204, 21, 0.66)',
    ringGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#7C3AED]',
    badgeLabel: 'PHOENIX',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-amber-400/50',
    isActive: true,
    sortOrder: 6,
  },
  {
    id: 'eternal_love',
    name: 'Eternal Love',
    subtitle: 'Blooming rose-pink petals entwined in a golden lovers wreath',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FB7185',
    secondaryHex: '#FDE047',
    glowRgba: 'rgba(244, 63, 94, 0.62)',
    ringGradient: 'from-[#FECDD3] via-[#FB7185] to-[#F59E0B]',
    badgeLabel: 'LOVE',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-rose-400/50',
    isActive: true,
    sortOrder: 7,
  },
  {
    id: 'beach_crab',
    name: 'Beach Crab',
    subtitle: 'Summer gold wave frame accented with a cheerful coral crab',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FB923C',
    secondaryHex: '#38BDF8',
    glowRgba: 'rgba(251, 146, 60, 0.62)',
    ringGradient: 'from-[#FEF08A] via-[#FB923C] to-[#0EA5E9]',
    badgeLabel: 'BEACH',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-orange-400/50',
    isActive: true,
    sortOrder: 8,
  },
  {
    id: 'pearl_tide',
    name: 'Pearl Tide',
    subtitle: 'Shimmering ocean wave ring with pearl seashell & coral crown',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#38BDF8',
    secondaryHex: '#F472B6',
    glowRgba: 'rgba(56, 189, 248, 0.65)',
    ringGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#EC4899]',
    badgeLabel: 'PEARL',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-sky-400/50',
    isActive: true,
    sortOrder: 9,
  },
  {
    id: 'golden_yacht',
    name: 'Golden Yacht',
    subtitle: 'Tropical golden coastline wreath with mini luxury yacht',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FACC15',
    secondaryHex: '#0EA5E9',
    glowRgba: 'rgba(250, 204, 21, 0.62)',
    ringGradient: 'from-[#FEF08A] via-[#FACC15] to-[#0284C7]',
    badgeLabel: 'YACHT',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-amber-300/50',
    isActive: true,
    sortOrder: 10,
  },
  {
    id: 'red_roses',
    name: 'Red Roses',
    subtitle: 'Velvet crimson rose ring topped with a glowing ruby heart',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#EF4444',
    secondaryHex: '#F43F5E',
    glowRgba: 'rgba(239, 68, 68, 0.68)',
    ringGradient: 'from-[#FCA5A5] via-[#EF4444] to-[#991B1B]',
    badgeLabel: 'ROSES',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-red-400/55',
    isActive: true,
    sortOrder: 11,
  },
  {
    id: 'ganesha',
    name: 'Ganesha',
    subtitle: 'Sacred golden temple halo with blessing lotus petals',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F59E0B',
    secondaryHex: '#EA580C',
    glowRgba: 'rgba(245, 158, 11, 0.72)',
    ringGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#C2410C]',
    badgeLabel: 'BLESSED',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-amber-400/55',
    isActive: true,
    sortOrder: 12,
  },
  {
    id: 'dragon_gold',
    name: 'Dragon',
    subtitle: 'Imperial golden dragon coiled around a blazing sovereign ring',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FDE047',
    secondaryHex: '#B45309',
    glowRgba: 'rgba(253, 224, 71, 0.75)',
    ringGradient: 'from-[#FFFBEB] via-[#FACC15] to-[#92400E]',
    badgeLabel: 'DRAGON',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-yellow-400/60',
    isActive: true,
    sortOrder: 13,
  },
  {
    id: 'lion_king',
    name: 'Lion',
    subtitle: 'Royal golden lion crest framed with fierce crimson-gold flames',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#F59E0B',
    secondaryHex: '#DC2626',
    glowRgba: 'rgba(245, 158, 11, 0.75)',
    ringGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#DC2626]',
    badgeLabel: 'LION',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-amber-400/60',
    isActive: true,
    sortOrder: 14,
  },
  {
    id: 'copper_wings',
    name: 'Copper Wings',
    subtitle: 'Hand-forged bronze-gold feathered angel wings encircling avatar',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F59E0B',
    secondaryHex: '#D97706',
    glowRgba: 'rgba(217, 119, 6, 0.64)',
    ringGradient: 'from-[#FDE68A] via-[#D97706] to-[#78350F]',
    badgeLabel: 'WINGS',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-amber-400/50',
    isActive: true,
    sortOrder: 15,
  },
  {
    id: 'golden_mic',
    name: 'Golden Microphone',
    subtitle: 'VIP studio singer wreath with sparkling golden microphone',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FACC15',
    secondaryHex: '#FB923C',
    glowRgba: 'rgba(250, 204, 21, 0.65)',
    ringGradient: 'from-[#FEF08A] via-[#FACC15] to-[#EA580C]',
    badgeLabel: 'SINGER',
    cardBg: 'from-[#141E28] via-[#101822] to-[#0B1118]',
    borderClass: 'border-yellow-400/50',
    isActive: true,
    sortOrder: 16,
  },
  // Legacy frames preserved for existing user inventories & Admin Store Manager
  {
    id: 'gold',
    name: 'Imperial Gold Crown',
    subtitle: 'Radiant 24K golden laurel wreath with top monarch crown',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#FACC15',
    secondaryHex: '#F59E0B',
    glowRgba: 'rgba(250, 204, 21, 0.58)',
    ringGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#B45309]',
    badgeLabel: 'ROYAL',
    cardBg: 'from-[#2A1D08] via-[#171109] to-[#0E0B14]',
    borderClass: 'border-amber-400/45',
    isActive: true,
    sortOrder: 17,
  },
  {
    id: 'royal_purple',
    name: 'Purple Diamonds',
    subtitle: 'Orbiting cosmic violet halo with starlight crystal facets',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#C084FC',
    secondaryHex: '#7C3AED',
    glowRgba: 'rgba(168, 85, 247, 0.6)',
    ringGradient: 'from-[#E9D5FF] via-[#A855F7] to-[#5B21B6]',
    badgeLabel: 'NEBULA',
    cardBg: 'from-[#23103A] via-[#140B24] to-[#0D0816]',
    borderClass: 'border-purple-400/45',
    isActive: true,
    sortOrder: 18,
  },
  {
    id: 'sakura_angel',
    name: 'Pink Hearts',
    subtitle: 'Luminous rose-gold feather wings with floating heart aura',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#F472B6',
    secondaryHex: '#FB7185',
    glowRgba: 'rgba(244, 114, 182, 0.62)',
    ringGradient: 'from-[#FBCFE8] via-[#EC4899] to-[#BE185D]',
    badgeLabel: 'ANGEL',
    cardBg: 'from-[#331026] via-[#1C0B18] to-[#0F0914]',
    borderClass: 'border-pink-400/50',
    isActive: true,
    sortOrder: 19,
  },
  {
    id: 'diamond',
    name: 'Blue Hearts',
    subtitle: 'Glacier-cut sapphire diamond ring with icy specular shine',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#38BDF8',
    secondaryHex: '#0284C7',
    glowRgba: 'rgba(56, 189, 248, 0.65)',
    ringGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#0369A1]',
    badgeLabel: 'CRYSTAL',
    cardBg: 'from-[#09253D] via-[#0B172A] to-[#080C18]',
    borderClass: 'border-sky-400/50',
    isActive: true,
    sortOrder: 20,
  },
  {
    id: 'cyber_neon',
    name: 'Cyber Plasma Ring',
    subtitle: 'High-voltage cyan & electric emerald holographic pulse ring',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#2DD4BF',
    secondaryHex: '#06B6D4',
    glowRgba: 'rgba(45, 212, 191, 0.68)',
    ringGradient: 'from-[#99F6E4] via-[#14B8A6] to-[#0E7490]',
    badgeLabel: 'CYBER',
    cardBg: 'from-[#072B2E] via-[#091822] to-[#070C14]',
    borderClass: 'border-teal-400/50',
    isActive: true,
    sortOrder: 21,
  },
  {
    id: 'flame',
    name: 'Sun Blaze',
    subtitle: 'Blazing solar fire halo forged for top stage gifters',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FB923C',
    secondaryHex: '#DC2626',
    glowRgba: 'rgba(249, 115, 22, 0.72)',
    ringGradient: 'from-[#FEF08A] via-[#F97316] to-[#B91C1C]',
    badgeLabel: 'SUN',
    cardBg: 'from-[#381408] via-[#1F0B0A] to-[#11080E]',
    borderClass: 'border-orange-400/55',
    isActive: true,
    sortOrder: 22,
  },
  {
    id: 'celestial_moon',
    name: 'Lunar Eclipse Monarch',
    subtitle: 'Crescent moon & golden zodiac constellation orbit',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#A5B4FC',
    secondaryHex: '#FDE047',
    glowRgba: 'rgba(129, 140, 248, 0.72)',
    ringGradient: 'from-[#FEF08A] via-[#818CF8] to-[#312E81]',
    badgeLabel: 'ECLIPSE',
    cardBg: 'from-[#171940] via-[#0E1028] to-[#090B1A]',
    borderClass: 'border-indigo-400/55',
    isActive: true,
    sortOrder: 23,
  },
  {
    id: 'svip_dragon',
    name: 'Crimson Dragon Sovereign',
    subtitle: 'Supreme emperor dragon aura with gilded twin horns',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FDE047',
    secondaryHex: '#EF4444',
    glowRgba: 'rgba(239, 68, 68, 0.78)',
    ringGradient: 'from-[#FFFBEB] via-[#F59E0B] to-[#991B1B]',
    badgeLabel: 'MYTHIC',
    cardBg: 'from-[#3D0D0D] via-[#210A10] to-[#12070E]',
    borderClass: 'border-[#FDE047]/65',
    isActive: true,
    sortOrder: 24,
  },
];

export const STORE_ENTRIES: StoreEntryItem[] = [
  {
    id: 'bull_racer',
    name: 'Bull Racer',
    subtitle: 'Scarlet convertible supercar with sunglasses bull drifting onto stage',
    arrivalPhrase: 'drifted in with Bull Racer Sports Car',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#EF4444',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(239, 68, 68, 0.72)',
    bannerGradient: 'from-[#450A0A] via-[#7F1D1D] to-[#1E1B4B]',
    borderClass: 'border-red-400/65',
    artType: 'bull_racer',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'bull_buddies',
    name: 'Bull Buddies',
    subtitle: 'Adorable Highland Bull squad charging into the room with party scarves',
    arrivalPhrase: 'charged in with Bull Buddies Squad',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F59E0B',
    secondaryHex: '#F97316',
    glowRgba: 'rgba(245, 158, 11, 0.68)',
    bannerGradient: 'from-[#3B1E08] via-[#5C2B0E] to-[#1F1229]',
    borderClass: 'border-amber-400/60',
    artType: 'bull_buddies',
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'hell_rider',
    name: 'Hell Rider',
    subtitle: 'Molten golden ghost-flame superbike roaring across the voice room',
    arrivalPhrase: 'roared in riding Hell Rider Flame Bike',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FACC15',
    secondaryHex: '#EA580C',
    glowRgba: 'rgba(249, 115, 22, 0.8)',
    bannerGradient: 'from-[#451A03] via-[#9A3412] to-[#1A0805]',
    borderClass: 'border-orange-400/70',
    artType: 'hell_rider',
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'star_fighter',
    name: 'Star Fighter',
    subtitle: 'Supersonic sapphire-gold starfighter jet streaking through hyperspace',
    arrivalPhrase: 'landed aboard Star Fighter Jet',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#38BDF8',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(56, 189, 248, 0.78)',
    bannerGradient: 'from-[#082F49] via-[#1E3A8A] to-[#0F172A]',
    borderClass: 'border-sky-400/65',
    artType: 'star_fighter',
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'panda_racer',
    name: 'Panda Racer',
    subtitle: 'White & crimson GT track racer steered by a turbo panda',
    arrivalPhrase: 'raced in driving Panda Racer GT',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F8FAFC',
    secondaryHex: '#EF4444',
    glowRgba: 'rgba(239, 68, 68, 0.68)',
    bannerGradient: 'from-[#1E293B] via-[#7F1D1D] to-[#0F172A]',
    borderClass: 'border-rose-300/60',
    artType: 'panda_racer',
    isActive: true,
    sortOrder: 5,
  },
  {
    id: 'lightning_blade',
    name: 'Lightning Blade',
    subtitle: 'Golden electric cyber speeder slicing in with plasma arcs',
    arrivalPhrase: 'flashed in on Lightning Blade',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FDE047',
    secondaryHex: '#0EA5E9',
    glowRgba: 'rgba(250, 204, 21, 0.76)',
    bannerGradient: 'from-[#0C4A6E] via-[#1E1B4B] to-[#713F12]',
    borderClass: 'border-yellow-300/70',
    artType: 'lightning_blade',
    isActive: true,
    sortOrder: 6,
  },
  {
    id: 'tuk_tuk',
    name: 'Tuk Tuk',
    subtitle: 'Iconic Desi green & yellow royal auto rickshaw with festive horn entry',
    arrivalPhrase: 'rolled in riding Royal Tuk Tuk',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FACC15',
    secondaryHex: '#16A34A',
    glowRgba: 'rgba(34, 197, 94, 0.72)',
    bannerGradient: 'from-[#052E16] via-[#14532D] to-[#713F12]',
    borderClass: 'border-emerald-400/65',
    artType: 'tuk_tuk',
    isActive: true,
    sortOrder: 7,
  },
  {
    id: 'blue_sports_car',
    name: 'Blue Sports Car',
    subtitle: 'Electric metallic sapphire coupe tearing onto the stage with LED headlights',
    arrivalPhrase: 'pulled up in Blue Sports Car',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#3B82F6',
    secondaryHex: '#38BDF8',
    glowRgba: 'rgba(59, 130, 246, 0.78)',
    bannerGradient: 'from-[#0F172A] via-[#1D4ED8] to-[#082F49]',
    borderClass: 'border-blue-400/70',
    artType: 'blue_sports_car',
    isActive: true,
    sortOrder: 8,
  },
  {
    id: 'sports_car',
    name: 'Sports Car',
    subtitle: 'Blazing sunset-orange V12 hypercar with twin turbo flames',
    arrivalPhrase: 'sped in driving Sunset Sports Car',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FB923C',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(249, 115, 22, 0.78)',
    bannerGradient: 'from-[#431407] via-[#9A3412] to-[#1E1B4B]',
    borderClass: 'border-orange-400/70',
    artType: 'sports_car',
    isActive: true,
    sortOrder: 9,
  },
  {
    id: 'motorcycle',
    name: 'Motorcycle',
    subtitle: '24K golden chrome cruiser motorcycle with rumbling spotlight',
    arrivalPhrase: 'cruised in on Gold Motorcycle',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FDE047',
    secondaryHex: '#B45309',
    glowRgba: 'rgba(250, 204, 21, 0.75)',
    bannerGradient: 'from-[#2A1A06] via-[#78350F] to-[#140F1C]',
    borderClass: 'border-amber-400/70',
    artType: 'motorcycle',
    isActive: true,
    sortOrder: 10,
  },
  {
    id: 'cruise',
    name: 'Cruise',
    subtitle: 'Billionaire snow-white luxury cruise yacht sailing through golden waves',
    arrivalPhrase: 'sailed in aboard Luxury Cruise Yacht',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#E0F2FE',
    secondaryHex: '#0284C7',
    glowRgba: 'rgba(56, 189, 248, 0.72)',
    bannerGradient: 'from-[#082F49] via-[#0369A1] to-[#0F172A]',
    borderClass: 'border-sky-300/65',
    artType: 'yacht',
    isActive: true,
    sortOrder: 11,
  },
  {
    id: 'sweet_corgi',
    name: 'Sweet Corgi',
    subtitle: 'Royal corgi pup cruising in a heart carriage with party balloons',
    arrivalPhrase: 'arrived with Sweet Corgi Ride',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FB923C',
    secondaryHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.68)',
    bannerGradient: 'from-[#4A1032] via-[#7C2D12] to-[#1E102B]',
    borderClass: 'border-pink-400/60',
    artType: 'sweet_corgi',
    isActive: true,
    sortOrder: 12,
  },
  {
    id: 'elephant_jet',
    name: 'Elephant Jet',
    subtitle: 'Playful blue baby elephant carving ocean waves on a hydro jet ski',
    arrivalPhrase: 'splashed in on Elephant Jet Ski',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#38BDF8',
    secondaryHex: '#2DD4BF',
    glowRgba: 'rgba(45, 212, 191, 0.7)',
    bannerGradient: 'from-[#083344] via-[#0E7490] to-[#0C1930]',
    borderClass: 'border-cyan-400/60',
    artType: 'elephant_jet',
    isActive: true,
    sortOrder: 13,
  },
  {
    id: 'duck_float',
    name: 'Duck Float',
    subtitle: 'Cool golden rubber duck float gliding in with splash sparkles',
    arrivalPhrase: 'floated in on Golden Duck Float',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FACC15',
    secondaryHex: '#38BDF8',
    glowRgba: 'rgba(250, 204, 21, 0.68)',
    bannerGradient: 'from-[#0C4A6E] via-[#0369A1] to-[#713F12]',
    borderClass: 'border-yellow-300/60',
    artType: 'duck_float',
    isActive: true,
    sortOrder: 14,
  },
  // Preserved Legacy Entries so existing user inventories stay 100% compatible
  {
    id: 'cyber_supercar',
    name: 'Neon Hypercar Turbo',
    subtitle: 'Electric neon supercar drifting onto the voice stage',
    arrivalPhrase: 'drifted in with Neon Hypercar Turbo',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#38BDF8',
    secondaryHex: '#A855F7',
    glowRgba: 'rgba(56, 189, 248, 0.65)',
    bannerGradient: 'from-[#0C2545] via-[#1E1B4B] to-[#3B0764]',
    borderClass: 'border-sky-400/55',
    artType: 'supercar',
    isActive: true,
    sortOrder: 15,
  },
  {
    id: 'dragon_ride',
    name: 'Crimson Emperor Dragon',
    subtitle: 'Supreme fire-breathing dragon announcing sovereign arrival',
    arrivalPhrase: 'commanded the stage on Crimson Emperor Dragon',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FEF08A',
    secondaryHex: '#DC2626',
    glowRgba: 'rgba(239, 68, 68, 0.85)',
    bannerGradient: 'from-[#450A0A] via-[#991B1B] to-[#92400E]',
    borderClass: 'border-[#FEF08A]/80',
    artType: 'dragon',
    isActive: true,
    sortOrder: 16,
  },
  {
    id: 'thunder_wolf',
    name: 'Thunder Direwolf',
    subtitle: 'Storm-forged alpha wolf surging in with lightning arcs',
    arrivalPhrase: 'arrived riding Thunder Direwolf',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#60A5FA',
    secondaryHex: '#1D4ED8',
    glowRgba: 'rgba(96, 165, 250, 0.65)',
    bannerGradient: 'from-[#0A1F3D] via-[#172554] to-[#0F172A]',
    borderClass: 'border-blue-400/55',
    artType: 'wolf',
    isActive: true,
    sortOrder: 17,
  },
  {
    id: 'phantom_yacht',
    name: 'Diamond Sea Yacht',
    subtitle: 'Sapphire luxury superyacht gliding across crystal waves',
    arrivalPhrase: 'sailed in aboard Diamond Sea Yacht',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#2DD4BF',
    secondaryHex: '#0284C7',
    glowRgba: 'rgba(45, 212, 191, 0.68)',
    bannerGradient: 'from-[#062C33] via-[#0B3B59] to-[#0C1930]',
    borderClass: 'border-teal-300/55',
    artType: 'yacht',
    isActive: true,
    sortOrder: 18,
  },
  {
    id: 'pegasus_wings',
    name: 'Celestial White Pegasus',
    subtitle: 'Winged starlight stallion descending with rainbow dust',
    arrivalPhrase: 'descended on Celestial White Pegasus',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F9A8D4',
    secondaryHex: '#C084FC',
    glowRgba: 'rgba(249, 168, 212, 0.68)',
    bannerGradient: 'from-[#3B0F38] via-[#2E1065] to-[#172554]',
    borderClass: 'border-pink-300/60',
    artType: 'pegasus',
    isActive: true,
    sortOrder: 19,
  },
  {
    id: 'galaxy_jet',
    name: 'Starlight Private Jet',
    subtitle: 'Supersonic golden executive jet streaking across the room',
    arrivalPhrase: 'landed in Starlight Private Jet',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FDE047',
    secondaryHex: '#6366F1',
    glowRgba: 'rgba(253, 224, 71, 0.7)',
    bannerGradient: 'from-[#1E1B4B] via-[#312E81] to-[#78350F]',
    borderClass: 'border-amber-300/60',
    artType: 'jet',
    isActive: true,
    sortOrder: 20,
  },
  {
    id: 'royal_chariot',
    name: 'Golden Phoenix Chariot',
    subtitle: 'Flaming golden chariot pulled by twin mythical phoenixes',
    arrivalPhrase: 'entered on Golden Phoenix Chariot',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FB923C',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(251, 146, 60, 0.76)',
    bannerGradient: 'from-[#451A03] via-[#9A3412] to-[#78350F]',
    borderClass: 'border-orange-300/65',
    artType: 'chariot',
    isActive: true,
    sortOrder: 21,
  },
  {
    id: 'maharaja_palace',
    name: 'Royal Maharaja Arrival',
    subtitle: 'Imperial ruby-gold royal procession with grand fireworks',
    arrivalPhrase: 'made a Royal Maharaja Arrival',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FDE047',
    secondaryHex: '#E11D48',
    glowRgba: 'rgba(225, 29, 72, 0.78)',
    bannerGradient: 'from-[#4C0519] via-[#881337] to-[#78350F]',
    borderClass: 'border-[#FDE047]/70',
    artType: 'palace',
    isActive: true,
    sortOrder: 22,
  },
];

export const STORE_THEMES: StoreThemeItem[] = [
  {
    id: 'ocean_fantasy',
    name: 'Ocean Fantasy',
    subtitle: 'Bioluminescent deep-sea palace with glowing coral arches',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#38BDF8',
    secondaryHex: '#0EA5E9',
    glowRgba: 'rgba(56, 189, 248, 0.55)',
    gradientBg: 'from-[#062238] via-[#0B3B5E] to-[#041422]',
    sceneType: 'ocean_fantasy',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'cyber_nights',
    name: 'Cyber Nights',
    subtitle: 'Neon midnight skyline with holographic purple-cyan glow',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#C084FC',
    secondaryHex: '#06B6D4',
    glowRgba: 'rgba(192, 132, 252, 0.55)',
    gradientBg: 'from-[#160A36] via-[#2B1259] to-[#0A192F]',
    sceneType: 'cyber_nights',
    imageUrl: '/src/assets/images/room_bg_midnight_1797100879811.jpg',
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'enchanted_garden',
    name: 'Enchanted Garden',
    subtitle: 'Moonlit blossom courtyard with floating rose petals',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F9A8D4',
    secondaryHex: '#A855F7',
    glowRgba: 'rgba(249, 168, 212, 0.55)',
    gradientBg: 'from-[#2A1138] via-[#4C1D4F] to-[#1A0D29]',
    sceneType: 'enchanted_garden',
    imageUrl: '/src/assets/images/room_bg_velvet_1797100877994.jpg',
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'imperial_glory',
    name: 'Imperial Glory',
    subtitle: 'Grand golden chandelier throne hall with crimson carpet',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#FDE047',
    secondaryHex: '#B45309',
    glowRgba: 'rgba(250, 204, 21, 0.62)',
    gradientBg: 'from-[#3B1D0A] via-[#5C2D12] to-[#1C0D08]',
    sceneType: 'imperial_glory',
    imageUrl: '/src/assets/images/room_bg_royal_1797100878231.jpg',
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'skybound_future',
    name: 'Skybound Future',
    subtitle: 'Floating glass utopia towers soaring above sunlit clouds',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#60A5FA',
    secondaryHex: '#FDE047',
    glowRgba: 'rgba(96, 165, 250, 0.55)',
    gradientBg: 'from-[#0B2244] via-[#1E3A5F] to-[#0C1829]',
    sceneType: 'skybound_future',
    isActive: true,
    sortOrder: 5,
  },
  {
    id: 'midnight_sports_car',
    name: 'Midnight Sports Car',
    subtitle: 'Neon supercar glowing under violet laser beams at midnight',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#38BDF8',
    secondaryHex: '#EC4899',
    glowRgba: 'rgba(236, 72, 153, 0.58)',
    gradientBg: 'from-[#090E29] via-[#2B1055] to-[#090616]',
    sceneType: 'midnight_sports_car',
    isActive: true,
    sortOrder: 6,
  },
  {
    id: 'ganesha_temple',
    name: 'Ganesha',
    subtitle: 'Divine golden temple sanctuary illuminated by festive diyas',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 2_999_999,
    price7d: 5_999_999,
    price15d: 10_999_999,
    price30d: 19_999_999,
    pricePerm: 45_000_000,
    accentHex: '#FACC15',
    secondaryHex: '#EA580C',
    glowRgba: 'rgba(245, 158, 11, 0.72)',
    gradientBg: 'from-[#431407] via-[#7C2D12] to-[#1C0B05]',
    sceneType: 'ganesha_temple',
    isActive: true,
    sortOrder: 7,
  },
  {
    id: 'burj_khalifa',
    name: 'Burj Khalifa',
    subtitle: 'Luxury golden Dubai tower sparkling against starry twilight',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#F59E0B',
    secondaryHex: '#FDE047',
    glowRgba: 'rgba(245, 158, 11, 0.55)',
    gradientBg: 'from-[#141728] via-[#2C2418] to-[#0B0D17]',
    sceneType: 'burj_khalifa',
    isActive: true,
    sortOrder: 8,
  },
  {
    id: 'wolf_moon',
    name: 'Wolf',
    subtitle: 'Piercing sapphire-eyed silver wolf alpha in frosted mist',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#38BDF8',
    secondaryHex: '#94A3B8',
    glowRgba: 'rgba(56, 189, 248, 0.55)',
    gradientBg: 'from-[#0B1220] via-[#1E293B] to-[#090D16]',
    sceneType: 'wolf_moon',
    isActive: true,
    sortOrder: 9,
  },
  {
    id: 'midnight_city',
    name: 'Midnight City',
    subtitle: 'Golden metropolis skyscrapers shimmering under a crescent moon',
    rarity: 'EPIC',
    stars: 2,
    price3d: 1_499_999,
    price7d: 2_999_999,
    price15d: 5_499_999,
    price30d: 9_999_999,
    pricePerm: 24_000_000,
    accentHex: '#F59E0B',
    secondaryHex: '#38BDF8',
    glowRgba: 'rgba(245, 158, 11, 0.52)',
    gradientBg: 'from-[#091529] via-[#172554] to-[#0B0F1A]',
    sceneType: 'midnight_city',
    isActive: true,
    sortOrder: 10,
  },
  {
    id: 'glacier_night',
    name: 'Glacier Night',
    subtitle: 'Arctic crystal ice valley reflecting aurora starlight',
    rarity: 'RARE',
    stars: 1,
    price3d: 599_999,
    price7d: 1_199_999,
    price15d: 2_199_999,
    price30d: 3_999_999,
    pricePerm: 10_000_000,
    accentHex: '#7DD3FC',
    secondaryHex: '#2563EB',
    glowRgba: 'rgba(125, 211, 252, 0.55)',
    gradientBg: 'from-[#082038] via-[#0F3B66] to-[#051224]',
    sceneType: 'glacier_night',
    isActive: true,
    sortOrder: 11,
  },
  {
    id: 'nightclub_pulse',
    name: 'Nightclub',
    subtitle: 'Crimson & magenta DJ stage spotlights with party crowd energy',
    rarity: 'RARE',
    stars: 1,
    price3d: 299_999,
    price7d: 599_999,
    price15d: 1_099_999,
    price30d: 1_999_999,
    pricePerm: 5_500_000,
    accentHex: '#EC4899',
    secondaryHex: '#F43F5E',
    glowRgba: 'rgba(236, 72, 153, 0.58)',
    gradientBg: 'from-[#3B0726] via-[#6D103D] to-[#1A0614]',
    sceneType: 'nightclub_pulse',
    isActive: true,
    sortOrder: 12,
  },
];

export const PRIVATE_STORE_FRAMES: StoreFrameItem[] = [
  {
    id: 'private_room_support',
    name: 'Room Support Shield',
    subtitle: 'Official DOSTI Room Support team frame — Admin Grant Only',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#10B981',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(16, 185, 129, 0.78)',
    ringGradient: 'from-[#6EE7B7] via-[#10B981] to-[#FACC15]',
    badgeLabel: 'ROOM SUPPORT',
    cardBg: 'from-[#063829] via-[#0A1F1B] to-[#080B12]',
    borderClass: 'border-emerald-400/65',
    isActive: true,
    sortOrder: 1,
    isPrivate: true,
    exclusiveRole: 'Room Support',
  },
  {
    id: 'private_official',
    name: 'DOSTI Official Crest',
    subtitle: 'Verified 24K gold laurel & crown Official Staff crest — Admin Grant Only',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FACC15',
    secondaryHex: '#B45309',
    glowRgba: 'rgba(250, 204, 21, 0.86)',
    ringGradient: 'from-[#FFFBEB] via-[#FACC15] to-[#B45309]',
    badgeLabel: 'OFFICIAL',
    cardBg: 'from-[#2F2107] via-[#171107] to-[#0A0808]',
    borderClass: 'border-[#FDE047]/80',
    isActive: true,
    sortOrder: 2,
    isPrivate: true,
    exclusiveRole: 'Official',
  },
  {
    id: 'private_country_manager',
    name: 'Country Manager Sovereign',
    subtitle: 'Supreme Country Manager executive laurel — Admin Grant Only',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#F59E0B',
    secondaryHex: '#E11D48',
    glowRgba: 'rgba(245, 158, 11, 0.85)',
    ringGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#E11D48]',
    badgeLabel: 'COUNTRY MGR',
    cardBg: 'from-[#421319] via-[#2B120C] to-[#11080E]',
    borderClass: 'border-[#FDE047]/75',
    isActive: true,
    sortOrder: 3,
    isPrivate: true,
    exclusiveRole: 'Country Manager',
  },
  {
    id: 'private_bd_manager',
    name: 'BD Executive Crown',
    subtitle: 'Business Development & Partner Lead frame — Admin Grant Only',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#C084FC',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(192, 132, 252, 0.78)',
    ringGradient: 'from-[#F3E8FF] via-[#A855F7] to-[#FACC15]',
    badgeLabel: 'BD MANAGER',
    cardBg: 'from-[#2A1047] via-[#180C2B] to-[#0D0816]',
    borderClass: 'border-purple-400/65',
    isActive: true,
    sortOrder: 4,
    isPrivate: true,
    exclusiveRole: 'BD Manager',
  },
  {
    id: 'private_agency_head',
    name: 'Official Agency Head',
    subtitle: 'Authorized Host Agency Leader prestige frame — Admin Grant Only',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#F472B6',
    secondaryHex: '#38BDF8',
    glowRgba: 'rgba(244, 114, 182, 0.78)',
    ringGradient: 'from-[#FCE7F3] via-[#EC4899] to-[#38BDF8]',
    badgeLabel: 'AGENCY HEAD',
    cardBg: 'from-[#3B102E] via-[#1C0D26] to-[#0D0815]',
    borderClass: 'border-pink-400/65',
    isActive: true,
    sortOrder: 5,
    isPrivate: true,
    exclusiveRole: 'Agency Head',
  },
  {
    id: 'private_super_admin',
    name: 'Supreme Founder Halo',
    subtitle: 'DOSTI Platform Headquarters & Super Admin exclusive aura',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FDE047',
    secondaryHex: '#DC2626',
    glowRgba: 'rgba(253, 224, 71, 0.88)',
    ringGradient: 'from-[#FFFBEB] via-[#FDE047] to-[#DC2626]',
    badgeLabel: 'SUPER ADMIN',
    cardBg: 'from-[#3D0D0D] via-[#261408] to-[#12070E]',
    borderClass: 'border-[#FEF08A]/80',
    isActive: true,
    sortOrder: 6,
    isPrivate: true,
    exclusiveRole: 'Super Admin',
  },
  {
    id: 'private_vip_partner',
    name: 'VIP Partner Crest',
    subtitle: 'Official DOSTI VIP Partner & Brand Ambassador frame — Admin Grant Only',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FACC15',
    secondaryHex: '#9333EA',
    glowRgba: 'rgba(250, 204, 21, 0.82)',
    ringGradient: 'from-[#FEF08A] via-[#FACC15] to-[#9333EA]',
    badgeLabel: 'VIP PARTNER',
    cardBg: 'from-[#2A114B] via-[#1B0D33] to-[#0B0816]',
    borderClass: 'border-yellow-400/70',
    isActive: true,
    sortOrder: 7,
    isPrivate: true,
    exclusiveRole: 'VIP Partner',
  },
  {
    id: 'private_event_host',
    name: 'Official Event Host',
    subtitle: 'Certified Stage Event & PK Host prestige halo — Admin Grant Only',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#38BDF8',
    secondaryHex: '#A855F7',
    glowRgba: 'rgba(56, 189, 248, 0.8)',
    ringGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#A855F7]',
    badgeLabel: 'EVENT HOST',
    cardBg: 'from-[#0D274D] via-[#19143B] to-[#090B17]',
    borderClass: 'border-sky-400/70',
    isActive: true,
    sortOrder: 8,
    isPrivate: true,
    exclusiveRole: 'Event Host',
  },
  {
    id: 'private_room_owner',
    name: 'Royal Room Owner',
    subtitle: 'Top Featured Voice Room Owner exclusive crest — Admin Grant Only',
    rarity: 'EPIC',
    stars: 2,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FB923C',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(251, 146, 60, 0.8)',
    ringGradient: 'from-[#FFEDD5] via-[#FB923C] to-[#FACC15]',
    badgeLabel: 'ROOM OWNER',
    cardBg: 'from-[#3F1909] via-[#261108] to-[#110806]',
    borderClass: 'border-orange-400/70',
    isActive: true,
    sortOrder: 9,
    isPrivate: true,
    exclusiveRole: 'Room Owner',
  },
  {
    id: 'private_moderator',
    name: 'Guardian Moderator',
    subtitle: 'Official Community Safety & Room Moderator ring — Admin Grant Only',
    rarity: 'EPIC',
    stars: 2,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#2DD4BF',
    secondaryHex: '#0EA5E9',
    glowRgba: 'rgba(45, 212, 191, 0.78)',
    ringGradient: 'from-[#CCFBF1] via-[#2DD4BF] to-[#0EA5E9]',
    badgeLabel: 'MODERATOR',
    cardBg: 'from-[#073634] via-[#0B2029] to-[#070E14]',
    borderClass: 'border-teal-400/70',
    isActive: true,
    sortOrder: 10,
    isPrivate: true,
    exclusiveRole: 'Moderator',
  },
];

// ==================== SVIP 1-9 EXCLUSIVE FRAMES & ENTRANCE RIDES ====================

export const SVIP_FRAMES: StoreFrameItem[] = [
  {
    id: 'svip1_frame',
    name: 'SVIP 1 · Bronze Wolf Frame',
    subtitle: 'Automatic SVIP 1 guardian winged laurel ring',
    rarity: 'RARE',
    stars: 1,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#E8A872',
    secondaryHex: '#9A633C',
    glowRgba: 'rgba(232, 168, 114, 0.72)',
    ringGradient: 'from-[#FDE68A] via-[#D99F6C] to-[#78350F]',
    badgeLabel: 'SVIP 1',
    cardBg: 'from-[#2E1E16] via-[#1D130E] to-[#120C09]',
    borderClass: 'border-[#D49B6A]/65',
    isActive: true,
    sortOrder: 101,
  },
  {
    id: 'svip2_frame',
    name: 'SVIP 2 · Royal Leopard Frame',
    subtitle: 'Automatic SVIP 2 faceted amethyst crystal ring',
    rarity: 'EPIC',
    stars: 2,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#C084FC',
    secondaryHex: '#7E22CE',
    glowRgba: 'rgba(192, 132, 252, 0.75)',
    ringGradient: 'from-[#F3E8FF] via-[#A855F7] to-[#D4AF37]',
    badgeLabel: 'SVIP 2',
    cardBg: 'from-[#341455] via-[#200C36] to-[#12081E]',
    borderClass: 'border-[#C084FC]/65',
    isActive: true,
    sortOrder: 102,
  },
  {
    id: 'svip3_frame',
    name: 'SVIP 3 · Frost Bear Frame',
    subtitle: 'Automatic SVIP 3 arctic diamond glacier halo',
    rarity: 'EPIC',
    stars: 2,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#38BDF8',
    secondaryHex: '#0284C7',
    glowRgba: 'rgba(56, 189, 248, 0.75)',
    ringGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#1D4ED8]',
    badgeLabel: 'SVIP 3',
    cardBg: 'from-[#0F3157] via-[#0A1F39] to-[#061120]',
    borderClass: 'border-[#38BDF8]/65',
    isActive: true,
    sortOrder: 103,
  },
  {
    id: 'svip4_frame',
    name: 'SVIP 4 · Golden Lion Frame',
    subtitle: 'Automatic SVIP 4 sovereign molten gold crown halo',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#F59E0B',
    secondaryHex: '#B91C1C',
    glowRgba: 'rgba(245, 158, 11, 0.78)',
    ringGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#DC2626]',
    badgeLabel: 'SVIP 4',
    cardBg: 'from-[#4B1F0A] via-[#2D1207] to-[#190904]',
    borderClass: 'border-[#F59E0B]/70',
    isActive: true,
    sortOrder: 104,
  },
  {
    id: 'svip5_frame',
    name: 'SVIP 5 · Imperial Dragon Frame',
    subtitle: 'Automatic SVIP 5 crowned dragon wing sovereign halo',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FDE047',
    secondaryHex: '#BE123C',
    glowRgba: 'rgba(253, 224, 71, 0.82)',
    ringGradient: 'from-[#FFFBEB] via-[#FDE047] to-[#BE123C]',
    badgeLabel: 'SVIP 5',
    cardBg: 'from-[#4E0D2D] via-[#2C0920] to-[#170511]',
    borderClass: 'border-[#FDE047]/75',
    isActive: true,
    sortOrder: 105,
  },
  {
    id: 'svip6_frame',
    name: 'SVIP 6 · Emerald Gorilla Frame',
    subtitle: 'Automatic SVIP 6 silverback emerald laurel crown halo',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#34D399',
    secondaryHex: '#059669',
    glowRgba: 'rgba(16, 185, 129, 0.82)',
    ringGradient: 'from-[#D1FAE5] via-[#10B981] to-[#FACC15]',
    badgeLabel: 'SVIP 6',
    cardBg: 'from-[#0D422A] via-[#092619] to-[#05140E]',
    borderClass: 'border-emerald-400/75',
    isActive: true,
    sortOrder: 106,
  },
  {
    id: 'svip7_frame',
    name: 'SVIP 7 · Indigo Elephant Frame',
    subtitle: 'Automatic SVIP 7 golden-tusk royal indigo tiara frame',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#A78BFA',
    secondaryHex: '#4F46E5',
    glowRgba: 'rgba(139, 92, 246, 0.84)',
    ringGradient: 'from-[#EDE9FE] via-[#8B5CF6] to-[#FACC15]',
    badgeLabel: 'SVIP 7',
    cardBg: 'from-[#32186E] via-[#1E0E45] to-[#100726]',
    borderClass: 'border-violet-400/75',
    isActive: true,
    sortOrder: 107,
  },
  {
    id: 'svip8_frame',
    name: 'SVIP 8 · Blazing Dragon Frame',
    subtitle: 'Automatic SVIP 8 crimson dragon horns & golden ribbon frame',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FB7185',
    secondaryHex: '#E11D48',
    glowRgba: 'rgba(244, 63, 94, 0.86)',
    ringGradient: 'from-[#FFF1F2] via-[#F43F5E] to-[#FDE047]',
    badgeLabel: 'SVIP 8',
    cardBg: 'from-[#690D3B] via-[#3A0722] to-[#1E0412]',
    borderClass: 'border-rose-400/80',
    isActive: true,
    sortOrder: 108,
  },
  {
    id: 'svip9_frame',
    name: 'SVIP 9 · Sovereign Knight Frame',
    subtitle: 'Automatic SVIP 9 supreme 24K golden emperor crown frame',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FDE047',
    secondaryHex: '#DC2626',
    glowRgba: 'rgba(253, 224, 71, 0.92)',
    ringGradient: 'from-[#FFFBEB] via-[#FDE047] to-[#DC2626]',
    badgeLabel: 'SVIP 9',
    cardBg: 'from-[#6B1115] via-[#3B080B] to-[#1D0405]',
    borderClass: 'border-[#FEF08A]/85',
    isActive: true,
    sortOrder: 109,
  },
];

export const SVIP_ENTRIES: StoreEntryItem[] = [
  {
    id: 'svip1_ride',
    name: 'SVIP 1 · Bronze Wolf Ride',
    subtitle: 'SVIP 1 Bronze Wolf guardian dashing onto the voice stage',
    arrivalPhrase: 'arrived on SVIP 1 Bronze Wolf',
    rarity: 'RARE',
    stars: 1,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#E8A872',
    secondaryHex: '#9A633C',
    glowRgba: 'rgba(232, 168, 114, 0.72)',
    bannerGradient: 'from-[#352217] via-[#5A341C] to-[#1A0E08]',
    borderClass: 'border-[#D49B6A]/70',
    artType: 'wolf',
    isActive: true,
    sortOrder: 101,
  },
  {
    id: 'svip2_ride',
    name: 'SVIP 2 · Amethyst Leopard',
    subtitle: 'SVIP 2 Royal Violet Leopard streaking through starlight mist',
    arrivalPhrase: 'arrived on SVIP 2 Amethyst Leopard',
    rarity: 'EPIC',
    stars: 2,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#C084FC',
    secondaryHex: '#7E22CE',
    glowRgba: 'rgba(192, 132, 252, 0.76)',
    bannerGradient: 'from-[#3D1563] via-[#6B21A8] to-[#190C28]',
    borderClass: 'border-purple-400/75',
    artType: 'svip_leopard',
    isActive: true,
    sortOrder: 102,
  },
  {
    id: 'svip3_ride',
    name: 'SVIP 3 · Glacier Polar Bear',
    subtitle: 'SVIP 3 Arctic Polar Bear charging in atop frozen crystal shards',
    arrivalPhrase: 'arrived on SVIP 3 Glacier Polar Bear',
    rarity: 'EPIC',
    stars: 2,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#38BDF8',
    secondaryHex: '#0284C7',
    glowRgba: 'rgba(56, 189, 248, 0.78)',
    bannerGradient: 'from-[#0E3661] via-[#0369A1] to-[#08182C]',
    borderClass: 'border-sky-400/75',
    artType: 'svip_bear',
    isActive: true,
    sortOrder: 103,
  },
  {
    id: 'svip4_ride',
    name: 'SVIP 4 · Solaris Golden Lion',
    subtitle: 'SVIP 4 Sovereign Golden Lion roaring into the room with solar aura',
    arrivalPhrase: 'entered riding SVIP 4 Solaris Golden Lion',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#F59E0B',
    secondaryHex: '#B91C1C',
    glowRgba: 'rgba(245, 158, 11, 0.82)',
    bannerGradient: 'from-[#5A240B] via-[#991B1B] to-[#1B0A05]',
    borderClass: 'border-amber-400/80',
    artType: 'svip_lion',
    isActive: true,
    sortOrder: 104,
  },
  {
    id: 'svip5_ride',
    name: 'SVIP 5 · Imperial Dragon',
    subtitle: 'SVIP 5 Grand Monarch Dragon descending in crimson-gold glory',
    arrivalPhrase: 'commanded the room on SVIP 5 Imperial Dragon',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FDE047',
    secondaryHex: '#BE123C',
    glowRgba: 'rgba(253, 224, 71, 0.85)',
    bannerGradient: 'from-[#5C0E34] via-[#881337] to-[#78350F]',
    borderClass: 'border-[#FDE047]/80',
    artType: 'dragon',
    isActive: true,
    sortOrder: 105,
  },
  {
    id: 'svip6_ride',
    name: 'SVIP 6 · Emerald Gorilla',
    subtitle: 'SVIP 6 Titan Silverback Gorilla storming the stage in emerald armor',
    arrivalPhrase: 'stormed in on SVIP 6 Emerald Gorilla',
    rarity: 'LEGENDARY',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#34D399',
    secondaryHex: '#059669',
    glowRgba: 'rgba(16, 185, 129, 0.86)',
    bannerGradient: 'from-[#0D4A2E] via-[#047857] to-[#05170F]',
    borderClass: 'border-emerald-400/80',
    artType: 'svip_gorilla',
    isActive: true,
    sortOrder: 106,
  },
  {
    id: 'svip7_ride',
    name: 'SVIP 7 · Imperial Elephant',
    subtitle: 'SVIP 7 Royal Golden-Tusked Elephant marching in royal indigo aura',
    arrivalPhrase: 'marched in aboard SVIP 7 Imperial Elephant',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#A78BFA',
    secondaryHex: '#4F46E5',
    glowRgba: 'rgba(139, 92, 246, 0.88)',
    bannerGradient: 'from-[#3B1D80] via-[#4338CA] to-[#110829]',
    borderClass: 'border-violet-300/85',
    artType: 'svip_elephant',
    isActive: true,
    sortOrder: 107,
  },
  {
    id: 'svip8_ride',
    name: 'SVIP 8 · Blazing Fire Dragon',
    subtitle: 'SVIP 8 Celestial Fire Dragon breathing crimson-gold stage flames',
    arrivalPhrase: 'blazed into the room on SVIP 8 Fire Dragon',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FB7185',
    secondaryHex: '#E11D48',
    glowRgba: 'rgba(244, 63, 94, 0.9)',
    bannerGradient: 'from-[#7A1044] via-[#BE123C] to-[#78350F]',
    borderClass: 'border-rose-300/85',
    artType: 'svip_fire_dragon',
    isActive: true,
    sortOrder: 108,
  },
  {
    id: 'svip9_ride',
    name: 'SVIP 9 · Sovereign Knight',
    subtitle: 'SVIP 9 Supreme Golden Knight Emperor riding in 24K sovereign glory',
    arrivalPhrase: 'reigned supreme on SVIP 9 Sovereign Knight',
    rarity: 'MYTHIC',
    stars: 3,
    price3d: 0,
    price7d: 0,
    price15d: 0,
    price30d: 0,
    pricePerm: 0,
    accentHex: '#FDE047',
    secondaryHex: '#DC2626',
    glowRgba: 'rgba(253, 224, 71, 0.95)',
    bannerGradient: 'from-[#7D1418] via-[#B45309] to-[#210406]',
    borderClass: 'border-[#FEF08A]/90',
    artType: 'svip_sovereign_knight',
    isActive: true,
    sortOrder: 109,
  },
];

// ==================== LIVE FIRESTORE CATALOG & PRIVATE ROLE TAGS REGISTRY ====================

export const DEFAULT_PRIVATE_ROLE_TAGS: PrivateRoleTagConfig[] = [
  { id: 'tag_room_support', label: 'Room Support', accentHex: '#10B981', secondaryHex: '#FACC15', isActive: true, sortOrder: 1 },
  { id: 'tag_official', label: 'Official', accentHex: '#FACC15', secondaryHex: '#B45309', isActive: true, sortOrder: 2 },
  { id: 'tag_country_manager', label: 'Country Manager', accentHex: '#F59E0B', secondaryHex: '#E11D48', isActive: true, sortOrder: 3 },
  { id: 'tag_bd_manager', label: 'BD Manager', accentHex: '#C084FC', secondaryHex: '#FACC15', isActive: true, sortOrder: 4 },
  { id: 'tag_agency_head', label: 'Agency Head', accentHex: '#F472B6', secondaryHex: '#38BDF8', isActive: true, sortOrder: 5 },
  { id: 'tag_super_admin', label: 'Super Admin', accentHex: '#FDE047', secondaryHex: '#DC2626', isActive: true, sortOrder: 6 },
  { id: 'tag_vip_partner', label: 'VIP Partner', accentHex: '#FACC15', secondaryHex: '#9333EA', isActive: true, sortOrder: 7 },
  { id: 'tag_event_host', label: 'Event Host', accentHex: '#38BDF8', secondaryHex: '#A855F7', isActive: true, sortOrder: 8 },
  { id: 'tag_room_owner', label: 'Room Owner', accentHex: '#FB923C', secondaryHex: '#FACC15', isActive: true, sortOrder: 9 },
  { id: 'tag_moderator', label: 'Moderator', accentHex: '#2DD4BF', secondaryHex: '#0EA5E9', isActive: true, sortOrder: 10 },
];

let dynamicPrivateRoleTags: PrivateRoleTagConfig[] = [...DEFAULT_PRIVATE_ROLE_TAGS];
const roleTagListeners = new Set<() => void>();

export function setLivePrivateRoleTags(tags: PrivateRoleTagConfig[]): void {
  dynamicPrivateRoleTags =
    tags && tags.length > 0 ? [...tags] : [...DEFAULT_PRIVATE_ROLE_TAGS];
  roleTagListeners.forEach((fn) => fn());
}

export function subscribeLivePrivateRoleTags(listener: () => void): () => void {
  roleTagListeners.add(listener);
  return () => {
    roleTagListeners.delete(listener);
  };
}

export function getMergedPrivateRoleTags(includeInactive = false): PrivateRoleTagConfig[] {
  return [...dynamicPrivateRoleTags]
    .filter((t) => includeInactive || t.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

let dynamicCatalogDocs: StoreCatalogDoc[] = [];
const catalogListeners = new Set<() => void>();

export function setLiveStoreCatalog(docs: StoreCatalogDoc[]): void {
  dynamicCatalogDocs = docs;
  catalogListeners.forEach((fn) => fn());
}

export function subscribeLiveStoreCatalog(listener: () => void): () => void {
  catalogListeners.add(listener);
  return () => {
    catalogListeners.delete(listener);
  };
}

function resolveDerived3dPrice(base: { price3d?: number; price7d: number } | undefined, p7: number): number {
  if (p7 === 0) return 0;
  if (base && base.price7d === p7 && typeof base.price3d === 'number') {
    return base.price3d;
  }
  return Math.max(0, Math.round(p7 * 0.5));
}

function resolveDerived15dPrice(base: { price15d?: number; price30d: number } | undefined, p30: number): number {
  if (p30 === 0) return 0;
  if (base && base.price30d === p30 && typeof base.price15d === 'number') {
    return base.price15d;
  }
  return Math.max(0, Math.round(p30 * 0.55));
}

function docToFrameItem(doc: StoreCatalogDoc): StoreFrameItem {
  const base =
    STORE_FRAMES.find((f) => f.id === doc.id) ||
    PRIVATE_STORE_FRAMES.find((f) => f.id === doc.id) ||
    SVIP_FRAMES.find((f) => f.id === doc.id);
  const isPrivate = Boolean(doc.isPrivate || base?.isPrivate || doc.id.startsWith('private_'));
  const exclusiveRole = doc.exclusiveRole || base?.exclusiveRole || (isPrivate ? 'Official' : '');
  const p7 = isPrivate ? 0 : doc.price7d;
  const p30 = isPrivate ? 0 : doc.price30d;
  return {
    id: doc.id,
    name: doc.name,
    subtitle:
      doc.subtitle ||
      base?.subtitle ||
      (isPrivate ? `${exclusiveRole} exclusive frame — Admin Grant Only` : 'Custom luxury avatar frame'),
    rarity: doc.rarity,
    stars: base?.stars || getStarsForRarity(doc.rarity),
    price3d: isPrivate ? 0 : resolveDerived3dPrice(base, p7),
    price7d: p7,
    price15d: isPrivate ? 0 : resolveDerived15dPrice(base, p30),
    price30d: p30,
    pricePerm: isPrivate ? 0 : doc.pricePerm,
    accentHex: doc.accentHex || base?.accentHex || '#FACC15',
    secondaryHex: doc.secondaryHex || base?.secondaryHex || '#F59E0B',
    glowRgba: hexToRgba(doc.accentHex || base?.accentHex || '#FACC15', isPrivate ? 0.8 : 0.68),
    ringGradient: base?.ringGradient || 'from-[#FEF08A] via-[#F59E0B] to-[#9333EA]',
    badgeLabel: isPrivate ? exclusiveRole.toUpperCase() : base?.badgeLabel || doc.rarity,
    cardBg:
      base?.cardBg ||
      (isPrivate
        ? 'from-[#1F1238] via-[#130C26] to-[#08070F]'
        : 'from-[#141E28] via-[#101822] to-[#0B1118]'),
    borderClass: base?.borderClass || (isPrivate ? 'border-[#FDE047]/65' : 'border-[#FDE047]/45'),
    customImageUrl: doc.customImageUrl || '',
    isActive: doc.isActive,
    sortOrder: doc.sortOrder,
    isFromDb: true,
    isPrivate,
    exclusiveRole: exclusiveRole || undefined,
    frameConfig: doc.frameConfig,
    medalConfig: doc.medalConfig,
  };
}

function docToEntryItem(doc: StoreCatalogDoc): StoreEntryItem {
  const base =
    STORE_ENTRIES.find((e) => e.id === doc.id) ||
    SVIP_ENTRIES.find((e) => e.id === doc.id);
  return {
    id: doc.id,
    name: doc.name,
    subtitle: doc.subtitle || base?.subtitle || 'Custom room entrance vehicle',
    arrivalPhrase: doc.arrivalPhrase || base?.arrivalPhrase || `arrived with ${doc.name}`,
    rarity: doc.rarity,
    stars: base?.stars || getStarsForRarity(doc.rarity),
    price3d: resolveDerived3dPrice(base, doc.price7d),
    price7d: doc.price7d,
    price15d: resolveDerived15dPrice(base, doc.price30d),
    price30d: doc.price30d,
    pricePerm: doc.pricePerm,
    accentHex: doc.accentHex || base?.accentHex || '#FDE047',
    secondaryHex: doc.secondaryHex || base?.secondaryHex || '#EC4899',
    glowRgba: hexToRgba(doc.accentHex || base?.accentHex || '#FDE047', 0.74),
    bannerGradient: base?.bannerGradient || 'from-[#2E1065] via-[#701A75] to-[#78350F]',
    borderClass: base?.borderClass || 'border-[#FDE047]/60',
    artType: doc.artType || base?.artType || 'bull_racer',
    customImageUrl: doc.customImageUrl || '',
    isActive: doc.isActive,
    sortOrder: doc.sortOrder,
    isFromDb: true,
  };
}

const VALID_SCENE_TYPES = new Set<StoreThemeItem['sceneType']>([
  'ocean_fantasy',
  'cyber_nights',
  'enchanted_garden',
  'imperial_glory',
  'skybound_future',
  'midnight_sports_car',
  'ganesha_temple',
  'burj_khalifa',
  'wolf_moon',
  'midnight_city',
  'glacier_night',
  'nightclub_pulse',
]);

function docToThemeItem(doc: StoreCatalogDoc): StoreThemeItem {
  const base = STORE_THEMES.find((t) => t.id === doc.id);
  const sceneKey = VALID_SCENE_TYPES.has(doc.arrivalPhrase as StoreThemeItem['sceneType'])
    ? (doc.arrivalPhrase as StoreThemeItem['sceneType'])
    : base?.sceneType || 'ocean_fantasy';
  return {
    id: doc.id,
    name: doc.name,
    subtitle: doc.subtitle || base?.subtitle || 'Custom room visual theme',
    rarity: doc.rarity,
    stars: base?.stars || getStarsForRarity(doc.rarity),
    price3d: resolveDerived3dPrice(base, doc.price7d),
    price7d: doc.price7d,
    price15d: resolveDerived15dPrice(base, doc.price30d),
    price30d: doc.price30d,
    pricePerm: doc.pricePerm,
    accentHex: doc.accentHex || base?.accentHex || '#38BDF8',
    secondaryHex: doc.secondaryHex || base?.secondaryHex || '#0EA5E9',
    glowRgba: hexToRgba(doc.accentHex || base?.accentHex || '#38BDF8', 0.58),
    gradientBg: base?.gradientBg || 'from-[#091529] via-[#1E293B] to-[#080B14]',
    sceneType: sceneKey,
    imageUrl: doc.customImageUrl || base?.imageUrl || '',
    isActive: doc.isActive,
    sortOrder: doc.sortOrder,
    isFromDb: true,
  };
}

/** Merged PUBLIC Frames list (excludes Private Official-Only & SVIP tier frames) */
export function getMergedStoreFrames(includeInactive = false): StoreFrameItem[] {
  const map = new Map<string, StoreFrameItem>();
  STORE_FRAMES.forEach((f) => map.set(f.id, f));
  dynamicCatalogDocs
    .filter(
      (d) =>
        d.itemType === 'frame' &&
        !d.isPrivate &&
        !d.id.startsWith('private_') &&
        !/^svip\d+_frame$/.test(d.id)
    )
    .forEach((d) => map.set(d.id, docToFrameItem(d)));

  return Array.from(map.values())
    .filter((f) => !f.isPrivate && (includeInactive || f.isActive !== false))
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

/** Merged PRIVATE OFFICIAL Frames list (10+ editable official & admin role frames) */
export function getMergedPrivateFrames(includeInactive = false): StoreFrameItem[] {
  const map = new Map<string, StoreFrameItem>();
  PRIVATE_STORE_FRAMES.forEach((f) => map.set(f.id, f));
  dynamicCatalogDocs
    .filter((d) => d.itemType === 'frame' && (d.isPrivate === true || d.id.startsWith('private_')))
    .forEach((d) => map.set(d.id, docToFrameItem(d)));

  return Array.from(map.values())
    .filter((f) => includeInactive || f.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

/** Merged SVIP 1-9 Exclusive Frames */
export function getMergedSvipFrames(includeInactive = false): StoreFrameItem[] {
  const map = new Map<string, StoreFrameItem>();
  SVIP_FRAMES.forEach((f) => map.set(f.id, f));
  dynamicCatalogDocs
    .filter((d) => d.itemType === 'frame' && /^svip\d+_frame$/.test(d.id))
    .forEach((d) => map.set(d.id, docToFrameItem(d)));

  return Array.from(map.values())
    .filter((f) => includeInactive || f.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

/** Admin-created Private Custom Medals from store_catalog (itemType === 'medal') */
export function getMergedPrivateMedals(includeInactive = false): StoreCatalogDoc[] {
  return dynamicCatalogDocs
    .filter((d) => d.itemType === 'medal' && (includeInactive || d.isActive !== false))
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

export function getPrivateMedalById(id: string | undefined | null): StoreCatalogDoc | null {
  if (!id) return null;
  return dynamicCatalogDocs.find((d) => d.itemType === 'medal' && d.id === id) || null;
}

export interface UserDecorationSnapshot {
  uid: string;
  avatarFrame?: AvatarFrameKey;
  avatarCrop?: AvatarCropConfig;
  frameCustom?: FrameCustomConfig;
  medalCustom?: MedalCustomConfig;
  customMedals?: MedalCustomConfig[];
  customTitle?: string;
}

const userDecorationCache = new Map<string, UserDecorationSnapshot>();
const decorationListeners = new Set<() => void>();

export function syncUserDecorations(
  input:
    | (Partial<PublicProfile> & { uid?: string })
    | Array<Partial<PublicProfile> & { uid?: string }>
): void {
  const profiles = Array.isArray(input) ? input : [input];
  let changed = false;
  for (const p of profiles) {
    if (!p?.uid) continue;
    const prev = userDecorationCache.get(p.uid);
    const next: UserDecorationSnapshot = {
      uid: p.uid,
      avatarFrame: p.avatarFrame,
      avatarCrop: p.avatarCrop,
      frameCustom: p.frameCustom,
      medalCustom: p.medalCustom,
      customMedals: p.customMedals,
      customTitle: p.customTitle,
    };
    if (
      !prev ||
      prev.avatarFrame !== next.avatarFrame ||
      prev.customTitle !== next.customTitle ||
      JSON.stringify(prev.avatarCrop) !== JSON.stringify(next.avatarCrop) ||
      JSON.stringify(prev.frameCustom) !== JSON.stringify(next.frameCustom) ||
      JSON.stringify(prev.medalCustom) !== JSON.stringify(next.medalCustom) ||
      JSON.stringify(prev.customMedals) !== JSON.stringify(next.customMedals)
    ) {
      userDecorationCache.set(p.uid, next);
      changed = true;
    }
  }
  if (changed) {
    decorationListeners.forEach((cb) => cb());
  }
}

export function getUserDecoration(uid?: string | null): UserDecorationSnapshot | null {
  if (!uid) return null;
  return userDecorationCache.get(uid) || null;
}

export function subscribeUserDecorations(cb: () => void): () => void {
  decorationListeners.add(cb);
  return () => {
    decorationListeners.delete(cb);
  };
}

const clampNum = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
};

const cleanHexVal = (v: unknown, fallback: string): string => {
  const s = typeof v === 'string' ? v.trim() : '';
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s.slice(0, 16) : fallback;
};

export function sanitizeAvatarCrop(raw?: Partial<AvatarCropConfig> | null): AvatarCropConfig {
  return {
    zoom: clampNum(raw?.zoom, 0.5, 3.0, 1),
    offsetX: clampNum(raw?.offsetX, -60, 60, 0),
    offsetY: clampNum(raw?.offsetY, -60, 60, 0),
    sizePct: clampNum(raw?.sizePct, 60, 115, 100),
  };
}

export function sanitizeFrameCustom(raw?: Partial<FrameCustomConfig> | null): FrameCustomConfig {
  const validEffects = new Set([
    'spin_halo',
    'pulse_glow',
    'rainbow_shimmer',
    'sparkle_orbit',
    'float_breath',
    'none',
  ]);
  const out: FrameCustomConfig = {
    frameScale: clampNum(raw?.frameScale, 0.7, 2.2, 1.38),
    offsetX: clampNum(raw?.offsetX, -40, 40, 0),
    offsetY: clampNum(raw?.offsetY, -40, 40, 0),
    innerPhotoScale: clampNum(raw?.innerPhotoScale, 60, 110, 92),
    rotationDeg: clampNum(raw?.rotationDeg, -180, 180, 0),
    effect: raw?.effect && validEffects.has(raw.effect) ? raw.effect : 'spin_halo',
    glowIntensity: clampNum(raw?.glowIntensity, 0, 100, 72),
  };
  if (raw?.accentHex) out.accentHex = cleanHexVal(raw.accentHex, '#FACC15');
  if (raw?.secondaryHex) out.secondaryHex = cleanHexVal(raw.secondaryHex, '#EC4899');
  if (typeof raw?.customImageUrl === 'string' && raw.customImageUrl.trim()) {
    out.customImageUrl = raw.customImageUrl.trim().slice(0, 500);
  }
  return out;
}

export function sanitizeMedalCustom(raw?: Partial<MedalCustomConfig> | null): MedalCustomConfig {
  const validDesigns = new Set([
    'official_shield',
    'laurel_gem',
    'royal_crown',
    'cp_heart',
    'angel_wings',
    'star_crest',
    'custom_image',
  ]);
  const validPos = new Set([
    'beside_avatar',
    'bottom_right',
    'bottom_left',
    'top_left',
    'top_right',
    'showcase_only',
  ]);
  const validEffects = new Set([
    'spin_halo',
    'pulse_glow',
    'rainbow_shimmer',
    'sparkle_orbit',
    'float_breath',
    'none',
  ]);
  const out: MedalCustomConfig = {
    name: String(raw?.name || 'Official Medal').trim().slice(0, 40) || 'Official Medal',
    design: raw?.design && validDesigns.has(raw.design) ? raw.design : 'official_shield',
    accentHex: cleanHexVal(raw?.accentHex, '#FACC15'),
    secondaryHex: cleanHexVal(raw?.secondaryHex, '#EC4899'),
    sizeScale: clampNum(raw?.sizeScale, 0.5, 2.0, 1),
    position: raw?.position && validPos.has(raw.position) ? raw.position : 'beside_avatar',
    offsetX: clampNum(raw?.offsetX, -60, 60, 0),
    offsetY: clampNum(raw?.offsetY, -60, 60, 0),
    effect: raw?.effect && validEffects.has(raw.effect) ? raw.effect : 'pulse_glow',
  };
  if (typeof raw?.id === 'string' && raw.id.trim()) {
    out.id = raw.id.trim().slice(0, 64);
  }
  if (typeof raw?.imageUrl === 'string' && raw.imageUrl.trim()) {
    out.imageUrl = raw.imageUrl.trim().slice(0, 500);
  }
  if (typeof raw?.wordmark === 'string' && raw.wordmark.trim()) {
    out.wordmark = raw.wordmark.trim().slice(0, 16);
  }
  return out;
}

/** Merged PUBLIC Vehicle Entry Rides list (excludes SVIP tier exclusive rides) */
export function getMergedStoreEntries(includeInactive = false): StoreEntryItem[] {
  const map = new Map<string, StoreEntryItem>();
  STORE_ENTRIES.forEach((e) => map.set(e.id, e));
  dynamicCatalogDocs
    .filter((d) => d.itemType === 'entry' && !/^svip\d+_ride$/.test(d.id))
    .forEach((d) => map.set(d.id, docToEntryItem(d)));

  return Array.from(map.values())
    .filter((e) => includeInactive || e.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

/** Merged SVIP 1-9 Exclusive Entrance Vehicles */
export function getMergedSvipEntries(includeInactive = false): StoreEntryItem[] {
  const map = new Map<string, StoreEntryItem>();
  SVIP_ENTRIES.forEach((e) => map.set(e.id, e));
  dynamicCatalogDocs
    .filter((d) => d.itemType === 'entry' && /^svip\d+_ride$/.test(d.id))
    .forEach((d) => map.set(d.id, docToEntryItem(d)));

  return Array.from(map.values())
    .filter((e) => includeInactive || e.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

/** Merged Room Themes list */
export function getMergedStoreThemes(includeInactive = false): StoreThemeItem[] {
  const map = new Map<string, StoreThemeItem>();
  STORE_THEMES.forEach((t) => map.set(t.id, t));
  dynamicCatalogDocs
    .filter((d) => d.itemType === 'theme')
    .forEach((d) => map.set(d.id, docToThemeItem(d)));

  return Array.from(map.values())
    .filter((t) => includeInactive || t.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

export function getStoreFrameById(id: string | undefined | null): StoreFrameItem | null {
  if (!id || id === 'none') return null;
  const fromDb = dynamicCatalogDocs.find((d) => d.itemType === 'frame' && d.id === id);
  if (fromDb) return docToFrameItem(fromDb);
  return (
    PRIVATE_STORE_FRAMES.find((f) => f.id === id) ||
    SVIP_FRAMES.find((f) => f.id === id) ||
    STORE_FRAMES.find((f) => f.id === id) ||
    null
  );
}

export function getStoreEntryById(id: string | undefined | null): StoreEntryItem | null {
  if (!id || id === 'none') return null;
  const fromDb = dynamicCatalogDocs.find((d) => d.itemType === 'entry' && d.id === id);
  if (fromDb) return docToEntryItem(fromDb);
  return (
    SVIP_ENTRIES.find((e) => e.id === id) ||
    STORE_ENTRIES.find((e) => e.id === id) ||
    null
  );
}

export function getStoreThemeById(id: string | undefined | null): StoreThemeItem | null {
  if (!id || id === 'none') return null;
  const fromDb = dynamicCatalogDocs.find((d) => d.itemType === 'theme' && d.id === id);
  if (fromDb) return docToThemeItem(fromDb);
  return STORE_THEMES.find((t) => t.id === id) || null;
}

export function getItemPriceForDuration(
  item: { price3d?: number; price7d: number; price15d?: number; price30d: number; pricePerm: number },
  days: StoreDurationDays
): number {
  if (days === 3) return item.price3d ?? (item.price7d === 0 ? 0 : Math.max(0, Math.round(item.price7d * 0.5)));
  if (days === 7) return item.price7d;
  if (days === 15) return item.price15d ?? (item.price30d === 0 ? 0 : Math.max(0, Math.round(item.price30d * 0.55)));
  if (days === 30) return item.price30d;
  return item.pricePerm;
}

export function getOriginalPriceForDuration(
  item: { price3d?: number; price7d: number; price15d?: number; price30d: number; pricePerm: number },
  days: StoreDurationDays
): number {
  const discounted = getItemPriceForDuration(item, days);
  return discounted * 2;
}

export function getRarityBadgeStyle(rarity: StoreRarity): string {
  switch (rarity) {
    case 'MYTHIC':
      return 'bg-gradient-to-r from-[#EF4444] via-[#F59E0B] to-[#FDE047] text-[#1A0505]';
    case 'LEGENDARY':
      return 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A1002]';
    case 'EPIC':
      return 'bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white';
    default:
      return 'bg-gradient-to-r from-[#0284C7] to-[#38BDF8] text-white';
  }
}
