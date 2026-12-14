// WebAudio synth sound effects — no audio files.
let ctx = null, muted = false;
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  } catch (e) { /* audio is optional */ }
}
export const sfx = {
  move: () => tone(220, 0.08, 'sine', 0.05, 300),
  select: () => tone(660, 0.05, 'sine', 0.04),
  hit: () => tone(160, 0.15, 'square', 0.08, 70),
  miss: () => tone(900, 0.12, 'sine', 0.05, 1400),
  heal: () => { tone(520, 0.15, 'sine', 0.06); setTimeout(() => tone(780, 0.2, 'sine', 0.06), 90); },
  fire: () => tone(300, 0.25, 'sawtooth', 0.06, 90),
  bell: () => { tone(1180, 0.7, 'sine', 0.07); tone(1770, 0.5, 'sine', 0.03); },
  death: () => tone(320, 0.35, 'triangle', 0.08, 60),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 140)),
};
