import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  AtSign,
  Ban,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Coins,
  Copy,
  Crown,
  Flag,
  Gamepad2,
  Gem,
  Gift,
  Heart,
  ImagePlus,
  Lock,
  MessageCircle,
  Mic,
  MicOff,
  Power,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  ShieldOff,
  Smile,
  Sparkles,
  Swords,
  Trophy,
  Unlock,
  UserPlus,
  Users,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  getSvipBadgeClass,
  getSvipIdChipClass,
  getSvipIdClass,
  getSvipNameClass,
  YARI_ASSETS,
} from '../lib/assets';
import { formatDisplayId } from '../lib/crypto';
import {
  adminInitializeDefaultGifts,
  claimGlobalLuckyBag,
  claimRoomSeat,
  createGlobalLuckyBag,
  declineSeatInvite,
  followUser,
  formatBanRemaining,
  getOrCreateDirectThread,
  inviteUserToSeat,
  isRoomMemberCurrentlyBanned,
  leaveRoomSeat,
  leaveVoiceRoom,
  LUCKY_BAG_BANNER_DURATION_SEC,
  LUCKY_BAG_OPEN_WINDOW_SEC,
  parseRoomEntryNotice,
  reopenOwnVoiceRoom,
  ROOM_CLEAN_CHAT_PREFIX,
  ROOM_ENTRY_PREFIX,
  ROOM_SEAT_EMOJI_PREFIX,
  sendCoinsToUser,
  sendDirectMessage,
  sendRoomChatMessage,
  sendRoomCleanNotice,
  sendRoomEntryNotice,
  sendRoomSeatEmoji,
  sendVirtualGift,
  staffBulkUpdateSeats,
  staffKickOutUserFromRoom,
  staffUpdateRoomMember,
  staffUpdateSeat,
  submitReport,
  syncGameWalletDelta,
  syncOwnRoomNumberToOwnerId,
  toggleSelfSeatMute,
  unfollowUser,
  claimRocketLoot,
  getNextRocketLevel,
  getRocketLevelConfig,
  type ParsedRoomEntryNotice,
} from '../lib/firestoreService';
import { isUserLiveInRoom } from '../lib/presence';
import { syncUserDecorations } from '../lib/storeCatalog';
import {
  YariVoiceEngine,
  type RtcTokenStatus,
  type VoiceConnectionState,
} from '../lib/voiceEngine';
import {
  formatCompactCoins,
  getGiftsForCategory,
  resolveAnchorCatalogGiftId,
  resolveGiftVisualById,
  ROOM_GIFT_CATEGORIES,
  type CuratedRoomGift,
  type RoomGiftCategory,
} from '../lib/roomGiftCatalog';
import {
  UNIFIED_ROOM_EMOJIS,
  rollRoomEmojiReaction,
  type RoomEmojiItem,
} from '../lib/roomEmojiCatalog';
import { getStoreEntryById, type StoreEntryItem } from '../lib/storeCatalog';
import { getMicSkinSpec, resolveRoomThemeBackdrop } from '../lib/roomThemeCatalog';
import { RoomEntryBanner } from './EntryRideArtwork';
import type {
  DirectMessage,
  DirectThread,
  GiftCatalogItem,
  LuckyBagDrop,
  ModerationReport,
  PublicProfile,
  RocketEvent,
  RocketSettings,
  RoomKickDuration,
  RoomMember,
  RoomMessage,
  RoomRole,
  RoomSeat,
  UserPrivate,
  VoiceRoom,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { UserProfileModal } from './UserProfileModal';
import { CustomizedGiftFrame } from './CustomizedGiftFrame';
import {
  GiftOverlay,
  getGiftEventDurationMs,
  type QueuedGiftEvent,
} from './GiftOverlay';
import { RoomGamesModal, type ActiveMiniGame } from './RoomGamesModal';
import {
  RocketLiftoffOverlay,
  RocketRewardResultModal,
  RoomRocketModal,
  type RocketPersonalPayout,
} from './RoomRocketStudio';
import { RocketShipArt } from './RocketArtwork';
import { unlockRocketAudio } from '../lib/rocketAudio';
import {
  playSvipEntrySound,
  stopSvipEntrySound,
  unlockSvipEntryAudio,
} from '../lib/svipEntryAudio';
import { RoomOwnerControlModal } from './RoomOwnerControlModal';
import { ShareLinkModal } from './ShareLinkModal';
import { LuckyBagPouchArtwork } from './GlobalLuckyBagBanner';
import {
  LuckyBagEnvelopeModal,
  type LuckyBagGrabOutcome,
} from './LuckyBagEnvelopeModal';
import {
  extractYouTubeVideoId,
  inferMediaKindFromUrl,
  RoomFloatingMediaBar,
  RoomMediaModal,
  type RoomMediaTrack,
} from './RoomMediaPlayer';
import {
  deleteLocalMediaTrack,
  fileToStoredRecord,
  loadLocalMediaTracks,
  recordToBlobUrl,
  saveLocalMediaTracks,
} from '../lib/localMediaStore';

export interface MinimizedRoomInfo {
  title: string;
  roomNumber: string;
  hostAvatar: string;
  hostName: string;
  activeCount: number;
  isSpeaking: boolean;
}

interface VoiceRoomScreenProps {
  roomId: string;
  profile: PublicProfile;
  userPrivate: UserPrivate;
  isGlobalAdmin: boolean;
  isMinimized?: boolean;
  onMinimize?: () => void;
  onExit: () => void;
  onOpenWallet: () => void;
  onOpenAdminGifts?: () => void;
  onOpenRocketAdmin?: () => void;
  rocketSettings?: RocketSettings | null;
  openRocketSignal?: number;
  openLuckyBagSignal?: { bagId: string; seq: number } | null;
  openExitOverlaySignal?: number;
  onRoomSnapshot?: (info: MinimizedRoomInfo) => void;
}

const ROLE_LABELS: Record<RoomRole, string> = {
  host: 'Owner',
  co_host: 'Co-Host',
  admin: 'Room Admin',
  moderator: 'Mod',
  listener: 'Listener',
};

const GIFT_QUANTITIES = [1, 10, 66, 99];

function makeGiftBurstKey(senderKey: string, giftKey: string, recipientName: string): string {
  return `${senderKey.trim().toLowerCase()}::${giftKey.trim().toLowerCase()}::${recipientName.trim().toLowerCase()}`;
}

interface ActiveComboState {
  gift: CuratedRoomGift;
  recipientUid: string;
  recipientName: string;
  quantity: number;
  count: number;
  expiresAt: number;
}

export function VoiceRoomScreen({
  roomId,
  profile,
  userPrivate,
  isGlobalAdmin,
  isMinimized = false,
  onMinimize,
  onExit,
  onOpenWallet,
  onOpenAdminGifts,
  onOpenRocketAdmin,
  rocketSettings = null,
  openRocketSignal = 0,
  openLuckyBagSignal = null,
  openExitOverlaySignal = 0,
  onRoomSnapshot,
}: VoiceRoomScreenProps) {
  const [room, setRoom] = useState<VoiceRoom | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [seats, setSeats] = useState<RoomSeat[]>([]);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [roomOnlineProfiles, setRoomOnlineProfiles] = useState<PublicProfile[]>([]);
  const [roomPresenceLoaded, setRoomPresenceLoaded] = useState(false);
  const [inspectFullProfileUid, setInspectFullProfileUid] = useState<string | null>(null);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const cleanedGhostSeatRef = useRef<Map<string, number>>(new Map());
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [roomGiftHistory, setRoomGiftHistory] = useState<RoomMessage[]>([]);
  const [gifts, setGifts] = useState<GiftCatalogItem[]>([]);
  const [chatText, setChatText] = useState('');
  const [showChatInput, setShowChatInput] = useState(false);

  // Live WebRTC / Voice engine state
  const engineRef = useRef<YariVoiceEngine | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceConnectionState>('disconnected');
  const [speakingLevels, setSpeakingLevels] = useState<Record<string, number>>({});
  const [remotePeerCount, setRemotePeerCount] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [rtcStatus, setRtcStatus] = useState<RtcTokenStatus | null>(null);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);

  // Interactive modals & sheets
  const [selectedSeat, setSelectedSeat] = useState<RoomSeat | null>(null);
  const [selectedSeatProfile, setSelectedSeatProfile] = useState<PublicProfile | null>(null);
  const [isFollowingSelected, setIsFollowingSelected] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [invitePickerSeatIndex, setInvitePickerSeatIndex] = useState<number | null>(null);
  const [inviteSearchQuery, setInviteSearchQuery] = useState('');

  // Gift Drawer & Combo state
  const [showGiftSheet, setShowGiftSheet] = useState(false);
  const [giftCategory, setGiftCategory] = useState<RoomGiftCategory>('Gifts');
  const [giftRecipientUid, setGiftRecipientUid] = useState<string>('');
  const [giftRecipientName, setGiftRecipientName] = useState<string>('');
  const [selectedRecipientUids, setSelectedRecipientUids] = useState<string[]>([]);
  const [selectedGiftId, setSelectedGiftId] = useState<string | null>(null);
  const [giftQuantity, setGiftQuantity] = useState<number>(1);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [sendingGiftId, setSendingGiftId] = useState<string | null>(null);
  const [initializingGifts, setInitializingGifts] = useState(false);
  const [activeCombo, setActiveCombo] = useState<ActiveComboState | null>(null);
  const [comboProgress, setComboProgress] = useState<number>(100);

  // Games Hub, Lucky Bags & PK Battle
  const [showGamesModal, setShowGamesModal] = useState(false);
  const [gamesInitialView, setGamesInitialView] = useState<ActiveMiniGame>('hub');
  const [showMediaModal, setShowMediaModal] = useState(false);
  const [mediaModalMode, setMediaModalMode] = useState<'video_music' | 'music'>('video_music');
  const [mediaTracks, setMediaTracks] = useState<RoomMediaTrack[]>(() => {
    try {
      const raw = window.localStorage.getItem(`yari_room_media_playlist_${profile.uid}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((t): t is RoomMediaTrack => Boolean(t && t.id && t.url && t.source === 'playlist'))
        : [];
    } catch {
      return [];
    }
  });
  const [currentMediaId, setCurrentMediaId] = useState<string | null>(null);
  const [mediaPlaying, setMediaPlaying] = useState(false);
  const [mediaLooping, setMediaLooping] = useState(true);
  const [mediaMuted, setMediaMuted] = useState(false);
  const [mediaVolume, setMediaVolume] = useState(0.85);
  const [mediaTimeSec, setMediaTimeSec] = useState(0);
  const [mediaDurationSec, setMediaDurationSec] = useState(0);
  const [mediaVideoExpanded, setMediaVideoExpanded] = useState(true);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const roomAudioElRef = useRef<HTMLAudioElement | null>(null);
  const roomVideoElRef = useRef<HTMLVideoElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const [luckyBags, setLuckyBags] = useState<LuckyBagDrop[]>([]);
  const [selectedLuckyBagId, setSelectedLuckyBagId] = useState<string | null>(null);
  const [luckyBagOutcomes, setLuckyBagOutcomes] = useState<Record<string, LuckyBagGrabOutcome>>({});
  const [luckyBagClockMs, setLuckyBagClockMs] = useState<number>(() => Date.now());
  const [hiddenMessageIds, setHiddenMessageIds] = useState<Set<string>>(() => new Set());
  const [activeEntryBanner, setActiveEntryBanner] = useState<{
    entry: StoreEntryItem;
    userName: string;
    userAvatar?: string;
    avatarFrame?: string;
    vipTier: number;
    level: number;
    yariId: string;
  } | null>(null);
  const [activeEntryCard, setActiveEntryCard] = useState<{
    id: string;
    uid: string;
    displayName: string;
    avatarUrl?: string;
    avatarFrame?: string;
    vipTier: number;
    level: number;
    yariId: string;
  } | null>(null);
  const [coinTransferTarget, setCoinTransferTarget] = useState<PublicProfile | null>(null);
  const [coinTransferAmount, setCoinTransferAmount] = useState('10000');
  const [coinTransferBusy, setCoinTransferBusy] = useState(false);
  const entryAnnouncedRoomRef = useRef<string>('');
  const entryBannerTimerRef = useRef<number | null>(null);
  const entryCardTimerRef = useRef<number | null>(null);

  const triggerRoomEntryVisuals = (info: {
    id: string;
    uid: string;
    displayName: string;
    avatarUrl?: string;
    avatarFrame?: string;
    entryId?: string;
    vipTier: number;
    level: number;
    yariId: string;
  }) => {
    const svipFallbackEntry =
      info.vipTier >= 1 && info.vipTier <= 9
        ? getStoreEntryById(`svip${info.vipTier}_ride`)
        : null;
    const equippedEntry = getStoreEntryById(info.entryId) || svipFallbackEntry;
    if (equippedEntry) {
      setActiveEntryBanner({
        entry: equippedEntry,
        userName: info.displayName,
        userAvatar: info.avatarUrl,
        avatarFrame: info.avatarFrame,
        vipTier: info.vipTier,
        level: info.level,
        yariId: info.yariId,
      });
      if (entryBannerTimerRef.current) window.clearTimeout(entryBannerTimerRef.current);
      entryBannerTimerRef.current = window.setTimeout(() => setActiveEntryBanner(null), 3000);
    }
    if (info.vipTier >= 1 || equippedEntry) {
      playSvipEntrySound({
        vipTier: info.vipTier,
        artType: equippedEntry?.artType,
      });
    }
    setActiveEntryCard({
      id: info.id,
      uid: info.uid,
      displayName: info.displayName,
      avatarUrl: info.avatarUrl,
      avatarFrame: info.avatarFrame,
      vipTier: info.vipTier,
      level: info.level,
      yariId: info.yariId,
    });
    if (entryCardTimerRef.current) window.clearTimeout(entryCardTimerRef.current);
    entryCardTimerRef.current = window.setTimeout(() => setActiveEntryCard(null), 3000);
  };

  useEffect(() => {
    triggerRoomEntryVisuals({
      id: `self_entry_${roomId}_${Date.now()}`,
      uid: profile.uid,
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      avatarFrame: profile.avatarFrame,
      entryId: profile.entryEffect,
      vipTier: profile.vipTier,
      level: profile.level,
      yariId: profile.yariId,
    });
    if (entryAnnouncedRoomRef.current !== roomId) {
      entryAnnouncedRoomRef.current = roomId;
      void sendRoomEntryNotice({
        roomId,
        profile,
        entryId: profile.entryEffect,
      }).then((msgId) => {
        if (msgId) {
          myEntryMsgIdRef.current = msgId;
        }
      });
    }
    return () => {
      if (entryBannerTimerRef.current) window.clearTimeout(entryBannerTimerRef.current);
      if (entryCardTimerRef.current) window.clearTimeout(entryCardTimerRef.current);
      stopSvipEntrySound();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  // Reset Lucky Bag modal state whenever entering a room
  useEffect(() => {
    setSelectedLuckyBagId(null);
    setLuckyBagOutcomes({});
  }, [roomId]);

  // Smooth countdown clock while any Lucky Bag is live or open in modal
  useEffect(() => {
    if (luckyBags.length === 0 && !selectedLuckyBagId) return;
    setLuckyBagClockMs(Date.now());
    const id = window.setInterval(() => setLuckyBagClockMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [luckyBags.length, selectedLuckyBagId]);

  // Real-time room Lucky Bags synced from Firestore so every user in the room can grab them
  useEffect(() => {
    const q = query(
      collection(db, 'lucky_bags'),
      where('roomId', '==', roomId),
      limit(12)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const liveDrops: LuckyBagDrop[] = snap.docs
          .map((d) => d.data() as LuckyBagDrop)
          .filter((b) => b.expiresAtMs > now)
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
          .slice(0, 6);
        setLuckyBags(liveDrops);
      },
      () => {
        // Keep existing local cards on transient error
      }
    );
    return unsub;
  }, [roomId, profile.uid]);
  const [pkBattle, setPkBattle] = useState<{
    active: boolean;
    leftName: string;
    rightName: string;
    leftScore: number;
    rightScore: number;
    secondsLeft: number;
  }>({
    active: false,
    leftName: 'Team Gold',
    rightName: 'Team Royal',
    leftScore: 0,
    rightScore: 0,
    secondsLeft: 180,
  });

  // In-room quick DM drawer
  const [showDmDrawer, setShowDmDrawer] = useState(false);
  const [dmThreads, setDmThreads] = useState<DirectThread[]>([]);
  const [activeDmThread, setActiveDmThread] = useState<DirectThread | null>(null);
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([]);
  const [dmDraft, setDmDraft] = useState('');

  // Other modals
  const [showMembersDrawer, setShowMembersDrawer] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showRoomCoinModal, setShowRoomCoinModal] = useState(false);
  const [roomCoinPeriod, setRoomCoinPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [roomCoinRoleTab, setRoomCoinRoleTab] = useState<'senders' | 'receivers'>('senders');
  const [showAudioInfoModal, setShowAudioInfoModal] = useState(false);
  const [showExitOverlay, setShowExitOverlay] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    type: 'user' | 'room';
    id: string;
    name: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<ModerationReport['reason']>('harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Live animated gift overlay queue & seat emoji reactions
  const [giftQueue, setGiftQueue] = useState<QueuedGiftEvent[]>([]);
  const [currentGiftEvent, setCurrentGiftEvent] = useState<QueuedGiftEvent | null>(null);
  const giftQueueRef = useRef<QueuedGiftEvent[]>([]);
  giftQueueRef.current = giftQueue;
  const currentGiftEventRef = useRef<QueuedGiftEvent | null>(null);
  currentGiftEventRef.current = currentGiftEvent;
  const recentGiftBurstRef = useRef<Map<string, { expiresAt: number }>>(new Map());
  const inFlightGiftBurstRef = useRef<Set<string>>(new Set());
  const [showCustomGiftRules, setShowCustomGiftRules] = useState(false);
  const [showEmojiDrawer, setShowEmojiDrawer] = useState(false);
  const [seatEmojisByUid, setSeatEmojisByUid] = useState<
    Record<string, { id: string; emoji: string; badge?: string; expiresAt: number }>
  >({});
  const [floatingUnseatedEmoji, setFloatingUnseatedEmoji] = useState<{
    id: string;
    emoji: string;
    badge?: string;
    senderName: string;
  } | null>(null);
  const seenGiftIdsRef = useRef<Set<string>>(new Set());
  const seenSeatEmojiIdsRef = useRef<Set<string>>(new Set());
  const seenEntryNoticeIdsRef = useRef<Set<string>>(new Set());
  const initialMsgsLoadedRef = useRef(false);
  const roomEnteredAtMsRef = useRef<number>(Date.now());
  const baselineServerMaxMsRef = useRef<number>(0);
  const entryServerTimeMsRef = useRef<number>(0);
  const serverClockOffsetMsRef = useRef<number>(0);
  const myEntryMsgIdRef = useRef<string | null>(null);
  const giftsRef = useRef<GiftCatalogItem[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  // Live 5-Level Room Rocket state (9->1 countdown + automatic Reward Popup)
  const [roomRocket, setRoomRocket] = useState<RocketEvent | null>(null);
  const [showRocketModal, setShowRocketModal] = useState(false);
  const [liftoffRocket, setLiftoffRocket] = useState<RocketEvent | null>(null);
  const [rewardResultRocket, setRewardResultRocket] = useState<RocketEvent | null>(null);
  const [rocketPersonalPayout, setRocketPersonalPayout] = useState<RocketPersonalPayout | null>(
    null
  );
  const [rocketClockMs, setRocketClockMs] = useState(() => Date.now());
  const seenRocketLaunchRef = useRef<string>('');
  const settledRocketLaunchRef = useRef<string>('');

  // Moderation & Kick-Out live enforcement state
  const [kickedNotice, setKickedNotice] = useState<{
    reason: string;
    remaining: string;
    kickedBy: string;
  } | null>(null);
  const [memberKickPickerUid, setMemberKickPickerUid] = useState<string | null>(null);
  const [seatModBusy, setSeatModBusy] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Keep mic permission & audio unlock banners strictly <= 3 seconds (never stick across top)
  useEffect(() => {
    if (!micError) return;
    const t = window.setTimeout(() => setMicError(null), 3000);
    return () => window.clearTimeout(t);
  }, [micError]);

  useEffect(() => {
    if (!audioBlocked) return;
    const unlockOnGesture = () => {
      void engineRef.current?.unlockAudioPlayback();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
    };
  }, [audioBlocked]);

  // Keep phone screen awake while seated or listening inside a live DOSTI voice room
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    let disposed = false;

    const requestWakeLock = async () => {
      if (disposed || document.visibilityState !== 'visible') return;
      const wl = (navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      }).wakeLock;
      if (!wl) return;
      try {
        sentinel = await wl.request('screen');
      } catch {
        // Ignore browser/OS wake lock restrictions
      }
    };

    void requestWakeLock();
    const onVisChange = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisChange);
      if (sentinel) {
        void sentinel.release().catch(() => {});
        sentinel = null;
      }
    };
  }, [roomId]);

  // Open Keep / Exit overlay whenever hardware Back / swipe-back is intercepted
  useEffect(() => {
    if (openExitOverlaySignal > 0) {
      setShowExitOverlay(true);
    }
  }, [openExitOverlaySignal]);

  // Record this visited room in Mine -> Recently history (excluding own room which is pinned on top)
  useEffect(() => {
    if (!room || room.hostId === profile.uid) return;
    try {
      const storageKey = `yari_recent_rooms_${profile.uid}`;
      const raw = window.localStorage.getItem(storageKey);
      const existing = raw ? (JSON.parse(raw) as Array<Record<string, unknown>>) : [];
      const filtered = Array.isArray(existing)
        ? existing.filter((item) => item && item.id !== room.id)
        : [];
      const entry = {
        id: room.id,
        roomNumber: room.roomNumber,
        title: room.title,
        announcement: room.announcement || '',
        hostId: room.hostId,
        hostName: room.hostName,
        hostAvatar: room.hostAvatar || '',
        roomAvatar: room.roomAvatar || '',
        backgroundKey: room.backgroundKey || 'royal',
        maxSeats: room.maxSeats || 10,
        visitedAt: Date.now(),
      };
      window.localStorage.setItem(storageKey, JSON.stringify([entry, ...filtered].slice(0, 30)));
    } catch {
      // Ignore storage errors
    }
  }, [room, profile.uid]);

  // Subscribe to Room, Seats, Members, Messages, and Gift Catalog
  useEffect(() => {
    roomEnteredAtMsRef.current = Date.now();
    baselineServerMaxMsRef.current = 0;
    entryServerTimeMsRef.current = 0;
    serverClockOffsetMsRef.current = 0;
    myEntryMsgIdRef.current = null;
    seenGiftIdsRef.current = new Set();
    recentGiftBurstRef.current.clear();
    inFlightGiftBurstRef.current.clear();
    seenSeatEmojiIdsRef.current = new Set();
    seenEntryNoticeIdsRef.current = new Set();
    initialMsgsLoadedRef.current = false;
    setMessages([]);
    setHiddenMessageIds(new Set());
    setGiftQueue([]);
    setCurrentGiftEvent(null);
    setSeatEmojisByUid({});
    setFloatingUnseatedEmoji(null);

    // Calibrate server clock offset immediately via /api/health so receiver animations aren't dropped by local clock skew
    void fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { serverTimeMs?: number } | null) => {
        if (data && typeof data.serverTimeMs === 'number' && entryServerTimeMsRef.current === 0) {
          serverClockOffsetMsRef.current = data.serverTimeMs - Date.now();
        }
      })
      .catch(() => {
        // Non-fatal
      });

    const unsubRoom = onSnapshot(
      doc(db, 'rooms', roomId),
      (snap) => {
        if (!snap.exists()) {
          setRoom(null);
          return;
        }
        setRoom(snap.data() as VoiceRoom);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `rooms/${roomId}`)
    );

    const seatsQ = query(
      collection(db, 'rooms', roomId, 'seats'),
      where('seatIndex', '>=', 0),
      orderBy('seatIndex', 'asc'),
      limit(20)
    );
    const unsubSeats = onSnapshot(
      seatsQ,
      (snap) => setSeats(snap.docs.map((d) => d.data() as RoomSeat)),
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/seats`)
    );

    const membersQ = query(
      collection(db, 'rooms', roomId, 'members'),
      where('isBanned', '==', false),
      limit(100)
    );
    const unsubMembers = onSnapshot(
      membersQ,
      (snap) => setMembers(snap.docs.map((d) => d.data() as RoomMember)),
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/members`)
    );

    const msgsQ = query(
      collection(db, 'rooms', roomId, 'messages'),
      where('roomId', '==', roomId),
      orderBy('createdAt', 'asc'),
      limitToLast(80)
    );
    const unsubMessages = onSnapshot(
      msgsQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as RoomMessage);
        setMessages(list);

        // Calibrate exact Firestore server clock offset once our own entry doc receives its server timestamp
        if (myEntryMsgIdRef.current) {
          const ownEntryDoc = list.find((m) => m.id === myEntryMsgIdRef.current);
          const ownCreatedMs = ownEntryDoc?.createdAt?.toMillis?.() ?? null;
          if (ownCreatedMs !== null && entryServerTimeMsRef.current === 0) {
            entryServerTimeMsRef.current = ownCreatedMs;
            serverClockOffsetMsRef.current = ownCreatedMs - Date.now();
          }
        }

        if (!initialMsgsLoadedRef.current) {
          // Auto-clean: hide & suppress ALL pre-entry chat, gift, emoji, and entry notices
          // Wait for the server snapshot (!snap.metadata.fromCache) so cached/pending writes never flip the baseline prematurely
          setHiddenMessageIds((prev) => {
            const next = new Set(prev);
            for (const m of list) {
              // Keep our own current-visit entry notice visible if it arrived in this snapshot
              if (myEntryMsgIdRef.current && m.id === myEntryMsgIdRef.current) continue;
              next.add(m.id);
            }
            return next;
          });
          let maxServerMs = baselineServerMaxMsRef.current;
          list.forEach((m) => {
            if (m.type === 'gift') seenGiftIdsRef.current.add(m.id);
            if (m.text?.startsWith(ROOM_SEAT_EMOJI_PREFIX)) {
              seenSeatEmojiIdsRef.current.add(m.id);
            }
            if (m.text?.startsWith(ROOM_ENTRY_PREFIX)) {
              seenEntryNoticeIdsRef.current.add(m.id);
            }
            const ts = m.createdAt?.toMillis?.() ?? null;
            if (ts !== null && (!myEntryMsgIdRef.current || m.id !== myEntryMsgIdRef.current)) {
              if (ts > maxServerMs) maxServerMs = ts;
            }
          });
          if (!snap.metadata.fromCache) {
            baselineServerMaxMsRef.current = maxServerMs;
            initialMsgsLoadedRef.current = true;
          }
          return;
        }

        const nowLocalMs = Date.now();
        const approxServerNowMs = nowLocalMs + serverClockOffsetMsRef.current;
        const entryCutoffMs =
          entryServerTimeMsRef.current > 0
            ? entryServerTimeMsRef.current - 3_000
            : roomEnteredAtMsRef.current + serverClockOffsetMsRef.current - 4_000;

        const newlyArrived: QueuedGiftEvent[] = [];
        const incomingSeatEmojis: Array<{
          uid: string;
          id: string;
          emoji: string;
          badge?: string;
        }> = [];
        for (const m of list) {
          const msgCreatedMs = m.createdAt?.toMillis?.() ?? null;
          const isPreEntryHistory =
            msgCreatedMs !== null &&
            ((baselineServerMaxMsRef.current > 0 && msgCreatedMs <= baselineServerMaxMsRef.current) ||
              msgCreatedMs < entryCutoffMs);

          if (m.text?.startsWith(ROOM_ENTRY_PREFIX) && !seenEntryNoticeIdsRef.current.has(m.id)) {
            if (isPreEntryHistory || snap.metadata.fromCache) {
              continue;
            }
            if (msgCreatedMs === null && m.senderId === profile.uid) {
              continue;
            }
            if (msgCreatedMs !== null && approxServerNowMs - msgCreatedMs > 30_000) {
              seenEntryNoticeIdsRef.current.add(m.id);
              continue;
            }
            seenEntryNoticeIdsRef.current.add(m.id);
            if (m.senderId !== profile.uid) {
              const parsedEntry = parseRoomEntryNotice(m.text);
              if (parsedEntry) {
                const matchedProfile = roomProfileByUidRef.current.get(m.senderId);
                triggerRoomEntryVisuals({
                  id: m.id,
                  uid: m.senderId,
                  displayName: parsedEntry.displayName,
                  avatarUrl: matchedProfile?.avatarUrl,
                  avatarFrame: parsedEntry.avatarFrame,
                  entryId: parsedEntry.entryId,
                  vipTier: parsedEntry.vipTier,
                  level: parsedEntry.level,
                  yariId: parsedEntry.yariId,
                });
              }
            }
            continue;
          }

          if (m.text?.startsWith(ROOM_SEAT_EMOJI_PREFIX) && !seenSeatEmojiIdsRef.current.has(m.id)) {
            if (isPreEntryHistory || snap.metadata.fromCache) {
              continue;
            }
            if (msgCreatedMs === null && m.senderId === profile.uid) {
              continue;
            }
            if (msgCreatedMs !== null && approxServerNowMs - msgCreatedMs > 30_000) {
              seenSeatEmojiIdsRef.current.add(m.id);
              continue;
            }
            seenSeatEmojiIdsRef.current.add(m.id);
            const payload = m.text.slice(ROOM_SEAT_EMOJI_PREFIX.length);
            const [rawEmoji, rawBadge] = payload.split('|');
            if (rawEmoji) {
              incomingSeatEmojis.push({
                uid: m.senderId,
                id: m.id,
                emoji: rawEmoji,
                badge: rawBadge || undefined,
              });
            }
            continue;
          }

          if (m.type === 'gift' && !seenGiftIdsRef.current.has(m.id)) {
            // Never replay pre-entry, cached, unresolved-self, or expired (>45s old) gifts
            if (isPreEntryHistory || snap.metadata.fromCache) {
              continue;
            }
            if (msgCreatedMs === null && m.senderId === profile.uid) {
              continue;
            }
            if (msgCreatedMs !== null && approxServerNowMs - msgCreatedMs > 45_000) {
              seenGiftIdsRef.current.add(m.id);
              continue;
            }
            seenGiftIdsRef.current.add(m.id);

            const visual = resolveGiftVisualById(m.giftId, giftsRef.current);
            const qtyMatch = m.giftName.match(/×(\d+)$/);
            const quantity = qtyMatch ? Number(qtyMatch[1]) : 1;
            const cleanName = m.giftName.replace(/\s*×\d+$/, '');
            const recipientLabel = m.recipientName || 'Host';
            const burstKey = makeGiftBurstKey(
              m.senderId || m.senderName,
              m.giftId || cleanName || 'gift',
              recipientLabel
            );
            // If our own local send for this burst is currently in flight, skip snapshot echo so it plays once cleanly
            if (m.senderId === profile.uid && inFlightGiftBurstRef.current.has(burstKey)) {
              continue;
            }
            const baseEvent: QueuedGiftEvent = {
              id: m.id,
              burstKey,
              senderName: m.senderName,
              recipientName: recipientLabel,
              giftName: cleanName || 'Virtual Gift',
              giftCoins: m.giftCoins,
              quantity,
              comboCount: 1,
              iconKey: visual.iconKey,
              category: visual.category,
              emblem: visual.emblem,
              imageUrl: visual.imageUrl,
              videoUrl: visual.videoUrl,
              durationSec: visual.durationSec,
              customerNote: visual.customerNote,
              animationStyle: visual.animationStyle,
              accentFrom: visual.accentFrom,
              accentTo: visual.accentTo,
              luckyBonusLabel:
                visual.luckyMaxMultiplier && m.giftCoins >= 500
                  ? `Lucky Charm Activated!`
                  : undefined,
              enqueuedAtMs: nowLocalMs,
            };

            const now = Date.now();
            const durationMs = getGiftEventDurationMs(baseEvent);
            const existingBurst = recentGiftBurstRef.current.get(burstKey);
            const alreadyPlayingOrQueued =
              currentGiftEventRef.current?.burstKey === burstKey ||
              giftQueueRef.current.some((q) => q.burstKey === burstKey) ||
              newlyArrived.some((q) => q.burstKey === burstKey);

            if ((existingBurst && now < existingBurst.expiresAt) || alreadyPlayingOrQueued) {
              // Suppress duplicate gift replays during a combo/repeat burst; update active counters in-place
              recentGiftBurstRef.current.set(burstKey, {
                expiresAt: now + Math.max(durationMs + 10000, 18000),
              });
              if (currentGiftEventRef.current?.burstKey === burstKey) {
                setCurrentGiftEvent((prev) =>
                  prev && prev.burstKey === burstKey
                    ? {
                        ...prev,
                        giftCoins: prev.giftCoins + m.giftCoins,
                        quantity: prev.quantity + quantity,
                        comboCount: (prev.comboCount ?? 1) + 1,
                      }
                    : prev
                );
              } else {
                const idxInBatch = newlyArrived.findIndex((q) => q.burstKey === burstKey);
                if (idxInBatch >= 0) {
                  const cur = newlyArrived[idxInBatch];
                  newlyArrived[idxInBatch] = {
                    ...cur,
                    giftCoins: cur.giftCoins + m.giftCoins,
                    quantity: cur.quantity + quantity,
                    comboCount: (cur.comboCount ?? 1) + 1,
                  };
                } else {
                  setGiftQueue((prev) =>
                    prev.map((q) =>
                      q.burstKey === burstKey
                        ? {
                            ...q,
                            giftCoins: q.giftCoins + m.giftCoins,
                            quantity: q.quantity + quantity,
                            comboCount: (q.comboCount ?? 1) + 1,
                          }
                        : q
                    )
                  );
                }
              }
            } else {
              recentGiftBurstRef.current.set(burstKey, {
                expiresAt: now + Math.max(durationMs + 10000, 18000),
              });
              newlyArrived.push(baseEvent);
            }

            // Boost live PK score if active
            setPkBattle((prev) => {
              if (!prev.active) return prev;
              const goesLeft = m.recipientName === prev.leftName || Math.random() > 0.45;
              return {
                ...prev,
                leftScore: goesLeft ? prev.leftScore + m.giftCoins : prev.leftScore,
                rightScore: !goesLeft ? prev.rightScore + m.giftCoins : prev.rightScore,
              };
            });
          }
        }
        if (incomingSeatEmojis.length > 0) {
          const now = Date.now();
          setSeatEmojisByUid((prev) => {
            const next = { ...prev };
            for (const item of incomingSeatEmojis) {
              const existing = next[item.uid];
              // Avoid resetting keyframe animation if our own optimistic reaction just played
              if (
                item.uid === profile.uid &&
                existing &&
                existing.id.startsWith('local_') &&
                existing.emoji === item.emoji &&
                now < existing.expiresAt - 2500
              ) {
                continue;
              }
              next[item.uid] = {
                id: item.id,
                emoji: item.emoji,
                badge: item.badge,
                expiresAt: now + 4400,
              };
            }
            return next;
          });
        }
        if (newlyArrived.length > 0) {
          setGiftQueue((prev) => [...prev, ...newlyArrived]);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/messages`)
    );

    const giftHistoryQ = query(
      collection(db, 'rooms', roomId, 'messages'),
      where('roomId', '==', roomId),
      orderBy('createdAt', 'desc'),
      limit(400)
    );
    const unsubGiftHistory = onSnapshot(
      giftHistoryQ,
      (snap) => {
        const giftRows = snap.docs
          .map((d) => d.data() as RoomMessage)
          .filter((m) => m.type === 'gift' && Number(m.giftCoins) > 0);
        setRoomGiftHistory(giftRows);
      },
      () => {
        // Fallback smoothly to live messages window if history listener is unavailable
      }
    );

    const giftsQ = query(
      collection(db, 'gifts_catalog'),
      where('isActive', '==', true),
      limit(500)
    );
    const unsubGifts = onSnapshot(
      giftsQ,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as GiftCatalogItem)
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        giftsRef.current = list;
        setGifts(list);
      },
      () => setGifts([])
    );

    const unsubRocket = onSnapshot(
      doc(db, 'rocket_events', roomId),
      (snap) => {
        if (!snap.exists()) {
          setRoomRocket(null);
          return;
        }
        const data = snap.data() as RocketEvent;
        setRoomRocket(data);
        const isLive =
          data.status === 'launched' &&
          data.endsAtMs > Date.now() &&
          data.lootPoolRemaining >= 1_000;
        if (isLive && data.currentLaunchId) {
          if (seenRocketLaunchRef.current !== data.currentLaunchId) {
            seenRocketLaunchRef.current = data.currentLaunchId;
            setLiftoffRocket(data);
          } else {
            // Keep Top 1 contributor & remaining pool fresh while countdown runs
            setLiftoffRocket((prev) =>
              prev && prev.currentLaunchId === data.currentLaunchId ? data : prev
            );
          }
        }
      },
      () => setRoomRocket(null)
    );

    // Watch own membership record so instant 24h / 7d / Permanent kicks disconnect immediately
    const unsubSelfMember = onSnapshot(
      doc(db, 'rooms', roomId, 'members', profile.uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as RoomMember;
        if (isRoomMemberCurrentlyBanned(data)) {
          engineRef.current?.disconnect();
          setKickedNotice({
            reason: data.banReason || 'Removed by Room Owner / Admin',
            remaining: formatBanRemaining(data.bannedUntilMs),
            kickedBy: data.bannedByName || 'Room Staff',
          });
        }
      },
      () => {
        // Ignore transient read errors
      }
    );

    // Watch live online presence for users currently inside this room
    setRoomPresenceLoaded(false);
    let fallbackUnsub: (() => void) | null = null;
    const roomPresenceQ = query(
      collection(db, 'public_profiles'),
      where('isBanned', '==', false),
      where('currentRoomId', '==', roomId),
      limit(100)
    );
    const unsubRoomPresence = onSnapshot(
      roomPresenceQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PublicProfile);
        syncUserDecorations(list);
        setRoomOnlineProfiles(list);
        setRoomPresenceLoaded(true);
      },
      () => {
        // Fallback if composite query is unavailable: subscribe to non-banned profiles and filter locally
        const fallbackQ = query(
          collection(db, 'public_profiles'),
          where('isBanned', '==', false),
          limit(120)
        );
        fallbackUnsub = onSnapshot(
          fallbackQ,
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as PublicProfile)
              .filter((u) => u.currentRoomId === roomId);
            syncUserDecorations(list);
            setRoomOnlineProfiles(list);
            setRoomPresenceLoaded(true);
          },
          () => {
            setRoomPresenceLoaded(true);
          }
        );
      }
    );

    const presenceTickId = window.setInterval(() => setPresenceNowMs(Date.now()), 15_000);

    return () => {
      window.clearInterval(presenceTickId);
      setGiftQueue([]);
      setCurrentGiftEvent(null);
      recentGiftBurstRef.current.clear();
      inFlightGiftBurstRef.current.clear();
      unsubRoom();
      unsubSeats();
      unsubMembers();
      unsubMessages();
      unsubGiftHistory();
      unsubGifts();
      unsubRocket();
      unsubSelfMember();
      unsubRoomPresence();
      if (fallbackUnsub) fallbackUnsub();
    };
  }, [roomId, profile.uid]);

  useEffect(() => {
    if (openRocketSignal > 0) {
      setShowRocketModal(true);
    }
  }, [openRocketSignal]);

  useEffect(() => {
    if (openLuckyBagSignal?.bagId) {
      setSelectedLuckyBagId(openLuckyBagSignal.bagId);
    }
  }, [openLuckyBagSignal?.seq, openLuckyBagSignal?.bagId]);

  const currentMediaTrack = useMemo(
    () => (currentMediaId ? mediaTracks.find((t) => t.id === currentMediaId) ?? null : null),
    [currentMediaId, mediaTracks]
  );

  const getActiveMediaEl = (): HTMLMediaElement | null => {
    if (!currentMediaTrack) return null;
    if (currentMediaTrack.kind === 'audio') return roomAudioElRef.current;
    if (currentMediaTrack.kind === 'video') return roomVideoElRef.current;
    return null;
  };

  // Load saved local downloaded songs from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    void loadLocalMediaTracks(profile.uid).then((rows) => {
      if (cancelled || rows.length === 0) return;
      const hydrated: RoomMediaTrack[] = [];
      for (const row of rows) {
        const objUrl = recordToBlobUrl(row);
        if (!objUrl) continue;
        objectUrlsRef.current.push(objUrl);
        hydrated.push({
          id: row.id,
          title: row.title,
          artist: row.artist,
          kind: row.kind,
          source: 'local',
          url: objUrl,
          addedAt: row.addedAt,
        });
      }
      if (hydrated.length === 0) return;
      setMediaTracks((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const fresh = hydrated.filter((t) => !existingIds.has(t.id));
        return fresh.length > 0 ? [...fresh, ...prev] : prev;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [profile.uid]);

  // Sync saved remote playlist tracks to localStorage
  useEffect(() => {
    try {
      const playlistOnly = mediaTracks.filter((t) => t.source === 'playlist');
      window.localStorage.setItem(`yari_room_media_playlist_${profile.uid}`, JSON.stringify(playlistOnly));
    } catch {
      // Ignore storage errors
    }
  }, [mediaTracks, profile.uid]);

  // Cleanup local blob object URLs on unmount
  useEffect(() => {
    return () => {
      for (const u of objectUrlsRef.current) {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const startAudioPlaybackSync = (track: RoomMediaTrack) => {
    if (track.kind !== 'audio') return;
    roomVideoElRef.current?.pause();
    const audioEl = roomAudioElRef.current;
    if (!audioEl) return;
    setMediaNotice(null);
    if (audioEl.src !== track.url) {
      audioEl.src = track.url;
      audioEl.load();
    }
    audioEl.muted = mediaMuted;
    audioEl.volume = mediaVolume;
    audioEl.loop = mediaLooping;
    void audioEl.play().catch((err) => {
      if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
        return;
      }
      if (err && typeof err === 'object' && 'name' in err && err.name === 'NotAllowedError') {
        setMediaPlaying(false);
        setMediaNotice('Song loaded — tap "Tap to Play" to start!');
      }
    });
  };

  // Control underlying <audio>/<video> playback cleanly without failing on AbortError
  useEffect(() => {
    if (!currentMediaTrack) {
      roomAudioElRef.current?.pause();
      roomVideoElRef.current?.pause();
      return;
    }
    if (currentMediaTrack.kind === 'youtube') {
      roomAudioElRef.current?.pause();
      roomVideoElRef.current?.pause();
      return;
    }
    if (currentMediaTrack.kind === 'audio') {
      roomVideoElRef.current?.pause();
    } else {
      roomAudioElRef.current?.pause();
    }

    const el =
      currentMediaTrack.kind === 'audio' ? roomAudioElRef.current : roomVideoElRef.current;
    if (!el) return;

    if (currentMediaTrack.kind === 'audio' && el.src !== currentMediaTrack.url) {
      el.src = currentMediaTrack.url;
      el.load();
    }

    el.muted = mediaMuted;
    el.volume = mediaVolume;
    el.loop = mediaLooping;

    if (mediaPlaying) {
      void el
        .play()
        .then(() => {
          setMediaNotice(null);
        })
        .catch((err) => {
          if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
            return;
          }
          if (err && typeof err === 'object' && 'name' in err && err.name === 'NotAllowedError') {
            setMediaPlaying(false);
            setMediaNotice('Song loaded — tap "Tap to Play" to start!');
            showToast('Tap the Play button to start audio playback.');
          }
        });
    } else {
      el.pause();
    }
  }, [currentMediaTrack?.id, currentMediaTrack?.kind, currentMediaTrack?.url, mediaPlaying, mediaMuted, mediaVolume, mediaLooping]);

  const handleAddLocalMediaFiles = async (files: FileList) => {
    const added: RoomMediaTrack[] = [];
    const pendingFiles: Array<{
      id: string;
      uid: string;
      title: string;
      artist: string;
      kind: 'audio' | 'video';
      file: File;
      addedAt: number;
    }> = [];
    let skipped = 0;

    const AUDIO_EXT = /\.(mp3|m4a|aac|opus|ogg|wav|flac|wma|amr)$/i;
    const VIDEO_EXT = /\.(mp4|webm|mov|m4v|3gp|mkv|ts|avi)$/i;

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (!file) continue;

      const mime = (file.type || '').toLowerCase();
      const isKnownAudio = mime.startsWith('audio/') || AUDIO_EXT.test(file.name);
      const isKnownVideo = mime.startsWith('video/') || VIDEO_EXT.test(file.name);

      // Android file managers (e.g. VidMate downloads) often supply blank MIME or generic octet-stream
      const isUnknownButPlayable =
        (!mime || mime === 'application/octet-stream') &&
        !/\.(jpg|jpeg|png|gif|webp|pdf|txt|doc|docx|zip|apk|nomedia|srt|vtt|tmp)$/i.test(file.name);

      if (!isKnownAudio && !isKnownVideo && !isUnknownButPlayable) {
        skipped += 1;
        continue;
      }

      const kind: 'audio' | 'video' = isKnownVideo ? 'video' : 'audio';
      const id = `local_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
      const title = file.name.replace(/\.[^/.]+$/, '') || file.name;
      const artist = kind === 'video' ? 'Downloaded Video' : 'Downloaded Song';
      const addedAt = Date.now() + i;
      const objUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(objUrl);

      added.push({
        id,
        title,
        artist,
        kind,
        source: 'local',
        url: objUrl,
        addedAt,
      });

      pendingFiles.push({
        id,
        uid: profile.uid,
        title,
        artist,
        kind,
        file,
        addedAt,
      });
    }

    if (added.length > 0) {
      const firstTrack = added[0];
      setMediaTracks((prev) => [...added, ...prev]);
      setCurrentMediaId(firstTrack.id);
      setMediaTimeSec(0);
      setMediaDurationSec(0);
      setMediaPlaying(true);
      setMediaNotice(null);
      if (firstTrack.kind === 'video') {
        roomAudioElRef.current?.pause();
        setMediaVideoExpanded(true);
      } else {
        startAudioPlaybackSync(firstTrack);
      }
      showToast(`Added ${added.length} ${added.length === 1 ? 'song' : 'songs'}!`);
      try {
        const records = await Promise.all(pendingFiles.map((item) => fileToStoredRecord(item)));
        await saveLocalMediaTracks(records);
      } catch {
        // In-memory blob playback remains active
      }
    } else if (skipped > 0) {
      setMediaNotice('No MP3, M4A, AAC, or MP4 audio/video files found in selection.');
      showToast('Please select audio or video files (MP3, M4A, AAC, MP4).');
    }
  };

  const handleAddUrlMediaTrack = (url: string, title: string, preferredKind: 'audio' | 'video') => {
    const ytId = extractYouTubeVideoId(url);
    const kind = inferMediaKindFromUrl(url, preferredKind);
    const track: RoomMediaTrack = {
      id: `url_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title || (ytId ? 'YouTube Stream' : 'Room Stream'),
      artist: ytId ? 'YouTube' : kind === 'video' ? 'Video URL' : 'Audio URL',
      kind,
      source: 'playlist',
      url,
      youtubeId: ytId || undefined,
      addedAt: Date.now(),
    };
    setMediaTracks((prev) => [track, ...prev]);
    setCurrentMediaId(track.id);
    setMediaTimeSec(0);
    setMediaDurationSec(0);
    setMediaPlaying(true);
    setMediaNotice(null);
    if (kind === 'video' || kind === 'youtube') {
      roomAudioElRef.current?.pause();
      setMediaVideoExpanded(true);
    } else {
      startAudioPlaybackSync(track);
    }
    showToast(`Added "${track.title}" to Play List!`);
  };

  const handleSelectMediaTrack = (track: RoomMediaTrack) => {
    setMediaNotice(null);
    if (currentMediaId === track.id) {
      const nextPlaying = !mediaPlaying;
      setMediaPlaying(nextPlaying);
      const el = getActiveMediaEl();
      if (el) {
        if (nextPlaying) {
          el.muted = mediaMuted;
          el.volume = mediaVolume;
          void el.play().catch((err) => {
            if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
              return;
            }
            setMediaPlaying(false);
            setMediaNotice('Song loaded — tap "Tap to Play" to start!');
          });
        } else {
          el.pause();
        }
      }
    } else {
      setCurrentMediaId(track.id);
      setMediaTimeSec(0);
      setMediaDurationSec(0);
      setMediaPlaying(true);
      if (track.kind === 'video' || track.kind === 'youtube') {
        roomAudioElRef.current?.pause();
        setMediaVideoExpanded(true);
      } else {
        startAudioPlaybackSync(track);
      }
    }
  };

  const handleToggleMediaPlay = () => {
    const nextPlaying = !mediaPlaying;
    setMediaPlaying(nextPlaying);
    setMediaNotice(null);
    const el = getActiveMediaEl();
    if (el) {
      if (nextPlaying) {
        if (currentMediaTrack?.kind === 'audio' && el.src !== currentMediaTrack.url) {
          el.src = currentMediaTrack.url;
          el.load();
        }
        el.muted = mediaMuted;
        el.volume = mediaVolume;
        void el.play().catch((err) => {
          if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
            return;
          }
          setMediaPlaying(false);
          setMediaNotice('Tap "Tap to Play" to start audio playback.');
        });
      } else {
        el.pause();
      }
    }
  };

  const handleCycleMediaTrack = (dir: 1 | -1) => {
    if (mediaTracks.length === 0) return;
    const idx = mediaTracks.findIndex((t) => t.id === currentMediaId);
    const nextIdx = idx < 0 ? 0 : (idx + dir + mediaTracks.length) % mediaTracks.length;
    const next = mediaTracks[nextIdx];
    if (next) {
      setMediaNotice(null);
      setCurrentMediaId(next.id);
      setMediaTimeSec(0);
      setMediaDurationSec(0);
      setMediaPlaying(true);
      if (next.kind === 'video' || next.kind === 'youtube') {
        roomAudioElRef.current?.pause();
        setMediaVideoExpanded(true);
      } else {
        startAudioPlaybackSync(next);
      }
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => setRocketClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleRocketCountdownComplete = async (completedRocket: RocketEvent) => {
    setLiftoffRocket(null);
    const launchId = completedRocket.currentLaunchId || '';
    if (!launchId || settledRocketLaunchRef.current === launchId) return;
    settledRocketLaunchRef.current = launchId;

    // Immediately open the Teal 5-Level Reward Popup and auto-credit this user
    setRewardResultRocket(completedRocket);
    setRocketPersonalPayout({
      rewardCoins: 0,
      rankPosition: 0,
      rewardExp: 0,
      loading: true,
      error: null,
    });

    try {
      const result = await claimRocketLoot({
        profile,
        roomId,
        returnExisting: true,
      });
      setRocketPersonalPayout({
        rewardCoins: result.rewardCoins,
        rankPosition: result.rankPosition,
        rewardExp: result.rewardExp,
        loading: false,
        error: null,
      });
    } catch (err) {
      setRocketPersonalPayout({
        rewardCoins: 0,
        rankPosition: 0,
        rewardExp: 0,
        loading: false,
        error: err instanceof Error ? err.message : 'Rewards settled for this Rocket launch.',
      });
    }
  };

  // Unlock Rocket & SVIP Entry Web Audio on first tap inside the room
  useEffect(() => {
    const onGesture = () => {
      unlockRocketAudio();
      unlockSvipEntryAudio();
    };
    window.addEventListener('pointerdown', onGesture, { once: true, passive: true });
    return () => window.removeEventListener('pointerdown', onGesture);
  }, []);

  // Safety auto-settle if user hid the 9->1 countdown overlay early and stayed until 0s
  useEffect(() => {
    if (!roomRocket || roomRocket.status !== 'launched' || !roomRocket.currentLaunchId) return;
    if (seenRocketLaunchRef.current !== roomRocket.currentLaunchId) return;
    if (settledRocketLaunchRef.current === roomRocket.currentLaunchId) return;
    if (liftoffRocket) return; // Overlay handles the exact 0s blastoff trigger
    if (rocketClockMs >= roomRocket.endsAtMs && rocketClockMs < roomRocket.endsAtMs + 15_000) {
      void handleRocketCountdownComplete(roomRocket);
    }
  }, [roomRocket, rocketClockMs, liftoffRocket]);

  // Subscribe to In-Room DM threads when DM drawer opens
  useEffect(() => {
    if (!showDmDrawer) return;
    const q = query(
      collection(db, 'dm_threads'),
      where('participants', 'array-contains', profile.uid),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as DirectThread)
          .sort((a, b) => {
            const ta = a.lastMessageAt?.toMillis?.() ?? 0;
            const tb = b.lastMessageAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setDmThreads(list);
      },
      () => setDmThreads([])
    );
    return unsub;
  }, [showDmDrawer, profile.uid]);

  useEffect(() => {
    if (!showDmDrawer || !activeDmThread) {
      setDmMessages([]);
      return;
    }
    const q = query(
      collection(db, 'dm_threads', activeDmThread.id, 'messages'),
      where('threadId', '==', activeDmThread.id),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => setDmMessages(snap.docs.map((d) => d.data() as DirectMessage)),
      () => setDmMessages([])
    );
    return unsub;
  }, [showDmDrawer, activeDmThread]);

  // Play queued gift overlay animations sequentially (dropping any stale queued events)
  useEffect(() => {
    if (currentGiftEvent || giftQueue.length === 0) return;
    const now = Date.now();
    const freshQueue = giftQueue.filter(
      (q) => !q.enqueuedAtMs || now - q.enqueuedAtMs <= 45_000
    );
    if (freshQueue.length === 0) {
      setGiftQueue([]);
      return;
    }
    const [next, ...rest] = freshQueue;
    setCurrentGiftEvent(next);
    setGiftQueue(rest);
  }, [currentGiftEvent, giftQueue]);

  useEffect(() => {
    if (!currentGiftEvent) return;
    const duration = getGiftEventDurationMs(currentGiftEvent);
    const timer = window.setTimeout(() => {
      setCurrentGiftEvent(null);
    }, duration);
    return () => window.clearTimeout(timer);
    // Intentionally depend only on event id so combo count updates don't restart or extend the single playback
  }, [currentGiftEvent?.id]);

  // Expire seat emoji reactions cleanly after ~4.4s
  const hasActiveSeatEmojis = Object.keys(seatEmojisByUid).length > 0;
  useEffect(() => {
    if (!hasActiveSeatEmojis) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setSeatEmojisByUid((prev) => {
        let changed = false;
        const next: typeof prev = {};
        for (const [uid, entry] of Object.entries(prev)) {
          if (entry.expiresAt > now) {
            next[uid] = entry;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [hasActiveSeatEmojis]);

  useEffect(() => {
    if (!floatingUnseatedEmoji) return;
    const t = window.setTimeout(() => setFloatingUnseatedEmoji(null), 2800);
    return () => window.clearTimeout(t);
  }, [floatingUnseatedEmoji]);

  // Combo countdown ring timer
  useEffect(() => {
    if (!activeCombo) return;
    const interval = window.setInterval(() => {
      const remaining = activeCombo.expiresAt - Date.now();
      if (remaining <= 0) {
        setActiveCombo(null);
        setComboProgress(0);
      } else {
        setComboProgress(Math.max(0, Math.min(100, (remaining / 5000) * 100)));
      }
    }, 60);
    return () => window.clearInterval(interval);
  }, [activeCombo]);

  // PK Battle countdown timer
  useEffect(() => {
    if (!pkBattle.active) return;
    const interval = window.setInterval(() => {
      setPkBattle((prev) => {
        if (!prev.active) return prev;
        if (prev.secondsLeft <= 1) {
          return { ...prev, active: false, secondsLeft: 0 };
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [pkBattle.active]);

  // Visible room messages after auto-clean on enter AND any room-wide Clean Chat command (excluding silent seat emoji events)
  const visibleMessages = useMemo(() => {
    let lastCleanIdx = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].text?.startsWith(ROOM_CLEAN_CHAT_PREFIX)) {
        lastCleanIdx = i;
        break;
      }
    }
    const sliced = lastCleanIdx >= 0 ? messages.slice(lastCleanIdx) : messages;
    const cutoffMs =
      entryServerTimeMsRef.current > 0
        ? entryServerTimeMsRef.current - 2_000
        : roomEnteredAtMsRef.current + serverClockOffsetMsRef.current - 3_000;
    return sliced.filter((m) => {
      if (m.text?.startsWith(ROOM_SEAT_EMOJI_PREFIX)) return false;
      if (hiddenMessageIds.has(m.id)) return false;
      const msgMs = m.createdAt?.toMillis?.() ?? null;
      if (msgMs !== null) {
        if (
          baselineServerMaxMsRef.current > 0 &&
          msgMs <= baselineServerMaxMsRef.current &&
          (!myEntryMsgIdRef.current || m.id !== myEntryMsgIdRef.current)
        ) {
          return false;
        }
        if (msgMs < cutoffMs && (!myEntryMsgIdRef.current || m.id !== myEntryMsgIdRef.current)) {
          return false;
        }
      }
      return true;
    });
  }, [messages, hiddenMessageIds]);

  const activeFloatingLuckyBags = useMemo(
    () =>
      luckyBags
        .filter((b) => b.expiresAtMs > luckyBagClockMs)
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 3),
    [luckyBags, luckyBagClockMs]
  );

  const selectedLuckyBag = useMemo(
    () => (selectedLuckyBagId ? luckyBags.find((b) => b.id === selectedLuckyBagId) ?? null : null),
    [luckyBags, selectedLuckyBagId]
  );

  // Auto-scroll room chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages.length]);

  // Load selected speaker's full PublicProfile & follow status when seat profile card opens
  useEffect(() => {
    if (!selectedSeat || !selectedSeat.occupantUid) {
      setSelectedSeatProfile(null);
      setIsFollowingSelected(false);
      return;
    }
    const targetUid = selectedSeat.occupantUid;
    let cancelled = false;
    void (async () => {
      try {
        const [profSnap, followSnap] = await Promise.all([
          getDoc(doc(db, 'public_profiles', targetUid)),
          targetUid !== profile.uid
            ? getDoc(doc(db, 'follows', `${profile.uid}_${targetUid}`))
            : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (profSnap.exists()) {
          const sp = profSnap.data() as PublicProfile;
          syncUserDecorations(sp);
          setSelectedSeatProfile(sp);
        }
        if (followSnap && followSnap.exists()) {
          setIsFollowingSelected(true);
        } else {
          setIsFollowingSelected(false);
        }
      } catch {
        // fallback gracefully
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedSeat, profile.uid]);

  const displayNameRef = useRef(profile.displayName);
  displayNameRef.current = profile.displayName;

  // Initialize Real Voice Engine (WebRTC + WebSocket Signaling with auto-reconnect & persistent mic)
  useEffect(() => {
    (window as { __DOSTI_IN_VOICE_ROOM__?: boolean }).__DOSTI_IN_VOICE_ROOM__ = true;
    const engine = new YariVoiceEngine({
      onConnectionStateChange: setVoiceState,
      onSpeakingLevelsChange: setSpeakingLevels,
      onRemotePeerCountChange: setRemotePeerCount,
      onMicPermissionError: setMicError,
      onRtcStatusChange: setRtcStatus,
      onAudioPlaybackBlockedChange: setAudioBlocked,
    });
    engineRef.current = engine;
    void engine.connectToRoom(roomId, displayNameRef.current, false);

    const onAutoHeal = (ev: Event) => {
      const action = (ev as CustomEvent<{ action?: string }>).detail?.action;
      if (action === 'trim_queues') {
        setGiftQueue((prev) => prev.slice(-3));
        setCurrentGiftEvent(null);
      } else if (action === 'reset_audio') {
        void engine.unlockAudioPlayback();
      }
    };
    window.addEventListener('yari:autoheal', onAutoHeal);

    return () => {
      (window as { __DOSTI_IN_VOICE_ROOM__?: boolean }).__DOSTI_IN_VOICE_ROOM__ = false;
      window.removeEventListener('yari:autoheal', onAutoHeal);
      engine.disconnect();
      engineRef.current = null;
    };
  }, [roomId]);

  // Set of UIDs who are genuinely ONLINE inside this room right now
  const onlineInRoomUids = useMemo(() => {
    const set = new Set<string>([profile.uid]);
    for (const u of roomOnlineProfiles) {
      if (isUserLiveInRoom(u, roomId, presenceNowMs, profile.uid)) {
        set.add(u.uid);
      }
    }
    return set;
  }, [roomOnlineProfiles, roomId, presenceNowMs, profile.uid]);

  // Live seats: NEVER display an offline/disconnected user's ID or avatar on any mic seat
  const liveSeats = useMemo(() => {
    if (!roomPresenceLoaded) return seats;
    return seats.map((s) => {
      if (s.occupantUid && !onlineInRoomUids.has(s.occupantUid)) {
        return {
          ...s,
          occupantUid: '',
          occupantName: '',
          occupantAvatar: '',
          occupantVipTier: 0,
          isMuted: false,
          isMutedByMod: false,
        };
      }
      return s;
    });
  }, [seats, roomPresenceLoaded, onlineInRoomUids]);

  // Live online members in this room (never displays offline users)
  const liveMembers = useMemo(() => {
    if (!roomPresenceLoaded) return members;
    return members.filter((m) => m.uid === profile.uid || onlineInRoomUids.has(m.uid));
  }, [members, roomPresenceLoaded, onlineInRoomUids, profile.uid]);

  // Cache of live PublicProfiles in this room (ensures equipped avatarFrame, level, yariId display on seats & entry cards)
  const [extraRoomProfiles, setExtraRoomProfiles] = useState<Record<string, PublicProfile>>({});
  const roomProfileByUid = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    for (const [uid, p] of Object.entries(extraRoomProfiles)) {
      map.set(uid, p);
    }
    for (const p of roomOnlineProfiles) {
      map.set(p.uid, p);
    }
    map.set(profile.uid, profile);
    return map;
  }, [extraRoomProfiles, roomOnlineProfiles, profile]);
  const roomProfileByUidRef = useRef<Map<string, PublicProfile>>(roomProfileByUid);
  roomProfileByUidRef.current = roomProfileByUid;

  // Fetch any seated occupant's public profile if missing from roomOnlineProfiles
  useEffect(() => {
    const missingUids = liveSeats
      .map((s) => s.occupantUid)
      .filter((uid) => uid && !roomProfileByUid.has(uid));
    if (missingUids.length === 0) return;
    let cancelled = false;
    void Promise.all(
      Array.from(new Set(missingUids)).map(async (uid) => {
        try {
          const snap = await getDoc(doc(db, 'public_profiles', uid));
          return snap.exists() ? (snap.data() as PublicProfile) : null;
        } catch {
          return null;
        }
      })
    ).then((loaded) => {
      if (cancelled) return;
      const valid = loaded.filter((p): p is PublicProfile => Boolean(p));
      if (valid.length === 0) return;
      syncUserDecorations(valid);
      setExtraRoomProfiles((prev) => {
        const next = { ...prev };
        for (const p of valid) next[p.uid] = p;
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [liveSeats, roomProfileByUid]);

  // Derived room permissions & seated state
  const myMember = useMemo(
    () => members.find((m) => m.uid === profile.uid) ?? null,
    [members, profile.uid]
  );

  const mySeat = useMemo(
    () => liveSeats.find((s) => s.occupantUid === profile.uid) ?? null,
    [liveSeats, profile.uid]
  );

  const isHost = room?.hostId === profile.uid;
  const isHostOrCoHost =
    isGlobalAdmin || isHost || myMember?.role === 'co_host' || myMember?.role === 'admin';
  const isStaff = isHostOrCoHost || myMember?.role === 'moderator';

  // Auto-clean stale offline ghost seats in Firestore whenever room staff is present
  useEffect(() => {
    if (!roomPresenceLoaded || !isStaff) return;
    const now = Date.now();
    for (const s of seats) {
      if (!s.occupantUid || s.occupantUid === profile.uid) continue;
      if (onlineInRoomUids.has(s.occupantUid)) continue;
      // Extra 180s grace window for users still listed in roomOnlineProfiles so transient reconnects never unseat 24/7 speakers
      const occProf = roomProfileByUidRef.current.get(s.occupantUid);
      const lastSeenMs = occProf?.lastSeenAt?.toMillis?.() ?? null;
      if (
        occProf?.isOnline &&
        occProf?.currentRoomId === roomId &&
        lastSeenMs !== null &&
        now - lastSeenMs < 180_000
      ) {
        continue;
      }
      const key = `${roomId}:${s.seatIndex}:${s.occupantUid}`;
      const lastAttempt = cleanedGhostSeatRef.current.get(key) ?? 0;
      if (now - lastAttempt < 30_000) continue;
      cleanedGhostSeatRef.current.set(key, now);
      void staffUpdateSeat(roomId, s.seatIndex, {
        occupantUid: '',
        occupantName: '',
        occupantAvatar: '',
        occupantVipTier: 0,
        isMuted: false,
        isMutedByMod: false,
      }).catch(() => {
        // Best-effort ghost seat cleanup
      });
    }
  }, [roomPresenceLoaded, isStaff, seats, onlineInRoomUids, roomId, profile.uid]);

  // Sync live microphone capture with current seat occupancy & mute state
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (mySeat) {
      const effectiveMuted = mySeat.isMuted || mySeat.isMutedByMod;
      void engine.enableMicrophone(effectiveMuted);
    } else {
      engine.releaseMicrophone();
    }
  }, [mySeat?.seatIndex, mySeat?.isMuted, mySeat?.isMutedByMod]);

  // Auto-sync any older room so Room ID always matches the Owner's ID
  useEffect(() => {
    if (!room || room.hostId !== profile.uid) return;
    const ownerDigits = formatDisplayId(profile.yariId).replace(/[^0-9]/g, '').slice(0, 20);
    if (ownerDigits && room.roomNumber !== ownerDigits) {
      void syncOwnRoomNumberToOwnerId(room, profile);
    }
  }, [room?.id, room?.roomNumber, room?.hostId, profile.uid, profile.yariId]);

  // Report live room metadata to App shell for the floating Keep bubble
  useEffect(() => {
    if (!room || !onRoomSnapshot) return;
    const anySpeaking = Object.values(speakingLevels).some((lvl) => lvl > 0.1);
    onRoomSnapshot({
      title: room.title,
      roomNumber: formatDisplayId(room.roomNumber),
      hostAvatar: room.hostAvatar,
      hostName: room.hostName,
      activeCount: Math.max(1, liveMembers.length),
      isSpeaking: anySpeaking,
    });
  }, [room, liveMembers.length, speakingLevels, onRoomSnapshot]);

  const liveSelectedSeat = useMemo(
    () =>
      selectedSeat
        ? liveSeats.find((s) => s.seatIndex === selectedSeat.seatIndex) ?? selectedSeat
        : null,
    [liveSeats, selectedSeat]
  );

  const selectedSeatMember = useMemo(
    () =>
      liveSelectedSeat?.occupantUid
        ? members.find((m) => m.uid === liveSelectedSeat.occupantUid) ?? null
        : null,
    [members, liveSelectedSeat]
  );

  const memberRoleByUid = useMemo(() => {
    const map = new Map<string, RoomRole>();
    for (const m of members) map.set(m.uid, m.role);
    return map;
  }, [members]);

  const visibleSeats = useMemo(() => {
    const limitCount = room?.maxSeats ?? 8;
    const sorted = [...liveSeats].sort((a, b) => a.seatIndex - b.seatIndex);
    return sorted.slice(0, limitCount);
  }, [liveSeats, room?.maxSeats]);

  const ownerSeat = visibleSeats[0] ?? null;
  const gridSeats = visibleSeats.slice(1);

  const totalRoomCharm = useMemo(
    () => messages.reduce((sum, m) => sum + (m.type === 'gift' ? m.giftCoins : 0), 0),
    [messages]
  );

  const roomCoinMetrics = useMemo(() => {
    const source =
      roomGiftHistory.length > 0
        ? roomGiftHistory
        : messages.filter((m) => m.type === 'gift' && Number(m.giftCoins) > 0);
    const now = new Date();
    const startOfDayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const startOfWeekMs = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - diffToMonday
    ).getTime();
    const startOfMonthMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const resolveMs = (ts: RoomMessage['createdAt']): number => {
      if (!ts) return Date.now();
      if (typeof (ts as { toMillis?: () => number }).toMillis === 'function') {
        return (ts as { toMillis: () => number }).toMillis();
      }
      if (typeof (ts as { seconds?: number }).seconds === 'number') {
        return (ts as { seconds: number }).seconds * 1000;
      }
      return Date.now();
    };

    type Bucket = {
      totalCoins: number;
      senders: Map<string, { id: string; name: string; vipTier: number; coins: number; count: number }>;
      receivers: Map<string, { id: string; name: string; coins: number; count: number }>;
    };
    const makeBucket = (): Bucket => ({
      totalCoins: 0,
      senders: new Map(),
      receivers: new Map(),
    });
    const daily = makeBucket();
    const weekly = makeBucket();
    const monthly = makeBucket();

    const recordInto = (bucket: Bucket, m: RoomMessage) => {
      const amt = Math.max(0, Number(m.giftCoins) || 0);
      if (amt <= 0) return;
      bucket.totalCoins += amt;
      const sKey = m.senderId || m.senderName || 'guest';
      const prevS = bucket.senders.get(sKey);
      if (prevS) {
        prevS.coins += amt;
        prevS.count += 1;
        prevS.vipTier = Math.max(prevS.vipTier, m.senderVipTier || 0);
      } else {
        bucket.senders.set(sKey, {
          id: sKey,
          name: m.senderName || 'User',
          vipTier: m.senderVipTier || 0,
          coins: amt,
          count: 1,
        });
      }
      const rName = (m.recipientName || room?.hostName || 'Host').trim();
      const rKey = rName.toLowerCase();
      const prevR = bucket.receivers.get(rKey);
      if (prevR) {
        prevR.coins += amt;
        prevR.count += 1;
      } else {
        bucket.receivers.set(rKey, {
          id: rKey,
          name: rName,
          coins: amt,
          count: 1,
        });
      }
    };

    for (const m of source) {
      const ms = resolveMs(m.createdAt);
      if (ms >= startOfMonthMs) recordInto(monthly, m);
      if (ms >= startOfWeekMs) recordInto(weekly, m);
      if (ms >= startOfDayMs) recordInto(daily, m);
    }

    const finalize = (b: Bucket) => ({
      totalCoins: b.totalCoins,
      topSenders: Array.from(b.senders.values())
        .sort((a, z) => z.coins - a.coins)
        .slice(0, 20),
      topReceivers: Array.from(b.receivers.values())
        .sort((a, z) => z.coins - a.coins)
        .slice(0, 20),
    });

    return {
      daily: finalize(daily),
      weekly: finalize(weekly),
      monthly: finalize(monthly),
    };
  }, [roomGiftHistory, messages, room?.hostName]);

  const categoryGifts = useMemo(
    () => getGiftsForCategory(giftCategory, gifts),
    [giftCategory, gifts]
  );

  const selectedGiftObj = useMemo(
    () => categoryGifts.find((g) => g.id === selectedGiftId) ?? categoryGifts[0] ?? null,
    [categoryGifts, selectedGiftId]
  );

  useEffect(() => {
    if (showGiftSheet && categoryGifts.length > 0) {
      if (!categoryGifts.some((g) => g.id === selectedGiftId)) {
        setSelectedGiftId(categoryGifts[0].id);
      }
    }
  }, [showGiftSheet, categoryGifts, selectedGiftId]);

  const handleToggleSpeaker = () => {
    const next = !speakerMuted;
    setSpeakerMuted(next);
    engineRef.current?.setSpeakerMuted(next);
    if (!next) {
      void engineRef.current?.unlockAudioPlayback();
    }
    showToast(next ? 'Room speaker muted' : 'Room speaker unmuted');
  };

  const handleUnlockAudio = async () => {
    await engineRef.current?.unlockAudioPlayback();
    setSpeakerMuted(false);
    engineRef.current?.setSpeakerMuted(false);
    showToast('Live room voice audio enabled');
  };

  const handleFullExitRoom = async () => {
    setShowExitOverlay(false);
    try {
      engineRef.current?.disconnect();
      await leaveVoiceRoom(roomId, profile.uid, mySeat ? mySeat.seatIndex : null, isHost);
    } catch {
      // Best-effort cleanup
    } finally {
      onExit();
    }
  };

  const myInvitedSeat = useMemo(
    () => visibleSeats.find((s) => !s.occupantUid && s.invitedUid === profile.uid) ?? null,
    [visibleSeats, profile.uid]
  );

  const unseatedListeners = useMemo(() => {
    const seatedUids = new Set(visibleSeats.map((s) => s.occupantUid).filter(Boolean));
    return liveMembers.filter((m) => !seatedUids.has(m.uid));
  }, [liveMembers, visibleSeats]);

  const handleSeatClick = async (seat: RoomSeat) => {
    void engineRef.current?.unlockAudioPlayback();

    if (seat.occupantUid) {
      setSelectedSeat(seat);
      return;
    }

    // Room Owner & Room Admins get the full Empty Seat Action Sheet (Sit, Invite, Lock/Unlock, Lock All)
    if (isStaff) {
      setSelectedSeat(seat);
      return;
    }

    if (seat.isLocked && seat.invitedUid !== profile.uid) {
      showToast('This seat is locked by room staff.');
      return;
    }

    if (room?.micPolicy === 'invite_only' && seat.invitedUid !== profile.uid) {
      showToast('Invite-only mic mode is active. Wait for Owner or Admin to invite you.');
      return;
    }

    try {
      // Request mic permission immediately inside the user's tap gesture for reliable mobile audio
      void engineRef.current?.enableMicrophone(false);
      await claimRoomSeat(roomId, seat.seatIndex, profile, mySeat ? mySeat.seatIndex : null);
      showToast(
        seat.seatIndex === 0
          ? 'You took the Owner seat — mic live!'
          : `You joined Mic No.${seat.seatIndex} — voice live!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to take seat.');
    }
  };

  const handleQuickJoinOpenSeat = async () => {
    void engineRef.current?.unlockAudioPlayback();
    if (mySeat) {
      await handleToggleMyMic();
      return;
    }
    if (!isStaff && room?.micPolicy === 'invite_only') {
      const invitedSeat = visibleSeats.find(
        (s) => !s.occupantUid && s.invitedUid === profile.uid
      );
      if (!invitedSeat) {
        showToast('Invite-only mic mode is active. Wait for Owner or Admin to invite you.');
        return;
      }
      await handleSeatClick(invitedSeat);
      return;
    }
    const openSeat = visibleSeats.find(
      (s) => !s.occupantUid && (!s.isLocked || s.invitedUid === profile.uid)
    );
    if (!openSeat) {
      showToast('All microphone seats are currently full.');
      return;
    }
    await handleSeatClick(openSeat);
  };

  const handleToggleMyMic = async () => {
    if (!mySeat) return;
    void engineRef.current?.unlockAudioPlayback();
    if (mySeat.isMutedByMod) {
      showToast('You are muted by a room moderator.');
      return;
    }
    if (micError) {
      const ok = await engineRef.current?.enableMicrophone(false);
      if (ok) {
        await toggleSelfSeatMute(roomId, mySeat.seatIndex, false);
        showToast('Microphone live');
      }
      return;
    }
    const nextMuted = !mySeat.isMuted;
    await toggleSelfSeatMute(roomId, mySeat.seatIndex, nextMuted);
    if (!nextMuted) {
      void engineRef.current?.enableMicrophone(false);
    } else {
      engineRef.current?.setMuted(true);
    }
    showToast(nextMuted ? 'Microphone muted' : 'Microphone live');
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStaff && room?.chatPolicy === 'owner_admin') {
      showToast('Only Room Owner and Admins can send room chat right now.');
      setShowChatInput(false);
      return;
    }
    const text = chatText.trim();
    if (!text) return;
    setChatText('');
    try {
      await sendRoomChatMessage(roomId, profile, text);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send message.');
    }
  };

  const openGiftModalFor = (recipientUid: string, recipientName: string) => {
    setGiftRecipientUid(recipientUid);
    setGiftRecipientName(recipientName);
    setSelectedRecipientUids(recipientUid ? [recipientUid] : []);
    setGiftError(null);
    setShowGiftSheet(true);
  };

  const resolveRecipientTargets = (): { uid: string; name: string }[] => {
    if (!room) return [];
    const byUid = new Map<string, string>();
    for (const s of visibleSeats) {
      if (s.occupantUid) {
        byUid.set(s.occupantUid, s.occupantName);
      }
    }
    byUid.set(room.hostId, room.hostName);

    const chosen = selectedRecipientUids
      .filter((uid) => byUid.has(uid))
      .map((uid) => ({ uid, name: byUid.get(uid) || room.hostName }));

    if (chosen.length > 0) return chosen;
    const fallbackUid = giftRecipientUid || room.hostId;
    return [{ uid: fallbackUid, name: byUid.get(fallbackUid) || giftRecipientName || room.hostName }];
  };

  const handleSendToSelectedRecipients = async (giftToSend: CuratedRoomGift) => {
    if (!room) return;
    const targets = resolveRecipientTargets();
    if (targets.length === 0) {
      setGiftError('Select at least one seated user to send a gift.');
      return;
    }
    if (targets.length === 1) {
      await executeSendGift(giftToSend, targets[0].uid, targets[0].name, giftQuantity, false);
      return;
    }

    const totalNeeded = giftToSend.costCoins * giftQuantity * targets.length;
    if (userPrivate.coinBalance < totalNeeded) {
      const msg = `Insufficient DOSTI Coins for ${targets.length} seats. Needed ${totalNeeded.toLocaleString()}, available ${userPrivate.coinBalance.toLocaleString()}.`;
      setGiftError(msg);
      showToast(msg);
      return;
    }

    const anchorCatalogId = resolveAnchorCatalogGiftId(giftToSend, giftQuantity, gifts);

    setGiftError(null);
    setSendingGiftId(giftToSend.id);
    const targetBurstKeys = targets.map((t) => makeGiftBurstKey(profile.uid, giftToSend.id, t.name));
    for (const bk of targetBurstKeys) {
      inFlightGiftBurstRef.current.add(bk);
    }
    try {
      const sentItems: Array<{ target: { uid: string; name: string }; msgId?: string }> = [];
      for (const target of targets) {
        const sentRes = await sendVirtualGift({
          senderProfile: profile,
          senderPrivate: userPrivate,
          recipientUid: target.uid,
          recipientName: target.name,
          gift: giftToSend,
          quantity: giftQuantity,
          roomId: room.id,
          roomTitle: room.title,
          roomNumber: room.roomNumber,
          anchorCatalogGiftId: anchorCatalogId,
        });
        if (sentRes.msgId) {
          seenGiftIdsRef.current.add(sentRes.msgId);
        }
        sentItems.push({ target, msgId: sentRes.msgId });
      }
      setShowGiftSheet(false);
      showToast(`Sent ${giftToSend.name} ×${giftQuantity} to all ${targets.length} selected seats!`);
      const isCustomVideoShow =
        giftToSend.category === 'Customized' || Boolean(giftToSend.videoUrl);
      const resolvedDurationSec = isCustomVideoShow
        ? Math.max(10, giftToSend.durationSec ?? 10)
        : giftToSend.durationSec;

      const batchEvents: QueuedGiftEvent[] = sentItems.map(({ target, msgId }, idx) => {
        const burstKey = makeGiftBurstKey(profile.uid, giftToSend.id, target.name);
        const ev: QueuedGiftEvent = {
          id: msgId || `local_all_${Date.now()}_${idx}`,
          burstKey,
          senderName: profile.displayName,
          recipientName: target.name,
          giftName: giftToSend.name,
          giftCoins: giftToSend.costCoins * giftQuantity,
          quantity: giftQuantity,
          comboCount: 1,
          iconKey: giftToSend.iconKey,
          category: giftToSend.category,
          emblem: giftToSend.emblem,
          imageUrl: giftToSend.imageUrl,
          videoUrl: giftToSend.videoUrl,
          durationSec: resolvedDurationSec,
          customerNote: giftToSend.customerNote,
          animationStyle: giftToSend.animationStyle,
          accentFrom: giftToSend.accentFrom,
          accentTo: giftToSend.accentTo,
          enqueuedAtMs: Date.now(),
        };
        const durationMs = getGiftEventDurationMs(ev);
        recentGiftBurstRef.current.set(burstKey, {
          expiresAt: Date.now() + Math.max(durationMs + 10000, 18000),
        });
        return ev;
      });

      if (batchEvents.length > 0) {
        if (!currentGiftEventRef.current && giftQueueRef.current.length === 0) {
          const [first, ...rest] = batchEvents;
          setCurrentGiftEvent(first);
          if (rest.length > 0) {
            setGiftQueue((prev) => [...prev, ...rest]);
          }
        } else {
          setGiftQueue((prev) => [...prev, ...batchEvents]);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send virtual gift.';
      setGiftError(msg);
      showToast(msg);
    } finally {
      for (const bk of targetBurstKeys) {
        inFlightGiftBurstRef.current.delete(bk);
      }
      setSendingGiftId(null);
    }
  };

  const executeSendGift = async (
    giftToSend: CuratedRoomGift,
    targetUid: string,
    targetName: string,
    qty: number,
    isComboTap = false
  ) => {
    if (!room) return;
    setGiftError(null);

    const neededCoins = giftToSend.costCoins * qty;
    if (userPrivate.coinBalance < neededCoins) {
      const msg = `Insufficient DOSTI Coins. Needed ${neededCoins.toLocaleString()}, available ${userPrivate.coinBalance.toLocaleString()}.`;
      setGiftError(msg);
      showToast(msg);
      return;
    }

    const anchorCatalogId = resolveAnchorCatalogGiftId(giftToSend, qty, gifts);

    const burstKey = makeGiftBurstKey(profile.uid, giftToSend.id, targetName);
    inFlightGiftBurstRef.current.add(burstKey);
    recentGiftBurstRef.current.set(burstKey, {
      expiresAt: Date.now() + 20000,
    });

    setSendingGiftId(giftToSend.id);
    try {
      const sentRes = await sendVirtualGift({
        senderProfile: profile,
        senderPrivate: userPrivate,
        recipientUid: targetUid,
        recipientName: targetName,
        gift: giftToSend,
        quantity: qty,
        roomId: room.id,
        roomTitle: room.title,
        roomNumber: room.roomNumber,
        anchorCatalogGiftId: anchorCatalogId,
      });
      if (sentRes.msgId) {
        seenGiftIdsRef.current.add(sentRes.msgId);
      }

      const isCustomVideoShow =
        giftToSend.category === 'Customized' || Boolean(giftToSend.videoUrl);
      const resolvedDurationSec = isCustomVideoShow
        ? Math.max(10, giftToSend.durationSec ?? 10)
        : giftToSend.durationSec;

      const nextComboCount =
        isComboTap && activeCombo && activeCombo.gift.id === giftToSend.id
          ? activeCombo.count + 1
          : 1;

      setActiveCombo({
        gift: giftToSend,
        recipientUid: targetUid,
        recipientName: targetName,
        quantity: qty,
        count: nextComboCount,
        expiresAt: Date.now() + 5000,
      });
      setComboProgress(100);

      if (!isComboTap || isCustomVideoShow) {
        setShowGiftSheet(false);
      }

      const localEvent: QueuedGiftEvent = {
        id: sentRes.msgId || `local_${Date.now()}`,
        burstKey,
        senderName: profile.displayName,
        recipientName: targetName,
        giftName: giftToSend.name,
        giftCoins: giftToSend.costCoins * qty,
        quantity: qty,
        comboCount: nextComboCount,
        iconKey: giftToSend.iconKey,
        category: giftToSend.category,
        emblem: giftToSend.emblem,
        imageUrl: giftToSend.imageUrl,
        videoUrl: giftToSend.videoUrl,
        durationSec: resolvedDurationSec,
        customerNote: giftToSend.customerNote,
        animationStyle:
          isComboTap && !isCustomVideoShow ? 'float' : giftToSend.animationStyle,
        accentFrom: giftToSend.accentFrom,
        accentTo: giftToSend.accentTo,
        luckyBonusLabel:
          giftToSend.luckyMaxMultiplier && Math.random() < 0.35
            ? `Lucky Super Charm ×${Math.min(giftToSend.luckyMaxMultiplier, [10, 25, 50, 100][Math.floor(Math.random() * 4)])}!`
            : undefined,
        enqueuedAtMs: Date.now(),
      };

      const now = Date.now();
      const durationMs = getGiftEventDurationMs(localEvent);
      recentGiftBurstRef.current.set(burstKey, {
        expiresAt: now + Math.max(durationMs + 10000, 18000),
      });

      const alreadyActiveOrQueued =
        isComboTap ||
        currentGiftEventRef.current?.burstKey === burstKey ||
        giftQueueRef.current.some((q) => q.burstKey === burstKey);

      if (alreadyActiveOrQueued) {
        if (currentGiftEventRef.current?.burstKey === burstKey) {
          setCurrentGiftEvent((prev) =>
            prev && prev.burstKey === burstKey
              ? {
                  ...prev,
                  giftCoins: prev.giftCoins + giftToSend.costCoins * qty,
                  quantity: prev.quantity + qty,
                  comboCount: nextComboCount,
                }
              : prev
          );
        } else {
          setGiftQueue((prev) =>
            prev.map((q) =>
              q.burstKey === burstKey
                ? {
                    ...q,
                    giftCoins: q.giftCoins + giftToSend.costCoins * qty,
                    quantity: q.quantity + qty,
                    comboCount: nextComboCount,
                  }
                : q
            )
          );
        }
      } else if (!currentGiftEventRef.current && giftQueueRef.current.length === 0) {
        setCurrentGiftEvent(localEvent);
      } else {
        setGiftQueue((prev) => [...prev, localEvent]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send virtual gift.';
      setGiftError(msg);
      showToast(msg);
    } finally {
      inFlightGiftBurstRef.current.delete(burstKey);
      setSendingGiftId(null);
    }
  };

  const handleKickTargetWithDuration = async (
    targetUid: string,
    targetName: string,
    duration: RoomKickDuration,
    occupiedSeatIndex: number | null,
    targetAvatar?: string,
    targetVipTier?: number
  ) => {
    if (!room || targetUid === room.hostId) {
      showToast('The Room Owner cannot be kicked.');
      return;
    }
    setSeatModBusy(true);
    try {
      await staffKickOutUserFromRoom({
        roomId: room.id,
        targetUid,
        targetName,
        targetAvatar,
        targetVipTier,
        occupiedSeatIndex,
        duration,
        kickedByName: profile.displayName,
      });
      setSelectedSeat(null);
      setMemberKickPickerUid(null);
      const label =
        duration === '24h' ? '24 Hours' : duration === '7d' ? '7 Days' : 'Permanently';
      showToast(`Kicked ${targetName} out of room (${label}).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not kick user.');
    } finally {
      setSeatModBusy(false);
    }
  };

  const handleToggleFollowSelected = async () => {
    if (!selectedSeatProfile || selectedSeatProfile.uid === profile.uid || followBusy) return;
    setFollowBusy(true);
    try {
      if (isFollowingSelected) {
        await unfollowUser(profile.uid, selectedSeatProfile.uid);
        setIsFollowingSelected(false);
        showToast(`Unfollowed ${selectedSeatProfile.displayName}`);
      } else {
        await followUser(profile, selectedSeatProfile);
        setIsFollowingSelected(true);
        showToast(`Now following ${selectedSeatProfile.displayName}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Follow action failed.');
    } finally {
      setFollowBusy(false);
    }
  };

  const handleOpenQuickDmWithUser = async (target: PublicProfile) => {
    try {
      const threadId = await getOrCreateDirectThread(profile, target);
      setSelectedSeat(null);
      setShowDmDrawer(true);
      const threadSnap = await getDoc(doc(db, 'dm_threads', threadId));
      if (threadSnap.exists()) {
        setActiveDmThread(threadSnap.data() as DirectThread);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open direct message.');
    }
  };

  const handleSendQuickDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDmThread || !dmDraft.trim()) return;
    const text = dmDraft.trim();
    const recipientUid =
      activeDmThread.userAId === profile.uid ? activeDmThread.userBId : activeDmThread.userAId;
    setDmDraft('');
    try {
      await sendDirectMessage(activeDmThread.id, profile, recipientUid, text);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send DM.');
    }
  };

  const handleCleanChat = async () => {
    // Instantly wipe all current messages & gift logs locally
    setHiddenMessageIds((prev) => {
      const next = new Set(prev);
      messages.forEach((m) => next.add(m.id));
      return next;
    });
    try {
      await sendRoomCleanNotice(roomId, profile);
      showToast('Room chat & gift messages cleaned!');
    } catch {
      showToast('Chat cleaned on your screen!');
    }
  };

  const handleSendEmojiReaction = async (item: RoomEmojiItem) => {
    const { emoji, badge } = rollRoomEmojiReaction(item);
    setShowEmojiDrawer(false);
    const localId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (mySeat) {
      setSeatEmojisByUid((prev) => ({
        ...prev,
        [profile.uid]: {
          id: localId,
          emoji,
          badge,
          expiresAt: Date.now() + 4400,
        },
      }));
    } else {
      setFloatingUnseatedEmoji({
        id: localId,
        emoji,
        badge,
        senderName: profile.displayName,
      });
      showToast('Take a mic seat to display big emoji reactions on your seat!');
    }
    try {
      await sendRoomSeatEmoji(roomId, profile, emoji, badge);
    } catch {
      // Keep local reaction visible smoothly
    }
  };

  const handleSendLuckyBag = async (chipsAmount: number, count: number) => {
    try {
      await createGlobalLuckyBag({
        senderProfile: profile,
        roomId,
        roomTitle: room?.title || 'DOSTI Voice Room',
        roomNumber: room?.roomNumber || '100001',
        totalCoins: chipsAmount,
        totalUsers: count,
        bannerDurationSec: LUCKY_BAG_BANNER_DURATION_SEC,
      });
      showToast(
        `Lucky Bag (${chipsAmount.toLocaleString()} coins) LIVE! 30s countdown started!`
      );
    } catch {
      // Fallback local room card if offline
      const nowMs = Date.now();
      const bannerEndsAtMs = nowMs + LUCKY_BAG_BANNER_DURATION_SEC * 1000;
      const fallbackDrop: LuckyBagDrop = {
        id: `bag_${nowMs}`,
        roomId,
        roomTitle: room?.title || 'DOSTI Voice Room',
        roomNumber: room?.roomNumber || '100001',
        senderUid: profile.uid,
        senderName: profile.displayName,
        senderAvatar: profile.avatarUrl || '',
        totalCoins: chipsAmount,
        totalUsers: count,
        remainingUsers: count,
        bannerDurationSec: LUCKY_BAG_BANNER_DURATION_SEC,
        createdAtMs: nowMs,
        bannerEndsAtMs,
        expiresAtMs: bannerEndsAtMs + LUCKY_BAG_OPEN_WINDOW_SEC * 1000,
        claimedUids: [],
        createdAt: null,
      };
      setLuckyBags((prev) => [fallbackDrop, ...prev]);
    }
    try {
      await sendRoomChatMessage(
        roomId,
        profile,
        `I just sent out a Lucky Bag worth ${chipsAmount.toLocaleString()} coins.`
      );
    } catch {
      // non-fatal
    }
  };

  const handleGrabLuckyBag = async (bag: LuckyBagDrop): Promise<LuckyBagGrabOutcome> => {
    const existing = luckyBagOutcomes[bag.id];
    if (existing) return existing;

    const nowMs = Date.now();
    if (nowMs + 800 < bag.bannerEndsAtMs) {
      const waitLeft = Math.max(1, Math.ceil((bag.bannerEndsAtMs - nowMs) / 1000));
      return {
        status: 'missed',
        coins: 0,
        message: `Available after ${waitLeft}s!`,
      };
    }
    if (nowMs > bag.expiresAtMs) {
      const res: LuckyBagGrabOutcome = {
        status: 'missed',
        coins: 0,
        message: 'This Lucky Bag has expired!',
      };
      setLuckyBagOutcomes((prev) => ({ ...prev, [bag.id]: res }));
      return res;
    }
    if (bag.remainingUsers <= 0) {
      const res: LuckyBagGrabOutcome = {
        status: 'missed',
        coins: 0,
        message: 'Oops! Better luck next time!',
      };
      setLuckyBagOutcomes((prev) => ({ ...prev, [bag.id]: res }));
      return res;
    }

    const avgShare = bag.totalCoins / Math.max(1, bag.totalUsers);
    let grabbedShare = Math.max(
      100,
      Math.min(bag.totalCoins, Math.round(avgShare * (0.65 + Math.random() * 0.8)))
    );

    if (!bag.id.startsWith('bag_')) {
      try {
        const res = await claimGlobalLuckyBag(bag.id, profile.uid);
        grabbedShare = res.share;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Oops! Better luck next time!';
        const missed: LuckyBagGrabOutcome = {
          status: 'missed',
          coins: 0,
          message: msg.includes('All Lucky Bags')
            ? 'Oops! Better luck next time!'
            : msg,
        };
        setLuckyBagOutcomes((prev) => ({ ...prev, [bag.id]: missed }));
        return missed;
      }
    } else {
      setLuckyBags((prev) =>
        prev.map((b) =>
          b.id === bag.id
            ? {
                ...b,
                remainingUsers: Math.max(0, b.remainingUsers - 1),
                claimedUids: [...(b.claimedUids || []), profile.uid],
              }
            : b
        )
      );
    }

    try {
      await syncGameWalletDelta({
        uid: profile.uid,
        displayName: profile.displayName,
        deltaCoins: grabbedShare,
        gameName: 'Lucky Bag',
      });
    } catch {
      // ignore non-fatal sync issue
    }

    const wonOutcome: LuckyBagGrabOutcome = {
      status: 'won',
      coins: grabbedShare,
      message: 'Congratulations!',
    };
    setLuckyBagOutcomes((prev) => ({ ...prev, [bag.id]: wonOutcome }));
    showToast(
      `Grabbed +${grabbedShare.toLocaleString()} Coins from ${bag.senderName}'s Lucky Bag!`
    );

    try {
      await sendRoomChatMessage(
        roomId,
        profile,
        `@${bag.senderName} Thank you boss for the Lucky Bag! I got ${grabbedShare.toLocaleString()} coins.`
      );
    } catch {
      // non-fatal
    }

    return wonOutcome;
  };

  const handleTogglePkBattle = () => {
    setPkBattle((prev) => {
      if (prev.active) {
        showToast('Room PK Battle ended.');
        return { ...prev, active: false };
      }
      const speakerA = visibleSeats.find((s) => s.occupantUid)?.occupantName || room?.hostName || 'Team Gold';
      const speakerB =
        visibleSeats.filter((s) => s.occupantUid)[1]?.occupantName || 'Team Royal';
      showToast(`PK Battle LIVE: ${speakerA} vs ${speakerB}!`);
      return {
        active: true,
        leftName: speakerA,
        rightName: speakerB,
        leftScore: 0,
        rightScore: 0,
        secondsLeft: 180,
      };
    });
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await submitReport({
        reporter: profile,
        targetType: reportTarget.type,
        targetId: reportTarget.id,
        targetName: reportTarget.name,
        reason: reportReason,
        details: reportDetails.trim() || 'Reported from voice room.',
      });
      setReportTarget(null);
      setReportDetails('');
      showToast('Report submitted for moderation review.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  const handleShareRoom = () => {
    if (!room) return;
    setShowShareModal(true);
  };

  const roomThemeBackdrop = room
    ? resolveRoomThemeBackdrop(room)
    : {
        imageUrl: YARI_ASSETS.roomBackgrounds.royal,
        overlayGradient:
          'radial-gradient(ellipse at top, rgba(124,58,237,0.34) 0%, rgba(15,8,30,0.82) 48%, rgba(6,4,12,0.97) 100%)',
      };
  const micSkinSpec = getMicSkinSpec(room?.micSkin);

  // Keep mounted even when minimized so WebRTC audio stays 100% live!
  if (isMinimized) {
    return <div className="hidden" aria-hidden="true" />;
  }

  // Immediate Kicked-Out Screen when Owner or Room Admin kicks this user (24h / 7d / Permanent)
  if (kickedNotice) {
    return (
      <div className="min-h-screen bg-[#07060B] flex flex-col items-center justify-center p-6 text-center space-y-5">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-rose-300 shadow-lg">
          <Ban className="w-8 h-8" />
        </div>
        <div className="space-y-1.5 max-w-sm">
          <h2 className="text-xl font-extrabold text-white">Kicked Out of Voice Room</h2>
          <p className="text-xs font-bold text-[#FDE047] flex items-center justify-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Duration: {kickedNotice.remaining}</span>
          </p>
          <p className="text-sm text-[#BEB5D4]">
            {kickedNotice.reason} (by {kickedNotice.kickedBy})
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setKickedNotice(null);
            onExit();
          }}
          className="px-7 min-h-[46px] rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-extrabold"
        >
          Return to Lobby
        </button>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-[#07060B] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-[#BEB5D4]">Loading voice room...</p>
        <button
          type="button"
          onClick={onExit}
          className="px-5 min-h-[44px] rounded-xl bg-white/10 text-sm font-semibold text-white"
        >
          Return to Lobby
        </button>
      </div>
    );
  }

  if (room.status !== 'active') {
    const canReopen = room.status === 'closed' && room.hostId === profile.uid;
    return (
      <div className="min-h-screen bg-[#07060B] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <h2 className="text-xl font-bold text-white">
          {room.status === 'suspended' ? 'Room Suspended' : 'This Voice Room Has Ended'}
        </h2>
        <p className="text-sm text-[#9C92B3] max-w-sm">
          {room.status === 'suspended'
            ? 'This room was suspended by a platform administrator.'
            : canReopen
              ? 'You closed your room earlier. Reopen it anytime or return to the lobby.'
              : 'The host closed this voice session. Explore other live rooms in the lobby.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {canReopen && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await reopenOwnVoiceRoom(room, profile);
                  showToast('Your voice room is live again!');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Unable to reopen room.');
                }
              }}
              className="px-6 min-h-[46px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-sm font-bold"
            >
              Reopen My Room
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="px-6 min-h-[46px] rounded-xl bg-white/10 border border-white/15 text-white text-sm font-semibold"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    );
  }

  const pkTotal = pkBattle.leftScore + pkBattle.rightScore;
  const pkLeftPct = pkTotal > 0 ? Math.max(12, Math.min(88, Math.round((pkBattle.leftScore / pkTotal) * 100))) : 50;

  // Clean Classic Circular Mic Seat Renderer (with full profile AvatarFrame support when seated)
  const isCompactTwentyOneGrid = gridSeats.length > 12;
  const renderSeatTile = (seat: RoomSeat, isOwnerTile = false) => {
    const isOccupied = Boolean(seat.occupantUid);
    const seatProfile = isOccupied ? roomProfileByUid.get(seat.occupantUid) : undefined;
    const seatAvatarFrame = seatProfile?.avatarFrame || 'none';
    const hasSeatFrame = Boolean(isOccupied && seatAvatarFrame && seatAvatarFrame !== 'none');
    const speakLvl = seat.occupantUid ? speakingLevels[seat.occupantUid] ?? 0 : 0;
    const isSpeaking = speakLvl > 0.08 && !seat.isMuted && !seat.isMutedByMod;
    const isMe = seat.occupantUid === profile.uid;
    const sizeClass = isOwnerTile
      ? 'w-[72px] h-[72px]'
      : isCompactTwentyOneGrid
        ? 'w-[48px] h-[48px]'
        : 'w-[58px] h-[58px]';

    return (
      <button
        key={seat.seatIndex}
        type="button"
        onClick={() => void handleSeatClick(seat)}
        className="group relative flex flex-col items-center focus:outline-none select-none overflow-visible"
      >
        <div className={`relative ${sizeClass} flex items-center justify-center overflow-visible`}>
          {/* Animated Speaking Soundwave Rings */}
          {isSpeaking && (
            <>
              <span
                className={`absolute rounded-full border-2 border-[#FDE047] room-speak-ripple pointer-events-none ${
                  hasSeatFrame ? '-inset-3' : '-inset-1.5'
                }`}
              />
              <span
                className={`absolute rounded-full border border-[#F472B6]/80 room-speak-ripple pointer-events-none ${
                  hasSeatFrame ? '-inset-4' : '-inset-3'
                }`}
                style={{ animationDelay: '0.45s' }}
              />
            </>
          )}

          {isOccupied && hasSeatFrame ? (
            /* Full Unclipped Avatar Frame on Seat — matches ProfileScreen exactly */
            <div className="relative flex items-center justify-center overflow-visible">
              <UserAvatar
                uid={seat.occupantUid}
                name={seat.occupantName}
                avatarUrl={seat.occupantAvatar}
                avatarFrame={seatAvatarFrame}
                avatarCrop={seatProfile?.avatarCrop}
                frameCustom={seatProfile?.frameCustom}
                medalCustom={seatProfile?.medalCustom}
                vipTier={seat.occupantVipTier}
                size={isOwnerTile ? 'lg' : isCompactTwentyOneGrid ? 'sm' : 'md'}
              />
            </div>
          ) : (
            /* Classic Clean Gold-Ringed Circular Seat */
            <div
              className={`relative w-full h-full rounded-full p-[2px] transition ${
                isSpeaking
                  ? 'bg-gradient-to-tr from-[#F59E0B] via-[#FEF08A] to-[#EC4899] shadow-[0_0_16px_rgba(250,204,21,0.65)]'
                  : isOwnerTile
                    ? micSkinSpec.ownerRingClass
                    : isOccupied
                      ? micSkinSpec.occupiedRingClass
                      : micSkinSpec.emptyRingClass
              }`}
            >
              <div className="w-full h-full rounded-full bg-[#1B1330]/92 flex items-center justify-center overflow-hidden">
                {isOccupied ? (
                  <UserAvatar
                    uid={seat.occupantUid}
                    name={seat.occupantName}
                    avatarUrl={seat.occupantAvatar}
                    avatarFrame="none"
                    avatarCrop={seatProfile?.avatarCrop}
                    medalCustom={seatProfile?.medalCustom}
                    vipTier={seat.occupantVipTier}
                    size={isOwnerTile ? 'lg' : isCompactTwentyOneGrid ? 'sm' : 'md'}
                  />
                ) : seat.isLocked ? (
                  <Lock
                    className={`${
                      isCompactTwentyOneGrid ? 'w-4 h-4' : 'w-5 h-5'
                    } ${micSkinSpec.micColorClass} opacity-80`}
                  />
                ) : seat.isMutedByMod ? (
                  <MicOff
                    className={`${
                      isCompactTwentyOneGrid ? 'w-4 h-4' : 'w-4 h-4'
                    } text-rose-300/90`}
                  />
                ) : (
                  <Mic
                    className={`${
                      isOwnerTile
                        ? 'w-6 h-6'
                        : isCompactTwentyOneGrid
                          ? 'w-4 h-4'
                          : 'w-5 h-5'
                    } ${micSkinSpec.micColorClass} opacity-90 group-hover:scale-105 transition-transform`}
                  />
                )}
              </div>
            </div>
          )}

          {/* Crown badge on Owner seat */}
          {isOwnerTile && !hasSeatFrame && (
            <div className="absolute -top-2.5 z-30 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-gradient-to-br from-[#FDE047] to-[#D97706] border border-white/80 shadow flex items-center justify-center">
              <Crown className="w-3 h-3 text-[#2B1202]" />
            </div>
          )}

          {/* Mute / Mod-Mute badge */}
          {isOccupied && (seat.isMuted || seat.isMutedByMod) && (
            <span className="absolute -bottom-0.5 -right-0.5 z-30 w-5 h-5 rounded-full bg-rose-600 border border-white/80 flex items-center justify-center shadow">
              <MicOff className="w-2.5 h-2.5 text-white" />
            </span>
          )}

          {/* Room Admin mini shield badge on seat */}
          {isOccupied &&
            !isOwnerTile &&
            (memberRoleByUid.get(seat.occupantUid) === 'admin' ||
              memberRoleByUid.get(seat.occupantUid) === 'co_host') && (
              <span className="absolute -bottom-0.5 -left-0.5 z-30 px-1.5 py-0.2 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] border border-white/70 text-white text-[8px] font-black shadow">
                Admin
              </span>
            )}

          {/* SVIP mini crown badge */}
          {isOccupied && seat.occupantVipTier > 0 && (
            <span
              className={`absolute z-30 px-1 py-0.2 rounded-full text-[8px] font-black shadow ${
                hasSeatFrame ? '-top-2 -right-2' : '-top-1 -right-1'
              } ${
                seat.occupantVipTier >= 9
                  ? 'bg-gradient-to-r from-[#DC2626] via-[#FDE047] to-[#B45309] text-[#1A0505]'
                  : seat.occupantVipTier >= 8
                    ? 'bg-gradient-to-r from-[#E11D48] to-[#FB7185] text-white'
                    : seat.occupantVipTier >= 7
                      ? 'bg-gradient-to-r from-[#4F46E5] to-[#A78BFA] text-white'
                      : seat.occupantVipTier >= 6
                        ? 'bg-gradient-to-r from-[#059669] to-[#34D399] text-[#022C22]'
                        : 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02]'
              }`}
            >
              V{seat.occupantVipTier}
            </span>
          )}

          {/* Large Animated Seat Emoji Reaction Overlay */}
          {isOccupied && seatEmojisByUid[seat.occupantUid] && (() => {
            const activeEmoji = seatEmojisByUid[seat.occupantUid];
            return (
              <div
                key={activeEmoji.id}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none select-none room-seat-emoji-pop"
              >
                <div className="relative flex items-center justify-center rounded-full bg-[radial-gradient(circle,rgba(12,6,26,0.78)_0%,rgba(12,6,26,0.35)_52%,transparent_75%)] p-1.5">
                  <span
                    className={`leading-none drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)] ${
                      isOwnerTile
                        ? 'text-[52px]'
                        : isCompactTwentyOneGrid
                          ? 'text-[34px]'
                          : 'text-[44px]'
                    }`}
                  >
                    {activeEmoji.emoji}
                  </span>
                  {activeEmoji.badge && (
                    <span className="absolute -bottom-1 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FEF08A] to-[#D97706] border border-white/80 text-[#1A0D02] text-[9px] font-black leading-tight shadow-md">
                      {activeEmoji.badge}
                    </span>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Clean Unboxed Seat Label */}
        <div
          className={`${hasSeatFrame ? 'mt-3' : 'mt-1.5'} flex items-center justify-center gap-1 ${
            isCompactTwentyOneGrid ? 'max-w-[62px]' : 'max-w-[82px]'
          }`}
        >
          {isOwnerTile && (
            <span className="px-1.5 py-0.2 rounded-full bg-gradient-to-r from-[#D97706] to-[#FDE047] text-[#1A0D02] text-[9px] font-black shrink-0 shadow">
              Owner
            </span>
          )}
          {isOccupied ? (
            <span
              className={`${isCompactTwentyOneGrid ? 'text-[10px]' : 'text-[11px]'} font-semibold truncate ${getSvipNameClass(
                seat.occupantVipTier,
                isMe ? 'text-[#FDE047]' : 'text-white'
              )}`}
            >
              {seat.occupantName}
            </span>
          ) : !isOwnerTile ? (
            <span
              className={`${
                isCompactTwentyOneGrid ? 'text-[10px]' : 'text-[11px]'
              } font-medium text-[#B8AED1]`}
            >
              No.{seat.seatIndex}
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-[#C8BFE0]">Host</span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="relative h-screen w-full overflow-hidden flex flex-col bg-[#080510] text-white">
      {/* Luxury Full-Stage Backdrop (Supports Custom Uploaded Room Theme + Presets) */}
      {roomThemeBackdrop.imageUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center scale-105 opacity-60 pointer-events-none"
          style={{ backgroundImage: `url(${roomThemeBackdrop.imageUrl})` }}
        />
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: roomThemeBackdrop.overlayGradient }}
      />

      {/* Live Equipped Room Entry Ride Banner */}
      <RoomEntryBanner
        entry={activeEntryBanner?.entry ?? null}
        userName={activeEntryBanner?.userName ?? profile.displayName}
        userAvatar={activeEntryBanner?.userAvatar ?? profile.avatarUrl}
        avatarFrame={activeEntryBanner?.avatarFrame ?? profile.avatarFrame}
        vipTier={activeEntryBanner?.vipTier ?? profile.vipTier}
        level={activeEntryBanner?.level ?? profile.level}
        yariId={activeEntryBanner?.yariId ?? profile.yariId}
      />

      {/* Floating Room Entry Card (Always displays Equipped Frame + Level + ID + Entered Room notice) */}
      {activeEntryCard && !activeEntryBanner && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[65] pointer-events-none w-[92vw] max-w-sm">
          <div className="relative overflow-hidden rounded-2xl border border-[#FDE047]/65 bg-gradient-to-r from-[#2D1458]/95 via-[#4A1942]/95 to-[#1E1038]/95 backdrop-blur-md px-3 py-2 flex items-center gap-2.5 shadow-[0_12px_34px_rgba(0,0,0,0.65)] room-banner-slide">
            <div className="shrink-0">
              <UserAvatar
                name={activeEntryCard.displayName}
                avatarUrl={activeEntryCard.avatarUrl}
                avatarFrame={activeEntryCard.avatarFrame}
                vipTier={activeEntryCard.vipTier}
                size="sm"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`text-xs font-extrabold truncate ${getSvipNameClass(activeEntryCard.vipTier, 'text-[#FEF08A]')}`}>
                  {activeEntryCard.displayName}
                </span>
                <span className="px-1.5 py-[1px] rounded bg-sky-500/25 border border-sky-400/40 text-[9px] font-mono font-bold text-sky-100 shrink-0">
                  Lv.{activeEntryCard.level}
                </span>
                {activeEntryCard.yariId && (
                  <span
                    className={`px-1.5 py-[1px] rounded text-[9px] font-mono font-bold shrink-0 ${
                      activeEntryCard.vipTier >= 3
                        ? getSvipIdChipClass(activeEntryCard.vipTier)
                        : 'bg-black/40 border border-white/20 text-[#FDE047]'
                    }`}
                  >
                    ID:
                    <span
                      className={`selectable-id ${getSvipIdClass(
                        activeEntryCard.vipTier,
                        'text-[#FDE047]'
                      )}`}
                    >
                      {formatDisplayId(activeEntryCard.yariId)}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-[11px] font-semibold text-white/90 truncate">
                ✨ Entered the room
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Live Gift Overlay (Banner + Grand Stage Showcase) */}
      <GiftOverlay
        event={currentGiftEvent}
        queueLength={giftQueue.length}
        onDismiss={() => setCurrentGiftEvent(null)}
      />

      {/* Full-Screen 9->1 Rocket Countdown & Blast-off Celebration */}
      <RocketLiftoffOverlay
        rocket={liftoffRocket}
        rocketSettings={rocketSettings}
        onDismiss={() => setLiftoffRocket(null)}
        onCountdownComplete={(completed) => void handleRocketCountdownComplete(completed)}
      />

      {/* Automatic 5-Level Rocket Reward Popup for Everyone in Room */}
      <RocketRewardResultModal
        open={Boolean(rewardResultRocket)}
        rocket={rewardResultRocket}
        rocketSettings={rocketSettings}
        personalPayout={rocketPersonalPayout}
        onClose={() => {
          setRewardResultRocket(null);
          setRocketPersonalPayout(null);
        }}
      />

      {/* ==================== TOP HEADER BAR ==================== */}
      <header className="relative z-20 px-3 pt-3 pb-2 flex items-center justify-between gap-2">
        {/* Room Identity Pill */}
        <div className="flex items-center gap-2 min-w-0 bg-black/45 backdrop-blur-md border border-[#F6C85F]/30 rounded-full pl-1.5 pr-3 py-1">
          <UserAvatar
            name={room.title || room.hostName}
            avatarUrl={room.roomAvatar || room.hostAvatar}
            vipTier={3}
            size="sm"
          />
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold text-white truncate max-w-[140px] sm:max-w-[200px] leading-tight">
              {room.title}
            </h1>
            <div className="flex items-center gap-1.5 text-[10px] text-[#E9D5FF]">
              <span className="font-mono font-bold text-[#FDE047]">
                ID <span className="selectable-id">{formatDisplayId(room.roomNumber)}</span>
              </span>
              <span className="text-white/40">·</span>
              <button
                type="button"
                onClick={() => setShowRoomCoinModal(true)}
                className="font-mono tabular-nums text-amber-200 hover:text-[#FEF08A] bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F6C85F]/35 rounded-full px-1.5 py-[1px] inline-flex items-center gap-0.5 transition"
                title="View Daily, Weekly & Monthly Room Coins"
              >
                <Coins className="w-2.5 h-2.5 text-[#FDE047]" />
                <span>
                  {formatCompactCoins(
                    roomCoinMetrics.daily.totalCoins ||
                      roomCoinMetrics.monthly.totalCoins ||
                      totalRoomCharm
                  )}
                </span>
                <ChevronRight className="w-2.5 h-2.5 text-[#FDE047]" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Controls: Listeners, Settings, Share, Power (Keep/Exit) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowMembersDrawer(true)}
            className="min-h-[36px] px-2.5 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center gap-1.5 text-xs font-mono font-bold text-white hover:border-[#F6C85F]/50 transition"
            title="Online Listeners"
          >
            <Users className="w-3.5 h-3.5 text-[#F6C85F]" />
            <span>{Math.max(1, liveMembers.length)}</span>
          </button>

          {isStaff && (
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              aria-label="Room settings"
              className="min-h-[36px] min-w-[36px] rounded-full bg-black/45 backdrop-blur-md border border-[#F6C85F]/35 flex items-center justify-center text-[#FDE047] hover:bg-black/70 transition"
              title="Room Settings & Seats"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleShareRoom}
            aria-label="Share room link"
            title="Share Room Link"
            className="min-h-[36px] min-w-[36px] rounded-full bg-black/45 backdrop-blur-md border border-[#F6C85F]/35 flex items-center justify-center text-[#FDE047] hover:bg-black/70 transition"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowExitOverlay(true)}
            aria-label="Keep or exit room"
            className="min-h-[36px] min-w-[36px] rounded-full bg-gradient-to-br from-rose-500/80 to-amber-600/80 border border-[#F6C85F]/60 flex items-center justify-center text-white shadow-md hover:brightness-110 transition"
          >
            <Power className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Audio Autoplay Unlock Banner / Mic Permission Warning / Toast */}
      <div className="relative z-20 px-3 space-y-1.5">
        {audioBlocked && (
          <button
            type="button"
            onClick={() => void handleUnlockAudio()}
            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500/90 to-yellow-400/90 text-[#1A0D02] text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg animate-pulse"
          >
            <Volume2 className="w-4 h-4" />
            Tap here to enable live room voice audio
          </button>
        )}

        {micError && (
          <div className="px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/45 text-xs text-rose-100 flex items-center justify-between gap-2">
            <span className="flex-1">{micError}</span>
            <button
              type="button"
              onClick={() => {
                void engineRef.current?.enableMicrophone(
                  Boolean(mySeat?.isMuted || mySeat?.isMutedByMod)
                );
              }}
              className="px-2.5 py-1 rounded-lg bg-[#FDE047] text-[#1A0D02] text-[11px] font-black shrink-0"
            >
              Allow Mic
            </button>
            <button type="button" onClick={() => setMicError(null)} className="shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {toast && (
          <div className="mx-auto w-fit max-w-full px-3.5 py-1.5 rounded-full bg-[#1B1033]/92 border border-[#F6C85F]/55 text-xs font-semibold text-[#FEF08A] shadow-lg text-center">
            {toast}
          </div>
        )}

        {floatingUnseatedEmoji && (
          <div
            key={floatingUnseatedEmoji.id}
            className="mx-auto w-fit px-4 py-2 rounded-2xl bg-[#160C28]/92 border border-[#F6C85F]/60 shadow-2xl flex items-center gap-2.5 pointer-events-none room-seat-emoji-pop"
          >
            <span className="text-4xl leading-none">{floatingUnseatedEmoji.emoji}</span>
            {floatingUnseatedEmoji.badge && (
              <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FEF08A] text-[#1A0D02] text-[10px] font-black">
                {floatingUnseatedEmoji.badge}
              </span>
            )}
            <span className="text-xs font-bold text-white">{floatingUnseatedEmoji.senderName}</span>
          </div>
        )}
      </div>

      {/* Live PK Battle Progress Bar */}
      {pkBattle.active && (
        <div className="relative z-20 mx-3 mt-1.5 rounded-2xl bg-black/55 backdrop-blur-md border border-[#F6C85F]/45 px-3 py-2">
          <div className="flex items-center justify-between text-[11px] font-extrabold mb-1">
            <span className="text-amber-300 truncate max-w-[38%]">
              ⚔️ {pkBattle.leftName} ({formatCompactCoins(pkBattle.leftScore)})
            </span>
            <span className="px-2 py-0.5 rounded-full bg-rose-600/80 text-white font-mono text-[10px]">
              PK {Math.floor(pkBattle.secondsLeft / 60)}:
              {String(pkBattle.secondsLeft % 60).padStart(2, '0')}
            </span>
            <span className="text-sky-300 truncate max-w-[38%] text-right">
              ({formatCompactCoins(pkBattle.rightScore)}) {pkBattle.rightName}
            </span>
          </div>
          <div className="h-2.5 rounded-full overflow-hidden bg-sky-600 flex shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 transition-all duration-500"
              style={{ width: `${pkLeftPct}%` }}
            />
          </div>
        </div>
      )}

      {/* ==================== MICROPHONE STAGE (OWNER TOP + 4-COL GRID) ==================== */}
      <section className="relative z-10 px-3 pt-2 pb-2 shrink-0">
        {/* Top-Left Floating Red-Gold Lucky Bag Countdown Badge (matches video 0:27–1:02!) */}
        {activeFloatingLuckyBags.length > 0 && (
          <div className="absolute left-3 top-2 z-20 flex flex-col gap-2">
            {activeFloatingLuckyBags.map((bag) => {
              const waitMs = Math.max(0, bag.bannerEndsAtMs - luckyBagClockMs);
              const waitSec = Math.ceil(waitMs / 1000);
              const claimedByMe =
                (Array.isArray(bag.claimedUids) && bag.claimedUids.includes(profile.uid)) ||
                Boolean(luckyBagOutcomes[bag.id]);
              const isOpenNow = waitMs === 0 && bag.remainingUsers > 0 && !claimedByMe;
              const isSoldOut = bag.remainingUsers <= 0;

              return (
                <button
                  key={`float-lbag-${bag.id}`}
                  type="button"
                  onClick={() => setSelectedLuckyBagId(bag.id)}
                  title={`${bag.senderName}'s Lucky Bag (${bag.totalCoins.toLocaleString()} coins)`}
                  className={`relative flex flex-col items-center active:scale-92 transition ${
                    isOpenNow ? 'animate-bounce' : 'hover:scale-105'
                  }`}
                >
                  <div className="relative w-12 h-12 flex items-center justify-center">
                    <LuckyBagPouchArtwork className="w-12 h-12 drop-shadow-[0_4px_12px_rgba(239,68,68,0.7)]" />
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 border border-[#FEF08A] text-[9px] font-mono font-black text-[#FEF08A] flex items-center justify-center shadow">
                      {bag.remainingUsers}
                    </span>
                  </div>
                  <span
                    className={`-mt-1.5 px-2 py-[1.5px] rounded-full text-[9px] font-mono font-black border shadow-md leading-tight ${
                      isOpenNow
                        ? 'bg-gradient-to-r from-[#FFF7B0] via-[#FACC15] to-[#F97316] text-[#7A2000] border-white'
                        : claimedByMe || isSoldOut
                          ? 'bg-zinc-900/90 text-zinc-300 border-zinc-500/60'
                          : 'bg-[#7F1D1D]/95 text-[#FEF08A] border-[#FDE047]/85'
                    }`}
                  >
                    {waitMs > 0
                      ? `${waitSec}s`
                      : claimedByMe
                        ? 'DONE'
                        : isSoldOut
                          ? 'EMPTY'
                          : 'OPEN'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Owner Crown Seat Centered */}
        {ownerSeat && (
          <div className="flex justify-center mb-4">{renderSeatTile(ownerSeat, true)}</div>
        )}

        {/* Ornate Mic Grid: 4-Column (9/13 people) or 5-Column (21 people) */}
        <div
          className={`grid ${
            isCompactTwentyOneGrid
              ? 'grid-cols-5 gap-x-1.5 gap-y-3.5 pt-3 pb-2 max-w-md mx-auto max-h-[268px] overflow-y-auto pr-0.5'
              : 'grid-cols-4 gap-x-2 gap-y-4 pt-1 max-w-md mx-auto'
          }`}
        >
          {gridSeats.map((seat) => renderSeatTile(seat, false))}
        </div>
      </section>

      {/* ==================== CHAT STREAM + FLOATING GAME DOCK ==================== */}
      <section className="relative z-10 flex-1 min-h-0 px-3 pb-2 flex gap-2 overflow-hidden">
        {/* Live Room Chat Feed */}
        <div className="flex-1 min-w-0 overflow-y-auto space-y-1.5 pr-1 mask-fade-top">
          {/* Room Welcome / Announcement Notice */}
          <div className="rounded-2xl bg-black/40 backdrop-blur-sm border border-[#F6C85F]/25 px-3 py-2 text-[11px] text-[#E9D5FF] leading-relaxed">
            <span className="font-bold text-[#FDE047]">DOSTI Room Notice: </span>
            {room.announcement ||
              'Welcome to DOSTI Voice Chat! Tap any golden mic seat to speak live, send gifts, or play mini-games together.'}
          </div>

          {/* Live 5-Level Rocket Coin Loot Banner inside Room Feed */}
          {roomRocket &&
            roomRocket.status === 'launched' &&
            rocketClockMs < roomRocket.endsAtMs &&
            roomRocket.lootPoolRemaining >= 1_000 && (() => {
              const liveCfg = getRocketLevelConfig(roomRocket.rocketLevel || 1, rocketSettings);
              return (
                <button
                  type="button"
                  onClick={() => setShowRocketModal(true)}
                  className="w-full text-left rounded-2xl bg-gradient-to-r from-[#EA580C]/90 via-[#D97706]/90 to-[#BE123C]/90 border-2 border-[#FEF08A] px-3 py-2 flex items-center justify-between gap-2 shadow-[0_0_24px_rgba(245,158,11,0.55)] animate-pulse hover:animate-none transition"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-2xl leading-none">🚀</span>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white truncate">
                        {liveCfg.badge} ROCKET LIVE · {formatCompactCoins(roomRocket.lootPoolRemaining)} Loot Left!
                      </p>
                      <p className="text-[10px] text-[#FEF9C3] font-semibold">
                        Tap to loot {formatCompactCoins(liveCfg.minClaim)}–{formatCompactCoins(liveCfg.maxClaim)} Coins! ·{' '}
                        {Math.max(0, Math.ceil((roomRocket.endsAtMs - rocketClockMs) / 1000))}s left
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#FEF08A] text-[#1A0D02] text-[10px] font-black shrink-0 shadow">
                    LOOT 🪙
                  </span>
                </button>
              );
            })()}

          {/* Live Firestore Messages (auto-cleaned on enter & via Clean Chat) */}
          {visibleMessages.map((m) => {
            if (m.text?.startsWith(ROOM_ENTRY_PREFIX)) {
              const entryNotice: ParsedRoomEntryNotice | null = parseRoomEntryNotice(m.text);
              if (entryNotice) {
                const entryUserProfile = roomProfileByUid.get(m.senderId);
                return (
                  <div
                    key={m.id}
                    className="inline-flex items-center gap-2 max-w-full rounded-2xl bg-gradient-to-r from-[#3B1768]/80 via-[#4C1D4B]/70 to-black/60 backdrop-blur-sm border border-[#F6C85F]/45 px-2.5 py-1.5 text-[11px]"
                  >
                    <UserAvatar
                      uid={m.senderId}
                      name={entryNotice.displayName}
                      avatarUrl={entryUserProfile?.avatarUrl}
                      avatarFrame={entryNotice.avatarFrame}
                      avatarCrop={entryUserProfile?.avatarCrop}
                      frameCustom={entryUserProfile?.frameCustom}
                      vipTier={entryNotice.vipTier}
                      size="xs"
                    />
                    <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-[1px] rounded bg-sky-500/25 border border-sky-400/40 text-[9px] font-mono font-bold text-sky-100 shrink-0">
                        Lv.{entryNotice.level}
                      </span>
                      {entryNotice.yariId && (
                        <span
                          className={`px-1.5 py-[1px] rounded text-[9px] font-mono font-bold shrink-0 ${
                            entryNotice.vipTier >= 3
                              ? getSvipIdChipClass(entryNotice.vipTier)
                              : 'bg-black/45 border border-white/15 text-[#FDE047]'
                          }`}
                        >
                          ID:
                          <span
                            className={`selectable-id ${getSvipIdClass(
                              entryNotice.vipTier,
                              'text-[#FDE047]'
                            )}`}
                          >
                            {formatDisplayId(entryNotice.yariId)}
                          </span>
                        </span>
                      )}
                      <span className={`font-bold truncate ${getSvipNameClass(entryNotice.vipTier, 'text-[#FEF08A]')}`}>
                        {entryNotice.displayName}
                      </span>
                      <span className="text-white/90 font-semibold">entered the room</span>
                    </div>
                  </div>
                );
              }
            }

            if (m.type === 'system' || m.text.startsWith(ROOM_CLEAN_CHAT_PREFIX)) {
              return (
                <div
                  key={m.id}
                  className="inline-flex items-center gap-1.5 max-w-full rounded-2xl bg-black/55 backdrop-blur-sm border border-[#F6C85F]/35 px-3 py-1.5 text-[11px] font-bold text-[#FEF08A]"
                >
                  <span className="break-words">{m.text}</span>
                </div>
              );
            }

            if (m.type === 'gift') {
              const visual = resolveGiftVisualById(m.giftId, gifts);
              return (
                <div
                  key={m.id}
                  className="inline-flex items-center gap-1.5 max-w-full rounded-2xl bg-gradient-to-r from-[#581C87]/75 via-[#7C2D12]/65 to-black/50 border border-[#F6C85F]/40 px-2.5 py-1.5 text-xs"
                >
                  {visual.imageUrl ? (
                    <img
                      src={visual.imageUrl}
                      alt={m.giftName}
                      className="w-5 h-5 rounded object-contain shrink-0 drop-shadow"
                    />
                  ) : (
                    <span className="text-base leading-none shrink-0">{visual.emblem}</span>
                  )}
                  <span className={`font-bold truncate ${getSvipNameClass(m.senderVipTier, 'text-[#FDE047]')}`}>
                    {m.senderName}
                  </span>
                  <span className="text-white/85">sent</span>
                  <span className="font-bold text-white truncate">{m.giftName}</span>
                  <span className="text-white/75">to</span>
                  <span className="font-bold text-pink-300 truncate">{m.recipientName}</span>
                </div>
              );
            }

            const isLuckyBagChat =
              m.text.includes('Lucky Bag worth') ||
              m.text.includes('Thank you boss for the Lucky Bag');

            return (
              <div
                key={m.id}
                className={`inline-flex items-baseline gap-1.5 max-w-full rounded-2xl backdrop-blur-sm px-2.5 py-1.5 text-xs ${
                  isLuckyBagChat
                    ? 'bg-gradient-to-r from-[#7C2D12]/80 via-[#991B1B]/70 to-black/60 border border-[#FDE047]/45'
                    : 'bg-black/42 border border-white/[0.06]'
                }`}
              >
                {m.senderVipTier > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9px] font-black shrink-0 ${getSvipBadgeClass(
                      m.senderVipTier
                    )}`}
                  >
                    SVIP{m.senderVipTier}
                  </span>
                )}
                <span
                  className={`font-bold shrink-0 ${getSvipNameClass(
                    m.senderVipTier,
                    'text-[#F6C85F]'
                  )}`}
                >
                  {m.senderName}:
                </span>
                <span
                  className={`break-words ${
                    isLuckyBagChat ? 'text-[#FEF08A] font-semibold' : 'text-white/95'
                  }`}
                >
                  {m.text}
                </span>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Right Floating Mini-Game Shortcut Dock + Combo Rapid-Send Button */}
        <div className="w-[74px] shrink-0 flex flex-col items-center justify-end gap-2 pb-1">
          {/* Floating Combo Rapid-Send Button (matching 01:17–01:20) */}
          {activeCombo && (
            <button
              type="button"
              onClick={() =>
                void executeSendGift(
                  activeCombo.gift,
                  activeCombo.recipientUid,
                  activeCombo.recipientName,
                  activeCombo.quantity,
                  true
                )
              }
              disabled={sendingGiftId !== null}
              className="relative w-16 h-16 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FB923C] to-[#EA580C] border-2 border-white flex flex-col items-center justify-center text-[#1A0D02] room-combo-pulse active:scale-90 transition"
            >
              {/* Countdown SVG Ring */}
              <svg className="absolute -inset-1 w-[70px] h-[70px] -rotate-90 pointer-events-none">
                <circle
                  cx="35"
                  cy="35"
                  r="32"
                  fill="none"
                  stroke="rgba(255,255,255,0.25)"
                  strokeWidth="3"
                />
                <circle
                  cx="35"
                  cy="35"
                  r="32"
                  fill="none"
                  stroke="#FEF08A"
                  strokeWidth="3"
                  strokeDasharray={201}
                  strokeDashoffset={201 - (201 * comboProgress) / 100}
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-[11px] font-black uppercase leading-none">Combo</span>
              <span className="font-mono text-base font-black leading-tight">
                ×{activeCombo.count}
              </span>
            </button>
          )}

          {/* 5-Level Room Rocket Floating Launcher (Right above Greedy!) */}
          {(() => {
            const isRocketFlying =
              Boolean(roomRocket) &&
              roomRocket!.status === 'launched' &&
              rocketClockMs < roomRocket!.endsAtMs &&
              roomRocket!.lootPoolRemaining >= 1_000;
            if (rocketSettings?.enabled === false && !isRocketFlying) {
              return null;
            }
            const activeRocketLevel = !roomRocket
              ? 1
              : isRocketFlying
                ? roomRocket.rocketLevel || 1
                : roomRocket.status === 'charging'
                  ? roomRocket.rocketLevel || 1
                  : getNextRocketLevel(roomRocket.rocketLevel || 1);
            const activeCfg = getRocketLevelConfig(activeRocketLevel, rocketSettings);
            const fuelPct = isRocketFlying
              ? 100
              : Math.min(
                  100,
                  Math.round(
                    ((roomRocket && roomRocket.status === 'charging' ? roomRocket.fuelCoins : 0) /
                      activeCfg.targetCoins) *
                      100
                  )
                );
            const secsLeft = isRocketFlying
              ? Math.max(0, Math.ceil((roomRocket!.endsAtMs - rocketClockMs) / 1000))
              : 0;
            return (
              <button
                type="button"
                onClick={() => setShowRocketModal(true)}
                className={`relative w-15 rounded-2xl p-1.5 flex flex-col items-center shadow-lg hover:scale-105 active:scale-95 transition border ${
                  isRocketFlying
                    ? 'bg-gradient-to-b from-[#0E7490] via-[#0F766E] to-[#082F49] border-[#53F6F0] shadow-[0_0_22px_rgba(83,246,240,0.85)] animate-bounce'
                    : 'bg-gradient-to-b from-[#0A4654]/95 via-[#072B3B]/95 to-[#041822]/95 border-[#53F6F0]/70'
                }`}
                title={`Lv.${activeCfg.level} ${activeCfg.name} Room Rocket — Charge with Gifts & Win Top 1-3 EXP`}
              >
                <span className="absolute -top-1.5 -right-1 px-1.5 py-0.2 rounded-full bg-[#FDE047] text-[#1A0D02] font-mono text-[8px] font-black shadow">
                  LV.{activeCfg.level}
                </span>
                <RocketShipArt
                  level={activeCfg.level}
                  size="thumb"
                  animated={false}
                  className="w-9 h-9 -my-0.5"
                />
                <span className="text-[9px] font-black text-[#A5F3FC] mt-0.5 leading-tight">
                  {isRocketFlying ? `LOOT ${secsLeft}s` : 'Rocket'}
                </span>
                <div className="w-full h-1.5 rounded-full bg-black/55 mt-1 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#53F6F0] to-[#FDE047] transition-all duration-500"
                    style={{ width: `${Math.max(fuelPct > 0 ? 10 : 0, fuelPct)}%` }}
                  />
                </div>
                <span className="font-mono text-[8px] font-extrabold text-white/95 mt-0.5 leading-none">
                  {isRocketFlying ? 'LIVE!' : `${fuelPct}%`}
                </span>
              </button>
            );
          })()}

          {/* Unified Greedy & Lucky Games Box Floating Promo (Right below Rocket!) */}
          <button
            type="button"
            onClick={() => {
              setGamesInitialView('hub');
              setShowGamesModal(true);
            }}
            className="relative w-15 rounded-2xl bg-gradient-to-b from-[#38BDF8] via-[#2563EB] to-[#1E3A8A] border border-[#FEF08A]/85 p-1.5 flex flex-col items-center shadow-[0_6px_20px_rgba(37,99,235,0.55)] hover:scale-105 active:scale-95 transition"
            title="Open Lucky Games Box (GreedyBaby, Lucky77 Pro, LuckyFruit, Super Gems, Greedy Star, Lucky777)"
          >
            <span className="absolute -top-1.5 -right-1 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[8px] font-black shadow border border-white">
              HOT
            </span>
            <span className="text-2xl leading-none drop-shadow">🐘</span>
            <span className="text-[9px] font-black text-[#FEF08A] mt-0.5 leading-tight">
              Games
            </span>
          </button>
        </div>
      </section>

      {/* ==================== LIVE SEAT INVITATION POPUP BANNER ==================== */}
      {myInvitedSeat && (
        <div className="relative z-30 mx-3 mb-2 rounded-2xl bg-gradient-to-r from-[#4C1D95]/95 via-[#6D28D9]/95 to-[#B45309]/95 border-2 border-[#FEF08A] p-3 flex items-center justify-between gap-2.5 shadow-[0_8px_30px_rgba(124,58,237,0.6)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#FEF08A] text-[#1A0D02] flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate">
                Invited to{' '}
                {myInvitedSeat.seatIndex === 0
                  ? 'Owner Seat'
                  : `Mic No.${myInvitedSeat.seatIndex}`}
                !
              </p>
              <p className="text-[10px] text-[#FEF9C3]">
                Room staff invited you onto the stage
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={async () => {
                await declineSeatInvite(roomId, myInvitedSeat.seatIndex);
                showToast('Declined seat invitation.');
              }}
              className="min-h-[34px] px-2.5 rounded-xl bg-black/35 text-white/90 text-[11px] font-bold"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await claimRoomSeat(
                    roomId,
                    myInvitedSeat.seatIndex,
                    profile,
                    mySeat ? mySeat.seatIndex : null
                  );
                  showToast(`Joined Mic No.${myInvitedSeat.seatIndex}!`);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Unable to take invited seat.');
                }
              }}
              className="min-h-[34px] px-3 rounded-xl bg-[#FEF08A] text-[#1A0D02] text-[11px] font-black shadow"
            >
              Take Mic
            </button>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM ACTION BAR ==================== */}
      <footer className="relative z-20 px-3 pt-2 pb-3 pb-safe bg-gradient-to-t from-black/85 via-black/60 to-transparent">
        {showChatInput ? (
          <form onSubmit={handleSendChat} className="flex items-center gap-2">
            <input
              ref={chatInputRef}
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Say something in the room..."
              maxLength={350}
              autoFocus
              className="flex-1 min-h-[44px] px-4 rounded-full bg-[#19102C]/95 border border-[#F6C85F]/40 text-sm text-white placeholder-[#9C92B3] focus:outline-none focus:border-[#FDE047]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#FDE047] text-[#1A0D02] font-black text-xs flex items-center gap-1"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
            <button
              type="button"
              onClick={() => setShowChatInput(false)}
              className="min-h-[44px] min-w-[44px] rounded-full bg-white/10 flex items-center justify-center text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2">
            {/* Say Hi / Join Voice Capsule */}
            <button
              type="button"
              onClick={() => {
                if (!isStaff && room.chatPolicy === 'owner_admin') {
                  showToast('Only Room Owner & Admins can send room chat right now.');
                  return;
                }
                setShowChatInput(true);
              }}
              className="flex-1 min-h-[44px] px-4 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-left text-xs text-[#BEB5D4] hover:border-[#F6C85F]/45 transition truncate"
            >
              {!isStaff && room.chatPolicy === 'owner_admin'
                ? 'Chat restricted (Owner/Admin)'
                : 'Say hi...'}
            </button>

            {/* Mic Control (Join seat or toggle live mic) */}
            <button
              type="button"
              onClick={() => void handleQuickJoinOpenSeat()}
              aria-label={mySeat ? 'Toggle microphone' : 'Take open mic seat'}
              className={`min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center transition ${
                mySeat
                  ? mySeat.isMuted || mySeat.isMutedByMod
                    ? 'bg-rose-600/80 border-rose-300/60 text-white'
                    : 'bg-emerald-500/85 border-emerald-200/70 text-[#052E16] shadow-[0_0_16px_rgba(16,185,129,0.55)]'
                  : 'bg-black/55 border-white/15 text-white hover:border-[#F6C85F]/60'
              }`}
            >
              {mySeat && (mySeat.isMuted || mySeat.isMutedByMod) ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>

            {/* Unified Emoji Bag Button (All Emojis in One Bag) */}
            <button
              type="button"
              onClick={() => setShowEmojiDrawer(true)}
              aria-label="Open emoji bag"
              title="Emoji Bag"
              className={`min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center transition active:scale-95 ${
                showEmojiDrawer
                  ? 'bg-[#F6C85F]/25 border-[#FDE047] text-[#FEF08A] shadow-[0_0_16px_rgba(246,200,95,0.45)]'
                  : 'bg-black/55 border-white/15 text-[#FDE047] hover:border-[#F6C85F]/60'
              }`}
            >
              <Smile className="w-5 h-5" />
            </button>

            {/* Speaker Output Mute / Unmute */}
            <button
              type="button"
              onClick={handleToggleSpeaker}
              aria-label={speakerMuted ? 'Unmute room speaker' : 'Mute room speaker'}
              className={`min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center transition ${
                speakerMuted
                  ? 'bg-rose-500/25 border-rose-400/50 text-rose-200'
                  : 'bg-black/55 border-white/15 text-white hover:border-[#F6C85F]/60'
              }`}
            >
              {speakerMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>

            {/* In-Room Private Messages Button */}
            <button
              type="button"
              onClick={() => setShowDmDrawer(true)}
              aria-label="In-room direct messages"
              className="min-h-[44px] min-w-[44px] rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-white hover:border-[#F6C85F]/60 transition"
            >
              <MessageCircle className="w-5 h-5" />
            </button>

            {/* Mini-Games Hub Controller Button */}
            <button
              type="button"
              onClick={() => {
                setGamesInitialView('hub');
                setShowGamesModal(true);
              }}
              aria-label="Open room games"
              className="min-h-[44px] min-w-[44px] rounded-full bg-gradient-to-br from-purple-600/85 to-indigo-700/85 border border-purple-300/50 flex items-center justify-center text-white shadow-md hover:brightness-110 transition"
            >
              <Gamepad2 className="w-5 h-5" />
            </button>

            {/* Luxury Gift Box Button */}
            <button
              type="button"
              onClick={() => {
                const defaultSpeaker =
                  visibleSeats.find((s) => s.occupantUid && s.occupantUid !== profile.uid) ??
                  visibleSeats.find((s) => s.occupantUid);
                openGiftModalFor(
                  defaultSpeaker?.occupantUid || room.hostId,
                  defaultSpeaker?.occupantName || room.hostName
                );
              }}
              aria-label="Send virtual gift"
              className="min-h-[46px] min-w-[46px] rounded-full bg-gradient-to-br from-[#F43F5E] via-[#F59E0B] to-[#FDE047] border-2 border-[#FEF9C3] flex items-center justify-center text-[#1C0B02] shadow-[0_0_24px_rgba(245,158,11,0.65)] active:scale-95 transition"
            >
              <Gift className="w-5 h-5" />
            </button>
          </div>
        )}
      </footer>

      {/* ==================== KEEP vs. EXIT OVERLAY (01:21–01:26) ==================== */}
      {showExitOverlay && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6"
          onClick={() => setShowExitOverlay(false)}
        >
          {/* Top-right Report icon */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowExitOverlay(false);
              setReportTarget({ type: 'room', id: room.id, name: room.title });
            }}
            className="absolute top-5 right-5 flex flex-col items-center gap-1 text-white/80 hover:text-white"
          >
            <span className="w-11 h-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
              <Flag className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-semibold">Report</span>
          </button>

          <div
            className="flex flex-col items-center gap-9"
            onClick={(e) => e.stopPropagation()}
          >
            {/* KEEP (Minimize Room, Audio Keeps Playing) */}
            {onMinimize && (
              <button
                type="button"
                onClick={() => {
                  setShowExitOverlay(false);
                  onMinimize();
                }}
                className="group flex flex-col items-center gap-2.5"
              >
                <span className="w-20 h-20 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#B45309] border-2 border-[#FEF9C3] shadow-[0_0_36px_rgba(245,158,11,0.55)] flex items-center justify-center text-[#1A0D02] group-active:scale-95 transition">
                  <ArrowUp className="w-9 h-9 stroke-[2.6]" />
                </span>
                <span className="text-base font-extrabold text-white tracking-wide">Keep</span>
              </button>
            )}

            {/* EXIT (Leave Voice Room) */}
            <button
              type="button"
              onClick={() => void handleFullExitRoom()}
              className="group flex flex-col items-center gap-2.5"
            >
              <span className="w-20 h-20 rounded-full bg-gradient-to-b from-[#FDE047] via-[#D97706] to-[#92400E] border-2 border-[#FEF9C3]/80 shadow-[0_0_32px_rgba(217,119,6,0.45)] flex items-center justify-center text-[#1A0D02] group-active:scale-95 transition">
                <Power className="w-9 h-9 stroke-[2.5]" />
              </span>
              <span className="text-base font-extrabold text-white tracking-wide">Exit</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== RICH ROOM USER PROFILE CARD & VIDEO-EXACT EMPTY SEAT ACTION SHEET ==================== */}
      {liveSelectedSeat && (
        <div
          className={`fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex ${
            liveSelectedSeat.occupantUid
              ? 'items-end sm:items-center justify-center p-0 sm:p-4'
              : 'items-end justify-center p-0'
          }`}
          onClick={() => setSelectedSeat(null)}
        >
          {liveSelectedSeat.occupantUid ? (
            <div
              className="w-full max-w-sm max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#231440] via-[#150D27] to-[#0C0816] border border-[#F6C85F]/45 p-5 space-y-4 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
              onClick={(e) => e.stopPropagation()}
            >
              <>
                {/* Top Close & Report */}
                <div className="flex items-center justify-between">
                  {liveSelectedSeat.occupantUid !== profile.uid ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReportTarget({
                          type: 'user',
                          id: liveSelectedSeat.occupantUid,
                          name: liveSelectedSeat.occupantName,
                        });
                        setSelectedSeat(null);
                      }}
                      className="text-[11px] font-semibold text-[#9C92B3] hover:text-rose-300 flex items-center gap-1"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-[#FDE047]">Your Mic Seat</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedSeat(null)}
                    className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Avatar + Badges + ID (Tap Avatar to open Full Profile Showcase) */}
                <div className="flex flex-col items-center text-center -mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const uid = liveSelectedSeat.occupantUid;
                      setSelectedSeat(null);
                      setInspectFullProfileUid(uid);
                    }}
                    title="View Full Profile"
                    className="p-1 rounded-full bg-gradient-to-tr from-[#F59E0B] via-[#FEF08A] to-[#A855F7] shadow-[0_0_25px_rgba(246,200,95,0.45)] hover:scale-105 transition-transform focus-visible:outline-none"
                  >
                    <UserAvatar
                      uid={liveSelectedSeat.occupantUid}
                      name={liveSelectedSeat.occupantName}
                      avatarUrl={liveSelectedSeat.occupantAvatar}
                      vipTier={liveSelectedSeat.occupantVipTier}
                      avatarFrame={selectedSeatProfile?.avatarFrame || roomProfileByUid.get(liveSelectedSeat.occupantUid)?.avatarFrame}
                      avatarCrop={selectedSeatProfile?.avatarCrop || roomProfileByUid.get(liveSelectedSeat.occupantUid)?.avatarCrop}
                      frameCustom={selectedSeatProfile?.frameCustom || roomProfileByUid.get(liveSelectedSeat.occupantUid)?.frameCustom}
                      medalCustom={selectedSeatProfile?.medalCustom || roomProfileByUid.get(liveSelectedSeat.occupantUid)?.medalCustom}
                      size="xl"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const uid = liveSelectedSeat.occupantUid;
                      setSelectedSeat(null);
                      setInspectFullProfileUid(uid);
                    }}
                    className="mt-2.5 text-lg font-extrabold text-white hover:text-[#FDE047] inline-flex items-center gap-1 transition"
                  >
                    <span
                      className={getSvipNameClass(
                        selectedSeatProfile?.vipTier ?? liveSelectedSeat.occupantVipTier,
                        'text-white'
                      )}
                    >
                      {selectedSeatProfile?.displayName || liveSelectedSeat.occupantName}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#FDE047]" />
                  </button>

                  <div className="mt-1.5 flex items-center justify-center gap-1.5 flex-wrap">
                    {liveSelectedSeat.occupantUid === room.hostId ? (
                      <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#D97706] to-[#FDE047] text-[#1A0D02] text-[10px] font-black">
                        👑 Room Owner
                      </span>
                    ) : selectedSeatMember &&
                      (selectedSeatMember.role === 'admin' ||
                        selectedSeatMember.role === 'co_host') ? (
                      <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white text-[10px] font-black">
                        🛡 Room Admin
                      </span>
                    ) : null}
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 font-mono text-[11px] font-bold">
                      Lv.{selectedSeatProfile?.level ?? 1}
                    </span>
                    {(selectedSeatProfile?.vipTier ?? liveSelectedSeat.occupantVipTier) > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-black ${getSvipBadgeClass(
                          selectedSeatProfile?.vipTier ?? liveSelectedSeat.occupantVipTier
                        )}`}
                      >
                        SVIP {selectedSeatProfile?.vipTier ?? liveSelectedSeat.occupantVipTier}
                      </span>
                    )}
                    {selectedSeatProfile?.yariId && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            formatDisplayId(selectedSeatProfile.yariId)
                          );
                          showToast(`Copied ID ${formatDisplayId(selectedSeatProfile.yariId)}`);
                        }}
                        className={`px-2 py-0.5 rounded-full font-mono text-[11px] flex items-center gap-1 ${
                          (selectedSeatProfile?.vipTier ?? liveSelectedSeat.occupantVipTier) >= 3
                            ? getSvipIdChipClass(
                                selectedSeatProfile?.vipTier ?? liveSelectedSeat.occupantVipTier
                              )
                            : 'bg-white/10 text-[#FDE68A]'
                        }`}
                      >
                        <span>
                          ID{' '}
                          <span
                            className={`selectable-id ${getSvipIdClass(
                              selectedSeatProfile?.vipTier ?? liveSelectedSeat.occupantVipTier,
                              'text-[#FDE68A]'
                            )}`}
                          >
                            {formatDisplayId(selectedSeatProfile.yariId)}
                          </span>
                        </span>
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>

                  {selectedSeatProfile?.bio && (
                    <p className="mt-2 text-xs text-[#BEB5D4] line-clamp-2 max-w-xs">
                      {selectedSeatProfile.bio}
                    </p>
                  )}
                </div>

                {/* Primary Actions Row (Follow / Chat / @Mention / Send Gifts) */}
                {liveSelectedSeat.occupantUid !== profile.uid ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={followBusy || !selectedSeatProfile}
                        onClick={() => void handleToggleFollowSelected()}
                        className={`min-h-[42px] rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
                          isFollowingSelected
                            ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                            : 'bg-white/[0.08] border-white/15 text-white hover:border-[#F6C85F]/50'
                        }`}
                      >
                        {isFollowingSelected ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Following
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" /> Follow
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={!selectedSeatProfile}
                        onClick={() => {
                          if (selectedSeatProfile) {
                            void handleOpenQuickDmWithUser(selectedSeatProfile);
                          }
                        }}
                        className="min-h-[42px] rounded-2xl bg-white/[0.08] border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 hover:border-[#F6C85F]/50"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-sky-300" />
                        Chat
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setChatText(`@${liveSelectedSeat.occupantName} `);
                          setShowChatInput(true);
                          setSelectedSeat(null);
                        }}
                        className="min-h-[42px] rounded-2xl bg-white/[0.08] border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 hover:border-[#F6C85F]/50"
                      >
                        <AtSign className="w-3.5 h-3.5 text-amber-300" />
                        Mention
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const uid = liveSelectedSeat.occupantUid;
                          const name = liveSelectedSeat.occupantName;
                          setSelectedSeat(null);
                          openGiftModalFor(uid, name);
                        }}
                        className="min-h-[46px] rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#FB923C] text-[#1A0D02] font-black text-sm flex items-center justify-center gap-1.5 shadow-[0_8px_24px_rgba(245,158,11,0.45)] active:scale-95 transition"
                      >
                        <Gift className="w-4 h-4" />
                        Send Gifts
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const targetProf =
                            selectedSeatProfile ||
                            roomProfileByUid.get(liveSelectedSeat.occupantUid) || {
                              ...profile,
                              uid: liveSelectedSeat.occupantUid,
                              displayName: liveSelectedSeat.occupantName,
                              avatarUrl: liveSelectedSeat.occupantAvatar,
                              vipTier: liveSelectedSeat.occupantVipTier,
                            };
                          setSelectedSeat(null);
                          setCoinTransferTarget(targetProf);
                        }}
                        className="min-h-[46px] rounded-2xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-[0_8px_24px_rgba(14,165,233,0.35)] active:scale-95 transition"
                      >
                        <Coins className="w-4 h-4" />
                        Send Coins
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void handleToggleMyMic();
                        setSelectedSeat(null);
                      }}
                      className="min-h-[44px] rounded-2xl bg-white/10 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    >
                      {liveSelectedSeat.isMuted ? (
                        <>
                          <Mic className="w-4 h-4 text-emerald-300" /> Unmute Mic
                        </>
                      ) : (
                        <>
                          <MicOff className="w-4 h-4 text-rose-300" /> Mute Mic
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await leaveRoomSeat(roomId, liveSelectedSeat.seatIndex);
                        setSelectedSeat(null);
                        showToast('Stepped down from mic seat.');
                      }}
                      className="min-h-[44px] rounded-2xl bg-rose-500/20 border border-rose-400/40 text-xs font-bold text-rose-200 flex items-center justify-center gap-1.5"
                    >
                      <UserX className="w-4 h-4" />
                      Leave Seat
                    </button>
                  </div>
                )}

                {/* COMPLETE ROOM OWNER & ADMIN MODERATION PANEL ON TAPPED SEATED USER */}
                {isStaff &&
                  liveSelectedSeat.occupantUid !== profile.uid &&
                  (isGlobalAdmin || liveSelectedSeat.occupantUid !== room.hostId) && (
                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FDE047] flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" />
                        <span>{isHost ? 'Owner Moderation Controls' : 'Admin Controls'}</span>
                      </p>

                      {/* 1-Tap Make / Remove Room Admin (Room Owner & Global Admin) */}
                      {(isHost || isGlobalAdmin) && selectedSeatMember && (
                        <button
                          type="button"
                          disabled={seatModBusy}
                          onClick={async () => {
                            const isTargetAdmin =
                              selectedSeatMember.role === 'admin' ||
                              selectedSeatMember.role === 'co_host';
                            const nextRole: RoomRole = isTargetAdmin ? 'listener' : 'admin';
                            setSeatModBusy(true);
                            try {
                              await staffUpdateRoomMember(roomId, liveSelectedSeat.occupantUid, {
                                role: nextRole,
                              });
                              showToast(
                                isTargetAdmin
                                  ? `Removed Room Admin from ${liveSelectedSeat.occupantName}.`
                                  : `${liveSelectedSeat.occupantName} is now a Room Admin!`
                              );
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : 'Unable to update admin role.'
                              );
                            } finally {
                              setSeatModBusy(false);
                            }
                          }}
                          className={`w-full min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition ${
                            selectedSeatMember.role === 'admin' ||
                            selectedSeatMember.role === 'co_host'
                              ? 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                              : 'bg-gradient-to-r from-[#7C3AED]/80 to-[#A855F7]/80 border-purple-300/50 text-white shadow'
                          }`}
                        >
                          {selectedSeatMember.role === 'admin' ||
                          selectedSeatMember.role === 'co_host' ? (
                            <>
                              <ShieldOff className="w-4 h-4" />
                              Remove Room Admin
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-4 h-4" />
                              Make Room Admin
                            </>
                          )}
                        </button>
                      )}

                      {/* Mic Mute, Remove Mic, Lock/Unlock Seat, Chat Mute */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={seatModBusy}
                          onClick={async () => {
                            await staffUpdateSeat(roomId, liveSelectedSeat.seatIndex, {
                              isMutedByMod: !liveSelectedSeat.isMutedByMod,
                            });
                            showToast(
                              liveSelectedSeat.isMutedByMod
                                ? 'Speaker mic unmuted.'
                                : 'Speaker mic muted.'
                            );
                          }}
                          className="min-h-[38px] rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-200 flex items-center justify-center gap-1"
                        >
                          <MicOff className="w-3.5 h-3.5" />
                          {liveSelectedSeat.isMutedByMod ? 'Unmute Mic' : 'Mute Mic'}
                        </button>

                        <button
                          type="button"
                          disabled={seatModBusy}
                          onClick={async () => {
                            await staffUpdateSeat(roomId, liveSelectedSeat.seatIndex, {
                              occupantUid: '',
                              occupantName: '',
                              occupantAvatar: '',
                              occupantVipTier: 0,
                              isMuted: false,
                              isMutedByMod: false,
                            });
                            setSelectedSeat(null);
                            showToast('Removed speaker from mic seat.');
                          }}
                          className="min-h-[38px] rounded-xl bg-orange-500/15 border border-orange-400/35 text-xs font-bold text-orange-200 flex items-center justify-center gap-1"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          Leave Mic
                        </button>

                        <button
                          type="button"
                          disabled={seatModBusy}
                          onClick={async () => {
                            await staffUpdateSeat(roomId, liveSelectedSeat.seatIndex, {
                              isLocked: !liveSelectedSeat.isLocked,
                            });
                            showToast(
                              liveSelectedSeat.isLocked ? 'Seat unlocked.' : 'Seat locked.'
                            );
                          }}
                          className="min-h-[38px] rounded-xl bg-white/[0.08] border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1"
                        >
                          {liveSelectedSeat.isLocked ? (
                            <>
                              <Unlock className="w-3.5 h-3.5 text-emerald-300" /> Unlock Seat
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5 text-[#FDE047]" /> Lock Seat
                            </>
                          )}
                        </button>

                        {selectedSeatMember && (
                          <button
                            type="button"
                            disabled={seatModBusy}
                            onClick={async () => {
                              await staffUpdateRoomMember(roomId, liveSelectedSeat.occupantUid, {
                                isMutedInChat: !selectedSeatMember.isMutedInChat,
                              });
                              showToast(
                                selectedSeatMember.isMutedInChat
                                  ? 'Chat unmuted for user.'
                                  : 'User muted in room chat.'
                              );
                            }}
                            className="min-h-[38px] rounded-xl bg-white/[0.08] border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-sky-300" />
                            {selectedSeatMember.isMutedInChat ? 'Unmute Chat' : 'Mute Chat'}
                          </button>
                        )}
                      </div>

                      {/* Kick Out of Room with 24 Hours / 7 Days / Permanent Options */}
                      <div className="rounded-2xl bg-rose-950/45 border border-rose-400/35 p-2.5 space-y-2">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-200 flex items-center gap-1">
                          <Ban className="w-3.5 h-3.5" />
                          <span>Kick Out of Room</span>
                        </p>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            disabled={seatModBusy}
                            onClick={() =>
                              void handleKickTargetWithDuration(
                                liveSelectedSeat.occupantUid,
                                liveSelectedSeat.occupantName,
                                '24h',
                                liveSelectedSeat.seatIndex,
                                liveSelectedSeat.occupantAvatar,
                                liveSelectedSeat.occupantVipTier
                              )
                            }
                            className="min-h-[36px] rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-[11px] font-extrabold text-[#FEF08A]"
                          >
                            24 Hours
                          </button>
                          <button
                            type="button"
                            disabled={seatModBusy}
                            onClick={() =>
                              void handleKickTargetWithDuration(
                                liveSelectedSeat.occupantUid,
                                liveSelectedSeat.occupantName,
                                '7d',
                                liveSelectedSeat.seatIndex,
                                liveSelectedSeat.occupantAvatar,
                                liveSelectedSeat.occupantVipTier
                              )
                            }
                            className="min-h-[36px] rounded-xl bg-orange-500/25 hover:bg-orange-500/40 border border-orange-400/45 text-[11px] font-extrabold text-orange-100"
                          >
                            7 Days
                          </button>
                          <button
                            type="button"
                            disabled={seatModBusy}
                            onClick={() =>
                              void handleKickTargetWithDuration(
                                liveSelectedSeat.occupantUid,
                                liveSelectedSeat.occupantName,
                                'permanent',
                                liveSelectedSeat.seatIndex,
                                liveSelectedSeat.occupantAvatar,
                                liveSelectedSeat.occupantVipTier
                              )
                            }
                            className="min-h-[36px] rounded-xl bg-rose-600/35 hover:bg-rose-600/50 border border-rose-400/55 text-[11px] font-extrabold text-white"
                          >
                            Permanent
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
              </>
            </div>
          ) : (() => {
            const guestSeatsOnly = visibleSeats.filter((s) => s.seatIndex > 0);
            const allGuestLocked =
              guestSeatsOnly.length > 0 && guestSeatsOnly.every((s) => s.isLocked);
            return (
              /* Video-Exact Clean White Bottom Action Sheet for Empty Mic Seat (1:26–1:39) */
              <div
                className="w-full max-w-md rounded-t-[24px] bg-white text-[#18181B] overflow-hidden shadow-[0_-12px_40px_rgba(0,0,0,0.35)] pb-safe"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="divide-y divide-[#F1F1F4]">
                  {/* 1. On mic */}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        void engineRef.current?.enableMicrophone(false);
                        await claimRoomSeat(
                          roomId,
                          liveSelectedSeat.seatIndex,
                          profile,
                          mySeat ? mySeat.seatIndex : null
                        );
                        setSelectedSeat(null);
                        showToast(
                          liveSelectedSeat.seatIndex === 0
                            ? 'You are now on the Owner mic!'
                            : `You are now on Mic No.${liveSelectedSeat.seatIndex}!`
                        );
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Unable to take mic.');
                      }
                    }}
                    className="w-full min-h-[54px] text-[15px] font-semibold text-[#18181B] active:bg-zinc-100 transition"
                  >
                    On mic
                  </button>

                  {/* 2. Invite -> Opens Crisp White User List Sheet */}
                  <button
                    type="button"
                    onClick={() => {
                      const targetIndex = liveSelectedSeat.seatIndex;
                      setSelectedSeat(null);
                      setInviteSearchQuery('');
                      setInvitePickerSeatIndex(targetIndex);
                    }}
                    className="w-full min-h-[54px] text-[15px] font-semibold text-[#18181B] active:bg-zinc-100 transition"
                  >
                    Invite
                  </button>

                  {/* 3. Lock / Unlock */}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await staffUpdateSeat(roomId, liveSelectedSeat.seatIndex, {
                          isLocked: !liveSelectedSeat.isLocked,
                          invitedUid: '',
                        });
                        setSelectedSeat(null);
                        showToast(
                          liveSelectedSeat.isLocked
                            ? `Unlocked Mic No.${liveSelectedSeat.seatIndex}.`
                            : `Locked Mic No.${liveSelectedSeat.seatIndex}.`
                        );
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Unable to update lock.');
                      }
                    }}
                    className="w-full min-h-[54px] text-[15px] font-semibold text-[#18181B] active:bg-zinc-100 transition"
                  >
                    {liveSelectedSeat.isLocked ? 'Unlock' : 'Lock'}
                  </button>

                  {/* 4. Lock All / Unlock All */}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const mode = allGuestLocked ? 'unlock_all' : 'lock_all';
                        const n = await staffBulkUpdateSeats(roomId, visibleSeats, mode);
                        setSelectedSeat(null);
                        showToast(
                          mode === 'lock_all'
                            ? n > 0
                              ? `Locked all ${n} guest mics.`
                              : 'All guest mics already locked.'
                            : n > 0
                              ? `Unlocked all ${n} mics.`
                              : 'All mics already open.'
                        );
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Unable to update seats.');
                      }
                    }}
                    className="w-full min-h-[54px] text-[15px] font-semibold text-[#18181B] active:bg-zinc-100 transition"
                  >
                    {allGuestLocked ? 'Unlock All' : 'Lock All'}
                  </button>

                  {/* 5. Mute / Unmute */}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await staffUpdateSeat(roomId, liveSelectedSeat.seatIndex, {
                          isMutedByMod: !liveSelectedSeat.isMutedByMod,
                        });
                        setSelectedSeat(null);
                        showToast(
                          liveSelectedSeat.isMutedByMod
                            ? `Unmuted Mic No.${liveSelectedSeat.seatIndex}.`
                            : `Muted Mic No.${liveSelectedSeat.seatIndex}.`
                        );
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Unable to mute seat.');
                      }
                    }}
                    className="w-full min-h-[54px] text-[15px] font-semibold text-[#18181B] active:bg-zinc-100 transition"
                  >
                    {liveSelectedSeat.isMutedByMod ? 'Unmute' : 'Mute'}
                  </button>
                </div>

                {/* Grey Divider + Cancel */}
                <div className="h-2 bg-[#F3F4F6]" />
                <button
                  type="button"
                  onClick={() => setSelectedSeat(null)}
                  className="w-full min-h-[54px] text-[15px] font-semibold text-[#71717A] active:bg-zinc-100 transition"
                >
                  Cancel
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {/* ==================== VIDEO-EXACT WHITE "USER LIST" INVITE SHEET (1:30–1:31) ==================== */}
      {invitePickerSeatIndex !== null && (() => {
        const profileByUid = new Map<string, PublicProfile>();
        for (const p of roomOnlineProfiles) profileByUid.set(p.uid, p);
        const queryClean = inviteSearchQuery.trim().toLowerCase();
        const filteredInviteUsers = unseatedListeners.filter((u) => {
          if (!queryClean) return true;
          const pub = profileByUid.get(u.uid);
          const idStr = pub?.yariId ? formatDisplayId(pub.yariId).toLowerCase() : '';
          return (
            u.displayName.toLowerCase().includes(queryClean) ||
            idStr.includes(queryClean) ||
            (pub?.yariId || '').toLowerCase().includes(queryClean)
          );
        });

        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center"
            onClick={() => setInvitePickerSeatIndex(null)}
          >
            <div
              className="w-full max-w-md h-[68vh] max-h-[560px] rounded-t-[26px] bg-white text-[#18181B] flex flex-col overflow-hidden shadow-[0_-14px_45px_rgba(0,0,0,0.35)] pb-safe"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="relative px-4 pt-4 pb-3 flex items-center justify-center border-b border-[#F1F1F4] shrink-0">
                <h3 className="text-[16px] font-bold text-[#18181B]">User List</h3>
                <button
                  type="button"
                  onClick={() => setInvitePickerSeatIndex(null)}
                  aria-label="Close user list"
                  className="absolute right-3 w-8 h-8 rounded-full flex items-center justify-center text-[#71717A] hover:bg-zinc-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Search ID Pill */}
              <div className="px-4 py-3 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={inviteSearchQuery}
                    onChange={(e) => setInviteSearchQuery(e.target.value)}
                    placeholder="Search ID"
                    className="w-full min-h-[40px] pl-10 pr-4 rounded-full bg-[#F4F4F6] text-[13px] text-[#18181B] placeholder-[#A1A1AA] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>
              </div>

              {/* Online Unseated Listeners List */}
              <div className="flex-1 overflow-y-auto px-4 pb-5 divide-y divide-[#F4F4F6]">
                {filteredInviteUsers.length === 0 ? (
                  <div className="py-12 text-center space-y-1.5">
                    <Users className="w-8 h-8 text-zinc-300 mx-auto" />
                    <p className="text-sm font-semibold text-[#52525B]">
                      {unseatedListeners.length === 0
                        ? 'No unseated listeners in the room'
                        : 'No matching user found'}
                    </p>
                    <p className="text-xs text-[#A1A1AA]">
                      Users listening in the room will appear here to invite.
                    </p>
                  </div>
                ) : (
                  filteredInviteUsers.map((u) => {
                    const pub = profileByUid.get(u.uid);
                    const userLevel = pub?.level ?? Math.max(1, (u.vipTier || 0) * 5 + 1);
                    const displayYariId = pub?.yariId ? formatDisplayId(pub.yariId) : null;
                    return (
                      <div
                        key={u.uid}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar
                            uid={u.uid}
                            name={u.displayName}
                            avatarUrl={u.avatarUrl}
                            vipTier={u.vipTier}
                            avatarFrame={pub?.avatarFrame}
                            avatarCrop={pub?.avatarCrop}
                            frameCustom={pub?.frameCustom}
                            medalCustom={pub?.medalCustom}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="text-[14px] font-bold text-[#18181B] truncate">
                              {u.displayName}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <span className="inline-flex items-center px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FACC15] text-[10px] font-black text-white shadow-xs">
                                Lv.{userLevel}
                              </span>
                              {displayYariId && (
                                <span className="text-[11px] font-mono text-[#71717A] truncate">
                                  ID {displayYariId}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await inviteUserToSeat(
                                room,
                                invitePickerSeatIndex,
                                profile,
                                u.uid
                              );
                              setInvitePickerSeatIndex(null);
                              showToast(
                                `Invited ${u.displayName} to ${
                                  invitePickerSeatIndex === 0
                                    ? 'Owner Seat'
                                    : `Mic No.${invitePickerSeatIndex}`
                                }!`
                              );
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : 'Unable to send invite.'
                              );
                            }
                          }}
                          className="min-h-[34px] px-5 rounded-full bg-[#FFE135] hover:bg-[#FACC15] active:scale-95 text-[#18181B] text-[13px] font-bold shadow-xs shrink-0 transition"
                        >
                          Invite
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== UNIFIED SINGLE-BAG EMOJI DRAWER ==================== */}
      {showEmojiDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-end justify-center"
          onClick={() => setShowEmojiDrawer(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-[26px] bg-[#140B24]/98 border-t border-[#F6C85F]/45 shadow-[0_-16px_48px_rgba(0,0,0,0.75)] flex flex-col max-h-[62vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#241242]/90 via-[#190D30]/95 to-[#241242]/90">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#F59E0B] to-[#FDE047] flex items-center justify-center text-[#1A0D02] shadow-md shrink-0">
                  <Smile className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-white tracking-tight truncate">
                    Emoji Bag
                  </h3>
                  <p className="text-[11px] text-[#D6CCF0]/80 truncate">
                    All emojis in one bag · Tap to pop big on your seat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEmojiDrawer(false)}
                aria-label="Close emoji bag"
                className="min-h-[36px] min-w-[36px] rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Single Unified Scrollable Emoji Grid (Zero Split Tabs) */}
            <div className="flex-1 overflow-y-auto p-3.5 pb-6 grid grid-cols-4 sm:grid-cols-5 gap-2.5">
              {UNIFIED_ROOM_EMOJIS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleSendEmojiReaction(item)}
                  className="group relative flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-2xl bg-white/[0.04] hover:bg-[#F6C85F]/15 border border-white/[0.08] hover:border-[#F6C85F]/55 active:scale-90 transition"
                >
                  {item.badge && (
                    <span className="absolute top-1 right-1 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FEF08A] text-[#1A0D02] text-[8px] font-black leading-none shadow">
                      {item.badge}
                    </span>
                  )}
                  <span className="text-[32px] leading-none group-hover:scale-110 transition-transform drop-shadow-sm">
                    {item.emoji}
                  </span>
                  <span className="text-[10px] font-semibold text-[#D6CCF0] group-hover:text-[#FEF08A] truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 8-CATEGORY GIFT DRAWER (00:19–00:29) ==================== */}
      {showGiftSheet && (() => {
        const occupiedSeats = visibleSeats.filter((s) => Boolean(s.occupantUid));
        const occupiedUids = Array.from(new Set(occupiedSeats.map((s) => s.occupantUid)));
        const allOccupiedSelected =
          occupiedUids.length > 0 &&
          occupiedUids.every((uid) => selectedRecipientUids.includes(uid));
        const hostOnAnySeat = occupiedSeats.some((s) => s.occupantUid === room.hostId);
        const activeTargets = resolveRecipientTargets();
        const recipientSummary =
          activeTargets.length > 1
            ? `${activeTargets.length} Seats Selected`
            : activeTargets[0]?.name || room.hostName;

        const handleToggleAllMic = () => {
          if (occupiedUids.length === 0) {
            showToast('No one is sitting on a mic seat right now.');
            return;
          }
          if (allOccupiedSelected) {
            const first = occupiedSeats[0];
            setSelectedRecipientUids([first.occupantUid]);
            setGiftRecipientUid(first.occupantUid);
            setGiftRecipientName(first.occupantName);
          } else {
            setSelectedRecipientUids(occupiedUids);
            setGiftRecipientUid(occupiedSeats[0].occupantUid);
            setGiftRecipientName(occupiedSeats[0].occupantName);
          }
        };

        const handleSelectSeatInDrawer = (seat: RoomSeat) => {
          if (!seat.occupantUid) {
            const label = seat.seatIndex === 0 ? 'Owner seat' : `Seat No.${seat.seatIndex}`;
            showToast(`${label} is currently empty.`);
            return;
          }
          setGiftRecipientUid(seat.occupantUid);
          setGiftRecipientName(seat.occupantName);
          setSelectedRecipientUids((prev) => {
            if (prev.length > 1) {
              // If multi-select is active, toggle this speaker cleanly
              if (prev.includes(seat.occupantUid)) {
                const next = prev.filter((id) => id !== seat.occupantUid);
                return next.length > 0 ? next : [seat.occupantUid];
              }
              return [...prev, seat.occupantUid];
            }
            return [seat.occupantUid];
          });
        };

        const isCustomTab = giftCategory === 'Customized';
        const topCustomSlot = categoryGifts[0];
        return (
        <div
          className="fixed inset-0 z-50 bg-black/10 flex items-end justify-center"
          onClick={() => setShowGiftSheet(false)}
        >
          <div
            className="w-full max-w-lg flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`w-full rounded-t-[22px] pb-safe max-h-[45vh] flex flex-col shadow-[0_-16px_50px_rgba(0,0,0,0.85)] ${
                isCustomTab
                  ? 'bg-[#121216]/98 border-t border-[#FDE047]/40'
                  : 'bg-gradient-to-b from-[#1C1234]/98 via-[#120A22]/98 to-[#090510] border-t border-[#F6C85F]/45'
              }`}
            >
            {/* Compact Header + Seat Selector Strip (All Seats Above Stay 100% Visible!) */}
            <div className="px-3 pt-2 pb-1.5 border-b border-white/[0.07] space-y-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10px] font-bold text-[#9C92B3] shrink-0">To:</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F59E0B]/20 border border-[#FDE047]/45 text-[11px] font-extrabold text-[#FEF08A] truncate max-w-[145px]">
                    {recipientSummary}
                  </span>
                  {occupiedUids.length > 1 && (
                    <button
                      type="button"
                      onClick={handleToggleAllMic}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border transition shrink-0 ${
                        allOccupiedSelected
                          ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02] border-white shadow'
                          : 'bg-white/10 text-white border-white/20 hover:border-[#FDE047]/60'
                      }`}
                    >
                      {allOccupiedSelected ? `All (${occupiedUids.length}) ✓` : `All Mic (${occupiedUids.length})`}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isCustomTab && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isGlobalAdmin && onOpenAdminGifts) {
                          setShowGiftSheet(false);
                          onOpenAdminGifts();
                        } else {
                          setShowCustomGiftRules(true);
                        }
                      }}
                      className="h-7 px-2 rounded-full bg-[#F59E0B]/20 border border-[#FDE047]/45 text-[#FDE047] text-[10px] font-extrabold flex items-center gap-1"
                    >
                      <Crown className="w-3 h-3" />
                      <span>{topCustomSlot ? 'Custom Star' : 'Info'}</span>
                    </button>
                  )}
                  {isGlobalAdmin && onOpenAdminGifts && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowGiftSheet(false);
                        onOpenAdminGifts();
                      }}
                      className="h-7 px-2 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-[10px] font-extrabold flex items-center gap-1 shadow"
                      title="Open Gift Upload Admin Panel"
                    >
                      <Gift className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowGiftSheet(false)}
                    className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-[#BEB5D4] shrink-0"
                    aria-label="Close gift drawer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Compact Every-Seat Strip */}
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
                {visibleSeats.map((s) => {
                  const isOccupied = Boolean(s.occupantUid);
                  const isSelected =
                    isOccupied && selectedRecipientUids.includes(s.occupantUid);
                  const seatBadge = s.seatIndex === 0 ? 'Host' : `${s.seatIndex}`;
                  return (
                    <button
                      key={s.seatIndex}
                      type="button"
                      onClick={() => handleSelectSeatInDrawer(s)}
                      className={`shrink-0 flex flex-col items-center w-[42px] transition ${
                        isOccupied ? 'opacity-100' : 'opacity-45'
                      }`}
                    >
                      <div
                        className={`relative w-8 h-8 rounded-full p-[1.5px] transition ${
                          isSelected
                            ? 'bg-gradient-to-tr from-[#F59E0B] via-[#FEF08A] to-[#EC4899] shadow-[0_0_12px_rgba(250,204,21,0.75)] scale-105'
                            : isOccupied
                              ? 'bg-white/25 hover:bg-[#FDE047]/60'
                              : 'bg-white/10 border border-dashed border-white/20'
                        }`}
                      >
                        <div className="w-full h-full rounded-full bg-[#150C26] flex items-center justify-center overflow-hidden">
                          {isOccupied ? (
                            <UserAvatar
                              uid={s.occupantUid}
                              name={s.occupantName}
                              avatarUrl={s.occupantAvatar}
                              vipTier={s.occupantVipTier}
                              size="xs"
                            />
                          ) : (
                            <Mic className="w-3 h-3 text-[#9C92B3]" />
                          )}
                        </div>

                        <span
                          className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 py-0 rounded-full font-mono text-[7px] font-black leading-tight whitespace-nowrap shadow ${
                            isSelected
                              ? 'bg-[#FDE047] text-[#1A0D02]'
                              : s.seatIndex === 0
                                ? 'bg-amber-600 text-white'
                                : 'bg-[#261842] text-[#E9D5FF] border border-white/20'
                          }`}
                        >
                          {seatBadge}
                        </span>

                        {isSelected && (
                          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 border border-[#140B24] flex items-center justify-center">
                            <Check className="w-2 h-2 text-[#052E16] stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}

                {!hostOnAnySeat && (
                  <button
                    type="button"
                    onClick={() => {
                      setGiftRecipientUid(room.hostId);
                      setGiftRecipientName(room.hostName);
                      setSelectedRecipientUids([room.hostId]);
                    }}
                    className="shrink-0 flex flex-col items-center w-[42px]"
                  >
                    <div
                      className={`relative w-8 h-8 rounded-full p-[1.5px] ${
                        selectedRecipientUids.includes(room.hostId)
                          ? 'bg-gradient-to-tr from-[#F59E0B] via-[#FEF08A] to-[#EC4899] shadow-[0_0_12px_rgba(250,204,21,0.75)]'
                          : 'bg-white/20'
                      }`}
                    >
                      <div className="w-full h-full rounded-full bg-[#150C26] flex items-center justify-center overflow-hidden">
                        <UserAvatar
                          name={room.hostName}
                          avatarUrl={room.hostAvatar}
                          size="xs"
                        />
                      </div>
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded-full bg-amber-600 text-white font-mono text-[7px] font-black leading-tight shadow">
                        Host
                      </span>
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* 8 Category Tabs — Compact Sleek Tab Bar */}
            <div className="px-3 pt-1.5 pb-0 border-b border-white/[0.08] flex items-center gap-3.5 overflow-x-auto no-scrollbar shrink-0">
              {ROOM_GIFT_CATEGORIES.map((cat) => {
                const active = giftCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGiftCategory(cat)}
                    className={`relative pb-1.5 text-[12px] font-extrabold whitespace-nowrap transition shrink-0 ${
                      active ? 'text-[#FDE047]' : 'text-white/60 hover:text-white/90'
                    }`}
                  >
                    <span>{cat}</span>
                    {active && (
                      <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-[2.5px] rounded-full bg-[#FDE047] shadow-[0_0_8px_rgba(253,224,71,0.8)]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Compact Super Win Strip on Lucky Tab */}
            {giftCategory === 'Lucky' && (
              <div className="mx-3 mt-1.5 px-2.5 py-1 rounded-xl bg-gradient-to-r from-rose-600/80 via-amber-500/80 to-yellow-400/80 border border-[#FEF08A] flex items-center justify-between text-[#1A0D02] shrink-0">
                <span className="text-[10px] font-black flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  SUPER WIN LUCKY GIFTS
                </span>
                <span className="px-1.5 py-0.2 rounded-full bg-[#1A0D02] text-[#FDE047] font-mono text-[10px] font-black">
                  UP TO ×2000
                </span>
              </div>
            )}

            {giftError && (
              <div className="mx-3 mt-1.5 px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-[11px] text-rose-100 shrink-0">
                {giftError}
              </div>
            )}

            {/* Compact Scrollable Gift Grid (< 45vh Total Drawer Height) */}
            <div className="p-2 overflow-y-auto flex-1 min-h-0">
              {giftCategory === 'Baggage' ? (
                <div className="py-5 text-center space-y-1.5">
                  <span className="text-3xl block">🎒</span>
                  <p className="text-xs font-bold text-white">Your Gift Baggage is Empty</p>
                  <p className="text-[11px] text-[#9C92B3] max-w-xs mx-auto">
                    Win special gifts from Greedy Wheel, Lucky 777, or VIP events to store them here!
                  </p>
                </div>
              ) : gifts.length === 0 && isGlobalAdmin ? (
                <div className="py-5 text-center space-y-2.5">
                  <p className="text-xs text-[#BEB5D4]">
                    Initialize the gift catalog once to enable instant gifting for all users.
                  </p>
                  <button
                    type="button"
                    disabled={initializingGifts}
                    onClick={async () => {
                      setInitializingGifts(true);
                      try {
                        await adminInitializeDefaultGifts();
                        showToast('Gift catalog initialized!');
                      } finally {
                        setInitializingGifts(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#FDE047] text-[#1A0D02] text-xs font-black"
                  >
                    {initializingGifts ? 'Initializing...' : 'Initialize Gift Catalog'}
                  </button>
                </div>
              ) : isCustomTab ? (
                /* COMPACT 4-COL CUSTOMIZED GIFT GRID */
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (isGlobalAdmin && onOpenAdminGifts) {
                        setShowGiftSheet(false);
                        onOpenAdminGifts();
                      } else {
                        setShowCustomGiftRules(true);
                      }
                    }}
                    className="rounded-xl p-1.5 bg-gradient-to-b from-[#1B1726] to-[#110E19] border border-white/[0.1] hover:border-[#FDE047]/45 flex flex-col items-center justify-center text-center transition"
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#1D1E28] border border-[#FDE047]/30 flex flex-col items-center justify-center gap-0.5 mb-1 shadow-inner">
                      <ImagePlus className="w-5 h-5 text-[#FACC15] stroke-[2]" />
                    </div>
                    <span className="text-[10px] font-bold text-white/95 leading-tight truncate w-full">
                      {isGlobalAdmin ? 'Edit 20' : 'Rules'}
                    </span>
                    <span className="text-[9px] font-bold text-[#FDE047]/85">10s+ Show</span>
                  </button>

                  {categoryGifts.map((gift, idx) => {
                    const selected = selectedGiftObj?.id === gift.id;
                    const rankSlot = gift.slotIndex ?? idx + 1;
                    const isTopThree = rankSlot <= 3;
                    return (
                      <button
                        key={gift.id}
                        type="button"
                        onClick={() => setSelectedGiftId(gift.id)}
                        className={`relative rounded-xl px-1 pt-1.5 pb-1.5 flex flex-col items-center text-center overflow-hidden transition ${
                          selected
                            ? 'bg-gradient-to-b from-[#2A1D0D] via-[#1A1320] to-[#110C18] border-[1.5px] border-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.34)] scale-[1.02]'
                            : isTopThree
                              ? 'bg-gradient-to-b from-[#1B1428] via-[#130E1D] to-[#0E0A16] border border-[#FDE047]/45 hover:border-[#FDE047]/80'
                              : 'bg-gradient-to-b from-[#171323] to-[#100C18] border border-white/[0.1] hover:border-[#FDE047]/45'
                        }`}
                      >
                        <div className="relative z-10 mb-1">
                          <CustomizedGiftFrame
                            rankSlot={rankSlot}
                            tag={gift.tag}
                            imageUrl={gift.imageUrl}
                            emblem={gift.emblem}
                            name={gift.name}
                            accentFrom={gift.accentFrom}
                            accentTo={gift.accentTo}
                            durationSec={Math.max(10, gift.durationSec ?? 10)}
                            hasVideo={Boolean(gift.videoUrl)}
                            size="sm"
                          />
                        </div>
                        <span className="relative z-10 text-[10px] font-extrabold text-white truncate w-full leading-tight px-0.5">
                          {gift.name}
                        </span>
                        <span className="relative z-10 mt-0.5 font-mono tabular-nums text-[9px] font-extrabold text-[#FDE047] flex items-center justify-center gap-0.5 leading-none">
                          <Coins className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{formatCompactCoins(gift.costCoins)}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-1.5">
                  {categoryGifts.map((gift) => {
                    const selected = selectedGiftObj?.id === gift.id;
                    return (
                      <button
                        key={gift.id}
                        type="button"
                        onClick={() => setSelectedGiftId(gift.id)}
                        className={`relative rounded-xl p-1.5 flex flex-col items-center text-center border transition ${
                          selected
                            ? 'bg-gradient-to-b from-[#3B1D66] to-[#1D0F38] border-[#FDE047] shadow-[0_0_16px_rgba(250,204,21,0.35)] scale-[1.03]'
                            : 'bg-white/[0.04] border-white/[0.08] hover:border-white/25'
                        }`}
                      >
                        {gift.tag && (
                          <span className="absolute -top-1 right-0.5 z-10 px-1 py-0 rounded bg-gradient-to-r from-rose-500 to-amber-400 text-white text-[7px] font-black shadow">
                            {gift.tag}
                          </span>
                        )}
                        {Boolean(gift.videoUrl) && (
                          <span className="absolute -top-1 left-0.5 z-10 px-1 py-0 rounded bg-black/80 border border-[#FDE047]/60 text-[#FDE047] font-mono text-[7px] font-black shadow">
                            {Math.max(10, gift.durationSec ?? 10)}s▶
                          </span>
                        )}

                        {gift.imageUrl ? (
                          <div className="w-11 h-11 rounded-xl overflow-hidden mb-1 border border-[#FDE047]/45 bg-[#120D1B] shadow">
                            <img
                              src={gift.imageUrl}
                              alt={gift.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                        ) : (
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center mb-1 overflow-hidden p-1"
                            style={{
                              background: `radial-gradient(circle, ${gift.accentFrom}44 0%, ${gift.accentTo}22 70%, transparent 100%)`,
                            }}
                          >
                            <span className="text-2xl leading-none select-none">{gift.emblem}</span>
                          </div>
                        )}
                        <span className="text-[10px] font-bold text-white truncate w-full leading-tight">
                          {gift.name}
                        </span>
                        <span className="mt-0.5 font-mono tabular-nums text-[9px] font-bold text-[#FDE047] flex items-center gap-0.5">
                          <Coins className="w-2.5 h-2.5" />
                          {formatCompactCoins(gift.costCoins)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Compact Bottom Balance, Recharge, Quantity & Send Bar */}
            <div className="px-3 py-2 border-t border-white/[0.08] bg-[#0B0B0F]/95 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowGiftSheet(false);
                  if (onMinimize) onMinimize();
                  onOpenWallet();
                }}
                className="flex items-center gap-1 text-xs font-mono font-extrabold text-white hover:opacity-90 min-w-0"
              >
                <span className="w-4 h-4 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#1A0D02] text-[9px] font-black inline-flex items-center justify-center shadow shrink-0">
                  ★
                </span>
                <span className="truncate">{formatCompactCoins(userPrivate.coinBalance)}</span>
                <span className="text-[11px] text-[#FDE047] flex items-center font-sans font-bold shrink-0">
                  Recharge <ChevronRight className="w-3 h-3" />
                </span>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Quantity Pills */}
                <div className="flex items-center rounded-full bg-[#1C1D24] border border-[#FDE047]/45 p-0.5">
                  {GIFT_QUANTITIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setGiftQuantity(q)}
                      className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-black transition ${
                        giftQuantity === q
                          ? 'bg-[#FDE047] text-[#140B02]'
                          : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {q === 1 ? '1' : `×${q}`}
                    </button>
                  ))}
                </div>

                {/* Send CTA */}
                <button
                  type="button"
                  disabled={!selectedGiftObj || sendingGiftId !== null || giftCategory === 'Baggage'}
                  onClick={() => {
                    if (!selectedGiftObj) return;
                    void handleSendToSelectedRecipients(selectedGiftObj);
                  }}
                  className="min-h-[34px] px-4 rounded-full bg-[#FDE047] hover:bg-[#FEF08A] text-[#140B02] font-black text-xs shadow-[0_4px_14px_rgba(253,224,71,0.35)] active:scale-95 transition disabled:opacity-50"
                >
                  {sendingGiftId
                    ? 'Sending...'
                    : activeTargets.length > 1
                      ? `Send (${activeTargets.length})`
                      : 'Send'}
                </button>
              </div>
            </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ==================== DAILY · WEEKLY · MONTHLY ROOM COINS MODAL ==================== */}
      {showRoomCoinModal && (() => {
        const activePeriodData = roomCoinMetrics[roomCoinPeriod];
        const rows =
          roomCoinRoleTab === 'senders'
            ? activePeriodData.topSenders
            : activePeriodData.topReceivers;
        return (
          <div
            className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setShowRoomCoinModal(false)}
          >
            <div
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#1E1338] via-[#130C24] to-[#0B0714] border border-[#F6C85F]/40 p-5 space-y-4 shadow-[0_20px_70px_rgba(0,0,0,0.85)] max-h-[82vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#FDE047] text-[#1A0D02] flex items-center justify-center shadow shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-white truncate">
                      {room.title} — Room Coins
                    </h3>
                    <p className="text-[11px] text-[#BEB5D4] flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#FDE047]" />
                      <span>Daily · Weekly · Monthly Gifting Stats</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoomCoinModal(false)}
                  className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0"
                  aria-label="Close Room Coins"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Daily / Weekly / Monthly Summary Cards */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'daily', label: 'Daily', sub: 'Today', data: roomCoinMetrics.daily },
                    { key: 'weekly', label: 'Weekly', sub: 'This Week', data: roomCoinMetrics.weekly },
                    { key: 'monthly', label: 'Monthly', sub: 'This Month', data: roomCoinMetrics.monthly },
                  ] as const
                ).map((item) => {
                  const active = roomCoinPeriod === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setRoomCoinPeriod(item.key)}
                      className={`p-2.5 rounded-2xl border text-left transition ${
                        active
                          ? 'bg-gradient-to-b from-[#3A220A] to-[#231407] border-[#FDE047] shadow-[0_0_18px_rgba(250,204,21,0.25)]'
                          : 'bg-white/[0.04] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <p className={`text-[11px] font-black ${active ? 'text-[#FDE047]' : 'text-white/80'}`}>
                        {item.label}
                      </p>
                      <p className="font-mono tabular-nums text-sm font-extrabold text-white mt-0.5 truncate">
                        {formatCompactCoins(item.data.totalCoins)}
                      </p>
                      <p className="text-[9px] text-[#9C92B3]">{item.sub}</p>
                    </button>
                  );
                })}
              </div>

              {/* Top Gifters / Top Receivers Switch */}
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/40 border border-white/10">
                <button
                  type="button"
                  onClick={() => setRoomCoinRoleTab('senders')}
                  className={`min-h-[34px] rounded-xl text-xs font-extrabold transition ${
                    roomCoinRoleTab === 'senders'
                      ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02]'
                      : 'text-[#BEB5D4] hover:text-white'
                  }`}
                >
                  Top Gifters
                </button>
                <button
                  type="button"
                  onClick={() => setRoomCoinRoleTab('receivers')}
                  className={`min-h-[34px] rounded-xl text-xs font-extrabold transition ${
                    roomCoinRoleTab === 'receivers'
                      ? 'bg-gradient-to-r from-[#EC4899] to-[#A855F7] text-white'
                      : 'text-[#BEB5D4] hover:text-white'
                  }`}
                >
                  Top Receivers
                </button>
              </div>

              {/* Ranked List */}
              <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
                {rows.length === 0 ? (
                  <div className="py-8 text-center space-y-1.5">
                    <Coins className="w-8 h-8 text-[#FDE047]/60 mx-auto" />
                    <p className="text-xs font-bold text-white">
                      No gifts in this {roomCoinPeriod} window yet
                    </p>
                    <p className="text-[11px] text-[#9C92B3]">
                      Send any gift in the room to top the {roomCoinPeriod} room coin ranking!
                    </p>
                  </div>
                ) : (
                  rows.map((entry, idx) => {
                    const rank = idx + 1;
                    return (
                      <div
                        key={entry.id}
                        className="px-3 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full font-mono text-[11px] font-black flex items-center justify-center shrink-0 ${
                              rank === 1
                                ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#1A0D02]'
                                : rank === 2
                                  ? 'bg-gradient-to-b from-slate-200 to-slate-400 text-slate-900'
                                  : rank === 3
                                    ? 'bg-gradient-to-b from-amber-600 to-amber-800 text-white'
                                    : 'bg-white/10 text-[#BEB5D4]'
                            }`}
                          >
                            {rank}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-extrabold truncate ${
                                'vipTier' in entry && typeof entry.vipTier === 'number'
                                  ? getSvipNameClass(entry.vipTier, 'text-white')
                                  : 'text-white'
                              }`}
                            >
                              {entry.name}
                            </p>
                            <p className="text-[10px] text-[#9C92B3]">
                              {entry.count} {entry.count === 1 ? 'gift' : 'gifts'}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-xs font-extrabold text-[#FDE047] flex items-center gap-1 shrink-0">
                          <Coins className="w-3.5 h-3.5" />
                          <span>{formatCompactCoins(entry.coins)}</span>
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== CUSTOMIZED GIFT RULES & INFO MODAL ==================== */}
      {showCustomGiftRules && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCustomGiftRules(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#15121F] border border-[#FDE047]/45 p-5 space-y-4 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#FDE047]" />
                <h3 className="text-base font-black text-[#FDE047]">Customized Gift Star Rules</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomGiftRules(false)}
                className="w-8 h-8 rounded-full bg-white/10 text-white/80 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-[#D8D2E8] leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-[#FDE047] font-black">1.</span>
                <span>
                  All 20 Customized Gift Slots play an exclusive <strong className="text-white">10+ second full-screen video show</strong> visible to everyone in the voice room!
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#FDE047] font-black">2.</span>
                <span>
                  <strong className="text-white">TOP 1, TOP 2 &amp; TOP 3</strong> slots carry Royal Winged Golden Frames and priority showcase honors.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#FDE047] font-black">3.</span>
                <span>
                  Want your own custom photo &amp; 10s+ video gift listed here? Contact DOSTI Admin to customize any of the 20 slots!
                </span>
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowCustomGiftRules(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#FDE047] text-[#140B02] font-black text-xs"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* ==================== 5-LEVEL GIFT-ONLY ROOM ROCKET MODAL ==================== */}
      <RoomRocketModal
        open={showRocketModal}
        onClose={() => setShowRocketModal(false)}
        roomId={room.id}
        profile={profile}
        userPrivate={userPrivate}
        rocket={roomRocket}
        rocketSettings={rocketSettings}
        isAdmin={isGlobalAdmin}
        onOpenWallet={() => {
          setShowRocketModal(false);
          if (onMinimize) onMinimize();
          onOpenWallet();
        }}
        onOpenGiftDrawer={() => {
          setShowRocketModal(false);
          setShowGiftSheet(true);
        }}
        onOpenRocketAdmin={
          onOpenRocketAdmin
            ? () => {
                setShowRocketModal(false);
                onOpenRocketAdmin();
              }
            : undefined
        }
        onToast={showToast}
      />

      {/* ==================== PLAYABLE IN-ROOM MINI-GAMES HUB ==================== */}
      <RoomGamesModal
        isOpen={showGamesModal}
        initialView={gamesInitialView}
        uid={profile.uid}
        displayName={profile.displayName}
        realCoins={userPrivate.coinBalance}
        isPkActive={pkBattle.active}
        roomPlayers={liveMembers.map((m) => ({
          uid: m.uid,
          displayName: m.displayName,
          avatarUrl: m.avatarUrl,
        }))}
        onClose={() => setShowGamesModal(false)}
        onOpenWallet={() => {
          setShowGamesModal(false);
          if (onMinimize) onMinimize();
          onOpenWallet();
        }}
        onOpenRocket={() => {
          setShowGamesModal(false);
          setShowRocketModal(true);
        }}
        onCleanChat={() => void handleCleanChat()}
        onOpenMediaPlayer={(mode) => {
          setMediaModalMode(mode);
          setShowMediaModal(true);
        }}
        onSendLuckyBag={(chipsAmt, count) => void handleSendLuckyBag(chipsAmt, count)}
        onTogglePkBattle={handleTogglePkBattle}
        onAnnounceGameWin={(gameName, winAmt) => {
          void sendRoomChatMessage(
            roomId,
            profile,
            `🏆 Hit a HUGE WIN in ${gameName}: +${formatCompactCoins(winAmt)} Coins!`
          ).catch(() => {});
        }}
      />

      {/* ==================== IN-ROOM VIDEO / MUSIC PLAYER MODAL & FLOATING BAR ==================== */}
      <audio
        ref={roomAudioElRef}
        preload="auto"
        loop={mediaLooping}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          el.muted = mediaMuted;
          el.volume = mediaVolume;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setMediaDurationSec(el.duration);
          }
        }}
        onCanPlay={(e) => {
          const el = e.currentTarget;
          el.muted = mediaMuted;
          el.volume = mediaVolume;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setMediaDurationSec(el.duration);
          }
          if (currentMediaTrack?.kind === 'audio' && mediaPlaying && el.paused) {
            void el.play().catch((err) => {
              if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
                return;
              }
            });
          }
        }}
        onTimeUpdate={(e) => {
          if (currentMediaTrack?.kind !== 'audio') return;
          const el = e.currentTarget;
          setMediaTimeSec(el.currentTime);
          setMediaDurationSec(el.duration || 0);
        }}
        onEnded={() => {
          if (currentMediaTrack?.kind === 'audio' && !mediaLooping) {
            handleCycleMediaTrack(1);
          }
        }}
        onError={() => {
          if (currentMediaTrack?.kind !== 'audio') return;
          setMediaPlaying(false);
          setMediaNotice('Cannot play this audio format. Try MP3, M4A, AAC, or MP4.');
          showToast('Cannot play this audio format. Try MP3, M4A, or AAC.');
        }}
        className="w-px h-px opacity-0 pointer-events-none fixed bottom-0 left-0"
      />

      <RoomMediaModal
        isOpen={showMediaModal}
        initialMode={mediaModalMode}
        tracks={mediaTracks}
        currentTrack={currentMediaTrack}
        isPlaying={mediaPlaying}
        isLooping={mediaLooping}
        isMuted={mediaMuted}
        volume={mediaVolume}
        currentTimeSec={mediaTimeSec}
        durationSec={mediaDurationSec}
        playbackNotice={mediaNotice}
        onAddLocalFiles={(files) => {
          void handleAddLocalMediaFiles(files);
        }}
        onAddUrlTrack={handleAddUrlMediaTrack}
        onSelectTrack={handleSelectMediaTrack}
        onDeleteTrack={(trackId) => {
          const removed = mediaTracks.find((t) => t.id === trackId);
          if (currentMediaId === trackId) {
            roomAudioElRef.current?.pause();
            roomVideoElRef.current?.pause();
            setMediaPlaying(false);
            setCurrentMediaId(null);
            setMediaNotice(null);
          }
          if (removed?.source === 'local') {
            void deleteLocalMediaTrack(trackId);
          }
          setMediaTracks((prev) => prev.filter((t) => t.id !== trackId));
        }}
        onTogglePlay={handleToggleMediaPlay}
        onPrevTrack={() => handleCycleMediaTrack(-1)}
        onNextTrack={() => handleCycleMediaTrack(1)}
        onToggleLoop={() => setMediaLooping((l) => !l)}
        onToggleMute={() => setMediaMuted((m) => !m)}
        onVolumeChange={(vol) => {
          setMediaVolume(vol);
          if (vol > 0 && mediaMuted) setMediaMuted(false);
        }}
        onSeek={(sec) => {
          setMediaTimeSec(sec);
          const el = getActiveMediaEl();
          if (el) {
            el.currentTime = sec;
          }
        }}
        onClose={() => setShowMediaModal(false)}
        onBackToGames={() => {
          setShowMediaModal(false);
          setGamesInitialView('hub');
          setShowGamesModal(true);
        }}
      />

      {currentMediaTrack && (
        <RoomFloatingMediaBar
          track={currentMediaTrack}
          isPlaying={mediaPlaying}
          isMuted={mediaMuted}
          isLooping={mediaLooping}
          videoExpanded={mediaVideoExpanded}
          videoElRef={roomVideoElRef}
          onToggleExpandVideo={() => setMediaVideoExpanded((v) => !v)}
          onTogglePlay={handleToggleMediaPlay}
          onToggleMute={() => setMediaMuted((m) => !m)}
          onOpenPlaylist={() => setShowMediaModal(true)}
          onStopAndClose={() => {
            roomAudioElRef.current?.pause();
            roomVideoElRef.current?.pause();
            setMediaPlaying(false);
            setCurrentMediaId(null);
            setMediaNotice(null);
          }}
          onMediaReady={(el) => {
            el.muted = mediaMuted;
            el.volume = mediaVolume;
            if (Number.isFinite(el.duration) && el.duration > 0) {
              setMediaDurationSec(el.duration);
            }
            if (mediaPlaying && el.paused) {
              void el.play().catch((err) => {
                if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
                  return;
                }
              });
            }
          }}
          onPlaybackError={(msg) => {
            setMediaPlaying(false);
            setMediaNotice(msg);
            showToast(msg);
          }}
          onTimeUpdate={(sec, dur) => {
            setMediaTimeSec(sec);
            setMediaDurationSec(dur);
          }}
          onEnded={() => {
            if (!mediaLooping) {
              handleCycleMediaTrack(1);
            }
          }}
        />
      )}

      {/* ==================== LUCKY BAG ENVELOPE COUNTDOWN & OPEN MODAL ==================== */}
      <LuckyBagEnvelopeModal
        bag={selectedLuckyBag}
        currentUid={profile.uid}
        cachedOutcome={selectedLuckyBag ? luckyBagOutcomes[selectedLuckyBag.id] ?? null : null}
        onGrab={handleGrabLuckyBag}
        onClose={() => setSelectedLuckyBagId(null)}
      />

      {/* ==================== IN-ROOM QUICK MESSAGES DRAWER ==================== */}
      {showDmDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end justify-center"
          onClick={() => setShowDmDrawer(false)}
        >
          <div
            className="w-full max-w-md h-[70vh] rounded-t-3xl bg-[#130C22] border-t border-[#F6C85F]/35 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {activeDmThread && (
                  <button
                    type="button"
                    onClick={() => setActiveDmThread(null)}
                    className="px-2 py-1 rounded-lg bg-white/10 text-xs font-bold text-white"
                  >
                    Back
                  </button>
                )}
                <h3 className="text-sm font-extrabold text-white">
                  {activeDmThread
                    ? activeDmThread.userAId === profile.uid
                      ? activeDmThread.userBName
                      : activeDmThread.userAName
                    : 'Direct Messages (Stay in Room)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDmDrawer(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!activeDmThread ? (
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {dmThreads.length === 0 ? (
                  <p className="text-center text-xs text-[#9C92B3] py-12">
                    No messages yet. Tap any speaker&apos;s seat and choose Chat to message them!
                  </p>
                ) : (
                  dmThreads.map((t) => {
                    const peerName = t.userAId === profile.uid ? t.userBName : t.userAName;
                    const peerAvatar = t.userAId === profile.uid ? t.userBAvatar : t.userAAvatar;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveDmThread(t)}
                        className="w-full p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center gap-3 text-left"
                      >
                        <UserAvatar
                          uid={t.userAId === profile.uid ? t.userBId : t.userAId}
                          name={peerName}
                          avatarUrl={peerAvatar}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-white truncate">{peerName}</p>
                          <p className="text-xs text-[#9C92B3] truncate">
                            {t.lastMessageText || 'Start chatting...'}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {dmMessages.map((m) => {
                    const mine = m.senderId === profile.uid;
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] px-3 py-2 rounded-2xl text-xs ${
                            mine
                              ? 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white'
                              : 'bg-white/10 text-white'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form
                  onSubmit={handleSendQuickDm}
                  className="p-3 border-t border-white/10 flex items-center gap-2 bg-black/40"
                >
                  <input
                    type="text"
                    value={dmDraft}
                    onChange={(e) => setDmDraft(e.target.value)}
                    placeholder="Write private message..."
                    className="flex-1 min-h-[42px] px-3.5 rounded-full bg-[#0A0614] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-full bg-[#FDE047] text-[#1A0D02] text-xs font-black"
                  >
                    Send
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== ONLINE MEMBERS DRAWER (INVITE, ADMIN, 24H / 7D / PERM KICK) ==================== */}
      {showMembersDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            setShowMembersDrawer(false);
            setMemberKickPickerUid(null);
          }}
        >
          <div
            className="w-full max-w-md max-h-[82vh] rounded-t-3xl sm:rounded-3xl bg-[#130C22] border border-white/15 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#FDE047]" />
                Online in Room ({liveMembers.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowMembersDrawer(false);
                  setMemberKickPickerUid(null);
                }}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto space-y-2">
              {liveMembers.map((m) => {
                const isTargetRoomAdmin = m.role === 'admin' || m.role === 'co_host';
                const occupiedSeat = visibleSeats.find((s) => s.occupantUid === m.uid);
                const showKickRow = memberKickPickerUid === m.uid;

                return (
                  <div
                    key={m.uid}
                    className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar
                          uid={m.uid}
                          name={m.displayName}
                          avatarUrl={m.avatarUrl}
                          avatarFrame={roomProfileByUid.get(m.uid)?.avatarFrame}
                          avatarCrop={roomProfileByUid.get(m.uid)?.avatarCrop}
                          frameCustom={roomProfileByUid.get(m.uid)?.frameCustom}
                          medalCustom={roomProfileByUid.get(m.uid)?.medalCustom}
                          vipTier={m.vipTier}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className={`text-xs font-bold truncate ${getSvipNameClass(m.vipTier, 'text-white')}`}>
                            {m.displayName}
                          </p>
                          <p className="text-[10px] text-[#F6C85F]">
                            {m.uid === room.hostId ? '👑 Owner' : ROLE_LABELS[m.role]}
                            {occupiedSeat
                              ? ` · ${
                                  occupiedSeat.seatIndex === 0
                                    ? 'Owner Mic'
                                    : `Mic No.${occupiedSeat.seatIndex}`
                                }`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {m.uid !== profile.uid && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setShowMembersDrawer(false);
                                openGiftModalFor(m.uid, m.displayName);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 text-[#FDE047] text-[11px] font-bold"
                            >
                              Gift
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const targetProf = roomProfileByUid.get(m.uid) || {
                                  ...profile,
                                  uid: m.uid,
                                  displayName: m.displayName,
                                  avatarUrl: m.avatarUrl,
                                  vipTier: m.vipTier,
                                };
                                setShowMembersDrawer(false);
                                setCoinTransferTarget(targetProf);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-sky-500/20 text-sky-200 text-[11px] font-bold"
                            >
                              Coins
                            </button>
                          </>
                        )}
                        {isStaff && m.uid !== profile.uid && m.uid !== room.hostId && (
                          <>
                            {!occupiedSeat && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const freeSeat =
                                    visibleSeats.find((s) => !s.occupantUid && s.seatIndex >= 1) ??
                                    visibleSeats.find((s) => !s.occupantUid);
                                  if (freeSeat) {
                                    await inviteUserToSeat(room, freeSeat.seatIndex, profile, m.uid);
                                    showToast(
                                      `Invited ${m.displayName} to ${
                                        freeSeat.seatIndex === 0
                                          ? 'Owner Seat'
                                          : `Mic No.${freeSeat.seatIndex}`
                                      }!`
                                    );
                                  } else {
                                    showToast('No open mic seats available.');
                                  }
                                }}
                                className="px-2 py-1.5 rounded-xl bg-purple-500/25 text-purple-200 text-[11px] font-bold"
                              >
                                Invite
                              </button>
                            )}
                            {(isHost || isGlobalAdmin) && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextRole: RoomRole = isTargetRoomAdmin
                                    ? 'listener'
                                    : 'admin';
                                  await staffUpdateRoomMember(roomId, m.uid, { role: nextRole });
                                  showToast(
                                    isTargetRoomAdmin
                                      ? `Removed Room Admin from ${m.displayName}.`
                                      : `${m.displayName} is now Room Admin!`
                                  );
                                }}
                                className={`px-2 py-1.5 rounded-xl text-[11px] font-bold ${
                                  isTargetRoomAdmin
                                    ? 'bg-purple-600/35 text-purple-100 border border-purple-400/45'
                                    : 'bg-white/10 text-white'
                                }`}
                              >
                                {isTargetRoomAdmin ? 'Unadmin' : 'Admin'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setMemberKickPickerUid((prev) => (prev === m.uid ? null : m.uid))
                              }
                              className="px-2 py-1.5 rounded-xl bg-rose-500/20 text-rose-200 text-[11px] font-bold"
                              title="Kick out of room (24h / 7d / Permanent)"
                            >
                              Kick
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {showKickRow && (
                      <div className="pt-2 border-t border-white/10 grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          disabled={seatModBusy}
                          onClick={() =>
                            void handleKickTargetWithDuration(
                              m.uid,
                              m.displayName,
                              '24h',
                              occupiedSeat ? occupiedSeat.seatIndex : null,
                              m.avatarUrl,
                              m.vipTier
                            )
                          }
                          className="min-h-[32px] rounded-xl bg-amber-500/20 border border-amber-400/45 text-[11px] font-extrabold text-[#FEF08A]"
                        >
                          24 Hours
                        </button>
                        <button
                          type="button"
                          disabled={seatModBusy}
                          onClick={() =>
                            void handleKickTargetWithDuration(
                              m.uid,
                              m.displayName,
                              '7d',
                              occupiedSeat ? occupiedSeat.seatIndex : null,
                              m.avatarUrl,
                              m.vipTier
                            )
                          }
                          className="min-h-[32px] rounded-xl bg-orange-500/25 border border-orange-400/45 text-[11px] font-extrabold text-orange-100"
                        >
                          7 Days
                        </button>
                        <button
                          type="button"
                          disabled={seatModBusy}
                          onClick={() =>
                            void handleKickTargetWithDuration(
                              m.uid,
                              m.displayName,
                              'permanent',
                              occupiedSeat ? occupiedSeat.seatIndex : null,
                              m.avatarUrl,
                              m.vipTier
                            )
                          }
                          className="min-h-[32px] rounded-xl bg-rose-600/35 border border-rose-400/55 text-[11px] font-extrabold text-white"
                        >
                          Permanent
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== UPGRADED ROOM OWNER & ADMIN SETTINGS HUB ==================== */}
      <RoomOwnerControlModal
        open={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        room={room}
        profile={profile}
        seats={visibleSeats}
        members={liveMembers}
        isHost={isHost}
        isGlobalAdmin={isGlobalAdmin}
        onShowToast={showToast}
        onRoomClosed={onExit}
      />

      {/* ==================== DIRECT ROOM & APP SHARE LINK MODAL ==================== */}
      <ShareLinkModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        userYariId={formatDisplayId(profile.yariId)}
        userName={profile.displayName}
        roomNumber={formatDisplayId(room.roomNumber)}
        roomName={room.title}
        initialMode="room"
      />

      {/* Voice Info Modal (accessible if needed) */}
      {showAudioInfoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAudioInfoModal(false)}
        >
          <div
            className="w-full max-w-md bg-[#120F1C] border border-white/10 rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#F3D27A]" />
                <h3 className="text-base font-bold text-white">Live Voice Engine</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAudioInfoModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#A59BBF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#0B0913] border border-white/[0.07] text-sm">
              <p className="font-semibold text-white">
                {rtcStatus?.sdkConfigured
                  ? `${rtcStatus.provider.toUpperCase()} RTC`
                  : 'WebRTC Live Voice'}
              </p>
              <p className="text-xs text-[#9C92B3] mt-1">
                Status: {voiceState} · Peers: {remotePeerCount}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-[#130C22] border border-white/15 rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-white">
              Report {reportTarget.type === 'room' ? 'Room' : 'User'}
            </h3>
            <p className="text-xs text-[#9C92B3]">Target: {reportTarget.name}</p>
            <form onSubmit={handleSubmitReport} className="space-y-3.5">
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as ModerationReport['reason'])}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white"
              >
                <option value="harassment">Harassment or abuse</option>
                <option value="inappropriate_audio">Inappropriate voice content</option>
                <option value="spam">Spam or disruptive behavior</option>
                <option value="scam">Scam or impersonation</option>
                <option value="other">Other concern</option>
              </select>
              <textarea
                rows={3}
                maxLength={500}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe what happened..."
                className="w-full p-3 rounded-xl bg-[#0B0913] border border-white/10 text-sm text-white resize-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="flex-1 min-h-[44px] rounded-xl bg-white/[0.06] text-sm font-semibold text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-rose-600 text-white text-sm font-bold"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Profile Showcase Modal opened from Voice Room Seat Card */}
      {inspectFullProfileUid && (
        <UserProfileModal
          viewer={profile}
          targetUid={inspectFullProfileUid}
          onClose={() => setInspectFullProfileUid(null)}
          onStartDm={(peer) => {
            setInspectFullProfileUid(null);
            void handleOpenQuickDmWithUser(peer);
          }}
        />
      )}

      {/* ==================== SEND COINS TO RECIPIENT DIAMONDS MODAL ==================== */}
      {coinTransferTarget && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCoinTransferTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#160F29] border border-[#0EA5E9]/45 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#FDE047] text-[#1A0D02] flex items-center justify-center shadow">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">Send Coins</h3>
                  <p className="text-[11px] text-[#BEB5D4]">
                    To {coinTransferTarget.displayName}
                    {coinTransferTarget.yariId ? ` (ID ${formatDisplayId(coinTransferTarget.yariId)})` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCoinTransferTarget(null)}
                className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center"
                aria-label="Close Send Coins"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-sky-500/15 border border-sky-400/30 px-3 py-2 flex items-center gap-2 text-[11px] text-sky-100">
              <Gem className="w-4 h-4 text-sky-300 shrink-0" />
              <span>
                Coins sent here appear directly in <b>{coinTransferTarget.displayName}</b>&apos;s Diamonds (convertible to Coins in Wallet).
              </span>
            </div>

            <div className="flex items-center justify-between text-xs text-[#D8D0EC]">
              <span>Your Wallet Balance</span>
              <span className="font-mono font-extrabold text-[#FDE047]">
                {userPrivate.coinBalance.toLocaleString()} Coins
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {[
                { label: '1K', val: 1_000 },
                { label: '10K', val: 10_000 },
                { label: '100K', val: 100_000 },
                { label: '1M', val: 1_000_000 },
                { label: '10M', val: 10_000_000 },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => setCoinTransferAmount(String(preset.val))}
                  className={`min-h-[38px] rounded-xl text-xs font-mono font-extrabold border transition ${
                    Number(coinTransferAmount) === preset.val
                      ? 'bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02] border-white/60'
                      : 'bg-white/5 text-white border-white/15 hover:border-[#FDE047]/50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#D8D0EC] block mb-1">
                Coin Amount
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={coinTransferAmount}
                onChange={(e) => setCoinTransferAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-black/40 border border-white/15 px-3 text-sm font-mono font-bold text-white outline-none focus:border-[#0EA5E9]"
                placeholder="Enter coins to send"
              />
            </div>

            <button
              type="button"
              disabled={coinTransferBusy}
              onClick={async () => {
                const amt = Math.floor(Number(coinTransferAmount) || 0);
                if (amt < 1) {
                  showToast('Enter a valid coin amount.');
                  return;
                }
                setCoinTransferBusy(true);
                try {
                  const res = await sendCoinsToUser({
                    senderProfile: profile,
                    recipientProfile: coinTransferTarget,
                    amount: amt,
                    roomId: room.id,
                  });
                  setCoinTransferTarget(null);
                  showToast(
                    `Sent ${res.amount.toLocaleString()} Coins to ${coinTransferTarget.displayName}'s Diamonds!`
                  );
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Unable to send coins.');
                } finally {
                  setCoinTransferBusy(false);
                }
              }}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] text-white font-black text-sm shadow-lg disabled:opacity-60 transition active:scale-95"
            >
              {coinTransferBusy
                ? 'Sending Coins...'
                : `Send ${Math.max(0, Math.floor(Number(coinTransferAmount) || 0)).toLocaleString()} Coins`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
