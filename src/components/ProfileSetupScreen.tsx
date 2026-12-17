import React, { useRef, useState } from 'react';
import { Camera, UserCheck, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createUserProfile } from '../lib/firestoreService';
import { uploadProfilePhoto } from '../lib/avatarUpload';
import { generateYariId } from '../lib/crypto';
import type { GenderOption } from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { YariLogo } from './YariLogo';

export function ProfileSetupScreen() {
  const { firebaseUser, isAdmin, logout } = useAuth();
  const [displayName, setDisplayName] = useState(
    firebaseUser?.displayName?.slice(0, 40) || ''
  );
  const [bio, setBio] = useState('');
  const [gender, setGender] = useState<GenderOption>('unspecified');
  const [country, setCountry] = useState('Global');
  const [avatarUrl, setAvatarUrl] = useState(firebaseUser?.photoURL || '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!firebaseUser) return null;
  const previewYariId = generateYariId(firebaseUser.uid);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const uploadedUrl = await uploadProfilePhoto(file);
      setAvatarUrl(uploadedUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        phoneNumber: firebaseUser.phoneNumber || '',
        displayName: displayName.trim(),
        bio: bio.trim(),
        gender,
        country: country.trim() || 'Global',
        avatarUrl: avatarUrl.trim(),
        isBootstrappedAdmin: isAdmin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07060B] text-[#F5F3FA] flex items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-lg bg-[#120F1C] border border-white/[0.08] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <YariLogo size="md" />
            <div className="space-y-0.5 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-white truncate">Create Your DOSTI Profile</h1>
              <p className="text-sm text-[#A59BBF]">
                Your permanent ID:{' '}
                <span className="font-mono tabular-nums text-[#F3D27A] font-medium">
                  {previewYariId}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-white/10 flex items-center justify-center text-[#A59BBF] hover:text-white"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 pb-2 border-b border-white/[0.07]">
          <div className="flex items-center gap-4 min-w-0">
            <UserAvatar
              name={displayName || 'DOSTI'}
              avatarUrl={avatarUrl}
              size="lg"
            />
            <div className="min-w-0">
              <p className="text-base font-semibold text-white truncate">
                {displayName || 'Your Display Name'}
              </p>
              <p className="text-xs text-[#9C92B3] mt-0.5">
                Level 1 · 0 DOSTI Coins · {isAdmin ? 'Administrator' : 'Member'}
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handlePhotoUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingPhoto}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-60"
          >
            <Camera className="w-3.5 h-3.5" />
            {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="setup-name" className="block text-xs font-medium text-[#B8AED0]">
              Display Name *
            </label>
            <input
              id="setup-name"
              type="text"
              minLength={2}
              maxLength={40}
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Aarav"
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0913] border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-bio" className="block text-xs font-medium text-[#B8AED0]">
              Short Bio
            </label>
            <textarea
              id="setup-bio"
              rows={2}
              maxLength={160}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Music lover, late-night host, gaming voice rooms..."
              className="w-full p-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="setup-gender" className="block text-xs font-medium text-[#B8AED0]">
                Gender
              </label>
              <select
                id="setup-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderOption)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="unspecified">Prefer not to say</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="setup-country" className="block text-xs font-medium text-[#B8AED0]">
                Region / Country
              </label>
              <input
                id="setup-country"
                type="text"
                maxLength={40}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India, USA, UAE..."
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0913] border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-avatar" className="block text-xs font-medium text-[#B8AED0]">
              Avatar Image URL (optional)
            </label>
            <input
              id="setup-avatar"
              type="text"
              maxLength={500}
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://... or upload from gallery above"
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0913] border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[50px] mt-2 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-105 transition disabled:opacity-60"
          >
            <UserCheck className="w-4 h-4" />
            <span>{saving ? 'Creating Profile...' : 'Complete Setup & Enter DOSTI'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
