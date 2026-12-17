import { useEffect, useRef, useState } from 'react';
import {
  Coins,
  Crown,
  Home,
  MessageSquare,
  Radio,
  Share2,
  Shield,
  ShoppingBag,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { ProfileSetupScreen } from './components/ProfileSetupScreen';
import { HomeScreen } from './components/HomeScreen';
import { MessagesScreen } from './components/MessagesScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { VoiceRoomScreen, type MinimizedRoomInfo } from './components/VoiceRoomScreen';
import { WalletScreen } from './components/WalletScreen';
import { SvipScreen } from './components/SvipScreen';
import { LevelScreen } from './components/LevelScreen';
import { StoreScreen } from './components/StoreScreen';
import { RankingsScreen, type RankingPrimaryTab } from './components/RankingsScreen';
import { AdminDashboardScreen, type AdminSection } from './components/AdminDashboardScreen';
import { CpFriendScreen } from './components/CpFriendScreen';
import { FamilyScreen } from './components/FamilyScreen';
import { MedalScreen } from './components/MedalScreen';
import { InviteFriendsScreen } from './components/InviteFriendsScreen';
import { UserAvatar } from './components/UserAvatar';
import { YariLogo } from './components/YariLogo';
import { GlobalRocketBanner } from './components/GlobalRocketBanner';
import { GlobalLuckyBagBanner } from './components/GlobalLuckyBagBanner';
import { GlobalGiftBanner } from './components/GlobalGiftBanner';
import { ShareLinkModal } from './components/ShareLinkModal';
import { PWAInstallButton } from './components/PWAInstallBanner';
import { db } from './lib/firebase';
import { formatDisplayId } from './lib/crypto';
import {
  bindReferralByCode,
  getOrCreateDirectThread,
  leaveVoiceRoom,
  recordDailyCheckIn,
  searchActiveRoomsByNumber,
  updateOnlinePresence,
  verifyAndJoinRoom,
} from './lib/firestoreService';
import { PRESENCE_HEARTBEAT_MS } from './lib/presence';
import {
  capturePendingDeepLink,
  clearPendingDeepLink,
  readPendingDeepLink,
} from './lib/shareLinks';
import {
  DEFAULT_SVIP_SETTINGS,
  getSvipIdClass,
  getSvipNameClass,
  setLiveSvipSettings,
} from './lib/assets';
import { DEFAULT_PRIVATE_ROLE_TAGS, setLivePrivateRoleTags, setLiveStoreCatalog } from './lib/storeCatalog';
import { unlockRocketAudio } from './lib/rocketAudio';
import { unlockSvipEntryAudio } from './lib/svipEntryAudio';
import { installGlobalAutoHealer } from './lib/autoHealAi';
import { showDostiBannerNotification } from './lib/dostiNotifications';
import type {
  GlobalGiftBanner as GlobalGiftBannerDoc,
  LuckyBagDrop,
  MainTab,
  NotificationItem,
  PrivateRoleTagsConfig,
  PublicProfile,
  RocketEvent,
  RocketSettings,
  StoreCatalogDoc,
  SubView,
  SvipSettings,
} from './types/yari';

function YariShell() {
  const {
    firebaseUser,
    authReady,
    profileReady,
    publicProfile,
    userPrivate,
    isAdmin,
    logout,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [subView, setSubView] = useState<SubView>('none');
  const [storeInitialTab, setStoreInitialTab] = useState<'frames' | 'entry' | 'bag'>('frames');
  const [inviteInitialTab, setInviteInitialTab] = useState<'coins' | 'cash'>('coins');
  const [rankingsInitialTab, setRankingsInitialTab] = useState<RankingPrimaryTab>('gifting');
  const [adminInitialSection, setAdminInitialSection] = useState<AdminSection>('users');
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [isRoomMinimized, setIsRoomMinimized] = useState(false);
  const [minimizedRoomInfo, setMinimizedRoomInfo] = useState<MinimizedRoomInfo | null>(null);
  const [pendingDmThreadId, setPendingDmThreadId] = useState<string | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [activeRockets, setActiveRockets] = useState<RocketEvent[]>([]);
  const [activeLuckyBags, setActiveLuckyBags] = useState<LuckyBagDrop[]>([]);
  const [activeGiftBanners, setActiveGiftBanners] = useState<GlobalGiftBannerDoc[]>([]);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [bannerTickMs, setBannerTickMs] = useState(() => Date.now());
  const [rocketSettings, setRocketSettings] = useState<RocketSettings | null>(null);
  const [openRocketSignal, setOpenRocketSignal] = useState(0);
  const [openLuckyBagSignal, setOpenLuckyBagSignal] = useState<{ bagId: string; seq: number } | null>(null);
  const [openExitOverlaySignal, setOpenExitOverlaySignal] = useState(0);
  const [showShareAppModal, setShowShareAppModal] = useState(false);
  const [deepLinkNotice, setDeepLinkNotice] = useState<string | null>(null);
  const handledDeepLinkRef = useRef(false);
  const checkedInTodayRef = useRef(false);
  const restoredRoomRef = useRef(false);
  const activeRoomIdRef = useRef<string | null>(null);
  activeRoomIdRef.current = activeRoomId;

  const bannerFirstSeenRef = useRef<Map<string, number>>(new Map());

  // Calibrate true server clock offset once from /api/health (never from stale lastSeenAt heartbeats)
  useEffect(() => {
    let active = true;
    const t0 = Date.now();
    void fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { serverTimeMs?: number } | null) => {
        if (!active || !data || typeof data.serverTimeMs !== 'number') return;
        const t1 = Date.now();
        const clientMid = Math.round((t0 + t1) / 2);
        const diff = data.serverTimeMs - clientMid;
        if (Math.abs(diff) > 1200 && Math.abs(diff) < 3_600_000) {
          setServerOffsetMs(diff);
        } else {
          setServerOffsetMs(0);
        }
      })
      .catch(() => {
        // Keep 0 offset if offline
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unlock = () => {
      unlockRocketAudio();
      unlockSvipEntryAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (
      activeRockets.length === 0 &&
      activeLuckyBags.length === 0 &&
      activeGiftBanners.length === 0
    ) {
      return;
    }
    setBannerTickMs(Date.now());
    const id = window.setInterval(() => setBannerTickMs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, [activeRockets.length, activeLuckyBags.length, activeGiftBanners.length]);

  // Record daily login streak once per session for Sign In Star medal
  useEffect(() => {
    if (!publicProfile || publicProfile.isBanned || checkedInTodayRef.current) return;
    checkedInTodayRef.current = true;
    void recordDailyCheckIn(
      publicProfile.uid,
      publicProfile.loginStreakDays || 0,
      publicProfile.lastCheckInDate || ''
    );
  }, [publicProfile?.uid, publicProfile?.isBanned]);

  // Restore user's active room automatically after mobile resume / reload until user explicitly clicks Exit
  useEffect(() => {
    const uid = publicProfile?.uid;
    if (!uid || publicProfile.isBanned || restoredRoomRef.current) return;
    restoredRoomRef.current = true;
    try {
      const savedRoomId = window.localStorage.getItem(`yari_active_room_${uid}`);
      if (savedRoomId && !activeRoomIdRef.current) {
        setActiveRoomId(savedRoomId);
        setIsRoomMinimized(false);
      }
    } catch {
      // Storage unavailable
    }
  }, [publicProfile?.uid, publicProfile?.isBanned]);

  // Trap hardware Back button / Android edge-swipe while inside a Voice Room so user cannot exit accidentally
  useEffect(() => {
    if (!activeRoomId || isRoomMinimized) return;

    try {
      window.history.pushState({ yariRoomGuard: activeRoomId }, '');
    } catch {
      // Ignore history restrictions in sandboxed iframes
    }

    const handlePopState = () => {
      if (!activeRoomIdRef.current) return;
      try {
        window.history.pushState({ yariRoomGuard: activeRoomIdRef.current }, '');
      } catch {
        // Ignore history restrictions
      }
      setOpenExitOverlaySignal((n) => n + 1);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [activeRoomId, isRoomMinimized]);

  // Unified real-time online presence + heartbeat synced with actual activeRoomId
  // NOTE: Do NOT call leaveVoiceRoom on pagehide/beforeunload — mobile browsers fire pagehide on app switch/screen lock!
  // User remains inside their voice room until they explicitly tap Exit.
  useEffect(() => {
    const uid = publicProfile?.uid;
    if (!uid || publicProfile.isBanned) return;

    const currentRoom = activeRoomId || '';
    void updateOnlinePresence(uid, true, currentRoom);

    const heartbeatId = window.setInterval(() => {
      const activeRoom = activeRoomIdRef.current || '';
      if (document.visibilityState === 'visible' || Boolean(activeRoom)) {
        void updateOnlinePresence(uid, true, activeRoom);
      }
    }, PRESENCE_HEARTBEAT_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void updateOnlinePresence(uid, true, activeRoomIdRef.current || '');
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(heartbeatId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [publicProfile?.uid, publicProfile?.isBanned, activeRoomId]);

  // Disable long-press copy/selection menus everywhere except ID numbers and form inputs
  useEffect(() => {
    const isSelectableTarget = (target: EventTarget | null) =>
      target instanceof Element &&
      Boolean(
        target.closest('input, textarea, select, [contenteditable="true"], .selectable-id')
      );

    const handleContextMenu = (e: MouseEvent) => {
      if (!isSelectableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const handleSelectStart = (e: Event) => {
      if (!isSelectableTarget(e.target)) {
        e.preventDefault();
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('selectstart', handleSelectStart);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('selectstart', handleSelectStart);
    };
  }, []);

  // Install silent Gemini AI Auto-Heal Guardian + capture pending deep links on mount
  useEffect(() => {
    const uninstallHealer = installGlobalAutoHealer();
    capturePendingDeepLink();
    const onHealEvent = (ev: Event) => {
      const action = (ev as CustomEvent<{ action?: string }>).detail?.action;
      if (action === 'trim_queues') {
        setActiveGiftBanners((prev) => prev.slice(0, 3));
        setActiveLuckyBags((prev) => prev.slice(0, 5));
      }
    };
    window.addEventListener('yari:autoheal', onHealEvent);
    return () => {
      window.removeEventListener('yari:autoheal', onHealEvent);
      uninstallHealer();
    };
  }, []);

  // Auto-resolve pending ?room= or ?invite= deep-links once signed in & profile is ready
  useEffect(() => {
    if (!publicProfile || handledDeepLinkRef.current) return;
    const pending = readPendingDeepLink();
    if (!pending) return;

    handledDeepLinkRef.current = true;
    clearPendingDeepLink();

    if (pending.room) {
      const targetRoomNum = pending.room;
      void (async () => {
        try {
          const matches = await searchActiveRoomsByNumber(targetRoomNum);
          const foundRoom = matches[0];
          if (!foundRoom) {
            setDeepLinkNotice(
              `Voice Room #${targetRoomNum} is currently offline. Explore live rooms below!`
            );
            return;
          }
          if (foundRoom.isPrivate && foundRoom.hostId !== publicProfile.uid && foundRoom.passwordHash) {
            setDeepLinkNotice(
              `Room #${targetRoomNum} ("${foundRoom.title}") is password-locked — tap it on Home to enter the password.`
            );
            return;
          }
          await verifyAndJoinRoom(foundRoom, publicProfile);
          setActiveRoomId(foundRoom.id);
          setIsRoomMinimized(false);
        } catch (err) {
          const msg = err instanceof Error ? err.message : `Could not enter Room #${targetRoomNum}.`;
          setDeepLinkNotice(msg);
        }
      })();
    } else if (pending.invite && pending.invite !== formatDisplayId(publicProfile.yariId)) {
      const inviteCode = pending.invite;
      if (!publicProfile.invitedByUid) {
        void (async () => {
          try {
            const bound = await bindReferralByCode(publicProfile, inviteCode);
            setDeepLinkNotice(
              `Welcome to DOSTI! Linked with Friend ${bound.inviterName} (ID ${bound.inviterYariId}).`
            );
          } catch {
            setDeepLinkNotice(`Welcome to DOSTI! Invited by Friend ID ${inviteCode}.`);
          }
        })();
      } else {
        setDeepLinkNotice(`Welcome back to DOSTI!`);
      }
    }
  }, [publicProfile]);

  useEffect(() => {
    if (!deepLinkNotice) return;
    const t = window.setTimeout(() => setDeepLinkNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [deepLinkNotice]);

  useEffect(() => {
    if (!publicProfile) {
      setUnreadNotifications(0);
      return;
    }
    let initialLoaded = false;
    const seenIds = new Set<string>();
    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', publicProfile.uid),
      where('isRead', '==', false),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setUnreadNotifications(snap.size);
        if (!initialLoaded) {
          snap.docs.forEach((d) => seenIds.add(d.id));
          initialLoaded = true;
          return;
        }
        snap.docs.forEach((d) => {
          if (seenIds.has(d.id)) return;
          seenIds.add(d.id);
          const item = d.data() as NotificationItem;
          void showDostiBannerNotification({
            title: item.title || 'DOSTI Notification',
            body: item.body || `New activity from ${item.senderName || 'DOSTI'}`,
            tag: `dosti-notif-${d.id}`,
          });
        });
      },
      () => setUnreadNotifications(0)
    );
    return unsub;
  }, [publicProfile?.uid]);

  useEffect(() => {
    if (!firebaseUser) {
      setLiveStoreCatalog([]);
      return;
    }
    const q = isAdmin
      ? query(collection(db, 'store_catalog'), limit(500))
      : query(collection(db, 'store_catalog'), where('isActive', '==', true), limit(500));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setLiveStoreCatalog(snap.docs.map((d) => d.data() as StoreCatalogDoc));
      },
      () => {
        // Keep built-in defaults if Firestore listener encounters transient error
      }
    );
    return unsub;
  }, [firebaseUser?.uid, isAdmin]);

  useEffect(() => {
    if (!firebaseUser) {
      setActiveRockets([]);
      setActiveLuckyBags([]);
      setActiveGiftBanners([]);
      return;
    }
    // Single-field orderBy('endsAtMs', 'desc') guarantees newest launched rockets are always received by ALL users
    const q = query(
      collection(db, 'rocket_events'),
      orderBy('endsAtMs', 'desc'),
      limit(20)
    );
    const unsubRockets = onSnapshot(
      q,
      (snap) => {
        setActiveRockets(snap.docs.map((d) => d.data() as RocketEvent));
      },
      () => setActiveRockets([])
    );

    const unsubRocketSettings = onSnapshot(
      doc(db, 'app_config', 'rocket_settings'),
      (snap) => {
        setRocketSettings(snap.exists() ? (snap.data() as RocketSettings) : null);
      },
      () => setRocketSettings(null)
    );

    const unsubSvipSettings = onSnapshot(
      doc(db, 'app_config', 'svip_settings'),
      (snap) => {
        if (snap.exists()) {
          setLiveSvipSettings({
            ...DEFAULT_SVIP_SETTINGS,
            ...(snap.data() as Partial<SvipSettings>),
            id: 'svip_settings',
          });
        } else {
          setLiveSvipSettings(DEFAULT_SVIP_SETTINGS);
        }
      },
      () => setLiveSvipSettings(DEFAULT_SVIP_SETTINGS)
    );

    const qLuckyBags = query(
      collection(db, 'lucky_bags'),
      orderBy('createdAtMs', 'desc'),
      limit(12)
    );
    const unsubLuckyBags = onSnapshot(
      qLuckyBags,
      (snap) => {
        setActiveLuckyBags(snap.docs.map((d) => d.data() as LuckyBagDrop));
      },
      () => setActiveLuckyBags([])
    );

    const qGiftBanners = query(
      collection(db, 'global_gift_banners'),
      orderBy('createdAtMs', 'desc'),
      limit(10)
    );
    const unsubGiftBanners = onSnapshot(
      qGiftBanners,
      (snap) => {
        setActiveGiftBanners(snap.docs.map((d) => d.data() as GlobalGiftBannerDoc));
      },
      () => setActiveGiftBanners([])
    );

    const unsubRoleTags = onSnapshot(
      doc(db, 'app_config', 'private_role_tags'),
      (snap) => {
        if (snap.exists()) {
          const cfg = snap.data() as Partial<PrivateRoleTagsConfig>;
          setLivePrivateRoleTags(
            Array.isArray(cfg.tags) && cfg.tags.length > 0 ? cfg.tags : DEFAULT_PRIVATE_ROLE_TAGS
          );
        } else {
          setLivePrivateRoleTags(DEFAULT_PRIVATE_ROLE_TAGS);
        }
      },
      () => setLivePrivateRoleTags(DEFAULT_PRIVATE_ROLE_TAGS)
    );

    return () => {
      unsubRockets();
      unsubRocketSettings();
      unsubSvipSettings();
      unsubRoleTags();
      unsubLuckyBags();
      unsubGiftBanners();
    };
  }, [firebaseUser?.uid]);

  if (!authReady || (firebaseUser && !profileReady)) {
    return (
      <div className="min-h-screen bg-[#07060B] flex flex-col items-center justify-center gap-5">
        <YariLogo size="xl" />
        <div className="text-center space-y-1">
          <p className="text-xl font-extrabold tracking-[0.12em] bg-gradient-to-b from-[#FFF5C8] via-[#F3D27A] to-[#C88E2B] bg-clip-text text-transparent">
            DOSTI
          </p>
          <p className="text-xs text-[#A59BBF]">Connecting to Social Voice...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthScreen />;
  }

  if (!publicProfile || !userPrivate) {
    return <ProfileSetupScreen />;
  }

  if (publicProfile.isBanned) {
    return (
      <div className="min-h-screen bg-[#07060B] text-[#F5F3FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#120F1C] border border-rose-500/35 p-6 text-center space-y-4">
          <h1 className="text-xl font-bold text-white">Account Suspended</h1>
          <p className="text-sm text-[#BEB5D4]">
            Your DOSTI account (ID: {formatDisplayId(publicProfile.yariId)}) has been suspended by an administrator.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full min-h-[46px] rounded-2xl bg-white/10 text-sm font-semibold text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const handleEnterRoom = (roomId: string) => {
    setActiveRoomId(roomId);
    setIsRoomMinimized(false);
    if (publicProfile?.uid) {
      try {
        window.localStorage.setItem(`yari_active_room_${publicProfile.uid}`, roomId);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const handleExitRoom = () => {
    const roomToLeave = activeRoomId;
    setActiveRoomId(null);
    setIsRoomMinimized(false);
    setMinimizedRoomInfo(null);
    if (publicProfile?.uid) {
      try {
        window.localStorage.removeItem(`yari_active_room_${publicProfile.uid}`);
      } catch {
        // Ignore storage errors
      }
    }
    if (roomToLeave && publicProfile) {
      void leaveVoiceRoom(roomToLeave, publicProfile.uid, null, roomToLeave === `room_${publicProfile.uid}`);
    }
  };

  const handleStartDm = async (peer: PublicProfile) => {
    const threadId = await getOrCreateDirectThread(publicProfile, peer);
    setPendingDmThreadId(threadId);
    setSubView('none');
    setActiveTab('messages');
  };

  const navItems: { id: MainTab; label: string; icon: typeof Home; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'messages', label: 'Message', icon: MessageSquare, badge: unreadNotifications },
    { id: 'profile', label: 'Me', icon: User },
  ];

  const adjustedBannerNow = bannerTickMs + serverOffsetMs;
  const GLOBAL_BANNER_MS = 3_000;
  const withinStrict3sWindow = (key: string, startMs: number, hardEndMs?: number) => {
    if (!startMs) return false;
    if (startMs + GLOBAL_BANNER_MS <= adjustedBannerNow) return false;
    if (typeof hardEndMs === 'number' && hardEndMs <= adjustedBannerNow) return false;
    let firstSeen = bannerFirstSeenRef.current.get(key);
    if (!firstSeen) {
      firstSeen = bannerTickMs;
      bannerFirstSeenRef.current.set(key, firstSeen);
      if (bannerFirstSeenRef.current.size > 80) {
        const cutoff = bannerTickMs - 15_000;
        for (const [k, ts] of bannerFirstSeenRef.current.entries()) {
          if (ts < cutoff) bannerFirstSeenRef.current.delete(k);
        }
      }
    }
    return firstSeen + GLOBAL_BANNER_MS > bannerTickMs;
  };
  const visibleRocketCount = Math.min(
    2,
    activeRockets.filter((r) => {
      if (r.status !== 'launched' || r.endsAtMs <= adjustedBannerNow || r.lootPoolRemaining < 1_000) {
        return false;
      }
      const launchStartMs = r.updatedAt?.toMillis?.() || r.launchedAtMs || 0;
      return withinStrict3sWindow(`r_${r.currentLaunchId || r.id}`, launchStartMs, r.endsAtMs);
    }).length
  );
  const visibleBagCount = Math.min(
    2,
    activeLuckyBags.filter((bag) => {
      if (bag.remainingUsers <= 0) return false;
      const effectiveStartMs = bag.createdAt?.toMillis?.() || bag.createdAtMs;
      return withinStrict3sWindow(`b_${bag.id}`, effectiveStartMs);
    }).length
  );
  const bagBannerTopPx = 10 + visibleRocketCount * 58;
  const giftBannerTopPx = bagBannerTopPx + visibleBagCount * 58;

  const jumpToGlobalRoom = (targetRoomId: string) => {
    if (activeRoomId && activeRoomId !== targetRoomId && publicProfile) {
      void leaveVoiceRoom(
        activeRoomId,
        publicProfile.uid,
        null,
        activeRoomId === `room_${publicProfile.uid}`
      );
    }
    setActiveRoomId(targetRoomId);
    setIsRoomMinimized(false);
    if (publicProfile?.uid) {
      try {
        window.localStorage.setItem(`yari_active_room_${publicProfile.uid}`, targetRoomId);
      } catch {
        // Ignore storage errors
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#07060B] text-[#F5F3FA] flex flex-col lg:flex-row">
      {/* Global Top 5-Level Rocket Broadcast Banner (Visible to ALL users across every screen & voice room) */}
      <GlobalRocketBanner
        activeRockets={activeRockets}
        rocketSettings={rocketSettings}
        currentRoomId={isRoomMinimized ? null : activeRoomId}
        serverOffsetMs={serverOffsetMs}
        topOffsetPx={10}
        onJoinRocketRoom={(targetRoomId) => {
          jumpToGlobalRoom(targetRoomId);
          setOpenRocketSignal((n) => n + 1);
        }}
        onOpenCurrentRoomRocket={() => {
          setIsRoomMinimized(false);
          setOpenRocketSignal((n) => n + 1);
        }}
      />

      {/* Global LP Bag Broadcast Banner (Visible to ALL users across every screen & voice room) */}
      <GlobalLuckyBagBanner
        activeLuckyBags={activeLuckyBags}
        hasRocketBanner={visibleRocketCount > 0}
        topOffsetPx={bagBannerTopPx}
        serverOffsetMs={serverOffsetMs}
        currentRoomId={isRoomMinimized ? null : activeRoomId}
        onGoToLuckyBagRoom={(bag) => {
          jumpToGlobalRoom(bag.roomId);
          setOpenLuckyBagSignal({ bagId: bag.id, seq: Date.now() });
        }}
      />

      {/* Global 3M+ Coin Gift Broadcast Banner (Visible to ALL users across every screen & voice room) */}
      <GlobalGiftBanner
        activeGiftBanners={activeGiftBanners}
        currentRoomId={isRoomMinimized ? null : activeRoomId}
        serverOffsetMs={serverOffsetMs}
        topOffsetPx={giftBannerTopPx}
        onGoToGiftRoom={(banner) => {
          jumpToGlobalRoom(banner.roomId);
        }}
      />

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 xl:w-72 shrink-0 flex-col justify-between border-r border-white/[0.07] bg-[#0B0912] p-5 sticky top-0 h-screen">
        <div className="space-y-7">
          <button
            type="button"
            onClick={() => {
              setSubView('none');
              setActiveTab('home');
            }}
            className="px-1 text-left transition hover:opacity-95"
          >
            <YariLogo size="md" showWordmark subtitle="Social Voice" />
          </button>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = subView === 'none' && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSubView('none');
                    setActiveTab(item.id);
                  }}
                  className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between text-sm font-semibold transition ${
                    active
                      ? 'bg-[#7C3AED]/20 text-white border border-[#7C3AED]/40'
                      : 'text-[#A59BBF] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 ${active ? 'text-[#F3D27A]' : ''}`} />
                    {item.label}
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="font-mono tabular-nums text-xs font-bold text-[#F3D27A]">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-white/[0.07] space-y-1">
            <button
              type="button"
              onClick={() => setSubView('wallet')}
              className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-sm font-medium transition ${
                subView === 'wallet'
                  ? 'bg-[#D4AF37]/15 text-[#F3D27A]'
                  : 'text-[#A59BBF] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Coins className="w-4 h-4 text-[#F3D27A]" />
                Wallet
              </span>
              <span className="font-mono tabular-nums text-xs text-[#F3D27A]">
                {userPrivate.coinBalance.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('svip')}
              className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-sm font-medium transition ${
                subView === 'svip'
                  ? 'bg-[#D4AF37]/15 text-[#F3D27A]'
                  : 'text-[#A59BBF] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Crown className="w-4 h-4 text-[#F3D27A]" />
                SVIP Club
              </span>
              <span className="font-mono tabular-nums text-xs text-[#F3D27A]">
                {publicProfile.vipTier > 0 ? `SVIP ${publicProfile.vipTier}` : 'Join'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('level')}
              className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-sm font-medium transition ${
                subView === 'level'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-[#A59BBF] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Trophy className="w-4 h-4 text-sky-300" />
                Level
              </span>
              <span className="font-mono tabular-nums text-xs text-[#F3D27A]">
                Lv.{publicProfile.level}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubView('rankings')}
              className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition ${
                subView === 'rankings'
                  ? 'bg-[#7C3AED]/20 text-white'
                  : 'text-[#A59BBF] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Trophy className="w-4 h-4 text-[#F3D27A]" />
              Rankings
            </button>

            <button
              type="button"
              onClick={() => setSubView('family')}
              className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-sm font-medium transition ${
                subView === 'family'
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-[#A59BBF] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Users className="w-4 h-4 text-[#F3D27A]" />
                Family
              </span>
              <span className="text-xs text-[#F3D27A] truncate max-w-[90px]">
                {publicProfile.familyName || 'Join Now'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStoreInitialTab('frames');
                setSubView('store');
              }}
              className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition ${
                subView === 'store'
                  ? 'bg-[#7C3AED]/20 text-white'
                  : 'text-[#A59BBF] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <ShoppingBag className="w-4 h-4 text-[#38BDF8]" />
              Store & Bag
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setSubView('admin')}
                className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition ${
                  subView === 'admin'
                    ? 'bg-[#D4AF37]/15 text-[#F3D27A]'
                    : 'text-[#F3D27A]/85 hover:text-[#F3D27A] hover:bg-white/[0.04]'
                }`}
              >
                <Shield className="w-4 h-4" />
                Admin Console
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowShareAppModal(true)}
              className="w-full min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-semibold text-[#F3D27A] bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 border border-[#D4AF37]/25 transition"
            >
              <Share2 className="w-4 h-4" />
              Share App Link
            </button>

            <PWAInstallButton variant="banner" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSubView('none');
            setActiveTab('profile');
          }}
          className="p-3 rounded-2xl bg-[#120F1C] border border-white/[0.07] flex items-center gap-3 text-left hover:border-white/20 transition"
        >
          <UserAvatar
            uid={publicProfile.uid}
            name={publicProfile.displayName}
            avatarUrl={publicProfile.avatarUrl}
            vipTier={publicProfile.vipTier}
            avatarFrame={publicProfile.avatarFrame}
            avatarCrop={publicProfile.avatarCrop}
            frameCustom={publicProfile.frameCustom}
            medalCustom={publicProfile.medalCustom}
            isOnline={publicProfile.isOnline}
            size="sm"
          />
          <div className="min-w-0">
            <p className={`text-sm font-bold truncate ${getSvipNameClass(publicProfile.vipTier, 'text-white')}`}>
              {publicProfile.displayName}
            </p>
            <p className="text-xs text-[#9C92B3] font-mono tabular-nums truncate">
              ID:{' '}
              <span className={`selectable-id ${getSvipIdClass(publicProfile.vipTier, 'text-[#9C92B3]')}`}>
                {formatDisplayId(publicProfile.yariId)}
              </span>
            </p>
          </div>
        </button>
      </aside>

      {/* Mobile Compact Top Header (hidden on screens with custom themed headers) */}
      {(subView !== 'none' && subView !== 'svip' && subView !== 'wallet' && subView !== 'level' && subView !== 'store' && subView !== 'cp' && subView !== 'family' && subView !== 'rankings' && subView !== 'medals' && subView !== 'invite_friends' || (subView === 'none' && activeTab !== 'home' && activeTab !== 'profile')) && (
        <header className="lg:hidden sticky top-0 z-30 h-[54px] px-4 backdrop-blur-md bg-[#07060B]/90 border-b border-white/[0.07] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSubView('none');
              setActiveTab('home');
            }}
            className="shrink-0"
          >
            <YariLogo size="xs" showWordmark />
          </button>

          <div className="flex items-center gap-2">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => setSubView('wallet')}
              className="min-h-[38px] px-3 rounded-xl bg-[#120F1C] border border-white/[0.08] text-xs font-mono tabular-nums text-[#F3D27A] flex items-center gap-1.5"
            >
              <Coins className="w-3.5 h-3.5" />
              {userPrivate.coinBalance.toLocaleString()}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setAdminInitialSection('users');
                  setSubView('admin');
                }}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#F3D27A] flex items-center justify-center"
                aria-label="Open Admin Console"
              >
                <Shield className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>
      )}

      {/* Main Content Canvas */}
      <main
        className={`flex-1 min-w-0 max-w-6xl w-full mx-auto ${
          subView === 'svip' || subView === 'wallet' || subView === 'level' || subView === 'store' || subView === 'cp' || subView === 'family' || subView === 'rankings' || subView === 'medals' || subView === 'invite_friends' || (subView === 'none' && (activeTab === 'home' || activeTab === 'profile'))
            ? 'px-0 lg:px-8 pt-0 lg:pt-6 pb-5 lg:pb-8'
            : 'px-4 sm:px-6 lg:px-8 py-5 lg:py-8'
        }`}
      >
        {subView === 'wallet' ? (
          <WalletScreen
            profile={publicProfile}
            userPrivate={userPrivate}
            isAdmin={isAdmin}
            onBack={() => setSubView('none')}
            onOpenSvip={() => setSubView('svip')}
            onStartDm={(peer) => void handleStartDm(peer)}
            onOpenAdminSellers={() => {
              setAdminInitialSection('sellers');
              setSubView('admin');
            }}
            onOpenAdminCoinRates={() => {
              setAdminInitialSection('coin_rates');
              setSubView('admin');
            }}
            onOpenAdminPaymentGateway={() => {
              setAdminInitialSection('payment_gateway');
              setSubView('admin');
            }}
          />
        ) : subView === 'svip' ? (
          <SvipScreen
            profile={publicProfile}
            userPrivate={userPrivate}
            onBack={() => setSubView('none')}
            onOpenWallet={() => setSubView('wallet')}
          />
        ) : subView === 'level' ? (
          <LevelScreen
            profile={publicProfile}
            coinBalance={userPrivate.coinBalance}
            onBack={() => setSubView('none')}
            onOpenWallet={() => setSubView('wallet')}
            onOpenSvip={() => setSubView('svip')}
          />
        ) : subView === 'store' ? (
          <StoreScreen
            profile={publicProfile}
            userPrivate={userPrivate}
            initialTab={storeInitialTab}
            isAdmin={isAdmin}
            onOpenAdminStore={() => {
              setAdminInitialSection('store');
              setSubView('admin');
            }}
            onOpenAdminPrivateStore={() => {
              setAdminInitialSection('private_frames');
              setSubView('admin');
            }}
            onBack={() => setSubView('none')}
            onOpenWallet={() => setSubView('wallet')}
          />
        ) : subView === 'rankings' ? (
          <RankingsScreen
            viewer={publicProfile}
            initialTab={rankingsInitialTab}
            onBack={() => setSubView('none')}
            onStartDm={(peer) => void handleStartDm(peer)}
            onOpenCp={() => setSubView('cp')}
            onOpenFamily={() => setSubView('family')}
          />
        ) : subView === 'admin' && isAdmin ? (
          <AdminDashboardScreen
            adminProfile={publicProfile}
            initialSection={adminInitialSection}
            onBack={() => setSubView('none')}
          />
        ) : subView === 'cp' ? (
          <CpFriendScreen
            profile={publicProfile}
            userPrivate={userPrivate}
            onBack={() => setSubView('none')}
            onOpenWallet={() => setSubView('wallet')}
          />
        ) : subView === 'family' ? (
          <FamilyScreen
            profile={publicProfile}
            userPrivate={userPrivate}
            isAdmin={isAdmin}
            onBack={() => setSubView('none')}
            onOpenWallet={() => setSubView('wallet')}
            onStartDm={(peer) => void handleStartDm(peer)}
            onEnterRoom={(roomId) => {
              setSubView('none');
              handleEnterRoom(roomId);
            }}
          />
        ) : subView === 'medals' ? (
          <MedalScreen
            profile={publicProfile}
            onBack={() => setSubView('none')}
          />
        ) : subView === 'invite_friends' ? (
          <InviteFriendsScreen
            profile={publicProfile}
            initialTab={inviteInitialTab}
            onBack={() => setSubView('none')}
          />
        ) : activeTab === 'home' ? (
          <HomeScreen
            profile={publicProfile}
            coinBalance={userPrivate.coinBalance}
            isAdmin={isAdmin}
            onEnterRoom={handleEnterRoom}
            onOpenWallet={() => setSubView('wallet')}
            onOpenSvip={() => setSubView('svip')}
            onOpenRankings={(tab) => {
              setRankingsInitialTab(tab || 'gifting');
              setSubView('rankings');
            }}
            onOpenCp={() => setSubView('cp')}
            onOpenFamily={() => setSubView('family')}
            onOpenFriends={() => setSubView('cp')}
            onOpenAdmin={() => {
              setAdminInitialSection('users');
              setSubView('admin');
            }}
            onOpenBannerAdmin={() => {
              setAdminInitialSection('banners');
              setSubView('admin');
            }}
            onOpenShareApp={() => setShowShareAppModal(true)}
            onStartDm={(peer) => void handleStartDm(peer)}
          />
        ) : activeTab === 'messages' ? (
          <MessagesScreen
            profile={publicProfile}
            initialThreadId={pendingDmThreadId}
            onClearInitialThread={() => setPendingDmThreadId(null)}
            onEnterRoom={handleEnterRoom}
          />
        ) : (
          <ProfileScreen
            profile={publicProfile}
            userPrivate={userPrivate}
            isAdmin={isAdmin}
            onOpenWallet={() => setSubView('wallet')}
            onOpenInviteFriends={(tab) => {
              setInviteInitialTab(tab || 'coins');
              setSubView('invite_friends');
            }}
            onOpenMedals={() => setSubView('medals')}
            onOpenSvip={() => setSubView('svip')}
            onOpenLevel={() => setSubView('level')}
            onOpenStore={(tab) => {
              setStoreInitialTab(tab || 'frames');
              setSubView('store');
            }}
            onOpenRankings={() => setSubView('rankings')}
            onOpenCp={() => setSubView('cp')}
            onOpenFamily={() => setSubView('family')}
            onOpenFriends={() => setSubView('cp')}
            onOpenHome={() => {
              setSubView('none');
              setActiveTab('home');
            }}
            onEnterRoom={handleEnterRoom}
            onStartDm={(peer) => void handleStartDm(peer)}
            onOpenAdmin={() => {
              setAdminInitialSection('users');
              setSubView('admin');
            }}
            onLogout={logout}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar: Home, Message, Me */}
      <nav
        aria-label="Main navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0912]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-3 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = subView === 'none' && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSubView('none');
                  setActiveTab(item.id);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 relative transition ${
                  active ? 'text-[#F3D27A]' : 'text-[#8D82A8]'
                }`}
              >
                  <div className="relative">
                    <Icon className="w-[22px] h-[22px]" />
                    {item.badge && item.badge > 0 ? (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    ) : null}
                  </div>
                <span className="text-[11px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
      {/* Persistent Mounted Voice Room (fullscreen when active, kept alive in background when minimized) */}
      {activeRoomId && (
        <div className={isRoomMinimized ? 'hidden' : 'fixed inset-0 z-50 bg-[#07060B]'}>
          <VoiceRoomScreen
            roomId={activeRoomId}
            profile={publicProfile}
            userPrivate={userPrivate}
            isGlobalAdmin={isAdmin}
            isMinimized={isRoomMinimized}
            onMinimize={() => setIsRoomMinimized(true)}
            onExit={handleExitRoom}
            onOpenWallet={() => {
              setIsRoomMinimized(true);
              setSubView('wallet');
            }}
            onOpenAdminGifts={() => {
              setIsRoomMinimized(true);
              setAdminInitialSection('gifts');
              setSubView('admin');
            }}
            onOpenRocketAdmin={() => {
              setIsRoomMinimized(true);
              setAdminInitialSection('rocket');
              setSubView('admin');
            }}
            rocketSettings={rocketSettings}
            openRocketSignal={openRocketSignal}
            openLuckyBagSignal={openLuckyBagSignal}
            openExitOverlaySignal={openExitOverlaySignal}
            onRoomSnapshot={setMinimizedRoomInfo}
          />
        </div>
      )}

      {/* Floating Minimized "Keep" Room Bubble (audio stays live while browsing!) */}
      {activeRoomId && isRoomMinimized && (
        <div className="fixed right-3 bottom-20 lg:bottom-6 z-50 flex items-center gap-2 pl-1.5 pr-2 py-1.5 rounded-full bg-[#190F2E]/95 backdrop-blur-xl border-2 border-[#F6C85F]/75 shadow-[0_12px_36px_rgba(0,0,0,0.75)]">
          <button
            type="button"
            onClick={() => setIsRoomMinimized(false)}
            className="flex items-center gap-2.5 text-left pr-1"
            aria-label="Return to minimized voice room"
          >
            <div className="relative w-11 h-11 rounded-full p-[2px] bg-gradient-to-tr from-[#F59E0B] via-[#FEF08A] to-[#A855F7] shrink-0">
              <div className="w-full h-full rounded-full overflow-hidden room-disc-spin">
                <UserAvatar
                  name={minimizedRoomInfo?.hostName || 'DOSTI'}
                  avatarUrl={minimizedRoomInfo?.hostAvatar || ''}
                  size="sm"
                />
              </div>
              {minimizedRoomInfo?.isSpeaking && (
                <span className="absolute -inset-1 rounded-full border-2 border-[#FDE047] room-speak-ripple pointer-events-none" />
              )}
            </div>
            <div className="min-w-0 max-w-[125px]">
              <p className="text-xs font-extrabold text-white truncate">
                {minimizedRoomInfo?.title || 'Live Voice Room'}
              </p>
              <p className="text-[10px] font-mono text-[#FDE047] flex items-center gap-1">
                <Radio className="w-3 h-3 animate-pulse" />
                <span>
                  ID <span className="selectable-id">{minimizedRoomInfo?.roomNumber || '...'}</span>
                </span>
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsRoomMinimized(false);
              setOpenExitOverlaySignal((n) => n + 1);
            }}
            aria-label="Open Exit confirmation for voice room"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-rose-500/35 flex items-center justify-center text-white/80 hover:text-white transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {/* Deep-Link Welcome / Status Toast */}
      {deepLinkNotice && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[110] w-[calc(100%-2rem)] max-w-md px-4 py-3 rounded-2xl bg-[#190F2E]/95 border border-[#F3D27A]/50 shadow-[0_12px_36px_rgba(0,0,0,0.75)] flex items-center justify-between gap-3 backdrop-blur-xl">
          <p className="text-xs font-bold text-[#FEF08A] leading-snug">{deepLinkNotice}</p>
          <button
            type="button"
            onClick={() => setDeepLinkNotice(null)}
            aria-label="Dismiss notification"
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Share DOSTI App Link Modal */}
      <ShareLinkModal
        isOpen={showShareAppModal}
        onClose={() => setShowShareAppModal(false)}
        userYariId={formatDisplayId(publicProfile.yariId)}
        userName={publicProfile.displayName}
        roomNumber={minimizedRoomInfo?.roomNumber || null}
        roomName={minimizedRoomInfo?.title || null}
        initialMode="app"
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <YariShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
