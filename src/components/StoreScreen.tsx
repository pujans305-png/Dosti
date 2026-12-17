import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  Clock,
  Crown,
  Lock,
  Play,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  getItemPriceForDuration,
  getMergedPrivateFrames,
  getMergedStoreEntries,
  getMergedStoreFrames,
  getMergedStoreThemes,
  getOriginalPriceForDuration,
  getStarsForRarity,
  getStoreEntryById,
  getStoreFrameById,
  getStoreThemeById,
  subscribeLiveStoreCatalog,
  type StoreDurationDays,
  type StoreEntryItem,
  type StoreFrameItem,
  type StoreThemeItem,
} from '../lib/storeCatalog';
import { equipBagItem, purchaseStoreItem } from '../lib/firestoreService';
import { formatDisplayId } from '../lib/crypto';
import { getSvipIdClass } from '../lib/assets';
import {
  playSvipEntrySound,
  stopSvipEntrySound,
  unlockSvipEntryAudio,
} from '../lib/svipEntryAudio';
import type {
  AvatarFrameKey,
  EntryEffectKey,
  PublicProfile,
  StoreInventoryItem,
  StoreItemCategory,
  UserPrivate,
} from '../types/yari';
import { EntryRideArtwork, RoomEntryBanner } from './EntryRideArtwork';
import {
  CoinDotIcon,
  GoldStarRating,
  OrnateAvatarFrameSvg,
  StoreThemeArt,
} from './StoreArtwork';
import { UserAvatar } from './UserAvatar';

interface StoreScreenProps {
  profile: PublicProfile;
  userPrivate: UserPrivate;
  isAdmin?: boolean;
  initialTab?: 'frames' | 'private' | 'entry' | 'bag';
  onBack: () => void;
  onOpenWallet: () => void;
  onOpenAdminStore?: () => void;
  onOpenAdminPrivateStore?: () => void;
}

type ScreenMode = 'store' | 'mine';
type StoreCatalogTab = 'frame' | 'theme' | 'vehicle' | 'official';
type MineTab =
  | 'frame'
  | 'theme'
  | 'vehicle'
  | 'custom_id'
  | 'room_card'
  | 'chat_bubbles'
  | 'mic_wave'
  | 'mic_skin';

const DURATION_CHOICES: { days: StoreDurationDays; label: string }[] = [
  { days: 3, label: '3 Days' },
  { days: 7, label: '7 Days' },
  { days: 15, label: '15 Days' },
];

const MINE_TABS: { key: MineTab; label: string }[] = [
  { key: 'frame', label: 'Frame' },
  { key: 'theme', label: 'Theme' },
  { key: 'vehicle', label: 'Vehicle' },
  { key: 'custom_id', label: 'Custom id' },
  { key: 'room_card', label: 'Room Card' },
  { key: 'chat_bubbles', label: 'RoomChat Bubbles' },
  { key: 'mic_wave', label: 'Mic Wave' },
  { key: 'mic_skin', label: 'Mic Skin' },
];

function formatCompactCoins(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  return n.toLocaleString();
}

function formatRemainingDays(expiresAtMs: number): { label: string; expired: boolean; permanent: boolean } {
  if (expiresAtMs === 0) {
    return { label: 'Permanent', expired: false, permanent: true };
  }
  const diff = expiresAtMs - Date.now();
  if (diff <= 0) {
    return { label: 'Expired', expired: true, permanent: false };
  }
  const days = Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  return { label: `${days}Days`, expired: false, permanent: false };
}

function GoldenTabUnderline() {
  return (
    <svg
      viewBox="0 0 36 8"
      fill="none"
      className="w-8 h-2 mx-auto mt-1"
      aria-hidden="true"
    >
      <path
        d="M4 2.5 Q18 8 32 2.5"
        stroke="#FACC15"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StoreScreen({
  profile,
  userPrivate,
  isAdmin = false,
  initialTab = 'frames',
  onBack,
  onOpenWallet,
  onOpenAdminStore,
  onOpenAdminPrivateStore,
}: StoreScreenProps) {
  const [screenMode, setScreenMode] = useState<ScreenMode>(
    initialTab === 'bag' ? 'mine' : 'store'
  );
  const [storeTab, setStoreTab] = useState<StoreCatalogTab>(() => {
    if (initialTab === 'entry') return 'vehicle';
    if (initialTab === 'private' && isAdmin) return 'official';
    return 'frame';
  });
  const [mineTab, setMineTab] = useState<MineTab>('frame');
  const [catalogTick, setCatalogTick] = useState(0);

  useEffect(() => {
    return subscribeLiveStoreCatalog(() => setCatalogTick((t) => t + 1));
  }, []);

  const liveFrames = useMemo(() => {
    void catalogTick;
    return getMergedStoreFrames(false);
  }, [catalogTick]);

  const livePrivateFrames = useMemo(() => {
    void catalogTick;
    return getMergedPrivateFrames(false);
  }, [catalogTick]);

  const liveThemes = useMemo(() => {
    void catalogTick;
    return getMergedStoreThemes(false);
  }, [catalogTick]);

  const liveVehicles = useMemo(() => {
    void catalogTick;
    return getMergedStoreEntries(false);
  }, [catalogTick]);

  // Owned inventory from Firestore
  const [inventory, setInventory] = useState<StoreInventoryItem[]>([]);
  useEffect(() => {
    const q = query(
      collection(db, 'store_inventory'),
      where('uid', '==', profile.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setInventory(snap.docs.map((d) => d.data() as StoreInventoryItem));
      },
      () => {
        // Keep current inventory on transient hiccup
      }
    );
    return unsub;
  }, [profile.uid]);

  const ownedFrameMap = useMemo(() => {
    const map = new Map<string, StoreInventoryItem>();
    inventory.forEach((item) => {
      if (item.itemType === 'frame') map.set(item.itemId, item);
    });
    return map;
  }, [inventory]);

  const ownedThemeMap = useMemo(() => {
    const map = new Map<string, StoreInventoryItem>();
    inventory.forEach((item) => {
      if (item.itemType === 'theme') map.set(item.itemId, item);
    });
    return map;
  }, [inventory]);

  const ownedVehicleMap = useMemo(() => {
    const map = new Map<string, StoreInventoryItem>();
    inventory.forEach((item) => {
      if (item.itemType === 'entry') map.set(item.itemId, item);
    });
    return map;
  }, [inventory]);

  const ownedFrames = useMemo(() => {
    void catalogTick;
    const realItems = inventory
      .filter((i) => i.itemType === 'frame')
      .map((inv) => ({ inv, spec: getStoreFrameById(inv.itemId) }))
      .filter((r): r is { inv: StoreInventoryItem; spec: StoreFrameItem } => Boolean(r.spec));

    const seen = new Set(realItems.map((r) => r.spec.id));
    const maxVip = Math.min(9, Math.max(0, Number(profile.vipTier || 0)));
    for (let t = maxVip; t >= 1; t--) {
      const fid = `svip${t}_frame`;
      if (!seen.has(fid)) {
        const spec = getStoreFrameById(fid);
        if (spec) {
          realItems.unshift({
            inv: {
              id: `${profile.uid}_frame_${fid}`,
              uid: profile.uid,
              itemType: 'frame',
              itemId: fid,
              itemName: spec.name,
              expiresAtMs: profile.vipExpiresAtMs || Date.now() + 30 * 24 * 60 * 60 * 1000,
              lastTxId: profile.lastTxId || 'svip_unlock',
              purchasedAt: null,
              updatedAt: null,
            },
            spec,
          });
        }
      }
    }
    return realItems;
  }, [inventory, catalogTick, profile.vipTier, profile.vipExpiresAtMs, profile.uid, profile.lastTxId]);

  const ownedThemes = useMemo(() => {
    void catalogTick;
    return inventory
      .filter((i) => i.itemType === 'theme')
      .map((inv) => ({ inv, spec: getStoreThemeById(inv.itemId) }))
      .filter((r): r is { inv: StoreInventoryItem; spec: StoreThemeItem } => Boolean(r.spec));
  }, [inventory, catalogTick]);

  const ownedVehicles = useMemo(() => {
    void catalogTick;
    const realItems = inventory
      .filter((i) => i.itemType === 'entry')
      .map((inv) => ({ inv, spec: getStoreEntryById(inv.itemId) }))
      .filter((r): r is { inv: StoreInventoryItem; spec: StoreEntryItem } => Boolean(r.spec));

    const seen = new Set(realItems.map((r) => r.spec.id));
    const maxVip = Math.min(9, Math.max(0, Number(profile.vipTier || 0)));
    for (let t = maxVip; t >= 1; t--) {
      const eid = `svip${t}_ride`;
      if (!seen.has(eid)) {
        const spec = getStoreEntryById(eid);
        if (spec) {
          realItems.unshift({
            inv: {
              id: `${profile.uid}_entry_${eid}`,
              uid: profile.uid,
              itemType: 'entry',
              itemId: eid,
              itemName: spec.name,
              expiresAtMs: profile.vipExpiresAtMs || Date.now() + 30 * 24 * 60 * 60 * 1000,
              lastTxId: profile.lastTxId || 'svip_unlock',
              purchasedAt: null,
              updatedAt: null,
            },
            spec,
          });
        }
      }
    }
    return realItems;
  }, [inventory, catalogTick, profile.vipTier, profile.vipExpiresAtMs, profile.uid, profile.lastTxId]);

  // Live animations / previews
  const [livePreviewVehicle, setLivePreviewVehicle] = useState<StoreEntryItem | null>(null);
  const [livePreviewFrame, setLivePreviewFrame] = useState<StoreFrameItem | null>(null);
  const [livePreviewTheme, setLivePreviewTheme] = useState<StoreThemeItem | null>(null);

  useEffect(() => {
    if (!livePreviewVehicle) return;
    const t = window.setTimeout(() => {
      setLivePreviewVehicle(null);
      stopSvipEntrySound();
    }, 3000);
    return () => window.clearTimeout(t);
  }, [livePreviewVehicle]);

  useEffect(() => {
    return () => stopSvipEntrySound();
  }, []);

  const triggerVehiclePreview = (vehicle: StoreEntryItem) => {
    unlockSvipEntryAudio();
    playSvipEntrySound({ artType: vehicle.artType });
    setLivePreviewVehicle(null);
    window.requestAnimationFrame(() => setLivePreviewVehicle(vehicle));
  };

  // Bottom purchase sheet (exact video layout: artwork + play + stars + 3/7/15 Days + Buy)
  const [sheetTarget, setSheetTarget] = useState<{
    itemType: StoreItemCategory;
    frame?: StoreFrameItem;
    theme?: StoreThemeItem;
    vehicle?: StoreEntryItem;
  } | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<StoreDurationDays>(3);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const openPurchaseSheet = (
    itemType: StoreItemCategory,
    item: StoreFrameItem | StoreThemeItem | StoreEntryItem
  ) => {
    setSelectedDuration(3);
    if (itemType === 'frame') {
      setSheetTarget({ itemType: 'frame', frame: item as StoreFrameItem });
    } else if (itemType === 'theme') {
      setSheetTarget({ itemType: 'theme', theme: item as StoreThemeItem });
    } else {
      setSheetTarget({ itemType: 'entry', vehicle: item as StoreEntryItem });
    }
  };

  const handleConfirmPurchase = async () => {
    if (!sheetTarget || busyAction) return;
    const item =
      sheetTarget.itemType === 'frame'
        ? sheetTarget.frame
        : sheetTarget.itemType === 'theme'
          ? sheetTarget.theme
          : sheetTarget.vehicle;
    if (!item) return;

    setBusyAction(true);
    try {
      const res = await purchaseStoreItem({
        profile,
        itemType: sheetTarget.itemType,
        itemId: item.id,
        durationDays: selectedDuration,
        autoEquip: true,
      });
      flash(
        'ok',
        `${item.name} ${res.costCoins === 0 ? 'claimed for free' : 'purchased'} & equipped for ${selectedDuration} Days!`
      );
      if (sheetTarget.itemType === 'entry' && sheetTarget.vehicle) {
        triggerVehiclePreview(sheetTarget.vehicle);
      }
      setSheetTarget(null);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to complete Store purchase.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleEquipToggle = async (
    itemType: StoreItemCategory,
    itemId: AvatarFrameKey | EntryEffectKey
  ) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      await equipBagItem({
        uid: profile.uid,
        itemType,
        itemId,
      });
      if (itemId === 'none') {
        flash(
          'ok',
          itemType === 'frame'
            ? 'Avatar Frame unequipped.'
            : itemType === 'theme'
              ? 'Room Theme reset to default.'
              : 'Vehicle Entry unequipped.'
        );
      } else {
        const label =
          itemType === 'frame'
            ? getStoreFrameById(itemId)?.name || itemId
            : itemType === 'theme'
              ? getStoreThemeById(itemId)?.name || itemId
              : getStoreEntryById(itemId)?.name || itemId;
        flash('ok', `${label} is now active!`);
        if (itemType === 'entry') {
          const v = getStoreEntryById(itemId);
          if (v) triggerVehiclePreview(v);
        }
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to update item.');
    } finally {
      setBusyAction(false);
    }
  };

  const sheetItem = sheetTarget
    ? sheetTarget.itemType === 'frame'
      ? sheetTarget.frame
      : sheetTarget.itemType === 'theme'
        ? sheetTarget.theme
        : sheetTarget.vehicle
    : null;
  const sheetPrice = sheetItem ? getItemPriceForDuration(sheetItem, selectedDuration) : 0;
  const sheetOriginalPrice = sheetItem
    ? getOriginalPriceForDuration(sheetItem, selectedDuration)
    : 0;
  const sheetCanAfford = userPrivate.coinBalance >= sheetPrice;
  const sheetIsPrivateFrame = Boolean(
    sheetTarget?.itemType === 'frame' && sheetTarget.frame?.isPrivate
  );

  const sheetOwnedRecord = sheetTarget && sheetItem
    ? sheetTarget.itemType === 'frame'
      ? ownedFrameMap.get(sheetItem.id)
      : sheetTarget.itemType === 'theme'
        ? ownedThemeMap.get(sheetItem.id)
        : ownedVehicleMap.get(sheetItem.id)
    : undefined;
  const sheetOwnedActive = Boolean(
    sheetOwnedRecord && !formatRemainingDays(sheetOwnedRecord.expiresAtMs).expired
  );
  const sheetIsEquipped = Boolean(
    sheetTarget &&
      sheetItem &&
      ((sheetTarget.itemType === 'frame' && profile.avatarFrame === sheetItem.id) ||
        (sheetTarget.itemType === 'theme' && profile.equippedTheme === sheetItem.id) ||
        (sheetTarget.itemType === 'entry' && profile.entryEffect === sheetItem.id))
  );

  return (
    <div className="min-h-screen bg-[#0B1219] text-white pb-24 lg:pb-12 lg:rounded-3xl lg:overflow-hidden lg:border lg:border-white/[0.07]">
      {/* Full-Stage Animated Car / Vehicle Entry Show */}
      <RoomEntryBanner
        entry={livePreviewVehicle}
        userName={profile.displayName}
        userAvatar={profile.avatarUrl}
        avatarFrame={profile.avatarFrame}
        vipTier={profile.vipTier}
      />

      {/* Full-Stage Live Avatar Frame Spotlight Preview */}
      <AnimatePresence>
        {livePreviewFrame && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLivePreviewFrame(null)}
            className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-xs rounded-3xl bg-[#131C26] border border-white/10 p-6 text-center space-y-4 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setLivePreviewFrame(null)}
                aria-label="Close frame preview"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white/80 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="pt-4 pb-2 flex items-center justify-center">
                <div className="relative w-32 h-32 flex items-center justify-center">
                  <div
                    className="absolute inset-0 rounded-full blur-2xl opacity-60 svip-aura-pulse"
                    style={{ backgroundColor: livePreviewFrame.glowRgba }}
                  />
                  <UserAvatar
                    name={profile.displayName}
                    avatarUrl={profile.avatarUrl}
                    avatarFrame={livePreviewFrame.id}
                    vipTier={profile.vipTier}
                    size="xl"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <GoldStarRating
                  stars={getStarsForRarity(livePreviewFrame.rarity, livePreviewFrame.stars)}
                />
                <h3 className="text-lg font-extrabold text-white">{livePreviewFrame.name}</h3>
                <p className="text-xs text-white/65">{livePreviewFrame.subtitle}</p>
              </div>
              {!livePreviewFrame.isPrivate && (
                <button
                  type="button"
                  onClick={() => {
                    const f = livePreviewFrame;
                    setLivePreviewFrame(null);
                    openPurchaseSheet('frame', f);
                  }}
                  className="w-full min-h-[44px] rounded-full bg-[#F7C948] text-[#111318] text-sm font-extrabold"
                >
                  Select Duration · Buy
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Stage Live Room Theme Wallpaper Preview */}
      <AnimatePresence>
        {livePreviewTheme && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLivePreviewTheme(null)}
            className="fixed inset-0 z-[75] bg-black/85 backdrop-blur-sm flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-xs aspect-[9/15] rounded-3xl overflow-hidden border border-white/15 shadow-2xl flex flex-col justify-between"
            >
              <StoreThemeArt theme={livePreviewTheme} className="absolute inset-0 w-full h-full" />
              <div className="relative z-10 p-4 flex items-center justify-between">
                <span className="text-xs font-bold text-white/90 drop-shadow">
                  Room Theme Preview
                </span>
                <button
                  type="button"
                  onClick={() => setLivePreviewTheme(null)}
                  aria-label="Close theme preview"
                  className="w-9 h-9 rounded-full bg-black/45 backdrop-blur flex items-center justify-center text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="relative z-10 p-5 bg-gradient-to-t from-black/90 via-black/60 to-transparent space-y-3 text-center">
                <GoldStarRating stars={livePreviewTheme.stars} />
                <h3 className="text-lg font-extrabold text-white">{livePreviewTheme.name}</h3>
                <p className="text-xs text-white/75">{livePreviewTheme.subtitle}</p>
                <button
                  type="button"
                  onClick={() => {
                    const th = livePreviewTheme;
                    setLivePreviewTheme(null);
                    openPurchaseSheet('theme', th);
                  }}
                  className="w-full min-h-[44px] rounded-full bg-[#F7C948] text-[#111318] text-sm font-extrabold"
                >
                  {getItemPriceForDuration(livePreviewTheme, 3) === 0
                    ? 'Claim Free Theme'
                    : `Buy Theme · ${getItemPriceForDuration(livePreviewTheme, 3).toLocaleString()}/3 Days`}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== STICKY TOP HEADER (EXACT VIDEO LAYOUT) ==================== */}
      <header className="sticky top-0 z-30 bg-[#0B1219]/95 backdrop-blur-md">
        <div className="h-[54px] px-3 sm:px-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-h-[44px] min-w-[44px] -ml-1 flex items-center justify-center text-white/90 hover:text-white active:scale-95 transition"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <h1 className="text-[18px] font-bold tracking-tight text-white">
            {screenMode === 'store' ? 'Store' : 'Mine'}
          </h1>

          <div className="flex items-center gap-2">
            {isAdmin && onOpenAdminPrivateStore && (
              <button
                type="button"
                onClick={onOpenAdminPrivateStore}
                title="Admin Private Frames"
                aria-label="Admin Private Frames"
                className="min-h-[36px] px-2.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 flex items-center gap-1 text-[11px] font-bold text-emerald-300"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Private</span>
              </button>
            )}
            {isAdmin && onOpenAdminStore && (
              <button
                type="button"
                onClick={onOpenAdminStore}
                title="Admin Store Manager"
                aria-label="Admin Store Manager"
                className="min-h-[36px] min-w-[36px] rounded-full bg-white/[0.08] border border-white/10 flex items-center justify-center text-[#FACC15]"
              >
                <Shield className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setScreenMode((m) => (m === 'store' ? 'mine' : 'store'))}
              className="min-h-[40px] px-2.5 text-[15px] font-semibold text-white/90 hover:text-[#FACC15] transition whitespace-nowrap"
            >
              {screenMode === 'store' ? 'Mine' : 'Store'}
            </button>
          </div>
        </div>

        {/* CATEGORY TAB BAR WITH GOLDEN SMILE ARC UNDERLINE */}
        {screenMode === 'store' ? (
          <div className="px-4 sm:px-6 pt-1 pb-2 flex items-center justify-between gap-2 border-b border-white/[0.06]">
            <div className="flex items-center gap-6 sm:gap-9 overflow-x-auto no-scrollbar">
              {(
                [
                  { key: 'frame', label: 'Frame' },
                  { key: 'theme', label: 'Theme' },
                  { key: 'vehicle', label: 'Vehicle' },
                  ...(isAdmin ? [{ key: 'official' as const, label: 'Private' }] : []),
                ] as { key: StoreCatalogTab; label: string }[]
              ).map((tab) => {
                const active = storeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStoreTab(tab.key)}
                    className={`min-h-[42px] pt-1 text-[16px] font-bold transition whitespace-nowrap shrink-0 flex flex-col items-center ${
                      active ? 'text-[#FACC15]' : 'text-[#7C8C9D] hover:text-white/85'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {active ? <GoldenTabUnderline /> : <span className="h-3" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenWallet}
              className="min-h-[34px] px-2.5 rounded-full bg-[#15202B] border border-white/[0.08] flex items-center gap-1.5 shrink-0 hover:border-[#FACC15]/50 transition"
            >
              <CoinDotIcon className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums text-xs font-bold text-[#FEF08A]">
                {formatCompactCoins(userPrivate.coinBalance)}
              </span>
            </button>
          </div>
        ) : (
          <div className="px-4 sm:px-6 pt-1 pb-2 border-b border-white/[0.06] overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-5 min-w-max">
              {MINE_TABS.map((tab) => {
                const active = mineTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setMineTab(tab.key)}
                    className={`min-h-[42px] pt-1 text-[15px] font-bold transition whitespace-nowrap shrink-0 flex flex-col items-center ${
                      active ? 'text-[#FACC15]' : 'text-[#7C8C9D] hover:text-white/85'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {active ? <GoldenTabUnderline /> : <span className="h-3" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* INLINE STATUS TOAST */}
      {feedback && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-3">
          <div
            className={`rounded-2xl border px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-3 ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                : 'bg-rose-500/15 border-rose-400/35 text-rose-100'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-bold opacity-80 hover:opacity-100 shrink-0"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* ==================== MAIN CONTENT GRID ==================== */}
      <main className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-4">
        {/* ==================== STORE MODE ==================== */}
        {screenMode === 'store' && (
          <>
            {/* STORE TAB 1: FRAME */}
            {storeTab === 'frame' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {liveFrames.map((frame) => {
                  const owned = ownedFrameMap.get(frame.id);
                  const isActiveOwned = Boolean(
                    owned && !formatRemainingDays(owned.expiresAtMs).expired
                  );
                  const isEquipped = profile.avatarFrame === frame.id;
                  const price3d = getItemPriceForDuration(frame, 3);
                  const stars = getStarsForRarity(frame.rarity, frame.stars);

                  return (
                    <div
                      key={frame.id}
                      onClick={() => openPurchaseSheet('frame', frame)}
                      className="group cursor-pointer relative rounded-2xl bg-[#131E29] hover:bg-[#162330] border border-white/[0.06] hover:border-[#FACC15]/35 p-3 pt-4 pb-3.5 flex flex-col items-center justify-between gap-2.5 transition"
                    >
                      {/* Top-right Play Preview button (exact video 0:06) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLivePreviewFrame(frame);
                        }}
                        aria-label={`Preview ${frame.name}`}
                        className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-white/[0.12] hover:bg-white/[0.22] flex items-center justify-center text-white transition"
                      >
                        <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                      </button>

                      {/* Owned / Using subtle marker top-left */}
                      {(isEquipped || isActiveOwned) && (
                        <span
                          className={`absolute top-2.5 left-2.5 text-[10px] font-bold ${
                            isEquipped ? 'text-[#F43F5E]' : 'text-[#FACC15]'
                          }`}
                        >
                          {isEquipped ? 'Using' : 'Owned'}
                        </span>
                      )}

                      {/* Ornate Frame Showcase */}
                      <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center my-1">
                        <div className="w-[62%] h-[62%] rounded-full bg-[#0A1118]/90 border border-white/[0.05]" />
                        {frame.customImageUrl ? (
                          <img
                            src={frame.customImageUrl}
                            alt={frame.name}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-contain"
                          />
                        ) : (
                          <OrnateAvatarFrameSvg
                            frameId={frame.id}
                            accentHex={frame.accentHex}
                            secondaryHex={frame.secondaryHex}
                            className="absolute inset-0 w-full h-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] group-hover:scale-105 transition-transform"
                          />
                        )}
                      </div>

                      {/* Stars + Name + Price */}
                      <div className="w-full text-center space-y-1">
                        <GoldStarRating stars={stars} />
                        <p className="text-[14px] font-semibold text-white truncate">
                          {frame.name}
                        </p>
                        <div className="flex items-center justify-center gap-1 text-[13px] font-mono tabular-nums">
                          {price3d === 0 ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-sans text-[11px] font-extrabold tracking-wide">
                              FREE
                            </span>
                          ) : (
                            <>
                              <CoinDotIcon className="w-3.5 h-3.5" />
                              <span className="font-bold text-white">{price3d.toLocaleString()}</span>
                              <span className="text-[11px] font-sans text-[#7D8B99]">/3 Days</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* STORE TAB 2: THEME (EXACT VIDEO 0:17 - 0:33) */}
            {storeTab === 'theme' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {liveThemes.map((theme) => {
                  const owned = ownedThemeMap.get(theme.id);
                  const isActiveOwned = Boolean(
                    owned && !formatRemainingDays(owned.expiresAtMs).expired
                  );
                  const isEquipped = profile.equippedTheme === theme.id;
                  const price3d = getItemPriceForDuration(theme, 3);

                  return (
                    <div
                      key={theme.id}
                      onClick={() => openPurchaseSheet('theme', theme)}
                      className="group cursor-pointer relative rounded-2xl overflow-hidden bg-[#131E29] border border-white/[0.07] hover:border-[#FACC15]/40 flex flex-col transition"
                    >
                      {/* Full-bleed Room Theme Poster */}
                      <div className="relative aspect-[3/4] w-full overflow-hidden">
                        <StoreThemeArt
                          theme={theme}
                          className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLivePreviewTheme(theme);
                          }}
                          aria-label={`Preview ${theme.name} theme`}
                          className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur flex items-center justify-center text-white transition"
                        >
                          <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                        </button>
                        {(isEquipped || isActiveOwned) && (
                          <span
                            className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/55 backdrop-blur ${
                              isEquipped ? 'text-[#F43F5E]' : 'text-[#FACC15]'
                            }`}
                          >
                            {isEquipped ? 'Using' : 'Owned'}
                          </span>
                        )}
                        <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-[#0B1219] via-[#0B1219]/70 to-transparent text-center space-y-0.5">
                          <GoldStarRating stars={theme.stars} />
                          <p className="text-[14px] font-semibold text-white truncate">
                            {theme.name}
                          </p>
                        </div>
                      </div>

                      {/* Price Footer */}
                      <div className="py-2.5 px-2 bg-[#131E29] flex items-center justify-center gap-1 text-[13px] font-mono tabular-nums">
                        {price3d === 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-sans text-[11px] font-extrabold tracking-wide">
                            FREE
                          </span>
                        ) : (
                          <>
                            <CoinDotIcon className="w-3.5 h-3.5" />
                            <span className="font-bold text-white">
                              {price3d.toLocaleString()}
                            </span>
                            <span className="text-[11px] font-sans text-[#7D8B99]">/3 Days</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* STORE TAB 3: VEHICLE / CAR ENTRY (EXACT VIDEO 0:34 - 0:56) */}
            {storeTab === 'vehicle' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {liveVehicles.map((vehicle) => {
                  const owned = ownedVehicleMap.get(vehicle.id);
                  const isActiveOwned = Boolean(
                    owned && !formatRemainingDays(owned.expiresAtMs).expired
                  );
                  const isEquipped = profile.entryEffect === vehicle.id;
                  const price3d = getItemPriceForDuration(vehicle, 3);
                  const stars = getStarsForRarity(vehicle.rarity, vehicle.stars);

                  return (
                    <div
                      key={vehicle.id}
                      onClick={() => openPurchaseSheet('entry', vehicle)}
                      className="group cursor-pointer relative rounded-2xl bg-[#131E29] hover:bg-[#162330] border border-white/[0.06] hover:border-[#FACC15]/40 p-3 pt-4 pb-3.5 flex flex-col items-center justify-between gap-2.5 transition"
                    >
                      {/* Top-right Play Animation button (launches full-stage Car Entry!) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerVehiclePreview(vehicle);
                        }}
                        aria-label={`Play ${vehicle.name} entry animation`}
                        className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-white/[0.12] hover:bg-[#FACC15]/25 flex items-center justify-center text-white hover:text-[#FACC15] transition"
                      >
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </button>

                      {(isEquipped || isActiveOwned) && (
                        <span
                          className={`absolute top-2.5 left-2.5 text-[10px] font-bold ${
                            isEquipped ? 'text-[#F43F5E]' : 'text-[#FACC15]'
                          }`}
                        >
                          {isEquipped ? 'Using' : 'Owned'}
                        </span>
                      )}

                      {/* Glossy Car / Bike / Jet / Tuk-Tuk Artwork */}
                      <div className="relative w-28 h-24 sm:w-32 sm:h-26 flex items-center justify-center my-0.5">
                        <EntryRideArtwork
                          artType={vehicle.artType}
                          accentHex={vehicle.accentHex}
                          secondaryHex={vehicle.secondaryHex}
                          customImageUrl={vehicle.customImageUrl}
                          className="w-full h-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform"
                        />
                      </div>

                      {/* Stars + Name + Price */}
                      <div className="w-full text-center space-y-1">
                        <GoldStarRating stars={stars} />
                        <p className="text-[14px] font-semibold text-white truncate">
                          {vehicle.name}
                        </p>
                        <div className="flex items-center justify-center gap-1 text-[13px] font-mono tabular-nums">
                          {price3d === 0 ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-sans text-[11px] font-extrabold tracking-wide">
                              FREE
                            </span>
                          ) : (
                            <>
                              <CoinDotIcon className="w-3.5 h-3.5" />
                              <span className="font-bold text-white">{price3d.toLocaleString()}</span>
                              <span className="text-[11px] font-sans text-[#7D8B99]">/3 Days</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* STORE TAB 4: ADMIN-ONLY PRIVATE OFFICIAL FRAMES */}
            {isAdmin && storeTab === 'official' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#131E29] border border-emerald-400/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white">Official Team Frames</h2>
                    <p className="text-xs text-[#8E9EAD] mt-0.5">
                      Reserved for Room Support, Official Staff, Country Managers, BD &amp; Agency
                      Heads. Admin grants these directly to your ID.
                    </p>
                  </div>
                  {isAdmin && (onOpenAdminPrivateStore || onOpenAdminStore) && (
                    <button
                      type="button"
                      onClick={onOpenAdminPrivateStore || onOpenAdminStore}
                      className="min-h-[38px] px-4 rounded-full bg-[#F7C948] text-[#111318] text-xs font-extrabold shrink-0"
                    >
                      Send Official Frame
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {livePrivateFrames.map((frame) => {
                    const owned = ownedFrameMap.get(frame.id);
                    const isActiveOwned = Boolean(
                      owned && !formatRemainingDays(owned.expiresAtMs).expired
                    );
                    const isEquipped = profile.avatarFrame === frame.id;

                    return (
                      <div
                        key={frame.id}
                        onClick={() => setLivePreviewFrame(frame)}
                        className="cursor-pointer relative rounded-2xl bg-[#131E29] border border-white/[0.08] p-3.5 flex flex-col items-center justify-between gap-2.5"
                      >
                        <span className="text-[10px] font-bold text-[#FACC15]">
                          {frame.exclusiveRole || 'Official'}
                        </span>
                        <div className="relative w-24 h-24 flex items-center justify-center">
                          <UserAvatar
                            name={profile.displayName}
                            avatarUrl={profile.avatarUrl}
                            avatarFrame={frame.id}
                            size="lg"
                          />
                        </div>
                        <div className="w-full text-center space-y-2">
                          <GoldStarRating stars={3} />
                          <p className="text-sm font-semibold text-white truncate">{frame.name}</p>
                          {isActiveOwned ? (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleEquipToggle('frame', isEquipped ? 'none' : frame.id);
                              }}
                              className={`w-full min-h-[36px] rounded-full border text-xs font-bold transition ${
                                isEquipped
                                  ? 'border-[#F43F5E] text-[#F43F5E] bg-[#F43F5E]/10'
                                  : 'border-[#FACC15] text-[#FACC15] hover:bg-[#FACC15]/10'
                              }`}
                            >
                              {isEquipped ? 'Using' : 'Use'}
                            </button>
                          ) : (
                            <div className="w-full min-h-[34px] rounded-full bg-white/[0.05] text-[#8E9EAD] text-[11px] font-semibold flex items-center justify-center gap-1">
                              <Lock className="w-3 h-3 text-[#FACC15]" />
                              <span>Admin Grant Only</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* ==================== MINE (MY ITEMS) MODE (EXACT VIDEO 0:57 - 1:17) ==================== */}
        {screenMode === 'mine' && (
          <>
            {/* MINE -> FRAME */}
            {mineTab === 'frame' && (
              <>
                {ownedFrames.length === 0 ? (
                  <MineEmptyState onBuyNow={() => { setStoreTab('frame'); setScreenMode('store'); }} />
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {ownedFrames.map(({ inv, spec }) => {
                      const rem = formatRemainingDays(inv.expiresAtMs);
                      const isEquipped = profile.avatarFrame === spec.id;
                      const stars = getStarsForRarity(spec.rarity, spec.stars);

                      return (
                        <div
                          key={inv.id}
                          className="relative rounded-2xl bg-[#131E29] border border-white/[0.06] p-3.5 flex flex-col items-center justify-between gap-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => setLivePreviewFrame(spec)}
                            aria-label={`Preview ${spec.name}`}
                            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/[0.12] flex items-center justify-center text-white"
                          >
                            <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                          </button>

                          <div className="relative w-24 h-24 flex items-center justify-center my-1">
                            <UserAvatar
                              name={profile.displayName}
                              avatarUrl={profile.avatarUrl}
                              avatarFrame={spec.id}
                              size="lg"
                            />
                          </div>

                          <div className="w-full text-center space-y-1.5">
                            <GoldStarRating stars={stars} />
                            <p className="text-[14px] font-semibold text-white truncate">
                              {spec.name}
                            </p>
                            <p className="text-[11px] text-[#8E9EAD] flex items-center justify-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{rem.label}</span>
                            </p>

                            {rem.expired ? (
                              spec.isPrivate || spec.id.startsWith('private_') ? (
                                <div className="w-full min-h-[36px] rounded-full bg-white/[0.05] text-[#8E9EAD] text-[11px] font-semibold flex items-center justify-center gap-1">
                                  <Lock className="w-3 h-3 text-[#FACC15]" />
                                  <span>Admin Grant Only</span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openPurchaseSheet('frame', spec)}
                                  className="w-full min-h-[36px] rounded-full border border-[#FACC15] text-[#FACC15] text-xs font-bold"
                                >
                                  Renew
                                </button>
                              )
                            ) : (
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                  void handleEquipToggle('frame', isEquipped ? 'none' : spec.id)
                                }
                                className={`w-full min-h-[36px] rounded-full border text-xs font-bold transition ${
                                  isEquipped
                                    ? 'border-[#F43F5E] text-[#F43F5E] bg-[#F43F5E]/10'
                                    : 'border-[#FACC15] text-[#FACC15] hover:bg-[#FACC15]/10'
                                }`}
                              >
                                {isEquipped ? 'Using' : 'Use'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* MINE -> THEME */}
            {mineTab === 'theme' && (
              <>
                {ownedThemes.length === 0 ? (
                  <MineEmptyState onBuyNow={() => { setStoreTab('theme'); setScreenMode('store'); }} />
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {ownedThemes.map(({ inv, spec }) => {
                      const rem = formatRemainingDays(inv.expiresAtMs);
                      const isEquipped = profile.equippedTheme === spec.id;

                      return (
                        <div
                          key={inv.id}
                          className="relative rounded-2xl overflow-hidden bg-[#131E29] border border-white/[0.07] flex flex-col"
                        >
                          <div className="relative aspect-[3/4] w-full">
                            <StoreThemeArt theme={spec} className="w-full h-full" />
                            <button
                              type="button"
                              onClick={() => setLivePreviewTheme(spec)}
                              aria-label={`Preview ${spec.name}`}
                              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/50 flex items-center justify-center text-white"
                            >
                              <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                            </button>
                            <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-[#0B1219] via-[#0B1219]/75 to-transparent text-center space-y-0.5">
                              <GoldStarRating stars={spec.stars} />
                              <p className="text-[14px] font-semibold text-white truncate">
                                {spec.name}
                              </p>
                              <p className="text-[11px] text-[#9BA9B8] flex items-center justify-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>{rem.label}</span>
                              </p>
                            </div>
                          </div>
                          <div className="p-2.5 bg-[#131E29]">
                            {rem.expired ? (
                              <button
                                type="button"
                                onClick={() => openPurchaseSheet('theme', spec)}
                                className="w-full min-h-[36px] rounded-full border border-[#FACC15] text-[#FACC15] text-xs font-bold"
                              >
                                Renew
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                  void handleEquipToggle('theme', isEquipped ? 'none' : spec.id)
                                }
                                className={`w-full min-h-[36px] rounded-full border text-xs font-bold transition ${
                                  isEquipped
                                    ? 'border-[#F43F5E] text-[#F43F5E] bg-[#F43F5E]/10'
                                    : 'border-[#FACC15] text-[#FACC15] hover:bg-[#FACC15]/10'
                                }`}
                              >
                                {isEquipped ? 'Using' : 'Use'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* MINE -> VEHICLE */}
            {mineTab === 'vehicle' && (
              <>
                {ownedVehicles.length === 0 ? (
                  <MineEmptyState
                    onBuyNow={() => {
                      setStoreTab('vehicle');
                      setScreenMode('store');
                    }}
                  />
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {ownedVehicles.map(({ inv, spec }) => {
                      const rem = formatRemainingDays(inv.expiresAtMs);
                      const isEquipped = profile.entryEffect === spec.id;
                      const stars = getStarsForRarity(spec.rarity, spec.stars);

                      return (
                        <div
                          key={inv.id}
                          className="relative rounded-2xl bg-[#131E29] border border-white/[0.06] p-3.5 flex flex-col items-center justify-between gap-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => triggerVehiclePreview(spec)}
                            aria-label={`Play ${spec.name}`}
                            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/[0.12] flex items-center justify-center text-white"
                          >
                            <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                          </button>

                          <div className="w-28 h-24 flex items-center justify-center my-0.5">
                            <EntryRideArtwork
                              artType={spec.artType}
                              accentHex={spec.accentHex}
                              secondaryHex={spec.secondaryHex}
                              customImageUrl={spec.customImageUrl}
                              className="w-full h-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
                            />
                          </div>

                          <div className="w-full text-center space-y-1.5">
                            <GoldStarRating stars={stars} />
                            <p className="text-[14px] font-semibold text-white truncate">
                              {spec.name}
                            </p>
                            <p className="text-[11px] text-[#8E9EAD] flex items-center justify-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{rem.label}</span>
                            </p>

                            {rem.expired ? (
                              <button
                                type="button"
                                onClick={() => openPurchaseSheet('entry', spec)}
                                className="w-full min-h-[36px] rounded-full border border-[#FACC15] text-[#FACC15] text-xs font-bold"
                              >
                                Renew
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                  void handleEquipToggle('entry', isEquipped ? 'none' : spec.id)
                                }
                                className={`w-full min-h-[36px] rounded-full border text-xs font-bold transition ${
                                  isEquipped
                                    ? 'border-[#F43F5E] text-[#F43F5E] bg-[#F43F5E]/10'
                                    : 'border-[#FACC15] text-[#FACC15] hover:bg-[#FACC15]/10'
                                }`}
                              >
                                {isEquipped ? 'Using' : 'Use'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* MINE -> CUSTOM ID (matches video 1:06) */}
            {mineTab === 'custom_id' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#131E29] border border-white/[0.06] p-4 flex flex-col items-center justify-between gap-3 text-center">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#F59E0B] via-[#E11D48] to-[#7C3AED] flex flex-col items-center justify-center border-2 border-[#FEF08A] shadow-lg">
                    <Crown className="w-5 h-5 text-[#FEF08A] mb-0.5" />
                    <span
                      className={`font-mono text-sm font-black selectable-id ${getSvipIdClass(
                        profile.vipTier,
                        'text-white'
                      )}`}
                    >
                      {formatDisplayId(profile.yariId)}
                    </span>
                  </div>
                  <div className="space-y-1 w-full">
                    <p className="text-sm font-semibold text-white">My DOSTI ID</p>
                    <p className="text-[11px] text-[#FACC15]">Active Account ID</p>
                    <div className="pt-1">
                      <span className="inline-flex items-center justify-center w-full min-h-[34px] rounded-full border border-[#F43F5E] text-[#F43F5E] text-xs font-bold">
                        Using
                      </span>
                    </div>
                  </div>
                </div>

                {profile.vipTier > 0 && (
                  <div className="rounded-2xl bg-[#131E29] border border-[#FACC15]/30 p-4 flex flex-col items-center justify-between gap-3 text-center">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#78350F] via-[#B45309] to-[#451A03] flex flex-col items-center justify-center border-2 border-[#FDE047] shadow-lg">
                      <span className="text-lg font-black text-[#FEF08A]">SVIP</span>
                      <span className="text-xs font-bold text-white">Tier {profile.vipTier}</span>
                    </div>
                    <div className="space-y-1 w-full">
                      <p className="text-sm font-semibold text-white">SID · SVIP {profile.vipTier}</p>
                      <p className="text-[11px] text-[#FACC15]">SVIP Privilege</p>
                      <div className="pt-1">
                        <span className="inline-flex items-center justify-center w-full min-h-[34px] rounded-full border border-[#F43F5E] text-[#F43F5E] text-xs font-bold">
                          Using
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MINE -> ROOM CARD / CHAT BUBBLES / MIC WAVE / MIC SKIN */}
            {(mineTab === 'room_card' ||
              mineTab === 'chat_bubbles' ||
              mineTab === 'mic_wave' ||
              mineTab === 'mic_skin') && (
              <>
                {mineTab === 'room_card' && profile.vipTier > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-[#131E29] border border-[#FACC15]/30 p-4 flex flex-col items-center justify-between gap-3 text-center">
                      <div className="w-full h-20 rounded-xl bg-gradient-to-r from-[#3B1E0C] via-[#78350F] to-[#2A1508] border border-[#FACC15]/50 flex items-center justify-center gap-2 px-3">
                        <UserAvatar
                          name={profile.displayName}
                          avatarUrl={profile.avatarUrl}
                          avatarFrame={profile.avatarFrame}
                          vipTier={profile.vipTier}
                          size="sm"
                        />
                        <div className="text-left min-w-0">
                          <p className="text-xs font-bold text-[#FEF08A] truncate">
                            {profile.displayName}
                          </p>
                          <p className="text-[10px] text-white/75">SVIP {profile.vipTier} Card</p>
                        </div>
                      </div>
                      <div className="space-y-1 w-full">
                        <GoldStarRating stars={profile.vipTier >= 7 ? 3 : 2} />
                        <p className="text-sm font-semibold text-white">SVIP Room Card</p>
                        <p className="text-[11px] text-[#FACC15]">SVIP Privilege</p>
                        <span className="inline-flex items-center justify-center w-full min-h-[34px] rounded-full border border-[#F43F5E] text-[#F43F5E] text-xs font-bold">
                          Using
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (mineTab === 'chat_bubbles' || mineTab === 'mic_wave' || mineTab === 'mic_skin') &&
                  profile.vipTier >= 6 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-[#131E29] border border-[#FACC15]/30 p-4 flex flex-col items-center justify-between gap-3 text-center">
                      <div className="w-full h-20 rounded-xl bg-gradient-to-r from-[#0D4A2E] via-[#4338CA] to-[#991B1B] border border-[#FACC15]/50 flex flex-col items-center justify-center px-3">
                        <Sparkles className="w-5 h-5 text-[#FEF08A] mb-1" />
                        <p className="text-xs font-extrabold text-white">
                          SVIP {profile.vipTier}{' '}
                          {mineTab === 'chat_bubbles'
                            ? 'Chat Bubble'
                            : mineTab === 'mic_wave'
                              ? 'Mic Wave'
                              : 'Mic Skin'}
                        </p>
                      </div>
                      <div className="space-y-1 w-full">
                        <GoldStarRating stars={3} />
                        <p className="text-sm font-semibold text-white">
                          {mineTab === 'chat_bubbles'
                            ? 'SVIP Room Chat Bubble'
                            : mineTab === 'mic_wave'
                              ? 'SVIP Dynamic Mic Wave'
                              : 'SVIP Sovereign Mic Skin'}
                        </p>
                        <p className="text-[11px] text-[#FACC15]">Unlocked with SVIP {profile.vipTier}</p>
                        <span className="inline-flex items-center justify-center w-full min-h-[34px] rounded-full border border-[#F43F5E] text-[#F43F5E] text-xs font-bold">
                          Using
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <MineEmptyState
                    onBuyNow={() => {
                      setStoreTab('frame');
                      setScreenMode('store');
                    }}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* ==================== VIDEO-EXACT PURCHASE BOTTOM SHEET (0:37 - 0:51) ==================== */}
      <AnimatePresence>
        {sheetTarget && sheetItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busyAction && setSheetTarget(null)}
            className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#131A22] border-t sm:border border-white/10 p-5 pb-7 space-y-5 shadow-2xl"
            >
              {/* Close button top-right */}
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => setSheetTarget(null)}
                  aria-label="Close purchase sheet"
                  className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-[#8E9EAD] hover:text-white transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Large Centered Artwork + Play Animation Trigger */}
              <div className="flex flex-col items-center text-center -mt-4 space-y-2.5">
                <div className="relative flex items-center justify-center">
                  {sheetTarget.itemType === 'frame' && sheetTarget.frame && (
                    <div className="relative w-32 h-32 flex items-center justify-center">
                      <UserAvatar
                        name={profile.displayName}
                        avatarUrl={profile.avatarUrl}
                        avatarFrame={sheetTarget.frame.id}
                        size="xl"
                      />
                    </div>
                  )}

                  {sheetTarget.itemType === 'theme' && sheetTarget.theme && (
                    <div className="w-28 h-36 rounded-2xl overflow-hidden border border-white/15 shadow-lg">
                      <StoreThemeArt theme={sheetTarget.theme} className="w-full h-full" />
                    </div>
                  )}

                  {sheetTarget.itemType === 'entry' && sheetTarget.vehicle && (
                    <div className="w-44 h-36 flex items-center justify-center">
                      <EntryRideArtwork
                        artType={sheetTarget.vehicle.artType}
                        accentHex={sheetTarget.vehicle.accentHex}
                        secondaryHex={sheetTarget.vehicle.secondaryHex}
                        customImageUrl={sheetTarget.vehicle.customImageUrl}
                        className="w-full h-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)]"
                      />
                    </div>
                  )}

                  {/* Circular Play Button right next to artwork (exact video 0:37 & 0:46!) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (sheetTarget.itemType === 'entry' && sheetTarget.vehicle) {
                        triggerVehiclePreview(sheetTarget.vehicle);
                      } else if (sheetTarget.itemType === 'frame' && sheetTarget.frame) {
                        setLivePreviewFrame(sheetTarget.frame);
                      } else if (sheetTarget.itemType === 'theme' && sheetTarget.theme) {
                        setLivePreviewTheme(sheetTarget.theme);
                      }
                    }}
                    aria-label="Play animated preview"
                    className="absolute -top-1 -right-8 w-8 h-8 rounded-full bg-white/15 hover:bg-[#FACC15]/30 border border-white/20 flex items-center justify-center text-white hover:text-[#FACC15] transition"
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </button>
                </div>

                <GoldStarRating
                  stars={getStarsForRarity(
                    sheetItem.rarity,
                    'stars' in sheetItem ? sheetItem.stars : undefined
                  )}
                />

                <h3 className="text-[18px] font-bold text-white">
                  {sheetItem.name}{' '}
                  {sheetTarget.itemType === 'entry'
                    ? 'Vehicle'
                    : sheetTarget.itemType === 'theme'
                      ? 'Theme'
                      : 'Frame'}
                </h3>
                <p className="text-xs text-[#8E9EAD] max-w-xs">{sheetItem.subtitle}</p>
              </div>

              {/* 3 DURATION SELECTOR CARDS: 3 Days | 7 Days | 15 Days (EXACT VIDEO 0:37) */}
              {!sheetIsPrivateFrame && (
                <div className="grid grid-cols-3 gap-2.5">
                  {DURATION_CHOICES.map((choice) => {
                    const active = selectedDuration === choice.days;
                    return (
                      <button
                        key={choice.days}
                        type="button"
                        onClick={() => setSelectedDuration(choice.days)}
                        className={`relative overflow-hidden min-h-[54px] rounded-xl border text-[15px] font-semibold transition flex items-center justify-center ${
                          active
                            ? 'bg-[#1A212B] border-[#FACC15] text-[#FACC15]'
                            : 'bg-[#1A222C] border-white/[0.08] text-white/75 hover:border-white/20'
                        }`}
                      >
                        <span>{choice.label}</span>
                        {active && (
                          <span className="absolute bottom-0 right-0 w-5 h-5 bg-[#FACC15] rounded-tl-lg flex items-center justify-center">
                            <Check className="w-3 h-3 text-[#111318] stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Already owned? Let user equip/unequip immediately too */}
              {sheetOwnedActive && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => {
                    void handleEquipToggle(
                      sheetTarget.itemType,
                      sheetIsEquipped ? 'none' : sheetItem.id
                    );
                    setSheetTarget(null);
                  }}
                  className={`w-full min-h-[42px] rounded-full border text-sm font-bold transition ${
                    sheetIsEquipped
                      ? 'border-[#F43F5E] text-[#F43F5E] bg-[#F43F5E]/10'
                      : 'border-[#FACC15] text-[#FACC15] bg-[#FACC15]/10'
                  }`}
                >
                  {sheetIsEquipped ? 'Currently Using · Tap to Remove' : 'Already Owned · Use Now'}
                </button>
              )}

              {/* BOTTOM PRICE & WARM GOLD BUY BUTTON (EXACT VIDEO 0:37) */}
              {!sheetIsPrivateFrame && (
                <div className="flex items-center justify-between gap-4 pt-1">
                  <div className="min-w-0">
                    {sheetPrice === 0 ? (
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-extrabold tracking-wide">
                          FREE · 0 COINS
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5">
                          <CoinDotIcon className="w-4 h-4" />
                          <span className="font-mono tabular-nums text-[19px] font-extrabold text-[#FACC15]">
                            {sheetPrice.toLocaleString()}
                          </span>
                        </div>
                        <p className="font-mono tabular-nums text-[12px] text-[#7D8B99] line-through pl-5">
                          {sheetOriginalPrice.toLocaleString()}
                        </p>
                      </>
                    )}
                  </div>

                  {sheetCanAfford ? (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleConfirmPurchase()}
                      className="flex-1 max-w-[220px] min-h-[48px] rounded-full bg-[#F7C948] hover:bg-[#FACC15] text-[#111318] text-[16px] font-extrabold shadow-[0_8px_22px_rgba(247,201,72,0.3)] active:scale-[0.98] transition disabled:opacity-50"
                    >
                      {busyAction
                        ? sheetPrice === 0
                          ? 'Claiming...'
                          : 'Buying...'
                        : sheetOwnedActive
                          ? 'Extend'
                          : sheetPrice === 0
                            ? 'Claim Free'
                            : 'Buy'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSheetTarget(null);
                        onOpenWallet();
                      }}
                      className="flex-1 max-w-[220px] min-h-[48px] rounded-full bg-[#F7C948] hover:bg-[#FACC15] text-[#111318] text-[15px] font-extrabold active:scale-[0.98] transition"
                    >
                      Recharge Coins
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MineEmptyState({ onBuyNow }: { onBuyNow: () => void }) {
  return (
    <div className="py-20 px-6 flex flex-col items-center justify-center text-center space-y-4">
      <div className="w-20 h-20 rounded-3xl bg-[#131E29] border border-white/[0.06] flex items-center justify-center text-[#38BDF8]">
        <Sparkles className="w-9 h-9 opacity-80" />
      </div>
      <p className="text-sm text-[#8E9EAD]">No items in your package, go and buy now</p>
      <button
        type="button"
        onClick={onBuyNow}
        className="min-h-[44px] px-10 rounded-full bg-[#F7C948] hover:bg-[#FACC15] text-[#111318] text-sm font-extrabold shadow-lg active:scale-95 transition"
      >
        Buy Now
      </button>
    </div>
  );
}
