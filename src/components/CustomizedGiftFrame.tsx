import React from 'react';

interface CustomizedGiftFrameProps {
  /** 1 = TOP 1 (red wings), 2 = TOP 2 (emerald wings), 3 = TOP 3 (sapphire wings), >= 4 = Baroque Gold Square */
  rankSlot?: number;
  tag?: string;
  imageUrl?: string;
  emblem?: string;
  name: string;
  accentFrom?: string;
  accentTo?: string;
  durationSec?: number;
  hasVideo?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function CustomizedGiftFrame({
  rankSlot,
  tag,
  imageUrl,
  emblem = '👑',
  name,
  accentFrom = '#F59E0B',
  accentTo = '#6D28D9',
  durationSec,
  hasVideo,
  size = 'md',
}: CustomizedGiftFrameProps) {
  const normalizedTag = (tag || '').toUpperCase().replace(/\s+/g, '');
  const resolvedTop: 1 | 2 | 3 | null =
    normalizedTag === 'TOP1' || rankSlot === 1
      ? 1
      : normalizedTag === 'TOP2' || rankSlot === 2
        ? 2
        : normalizedTag === 'TOP3' || rankSlot === 3
          ? 3
          : null;

  const sizeClass =
    size === 'xl'
      ? 'w-52 h-52 sm:w-60 sm:h-60'
      : size === 'lg'
        ? 'w-[92px] h-[92px]'
        : size === 'sm'
          ? 'w-14 h-14'
          : 'w-[74px] h-[74px]';

  // Minimal inset so the portrait photo fills the ornate frame edge-to-edge ("pura bhara bhara photo")
  const innerInset =
    size === 'xl'
      ? 'inset-[10px] rounded-[22px]'
      : size === 'lg'
        ? 'inset-[4px] rounded-[13px]'
        : size === 'sm'
          ? 'inset-[3px] rounded-[9px]'
          : 'inset-[3.5px] rounded-[11px]';

  const wingColors =
    resolvedTop === 1
      ? {
          primary: '#EF4444',
          secondary: '#991B1B',
          glow: 'rgba(239,68,68,0.58)',
          ribbonFrom: '#B91C1C',
          ribbonTo: '#F59E0B',
          crownGem: '#EF4444',
          label: 'TOP 1',
        }
      : resolvedTop === 2
        ? {
            primary: '#10B981',
            secondary: '#065F46',
            glow: 'rgba(16,185,129,0.58)',
            ribbonFrom: '#047857',
            ribbonTo: '#34D399',
            crownGem: '#10B981',
            label: 'TOP 2',
          }
        : resolvedTop === 3
          ? {
              primary: '#38BDF8',
              secondary: '#1D4ED8',
              glow: 'rgba(56,189,248,0.58)',
              ribbonFrom: '#1D4ED8',
              ribbonTo: '#38BDF8',
              crownGem: '#38BDF8',
              label: 'TOP 3',
            }
          : null;

  const gradId = `goldBaroque-${resolvedTop ?? 'std'}-${size}`;

  return (
    <div className={`relative ${sizeClass} mx-auto flex items-center justify-center select-none`}>
      {/* Ambient Royal Glow */}
      <div
        className="absolute inset-0 rounded-2xl blur-md opacity-50 pointer-events-none"
        style={{
          background: wingColors
            ? `radial-gradient(circle, ${wingColors.glow} 0%, rgba(250,204,21,0.32) 65%, transparent 100%)`
            : `radial-gradient(circle, ${accentFrom}70 0%, ${accentTo}30 70%, transparent 100%)`,
        }}
      />

      {/* Full-Bleed Inner Portrait / Emblem Square */}
      <div
        className={`absolute ${innerInset} overflow-hidden flex items-center justify-center bg-[#140E1E] border border-[#FDE047]/70 shadow-inner`}
        style={{
          background: imageUrl
            ? '#120D1B'
            : `radial-gradient(circle at 50% 30%, ${accentFrom}88 0%, ${accentTo}AA 62%, #0E0916 100%)`,
        }}
      >
        {imageUrl ? (
          <>
            <img
              src={imageUrl}
              alt={name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top scale-[1.03]"
              loading="lazy"
            />
            {/* Subtle glossy top sheen & bottom depth scrim so plaque pops cleanly */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, transparent 26%, transparent 72%, rgba(0,0,0,0.34) 100%)',
              }}
            />
          </>
        ) : (
          <span
            className={
              size === 'xl'
                ? 'text-7xl leading-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]'
                : size === 'lg'
                  ? 'text-4xl leading-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]'
                  : size === 'sm'
                    ? 'text-2xl leading-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]'
                    : 'text-3xl leading-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.75)]'
            }
          >
            {emblem}
          </span>
        )}
      </div>

      {/* Baroque Golden Filigree Frame SVG hugging the full-bleed portrait tightly */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.78)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="32%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#FFF7C2" />
            <stop offset="80%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#FDE047" />
          </linearGradient>
        </defs>

        {/* Outer ornate rounded frame stretched close to edges */}
        <rect
          x="4.5"
          y="5.5"
          width="91"
          height="89"
          rx="13.5"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="3.8"
        />
        <rect
          x="7.5"
          y="8.5"
          width="85"
          height="83"
          rx="11"
          fill="none"
          stroke="#FEF9C3"
          strokeWidth="0.9"
          strokeOpacity="0.65"
        />

        {/* Ornate Baroque Corner Flourishes (4 corners) */}
        <path
          d="M2.5 22 C2 10, 10 2.5, 23 4 C15 7, 10.5 11.5, 8.5 19.5 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M97.5 22 C98 10, 90 2.5, 77 4 C85 7, 89.5 11.5, 91.5 19.5 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M2.5 78 C2 90, 10 97.5, 23 96 C15 93, 10.5 88.5, 8.5 80.5 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M97.5 78 C98 90, 90 97.5, 77 96 C85 93, 89.5 88.5, 91.5 80.5 Z"
          fill={`url(#${gradId})`}
        />

        {/* Side leaf scrollwork */}
        <path d="M1.5 44 Q6.5 50 1.5 56 Q7.5 52 7.5 50 Q7.5 48 1.5 44 Z" fill="#FDE047" />
        <path d="M98.5 44 Q93.5 50 98.5 56 Q92.5 52 92.5 50 Q92.5 48 98.5 44 Z" fill="#FDE047" />

        {/* Top Crown Crest for TOP 1 / 2 / 3 (or Golden Diamond Crest for Slots 4-20) */}
        {wingColors ? (
          <g>
            {/* Crown silhouette at top center */}
            <path
              d="M34 9.5 L38 1.5 L45 6 L50 0.5 L55 6 L62 1.5 L66 9.5 Z"
              fill={`url(#${gradId})`}
              stroke="#78350F"
              strokeWidth="0.9"
            />
            <circle cx="50" cy="5.5" r="2.2" fill={wingColors.crownGem} />

            {/* Left Sweeping Metallic Wing */}
            <path
              d="M9 59 C0.5 61, 0.5 74, 9 82 C5.5 78, 7.5 73, 13.5 72 C4 78, 7.5 87, 21 91 C15 86, 16 81, 23.5 80 Z"
              fill={wingColors.primary}
              stroke="#FEF08A"
              strokeWidth="1.05"
            />
            {/* Right Sweeping Metallic Wing */}
            <path
              d="M91 59 C99.5 61, 99.5 74, 91 82 C94.5 78, 92.5 73, 86.5 72 C96 78, 92.5 87, 79 91 C85 86, 84 81, 76.5 80 Z"
              fill={wingColors.primary}
              stroke="#FEF08A"
              strokeWidth="1.05"
            />
          </g>
        ) : (
          <g>
            {/* Golden filigree center top & bottom jewel */}
            <polygon points="50,1.5 55,7 50,12 45,7" fill="#FEF08A" stroke="#B45309" strokeWidth="0.9" />
            <polygon points="50,88 54,93 50,98 46,93" fill="#FEF08A" stroke="#B45309" strokeWidth="0.9" />
          </g>
        )}
      </svg>

      {/* TOP 1 / TOP 2 / TOP 3 Metallic Bottom Plaque */}
      {wingColors && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 rounded-full border border-[#FEF08A] shadow-[0_2px_8px_rgba(0,0,0,0.88)] whitespace-nowrap ${
            size === 'xl'
              ? '-bottom-2.5 px-4 py-1'
              : size === 'lg'
                ? '-bottom-1.5 px-2.5 py-[1.5px]'
                : '-bottom-1 px-2 py-[1px]'
          }`}
          style={{
            background: `linear-gradient(90deg, ${wingColors.ribbonFrom} 0%, ${wingColors.ribbonTo} 50%, ${wingColors.ribbonFrom} 100%)`,
          }}
        >
          <span
            className={`block font-black tracking-wider text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] leading-tight ${
              size === 'xl' ? 'text-xs' : size === 'lg' ? 'text-[9px]' : 'text-[8px]'
            }`}
          >
            {wingColors.label}
          </span>
        </div>
      )}

      {/* Subtle 10s Video Play Indicator on Top-Right when custom video is attached */}
      {hasVideo && (
        <span
          className={`absolute rounded bg-black/90 border border-[#FDE047]/85 text-[#FDE047] font-mono font-black leading-none shadow ${
            size === 'xl'
              ? '-top-2 -right-2 px-2 py-1 text-xs'
              : size === 'lg'
                ? '-top-1 -right-1 px-1.5 py-[2px] text-[8px]'
                : '-top-1 -right-1 px-1 py-[1px] text-[7px]'
          }`}
        >
          {Math.max(10, durationSec ?? 10)}s▶
        </span>
      )}
    </div>
  );
}
