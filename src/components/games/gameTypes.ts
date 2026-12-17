import { seededFloat } from './globalSync';

export type ActiveMiniGame =
  | 'hub'
  | 'lucky77_pro'
  | 'greedy_baby'
  | 'lucky_fruit'
  | 'lucky777'
  | 'super_gems'
  | 'greedy_star'
  | 'mega_jackpot'
  | 'crash'
  | 'dice_7up'
  | 'lucky_bag';

export interface RoomGamePlayer {
  uid: string;
  displayName: string;
  avatarUrl?: string;
}

export interface RoundWinnerEntry {
  rank: 1 | 2 | 3;
  name: string;
  avatarUrl?: string;
  winCoins: number;
  isMe?: boolean;
}

export interface RoundCelebrationData {
  gameName: string;
  winnerEmoji: string;
  winnerLabel: string;
  winnerMult: number;
  myBet: number;
  myWin: number;
  top3: RoundWinnerEntry[];
}

export interface ChipTier {
  amount: number;
  label: string;
  bgFrom: string;
  bgTo: string;
  ring: string;
  textColor?: string;
}

/**
 * Scrollable poker chip tiers covering starter bets (1K..500K)
 * AND high-roller tiers requested by user (1M, 5M, 10M, 15M, 20M).
 */
export const GAME_CHIP_TIERS: ChipTier[] = [
  { amount: 1_000, label: '1K', bgFrom: '#22C55E', bgTo: '#15803D', ring: '#BBF7D0' },
  { amount: 5_000, label: '5K', bgFrom: '#3B82F6', bgTo: '#1D4ED8', ring: '#BFDBFE' },
  { amount: 10_000, label: '10K', bgFrom: '#F97316', bgTo: '#C2410C', ring: '#FED7AA' },
  { amount: 50_000, label: '50K', bgFrom: '#EF4444', bgTo: '#991B1B', ring: '#FECACA' },
  { amount: 100_000, label: '100K', bgFrom: '#A855F7', bgTo: '#6B21A8', ring: '#E9D5FF' },
  { amount: 500_000, label: '500K', bgFrom: '#06B6D4', bgTo: '#0E7490', ring: '#A5F3FC' },
  { amount: 1_000_000, label: '1M', bgFrom: '#FACC15', bgTo: '#B45309', ring: '#FEF9C3', textColor: '#1C0D02' },
  { amount: 5_000_000, label: '5M', bgFrom: '#10B981', bgTo: '#065F46', ring: '#A7F3D0' },
  { amount: 10_000_000, label: '10M', bgFrom: '#E11D48', bgTo: '#881337', ring: '#FECDD3' },
  { amount: 15_000_000, label: '15M', bgFrom: '#7C3AED', bgTo: '#3B0764', ring: '#DDD6FE' },
  { amount: 20_000_000, label: '20M', bgFrom: '#F59E0B', bgTo: '#18181B', ring: '#FDE047' },
];

export const MILESTONE_CHESTS = [
  { id: 'c_5m', threshold: 5_000_000, label: '5M', reward: 150_000, color: '#D97706' },
  { id: 'c_50m', threshold: 50_000_000, label: '50M', reward: 1_000_000, color: '#38BDF8' },
  { id: 'c_250m', threshold: 250_000_000, label: '250M', reward: 5_000_000, color: '#C084FC' },
  { id: 'c_500m', threshold: 500_000_000, label: '500M', reward: 12_000_000, color: '#F43F5E' },
  { id: 'c_2_5b', threshold: 2_500_000_000, label: '2.5B', reward: 50_000_000, color: '#FACC15' },
];

export interface GameRuntimeProps {
  uid: string;
  displayName: string;
  chips: number;
  todayWin: number;
  totalWagered: number;
  claimedChests: string[];
  selectedChip: number;
  soundOn: boolean;
  roomPlayers: RoomGamePlayer[];
  onSelectChip: (amount: number) => void;
  onAdjustCoins: (delta: number, wagered?: number, won?: number) => void;
  onClaimChest: (chestId: string, reward: number) => void;
  onOpenRanking: () => void;
  onToggleSound: () => void;
  onBackToHub: () => void;
  onClose: () => void;
  onOpenWallet?: () => void;
  onToast: (msg: string) => void;
  onAnnounceGameWin?: (gameName: string, winAmount: number) => void;
}

const FALLBACK_ROOM_NAMES = [
  'ROYAL_KING',
  'JUTT_VIP',
  'HULK_777',
  'PRINCE_STAR',
  'SURIYA_PRO',
  'ARMAN_BOSS',
];

/**
 * Builds the live Top 3 Winners list for the round celebration banner,
 * deterministically synced per (gameId, roundId) while ranking the user's real win accurately.
 */
export function buildTop3RoundWinners(params: {
  gameId?: string;
  roundId?: number;
  myName: string;
  myWin: number;
  multiplier: number;
  roomPlayers: RoomGamePlayer[];
}): RoundWinnerEntry[] {
  const { gameId = 'game', roundId = 0, myName, myWin, multiplier, roomPlayers } = params;
  const others = roomPlayers
    .filter((p) => p.displayName && p.displayName !== myName)
    .sort((a, b) => a.displayName.localeCompare(b.displayName))
    .slice(0, 5);

  const pool: Array<{ name: string; avatarUrl?: string; winCoins: number; isMe?: boolean }> = [];

  if (myWin > 0) {
    pool.push({ name: myName, winCoins: myWin, isMe: true });
  }

  for (let i = 0; i < 3; i += 1) {
    const member = others[i];
    const nameOffset = Math.floor(seededFloat(`${gameId}:${roundId}:name:${i}`) * FALLBACK_ROOM_NAMES.length);
    const name = member
      ? member.displayName
      : FALLBACK_ROOM_NAMES[(i + nameOffset) % FALLBACK_ROOM_NAMES.length];
    if (pool.some((p) => p.name === name)) continue;
    const baseBet = [1_000_000, 500_000, 250_000, 100_000][i] || 100_000;
    const factor = 0.8 + seededFloat(`${gameId}:${roundId}:amt:${i}`) * 0.55;
    const winVal = Math.max(
      50_000,
      Math.round((baseBet * Math.max(2, multiplier) * factor) / 1000) * 1000
    );
    pool.push({
      name,
      avatarUrl: member?.avatarUrl,
      winCoins: winVal,
      isMe: false,
    });
  }

  pool.sort((a, b) => b.winCoins - a.winCoins);
  return pool.slice(0, 3).map((entry, idx) => ({
    rank: (idx + 1) as 1 | 2 | 3,
    name: entry.name,
    avatarUrl: entry.avatarUrl,
    winCoins: entry.winCoins,
    isMe: entry.isMe,
  }));
}
