import type { CpBondType } from '../types/yari';

export type CpPrivilegeCategory =
  | 'gift'
  | 'cp_icon'
  | 'badge'
  | 'frame'
  | 'room_bg'
  | 'room_emoji'
  | 'seat_effects'
  | 'vehicle'
  | 'cp_bg'
  | 'chat_bubbles'
  | 'room_card_bg'
  | 'mic_effect';

export interface CpPrivilegeItem {
  id: string;
  category: CpPrivilegeCategory;
  label: string;
  description: string;
  unlockLevel: number;
}

export interface CpLevelSpec {
  level: number;
  title: string;
  friendTitle: string;
  requiredExp: number;
  primaryHex: string;
  secondaryHex: string;
  gemHex: string;
  wingHex: string;
  cardTint: string;
  privileges: CpPrivilegeItem[];
}

export interface CpRingItem {
  id: string;
  name: string;
  subtitle: string;
  costCoins: number;
  intimacyBoost: number;
  rarity: 'CLASSIC' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';
  bandHex: string;
  bandSecondaryHex: string;
  gemHex: string;
  gemGlowRgba: string;
  unlockMinLevel: number;
}

export const CP_LEVEL_THRESHOLDS: number[] = [
  0, // Lv.1 (instant upon binding)
  1_000, // Lv.2
  3_500, // Lv.3
  8_000, // Lv.4
  18_000, // Lv.5
  35_000, // Lv.6
  65_000, // Lv.7
  110_000, // Lv.8
  180_000, // Lv.9
  280_000, // Lv.10
  420_000, // Lv.11
  600_000, // Lv.12
  850_000, // Lv.13
  1_200_000, // Lv.14
  1_600_000, // Lv.15
];

export function computeCpLevel(intimacyExp: number): number {
  const safe = Math.max(0, Math.floor(intimacyExp || 0));
  let lvl = 1;
  for (let i = 0; i < CP_LEVEL_THRESHOLDS.length; i += 1) {
    if (safe >= CP_LEVEL_THRESHOLDS[i]) {
      lvl = i + 1;
    }
  }
  return Math.min(15, Math.max(1, lvl));
}

export function getCpNextLevelThreshold(level: number): number | null {
  if (level >= 15) return null;
  return CP_LEVEL_THRESHOLDS[level] ?? null;
}

interface LevelPalette {
  title: string;
  friendTitle: string;
  primaryHex: string;
  secondaryHex: string;
  gemHex: string;
  wingHex: string;
  cardTint: string;
}

const LEVEL_PALETTES: Record<number, LevelPalette> = {
  1: {
    title: 'Sweet Promise',
    friendTitle: 'New Buddy',
    primaryHex: '#E891A5',
    secondaryHex: '#F9C6D0',
    gemHex: '#F43F5E',
    wingHex: '#FAD4DF',
    cardTint: 'from-[#F6C8EE] via-[#F2BAE8] to-[#E8A2DF]',
  },
  2: {
    title: 'Amethyst Whisper',
    friendTitle: 'Close Pal',
    primaryHex: '#C084FC',
    secondaryHex: '#E9D5FF',
    gemHex: '#A855F7',
    wingHex: '#E0C3FC',
    cardTint: 'from-[#F3C5F5] via-[#EBB3F0] to-[#DF9CE8]',
  },
  3: {
    title: 'Sapphire Wave',
    friendTitle: 'True Mate',
    primaryHex: '#38BDF8',
    secondaryHex: '#BAE6FD',
    gemHex: '#0284C7',
    wingHex: '#7DD3FC',
    cardTint: 'from-[#ECC6F7] via-[#E4B4F2] to-[#D89EEB]',
  },
  4: {
    title: 'Golden Blossom',
    friendTitle: 'Golden Ally',
    primaryHex: '#F59E0B',
    secondaryHex: '#FDE68A',
    gemHex: '#EA580C',
    wingHex: '#FCD34D',
    cardTint: 'from-[#F7CBEF] via-[#F1B8E8] to-[#E6A0DF]',
  },
  5: {
    title: 'Rose Royalty',
    friendTitle: 'Star Confidant',
    primaryHex: '#EC4899',
    secondaryHex: '#FDE047',
    gemHex: '#DB2777',
    wingHex: '#F9A8D4',
    cardTint: 'from-[#F6C6EE] via-[#EEB2E5] to-[#E398DB]',
  },
  6: {
    title: 'Emerald Enchant',
    friendTitle: 'Jade Bestie',
    primaryHex: '#10B981',
    secondaryHex: '#A7F3D0',
    gemHex: '#059669',
    wingHex: '#6EE7B7',
    cardTint: 'from-[#EFC9F2] via-[#E7B6EC] to-[#DC9EE3]',
  },
  7: {
    title: 'Starlight Cobalt',
    friendTitle: 'Sky Guardian',
    primaryHex: '#3B82F6',
    secondaryHex: '#FDE047',
    gemHex: '#1D4ED8',
    wingHex: '#93C5FD',
    cardTint: 'from-[#ECC6F6] via-[#E3B2F0] to-[#D69CE8]',
  },
  8: {
    title: 'Imperial Violet',
    friendTitle: 'Royal Bestie',
    primaryHex: '#9333EA',
    secondaryHex: '#FDE047',
    gemHex: '#7E22CE',
    wingHex: '#D8B4FE',
    cardTint: 'from-[#F2C3F6] via-[#E9AFE9] to-[#DD98E2]',
  },
  9: {
    title: 'Crimson Blossom',
    friendTitle: 'Crimson Oath',
    primaryHex: '#F43F5E',
    secondaryHex: '#FDE047',
    gemHex: '#BE123C',
    wingHex: '#FDA4AF',
    cardTint: 'from-[#F8C4EC] via-[#F0B0E2] to-[#E597D6]',
  },
  10: {
    title: 'Scarlet Empress',
    friendTitle: 'Soul Bond',
    primaryHex: '#DC2626',
    secondaryHex: '#FACC15',
    gemHex: '#991B1B',
    wingHex: '#FCA5A5',
    cardTint: 'from-[#F7C3EA] via-[#EFADE0] to-[#E395D4]',
  },
  11: {
    title: 'Solar Sovereign',
    friendTitle: 'Sun Guardian',
    primaryHex: '#F59E0B',
    secondaryHex: '#FFFBEB',
    gemHex: '#D97706',
    wingHex: '#FDE68A',
    cardTint: 'from-[#F7C7EE] via-[#EEB3E5] to-[#E39ADA]',
  },
  12: {
    title: 'Celestial Sapphire',
    friendTitle: 'Astral Kin',
    primaryHex: '#2563EB',
    secondaryHex: '#FDE047',
    gemHex: '#1E40AF',
    wingHex: '#60A5FA',
    cardTint: 'from-[#ECC6F5] via-[#E2B2EE] to-[#D69CE6]',
  },
  13: {
    title: 'Emerald Emperor',
    friendTitle: 'Emerald Legend',
    primaryHex: '#059669',
    secondaryHex: '#FACC15',
    gemHex: '#047857',
    wingHex: '#34D399',
    cardTint: 'from-[#ECCAF2] via-[#E3B7EB] to-[#D8A1E3]',
  },
  14: {
    title: 'Diamond Aurora',
    friendTitle: 'Diamond Pact',
    primaryHex: '#06B6D4',
    secondaryHex: '#F472B6',
    gemHex: '#0E7490',
    wingHex: '#67E8F9',
    cardTint: 'from-[#ECC9F6] via-[#E2B6F0] to-[#D69FE8]',
  },
  15: {
    title: 'Mythic Eternal',
    friendTitle: 'Mythic Soulmate',
    primaryHex: '#A855F7',
    secondaryHex: '#FACC15',
    gemHex: '#EC4899',
    wingHex: '#FDE047',
    cardTint: 'from-[#F4C2F4] via-[#ECADEA] to-[#DF95DF]',
  },
};

function buildPrivilegesForLevel(level: number, mode: CpBondType): CpPrivilegeItem[] {
  const prefix = mode === 'cp' ? 'CP' : 'Friend';

  if (level === 1) {
    return [
      {
        id: `lv1_gift`,
        category: 'gift',
        label: 'Gift',
        description: `Exclusive ${prefix} Rose & Twin Rings gift unlocked inside Voice Rooms.`,
        unlockLevel: 1,
      },
      {
        id: `lv1_icon`,
        category: 'cp_icon',
        label: `${prefix} Icon`,
        description: `Rose-gold Lv.1 ${prefix} emblem shown next to your name in rooms & profile.`,
        unlockLevel: 1,
      },
      {
        id: `lv1_badge`,
        category: 'badge',
        label: 'Badge',
        description: `Lv.1 sculpted ${prefix} crest badge pinned on both profiles.`,
        unlockLevel: 1,
      },
      {
        id: `lv1_frame`,
        category: 'frame',
        label: 'Frame',
        description: `Romantic Lv.1 heart-and-ribbon avatar frame for both partners.`,
        unlockLevel: 1,
      },
      {
        id: `lv1_room_bg`,
        category: 'room_bg',
        label: 'Room Background',
        description: `Sunlit cherry blossom garden theme wallpaper for your Voice Room.`,
        unlockLevel: 1,
      },
      {
        id: `lv1_emoji`,
        category: 'room_emoji',
        label: 'Room emoji',
        description: `Special interactive couple/buddy kiss & heart reaction emojis in room chat.`,
        unlockLevel: 1,
      },
    ];
  }

  if (level === 2) {
    return [
      {
        id: `lv2_icon`,
        category: 'cp_icon',
        label: `${prefix} Icon`,
        description: `Amethyst Lv.2 winged ${prefix} crest displayed on your profile & mic seat.`,
        unlockLevel: 2,
      },
      {
        id: `lv2_badge`,
        category: 'badge',
        label: 'Badge',
        description: `Lv.2 royal lavender heart shield badge.`,
        unlockLevel: 2,
      },
      {
        id: `lv2_frame`,
        category: 'frame',
        label: 'Frame',
        description: `Lv.2 jeweled amethyst crown avatar frame.`,
        unlockLevel: 2,
      },
      {
        id: `lv2_room_bg`,
        category: 'room_bg',
        label: 'Room Background',
        description: `Twilight rose-cloud sky arch wallpaper for your Voice Room.`,
        unlockLevel: 2,
      },
      {
        id: `lv2_seat`,
        category: 'seat_effects',
        label: 'Seat Effects',
        description: `Glowing winged amethyst heart aura pulsing beneath your mic seat.`,
        unlockLevel: 2,
      },
    ];
  }

  const base: CpPrivilegeItem[] = [
    {
      id: `lv${level}_icon`,
      category: 'cp_icon',
      label: `${prefix} Icon`,
      description: `Lv.${level} ${LEVEL_PALETTES[level].title} ${prefix} crest displayed across rooms & rankings.`,
      unlockLevel: level,
    },
    {
      id: `lv${level}_badge`,
      category: 'badge',
      label: 'Badge',
      description: `Lv.${level} ornate sculpted ${prefix} medal badge.`,
      unlockLevel: level,
    },
    {
      id: `lv${level}_frame`,
      category: 'frame',
      label: 'Frame',
      description: `Lv.${level} exclusive animated ${LEVEL_PALETTES[level].title} avatar frame.`,
      unlockLevel: level,
    },
    {
      id: `lv${level}_room_bg`,
      category: 'room_bg',
      label: 'Room Background',
      description: `Lv.${level} luxury scenic Voice Room background wallpaper.`,
      unlockLevel: level,
    },
    {
      id: `lv${level}_seat`,
      category: 'seat_effects',
      label: 'Seat Effects',
      description: `Lv.${level} radiant heart & wing seat aura when speaking on mic.`,
      unlockLevel: level,
    },
    {
      id: `lv${level}_vehicle`,
      category: 'vehicle',
      label: 'Vehicle',
      description: `Lv.${level} grand animated entry ride banner when joining rooms together.`,
      unlockLevel: level,
    },
    {
      id: `lv${level}_cp_bg`,
      category: 'cp_bg',
      label: `${prefix} Background`,
      description: `Lv.${level} custom ${prefix} stage banner on your relationship card.`,
      unlockLevel: level,
    },
  ];

  if (level >= 4) {
    base.push({
      id: `lv${level}_chat_bubbles`,
      category: 'chat_bubbles',
      label: 'Room Chat Bubbles',
      description: `Lv.${level} gilded jewel-framed chat message bubbles in Voice Rooms.`,
      unlockLevel: level,
    });
  }

  if (level >= 5) {
    base.push({
      id: `lv${level}_room_card_bg`,
      category: 'room_card_bg',
      label: 'Room Card Background',
      description: `Lv.${level} bespoke partner room card theme visible in the Popular lobby.`,
      unlockLevel: level,
    });
  }

  if (level >= 6) {
    base.push({
      id: `lv${level}_mic_effect`,
      category: 'mic_effect',
      label: 'Mic Effect',
      description: `Lv.${level} glowing luminous heart mic wave ring while speaking live.`,
      unlockLevel: level,
    });
  }

  return base;
}

export function getCpLevelsCatalog(mode: CpBondType): CpLevelSpec[] {
  return Array.from({ length: 15 }, (_, idx) => {
    const level = idx + 1;
    const p = LEVEL_PALETTES[level];
    return {
      level,
      title: p.title,
      friendTitle: p.friendTitle,
      requiredExp: CP_LEVEL_THRESHOLDS[idx],
      primaryHex: p.primaryHex,
      secondaryHex: p.secondaryHex,
      gemHex: p.gemHex,
      wingHex: p.wingHex,
      cardTint: p.cardTint,
      privileges: buildPrivilegesForLevel(level, mode),
    };
  });
}

export const CP_RING_GALLERY: CpRingItem[] = [
  {
    id: 'ring_promise_silver',
    name: 'Promise Silver',
    subtitle: 'Delicate platinum band set with a rose-cut crystal heart',
    costCoins: 50_000,
    intimacyBoost: 500,
    rarity: 'CLASSIC',
    bandHex: '#E2E8F0',
    bandSecondaryHex: '#94A3B8',
    gemHex: '#FB7185',
    gemGlowRgba: 'rgba(251, 113, 133, 0.55)',
    unlockMinLevel: 1,
  },
  {
    id: 'ring_rose_quartz',
    name: 'Rose Blossom',
    subtitle: 'Rose-gold filigree ring crowned with twin blush petals',
    costCoins: 150_000,
    intimacyBoost: 1_500,
    rarity: 'RARE',
    bandHex: '#F9A8D4',
    bandSecondaryHex: '#F472B6',
    gemHex: '#EC4899',
    gemGlowRgba: 'rgba(236, 72, 153, 0.6)',
    unlockMinLevel: 1,
  },
  {
    id: 'ring_amethyst_wing',
    name: 'Amethyst Wings',
    subtitle: 'Sculpted angel-wing setting embracing a violet prism',
    costCoins: 500_000,
    intimacyBoost: 5_000,
    rarity: 'RARE',
    bandHex: '#DDD6FE',
    bandSecondaryHex: '#A855F7',
    gemHex: '#9333EA',
    gemGlowRgba: 'rgba(147, 51, 234, 0.6)',
    unlockMinLevel: 2,
  },
  {
    id: 'ring_sapphire_ocean',
    name: 'Sapphire Tide',
    subtitle: 'Ocean-blue crown solitaire flanked by crystal stars',
    costCoins: 1_500_000,
    intimacyBoost: 15_000,
    rarity: 'EPIC',
    bandHex: '#BAE6FD',
    bandSecondaryHex: '#0284C7',
    gemHex: '#2563EB',
    gemGlowRgba: 'rgba(37, 99, 235, 0.6)',
    unlockMinLevel: 3,
  },
  {
    id: 'ring_ruby_crown',
    name: 'Imperial Ruby',
    subtitle: '24K gold royal tiara ring with a blazing pigeon-blood ruby',
    costCoins: 4_000_000,
    intimacyBoost: 45_000,
    rarity: 'EPIC',
    bandHex: '#FDE047',
    bandSecondaryHex: '#D97706',
    gemHex: '#E11D48',
    gemGlowRgba: 'rgba(225, 29, 72, 0.65)',
    unlockMinLevel: 5,
  },
  {
    id: 'ring_emerald_angel',
    name: 'Emerald Seraph',
    subtitle: 'Gilded leaf halo cradling a luminous emerald tear',
    costCoins: 8_000_000,
    intimacyBoost: 95_000,
    rarity: 'LEGENDARY',
    bandHex: '#FACC15',
    bandSecondaryHex: '#10B981',
    gemHex: '#059669',
    gemGlowRgba: 'rgba(16, 185, 129, 0.65)',
    unlockMinLevel: 6,
  },
  {
    id: 'ring_eternal_diamond',
    name: 'Eternal Diamond',
    subtitle: 'Radiant multi-facet aurora diamond set in celestial white gold',
    costCoins: 20_000_000,
    intimacyBoost: 260_000,
    rarity: 'LEGENDARY',
    bandHex: '#F8FAFC',
    bandSecondaryHex: '#38BDF8',
    gemHex: '#22D3EE',
    gemGlowRgba: 'rgba(34, 211, 238, 0.7)',
    unlockMinLevel: 10,
  },
  {
    id: 'ring_mythic_galaxy',
    name: 'Mythic Sovereign',
    subtitle: 'Supreme Lv.15 cosmic diamond & rose-gold winged halo ring',
    costCoins: 50_000_000,
    intimacyBoost: 700_000,
    rarity: 'MYTHIC',
    bandHex: '#FDE047',
    bandSecondaryHex: '#A855F7',
    gemHex: '#EC4899',
    gemGlowRgba: 'rgba(236, 72, 153, 0.78)',
    unlockMinLevel: 12,
  },
];

export function getCpRingById(id: string): CpRingItem | undefined {
  return CP_RING_GALLERY.find((r) => r.id === id);
}
