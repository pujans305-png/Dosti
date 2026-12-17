import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Check,
  Clock,
  Coins,
  Crown,
  Eye,
  EyeOff,
  Infinity as InfinityIcon,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import { uploadCustomAsset } from '../lib/avatarUpload';
import {
  adminDeleteStoreCatalogItem,
  adminFindUserByIdNumber,
  adminGrantStoreItemToUser,
  adminRevokeUserBagItem,
  adminSeedDefaultStoreCatalog,
  adminSetUserStoreCosmetics,
  adminUpsertStoreCatalogItem,
} from '../lib/firestoreService';
import {
  getMergedStoreEntries,
  getMergedStoreFrames,
  getMergedStoreThemes,
  getMergedSvipEntries,
  getMergedSvipFrames,
  getRarityBadgeStyle,
  getStoreEntryById,
  getStoreFrameById,
  getStoreThemeById,
  sanitizeFrameCustom,
  subscribeLiveStoreCatalog,
  type StoreDurationDays,
  type StoreEntryItem,
  type StoreFrameItem,
  type StoreThemeItem,
} from '../lib/storeCatalog';
import type {
  EntryArtType,
  FrameEffectType,
  PublicProfile,
  StoreInventoryItem,
  StoreItemCategory,
  StoreRarity,
} from '../types/yari';
import { EntryRideArtwork, RoomEntryBanner } from './EntryRideArtwork';
import { StoreThemeArt } from './StoreArtwork';
import { UserAvatar } from './UserAvatar';

interface AdminStoreManagerProps {
  adminProfile: PublicProfile;
  users: PublicProfile[];
  onFeedback: (msg: string) => void;
}

type StudioTab = 'frames' | 'entry' | 'themes' | 'svip' | 'users';

const RARITY_OPTIONS: StoreRarity[] = ['RARE', 'EPIC', 'LEGENDARY', 'MYTHIC'];

const FRAME_EFFECT_OPTIONS: { key: FrameEffectType; label: string }[] = [
  { key: 'spin_halo', label: 'Spinning Aura Halo' },
  { key: 'pulse_glow', label: 'Pulse Breath Glow' },
  { key: 'rainbow_shimmer', label: 'Rainbow Shimmer' },
  { key: 'sparkle_orbit', label: 'Sparkle Orbit' },
  { key: 'float_breath', label: 'Floating Gentle' },
  { key: 'none', label: 'Static (No Animation)' },
];

const THEME_SCENE_OPTIONS: { key: StoreThemeItem['sceneType']; label: string }[] = [
  { key: 'ocean_fantasy', label: 'Ocean Fantasy' },
  { key: 'cyber_nights', label: 'Cyber Nights' },
  { key: 'enchanted_garden', label: 'Enchanted Garden' },
  { key: 'imperial_glory', label: 'Imperial Glory' },
  { key: 'skybound_future', label: 'Skybound Future' },
  { key: 'midnight_sports_car', label: 'Midnight Sports Car' },
  { key: 'ganesha_temple', label: 'Ganesha Temple' },
  { key: 'burj_khalifa', label: 'Burj Khalifa' },
  { key: 'wolf_moon', label: 'Wolf Moon' },
  { key: 'midnight_city', label: 'Midnight City' },
  { key: 'glacier_night', label: 'Glacier Night' },
  { key: 'nightclub_pulse', label: 'Nightclub Pulse' },
];

const ENTRY_ART_OPTIONS: { key: EntryArtType; label: string }[] = [
  { key: 'bull_racer', label: 'Bull Racer (Red Car)' },
  { key: 'bull_buddies', label: 'Bull Buddies Squad' },
  { key: 'hell_rider', label: 'Hell Rider Flame Bike' },
  { key: 'star_fighter', label: 'Star Fighter Jet' },
  { key: 'panda_racer', label: 'Panda Racer GT' },
  { key: 'lightning_blade', label: 'Lightning Blade' },
  { key: 'tuk_tuk', label: 'Desi Tuk Tuk Auto' },
  { key: 'blue_sports_car', label: 'Blue Sports Car' },
  { key: 'sports_car', label: 'Orange Sports Car' },
  { key: 'motorcycle', label: 'Gold Motorcycle' },
  { key: 'sweet_corgi', label: 'Sweet Corgi Ride' },
  { key: 'elephant_jet', label: 'Elephant Jet Ski' },
  { key: 'duck_float', label: 'Golden Duck Float' },
  { key: 'dragon', label: 'Emperor Dragon' },
  { key: 'chariot', label: 'Phoenix Chariot' },
  { key: 'supercar', label: 'Neon Hypercar' },
  { key: 'pegasus', label: 'Pegasus Wings' },
  { key: 'yacht', label: 'Luxury Cruise Yacht' },
  { key: 'wolf', label: 'Thunder Wolf' },
  { key: 'jet', label: 'Private Jet' },
  { key: 'palace', label: 'Maharaja Palace' },
];

const COLOR_PRESETS: { label: string; accent: string; secondary: string }[] = [
  { label: 'Imperial Gold', accent: '#FACC15', secondary: '#B45309' },
  { label: 'Royal Violet', accent: '#C084FC', secondary: '#6D28D9' },
  { label: 'Sakura Rose', accent: '#F472B6', secondary: '#BE185D' },
  { label: 'Arctic Blue', accent: '#38BDF8', secondary: '#0369A1' },
  { label: 'Cyber Neon', accent: '#2DD4BF', secondary: '#06B6D4' },
  { label: 'Phoenix Flame', accent: '#FB923C', secondary: '#DC2626' },
  { label: 'Crimson Mythic', accent: '#FDE047', secondary: '#DC2626' },
  { label: 'Emerald King', accent: '#34D399', secondary: '#047857' },
];

function formatCompact(n: number): string {
  if (n <= 0) return 'FREE';
  if (n >= 10_000_000) {
    const cr = n / 10_000_000;
    return `${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(1)} Cr`;
  }
  if (n >= 100_000) {
    const l = n / 100_000;
    return `${l % 1 === 0 ? l.toFixed(0) : l.toFixed(1)} L`;
  }
  return n.toLocaleString();
}

export function AdminStoreManager({
  adminProfile,
  users,
  onFeedback,
}: AdminStoreManagerProps) {
  const [studioTab, setStudioTab] = useState<StudioTab>('frames');
  const [catalogTick, setCatalogTick] = useState(0);
  const [seeding, setSeeding] = useState(false);

  // Live preview Entry Banner
  const [previewEntryBanner, setPreviewEntryBanner] = useState<StoreEntryItem | null>(null);

  // Create / Edit Catalog Item Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingIsExisting, setEditingIsExisting] = useState(false);
  const [formType, setFormType] = useState<StoreItemCategory>('frame');
  const [formId, setFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formArrivalPhrase, setFormArrivalPhrase] = useState('');
  const [formRarity, setFormRarity] = useState<StoreRarity>('LEGENDARY');
  const [formPrice7d, setFormPrice7d] = useState('3000000');
  const [formPrice30d, setFormPrice30d] = useState('9000000');
  const [formPricePerm, setFormPricePerm] = useState('25000000');
  const [formAccentHex, setFormAccentHex] = useState('#FACC15');
  const [formSecondaryHex, setFormSecondaryHex] = useState('#F59E0B');
  const [formArtType, setFormArtType] = useState<EntryArtType>('dragon');
  const [formSceneType, setFormSceneType] = useState<StoreThemeItem['sceneType']>('ocean_fantasy');
  const [formFrameScale, setFormFrameScale] = useState('1.38');
  const [formFrameEffect, setFormFrameEffect] = useState<FrameEffectType>('spin_halo');
  const [formCustomImageUrl, setFormCustomImageUrl] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formSortOrder, setFormSortOrder] = useState('10');
  const [savingItem, setSavingItem] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modify User Store & Bag state
  const [userSearchInput, setUserSearchInput] = useState('');
  const [searchingUser, setSearchingUser] = useState(false);
  const [selectedUser, setSelectedUser] = useState<PublicProfile | null>(null);
  const [selectedUserBag, setSelectedUserBag] = useState<StoreInventoryItem[]>([]);
  const [grantType, setGrantType] = useState<StoreItemCategory>('frame');
  const [grantItemId, setGrantItemId] = useState<string>('');
  const [grantDuration, setGrantDuration] = useState<StoreDurationDays>(30);
  const [grantEquipNow, setGrantEquipNow] = useState(true);
  const [modifyingUser, setModifyingUser] = useState(false);

  useEffect(() => {
    return subscribeLiveStoreCatalog(() => setCatalogTick((t) => t + 1));
  }, []);

  useEffect(() => {
    if (!previewEntryBanner) return;
    const t = window.setTimeout(() => setPreviewEntryBanner(null), 3000);
    return () => window.clearTimeout(t);
  }, [previewEntryBanner]);

  // Keep selectedUser synced with live users array
  useEffect(() => {
    if (!selectedUser) return;
    const fresh = users.find((u) => u.uid === selectedUser.uid);
    if (fresh) setSelectedUser(fresh);
  }, [users, selectedUser?.uid]);

  // Subscribe to selected user's live Bag inventory
  useEffect(() => {
    if (!selectedUser) {
      setSelectedUserBag([]);
      return;
    }
    const q = query(
      collection(db, 'store_inventory'),
      where('uid', '==', selectedUser.uid)
    );
    return onSnapshot(
      q,
      (snap) => {
        setSelectedUserBag(snap.docs.map((d) => d.data() as StoreInventoryItem));
      },
      () => {
        setSelectedUserBag([]);
      }
    );
  }, [selectedUser?.uid]);

  const allFrames = useMemo(() => {
    void catalogTick;
    return getMergedStoreFrames(true);
  }, [catalogTick]);

  const allEntries = useMemo(() => {
    void catalogTick;
    return getMergedStoreEntries(true);
  }, [catalogTick]);

  const allThemes = useMemo(() => {
    void catalogTick;
    return getMergedStoreThemes(true);
  }, [catalogTick]);

  const allSvipFrames = useMemo(() => {
    void catalogTick;
    return getMergedSvipFrames(true);
  }, [catalogTick]);

  const allSvipEntries = useMemo(() => {
    void catalogTick;
    return getMergedSvipEntries(true);
  }, [catalogTick]);

  // Sync default grant item selection
  useEffect(() => {
    const list =
      grantType === 'frame'
        ? [...allFrames, ...allSvipFrames]
        : grantType === 'theme'
          ? allThemes
          : [...allEntries, ...allSvipEntries];
    if (list.length > 0 && !list.some((i) => i.id === grantItemId)) {
      setGrantItemId(list[0].id);
    }
  }, [grantType, allFrames, allSvipFrames, allEntries, allSvipEntries, allThemes, grantItemId]);

  const openCreateEditor = (type: StoreItemCategory) => {
    setEditingIsExisting(false);
    setFormType(type);
    const slug = `${type}_${Date.now().toString(36).slice(-5)}`;
    setFormId(slug);
    setFormName('');
    setFormSubtitle('');
    setFormArrivalPhrase('');
    setFormRarity('LEGENDARY');
    setFormPrice7d(type === 'frame' ? '0' : type === 'theme' ? '1500000' : '6000000');
    setFormPrice30d(type === 'frame' ? '0' : type === 'theme' ? '4500000' : '18000000');
    setFormPricePerm(type === 'frame' ? '0' : type === 'theme' ? '12000000' : '50000000');
    setFormAccentHex('#FACC15');
    setFormSecondaryHex(type === 'frame' ? '#F59E0B' : '#EC4899');
    setFormArtType('dragon');
    setFormSceneType('ocean_fantasy');
    setFormFrameScale('1.38');
    setFormFrameEffect('spin_halo');
    setFormCustomImageUrl('');
    setFormIsActive(true);
    const count =
      type === 'frame' ? allFrames.length : type === 'theme' ? allThemes.length : allEntries.length;
    setFormSortOrder(String(count + 1));
    setEditorOpen(true);
  };

  const openEditFrame = (f: StoreFrameItem) => {
    setEditingIsExisting(true);
    setFormType('frame');
    setFormId(f.id);
    setFormName(f.name);
    setFormSubtitle(f.subtitle);
    setFormArrivalPhrase('');
    setFormRarity(f.rarity);
    setFormPrice7d(String(f.price7d));
    setFormPrice30d(String(f.price30d));
    setFormPricePerm(String(f.pricePerm));
    setFormAccentHex(f.accentHex);
    setFormSecondaryHex(f.secondaryHex);
    setFormArtType('dragon');
    setFormSceneType('ocean_fantasy');
    setFormFrameScale(String(f.frameConfig?.frameScale ?? 1.38));
    setFormFrameEffect(f.frameConfig?.effect || 'spin_halo');
    setFormCustomImageUrl(f.customImageUrl || '');
    setFormIsActive(f.isActive !== false);
    setFormSortOrder(String(f.sortOrder ?? 10));
    setEditorOpen(true);
  };

  const openEditEntry = (e: StoreEntryItem) => {
    setEditingIsExisting(true);
    setFormType('entry');
    setFormId(e.id);
    setFormName(e.name);
    setFormSubtitle(e.subtitle);
    setFormArrivalPhrase(e.arrivalPhrase);
    setFormRarity(e.rarity);
    setFormPrice7d(String(e.price7d));
    setFormPrice30d(String(e.price30d));
    setFormPricePerm(String(e.pricePerm));
    setFormAccentHex(e.accentHex);
    setFormSecondaryHex(e.secondaryHex);
    setFormArtType(e.artType);
    setFormSceneType('ocean_fantasy');
    setFormCustomImageUrl(e.customImageUrl || '');
    setFormIsActive(e.isActive !== false);
    setFormSortOrder(String(e.sortOrder ?? 10));
    setEditorOpen(true);
  };

  const openEditTheme = (t: StoreThemeItem) => {
    setEditingIsExisting(true);
    setFormType('theme');
    setFormId(t.id);
    setFormName(t.name);
    setFormSubtitle(t.subtitle);
    setFormArrivalPhrase(t.sceneType);
    setFormRarity(t.rarity);
    setFormPrice7d(String(t.price7d));
    setFormPrice30d(String(t.price30d));
    setFormPricePerm(String(t.pricePerm));
    setFormAccentHex(t.accentHex);
    setFormSecondaryHex(t.secondaryHex);
    setFormArtType('dragon');
    setFormSceneType(t.sceneType);
    setFormCustomImageUrl(t.imageUrl || '');
    setFormIsActive(t.isActive !== false);
    setFormSortOrder(String(t.sortOrder ?? 10));
    setEditorOpen(true);
  };

  const handleUploadCustomArt = async (file: File) => {
    setUploadingImg(true);
    try {
      const url = await uploadCustomAsset(file);
      setFormCustomImageUrl(url);
      onFeedback('Custom image uploaded! Preview updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      onFeedback('Please enter an item name.');
      return;
    }
    const parsePrice = (val: string) => {
      const n = Math.floor(Number(val));
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };
    setSavingItem(true);
    try {
      await adminUpsertStoreCatalogItem({
        id: formId,
        itemType: formType,
        name: formName,
        subtitle:
          formSubtitle.trim() ||
          (formType === 'frame'
            ? 'Custom royal avatar frame crafted by Admin'
            : formType === 'theme'
              ? 'Custom room background theme crafted by Admin'
              : 'Custom luxury room arrival effect'),
        arrivalPhrase:
          formType === 'theme'
            ? formSceneType
            : formArrivalPhrase.trim() || `arrived in style with ${formName.trim()}`,
        rarity: formRarity,
        price7d: parsePrice(formPrice7d),
        price30d: parsePrice(formPrice30d),
        pricePerm: parsePrice(formPricePerm),
        accentHex: formAccentHex,
        secondaryHex: formSecondaryHex,
        artType: formArtType,
        customImageUrl: formCustomImageUrl,
        isActive: formIsActive,
        sortOrder: Number(formSortOrder) || 1,
        frameConfig:
          formType === 'frame'
            ? sanitizeFrameCustom({
                frameScale: Number(formFrameScale) || 1.38,
                effect: formFrameEffect,
                accentHex: formAccentHex,
                secondaryHex: formSecondaryHex,
                customImageUrl: formCustomImageUrl,
              })
            : undefined,
      });
      setEditorOpen(false);
      onFeedback(
        `${formType === 'frame' ? 'Frame' : formType === 'theme' ? 'Theme' : 'Entry'} "${formName.trim()}" saved permanently to Firestore!`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save Store item.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteCatalogItem = async (item: { id: string; name: string; isFromDb?: boolean }) => {
    if (!item.isFromDb) {
      onFeedback('Built-in default items can be edited or hidden (Active OFF) instead of deleted.');
      return;
    }
    try {
      await adminDeleteStoreCatalogItem(item.id);
      onFeedback(`Deleted "${item.name}" from Store catalog.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to delete item.');
    }
  };

  const handleToggleItemActive = async (
    item: StoreFrameItem | StoreEntryItem | StoreThemeItem,
    type: StoreItemCategory
  ) => {
    try {
      const entryItem = type === 'entry' ? (item as StoreEntryItem) : null;
      const themeItem = type === 'theme' ? (item as StoreThemeItem) : null;
      const frameItem = type === 'frame' ? (item as StoreFrameItem) : null;
      await adminUpsertStoreCatalogItem({
        id: item.id,
        itemType: type,
        name: item.name,
        subtitle: item.subtitle,
        arrivalPhrase: themeItem ? themeItem.sceneType : entryItem?.arrivalPhrase || '',
        rarity: item.rarity,
        price7d: item.price7d,
        price30d: item.price30d,
        pricePerm: item.pricePerm,
        accentHex: item.accentHex,
        secondaryHex: item.secondaryHex,
        artType: entryItem?.artType || 'dragon',
        customImageUrl: themeItem?.imageUrl || (item as StoreFrameItem | StoreEntryItem).customImageUrl || '',
        isActive: item.isActive === false,
        sortOrder: item.sortOrder ?? 10,
        frameConfig: frameItem?.frameConfig,
      });
      onFeedback(
        `${item.name} is now ${item.isActive === false ? 'VISIBLE in Store' : 'HIDDEN from Store'}.`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update visibility.');
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const added = await adminSeedDefaultStoreCatalog();
      onFeedback(
        added > 0
          ? `Synced ${added} missing Frames, Vehicles, Themes & SVIP 1-9 items to Firestore!`
          : 'All Public Frames, Vehicles, Themes & SVIP 1-9 items are already synced in Firestore!'
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to sync default catalog.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSearchUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = userSearchInput.trim();
    if (!raw) return;
    setSearchingUser(true);
    try {
      // Try exact ID lookup first
      const found = await adminFindUserByIdNumber(raw);
      if (found) {
        setSelectedUser(found);
        return;
      }
      // Fallback name/ID partial match from loaded users
      const qLower = raw.toLowerCase();
      const localMatch = users.find(
        (u) =>
          formatDisplayId(u.yariId).toLowerCase().includes(qLower) ||
          u.displayName.toLowerCase().includes(qLower)
      );
      if (localMatch) {
        setSelectedUser(localMatch);
      } else {
        onFeedback(`No user found matching "${raw}".`);
      }
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'User search failed.');
    } finally {
      setSearchingUser(false);
    }
  };

  const handleGrantToSelectedUser = async () => {
    if (!selectedUser || !grantItemId || modifyingUser) return;
    const item =
      grantType === 'frame'
        ? getStoreFrameById(grantItemId)
        : grantType === 'theme'
          ? getStoreThemeById(grantItemId)
          : getStoreEntryById(grantItemId);
    if (!item) {
      onFeedback('Select a valid Store item first.');
      return;
    }
    setModifyingUser(true);
    try {
      await adminGrantStoreItemToUser({
        targetUid: selectedUser.uid,
        itemType: grantType,
        itemId: item.id,
        itemName: item.name,
        durationDays: grantDuration,
        equipNow: grantEquipNow,
      });
      onFeedback(
        `Granted ${item.name} (${grantDuration === 0 ? 'Permanent' : `${grantDuration}d`}) to ${selectedUser.displayName}'s Bag${grantEquipNow ? ' & equipped!' : '!'}`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to grant item.');
    } finally {
      setModifyingUser(false);
    }
  };

  const handleQuickSetUserCosmetic = async (
    itemType: StoreItemCategory,
    itemId: string
  ) => {
    if (!selectedUser || modifyingUser) return;
    setModifyingUser(true);
    try {
      await adminSetUserStoreCosmetics({
        targetUid: selectedUser.uid,
        ...(itemType === 'frame'
          ? { avatarFrame: itemId }
          : itemType === 'theme'
            ? { equippedTheme: itemId }
            : { entryEffect: itemId }),
      });
      onFeedback(
        itemId === 'none'
          ? `Removed ${itemType} from ${selectedUser.displayName}.`
          : `Equipped ${itemId} on ${selectedUser.displayName}!`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update user item.');
    } finally {
      setModifyingUser(false);
    }
  };

  const handleRevokeBagItem = async (inv: StoreInventoryItem) => {
    if (!selectedUser || modifyingUser) return;
    setModifyingUser(true);
    try {
      await adminRevokeUserBagItem(inv.id);
      // Also unequip if currently active
      if (
        (inv.itemType === 'frame' && selectedUser.avatarFrame === inv.itemId) ||
        (inv.itemType === 'theme' && selectedUser.equippedTheme === inv.itemId) ||
        (inv.itemType === 'entry' && selectedUser.entryEffect === inv.itemId)
      ) {
        await adminSetUserStoreCosmetics({
          targetUid: selectedUser.uid,
          ...(inv.itemType === 'frame'
            ? { avatarFrame: 'none' }
            : inv.itemType === 'theme'
              ? { equippedTheme: 'none' }
              : { entryEffect: 'none' }),
        });
      }
      onFeedback(`Removed ${inv.itemName} from ${selectedUser.displayName}'s Bag.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to revoke bag item.');
    } finally {
      setModifyingUser(false);
    }
  };

  const filteredQuickUsers = useMemo(() => {
    const q = userSearchInput.trim().toLowerCase();
    if (!q) return users.slice(0, 8);
    return users
      .filter(
        (u) =>
          formatDisplayId(u.yariId).toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [users, userSearchInput]);

  return (
    <div className="space-y-5">
      {/* Live Entry Banner Preview */}
      <RoomEntryBanner
        entry={previewEntryBanner}
        userName={selectedUser?.displayName || adminProfile.displayName}
        userAvatar={selectedUser?.avatarUrl || adminProfile.avatarUrl}
        avatarFrame={selectedUser?.avatarFrame || adminProfile.avatarFrame}
        vipTier={selectedUser?.vipTier ?? adminProfile.vipTier}
      />

      {/* Store Admin Header & Sub-Tabs */}
      <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-[#FDE047]" />
              Store Admin Studio (Frames · Vehicles · Themes · SVIP)
            </h2>
            <p className="text-xs text-[#9C92B3] mt-0.5">
              Edit Public Frames (0 Coin = FREE), Entry Vehicles, Room Themes &amp; SVIP 1-9 Gear — all saved permanently in Firestore.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDefaults()}
              className="min-h-[38px] px-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-xs font-bold text-[#FEF08A] hover:bg-white/10 disabled:opacity-60"
            >
              {seeding ? 'Syncing...' : 'Sync Defaults to DB'}
            </button>
            <button
              type="button"
              onClick={() =>
                openCreateEditor(
                  studioTab === 'entry' ? 'entry' : studioTab === 'themes' ? 'theme' : 'frame'
                )
              }
              className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A1002] text-xs font-black inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              New {studioTab === 'entry' ? 'Vehicle' : studioTab === 'themes' ? 'Theme' : 'Frame'}
            </button>
          </div>
        </div>

        {/* 5 Studio Sub-Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 rounded-2xl bg-black/45 border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setStudioTab('frames')}
            className={`min-h-[40px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              studioTab === 'frames'
                ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A1002]'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Frames ({allFrames.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioTab('entry')}
            className={`min-h-[40px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              studioTab === 'entry'
                ? 'bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#F59E0B] text-white'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Vehicles ({allEntries.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioTab('themes')}
            className={`min-h-[40px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              studioTab === 'themes'
                ? 'bg-gradient-to-r from-[#10B981] to-[#38BDF8] text-[#051319]'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <span>Themes ({allThemes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioTab('svip')}
            className={`min-h-[40px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              studioTab === 'svip'
                ? 'bg-gradient-to-r from-[#F43F5E] via-[#F59E0B] to-[#FDE047] text-[#1A0505]'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <span>SVIP 1-9 ({allSvipEntries.length + allSvipFrames.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioTab('users')}
            className={`min-h-[40px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition col-span-2 sm:col-span-1 ${
              studioTab === 'users'
                ? 'bg-gradient-to-r from-[#0EA5E9] to-[#6366F1] text-white'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>User Bags</span>
          </button>
        </div>
      </div>

      {/* ==================== STUDIO TAB 1: FRAMES ==================== */}
      {studioTab === 'frames' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {allFrames.map((frame) => {
            const hidden = frame.isActive === false;
            return (
              <div
                key={frame.id}
                className={`rounded-2xl bg-[#120F1C] border p-4 flex flex-col justify-between gap-3 ${
                  hidden ? 'border-white/10 opacity-60' : 'border-white/12'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      name={adminProfile.displayName}
                      avatarUrl={adminProfile.avatarUrl}
                      avatarFrame={frame.id}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(frame.rarity)}`}
                        >
                          {frame.rarity}
                        </span>
                        {hidden && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold">
                            HIDDEN
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-extrabold text-white truncate mt-0.5">
                        {frame.name}
                      </p>
                      <p className="text-[11px] font-mono text-[#9C92B3] truncate">
                        id: {frame.id}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center rounded-xl bg-black/35 border border-white/[0.06] p-2 text-[11px]">
                  <div>
                    <p className="text-[9px] text-white/50">7 Days</p>
                    <p className="font-mono font-bold text-[#FEF08A]">
                      {formatCompact(frame.price7d)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-white/50">30 Days</p>
                    <p className="font-mono font-bold text-[#FEF08A]">
                      {formatCompact(frame.price30d)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-white/50">Forever</p>
                    <p className="font-mono font-bold text-emerald-300">
                      {formatCompact(frame.pricePerm)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditFrame(frame)}
                    className="flex-1 min-h-[36px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleItemActive(frame, 'frame')}
                    title={hidden ? 'Show in Store' : 'Hide from Store'}
                    className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-bold text-sky-200 inline-flex items-center justify-center gap-1"
                  >
                    {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  {frame.isFromDb && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteCatalogItem(frame)}
                      title="Delete from DB"
                      className="min-h-[36px] px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== STUDIO TAB 2: ENTRY RIDES ==================== */}
      {studioTab === 'entry' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {allEntries.map((entry) => {
            const hidden = entry.isActive === false;
            return (
              <div
                key={entry.id}
                className={`rounded-2xl bg-[#120F1C] border p-4 flex flex-col justify-between gap-3 ${
                  hidden ? 'border-white/10 opacity-60' : 'border-white/12'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-14 h-14 rounded-2xl border ${entry.borderClass} bg-gradient-to-br ${entry.bannerGradient} flex items-center justify-center shrink-0`}
                    >
                      <EntryRideArtwork
                        artType={entry.artType}
                        accentHex={entry.accentHex}
                        secondaryHex={entry.secondaryHex}
                        customImageUrl={entry.customImageUrl}
                        className="w-11 h-11"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(entry.rarity)}`}
                        >
                          {entry.rarity}
                        </span>
                        {hidden && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold">
                            HIDDEN
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-extrabold text-white truncate mt-0.5">
                        {entry.name}
                      </p>
                      <p className="text-[11px] text-[#9C92B3] truncate">
                        {entry.arrivalPhrase}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center rounded-xl bg-black/35 border border-white/[0.06] p-2 text-[11px]">
                  <div>
                    <p className="text-[9px] text-white/50">7 Days</p>
                    <p className="font-mono font-bold text-[#FEF08A]">
                      {formatCompact(entry.price7d)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-white/50">30 Days</p>
                    <p className="font-mono font-bold text-[#FEF08A]">
                      {formatCompact(entry.price30d)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-white/50">Forever</p>
                    <p className="font-mono font-bold text-emerald-300">
                      {formatCompact(entry.pricePerm)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewEntryBanner(entry)}
                    className="min-h-[36px] px-3 rounded-xl bg-[#FDE047]/15 border border-[#FDE047]/35 text-[#FDE047] text-xs font-bold inline-flex items-center justify-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5 fill-[#FDE047]" />
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditEntry(entry)}
                    className="flex-1 min-h-[36px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleItemActive(entry, 'entry')}
                    title={hidden ? 'Show in Store' : 'Hide from Store'}
                    className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 text-sky-200 flex items-center justify-center"
                  >
                    {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  {entry.isFromDb && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteCatalogItem(entry)}
                      title="Delete from DB"
                      className="min-h-[36px] px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== STUDIO TAB 3: ROOM THEMES ==================== */}
      {studioTab === 'themes' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {allThemes.map((theme) => {
            const hidden = theme.isActive === false;
            return (
              <div
                key={theme.id}
                className={`rounded-2xl bg-[#120F1C] border p-4 flex flex-col justify-between gap-3 ${
                  hidden ? 'border-white/10 opacity-60' : 'border-white/12'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-16 h-20 rounded-xl overflow-hidden border border-white/15 shrink-0">
                    <StoreThemeArt theme={theme} className="w-full h-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(theme.rarity)}`}
                      >
                        {theme.rarity}
                      </span>
                      {hidden && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold">
                          HIDDEN
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-extrabold text-white truncate mt-1">{theme.name}</p>
                    <p className="text-[11px] text-[#9C92B3] line-clamp-2">{theme.subtitle}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center rounded-xl bg-black/35 border border-white/[0.06] p-2 text-[11px]">
                  <div>
                    <p className="text-[9px] text-white/50">7 Days</p>
                    <p className="font-mono font-bold text-[#FEF08A]">
                      {formatCompact(theme.price7d)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-white/50">30 Days</p>
                    <p className="font-mono font-bold text-[#FEF08A]">
                      {formatCompact(theme.price30d)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-white/50">Forever</p>
                    <p className="font-mono font-bold text-emerald-300">
                      {formatCompact(theme.pricePerm)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditTheme(theme)}
                    className="flex-1 min-h-[36px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleItemActive(theme, 'theme')}
                    title={hidden ? 'Show in Store' : 'Hide from Store'}
                    className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/10 text-sky-200 flex items-center justify-center"
                  >
                    {hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  {theme.isFromDb && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteCatalogItem(theme)}
                      title="Delete from DB"
                      className="min-h-[36px] px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== STUDIO TAB 4: SVIP 1-9 RIDES & FRAMES ==================== */}
      {studioTab === 'svip' && (
        <div className="space-y-6">
          <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-[#FDE047] flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              SVIP 1–9 Exclusive Vehicle Rides ({allSvipEntries.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {allSvipEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl bg-[#120F1C] border border-[#FDE047]/25 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-14 h-14 rounded-2xl border ${entry.borderClass} bg-gradient-to-br ${entry.bannerGradient} flex items-center justify-center shrink-0`}
                    >
                      <EntryRideArtwork
                        artType={entry.artType}
                        accentHex={entry.accentHex}
                        secondaryHex={entry.secondaryHex}
                        customImageUrl={entry.customImageUrl}
                        className="w-11 h-11"
                      />
                    </div>
                    <div className="min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(entry.rarity)}`}
                      >
                        {entry.rarity}
                      </span>
                      <p className="text-sm font-extrabold text-white truncate mt-0.5">
                        {entry.name}
                      </p>
                      <p className="text-[11px] text-[#9C92B3] truncate">{entry.arrivalPhrase}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewEntryBanner(entry)}
                      className="min-h-[36px] px-3 rounded-xl bg-[#FDE047]/15 border border-[#FDE047]/35 text-[#FDE047] text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Play className="w-3.5 h-3.5 fill-[#FDE047]" />
                      Play
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditEntry(entry)}
                      className="flex-1 min-h-[36px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit SVIP Ride
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-[#FDE047] flex items-center gap-2">
              <Crown className="w-4 h-4" />
              SVIP 1–9 Exclusive Avatar Frames ({allSvipFrames.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {allSvipFrames.map((frame) => (
                <div
                  key={frame.id}
                  className="rounded-2xl bg-[#120F1C] border border-[#FDE047]/25 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      name={adminProfile.displayName}
                      avatarUrl={adminProfile.avatarUrl}
                      avatarFrame={frame.id}
                      size="md"
                    />
                    <div className="min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(frame.rarity)}`}
                      >
                        {frame.rarity}
                      </span>
                      <p className="text-sm font-extrabold text-white truncate mt-0.5">
                        {frame.name}
                      </p>
                      <p className="text-[11px] font-mono text-[#9C92B3] truncate">
                        id: {frame.id}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditFrame(frame)}
                    className="w-full min-h-[36px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit SVIP Frame
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== STUDIO TAB 5: MODIFY USER FRAMES, ENTRY & BAG ==================== */}
      {studioTab === 'users' && (
        <div className="space-y-4">
          {/* Search User by ID Number or Name */}
          <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-4 sm:p-5 space-y-3.5">
            <form onSubmit={(e) => void handleSearchUser(e)} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9C92B3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearchInput}
                  onChange={(e) => setUserSearchInput(e.target.value)}
                  placeholder="Enter User ID number (e.g. 542190) or name..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#09070F] border border-white/10 text-sm text-white placeholder-[#7B7294] focus:outline-none focus:border-[#FDE047]/60"
                />
              </div>
              <button
                type="submit"
                disabled={searchingUser}
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#6366F1] text-white text-xs sm:text-sm font-extrabold shrink-0"
              >
                {searchingUser ? 'Finding...' : 'Find User'}
              </button>
            </form>

            {/* Quick User Selector Pills */}
            <div className="flex flex-wrap gap-2">
              {filteredQuickUsers.map((u) => {
                const isSel = selectedUser?.uid === u.uid;
                return (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => setSelectedUser(u)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition ${
                      isSel
                        ? 'bg-[#7C3AED]/25 border-[#FDE047] text-white'
                        : 'bg-white/[0.03] border-white/10 text-[#CFC7E3] hover:bg-white/[0.07]'
                    }`}
                  >
                    <span className="font-mono text-[#FDE047]">{formatDisplayId(u.yariId)}</span>
                    <span className="truncate max-w-[110px]">{u.displayName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedUser && (
            <div className="rounded-3xl bg-[#120F1C] border border-[#FDE047]/35 p-5 space-y-5">
              {/* Selected User Live Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
                <div className="flex items-center gap-3.5">
                  <UserAvatar
                    name={selectedUser.displayName}
                    avatarUrl={selectedUser.avatarUrl}
                    avatarFrame={selectedUser.avatarFrame}
                    vipTier={selectedUser.vipTier}
                    size="lg"
                  />
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      {selectedUser.displayName}
                    </h3>
                    <p className="text-xs font-mono text-[#FDE047]">
                      ID {formatDisplayId(selectedUser.yariId)} · Lv.{selectedUser.level}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200">
                        Frame:{' '}
                        <strong>
                          {selectedUser.avatarFrame && selectedUser.avatarFrame !== 'none'
                            ? getStoreFrameById(selectedUser.avatarFrame)?.name ||
                              selectedUser.avatarFrame
                            : 'None'}
                        </strong>
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200">
                        Entry:{' '}
                        <strong>
                          {selectedUser.entryEffect && selectedUser.entryEffect !== 'none'
                            ? getStoreEntryById(selectedUser.entryEffect)?.name ||
                              selectedUser.entryEffect
                            : 'None'}
                        </strong>
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200">
                        Theme:{' '}
                        <strong>
                          {selectedUser.equippedTheme && selectedUser.equippedTheme !== 'none'
                            ? getStoreThemeById(selectedUser.equippedTheme)?.name ||
                              selectedUser.equippedTheme
                            : 'None'}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedUser.avatarFrame && selectedUser.avatarFrame !== 'none' && (
                    <button
                      type="button"
                      disabled={modifyingUser}
                      onClick={() => void handleQuickSetUserCosmetic('frame', 'none')}
                      className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs font-bold text-white/85 hover:bg-white/15"
                    >
                      Clear Frame
                    </button>
                  )}
                  {selectedUser.entryEffect && selectedUser.entryEffect !== 'none' && (
                    <button
                      type="button"
                      disabled={modifyingUser}
                      onClick={() => void handleQuickSetUserCosmetic('entry', 'none')}
                      className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs font-bold text-white/85 hover:bg-white/15"
                    >
                      Clear Entry
                    </button>
                  )}
                  {selectedUser.equippedTheme && selectedUser.equippedTheme !== 'none' && (
                    <button
                      type="button"
                      disabled={modifyingUser}
                      onClick={() => void handleQuickSetUserCosmetic('theme', 'none')}
                      className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs font-bold text-white/85 hover:bg-white/15"
                    >
                      Clear Theme
                    </button>
                  )}
                </div>
              </div>

              {/* Grant Frame, Entry or Theme directly to User's Bag */}
              <div className="rounded-2xl bg-[#09070F] border border-white/[0.08] p-4 space-y-3.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#FDE047]">
                  Grant Frame, Vehicle or Theme Directly to User&apos;s Bag
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={grantType}
                    onChange={(e) => setGrantType(e.target.value as StoreItemCategory)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#161224] border border-white/15 text-xs font-bold text-white"
                  >
                    <option value="frame">Avatar Frame (Frame Bag)</option>
                    <option value="entry">Room Entry Ride (Entry Bag)</option>
                    <option value="theme">Room Theme (Theme Bag)</option>
                  </select>

                  <select
                    value={grantItemId}
                    onChange={(e) => setGrantItemId(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#161224] border border-white/15 text-xs font-bold text-white"
                  >
                    {(grantType === 'frame'
                      ? [...allFrames, ...allSvipFrames]
                      : grantType === 'theme'
                        ? allThemes
                        : [...allEntries, ...allSvipEntries]
                    ).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.rarity})
                      </option>
                    ))}
                  </select>

                  <select
                    value={grantDuration}
                    onChange={(e) => setGrantDuration(Number(e.target.value) as StoreDurationDays)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#161224] border border-white/15 text-xs font-bold text-white"
                  >
                    <option value={7}>7 Days</option>
                    <option value={30}>30 Days</option>
                    <option value={0}>Permanent (Forever)</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-white/85 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={grantEquipNow}
                      onChange={(e) => setGrantEquipNow(e.target.checked)}
                      className="w-4 h-4 accent-[#FACC15]"
                    />
                    Equip immediately on user&apos;s profile
                  </label>

                  <button
                    type="button"
                    disabled={modifyingUser || !grantItemId}
                    onClick={() => void handleGrantToSelectedUser()}
                    className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A1002] text-xs font-black disabled:opacity-50"
                  >
                    {modifyingUser ? 'Updating...' : 'Add to User Bag'}
                  </button>
                </div>
              </div>

              {/* User's Owned Bag Items (Frame Bag, Entry Bag & Theme Bag) */}
              <div className="space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
                  <Backpack className="w-4 h-4 text-[#38BDF8]" />
                  Owned Bag Items ({selectedUserBag.length})
                </p>

                {selectedUserBag.length === 0 ? (
                  <p className="text-xs text-[#9C92B3] py-3">
                    This user has no items in their Bag yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedUserBag.map((inv) => {
                      const isEquipped =
                        (inv.itemType === 'frame' && selectedUser.avatarFrame === inv.itemId) ||
                        (inv.itemType === 'theme' && selectedUser.equippedTheme === inv.itemId) ||
                        (inv.itemType === 'entry' && selectedUser.entryEffect === inv.itemId);
                      const isPerm = inv.expiresAtMs === 0;
                      const daysLeft = isPerm
                        ? 0
                        : Math.max(0, Math.ceil((inv.expiresAtMs - Date.now()) / (24 * 60 * 60 * 1000)));
                      return (
                        <div
                          key={inv.id}
                          className="rounded-xl bg-[#09070F] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                  inv.itemType === 'frame'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : inv.itemType === 'theme'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-fuchsia-500/20 text-fuchsia-300'
                                }`}
                              >
                                {inv.itemType}
                              </span>
                              <p className="text-xs font-bold text-white truncate">
                                {inv.itemName}
                              </p>
                            </div>
                            <p className="text-[10px] text-[#9C92B3] flex items-center gap-1 mt-0.5">
                              {isPerm ? (
                                <>
                                  <InfinityIcon className="w-3 h-3 text-[#FDE047]" /> Permanent
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3 h-3 text-sky-300" /> {daysLeft} days left
                                </>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={modifyingUser}
                              onClick={() =>
                                void handleQuickSetUserCosmetic(
                                  inv.itemType,
                                  isEquipped ? 'none' : inv.itemId
                                )
                              }
                              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold ${
                                isEquipped
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                  : 'bg-white/10 text-white hover:bg-white/15'
                              }`}
                            >
                              {isEquipped ? 'Equipped ✓' : 'Equip'}
                            </button>
                            <button
                              type="button"
                              disabled={modifyingUser}
                              onClick={() => void handleRevokeBagItem(inv)}
                              title="Remove from User's Bag"
                              className="min-h-[32px] px-2 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== CREATE / EDIT FRAME OR ENTRY MODAL ==================== */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !savingItem && setEditorOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSaveCatalogItem(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#151024] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                {editingIsExisting ? 'Edit' : 'Create New'}{' '}
                {formType === 'frame'
                  ? 'Avatar Frame'
                  : formType === 'theme'
                    ? 'Room Theme'
                    : 'Room Entry Ride'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Preview Box */}
            <div className="rounded-2xl bg-[#0A0714] border border-white/10 p-4 flex items-center justify-between gap-4">
              {formType === 'frame' ? (
                <div className="flex items-center gap-4">
                  <div className="relative w-16 h-16 flex items-center justify-center">
                    <span
                      className="svip-spin-ring absolute -inset-1 rounded-full opacity-90 blur-[1px]"
                      style={{
                        background: `conic-gradient(from 0deg, ${formAccentHex}, ${formSecondaryHex}, #FFFBEB, ${formAccentHex})`,
                      }}
                    />
                    <div className="relative z-10">
                      <UserAvatar
                        name={adminProfile.displayName}
                        avatarUrl={adminProfile.avatarUrl}
                        size="lg"
                      />
                    </div>
                    {formCustomImageUrl &&
                      (formCustomImageUrl.startsWith('http') ||
                        formCustomImageUrl.startsWith('/')) && (
                        <img
                          src={formCustomImageUrl}
                          alt=""
                          className="pointer-events-none absolute inset-0 w-full h-full z-20 object-contain"
                          style={{
                            transform: `scale(${Number(formFrameScale) || 1.38})`,
                          }}
                        />
                      )}
                  </div>
                  <div>
                    <span
                      className={`px-2 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(formRarity)}`}
                    >
                      {formRarity}
                    </span>
                    <p className="text-sm font-extrabold text-white mt-1">
                      {formName || 'New Frame Name'}
                    </p>
                    <p className="text-[11px] text-[#9C92B3]">
                      Scale {formFrameScale}x · {formFrameEffect.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>
              ) : formType === 'theme' ? (
                <div className="flex items-center gap-3.5 w-full">
                  <div className="w-16 h-20 rounded-xl overflow-hidden border border-white/20 shrink-0">
                    <StoreThemeArt
                      theme={{
                        id: formId || 'preview_theme',
                        name: formName || 'Preview Theme',
                        subtitle: formSubtitle,
                        rarity: formRarity,
                        stars: 3,
                        price3d: 0,
                        price7d: Number(formPrice7d) || 0,
                        price15d: 0,
                        price30d: Number(formPrice30d) || 0,
                        pricePerm: Number(formPricePerm) || 0,
                        accentHex: formAccentHex,
                        secondaryHex: formSecondaryHex,
                        glowRgba: `${formAccentHex}88`,
                        gradientBg: 'from-[#091529] via-[#1E293B] to-[#080B14]',
                        sceneType: formSceneType,
                        imageUrl: formCustomImageUrl || undefined,
                      }}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded text-[9px] font-black ${getRarityBadgeStyle(formRarity)}`}
                    >
                      {formRarity}
                    </span>
                    <p className="text-sm font-extrabold text-white truncate mt-1">
                      {formName || 'New Room Theme'}
                    </p>
                    <p className="text-[11px] text-[#9C92B3] truncate">
                      Scene: {formSceneType.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 w-full">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-14 h-14 rounded-2xl border border-white/25 flex items-center justify-center shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${formAccentHex}33, ${formSecondaryHex}66)`,
                      }}
                    >
                      <EntryRideArtwork
                        artType={formArtType}
                        accentHex={formAccentHex}
                        secondaryHex={formSecondaryHex}
                        customImageUrl={formCustomImageUrl}
                        className="w-12 h-12"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-white truncate">
                        {formName || 'New Entry Ride'}
                      </p>
                      <p className="text-[11px] text-white/70 truncate">
                        {formArrivalPhrase || 'arrived in style...'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewEntryBanner({
                        id: formId || 'preview',
                        name: formName || 'Preview Entry',
                        subtitle: formSubtitle,
                        arrivalPhrase: formArrivalPhrase || `arrived with ${formName || 'VIP Ride'}`,
                        rarity: formRarity,
                        price7d: Number(formPrice7d) || 0,
                        price30d: Number(formPrice30d) || 0,
                        pricePerm: Number(formPricePerm) || 0,
                        accentHex: formAccentHex,
                        secondaryHex: formSecondaryHex,
                        glowRgba: `${formAccentHex}AA`,
                        bannerGradient: 'from-[#2E1065] via-[#701A75] to-[#78350F]',
                        borderClass: 'border-[#FDE047]/70',
                        artType: formArtType,
                        customImageUrl: formCustomImageUrl,
                      })
                    }
                    className="min-h-[36px] px-3 rounded-xl bg-[#FDE047] text-[#1A1002] text-xs font-black inline-flex items-center gap-1 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Test
                  </button>
                </div>
              )}
            </div>

            {/* Type Selector (only when creating new) */}
            {!editingIsExisting && (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormType('frame');
                    setFormId(`frame_${Date.now().toString(36).slice(-5)}`);
                  }}
                  className={`min-h-[40px] rounded-xl text-xs font-extrabold border ${
                    formType === 'frame'
                      ? 'bg-[#FDE047]/20 border-[#FDE047] text-[#FEF08A]'
                      : 'bg-black/30 border-white/10 text-white/65'
                  }`}
                >
                  Frame
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormType('entry');
                    setFormId(`entry_${Date.now().toString(36).slice(-5)}`);
                  }}
                  className={`min-h-[40px] rounded-xl text-xs font-extrabold border ${
                    formType === 'entry'
                      ? 'bg-[#EC4899]/20 border-[#F472B6] text-pink-200'
                      : 'bg-black/30 border-white/10 text-white/65'
                  }`}
                >
                  Vehicle Ride
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormType('theme');
                    setFormId(`theme_${Date.now().toString(36).slice(-5)}`);
                  }}
                  className={`min-h-[40px] rounded-xl text-xs font-extrabold border ${
                    formType === 'theme'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-black/30 border-white/10 text-white/65'
                  }`}
                >
                  Room Theme
                </button>
              </div>
            )}

            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/75">Item Name</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={
                    formType === 'frame'
                      ? 'e.g. King Gold Halo'
                      : formType === 'theme'
                        ? 'e.g. Emerald Palace'
                        : 'e.g. Royal Bugatti'
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#09070F] border border-white/15 text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/75">Rarity Tier</label>
                <select
                  value={formRarity}
                  onChange={(e) => setFormRarity(e.target.value as StoreRarity)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#09070F] border border-white/15 text-xs font-bold text-white"
                >
                  {RARITY_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-white/75">Description</label>
              <input
                type="text"
                maxLength={160}
                value={formSubtitle}
                onChange={(e) => setFormSubtitle(e.target.value)}
                placeholder="Short luxury description shown in Store..."
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#09070F] border border-white/15 text-xs text-white"
              />
            </div>

            {formType === 'frame' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/75">
                    Frame Scale ({formFrameScale}x)
                  </label>
                  <input
                    type="range"
                    min={0.8}
                    max={2.0}
                    step={0.02}
                    value={formFrameScale}
                    onChange={(e) => setFormFrameScale(e.target.value)}
                    className="w-full accent-[#FACC15]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/75">Animation Effect</label>
                  <select
                    value={formFrameEffect}
                    onChange={(e) => setFormFrameEffect(e.target.value as FrameEffectType)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#09070F] border border-white/15 text-xs font-bold text-white"
                  >
                    {FRAME_EFFECT_OPTIONS.map((ef) => (
                      <option key={ef.key} value={ef.key}>
                        {ef.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {formType === 'theme' && (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-white/75">
                  Theme Background Preset (used if no custom image)
                </label>
                <select
                  value={formSceneType}
                  onChange={(e) =>
                    setFormSceneType(e.target.value as StoreThemeItem['sceneType'])
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#09070F] border border-white/15 text-xs font-bold text-white"
                >
                  {THEME_SCENE_OPTIONS.map((sc) => (
                    <option key={sc.key} value={sc.key}>
                      {sc.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {formType === 'entry' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/75">
                    Room Arrival Message
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={formArrivalPhrase}
                    onChange={(e) => setFormArrivalPhrase(e.target.value)}
                    placeholder="e.g. drifted in with Royal Bugatti"
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#09070F] border border-white/15 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-white/75">Built-in Entry Art</label>
                  <select
                    value={formArtType}
                    onChange={(e) => setFormArtType(e.target.value as EntryArtType)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#09070F] border border-white/15 text-xs font-bold text-white"
                  >
                    {ENTRY_ART_OPTIONS.map((a) => (
                      <option key={a.key} value={a.key}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Color Theme Presets + Custom Pickers */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-white/75">
                Glow & Ring Colors
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setFormAccentHex(p.accent);
                      setFormSecondaryHex(p.secondary);
                    }}
                    className="px-2 py-1 rounded-lg bg-black/40 border border-white/10 text-[10px] font-semibold text-white/85 inline-flex items-center gap-1.5 hover:border-white/30"
                  >
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{
                        background: `linear-gradient(135deg, ${p.accent}, ${p.secondary})`,
                      }}
                    />
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#09070F] border border-white/10 text-xs">
                  <span className="text-white/70">Primary</span>
                  <input
                    type="color"
                    value={formAccentHex}
                    onChange={(e) => setFormAccentHex(e.target.value)}
                    className="w-8 h-6 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#09070F] border border-white/10 text-xs">
                  <span className="text-white/70">Secondary</span>
                  <input
                    type="color"
                    value={formSecondaryHex}
                    onChange={(e) => setFormSecondaryHex(e.target.value)}
                    className="w-8 h-6 bg-transparent border-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Optional Custom Artwork Image URL or Upload */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-white/75">
                Custom Image / PNG Overlay (Optional)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formCustomImageUrl}
                  onChange={(e) => setFormCustomImageUrl(e.target.value)}
                  placeholder="https://... or upload PNG/GIF artwork"
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#09070F] border border-white/15 text-xs text-white"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadCustomArt(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingImg}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingImg ? '...' : 'Upload'}
                </button>
              </div>
            </div>

            {/* Pricing (7d / 30d / Permanent) + 0-Coin FREE toggle */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white/75">
                  Coin Prices (0 = FREE)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFormPrice7d('0');
                    setFormPrice30d('0');
                    setFormPricePerm('0');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-[11px] font-extrabold text-emerald-200"
                >
                  Set FREE (0 Coins)
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#FEF08A] flex items-center gap-1">
                    <Coins className="w-3 h-3" /> 7 Days
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formPrice7d}
                    onChange={(e) => setFormPrice7d(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#09070F] border border-white/15 font-mono text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#FEF08A] flex items-center gap-1">
                    <Coins className="w-3 h-3" /> 30 Days
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formPrice30d}
                    onChange={(e) => setFormPrice30d(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#09070F] border border-white/15 font-mono text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                    <InfinityIcon className="w-3 h-3" /> Permanent
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formPricePerm}
                    onChange={(e) => setFormPricePerm(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#09070F] border border-white/15 font-mono text-xs text-white"
                  />
                </div>
              </div>
            </div>

            {/* Active & Sort Order */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#FACC15]"
                />
                Visible in Store
              </label>

              <div className="flex items-center gap-2">
                <span className="text-xs text-white/60">Order</span>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={formSortOrder}
                  onChange={(e) => setFormSortOrder(e.target.value)}
                  className="w-16 min-h-[34px] px-2 rounded-lg bg-[#09070F] border border-white/15 font-mono text-xs text-white text-center"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingItem}
                onClick={() => setEditorOpen(false)}
                className="flex-1 min-h-[44px] rounded-2xl bg-white/10 text-sm font-bold text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingItem}
                className="flex-1 min-h-[44px] rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FACC15] to-[#FDE047] text-[#1A1002] text-sm font-black inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                {savingItem ? 'Saving...' : 'Save to Store'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
