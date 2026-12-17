import { useId } from 'react';
import type {
  CpBond,
  FrameEffectType,
  MedalCustomConfig,
  MedalDesignType,
  PublicProfile,
} from '../types/yari';
import {
  evaluateAllMedals,
  getDefaultWornMedalIds,
  getMedalDefinitionById,
  parseAdminMedalToken,
  type MedalDefinition,
  type MedalEmblemKind,
  type MedalPaletteTheme,
} from '../lib/medalCatalog';

export interface ProfileMedalDisplay {
  id: string;
  label: string;
  subtitle: string;
  stars: 1 | 2 | 3;
  theme: 'ruby' | 'gold' | 'violet' | 'emerald' | 'cyan' | 'rose' | 'amber' | 'royal' | 'official';
  variant?: 'official_shield' | 'laurel_gem' | 'catalog_crest';
  badgeWordmark?: string;
  catalogMedalId?: string;
  catalogLevel?: number;
  imageUrl?: string;
  accentHex?: string;
  secondaryHex?: string;
  sizeScale?: number;
  effect?: FrameEffectType;
  customDesign?: MedalDesignType;
  iconKind:
    | 'crown'
    | 'mic'
    | 'gift'
    | 'star'
    | 'heart'
    | 'shield'
    | 'trophy'
    | 'gem'
    | 'lucky'
    | 'flame'
    | 'globe'
    | 'official';
}

export function buildCustomMedalDisplay(
  cfg: MedalCustomConfig,
  idx = 0
): ProfileMedalDisplay {
  const iconMap: Record<MedalDesignType, ProfileMedalDisplay['iconKind']> = {
    official_shield: 'official',
    laurel_gem: 'gem',
    royal_crown: 'crown',
    cp_heart: 'heart',
    angel_wings: 'star',
    star_crest: 'star',
    custom_image: 'official',
  };
  return {
    id: cfg.id || `custom_medal_${idx}_${cfg.name}`,
    label: (cfg.wordmark || cfg.name || 'MEDAL').slice(0, 12),
    subtitle: cfg.name || 'Custom Private Medal',
    stars: 3,
    theme: cfg.design === 'cp_heart' ? 'rose' : 'official',
    variant: cfg.design === 'laurel_gem' ? 'laurel_gem' : 'official_shield',
    badgeWordmark: cfg.wordmark || undefined,
    imageUrl: cfg.imageUrl,
    accentHex: cfg.accentHex,
    secondaryHex: cfg.secondaryHex,
    sizeScale: cfg.sizeScale,
    effect: cfg.effect,
    customDesign: cfg.design,
    iconKind: iconMap[cfg.design] || 'official',
  };
}

export const COUNTRY_OPTIONS: { name: string; flag: string }[] = [
  { name: 'India', flag: '🇮🇳' },
  { name: 'United Kingdom', flag: '🇬🇧' },
  { name: 'United States', flag: '🇺🇸' },
  { name: 'United Arab Emirates', flag: '🇦🇪' },
  { name: 'Pakistan', flag: '🇵🇰' },
  { name: 'Bangladesh', flag: '🇧🇩' },
  { name: 'Nepal', flag: '🇳🇵' },
  { name: 'Saudi Arabia', flag: '🇸🇦' },
  { name: 'Canada', flag: '🇨🇦' },
  { name: 'Australia', flag: '🇦🇺' },
  { name: 'Germany', flag: '🇩🇪' },
  { name: 'France', flag: '🇫🇷' },
  { name: 'Singapore', flag: '🇸🇬' },
  { name: 'Malaysia', flag: '🇲🇾' },
  { name: 'Indonesia', flag: '🇮🇩' },
  { name: 'Turkey', flag: '🇹🇷' },
  { name: 'Global', flag: '🌍' },
];

export function getCountryFlag(country?: string): string {
  const normalized = (country || '').trim().toLowerCase();
  if (!normalized) return '🇮🇳';
  const exact = COUNTRY_OPTIONS.find((c) => c.name.toLowerCase() === normalized);
  if (exact) return exact.flag;
  if (normalized.includes('india') || normalized === 'in') return '🇮🇳';
  if (normalized.includes('uk') || normalized.includes('britain') || normalized.includes('kingdom')) return '🇬🇧';
  if (normalized.includes('usa') || normalized.includes('america') || normalized.includes('states')) return '🇺🇸';
  if (normalized.includes('uae') || normalized.includes('dubai') || normalized.includes('emirates')) return '🇦🇪';
  if (normalized.includes('pak')) return '🇵🇰';
  if (normalized.includes('bangla')) return '🇧🇩';
  if (normalized.includes('nepal')) return '🇳🇵';
  if (normalized.includes('saudi')) return '🇸🇦';
  if (normalized.includes('canada')) return '🇨🇦';
  if (normalized.includes('aus')) return '🇦🇺';
  return '🌍';
}

export function computeBondDays(bond: CpBond): number {
  const ms =
    bond.createdAt && typeof bond.createdAt.toMillis === 'function'
      ? bond.createdAt.toMillis()
      : bond.updatedAt && typeof bond.updatedAt.toMillis === 'function'
        ? bond.updatedAt.toMillis()
        : Date.now();
  const diff = Math.max(0, Date.now() - ms);
  return Math.max(1, Math.floor(diff / (24 * 60 * 60 * 1000)) + 1);
}

interface MedalPalette {
  shieldFrom: string;
  shieldTo: string;
  metalLight: string;
  metalMid: string;
  metalDeep: string;
  ribbonTop: string;
  ribbonBottom: string;
  ribbonText: string;
  gemFrom: string;
  gemTo: string;
  glow: string;
}

const MEDAL_THEME_STYLES: Record<ProfileMedalDisplay['theme'], MedalPalette> = {
  official: {
    shieldFrom: '#1C1A28',
    shieldTo: '#09080E',
    metalLight: '#FFF6B8',
    metalMid: '#F5C443',
    metalDeep: '#8E5A07',
    ribbonTop: '#FFF2A6',
    ribbonBottom: '#D6941E',
    ribbonText: '#140B02',
    gemFrom: '#FEF08A',
    gemTo: '#F59E0B',
    glow: 'rgba(250,204,21,0.52)',
  },
  ruby: {
    shieldFrom: '#3B0816',
    shieldTo: '#140308',
    metalLight: '#FFF2B2',
    metalMid: '#F59E0B',
    metalDeep: '#9A3412',
    ribbonTop: '#FDE68A',
    ribbonBottom: '#EA580C',
    ribbonText: '#210509',
    gemFrom: '#FB7185',
    gemTo: '#BE123C',
    glow: 'rgba(244,63,94,0.48)',
  },
  gold: {
    shieldFrom: '#2C1B05',
    shieldTo: '#120A02',
    metalLight: '#FFF8C5',
    metalMid: '#FACC15',
    metalDeep: '#92400E',
    ribbonTop: '#FEF08A',
    ribbonBottom: '#D97706',
    ribbonText: '#1A0D02',
    gemFrom: '#F87171',
    gemTo: '#DC2626',
    glow: 'rgba(250,204,21,0.5)',
  },
  violet: {
    shieldFrom: '#241042',
    shieldTo: '#0E061C',
    metalLight: '#FEF3C7',
    metalMid: '#EAB308',
    metalDeep: '#78350F',
    ribbonTop: '#E9D5FF',
    ribbonBottom: '#A855F7',
    ribbonText: '#1B0733',
    gemFrom: '#E879F9',
    gemTo: '#7E22CE',
    glow: 'rgba(168,85,247,0.48)',
  },
  emerald: {
    shieldFrom: '#062B20',
    shieldTo: '#03130E',
    metalLight: '#FEF3C7',
    metalMid: '#EAB308',
    metalDeep: '#854D0E',
    ribbonTop: '#6EE7B7',
    ribbonBottom: '#10B981',
    ribbonText: '#041E15',
    gemFrom: '#34D399',
    gemTo: '#047857',
    glow: 'rgba(16,185,129,0.46)',
  },
  cyan: {
    shieldFrom: '#0B2342',
    shieldTo: '#051022',
    metalLight: '#E0F2FE',
    metalMid: '#38BDF8',
    metalDeep: '#0369A1',
    ribbonTop: '#BAE6FD',
    ribbonBottom: '#0284C7',
    ribbonText: '#041629',
    gemFrom: '#7DD3FC',
    gemTo: '#0284C7',
    glow: 'rgba(56,189,248,0.46)',
  },
  rose: {
    shieldFrom: '#361026',
    shieldTo: '#160611',
    metalLight: '#FFE4E6',
    metalMid: '#F4A2B8',
    metalDeep: '#9D4D64',
    ribbonTop: '#FDE68A',
    ribbonBottom: '#EC4899',
    ribbonText: '#260615',
    gemFrom: '#F472B6',
    gemTo: '#BE185D',
    glow: 'rgba(244,114,182,0.48)',
  },
  amber: {
    shieldFrom: '#331706',
    shieldTo: '#160902',
    metalLight: '#FEF08A',
    metalMid: '#F59E0B',
    metalDeep: '#9A3412',
    ribbonTop: '#FDE68A',
    ribbonBottom: '#EA580C',
    ribbonText: '#1F0C03',
    gemFrom: '#FB923C',
    gemTo: '#C2410C',
    glow: 'rgba(251,146,60,0.46)',
  },
  royal: {
    shieldFrom: '#17133A',
    shieldTo: '#09071A',
    metalLight: '#FFF3B0',
    metalMid: '#FACC15',
    metalDeep: '#854D0E',
    ribbonTop: '#FDE68A',
    ribbonBottom: '#6366F1',
    ribbonText: '#120E36',
    gemFrom: '#818CF8',
    gemTo: '#4338CA',
    glow: 'rgba(99,102,241,0.48)',
  },
};

/**
 * Builds a consistent Official/Admin Role Heraldic Crest Medal display object
 * for both user profiles and the Admin Private Frame Studio preview.
 */
export function buildPrivateRoleMedalDisplay(
  rawLabel: string,
  idx = 0
): ProfileMedalDisplay {
  const label = rawLabel.trim() || 'Official';
  const low = label.toLowerCase();

  let theme: ProfileMedalDisplay['theme'] = 'official';
  let iconKind: ProfileMedalDisplay['iconKind'] = 'official';
  let badgeWordmark: string | undefined = 'DOSTI!';
  let ribbonLabel = label.toUpperCase();

  if (low.includes('support')) {
    theme = 'emerald';
    iconKind = 'shield';
    badgeWordmark = undefined;
    ribbonLabel = 'SUPPORT';
  } else if (low.includes('country')) {
    theme = 'ruby';
    iconKind = 'globe';
    badgeWordmark = undefined;
    ribbonLabel = 'COUNTRY';
  } else if (low.includes('bd')) {
    theme = 'violet';
    iconKind = 'gem';
    badgeWordmark = undefined;
    ribbonLabel = 'BD LEAD';
  } else if (low.includes('agency')) {
    theme = 'rose';
    iconKind = 'crown';
    badgeWordmark = undefined;
    ribbonLabel = 'AGENCY';
  } else if (low.includes('super admin') || low.includes('founder') || low.includes('admin')) {
    theme = 'gold';
    iconKind = 'crown';
    badgeWordmark = 'ADMIN';
    ribbonLabel = low.includes('founder') ? 'FOUNDER' : 'ADMIN';
  } else if (low.includes('seller')) {
    theme = 'amber';
    iconKind = 'gem';
    badgeWordmark = 'DOSTI!';
    ribbonLabel = 'SELLER';
  } else if (low.includes('official')) {
    theme = 'official';
    iconKind = 'official';
    badgeWordmark = 'DOSTI!';
    ribbonLabel = 'OFFICIAL';
  } else if (low.includes('vip') || low.includes('partner')) {
    theme = 'gold';
    iconKind = 'crown';
    badgeWordmark = 'VIP';
    ribbonLabel = label.length <= 9 ? label.toUpperCase() : 'PARTNER';
  } else if (low.includes('gift') || low.includes('wealth')) {
    theme = 'violet';
    iconKind = 'gift';
    badgeWordmark = undefined;
    ribbonLabel = label.slice(0, 10).toUpperCase();
  } else if (low.includes('mic') || low.includes('voice') || low.includes('host')) {
    theme = 'amber';
    iconKind = 'mic';
    badgeWordmark = undefined;
    ribbonLabel = label.slice(0, 10).toUpperCase();
  } else if (low.includes('love') || low.includes('cp') || low.includes('heart')) {
    theme = 'rose';
    iconKind = 'heart';
    badgeWordmark = undefined;
    ribbonLabel = label.slice(0, 10).toUpperCase();
  } else {
    const customThemes: ProfileMedalDisplay['theme'][] = [
      'official',
      'gold',
      'emerald',
      'ruby',
      'violet',
      'rose',
    ];
    theme = customThemes[idx % customThemes.length];
    iconKind = 'official';
    badgeWordmark = 'DOSTI!';
    ribbonLabel = label.slice(0, 10).toUpperCase();
  }

  return {
    id: `admin_${idx}_${label}`,
    label: ribbonLabel,
    subtitle: label,
    stars: 3,
    theme,
    variant: 'official_shield',
    badgeWordmark,
    iconKind,
  };
}

export function computeProfileMedals(
  profile: PublicProfile,
  activeBonds: CpBond[] = []
): ProfileMedalDisplay[] {
  const evaluated = evaluateAllMedals({ profile, activeBonds });
  const evalById = new Map(evaluated.map((e) => [e.def.id, e]));

  // When user has explicitly configured their Current Medal showcase (`wornMedals` array),
  // display ONLY those exact worn medals (0..10) in exact user order!
  const activeWornTokens: string[] = Array.isArray(profile.wornMedals)
    ? profile.wornMedals.slice(0, 10)
    : getDefaultWornMedalIds(profile, evaluated);

  const result: ProfileMedalDisplay[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < activeWornTokens.length; i++) {
    const token = (activeWornTokens[i] || '').trim();
    if (!token || seen.has(token)) continue;
    seen.add(token);

    const adminLabel = parseAdminMedalToken(token);
    if (adminLabel) {
      result.push(buildPrivateRoleMedalDisplay(adminLabel, i));
      continue;
    }

    const ev = evalById.get(token);
    const def = ev?.def || getMedalDefinitionById(token);
    if (def) {
      const lv = ev?.unlocked ? ev.currentLevel : 1;
      const starNum = ev?.currentStars ?? 2;
      result.push({
        id: def.id,
        label: def.name,
        subtitle: `${def.name} · Lv.${lv}`,
        stars: starNum >= 4 ? 3 : starNum >= 2 ? 2 : 1,
        theme: 'gold',
        variant: 'catalog_crest',
        catalogMedalId: def.id,
        catalogLevel: lv,
        iconKind: 'star',
      });
      continue;
    }

    // Also support direct admin label strings if stored cleanly in wornMedals
    if ((profile.medals || []).includes(token)) {
      result.push(buildPrivateRoleMedalDisplay(token, i));
    }
  }

  return result;
}

function renderMedalCenterIcon(
  iconKind: ProfileMedalDisplay['iconKind'],
  goldGradId: string,
  badgeWordmark?: string
) {
  if (iconKind === 'official' || badgeWordmark) {
    const word = (badgeWordmark || 'DOSTI!').slice(0, 6);
    const fontSize = word.length >= 5 ? 12.5 : 15;
    return (
      <g>
        <text
          x="45"
          y="50.5"
          textAnchor="middle"
          fill="#09070D"
          fontSize={fontSize}
          fontWeight="900"
          fontStyle="italic"
          letterSpacing="-0.4"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          transform="translate(0, 1.3)"
        >
          {word}
        </text>
        <text
          x="45"
          y="50.5"
          textAnchor="middle"
          fill={`url(#${goldGradId})`}
          stroke="#422006"
          strokeWidth="0.6"
          fontSize={fontSize}
          fontWeight="900"
          fontStyle="italic"
          letterSpacing="-0.4"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        >
          {word}
        </text>
      </g>
    );
  }

  switch (iconKind) {
    case 'crown':
      return (
        <g>
          <path
            d="M32 51L35 37L41 43L45 34L49 43L55 37L58 51H32Z"
            fill={`url(#${goldGradId})`}
            stroke="#451A03"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect x="33.5" y="51.5" width="23" height="3.2" rx="1.5" fill="#FDE047" stroke="#78350F" strokeWidth="0.8" />
          <circle cx="45" cy="46.5" r="2.2" fill="#EF4444" stroke="#FFFBEB" strokeWidth="0.7" />
        </g>
      );
    case 'shield':
      return (
        <g>
          <path
            d="M45 32L56 36.5V44.5C56 50.5 50.8 54.8 45 57C39.2 54.8 34 50.5 34 44.5V36.5L45 32Z"
            fill={`url(#${goldGradId})`}
            stroke="#064E3B"
            strokeWidth="1.3"
          />
          <path
            d="M40.5 44.8L43.8 48L50 40.8"
            stroke="#052E16"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'globe':
      return (
        <g>
          <circle cx="45" cy="45" r="11" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="2.2" />
          <ellipse cx="45" cy="45" rx="5.2" ry="11" fill="none" stroke="#FEF08A" strokeWidth="1.4" />
          <path d="M34.5 45H55.5M36.5 40H53.5M36.5 50H53.5" stroke="#FEF08A" strokeWidth="1.3" />
          <circle cx="45" cy="45" r="2.3" fill="#E11D48" stroke="#FFFBEB" strokeWidth="0.8" />
        </g>
      );
    case 'mic':
      return (
        <g>
          <rect x="39.5" y="31" width="11" height="17" rx="5.5" fill={`url(#${goldGradId})`} stroke="#78350F" strokeWidth="1" />
          <path
            d="M35 44C35 50 39.5 53.5 45 53.5C50.5 53.5 55 50 55 44M45 53.5V58M39.5 58H50.5"
            stroke="#FEF08A"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
      );
    case 'gift':
      return (
        <g>
          <rect x="34" y="40" width="22" height="16" rx="3" fill={`url(#${goldGradId})`} stroke="#78350F" strokeWidth="1" />
          <rect x="32" y="36" width="26" height="5.5" rx="2" fill="#FEF08A" />
          <rect x="43" y="36" width="4" height="20" fill="#E11D48" />
          <path d="M45 36C41 30 36 31 38.5 36M45 36C49 30 54 31 51.5 36" stroke="#FEF08A" strokeWidth="2" />
        </g>
      );
    case 'star':
      return (
        <path
          d="M45 31L49 40L59 41L51.5 47.5L53.5 57L45 52L36.5 57L38.5 47.5L31 41L41 40L45 31Z"
          fill={`url(#${goldGradId})`}
          stroke="#78350F"
          strokeWidth="1.1"
        />
      );
    case 'heart':
      return (
        <path
          d="M45 56C36.5 50 32 44.5 32 39.5C32 35.2 35.2 32.5 39 32.5C41.8 32.5 43.8 34.2 45 36.2C46.2 34.2 48.2 32.5 51 32.5C54.8 32.5 58 35.2 58 39.5C58 44.5 53.5 50 45 56Z"
          fill="#FB7185"
          stroke="#FFFBEB"
          strokeWidth="1.6"
        />
      );
    case 'trophy':
      return (
        <path
          d="M36 34H54V42C54 47.5 50 50.5 45 50.5C40 50.5 36 47.5 36 42V34ZM45 50.5V56.5M38.5 56.5H51.5"
          fill={`url(#${goldGradId})`}
          stroke="#FEF08A"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      );
    case 'gem':
      return (
        <g>
          <polygon
            points="38,34 52,34 58,42 45,57 32,42"
            fill="#E0F2FE"
            stroke={`url(#${goldGradId})`}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M32 42H58M38 34L41 42L45 57L49 42L52 34" stroke="#38BDF8" strokeWidth="1.2" opacity="0.7" />
        </g>
      );
    case 'lucky':
      return (
        <g>
          <circle cx="45" cy="45" r="12" fill={`url(#${goldGradId})`} stroke="#78350F" strokeWidth="1.5" />
          <text
            x="45"
            y="49"
            textAnchor="middle"
            fill="#451A03"
            fontSize="11.5"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            777
          </text>
        </g>
      );
    case 'flame':
      return (
        <path
          d="M45 30C49.5 36.5 56 41 54 49.5C52.8 54.5 49 57.5 45 57.5C41 57.5 36.2 54.5 36.2 48.2C36.2 42.8 40 39.5 41.8 36.2C43 38.5 44 39.8 45 30Z"
          fill={`url(#${goldGradId})`}
          stroke="#EA580C"
          strokeWidth="1.4"
        />
      );
  }
}

function renderCatalogEmblemArtwork(
  emblem: MedalEmblemKind,
  uid: string,
  accentHex: string
) {
  switch (emblem) {
    case 'lucky777':
    case 'greedy_star':
      return (
        <g>
          {/* Golden Slot Machine Box */}
          <rect x="27" y="34" width="46" height="27" rx="5" fill="#7C2D12" stroke="#FDE047" strokeWidth="2" />
          <rect x="30.5" y="37.5" width="39" height="20" rx="3" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.2" />
          <line x1="43.5" y1="38" x2="43.5" y2="57" stroke="#E5E7EB" strokeWidth="1.2" />
          <line x1="56.5" y1="38" x2="56.5" y2="57" stroke="#E5E7EB" strokeWidth="1.2" />
          {emblem === 'lucky777' ? (
            <text x="50" y="52.5" textAnchor="middle" fill="#DC2626" fontSize="13.5" fontWeight="900" fontFamily="sans-serif" letterSpacing="2">
              777
            </text>
          ) : (
            <g>
              <circle cx="37" cy="47.5" r="4" fill="#EF4444" />
              <circle cx="50" cy="47.5" r="4" fill="#F59E0B" />
              <circle cx="63" cy="47.5" r="4" fill="#10B981" />
            </g>
          )}
          {/* Lever */}
          <path d="M74 44H78V34" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="78" cy="33" r="3.2" fill="#EF4444" stroke="#FFFBEB" strokeWidth="0.9" />
          {/* Little Coins */}
          <circle cx="29" cy="60" r="3.2" fill="#FACC15" stroke="#92400E" strokeWidth="0.8" />
          <circle cx="71" cy="60" r="3.2" fill="#FACC15" stroke="#92400E" strokeWidth="0.8" />
        </g>
      );
    case 'lucky_fruit':
      return (
        <g>
          {/* Glossy Ruby Apple + Grapes + Cherry */}
          <circle cx="48" cy="49" r="13" fill="#DC2626" stroke="#FEF08A" strokeWidth="1.4" />
          <ellipse cx="43.5" cy="44" rx="3.2" ry="5" fill="#FB7185" opacity="0.65" transform="rotate(-20 43.5 44)" />
          <path d="M48 36C49 31 53 29 56 31C54 34 51 35 48 36Z" fill="#22C55E" />
          <circle cx="63" cy="53" r="5" fill="#9333EA" stroke="#F3E8FF" strokeWidth="0.9" />
          <circle cx="68" cy="49" r="4.5" fill="#A855F7" stroke="#F3E8FF" strokeWidth="0.8" />
          <circle cx="34" cy="54" r="5" fill="#FACC15" stroke="#FEF9C3" strokeWidth="0.9" />
        </g>
      );
    case 'gift_master':
    case 'gift_king':
      return (
        <g>
          {/* Golden Dragon / Griffin Crest */}
          <path
            d="M33 56C30 48 34 37 44 33L52 29L49 36L60 33L55 41L64 42L56 49C56 54 51 58 45 58Z"
            fill={`url(#${uid}_gold)`}
            stroke="#451A03"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle cx="49" cy="39" r="2" fill="#EF4444" />
          <path d="M36 53L46 44L53 52" stroke="#FFFBEB" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        </g>
      );
    case 'charm_luminary':
    case 'charm_master':
    case 'lv5_cp':
      return (
        <g>
          <path
            d="M50 61C38 53 31 45.5 31 39C31 33.5 35.5 30 40.8 30C44.5 30 47.8 32.2 50 35.4C52.2 32.2 55.5 30 59.2 30C64.5 30 69 33.5 69 39C69 45.5 62 53 50 61Z"
            fill={emblem === 'lv5_cp' ? '#F43F5E' : '#EC4899'}
            stroke="#FFF1F2"
            strokeWidth="1.8"
          />
          <polygon points="50,35 58,43 50,55 42,43" fill="#FDF2F8" fillOpacity="0.45" />
        </g>
      );
    case 'gift_hero':
    case 'gift_star':
    case 'gift_giver':
    case 'regular_gifter':
    case 'star_gifter':
    case 'lucky_gift_king':
    case 'lucky_gift_star':
      return (
        <g>
          <rect x="33" y="42" width="34" height="20" rx="3.5" fill={accentHex} stroke="#FFFBEB" strokeWidth="1.3" />
          <rect x="30.5" y="37" width="39" height="6.5" rx="2.5" fill="#FEF08A" stroke="#78350F" strokeWidth="1" />
          <rect x="47.5" y="37" width="5" height="25" fill="#E11D48" />
          <path d="M50 37C44 29 37 31 41 37M50 37C56 29 63 31 59 37" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case 'gift_legend':
    case 'sign_in_star':
    case 'lv6_friend':
      return (
        <g>
          <path
            d="M50 30L64 36V47C64 55 57.5 60 50 63C42.5 60 36 55 36 47V36L50 30Z"
            fill="#10B981"
            stroke="#FEF08A"
            strokeWidth="2"
          />
          <path
            d="M42.5 46.5L47.8 51.8L58 41.2"
            stroke="#FFFBEB"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'charm_star':
    case 'charm_legend':
    case 'charm_lord':
    case 'star_follower':
      return (
        <g>
          <path
            d="M50 28L55.2 39.5L68 41L58.5 49.5L61 62L50 55.8L39 62L41.5 49.5L32 41L44.8 39.5L50 28Z"
            fill={accentHex}
            stroke="#FFFBEB"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'rocket_star':
    case 'rocket_collector':
      return (
        <g>
          <path
            d="M50 26C56 33 58 42 56 53H44C42 42 44 33 50 26Z"
            fill="#F8FAFC"
            stroke="#F59E0B"
            strokeWidth="1.6"
          />
          <path d="M44 47L37 55L44 54ZM56 47L63 55L56 54Z" fill="#EF4444" />
          <circle cx="50" cy="40" r="3.6" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="1" />
          <path d="M46.5 54L50 63L53.5 54Z" fill="#FACC15" />
        </g>
      );
    case 'mic_star':
    case 'room_star':
    case 'top_room_admin':
      return (
        <g>
          <rect x="43.5" y="30" width="13" height="20" rx="6.5" fill={`url(#${uid}_gold)`} stroke="#451A03" strokeWidth="1.2" />
          <path
            d="M38.5 45C38.5 51.5 43.5 55.5 50 55.5C56.5 55.5 61.5 51.5 61.5 45M50 55.5V61M43.5 61H56.5"
            stroke="#FEF08A"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      );
    case 'social_expert':
      return (
        <g>
          <circle cx="43" cy="42" r="5" fill="#FDE047" />
          <circle cx="57" cy="42" r="5" fill="#38BDF8" />
          <path d="M35 58C35 52 39 49 43 49C47 49 51 52 51 58Z" fill="#FDE047" />
          <path d="M49 58C49 52 53 49 57 49C61 49 65 52 65 58Z" fill="#38BDF8" />
        </g>
      );
    case 'yari_1st':
    case 'first_recharge':
    case 'crown_star':
    default:
      return (
        <g>
          <circle cx="50" cy="47" r="14" fill="#0EA5E9" stroke="#FEF08A" strokeWidth="2" />
          <path
            d="M41 49L44 39L50 44L56 39L59 49H41Z"
            fill="#FDE047"
            stroke="#78350F"
            strokeWidth="1"
          />
          <circle cx="50" cy="37" r="2" fill="#EF4444" />
        </g>
      );
  }
}

const MEDAL_LEVEL_PALETTES: Record<number, MedalPaletteTheme> = {
  1: {
    accentHex: '#F59E0B',
    wingHex: '#FBBF24',
    coreFrom: '#5C2B09',
    coreTo: '#1C0B02',
    ribbonFrom: '#FED7AA',
    ribbonTo: '#C2410C',
    ribbonText: '#260D02',
    glow: 'rgba(245, 158, 11, 0.48)',
  },
  2: {
    accentHex: '#38BDF8',
    wingHex: '#7DD3FC',
    coreFrom: '#0C4A6E',
    coreTo: '#041A2E',
    ribbonFrom: '#E0F2FE',
    ribbonTo: '#0284C7',
    ribbonText: '#041E30',
    glow: 'rgba(56, 189, 248, 0.52)',
  },
  3: {
    accentHex: '#FACC15',
    wingHex: '#FEF08A',
    coreFrom: '#663D06',
    coreTo: '#1F1202',
    ribbonFrom: '#FFF7BE',
    ribbonTo: '#CA8A04',
    ribbonText: '#230D02',
    glow: 'rgba(250, 204, 21, 0.56)',
  },
  4: {
    accentHex: '#C084FC',
    wingHex: '#FDE047',
    coreFrom: '#4C1D95',
    coreTo: '#170633',
    ribbonFrom: '#F3E8FF',
    ribbonTo: '#9333EA',
    ribbonText: '#1A0433',
    glow: 'rgba(192, 132, 252, 0.58)',
  },
  5: {
    accentHex: '#34D399',
    wingHex: '#FDE047',
    coreFrom: '#065F46',
    coreTo: '#02261C',
    ribbonFrom: '#D1FAE5',
    ribbonTo: '#059669',
    ribbonText: '#022C22',
    glow: 'rgba(52, 211, 153, 0.58)',
  },
  6: {
    accentHex: '#FB7185',
    wingHex: '#FDE047',
    coreFrom: '#881337',
    coreTo: '#2E0511',
    ribbonFrom: '#FFE4E6',
    ribbonTo: '#E11D48',
    ribbonText: '#29030E',
    glow: 'rgba(251, 113, 133, 0.6)',
  },
  7: {
    accentHex: '#22D3EE',
    wingHex: '#A78BFA',
    coreFrom: '#164E63',
    coreTo: '#1E1B4B',
    ribbonFrom: '#CFFAFE',
    ribbonTo: '#7C3AED',
    ribbonText: '#0F0724',
    glow: 'rgba(34, 211, 238, 0.62)',
  },
  8: {
    accentHex: '#F472B6',
    wingHex: '#FDE047',
    coreFrom: '#831843',
    coreTo: '#2E1065',
    ribbonFrom: '#FCE7F3',
    ribbonTo: '#DB2777',
    ribbonText: '#290418',
    glow: 'rgba(244, 114, 182, 0.64)',
  },
  9: {
    accentHex: '#EF4444',
    wingHex: '#FACC15',
    coreFrom: '#7F1D1D',
    coreTo: '#451A03',
    ribbonFrom: '#FEF08A',
    ribbonTo: '#DC2626',
    ribbonText: '#220404',
    glow: 'rgba(239, 68, 68, 0.66)',
  },
  10: {
    accentHex: '#FDE047',
    wingHex: '#38BDF8',
    coreFrom: '#312E81',
    coreTo: '#701A75',
    ribbonFrom: '#FFFBEB',
    ribbonTo: '#EC4899',
    ribbonText: '#1D0622',
    glow: 'rgba(236, 72, 153, 0.72)',
  },
};

export function CatalogMedalBadgeSvg({
  medal,
  level = 1,
  unlocked = true,
  size = 84,
}: {
  medal: MedalDefinition;
  level?: number;
  unlocked?: boolean;
  size?: number;
}) {
  const reactUid = useId().replace(/:/g, '');
  const uid = `cm_${reactUid}`;
  const clampedLevel = Math.min(10, Math.max(1, Math.round(level || 1)));
  const p = unlocked
    ? MEDAL_LEVEL_PALETTES[clampedLevel] || medal.palette
    : medal.palette;
  const isRainbowLevel = unlocked && clampedLevel >= 7;
  const isGoldPrismLevel = unlocked && clampedLevel >= 3 && clampedLevel <= 6;
  const shineClass = isRainbowLevel
    ? 'svip-medal-rainbow'
    : isGoldPrismLevel
      ? 'svip-medal-gold-prism'
      : '';
  const displayName = medal.name.slice(0, 14);
  const nameFont = displayName.length >= 12 ? 7.6 : displayName.length >= 9 ? 8.4 : 9.4;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={`shrink-0 select-none ${
        unlocked ? shineClass : 'grayscale brightness-75 opacity-80'
      }`}
      style={
        unlocked && !shineClass
          ? { filter: `drop-shadow(0 6px 14px ${p.glow})` }
          : undefined
      }
      aria-hidden="true"
    >
      <defs>
        {isRainbowLevel ? (
          <linearGradient id={`${uid}_gold`} x1="10" y1="8" x2="90" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="22%" stopColor="#FB7185" />
            <stop offset="45%" stopColor="#C084FC" />
            <stop offset="68%" stopColor="#22D3EE" />
            <stop offset="85%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#FDE047" />
          </linearGradient>
        ) : isGoldPrismLevel ? (
          <linearGradient id={`${uid}_gold`} x1="12" y1="8" x2="88" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF7BE" />
            <stop offset="30%" stopColor="#FACC15" />
            <stop offset="56%" stopColor={p.accentHex} />
            <stop offset="80%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
        ) : (
          <linearGradient id={`${uid}_gold`} x1="12" y1="8" x2="88" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF7BE" />
            <stop offset="40%" stopColor={p.wingHex} />
            <stop offset="78%" stopColor="#B45309" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
        )}
        <radialGradient id={`${uid}_core`} cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor={p.coreFrom} />
          <stop offset="100%" stopColor={p.coreTo} />
        </radialGradient>
        <linearGradient id={`${uid}_rib`} x1="16" y1="68" x2="84" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.ribbonTo} />
          <stop offset="50%" stopColor={p.ribbonFrom} />
          <stop offset="100%" stopColor={p.ribbonTo} />
        </linearGradient>
      </defs>

      {/* Left & Right Sculpted Golden Wings */}
      <path
        d="M27 56C14 54 7 44 5 32C12 34 17 37 21 41C14 33 12 24 14 17C19 22 24 28 28 35Z"
        fill={`url(#${uid}_gold)`}
        stroke="#78350F"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M73 56C86 54 93 44 95 32C88 34 83 37 79 41C86 33 88 24 86 17C81 22 76 28 72 35Z"
        fill={`url(#${uid}_gold)`}
        stroke="#78350F"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Top Royal Crown / Level Crest */}
      <path
        d="M34 24L38 12L44 18L50 9L56 18L62 12L66 24Z"
        fill={`url(#${uid}_gold)`}
        stroke="#78350F"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Top Ribbon Banner (e.g. "Dosti 1st" or Category Crown) */}
      {medal.ribbonTop && (
        <g>
          <rect x="33" y="13" width="34" height="11" rx="5.5" fill="#991B1B" stroke="#FEF08A" strokeWidth="1.1" />
          <text x="50" y="21" textAnchor="middle" fill="#FEF08A" fontSize="6.8" fontWeight="900" fontFamily="sans-serif">
            {medal.ribbonTop}
          </text>
        </g>
      )}

      {/* Main Circular Shield Medallion */}
      <circle cx="50" cy="48" r="27" fill="#0B0714" stroke={`url(#${uid}_gold)`} strokeWidth="3.6" />
      <circle cx="50" cy="48" r="23" fill={`url(#${uid}_core)`} stroke={p.accentHex} strokeWidth="1.4" strokeOpacity="0.92" />

      {/* Center Emblem */}
      {renderCatalogEmblemArtwork(medal.emblemKind, uid, p.accentHex)}

      {/* Prominent Level Number Badge */}
      {unlocked && level > 0 && (
        <g>
          <circle cx="50" cy="24" r="9.5" fill="#0F091A" stroke={p.accentHex} strokeWidth="1.8" />
          <text
            x="50"
            y="27.8"
            textAnchor="middle"
            fill="#FEF9C3"
            fontSize="11"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            {level}
          </text>
        </g>
      )}

      {/* Curved Bottom Ribbon with Medal Name */}
      <path
        d="M14 67Q50 79 86 67L81 80Q50 91 19 80Z"
        fill={`url(#${uid}_rib)`}
        stroke="#451A03"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <text
        x="50"
        y="78.5"
        textAnchor="middle"
        fill={p.ribbonText}
        fontSize={nameFont}
        fontWeight="900"
        fontFamily="sans-serif"
      >
        {displayName}
      </text>
    </svg>
  );
}

export function medalEffectClass(effect?: FrameEffectType): string {
  switch (effect) {
    case 'spin_halo':
      return 'svip-medal-gold-prism';
    case 'pulse_glow':
      return 'dosti-frame-pulse';
    case 'rainbow_shimmer':
      return 'dosti-frame-rainbow';
    case 'sparkle_orbit':
      return 'dosti-frame-sparkle';
    case 'float_breath':
      return 'dosti-frame-float';
    default:
      return '';
  }
}

export function ProfileMedalBadgeSvg({
  medal,
  size = 56,
}: {
  medal: ProfileMedalDisplay;
  size?: number;
}) {
  const reactUid = useId().replace(/:/g, '');
  const uid = `m_${reactUid}`;
  const baseSt = MEDAL_THEME_STYLES[medal.theme] || MEDAL_THEME_STYLES.official;
  const st =
    medal.accentHex || medal.secondaryHex
      ? {
          ...baseSt,
          metalLight: '#FFFBEB',
          metalMid: medal.accentHex || baseSt.metalMid,
          metalDeep: medal.secondaryHex || baseSt.metalDeep,
          ribbonTop: medal.accentHex || baseSt.ribbonTop,
          ribbonBottom: medal.secondaryHex || baseSt.ribbonBottom,
          gemFrom: medal.accentHex || baseSt.gemFrom,
          gemTo: medal.secondaryHex || baseSt.gemTo,
        }
      : baseSt;
  const scaledSize = Math.round(size * Math.max(0.55, Math.min(1.85, medal.sizeScale || 1)));
  const animCls = medalEffectClass(medal.effect);

  const isSafeImg =
    typeof medal.imageUrl === 'string' &&
    (medal.imageUrl.startsWith('https://') ||
      medal.imageUrl.startsWith('http://') ||
      medal.imageUrl.startsWith('/') ||
      medal.imageUrl.startsWith('data:image/'));

  if (isSafeImg && medal.imageUrl) {
    return (
      <div
        className={`relative shrink-0 select-none inline-flex items-center justify-center ${animCls}`}
        style={{
          width: scaledSize,
          height: scaledSize,
          filter: `drop-shadow(0 4px 10px ${st.glow})`,
        }}
        title={medal.subtitle || medal.label}
      >
        <img
          src={medal.imageUrl}
          alt={medal.label}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain pointer-events-none"
        />
      </div>
    );
  }

  if (medal.customDesign === 'cp_heart') {
    const word = (medal.badgeWordmark || medal.label || 'Lv.1').slice(0, 8);
    return (
      <svg
        width={scaledSize}
        height={scaledSize}
        viewBox="0 0 100 100"
        fill="none"
        className={`shrink-0 select-none ${animCls}`}
        style={{ filter: `drop-shadow(0 4px 12px ${st.glow})` }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}_cp_metal`} x1="15" y1="10" x2="85" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF5F7" />
            <stop offset="45%" stopColor={st.metalMid} />
            <stop offset="100%" stopColor={st.metalDeep} />
          </linearGradient>
          <radialGradient id={`${uid}_cp_core`} cx="50%" cy="38%" r="60%">
            <stop offset="0%" stopColor="#F43F5E" />
            <stop offset="100%" stopColor="#881337" />
          </radialGradient>
        </defs>
        {/* Angel Wings Behind Heart */}
        <path d="M24 62C10 56 5 42 7 28C14 31 19 36 22 42C16 32 16 22 19 16C24 22 28 31 30 40Z" fill={`url(#${uid}_cp_metal)`} stroke="#4C0519" strokeWidth="1.2" />
        <path d="M76 62C90 56 95 42 93 28C86 31 81 36 78 42C84 32 84 22 81 16C76 22 72 31 70 40Z" fill={`url(#${uid}_cp_metal)`} stroke="#4C0519" strokeWidth="1.2" />
        {/* Top Crown */}
        <path d="M37 22L40 11L45 17L50 8L55 17L60 11L63 22Z" fill={`url(#${uid}_cp_metal)`} stroke="#4C0519" strokeWidth="1.1" />
        {/* Sculpted Heart */}
        <path
          d="M50 86C28 71 17 56 17 42C17 30 26 22 36 22C42 22 47 25.5 50 30.5C53 25.5 58 22 64 22C74 22 83 30 83 42C83 56 72 71 50 86Z"
          fill={`url(#${uid}_cp_core)`}
          stroke={`url(#${uid}_cp_metal)`}
          strokeWidth="3.6"
        />
        <text
          x="50"
          y="55"
          textAnchor="middle"
          fill="#FFFBEB"
          stroke="#4C0519"
          strokeWidth="0.8"
          fontSize={word.length >= 6 ? 11.5 : 15}
          fontWeight="900"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        >
          {word}
        </text>
      </svg>
    );
  }

  const isOfficialShield = medal.variant === 'official_shield';

  if (medal.variant === 'catalog_crest' && medal.catalogMedalId) {
    const def = getMedalDefinitionById(medal.catalogMedalId);
    if (def) {
      return (
        <CatalogMedalBadgeSvg
          medal={def}
          level={medal.catalogLevel || 1}
          unlocked
          size={scaledSize}
        />
      );
    }
  }

  // Symmetrical laurel leaves for both crest styles
  const shieldLeaves = [
    { x: 18, y: 27, rot: -35, s: 0.65 },
    { x: 13, y: 36, rot: -58, s: 0.78 },
    { x: 11, y: 46, rot: -82, s: 0.86 },
    { x: 13, y: 56, rot: -106, s: 0.86 },
    { x: 19, y: 65, rot: -132, s: 0.78 },
  ];

  // Style A: Baroque Heraldic Shield + Top Crown Medallion + Sculpted Gold Laurel + Curved Ribbon
  // (Exact visual DNA of the Official Medal in reference screenshot, tailored for all Admin Private Roles!)
  if (isOfficialShield) {
    const ribbonText = medal.label.trim().toUpperCase().slice(0, 10) || 'OFFICIAL';
    const ribbonFontSize = ribbonText.length >= 9 ? 7.6 : ribbonText.length >= 7 ? 8.6 : 9.4;

    return (
      <svg
        width={scaledSize}
        height={scaledSize}
        viewBox="0 0 90 92"
        fill="none"
        className={`shrink-0 select-none ${animCls}`}
        style={{ filter: `drop-shadow(0 4px 10px ${st.glow})` }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}_gold`} x1="12" y1="8" x2="78" y2="84" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={st.metalLight} />
            <stop offset="40%" stopColor={st.metalMid} />
            <stop offset="72%" stopColor={st.metalDeep} />
            <stop offset="100%" stopColor={st.metalLight} />
          </linearGradient>
          <linearGradient id={`${uid}_shield`} x1="20" y1="14" x2="70" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={st.shieldFrom} />
            <stop offset="100%" stopColor={st.shieldTo} />
          </linearGradient>
          <linearGradient id={`${uid}_rib`} x1="14" y1="62" x2="76" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={st.metalDeep} />
            <stop offset="22%" stopColor={st.ribbonTop} />
            <stop offset="50%" stopColor="#FFF7C2" />
            <stop offset="78%" stopColor={st.ribbonBottom} />
            <stop offset="100%" stopColor={st.metalDeep} />
          </linearGradient>
          <path id={`${uid}_arc`} d="M 16,69 Q 45,83 74,69" />
        </defs>

        {/* Left & Right Sculpted Golden Laurel Wreaths Flanking the Shield */}
        <path d="M 24 72 C 11 63 8 44 15 28 C 17 23 21 20 25 18" stroke={st.metalDeep} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M 24 72 C 11 63 8 44 15 28 C 17 23 21 20 25 18" stroke={st.metalLight} strokeWidth="0.9" strokeLinecap="round" />
        {shieldLeaves.map((lf, i) => (
          <g key={`sl-${i}`} transform={`translate(${lf.x}, ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
            <path d="M 0,0 C -4,-4 -5,-10 0,-14 C 5,-10 4,-4 0,0 Z" fill={`url(#${uid}_gold)`} stroke="#291703" strokeWidth="0.8" />
          </g>
        ))}

        <g transform="translate(90, 0) scale(-1, 1)">
          <path d="M 24 72 C 11 63 8 44 15 28 C 17 23 21 20 25 18" stroke={st.metalDeep} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M 24 72 C 11 63 8 44 15 28 C 17 23 21 20 25 18" stroke={st.metalLight} strokeWidth="0.9" strokeLinecap="round" />
          {shieldLeaves.map((lf, i) => (
            <g key={`sr-${i}`} transform={`translate(${lf.x}, ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
              <path d="M 0,0 C -4,-4 -5,-10 0,-14 C 5,-10 4,-4 0,0 Z" fill={`url(#${uid}_gold)`} stroke="#291703" strokeWidth="0.8" />
            </g>
          ))}
        </g>

        {/* Baroque Scalloped Royal Heraldic Shield */}
        <path
          d="M 45 14 L 58 21 C 63 23 68 23 71 21 L 70 34 C 73 39 73 46 69 52 C 66 64 56 74 45 84 C 34 74 24 64 21 52 C 17 46 17 39 20 34 L 19 21 C 22 23 27 23 32 21 Z"
          fill={`url(#${uid}_shield)`}
          stroke={`url(#${uid}_gold)`}
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        {/* Inner Shield Highlight Trim */}
        <path
          d="M 45 19 L 56 25 C 60 27 64 27 66 26 L 65.5 36 C 68 40 68 45 64.5 50 C 62 60 54 68.5 45 77.5 C 36 68.5 28 60 25.5 50 C 22 45 22 40 24.5 36 L 24 26 C 26 27 30 27 34 25 Z"
          fill="rgba(255,255,255,0.03)"
          stroke={st.metalLight}
          strokeWidth="0.9"
          strokeOpacity="0.6"
        />

        {/* Top Circular Obsidian & 24K Gold Crown Medallion */}
        <circle cx="45" cy="15.5" r="9.5" fill="#0B0910" stroke={`url(#${uid}_gold)`} strokeWidth="2.4" />
        <path
          d="M 39.2 18.2 L 40.4 12.6 L 42.8 15.2 L 45 11 L 47.2 15.2 L 49.6 12.6 L 50.8 18.2 Z"
          fill={`url(#${uid}_gold)`}
          stroke="#FFFBEB"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
        <rect x="39.8" y="18.6" width="10.4" height="1.8" rx="0.8" fill={st.metalMid} />

        {/* Centerpiece Heraldic Monogram or Role Emblem */}
        {renderMedalCenterIcon(medal.iconKind, `${uid}_gold`, medal.badgeWordmark)}

        {/* Sweeping Curved Metallic Gold Ribbon Banner Across Lower Shield */}
        <path
          d="M 11 60 Q 45 75 79 60 L 74 73.5 Q 45 87 16 73.5 Z"
          fill="#0F0903"
          fillOpacity="0.8"
          transform="translate(0, 1.3)"
        />
        <path
          d="M 11 59 Q 45 74 79 59 L 74 72.5 Q 45 86 16 72.5 Z"
          fill={`url(#${uid}_rib)`}
          stroke="#2A1703"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path d="M 14 61.5 Q 45 75.5 76 61.5" stroke="#FFFBEB" strokeWidth="0.8" strokeOpacity="0.8" fill="none" />

        {/* Curved Engraved Role Label */}
        <text
          fill={st.ribbonText}
          fontSize={ribbonFontSize}
          fontWeight="900"
          letterSpacing="0.85"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        >
          <textPath href={`#${uid}_arc`} startOffset="50%" textAnchor="middle">
            {ribbonText}
          </textPath>
        </text>
      </svg>
    );
  }

  // Style B: Crowned Sculpted Laurel Wreath Circular Medallion with Bottom Faceted Gemstone
  // (Matching the 2nd & 3rd luxury medals in the screenshot!)
  const ringLeaves = [
    { x: 20, y: 29, rot: -42, s: 0.68 },
    { x: 14, y: 39, rot: -68, s: 0.8 },
    { x: 13, y: 50, rot: -95, s: 0.86 },
    { x: 17, y: 61, rot: -120, s: 0.82 },
    { x: 26, y: 70, rot: -146, s: 0.74 },
  ];

  return (
    <svg
      width={scaledSize}
      height={scaledSize}
      viewBox="0 0 90 92"
      fill="none"
      className={`shrink-0 select-none ${animCls}`}
      style={{ filter: `drop-shadow(0 4px 10px ${st.glow})` }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}_gold`} x1="12" y1="10" x2="78" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={st.metalLight} />
          <stop offset="42%" stopColor={st.metalMid} />
          <stop offset="76%" stopColor={st.metalDeep} />
          <stop offset="100%" stopColor={st.metalLight} />
        </linearGradient>
        <radialGradient id={`${uid}_core`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor={st.shieldFrom} />
          <stop offset="100%" stopColor={st.shieldTo} />
        </radialGradient>
        <linearGradient id={`${uid}_gem`} x1="36" y1="68" x2="54" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="35%" stopColor={st.gemFrom} />
          <stop offset="100%" stopColor={st.gemTo} />
        </linearGradient>
      </defs>

      {/* Top Sculpted Royal Crown */}
      <path
        d="M 31 20 L 34 10 L 40 15.5 L 45 7.5 L 50 15.5 L 56 10 L 59 20 Z"
        fill={`url(#${uid}_gold)`}
        stroke="#451A03"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="45" cy="7.5" r="2.2" fill={st.gemFrom} stroke="#FFFBEB" strokeWidth="0.8" />
      <circle cx="34" cy="10" r="1.6" fill="#FFFBEB" />
      <circle cx="56" cy="10" r="1.6" fill="#FFFBEB" />

      {/* Left & Right Sculpted Laurel Wreaths Hugging the Circular Medallion */}
      {ringLeaves.map((lf, i) => (
        <g key={`cl-${i}`} transform={`translate(${lf.x}, ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
          <path d="M 0,0 C -4.5,-4.5 -5.5,-11 0,-15 C 5.5,-11 4.5,-4.5 0,0 Z" fill={`url(#${uid}_gold)`} stroke="#3B1D06" strokeWidth="0.8" />
        </g>
      ))}
      <g transform="translate(90, 0) scale(-1, 1)">
        {ringLeaves.map((lf, i) => (
          <g key={`cr-${i}`} transform={`translate(${lf.x}, ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
            <path d="M 0,0 C -4.5,-4.5 -5.5,-11 0,-15 C 5.5,-11 4.5,-4.5 0,0 Z" fill={`url(#${uid}_gold)`} stroke="#3B1D06" strokeWidth="0.8" />
          </g>
        ))}
      </g>

      {/* Double-Bevel Metallic Circular Medallion */}
      <circle cx="45" cy="46" r="28" fill="#0B0812" stroke={`url(#${uid}_gold)`} strokeWidth="4.2" />
      <circle cx="45" cy="46" r="23.5" fill={`url(#${uid}_core)`} stroke={st.metalLight} strokeWidth="1.2" strokeOpacity="0.75" />
      <circle cx="45" cy="46" r="20.5" fill="none" stroke={st.metalMid} strokeWidth="0.8" strokeDasharray="3 3" strokeOpacity="0.6" />

      {/* Center Emblem */}
      {renderMedalCenterIcon(medal.iconKind, `${uid}_gold`)}

      {/* Bottom Faceted Multi-Cut Gemstone Anchored in Gold Setting */}
      <path
        d="M 35 72 L 45 67 L 55 72 L 51 82 L 45 86 L 39 82 Z"
        fill={`url(#${uid}_gold)`}
        stroke="#3B1D06"
        strokeWidth="1"
      />
      <polygon
        points="45,69.5 52.5,73.5 49.5,81 45,84 40.5,81 37.5,73.5"
        fill={`url(#${uid}_gem)`}
        stroke="#FFFBEB"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <polygon points="45,71.5 49,74.5 45,79.5 41,74.5" fill="#FFFFFF" fillOpacity="0.45" />
    </svg>
  );
}

export function FamilyCrestEmblem({
  level = 1,
  size = 56,
}: {
  level?: number;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fam_gold" x1="12" y1="8" x2="68" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
        <linearGradient id="fam_core" x1="20" y1="14" x2="60" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#451A03" />
          <stop offset="55%" stopColor="#7C2D12" />
          <stop offset="100%" stopColor="#1C0A00" />
        </linearGradient>
      </defs>
      {/* Ornate Golden Shield */}
      <path
        d="M40 7L66 17V41C66 57 52 67 40 73C28 67 14 57 14 41V17L40 7Z"
        fill="url(#fam_core)"
        stroke="url(#fam_gold)"
        strokeWidth="3.2"
      />
      {/* Side Wing Accents */}
      <path
        d="M14 26L6 22L10 34L14 35M66 26L74 22L70 34L66 35"
        fill="url(#fam_gold)"
        opacity="0.9"
      />
      {/* Top Crown */}
      <path
        d="M30 28L34 19L40 24L46 19L50 28H30Z"
        fill="url(#fam_gold)"
      />
      {/* Crossed Swords / Emblem */}
      <path
        d="M28 46L52 32M52 46L28 32"
        stroke="#FDE68A"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.7"
      />
      <circle cx="40" cy="40" r="10" fill="#B45309" stroke="#FEF08A" strokeWidth="2" />
      <text
        x="40"
        y="44"
        textAnchor="middle"
        fill="#FEF9C3"
        fontSize="11"
        fontWeight="900"
        fontFamily="sans-serif"
      >
        {Math.max(1, level)}
      </text>
      {/* Ribbon */}
      <rect x="22" y="55" width="36" height="11" rx="5.5" fill="#991B1B" stroke="#FDE047" strokeWidth="1.4" />
      <text
        x="40"
        y="63"
        textAnchor="middle"
        fill="#FEF08A"
        fontSize="7.5"
        fontWeight="900"
        fontFamily="sans-serif"
      >
        FAMILY
      </text>
    </svg>
  );
}

export function GiftWallArtwork({
  iconKey,
  giftName,
  size = 54,
}: {
  iconKey?: string;
  giftName: string;
  size?: number;
}) {
  const low = `${iconKey || ''} ${giftName}`.toLowerCase();

  if (low.includes('coin') || low.includes('lucky')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="24" fill="#F59E0B" stroke="#FEF08A" strokeWidth="3.5" />
        <circle cx="32" cy="32" r="18" fill="#FACC15" />
        <path
          d="M32 20C35 20 37 22.5 36 26C39.5 25 42 27 42 30C42 33 39.5 35 36 34C37 37.5 35 40 32 40C29 40 27 37.5 28 34C24.5 35 22 33 22 30C22 27 24.5 25 28 26C27 22.5 29 20 32 20Z"
          fill="#16A34A"
        />
        <path d="M32 34L35 44" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (low.includes('rose') || low.includes('bouquet') || low.includes('flower')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 34V56" stroke="#16A34A" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M32 46C24 44 21 39 24 37C27 36 30 39 32 43Z" fill="#22C55E" />
        <path d="M32 43C40 41 43 36 40 34C37 33 34 36 32 40Z" fill="#22C55E" />
        <circle cx="32" cy="24" r="14" fill="#E11D48" />
        <circle cx="28" cy="21" r="8" fill="#FB7185" />
        <circle cx="36" cy="22" r="7" fill="#F43F5E" />
        <circle cx="32" cy="23" r="4.5" fill="#9F1239" />
      </svg>
    );
  }

  if (low.includes('crown') || low.includes('king') || low.includes('royal')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M10 46L15 20L26 32L32 14L38 32L49 20L54 46H10Z"
          fill="#FACC15"
          stroke="#FEF08A"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="12" y="46" width="40" height="7" rx="3.5" fill="#D97706" />
        <circle cx="32" cy="14" r="3.5" fill="#EF4444" />
        <circle cx="15" cy="20" r="3" fill="#38BDF8" />
        <circle cx="49" cy="20" r="3" fill="#38BDF8" />
      </svg>
    );
  }

  if (low.includes('diamond') || low.includes('ring') || low.includes('crystal')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M18 18H46L56 30L32 54L8 30L18 18Z"
          fill="#38BDF8"
          stroke="#E0F2FE"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M8 30H56M18 18L24 30L32 54L40 30L46 18" stroke="#BAE6FD" strokeWidth="2" />
      </svg>
    );
  }

  if (low.includes('car') || low.includes('yacht') || low.includes('cruise')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M10 38L17 24H45L54 36L56 42H8L10 38Z"
          fill="#F59E0B"
          stroke="#FEF08A"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M20 26H42L47 34H15L20 26Z" fill="#0F172A" />
        <circle cx="19" cy="44" r="6" fill="#1E293B" stroke="#E2E8F0" strokeWidth="2.2" />
        <circle cx="46" cy="44" r="6" fill="#1E293B" stroke="#E2E8F0" strokeWidth="2.2" />
      </svg>
    );
  }

  if (low.includes('phoenix') || low.includes('dragon') || low.includes('firework')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M32 10C40 18 52 24 50 38C48 48 40 54 32 54C24 54 14 48 14 36C14 26 22 20 26 16C28 20 30 22 32 10Z"
          fill="#F97316"
          stroke="#FEF08A"
          strokeWidth="2.2"
        />
        <path
          d="M32 24C36 29 41 33 40 41C39 46 35 49 32 49C28 49 24 46 24 40C24 34 28 31 32 24Z"
          fill="#FDE047"
        />
      </svg>
    );
  }

  if (low.includes('castle') || low.includes('palace')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="14" y="28" width="36" height="26" rx="2" fill="#A855F7" stroke="#F5D0FE" strokeWidth="2" />
        <path d="M12 28L18 14L24 28H12Z" fill="#F472B6" />
        <path d="M26 24L32 8L38 24H26Z" fill="#FACC15" />
        <path d="M40 28L46 14L52 28H40Z" fill="#F472B6" />
        <path d="M27 54V42C27 39 29.5 37 32 37C34.5 37 37 39 37 42V54H27Z" fill="#3B0764" />
      </svg>
    );
  }

  if (low.includes('mic') || low.includes('song')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="23" y="10" width="18" height="28" rx="9" fill="#EC4899" stroke="#FDE68A" strokeWidth="2.4" />
        <path d="M16 32C16 41 23 47 32 47C41 47 48 41 48 32M32 47V55M23 55H41" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  if (low.includes('kiss') || low.includes('love') || low.includes('heart')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M32 52C18 42.5 11 34 11 25C11 18 16.5 13 23 13C27 13 30 15.2 32 18.5C34 15.2 37 13 41 13C47.5 13 53 18 53 25C53 34 46 42.5 32 52Z"
          fill="#F43F5E"
          stroke="#FECDD3"
          strokeWidth="2.5"
        />
      </svg>
    );
  }

  // Luxury Gift Box Fallback
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="13" y="26" width="38" height="28" rx="5" fill="#EC4899" stroke="#FDE68A" strokeWidth="2.2" />
      <rect x="10" y="20" width="44" height="9" rx="3" fill="#F43F5E" stroke="#FDE68A" strokeWidth="2" />
      <rect x="28" y="20" width="8" height="34" fill="#FACC15" />
      <path d="M32 20C25 12 18 14 21 20M32 20C39 12 46 14 43 20" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
