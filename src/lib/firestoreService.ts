import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  computeLevelFromXp,
  deterministicPairId,
  formatDisplayId,
  generateRoomNumber,
  generateSafeDocId,
  generateYariId,
  getLevelRewardCoins,
  getTotalExpForLevel,
  hashRoomPassword,
} from './crypto';
import {
  DEFAULT_PRIVATE_ROLE_TAGS,
  getItemPriceForDuration,
  getStoreEntryById,
  getStoreFrameById,
  getStoreThemeById,
  sanitizeAvatarCrop,
  sanitizeFrameCustom,
  sanitizeMedalCustom,
  setLivePrivateRoleTags,
  STORE_ENTRIES,
  STORE_FRAMES,
  STORE_THEMES,
  SVIP_ENTRIES,
  SVIP_FRAMES,
  type StoreDurationDays,
} from './storeCatalog';
import { computeCpLevel, getCpRingById } from './cpCatalog';
import {
  DEFAULT_SVIP_SETTINGS,
  getLiveSvipSettings,
  getTierThresholdFromSettings,
  setLiveSvipSettings,
  type CoinRatePackage,
} from './assets';
import type {
  AvatarCropConfig,
  AvatarFrameKey,
  CoinRateSettings,
  CoinSeller,
  CpBond,
  CpBondType,
  DailyRewardClaim,
  EntryArtType,
  EntryEffectKey,
  FamilyApplication,
  FamilyGroup,
  FamilyJoinMode,
  FamilyMember,
  FrameCustomConfig,
  GenderOption,
  GiftAnimationStyle,
  GiftCatalogItem,
  GiftIconKey,
  GlobalRole,
  LuckyBagDrop,
  MedalCustomConfig,
  ModerationReport,
  PaymentGatewaySettings,
  PaymentOrder,
  PaymentOrderChannel,
  PromoBanner,
  PromoBannerAction,
  PromoBannerCategory,
  PromoBannerPlacement,
  PromoBannerTheme,
  PublicProfile,
  ReferralRecord,
  RocketClaim,
  RocketContributor,
  RocketEvent,
  RocketSettings,
  RoomBackgroundKey,
  RoomCategory,
  RoomChatPolicy,
  RoomKickDuration,
  RoomListBorder,
  RoomMember,
  RoomMicPolicy,
  RoomMicSkin,
  RoomRole,
  RoomSeat,
  RoomSuperWinnerPolicy,
  PrivateRoleTagConfig,
  RoomThemePreset,
  RoomStatus,
  SiteCustomization,
  StoreInventoryItem,
  StoreItemCategory,
  StoreRarity,
  SvipSettings,
  UserPrivate,
  VoiceRoom,
} from '../types/yari';

const clampStr = (val: string | undefined | null, max: number): string =>
  (val ?? '').trim().slice(0, max);

// ==================== PROFILES & PRESENCE ====================

export async function createUserProfile(params: {
  uid: string;
  email: string;
  phoneNumber: string;
  displayName: string;
  bio: string;
  gender: GenderOption;
  country: string;
  avatarUrl: string;
  isBootstrappedAdmin: boolean;
}): Promise<void> {
  const safeName = clampStr(params.displayName, 40);
  if (safeName.length < 2) {
    throw new Error('Display name must be at least 2 characters.');
  }
  const yariId = generateYariId(params.uid);
  const now = serverTimestamp();

  const publicData = {
    uid: params.uid,
    yariId,
    displayName: safeName,
    bio: clampStr(params.bio, 160),
    avatarUrl: clampStr(params.avatarUrl, 500),
    gender: params.gender,
    country: clampStr(params.country || 'Global', 40),
    level: 1,
    xp: 0,
    vipTier: 0,
    vipExpiresAtMs: 0,
    coinsSentTotal: 0,
    coinsReceivedTotal: 0,
    isOnline: true,
    lastSeenAt: now,
    currentRoomId: '',
    isBanned: false,
    globalRole: params.isBootstrappedAdmin ? 'admin' : 'user',
    lastTxId: '',
    createdAt: now,
    updatedAt: now,
  };

  const privateData = {
    uid: params.uid,
    email: clampStr(params.email, 120),
    phoneNumber: clampStr(params.phoneNumber, 30),
    coinBalance: 0,
    diamondBalance: 0,
    notificationsEnabled: true,
    lastTxId: '',
    createdAt: now,
    updatedAt: now,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'public_profiles', params.uid), publicData);
    batch.set(doc(db, 'user_private', params.uid), privateData);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `public_profiles/${params.uid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: {
    displayName?: string;
    bio?: string;
    avatarUrl?: string;
    avatarCrop?: AvatarCropConfig;
    coverPhotoUrl?: string;
    birthday?: string;
    galleryPhotos?: string[];
    gender?: GenderOption;
    country?: string;
  }
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) {
    const clean = clampStr(updates.displayName, 40);
    if (clean.length < 2) throw new Error('Display name must be at least 2 characters.');
    payload.displayName = clean;
  }
  if (updates.bio !== undefined) payload.bio = clampStr(updates.bio, 200);
  if (updates.avatarUrl !== undefined) payload.avatarUrl = clampStr(updates.avatarUrl, 500);
  if (updates.avatarCrop !== undefined) {
    payload.avatarCrop = sanitizeAvatarCrop(updates.avatarCrop);
  }
  if (updates.coverPhotoUrl !== undefined) {
    payload.coverPhotoUrl = clampStr(updates.coverPhotoUrl, 500);
  }
  if (updates.birthday !== undefined) {
    payload.birthday = clampStr(updates.birthday, 20);
  }
  if (updates.galleryPhotos !== undefined) {
    payload.galleryPhotos = updates.galleryPhotos
      .map((u) => clampStr(String(u || ''), 500))
      .filter((u) => u.length > 0)
      .slice(0, 6);
  }
  if (updates.gender !== undefined) payload.gender = updates.gender;
  if (updates.country !== undefined) payload.country = clampStr(updates.country, 40);

  try {
    await updateDoc(doc(db, 'public_profiles', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${uid}`);
  }
}

export async function updateOnlinePresence(
  uid: string,
  isOnline: boolean,
  currentRoomId = ''
): Promise<void> {
  try {
    await updateDoc(doc(db, 'public_profiles', uid), {
      isOnline,
      lastSeenAt: serverTimestamp(),
      currentRoomId: clampStr(currentRoomId, 128),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Presence update may silently fail on page unload or unauthenticated state
  }
}

export async function updateNotificationPreference(
  uid: string,
  notificationsEnabled: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'user_private', uid), {
      notificationsEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `user_private/${uid}`);
  }
}

// ==================== VOICE ROOMS & 20 MICROPHONE SEATS ====================

function roomSortScore(room: VoiceRoom): number {
  const isCanonical = room.id === `room_${room.hostId}` ? 1_000_000_000_000 : 0;
  const isActive = room.status === 'active' ? 100_000_000_000 : 0;
  const activeBonus = (room.activeCount || 0) * 100_000;
  const updatedMs = room.updatedAt?.toMillis?.() ?? room.createdAt?.toMillis?.() ?? 0;
  return isCanonical + isActive + activeBonus + (updatedMs % 100_000);
}

/**
 * Selects the single primary room for a host so each user only ever maps to one room.
 */
export function pickPrimaryRoomForHost(rooms: VoiceRoom[], hostUid: string): VoiceRoom | null {
  const owned = rooms.filter((r) => r.hostId === hostUid);
  if (owned.length === 0) return null;
  const canonical = owned.find((r) => r.id === `room_${hostUid}`);
  if (canonical) return canonical;
  return [...owned].sort((a, b) => {
    const aActive = a.status === 'active' ? 1 : 0;
    const bActive = b.status === 'active' ? 1 : 0;
    if (bActive !== aActive) return bActive - aActive;
    const aTime = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
    const bTime = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
    return bTime - aTime;
  })[0];
}

/**
 * Guarantees every host appears at most once in any live room listing,
 * even if legacy duplicate room documents exist from earlier sessions.
 */
export function deduplicateRoomsByHost(rooms: VoiceRoom[]): VoiceRoom[] {
  const byHost = new Map<string, VoiceRoom>();
  for (const room of rooms) {
    if (!room.hostId) continue;
    const existing = byHost.get(room.hostId);
    if (!existing) {
      byHost.set(room.hostId, room);
      continue;
    }
    const existingIsCanonical = existing.id === `room_${existing.hostId}`;
    const candidateIsCanonical = room.id === `room_${room.hostId}`;
    if (candidateIsCanonical && !existingIsCanonical) {
      byHost.set(room.hostId, room);
    } else if (!existingIsCanonical && roomSortScore(room) > roomSortScore(existing)) {
      byHost.set(room.hostId, room);
    }
  }
  return Array.from(byHost.values()).sort((a, b) => {
    const countDiff = (b.activeCount || 0) - (a.activeCount || 0);
    if (countDiff !== 0) return countDiff;
    const bTime = b.updatedAt?.toMillis?.() ?? 0;
    const aTime = a.updatedAt?.toMillis?.() ?? 0;
    return bTime - aTime;
  });
}

export async function createVoiceRoom(params: {
  host: PublicProfile;
  title: string;
  announcement: string;
  category: RoomCategory;
  backgroundKey: RoomBackgroundKey;
  isPrivate: boolean;
  password: string;
  maxSeats: number;
}): Promise<string> {
  const cleanTitle = clampStr(params.title, 60);
  if (cleanTitle.length < 2) {
    throw new Error('Room title must be at least 2 characters.');
  }
  const safeSeats = Math.max(2, Math.min(20, Math.floor(params.maxSeats)));
  const roomId = `room_${params.host.uid}`;

  // One-time room creation guard: check both deterministic room doc and any legacy room hosted by this user
  const deterministicSnap = await getDoc(doc(db, 'rooms', roomId));
  if (deterministicSnap.exists()) {
    const existingRoom = deterministicSnap.data() as VoiceRoom;
    if (existingRoom.status === 'suspended') {
      throw new Error('Your voice room has been suspended by an administrator. You cannot create another room.');
    }
    throw new Error('You have already created your voice room. Open "My Room" to enter or edit it.');
  }

  const legacyRoomsSnap = await getDocs(
    query(collection(db, 'rooms'), where('hostId', '==', params.host.uid), limit(1))
  );
  if (!legacyRoomsSnap.empty) {
    const existingRoom = legacyRoomsSnap.docs[0].data() as VoiceRoom;
    if (existingRoom.status === 'suspended') {
      throw new Error('Your voice room has been suspended by an administrator. You cannot create another room.');
    }
    throw new Error('You have already created your voice room. Open "My Room" to enter or edit it.');
  }

  const ownerDigits = formatDisplayId(params.host.yariId).replace(/[^0-9]/g, '').slice(0, 20);
  const roomNumber = ownerDigits || generateRoomNumber();
  const passwordHash = params.isPrivate ? await hashRoomPassword(params.password) : '';
  const now = serverTimestamp();

  const roomDoc = {
    id: roomId,
    roomNumber,
    title: cleanTitle,
    announcement: clampStr(params.announcement || 'Welcome to our DOSTI voice room. Please be respectful.', 300),
    category: params.category,
    backgroundKey: params.backgroundKey,
    isPrivate: params.isPrivate,
    passwordHash,
    maxSeats: safeSeats,
    hostId: params.host.uid,
    hostName: clampStr(params.host.displayName, 40),
    hostAvatar: clampStr(params.host.avatarUrl, 500),
    activeCount: 1,
    status: 'active' as RoomStatus,
    createdAt: now,
    updatedAt: now,
  };

  try {
    // Create parent room doc first so subcollection Master Gate exists() checks succeed
    await setDoc(doc(db, 'rooms', roomId), roomDoc);

    const batch = writeBatch(db);
    // Initialize host membership
    batch.set(doc(db, 'rooms', roomId, 'members', params.host.uid), {
      uid: params.host.uid,
      displayName: clampStr(params.host.displayName, 40),
      avatarUrl: clampStr(params.host.avatarUrl, 500),
      vipTier: params.host.vipTier,
      role: 'host' as RoomRole,
      isBanned: false,
      isMutedInChat: false,
      joinedAt: now,
      updatedAt: now,
    });

    // Initialize 2..20 microphone seats (Host takes Seat 0 muted by default until mic granted)
    for (let i = 0; i < safeSeats; i += 1) {
      const isHostSeat = i === 0;
      batch.set(doc(db, 'rooms', roomId, 'seats', String(i)), {
        seatIndex: i,
        occupantUid: isHostSeat ? params.host.uid : '',
        occupantName: isHostSeat ? clampStr(params.host.displayName, 40) : '',
        occupantAvatar: isHostSeat ? clampStr(params.host.avatarUrl, 500) : '',
        occupantVipTier: isHostSeat ? params.host.vipTier : 0,
        isMuted: isHostSeat,
        isMutedByMod: false,
        isLocked: false,
        invitedUid: '',
        updatedAt: now,
      });
    }

    const msgId = generateSafeDocId('msg');
    batch.set(doc(db, 'rooms', roomId, 'messages', msgId), {
      id: msgId,
      roomId,
      senderId: params.host.uid,
      senderName: clampStr(params.host.displayName, 40),
      senderVipTier: params.host.vipTier,
      type: 'system',
      text: `${params.host.displayName} opened the room (${safeSeats} microphone seats).`,
      giftId: '',
      giftName: '',
      giftCoins: 0,
      recipientName: '',
      createdAt: now,
    });

    await batch.commit();
    await updateOnlinePresence(params.host.uid, true, roomId);
    return roomId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}`);
  }
}

export function formatBanRemaining(bannedUntilMs?: number): string {
  if (!bannedUntilMs || bannedUntilMs <= 0) return 'Permanent';
  const diff = bannedUntilMs - Date.now();
  if (diff <= 0) return 'Expired';
  const totalMins = Math.ceil(diff / 60_000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

export function isRoomMemberCurrentlyBanned(member?: Partial<RoomMember> | null): boolean {
  if (!member || !member.isBanned) return false;
  if (!member.bannedUntilMs || member.bannedUntilMs <= 0) return true;
  return member.bannedUntilMs > Date.now();
}

export async function verifyAndJoinRoom(
  room: VoiceRoom,
  profile: PublicProfile,
  passwordInput?: string
): Promise<void> {
  if (room.status !== 'active') {
    throw new Error('This voice room is no longer active.');
  }
  if (room.isPrivate && room.hostId !== profile.uid && room.passwordHash) {
    const providedHash = await hashRoomPassword(passwordInput || '');
    if (providedHash !== room.passwordHash) {
      throw new Error('Incorrect room password.');
    }
  }

  const memberRef = doc(db, 'rooms', room.id, 'members', profile.uid);
  try {
    const existingSnap = await getDoc(memberRef);
    if (existingSnap.exists()) {
      const memberData = existingSnap.data() as RoomMember;
      if (memberData.isBanned) {
        const isTimedExpired =
          typeof memberData.bannedUntilMs === 'number' &&
          memberData.bannedUntilMs > 0 &&
          Date.now() >= memberData.bannedUntilMs;

        if (isTimedExpired) {
          await updateDoc(memberRef, {
            displayName: clampStr(profile.displayName, 40),
            avatarUrl: clampStr(profile.avatarUrl, 500),
            vipTier: profile.vipTier,
            isBanned: false,
            bannedUntilMs: 0,
            banReason: '',
            role: 'listener',
            updatedAt: serverTimestamp(),
          });
        } else if (memberData.bannedUntilMs && memberData.bannedUntilMs > 0) {
          throw new Error(
            `You are kicked out of this room (${formatBanRemaining(memberData.bannedUntilMs)}).`
          );
        } else {
          throw new Error('You are permanently banned from this room.');
        }
      } else {
        await updateDoc(memberRef, {
          displayName: clampStr(profile.displayName, 40),
          avatarUrl: clampStr(profile.avatarUrl, 500),
          vipTier: profile.vipTier,
          updatedAt: serverTimestamp(),
        });
        if ((room.activeCount || 0) <= 0) {
          await updateDoc(doc(db, 'rooms', room.id), {
            activeCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } else {
      const now = serverTimestamp();
      const role: RoomRole = room.hostId === profile.uid ? 'host' : 'listener';
      await setDoc(memberRef, {
        uid: profile.uid,
        displayName: clampStr(profile.displayName, 40),
        avatarUrl: clampStr(profile.avatarUrl, 500),
        vipTier: profile.vipTier,
        role,
        isBanned: false,
        isMutedInChat: false,
        bannedUntilMs: 0,
        banReason: '',
        bannedByName: '',
        joinedAt: now,
        updatedAt: now,
      });
      await updateDoc(doc(db, 'rooms', room.id), {
        activeCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await updateOnlinePresence(profile.uid, true, room.id);
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('banned') ||
        err.message.includes('kicked') ||
        err.message.includes('password'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `rooms/${room.id}/members/${profile.uid}`);
  }
}

export async function leaveVoiceRoom(
  roomId: string,
  uid: string,
  currentSeatIndex: number | null,
  isHost: boolean,
  markOffline = false
): Promise<void> {
  try {
    if (currentSeatIndex !== null) {
      await leaveRoomSeat(roomId, currentSeatIndex);
    } else {
      // Automatically find and vacate any mic seat currently occupied by this user
      try {
        const seatsSnap = await getDocs(
          query(collection(db, 'rooms', roomId, 'seats'), where('seatIndex', '>=', 0), limit(20))
        );
        const myOccupied = seatsSnap.docs
          .map((d) => d.data() as RoomSeat)
          .filter((s) => s.occupantUid === uid);
        for (const s of myOccupied) {
          await leaveRoomSeat(roomId, s.seatIndex);
        }
      } catch {
        // Best-effort seat lookup
      }
    }

    if (!isHost) {
      const memberRef = doc(db, 'rooms', roomId, 'members', uid);
      const snap = await getDoc(memberRef);
      if (snap.exists() && !snap.data().isBanned) {
        await deleteDoc(memberRef);
      }
    }

    try {
      const roomSnap = await getDoc(doc(db, 'rooms', roomId));
      if (roomSnap.exists() && roomSnap.data().activeCount > 0) {
        await updateDoc(doc(db, 'rooms', roomId), {
          activeCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Best-effort activeCount sync
    }

    await updateOnlinePresence(uid, !markOffline, '');
  } catch {
    // Best-effort cleanup on room exit
  }
}

export async function updateRoomSettings(
  roomId: string,
  updates: {
    title: string;
    announcement: string;
    category: RoomCategory;
    backgroundKey: RoomBackgroundKey;
    isPrivate: boolean;
    newPassword?: string;
    existingPasswordHash: string;
    maxSeats: number;
    currentSeatCount: number;
  }
): Promise<void> {
  const safeSeats = Math.max(2, Math.min(21, Math.floor(updates.maxSeats)));
  let passwordHash = updates.isPrivate ? updates.existingPasswordHash : '';
  if (updates.isPrivate && updates.newPassword && updates.newPassword.trim()) {
    passwordHash = await hashRoomPassword(updates.newPassword);
  }
  const now = serverTimestamp();

  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      title: clampStr(updates.title, 60),
      announcement: clampStr(updates.announcement, 300),
      category: updates.category,
      backgroundKey: updates.backgroundKey,
      isPrivate: updates.isPrivate,
      passwordHash,
      maxSeats: safeSeats,
      updatedAt: now,
    });

    await syncRoomSeatsCount(roomId, safeSeats, updates.currentSeatCount);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
    throw err;
  }
}

export async function syncRoomSeatsCount(
  roomId: string,
  targetSeatCount: number,
  currentSeatCount: number
): Promise<void> {
  const safeSeats = Math.max(2, Math.min(21, Math.floor(targetSeatCount)));
  const now = serverTimestamp();
  if (safeSeats > currentSeatCount) {
    const batch = writeBatch(db);
    for (let i = currentSeatCount; i < safeSeats; i += 1) {
      batch.set(doc(db, 'rooms', roomId, 'seats', String(i)), {
        seatIndex: i,
        occupantUid: '',
        occupantName: '',
        occupantAvatar: '',
        occupantVipTier: 0,
        isMuted: false,
        isMutedByMod: false,
        isLocked: false,
        invitedUid: '',
        updatedAt: now,
      });
    }
    await batch.commit();
  } else if (safeSeats < currentSeatCount) {
    const batch = writeBatch(db);
    for (let i = safeSeats; i < currentSeatCount; i += 1) {
      batch.delete(doc(db, 'rooms', roomId, 'seats', String(i)));
    }
    await batch.commit();
  }
}

export async function patchRoomSettings(
  roomId: string,
  patch: Partial<{
    title: string;
    announcement: string;
    category: RoomCategory;
    backgroundKey: RoomBackgroundKey;
    roomAvatar: string;
    customThemeUrl: string;
    themePreset: RoomThemePreset;
    micSkin: RoomMicSkin;
    listBorder: RoomListBorder;
    superWinnerPolicy: RoomSuperWinnerPolicy;
    chatPolicy: RoomChatPolicy;
    micPolicy: RoomMicPolicy;
    superMicEnabled: boolean;
    isPrivate: boolean;
    newPassword: string;
    maxSeats: number;
    currentSeatCount: number;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (typeof patch.title === 'string') {
    const t = clampStr(patch.title.trim(), 60);
    if (t.length < 2) throw new Error('Room name must be at least 2 characters.');
    payload.title = t;
  }
  if (typeof patch.announcement === 'string') {
    payload.announcement = clampStr(patch.announcement.trim(), 300);
  }
  if (patch.category) payload.category = patch.category;
  if (patch.backgroundKey) payload.backgroundKey = patch.backgroundKey;
  if (typeof patch.roomAvatar === 'string') {
    payload.roomAvatar = clampStr(patch.roomAvatar.trim(), 500);
  }
  if (typeof patch.customThemeUrl === 'string') {
    payload.customThemeUrl = clampStr(patch.customThemeUrl.trim(), 500);
  }
  if (patch.themePreset) payload.themePreset = patch.themePreset;
  if (patch.micSkin) payload.micSkin = patch.micSkin;
  if (patch.listBorder) payload.listBorder = patch.listBorder;
  if (patch.superWinnerPolicy) payload.superWinnerPolicy = patch.superWinnerPolicy;
  if (patch.chatPolicy) payload.chatPolicy = patch.chatPolicy;
  if (patch.micPolicy) payload.micPolicy = patch.micPolicy;
  if (typeof patch.superMicEnabled === 'boolean') {
    payload.superMicEnabled = patch.superMicEnabled;
  }
  if (typeof patch.isPrivate === 'boolean') {
    payload.isPrivate = patch.isPrivate;
    if (!patch.isPrivate) {
      payload.passwordHash = '';
    } else if (patch.newPassword && patch.newPassword.trim()) {
      payload.passwordHash = await hashRoomPassword(patch.newPassword.trim());
    }
  }
  let safeSeats: number | null = null;
  if (typeof patch.maxSeats === 'number') {
    safeSeats = Math.max(2, Math.min(21, Math.floor(patch.maxSeats)));
    payload.maxSeats = safeSeats;
  }

  try {
    await updateDoc(doc(db, 'rooms', roomId), payload);
    if (safeSeats !== null && typeof patch.currentSeatCount === 'number') {
      await syncRoomSeatsCount(roomId, safeSeats, patch.currentSeatCount);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
    throw err;
  }
}

export async function uploadRoomSettingImage(
  file: File,
  maxDim = 960
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  const token = await user.getIdToken();

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing not supported.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });

  const resp = await fetch('/api/assets/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ imageDataUrl: dataUrl }),
  });
  const json = (await resp.json().catch(() => ({}))) as { assetUrl?: string; error?: string };
  if (!resp.ok || !json.assetUrl) {
    throw new Error(json.error || 'Could not upload photo.');
  }
  return json.assetUrl;
}

export async function closeVoiceRoom(roomId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status: 'closed',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function syncOwnRoomNumberToOwnerId(
  room: VoiceRoom,
  profile: PublicProfile
): Promise<void> {
  if (room.hostId !== profile.uid || room.status === 'suspended') return;
  const ownerDigits = formatDisplayId(profile.yariId).replace(/[^0-9]/g, '').slice(0, 20);
  if (!ownerDigits || room.roomNumber === ownerDigits) return;
  try {
    await updateDoc(doc(db, 'rooms', room.id), {
      roomNumber: ownerDigits,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal: e.g., if legacy profile still has a prefix in Firestore
  }
}

export async function reopenOwnVoiceRoom(
  room: VoiceRoom,
  profile: PublicProfile
): Promise<void> {
  if (room.hostId !== profile.uid) {
    throw new Error('Only the room host can reopen this room.');
  }
  if (room.status === 'suspended') {
    throw new Error('This voice room is suspended by an administrator.');
  }
  const ownerDigits = formatDisplayId(profile.yariId).replace(/[^0-9]/g, '').slice(0, 20);
  const needsNumberSync = Boolean(ownerDigits && room.roomNumber !== ownerDigits);
  try {
    if (room.status === 'closed' || needsNumberSync) {
      const updatePayload: Record<string, unknown> = {
        status: 'active',
        updatedAt: serverTimestamp(),
      };
      if (needsNumberSync) {
        updatePayload.roomNumber = ownerDigits;
      }
      await updateDoc(doc(db, 'rooms', room.id), updatePayload);
    }
    await verifyAndJoinRoom(
      { ...room, status: 'active', roomNumber: ownerDigits || room.roomNumber },
      profile
    );
  } catch (err) {
    if (err instanceof Error && err.message.includes('suspended')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${room.id}`);
  }
}

export async function claimRoomSeat(
  roomId: string,
  seatIndex: number,
  profile: PublicProfile,
  previousSeatIndex: number | null
): Promise<void> {
  try {
    if (previousSeatIndex !== null && previousSeatIndex !== seatIndex) {
      await leaveRoomSeat(roomId, previousSeatIndex);
    }
    await updateDoc(doc(db, 'rooms', roomId, 'seats', String(seatIndex)), {
      occupantUid: profile.uid,
      occupantName: clampStr(profile.displayName, 40),
      occupantAvatar: clampStr(profile.avatarUrl, 500),
      occupantVipTier: profile.vipTier,
      isMuted: false,
      isMutedByMod: false,
      invitedUid: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/seats/${seatIndex}`);
  }
}

export async function leaveRoomSeat(roomId: string, seatIndex: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'seats', String(seatIndex)), {
      occupantUid: '',
      occupantName: '',
      occupantAvatar: '',
      occupantVipTier: 0,
      isMuted: false,
      isMutedByMod: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/seats/${seatIndex}`);
  }
}

export async function toggleSelfSeatMute(
  roomId: string,
  seatIndex: number,
  isMuted: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'seats', String(seatIndex)), {
      isMuted,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/seats/${seatIndex}`);
  }
}

export async function staffUpdateSeat(
  roomId: string,
  seatIndex: number,
  patch: Partial<{
    occupantUid: string;
    occupantName: string;
    occupantAvatar: string;
    occupantVipTier: number;
    isMuted: boolean;
    isMutedByMod: boolean;
    isLocked: boolean;
    invitedUid: string;
  }>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'seats', String(seatIndex)), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/seats/${seatIndex}`);
  }
}

export async function inviteUserToSeat(
  room: VoiceRoom,
  seatIndex: number,
  sender: PublicProfile,
  targetUid: string
): Promise<void> {
  try {
    await staffUpdateSeat(room.id, seatIndex, { invitedUid: targetUid });
    const notifId = generateSafeDocId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: targetUid,
      senderUid: sender.uid,
      senderName: clampStr(sender.displayName, 40),
      type: 'seat_invite',
      title: 'Microphone Seat Invitation',
      body: `${sender.displayName} invited you to Mic #${seatIndex + 1} in "${room.title}".`,
      targetId: room.id,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${room.id}/seats/${seatIndex}`);
  }
}

export async function declineSeatInvite(roomId: string, seatIndex: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'seats', String(seatIndex)), {
      invitedUid: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/seats/${seatIndex}`);
  }
}

export async function staffBulkUpdateSeats(
  roomId: string,
  seats: RoomSeat[],
  action:
    | 'lock_all'
    | 'unlock_all'
    | 'mute_all'
    | 'unmute_all'
    | 'clear_all'
    | 'lock_and_clear_all',
  includeOwnerSeat = false
): Promise<number> {
  const now = serverTimestamp();
  const batch = writeBatch(db);
  let count = 0;

  for (const seat of seats) {
    const isOwnerSeat = seat.seatIndex === 0;
    const ref = doc(db, 'rooms', roomId, 'seats', String(seat.seatIndex));

    if (action === 'lock_all') {
      if (isOwnerSeat && !includeOwnerSeat) continue;
      if (!seat.isLocked || seat.invitedUid) {
        batch.update(ref, { isLocked: true, invitedUid: '', updatedAt: now });
        count += 1;
      }
    } else if (action === 'unlock_all') {
      if (seat.isLocked) {
        batch.update(ref, { isLocked: false, updatedAt: now });
        count += 1;
      }
    } else if (action === 'mute_all') {
      if (isOwnerSeat && !includeOwnerSeat) continue;
      if (seat.occupantUid && !seat.isMutedByMod) {
        batch.update(ref, { isMutedByMod: true, updatedAt: now });
        count += 1;
      }
    } else if (action === 'unmute_all') {
      if (seat.isMutedByMod) {
        batch.update(ref, { isMutedByMod: false, updatedAt: now });
        count += 1;
      }
    } else if (action === 'clear_all') {
      if (isOwnerSeat && !includeOwnerSeat) continue;
      if (seat.occupantUid) {
        batch.update(ref, {
          occupantUid: '',
          occupantName: '',
          occupantAvatar: '',
          occupantVipTier: 0,
          isMuted: false,
          isMutedByMod: false,
          updatedAt: now,
        });
        count += 1;
      }
    } else if (action === 'lock_and_clear_all') {
      if (isOwnerSeat && !includeOwnerSeat) continue;
      batch.update(ref, {
        occupantUid: '',
        occupantName: '',
        occupantAvatar: '',
        occupantVipTier: 0,
        isMuted: false,
        isMutedByMod: false,
        isLocked: true,
        invitedUid: '',
        updatedAt: now,
      });
      count += 1;
    }
  }

  if (count === 0) return 0;
  try {
    await batch.commit();
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}/seats`);
    return 0;
  }
}

export async function staffUpdateRoomMember(
  roomId: string,
  memberUid: string,
  patch: Partial<{
    role: RoomRole;
    isBanned: boolean;
    isMutedInChat: boolean;
    bannedUntilMs: number;
    banReason: string;
    bannedByName: string;
  }>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'members', memberUid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/members/${memberUid}`);
  }
}

export async function staffKickOutUserFromRoom(params: {
  roomId: string;
  targetUid: string;
  targetName: string;
  targetAvatar?: string;
  targetVipTier?: number;
  occupiedSeatIndex: number | null;
  duration: RoomKickDuration;
  kickedByName: string;
  reason?: string;
}): Promise<void> {
  const {
    roomId,
    targetUid,
    targetName,
    targetAvatar = '',
    targetVipTier = 0,
    occupiedSeatIndex,
    duration,
    kickedByName,
    reason,
  } = params;

  const bannedUntilMs =
    duration === '24h'
      ? Date.now() + 24 * 60 * 60 * 1000
      : duration === '7d'
        ? Date.now() + 7 * 24 * 60 * 60 * 1000
        : 0;
  const durationText =
    duration === '24h'
      ? 'Kicked for 24 Hours'
      : duration === '7d'
        ? 'Kicked for 7 Days'
        : 'Permanently Kicked';
  const cleanReason = clampStr(reason?.trim() || durationText, 120);
  const cleanStaffName = clampStr(kickedByName || 'Room Owner', 40);

  try {
    if (occupiedSeatIndex !== null) {
      await staffUpdateSeat(roomId, occupiedSeatIndex, {
        occupantUid: '',
        occupantName: '',
        occupantAvatar: '',
        occupantVipTier: 0,
        isMuted: false,
        isMutedByMod: false,
      });
    }

    const memberRef = doc(db, 'rooms', roomId, 'members', targetUid);
    const snap = await getDoc(memberRef);
    const now = serverTimestamp();

    if (snap.exists()) {
      await updateDoc(memberRef, {
        isBanned: true,
        role: 'listener',
        bannedUntilMs,
        banReason: cleanReason,
        bannedByName: cleanStaffName,
        lastKickedAtMs: Date.now(),
        updatedAt: now,
      });
    } else {
      await setDoc(memberRef, {
        uid: targetUid,
        displayName: clampStr(targetName || 'Member', 40),
        avatarUrl: clampStr(targetAvatar, 500),
        vipTier: Math.max(0, Math.min(9, Math.floor(targetVipTier || 0))),
        role: 'listener',
        isBanned: true,
        isMutedInChat: false,
        bannedUntilMs,
        banReason: cleanReason,
        bannedByName: cleanStaffName,
        lastKickedAtMs: Date.now(),
        joinedAt: now,
        updatedAt: now,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rooms/${roomId}/members/${targetUid}`);
    throw err;
  }
}

export async function staffUnbanRoomMember(roomId: string, memberUid: string): Promise<void> {
  await staffUpdateRoomMember(roomId, memberUid, {
    isBanned: false,
    bannedUntilMs: 0,
    role: 'listener',
  });
}

export async function kickUserFromRoom(
  roomId: string,
  targetUid: string,
  occupiedSeatIndex: number | null,
  banUser: boolean
): Promise<void> {
  try {
    if (occupiedSeatIndex !== null) {
      await staffUpdateSeat(roomId, occupiedSeatIndex, {
        occupantUid: '',
        occupantName: '',
        occupantAvatar: '',
        occupantVipTier: 0,
        isMuted: false,
        isMutedByMod: false,
      });
    }
    if (banUser) {
      await staffUpdateRoomMember(roomId, targetUid, {
        isBanned: true,
        role: 'listener',
        bannedUntilMs: 0,
        banReason: 'Permanently Kicked',
      });
    } else {
      await deleteDoc(doc(db, 'rooms', roomId, 'members', targetUid));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}/members/${targetUid}`);
  }
}

export async function sendRoomChatMessage(
  roomId: string,
  sender: PublicProfile,
  text: string
): Promise<void> {
  const cleanText = clampStr(text, 400);
  if (!cleanText) return;
  const msgId = generateSafeDocId('msg');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
      id: msgId,
      roomId,
      senderId: sender.uid,
      senderName: clampStr(sender.displayName, 40),
      senderVipTier: sender.vipTier,
      type: 'text',
      text: cleanText,
      giftId: '',
      giftName: '',
      giftCoins: 0,
      recipientName: '',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}/messages/${msgId}`);
  }
}

export const ROOM_CLEAN_CHAT_PREFIX = '🧹 Room messages has been cleaned by ';
export const ROOM_SEAT_EMOJI_PREFIX = '__YARI_SEAT_EMOJI__|';

export async function sendRoomCleanNotice(
  roomId: string,
  sender: PublicProfile
): Promise<void> {
  const cleanText = clampStr(`${ROOM_CLEAN_CHAT_PREFIX}${clampStr(sender.displayName, 40)}`, 400);
  const msgId = generateSafeDocId('msg');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
      id: msgId,
      roomId,
      senderId: sender.uid,
      senderName: clampStr(sender.displayName, 40),
      senderVipTier: sender.vipTier,
      type: 'system',
      text: cleanText,
      giftId: '',
      giftName: '',
      giftCoins: 0,
      recipientName: '',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}/messages/${msgId}`);
  }
}

export async function sendRoomSeatEmoji(
  roomId: string,
  sender: PublicProfile,
  emoji: string,
  badge?: string
): Promise<void> {
  const safeEmoji = clampStr(emoji.trim(), 16);
  if (!safeEmoji) return;
  const safeBadge = clampStr((badge || '').trim(), 16);
  const encoded = clampStr(`${ROOM_SEAT_EMOJI_PREFIX}${safeEmoji}|${safeBadge}`, 400);
  const msgId = generateSafeDocId('msg');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
      id: msgId,
      roomId,
      senderId: sender.uid,
      senderName: clampStr(sender.displayName, 40),
      senderVipTier: sender.vipTier,
      type: 'system',
      text: encoded,
      giftId: '',
      giftName: '',
      giftCoins: 0,
      recipientName: '',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}/messages/${msgId}`);
  }
}

export const ROOM_ENTRY_PREFIX = '__YARI_ROOM_ENTRY__|';

export interface ParsedRoomEntryNotice {
  level: number;
  yariId: string;
  avatarFrame: string;
  entryId: string;
  vipTier: number;
  displayName: string;
}

export function parseRoomEntryNotice(text: string): ParsedRoomEntryNotice | null {
  if (!text || !text.startsWith(ROOM_ENTRY_PREFIX)) return null;
  const payload = text.slice(ROOM_ENTRY_PREFIX.length);
  const parts = payload.split('|');
  if (parts.length < 6) return null;
  const [rawLevel, rawYariId, rawFrame, rawEntryId, rawVip, ...nameParts] = parts;
  return {
    level: Math.max(1, Math.floor(Number(rawLevel) || 1)),
    yariId: rawYariId || '',
    avatarFrame: rawFrame || 'none',
    entryId: rawEntryId || 'none',
    vipTier: Math.max(0, Math.min(9, Math.floor(Number(rawVip) || 0))),
    displayName: nameParts.join('|') || 'DOSTI User',
  };
}

export async function sendRoomEntryNotice(params: {
  roomId: string;
  profile: PublicProfile;
  entryId?: string;
}): Promise<string | null> {
  const { roomId, profile } = params;
  const cleanPart = (v: string, maxLen: number) =>
    clampStr((v || '').replace(/\|/g, ' ').trim(), maxLen);
  const level = Math.max(1, Math.floor(Number(profile.level) || 1));
  const yariId = cleanPart(profile.yariId || '', 20);
  const avatarFrame = cleanPart(profile.avatarFrame || 'none', 48) || 'none';
  const entryId = cleanPart(params.entryId || profile.entryEffect || 'none', 48) || 'none';
  const vipTier = Math.max(0, Math.min(9, Math.floor(Number(profile.vipTier) || 0)));
  const displayName = cleanPart(profile.displayName || 'DOSTI User', 40) || 'DOSTI User';
  const encoded = clampStr(
    `${ROOM_ENTRY_PREFIX}${level}|${yariId}|${avatarFrame}|${entryId}|${vipTier}|${displayName}`,
    400
  );
  const msgId = generateSafeDocId('msg');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
      id: msgId,
      roomId,
      senderId: profile.uid,
      senderName: displayName,
      senderVipTier: vipTier,
      type: 'system',
      text: encoded,
      giftId: '',
      giftName: '',
      giftCoins: 0,
      recipientName: '',
      createdAt: serverTimestamp(),
    });
    return msgId;
  } catch {
    // Non-fatal if user is muted in chat or transient failure
    return null;
  }
}

// ==================== FRIENDS & DIRECT MESSAGING ====================

export async function sendFriendRequest(
  sender: PublicProfile,
  target: PublicProfile
): Promise<void> {
  if (sender.uid === target.uid) return;
  const reqId = deterministicPairId(sender.uid, target.uid);
  const now = serverTimestamp();

  try {
    const existing = await getDoc(doc(db, 'friend_requests', reqId));
    if (existing.exists()) {
      const status = existing.data().status;
      if (status === 'accepted') throw new Error('You are already friends.');
      if (status === 'pending') throw new Error('A friend request is already pending.');
      // Delete declined request before re-creating
      await deleteDoc(doc(db, 'friend_requests', reqId));
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'friend_requests', reqId), {
      id: reqId,
      fromUid: sender.uid,
      fromName: clampStr(sender.displayName, 40),
      fromAvatar: clampStr(sender.avatarUrl, 500),
      toUid: target.uid,
      toName: clampStr(target.displayName, 40),
      toAvatar: clampStr(target.avatarUrl, 500),
      participants: [sender.uid, target.uid],
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });

    const notifId = generateSafeDocId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: target.uid,
      senderUid: sender.uid,
      senderName: clampStr(sender.displayName, 40),
      type: 'friend_request',
      title: 'New Friend Request',
      body: `${sender.displayName} (ID: ${formatDisplayId(sender.yariId)}) wants to connect on DOSTI.`,
      targetId: reqId,
      isRead: false,
      createdAt: now,
    });

    await batch.commit();
  } catch (err) {
    if (err instanceof Error && (err.message.includes('already') || err.message.includes('pending'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, `friend_requests/${reqId}`);
  }
}

export async function respondToFriendRequest(
  reqId: string,
  senderUid: string,
  responder: PublicProfile,
  decision: 'accepted' | 'declined'
): Promise<void> {
  const now = serverTimestamp();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'friend_requests', reqId), {
      status: decision,
      updatedAt: now,
    });

    if (decision === 'accepted') {
      const notifId = generateSafeDocId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: senderUid,
        senderUid: responder.uid,
        senderName: clampStr(responder.displayName, 40),
        type: 'friend_accepted',
        title: 'Friend Request Accepted',
        body: `${responder.displayName} accepted your friend request.`,
        targetId: responder.uid,
        isRead: false,
        createdAt: now,
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friend_requests/${reqId}`);
  }
}

export async function removeFriendship(reqId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'friend_requests', reqId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `friend_requests/${reqId}`);
  }
}

export async function getOrCreateDirectThread(
  me: PublicProfile,
  peer: PublicProfile
): Promise<string> {
  const threadId = deterministicPairId(me.uid, peer.uid);
  const threadRef = doc(db, 'dm_threads', threadId);
  try {
    const snap = await getDoc(threadRef);
    if (!snap.exists()) {
      const now = serverTimestamp();
      const first = me.uid < peer.uid ? me : peer;
      const second = me.uid < peer.uid ? peer : me;
      await setDoc(threadRef, {
        id: threadId,
        participants: [first.uid, second.uid],
        userAId: first.uid,
        userAName: clampStr(first.displayName, 40),
        userAAvatar: clampStr(first.avatarUrl, 500),
        userBId: second.uid,
        userBName: clampStr(second.displayName, 40),
        userBAvatar: clampStr(second.avatarUrl, 500),
        lastMessageText: '',
        lastMessageSenderId: '',
        lastMessageAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }
    return threadId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `dm_threads/${threadId}`);
  }
}

export async function sendDirectMessage(
  threadId: string,
  sender: PublicProfile,
  recipientUid: string,
  text: string,
  options?: { skipNotification?: boolean }
): Promise<void> {
  const cleanText = clampStr(text, 1000);
  if (!cleanText) return;
  const msgId = generateSafeDocId('dm');
  const notifId = generateSafeDocId('notif');
  const now = serverTimestamp();

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'dm_threads', threadId, 'messages', msgId), {
      id: msgId,
      threadId,
      senderId: sender.uid,
      text: cleanText,
      createdAt: now,
    });
    batch.update(doc(db, 'dm_threads', threadId), {
      lastMessageText: cleanText.slice(0, 400),
      lastMessageSenderId: sender.uid,
      lastMessageAt: now,
      updatedAt: now,
    });
    if (!options?.skipNotification) {
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid,
        senderUid: sender.uid,
        senderName: clampStr(sender.displayName, 40),
        type: 'dm_message',
        title: `Message from ${sender.displayName}`,
        body: cleanText.slice(0, 140),
        targetId: threadId,
        isRead: false,
        createdAt: now,
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `dm_threads/${threadId}/messages/${msgId}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

// ==================== VIRTUAL COIN ECONOMY, GIFTS & VIP ====================

export interface RocketLevelConfig {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  badge: string;
  targetCoins: number;
  lootPool: number;
  minClaim: number;
  maxClaim: number;
  accentFrom: string;
  accentTo: string;
}

export const ROCKET_LEVEL_CONFIG: readonly RocketLevelConfig[] = [
  {
    level: 1,
    name: 'Bronze Striker',
    badge: 'LV.1',
    targetCoins: 100_000_000, // 100M Coins (₹200 at ₹100 = 50M)
    lootPool: 20_000_000, // 20M Loot Pool
    minClaim: 500_000,
    maxClaim: 2_500_000,
    accentFrom: '#EA580C',
    accentTo: '#F59E0B',
  },
  {
    level: 2,
    name: 'Silver Nova',
    badge: 'LV.2',
    targetCoins: 200_000_000, // 200M Coins
    lootPool: 40_000_000, // 40M Loot Pool
    minClaim: 1_000_000,
    maxClaim: 5_000_000,
    accentFrom: '#0284C7',
    accentTo: '#38BDF8',
  },
  {
    level: 3,
    name: 'Golden Phoenix',
    badge: 'LV.3',
    targetCoins: 350_000_000, // 350M Coins
    lootPool: 70_000_000, // 70M Loot Pool
    minClaim: 1_500_000,
    maxClaim: 8_000_000,
    accentFrom: '#D97706',
    accentTo: '#FDE047',
  },
  {
    level: 4,
    name: 'Amethyst Sovereign',
    badge: 'LV.4',
    targetCoins: 500_000_000, // 500M Coins
    lootPool: 100_000_000, // 100M Loot Pool
    minClaim: 2_500_000,
    maxClaim: 12_000_000,
    accentFrom: '#9333EA',
    accentTo: '#EC4899',
  },
  {
    level: 5,
    name: 'Mythic Emperor',
    badge: 'LV.5 MAX',
    targetCoins: 1_000_000_000, // 1B Coins
    lootPool: 200_000_000, // 200M Loot Pool
    minClaim: 5_000_000,
    maxClaim: 25_000_000,
    accentFrom: '#E11D48',
    accentTo: '#FACC15',
  },
] as const;

export const DEFAULT_ROCKET_SETTINGS: Omit<RocketSettings, 'id' | 'updatedAt'> = {
  enabled: true,
  activeDurationSec: 10,
  lv1Name: 'Bronze Striker',
  lv1Target: 100_000_000,
  lv1LootPool: 20_000_000,
  lv1MinClaim: 500_000,
  lv1MaxClaim: 2_500_000,
  lv2Name: 'Silver Nova',
  lv2Target: 200_000_000,
  lv2LootPool: 40_000_000,
  lv2MinClaim: 1_000_000,
  lv2MaxClaim: 5_000_000,
  lv3Name: 'Golden Phoenix',
  lv3Target: 350_000_000,
  lv3LootPool: 70_000_000,
  lv3MinClaim: 1_500_000,
  lv3MaxClaim: 8_000_000,
  lv4Name: 'Amethyst Sovereign',
  lv4Target: 500_000_000,
  lv4LootPool: 100_000_000,
  lv4MinClaim: 2_500_000,
  lv4MaxClaim: 12_000_000,
  lv5Name: 'Mythic Emperor',
  lv5Target: 1_000_000_000,
  lv5LootPool: 200_000_000,
  lv5MinClaim: 5_000_000,
  lv5MaxClaim: 25_000_000,
};

export function buildRocketLevelConfigs(
  settings?: Partial<RocketSettings> | null
): RocketLevelConfig[] {
  const s = settings ?? DEFAULT_ROCKET_SETTINGS;
  return [
    {
      ...ROCKET_LEVEL_CONFIG[0],
      name: s.lv1Name?.trim() || DEFAULT_ROCKET_SETTINGS.lv1Name,
      targetCoins: s.lv1Target ?? DEFAULT_ROCKET_SETTINGS.lv1Target,
      lootPool: s.lv1LootPool ?? DEFAULT_ROCKET_SETTINGS.lv1LootPool,
      minClaim: s.lv1MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv1MinClaim,
      maxClaim: s.lv1MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv1MaxClaim,
    },
    {
      ...ROCKET_LEVEL_CONFIG[1],
      name: s.lv2Name?.trim() || DEFAULT_ROCKET_SETTINGS.lv2Name,
      targetCoins: s.lv2Target ?? DEFAULT_ROCKET_SETTINGS.lv2Target,
      lootPool: s.lv2LootPool ?? DEFAULT_ROCKET_SETTINGS.lv2LootPool,
      minClaim: s.lv2MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv2MinClaim,
      maxClaim: s.lv2MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv2MaxClaim,
    },
    {
      ...ROCKET_LEVEL_CONFIG[2],
      name: s.lv3Name?.trim() || DEFAULT_ROCKET_SETTINGS.lv3Name,
      targetCoins: s.lv3Target ?? DEFAULT_ROCKET_SETTINGS.lv3Target,
      lootPool: s.lv3LootPool ?? DEFAULT_ROCKET_SETTINGS.lv3LootPool,
      minClaim: s.lv3MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv3MinClaim,
      maxClaim: s.lv3MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv3MaxClaim,
    },
    {
      ...ROCKET_LEVEL_CONFIG[3],
      name: s.lv4Name?.trim() || DEFAULT_ROCKET_SETTINGS.lv4Name,
      targetCoins: s.lv4Target ?? DEFAULT_ROCKET_SETTINGS.lv4Target,
      lootPool: s.lv4LootPool ?? DEFAULT_ROCKET_SETTINGS.lv4LootPool,
      minClaim: s.lv4MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv4MinClaim,
      maxClaim: s.lv4MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv4MaxClaim,
    },
    {
      ...ROCKET_LEVEL_CONFIG[4],
      name: s.lv5Name?.trim() || DEFAULT_ROCKET_SETTINGS.lv5Name,
      targetCoins: s.lv5Target ?? DEFAULT_ROCKET_SETTINGS.lv5Target,
      lootPool: s.lv5LootPool ?? DEFAULT_ROCKET_SETTINGS.lv5LootPool,
      minClaim: s.lv5MinClaim ?? DEFAULT_ROCKET_SETTINGS.lv5MinClaim,
      maxClaim: s.lv5MaxClaim ?? DEFAULT_ROCKET_SETTINGS.lv5MaxClaim,
    },
  ];
}

export function getRocketLevelConfig(
  level?: number | null,
  settings?: Partial<RocketSettings> | null
): RocketLevelConfig {
  const clamped = Math.min(5, Math.max(1, Math.floor(level || 1))) as 1 | 2 | 3 | 4 | 5;
  const list = buildRocketLevelConfigs(settings);
  return list[clamped - 1];
}

export function getNextRocketLevel(currentLevel?: number | null): 1 | 2 | 3 | 4 | 5 {
  const curr = Math.min(5, Math.max(1, Math.floor(currentLevel || 1)));
  return (curr < 5 ? curr + 1 : 1) as 1 | 2 | 3 | 4 | 5;
}

export const ROCKET_TOP3_EXP_BY_LEVEL: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 9_000_000,
  2: 18_000_000,
  3: 54_000_000,
  4: 90_000_000,
  5: 144_000_000,
};

export function getRocketExpForLevel(level?: number | null): number {
  const clamped = Math.min(5, Math.max(1, Math.floor(level || 1))) as 1 | 2 | 3 | 4 | 5;
  return ROCKET_TOP3_EXP_BY_LEVEL[clamped];
}

function mergeRocketContributors(
  existingList: RocketContributor[] | undefined,
  sender: { uid: string; displayName: string; avatarUrl: string },
  addedCoins: number
): RocketContributor[] {
  const map = new Map<string, RocketContributor>();
  for (const entry of existingList ?? []) {
    if (!entry || !entry.uid) continue;
    map.set(entry.uid, {
      uid: entry.uid,
      displayName: clampStr(entry.displayName || 'DOSTI User', 40),
      avatarUrl: clampStr(entry.avatarUrl || '', 500),
      coins: Math.max(0, Math.floor(Number(entry.coins) || 0)),
    });
  }
  const prev = map.get(sender.uid);
  map.set(sender.uid, {
    uid: sender.uid,
    displayName: clampStr(sender.displayName || prev?.displayName || 'DOSTI User', 40),
    avatarUrl: clampStr(sender.avatarUrl || prev?.avatarUrl || '', 500),
    coins: (prev?.coins ?? 0) + Math.max(0, Math.floor(addedCoins)),
  });
  return Array.from(map.values())
    .sort((a, b) => b.coins - a.coins)
    .slice(0, 20);
}

export const ROCKET_TARGET_COINS = ROCKET_LEVEL_CONFIG[0].targetCoins;
export const ROCKET_LOOT_POOL_COINS = ROCKET_LEVEL_CONFIG[0].lootPool;
export const ROCKET_ACTIVE_DURATION_MS = 10_000; // Default 10-second global banner & coin loot window

function makeSafeLaunchId(roomId: string, launchCount: number): string {
  const suffix = roomId.replace(/[^a-zA-Z0-9]/g, '').slice(-8) || 'room';
  return `rkt_${launchCount}_${suffix}`;
}

export async function sendVirtualGift(params: {
  senderProfile: PublicProfile;
  senderPrivate: UserPrivate;
  recipientUid: string;
  recipientName: string;
  gift: Omit<GiftCatalogItem, 'updatedAt'>;
  quantity?: number;
  roomId?: string;
  roomTitle?: string;
  roomNumber?: string;
  anchorCatalogGiftId?: string;
}): Promise<{
  txId: string;
  msgId?: string;
  totalCost: number;
  newBalance: number;
  quantity: number;
  rocketLaunched?: boolean;
}> {
  const {
    senderProfile,
    recipientUid,
    recipientName,
    gift,
    roomId,
    roomTitle,
    roomNumber,
    anchorCatalogGiftId,
  } = params;
  const safeQuantity = Math.max(1, Math.min(99, Math.floor(params.quantity ?? 1)));
  const txId = generateSafeDocId('tx');
  const ledgerGiftId = anchorCatalogGiftId || gift.id;

  try {
    const result = await runTransaction(db, async (tx) => {
      const senderPrivateRef = doc(db, 'user_private', senderProfile.uid);
      const senderPublicRef = doc(db, 'public_profiles', senderProfile.uid);
      const giftRef = doc(db, 'gifts_catalog', ledgerGiftId);
      const rawWallGiftId = (anchorCatalogGiftId ? gift.id : ledgerGiftId)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 64) || 'gift';
      const giftWallDocId = `${recipientUid}_${rawWallGiftId}`;
      const giftWallRef = doc(db, 'gift_wall', giftWallDocId);
      const rocketRef = roomId ? doc(db, 'rocket_events', roomId) : null;
      const rocketSettingsRef = roomId ? doc(db, 'app_config', 'rocket_settings') : null;

      const [
        senderPrivateSnap,
        senderPublicSnap,
        giftSnap,
        giftWallSnap,
        rocketSnap,
        rocketSettingsSnap,
      ] = await Promise.all([
        tx.get(senderPrivateRef),
        tx.get(senderPublicRef),
        tx.get(giftRef),
        tx.get(giftWallRef),
        rocketRef ? tx.get(rocketRef) : Promise.resolve(null),
        rocketSettingsRef ? tx.get(rocketSettingsRef) : Promise.resolve(null),
      ]);

      if (!senderPrivateSnap.exists() || !senderPublicSnap.exists()) {
        throw new Error('Sender wallet or profile not found.');
      }

      const liveCatalogGift = giftSnap.exists() ? (giftSnap.data() as GiftCatalogItem) : null;
      if (liveCatalogGift && !liveCatalogGift.isActive) {
        throw new Error('This virtual gift is currently unavailable.');
      }

      const livePrivate = senderPrivateSnap.data() as UserPrivate;
      const livePublic = senderPublicSnap.data() as PublicProfile;
      const fallbackCost = Math.floor(Number(gift.costCoins) || 0);
      if (!liveCatalogGift && fallbackCost < 100) {
        throw new Error('Selected gift is no longer available.');
      }
      const unitCost = liveCatalogGift
        ? anchorCatalogGiftId
          ? Math.max(liveCatalogGift.costCoins, fallbackCost)
          : liveCatalogGift.costCoins
        : fallbackCost;
      const totalCost = unitCost * safeQuantity;
      const displayGiftName =
        liveCatalogGift && !anchorCatalogGiftId ? liveCatalogGift.name : gift.name;
      const displayGiftId =
        liveCatalogGift && !anchorCatalogGiftId ? liveCatalogGift.id : gift.id;
      const txGiftId = liveCatalogGift ? liveCatalogGift.id : ledgerGiftId;

      if (totalCost > 10000000000) {
        throw new Error('Single gift order cannot exceed 10,000,000,000 coins.');
      }
      if (livePrivate.coinBalance < totalCost) {
        throw new Error(
          `Insufficient DOSTI Coins. Needed ${totalCost.toLocaleString()}, available ${livePrivate.coinBalance.toLocaleString()}.`
        );
      }

      const now = serverTimestamp();
      const nowMs = Date.now();
      const nextBalance = livePrivate.coinBalance - totalCost;
      const newXp = livePublic.xp + totalCost;
      const newLevel = Math.max(
        livePublic.level,
        Math.min(livePublic.level + 5, computeLevelFromXp(newXp))
      );
      const qtySuffix = safeQuantity > 1 ? ` ×${safeQuantity}` : '';
      const giftLabel = `${displayGiftName}${qtySuffix}`;

      // 1. Immutable transaction ledger record
      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: livePublic.uid,
        senderName: clampStr(livePublic.displayName, 40),
        recipientUid,
        recipientName: clampStr(recipientName, 40),
        type: 'gift',
        amount: totalCost,
        description: clampStr(`Sent ${giftLabel} to ${recipientName}`, 160),
        roomId: roomId || '',
        giftId: txGiftId,
        createdAt: now,
      });

      // 2. Atomic coin deduction on sender's private wallet
      tx.update(senderPrivateRef, {
        coinBalance: nextBalance,
        lastTxId: txId,
        updatedAt: now,
      });

      // 3. Sender XP, level & sent total
      tx.update(senderPublicRef, {
        coinsSentTotal: livePublic.coinsSentTotal + totalCost,
        xp: newXp,
        level: newLevel,
        lastTxId: txId,
        updatedAt: now,
      });

      // 4. Recipient virtual diamonds & charm received total (no PII read required)
      if (recipientUid !== livePublic.uid) {
        tx.update(doc(db, 'user_private', recipientUid), {
          diamondBalance: increment(totalCost),
          lastTxId: txId,
          updatedAt: now,
        });
        tx.update(doc(db, 'public_profiles', recipientUid), {
          coinsReceivedTotal: increment(totalCost),
          lastTxId: txId,
          updatedAt: now,
        });

        const notifId = generateSafeDocId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientUid,
          senderUid: livePublic.uid,
          senderName: clampStr(livePublic.displayName, 40),
          type: 'gift_received',
          title: clampStr(`Received ${giftLabel}`, 80),
          body: clampStr(
            `${livePublic.displayName} sent you ${giftLabel} (${totalCost.toLocaleString()} coins).`,
            240
          ),
          targetId: roomId || txId,
          isRead: false,
          createdAt: now,
        });
      }

      // 4b. Record received gift in recipient's public Gift Wall atomically
      const prevWallCount =
        giftWallSnap && giftWallSnap.exists()
          ? Math.max(0, Math.floor(Number((giftWallSnap.data() as { count?: number }).count) || 0))
          : 0;
      const wallPayload = {
        id: giftWallDocId,
        recipientUid,
        giftId: rawWallGiftId,
        giftName: clampStr(displayGiftName || 'Gift', 64) || 'Gift',
        iconKey: clampStr(gift.iconKey || liveCatalogGift?.iconKey || 'rose', 32) || 'rose',
        count: Math.min(1_000_000_000, prevWallCount + safeQuantity),
        lastTxId: txId,
        updatedAt: now,
      };
      if (giftWallSnap && giftWallSnap.exists()) {
        tx.update(giftWallRef, wallPayload);
      } else {
        tx.set(giftWallRef, wallPayload);
      }

      // 5. Broadcast gift in voice room chat so all connected listeners see the live animation
      let createdMsgId = '';
      if (roomId) {
        const msgId = generateSafeDocId('msg');
        createdMsgId = msgId;
        tx.set(doc(db, 'rooms', roomId, 'messages', msgId), {
          id: msgId,
          roomId,
          senderId: livePublic.uid,
          senderName: clampStr(livePublic.displayName, 40),
          senderVipTier: livePublic.vipTier,
          type: 'gift',
          text: clampStr(`sent ${giftLabel} to ${recipientName}`, 400),
          giftId: clampStr(displayGiftId, 64),
          giftName: clampStr(giftLabel, 64),
          giftCoins: totalCost,
          recipientName: clampStr(recipientName, 40),
          createdAt: now,
        });

        // 5b. High-value 3,000,000+ (3M+) Coin Gift Global Banner visible to ALL users across every screen & room for 3 seconds
        if (totalCost >= 3_000_000) {
          const bannerId = generateSafeDocId('gban');
          const bannerDurationSec = 3;
          tx.set(doc(db, 'global_gift_banners', bannerId), {
            id: bannerId,
            roomId,
            roomTitle: clampStr(roomTitle || 'DOSTI Voice Room', 60) || 'DOSTI Voice Room',
            roomNumber: clampStr(roomNumber || '100001', 20) || '100001',
            senderUid: livePublic.uid,
            senderName: clampStr(livePublic.displayName, 40) || 'DOSTI User',
            senderAvatar: clampStr(livePublic.avatarUrl || '', 500),
            senderVipTier: Math.min(9, Math.max(0, Math.floor(Number(livePublic.vipTier) || 0))),
            recipientUid,
            recipientName: clampStr(recipientName, 40) || 'Star',
            giftId: clampStr(displayGiftId, 64) || 'gift',
            giftName: clampStr(displayGiftName, 60) || 'Luxury Gift',
            giftIconKey: clampStr(gift.iconKey || liveCatalogGift?.iconKey || 'crown', 32) || 'crown',
            giftImageUrl: clampStr(gift.imageUrl || liveCatalogGift?.imageUrl || '', 500),
            quantity: safeQuantity,
            totalCoins: totalCost,
            bannerDurationSec,
            createdAtMs: nowMs,
            endsAtMs: nowMs + bannerDurationSec * 1000,
            lastTxId: txId,
            createdAt: now,
          });
        }
      }

      // 6. ONLY Room Gifts power the Voice Room's 5-Level Rocket (using live Admin Rocket Settings)!
      let rocketLaunched = false;
      const liveRocketSettings =
        rocketSettingsSnap && rocketSettingsSnap.exists()
          ? (rocketSettingsSnap.data() as RocketSettings)
          : null;
      const rocketEnabled = liveRocketSettings ? liveRocketSettings.enabled !== false : true;
      const rocketDurationMs =
        Math.max(5, Math.min(1800, liveRocketSettings?.activeDurationSec ?? 10)) * 1000;

      if (roomId && rocketRef && rocketEnabled) {
        const existingRocket =
          rocketSnap && rocketSnap.exists() ? (rocketSnap.data() as RocketEvent) : null;
        const isCurrentlyFlying =
          existingRocket &&
          existingRocket.status === 'launched' &&
          nowMs < existingRocket.endsAtMs &&
          existingRocket.lootPoolRemaining >= 1_000;

        if (!isCurrentlyFlying) {
          const prevLevel = existingRocket?.rocketLevel || 1;
          const nextLevel: 1 | 2 | 3 | 4 | 5 = !existingRocket
            ? 1
            : existingRocket.status === 'charging'
              ? (Math.min(5, Math.max(1, prevLevel)) as 1 | 2 | 3 | 4 | 5)
              : getNextRocketLevel(prevLevel);
          const cfg = getRocketLevelConfig(nextLevel, liveRocketSettings);

          const prevFuel =
            existingRocket && existingRocket.status === 'charging'
              ? existingRocket.fuelCoins
              : 0;
          const prevContributors =
            existingRocket && existingRocket.status === 'charging'
              ? existingRocket.contributors
              : [];
          const nextContributors = mergeRocketContributors(
            prevContributors,
            {
              uid: livePublic.uid,
              displayName: livePublic.displayName,
              avatarUrl: livePublic.avatarUrl,
            },
            totalCost
          );
          const prevLaunchCount = existingRocket ? existingRocket.launchCount : 0;
          const combinedFuel = prevFuel + totalCost;
          const safeTitle = clampStr(roomTitle || existingRocket?.roomTitle || 'DOSTI Voice Room', 60);
          const safeRoomNo = clampStr(roomNumber || existingRocket?.roomNumber || '100001', 20);

          if (combinedFuel >= cfg.targetCoins) {
            rocketLaunched = true;
            const nextLaunchCount = prevLaunchCount + 1;
            const launchId = makeSafeLaunchId(roomId, nextLaunchCount);
            tx.set(rocketRef, {
              id: roomId,
              roomId,
              roomTitle: safeTitle,
              roomNumber: safeRoomNo,
              rocketLevel: cfg.level,
              fuelCoins: cfg.targetCoins,
              targetCoins: cfg.targetCoins,
              status: 'launched',
              launchCount: nextLaunchCount,
              currentLaunchId: launchId,
              lootPoolTotal: cfg.lootPool,
              lootPoolRemaining: cfg.lootPool,
              lootClaimsCount: 0,
              lastLauncherName: clampStr(livePublic.displayName, 40),
              lastLauncherAvatar: clampStr(livePublic.avatarUrl, 500),
              lastTxId: txId,
              launchedAtMs: nowMs,
              endsAtMs: nowMs + rocketDurationMs,
              contributors: nextContributors,
              updatedAt: now,
            });

            // Celebratory launch announcement in room chat
            const launchMsgId = generateSafeDocId('msg');
            tx.set(doc(db, 'rooms', roomId, 'messages', launchMsgId), {
              id: launchMsgId,
              roomId,
              senderId: livePublic.uid,
              senderName: clampStr(livePublic.displayName, 40),
              senderVipTier: livePublic.vipTier,
              type: 'system',
              text: clampStr(
                `🚀 BOOM! ${livePublic.displayName} launched Lv.${cfg.level} ${cfg.name} Rocket! Top 1–3 senders unlock +${getRocketExpForLevel(cfg.level).toLocaleString()} EXP & ${cfg.lootPool.toLocaleString()} Coin Loot Rain is LIVE!`,
                400
              ),
              giftId: '',
              giftName: '',
              giftCoins: 0,
              recipientName: '',
              createdAt: now,
            });
          } else {
            tx.set(rocketRef, {
              id: roomId,
              roomId,
              roomTitle: safeTitle,
              roomNumber: safeRoomNo,
              rocketLevel: cfg.level,
              fuelCoins: combinedFuel,
              targetCoins: cfg.targetCoins,
              status: 'charging',
              launchCount: prevLaunchCount,
              currentLaunchId: existingRocket?.currentLaunchId || '',
              lootPoolTotal: 0,
              lootPoolRemaining: 0,
              lootClaimsCount: 0,
              lastLauncherName: clampStr(livePublic.displayName, 40),
              lastLauncherAvatar: clampStr(livePublic.avatarUrl, 500),
              lastTxId: txId,
              launchedAtMs: existingRocket?.launchedAtMs || 0,
              endsAtMs: 0,
              contributors: nextContributors,
              updatedAt: now,
            });
          }
        }
      }

      return {
        txId,
        msgId: createdMsgId,
        totalCost,
        newBalance: nextBalance,
        quantity: safeQuantity,
        rocketLaunched,
        liveSender: livePublic,
      };
    });

    if (result.liveSender?.invitedByUid) {
      void recordReferralActivity(result.liveSender, { giftCoins: result.totalCost });
    }

    return {
      txId: result.txId,
      msgId: result.msgId,
      totalCost: result.totalCost,
      newBalance: result.newBalance,
      quantity: result.quantity,
      rocketLaunched: result.rocketLaunched,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient DOSTI Coins') ||
        err.message.includes('unavailable') ||
        err.message.includes('catalog') ||
        err.message.includes('exceed'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function syncGameWalletDelta(params: {
  uid: string;
  displayName: string;
  deltaCoins: number;
  gameName?: string;
}): Promise<{ txId: string; newBalance: number }> {
  const { uid, displayName, deltaCoins, gameName = 'Mini-Game' } = params;
  const rawDelta = Math.trunc(Number(deltaCoins) || 0);
  if (rawDelta === 0) {
    const snap = await getDoc(doc(db, 'user_private', uid));
    const cur = snap.exists() ? Number((snap.data() as UserPrivate).coinBalance || 0) : 0;
    return { txId: '', newBalance: cur };
  }
  const isWin = rawDelta > 0;
  const absAmount = Math.min(100_000_000_000, Math.abs(rawDelta));
  const safeName = clampStr(displayName || 'DOSTI Player', 40) || 'DOSTI Player';
  const safeGame = clampStr(gameName || 'Mini-Game', 40) || 'Mini-Game';

  const maxAttempts = 4;
  let lastErr: unknown = null;
  let lastTxId = generateSafeDocId('tx');

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const txId = generateSafeDocId('tx');
    lastTxId = txId;
    try {
      return await runTransaction(db, async (tx) => {
        const privRef = doc(db, 'user_private', uid);
        const privSnap = await tx.get(privRef);
        if (!privSnap.exists()) {
          throw new Error('Wallet account not found.');
        }
        const livePriv = privSnap.data() as UserPrivate;
        const currentBalance = Math.max(0, Math.floor(Number(livePriv.coinBalance) || 0));
        if (!isWin && currentBalance < absAmount) {
          throw new Error(
            `Insufficient DOSTI Coins in Wallet. Needed ${absAmount.toLocaleString()}, available ${currentBalance.toLocaleString()}.`
          );
        }
        const nextBalance = isWin ? currentBalance + absAmount : currentBalance - absAmount;
        const now = serverTimestamp();

        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          senderUid: uid,
          senderName: safeName,
          recipientUid: uid,
          recipientName: safeName,
          type: isWin ? 'game_win' : 'game_bet',
          amount: absAmount,
          description: clampStr(
            isWin
              ? `Won +${absAmount.toLocaleString()} Coins in ${safeGame}`
              : `Played ${absAmount.toLocaleString()} Coins in ${safeGame}`,
            160
          ),
          roomId: '',
          giftId: '',
          createdAt: now,
        });

        tx.update(privRef, {
          coinBalance: nextBalance,
          lastTxId: txId,
          updatedAt: now,
        });

        return { txId, newBalance: nextBalance };
      });
    } catch (err) {
      lastErr = err;
      if (err instanceof Error && err.message.includes('Insufficient DOSTI Coins')) {
        throw err;
      }
      const code = String((err as { code?: string })?.code || '').toLowerCase();
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient =
        code.includes('aborted') ||
        code.includes('unavailable') ||
        code.includes('deadline-exceeded') ||
        code.includes('resource-exhausted') ||
        msg.includes('aborted') ||
        msg.includes('unavailable') ||
        msg.includes('failed to fetch') ||
        msg.includes('network');
      if (!isTransient || attempt === maxAttempts - 1) {
        break;
      }
      await new Promise((r) => setTimeout(r, 150 * Math.pow(2, attempt)));
    }
  }

  handleFirestoreError(lastErr, OperationType.WRITE, `transactions/${lastTxId}`);
  throw lastErr;
}

export async function sendCoinsToUser(params: {
  senderProfile: PublicProfile;
  recipientProfile: PublicProfile;
  amount: number;
  roomId?: string;
}): Promise<{ txId: string; amount: number; newBalance: number }> {
  const { senderProfile, recipientProfile, roomId } = params;
  const safeAmount = Math.floor(Number(params.amount) || 0);
  if (senderProfile.uid === recipientProfile.uid) {
    throw new Error('You cannot send coins to yourself.');
  }
  if (!Number.isFinite(safeAmount) || safeAmount < 1) {
    throw new Error('Enter a valid coin amount (minimum 1 Coin).');
  }
  if (safeAmount > 10_000_000_000) {
    throw new Error('Single coin transfer cannot exceed 10,000,000,000 Coins.');
  }

  const txId = generateSafeDocId('tx');
  try {
    return await runTransaction(db, async (tx) => {
      const senderPrivRef = doc(db, 'user_private', senderProfile.uid);
      const senderPubRef = doc(db, 'public_profiles', senderProfile.uid);
      const [senderPrivSnap, senderPubSnap] = await Promise.all([
        tx.get(senderPrivRef),
        tx.get(senderPubRef),
      ]);
      if (!senderPrivSnap.exists() || !senderPubSnap.exists()) {
        throw new Error('Sender wallet not found.');
      }
      const livePriv = senderPrivSnap.data() as UserPrivate;
      const livePub = senderPubSnap.data() as PublicProfile;
      if (livePriv.coinBalance < safeAmount) {
        throw new Error(
          `Insufficient DOSTI Coins. Needed ${safeAmount.toLocaleString()}, available ${livePriv.coinBalance.toLocaleString()}.`
        );
      }

      const now = serverTimestamp();
      const nextBalance = livePriv.coinBalance - safeAmount;
      const recipientName = clampStr(recipientProfile.displayName || 'DOSTI User', 40) || 'DOSTI User';
      const senderName = clampStr(livePub.displayName || 'DOSTI User', 40) || 'DOSTI User';

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: livePub.uid,
        senderName,
        recipientUid: recipientProfile.uid,
        recipientName,
        type: 'coin_gift',
        amount: safeAmount,
        description: clampStr(
          `Sent ${safeAmount.toLocaleString()} Coins to ${recipientName}'s Diamonds`,
          160
        ),
        roomId: roomId || '',
        giftId: '',
        createdAt: now,
      });

      tx.update(senderPrivRef, {
        coinBalance: nextBalance,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.update(doc(db, 'user_private', recipientProfile.uid), {
        diamondBalance: increment(safeAmount),
        lastTxId: txId,
        updatedAt: now,
      });

      const notifId = generateSafeDocId('notif');
      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: recipientProfile.uid,
        senderUid: livePub.uid,
        senderName,
        type: 'gift_received',
        title: clampStr(`Received +${safeAmount.toLocaleString()} Diamonds`, 80),
        body: clampStr(
          `${senderName} sent you ${safeAmount.toLocaleString()} Coins! Added to your Diamonds (ready to convert).`,
          240
        ),
        targetId: roomId || txId,
        isRead: false,
        createdAt: now,
      });

      if (roomId) {
        const msgId = generateSafeDocId('msg');
        tx.set(doc(db, 'rooms', roomId, 'messages', msgId), {
          id: msgId,
          roomId,
          senderId: livePub.uid,
          senderName,
          senderVipTier: livePub.vipTier,
          type: 'system',
          text: clampStr(
            `🪙 ${senderName} sent ${safeAmount.toLocaleString()} Coins to ${recipientName}'s Diamonds!`,
            400
          ),
          giftId: '',
          giftName: '',
          giftCoins: 0,
          recipientName: '',
          createdAt: now,
        });
      }

      return { txId, amount: safeAmount, newBalance: nextBalance };
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient DOSTI Coins') ||
        err.message.includes('yourself') ||
        err.message.includes('valid coin') ||
        err.message.includes('exceed'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `transactions/${txId}`);
    throw err;
  }
}

export async function claimRocketLoot(params: {
  profile: PublicProfile;
  roomId: string;
  returnExisting?: boolean;
}): Promise<{
  rewardCoins: number;
  newBalance: number;
  rankPosition: number;
  rewardExp: number;
  alreadyClaimed?: boolean;
}> {
  const { profile, roomId, returnExisting = false } = params;
  const txId = generateSafeDocId('tx');

  try {
    return await runTransaction(db, async (tx) => {
      const rocketRef = doc(db, 'rocket_events', roomId);
      const privateRef = doc(db, 'user_private', profile.uid);
      const publicRef = doc(db, 'public_profiles', profile.uid);
      const settingsRef = doc(db, 'app_config', 'rocket_settings');

      const [rocketSnap, privateSnap, publicSnap, settingsSnap] = await Promise.all([
        tx.get(rocketRef),
        tx.get(privateRef),
        tx.get(publicRef),
        tx.get(settingsRef),
      ]);

      if (!rocketSnap.exists()) {
        throw new Error('No active Rocket in this room right now.');
      }
      if (!privateSnap.exists() || !publicSnap.exists()) {
        throw new Error('Wallet or profile not found.');
      }

      const rocket = rocketSnap.data() as RocketEvent;
      const livePrivate = privateSnap.data() as UserPrivate;
      const liveSettings = settingsSnap.exists() ? (settingsSnap.data() as RocketSettings) : null;
      const cfg = getRocketLevelConfig(rocket.rocketLevel || 1, liveSettings);
      const nowMs = Date.now();
      // 20-second post-blastoff settlement grace window so everyone in the room gets auto-credited at 0s
      if (rocket.status !== 'launched' || nowMs >= rocket.endsAtMs + 20_000) {
        throw new Error('This Rocket launch has finished. Send gifts to charge the next level!');
      }

      const claimId = `${rocket.currentLaunchId}_${profile.uid}`;
      const claimRef = doc(db, 'rocket_claims', claimId);
      const existingClaim = await tx.get(claimRef);
      if (existingClaim.exists()) {
        if (returnExisting) {
          const prev = existingClaim.data() as RocketClaim;
          return {
            rewardCoins: prev.rewardCoins || 0,
            newBalance: livePrivate.coinBalance,
            rankPosition: prev.rankPosition || 0,
            rewardExp: prev.rewardExp || 0,
            alreadyClaimed: true,
          };
        }
        throw new Error('You already looted coins from this Rocket launch!');
      }

      if (rocket.lootPoolRemaining < 1_000) {
        throw new Error('All Rocket coins have already been looted! Send gifts for the next Rocket.');
      }

      // Check if claimant is one of the Top 1, Top 2, or Top 3 gift senders for this rocket cycle!
      // ONLY Top 1, Top 2, and Top 3 senders receive the massive Rocket EXP boost!
      const contributors = Array.isArray(rocket.contributors) ? rocket.contributors : [];
      const topIdx = contributors.slice(0, 3).findIndex((c) => c && c.uid === profile.uid);
      const rankPosition = topIdx >= 0 ? topIdx + 1 : 0;
      const rewardExp = rankPosition > 0 ? getRocketExpForLevel(cfg.level) : 0;

      // Exact 5-level Top 1/2/3 payouts matching the 5 Rocket Levels (clamped by live pool & admin maxClaim)
      const TOP_COINS_BY_LEVEL: Record<number, [number, number, number]> = {
        1: [500_000, 200_000, 100_000],
        2: [800_000, 400_000, 200_000],
        3: [2_400_000, 1_200_000, 600_000],
        4: [4_000_000, 2_000_000, 1_000_000],
        5: [6_000_000, 3_000_000, 1_600_000],
      };

      const maxAllowed = Math.min(cfg.maxClaim, rocket.lootPoolRemaining);
      const minAllowed = Math.min(cfg.minClaim, maxAllowed);
      const levelTops = TOP_COINS_BY_LEVEL[cfg.level] || TOP_COINS_BY_LEVEL[1];

      let rawReward: number;
      if (rankPosition === 1) {
        rawReward = Math.min(maxAllowed, Math.max(minAllowed, levelTops[0]));
      } else if (rankPosition === 2) {
        rawReward = Math.min(maxAllowed, Math.max(minAllowed, levelTops[1]));
      } else if (rankPosition === 3) {
        rawReward = Math.min(maxAllowed, Math.max(minAllowed, levelTops[2]));
      } else {
        // Unique random coin loot drop for every user in the room across Levels 1-5
        const span = Math.max(0, maxAllowed - minAllowed);
        rawReward = minAllowed + Math.floor(Math.random() * (span + 1));
      }
      const rewardCoins = Math.max(1_000, Math.min(maxAllowed, rawReward));

      const livePublic = publicSnap.data() as PublicProfile;
      const nextBalance = livePrivate.coinBalance + rewardCoins;
      const now = serverTimestamp();

      // 1. One-time claim record (stores rankPosition & verified Top 1-3 rewardExp)
      tx.set(claimRef, {
        id: claimId,
        roomId,
        launchId: rocket.currentLaunchId,
        uid: profile.uid,
        userName: clampStr(profile.displayName, 40),
        userAvatar: clampStr(profile.avatarUrl, 500),
        rewardCoins,
        rankPosition,
        rewardExp,
        txId,
        claimedAt: now,
      });

      // 2. Immutable transaction ledger credit
      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: profile.uid,
        senderName: clampStr(profile.displayName, 40),
        recipientUid: profile.uid,
        recipientName: clampStr(profile.displayName, 40),
        type: 'rocket_loot',
        amount: rewardCoins,
        description: clampStr(
          rankPosition > 0
            ? `Top #${rankPosition} Lv.${cfg.level} Rocket Reward: +${rewardCoins.toLocaleString()} Coins & +${rewardExp.toLocaleString()} EXP!`
            : `Looted ${rewardCoins.toLocaleString()} Coins from Lv.${cfg.level} ${rocket.roomTitle} Rocket!`,
          160
        ),
        roomId,
        giftId: claimId,
        createdAt: now,
      });

      // 3. Credit user's real coin balance
      tx.update(privateRef, {
        coinBalance: nextBalance,
        lastTxId: txId,
        updatedAt: now,
      });

      // 4. Credit exclusive Top 1-3 EXP & auto-upgrade level on public_profiles
      if (rankPosition > 0 && rewardExp > 0) {
        const nextXp = livePublic.xp + rewardExp;
        const nextLevel = Math.max(livePublic.level, Math.min(200, computeLevelFromXp(nextXp)));
        tx.update(publicRef, {
          xp: nextXp,
          level: nextLevel,
          lastTxId: txId,
          updatedAt: now,
        });
      }

      // 5. Decrement Rocket loot pool atomically (preserving frozen contributors list)
      tx.update(rocketRef, {
        rocketLevel: cfg.level,
        lootPoolRemaining: rocket.lootPoolRemaining - rewardCoins,
        lootClaimsCount: rocket.lootClaimsCount + 1,
        lastTxId: txId,
        updatedAt: now,
      });

      // 6. Announce loot win in room chat
      const msgId = generateSafeDocId('msg');
      tx.set(doc(db, 'rooms', roomId, 'messages', msgId), {
        id: msgId,
        roomId,
        senderId: profile.uid,
        senderName: clampStr(profile.displayName, 40),
        senderVipTier: profile.vipTier,
        type: 'system',
        text: clampStr(
          rankPosition > 0
            ? `🏆 TOP #${rankPosition} ${profile.displayName} claimed +${rewardCoins.toLocaleString()} Coins & +${rewardExp.toLocaleString()} EXP from Lv.${cfg.level} Rocket!`
            : `🪙 ${profile.displayName} looted ${rewardCoins.toLocaleString()} DOSTI Coins from Lv.${cfg.level} ${cfg.name} Rocket!`,
          400
        ),
        giftId: '',
        giftName: '',
        giftCoins: 0,
        recipientName: '',
        createdAt: now,
      });

      return { rewardCoins, newBalance: nextBalance, rankPosition, rewardExp };
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already looted') ||
        err.message.includes('finished') ||
        err.message.includes('All Rocket coins') ||
        err.message.includes('No active Rocket'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `rocket_events/${roomId}`);
    throw err;
  }
}

export function getCurrentSvipMonthKey(nowDate: Date = new Date()): string {
  const year = nowDate.getFullYear();
  const month = String(nowDate.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getAutoSvipTierForPoints(
  points: number,
  settings?: Partial<SvipSettings> | null
): number {
  const pts = Math.max(0, Math.floor(Number(points) || 0));
  const cfg = settings ? { ...DEFAULT_SVIP_SETTINGS, ...settings } : getLiveSvipSettings();
  for (let tier = 9; tier >= 1; tier--) {
    if (pts >= getTierThresholdFromSettings(tier, cfg)) {
      return tier;
    }
  }
  return 0;
}

export async function fetchLiveSvipSettings(): Promise<SvipSettings> {
  try {
    const snap = await getDoc(doc(db, 'app_config', 'svip_settings'));
    if (snap.exists()) {
      const merged: SvipSettings = {
        ...DEFAULT_SVIP_SETTINGS,
        ...(snap.data() as Partial<SvipSettings>),
        id: 'svip_settings',
      };
      setLiveSvipSettings(merged);
      return merged;
    }
  } catch {
    // Fall back to cached live settings
  }
  return getLiveSvipSettings();
}

function buildSvipGearList(maxTier: number): Array<{
  itemType: 'frame' | 'entry';
  itemId: string;
  itemName: string;
}> {
  const safeMax = Math.max(0, Math.min(9, Math.floor(maxTier || 0)));
  const items: Array<{ itemType: 'frame' | 'entry'; itemId: string; itemName: string }> = [];
  for (let t = 1; t <= safeMax; t++) {
    const frameId = `svip${t}_frame`;
    const rideId = `svip${t}_ride`;
    const frameItem = SVIP_FRAMES.find((f) => f.id === frameId);
    const rideItem = SVIP_ENTRIES.find((e) => e.id === rideId);
    items.push({
      itemType: 'frame',
      itemId: frameId,
      itemName: frameItem?.name || `SVIP ${t} Official Frame`,
    });
    items.push({
      itemType: 'entry',
      itemId: rideId,
      itemName: rideItem?.name || `SVIP ${t} Entrance Ride`,
    });
  }
  return items;
}

export function getUserCurrentMonthSvipPoints(
  profile: Pick<PublicProfile, 'monthlyRechargePoints' | 'monthlyRechargeMonth'>
): number {
  if (profile.monthlyRechargeMonth !== getCurrentSvipMonthKey()) {
    return 0;
  }
  return Math.max(0, Math.floor(Number(profile.monthlyRechargePoints) || 0));
}

export async function purchaseVipUpgrade(params: {
  profile: PublicProfile;
  privateDoc: UserPrivate;
  targetTier: number;
  costCoins: number;
}): Promise<void> {
  const { profile, targetTier, costCoins } = params;
  if (targetTier <= profile.vipTier || targetTier > 9) {
    throw new Error('Select a higher VIP tier to upgrade.');
  }

  const txId = generateSafeDocId('tx');

  try {
    await runTransaction(db, async (tx) => {
      const privRef = doc(db, 'user_private', profile.uid);
      const pubRef = doc(db, 'public_profiles', profile.uid);
      const svipSettingsRef = doc(db, 'app_config', 'svip_settings');
      const gearList = buildSvipGearList(targetTier);
      const gearRefs = gearList.map((g) =>
        doc(db, 'store_inventory', `${profile.uid}_${g.itemType}_${g.itemId}`)
      );

      // ALL tx.get calls strictly BEFORE any tx.set / tx.update
      const [privSnap, pubSnap, svipSnap, ...gearSnaps] = await Promise.all([
        tx.get(privRef),
        tx.get(pubRef),
        tx.get(svipSettingsRef),
        ...gearRefs.map((ref) => tx.get(ref)),
      ]);

      if (!privSnap.exists() || !pubSnap.exists()) {
        throw new Error('Wallet profile not found.');
      }

      const livePriv = privSnap.data() as UserPrivate;
      const livePub = pubSnap.data() as PublicProfile;
      const svipCfg: SvipSettings = svipSnap.exists()
        ? {
            ...DEFAULT_SVIP_SETTINGS,
            ...(svipSnap.data() as Partial<SvipSettings>),
            id: 'svip_settings',
          }
        : getLiveSvipSettings();

      if (targetTier <= livePub.vipTier) {
        throw new Error('You already have this VIP tier or higher.');
      }
      if (livePriv.coinBalance < costCoins) {
        throw new Error(
          `Insufficient DOSTI Coins. VIP ${targetTier} requires ${costCoins.toLocaleString()} coins.`
        );
      }

      const now = serverTimestamp();
      const validityDays = Math.max(1, Math.min(3650, Math.floor(svipCfg.validityDays || 30)));
      const expiresAtMs = Date.now() + validityDays * 24 * 60 * 60 * 1000;

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: livePub.uid,
        senderName: clampStr(livePub.displayName, 40),
        recipientUid: livePub.uid,
        recipientName: clampStr(livePub.displayName, 40),
        type: 'vip_upgrade',
        amount: costCoins,
        description: `Upgraded to DOSTI SVIP Tier ${targetTier} (${validityDays} days)`,
        roomId: '',
        giftId: '',
        createdAt: now,
      });

      tx.update(privRef, {
        coinBalance: livePriv.coinBalance - costCoins,
        lastTxId: txId,
        updatedAt: now,
      });

      const pubPatch: Record<string, unknown> = {
        vipTier: targetTier,
        vipExpiresAtMs: expiresAtMs,
        lastTxId: txId,
        updatedAt: now,
      };
      if (svipCfg.autoEquipOnUnlock) {
        pubPatch.entryEffect = `svip${targetTier}_ride` as EntryEffectKey;
        const currentFrame = String(livePub.avatarFrame || 'none');
        if (!currentFrame.startsWith('private_')) {
          pubPatch.avatarFrame = `svip${targetTier}_frame` as AvatarFrameKey;
        }
      }

      // VIP upgrade activates VIP status, bag gear & visuals; Level & EXP grow from gifting
      tx.update(pubRef, pubPatch);

      if (svipCfg.autoGrantBagItems) {
        gearList.forEach((gear, idx) => {
          const invRef = gearRefs[idx];
          const invSnap = gearSnaps[idx];
          if (invSnap.exists()) {
            const existing = invSnap.data() as StoreInventoryItem;
            tx.update(invRef, {
              itemName: clampStr(gear.itemName, 60),
              expiresAtMs:
                existing.expiresAtMs === 0
                  ? 0
                  : Math.max(existing.expiresAtMs || 0, expiresAtMs),
              lastTxId: txId,
              updatedAt: now,
            });
          } else {
            tx.set(invRef, {
              id: `${livePub.uid}_${gear.itemType}_${gear.itemId}`,
              uid: livePub.uid,
              itemType: gear.itemType,
              itemId: gear.itemId,
              itemName: clampStr(gear.itemName, 60),
              expiresAtMs,
              lastTxId: txId,
              purchasedAt: now,
              updatedAt: now,
            });
          }
        });
      }
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient DOSTI Coins') || err.message.includes('VIP tier'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function claimLevelCoinsReward(params: {
  profile: PublicProfile;
  milestoneLevel: number;
}): Promise<{ txId: string; rewardCoins: number; newBalance: number }> {
  const { profile, milestoneLevel } = params;
  const rewardCoins = getLevelRewardCoins(milestoneLevel);
  if (rewardCoins <= 0) {
    throw new Error('Invalid level reward milestone.');
  }

  const claimId = `${profile.uid}_${milestoneLevel}`;
  const txId = generateSafeDocId('lvlrw');

  try {
    const result = await runTransaction(db, async (tx) => {
      const privRef = doc(db, 'user_private', profile.uid);
      const pubRef = doc(db, 'public_profiles', profile.uid);
      const claimRef = doc(db, 'level_reward_claims', claimId);

      const [privSnap, pubSnap, claimSnap] = await Promise.all([
        tx.get(privRef),
        tx.get(pubRef),
        tx.get(claimRef),
      ]);

      if (!privSnap.exists() || !pubSnap.exists()) {
        throw new Error('Account wallet not found.');
      }
      if (claimSnap.exists()) {
        throw new Error(`Lv.${milestoneLevel} Coins Reward has already been claimed.`);
      }

      const livePriv = privSnap.data() as UserPrivate;
      const livePub = pubSnap.data() as PublicProfile;

      if (livePub.level < milestoneLevel) {
        throw new Error(
          `Reach Lv.${milestoneLevel} by gifting coins to unlock ${rewardCoins.toLocaleString()} coins.`
        );
      }

      const now = serverTimestamp();
      const nextBalance = livePriv.coinBalance + rewardCoins;

      // 1. One-time claim ledger document (prevents double-claiming)
      tx.set(claimRef, {
        id: claimId,
        uid: livePub.uid,
        level: milestoneLevel,
        rewardCoins,
        txId,
        claimedAt: now,
      });

      // 2. Immutable transaction record
      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: livePub.uid,
        senderName: clampStr(livePub.displayName, 40),
        recipientUid: livePub.uid,
        recipientName: clampStr(livePub.displayName, 40),
        type: 'level_reward',
        amount: rewardCoins,
        description: clampStr(`Claimed Lv.${milestoneLevel} EXP Coins Reward`, 160),
        roomId: '',
        giftId: claimId,
        createdAt: now,
      });

      // 3. Atomic credit to user's available coin wallet
      tx.update(privRef, {
        coinBalance: nextBalance,
        lastTxId: txId,
        updatedAt: now,
      });

      return { txId, rewardCoins, newBalance: nextBalance };
    });

    return result;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already been claimed') ||
        err.message.includes('Reach Lv.') ||
        err.message.includes('Invalid level'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `level_reward_claims/${claimId}`);
  }
}

export async function purchaseStoreItem(params: {
  profile: PublicProfile;
  itemType: StoreItemCategory;
  itemId: string;
  durationDays: StoreDurationDays;
  autoEquip?: boolean;
}): Promise<{ txId: string; costCoins: number; newBalance: number; expiresAtMs: number }> {
  const { profile, itemType, itemId, durationDays, autoEquip = true } = params;

  const catalogItem =
    itemType === 'frame'
      ? getStoreFrameById(itemId)
      : itemType === 'theme'
        ? getStoreThemeById(itemId)
        : getStoreEntryById(itemId);
  if (!catalogItem) {
    throw new Error('Selected Store item was not found.');
  }
  if (itemType === 'frame' && ('isPrivate' in catalogItem && catalogItem.isPrivate)) {
    throw new Error(
      'This is an Official Private Frame (Admin Grant Only) and cannot be purchased with coins.'
    );
  }

  const costCoins = Math.max(0, Math.floor(getItemPriceForDuration(catalogItem, durationDays) || 0));
  const isFreeItem = costCoins === 0;
  const itemDocId = `${profile.uid}_${itemType}_${itemId}`;
  const txId = generateSafeDocId(isFreeItem ? 'free' : 'store');
  const durationLabel = durationDays === 0 ? 'Permanent' : `${durationDays} Days`;

  try {
    const result = await runTransaction(db, async (tx) => {
      const privRef = doc(db, 'user_private', profile.uid);
      const pubRef = doc(db, 'public_profiles', profile.uid);
      const invRef = doc(db, 'store_inventory', itemDocId);

      const [privSnap, pubSnap, invSnap] = await Promise.all([
        tx.get(privRef),
        tx.get(pubRef),
        tx.get(invRef),
      ]);

      if (!privSnap.exists() || !pubSnap.exists()) {
        throw new Error('Account wallet not found.');
      }

      const livePriv = privSnap.data() as UserPrivate;
      const livePub = pubSnap.data() as PublicProfile;

      if (!isFreeItem && livePriv.coinBalance < costCoins) {
        throw new Error(
          `Insufficient DOSTI Coins. Needed ${costCoins.toLocaleString()}, available ${livePriv.coinBalance.toLocaleString()}.`
        );
      }

      const existingInv = invSnap.exists() ? (invSnap.data() as StoreInventoryItem) : null;
      const nowMs = Date.now();
      let nextExpiresAtMs = 0;
      if (durationDays === 0 || (existingInv && existingInv.expiresAtMs === 0)) {
        nextExpiresAtMs = 0; // Permanent
      } else {
        const baseMs = Math.max(nowMs, existingInv?.expiresAtMs || 0);
        nextExpiresAtMs = baseMs + durationDays * 24 * 60 * 60 * 1000;
      }

      const now = serverTimestamp();
      const nextBalance = livePriv.coinBalance - costCoins;

      if (!isFreeItem) {
        // 1. Immutable store transaction ledger (only when coins are spent)
        tx.set(doc(db, 'transactions', txId), {
          id: txId,
          senderUid: livePub.uid,
          senderName: clampStr(livePub.displayName, 40),
          recipientUid: livePub.uid,
          recipientName: clampStr(livePub.displayName, 40),
          type: 'store_purchase',
          amount: costCoins,
          description: clampStr(
            `Bought ${catalogItem.name} (${itemType === 'frame' ? 'Frame' : itemType === 'theme' ? 'Theme' : 'Vehicle'} · ${durationLabel})`,
            160
          ),
          roomId: '',
          giftId: clampStr(itemId, 64),
          createdAt: now,
        });

        // 2. Atomic coin deduction on buyer's wallet
        tx.update(privRef, {
          coinBalance: nextBalance,
          lastTxId: txId,
          updatedAt: now,
        });
      }

      // 3. Upsert Bag inventory record
      if (existingInv) {
        tx.update(invRef, {
          itemName: clampStr(catalogItem.name, 60),
          expiresAtMs: nextExpiresAtMs,
          lastTxId: txId,
          updatedAt: now,
        });
      } else {
        tx.set(invRef, {
          id: itemDocId,
          uid: livePub.uid,
          itemType,
          itemId,
          itemName: clampStr(catalogItem.name, 60),
          expiresAtMs: nextExpiresAtMs,
          lastTxId: txId,
          purchasedAt: now,
          updatedAt: now,
        });
      }

      // 4. Optionally equip immediately on user's public profile
      if (autoEquip) {
        tx.update(pubRef, {
          ...(itemType === 'frame'
            ? { avatarFrame: itemId as AvatarFrameKey }
            : itemType === 'theme'
              ? { equippedTheme: itemId }
              : { entryEffect: itemId as EntryEffectKey }),
          updatedAt: now,
        });
      }

      return { txId, costCoins, newBalance: nextBalance, expiresAtMs: nextExpiresAtMs };
    });

    return result;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient DOSTI Coins') ||
        err.message.includes('not found') ||
        err.message.includes('Admin Grant Only'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `store_inventory/${itemDocId}`);
  }
}

export async function equipBagItem(params: {
  uid: string;
  itemType: StoreItemCategory;
  itemId: AvatarFrameKey | EntryEffectKey;
}): Promise<void> {
  const { uid, itemType, itemId } = params;
  try {
    await updateDoc(doc(db, 'public_profiles', uid), {
      ...(itemType === 'frame'
        ? { avatarFrame: itemId }
        : itemType === 'theme'
          ? { equippedTheme: itemId }
          : { entryEffect: itemId }),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${uid}`);
  }
}

// ==================== ADMIN STORE & BAG MANAGEMENT ====================

export async function adminUpsertStoreCatalogItem(params: {
  id: string;
  itemType: StoreItemCategory;
  name: string;
  subtitle: string;
  arrivalPhrase: string;
  rarity: StoreRarity;
  price7d: number;
  price30d: number;
  pricePerm: number;
  accentHex: string;
  secondaryHex: string;
  artType: EntryArtType;
  customImageUrl: string;
  isActive: boolean;
  sortOrder: number;
  isPrivate?: boolean;
  exclusiveRole?: string;
  frameConfig?: FrameCustomConfig;
  medalConfig?: MedalCustomConfig;
}): Promise<string> {
  let cleanId = params.id
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 64);

  if (!cleanId) {
    throw new Error('Please enter a valid Item ID (letters, numbers, underscore).');
  }
  const isPriv = params.itemType === 'medal' ? params.isPrivate !== false : Boolean(params.isPrivate);
  if (isPriv && !cleanId.startsWith('private_')) {
    cleanId = `private_${cleanId}`.slice(0, 64);
  }

  const clampPrice = (v: number) =>
    isPriv
      ? 0
      : Math.max(0, Math.min(100_000_000_000, Math.floor(Number.isFinite(v) ? v : 0)));
  const cleanHex = (v: string, fallback: string) =>
    /^#[0-9a-fA-F]{3,8}$/.test((v || '').trim()) ? v.trim() : fallback;

  try {
    const payload: Record<string, unknown> = {
      id: cleanId,
      itemType: params.itemType,
      name: clampStr(params.name, 60) || 'Custom Luxury Item',
      subtitle: clampStr(params.subtitle, 160),
      arrivalPhrase: clampStr(
        params.itemType === 'theme'
          ? params.arrivalPhrase || 'ocean_fantasy'
          : params.arrivalPhrase || `arrived with ${params.name || 'VIP Ride'}`,
        120
      ),
      rarity: params.rarity,
      price7d: clampPrice(params.price7d),
      price30d: clampPrice(params.price30d),
      pricePerm: clampPrice(params.pricePerm),
      accentHex: cleanHex(params.accentHex, '#FACC15'),
      secondaryHex: cleanHex(params.secondaryHex, '#A855F7'),
      artType: params.artType || 'dragon',
      customImageUrl: clampStr(params.customImageUrl, 500),
      isActive: Boolean(params.isActive),
      sortOrder: Math.max(0, Math.min(10000, Math.floor(params.sortOrder || 0))),
      isPrivate: isPriv,
      exclusiveRole: clampStr(params.exclusiveRole || '', 32),
      updatedAt: serverTimestamp(),
    };
    if (params.frameConfig) {
      payload.frameConfig = sanitizeFrameCustom(params.frameConfig);
    }
    if (params.medalConfig) {
      payload.medalConfig = sanitizeMedalCustom(params.medalConfig);
    }
    await setDoc(doc(db, 'store_catalog', cleanId), payload);
    return cleanId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `store_catalog/${cleanId}`);
  }
}

export async function adminDeleteStoreCatalogItem(itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'store_catalog', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `store_catalog/${itemId}`);
  }
}

/**
 * Non-destructively syncs all missing built-in Public Frames, Vehicles, Room Themes,
 * and SVIP 1-9 Frames & Rides to Firestore without overwriting existing admin edits.
 */
export async function adminSeedDefaultStoreCatalog(): Promise<number> {
  try {
    const existingSnap = await getDocs(collection(db, 'store_catalog'));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    const now = serverTimestamp();
    let addedCount = 0;

    [...STORE_FRAMES, ...SVIP_FRAMES].forEach((f, idx) => {
      if (existingIds.has(f.id)) return;
      addedCount++;
      batch.set(doc(db, 'store_catalog', f.id), {
        id: f.id,
        itemType: 'frame',
        name: f.name,
        subtitle: f.subtitle,
        arrivalPhrase: '',
        rarity: f.rarity,
        price7d: f.price7d,
        price30d: f.price30d,
        pricePerm: f.pricePerm,
        accentHex: f.accentHex,
        secondaryHex: f.secondaryHex,
        artType: 'dragon',
        customImageUrl: f.customImageUrl || '',
        isActive: true,
        sortOrder: f.sortOrder ?? idx + 1,
        isPrivate: false,
        exclusiveRole: '',
        updatedAt: now,
      });
    });

    [...STORE_ENTRIES, ...SVIP_ENTRIES].forEach((e, idx) => {
      if (existingIds.has(e.id)) return;
      addedCount++;
      batch.set(doc(db, 'store_catalog', e.id), {
        id: e.id,
        itemType: 'entry',
        name: e.name,
        subtitle: e.subtitle,
        arrivalPhrase: e.arrivalPhrase,
        rarity: e.rarity,
        price7d: e.price7d,
        price30d: e.price30d,
        pricePerm: e.pricePerm,
        accentHex: e.accentHex,
        secondaryHex: e.secondaryHex,
        artType: e.artType,
        customImageUrl: e.customImageUrl || '',
        isActive: true,
        sortOrder: e.sortOrder ?? idx + 1,
        isPrivate: false,
        exclusiveRole: '',
        updatedAt: now,
      });
    });

    STORE_THEMES.forEach((t, idx) => {
      if (existingIds.has(t.id)) return;
      addedCount++;
      batch.set(doc(db, 'store_catalog', t.id), {
        id: t.id,
        itemType: 'theme',
        name: t.name,
        subtitle: t.subtitle,
        arrivalPhrase: t.sceneType,
        rarity: t.rarity,
        price7d: t.price7d,
        price30d: t.price30d,
        pricePerm: t.pricePerm,
        accentHex: t.accentHex,
        secondaryHex: t.secondaryHex,
        artType: 'dragon',
        customImageUrl: t.imageUrl || '',
        isActive: true,
        sortOrder: t.sortOrder ?? idx + 1,
        isPrivate: false,
        exclusiveRole: '',
        updatedAt: now,
      });
    });

    if (addedCount > 0) {
      await batch.commit();
    }
    return addedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'store_catalog/seed');
  }
}

export async function adminSeedPrivateOfficialFrames(): Promise<number> {
  const { PRIVATE_STORE_FRAMES } = await import('./storeCatalog');
  try {
    const [existingSnap, roleTagsSnap] = await Promise.all([
      getDocs(collection(db, 'store_catalog')),
      getDoc(doc(db, 'app_config', 'private_role_tags')),
    ]);
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    const now = serverTimestamp();
    let addedCount = 0;

    PRIVATE_STORE_FRAMES.forEach((f, idx) => {
      if (existingIds.has(f.id)) return;
      addedCount++;
      batch.set(doc(db, 'store_catalog', f.id), {
        id: f.id,
        itemType: 'frame',
        name: f.name,
        subtitle: f.subtitle,
        arrivalPhrase: '',
        rarity: f.rarity,
        price7d: 0,
        price30d: 0,
        pricePerm: 0,
        accentHex: f.accentHex,
        secondaryHex: f.secondaryHex,
        artType: 'dragon',
        customImageUrl: f.customImageUrl || '',
        isActive: true,
        sortOrder: f.sortOrder ?? idx + 1,
        isPrivate: true,
        exclusiveRole: f.exclusiveRole || 'Official',
        updatedAt: now,
      });
    });

    if (!roleTagsSnap.exists()) {
      addedCount++;
      batch.set(doc(db, 'app_config', 'private_role_tags'), {
        id: 'private_role_tags',
        tags: DEFAULT_PRIVATE_ROLE_TAGS,
        updatedAt: now,
      });
    }

    if (addedCount > 0) {
      await batch.commit();
    }
    return addedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'store_catalog/seed_private');
  }
}

export async function adminSavePrivateRoleTags(
  tags: PrivateRoleTagConfig[]
): Promise<PrivateRoleTagConfig[]> {
  const cleanHex = (v: string, fallback: string) =>
    /^#[0-9a-fA-F]{3,8}$/.test((v || '').trim()) ? v.trim().slice(0, 16) : fallback;

  const cleaned: PrivateRoleTagConfig[] = tags
    .slice(0, 30)
    .map((t, idx) => {
      const label = clampStr(t.label, 32);
      const rawId = (t.id || label || `tag_${idx + 1}`)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .slice(0, 48);
      return {
        id: rawId || `tag_${idx + 1}`,
        label: label || `Role ${idx + 1}`,
        accentHex: cleanHex(t.accentHex, '#FACC15'),
        secondaryHex: cleanHex(t.secondaryHex, '#10B981'),
        isActive: t.isActive !== false,
        sortOrder: Math.max(1, Math.min(100, Math.floor(Number(t.sortOrder) || idx + 1))),
      };
    })
    .filter((t) => Boolean(t.label));

  if (cleaned.length === 0) {
    throw new Error('At least 1 official role tag is required.');
  }

  try {
    await setDoc(doc(db, 'app_config', 'private_role_tags'), {
      id: 'private_role_tags',
      tags: cleaned,
      updatedAt: serverTimestamp(),
    });
    setLivePrivateRoleTags(cleaned);
    return cleaned;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'app_config/private_role_tags');
  }
}

export async function adminGrantStoreItemToUser(params: {
  targetUid: string;
  itemType: StoreItemCategory;
  itemId: string;
  itemName: string;
  durationDays: StoreDurationDays;
  equipNow?: boolean;
}): Promise<void> {
  const { targetUid, itemType, itemId, itemName, durationDays, equipNow = true } = params;
  const itemDocId = `${targetUid}_${itemType}_${itemId}`;
  const grantRefId = generateSafeDocId('admgrant');
  const now = serverTimestamp();
  const expiresAtMs =
    durationDays === 0 ? 0 : Date.now() + durationDays * 24 * 60 * 60 * 1000;

  try {
    const invRef = doc(db, 'store_inventory', itemDocId);
    const existingSnap = await getDoc(invRef);

    const batch = writeBatch(db);
    if (existingSnap.exists()) {
      batch.update(invRef, {
        itemName: clampStr(itemName, 60),
        expiresAtMs,
        lastTxId: grantRefId,
        updatedAt: now,
      });
    } else {
      batch.set(invRef, {
        id: itemDocId,
        uid: targetUid,
        itemType,
        itemId,
        itemName: clampStr(itemName, 60),
        expiresAtMs,
        lastTxId: grantRefId,
        purchasedAt: now,
        updatedAt: now,
      });
    }

    if (equipNow) {
      batch.update(doc(db, 'public_profiles', targetUid), {
        ...(itemType === 'frame'
          ? { avatarFrame: itemId }
          : itemType === 'theme'
            ? { equippedTheme: itemId }
            : { entryEffect: itemId }),
        updatedAt: now,
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `store_inventory/${itemDocId}`);
  }
}

/**
 * Send an Official Private Frame (Room Support, Official, Country Manager, etc.)
 * directly to a user's DOSTI ID number, add to their Frame Bag, optionally equip &
 * attach official role title/medal, log in private_frame_grants, and notify the user.
 */
export async function adminSendPrivateFrameById(params: {
  adminProfile: PublicProfile;
  targetProfile: PublicProfile;
  frameId: string;
  frameName: string;
  roleTag: string;
  durationDays: StoreDurationDays;
  equipNow?: boolean;
  setOfficialTitle?: boolean;
  addRoleMedal?: boolean;
  note?: string;
}): Promise<string> {
  const {
    adminProfile,
    targetProfile,
    frameId,
    frameName,
    roleTag,
    durationDays,
    equipNow = true,
    setOfficialTitle = true,
    addRoleMedal = true,
    note = '',
  } = params;

  const cleanFrameId = frameId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanFrameId) {
    throw new Error('Invalid Private Frame ID.');
  }

  const itemDocId = `${targetProfile.uid}_frame_${cleanFrameId}`;
  const grantId = generateSafeDocId('pfg');
  const notifId = generateSafeDocId('ntf');
  const now = serverTimestamp();
  const safeDuration = Math.max(0, Math.min(3650, Math.floor(Number(durationDays) || 0)));
  const expiresAtMs =
    safeDuration === 0 ? 0 : Date.now() + safeDuration * 24 * 60 * 60 * 1000;
  const durationLabel = safeDuration === 0 ? 'Permanent' : `${safeDuration} Days`;
  const cleanRole = clampStr(roleTag.trim() || 'Official', 32) || 'Official';
  const cleanFrameName = clampStr(frameName.trim() || cleanFrameId, 60) || cleanFrameId;
  const senderUid = auth.currentUser?.uid || adminProfile.uid;
  const safeAdminName = clampStr(adminProfile.displayName || 'Admin', 40) || 'Admin';

  try {
    const invRef = doc(db, 'store_inventory', itemDocId);
    const targetRef = doc(db, 'public_profiles', targetProfile.uid);
    const [existingSnap, freshTargetSnap] = await Promise.all([
      getDoc(invRef),
      getDoc(targetRef),
    ]);

    if (!freshTargetSnap.exists()) {
      throw new Error('Target user ID profile not found in database.');
    }

    const freshTarget = freshTargetSnap.data() as PublicProfile;
    const safeRecipientYariId =
      clampStr(freshTarget.yariId || targetProfile.yariId || '000000', 20) || '000000';
    const safeRecipientName =
      clampStr(freshTarget.displayName || targetProfile.displayName || 'User', 40) || 'User';
    const rawAvatar = freshTarget.avatarUrl || targetProfile.avatarUrl || '';
    const safeRecipientAvatar = rawAvatar.length <= 500 ? rawAvatar : '';

    const batch = writeBatch(db);

    // 1. Add / renew private frame in user's Frame Bag
    if (existingSnap.exists()) {
      batch.update(invRef, {
        itemName: cleanFrameName,
        expiresAtMs,
        lastTxId: grantId,
        updatedAt: now,
      });
    } else {
      batch.set(invRef, {
        id: itemDocId,
        uid: targetProfile.uid,
        itemType: 'frame',
        itemId: cleanFrameId,
        itemName: cleanFrameName,
        expiresAtMs,
        lastTxId: grantId,
        purchasedAt: now,
        updatedAt: now,
      });
    }

    // 2. Equip frame + optionally apply Official Custom Title & Medal on recipient's profile
    const profilePatch: Record<string, unknown> = {
      updatedAt: now,
    };
    if (equipNow) {
      profilePatch.avatarFrame = cleanFrameId;
    }
    if (setOfficialTitle) {
      profilePatch.customTitle = cleanRole;
    }
    if (addRoleMedal) {
      const existingMedals = Array.isArray(freshTarget.medals)
        ? freshTarget.medals.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
        : [];
      const alreadyHas = existingMedals.some(
        (m) => m.trim().toLowerCase() === cleanRole.toLowerCase()
      );
      if (!alreadyHas) {
        profilePatch.medals = [cleanRole, ...existingMedals].slice(0, 12);
      }
      if (Array.isArray(freshTarget.wornMedals)) {
        const token = `admin_medal:${cleanRole}`;
        const existingWorn = freshTarget.wornMedals.filter(
          (w) => w.trim().toLowerCase() !== token.toLowerCase()
        );
        profilePatch.wornMedals = [token, ...existingWorn].slice(0, 10);
      }
    }
    if (Object.keys(profilePatch).length > 1) {
      batch.update(targetRef, profilePatch);
    }

    // 3. Record Private Official Frame grant audit entry
    batch.set(doc(db, 'private_frame_grants', grantId), {
      id: grantId,
      frameId: cleanFrameId,
      frameName: cleanFrameName,
      roleTag: cleanRole,
      recipientUid: targetProfile.uid,
      recipientYariId: safeRecipientYariId,
      recipientName: safeRecipientName,
      recipientAvatar: safeRecipientAvatar,
      grantedByUid: senderUid,
      grantedByName: safeAdminName,
      durationDays: safeDuration,
      expiresAtMs,
      note: clampStr(note.trim() || `${cleanRole} official private frame grant`, 160),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();

    // 4. Send Official Admin Notice notification (non-blocking so grant always succeeds)
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: targetProfile.uid,
        senderUid,
        senderName: safeAdminName,
        type: 'admin_notice',
        title: clampStr(`Official ${cleanRole} Frame Received`, 80),
        body: clampStr(
          `Admin sent you the exclusive "${cleanFrameName}" (${durationLabel}) in your Frame Bag.${equipNow ? ' Equipped automatically!' : ''}`,
          240
        ),
        targetId: cleanFrameId,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal: frame, bag, title, and medal are already committed
    }

    return grantId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `private_frame_grants/${grantId}`);
  }
}

/**
 * Revoke a previously granted Private Official Frame from a user's Bag & profile.
 * Immediately strips the frame from their avatar & bag, revokes matching active grants,
 * clears official title, and removes the role medal (case-insensitive).
 */
export async function adminRevokePrivateFrameGrant(params: {
  grantId: string;
  recipientUid: string;
  frameId: string;
  clearCustomTitle?: boolean;
  removeRoleMedal?: string;
}): Promise<void> {
  const { grantId, recipientUid, frameId, clearCustomTitle = true, removeRoleMedal } = params;
  const itemDocId = `${recipientUid}_frame_${frameId}`;
  const now = serverTimestamp();

  try {
    const [invSnap, pubSnap, activeGrantsSnap] = await Promise.all([
      getDoc(doc(db, 'store_inventory', itemDocId)),
      getDoc(doc(db, 'public_profiles', recipientUid)),
      getDocs(
        query(
          collection(db, 'private_frame_grants'),
          where('recipientUid', '==', recipientUid),
          limit(50)
        )
      ).catch(() => null),
    ]);

    const batch = writeBatch(db);

    if (invSnap.exists()) {
      batch.delete(doc(db, 'store_inventory', itemDocId));
    }

    if (pubSnap.exists()) {
      const pub = pubSnap.data() as PublicProfile;
      const patch: Record<string, unknown> = { updatedAt: now };
      if (pub.avatarFrame === frameId || (pub.avatarFrame && pub.avatarFrame.startsWith('private_') && frameId.startsWith('private_'))) {
        patch.avatarFrame = 'none';
      }
      if (clearCustomTitle) {
        patch.customTitle = '';
      }
      if (removeRoleMedal && Array.isArray(pub.medals)) {
        const needle = removeRoleMedal.trim().toLowerCase();
        const filtered = pub.medals.filter((m) => m.trim().toLowerCase() !== needle);
        if (filtered.length !== pub.medals.length) {
          patch.medals = filtered;
        }
        if (Array.isArray(pub.wornMedals)) {
          const tokenNeedle = `admin_medal:${needle}`;
          const filteredWorn = pub.wornMedals.filter(
            (w) => w.trim().toLowerCase() !== tokenNeedle && w.trim().toLowerCase() !== needle
          );
          if (filteredWorn.length !== pub.wornMedals.length) {
            patch.wornMedals = filteredWorn;
          }
        }
      }
      if (Object.keys(patch).length > 1) {
        batch.update(doc(db, 'public_profiles', recipientUid), patch);
      }
    }

    // Revoke the specific grant + any other active duplicate grants for the same user & frame
    const revokedIds = new Set<string>();
    if (grantId) {
      batch.update(doc(db, 'private_frame_grants', grantId), {
        status: 'revoked',
        updatedAt: now,
      });
      revokedIds.add(grantId);
    }
    if (activeGrantsSnap) {
      for (const gDoc of activeGrantsSnap.docs) {
        const gData = gDoc.data() as { frameId?: string; status?: string };
        if (gData.frameId === frameId && gData.status === 'active' && !revokedIds.has(gDoc.id)) {
          batch.update(gDoc.ref, {
            status: 'revoked',
            updatedAt: now,
          });
          revokedIds.add(gDoc.id);
        }
      }
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `private_frame_grants/${grantId}`);
  }
}

/**
 * Instant 1-tap removal of a user's Private/Active Frame (from avatar, Frame Bag & active grants)
 * and optionally their Official Title and Medals.
 */
export async function adminStripUserFrameAndMedals(params: {
  targetUid: string;
  removeFrame?: boolean;
  removeAllMedals?: boolean;
  clearTitle?: boolean;
}): Promise<{ avatarFrame: AvatarFrameKey; customTitle: string; medals: string[] }> {
  const { targetUid, removeFrame = true, removeAllMedals = false, clearTitle = true } = params;
  const pubRef = doc(db, 'public_profiles', targetUid);
  const now = serverTimestamp();

  try {
    const [pubSnap, invSnap, grantsSnap] = await Promise.all([
      getDoc(pubRef),
      removeFrame
        ? getDocs(
            query(
              collection(db, 'store_inventory'),
              where('uid', '==', targetUid),
              limit(60)
            )
          ).catch(() => null)
        : Promise.resolve(null),
      removeFrame
        ? getDocs(
            query(
              collection(db, 'private_frame_grants'),
              where('recipientUid', '==', targetUid),
              limit(60)
            )
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    if (!pubSnap.exists()) {
      throw new Error('User profile not found.');
    }

    const pub = pubSnap.data() as PublicProfile;
    const batch = writeBatch(db);
    const activeFrameId = pub.avatarFrame && pub.avatarFrame !== 'none' ? pub.avatarFrame : '';
    const revokedRoleTags = new Set<string>();

    if (removeFrame) {
      if (invSnap) {
        for (const d of invSnap.docs) {
          const item = d.data() as StoreInventoryItem;
          if (
            item.itemType === 'frame' &&
            (item.itemId === activeFrameId || item.itemId.startsWith('private_'))
          ) {
            batch.delete(d.ref);
          }
        }
      }
      if (grantsSnap) {
        for (const gDoc of grantsSnap.docs) {
          const gData = gDoc.data() as { status?: string; roleTag?: string };
          if (gData.status === 'active') {
            batch.update(gDoc.ref, { status: 'revoked', updatedAt: now });
            if (gData.roleTag) {
              revokedRoleTags.add(gData.roleTag.trim().toLowerCase());
            }
          }
        }
      }
    }

    const currentMedals = Array.isArray(pub.medals) ? pub.medals : [];
    const nextMedals = removeAllMedals
      ? []
      : revokedRoleTags.size > 0
        ? currentMedals.filter((m) => !revokedRoleTags.has(m.trim().toLowerCase()))
        : currentMedals;
    const nextFrame: AvatarFrameKey = removeFrame ? 'none' : pub.avatarFrame || 'none';
    const nextTitle = clearTitle || removeAllMedals ? '' : pub.customTitle || '';

    const stripPatch: Record<string, unknown> = {
      avatarFrame: nextFrame,
      customTitle: nextTitle,
      medals: nextMedals,
      updatedAt: now,
    };
    if (Array.isArray(pub.wornMedals)) {
      stripPatch.wornMedals = pub.wornMedals.filter((w) => {
        const low = w.trim().toLowerCase();
        if (removeAllMedals && low.startsWith('admin_medal:')) return false;
        if (revokedRoleTags.size > 0 && low.startsWith('admin_medal:')) {
          const role = low.slice('admin_medal:'.length).trim();
          if (revokedRoleTags.has(role)) return false;
        }
        return true;
      });
    }

    batch.update(pubRef, stripPatch);

    await batch.commit();
    return { avatarFrame: nextFrame, customTitle: nextTitle, medals: nextMedals };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${targetUid}`);
    throw err;
  }
}

export async function adminRemoveUserMedals(
  targetUid: string,
  medalToRemove?: string
): Promise<string[]> {
  const pubRef = doc(db, 'public_profiles', targetUid);
  try {
    const snap = await getDoc(pubRef);
    if (!snap.exists()) {
      throw new Error('User profile not found.');
    }
    const pub = snap.data() as PublicProfile;
    const current = Array.isArray(pub.medals) ? pub.medals : [];
    const needle = medalToRemove !== undefined ? medalToRemove.trim().toLowerCase() : null;
    const nextMedals =
      needle !== null
        ? current.filter((m) => m.trim().toLowerCase() !== needle)
        : [];

    const patch: Record<string, unknown> = {
      medals: nextMedals,
      updatedAt: serverTimestamp(),
    };

    if (Array.isArray(pub.wornMedals)) {
      patch.wornMedals = pub.wornMedals.filter((w) => {
        const low = w.trim().toLowerCase();
        if (needle === null) return !low.startsWith('admin_medal:');
        return low !== `admin_medal:${needle}` && low !== needle;
      });
    }

    // Also clear customTitle immediately if removing all medals or if customTitle matches the removed medal
    if (
      needle === null ||
      (typeof pub.customTitle === 'string' &&
        pub.customTitle.trim().toLowerCase() === needle)
    ) {
      patch.customTitle = '';
    }

    await updateDoc(pubRef, patch);
    return nextMedals;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${targetUid}`);
    throw err;
  }
}

/**
 * Admin-only batch/single-user assignment of custom Private Frame, Frame Geometry/Effects,
 * Photo Crop/Zoom/Position, Featured Avatar Medal, and Custom Showcase Medals.
 */
export async function adminAssignUserCustomization(params: {
  adminProfile: PublicProfile;
  targetProfiles: PublicProfile[];
  frameId?: string;
  frameName?: string;
  equipFrame?: boolean;
  frameCustom?: FrameCustomConfig | null;
  avatarCrop?: AvatarCropConfig | null;
  medalCustom?: MedalCustomConfig | null;
  customMedals?: MedalCustomConfig[] | null;
  roleTag?: string;
  setOfficialTitle?: boolean;
  durationDays?: StoreDurationDays;
  note?: string;
}): Promise<number> {
  const {
    adminProfile,
    targetProfiles,
    frameId,
    frameName,
    equipFrame = true,
    frameCustom,
    avatarCrop,
    medalCustom,
    customMedals,
    roleTag = 'Official',
    setOfficialTitle = false,
    durationDays = 0,
    note = '',
  } = params;

  const uniqueTargets = Array.from(
    new Map(targetProfiles.map((u) => [u.uid, u])).values()
  );
  if (uniqueTargets.length === 0) {
    throw new Error('Select at least one target user to assign customization.');
  }

  const now = serverTimestamp();
  const safeDuration = Math.max(0, Math.min(3650, Math.floor(Number(durationDays) || 0)));
  const expiresAtMs =
    safeDuration === 0 ? 0 : Date.now() + safeDuration * 24 * 60 * 60 * 1000;
  const senderUid = auth.currentUser?.uid || adminProfile.uid;
  const safeAdminName = clampStr(adminProfile.displayName || 'Admin', 40) || 'Admin';
  const cleanRole = clampStr(roleTag.trim() || 'Official', 32) || 'Official';
  const cleanFrameId = frameId
    ? frameId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    : '';
  const cleanFrameName = clampStr(frameName || cleanFrameId || 'Custom Frame', 60);

  const sanitizedFrame = frameCustom === undefined
    ? undefined
    : frameCustom === null
      ? null
      : sanitizeFrameCustom(frameCustom);
  const sanitizedCrop = avatarCrop === undefined
    ? undefined
    : avatarCrop === null
      ? null
      : sanitizeAvatarCrop(avatarCrop);
  const sanitizedMedal = medalCustom === undefined
    ? undefined
    : medalCustom === null
      ? null
      : sanitizeMedalCustom(medalCustom);
  const sanitizedCustomMedals = customMedals === undefined
    ? undefined
    : customMedals === null
      ? null
      : customMedals.slice(0, 8).map((m) => sanitizeMedalCustom(m));

  const batch = writeBatch(db);
  for (const target of uniqueTargets) {
    const pubRef = doc(db, 'public_profiles', target.uid);
    const patch: Record<string, unknown> = { updatedAt: now };

    if (cleanFrameId && equipFrame) {
      patch.avatarFrame = cleanFrameId;
    }
    if (setOfficialTitle) {
      patch.customTitle = cleanRole;
    }
    if (sanitizedFrame !== undefined) {
      patch.frameCustom = sanitizedFrame === null ? deleteField() : sanitizedFrame;
    }
    if (sanitizedCrop !== undefined) {
      patch.avatarCrop = sanitizedCrop === null ? deleteField() : sanitizedCrop;
    }
    if (sanitizedMedal !== undefined) {
      patch.medalCustom = sanitizedMedal === null ? deleteField() : sanitizedMedal;
    }
    if (sanitizedCustomMedals !== undefined) {
      patch.customMedals =
        sanitizedCustomMedals === null ? deleteField() : sanitizedCustomMedals;
    }

    batch.update(pubRef, patch);

    if (cleanFrameId && cleanFrameId !== 'none') {
      const grantId = generateSafeDocId('pfg');
      const itemDocId = `${target.uid}_frame_${cleanFrameId}`;
      const invRef = doc(db, 'store_inventory', itemDocId);
      batch.set(
        invRef,
        {
          id: itemDocId,
          uid: target.uid,
          itemType: 'frame',
          itemId: cleanFrameId,
          itemName: cleanFrameName,
          expiresAtMs,
          lastTxId: grantId,
          purchasedAt: now,
          updatedAt: now,
        },
        { merge: true }
      );

      batch.set(doc(db, 'private_frame_grants', grantId), {
        id: grantId,
        frameId: cleanFrameId,
        frameName: cleanFrameName,
        roleTag: cleanRole,
        recipientUid: target.uid,
        recipientYariId: clampStr(target.yariId || '000000', 20) || '000000',
        recipientName: clampStr(target.displayName || 'User', 40) || 'User',
        recipientAvatar: clampStr(target.avatarUrl || '', 500),
        grantedByUid: senderUid,
        grantedByName: safeAdminName,
        durationDays: safeDuration,
        expiresAtMs,
        note: clampStr(note.trim() || `Custom Admin frame & medal assignment`, 160),
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  try {
    await batch.commit();
    return uniqueTargets.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'public_profiles/batch_customize');
    throw err;
  }
}

export async function adminResetUserCustomization(
  targetUid: string,
  options: {
    resetFrame?: boolean;
    resetMedal?: boolean;
    resetCrop?: boolean;
  } = { resetFrame: true, resetMedal: true, resetCrop: true }
): Promise<void> {
  const pubRef = doc(db, 'public_profiles', targetUid);
  const now = serverTimestamp();
  const patch: Record<string, unknown> = { updatedAt: now };

  if (options.resetFrame) {
    patch.avatarFrame = 'none';
    patch.frameCustom = deleteField();
    patch.customTitle = '';
  }
  if (options.resetMedal) {
    patch.medalCustom = deleteField();
    patch.customMedals = deleteField();
    patch.medals = [];
  }
  if (options.resetCrop) {
    patch.avatarCrop = deleteField();
  }

  try {
    await updateDoc(pubRef, patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${targetUid}`);
  }
}

export async function adminSetUserStoreCosmetics(params: {
  targetUid: string;
  avatarFrame?: AvatarFrameKey;
  entryEffect?: EntryEffectKey;
  equippedTheme?: string;
}): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (params.avatarFrame !== undefined) payload.avatarFrame = params.avatarFrame;
  if (params.entryEffect !== undefined) payload.entryEffect = params.entryEffect;
  if (params.equippedTheme !== undefined) payload.equippedTheme = params.equippedTheme;
  try {
    await updateDoc(doc(db, 'public_profiles', params.targetUid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${params.targetUid}`);
  }
}

export async function adminRevokeUserBagItem(itemDocId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'store_inventory', itemDocId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `store_inventory/${itemDocId}`);
  }
}

// ==================== REPORTS & ADMIN OPERATIONS ====================

export async function submitReport(params: {
  reporter: PublicProfile;
  targetType: 'user' | 'room';
  targetId: string;
  targetName: string;
  reason: ModerationReport['reason'];
  details: string;
}): Promise<void> {
  const reportId = generateSafeDocId('rep');
  const now = serverTimestamp();
  try {
    await setDoc(doc(db, 'reports', reportId), {
      id: reportId,
      reporterUid: params.reporter.uid,
      reporterName: clampStr(params.reporter.displayName, 40),
      targetType: params.targetType,
      targetId: clampStr(params.targetId, 128),
      targetName: clampStr(params.targetName, 60),
      reason: params.reason,
      details: clampStr(params.details, 500),
      status: 'open',
      resolutionNote: '',
      createdAt: now,
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function adminSetUserBan(targetUid: string, isBanned: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'public_profiles', targetUid), {
      isBanned,
      isOnline: isBanned ? false : true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${targetUid}`);
  }
}

export async function adminSetUserGlobalRole(
  targetUid: string,
  role: GlobalRole
): Promise<void> {
  const adminUid = auth.currentUser?.uid || 'system';
  const now = serverTimestamp();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'public_profiles', targetUid), {
      globalRole: role,
      updatedAt: now,
    });
    if (role === 'admin' || role === 'moderator') {
      batch.set(doc(db, 'admins', targetUid), {
        uid: targetUid,
        role,
        grantedBy: adminUid,
        createdAt: now,
      });
    } else {
      batch.delete(doc(db, 'admins', targetUid));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${targetUid}`);
  }
}

export async function adminAdjustUserCoins(params: {
  adminProfile: PublicProfile;
  targetProfile: PublicProfile;
  deltaCoins: number;
  note: string;
}): Promise<{
  txId: string;
  newBalance: number;
  actualAmount: number;
  autoUnlockedVipTier: number;
}> {
  const { adminProfile, targetProfile, deltaCoins, note } = params;
  const cleanDelta = Math.trunc(Number(deltaCoins));
  if (!Number.isFinite(cleanDelta) || cleanDelta === 0) {
    throw new Error('Enter a non-zero coin amount.');
  }
  if (Math.abs(cleanDelta) > 10000000000000) {
    throw new Error('Single transaction coin limit is 10,000,000,000,000 coins.');
  }

  const privRef = doc(db, 'user_private', targetProfile.uid);
  const pubRef = doc(db, 'public_profiles', targetProfile.uid);
  const [privSnap, pubSnap, svipCfg] = await Promise.all([
    getDoc(privRef),
    getDoc(pubRef),
    fetchLiveSvipSettings(),
  ]);

  const rawExisting = privSnap.exists() ? Number(privSnap.data().coinBalance ?? 0) : 0;
  const currentBalance =
    Number.isFinite(rawExisting) && rawExisting >= 0 ? Math.trunc(rawExisting) : 0;
  const nextBalance = Math.max(0, currentBalance + cleanDelta);
  const actualAmount = Math.abs(nextBalance - currentBalance);
  if (actualAmount === 0) {
    throw new Error('Balance cannot drop below 0.');
  }

  const txId = generateSafeDocId('tx');
  const now = serverTimestamp();
  const safeSenderName = clampStr(adminProfile.displayName, 40) || 'Admin';
  const safeRecipientName = clampStr(targetProfile.displayName, 40) || 'DOSTI User';
  const safeDescription =
    clampStr(
      note || (cleanDelta > 0 ? 'Admin virtual coin grant' : 'Admin virtual coin adjustment'),
      160
    ) || (cleanDelta > 0 ? 'Admin virtual coin grant' : 'Admin virtual coin adjustment');

  // Automatic SVIP calculation when coins are credited (uses Admin-configured thresholds)
  let autoUnlockedVipTier = 0;
  let nextMonthlyPoints = 0;
  const currentMonth = getCurrentSvipMonthKey();
  const livePub = pubSnap.exists() ? (pubSnap.data() as PublicProfile) : null;
  let nextVipTier = livePub ? Math.max(0, Math.min(9, Math.floor(livePub.vipTier || 0))) : 0;
  let nextVipExpiresAtMs = livePub ? Math.max(0, Math.floor(livePub.vipExpiresAtMs || 0)) : 0;

  if (cleanDelta > 0 && livePub) {
    const prevPoints =
      livePub.monthlyRechargeMonth === currentMonth
        ? Math.max(0, Math.floor(Number(livePub.monthlyRechargePoints) || 0))
        : 0;
    nextMonthlyPoints = prevPoints + actualAmount;
    const earnedTier = svipCfg.autoUnlockOnRecharge
      ? getAutoSvipTierForPoints(nextMonthlyPoints, svipCfg)
      : 0;
    if (earnedTier > nextVipTier) {
      autoUnlockedVipTier = earnedTier;
      nextVipTier = earnedTier;
    }
    if (earnedTier > 0) {
      const validityDays = Math.max(1, Math.min(3650, Math.floor(svipCfg.validityDays || 30)));
      const durationMs = Date.now() + validityDays * 24 * 60 * 60 * 1000;
      nextVipExpiresAtMs = Math.max(nextVipExpiresAtMs, durationMs);
    }
  }

  const gearList =
    cleanDelta > 0 && livePub && nextVipTier > 0 && svipCfg.autoGrantBagItems
      ? buildSvipGearList(nextVipTier)
      : [];
  const gearRefs = gearList.map((g) =>
    doc(db, 'store_inventory', `${targetProfile.uid}_${g.itemType}_${g.itemId}`)
  );
  const gearSnaps =
    gearRefs.length > 0 ? await Promise.all(gearRefs.map((ref) => getDoc(ref))) : [];

  const safeNotifBody = clampStr(
    autoUnlockedVipTier > 0
      ? `+${actualAmount.toLocaleString()} Coins credited! SVIP ${autoUnlockedVipTier} unlocked with Ride & Frame in your Bag!`
      : `${cleanDelta > 0 ? '+' : '-'}${actualAmount.toLocaleString()} DOSTI Coins · ${note || 'Admin adjustment'}`,
    240
  );

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'transactions', txId), {
      id: txId,
      senderUid: adminProfile.uid,
      senderName: safeSenderName,
      recipientUid: targetProfile.uid,
      recipientName: safeRecipientName,
      type: cleanDelta > 0 ? 'admin_credit' : 'admin_debit',
      amount: actualAmount,
      description: safeDescription,
      roomId: '',
      giftId: '',
      createdAt: now,
    });

    if (privSnap.exists()) {
      batch.update(privRef, {
        coinBalance: nextBalance,
        lastTxId: txId,
        updatedAt: now,
      });
    } else {
      batch.set(privRef, {
        uid: targetProfile.uid,
        email: '',
        phoneNumber: '',
        coinBalance: nextBalance,
        diamondBalance: 0,
        notificationsEnabled: true,
        lastTxId: txId,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (cleanDelta > 0 && livePub) {
      const pubPatch: Record<string, unknown> = {
        monthlyRechargePoints: nextMonthlyPoints,
        monthlyRechargeMonth: currentMonth,
        vipTier: nextVipTier,
        vipExpiresAtMs: nextVipExpiresAtMs,
        lastTxId: txId,
        updatedAt: now,
      };
      if (autoUnlockedVipTier > 0 && svipCfg.autoEquipOnUnlock) {
        pubPatch.entryEffect = `svip${nextVipTier}_ride` as EntryEffectKey;
        const currentFrame = String(livePub.avatarFrame || 'none');
        if (!currentFrame.startsWith('private_')) {
          pubPatch.avatarFrame = `svip${nextVipTier}_frame` as AvatarFrameKey;
        }
      }
      batch.update(pubRef, pubPatch);

      const grantExpiry =
        nextVipExpiresAtMs > 0
          ? nextVipExpiresAtMs
          : Date.now() + Math.max(1, svipCfg.validityDays || 30) * 24 * 60 * 60 * 1000;
      gearList.forEach((gear, idx) => {
        const invRef = gearRefs[idx];
        const invSnap = gearSnaps[idx];
        if (invSnap && invSnap.exists()) {
          const existing = invSnap.data() as StoreInventoryItem;
          batch.update(invRef, {
            itemName: clampStr(gear.itemName, 60),
            expiresAtMs:
              existing.expiresAtMs === 0
                ? 0
                : Math.max(existing.expiresAtMs || 0, grantExpiry),
            lastTxId: txId,
            updatedAt: now,
          });
        } else {
          batch.set(invRef, {
            id: `${targetProfile.uid}_${gear.itemType}_${gear.itemId}`,
            uid: targetProfile.uid,
            itemType: gear.itemType,
            itemId: gear.itemId,
            itemName: clampStr(gear.itemName, 60),
            expiresAtMs: grantExpiry,
            lastTxId: txId,
            purchasedAt: now,
            updatedAt: now,
          });
        }
      });
    }

    const notifId = generateSafeDocId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: targetProfile.uid,
      senderUid: adminProfile.uid,
      senderName: safeSenderName,
      type: 'admin_notice',
      title:
        autoUnlockedVipTier > 0
          ? `SVIP ${autoUnlockedVipTier} Unlocked Automatically!`
          : cleanDelta > 0
            ? 'Virtual Coins Credited'
            : 'Wallet Adjusted',
      body: safeNotifBody,
      targetId: txId,
      isRead: false,
      createdAt: now,
    });
    await batch.commit();
    return { txId, newBalance: nextBalance, actualAmount, autoUnlockedVipTier };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `user_private/${targetProfile.uid}`);
  }
}

export async function adminSendCoinsByIdNumber(params: {
  adminProfile: PublicProfile;
  targetIdInput: string;
  deltaCoins: number;
  note?: string;
}): Promise<{
  targetProfile: PublicProfile;
  txId: string;
  newBalance: number;
  actualAmount: number;
  autoUnlockedVipTier: number;
}> {
  const rawInput = params.targetIdInput.trim();
  if (!rawInput) {
    throw new Error('Enter a DOSTI ID number (your own ID or any user ID).');
  }
  const stripped = formatDisplayId(rawInput);
  const ownStripped = formatDisplayId(params.adminProfile.yariId);

  let targetProfile: PublicProfile | null = null;
  if (
    (stripped && ownStripped && stripped === ownStripped) ||
    rawInput.toUpperCase() === params.adminProfile.yariId.toUpperCase()
  ) {
    targetProfile = params.adminProfile;
  } else {
    targetProfile = await adminFindUserByIdNumber(rawInput);
  }

  if (!targetProfile) {
    throw new Error(`No user found with ID "${rawInput}". Check the ID number and try again.`);
  }

  const res = await adminAdjustUserCoins({
    adminProfile: params.adminProfile,
    targetProfile,
    deltaCoins: params.deltaCoins,
    note: params.note?.trim() || 'Admin instant coin credit',
  });

  return {
    targetProfile,
    ...res,
  };
}

export async function adminSetRoomStatus(roomId: string, status: RoomStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function adminDeleteRoom(roomId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `rooms/${roomId}`);
  }
}

export async function adminResolveReport(
  reportId: string,
  status: ModerationReport['status'],
  resolutionNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      resolutionNote: clampStr(resolutionNote, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

const SAFE_HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const SAFE_GIFT_URL = /^(\/api\/assets\/|\/api\/avatars\/|\/assets\/|https:\/\/).*$/;
const VALID_GIFT_CATEGORIES = new Set([
  'Gifts',
  'Customized',
  'Lucky',
  'Friend',
  'CP',
  'SVIP',
  'Country',
]);

const SAFE_GIFT_VIDEO_URL = /^(\/api\/assets\/video\/|\/assets\/|https:\/\/)/;

export async function adminUpsertGift(params: {
  id?: string;
  name: string;
  costCoins: number;
  iconKey: GiftIconKey;
  animationStyle: GiftAnimationStyle;
  isActive: boolean;
  sortOrder: number;
  category?: 'Gifts' | 'Customized' | 'Lucky' | 'Friend' | 'CP' | 'SVIP' | 'Country';
  imageUrl?: string;
  videoUrl?: string;
  durationSec?: number;
  emblem?: string;
  tag?: string;
  accentFrom?: string;
  accentTo?: string;
  customerNote?: string;
}): Promise<string> {
  const giftId = params.id || generateSafeDocId('gift');
  const trimmedUrl = (params.imageUrl || '').trim().slice(0, 512);
  const safeImageUrl = trimmedUrl && SAFE_GIFT_URL.test(trimmedUrl) ? trimmedUrl : '';
  const trimmedVideoUrl = (params.videoUrl || '').trim().slice(0, 512);
  const safeVideoUrl =
    trimmedVideoUrl && SAFE_GIFT_VIDEO_URL.test(trimmedVideoUrl) ? trimmedVideoUrl : '';
  const safeCategory =
    params.category && VALID_GIFT_CATEGORIES.has(params.category) ? params.category : 'Gifts';
  const minDuration = safeCategory === 'Customized' || Boolean(safeVideoUrl) ? 10 : 3;
  const rawDuration =
    typeof params.durationSec === 'number' && Number.isFinite(params.durationSec)
      ? Math.round(params.durationSec)
      : minDuration;
  const safeDurationSec = Math.max(minDuration, Math.min(60, rawDuration));
  const safeEmblem = clampStr(params.emblem || '', 16);
  const safeTag = clampStr(params.tag || '', 16);
  const safeAccentFrom =
    params.accentFrom && SAFE_HEX_COLOR.test(params.accentFrom) ? params.accentFrom : '#F59E0B';
  const safeAccentTo =
    params.accentTo && SAFE_HEX_COLOR.test(params.accentTo) ? params.accentTo : '#6D28D9';
  const safeCustomerNote = clampStr(params.customerNote || '', 80);

  const payload: Record<string, unknown> = {
    id: giftId,
    name: clampStr(params.name, 40),
    costCoins: Math.max(1, Math.min(10000000000, Math.floor(params.costCoins))),
    iconKey: params.iconKey,
    animationStyle: params.animationStyle,
    isActive: params.isActive,
    sortOrder: Math.max(0, Math.min(10000, Math.floor(params.sortOrder))),
    category: safeCategory,
    imageUrl: safeImageUrl,
    videoUrl: safeVideoUrl,
    durationSec: safeDurationSec,
    accentFrom: safeAccentFrom,
    accentTo: safeAccentTo,
    updatedAt: serverTimestamp(),
  };
  if (safeEmblem) payload.emblem = safeEmblem;
  if (safeTag) payload.tag = safeTag;
  if (safeCustomerNote) payload.customerNote = safeCustomerNote;

  try {
    await setDoc(doc(db, 'gifts_catalog', giftId), payload);
    return giftId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `gifts_catalog/${giftId}`);
    throw err;
  }
}

export async function adminDeleteGift(giftId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'gifts_catalog', giftId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `gifts_catalog/${giftId}`);
  }
}

export async function adminInitializeDefaultGifts(): Promise<void> {
  const defaults: Array<{
    id: string;
    name: string;
    costCoins: number;
    iconKey: GiftIconKey;
    animationStyle: GiftAnimationStyle;
    sortOrder: number;
    category: 'Gifts';
  }> = [
    { id: 'gift_rose', name: 'Velvet Rose', costCoins: 100, iconKey: 'rose', animationStyle: 'float', sortOrder: 1, category: 'Gifts' },
    { id: 'gift_mic', name: 'Golden Mic', costCoins: 10000, iconKey: 'microphone', animationStyle: 'burst', sortOrder: 2, category: 'Gifts' },
    { id: 'gift_diamond', name: 'Amethyst Gem', costCoins: 250000, iconKey: 'diamond', animationStyle: 'spotlight', sortOrder: 3, category: 'Gifts' },
    { id: 'gift_crown', name: 'Sovereign Crown', costCoins: 1000000, iconKey: 'crown', animationStyle: 'royal', sortOrder: 4, category: 'Gifts' },
    { id: 'gift_fireworks', name: 'Midnight Gala', costCoins: 5000000, iconKey: 'fireworks', animationStyle: 'burst', sortOrder: 5, category: 'Gifts' },
    { id: 'gift_castle', name: 'Imperial Palace', costCoins: 10000000, iconKey: 'castle', animationStyle: 'royal', sortOrder: 6, category: 'Gifts' },
  ];

  const now = serverTimestamp();
  try {
    const batch = writeBatch(db);
    for (const item of defaults) {
      batch.set(doc(db, 'gifts_catalog', item.id), {
        ...item,
        isActive: true,
        updatedAt: now,
      });
    }
    batch.set(doc(db, 'app_config', 'economy'), {
      id: 'economy',
      vipTierPrices: [500, 1000, 1500, 2000, 2500],
      coinPolicyNotice: 'DOSTI Coins are non-cashable virtual entertainment items with no cash withdrawal or real-money betting.',
      maintenanceMode: false,
      updatedAt: now,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'gifts_catalog');
  }
}

export async function adminInitializeCategoryGifts(
  category: 'Gifts' | 'Customized' | 'Lucky' | 'Friend' | 'CP' | 'SVIP' | 'Country',
  slots: Array<{
    id: string;
    name: string;
    costCoins: number;
    iconKey: GiftIconKey;
    animationStyle: GiftAnimationStyle;
    sortOrder: number;
    emblem?: string;
    tag?: string;
    accentFrom?: string;
    accentTo?: string;
    durationSec?: number;
    customerNote?: string;
  }>,
  existingIds: Set<string>
): Promise<number> {
  const missing = slots.filter((s) => !existingIds.has(s.id));
  if (missing.length === 0) return 0;

  const now = serverTimestamp();
  const minDur = category === 'Customized' ? 10 : 4;
  try {
    const batch = writeBatch(db);
    for (const item of missing) {
      const payload: Record<string, unknown> = {
        id: item.id,
        name: clampStr(item.name, 40),
        costCoins: Math.max(1, Math.min(10000000000, Math.floor(item.costCoins))),
        iconKey: item.iconKey,
        animationStyle: item.animationStyle,
        isActive: true,
        sortOrder: Math.max(0, Math.min(1000, Math.floor(item.sortOrder))),
        category,
        imageUrl: '',
        videoUrl: '',
        durationSec: Math.max(minDur, Math.min(60, Math.round(item.durationSec ?? minDur))),
        accentFrom:
          item.accentFrom && SAFE_HEX_COLOR.test(item.accentFrom) ? item.accentFrom : '#F59E0B',
        accentTo: item.accentTo && SAFE_HEX_COLOR.test(item.accentTo) ? item.accentTo : '#6D28D9',
        updatedAt: now,
      };
      if (item.emblem) payload.emblem = clampStr(item.emblem, 16);
      if (item.tag) payload.tag = clampStr(item.tag, 16);
      if (item.customerNote) payload.customerNote = clampStr(item.customerNote, 80);
      batch.set(doc(db, 'gifts_catalog', item.id), payload);
    }
    await batch.commit();
    return missing.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'gifts_catalog');
    throw err;
  }
}

export async function adminInitializeCustom20Slots(
  slots: Array<{
    id: string;
    name: string;
    costCoins: number;
    iconKey: GiftIconKey;
    animationStyle: GiftAnimationStyle;
    sortOrder: number;
    emblem?: string;
    tag?: string;
    accentFrom?: string;
    accentTo?: string;
    durationSec?: number;
    customerNote?: string;
  }>,
  existingIds: Set<string>
): Promise<number> {
  return adminInitializeCategoryGifts('Customized', slots, existingIds);
}

export async function fetchLeaderboard(
  metric: 'coinsSentTotal' | 'coinsReceivedTotal' | 'xp'
): Promise<PublicProfile[]> {
  try {
    const q = query(
      collection(db, 'public_profiles'),
      where('isBanned', '==', false),
      orderBy(metric, 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PublicProfile);
  } catch {
    // Fallback without composite index if index is not yet built
    try {
      const q = query(
        collection(db, 'public_profiles'),
        where('isBanned', '==', false),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as PublicProfile)
        .sort((a, b) => (b[metric] || 0) - (a[metric] || 0))
        .slice(0, 30);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'public_profiles');
    }
  }
}

// ==================== OFFICIAL VIRTUAL COIN SELLERS ====================

export function normalizeSellerCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 24);
}

export function normalizeWhatsappDigits(raw: string): string {
  return raw.replace(/[^0-9]/g, '').slice(0, 20);
}

export async function adminAssignSellerId(params: {
  adminProfile: PublicProfile;
  targetProfile: PublicProfile;
  sellerCode: string;
  badgeLabel: string;
  country: string;
  whatsappNumber?: string;
  initialCoinStock?: number;
}): Promise<void> {
  const cleanCode = normalizeSellerCode(params.sellerCode);
  if (cleanCode.length < 3) {
    throw new Error('Seller ID must be at least 3 characters (letters, digits, or hyphens).');
  }
  const cleanBadge = clampStr(params.badgeLabel || 'OFFICIAL', 24) || 'OFFICIAL';
  const cleanCountry = clampStr(params.country || params.targetProfile.country || 'India', 40) || 'India';
  const cleanWhatsapp = normalizeWhatsappDigits(params.whatsappNumber || '');
  const sellerRef = doc(db, 'sellers', params.targetProfile.uid);
  const now = serverTimestamp();

  try {
    const existingSnap = await getDoc(sellerRef);
    if (existingSnap.exists()) {
      await updateDoc(sellerRef, {
        sellerCode: cleanCode,
        badgeLabel: cleanBadge,
        displayName: clampStr(params.targetProfile.displayName, 40),
        avatarUrl: clampStr(params.targetProfile.avatarUrl, 500),
        country: cleanCountry,
        whatsappNumber: cleanWhatsapp,
        isActive: true,
        updatedAt: now,
      });
    } else {
      await setDoc(sellerRef, {
        uid: params.targetProfile.uid,
        sellerCode: cleanCode,
        badgeLabel: cleanBadge,
        displayName: clampStr(params.targetProfile.displayName, 40),
        avatarUrl: clampStr(params.targetProfile.avatarUrl, 500),
        country: cleanCountry,
        whatsappNumber: cleanWhatsapp,
        isActive: true,
        ordersCompleted: 0,
        totalCoinsTransferred: 0,
        grantedBy: params.adminProfile.uid,
        lastTxId: '',
        createdAt: now,
        updatedAt: now,
      });
    }

    const notifId = generateSafeDocId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: params.targetProfile.uid,
      senderUid: params.adminProfile.uid,
      senderName: clampStr(params.adminProfile.displayName, 40),
      type: 'admin_notice',
      title: 'Official Seller ID Activated',
      body: `Admin assigned you Seller ID ${cleanCode} (${cleanBadge}). Open Wallet to manage coin transfers.`,
      targetId: params.targetProfile.uid,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    const initialCoins = Math.floor(Number(params.initialCoinStock || 0));
    if (Number.isFinite(initialCoins) && initialCoins > 0) {
      await adminAdjustUserCoins({
        adminProfile: params.adminProfile,
        targetProfile: params.targetProfile,
        deltaCoins: initialCoins,
        note: `Initial Official Seller stock (${cleanCode})`,
      });
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Seller ID')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `sellers/${params.targetProfile.uid}`);
  }
}

export async function adminUpdateSeller(
  sellerUid: string,
  patch: Partial<{
    sellerCode: string;
    badgeLabel: string;
    country: string;
    whatsappNumber: string;
    isActive: boolean;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.sellerCode !== undefined) {
    const clean = normalizeSellerCode(patch.sellerCode);
    if (clean.length < 3) throw new Error('Seller ID must be at least 3 characters.');
    payload.sellerCode = clean;
  }
  if (patch.badgeLabel !== undefined) {
    const clean = clampStr(patch.badgeLabel, 24);
    if (!clean) throw new Error('Badge label cannot be empty.');
    payload.badgeLabel = clean;
  }
  if (patch.country !== undefined) payload.country = clampStr(patch.country, 40);
  if (patch.whatsappNumber !== undefined) {
    payload.whatsappNumber = normalizeWhatsappDigits(patch.whatsappNumber);
  }
  if (patch.isActive !== undefined) payload.isActive = patch.isActive;

  try {
    await updateDoc(doc(db, 'sellers', sellerUid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sellers/${sellerUid}`);
  }
}

export async function adminRevokeSellerId(sellerUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'sellers', sellerUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sellers/${sellerUid}`);
  }
}

export async function sellerTransferCoinsByYariId(params: {
  sellerProfile: PublicProfile;
  targetYariId: string;
  amount: number;
  note?: string;
  isAdmin?: boolean;
}): Promise<{
  txId: string;
  buyer: PublicProfile;
  amount: number;
  sellerNewBalance: number;
  wasAdminDirect?: boolean;
  autoUnlockedVipTier?: number;
}> {
  const cleanAmount = Math.floor(Number(params.amount));
  if (!Number.isFinite(cleanAmount) || cleanAmount < 1 || cleanAmount > 10000000000000) {
    throw new Error('Enter a coin amount between 1 and 10,000,000,000,000.');
  }

  const rawId = params.targetYariId.trim().toUpperCase();
  if (!rawId) {
    throw new Error('Enter the buyer ID number.');
  }
  const stripped = formatDisplayId(rawId);
  const ownStripped = formatDisplayId(params.sellerProfile.yariId);

  // Instant self-ID check: Admin can credit their own ID immediately; non-admin sellers cannot self-transfer
  const isTargetingSelf =
    (Boolean(stripped) && Boolean(ownStripped) && stripped === ownStripped) ||
    rawId === params.sellerProfile.yariId.toUpperCase();

  if (isTargetingSelf) {
    if (params.isAdmin) {
      const credit = await adminAdjustUserCoins({
        adminProfile: params.sellerProfile,
        targetProfile: params.sellerProfile,
        deltaCoins: cleanAmount,
        note: params.note?.trim() || 'Admin instant self coin credit',
      });
      return {
        txId: credit.txId,
        buyer: params.sellerProfile,
        amount: credit.actualAmount,
        sellerNewBalance: credit.newBalance,
        wasAdminDirect: true,
        autoUnlockedVipTier: credit.autoUnlockedVipTier,
      };
    }
    throw new Error('You cannot transfer coins to your own wallet.');
  }

  let buyer: PublicProfile | null = null;
  if (params.isAdmin) {
    buyer = await adminFindUserByIdNumber(rawId);
  }
  if (!buyer) {
    const candidates = Array.from(
      new Set([stripped, rawId, `YR-${stripped}`, `YARI-${stripped}`].filter(Boolean))
    );
    const snaps = await Promise.all(
      candidates.map((candidate) =>
        getDocs(
          query(
            collection(db, 'public_profiles'),
            where('isBanned', '==', false),
            where('yariId', '==', candidate),
            limit(1)
          )
        ).catch(() => null)
      )
    );
    const matchedDoc = snaps.find((s) => s && !s.empty)?.docs[0];
    buyer = matchedDoc ? (matchedDoc.data() as PublicProfile) : null;
  }

  if (!buyer) {
    throw new Error(`No user found with DOSTI ID "${params.targetYariId.trim()}".`);
  }
  if (buyer.uid === params.sellerProfile.uid) {
    if (params.isAdmin) {
      const credit = await adminAdjustUserCoins({
        adminProfile: params.sellerProfile,
        targetProfile: params.sellerProfile,
        deltaCoins: cleanAmount,
        note: params.note?.trim() || 'Admin instant self coin credit',
      });
      return {
        txId: credit.txId,
        buyer: params.sellerProfile,
        amount: credit.actualAmount,
        sellerNewBalance: credit.newBalance,
        wasAdminDirect: true,
        autoUnlockedVipTier: credit.autoUnlockedVipTier,
      };
    }
    throw new Error('You cannot transfer coins to your own wallet.');
  }
  if (buyer.isBanned && !params.isAdmin) {
    throw new Error('This account is suspended and cannot receive coins.');
  }

  // If Admin is sending coins and doesn't have enough seller stock (or prefers direct admin delivery),
  // seamlessly credit buyer immediately via adminAdjustUserCoins so fast testing never gets blocked.
  if (params.isAdmin) {
    const [sellerPrivSnap, sellerRecSnap] = await Promise.all([
      getDoc(doc(db, 'user_private', params.sellerProfile.uid)),
      getDoc(doc(db, 'sellers', params.sellerProfile.uid)),
    ]);
    const hasEnoughSellerStock =
      sellerRecSnap.exists() &&
      Boolean((sellerRecSnap.data() as CoinSeller).isActive) &&
      sellerPrivSnap.exists() &&
      Number((sellerPrivSnap.data() as UserPrivate).coinBalance || 0) >= cleanAmount;

    if (!hasEnoughSellerStock) {
      const credit = await adminAdjustUserCoins({
        adminProfile: params.sellerProfile,
        targetProfile: buyer,
        deltaCoins: cleanAmount,
        note: params.note?.trim() || `Admin instant coin credit to ID ${formatDisplayId(buyer.yariId)}`,
      });
      return {
        txId: credit.txId,
        buyer,
        amount: credit.actualAmount,
        sellerNewBalance: Number((sellerPrivSnap.data() as UserPrivate | undefined)?.coinBalance || 0),
        wasAdminDirect: true,
        autoUnlockedVipTier: credit.autoUnlockedVipTier,
      };
    }
  }

  const txId = generateSafeDocId('tx');

  try {
    const result = await runTransaction(db, async (tx) => {
      const sellerPrivateRef = doc(db, 'user_private', params.sellerProfile.uid);
      const sellerRecordRef = doc(db, 'sellers', params.sellerProfile.uid);
      const buyerPublicRef = doc(db, 'public_profiles', buyer.uid);
      const svipSettingsRef = doc(db, 'app_config', 'svip_settings');

      const [sellerPrivateSnap, sellerRecordSnap, buyerPublicSnap, svipSnap] = await Promise.all([
        tx.get(sellerPrivateRef),
        tx.get(sellerRecordRef),
        tx.get(buyerPublicRef),
        tx.get(svipSettingsRef),
      ]);

      if (!sellerRecordSnap.exists()) {
        throw new Error('You do not have an active Official Seller ID.');
      }
      const sellerRecord = sellerRecordSnap.data() as CoinSeller;
      if (!sellerRecord.isActive) {
        throw new Error('Your Seller ID is currently paused by Admin.');
      }
      if (!sellerPrivateSnap.exists()) {
        throw new Error('Seller wallet not found.');
      }

      const sellerPrivate = sellerPrivateSnap.data() as UserPrivate;
      if (sellerPrivate.coinBalance < cleanAmount) {
        throw new Error(
          `Insufficient seller coin balance. Available: ${sellerPrivate.coinBalance.toLocaleString()} coins.`
        );
      }

      const svipCfg: SvipSettings = svipSnap.exists()
        ? {
            ...DEFAULT_SVIP_SETTINGS,
            ...(svipSnap.data() as Partial<SvipSettings>),
            id: 'svip_settings',
          }
        : getLiveSvipSettings();

      // Automatic SVIP activation calculation for buyer (uses live Admin SVIP thresholds)
      const currentMonth = getCurrentSvipMonthKey();
      const liveBuyerPub = buyerPublicSnap.exists() ? (buyerPublicSnap.data() as PublicProfile) : null;
      const prevPoints =
        liveBuyerPub && liveBuyerPub.monthlyRechargeMonth === currentMonth
          ? Math.max(0, Math.floor(Number(liveBuyerPub.monthlyRechargePoints) || 0))
          : 0;
      const nextPoints = prevPoints + cleanAmount;
      const prevTier = liveBuyerPub ? Math.max(0, Math.min(9, Math.floor(liveBuyerPub.vipTier || 0))) : 0;
      const earnedTier = svipCfg.autoUnlockOnRecharge
        ? getAutoSvipTierForPoints(nextPoints, svipCfg)
        : 0;
      const nextTier = Math.max(prevTier, earnedTier);
      const autoUnlockedVipTier = nextTier > prevTier ? nextTier : 0;
      const validityDays = Math.max(1, Math.min(3650, Math.floor(svipCfg.validityDays || 30)));
      const prevExpires = liveBuyerPub ? Math.max(0, Math.floor(liveBuyerPub.vipExpiresAtMs || 0)) : 0;
      const nextExpires =
        earnedTier > 0
          ? Math.max(prevExpires, Date.now() + validityDays * 24 * 60 * 60 * 1000)
          : prevExpires;

      // Read Bag store_inventory refs strictly BEFORE any writes in the transaction
      const gearList =
        liveBuyerPub && nextTier > 0 && svipCfg.autoGrantBagItems
          ? buildSvipGearList(nextTier)
          : [];
      const gearRefs = gearList.map((g) =>
        doc(db, 'store_inventory', `${buyer.uid}_${g.itemType}_${g.itemId}`)
      );
      const gearSnaps =
        gearRefs.length > 0 ? await Promise.all(gearRefs.map((ref) => tx.get(ref))) : [];

      const now = serverTimestamp();
      const nextSellerBalance = sellerPrivate.coinBalance - cleanAmount;
      const customNote = clampStr(params.note || '', 80);
      const description =
        clampStr(
          customNote
            ? `Official Seller ${sellerRecord.sellerCode} · ${customNote}`
            : `Official Seller ${sellerRecord.sellerCode} coin transfer to ${buyer.displayName}`,
          160
        ) || 'Official Seller coin transfer';

      // 1. Immutable transaction ledger record
      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: params.sellerProfile.uid,
        senderName: clampStr(params.sellerProfile.displayName, 40) || 'Official Seller',
        recipientUid: buyer.uid,
        recipientName: clampStr(buyer.displayName, 40) || 'DOSTI User',
        type: 'seller_transfer',
        amount: cleanAmount,
        description,
        roomId: '',
        giftId: '',
        createdAt: now,
      });

      // 2. Atomic deduction on seller's own private wallet
      tx.update(sellerPrivateRef, {
        coinBalance: nextSellerBalance,
        lastTxId: txId,
        updatedAt: now,
      });

      // 3. Atomic credit on buyer's private wallet (no buyer PII read required)
      tx.update(doc(db, 'user_private', buyer.uid), {
        coinBalance: increment(cleanAmount),
        lastTxId: txId,
        updatedAt: now,
      });

      // 3b. Atomic monthly SVIP recharge points, auto-unlock & auto-equip on buyer's public profile
      if (liveBuyerPub) {
        const buyerPubPatch: Record<string, unknown> = {
          monthlyRechargePoints: nextPoints,
          monthlyRechargeMonth: currentMonth,
          vipTier: nextTier,
          vipExpiresAtMs: nextExpires,
          lastTxId: txId,
          updatedAt: now,
        };
        if (autoUnlockedVipTier > 0 && svipCfg.autoEquipOnUnlock) {
          buyerPubPatch.entryEffect = `svip${nextTier}_ride` as EntryEffectKey;
          const currentFrame = String(liveBuyerPub.avatarFrame || 'none');
          if (!currentFrame.startsWith('private_')) {
            buyerPubPatch.avatarFrame = `svip${nextTier}_frame` as AvatarFrameKey;
          }
        }
        tx.update(buyerPublicRef, buyerPubPatch);
      }

      // 3c. Auto-grant SVIP entrance rides & frames to buyer's Bag
      if (gearList.length > 0) {
        const grantExpiry =
          nextExpires > 0 ? nextExpires : Date.now() + validityDays * 24 * 60 * 60 * 1000;
        gearList.forEach((gear, idx) => {
          const invRef = gearRefs[idx];
          const invSnap = gearSnaps[idx];
          if (invSnap && invSnap.exists()) {
            const existing = invSnap.data() as StoreInventoryItem;
            tx.update(invRef, {
              itemName: clampStr(gear.itemName, 60),
              expiresAtMs:
                existing.expiresAtMs === 0
                  ? 0
                  : Math.max(existing.expiresAtMs || 0, grantExpiry),
              lastTxId: txId,
              updatedAt: now,
            });
          } else {
            tx.set(invRef, {
              id: `${buyer.uid}_${gear.itemType}_${gear.itemId}`,
              uid: buyer.uid,
              itemType: gear.itemType,
              itemId: gear.itemId,
              itemName: clampStr(gear.itemName, 60),
              expiresAtMs: grantExpiry,
              lastTxId: txId,
              purchasedAt: now,
              updatedAt: now,
            });
          }
        });
      }

      // 4. Increment seller's verified completed order & coin transfer totals
      tx.update(sellerRecordRef, {
        ordersCompleted: sellerRecord.ordersCompleted + 1,
        totalCoinsTransferred: sellerRecord.totalCoinsTransferred + cleanAmount,
        lastTxId: txId,
        updatedAt: now,
      });

      // 5. Notify buyer in real time
      const notifId = generateSafeDocId('notif');
      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: buyer.uid,
        senderUid: params.sellerProfile.uid,
        senderName: clampStr(params.sellerProfile.displayName, 40) || 'Official Seller',
        type: 'system',
        title:
          autoUnlockedVipTier > 0
            ? `Coins Received + SVIP ${autoUnlockedVipTier} Unlocked!`
            : 'Coins Received from Official Seller',
        body: clampStr(
          autoUnlockedVipTier > 0
            ? `+${cleanAmount.toLocaleString()} Coins from ${sellerRecord.displayName} (${sellerRecord.sellerCode}). SVIP ${autoUnlockedVipTier} Ride & Frame added to your Bag!`
            : `+${cleanAmount.toLocaleString()} DOSTI Coins transferred by Official Seller ${sellerRecord.displayName} (${sellerRecord.sellerCode}).`,
          240
        ),
        targetId: txId,
        isRead: false,
        createdAt: now,
      });

      return {
        txId,
        buyer,
        amount: cleanAmount,
        sellerNewBalance: nextSellerBalance,
        autoUnlockedVipTier,
      };
    });

    if (result.buyer?.invitedByUid) {
      void recordReferralActivity(result.buyer, { rechargeCoins: result.amount });
    }

    return result;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Seller ID') ||
        err.message.includes('Insufficient seller') ||
        err.message.includes('paused') ||
        err.message.includes('suspended') ||
        err.message.includes('DOSTI ID'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `transactions/${txId}`);
  }
}

// ==================== FOLLOWERS, FOLLOWING & PROFILE VISITORS ====================

export async function followUser(me: PublicProfile, target: PublicProfile): Promise<void> {
  if (!me?.uid || !target?.uid || me.uid === target.uid) return;
  const followId = `${me.uid}_${target.uid}`;
  const followRef = doc(db, 'follows', followId);
  const now = serverTimestamp();

  try {
    const existingSnap = await getDoc(followRef);
    if (existingSnap.exists()) {
      return;
    }

    const followerName = clampStr(me.displayName, 40) || 'DOSTI Member';
    const followingName = clampStr(target.displayName, 40) || 'DOSTI Member';

    await setDoc(followRef, {
      id: followId,
      followerUid: me.uid,
      followerName,
      followerAvatar: clampStr(me.avatarUrl, 500),
      followerYariId: clampStr(formatDisplayId(me.yariId), 20),
      followingUid: target.uid,
      followingName,
      followingAvatar: clampStr(target.avatarUrl, 500),
      followingYariId: clampStr(formatDisplayId(target.yariId), 20),
      createdAt: now,
    });

    try {
      const notifId = generateSafeDocId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: target.uid,
        senderUid: me.uid,
        senderName: followerName,
        type: 'system',
        title: 'New Follower',
        body: clampStr(`${followerName} (ID: ${formatDisplayId(me.yariId)}) started following you.`, 240),
        targetId: me.uid,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking follower notification
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `follows/${followId}`);
  }
}

export async function unfollowUser(myUid: string, targetUid: string): Promise<void> {
  if (myUid === targetUid) return;
  const followId = `${myUid}_${targetUid}`;
  try {
    await deleteDoc(doc(db, 'follows', followId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `follows/${followId}`);
  }
}

export async function recordProfileVisit(
  visitor: PublicProfile,
  target: PublicProfile
): Promise<void> {
  if (!visitor?.uid || !target?.uid || visitor.uid === target.uid) return;
  const visitId = `${target.uid}_${visitor.uid}`;
  const ref = doc(db, 'profile_visits', visitId);
  const now = serverTimestamp();

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        visitorName: clampStr(visitor.displayName, 40),
        visitorAvatar: clampStr(visitor.avatarUrl, 500),
        visitorYariId: clampStr(formatDisplayId(visitor.yariId), 20),
        visitorVipTier: Math.max(0, Math.min(9, Math.floor(visitor.vipTier || 0))),
        visitCount: increment(1),
        visitedAt: now,
      });
    } else {
      await setDoc(ref, {
        id: visitId,
        targetUid: target.uid,
        visitorUid: visitor.uid,
        visitorName: clampStr(visitor.displayName, 40),
        visitorAvatar: clampStr(visitor.avatarUrl, 500),
        visitorYariId: clampStr(formatDisplayId(visitor.yariId), 20),
        visitorVipTier: Math.max(0, Math.min(9, Math.floor(visitor.vipTier || 0))),
        visitCount: 1,
        visitedAt: now,
      });
    }
  } catch {
    // Non-blocking profile visit telemetry
  }
}

// ==================== INSTANT ID SEARCH (USERS & ROOMS) ====================

export async function searchUsersByIdNumber(
  rawInput: string,
  options?: { isAdmin?: boolean }
): Promise<PublicProfile[]> {
  const trimmed = rawInput.trim();
  const digits = trimmed.replace(/[^0-9]/g, '').slice(0, 20);
  if (!digits) return [];

  const rawUpper = trimmed.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
  const candidates = Array.from(
    new Set([digits, rawUpper, `YR-${digits}`, `YARI-${digits}`].filter(Boolean))
  );

  const snaps = await Promise.all(
    candidates.map((candidate) => {
      const q = options?.isAdmin
        ? query(collection(db, 'public_profiles'), where('yariId', '==', candidate), limit(5))
        : query(
            collection(db, 'public_profiles'),
            where('isBanned', '==', false),
            where('yariId', '==', candidate),
            limit(5)
          );
      return getDocs(q).catch(() => null);
    })
  );

  const byUid = new Map<string, PublicProfile>();
  for (const snap of snaps) {
    if (!snap) continue;
    for (const d of snap.docs) {
      const u = d.data() as PublicProfile;
      byUid.set(u.uid, u);
    }
  }
  return Array.from(byUid.values());
}

export async function searchActiveRoomsByNumber(rawInput: string): Promise<VoiceRoom[]> {
  const digits = rawInput.trim().replace(/[^0-9]/g, '').slice(0, 20);
  if (!digits) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'rooms'),
        where('status', '==', 'active'),
        where('roomNumber', '==', digits),
        limit(5)
      )
    );
    return snap.docs.map((d) => d.data() as VoiceRoom);
  } catch {
    return [];
  }
}

// ==================== ADMIN ID MODIFIER & CUSTOMIZATION ("ATTACH ANYTHING") ====================

export async function adminFindUserByIdNumber(idInput: string): Promise<PublicProfile | null> {
  const matches = await searchUsersByIdNumber(idInput, { isAdmin: true });
  return matches[0] || null;
}

async function assertUniqueUserIdNumber(cleanDigits: string, excludeUid: string): Promise<void> {
  const candidates = Array.from(
    new Set([cleanDigits, `YR-${cleanDigits}`, `YARI-${cleanDigits}`])
  );
  for (const candidate of candidates) {
    const snap = await getDocs(
      query(collection(db, 'public_profiles'), where('yariId', '==', candidate), limit(2))
    );
    const conflict = snap.docs.find((d) => d.id !== excludeUid);
    if (conflict) {
      const owner = conflict.data() as PublicProfile;
      throw new Error(
        `ID number ${cleanDigits} is already in use by ${owner.displayName}. Choose another number.`
      );
    }
  }
}

async function syncOwnerRoomsToIdNumber(ownerUid: string, cleanDigits: string): Promise<void> {
  try {
    const roomIdsToUpdate = new Set<string>();
    const deterministicRef = doc(db, 'rooms', `room_${ownerUid}`);
    const deterministicSnap = await getDoc(deterministicRef);
    if (deterministicSnap.exists()) {
      roomIdsToUpdate.add(deterministicRef.id);
    }
    const ownedSnap = await getDocs(
      query(collection(db, 'rooms'), where('hostId', '==', ownerUid), limit(5))
    );
    ownedSnap.docs.forEach((d) => roomIdsToUpdate.add(d.id));

    for (const rId of roomIdsToUpdate) {
      await updateDoc(doc(db, 'rooms', rId), {
        roomNumber: cleanDigits,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-fatal if user has no room yet
  }
}

export async function adminUpdateUserIdNumber(
  targetUid: string,
  newIdNumber: string
): Promise<string> {
  const cleanDigits = newIdNumber.trim().replace(/[^0-9]/g, '').slice(0, 20);
  if (cleanDigits.length < 1) {
    throw new Error('Enter a valid ID number (1 to 20 digits, e.g. 777 or 334433).');
  }
  await assertUniqueUserIdNumber(cleanDigits, targetUid);
  try {
    await updateDoc(doc(db, 'public_profiles', targetUid), {
      yariId: cleanDigits,
      updatedAt: serverTimestamp(),
    });
    // Keep the owner's Voice Room ID identical to their User ID
    await syncOwnerRoomsToIdNumber(targetUid, cleanDigits);
    return cleanDigits;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${targetUid}`);
  }
}

export async function adminUpdateRoomNumber(
  roomId: string,
  newRoomNumber: string
): Promise<string> {
  const cleanDigits = newRoomNumber.trim().replace(/[^0-9]/g, '').slice(0, 20);
  if (cleanDigits.length < 1) {
    throw new Error('Enter a valid Room / Owner ID number (1 to 20 digits).');
  }
  const roomSnap = await getDoc(doc(db, 'rooms', roomId));
  if (!roomSnap.exists()) {
    throw new Error('Voice room not found.');
  }
  const roomData = roomSnap.data() as VoiceRoom;

  const existingSnap = await getDocs(
    query(collection(db, 'rooms'), where('roomNumber', '==', cleanDigits), limit(2))
  );
  const conflict = existingSnap.docs.find((d) => d.id !== roomId);
  if (conflict) {
    const room = conflict.data() as VoiceRoom;
    throw new Error(`Room ID ${cleanDigits} is already used by "${room.title}".`);
  }
  // Ensure the owner's User ID is also unique before syncing both together
  await assertUniqueUserIdNumber(cleanDigits, roomData.hostId);

  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      roomNumber: cleanDigits,
      updatedAt: serverTimestamp(),
    });
    // Sync Owner's User ID so Room ID and Owner ID are always identical
    await updateDoc(doc(db, 'public_profiles', roomData.hostId), {
      yariId: cleanDigits,
      updatedAt: serverTimestamp(),
    });
    return cleanDigits;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function adminCustomizeUserProfile(
  targetUid: string,
  patch: {
    yariId?: string;
    displayName?: string;
    level?: number;
    xp?: number;
    vipTier?: number;
    vipDays?: number;
    avatarFrame?: AvatarFrameKey;
    familyName?: string;
    familyLevel?: number;
    medals?: string[];
    customTitle?: string;
    cpPartnerName?: string;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.yariId !== undefined) {
    const cleanDigits = patch.yariId.trim().replace(/[^0-9]/g, '').slice(0, 20);
    if (cleanDigits.length < 1) {
      throw new Error('ID number must be 1 to 20 digits (numbers only).');
    }
    await assertUniqueUserIdNumber(cleanDigits, targetUid);
    payload.yariId = cleanDigits;
  }

  if (patch.displayName !== undefined) {
    const cleanName = clampStr(patch.displayName, 40);
    if (cleanName.length < 2) {
      throw new Error('Display name must be at least 2 characters.');
    }
    payload.displayName = cleanName;
  }

  if (patch.level !== undefined) {
    const safeLevel = Math.max(1, Math.min(200, Math.floor(Number(patch.level) || 1)));
    payload.level = safeLevel;
    if (patch.xp === undefined) {
      payload.xp = getTotalExpForLevel(safeLevel);
    }
  }

  if (patch.xp !== undefined) {
    payload.xp = Math.max(0, Math.floor(Number(patch.xp) || 0));
  }

  let grantedVipTier = 0;
  let grantedVipExpiresAtMs = 0;

  if (patch.vipTier !== undefined) {
    const safeTier = Math.max(0, Math.min(9, Math.floor(Number(patch.vipTier) || 0)));
    payload.vipTier = safeTier;
    const days = Math.max(1, Math.min(3650, Math.floor(Number(patch.vipDays ?? 30) || 30)));
    grantedVipExpiresAtMs = safeTier > 0 ? Date.now() + days * 24 * 60 * 60 * 1000 : 0;
    payload.vipExpiresAtMs = grantedVipExpiresAtMs;
    grantedVipTier = safeTier;
  }

  if (patch.avatarFrame !== undefined) {
    payload.avatarFrame = patch.avatarFrame;
  }

  if (patch.familyName !== undefined) {
    payload.familyName = clampStr(patch.familyName, 32);
  }

  if (patch.familyLevel !== undefined) {
    payload.familyLevel = Math.max(0, Math.min(99, Math.floor(Number(patch.familyLevel) || 0)));
  }

  if (patch.medals !== undefined) {
    payload.medals = patch.medals
      .map((m) => clampStr(m, 24))
      .filter((m) => m.length > 0)
      .slice(0, 12);
  }

  if (patch.customTitle !== undefined) {
    payload.customTitle = clampStr(patch.customTitle, 32);
  }

  if (patch.cpPartnerName !== undefined) {
    payload.cpPartnerName = clampStr(patch.cpPartnerName, 40);
  }

  try {
    if (patch.vipTier !== undefined && grantedVipTier > 0) {
      const targetSnap = await getDoc(doc(db, 'public_profiles', targetUid));
      const curProfile = targetSnap.exists() ? (targetSnap.data() as PublicProfile) : null;
      const curFrame = String(curProfile?.avatarFrame || 'none');
      payload.entryEffect = `svip${grantedVipTier}_ride` as EntryEffectKey;
      if (patch.avatarFrame === undefined && !curFrame.startsWith('private_')) {
        payload.avatarFrame = `svip${grantedVipTier}_frame` as AvatarFrameKey;
      }

      const gearList = buildSvipGearList(grantedVipTier);
      const gearRefs = gearList.map((g) =>
        doc(db, 'store_inventory', `${targetUid}_${g.itemType}_${g.itemId}`)
      );
      const gearSnaps = await Promise.all(gearRefs.map((r) => getDoc(r)));
      const now = serverTimestamp();
      const grantTxId = generateSafeDocId('svip');
      const batch = writeBatch(db);
      batch.update(doc(db, 'public_profiles', targetUid), payload);
      gearList.forEach((gear, idx) => {
        const invRef = gearRefs[idx];
        const invSnap = gearSnaps[idx];
        if (invSnap.exists()) {
          const existing = invSnap.data() as StoreInventoryItem;
          batch.update(invRef, {
            itemName: clampStr(gear.itemName, 60),
            expiresAtMs:
              existing.expiresAtMs === 0
                ? 0
                : Math.max(existing.expiresAtMs || 0, grantedVipExpiresAtMs),
            lastTxId: grantTxId,
            updatedAt: now,
          });
        } else {
          batch.set(invRef, {
            id: `${targetUid}_${gear.itemType}_${gear.itemId}`,
            uid: targetUid,
            itemType: gear.itemType,
            itemId: gear.itemId,
            itemName: clampStr(gear.itemName, 60),
            expiresAtMs: grantedVipExpiresAtMs,
            lastTxId: grantTxId,
            purchasedAt: now,
            updatedAt: now,
          });
        }
      });
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'public_profiles', targetUid), payload);
    }
    if (typeof payload.yariId === 'string') {
      await syncOwnerRoomsToIdNumber(targetUid, payload.yariId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${targetUid}`);
  }
}

export async function adminAdjustUserDiamonds(params: {
  adminProfile: PublicProfile;
  targetProfile: PublicProfile;
  deltaDiamonds: number;
  note: string;
}): Promise<void> {
  const { adminProfile, targetProfile, deltaDiamonds, note } = params;
  if (!Number.isFinite(deltaDiamonds) || deltaDiamonds === 0) {
    throw new Error('Enter a non-zero diamond amount.');
  }
  const privRef = doc(db, 'user_private', targetProfile.uid);
  const privSnap = await getDoc(privRef);
  if (!privSnap.exists()) {
    throw new Error('Target user wallet not found.');
  }
  const current = Number(privSnap.data().diamondBalance || 0);
  const next = Math.max(0, current + Math.trunc(deltaDiamonds));
  const actual = Math.abs(next - current);
  if (actual === 0) {
    throw new Error('Diamond balance cannot drop below 0.');
  }

  const now = serverTimestamp();
  try {
    const batch = writeBatch(db);
    batch.update(privRef, {
      diamondBalance: next,
      updatedAt: now,
    });
    const notifId = generateSafeDocId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: targetProfile.uid,
      senderUid: adminProfile.uid,
      senderName: clampStr(adminProfile.displayName, 40),
      type: 'admin_notice',
      title: deltaDiamonds > 0 ? 'Diamonds Credited by Admin' : 'Diamonds Adjusted',
      body: `${deltaDiamonds > 0 ? '+' : '-'}${actual.toLocaleString()} Diamonds · ${note || 'Admin update'}`,
      targetId: targetProfile.uid,
      isRead: false,
      createdAt: now,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `user_private/${targetProfile.uid}`);
  }
}

export async function adminSaveSiteCustomization(
  config: Omit<SiteCustomization, 'id' | 'updatedAt'>
): Promise<void> {
  try {
    await setDoc(doc(db, 'app_config', 'site_customization'), {
      id: 'site_customization',
      homeBannerEnabled: Boolean(config.homeBannerEnabled),
      homeBannerTitle: clampStr(config.homeBannerTitle, 80),
      homeBannerSubtitle: clampStr(config.homeBannerSubtitle, 160),
      homeBannerImageUrl: clampStr(config.homeBannerImageUrl, 500),
      announcementText: clampStr(config.announcementText, 200),
      profileEventEnabled: Boolean(config.profileEventEnabled),
      profileEventLabel: clampStr(config.profileEventLabel || 'Recharge Event', 32),
      profileEventTarget: config.profileEventTarget || 'wallet',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'app_config/site_customization');
  }
}

export async function adminSavePromoBanner(input: {
  id?: string;
  category: PromoBannerCategory;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  themeKey: PromoBannerTheme;
  placement: PromoBannerPlacement;
  actionType: PromoBannerAction;
  contactWhatsapp: string;
  contactYariId: string;
  contactDetails: string;
  targetRoomNumber: string;
  sortOrder: number;
  isActive: boolean;
}): Promise<string> {
  const isEdit = Boolean(input.id && input.id.trim().length > 0);
  const bannerId = isEdit
    ? input.id!.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    : generateSafeDocId('patti');
  const now = serverTimestamp();

  const payload = {
    category: input.category,
    badge: clampStr(input.badge.trim() || 'OFFICIAL', 28),
    title: clampStr(input.title.trim(), 80),
    subtitle: clampStr(input.subtitle.trim(), 160),
    ctaLabel: clampStr(input.ctaLabel.trim() || 'Apply Now', 28),
    imageUrl: clampStr(input.imageUrl.trim(), 500),
    themeKey: input.themeKey,
    placement: input.placement,
    actionType: input.actionType,
    contactWhatsapp: clampStr(input.contactWhatsapp.trim(), 32),
    contactYariId: clampStr(input.contactYariId.trim(), 32),
    contactDetails: clampStr(input.contactDetails.trim(), 400),
    targetRoomNumber: clampStr(input.targetRoomNumber.trim().replace(/[^0-9]/g, ''), 20),
    sortOrder: Math.max(0, Math.min(999, Math.floor(Number(input.sortOrder) || 0))),
    isActive: Boolean(input.isActive),
    updatedAt: now,
  };

  if (!payload.title) {
    throw new Error('Banner headline title is required.');
  }

  try {
    const ref = doc(db, 'promo_banners', bannerId);
    if (isEdit) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        id: bannerId,
        ...payload,
        createdAt: now,
      });
    }
    return bannerId;
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, `promo_banners/${bannerId}`);
    throw err;
  }
}

export async function adminTogglePromoBanner(
  bannerId: string,
  isActive: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'promo_banners', bannerId), {
      isActive: Boolean(isActive),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `promo_banners/${bannerId}`);
  }
}

export async function adminDeletePromoBanner(bannerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'promo_banners', bannerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `promo_banners/${bannerId}`);
  }
}

export function sortPromoBanners(list: PromoBanner[]): PromoBanner[] {
  return [...list].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0);
  });
}

function clampRocketCoin(val: number, min: number, max: number): number {
  const n = Math.floor(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

export async function adminSaveRocketSettings(
  input: Omit<RocketSettings, 'id' | 'updatedAt'>
): Promise<void> {
  const lv1Min = clampRocketCoin(input.lv1MinClaim, 1_000, 500_000_000);
  const lv2Min = clampRocketCoin(input.lv2MinClaim, 1_000, 500_000_000);
  const lv3Min = clampRocketCoin(input.lv3MinClaim, 1_000, 500_000_000);
  const lv4Min = clampRocketCoin(input.lv4MinClaim, 1_000, 500_000_000);
  const lv5Min = clampRocketCoin(input.lv5MinClaim, 1_000, 500_000_000);

  const payload = {
    id: 'rocket_settings' as const,
    enabled: Boolean(input.enabled),
    activeDurationSec: clampRocketCoin(input.activeDurationSec, 5, 1800),
    lv1Name: clampStr(input.lv1Name.trim() || DEFAULT_ROCKET_SETTINGS.lv1Name, 32),
    lv1Target: clampRocketCoin(input.lv1Target, 1_000, 100_000_000_000),
    lv1LootPool: clampRocketCoin(input.lv1LootPool, 1_000, 100_000_000_000),
    lv1MinClaim: lv1Min,
    lv1MaxClaim: Math.max(lv1Min, clampRocketCoin(input.lv1MaxClaim, 1_000, 500_000_000)),
    lv2Name: clampStr(input.lv2Name.trim() || DEFAULT_ROCKET_SETTINGS.lv2Name, 32),
    lv2Target: clampRocketCoin(input.lv2Target, 1_000, 100_000_000_000),
    lv2LootPool: clampRocketCoin(input.lv2LootPool, 1_000, 100_000_000_000),
    lv2MinClaim: lv2Min,
    lv2MaxClaim: Math.max(lv2Min, clampRocketCoin(input.lv2MaxClaim, 1_000, 500_000_000)),
    lv3Name: clampStr(input.lv3Name.trim() || DEFAULT_ROCKET_SETTINGS.lv3Name, 32),
    lv3Target: clampRocketCoin(input.lv3Target, 1_000, 100_000_000_000),
    lv3LootPool: clampRocketCoin(input.lv3LootPool, 1_000, 100_000_000_000),
    lv3MinClaim: lv3Min,
    lv3MaxClaim: Math.max(lv3Min, clampRocketCoin(input.lv3MaxClaim, 1_000, 500_000_000)),
    lv4Name: clampStr(input.lv4Name.trim() || DEFAULT_ROCKET_SETTINGS.lv4Name, 32),
    lv4Target: clampRocketCoin(input.lv4Target, 1_000, 100_000_000_000),
    lv4LootPool: clampRocketCoin(input.lv4LootPool, 1_000, 100_000_000_000),
    lv4MinClaim: lv4Min,
    lv4MaxClaim: Math.max(lv4Min, clampRocketCoin(input.lv4MaxClaim, 1_000, 500_000_000)),
    lv5Name: clampStr(input.lv5Name.trim() || DEFAULT_ROCKET_SETTINGS.lv5Name, 32),
    lv5Target: clampRocketCoin(input.lv5Target, 1_000, 100_000_000_000),
    lv5LootPool: clampRocketCoin(input.lv5LootPool, 1_000, 100_000_000_000),
    lv5MinClaim: lv5Min,
    lv5MaxClaim: Math.max(lv5Min, clampRocketCoin(input.lv5MaxClaim, 1_000, 500_000_000)),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'app_config', 'rocket_settings'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'app_config/rocket_settings');
    throw err;
  }
}

export async function adminAdjustRoomRocket(params: {
  adminProfile: PublicProfile;
  roomId: string;
  roomTitle: string;
  roomNumber: string;
  rocketLevel: 1 | 2 | 3 | 4 | 5;
  action: 'set_fuel' | 'force_launch' | 'reset';
  fuelCoins?: number;
  settings?: Partial<RocketSettings> | null;
}): Promise<void> {
  const { adminProfile, roomId, roomTitle, roomNumber, rocketLevel, action, settings } = params;
  const cfg = getRocketLevelConfig(rocketLevel, settings);
  const durationMs = Math.max(5, Math.min(1800, settings?.activeDurationSec ?? 10)) * 1000;
  const rocketRef = doc(db, 'rocket_events', roomId);

  try {
    const snap = await getDoc(rocketRef);
    const existing = snap.exists() ? (snap.data() as RocketEvent) : null;
    const prevLaunchCount = existing?.launchCount ?? 0;
    const now = serverTimestamp();
    const nowMs = Date.now();
    const safeTitle = clampStr(roomTitle || existing?.roomTitle || 'DOSTI Voice Room', 60);
    const safeRoomNo = clampStr(roomNumber || existing?.roomNumber || '100001', 20);
    const adminTxId = generateSafeDocId('admrkt');

    if (action === 'reset') {
      await setDoc(rocketRef, {
        id: roomId,
        roomId,
        roomTitle: safeTitle,
        roomNumber: safeRoomNo,
        rocketLevel: cfg.level,
        fuelCoins: 0,
        targetCoins: cfg.targetCoins,
        status: 'charging',
        launchCount: prevLaunchCount,
        currentLaunchId: existing?.currentLaunchId || '',
        lootPoolTotal: 0,
        lootPoolRemaining: 0,
        lootClaimsCount: 0,
        lastLauncherName: clampStr(adminProfile.displayName, 40),
        lastLauncherAvatar: clampStr(adminProfile.avatarUrl, 500),
        lastTxId: adminTxId,
        launchedAtMs: existing?.launchedAtMs || 0,
        endsAtMs: 0,
        contributors: [],
        updatedAt: now,
      });
      return;
    }

    const desiredFuel = clampRocketCoin(params.fuelCoins ?? 0, 0, cfg.targetCoins);
    const shouldLaunch = action === 'force_launch' || desiredFuel >= cfg.targetCoins;
    const preservedContributors = Array.isArray(existing?.contributors)
      ? existing.contributors.slice(0, 20)
      : [];

    if (shouldLaunch) {
      const nextLaunchCount = prevLaunchCount + 1;
      const launchId = makeSafeLaunchId(roomId, nextLaunchCount);
      const batch = writeBatch(db);
      batch.set(rocketRef, {
        id: roomId,
        roomId,
        roomTitle: safeTitle,
        roomNumber: safeRoomNo,
        rocketLevel: cfg.level,
        fuelCoins: cfg.targetCoins,
        targetCoins: cfg.targetCoins,
        status: 'launched',
        launchCount: nextLaunchCount,
        currentLaunchId: launchId,
        lootPoolTotal: cfg.lootPool,
        lootPoolRemaining: cfg.lootPool,
        lootClaimsCount: 0,
        lastLauncherName: clampStr(adminProfile.displayName, 40),
        lastLauncherAvatar: clampStr(adminProfile.avatarUrl, 500),
        lastTxId: adminTxId,
        launchedAtMs: nowMs,
        endsAtMs: nowMs + durationMs,
        contributors: preservedContributors,
        updatedAt: now,
      });

      const msgId = generateSafeDocId('msg');
      batch.set(doc(db, 'rooms', roomId, 'messages', msgId), {
        id: msgId,
        roomId,
        senderId: adminProfile.uid,
        senderName: clampStr(adminProfile.displayName, 40),
        senderVipTier: adminProfile.vipTier,
        type: 'system',
        text: clampStr(
          `🚀 ADMIN BLAST-OFF! Lv.${cfg.level} ${cfg.name} Rocket launched! ${cfg.lootPool.toLocaleString()} Coin Loot Rain is LIVE!`,
          400
        ),
        giftId: '',
        giftName: '',
        giftCoins: 0,
        recipientName: '',
        createdAt: now,
      });
      await batch.commit();
    } else {
      await setDoc(rocketRef, {
        id: roomId,
        roomId,
        roomTitle: safeTitle,
        roomNumber: safeRoomNo,
        rocketLevel: cfg.level,
        fuelCoins: desiredFuel,
        targetCoins: cfg.targetCoins,
        status: 'charging',
        launchCount: prevLaunchCount,
        currentLaunchId: existing?.currentLaunchId || '',
        lootPoolTotal: 0,
        lootPoolRemaining: 0,
        lootClaimsCount: 0,
        lastLauncherName: clampStr(adminProfile.displayName, 40),
        lastLauncherAvatar: clampStr(adminProfile.avatarUrl, 500),
        lastTxId: adminTxId,
        launchedAtMs: existing?.launchedAtMs || 0,
        endsAtMs: 0,
        contributors: preservedContributors,
        updatedAt: now,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rocket_events/${roomId}`);
    throw err;
  }
}

// ==================== DYNAMIC COIN RATE & RECHARGE PACKAGES ====================

export const DEFAULT_COIN_RATE_SETTINGS: Omit<CoinRateSettings, 'id' | 'updatedAt'> = {
  currencySymbol: '₹',
  basePriceInr: 100,
  coinsPerBase: 10_000_000,
  sellerBonusPercent: 10,
  rateHeadline: 'Official DOSTI Coin Rate · ₹100 = 10M · ₹800 (80M) = Auto SVIP 1',
  p1Inr: 100,
  p1Coins: 10_000_000,
  p1SellerCoins: 11_000_000,
  p1Tag: 'Starter',
  p2Inr: 300,
  p2Coins: 30_000_000,
  p2SellerCoins: 33_000_000,
  p2Tag: '',
  p3Inr: 500,
  p3Coins: 50_000_000,
  p3SellerCoins: 55_000_000,
  p3Tag: 'Popular',
  p4Inr: 800,
  p4Coins: 80_000_000,
  p4SellerCoins: 88_000_000,
  p4Tag: 'SVIP 1 Auto',
  p5Inr: 2000,
  p5Coins: 200_000_000,
  p5SellerCoins: 220_000_000,
  p5Tag: 'VIP Bulk',
};

function trimTrailingZeros(val: number, maxDecimals = 2): string {
  const fixed = val.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, '');
}

export function formatIndianCoinLabel(coins: number): string {
  const safe = Math.max(0, Math.floor(Number(coins) || 0));
  if (safe >= 10_000_000) {
    return `${trimTrailingZeros(safe / 10_000_000, 2)} Cr`;
  }
  if (safe >= 1_000_000) {
    return `${trimTrailingZeros(safe / 1_000_000, 2)}M`;
  }
  if (safe >= 100_000) {
    return `${trimTrailingZeros(safe / 100_000, 2)}L`;
  }
  if (safe >= 1_000) {
    return `${trimTrailingZeros(safe / 1_000, 1)}K`;
  }
  return safe.toLocaleString();
}

export function formatCompactMillionLabel(coins: number): string {
  const safe = Math.max(0, Math.floor(Number(coins) || 0));
  if (safe >= 1_000_000_000) {
    return `${trimTrailingZeros(safe / 1_000_000_000, 2)}B`;
  }
  if (safe >= 1_000_000) {
    return `${trimTrailingZeros(safe / 1_000_000, 2)}M`;
  }
  if (safe >= 1_000) {
    return `${trimTrailingZeros(safe / 1_000, 1)}K`;
  }
  return safe.toLocaleString();
}

export function buildCoinRatePackages(
  settings?: Partial<CoinRateSettings> | null
): CoinRatePackage[] {
  const cfg = { ...DEFAULT_COIN_RATE_SETTINGS, ...(settings || {}) };
  const rawPacks = [
    {
      id: 'pack_1',
      inr: cfg.p1Inr,
      coins: cfg.p1Coins,
      sellerBonusCoins: Math.max(cfg.p1Coins, cfg.p1SellerCoins),
      tag: cfg.p1Tag,
    },
    {
      id: 'pack_2',
      inr: cfg.p2Inr,
      coins: cfg.p2Coins,
      sellerBonusCoins: Math.max(cfg.p2Coins, cfg.p2SellerCoins),
      tag: cfg.p2Tag,
    },
    {
      id: 'pack_3',
      inr: cfg.p3Inr,
      coins: cfg.p3Coins,
      sellerBonusCoins: Math.max(cfg.p3Coins, cfg.p3SellerCoins),
      tag: cfg.p3Tag,
    },
    {
      id: 'pack_4',
      inr: cfg.p4Inr,
      coins: cfg.p4Coins,
      sellerBonusCoins: Math.max(cfg.p4Coins, cfg.p4SellerCoins),
      tag: cfg.p4Tag,
    },
    {
      id: 'pack_5',
      inr: cfg.p5Inr,
      coins: cfg.p5Coins,
      sellerBonusCoins: Math.max(cfg.p5Coins, cfg.p5SellerCoins),
      tag: cfg.p5Tag,
    },
  ];

  return rawPacks.map((p) => ({
    id: p.id,
    inr: Math.max(1, Math.floor(Number(p.inr) || 1)),
    coins: Math.max(100, Math.floor(Number(p.coins) || 100)),
    sellerBonusCoins: Math.max(
      Math.max(100, Math.floor(Number(p.coins) || 100)),
      Math.floor(Number(p.sellerBonusCoins) || 100)
    ),
    shortLabel: formatIndianCoinLabel(p.coins),
    tag: p.tag?.trim() ? p.tag.trim() : undefined,
  }));
}

function clampCoinRateNum(val: number, min: number, max: number): number {
  const n = Math.floor(Number(val) || 0);
  return Math.max(min, Math.min(max, n));
}

export async function adminSaveCoinRateSettings(
  input: Omit<CoinRateSettings, 'id' | 'updatedAt'>
): Promise<void> {
  const p1Coins = clampCoinRateNum(input.p1Coins, 100, 1_000_000_000_000);
  const p2Coins = clampCoinRateNum(input.p2Coins, 100, 1_000_000_000_000);
  const p3Coins = clampCoinRateNum(input.p3Coins, 100, 1_000_000_000_000);
  const p4Coins = clampCoinRateNum(input.p4Coins, 100, 1_000_000_000_000);
  const p5Coins = clampCoinRateNum(input.p5Coins, 100, 1_000_000_000_000);

  const payload = {
    id: 'coin_rates' as const,
    currencySymbol: clampStr((input.currencySymbol || '₹').trim() || '₹', 6),
    basePriceInr: clampCoinRateNum(input.basePriceInr, 1, 1_000_000),
    coinsPerBase: clampCoinRateNum(input.coinsPerBase, 100, 100_000_000_000),
    sellerBonusPercent: clampCoinRateNum(input.sellerBonusPercent, 0, 200),
    rateHeadline: clampStr((input.rateHeadline || '').trim(), 120),
    p1Inr: clampCoinRateNum(input.p1Inr, 1, 10_000_000),
    p1Coins,
    p1SellerCoins: Math.max(p1Coins, clampCoinRateNum(input.p1SellerCoins, 100, 1_000_000_000_000)),
    p1Tag: clampStr((input.p1Tag || '').trim(), 24),
    p2Inr: clampCoinRateNum(input.p2Inr, 1, 10_000_000),
    p2Coins,
    p2SellerCoins: Math.max(p2Coins, clampCoinRateNum(input.p2SellerCoins, 100, 1_000_000_000_000)),
    p2Tag: clampStr((input.p2Tag || '').trim(), 24),
    p3Inr: clampCoinRateNum(input.p3Inr, 1, 10_000_000),
    p3Coins,
    p3SellerCoins: Math.max(p3Coins, clampCoinRateNum(input.p3SellerCoins, 100, 1_000_000_000_000)),
    p3Tag: clampStr((input.p3Tag || '').trim(), 24),
    p4Inr: clampCoinRateNum(input.p4Inr, 1, 10_000_000),
    p4Coins,
    p4SellerCoins: Math.max(p4Coins, clampCoinRateNum(input.p4SellerCoins, 100, 1_000_000_000_000)),
    p4Tag: clampStr((input.p4Tag || '').trim(), 24),
    p5Inr: clampCoinRateNum(input.p5Inr, 1, 10_000_000),
    p5Coins,
    p5SellerCoins: Math.max(p5Coins, clampCoinRateNum(input.p5SellerCoins, 100, 1_000_000_000_000)),
    p5Tag: clampStr((input.p5Tag || '').trim(), 24),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'app_config', 'coin_rates'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'app_config/coin_rates');
    throw err;
  }
}

export async function adminSaveSvipSettings(
  input: Omit<SvipSettings, 'id' | 'updatedAt'>
): Promise<SvipSettings> {
  const clampThreshold = (v: number, fallback: number) => {
    const n = Math.floor(Number(v) || 0);
    return Math.max(100, Math.min(10_000_000_000_000, n || fallback));
  };

  const payload = {
    id: 'svip_settings' as const,
    vipPlusThreshold: clampThreshold(input.vipPlusThreshold, DEFAULT_SVIP_SETTINGS.vipPlusThreshold),
    svip1Threshold: clampThreshold(input.svip1Threshold, DEFAULT_SVIP_SETTINGS.svip1Threshold),
    svip2Threshold: clampThreshold(input.svip2Threshold, DEFAULT_SVIP_SETTINGS.svip2Threshold),
    svip3Threshold: clampThreshold(input.svip3Threshold, DEFAULT_SVIP_SETTINGS.svip3Threshold),
    svip4Threshold: clampThreshold(input.svip4Threshold, DEFAULT_SVIP_SETTINGS.svip4Threshold),
    svip5Threshold: clampThreshold(input.svip5Threshold, DEFAULT_SVIP_SETTINGS.svip5Threshold),
    svip6Threshold: clampThreshold(input.svip6Threshold, DEFAULT_SVIP_SETTINGS.svip6Threshold),
    svip7Threshold: clampThreshold(input.svip7Threshold, DEFAULT_SVIP_SETTINGS.svip7Threshold),
    svip8Threshold: clampThreshold(input.svip8Threshold, DEFAULT_SVIP_SETTINGS.svip8Threshold),
    svip9Threshold: clampThreshold(input.svip9Threshold, DEFAULT_SVIP_SETTINGS.svip9Threshold),
    validityDays: Math.max(1, Math.min(3650, Math.floor(Number(input.validityDays) || 30))),
    autoUnlockOnRecharge: Boolean(input.autoUnlockOnRecharge),
    autoGrantBagItems: Boolean(input.autoGrantBagItems),
    autoEquipOnUnlock: Boolean(input.autoEquipOnUnlock),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'app_config', 'svip_settings'), payload);
    const liveSaved: SvipSettings = {
      ...payload,
      updatedAt: null,
    };
    setLiveSvipSettings(liveSaved);
    return liveSaved;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'app_config/svip_settings');
    throw err;
  }
}

export async function adminAssignUserSvip(params: {
  adminProfile: PublicProfile;
  targetIdInput: string;
  vipTier: number;
  days?: number;
  syncMonthlyPointsToTier?: boolean;
}): Promise<{ targetProfile: PublicProfile; vipTier: number; grantedItemsCount: number }> {
  const rawInput = params.targetIdInput.trim();
  if (!rawInput) {
    throw new Error('Enter a DOSTI ID number.');
  }
  const stripped = formatDisplayId(rawInput);
  const ownStripped = formatDisplayId(params.adminProfile.yariId);

  let targetProfile: PublicProfile | null = null;
  if (
    (stripped && ownStripped && stripped === ownStripped) ||
    rawInput.toUpperCase() === params.adminProfile.yariId.toUpperCase()
  ) {
    targetProfile = params.adminProfile;
  } else {
    targetProfile = await adminFindUserByIdNumber(rawInput);
  }
  if (!targetProfile) {
    throw new Error(`No user found with ID "${rawInput}".`);
  }

  const safeTier = Math.max(0, Math.min(9, Math.floor(Number(params.vipTier) || 0)));
  const svipCfg = await fetchLiveSvipSettings();
  const safeDays = Math.max(
    1,
    Math.min(3650, Math.floor(Number(params.days ?? svipCfg.validityDays ?? 30) || 30))
  );
  const expiresAtMs = safeTier > 0 ? Date.now() + safeDays * 24 * 60 * 60 * 1000 : 0;

  const gearList = safeTier > 0 ? buildSvipGearList(safeTier) : [];
  const gearRefs = gearList.map((g) =>
    doc(db, 'store_inventory', `${targetProfile.uid}_${g.itemType}_${g.itemId}`)
  );
  const [pubSnap, ...gearSnaps] = await Promise.all([
    getDoc(doc(db, 'public_profiles', targetProfile.uid)),
    ...gearRefs.map((r) => getDoc(r)),
  ]);
  const livePub = pubSnap.exists() ? (pubSnap.data() as PublicProfile) : targetProfile;

  const now = serverTimestamp();
  const batch = writeBatch(db);
  const pubPatch: Record<string, unknown> = {
    vipTier: safeTier,
    vipExpiresAtMs: expiresAtMs,
    updatedAt: now,
  };
  if (safeTier > 0) {
    pubPatch.entryEffect = `svip${safeTier}_ride` as EntryEffectKey;
    const curFrame = String(livePub.avatarFrame || 'none');
    if (!curFrame.startsWith('private_')) {
      pubPatch.avatarFrame = `svip${safeTier}_frame` as AvatarFrameKey;
    }
    if (params.syncMonthlyPointsToTier) {
      pubPatch.monthlyRechargePoints = getTierThresholdFromSettings(safeTier, svipCfg);
      pubPatch.monthlyRechargeMonth = getCurrentSvipMonthKey();
    }
  } else {
    pubPatch.entryEffect = 'none';
    if (String(livePub.avatarFrame || '').startsWith('svip')) {
      pubPatch.avatarFrame = 'none';
    }
    if (params.syncMonthlyPointsToTier) {
      pubPatch.monthlyRechargePoints = 0;
      pubPatch.monthlyRechargeMonth = getCurrentSvipMonthKey();
    }
  }

  batch.update(doc(db, 'public_profiles', targetProfile.uid), pubPatch);

  const grantTxId = generateSafeDocId('svip');
  gearList.forEach((gear, idx) => {
    const invRef = gearRefs[idx];
    const invSnap = gearSnaps[idx];
    if (invSnap && invSnap.exists()) {
      const existing = invSnap.data() as StoreInventoryItem;
      batch.update(invRef, {
        itemName: clampStr(gear.itemName, 60),
        expiresAtMs:
          existing.expiresAtMs === 0 ? 0 : Math.max(existing.expiresAtMs || 0, expiresAtMs),
        lastTxId: grantTxId,
        updatedAt: now,
      });
    } else {
      batch.set(invRef, {
        id: `${targetProfile.uid}_${gear.itemType}_${gear.itemId}`,
        uid: targetProfile.uid,
        itemType: gear.itemType,
        itemId: gear.itemId,
        itemName: clampStr(gear.itemName, 60),
        expiresAtMs,
        lastTxId: grantTxId,
        purchasedAt: now,
        updatedAt: now,
      });
    }
  });

  const notifId = generateSafeDocId('notif');
  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    recipientUid: targetProfile.uid,
    senderUid: params.adminProfile.uid,
    senderName: clampStr(params.adminProfile.displayName, 40) || 'Admin',
    type: 'admin_notice',
    title: safeTier > 0 ? `SVIP ${safeTier} Activated!` : 'SVIP Updated',
    body: clampStr(
      safeTier > 0
        ? `Admin activated SVIP ${safeTier} (${safeDays} days) on your ID and delivered all SVIP 1–${safeTier} Entrance Rides & Frames to your Bag!`
        : 'Admin reset your SVIP tier to standard.',
      240
    ),
    targetId: targetProfile.uid,
    isRead: false,
    createdAt: now,
  });

  try {
    await batch.commit();
    return {
      targetProfile,
      vipTier: safeTier,
      grantedItemsCount: gearList.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `public_profiles/${targetProfile.uid}`);
    throw err;
  }
}

export const LUCKY_BAG_BANNER_DURATION_SEC = 30;
export const LUCKY_BAG_OPEN_WINDOW_SEC = 30;

export async function createGlobalLuckyBag(params: {
  senderProfile: PublicProfile;
  roomId: string;
  roomTitle: string;
  roomNumber: string;
  totalCoins: number;
  totalUsers: number;
  bannerDurationSec?: number;
}): Promise<LuckyBagDrop> {
  const { senderProfile, roomId, roomTitle, roomNumber } = params;
  const bagId = generateSafeDocId('lbag');
  const totalCoins = Math.max(1_000, Math.min(1_000_000_000, Math.floor(Number(params.totalCoins) || 120_000)));
  const totalUsers = Math.max(1, Math.min(200, Math.floor(Number(params.totalUsers) || 10)));
  const bannerDurationSec = Math.max(
    1,
    Math.min(30, Math.floor(Number(params.bannerDurationSec) || LUCKY_BAG_BANNER_DURATION_SEC))
  );
  const nowMs = Date.now();
  // 30-second countdown until OPEN, followed by a 30-second grab expiry window
  const bannerEndsAtMs = nowMs + bannerDurationSec * 1000;
  const expiresAtMs = bannerEndsAtMs + LUCKY_BAG_OPEN_WINDOW_SEC * 1000;

  const payload = {
    id: bagId,
    roomId,
    roomTitle: clampStr(roomTitle || 'DOSTI Voice Room', 60),
    roomNumber: clampStr(roomNumber || '100001', 20),
    senderUid: senderProfile.uid,
    senderName: clampStr(senderProfile.displayName || 'DOSTI User', 40),
    senderAvatar: clampStr(senderProfile.avatarUrl || '', 500),
    totalCoins,
    totalUsers,
    remainingUsers: totalUsers,
    bannerDurationSec,
    createdAtMs: nowMs,
    bannerEndsAtMs,
    expiresAtMs,
    claimedUids: [] as string[],
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'lucky_bags', bagId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `lucky_bags/${bagId}`);
    throw err;
  }

  return {
    ...payload,
    createdAt: null,
  };
}

export async function claimGlobalLuckyBag(
  bagId: string,
  uid: string
): Promise<{ share: number; remainingUsers: number }> {
  const ref = doc(db, 'lucky_bags', bagId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Lucky Bag has already ended.');
      }
      const bag = snap.data() as LuckyBagDrop;
      const nowMs = Date.now();
      if (nowMs + 800 < bag.bannerEndsAtMs) {
        const waitLeft = Math.max(1, Math.ceil((bag.bannerEndsAtMs - nowMs) / 1000));
        throw new Error(`Lucky Bag opens in ${waitLeft}s!`);
      }
      if (nowMs > bag.expiresAtMs) {
        throw new Error('This Lucky Bag has expired.');
      }
      const claimed = Array.isArray(bag.claimedUids) ? bag.claimedUids : [];
      if (claimed.includes(uid)) {
        throw new Error('You already grabbed this Lucky Bag!');
      }
      if (bag.remainingUsers <= 0) {
        throw new Error('All Lucky Bags have been grabbed!');
      }
      const nextRemaining = bag.remainingUsers - 1;
      const avgShare = bag.totalCoins / Math.max(1, bag.totalUsers);
      const luckFactor = 0.65 + Math.random() * 0.8;
      const share = Math.max(100, Math.min(bag.totalCoins, Math.round(avgShare * luckFactor)));
      tx.update(ref, {
        remainingUsers: nextRemaining,
        claimedUids: [...claimed, uid],
      });
      return { share, remainingUsers: nextRemaining };
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Lucky Bag')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `lucky_bags/${bagId}`);
    throw err;
  }
}

// ==================== CP & FRIEND BONDS (LV.1 - LV.15 + RING GALLERY) ====================

export async function sendCpOrFriendInvite(params: {
  sender: PublicProfile;
  target: PublicProfile;
  bondType: CpBondType;
  ringId?: string;
}): Promise<string> {
  const { sender, target, bondType, ringId = 'ring_promise_silver' } = params;
  if (sender.uid === target.uid) {
    throw new Error('You cannot invite yourself.');
  }

  // Prevent duplicate active or pending bond of the same type between the same two users
  const existingSnap = await getDocs(
    query(collection(db, 'cp_bonds'), where('members', 'array-contains', sender.uid), limit(40))
  ).catch(() => null);

  if (existingSnap) {
    let activeFriendCount = 0;
    for (const d of existingSnap.docs) {
      const b = d.data() as CpBond;
      if (b.bondType === 'cp' && bondType === 'cp' && b.status === 'active') {
        throw new Error('You already have an active CP partner. Unbind first to invite a new CP.');
      }
      if (b.bondType === 'friend' && b.status === 'active') {
        activeFriendCount += 1;
      }
      if (
        b.bondType === bondType &&
        b.members.includes(target.uid) &&
        (b.status === 'pending' || b.status === 'active')
      ) {
        throw new Error(
          b.status === 'active'
            ? `You are already bound with ${target.displayName}!`
            : `An invitation with ${target.displayName} is already pending.`
        );
      }
    }
    if (bondType === 'friend' && activeFriendCount >= 9) {
      throw new Error('All 9/9 Friendship slots are filled. Unbind a slot first to invite a new friend.');
    }
  }

  const bondId = generateSafeDocId(bondType === 'cp' ? 'cp' : 'frb');
  const notifId = generateSafeDocId('ntf');
  const now = serverTimestamp();
  const safeSenderAvatar = (sender.avatarUrl || '').length <= 500 ? sender.avatarUrl || '' : '';
  const safeTargetAvatar = (target.avatarUrl || '').length <= 500 ? target.avatarUrl || '' : '';
  const cleanRing = ringId.trim().slice(0, 64) || 'ring_promise_silver';

  try {
    await setDoc(doc(db, 'cp_bonds', bondId), {
      id: bondId,
      bondType,
      requesterUid: sender.uid,
      requesterName: clampStr(sender.displayName || 'User', 40) || 'User',
      requesterAvatar: safeSenderAvatar,
      requesterYariId: clampStr(sender.yariId || '000000', 20) || '000000',
      recipientUid: target.uid,
      recipientName: clampStr(target.displayName || 'User', 40) || 'User',
      recipientAvatar: safeTargetAvatar,
      recipientYariId: clampStr(target.yariId || '000000', 20) || '000000',
      members: [sender.uid, target.uid],
      status: 'pending',
      intimacyExp: 0,
      level: 1,
      ringId: cleanRing,
      unlockedRings: [cleanRing],
      lastTxId: '',
      createdAt: now,
      updatedAt: now,
    });

    // Notify recipient in Notifications AND send structured invite card to DM Messages
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: target.uid,
        senderUid: sender.uid,
        senderName: clampStr(sender.displayName || 'User', 40) || 'User',
        type: 'friend_request',
        title:
          bondType === 'cp'
            ? clampStr(`${sender.displayName} sent you a CP Invitation!`, 80)
            : clampStr(`${sender.displayName} invited you as Best Friend!`, 80),
        body:
          bondType === 'cp'
            ? 'Accept directly in Notifications, Messages, or CP / Friend to unlock Lv.1 CP Privileges!'
            : 'Accept directly in Notifications, Messages, or CP / Friend to form your Best Friend bond!',
        targetId: bondId,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }

    try {
      const threadId = await getOrCreateDirectThread(sender, target);
      const inviteMessage =
        bondType === 'cp'
          ? `[INVITE:cp:${bondId}] ${sender.displayName} sent you a Couple (CP) invitation! Tap Accept to unlock Lv.1 Ring Gallery & CP Benefits.`
          : `[INVITE:friend:${bondId}] ${sender.displayName} invited you to become Best Friends! Tap Accept to bond.`;
      await sendDirectMessage(threadId, sender, target.uid, inviteMessage, {
        skipNotification: true,
      });
    } catch {
      // Non-fatal
    }

    return bondId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `cp_bonds/${bondId}`);
    throw err;
  }
}

export async function acceptCpOrFriendInvite(params: {
  bond: CpBond;
  accepter: PublicProfile;
}): Promise<void> {
  const { bond, accepter } = params;
  if (bond.recipientUid !== accepter.uid) {
    throw new Error('Only the invited user can accept this invitation.');
  }
  const now = serverTimestamp();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'cp_bonds', bond.id), {
      status: 'active',
      intimacyExp: 100,
      level: 1,
      updatedAt: now,
    });
    if (bond.bondType === 'cp') {
      batch.update(doc(db, 'public_profiles', accepter.uid), {
        cpPartnerName: clampStr(bond.requesterName, 40),
        updatedAt: now,
      });
    }
    await batch.commit();

    // Notify requester via Notification + DM Messages (non-blocking)
    try {
      const notifId = generateSafeDocId('ntf');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: bond.requesterUid,
        senderUid: accepter.uid,
        senderName: clampStr(accepter.displayName || 'User', 40) || 'User',
        type: 'friend_accepted',
        title:
          bond.bondType === 'cp'
            ? clampStr(`${accepter.displayName} accepted your CP!`, 80)
            : clampStr(`${accepter.displayName} accepted your Friend Bond!`, 80),
        body: 'Lv.1 Privileges & Ring Gallery are now unlocked for both of you!',
        targetId: bond.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }

    try {
      const requesterStub: PublicProfile = {
        ...accepter,
        uid: bond.requesterUid,
        displayName: bond.requesterName || 'Friend',
        avatarUrl: bond.requesterAvatar || '',
        yariId: bond.requesterYariId || '000000',
      };
      const threadId = await getOrCreateDirectThread(accepter, requesterStub);
      const acceptMsg =
        bond.bondType === 'cp'
          ? `💞 ${accepter.displayName} accepted your CP Invitation! Lv.1 CP Privileges are now active.`
          : `🤝 ${accepter.displayName} accepted your Best Friend Invitation! Lv.1 Friend Bond is active.`;
      await sendDirectMessage(threadId, accepter, bond.requesterUid, acceptMsg, {
        skipNotification: true,
      });
    } catch {
      // Non-fatal
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cp_bonds/${bond.id}`);
    throw err;
  }
}

export async function endOrCancelCpBond(params: {
  bond: CpBond;
  actorUid: string;
}): Promise<void> {
  const { bond, actorUid } = params;
  const now = serverTimestamp();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'cp_bonds', bond.id), {
      status: 'ended',
      updatedAt: now,
    });
    if (bond.bondType === 'cp' && bond.status === 'active') {
      batch.update(doc(db, 'public_profiles', actorUid), {
        cpPartnerName: '',
        updatedAt: now,
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cp_bonds/${bond.id}`);
    throw err;
  }
}

export async function equipCpBondRing(bondId: string, ringId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'cp_bonds', bondId), {
      ringId: clampStr(ringId, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cp_bonds/${bondId}`);
    throw err;
  }
}

export async function giftCpRingToBond(params: {
  bond: CpBond;
  sender: PublicProfile;
  ringId: string;
}): Promise<{ newLevel: number; newExp: number }> {
  const { bond, sender, ringId } = params;
  const ring = getCpRingById(ringId);
  if (!ring) {
    throw new Error('Selected ring does not exist.');
  }
  const partnerUid =
    bond.requesterUid === sender.uid ? bond.recipientUid : bond.requesterUid;
  const partnerName =
    bond.requesterUid === sender.uid ? bond.recipientName : bond.requesterName;

  const txId = generateSafeDocId('cpr');
  const now = serverTimestamp();

  try {
    const result = await runTransaction(db, async (tx) => {
      const privRef = doc(db, 'user_private', sender.uid);
      const bondRef = doc(db, 'cp_bonds', bond.id);
      const [privSnap, bondSnap] = await Promise.all([tx.get(privRef), tx.get(bondRef)]);

      if (!privSnap.exists()) throw new Error('Wallet not found.');
      if (!bondSnap.exists()) throw new Error('CP / Friend bond not found.');

      const priv = privSnap.data() as UserPrivate;
      const curBond = bondSnap.data() as CpBond;

      if (curBond.status !== 'active') {
        throw new Error('Accept the invitation first before gifting a Ring.');
      }
      if ((priv.coinBalance || 0) < ring.costCoins) {
        throw new Error(
          `Not enough coins. "${ring.name}" costs ${ring.costCoins.toLocaleString()} coins.`
        );
      }

      const nextExp = (curBond.intimacyExp || 0) + ring.intimacyBoost;
      const nextLevel = computeCpLevel(nextExp);
      const existingRings = Array.isArray(curBond.unlockedRings)
        ? curBond.unlockedRings
        : [];
      const nextUnlocked = existingRings.includes(ring.id)
        ? existingRings
        : [...existingRings, ring.id].slice(0, 20);

      tx.update(privRef, {
        coinBalance: priv.coinBalance - ring.costCoins,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: sender.uid,
        senderName: clampStr(sender.displayName || 'User', 40) || 'User',
        recipientUid: partnerUid,
        recipientName: clampStr(partnerName || 'Partner', 40) || 'Partner',
        type: 'cp_ring',
        amount: ring.costCoins,
        description: clampStr(
          `Gifted ${ring.name} (+${ring.intimacyBoost.toLocaleString()} CP EXP) to ${partnerName}`,
          160
        ),
        roomId: bond.id,
        giftId: ring.id,
        createdAt: now,
      });

      tx.update(bondRef, {
        intimacyExp: nextExp,
        level: nextLevel,
        ringId: ring.id,
        unlockedRings: nextUnlocked,
        lastTxId: txId,
        updatedAt: now,
      });

      return { newLevel: nextLevel, newExp: nextExp };
    });

    // Notify partner (non-blocking)
    try {
      const notifId = generateSafeDocId('ntf');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: partnerUid,
        senderUid: sender.uid,
        senderName: clampStr(sender.displayName || 'User', 40) || 'User',
        type: 'gift_received',
        title: clampStr(`${sender.displayName} gifted you ${ring.name}!`, 80),
        body: clampStr(
          `Your ${bond.bondType === 'cp' ? 'CP' : 'Friend'} bond gained +${ring.intimacyBoost.toLocaleString()} EXP (now Lv.${result.newLevel})!`,
          240
        ),
        targetId: bond.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }

    return result;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Not enough coins') ||
        err.message.includes('Accept the invitation'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `cp_bonds/${bond.id}`);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Family System (Create, Join Freely / Owner Review, Approve, Leave, Disband)
// ---------------------------------------------------------------------------

export const FAMILY_CREATE_COST_COINS = 30_000_000;

function generateFamilyCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `FM${digits}`;
}

export async function createFamilyGroup(params: {
  creator: PublicProfile;
  isAdmin: boolean;
  name: string;
  announcement: string;
  coverUrl: string;
  joinMode: FamilyJoinMode;
  minJoinLevel: number;
}): Promise<string> {
  const { creator, isAdmin, joinMode } = params;
  const cleanName = clampStr(params.name, 20);
  if (cleanName.length < 2) {
    throw new Error('Family name must be at least 2 characters.');
  }
  const cleanAnnouncement = clampStr(
    params.announcement || `Welcome to ${cleanName}! Play & chat together.`,
    200
  );
  const cleanCover = clampStr(params.coverUrl || creator.avatarUrl || '', 500);
  const cleanMinLevel = Math.max(1, Math.min(200, Math.round(params.minJoinLevel || 5)));

  if (creator.familyId && creator.familyName) {
    throw new Error('You are already in a family. Leave your current family first.');
  }

  const isFree = isAdmin || (creator.vipTier || 0) >= 4;
  const familyId = generateSafeDocId('fam');
  const familyCode = generateFamilyCode();
  const txId = isFree ? 'svip_free' : generateSafeDocId('tx');

  const familyRef = doc(db, 'families', familyId);
  const memberRef = doc(db, 'families', familyId, 'members', creator.uid);
  const profileRef = doc(db, 'public_profiles', creator.uid);
  const privRef = doc(db, 'user_private', creator.uid);

  try {
    await runTransaction(db, async (tx) => {
      const profileSnap = await tx.get(profileRef);
      if (!profileSnap.exists()) {
        throw new Error('Your profile could not be loaded.');
      }
      const pData = profileSnap.data() as PublicProfile;
      if (pData.familyId) {
        throw new Error('You are already in a family. Leave your current family first.');
      }

      if (!isFree) {
        const privSnap = await tx.get(privRef);
        if (!privSnap.exists()) {
          throw new Error('Wallet account not found.');
        }
        const currentCoins = Number(privSnap.data().coinBalance || 0);
        if (currentCoins < FAMILY_CREATE_COST_COINS) {
          throw new Error(
            `Not enough coins! Creating a family requires ${FAMILY_CREATE_COST_COINS.toLocaleString()} coins (or SVIP 4+ for free).`
          );
        }

        const txRef = doc(db, 'transactions', txId);
        tx.set(txRef, {
          id: txId,
          type: 'family_create',
          senderUid: creator.uid,
          senderName: clampStr(creator.displayName || 'User', 40) || 'User',
          receiverUid: 'platform_treasury',
          receiverName: 'DOSTI Family Registry',
          amount: FAMILY_CREATE_COST_COINS,
          note: clampStr(`Created family ${cleanName}`, 120),
          createdAt: serverTimestamp(),
        });

        tx.update(privRef, {
          coinBalance: currentCoins - FAMILY_CREATE_COST_COINS,
          lastTxId: txId,
          updatedAt: serverTimestamp(),
        });
      }

      const familyPayload: Omit<FamilyGroup, 'createdAt' | 'updatedAt'> & {
        createdAt: ReturnType<typeof serverTimestamp>;
        updatedAt: ReturnType<typeof serverTimestamp>;
      } = {
        id: familyId,
        familyCode,
        name: cleanName,
        announcement: cleanAnnouncement,
        coverUrl: cleanCover,
        country: clampStr(creator.country || 'India', 40),
        leaderUid: creator.uid,
        leaderName: clampStr(creator.displayName || 'User', 40) || 'User',
        leaderAvatar: clampStr(creator.avatarUrl || '', 500),
        joinMode,
        minJoinLevel: cleanMinLevel,
        level: 1,
        memberCount: 1,
        maxMembers: 200,
        activePoints: 0,
        status: 'active',
        lastTxId: txId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(familyRef, familyPayload);

      const memberPayload: Omit<FamilyMember, 'joinedAt'> & {
        joinedAt: ReturnType<typeof serverTimestamp>;
      } = {
        uid: creator.uid,
        familyId,
        displayName: clampStr(creator.displayName || 'User', 40) || 'User',
        avatarUrl: clampStr(creator.avatarUrl || '', 500),
        yariId: clampStr(creator.yariId || '100000', 20),
        level: Math.max(1, Math.min(200, Number(creator.level || 1))),
        vipTier: Math.max(0, Math.min(9, Number(creator.vipTier || 0))),
        role: 'leader',
        joinedAt: serverTimestamp(),
      };
      tx.set(memberRef, memberPayload);

      tx.update(profileRef, {
        familyId,
        familyName: cleanName,
        familyLevel: 1,
        updatedAt: serverTimestamp(),
      });
    });

    return familyId;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Not enough coins') ||
        err.message.includes('already in a family') ||
        err.message.includes('at least 2 characters'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `families/${familyId}`);
    throw err;
  }
}

export async function joinOrApplyFamily(params: {
  user: PublicProfile;
  family: FamilyGroup;
}): Promise<'joined' | 'applied'> {
  const { user, family } = params;

  if (user.familyId && user.familyName) {
    if (user.familyId === family.id) {
      throw new Error('You are already a member of this family.');
    }
    throw new Error('You are already in a family. Leave your current family first.');
  }

  const userLevel = Math.max(1, Number(user.level || 1));
  if (userLevel < family.minJoinLevel) {
    throw new Error(
      `This family can only apply if its level is greater than level ${family.minJoinLevel}`
    );
  }

  if (family.memberCount >= family.maxMembers) {
    throw new Error('This family is currently full.');
  }

  // Review mode -> create/re-submit application document
  if (family.joinMode === 'review') {
    const appId = `${family.id}_${user.uid}`;
    const appRef = doc(db, 'family_applications', appId);
    try {
      const existingSnap = await getDoc(appRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as FamilyApplication;
        if (existingData.status === 'pending') {
          return 'applied';
        }
        if (existingData.status === 'rejected') {
          await updateDoc(appRef, {
            status: 'pending',
            applicantName: clampStr(user.displayName || 'User', 40) || 'User',
            applicantAvatar: clampStr(user.avatarUrl || '', 500),
            applicantLevel: Math.max(1, Math.min(200, userLevel)),
            applicantVipTier: Math.max(0, Math.min(9, Number(user.vipTier || 0))),
            updatedAt: serverTimestamp(),
          });
        } else {
          // Was approved before and user left -> recreate fresh pending doc
          await deleteDoc(appRef);
          await setDoc(appRef, {
            id: appId,
            familyId: family.id,
            familyName: clampStr(family.name, 20),
            leaderUid: family.leaderUid,
            applicantUid: user.uid,
            applicantName: clampStr(user.displayName || 'User', 40) || 'User',
            applicantAvatar: clampStr(user.avatarUrl || '', 500),
            applicantYariId: clampStr(user.yariId || '100000', 20),
            applicantLevel: Math.max(1, Math.min(200, userLevel)),
            applicantVipTier: Math.max(0, Math.min(9, Number(user.vipTier || 0))),
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        await setDoc(appRef, {
          id: appId,
          familyId: family.id,
          familyName: clampStr(family.name, 20),
          leaderUid: family.leaderUid,
          applicantUid: user.uid,
          applicantName: clampStr(user.displayName || 'User', 40) || 'User',
          applicantAvatar: clampStr(user.avatarUrl || '', 500),
          applicantYariId: clampStr(user.yariId || '100000', 20),
          applicantLevel: Math.max(1, Math.min(200, userLevel)),
          applicantVipTier: Math.max(0, Math.min(9, Number(user.vipTier || 0))),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Notify family leader (non-blocking)
      try {
        const notifId = generateSafeDocId('ntf');
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientUid: family.leaderUid,
          senderUid: user.uid,
          senderName: clampStr(user.displayName || 'User', 40) || 'User',
          type: 'system',
          title: clampStr(`Family Join Request · ${family.name}`, 80),
          body: clampStr(
            `${user.displayName} (Lv.${userLevel}) applied to join "${family.name}". Open Family to approve or reject.`,
            240
          ),
          targetId: family.id,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal
      }

      return 'applied';
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `family_applications/${appId}`);
      throw err;
    }
  }

  // Join Freely mode -> atomic membership creation + family memberCount +1 + public_profiles update
  const familyRef = doc(db, 'families', family.id);
  const memberRef = doc(db, 'families', family.id, 'members', user.uid);
  const profileRef = doc(db, 'public_profiles', user.uid);

  try {
    await runTransaction(db, async (tx) => {
      const famSnap = await tx.get(familyRef);
      if (!famSnap.exists()) {
        throw new Error('This family no longer exists.');
      }
      const famData = famSnap.data() as FamilyGroup;
      if (famData.status !== 'active') {
        throw new Error('This family has been disbanded.');
      }
      if (famData.joinMode !== 'free') {
        throw new Error('This family requires Leader approval.');
      }
      if (famData.memberCount >= famData.maxMembers) {
        throw new Error('This family is currently full.');
      }

      const memSnap = await tx.get(memberRef);
      if (memSnap.exists()) {
        throw new Error('You are already a member of this family.');
      }

      tx.set(memberRef, {
        uid: user.uid,
        familyId: family.id,
        displayName: clampStr(user.displayName || 'User', 40) || 'User',
        avatarUrl: clampStr(user.avatarUrl || '', 500),
        yariId: clampStr(user.yariId || '100000', 20),
        level: Math.max(1, Math.min(200, userLevel)),
        vipTier: Math.max(0, Math.min(9, Number(user.vipTier || 0))),
        role: 'member',
        joinedAt: serverTimestamp(),
      });

      tx.update(familyRef, {
        memberCount: famData.memberCount + 1,
        updatedAt: serverTimestamp(),
      });

      tx.update(profileRef, {
        familyId: family.id,
        familyName: clampStr(famData.name, 20),
        familyLevel: Math.max(1, Number(famData.level || 1)),
        updatedAt: serverTimestamp(),
      });
    });

    // Notify leader (non-blocking)
    try {
      const notifId = generateSafeDocId('ntf');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: family.leaderUid,
        senderUid: user.uid,
        senderName: clampStr(user.displayName || 'User', 40) || 'User',
        type: 'system',
        title: clampStr(`New Family Member · ${family.name}`, 80),
        body: clampStr(`${user.displayName} joined your "${family.name}" family!`, 240),
        targetId: family.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }

    return 'joined';
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('level') ||
        err.message.includes('already') ||
        err.message.includes('full') ||
        err.message.includes('disbanded') ||
        err.message.includes('approval'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `families/${family.id}`);
    throw err;
  }
}

export async function reviewFamilyApplication(params: {
  leader: PublicProfile;
  family: FamilyGroup;
  application: FamilyApplication;
  approve: boolean;
}): Promise<void> {
  const { leader, family, application, approve } = params;
  const appRef = doc(db, 'family_applications', application.id);

  if (!approve) {
    try {
      await updateDoc(appRef, {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });

      try {
        const notifId = generateSafeDocId('ntf');
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientUid: application.applicantUid,
          senderUid: leader.uid,
          senderName: clampStr(leader.displayName || 'Leader', 40) || 'Leader',
          type: 'system',
          title: clampStr(`Family Application · ${family.name}`, 80),
          body: clampStr(`Your application to join "${family.name}" was declined.`, 240),
          targetId: family.id,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal
      }
      return;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `family_applications/${application.id}`);
      throw err;
    }
  }

  const familyRef = doc(db, 'families', family.id);
  const memberRef = doc(db, 'families', family.id, 'members', application.applicantUid);
  const applicantProfileRef = doc(db, 'public_profiles', application.applicantUid);

  try {
    await runTransaction(db, async (tx) => {
      const famSnap = await tx.get(familyRef);
      if (!famSnap.exists()) {
        throw new Error('Family not found.');
      }
      const famData = famSnap.data() as FamilyGroup;
      if (famData.memberCount >= famData.maxMembers) {
        throw new Error('Family member limit reached.');
      }

      const applicantSnap = await tx.get(applicantProfileRef);
      if (!applicantSnap.exists()) {
        throw new Error('Applicant profile not found.');
      }
      const applicantData = applicantSnap.data() as PublicProfile;
      if (applicantData.familyId && applicantData.familyId !== family.id) {
        throw new Error('This user has already joined another family.');
      }

      const memSnap = await tx.get(memberRef);

      tx.update(appRef, {
        status: 'approved',
        updatedAt: serverTimestamp(),
      });

      if (!memSnap.exists()) {
        tx.set(memberRef, {
          uid: application.applicantUid,
          familyId: family.id,
          displayName: clampStr(applicantData.displayName || application.applicantName, 40) || 'User',
          avatarUrl: clampStr(applicantData.avatarUrl || application.applicantAvatar || '', 500),
          yariId: clampStr(applicantData.yariId || application.applicantYariId, 20),
          level: Math.max(1, Math.min(200, Number(applicantData.level || application.applicantLevel || 1))),
          vipTier: Math.max(0, Math.min(9, Number(applicantData.vipTier || application.applicantVipTier || 0))),
          role: 'member',
          joinedAt: serverTimestamp(),
        });

        tx.update(familyRef, {
          memberCount: famData.memberCount + 1,
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(applicantProfileRef, {
        familyId: family.id,
        familyName: clampStr(famData.name, 20),
        familyLevel: Math.max(1, Number(famData.level || 1)),
        updatedAt: serverTimestamp(),
      });
    });

    try {
      const notifId = generateSafeDocId('ntf');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: application.applicantUid,
        senderUid: leader.uid,
        senderName: clampStr(leader.displayName || 'Leader', 40) || 'Leader',
        type: 'system',
        title: clampStr(`Welcome to ${family.name}!`, 80),
        body: clampStr(`Your application to join "${family.name}" has been approved!`, 240),
        targetId: family.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already joined') || err.message.includes('limit reached'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `families/${family.id}`);
    throw err;
  }
}

export async function leaveFamilyGroup(params: {
  user: PublicProfile;
  family: FamilyGroup;
}): Promise<void> {
  const { user, family } = params;
  if (family.leaderUid === user.uid) {
    throw new Error('Family Leader cannot leave directly. Disband the family instead.');
  }

  const familyRef = doc(db, 'families', family.id);
  const memberRef = doc(db, 'families', family.id, 'members', user.uid);
  const profileRef = doc(db, 'public_profiles', user.uid);

  try {
    await runTransaction(db, async (tx) => {
      const famSnap = await tx.get(familyRef);
      const memSnap = await tx.get(memberRef);

      if (famSnap.exists() && memSnap.exists()) {
        const famData = famSnap.data() as FamilyGroup;
        tx.delete(memberRef);
        tx.update(familyRef, {
          memberCount: Math.max(0, Number(famData.memberCount || 1) - 1),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(profileRef, {
        familyId: '',
        familyName: '',
        familyLevel: 0,
        updatedAt: serverTimestamp(),
      });
    });

    // Notify leader (exact system message style from reference video)
    try {
      const notifId = generateSafeDocId('ntf');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: family.leaderUid,
        senderUid: user.uid,
        senderName: clampStr(user.displayName || 'User', 40) || 'User',
        type: 'system',
        title: clampStr(`Family Notice · ${family.name}`, 80),
        body: clampStr(`${user.displayName} has left the "${family.name}" family`, 240),
        targetId: family.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${family.id}`);
    throw err;
  }
}

export async function removeFamilyMember(params: {
  leader: PublicProfile;
  family: FamilyGroup;
  targetMember: FamilyMember;
}): Promise<void> {
  const { leader, family, targetMember } = params;
  if (family.leaderUid !== leader.uid) {
    throw new Error('Only the Family Leader can remove members.');
  }
  if (targetMember.uid === leader.uid) {
    throw new Error('Leader cannot be removed.');
  }

  const familyRef = doc(db, 'families', family.id);
  const memberRef = doc(db, 'families', family.id, 'members', targetMember.uid);
  const targetProfileRef = doc(db, 'public_profiles', targetMember.uid);

  try {
    await runTransaction(db, async (tx) => {
      const famSnap = await tx.get(familyRef);
      if (!famSnap.exists()) throw new Error('Family not found.');
      const famData = famSnap.data() as FamilyGroup;
      const memSnap = await tx.get(memberRef);

      if (memSnap.exists()) {
        tx.delete(memberRef);
        tx.update(familyRef, {
          memberCount: Math.max(1, Number(famData.memberCount || 1) - 1),
          updatedAt: serverTimestamp(),
        });
      }

      const targetSnap = await tx.get(targetProfileRef);
      if (targetSnap.exists() && targetSnap.data().familyId === family.id) {
        tx.update(targetProfileRef, {
          familyId: '',
          familyName: '',
          familyLevel: 0,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${family.id}`);
    throw err;
  }
}

export async function disbandFamilyGroup(params: {
  leader: PublicProfile;
  family: FamilyGroup;
}): Promise<void> {
  const { leader, family } = params;
  if (family.leaderUid !== leader.uid) {
    throw new Error('Only the Family Leader can disband this family.');
  }

  const familyRef = doc(db, 'families', family.id);
  const leaderMemberRef = doc(db, 'families', family.id, 'members', leader.uid);
  const leaderProfileRef = doc(db, 'public_profiles', leader.uid);

  try {
    await runTransaction(db, async (tx) => {
      const memSnap = await tx.get(leaderMemberRef);
      if (memSnap.exists()) {
        tx.delete(leaderMemberRef);
      }
      tx.update(familyRef, {
        status: 'disbanded',
        memberCount: 0,
        updatedAt: serverTimestamp(),
      });
      tx.update(leaderProfileRef, {
        familyId: '',
        familyName: '',
        familyLevel: 0,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${family.id}`);
    throw err;
  }
}

export async function updateFamilySettings(params: {
  familyId: string;
  leaderUid: string;
  name: string;
  announcement: string;
  coverUrl: string;
  joinMode: FamilyJoinMode;
  minJoinLevel: number;
}): Promise<void> {
  const cleanName = clampStr(params.name, 20);
  if (cleanName.length < 2) {
    throw new Error('Family name must be at least 2 characters.');
  }
  const cleanAnnouncement = clampStr(params.announcement, 200);
  const cleanCover = clampStr(params.coverUrl, 500);
  const cleanMinLevel = Math.max(1, Math.min(200, Math.round(params.minJoinLevel || 5)));

  const familyRef = doc(db, 'families', params.familyId);
  const leaderProfileRef = doc(db, 'public_profiles', params.leaderUid);

  try {
    await runTransaction(db, async (tx) => {
      const famSnap = await tx.get(familyRef);
      if (!famSnap.exists()) throw new Error('Family not found.');
      const famData = famSnap.data() as FamilyGroup;
      tx.update(familyRef, {
        name: cleanName,
        announcement: cleanAnnouncement,
        coverUrl: cleanCover,
        joinMode: params.joinMode,
        minJoinLevel: cleanMinLevel,
        updatedAt: serverTimestamp(),
      });
      if (famData.name !== cleanName) {
        tx.update(leaderProfileRef, {
          familyId: params.familyId,
          familyName: cleanName,
          familyLevel: Math.max(1, Number(famData.level || 1)),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${params.familyId}`);
    throw err;
  }
}

// ==================== MEDAL CENTER & GAME PROGRESS ====================

export async function updateUserWornMedals(
  uid: string,
  wornMedals: string[]
): Promise<string[]> {
  const cleanList = Array.from(
    new Set(
      wornMedals
        .map((m) => clampStr(String(m || ''), 64))
        .filter((m) => m.length > 0)
    )
  ).slice(0, 10);

  try {
    await updateDoc(doc(db, 'public_profiles', uid), {
      wornMedals: cleanList,
      updatedAt: serverTimestamp(),
    });
    return cleanList;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${uid}`);
    throw err;
  }
}

export async function syncGameMedalStats(
  uid: string,
  stats: {
    gameCoinsTotal: number;
    greedyCoinsTotal: number;
    lucky777CoinsTotal: number;
    fruitCoinsTotal: number;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'public_profiles', uid), {
      gameCoinsTotal: Math.max(0, Math.floor(stats.gameCoinsTotal || 0)),
      greedyCoinsTotal: Math.max(0, Math.floor(stats.greedyCoinsTotal || 0)),
      lucky777CoinsTotal: Math.max(0, Math.floor(stats.lucky777CoinsTotal || 0)),
      fruitCoinsTotal: Math.max(0, Math.floor(stats.fruitCoinsTotal || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal background progress sync
  }
}

export async function recordDailyCheckIn(
  uid: string,
  currentStreakDays = 0,
  lastCheckInDate = ''
): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  if (lastCheckInDate === today && currentStreakDays >= 1) {
    return currentStreakDays;
  }
  const nextDays = Math.max(1, (currentStreakDays || 0) + 1);
  try {
    await updateDoc(doc(db, 'public_profiles', uid), {
      loginStreakDays: nextDays,
      lastCheckInDate: today,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal background check-in
  }
  return nextDays;
}

// ==================== 7-DAY DAILY SIGN-IN REWARDS ====================

export interface DailyRewardGearSpec {
  itemType: StoreItemCategory;
  itemId: string;
  itemName: string;
  durationDays: number;
}

export interface DailyRewardDaySpec {
  day: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  normalCoins: number;
  vipBonusCoins: number;
  gear: DailyRewardGearSpec[];
  summaryLabel: string;
}

export const DAILY_REWARD_SCHEDULE: readonly DailyRewardDaySpec[] = [
  {
    day: 1,
    normalCoins: 30_000,
    vipBonusCoins: 20_000,
    gear: [],
    summaryLabel: '30,000 Coins (+20,000 VIP+)',
  },
  {
    day: 2,
    normalCoins: 30_000,
    vipBonusCoins: 25_000,
    gear: [],
    summaryLabel: '30,000 Coins (+25,000 VIP+)',
  },
  {
    day: 3,
    normalCoins: 0,
    vipBonusCoins: 30_000,
    gear: [
      {
        itemType: 'frame',
        itemId: 'mystic_moon',
        itemName: 'Mystic Moon',
        durationDays: 1,
      },
    ],
    summaryLabel: 'Mystic Moon Frame 1d (+30,000 VIP+)',
  },
  {
    day: 4,
    normalCoins: 60_000,
    vipBonusCoins: 35_000,
    gear: [],
    summaryLabel: '60,000 Coins (+35,000 VIP+)',
  },
  {
    day: 5,
    normalCoins: 60_000,
    vipBonusCoins: 40_000,
    gear: [
      {
        itemType: 'entry',
        itemId: 'motorcycle',
        itemName: 'Motorcycle',
        durationDays: 1,
      },
    ],
    summaryLabel: '60,000 Coins + Motorcycle 1d (+40,000 VIP+)',
  },
  {
    day: 6,
    normalCoins: 60_000,
    vipBonusCoins: 45_000,
    gear: [
      {
        itemType: 'theme',
        itemId: 'cyber_nights',
        itemName: 'Cyber Nights',
        durationDays: 3,
      },
    ],
    summaryLabel: '60,000 Coins + Cyber Nights 3d (+45,000 VIP+)',
  },
  {
    day: 7,
    normalCoins: 90_000,
    vipBonusCoins: 55_000,
    gear: [
      {
        itemType: 'frame',
        itemId: 'diamond_crown',
        itemName: 'Diamond Crown',
        durationDays: 2,
      },
      {
        itemType: 'entry',
        itemId: 'elephant_jet',
        itemName: 'Elephant Jet',
        durationDays: 3,
      },
    ],
    summaryLabel: '90,000 + Crown 2d + Elephant Jet 3d (+55K VIP+)',
  },
] as const;

export function getTodayDailyRewardDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isDailyRewardVipEligible(
  profile: Pick<PublicProfile, 'vipTier' | 'monthlyRechargePoints'>,
  svipSettings?: Partial<SvipSettings> | null
): boolean {
  const threshold = Math.max(
    1,
    Math.floor(
      svipSettings?.vipPlusThreshold ?? DEFAULT_SVIP_SETTINGS.vipPlusThreshold ?? 5_000_000
    )
  );
  return (
    Math.max(0, Math.floor(Number(profile.vipTier) || 0)) >= 1 ||
    Math.max(0, Math.floor(Number(profile.monthlyRechargePoints) || 0)) >= threshold
  );
}

export async function getDailyRewardClaims(uid: string): Promise<DailyRewardClaim[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'daily_reward_claims'), where('uid', '==', uid), limit(60))
    );
    return snap.docs
      .map((d) => d.data() as DailyRewardClaim)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'daily_reward_claims');
    return [];
  }
}

export async function claimDailyReward(params: {
  profile: PublicProfile;
}): Promise<{
  claim: DailyRewardClaim;
  claimedToday: true;
  totalCoins: number;
  grantedItems: DailyRewardGearSpec[];
  newBalance?: number;
}> {
  const { profile } = params;
  const dateKey = getTodayDailyRewardDateKey();
  const claimId = `${profile.uid}_${dateKey}`;
  const existingClaims = await getDailyRewardClaims(profile.uid);
  if (existingClaims.some((c) => c.dateKey === dateKey || c.id === claimId)) {
    throw new Error("You have already signed in today! Come back tomorrow for your next reward.");
  }

  const nextDayNum = (((existingClaims.length % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7);
  const spec =
    DAILY_REWARD_SCHEDULE.find((s) => s.day === nextDayNum) ?? DAILY_REWARD_SCHEDULE[0];

  try {
    const txResult = await runTransaction(db, async (tx) => {
      const privRef = doc(db, 'user_private', profile.uid);
      const pubRef = doc(db, 'public_profiles', profile.uid);
      const svipRef = doc(db, 'app_config', 'svip_settings');
      const claimRef = doc(db, 'daily_reward_claims', claimId);
      const gearRefs = spec.gear.map((g) =>
        doc(db, 'store_inventory', `${profile.uid}_${g.itemType}_${g.itemId}`)
      );

      const [privSnap, pubSnap, svipSnap, claimSnap, ...gearSnaps] = await Promise.all([
        tx.get(privRef),
        tx.get(pubRef),
        tx.get(svipRef),
        tx.get(claimRef),
        ...gearRefs.map((r) => tx.get(r)),
      ]);

      if (!privSnap.exists() || !pubSnap.exists()) {
        throw new Error('Account wallet not found.');
      }
      if (claimSnap.exists()) {
        throw new Error("You have already signed in today! Come back tomorrow for your next reward.");
      }

      const livePriv = privSnap.data() as UserPrivate;
      const livePub = pubSnap.data() as PublicProfile;
      const liveSvip = svipSnap.exists()
        ? (svipSnap.data() as SvipSettings)
        : DEFAULT_SVIP_SETTINGS;
      const vipEligible = isDailyRewardVipEligible(livePub, liveSvip);
      const normalCoins = spec.normalCoins;
      const vipBonusCoins = vipEligible ? spec.vipBonusCoins : 0;
      const totalCoins = normalCoins + vipBonusCoins;

      const now = serverTimestamp();
      const nowMs = Date.now();
      const claimTxId = totalCoins > 0 ? generateSafeDocId('drw') : claimId;
      const summary = clampStr(spec.summaryLabel, 80);

      const claimDoc = {
        id: claimId,
        uid: livePub.uid,
        dateKey,
        dayNumber: spec.day,
        normalCoins,
        vipBonusCoins,
        totalCoins,
        vipTierAtClaim: Math.min(9, Math.max(0, Math.floor(Number(livePub.vipTier) || 0))),
        rewardItemSummary: summary,
        txId: claimTxId,
        createdAt: now,
      };
      tx.set(claimRef, claimDoc);

      let nextBalance: number | undefined;
      if (totalCoins > 0) {
        const curBalance = Math.max(0, Math.floor(Number(livePriv.coinBalance) || 0));
        nextBalance = curBalance + totalCoins;
        tx.set(doc(db, 'transactions', claimTxId), {
          id: claimTxId,
          senderUid: livePub.uid,
          senderName: clampStr(livePub.displayName, 40) || 'DOSTI User',
          recipientUid: livePub.uid,
          recipientName: clampStr(livePub.displayName, 40) || 'DOSTI User',
          type: 'daily_reward',
          amount: totalCoins,
          description: clampStr(
            `Day ${spec.day} Daily Sign-In Reward (+${totalCoins.toLocaleString()} Coins)`,
            160
          ),
          roomId: '',
          giftId: claimId,
          createdAt: now,
        });
        tx.update(privRef, {
          coinBalance: nextBalance,
          lastTxId: claimTxId,
          updatedAt: now,
        });
      }

      spec.gear.forEach((gear, idx) => {
        const invRef = gearRefs[idx];
        const invSnap = gearSnaps[idx];
        const existingInv = invSnap.exists() ? (invSnap.data() as StoreInventoryItem) : null;
        if (existingInv && existingInv.expiresAtMs === 0) {
          return;
        }
        const addMs = gear.durationDays * 86_400_000;
        const baseMs = existingInv && existingInv.expiresAtMs > nowMs ? existingInv.expiresAtMs : nowMs;
        const nextExpiresAtMs = baseMs + addMs;
        if (existingInv) {
          tx.update(invRef, {
            itemName: clampStr(gear.itemName, 60),
            expiresAtMs: nextExpiresAtMs,
            lastTxId: claimId,
            updatedAt: now,
          });
        } else {
          tx.set(invRef, {
            id: `${livePub.uid}_${gear.itemType}_${gear.itemId}`,
            uid: livePub.uid,
            itemType: gear.itemType,
            itemId: gear.itemId,
            itemName: clampStr(gear.itemName, 60),
            expiresAtMs: nextExpiresAtMs,
            lastTxId: claimId,
            purchasedAt: now,
            updatedAt: now,
          });
        }
      });

      return {
        claim: { ...claimDoc, createdAt: null } as DailyRewardClaim,
        totalCoins,
        newBalance: nextBalance,
      };
    });

    void recordDailyCheckIn(profile.uid, existingClaims.length, dateKey);

    return {
      claim: txResult.claim,
      claimedToday: true,
      totalCoins: txResult.totalCoins,
      grantedItems: spec.gear,
      newBalance: txResult.newBalance,
    };
  } catch (err) {
    if (err instanceof Error && (err.message.includes('already signed in') || err.message.includes('not found'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `daily_reward_claims/${claimId}`);
    throw err;
  }
}

// ==================== INVITE FRIENDS & REFERRAL REWARDS ====================

export const INVITE_FRIEND_BASE_COINS = 1_000_000;
export const INVITE_RECHARGE_BONUS_COINS = 1_000_000;
export const INVITE_RECHARGE_THRESHOLD = 3_000_000;

export function computeReferralCashCentsForRecharge(rechargeCoins: number): number {
  if (rechargeCoins >= 100_000_000) return 200; // $2.00
  if (rechargeCoins >= 40_000_000) return 140; // $1.40
  if (rechargeCoins >= 15_000_000) return 80; // $0.80
  if (rechargeCoins >= 5_000_000) return 40; // $0.40
  if (rechargeCoins >= 1_000_000) return 20; // $0.20
  return 0;
}

export async function bindReferralByCode(
  invitee: PublicProfile,
  rawInviterCode: string
): Promise<{ inviterName: string; inviterYariId: string }> {
  const cleanCode = rawInviterCode.replace(/[^a-zA-Z0-9\-]/g, '').toUpperCase().slice(0, 20);
  if (!cleanCode) {
    throw new Error('Enter a valid friend DOSTI ID code.');
  }
  if (invitee.invitedByUid) {
    throw new Error(`Your account is already linked to Friend ID ${invitee.invitedByYariId || invitee.invitedByUid}.`);
  }

  const normalizedSelf = formatDisplayId(invitee.yariId).toUpperCase();
  if (cleanCode === normalizedSelf || cleanCode === invitee.yariId.toUpperCase()) {
    throw new Error('You cannot enter your own DOSTI ID as an invite code.');
  }

  // Search inviter by normalized yariId (or exact stored yariId)
  const candidates = [cleanCode, `YARI-${cleanCode}`];
  let inviter: PublicProfile | null = null;
  for (const cand of candidates) {
    const q = query(
      collection(db, 'public_profiles'),
      where('yariId', '==', cand),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      inviter = snap.docs[0].data() as PublicProfile;
      break;
    }
  }
  if (!inviter) {
    // Fallback check against short display IDs
    const snap = await getDocs(query(collection(db, 'public_profiles'), limit(200)));
    const matchDoc = snap.docs.find((d) => {
      const p = d.data() as PublicProfile;
      return formatDisplayId(p.yariId).toUpperCase() === cleanCode || p.uid === rawInviterCode;
    });
    if (matchDoc) {
      inviter = matchDoc.data() as PublicProfile;
    }
  }

  if (!inviter) {
    throw new Error(`Friend ID ${cleanCode} was not found.`);
  }
  if (inviter.uid === invitee.uid) {
    throw new Error('You cannot invite yourself.');
  }

  const recordId = `${inviter.uid}_${invitee.uid}`;
  const recRef = doc(db, 'referral_records', recordId);
  const existingRec = await getDoc(recRef);
  if (existingRec.exists()) {
    throw new Error('Invitation already recorded.');
  }

  const now = serverTimestamp();
  const expiresAtMs = Date.now() + 60 * 24 * 60 * 60 * 1000;

  try {
    const batch = writeBatch(db);
    batch.set(recRef, {
      id: recordId,
      inviterUid: inviter.uid,
      inviterYariId: clampStr(inviter.yariId, 20),
      inviterName: clampStr(inviter.displayName || 'Friend', 40),
      inviteeUid: invitee.uid,
      inviteeYariId: clampStr(invitee.yariId, 20),
      inviteeName: clampStr(invitee.displayName || 'Member', 40),
      inviteeAvatar: clampStr(invitee.avatarUrl || '', 500),
      day3Login: (invitee.loginStreakDays || 1) >= 3,
      inviteeRechargeCoins: Math.max(0, invitee.monthlyRechargePoints || 0),
      inviteeGiftsSent: Math.max(0, invitee.coinsSentTotal || 0),
      coinsRewardedTotal: INVITE_FRIEND_BASE_COINS,
      coinsClaimed: 0,
      cashRewardUsdCents: 0,
      cashClaimedUsdCents: 0,
      expiresAtMs,
      createdAt: now,
      updatedAt: now,
    });

    batch.update(doc(db, 'public_profiles', invitee.uid), {
      invitedByUid: inviter.uid,
      invitedByYariId: clampStr(inviter.yariId, 20),
      updatedAt: now,
    });

    await batch.commit();

    // Non-blocking notification to inviter
    try {
      const notifId = generateSafeDocId('ntf');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: inviter.uid,
        senderUid: invitee.uid,
        senderName: clampStr(invitee.displayName || 'Friend', 40),
        type: 'system',
        title: clampStr('New Invited Friend Joined!', 80),
        body: clampStr(
          `${invitee.displayName} joined DOSTI via your invite! Open Invite Friends to withdraw +${INVITE_FRIEND_BASE_COINS.toLocaleString()} coins.`,
          240
        ),
        targetId: recordId,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }

    return {
      inviterName: inviter.displayName,
      inviterYariId: formatDisplayId(inviter.yariId),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `referral_records/${recordId}`);
    throw err;
  }
}

export async function recordReferralActivity(
  invitee: PublicProfile,
  delta: { giftCoins?: number; rechargeCoins?: number }
): Promise<void> {
  if (!invitee.invitedByUid) return;
  const recordId = `${invitee.invitedByUid}_${invitee.uid}`;
  const recRef = doc(db, 'referral_records', recordId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(recRef);
      if (!snap.exists()) return;
      const cur = snap.data() as ReferralRecord;
      const nextGifts = cur.inviteeGiftsSent + Math.max(0, Math.floor(delta.giftCoins || 0));
      const nextRecharge =
        cur.inviteeRechargeCoins + Math.max(0, Math.floor(delta.rechargeCoins || 0));
      const day3Login = cur.day3Login || (invitee.loginStreakDays || 1) >= 3;

      const giftCommission = Math.floor(nextGifts * 0.05);
      const rechargeBonus = nextRecharge >= INVITE_RECHARGE_THRESHOLD ? INVITE_RECHARGE_BONUS_COINS : 0;
      const nextCoinsTotal = Math.max(
        cur.coinsRewardedTotal,
        INVITE_FRIEND_BASE_COINS + rechargeBonus + giftCommission
      );
      const nextCashCents = Math.max(
        cur.cashRewardUsdCents,
        computeReferralCashCentsForRecharge(nextRecharge)
      );

      tx.update(recRef, {
        day3Login,
        inviteeGiftsSent: nextGifts,
        inviteeRechargeCoins: nextRecharge,
        coinsRewardedTotal: nextCoinsTotal,
        cashRewardUsdCents: nextCashCents,
        updatedAt: serverTimestamp(),
      });
    });
  } catch {
    // Non-fatal background referral commission update
  }
}

export async function claimReferralCoins(
  inviter: PublicProfile,
  records: ReferralRecord[]
): Promise<{ claimedCoins: number; newBalance: number }> {
  const claimableTargets = records.filter(
    (r) => r.inviterUid === inviter.uid && r.coinsRewardedTotal > r.coinsClaimed
  );
  if (claimableTargets.length === 0) {
    throw new Error('No invite reward coins available to withdraw yet.');
  }

  // Claim from the first pending batch (up to 10 records per transaction)
  const target = claimableTargets[0];
  const txId = generateSafeDocId('refrw');

  try {
    const res = await runTransaction(db, async (tx) => {
      const recRef = doc(db, 'referral_records', target.id);
      const privRef = doc(db, 'user_private', inviter.uid);
      const [recSnap, privSnap] = await Promise.all([tx.get(recRef), tx.get(privRef)]);
      if (!recSnap.exists() || !privSnap.exists()) {
        throw new Error('Referral reward record not found.');
      }
      const liveRec = recSnap.data() as ReferralRecord;
      const livePriv = privSnap.data() as UserPrivate;
      const deltaCoins = Math.max(0, liveRec.coinsRewardedTotal - liveRec.coinsClaimed);
      if (deltaCoins <= 0) {
        throw new Error('These referral coins were already withdrawn.');
      }

      const now = serverTimestamp();
      const nextBalance = livePriv.coinBalance + deltaCoins;

      tx.update(recRef, {
        coinsClaimed: liveRec.coinsRewardedTotal,
        updatedAt: now,
      });

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: inviter.uid,
        senderName: clampStr(inviter.displayName, 40),
        recipientUid: inviter.uid,
        recipientName: clampStr(inviter.displayName, 40),
        type: 'referral_reward',
        amount: deltaCoins,
        description: clampStr(
          `Withdrew Invite Reward from Friend ${liveRec.inviteeName}`,
          160
        ),
        roomId: '',
        giftId: liveRec.id,
        createdAt: now,
      });

      tx.update(privRef, {
        coinBalance: nextBalance,
        lastTxId: txId,
        updatedAt: now,
      });

      return { claimedCoins: deltaCoins, newBalance: nextBalance };
    });
    return res;
  } catch (err) {
    if (err instanceof Error && err.message.includes('already withdrawn')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `referral_records/${target.id}`);
    throw err;
  }
}

export async function withdrawReferralCashAsCoins(
  inviter: PublicProfile,
  records: ReferralRecord[]
): Promise<{ usdCents: number; coinsCredited: number; newBalance: number }> {
  const target = records.find(
    (r) => r.inviterUid === inviter.uid && r.cashRewardUsdCents > r.cashClaimedUsdCents
  );
  if (!target) {
    throw new Error('No cash reward balance available to withdraw yet. Invite friends to recharge!');
  }

  const txId = generateSafeDocId('refcash');
  try {
    return await runTransaction(db, async (tx) => {
      const recRef = doc(db, 'referral_records', target.id);
      const privRef = doc(db, 'user_private', inviter.uid);
      const [recSnap, privSnap] = await Promise.all([tx.get(recRef), tx.get(privRef)]);
      if (!recSnap.exists() || !privSnap.exists()) {
        throw new Error('Cash balance record not found.');
      }
      const liveRec = recSnap.data() as ReferralRecord;
      const livePriv = privSnap.data() as UserPrivate;
      const deltaCents = Math.max(0, liveRec.cashRewardUsdCents - liveRec.cashClaimedUsdCents);
      if (deltaCents <= 0) {
        throw new Error('Cash balance has already been withdrawn.');
      }
      // 1 USD (100 cents) = 100,000 DOSTI Coins (1,000 coins per cent)
      const coinsCredited = deltaCents * 1_000;
      const nextBalance = livePriv.coinBalance + coinsCredited;
      const now = serverTimestamp();

      tx.update(recRef, {
        cashClaimedUsdCents: liveRec.cashRewardUsdCents,
        updatedAt: now,
      });

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: inviter.uid,
        senderName: clampStr(inviter.displayName, 40),
        recipientUid: inviter.uid,
        recipientName: clampStr(inviter.displayName, 40),
        type: 'referral_reward',
        amount: coinsCredited,
        description: clampStr(
          `Withdrew $${(deltaCents / 100).toFixed(2)} Invite Cash as ${coinsCredited.toLocaleString()} DOSTI Coins`,
          160
        ),
        roomId: '',
        giftId: liveRec.id,
        createdAt: now,
      });

      tx.update(privRef, {
        coinBalance: nextBalance,
        lastTxId: txId,
        updatedAt: now,
      });

      return { usdCents: deltaCents, coinsCredited, newBalance: nextBalance };
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('already been withdrawn')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `referral_records/${target.id}`);
    throw err;
  }
}

// ==================== DIAMOND → COIN EXCHANGE & ONLINE PAYMENT GATEWAY ====================

export const DEFAULT_PAYMENT_GATEWAY_SETTINGS: Omit<PaymentGatewaySettings, 'id' | 'updatedAt'> = {
  enabled: false,
  mode: 'razorpay_server',
  merchantUpiId: '',
  merchantName: 'DOSTI Official',
  supportEmail: 'support@dosti.app',
  customQrImageUrl: '',
  useCustomQr: false,
  qrNote: '',
  enablePhonePe: false,
  enablePaytm: false,
  enableGpay: false,
  enableOtherUpi: false,
  onlineBonusPercent: 0,
  diamondExchangeEnabled: true,
  diamondToCoinPercent: 33, // 10,000 Diamonds -> 3,300 Coins
};

const BLOCKED_DUMMY_UTRS = new Set([
  '000000000000',
  '111111111111',
  '222222222222',
  '333333333333',
  '444444444444',
  '555555555555',
  '666666666666',
  '777777777777',
  '888888888888',
  '999999999999',
  '123456789012',
  '012345678901',
  '987654321098',
  '098765432109',
  '123456123456',
  '123123123123',
  '000000000001',
  '000000000012',
]);

export function validateUpiUtr(utr: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = (utr || '').replace(/\s+/g, '').trim();
  if (!/^[0-9]{12}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Invalid UTR! Enter the exact 12-digit numeric UPI UTR / Reference number.',
    };
  }
  if (
    BLOCKED_DUMMY_UTRS.has(normalized) ||
    /^(\d)\1{11}$/.test(normalized) ||
    /^(\d{2})\1{5}$/.test(normalized) ||
    /^(\d{3})\1{3}$/.test(normalized) ||
    /^(\d{4})\1{2}$/.test(normalized)
  ) {
    return {
      valid: false,
      normalized,
      error: 'Invalid or dummy UTR pattern detected. Enter your real 12-digit bank UPI UTR.',
    };
  }
  return { valid: true, normalized };
}

function sanitizeGatewayQrUrl(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (
    clean.startsWith('/api/assets/') ||
    clean.startsWith('/api/avatars/') ||
    clean.startsWith('/assets/') ||
    clean.startsWith('https://')
  ) {
    return clampStr(clean, 512);
  }
  return '';
}

export interface DiamondExchangeTier {
  diamonds: number;
  coins: number;
}

const DEFAULT_DIAMOND_TIER_AMOUNTS = [
  10_000,
  100_000,
  1_000_000,
  10_000_000,
  100_000_000,
  1_000_000_000,
];

export function buildDiamondExchangeTiers(diamondToCoinPercent = 33): DiamondExchangeTier[] {
  const safePercent = Math.max(1, Math.min(100, Math.floor(Number(diamondToCoinPercent) || 33)));
  return DEFAULT_DIAMOND_TIER_AMOUNTS.map((diamonds) => ({
    diamonds,
    coins: Math.floor((diamonds * safePercent) / 100),
  }));
}

export async function adminSavePaymentGatewaySettings(
  input: Omit<PaymentGatewaySettings, 'id' | 'updatedAt'>
): Promise<void> {
  const payload = {
    id: 'payment_gateway' as const,
    enabled: Boolean(input.enabled),
    mode: 'razorpay_server' as const,
    merchantUpiId: '',
    merchantName: clampStr((input.merchantName || 'DOSTI Official').trim() || 'DOSTI Official', 50),
    supportEmail: clampStr((input.supportEmail || '').trim(), 120),
    customQrImageUrl: '',
    useCustomQr: false,
    qrNote: '',
    enablePhonePe: false,
    enablePaytm: false,
    enableGpay: false,
    enableOtherUpi: false,
    onlineBonusPercent: Math.max(0, Math.min(100, Math.floor(Number(input.onlineBonusPercent) || 0))),
    diamondExchangeEnabled: Boolean(input.diamondExchangeEnabled),
    diamondToCoinPercent: Math.max(1, Math.min(100, Math.floor(Number(input.diamondToCoinPercent) || 33))),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'app_config', 'payment_gateway'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'app_config/payment_gateway');
    throw err;
  }
}

export async function exchangeDiamondsToCoins(params: {
  profile: PublicProfile;
  diamondsToSpend: number;
}): Promise<{
  txId: string;
  diamondsSpent: number;
  coinsGained: number;
  newDiamonds: number;
  newCoins: number;
  ratePercent: number;
}> {
  const cleanSpend = Math.floor(Number(params.diamondsToSpend));
  if (!Number.isFinite(cleanSpend) || cleanSpend < 100) {
    throw new Error('Minimum 100 Diamonds required to exchange.');
  }

  const txId = generateSafeDocId('dex');
  const gatewayRef = doc(db, 'app_config', 'payment_gateway');
  const privRef = doc(db, 'user_private', params.profile.uid);

  try {
    return await runTransaction(db, async (tx) => {
      const [gatewaySnap, privSnap] = await Promise.all([tx.get(gatewayRef), tx.get(privRef)]);
      if (!privSnap.exists()) {
        throw new Error('Wallet account not found.');
      }

      const gatewayData = gatewaySnap.exists()
        ? { ...DEFAULT_PAYMENT_GATEWAY_SETTINGS, ...(gatewaySnap.data() as Partial<PaymentGatewaySettings>) }
        : DEFAULT_PAYMENT_GATEWAY_SETTINGS;

      if (!gatewayData.diamondExchangeEnabled) {
        throw new Error('Diamond to Coin exchange is currently paused by Admin.');
      }

      const ratePercent = Math.max(1, Math.min(100, Math.floor(Number(gatewayData.diamondToCoinPercent) || 33)));
      const priv = privSnap.data() as UserPrivate;
      if (priv.diamondBalance < cleanSpend) {
        throw new Error(
          `Insufficient Diamonds. Available: ${priv.diamondBalance.toLocaleString()} Diamonds.`
        );
      }

      const coinsGained = Math.floor((cleanSpend * ratePercent) / 100);
      if (coinsGained < 1) {
        throw new Error('Selected Diamond amount is too small at current exchange rate.');
      }

      const nextDiamonds = priv.diamondBalance - cleanSpend;
      const nextCoins = priv.coinBalance + coinsGained;
      const now = serverTimestamp();
      const safeName = clampStr(params.profile.displayName, 40) || 'DOSTI User';

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: params.profile.uid,
        senderName: safeName,
        recipientUid: params.profile.uid,
        recipientName: safeName,
        type: 'diamond_exchange',
        amount: coinsGained,
        description: clampStr(
          `Exchanged ${cleanSpend.toLocaleString()} Diamonds → +${coinsGained.toLocaleString()} Coins (${ratePercent}%)`,
          160
        ),
        roomId: '',
        giftId: String(cleanSpend),
        createdAt: now,
      });

      tx.update(privRef, {
        diamondBalance: nextDiamonds,
        coinBalance: nextCoins,
        lastTxId: txId,
        updatedAt: now,
      });

      return {
        txId,
        diamondsSpent: cleanSpend,
        coinsGained,
        newDiamonds: nextDiamonds,
        newCoins: nextCoins,
        ratePercent,
      };
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient Diamonds') ||
        err.message.includes('currently paused') ||
        err.message.includes('Minimum') ||
        err.message.includes('too small'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `transactions/${txId}`);
    throw err;
  }
}

export async function createOnlinePaymentOrder(params: {
  profile: PublicProfile;
  amountInr: number;
  baseCoins: number;
  bonusCoins: number;
  channel: PaymentOrderChannel;
  merchantUpiId: string;
  razorpayOrderId?: string;
}): Promise<PaymentOrder> {
  const id = generateSafeDocId('payord');
  const orderCode = `YRPG${Date.now().toString().slice(-8)}${Math.floor(100 + Math.random() * 900)}`;
  const amountInr = Math.max(1, Math.min(500_000, Math.floor(Number(params.amountInr) || 1)));
  const baseCoins = Math.max(100, Math.floor(Number(params.baseCoins) || 100));
  const bonusCoins = Math.max(0, Math.floor(Number(params.bonusCoins) || 0));
  const totalCoins = baseCoins + bonusCoins;

  const payload = {
    id,
    orderCode,
    uid: params.profile.uid,
    yariId: clampStr(params.profile.yariId, 20) || params.profile.uid.slice(0, 8),
    userName: clampStr(params.profile.displayName, 40) || 'DOSTI User',
    amountInr,
    baseCoins,
    bonusCoins,
    totalCoins,
    channel: params.channel,
    merchantUpiId: clampStr(params.merchantUpiId, 80),
    utr: '',
    razorpayOrderId: clampStr(params.razorpayOrderId || '', 64),
    razorpayPaymentId: '',
    status: 'pending' as const,
    txId: '',
    note: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'payment_orders', id), payload);
    return {
      ...payload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payment_orders/${id}`);
    throw err;
  }
}

export async function submitUpiOrderUtr(params: {
  orderId: string;
  utr: string;
  razorpayPaymentId?: string;
  channel?: PaymentOrderChannel;
}): Promise<void> {
  const isRazorpayVerified =
    params.channel === 'razorpay' &&
    Boolean(params.razorpayPaymentId && /^pay_[A-Za-z0-9]{10,32}$/.test(params.razorpayPaymentId));

  if (!isRazorpayVerified) {
    throw new Error('Manual UPI / UTR payments are disabled. Use Official Seller or verified online checkout.');
  }

  const cleanUtr = clampStr(params.razorpayPaymentId || '', 40);
  const orderRef = doc(db, 'payment_orders', params.orderId);
  const utrRef = doc(db, 'used_utrs', cleanUtr);

  try {
    await runTransaction(db, async (tx) => {
      const [orderSnap, utrSnap] = await Promise.all([tx.get(orderRef), tx.get(utrRef)]);
      if (!orderSnap.exists()) {
        throw new Error('Payment order not found.');
      }
      const existingOrder = orderSnap.data() as PaymentOrder;
      if (existingOrder.status !== 'pending') {
        throw new Error('This payment order has already been submitted or closed.');
      }
      if (utrSnap.exists()) {
        throw new Error('This payment ID has already been processed.');
      }

      const now = serverTimestamp();
      tx.set(utrRef, {
        id: cleanUtr,
        orderId: params.orderId,
        uid: existingOrder.uid,
        createdAt: now,
      });

      tx.update(orderRef, {
        utr: cleanUtr,
        razorpayPaymentId: cleanUtr,
        channel: 'razorpay',
        status: 'submitted',
        updatedAt: now,
      });
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('payment') ||
        err.message.includes('already been') ||
        err.message.includes('not found') ||
        err.message.includes('disabled'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `payment_orders/${params.orderId}`);
    throw err;
  }
}

export async function adminApprovePaymentOrder(params: {
  adminProfile: PublicProfile;
  order: PaymentOrder;
  confirmUtr?: string;
  note?: string;
}): Promise<{ txId: string; autoUnlockedVipTier: number; newBalance: number }> {
  const { adminProfile, order } = params;
  const txId = generateSafeDocId('pgtx');
  const orderRef = doc(db, 'payment_orders', order.id);
  const buyerPrivRef = doc(db, 'user_private', order.uid);
  const buyerPubRef = doc(db, 'public_profiles', order.uid);
  const svipRef = doc(db, 'app_config', 'svip_settings');

  try {
    const res = await runTransaction(db, async (tx) => {
      const [orderSnap, buyerPrivSnap, buyerPubSnap, svipSnap] = await Promise.all([
        tx.get(orderRef),
        tx.get(buyerPrivRef),
        tx.get(buyerPubRef),
        tx.get(svipRef),
      ]);

      if (!orderSnap.exists()) {
        throw new Error('Payment order not found.');
      }
      const liveOrder = orderSnap.data() as PaymentOrder;
      if (liveOrder.status === 'completed') {
        throw new Error('This payment order has already been credited.');
      }
      if (liveOrder.status !== 'submitted') {
        throw new Error('Cannot credit coins: payment verification is incomplete.');
      }

      const isRazorpayOrder =
        liveOrder.channel === 'razorpay' &&
        /^pay_[A-Za-z0-9]{10,32}$/.test(liveOrder.razorpayPaymentId || liveOrder.utr || '');

      if (!isRazorpayOrder) {
        throw new Error('Manual UPI / UTR orders are disabled and cannot be credited.');
      }

      if (!buyerPrivSnap.exists()) {
        throw new Error('Buyer wallet not found.');
      }

      const svipCfg: SvipSettings = svipSnap.exists()
        ? {
            ...DEFAULT_SVIP_SETTINGS,
            ...(svipSnap.data() as Partial<SvipSettings>),
            id: 'svip_settings',
          }
        : getLiveSvipSettings();

      const buyerPriv = buyerPrivSnap.data() as UserPrivate;
      const liveBuyerPub = buyerPubSnap.exists() ? (buyerPubSnap.data() as PublicProfile) : null;
      const creditCoins = Math.max(100, Math.floor(Number(liveOrder.totalCoins) || 0));
      const nextBalance = buyerPriv.coinBalance + creditCoins;

      // Auto SVIP calculation
      const currentMonth = getCurrentSvipMonthKey();
      const prevPoints =
        liveBuyerPub && liveBuyerPub.monthlyRechargeMonth === currentMonth
          ? Math.max(0, Math.floor(Number(liveBuyerPub.monthlyRechargePoints) || 0))
          : 0;
      const nextPoints = prevPoints + creditCoins;
      const prevTier = liveBuyerPub ? Math.max(0, Math.min(9, Math.floor(liveBuyerPub.vipTier || 0))) : 0;
      const earnedTier = svipCfg.autoUnlockOnRecharge
        ? getAutoSvipTierForPoints(nextPoints, svipCfg)
        : 0;
      const nextTier = Math.max(prevTier, earnedTier);
      const autoUnlockedVipTier = nextTier > prevTier ? nextTier : 0;
      const validityDays = Math.max(1, Math.min(3650, Math.floor(svipCfg.validityDays || 30)));
      const prevExpires = liveBuyerPub ? Math.max(0, Math.floor(liveBuyerPub.vipExpiresAtMs || 0)) : 0;
      const nextExpires =
        earnedTier > 0
          ? Math.max(prevExpires, Date.now() + validityDays * 24 * 60 * 60 * 1000)
          : prevExpires;

      // Read Bag refs BEFORE writes
      const gearList =
        liveBuyerPub && nextTier > 0 && svipCfg.autoGrantBagItems
          ? buildSvipGearList(nextTier)
          : [];
      const gearRefs = gearList.map((g) =>
        doc(db, 'store_inventory', `${order.uid}_${g.itemType}_${g.itemId}`)
      );
      const gearSnaps =
        gearRefs.length > 0 ? await Promise.all(gearRefs.map((ref) => tx.get(ref))) : [];

      const now = serverTimestamp();
      const channelUpper = liveOrder.channel.toUpperCase();
      const refText = liveOrder.utr
        ? `UTR ${liveOrder.utr}`
        : liveOrder.razorpayPaymentId || liveOrder.orderCode;

      tx.set(doc(db, 'transactions', txId), {
        id: txId,
        senderUid: adminProfile.uid,
        senderName: clampStr(adminProfile.displayName, 40) || 'DOSTI Gateway',
        recipientUid: order.uid,
        recipientName: clampStr(liveOrder.userName, 40) || 'DOSTI User',
        type: 'online_recharge',
        amount: creditCoins,
        description: clampStr(
          `${channelUpper} ₹${liveOrder.amountInr} Recharge (${refText})${params.note ? ` · ${params.note}` : ''}`,
          160
        ),
        roomId: '',
        giftId: liveOrder.id,
        createdAt: now,
      });

      tx.update(buyerPrivRef, {
        coinBalance: nextBalance,
        lastTxId: txId,
        updatedAt: now,
      });

      if (liveBuyerPub) {
        const buyerPubPatch: Record<string, unknown> = {
          monthlyRechargePoints: nextPoints,
          monthlyRechargeMonth: currentMonth,
          vipTier: nextTier,
          vipExpiresAtMs: nextExpires,
          lastTxId: txId,
          updatedAt: now,
        };
        if (autoUnlockedVipTier > 0 && svipCfg.autoEquipOnUnlock) {
          buyerPubPatch.entryEffect = `svip${nextTier}_ride` as EntryEffectKey;
          const currentFrame = String(liveBuyerPub.avatarFrame || 'none');
          if (!currentFrame.startsWith('private_')) {
            buyerPubPatch.avatarFrame = `svip${nextTier}_frame` as AvatarFrameKey;
          }
        }
        tx.update(buyerPubRef, buyerPubPatch);
      }

      if (gearList.length > 0) {
        const grantExpiry =
          nextExpires > 0 ? nextExpires : Date.now() + validityDays * 24 * 60 * 60 * 1000;
        gearList.forEach((gear, idx) => {
          const invRef = gearRefs[idx];
          const invSnap = gearSnaps[idx];
          if (invSnap && invSnap.exists()) {
            const existing = invSnap.data() as StoreInventoryItem;
            tx.update(invRef, {
              itemName: clampStr(gear.itemName, 60),
              expiresAtMs:
                existing.expiresAtMs === 0
                  ? 0
                  : Math.max(existing.expiresAtMs || 0, grantExpiry),
              lastTxId: txId,
              updatedAt: now,
            });
          } else {
            tx.set(invRef, {
              id: `${order.uid}_${gear.itemType}_${gear.itemId}`,
              uid: order.uid,
              itemType: gear.itemType,
              itemId: gear.itemId,
              itemName: clampStr(gear.itemName, 60),
              expiresAtMs: grantExpiry,
              lastTxId: txId,
              purchasedAt: now,
              updatedAt: now,
            });
          }
        });
      }

      tx.update(orderRef, {
        status: 'completed',
        txId,
        note: clampStr(params.note || `Approved by ${adminProfile.displayName}`, 120),
        updatedAt: now,
      });

      const notifId = generateSafeDocId('notif');
      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: order.uid,
        senderUid: adminProfile.uid,
        senderName: clampStr(adminProfile.displayName, 40) || 'DOSTI Gateway',
        type: 'system',
        title:
          autoUnlockedVipTier > 0
            ? `Recharge Credited + SVIP ${autoUnlockedVipTier} Unlocked!`
            : `₹${liveOrder.amountInr} Recharge Credited!`,
        body: clampStr(
          autoUnlockedVipTier > 0
            ? `+${creditCoins.toLocaleString()} Coins added (${channelUpper} · ${liveOrder.orderCode}). SVIP ${autoUnlockedVipTier} Ride & Frame unlocked in your Bag!`
            : `+${creditCoins.toLocaleString()} DOSTI Coins added via ${channelUpper} (${liveOrder.orderCode}).`,
          240
        ),
        targetId: txId,
        isRead: false,
        createdAt: now,
      });

      return {
        txId,
        autoUnlockedVipTier,
        newBalance: nextBalance,
        liveBuyerPub,
        creditCoins,
      };
    });

    if (res.liveBuyerPub?.invitedByUid) {
      void recordReferralActivity(res.liveBuyerPub, { rechargeCoins: res.creditCoins });
    }

    return {
      txId: res.txId,
      autoUnlockedVipTier: res.autoUnlockedVipTier,
      newBalance: res.newBalance,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already been credited') || err.message.includes('not found'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `payment_orders/${order.id}`);
    throw err;
  }
}

export async function adminRejectPaymentOrder(params: {
  adminProfile: PublicProfile;
  order: PaymentOrder;
  reason?: string;
}): Promise<void> {
  const { adminProfile, order, reason } = params;
  const noteText = clampStr(reason || 'UTR / Payment not matched', 120);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payment_orders', order.id), {
      status: 'rejected',
      note: noteText,
      updatedAt: serverTimestamp(),
    });
    const notifId = generateSafeDocId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: order.uid,
      senderUid: adminProfile.uid,
      senderName: clampStr(adminProfile.displayName, 40) || 'DOSTI Gateway',
      type: 'admin_notice',
      title: `Order ${order.orderCode} Declined`,
      body: clampStr(
        `Your ₹${order.amountInr} payment order (${order.orderCode}) was declined: ${noteText}`,
        240
      ),
      targetId: order.id,
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payment_orders/${order.id}`);
    throw err;
  }
}







