import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RefreshCw, Rocket, Zap } from 'lucide-react';
import { formatCompactCoins } from '../../lib/roomGiftCatalog';
import {
  playChipSound,
  playRoundFinishChime,
  playWheelTick,
  playWinFanfare,
} from './gameAudio';
import {
  GameCabinetHeader,
  MilestoneChestsBar,
  PokerChipBar,
} from './GameSharedUI';
import { GAME_CHIP_TIERS, type GameRuntimeProps } from './gameTypes';

const SLOT_BET_STEPS = GAME_CHIP_TIERS.map((c) => c.amount);

/* ============================================================================
 * 5. LUCKY 777 (Magenta-Pink & Gold Classic 3-Reel Slot Machine!)
 *    - Matches video (1:19–1:25): Bright magenta cabinet, white spinning reels,
 *      BET - / BET + / AUTO / blue SPIN button, balanced house profit odds!
 * ============================================================================ */
const CLASSIC_SYMBOLS = [
  { id: '7', label: '7', color: '#DC2626', isSeven: true },
  { id: 'bell', label: '🔔', color: '#D97706' },
  { id: 'diamond', label: '💎', color: '#0284C7' },
  { id: 'grapes', label: '🍇', color: '#7C3AED' },
  { id: 'mango', label: '🥭', color: '#EA580C' },
  { id: 'cherry', label: '🍒', color: '#E11D48' },
];

export function Lucky777SlotGame(props: GameRuntimeProps) {
  const [betIdx, setBetIdx] = useState(0);
  const [grid, setGrid] = useState<string[][]>([
    ['🔔', '🔔', '🔔'],
    ['7', '7', '7'],
    ['🍇', '🍇', '🍇'],
  ]);
  const [spinning, setSpinning] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [winBanner, setWinBanner] = useState('Press SPIN to play Lucky 777!');
  const autoRef = useRef(false);
  autoRef.current = autoSpin;
  const intervalRef = useRef<number | null>(null);
  const nextAutoRef = useRef<number | null>(null);

  const betAmount = SLOT_BET_STEPS[betIdx] ?? 1000;

  useEffect(() => {
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      if (nextAutoRef.current) window.clearTimeout(nextAutoRef.current);
    };
  }, []);

  const spinOnce = () => {
    if (spinning) return;
    if (props.chips < betAmount) {
      setAutoSpin(false);
      props.onToast('Not enough Coins! Lower BET or tap + to Recharge.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-betAmount, betAmount, 0);
    setSpinning(true);
    setLastWin(0);
    setWinBanner('Spinning...');

    let ticks = 0;
    const randSym = () => CLASSIC_SYMBOLS[Math.floor(Math.random() * CLASSIC_SYMBOLS.length)].label;

    intervalRef.current = window.setInterval(() => {
      ticks += 1;
      playWheelTick();
      setGrid([
        [randSym(), randSym(), randSym()],
        [randSym(), randSym(), randSym()],
        [randSym(), randSym(), randSym()],
      ]);
      if (ticks >= 12) {
        if (intervalRef.current) window.clearInterval(intervalRef.current);

        // Realistic house-edge slot distribution (~26% win rate so house earns reliable profit!)
        const roll = Math.random();
        let midRow: string[];
        let mult = 0;
        if (roll < 0.008) {
          midRow = ['7', '7', '7'];
          mult = 50;
        } else if (roll < 0.03) {
          midRow = ['💎', '💎', '💎'];
          mult = 15;
        } else if (roll < 0.08) {
          midRow = ['🔔', '🔔', '🔔'];
          mult = 6;
        } else if (roll < 0.16) {
          const f = ['🍇', '🥭', '🍒'][Math.floor(Math.random() * 3)];
          midRow = [f, f, f];
          mult = 3;
        } else if (roll < 0.26) {
          const f = ['🍒', '🥭', '🍇'][Math.floor(Math.random() * 3)];
          midRow = [f, f, '🔔'];
          mult = 1.5;
        } else {
          // Guaranteed non-matching losing middle row
          const shuffled = ['🔔', '💎', '🍇', '🥭', '🍒', '7'].sort(() => Math.random() - 0.5);
          midRow = [shuffled[0], shuffled[1], shuffled[2]];
          mult = 0;
        }

        setGrid([
          [randSym(), randSym(), randSym()],
          midRow,
          [randSym(), randSym(), randSym()],
        ]);
        setSpinning(false);

        if (mult > 0) {
          const payout = Math.floor(betAmount * mult);
          setLastWin(payout);
          props.onAdjustCoins(payout, 0, payout);
          playWinFanfare(mult >= 15);
          setWinBanner(`WIN ×${mult}! +${formatCompactCoins(payout)} Coins!`);
          if (payout >= 200_000) props.onAnnounceGameWin?.('Lucky 777', payout);
        } else {
          playRoundFinishChime();
          setWinBanner('Try again for Triple 777!');
        }

        if (autoRef.current) {
          nextAutoRef.current = window.setTimeout(() => {
            if (autoRef.current) spinOnce();
          }, 900);
        }
      }
    }, 80);
  };

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#9D174D] via-[#831843] to-[#4C0519] text-white flex flex-col">
      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        accentBg="bg-[#500724]/80"
        helpText="Classic Lucky 777 Slot Machine! Use BET - / BET + (1K up to 20M) and tap SPIN or AUTO. Match 3 symbols on the center payline — Triple 7 pays ×50!"
      />

      <div className="relative z-10 px-3 pt-1.5 pb-3 space-y-2.5">
        {/* Top Online Players Strip */}
        <div className="flex items-center justify-between px-2.5 py-1 rounded-xl bg-black/35 border border-pink-400/35 text-[11px]">
          <span className="font-bold text-pink-200 truncate">{winBanner}</span>
          <span className="font-mono text-[10px] font-bold text-[#FEF08A] shrink-0 ml-2">
            Online: {Math.max(120, props.roomPlayers.length * 48 + 218)}
          </span>
        </div>

        {/* Classic White 3x3 Slot Cabinet with Gold Star Side Pillars */}
        <div className="relative rounded-2xl p-2.5 bg-gradient-to-b from-[#EC4899] via-[#DB2777] to-[#9D174D] border-[3px] border-[#FDE047] shadow-[0_10px_34px_rgba(0,0,0,0.65)]">
          {/* Center Payline Arrow Markers */}
          <div className="pointer-events-none absolute left-0.5 top-1/2 -translate-y-1/2 w-2.5 h-4 bg-[#FDE047] rounded-r-full shadow z-20" />
          <div className="pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2 w-2.5 h-4 bg-[#FDE047] rounded-l-full shadow z-20" />

          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#FDF2F8] p-2 border-2 border-[#D97706] shadow-inner">
            {[0, 1, 2].map((col) => (
              <div
                key={col}
                className="flex flex-col divide-y divide-amber-300/60 rounded-lg bg-gradient-to-b from-[#E5E7EB] via-white to-[#E5E7EB] overflow-hidden border border-amber-400/50"
              >
                {[0, 1, 2].map((row) => {
                  const sym = grid[row][col];
                  const isCenter = row === 1;
                  return (
                    <div
                      key={row}
                      className={`h-14 flex items-center justify-center transition ${
                        isCenter ? 'bg-amber-100/70' : 'opacity-65'
                      } ${spinning ? 'blur-[1px] scale-95' : ''}`}
                    >
                      {sym === '7' ? (
                        <span className="text-4xl font-black italic text-[#DC2626] drop-shadow-[0_2px_0_#FDE047]">
                          7
                        </span>
                      ) : (
                        <span className="text-3xl leading-none select-none">{sym}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* LED Readout Strip: TOTAL BET | TODAY'S WIN | WIN */}
          <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg bg-black/75 border border-pink-400/40 py-1 px-1">
              <p className="text-[8px] font-bold text-pink-200 uppercase">TOTAL BET</p>
              <p className="font-mono text-xs font-black text-[#FEF08A]">
                {formatCompactCoins(betAmount)}
              </p>
            </div>
            <div className="rounded-lg bg-black/75 border border-pink-400/40 py-1 px-1">
              <p className="text-[8px] font-bold text-pink-200 uppercase">TODAY&apos;S WIN</p>
              <p className="font-mono text-xs font-black text-emerald-300">
                {formatCompactCoins(props.todayWin)}
              </p>
            </div>
            <div className="rounded-lg bg-black/75 border border-[#FDE047]/60 py-1 px-1">
              <p className="text-[8px] font-bold text-amber-200 uppercase">WIN</p>
              <p className="font-mono text-xs font-black text-[#FDE047]">
                {formatCompactCoins(lastWin)}
              </p>
            </div>
          </div>

          {/* Bottom Control Deck: BET - | BET + | AUTO | Glossy Blue SPIN */}
          <div className="mt-2.5 grid grid-cols-12 gap-1.5">
            <button
              type="button"
              onClick={() => {
                playChipSound();
                setBetIdx((i) => Math.max(0, i - 1));
              }}
              className="col-span-3 min-h-[44px] rounded-xl bg-gradient-to-b from-[#D97706] to-[#92400E] border border-[#FEF08A] font-black text-xs text-white shadow active:scale-95"
            >
              BET −
            </button>
            <button
              type="button"
              onClick={() => {
                playChipSound();
                setBetIdx((i) => Math.min(SLOT_BET_STEPS.length - 1, i + 1));
              }}
              className="col-span-3 min-h-[44px] rounded-xl bg-gradient-to-b from-[#D97706] to-[#92400E] border border-[#FEF08A] font-black text-xs text-white shadow active:scale-95"
            >
              BET +
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !autoSpin;
                setAutoSpin(next);
                if (next && !spinning) spinOnce();
              }}
              className={`col-span-2 min-h-[44px] rounded-xl border font-black text-[11px] shadow active:scale-95 ${
                autoSpin
                  ? 'bg-emerald-500 border-white text-[#052E16]'
                  : 'bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] border-sky-200 text-white'
              }`}
            >
              AUTO
            </button>
            <button
              type="button"
              disabled={spinning}
              onClick={spinOnce}
              className="col-span-4 min-h-[44px] rounded-xl bg-gradient-to-b from-[#38BDF8] via-[#0284C7] to-[#0369A1] border-2 border-[#E0F2FE] font-black text-sm tracking-wide text-white shadow-[0_6px_18px_rgba(2,132,199,0.55)] active:scale-95 disabled:opacity-60"
            >
              {spinning ? '...' : 'SPIN'}
            </button>
          </div>
        </div>

        {/* 5 Milestone Chests */}
        <MilestoneChestsBar
          totalWagered={props.totalWagered}
          claimedChests={props.claimedChests}
          onClaimChest={props.onClaimChest}
        />
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. SUPER GEMS (Golden Aztec / Mayan Temple 3x3 Gem Reels + 4th Multiplier Reel!)
 *    - Matches video (1:33–1:43): Sandstone Gold Temple, Ruby/Sapphire/Emerald/WILD
 *      + WIN Multiplier reel (1x, 2x, 3x, 5x, 10x, 15x), TURBO & AUTO!
 * ============================================================================ */
type GemSym = 'WILD' | 'RUBY' | 'SAPPHIRE' | 'EMERALD' | 'A' | 'K' | 'Q' | 'J';
const GEM_POOL: GemSym[] = ['WILD', 'RUBY', 'SAPPHIRE', 'EMERALD', 'A', 'K', 'Q', 'J'];
const MULT_REEL_VALUES = [1, 2, 3, 5, 10, 15];

function renderGemTile(sym: GemSym) {
  switch (sym) {
    case 'WILD':
      return (
        <div className="flex flex-col items-center justify-center">
          <span className="text-2xl leading-none">🦁</span>
          <span className="text-[9px] font-black text-[#FEF08A] bg-amber-900/90 px-1 rounded">
            WILD
          </span>
        </div>
      );
    case 'RUBY':
      return <span className="text-3xl leading-none drop-shadow-[0_0_8px_rgba(239,68,68,0.9)]">♦️</span>;
    case 'SAPPHIRE':
      return <span className="text-3xl leading-none drop-shadow-[0_0_8px_rgba(56,189,248,0.9)]">💠</span>;
    case 'EMERALD':
      return <span className="text-3xl leading-none drop-shadow-[0_0_8px_rgba(16,185,129,0.9)]">💚</span>;
    default:
      return (
        <span className="font-serif text-2xl font-black text-[#FEF08A] drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
          {sym}
        </span>
      );
  }
}

export function SuperGemsGame(props: GameRuntimeProps) {
  const [betIdx, setBetIdx] = useState(0);
  const [turbo, setTurbo] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [multWheel, setMultWheel] = useState<[number, number, number]>([15, 5, 1]);
  const [board, setBoard] = useState<GemSym[][]>([
    ['A', 'RUBY', 'WILD'],
    ['Q', 'SAPPHIRE', 'K'],
    ['J', 'EMERALD', 'A'],
  ]);
  const [bannerText, setBannerText] = useState('GOOD LUCK');
  const autoRef = useRef(false);
  autoRef.current = autoSpin;
  const intervalRef = useRef<number | null>(null);
  const nextAutoRef = useRef<number | null>(null);

  const betAmount = SLOT_BET_STEPS[betIdx] ?? 1000;

  useEffect(() => {
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      if (nextAutoRef.current) window.clearTimeout(nextAutoRef.current);
    };
  }, []);

  const spinGems = () => {
    if (spinning) return;
    if (props.chips < betAmount) {
      setAutoSpin(false);
      props.onToast('Not enough Coins! Lower Bet or tap + to Recharge.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-betAmount, betAmount, 0);
    setSpinning(true);
    setBannerText('SPINNING TEMPLE...');

    const randGem = () => GEM_POOL[Math.floor(Math.random() * GEM_POOL.length)];
    const randMult = () => MULT_REEL_VALUES[Math.floor(Math.random() * MULT_REEL_VALUES.length)];
    let ticks = 0;
    const maxTicks = turbo ? 6 : 11;

    intervalRef.current = window.setInterval(() => {
      ticks += 1;
      playWheelTick();
      setBoard([
        [randGem(), randGem(), randGem()],
        [randGem(), randGem(), randGem()],
        [randGem(), randGem(), randGem()],
      ]);
      setMultWheel([randMult(), randMult(), randMult()]);

      if (ticks >= maxTicks) {
        if (intervalRef.current) window.clearInterval(intervalRef.current);

        // Strict balanced house profit (~22% win frequency so big temple jackpots are rare!)
        const roll = Math.random();
        let midRow: GemSym[];
        let baseMult = 0;
        let activeMult = 1;

        if (roll < 0.01) {
          midRow = ['WILD', 'WILD', 'WILD'];
          baseMult = 10;
          activeMult = [5, 10, 15][Math.floor(Math.random() * 3)];
        } else if (roll < 0.05) {
          const g: GemSym = (['RUBY', 'SAPPHIRE', 'EMERALD'] as GemSym[])[Math.floor(Math.random() * 3)];
          midRow = [g, g, g];
          baseMult = 3;
          activeMult = [2, 3, 5][Math.floor(Math.random() * 3)];
        } else if (roll < 0.14) {
          const l: GemSym = (['A', 'K', 'Q', 'J'] as GemSym[])[Math.floor(Math.random() * 4)];
          midRow = [l, l, l];
          baseMult = 1.5;
          activeMult = [1, 2][Math.floor(Math.random() * 2)];
        } else if (roll < 0.22) {
          const g: GemSym = (['RUBY', 'EMERALD'] as GemSym[])[Math.floor(Math.random() * 2)];
          midRow = ['WILD', g, g];
          baseMult = 1.2;
          activeMult = [1, 2][Math.floor(Math.random() * 2)];
        } else {
          const shuffled = [...GEM_POOL].sort(() => Math.random() - 0.5);
          midRow = [shuffled[0], shuffled[1], shuffled[2]];
          baseMult = 0;
          activeMult = randMult();
        }

        setBoard([
          [randGem(), randGem(), randGem()],
          midRow,
          [randGem(), randGem(), randGem()],
        ]);
        setMultWheel([randMult(), activeMult, randMult()]);
        setSpinning(false);

        if (baseMult > 0) {
          const totalMult = Number((baseMult * activeMult).toFixed(1));
          const payout = Math.floor(betAmount * totalMult);
          props.onAdjustCoins(payout, 0, payout);
          playWinFanfare(totalMult >= 10);
          setBannerText(`TEMPLE WIN ×${totalMult}! +${formatCompactCoins(payout)}`);
          if (payout >= 200_000) props.onAnnounceGameWin?.('Super Gems', payout);
        } else {
          playRoundFinishChime();
          setBannerText('GOOD LUCK');
        }

        if (autoRef.current) {
          nextAutoRef.current = window.setTimeout(() => {
            if (autoRef.current) spinGems();
          }, turbo ? 550 : 950);
        }
      }
    }, turbo ? 55 : 85);
  };

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#78350F] via-[#451A03] to-[#270E02] text-white flex flex-col">
      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        accentBg="bg-[#3B1706]/90"
        helpText="Super Gems Mayan Temple! Match 3 gems or Lion WILD on the middle line — your payout is multiplied by the golden 4th WIN Multiplier Reel (up to 15×)!"
      />

      <div className="relative z-10 px-3 pt-1 pb-3 space-y-2.5">
        {/* Temple Crest Header */}
        <div className="py-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#92400E] border-2 border-[#FEF08A] text-center shadow">
          <span className="text-sm font-black tracking-[0.18em] text-[#FEF9C3] drop-shadow">
            🏛️ SUPER GEMS 🏛️
          </span>
        </div>

        {/* 3x3 Sandstone Gem Reels + 4th WIN Multiplier Reel */}
        <div className="rounded-2xl p-2 bg-gradient-to-b from-[#B45309] to-[#713F12] border-[3px] border-[#FDE047] shadow-[0_10px_30px_rgba(0,0,0,0.75)]">
          <div className="grid grid-cols-4 gap-1.5">
            {/* 3 Gem Columns */}
            {[0, 1, 2].map((col) => (
              <div
                key={col}
                className="flex flex-col gap-1 bg-[#2B1204] p-1 rounded-xl border border-[#F59E0B]/60"
              >
                {[0, 1, 2].map((row) => (
                  <div
                    key={row}
                    className={`h-14 rounded-lg flex items-center justify-center border ${
                      row === 1
                        ? 'bg-gradient-to-b from-[#FEF3C7]/25 to-[#B45309]/45 border-[#FDE047]'
                        : 'bg-[#1F0D04] border-[#78350F]/60 opacity-75'
                    } ${spinning ? 'animate-pulse scale-95' : ''}`}
                  >
                    {renderGemTile(board[row][col])}
                  </div>
                ))}
              </div>
            ))}

            {/* 4th Column: WIN Multiplier Reel */}
            <div className="flex flex-col gap-1 bg-[#1B102E] p-1 rounded-xl border-2 border-[#FDE047]">
              <span className="text-[8px] font-black text-center text-[#FEF08A] leading-none pt-0.5">
                WIN MULT
              </span>
              {multWheel.map((m, rIdx) => (
                <div
                  key={rIdx}
                  className={`flex-1 rounded-lg flex items-center justify-center font-mono font-black ${
                    rIdx === 1
                      ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1A0D02] text-base shadow-[0_0_12px_rgba(253,224,71,0.85)]'
                      : 'bg-white/10 text-amber-200/80 text-xs'
                  }`}
                >
                  {m}×
                </div>
              ))}
            </div>
          </div>

          {/* GOOD LUCK Marquee Banner */}
          <div className="mt-2 py-1.5 rounded-xl bg-[#270E02] border border-[#F59E0B]/70 text-center">
            <span className="font-serif text-sm font-black tracking-widest text-[#FEF08A]">
              {bannerText}
            </span>
          </div>

          {/* Bet Stepper Row */}
          <div className="mt-2 flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => {
                playChipSound();
                setBetIdx((i) => Math.max(0, i - 1));
              }}
              className="w-9 h-9 rounded-full bg-[#270E02] border border-[#FDE047] flex items-center justify-center text-[#FDE047] active:scale-95"
            >
              <Minus className="w-4 h-4" />
            </button>
            <div className="flex-1 py-1.5 rounded-full bg-black/50 border border-[#FDE047]/60 text-center font-mono text-xs font-black text-[#FEF08A]">
              BET: {formatCompactCoins(betAmount)}
            </div>
            <button
              type="button"
              onClick={() => {
                playChipSound();
                setBetIdx((i) => Math.min(SLOT_BET_STEPS.length - 1, i + 1));
              }}
              className="w-9 h-9 rounded-full bg-[#270E02] border border-[#FDE047] flex items-center justify-center text-[#FDE047] active:scale-95"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom Controls: Circular Gold Spin + TURBO + AUTO */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="text-left text-[11px] font-mono">
              <p className="text-amber-200/80 text-[9px] uppercase">Today Win</p>
              <p className="font-black text-[#FDE047]">{formatCompactCoins(props.todayWin)}</p>
            </div>

            <button
              type="button"
              disabled={spinning}
              onClick={spinGems}
              className="w-16 h-16 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#B45309] border-[4px] border-white text-[#1A0D02] flex items-center justify-center shadow-[0_0_24px_rgba(250,204,21,0.75)] active:scale-95 disabled:opacity-60"
              aria-label="Spin Super Gems"
            >
              <RefreshCw className={`w-7 h-7 stroke-[2.8] ${spinning ? 'animate-spin' : ''}`} />
            </button>

            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => setTurbo((t) => !t)}
                className={`px-3 py-1 rounded-lg text-[10px] font-black border flex items-center gap-1 ${
                  turbo
                    ? 'bg-[#FDE047] text-[#1A0D02] border-white'
                    : 'bg-[#270E02] text-amber-200 border-[#F59E0B]/60'
                }`}
              >
                <Zap className="w-3 h-3" /> TURBO
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !autoSpin;
                  setAutoSpin(next);
                  if (next && !spinning) spinGems();
                }}
                className={`px-3 py-1 rounded-lg text-[10px] font-black border ${
                  autoSpin
                    ? 'bg-emerald-400 text-[#052E16] border-white'
                    : 'bg-[#270E02] text-amber-200 border-[#F59E0B]/60'
                }`}
              >
                AUTO
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. CRASH ROCKET (Deep Space Neon Blue Rocket Multiplier with 1K–20M Chips)
 * ============================================================================ */
export function CrashRocketGame(props: GameRuntimeProps) {
  const [phase, setPhase] = useState<'idle' | 'flying' | 'crashed' | 'cashed'>('idle');
  const [multiplier, setMultiplier] = useState(1.0);
  const [activeBet, setActiveBet] = useState(0);
  const [history, setHistory] = useState<number[]>([2.45, 1.32, 5.18, 1.84, 3.6]);
  const intervalRef = useRef<number | null>(null);
  const crashAtRef = useRef(2.0);

  useEffect(() => {
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, []);

  const handleLaunch = () => {
    if (phase === 'flying') return;
    if (props.chips < props.selectedChip) {
      props.onToast('Not enough Coins! Lower chip or tap + to Recharge.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-props.selectedChip, props.selectedChip, 0);
    setActiveBet(props.selectedChip);
    setMultiplier(1.0);
    setPhase('flying');

    const r = Math.random();
    crashAtRef.current = Number(Math.max(1.08, Math.min(12, 0.92 / (1 - r * 0.9))).toFixed(2));

    if (intervalRef.current) window.clearInterval(intervalRef.current);
    intervalRef.current = window.setInterval(() => {
      setMultiplier((prev) => {
        const next = Number((prev + 0.04 + prev * 0.024).toFixed(2));
        if (next >= crashAtRef.current) {
          if (intervalRef.current) window.clearInterval(intervalRef.current);
          playRoundFinishChime();
          setPhase('crashed');
          setHistory((h) => [crashAtRef.current, ...h.slice(0, 6)]);
          return crashAtRef.current;
        }
        return next;
      });
    }, 90);
  };

  const handleCashout = () => {
    if (phase !== 'flying') return;
    if (intervalRef.current) window.clearInterval(intervalRef.current);
    const payout = Math.floor(activeBet * multiplier);
    props.onAdjustCoins(payout, 0, payout);
    playWinFanfare(multiplier >= 3);
    setPhase('cashed');
    setHistory((h) => [multiplier, ...h.slice(0, 6)]);
    props.onToast(`Cashed out at ${multiplier.toFixed(2)}×! +${formatCompactCoins(payout)}`);
    if (payout >= 200_000) props.onAnnounceGameWin?.('Crash Rocket', payout);
  };

  return (
    <div className="relative overflow-hidden bg-[radial-gradient(circle_at_top,#1D4ED8_0%,#0F172A_62%,#020617_100%)] text-white flex flex-col">
      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        accentBg="bg-[#020617]/75"
        helpText="Crash Rocket! Launch with any chip (1K–20M) and tap CASH OUT before the rocket explodes!"
      />
      <div className="p-3.5 space-y-3 text-center">
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          {history.map((h, i) => (
            <span
              key={`${h}-${i}`}
              className={`px-2 py-0.5 rounded-lg font-mono text-[11px] font-bold ${
                h >= 2 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {h.toFixed(2)}×
            </span>
          ))}
        </div>

        <div className="py-4 flex flex-col items-center">
          <Rocket
            className={`w-12 h-12 mb-2 transition ${
              phase === 'flying'
                ? 'text-amber-300 -rotate-45 animate-bounce'
                : phase === 'crashed'
                  ? 'text-rose-500 rotate-45'
                  : 'text-sky-300'
            }`}
          />
          <div
            className={`font-mono text-5xl font-black tabular-nums ${
              phase === 'crashed'
                ? 'text-rose-400'
                : phase === 'cashed'
                  ? 'text-emerald-400'
                  : 'text-white'
            }`}
          >
            {multiplier.toFixed(2)}×
          </div>
          <p className="text-xs text-sky-200/80 mt-1">
            {phase === 'flying'
              ? 'Cash out before the rocket explodes!'
              : phase === 'crashed'
                ? 'BOOM! Rocket crashed — launch again!'
                : phase === 'cashed'
                  ? 'Winner! Cashed out safely!'
                  : 'Launch rocket and cash out for huge multipliers'}
          </p>
        </div>

        {phase === 'flying' ? (
          <button
            type="button"
            onClick={handleCashout}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 text-[#052E16] font-black text-sm shadow-lg active:scale-95"
          >
            CASH OUT (+{formatCompactCoins(Math.floor(activeBet * multiplier))})
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLaunch}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-500 text-white font-black text-sm shadow-lg active:scale-95"
          >
            LAUNCH ({formatCompactCoins(props.selectedChip)} COINS)
          </button>
        )}

        <PokerChipBar selectedChip={props.selectedChip} onSelectChip={props.onSelectChip} />
      </div>
    </div>
  );
}
