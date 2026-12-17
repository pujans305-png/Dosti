import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  UserCheck,
  Check,
  X,
  MessageSquare,
  UserMinus,
  Users,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDisplayId } from '../lib/crypto';
import { getSvipIdClass, getSvipNameClass } from '../lib/assets';
import {
  followUser,
  removeFriendship,
  respondToFriendRequest,
  searchUsersByIdNumber,
  sendFriendRequest,
  unfollowUser,
} from '../lib/firestoreService';
import { isUserLiveOnline } from '../lib/presence';
import { syncUserDecorations } from '../lib/storeCatalog';
import type { FriendRequest, PublicProfile, UserFollow } from '../types/yari';
import { UserAvatar } from './UserAvatar';
import { UserProfileModal } from './UserProfileModal';

interface FriendsScreenProps {
  profile: PublicProfile;
  onStartDm: (peer: PublicProfile) => void;
}

export function FriendsScreen({ profile, onStartDm }: FriendsScreenProps) {
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [directory, setDirectory] = useState<PublicProfile[]>([]);
  const [followingList, setFollowingList] = useState<UserFollow[]>([]);
  const [inspectProfile, setInspectProfile] = useState<PublicProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [remoteMatches, setRemoteMatches] = useState<PublicProfile[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [subTab, setSubTab] = useState<'friends' | 'requests' | 'discover'>('friends');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const reqQ = query(
      collection(db, 'friend_requests'),
      where('participants', 'array-contains', profile.uid),
      limit(100)
    );
    const unsubReq = onSnapshot(
      reqQ,
      (snap) => {
        setRequests(snap.docs.map((d) => d.data() as FriendRequest));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friend_requests')
    );

    const dirQ = query(
      collection(db, 'public_profiles'),
      where('isBanned', '==', false),
      limit(120)
    );
    const unsubDir = onSnapshot(
      dirQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PublicProfile);
        syncUserDecorations(list);
        setDirectory(list.filter((u) => u.uid !== profile.uid));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'public_profiles')
    );

    const unsubFollows = onSnapshot(
      query(collection(db, 'follows'), where('followerUid', '==', profile.uid), limit(200)),
      (snap) => setFollowingList(snap.docs.map((d) => d.data() as UserFollow)),
      () => setFollowingList([])
    );

    return () => {
      unsubReq();
      unsubDir();
      unsubFollows();
    };
  }, [profile.uid]);

  const followingSet = useMemo(
    () => new Set(followingList.map((f) => f.followingUid)),
    [followingList]
  );

  const profileMap = useMemo(
    () => new Map(directory.map((u) => [u.uid, u])),
    [directory]
  );

  const acceptedFriends = useMemo(
    () => requests.filter((r) => r.status === 'accepted'),
    [requests]
  );

  const incomingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending' && r.toUid === profile.uid),
    [requests, profile.uid]
  );

  const outgoingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending' && r.fromUid === profile.uid),
    [requests, profile.uid]
  );

  const relatedUids = useMemo(() => {
    const set = new Set<string>();
    for (const r of requests) {
      if (r.status === 'accepted' || r.status === 'pending') {
        set.add(r.fromUid === profile.uid ? r.toUid : r.fromUid);
      }
    }
    return set;
  }, [requests, profile.uid]);

  useEffect(() => {
    const q = searchQuery.trim();
    const digits = q.replace(/[^0-9]/g, '');
    if (!q || !digits) {
      setRemoteMatches([]);
      setSearchingRemote(false);
      return;
    }

    let cancelled = false;
    setSearchingRemote(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await searchUsersByIdNumber(q);
        if (!cancelled) setRemoteMatches(found);
      } finally {
        if (!cancelled) setSearchingRemote(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digits = q.replace(/[^0-9]/g, '');

    const pool = new Map<string, PublicProfile>();
    for (const u of remoteMatches) pool.set(u.uid, u);
    for (const u of directory) {
      if (!pool.has(u.uid)) pool.set(u.uid, u);
    }
    // Include own profile if searching by own exact ID so users testing search immediately see it
    if (q && (formatDisplayId(profile.yariId) === digits || profile.displayName.toLowerCase().includes(q))) {
      if (!pool.has(profile.uid)) pool.set(profile.uid, profile);
    }

    const matches = Array.from(pool.values()).filter((u) => {
      if (!q) return u.uid !== profile.uid;
      const cleanId = formatDisplayId(u.yariId).toLowerCase();
      return (
        (digits.length > 0 && cleanId.includes(digits)) ||
        cleanId.includes(q) ||
        u.yariId.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q)
      );
    });

    matches.sort((a, b) => {
      const aExact = digits.length > 0 && formatDisplayId(a.yariId) === digits ? 0 : 1;
      const bExact = digits.length > 0 && formatDisplayId(b.yariId) === digits ? 0 : 1;
      return aExact - bExact;
    });

    return matches;
  }, [directory, remoteMatches, searchQuery, profile]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? null : p)), 3000);
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Friends</h1>
          <p className="text-sm text-[#9C92B3]">
            Connect with real DOSTI members by name or DOSTI ID
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setSubTab('friends')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
              subTab === 'friends' ? 'bg-[#7C3AED] text-white' : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            Friends ({acceptedFriends.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('requests')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
              subTab === 'requests' ? 'bg-[#7C3AED] text-white' : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            Requests ({incomingRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('discover')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
              subTab === 'discover' ? 'bg-[#7C3AED] text-white' : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            Find Users
          </button>
        </div>
      </div>

      {/* Always-Accessible Instant ID Number / Name Search Bar */}
      <div className="relative max-w-lg">
        <Search className="w-4 h-4 text-[#F3D27A] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => {
            const val = e.target.value;
            setSearchQuery(val);
            if (val.trim() && subTab !== 'discover') {
              setSubTab('discover');
            }
          }}
          placeholder="Enter any ID number (e.g. 334433) or name..."
          className="w-full min-h-[46px] pl-11 pr-24 rounded-2xl bg-[#120F1C] border border-[#D4AF37]/35 text-sm text-white placeholder:text-[#786E91] focus:outline-none focus:border-[#F3D27A]"
        />
        {searchingRemote && (
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#F3D27A] animate-pulse">
            Searching...
          </span>
        )}
      </div>

      {toast && (
        <div className="p-3.5 rounded-2xl bg-[#191428] border border-[#D4AF37]/40 text-sm text-[#F3D27A]">
          {toast}
        </div>
      )}

      {subTab === 'friends' && (
        <div className="space-y-3">
          {acceptedFriends.length === 0 ? (
            <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#7C3AED]/15 mx-auto flex items-center justify-center text-[#C4B5FD]">
                <Users className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-white">No friends added yet</h2>
              <p className="text-sm text-[#9C92B3] max-w-sm mx-auto">
                Switch to Find Users to search registered DOSTI accounts and send friend requests.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('discover')}
                className="min-h-[44px] px-5 rounded-xl bg-[#7C3AED] text-white text-sm font-semibold"
              >
                Find Users
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {acceptedFriends.map((req) => {
                const peerUid = req.fromUid === profile.uid ? req.toUid : req.fromUid;
                const peerProfile = profileMap.get(peerUid);
                const peerName = peerProfile?.displayName || (req.fromUid === profile.uid ? req.toName : req.fromName);
                const peerAvatar = peerProfile?.avatarUrl || (req.fromUid === profile.uid ? req.toAvatar : req.fromAvatar);
                const isOnline = isUserLiveOnline(peerProfile, Date.now(), profile.uid);

                return (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => peerProfile && setInspectProfile(peerProfile)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <UserAvatar
                        uid={peerProfile?.uid || (req.fromUid === profile.uid ? req.toUid : req.fromUid)}
                        name={peerName}
                        avatarUrl={peerAvatar}
                        vipTier={peerProfile?.vipTier || 0}
                        avatarFrame={peerProfile?.avatarFrame}
                        avatarCrop={peerProfile?.avatarCrop}
                        frameCustom={peerProfile?.frameCustom}
                        medalCustom={peerProfile?.medalCustom}
                        isOnline={isOnline}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{peerName}</p>
                        <p className="text-xs text-[#9C92B3] truncate">
                          {isOnline ? 'Online' : 'Offline'}
                          {peerProfile?.yariId ? ` · ID ${formatDisplayId(peerProfile.yariId)}` : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {peerProfile && (
                        <button
                          type="button"
                          onClick={() => onStartDm(peerProfile)}
                          className="min-h-[42px] px-3.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Chat
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await removeFriendship(req.id);
                          notify(`Removed ${peerName} from friends.`);
                        }}
                        className="min-h-[42px] min-w-[42px] rounded-xl bg-white/[0.06] hover:bg-rose-500/20 text-[#A59BBF] hover:text-rose-300 flex items-center justify-center"
                        title="Remove friend"
                      >
                        <UserMinus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'requests' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-white">
              Incoming Requests ({incomingRequests.length})
            </h2>
            {incomingRequests.length === 0 ? (
              <p className="text-sm text-[#8D82A8]">No pending incoming friend requests.</p>
            ) : (
              <div className="space-y-2.5">
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar uid={req.fromUid} name={req.fromName} avatarUrl={req.fromAvatar} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{req.fromName}</p>
                        <p className="text-xs text-[#9C92B3]">Wants to be your friend</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await respondToFriendRequest(req.id, req.fromUid, profile, 'accepted');
                          notify(`You and ${req.fromName} are now friends.`);
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-xs font-bold flex items-center gap-1"
                      >
                        <Check className="w-4 h-4" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await respondToFriendRequest(req.id, req.fromUid, profile, 'declined');
                          notify('Request declined.');
                        }}
                        className="min-h-[42px] min-w-[42px] rounded-xl bg-white/[0.07] text-[#D8D2E8] flex items-center justify-center"
                        aria-label="Decline friend request"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {outgoingRequests.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-white">
                Sent Requests ({outgoingRequests.length})
              </h2>
              <div className="space-y-2.5">
                {outgoingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.07] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar uid={req.toUid} name={req.toName} avatarUrl={req.toAvatar} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{req.toName}</p>
                        <p className="text-xs text-[#9C92B3]">Pending approval</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeFriendship(req.id)}
                      className="min-h-[38px] px-3 rounded-xl bg-white/[0.06] text-xs text-[#A59BBF] hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'discover' && (
        <div className="space-y-4">
          {filteredDirectory.length === 0 && !searchingRemote ? (
            <p className="text-sm text-[#8D82A8] py-4">
              No matching registered users found for &ldquo;{searchQuery.trim()}&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredDirectory.map((user) => {
                const isRelated = relatedUids.has(user.uid);
                const isFollowingUser = followingSet.has(user.uid);
                return (
                  <div
                    key={user.uid}
                    className="p-4 rounded-2xl bg-[#120F1C] border border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setInspectProfile(user)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <UserAvatar
                        uid={user.uid}
                        name={user.displayName}
                        avatarUrl={user.avatarUrl}
                        vipTier={user.vipTier}
                        avatarFrame={user.avatarFrame}
                        avatarCrop={user.avatarCrop}
                        frameCustom={user.frameCustom}
                        medalCustom={user.medalCustom}
                        isOnline={isUserLiveOnline(user, Date.now(), profile.uid)}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className={`text-sm font-bold truncate ${getSvipNameClass(user.vipTier, 'text-white')}`}>{user.displayName}</p>
                        <p className="text-xs text-[#9C92B3] font-mono tabular-nums truncate">
                          ID{' '}
                          <span className={`selectable-id ${getSvipIdClass(user.vipTier, 'text-[#9C92B3]')}`}>
                            {formatDisplayId(user.yariId)}
                          </span>{' '}
                          · Lv.{user.level} ·{' '}
                          {isUserLiveOnline(user, Date.now(), profile.uid) ? 'Online' : 'Offline'}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {user.uid === profile.uid ? (
                        <span className="px-3 py-1.5 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-xs font-bold text-[#F3D27A]">
                          Your ID
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                if (isFollowingUser) {
                                  await unfollowUser(profile.uid, user.uid);
                                  notify(`Unfollowed ${user.displayName}.`);
                                } else {
                                  await followUser(profile, user);
                                  notify(`Following ${user.displayName}.`);
                                }
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Follow action failed.');
                              }
                            }}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 ${
                              isFollowingUser
                                ? 'bg-white/10 text-[#D8D2E8]'
                                : 'bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812]'
                            }`}
                          >
                            {isFollowingUser ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                Following
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3.5 h-3.5" />
                                Follow
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onStartDm(user)}
                            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/[0.07] hover:bg-white/15 text-white flex items-center justify-center"
                            title="Direct message"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isRelated}
                            onClick={async () => {
                              try {
                                await sendFriendRequest(profile, user);
                                notify(`Friend request sent to ${user.displayName}.`);
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Unable to send request.');
                              }
                            }}
                            className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1 ${
                              isRelated
                                ? 'bg-white/[0.05] text-[#817799] cursor-not-allowed'
                                : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                            }`}
                          >
                            {isRelated ? 'Friend' : 'Add'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {inspectProfile && (
        <UserProfileModal
          viewer={profile}
          targetUid={inspectProfile.uid}
          initialProfile={inspectProfile}
          onClose={() => setInspectProfile(null)}
          onStartDm={(peer) => {
            setInspectProfile(null);
            onStartDm(peer);
          }}
        />
      )}
    </div>
  );
}
