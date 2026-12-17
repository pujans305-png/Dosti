import { useState } from 'react';
import { YARI_ASSETS } from '../lib/assets';

interface YariLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  xs: {
    box: 'w-8 h-8 rounded-xl',
    title: 'text-base',
    subtitle: 'text-[10px]',
    gap: 'gap-2',
  },
  sm: {
    box: 'w-9 h-9 rounded-xl',
    title: 'text-lg',
    subtitle: 'text-[11px]',
    gap: 'gap-2.5',
  },
  md: {
    box: 'w-11 h-11 rounded-2xl',
    title: 'text-xl',
    subtitle: 'text-[11px]',
    gap: 'gap-3',
  },
  lg: {
    box: 'w-14 h-14 rounded-2xl',
    title: 'text-2xl',
    subtitle: 'text-xs',
    gap: 'gap-3.5',
  },
  xl: {
    box: 'w-20 h-20 rounded-3xl',
    title: 'text-3xl',
    subtitle: 'text-xs',
    gap: 'gap-4',
  },
} as const;

export function YariLogo({
  size = 'md',
  showWordmark = false,
  subtitle,
  className = '',
}: YariLogoProps) {
  const [imgError, setImgError] = useState(false);
  const spec = SIZE_MAP[size];

  return (
    <div className={`inline-flex items-center ${spec.gap} ${className}`}>
      <div
        className={`${spec.box} relative overflow-hidden shrink-0 border border-[#F3D27A]/55 bg-[#1B0936] shadow-[0_6px_22px_rgba(124,58,237,0.38),0_0_0_1px_rgba(243,210,122,0.18)_inset]`}
      >
        {!imgError ? (
          <img
            src={YARI_ASSETS.logo}
            alt="DOSTI Brand Logo"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover select-none"
          />
        ) : (
          <svg
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
            aria-label="DOSTI"
          >
            <defs>
              <radialGradient id="dostiBgGrad" cx="50%" cy="22%" r="85%">
                <stop offset="0%" stopColor="#3B1070" />
                <stop offset="100%" stopColor="#090414" />
              </radialGradient>
              <linearGradient id="dostiGoldGrad" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFF2B8" />
                <stop offset="45%" stopColor="#F3C969" />
                <stop offset="100%" stopColor="#B8731E" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" fill="url(#dostiBgGrad)" />
            <path
              d="M19 14H34C44.5 14 51 21 51 32C51 43 44.5 50 34 50H19V14ZM27 21V43H33.5C39.5 43 43 38.8 43 32C43 25.2 39.5 21 33.5 21H27Z"
              fill="url(#dostiGoldGrad)"
            />
            <rect x="29" y="25" width="8" height="14" rx="4" fill="#180832" stroke="url(#dostiGoldGrad)" strokeWidth="2" />
            <path d="M12 24C8.5 29 8.5 36 12 41" stroke="url(#dostiGoldGrad)" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M53 24C56.5 29 56.5 36 53 41" stroke="url(#dostiGoldGrad)" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        )}
      </div>

      {showWordmark && (
        <div className="min-w-0 leading-none">
          <span
            className={`${spec.title} font-extrabold tracking-[0.06em] bg-gradient-to-b from-[#FFF5C8] via-[#F3D27A] to-[#C88E2B] bg-clip-text text-transparent block`}
          >
            DOSTI
          </span>
          {subtitle && (
            <span className={`${spec.subtitle} text-[#A79BC2] font-medium block mt-1 tracking-wide`}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
