import React, { useState } from 'react';
import { X, Lock, Globe, Mic } from 'lucide-react';
import { ROOM_BACKGROUND_META, ROOM_CATEGORIES, YARI_ASSETS } from '../lib/assets';
import { formatDisplayId } from '../lib/crypto';
import { createVoiceRoom } from '../lib/firestoreService';
import type { PublicProfile, RoomBackgroundKey, RoomCategory } from '../types/yari';

interface CreateRoomModalProps {
  profile: PublicProfile;
  onClose: () => void;
  onCreated: (roomId: string) => void;
}

const SEAT_OPTIONS = [4, 8, 12, 16, 20];

export function CreateRoomModal({ profile, onClose, onCreated }: CreateRoomModalProps) {
  const [title, setTitle] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [category, setCategory] = useState<RoomCategory>('Chat');
  const [backgroundKey, setBackgroundKey] = useState<RoomBackgroundKey>('royal');
  const [maxSeats, setMaxSeats] = useState<number>(8);
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setError('Enter a room title of at least 2 characters.');
      return;
    }
    if (isPrivate && password.trim().length < 4) {
      setError('Private rooms require a password of at least 4 characters.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const roomId = await createVoiceRoom({
        host: profile,
        title: title.trim(),
        announcement: announcement.trim(),
        category,
        backgroundKey,
        isPrivate,
        password: password.trim(),
        maxSeats,
      });
      onCreated(roomId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create voice room.');
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-xl max-h-[92vh] bg-[#120F1C] border border-white/10 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-white/20 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-lg font-bold text-white">Create Your Voice Room</h2>
            <p className="text-xs text-[#9C92B3]">
              Room ID: <span className="font-mono text-[#F3D27A] font-semibold">{formatDisplayId(profile.yariId)}</span> · Same as your Owner ID
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#A59BBF] hover:text-white hover:bg-white/5"
            aria-label="Close create room modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="room-title" className="block text-xs font-medium text-[#B8AED0]">
              Room Title *
            </label>
            <input
              id="room-title"
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Midnight Acoustic Lounge"
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0913] border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="room-announcement" className="block text-xs font-medium text-[#B8AED0]">
              Room Announcement
            </label>
            <textarea
              id="room-announcement"
              rows={2}
              maxLength={300}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="Welcome everyone! Tap an open mic seat to join the conversation."
              className="w-full p-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37] resize-none"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#B8AED0]">Category</span>
            <div className="flex flex-wrap gap-2">
              {ROOM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
                    category === cat
                      ? 'bg-[#7C3AED] text-white'
                      : 'bg-[#0B0913] text-[#A59BBF] border border-white/[0.08] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#B8AED0]">Microphone Seats (up to 20)</span>
              <span className="font-mono tabular-nums text-xs text-[#F3D27A]">
                {maxSeats} seats
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {SEAT_OPTIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setMaxSeats(count)}
                  className={`min-h-[44px] rounded-xl font-mono tabular-nums text-sm font-semibold flex items-center justify-center gap-1 transition ${
                    maxSeats === count
                      ? 'bg-[#D4AF37] text-[#0B0812]'
                      : 'bg-[#0B0913] text-[#B8AED0] border border-white/[0.08] hover:text-white'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  {count}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#B8AED0]">Room Background</span>
            <div className="grid grid-cols-2 gap-2.5">
              {ROOM_BACKGROUND_META.map((bg) => {
                const imgSrc = YARI_ASSETS.roomBackgrounds[bg.key];
                const selected = backgroundKey === bg.key;
                return (
                  <button
                    key={bg.key}
                    type="button"
                    onClick={() => setBackgroundKey(bg.key)}
                    className={`relative h-20 rounded-2xl overflow-hidden text-left p-3 flex items-end border transition ${
                      selected
                        ? 'border-[#F3D27A] ring-1 ring-[#F3D27A]'
                        : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${bg.fallbackGradient}`} />
                    {imgSrc && (
                      <img
                        src={imgSrc}
                        alt={bg.label}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-70"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                    <span className="relative z-10 text-xs font-semibold text-white truncate">
                      {bg.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <span className="block text-xs font-medium text-[#B8AED0]">Room Privacy</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPrivate(false)}
                className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 border transition ${
                  !isPrivate
                    ? 'bg-[#7C3AED]/20 border-[#7C3AED] text-white'
                    : 'bg-[#0B0913] border-white/[0.08] text-[#9C92B3]'
                }`}
              >
                <Globe className="w-4 h-4" />
                Public Room
              </button>
              <button
                type="button"
                onClick={() => setIsPrivate(true)}
                className={`min-h-[46px] px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 border transition ${
                  isPrivate
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3D27A]'
                    : 'bg-[#0B0913] border-white/[0.08] text-[#9C92B3]'
                }`}
              >
                <Lock className="w-4 h-4" />
                Private Password
              </button>
            </div>

            {isPrivate && (
              <input
                type="password"
                minLength={4}
                maxLength={32}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter room access password (min 4 chars)"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#0B0913] border border-[#D4AF37]/40 text-white text-sm focus:outline-none focus:border-[#F3D27A]"
              />
            )}
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-2xl bg-white/[0.06] text-[#D8D2E8] text-sm font-semibold hover:bg-white/10 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-bold hover:brightness-105 transition disabled:opacity-60"
            >
              {creating ? 'Opening Room...' : 'Launch Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
