import React, { useId } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import type { StoreEntryItem } from '../lib/storeCatalog';
import { getRarityBadgeStyle, getStarsForRarity } from '../lib/storeCatalog';
import {
  getSvipBadgeClass,
  getSvipIdChipClass,
  getSvipIdClass,
  getSvipNameClass,
  YARI_ASSETS,
} from '../lib/assets';
import { useTransparentCrestSrc } from '../lib/crestTransparency';
import { formatDisplayId } from '../lib/crypto';
import type { AvatarFrameKey } from '../types/yari';
import { GoldStarRating } from './StoreArtwork';
import { UserAvatar } from './UserAvatar';

const SVIP_GUARDIAN_RIDE_IMAGES: Partial<Record<StoreEntryItem['artType'], string>> = {
  vip_plus_steed: YARI_ASSETS.svip.vipPlus,
  wolf: YARI_ASSETS.svip.guardians[1],
  svip_leopard: YARI_ASSETS.svip.guardians[2],
  svip_bear: YARI_ASSETS.svip.guardians[3],
  svip_lion: YARI_ASSETS.svip.guardians[4],
  dragon: YARI_ASSETS.svip.guardians[5],
  svip_gorilla: YARI_ASSETS.svip.guardians[6],
  svip_elephant: YARI_ASSETS.svip.guardians[7],
  svip_fire_dragon: YARI_ASSETS.svip.guardians[8],
  svip_sovereign_knight: YARI_ASSETS.svip.guardians[9],
};

function TransparentGuardianRideImg({
  src,
  className,
}: {
  src: string;
  className: string;
}) {
  const { resolvedSrc, isTransparentReady } = useTransparentCrestSrc(src);
  return (
    <img
      src={resolvedSrc}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      draggable={false}
      className={`${className} object-contain ${
        isTransparentReady
          ? 'drop-shadow-[0_12px_24px_rgba(0,0,0,0.6)]'
          : 'mix-blend-screen'
      }`}
    />
  );
}

export function EntryRideArtwork({
  artType,
  accentHex,
  secondaryHex,
  customImageUrl,
  className = 'w-16 h-16',
}: {
  artType: StoreEntryItem['artType'];
  accentHex: string;
  secondaryHex: string;
  customImageUrl?: string;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `ride-${artType}-${uid}`;
  const grad2 = `ride2-${artType}-${uid}`;

  const isSafeImg =
    typeof customImageUrl === 'string' &&
    (customImageUrl.startsWith('https://') ||
      customImageUrl.startsWith('http://') ||
      customImageUrl.startsWith('/'));

  if (isSafeImg) {
    return (
      <img
        src={customImageUrl}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className={`${className} object-contain rounded-xl`}
      />
    );
  }

  const guardianCrestImg = SVIP_GUARDIAN_RIDE_IMAGES[artType];
  if (guardianCrestImg) {
    return <TransparentGuardianRideImg src={guardianCrestImg} className={className} />;
  }

  switch (artType) {
    case 'bull_racer':
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="44" x2="108" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF5F6D" />
              <stop offset="45%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
            <linearGradient id={grad2} x1="40" y1="10" x2="80" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
          </defs>
          {/* Red Underglow Shadow */}
          <ellipse cx="60" cy="86" rx="46" ry="7" fill="#EF4444" opacity="0.35" />
          {/* Cute Cool Bull Driver */}
          <path d="M40 17 C33 11 30 18 38 24 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="1.2" />
          <path d="M80 17 C87 11 90 18 82 24 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="1.2" />
          <ellipse cx="35" cy="27" rx="6" ry="3.5" fill="#F8FAFC" stroke="#1E293B" strokeWidth="1.2" />
          <ellipse cx="85" cy="27" rx="6" ry="3.5" fill="#F8FAFC" stroke="#1E293B" strokeWidth="1.2" />
          <ellipse cx="60" cy="34" rx="22" ry="18" fill={`url(#${grad2})`} stroke="#CBD5E1" strokeWidth="1.5" />
          {/* Cow Spot */}
          <path d="M44 21 C50 18 55 24 48 29 C43 31 40 25 44 21 Z" fill="#1E293B" />
          {/* Cool Sunglasses */}
          <rect x="43" y="27" width="15" height="9" rx="3.5" fill="#0F172A" stroke="#FACC15" strokeWidth="1.4" />
          <rect x="62" y="27" width="15" height="9" rx="3.5" fill="#0F172A" stroke="#FACC15" strokeWidth="1.4" />
          <line x1="58" y1="30" x2="62" y2="30" stroke="#FACC15" strokeWidth="1.8" />
          <path d="M46 30 L52 33 M65 30 L71 33" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.7" strokeLinecap="round" />
          {/* Snout & Smile */}
          <ellipse cx="60" cy="43" rx="12" ry="7" fill="#FECDD3" stroke="#FB7185" strokeWidth="1.2" />
          <circle cx="56" cy="42" r="1.5" fill="#881337" />
          <circle cx="64" cy="42" r="1.5" fill="#881337" />
          <path d="M55 46 Q60 49 65 46" stroke="#881337" strokeWidth="1.4" strokeLinecap="round" />
          {/* Glossy Red Convertible Sports Car */}
          <path
            d="M12 66 C14 52 28 48 44 48 H76 C92 48 106 52 108 66 L110 75 Q110 82 100 82 H20 Q10 82 10 75 Z"
            fill={`url(#${gradId})`}
            stroke="#FCA5A5"
            strokeWidth="1.8"
          />
          {/* Windshield Glint */}
          <path d="M32 50 H88 L82 57 H38 Z" fill="#0F172A" opacity="0.78" />
          <path d="M40 52 L56 52 L52 55 H39 Z" fill="#38BDF8" opacity="0.5" />
          {/* Front Grille */}
          <rect x="40" y="69" width="40" height="8" rx="4" fill="#18181B" stroke="#7F1D1D" strokeWidth="1.4" />
          <path d="M46 73 H74" stroke="#FACC15" strokeWidth="1.4" strokeDasharray="4 3" />
          {/* Glowing Headlights */}
          <ellipse cx="24" cy="64" rx="7.5" ry="4.5" fill="#FEF9C3" stroke="#FDE047" strokeWidth="1.5" />
          <ellipse cx="96" cy="64" rx="7.5" ry="4.5" fill="#FEF9C3" stroke="#FDE047" strokeWidth="1.5" />
          {/* Tires */}
          <rect x="14" y="78" width="15" height="9" rx="3" fill="#0F172A" />
          <rect x="91" y="78" width="15" height="9" rx="3" fill="#0F172A" />
        </svg>
      );

    case 'bull_buddies':
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <ellipse cx="60" cy="86" rx="44" ry="7" fill="#F59E0B" opacity="0.28" />
          {/* Left Buddy Bull */}
          <g transform="translate(8, 22) scale(0.68)">
            <ellipse cx="32" cy="48" rx="20" ry="22" fill="#F8FAFC" stroke="#334155" strokeWidth="2" />
            <path d="M16 26 C10 18 8 28 16 32 Z M48 26 C54 18 56 28 48 32 Z" fill="#FDE68A" />
            <circle cx="24" cy="44" r="3" fill="#0F172A" />
            <circle cx="40" cy="44" r="3" fill="#0F172A" />
            <ellipse cx="32" cy="54" rx="11" ry="7" fill="#FECDD3" />
            <path d="M16 66 L32 76 L48 66 Z" fill="#EF4444" />
          </g>
          {/* Right Buddy Bull */}
          <g transform="translate(68, 22) scale(0.68)">
            <ellipse cx="32" cy="48" rx="20" ry="22" fill="#451A03" stroke="#78350F" strokeWidth="2" />
            <path d="M16 26 C10 18 8 28 16 32 Z M48 26 C54 18 56 28 48 32 Z" fill="#FEF08A" />
            <circle cx="24" cy="44" r="3" fill="#FFFBEB" />
            <circle cx="40" cy="44" r="3" fill="#FFFBEB" />
            <ellipse cx="32" cy="54" rx="11" ry="7" fill="#D97706" />
            <path d="M16 66 L32 76 L48 66 Z" fill="#FACC15" />
          </g>
          {/* Center Hero Fluffy Highland Bull */}
          <path d="M36 24 C26 14 25 28 36 33 Z M84 24 C94 14 95 28 84 33 Z" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.4" />
          <ellipse cx="60" cy="50" rx="25" ry="26" fill="#D97706" stroke="#FDE68A" strokeWidth="1.8" />
          <path d="M40 34 Q50 22 60 32 Q70 22 80 34 Q72 42 60 39 Q48 42 40 34 Z" fill="#F59E0B" />
          <circle cx="51" cy="47" r="3.2" fill="#0F172A" />
          <circle cx="69" cy="47" r="3.2" fill="#0F172A" />
          <circle cx="52" cy="46" r="1.1" fill="#FFF" />
          <circle cx="70" cy="46" r="1.1" fill="#FFF" />
          <ellipse cx="60" cy="58" rx="13" ry="8" fill="#FDBA74" />
          <circle cx="56" cy="57" r="1.6" fill="#7C2D12" />
          <circle cx="64" cy="57" r="1.6" fill="#7C2D12" />
          {/* Royal Blue Party Bandana */}
          <path d="M40 69 L60 85 L80 69 Z" fill="#4F46E5" stroke="#A5B4FC" strokeWidth="1.5" />
          <circle cx="60" cy="75" r="2.2" fill="#FEF08A" />
        </svg>
      );

    case 'hell_rider':
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="16" x2="108" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#DC2626" />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="86" rx="46" ry="7" fill="#F97316" opacity="0.4" />
          {/* Blazing Exhaust Flames */}
          <path d="M8 62 C18 46 28 50 34 38 C32 54 24 68 10 74 Z" fill="#FACC15" opacity="0.88" />
          <path d="M16 48 C26 30 42 26 52 20 C46 34 40 46 24 56 Z" fill="#F97316" opacity="0.78" />
          {/* Superbike Chassis */}
          <path d="M26 66 L44 40 L72 34 L94 52 L82 68 H36 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Handlebars & Glowing Headlight */}
          <path d="M72 34 L82 24 L92 26" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="93" cy="44" r="5" fill="#FFFBEB" stroke="#FDE047" strokeWidth="2" />
          {/* Twin Fiery Wheels */}
          <circle cx="30" cy="70" r="14" fill="#18181B" stroke={`url(#${gradId})`} strokeWidth="4.5" />
          <circle cx="30" cy="70" r="5" fill="#FEF08A" />
          <circle cx="88" cy="70" r="14" fill="#18181B" stroke={`url(#${gradId})`} strokeWidth="4.5" />
          <circle cx="88" cy="70" r="5" fill="#FEF08A" />
        </svg>
      );

    case 'star_fighter':
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="10" y1="12" x2="110" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="45%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
          </defs>
          {/* Twin Plasma Jet Trails */}
          <path d="M8 78 L34 62 L28 74 Z" fill="#38BDF8" opacity="0.85" />
          <path d="M20 88 L46 72 L38 84 Z" fill="#FEF08A" opacity="0.85" />
          {/* Delta Wings */}
          <path d="M26 42 L68 28 L108 16 L84 52 L98 74 L58 64 L26 78 L42 54 Z" fill={`url(#${gradId})`} stroke="#BAE6FD" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Gold Trim & Cockpit */}
          <path d="M56 42 L84 26 L74 48 Z" fill="#0F172A" stroke="#FACC15" strokeWidth="1.8" />
          <path d="M40 50 L62 40" stroke="#FACC15" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="94" cy="24" r="3" fill="#FFFBEB" />
        </svg>
      );

    case 'panda_racer':
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <ellipse cx="60" cy="86" rx="46" ry="7" fill="#EF4444" opacity="0.3" />
          {/* Cute Panda Driver */}
          <circle cx="48" cy="24" r="6" fill="#0F172A" />
          <circle cx="72" cy="24" r="6" fill="#0F172A" />
          <ellipse cx="60" cy="36" rx="18" ry="15" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
          <ellipse cx="52" cy="35" rx="5" ry="4" fill="#0F172A" />
          <ellipse cx="68" cy="35" rx="5" ry="4" fill="#0F172A" />
          <circle cx="53" cy="34" r="1.5" fill="#FFF" />
          <circle cx="69" cy="34" r="1.5" fill="#FFF" />
          <ellipse cx="60" cy="40" rx="3" ry="2" fill="#0F172A" />
          {/* White & Red GT Track Supercar */}
          <path d="M12 66 L26 48 H94 L108 66 L106 78 H14 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.8" />
          <path d="M26 48 L42 64 H78 L94 48" fill="#EF4444" />
          <path d="M14 66 H106 L102 74 H18 Z" fill="#1E293B" />
          <ellipse cx="26" cy="61" rx="6" ry="3.5" fill="#38BDF8" />
          <ellipse cx="94" cy="61" rx="6" ry="3.5" fill="#38BDF8" />
          <circle cx="30" cy="78" r="9" fill="#0F172A" stroke="#EF4444" strokeWidth="3" />
          <circle cx="90" cy="78" r="9" fill="#0F172A" stroke="#EF4444" strokeWidth="3" />
        </svg>
      );

    case 'tuk_tuk':
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <ellipse cx="60" cy="88" rx="40" ry="6" fill="#16A34A" opacity="0.35" />
          {/* Yellow Roof Canopy */}
          <path d="M30 24 Q60 14 90 24 L94 46 H26 Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="1.8" />
          {/* Windshield */}
          <rect x="33" y="28" width="54" height="18" rx="4" fill="#0F172A" stroke="#FDE047" strokeWidth="1.5" />
          <path d="M38 32 L54 32 L48 42 H36 Z" fill="#38BDF8" opacity="0.35" />
          {/* Iconic Green Auto Body */}
          <path d="M24 46 H96 L100 76 H20 Z" fill="#16A34A" stroke="#86EFAC" strokeWidth="1.8" />
          {/* Yellow Waist Stripe */}
          <rect x="23" y="54" width="74" height="6" fill="#FACC15" />
          {/* Glowing Front Headlight & Chrome Bumper */}
          <circle cx="60" cy="64" r="7" fill="#FEF9C3" stroke="#FACC15" strokeWidth="2.5" />
          <rect x="26" y="75" width="68" height="4" rx="2" fill="#E2E8F0" />
          {/* Wheels */}
          <rect x="26" y="79" width="12" height="10" rx="3" fill="#0F172A" />
          <rect x="54" y="79" width="12" height="10" rx="3" fill="#0F172A" />
          <rect x="82" y="79" width="12" height="10" rx="3" fill="#0F172A" />
        </svg>
      );

    case 'blue_sports_car':
    case 'sports_car': {
      const isBlue = artType === 'blue_sports_car';
      const c1 = isBlue ? '#60A5FA' : '#FEF08A';
      const c2 = isBlue ? '#2563EB' : '#F97316';
      const c3 = isBlue ? '#1E3A8A' : '#B91C1C';
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="10" y1="30" x2="110" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={c1} />
              <stop offset="50%" stopColor={c2} />
              <stop offset="100%" stopColor={c3} />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="84" rx="48" ry="7" fill={c2} opacity="0.4" />
          {/* Aerodynamic Supercar Silhouette */}
          <path d="M10 66 L28 44 Q50 32 82 36 L106 52 L112 68 Q112 76 102 76 H16 Q8 76 10 66 Z" fill={`url(#${gradId})`} stroke="#FFFFFF" strokeWidth="1.6" />
          {/* Tinted Cabin */}
          <path d="M36 46 Q56 38 78 42 L92 52 H34 Z" fill="#0F172A" opacity="0.88" />
          <path d="M44 45 L66 43 L74 49 H42 Z" fill="#7DD3FC" opacity="0.45" />
          {/* Aggressive Headlight & Speed Intake */}
          <path d="M96 56 L108 58 L104 64 L92 61 Z" fill="#FEF9C3" />
          <path d="M42 62 H74 L68 68 H46 Z" fill="#0F172A" opacity="0.55" />
          {/* Alloy Wheels */}
          <circle cx="31" cy="74" r="11" fill="#0F172A" stroke={c1} strokeWidth="3.2" />
          <circle cx="31" cy="74" r="4" fill="#E2E8F0" />
          <circle cx="89" cy="74" r="11" fill="#0F172A" stroke={c1} strokeWidth="3.2" />
          <circle cx="89" cy="74" r="4" fill="#E2E8F0" />
        </svg>
      );
    }

    case 'motorcycle':
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="15" y1="20" x2="105" y2="85" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="86" rx="44" ry="6" fill="#FACC15" opacity="0.35" />
          <path d="M24 68 L48 44 L76 38 L92 66" stroke={`url(#${gradId})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M42 46 Q58 34 74 42 L68 58 H44 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="1.6" />
          <path d="M68 38 L78 24 L88 26" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="88" cy="40" r="5" fill="#FEF9C3" stroke="#F59E0B" strokeWidth="1.6" />
          <circle cx="28" cy="72" r="13" fill="#18181B" stroke="#FACC15" strokeWidth="4" />
          <circle cx="90" cy="72" r="13" fill="#18181B" stroke="#FACC15" strokeWidth="4" />
          <circle cx="28" cy="72" r="4" fill="#FEF08A" />
          <circle cx="90" cy="72" r="4" fill="#FEF08A" />
        </svg>
      );

    case 'lightning_blade':
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="10" y1="20" x2="110" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          <path d="M8 58 L46 32 L112 22 L88 52 L106 64 L52 76 L16 74 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M28 56 L78 38 L66 56 Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
          <path d="M12 40 L28 34 L22 44 L36 38" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'elephant_jet':
    case 'duck_float':
    case 'sweet_corgi': {
      const mainFill =
        artType === 'elephant_jet' ? '#38BDF8' : artType === 'duck_float' ? '#FACC15' : '#FB923C';
      return (
        <svg viewBox="0 0 120 100" fill="none" className={className} aria-hidden="true">
          <ellipse cx="60" cy="84" rx="44" ry="7" fill={mainFill} opacity="0.32" />
          {/* Cute Mascot Head */}
          <circle cx="60" cy="36" r="18" fill={mainFill} stroke="#FFFBEB" strokeWidth="1.8" />
          <circle cx="42" cy="34" r="9" fill={mainFill} opacity="0.88" />
          <circle cx="78" cy="34" r="9" fill={mainFill} opacity="0.88" />
          <circle cx="53" cy="34" r="2.8" fill="#0F172A" />
          <circle cx="67" cy="34" r="2.8" fill="#0F172A" />
          <circle cx="54" cy="33" r="1" fill="#FFF" />
          <circle cx="68" cy="33" r="1" fill="#FFF" />
          <path d="M55 41 Q60 46 65 41" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
          {/* Glossy Craft Base */}
          <path d="M16 62 Q60 48 104 62 L94 78 H26 Z" fill="#FFFFFF" stroke={mainFill} strokeWidth="2.5" />
          <path d="M14 78 Q38 70 60 78 T106 78" stroke="#7DD3FC" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    }

    case 'dragon':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="8" y1="8" x2="88" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M12 58 C10 34 26 20 44 26 C34 32 32 42 36 52 L12 58 Z" fill={`url(#${gradId})`} opacity="0.9" />
          <path d="M84 58 C86 34 70 20 52 26 C62 32 64 42 60 52 L84 58 Z" fill={`url(#${gradId})`} opacity="0.9" />
          <path d="M35 20 L42 34 L48 28 L54 34 L61 20 L58 38 L66 52 L48 76 L30 52 L38 38 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="42" cy="48" r="3" fill="#FFFBEB" />
          <circle cx="54" cy="48" r="3" fill="#FFFBEB" />
          <path d="M48 12 L52 24 L48 21 L44 24 Z" fill="#FEF08A" />
          <path d="M36 66 Q48 82 60 66" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'chariot':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="10" y1="14" x2="86" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="50%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M8 46 Q20 20 42 34 Q28 42 26 54 Z" fill={`url(#${gradId})`} />
          <path d="M88 46 Q76 20 54 34 Q68 42 70 54 Z" fill={`url(#${gradId})`} />
          <path d="M26 42 H70 L64 66 H32 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="2" />
          <path d="M36 42 L48 24 L60 42" fill="#FEF08A" opacity="0.9" />
          <circle cx="34" cy="70" r="10" stroke="#FEF08A" strokeWidth="3" fill="#451A03" />
          <circle cx="62" cy="70" r="10" stroke="#FEF08A" strokeWidth="3" fill="#451A03" />
          <circle cx="34" cy="70" r="3" fill="#FFFBEB" />
          <circle cx="62" cy="70" r="3" fill="#FFFBEB" />
        </svg>
      );

    case 'supercar':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="6" y1="30" x2="90" y2="70" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="45%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M6 42 H22 M4 52 H16 M8 62 H20" stroke={accentHex} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M16 58 L28 40 Q42 32 62 36 L82 48 L88 58 Q88 64 80 64 H18 Q12 64 16 58 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="2" />
          <path d="M34 42 L56 40 L68 48 H36 Z" fill="#0F172A" opacity="0.8" />
          <circle cx="30" cy="64" r="9" fill="#0B1120" stroke={accentHex} strokeWidth="3" />
          <circle cx="68" cy="64" r="9" fill="#0B1120" stroke={accentHex} strokeWidth="3" />
          <circle cx="30" cy="64" r="3" fill="#FFFBEB" />
          <circle cx="68" cy="64" r="3" fill="#FFFBEB" />
        </svg>
      );

    case 'pegasus':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="12" x2="84" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M12 24 C32 22 46 34 48 52 C34 54 20 46 12 24 Z" fill={`url(#${gradId})`} stroke="#FFF" strokeWidth="1.6" />
          <path d="M84 24 C64 22 50 34 48 52 C62 54 76 46 84 24 Z" fill={`url(#${gradId})`} stroke="#FFF" strokeWidth="1.6" />
          <ellipse cx="48" cy="22" rx="16" ry="5" stroke="#FEF08A" strokeWidth="2.5" />
          <path d="M48 34 L56 56 L48 78 L40 56 Z" fill="#FFF" opacity="0.92" />
          <circle cx="48" cy="54" r="5" fill={accentHex} />
        </svg>
      );

    case 'yacht':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="10" y1="20" x2="86" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="50%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M30 48 L44 30 H66 L74 48 Z" fill="#FFFFFF" opacity="0.95" />
          <rect x="46" y="36" width="18" height="6" rx="3" fill={secondaryHex} />
          <path d="M12 50 H84 L74 68 H22 Z" fill={`url(#${gradId})`} stroke="#E0F2FE" strokeWidth="2" />
          <path d="M10 74 Q24 68 38 74 T66 74 T86 74" stroke="#7DD3FC" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'wolf':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="14" y1="12" x2="82" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EFF6FF" />
              <stop offset="50%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M18 22 L12 44 L22 44 L16 66" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M78 22 L84 44 L74 44 L80 66" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M28 18 L40 34 H56 L68 18 L72 48 L48 80 L24 48 Z" fill={`url(#${gradId})`} stroke="#DBEAFE" strokeWidth="2" strokeLinejoin="round" />
          <path d="M36 48 L43 52 M60 48 L53 52" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
          <polygon points="48,60 43,66 53,66" fill="#0F172A" />
        </svg>
      );

    case 'jet':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="10" y1="10" x2="86" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="50%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M84 18 L56 44 L70 76 L58 80 L44 54 L26 62 L24 74 L16 70 L20 56 L10 46 L22 42 L34 46 L48 34 L22 22 L28 14 L56 28 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="68" cy="30" r="3" fill="#FFFBEB" />
        </svg>
      );

    case 'svip_leopard':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="20" x2="84" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F3E8FF" />
              <stop offset="48%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M12 66 Q30 56 46 66 Q66 76 86 64" stroke="#E9D5FF" strokeWidth="2.5" strokeOpacity="0.45" strokeLinecap="round" />
          <path d="M18 54 C24 38 42 32 58 34 L68 24 L74 34 C80 38 82 46 76 54 L66 56 L72 72 H61 L56 58 L38 60 L30 74 H20 L26 56 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="42" cy="44" r="2.6" fill="#3B0764" />
          <circle cx="51" cy="47" r="2.2" fill="#3B0764" />
          <circle cx="34" cy="49" r="2.2" fill="#3B0764" />
          <circle cx="69" cy="37" r="2.5" fill="#FDE047" />
        </svg>
      );

    case 'svip_bear':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="14" y1="18" x2="82" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F0F9FF" />
              <stop offset="50%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <polygon points="10,74 28,60 48,66 72,56 88,74" fill="#0369A1" fillOpacity="0.55" stroke="#BAE6FD" strokeWidth="1.4" />
          <path d="M22 68 L28 42 C32 30 44 26 56 26 L68 20 L74 28 C82 32 84 42 78 52 L74 70 H62 L60 56 H38 L34 70 H22 Z" fill={`url(#${gradId})`} stroke="#E0F2FE" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="71" cy="35" r="2.4" fill="#0C4A6E" />
          <path d="M50 26 L56 14 L62 24" stroke="#E0F2FE" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'svip_lion':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="14" x2="84" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M16 70 Q48 58 80 70" stroke="#FDE047" strokeWidth="3" strokeOpacity="0.5" strokeLinecap="round" />
          <path d="M20 56 C24 38 40 30 56 32 L64 20 L74 26 L82 40 L74 52 L76 72 H63 L58 58 H38 L32 72 H20 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="2" strokeLinejoin="round" />
          <path d="M50 26 C44 36 46 48 56 54 C64 46 66 36 60 24" stroke="#7F1D1D" strokeWidth="3" strokeLinecap="round" />
          <circle cx="70" cy="36" r="2.6" fill="#FFFBEB" />
        </svg>
      );

    case 'svip_gorilla':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="14" x2="84" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D1FAE5" />
              <stop offset="48%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <ellipse cx="48" cy="76" rx="34" ry="7" fill="#10B981" fillOpacity="0.35" />
          <path d="M22 72 L20 46 C22 30 34 20 48 20 C62 20 74 30 76 46 L74 72 H61 L58 56 H38 L35 72 Z" fill={`url(#${gradId})`} stroke="#ECFDF5" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M36 38 Q48 32 60 38 L57 52 Q48 56 39 52 Z" fill="#064E3B" stroke="#A7F3D0" strokeWidth="1.5" />
          <circle cx="42" cy="40" r="2.4" fill="#FEF08A" />
          <circle cx="54" cy="40" r="2.4" fill="#FEF08A" />
          <path d="M38 22 L44 13 L48 19 L52 13 L58 22 Z" fill="#FDE047" stroke="#FFFBEB" strokeWidth="1.2" />
        </svg>
      );

    case 'svip_elephant':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="16" x2="84" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EDE9FE" />
              <stop offset="50%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M18 56 C18 36 34 26 52 26 C68 26 76 36 76 48 C76 56 72 64 78 68 C82 70 84 64 82 58" fill={`url(#${gradId})`} stroke="#F5F3FF" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M22 52 V74 H34 V58 H54 V74 H66 V52" fill={`url(#${gradId})`} stroke="#F5F3FF" strokeWidth="2" />
          <path d="M64 46 C72 52 80 50 86 42" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="34" y="20" width="22" height="10" rx="3" fill="#FACC15" stroke="#FFFBEB" strokeWidth="1.4" />
          <circle cx="63" cy="37" r="2.4" fill="#FDE047" />
        </svg>
      );

    case 'svip_fire_dragon':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="10" y1="12" x2="86" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M12 42 C18 22 34 16 46 28 C38 38 30 46 20 52 Z" fill={`url(#${gradId})`} stroke="#FFF1F2" strokeWidth="1.6" />
          <path d="M84 42 C78 22 62 16 50 28 C58 38 66 46 76 52 Z" fill={`url(#${gradId})`} stroke="#FFF1F2" strokeWidth="1.6" />
          <path d="M32 72 C32 50 40 34 48 22 C56 34 64 50 64 72 L48 64 Z" fill={`url(#${gradId})`} stroke="#FEF08A" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="43" cy="36" r="2.4" fill="#FEF08A" />
          <circle cx="53" cy="36" r="2.4" fill="#FEF08A" />
          <path d="M40 76 L48 64 L56 76 L48 84 Z" fill="#F97316" />
        </svg>
      );

    case 'svip_sovereign_knight':
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="10" x2="84" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="48%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M30 22 L40 10 L48 18 L56 10 L66 22 Z" fill="#FEF08A" stroke="#FFFBEB" strokeWidth="1.6" />
          <path d="M26 30 H70 L66 64 L48 84 L30 64 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M48 32 V72 M36 48 H60" stroke="#7F1D1D" strokeWidth="4" strokeLinecap="round" />
          <circle cx="48" cy="48" r="5" fill="#FFFBEB" stroke="#DC2626" strokeWidth="2" />
        </svg>
      );

    case 'palace':
    default:
      return (
        <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="12" y1="12" x2="84" y2="84" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>
          <path d="M48 12 L52 24 H44 Z" fill="#FEF08A" />
          <path d="M28 48 C28 32 38 24 48 24 C58 24 68 32 68 48 Z" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="2" />
          <rect x="14" y="40" width="10" height="36" rx="3" fill={`url(#${gradId})`} />
          <rect x="72" y="40" width="10" height="36" rx="3" fill={`url(#${gradId})`} />
          <rect x="24" y="48" width="48" height="28" rx="4" fill={`url(#${gradId})`} stroke="#FFFBEB" strokeWidth="1.8" />
          <path d="M41 76 V60 Q48 52 55 60 V76 Z" fill="#4C0519" />
          <circle cx="19" cy="36" r="4" fill="#FEF08A" />
          <circle cx="77" cy="36" r="4" fill="#FEF08A" />
        </svg>
      );
  }
}

export function RoomEntryBanner({
  entry,
  userName,
  userAvatar,
  avatarFrame,
  vipTier = 0,
  level = 1,
  yariId = '',
}: {
  entry: StoreEntryItem | null;
  userName: string;
  userAvatar?: string;
  avatarFrame?: AvatarFrameKey;
  vipTier?: number;
  level?: number;
  yariId?: string;
}) {
  return (
    <AnimatePresence>
      {entry && (
        <motion.div
          key={`${entry.id}-${userName}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[80] pointer-events-none flex flex-col items-center justify-center overflow-hidden"
        >
          {/* Tier-Colored Radiant Stage Aura (keeps room colors alive without heavy black screen) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 44%, ${entry.glowRgba} 0%, rgba(12,8,26,0.28) 56%, rgba(7,6,11,0.42) 100%)`,
            }}
          />

          {/* Spinning Royal Spotlight Rays */}
          <div
            aria-hidden="true"
            className="svip-spin-slow absolute w-[480px] h-[480px] sm:w-[620px] sm:h-[620px] opacity-40 pointer-events-none"
            style={{
              background: `conic-gradient(from 0deg, transparent 0deg, ${entry.accentHex} 18deg, transparent 42deg, transparent 90deg, ${entry.secondaryHex} 112deg, transparent 140deg, transparent 180deg, ${entry.accentHex} 202deg, transparent 230deg, transparent 270deg, ${entry.secondaryHex} 292deg, transparent 320deg, transparent 360deg)`,
              maskImage: 'radial-gradient(circle, black 8%, transparent 66%)',
              WebkitMaskImage: 'radial-gradient(circle, black 8%, transparent 66%)',
            }}
          />

          {/* Twin Expanding Shockwave Rings */}
          <motion.div
            initial={{ scale: 0.25, opacity: 0.95 }}
            animate={{ scale: [0.25, 1.85], opacity: [0.95, 0] }}
            transition={{ duration: 1.25, ease: 'easeOut', repeat: 1 }}
            className="absolute w-64 h-64 rounded-full border-2"
            style={{ borderColor: entry.accentHex, boxShadow: `0 0 28px ${entry.accentHex}` }}
          />
          <motion.div
            initial={{ scale: 0.2, opacity: 0.85 }}
            animate={{ scale: [0.2, 2.25], opacity: [0.85, 0] }}
            transition={{ duration: 1.45, delay: 0.22, ease: 'easeOut', repeat: 1 }}
            className="absolute w-64 h-64 rounded-full border"
            style={{ borderColor: entry.secondaryHex }}
          />

          {/* Intense Energy Glow Pool */}
          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: [0.6, 1.3, 1.08], opacity: [0, 0.88, 0.65] }}
            exit={{ opacity: 0, scale: 1.45 }}
            transition={{ duration: 1.15 }}
            className="absolute w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] rounded-full blur-3xl"
            style={{ backgroundColor: entry.glowRgba }}
          />

          {/* Multi-Beam Speed Streaks */}
          <motion.div
            initial={{ x: '115%', opacity: 0 }}
            animate={{ x: '-115%', opacity: [0, 0.95, 0] }}
            transition={{ duration: 0.9, ease: 'easeOut', repeat: 2 }}
            className="absolute top-[36%] w-[85%] h-[3px] rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent, ${entry.accentHex}, #FFFBEB, transparent)`,
            }}
          />
          <motion.div
            initial={{ x: '-115%', opacity: 0 }}
            animate={{ x: '115%', opacity: [0, 0.85, 0] }}
            transition={{ duration: 0.95, delay: 0.18, ease: 'easeOut', repeat: 2 }}
            className="absolute top-[48%] w-[75%] h-[2.5px] rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent, #FEF08A, ${entry.secondaryHex}, transparent)`,
            }}
          />
          <motion.div
            initial={{ x: '120%', opacity: 0 }}
            animate={{ x: '-120%', opacity: [0, 0.8, 0] }}
            transition={{ duration: 0.85, delay: 0.3, ease: 'easeOut', repeat: 2 }}
            className="absolute top-[59%] w-[68%] h-[2px] rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent, ${entry.secondaryHex}, #FFFBEB, transparent)`,
            }}
          />

          {/* Center-Stage Power-Slam Guardian / Vehicle */}
          <motion.div
            initial={{ x: 240, y: 45, scale: 0.32, opacity: 0, rotate: -6 }}
            animate={{
              x: [240, -10, 4, 0],
              y: [45, -10, 2, 0],
              scale: [0.32, 1.22, 0.97, 1.04, 1],
              rotate: [-6, 3, -1, 0],
              opacity: [0, 1, 1, 1, 1],
            }}
            exit={{ x: -280, scale: 1.25, opacity: 0 }}
            transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center"
          >
            {/* Radiant Floor Pool */}
            <div
              className="absolute bottom-3 w-64 h-12 rounded-full blur-2xl opacity-85"
              style={{ backgroundColor: entry.accentHex }}
            />
            <motion.div
              animate={{ y: [0, -7, 0], scale: [1, 1.03, 1] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              className="relative"
            >
              <EntryRideArtwork
                artType={entry.artType}
                accentHex={entry.accentHex}
                secondaryHex={entry.secondaryHex}
                customImageUrl={entry.customImageUrl}
                className="w-64 h-56 sm:w-76 sm:h-64"
              />
            </motion.div>

            {/* Luxury Arrival Nameplate right under the Guardian / Vehicle */}
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={`mt-2 w-[92vw] max-w-sm rounded-2xl overflow-hidden border-2 ${entry.borderClass} bg-gradient-to-r ${entry.bannerGradient} px-3.5 py-2.5 flex items-center gap-3`}
              style={{ boxShadow: `0 16px 48px ${entry.glowRgba}` }}
            >
              <div
                aria-hidden="true"
                className="svip-shimmer-sweep absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none"
              />
              <div className="relative z-10 shrink-0">
                <UserAvatar
                  name={userName}
                  avatarUrl={userAvatar}
                  avatarFrame={avatarFrame}
                  vipTier={vipTier}
                  size="sm"
                />
              </div>

              <div className="min-w-0 flex-1 relative z-10">
                <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-black tracking-wider border ${
                      vipTier > 0 ? getSvipBadgeClass(vipTier) : getRarityBadgeStyle(entry.rarity)
                    }`}
                  >
                    {entry.name.toUpperCase()}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/30 border border-sky-300/40 text-[9px] font-mono font-bold text-sky-100">
                    Lv.{Math.max(1, Math.floor(level))}
                  </span>
                  {yariId && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${getSvipIdChipClass(
                        vipTier
                      )}`}
                    >
                      <span className={`selectable-id ${getSvipIdClass(vipTier, 'text-[#FEF08A]')}`}>
                        ID:{formatDisplayId(yariId)}
                      </span>
                    </span>
                  )}
                  <GoldStarRating stars={getStarsForRarity(entry.rarity, entry.stars)} />
                </div>
                <p className={`text-sm font-black truncate drop-shadow ${getSvipNameClass(vipTier, 'text-white')}`}>
                  {userName}
                </p>
                <p className="text-[11px] font-semibold text-white/95 truncate">
                  Entered the room · {entry.arrivalPhrase}
                </p>
              </div>
              <Sparkles className="w-4 h-4 text-[#FEF08A] shrink-0 relative z-10" />
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
