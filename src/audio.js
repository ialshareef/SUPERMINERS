// Original sound effects, generated on the fly: no sound files.
let ctx = null;
let muted = false;

export const setMuted = (m) => { muted = m; };
/** Browsers only allow sound after a tap or key press. */
export function unlock() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

function tone(freq, to, length, { type = 'square', volume = .05, delay = 0 } = {}) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}
let noiseBuffer = null;
function noise(length, cutoff, volume) {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    noiseBuffer.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
  }
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = noiseBuffer;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, t);
  filter.frequency.exponentialRampToValueAtTime(60, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(.0001, t + length);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
  src.stop(t + length);
}
const tune = (notes, step) => notes.forEach((n, i) => tone(n, n, step * 1.6, { delay: i * step, type: 'triangle', volume: .12 }));

const SOUNDS = {
  dig: () => noise(.07, 1400, .1),
  gem: () => tune([880, 1320], .06),
  bonus: () => tune([523, 659, 784], .07),
  push: () => noise(.12, 500, .16),
  land: () => noise(.13, 320, .28),
  ignite: () => tone(180, 700, .25, { type: 'sawtooth' }),
  boom: () => noise(.6, 1200, .4),
  open: () => tune([523, 784, 1047], .1),
  die: () => tone(420, 70, .6),
  win: () => tune([523, 659, 784, 1047, 784, 1047], .11),
};

export function play(events) {
  if (muted || ctx?.state !== 'running') return;
  for (const type of new Set(events.map((e) => e.type))) SOUNDS[type]?.();
}
