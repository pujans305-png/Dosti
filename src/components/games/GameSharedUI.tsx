import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Coins,
  Crown,
  Gift,
  HelpCircle,
  Plus,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatCompactCoins } from '../../lib/roomGiftCatalog';
import {
  GAME_CHIP_TIERS,
  MILESTONE_CHESTS,
  type RoomGamePlayer,
  type RoundCelebrationData,
} from './gameTypes';
import { playChipSound } from './gameAudio';

/* ==================== TOP GAME CABINET BAR ==================== */
interface GameCabinetHeaderProps {
  coins: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenRanking: () => void;
  onBackToHub: () => void;
  onClose: () => void;
  onOpenWallet?: () => void;
  helpText?: string;
  accentBg?: string;
}

export function GameCabinetHeader({
  coins,
  soundOn,
  onToggleSound,
  onOpenRanking,
  onBackToHub,
  onClose,
  onOpenWallet,
  helpText,
  accentBg = 'bg-black/45',
}: GameCabinetHeaderProps) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="relative z-30">
      <div className={`px-3 py-2 flex items-center justify-between gap-2 ${accentBg}`}>
        {/* Left: Back + Coin Pill */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onBackToHub}
            aria-label="Back to Game Box"
            className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (onOpenWallet) {
                onClose();
                onOpenWallet();
              }
            }}
            className="flex items-center gap-1.5 pl-1.5 pr-1 py-0.5 rounded-full bg-black/55 border border-[#FDE047]/55 min-w-0"
          >
            <span className="w-5 h-5 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#D97706] flex items-center justify-center text-[#1A0D02] text-[10px] font-black shrink-0">
              ★
            </span>
            <span className="font-mono text-xs font-black text-[#FEF08A] tabular-nums truncate max-w-[115px]">
              {coins.toLocaleString()}
            </span>
            <span className="w-5 h-5 rounded-full bg-[#FDE047] text-[#1A0D02] flex items-center justify-center shrink-0">
              <Plus className="w-3 h-3 stroke-[3]" />
            </span>
          </button>
        </div>

        {/* Right: Ranking Trophy, Sound, Help, Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenRanking}
            title="Global Ranking Jackpot"
            className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1A0D02] flex items-center justify-center shadow hover:brightness-110 transition"
          >
            <Trophy className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute game sound' : 'Unmute game sound'}
            className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-rose-300" />}
          </button>
          {helpText && (
            <button
              type="button"
              onClick={() => setShowHelp((prev) => !prev)}
              aria-label="Game rules"
              className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game"
            className="w-7 h-7 rounded-full bg-white/15 hover:bg-rose-500/70 text-white flex items-center justify-center transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showHelp && helpText && (
        <div className="mx-3 mb-1.5 px-3 py-2 rounded-xl bg-black/85 border border-[#FDE047]/45 text-[11px] text-[#FEF3C7] flex items-start justify-between gap-2">
          <span>{helpText}</span>
          <button
            type="button"
            onClick={() => setShowHelp(false)}
            className="text-white/70 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ==================== SCROLLABLE 1K–20M POKER CHIP SELECTOR ==================== */
interface PokerChipBarProps {
  selectedChip: number;
  onSelectChip: (amt: number) => void;
}

export function PokerChipBar({ selectedChip, onSelectChip }: PokerChipBarProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 px-1 no-scrollbar">
      {GAME_CHIP_TIERS.map((chip) => {
        const active = selectedChip === chip.amount;
        return (
          <button
            key={chip.amount}
            type="button"
            onClick={() => {
              playChipSound();
              onSelectChip(chip.amount);
            }}
            style={{
              background: `radial-gradient(circle at 35% 30%, ${chip.bgFrom}, ${chip.bgTo})`,
              borderColor: active ? '#FFFFFF' : chip.ring,
              color: chip.textColor || '#FFFFFF',
            }}
            className={`relative w-11 h-11 rounded-full border-[3px] border-dashed flex items-center justify-center font-mono text-[10px] font-black shrink-0 shadow-md transition ${
              active
                ? 'scale-110 ring-2 ring-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.85)]'
                : 'opacity-85 hover:opacity-100'
            }`}
          >
            <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">{chip.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ==================== 5 MILESTONE TREASURE CHESTS (5M .. 2.5B) ==================== */
interface MilestoneChestsBarProps {
  totalWagered: number;
  claimedChests: string[];
  onClaimChest: (chestId: string, reward: number) => void;
}

export function MilestoneChestsBar({
  totalWagered,
  claimedChests,
  onClaimChest,
}: MilestoneChestsBarProps) {
  return (
    <div className="grid grid-cols-5 gap-1.5 px-1">
      {MILESTONE_CHESTS.map((chest) => {
        const unlocked = totalWagered >= chest.threshold;
        const claimed = claimedChests.includes(chest.id);
        return (
          <button
            key={chest.id}
            type="button"
            disabled={!unlocked || claimed}
            onClick={() => onClaimChest(chest.id, chest.reward)}
            className={`rounded-xl py-1 px-1 flex flex-col items-center justify-center border transition ${
              claimed
                ? 'bg-black/30 border-white/10 opacity-50'
                : unlocked
                  ? 'bg-gradient-to-b from-amber-400/35 to-amber-700/40 border-[#FDE047] animate-pulse shadow-[0_0_12px_rgba(253,224,71,0.5)]'
                  : 'bg-black/30 border-white/10 opacity-80'
            }`}
          >
            <Gift
              className="w-5 h-5 drop-shadow"
              style={{ color: claimed ? '#9CA3AF' : chest.color }}
            />
            <span className="font-mono text-[9px] font-black text-white/95 leading-none mt-0.5">
              {claimed ? 'Done' : chest.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ==================== TOP 3 WINNERS FIREWORKS CELEBRATION OVERLAY ==================== */
interface RoundCelebrationOverlayProps {
  data: RoundCelebrationData | null;
  onDismiss: () => void;
}

export function RoundCelebrationOverlay({ data, onDismiss }: RoundCelebrationOverlayProps) {
  if (!data) return null;

  const didWin = data.myWin > 0;
  const didBet = data.myBet > 0;

  return (
    <div
      className="absolute inset-0 z-40 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in"
      onClick={onDismiss}
    >
      {/* Decorative Sparkle Fireworks */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute top-10 left-8 text-2xl animate-ping">✨</span>
        <span className="absolute top-14 right-8 text-2xl animate-bounce">🎆</span>
        <span className="absolute bottom-24 left-10 text-xl animate-pulse">🎇</span>
        <span className="absolute bottom-20 right-10 text-xl animate-ping">✨</span>
      </div>

      <div
        className="relative w-full max-w-[300px] rounded-2xl overflow-hidden border-2 border-[#FDE047] shadow-[0_16px_60px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Winning Banner */}
        <div
          className={`px-3.5 py-2.5 flex items-center justify-center gap-2 border-b border-[#FDE047]/45 ${
            didWin
              ? 'bg-gradient-to-r from-[#B45309] via-[#EAB308] to-[#B45309] text-[#1A0D02]'
              : 'bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#7F1D1D] text-white'
          }`}
        >
          <span className="text-2xl leading-none drop-shadow">{data.winnerEmoji}</span>
          <div className="min-w-0 text-left">
            <p className="text-xs font-black leading-tight truncate">
              {didWin
                ? `YOU WON +${formatCompactCoins(data.myWin)}!`
                : didBet
                  ? `${data.winnerLabel} (×${data.winnerMult}) Won!`
                  : 'You did not bet in this round'}
            </p>
            <p className="text-[10px] font-bold opacity-90">
              Winner: {data.winnerLabel} ×{data.winnerMult}
            </p>
          </div>
        </div>

        {/* Top 3 Ranked Winners Rows */}
        <div className="bg-gradient-to-b from-[#1E1442] to-[#120B2A] p-3 space-y-2">
          <p className="text-[10px] font-black uppercase tracking-wider text-[#FDE047] text-center">
            🏆 Top 3 Round Winners
          </p>
          {data.top3.map((winner) => {
            const rankBadge =
              winner.rank === 1
                ? 'from-[#FEF08A] to-[#D97706] text-[#1A0D02]'
                : winner.rank === 2
                  ? 'from-[#E5E7EB] to-[#6B7280] text-[#111827]'
                  : 'from-[#FDBA74] to-[#9A3412] text-white';
            return (
              <div
                key={`${winner.rank}-${winner.name}`}
                className={`px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 border ${
                  winner.isMe
                    ? 'bg-amber-400/20 border-[#FDE047]'
                    : 'bg-white/[0.06] border-white/10'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full bg-gradient-to-b ${rankBadge} font-mono text-[10px] font-black flex items-center justify-center shrink-0 shadow`}
                  >
                    {winner.rank}
                  </span>
                  <Crown
                    className={`w-3.5 h-3.5 shrink-0 ${
                      winner.rank === 1
                        ? 'text-[#FDE047]'
                        : winner.rank === 2
                          ? 'text-slate-300'
                          : 'text-orange-400'
                    }`}
                  />
                  <span className="text-xs font-bold text-white truncate">
                    {winner.name}
                    {winner.isMe ? ' (You)' : ''}
                  </span>
                </div>
                <span className="font-mono text-xs font-black text-[#FDE047] flex items-center gap-1 shrink-0">
                  <Coins className="w-3 h-3" />
                  {formatCompactCoins(winner.winCoins)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== GLOBAL RANKING JACKPOT MODAL (Today / Yesterday) ==================== */
interface GlobalRankingJackpotModalProps {
  open: boolean;
  myName: string;
  myPlayedCoins: number;
  roomPlayers: RoomGamePlayer[];
  onClose: () => void;
}

export function GlobalRankingJackpotModal({
  open,
  myName,
  myPlayedCoins,
  roomPlayers,
  onClose,
}: GlobalRankingJackpotModalProps) {
  const [dayTab, setDayTab] = useState<'today' | 'yesterday'>('today');

  const rankingRows = useMemo(() => {
    const seedNames = [
      ...roomPlayers.filter((p) => p.displayName !== myName).map((p) => p.displayName),
      'Nawab_VIP',
      'SURIYA_KING',
      'ARMAN_PRO',
      'HULK_777',
      'RAJPUT_STAR',
    ];
    const unique = Array.from(new Set(seedNames)).slice(0, 5);
    const mult = dayTab === 'today' ? 1 : 0.86;
    const bases = [1_435_139_000, 1_244_330_000, 413_507_500, 412_000_000, 285_400_000];
    const list = unique.map((name, idx) => ({
      name,
      coinsPlay: Math.round((bases[idx] || 150_000_000) * mult),
      isMe: false,
    }));
    if (dayTab === 'today' && myPlayedCoins > 0) {
      list.push({ name: myName, coinsPlay: myPlayedCoins, isMe: true });
    }
    list.sort((a, b) => b.coinsPlay - a.coinsPlay);
    return list;
  }, [roomPlayers, myName, myPlayedCoins, dayTab]);

  if (!open) return null;

  const jackpotPool = dayTab === 'today' ? '0000100891078' : '0000084219500';
  const myRank = rankingRows.findIndex((r) => r.isMe) + 1;

  return (
    <div
      className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[340px] rounded-3xl overflow-hidden border-2 border-[#FDE047]/75 bg-gradient-to-b from-[#6B2150] via-[#4C1739] to-[#2B0C21] shadow-[0_20px_70px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div className="px-4 pt-3 pb-2.5 flex items-center justify-between border-b border-white/10">
          <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-[#FDE047]/60 text-[10px] font-black text-[#FDE047]">
            Global
          </span>
          <h4 className="text-base font-black tracking-tight text-[#FEF08A] drop-shadow">
            Ranking Jackpot
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* LED Jackpot Counter */}
        <div className="px-4 pt-3 pb-2 text-center space-y-1.5">
          <div className="mx-auto px-3 py-1.5 rounded-full bg-[#24091B] border-2 border-[#FDE047] inline-flex items-center gap-1.5 shadow-inner">
            <span className="w-5 h-5 rounded-full bg-[#FDE047] text-[#1A0D02] font-black text-[10px] flex items-center justify-center">
              ★
            </span>
            <span className="font-mono text-sm font-black tracking-[0.14em] text-[#FEF08A]">
              {jackpotPool}
            </span>
          </div>
          <p className="text-[11px] font-semibold text-amber-100/90">
            Top 15 high-roller players share the daily Jackpot gold coins!
          </p>
        </div>

        {/* Ranking Table */}
        <div className="px-3 pb-2">
          <div className="grid grid-cols-12 px-2 py-1 text-[10px] font-bold text-pink-200/80">
            <span className="col-span-3">Ranking</span>
            <span className="col-span-5">Name</span>
            <span className="col-span-4 text-right">Coins Play</span>
          </div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
            {rankingRows.slice(0, 6).map((row, idx) => {
              const rank = idx + 1;
              const rowStyle =
                rank === 1
                  ? 'bg-gradient-to-r from-[#FDE047]/90 to-[#F59E0B]/85 text-[#1A0D02]'
                  : rank === 2
                    ? 'bg-gradient-to-r from-[#7DD3FC]/90 to-[#38BDF8]/80 text-[#082F49]'
                    : rank === 3
                      ? 'bg-gradient-to-r from-[#FDBA74]/90 to-[#FB923C]/80 text-[#431407]'
                      : 'bg-white/90 text-[#1F1228]';
              return (
                <div
                  key={`${rank}-${row.name}`}
                  className={`grid grid-cols-12 items-center px-2.5 py-2 rounded-xl text-xs font-extrabold shadow ${rowStyle}`}
                >
                  <span className="col-span-2 font-mono font-black">{rank}</span>
                  <span className="col-span-6 truncate pr-1">
                    {row.name}
                    {row.isMe ? ' (You)' : ''}
                  </span>
                  <span className="col-span-4 font-mono text-[11px] font-black text-right">
                    {row.coinsPlay.toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* My Current Standing Row */}
        <div className="mx-3 mb-2.5 px-3 py-2 rounded-xl bg-black/45 border border-[#FDE047]/40 flex items-center justify-between text-xs text-white">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono font-black text-[#FDE047]">
              {myRank > 0 ? `#${myRank}` : '99+'}
            </span>
            <span className="font-bold truncate">{myName}</span>
          </div>
          <span className="font-mono font-black text-[#FDE047] flex items-center gap-1">
            <Coins className="w-3.5 h-3.5" />
            {myPlayedCoins.toLocaleString()}
          </span>
        </div>

        {/* Today / Yesterday Switcher */}
        <div className="px-4 pb-3.5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setDayTab('today')}
            className={`py-2 rounded-full text-xs font-black transition ${
              dayTab === 'today'
                ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0D02] shadow'
                : 'bg-white/15 text-white/80 hover:bg-white/25'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setDayTab('yesterday')}
            className={`py-2 rounded-full text-xs font-black transition ${
              dayTab === 'yesterday'
                ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0D02] shadow'
                : 'bg-white/15 text-white/80 hover:bg-white/25'
            }`}
          >
            Yesterday
          </button>
        </div>
      </div>
    </div>
  );
}
