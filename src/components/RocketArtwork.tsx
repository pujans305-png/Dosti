import React from 'react';
import { motion } from 'motion/react';
import type { RocketLevelNum, RocketRewardKind } from '../lib/rocketRewards';
import { UserAvatar } from './UserAvatar';

// ==================== 1. FIVE-LEVEL METALLIC ANIMATED ROCKETS ====================

interface RocketShipArtProps {
  level: RocketLevelNum;
  size?: 'thumb' | 'badge' | 'hero';
  animated?: boolean;
  className?: string;
}

const ROCKET_PALETTES: Record<
  RocketLevelNum,
  {
    hullLight: string;
    hullMid: string;
    hullDark: string;
    trimLight: string;
    trimDark: string;
    wingLight: string;
    wingDark: string;
    coreGlow: string;
    flameCore: string;
    flameMid: string;
    flameOuter: string;
  }
> = {
  // LV.1: Emerald-Teal Metallic Fighter (matches video 00:05)
  1: {
    hullLight: '#A7F3D0',
    hullMid: '#14B8A6',
    hullDark: '#064E3B',
    trimLight: '#E0F2FE',
    trimDark: '#0F766E',
    wingLight: '#2DD4BF',
    wingDark: '#115E59',
    coreGlow: '#67E8F9',
    flameCore: '#FFFFFF',
    flameMid: '#38BDF8',
    flameOuter: '#06B6D4',
  },
  // LV.2: Royal Violet / Amethyst Cyber-Shuttle (matches video 00:31)
  2: {
    hullLight: '#F3E8FF',
    hullMid: '#9333EA',
    hullDark: '#3B0764',
    trimLight: '#E9D5FF',
    trimDark: '#6B21A8',
    wingLight: '#C084FC',
    wingDark: '#581C87',
    coreGlow: '#F0ABFC',
    flameCore: '#FFFFFF',
    flameMid: '#C084FC',
    flameOuter: '#7C3AED',
  },
  // LV.3: Crimson Rose-Bronze Armored Starship (matches video 00:43)
  3: {
    hullLight: '#FED7AA',
    hullMid: '#DC4E3B',
    hullDark: '#6C1D1B',
    trimLight: '#FDE68A',
    trimDark: '#9A3412',
    wingLight: '#FB7185',
    wingDark: '#881337',
    coreGlow: '#FEF08A',
    flameCore: '#FFFBEB',
    flameMid: '#FB923C',
    flameOuter: '#EA580C',
  },
  // LV.4: Sapphire Cobalt Blue & Royal Gold Cruiser (matches video 00:53)
  4: {
    hullLight: '#BAE6FD',
    hullMid: '#1D4ED8',
    hullDark: '#172554',
    trimLight: '#FDE047',
    trimDark: '#B45309',
    wingLight: '#3B82F6',
    wingDark: '#1E3A8A',
    coreGlow: '#38BDF8',
    flameCore: '#FFFFFF',
    flameMid: '#60A5FA',
    flameOuter: '#2563EB',
  },
  // LV.5: Imperial Gold & Purple Crowned Dreadnought (matches video 01:04)
  5: {
    hullLight: '#FEF9C3',
    hullMid: '#F59E0B',
    hullDark: '#78350F',
    trimLight: '#E879F9',
    trimDark: '#581C87',
    wingLight: '#FACC15',
    wingDark: '#9333EA',
    coreGlow: '#FDE047',
    flameCore: '#FFFFFF',
    flameMid: '#F472B6',
    flameOuter: '#A855F7',
  },
};

export const RocketShipArt: React.FC<RocketShipArtProps> = ({
  level,
  size = 'hero',
  animated = true,
  className = '',
}) => {
  const p = ROCKET_PALETTES[level];
  const uid = `rkt_${level}_${size}`;
  const isHero = size === 'hero';
  const showSidePods = level >= 2;
  const showOuterAuxPods = level === 3 || level === 5;
  const showCrownCrest = level === 5;
  const showGoldChevrons = level >= 4;
  const showElectricArcs = isHero && animated && (level === 1 || level === 4 || level === 5);

  return (
    <svg
      viewBox="0 0 220 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={`Level ${level} Rocket`}
    >
      <defs>
        <linearGradient id={`${uid}_hull`} x1="60" y1="20" x2="160" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.hullLight} />
          <stop offset="45%" stopColor={p.hullMid} />
          <stop offset="100%" stopColor={p.hullDark} />
        </linearGradient>
        <linearGradient id={`${uid}_hullCenter`} x1="110" y1="12" x2="110" y2="188" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="28%" stopColor={p.hullLight} />
          <stop offset="72%" stopColor={p.hullMid} />
          <stop offset="100%" stopColor={p.hullDark} />
        </linearGradient>
        <linearGradient id={`${uid}_trim`} x1="65" y1="45" x2="155" y2="175" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.trimLight} />
          <stop offset="100%" stopColor={p.trimDark} />
        </linearGradient>
        <linearGradient id={`${uid}_wingL`} x1="22" y1="100" x2="88" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.wingLight} />
          <stop offset="100%" stopColor={p.wingDark} />
        </linearGradient>
        <linearGradient id={`${uid}_wingR`} x1="198" y1="100" x2="132" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.wingLight} />
          <stop offset="100%" stopColor={p.wingDark} />
        </linearGradient>
        <linearGradient id={`${uid}_flame`} x1="110" y1="185" x2="110" y2="255" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.flameCore} />
          <stop offset="35%" stopColor={p.flameMid} />
          <stop offset="78%" stopColor={p.flameOuter} stopOpacity="0.85" />
          <stop offset="100%" stopColor={p.flameOuter} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${uid}_core`} cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor={p.coreGlow} />
          <stop offset="100%" stopColor={p.hullDark} />
        </radialGradient>
      </defs>

      {/* Main Plasma Exhaust Jet */}
      <g>
        {animated && isHero ? (
          <motion.g
            animate={{ scaleY: [0.88, 1.16, 0.94, 1.12, 0.88], opacity: [0.85, 1, 0.9, 1, 0.85] }}
            transition={{ duration: 0.65, repeat: Infinity, ease: 'easeInOut' }}
            style={{ originX: '110px', originY: '188px' }}
          >
            <path d="M90 186 Q110 260 130 186 Z" fill={`url(#${uid}_flame)`} />
            <path d="M99 186 Q110 240 121 186 Z" fill="#FFFFFF" fillOpacity="0.94" />
            {showSidePods && (
              <>
                <path d="M46 196 Q56 240 66 196 Z" fill={`url(#${uid}_flame)`} opacity="0.92" />
                <path d="M154 196 Q164 240 174 196 Z" fill={`url(#${uid}_flame)`} opacity="0.92" />
              </>
            )}
            {showOuterAuxPods && (
              <>
                <path d="M22 198 Q30 232 38 198 Z" fill={`url(#${uid}_flame)`} opacity="0.86" />
                <path d="M182 198 Q190 232 198 198 Z" fill={`url(#${uid}_flame)`} opacity="0.86" />
              </>
            )}
          </motion.g>
        ) : (
          <g>
            <path d="M94 186 Q110 245 126 186 Z" fill={`url(#${uid}_flame)`} />
            <path d="M102 186 Q110 226 118 186 Z" fill="#FFFFFF" fillOpacity="0.9" />
            {showSidePods && (
              <>
                <path d="M48 196 Q56 228 64 196 Z" fill={`url(#${uid}_flame)`} opacity="0.85" />
                <path d="M156 196 Q164 228 172 196 Z" fill={`url(#${uid}_flame)`} opacity="0.85" />
              </>
            )}
          </g>
        )}
      </g>

      {/* Outer Heavy Swept Wings */}
      <path
        d="M72 114 L24 168 L36 192 L78 168 Z"
        fill={`url(#${uid}_wingL)`}
        stroke={p.trimLight}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M148 114 L196 168 L184 192 L142 168 Z"
        fill={`url(#${uid}_wingR)`}
        stroke={p.trimLight}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Wing Inner Armor Ribs */}
      <path d="M68 130 L36 168 L48 176 L74 152 Z" fill={p.hullDark} fillOpacity="0.55" />
      <path d="M152 130 L184 168 L172 176 L146 152 Z" fill={p.hullDark} fillOpacity="0.55" />

      {/* Outer 5-Thruster Auxiliary Pods (LV.3 Crimson Starship & LV.5 Imperial Dreadnought) */}
      {showOuterAuxPods && (
        <>
          <path
            d="M22 142 C22 128 30 116 30 116 C30 116 38 128 38 142 L39 190 L21 190 Z"
            fill={`url(#${uid}_hull)`}
            stroke={p.trimLight}
            strokeWidth="1.8"
          />
          <rect x="23" y="190" width="14" height="8" rx="2" fill={p.hullDark} stroke={p.trimLight} strokeWidth="1.2" />
          <path
            d="M182 142 C182 128 190 116 190 116 C190 116 198 128 198 142 L199 190 L181 190 Z"
            fill={`url(#${uid}_hull)`}
            stroke={p.trimLight}
            strokeWidth="1.8"
          />
          <rect x="183" y="190" width="14" height="8" rx="2" fill={p.hullDark} stroke={p.trimLight} strokeWidth="1.2" />
        </>
      )}

      {/* Side Booster Pods (Lv.2 - Lv.5) */}
      {showSidePods && (
        <>
          {/* Left Booster */}
          <path
            d="M46 116 C46 96 56 80 56 80 C56 80 66 96 66 116 L68 186 L44 186 Z"
            fill={`url(#${uid}_hull)`}
            stroke={p.trimLight}
            strokeWidth="2"
          />
          <rect x="47" y="186" width="18" height="10" rx="2" fill={p.hullDark} stroke={p.trimLight} strokeWidth="1.5" />
          <line x1="56" y1="92" x2="56" y2="178" stroke="#FFFFFF" strokeOpacity="0.48" strokeWidth="2" />

          {/* Right Booster */}
          <path
            d="M154 116 C154 96 164 80 164 80 C164 80 174 96 174 116 L176 186 L152 186 Z"
            fill={`url(#${uid}_hull)`}
            stroke={p.trimLight}
            strokeWidth="2"
          />
          <rect x="155" y="186" width="18" height="10" rx="2" fill={p.hullDark} stroke={p.trimLight} strokeWidth="1.5" />
          <line x1="164" y1="92" x2="164" y2="178" stroke="#FFFFFF" strokeOpacity="0.48" strokeWidth="2" />
        </>
      )}

      {/* Lv.5 Royal Emperor Crown Back Fins */}
      {showCrownCrest && (
        <g>
          <path
            d="M66 96 L48 64 L78 78 Z"
            fill={`url(#${uid}_trim)`}
            stroke="#FEF08A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M154 96 L172 64 L142 78 Z"
            fill={`url(#${uid}_trim)`}
            stroke="#FEF08A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Main Fuselage Body */}
      <path
        d="M110 14 C82 42 70 82 70 128 L76 176 L144 176 L150 128 C150 82 138 42 110 14 Z"
        fill={`url(#${uid}_hull)`}
        stroke={p.trimLight}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Specular Center Fuselage Spine */}
      <path
        d="M110 18 C95 44 88 80 88 124 L92 174 L128 174 L132 124 C132 80 125 44 110 18 Z"
        fill={`url(#${uid}_hullCenter)`}
        fillOpacity="0.6"
      />

      {/* Nose Cone Metallic Armor Cap */}
      <path
        d="M110 14 C96 30 88 48 84 64 L110 56 L136 64 C132 48 124 30 110 14 Z"
        fill={`url(#${uid}_trim)`}
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="1.5"
      />

      {/* Gold / Amethyst Armored Chevrons (Lv.3 - Lv.5) */}
      {showGoldChevrons && (
        <g>
          <path
            d="M78 126 L110 144 L142 126 L140 138 L110 155 L80 138 Z"
            fill={level === 5 ? '#9333EA' : '#FACC15'}
            stroke="#FEF9C3"
            strokeWidth="1.2"
          />
          <path
            d="M84 72 L110 85 L136 72 L134 80 L110 92 L86 80 Z"
            fill={level === 5 ? '#E879F9' : '#FDE047'}
            fillOpacity="0.9"
          />
        </g>
      )}

      {/* Central Glowing Energy Cockpit / Reactor Window */}
      <ellipse
        cx="110"
        cy="106"
        rx={level >= 4 ? 19 : 16}
        ry={level >= 4 ? 24 : 21}
        fill={p.hullDark}
        stroke={p.trimLight}
        strokeWidth="2.8"
      />
      <ellipse cx="110" cy="106" rx={level >= 4 ? 13 : 11} ry={level >= 4 ? 17 : 15} fill={`url(#${uid}_core)`} />
      <ellipse cx="105" cy="98" rx="4" ry="6" fill="#FFFFFF" fillOpacity="0.85" />

      {/* Center Dorsal Stabilizer Fin */}
      <path
        d="M110 132 L102 182 L110 192 L118 182 Z"
        fill={`url(#${uid}_trim)`}
        stroke="#FFFFFF"
        strokeOpacity="0.7"
        strokeWidth="1.4"
      />

      {/* Main Thruster Nozzle Collar */}
      <path
        d="M84 174 L136 174 L130 188 L90 188 Z"
        fill={p.hullDark}
        stroke={p.trimLight}
        strokeWidth="2"
      />

      {/* Lv.5 Crown Jewel Tip */}
      {showCrownCrest && (
        <polygon
          points="110,6 116,18 110,28 104,18"
          fill="#FDE047"
          stroke="#FFFFFF"
          strokeWidth="1.4"
        />
      )}

      {/* Crisp Metallic Edge Highlights */}
      <path
        d="M88 68 C84 95 83 125 86 164"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M132 68 C136 95 137 125 134 164"
        stroke={p.hullDark}
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Animated Crackling Electric Lightning Arcs (matches video LV.1 cyan & LV.5 violet-gold lightning!) */}
      {showElectricArcs && (
        <motion.g
          animate={{ opacity: [0, 0.95, 0.25, 1, 0, 0, 0.85, 0] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M66 128 L88 112 L82 126 L112 104 L106 122 L144 108 L156 124"
            stroke={level === 5 ? '#F0ABFC' : '#A5F3FC'}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M66 128 L88 112 L82 126 L112 104 L106 122 L144 108 L156 124"
            stroke="#FFFFFF"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M42 154 L70 144 L64 158 L98 148 L124 162 L154 146 L178 158"
            stroke={level === 5 ? '#FDE047' : '#38BDF8'}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.85"
          />
        </motion.g>
      )}
    </svg>
  );
};

// ==================== 2. HOLOGRAPHIC LAUNCH PAD ====================

export const RocketLaunchPadArt: React.FC<{ level: RocketLevelNum }> = ({ level }) => {
  const p = ROCKET_PALETTES[level];
  return (
    <div className="relative w-64 sm:w-72 h-20 mx-auto -mt-8 pointer-events-none select-none">
      {/* Radial Portal Glow */}
      <motion.div
        animate={{ opacity: [0.65, 1, 0.65], scale: [0.96, 1.06, 0.96] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute inset-x-8 top-1 h-12 rounded-full blur-xl"
        style={{
          background: `radial-gradient(ellipse at center, ${p.coreGlow} 0%, ${p.hullMid}88 55%, transparent 80%)`,
        }}
      />
      <svg viewBox="0 0 320 90" fill="none" className="relative w-full h-full">
        <defs>
          <radialGradient id={`pad_core_${level}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="38%" stopColor={p.coreGlow} />
            <stop offset="78%" stopColor={p.hullMid} stopOpacity="0.65" />
            <stop offset="100%" stopColor="#062835" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`pad_rim_${level}`} x1="20" y1="35" x2="300" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E3A5F" />
            <stop offset="30%" stopColor="#67E8F9" />
            <stop offset="50%" stopColor="#FFFFFF" />
            <stop offset="70%" stopColor="#67E8F9" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        {/* Outer Armored Metallic Base Ring */}
        <ellipse cx="160" cy="54" rx="146" ry="26" fill="#091D2B" stroke={`url(#pad_rim_${level})`} strokeWidth="2.5" />
        <ellipse cx="160" cy="48" rx="132" ry="21" fill="#0D2C3D" stroke={p.coreGlow} strokeOpacity="0.65" strokeWidth="1.5" />
        {/* Tech Segment Ticks */}
        <ellipse
          cx="160"
          cy="48"
          rx="114"
          ry="17"
          fill="none"
          stroke="#A5F3FC"
          strokeOpacity="0.55"
          strokeWidth="2.5"
          strokeDasharray="12 10"
        />
        {/* Inner Portal Energy Core */}
        <ellipse cx="160" cy="46" rx="92" ry="14" fill={`url(#pad_core_${level})`} />
        <ellipse cx="160" cy="46" rx="52" ry="7.5" fill="#FFFFFF" fillOpacity="0.85" />
      </svg>
    </div>
  );
};

// ==================== 3. REWARD CARD ARTWORK ====================

export const RocketRewardIconArt: React.FC<{
  kind: RocketRewardKind;
  level: RocketLevelNum;
}> = ({ kind, level }) => {
  const p = ROCKET_PALETTES[level];

  if (kind === 'ship') {
    return (
      <svg viewBox="0 0 88 76" fill="none" className="w-16 h-14 mx-auto drop-shadow-[0_4px_10px_rgba(250,204,21,0.45)]">
        <defs>
          <linearGradient id="ship_sky" x1="44" y1="6" x2="44" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="ship_hull" x1="12" y1="42" x2="76" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="80" height="68" rx="12" fill="url(#ship_sky)" />
        {/* Sunburst */}
        <circle cx="44" cy="24" r="14" fill="#FEF08A" fillOpacity="0.35" />
        {/* Luxury Upper Decks */}
        <path d="M26 30 H62 L68 40 H20 Z" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.5" />
        <path d="M33 20 H55 L59 30 H29 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="1.5" />
        <rect x="41" y="13" width="6" height="7" rx="1.5" fill="#EA580C" />
        {/* Windows */}
        <circle cx="32" cy="35" r="2" fill="#0284C7" />
        <circle cx="40" cy="35" r="2" fill="#0284C7" />
        <circle cx="48" cy="35" r="2" fill="#0284C7" />
        <circle cx="56" cy="35" r="2" fill="#0284C7" />
        {/* Golden Hull */}
        <path d="M12 41 H76 L67 57 H21 Z" fill="url(#ship_hull)" stroke="#FEF9C3" strokeWidth="1.6" />
        {/* Glowing Ocean Waves */}
        <path d="M10 60 Q28 54 44 60 T78 60" stroke="#67E8F9" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M18 66 Q34 62 50 66 T74 65" stroke="#BAE6FD" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      </svg>
    );
  }

  if (kind === 'coins') {
    return (
      <svg viewBox="0 0 88 76" fill="none" className="w-16 h-14 mx-auto drop-shadow-[0_4px_12px_rgba(250,204,21,0.5)]">
        <defs>
          <linearGradient id="coin_gold" x1="18" y1="12" x2="72" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="45%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
        {/* Back Stack */}
        <ellipse cx="32" cy="54" rx="16" ry="7" fill="#B45309" />
        <ellipse cx="32" cy="48" rx="16" ry="7" fill="url(#coin_gold)" stroke="#FEF08A" strokeWidth="1.2" />
        <ellipse cx="32" cy="41" rx="16" ry="7" fill="url(#coin_gold)" stroke="#FEF08A" strokeWidth="1.2" />
        <ellipse cx="32" cy="34" rx="16" ry="7" fill="url(#coin_gold)" stroke="#FEF9C3" strokeWidth="1.4" />
        {/* Right Stack */}
        <ellipse cx="56" cy="56" rx="16" ry="7" fill="#B45309" />
        <ellipse cx="56" cy="50" rx="16" ry="7" fill="url(#coin_gold)" stroke="#FEF08A" strokeWidth="1.2" />
        <ellipse cx="56" cy="43" rx="16" ry="7" fill="url(#coin_gold)" stroke="#FEF9C3" strokeWidth="1.4" />
        {/* Standing Hero Gold Coin */}
        <circle cx="46" cy="28" r="14" fill="url(#coin_gold)" stroke="#FEF9C3" strokeWidth="2" />
        <circle cx="46" cy="28" r="9.5" fill="none" stroke="#B45309" strokeWidth="1.2" strokeDasharray="3 2" />
        <path d="M46 21 L48.2 25.5 L53 26.2 L49.5 29.5 L50.4 34.2 L46 31.8 L41.6 34.2 L42.5 29.5 L39 26.2 L43.8 25.5 Z" fill="#FFFBEB" />
      </svg>
    );
  }

  if (kind === 'exp') {
    // Exact copy of the glossy 3D orange upward EXP arrow icon from the video!
    return (
      <svg viewBox="0 0 88 76" fill="none" className="w-16 h-14 mx-auto drop-shadow-[0_4px_12px_rgba(249,115,22,0.55)]">
        <defs>
          <linearGradient id="exp_arrow" x1="44" y1="8" x2="44" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="35%" stopColor="#FB923C" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
        </defs>
        <path
          d="M44 8 L76 36 H59 V66 C59 68.5 57 70 54.5 70 H33.5 C31 70 29 68.5 29 66 V36 H12 L44 8 Z"
          fill="url(#exp_arrow)"
          stroke="#FFF7ED"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <text
          x="44"
          y="46"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="16"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="0.5"
        >
          EXP
        </text>
      </svg>
    );
  }

  if (kind === 'entry') {
    return (
      <div className="w-16 h-14 mx-auto flex items-center justify-center relative">
        <div
          className="w-14 h-12 rounded-xl border flex items-center justify-center overflow-hidden"
          style={{
            borderColor: `${p.hullLight}99`,
            background: `radial-gradient(circle at 50% 35%, ${p.hullMid}66, #071926)`,
          }}
        >
          <RocketShipArt level={level} size="badge" animated={false} className="w-11 h-11" />
        </div>
      </div>
    );
  }

  if (kind === 'frame') {
    return (
      <svg viewBox="0 0 80 80" fill="none" className="w-14 h-14 mx-auto drop-shadow-[0_4px_10px_rgba(56,189,248,0.45)]">
        <defs>
          <linearGradient id={`frm_ring_${level}`} x1="12" y1="12" x2="68" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={p.hullLight} />
            <stop offset="50%" stopColor={p.trimLight} />
            <stop offset="100%" stopColor={p.hullMid} />
          </linearGradient>
        </defs>
        <circle cx="40" cy="42" r="25" fill="#071C28" stroke={`url(#frm_ring_${level})`} strokeWidth="5" />
        <circle cx="40" cy="42" r="19" fill="none" stroke={p.coreGlow} strokeWidth="1.5" strokeDasharray="4 3" />
        {/* Top Crown Gem */}
        <path d="M27 18 L32 8 L40 15 L48 8 L53 18 Z" fill="#FDE047" stroke="#FFFBEB" strokeWidth="1.2" strokeLinejoin="round" />
        {/* Side Wings */}
        <path d="M13 38 L5 31 L10 47 Z" fill={p.wingLight} />
        <path d="M67 38 L75 31 L70 47 Z" fill={p.wingLight} />
        {/* Bottom Crest */}
        <polygon points="40,62 46,68 40,74 34,68" fill={p.coreGlow} stroke="#FFFFFF" strokeWidth="1.2" />
      </svg>
    );
  }

  // loot_bag
  return (
    <svg viewBox="0 0 80 76" fill="none" className="w-14 h-14 mx-auto">
      <rect x="14" y="28" width="52" height="36" rx="10" fill="#0F766E" stroke="#67E8F9" strokeWidth="2" />
      <path d="M14 40 H66" stroke="#FDE047" strokeWidth="3" />
      <rect x="33" y="34" width="14" height="12" rx="3" fill="#FDE047" />
      <path d="M28 28 C28 16 52 16 52 28" stroke="#67E8F9" strokeWidth="3" fill="none" />
    </svg>
  );
};

// ==================== 4. TOP 1 / TOP 2 / TOP 3 PODIUM MEDALLION ====================

interface RocketRankMedallionProps {
  rank: 1 | 2 | 3;
  name?: string;
  avatarUrl?: string;
  coins?: number;
  isCurrentUser?: boolean;
}

const RANK_MEDAL_STYLE = {
  1: {
    ring: 'from-[#FEF08A] via-[#F59E0B] to-[#B45309]',
    glow: 'shadow-[0_0_26px_rgba(250,204,21,0.55)]',
    badgeBg: 'from-[#F59E0B] to-[#B91C1C]',
    sizeClass: 'w-20 h-20 sm:w-22 sm:h-22',
    crownColor: '#FDE047',
  },
  2: {
    ring: 'from-[#F8FAFC] via-[#94A3B8] to-[#475569]',
    glow: 'shadow-[0_0_18px_rgba(148,163,184,0.45)]',
    badgeBg: 'from-[#60A5FA] to-[#334155]',
    sizeClass: 'w-16 h-16 sm:w-18 sm:h-18',
    crownColor: '#CBD5E1',
  },
  3: {
    ring: 'from-[#FED7AA] via-[#EA580C] to-[#7C2D12]',
    glow: 'shadow-[0_0_18px_rgba(234,88,12,0.45)]',
    badgeBg: 'from-[#FB923C] to-[#9A3412]',
    sizeClass: 'w-16 h-16 sm:w-18 sm:h-18',
    crownColor: '#FDBA74',
  },
} as const;

export const RocketRankMedallion: React.FC<RocketRankMedallionProps> = ({
  rank,
  name,
  avatarUrl,
  coins = 0,
  isCurrentUser = false,
}) => {
  const style = RANK_MEDAL_STYLE[rank];
  const hasUser = Boolean(name && name.trim().length > 0);

  return (
    <div className={`flex flex-col items-center text-center ${rank === 1 ? '-mt-4' : 'mt-2'}`}>
      <div className="relative">
        {/* Ornate Top Laurel / Crown Accent */}
        {rank === 1 && (
          <svg
            viewBox="0 0 48 22"
            fill="none"
            className="w-10 h-5 mx-auto -mb-2 relative z-10 drop-shadow-[0_2px_6px_rgba(250,204,21,0.8)]"
            aria-hidden="true"
          >
            <path
              d="M6 19 L11 6 L20 13 L24 3 L28 13 L37 6 L42 19 Z"
              fill="#FDE047"
              stroke="#FFFBEB"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Metallic Laurel Wreath Avatar Ring (matches video Ranking podium!) */}
        <div
          className={`${style.sizeClass} rounded-full p-[3.5px] bg-gradient-to-b ${style.ring} ${style.glow} relative flex items-center justify-center`}
        >
          {/* Decorative Side Wreath Arcs */}
          <svg
            viewBox="0 0 100 100"
            fill="none"
            className="pointer-events-none absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)]"
            aria-hidden="true"
          >
            <path
              d="M22 76 C8 62 8 36 22 22"
              stroke={style.crownColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="5 4"
            />
            <path
              d="M78 76 C92 62 92 36 78 22"
              stroke={style.crownColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="5 4"
            />
          </svg>
          <div className="w-full h-full rounded-full bg-[#0A303D] flex items-center justify-center overflow-hidden border border-white/25">
            {hasUser ? (
              <UserAvatar name={name!} avatarUrl={avatarUrl || ''} size={rank === 1 ? 'lg' : 'md'} />
            ) : (
              <svg viewBox="0 0 48 48" fill="none" className="w-8 h-8 opacity-45" aria-hidden="true">
                <path
                  d="M24 8 C19 14 17 21 17 28 L19 35 H29 L31 28 C31 21 29 14 24 8 Z"
                  fill={style.crownColor}
                />
                <path d="M17 26 L10 34 L17 34 Z" fill={style.crownColor} />
                <path d="M31 26 L38 34 L31 34 Z" fill={style.crownColor} />
                <circle cx="24" cy="22" r="3" fill="#082430" />
              </svg>
            )}
          </div>

          {/* Bottom Rank Shield Number */}
          <span
            className={`absolute -bottom-2 left-1/2 -translate-x-1/2 min-w-[24px] h-6 px-1.5 rounded-full bg-gradient-to-b ${style.badgeBg} border-2 border-[#FEF9C3] text-white font-mono text-[11px] font-black flex items-center justify-center shadow-md`}
          >
            {rank}
          </span>
        </div>
      </div>

      {/* Sender Name */}
      <p
        className={`mt-3 text-xs font-bold truncate max-w-[92px] ${
          isCurrentUser ? 'text-[#53F6F0]' : 'text-white'
        }`}
      >
        {hasUser ? name : '-'}
      </p>

      {/* Coins Sent */}
      <div className="mt-0.5 flex items-center justify-center gap-1 font-mono tabular-nums text-[11px] font-extrabold text-[#FDE047]">
        <span className="inline-flex w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#FEF08A] to-[#D97706] items-center justify-center text-[8px] text-[#451A03] font-black">
          $
        </span>
        <span>{coins > 0 ? coins.toLocaleString() : '0'}</span>
      </div>
    </div>
  );
};
