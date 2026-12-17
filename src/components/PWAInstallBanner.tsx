import React, { useState } from 'react';
import { Download, Smartphone, Share, MoreVertical, CheckCircle2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner' | 'card';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [installing, setInstalling] = useState(false);

  // Hide automatically when already running as the installed DOSTI standalone app
  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        const accepted = await install();
        if (!accepted) {
          setShowGuide(true);
        }
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'card' ? (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={installing}
          className={`w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#D4AF37]/20 via-[#F59E0B]/15 to-[#7C3AED]/20 border border-[#F3D27A]/45 hover:border-[#FDE047] flex items-center justify-between gap-3 text-left transition active:scale-[0.99] ${className}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="DOSTI App"
              className="w-11 h-11 rounded-2xl border border-[#F3D27A]/60 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-white truncate">Install DOSTI App</p>
              <p className="text-[11px] text-[#FDE68A]/90 truncate">
                Add DOSTI icon to Home Screen · Fullscreen Voice App
              </p>
            </div>
          </div>
          <span className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02] text-xs font-black flex items-center gap-1.5 shrink-0 shadow-md">
            <Download className="w-3.5 h-3.5 stroke-[2.5]" />
            {installing ? 'Installing...' : 'Install'}
          </span>
        </button>
      ) : variant === 'banner' ? (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={installing}
          className={`w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#EA580C] via-[#F59E0B] to-[#FDE047] text-[#1A0D02] text-xs font-black flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(245,158,11,0.35)] active:scale-[0.98] transition ${className}`}
        >
          <Download className="w-4 h-4 stroke-[2.5]" />
          <span>{installing ? 'Installing DOSTI App...' : 'Install DOSTI App on Phone'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          disabled={installing}
          className={`min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-[#F59E0B]/20 to-[#FDE047]/20 border border-[#F3D27A]/50 hover:bg-[#F59E0B]/30 text-[#FEF08A] text-xs font-extrabold flex items-center gap-1.5 transition active:scale-95 ${className}`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>{installing ? 'Installing...' : 'Install DOSTI'}</span>
        </button>
      )}

      {/* Clean Fallback Guide Modal (iOS Safari / Android Chrome Menu) */}
      {showGuide && (
        <div
          className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#120D20] border border-[#F3D27A]/40 p-5 text-white space-y-4 shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="DOSTI"
                  className="w-12 h-12 rounded-2xl border border-[#F3D27A]/60 shadow-lg"
                />
                <div>
                  <h3 className="text-base font-extrabold text-white">Install DOSTI App</h3>
                  <p className="text-xs text-[#FDE68A]">Fullscreen Home Screen App</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs text-[#E4DDF5] bg-black/35 rounded-2xl p-3.5 border border-white/10">
                <p className="font-bold text-[#FEF08A] flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4" />
                  iPhone / iPad (Safari)
                </p>
                <p className="flex items-start gap-2">
                  <span className="font-mono font-black text-[#FDE047]">1.</span>
                  <span>
                    Tap the <Share className="inline w-3.5 h-3.5 text-sky-300 mx-0.5" />{' '}
                    <strong>Share</strong> button at the bottom of Safari.
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="font-mono font-black text-[#FDE047]">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.
                  </span>
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-[#E4DDF5] bg-black/35 rounded-2xl p-3.5 border border-white/10">
                <p className="font-bold text-[#FEF08A] flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4" />
                  Android Phone (Chrome)
                </p>
                <p className="flex items-start gap-2">
                  <span className="font-mono font-black text-[#FDE047]">1.</span>
                  <span>
                    Open the DOSTI link in <strong>Google Chrome</strong> and tap the{' '}
                    <MoreVertical className="inline w-3.5 h-3.5 text-[#FDE047]" />{' '}
                    <strong>3-dot menu</strong> (top-right).
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="font-mono font-black text-[#FDE047]">2.</span>
                  <span>
                    Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) →{' '}
                    <strong>Install</strong>.
                  </span>
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px] text-emerald-300 px-1">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Installs with the DOSTI icon &amp; opens fullscreen without any browser bar!</span>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#1A0D02] text-xs font-black"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
