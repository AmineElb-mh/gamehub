import { getSettings } from './settings';

let ctx: AudioContext | null = null;

function tone(freq: number, ms: number, type: OscillatorType = 'sine', gain = 0.05, when = 0) {
  if (!getSettings().sounds || typeof window === 'undefined') return;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + ms / 1000 + 0.02);
  } catch {
    /* audio not available */
  }
}

export const sfx = {
  tap: () => tone(520, 70, 'sine', 0.03),
  drop: () => tone(180, 140, 'triangle', 0.08),
  move: () => tone(330, 90, 'triangle', 0.05),
  capture: () => (tone(260, 90, 'square', 0.03), tone(390, 120, 'triangle', 0.05, 0.06)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 260, 'sine', 0.05, i * 0.1)),
  reveal: () => (tone(220, 400, 'sine', 0.05), tone(330, 500, 'sine', 0.03, 0.15)),
};
