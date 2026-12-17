import React, { useState, useMemo } from 'react';
import {
  X,
  Copy,
  Check,
  Share2,
  Link2,
  Radio,
  Users,
  MessageCircle,
  Send,
  ExternalLink,
  Globe,
  RotateCcw,
} from 'lucide-react';
import {
  buildAppShareUrl,
  buildRoomShareUrl,
  buildShareMessage,
  buildWhatsAppShareHref,
  buildTelegramShareHref,
  copyTextToClipboard,
  getCustomPublicOrigin,
  setCustomPublicOrigin,
  normalizePublicOrigin,
} from '../lib/shareLinks';
import { PWAInstallButton } from './PWAInstallBanner';

interface ShareLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  userYariId?: string | null;
  userName?: string | null;
  /** Optional active room context so the user can share a direct room-join link */
  roomNumber?: string | null;
  roomName?: string | null;
  /** Default mode when opened */
  initialMode?: 'app' | 'room';
}

export const ShareLinkModal: React.FC<ShareLinkModalProps> = ({
  isOpen,
  onClose,
  userYariId,
  userName,
  roomNumber,
  roomName,
  initialMode = 'app',
}) => {
  const hasRoomContext = Boolean(roomNumber && roomNumber.trim().length > 0);
  const [mode, setMode] = useState<'app' | 'room'>(
    initialMode === 'room' && hasRoomContext ? 'room' : 'app'
  );
  const [includeInviteId, setIncludeInviteId] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [showDomainEditor, setShowDomainEditor] = useState<boolean>(false);
  const [customDomainInput, setCustomDomainInput] = useState<string>(() => getCustomPublicOrigin());
  const [domainVersion, setDomainVersion] = useState<number>(0);

  // Sync mode when modal re-opens with a different initialMode
  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode === 'room' && hasRoomContext ? 'room' : 'app');
      setCopied(false);
      setShareFeedback(null);
      setCustomDomainInput(getCustomPublicOrigin());
    }
  }, [isOpen, initialMode, hasRoomContext]);

  const savedCustomOrigin = useMemo(() => {
    void domainVersion;
    return getCustomPublicOrigin();
  }, [domainVersion]);

  const activeUrl = useMemo(() => {
    void domainVersion;
    const inviteParam = includeInviteId ? userYariId : null;
    if (mode === 'room' && roomNumber) {
      return buildRoomShareUrl(roomNumber, inviteParam);
    }
    return buildAppShareUrl(inviteParam);
  }, [mode, roomNumber, userYariId, includeInviteId, domainVersion]);

  const shareMessage = useMemo(() => {
    return buildShareMessage({
      url: activeUrl,
      roomName: mode === 'room' ? roomName || undefined : undefined,
      roomNumber: mode === 'room' ? roomNumber || undefined : undefined,
      inviterName: userName || undefined,
    });
  }, [activeUrl, mode, roomName, roomNumber, userName]);

  const whatsappHref = useMemo(() => buildWhatsAppShareHref(shareMessage), [shareMessage]);
  const telegramHref = useMemo(
    () => buildTelegramShareHref(activeUrl, shareMessage),
    [activeUrl, shareMessage]
  );

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  if (!isOpen) return null;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(activeUrl);
    if (ok) {
      setCopied(true);
      setShareFeedback('DOSTI link copied! Send on WhatsApp or Telegram.');
      window.setTimeout(() => setCopied(false), 2400);
    } else {
      setShareFeedback('Long-press the link box above to copy.');
    }
  };

  const handleCopyWithMessage = async () => {
    const ok = await copyTextToClipboard(shareMessage);
    if (ok) {
      setShareFeedback('DOSTI invite message + link copied!');
    }
  };

  const handleSaveCustomDomain = () => {
    const trimmed = customDomainInput.trim();
    if (!trimmed) {
      setCustomPublicOrigin('');
      setDomainVersion((v) => v + 1);
      setShowDomainEditor(false);
      setShareFeedback('Reset to default live DOSTI URL.');
      return;
    }
    const normalized = normalizePublicOrigin(trimmed);
    if (!normalized) {
      setShareFeedback('Enter your real deployed URL (starting with https://)');
      return;
    }
    setCustomPublicOrigin(normalized);
    setCustomDomainInput(normalized);
    setDomainVersion((v) => v + 1);
    setShowDomainEditor(false);
    setShareFeedback(`Custom DOSTI domain saved: ${normalized}`);
  };

  const handleResetDomain = () => {
    setCustomPublicOrigin('');
    setCustomDomainInput('');
    setDomainVersion((v) => v + 1);
    setShareFeedback('Reset to default live DOSTI URL.');
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: mode === 'room' && roomName ? `Join ${roomName} on DOSTI` : 'DOSTI — Social Voice Chat',
        text: shareMessage.replace(activeUrl, '').trim(),
        url: activeUrl,
      });
    } catch {
      // User dismissed share sheet — ignore silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-[#110C1D] border border-amber-400/25 shadow-[0_20px_60px_rgba(0,0,0,0.85)] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative px-5 pt-5 pb-4 bg-gradient-to-r from-amber-500/15 via-fuchsia-500/10 to-purple-500/15 border-b border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-192x192.png"
                alt="DOSTI"
                className="w-11 h-11 rounded-2xl border border-amber-300/60 shadow-lg shadow-amber-500/20 shrink-0"
              />
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-white">
                  {mode === 'room' ? 'Invite to DOSTI Voice Room' : 'Share DOSTI App'}
                </h2>
                <p className="text-[11px] text-amber-200/85">
                  {mode === 'room'
                    ? 'Friends open your room directly & can install DOSTI'
                    : 'Pure DOSTI branding · Friends install on Home Screen'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close share dialog"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mode Toggle when inside a room */}
          {hasRoomContext && (
            <div className="mt-3.5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/40 border border-white/10">
              <button
                type="button"
                onClick={() => setMode('room')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                  mode === 'room'
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-black shadow-md'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                This Room (#{roomNumber})
              </button>
              <button
                type="button"
                onClick={() => setMode('app')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all ${
                  mode === 'app'
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-black shadow-md'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Main App Link
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* 1-Tap Standalone Phone App Install Card */}
          <PWAInstallButton variant="card" />

          {/* Copyable Direct URL Box */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-amber-400" />
                Direct DOSTI Invite URL
              </span>
              {userYariId && (
                <button
                  type="button"
                  onClick={() => setIncludeInviteId((prev) => !prev)}
                  className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 transition-colors"
                >
                  {includeInviteId ? `Invite ID: ${userYariId} (On)` : 'Clean URL (No ID)'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 p-2 rounded-2xl bg-black/50 border border-white/15">
              <input
                type="text"
                readOnly
                value={activeUrl}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Shareable URL"
                className="flex-1 bg-transparent text-xs text-amber-100 font-mono px-2 py-1.5 focus:outline-none truncate"
              />
              <button
                type="button"
                onClick={handleCopy}
                className={`shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all active:scale-95 ${
                  copied
                    ? 'bg-emerald-500 text-black'
                    : 'bg-gradient-to-r from-amber-400 to-orange-500 text-black hover:brightness-110'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>

            {shareFeedback && (
              <p className="mt-1.5 text-[11px] font-semibold text-emerald-400 px-1">
                {shareFeedback}
              </p>
            )}
          </div>

          {/* 1-Tap Social Share Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#59F28E] text-xs font-extrabold transition-all active:scale-95"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>

            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#26A5E4]/15 hover:bg-[#26A5E4]/25 border border-[#26A5E4]/40 text-[#66CCFF] text-xs font-extrabold transition-all active:scale-95"
            >
              <Send className="w-4 h-4" />
              Telegram
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
          </div>

          {/* Secondary Actions */}
          <div className="flex items-center gap-2">
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white transition-all active:scale-95"
              >
                <Share2 className="w-3.5 h-3.5 text-amber-400" />
                More Apps
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyWithMessage}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/85 transition-all active:scale-95"
            >
              <Copy className="w-3.5 h-3.5 text-purple-300" />
              Copy Full Invite Text
            </button>
          </div>

          {/* Custom Published / Branded Domain Override */}
          <div className="pt-2 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowDomainEditor((prev) => !prev)}
                className="text-[11px] font-bold text-amber-300/90 hover:text-amber-200 flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5" />
                {savedCustomOrigin
                  ? `Custom Domain: ${savedCustomOrigin.replace(/^https?:\/\//, '')}`
                  : 'Set Published / Custom DOSTI Domain'}
              </button>
              {savedCustomOrigin && (
                <button
                  type="button"
                  onClick={handleResetDomain}
                  className="text-[11px] text-white/60 hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>

            {showDomainEditor && (
              <div className="mt-2.5 space-y-2 p-3 rounded-2xl bg-black/45 border border-white/10">
                <p className="text-[11px] text-white/70 leading-relaxed">
                  Only use this if you deployed DOSTI to Cloud Run or connected your own live
                  domain. Leave empty to use the default live app URL.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={customDomainInput}
                    onChange={(e) => setCustomDomainInput(e.target.value)}
                    placeholder="https://your-live-app-url.run.app"
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#161026] border border-white/15 text-xs text-white font-mono placeholder:text-white/35 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCustomDomain}
                    className="px-3.5 min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-extrabold transition"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
