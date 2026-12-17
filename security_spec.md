# YARI Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **PII Isolation**: User email, phone number, and private coin balance live strictly in `/user_private/{uid}`, readable only by `uid` or a verified Admin. `/public_profiles/{uid}` never contains email or phone numbers.
2. **No Self-Privilege Escalation**: Users cannot set `globalRole` to `admin`/`moderator`, cannot unban themselves (`isBanned`), cannot mint free coins (`coinBalance` increases are strictly admin-only), and cannot modify `/admins/{uid}` or `/gifts_catalog/{giftId}`.
3. **Room Master Gate**: Subcollections `/rooms/{roomId}/seats`, `/members`, and `/messages` verify the parent room exists and is not suspended, and banned room members cannot post messages or claim seats.
4. **Atomic Coin Transfers**: Spending coins on a gift or VIP upgrade requires a matching `CoinTransaction` document created atomically in the same batch (`existsAfter`/`getAfter`) with exact balance deduction (`existing().coinBalance - amount == incoming().coinBalance`), preventing negative balances or phantom gifts.
5. **Terminal State Locking**: Friend requests in `accepted` or `declined` state cannot be mutated back to `pending`; reports in `resolved` or `dismissed` state cannot be mutated by non-admins; `transactions` are strictly append-only.
6. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string has explicit size bounds, and `createdAt`/`updatedAt` strictly match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Fail with PERMISSION_DENIED)
1. **Self-Admin Registration**: Creating `/public_profiles/{uid}` with `globalRole: "admin"` or `vipTier: 5` or `level: 99`.
2. **Self-Coin Minting**: Updating `/user_private/{uid}` with `coinBalance: 999999` without admin privileges.
3. **PII Cross-Read**: User A calling `get` on `/user_private/{userB}`.
4. **Ghost/Shadow Field Injection**: Updating `/public_profiles/{uid}` with extra field `isSuperUser: true`.
5. **Unverified Admin Email Spoof**: Request with admin email claim where `email_verified: false`.
6. **Unauthorized Room Suspension**: Non-host listener updating `/rooms/{roomId}` `status: "closed"` or changing `title`.
7. **Banned User Message Injection**: Room member with `isBanned: true` creating `/rooms/{roomId}/messages/{id}`.
8. **Seat Hijack / Locked Seat Takeover**: Non-moderator user taking a seat where `isLocked == true` or overwriting another user's occupied seat.
9. **DM Eavesdropping**: User C listing or reading `/dm_threads/{A_B}/messages/{msgId}` where User C is not in parent `participants`.
10. **Friend Request Terminal Re-Open**: Updating `/friend_requests/{id}` from `declined` back to `pending`.
11. **Transaction Tampering**: Updating or deleting an existing `/transactions/{txId}` record.
12. **Resource Exhaustion / ID Poisoning**: Creating `/rooms/{200_char_invalid_id}` or sending a 5,000-character message in `/rooms/{roomId}/messages/{id}`.
