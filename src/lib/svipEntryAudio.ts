// Pure Web Audio API 3-second synthesizer for VIP+ & SVIP 1-9 Animal / Guardian Room Entries.
// Zero external audio dependencies — plays reliably across mobile & desktop browsers once unlocked.

import type { EntryArtType } from '../types/yari';

export const SVIP_ENTRY_SOUND_DURATION_MS = 3000;

export type EntrySoundSpecies =
  | 'steed'
  | 'wolf'
  | 'leopard'
  | 'bear'
  | 'lion'
  | 'dragon'
  | 'gorilla'
  | 'elephant'
  | 'fire_dragon'
  | 'sovereign_knight'
  | 'royal_arrival';

let sharedEntryCtx: AudioContext | null = null;
let activeCleanupTimer: number | null = null;
let activeStopFn: (() => void) | null = null;

function getEntryAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedEntryCtx || sharedEntryCtx.state === 'closed') {
    sharedEntryCtx = new Ctor();
  }
  if (sharedEntryCtx.state === 'suspended') {
    sharedEntryCtx.resume().catch(() => {
      // Autoplay will resume on next user gesture
    });
  }
  return sharedEntryCtx;
}

/**
 * Unlock Web Audio on first user interaction so incoming SVIP 1-9 room entries play sound smoothly.
 */
export function unlockSvipEntryAudio(): void {
  getEntryAudioContext();
}

/**
 * Stops any currently playing 3-second entry audio cleanly so overlapping entries never clash.
 */
export function stopSvipEntrySound(): void {
  if (activeCleanupTimer !== null) {
    window.clearTimeout(activeCleanupTimer);
    activeCleanupTimer = null;
  }
  if (activeStopFn) {
    try {
      activeStopFn();
    } catch {
      // Ignore cleanup errors
    }
    activeStopFn = null;
  }
}

export function resolveEntrySoundSpecies(
  vipTier = 0,
  artType?: EntryArtType | string
): EntrySoundSpecies | null {
  switch (artType) {
    case 'vip_plus_steed':
      return 'steed';
    case 'wolf':
      return 'wolf';
    case 'svip_leopard':
      return 'leopard';
    case 'svip_bear':
      return 'bear';
    case 'svip_lion':
      return 'lion';
    case 'dragon':
      return 'dragon';
    case 'svip_gorilla':
      return 'gorilla';
    case 'svip_elephant':
      return 'elephant';
    case 'svip_fire_dragon':
      return 'fire_dragon';
    case 'svip_sovereign_knight':
      return 'sovereign_knight';
    default:
      break;
  }

  const tier = Math.floor(Number(vipTier) || 0);
  if (tier >= 1 && tier <= 9) {
    const byTier: EntrySoundSpecies[] = [
      'wolf',
      'leopard',
      'bear',
      'lion',
      'dragon',
      'gorilla',
      'elephant',
      'fire_dragon',
      'sovereign_knight',
    ];
    return byTier[tier - 1];
  }
  if (artType === 'pegasus') return 'steed';
  if (artType === 'elephant_jet') return 'elephant';
  if (artType) return 'royal_arrival';
  return null;
}

function makeNoiseBuffer(ctx: AudioContext, durationSec: number, pinkWeight = 0.08): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    if (pinkWeight > 0) {
      lastOut = (lastOut + pinkWeight * white) / (1 + pinkWeight);
      data[i] = Math.max(-1, Math.min(1, lastOut * 2.6));
    } else {
      data[i] = white;
    }
  }
  return buf;
}

function makeWarmSaturationCurve(amount = 18): Float32Array<ArrayBuffer> {
  const n = 512;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  for (let i = 0; i < n; i += 1) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function playHoofStep(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  pitchHz: number,
  vol = 0.24
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(pitchHz, startTime);
  osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.42, startTime + 0.075);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(vol, startTime + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.085);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + 0.095);
}

/**
 * Plays an unmistakable 3.0-second synthesized animal / guardian sound for SVIP 1-9 (or VIP+).
 */
export function playSvipEntrySound(params: {
  vipTier?: number;
  artType?: EntryArtType | string;
}): void {
  const species = resolveEntrySoundSpecies(params.vipTier, params.artType);
  if (!species) return;

  try {
    const ctx = getEntryAudioContext();
    if (!ctx) return;

    stopSvipEntrySound();

    const now = ctx.currentTime;
    const durationSec = SVIP_ENTRY_SOUND_DURATION_MS / 1000;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.42, now + 0.06);
    masterGain.gain.setValueAtTime(0.42, now + durationSec - 0.35);
    masterGain.gain.exponentialRampToValueAtTime(0.0005, now + durationSec);
    masterGain.connect(ctx.destination);

    const nodesToClean: AudioNode[] = [masterGain];
    const sourcesToStop: Array<{ stop: (when?: number) => void }> = [];

    const trackOsc = (osc: OscillatorNode) => {
      nodesToClean.push(osc);
      sourcesToStop.push(osc);
      return osc;
    };
    const trackBuf = (src: AudioBufferSourceNode) => {
      nodesToClean.push(src);
      sourcesToStop.push(src);
      return src;
    };

    switch (species) {
      // SVIP 1: Bronze Wolf — eerie atmospheric howl + second pack call (3.0s)
      case 'wolf': {
        const wind = trackBuf(ctx.createBufferSource());
        wind.buffer = makeNoiseBuffer(ctx, durationSec, 0.14);
        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.setValueAtTime(340, now);
        windFilter.Q.setValueAtTime(2.5, now);
        const windGain = ctx.createGain();
        windGain.gain.setValueAtTime(0.001, now);
        windGain.gain.linearRampToValueAtTime(0.08, now + 0.35);
        windGain.gain.exponentialRampToValueAtTime(0.001, now + 2.95);
        wind.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(masterGain);
        wind.start(now);
        wind.stop(now + 2.98);

        // Main Wolf Howl
        const howl1 = trackOsc(ctx.createOscillator());
        const howl1Sub = trackOsc(ctx.createOscillator());
        const vib = trackOsc(ctx.createOscillator());
        const vibGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const gain1 = ctx.createGain();

        howl1.type = 'triangle';
        howl1.frequency.setValueAtTime(205, now + 0.1);
        howl1.frequency.exponentialRampToValueAtTime(445, now + 0.55);
        howl1.frequency.setValueAtTime(435, now + 1.05);
        howl1.frequency.exponentialRampToValueAtTime(245, now + 1.9);

        howl1Sub.type = 'sine';
        howl1Sub.frequency.setValueAtTime(410, now + 0.1);
        howl1Sub.frequency.exponentialRampToValueAtTime(890, now + 0.55);
        howl1Sub.frequency.exponentialRampToValueAtTime(490, now + 1.9);

        vib.frequency.setValueAtTime(5.6, now);
        vibGain.gain.setValueAtTime(9, now);
        vib.connect(vibGain);
        vibGain.connect(howl1.frequency);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(560, now + 0.1);
        filter.Q.setValueAtTime(2.0, now + 0.1);

        gain1.gain.setValueAtTime(0.001, now + 0.1);
        gain1.gain.linearRampToValueAtTime(0.45, now + 0.42);
        gain1.gain.setValueAtTime(0.4, now + 1.25);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 1.95);

        howl1.connect(filter);
        howl1Sub.connect(filter);
        filter.connect(gain1);
        gain1.connect(masterGain);

        vib.start(now + 0.1);
        howl1.start(now + 0.1);
        howl1Sub.start(now + 0.1);
        vib.stop(now + 1.98);
        howl1.stop(now + 1.98);
        howl1Sub.stop(now + 1.98);

        // Answering Wolf Howl
        const howl2 = trackOsc(ctx.createOscillator());
        const gain2 = ctx.createGain();
        howl2.type = 'triangle';
        howl2.frequency.setValueAtTime(275, now + 1.55);
        howl2.frequency.exponentialRampToValueAtTime(515, now + 2.05);
        howl2.frequency.exponentialRampToValueAtTime(300, now + 2.95);

        gain2.gain.setValueAtTime(0.001, now + 1.55);
        gain2.gain.linearRampToValueAtTime(0.32, now + 1.95);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 2.96);

        howl2.connect(filter);
        gain2.connect(masterGain);
        howl2.connect(gain2);
        howl2.start(now + 1.55);
        howl2.stop(now + 2.98);
        break;
      }

      // SVIP 2: Amethyst Leopard — fierce guttural big-cat snarl & raspy leopard growls (3.0s)
      case 'leopard': {
        const shaper = ctx.createWaveShaper();
        shaper.curve = makeWarmSaturationCurve(22);

        const bursts = [
          { start: 0.08, end: 1.25, fStart: 108, fEnd: 66, vol: 0.44 },
          { start: 1.32, end: 2.05, fStart: 132, fEnd: 78, vol: 0.4 },
          { start: 2.15, end: 2.95, fStart: 94, fEnd: 56, vol: 0.32 },
        ];

        for (const b of bursts) {
          const osc = trackOsc(ctx.createOscillator());
          const raspLfo = trackOsc(ctx.createOscillator());
          const raspGain = ctx.createGain();
          const filter = ctx.createBiquadFilter();
          const env = ctx.createGain();

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(b.fStart, now + b.start);
          osc.frequency.exponentialRampToValueAtTime(b.fEnd, now + b.end);

          raspLfo.frequency.setValueAtTime(29, now + b.start);
          raspGain.gain.setValueAtTime(16, now + b.start);
          raspLfo.connect(raspGain);
          raspGain.connect(osc.frequency);

          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(420, now + b.start);
          filter.frequency.linearRampToValueAtTime(780, now + b.start + 0.16);
          filter.frequency.exponentialRampToValueAtTime(260, now + b.end);
          filter.Q.setValueAtTime(1.8, now + b.start);

          env.gain.setValueAtTime(0.001, now + b.start);
          env.gain.linearRampToValueAtTime(b.vol, now + b.start + 0.08);
          env.gain.exponentialRampToValueAtTime(0.001, now + b.end);

          osc.connect(shaper);
          shaper.connect(filter);
          filter.connect(env);
          env.connect(masterGain);

          osc.start(now + b.start);
          raspLfo.start(now + b.start);
          osc.stop(now + b.end + 0.02);
          raspLfo.stop(now + b.end + 0.02);
        }

        // Sharp big-cat breath snarl hiss
        const snarlNoise = trackBuf(ctx.createBufferSource());
        snarlNoise.buffer = makeNoiseBuffer(ctx, durationSec, 0.02);
        const hFilter = ctx.createBiquadFilter();
        hFilter.type = 'bandpass';
        hFilter.frequency.setValueAtTime(1450, now);
        hFilter.Q.setValueAtTime(1.4, now);
        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(0.001, now + 0.1);
        hGain.gain.linearRampToValueAtTime(0.18, now + 0.22);
        hGain.gain.exponentialRampToValueAtTime(0.01, now + 1.15);
        hGain.gain.linearRampToValueAtTime(0.2, now + 1.48);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 2.85);
        snarlNoise.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(masterGain);
        snarlNoise.start(now);
        snarlNoise.stop(now + 2.9);
        break;
      }

      // SVIP 3: Glacier Polar Bear — seismic polar bear roar + arctic ice shatter (3.0s)
      case 'bear': {
        // Icy crystal sparkle crack
        [1567.98, 2093.0, 2637.02].forEach((freq, idx) => {
          const chime = trackOsc(ctx.createOscillator());
          const cGain = ctx.createGain();
          chime.type = 'sine';
          chime.frequency.setValueAtTime(freq, now + idx * 0.05);
          cGain.gain.setValueAtTime(0.001, now + idx * 0.05);
          cGain.gain.linearRampToValueAtTime(0.11, now + idx * 0.05 + 0.015);
          cGain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.05 + 0.55);
          chime.connect(cGain);
          cGain.connect(masterGain);
          chime.start(now + idx * 0.05);
          chime.stop(now + idx * 0.05 + 0.58);
        });

        // Deep heavy Bear Roar
        const bearOsc1 = trackOsc(ctx.createOscillator());
        const bearOsc2 = trackOsc(ctx.createOscillator());
        const growlLfo = trackOsc(ctx.createOscillator());
        const growlAmt = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        const bGain = ctx.createGain();

        bearOsc1.type = 'sawtooth';
        bearOsc1.frequency.setValueAtTime(64, now + 0.08);
        bearOsc1.frequency.linearRampToValueAtTime(84, now + 0.45);
        bearOsc1.frequency.exponentialRampToValueAtTime(46, now + 2.15);

        bearOsc2.type = 'sawtooth';
        bearOsc2.frequency.setValueAtTime(128, now + 0.08);
        bearOsc2.frequency.exponentialRampToValueAtTime(76, now + 2.15);

        growlLfo.frequency.setValueAtTime(21, now + 0.08);
        growlAmt.gain.setValueAtTime(9, now + 0.08);
        growlLfo.connect(growlAmt);
        growlAmt.connect(bearOsc1.frequency);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(260, now + 0.08);
        lp.frequency.linearRampToValueAtTime(580, now + 0.45);
        lp.frequency.exponentialRampToValueAtTime(170, now + 2.2);
        lp.Q.setValueAtTime(2.6, now + 0.08);

        bGain.gain.setValueAtTime(0.001, now + 0.08);
        bGain.gain.linearRampToValueAtTime(0.55, now + 0.3);
        bGain.gain.setValueAtTime(0.45, now + 1.3);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 2.92);

        bearOsc1.connect(lp);
        bearOsc2.connect(lp);
        lp.connect(bGain);
        bGain.connect(masterGain);

        bearOsc1.start(now + 0.08);
        bearOsc2.start(now + 0.08);
        growlLfo.start(now + 0.08);
        bearOsc1.stop(now + 2.95);
        bearOsc2.stop(now + 2.95);
        growlLfo.stop(now + 2.95);

        // Bear Roar Breath
        const breath = trackBuf(ctx.createBufferSource());
        breath.buffer = makeNoiseBuffer(ctx, durationSec, 0.16);
        const brFilter = ctx.createBiquadFilter();
        brFilter.type = 'bandpass';
        brFilter.frequency.setValueAtTime(480, now + 0.1);
        brFilter.frequency.exponentialRampToValueAtTime(220, now + 2.8);
        const brGain = ctx.createGain();
        brGain.gain.setValueAtTime(0.001, now + 0.1);
        brGain.gain.linearRampToValueAtTime(0.28, now + 0.35);
        brGain.gain.exponentialRampToValueAtTime(0.001, now + 2.9);
        breath.connect(brFilter);
        brFilter.connect(brGain);
        brGain.connect(masterGain);
        breath.start(now + 0.1);
        breath.stop(now + 2.95);
        break;
      }

      // SVIP 4: Solaris Golden Lion — iconic majestic Lion roar + trailing lion huffs (3.0s)
      case 'lion': {
        const shaper = ctx.createWaveShaper();
        shaper.curve = makeWarmSaturationCurve(20);

        const oscA = trackOsc(ctx.createOscillator());
        const oscB = trackOsc(ctx.createOscillator());
        const throatLfo = trackOsc(ctx.createOscillator());
        const throatDepth = ctx.createGain();
        const formant = ctx.createBiquadFilter();
        const roarGain = ctx.createGain();

        oscA.type = 'sawtooth';
        oscA.frequency.setValueAtTime(162, now + 0.06);
        oscA.frequency.linearRampToValueAtTime(192, now + 0.25);
        oscA.frequency.exponentialRampToValueAtTime(74, now + 1.85);

        oscB.type = 'sawtooth';
        oscB.frequency.setValueAtTime(81, now + 0.06);
        oscB.frequency.exponentialRampToValueAtTime(48, now + 1.85);

        throatLfo.frequency.setValueAtTime(24, now + 0.06);
        throatDepth.gain.setValueAtTime(12, now + 0.06);
        throatLfo.connect(throatDepth);
        throatDepth.connect(oscA.frequency);

        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(640, now + 0.06);
        formant.frequency.exponentialRampToValueAtTime(240, now + 1.85);
        formant.Q.setValueAtTime(1.9, now + 0.06);

        roarGain.gain.setValueAtTime(0.001, now + 0.06);
        roarGain.gain.linearRampToValueAtTime(0.56, now + 0.22);
        roarGain.gain.setValueAtTime(0.46, now + 1.0);
        roarGain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);

        oscA.connect(shaper);
        oscB.connect(shaper);
        shaper.connect(formant);
        formant.connect(roarGain);
        roarGain.connect(masterGain);

        oscA.start(now + 0.06);
        oscB.start(now + 0.06);
        throatLfo.start(now + 0.06);
        oscA.stop(now + 1.92);
        oscB.stop(now + 1.92);
        throatLfo.stop(now + 1.92);

        // Signature trailing Lion grunts ("uhh-uhh-uhh")
        [1.92, 2.3, 2.66].forEach((t, i) => {
          const gOsc = trackOsc(ctx.createOscillator());
          const gEnv = ctx.createGain();
          gOsc.type = 'sawtooth';
          gOsc.frequency.setValueAtTime(102 - i * 11, now + t);
          gOsc.frequency.exponentialRampToValueAtTime(52, now + t + 0.26);
          gEnv.gain.setValueAtTime(0.001, now + t);
          gEnv.gain.linearRampToValueAtTime(0.32 - i * 0.06, now + t + 0.05);
          gEnv.gain.exponentialRampToValueAtTime(0.001, now + t + 0.28);
          gOsc.connect(formant);
          gOsc.connect(gEnv);
          gEnv.connect(masterGain);
          gOsc.start(now + t);
          gOsc.stop(now + t + 0.3);
        });

        const lionAir = trackBuf(ctx.createBufferSource());
        lionAir.buffer = makeNoiseBuffer(ctx, 2.0, 0.11);
        const airFilter = ctx.createBiquadFilter();
        airFilter.type = 'bandpass';
        airFilter.frequency.setValueAtTime(620, now + 0.08);
        airFilter.frequency.exponentialRampToValueAtTime(240, now + 1.9);
        const airGain = ctx.createGain();
        airGain.gain.setValueAtTime(0.001, now + 0.08);
        airGain.gain.linearRampToValueAtTime(0.28, now + 0.25);
        airGain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
        lionAir.connect(airFilter);
        airFilter.connect(airGain);
        airGain.connect(masterGain);
        lionAir.start(now + 0.08);
        lionAir.stop(now + 1.95);
        break;
      }

      // SVIP 5: Imperial Monarch Dragon — heavy wing beats + thunderous dragon bellow (3.0s)
      case 'dragon': {
        // 3 heavy Dragon wing-beat air whooshes
        [0.05, 0.65, 1.3].forEach((t) => {
          const flap = trackBuf(ctx.createBufferSource());
          flap.buffer = makeNoiseBuffer(ctx, 0.55, 0.18);
          const fFilter = ctx.createBiquadFilter();
          fFilter.type = 'lowpass';
          fFilter.frequency.setValueAtTime(420, now + t);
          fFilter.frequency.exponentialRampToValueAtTime(110, now + t + 0.45);
          const fGain = ctx.createGain();
          fGain.gain.setValueAtTime(0.001, now + t);
          fGain.gain.linearRampToValueAtTime(0.35, now + t + 0.12);
          fGain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.5);
          flap.connect(fFilter);
          fFilter.connect(fGain);
          fGain.connect(masterGain);
          flap.start(now + t);
          flap.stop(now + t + 0.52);
        });

        // Deep Sovereign Dragon Bellow
        const sub = trackOsc(ctx.createOscillator());
        const roar = trackOsc(ctx.createOscillator());
        const lp = ctx.createBiquadFilter();
        const dGain = ctx.createGain();

        sub.type = 'sine';
        sub.frequency.setValueAtTime(62, now + 0.22);
        sub.frequency.exponentialRampToValueAtTime(38, now + 2.85);

        roar.type = 'sawtooth';
        roar.frequency.setValueAtTime(145, now + 0.22);
        roar.frequency.linearRampToValueAtTime(195, now + 0.6);
        roar.frequency.exponentialRampToValueAtTime(72, now + 2.85);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(380, now + 0.22);
        lp.frequency.linearRampToValueAtTime(920, now + 0.75);
        lp.frequency.exponentialRampToValueAtTime(220, now + 2.85);
        lp.Q.setValueAtTime(3.0, now + 0.22);

        dGain.gain.setValueAtTime(0.001, now + 0.22);
        dGain.gain.linearRampToValueAtTime(0.48, now + 0.55);
        dGain.gain.setValueAtTime(0.42, now + 1.75);
        dGain.gain.exponentialRampToValueAtTime(0.001, now + 2.95);

        sub.connect(dGain);
        roar.connect(lp);
        lp.connect(dGain);
        dGain.connect(masterGain);

        sub.start(now + 0.22);
        roar.start(now + 0.22);
        sub.stop(now + 2.98);
        roar.stop(now + 2.98);
        break;
      }

      // SVIP 6: Emerald Titan Gorilla — iconic rapid chest-beating thumps + Titan roar (3.0s)
      case 'gorilla': {
        // 5 Rapid Silverback Chest-Beat Drum Thumps (0.05s - 0.95s)
        [0.05, 0.24, 0.43, 0.62, 0.81].forEach((t, idx) => {
          const chest = trackOsc(ctx.createOscillator());
          const cGain = ctx.createGain();
          chest.type = 'sine';
          const baseF = idx % 2 === 0 ? 128 : 114;
          chest.frequency.setValueAtTime(baseF, now + t);
          chest.frequency.exponentialRampToValueAtTime(44, now + t + 0.14);

          cGain.gain.setValueAtTime(0.001, now + t);
          cGain.gain.linearRampToValueAtTime(0.46, now + t + 0.015);
          cGain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.16);

          chest.connect(cGain);
          cGain.connect(masterGain);
          chest.start(now + t);
          chest.stop(now + t + 0.17);
        });

        // Massive Titan Gorilla Roar (1.0s - 2.95s)
        const gOsc1 = trackOsc(ctx.createOscillator());
        const gOsc2 = trackOsc(ctx.createOscillator());
        const gLfo = trackOsc(ctx.createOscillator());
        const gLfoGain = ctx.createGain();
        const gFilter = ctx.createBiquadFilter();
        const gGain = ctx.createGain();

        gOsc1.type = 'sawtooth';
        gOsc1.frequency.setValueAtTime(135, now + 0.98);
        gOsc1.frequency.linearRampToValueAtTime(210, now + 1.35);
        gOsc1.frequency.exponentialRampToValueAtTime(86, now + 2.9);

        gOsc2.type = 'sawtooth';
        gOsc2.frequency.setValueAtTime(68, now + 0.98);
        gOsc2.frequency.exponentialRampToValueAtTime(48, now + 2.9);

        gLfo.frequency.setValueAtTime(26, now + 0.98);
        gLfoGain.gain.setValueAtTime(14, now + 0.98);
        gLfo.connect(gLfoGain);
        gLfoGain.connect(gOsc1.frequency);

        gFilter.type = 'bandpass';
        gFilter.frequency.setValueAtTime(520, now + 0.98);
        gFilter.frequency.linearRampToValueAtTime(840, now + 1.4);
        gFilter.frequency.exponentialRampToValueAtTime(280, now + 2.9);
        gFilter.Q.setValueAtTime(2.1, now + 0.98);

        gGain.gain.setValueAtTime(0.001, now + 0.98);
        gGain.gain.linearRampToValueAtTime(0.55, now + 1.18);
        gGain.gain.exponentialRampToValueAtTime(0.001, now + 2.95);

        gOsc1.connect(gFilter);
        gOsc2.connect(gFilter);
        gFilter.connect(gGain);
        gGain.connect(masterGain);

        gOsc1.start(now + 0.98);
        gOsc2.start(now + 0.98);
        gLfo.start(now + 0.98);
        gOsc1.stop(now + 2.98);
        gOsc2.stop(now + 2.98);
        gLfo.stop(now + 2.98);
        break;
      }

      // SVIP 7: Imperial Golden Elephant — twin seismic stomps + iconic Elephant Trumpet (3.0s)
      case 'elephant': {
        // Two heavy Elephant footsteps
        [0.05, 0.48].forEach((t) => {
          const stomp = trackOsc(ctx.createOscillator());
          const sGain = ctx.createGain();
          stomp.type = 'sine';
          stomp.frequency.setValueAtTime(86, now + t);
          stomp.frequency.exponentialRampToValueAtTime(28, now + t + 0.28);
          sGain.gain.setValueAtTime(0.001, now + t);
          sGain.gain.linearRampToValueAtTime(0.45, now + t + 0.02);
          sGain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.32);
          stomp.connect(sGain);
          sGain.connect(masterGain);
          stomp.start(now + t);
          stomp.stop(now + t + 0.34);
        });

        // Iconic Imperial Elephant Trumpet!
        const shaper = ctx.createWaveShaper();
        shaper.curve = makeWarmSaturationCurve(28);
        const tr1 = trackOsc(ctx.createOscillator());
        const tr2 = trackOsc(ctx.createOscillator());
        const vib = trackOsc(ctx.createOscillator());
        const vibG = ctx.createGain();
        const nasal = ctx.createBiquadFilter();
        const trGain = ctx.createGain();

        tr1.type = 'sawtooth';
        tr1.frequency.setValueAtTime(310, now + 0.38);
        tr1.frequency.exponentialRampToValueAtTime(790, now + 0.95);
        tr1.frequency.setValueAtTime(760, now + 1.55);
        tr1.frequency.exponentialRampToValueAtTime(465, now + 2.75);

        tr2.type = 'square';
        tr2.frequency.setValueAtTime(620, now + 0.38);
        tr2.frequency.exponentialRampToValueAtTime(1580, now + 0.95);
        tr2.frequency.exponentialRampToValueAtTime(930, now + 2.75);

        vib.frequency.setValueAtTime(14, now + 0.38);
        vibG.gain.setValueAtTime(22, now + 0.38);
        vib.connect(vibG);
        vibG.connect(tr1.frequency);

        nasal.type = 'bandpass';
        nasal.frequency.setValueAtTime(1050, now + 0.38);
        nasal.frequency.linearRampToValueAtTime(1450, now + 1.0);
        nasal.frequency.exponentialRampToValueAtTime(720, now + 2.75);
        nasal.Q.setValueAtTime(2.6, now + 0.38);

        trGain.gain.setValueAtTime(0.001, now + 0.38);
        trGain.gain.linearRampToValueAtTime(0.42, now + 0.58);
        trGain.gain.setValueAtTime(0.38, now + 1.65);
        trGain.gain.exponentialRampToValueAtTime(0.001, now + 2.9);

        tr1.connect(shaper);
        tr2.connect(shaper);
        shaper.connect(nasal);
        nasal.connect(trGain);
        trGain.connect(masterGain);

        tr1.start(now + 0.38);
        tr2.start(now + 0.38);
        vib.start(now + 0.38);
        tr1.stop(now + 2.94);
        tr2.stop(now + 2.94);
        vib.stop(now + 2.94);
        break;
      }

      // SVIP 8: Blazing Fire Dragon — soaring fire-breath inferno + blazing dragon shriek-roar (3.0s)
      case 'fire_dragon': {
        // Inferno Fire Breath
        const fire = trackBuf(ctx.createBufferSource());
        fire.buffer = makeNoiseBuffer(ctx, durationSec, 0.04);
        const fireFilter = ctx.createBiquadFilter();
        fireFilter.type = 'bandpass';
        fireFilter.frequency.setValueAtTime(320, now + 0.12);
        fireFilter.frequency.exponentialRampToValueAtTime(1900, now + 0.85);
        fireFilter.frequency.exponentialRampToValueAtTime(480, now + 2.85);
        fireFilter.Q.setValueAtTime(1.2, now + 0.12);

        const fireGain = ctx.createGain();
        fireGain.gain.setValueAtTime(0.001, now + 0.12);
        fireGain.gain.linearRampToValueAtTime(0.38, now + 0.45);
        fireGain.gain.setValueAtTime(0.32, now + 1.6);
        fireGain.gain.exponentialRampToValueAtTime(0.001, now + 2.95);

        fire.connect(fireFilter);
        fireFilter.connect(fireGain);
        fireGain.connect(masterGain);
        fire.start(now + 0.12);
        fire.stop(now + 2.98);

        // Piercing Fire Dragon Roar
        const fOsc1 = trackOsc(ctx.createOscillator());
        const fOsc2 = trackOsc(ctx.createOscillator());
        const shaper = ctx.createWaveShaper();
        shaper.curve = makeWarmSaturationCurve(24);
        const fGain = ctx.createGain();

        fOsc1.type = 'sawtooth';
        fOsc1.frequency.setValueAtTime(340, now + 0.08);
        fOsc1.frequency.exponentialRampToValueAtTime(480, now + 0.48);
        fOsc1.frequency.exponentialRampToValueAtTime(115, now + 2.55);

        fOsc2.type = 'sawtooth';
        fOsc2.frequency.setValueAtTime(170, now + 0.08);
        fOsc2.frequency.exponentialRampToValueAtTime(58, now + 2.55);

        fGain.gain.setValueAtTime(0.001, now + 0.08);
        fGain.gain.linearRampToValueAtTime(0.35, now + 0.25);
        fGain.gain.exponentialRampToValueAtTime(0.001, now + 2.85);

        fOsc1.connect(shaper);
        fOsc2.connect(shaper);
        shaper.connect(fGain);
        fGain.connect(masterGain);

        fOsc1.start(now + 0.08);
        fOsc2.start(now + 0.08);
        fOsc1.stop(now + 2.9);
        fOsc2.stop(now + 2.9);
        break;
      }

      // SVIP 9: Sovereign Crowned Knight — armored warhorse gallop + sword clash + royal fanfare (3.0s)
      case 'sovereign_knight': {
        // Warhorse galloping hooves
        [0.05, 0.21, 0.4, 0.56, 0.75].forEach((t, i) => {
          playHoofStep(ctx, masterGain, now + t, i % 2 === 0 ? 220 : 185, 0.28);
        });

        // Metallic Sword Clash Shimmer
        [1520, 2280, 3180].forEach((freq) => {
          const blade = trackOsc(ctx.createOscillator());
          const bGain = ctx.createGain();
          blade.type = 'triangle';
          blade.frequency.setValueAtTime(freq, now + 0.52);
          bGain.gain.setValueAtTime(0.001, now + 0.52);
          bGain.gain.linearRampToValueAtTime(0.14, now + 0.54);
          bGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.55);
          blade.connect(bGain);
          bGain.connect(masterGain);
          blade.start(now + 0.52);
          blade.stop(now + 1.6);
        });

        // Sovereign Golden Horn Fanfare (C5 - G5 - C6 triumphant horn)
        const hornNotes = [
          { freq: 261.63, start: 0.72, end: 1.35 },
          { freq: 392.0, start: 1.02, end: 1.75 },
          { freq: 523.25, start: 1.38, end: 2.92 },
        ];
        for (const n of hornNotes) {
          const horn = trackOsc(ctx.createOscillator());
          const hLp = ctx.createBiquadFilter();
          const hGain = ctx.createGain();
          horn.type = 'sawtooth';
          horn.frequency.setValueAtTime(n.freq, now + n.start);
          hLp.type = 'lowpass';
          hLp.frequency.setValueAtTime(1600, now + n.start);
          hGain.gain.setValueAtTime(0.001, now + n.start);
          hGain.gain.linearRampToValueAtTime(0.24, now + n.start + 0.06);
          hGain.gain.exponentialRampToValueAtTime(0.001, now + n.end);
          horn.connect(hLp);
          hLp.connect(hGain);
          hGain.connect(masterGain);
          horn.start(now + n.start);
          horn.stop(now + n.end + 0.03);
        }
        break;
      }

      // VIP+: Silver Steed — noble stallion gallop + silver whinny (3.0s)
      case 'steed': {
        [0.05, 0.22, 0.4, 0.58, 0.78].forEach((t, i) => {
          playHoofStep(ctx, masterGain, now + t, i % 2 === 0 ? 250 : 210, 0.24);
        });
        const whinny = trackOsc(ctx.createOscillator());
        const trem = trackOsc(ctx.createOscillator());
        const tremGain = ctx.createGain();
        const wGain = ctx.createGain();
        whinny.type = 'triangle';
        whinny.frequency.setValueAtTime(640, now + 0.55);
        whinny.frequency.exponentialRampToValueAtTime(340, now + 2.45);
        trem.frequency.setValueAtTime(17, now + 0.55);
        tremGain.gain.setValueAtTime(32, now + 0.55);
        trem.connect(tremGain);
        tremGain.connect(whinny.frequency);
        wGain.gain.setValueAtTime(0.001, now + 0.55);
        wGain.gain.linearRampToValueAtTime(0.28, now + 0.72);
        wGain.gain.exponentialRampToValueAtTime(0.001, now + 2.65);
        whinny.connect(wGain);
        wGain.connect(masterGain);
        whinny.start(now + 0.55);
        trem.start(now + 0.55);
        whinny.stop(now + 2.7);
        trem.stop(now + 2.7);
        break;
      }

      // Standard store vehicle / royal entrance shimmer (3.0s)
      case 'royal_arrival':
      default: {
        const notes = [392.0, 523.25, 659.25, 783.99];
        notes.forEach((f, idx) => {
          const osc = trackOsc(ctx.createOscillator());
          const g = ctx.createGain();
          const st = now + idx * 0.14;
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, st);
          g.gain.setValueAtTime(0.001, st);
          g.gain.linearRampToValueAtTime(0.2, st + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0005, now + 2.85);
          osc.connect(g);
          g.connect(masterGain);
          osc.start(st);
          osc.stop(now + 2.9);
        });
        break;
      }
    }

    const cleanup = () => {
      sourcesToStop.forEach((s) => {
        try {
          s.stop();
        } catch {
          // Already stopped
        }
      });
      nodesToClean.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // Already disconnected
        }
      });
    };

    activeStopFn = cleanup;
    activeCleanupTimer = window.setTimeout(() => {
      cleanup();
      if (activeStopFn === cleanup) activeStopFn = null;
      activeCleanupTimer = null;
    }, SVIP_ENTRY_SOUND_DURATION_MS + 120);
  } catch {
    // Ignore audio synthesis errors on locked browsers
  }
}
