import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  History,
  Lock,
  Mic,
  Minus,
  Plus,
  Power,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Unlock,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ROOM_LIST_BORDERS,
  ROOM_MIC_SKINS,
  ROOM_THEME_PRESETS,
  resolveRoomThemeBackdrop,
} from '../lib/roomThemeCatalog';
import {
  closeVoiceRoom,
  formatBanRemaining,
  isRoomMemberCurrentlyBanned,
  patchRoomSettings,
  staffUnbanRoomMember,
  staffUpdateRoomMember,
  uploadRoomSettingImage,
} from '../lib/firestoreService';
import type {
  PublicProfile,
  RoomChatPolicy,
  RoomListBorder,
  RoomMember,
  RoomMicPolicy,
  RoomMicSkin,
  RoomSeat,
  RoomSuperWinnerPolicy,
  RoomThemePreset,
  VoiceRoom,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';

interface RoomOwnerControlModalProps {
  open: boolean;
  onClose: () => void;
  room: VoiceRoom;
  profile: PublicProfile;
  seats: RoomSeat[];
  members: RoomMember[];
  isHost: boolean;
  isGlobalAdmin: boolean;
  onShowToast: (msg: string) => void;
  onRoomClosed: () => void;
}

type ActiveSubView =
  | null
  | 'room_name'
  | 'announcement'
  | 'super_winner'
  | 'room_chat'
  | 'take_mic'
  | 'room_type'
  | 'room_password'
  | 'super_mic_lock'
  | 'room_theme'
  | 'administrators'
  | 'blocked_list'
  | 'kick_history';

type ThemeTab = 'rooms' | 'mic_skin' | 'list_border';

const ROOM_TYPE_CHOICES = [
  { seats: 9, label: '9 people', gridCols: 4, guestCount: 8 },
  { seats: 13, label: '13 people', gridCols: 4, guestCount: 12 },
  { seats: 21, label: '21 people', gridCols: 5, guestCount: 20 },
] as const;

function formatSuperWinnerLabel(policy?: RoomSuperWinnerPolicy): string {
  if (policy === 'all_admins') return 'All admins';
  if (policy === 'selected_admins') return 'Selected admins';
  return 'Owner only';
}

function formatChatPolicyLabel(policy?: RoomChatPolicy): string {
  return policy === 'owner_admin' ? 'Only Owner/Admin' : 'Anyone';
}

function formatMicPolicyLabel(policy?: RoomMicPolicy): string {
  return policy === 'invite_only' ? 'Invite-only' : 'Anyone';
}

function formatKickTimestamp(ms?: number): string {
  if (!ms) return 'Recent';
  try {
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recent';
  }
}

export function RoomOwnerControlModal({
  open,
  onClose,
  room,
  profile,
  seats,
  members,
  isHost,
  isGlobalAdmin,
  onShowToast,
  onRoomClosed,
}: RoomOwnerControlModalProps) {
  const [subView, setSubView] = useState<ActiveSubView>(null);
  const [themeTab, setThemeTab] = useState<ThemeTab>('rooms');
  const [allRoomMembers, setAllRoomMembers] = useState<RoomMember[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Editors
  const [draftName, setDraftName] = useState(room.title);
  const [draftAnnouncement, setDraftAnnouncement] = useState(room.announcement);
  const [previewSeatCount, setPreviewSeatCount] = useState<number>(room.maxSeats || 13);
  const [pinDigits, setPinDigits] = useState<string[]>(['', '', '', '']);
  const [adminSearch, setAdminSearch] = useState('');

  const profileInputRef = useRef<HTMLInputElement | null>(null);
  const themeInputRef = useRef<HTMLInputElement | null>(null);
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const canManageAdmins = isHost || isGlobalAdmin;
  const canUnlockSuperMic = (profile.level ?? 1) >= 50 || isGlobalAdmin;

  useEffect(() => {
    if (!open) return;
    setSubView(null);
    setDraftName(room.title);
    setDraftAnnouncement(room.announcement);
    setPreviewSeatCount(
      room.maxSeats === 9 || room.maxSeats === 13 || room.maxSeats === 21
        ? room.maxSeats
        : 13
    );
    setPinDigits(['', '', '', '']);
    setAdminSearch('');
  }, [open, room.id]);

  // Live subscription to ALL room member records (for Administrators, Blocked List, Kick History)
  useEffect(() => {
    if (!open) return;
    const q = query(collection(db, 'rooms', room.id, 'members'), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAllRoomMembers(snap.docs.map((d) => d.data() as RoomMember));
      },
      () => setAllRoomMembers([])
    );
    return unsub;
  }, [open, room.id]);

  // Merge active members & full members snapshot so lists are always fresh
  const mergedMembers = useMemo(() => {
    const byUid = new Map<string, RoomMember>();
    allRoomMembers.forEach((m) => byUid.set(m.uid, m));
    members.forEach((m) => {
      if (!byUid.has(m.uid)) byUid.set(m.uid, m);
    });
    return Array.from(byUid.values());
  }, [allRoomMembers, members]);

  const roomAdmins = useMemo(
    () =>
      mergedMembers.filter(
        (m) =>
          m.uid !== room.hostId &&
          !isRoomMemberCurrentlyBanned(m) &&
          (m.role === 'admin' || m.role === 'co_host')
      ),
    [mergedMembers, room.hostId]
  );

  const promotableMembers = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (m.uid === room.hostId) return false;
      if (m.role === 'admin' || m.role === 'co_host') return false;
      if (isRoomMemberCurrentlyBanned(m)) return false;
      if (!q) return true;
      return m.displayName.toLowerCase().includes(q) || m.uid.toLowerCase().includes(q);
    });
  }, [members, room.hostId, adminSearch]);

  const blockedMembers = useMemo(
    () =>
      mergedMembers
        .filter((m) => isRoomMemberCurrentlyBanned(m))
        .sort((a, b) => (b.lastKickedAtMs ?? 0) - (a.lastKickedAtMs ?? 0)),
    [mergedMembers]
  );

  const kickHistoryList = useMemo(
    () =>
      mergedMembers
        .filter((m) => Boolean(m.lastKickedAtMs || m.bannedByName || m.isBanned))
        .sort((a, b) => {
          const ta = a.lastKickedAtMs ?? a.updatedAt?.toMillis?.() ?? 0;
          const tb = b.lastKickedAtMs ?? b.updatedAt?.toMillis?.() ?? 0;
          return tb - ta;
        }),
    [mergedMembers]
  );

  if (!open) return null;

  const roomDpUrl = room.roomAvatar || room.hostAvatar || '';
  const themeBackdrop = resolveRoomThemeBackdrop(room);
  const currentThemePreset: RoomThemePreset =
    room.themePreset || (room.customThemeUrl ? 'custom' : room.backgroundKey || 'royal');
  const currentMicSkin: RoomMicSkin = room.micSkin || 'classic_gold';
  const currentListBorder: RoomListBorder = room.listBorder || 'default';

  const handleUploadProfilePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyKey('profile_dp');
    try {
      const url = await uploadRoomSettingImage(file, 512);
      await patchRoomSettings(room.id, { roomAvatar: url });
      onShowToast('Room profile photo updated!');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not upload room photo.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUploadCustomTheme = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyKey('custom_theme');
    try {
      const url = await uploadRoomSettingImage(file, 1080);
      await patchRoomSettings(room.id, {
        customThemeUrl: url,
        themePreset: 'custom',
      });
      onShowToast('Custom room theme uploaded and applied!');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not upload theme photo.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveRoomName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (trimmed.length < 2) {
      onShowToast('Room name must be at least 2 characters.');
      return;
    }
    setBusyKey('room_name');
    try {
      await patchRoomSettings(room.id, { title: trimmed });
      onShowToast('Room name updated!');
      setSubView(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not update room name.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('announcement');
    try {
      await patchRoomSettings(room.id, { announcement: draftAnnouncement.trim() });
      onShowToast('Room announcement updated!');
      setSubView(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not update announcement.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSelectSuperWinner = async (policy: RoomSuperWinnerPolicy) => {
    setBusyKey('super_winner');
    try {
      await patchRoomSettings(room.id, { superWinnerPolicy: policy });
      onShowToast(`Super Winner set to ${formatSuperWinnerLabel(policy)}.`);
      setSubView(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not save setting.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSelectChatPolicy = async (policy: RoomChatPolicy) => {
    setBusyKey('room_chat');
    try {
      await patchRoomSettings(room.id, { chatPolicy: policy });
      onShowToast(`Room chat set to ${formatChatPolicyLabel(policy)}.`);
      setSubView(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not save setting.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSelectMicPolicy = async (policy: RoomMicPolicy) => {
    setBusyKey('take_mic');
    try {
      await patchRoomSettings(room.id, { micPolicy: policy });
      onShowToast(`Take Mic set to ${formatMicPolicyLabel(policy)}.`);
      setSubView(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not save setting.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyRoomType = async () => {
    if (previewSeatCount === room.maxSeats) return;
    setBusyKey('room_type');
    try {
      await patchRoomSettings(room.id, {
        maxSeats: previewSeatCount,
        currentSeatCount: seats.length,
      });
      onShowToast(`Room layout changed to ${previewSeatCount} people!`);
      setSubView(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not change mic count.');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePinDigitChange = (index: number, rawVal: string) => {
    const digit = rawVal.replace(/\D/g, '').slice(-1);
    setPinDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < 3) {
      pinInputRefs.current[index + 1]?.focus();
    }
  };

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus();
    }
  };

  const handleLockWithPassword = async () => {
    const pin = pinDigits.join('');
    if (pin.length !== 4) {
      onShowToast('Please enter a 4-digit room password.');
      return;
    }
    setBusyKey('room_password');
    try {
      await patchRoomSettings(room.id, {
        isPrivate: true,
        newPassword: pin,
      });
      onShowToast('Room locked with 4-digit password!');
      setPinDigits(['', '', '', '']);
      setSubView(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not lock room.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnlockRoomPassword = async () => {
    setBusyKey('room_password');
    try {
      await patchRoomSettings(room.id, { isPrivate: false });
      onShowToast('Room password removed — room is now open!');
      setPinDigits(['', '', '', '']);
      setSubView(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not unlock room.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleSuperMic = async () => {
    if (!canUnlockSuperMic) {
      setSubView('super_mic_lock');
      return;
    }
    const next = !room.superMicEnabled;
    setBusyKey('super_mic');
    try {
      await patchRoomSettings(room.id, { superMicEnabled: next });
      onShowToast(next ? 'Super Mic enabled!' : 'Super Mic disabled.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not toggle Super Mic.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAdminRole = async (member: RoomMember, makeAdmin: boolean) => {
    if (!canManageAdmins) {
      onShowToast('Only the Room Owner can manage administrators.');
      return;
    }
    setBusyKey(`admin_${member.uid}`);
    try {
      await staffUpdateRoomMember(room.id, member.uid, {
        role: makeAdmin ? 'admin' : 'listener',
      });
      onShowToast(
        makeAdmin
          ? `${member.displayName} added as Room Admin!`
          : `Removed ${member.displayName} from Room Admins.`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not update admin.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnblockMember = async (member: RoomMember) => {
    setBusyKey(`unblock_${member.uid}`);
    try {
      await staffUnbanRoomMember(room.id, member.uid);
      onShowToast(`Unblocked ${member.displayName}.`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Could not unblock user.');
    } finally {
      setBusyKey(null);
    }
  };

  // ==================== FULL-SCREEN SUBVIEW: CHOOSE ROOM TYPE (9 / 13 / 21 PEOPLE) ====================
  if (subView === 'room_type') {
    const selectedSpec =
      ROOM_TYPE_CHOICES.find((c) => c.seats === previewSeatCount) || ROOM_TYPE_CHOICES[1];
    const isUsingSelected = room.maxSeats === selectedSpec.seats;

    return (
      <div className="fixed inset-0 z-[70] bg-white text-[#18181B] flex flex-col">
        {/* Top Bar */}
        <header className="px-3 py-3 border-b border-zinc-100 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => setSubView(null)}
            aria-label="Back to settings"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#18181B] hover:bg-zinc-100 transition"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h2 className="text-base font-bold text-[#18181B]">Choose room type</h2>
          <div className="w-10" />
        </header>

        {/* Live Room Stage Preview Phone Card */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col items-center justify-between gap-5">
          <div className="relative w-full max-w-[235px] aspect-[9/16] rounded-[24px] overflow-hidden shadow-[0_14px_40px_rgba(15,23,42,0.22)] border border-zinc-200 bg-[#0B0714] flex flex-col p-3 text-white">
            {themeBackdrop.imageUrl && (
              <div
                className="absolute inset-0 bg-cover bg-center opacity-55"
                style={{ backgroundImage: `url(${themeBackdrop.imageUrl})` }}
              />
            )}
            <div
              className="absolute inset-0"
              style={{ background: themeBackdrop.overlayGradient, opacity: 0.78 }}
            />

            <div className="relative z-10 flex flex-col h-full">
              <div className="flex items-center justify-between text-[8px] text-white/80 mb-2">
                <span className="font-mono font-bold">DOSTI</span>
                <span className="truncate max-w-[110px] font-semibold">{room.title}</span>
              </div>

              {/* Owner Mic */}
              <div className="flex flex-col items-center mb-2">
                <div className="w-8 h-8 rounded-full bg-white/15 border border-[#FDE047]/80 flex items-center justify-center">
                  <Crown className="w-3.5 h-3.5 text-[#FDE047]" />
                </div>
                <span className="text-[7px] font-bold text-[#FDE047] mt-0.5">Owner</span>
              </div>

              {/* Guest Mics Grid */}
              <div
                className={`grid gap-x-1.5 gap-y-2 my-auto ${
                  selectedSpec.gridCols === 5 ? 'grid-cols-5' : 'grid-cols-4'
                }`}
              >
                {Array.from({ length: selectedSpec.guestCount }, (_, i) => (
                  <div key={i} className="flex flex-col items-center">
                    <div
                      className={`${
                        selectedSpec.guestCount >= 20 ? 'w-6 h-6' : 'w-7 h-7'
                      } rounded-full bg-white/15 border border-white/30 flex items-center justify-center`}
                    >
                      <Mic className="w-2.5 h-2.5 text-white/85" />
                    </div>
                    <span className="text-[6px] text-white/75 mt-0.5">No.{i + 1}</span>
                  </div>
                ))}
              </div>

              {/* Preview Notice Box */}
              <div className="mt-2 rounded-lg bg-black/45 border border-white/10 p-1.5 text-[6.5px] text-[#FEF08A] leading-snug">
                Welcome to DOSTI! Tap any golden mic seat to chat live together.
              </div>
            </div>
          </div>

          {/* 3 Room Type Thumbnail Choices (9 / 13 / 21 people) */}
          <div className="w-full max-w-md space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {ROOM_TYPE_CHOICES.map((opt) => {
                const isSelected = previewSeatCount === opt.seats;
                return (
                  <button
                    key={opt.seats}
                    type="button"
                    onClick={() => setPreviewSeatCount(opt.seats)}
                    className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                  >
                    <div
                      className={`relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-[#140E26] p-2 flex flex-col justify-between border-2 transition ${
                        isSelected
                          ? 'border-[#FACC15] shadow-[0_6px_18px_rgba(250,204,21,0.35)]'
                          : 'border-zinc-200'
                      }`}
                    >
                      {themeBackdrop.imageUrl && (
                        <div
                          className="absolute inset-0 bg-cover bg-center opacity-45"
                          style={{ backgroundImage: `url(${themeBackdrop.imageUrl})` }}
                        />
                      )}
                      <div
                        className="absolute inset-0"
                        style={{ background: themeBackdrop.overlayGradient, opacity: 0.72 }}
                      />

                      <div className="relative z-10 flex flex-col items-center gap-1 my-auto">
                        <div className="w-3.5 h-3.5 rounded-full bg-[#FDE047]/80" />
                        <div
                          className={`grid gap-1 ${
                            opt.gridCols === 5 ? 'grid-cols-5' : 'grid-cols-4'
                          }`}
                        >
                          {Array.from({ length: opt.guestCount }, (_, i) => (
                            <span
                              key={i}
                              className="w-2.5 h-2.5 rounded-full bg-white/35 border border-white/50"
                            />
                          ))}
                        </div>
                      </div>

                      {isSelected && (
                        <span className="absolute bottom-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-[#FACC15] text-[#18181B] flex items-center justify-center shadow">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        isSelected ? 'text-[#18181B]' : 'text-zinc-500'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Yellow Pill CTA (Using / Use) */}
            <button
              type="button"
              disabled={isUsingSelected || busyKey === 'room_type'}
              onClick={() => void handleApplyRoomType()}
              className={`w-full min-h-[48px] rounded-full text-sm font-extrabold transition ${
                isUsingSelected
                  ? 'bg-[#FEF3A4] text-[#786B22] cursor-default'
                  : 'bg-[#FACC15] hover:bg-[#EAB308] text-[#18181B] shadow-[0_6px_20px_rgba(250,204,21,0.45)] active:scale-[0.98]'
              }`}
            >
              {busyKey === 'room_type'
                ? 'Applying...'
                : isUsingSelected
                  ? 'Using'
                  : 'Use'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MAIN FULL-SCREEN WHITE SETTINGS PAGE (EXACT VIDEO MATCH 0:11–1:24) ====================
  return (
    <div className="fixed inset-0 z-[65] bg-white text-[#18181B] flex flex-col">
      {/* Hidden Gallery Pickers */}
      <input
        ref={profileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleUploadProfilePhoto(e)}
      />
      <input
        ref={themeInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleUploadCustomTheme(e)}
      />

      {/* Top Navigation Header */}
      <header className="px-3 py-3 border-b border-zinc-100 flex items-center justify-between shrink-0 bg-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close room settings"
          className="w-10 h-10 rounded-full flex items-center justify-center text-[#18181B] hover:bg-zinc-100 transition"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h2 className="text-[17px] font-bold text-[#18181B] tracking-tight">Settings</h2>
        <div className="w-10" />
      </header>

      {/* Scrollable Clean White Settings List */}
      <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 bg-white">
        {/* 1. Profile (Room DP) */}
        <button
          type="button"
          disabled={busyKey === 'profile_dp'}
          onClick={() => profileInputRef.current?.click()}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">Profile</span>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200 flex items-center justify-center">
              {roomDpUrl ? (
                <img
                  src={roomDpUrl}
                  alt={room.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-5 h-5 text-zinc-400" />
              )}
              {busyKey === 'profile_dp' && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-[9px] font-bold text-white">
                  ...
                </div>
              )}
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 2. Room Name */}
        <button
          type="button"
          onClick={() => {
            setDraftName(room.title);
            setSubView('room_name');
          }}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B] shrink-0">Room Name</span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[14px] text-zinc-400 truncate max-w-[180px]">
              {room.title}
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </div>
        </button>

        {/* 3. Announcement */}
        <button
          type="button"
          onClick={() => {
            setDraftAnnouncement(room.announcement);
            setSubView('announcement');
          }}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B] shrink-0">Announcement</span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[14px] text-zinc-400 truncate max-w-[180px]">
              {room.announcement || 'Set room notice'}
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </div>
        </button>

        {/* 4. Who Can Start Super Winner */}
        <button
          type="button"
          onClick={() => setSubView('super_winner')}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">
            Who Can Start Super Winner
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[14px] text-zinc-400">
              {formatSuperWinnerLabel(room.superWinnerPolicy)}
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 5. Who Can Send Room Chat */}
        <button
          type="button"
          onClick={() => setSubView('room_chat')}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">
            Who Can Send Room Chat
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[14px] text-zinc-400">
              {formatChatPolicyLabel(room.chatPolicy)}
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 6. Who Can Take The Mic */}
        <button
          type="button"
          onClick={() => setSubView('take_mic')}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">Who Can Take The Mic</span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[14px] text-zinc-400">
              {formatMicPolicyLabel(room.micPolicy)}
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 7. Number of Mic */}
        <button
          type="button"
          onClick={() => {
            setPreviewSeatCount(
              room.maxSeats === 9 || room.maxSeats === 13 || room.maxSeats === 21
                ? room.maxSeats
                : 13
            );
            setSubView('room_type');
          }}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">Number of Mic</span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[14px] text-zinc-400">{room.maxSeats} people</span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 8. Room Password */}
        <button
          type="button"
          onClick={() => {
            setPinDigits(['', '', '', '']);
            setSubView('room_password');
          }}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">Room Password</span>
          <div className="flex items-center gap-2 shrink-0">
            {room.isPrivate && (
              <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-amber-600">
                <Lock className="w-3.5 h-3.5" />
                Locked
              </span>
            )}
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 9. Super Mic */}
        <div className="w-full px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-medium text-[#18181B]">Super Mic</span>
            {!canUnlockSuperMic && (
              <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full">
                Lv.50
              </span>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(room.superMicEnabled)}
            disabled={busyKey === 'super_mic'}
            onClick={() => void handleToggleSuperMic()}
            className={`relative w-12 h-7 rounded-full transition-colors ${
              room.superMicEnabled ? 'bg-[#FACC15]' : 'bg-zinc-200'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform ${
                room.superMicEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* 10. Room Theme */}
        <button
          type="button"
          onClick={() => {
            setThemeTab('rooms');
            setSubView('room_theme');
          }}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">Room Theme</span>
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#FACC15] shadow-sm"
              style={{ background: themeBackdrop.overlayGradient }}
            >
              {themeBackdrop.imageUrl && (
                <img
                  src={themeBackdrop.imageUrl}
                  alt="Room Theme"
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 11. Administrators */}
        <button
          type="button"
          onClick={() => setSubView('administrators')}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">Administrators</span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[14px] text-zinc-400">{roomAdmins.length}</span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 12. Blocked List */}
        <button
          type="button"
          onClick={() => setSubView('blocked_list')}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">Blocked List</span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[14px] text-zinc-400">{blockedMembers.length}</span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* 13. Kick History */}
        <button
          type="button"
          onClick={() => setSubView('kick_history')}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-zinc-50 active:bg-zinc-100 transition text-left"
        >
          <span className="text-[15px] font-medium text-[#18181B]">Kick History</span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[14px] text-zinc-400">
              {kickHistoryList.length > 0 ? kickHistoryList.length : ''}
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </div>
        </button>

        {/* Subtle Owner Close Room Action at bottom */}
        {canManageAdmins && (
          <div className="px-5 py-6 bg-zinc-50/70">
            <button
              type="button"
              onClick={async () => {
                await closeVoiceRoom(room.id);
                onClose();
                onRoomClosed();
              }}
              className="w-full min-h-[46px] rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-sm font-bold flex items-center justify-center gap-2 transition"
            >
              <Power className="w-4 h-4" />
              <span>Close Room</span>
            </button>
          </div>
        )}
      </div>

      {/* ==================== MODAL: ROOM NAME EDITOR ==================== */}
      {subView === 'room_name' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-center justify-center p-5"
          onClick={() => setSubView(null)}
        >
          <form
            onSubmit={handleSaveRoomName}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-center text-[#18181B]">Room Name</h3>
            <input
              type="text"
              required
              minLength={2}
              maxLength={60}
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Enter room name..."
              className="w-full min-h-[46px] px-4 rounded-2xl bg-zinc-100 border border-zinc-200 text-sm text-[#18181B] focus:outline-none focus:border-[#FACC15]"
            />
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSubView(null)}
                className="min-h-[44px] rounded-full bg-zinc-100 text-zinc-600 text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === 'room_name'}
                className="min-h-[44px] rounded-full bg-[#FACC15] text-[#18181B] text-sm font-bold"
              >
                {busyKey === 'room_name' ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: ANNOUNCEMENT EDITOR ==================== */}
      {subView === 'announcement' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-center justify-center p-5"
          onClick={() => setSubView(null)}
        >
          <form
            onSubmit={handleSaveAnnouncement}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-center text-[#18181B]">Announcement</h3>
            <textarea
              rows={4}
              maxLength={300}
              autoFocus
              value={draftAnnouncement}
              onChange={(e) => setDraftAnnouncement(e.target.value)}
              placeholder="Write your room rules or welcome announcement..."
              className="w-full p-3.5 rounded-2xl bg-zinc-100 border border-zinc-200 text-sm text-[#18181B] resize-none focus:outline-none focus:border-[#FACC15]"
            />
            <p className="text-[11px] text-zinc-400 text-right -mt-2">
              {draftAnnouncement.length}/300
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSubView(null)}
                className="min-h-[44px] rounded-full bg-zinc-100 text-zinc-600 text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === 'announcement'}
                className="min-h-[44px] rounded-full bg-[#FACC15] text-[#18181B] text-sm font-bold"
              >
                {busyKey === 'announcement' ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== SHEET: WHO CAN START SUPER WINNER (0:25–0:26) ==================== */}
      {subView === 'super_winner' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-end justify-center"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[26px] bg-white px-5 pt-5 pb-7 space-y-3 shadow-2xl"
          >
            <h3 className="text-base font-bold text-center text-[#18181B] pb-1">
              Who Can Start Super Winner
            </h3>
            {(
              [
                {
                  id: 'owner',
                  title: 'Owner only',
                  desc: 'Only the room owner can start Super Winner.',
                },
                {
                  id: 'all_admins',
                  title: 'All admins',
                  desc: 'Room owner and all room admins can start Super Winner.',
                },
                {
                  id: 'selected_admins',
                  title: 'Selected admins',
                  desc: 'Room owner and selected admins can start Super Winner.',
                },
              ] as const
            ).map((opt) => {
              const selected = (room.superWinnerPolicy || 'owner') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={busyKey === 'super_winner'}
                  onClick={() => void handleSelectSuperWinner(opt.id)}
                  className={`w-full p-4 rounded-2xl border flex items-center justify-between gap-3 text-left transition ${
                    selected
                      ? 'bg-[#FFFBE6] border-[#FACC15]'
                      : 'bg-zinc-50/70 border-zinc-200/70 hover:bg-zinc-100/70'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-[#18181B]">{opt.title}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">{opt.desc}</p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2 ${
                      selected
                        ? 'bg-[#FACC15] border-[#FACC15] text-[#18181B]'
                        : 'border-zinc-300 bg-white'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== SHEET: WHO CAN SEND ROOM CHAT (0:32–0:35) ==================== */}
      {subView === 'room_chat' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-end justify-center"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[26px] bg-white px-5 pt-5 pb-7 space-y-3 shadow-2xl"
          >
            <h3 className="text-base font-bold text-center text-[#18181B] pb-1">
              Who Can Send Room Chat
            </h3>
            {(
              [
                { id: 'anyone', title: 'Anyone' },
                { id: 'owner_admin', title: 'Only Owner/Admin' },
              ] as const
            ).map((opt) => {
              const selected = (room.chatPolicy || 'anyone') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={busyKey === 'room_chat'}
                  onClick={() => void handleSelectChatPolicy(opt.id)}
                  className={`w-full px-4 py-4 rounded-2xl border flex items-center justify-between gap-3 text-left transition ${
                    selected
                      ? 'bg-[#FFFBE6] border-[#FACC15]'
                      : 'bg-zinc-50/70 border-zinc-200/70 hover:bg-zinc-100/70'
                  }`}
                >
                  <span className="text-sm font-bold text-[#18181B]">{opt.title}</span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2 ${
                      selected
                        ? 'bg-[#FACC15] border-[#FACC15] text-[#18181B]'
                        : 'border-zinc-300 bg-white'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== SHEET: WHO CAN TAKE THE MIC (0:40–0:42) ==================== */}
      {subView === 'take_mic' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-end justify-center"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[26px] bg-white px-5 pt-5 pb-7 space-y-3 shadow-2xl"
          >
            <h3 className="text-base font-bold text-center text-[#18181B] pb-1">
              Who Can Take The Mic
            </h3>
            {(
              [
                {
                  id: 'anyone',
                  title: 'Anyone',
                  desc: 'Anyone can take the mic',
                },
                {
                  id: 'invite_only',
                  title: 'Invite-only',
                  desc: 'Only the users you invite or the users whose requests you approve can take the mic.',
                },
              ] as const
            ).map((opt) => {
              const selected = (room.micPolicy || 'anyone') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={busyKey === 'take_mic'}
                  onClick={() => void handleSelectMicPolicy(opt.id)}
                  className={`w-full p-4 rounded-2xl border flex items-center justify-between gap-3 text-left transition ${
                    selected
                      ? 'bg-[#FFFBE6] border-[#FACC15]'
                      : 'bg-zinc-50/70 border-zinc-200/70 hover:bg-zinc-100/70'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-[#18181B]">{opt.title}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">{opt.desc}</p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2 ${
                      selected
                        ? 'bg-[#FACC15] border-[#FACC15] text-[#18181B]'
                        : 'border-zinc-300 bg-white'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== MODAL: ROOM LOCK (4-DIGIT PIN, 0:55–0:57) ==================== */}
      {subView === 'room_password' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-center justify-center p-5"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-[24px] bg-white p-6 space-y-5 shadow-2xl"
          >
            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-[#18181B]">Room lock</h3>
              <p className="text-xs text-zinc-500">Please enter password</p>
            </div>

            {/* 4 Rounded Square PIN Boxes */}
            <div className="grid grid-cols-4 gap-3 px-1">
              {pinDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    pinInputRefs.current[idx] = el;
                  }}
                  type="tel"
                  inputMode="numeric"
                  maxLength={1}
                  autoFocus={idx === 0}
                  value={digit}
                  onChange={(e) => handlePinDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handlePinKeyDown(idx, e)}
                  className="aspect-square w-full rounded-xl bg-zinc-100 border-2 border-transparent focus:border-[#FACC15] focus:bg-white text-center font-mono text-xl font-black text-[#18181B] focus:outline-none transition"
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSubView(null)}
                className="min-h-[44px] rounded-full bg-zinc-100 text-zinc-600 text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyKey === 'room_password' || pinDigits.join('').length !== 4}
                onClick={() => void handleLockWithPassword()}
                className="min-h-[44px] rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#18181B] text-sm font-bold disabled:opacity-50"
              >
                {busyKey === 'room_password' ? '...' : 'Lock'}
              </button>
            </div>

            {room.isPrivate && (
              <button
                type="button"
                disabled={busyKey === 'room_password'}
                onClick={() => void handleUnlockRoomPassword()}
                className="w-full py-2 rounded-full bg-rose-50 text-rose-600 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Remove Room Password (Unlock)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL: UNLOCK SUPER MIC (1:00) ==================== */}
      {subView === 'super_mic_lock' && (
        <div
          className="fixed inset-0 z-[75] bg-black/55 flex flex-col items-center justify-center p-6"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[300px] flex flex-col items-center"
          >
            <div className="w-full rounded-[24px] bg-gradient-to-b from-[#B3883A] via-[#9E7531] to-[#8C6426] p-6 pt-8 text-center text-white shadow-2xl border border-[#FDE68A]/45 space-y-4">
              <div className="mx-auto w-14 h-14 rounded-full bg-[#FEF08A]/20 border border-[#FEF08A]/60 flex items-center justify-center">
                <Sparkles className="w-7 h-7 text-[#FEF08A]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-white">Unlock Super Mic</h3>
                <p className="text-xs text-[#FFF8E7]/90 leading-relaxed">
                  Reach level 50 to unlock the Super Mic.
                </p>
                <p className="text-[11px] font-mono text-[#FEF08A]">
                  Current Level: Lv.{profile.level ?? 1} / Lv.50
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onShowToast('Keep chatting & sending gifts to reach Level 50!');
                  setSubView(null);
                }}
                className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#FDE68A] via-[#FCD34D] to-[#F59E0B] text-[#5C3404] text-sm font-black shadow-md active:scale-95 transition"
              >
                Unlock
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSubView(null)}
              aria-label="Close"
              className="mt-5 w-10 h-10 rounded-full bg-black/55 border border-white/50 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== SHEET: ROOM THEME (ROOMS / MIC SKIN / LIST BORDER, 1:05–1:11) ==================== */}
      {subView === 'room_theme' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-end justify-center"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[82vh] rounded-t-[26px] bg-white flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Header & 3 Tabs */}
            <div className="px-5 pt-4 pb-2 border-b border-zinc-100 shrink-0 space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-8" />
                <h3 className="text-base font-bold text-[#18181B]">Room Theme</h3>
                <button
                  type="button"
                  onClick={() => setSubView(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 text-center">
                {(
                  [
                    { id: 'rooms', label: 'Rooms' },
                    { id: 'mic_skin', label: 'Mic Skin' },
                    { id: 'list_border', label: 'List Border' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeTab(t.id)}
                    className={`pb-2.5 text-sm font-bold relative transition ${
                      themeTab === t.id ? 'text-[#18181B]' : 'text-zinc-400'
                    }`}
                  >
                    {t.label}
                    {themeTab === t.id && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full bg-[#FACC15]" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4">
              {themeTab === 'rooms' && (
                <div className="grid grid-cols-2 gap-3.5">
                  {/* Card 1: Customized Gallery Upload (matching video 1:05–1:11!) */}
                  <div className="flex flex-col items-center text-center">
                    <button
                      type="button"
                      disabled={busyKey === 'custom_theme'}
                      onClick={() => themeInputRef.current?.click()}
                      className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-[#B5A992] border border-zinc-200 flex items-center justify-center shadow-sm group"
                    >
                      {room.customThemeUrl ? (
                        <>
                          <img
                            src={room.customThemeUrl}
                            alt="Custom Room Theme"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/25 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                            <Upload className="w-6 h-6 text-white" />
                          </div>
                        </>
                      ) : (
                        <Plus className="w-8 h-8 text-[#FEF08A]" />
                      )}
                      {currentThemePreset === 'custom' && room.customThemeUrl && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#FACC15] text-[#18181B] text-[9px] font-black shadow">
                          ACTIVE
                        </span>
                      )}
                    </button>
                    <p className="mt-2 text-xs font-bold text-[#18181B]">Customized</p>
                    <p className="text-[10px] font-semibold text-amber-600">SVIP Privilege</p>
                    <div className="mt-2 flex items-center gap-1.5 w-full">
                      <button
                        type="button"
                        disabled={busyKey === 'custom_theme'}
                        onClick={() => themeInputRef.current?.click()}
                        className="flex-1 min-h-[34px] rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#18181B] text-xs font-extrabold transition"
                      >
                        {busyKey === 'custom_theme' ? 'Uploading...' : 'Upload'}
                      </button>
                      {room.customThemeUrl && currentThemePreset !== 'custom' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await patchRoomSettings(room.id, { themePreset: 'custom' });
                            onShowToast('Custom room theme applied!');
                          }}
                          className="px-3 min-h-[34px] rounded-full bg-zinc-100 text-[#18181B] text-xs font-bold"
                        >
                          Use
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Built-in Theme Presets */}
                  {ROOM_THEME_PRESETS.map((preset) => {
                    const isUsing = currentThemePreset === preset.id;
                    return (
                      <div key={preset.id} className="flex flex-col items-center text-center">
                        <div
                          className={`relative w-full aspect-[3/4] rounded-2xl overflow-hidden border-2 shadow-sm ${
                            isUsing ? 'border-[#FACC15]' : 'border-zinc-100'
                          }`}
                          style={{ background: preset.cssGradient }}
                        >
                          {preset.imageUrl && (
                            <img
                              src={preset.imageUrl}
                              alt={preset.name}
                              className="w-full h-full object-cover opacity-70"
                            />
                          )}
                          <div
                            className="absolute inset-0"
                            style={{ background: preset.cssGradient, opacity: 0.45 }}
                          />
                          <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-0.5">
                            {Array.from({ length: preset.stars }, (_, i) => (
                              <Star
                                key={i}
                                className="w-3.5 h-3.5 text-[#FDE047] fill-[#FDE047] drop-shadow"
                              />
                            ))}
                          </div>
                        </div>
                        <p className="mt-2 text-xs font-bold text-[#18181B] truncate w-full">
                          {preset.name}
                        </p>
                        <p className="text-[10px] font-semibold text-zinc-400">
                          {preset.subtitle}
                        </p>
                        <button
                          type="button"
                          disabled={isUsing || busyKey === `theme_${preset.id}`}
                          onClick={async () => {
                            setBusyKey(`theme_${preset.id}`);
                            try {
                              await patchRoomSettings(room.id, {
                                themePreset: preset.id,
                                backgroundKey: preset.backgroundKey,
                              });
                              onShowToast(`Applied "${preset.name}" theme!`);
                            } catch (err) {
                              onShowToast(
                                err instanceof Error ? err.message : 'Could not apply theme.'
                              );
                            } finally {
                              setBusyKey(null);
                            }
                          }}
                          className={`mt-2 w-full min-h-[34px] rounded-full text-xs font-extrabold transition ${
                            isUsing
                              ? 'bg-[#FEF3A4] text-[#786B22]'
                              : 'bg-[#FACC15] hover:bg-[#EAB308] text-[#18181B]'
                          }`}
                        >
                          {isUsing ? 'Using' : 'Use'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {themeTab === 'mic_skin' && (
                <div className="grid grid-cols-2 gap-3.5">
                  {ROOM_MIC_SKINS.map((skin) => {
                    const isUsing = currentMicSkin === skin.id;
                    return (
                      <div
                        key={skin.id}
                        className={`p-4 rounded-2xl border-2 flex flex-col items-center text-center bg-zinc-50 ${
                          isUsing ? 'border-[#FACC15] bg-[#FFFBE6]' : 'border-zinc-100'
                        }`}
                      >
                        <div
                          className={`w-16 h-16 rounded-full p-[3px] bg-gradient-to-tr ${skin.previewGradient} shadow-md`}
                        >
                          <div className="w-full h-full rounded-full bg-[#160C28] flex items-center justify-center">
                            <Mic className="w-6 h-6 text-[#FEF08A]" />
                          </div>
                        </div>
                        <p className="mt-2.5 text-xs font-bold text-[#18181B]">{skin.name}</p>
                        <p className="text-[10px] text-zinc-500">{skin.subtitle}</p>
                        <button
                          type="button"
                          disabled={isUsing || busyKey === `skin_${skin.id}`}
                          onClick={async () => {
                            setBusyKey(`skin_${skin.id}`);
                            try {
                              await patchRoomSettings(room.id, { micSkin: skin.id });
                              onShowToast(`Applied "${skin.name}" mic skin!`);
                            } catch (err) {
                              onShowToast(
                                err instanceof Error ? err.message : 'Could not apply mic skin.'
                              );
                            } finally {
                              setBusyKey(null);
                            }
                          }}
                          className={`mt-3 w-full min-h-[34px] rounded-full text-xs font-extrabold ${
                            isUsing
                              ? 'bg-[#FEF3A4] text-[#786B22]'
                              : 'bg-[#FACC15] text-[#18181B]'
                          }`}
                        >
                          {isUsing ? 'Using' : 'Use'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {themeTab === 'list_border' && (
                <div className="grid grid-cols-2 gap-3.5">
                  {ROOM_LIST_BORDERS.map((border) => {
                    const isUsing = currentListBorder === border.id;
                    return (
                      <div
                        key={border.id}
                        className={`p-4 rounded-2xl border-2 flex flex-col items-center text-center bg-zinc-50 ${
                          isUsing ? 'border-[#FACC15] bg-[#FFFBE6]' : 'border-zinc-100'
                        }`}
                      >
                        <div
                          className={`w-full h-16 rounded-xl p-[2.5px] bg-gradient-to-r ${border.swatchGradient} shadow-sm`}
                        >
                          <div className="w-full h-full rounded-[9px] bg-[#160F24] flex items-center justify-center text-[11px] font-bold text-white">
                            {room.title.slice(0, 12)}
                          </div>
                        </div>
                        <p className="mt-2.5 text-xs font-bold text-[#18181B]">{border.name}</p>
                        <p className="text-[10px] text-zinc-500">{border.subtitle}</p>
                        <button
                          type="button"
                          disabled={isUsing || busyKey === `border_${border.id}`}
                          onClick={async () => {
                            setBusyKey(`border_${border.id}`);
                            try {
                              await patchRoomSettings(room.id, { listBorder: border.id });
                              onShowToast(`Applied "${border.name}" list border!`);
                            } catch (err) {
                              onShowToast(
                                err instanceof Error ? err.message : 'Could not apply border.'
                              );
                            } finally {
                              setBusyKey(null);
                            }
                          }}
                          className={`mt-3 w-full min-h-[34px] rounded-full text-xs font-extrabold ${
                            isUsing
                              ? 'bg-[#FEF3A4] text-[#786B22]'
                              : 'bg-[#FACC15] text-[#18181B]'
                          }`}
                        >
                          {isUsing ? 'Using' : 'Use'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SHEET: ADMIN LIST (1:14–1:16) ==================== */}
      {subView === 'administrators' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-end justify-center"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[80vh] rounded-t-[26px] bg-white flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 pt-4 pb-3 border-b border-zinc-100 flex items-center justify-between shrink-0">
              <div className="w-8" />
              <h3 className="text-base font-bold text-[#18181B]">Admin</h3>
              <button
                type="button"
                onClick={() => setSubView(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              {/* Current Room Admins with Red Minus Button (exact video 1:14–1:16!) */}
              {roomAdmins.length === 0 ? (
                <div className="py-6 text-center space-y-1">
                  <ShieldCheck className="w-8 h-8 text-zinc-300 mx-auto" />
                  <p className="text-sm font-bold text-zinc-600">No administrators yet</p>
                  <p className="text-xs text-zinc-400">
                    Add room members below to make them Room Admins.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {roomAdmins.map((admin) => (
                    <div
                      key={admin.uid}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          name={admin.displayName}
                          avatarUrl={admin.avatarUrl}
                          vipTier={admin.vipTier}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-[#18181B] truncate">
                              {admin.displayName}
                            </span>
                            {admin.vipTier > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white text-[9px] font-black shrink-0">
                                SVIP{admin.vipTier}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-400 truncate">Room Administrator</p>
                        </div>
                      </div>
                      {canManageAdmins && (
                        <button
                          type="button"
                          disabled={busyKey === `admin_${admin.uid}`}
                          onClick={() => void handleToggleAdminRole(admin, false)}
                          aria-label={`Remove ${admin.displayName} as admin`}
                          className="w-7 h-7 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm active:scale-90 transition"
                        >
                          <Minus className="w-4 h-4 stroke-[3]" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add Admin from Online Room Members (Owner only) */}
              {canManageAdmins && (
                <div className="pt-3 border-t border-zinc-100 space-y-2.5">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-zinc-400">
                    Add Room Admin
                  </p>
                  <div className="relative">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={adminSearch}
                      onChange={(e) => setAdminSearch(e.target.value)}
                      placeholder="Search online members..."
                      className="w-full min-h-[40px] pl-10 pr-3 rounded-full bg-zinc-100 text-xs text-[#18181B] placeholder:text-zinc-400 focus:outline-none"
                    />
                  </div>

                  {promotableMembers.length === 0 ? (
                    <p className="text-xs text-zinc-400 text-center py-3">
                      No eligible room members online right now.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {promotableMembers.map((m) => (
                        <div
                          key={m.uid}
                          className="p-2.5 rounded-2xl bg-zinc-50 flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              name={m.displayName}
                              avatarUrl={m.avatarUrl}
                              vipTier={m.vipTier}
                              size="sm"
                            />
                            <span className="text-sm font-bold text-[#18181B] truncate">
                              {m.displayName}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={busyKey === `admin_${m.uid}`}
                            onClick={() => void handleToggleAdminRole(m, true)}
                            className="px-3.5 py-1.5 rounded-full bg-[#FACC15] text-[#18181B] text-xs font-extrabold shrink-0 active:scale-95 transition"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SHEET: BLOCKED LIST (1:19–1:23) ==================== */}
      {subView === 'blocked_list' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-end justify-center"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[80vh] rounded-t-[26px] bg-white flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 pt-4 pb-3 border-b border-zinc-100 flex items-center justify-between shrink-0">
              <div className="w-8" />
              <h3 className="text-base font-bold text-[#18181B]">
                Blocked List ({blockedMembers.length})
              </h3>
              <button
                type="button"
                onClick={() => setSubView(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              {blockedMembers.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <Ban className="w-8 h-8 text-zinc-300 mx-auto" />
                  <p className="text-sm font-bold text-zinc-600">No blocked users</p>
                  <p className="text-xs text-zinc-400">
                    Kicked or banned users from this room appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {blockedMembers.map((m) => (
                    <div
                      key={m.uid}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          name={m.displayName}
                          avatarUrl={m.avatarUrl}
                          vipTier={m.vipTier}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#18181B] truncate">
                            {m.displayName}
                          </p>
                          <p className="text-[11px] text-rose-500 font-semibold flex items-center gap-1">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{formatBanRemaining(m.bannedUntilMs)}</span>
                            {m.bannedByName ? ` · by ${m.bannedByName}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyKey === `unblock_${m.uid}`}
                        onClick={() => void handleUnblockMember(m)}
                        className="px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-emerald-50 text-emerald-700 text-xs font-extrabold flex items-center gap-1 shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Unblock</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SHEET: KICK HISTORY (1:20–1:24) ==================== */}
      {subView === 'kick_history' && (
        <div
          className="fixed inset-0 z-[75] bg-black/50 flex items-end justify-center"
          onClick={() => setSubView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[80vh] rounded-t-[26px] bg-white flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 pt-4 pb-3 border-b border-zinc-100 flex items-center justify-between shrink-0">
              <div className="w-8" />
              <h3 className="text-base font-bold text-[#18181B]">Kick History</h3>
              <button
                type="button"
                onClick={() => setSubView(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              {kickHistoryList.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <History className="w-8 h-8 text-zinc-300 mx-auto" />
                  <p className="text-sm font-bold text-zinc-600">No kick history yet</p>
                  <p className="text-xs text-zinc-400">
                    All room kicks (24h, 7d, Permanent) are logged here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {kickHistoryList.map((m) => {
                    const stillBlocked = isRoomMemberCurrentlyBanned(m);
                    return (
                      <div
                        key={m.uid}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar
                            name={m.displayName}
                            avatarUrl={m.avatarUrl}
                            vipTier={m.vipTier}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#18181B] truncate">
                              {m.displayName}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {m.banReason || 'Kicked from room'}
                              {m.bannedByName ? ` · by ${m.bannedByName}` : ''}
                            </p>
                            <p className="text-[10px] text-zinc-400">
                              {formatKickTimestamp(
                                m.lastKickedAtMs ?? m.updatedAt?.toMillis?.()
                              )}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                            stillBlocked
                              ? 'bg-rose-100 text-rose-600'
                              : 'bg-zinc-100 text-zinc-500'
                          }`}
                        >
                          {stillBlocked ? 'Blocked' : 'Ended'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
