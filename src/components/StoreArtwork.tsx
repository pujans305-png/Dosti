import React, { useId } from 'react';
import type { StoreThemeItem } from '../lib/storeCatalog';

export function GoldStarRating({ stars = 2 }: { stars?: 1 | 2 | 3 }) {
  return (
    <div className="inline-flex items-center justify-center gap-0.5" aria-label={`${stars} star rating`}>
      {Array.from({ length: stars }).map((_, idx) => (
        <svg key={idx} viewBox="0 0 20 20" className="w-3.5 h-3.5 drop-shadow-[0_1px_3px_rgba(250,204,21,0.5)]">
          <defs>
            <linearGradient id={`st-${idx}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          <path
            d="M10 1.8 L12.5 6.9 L18.1 7.7 L14 11.7 L15 17.3 L10 14.6 L5 17.3 L6 11.7 L1.9 7.7 L7.5 6.9 Z"
            fill={`url(#st-${idx})`}
          />
        </svg>
      ))}
    </div>
  );
}

export function CoinDotIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`${className} shrink-0`} aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#F59E0B" />
      <circle cx="10" cy="10" r="7" fill="#FDE047" />
      <circle cx="10" cy="10" r="5" fill="#F59E0B" opacity="0.55" />
      <path d="M10 5.5 L11.5 8.5 L14.5 9 L12.2 11.2 L12.8 14.3 L10 12.8 L7.2 14.3 L7.8 11.2 L5.5 9 L8.5 8.5 Z" fill="#FFFBEB" />
    </svg>
  );
}

interface PrivateCrestTheme {
  goldLight: string;
  goldMid: string;
  goldDeep: string;
  ribbonText: string;
  ribbonBgTop: string;
  ribbonBgBottom: string;
  medallionBg: string;
  gemColor: string;
  gemHighlight: string;
  leafAccent: string;
  topEmblem: 'crown' | 'shield' | 'globe' | 'diamond' | 'winged_crown' | 'supreme_crown';
  defaultRibbon: string;
}

function resolvePrivateCrestTheme(
  frameId: string,
  roleLabel?: string,
  accentHex?: string,
  secondaryHex?: string
): PrivateCrestTheme {
  const lowId = frameId.toLowerCase();
  const lowRole = (roleLabel || '').toLowerCase();

  // 1. OFFICIAL — Iconic 24K Imperial Gold, Obsidian Black & Sculpted Golden Laurel (Screenshot Match)
  if (lowId === 'private_official' || (lowRole === 'official' && !lowId.includes('agency'))) {
    return {
      goldLight: '#FFF6B7',
      goldMid: '#F5C443',
      goldDeep: '#9A630A',
      ribbonText: '#140C02',
      ribbonBgTop: '#FFF2A6',
      ribbonBgBottom: '#D6941E',
      medallionBg: '#0D0B12',
      gemColor: '#FDE047',
      gemHighlight: '#FFFBEB',
      leafAccent: '#FDE047',
      topEmblem: 'crown',
      defaultRibbon: 'OFFICIAL',
    };
  }

  // 2. ROOM SUPPORT — Emerald Guardian & 24K Gold Laurel Crest
  if (lowId === 'private_room_support' || lowRole.includes('support')) {
    return {
      goldLight: '#FEF3C7',
      goldMid: '#EAB308',
      goldDeep: '#854D0E',
      ribbonText: '#052017',
      ribbonBgTop: '#6EE7B7',
      ribbonBgBottom: '#10B981',
      medallionBg: '#041F17',
      gemColor: '#10B981',
      gemHighlight: '#A7F3D0',
      leafAccent: '#34D399',
      topEmblem: 'shield',
      defaultRibbon: 'SUPPORT',
    };
  }

  // 3. COUNTRY MANAGER — Royal Crimson Ruby & Sovereign Gold Laurel Crest
  if (lowId === 'private_country_manager' || lowRole.includes('country')) {
    return {
      goldLight: '#FFF4B8',
      goldMid: '#F59E0B',
      goldDeep: '#9A3412',
      ribbonText: '#23060B',
      ribbonBgTop: '#FDE68A',
      ribbonBgBottom: '#EA580C',
      medallionBg: '#23070D',
      gemColor: '#E11D48',
      gemHighlight: '#FDA4AF',
      leafAccent: '#FB7185',
      topEmblem: 'globe',
      defaultRibbon: 'COUNTRY MGR',
    };
  }

  // 4. BD MANAGER — Imperial Amethyst & Champagne Gold Executive Crest
  if (lowId === 'private_bd_manager' || lowRole.includes('bd')) {
    return {
      goldLight: '#FEF9C3',
      goldMid: '#EAB308',
      goldDeep: '#78350F',
      ribbonText: '#1D0936',
      ribbonBgTop: '#E9D5FF',
      ribbonBgBottom: '#A855F7',
      medallionBg: '#17082B',
      gemColor: '#C084FC',
      gemHighlight: '#F5D0FE',
      leafAccent: '#D8B4FE',
      topEmblem: 'diamond',
      defaultRibbon: 'BD MANAGER',
    };
  }

  // 5. AGENCY HEAD — Rose-Gold & Pink Diamond Prestige Crest
  if (lowId === 'private_agency_head' || lowRole.includes('agency')) {
    return {
      goldLight: '#FFE4E6',
      goldMid: '#F472B6',
      goldDeep: '#9D174D',
      ribbonText: '#240715',
      ribbonBgTop: '#FDE68A',
      ribbonBgBottom: '#EC4899',
      medallionBg: '#210718',
      gemColor: '#F43F5E',
      gemHighlight: '#FECDD3',
      leafAccent: '#F9A8D4',
      topEmblem: 'winged_crown',
      defaultRibbon: 'AGENCY HEAD',
    };
  }

  // 6. SUPER ADMIN / FOUNDER — Black-Diamond, Crimson & Sun-Gold Supreme Crest
  if (lowId === 'private_super_admin' || lowRole.includes('admin') || lowRole.includes('founder')) {
    return {
      goldLight: '#FFFBEB',
      goldMid: '#FACC15',
      goldDeep: '#B91C1C',
      ribbonText: '#1A0404',
      ribbonBgTop: '#FEF08A',
      ribbonBgBottom: '#DC2626',
      medallionBg: '#180507',
      gemColor: '#EF4444',
      gemHighlight: '#FECACA',
      leafAccent: '#FDE047',
      topEmblem: 'supreme_crown',
      defaultRibbon: 'SUPER ADMIN',
    };
  }

  // 7. Custom Admin-Created Private Frames — Dynamic Luxury Metallic Gold + Admin Accent
  return {
    goldLight: '#FFF7C2',
    goldMid: accentHex || '#F5C443',
    goldDeep: secondaryHex || '#9A630A',
    ribbonText: '#130B04',
    ribbonBgTop: '#FFF3B0',
    ribbonBgBottom: accentHex || '#D97706',
    medallionBg: '#0E0A16',
    gemColor: secondaryHex || '#F59E0B',
    gemHighlight: '#FFFBEB',
    leafAccent: accentHex || '#FDE047',
    topEmblem: 'crown',
    defaultRibbon: 'OFFICIAL',
  };
}

function formatCrestRibbonText(roleLabel?: string, fallback = 'OFFICIAL'): string {
  const clean = (roleLabel || '').trim();
  if (!clean) return fallback;
  const upper = clean.toUpperCase();
  if (upper.length <= 12) return upper;
  if (upper === 'COUNTRY MANAGER') return 'COUNTRY MGR';
  if (upper === 'ROOM SUPPORT') return 'SUPPORT';
  return upper.slice(0, 12);
}

/**
 * High-craft Royal Official & Admin Private Avatar Frame SVG.
 * Features double-bevel metallic gold ring, top obsidian-and-gold crown/role medallion,
 * symmetrical sculpted laurel-leaf wreaths hugging both sides, and a curved metallic bottom ribbon.
 */
function RoyalPrivateLaurelFrameSvg({
  uid,
  frameId,
  roleLabel,
  accentHex,
  secondaryHex,
  className,
}: {
  uid: string;
  frameId: string;
  roleLabel?: string;
  accentHex?: string;
  secondaryHex?: string;
  className?: string;
}) {
  const theme = resolvePrivateCrestTheme(frameId, roleLabel, accentHex, secondaryHex);
  const ribbonLabel = formatCrestRibbonText(roleLabel, theme.defaultRibbon);
  const ribbonFontSize = ribbonLabel.length >= 10 ? 10.2 : ribbonLabel.length >= 8 ? 11.4 : 12.6;

  // Symmetrical laurel leaf angles (degrees from top-left sweeping down to bottom-left)
  const leftLeaves = [
    { x: 30, y: 27, rot: -48, s: 0.72 },
    { x: 22, y: 36, rot: -66, s: 0.84 },
    { x: 17, y: 47, rot: -84, s: 0.94 },
    { x: 15, y: 59, rot: -102, s: 1.0 },
    { x: 17, y: 71, rot: -118, s: 1.0 },
    { x: 22, y: 82, rot: -135, s: 0.94 },
    { x: 30, y: 92, rot: -152, s: 0.86 },
  ];

  return (
    <svg viewBox="0 0 140 140" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`rp_gold_${uid}`} x1="16" y1="12" x2="124" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={theme.goldLight} />
          <stop offset="35%" stopColor={theme.goldMid} />
          <stop offset="68%" stopColor={theme.goldDeep} />
          <stop offset="100%" stopColor={theme.goldLight} />
        </linearGradient>
        <linearGradient id={`rp_leaf_${uid}`} x1="0" y1="-10" x2="0" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="42%" stopColor={theme.goldMid} />
          <stop offset="100%" stopColor={theme.goldDeep} />
        </linearGradient>
        <linearGradient id={`rp_rib_${uid}`} x1="20" y1="96" x2="120" y2="126" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={theme.goldDeep} />
          <stop offset="18%" stopColor={theme.ribbonBgTop} />
          <stop offset="50%" stopColor="#FFF7C2" />
          <stop offset="82%" stopColor={theme.ribbonBgBottom} />
          <stop offset="100%" stopColor={theme.goldDeep} />
        </linearGradient>
        <radialGradient id={`rp_med_${uid}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#272136" />
          <stop offset="65%" stopColor={theme.medallionBg} />
          <stop offset="100%" stopColor="#050408" />
        </radialGradient>
        {/* Curved text path along the bottom metallic ribbon */}
        <path id={`rp_arc_${uid}`} d="M 27,108 Q 70,127 113,108" />
      </defs>

      {/* Subtle Dark Obsidian Outer Shadow Ring for High Contrast on Any Background */}
      <circle cx="70" cy="68" r="51" stroke="#09070D" strokeWidth="9.5" strokeOpacity="0.72" />

      {/* Main Sculpted 24K Metallic Double-Bevel Ring */}
      <circle cx="70" cy="68" r="49" stroke={`url(#rp_gold_${uid})`} strokeWidth="5.8" />
      <circle cx="70" cy="68" r="45.2" stroke="#181006" strokeWidth="1.6" strokeOpacity="0.85" />
      <circle cx="70" cy="68" r="43.5" stroke={theme.goldLight} strokeWidth="1.2" strokeOpacity="0.9" />

      {/* Left Sculpted Laurel Leaf Wreath */}
      <path
        d="M 35 101 C 17 88 12 62 20 39 C 24 29 31 23 39 19"
        stroke={theme.goldDeep}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M 35 101 C 17 88 12 62 20 39 C 24 29 31 23 39 19"
        stroke={theme.goldLight}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      {leftLeaves.map((lf, i) => (
        <g key={`ll-${i}`} transform={`translate(${lf.x}, ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
          {/* Outer Leaf Blade */}
          <path
            d="M 0,0 C -5,-5 -6,-13 0,-18 C 6,-13 5,-5 0,0 Z"
            fill={`url(#rp_leaf_${uid})`}
            stroke="#2B1803"
            strokeWidth="0.9"
          />
          {/* Inner Paired Leaf */}
          <path
            d="M 2,2 C 7,-2 11,-8 8,-14 C 3,-11 1,-5 2,2 Z"
            fill={`url(#rp_leaf_${uid})`}
            stroke="#2B1803"
            strokeWidth="0.8"
          />
          <path d="M 0,-2 L 0,-14" stroke="#FFFBEB" strokeWidth="0.7" strokeOpacity="0.8" />
        </g>
      ))}

      {/* Right Sculpted Laurel Leaf Wreath (Mirrored) */}
      <g transform="translate(140, 0) scale(-1, 1)">
        <path
          d="M 35 101 C 17 88 12 62 20 39 C 24 29 31 23 39 19"
          stroke={theme.goldDeep}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M 35 101 C 17 88 12 62 20 39 C 24 29 31 23 39 19"
          stroke={theme.goldLight}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {leftLeaves.map((lf, i) => (
          <g key={`rl-${i}`} transform={`translate(${lf.x}, ${lf.y}) rotate(${lf.rot}) scale(${lf.s})`}>
            <path
              d="M 0,0 C -5,-5 -6,-13 0,-18 C 6,-13 5,-5 0,0 Z"
              fill={`url(#rp_leaf_${uid})`}
              stroke="#2B1803"
              strokeWidth="0.9"
            />
            <path
              d="M 2,2 C 7,-2 11,-8 8,-14 C 3,-11 1,-5 2,2 Z"
              fill={`url(#rp_leaf_${uid})`}
              stroke="#2B1803"
              strokeWidth="0.8"
            />
            <path d="M 0,-2 L 0,-14" stroke="#FFFBEB" strokeWidth="0.7" strokeOpacity="0.8" />
          </g>
        ))}
      </g>

      {/* Role-Specific Accent Jewels Nestled on Wreaths */}
      <circle cx="20" cy="64" r="2.2" fill={theme.gemColor} stroke={theme.gemHighlight} strokeWidth="0.8" />
      <circle cx="120" cy="64" r="2.2" fill={theme.gemColor} stroke={theme.gemHighlight} strokeWidth="0.8" />

      {/* Top-Center Obsidian & 24K Gold Medallion Crest */}
      <g>
        <circle cx="70" cy="19" r="14.2" fill="#09070D" stroke={`url(#rp_gold_${uid})`} strokeWidth="3.2" />
        <circle cx="70" cy="19" r="11.2" fill={`url(#rp_med_${uid})`} stroke={theme.goldLight} strokeWidth="0.9" strokeOpacity="0.75" />

        {/* Custom Top Role Emblem */}
        {theme.topEmblem === 'shield' ? (
          <g>
            <path
              d="M 70 11 L 78 14.5 V 20.5 C 78 24.5 74.2 27.2 70 28.8 C 65.8 27.2 62 24.5 62 20.5 V 14.5 Z"
              fill={`url(#rp_gold_${uid})`}
              stroke="#FFFBEB"
              strokeWidth="0.9"
            />
            <path d="M 66.8 19.8 L 69.2 22.2 L 73.8 16.8" stroke="#052E16" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : theme.topEmblem === 'globe' ? (
          <g>
            <circle cx="70" cy="20" r="6.8" fill="none" stroke={`url(#rp_gold_${uid})`} strokeWidth="1.6" />
            <ellipse cx="70" cy="20" rx="3.3" ry="6.8" fill="none" stroke={theme.goldLight} strokeWidth="1.1" />
            <path d="M 63.4 20 H 76.6 M 64.5 16.6 H 75.5 M 64.5 23.4 H 75.5" stroke={theme.goldLight} strokeWidth="1" />
            <path d="M 65 13 L 67.5 9.5 L 70 11.8 L 72.5 9.5 L 75 13 Z" fill="#FDE047" />
          </g>
        ) : theme.topEmblem === 'diamond' ? (
          <g>
            <polygon
              points="70,10.5 78.5,18.5 70,27.5 61.5,18.5"
              fill={theme.gemColor}
              stroke="#FFFBEB"
              strokeWidth="1.2"
            />
            <polygon points="70,13.5 74.5,18.5 70,23.8 65.5,18.5" fill={theme.gemHighlight} fillOpacity="0.6" />
          </g>
        ) : theme.topEmblem === 'winged_crown' ? (
          <g>
            <path d="M 60 22 L 62.5 14 L 66.5 18 L 70 11.5 L 73.5 18 L 77.5 14 L 80 22 Z" fill={`url(#rp_gold_${uid})`} stroke="#FFFBEB" strokeWidth="0.8" strokeLinejoin="round" />
            <rect x="61.5" y="22.5" width="17" height="2.6" rx="1.2" fill={theme.goldLight} />
            <circle cx="70" cy="11.5" r="1.7" fill={theme.gemColor} />
          </g>
        ) : theme.topEmblem === 'supreme_crown' ? (
          <g>
            <path d="M 59.5 23 L 61.8 13.5 L 66 18 L 70 10.5 L 74 18 L 78.2 13.5 L 80.5 23 Z" fill={`url(#rp_gold_${uid})`} stroke="#FFFBEB" strokeWidth="0.9" strokeLinejoin="round" />
            <rect x="60.5" y="23.2" width="19" height="2.8" rx="1.3" fill={theme.goldMid} />
            <circle cx="70" cy="18.8" r="2.2" fill="#EF4444" stroke="#FEF08A" strokeWidth="0.7" />
            <circle cx="70" cy="10.2" r="1.7" fill="#FFFBEB" />
          </g>
        ) : (
          /* Iconic 5-Tip Royal Crown (Official Match) */
          <g>
            <path
              d="M 60.5 22.8 L 62.2 14.2 L 66.2 18.2 L 70 11.5 L 73.8 18.2 L 77.8 14.2 L 79.5 22.8 Z"
              fill={`url(#rp_gold_${uid})`}
              stroke="#FFFBEB"
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
            <rect x="61.2" y="23.2" width="17.6" height="2.6" rx="1.2" fill={theme.goldMid} stroke="#2B1803" strokeWidth="0.6" />
            <circle cx="70" cy="11.2" r="1.6" fill="#FFFBEB" />
            <circle cx="62.2" cy="13.8" r="1.3" fill="#FDE047" />
            <circle cx="77.8" cy="13.8" r="1.3" fill="#FDE047" />
            <circle cx="70" cy="19.5" r="1.7" fill="#EF4444" stroke="#FEF08A" strokeWidth="0.6" />
          </g>
        )}
      </g>

      {/* Bottom Sculpted Golden Crest Tip Under Ribbon */}
      <path
        d="M 58 119 L 70 132 L 82 119 Z"
        fill={`url(#rp_gold_${uid})`}
        stroke="#1C1003"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon points="70,120 74.5,124.5 70,129 65.5,124.5" fill={theme.gemColor} stroke="#FFFBEB" strokeWidth="0.8" />

      {/* Bottom Curved Sweeping Metallic Ribbon Banner */}
      <path
        d="M 18 96 Q 70 116 122 96 L 116 115 Q 70 134 24 115 Z"
        fill="#120B03"
        fillOpacity="0.85"
        transform="translate(0, 1.5)"
      />
      <path
        d="M 18 95 Q 70 115 122 95 L 116 114 Q 70 133 24 114 Z"
        fill={`url(#rp_rib_${uid})`}
        stroke="#2B1803"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Crisp Inner Highlight Bevel Along Ribbon */}
      <path
        d="M 22 98.5 Q 70 117 118 98.5"
        stroke="#FFFBEB"
        strokeWidth="1"
        strokeOpacity="0.85"
        fill="none"
      />

      {/* Curved Engraved Bold Role Text ("OFFICIAL", "SUPPORT", "COUNTRY MGR", etc.) */}
      <text
        fill={theme.ribbonText}
        fontSize={ribbonFontSize}
        fontWeight="900"
        letterSpacing="1.1"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
      >
        <textPath href={`#rp_arc_${uid}`} startOffset="50%" textAnchor="middle">
          {ribbonLabel}
        </textPath>
      </text>
    </svg>
  );
}

export function OrnateAvatarFrameSvg({
  frameId,
  accentHex = '#FACC15',
  secondaryHex = '#F59E0B',
  roleLabel,
  isPrivate = false,
  className = 'w-full h-full',
}: {
  frameId: string;
  accentHex?: string;
  secondaryHex?: string;
  roleLabel?: string;
  isPrivate?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const g1 = `fg1-${uid}`;
  const g2 = `fg2-${uid}`;

  // All Admin Private & Official Frames render with the signature sculpted laurel-wreath + crown + curved ribbon crest!
  if (isPrivate || frameId.startsWith('private_')) {
    return (
      <RoyalPrivateLaurelFrameSvg
        uid={uid}
        frameId={frameId}
        roleLabel={roleLabel}
        accentHex={accentHex}
        secondaryHex={secondaryHex}
        className={className}
      />
    );
  }

  switch (frameId) {
    case 'diamond_crown':
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id={g2} x1="20" y1="90" x2="105" y2="20" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F9A8D4" />
              <stop offset="50%" stopColor="#C084FC" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          {/* Outer Jeweled Gold Ring */}
          <circle cx="60" cy="60" r="45" stroke={`url(#${g1})`} strokeWidth="6.5" />
          <circle cx="60" cy="60" r="41" stroke={`url(#${g2})`} strokeWidth="2.5" strokeDasharray="8 4" />
          {/* Top Faceted Diamond Crown */}
          <path d="M39 22 L46 9 L60 17 L74 9 L81 22 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="60,5 65,13 60,20 55,13" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.2" />
          {/* Side Sparkling Diamonds */}
          <polygon points="15,60 21,54 27,60 21,66" fill="#F5D0FE" stroke="#FFFBEB" strokeWidth="1.2" />
          <polygon points="93,60 99,54 105,60 99,66" fill="#BAE6FD" stroke="#FFFBEB" strokeWidth="1.2" />
          {/* Bottom Amethyst Blossom Cluster */}
          <circle cx="80" cy="96" r="8" fill="#E879F9" stroke="#FFFBEB" strokeWidth="1.5" />
          <circle cx="71" cy="100" r="6" fill="#FACC15" stroke="#FFFBEB" strokeWidth="1.2" />
          <circle cx="88" cy="89" r="5" fill="#F472B6" stroke="#FFFBEB" strokeWidth="1.2" />
          <polygon points="44,102 48,96 52,102 48,108" fill="#FEF08A" />
        </svg>
      );

    case 'speed_legend':
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="8" y1="8" x2="112" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          {/* Sculpted Turbo Metallic Ring */}
          <circle cx="60" cy="58" r="44" stroke={`url(#${g1})`} strokeWidth="5.5" />
          <circle cx="60" cy="58" r="39" stroke="#FDE047" strokeWidth="1.4" strokeDasharray="12 5" />
          {/* Golden Dragon Head Crest on Left */}
          <path d="M10 56 C10 34 24 20 42 18 L34 28 C25 32 20 42 20 55 L28 60 L14 66 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.4" />
          <circle cx="24" cy="36" r="2.3" fill="#FFFBEB" />
          {/* Speed Flame Swoosh Right */}
          <path d="M104 44 C109 56 107 72 95 85" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
          {/* Mini Gold Supercar at Bottom-Right */}
          <path d="M52 98 L62 88 H84 L96 95 L100 101 Q100 105 94 105 H54 Q48 105 52 98 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.5" />
          <path d="M64 90 H81 L88 95 H64 Z" fill="#1E293B" />
          <circle cx="63" cy="105" r="5" fill="#0F172A" stroke="#FDE047" strokeWidth="2" />
          <circle cx="88" cy="105" r="5" fill="#0F172A" stroke="#FDE047" strokeWidth="2" />
          <path d="M32 100 H46 M36 104 H44" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'sweet_bunny':
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="20" y1="10" x2="100" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
          {/* Plush Floppy Bunny Ears */}
          <path d="M22 36 C8 46 8 76 18 90 C25 94 31 82 28 62 Z" fill={`url(#${g1})`} stroke="#E2E8F0" strokeWidth="2" />
          <path d="M98 36 C112 46 112 76 102 90 C95 94 89 82 92 62 Z" fill={`url(#${g1})`} stroke="#E2E8F0" strokeWidth="2" />
          <path d="M16 56 C14 68 16 79 21 84" stroke="#F9A8D4" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M104 56 C106 68 104 79 99 84" stroke="#F9A8D4" strokeWidth="3.5" strokeLinecap="round" />
          {/* Cozy Plush Hood Ring */}
          <rect x="18" y="20" width="84" height="82" rx="36" stroke={`url(#${g1})`} strokeWidth="10" />
          {/* Cute Bunny Face on Top */}
          <circle cx="48" cy="24" r="3" fill="#0F172A" />
          <circle cx="72" cy="24" r="3" fill="#0F172A" />
          <ellipse cx="41" cy="28" rx="4" ry="2.2" fill="#FDA4AF" opacity="0.8" />
          <ellipse cx="79" cy="28" rx="4" ry="2.2" fill="#FDA4AF" opacity="0.8" />
          <polygon points="60,26 57,23 63,23" fill="#FB7185" />
          {/* Red Rose Held at Bottom */}
          <circle cx="60" cy="96" r="7.5" fill="#E11D48" stroke="#FECDD3" strokeWidth="1.5" />
          <path d="M56 95 Q60 91 64 95 Q60 99 56 95 Z" fill="#FDA4AF" />
          <path d="M46 100 Q53 96 56 101 M74 100 Q67 96 64 101" stroke="#22C55E" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'mystic_moon':
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="15" y1="15" x2="105" y2="105" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#065F46" />
            </linearGradient>
          </defs>
          {/* Golden-Emerald Crescent Arc */}
          <circle cx="60" cy="60" r="44" stroke="#FACC15" strokeWidth="4.5" />
          <path d="M60 12 A48 48 0 1 1 20 88 A39 39 0 1 0 60 12 Z" fill={`url(#${g1})`} stroke="#FEF08A" strokeWidth="1.8" />
          {/* Hanging Golden Stars */}
          <path d="M98 30 L100 35 L105 36 L101 39 L102 44 L98 41 L94 44 L95 39 L91 36 L96 35 Z" fill="#FEF08A" />
          <path d="M88 86 L90 90 L94 91 L91 94 L92 98 L88 96 L84 98 L85 94 L82 91 L86 90 Z" fill="#FEF08A" />
          <circle cx="24" cy="34" r="3" fill="#6EE7B7" />
          <circle cx="96" cy="64" r="2.5" fill="#FEF08A" />
        </svg>
      );

    case 'hidden_treasure':
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="15" y1="15" x2="105" y2="105" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="50%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
          </defs>
          {/* Ornate Temple Arch */}
          <path d="M18 98 V56 C18 28 36 16 60 16 C84 16 102 28 102 56 V98" stroke={`url(#${g1})`} strokeWidth="8" strokeLinecap="round" />
          <path d="M18 98 V56 C18 28 36 16 60 16 C84 16 102 28 102 56 V98" stroke="#FEF08A" strokeWidth="1.8" strokeDasharray="6 4" />
          {/* Top Ruby Medallion */}
          <circle cx="60" cy="16" r="7" fill="#E11D48" stroke="#FEF08A" strokeWidth="2" />
          {/* Overflowing Gold Coins & Gems at Base */}
          <ellipse cx="60" cy="100" rx="44" ry="8" fill="#78350F" stroke="#FACC15" strokeWidth="2" />
          <circle cx="38" cy="97" r="6" fill="#FACC15" stroke="#FEF08A" strokeWidth="1.4" />
          <circle cx="52" cy="95" r="7" fill="#FDE047" stroke="#F59E0B" strokeWidth="1.4" />
          <circle cx="66" cy="96" r="6.5" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.4" />
          <circle cx="80" cy="97" r="5.5" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.4" />
        </svg>
      );

    case 'phoenix_flame':
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#7C3AED" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="44" stroke={`url(#${g1})`} strokeWidth="5.5" />
          {/* Left Blazing Phoenix Wing */}
          <path d="M22 86 C6 68 8 36 28 18 C22 34 22 48 28 62 C18 60 14 74 22 86 Z" fill="#FACC15" stroke="#FFFBEB" strokeWidth="1.3" />
          {/* Right Violet-Gold Wing */}
          <path d="M98 34 C114 52 112 84 92 102 C98 86 98 72 92 58 C102 60 106 46 98 34 Z" fill="#A855F7" stroke="#F5D0FE" strokeWidth="1.3" />
          {/* Phoenix Crest Top-Left */}
          <path d="M26 24 L38 14 L44 26 L34 29 Z" fill="#FEF08A" />
          <circle cx="86" cy="94" r="4" fill="#FDE047" />
          <circle cx="34" cy="94" r="3" fill="#C084FC" />
        </svg>
      );

    case 'eternal_love':
    case 'red_roses': {
      const isRed = frameId === 'red_roses';
      const roseMain = isRed ? '#DC2626' : '#FB7185';
      const roseLight = isRed ? '#FCA5A5' : '#FECDD3';
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <circle cx="60" cy="60" r="44" stroke={isRed ? '#EF4444' : '#FACC15'} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="39" stroke={roseLight} strokeWidth="1.6" />
          {/* Top Heart Gem */}
          <path d="M60 22 C54 12 42 16 46 25 C49 30 60 35 60 35 C60 35 71 30 74 25 C78 16 66 12 60 22 Z" fill={roseMain} stroke="#FFFBEB" strokeWidth="1.5" transform="translate(0,-9) scale(0.9) translate(6,2)" />
          {/* Left & Right Roses */}
          <circle cx="22" cy="78" r="10" fill={roseMain} stroke={roseLight} strokeWidth="1.8" />
          <circle cx="22" cy="78" r="4.5" fill={roseLight} opacity="0.7" />
          <circle cx="98" cy="78" r="10" fill={roseMain} stroke={roseLight} strokeWidth="1.8" />
          <circle cx="98" cy="78" r="4.5" fill={roseLight} opacity="0.7" />
          <circle cx="60" cy="103" r="9.5" fill={roseMain} stroke="#FEF08A" strokeWidth="1.8" />
          <circle cx="42" cy="99" r="7" fill={roseLight} stroke={roseMain} strokeWidth="1.5" />
          <circle cx="78" cy="99" r="7" fill={roseLight} stroke={roseMain} strokeWidth="1.5" />
          {/* Emerald Leaves */}
          <path d="M13 65 L22 69 L17 75 Z" fill="#22C55E" />
          <path d="M107 65 L98 69 L103 75 Z" fill="#22C55E" />
        </svg>
      );
    }

    case 'beach_crab':
    case 'pearl_tide':
    case 'golden_yacht':
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="12" y1="12" x2="108" y2="108" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={frameId === 'pearl_tide' ? '#38BDF8' : '#FEF08A'} />
              <stop offset="55%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="44" stroke={`url(#${g1})`} strokeWidth="6" />
          {/* Ocean Wave Swoosh */}
          <path d="M14 78 Q34 94 60 98 Q88 100 106 76 Q92 108 60 108 Q26 108 14 78 Z" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="1.6" />
          {frameId === 'beach_crab' ? (
            <g>
              <ellipse cx="86" cy="92" rx="12" ry="8" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.5" />
              <circle cx="82" cy="87" r="2.2" fill="#FFF" />
              <circle cx="90" cy="87" r="2.2" fill="#FFF" />
              <path d="M74 88 L68 80 M98 88 L104 80" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
            </g>
          ) : frameId === 'pearl_tide' ? (
            <g>
              <path d="M20 88 C18 76 34 72 40 84 L30 96 Z" fill="#F472B6" stroke="#FCE7F3" strokeWidth="1.5" />
              <circle cx="30" cy="86" r="5" fill="#FFFBEB" stroke="#BAE6FD" strokeWidth="1.4" />
            </g>
          ) : (
            <g>
              <path d="M64 95 L74 84 H94 L100 95 Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.5" />
              <path d="M60 95 H104 L97 103 H67 Z" fill="#FACC15" stroke="#FFFBEB" strokeWidth="1.4" />
            </g>
          )}
          <circle cx="32" cy="22" r="5" fill="#FEF08A" stroke="#FFFBEB" strokeWidth="1.3" />
          <circle cx="88" cy="22" r="4" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.3" />
        </svg>
      );

    case 'ganesha':
    case 'dragon_gold':
    case 'lion_king':
    case 'copper_wings':
    case 'golden_mic':
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="44" stroke={`url(#${g1})`} strokeWidth="6.5" />
          <circle cx="60" cy="60" r="39" stroke="#FEF08A" strokeWidth="1.5" strokeDasharray="5 4" />
          {/* Sweeping Wing / Mane Flourishes */}
          <path d="M12 66 C4 48 12 26 30 16 C22 32 20 50 24 68 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.2" />
          <path d="M108 66 C116 48 108 26 90 16 C98 32 100 50 96 68 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.2" />
          {/* Bottom Sovereign Emblem */}
          {frameId === 'golden_mic' ? (
            <g>
              <rect x="53" y="88" width="14" height="20" rx="7" fill="#FACC15" stroke="#FFFBEB" strokeWidth="1.8" />
              <path d="M47 98 C47 108 73 108 73 98" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          ) : (
            <g>
              <path d="M42 98 L51 87 L60 94 L69 87 L78 98 L60 110 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="60" cy="98" r="4" fill="#DC2626" stroke="#FEF08A" strokeWidth="1.3" />
            </g>
          )}
          {/* Top Jewel */}
          <polygon points="60,8 66,16 60,24 54,16" fill="#FEF08A" stroke="#FFFBEB" strokeWidth="1.2" />
        </svg>
      );

    case 'svip1_frame':
    case 'svip2_frame':
    case 'svip3_frame':
    case 'svip4_frame':
    case 'svip5_frame':
    case 'svip6_frame':
    case 'svip7_frame':
    case 'svip8_frame':
    case 'svip9_frame': {
      const svipNum = Number(frameId.replace('svip', '').replace('_frame', '')) || 1;
      const tierLabel = `SVIP ${svipNum}`;
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="45" stroke={`url(#${g1})`} strokeWidth={svipNum >= 8 ? '7' : '6'} />
          <circle cx="60" cy="60" r="39.5" stroke="#FEF08A" strokeWidth="1.4" strokeDasharray={svipNum >= 7 ? '6 3' : '5 4'} />
          {/* Side Guardian Wings / Laurels for SVIP 6-9 */}
          {svipNum >= 6 && (
            <>
              <path d="M12 68 C4 48 12 24 30 16 C22 32 20 52 24 68 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.2" />
              <path d="M108 68 C116 48 108 24 90 16 C98 32 100 52 96 68 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.2" />
            </>
          )}
          {/* Top Crown Crest */}
          <path d="M40 20 L48 8 L60 15 L72 8 L80 20 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="60" cy="14" r="3" fill={svipNum === 9 ? '#DC2626' : '#FEF08A'} />
          {/* Bottom SVIP Ribbon Plate */}
          <rect x="33" y="96" width="54" height="16" rx="8" fill={secondaryHex} stroke="#FEF08A" strokeWidth="1.5" />
          <text x="60" y="107" textAnchor="middle" fill="#FFFBEB" fontSize="8.5" fontWeight="900" fontFamily="sans-serif">
            {tierLabel}
          </text>
        </svg>
      );
    }

    default:
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={g1} x1="12" y1="12" x2="108" y2="108" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="44" stroke={`url(#${g1})`} strokeWidth="6" />
          <circle cx="60" cy="60" r="39" stroke="#FFFBEB" strokeWidth="1.3" strokeOpacity="0.7" strokeDasharray="8 4" />
          <path d="M44 19 L51 9 L60 16 L69 9 L76 19 Z" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.4" />
          <circle cx="20" cy="84" r="4.5" fill={accentHex} stroke="#FFFBEB" strokeWidth="1.2" />
          <circle cx="100" cy="84" r="4.5" fill={secondaryHex} stroke="#FFFBEB" strokeWidth="1.2" />
          <polygon points="60,96 67,103 60,110 53,103" fill={`url(#${g1})`} stroke="#FFFBEB" strokeWidth="1.3" />
        </svg>
      );
  }
}

export function StoreThemeArt({
  theme,
  className = 'w-full h-full',
}: {
  theme: StoreThemeItem;
  className?: string;
}) {
  if (theme.imageUrl) {
    return (
      <div className={`relative overflow-hidden bg-gradient-to-b ${theme.gradientBg} ${className}`}>
        <img
          src={theme.imageUrl}
          alt={theme.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-gradient-to-b ${theme.gradientBg} ${className}`}>
      <svg viewBox="0 0 200 260" fill="none" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {/* Atmospheric Glow Orb */}
        <circle cx="100" cy="85" r="70" fill={theme.accentHex} opacity="0.22" />
        <circle cx="150" cy="180" r="55" fill={theme.secondaryHex} opacity="0.18" />

        {/* Stars */}
        <circle cx="32" cy="34" r="1.8" fill="#FFFBEB" opacity="0.85" />
        <circle cx="164" cy="46" r="2.2" fill="#FEF08A" opacity="0.9" />
        <circle cx="72" cy="24" r="1.4" fill="#E0F2FE" opacity="0.75" />
        <circle cx="132" cy="30" r="1.5" fill="#FFFBEB" opacity="0.8" />
        <circle cx="46" cy="78" r="1.2" fill="#FFFBEB" opacity="0.65" />

        {theme.sceneType === 'ocean_fantasy' && (
          <g>
            <path d="M25 220 C25 130 55 85 100 85 C145 85 175 130 175 220" stroke="#38BDF8" strokeWidth="5" opacity="0.65" />
            <path d="M45 220 C45 148 68 112 100 112 C132 112 155 148 155 220" stroke="#BAE6FD" strokeWidth="2.5" opacity="0.55" />
            <path d="M0 215 Q50 198 100 215 T200 215 V260 H0 Z" fill="#0284C7" opacity="0.55" />
            <circle cx="100" cy="148" r="18" fill="#7DD3FC" opacity="0.35" />
            <circle cx="100" cy="148" r="8" fill="#FFFBEB" opacity="0.75" />
          </g>
        )}

        {theme.sceneType === 'skybound_future' && (
          <g>
            <path d="M68 230 L82 65 L100 42 L118 65 L132 230 Z" fill="#1E3A8A" stroke="#93C5FD" strokeWidth="2" />
            <path d="M26 230 L38 118 L56 105 L66 230 Z" fill="#172554" stroke="#60A5FA" strokeWidth="1.5" />
            <path d="M138 230 L148 110 L168 95 L180 230 Z" fill="#172554" stroke="#60A5FA" strokeWidth="1.5" />
            <ellipse cx="100" cy="222" rx="95" ry="22" fill="#38BDF8" opacity="0.25" />
            <path d="M35 80 Q100 58 165 82" stroke="#FEF08A" strokeWidth="2" strokeDasharray="6 4" opacity="0.8" />
          </g>
        )}

        {theme.sceneType === 'midnight_sports_car' && (
          <g>
            <path d="M0 190 L200 140" stroke="#EC4899" strokeWidth="2" opacity="0.5" />
            <path d="M0 160 L200 195" stroke="#38BDF8" strokeWidth="2" opacity="0.5" />
            <path d="M28 192 L52 156 Q88 142 130 150 L170 172 L180 194 H24 Z" fill="#1D4ED8" stroke="#38BDF8" strokeWidth="2.5" />
            <path d="M58 160 H122 L144 174 H58 Z" fill="#0F172A" />
            <circle cx="58" cy="196" r="14" fill="#090D16" stroke="#EC4899" strokeWidth="3.5" />
            <circle cx="148" cy="196" r="14" fill="#090D16" stroke="#38BDF8" strokeWidth="3.5" />
            <ellipse cx="102" cy="212" rx="76" ry="8" fill="#EC4899" opacity="0.45" />
          </g>
        )}

        {theme.sceneType === 'ganesha_temple' && (
          <g>
            <circle cx="100" cy="110" r="54" stroke="#FDE047" strokeWidth="3" strokeDasharray="6 4" opacity="0.8" />
            <path d="M55 225 V130 C55 96 76 74 100 74 C124 74 145 96 145 130 V225" stroke="#F59E0B" strokeWidth="6" fill="#7C2D12" fillOpacity="0.45" />
            <circle cx="100" cy="116" r="24" fill="#FACC15" opacity="0.9" />
            <path d="M90 120 Q100 146 112 132" stroke="#7C2D12" strokeWidth="4" strokeLinecap="round" />
            <path d="M84 94 L100 76 L116 94 Z" fill="#FEF08A" />
            <circle cx="48" cy="210" r="6" fill="#FEF08A" />
            <circle cx="152" cy="210" r="6" fill="#FEF08A" />
          </g>
        )}

        {theme.sceneType === 'burj_khalifa' && (
          <g>
            <path d="M100 22 L106 80 L114 125 L126 178 L142 238 H58 L74 178 L86 125 L94 80 Z" fill="#F59E0B" fillOpacity="0.85" stroke="#FEF08A" strokeWidth="2" />
            <line x1="100" y1="22" x2="100" y2="238" stroke="#FFFBEB" strokeWidth="1.5" opacity="0.7" />
            <path d="M74 178 H126 M86 125 H114 M94 80 H106" stroke="#FFFBEB" strokeWidth="1.4" opacity="0.8" />
          </g>
        )}

        {theme.sceneType === 'wolf_moon' && (
          <g>
            <circle cx="100" cy="115" r="58" fill="#1E293B" stroke="#64748B" strokeWidth="2" />
            <path d="M56 76 L72 104 H128 L144 76 L152 134 L100 186 L48 134 Z" fill="#475569" stroke="#CBD5E1" strokeWidth="2" />
            <circle cx="80" cy="122" r="6" fill="#38BDF8" />
            <circle cx="120" cy="122" r="6" fill="#38BDF8" />
            <polygon points="100,148 92,158 108,158" fill="#0F172A" />
          </g>
        )}

        {theme.sceneType === 'midnight_city' && (
          <g>
            <circle cx="150" cy="60" r="18" fill="#FEF08A" opacity="0.85" />
            <rect x="20" y="135" width="28" height="115" fill="#1E293B" stroke="#F59E0B" strokeWidth="1" />
            <rect x="56" y="95" width="34" height="155" fill="#0F172A" stroke="#FACC15" strokeWidth="1.2" />
            <rect x="98" y="75" width="38" height="175" fill="#1E293B" stroke="#FDE047" strokeWidth="1.4" />
            <rect x="144" y="120" width="36" height="130" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
            <rect x="108" y="92" width="5" height="6" fill="#FEF08A" />
            <rect x="120" y="92" width="5" height="6" fill="#FEF08A" />
            <rect x="108" y="110" width="5" height="6" fill="#FEF08A" />
            <rect x="66" y="114" width="5" height="6" fill="#FACC15" />
          </g>
        )}

        {theme.sceneType === 'glacier_night' && (
          <g>
            <path d="M0 200 L55 110 L96 168 L145 96 L200 190 V260 H0 Z" fill="#0369A1" opacity="0.7" />
            <path d="M0 225 L75 150 L125 198 L175 142 L200 220 V260 H0 Z" fill="#38BDF8" opacity="0.45" />
            <path d="M20 65 Q100 32 180 72" stroke="#7DD3FC" strokeWidth="8" opacity="0.35" strokeLinecap="round" />
          </g>
        )}

        {theme.sceneType === 'nightclub_pulse' && (
          <g>
            <polygon points="30,0 75,210 10,210" fill="#EC4899" opacity="0.25" />
            <polygon points="170,0 190,210 120,210" fill="#38BDF8" opacity="0.25" />
            <polygon points="100,0 145,210 55,210" fill="#FACC15" opacity="0.2" />
            <path d="M0 220 Q25 190 50 220 Q75 186 100 220 Q125 188 150 220 Q175 190 200 220 V260 H0 Z" fill="#1A0614" />
          </g>
        )}
      </svg>
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
    </div>
  );
}
