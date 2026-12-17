import React from 'react';
import type { CpLevelSpec, CpPrivilegeCategory, CpRingItem } from '../lib/cpCatalog';
import blossomRoomBg from '../assets/images/cp_room_blossom_bg_1797344049821.jpg';
import cpArchBg from '../assets/images/cp_romantic_archway_1797344048429.jpg';
import friendArchBg from '../assets/images/friend_sky_archway_1797344049008.jpg';

/**
 * Ornate sculpted CP / Friend Crest Icon (used in Lv.1–Lv.15 strip & CP Icon / Badge cards).
 * Matches the video's winged, crowned heart-shield crest progression from rose-gold Lv.1 to mythic Lv.15.
 */
export function CpCrestEmblem({
  level,
  primaryHex,
  secondaryHex,
  gemHex,
  wingHex,
  grayscale = false,
  showLevelText = true,
  variant = 'icon',
  className = 'w-14 h-14',
}: {
  level: number;
  primaryHex: string;
  secondaryHex: string;
  gemHex: string;
  wingHex: string;
  grayscale?: boolean;
  showLevelText?: boolean;
  variant?: 'icon' | 'badge' | 'mini';
  className?: string;
}) {
  const uid = `crest-${variant}-${level}-${grayscale ? 'g' : 'c'}`;
  const hasCrown = level >= 2;
  const hasDoubleWings = level >= 5;
  const hasSpireHalo = level >= 10;

  return (
    <svg
      viewBox="0 0 120 112"
      fill="none"
      className={`${className} ${grayscale ? 'grayscale opacity-75' : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="120" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={secondaryHex} />
          <stop offset="50%" stopColor={primaryHex} />
          <stop offset="100%" stopColor={gemHex} />
        </linearGradient>
        <linearGradient id={`${uid}-wing`} x1="0" y1="20" x2="120" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor={wingHex} />
          <stop offset="100%" stopColor={primaryHex} />
        </linearGradient>
        <radialGradient id={`${uid}-gem`} cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#FFF7FB" />
          <stop offset="45%" stopColor={primaryHex} />
          <stop offset="100%" stopColor={gemHex} />
        </radialGradient>
      </defs>

      {/* Mythic / High-level radiant spire halo */}
      {hasSpireHalo && (
        <g opacity="0.72">
          <path d="M60 4 L64 22 L60 18 L56 22 Z" fill={secondaryHex} />
          <path d="M26 16 L38 28 L33 29 L32 34 Z" fill={secondaryHex} />
          <path d="M94 16 L82 28 L87 29 L88 34 Z" fill={secondaryHex} />
        </g>
      )}

      {/* Outer feathered wings (Left & Right) */}
      <path
        d="M44 58 C24 52 10 38 7 24 C17 30 27 33 38 35 C25 36 16 42 12 50 C22 50 32 52 40 56 C27 59 18 66 15 74 C27 72 37 68 46 66 Z"
        fill={`url(#${uid}-wing)`}
        stroke={primaryHex}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M76 58 C96 52 110 38 113 24 C103 30 93 33 82 35 C95 36 104 42 108 50 C98 50 88 52 80 56 C93 59 102 66 105 74 C93 72 83 68 74 66 Z"
        fill={`url(#${uid}-wing)`}
        stroke={primaryHex}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* Extra upper golden wing plumes for Lv.5+ */}
      {hasDoubleWings && (
        <>
          <path
            d="M44 42 C30 30 22 18 20 10 C31 18 40 24 48 34 Z"
            fill={secondaryHex}
            opacity="0.9"
          />
          <path
            d="M76 42 C90 30 98 18 100 10 C89 18 80 24 72 34 Z"
            fill={secondaryHex}
            opacity="0.9"
          />
        </>
      )}

      {/* Crown atop crest */}
      {hasCrown && (
        <path
          d="M40 32 L45 14 L54 24 L60 10 L66 24 L75 14 L80 32 Z"
          fill={`url(#${uid}-metal)`}
          stroke="#FFFDF5"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}

      {/* Center Heart / Shield Emblem */}
      {variant === 'badge' ? (
        <path
          d="M60 26 L88 38 L83 74 C80 86 70 95 60 101 C50 95 40 86 37 74 L32 38 Z"
          fill={`url(#${uid}-gem)`}
          stroke={`url(#${uid}-metal)`}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M60 96 C34 80 24 63 26 46 C28 33 38 26 49 28 C54 29 58 33 60 37 C62 33 66 29 71 28 C82 26 92 33 94 46 C96 63 86 80 60 96 Z"
          fill={`url(#${uid}-gem)`}
          stroke={`url(#${uid}-metal)`}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
      )}

      {/* Inner metallic filigree rim */}
      <path
        d="M60 88 C41 75 34 62 35 49 C36 39 43 34 50 36 C55 37 58 40 60 44 C62 40 65 37 70 36 C77 34 84 39 85 49 C86 62 79 75 60 88 Z"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />

      {/* Crown jewel dot */}
      <circle cx="60" cy={hasCrown ? 23 : 33} r="3.6" fill="#FFFFFF" />
      <circle cx="60" cy={hasCrown ? 23 : 33} r="2.2" fill={gemHex} />

      {/* Bottom Ribbon */}
      <path
        d="M36 78 Q60 90 84 78 L80 91 Q60 101 40 91 Z"
        fill={`url(#${uid}-metal)`}
        stroke="#FFF8FC"
        strokeWidth="1.2"
      />

      {/* Lv.X Label */}
      {showLevelText && (
        <text
          x="60"
          y={variant === 'mini' ? 68 : 67}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize={level >= 10 ? '19' : '21'}
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, sans-serif"
          style={{ filter: 'drop-shadow(0 1.5px 2px rgba(60,10,45,0.65))' }}
        >
          Lv.{level}
        </text>
      )}
    </svg>
  );
}

/**
 * Luxury Ring SVG for the Ring Gallery & CP Gift modal
 */
export function CpRingArtwork({
  ring,
  className = 'w-20 h-20',
}: {
  ring: CpRingItem;
  className?: string;
}) {
  const uid = `ring-${ring.id}`;
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-band`} x1="20" y1="30" x2="100" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor={ring.bandHex} />
          <stop offset="80%" stopColor={ring.bandSecondaryHex} />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <radialGradient id={`${uid}-gem`} cx="45%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor={ring.gemHex} />
          <stop offset="100%" stopColor={ring.bandSecondaryHex} />
        </radialGradient>
      </defs>

      {/* Soft Aura */}
      <circle cx="60" cy="46" r="28" fill={ring.gemGlowRgba} opacity="0.35" />

      {/* Ring Band */}
      <ellipse
        cx="60"
        cy="72"
        rx="32"
        ry="31"
        stroke={`url(#${uid}-band)`}
        strokeWidth="9.5"
      />
      <ellipse
        cx="60"
        cy="72"
        rx="28"
        ry="27"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />

      {/* Side Wing Prongs */}
      <path
        d="M36 46 C26 39 22 31 24 25 C31 29 39 33 45 40 Z"
        fill={ring.bandHex}
        stroke="#FFFFFF"
        strokeWidth="1"
      />
      <path
        d="M84 46 C94 39 98 31 96 25 C89 29 81 33 75 40 Z"
        fill={ring.bandHex}
        stroke="#FFFFFF"
        strokeWidth="1"
      />

      {/* Center Faceted Heart / Diamond Gemstone */}
      <path
        d="M60 56 C44 45 38 35 41 25 C43 18 51 15 56 19 C58 21 59 23 60 25 C61 23 62 21 64 19 C69 15 77 18 79 25 C82 35 76 45 60 56 Z"
        fill={`url(#${uid}-gem)`}
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Facet Sparkles */}
      <path d="M60 25 L52 35 L60 49 L68 35 Z" fill="#FFFFFF" opacity="0.32" />
      <path d="M51 24 L54 29 L48 31 Z" fill="#FFFFFF" opacity="0.7" />
      <path d="M87 18 L89 23 L94 25 L89 27 L87 32 L85 27 L80 25 L85 23 Z" fill="#FFFFFF" />
      <path d="M31 19 L32.5 22.5 L36 24 L32.5 25.5 L31 29 L29.5 25.5 L26 24 L29.5 22.5 Z" fill="#FFFBEB" />
    </svg>
  );
}

/**
 * Renders the bespoke visual illustration inside each 3-column Privilege card (exact video match).
 */
export function CpPrivilegeVisual({
  category,
  spec,
}: {
  category: CpPrivilegeCategory;
  spec: CpLevelSpec;
}) {
  const { level, primaryHex, secondaryHex, gemHex, wingHex } = spec;

  if (category === 'gift') {
    return (
      <svg viewBox="0 0 120 100" fill="none" className="w-20 h-18 drop-shadow-md" aria-hidden="true">
        {/* Twin Silver/Rose Rings */}
        <circle cx="44" cy="64" r="18" stroke="#E2E8F0" strokeWidth="5.5" />
        <circle cx="76" cy="64" r="18" stroke="#F9A8D4" strokeWidth="5.5" />
        <circle cx="44" cy="46" r="5" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="1.5" />
        <circle cx="76" cy="46" r="5" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.5" />
        {/* Blooming Red Roses */}
        <g>
          <ellipse cx="42" cy="34" rx="14" ry="12" fill="#E11D48" />
          <path d="M35 32 Q42 23 49 32 Q42 40 35 32 Z" fill="#FB7185" />
          <circle cx="42" cy="32" r="4" fill="#9F1239" />
          <path d="M26 42 Q34 38 38 45 Q30 47 26 42 Z" fill="#10B981" />
        </g>
        <g>
          <ellipse cx="78" cy="46" rx="11" ry="9.5" fill="#BE123C" />
          <path d="M72 45 Q78 38 84 45 Q78 51 72 45 Z" fill="#FDA4AF" />
          <path d="M88 52 Q94 49 97 55 Q90 57 88 52 Z" fill="#10B981" />
        </g>
        <path d="M60 14 L62 20 L68 22 L62 24 L60 30 L58 24 L52 22 L58 20 Z" fill="#FFFBEB" />
      </svg>
    );
  }

  if (category === 'cp_icon') {
    return (
      <CpCrestEmblem
        level={level}
        primaryHex={primaryHex}
        secondaryHex={secondaryHex}
        gemHex={gemHex}
        wingHex={wingHex}
        variant="icon"
        className="w-20 h-18 drop-shadow-[0_6px_12px_rgba(120,20,85,0.28)]"
      />
    );
  }

  if (category === 'badge') {
    return (
      <CpCrestEmblem
        level={level}
        primaryHex={primaryHex}
        secondaryHex={secondaryHex}
        gemHex={gemHex}
        wingHex={wingHex}
        variant="badge"
        className="w-20 h-18 drop-shadow-[0_6px_12px_rgba(120,20,85,0.28)]"
      />
    );
  }

  if (category === 'frame') {
    const uid = `cpframe-${level}`;
    return (
      <svg viewBox="0 0 116 116" fill="none" className="w-20 h-20 drop-shadow-md" aria-hidden="true">
        <defs>
          <linearGradient id={uid} x1="12" y1="12" x2="104" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={secondaryHex} />
            <stop offset="50%" stopColor={primaryHex} />
            <stop offset="100%" stopColor={gemHex} />
          </linearGradient>
        </defs>
        <circle cx="58" cy="58" r="36" stroke={`url(#${uid})`} strokeWidth="7" />
        <circle cx="58" cy="58" r="31" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.5" strokeDasharray="5 4" />
        {/* Top Crown / Wings */}
        <path
          d="M42 22 L48 11 L58 18 L68 11 L74 22 Z"
          fill={secondaryHex}
          stroke={gemHex}
          strokeWidth="1.5"
        />
        <path d="M22 46 C10 40 8 28 14 22 C18 30 24 35 28 40 Z" fill={wingHex} />
        <path d="M94 46 C106 40 108 28 102 22 C98 30 92 35 88 40 Z" fill={wingHex} />
        {/* Bottom Lv.X Ribbon */}
        <rect x="34" y="83" width="48" height="17" rx="8.5" fill={gemHex} stroke={secondaryHex} strokeWidth="1.5" />
        <text x="58" y="95" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800">
          Lv.{level}
        </text>
      </svg>
    );
  }

  if (category === 'room_bg') {
    const bgImg = level % 3 === 1 ? blossomRoomBg : level % 3 === 2 ? cpArchBg : friendArchBg;
    return (
      <div className="relative w-14 h-20 rounded-xl overflow-hidden border-2 border-white/80 shadow-md">
        <img
          src={bgImg}
          alt={`Lv.${level} Room Background`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 opacity-25 mix-blend-color"
          style={{ backgroundColor: primaryHex }}
        />
        <span className="absolute bottom-1 inset-x-1 text-center text-[8px] font-black text-white bg-black/45 rounded px-1">
          Lv.{level}
        </span>
      </div>
    );
  }

  if (category === 'room_emoji') {
    return (
      <div className="flex items-center justify-center gap-1">
        <div className="w-10 h-10 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] border-2 border-white shadow-md flex flex-col items-center justify-center relative">
          <div className="flex gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#451A03]" />
            <span className="w-2 h-1 rounded-full bg-[#451A03]" />
          </div>
          <span className="text-[10px] mt-0.5 text-[#E11D48] font-black">3</span>
          <span className="absolute -right-1.5 -top-1 text-xs">💋</span>
        </div>
        <div className="w-10 h-10 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] border-2 border-white shadow-md flex flex-col items-center justify-center relative">
          <div className="flex gap-2">
            <span className="w-2 h-1 rounded-full bg-[#451A03]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#451A03]" />
          </div>
          <span className="text-[10px] mt-0.5 text-[#E11D48] font-black">3</span>
          <span className="absolute -left-1.5 -bottom-1 text-xs">❤️</span>
        </div>
      </div>
    );
  }

  if (category === 'seat_effects') {
    const uid = `seat-${level}`;
    return (
      <svg viewBox="0 0 120 104" fill="none" className="w-20 h-18 drop-shadow-md" aria-hidden="true">
        <defs>
          <radialGradient id={uid} cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor={primaryHex} />
            <stop offset="100%" stopColor={gemHex} />
          </radialGradient>
        </defs>
        {/* Glowing aura ellipse beneath heart */}
        <ellipse cx="60" cy="84" rx="34" ry="8" fill={primaryHex} opacity="0.35" />
        {/* Angel wings */}
        <path d="M40 50 C20 44 12 30 12 18 C22 25 32 30 44 38 Z" fill={wingHex} />
        <path d="M80 50 C100 44 108 30 108 18 C98 25 88 30 76 38 Z" fill={wingHex} />
        {/* Sculpted Heart */}
        <path
          d="M60 82 C36 67 28 52 31 38 C34 26 45 22 54 27 C57 29 59 32 60 35 C61 32 63 29 66 27 C75 22 86 26 89 38 C92 52 84 67 60 82 Z"
          fill={`url(#${uid})`}
          stroke={secondaryHex}
          strokeWidth="3"
        />
        <ellipse cx="48" cy="40" rx="5" ry="3" fill="#FFFFFF" opacity="0.65" transform="rotate(-25 48 40)" />
      </svg>
    );
  }

  if (category === 'vehicle') {
    const uid = `veh-${level}`;
    return (
      <svg viewBox="0 0 130 92" fill="none" className="w-22 h-16 drop-shadow-md" aria-hidden="true">
        <defs>
          <linearGradient id={uid} x1="15" y1="20" x2="115" y2="78" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={secondaryHex} />
            <stop offset="50%" stopColor={primaryHex} />
            <stop offset="100%" stopColor={gemHex} />
          </linearGradient>
        </defs>
        {/* Speed aura */}
        <ellipse cx="65" cy="76" rx="48" ry="8" fill={primaryHex} opacity="0.3" />
        {/* Luxury Winged Supercar / Chariot silhouette */}
        <path
          d="M16 58 L28 38 C34 30 46 26 65 26 C84 26 98 31 106 42 L116 54 C118 57 116 64 110 64 L20 64 C15 64 14 61 16 58 Z"
          fill={`url(#${uid})`}
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        {/* Windshield */}
        <path d="M40 42 L50 31 L82 31 L92 42 Z" fill="#1E1B4B" opacity="0.72" />
        {/* Wing fins */}
        <path d="M18 42 L6 26 L28 34 Z" fill={wingHex} />
        <path d="M112 42 L124 26 L102 34 Z" fill={wingHex} />
        {/* Glowing Wheels */}
        <circle cx="38" cy="64" r="10" fill="#1E1B4B" stroke={secondaryHex} strokeWidth="3" />
        <circle cx="92" cy="64" r="10" fill="#1E1B4B" stroke={secondaryHex} strokeWidth="3" />
        <circle cx="38" cy="64" r="4" fill="#FFFFFF" />
        <circle cx="92" cy="64" r="4" fill="#FFFFFF" />
      </svg>
    );
  }

  if (category === 'cp_bg') {
    return (
      <div
        className="w-22 h-11 rounded-xl border-2 border-white/80 shadow-md flex items-center justify-between px-2 relative overflow-hidden"
        style={{
          background: `linear-gradient(110deg, ${gemHex}, ${primaryHex}, ${secondaryHex})`,
        }}
      >
        <span className="w-5 h-5 rounded-full bg-white/90 border border-white shrink-0" />
        <span className="text-[10px] font-black text-white drop-shadow">❤️ Lv.{level}</span>
        <span className="w-5 h-5 rounded-full bg-white/90 border border-white shrink-0" />
      </div>
    );
  }

  if (category === 'chat_bubbles') {
    return (
      <div
        className="relative w-20 h-14 rounded-2xl border-[2.5px] shadow-md flex flex-col items-center justify-center gap-1 px-2"
        style={{
          background: `linear-gradient(135deg, ${gemHex}E6, ${primaryHex}CC)`,
          borderColor: secondaryHex,
        }}
      >
        <span className="w-10 h-1.5 rounded-full bg-white/80" />
        <span className="w-7 h-1.5 rounded-full bg-white/55" />
        <span
          className="absolute -bottom-1.5 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[9px] shadow"
          style={{ backgroundColor: secondaryHex }}
        >
          ♥
        </span>
      </div>
    );
  }

  if (category === 'room_card_bg') {
    return (
      <div
        className="w-22 h-13 rounded-xl border-2 border-white/85 shadow-md overflow-hidden flex flex-col justify-between p-1.5"
        style={{
          background: `linear-gradient(135deg, #FFF5FB 0%, ${wingHex} 55%, ${primaryHex} 100%)`,
        }}
      >
        <div className="flex items-center justify-between">
          <span className="w-5 h-5 rounded-full bg-white shadow-sm border border-pink-300" />
          <span
            className="px-1.5 py-0.5 rounded-full text-[8px] font-black text-white"
            style={{ backgroundColor: gemHex }}
          >
            CP {level}
          </span>
        </div>
        <div className="h-2 rounded-full bg-white/75 w-3/4" />
      </div>
    );
  }

  // mic_effect
  return (
    <div className="relative w-18 h-18 flex items-center justify-center">
      <span
        className="absolute inset-0 rounded-full opacity-45 animate-ping"
        style={{ border: `2px solid ${primaryHex}` }}
      />
      <span
        className="absolute inset-1.5 rounded-full border-2"
        style={{ borderColor: secondaryHex, backgroundColor: `${primaryHex}30` }}
      />
      <svg viewBox="0 0 64 64" fill="none" className="w-11 h-11 relative z-10" aria-hidden="true">
        <path
          d="M32 52 C17 42 12 33 14 23 C16 15 24 12 30 17 C31 18 31.6 19.5 32 21 C32.4 19.5 33 18 34 17 C40 12 48 15 50 23 C52 33 47 42 32 52 Z"
          fill={primaryHex}
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
      </svg>
    </div>
  );
}
