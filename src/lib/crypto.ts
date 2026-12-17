export async function hashRoomPassword(password: string): Promise<string> {
  const clean = password.trim();
  if (!clean) return '';
  const data = new TextEncoder().encode(`yari-room-v1:${clean}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateYariId(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i += 1) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  return String((hash % 900000) + 100000);
}

/** Strips any legacy YR- or YARI- prefix so only the clean ID number is displayed */
export function formatDisplayId(id: string | undefined | null): string {
  return (id ?? '').trim().replace(/^(?:DOSTI|YR)-/i, '');
}

export function generateRoomNumber(): string {
  const randomBytes = new Uint32Array(1);
  crypto.getRandomValues(randomBytes);
  return String((randomBytes[0] % 900000) + 100000);
}

export function generateSafeDocId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

export const MAX_USER_LEVEL = 200;

/**
 * Steep hard-core cubic EXP curve so leveling up requires massive EXP
 * (Lv.2 = 15,021,800 EXP · Lv.10 ≈ 255M EXP · Lv.45 ≈ 8.57B EXP · Lv.46 ≈ 9.10B EXP · Lv.100 ≈ 80.3B EXP).
 */
export function getTotalExpForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_USER_LEVEL, Math.floor(level)));
  if (clamped <= 1) return 0;
  const n = clamped - 1;
  return Math.round(14_000_000 * n + 950_000 * n * n + 71_800 * n * n * n);
}

export function computeLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  let low = 1;
  let high = MAX_USER_LEVEL;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (getTotalExpForLevel(mid) <= safeXp) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low;
}

export function getLevelProgress(xp: number, levelOverride?: number) {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  const derivedLevel = computeLevelFromXp(safeXp);
  const currentLevel = Math.max(
    1,
    Math.min(MAX_USER_LEVEL, Math.floor(levelOverride ?? derivedLevel))
  );
  const currentLevelFloor = getTotalExpForLevel(currentLevel);
  const effectiveXp = Math.max(safeXp, currentLevelFloor);
  const nextLevel = Math.min(MAX_USER_LEVEL, currentLevel + 1);
  const nextLevelTarget = getTotalExpForLevel(nextLevel);
  const isMaxLevel = currentLevel >= MAX_USER_LEVEL;
  const span = Math.max(1, nextLevelTarget - currentLevelFloor);
  const intoLevel = Math.max(0, effectiveXp - currentLevelFloor);
  const remaining = isMaxLevel ? 0 : Math.max(0, nextLevelTarget - effectiveXp);
  const percent = isMaxLevel ? 100 : Math.min(100, Math.max(0, (intoLevel / span) * 100));

  return {
    currentLevel,
    nextLevel,
    currentExp: effectiveXp,
    currentLevelFloor,
    nextLevelTarget,
    remaining,
    percent,
    isMaxLevel,
  };
}

export interface LevelCoinsMilestone {
  level: number;
  rewardCoins: number;
}

export const LEVEL_COINS_REWARD_MILESTONES: LevelCoinsMilestone[] = [
  { level: 2, rewardCoins: 500_000 },
  { level: 5, rewardCoins: 2_000_000 },
  { level: 10, rewardCoins: 5_000_000 },
  { level: 25, rewardCoins: 18_000_000 },
  { level: 46, rewardCoins: 38_400_000 },
  { level: 50, rewardCoins: 41_600_000 },
  { level: 53, rewardCoins: 44_800_000 },
  { level: 60, rewardCoins: 65_000_000 },
  { level: 80, rewardCoins: 120_000_000 },
  { level: 100, rewardCoins: 250_000_000 },
  { level: 150, rewardCoins: 600_000_000 },
];

export function getLevelRewardCoins(level: number): number {
  const found = LEVEL_COINS_REWARD_MILESTONES.find((m) => m.level === level);
  return found ? found.rewardCoins : 0;
}

export function deterministicPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}
