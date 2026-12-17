import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Crown,
  Feather,
  Flame,
  Gem,
  Globe2,
  Moon,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  getStoreFrameById,
  getUserDecoration,
  subscribeLiveStoreCatalog,
  subscribeUserDecorations,
} from '../lib/storeCatalog';
import type {
  AvatarCropConfig,
  AvatarFrameKey,
  FrameCustomConfig,
  FrameEffectType,
  MedalCustomConfig,
} from '../types/yari';
import { OrnateAvatarFrameSvg } from './StoreArtwork';

interface UserAvatarProps {
  uid?: string;
  name: string;
  avatarUrl?: string;
  vipTier?: number;
  avatarFrame?: AvatarFrameKey;
  roleLabelOverride?: string;
  avatarCrop?: AvatarCropConfig;
  frameCustom?: FrameCustomConfig;
  medalCustom?: MedalCustomConfig;
  showMedalOverlay?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  speakingLevel?: number;
  isOnline?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-8 h-8 text-xs',
  sm: 'w-10 h-10 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

interface FrameVisualSpec {
  ring: string;
  outerGradient?: string;
  glow?: string;
  badgeBorder?: string;
  badgeBg?: string;
  spinRing?: boolean;
}

const BUILTIN_FRAME_STYLES: Record<string, FrameVisualSpec> = {
  none: { ring: '' },
  gold: {
    ring: 'ring-[3px] ring-[#FACC15] ring-offset-2 ring-offset-[#120F1C]',
    outerGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#B45309]',
    glow: '0 0 20px rgba(250, 204, 21, 0.62)',
    badgeBorder: 'border-[#FDE047]',
    badgeBg: 'bg-[#2A1D08]',
    spinRing: true,
  },
  royal_purple: {
    ring: 'ring-[3px] ring-[#C084FC] ring-offset-2 ring-offset-[#120F1C]',
    outerGradient: 'from-[#F3E8FF] via-[#A855F7] to-[#5B21B6]',
    glow: '0 0 20px rgba(168, 85, 247, 0.62)',
    badgeBorder: 'border-[#D8B4FE]',
    badgeBg: 'bg-[#23103A]',
    spinRing: true,
  },
  sakura_angel: {
    ring: 'ring-[3px] ring-[#F472B6] ring-offset-2 ring-offset-[#1A0918]',
    outerGradient: 'from-[#FCE7F3] via-[#EC4899] to-[#BE185D]',
    glow: '0 0 22px rgba(244, 114, 182, 0.68)',
    badgeBorder: 'border-[#F9A8D4]',
    badgeBg: 'bg-[#331026]',
    spinRing: true,
  },
  diamond: {
    ring: 'ring-[3px] ring-[#38BDF8] ring-offset-2 ring-offset-[#091828]',
    outerGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#0284C7]',
    glow: '0 0 22px rgba(56, 189, 248, 0.68)',
    badgeBorder: 'border-[#7DD3FC]',
    badgeBg: 'bg-[#09253D]',
    spinRing: true,
  },
  cyber_neon: {
    ring: 'ring-[3px] ring-[#2DD4BF] ring-offset-2 ring-offset-[#06181A]',
    outerGradient: 'from-[#99F6E4] via-[#14B8A6] to-[#06B6D4]',
    glow: '0 0 24px rgba(45, 212, 191, 0.72)',
    badgeBorder: 'border-[#5EEAD4]',
    badgeBg: 'bg-[#072B2E]',
    spinRing: true,
  },
  flame: {
    ring: 'ring-[3px] ring-[#FB923C] ring-offset-2 ring-offset-[#1F0B0A]',
    outerGradient: 'from-[#FEF08A] via-[#F97316] to-[#DC2626]',
    glow: '0 0 24px rgba(249, 115, 22, 0.74)',
    badgeBorder: 'border-[#FDBA74]',
    badgeBg: 'bg-[#381408]',
    spinRing: true,
  },
  celestial_moon: {
    ring: 'ring-[3px] ring-[#A5B4FC] ring-offset-2 ring-offset-[#0F1028]',
    outerGradient: 'from-[#FEF08A] via-[#818CF8] to-[#312E81]',
    glow: '0 0 24px rgba(129, 140, 248, 0.74)',
    badgeBorder: 'border-[#C7D2FE]',
    badgeBg: 'bg-[#171940]',
    spinRing: true,
  },
  svip_dragon: {
    ring: 'ring-[3px] ring-[#F59E0B] ring-offset-2 ring-offset-[#2B0909]',
    outerGradient: 'from-[#FFFBEB] via-[#F59E0B] to-[#DC2626]',
    glow: '0 0 26px rgba(239, 68, 68, 0.82)',
    badgeBorder: 'border-[#FDE047]',
    badgeBg: 'bg-[#3D0D0D]',
    spinRing: true,
  },
  private_room_support: {
    ring: 'ring-[3px] ring-emerald-400 ring-offset-2 ring-offset-[#06241B]',
    outerGradient: 'from-[#6EE7B7] via-[#10B981] to-[#FACC15]',
    glow: '0 0 26px rgba(16, 185, 129, 0.82)',
    badgeBorder: 'border-emerald-300',
    badgeBg: 'bg-[#062E22]',
    spinRing: true,
  },
  private_official: {
    ring: 'ring-[3px] ring-[#FACC15] ring-offset-2 ring-offset-[#140E04]',
    outerGradient: 'from-[#FFFBEB] via-[#FACC15] to-[#B45309]',
    glow: '0 0 28px rgba(250, 204, 21, 0.85)',
    badgeBorder: 'border-[#FDE047]',
    badgeBg: 'bg-[#1D1305]',
    spinRing: true,
  },
  private_country_manager: {
    ring: 'ring-[3px] ring-[#F59E0B] ring-offset-2 ring-offset-[#2E0B12]',
    outerGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#E11D48]',
    glow: '0 0 28px rgba(245, 158, 11, 0.88)',
    badgeBorder: 'border-[#FDE047]',
    badgeBg: 'bg-[#3B0F17]',
    spinRing: true,
  },
  private_bd_manager: {
    ring: 'ring-[3px] ring-purple-400 ring-offset-2 ring-offset-[#1C0B33]',
    outerGradient: 'from-[#F3E8FF] via-[#A855F7] to-[#FACC15]',
    glow: '0 0 26px rgba(192, 132, 252, 0.82)',
    badgeBorder: 'border-purple-300',
    badgeBg: 'bg-[#251042]',
    spinRing: true,
  },
  private_agency_head: {
    ring: 'ring-[3px] ring-pink-400 ring-offset-2 ring-offset-[#2B0A22]',
    outerGradient: 'from-[#FCE7F3] via-[#EC4899] to-[#38BDF8]',
    glow: '0 0 26px rgba(244, 114, 182, 0.82)',
    badgeBorder: 'border-pink-300',
    badgeBg: 'bg-[#330F29]',
    spinRing: true,
  },
  private_super_admin: {
    ring: 'ring-[3px] ring-[#FDE047] ring-offset-2 ring-offset-[#2B0909]',
    outerGradient: 'from-[#FFFBEB] via-[#FDE047] to-[#DC2626]',
    glow: '0 0 30px rgba(253, 224, 71, 0.9)',
    badgeBorder: 'border-[#FEF08A]',
    badgeBg: 'bg-[#3B0B0B]',
    spinRing: true,
  },
  svip1_frame: {
    ring: 'ring-[3px] ring-[#E8A872] ring-offset-2 ring-offset-[#19120E]',
    outerGradient: 'from-[#FDE68A] via-[#D99F6C] to-[#78350F]',
    glow: '0 0 20px rgba(232, 168, 114, 0.72)',
    badgeBorder: 'border-[#FDE68A]',
    badgeBg: 'bg-[#2E1E16]',
    spinRing: true,
  },
  svip2_frame: {
    ring: 'ring-[3px] ring-[#C084FC] ring-offset-2 ring-offset-[#190C28]',
    outerGradient: 'from-[#F3E8FF] via-[#A855F7] to-[#D4AF37]',
    glow: '0 0 22px rgba(192, 132, 252, 0.75)',
    badgeBorder: 'border-[#E9D5FF]',
    badgeBg: 'bg-[#341455]',
    spinRing: true,
  },
  svip3_frame: {
    ring: 'ring-[3px] ring-[#38BDF8] ring-offset-2 ring-offset-[#08182C]',
    outerGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#1D4ED8]',
    glow: '0 0 22px rgba(56, 189, 248, 0.75)',
    badgeBorder: 'border-[#BAE6FD]',
    badgeBg: 'bg-[#0F3157]',
    spinRing: true,
  },
  svip4_frame: {
    ring: 'ring-[3px] ring-[#F59E0B] ring-offset-2 ring-offset-[#241008]',
    outerGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#DC2626]',
    glow: '0 0 24px rgba(245, 158, 11, 0.78)',
    badgeBorder: 'border-[#FDE68A]',
    badgeBg: 'bg-[#4B1F0A]',
    spinRing: true,
  },
  svip5_frame: {
    ring: 'ring-[3px] ring-[#FDE047] ring-offset-2 ring-offset-[#230816]',
    outerGradient: 'from-[#FFFBEB] via-[#FDE047] to-[#BE123C]',
    glow: '0 0 26px rgba(253, 224, 71, 0.82)',
    badgeBorder: 'border-[#FEF08A]',
    badgeBg: 'bg-[#4E0D2D]',
    spinRing: true,
  },
  svip6_frame: {
    ring: 'ring-[3px] ring-[#34D399] ring-offset-2 ring-offset-[#071F14]',
    outerGradient: 'from-[#D1FAE5] via-[#10B981] to-[#FACC15]',
    glow: '0 0 26px rgba(16, 185, 129, 0.82)',
    badgeBorder: 'border-emerald-300',
    badgeBg: 'bg-[#0D422A]',
    spinRing: true,
  },
  svip7_frame: {
    ring: 'ring-[3px] ring-[#A78BFA] ring-offset-2 ring-offset-[#160B32]',
    outerGradient: 'from-[#EDE9FE] via-[#8B5CF6] to-[#FACC15]',
    glow: '0 0 26px rgba(139, 92, 246, 0.84)',
    badgeBorder: 'border-violet-300',
    badgeBg: 'bg-[#32186E]',
    spinRing: true,
  },
  svip8_frame: {
    ring: 'ring-[3px] ring-[#FB7185] ring-offset-2 ring-offset-[#2C071B]',
    outerGradient: 'from-[#FFF1F2] via-[#F43F5E] to-[#FDE047]',
    glow: '0 0 28px rgba(244, 63, 94, 0.86)',
    badgeBorder: 'border-rose-300',
    badgeBg: 'bg-[#690D3B]',
    spinRing: true,
  },
  svip9_frame: {
    ring: 'ring-[3px] ring-[#FDE047] ring-offset-2 ring-offset-[#2B080A]',
    outerGradient: 'from-[#FFFBEB] via-[#FDE047] to-[#DC2626]',
    glow: '0 0 32px rgba(253, 224, 71, 0.92)',
    badgeBorder: 'border-[#FEF08A]',
    badgeBg: 'bg-[#6B1115]',
    spinRing: true,
  },
};

function shortPrivateRibbon(role: string): string {
  const clean = role.trim();
  if (!clean) return 'OFFICIAL';
  if (clean.length <= 12) return clean.toUpperCase();
  return clean.slice(0, 11).toUpperCase() + '·';
}

function getFrameEffectClass(effect?: FrameEffectType): string {
  switch (effect) {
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

export function UserAvatar({
  uid,
  name,
  avatarUrl,
  vipTier = 0,
  avatarFrame,
  roleLabelOverride,
  avatarCrop,
  frameCustom,
  size = 'md',
  speakingLevel = 0,
  isOnline = false,
  className = '',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [catalogTick, setCatalogTick] = useState(0);
  const [decoTick, setDecoTick] = useState(0);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (!uid) return;
    return subscribeUserDecorations(() => setDecoTick((v) => v + 1));
  }, [uid]);

  const userDeco = uid ? getUserDecoration(uid) : null;
  const resolvedFrameId = avatarFrame ?? userDeco?.avatarFrame ?? 'none';

  useEffect(() => {
    if (!resolvedFrameId || resolvedFrameId === 'none') return;
    return subscribeLiveStoreCatalog(() => setCatalogTick((v) => v + 1));
  }, [resolvedFrameId]);

  void catalogTick;
  void decoTick;

  const initial = (name || 'D').trim().charAt(0).toUpperCase();
  const isSpeaking = speakingLevel > 0.08;
  const hasFrame = Boolean(resolvedFrameId && resolvedFrameId !== 'none');
  const dynamicFrame = hasFrame ? getStoreFrameById(resolvedFrameId) : null;
  const builtinSpec = BUILTIN_FRAME_STYLES[resolvedFrameId];
  const isPrivateOfficial = Boolean(
    dynamicFrame?.isPrivate || resolvedFrameId.startsWith('private_')
  );
  const privateRoleLabel = (
    roleLabelOverride ||
    userDeco?.customTitle ||
    dynamicFrame?.exclusiveRole ||
    ''
  ).trim();

  // Merge frame customization (explicit prop > per-user Admin override > catalog template > defaults)
  const mergedFrameCfg: FrameCustomConfig = {
    ...(dynamicFrame?.frameConfig || {}),
    ...(userDeco?.frameCustom || {}),
    ...(frameCustom || {}),
  };

  const resolvedCustomFrameImg =
    mergedFrameCfg.customImageUrl || dynamicFrame?.customImageUrl || '';
  const isSafeCustomFrameImg =
    Boolean(resolvedCustomFrameImg) &&
    (resolvedCustomFrameImg.startsWith('https://') ||
      resolvedCustomFrameImg.startsWith('http://') ||
      resolvedCustomFrameImg.startsWith('/') ||
      resolvedCustomFrameImg.startsWith('data:image/'));

  const resolvedAccent = mergedFrameCfg.accentHex || dynamicFrame?.accentHex;
  const resolvedSecondary = mergedFrameCfg.secondaryHex || dynamicFrame?.secondaryHex;
  const resolvedEffect: FrameEffectType = mergedFrameCfg.effect || 'spin_halo';
  const glowRatio = Math.max(
    0,
    Math.min(1.4, (mergedFrameCfg.glowIntensity ?? 72) / 72)
  );

  // Merge photo crop & automatic frame fit
  const resolvedCrop: AvatarCropConfig = {
    zoom: avatarCrop?.zoom ?? userDeco?.avatarCrop?.zoom ?? 1,
    offsetX: avatarCrop?.offsetX ?? userDeco?.avatarCrop?.offsetX ?? 0,
    offsetY: avatarCrop?.offsetY ?? userDeco?.avatarCrop?.offsetY ?? 0,
    sizePct: avatarCrop?.sizePct ?? userDeco?.avatarCrop?.sizePct ?? 100,
  };

  const defaultInnerPct = hasFrame ? (isSafeCustomFrameImg ? 88 : 94) : 100;
  const effectiveInnerPct = Math.max(
    60,
    Math.min(
      108,
      ((mergedFrameCfg.innerPhotoScale ?? defaultInnerPct) * resolvedCrop.sizePct) / 100
    )
  );

  // Frame size & offsets
  const defaultFrameScale = isSafeCustomFrameImg
    ? 1.36
    : isPrivateOfficial
      ? 1.56
      : 1.44;
  const finalFrameScale = Math.max(
    0.85,
    Math.min(2.1, mergedFrameCfg.frameScale ?? defaultFrameScale)
  );
  const frameOffsetX = mergedFrameCfg.offsetX ?? 0;
  const frameOffsetY = mergedFrameCfg.offsetY ?? 0;
  const frameRotation = mergedFrameCfg.rotationDeg ?? 0;
  const frameAnimClass = getFrameEffectClass(resolvedEffect);

  const ringClass = isSpeaking
    ? 'ring-2 ring-[#F3D27A] ring-offset-2 ring-offset-[#07060B]'
    : hasFrame
      ? builtinSpec?.ring || 'ring-[3px] ring-white/80 ring-offset-2 ring-offset-[#120F1C]'
      : vipTier >= 9
        ? 'ring-2 ring-[#FDE047]'
        : vipTier >= 8
          ? 'ring-2 ring-[#FB7185]'
          : vipTier >= 6
            ? 'ring-2 ring-emerald-400'
            : vipTier >= 3
              ? 'ring-2 ring-[#D4AF37]/80'
              : vipTier >= 1
                ? 'ring-2 ring-[#9333EA]/80'
                : 'ring-1 ring-white/15';

  const boxShadow = isSpeaking
    ? `0 0 ${Math.round(10 + speakingLevel * 18)}px rgba(243, 210, 122, 0.55)`
    : resolvedEffect === 'none' || glowRatio <= 0.02
      ? undefined
      : resolvedAccent
        ? `0 0 ${Math.round(22 * glowRatio)}px ${resolvedAccent}AA`
        : dynamicFrame?.glowRgba
          ? `0 0 ${Math.round(22 * glowRatio)}px ${dynamicFrame.glowRgba}`
          : builtinSpec?.glow;

  const isSafeAvatarUrl =
    typeof avatarUrl === 'string' &&
    (avatarUrl.startsWith('https://') ||
      avatarUrl.startsWith('http://') ||
      avatarUrl.startsWith('/') ||
      avatarUrl.startsWith('data:image/'));

  const lowerRole = privateRoleLabel.toLowerCase();

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      {/* Animated Rotating Luxury Halo Behind Framed Avatars */}
      {hasFrame && resolvedEffect !== 'none' && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[4px] rounded-full opacity-85 blur-[1px] ${
            resolvedEffect === 'spin_halo' ? 'svip-spin-ring' : frameAnimClass
          } ${
            !resolvedAccent && !dynamicFrame && builtinSpec?.outerGradient
              ? `bg-gradient-to-tr ${builtinSpec.outerGradient}`
              : ''
          }`}
          style={
            resolvedAccent || dynamicFrame
              ? {
                  background: `conic-gradient(from 0deg, ${resolvedAccent || dynamicFrame?.accentHex || '#FACC15'}, ${resolvedSecondary || dynamicFrame?.secondaryHex || '#EC4899'}, #FFFBEB, ${resolvedAccent || dynamicFrame?.accentHex || '#FACC15'})`,
                }
              : undefined
          }
        />
      )}

      {/* Main Avatar Container with Inner Auto-Fit Photo Circle & Zoom/Pan Crop */}
      <div
        className={`relative z-10 ${SIZE_MAP[size]} rounded-full flex items-center justify-center transition-shadow duration-150 ${
          effectiveInnerPct >= 99 ? ringClass : ''
        }`}
        style={{
          ...(boxShadow ? { boxShadow } : {}),
          ...(hasFrame && !builtinSpec && resolvedAccent ? { borderColor: resolvedAccent } : {}),
        }}
      >
        <div
          className={`rounded-full overflow-hidden flex items-center justify-center font-semibold bg-gradient-to-br from-[#2B1B4D] to-[#120F1C] text-[#F3D27A] ${
            effectiveInnerPct < 99 ? ringClass : ''
          }`}
          style={{
            width: `${effectiveInnerPct}%`,
            height: `${effectiveInnerPct}%`,
          }}
        >
          {isSafeAvatarUrl && !imgFailed ? (
            <img
              src={avatarUrl}
              alt={name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-150"
              style={{
                transform: `translate(${resolvedCrop.offsetX}%, ${resolvedCrop.offsetY}%) scale(${resolvedCrop.zoom})`,
                transformOrigin: 'center center',
              }}
            />
          ) : (
            <span>{initial}</span>
          )}
        </div>
      </div>

      {/* Custom Admin-Uploaded PNG/GIF Frame Overlay OR Ornate Illustrated Store Frame */}
      {hasFrame && isSafeCustomFrameImg ? (
        <img
          src={resolvedCustomFrameImg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute z-20 object-contain max-w-none ${frameAnimClass}`}
          style={{
            width: `${Math.round(finalFrameScale * 100)}%`,
            height: `${Math.round(finalFrameScale * 100)}%`,
            left: '50%',
            top: '50%',
            transform: `translate(calc(-50% + ${frameOffsetX}%), calc(-50% + ${frameOffsetY}%)) rotate(${frameRotation}deg)`,
          }}
        />
      ) : hasFrame ? (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute z-20 flex items-center justify-center max-w-none ${frameAnimClass}`}
          style={{
            width: `${Math.round(finalFrameScale * 100)}%`,
            height: `${Math.round(finalFrameScale * 100)}%`,
            left: '50%',
            top: '50%',
            transform: `translate(calc(-50% + ${frameOffsetX}%), calc(-50% + ${frameOffsetY}%)) rotate(${frameRotation}deg)`,
          }}
        >
          <OrnateAvatarFrameSvg
            frameId={resolvedFrameId}
            accentHex={resolvedAccent}
            secondaryHex={resolvedSecondary}
            roleLabel={privateRoleLabel || dynamicFrame?.badgeLabel}
            isPrivate={isPrivateOfficial}
            className="w-full h-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.68)]"
          />
        </div>
      ) : null}

      {hasFrame && !(isPrivateOfficial && !isSafeCustomFrameImg) ? (
        <span
          title={
            isPrivateOfficial && privateRoleLabel
              ? `${privateRoleLabel} Official Frame`
              : `Frame: ${dynamicFrame?.name || resolvedFrameId.replace(/_/g, ' ')}`
          }
          className={`absolute -top-1 -right-1 z-30 w-5 h-5 rounded-full ${builtinSpec?.badgeBg || 'bg-[#120F1C]'} border ${builtinSpec?.badgeBorder || 'border-[#FACC15]'} flex items-center justify-center shadow`}
          style={
            !builtinSpec && resolvedAccent
              ? { borderColor: resolvedAccent, backgroundColor: '#120F1C' }
              : undefined
          }
        >
          {isPrivateOfficial && (lowerRole.includes('support') || resolvedFrameId === 'private_room_support') ? (
            <ShieldCheck className="w-3 h-3 text-emerald-300" />
          ) : isPrivateOfficial && (lowerRole.includes('country') || resolvedFrameId === 'private_country_manager') ? (
            <Globe2 className="w-3 h-3 text-[#FDE047]" />
          ) : isPrivateOfficial && (lowerRole.includes('official') || resolvedFrameId === 'private_official') ? (
            <BadgeCheck className="w-3 h-3 text-[#FDE047]" />
          ) : resolvedFrameId === 'flame' || resolvedFrameId === 'svip_dragon' ? (
            <Flame className="w-3 h-3 text-orange-400" />
          ) : resolvedFrameId === 'diamond' ? (
            <Gem className="w-3 h-3 text-sky-300" />
          ) : resolvedFrameId === 'royal_purple' ? (
            <Sparkles className="w-3 h-3 text-purple-300" />
          ) : resolvedFrameId === 'sakura_angel' ? (
            <Feather className="w-3 h-3 text-pink-300" />
          ) : resolvedFrameId === 'cyber_neon' ? (
            <Zap className="w-3 h-3 text-teal-300" />
          ) : resolvedFrameId === 'celestial_moon' ? (
            <Moon className="w-3 h-3 text-indigo-200" />
          ) : (
            <Crown
              className="w-3 h-3"
              style={{ color: resolvedAccent || '#FACC15' }}
            />
          )}
        </span>
      ) : !hasFrame && vipTier > 0 ? (
        <span
          title={`VIP ${vipTier}`}
          className="absolute -top-1 -right-1 z-30 w-4 h-4 rounded-full bg-[#120F1C] border border-[#D4AF37]/80 flex items-center justify-center text-[#F3D27A]"
        >
          <Crown className="w-2.5 h-2.5" />
        </span>
      ) : null}

      {/* Fallback Role Ribbon ONLY when using a custom uploaded PNG/GIF image for a private frame */}
      {isPrivateOfficial && isSafeCustomFrameImg && privateRoleLabel && (size === 'lg' || size === 'xl') && (
        <span
          className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 z-30 px-1.5 py-[1px] rounded-full text-[8px] font-black tracking-wider whitespace-nowrap shadow-md border text-[#090710]"
          style={{
            background: `linear-gradient(90deg, ${resolvedAccent || '#FACC15'}, ${resolvedSecondary || '#D97706'})`,
            borderColor: 'rgba(255,255,255,0.65)',
          }}
        >
          {shortPrivateRibbon(privateRoleLabel)}
        </span>
      )}

      {isOnline && (
        <span
          title="Online"
          className="absolute bottom-0 right-0 z-30 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#07060B]"
        />
      )}
    </div>
  );
}
