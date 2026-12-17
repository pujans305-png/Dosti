import { auth } from './firebase';

export type VoiceConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface RtcTokenStatus {
  provider: 'agora' | 'trtc' | 'webrtc_mesh';
  sdkConfigured: boolean;
  iceServers?: RTCIceServer[];
  message?: string;
  missingSecrets?: string[];
  channel?: string;
  expiresInSeconds?: number;
}

export interface VoiceEngineCallbacks {
  onConnectionStateChange: (state: VoiceConnectionState) => void;
  onSpeakingLevelsChange: (levels: Record<string, number>) => void;
  onRemotePeerCountChange: (count: number) => void;
  onMicPermissionError: (message: string | null) => void;
  onRtcStatusChange: (status: RtcTokenStatus) => void;
  onAudioPlaybackBlockedChange?: (blocked: boolean) => void;
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

interface PeerMeta {
  pc: RTCPeerConnection;
  makingOffer: boolean;
  needsRenegotiate: boolean;
  pendingIce: RTCIceCandidateInit[];
  remoteStream?: MediaStream;
  iceDisconnectTimer?: number | null;
  iceFallbackTimer?: number | null;
  needsRelayFallback: boolean;
  receivingWebRtcAudio: boolean;
  lastInboundBytes: number;
  lastInboundProgressMs: number;
  lastIceRestartMs: number;
  nextRelayPlayTime: number;
}

// ==================== PERSISTENT SHARED MICROPHONE STREAM ====================
// Once the user allows microphone access ONCE, keep the live audio capture warm
// across seat hops and room switches (muting via track.enabled=false when off-mic)
// so permission is never lost and audio starts instantaneously without dropouts.
let sharedMicStream: MediaStream | null = null;
let pendingMicRequest: Promise<MediaStream> | null = null;

function isStreamLive(stream: MediaStream | null): stream is MediaStream {
  if (!stream) return false;
  const tracks = stream.getAudioTracks();
  return tracks.length > 0 && tracks.some((t) => t.readyState === 'live');
}

async function acquirePersistentMicStream(): Promise<MediaStream> {
  if (isStreamLive(sharedMicStream)) {
    return sharedMicStream;
  }
  if (pendingMicRequest) {
    return pendingMicRequest;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('UNAVAILABLE');
  }

  pendingMicRequest = navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    })
    .then((stream) => {
      sharedMicStream = stream;
      return stream;
    })
    .finally(() => {
      pendingMicRequest = null;
    });

  return pendingMicRequest;
}

function int16ToBase64(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToInt16(b64: string): Int16Array | null {
  try {
    const binary = atob(b64);
    const len = binary.length - (binary.length % 2);
    if (len < 2) return null;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Int16Array(bytes.buffer);
  } catch {
    return null;
  }
}

export class YariVoiceEngine {
  private ws: WebSocket | null = null;
  private localStream: MediaStream | null = null;
  private meterContext: AudioContext | null = null;
  private playbackContext: AudioContext | null = null;
  private playbackGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private relaySource: MediaStreamAudioSourceNode | null = null;
  private relayProcessor: ScriptProcessorNode | null = null;
  private relaySinkGain: GainNode | null = null;
  private relaySeq = 0;
  private relaySampleQueue: number[] = [];
  private meterTimer: number | null = null;
  private statsTimer: number | null = null;
  private pingTimer: number | null = null;
  private tokenRefreshTimer: number | null = null;
  private watchdogTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private lastPongAtMs = 0;
  private lastMicRecoveryAttemptMs = 0;
  private keepaliveCtx: AudioContext | null = null;
  private keepaliveOsc: OscillatorNode | null = null;
  private keepaliveAudioEl: HTMLAudioElement | null = null;
  private intentionallyDisconnected = false;
  private rtcConfig: RTCConfiguration = {
    iceServers: DEFAULT_ICE_SERVERS,
    iceCandidatePoolSize: 8,
  };
  private peers = new Map<string, PeerMeta>();
  private remoteAudioElements = new Map<string, HTMLAudioElement>();
  private audioContainer: HTMLDivElement | null = null;
  private speakingLevels: Record<string, number> = {};
  private myUid = '';
  private displayName = '';
  private roomId = '';
  private isMuted = true;
  private isOnMic = false;
  private speakerMuted = false;
  private audioBlocked = false;
  private callbacks: VoiceEngineCallbacks;

  private boundUnlockHandler: () => void;
  private boundVisibilityHandler: () => void;
  private boundOnlineHandler: () => void;

  constructor(callbacks: VoiceEngineCallbacks) {
    this.callbacks = callbacks;

    // Any tap/click anywhere inside the app silently unlocks blocked mobile audio playback
    this.boundUnlockHandler = () => {
      if (
        this.audioBlocked ||
        (this.playbackContext && this.playbackContext.state === 'suspended') ||
        (this.meterContext && this.meterContext.state === 'suspended')
      ) {
        void this.unlockAudioPlayback();
      }
    };

    // Returning from background / phone unlock restores audio playback, mic track & signaling immediately
    this.boundVisibilityHandler = () => {
      if (document.visibilityState !== 'visible' || this.intentionallyDisconnected) return;
      void this.unlockAudioPlayback();
      if (this.isOnMic && !isStreamLive(this.localStream)) {
        void this.enableMicrophone(this.isMuted);
      }
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
        this.scheduleReconnect(200);
      }
    };

    // Switching WiFi <-> 4G/5G immediately reconnects signaling & restarts ICE for active peers
    this.boundOnlineHandler = () => {
      if (this.intentionallyDisconnected) return;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        this.scheduleReconnect(250);
      } else {
        for (const [remoteUid, meta] of this.peers.entries()) {
          if (
            meta.pc.iceConnectionState === 'disconnected' ||
            meta.pc.iceConnectionState === 'failed'
          ) {
            void this.restartPeerIce(remoteUid, meta);
          }
        }
      }
    };
  }

  private attachGlobalListeners(): void {
    window.addEventListener('pointerdown', this.boundUnlockHandler, { passive: true });
    window.addEventListener('touchstart', this.boundUnlockHandler, { passive: true });
    window.addEventListener('click', this.boundUnlockHandler, { passive: true });
    document.addEventListener('visibilitychange', this.boundVisibilityHandler);
    window.addEventListener('online', this.boundOnlineHandler);
  }

  private detachGlobalListeners(): void {
    window.removeEventListener('pointerdown', this.boundUnlockHandler);
    window.removeEventListener('touchstart', this.boundUnlockHandler);
    window.removeEventListener('click', this.boundUnlockHandler);
    document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
    window.removeEventListener('online', this.boundOnlineHandler);
  }

  private ensureAudioContainer(): HTMLDivElement {
    if (this.audioContainer && document.body.contains(this.audioContainer)) {
      return this.audioContainer;
    }
    const container = document.createElement('div');
    container.setAttribute('data-yari-voice-audio', 'true');
    // Keep inside viewport so Android Chrome/WebView never suspends background off-screen <audio> elements
    container.style.position = 'fixed';
    container.style.width = '2px';
    container.style.height = '2px';
    container.style.opacity = '0.01';
    container.style.pointerEvents = 'none';
    container.style.right = '0';
    container.style.bottom = '0';
    container.style.zIndex = '0';
    document.body.appendChild(container);
    this.audioContainer = container;
    return container;
  }

  private ensurePlaybackAudioContext(): { ctx: AudioContext; gain: GainNode } | null {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.playbackContext || this.playbackContext.state === 'closed') {
        const ctx = new AudioCtx();
        ctx.onstatechange = () => {
          if (!this.intentionallyDisconnected && ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
          }
        };
        this.playbackContext = ctx;
        this.playbackGain = ctx.createGain();
        this.playbackGain.gain.value = this.speakerMuted ? 0 : 1;
        this.playbackGain.connect(ctx.destination);
      }
      if (!this.playbackGain) {
        this.playbackGain = this.playbackContext.createGain();
        this.playbackGain.gain.value = this.speakerMuted ? 0 : 1;
        this.playbackGain.connect(this.playbackContext.destination);
      }
      return { ctx: this.playbackContext, gain: this.playbackGain };
    } catch {
      return null;
    }
  }

  private startBackgroundKeepalive(): void {
    try {
      if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'DOSTI Live Voice Room',
          artist: this.displayName || 'Voice Chat',
          album: '24/7 Audio Room',
        });
        navigator.mediaSession.playbackState = 'playing';
      }
    } catch {
      // Ignore unsupported MediaSession
    }

    if (this.keepaliveAudioEl) {
      if (this.keepaliveAudioEl.paused) {
        void this.keepaliveAudioEl.play().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const dest = ctx.createMediaStreamDestination();
      osc.frequency.value = 1;
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(dest);
      osc.start();

      const el = document.createElement('audio');
      el.loop = true;
      el.muted = true;
      el.volume = 0;
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');
      el.srcObject = dest.stream;
      this.ensureAudioContainer().appendChild(el);
      void el.play().catch(() => {});

      this.keepaliveCtx = ctx;
      this.keepaliveOsc = osc;
      this.keepaliveAudioEl = el;
    } catch {
      // Non-fatal fallback if background keepalive audio is unavailable
    }
  }

  private stopBackgroundKeepalive(): void {
    if (this.keepaliveAudioEl) {
      try {
        this.keepaliveAudioEl.pause();
        this.keepaliveAudioEl.srcObject = null;
        this.keepaliveAudioEl.parentNode?.removeChild(this.keepaliveAudioEl);
      } catch {
        // ignore
      }
      this.keepaliveAudioEl = null;
    }
    if (this.keepaliveOsc) {
      try {
        this.keepaliveOsc.stop();
        this.keepaliveOsc.disconnect();
      } catch {
        // ignore
      }
      this.keepaliveOsc = null;
    }
    if (this.keepaliveCtx) {
      void this.keepaliveCtx.close().catch(() => {});
      this.keepaliveCtx = null;
    }
    try {
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'none';
      }
    } catch {
      // ignore
    }
  }

  public setSpeakerMuted(muted: boolean): void {
    this.speakerMuted = muted;
    if (this.playbackGain && this.playbackContext) {
      this.playbackGain.gain.setValueAtTime(muted ? 0 : 1, this.playbackContext.currentTime);
    }
    for (const audioEl of this.remoteAudioElements.values()) {
      audioEl.muted = muted;
      audioEl.volume = muted ? 0 : 1;
      if (!muted) {
        void audioEl.play().catch(() => {
          this.setAudioBlocked(true);
        });
      }
    }
  }

  public async unlockAudioPlayback(): Promise<void> {
    if (this.meterContext && this.meterContext.state === 'suspended') {
      try {
        await this.meterContext.resume();
      } catch {
        // ignore
      }
    }
    let stillBlocked = false;
    const pb = this.ensurePlaybackAudioContext();
    if (pb && pb.ctx.state === 'suspended') {
      try {
        await pb.ctx.resume();
      } catch {
        stillBlocked = true;
      }
    }
    for (const audioEl of this.remoteAudioElements.values()) {
      audioEl.muted = this.speakerMuted;
      audioEl.volume = this.speakerMuted ? 0 : 1;
      try {
        await audioEl.play();
      } catch {
        stillBlocked = true;
      }
    }
    this.setAudioBlocked(stillBlocked);
  }

  private setAudioBlocked(blocked: boolean): void {
    if (this.audioBlocked !== blocked) {
      this.audioBlocked = blocked;
      this.callbacks.onAudioPlaybackBlockedChange?.(blocked);
    }
  }

  public async connectToRoom(
    roomId: string,
    displayName: string,
    isOnMic: boolean
  ): Promise<void> {
    this.disconnect();
    const user = auth.currentUser;
    if (!user) return;

    this.intentionallyDisconnected = false;
    this.reconnectAttempts = 0;
    this.myUid = user.uid;
    this.displayName = displayName;
    this.roomId = roomId;
    this.isOnMic = isOnMic;
    this.ensureAudioContainer();
    this.attachGlobalListeners();
    this.startBackgroundKeepalive();
    this.callbacks.onConnectionStateChange('connecting');

    // Fetch ICE/TURN & RTC config with bounded timeout before peer negotiation starts
    try {
      const idToken = await user.getIdToken();
      const ctrl = new AbortController();
      const timeoutId = window.setTimeout(() => ctrl.abort(), 1800);
      const tokenResp = await fetch('/api/rtc/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          roomId,
          provider: 'agora',
          role: isOnMic ? 'publisher' : 'subscriber',
        }),
        signal: ctrl.signal,
      }).finally(() => {
        window.clearTimeout(timeoutId);
      });
      if (tokenResp.ok) {
        const data = (await tokenResp.json()) as RtcTokenStatus;
        if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          this.rtcConfig = {
            iceServers: data.iceServers,
            iceCandidatePoolSize: 8,
          };
        }
        this.callbacks.onRtcStatusChange(data);
      }
    } catch {
      // Non-fatal: WebRTC signaling + WS relay still proceed with default STUN config
    }

    this.startWebRtcStatsMonitor();
    this.startTokenRefreshLoop();
    this.startWatchdogLoop();
    await this.openSignalingSocket();
  }

  private clearPingTimer(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private clearTokenRefreshTimer(): void {
    if (this.tokenRefreshTimer !== null) {
      window.clearInterval(this.tokenRefreshTimer);
      this.tokenRefreshTimer = null;
    }
  }

  private clearWatchdogTimer(): void {
    if (this.watchdogTimer !== null) {
      window.clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearStatsTimer(): void {
    if (this.statsTimer !== null) {
      window.clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
  }

  private startTokenRefreshLoop(): void {
    this.clearTokenRefreshTimer();
    // Proactively refresh Firebase ID token every 45 minutes without dropping the 24/7 socket
    this.tokenRefreshTimer = window.setInterval(async () => {
      if (this.intentionallyDisconnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return;
      }
      const user = auth.currentUser;
      if (!user) return;
      try {
        const freshToken = await user.getIdToken(true);
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'refresh-auth', idToken: freshToken }));
        }
      } catch {
        // Non-fatal: reconnect loop will acquire a fresh token if needed
      }
    }, 45 * 60 * 1000);
  }

  private startWatchdogLoop(): void {
    this.clearWatchdogTimer();
    this.watchdogTimer = window.setInterval(() => {
      if (this.intentionallyDisconnected || !this.roomId) return;

      // 1. Keep WebSocket signaling alive across network / mobile radio blips
      if (
        (!this.ws || this.ws.readyState === WebSocket.CLOSED) &&
        this.reconnectTimer === null
      ) {
        this.scheduleReconnect(250);
      }

      // 2. Auto-resume any AudioContext suspended by OS power-saving
      if (this.playbackContext && this.playbackContext.state === 'suspended') {
        void this.playbackContext.resume().catch(() => {});
      }
      if (this.meterContext && this.meterContext.state === 'suspended') {
        void this.meterContext.resume().catch(() => {});
      }
      if (this.keepaliveCtx && this.keepaliveCtx.state === 'suspended') {
        void this.keepaliveCtx.resume().catch(() => {});
      }
      if (this.keepaliveAudioEl && this.keepaliveAudioEl.paused) {
        void this.keepaliveAudioEl.play().catch(() => {});
      }

      // 3. Ensure remote <audio> elements remain actively playing (never frozen after screen lock)
      for (const audioEl of this.remoteAudioElements.values()) {
        audioEl.muted = this.speakerMuted;
        audioEl.volume = this.speakerMuted ? 0 : 1;
        if (audioEl.paused && audioEl.srcObject) {
          void audioEl.play().catch(() => {});
        }
      }

      // 4. Auto-recover microphone capture if OS temporarily reclaimed the track
      const now = Date.now();
      if (
        this.isOnMic &&
        !isStreamLive(this.localStream) &&
        now - this.lastMicRecoveryAttemptMs > 6_000
      ) {
        this.lastMicRecoveryAttemptMs = now;
        void this.enableMicrophone(this.isMuted);
      }

      // 5. Recover stalled/failed WebRTC peers every 8 seconds
      for (const [remoteUid, meta] of this.peers.entries()) {
        if (meta.pc.connectionState === 'closed') continue;
        const iceBad =
          meta.pc.iceConnectionState === 'disconnected' ||
          meta.pc.iceConnectionState === 'failed' ||
          meta.pc.connectionState === 'failed';
        const stalled =
          now - meta.lastInboundProgressMs > 12_000 &&
          now - meta.lastIceRestartMs > 12_000;
        if ((iceBad || stalled) && now - meta.lastIceRestartMs > 8_000) {
          meta.needsRelayFallback = true;
          meta.lastIceRestartMs = now;
          void this.restartPeerIce(remoteUid, meta);
        }
      }
    }, 4_000);
  }

  private startWebRtcStatsMonitor(): void {
    this.clearStatsTimer();
    this.statsTimer = window.setInterval(async () => {
      if (this.intentionallyDisconnected) return;
      const now = Date.now();
      for (const meta of this.peers.values()) {
        if (meta.pc.connectionState === 'closed') continue;
        try {
          const stats = await meta.pc.getStats();
          let inboundBytes = 0;
          stats.forEach((report) => {
            if (
              report.type === 'inbound-rtp' &&
              (report as { kind?: string; mediaType?: string }).kind === 'audio'
            ) {
              inboundBytes += Number((report as { bytesReceived?: number }).bytesReceived || 0);
            }
          });
          if (inboundBytes > meta.lastInboundBytes) {
            meta.lastInboundBytes = inboundBytes;
            meta.lastInboundProgressMs = now;
            meta.receivingWebRtcAudio = true;
            meta.needsRelayFallback = false;
          } else if (
            meta.pc.iceConnectionState === 'failed' ||
            meta.pc.iceConnectionState === 'disconnected' ||
            now - meta.lastInboundProgressMs > 6_000
          ) {
            meta.receivingWebRtcAudio = false;
            meta.needsRelayFallback = true;
          }
        } catch {
          // ignore stats read error
        }
      }
    }, 1500);
  }

  private scheduleReconnect(delayOverrideMs?: number): void {
    if (this.intentionallyDisconnected || !this.roomId) return;
    this.clearReconnectTimer();
    const backoff =
      typeof delayOverrideMs === 'number'
        ? delayOverrideMs
        : Math.min(5000, 1000 * Math.pow(1.6, Math.min(this.reconnectAttempts, 5)));
    this.reconnectAttempts += 1;
    this.callbacks.onConnectionStateChange('connecting');
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.intentionallyDisconnected && this.roomId) {
        void this.openSignalingSocket();
      }
    }, backoff);
  }

  private async openSignalingSocket(): Promise<void> {
    if (this.intentionallyDisconnected || !this.roomId) return;
    const user = auth.currentUser;
    if (!user) return;

    this.clearPingTimer();
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    let idToken = '';
    try {
      // Force refresh on reconnects so 1-hour Firebase tokens never keep expiring cleanly
      idToken = await user.getIdToken(this.reconnectAttempts > 0);
    } catch {
      this.scheduleReconnect(2000);
      return;
    }

    if (this.intentionallyDisconnected) return;

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}/ws/voice`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws || this.intentionallyDisconnected) return;
      this.reconnectAttempts = 0;
      this.lastPongAtMs = Date.now();
      ws.send(
        JSON.stringify({
          type: 'auth',
          idToken,
          displayName: this.displayName,
        })
      );

      // Client-side 18s JSON heartbeat + 45s dead-socket watchdog keeps 24/7 voice rooms alive continuously
      this.clearPingTimer();
      this.pingTimer = window.setInterval(() => {
        if (this.ws !== ws || this.intentionallyDisconnected) return;
        if (Date.now() - this.lastPongAtMs > 45_000) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          this.scheduleReconnect(150);
          return;
        }
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 18_000);
    };

    ws.onmessage = async (event) => {
      if (this.ws !== ws || this.intentionallyDisconnected) return;
      this.lastPongAtMs = Date.now();
      try {
        const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        const type = typeof msg.type === 'string' ? msg.type : '';

        if (type === 'pong' || type === 'auth-refreshed') return;

        if (type === 'relay-audio') {
          const fromUid = typeof msg.fromUid === 'string' ? msg.fromUid : '';
          const pcm16 = typeof msg.pcm16 === 'string' ? msg.pcm16 : '';
          const sampleRate = typeof msg.sampleRate === 'number' ? msg.sampleRate : 16000;
          if (!fromUid || !pcm16 || this.speakerMuted) return;
          const peerMeta = this.peers.get(fromUid);
          // Avoid double playback when native WebRTC audio is already flowing for this peer
          if (peerMeta?.receivingWebRtcAudio) return;
          this.playRelayedAudioChunk(fromUid, pcm16, sampleRate);
          return;
        }

        if (type === 'error') {
          const errText = typeof msg.message === 'string' ? msg.message.toLowerCase() : '';
          if (errText.includes('token') || errText.includes('auth')) {
            this.reconnectAttempts = Math.max(1, this.reconnectAttempts);
            this.scheduleReconnect(400);
          }
          return;
        }

        if (type === 'auth-ok') {
          this.callbacks.onConnectionStateChange('connected');
          ws.send(
            JSON.stringify({
              type: 'join-room',
              roomId: this.roomId,
              isOnMic: this.isOnMic,
            })
          );
          return;
        }

        if (type === 'room-peers') {
          const peersList = Array.isArray(msg.peers)
            ? (msg.peers as Array<{ uid: string }>)
            : [];
          const activePeerIds = new Set(peersList.map((p) => p.uid).filter(Boolean));
          for (const existingUid of Array.from(this.peers.keys())) {
            if (!activePeerIds.has(existingUid)) {
              this.closePeer(existingUid);
            }
          }
          this.callbacks.onRemotePeerCountChange(activePeerIds.size);
          for (const remote of peersList) {
            if (remote.uid && remote.uid !== this.myUid) {
              const existing = this.peers.get(remote.uid);
              if (existing && existing.pc.connectionState === 'connected') {
                continue;
              }
              if (existing) {
                this.closePeer(remote.uid);
              }
              await this.createPeerConnection(remote.uid, true);
            }
          }
          if (this.isOnMic && isStreamLive(this.localStream)) {
            await this.attachLocalStreamToPeers();
          }
          return;
        }

        if (type === 'peer-joined') {
          const peerUid = typeof msg.uid === 'string' ? msg.uid : '';
          if (peerUid && peerUid !== this.myUid) {
            const prev = this.peers.get(peerUid);
            if (prev && (prev.pc.connectionState === 'failed' || prev.pc.connectionState === 'closed')) {
              this.closePeer(peerUid);
            }
            await this.createPeerConnection(peerUid, false);
            this.callbacks.onRemotePeerCountChange(this.peers.size);
          }
          return;
        }

        if (type === 'peer-left') {
          const peerUid = typeof msg.uid === 'string' ? msg.uid : '';
          if (peerUid) {
            this.closePeer(peerUid);
            this.callbacks.onRemotePeerCountChange(this.peers.size);
          }
          return;
        }

        if (type === 'peer-speaking') {
          const peerUid = typeof msg.uid === 'string' ? msg.uid : '';
          const level = typeof msg.level === 'number' ? msg.level : 0;
          if (peerUid) {
            this.speakingLevels = { ...this.speakingLevels, [peerUid]: level };
            this.callbacks.onSpeakingLevelsChange(this.speakingLevels);
          }
          return;
        }

        if (type === 'webrtc-offer') {
          const fromUid = typeof msg.fromUid === 'string' ? msg.fromUid : '';
          const offer = msg.payload as RTCSessionDescriptionInit;
          if (!fromUid || !offer) return;
          const meta = await this.createPeerConnection(fromUid, false);
          const pc = meta.pc;
          const isPolite = this.myUid < fromUid;
          const offerCollision = meta.makingOffer || pc.signalingState !== 'stable';

          if (offerCollision) {
            if (!isPolite) {
              return;
            }
            try {
              await pc.setLocalDescription({ type: 'rollback' });
            } catch {
              // ignore rollback if not needed
            }
          }

          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          await this.flushPendingIce(meta);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.sendSignal({
            type: 'webrtc-answer',
            targetUid: fromUid,
            payload: pc.localDescription ?? answer,
          });
          return;
        }

        if (type === 'webrtc-answer') {
          const fromUid = typeof msg.fromUid === 'string' ? msg.fromUid : '';
          const answer = msg.payload as RTCSessionDescriptionInit;
          const meta = this.peers.get(fromUid);
          if (meta && answer && meta.pc.signalingState === 'have-local-offer') {
            await meta.pc.setRemoteDescription(new RTCSessionDescription(answer));
            await this.flushPendingIce(meta);
          }
          return;
        }

        if (type === 'webrtc-ice') {
          const fromUid = typeof msg.fromUid === 'string' ? msg.fromUid : '';
          const candidate = msg.payload as RTCIceCandidateInit;
          const meta = this.peers.get(fromUid);
          if (meta && candidate) {
            if (meta.pc.remoteDescription && meta.pc.remoteDescription.type) {
              try {
                await meta.pc.addIceCandidate(new RTCIceCandidate(candidate));
              } catch {
                // ignore stale candidate
              }
            } else {
              meta.pendingIce.push(candidate);
            }
          }
        }
      } catch {
        // Ignore transient signaling frame errors
      }
    };

    ws.onerror = () => {
      if (this.ws === ws && !this.intentionallyDisconnected) {
        this.callbacks.onConnectionStateChange('connecting');
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.clearPingTimer();
        this.ws = null;
        if (!this.intentionallyDisconnected) {
          this.scheduleReconnect();
        } else {
          this.callbacks.onConnectionStateChange('disconnected');
        }
      }
    };
  }

  private playRelayedAudioChunk(fromUid: string, b64: string, sampleRate: number): void {
    const pb = this.ensurePlaybackAudioContext();
    if (!pb) return;
    if (pb.ctx.state === 'suspended') {
      void pb.ctx.resume().catch(() => {
        this.setAudioBlocked(true);
      });
      if (pb.ctx.state === 'suspended') {
        this.setAudioBlocked(true);
        return;
      }
    }

    const int16 = base64ToInt16(b64);
    if (!int16 || int16.length === 0) return;

    const buffer = pb.ctx.createBuffer(1, int16.length, sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < int16.length; i += 1) {
      channelData[i] = int16[i] / 32768;
    }

    const src = pb.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(pb.gain);

    const peerMeta = this.peers.get(fromUid);
    const now = pb.ctx.currentTime;
    const minStart = now + 0.03;
    const prevNext = peerMeta ? peerMeta.nextRelayPlayTime : minStart;
    // Snap cleanly if jitter drifts > 300ms behind or ahead
    const startAt = prevNext < now || prevNext - now > 0.35 ? minStart : prevNext;
    src.start(startAt);
    if (peerMeta) {
      peerMeta.nextRelayPlayTime = startAt + buffer.duration;
    }
  }

  private isAnyPeerNeedingRelay(): boolean {
    for (const meta of this.peers.values()) {
      if (meta.needsRelayFallback && !meta.receivingWebRtcAudio) {
        return true;
      }
    }
    return false;
  }

  public async enableMicrophone(startMuted: boolean): Promise<boolean> {
    this.isOnMic = true;
    this.isMuted = startMuted;
    this.callbacks.onMicPermissionError(null);

    void this.unlockAudioPlayback();

    try {
      const stream = await acquirePersistentMicStream();
      this.localStream = stream;

      for (const track of stream.getAudioTracks()) {
        track.enabled = !startMuted;
        track.onended = () => {
          if (sharedMicStream === stream) {
            sharedMicStream = null;
          }
          if (this.isOnMic && !this.intentionallyDisconnected) {
            window.setTimeout(() => {
              if (this.isOnMic && !this.intentionallyDisconnected && !isStreamLive(this.localStream)) {
                void this.enableMicrophone(this.isMuted);
              }
            }, 350);
          }
        };
      }

      this.startAudioMeter(stream);
      await this.attachLocalStreamToPeers();
      this.sendSignal({ type: 'mic-state', isOnMic: true });
      return true;
    } catch (err) {
      const msg =
        err instanceof Error && err.message === 'UNAVAILABLE'
          ? 'Microphone capture is unavailable in this browser context. Use HTTPS or grant audio permissions.'
          : err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Microphone permission blocked. Tap "Allow Mic" and choose Allow to talk.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'No microphone device detected.'
              : 'Unable to access microphone. Tap Retry Mic to reconnect.';
      this.callbacks.onMicPermissionError(msg);
      return false;
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !muted;
      }
    }
    if (!muted) {
      void this.unlockAudioPlayback();
      if (this.isOnMic && !isStreamLive(this.localStream)) {
        void this.enableMicrophone(false);
      }
    }
    if (muted && this.myUid) {
      this.relaySampleQueue = [];
      this.speakingLevels = { ...this.speakingLevels, [this.myUid]: 0 };
      this.callbacks.onSpeakingLevelsChange(this.speakingLevels);
      this.sendSignal({ type: 'speaking', level: 0 });
    }
  }

  private teardownMeterAndRelay(): void {
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    if (this.relayProcessor) {
      try {
        this.relayProcessor.onaudioprocess = null;
        this.relayProcessor.disconnect();
      } catch {
        // ignore
      }
      this.relayProcessor = null;
    }
    if (this.relaySource) {
      try {
        this.relaySource.disconnect();
      } catch {
        // ignore
      }
      this.relaySource = null;
    }
    if (this.relaySinkGain) {
      try {
        this.relaySinkGain.disconnect();
      } catch {
        // ignore
      }
      this.relaySinkGain = null;
    }
    this.relaySampleQueue = [];
    if (this.meterContext) {
      void this.meterContext.close().catch(() => {});
      this.meterContext = null;
      this.analyser = null;
    }
  }

  public releaseMicrophone(): void {
    this.isOnMic = false;
    this.isMuted = true;
    this.teardownMeterAndRelay();
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = false;
      }
      this.localStream = null;
    }
    for (const meta of this.peers.values()) {
      for (const sender of meta.pc.getSenders()) {
        if (sender.track && sender.track.kind === 'audio') {
          void sender.replaceTrack(null).catch(() => {});
        }
      }
    }
    if (this.myUid) {
      this.speakingLevels = { ...this.speakingLevels, [this.myUid]: 0 };
      this.callbacks.onSpeakingLevelsChange(this.speakingLevels);
      this.sendSignal({ type: 'speaking', level: 0 });
    }
    this.sendSignal({ type: 'mic-state', isOnMic: false });
  }

  public disconnect(): void {
    this.intentionallyDisconnected = true;
    this.clearReconnectTimer();
    this.clearPingTimer();
    this.clearTokenRefreshTimer();
    this.clearWatchdogTimer();
    this.clearStatsTimer();
    this.stopBackgroundKeepalive();
    this.detachGlobalListeners();
    this.releaseMicrophone();
    if (this.playbackGain) {
      try {
        this.playbackGain.disconnect();
      } catch {
        // ignore
      }
      this.playbackGain = null;
    }
    if (this.playbackContext) {
      void this.playbackContext.close().catch(() => {});
      this.playbackContext = null;
    }
    for (const peerUid of Array.from(this.peers.keys())) {
      this.closePeer(peerUid);
    }
    if (this.audioContainer && this.audioContainer.parentNode) {
      this.audioContainer.parentNode.removeChild(this.audioContainer);
      this.audioContainer = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'leave-room' }));
        }
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.roomId = '';
    this.speakingLevels = {};
    this.setAudioBlocked(false);
    this.callbacks.onSpeakingLevelsChange({});
    this.callbacks.onRemotePeerCountChange(0);
    this.callbacks.onConnectionStateChange('disconnected');
  }

  private sendSignal(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private async flushPendingIce(meta: PeerMeta): Promise<void> {
    if (!meta.pendingIce.length) return;
    const queued = meta.pendingIce.splice(0, meta.pendingIce.length);
    for (const c of queued) {
      try {
        await meta.pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore stale ICE candidate
      }
    }
  }

  private startAudioMeter(stream: MediaStream): void {
    this.teardownMeterAndRelay();
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const meterCtx = new AudioCtx();
      meterCtx.onstatechange = () => {
        if (!this.intentionallyDisconnected && this.isOnMic && meterCtx.state === 'suspended') {
          void meterCtx.resume().catch(() => {});
        }
      };
      this.meterContext = meterCtx;
      if (this.meterContext.state === 'suspended') {
        void this.meterContext.resume().catch(() => {});
      }
      const source = this.meterContext.createMediaStreamSource(stream);
      this.relaySource = source;
      this.analyser = this.meterContext.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);

      // Zero-config NAT fallback: downsample PCM to 16kHz and relay ONLY when a peer's WebRTC ICE cannot complete
      const targetRate = 16000;
      const inputRate = this.meterContext.sampleRate || 48000;
      const stride = inputRate / targetRate;
      const frameTargetSamples = 1600; // 100ms per WS frame (~3.2KB binary)
      const processor = this.meterContext.createScriptProcessor(2048, 1, 1);
      const silentGain = this.meterContext.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(this.meterContext.destination);
      this.relayProcessor = processor;
      this.relaySinkGain = silentGain;

      processor.onaudioprocess = (ev) => {
        if (
          this.intentionallyDisconnected ||
          !this.isOnMic ||
          this.isMuted ||
          !this.ws ||
          this.ws.readyState !== WebSocket.OPEN ||
          !this.isAnyPeerNeedingRelay()
        ) {
          this.relaySampleQueue = [];
          return;
        }

        const input = ev.inputBuffer.getChannelData(0);
        let energy = 0;
        for (let pos = 0; pos < input.length; pos += stride) {
          const sample = input[Math.floor(pos)] || 0;
          energy += sample * sample;
          this.relaySampleQueue.push(sample);
        }
        const rms = Math.sqrt(energy / Math.max(1, input.length / stride));
        if (this.relaySampleQueue.length >= frameTargetSamples) {
          const chunk = this.relaySampleQueue.splice(0, frameTargetSamples);
          if (rms < 0.0025) {
            return;
          }
          const pcm = new Int16Array(chunk.length);
          for (let i = 0; i < chunk.length; i += 1) {
            const s = Math.max(-1, Math.min(1, chunk[i]));
            pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
          }
          this.relaySeq += 1;
          this.ws.send(
            JSON.stringify({
              type: 'relay-audio',
              sampleRate: targetRate,
              seq: this.relaySeq,
              pcm16: int16ToBase64(pcm),
            })
          );
        }
      };

      const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
      let lastReported = 0;

      this.meterTimer = window.setInterval(() => {
        if (!this.analyser || this.isMuted) {
          if (lastReported !== 0) {
            lastReported = 0;
            this.speakingLevels = { ...this.speakingLevels, [this.myUid]: 0 };
            this.callbacks.onSpeakingLevelsChange(this.speakingLevels);
            this.sendSignal({ type: 'speaking', level: 0 });
          }
          return;
        }
        this.analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        const normalized = avg > 10 ? Math.min(1, Number((avg / 78).toFixed(2))) : 0;
        if (Math.abs(normalized - lastReported) >= 0.06 || (normalized === 0 && lastReported > 0)) {
          lastReported = normalized;
          this.speakingLevels = { ...this.speakingLevels, [this.myUid]: normalized };
          this.callbacks.onSpeakingLevelsChange(this.speakingLevels);
          this.sendSignal({ type: 'speaking', level: normalized });
        }
      }, 160);
    } catch {
      // Web Audio API unavailable
    }
  }

  private async restartPeerIce(remoteUid: string, meta: PeerMeta): Promise<void> {
    if (this.intentionallyDisconnected || meta.pc.connectionState === 'closed') return;
    try {
      meta.makingOffer = true;
      const offer = await meta.pc.createOffer({
        offerToReceiveAudio: true,
        iceRestart: true,
      });
      if (meta.pc.signalingState !== 'stable') return;
      await meta.pc.setLocalDescription(offer);
      this.sendSignal({
        type: 'webrtc-offer',
        targetUid: remoteUid,
        payload: meta.pc.localDescription ?? offer,
      });
    } catch {
      // ignore transient ICE restart failure
    } finally {
      meta.makingOffer = false;
    }
  }

  private async createPeerConnection(
    remoteUid: string,
    initiator: boolean
  ): Promise<PeerMeta> {
    const existing = this.peers.get(remoteUid);
    if (existing) return existing;

    const pc = new RTCPeerConnection(this.rtcConfig);
    const meta: PeerMeta = {
      pc,
      makingOffer: false,
      needsRenegotiate: false,
      pendingIce: [],
      iceDisconnectTimer: null,
      iceFallbackTimer: window.setTimeout(() => {
        meta.iceFallbackTimer = null;
        if (
          pc.iceConnectionState !== 'connected' &&
          pc.iceConnectionState !== 'completed' &&
          !meta.receivingWebRtcAudio
        ) {
          meta.needsRelayFallback = true;
        }
      }, 2200),
      needsRelayFallback: false,
      receivingWebRtcAudio: false,
      lastInboundBytes: 0,
      lastInboundProgressMs: Date.now(),
      lastIceRestartMs: 0,
      nextRelayPlayTime: 0,
    };
    this.peers.set(remoteUid, meta);

    if (isStreamLive(this.localStream)) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    } else if (typeof pc.addTransceiver === 'function') {
      pc.addTransceiver('audio', { direction: 'sendrecv' });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendSignal({
          type: 'webrtc-ice',
          targetUid: remoteUid,
          payload: event.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      const remoteStream = event.streams[0] ?? new MediaStream([event.track]);
      meta.remoteStream = remoteStream;
      this.attachRemoteAudioElement(remoteUid, remoteStream);
      event.track.onunmute = () => {
        this.attachRemoteAudioElement(remoteUid, remoteStream);
      };
    };

    pc.onsignalingstatechange = () => {
      if (pc.signalingState === 'stable' && meta.needsRenegotiate) {
        meta.needsRenegotiate = false;
        void this.negotiateOffer(remoteUid, meta);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (meta.iceDisconnectTimer) {
        window.clearTimeout(meta.iceDisconnectTimer);
        meta.iceDisconnectTimer = null;
      }
      if (pc.iceConnectionState === 'failed') {
        meta.needsRelayFallback = true;
        meta.receivingWebRtcAudio = false;
        void this.restartPeerIce(remoteUid, meta);
      } else if (pc.iceConnectionState === 'disconnected') {
        meta.needsRelayFallback = true;
        meta.receivingWebRtcAudio = false;
        meta.iceDisconnectTimer = window.setTimeout(() => {
          meta.iceDisconnectTimer = null;
          if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
            void this.restartPeerIce(remoteUid, meta);
          }
        }, 2500);
      } else if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        if (meta.iceFallbackTimer) {
          window.clearTimeout(meta.iceFallbackTimer);
          meta.iceFallbackTimer = null;
        }
        if (meta.remoteStream) {
          this.attachRemoteAudioElement(remoteUid, meta.remoteStream);
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        meta.needsRelayFallback = true;
        void this.restartPeerIce(remoteUid, meta);
      } else if (pc.connectionState === 'closed') {
        this.closePeer(remoteUid);
      }
    };

    if (initiator) {
      await this.negotiateOffer(remoteUid, meta);
    }

    return meta;
  }

  private attachRemoteAudioElement(remoteUid: string, stream: MediaStream): void {
    const container = this.ensureAudioContainer();
    let audioEl = this.remoteAudioElements.get(remoteUid);
    if (!audioEl) {
      audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.setAttribute('playsinline', 'true');
      audioEl.setAttribute('webkit-playsinline', 'true');
      audioEl.controls = false;
      container.appendChild(audioEl);
      this.remoteAudioElements.set(remoteUid, audioEl);
    }
    audioEl.muted = this.speakerMuted;
    audioEl.volume = this.speakerMuted ? 0 : 1;
    if (audioEl.srcObject !== stream) {
      audioEl.srcObject = stream;
    }
    void audioEl
      .play()
      .then(() => {
        this.setAudioBlocked(false);
      })
      .catch(() => {
        this.setAudioBlocked(true);
      });
  }

  private async negotiateOffer(remoteUid: string, meta: PeerMeta): Promise<void> {
    if (meta.makingOffer) {
      meta.needsRenegotiate = true;
      return;
    }
    if (meta.pc.signalingState !== 'stable') {
      meta.needsRenegotiate = true;
      return;
    }
    try {
      meta.makingOffer = true;
      const offer = await meta.pc.createOffer({ offerToReceiveAudio: true });
      if (meta.pc.signalingState !== 'stable') {
        meta.needsRenegotiate = true;
        return;
      }
      await meta.pc.setLocalDescription(offer);
      this.sendSignal({
        type: 'webrtc-offer',
        targetUid: remoteUid,
        payload: meta.pc.localDescription ?? offer,
      });
    } catch {
      // ignore transient negotiation error
    } finally {
      meta.makingOffer = false;
    }
  }

  private async attachLocalStreamToPeers(): Promise<void> {
    if (!isStreamLive(this.localStream)) return;
    const audioTrack = this.localStream.getAudioTracks()[0];
    if (!audioTrack) return;

    for (const [remoteUid, meta] of this.peers.entries()) {
      const pc = meta.pc;
      const audioTransceiver = pc
        .getTransceivers()
        .find((t) => t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio');

      if (audioTransceiver) {
        try {
          if (audioTransceiver.direction === 'recvonly' || audioTransceiver.direction === 'inactive') {
            audioTransceiver.direction = 'sendrecv';
          }
          await audioTransceiver.sender.replaceTrack(audioTrack);
          await this.negotiateOffer(remoteUid, meta);
        } catch {
          // fallback below
        }
      } else {
        const existingSender = pc.getSenders().find((s) => s.track?.kind === 'audio');
        if (existingSender) {
          await existingSender.replaceTrack(audioTrack).catch(() => {});
        } else {
          pc.addTrack(audioTrack, this.localStream);
          await this.negotiateOffer(remoteUid, meta);
        }
      }
    }
  }

  private closePeer(remoteUid: string): void {
    const meta = this.peers.get(remoteUid);
    if (meta) {
      if (meta.iceDisconnectTimer) {
        window.clearTimeout(meta.iceDisconnectTimer);
        meta.iceDisconnectTimer = null;
      }
      if (meta.iceFallbackTimer) {
        window.clearTimeout(meta.iceFallbackTimer);
        meta.iceFallbackTimer = null;
      }
      try {
        meta.pc.close();
      } catch {
        // ignore
      }
      this.peers.delete(remoteUid);
    }
    const audioEl = this.remoteAudioElements.get(remoteUid);
    if (audioEl) {
      audioEl.pause();
      audioEl.srcObject = null;
      if (audioEl.parentNode) {
        audioEl.parentNode.removeChild(audioEl);
      }
      this.remoteAudioElements.delete(remoteUid);
    }
    if (remoteUid in this.speakingLevels) {
      const next = { ...this.speakingLevels };
      delete next[remoteUid];
      this.speakingLevels = next;
      this.callbacks.onSpeakingLevelsChange(this.speakingLevels);
    }
  }
}
