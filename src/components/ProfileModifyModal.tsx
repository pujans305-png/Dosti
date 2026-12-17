import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { updateOwnProfile } from '../lib/firestoreService';
import { uploadProfilePhoto } from '../lib/avatarUpload';
import { sanitizeAvatarCrop } from '../lib/storeCatalog';
import type { AvatarCropConfig, GenderOption, PublicProfile } from '../types/yari';
import { COUNTRY_OPTIONS, getCountryFlag } from './ProfileShowcaseArt';
import { UserAvatar } from './UserAvatar';

interface ProfileModifyModalProps {
  profile: PublicProfile;
  onClose: () => void;
  onSaved?: (msg: string) => void;
}

const DEFAULT_CROP: AvatarCropConfig = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  sizePct: 100,
};

export function ProfileModifyModal({ profile, onClose, onSaved }: ProfileModifyModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [gender, setGender] = useState<GenderOption>(profile.gender || 'unspecified');
  const [birthday, setBirthday] = useState(profile.birthday || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [country, setCountry] = useState(profile.country || 'India');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');
  const [crop, setCrop] = useState<AvatarCropConfig>(() =>
    sanitizeAvatarCrop(profile.avatarCrop || DEFAULT_CROP)
  );
  const [showCropControls, setShowCropControls] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const uploadedUrl = await uploadProfilePhoto(file);
      setAvatarUrl(uploadedUrl);
      setShowCropControls(true);
      await updateOwnProfile(profile.uid, {
        avatarUrl: uploadedUrl,
        avatarCrop: sanitizeAvatarCrop(crop),
      });
      onSaved?.('Profile photo updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    const cleanName = displayName.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Nickname must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateOwnProfile(profile.uid, {
        displayName: cleanName.slice(0, 20),
        gender,
        birthday: birthday.trim(),
        bio: bio.trim().slice(0, 200),
        country: country.trim() || 'India',
        avatarUrl,
        avatarCrop: sanitizeAvatarCrop(crop),
      });
      onSaved?.('Profile updated successfully.');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const hasFrame = Boolean(profile.avatarFrame && profile.avatarFrame !== 'none');

  return (
    <div className="fixed inset-0 z-[80] bg-white text-[#171722] flex flex-col overflow-hidden">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleAvatarChange(e)}
        className="hidden"
        aria-label="Upload new profile photo"
      />

      {/* Crisp Top Bar (< | Profile Modify | Checkmark) */}
      <header className="shrink-0 h-14 px-3 sm:px-5 border-b border-slate-100 flex items-center justify-between bg-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-800 hover:bg-slate-100 transition"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <h1 className="text-[17px] font-bold text-slate-900">Profile Modify</h1>

        <button
          type="button"
          disabled={saving || uploading}
          onClick={() => void handleSave()}
          aria-label="Save profile changes"
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-900 hover:bg-amber-50 disabled:opacity-50 transition"
        >
          <Check className="w-6 h-6 text-slate-900 stroke-[2.5]" />
        </button>
      </header>

      {/* Scrollable Light Form Body */}
      <div className="flex-1 overflow-y-auto px-5 py-6 max-w-xl w-full mx-auto space-y-6">
        {errorMsg && (
          <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Avatar Picker + Framed Crop Live Preview */}
        <div className="flex flex-col items-center justify-center pt-1 space-y-3">
          <div
            className={`relative rounded-3xl px-8 py-5 flex flex-col items-center justify-center ${
              hasFrame || showCropControls
                ? 'bg-gradient-to-br from-[#140E26] via-[#1C1438] to-[#0E0B1A] shadow-md'
                : ''
            }`}
          >
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="relative group focus-visible:outline-none overflow-visible"
            >
              <UserAvatar
                uid={profile.uid}
                name={displayName || profile.displayName}
                avatarUrl={avatarUrl}
                vipTier={profile.vipTier}
                avatarFrame={profile.avatarFrame}
                avatarCrop={crop}
                frameCustom={profile.frameCustom}
                medalCustom={profile.medalCustom}
                size="xl"
              />
              <span className="absolute -bottom-1 -right-1 z-40 w-7 h-7 rounded-full bg-white border border-slate-300 shadow flex items-center justify-center text-slate-700">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3 flex-wrap justify-center">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[38px] px-4 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition"
            >
              {uploading ? 'Uploading photo...' : 'Change Photo'}
            </button>

            <button
              type="button"
              onClick={() => setShowCropControls((v) => !v)}
              className={`min-h-[38px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition ${
                showCropControls
                  ? 'bg-amber-100 border border-amber-400 text-amber-900'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showCropControls ? 'Hide Photo Fit' : 'Adjust Photo Fit'}</span>
            </button>
          </div>

          {showCropControls && (
            <div className="w-full rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-800">
                  Photo Frame Fit &amp; Crop Preview
                </p>
                <button
                  type="button"
                  onClick={() => setCrop({ ...DEFAULT_CROP })}
                  className="text-[11px] font-bold text-amber-700 hover:underline inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Auto-Fit Reset
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1 block">
                  <div className="flex justify-between font-semibold text-slate-600">
                    <span>Zoom</span>
                    <span className="font-mono">{crop.zoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={2.4}
                    step={0.05}
                    value={crop.zoom}
                    onChange={(e) =>
                      setCrop((prev) => ({ ...prev, zoom: Number(e.target.value) }))
                    }
                    className="w-full accent-amber-500"
                  />
                </label>

                <label className="space-y-1 block">
                  <div className="flex justify-between font-semibold text-slate-600">
                    <span>Frame Fit Size</span>
                    <span className="font-mono">{crop.sizePct}%</span>
                  </div>
                  <input
                    type="range"
                    min={70}
                    max={105}
                    step={1}
                    value={crop.sizePct}
                    onChange={(e) =>
                      setCrop((prev) => ({ ...prev, sizePct: Number(e.target.value) }))
                    }
                    className="w-full accent-amber-500"
                  />
                </label>

                <label className="space-y-1 block">
                  <div className="flex justify-between font-semibold text-slate-600">
                    <span>Left / Right Position</span>
                    <span className="font-mono">{crop.offsetX}%</span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={1}
                    value={crop.offsetX}
                    onChange={(e) =>
                      setCrop((prev) => ({ ...prev, offsetX: Number(e.target.value) }))
                    }
                    className="w-full accent-amber-500"
                  />
                </label>

                <label className="space-y-1 block">
                  <div className="flex justify-between font-semibold text-slate-600">
                    <span>Up / Down Position</span>
                    <span className="font-mono">{crop.offsetY}%</span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={1}
                    value={crop.offsetY}
                    onChange={(e) =>
                      setCrop((prev) => ({ ...prev, offsetY: Number(e.target.value) }))
                    }
                    className="w-full accent-amber-500"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Nickname */}
        <div className="space-y-2 border-b border-slate-100 pb-4">
          <label htmlFor="pm-nickname" className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <span className="w-1 h-4 rounded-full bg-[#FACC15]" aria-hidden="true" />
            Nickname
          </label>
          <div className="flex items-center justify-between gap-3">
            <input
              id="pm-nickname"
              type="text"
              value={displayName}
              maxLength={20}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Enter nickname"
              className="flex-1 text-[16px] font-semibold text-slate-900 bg-transparent focus:outline-none placeholder:text-slate-400"
            />
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 shrink-0">
              {displayName.length}/20
            </span>
          </div>
        </div>

        {/* Gender */}
        <div className="space-y-3 border-b border-slate-100 pb-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <span className="w-1 h-4 rounded-full bg-[#FACC15]" aria-hidden="true" />
            Gender
          </p>
          <div className="flex items-center gap-5">
            {(
              [
                { id: 'female', label: 'Girl', bg: 'bg-pink-100 border-pink-400 text-pink-600' },
                { id: 'male', label: 'Boy', bg: 'bg-sky-100 border-sky-400 text-sky-600' },
                { id: 'other', label: 'Other', bg: 'bg-violet-100 border-violet-400 text-violet-600' },
              ] as const
            ).map((opt) => {
              const active = gender === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGender(opt.id)}
                  className="flex flex-col items-center gap-1.5 min-w-[60px]"
                >
                  <span
                    className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition ${
                      active
                        ? `${opt.bg} scale-105 shadow-sm`
                        : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <User className="w-6 h-6" />
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Birthday */}
        <div className="space-y-2 border-b border-slate-100 pb-4">
          <label htmlFor="pm-birthday" className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <span className="w-1 h-4 rounded-full bg-[#FACC15]" aria-hidden="true" />
            Birthday
          </label>
          <div className="flex items-center justify-between gap-2">
            <input
              id="pm-birthday"
              type="date"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className="flex-1 text-[15px] font-medium text-slate-800 bg-transparent focus:outline-none"
            />
            {!birthday && (
              <span className="text-xs text-slate-400 hidden sm:inline">
                Adding information can gain more followers
              </span>
            )}
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
        </div>

        {/* Bio */}
        <div className="space-y-2 border-b border-slate-100 pb-4">
          <label htmlFor="pm-bio" className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <span className="w-1 h-4 rounded-full bg-[#FACC15]" aria-hidden="true" />
            Bio
          </label>
          <div className="flex items-start justify-between gap-3">
            <textarea
              id="pm-bio"
              rows={3}
              maxLength={200}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Add your bio"
              className="flex-1 text-[15px] font-medium text-slate-800 bg-transparent focus:outline-none placeholder:text-slate-400 resize-none"
            />
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 shrink-0 pt-1">
              {bio.length}/200
            </span>
          </div>
        </div>

        {/* Country / Region */}
        <div className="space-y-2 pb-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <span className="w-1 h-4 rounded-full bg-[#FACC15]" aria-hidden="true" />
            Country/Region
          </p>
          <button
            type="button"
            onClick={() => setShowCountryPicker((v) => !v)}
            className="w-full min-h-[46px] flex items-center justify-between gap-3 text-left"
          >
            <span className="flex items-center gap-2.5 text-[15px] font-semibold text-slate-900">
              <MapPin className="w-4 h-4 text-sky-500 shrink-0" />
              <span>{getCountryFlag(country)}</span>
              <span>{country || 'India'}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {showCountryPicker && (
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
              {COUNTRY_OPTIONS.map((item) => {
                const selected = item.name.toLowerCase() === (country || '').toLowerCase();
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setCountry(item.name);
                      setShowCountryPicker(false);
                    }}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition ${
                      selected
                        ? 'bg-amber-50 border-amber-400 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{item.flag}</span>
                    <span className="truncate">{item.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={saving || uploading}
          onClick={() => void handleSave()}
          className="w-full min-h-[48px] rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-slate-950 font-extrabold text-sm shadow-sm disabled:opacity-50 transition"
        >
          {saving ? 'Saving Changes...' : 'Save Profile'}
        </button>
      </div>
    </div>
  );
}
