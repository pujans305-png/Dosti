import { YARI_ASSETS } from './assets';
import type {
  RoomBackgroundKey,
  RoomListBorder,
  RoomMicSkin,
  RoomThemePreset,
  VoiceRoom,
} from '../types/yari';

export interface RoomThemePresetSpec {
  id: Exclude<RoomThemePreset, 'custom'>;
  name: string;
  subtitle: string;
  stars: number;
  backgroundKey: RoomBackgroundKey;
  imageUrl?: string;
  cssGradient: string;
  accentHex: string;
}

export const ROOM_THEME_PRESETS: RoomThemePresetSpec[] = [
  {
    id: 'family_gold',
    name: 'Family Room Theme',
    subtitle: 'Imperial Palace',
    stars: 3,
    backgroundKey: 'royal',
    imageUrl: YARI_ASSETS.roomBackgrounds.royal,
    cssGradient:
      'radial-gradient(ellipse at top, rgba(245,158,11,0.45) 0%, rgba(120,53,15,0.85) 52%, #140804 100%)',
    accentHex: '#FACC15',
  },
  {
    id: 'purple_landscape',
    name: 'Purple Landscape',
    subtitle: 'Cosmic Horizon',
    stars: 3,
    backgroundKey: 'midnight',
    imageUrl: YARI_ASSETS.roomBackgrounds.midnight,
    cssGradient:
      'linear-gradient(180deg, #3B0764 0%, #581C87 38%, #BE185D 72%, #1E1B4B 100%)',
    accentHex: '#C084FC',
  },
  {
    id: 'lv5_cp',
    name: 'Lv.5 CP',
    subtitle: 'CP Privilege',
    stars: 3,
    backgroundKey: 'velvet',
    imageUrl: YARI_ASSETS.roomBackgrounds.velvet,
    cssGradient:
      'linear-gradient(180deg, #9D174D 0%, #EC4899 35%, #581C87 72%, #1A071E 100%)',
    accentHex: '#F472B6',
  },
  {
    id: 'lv6_friend',
    name: 'Lv.6 Friend',
    subtitle: 'Friend Privilege',
    stars: 3,
    backgroundKey: 'midnight',
    cssGradient:
      'linear-gradient(180deg, #0284C7 0%, #2563EB 40%, #1E3A8A 75%, #0B1120 100%)',
    accentHex: '#38BDF8',
  },
  {
    id: 'lv45_theme',
    name: 'Lv.45 Theme',
    subtitle: 'Starlight Crown',
    stars: 3,
    backgroundKey: 'midnight',
    cssGradient:
      'radial-gradient(circle at 50% 25%, #38BDF8 0%, #1D4ED8 35%, #0F172A 78%, #020617 100%)',
    accentHex: '#60A5FA',
  },
  {
    id: 'royal',
    name: 'Royal Amethyst',
    subtitle: 'Classic Lounge',
    stars: 2,
    backgroundKey: 'royal',
    imageUrl: YARI_ASSETS.roomBackgrounds.royal,
    cssGradient:
      'radial-gradient(ellipse at top, rgba(124,58,237,0.42) 0%, rgba(15,8,30,0.86) 55%, #06040C 100%)',
    accentHex: '#A855F7',
  },
  {
    id: 'velvet',
    name: 'Velvet Acoustic',
    subtitle: 'Stage Spotlight',
    stars: 2,
    backgroundKey: 'velvet',
    imageUrl: YARI_ASSETS.roomBackgrounds.velvet,
    cssGradient:
      'linear-gradient(180deg, #4C0519 0%, #3B0764 55%, #0C0516 100%)',
    accentHex: '#FB7185',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Gold',
    subtitle: 'Minimal Luxury',
    stars: 2,
    backgroundKey: 'obsidian',
    cssGradient:
      'radial-gradient(ellipse at top, rgba(212,175,55,0.28) 0%, rgba(18,14,26,0.92) 55%, #060509 100%)',
    accentHex: '#FDE047',
  },
];

export interface RoomMicSkinSpec {
  id: RoomMicSkin;
  name: string;
  subtitle: string;
  previewGradient: string;
  emptyRingClass: string;
  occupiedRingClass: string;
  ownerRingClass: string;
  glowShadowClass: string;
  pipBgClass: string;
  micColorClass: string;
  plaqueBorderClass: string;
}

export const ROOM_MIC_SKINS: RoomMicSkinSpec[] = [
  {
    id: 'classic_gold',
    name: 'Classic Gold',
    subtitle: 'Imperial Jewel',
    previewGradient: 'from-[#FDE047] via-[#D97706] to-[#78350F]',
    emptyRingClass:
      'bg-gradient-to-tr from-[#78350F] via-[#FDE047] to-[#B45309] group-hover:via-[#FEF08A]',
    occupiedRingClass: 'bg-gradient-to-tr from-[#B45309] via-[#FEF08A] to-[#D97706]',
    ownerRingClass: 'bg-gradient-to-tr from-[#F59E0B] via-[#FFFBEB] to-[#B45309]',
    glowShadowClass: 'shadow-[0_0_16px_rgba(245,158,11,0.32)]',
    pipBgClass: 'bg-[#FEF08A]',
    micColorClass: 'text-[#FDE047]',
    plaqueBorderClass: 'border-[#F6C85F]/40',
  },
  {
    id: 'royal_diamond',
    name: 'Royal Diamond',
    subtitle: 'SVIP Crystal',
    previewGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#1D4ED8]',
    emptyRingClass:
      'bg-gradient-to-tr from-[#0369A1] via-[#BAE6FD] to-[#1E3A8A] group-hover:via-[#FFFFFF]',
    occupiedRingClass: 'bg-gradient-to-tr from-[#0284C7] via-[#E0F2FE] to-[#2563EB]',
    ownerRingClass: 'bg-gradient-to-tr from-[#38BDF8] via-[#FFFFFF] to-[#6366F1]',
    glowShadowClass: 'shadow-[0_0_18px_rgba(56,189,248,0.38)]',
    pipBgClass: 'bg-[#BAE6FD]',
    micColorClass: 'text-[#7DD3FC]',
    plaqueBorderClass: 'border-[#38BDF8]/45',
  },
  {
    id: 'neon_cyber',
    name: 'Neon Cyber',
    subtitle: 'Party Glow',
    previewGradient: 'from-[#F472B6] via-[#A855F7] to-[#22D3EE]',
    emptyRingClass:
      'bg-gradient-to-tr from-[#9333EA] via-[#F472B6] to-[#06B6D4] group-hover:via-[#FBCFE8]',
    occupiedRingClass: 'bg-gradient-to-tr from-[#EC4899] via-[#E9D5FF] to-[#22D3EE]',
    ownerRingClass: 'bg-gradient-to-tr from-[#F43F5E] via-[#FDE047] to-[#22D3EE]',
    glowShadowClass: 'shadow-[0_0_18px_rgba(236,72,153,0.42)]',
    pipBgClass: 'bg-[#F472B6]',
    micColorClass: 'text-[#F9A8D4]',
    plaqueBorderClass: 'border-[#EC4899]/45',
  },
  {
    id: 'crimson_flame',
    name: 'Crimson Flame',
    subtitle: 'Monarch Fire',
    previewGradient: 'from-[#FEF08A] via-[#EF4444] to-[#7F1D1D]',
    emptyRingClass:
      'bg-gradient-to-tr from-[#991B1B] via-[#FB923C] to-[#7F1D1D] group-hover:via-[#FDE047]',
    occupiedRingClass: 'bg-gradient-to-tr from-[#DC2626] via-[#FEF08A] to-[#B91C1C]',
    ownerRingClass: 'bg-gradient-to-tr from-[#F97316] via-[#FEF08A] to-[#DC2626]',
    glowShadowClass: 'shadow-[0_0_18px_rgba(239,68,68,0.4)]',
    pipBgClass: 'bg-[#FCA5A5]',
    micColorClass: 'text-[#FB923C]',
    plaqueBorderClass: 'border-[#F97316]/45',
  },
  {
    id: 'emerald_aura',
    name: 'Emerald Aura',
    subtitle: 'Jade Halo',
    previewGradient: 'from-[#A7F3D0] via-[#10B981] to-[#065F46]',
    emptyRingClass:
      'bg-gradient-to-tr from-[#065F46] via-[#6EE7B7] to-[#064E3B] group-hover:via-[#D1FAE5]',
    occupiedRingClass: 'bg-gradient-to-tr from-[#059669] via-[#A7F3D0] to-[#10B981]',
    ownerRingClass: 'bg-gradient-to-tr from-[#10B981] via-[#FEF08A] to-[#047857]',
    glowShadowClass: 'shadow-[0_0_18px_rgba(16,185,129,0.38)]',
    pipBgClass: 'bg-[#6EE7B7]',
    micColorClass: 'text-[#34D399]',
    plaqueBorderClass: 'border-[#34D399]/45',
  },
];

export interface RoomListBorderSpec {
  id: RoomListBorder;
  name: string;
  subtitle: string;
  cardBorderClass: string;
  swatchGradient: string;
}

export const ROOM_LIST_BORDERS: RoomListBorderSpec[] = [
  {
    id: 'default',
    name: 'Classic',
    subtitle: 'Standard Card',
    cardBorderClass: 'border-white/10',
    swatchGradient: 'from-zinc-600 to-zinc-800',
  },
  {
    id: 'imperial_gold',
    name: 'Imperial Gold',
    subtitle: 'VIP Highlight',
    cardBorderClass: 'border-[#FACC15]/80 shadow-[0_0_20px_rgba(250,204,21,0.3)]',
    swatchGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#92400E]',
  },
  {
    id: 'neon_violet',
    name: 'Neon Violet',
    subtitle: 'Party Frame',
    cardBorderClass: 'border-[#C084FC]/80 shadow-[0_0_20px_rgba(168,85,247,0.35)]',
    swatchGradient: 'from-[#F472B6] via-[#A855F7] to-[#4C1D95]',
  },
  {
    id: 'ruby_crown',
    name: 'Ruby Crown',
    subtitle: 'Hot Room',
    cardBorderClass: 'border-[#FB7185]/80 shadow-[0_0_20px_rgba(244,63,94,0.35)]',
    swatchGradient: 'from-[#FDA4AF] via-[#E11D48] to-[#881337]',
  },
  {
    id: 'jade_dragon',
    name: 'Jade Dragon',
    subtitle: 'Emerald Frame',
    cardBorderClass: 'border-[#34D399]/80 shadow-[0_0_20px_rgba(16,185,129,0.32)]',
    swatchGradient: 'from-[#6EE7B7] via-[#10B981] to-[#064E3B]',
  },
];

export function resolveRoomThemeBackdrop(room: Pick<VoiceRoom, 'backgroundKey' | 'themePreset' | 'customThemeUrl'>): {
  imageUrl: string;
  overlayGradient: string;
} {
  if (room.themePreset === 'custom' && room.customThemeUrl) {
    return {
      imageUrl: room.customThemeUrl,
      overlayGradient:
        'linear-gradient(180deg, rgba(10,6,20,0.45) 0%, rgba(10,6,20,0.38) 55%, rgba(6,4,12,0.86) 100%)',
    };
  }
  const preset = ROOM_THEME_PRESETS.find((p) => p.id === room.themePreset);
  if (preset) {
    return {
      imageUrl: preset.imageUrl || '',
      overlayGradient: preset.cssGradient,
    };
  }
  return {
    imageUrl: YARI_ASSETS.roomBackgrounds[room.backgroundKey] || '',
    overlayGradient:
      'radial-gradient(ellipse at top, rgba(124,58,237,0.34) 0%, rgba(15,8,30,0.82) 48%, rgba(6,4,12,0.97) 100%)',
  };
}

export function getMicSkinSpec(skin?: RoomMicSkin): RoomMicSkinSpec {
  return ROOM_MIC_SKINS.find((s) => s.id === skin) || ROOM_MIC_SKINS[0];
}

export function getListBorderSpec(border?: RoomListBorder): RoomListBorderSpec {
  return ROOM_LIST_BORDERS.find((b) => b.id === border) || ROOM_LIST_BORDERS[0];
}
