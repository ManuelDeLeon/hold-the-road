// All sound is made here in code: short effects as raw samples, and music rendered once into two loops
// that stay in step. The second loop is the heavy layer that comes in with a boss.
const RATE = 32000;
const TAU = Math.PI * 2;

// ------------------------------------------------------------ effects
let seed = 1;
const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 1073741823.5) - 1; };
const decay = (t, k) => Math.exp(-t * k);
const lowpass = () => { let y = 0; return (x, k) => (y += (x - y) * k); };
// A sine whose pitch slides from a to b.
const slide = (a, b, k) => { let p = 0; return (t) => { p += (b + (a - b) * decay(t, k)) / RATE; return Math.sin(p * TAU); }; };
const bell = (t, parts, k) => parts.reduce((s, f, i) => s + Math.sin(t * f * TAU) * decay(t, k * (1 + i * 0.35)) / (1 + i * 0.5), 0);
const note = (n) => 440 * Math.pow(2, (n - 69) / 12);
// Struck notes that ring out: [note, start time] pairs. Each partial is a damped resonator, which costs far less than sines.
const chime = (notes, partials, k, gain) => (out) => {
  for (const [n, at] of notes) partials.forEach((amp, h) => {
    const w = (TAU * note(n) * (h + 1)) / RATE, r = Math.exp(-k / RATE), a = 2 * r * Math.cos(w), b = r * r;
    let y1 = 0, y2 = -Math.sin(w) * amp * gain / r;
    for (let i = (at * RATE) | 0; i < out.length; i++) { const y = a * y1 - b * y2; out[i] += y; y2 = y1; y1 = y; }
  });
};

const EFFECTS = {
  shot: [0.09, () => { const s = slide(420, 110, 45), f = lowpass(); return (t) => f(noise(), 0.55) * decay(t, 60) * 0.75 + s(t) * decay(t, 42) * 0.5; }],
  shotgun: [0.24, () => { const s = slide(240, 60, 24), f = lowpass(); return (t) => f(noise(), 0.4) * decay(t, 22) * 1.0 + s(t) * decay(t, 20) * 0.7; }],
  launch: [0.16, () => { const s = slide(330, 90, 20), f = lowpass(); return (t) => s(t) * decay(t, 22) * 0.8 + f(noise(), 0.2) * decay(t, 45) * 0.8; }],
  throw: [0.26, () => { const f = lowpass(), g = lowpass(); return (t) => { const n = noise(), a = Math.sin(Math.min(1, t / 0.22) * Math.PI); return (f(n, 0.35) - g(n, 0.09)) * a * (0.65 + 0.35 * Math.sin(t * 24 * TAU)) * 1.3; }; }],
  pop: [0.10, () => { const s = slide(620, 170, 38), f = lowpass(); return (t) => s(t) * decay(t, 34) * 0.7 + f(noise(), 0.3) * decay(t, 70) * 0.5; }],
  burst: [0.34, () => { const s = slide(130, 42, 16), f = lowpass(); return (t) => f(noise(), 0.10 + 0.25 * decay(t, 26)) * decay(t, 13) * 1.7 + s(t) * decay(t, 13) * 0.8; }],
  clank: [0.22, () => (t) => bell(t, [830, 1310, 2070, 2890], 24) * 0.42 + noise() * decay(t, 160) * 0.35],
  clang: [0.5, () => (t) => bell(t, [610, 1130, 1790, 2510, 3330], 9) * 0.40 + noise() * decay(t, 90) * 0.3],
  crash: [0.8, () => { const s = slide(120, 40, 12), f = lowpass(); return (t) => bell(t, [430, 770, 1190, 1870], 8) * 0.35 + f(noise(), 0.3) * decay(t, 7) * 0.8 + s(t) * decay(t, 9) * 0.8; }],
  gate: [0.32, () => (t) => (Math.sin(t * note(74) * TAU) + 0.4 * Math.sin(t * note(86) * TAU)) * decay(t, 13) * 0.42 + (t > 0.06 ? (Math.sin(t * note(81) * TAU) + 0.3 * Math.sin(t * note(93) * TAU)) * decay(t - 0.06, 11) * 0.42 : 0)],
  bigGate: [0.9, chime([[74, 0], [78, 0.055], [81, 0.11], [86, 0.165], [90, 0.22]], [1, 0.35], 5.5, 0.24)],
  trap: [0.42, () => { let p = 0; const f = lowpass(); return (t) => { p += (t < 0.14 ? 233 : 156) / RATE; return f(((p % 1) * 2 - 1) * 0.9, 0.22) * decay(t % 0.14 + (t < 0.14 ? 0 : t - 0.14), 7) * 0.9; }; }],
  flip: [0.09, () => { const s = slide(300, 190, 30); return (t) => s(t) * decay(t, 48) * 0.6 + noise() * decay(t, 130) * 0.35; }],
  glass: [0.6, () => { const g = lowpass(); return (t) => { const n = noise(); return (n - g(n, 0.35)) * decay(t, 13) * 0.7 + bell(t, [2350, 3170, 4210, 5230], 13) * 0.30; }; }],
  blip: [0.08, () => (t) => (Math.sin(t * 880 * TAU) + 0.35 * Math.sin(t * 1760 * TAU)) * decay(t, 44) * 0.45],
  rush: [0.6, () => { const s = slide(1250, 300, 5); return (t, u) => (s(t) * 0.35 + Math.sin(t * (440 + 900 * u) * TAU) * 0.3) * Math.sin(Math.min(1, u * 1.15) * Math.PI); }],
  hurt: [0.2, () => { const s = slide(210, 70, 20), f = lowpass(); return (t) => s(t) * decay(t, 18) * 0.8 + f(noise(), 0.16) * decay(t, 26) * 1.0; }],
  boom: [1.3, () => { const s = slide(105, 28, 7), f = lowpass(), g = lowpass(); return (t) => g(f(noise(), 0.05 + 0.5 * decay(t, 9)), 0.6) * decay(t, 3.6) * 2.0 + s(t) * decay(t, 4.2) * 1.0; }],
  warn: [0.34, () => (t) => { const f = t < 0.15 ? 740 : 587; return Math.sign(Math.sin(t * f * TAU)) * 0.16 * (t % 0.17 < 0.13 ? 1 : 0) + Math.sin(t * f * TAU) * 0.25 * (t % 0.17 < 0.13 ? 1 : 0); }],
  slam: [0.7, () => { const s = slide(95, 30, 9), f = lowpass(); return (t) => s(t) * decay(t, 6) * 1.1 + f(noise(), 0.35 * decay(t, 14) + 0.04) * decay(t, 8) * 1.5; }],
  roar: [1.15, () => { let p = 0; const f = lowpass(), g = lowpass(); return (t, u) => { p += (92 - 40 * u + 9 * Math.sin(t * 31)) / RATE; const saw = (p % 1) * 2 - 1, grit = 0.7 + 0.3 * Math.sin(t * 27 * TAU); return g(f(saw * 1.2 + noise() * 0.55, 0.16), 0.4) * grit * Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - u) * 2.3; }; }],
  freeze: [0.9, () => (t) => [2093, 2637, 3136, 4186].reduce((s, f, i) => { const u = t - i * 0.05; return u < 0 ? s : s + Math.sin(u * f * TAU) * decay(u, 7) * 0.16; }, 0) + noise() * decay(t, 9) * 0.10],
  jet: [2.3, () => { const f = lowpass(), g = lowpass(); return (t, u) => { const near = Math.exp(-(((u - 0.45) / 0.2) ** 2)); const n = noise(); return (f(n, 0.08 + 0.34 * near) - g(n, 0.03)) * near * 1.9; }; }],
  engine: [2.6, () => { let p = 0; const f = lowpass(), g = lowpass(); return (t, u) => { p += (38 + 6 * Math.sin(t * 7)) / RATE; const chug = 0.6 + 0.4 * Math.sin(t * 11 * TAU); return g(f((p % 1) * 2 - 1 + noise() * 0.5, 0.14), 0.4) * chug * Math.sin(Math.min(1, u * 1.02) * Math.PI) * 1.5; }; }],
  beam: [6, () => { let p = 0, q = 0; const f = lowpass(); return (t, u) => { p += (110 + 3 * Math.sin(t * 40)) / RATE; q += 331 / RATE; const saw = (p % 1) * 2 - 1, on = Math.min(1, t * 9) * Math.min(1, (6 - t) * 5); return (f(saw * 0.8 + noise() * 0.35, 0.22) + Math.sin(q * TAU) * 0.22) * on * (0.8 + 0.2 * Math.sin(t * 30 * TAU)) * 0.7; }; }],
  shield: [0.9, () => (t, u) => [220, 330, 440, 660].reduce((s, f, i) => s + Math.sin(t * f * (1 + 0.35 * Math.min(1, t * 3)) * TAU + i) * 0.17, 0) * Math.sin(Math.min(1, u * 1.05) * Math.PI) + noise() * decay(t, 14) * 0.12],
  shock: [1.0, () => { const s = slide(300, 40, 8), f = lowpass(); return (t) => s(t) * decay(t, 5) * 0.9 + f(noise(), 0.4 * decay(t, 5) + 0.02) * decay(t, 4) * 1.3; }],
  rocket: [0.42, () => { const f = lowpass(), g = lowpass(); return (t, u) => { const n = noise(); return (f(n, 0.12 + 0.3 * u) - g(n, 0.03)) * Math.min(1, t * 40) * (1 - u) * 1.7 + Math.sin(t * (190 - 90 * u) * TAU) * decay(t, 16) * 0.5; }; }],
  flame: [0.34, () => { const f = lowpass(), g = lowpass(); return (t, u) => { const n = noise(); return (f(n, 0.10) - g(n, 0.012)) * Math.sin(Math.min(1, u * 1.02) * Math.PI) * (0.8 + 0.2 * Math.sin(t * 43 * TAU)) * 2.4; }; }],
  zap: [0.2, () => { let p = 0, gate = 1; return (t) => { p += (118 + 60 * noise() * decay(t, 6)) / RATE; if (Math.random() < 0.004) gate = Math.random() < 0.5 ? 0.25 : 1; return (((p % 1) * 2 - 1) * 0.7 + noise() * 0.45) * gate * decay(t, 15) + Math.sin(t * 2600 * TAU) * decay(t, 40) * 0.2; }; }],
  howl: [1.7, () => { let p = 0; const f = lowpass(); return (t, u) => { const hz = 330 + 300 * Math.sin(Math.min(1, u * 1.7) * Math.PI / 2) - 170 * Math.max(0, u - 0.6) / 0.4 + 7 * Math.sin(t * 34); p += hz / RATE; return (Math.sin(p * TAU) + 0.35 * Math.sin(p * 2 * TAU) + 0.14 * Math.sin(p * 3 * TAU) + f(noise(), 0.1) * 0.5) * Math.sin(Math.min(1, u * 1.02) * Math.PI) * 0.5; }; }],
  ice: [0.75, () => { const g = lowpass(), s = slide(170, 60, 22); return (t) => { const n = noise(); return (n - g(n, 0.3)) * decay(t, 10) * (t < 0.05 ? 1 : 0.5 + 0.5 * Math.sin(t * 57 * TAU)) * 0.7 + bell(t, [1480, 2210, 3010, 4470], 12) * 0.26 + s(t) * decay(t, 13) * 0.8; }; }],
  snow: [0.45, () => { const f = lowpass(), s = slide(120, 50, 18); return (t) => f(noise(), 0.09 + 0.16 * decay(t, 20)) * decay(t, 9) * 2.2 + s(t) * decay(t, 14) * 0.7; }],
  steam: [1.1, () => { const g = lowpass(); return (t, u) => { const n = noise(); return (n - g(n, 0.22)) * Math.min(1, t * 26) * (1 - u) ** 1.5 * 0.65; }; }],
  cannon: [1.0, () => { const s = slide(160, 34, 11), f = lowpass(); return (t) => Math.tanh((f(noise(), 0.05 + 0.6 * decay(t, 18)) * decay(t, 6) * 2.4 + s(t) * decay(t, 5) * 1.3) * 1.5) * 0.9; }],
  wind: [2.4, () => { const f = lowpass(), g = lowpass(); return (t, u) => { const n = noise(), k = 0.05 + 0.05 * Math.sin(t * 5) + 0.05 * Math.sin(u * Math.PI); return (f(n, k) - g(n, 0.012)) * Math.sin(u * Math.PI) * 2.6; }; }],
  breath: [1.0, () => { const f = lowpass(), g = lowpass(), s = slide(90, 52, 4); return (t, u) => { const n = noise(); return ((f(n, 0.2 + 0.2 * Math.sin(u * Math.PI)) - g(n, 0.02)) * (0.8 + 0.2 * Math.sin(t * 29 * TAU)) * 1.7 + s(t) * 0.35) * Math.min(1, t * 14) * Math.min(1, (1 - u) * 3); }; }],
  sear: [0.8, () => { let p = 0, q = 0; const f = lowpass(); return (t, u) => { p += (150 - 40 * u) / RATE; q += (980 - 240 * u) / RATE; return (f(((p % 1) * 2 - 1) + noise() * 0.5, 0.3) * 0.8 + Math.sin(q * TAU) * 0.25) * Math.min(1, t * 30) * Math.min(1, (1 - u) * 5) * (0.75 + 0.25 * Math.sin(t * 38 * TAU)); }; }],
  whistle: [0.9, () => { const g = lowpass(); return (t, u) => { const n = noise(), a = Math.min(1, t * 18) * Math.min(1, (1 - u) * 4); return ([587, 740, 880].reduce((s, f, i) => s + Math.sin(t * f * (1 + 0.004 * Math.sin(t * 40 + i)) * TAU), 0) * 0.2 + (n - g(n, 0.3)) * 0.12) * a; }; }],
  gunfire: [0.10, () => { const s = slide(300, 90, 50), f = lowpass(); return (t) => f(noise(), 0.4) * decay(t, 48) * 0.95 + s(t) * decay(t, 36) * 0.6; }],
  thunder: [2.6, () => { const f = lowpass(), g = lowpass(); return (t, u) => g(f(noise(), 0.045), 0.10) * (decay(t, 1.7) + 0.6 * Math.exp(-(((t - 0.5) / 0.25) ** 2))) * 8.5 * (1 - u); }],
  tap: [0.06, () => (t) => Math.sin(t * 900 * TAU) * decay(t, 70) * 0.5 + noise() * decay(t, 200) * 0.25],
  buy: [0.45, chime([[79, 0], [84, 0.05], [91, 0.1]], [1], 10, 0.32)],
  win: [2.4, chime([[62, 0], [66, 0.14], [69, 0.28], [74, 0.42], [78, 0.42], [81, 0.42], [74, 0.98], [81, 0.98], [86, 0.98]], [1, 0.45, 0.22], 2.6, 0.13)],
  lose: [2.0, chime([[62, 0], [60, 0.26], [58, 0.52], [50, 0.86], [57, 0.86]], [1, 0.5, 0.3], 2.8, 0.17)],
};

// Raw samples for one effect. Kept apart from the browser so a test can inspect them.
export function samples(name) {
  const [dur, make] = EFFECTS[name], n = (dur * RATE) | 0, out = new Float32Array(n);
  if (make.length) make(out);
  else { const f = make(); for (let i = 0; i < n; i++) out[i] = f(i / RATE, i / n); }
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i]) * Math.min(1, (n - i) / 200);     // rounds off the peaks and the end
  return out;
}
export const effectNames = Object.keys(EFFECTS);

// ------------------------------------------------------------ music
// One track for each world, 16 bars long. A tune has one entry per eighth note; 0 holds the last note.
const BARS = 16;
const PIECES = {
  // Storm road: D minor, a driving march.
  storm: {
    bpm: 124,
    chords: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'A', 'Dm', 'F', 'Gm', 'Bb', 'Dm', 'Bb', 'C', 'A'],
    tones: { Dm: [50, 57, 62, 65], Bb: [46, 53, 58, 62], C: [48, 55, 60, 64], Gm: [43, 55, 58, 62], A: [45, 52, 57, 61], F: [41, 53, 57, 60] },
    tune: [
      74, 0, 0, 69, 0, 74, 76, 77, 76, 0, 74, 0, 69, 0, 0, 0,
      74, 0, 0, 70, 0, 74, 77, 79, 76, 0, 0, 0, 79, 0, 76, 0,
      74, 0, 0, 69, 0, 74, 76, 77, 81, 0, 79, 0, 77, 0, 76, 0,
      79, 0, 77, 0, 74, 0, 70, 0, 73, 0, 0, 0, 76, 0, 69, 0,
      81, 0, 0, 77, 0, 74, 77, 81, 81, 0, 79, 77, 0, 72, 0, 0,
      82, 0, 0, 79, 0, 74, 79, 82, 81, 0, 79, 0, 77, 0, 74, 0,
      77, 0, 76, 74, 0, 69, 0, 74, 77, 0, 74, 0, 70, 0, 74, 0,
      79, 0, 76, 0, 72, 0, 76, 79, 81, 0, 0, 0, 73, 0, 76, 0,
    ],
    base(k, bar, t0, tones) {
      const { BEAT, e } = k, root = k.low(tones);
      for (const b of [0, 2]) k.kick(t0 + b * BEAT);
      if (bar % 2) k.kick(t0 + 2.5 * BEAT, 0.7);
      for (const b of [1, 3]) k.snare(t0 + b * BEAT, 0.8);
      for (let i = 0; i < 8; i++) k.hat(t0 + i * e, i % 2 ? 1 : 0.55, i % 4 < 2 ? 0.3 : -0.3);
      if (bar % 4 === 3) for (let i = 0; i < 4; i++) k.drum(t0 + (3 + i / 4) * BEAT, 0.5 + i * 0.12, 150 - i * 14, (i - 1.5) * 0.3);
      [0, 0, 12, 0, 0, 12, 0, 7].forEach((s, i) => { const at = t0 + i * e, g = k.env(at, 0.34, 0.006, e * 0.95, 0, k.bass); k.tone('sawtooth', note(root + s), at, e, g); k.tone('square', note(root + s), at, e, g, 6); });
      k.pad(t0, tones, 0.055);
      k.tune(bar, t0, (n, at, dur) => { const g = k.env(at, 0.13, 0.012, dur, 0, k.lead); k.tone('sawtooth', note(n), at, dur, g, -6); k.tone('square', note(n), at, dur, g, 7); k.tone('triangle', note(n - 12), at, dur, g); });
    },
    // war drums, low brass hits and a restless string figure
    war(k, bar, t0, tones) {
      const { BEAT } = k, low = k.low(tones);
      for (const [b, v, f] of [[0, 1, 92], [0.75, 0.55, 120], [1.5, 0.8, 92], [2, 0.9, 100], [2.75, 0.5, 130], [3, 0.8, 92], [3.5, 0.75, 110]]) k.drum(t0 + b * BEAT, v, f, (b % 1) - 0.3);
      for (let i = 0; i < 16; i++) k.hat(t0 + i * BEAT / 4, i % 4 ? 0.7 : 1.3, i % 2 ? 0.4 : -0.4);
      if (bar % 4 === 3) for (let i = 0; i < 8; i++) k.snare(t0 + (2 + i / 4) * BEAT, 0.25 + i * 0.07);
      k.brass(t0, low, [[0, 1.4, 1], [1.5, 0.45, 0.8], [2, 1.7, 0.9]], 0.115);
      const up = tones.map((n) => n + 12), fig = [up[2], up[3], up[1], up[3], up[2], up[3], up[1] + 12, up[3]];
      for (let i = 0; i < 16; i++) { const at = t0 + i * BEAT / 4, g = k.env(at, i % 4 ? 0.062 : 0.10, 0.006, BEAT / 4 * 1.05, i % 2 ? 0.45 : -0.45, k.lead); k.tone('sawtooth', note(fig[i % 8]), at, BEAT / 4, g); k.tone('sawtooth', note(fig[i % 8]), at, BEAT / 4, g, 14); }
    },
  },

  // Frozen bridge: E minor, slower. Music-box bells over a deep, slow bass.
  frost: {
    bpm: 108,
    chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B', 'Em', 'G', 'Am', 'C', 'Em', 'C', 'D', 'B'],
    tones: { Em: [52, 59, 64, 67], C: [48, 55, 60, 64], G: [43, 55, 59, 62], D: [50, 57, 62, 66], Am: [45, 57, 60, 64], B: [47, 54, 59, 63] },
    tune: [
      76, 0, 0, 0, 79, 0, 78, 0, 76, 0, 0, 0, 72, 0, 74, 0,
      74, 0, 0, 0, 71, 0, 74, 0, 78, 0, 0, 76, 74, 0, 0, 0,
      76, 0, 0, 0, 79, 0, 78, 0, 79, 0, 0, 0, 76, 0, 72, 0,
      72, 0, 76, 0, 81, 0, 79, 0, 78, 0, 0, 0, 75, 0, 0, 0,
      83, 0, 0, 79, 0, 76, 79, 83, 86, 0, 0, 83, 0, 79, 0, 0,
      84, 0, 0, 81, 0, 76, 81, 84, 83, 0, 81, 0, 79, 0, 76, 0,
      76, 0, 79, 0, 83, 0, 79, 0, 84, 0, 83, 0, 79, 0, 76, 0,
      81, 0, 78, 0, 74, 0, 78, 81, 83, 0, 0, 0, 78, 0, 75, 0,
    ],
    base(k, bar, t0, tones) {
      const { BEAT, e } = k, root = k.low(tones);
      k.kick(t0, 0.95); k.kick(t0 + 2 * BEAT, 0.85);
      if (bar % 2) k.kick(t0 + 2.75 * BEAT, 0.6);
      for (const b of [1, 3]) { const at = t0 + b * BEAT; k.snare(at, 0.5); k.hiss(at, 0.5, k.env(at, 0.09, 0.004, 0.5, b > 2 ? 0.4 : -0.4), 'bandpass', 2600); }
      for (let i = 0; i < 16; i++) k.hat(t0 + i * e / 2, i % 4 === 2 ? 0.9 : 0.32, i % 2 ? 0.45 : -0.45);
      for (const [b, len] of [[0, 1.5], [1.5, 0.5], [2, 1.5], [3.5, 0.5]]) { const at = t0 + b * BEAT, g = k.env(at, 0.42, 0.012, len * BEAT, 0, k.bass); k.tone('sawtooth', note(root), at, len * BEAT, g); k.tone('triangle', note(root), at, len * BEAT, g); k.tone('sine', note(root - 12), at, len * BEAT, g); }
      k.pad(t0, tones, 0.05);
      const up = tones.slice(1).map((n) => n + 24);
      [0, 1, 2, 1, 0, 2, 1, 2].forEach((s, i) => k.bell(note(up[s]), t0 + i * e, i % 4 ? 0.05 : 0.075, 0.9, i % 2 ? 0.5 : -0.5));
      k.tune(bar, t0, (n, at, dur) => { k.bell(note(n), at, 0.17, dur + 0.7, 0); const g = k.env(at, 0.075, 0.05, dur + 0.15, 0, k.lead); k.tone('triangle', note(n), at, dur + 0.15, g, 5); k.tone('sawtooth', note(n - 12), at, dur + 0.15, g, -5); });
    },
    // galloping low strings, big drums and a cold choir
    war(k, bar, t0, tones) {
      const { BEAT, e } = k, low = k.low(tones);
      for (const [b, v, f] of [[0, 1, 82], [0.5, 0.45, 110], [1.5, 0.85, 82], [2, 0.8, 96], [2.5, 0.5, 120], [3, 0.95, 82], [3.5, 0.6, 104], [3.75, 0.6, 118]]) k.drum(t0 + b * BEAT, v, f, (b % 1) - 0.25);
      for (const b of [1, 3]) k.snare(t0 + b * BEAT, 0.65);
      if (bar % 4 === 3) for (let i = 0; i < 6; i++) k.drum(t0 + (2.5 + i / 4) * BEAT, 0.4 + i * 0.1, 170 - i * 14, (i - 2.5) * 0.25);
      for (let i = 0; i < 16; i++) { if (i % 4 === 1) continue; const at = t0 + i * e / 2, n = low + 12 + [0, 0, 0, 0, 3, 0, 3, 0, 0, 0, 0, 0, 7, 0, 5, 3][i], g = k.env(at, i % 4 ? 0.12 : 0.19, 0.006, e * 0.55, i % 2 ? 0.3 : -0.3, k.bass); k.tone('sawtooth', note(n), at, e * 0.6, g, -8); k.tone('sawtooth', note(n), at, e * 0.6, g, 9); }
      for (const n of tones.slice(1)) k.choir(note(n + 12), t0, 4 * BEAT, 0.075);
      const up = tones.map((n) => n + 24);
      for (let i = 0; i < 8; i++) { const at = t0 + i * e, g = k.env(at, 0.045, 0.01, e * 0.9, i % 2 ? 0.5 : -0.5, k.lead); k.tone('sawtooth', note(up[[1, 3, 2, 3, 1, 3, 2, 3][i]]), at, e, g); }
    },
  },

  // Lava fortress: C minor, the fastest. A galloping, distorted bass and hammer blows.
  lava: {
    bpm: 138,
    chords: ['Cm', 'Cm', 'Db', 'Cm', 'Ab', 'Bb', 'Cm', 'G', 'Cm', 'Eb', 'Fm', 'Db', 'Cm', 'Ab', 'Db', 'G'],
    tones: { Cm: [48, 55, 60, 63], Db: [49, 56, 61, 65], Ab: [44, 56, 60, 63], Bb: [46, 53, 58, 62], G: [43, 55, 59, 62], Eb: [51, 58, 63, 67], Fm: [41, 53, 56, 60] },
    tune: [
      72, 0, 72, 75, 0, 72, 79, 0, 77, 0, 75, 0, 72, 0, 70, 0,
      73, 0, 73, 77, 0, 73, 80, 0, 79, 0, 75, 0, 72, 0, 0, 0,
      80, 0, 79, 0, 75, 0, 72, 0, 77, 0, 74, 0, 70, 0, 74, 77,
      79, 0, 0, 75, 0, 72, 75, 79, 83, 0, 0, 0, 79, 0, 74, 0,
      84, 0, 84, 82, 0, 79, 0, 75, 82, 0, 79, 0, 75, 0, 79, 0,
      80, 0, 80, 77, 0, 72, 77, 80, 80, 0, 77, 0, 73, 0, 77, 0,
      79, 0, 72, 79, 0, 75, 72, 75, 80, 0, 72, 80, 0, 75, 72, 75,
      77, 0, 73, 77, 80, 0, 77, 0, 79, 0, 77, 0, 74, 0, 71, 0,
    ],
    base(k, bar, t0, tones) {
      const { BEAT, e } = k, root = k.low(tones);
      for (const b of [0, 1, 2, 3]) k.kick(t0 + b * BEAT, b % 2 ? 0.75 : 1);
      if (bar % 2) k.kick(t0 + 3.5 * BEAT, 0.7);
      for (const b of [1, 3]) k.snare(t0 + b * BEAT, 0.95);
      for (let i = 0; i < 8; i++) k.hat(t0 + i * e, i % 2 ? 1.25 : 0.5, i % 4 < 2 ? 0.3 : -0.3);
      if (bar % 4 === 3) for (let i = 0; i < 6; i++) k.drum(t0 + (2.5 + i / 4) * BEAT, 0.45 + i * 0.09, 165 - i * 13, (i - 2.5) * 0.25);
      for (let q = 0; q < 4; q++) for (const [d, len, v] of [[0, 0.46, 1], [0.5, 0.22, 0.75], [0.75, 0.22, 0.85]]) k.chug(root, t0 + (q + d) * BEAT, len * BEAT, 0.5 * v);
      k.pad(t0, tones, 0.045);
      k.tune(bar, t0, (n, at, dur) => { const g = k.env(at, 0.12, 0.008, dur, 0, k.lead); k.tone('sawtooth', note(n), at, dur, g, -9); k.tone('sawtooth', note(n), at, dur, g, 9); k.tone('square', note(n - 12), at, dur, g); });
    },
    // hammers on an anvil, a chanting choir and brass
    war(k, bar, t0, tones) {
      const { BEAT } = k, low = k.low(tones);
      for (const [b, v, f] of [[0, 1, 78], [0.5, 0.6, 96], [0.75, 0.6, 96], [1.5, 0.85, 78], [2, 1, 84], [2.5, 0.6, 104], [2.75, 0.6, 104], [3.25, 0.7, 92], [3.5, 0.85, 78]]) k.drum(t0 + b * BEAT, v, f, (b % 1) - 0.4);
      for (const b of [1, 3]) for (const f of [1180, 1870, 2790]) { const at = t0 + b * BEAT; k.tone('sine', f, at, 0.45, k.env(at, 0.085, 0.001, 0.42, b > 2 ? 0.35 : -0.35)); }
      for (let i = 0; i < 16; i++) k.hat(t0 + i * BEAT / 4, i % 4 ? 0.6 : 1.2, i % 2 ? 0.4 : -0.4);
      for (const [b, len] of [[0, 0.9], [1, 0.45], [1.5, 1.2], [3, 0.9]]) for (const n of [low + 12, low + 19, low + 24]) k.choir(note(n), t0 + b * BEAT, len * BEAT, 0.085);
      k.brass(t0, low + 12, [[0, 0.4, 1], [0.75, 0.4, 0.8], [1.5, 0.9, 1], [2.5, 1.4, 0.9]], 0.085);
      const up = tones.map((n) => n + 24), fig = [up[1], up[3], up[2], up[3]];
      for (let i = 0; i < 16; i++) { const at = t0 + i * BEAT / 4; k.tone('sawtooth', note(fig[i % 4]), at, BEAT / 4, k.env(at, i % 4 ? 0.04 : 0.07, 0.005, BEAT / 4, i % 2 ? 0.5 : -0.5, k.lead)); }
    },
  },
};
export const songNames = Object.keys(PIECES);
export const songLength = (look) => (BARS * 4 * 60) / PIECES[look].bpm;

const hissing = new Float32Array(RATE).map(noise);
const fuzz = new Float32Array(1024).map((_, i) => Math.tanh((i / 511.5 - 1) * 5) * 0.8);
// Rendering a few bars at a time keeps the number of notes alive small, which is several times faster than one long pass.
const CHUNK = 2, TAIL = 1.5;
function renderBars(song, heavy, first) {
  const BEAT = 60 / song.bpm, e = BEAT / 2, Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const c = new Ctx(2, Math.ceil((CHUNK * 4 * BEAT + TAIL) * RATE), RATE), out = c.createGain();
  out.gain.value = 0.9;
  out.connect(c.destination);
  const nb = c.createBuffer(1, RATE, RATE);
  nb.getChannelData(0).set(hissing);

  const env = (at, peak, attack, dur, pan = 0, to = out) => {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to);
    return g;
  };
  const tone = (type, freq, at, dur, g, detune = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune; o.connect(g); o.start(at); o.stop(at + dur + 0.05); return o; };
  const hiss = (at, dur, g, kind, freq, q = 0.8) => { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = nb; s.loop = true; f.type = kind; f.frequency.value = freq; f.Q.value = q; s.connect(f); f.connect(g); s.start(at, (at * 0.37) % 0.9); s.stop(at + dur + 0.02); };
  const filtered = (freq, q = 0.7, kind = 'lowpass', to = out) => { const f = c.createBiquadFilter(); f.type = kind; f.frequency.value = freq; f.Q.value = q; f.connect(to); return f; };

  const kick = (at, v = 1) => { const g = env(at, 0.85 * v, 0.003, 0.28), o = tone('sine', 150, at, 0.28, g); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(44, at + 0.11); };
  const drum = (at, v = 1, f = 105, pan = 0) => { const g = env(at, 0.7 * v, 0.004, 0.5, pan), o = tone('sine', f, at, 0.5, g); o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 0.5, at + 0.3); hiss(at, 0.12, env(at, 0.35 * v, 0.002, 0.12, pan), 'lowpass', 900); };
  const snare = (at, v = 1) => { hiss(at, 0.2, env(at, 0.42 * v, 0.002, 0.19), 'highpass', 1500); tone('triangle', 190, at, 0.12, env(at, 0.32 * v, 0.002, 0.12)); };
  const hat = (at, v = 1, pan = 0.25) => hiss(at, 0.05, env(at, 0.12 * v, 0.001, 0.05, pan), 'highpass', 7000);

  const bass = filtered(heavy ? 900 : 520, 1.2), padBus = filtered(1500), lead = filtered(3400);
  // a short echo gives the tune some space
  const echo = c.createDelay(1), back = c.createGain(), wet = c.createGain();
  echo.delayTime.value = BEAT * 0.75; back.gain.value = 0.32; wet.gain.value = 0.28;
  lead.connect(echo); echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(out);
  // a distorted bass guitar, and the two resonances that make a chord sound like a choir
  let amp, throat;
  const drive = () => { if (!amp) { amp = c.createWaveShaper(); amp.curve = fuzz; const g = c.createGain(); g.gain.value = 0.34; amp.connect(g); g.connect(filtered(1900, 0.9)); } return amp; };
  const voice = () => { if (!throat) { throat = c.createGain(); for (const [f, q, g0] of [[620, 5, 1.7], [1080, 7, 1.1], [2500, 8, 0.4]]) { const g = c.createGain(); g.gain.value = g0; g.connect(out); throat.connect(filtered(f, q, 'bandpass', g)); } } return throat; };
  const soft = (at, peak, rise, dur, to) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + rise); g.gain.setValueAtTime(peak, at + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, at + dur * 1.0125); g.connect(to); return g; };

  const kit = {
    BEAT, e, env, tone, hiss, kick, drum, snare, hat, bass, lead,
    low: (tones) => tones[0] - (tones[0] > 47 ? 12 : 0),
    pad(at, tones, v) { for (const [i, n] of tones.slice(1).entries()) for (const d of [-9, 8]) tone('sawtooth', note(n + (i ? 0 : 12)), at, 4 * BEAT, soft(at, v, 0.35, 4 * BEAT, padBus), d); },
    brass(at, low, hits, v) { for (const [b, len, loud] of hits) for (const n of [low, low + 7, low + 12]) for (const d of [-11, 10]) { const t = at + b * BEAT; tone('sawtooth', note(n), t, len * BEAT, env(t, v * loud, 0.025, len * BEAT, d / 40, bass), d); } },
    bell(f, at, v, dur, pan) { tone('sine', f, at, dur, env(at, v, 0.002, dur, pan, lead)); tone('sine', f * 2.76, at, dur * 0.4, env(at, v * 0.35, 0.002, dur * 0.4, pan, lead)); tone('sine', f * 5.4, at, 0.12, env(at, v * 0.18, 0.001, 0.12, pan)); },
    chug(n, at, dur, v) { const g = env(at, v, 0.004, dur, 0, drive()); tone('sawtooth', note(n), at, dur, g); tone('sawtooth', note(n + 7), at, dur, g, 4); tone('square', note(n), at, dur, g, -5); },
    choir(f, at, dur, v) { const g = soft(at, v, Math.min(0.12, dur * 0.3), dur, voice()); for (const d of [-12, 0, 11]) tone('sawtooth', f, at, dur, g, d); },
    tune(bar, t0, play) {
      for (let i = 0; i < 8; i++) {
        const n = song.tune[bar * 8 + i];
        if (!n) continue;
        let len = 1;
        while (i + len < 8 && !song.tune[bar * 8 + i + len]) len++;
        play(n, t0 + i * e, len * e * 0.98 + 0.12);
      }
    },
  };
  for (let bar = first; bar < first + CHUNK; bar++) song[heavy ? 'war' : 'base'](kit, bar, (bar - first) * 4 * BEAT, song.tones[song.chords[bar]]);
  return c.startRendering();
}

async function render(look, heavy) {
  const song = PIECES[look], bar1 = (4 * 60) / song.bpm, n = Math.round(BARS * bar1 * RATE), loop = [new Float32Array(n), new Float32Array(n)];
  for (let bar = 0; bar < BARS; bar += CHUNK) {
    const part = await renderBars(song, heavy, bar), from = Math.round(bar * bar1 * RATE);
    // Notes ring on into the next bars, and from the last bar back round to the first, so the loop has no gap.
    loop.forEach((dst, ch) => { const src = part.getChannelData(ch); for (let i = 0; i < src.length; i++) dst[(from + i) % n] += src[i]; });
  }
  return loop;
}
export const renderMusic = render;

// ------------------------------------------------------------ playing
export class Sound {
  constructor(muted) {
    this.muted = muted;
    this.mode = 'menu';
    this.last = {};
    this.combo = 0;
    this.comboAt = 0;
    this.playing = [];
    this.raw = {};
    this.buffers = {};
    this.fx = this.makeFx();
  }

  // Works out the track of a world. That can happen before the first tap; only hearing it needs one.
  // The old track plays on until the new one is ready, and is then thrown away.
  prepare(look = 'storm') {
    if (this.look === look) return;
    if (!this.look) this.warm();
    this.look = look;
    const mine = () => this.look === look;
    this.base = render(look, false).catch(() => null);
    this.war = this.base.then((stem) => (stem && mine() ? render(look, true) : null)).catch(() => null);
    if (this.ctx) this.begin();
  }
  begin() {
    const look = this.look, ok = (stem) => stem && this.look === look;
    this.base.then((stem) => {
      if (!ok(stem)) return;
      this.halt();
      this.loop(stem, this.tone);
      this.setMusic(this.mode);
      this.base = Promise.resolve(null);        // the player has its own copy now
      this.war.then((heavy) => { if (ok(heavy)) { this.loop(heavy, this.heavy); this.war = null; } });
    });
  }
  halt() {
    const t = this.ctx.currentTime;
    for (const { s, g } of this.playing) { g.gain.setTargetAtTime(0, t, 0.15); s.stop(t + 1); }
    this.playing = [];
    this.began = null;
  }

  // Starts a loop. The boss layer joins later, at the same place in the tune.
  loop(stem, to) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), at = c.currentTime + 0.08;
    s.buffer = c.createBuffer(2, stem[0].length, RATE);
    stem.forEach((d, ch) => s.buffer.copyToChannel(d, ch));
    s.loop = true;
    s.connect(g);
    g.connect(to);
    this.playing.push({ s, g });
    this.began ??= at;
    s.start(at, (at - this.began) % s.buffer.duration);
  }

  // Effects are worked out one at a time between frames, so the first tap does not have to wait for them.
  warm() {
    const name = effectNames.find((n) => !this.raw[n]);
    if (!name) return;
    this.raw[name] = samples(name);
    setTimeout(() => this.warm(), 30);
  }
  buffer(name) {
    if (!this.buffers[name]) {
      const d = (this.raw[name] ??= samples(name)), b = this.ctx.createBuffer(1, d.length, RATE);
      b.copyToChannel(d, 0);
      this.buffers[name] = b;
    }
    return this.buffers[name];
  }

  // Stops the clock while the page is hidden.
  sleep() { this.ctx?.suspend?.(); }
  wake() { this.ctx?.resume?.(); }

  // Browsers only allow sound after a tap or key press.
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const c = (this.ctx = new Ctx());
    c.resume?.();
    this.out = c.createGain();
    this.out.gain.value = this.muted ? 0 : 1;
    const squash = c.createDynamicsCompressor();
    squash.threshold.value = -14; squash.ratio.value = 5; squash.attack.value = 0.004; squash.release.value = 0.16;
    this.out.connect(squash);
    squash.connect(c.destination);
    this.final = squash;
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 650;
    this.music = c.createGain();
    this.music.gain.value = 0;
    this.heavy = c.createGain();
    this.heavy.gain.value = 0;
    this.heavy.connect(this.tone);
    this.tone.connect(this.music);
    this.music.connect(this.out);
    if (this.look) this.begin(); else this.prepare();
  }

  // menu: muffled and quiet. battle: open. boss: with the heavy layer.
  setMusic(mode) {
    this.mode = mode;
    if (!this.ctx || !this.music) return;
    const t = this.ctx.currentTime, set = (p, v, k) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, k); };
    set(this.tone.frequency, mode === 'menu' ? 650 : 15000, 0.35);
    set(this.music.gain, mode === 'menu' ? 0.36 : mode === 'end' ? 0.10 : 0.46, 0.4);
    set(this.heavy.gain, mode === 'boss' ? 0.95 : 0, mode === 'boss' ? 0.5 : 0.25);
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02);
  }

  // gap: the shortest time between two plays of the same sound, in seconds
  play(name, gain = 1, rate = 1, gap = 0.03, pan = 0) {
    const c = this.ctx;
    if (!c || this.muted || c.state !== 'running') return;
    const t = c.currentTime;
    if (t - (this.last[name] || 0) < gap) return;
    this.last[name] = t;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = this.buffer(name);
    s.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    g.gain.value = gain;
    s.connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out); } else g.connect(this.out);
    s.start();
  }

  thunder(side) { this.play('thunder', 0.34, 0.9 + Math.random() * 0.2, 2, side * 0.6); }

  makeFx() {
    const p = (...a) => this.play(...a);
    return {
      shot: () => {
        const k = this.weaponKind;
        if (k === 1) p('shotgun', 0.20, 1, 0.12);
        else if (k === 2) p('launch', 0.22, 1, 0.11);
        else if (k === 3) p('throw', 0.20, 1, 0.13);
        else if (k === 4) p('rocket', 0.24, 1, 0.12);
        else if (k === 5) p('flame', 0.26, 1, 0.13);
        else if (k === 6) p('zap', 0.17, 1, 0.09);
        else if (this.fast) p('shot', 0.11, 1.3, 0.048);
        else p('shot', 0.13, 1, 0.075);
      },
      kill: (x) => p('pop', 0.13, 0.8 + Math.random() * 0.6, 0.055, x / 7),
      burst: (x, y, size) => p(size < 1 ? 'burst' : 'boom', size < 1 ? 0.22 : 0.42, 1, size < 1 ? 0.08 : 0.09, x / 7),
      barrierHit: (L) => p('clank', 0.16, 0.9 + Math.random() * 0.3, 0.075, L.x / 7),
      bombHit: (b) => p('clank', 0.16, 0.7, 0.075, b.x / 7),
      barrierBreak: (L) => p('crash', 0.6, 1, 0.1, L.x / 7),
      vault: (L) => p('slam', 0.35, 1.3, 0.1, L.x / 7),
      gate: (g, val, f) => {
        const t = this.ctx?.currentTime || 0, big = g.big || f.mul;
        this.combo = t - this.comboAt < 1.1 ? Math.min(12, this.combo + 1) : 0;
        this.comboAt = t;
        p(big ? 'bigGate' : 'gate', big ? 0.5 : 0.34, Math.pow(2, this.combo / (big ? 8 : 12)), 0.02, g.x / 9);
      },
      trap: (g) => p('trap', 0.6, 1, 0.05, g.x / 9),
      iced: (g) => p('clank', 0.3, 1.5, 0.1, g.x / 9),
      thaw: (g) => { p('glass', 0.6, 1, 0.05, g.x / 9); this.combo = 0; },
      rapid: (g) => p('rush', 0.6, 1, 0.1, g.x / 9),
      flip: (g) => p('flip', 0.22, g.y < 5 ? 1.3 : 1, 0.08, g.x / 9),
      gateHit: (g, crossed) => { if (crossed) p('bigGate', 0.34, 1.1, 0.05, g.x / 9); else if (g.ice) p('clank', 0.11, 1.6, 0.075, g.x / 9); else p('blip', 0.16, 0.7 + 0.9 * (g.val - g.low) / (g.max - g.low), 0.06, g.x / 9); },
      lose: (k, x, y, why, soft) => { const light = why === 'horde' || soft; p('hurt', light ? 0.30 : 0.7, light ? 1 : 0.7, 0.07); },
      bomb: (b, landed) => p('boom', landed ? 0.95 : 0.6, landed ? 0.85 : 1.1, 0.05, b.x / 9),
      bombIn: (b) => p('warn', 0.22, 0.8, 0.4, b.x / 8),
      warn: (h) => { if (h.share && h.kind !== 'burn') p('warn', 0.36, 1, 0.3); },
      lock: () => p('warn', 0.34, 1.5, 0.1),             // it has stopped following you
      land: (h, part) => {
        const x = (h.x || 0) / 7;
        if (h.look === 'bolt') { p('crash', 0.42, 1.5, 0.05, x); p('thunder', 0.22, 1.5, 0.4, x); }
        else if (h.look === 'bomb') p('boom', 0.95, 0.85, 0.05, x);
        else if (h.look === 'rock') p('slam', 0.4, 1.25, 0.05, x);
        else if (h.look === 'snow') p('snow', part > 0.05 ? 0.95 : 0.6, 0.85, 0.05, x);
        else if (h.look === 'icicle' || h.look === 'lance') p('ice', part > 0.05 ? 0.75 : 0.5, h.look === 'lance' ? 0.85 : 1.1, 0.06, x);
        else if (h.look === 'ice') p('freeze', 0.4, 0.8, 0.1, x);
        else if (h.look === 'floor') { p('ice', part > 0.05 ? 0.95 : 0.7, 0.65, 0.05); p('freeze', 0.3, 1.3, 0.1); }
        else if (h.look === 'crack') { p('crash', 0.9, 0.7, 0.05, x); p('ice', 0.7, 0.6, 0.05, x); }
        else if (h.look === 'frost') p('ice', 0.5, 0.7, 0.3, x);
        else if (h.look === 'shell') p('cannon', 0.8, 1, 0.05, x);
        else if (h.look === 'mortar') p('boom', 0.6, 1.15, 0.06, x);
        else if (h.look === 'slap' || h.look === 'ram' || h.look === 'dive') { p('slam', 0.95, 0.75, 0.06, x); p('boom', 0.45, 0.8, 0.1, x); }
        else if (h.look === 'lava' || (h.look === 'fire' && h.kind !== 'sweep')) { p('boom', 0.55, 1.1, 0.06, x); p('flame', 0.6, 0.6, 0.06, x); }
        else if (h.look === 'breath' || h.look === 'beam' || (h.look === 'fire' && h.kind === 'sweep')) { if (part > 0.05) p('hurt', 0.6, 0.7, 0.2, x); }
        else if (h.look) p('slam', part > 0.05 ? 0.95 : 0.7, h.look === 'spikes' ? 1.2 : 1, 0.08, x);
      },
      arena: () => { p('crash', 0.8, 0.7); p('boom', 0.6, 0.8); },
      wallHit: (x) => p('slam', 0.55, 1.35, 0.05, x / 7),
      rockHit: (x) => p('clank', 0.07, 0.5, 0.09, x / 7),
      rockBreak: (h) => p('crash', 0.75, 0.8, 0.1, h.x / 7),
      ballBack: (h) => { p('bigGate', 0.42, 1.25, 0.05, h.x / 7); p('launch', 0.5, 0.7, 0.05, h.x / 7); },
      stampede: () => p('roar', 0.22, 1.9, 0.5),
      gift: () => p('gate', 0.3),
      clang: () => p('clang', 0.20, 1, 0.10),
      bossHit: (x, y, d, open) => p(open ? 'clang' : 'clank', open ? 0.13 : 0.08, open ? 1.3 : 0.6, 0.09),
      bossIn: () => { p('roar', 0.42, 1); this.setMusic('boss'); },
      bossState: (b, s) => {
        const who = b.cfg.look;
        if (s === 'roar') { if (who === 'witch') p('freeze', 0.6, 0.6); else if (who === 'wagon') { p('whistle', 0.45); p('engine', 0.6, 1.2); } else p('roar', 0.5, who === 'dragon' ? 1.35 : who === 'titan' ? 0.55 : b.cfg.size > 1.3 ? 0.72 : 0.95); }
        else if (who === 'dragon' && s === 'call') p('roar', 0.4, 1.4, 0.5);
        else if (who === 'titan' && (s === 'rise' || s === 'call')) p('roar', 0.5, 0.55, 0.5);
        else if (s === 'call' && who === 'yeti') p('howl', 0.5, 0.75, 0.5);
        else if (s === 'drive') p('engine', 0.9);
        else if (s === 'rev') p('whistle', 0.4);
        else if (s === 'hide') p('wind', 0.6);
        else if (s === 'flap' || s === 'takeoff') p('wind', 0.5, 1.2, 0.9);
        else if (s === 'flyby' || s === 'dive') p('jet', 0.45, 1.6, 0.4);
        else if (s === 'breathe') p('breath', 0.8, 1, 0.3);
        else if (s === 'glare') p('sear', 0.6, 1, 0.3);
        else if (s === 'gulp') p('wind', 0.7, 0.7, 0.5);
        else if (s === 'claw' || s === 'swipe') p('throw', 0.9, 0.5, 0.1);
        else if (s === 'push' || s === 'hurl') p('throw', 0.6, 0.6, 0.1);
        else if (s === 'heave') p('roar', 0.34, 0.85, 0.5);
        else if (s === 'freeze') p('freeze', 0.45, 0.8, 0.3);
        else if (s === 'split' || s === 'shuffle') p('freeze', 0.16, 1.4, 0.3);
        else if (s === 'ward') p('freeze', 0.4, 0.9, 0.3);
        else if (s === 'curl') p('clank', 0.5, 0.5, 0.2);
        else if (s === 'barrage') p('whistle', 0.32, 0.8, 0.5);
        else if (s === 'roll') p('engine', 0.8, 1.8, 0.3);
        else if (s === 'furnace') { p('steam', 0.7); p('clang', 0.6, 0.7); }
        else if (s === 'burning') p('flame', 0.9, 0.42, 0.3);
        else if (s === 'charge' || s === 'cross') p('roar', 0.30, 1.5, 0.5);
        else if (s === 'crossAim') p('throw', 0.6, 0.5, 0.2);
        else if (s === 'cleave') p('throw', 0.9, 0.45, 0.1);
        else if (s === 'call' || s === 'stomp') p('roar', 0.30, 1.2, 0.5);
        else if (s === 'leap' || s === 'thrown') p('throw', 0.8, 0.55);
        else if (s === 'threw') p('launch', 0.6, 0.6);
        else if (s === 'waved') p('throw', 0.8, 0.7);
        else if (s === 'stun') p('clang', 0.5, 0.7);
      },
      bossPhase: () => { p('crash', 0.9, 0.7); p('roar', 0.55, 0.7, 0); },
      freeze: () => p('freeze', 0.5),
      pack: (side) => p('howl', 0.34, 1.05, 1, side * 0.6),
      fake: () => p('clank', 0.09, 1.9, 0.09),
      shatter: (images) => { if (images.length) p('glass', 0.7, 0.85); },
      iceHit: () => p('snow', 0.10, 1.8, 0.08),
      iceBreak: (h) => { p('glass', 0.6, 0.8, 0.06, h.x / 7); p('snow', 0.7, 1, 0.06, h.x / 7); },
      partBreak: (b, part) => { if (!part.brief) { p('crash', 0.85, 0.8, 0.05, part.x / 7); p('boom', 0.6, 0.9, 0.05, part.x / 7); } },
      fury: () => p('roar', 0.55, 0.8, 0),
      choke: () => { p('boom', 0.6, 1.1); p('clang', 0.5, 0.8); },
      crack: () => { p('crash', 0.9, 0.65); p('clang', 0.5, 0.6); },
      vent: (h) => p('steam', 0.34, 1, 0.3, h.x / 7),
      tear: () => { p('thunder', 0.9, 0.6, 0); p('crash', 0.7, 0.5); },
      assist: (a) => {
        if (a.id === 'flare') p('jet', 0.7);
        else if (a.id === 'drop') { p('jet', 0.45, 0.62); p('buy', 0.4, 0.8); }
        else if (a.id === 'turret') { p('throw', 0.6, 0.6); setTimeout(() => p('slam', 0.6, 1.3), 280); }
        else if (a.id === 'dome') p('shield', 0.8);
        else if (a.id === 'roller') { p('engine', 0.95); p('warn', 0.25, 0.6); }
        else if (a.id === 'laser') { p('rush', 0.5, 1.3); p('beam', 0.42); }
      },
      again: (a) => { if (a.id === 'roller') { p('engine', 0.95); p('warn', 0.25, 0.6); } else p('jet', 0.6, 1.12); },
      storm: (x) => { p('crash', 0.26, 1.6, 0.05, x / 7); p('thunder', 0.16, 1.5, 0.5, x / 7); },
      healed: () => p('gate', 0.16, 1.25, 0.3),
      crate: () => p('bigGate', 0.3, 1.12),
      turret: (a) => p('gunfire', 0.16, 1, 0.07, a.x / 7),
      shrug: () => p('clang', 0.10, 1.6, 0.12),
      shock: () => p('shock', 0.9),
      crash: (a) => { p('crash', 0.9, 0.8); p('boom', 0.7, 0.9, 0.05, a.x / 7); },
      won: () => { p('boom', 0.9, 0.7, 0); this.setMusic('end'); setTimeout(() => p('win', 0.75, 1, 0), 900); },
      lost: () => { this.setMusic('end'); setTimeout(() => p('lose', 0.7, 1, 0), 250); },
    };
  }
}
