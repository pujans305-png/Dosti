import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  RoundCelebrationOverlay,
} from './GameSharedUI';
import {
  getGlobalRoundState,
  pickSeededInt,
  pickSeededWeightedIndex,
  type GlobalRoundConfig,
  type GlobalRoundSnapshot,
} from './globalSync';
import {
  buildTop3RoundWinners,
  type GameRuntimeProps,
  type RoundCelebrationData,
} from './gameTypes';

/** Shared live hook subscribing to the global deterministic round clock (synced across ALL users!) */
function useGlobalRoundClock(cfg: GlobalRoundConfig): GlobalRoundSnapshot {
  const [snap, setSnap] = useState<GlobalRoundSnapshot>(() => getGlobalRoundState(cfg));
  useEffect(() => {
    setSnap(getGlobalRoundState(cfg));
    const id = window.setInterval(() => {
      setSnap(getGlobalRoundState(cfg));
    }, 120);
    return () => window.clearInterval(id);
  }, [cfg.gameId, cfg.betSec, cfg.spinSec, cfg.resultSec]);
  return snap;
}

/* ============================================================================
 * 1. LUCKY 77 PRO (Globally Synced 11s Betting -> 4s Spin -> 5s Result)
 *    - Every user sees the EXACT same timer, spin, winner & history!
 *    - Non-clickable countdown (cannot manually force-spin!)
 * ============================================================================ */
type Lucky77Key = 'watermelon' | '77' | 'mango';

const LUCKY77_CFG: GlobalRoundConfig = {
  gameId: 'lucky77_pro',
  betSec: 11,
  spinSec: 4,
  resultSec: 5,
};

const LUCKY77_SLICES: Array<{ key: Lucky77Key; emoji: string; label: string; color: string }> = [
  { key: '77', emoji: '77', label: '77', color: '#E11D48' },
  { key: 'watermelon', emoji: '🍉', label: 'Watermelon', color: '#FFF7E6' },
  { key: 'mango', emoji: '🥭', label: 'Mango', color: '#FDE68A' },
  { key: 'watermelon', emoji: '🍉', label: 'Watermelon', color: '#FFF7E6' },
  { key: 'mango', emoji: '🥭', label: 'Mango', color: '#FDE68A' },
  { key: 'watermelon', emoji: '🍉', label: 'Watermelon', color: '#FFF7E6' },
  { key: '77', emoji: '77', label: '77', color: '#E11D48' },
  { key: 'mango', emoji: '🥭', label: 'Mango', color: '#FDE68A' },
  { key: 'watermelon', emoji: '🍉', label: 'Watermelon', color: '#FFF7E6' },
  { key: 'mango', emoji: '🥭', label: 'Mango', color: '#FDE68A' },
  { key: 'watermelon', emoji: '🍉', label: 'Watermelon', color: '#FFF7E6' },
  { key: 'mango', emoji: '🥭', label: 'Mango', color: '#FDE68A' },
];

const LUCKY77_OPTIONS: Array<{
  key: Lucky77Key;
  label: string;
  emoji: string;
  mult: number;
  weight: number;
}> = [
  { key: 'watermelon', label: 'Watermelon', emoji: '🍉', mult: 2, weight: 45 },
  { key: '77', label: 'Lucky 77', emoji: '77', mult: 8, weight: 10 },
  { key: 'mango', label: 'Mango', emoji: '🥭', mult: 2, weight: 45 },
];

const LUCKY77_WEIGHTS = LUCKY77_OPTIONS.map((o) => o.weight);

function getLucky77Outcome(roundId: number) {
  const optIdx = pickSeededWeightedIndex('lucky77_pro', roundId, LUCKY77_WEIGHTS);
  const opt = LUCKY77_OPTIONS[optIdx];
  const matchingSlices = LUCKY77_SLICES.map((s, i) => (s.key === opt.key ? i : -1)).filter(
    (i) => i >= 0
  );
  const sliceIndex =
    matchingSlices[pickSeededInt(`lucky77_pro:${roundId}:slice`, 0, matchingSlices.length - 1)];
  return { opt, sliceIndex };
}

export function Lucky77ProGame(props: GameRuntimeProps) {
  const clock = useGlobalRoundClock(LUCKY77_CFG);
  const [bets, setBets] = useState<{ roundId: number; map: Record<Lucky77Key, number> }>({
    roundId: clock.roundId,
    map: { watermelon: 0, '77': 0, mango: 0 },
  });
  const [wheelDeg, setWheelDeg] = useState(0);
  const [dismissedRound, setDismissedRound] = useState<number | null>(null);
  const [settledCelebration, setSettledCelebration] = useState<{
    roundId: number;
    data: RoundCelebrationData;
  } | null>(null);

  const betsRef = useRef(bets);
  betsRef.current = bets;
  const spunRoundRef = useRef<number>(-1);
  const settledRoundRef = useRef<number>(-1);
  const tickIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
    };
  }, []);

  // Reset user's bets cleanly when a brand-new global round begins
  useEffect(() => {
    setBets((prev) =>
      prev.roundId === clock.roundId
        ? prev
        : { roundId: clock.roundId, map: { watermelon: 0, '77': 0, mango: 0 } }
    );
  }, [clock.roundId]);

  // Synchronized wheel spin when global clock enters 'spinning'
  useEffect(() => {
    if (clock.phase !== 'spinning' || spunRoundRef.current === clock.roundId) return;
    spunRoundRef.current = clock.roundId;

    const { sliceIndex } = getLucky77Outcome(clock.roundId);
    const sliceAngle = 360 / LUCKY77_SLICES.length;
    const targetAngle = 360 - (sliceIndex * sliceAngle + sliceAngle / 2);

    setWheelDeg((prev) => {
      const mod = ((prev % 360) + 360) % 360;
      const delta = (targetAngle - mod + 360) % 360;
      return prev + 1800 + delta;
    });

    if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
    tickIntervalRef.current = window.setInterval(() => playWheelTick(), 145);
    const stopTimer = window.setTimeout(() => {
      if (tickIntervalRef.current) {
        window.clearInterval(tickIntervalRef.current);
        tickIntervalRef.current = null;
      }
    }, Math.max(400, LUCKY77_CFG.spinSec * 1000 - clock.elapsedInPhaseMs - 200));
    return () => window.clearTimeout(stopTimer);
  }, [clock.phase, clock.roundId, clock.elapsedInPhaseMs]);

  // Synchronized settlement & Top 3 celebration when global clock enters 'result'
  useEffect(() => {
    if (clock.phase !== 'result' || settledRoundRef.current === clock.roundId) return;
    settledRoundRef.current = clock.roundId;

    const { opt } = getLucky77Outcome(clock.roundId);
    const cur =
      betsRef.current.roundId === clock.roundId
        ? betsRef.current.map
        : { watermelon: 0, '77': 0, mango: 0 };
    const myTotalBet = cur.watermelon + cur['77'] + cur.mango;
    const myWin = cur[opt.key] * opt.mult;

    if (myWin > 0) {
      props.onAdjustCoins(myWin, 0, myWin);
      playWinFanfare(opt.mult >= 8);
      if (myWin >= 100_000) props.onAnnounceGameWin?.('Lucky77 Pro', myWin);
    } else {
      playRoundFinishChime();
    }

    setSettledCelebration({
      roundId: clock.roundId,
      data: {
        gameName: 'Lucky77 Pro',
        winnerEmoji: opt.key === '77' ? '7️⃣' : opt.emoji,
        winnerLabel: opt.label,
        winnerMult: opt.mult,
        myBet: myTotalBet,
        myWin,
        top3: buildTop3RoundWinners({
          gameId: 'lucky77_pro',
          roundId: clock.roundId,
          myName: props.displayName,
          myWin,
          multiplier: opt.mult,
          roomPlayers: props.roomPlayers,
        }),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock.phase, clock.roundId]);

  // Deterministic shared history across all users
  const syncedHistory = useMemo(() => {
    const startRound = clock.phase === 'result' ? clock.roundId : clock.roundId - 1;
    return Array.from({ length: 10 }, (_, i) => getLucky77Outcome(startRound - i).opt.key);
  }, [clock.roundId, clock.phase]);

  const currentBets =
    bets.roundId === clock.roundId ? bets.map : { watermelon: 0, '77': 0, mango: 0 };

  const placeBet = (key: Lucky77Key) => {
    if (clock.phase !== 'betting') {
      props.onToast('Betting closed! Wait for the next synchronized round.');
      return;
    }
    if (props.chips < props.selectedChip) {
      props.onToast('Not enough Coins! Tap + to Recharge or pick a smaller chip.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-props.selectedChip, props.selectedChip, 0);
    setBets((prev) => {
      const base =
        prev.roundId === clock.roundId ? prev.map : { watermelon: 0, '77': 0, mango: 0 };
      return {
        roundId: clock.roundId,
        map: { ...base, [key]: base[key] + props.selectedChip },
      };
    });
  };

  const activeCelebration =
    clock.phase === 'result' &&
    settledCelebration?.roundId === clock.roundId &&
    dismissedRound !== clock.roundId
      ? settledCelebration.data
      : null;

  return (
    <div className="relative overflow-hidden bg-[radial-gradient(circle_at_50%_22%,#5B21B6_0%,#2E1065_48%,#13072E_100%)] text-white flex flex-col">
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          background:
            'repeating-conic-gradient(from 0deg at 50% 34%, rgba(250,204,21,0.22) 0deg 12deg, transparent 12deg 30deg)',
        }}
      />

      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        helpText="Live Synced Lucky77 Pro! Every player shares the exact same 11s countdown & spin. Pick a chip (1K–20M) and bet on Watermelon (×2), Red 77 (×8), or Mango (×2)."
      />

      <div className="relative z-10 px-3 pt-1 pb-3 space-y-2.5">
        {/* Golden Roulette Wheel */}
        <div className="relative flex flex-col items-center">
          <div className="relative z-20 -mb-3 flex flex-col items-center">
            <div className="w-8 h-7 rounded-t-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] border border-white flex items-center justify-center shadow-lg">
              <span className="w-3 h-3 rounded-full bg-rose-600 border border-[#FEF08A]" />
            </div>
            <div className="w-0 h-0 border-l-[9px] border-l-transparent border-r-[9px] border-r-transparent border-t-[13px] border-t-[#FDE047] drop-shadow" />
          </div>

          <div className="relative w-[242px] h-[242px] rounded-full p-[10px] bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#92400E] shadow-[0_0_40px_rgba(250,204,21,0.5)]">
            <div
              className="relative w-full h-full rounded-full overflow-hidden border-[3px] border-[#78350F] shadow-inner transition-transform duration-[3600ms] ease-[cubic-bezier(0.12,0.85,0.18,1)]"
              style={{
                transform: `rotate(${wheelDeg}deg)`,
                background: `conic-gradient(${LUCKY77_SLICES.map(
                  (s, i) => `${s.color} ${i * 30}deg ${(i + 1) * 30}deg`
                ).join(', ')})`,
              }}
            >
              {LUCKY77_SLICES.map((slice, idx) => (
                <div
                  key={idx}
                  className="absolute inset-0 flex items-start justify-center pt-2.5 pointer-events-none"
                  style={{ transform: `rotate(${idx * 30 + 15}deg)` }}
                >
                  {slice.key === '77' ? (
                    <span className="text-sm font-black italic text-[#FEF08A] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tracking-tighter">
                      77
                    </span>
                  ) : (
                    <span className="text-lg leading-none drop-shadow">{slice.emoji}</span>
                  )}
                </div>
              ))}
            </div>

            {/* Non-Clickable Synced Countdown Hub */}
            <div className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[74px] h-[74px] rounded-full bg-gradient-to-b from-[#DC2626] via-[#991B1B] to-[#450A0A] border-[4px] border-[#FEF08A] shadow-[0_0_24px_rgba(250,204,21,0.85)] flex flex-col items-center justify-center">
              {clock.phase === 'betting' ? (
                <>
                  <span className="font-mono text-3xl font-black text-[#FEF08A] leading-none">
                    {clock.betSecondsLeft}
                  </span>
                  <span className="text-[8px] font-black text-amber-200 uppercase">LIVE</span>
                </>
              ) : (
                <span className="text-[10px] font-black text-[#FEF08A] animate-pulse">
                  {clock.phase === 'spinning' ? 'SPIN' : `${clock.resultSecondsLeft}s`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* TODAY'S WIN Pill */}
        <div className="mx-auto max-w-[230px] px-3.5 py-1 rounded-full bg-black/55 border border-[#FDE047]/55 flex items-center justify-between text-xs">
          <span className="font-extrabold text-[#FDE68A] tracking-wide text-[11px]">
            TODAY&apos;S WIN
          </span>
          <span className="font-mono font-black text-[#FDE047]">
            {props.todayWin.toLocaleString()}
          </span>
        </div>

        {/* Synced Results History Strip */}
        <div className="rounded-xl bg-[#1A0D3D]/90 border border-indigo-400/35 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-extrabold text-amber-200 shrink-0">Results:</span>
          {syncedHistory.map((k, i) => (
            <span
              key={`${k}-${i}`}
              className={`relative w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 ${
                i === 0 ? 'bg-amber-400/30 border border-[#FDE047] shadow' : 'bg-white/10'
              }`}
            >
              {k === '77' ? (
                <span className="font-black text-[10px] text-rose-400">77</span>
              ) : k === 'watermelon' ? (
                '🍉'
              ) : (
                '🥭'
              )}
            </span>
          ))}
        </div>

        {/* 3 Bet Boxes */}
        <div className="grid grid-cols-3 gap-2">
          {LUCKY77_OPTIONS.map((opt) => {
            const myAmt = currentBets[opt.key];
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => placeBet(opt.key)}
                className={`relative rounded-2xl py-2.5 px-2 flex flex-col items-center justify-center border-2 transition active:scale-95 ${
                  myAmt > 0
                    ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] border-[#FDE047] shadow-[0_0_18px_rgba(253,224,71,0.5)]'
                    : 'bg-gradient-to-b from-[#1E40AF] to-[#172554] border-[#60A5FA]/65 hover:border-[#FDE047]'
                }`}
              >
                {opt.key === '77' ? (
                  <span className="text-3xl font-black italic leading-none text-rose-500 drop-shadow-[0_2px_6px_rgba(254,240,138,0.85)]">
                    77
                  </span>
                ) : (
                  <span className="text-3xl leading-none drop-shadow">{opt.emoji}</span>
                )}
                <span className="mt-1 font-mono text-sm font-black text-[#FEF08A]">
                  ×{opt.mult}
                </span>
                <span className="mt-0.5 px-2 py-0.2 rounded-full bg-black/45 font-mono text-[10px] font-bold text-white">
                  {myAmt > 0 ? formatCompactCoins(myAmt) : '0'}
                </span>
              </button>
            );
          })}
        </div>

        <PokerChipBar selectedChip={props.selectedChip} onSelectChip={props.onSelectChip} />

        <MilestoneChestsBar
          totalWagered={props.totalWagered}
          claimedChests={props.claimedChests}
          onClaimChest={props.onClaimChest}
        />
      </div>

      <RoundCelebrationOverlay
        data={activeCelebration}
        onDismiss={() => setDismissedRound(clock.roundId)}
      />
    </div>
  );
}

/* ============================================================================
 * 2. GREEDY BABY (Globally Synced 25s Bet -> 4s Spin -> 5s Result)
 * ============================================================================ */
interface WheelPod {
  id: string;
  label: string;
  emoji: string;
  mult: number;
  weight: number;
  group: 'left' | 'right';
}

const GREEDY_BABY_CFG: GlobalRoundConfig = {
  gameId: 'greedy_baby',
  betSec: 25,
  spinSec: 4,
  resultSec: 5,
};

const GREEDY_BABY_PODS: WheelPod[] = [
  { id: 'apple', label: 'Apple', emoji: '🍎', mult: 5, weight: 17, group: 'left' },
  { id: 'lemon', label: 'Lemon', emoji: '🍋', mult: 5, weight: 17, group: 'left' },
  { id: 'strawberry', label: 'Berry', emoji: '🍓', mult: 5, weight: 17, group: 'left' },
  { id: 'mango', label: 'Mango', emoji: '🥭', mult: 5, weight: 17, group: 'left' },
  { id: 'fish', label: 'Fish', emoji: '🐟', mult: 10, weight: 9, group: 'right' },
  { id: 'burger', label: 'Burger', emoji: '🍔', mult: 15, weight: 6, group: 'right' },
  { id: 'pizza', label: 'Pizza', emoji: '🍕', mult: 25, weight: 3, group: 'right' },
  { id: 'chicken', label: 'Chicken', emoji: '🍗', mult: 45, weight: 1.5, group: 'right' },
];

const GREEDY_BABY_WEIGHTS = GREEDY_BABY_PODS.map((p) => p.weight);

/** Computes deterministic chase cursor index during global spinning phase so every user sees the exact same lit pod */
function getSyncedChaseIdx(elapsedMs: number, spinDurationMs: number, winIdx: number, count: number): number {
  const progress = Math.min(1, Math.max(0, elapsedMs / spinDurationMs));
  // Ease-out curve from step 0 to totalSteps landing squarely on winIdx
  const eased = 1 - Math.pow(1 - progress, 2.6);
  const totalSteps = count * 3 + winIdx;
  const currentStep = Math.min(totalSteps, Math.floor(eased * totalSteps));
  return currentStep % count;
}

export function GreedyBabyGame(props: GameRuntimeProps) {
  const clock = useGlobalRoundClock(GREEDY_BABY_CFG);
  const [bets, setBets] = useState<{ roundId: number; map: Record<string, number> }>({
    roundId: clock.roundId,
    map: {},
  });
  const [dismissedRound, setDismissedRound] = useState<number | null>(null);
  const [settledCelebration, setSettledCelebration] = useState<{
    roundId: number;
    data: RoundCelebrationData;
  } | null>(null);

  const betsRef = useRef(bets);
  betsRef.current = bets;
  const settledRoundRef = useRef<number>(-1);
  const lastHighlightRef = useRef<number>(-1);

  const winIdx = useMemo(
    () => pickSeededWeightedIndex('greedy_baby', clock.roundId, GREEDY_BABY_WEIGHTS),
    [clock.roundId]
  );

  const activeHighlightIdx =
    clock.phase === 'spinning'
      ? getSyncedChaseIdx(clock.elapsedInPhaseMs, GREEDY_BABY_CFG.spinSec * 1000, winIdx, 8)
      : clock.phase === 'result'
        ? winIdx
        : -1;

  // Tick audio cleanly whenever the synced chase cursor advances
  useEffect(() => {
    if (clock.phase === 'spinning' && activeHighlightIdx !== lastHighlightRef.current) {
      lastHighlightRef.current = activeHighlightIdx;
      playWheelTick();
    }
  }, [clock.phase, activeHighlightIdx]);

  // Reset bets when a new round begins
  useEffect(() => {
    setBets((prev) => (prev.roundId === clock.roundId ? prev : { roundId: clock.roundId, map: {} }));
  }, [clock.roundId]);

  // Settle round once when entering result phase
  useEffect(() => {
    if (clock.phase !== 'result' || settledRoundRef.current === clock.roundId) return;
    settledRoundRef.current = clock.roundId;

    const winPod = GREEDY_BABY_PODS[winIdx];
    const cur = betsRef.current.roundId === clock.roundId ? betsRef.current.map : {};
    const myTotalBet = Object.values(cur).reduce((s, v) => s + v, 0);
    const myWin = (cur[winPod.id] ?? 0) * winPod.mult;

    if (myWin > 0) {
      props.onAdjustCoins(myWin, 0, myWin);
      playWinFanfare(winPod.mult >= 15);
      if (myWin >= 100_000) props.onAnnounceGameWin?.('GreedyBaby', myWin);
    } else {
      playRoundFinishChime();
    }

    setSettledCelebration({
      roundId: clock.roundId,
      data: {
        gameName: 'GreedyBaby',
        winnerEmoji: winPod.emoji,
        winnerLabel: winPod.label,
        winnerMult: winPod.mult,
        myBet: myTotalBet,
        myWin,
        top3: buildTop3RoundWinners({
          gameId: 'greedy_baby',
          roundId: clock.roundId,
          myName: props.displayName,
          myWin,
          multiplier: winPod.mult,
          roomPlayers: props.roomPlayers,
        }),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock.phase, clock.roundId, winIdx]);

  const syncedHistory = useMemo(() => {
    const startRound = clock.phase === 'result' ? clock.roundId : clock.roundId - 1;
    return Array.from({ length: 9 }, (_, i) => {
      const idx = pickSeededWeightedIndex('greedy_baby', startRound - i, GREEDY_BABY_WEIGHTS);
      return GREEDY_BABY_PODS[idx].emoji;
    });
  }, [clock.roundId, clock.phase]);

  const currentBets = bets.roundId === clock.roundId ? bets.map : {};

  const placeBet = (podId: string) => {
    if (clock.phase !== 'betting') {
      props.onToast('Betting closed! Wait for next round.');
      return;
    }
    if (props.chips < props.selectedChip) {
      props.onToast('Not enough Coins! Tap + to Recharge or lower chip.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-props.selectedChip, props.selectedChip, 0);
    setBets((prev) => {
      const base = prev.roundId === clock.roundId ? prev.map : {};
      return {
        roundId: clock.roundId,
        map: { ...base, [podId]: (base[podId] ?? 0) + props.selectedChip },
      };
    });
  };

  const placeGroupBet = (group: 'left' | 'right') => {
    if (clock.phase !== 'betting') {
      props.onToast('Betting closed! Wait for next round.');
      return;
    }
    const targets = GREEDY_BABY_PODS.filter((p) => p.group === group);
    const totalNeeded = props.selectedChip * targets.length;
    if (props.chips < totalNeeded) {
      props.onToast(`Need ${formatCompactCoins(totalNeeded)} Coins to bet all 4!`);
      return;
    }
    playChipSound();
    props.onAdjustCoins(-totalNeeded, totalNeeded, 0);
    setBets((prev) => {
      const base = prev.roundId === clock.roundId ? { ...prev.map } : {};
      targets.forEach((t) => {
        base[t.id] = (base[t.id] ?? 0) + props.selectedChip;
      });
      return { roundId: clock.roundId, map: base };
    });
  };

  const activeCelebration =
    clock.phase === 'result' &&
    settledCelebration?.roundId === clock.roundId &&
    dismissedRound !== clock.roundId
      ? settledCelebration.data
      : null;

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#172554] via-[#1E3A8A] to-[#312E81] text-white flex flex-col">
      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        accentBg="bg-[#0F172A]/60"
        helpText="Live Synced GreedyBaby! All players share the exact same 25s timer & wheel result. Pick a chip (1K–20M) and bet on foods or Fruit / Meat!"
      />

      <div className="relative z-10 px-3 pt-1 pb-3 space-y-2.5">
        <div className="relative w-[290px] h-[282px] mx-auto">
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[212px] h-[212px] rounded-full border-[6px] border-[#F59E0B]/70 shadow-[0_0_24px_rgba(245,158,11,0.35)] pointer-events-none" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[150px] h-[150px] rounded-full border-2 border-dashed border-sky-300/35 pointer-events-none" />

          {GREEDY_BABY_PODS.map((pod, idx) => {
            const angleRad = ((idx * 45 - 90) * Math.PI) / 180;
            const cx = 145 + Math.cos(angleRad) * 106;
            const cy = 141 + Math.sin(angleRad) * 106;
            const active = activeHighlightIdx === idx && clock.phase === 'spinning';
            const won = activeHighlightIdx === idx && clock.phase === 'result';
            const myBet = currentBets[pod.id] ?? 0;

            return (
              <button
                key={pod.id}
                type="button"
                onClick={() => placeBet(pod.id)}
                style={{ left: `${cx}px`, top: `${cy}px`, transform: 'translate(-50%, -50%)' }}
                className={`absolute w-[66px] h-[66px] rounded-full flex flex-col items-center justify-center border-[3px] transition ${
                  won
                    ? 'bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] border-white scale-115 shadow-[0_0_26px_rgba(253,224,71,0.95)] z-20'
                    : active
                      ? 'bg-gradient-to-b from-[#FDE047] to-[#EA580C] border-white scale-110 shadow-[0_0_18px_rgba(251,146,60,0.9)] z-10'
                      : myBet > 0
                        ? 'bg-gradient-to-b from-[#FEF9C3] to-[#FDE047] border-[#F97316] shadow-[0_0_14px_rgba(249,115,22,0.7)]'
                        : 'bg-gradient-to-b from-[#FFFBEB] to-[#FDE68A] border-[#D97706] hover:scale-105'
                }`}
              >
                <span className="text-2xl leading-none select-none">{pod.emoji}</span>
                <span className="text-[10px] font-black text-[#9A3412] leading-none mt-0.5">
                  ×{pod.mult}
                </span>
                {myBet > 0 && (
                  <span className="absolute -bottom-2 px-1.5 py-[1px] rounded-full bg-emerald-600 text-white font-mono text-[8px] font-black shadow">
                    {formatCompactCoins(myBet)}
                  </span>
                )}
              </button>
            );
          })}

          {/* Non-Clickable Synced Elephant Countdown Hub */}
          <div className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[98px] h-[98px] rounded-full bg-gradient-to-b from-[#EF4444] via-[#DC2626] to-[#991B1B] border-[4px] border-[#FEF08A] shadow-[0_0_28px_rgba(239,68,68,0.65)] flex flex-col items-center justify-center">
            <span className="text-3xl leading-none drop-shadow">🐘</span>
            {clock.phase === 'betting' ? (
              <>
                <span className="text-[9px] font-extrabold text-[#FEF08A] leading-tight mt-0.5">
                  Bet Time
                </span>
                <span className="font-mono text-base font-black text-white leading-none">
                  {clock.betSecondsLeft}s
                </span>
              </>
            ) : (
              <span className="text-[10px] font-black text-[#FEF08A] mt-0.5">
                {clock.phase === 'spinning' ? 'SPINNING' : `WIN ${clock.resultSecondsLeft}s`}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => placeGroupBet('left')}
            className="absolute left-0 bottom-0 px-2.5 py-1 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 border border-[#FEF08A] text-[10px] font-black shadow-lg active:scale-95"
          >
            🥗 Fruit
          </button>
          <button
            type="button"
            onClick={() => placeGroupBet('right')}
            className="absolute right-0 bottom-0 px-2.5 py-1 rounded-xl bg-gradient-to-b from-orange-500 to-rose-700 border border-[#FEF08A] text-[10px] font-black shadow-lg active:scale-95"
          >
            🍕 Meat
          </button>
        </div>

        <div className="mx-auto max-w-[240px] px-3 py-1 rounded-full bg-[#1E1B4B]/80 border border-[#FDE047]/50 flex items-center justify-between text-xs">
          <span className="font-extrabold text-[#FEF08A] text-[11px]">TODAY&apos;S WIN</span>
          <span className="font-mono font-black text-[#FDE047]">
            {props.todayWin.toLocaleString()}
          </span>
        </div>

        <PokerChipBar selectedChip={props.selectedChip} onSelectChip={props.onSelectChip} />

        <MilestoneChestsBar
          totalWagered={props.totalWagered}
          claimedChests={props.claimedChests}
          onClaimChest={props.onClaimChest}
        />

        <div className="rounded-xl bg-black/35 border border-white/15 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-bold text-amber-200 shrink-0">Result:</span>
          {syncedHistory.map((emo, i) => (
            <span
              key={`${emo}-${i}`}
              className={`w-6 h-6 rounded-full flex items-center justify-center text-sm shrink-0 ${
                i === 0 ? 'bg-amber-400/35 border border-[#FDE047]' : 'bg-white/10'
              }`}
            >
              {emo}
            </span>
          ))}
        </div>
      </div>

      <RoundCelebrationOverlay
        data={activeCelebration}
        onDismiss={() => setDismissedRound(clock.roundId)}
      />
    </div>
  );
}

/* ============================================================================
 * 3. LUCKY FRUIT (Globally Synced 18s Bet -> 4s Chase -> 5s Result)
 * ============================================================================ */
interface FruitTile {
  id: string;
  label: string;
  emoji: string;
  mult: number;
  weight: number;
  isBonus?: boolean;
}

const LUCKY_FRUIT_CFG: GlobalRoundConfig = {
  gameId: 'lucky_fruit',
  betSec: 18,
  spinSec: 4,
  resultSec: 5,
};

const LUCKY_FRUIT_PERIMETER: FruitTile[] = [
  { id: 'orange', label: 'Orange', emoji: '🍊', mult: 5, weight: 16 },
  { id: 'lemon', label: 'Lemon', emoji: '🍋', mult: 5, weight: 16 },
  { id: 'grapes', label: 'Grapes', emoji: '🍇', mult: 5, weight: 16 },
  { id: 'cherry', label: 'Cherry', emoji: '🍒', mult: 5, weight: 16 },
  { id: 'super_lucky', label: 'Super Lucky', emoji: '🌟', mult: 12, weight: 3, isBonus: true },
  { id: 'apple', label: 'Apple', emoji: '🍎', mult: 10, weight: 10 },
  { id: 'watermelon', label: 'Melon', emoji: '🍉', mult: 15, weight: 7 },
  { id: 'mango', label: 'Mango', emoji: '🥭', mult: 25, weight: 3.5 },
  { id: 'strawberry', label: 'Berry', emoji: '🍓', mult: 45, weight: 1.5 },
  { id: 'lucky', label: 'Lucky', emoji: '🍀', mult: 8, weight: 4, isBonus: true },
];

const LUCKY_FRUIT_WEIGHTS = LUCKY_FRUIT_PERIMETER.map((t) => t.weight);

export function LuckyFruitGame(props: GameRuntimeProps) {
  const clock = useGlobalRoundClock(LUCKY_FRUIT_CFG);
  const [bets, setBets] = useState<{ roundId: number; map: Record<string, number> }>({
    roundId: clock.roundId,
    map: {},
  });
  const [dismissedRound, setDismissedRound] = useState<number | null>(null);
  const [settledCelebration, setSettledCelebration] = useState<{
    roundId: number;
    data: RoundCelebrationData;
  } | null>(null);

  const betsRef = useRef(bets);
  betsRef.current = bets;
  const settledRoundRef = useRef<number>(-1);
  const lastCursorRef = useRef<number>(-1);

  const winIdx = useMemo(
    () => pickSeededWeightedIndex('lucky_fruit', clock.roundId, LUCKY_FRUIT_WEIGHTS),
    [clock.roundId]
  );

  const activeCursorIdx =
    clock.phase === 'spinning'
      ? getSyncedChaseIdx(clock.elapsedInPhaseMs, LUCKY_FRUIT_CFG.spinSec * 1000, winIdx, 10)
      : clock.phase === 'result'
        ? winIdx
        : -1;

  useEffect(() => {
    if (clock.phase === 'spinning' && activeCursorIdx !== lastCursorRef.current) {
      lastCursorRef.current = activeCursorIdx;
      playWheelTick();
    }
  }, [clock.phase, activeCursorIdx]);

  useEffect(() => {
    setBets((prev) => (prev.roundId === clock.roundId ? prev : { roundId: clock.roundId, map: {} }));
  }, [clock.roundId]);

  useEffect(() => {
    if (clock.phase !== 'result' || settledRoundRef.current === clock.roundId) return;
    settledRoundRef.current = clock.roundId;

    const winTile = LUCKY_FRUIT_PERIMETER[winIdx];
    const cur = betsRef.current.roundId === clock.roundId ? betsRef.current.map : {};
    const myTotalBet = Object.values(cur).reduce((s, v) => s + v, 0);
    const myWin = winTile.isBonus
      ? Math.round(myTotalBet * (winTile.id === 'super_lucky' ? 3 : 2))
      : (cur[winTile.id] ?? 0) * winTile.mult;

    if (myWin > 0) {
      props.onAdjustCoins(myWin, 0, myWin);
      playWinFanfare(winTile.mult >= 15);
      if (myWin >= 100_000) props.onAnnounceGameWin?.('Lucky Fruit', myWin);
    } else {
      playRoundFinishChime();
    }

    setSettledCelebration({
      roundId: clock.roundId,
      data: {
        gameName: 'Lucky Fruit',
        winnerEmoji: winTile.emoji,
        winnerLabel: winTile.label,
        winnerMult: winTile.mult,
        myBet: myTotalBet,
        myWin,
        top3: buildTop3RoundWinners({
          gameId: 'lucky_fruit',
          roundId: clock.roundId,
          myName: props.displayName,
          myWin,
          multiplier: winTile.mult,
          roomPlayers: props.roomPlayers,
        }),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock.phase, clock.roundId, winIdx]);

  const currentBets = bets.roundId === clock.roundId ? bets.map : {};

  const placeBet = (tile: FruitTile) => {
    if (tile.isBonus) return;
    if (clock.phase !== 'betting') {
      props.onToast('Betting closed! Wait for next synchronized round.');
      return;
    }
    if (props.chips < props.selectedChip) {
      props.onToast('Not enough Coins! Tap + to Recharge.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-props.selectedChip, props.selectedChip, 0);
    setBets((prev) => {
      const base = prev.roundId === clock.roundId ? prev.map : {};
      return {
        roundId: clock.roundId,
        map: { ...base, [tile.id]: (base[tile.id] ?? 0) + props.selectedChip },
      };
    });
  };

  const renderTile = (tileIdx: number) => {
    const tile = LUCKY_FRUIT_PERIMETER[tileIdx];
    const isLit = activeCursorIdx === tileIdx && clock.phase === 'spinning';
    const isWin = activeCursorIdx === tileIdx && clock.phase === 'result';
    const myBet = currentBets[tile.id] ?? 0;

    return (
      <button
        key={tile.id}
        type="button"
        onClick={() => placeBet(tile)}
        className={`relative h-[68px] rounded-xl flex flex-col items-center justify-center border-2 transition ${
          isWin
            ? 'bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] border-white scale-105 shadow-[0_0_24px_rgba(253,224,71,0.95)] z-20'
            : isLit
              ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] border-white shadow-[0_0_16px_rgba(253,224,71,0.85)] z-10'
              : tile.isBonus
                ? 'bg-gradient-to-b from-[#065F46] to-[#022C22] border-[#34D399]/70'
                : myBet > 0
                  ? 'bg-gradient-to-b from-[#0D9488] to-[#115E59] border-[#FDE047] shadow-[0_0_12px_rgba(253,224,71,0.45)]'
                  : 'bg-gradient-to-b from-[#0F766E] to-[#064E3B] border-[#2DD4BF]/45 hover:border-[#FDE047]'
        }`}
      >
        {tile.isBonus ? (
          <span
            className={`text-[11px] font-black leading-tight text-center px-1 ${
              isWin || isLit ? 'text-[#1A0D02]' : 'text-[#5EEAD4]'
            }`}
          >
            {tile.label}
          </span>
        ) : (
          <>
            <span className="text-2xl leading-none select-none drop-shadow">{tile.emoji}</span>
            <span
              className={`font-mono text-[11px] font-black leading-tight mt-0.5 ${
                isWin || isLit ? 'text-[#1A0D02]' : 'text-[#FEF08A]'
              }`}
            >
              ×{tile.mult}
            </span>
          </>
        )}
        {myBet > 0 && (
          <span className="absolute -top-1.5 -right-1 px-1.5 py-[1px] rounded-full bg-[#FDE047] text-[#1A0D02] font-mono text-[8px] font-black shadow">
            {formatCompactCoins(myBet)}
          </span>
        )}
      </button>
    );
  };

  const activeCelebration =
    clock.phase === 'result' &&
    settledCelebration?.roundId === clock.roundId &&
    dismissedRound !== clock.roundId
      ? settledCelebration.data
      : null;

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#064E3B] via-[#043927] to-[#022C22] text-white flex flex-col">
      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        accentBg="bg-[#022C22]/80"
        helpText="Live Synced Lucky Fruit! Every player shares the exact same 18s countdown & chase light. Pick a chip (1K–20M) and bet on any fruit tile!"
      />

      <div className="relative z-10 px-3 pt-1 pb-3 space-y-2.5">
        <div className="rounded-2xl border-[3px] border-[#FDE047] bg-gradient-to-b from-[#0D5945] to-[#042F2E] p-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
          <div className="mb-2 py-1 rounded-xl bg-gradient-to-r from-[#B45309] via-[#FDE047] to-[#B45309] text-center shadow">
            <span className="text-base font-black tracking-wide text-[#052E16] drop-shadow">
              ✨ Lucky Fruit ✨
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {renderTile(0)}
            {renderTile(1)}
            {renderTile(2)}
            {renderTile(3)}

            {renderTile(9)}
            {/* Non-Clickable Synced Countdown Display */}
            <div className="pointer-events-none select-none col-span-2 h-[68px] rounded-xl bg-[#021C17] border-2 border-[#FDE047] flex flex-col items-center justify-center shadow-inner">
              {clock.phase === 'betting' ? (
                <>
                  <span className="font-mono text-3xl font-black text-[#FDE047] leading-none tracking-widest">
                    {String(clock.betSecondsLeft).padStart(2, '0')}
                  </span>
                  <span className="text-[9px] font-bold text-emerald-300 uppercase mt-0.5">
                    LIVE ROUND
                  </span>
                </>
              ) : (
                <span className="text-xs font-black text-[#FEF08A] animate-pulse">
                  {clock.phase === 'spinning' ? 'CHASING...' : `WIN ${clock.resultSecondsLeft}s`}
                </span>
              )}
            </div>
            {renderTile(4)}

            {renderTile(8)}
            {renderTile(7)}
            {renderTile(6)}
            {renderTile(5)}
          </div>
        </div>

        <div className="px-3 py-1 rounded-xl bg-black/35 border border-[#34D399]/35 flex items-center justify-between text-xs">
          <span className="font-extrabold text-emerald-200 text-[11px]">TODAY&apos;S WIN</span>
          <span className="font-mono font-black text-[#FDE047]">
            {props.todayWin.toLocaleString()}
          </span>
        </div>

        <PokerChipBar selectedChip={props.selectedChip} onSelectChip={props.onSelectChip} />

        <MilestoneChestsBar
          totalWagered={props.totalWagered}
          claimedChests={props.claimedChests}
          onClaimChest={props.onClaimChest}
        />
      </div>

      <RoundCelebrationOverlay
        data={activeCelebration}
        onDismiss={() => setDismissedRound(clock.roundId)}
      />
    </div>
  );
}

/* ============================================================================
 * 4. GREEDY STAR (Globally Synced 25s Bet -> 4s Drawing -> 5s Show Time)
 * ============================================================================ */
const GREEDY_STAR_CFG: GlobalRoundConfig = {
  gameId: 'greedy_star',
  betSec: 25,
  spinSec: 4,
  resultSec: 5,
};

const GREEDY_STAR_ANIMALS: WheelPod[] = [
  { id: 'rabbit', label: 'Rabbit', emoji: '🐰', mult: 5, weight: 17, group: 'left' },
  { id: 'monkey', label: 'Monkey', emoji: '🐵', mult: 5, weight: 17, group: 'left' },
  { id: 'sheep', label: 'Sheep', emoji: '🐑', mult: 5, weight: 17, group: 'left' },
  { id: 'horse', label: 'Horse', emoji: '🐴', mult: 5, weight: 17, group: 'left' },
  { id: 'wolf', label: 'Wolf', emoji: '🐺', mult: 10, weight: 9, group: 'right' },
  { id: 'bear', label: 'Bear', emoji: '🐻', mult: 15, weight: 6, group: 'right' },
  { id: 'tiger', label: 'Tiger', emoji: '🐯', mult: 25, weight: 3, group: 'right' },
  { id: 'lion', label: 'Lion', emoji: '🦁', mult: 45, weight: 1.5, group: 'right' },
];

const GREEDY_STAR_WEIGHTS = GREEDY_STAR_ANIMALS.map((a) => a.weight);

export function GreedyStarGame(props: GameRuntimeProps) {
  const clock = useGlobalRoundClock(GREEDY_STAR_CFG);
  const [mode, setMode] = useState<'basic' | 'advanced'>('basic');
  const [bets, setBets] = useState<{ roundId: number; map: Record<string, number> }>({
    roundId: clock.roundId,
    map: {},
  });
  const [dismissedRound, setDismissedRound] = useState<number | null>(null);
  const [settledCelebration, setSettledCelebration] = useState<{
    roundId: number;
    data: RoundCelebrationData;
  } | null>(null);

  const betsRef = useRef(bets);
  betsRef.current = bets;
  const settledRoundRef = useRef<number>(-1);
  const lastHighlightRef = useRef<number>(-1);

  const activeAnimals = useMemo(
    () =>
      GREEDY_STAR_ANIMALS.map((a) => ({
        ...a,
        mult: mode === 'advanced' ? (a.mult === 5 ? 6 : a.mult === 45 ? 50 : a.mult + 2) : a.mult,
      })),
    [mode]
  );

  const winIdx = useMemo(
    () => pickSeededWeightedIndex('greedy_star', clock.roundId, GREEDY_STAR_WEIGHTS),
    [clock.roundId]
  );

  const activeHighlightIdx =
    clock.phase === 'spinning'
      ? getSyncedChaseIdx(clock.elapsedInPhaseMs, GREEDY_STAR_CFG.spinSec * 1000, winIdx, 8)
      : clock.phase === 'result'
        ? winIdx
        : -1;

  useEffect(() => {
    if (clock.phase === 'spinning' && activeHighlightIdx !== lastHighlightRef.current) {
      lastHighlightRef.current = activeHighlightIdx;
      playWheelTick();
    }
  }, [clock.phase, activeHighlightIdx]);

  useEffect(() => {
    setBets((prev) => (prev.roundId === clock.roundId ? prev : { roundId: clock.roundId, map: {} }));
  }, [clock.roundId]);

  useEffect(() => {
    if (clock.phase !== 'result' || settledRoundRef.current === clock.roundId) return;
    settledRoundRef.current = clock.roundId;

    const winPod = activeAnimals[winIdx];
    const cur = betsRef.current.roundId === clock.roundId ? betsRef.current.map : {};
    const myTotalBet = Object.values(cur).reduce((s, v) => s + v, 0);
    const myWin = (cur[winPod.id] ?? 0) * winPod.mult;

    if (myWin > 0) {
      props.onAdjustCoins(myWin, 0, myWin);
      playWinFanfare(winPod.mult >= 15);
      if (myWin >= 100_000) props.onAnnounceGameWin?.('Greedy Star', myWin);
    } else {
      playRoundFinishChime();
    }

    setSettledCelebration({
      roundId: clock.roundId,
      data: {
        gameName: 'Greedy Star',
        winnerEmoji: winPod.emoji,
        winnerLabel: winPod.label,
        winnerMult: winPod.mult,
        myBet: myTotalBet,
        myWin,
        top3: buildTop3RoundWinners({
          gameId: 'greedy_star',
          roundId: clock.roundId,
          myName: props.displayName,
          myWin,
          multiplier: winPod.mult,
          roomPlayers: props.roomPlayers,
        }),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock.phase, clock.roundId, winIdx]);

  const syncedHistory = useMemo(() => {
    const startRound = clock.phase === 'result' ? clock.roundId : clock.roundId - 1;
    return Array.from({ length: 9 }, (_, i) => {
      const idx = pickSeededWeightedIndex('greedy_star', startRound - i, GREEDY_STAR_WEIGHTS);
      return GREEDY_STAR_ANIMALS[idx].emoji;
    });
  }, [clock.roundId, clock.phase]);

  const currentBets = bets.roundId === clock.roundId ? bets.map : {};

  const placeBet = (id: string) => {
    if (clock.phase !== 'betting') {
      props.onToast('Betting closed! Wait for next round.');
      return;
    }
    if (props.chips < props.selectedChip) {
      props.onToast('Not enough Coins! Tap + to Recharge.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-props.selectedChip, props.selectedChip, 0);
    setBets((prev) => {
      const base = prev.roundId === clock.roundId ? prev.map : {};
      return {
        roundId: clock.roundId,
        map: { ...base, [id]: (base[id] ?? 0) + props.selectedChip },
      };
    });
  };

  const placeGroupBet = (group: 'left' | 'right') => {
    if (clock.phase !== 'betting') {
      props.onToast('Betting closed! Wait for next round.');
      return;
    }
    const targets = activeAnimals.filter((a) => a.group === group);
    const needed = props.selectedChip * targets.length;
    if (props.chips < needed) {
      props.onToast(`Need ${formatCompactCoins(needed)} Coins to bet all 4!`);
      return;
    }
    playChipSound();
    props.onAdjustCoins(-needed, needed, 0);
    setBets((prev) => {
      const base = prev.roundId === clock.roundId ? { ...prev.map } : {};
      targets.forEach((t) => {
        base[t.id] = (base[t.id] ?? 0) + props.selectedChip;
      });
      return { roundId: clock.roundId, map: base };
    });
  };

  const activeCelebration =
    clock.phase === 'result' &&
    settledCelebration?.roundId === clock.roundId &&
    dismissedRound !== clock.roundId
      ? settledCelebration.data
      : null;

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#1E1B4B] via-[#312E81] to-[#4C1D95] text-white flex flex-col">
      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        accentBg="bg-[#130D36]/75"
        helpText="Live Synced Greedy Star! Every player shares the exact same 25s timer & animal winner. Choose Basic or Advanced mode and bet up to 20M!"
      />

      <div className="relative z-10 px-3 pt-1 pb-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-black/45 p-0.5 border border-white/20">
            <button
              type="button"
              onClick={() => setMode('basic')}
              className={`px-3 py-1 rounded-full text-[11px] font-black transition ${
                mode === 'basic'
                  ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#1A0D02]'
                  : 'text-white/75'
              }`}
            >
              Basic
            </button>
            <button
              type="button"
              onClick={() => setMode('advanced')}
              className={`px-3 py-1 rounded-full text-[11px] font-black transition ${
                mode === 'advanced'
                  ? 'bg-gradient-to-r from-[#F43F5E] to-[#A855F7] text-white'
                  : 'text-white/75'
              }`}
            >
              Advanced
            </button>
          </div>

          <button
            type="button"
            onClick={props.onOpenRanking}
            className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#7C2D12] via-[#B45309] to-[#7C2D12] border border-[#FDE047] text-right shadow"
          >
            <span className="block text-[8px] font-black uppercase text-[#FEF08A] leading-none">
              JACKPOT
            </span>
            <span className="font-mono text-[10px] font-black text-white leading-tight">
              338,091,782
            </span>
          </button>
        </div>

        <div className="relative w-[290px] h-[276px] mx-auto">
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[212px] h-[212px] rounded-full border-[6px] border-[#FBBF24]/75 pointer-events-none" />

          {activeAnimals.map((animal, idx) => {
            const angleRad = ((idx * 45 - 90) * Math.PI) / 180;
            const cx = 145 + Math.cos(angleRad) * 105;
            const cy = 138 + Math.sin(angleRad) * 105;
            const active = activeHighlightIdx === idx && clock.phase === 'spinning';
            const won = activeHighlightIdx === idx && clock.phase === 'result';
            const myBet = currentBets[animal.id] ?? 0;

            return (
              <button
                key={animal.id}
                type="button"
                onClick={() => placeBet(animal.id)}
                style={{ left: `${cx}px`, top: `${cy}px`, transform: 'translate(-50%, -50%)' }}
                className={`absolute w-[66px] h-[64px] rounded-2xl flex flex-col items-center justify-center border-[2.5px] transition ${
                  won
                    ? 'bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] border-white scale-115 shadow-[0_0_26px_rgba(253,224,71,0.95)] z-20'
                    : active
                      ? 'bg-gradient-to-b from-[#FDE047] to-[#EC4899] border-white scale-110 z-10'
                      : myBet > 0
                        ? 'bg-gradient-to-b from-[#FDF2F8] to-[#FDE68A] border-[#F97316]'
                        : 'bg-gradient-to-b from-[#FFF7ED] to-[#FED7AA] border-[#D97706] hover:scale-105'
                }`}
              >
                <span className="text-2xl leading-none select-none">{animal.emoji}</span>
                <span className="text-[10px] font-black text-[#7C2D12] leading-none mt-0.5">
                  ×{animal.mult}
                </span>
                {myBet > 0 && (
                  <span className="absolute -bottom-2 px-1.5 py-[1px] rounded-full bg-fuchsia-600 text-white font-mono text-[8px] font-black shadow">
                    {formatCompactCoins(myBet)}
                  </span>
                )}
              </button>
            );
          })}

          {/* Non-Clickable Synced Clown Countdown Hub */}
          <div className="pointer-events-none select-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[96px] h-[96px] rounded-full bg-gradient-to-b from-[#7C3AED] via-[#5B21B6] to-[#3B0764] border-[4px] border-[#FDE047] shadow-[0_0_28px_rgba(168,85,247,0.75)] flex flex-col items-center justify-center">
            <span className="text-3xl leading-none drop-shadow">🤡</span>
            {clock.phase === 'betting' ? (
              <>
                <span className="text-[9px] font-extrabold text-[#FEF08A] leading-tight">
                  Bet Time
                </span>
                <span className="font-mono text-sm font-black text-white leading-none">
                  {clock.betSecondsLeft}s
                </span>
              </>
            ) : clock.phase === 'spinning' ? (
              <span className="text-[10px] font-black text-[#FEF08A]">Drawing</span>
            ) : (
              <span className="text-[10px] font-black text-emerald-300">
                Show {clock.resultSecondsLeft}s
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => placeGroupBet('left')}
            className="absolute left-0 bottom-0 px-2.5 py-1 rounded-xl bg-gradient-to-b from-emerald-500 to-green-700 border border-[#FEF08A] text-[10px] font-black shadow active:scale-95"
          >
            🥗 Salad
          </button>
          <button
            type="button"
            onClick={() => placeGroupBet('right')}
            className="absolute right-0 bottom-0 px-2.5 py-1 rounded-xl bg-gradient-to-b from-rose-500 to-red-800 border border-[#FEF08A] text-[10px] font-black shadow active:scale-95"
          >
            🥩 Meat
          </button>
        </div>

        <div className="mx-auto max-w-[240px] px-3 py-1 rounded-full bg-black/45 border border-fuchsia-400/45 flex items-center justify-between text-xs">
          <span className="font-extrabold text-[#FEF08A] text-[11px]">TODAY&apos;S WIN</span>
          <span className="font-mono font-black text-[#FDE047]">
            {props.todayWin.toLocaleString()}
          </span>
        </div>

        <PokerChipBar selectedChip={props.selectedChip} onSelectChip={props.onSelectChip} />

        <MilestoneChestsBar
          totalWagered={props.totalWagered}
          claimedChests={props.claimedChests}
          onClaimChest={props.onClaimChest}
        />

        <div className="rounded-xl bg-black/35 border border-white/15 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-bold text-pink-200 shrink-0">Result:</span>
          {syncedHistory.map((emo, i) => (
            <span
              key={`${emo}-${i}`}
              className={`w-6 h-6 rounded-full flex items-center justify-center text-sm shrink-0 ${
                i === 0 ? 'bg-amber-400/35 border border-[#FDE047]' : 'bg-white/10'
              }`}
            >
              {emo}
            </span>
          ))}
        </div>
      </div>

      <RoundCelebrationOverlay
        data={activeCelebration}
        onDismiss={() => setDismissedRound(clock.roundId)}
      />
    </div>
  );
}

/* ============================================================================
 * 5. MEGA JACKPOT — DRAGON vs TIGER ROYAL ARENA (Replaces GiftWheel!)
 *    - 100% Globally Synced 15s Bet -> 3s Card Reveal -> 5s Top 3 Celebration
 *    - Deep Crimson-Black-Gold Casino Table Theme
 *    - 3 Zones: Dragon (×2) | Tie (×9) | Tiger (×2) + 1K–20M Chips
 * ============================================================================ */
type MegaZone = 'dragon' | 'tie' | 'tiger';

const MEGA_JACKPOT_CFG: GlobalRoundConfig = {
  gameId: 'mega_jackpot',
  betSec: 15,
  spinSec: 3,
  resultSec: 5,
};

const CARD_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const CARD_SUITS = ['♠', '♥', '♦', '♣'];

function getMegaJackpotOutcome(roundId: number) {
  // House-balanced odds: Dragon ~45.5%, Tiger ~45.5%, Tie ~9% (×9)
  const winnerIdx = pickSeededWeightedIndex('mega_jackpot', roundId, [45.5, 9, 45.5]);
  const winner: MegaZone = winnerIdx === 0 ? 'dragon' : winnerIdx === 1 ? 'tie' : 'tiger';

  let dragonRank = pickSeededInt(`mega:${roundId}:d`, 1, 13);
  let tigerRank = pickSeededInt(`mega:${roundId}:t`, 1, 13);

  if (winner === 'tie') {
    tigerRank = dragonRank;
  } else if (winner === 'dragon' && dragonRank <= tigerRank) {
    dragonRank = Math.min(13, Math.max(2, dragonRank));
    tigerRank = Math.max(1, dragonRank - pickSeededInt(`mega:${roundId}:diff`, 1, dragonRank - 1));
  } else if (winner === 'tiger' && tigerRank <= dragonRank) {
    tigerRank = Math.min(13, Math.max(2, tigerRank));
    dragonRank = Math.max(1, tigerRank - pickSeededInt(`mega:${roundId}:diff`, 1, tigerRank - 1));
  }

  const dSuit = CARD_SUITS[pickSeededInt(`mega:${roundId}:ds`, 0, 3)];
  const tSuit = CARD_SUITS[pickSeededInt(`mega:${roundId}:ts`, 0, 3)];

  return {
    winner,
    mult: winner === 'tie' ? 9 : 2,
    dragonCard: `${CARD_RANKS[dragonRank - 1]}${dSuit}`,
    tigerCard: `${CARD_RANKS[tigerRank - 1]}${tSuit}`,
    dragonRed: dSuit === '♥' || dSuit === '♦',
    tigerRed: tSuit === '♥' || tSuit === '♦',
  };
}

export function MegaJackpotGame(props: GameRuntimeProps) {
  const clock = useGlobalRoundClock(MEGA_JACKPOT_CFG);
  const [bets, setBets] = useState<{ roundId: number; map: Record<MegaZone, number> }>({
    roundId: clock.roundId,
    map: { dragon: 0, tie: 0, tiger: 0 },
  });
  const [dismissedRound, setDismissedRound] = useState<number | null>(null);
  const [settledCelebration, setSettledCelebration] = useState<{
    roundId: number;
    data: RoundCelebrationData;
  } | null>(null);

  const betsRef = useRef(bets);
  betsRef.current = bets;
  const settledRoundRef = useRef<number>(-1);
  const revealSoundRef = useRef<number>(-1);

  const outcome = useMemo(() => getMegaJackpotOutcome(clock.roundId), [clock.roundId]);

  useEffect(() => {
    setBets((prev) =>
      prev.roundId === clock.roundId
        ? prev
        : { roundId: clock.roundId, map: { dragon: 0, tie: 0, tiger: 0 } }
    );
  }, [clock.roundId]);

  useEffect(() => {
    if (clock.phase === 'spinning' && revealSoundRef.current !== clock.roundId) {
      revealSoundRef.current = clock.roundId;
      playWheelTick();
    }
  }, [clock.phase, clock.roundId]);

  useEffect(() => {
    if (clock.phase !== 'result' || settledRoundRef.current === clock.roundId) return;
    settledRoundRef.current = clock.roundId;

    const cur =
      betsRef.current.roundId === clock.roundId
        ? betsRef.current.map
        : { dragon: 0, tie: 0, tiger: 0 };
    const myTotalBet = cur.dragon + cur.tie + cur.tiger;
    const myWin = cur[outcome.winner] * outcome.mult;

    if (myWin > 0) {
      props.onAdjustCoins(myWin, 0, myWin);
      playWinFanfare(outcome.winner === 'tie');
      if (myWin >= 100_000) props.onAnnounceGameWin?.('Mega Jackpot', myWin);
    } else {
      playRoundFinishChime();
    }

    setSettledCelebration({
      roundId: clock.roundId,
      data: {
        gameName: 'Mega Jackpot',
        winnerEmoji: outcome.winner === 'dragon' ? '🐉' : outcome.winner === 'tiger' ? '🐯' : '👑',
        winnerLabel:
          outcome.winner === 'dragon'
            ? `Dragon (${outcome.dragonCard})`
            : outcome.winner === 'tiger'
              ? `Tiger (${outcome.tigerCard})`
              : `Royal Tie (${outcome.dragonCard})`,
        winnerMult: outcome.mult,
        myBet: myTotalBet,
        myWin,
        top3: buildTop3RoundWinners({
          gameId: 'mega_jackpot',
          roundId: clock.roundId,
          myName: props.displayName,
          myWin,
          multiplier: outcome.mult,
          roomPlayers: props.roomPlayers,
        }),
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock.phase, clock.roundId, outcome]);

  const syncedHistory = useMemo(() => {
    const startRound = clock.phase === 'result' ? clock.roundId : clock.roundId - 1;
    return Array.from({ length: 10 }, (_, i) => getMegaJackpotOutcome(startRound - i).winner);
  }, [clock.roundId, clock.phase]);

  const currentBets =
    bets.roundId === clock.roundId ? bets.map : { dragon: 0, tie: 0, tiger: 0 };

  const placeBet = (zone: MegaZone) => {
    if (clock.phase !== 'betting') {
      props.onToast('Cards dealing! Wait for next synchronized round.');
      return;
    }
    if (props.chips < props.selectedChip) {
      props.onToast('Not enough Coins! Tap + to Recharge or lower chip.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-props.selectedChip, props.selectedChip, 0);
    setBets((prev) => {
      const base =
        prev.roundId === clock.roundId ? prev.map : { dragon: 0, tie: 0, tiger: 0 };
      return {
        roundId: clock.roundId,
        map: { ...base, [zone]: base[zone] + props.selectedChip },
      };
    });
  };

  const revealDragon = clock.phase === 'result' || (clock.phase === 'spinning' && clock.elapsedInPhaseMs > 900);
  const revealTiger = clock.phase === 'result' || (clock.phase === 'spinning' && clock.elapsedInPhaseMs > 1900);

  const activeCelebration =
    clock.phase === 'result' &&
    settledCelebration?.roundId === clock.roundId &&
    dismissedRound !== clock.roundId
      ? settledCelebration.data
      : null;

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#450A0A] via-[#7F1D1D] to-[#1C0707] text-white flex flex-col">
      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        accentBg="bg-[#2B0606]/85"
        helpText="Live Synced Mega Jackpot (Dragon vs Tiger)! Every player shares the exact same 15s countdown & card reveal. Higher card wins ×2, exact Tie pays ×9!"
      />

      <div className="relative z-10 px-3 pt-1.5 pb-3 space-y-2.5">
        {/* Royal Arena Stage: Dragon Card vs Synced Timer vs Tiger Card */}
        <div className="rounded-2xl border-2 border-[#FDE047]/80 bg-gradient-to-b from-[#2A0808] via-[#4A0D0D] to-[#230606] p-3 shadow-[0_10px_30px_rgba(0,0,0,0.75)]">
          <div className="text-center mb-2">
            <span className="px-3 py-0.5 rounded-full bg-gradient-to-r from-[#B45309] via-[#FDE047] to-[#B45309] text-[#1A0D02] text-[10px] font-black tracking-wider uppercase shadow">
              🏆 MEGA JACKPOT · DRAGON VS TIGER 🏆
            </span>
          </div>

          <div className="grid grid-cols-3 items-center gap-2">
            {/* Dragon Side */}
            <div className="flex flex-col items-center gap-1.5">
              <span className="text-xs font-black text-rose-300">🐉 DRAGON</span>
              <div
                className={`w-16 h-22 rounded-xl border-2 flex items-center justify-center shadow-lg transition-all duration-300 ${
                  revealDragon
                    ? outcome.winner === 'dragon' && clock.phase === 'result'
                      ? 'bg-white border-[#FDE047] scale-105 shadow-[0_0_22px_rgba(253,224,71,0.9)]'
                      : 'bg-white border-amber-300'
                    : 'bg-gradient-to-br from-[#991B1B] to-[#450A0A] border-[#FDE047]/70'
                }`}
              >
                {revealDragon ? (
                  <span
                    className={`font-mono text-2xl font-black ${
                      outcome.dragonRed ? 'text-red-600' : 'text-zinc-900'
                    }`}
                  >
                    {outcome.dragonCard}
                  </span>
                ) : (
                  <span className="text-3xl opacity-90">🐉</span>
                )}
              </div>
            </div>

            {/* Center Non-Clickable Synced Timer */}
            <div className="pointer-events-none select-none flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-b from-[#FDE047] via-[#D97706] to-[#78350F] border-[3px] border-white flex flex-col items-center justify-center shadow-[0_0_24px_rgba(253,224,71,0.65)]">
                {clock.phase === 'betting' ? (
                  <>
                    <span className="font-mono text-2xl font-black text-[#1A0D02] leading-none">
                      {clock.betSecondsLeft}
                    </span>
                    <span className="text-[8px] font-black text-[#451A03] uppercase">VS</span>
                  </>
                ) : (
                  <span className="text-[10px] font-black text-[#1A0D02] animate-pulse">
                    {clock.phase === 'spinning' ? 'DEAL' : `${clock.resultSecondsLeft}s`}
                  </span>
                )}
              </div>
            </div>

            {/* Tiger Side */}
            <div className="flex flex-col items-center gap-1.5">
              <span className="text-xs font-black text-amber-300">🐯 TIGER</span>
              <div
                className={`w-16 h-22 rounded-xl border-2 flex items-center justify-center shadow-lg transition-all duration-300 ${
                  revealTiger
                    ? outcome.winner === 'tiger' && clock.phase === 'result'
                      ? 'bg-white border-[#FDE047] scale-105 shadow-[0_0_22px_rgba(253,224,71,0.9)]'
                      : 'bg-white border-amber-300'
                    : 'bg-gradient-to-br from-[#B45309] to-[#451A03] border-[#FDE047]/70'
                }`}
              >
                {revealTiger ? (
                  <span
                    className={`font-mono text-2xl font-black ${
                      outcome.tigerRed ? 'text-red-600' : 'text-zinc-900'
                    }`}
                  >
                    {outcome.tigerCard}
                  </span>
                ) : (
                  <span className="text-3xl opacity-90">🐯</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Today's Win */}
        <div className="mx-auto max-w-[230px] px-3 py-1 rounded-full bg-black/50 border border-[#FDE047]/50 flex items-center justify-between text-xs">
          <span className="font-extrabold text-[#FEF08A] text-[11px]">TODAY&apos;S WIN</span>
          <span className="font-mono font-black text-[#FDE047]">
            {props.todayWin.toLocaleString()}
          </span>
        </div>

        {/* Synced Results Strip */}
        <div className="rounded-xl bg-black/40 border border-amber-400/30 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-bold text-amber-200 shrink-0">Results:</span>
          {syncedHistory.map((z, i) => (
            <span
              key={`${z}-${i}`}
              className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 border ${
                z === 'dragon'
                  ? 'bg-rose-600/80 border-rose-300 text-white'
                  : z === 'tiger'
                    ? 'bg-amber-500/80 border-amber-200 text-[#1A0D02]'
                    : 'bg-emerald-500/80 border-emerald-200 text-white'
              } ${i === 0 ? 'ring-2 ring-[#FDE047]' : ''}`}
            >
              {z === 'dragon' ? 'D' : z === 'tiger' ? 'T' : '👑'}
            </span>
          ))}
        </div>

        {/* 3 Bet Zones: Dragon ×2 | Tie ×9 | Tiger ×2 */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => placeBet('dragon')}
            className={`rounded-2xl py-2.5 px-2 flex flex-col items-center border-2 transition active:scale-95 ${
              currentBets.dragon > 0
                ? 'bg-gradient-to-b from-rose-600 to-red-900 border-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]'
                : 'bg-gradient-to-b from-rose-800/90 to-red-950 border-rose-400/50 hover:border-[#FDE047]'
            }`}
          >
            <span className="text-2xl leading-none">🐉</span>
            <span className="text-[11px] font-black text-white mt-0.5">DRAGON</span>
            <span className="font-mono text-xs font-black text-[#FDE047]">×2</span>
            <span className="mt-0.5 px-2 rounded-full bg-black/50 font-mono text-[10px] font-bold">
              {currentBets.dragon > 0 ? formatCompactCoins(currentBets.dragon) : '0'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => placeBet('tie')}
            className={`rounded-2xl py-2.5 px-2 flex flex-col items-center border-2 transition active:scale-95 ${
              currentBets.tie > 0
                ? 'bg-gradient-to-b from-emerald-500 to-emerald-800 border-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]'
                : 'bg-gradient-to-b from-emerald-700/90 to-emerald-950 border-emerald-400/50 hover:border-[#FDE047]'
            }`}
          >
            <span className="text-2xl leading-none">👑</span>
            <span className="text-[11px] font-black text-white mt-0.5">TIE</span>
            <span className="font-mono text-xs font-black text-[#FDE047]">×9</span>
            <span className="mt-0.5 px-2 rounded-full bg-black/50 font-mono text-[10px] font-bold">
              {currentBets.tie > 0 ? formatCompactCoins(currentBets.tie) : '0'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => placeBet('tiger')}
            className={`rounded-2xl py-2.5 px-2 flex flex-col items-center border-2 transition active:scale-95 ${
              currentBets.tiger > 0
                ? 'bg-gradient-to-b from-amber-500 to-orange-800 border-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]'
                : 'bg-gradient-to-b from-amber-700/90 to-orange-950 border-amber-400/50 hover:border-[#FDE047]'
            }`}
          >
            <span className="text-2xl leading-none">🐯</span>
            <span className="text-[11px] font-black text-white mt-0.5">TIGER</span>
            <span className="font-mono text-xs font-black text-[#FDE047]">×2</span>
            <span className="mt-0.5 px-2 rounded-full bg-black/50 font-mono text-[10px] font-bold">
              {currentBets.tiger > 0 ? formatCompactCoins(currentBets.tiger) : '0'}
            </span>
          </button>
        </div>

        <PokerChipBar selectedChip={props.selectedChip} onSelectChip={props.onSelectChip} />

        <MilestoneChestsBar
          totalWagered={props.totalWagered}
          claimedChests={props.claimedChests}
          onClaimChest={props.onClaimChest}
        />
      </div>

      <RoundCelebrationOverlay
        data={activeCelebration}
        onDismiss={() => setDismissedRound(clock.roundId)}
      />
    </div>
  );
}

/* ============================================================================
 * 6. 7 UP DOWN — ROYAL DICE PARTY GAME (Replaces +Free Coins!)
 *    - 100% Globally Synchronized across ALL users (14s bet -> 3s roll -> 4s result)
 *    - Non-clickable countdown timer (never triggers spin on touch!)
 *    - Standard 2-dice probability gives natural 16.7% house edge on every bet
 *      (2-6 Down ×2 | Lucky 7 ×5 | 8-12 Up ×2) — zero free coins!
 * ============================================================================ */
type DiceZone = 'down' | 'seven' | 'up';

const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'] as const;

const DICE_CONFIG = {
  gameId: 'dice_7up',
  betSec: 14,
  spinSec: 3,
  resultSec: 4,
};

function getDiceRoundOutcome(roundId: number): {
  d1: number;
  d2: number;
  sum: number;
  zone: DiceZone;
  mult: number;
  label: string;
  emoji: string;
} {
  const d1 = pickSeededInt(`dice_7up:r:${roundId}:d1`, 1, 6);
  const d2 = pickSeededInt(`dice_7up:r:${roundId}:d2`, 1, 6);
  const sum = d1 + d2;
  if (sum < 7) {
    return { d1, d2, sum, zone: 'down', mult: 2, label: `2–6 DOWN (${sum})`, emoji: '🎲' };
  }
  if (sum === 7) {
    return { d1, d2, sum, zone: 'seven', mult: 5, label: 'LUCKY 7', emoji: '👑' };
  }
  return { d1, d2, sum, zone: 'up', mult: 2, label: `8–12 UP (${sum})`, emoji: '🔥' };
}

export function Dice7UpDownGame(props: GameRuntimeProps) {
  const clock = useGlobalRoundClock(DICE_CONFIG);
  const [betState, setBetState] = useState<{
    roundId: number;
    bets: Record<DiceZone, number>;
  }>({ roundId: clock.roundId, bets: { down: 0, seven: 0, up: 0 } });
  const [dismissedRound, setDismissedRound] = useState<number | null>(null);

  const currentBets =
    betState.roundId === clock.roundId ? betState.bets : { down: 0, seven: 0, up: 0 };

  const settledRoundRef = useRef<number | null>(null);
  const lastSoundTickRef = useRef<number>(-1);
  const propsRef = useRef(props);
  propsRef.current = props;
  const betsRef = useRef(currentBets);
  betsRef.current = currentBets;

  const outcome = useMemo(() => getDiceRoundOutcome(clock.roundId), [clock.roundId]);

  const history = useMemo(() => {
    const list: ReturnType<typeof getDiceRoundOutcome>[] = [];
    const startRound = clock.phase === 'result' ? clock.roundId : clock.roundId - 1;
    for (let i = 0; i < 9; i += 1) {
      list.push(getDiceRoundOutcome(startRound - i));
    }
    return list;
  }, [clock.roundId, clock.phase]);

  // Animated tumbling dice during the 3s spin phase
  const animStep = Math.floor(clock.elapsedInPhaseMs / 130);
  const shownD1 =
    clock.phase === 'betting'
      ? 3
      : clock.phase === 'spinning'
        ? ((animStep * 2 + clock.roundId) % 6) + 1
        : outcome.d1;
  const shownD2 =
    clock.phase === 'betting'
      ? 4
      : clock.phase === 'spinning'
        ? ((animStep * 3 + clock.roundId + 2) % 6) + 1
        : outcome.d2;

  useEffect(() => {
    if (clock.phase !== 'spinning') {
      lastSoundTickRef.current = -1;
      return;
    }
    const tick = Math.floor(clock.elapsedInPhaseMs / 240);
    if (tick !== lastSoundTickRef.current) {
      lastSoundTickRef.current = tick;
      playWheelTick();
    }
  }, [clock.phase, clock.elapsedInPhaseMs]);

  useEffect(() => {
    if (clock.phase !== 'result') return;
    if (settledRoundRef.current === clock.roundId) return;
    settledRoundRef.current = clock.roundId;

    const myBets = betsRef.current;
    const myWin = (myBets[outcome.zone] || 0) * outcome.mult;
    if (myWin > 0) {
      propsRef.current.onAdjustCoins(myWin, 0, myWin);
      playWinFanfare(outcome.zone === 'seven');
      if (myWin >= 200_000) {
        propsRef.current.onAnnounceGameWin?.('7 Up Down', myWin);
      }
    } else {
      playRoundFinishChime();
    }
  }, [clock.phase, clock.roundId, outcome]);

  const placeBet = (zone: DiceZone) => {
    if (clock.phase !== 'betting') {
      props.onToast('Rolling dice! Wait for next round.');
      return;
    }
    if (props.chips < props.selectedChip) {
      props.onToast('Not enough Coins! Tap + to Recharge.');
      return;
    }
    playChipSound();
    props.onAdjustCoins(-props.selectedChip, props.selectedChip, 0);
    setBetState((prev) => {
      const base =
        prev.roundId === clock.roundId ? prev.bets : { down: 0, seven: 0, up: 0 };
      return {
        roundId: clock.roundId,
        bets: { ...base, [zone]: (base[zone] || 0) + props.selectedChip },
      };
    });
  };

  const totalRoundBet = currentBets.down + currentBets.seven + currentBets.up;
  const activeCelebration = useMemo<RoundCelebrationData | null>(() => {
    if (clock.phase !== 'result' || dismissedRound === clock.roundId) return null;
    const myWin = (currentBets[outcome.zone] || 0) * outcome.mult;
    return {
      gameName: '7 Up Down',
      winnerEmoji: outcome.emoji,
      winnerLabel: outcome.label,
      winnerMult: outcome.mult,
      myBet: totalRoundBet,
      myWin,
      top3: buildTop3RoundWinners({
        gameId: 'dice_7up',
        roundId: clock.roundId,
        myName: props.displayName,
        myWin,
        multiplier: outcome.mult,
        roomPlayers: props.roomPlayers,
      }),
    };
  }, [
    clock.phase,
    clock.roundId,
    dismissedRound,
    currentBets,
    outcome,
    totalRoundBet,
    props.displayName,
    props.roomPlayers,
  ]);

  return (
    <div className="relative overflow-hidden bg-[radial-gradient(circle_at_top,#065F46_0%,#064E3B_52%,#022C22_100%)] text-white flex flex-col">
      <GameCabinetHeader
        coins={props.chips}
        soundOn={props.soundOn}
        onToggleSound={props.onToggleSound}
        onOpenRanking={props.onOpenRanking}
        onBackToHub={props.onBackToHub}
        onClose={props.onClose}
        onOpenWallet={props.onOpenWallet}
        accentBg="bg-[#022C22]/85"
        helpText="7 Up Down Dice! Bet 1K–20M on 2–6 DOWN (×2), LUCKY 7 (×5), or 8–12 UP (×2). Live global countdown synced across all players!"
      />

      <div className="relative z-10 px-3 pt-1 pb-3 space-y-2.5">
        {/* Title + Live Sync Timer Strip (non-clickable) */}
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-black/40 border border-[#FDE047]/45">
          <div className="flex items-center gap-1.5">
            <span className="text-base">🎲</span>
            <span className="text-xs font-black tracking-wide text-[#FEF08A]">
              7 UP DOWN · LIVE
            </span>
          </div>
          <div className="pointer-events-none select-none flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-[#FDE047]/70">
            <span className="text-[9px] font-bold uppercase text-emerald-200">
              {clock.phase === 'betting'
                ? 'Bet'
                : clock.phase === 'spinning'
                  ? 'Roll'
                  : 'Win'}
            </span>
            <span className="font-mono text-sm font-black text-[#FDE047] tabular-nums">
              {clock.phase === 'betting'
                ? `${clock.betSecondsLeft}s`
                : clock.phase === 'result'
                  ? `${clock.resultSecondsLeft}s`
                  : '🎲'}
            </span>
          </div>
        </div>

        {/* Dice Arena Bowl */}
        <div className="rounded-2xl p-3 bg-gradient-to-b from-[#047857]/80 via-[#064E3B] to-[#022C22] border-2 border-[#FDE047]/70 shadow-[inset_0_2px_20px_rgba(0,0,0,0.55)]">
          <div className="flex items-center justify-center gap-5 py-2">
            <div
              className={`w-16 h-16 rounded-2xl bg-gradient-to-br from-white via-amber-50 to-amber-100 text-[#111827] border-2 border-[#FDE047] shadow-[0_8px_22px_rgba(0,0,0,0.55)] flex items-center justify-center transition-transform ${
                clock.phase === 'spinning' ? 'animate-bounce scale-105' : ''
              }`}
            >
              <span className="text-5xl leading-none select-none">
                {DICE_FACES[shownD1 - 1]}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="text-[9px] font-black uppercase tracking-widest text-emerald-200/80">
                TOTAL
              </span>
              <span className="font-mono text-3xl font-black text-[#FEF08A] drop-shadow tabular-nums">
                {clock.phase === 'betting' ? '?' : shownD1 + shownD2}
              </span>
              <span className="text-[9px] font-bold text-amber-200/90">
                {clock.phase === 'result'
                  ? outcome.label
                  : clock.phase === 'spinning'
                    ? 'ROLLING...'
                    : 'PLACE BETS'}
              </span>
            </div>

            <div
              className={`w-16 h-16 rounded-2xl bg-gradient-to-br from-white via-amber-50 to-amber-100 text-[#111827] border-2 border-[#FDE047] shadow-[0_8px_22px_rgba(0,0,0,0.55)] flex items-center justify-center transition-transform ${
                clock.phase === 'spinning' ? 'animate-bounce scale-105' : ''
              }`}
            >
              <span className="text-5xl leading-none select-none">
                {DICE_FACES[shownD2 - 1]}
              </span>
            </div>
          </div>

          {/* Synced Recent History Strip */}
          <div className="mt-2 px-2 py-1 rounded-xl bg-black/40 border border-white/15 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-extrabold text-emerald-200 shrink-0">
              Results:
            </span>
            {history.map((h, idx) => (
              <span
                key={`${h.sum}-${idx}`}
                className={`px-1.5 h-6 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 border ${
                  h.zone === 'seven'
                    ? 'bg-amber-400 text-[#1A0D02] border-white'
                    : h.zone === 'down'
                      ? 'bg-teal-600 text-white border-teal-300/60'
                      : 'bg-rose-600 text-white border-rose-300/60'
                }`}
              >
                {h.zone === 'seven' ? '7★' : `${h.zone === 'down' ? 'D' : 'U'}${h.sum}`}
              </span>
            ))}
          </div>
        </div>

        {/* 3 Betting Zones: 2–6 DOWN (×2) | LUCKY 7 (×5) | 8–12 UP (×2) */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => placeBet('down')}
            className={`rounded-2xl py-2.5 px-2 flex flex-col items-center border-2 transition active:scale-95 ${
              currentBets.down > 0
                ? 'bg-gradient-to-b from-teal-500 to-teal-900 border-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]'
                : 'bg-gradient-to-b from-teal-700/90 to-teal-950 border-teal-400/50 hover:border-[#FDE047]'
            }`}
          >
            <span className="text-xs font-black text-teal-100">2 – 6</span>
            <span className="text-[11px] font-black text-white">DOWN</span>
            <span className="font-mono text-xs font-black text-[#FDE047]">×2</span>
            <span className="mt-0.5 px-2 rounded-full bg-black/50 font-mono text-[10px] font-bold">
              {currentBets.down > 0 ? formatCompactCoins(currentBets.down) : '0'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => placeBet('seven')}
            className={`rounded-2xl py-2.5 px-2 flex flex-col items-center border-2 transition active:scale-95 ${
              currentBets.seven > 0
                ? 'bg-gradient-to-b from-amber-400 to-amber-800 border-white shadow-[0_0_18px_rgba(253,224,71,0.65)]'
                : 'bg-gradient-to-b from-amber-600/90 to-amber-950 border-amber-300/60 hover:border-[#FDE047]'
            }`}
          >
            <span className="text-xs font-black text-[#FEF08A]">👑 7 👑</span>
            <span className="text-[11px] font-black text-white">LUCKY 7</span>
            <span className="font-mono text-xs font-black text-[#FEF08A]">×5</span>
            <span className="mt-0.5 px-2 rounded-full bg-black/50 font-mono text-[10px] font-bold">
              {currentBets.seven > 0 ? formatCompactCoins(currentBets.seven) : '0'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => placeBet('up')}
            className={`rounded-2xl py-2.5 px-2 flex flex-col items-center border-2 transition active:scale-95 ${
              currentBets.up > 0
                ? 'bg-gradient-to-b from-rose-500 to-rose-900 border-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]'
                : 'bg-gradient-to-b from-rose-700/90 to-rose-950 border-rose-400/50 hover:border-[#FDE047]'
            }`}
          >
            <span className="text-xs font-black text-rose-100">8 – 12</span>
            <span className="text-[11px] font-black text-white">UP</span>
            <span className="font-mono text-xs font-black text-[#FDE047]">×2</span>
            <span className="mt-0.5 px-2 rounded-full bg-black/50 font-mono text-[10px] font-bold">
              {currentBets.up > 0 ? formatCompactCoins(currentBets.up) : '0'}
            </span>
          </button>
        </div>

        <PokerChipBar selectedChip={props.selectedChip} onSelectChip={props.onSelectChip} />

        <MilestoneChestsBar
          totalWagered={props.totalWagered}
          claimedChests={props.claimedChests}
          onClaimChest={props.onClaimChest}
        />
      </div>

      <RoundCelebrationOverlay
        data={activeCelebration}
        onDismiss={() => setDismissedRound(clock.roundId)}
      />
    </div>
  );
}

