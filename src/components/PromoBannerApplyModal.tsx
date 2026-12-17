import { useState } from 'react';
import {
  Check,
  Copy,
  Hash,
  MessageSquare,
  Phone,
  Sparkles,
  X,
} from 'lucide-react';
import { formatDisplayId } from '../lib/crypto';
import { searchUsersByIdNumber } from '../lib/firestoreService';
import { getBannerTheme } from '../lib/promoBannerThemes';
import type { PromoBanner, PublicProfile } from '../types/yari';

interface PromoBannerApplyModalProps {
  banner: PromoBanner | null;
  currentUid: string;
  onClose: () => void;
  onStartDm?: (peer: PublicProfile) => void;
  onOpenWallet?: () => void;
}

export function PromoBannerApplyModal({
  banner,
  currentUid,
  onClose,
  onStartDm,
  onOpenWallet,
}: PromoBannerApplyModalProps) {
  const [copiedField, setCopiedField] = useState<'wa' | 'id' | null>(null);
  const [dmBusy, setDmBusy] = useState(false);
  const [dmError, setDmError] = useState<string | null>(null);

  if (!banner) return null;

  const theme = getBannerTheme(banner.themeKey);

  const handleCopy = async (val: string, field: 'wa' | 'id') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleMessageOfficialId = async () => {
    if (!onStartDm || !banner.contactYariId.trim()) return;
    setDmBusy(true);
    setDmError(null);
    try {
      const matches = await searchUsersByIdNumber(banner.contactYariId.trim());
      const target = matches.find((u) => u.uid !== currentUid) ?? matches[0];
      if (!target) {
        setDmError(`Official ID ${formatDisplayId(banner.contactYariId)} not found yet.`);
      } else if (target.uid === currentUid) {
        setDmError('This is your own Official DOSTI ID.');
      } else {
        onClose();
        onStartDm(target);
      }
    } catch {
      setDmError('Unable to open direct chat right now.');
    } finally {
      setDmBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#120E1D] border border-[#F3D27A]/45 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Top Banner Visual Header */}
        <div
          className={`relative h-40 p-5 flex flex-col justify-between bg-gradient-to-br ${theme.heroGradient}`}
        >
          {banner.imageUrl && (
            <img
              src={banner.imageUrl}
              alt={banner.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-70"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#120E1D] via-[#120E1D]/45 to-black/30" />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${theme.badgeClass}`}
            >
              {banner.badge}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-8 h-8 rounded-full bg-black/50 text-white hover:bg-black/75 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative z-10">
            <h3 className="text-xl font-black text-white leading-tight drop-shadow">
              {banner.title}
            </h3>
            {banner.subtitle && (
              <p className="text-xs text-[#F3E8FF] mt-1 line-clamp-2">{banner.subtitle}</p>
            )}
          </div>
        </div>

        {/* Body & Official Contact Details */}
        <div className="p-5 space-y-4">
          {banner.contactDetails.trim() && (
            <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-xs text-[#E5E0F3] whitespace-pre-line leading-relaxed">
              {banner.contactDetails}
            </div>
          )}

          {dmError && (
            <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs text-rose-100">
              {dmError}
            </div>
          )}

          <div className="space-y-2.5">
            {banner.contactWhatsapp.trim() && (
              <div className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-400/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/25 text-emerald-300 flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      Official WhatsApp / Contact
                    </p>
                    <p className="font-mono text-sm font-extrabold text-white truncate">
                      {banner.contactWhatsapp}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(banner.contactWhatsapp, 'wa')}
                  className="min-h-[36px] px-3 rounded-xl bg-emerald-500 text-[#04231A] text-xs font-black flex items-center gap-1 shrink-0"
                >
                  {copiedField === 'wa' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {banner.contactYariId.trim() && (
              <div className="p-3 rounded-2xl bg-[#D4AF37]/12 border border-[#F3D27A]/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/25 text-[#FDE047] flex items-center justify-center shrink-0">
                    <Hash className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#F3D27A]">
                      Official DOSTI ID
                    </p>
                    <p className="font-mono text-sm font-extrabold text-white truncate">
                      ID {formatDisplayId(banner.contactYariId)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopy(formatDisplayId(banner.contactYariId), 'id')}
                    className="min-h-[36px] px-2.5 rounded-xl bg-white/10 text-white text-xs font-bold flex items-center gap-1"
                  >
                    {copiedField === 'id' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {onStartDm && (
                    <button
                      type="button"
                      disabled={dmBusy}
                      onClick={() => void handleMessageOfficialId()}
                      className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] text-xs font-black flex items-center gap-1 disabled:opacity-50"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{dmBusy ? '...' : 'Message'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {banner.category === 'coin_seller_hiring' && onOpenWallet && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWallet();
              }}
              className="w-full min-h-[44px] rounded-2xl bg-white/[0.07] hover:bg-white/12 border border-[#F3D27A]/35 text-[#FDE047] text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>View Verified Official Sellers in Wallet</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
