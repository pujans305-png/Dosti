import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Heart,
  MessageSquare,
  Send,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  acceptCpOrFriendInvite,
  endOrCancelCpBond,
  getOrCreateDirectThread,
  markNotificationRead,
  respondToFriendRequest,
  sendDirectMessage,
} from '../lib/firestoreService';
import {
  getDostiNotificationPermission,
  requestDostiNotificationPermission,
  showDostiBannerNotification,
  type DostiNotifPermission,
} from '../lib/dostiNotifications';
import { getSvipNameClass } from '../lib/assets';
import { syncUserDecorations } from '../lib/storeCatalog';
import type {
  CpBond,
  DirectMessage,
  DirectThread,
  FriendRequest,
  NotificationItem,
  PublicProfile,
} from '../types/yari';
import { UserAvatar } from './UserAvatar';

interface MessagesScreenProps {
  profile: PublicProfile;
  initialThreadId: string | null;
  onClearInitialThread: () => void;
  onEnterRoom?: (roomId: string) => void;
}

function formatMsgTime(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  return ts.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function parseInviteMessage(text: string): {
  bondType: 'cp' | 'friend';
  bondId: string;
  body: string;
} | null {
  const m = text.match(/^\[INVITE:(cp|friend):([a-zA-Z0-9_-]+)\]\s*(.*)$/);
  if (!m) return null;
  return {
    bondType: m[1] === 'cp' ? 'cp' : 'friend',
    bondId: m[2],
    body: m[3] || '',
  };
}

export function MessagesScreen({
  profile,
  initialThreadId,
  onClearInitialThread,
  onEnterRoom,
}: MessagesScreenProps) {
  const [viewMode, setViewMode] = useState<'chats' | 'notifications'>('chats');
  const [threads, setThreads] = useState<DirectThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(initialThreadId);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [cpBonds, setCpBonds] = useState<CpBond[]>([]);
  const [friendReqs, setFriendReqs] = useState<FriendRequest[]>([]);
  const [onlineProfiles, setOnlineProfiles] = useState<PublicProfile[]>([]);
  const [draft, setDraft] = useState('');
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [notifPerm, setNotifPerm] = useState<DostiNotifPermission>(() =>
    getDostiNotificationPermission()
  );
  const [notifBannerStatus, setNotifBannerStatus] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    setActionToast({ type, text });
    window.setTimeout(() => {
      setActionToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  useEffect(() => {
    if (initialThreadId) {
      setActiveThreadId(initialThreadId);
      setViewMode('chats');
      onClearInitialThread();
    }
  }, [initialThreadId, onClearInitialThread]);

  // Live direct threads, notifications, CP/Friend bonds, friend requests & active profiles
  useEffect(() => {
    const tq = query(
      collection(db, 'dm_threads'),
      where('participants', 'array-contains', profile.uid),
      limit(50)
    );
    const unsubThreads = onSnapshot(
      tq,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as DirectThread)
          .sort((a, b) => (b.lastMessageAt?.toMillis() ?? 0) - (a.lastMessageAt?.toMillis() ?? 0));
        setThreads(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dm_threads')
    );

    const nq = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', profile.uid),
      limit(50)
    );
    const unsubNotifs = onSnapshot(
      nq,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as NotificationItem)
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    const cpq = query(
      collection(db, 'cp_bonds'),
      where('members', 'array-contains', profile.uid),
      limit(40)
    );
    const unsubBonds = onSnapshot(
      cpq,
      (snap) => setCpBonds(snap.docs.map((d) => d.data() as CpBond)),
      () => undefined
    );

    const frq = query(
      collection(db, 'friend_requests'),
      where('participants', 'array-contains', profile.uid),
      limit(60)
    );
    const unsubFriends = onSnapshot(
      frq,
      (snap) => setFriendReqs(snap.docs.map((d) => d.data() as FriendRequest)),
      () => undefined
    );

    const uq = query(
      collection(db, 'public_profiles'),
      where('isBanned', '==', false),
      limit(120)
    );
    const unsubUsers = onSnapshot(
      uq,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PublicProfile);
        syncUserDecorations(list);
        setOnlineProfiles(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'public_profiles')
    );

    return () => {
      unsubThreads();
      unsubNotifs();
      unsubBonds();
      unsubFriends();
      unsubUsers();
    };
  }, [profile.uid]);

  // Live messages for active thread
  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }
    const mq = query(
      collection(db, 'dm_threads', activeThreadId, 'messages'),
      where('threadId', '==', activeThreadId),
      limit(100)
    );
    const unsub = onSnapshot(
      mq,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as DirectMessage)
          .sort(
            (a, b) =>
              (a.createdAt?.toMillis() ?? Date.now()) - (b.createdAt?.toMillis() ?? Date.now())
          );
        setMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `dm_threads/${activeThreadId}/messages`)
    );
    return unsub;
  }, [activeThreadId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const userByUid = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    for (const u of onlineProfiles) map.set(u.uid, u);
    return map;
  }, [onlineProfiles]);

  const bondById = useMemo(() => {
    const map = new Map<string, CpBond>();
    for (const b of cpBonds) map.set(b.id, b);
    return map;
  }, [cpBonds]);

  const friendReqById = useMemo(() => {
    const map = new Map<string, FriendRequest>();
    for (const fr of friendReqs) map.set(fr.id, fr);
    return map;
  }, [friendReqs]);

  const quickChatUsers = useMemo(
    () =>
      onlineProfiles
        .filter((u) => u.uid !== profile.uid)
        .sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || b.level - a.level)
        .slice(0, 12),
    [onlineProfiles, profile.uid]
  );

  const pendingInvitesCount = useMemo(
    () =>
      cpBonds.filter((b) => b.status === 'pending' && b.recipientUid === profile.uid).length +
      friendReqs.filter((f) => f.status === 'pending' && f.toUid === profile.uid).length,
    [cpBonds, friendReqs, profile.uid]
  );

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const getPeerInfo = (t: DirectThread) => {
    const isUserA = t.userAId === profile.uid;
    const peerUid = isUserA ? t.userBId : t.userAId;
    const livePeer = userByUid.get(peerUid);
    return {
      uid: peerUid,
      name: livePeer?.displayName || (isUserA ? t.userBName : t.userAName),
      avatar: livePeer?.avatarUrl || (isUserA ? t.userBAvatar : t.userAAvatar),
      vipTier: livePeer?.vipTier ?? 0,
      avatarFrame: livePeer?.avatarFrame,
      avatarCrop: livePeer?.avatarCrop,
      frameCustom: livePeer?.frameCustom,
      medalCustom: livePeer?.medalCustom,
      isOnline: livePeer?.isOnline ?? false,
    };
  };

  const handleOpenQuickChat = async (peer: PublicProfile) => {
    try {
      const tid = await getOrCreateDirectThread(profile, peer);
      setActiveThreadId(tid);
      setViewMode('chats');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to open chat.');
    }
  };

  const handleAcceptBond = async (bond: CpBond, notifId?: string) => {
    if (busyActionId) return;
    setBusyActionId(bond.id);
    try {
      await acceptCpOrFriendInvite({ bond, accepter: profile });
      if (notifId) void markNotificationRead(notifId);
      flash(
        'ok',
        bond.bondType === 'cp'
          ? `Accepted! ${bond.requesterName} is now your CP partner!`
          : `Accepted! ${bond.requesterName} is now your Best Friend!`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeclineBond = async (bond: CpBond, notifId?: string) => {
    if (busyActionId) return;
    setBusyActionId(bond.id);
    try {
      await endOrCancelCpBond({ bond, actorUid: profile.uid });
      if (notifId) void markNotificationRead(notifId);
      flash('ok', 'Invitation declined.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to decline invitation.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleRespondFriendReq = async (
    req: FriendRequest,
    decision: 'accepted' | 'declined',
    notifId?: string
  ) => {
    if (busyActionId) return;
    setBusyActionId(req.id);
    try {
      await respondToFriendRequest(req.id, req.fromUid, profile, decision);
      if (notifId) void markNotificationRead(notifId);
      flash('ok', decision === 'accepted' ? `${req.fromName} added to Friends!` : 'Request declined.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Unable to update friend request.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draft.trim()) return;
    const peer = getPeerInfo(activeThread);
    const text = draft;
    setDraft('');
    await sendDirectMessage(activeThread.id, profile, peer.uid, text);
  };

  return (
    <div className="space-y-4 pb-24 lg:pb-10">
      {/* Header + Segmented Pill Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <span>DOSTI Messages</span>
            {pendingInvitesCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#F43F5E] text-white text-[11px] font-black shadow">
                {pendingInvitesCount} Invite{pendingInvitesCount > 1 ? 's' : ''}
              </span>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-[#A59BBF]">
            Private chats, CP & Friend invitations, and DOSTI notifications
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-1 p-1 rounded-2xl bg-[#140F22] border border-[#F3D27A]/25">
          <button
            type="button"
            onClick={() => setViewMode('chats')}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
              viewMode === 'chats'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chats ({threads.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('notifications')}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
              viewMode === 'notifications'
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#FDE047] text-[#1A0D02] shadow'
                : 'text-[#A59BBF] hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              Notifications{unreadNotifCount > 0 ? ` (${unreadNotifCount})` : ''}
            </span>
          </button>
        </div>
      </div>

      {actionToast && (
        <div
          className={`px-4 py-2.5 rounded-2xl border text-xs font-bold ${
            actionToast.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
          }`}
        >
          {actionToast.text}
        </div>
      )}

      {viewMode === 'chats' ? (
        <div className="space-y-4">
          {/* Quick Online Contacts Strip */}
          {!activeThread && quickChatUsers.length > 0 && (
            <div className="rounded-3xl bg-[#130E21] border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#F3D27A] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Quick Chat · Online Friends
                </p>
                <span className="text-[10px] text-[#9C92B3]">Tap to message</span>
              </div>
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {quickChatUsers.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => void handleOpenQuickChat(u)}
                    className="shrink-0 flex flex-col items-center gap-1 w-14 group active:scale-95 transition"
                  >
                    <UserAvatar
                      uid={u.uid}
                      name={u.displayName}
                      avatarUrl={u.avatarUrl}
                      vipTier={u.vipTier}
                      avatarFrame={u.avatarFrame}
                      avatarCrop={u.avatarCrop}
                      frameCustom={u.frameCustom}
                      medalCustom={u.medalCustom}
                      isOnline={u.isOnline}
                      size="md"
                    />
                    <span className="text-[10px] font-semibold text-[#E9E2FA] truncate w-full text-center group-hover:text-[#FDE047]">
                      {u.displayName}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[500px]">
            {/* Thread List */}
            <div
              className={`lg:col-span-5 xl:col-span-4 rounded-3xl bg-[#120F1C] border border-white/[0.08] overflow-hidden flex flex-col ${
                activeThread ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="px-4 py-3.5 border-b border-white/[0.07] flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-white">Conversations</h2>
                <span className="text-[11px] font-mono text-[#9C92B3]">{threads.length}</span>
              </div>

              {threads.length === 0 ? (
                <div className="p-8 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                  <MessageSquare className="w-8 h-8 text-[#7C3AED]" />
                  <p className="text-sm font-bold text-white">No conversations yet</p>
                  <p className="text-xs text-[#9C92B3]">
                    Tap any online user above to start a private conversation.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06] overflow-y-auto">
                  {threads.map((t) => {
                    const peer = getPeerInfo(t);
                    const selected = t.id === activeThreadId;
                    const cleanPreview = t.lastMessageText.replace(
                      /^\[INVITE:(cp|friend):[a-zA-Z0-9_-]+\]\s*/,
                      '💌 '
                    );
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveThreadId(t.id)}
                        className={`w-full p-3.5 text-left flex items-center gap-3 transition ${
                          selected ? 'bg-[#7C3AED]/18' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <UserAvatar
                          uid={peer.uid}
                          name={peer.name}
                          avatarUrl={peer.avatar}
                          vipTier={peer.vipTier}
                          avatarFrame={peer.avatarFrame}
                          avatarCrop={peer.avatarCrop}
                          frameCustom={peer.frameCustom}
                          medalCustom={peer.medalCustom}
                          isOnline={peer.isOnline}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p
                              className={`text-sm font-bold truncate ${getSvipNameClass(
                                peer.vipTier,
                                'text-white'
                              )}`}
                            >
                              {peer.name}
                            </p>
                            <span className="text-[10px] font-semibold text-[#9C92B3] shrink-0">
                              {formatMsgTime(t.lastMessageAt) ||
                                (peer.isOnline ? 'Online' : 'Offline')}
                            </span>
                          </div>
                          <p className="text-xs text-[#A59BBF] truncate mt-0.5">
                            {cleanPreview || 'No messages yet'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Active Chat Pane */}
            <div
              className={`lg:col-span-7 xl:col-span-8 rounded-3xl bg-[#120F1C] border border-white/[0.08] overflow-hidden flex flex-col min-h-[480px] ${
                !activeThread ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {activeThread ? (
                <>
                  {(() => {
                    const peer = getPeerInfo(activeThread);
                    return (
                      <div className="px-4 py-3 border-b border-white/[0.08] bg-gradient-to-r from-[#1A132C] to-[#120F1C] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => setActiveThreadId(null)}
                            className="lg:hidden min-h-[40px] min-w-[40px] rounded-xl bg-white/[0.08] flex items-center justify-center text-white"
                          >
                            <ArrowLeft className="w-4 h-4" />
                          </button>
                          <UserAvatar
                            uid={peer.uid}
                            name={peer.name}
                            avatarUrl={peer.avatar}
                            vipTier={peer.vipTier}
                            avatarFrame={peer.avatarFrame}
                            avatarCrop={peer.avatarCrop}
                            frameCustom={peer.frameCustom}
                            medalCustom={peer.medalCustom}
                            isOnline={peer.isOnline}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-extrabold truncate ${getSvipNameClass(
                                peer.vipTier,
                                'text-white'
                              )}`}
                            >
                              {peer.name}
                            </p>
                            <p className="text-[11px] text-[#A59BBF] flex items-center gap-1.5">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  peer.isOnline ? 'bg-emerald-400' : 'bg-zinc-500'
                                }`}
                              />
                              {peer.isOnline ? 'Online now' : 'Offline'}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[55vh] bg-gradient-to-b from-[#0E0B18] to-[#120F1C]">
                    {messages.length === 0 ? (
                      <p className="text-xs text-[#8D82A8] text-center py-8">
                        Send the first message to start your private conversation.
                      </p>
                    ) : (
                      messages.map((m) => {
                        const mine = m.senderId === profile.uid;
                        const invite = parseInviteMessage(m.text);

                        if (invite) {
                          const bond = bondById.get(invite.bondId);
                          const canRespond =
                            bond && bond.status === 'pending' && bond.recipientUid === profile.uid;
                          const isPendingOut =
                            bond && bond.status === 'pending' && bond.requesterUid === profile.uid;
                          const isActive = bond?.status === 'active';
                          const isEnded = bond?.status === 'ended';

                          return (
                            <div
                              key={m.id}
                              className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                            >
                              <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl p-3.5 bg-gradient-to-br from-[#3A1949] via-[#26143D] to-[#18112D] border border-[#F472B6]/45 shadow-lg space-y-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#EC4899] to-[#F59E0B] text-white flex items-center justify-center shrink-0">
                                    {invite.bondType === 'cp' ? (
                                      <Heart className="w-4 h-4" />
                                    ) : (
                                      <UserCheck className="w-4 h-4" />
                                    )}
                                  </span>
                                  <div>
                                    <p className="text-xs font-black text-[#FDE047] uppercase tracking-wider">
                                      {invite.bondType === 'cp'
                                        ? 'Couple (CP) Invitation'
                                        : 'Best Friend Invitation'}
                                    </p>
                                    <p className="text-[11px] text-pink-100/90 mt-0.5 leading-snug">
                                      {invite.body}
                                    </p>
                                  </div>
                                </div>

                                {canRespond ? (
                                  <div className="flex items-center gap-2 pt-1">
                                    <button
                                      type="button"
                                      disabled={busyActionId === bond.id}
                                      onClick={() => void handleAcceptBond(bond)}
                                      className="flex-1 min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F59E0B] text-white text-xs font-black flex items-center justify-center gap-1 shadow"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyActionId === bond.id}
                                      onClick={() => void handleDeclineBond(bond)}
                                      className="min-h-[36px] px-3 rounded-xl bg-white/10 text-white/90 text-xs font-bold flex items-center justify-center gap-1"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      Decline
                                    </button>
                                  </div>
                                ) : (
                                  <div className="text-[11px] font-bold text-[#FDE047]/90">
                                    {isActive
                                      ? '💞 Invitation Accepted & Active!'
                                      : isEnded
                                        ? 'Invitation ended / declined'
                                        : isPendingOut
                                          ? 'Waiting for partner to accept...'
                                          : 'Invitation synced'}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={m.id}
                            className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words shadow-xs ${
                                mine
                                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white rounded-br-sm'
                                  : 'bg-[#1E1930] border border-white/[0.06] text-[#F1ECFA] rounded-bl-sm'
                              }`}
                            >
                              <p>{m.text}</p>
                              {formatMsgTime(m.createdAt) && (
                                <p
                                  className={`text-[9px] mt-1 text-right ${
                                    mine ? 'text-purple-200/75' : 'text-[#8D82A8]'
                                  }`}
                                >
                                  {formatMsgTime(m.createdAt)}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={endRef} />
                  </div>

                  <form
                    onSubmit={handleSend}
                    className="p-3 border-t border-white/[0.08] bg-[#0B0913] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      maxLength={1000}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Write a message on DOSTI..."
                      className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#161224] border border-white/10 text-sm text-white placeholder:text-[#786E91] focus:outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      className="min-h-[46px] min-w-[46px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] flex items-center justify-center disabled:opacity-40"
                      aria-label="Send direct message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
                  <MessageSquare className="w-9 h-9 text-[#7C3AED]/70" />
                  <p className="text-base font-bold text-white">Select a conversation</p>
                  <p className="text-xs text-[#9C92B3]">
                    Choose a thread from the left or tap an online friend above to chat.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Official DOSTI Notification Banner Card + Phone Notification Drawer Control */}
          <div className="rounded-3xl overflow-hidden bg-[#140E24] border border-[#F3D27A]/40 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
            <div className="relative h-28 sm:h-36 w-full overflow-hidden">
              <img
                src="/dosti-og-card.png"
                alt="DOSTI — Social Voice Chat Notification Banner"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#140E24] via-[#140E24]/35 to-transparent" />
              <div className="absolute top-2.5 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-[#F3D27A]/50">
                <img
                  src="/pwa-192x192.png"
                  alt="DOSTI"
                  className="w-4 h-4 rounded-full object-cover"
                />
                <span className="text-[10px] font-black tracking-wider text-[#FEF08A] uppercase">
                  DOSTI Notification Banner
                </span>
              </div>
            </div>

            <div className="px-4 pb-4 pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <BellRing className="w-4 h-4 text-[#FDE047] shrink-0" />
                  <span>DOSTI Phone Notifications</span>
                </p>
                <p className="text-xs text-[#BEB5D4] mt-0.5">
                  {notifPerm === 'granted'
                    ? 'Active — Phone notification drawer shows DOSTI name, icon & banner.'
                    : notifPerm === 'denied'
                      ? 'Notifications blocked in browser settings. Allow notifications for DOSTI in Chrome.'
                      : 'Enable DOSTI alerts so friend requests, gifts & room invites show the DOSTI banner on your phone.'}
                </p>
                {notifBannerStatus && (
                  <p className="text-[11px] font-semibold text-[#FDE047] mt-1">{notifBannerStatus}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {notifPerm !== 'granted' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const nextPerm = await requestDostiNotificationPermission();
                      setNotifPerm(nextPerm);
                      if (nextPerm === 'granted') {
                        const shown = await showDostiBannerNotification({
                          title: 'DOSTI — Social Voice Chat',
                          body: 'DOSTI notifications are now live! Join voice rooms, gifts & friends.',
                          tag: 'dosti-welcome-banner',
                        });
                        setNotifBannerStatus(
                          shown
                            ? 'DOSTI notification banner sent to your phone tray!'
                            : 'DOSTI notifications enabled!'
                        );
                      } else {
                        setNotifBannerStatus('Please allow Notifications in Chrome site settings.');
                      }
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#FDE047] text-[#1A0D02] text-xs font-black flex items-center gap-1.5 shadow-md hover:brightness-105 transition"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    Enable DOSTI Banner
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      const shown = await showDostiBannerNotification({
                        title: 'DOSTI — Social Voice Chat',
                        body: 'Live Voice Rooms, Gifts & Friends are waiting for you on DOSTI!',
                        tag: `dosti-preview-${Date.now()}`,
                      });
                      setNotifBannerStatus(
                        shown
                          ? 'DOSTI banner pushed to your phone notification drawer!'
                          : 'Notification triggered.'
                      );
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white text-xs font-bold flex items-center gap-1.5 shadow-md hover:brightness-110 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FEF08A]" />
                    Show Notification Banner
                  </button>
                )}
              </div>
            </div>
          </div>

          {notifications.length === 0 ? (
            <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] p-8 text-center space-y-2">
              <Bell className="w-8 h-8 text-[#F3D27A] mx-auto" />
              <p className="text-base font-bold text-white">All caught up on DOSTI</p>
              <p className="text-xs text-[#9C92B3]">
                CP invites, friend requests, seat invitations, received gifts, and private message notifications appear here.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const targetBond = n.targetId ? bondById.get(n.targetId) : undefined;
              const targetFriendReq = n.targetId ? friendReqById.get(n.targetId) : undefined;
              const canAcceptBond =
                targetBond &&
                targetBond.status === 'pending' &&
                targetBond.recipientUid === profile.uid;
              const canAcceptFriendReq =
                targetFriendReq &&
                targetFriendReq.status === 'pending' &&
                targetFriendReq.toUid === profile.uid;

              return (
                <div
                  key={n.id}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    n.isRead
                      ? 'bg-[#120F1C] border-white/[0.06]'
                      : 'bg-[#1A1429] border-[#D4AF37]/45'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[9px] font-black tracking-wider text-[#FDE047] uppercase shrink-0">
                        DOSTI
                      </span>
                      <p className="text-sm font-bold text-white truncate">{n.title}</p>
                    </div>
                    <p className="text-xs text-[#BEB5D4] leading-relaxed">{n.body}</p>
                    <p className="text-[11px] text-[#817799]">
                      From {n.senderName} · {n.type.replace('_', ' ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canAcceptBond && (
                      <>
                        <button
                          type="button"
                          disabled={busyActionId === targetBond.id}
                          onClick={() => void handleAcceptBond(targetBond, n.id)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F59E0B] text-white text-xs font-extrabold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyActionId === targetBond.id}
                          onClick={() => void handleDeclineBond(targetBond, n.id)}
                          className="min-h-[38px] px-3 rounded-xl bg-white/[0.08] text-white text-xs font-bold"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {canAcceptFriendReq && (
                      <>
                        <button
                          type="button"
                          disabled={busyActionId === targetFriendReq.id}
                          onClick={() => void handleRespondFriendReq(targetFriendReq, 'accepted', n.id)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-emerald-500 text-[#04120B] text-xs font-extrabold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyActionId === targetFriendReq.id}
                          onClick={() => void handleRespondFriendReq(targetFriendReq, 'declined', n.id)}
                          className="min-h-[38px] px-3 rounded-xl bg-white/[0.08] text-white text-xs font-bold"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {n.type === 'seat_invite' && onEnterRoom && n.targetId && (
                      <button
                        type="button"
                        onClick={() => {
                          void markNotificationRead(n.id);
                          onEnterRoom(n.targetId);
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#D4AF37] text-[#0B0812] text-xs font-bold"
                      >
                        Join Room
                      </button>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-white/[0.07] text-[#F3D27A] flex items-center justify-center"
                        title="Mark read"
                      >
                        <CheckCheck className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
