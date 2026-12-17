/**
 * Deterministic Global Round Clock & Seeded RNG for DOSTI Room Games.
 * Ensures EVERY user across ALL devices sees the exact same countdown second,
 * exact same spin timing, exact same winning symbol, and exact same result history
 * without any player being able to manually force-spin or desync the timer.
 */

export interface GlobalRoundConfig {
  gameId: string;
  /** Betting phase duration in seconds (e.g. 11s, 18s, 25s) */
  betSec: number;
  /** Spin / reveal animation duration in seconds (e.g. 4s) */
  spinSec: number;
  /** Result & Top 3 celebration duration in seconds (e.g. 5s) */
  resultSec: number;
}

export interface GlobalRoundSnapshot {
  roundId: number;
  phase: 'betting' | 'spinning' | 'result';
  betSecondsLeft: number;
  resultSecondsLeft: number;
  elapsedInPhaseMs: number;
}

export function getGlobalRoundState(
  cfg: GlobalRoundConfig,
  nowMs: number = Date.now()
): GlobalRoundSnapshot {
  const betMs = cfg.betSec * 1000;
  const spinMs = cfg.spinSec * 1000;
  const resultMs = cfg.resultSec * 1000;
  const cycleMs = betMs + spinMs + resultMs;

  const roundId = Math.floor(nowMs / cycleMs);
  const offsetMs = nowMs % cycleMs;

  if (offsetMs < betMs) {
    return {
      roundId,
      phase: 'betting',
      betSecondsLeft: Math.max(1, Math.ceil((betMs - offsetMs) / 1000)),
      resultSecondsLeft: 0,
      elapsedInPhaseMs: offsetMs,
    };
  }

  if (offsetMs < betMs + spinMs) {
    return {
      roundId,
      phase: 'spinning',
      betSecondsLeft: 0,
      resultSecondsLeft: 0,
      elapsedInPhaseMs: offsetMs - betMs,
    };
  }

  const inResultMs = offsetMs - (betMs + spinMs);
  return {
    roundId,
    phase: 'result',
    betSecondsLeft: 0,
    resultSecondsLeft: Math.max(1, Math.ceil((resultMs - inResultMs) / 1000)),
    elapsedInPhaseMs: inResultMs,
  };
}

/** Fast deterministic FNV-1a 32-bit hash -> Mulberry32 uniform float [0, 1) */
export function seededFloat(seedStr: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let t = (h + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0;
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function pickSeededWeightedIndex(
  gameId: string,
  roundId: number,
  weights: number[]
): number {
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = seededFloat(`${gameId}:round:${roundId}:winner`) * total;
  for (let i = 0; i < weights.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return 0;
}

export function pickSeededInt(
  seedKey: string,
  minInclusive: number,
  maxInclusive: number
): number {
  const span = maxInclusive - minInclusive + 1;
  return minInclusive + Math.floor(seededFloat(seedKey) * span);
}
