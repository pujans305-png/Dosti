import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import {
  ArrowLeft,
  Award,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Eye,
  Flame,
  Frame,
  Gift,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  Palette,
  Play,
  Shield,
  Smile,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_SVIP_SETTINGS,
  formatCompactCoins,
  getEffectiveSvipTiers,
  getLiveSvipSettings,
  getSvipBadgeClass,
  getSvipIdChipClass,
  getSvipIdClass,
  getSvipNameClass,
  subscribeLiveSvipSettings,
  YARI_ASSETS,
  type SvipTierSpec,
} from '../lib/assets';
import { useTransparentCrestSrc } from '../lib/crestTransparency';
import { formatDisplayId } from '../lib/crypto';
import {
  playSvipEntrySound,
  stopSvipEntrySound,
  unlockSvipEntryAudio,
} from '../lib/svipEntryAudio';
import {
  getCurrentSvipMonthKey,
  getUserCurrentMonthSvipPoints,
} from '../lib/firestoreService';
import {
  getStoreEntryById,
  subscribeLiveStoreCatalog,
  type StoreEntryItem,
} from '../lib/storeCatalog';
import type { EntryArtType, PublicProfile, SvipSettings, UserPrivate } from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { EntryRideArtwork, RoomEntryBanner } from './EntryRideArtwork';

interface SvipScreenProps {
  profile: PublicProfile;
  userPrivate: UserPrivate;
  onBack: () => void;
  onOpenWallet: () => void;
}

type TierTabId = 'vip_plus' | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type IdentityItemId =
  | 'coins'
  | 'title'
  | 'medal'
  | 'frame'
  | 'custom_frame'
  | 'room_card'
  | 'chat_bubble'
  | 'mic_wave'
  | 'vehicle'
  | 'gift_notify'
  | 'mic_skin'
  | 'room_border'
  | 'homepage_fx'
  | 'upgrade_notify';

interface SvipPrivilege {
  id: string;
  title: string;
  minTier: number; // 0 = VIP+, 1..9 = SVIP1..SVIP9
  icon: typeof Crown;
}

const SVIP_PRIVILEGES: SvipPrivilege[] = [
  { id: 'signin_coin', title: 'Sign-In Coin Reward', minTier: 0, icon: Coins },
  { id: 'visitor_records', title: 'View visitor records', minTier: 0, icon: Eye },
  { id: 'svip_gift', title: 'SVIP Gift', minTier: 0, icon: Gift },
  { id: 'svip_emoji', title: 'SVIP Emoji', minTier: 0, icon: Smile },
  { id: 'online_list_top', title: 'Room online list on top', minTier: 1, icon: TrendingUp },
  { id: 'send_room_pics', title: 'Send Room Pictures', minTier: 1, icon: ImageIcon },
  { id: 'profile_bg', title: 'Profile background', minTier: 1, icon: Layers },
  { id: 'send_msg_pics', title: 'Send Message Pictures', minTier: 1, icon: MessageSquare },
  { id: 'custom_id_tag', title: 'SVIP Custom Name Style', minTier: 6, icon: Sparkles },
  { id: 'mic_wave_fx', title: 'Dynamic Mic Wave', minTier: 6, icon: Mic },
  { id: 'mic_skin_fx', title: 'Exclusive Mic Skin', minTier: 6, icon: Palette },
  { id: 'room_chat_bubble', title: 'VIP Room Chat Bubble', minTier: 6, icon: MessageSquare },
  { id: 'priority_seat', title: 'Priority Mic Seat Lock', minTier: 6, icon: Crown },
  { id: 'double_exp', title: '1.5x Wealth EXP Boost', minTier: 6, icon: Zap },
  { id: 'gift_trail', title: 'Golden Gift Trail', minTier: 6, icon: Wand2 },
  { id: 'room_border_fx', title: 'Royal Room Border', minTier: 7, icon: Frame },
  { id: 'stealth_enter', title: 'Secret Room Entry Option', minTier: 7, icon: Eye },
  { id: 'ban_shield', title: 'VIP Anti-Mute Shield', minTier: 7, icon: Shield },
  { id: 'custom_frame_ribbon', title: 'Customized Name Frame', minTier: 8, icon: Award },
  { id: 'animated_vip_name', title: 'Animated VIP Nameplate', minTier: 8, icon: Flame },
  { id: 'family_boost', title: 'Family Popularity Boost', minTier: 8, icon: Users },
  { id: 'special_gift_banner', title: 'Special Gift Notification', minTier: 9, icon: BellRing },
  { id: 'homepage_effects', title: 'Homepage Effects', minTier: 9, icon: Sparkles },
  { id: 'upgrade_global_alert', title: 'SVIP Upgrade Notification', minTier: 9, icon: BellRing },
  { id: 'vip_concierge', title: 'Official Concierge Support', minTier: 9, icon: UserPlus },
];

const TIER_VEHICLE_ART: Record<number, { artType: EntryArtType; label: string }> = {
  1: { artType: 'wolf', label: 'Bronze Wolf Mount' },
  2: { artType: 'svip_leopard', label: 'Amethyst Leopard Mount' },
  3: { artType: 'svip_bear', label: 'Glacier Polar Bear' },
  4: { artType: 'svip_lion', label: 'Solaris Golden Lion' },
  5: { artType: 'dragon', label: 'Imperial Monarch Dragon' },
  6: { artType: 'svip_gorilla', label: 'Emerald Titan Gorilla' },
  7: { artType: 'svip_elephant', label: 'Imperial Golden Elephant' },
  8: { artType: 'svip_fire_dragon', label: 'Blazing Fire Dragon' },
  9: { artType: 'svip_sovereign_knight', label: 'Sovereign Crowned Knight' },
};

const DAILY_BONUS_BY_TIER: Record<number, string> = {
  0: '500K Coins / day',
  1: '1.5M Coins / day',
  2: '3M Coins / day',
  3: '6M Coins / day',
  4: '12M Coins / day',
  5: '25M Coins / day',
  6: '60M Coins / day',
  7: '100M Coins / day',
  8: '160M Coins / day',
  9: '280M Coins / day',
};

const STAGE_EMBERS = [
  { left: '12%', bottom: '12%', size: 5, delay: '0s', duration: '3.2s' },
  { left: '24%', bottom: '18%', size: 4, delay: '0.8s', duration: '4.1s' },
  { left: '36%', bottom: '9%', size: 5, delay: '1.5s', duration: '3.5s' },
  { left: '52%', bottom: '11%', size: 5, delay: '1.1s', duration: '3.3s' },
  { left: '66%', bottom: '16%', size: 4, delay: '2.1s', duration: '4.0s' },
  { left: '78%', bottom: '12%', size: 6, delay: '0.6s', duration: '3.6s' },
  { left: '88%', bottom: '18%', size: 4, delay: '1.8s', duration: '3.9s' },
];

function LaurelLeftSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 18 28" fill="none" className="w-3.5 h-5 shrink-0" aria-hidden="true">
      <path d="M15 25C8 22 4 16 4 9C4 6 5.5 3.5 8 2" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M5 10L10 8M5.5 15L11 13.5M7.5 19.5L13 18.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function LaurelRightSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 18 28" fill="none" className="w-3.5 h-5 shrink-0" aria-hidden="true">
      <path d="M3 25C10 22 14 16 14 9C14 6 12.5 3.5 10 2" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M13 10L8 8M12.5 15L7 13.5M10.5 19.5L5 18.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function GuardianCrestDisplay({
  tier,
  isVipPlusTab,
  emblemImage,
  name,
  className = 'w-44 h-44',
}: {
  tier: number;
  isVipPlusTab: boolean;
  emblemImage: string;
  name: string;
  className?: string;
}) {
  const rawSrc = isVipPlusTab
    ? YARI_ASSETS.svip.vipPlus
    : emblemImage || YARI_ASSETS.svip.guardians[tier] || YARI_ASSETS.svip.guardians[1];
  const { resolvedSrc, isTransparentReady } = useTransparentCrestSrc(rawSrc);
  const shineClass =
    tier >= 7 ? 'svip-medal-rainbow' : tier >= 3 ? 'svip-medal-gold-prism' : '';

  return (
    <img
      src={resolvedSrc}
      alt={name}
      referrerPolicy="no-referrer"
      draggable={false}
      className={`${className} object-contain ${
        isTransparentReady
          ? `drop-shadow-[0_12px_24px_rgba(0,0,0,0.55)] ${shineClass}`
          : 'mix-blend-screen'
      }`}
    />
  );
}

function OrnateWaveDivider({ accentHex, secondaryHex }: { accentHex: string; secondaryHex: string }) {
  return (
    <svg
      viewBox="0 0 420 26"
      fill="none"
      preserveAspectRatio="none"
      className="w-full h-5 sm:h-6 block"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="svip-wave-grad" x1="0" y1="0" x2="420" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={secondaryHex} stopOpacity="0.35" />
          <stop offset="25%" stopColor={accentHex} stopOpacity="0.95" />
          <stop offset="50%" stopColor="#FFF7D6" stopOpacity="1" />
          <stop offset="75%" stopColor={accentHex} stopOpacity="0.95" />
          <stop offset="100%" stopColor={secondaryHex} stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <path
        d="M0 20C55 20 82 5 140 5C175 5 192 15 210 15C228 15 245 5 280 5C338 5 365 20 420 20"
        stroke="url(#svip-wave-grad)"
        strokeWidth="2.4"
      />
      <path
        d="M0 24C65 24 95 11 146 11C180 11 194 20 210 20C226 20 240 11 274 11C325 11 355 24 420 24"
        stroke={accentHex}
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      <polygon points="210,11 215,16 210,21 205,16" fill="#FFF7D6" />
    </svg>
  );
}

function GoldCoinsStackGraphic() {
  return (
    <svg viewBox="0 0 72 56" fill="none" className="w-16 h-12" aria-hidden="true">
      <ellipse cx="46" cy="36" rx="14" ry="6" fill="#B45309" />
      <ellipse cx="46" cy="32" rx="14" ry="6" fill="#F59E0B" />
      <ellipse cx="46" cy="28" rx="14" ry="6" fill="#D97706" />
      <ellipse cx="46" cy="24" rx="14" ry="6" fill="#FDE047" stroke="#FEF08A" strokeWidth="1" />
      <ellipse cx="26" cy="40" rx="15" ry="6.5" fill="#92400E" />
      <ellipse cx="26" cy="35" rx="15" ry="6.5" fill="#F59E0B" />
      <ellipse cx="26" cy="30" rx="15" ry="6.5" fill="#D97706" />
      <ellipse cx="26" cy="25" rx="15" ry="6.5" fill="#F59E0B" />
      <ellipse cx="26" cy="20" rx="15" ry="6.5" fill="#FEF08A" stroke="#FFFBEB" strokeWidth="1" />
      <path d="M56 10L57.5 14.5L62 16L57.5 17.5L56 22L54.5 17.5L50 16L54.5 14.5L56 10Z" fill="#FEF08A" />
    </svg>
  );
}

const ORDERED_TABS: { id: TierTabId; label: string }[] = [
  { id: 'vip_plus', label: 'VIP+' },
  { id: 1, label: 'SVIP1' },
  { id: 2, label: 'SVIP2' },
  { id: 3, label: 'SVIP3' },
  { id: 4, label: 'SVIP4' },
  { id: 5, label: 'SVIP5' },
  { id: 6, label: 'SVIP6' },
  { id: 7, label: 'SVIP7' },
  { id: 8, label: 'SVIP8' },
  { id: 9, label: 'SVIP9' },
];

export function SvipScreen({
  profile,
  userPrivate,
  onBack,
  onOpenWallet,
}: SvipScreenProps) {
  const initialTab: TierTabId =
    profile.vipTier >= 1 ? (Math.min(9, profile.vipTier) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9) : 1;
  const [svipSettings, setSvipSettings] = useState<SvipSettings>(() => getLiveSvipSettings());
  const [activeTopTab, setActiveTopTab] = useState<'svip' | 'daily_bonus'>('svip');
  const [selectedTab, setSelectedTab] = useState<TierTabId>(initialTab);
  const [slideDir, setSlideDir] = useState<number>(1);
  const [showEntranceDemo, setShowEntranceDemo] = useState(false);
  const [inspectedItem, setInspectedItem] = useState<IdentityItemId | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showRoomCardsModal, setShowRoomCardsModal] = useState(false);
  const [catalogTick, setCatalogTick] = useState(0);

  useEffect(() => {
    return subscribeLiveSvipSettings((next) => setSvipSettings(next));
  }, []);

  useEffect(() => {
    return subscribeLiveStoreCatalog(() => setCatalogTick((t) => t + 1));
  }, []);

  const effectiveTiers = useMemo(() => getEffectiveSvipTiers(svipSettings), [svipSettings]);

  const vipPlusSpec = useMemo<SvipTierSpec>(() => {
    const cost = Math.max(100, Number(svipSettings.vipPlusThreshold || DEFAULT_SVIP_SETTINGS.vipPlusThreshold));
    return {
      tier: 0,
      roman: '+',
      shortName: 'Steed',
      guardianName: 'Silver Winged Steed',
      name: 'VIP+ · Silver Steed',
      title: 'Silver Steed Noble',
      cost,
      inrTarget: Math.max(1, Math.round(cost / 100_000)),
      validityDays: Math.max(1, Number(svipSettings.validityDays || 30)),
      perks: 'VIP+ Title, Silver Steed Medal, Crystal Frame & 4 Exclusive Privileges',
      entranceLabel: 'Silver Steed Arrival',
      frameLabel: 'Silver Winged Halo',
      chatStyleLabel: 'Platinum Mist Bubble',
      pageBg: '#161412',
      stageGradient: 'from-[#2B2B30] via-[#1C1B1E] to-[#121110]',
      cardGradient: 'from-[#2D2F36] via-[#1E2026] to-[#131417]',
      identityCardBg: 'bg-[#25211D]/90',
      borderAccent: 'border-[#CBD5E1]/35',
      accentText: 'text-[#E2E8F0]',
      accentHex: '#CBD5E1',
      secondaryHex: '#64748B',
      ribbonGradient: 'from-[#475569] via-[#CBD5E1] to-[#334155]',
      ringGradient: 'from-[#F8FAFC] via-[#94A3B8] to-[#475569]',
      glowColor: 'rgba(203, 213, 225, 0.38)',
      emblemImage: YARI_ASSETS.svip.vipPlus,
    };
  }, [svipSettings]);

  const selectedTier: SvipTierSpec = useMemo(() => {
    if (selectedTab === 'vip_plus') return vipPlusSpec;
    return effectiveTiers.find((t) => t.tier === selectedTab) || effectiveTiers[0];
  }, [selectedTab, vipPlusSpec, effectiveTiers]);

  const isVipPlusTab = selectedTab === 'vip_plus';
  const currentMonthPoints = useMemo(() => getUserCurrentMonthSvipPoints(profile), [profile]);
  const currentMonthLabel = useMemo(() => getCurrentSvipMonthKey(), []);

  const isSelectedUnlocked = isVipPlusTab
    ? currentMonthPoints >= vipPlusSpec.cost || profile.vipTier >= 1
    : profile.vipTier >= selectedTier.tier;

  const progressPct = Math.min(
    100,
    Math.round((currentMonthPoints / Math.max(1, selectedTier.cost)) * 100)
  );
  const remainingPoints = Math.max(0, selectedTier.cost - currentMonthPoints);
  const remainingInrApprox = Math.max(1, Math.ceil(remainingPoints / 100_000));

  const daysRemaining = useMemo(() => {
    if (profile.vipTier <= 0 || !profile.vipExpiresAtMs) return 0;
    const diff = profile.vipExpiresAtMs - Date.now();
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  }, [profile.vipTier, profile.vipExpiresAtMs]);

  const visiblePrivileges = useMemo(() => {
    const tierVal = isVipPlusTab ? 0 : selectedTier.tier;
    return SVIP_PRIVILEGES.filter((p) => p.minTier <= tierVal);
  }, [isVipPlusTab, selectedTier.tier]);

  const selectedVehicle = TIER_VEHICLE_ART[selectedTier.tier] || TIER_VEHICLE_ART[1];
  const selectedBadgeText = isVipPlusTab ? 'VIP+' : `SVIP ${selectedTier.tier}`;
  const selectedRideEntry: StoreEntryItem | null = useMemo(() => {
    void catalogTick;
    if (!isVipPlusTab) {
      return getStoreEntryById(`svip${selectedTier.tier}_ride`);
    }
    return {
      id: 'vip_plus_steed_preview',
      name: 'VIP+ Silver Steed',
      subtitle: 'Noble Steed Entrance',
      description: 'Silver Winged Steed noble entrance',
      priceCoins: vipPlusSpec.cost,
      price7d: vipPlusSpec.cost,
      price30d: vipPlusSpec.cost,
      pricePerm: vipPlusSpec.cost,
      validityDays: vipPlusSpec.validityDays,
      rarity: 'EPIC',
      stars: 3,
      artType: 'vip_plus_steed',
      bannerGradient: 'from-[#1E293B] via-[#334155] to-[#0F172A]',
      borderClass: 'border-[#CBD5E1]/75',
      accentHex: '#CBD5E1',
      secondaryHex: '#64748B',
      glowRgba: 'rgba(148, 163, 184, 0.55)',
      arrivalPhrase: 'Silver Steed Arrival',
    };
  }, [isVipPlusTab, selectedTier.tier, vipPlusSpec, catalogTick]);
  const effectiveRideArtType = isVipPlusTab
    ? 'vip_plus_steed'
    : selectedRideEntry?.artType || selectedVehicle.artType;
  const effectiveRideCustomImage = isVipPlusTab ? undefined : selectedRideEntry?.customImageUrl;

  const selectTabByIndex = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(ORDERED_TABS.length - 1, nextIdx));
    const currentIdx = ORDERED_TABS.findIndex((t) => t.id === selectedTab);
    if (clamped === currentIdx) return;
    setSlideDir(clamped > currentIdx ? 1 : -1);
    setSelectedTab(ORDERED_TABS[clamped].id);
  };

  const handleStageDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const currentIdx = ORDERED_TABS.findIndex((t) => t.id === selectedTab);
    if (info.offset.x < -45 || info.velocity.x < -300) {
      if (currentIdx < ORDERED_TABS.length - 1) selectTabByIndex(currentIdx + 1);
    } else if (info.offset.x > 45 || info.velocity.x > 300) {
      if (currentIdx > 0) selectTabByIndex(currentIdx - 1);
    }
  };

  const triggerEntrancePreview = () => {
    unlockSvipEntryAudio();
    playSvipEntrySound({
      vipTier: isVipPlusTab ? 0 : selectedTier.tier,
      artType: effectiveRideArtType,
    });
    setShowEntranceDemo(false);
    window.requestAnimationFrame(() => {
      setShowEntranceDemo(true);
    });
  };

  useEffect(() => {
    if (!showEntranceDemo) return;
    const timer = window.setTimeout(() => {
      setShowEntranceDemo(false);
      stopSvipEntrySound();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [showEntranceDemo, selectedTab]);

  useEffect(() => {
    return () => stopSvipEntrySound();
  }, []);

  const currentTabIdx = ORDERED_TABS.findIndex((t) => t.id === selectedTab);
  const dailyBonusRows = useMemo(
    () => [
      { label: 'VIP+', badge: vipPlusSpec.shortName, points: vipPlusSpec.cost, inr: vipPlusSpec.inrTarget, dailyReward: DAILY_BONUS_BY_TIER[0] },
      ...effectiveTiers.map((t) => ({
        label: `SVIP ${t.tier}`,
        badge: t.shortName,
        points: t.cost,
        inr: t.inrTarget,
        dailyReward: DAILY_BONUS_BY_TIER[t.tier] || '25M Coins / day',
      })),
    ],
    [vipPlusSpec, effectiveTiers]
  );

  return (
    <div
      className="min-h-screen pb-44 lg:pb-16 transition-colors duration-500 lg:rounded-3xl lg:overflow-hidden lg:border lg:border-white/[0.08]"
      style={{ backgroundColor: selectedTier.pageBg }}
    >
      {/* Full-Motion Vehicle Ride Banner Preview for VIP+ & SVIP 1-9 */}
      {showEntranceDemo && selectedRideEntry && (
        <RoomEntryBanner
          entry={selectedRideEntry}
          userName={profile.displayName}
          userAvatar={profile.avatarUrl}
          avatarFrame={isVipPlusTab ? profile.avatarFrame : `svip${selectedTier.tier}_frame`}
          vipTier={selectedTier.tier}
          level={profile.level}
          yariId={profile.yariId}
        />
      )}

      {/* Top Hero Stage Shell */}
      <div
        className={`relative overflow-hidden bg-gradient-to-b ${selectedTier.stageGradient} transition-colors duration-500`}
      >
        {/* Ambient Rotating Spotlight Rays Behind Pedestal */}
        <div
          aria-hidden="true"
          className="svip-spin-slow absolute top-12 left-1/2 -translate-x-1/2 w-[520px] h-[520px] opacity-25 pointer-events-none"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, ${selectedTier.accentHex} 20deg, transparent 48deg, transparent 110deg, ${selectedTier.accentHex} 135deg, transparent 165deg, transparent 230deg, ${selectedTier.accentHex} 255deg, transparent 285deg, transparent 360deg)`,
            maskImage: 'radial-gradient(circle, black 10%, transparent 66%)',
            WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 66%)',
          }}
        />

        {/* Rising Glowing Embers */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
          {STAGE_EMBERS.map((ember, idx) => (
            <span
              key={idx}
              className="svip-ember absolute rounded-full"
              style={
                {
                  left: ember.left,
                  bottom: ember.bottom,
                  width: `${ember.size}px`,
                  height: `${ember.size}px`,
                  backgroundColor: selectedTier.accentHex,
                  boxShadow: `0 0 10px ${selectedTier.accentHex}`,
                  '--ember-delay': ember.delay,
                  '--ember-duration': ember.duration,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Top Bar */}
        <header className="relative z-20 h-[54px] px-3.5 sm:px-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <nav aria-label="SVIP views" className="flex items-center gap-7 sm:gap-9">
            <button
              type="button"
              onClick={() => setActiveTopTab('svip')}
              className={`relative min-h-[44px] px-1 flex flex-col items-center justify-center text-[16px] font-extrabold whitespace-nowrap transition ${
                activeTopTab === 'svip' ? 'text-[#F5D6A7]' : 'text-white/60 hover:text-white'
              }`}
            >
              <span>SVIP</span>
              {activeTopTab === 'svip' && (
                <span className="absolute bottom-1.5 w-6 h-[2.5px] rounded-full bg-[#F5D6A7]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTopTab('daily_bonus')}
              className={`relative min-h-[44px] px-1 flex flex-col items-center justify-center text-[16px] font-bold whitespace-nowrap transition ${
                activeTopTab === 'daily_bonus' ? 'text-[#F5D6A7]' : 'text-white/60 hover:text-white'
              }`}
            >
              <span>Daily Bonus</span>
              {activeTopTab === 'daily_bonus' && (
                <span className="absolute bottom-1.5 w-8 h-[2.5px] rounded-full bg-[#F5D6A7]" />
              )}
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            aria-label="SVIP Auto-Unlock Rules"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-white/85 hover:bg-white/10 active:scale-95 transition shrink-0"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </header>

        {/* Horizontal Tier Strip: VIP+ | SVIP1 .. SVIP9 */}
        <div
          role="tablist"
          aria-label="Select SVIP Tier"
          className="relative z-20 px-3 sm:px-6 pt-1 pb-2 flex items-center gap-1.5 sm:gap-3 overflow-x-auto scrollbar-none"
        >
          {ORDERED_TABS.map((tab, idx) => {
            const active = tab.id === selectedTab;
            const unlocked =
              tab.id === 'vip_plus'
                ? currentMonthPoints >= vipPlusSpec.cost || profile.vipTier >= 1
                : profile.vipTier >= tab.id;
            return (
              <button
                key={String(tab.id)}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => selectTabByIndex(idx)}
                className={`min-h-[40px] px-2.5 sm:px-3.5 rounded-xl flex items-center gap-1 text-xs sm:text-sm whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'font-extrabold text-[#FDE6B8] scale-105'
                    : 'font-semibold text-white/55 hover:text-white/90'
                }`}
              >
                {active && <LaurelLeftSvg color={selectedTier.accentHex} />}
                <span>{tab.label}</span>
                {unlocked && <Check className="w-3 h-3 text-emerald-400" />}
                {active && <LaurelRightSvg color={selectedTier.accentHex} />}
              </button>
            );
          })}
        </div>

        {/* Swipeable Animated 3D Guardian Crest Pedestal Stage */}
        <div className="relative z-10 px-4 pt-1 pb-5 flex flex-col items-center select-none">
          <button
            type="button"
            disabled={currentTabIdx <= 0}
            onClick={() => selectTabByIndex(currentTabIdx - 1)}
            aria-label="Previous SVIP tier"
            className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] rounded-full bg-black/30 border border-white/10 flex items-center justify-center text-white/80 hover:text-white hover:bg-black/50 disabled:opacity-25 transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={currentTabIdx >= ORDERED_TABS.length - 1}
            onClick={() => selectTabByIndex(currentTabIdx + 1)}
            aria-label="Next SVIP tier"
            className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] rounded-full bg-black/30 border border-white/10 flex items-center justify-center text-white/80 hover:text-white hover:bg-black/50 disabled:opacity-25 transition"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <motion.div
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.22}
            onDragEnd={handleStageDragEnd}
            className="relative w-full max-w-sm h-[222px] sm:h-[250px] flex flex-col items-center justify-center cursor-grab active:cursor-grabbing"
          >
            <div
              aria-hidden="true"
              className="svip-aura-pulse absolute w-52 h-52 sm:w-60 sm:h-60 rounded-full blur-2xl pointer-events-none"
              style={{ backgroundColor: selectedTier.glowColor }}
            />
            <div
              aria-hidden="true"
              className="absolute bottom-4 w-48 sm:w-56 h-8 rounded-full blur-md opacity-70 pointer-events-none"
              style={{
                background: `radial-gradient(ellipse at center, ${selectedTier.accentHex}, transparent 72%)`,
              }}
            />

            <AnimatePresence mode="wait" custom={slideDir}>
              <motion.div
                key={String(selectedTab)}
                custom={slideDir}
                initial={{ opacity: 0, x: slideDir * 85, scale: 0.78 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: slideDir * -85, scale: 0.8 }}
                transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                className="relative flex flex-col items-center justify-center"
              >
                <div className="svip-float relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
                  <GuardianCrestDisplay
                    tier={selectedTier.tier}
                    isVipPlusTab={isVipPlusTab}
                    emblemImage={selectedTier.emblemImage}
                    name={selectedTier.name}
                    className="w-44 h-44 sm:w-48 sm:h-48"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 overflow-hidden rounded-full pointer-events-none"
                  >
                    <div className="svip-shimmer-sweep absolute inset-y-0 w-14 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                  </div>
                </div>

                {/* Sculpted Metallic Ribbon Plate */}
                <div
                  className={`-mt-4 relative z-10 px-6 py-1.5 rounded-xl bg-gradient-to-r ${selectedTier.ribbonGradient} border border-white/40 shadow-[0_8px_24px_rgba(0,0,0,0.65)]`}
                >
                  <span className="text-sm sm:text-base font-black tracking-wider text-white drop-shadow">
                    {selectedBadgeText}
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>

          {/* Auto-Unlock Threshold Line + Entrance Preview */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-xs">
            <span className={`font-bold tabular-nums ${selectedTier.accentText}`}>
              ₹{selectedTier.inrTarget.toLocaleString()} · {formatCompactCoins(selectedTier.cost)} Coins · Auto Unlock
            </span>
            <button
              type="button"
              onClick={triggerEntrancePreview}
              className="min-h-[34px] px-3 rounded-xl bg-black/35 hover:bg-black/55 border border-white/20 text-[11px] font-bold text-white inline-flex items-center gap-1.5 active:scale-95 transition"
            >
              <Play className="w-3 h-3 text-[#FDE047] fill-[#FDE047]" />
              Play Entrance
            </button>
          </div>
        </div>

        {/* Ornate Golden Filigree Wave Floor */}
        <OrnateWaveDivider
          accentHex={selectedTier.accentHex}
          secondaryHex={selectedTier.secondaryHex}
        />
      </div>

      {/* Main Content Area Below Wave Border */}
      <div className="px-4 sm:px-6 pt-5 space-y-6 max-w-5xl mx-auto">
        {activeTopTab === 'svip' ? (
          <>
            {/* SECTION 1: SVIP Identity Grid (Dynamic up to 14 cards for SVIP 9!) */}
            <section className="space-y-3.5">
              <div className="flex items-center justify-center gap-3">
                <span
                  className="h-px flex-1 max-w-[90px]"
                  style={{ background: `linear-gradient(to left, ${selectedTier.accentHex}, transparent)` }}
                />
                <h2 className={`text-sm sm:text-base font-extrabold tracking-wide ${selectedTier.accentText}`}>
                  SVIP Identity
                </h2>
                <span
                  className="h-px flex-1 max-w-[90px]"
                  style={{ background: `linear-gradient(to right, ${selectedTier.accentHex}, transparent)` }}
                />
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`identity-${String(selectedTab)}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className={`grid ${
                    isVipPlusTab ? 'grid-cols-3 lg:grid-cols-3 max-w-2xl mx-auto' : 'grid-cols-3 lg:grid-cols-6'
                  } gap-2.5 sm:gap-3.5`}
                >
                  {/* 1. SVIP Coins Reward */}
                  {!isVipPlusTab && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('coins')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center">
                        <GoldCoinsStackGraphic />
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        SVIP Coins Reward
                      </p>
                    </button>
                  )}

                  {/* 2. SVIP Title (with animated VIP name styling on SVIP 8 & 9) */}
                  <button
                    type="button"
                    onClick={() => setInspectedItem('title')}
                    className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                  >
                    <div className="flex-1 flex flex-col items-center justify-center gap-1 w-full">
                      <div
                        className={`relative overflow-hidden px-2.5 py-1 rounded-lg border flex items-center gap-1 shadow-md ${
                          isVipPlusTab
                            ? `bg-gradient-to-r ${selectedTier.ribbonGradient} border-white/35`
                            : getSvipBadgeClass(selectedTier.tier)
                        }`}
                      >
                        <div className="svip-shimmer-sweep absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                        <Crown className="w-3 h-3 text-[#FEF08A] shrink-0" />
                        <span className="text-[10px] font-black text-white whitespace-nowrap">
                          {selectedBadgeText}
                        </span>
                      </div>
                      {selectedTier.tier >= 3 && (
                        <>
                          <span
                            className={`text-[10px] font-extrabold truncate max-w-full ${getSvipNameClass(
                              selectedTier.tier
                            )}`}
                          >
                            {profile.displayName}
                          </span>
                          <span
                            className={`px-1.5 py-[1px] rounded text-[8.5px] font-mono ${getSvipIdChipClass(
                              selectedTier.tier
                            )}`}
                          >
                            <span className={getSvipIdClass(selectedTier.tier)}>
                              ID:{formatDisplayId(profile.yariId)}
                            </span>
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                      SVIP Title
                    </p>
                  </button>

                  {/* 3. SVIP Medal */}
                  <button
                    type="button"
                    onClick={() => setInspectedItem('medal')}
                    className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                  >
                    <div className="flex-1 flex items-center justify-center">
                      <GuardianCrestDisplay
                        tier={selectedTier.tier}
                        isVipPlusTab={isVipPlusTab}
                        emblemImage={selectedTier.emblemImage}
                        name={`${selectedTier.name} medal`}
                        className="svip-float w-16 h-16 sm:w-[70px] sm:h-[70px]"
                      />
                    </div>
                    <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                      SVIP Medal
                    </p>
                  </button>

                  {/* 4. SVIP Frame */}
                  <button
                    type="button"
                    onClick={() => setInspectedItem('frame')}
                    className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                  >
                    <div className="flex-1 flex items-center justify-center">
                      <div className="relative w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center">
                        <span
                          aria-hidden="true"
                          className={`svip-spin-ring absolute inset-0 rounded-full bg-gradient-to-tr ${selectedTier.ringGradient} p-[3px]`}
                        />
                        <div className="relative z-10 w-[48px] h-[48px] sm:w-[54px] sm:h-[54px] rounded-full overflow-hidden bg-[#0B0812] flex items-center justify-center">
                          <UserAvatar name={profile.displayName} avatarUrl={profile.avatarUrl} size="md" />
                        </div>
                        <span
                          className={`absolute -bottom-1 z-20 px-1.5 py-0.5 rounded bg-gradient-to-r ${selectedTier.ribbonGradient} text-[8px] font-black text-white border border-white/30 whitespace-nowrap`}
                        >
                          {selectedBadgeText}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                      SVIP Frame
                    </p>
                  </button>

                  {/* 5. Customized Frame (SVIP 8 & 9) */}
                  {!isVipPlusTab && selectedTier.tier >= 8 && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('custom_frame')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center">
                        <div className="relative flex flex-col items-center">
                          <UserAvatar
                            name={profile.displayName}
                            avatarUrl={profile.avatarUrl}
                            avatarFrame={`svip${selectedTier.tier}_frame`}
                            size="md"
                          />
                          <span
                            className={`mt-1 px-2 py-0.5 rounded-full bg-gradient-to-r ${selectedTier.ribbonGradient} border border-white/40 text-[9px] font-black text-white shadow`}
                          >
                            {profile.displayName.slice(0, 8)}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Customized Frame
                      </p>
                    </button>
                  )}

                  {/* 6. Room Card (Opens VIP+ & SVIP1-9 Showcase) */}
                  {!isVipPlusTab && (
                    <button
                      type="button"
                      onClick={() => setShowRoomCardsModal(true)}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center w-full">
                        <div
                          className={`relative w-full h-14 rounded-xl overflow-hidden border ${selectedTier.borderAccent} bg-gradient-to-br ${selectedTier.stageGradient} p-2 flex flex-col justify-between`}
                        >
                          <div className="svip-shimmer-sweep absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                          <div className="flex items-center justify-between">
                            <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center">
                              <Crown className="w-2.5 h-2.5 text-[#FEF08A]" />
                            </span>
                            <span className="text-[8px] font-mono text-white/80">LIVE</span>
                          </div>
                          <p className="text-[9px] font-bold text-white truncate">
                            {profile.displayName}
                          </p>
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Room Card
                      </p>
                    </button>
                  )}

                  {/* 7. Room Chat Bubble (SVIP 6..9) */}
                  {!isVipPlusTab && selectedTier.tier >= 6 && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('chat_bubble')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center w-full">
                        <div
                          className={`w-full px-2 py-2 rounded-xl border ${selectedTier.borderAccent} bg-gradient-to-r ${selectedTier.ribbonGradient} text-[9px] font-extrabold text-white text-center shadow`}
                        >
                          {selectedBadgeText} Chat
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Room Chat Bubble
                      </p>
                    </button>
                  )}

                  {/* 8. Mic Wave (SVIP 6..9) */}
                  {!isVipPlusTab && selectedTier.tier >= 6 && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('mic_wave')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center">
                        <div className="relative w-12 h-12 rounded-full flex items-center justify-center">
                          <span
                            className="room-speak-ripple absolute inset-0 rounded-full border-2"
                            style={{ borderColor: selectedTier.accentHex }}
                          />
                          <div className="w-9 h-9 rounded-full bg-black/45 border border-white/20 flex items-center justify-center">
                            <Mic className="w-4 h-4" style={{ color: selectedTier.accentHex }} />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Mic Wave
                      </p>
                    </button>
                  )}

                  {/* 9. Vehicle (Every SVIP 1..9 has dedicated entrance!) */}
                  {!isVipPlusTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedItem('vehicle');
                        triggerEntrancePreview();
                      }}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center w-full">
                        <EntryRideArtwork
                          artType={effectiveRideArtType}
                          accentHex={selectedRideEntry?.accentHex || selectedTier.accentHex}
                          secondaryHex={selectedRideEntry?.secondaryHex || selectedTier.secondaryHex}
                          customImageUrl={effectiveRideCustomImage}
                          className="w-16 h-12"
                        />
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Vehicle
                      </p>
                    </button>
                  )}

                  {/* 10. Special Gift Notification (SVIP 9) */}
                  {!isVipPlusTab && selectedTier.tier >= 9 && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('gift_notify')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center w-full">
                        <div className="w-full px-2 py-1.5 rounded-xl bg-gradient-to-r from-[#7F1D1D] via-[#B45309] to-[#7F1D1D] border border-[#FDE047]/60 flex items-center justify-center gap-1 shadow">
                          <Gift className="w-4 h-4 text-[#FEF08A]" />
                          <span className="text-[9px] font-black text-white">GIFT FX</span>
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Special Gift Notification
                      </p>
                    </button>
                  )}

                  {/* 11. Mic Skin (SVIP 6..9) */}
                  {!isVipPlusTab && selectedTier.tier >= 6 && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('mic_skin')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center">
                        <div
                          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${selectedTier.ribbonGradient} border border-white/40 flex items-center justify-center shadow-lg`}
                        >
                          <Mic className="w-5 h-5 text-white" />
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Mic Skin
                      </p>
                    </button>
                  )}

                  {/* 12. Room Border (SVIP 7..9) */}
                  {!isVipPlusTab && selectedTier.tier >= 7 && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('room_border')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center w-full">
                        <div
                          className={`w-14 h-12 rounded-xl border-2 p-1 flex items-center justify-center bg-black/35 ${selectedTier.borderAccent}`}
                        >
                          <span className="text-[8px] font-black text-[#FEF08A]">BORDER</span>
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Room Border
                      </p>
                    </button>
                  )}

                  {/* 13. Homepage Effects (SVIP 9) */}
                  {!isVipPlusTab && selectedTier.tier >= 9 && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('homepage_fx')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#DC2626] via-[#FDE047] to-[#B45309] p-0.5 flex items-center justify-center shadow">
                          <div className="w-full h-full rounded-full bg-[#2B080A] flex items-center justify-center">
                            <Sparkles className="w-5 h-5 text-[#FEF08A]" />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        Homepage Effects
                      </p>
                    </button>
                  )}

                  {/* 14. SVIP Upgrade Notification (SVIP 9) */}
                  {!isVipPlusTab && selectedTier.tier >= 9 && (
                    <button
                      type="button"
                      onClick={() => setInspectedItem('upgrade_notify')}
                      className={`group relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-2 min-h-[126px] sm:min-h-[140px] overflow-hidden hover:brightness-110 active:scale-[0.97] transition`}
                    >
                      <div className="flex-1 flex items-center justify-center w-full">
                        <div className="w-full px-2 py-1.5 rounded-xl bg-gradient-to-r from-[#991B1B] via-[#F59E0B] to-[#991B1B] border border-[#FEF08A]/70 flex items-center justify-center gap-1">
                          <BellRing className="w-3.5 h-3.5 text-[#FFFBEB]" />
                          <span className="text-[9px] font-black text-white">SVIP 9!</span>
                        </div>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold text-[#F5DEC0] text-center leading-tight">
                        SVIP Upgrade Notification
                      </p>
                    </button>
                  )}
                </motion.div>
              </AnimatePresence>
            </section>

            {/* SECTION 2: Exclusive Privileges */}
            <section className="space-y-3.5">
              <div className="flex items-center justify-center gap-3">
                <span
                  className="h-px flex-1 max-w-[80px]"
                  style={{ background: `linear-gradient(to left, ${selectedTier.accentHex}, transparent)` }}
                />
                <h2 className={`text-sm sm:text-base font-extrabold tracking-wide ${selectedTier.accentText}`}>
                  {visiblePrivileges.length} Exclusive privileges
                </h2>
                <span
                  className="h-px flex-1 max-w-[80px]"
                  style={{ background: `linear-gradient(to right, ${selectedTier.accentHex}, transparent)` }}
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
                {SVIP_PRIVILEGES.map((perk) => {
                  const Icon = perk.icon;
                  const tierVal = isVipPlusTab ? 0 : selectedTier.tier;
                  const unlockedForTab = perk.minTier <= tierVal;
                  if (!unlockedForTab && tierVal < 6) return null;
                  return (
                    <div
                      key={perk.id}
                      className={`relative rounded-2xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-3 sm:p-4 flex flex-col items-center text-center gap-2.5 ${
                        unlockedForTab ? '' : 'opacity-45'
                      }`}
                    >
                      {!unlockedForTab && (
                        <span className="absolute top-2 right-2 text-white/60" title={`Unlocks at SVIP ${perk.minTier}`}>
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                      <div
                        className={`w-12 h-12 rounded-full border ${selectedTier.borderAccent} bg-black/35 flex items-center justify-center`}
                        style={{ boxShadow: unlockedForTab ? `0 0 18px ${selectedTier.glowColor}` : undefined }}
                      >
                        <Icon className="w-5 h-5" style={{ color: selectedTier.accentHex }} />
                      </div>
                      <p className="text-[11px] sm:text-xs font-semibold text-[#F5DEC0] leading-snug">
                        {perk.title}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          /* DAILY BONUS & AUTOMATIC SVIP UNLOCK RATE TABLE TAB */
          <section className="space-y-4">
            <div className={`rounded-3xl border ${selectedTier.borderAccent} ${selectedTier.identityCardBg} p-4 sm:p-5 space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#FDE6B8] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#FACC15]" />
                    <span>Automatic SVIP Activation · Dynamic Tiers</span>
                  </h2>
                  <p className="text-xs text-white/75 mt-1 leading-relaxed">
                    Every coin recharged via Official Seller or Admin adds 1:1 to your{' '}
                    <strong className="text-[#FDE6B8]">This Month points</strong>. Reach any tier&apos;s threshold and{' '}
                    <strong className="text-[#FDE6B8]">SVIP 1–9 activates automatically</strong> and drops that tier&apos;s{' '}
                    <strong className="text-[#FDE6B8]">Entry Ride &amp; Frame directly into your Bag</strong> for {svipSettings.validityDays} days — zero coins deducted!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenWallet}
                  className="min-h-[40px] px-5 rounded-full bg-gradient-to-r from-[#F7D7A8] via-[#E5B87B] to-[#C89353] text-[#2B1708] text-xs font-black whitespace-nowrap shrink-0 hover:brightness-105 active:scale-95 transition"
                >
                  Recharge Now
                </button>
              </div>
            </div>

            <div className="rounded-3xl bg-black/35 border border-white/10 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-white/70">
                    <th className="py-3.5 px-4 font-semibold">Tier</th>
                    <th className="py-3.5 px-4 font-semibold">Guardian Ride</th>
                    <th className="py-3.5 px-4 font-semibold">Monthly Recharge</th>
                    <th className="py-3.5 px-4 font-semibold">INR Value</th>
                    <th className="py-3.5 px-4 font-semibold">Daily Sign-In Bonus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.07] text-xs sm:text-sm">
                  {dailyBonusRows.map((row, idx) => {
                    const reached = currentMonthPoints >= row.points;
                    return (
                      <tr
                        key={row.label}
                        onClick={() => {
                          selectTabByIndex(idx);
                          setActiveTopTab('svip');
                        }}
                        className="cursor-pointer hover:bg-white/[0.05] transition"
                      >
                        <td className="py-3 px-4 font-extrabold text-[#FDE6B8] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {row.label}
                            {reached && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-white/85 whitespace-nowrap">{row.badge}</td>
                        <td className="py-3 px-4 font-mono tabular-nums font-bold text-[#FEF08A] whitespace-nowrap">
                          {formatCompactCoins(row.points)} pts
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums font-bold text-emerald-300 whitespace-nowrap">
                          ₹{row.inr.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-white/80 whitespace-nowrap">
                          {row.dailyReward}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* STICKY BOTTOM STATUS & AUTO-UNLOCK PROGRESS BAR */}
      <div className="fixed bottom-0 left-0 right-0 lg:static lg:mt-8 lg:max-w-5xl lg:mx-auto lg:px-6 z-30">
        <div
          className={`border-t lg:border ${selectedTier.borderAccent} backdrop-blur-md lg:rounded-3xl px-4 py-3.5 sm:px-5 sm:py-4 space-y-2.5 shadow-[0_-12px_36px_rgba(0,0,0,0.65)] pb-safe transition-colors duration-500`}
          style={{ backgroundColor: `${selectedTier.pageBg}F0` }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`p-0.5 rounded-full bg-gradient-to-tr ${selectedTier.ringGradient} shrink-0`}>
                <UserAvatar name={profile.displayName} avatarUrl={profile.avatarUrl} size="sm" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] sm:text-sm font-bold text-[#F5DEC0] truncate">
                  {profile.vipTier > 0
                    ? `SVIP ${profile.vipTier} Active · ${daysRemaining}d left`
                    : "You don't have SVIP"}
                </p>
                <p className="text-[10px] text-white/60 truncate">
                  Auto SVIP 1 at {formatCompactCoins(svipSettings.svip1Threshold)} · Up to SVIP 9 ({formatCompactCoins(svipSettings.svip9Threshold)})
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenWallet}
              className="min-h-[34px] px-2 text-xs font-semibold text-[#F5DEC0]/85 hover:text-white flex items-center gap-0.5 whitespace-nowrap shrink-0"
            >
              <span>Record</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[#E6CFAF]">This Month points</span>
                <Coins className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                <span className="font-mono tabular-nums font-extrabold text-[#FEF08A]">
                  {currentMonthPoints.toLocaleString()}
                </span>
              </div>

              <div className="h-2 rounded-full bg-white/12 overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className={`h-full rounded-full bg-gradient-to-r ${selectedTier.ringGradient}`}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                <span className="text-white/70">
                  {formatCompactCoins(currentMonthPoints)} points
                </span>
                <span className="text-[#F5DEC0] font-bold flex items-center gap-1">
                  <Crown className="w-3 h-3 text-[#FACC15]" />
                  <span>
                    {selectedBadgeText} · {formatCompactCoins(selectedTier.cost)} points
                  </span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenWallet}
              className="min-h-[42px] px-5 sm:px-6 rounded-full bg-gradient-to-r from-[#F9DFB8] via-[#E5B87B] to-[#C9914E] text-[#2A1506] text-[13px] sm:text-sm font-black shadow-[0_6px_20px_rgba(229,184,123,0.35)] hover:brightness-105 active:scale-95 transition whitespace-nowrap shrink-0"
            >
              {isSelectedUnlocked ? 'Top Up' : 'Recharge'}
            </button>
          </div>
        </div>
      </div>

      {/* INSPECT IDENTITY ITEM MODAL */}
      {inspectedItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectedItem(null)}
        >
          <div
            className={`w-full max-w-sm rounded-3xl border ${selectedTier.borderAccent} bg-[#1A130E] p-5 space-y-4 text-center shadow-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className={`text-xs font-extrabold ${selectedTier.accentText}`}>
                {selectedBadgeText} Identity Preview
              </span>
              <button
                type="button"
                onClick={() => setInspectedItem(null)}
                aria-label="Close preview"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 flex flex-col items-center justify-center gap-3">
              {inspectedItem === 'coins' && <GoldCoinsStackGraphic />}
              {inspectedItem === 'title' && (
                <div className="space-y-2 flex flex-col items-center">
                  <div
                    className={`px-5 py-2 rounded-xl bg-gradient-to-r ${selectedTier.ribbonGradient} border border-white/40 text-white font-black text-base flex items-center gap-2`}
                  >
                    <Crown className="w-4 h-4 text-[#FEF08A]" />
                    <span>{selectedBadgeText}</span>
                  </div>
                  {selectedTier.tier >= 3 && (
                    <div className="space-y-1.5 flex flex-col items-center">
                      <p
                        className={`text-base font-black ${getSvipNameClass(selectedTier.tier)}`}
                      >
                        {profile.displayName} ({selectedTier.tier >= 7 ? 'Rainbow VIP Shine' : 'Golden Prism Shine'})
                      </p>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-mono ${getSvipIdChipClass(
                          selectedTier.tier
                        )}`}
                      >
                        <span className={`selectable-id ${getSvipIdClass(selectedTier.tier)}`}>
                          ID:{formatDisplayId(profile.yariId)}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              )}
              {inspectedItem === 'medal' && (
                <GuardianCrestDisplay
                  tier={selectedTier.tier}
                  isVipPlusTab={isVipPlusTab}
                  emblemImage={selectedTier.emblemImage}
                  name={selectedTier.guardianName}
                  className="w-28 h-28"
                />
              )}
              {(inspectedItem === 'frame' || inspectedItem === 'custom_frame') && (
                <div className="flex flex-col items-center gap-2">
                  <UserAvatar
                    name={profile.displayName}
                    avatarUrl={profile.avatarUrl}
                    avatarFrame={isVipPlusTab ? 'none' : `svip${selectedTier.tier}_frame`}
                    vipTier={selectedTier.tier}
                    size="xl"
                  />
                  {inspectedItem === 'custom_frame' && (
                    <span
                      className={`px-3 py-0.5 rounded-full bg-gradient-to-r ${selectedTier.ribbonGradient} border border-white/40 text-xs font-black text-white`}
                    >
                      {profile.displayName}
                    </span>
                  )}
                </div>
              )}
              {inspectedItem === 'room_card' && (
                <div className={`w-full h-24 rounded-2xl border ${selectedTier.borderAccent} bg-gradient-to-br ${selectedTier.stageGradient} p-4 flex flex-col justify-between text-left`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#FEF08A]">{selectedBadgeText} ROOM</span>
                    <span className="text-[10px] font-mono text-white/80">LIVE</span>
                  </div>
                  <p className="text-sm font-extrabold text-white truncate">{profile.displayName}&apos;s Room</p>
                </div>
              )}
              {inspectedItem === 'vehicle' && (
                <EntryRideArtwork
                  artType={effectiveRideArtType}
                  accentHex={selectedRideEntry?.accentHex || selectedTier.accentHex}
                  secondaryHex={selectedRideEntry?.secondaryHex || selectedTier.secondaryHex}
                  customImageUrl={effectiveRideCustomImage}
                  className="w-40 h-28"
                />
              )}
              {inspectedItem === 'chat_bubble' && (
                <div className={`px-4 py-2.5 rounded-2xl border ${selectedTier.borderAccent} bg-gradient-to-r ${selectedTier.ribbonGradient} text-xs font-extrabold text-white shadow`}>
                  [{selectedBadgeText}] Welcome everyone to the voice stage!
                </div>
              )}
              {(inspectedItem === 'mic_wave' || inspectedItem === 'mic_skin') && (
                <div className={`w-16 h-16 rounded-2xl border ${selectedTier.borderAccent} bg-gradient-to-br ${selectedTier.ribbonGradient} flex items-center justify-center shadow-lg`}>
                  <Mic className="w-7 h-7 text-white" />
                </div>
              )}
              {inspectedItem === 'room_border' && (
                <div className={`w-full h-20 rounded-2xl border-4 ${selectedTier.borderAccent} bg-black/40 flex items-center justify-center text-xs font-black text-[#FEF08A]`}>
                  {selectedBadgeText} Sovereign Room Border
                </div>
              )}
              {(inspectedItem === 'gift_notify' || inspectedItem === 'homepage_fx' || inspectedItem === 'upgrade_notify') && (
                <div className={`w-full px-4 py-3 rounded-2xl border ${selectedTier.borderAccent} bg-gradient-to-r ${selectedTier.ribbonGradient} text-xs font-black text-white shadow-xl flex items-center justify-center gap-2`}>
                  <Sparkles className="w-4 h-4 text-[#FEF08A]" />
                  <span>{selectedBadgeText} Exclusive Global Stage Effect</span>
                </div>
              )}

              <p className="text-xs text-white/75 leading-relaxed">
                {isSelectedUnlocked
                  ? `Unlocked on your account! Your ${selectedBadgeText} Entry Ride & Frame are automatically saved in your Bag.`
                  : `Automatically unlocks when your ${currentMonthLabel} recharge reaches ${formatCompactCoins(selectedTier.cost)} Coins (₹${selectedTier.inrTarget.toLocaleString()}). Need ${formatCompactCoins(remainingPoints)} more (~₹${remainingInrApprox.toLocaleString()}).`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setInspectedItem(null);
                if (!isSelectedUnlocked) onOpenWallet();
              }}
              className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#F9DFB8] via-[#E5B87B] to-[#C9914E] text-[#2A1506] text-sm font-black"
            >
              {isSelectedUnlocked ? 'Awesome' : `Recharge to Auto-Unlock ${selectedBadgeText}`}
            </button>
          </div>
        </div>
      )}

      {/* ROOM CARD SHOWCASE MODAL (VIP+ & SVIP 1..9) */}
      {showRoomCardsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRoomCardsModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl bg-[#1A130E] border border-[#E5B87B]/40 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#FDE6B8]">
                Room Card Showcase (VIP+ &amp; SVIP 1–9)
              </h3>
              <button
                type="button"
                onClick={() => setShowRoomCardsModal(false)}
                aria-label="Close showcase"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[vipPlusSpec, ...effectiveTiers].map((t) => {
                const label = t.tier === 0 ? 'VIP+' : `SVIP ${t.tier}`;
                const unlocked = t.tier === 0 ? profile.vipTier >= 1 : profile.vipTier >= t.tier;
                return (
                  <div
                    key={label}
                    className={`relative rounded-2xl border ${t.borderAccent} bg-gradient-to-r ${t.stageGradient} p-3 flex items-center gap-3 overflow-hidden`}
                  >
                    <GuardianCrestDisplay
                      tier={t.tier}
                      isVipPlusTab={t.tier === 0}
                      emblemImage={t.emblemImage}
                      name={t.guardianName}
                      className="w-11 h-11 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-md bg-gradient-to-r ${t.ribbonGradient} text-[10px] font-black text-white`}>
                          {label}
                        </span>
                        {unlocked && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      </div>
                      <p className="text-xs font-bold text-white truncate mt-1">{t.guardianName}</p>
                      <p className="text-[10px] font-mono text-white/70">{formatCompactCoins(t.cost)} pts</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SVIP AUTO-UNLOCK RULES MODAL (`?` BUTTON) */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#1A130E] border border-[#E5B87B]/40 p-5 space-y-4 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#FDE6B8] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#FACC15]" />
                <span>How Automatic SVIP Works</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Close rules"
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-white/80 leading-relaxed">
              <p>
                <strong className="text-[#FEF08A]">1. Recharge Auto-Unlock:</strong> Every coin recharged via Official Seller or Admin adds 1:1 to your Monthly SVIP Points. Reaching a tier&apos;s threshold unlocks it automatically for {svipSettings.validityDays} days — zero coins deducted!
              </p>
              <p>
                <strong className="text-[#FEF08A]">2. Automatic Bag Delivery:</strong> The moment any tier (SVIP 1–9) unlocks, its dedicated Entry Ride and SVIP Frame drop straight into your Bag (Mine) and equip automatically!
              </p>
              <p>
                <strong className="text-[#FEF08A]">3. Tiers (SVIP 1–5):</strong>{' '}
                SVIP 1 = {formatCompactCoins(svipSettings.svip1Threshold)} · SVIP 2 = {formatCompactCoins(svipSettings.svip2Threshold)} · SVIP 3 = {formatCompactCoins(svipSettings.svip3Threshold)} · SVIP 4 = {formatCompactCoins(svipSettings.svip4Threshold)} · SVIP 5 = {formatCompactCoins(svipSettings.svip5Threshold)}
              </p>
              <p>
                <strong className="text-[#FEF08A]">4. High Tiers (SVIP 6–9):</strong>{' '}
                SVIP 6 = {formatCompactCoins(svipSettings.svip6Threshold)} · SVIP 7 = {formatCompactCoins(svipSettings.svip7Threshold)} · SVIP 8 = {formatCompactCoins(svipSettings.svip8Threshold)} · SVIP 9 = {formatCompactCoins(svipSettings.svip9Threshold)}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
              <span className="text-white/65">Wallet Balance:</span>
              <span className="font-mono font-bold text-[#FEF08A]">
                {userPrivate.coinBalance.toLocaleString()} Coins
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowRulesModal(false);
                onOpenWallet();
              }}
              className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#F9DFB8] via-[#E5B87B] to-[#C9914E] text-[#2A1506] text-sm font-black"
            >
              Go to Wallet &amp; Recharge
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
