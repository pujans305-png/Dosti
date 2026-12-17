import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Eraser,
  Film,
  Gift,
  HelpCircle,
  Music,
  Rocket,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { syncGameMedalStats, syncGameWalletDelta } from '../lib/firestoreService';
import { recordLocalGameWager } from '../lib/medalCatalog';
import { formatCompactCoins } from '../lib/roomGiftCatalog';
import { LuckyBagPouchArtwork } from './GlobalLuckyBagBanner';
import { isGameSoundEnabled, setGameSoundEnabled } from './games/gameAudio';
import { GlobalRankingJackpotModal } from './games/GameSharedUI';
import {
  CrashRocketGame,
  Lucky777SlotGame,
  SuperGemsGame,
} from './games/SlotAndArcadeGames';
import {
  Dice7UpDownGame,
  GreedyBabyGame,
  GreedyStarGame,
  Lucky77ProGame,
  LuckyFruitGame,
  MegaJackpotGame,
} from './games/WheelAndBoardGames';
import type { ActiveMiniGame, GameRuntimeProps, RoomGamePlayer } from './games/gameTypes';

export type { ActiveMiniGame };

interface RoomGamesModalProps {
  isOpen: boolean;
  initialView?: ActiveMiniGame;
  uid: string;
  displayName: string;
  realCoins: number;
  isPkActive: boolean;
  roomPlayers?: RoomGamePlayer[];
  onClose: () => void;
  onOpenWallet?: () => void;
  onOpenRocket?: () => void;
  onCleanChat?: () => void;
  onOpenMediaPlayer?: (mode: 'video_music' | 'music') => void;
  onSendLuckyBag: (chipsAmount: number, count: number) => void;
  onTogglePkBattle: () => void;
  onAnnounceGameWin?: (gameName: string, winAmount: number) => void;
}

const LUCKY_BAG_COIN_TIERS = [
  120_000,
  300_000,
  420_000,
  600_000,
  1_200_000,
  3_000_000,
  6_000_000,
  10_000_000,
  20_000_000,
] as const;

function formatLuckyBagTierLabel(amount: number): string {
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000;
    return Number.isInteger(millions) ? `${millions}M` : `${millions.toFixed(1)}M`;
  }
  return amount.toLocaleString();
}

interface GameTileDef {
  id: string;
  name: string;
  emoji: string;
  subLabel: string;
  badge?: string;
  from: string;
  via: string;
  to: string;
  target: ActiveMiniGame;
}

const LUCKY_GAMES_GRID: GameTileDef[] = [
  {
    id: 'lucky77_pro',
    name: 'Lucky77 Pro',
    emoji: '🎡',
    subLabel: '77 ×8',
    badge: '11s',
    from: '#F59E0B',
    via: '#D97706',
    to: '#7C2D12',
    target: 'lucky77_pro',
  },
  {
    id: 'greedy_baby',
    name: 'GreedyBaby',
    emoji: '🐘',
    subLabel: '×45',
    badge: 'HOT',
    from: '#38BDF8',
    via: '#2563EB',
    to: '#1E3A8A',
    target: 'greedy_baby',
  },
  {
    id: 'lucky_fruit',
    name: 'LuckyFruit',
    emoji: '🍓',
    subLabel: '×45',
    badge: 'NEW',
    from: '#10B981',
    via: '#059669',
    to: '#064E3B',
    target: 'lucky_fruit',
  },
  {
    id: 'mega_jackpot',
    name: 'MegaJackpot',
    emoji: '🐉',
    subLabel: '×9',
    badge: 'LIVE',
    from: '#F43F5E',
    via: '#B91C1C',
    to: '#450A0A',
    target: 'mega_jackpot',
  },
  {
    id: 'crash_rocket',
    name: 'CrashRocket',
    emoji: '🚀',
    subLabel: 'LIVE',
    from: '#0EA5E9',
    via: '#1D4ED8',
    to: '#0F172A',
    target: 'crash',
  },
  {
    id: 'greedy_star',
    name: 'Greedy Star',
    emoji: '🤡',
    subLabel: '×50',
    badge: 'VIP',
    from: '#EC4899',
    via: '#7C3AED',
    to: '#312E81',
    target: 'greedy_star',
  },
  {
    id: 'super_gems',
    name: 'Super Gems',
    emoji: '💎',
    subLabel: '×15',
    badge: 'GOLD',
    from: '#FACC15',
    via: '#B45309',
    to: '#451A03',
    target: 'super_gems',
  },
  {
    id: 'lucky777',
    name: 'Lucky777',
    emoji: '🎰',
    subLabel: '777',
    badge: '×50',
    from: '#F43F5E',
    via: '#BE185D',
    to: '#500724',
    target: 'lucky777',
  },
];

export function RoomGamesModal({
  isOpen,
  initialView = 'hub',
  uid,
  displayName,
  realCoins,
  isPkActive,
  roomPlayers = [],
  onClose,
  onOpenWallet,
  onOpenRocket,
  onCleanChat,
  onOpenMediaPlayer,
  onSendLuckyBag,
  onTogglePkBattle,
  onAnnounceGameWin,
}: RoomGamesModalProps) {
  const [view, setView] = useState<ActiveMiniGame>(initialView);
  const [showRankingModal, setShowRankingModal] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isGameSoundEnabled());

  // Real-time Wallet balance synchronized directly with Firestore user_private.coinBalance
  const realCoinsFloor = Math.max(0, Math.floor(Number(realCoins) || 0));
  const [displayBalance, setDisplayBalance] = useState<number>(realCoinsFloor);
  const realCoinsRef = useRef<number>(realCoinsFloor);
  realCoinsRef.current = realCoinsFloor;

  const pendingBetSumRef = useRef<number>(0);
  const betFlushTimerRef = useRef<number | null>(null);
  const syncTailRef = useRef<Promise<void>>(Promise.resolve());
  const activeSyncCountRef = useRef<number>(0);

  const chips = Math.max(0, displayBalance);
  const [todayWin, setTodayWin] = useState(0);
  const [totalWagered, setTotalWagered] = useState(0);
  const [claimedChests, setClaimedChests] = useState<string[]>([]);
  const [selectedChip, setSelectedChip] = useState<number>(1_000);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Lucky Bag state (preserved 100% intact)
  const [bagChips, setBagChips] = useState<number>(120_000);
  const [bagCount, setBagCount] = useState<number>(10);
  const [showBagRecord, setShowBagRecord] = useState(false);
  const [showBagHelp, setShowBagHelp] = useState(false);
  const [bagHistory, setBagHistory] = useState<
    { id: string; coins: number; users: number; timeLabel: string }[]
  >([]);

  // Keep displayBalance aligned with live Firestore wallet when no local bet/win sync is in flight
  const pendingWinStorageKey = `yari_pending_game_wins_${uid}`;
  interface PendingWinEntry {
    id: string;
    amount: number;
    gameLabel: string;
  }
  const readPendingWins = (): PendingWinEntry[] => {
    try {
      const raw = localStorage.getItem(pendingWinStorageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((w) => w && typeof w.id === 'string' && Number(w.amount) > 0)
        : [];
    } catch {
      return [];
    }
  };
  const writePendingWins = (entries: PendingWinEntry[]) => {
    try {
      if (entries.length === 0) {
        localStorage.removeItem(pendingWinStorageKey);
      } else {
        localStorage.setItem(pendingWinStorageKey, JSON.stringify(entries));
      }
    } catch {
      // ignore storage quota errors
    }
  };
  const retryWinsTimerRef = useRef<number | null>(null);
  const inFlightWinIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      localStorage.removeItem(`yari_game_delta_${uid}`);
    } catch {
      // ignore
    }
  }, [uid]);

  useEffect(() => {
    const queuedWins = readPendingWins();
    const pendingWinSum = queuedWins.reduce((sum, w) => sum + Math.floor(w.amount), 0);
    if (activeSyncCountRef.current === 0 && pendingBetSumRef.current === 0) {
      setDisplayBalance(Math.max(0, realCoinsFloor + pendingWinSum));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realCoinsFloor]);

  const enqueueWalletMutation = (deltaCoins: number, gameLabel: string, winEntryId?: string) => {
    const rounded = Math.trunc(deltaCoins);
    if (rounded === 0) return;

    let trackedWinId = winEntryId;
    if (rounded > 0) {
      if (!trackedWinId) {
        trackedWinId = `win_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const current = readPendingWins();
        current.push({ id: trackedWinId, amount: rounded, gameLabel });
        writePendingWins(current);
      }
      if (inFlightWinIdsRef.current.has(trackedWinId)) {
        return;
      }
      inFlightWinIdsRef.current.add(trackedWinId);
    }

    activeSyncCountRef.current += 1;
    syncTailRef.current = syncTailRef.current
      .then(async () => {
        try {
          const res = await syncGameWalletDelta({
            uid,
            displayName,
            deltaCoins: rounded,
            gameName: gameLabel,
          });
          if (trackedWinId) {
            writePendingWins(readPendingWins().filter((w) => w.id !== trackedWinId));
          }
          const remainingWinSum = readPendingWins().reduce((s, w) => s + Math.floor(w.amount), 0);
          if (activeSyncCountRef.current <= 1 && pendingBetSumRef.current === 0) {
            setDisplayBalance(res.newBalance + remainingWinSum);
          }
        } catch (err) {
          if (rounded > 0) {
            setToastMsg('Retrying coin win credit to Wallet...');
            if (retryWinsTimerRef.current) {
              window.clearTimeout(retryWinsTimerRef.current);
            }
            retryWinsTimerRef.current = window.setTimeout(() => {
              flushSavedPendingWins();
            }, 1400);
          } else {
            setToastMsg(err instanceof Error ? err.message : 'Unable to sync game coins with Wallet.');
            const remainingWinSum = readPendingWins().reduce((s, w) => s + Math.floor(w.amount), 0);
            if (activeSyncCountRef.current <= 1 && pendingBetSumRef.current === 0) {
              setDisplayBalance(realCoinsRef.current + remainingWinSum);
            }
          }
        } finally {
          if (trackedWinId) {
            inFlightWinIdsRef.current.delete(trackedWinId);
          }
          activeSyncCountRef.current = Math.max(0, activeSyncCountRef.current - 1);
        }
      })
      .catch(() => {
        if (trackedWinId) {
          inFlightWinIdsRef.current.delete(trackedWinId);
        }
        activeSyncCountRef.current = Math.max(0, activeSyncCountRef.current - 1);
      });
  };

  const flushSavedPendingWins = () => {
    const saved = readPendingWins();
    if (saved.length === 0) return;
    for (const item of saved) {
      if (!inFlightWinIdsRef.current.has(item.id)) {
        enqueueWalletMutation(item.amount, item.gameLabel, item.id);
      }
    }
  };

  const flushPendingBet = (gameLabel: string) => {
    if (betFlushTimerRef.current) {
      window.clearTimeout(betFlushTimerRef.current);
      betFlushTimerRef.current = null;
    }
    const amt = Math.floor(pendingBetSumRef.current);
    if (amt > 0) {
      pendingBetSumRef.current = 0;
      enqueueWalletMutation(-amt, gameLabel);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setView(initialView);
      setShowRankingModal(false);
      flushSavedPendingWins();
    } else {
      flushPendingBet(view || 'Mini-Game');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialView]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const medalSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    flushSavedPendingWins();
    return () => {
      flushPendingBet(view || 'Mini-Game');
      if (medalSyncTimerRef.current) {
        window.clearTimeout(medalSyncTimerRef.current);
      }
      if (retryWinsTimerRef.current) {
        window.clearTimeout(retryWinsTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentGameLabel =
    LUCKY_GAMES_GRID.find((g) => g.target === view)?.name ||
    (view === 'dice_7up' ? '7 Up Down' : view === 'lucky_bag' ? 'Lucky Bag' : 'Mini-Game');

  const handleAdjustCoins = (delta: number, wagered = 0, won = 0) => {
    const rounded = Math.trunc(Number(delta) || 0);
    if (rounded !== 0) {
      setDisplayBalance((prev) => Math.max(0, prev + rounded));
      if (rounded < 0) {
        pendingBetSumRef.current += Math.abs(rounded);
        if (betFlushTimerRef.current) {
          window.clearTimeout(betFlushTimerRef.current);
        }
        const labelSnapshot = currentGameLabel;
        betFlushTimerRef.current = window.setTimeout(() => {
          flushPendingBet(labelSnapshot);
        }, 220);
      } else {
        // Flush any queued bet first so Wallet deducts bet before crediting winnings
        flushPendingBet(currentGameLabel);
        enqueueWalletMutation(rounded, currentGameLabel);
      }
    }

    if (wagered > 0) {
      setTotalWagered((w) => w + wagered);
      const updatedStats = recordLocalGameWager(uid, view, wagered);
      window.dispatchEvent(new Event('yari_game_stats_updated'));
      if (medalSyncTimerRef.current) {
        window.clearTimeout(medalSyncTimerRef.current);
      }
      medalSyncTimerRef.current = window.setTimeout(() => {
        void syncGameMedalStats(uid, updatedStats);
      }, 1400);
    }
    if (won > 0) setTodayWin((w) => w + won);
  };

  const handleClaimChest = (chestId: string, reward: number) => {
    if (claimedChests.includes(chestId)) return;
    setClaimedChests((prev) => [...prev, chestId]);
    handleAdjustCoins(reward, 0, reward);
    setToastMsg(`🎁 Milestone Chest Unlocked! +${formatCompactCoins(reward)} Coins!`);
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setGameSoundEnabled(next);
  };

  const handleDropLuckyBag = () => {
    if (chips < bagChips) {
      setToastMsg('Not enough Coins for this Lucky Bag! Tap Recharge to buy Coins.');
      return;
    }
    handleAdjustCoins(-bagChips, bagChips, 0);
    setBagHistory((prev) => [
      {
        id: `rec_${Date.now()}`,
        coins: bagChips,
        users: bagCount,
        timeLabel: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev.slice(0, 14),
    ]);
    onSendLuckyBag(bagChips, bagCount);
    setToastMsg(`Lucky Bag (${formatLuckyBagTierLabel(bagChips)} coins) sent! 30s Countdown LIVE!`);
    onClose();
  };

  if (!isOpen) return null;

  const gameRuntime: GameRuntimeProps = {
    uid,
    displayName,
    chips,
    todayWin,
    totalWagered,
    claimedChests,
    selectedChip,
    soundOn,
    roomPlayers,
    onSelectChip: setSelectedChip,
    onAdjustCoins: handleAdjustCoins,
    onClaimChest: handleClaimChest,
    onOpenRanking: () => setShowRankingModal(true),
    onToggleSound: handleToggleSound,
    onBackToHub: () => {
      setShowRankingModal(false);
      setView('hub');
    },
    onClose,
    onOpenWallet,
    onToast: setToastMsg,
    onAnnounceGameWin,
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-md rounded-t-[26px] sm:rounded-[26px] overflow-hidden max-h-[92vh] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.88)] ${
          view === 'hub'
            ? 'bg-white text-[#18181B]'
            : 'bg-[#0B0714] border border-[#F6C85F]/40 text-white'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Toast feedback */}
        {toastMsg && (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/90 border border-[#FDE047] text-[11px] font-extrabold text-[#FEF08A] whitespace-nowrap shadow-xl">
            {toastMsg}
          </div>
        )}

        {/* ==================== 1. CLEAN APP-BOX HUB (MATCHES VIDEO 0:06 & 0:45!) ==================== */}
        {view === 'hub' && (
          <div className="p-4 pb-5 overflow-y-auto space-y-4">
            {/* Top Bar: Lucky Games Title + Coins + Close */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <h3 className="text-base font-black text-[#18181B]">Lucky Games</h3>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
                  1K – 20M
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowRankingModal(true)}
                  className="px-2.5 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-extrabold flex items-center gap-1 transition"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-600" />
                  <span>Rank</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close game box"
                  className="w-7 h-7 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center justify-center transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 4-Column Glossy App Icon Grid (All 8 Distinct Games) */}
            <div className="grid grid-cols-4 gap-x-2 gap-y-3.5">
              {LUCKY_GAMES_GRID.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setView(g.target)}
                  className="group flex flex-col items-center gap-1.5 active:scale-95 transition"
                >
                  <div
                    className="relative w-14 h-14 rounded-[18px] flex flex-col items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.22)] border-2 border-white/80 group-hover:scale-105 transition"
                    style={{
                      background: `linear-gradient(145deg, ${g.from} 0%, ${g.via} 55%, ${g.to} 100%)`,
                    }}
                  >
                    <span className="text-2xl leading-none drop-shadow select-none">{g.emoji}</span>
                    <span className="mt-0.5 text-[9px] font-black text-[#FEF08A] drop-shadow leading-none">
                      {g.subLabel}
                    </span>
                    {g.badge && (
                      <span className="absolute -top-1.5 -right-1.5 px-1.5 py-[1px] rounded-full bg-rose-500 text-white text-[8px] font-black shadow border border-white">
                        {g.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-[#27272A] truncate w-full text-center leading-tight">
                    {g.name}
                  </span>
                </button>
              ))}
            </div>

            {/* Party Game Section */}
            <div className="pt-3 border-t border-zinc-200 space-y-2.5">
              <h4 className="text-sm font-black text-[#18181B]">Party Game</h4>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setView('lucky_bag')}
                  className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                >
                  <div className="w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#F43F5E] via-[#DC2626] to-[#B91C1C] flex items-center justify-center shadow-md border-2 border-[#FEF08A]">
                    <Gift className="w-7 h-7 text-[#FEF08A]" />
                  </div>
                  <span className="text-[11px] font-bold text-[#27272A]">Lucky Bag</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onTogglePkBattle();
                    onClose();
                  }}
                  className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                >
                  <div
                    className={`relative w-14 h-14 rounded-[18px] flex items-center justify-center shadow-md border-2 border-white ${
                      isPkActive
                        ? 'bg-gradient-to-br from-[#F59E0B] to-[#B45309]'
                        : 'bg-gradient-to-br from-[#EC4899] via-[#7C3AED] to-[#2563EB]'
                    }`}
                  >
                    <Swords className="w-7 h-7 text-white" />
                    <span className="absolute -top-1.5 -right-1.5 px-1.5 py-[1px] rounded-full bg-rose-500 text-white text-[8px] font-black border border-white">
                      {isPkActive ? 'LIVE' : 'NEW'}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#27272A]">
                    {isPkActive ? 'End PK' : 'PK'}
                  </span>
                </button>

                {onOpenRocket && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRocket();
                    }}
                    className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                  >
                    <div className="w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#06B6D4] via-[#0F766E] to-[#083344] flex items-center justify-center shadow-md border-2 border-[#53F6F0]">
                      <Rocket className="w-7 h-7 text-[#FEF08A]" />
                    </div>
                    <span className="text-[11px] font-bold text-[#27272A]">Room Rocket</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setView('dice_7up')}
                  className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                >
                  <div className="relative w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#10B981] via-[#047857] to-[#064E3B] flex flex-col items-center justify-center shadow-md border-2 border-[#FEF08A]">
                    <span className="text-2xl leading-none drop-shadow select-none">🎲</span>
                    <span className="mt-0.5 text-[9px] font-black text-[#FEF08A] leading-none">
                      ×5
                    </span>
                    <span className="absolute -top-1.5 -right-1.5 px-1.5 py-[1px] rounded-full bg-rose-500 text-white text-[8px] font-black border border-white">
                      HOT
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#27272A]">7 Up Down</span>
                </button>

                {onOpenMediaPlayer && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMediaPlayer('video_music');
                    }}
                    className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                  >
                    <div className="relative w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#F472B6] via-[#EC4899] to-[#7C3AED] flex items-center justify-center shadow-md border-2 border-white">
                      <Film className="w-7 h-7 text-white" />
                      <span className="absolute -top-1.5 -right-1.5 px-1.5 py-[1px] rounded-full bg-[#FACC15] text-[#1A0D02] text-[8px] font-black border border-white">
                        LIVE
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-[#27272A]">Video/Music</span>
                  </button>
                )}
              </div>
            </div>

            {/* Tools Section (Clean Chat + Music — matches reference Game Bag drawer) */}
            {(onCleanChat || onOpenMediaPlayer) && (
              <div className="pt-3 border-t border-zinc-200 space-y-2.5">
                <h4 className="text-sm font-black text-[#18181B]">Tools</h4>
                <div className="grid grid-cols-4 gap-2">
                  {onCleanChat && (
                    <button
                      type="button"
                      onClick={() => {
                        onCleanChat();
                        onClose();
                      }}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                    >
                      <div className="w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#D97706] flex items-center justify-center shadow-md border-2 border-[#FEF9C3]">
                        <Eraser className="w-7 h-7 text-[#451A03]" />
                      </div>
                      <span className="text-[11px] font-bold text-[#27272A]">Clean Chat</span>
                    </button>
                  )}

                  {onOpenMediaPlayer && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenMediaPlayer('music');
                      }}
                      className="flex flex-col items-center gap-1.5 active:scale-95 transition"
                    >
                      <div className="w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#38BDF8] via-[#6366F1] to-[#4338CA] flex items-center justify-center shadow-md border-2 border-[#BAE6FD]">
                        <Music className="w-7 h-7 text-white" />
                      </div>
                      <span className="text-[11px] font-bold text-[#27272A]">Music</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Bottom Balance Strip in Hub */}
            <div className="pt-2.5 border-t border-zinc-200 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-mono font-black text-zinc-900">
                <span className="w-5 h-5 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#1A0D02] text-[10px] flex items-center justify-center shadow">
                  ★
                </span>
                <span>{chips.toLocaleString()}</span>
              </div>
              {onOpenWallet && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWallet();
                  }}
                  className="px-3 py-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02] font-black text-xs flex items-center gap-0.5 shadow"
                >
                  <span>Recharge</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* ==================== 2. EACH GAME WITH ITS OWN AUTHENTIC THEME ==================== */}
        {view !== 'hub' && view !== 'lucky_bag' && (
          <div className="overflow-y-auto">
            {view === 'lucky77_pro' && <Lucky77ProGame {...gameRuntime} />}
            {view === 'greedy_baby' && <GreedyBabyGame {...gameRuntime} />}
            {view === 'lucky_fruit' && <LuckyFruitGame {...gameRuntime} />}
            {view === 'greedy_star' && <GreedyStarGame {...gameRuntime} />}
            {view === 'lucky777' && <Lucky777SlotGame {...gameRuntime} />}
            {view === 'super_gems' && <SuperGemsGame {...gameRuntime} />}
            {view === 'mega_jackpot' && <MegaJackpotGame {...gameRuntime} />}
            {view === 'crash' && <CrashRocketGame {...gameRuntime} />}
            {view === 'dice_7up' && <Dice7UpDownGame {...gameRuntime} />}
          </div>
        )}

        {/* ==================== 3. LUCKY BAG VIEW (PRESERVED 100% INTACT) ==================== */}
        {view === 'lucky_bag' && (
          <div className="overflow-y-auto bg-[#FFF8F0]">
            <div className="relative bg-gradient-to-b from-[#D91B2B] via-[#C81629] to-[#9E0F24] px-4 pt-3.5 pb-6 text-center overflow-hidden">
              <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-[#FDE047]/20 blur-2xl" />

              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setView('hub')}
                    aria-label="Back to Game Box"
                    className="w-7 h-7 rounded-full bg-black/25 text-white flex items-center justify-center border border-white/25"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowBagHelp(false);
                      setShowBagRecord((prev) => !prev);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold border transition ${
                      showBagRecord
                        ? 'bg-[#FEF08A] text-[#881337] border-white'
                        : 'bg-black/20 text-[#FFF5D6] border-[#FDE047]/40 hover:bg-black/30'
                    }`}
                  >
                    Record
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowBagRecord(false);
                      setShowBagHelp((prev) => !prev);
                    }}
                    aria-label="Lucky Bag Rules"
                    className={`w-7 h-7 rounded-full flex items-center justify-center border transition ${
                      showBagHelp
                        ? 'bg-[#FEF08A] text-[#881337] border-white'
                        : 'bg-black/20 text-[#FFF5D6] border-[#FDE047]/40 hover:bg-black/30'
                    }`}
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close Lucky Bag"
                    className="w-7 h-7 rounded-full bg-black/25 text-white flex items-center justify-center border border-white/25"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="relative flex flex-col items-center mt-1">
                <LuckyBagPouchArtwork className="w-24 h-24 drop-shadow-[0_10px_22px_rgba(0,0,0,0.45)]" />
                <h4 className="text-xl font-black tracking-tight text-white drop-shadow-[0_2px_4px_rgba(127,29,29,0.75)] -mt-1">
                  Lucky Bag
                </h4>
                <p className="text-[11px] font-semibold text-[#FEF08A] mt-0.5">
                  30s Countdown · Up to 20M Coins · {displayName}
                </p>
              </div>
            </div>

            <div className="relative -mt-3 rounded-t-3xl bg-[#FFF9F2] px-4 pt-5 pb-4 text-[#2B1208] space-y-4">
              {showBagHelp && (
                <div className="p-3 rounded-2xl bg-[#FFF0DB] border border-[#F59E0B]/40 text-[11px] text-[#6B2D0C] space-y-1">
                  <p className="font-extrabold text-[#9A3412]">How Lucky Bag Works</p>
                  <p>
                    Pick Coins (120K up to 20M) &amp; Number of Users (10–50), then tap <b>Send</b>.
                    A <b>30-second countdown</b> starts with a floating Lucky Bag badge in the room
                    and a Top Banner across all rooms. Once the timer hits <b>0s</b>, tap{' '}
                    <b>OPEN</b> within 30 seconds to grab coins!
                  </p>
                </div>
              )}

              {showBagRecord ? (
                <div className="space-y-2.5 min-h-[210px]">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black text-[#7C2D12]">Recent Lucky Bag Records</p>
                    <button
                      type="button"
                      onClick={() => setShowBagRecord(false)}
                      className="text-[11px] font-bold text-[#EA580C]"
                    >
                      Back to Send
                    </button>
                  </div>
                  {bagHistory.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#9A6B52]">
                      No Lucky Bags sent in this session yet. Tap Back to drop one!
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {bagHistory.map((rec) => (
                        <div
                          key={rec.id}
                          className="p-2.5 rounded-xl bg-white border border-[#F5D0A9] flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <Coins className="w-4 h-4 text-[#F59E0B]" />
                            <span className="font-mono font-black text-[#7C2D12]">
                              {rec.coins.toLocaleString()} Coins
                            </span>
                          </div>
                          <span className="text-[11px] font-bold text-[#9A6B52]">
                            {rec.users} Users · {rec.timeLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-black text-[#4A1D0B]">Coins</label>
                      <span className="text-[10px] font-bold text-[#B45309]">
                        Swipe up to 20M →
                      </span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1.5 -mx-1 px-1 snap-x">
                      {LUCKY_BAG_COIN_TIERS.map((v) => {
                        const selected = bagChips === v;
                        return (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setBagChips(v)}
                            className={`snap-start shrink-0 min-w-[106px] min-h-[44px] px-3 rounded-2xl font-mono text-sm font-black border-2 flex items-center justify-center gap-1.5 transition active:scale-[0.98] ${
                              selected
                                ? 'bg-gradient-to-r from-[#FFF1DB] to-[#FFE4C4] text-[#C81D25] border-[#F97316] shadow-[0_4px_14px_rgba(249,115,22,0.25)]'
                                : 'bg-white text-[#5C3422] border-[#EFE0D0] hover:border-[#F59E0B]/60'
                            }`}
                          >
                            <span className="w-5 h-5 rounded-full bg-gradient-to-b from-[#FDE047] to-[#D97706] flex items-center justify-center text-[10px] text-[#78350F] shadow-sm shrink-0">
                              $
                            </span>
                            <span>{formatLuckyBagTierLabel(v)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-black text-[#4A1D0B] block mb-2">
                      Number of Users
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[10, 20, 30, 50].map((n) => {
                        const selected = bagCount === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setBagCount(n)}
                            className={`min-h-[42px] rounded-2xl font-mono text-sm font-black border-2 transition active:scale-[0.98] ${
                              selected
                                ? 'bg-gradient-to-r from-[#FFF1DB] to-[#FFE4C4] text-[#C81D25] border-[#F97316] shadow-[0_4px_12px_rgba(249,115,22,0.22)]'
                                : 'bg-white text-[#5C3422] border-[#EFE0D0] hover:border-[#F59E0B]/60'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDropLuckyBag}
                    className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#FF7A3D] via-[#FF4D4D] to-[#F97316] text-white font-black text-base tracking-wide shadow-[0_10px_24px_rgba(249,115,22,0.45)] hover:brightness-105 active:scale-[0.98] transition"
                  >
                    Send
                  </button>

                  <div className="pt-1 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 font-mono font-black text-[#5C3422]">
                      <Coins className="w-4 h-4 text-[#F59E0B]" />
                      <span>{chips.toLocaleString()}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenWallet) {
                          onClose();
                          onOpenWallet();
                        } else {
                          setToastMsg('Open Wallet to Recharge Coins.');
                        }
                      }}
                      className="font-extrabold text-[#EA580C] hover:text-[#C81D25] flex items-center gap-0.5 transition"
                    >
                      <span>Recharge</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ==================== GLOBAL RANKING JACKPOT MODAL ==================== */}
        <GlobalRankingJackpotModal
          open={showRankingModal}
          myName={displayName}
          myPlayedCoins={totalWagered}
          roomPlayers={roomPlayers}
          onClose={() => setShowRankingModal(false)}
        />
      </div>
    </div>
  );
}
