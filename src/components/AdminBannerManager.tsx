import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Megaphone,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { uploadCustomAsset } from '../lib/avatarUpload';
import {
  adminDeletePromoBanner,
  adminSavePromoBanner,
  adminTogglePromoBanner,
  sortPromoBanners,
} from '../lib/firestoreService';
import {
  getBannerTheme,
  HIRING_BANNER_TEMPLATES,
  PROMO_BANNER_CATEGORIES,
  PROMO_BANNER_THEMES,
  type HiringBannerTemplate,
} from '../lib/promoBannerThemes';
import type {
  PromoBanner,
  PromoBannerAction,
  PromoBannerCategory,
  PromoBannerPlacement,
  PromoBannerTheme,
} from '../types/yari';

interface AdminBannerManagerProps {
  onFlash: (msg: string) => void;
}

export function AdminBannerManager({ onFlash }: AdminBannerManagerProps) {
  const [banners, setBanners] = useState<PromoBanner[]>([]);
  const [loading, setLoading] = useState(true);

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<PromoBannerCategory>('bd_hiring');
  const [badge, setBadge] = useState('BD HIRING');
  const [title, setTitle] = useState('Official BD Hiring Open!');
  const [subtitle, setSubtitle] = useState(
    'Join DOSTI as Official BD — Monthly Salary + Commission & Admin Support'
  );
  const [ctaLabel, setCtaLabel] = useState('Apply Now');
  const [imageUrl, setImageUrl] = useState('');
  const [themeKey, setThemeKey] = useState<PromoBannerTheme>('gold');
  const [placement, setPlacement] = useState<PromoBannerPlacement>('both');
  const [actionType, setActionType] = useState<PromoBannerAction>('contact_modal');
  const [contactWhatsapp, setContactWhatsapp] = useState('');
  const [contactYariId, setContactYariId] = useState('');
  const [contactDetails, setContactDetails] = useState(
    'Official DOSTI BD & Coin Seller Hiring is LIVE! Contact Admin via WhatsApp or DOSTI ID below to apply.'
  );
  const [targetRoomNumber, setTargetRoomNumber] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'promo_banners'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PromoBanner);
        setBanners(sortPromoBanners(list));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return unsub;
  }, []);

  const applyTemplate = (tpl: HiringBannerTemplate) => {
    setEditingId(null);
    setCategory(tpl.category);
    setBadge(tpl.badge);
    setTitle(tpl.title);
    setSubtitle(tpl.subtitle);
    setCtaLabel(tpl.ctaLabel);
    setThemeKey(tpl.themeKey);
    setPlacement(tpl.placement);
    setActionType(tpl.actionType);
    setContactDetails(tpl.contactDetails);
    setIsActive(true);
    onFlash(`Loaded "${tpl.label}" template! Add your WhatsApp/ID or photo and tap Publish.`);
  };

  const resetForm = () => {
    setEditingId(null);
    setCategory('bd_hiring');
    setBadge('BD HIRING');
    setTitle('');
    setSubtitle('');
    setCtaLabel('Apply Now');
    setImageUrl('');
    setThemeKey('gold');
    setPlacement('both');
    setActionType('contact_modal');
    setContactWhatsapp('');
    setContactYariId('');
    setContactDetails('');
    setTargetRoomNumber('');
    setSortOrder(String(banners.length + 1));
    setIsActive(true);
  };

  const startEdit = (b: PromoBanner) => {
    setEditingId(b.id);
    setCategory(b.category);
    setBadge(b.badge);
    setTitle(b.title);
    setSubtitle(b.subtitle);
    setCtaLabel(b.ctaLabel);
    setImageUrl(b.imageUrl);
    setThemeKey(b.themeKey);
    setPlacement(b.placement);
    setActionType(b.actionType);
    setContactWhatsapp(b.contactWhatsapp);
    setContactYariId(b.contactYariId);
    setContactDetails(b.contactDetails);
    setTargetRoomNumber(b.targetRoomNumber);
    setSortOrder(String(b.sortOrder));
    setIsActive(b.isActive);
    onFlash(`Editing "${b.title}" — make changes and tap Update Patti.`);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadCustomAsset(file);
      setImageUrl(url);
      onFlash('Banner image uploaded! Ready to publish.');
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Unable to upload banner image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onFlash('Please enter a banner title.');
      return;
    }
    setSaving(true);
    try {
      await adminSavePromoBanner({
        id: editingId || undefined,
        category,
        badge,
        title,
        subtitle,
        ctaLabel,
        imageUrl,
        themeKey,
        placement,
        actionType,
        contactWhatsapp,
        contactYariId,
        contactDetails,
        targetRoomNumber,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      });
      onFlash(
        editingId
          ? `Updated Patti "${title.trim()}" live!`
          : `Published new Patti "${title.trim()}" live for all DOSTI users!`
      );
      resetForm();
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Unable to save banner.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (b: PromoBanner) => {
    setBusyId(b.id);
    try {
      await adminTogglePromoBanner(b.id, !b.isActive);
      onFlash(b.isActive ? `Paused "${b.title}"` : `Activated "${b.title}" live!`);
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Unable to toggle banner.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (b: PromoBanner) => {
    setBusyId(b.id);
    try {
      await adminDeletePromoBanner(b.id);
      if (editingId === b.id) resetForm();
      onFlash(`Deleted banner "${b.title}".`);
    } catch (err) {
      onFlash(err instanceof Error ? err.message : 'Unable to delete banner.');
    } finally {
      setBusyId(null);
    }
  };

  const previewTheme = getBannerTheme(themeKey);

  return (
    <div className="space-y-5">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => void handleUploadImage(e)}
        className="hidden"
      />

      {/* 1. Header & 1-Tap Quick Hiring Templates */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#120F1C] border border-[#D4AF37]/35 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#FDE047]" />
              Top Patti &amp; Hiring Banner Studio
            </h2>
            <p className="text-xs text-[#A59BBF] mt-0.5">
              Apne hisab se Top Patti aur Home Banners lagao — BD Hiring, Coin Seller Hiring, Agency
              Recruitment ya Special Offers!
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-white flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        {/* 1-Tap Quick Templates */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#F3D27A] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            1-Tap Ready-Made Patti Templates
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {HIRING_BANNER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="p-2.5 rounded-2xl bg-[#0B0913] hover:bg-[#1E1533] border border-[#F3D27A]/30 hover:border-[#FDE047] text-left transition active:scale-[0.98]"
              >
                <span className="text-lg leading-none">{tpl.emblem}</span>
                <p className="text-xs font-extrabold text-white mt-1">{tpl.label}</p>
                <p className="text-[10px] text-[#9C92B3] line-clamp-1">{tpl.badge}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Live Dual Preview */}
        <div className="p-4 rounded-2xl bg-[#090710] border border-white/[0.08] space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#9C92B3]">
            Live Preview (Top Patti + Home Carousel)
          </p>

          {/* Preview A: Top Strip Patti */}
          {(placement === 'both' || placement === 'top_strip') && (
            <div
              className={`rounded-2xl px-3 py-2 bg-gradient-to-r ${previewTheme.stripBg} border ${previewTheme.stripBorder} flex items-center justify-between gap-2.5 shadow-lg`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wide shrink-0 ${previewTheme.badgeClass}`}
                >
                  {badge || 'HIRING'}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white truncate">
                    {title || 'Your Top Patti Headline'}
                  </p>
                  {subtitle && (
                    <p className="text-[10px] text-white/80 truncate">{subtitle}</p>
                  )}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${previewTheme.ctaClass}`}
              >
                {ctaLabel || 'Apply'}
              </span>
            </div>
          )}

          {/* Preview B: Home Hero Banner Card */}
          {(placement === 'both' || placement === 'carousel') && (
            <div
              className={`relative h-36 rounded-2xl overflow-hidden border border-[#D4AF37]/40 bg-gradient-to-r ${previewTheme.heroGradient}`}
            >
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="Banner preview"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-75"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[#090612]/90 via-[#090612]/55 to-transparent" />
              <div className="relative z-10 h-full p-4 flex flex-col justify-between max-w-[82%]">
                <div className="space-y-1">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wide ${previewTheme.badgeClass}`}
                  >
                    {badge || 'OFFICIAL'}
                  </span>
                  <h3 className="text-lg font-extrabold text-[#FEF08A] leading-tight line-clamp-1">
                    {title || 'Official BD / Coin Seller Hiring'}
                  </h3>
                  <p className="text-xs text-[#E5E0F3] line-clamp-2 leading-snug">
                    {subtitle || 'Add your hiring message, salary details, or promo offer here.'}
                  </p>
                </div>
                <span
                  className={`inline-flex self-start px-3 py-1 rounded-lg text-xs font-black ${previewTheme.ctaClass}`}
                >
                  {ctaLabel || 'Apply Now'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Form Controls */}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#B8AED0]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PromoBannerCategory)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              >
                {PROMO_BANNER_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.emblem} {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#B8AED0]">Badge Tag (e.g. BD HIRING)</label>
              <input
                type="text"
                maxLength={28}
                required
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="BD HIRING"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#B8AED0]">Button Text (CTA)</label>
              <input
                type="text"
                maxLength={28}
                required
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Apply Now"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#B8AED0]">Patti Headline Title *</label>
              <input
                type="text"
                maxLength={80}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Official Coin Seller Hiring Open!"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#B8AED0]">Subtitle / Short Offer Line</label>
              <input
                type="text"
                maxLength={160}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. High Commission + Instant Official Tag"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              />
            </div>
          </div>

          {/* Custom Banner Photo Upload */}
          <div className="space-y-1.5">
            <label className="text-xs text-[#B8AED0] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#F3D27A]" />
              Custom Banner Image / Poster (Optional — Upload or URL)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                maxLength={500}
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Leave blank for gradient style, or upload your own banner image..."
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Uploading...' : 'Upload Banner Photo'}
              </button>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="min-h-[42px] px-3 rounded-xl bg-white/10 text-xs text-rose-300 font-bold"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Theme Color Picker */}
          <div className="space-y-1.5">
            <label className="text-xs text-[#B8AED0]">Patti Color Theme</label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {(Object.keys(PROMO_BANNER_THEMES) as PromoBannerTheme[]).map((k) => {
                const t = PROMO_BANNER_THEMES[k];
                const selected = themeKey === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setThemeKey(k)}
                    className={`min-h-[38px] px-2 rounded-xl bg-gradient-to-r ${t.stripBg} border text-[11px] font-bold text-white flex items-center justify-center gap-1 transition ${
                      selected ? 'border-[#FDE047] ring-2 ring-[#FDE047]/40' : 'border-white/15'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3 text-[#FDE047]" />}
                    <span>{t.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Placement, Tap Action & Sort Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#B8AED0]">Where to Show Patti</label>
              <select
                value={placement}
                onChange={(e) => setPlacement(e.target.value as PromoBannerPlacement)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              >
                <option value="both">Both (Top Patti + Home Banner)</option>
                <option value="top_strip">Top Patti Strip Only</option>
                <option value="carousel">Home Hero Carousel Only</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#B8AED0]">When User Taps Patti</label>
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value as PromoBannerAction)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              >
                <option value="contact_modal">Show Hiring / Contact Apply Popup</option>
                <option value="wallet">Open Wallet &amp; Official Sellers</option>
                <option value="room">Jump Directly to Voice Room ID</option>
                <option value="svip">Open SVIP Club</option>
                <option value="rankings">Open Global Rankings</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#B8AED0]">Order Priority (1 = First)</label>
              <input
                type="number"
                min={0}
                max={999}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white font-mono"
              />
            </div>
          </div>

          {/* Action-Specific Contact / Hiring Details */}
          {actionType === 'contact_modal' && (
            <div className="p-4 rounded-2xl bg-[#0B0913] border border-[#F3D27A]/25 space-y-3">
              <p className="text-xs font-bold text-[#F3D27A]">
                BD / Coin Seller Application Contact Details (shown when users tap the Patti)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">WhatsApp / Phone Number</label>
                  <input
                    type="text"
                    maxLength={32}
                    value={contactWhatsapp}
                    onChange={(e) => setContactWhatsapp(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#B8AED0]">Official DOSTI ID (for Direct DM)</label>
                  <input
                    type="text"
                    maxLength={32}
                    value={contactYariId}
                    onChange={(e) => setContactYariId(e.target.value)}
                    placeholder="e.g. 100001"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white font-mono"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#B8AED0]">
                  Hiring Details / Salary / Margin Info
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={contactDetails}
                  onChange={(e) => setContactDetails(e.target.value)}
                  placeholder="Write salary, commission, requirements, or how to apply..."
                  className="w-full p-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white resize-none"
                />
              </div>
            </div>
          )}

          {actionType === 'room' && (
            <div className="p-4 rounded-2xl bg-[#0B0913] border border-[#7C3AED]/30 space-y-1.5">
              <label className="text-xs font-bold text-[#C4B5FD]">
                Target Voice Room ID Number (users join this room when tapping the Patti)
              </label>
              <input
                type="text"
                maxLength={20}
                value={targetRoomNumber}
                onChange={(e) => setTargetRoomNumber(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="e.g. 100001"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#120F1C] border border-white/10 text-sm text-white font-mono"
              />
            </div>
          )}

          {/* Publish Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F3D27A] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#D4AF37]"
              />
              Live Immediately (Show to all users)
            </label>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] px-6 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#F59E0B] text-[#0B0812] text-sm font-black flex items-center gap-2 shadow-lg active:scale-[0.98] transition disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>
                {saving
                  ? 'Publishing...'
                  : editingId
                    ? 'Update Live Patti'
                    : 'Publish Live Patti'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* 2. All Published & Paused Banners List */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#120F1C] border border-white/[0.08] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">
              Your Published Pattis &amp; Banners ({banners.length})
            </h3>
            <p className="text-xs text-[#9C92B3]">
              Active banners auto-slide at the top of DOSTI immediately in order of priority.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold">
            {banners.filter((b) => b.isActive).length} Live
          </span>
        </div>

        {loading ? (
          <p className="text-xs text-[#9C92B3] py-6 text-center">Loading your banners...</p>
        ) : banners.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#0B0913] border border-dashed border-white/15 text-center space-y-2">
            <p className="text-sm font-bold text-white">No custom Patti banners yet</p>
            <p className="text-xs text-[#9C92B3]">
              Tap &ldquo;BD Hiring Patti&rdquo; or &ldquo;Coin Seller Hiring Patti&rdquo; above to
              publish your first live top banner in seconds!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {banners.map((b) => {
              const theme = getBannerTheme(b.themeKey);
              const isBusy = busyId === b.id;
              return (
                <div
                  key={b.id}
                  className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    b.isActive
                      ? 'bg-[#0D0A17] border-[#F3D27A]/35'
                      : 'bg-[#090710] border-white/[0.07] opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Mini Thumbnail */}
                    <div
                      className={`w-16 h-12 rounded-xl overflow-hidden border border-white/15 bg-gradient-to-br ${theme.heroGradient} shrink-0 flex items-center justify-center relative`}
                    >
                      {b.imageUrl ? (
                        <img
                          src={b.imageUrl}
                          alt={b.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-lg">
                          {PROMO_BANNER_CATEGORIES.find((c) => c.key === b.category)?.emblem ||
                            '📢'}
                        </span>
                      )}
                      <span className="absolute top-0.5 left-0.5 px-1 rounded bg-black/70 text-[8px] font-mono font-bold text-[#FDE047]">
                        #{b.sortOrder}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${theme.badgeClass}`}
                        >
                          {b.badge}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-bold text-[#D8D2E8] uppercase">
                          {b.placement === 'both'
                            ? 'Top Patti + Carousel'
                            : b.placement === 'top_strip'
                              ? 'Top Patti'
                              : 'Carousel'}
                        </span>
                        {!b.isActive && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold">
                            PAUSED
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-extrabold text-white truncate mt-0.5">
                        {b.title}
                      </p>
                      <p className="text-[11px] text-[#9C92B3] truncate">
                        {b.subtitle || b.contactWhatsapp || b.contactYariId || b.ctaLabel}
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggle(b)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 transition ${
                        b.isActive
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                          : 'bg-white/10 border border-white/15 text-[#B8AED0]'
                      }`}
                    >
                      {b.isActive ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Live</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Paused</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startEdit(b)}
                      className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.08] hover:bg-white/15 text-[#F3D27A] flex items-center justify-center"
                      title="Edit Banner"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(b)}
                      className="min-h-[36px] min-w-[36px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                      title="Delete Banner"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
