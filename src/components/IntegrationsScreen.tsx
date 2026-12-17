import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { auth } from '../lib/firebase';
import type { IntegrationStatusResponse } from '../types/yari';

interface IntegrationsScreenProps {
  onBack: () => void;
}

export function IntegrationsScreen({ onBack }: IntegrationsScreenProps) {
  const [status, setStatus] = useState<IntegrationStatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const resp = await fetch('/api/integrations/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok) throw new Error('Unable to load integration status');
        const data = (await resp.json()) as IntegrationStatusResponse;
        if (active) setStatus(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Status check failed');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const rows = status
    ? [
        {
          title: 'Firebase Authentication (Google Sign-In)',
          connected: status.firebaseGoogleAuth,
          detail: status.firebaseProjectId
            ? `Connected to project ${status.firebaseProjectId}`
            : 'Not configured',
        },
        {
          title: 'Cloud Firestore Real-Time Database & Security Rules',
          connected: status.firebaseFirestore,
          detail: 'Live sync for rooms, 20 mic seats, roles, friends, DMs, wallet ledger, and reports.',
        },
        {
          title: 'Built-In WebRTC + WebSocket Live Voice Audio',
          connected: status.webrtcVoiceMesh.ready,
          detail:
            'Real browser microphone capture, Web Audio level metering, and authenticated /ws/voice signaling.',
        },
        {
          title: 'Agora RTC Server-Side Token Endpoint (/api/rtc/token)',
          connected: status.agoraRtc.configured,
          detail: status.agoraRtc.configured
            ? 'AGORA_APP_ID & AGORA_APP_CERTIFICATE active.'
            : `Token builder implemented. Remaining to connect: set ${status.agoraRtc.missingSecrets.join(', ')} in server secrets.`,
        },
        {
          title: 'Tencent TRTC Server-Side UserSig Endpoint (/api/rtc/token)',
          connected: status.tencentTrtc.configured,
          detail: status.tencentTrtc.configured
            ? 'TRTC_SDK_APP_ID & TRTC_SECRET_KEY active.'
            : `UserSig builder implemented. Remaining to connect: set ${status.tencentTrtc.missingSecrets.join(', ')} in server secrets.`,
        },
        {
          title: 'Mobile Number SMS OTP Authentication',
          connected: false,
          detail: status.firebasePhoneOtp.note,
        },
        {
          title: 'Firebase Cloud Messaging (FCM) Push Notifications',
          connected: status.webPushFcm.configured,
          detail: status.webPushFcm.configured
            ? 'VAPID push key configured.'
            : 'In-app real-time notifications are live. Remaining to connect for background Android/Web push: configure FCM service worker & VITE_FIREBASE_VAPID_KEY.',
        },
        {
          title: 'Native Android Packaging (APK / Play Store)',
          connected: false,
          detail:
            'This workspace runs as a responsive mobile-first web application. To ship as a native Android APK with Play Billing, wrap with Capacitor/Android Studio or connect Kotlin/Jetpack Compose client to the same Firestore schema and /api/rtc/token server.',
        },
      ]
    : [];

  return (
    <div className="space-y-6 pb-24 lg:pb-10 max-w-3xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-[#120F1C] border border-white/[0.08] flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">Backend & SDK Readiness</h1>
          <p className="text-xs text-[#9C92B3]">
            Transparent inventory of live connections and remaining external credentials
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
          {error}
        </div>
      )}

      {!status && !error ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-[#120F1C] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="rounded-3xl bg-[#120F1C] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
          {rows.map((item) => (
            <div key={item.title} className="p-5 flex items-start gap-3.5">
              {item.connected ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-5 h-5 text-[#F3D27A] shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="text-sm font-bold text-white">{item.title}</h2>
                  <span
                    className={`text-xs font-medium ${
                      item.connected ? 'text-emerald-400' : 'text-[#F3D27A]'
                    }`}
                  >
                    {item.connected ? 'Connected' : 'Setup Required'}
                  </span>
                </div>
                <p className="text-xs text-[#A59BBF] leading-relaxed">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
