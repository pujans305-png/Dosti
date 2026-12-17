// Pure Web Audio API synthesizer for DOSTI 5-Level Rocket Launch, Countdown & Reward Fanfare.
// Zero external audio files — instant playback, tiny bundle footprint, mobile-safe unlock.

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay lock until user interacts
    });
  }
  return sharedAudioCtx;
}

/**
 * Unlock/warm Web Audio context from a user gesture (e.g. tapping Go on Rocket banner).
 */
export function unlockRocketAudio(): void {
  getAudioContext();
}

/**
 * Crisp metallic sci-fi countdown ping for 9 -> 8 -> ... -> 1.
 * Final 3 seconds pitch up with harmonic sparkle to build tension.
 */
export function playRocketCountdownTick(secondsLeft: number, level = 1): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const isUrgent = secondsLeft <= 3;
    const baseFreq = isUrgent
      ? 720 + (4 - secondsLeft) * 140 + level * 20
      : 520 + (10 - Math.min(9, secondsLeft)) * 22 + level * 15;

    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = isUrgent ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.09);

    harm.type = 'sine';
    harm.frequency.setValueAtTime(baseFreq * 2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isUrgent ? 0.19 : 0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + (isUrgent ? 0.24 : 0.16));

    osc.connect(gain);
    harm.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 0.26);
    harm.stop(now + 0.26);
  } catch {
    // Ignore audio synthesis errors
  }
}

/**
 * Starts continuous rocket thruster ignition & plasma afterburner roar.
 * Returns a cleanup stop() function that gently fades out the thruster.
 */
export function startRocketEngineRoar(level = 1): () => void {
  let stopped = false;
  let noiseNode: AudioBufferSourceNode | null = null;
  let subOsc: OscillatorNode | null = null;
  let masterGain: GainNode | null = null;

  try {
    const ctx = getAudioContext();
    if (!ctx) return () => {};
    const now = ctx.currentTime;

    // 2-second looping filtered noise buffer for realistic jet flame roar
    const bufferSize = Math.floor(ctx.sampleRate * 2);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      // Brownish-pink noise weighting for deep rocket thruster rumble
      data[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    noiseNode = ctx.createBufferSource();
    noiseNode.buffer = noiseBuffer;
    noiseNode.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.1, now);
    filter.frequency.setValueAtTime(160 + level * 18, now);
    // Gradually open the plasma filter over 8 seconds as thrust intensifies
    filter.frequency.exponentialRampToValueAtTime(760 + level * 60, now + 8.5);

    // Sub-bass engine vibration hum
    subOsc = ctx.createOscillator();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(48 + level * 3, now);
    subOsc.frequency.linearRampToValueAtTime(84 + level * 5, now + 8.5);

    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(140, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.22, now);

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.14 + level * 0.014, now + 0.7);
    masterGain.gain.linearRampToValueAtTime(0.22 + level * 0.015, now + 8.5);

    noiseNode.connect(filter);
    filter.connect(masterGain);

    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(masterGain);

    masterGain.connect(ctx.destination);

    noiseNode.start(now);
    subOsc.start(now);
  } catch {
    return () => {};
  }

  return () => {
    if (stopped) return;
    stopped = true;
    try {
      const ctx = sharedAudioCtx;
      if (ctx && masterGain) {
        const t = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(t);
        masterGain.gain.setValueAtTime(Math.max(0.001, masterGain.gain.value), t);
        masterGain.gain.exponentialRampToValueAtTime(0.0005, t + 0.35);
      }
      window.setTimeout(() => {
        try {
          noiseNode?.stop();
          subOsc?.stop();
          noiseNode?.disconnect();
          subOsc?.disconnect();
          masterGain?.disconnect();
        } catch {
          // Already stopped
        }
      }, 400);
    } catch {
      // Ignore cleanup errors
    }
  };
}

/**
 * Dramatic liftoff blast-off sonic boom & ascending jet whoosh when countdown hits 0.
 */
export function playRocketLiftoffBoom(level = 1): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Deep ignition sub-drop boom
    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(150 + level * 10, now);
    boomOsc.frequency.exponentialRampToValueAtTime(34, now + 0.65);

    boomGain.gain.setValueAtTime(0.32, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    boomOsc.connect(boomGain);
    boomGain.connect(ctx.destination);
    boomOsc.start(now);
    boomOsc.stop(now + 0.78);

    // 2. Ascending jet-stream whoosh burst
    const len = Math.floor(ctx.sampleRate * 1.1);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.5, now);
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.55);
    filter.frequency.exponentialRampToValueAtTime(600, now + 1.05);

    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.01, now);
    whooshGain.gain.linearRampToValueAtTime(0.28, now + 0.12);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 1.08);

    noise.connect(filter);
    filter.connect(whooshGain);
    whooshGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 1.1);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Shimmering golden coin drop + triumphant reward fanfare when the auto-reward popup opens.
 */
export function playRocketRewardFanfare(isTop3 = false): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = isTop3
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98] // C5-E5-G5-C6-E6-G6 grand fanfare
      : [587.33, 739.99, 880.0, 1174.66]; // D5-F#5-A5-D6 golden coin chime

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(isTop3 ? 0.16 : 0.13, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + (idx === notes.length - 1 ? 0.55 : 0.28));

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch {
    // Ignore audio errors
  }
}
