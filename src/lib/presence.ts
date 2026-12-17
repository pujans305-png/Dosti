import type { PublicProfile } from '../types/yari';

/**
 * Presence heartbeat interval while app tab is active & visible.
 * 45s keeps Firestore write usage very low (~80 writes/hr/active user)
 * while expiring closed/crashed tabs reliably within ~110 seconds.
 */
export const PRESENCE_HEARTBEAT_MS = 45_000;

/**
 * Maximum age of `lastSeenAt` before a user is treated as offline even if
 * their browser/app closed abruptly without completing a `pagehide` write.
 */
export const PRESENCE_ONLINE_TTL_MS = 110_000;

export function getLastSeenMillis(
  profile?: Pick<PublicProfile, 'lastSeenAt'> | null
): number | null {
  const ts = profile?.lastSeenAt as
    | { toMillis?: () => number; seconds?: number }
    | null
    | undefined;
  if (!ts) return null;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return null;
}

/**
 * Returns true ONLY when the user is genuinely online right now
 * (explicit `isOnline === true` AND recent heartbeat within PRESENCE_ONLINE_TTL_MS).
 */
export function isUserLiveOnline(
  profile?: Pick<PublicProfile, 'uid' | 'isOnline' | 'lastSeenAt'> | null,
  nowMs: number = Date.now(),
  selfUid?: string
): boolean {
  if (!profile || !profile.isOnline) return false;
  if (selfUid && profile.uid === selfUid) return true;

  const lastSeenMs = getLastSeenMillis(profile);
  // Local pending serverTimestamp() write from Firestore SDK resolves within ~200ms
  if (lastSeenMs === null) return true;
  return nowMs - lastSeenMs <= PRESENCE_ONLINE_TTL_MS;
}

/**
 * Returns true ONLY when the user is genuinely online AND currently inside `roomId`.
 */
export function isUserLiveInRoom(
  profile?: Pick<PublicProfile, 'uid' | 'isOnline' | 'lastSeenAt' | 'currentRoomId'> | null,
  roomId?: string,
  nowMs: number = Date.now(),
  selfUid?: string
): boolean {
  if (!profile || !roomId) return false;
  if (profile.currentRoomId !== roomId) return false;
  return isUserLiveOnline(profile, nowMs, selfUid);
}
