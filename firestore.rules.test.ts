/**
 * Phase 0 Dirty Dozen Security Test Specification for YARI Firestore Rules.
 * Run against the Firebase Emulator Suite (`@firebase/rules-unit-testing`) when executing locally.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  expectedResult: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Admin Registration',
    collection: 'public_profiles/attacker_uid',
    expectedResult: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', globalRole: 'admin', vipTier: 5, level: 99 },
  },
  {
    id: 2,
    name: 'Self-Coin Minting',
    collection: 'user_private/attacker_uid',
    expectedResult: 'PERMISSION_DENIED',
    payload: { coinBalance: 999999 },
  },
  {
    id: 3,
    name: 'PII Cross-Read',
    collection: 'user_private/victim_uid',
    expectedResult: 'PERMISSION_DENIED',
    payload: { operation: 'get', asUid: 'attacker_uid' },
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    collection: 'public_profiles/attacker_uid',
    expectedResult: 'PERMISSION_DENIED',
    payload: { displayName: 'Legit', isSuperUser: true },
  },
  {
    id: 5,
    name: 'Unverified Admin Email Spoof',
    collection: 'admins/attacker_uid',
    expectedResult: 'PERMISSION_DENIED',
    payload: { auth: { email: 'pujans305@gmail.com', email_verified: false } },
  },
  {
    id: 6,
    name: 'Unauthorized Room Suspension',
    collection: 'rooms/room_1',
    expectedResult: 'PERMISSION_DENIED',
    payload: { status: 'closed', title: 'Hijacked' },
  },
  {
    id: 7,
    name: 'Banned User Message Injection',
    collection: 'rooms/room_1/messages/msg_1',
    expectedResult: 'PERMISSION_DENIED',
    payload: { senderId: 'banned_uid', text: 'Bypassed ban' },
  },
  {
    id: 8,
    name: 'Locked Seat Takeover',
    collection: 'rooms/room_1/seats/0',
    expectedResult: 'PERMISSION_DENIED',
    payload: { occupantUid: 'attacker_uid', isLocked: false },
  },
  {
    id: 9,
    name: 'DM Eavesdropping',
    collection: 'dm_threads/userA_userB/messages/msg_1',
    expectedResult: 'PERMISSION_DENIED',
    payload: { operation: 'get', asUid: 'userC' },
  },
  {
    id: 10,
    name: 'Friend Request Terminal Re-Open',
    collection: 'friend_requests/req_1',
    expectedResult: 'PERMISSION_DENIED',
    payload: { fromStatus: 'declined', status: 'pending' },
  },
  {
    id: 11,
    name: 'Transaction Ledger Tampering',
    collection: 'transactions/tx_1',
    expectedResult: 'PERMISSION_DENIED',
    payload: { operation: 'update', amount: 1 },
  },
  {
    id: 12,
    name: 'ID Poisoning & Message Overflow',
    collection: 'rooms/invalid$id$with$illegal$chars',
    expectedResult: 'PERMISSION_DENIED',
    payload: { text: 'x'.repeat(5000) },
  },
];
