import React, { useEffect, useRef, useState } from 'react';
import { Phone, ShieldCheck, ArrowRight, KeyRound, AlertCircle, Radio } from 'lucide-react';
import {
  auth,
  googleProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from '../lib/firebase';
import { YARI_ASSETS } from '../lib/assets';
import { capturePendingDeepLink, type PendingDeepLink } from '../lib/shareLinks';
import { YariLogo } from './YariLogo';
import { PWAInstallButton } from './PWAInstallBanner';

export function AuthScreen() {
  const [pendingLink] = useState<PendingDeepLink | null>(() => capturePendingDeepLink());
  const [mode, setMode] = useState<'google' | 'phone'>('google');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneNumber.trim();
    if (!/^\+[1-9]\d{6,14}$/.test(cleaned)) {
      setErrorMsg('Enter a valid international phone number starting with +, e.g. +14155552671.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, 'yari-recaptcha-container', {
          size: 'invisible',
        });
      }
      const result = await signInWithPhoneNumber(auth, cleaned, recaptchaRef.current);
      setConfirmation(result);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setErrorMsg(
          'Phone OTP is wired to Firebase Auth, but the Phone sign-in provider must be enabled in Firebase Console → Authentication → Sign-in method before SMS codes can be dispatched. You can sign in immediately with Google.'
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to send OTP. Verify Phone Auth is enabled in Firebase Console.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation || otpCode.trim().length < 6) {
      setErrorMsg('Enter the 6-digit verification code sent to your mobile number.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await confirmation.confirm(otpCode.trim());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07060B] text-[#F5F3FA] flex flex-col lg:flex-row">
      {/* Left Hero Panel (Desktop) / Compact Brand Banner (Mobile) */}
      <div className="relative lg:w-1/2 xl:w-[54%] flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden border-b lg:border-b-0 lg:border-r border-white/[0.07]">
        <img
          src={YARI_ASSETS.roomBackgrounds.royal}
          alt="DOSTI Royal Lounge backdrop"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07060B]/70 via-[#07060B]/75 to-[#07060B] pointer-events-none" />

        <div className="relative z-10">
          <YariLogo size="lg" showWordmark subtitle="Social Voice Lounge" />
        </div>

        <div className="relative z-10 my-10 lg:my-0 max-w-xl space-y-5">
          <p className="text-sm font-medium text-[#F3D27A] tracking-wide">
            Social Voice Rooms · Up to 20 Live Microphones
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-[1.12] tracking-tight">
            Where real voices gather after dark.
          </h1>
          <p className="text-base text-[#B6ADC9] leading-relaxed max-w-lg">
            Host public lounges or password-protected private rooms, talk in real time with up to 20 speakers, message friends directly, and celebrate hosts with virtual gifts.
          </p>

          <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/10 text-sm">
            <div>
              <p className="font-mono tabular-nums text-lg font-semibold text-[#F3D27A]">20</p>
              <p className="text-xs text-[#9C92B3] mt-0.5">Max mic seats</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-lg font-semibold text-white">Real-Time</p>
              <p className="text-xs text-[#9C92B3] mt-0.5">Live audio & sync</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-lg font-semibold text-white">Verified</p>
              <p className="text-xs text-[#9C92B3] mt-0.5">Google & OTP auth</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#817799] hidden lg:block">
          DOSTI Social Audio · Virtual gifts are for entertainment only with no cash withdrawal.
        </p>
      </div>

      {/* Right Sign-in Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-6">
          {pendingLink && (pendingLink.room || pendingLink.invite) && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-fuchsia-500/15 to-purple-500/15 border border-amber-400/35 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <Radio className="w-5 h-5 animate-pulse" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-amber-200">
                  {pendingLink.room
                    ? `You're invited to Voice Room #${pendingLink.room}`
                    : `Friend ID ${pendingLink.invite} invited you to DOSTI!`}
                </p>
                <p className="text-[11px] text-[#C8BEDF] mt-0.5">
                  {pendingLink.room
                    ? 'Sign in below to enter this live room automatically.'
                    : 'Sign in below to join live voice rooms & connect with friends.'}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-white">Sign in to DOSTI</h2>
            <p className="text-sm text-[#A59BBF]">
              Authenticate with Google or Mobile Number OTP to create your unique DOSTI ID.
            </p>
          </div>

          {/* Method Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#120F1C] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setMode('google');
                setErrorMsg(null);
              }}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition whitespace-nowrap ${
                mode === 'google'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#A59BBF] hover:text-white'
              }`}
            >
              Google Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('phone');
                setErrorMsg(null);
              }}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition whitespace-nowrap ${
                mode === 'phone'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#A59BBF] hover:text-white'
              }`}
            >
              Mobile OTP
            </button>
          </div>

          {errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
              <p className="leading-relaxed">{errorMsg}</p>
            </div>
          )}

          {mode === 'google' ? (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[52px] px-5 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D27A] to-[#C89B2B] text-[#0B0812] font-bold text-sm flex items-center justify-center gap-3 hover:brightness-105 active:scale-[0.99] transition disabled:opacity-60"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>{busy ? 'Connecting...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-xs text-[#8D82A8] leading-relaxed">
                Fast one-tap authentication backed by Firebase Authentication. New accounts receive a unique DOSTI ID and start with a verified 0-coin wallet.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {!confirmation ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="yari-phone"
                      className="block text-xs font-medium text-[#B8AED0]"
                    >
                      Mobile Number (E.164 format)
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#8D82A8] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        id="yari-phone"
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+1 415 555 2671"
                        className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-[#120F1C] border border-white/10 text-white placeholder:text-[#6C6382] text-sm focus:outline-none focus:border-[#D4AF37]"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-sm transition disabled:opacity-60"
                  >
                    {busy ? 'Sending SMS Code...' : 'Send Verification Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="yari-otp"
                      className="block text-xs font-medium text-[#B8AED0]"
                    >
                      6-Digit OTP Code sent to {phoneNumber}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#8D82A8] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        id="yari-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="000000"
                        className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-[#120F1C] border border-white/10 text-white font-mono tracking-[0.25em] text-base focus:outline-none focus:border-[#D4AF37]"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#F3D27A] text-[#0B0812] font-bold text-sm transition disabled:opacity-60"
                  >
                    {busy ? 'Verifying...' : 'Verify & Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmation(null);
                      setOtpCode('');
                    }}
                    className="w-full min-h-[44px] text-xs text-[#A59BBF] hover:text-white"
                  >
                    Use a different phone number
                  </button>
                </form>
              )}
              <p className="text-xs text-[#8D82A8] leading-relaxed">
                Note: Real SMS delivery requires Phone Auth to be enabled inside the Firebase Console for this project.
              </p>
            </div>
          )}

          <PWAInstallButton variant="card" />

          <div id="yari-recaptcha-container" />
        </div>
      </div>
    </div>
  );
}
