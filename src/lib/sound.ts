import { getSettings } from './settings';

/**
 * Sound effects through the Web Audio API.
 *
 * Recorded samples are fetched and decoded once at start-up, so playing one is
 * immediate and can be scheduled to the millisecond (an <audio> element can lag
 * by 100 ms or more, especially on iPhone). The files in public/sounds are
 * trimmed to start on the first audible sample and are WAV, which, unlike MP3
 * or AAC, adds no encoder delay of its own.
 */

type AudioCtor = typeof AudioContext;
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor: AudioCtor | undefined = window.AudioContext || (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor({ latencyHint: 'interactive' });
    } catch {
      return null;
    }
  }
  return ctx;
}

/* ---------- Recorded samples ---------- */

const SAMPLES = {
  /** A disc being dropped into the board. Its loudest click is TICK_HIT_MS into the file. */
  tick: 'sounds/tick.wav',
  /** "Let's go!", when a Connect Four game starts. */
  letsgo: 'sounds/letsgo.wav',
} as const;
type Sample = keyof typeof SAMPLES;

/** Where the tick's loudest click sits in tick.wav. */
export const TICK_HIT_MS = 142;

const buffers = new Map<Sample, AudioBuffer>();
let loading: Promise<void> | null = null;

function load(): Promise<void> {
  if (loading) return loading;
  const c = audio();
  if (!c) return Promise.resolve();
  const base = import.meta.env.BASE_URL || './';
  loading = Promise.all(
    (Object.keys(SAMPLES) as Sample[]).map(async (name) => {
      const res = await fetch(base + SAMPLES[name]);
      const data = await res.arrayBuffer();
      // Safari's older decodeAudioData only takes callbacks.
      const buf = await new Promise<AudioBuffer>((ok, fail) => {
        const p = c.decodeAudioData(data, ok, fail);
        if (p && typeof p.then === 'function') p.then(ok, fail);
      });
      buffers.set(name, buf);
    }),
  ).then(
    () => undefined,
    () => {
      loading = null; // try again on the next play
    },
  );
  return loading;
}

function play(name: Sample, delayMs = 0, gain = 1) {
  if (!getSettings().sounds) return;
  const c = audio();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  const requested = performance.now();
  const start = (buf: AudioBuffer) => {
    const late = performance.now() - requested;
    const wait = Math.max(0, delayMs - late) / 1000;
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(g).connect(c.destination);
    src.start(c.currentTime + wait);
  };
  const buf = buffers.get(name);
  if (buf) return start(buf);
  // Not decoded yet (only right after the page opens): play if it is still on time.
  void load().then(() => {
    const b = buffers.get(name);
    if (b && performance.now() - requested < delayMs + 400) start(b);
  });
}

/**
 * Prepare audio: decode the samples straight away, and resume the audio context on
 * the first tap or key press, because browsers (iOS above all) only allow sound
 * after the person has interacted with the page.
 */
export function initAudio() {
  if (typeof window === 'undefined') return;
  void load();
  const unlock = () => {
    const c = audio();
    if (!c) return;
    if (c.state === 'suspended') void c.resume();
    // Old iOS also needs a sound started inside the gesture.
    try {
      const silent = c.createBuffer(1, 1, 22050);
      const src = c.createBufferSource();
      src.buffer = silent;
      src.connect(c.destination);
      src.start(0);
    } catch {
      /* ignore */
    }
    if (c.state === 'running') {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('touchend', unlock, true);
    }
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  window.addEventListener('touchend', unlock, true);
}

/* ---------- Synthesised tones for the other games ---------- */

function tone(freq: number, ms: number, type: OscillatorType = 'sine', gain = 0.05, when = 0) {
  if (!getSettings().sounds) return;
  const c = audio();
  if (!c) return;
  try {
    if (c.state === 'suspended') void c.resume();
    const t = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + ms / 1000 + 0.02);
  } catch {
    /* audio not available */
  }
}

export const sfx = {
  /** Connect Four disc. `landInMs`: when the disc hits the bottom; the tick's main click is lined up with it. */
  tick: (landInMs = 0) => play('tick', Math.max(0, landInMs - TICK_HIT_MS)),
  letsgo: () => play('letsgo'),
  tap: () => tone(520, 70, 'sine', 0.03),
  move: () => tone(330, 90, 'triangle', 0.05),
  capture: () => (tone(260, 90, 'square', 0.03), tone(390, 120, 'triangle', 0.05, 0.06)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 260, 'sine', 0.05, i * 0.1)),
  reveal: () => (tone(220, 400, 'sine', 0.05), tone(330, 500, 'sine', 0.03, 0.15)),
};
