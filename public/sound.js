// Small synthesized effects, no audio files.
let ctx, muted = false;
try { muted = localStorage.getItem("fossillion-muted") === "1"; } catch {}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("fossillion-muted", muted ? "1" : "0"); } catch {}
  return muted;
}
export function unlock() { // browsers need a tap before playing audio
  ctx ||= new AudioContext();
  ctx.resume();
}
function tone(freq, length, { type = "square", to = freq, at = 0, volume = .08 } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + at, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(.001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}
export const sfx = {
  lock: () => tone(220, .15, { to: 440 }),
  wrong: () => tone(160, .25, { type: "sawtooth", to: 70 }),
  hit: tool => tone(90 + tool * 45 + Math.random() * 40, .07, { type: "triangle", to: 50, volume: .15 }),
  upgrade: () => [520, 660, 880].forEach((f, i) => tone(f, .12, { at: i * .07 })),
  land: points => [392, 494, 587, 784, 988].slice(0, 1 + Math.floor(points / 24))
    .forEach((f, i) => tone(f, .3, { at: i * .09 })),
  jackpot: () => [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, .25, { at: .5 + i * .1 })),
};
