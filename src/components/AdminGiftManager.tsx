import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  Eye,
  EyeOff,
  Film,
  Gift,
  ImagePlus,
  Lock,
  Pencil,
  Play,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  captureVideoThumbnailFile,
  deleteMediaAssetByUrl,
  uploadCustomAsset,
  uploadCustomGiftVideo,
} from '../lib/avatarUpload';
import {
  adminDeleteGift,
  adminInitializeCategoryGifts,
  adminInitializeDefaultGifts,
  adminUpsertGift,
} from '../lib/firestoreService';
import {
  CURATED_ROOM_GIFTS,
  formatCompactCoins,
  getMergedCategoryGifts,
  type CuratedRoomGift,
} from '../lib/roomGiftCatalog';
import type {
  GiftAnimationStyle,
  GiftCatalogItem,
  GiftCategoryKey,
  GiftIconKey,
  PublicProfile,
} from '../types/yari';
import { CustomizedGiftFrame } from './CustomizedGiftFrame';
import { GIFT_ICON_OPTIONS, GiftIcon } from './GiftIcons';
import {
  GiftOverlay,
  getGiftEventDurationMs,
  type QueuedGiftEvent,
} from './GiftOverlay';

interface AdminGiftManagerProps {
  adminProfile: PublicProfile;
  gifts: GiftCatalogItem[];
  isSuperAdmin?: boolean;
  onFeedback: (msg: string) => void;
}

const CATEGORY_OPTIONS: { key: GiftCategoryKey; label: string; hint: string }[] = [
  { key: 'Customized', label: 'Customized', hint: 'Exclusive to Customized tab (10s+ VIP Video Show)' },
  { key: 'Gifts', label: 'Gifts', hint: 'Exclusive to Main Gifts tab in voice rooms' },
  { key: 'Lucky', label: 'Lucky', hint: 'Exclusive to Lucky tab (super multiplier gifts)' },
  { key: 'Friend', label: 'Friend', hint: 'Exclusive to Friend tab (friendship & party gifts)' },
  { key: 'CP', label: 'CP', hint: 'Exclusive to CP tab (romantic & couple gifts)' },
  { key: 'SVIP', label: 'SVIP', hint: 'Exclusive to SVIP tab (luxury privilege gifts)' },
  { key: 'Country', label: 'Country', hint: 'Exclusive to Country tab (flag & landmark gifts)' },
];

const ANIMATION_OPTIONS: { key: GiftAnimationStyle; label: string; desc: string }[] = [
  { key: 'royal', label: 'Royal Grand', desc: 'Full-screen spotlights + gold aura + burst' },
  { key: 'spotlight', label: 'Spotlight', desc: 'Dual stage beams + floating particles' },
  { key: 'burst', label: 'Burst', desc: 'Shockwave fireworks + flying combo banner' },
  { key: 'float', label: 'Float', desc: 'Smooth rising emblems + flying banner' },
];

const COIN_PRESETS = [
  { label: '100', value: 100 },
  { label: '500', value: 500 },
  { label: '1K', value: 1000 },
  { label: '5K', value: 5000 },
  { label: '10K', value: 10000 },
  { label: '50K', value: 50000 },
  { label: '100K', value: 100000 },
  { label: '500K', value: 500000 },
  { label: '1M', value: 1000000 },
  { label: '3M', value: 3000000 },
];

const TAG_PRESETS = ['TOP 1', 'TOP 2', 'TOP 3', '10s VIP', 'CUSTOM', 'ROYAL', 'BOSS', 'HOT'];

const COLOR_PRESETS = [
  { name: 'Royal Gold', from: '#F59E0B', to: '#6D28D9' },
  { name: 'Rose Ruby', from: '#F43F5E', to: '#831843' },
  { name: 'Cyber Cyan', from: '#38BDF8', to: '#1E3A8A' },
  { name: 'Neon Violet', from: '#C084FC', to: '#4C1D95' },
  { name: 'Emerald Luxe', from: '#10B981', to: '#064E3B' },
  { name: 'Inferno Flame', from: '#FB923C', to: '#7F1D1D' },
];

const EMOJI_PRESETS = ['🎁', '👑', '💎', '🌹', '🏎️', '🐉', '🎂', '💍', '🚀', '🦁', '💖', '🏆'];

const DURATION_PRESETS = [10, 12, 15, 20, 30];

export function AdminGiftManager({
  adminProfile,
  gifts,
  isSuperAdmin = false,
  onFeedback,
}: AdminGiftManagerProps) {
  const [studioTab, setStudioTab] = useState<'category20' | 'catalog'>('category20');
  const [activeStudioCategory, setActiveStudioCategory] = useState<GiftCategoryKey>('Customized');
  const [filterCat, setFilterCat] = useState<'ALL' | 'CUSTOM_VIDEOS' | GiftCategoryKey>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [initBusy, setInitBusy] = useState(false);
  const [init20Busy, setInit20Busy] = useState(false);

  // Studio Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingSlotNumber, setEditingSlotNumber] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [costCoins, setCostCoins] = useState('1000');
  const [category, setCategory] = useState<GiftCategoryKey>('Customized');
  const [animationStyle, setAnimationStyle] = useState<GiftAnimationStyle>('royal');
  const [iconKey, setIconKey] = useState<GiftIconKey>('crown');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [durationSec, setDurationSec] = useState('10');
  const [detectedVideoSec, setDetectedVideoSec] = useState<number | null>(null);
  const [emblem, setEmblem] = useState('🎁');
  const [tag, setTag] = useState('CUSTOM');
  const [accentFrom, setAccentFrom] = useState('#F59E0B');
  const [accentTo, setAccentTo] = useState('#6D28D9');
  const [customerNote, setCustomerNote] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadImgPct, setUploadImgPct] = useState(0);
  const [uploadImgStage, setUploadImgStage] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadVideoPct, setUploadVideoPct] = useState(0);
  const [uploadVideoStage, setUploadVideoStage] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveConfirmBanner, setSaveConfirmBanner] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Live Full-Screen Gift Animation Preview
  const [previewEvent, setPreviewEvent] = useState<QueuedGiftEvent | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    const customArtwork = gifts.filter((g) => Boolean(g.imageUrl) || Boolean(g.videoUrl)).length;
    const videoShows = gifts.filter((g) => Boolean(g.videoUrl)).length;
    const active = gifts.filter((g) => g.isActive).length;
    return {
      total: gifts.length,
      customArtwork,
      videoShows,
      active,
      hidden: gifts.length - active,
    };
  }, [gifts]);

  const mergedActiveCategoryGifts = useMemo(
    () => getMergedCategoryGifts(activeStudioCategory, gifts, true),
    [activeStudioCategory, gifts]
  );

  const activeCategoryTemplates = useMemo(
    () => CURATED_ROOM_GIFTS.filter((g) => g.category === activeStudioCategory),
    [activeStudioCategory]
  );

  const savedCategoryCount = useMemo(() => {
    const liveIds = new Set(gifts.map((g) => g.id));
    return activeCategoryTemplates.filter((s) => liveIds.has(s.id)).length;
  }, [gifts, activeCategoryTemplates]);

  const videoCustomCount = useMemo(
    () => mergedActiveCategoryGifts.filter((s) => Boolean(s.videoUrl)).length,
    [mergedActiveCategoryGifts]
  );

  const filteredGifts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gifts.filter((g) => {
      const gCat = g.category || 'Gifts';
      if (filterCat === 'CUSTOM_VIDEOS') {
        if (!g.videoUrl) return false;
      } else if (filterCat !== 'ALL' && gCat !== filterCat) {
        return false;
      }
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.customerNote || '').toLowerCase().includes(q) ||
        (g.tag || '').toLowerCase().includes(q) ||
        gCat.toLowerCase().includes(q)
      );
    });
  }, [gifts, filterCat, searchQuery]);

  const triggerPreview = (ev: QueuedGiftEvent) => {
    if (previewTimerRef.current) {
      window.clearTimeout(previewTimerRef.current);
    }
    setPreviewEvent(ev);
    const ms = getGiftEventDurationMs(ev);
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewEvent(null);
    }, ms);
  };

  const openCreateModal = (presetCategory?: GiftCategoryKey) => {
    if (!isSuperAdmin) {
      onFeedback('Only Super Admin can add or edit custom gifts.');
      return;
    }
    const targetCat = presetCategory || (studioTab === 'category20' ? activeStudioCategory : 'Customized');
    const isCustom = targetCat === 'Customized';
    setEditingId(null);
    setEditingSlotNumber(null);
    setName('');
    setCostCoins(isCustom ? '50000' : '1000');
    setCategory(targetCat);
    setAnimationStyle(isCustom ? 'royal' : 'burst');
    setIconKey('crown');
    setImageUrl('');
    setVideoUrl('');
    setDurationSec(isCustom ? '10' : '4');
    setDetectedVideoSec(null);
    setEmblem('🎁');
    setTag(isCustom ? '10s SHOW' : 'CUSTOM');
    setAccentFrom('#F59E0B');
    setAccentTo('#6D28D9');
    setCustomerNote('');
    setSortOrder(String(mergedActiveCategoryGifts.length + 1));
    setIsActive(true);
    setUploadImgPct(0);
    setUploadImgStage('');
    setUploadVideoPct(0);
    setUploadVideoStage('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditSlotModal = (slot: CuratedRoomGift) => {
    if (!isSuperAdmin) {
      onFeedback('Only Super Admin can customize or upload gift videos.');
      return;
    }
    const slotCat: GiftCategoryKey = slot.category || activeStudioCategory;
    const isCustomShow = slotCat === 'Customized' || Boolean(slot.videoUrl);
    setEditingId(slot.id);
    setEditingSlotNumber(slot.slotIndex ?? null);
    setName(slot.name);
    setCostCoins(String(slot.costCoins));
    setCategory(slotCat);
    setAnimationStyle(slot.animationStyle || 'royal');
    setIconKey(slot.iconKey || 'crown');
    setImageUrl(slot.imageUrl || '');
    setVideoUrl(slot.videoUrl || '');
    setDurationSec(String(isCustomShow ? Math.max(10, slot.durationSec ?? 10) : slot.durationSec ?? 4));
    setDetectedVideoSec(null);
    setEmblem(slot.emblem || '👑');
    setTag(slot.tag || (isCustomShow && slot.slotIndex && slot.slotIndex <= 3 ? `TOP ${slot.slotIndex}` : ''));
    setAccentFrom(slot.accentFrom || '#F59E0B');
    setAccentTo(slot.accentTo || '#6D28D9');
    setCustomerNote(slot.customerNote || '');
    setSortOrder(String(slot.sortOrder ?? slot.slotIndex ?? 1));
    setIsActive(slot.isActive);
    setUploadImgPct(0);
    setUploadImgStage('');
    setUploadVideoPct(0);
    setUploadVideoStage('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (g: GiftCatalogItem) => {
    if (!isSuperAdmin) {
      onFeedback('Only Super Admin can edit custom gifts.');
      return;
    }
    const cat = g.category || 'Gifts';
    const isCustomShow = cat === 'Customized' || Boolean(g.videoUrl);
    const matchedSlot = CURATED_ROOM_GIFTS.find((s) => s.id === g.id);
    setEditingId(g.id);
    setEditingSlotNumber(matchedSlot?.slotIndex ?? null);
    setName(g.name);
    setCostCoins(String(g.costCoins));
    setCategory(cat);
    setAnimationStyle(g.animationStyle);
    setIconKey(g.iconKey);
    setImageUrl(g.imageUrl || '');
    setVideoUrl(g.videoUrl || '');
    setDurationSec(String(isCustomShow ? Math.max(10, g.durationSec ?? 10) : g.durationSec ?? 4));
    setDetectedVideoSec(null);
    setEmblem(g.emblem || '🎁');
    setTag(g.tag || '');
    setAccentFrom(g.accentFrom || '#F59E0B');
    setAccentTo(g.accentTo || '#6D28D9');
    setCustomerNote(g.customerNote || '');
    setSortOrder(String(g.sortOrder ?? 1));
    setIsActive(g.isActive);
    setUploadImgPct(0);
    setUploadImgStage('');
    setUploadVideoPct(0);
    setUploadVideoStage('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!isSuperAdmin) {
      setFormError('Only Super Admin can upload custom gift artwork.');
      return;
    }
    setUploadingImg(true);
    setUploadImgPct(5);
    setUploadImgStage('Starting artwork upload...');
    setFormError(null);
    try {
      const url = await uploadCustomAsset(file, (pct, stage) => {
        setUploadImgPct(pct);
        setUploadImgStage(stage);
      });
      setImageUrl(url);
      setUploadImgPct(100);
      setUploadImgStage('Thumbnail saved permanently to cloud!');
      onFeedback('Custom gift thumbnail saved permanently to cloud!');
    } catch (err) {
      setUploadImgStage('');
      setUploadImgPct(0);
      setFormError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleVideoSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!isSuperAdmin) {
      setFormError('Only Super Admin can upload custom gift videos.');
      return;
    }
    setUploadingVideo(true);
    setUploadVideoPct(3);
    setUploadVideoStage('Preparing custom gift video...');
    setFormError(null);
    try {
      const { videoUrl: uploadedUrl, detectedDurationSec } = await uploadCustomGiftVideo(
        file,
        (pct, stage) => {
          setUploadVideoPct(pct);
          setUploadVideoStage(stage);
        }
      );
      setVideoUrl(uploadedUrl);
      setDetectedVideoSec(detectedDurationSec);
      const recommended = Math.max(10, Math.min(30, detectedDurationSec));
      setDurationSec(String(recommended));

      // Auto-capture and permanently upload a thumbnail if artwork is not set yet
      if (!imageUrl.trim()) {
        setUploadVideoStage('Capturing permanent video thumbnail...');
        const thumbFile = await captureVideoThumbnailFile(file);
        if (thumbFile) {
          try {
            const thumbUrl = await uploadCustomAsset(thumbFile, (pct, stage) => {
              setUploadImgPct(pct);
              setUploadImgStage(stage);
            });
            setImageUrl(thumbUrl);
          } catch {
            // Non-fatal: user can still upload artwork manually
          }
        }
      }

      setUploadVideoPct(100);
      setUploadVideoStage('Gift video saved permanently in cloud!');
      onFeedback(
        detectedDurationSec < 10
          ? `Uploaded ${detectedDurationSec}s gift video permanently — auto-set to 10s show!`
          : `Uploaded ${detectedDurationSec}s gift video permanently — tap Save/Publish to make it live!`
      );
    } catch (err) {
      setUploadVideoPct(0);
      setUploadVideoStage('');
      setFormError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSaveGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      setFormError('Only Super Admin can save or publish custom gifts.');
      return;
    }
    const cleanName = name.trim();
    const parsedCost = Math.floor(Number(costCoins));
    if (!cleanName) {
      setFormError('Please enter a gift name.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 1) {
      setFormError('Coin price must be at least 1 coin.');
      return;
    }
    const cleanUrl = imageUrl.trim();
    if (
      cleanUrl &&
      !/^(\/api\/assets\/|\/api\/avatars\/|\/assets\/|https:\/\/).*$/.test(cleanUrl)
    ) {
      setFormError('Image URL must be an uploaded file or start with https://');
      return;
    }
    const cleanVideoUrl = videoUrl.trim();
    if (
      cleanVideoUrl &&
      !/^(\/api\/assets\/video\/|\/assets\/|https:\/\/).*$/.test(cleanVideoUrl)
    ) {
      setFormError('Video URL must be an uploaded video or start with https://');
      return;
    }

    const requiresTenSec = category === 'Customized' || Boolean(cleanVideoUrl);
    const parsedDuration = Math.round(Number(durationSec) || (requiresTenSec ? 10 : 4));
    const finalDurationSec = Math.max(requiresTenSec ? 10 : 3, Math.min(60, parsedDuration));

    setSaving(true);
    setFormError(null);
    try {
      await adminUpsertGift({
        id: editingId || undefined,
        name: cleanName,
        costCoins: parsedCost,
        iconKey,
        animationStyle,
        isActive,
        sortOrder: Math.max(0, Math.min(10000, Math.floor(Number(sortOrder) || 0))),
        category,
        imageUrl: cleanUrl,
        videoUrl: cleanVideoUrl,
        durationSec: finalDurationSec,
        emblem: emblem.trim() || '🎁',
        tag: tag.trim().toUpperCase(),
        accentFrom,
        accentTo,
        customerNote: customerNote.trim(),
      });
      setModalOpen(false);
      const confirmMsg = editingId
        ? `Saved "${cleanName}" (${finalDurationSec}s) permanently to Cloud Firestore — live across all links & devices!`
        : `Published "${cleanName}" (${finalDurationSec}s) permanently to Cloud Firestore — visible across all links & devices!`;
      setSaveConfirmBanner(confirmMsg);
      onFeedback(confirmMsg);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save gift.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (g: GiftCatalogItem) => {
    if (!isSuperAdmin) {
      onFeedback('Only Super Admin can modify custom gift visibility.');
      return;
    }
    try {
      await adminUpsertGift({
        ...g,
        isActive: !g.isActive,
      });
      onFeedback(`${g.name} is now ${!g.isActive ? 'visible' : 'hidden'} in voice rooms.`);
    } catch {
      onFeedback('Could not update gift visibility.');
    }
  };

  const handleDelete = async (g: GiftCatalogItem) => {
    if (!isSuperAdmin) {
      onFeedback('Only Super Admin can delete custom gifts.');
      return;
    }
    if (deleteConfirmId !== g.id) {
      setDeleteConfirmId(g.id);
      return;
    }
    setDeletingId(g.id);
    setDeleteConfirmId(null);
    try {
      await adminDeleteGift(g.id);
      const stillUsesVideo = g.videoUrl && gifts.some((other) => other.id !== g.id && other.videoUrl === g.videoUrl);
      const stillUsesImage = g.imageUrl && gifts.some((other) => other.id !== g.id && other.imageUrl === g.imageUrl);
      if (g.videoUrl && !stillUsesVideo) {
        void deleteMediaAssetByUrl(g.videoUrl);
      }
      if (g.imageUrl && !stillUsesImage) {
        void deleteMediaAssetByUrl(g.imageUrl);
      }
      const deletedMsg = `Permanently deleted "${g.name}" from Custom Gift Catalog.`;
      setSaveConfirmBanner(deletedMsg);
      onFeedback(deletedMsg);
    } catch {
      onFeedback('Could not delete gift. Verify Super Admin sign-in.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Gift Overlay Preview (plays full-screen celebration right inside Admin Panel!) */}
      <GiftOverlay
        event={previewEvent}
        queueLength={0}
        onDismiss={() => setPreviewEvent(null)}
      />

      {/* Super Admin Protection Banner */}
      {!isSuperAdmin && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center gap-3 text-xs text-amber-100">
          <Lock className="w-5 h-5 text-amber-300 shrink-0" />
          <div>
            <p className="font-extrabold text-amber-200">Super Admin Lock Active</p>
            <p className="text-[11px] text-amber-100/85">
              Only verified Super Admin can upload, edit, or delete permanent custom gift videos. You can preview gifts in read-only mode.
            </p>
          </div>
        </div>
      )}

      {/* Persistent Save / Delete Confirmation Banner */}
      {saveConfirmBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between gap-3 text-xs text-emerald-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="font-bold">{saveConfirmBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveConfirmBanner(null)}
            className="p-1 rounded-lg hover:bg-white/10 text-emerald-200 shrink-0"
            aria-label="Dismiss confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hero Header */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#1D1235] via-[#170F2B] to-[#24132C] border border-[#F6C85F]/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FDE047]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Permanent Cloud Gift Video Studio</span>
          </div>
          <h2 className="text-xl font-extrabold text-white">
            Custom Customer Gifts Panel
          </h2>
          <p className="text-xs text-[#BEB5D4] max-w-xl">
            Upload custom gift videos (MP4/WebM/MOV), thumbnails &amp; animated artwork. All videos
            are stored permanently in cloud storage &amp; Firestore — they stay saved across new app
            links, refreshes, rebuilds, and every device until Super Admin manually deletes them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {gifts.length === 0 && isSuperAdmin && (
            <button
              type="button"
              disabled={initBusy}
              onClick={async () => {
                setInitBusy(true);
                try {
                  await adminInitializeDefaultGifts();
                  onFeedback('Initialized 6 default DOSTI luxury gifts.');
                } finally {
                  setInitBusy(false);
                }
              }}
              className="min-h-[44px] px-4 rounded-2xl bg-white/[0.08] border border-white/15 text-xs font-bold text-[#F3D27A] flex items-center gap-1.5 hover:bg-white/[0.12] transition"
            >
              <Shield className="w-4 h-4" />
              <span>{initBusy ? 'Initializing...' : 'Init Default 6'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={!isSuperAdmin}
            onClick={() => openCreateModal()}
            className="min-h-[46px] px-5 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#EC4899] text-[#140B1F] text-xs font-black flex items-center gap-2 shadow-[0_8px_28px_rgba(245,158,11,0.35)] hover:brightness-110 active:scale-[0.98] transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Upload className="w-4 h-4 stroke-[2.5]" />
            <span>
              Add {studioTab === 'category20' ? activeStudioCategory : 'Custom'} Gift
            </span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#120F1C] border border-amber-400/30">
          <p className="text-[11px] text-amber-200/80">{activeStudioCategory} 20 Gifts</p>
          <p className="font-mono text-xl font-extrabold text-[#FDE047] mt-0.5">
            {savedCategoryCount} / {activeCategoryTemplates.length} Saved
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#120F1C] border border-emerald-400/25">
          <p className="text-[11px] text-emerald-200/80">With Custom Video</p>
          <p className="font-mono text-xl font-extrabold text-emerald-300 mt-0.5">
            {videoCustomCount} / {mergedActiveCategoryGifts.length}
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
          <p className="text-[11px] text-[#9C92B3]">Total Saved Catalog</p>
          <p className="font-mono text-xl font-extrabold text-white mt-0.5">{stats.total}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
          <p className="text-[11px] text-[#9C92B3]">Live &amp; Sendable</p>
          <p className="font-mono text-xl font-extrabold text-emerald-300 mt-0.5">
            {stats.active}
          </p>
        </div>
      </div>

      {/* Studio Mode Switcher: 7-Category 20-Gift Studio vs All Saved Catalog */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center p-1 rounded-2xl bg-[#120F1C] border border-white/10">
          <button
            type="button"
            onClick={() => setStudioTab('category20')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
              studioTab === 'category20'
                ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#140B1F] shadow'
                : 'text-[#BEB5D4] hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>Category Studio (20 Gifts Each)</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('catalog')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              studioTab === 'catalog'
                ? 'bg-[#7C3AED] text-white shadow'
                : 'text-[#BEB5D4] hover:text-white'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>All Saved Catalog ({gifts.length})</span>
          </button>
        </div>

        {studioTab === 'category20' && isSuperAdmin && savedCategoryCount < activeCategoryTemplates.length && (
          <button
            type="button"
            disabled={init20Busy}
            onClick={async () => {
              setInit20Busy(true);
              try {
                const created = await adminInitializeCategoryGifts(
                  activeStudioCategory,
                  activeCategoryTemplates,
                  new Set(gifts.map((g) => g.id))
                );
                onFeedback(
                  created > 0
                    ? `Saved ${created} ${activeStudioCategory} gifts live to Firestore!`
                    : `All ${activeCategoryTemplates.length} ${activeStudioCategory} gifts are already live!`
                );
              } finally {
                setInit20Busy(false);
              }
            }}
            className="min-h-[38px] px-3.5 rounded-xl bg-amber-500/20 border border-amber-400/45 text-[#FDE047] text-xs font-extrabold hover:bg-amber-500/30 transition"
          >
            {init20Busy
              ? `Saving ${activeStudioCategory}...`
              : `Activate All 20 ${activeStudioCategory} Live (${activeCategoryTemplates.length - savedCategoryCount} left)`}
          </button>
        )}
      </div>

      {/* ==================== 7-CATEGORY 20-GIFT PER-CATEGORY STUDIO ==================== */}
      {studioTab === 'category20' ? (
        <div className="space-y-3">
          {/* 7 Category Selector Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORY_OPTIONS.map((cat) => {
              const selected = activeStudioCategory === cat.key;
              const liveCustomCount = getMergedCategoryGifts(cat.key, gifts, true).filter(
                (g) => Boolean(g.imageUrl) || Boolean(g.videoUrl) || Boolean(g.isCatalogNative)
              ).length;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveStudioCategory(cat.key)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition ${
                    selected
                      ? 'bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#FB923C] text-[#140B1F] shadow'
                      : 'bg-[#120F1C] border border-white/10 text-[#BEB5D4] hover:text-white'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-md font-mono text-[10px] font-black ${
                      selected ? 'bg-black/20 text-[#140B1F]' : 'bg-white/10 text-[#FDE047]'
                    }`}
                  >
                    {liveCustomCount > 0 ? `${liveCustomCount}/20` : '20'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#23180A] via-[#1B1224] to-[#23180A] border border-[#FDE047]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[#FDE047]">
                {activeStudioCategory} Category — {mergedActiveCategoryGifts.length} Distinct Gifts (Strictly Isolated)
              </p>
              <p className="text-[11px] text-[#BEB5D4]">
                Gifts edited or added here stay exclusively in the{' '}
                <strong className="text-white">{activeStudioCategory}</strong> tab of voice rooms —
                each category stays 100% separate.
              </p>
            </div>
            <button
              type="button"
              disabled={!isSuperAdmin}
              onClick={() => openCreateModal(activeStudioCategory)}
              className="px-3 py-1.5 rounded-xl bg-[#FDE047] text-[#140B1F] font-black text-[11px] flex items-center gap-1 shrink-0 self-start sm:self-center disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New {activeStudioCategory} Gift</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {mergedActiveCategoryGifts.map((slot, idx) => {
              const slotNum = slot.slotIndex ?? idx + 1;
              const isSaved = Boolean(slot.isCatalogNative);
              const isCustomCategory = activeStudioCategory === 'Customized';
              const hasRealVideo = Boolean(slot.videoUrl);
              const dur = isCustomCategory || hasRealVideo
                ? Math.max(10, slot.durationSec ?? 10)
                : slot.durationSec ?? 4;
              return (
                <div
                  key={slot.id}
                  className={`relative p-3.5 rounded-2xl bg-[#110E1A] border transition flex flex-col justify-between gap-3 ${
                    slotNum <= 3
                      ? 'border-[#FDE047]/45 shadow-[0_0_24px_rgba(250,204,21,0.12)]'
                      : 'border-white/10 hover:border-[#FDE047]/40'
                  }`}
                >
                  {/* Top Row: Slot Badge + Live/Video Status */}
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.08] font-mono text-[10px] font-black text-[#FDE047]">
                      {activeStudioCategory.toUpperCase()} #{slotNum}
                    </span>
                    <div className="flex items-center gap-1">
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-black ${
                          hasRealVideo
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                            : 'bg-amber-500/15 text-amber-200 border border-amber-400/30'
                        }`}
                      >
                        {hasRealVideo ? `${dur}s VIDEO ✓` : `${dur}s SHOW`}
                      </span>
                      {!slot.isActive && (
                        <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[9px] font-bold text-[#9C92B3]">
                          Hidden
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Center: Artwork / Frame + Name + Price */}
                  <div className="flex flex-col items-center text-center gap-1.5 pt-1">
                    {isCustomCategory ? (
                      <CustomizedGiftFrame
                        rankSlot={slotNum}
                        tag={slot.tag}
                        imageUrl={slot.imageUrl}
                        emblem={slot.emblem}
                        name={slot.name}
                        accentFrom={slot.accentFrom}
                        accentTo={slot.accentTo}
                        durationSec={dur}
                        hasVideo={hasRealVideo}
                        size="lg"
                      />
                    ) : (
                      <div
                        className="relative w-20 h-20 rounded-2xl border border-[#F6C85F]/45 flex items-center justify-center overflow-hidden shadow-md"
                        style={
                          slot.imageUrl
                            ? undefined
                            : {
                                background: `radial-gradient(circle, ${slot.accentFrom}55 0%, ${slot.accentTo}30 70%, #0B0814 100%)`,
                              }
                        }
                      >
                        {slot.imageUrl ? (
                          <img
                            src={slot.imageUrl}
                            alt={slot.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <span className="text-4xl leading-none select-none">{slot.emblem}</span>
                        )}
                        {slot.tag && (
                          <span className="absolute top-0.5 right-0.5 px-1 py-0.2 rounded bg-gradient-to-r from-rose-500 to-amber-400 text-white text-[8px] font-black leading-tight">
                            {slot.tag}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-xs font-extrabold text-white truncate w-full mt-1">
                      {slot.name}
                    </p>
                    <p className="font-mono text-[11px] font-bold text-[#FDE047] flex items-center gap-1">
                      <Coins className="w-3 h-3" />
                      <span>{slot.costCoins.toLocaleString()}</span>
                    </p>
                    <p className="text-[10px] text-[#9C92B3]">
                      {isSaved ? 'Customized in Firestore' : 'Curated Default'}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.08]">
                    <button
                      type="button"
                      disabled={!isSuperAdmin}
                      onClick={() => openEditSlotModal(slot)}
                      className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#140B1F] text-[11px] font-black flex items-center justify-center gap-1 hover:brightness-110 transition disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Customize</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerPreview({
                          id: `preview-slot-${slot.id}-${Date.now()}`,
                          senderName: adminProfile.displayName,
                          recipientName: 'VIP Host',
                          giftName: slot.name,
                          giftCoins: slot.costCoins,
                          quantity: 1,
                          iconKey: slot.iconKey,
                          category: activeStudioCategory,
                          emblem: slot.emblem,
                          imageUrl: slot.imageUrl,
                          videoUrl: slot.videoUrl,
                          durationSec: dur,
                          customerNote: slot.customerNote,
                          animationStyle: slot.animationStyle,
                          accentFrom: slot.accentFrom,
                          accentTo: slot.accentTo,
                        })
                      }
                      className="min-h-[34px] px-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-[#FDE047] text-[11px] font-bold flex items-center gap-1 hover:bg-white/[0.14] transition"
                      title={`Preview ${dur}s Full-Screen Show`}
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{dur}s</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterCat('ALL')}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              filterCat === 'ALL'
                ? 'bg-[#7C3AED] text-white shadow'
                : 'bg-[#120F1C] border border-white/[0.08] text-[#A59BBF] hover:text-white'
            }`}
          >
            All ({gifts.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterCat('CUSTOM_VIDEOS')}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1 transition ${
              filterCat === 'CUSTOM_VIDEOS'
                ? 'bg-emerald-500 text-[#07140E] font-black shadow'
                : 'bg-[#120F1C] border border-emerald-400/25 text-emerald-300 hover:bg-emerald-500/15'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Custom Videos ({stats.videoShows})</span>
          </button>
          {CATEGORY_OPTIONS.map((cat) => {
            const count = gifts.filter((g) => (g.category || 'Gifts') === cat.key).length;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setFilterCat(cat.key)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  filterCat === cat.key
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812]'
                    : 'bg-[#120F1C] border border-white/[0.08] text-[#A59BBF] hover:text-white'
                }`}
              >
                {cat.label} {count > 0 ? `(${count})` : ''}
              </button>
            );
          })}
        </div>

        <div className="relative md:w-64 shrink-0">
          <Search className="w-4 h-4 text-[#9C92B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search gift or customer..."
            className="w-full min-h-[40px] pl-10 pr-3 rounded-xl bg-[#120F1C] border border-white/10 text-xs text-white placeholder:text-[#786E91]"
          />
        </div>
      </div>

      {/* Live Gift Catalog Grid */}
      {filteredGifts.length === 0 ? (
        <div className="p-10 rounded-3xl bg-[#120F1C] border border-dashed border-white/15 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#C4B5FD]">
            <Gift className="w-7 h-7" />
          </div>
          <p className="text-sm font-bold text-white">No gifts found in this view</p>
          <p className="text-xs text-[#9C92B3] max-w-sm mx-auto">
            Click &ldquo;Upload Custom Gift&rdquo; to upload a custom image, animated GIF, or
            luxury gift for your customers.
          </p>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Upload First Custom Gift</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredGifts.map((g) => {
            const fromColor = g.accentFrom || '#F59E0B';
            const toColor = g.accentTo || '#6D28D9';
            const catLabel = g.category || 'Gifts';
            return (
              <div
                key={g.id}
                className={`relative p-4 rounded-2xl bg-[#120F1C] border transition flex flex-col justify-between gap-3 ${
                  g.isActive
                    ? 'border-white/[0.1] hover:border-[#F6C85F]/45'
                    : 'border-white/[0.05] opacity-65'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Artwork Medallion */}
                  {catLabel === 'Customized' ? (
                    <div className="shrink-0">
                      <CustomizedGiftFrame
                        rankSlot={
                          g.id.startsWith('custom_slot_')
                            ? Number(g.id.replace('custom_slot_', '')) || undefined
                            : undefined
                        }
                        tag={g.tag}
                        imageUrl={g.imageUrl}
                        emblem={g.emblem || '👑'}
                        name={g.name}
                        accentFrom={fromColor}
                        accentTo={toColor}
                        durationSec={Math.max(10, g.durationSec ?? 10)}
                        hasVideo={Boolean(g.videoUrl)}
                        size="md"
                      />
                    </div>
                  ) : (
                    <div
                      className={`relative w-16 h-16 rounded-2xl border border-[#F6C85F]/40 flex items-center justify-center shrink-0 overflow-hidden ${
                        g.imageUrl ? 'p-0 bg-[#120D1B]' : 'p-1.5'
                      }`}
                      style={
                        g.imageUrl
                          ? undefined
                          : {
                              background: `radial-gradient(circle, ${fromColor}44 0%, ${toColor}2A 70%, #0B0814 100%)`,
                            }
                      }
                    >
                      {g.imageUrl ? (
                        <img
                          src={g.imageUrl}
                          alt={g.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : g.emblem ? (
                        <span className="text-3xl leading-none select-none">{g.emblem}</span>
                      ) : (
                        <GiftIcon iconKey={g.iconKey} className="w-8 h-8" />
                      )}
                      {g.tag && (
                        <span className="absolute top-0.5 right-0.5 px-1 py-0.2 rounded bg-gradient-to-r from-rose-500 to-amber-400 text-white text-[8px] font-black leading-tight">
                          {g.tag}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Gift Details */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-sm font-extrabold text-white truncate">{g.name}</p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                          g.isActive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : 'bg-white/10 text-[#9C92B3]'
                        }`}
                      >
                        {g.isActive ? 'Live' : 'Hidden'}
                      </span>
                    </div>

                    <p className="font-mono tabular-nums text-xs font-extrabold text-[#FDE047] flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" />
                      <span>{g.costCoins.toLocaleString()} coins</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[10px] font-bold text-[#D8D2E8]">
                        {catLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#7C3AED]/20 text-[10px] font-bold text-[#C4B5FD] capitalize">
                        {g.animationStyle}
                      </span>
                      {(g.videoUrl || catLabel === 'Customized') && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/35 text-[10px] font-black text-amber-200 inline-flex items-center gap-1">
                          <Film className="w-2.5 h-2.5" />
                          <span>
                            {Math.max(10, g.durationSec ?? 10)}s {g.videoUrl ? 'VIDEO' : 'SHOW'}
                          </span>
                        </span>
                      )}
                      {g.imageUrl && (
                        <span className="px-2 py-0.5 rounded-md bg-pink-500/20 text-[10px] font-bold text-pink-200">
                          Custom Image
                        </span>
                      )}
                    </div>

                    {g.customerNote && (
                      <p className="text-[11px] text-amber-200/90 truncate pt-0.5">
                        Note: {g.customerNote}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Bar */}
                <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() =>
                      triggerPreview({
                        id: `preview-${g.id}-${Date.now()}`,
                        senderName: adminProfile.displayName,
                        recipientName: 'VIP Host',
                        giftName: g.name,
                        giftCoins: g.costCoins,
                        quantity: 1,
                        iconKey: g.iconKey,
                        category: g.category || 'Gifts',
                        emblem: g.emblem,
                        imageUrl: g.imageUrl,
                        videoUrl: g.videoUrl,
                        durationSec:
                          g.category === 'Customized' || Boolean(g.videoUrl)
                            ? Math.max(10, g.durationSec ?? 10)
                            : g.durationSec,
                        customerNote: g.customerNote,
                        animationStyle: g.animationStyle,
                        accentFrom: fromColor,
                        accentTo: toColor,
                      })
                    }
                    className="min-h-[34px] px-2.5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#FDE047] text-[11px] font-bold flex items-center gap-1 hover:bg-[#D4AF37]/25 transition"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>
                      {g.videoUrl || catLabel === 'Customized'
                        ? `Preview ${Math.max(10, g.durationSec ?? 10)}s`
                        : 'Preview'}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {isSuperAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(g)}
                          className="min-h-[34px] px-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-white flex items-center gap-1 transition"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(g)}
                          className="min-h-[34px] min-w-[34px] rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-[#D8D2E8] flex items-center justify-center transition"
                          title={g.isActive ? 'Hide from rooms' : 'Show in rooms'}
                        >
                          {g.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        {deleteConfirmId === g.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === g.id}
                              onClick={() => void handleDelete(g)}
                              className="min-h-[34px] px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black transition"
                            >
                              {deletingId === g.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="min-h-[34px] px-2 rounded-xl bg-white/10 text-[#BEB5D4] text-[11px] font-bold"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={deletingId === g.id}
                            onClick={() => void handleDelete(g)}
                            className="min-h-[34px] min-w-[34px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center transition"
                            aria-label={`Delete ${g.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* ==================== UPLOAD / EDIT CUSTOM GIFT MODAL ==================== */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveGift}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#120E1E] border border-[#F6C85F]/40 p-5 sm:p-6 space-y-5 shadow-[0_24px_90px_rgba(0,0,0,0.85)]"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-[#FDE047]" />
                  <span>
                    {editingSlotNumber
                      ? `Customize ${category} Slot #${editingSlotNumber}`
                      : editingId
                        ? `Edit ${category} Gift`
                        : `Add New ${category} Gift`}
                  </span>
                </h3>
                <p className="text-xs text-[#A59BBF]">
                  Upload portrait photo + 10s+ MP4/WebM video (up to 250 MB) — preview &amp; publish live!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/[0.08] text-[#BEB5D4] hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs text-rose-100 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Top Split: Live Voice Room Card Preview + Image Upload Dropzone */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
              {/* Live Gift Drawer Card Preview */}
              <div className="sm:col-span-2 p-4 rounded-2xl bg-[#0B0814] border border-white/10 flex flex-col items-center justify-center gap-3">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9C92B3]">
                  Live Room Card Preview
                </span>

                <div className="relative w-32 rounded-2xl px-2 pt-3 pb-2.5 flex flex-col items-center text-center bg-gradient-to-b from-[#1E152E] to-[#110C1A] border border-[#FDE047] shadow-[0_0_24px_rgba(250,204,21,0.3)] overflow-hidden">
                  {category === 'Customized' ? (
                    <div className="mb-2">
                      <CustomizedGiftFrame
                        rankSlot={editingSlotNumber ?? undefined}
                        tag={tag.trim() || undefined}
                        imageUrl={imageUrl.trim() || undefined}
                        emblem={emblem || '👑'}
                        name={name.trim() || 'Custom Gift'}
                        accentFrom={accentFrom}
                        accentTo={accentTo}
                        durationSec={Math.max(10, Number(durationSec) || 10)}
                        hasVideo={Boolean(videoUrl.trim())}
                        size="lg"
                      />
                    </div>
                  ) : (
                    <>
                      {tag.trim() && (
                        <span className="absolute -top-1.5 right-1 z-10 px-1.5 py-0.2 rounded-md bg-gradient-to-r from-rose-500 to-amber-400 text-white text-[8px] font-black shadow">
                          {tag.trim().toUpperCase()}
                        </span>
                      )}
                      <div
                        className={`w-[76px] h-[76px] rounded-2xl flex items-center justify-center mb-1.5 overflow-hidden ${
                          imageUrl.trim() ? 'p-0 border border-[#FDE047]/50 bg-[#120D1B]' : 'p-1'
                        }`}
                        style={
                          imageUrl.trim()
                            ? undefined
                            : {
                                background: `radial-gradient(circle, ${accentFrom}55 0%, ${accentTo}30 70%, transparent 100%)`,
                              }
                        }
                      >
                        {imageUrl.trim() ? (
                          <img
                            src={imageUrl.trim()}
                            alt="Gift preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <span className="text-3xl leading-none select-none">{emblem || '🎁'}</span>
                        )}
                      </div>
                    </>
                  )}
                  <span className="text-xs font-bold text-white truncate w-full leading-tight">
                    {name.trim() || 'Custom Gift'}
                  </span>
                  <span className="mt-0.5 font-mono tabular-nums text-[10px] font-bold text-[#FDE047] flex items-center gap-0.5">
                    <Coins className="w-2.5 h-2.5" />
                    {formatCompactCoins(Math.max(1, Number(costCoins) || 1))}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const isCustomShow = category === 'Customized' || Boolean(videoUrl.trim());
                    const previewSecs = isCustomShow
                      ? Math.max(10, Math.round(Number(durationSec) || 10))
                      : Math.max(3, Math.round(Number(durationSec) || 4));
                    triggerPreview({
                      id: `live-test-${Date.now()}`,
                      senderName: adminProfile.displayName,
                      recipientName: 'Lucky Star',
                      giftName: name.trim() || 'Custom Gift',
                      giftCoins: Math.max(1, Math.floor(Number(costCoins) || 1000)),
                      quantity: 1,
                      iconKey,
                      category,
                      emblem: emblem || '🎁',
                      imageUrl: imageUrl.trim() || undefined,
                      videoUrl: videoUrl.trim() || undefined,
                      durationSec: previewSecs,
                      customerNote: customerNote.trim() || undefined,
                      animationStyle,
                      accentFrom,
                      accentTo,
                    });
                  }}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow hover:brightness-110 transition"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>
                    {category === 'Customized' || Boolean(videoUrl.trim())
                      ? `Test Full ${Math.max(10, Number(durationSec) || 10)}s Video Show`
                      : 'Test Full Animation'}
                  </span>
                </button>
              </div>

              {/* Artwork Uploader & URL Box */}
              <div className="sm:col-span-3 p-4 rounded-2xl bg-[#0B0814] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4 text-[#FDE047]" />
                    <span>Gift Artwork (PNG / Animated GIF / JPG)</span>
                  </label>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="text-[11px] font-semibold text-rose-300 hover:underline"
                    >
                      Clear Image
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/webp,image/gif,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleFileSelected(f);
                  }}
                />

                <button
                  type="button"
                  disabled={uploadingImg}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[82px] px-4 py-3 rounded-2xl border-2 border-dashed border-[#F6C85F]/45 bg-[#18112B]/70 hover:bg-[#1E1536] flex flex-col items-center justify-center gap-1.5 transition"
                >
                  <Upload className="w-5 h-5 text-[#FDE047]" />
                  <span className="text-xs font-extrabold text-white">
                    {uploadingImg ? `Uploading Artwork (${uploadImgPct}%)...` : 'Tap to Upload Gift Image / GIF'}
                  </span>
                  <span className="text-[10px] text-[#9C92B3]">
                    {uploadImgStage || 'Transparent PNG & Animated GIF supported (auto-saved to cloud)'}
                  </span>
                </button>

                {(uploadingImg || uploadImgPct > 0) && (
                  <div className="space-y-1">
                    <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#F59E0B] to-emerald-400 transition-all duration-200"
                        style={{ width: `${Math.min(100, Math.max(4, uploadImgPct))}%` }}
                      />
                    </div>
                    {uploadImgStage && (
                      <p className="text-[10px] text-emerald-300 font-semibold">{uploadImgStage}</p>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] text-[#9C92B3]">Or Paste HTTPS Image URL</label>
                  <input
                    type="text"
                    maxLength={512}
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... or uploaded /api/assets/..."
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#120E1E] border border-white/10 text-xs text-white placeholder:text-[#6D6387]"
                  />
                </div>
              </div>
            </div>

            {/* FULL-SCREEN 10s+ CUSTOM GIFT VIDEO STUDIO */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#1A1030] via-[#130C24] to-[#21102A] border border-[#F6C85F]/40 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Video className="w-4 h-4 text-[#FDE047]" />
                    <span>Custom Gift Video (Min 10s Full-Screen Entertainment Show)</span>
                  </label>
                  <p className="text-[11px] text-[#BEB5D4] mt-0.5">
                    Upload an MP4/WebM/MOV video (up to 250 MB) or keep Customized category for a
                    built-in 10+ second grand theatrical show!
                  </p>
                </div>
                {videoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoUrl('');
                      setDetectedVideoSec(null);
                    }}
                    className="text-[11px] font-bold text-rose-300 hover:underline"
                  >
                    Remove Video
                  </button>
                )}
              </div>

              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void handleVideoSelected(f);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <div className="sm:col-span-3 space-y-2.5">
                  <button
                    type="button"
                    disabled={uploadingVideo}
                    onClick={() => videoInputRef.current?.click()}
                    className="w-full min-h-[76px] px-4 py-3 rounded-2xl border-2 border-dashed border-[#FDE047]/50 bg-black/30 hover:bg-black/45 flex flex-col items-center justify-center gap-1 transition"
                  >
                    <Film className="w-5 h-5 text-[#FDE047]" />
                    <span className="text-xs font-extrabold text-white">
                      {uploadingVideo
                        ? `Uploading Permanent Gift Video (${uploadVideoPct}%)...`
                        : videoUrl
                          ? 'Replace Gift Video (MP4 / WebM / MOV)'
                          : 'Tap to Upload 10s+ Gift Video (MP4 / WebM)'}
                    </span>
                    <span className="text-[10px] text-[#A59BBF]">
                      {uploadVideoStage || 'Saved permanently in cloud · Auto-generates thumbnail'}
                    </span>
                  </button>

                  {(uploadingVideo || uploadVideoPct > 0) && (
                    <div className="space-y-1">
                      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#FDE047] via-[#F59E0B] to-emerald-400 transition-all duration-200"
                          style={{ width: `${Math.min(100, Math.max(4, uploadVideoPct))}%` }}
                        />
                      </div>
                      {uploadVideoStage && (
                        <p className="text-[11px] font-semibold text-emerald-300">{uploadVideoStage}</p>
                      )}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-[11px] text-[#9C92B3]">Or Paste HTTPS MP4 / WebM Video URL</label>
                    <input
                      type="text"
                      maxLength={512}
                      value={videoUrl}
                      onChange={(e) => {
                        setVideoUrl(e.target.value);
                        if (e.target.value.trim() && Number(durationSec) < 10) {
                          setDurationSec('10');
                        }
                      }}
                      placeholder="https://...mp4 or uploaded /api/assets/video/..."
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#0B0814] border border-white/10 text-xs text-white placeholder:text-[#6D6387]"
                    />
                  </div>
                </div>

                {/* Inline Mini Video Preview */}
                <div className="sm:col-span-2 rounded-2xl bg-[#0B0814] border border-white/10 overflow-hidden flex flex-col items-center justify-center min-h-[124px] p-2">
                  {/^(\/api\/assets\/video\/|\/assets\/|https:\/\/)/.test(videoUrl.trim()) ? (
                    <video
                      key={videoUrl}
                      src={videoUrl.trim()}
                      controls
                      muted
                      playsInline
                      loop
                      className="w-full h-28 object-cover rounded-xl bg-black"
                    />
                  ) : (
                    <div className="text-center px-3 py-2 space-y-1">
                      <Film className="w-6 h-6 text-[#FDE047]/70 mx-auto" />
                      <p className="text-[11px] font-bold text-[#D8D2E8]">No MP4 Uploaded</p>
                      <p className="text-[10px] text-[#8D82A8]">
                        Customized gifts still play a full 10s+ animated cinema show!
                      </p>
                    </div>
                  )}
                  {detectedVideoSec !== null && (
                    <p className="text-[10px] font-semibold text-amber-200 mt-1.5 text-center">
                      Clip length: {detectedVideoSec}s
                      {detectedVideoSec < 10 ? ' (loops smoothly to 10s+)' : ' (perfect 10s+ show!)'}
                    </p>
                  )}
                </div>
              </div>

              {/* Show Duration Picker (Minimum 10s for Customized / Video gifts) */}
              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-t border-white/10">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#FDE047] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-white">
                      Full-Screen Show Duration (Seconds)
                    </p>
                    <p className="text-[10px] text-[#9C92B3]">
                      Customized &amp; video gifts enforce a minimum of 10 seconds
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {DURATION_PRESETS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setDurationSec(String(sec))}
                      className={`min-h-[32px] px-2.5 rounded-lg font-mono text-xs font-black transition ${
                        Number(durationSec) === sec
                          ? 'bg-[#FDE047] text-[#140B1F]'
                          : 'bg-white/[0.07] text-[#D8D2E8] hover:text-white'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                  <input
                    type="number"
                    min={category === 'Customized' || Boolean(videoUrl.trim()) ? 10 : 3}
                    max={60}
                    value={durationSec}
                    onChange={(e) => setDurationSec(e.target.value)}
                    className="w-16 min-h-[32px] px-2 rounded-lg bg-[#0B0814] border border-white/15 font-mono text-xs font-bold text-[#FDE047] text-center"
                    aria-label="Custom show duration in seconds"
                  />
                </div>
              </div>
            </div>

            {/* Name, Customer Note, Price */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#D8D2E8]">Gift Name *</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Royal King Car / Rahul Special"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0814] border border-white/15 text-sm text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#D8D2E8]">
                  Customer Note / Animation Tagline (Optional)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="e.g. Custom VIP Edition for Amit"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0814] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            {/* Price with Quick Presets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#D8D2E8]">Gift Price (Coins) *</label>
                <span className="font-mono text-xs text-[#FDE047] font-bold">
                  {Math.max(0, Number(costCoins) || 0).toLocaleString()} coins
                </span>
              </div>
              <input
                type="number"
                required
                min={1}
                max={10000000000}
                value={costCoins}
                onChange={(e) => setCostCoins(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B0814] border border-white/15 text-sm font-mono font-bold text-[#FDE047]"
              />
              <div className="flex flex-wrap gap-1.5">
                {COIN_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setCostCoins(String(p.value))}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition ${
                      Number(costCoins) === p.value
                        ? 'bg-[#FDE047] text-[#140B1F]'
                        : 'bg-white/[0.06] text-[#BEB5D4] hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category & Animation Style */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#D8D2E8]">Voice Room Category</label>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value as GiftCategoryKey;
                    setCategory(nextCat);
                    if (nextCat === 'Customized' && (Number(durationSec) || 0) < 10) {
                      setDurationSec('10');
                    }
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0814] border border-white/15 text-sm text-white"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-[#9C92B3]">
                  {CATEGORY_OPTIONS.find((c) => c.key === category)?.hint}
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#D8D2E8]">Send Animation Style</label>
                <select
                  value={animationStyle}
                  onChange={(e) => setAnimationStyle(e.target.value as GiftAnimationStyle)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0814] border border-white/15 text-sm text-white"
                >
                  {ANIMATION_OPTIONS.map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-[#9C92B3]">
                  {ANIMATION_OPTIONS.find((a) => a.key === animationStyle)?.desc}
                </p>
              </div>
            </div>

            {/* Badge Tag + Glow Colors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#D8D2E8]">
                  Corner Badge Tag (Optional)
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="CUSTOM, VIP, HOT..."
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0814] border border-white/15 text-xs uppercase font-bold text-white"
                />
                <div className="flex flex-wrap gap-1">
                  {TAG_PRESETS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTag(t)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        tag.toUpperCase() === t
                          ? 'bg-pink-500 text-white'
                          : 'bg-white/[0.06] text-[#BEB5D4]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#D8D2E8]">Aura Glow Colors</label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#0B0814] border border-white/15 text-[11px] text-[#BEB5D4]">
                    <input
                      type="color"
                      value={accentFrom}
                      onChange={(e) => setAccentFrom(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono">{accentFrom}</span>
                  </label>
                  <label className="flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#0B0814] border border-white/15 text-[11px] text-[#BEB5D4]">
                    <input
                      type="color"
                      value={accentTo}
                      onChange={(e) => setAccentTo(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono">{accentTo}</span>
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {COLOR_PRESETS.map((cp) => (
                    <button
                      key={cp.name}
                      type="button"
                      onClick={() => {
                        setAccentFrom(cp.from);
                        setAccentTo(cp.to);
                      }}
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold text-white border border-white/15"
                      style={{ background: `linear-gradient(90deg, ${cp.from}, ${cp.to})` }}
                    >
                      {cp.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Fallback Emoji / Icon, Sort Order & Visibility */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#D8D2E8]">
                  Fallback Emoji
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={emblem}
                  onChange={(e) => setEmblem(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0814] border border-white/15 text-base text-center"
                />
                <div className="flex flex-wrap gap-1">
                  {EMOJI_PRESETS.slice(0, 6).map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmblem(em)}
                      className="w-6 h-6 rounded bg-white/[0.06] hover:bg-white/15 text-sm flex items-center justify-center"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#D8D2E8]">Fallback Icon</label>
                <select
                  value={iconKey}
                  onChange={(e) => setIconKey(e.target.value as GiftIconKey)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0814] border border-white/15 text-xs text-white"
                >
                  {GIFT_ICON_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#D8D2E8]">
                  Sort Priority (0 = First)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0814] border border-white/15 text-xs font-mono text-white"
                />
                <label className="flex items-center gap-2 pt-1 text-xs text-[#D8D2E8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded accent-[#F59E0B]"
                  />
                  <span>Active &amp; Live in Rooms</span>
                </label>
              </div>
            </div>

            {/* Submit Bar */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-4 rounded-2xl bg-white/[0.07] text-xs font-bold text-[#BEB5D4] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingImg || uploadingVideo}
                className="min-h-[44px] px-6 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#FB923C] text-[#140B1F] text-xs font-black flex items-center gap-2 shadow-lg disabled:opacity-50"
              >
                <Gift className="w-4 h-4" />
                <span>
                  {saving
                    ? 'Publishing...'
                    : editingId
                      ? 'Save Gift Changes'
                      : 'Publish Gift Live'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
