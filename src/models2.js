// The models of Worlds 2 and 3: wolves, ice, rockets and six bosses. Bosses face +z, towards the squad.
import * as T from './three.js';
import { Mesher, part, group } from './gl.js';

const PI = Math.PI, TAU = PI * 2;
const both = (f) => [-1, 1].map(f);
const circle = (n, f) => { for (let i = 0; i < n; i++) f((i / n) * TAU, i); };
// A ring of tufts or icicles that hang down and a little outwards.
const fringe = (m, y, rx, rz, n, len, r, hex, out = 0.35, z = 0, o = {}) => circle(n, (a, i) => {
  const s = Math.sin(a), c = Math.cos(a), l = len * (0.85 + 0.3 * ((i * 7) % 5) / 4);
  m.cone(r, l, hex, { x: s * rx, y: y - l * 0.35, z: z + c * rz, rx: PI - c * out, rz: -s * out, seg: 5, ...o });
});

// ------------------------------------------------------------ small things
export function wolf() {
  const m = new Mesher(), fur = '#2c3a57', lit = '#7288b4', pale = '#cfdcf0';
  m.tube(0.30, 0.30, 0.01, '#0d1626', { y: 0.012, s: [0.85, 1, 2.0], seg: 8 });
  m.ball(0.29, fur, { y: 0.66, z: 0.24, s: [0.88, 1, 1.15], seg: 9, rows: 6, dark: 0.35, top: lit });
  m.ball(0.24, fur, { y: 0.63, z: -0.22, s: [0.86, 0.92, 1.5], seg: 8, rows: 6, dark: 0.35, top: lit });
  for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 2.6; m.cone(0.11, 0.38, pale, { x: Math.sin(a) * 0.21, y: 0.80 + Math.cos(a) * 0.12, z: 0.26, rx: -0.95, rz: -Math.sin(a) * 0.7, seg: 5 }); }
  m.ball(0.20, fur, { y: 0.89, z: 0.58, s: [0.95, 0.9, 1.05], seg: 8, rows: 6, top: lit });
  m.box(0.16, 0.13, 0.28, lit, { y: 0.81, z: 0.81, rx: 0.15, dark: 0.3 });
  m.box(0.08, 0.05, 0.04, '#0b1020', { y: 0.88, z: 0.945 });
  for (const s of [-1, 1]) {
    m.cone(0.07, 0.22, fur, { x: s * 0.12, y: 1.09, z: 0.52, rz: -s * 0.2, seg: 4 });
    m.box(0.085, 0.055, 0.05, '#8ff6ff', { x: s * 0.10, y: 0.92, z: 0.75, rz: -s * 0.35, glow: 2.2 });
    for (const [z, limb] of [[0.38, s < 0 ? 5 : 6], [-0.38, s < 0 ? 7 : 8]]) {
      m.box(0.11, 0.46, 0.13, fur, { x: s * 0.15, y: 0.26, z, limb, dark: 0.35 });
      m.box(0.13, 0.08, 0.20, '#18213a', { x: s * 0.15, y: 0.05, z: z + 0.04, limb });
    }
  }
  m.cone(0.10, 0.62, fur, { y: 0.82, z: -0.76, rx: -1.15, seg: 6, top: pale });
  return m.build();
}

// Its middle is 0.45 above the ground at size 1, like everything that rolls.
export function snowball() {
  const m = new Mesher();
  m.add(new T.IcosahedronGeometry(0.45, 2), '#9fbce0', { y: 0.45, top: '#ffffff' });
  for (const [x, y, z, r] of [[0.28, 0.62, 0.2, 0.16], [-0.3, 0.4, 0.2, 0.15], [0.1, 0.2, 0.3, 0.15], [-0.1, 0.75, -0.2, 0.17], [0.2, 0.35, -0.32, 0.15]]) m.add(new T.IcosahedronGeometry(r, 1), '#bcd3ef', { x, y, z, top: '#ffffff' });
  return m.build();
}
export function rocketShot() {
  const m = new Mesher();
  m.tube(0.085, 0.085, 0.44, '#eef2f7', { rx: PI / 2, seg: 8 });
  m.cone(0.09, 0.22, '#ff4a1f', { z: -0.33, rx: -PI / 2, seg: 8 });
  for (const s of [-1, 1]) { m.box(0.30, 0.02, 0.14, '#ff4a1f', { z: 0.18, rz: s * 0.785 }); }
  m.ball(0.075, '#ffe28a', { z: 0.26, seg: 6, rows: 4, glow: 1.8 });
  return m.build();
}
// Points down, tip at the ground.
export function icicle() {
  const m = new Mesher();
  m.cone(0.36, 2.0, '#eaf9ff', { y: 1.0, rx: PI, seg: 6, top: '#7cc8f0' });
  for (const s of [-1, 1]) m.cone(0.20, 1.0, '#eaf9ff', { x: s * 0.30, y: 1.45, z: 0.08, rx: PI, seg: 5, top: '#7cc8f0' });
  return m.build();
}
export function iceSpike() {
  const m = new Mesher(), o = { seg: 5, dark: 0.3, top: '#ffffff' };
  m.cone(0.36, 1.9, '#63b6ea', { y: 0.82, rx: 0.22, ...o });
  m.cone(0.24, 1.2, '#7cc6f0', { x: 0.30, y: 0.46, z: 0.12, rx: 0.35, rz: -0.4, ...o });
  m.cone(0.22, 1.0, '#7cc6f0', { x: -0.29, y: 0.40, z: 0.16, rx: 0.4, rz: 0.45, ...o });
  return m.build();
}
export function lavaSpike() {
  const m = new Mesher();
  m.cone(0.36, 1.7, '#ff7a1f', { y: 0.72, rx: 0.22, seg: 5, top: '#2a1a1c', glow: 1.3 });
  m.cone(0.24, 1.1, '#ff5a14', { x: 0.29, y: 0.42, z: 0.12, rx: 0.35, rz: -0.35, seg: 5, top: '#2a1a1c', glow: 1.2 });
  m.cone(0.22, 0.9, '#ff5a14', { x: -0.28, y: 0.36, z: 0.16, rx: 0.4, rz: 0.4, seg: 5, top: '#2a1a1c', glow: 1.2 });
  return m.build();
}
// The wall of ice a witch hides behind: one lane wide.
export function iceWall() {
  const m = new Mesher();
  // Pillars side by side, tall enough to hide what stands behind them, and shards at their feet.
  for (const [x, h, r, z, lean] of [[-1.40, 2.5, 0.36, 0, 0.05], [-0.86, 3.3, 0.40, -0.08, 0.02], [-0.28, 3.8, 0.42, 0.02, 0], [0.30, 3.5, 0.40, -0.06, -0.01], [0.86, 3.0, 0.40, 0.03, -0.03], [1.40, 2.3, 0.36, 0, -0.06]]) {
    m.tube(r * 0.92, r, h, '#3f97dc', { x, y: h / 2 - 0.05, z, rz: lean, seg: 6, dark: 0.35, top: '#a9e2ff' });
    m.cone(r * 0.92, 0.5, '#d8f4ff', { x: x - lean * h * 0.5, y: h + 0.18, z, rz: lean, seg: 6, dark: 0.1, top: '#ffffff' });
  }
  for (const [x, h, lean] of [[-1.15, 1.1, 0.25], [-0.55, 1.35, 0.08], [0.05, 1.0, -0.1], [0.6, 1.3, -0.06], [1.15, 1.05, -0.25]]) m.cone(0.3, h, '#7cc6f2', { x, y: h / 2 - 0.08, z: 0.48, rz: lean, rx: 0.2, seg: 5, dark: 0.25, top: '#ffffff' });
  return m.build();
}
// The grate of a steam vent.
export function ventGrate() {
  const m = new Mesher();
  m.tube(1.32, 1.46, 0.20, '#4a4149', { y: 0.10, seg: 20, top: '#8b808a' });
  m.tube(1.06, 1.06, 0.03, '#150d10', { y: 0.20, seg: 20 });
  for (let i = -3; i <= 3; i++) m.box(0.11, 0.08, 2 * Math.sqrt(1.08 - (i * 0.3) ** 2), '#6b626d', { x: i * 0.3, y: 0.23, top: '#a79eaa' });
  circle(8, (a) => m.ball(0.07, '#c9a24a', { x: Math.sin(a) * 1.2, y: 0.2, z: Math.cos(a) * 1.2, seg: 6, rows: 4 }));
  return m.build();
}

// ------------------------------------------------------------ the yeti
function yeti(root, cfg) {
  const old = cfg.dark, fur = old ? '#46557a' : '#7f9fd6', lit = old ? '#aebfdc' : '#eaf2ff', skin = old ? '#33365a' : '#35508c', skinLit = old ? '#5a5f94' : '#6f97d8', horn = old ? '#d8c49a' : '#efe3cb', eye = old ? '#ff5a3a' : '#7df3ff', ice = '#bdf0ff';
  const body = group(root, 0, 1.15, 0);
  const legs = both((s) => part(root, (m) => {
    m.ball(0.62, fur, { y: -0.28, s: [1, 1.15, 1], seg: 10, rows: 7, dark: 0.35, top: lit });
    fringe(m, -0.58, 0.48, 0.48, 8, 0.46, 0.18, fur, 0.2);
    m.box(0.64, 0.26, 1.0, skin, { y: -1.02, z: 0.16, top: skinLit });
    for (let i = -1; i <= 1; i++) m.cone(0.085, 0.28, horn, { x: i * 0.2, y: -1.05, z: 0.74, rx: PI / 2, seg: 5 });
  }, s * 0.74, 1.18, -0.05));
  const torso = part(body, (m) => {
    m.ball(1.0, fur, { y: 0.40, s: [1.18, 1.05, 1.0], seg: 14, rows: 10, dark: 0.4, top: lit });
    m.ball(1.0, fur, { y: 1.42, z: 0.05, s: [1.62, 1.12, 1.10], seg: 16, rows: 11, dark: 0.3, top: lit });
    fringe(m, -0.12, 1.10, 0.95, 14, 0.72, 0.25, fur);
    fringe(m, 0.80, 1.42, 1.02, 16, 0.80, 0.27, fur, 0.5, 0.02);
    m.ball(0.9, skin, { y: 1.02, z: 0.60, s: [1.05, 0.95, 0.66], seg: 12, rows: 8, top: skinLit });
    for (const s of [-1, 1]) m.ball(0.44, skinLit, { x: s * 0.42, y: 1.22, z: 1.05, s: [1, 0.82, 0.5] });
    fringe(m, 1.95, 1.50, 1.00, 17, 0.85, 0.28, lit, 0.75, 0.05, { top: fur });
    for (let i = -2; i <= 2; i++) m.cone(0.24, 1.2 - Math.abs(i) * 0.2, ice, { x: i * 0.55, y: 2.35 - Math.abs(i) * 0.12, z: -0.62, rx: -0.5, rz: -i * 0.24, seg: 5, dark: 0.3, top: '#ffffff' });
  });
  const head = part(body, (m) => {
    m.ball(0.70, fur, { y: 0.18, s: [1.0, 1.02, 0.95], seg: 12, rows: 9, dark: 0.25, top: lit });
    fringe(m, -0.02, 0.62, 0.52, 11, 0.55, 0.19, lit, 0.55, 0, { top: fur });
    m.ball(0.52, skin, { y: 0.08, z: 0.36, s: [1.02, 0.95, 0.64], seg: 11, rows: 8, top: skinLit });
    m.box(0.98, 0.20, 0.30, fur, { y: 0.38, z: 0.58, rx: 0.2, top: lit });
    m.box(0.84, 0.36, 0.52, skin, { y: -0.36, z: 0.46, top: skinLit });
    m.box(0.66, 0.15, 0.10, '#1a0f1c', { y: -0.14, z: 0.71 });
    for (const s of [-1, 1]) {
      m.box(0.24, 0.13, 0.12, eye, { x: s * 0.25, y: 0.19, z: 0.68, rz: s * 0.25, glow: 2 });
      m.cone(0.10, 0.40, '#ffffff', { x: s * 0.29, y: -0.05, z: 0.74, seg: 6 });
    }
    for (let i = -2; i <= 2; i++) m.cone(0.14, 0.55, lit, { x: i * 0.18, y: -0.68 + Math.abs(i) * 0.06, z: 0.50, rx: PI - 0.2, seg: 5, top: fur });
  }, 0, 1.86, 0.98);
  const [hornL, hornR] = both((s) => part(head, (m) => m.horn(s * 0.52, 0.52, -0.05, 0.25, 1.9, 7, 0.85, 0.42, horn, { tip: '#7d5d3f' })));
  const arm = (s) => (m) => {
    m.ball(0.60, fur, { y: -0.02, seg: 11, rows: 7, dark: 0.2, top: lit });
    m.tube(0.50, 0.40, 1.10, fur, { y: -0.52, seg: 10, smooth: true, dark: 0.2, top: lit });
    fringe(m, -0.80, 0.42, 0.42, 9, 0.60, 0.19, fur, 0.4, 0, { top: lit });
    m.tube(0.44, 0.52, 0.95, fur, { y: -1.42, z: 0.12, rx: -0.12, seg: 10, smooth: true, dark: 0.3, top: lit });
    fringe(m, -1.62, 0.46, 0.46, 9, 0.42, 0.17, fur, 0.3, 0.16);
    m.ball(0.60, skin, { y: -2.05, z: 0.28, s: [1.02, 0.85, 1.08], seg: 10, rows: 7, top: skinLit });
    for (let i = -1; i <= 1; i++) m.cone(0.12, 0.48, horn, { x: i * 0.30, y: -2.12, z: 0.94, rx: PI / 2 + 0.25, seg: 6 });
  };
  const armL = part(body, arm(-1), -1.76, 1.66, 0.12), armR = part(body, arm(1), 1.76, 1.66, 0.12);
  return { body, torso, head, armL, armR, legs, hornL, hornR, tall: 4.2, low: 1.15, shine: 0.3 };
}

// ------------------------------------------------------------ the ice witch
function witch(root, cfg) {
  const q = cfg.dark, robe = q ? '#3a1052' : '#1d3f9c', robeLit = q ? '#a24ae0' : '#5fa0ff', ice = q ? '#e9b8ff' : '#a6e8ff', skin = '#cfe2ff', trim = q ? '#ffc24a' : '#f2fbff', eye = q ? '#ff62d8' : '#7df3ff', o = { seg: 5, top: '#ffffff' };
  const body = group(root, 0, 1.95, 0);
  const torso = part(body, (m) => {
    // a gown like a bell, with icicles along the hem
    m.tube(0.34, 1.28, 1.75, robe, { y: -0.50, seg: 14, dark: 0.35, top: robeLit });
    fringe(m, -1.34, 1.18, 1.18, 14, 0.72, 0.19, ice, 0.12, 0, { top: robeLit });
    circle(7, (a) => m.box(0.10, 1.72, 0.05, trim, { x: Math.sin(a) * 0.83, y: -0.52, z: Math.cos(a) * 0.83, base: null, ry: 0, rx: -Math.cos(a) * 0.5, rz: Math.sin(a) * 0.5 }));
    m.tube(0.50, 0.34, 0.86, robe, { y: 0.74, seg: 12, s: [1, 1, 0.82], dark: 0.2, top: robeLit });
    m.ring(0.36, 0.06, trim, { y: 0.36, rx: PI / 2, s: [1, 1, 1] });
    m.gem(0.18, eye, { y: 0.86, z: 0.44, s: [1, 1.5, 0.6], glow: 1.6 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.cone(0.17 - i * 0.015, 1.0 - i * 0.12, ice, { x: s * (0.50 + i * 0.17), y: 1.28 - i * 0.12, rz: -s * (0.35 + i * 0.36), ...o });
    // a fan of ice behind her head
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.7, l = 1.75 - Math.abs(i - 4) * 0.14; m.cone(0.17, l, ice, { x: Math.sin(a) * 0.95, y: 1.45 + Math.cos(a) * 0.88, z: -0.34, rz: -a, s: [1, 1, 0.5], dark: 0.35, ...o }); }
  });
  const head = part(body, (m) => {
    m.ball(0.44, '#f3f9ff', { y: 0.14, z: -0.10, s: [1.05, 1.05, 0.9], seg: 11, rows: 8, dark: 0.2 });
    m.ball(0.36, skin, { y: 0.10, z: 0.08, s: [0.92, 1.05, 0.9], seg: 11, rows: 8, dark: 0.15, top: '#ffffff' });
    for (const s of [-1, 1]) {
      m.box(0.15, 0.085, 0.08, eye, { x: s * 0.14, y: 0.13, z: 0.38, rz: s * 0.28, glow: 2 });
      for (let i = 0; i < 3; i++) m.cone(0.12, 1.25 - i * 0.2, '#e4f0ff', { x: s * (0.34 + i * 0.09), y: -0.38 + i * 0.05, z: 0.02 - i * 0.14, rx: PI, rz: s * (0.08 + i * 0.1), seg: 5 });
    }
    m.box(0.14, 0.035, 0.05, '#7a2a5a', { y: -0.09, z: 0.39 });
  }, 0, 1.36, 0.10);
  const crown = part(head, (m) => {
    m.tube(0.40, 0.37, 0.12, trim, { y: 0.42, seg: 12, glow: 1.05 });
    circle(9, (a, i) => m.cone(0.09, (i % 9 === 0 ? 0.95 : 0.62) - (i % 2) * 0.12, i % 2 ? trim : ice, { x: Math.sin(a) * 0.38, y: 0.72, z: Math.cos(a) * 0.38, rx: Math.cos(a) * 0.18, rz: -Math.sin(a) * 0.18, seg: 4, glow: 1.15 }));
  });
  const sleeve = (m) => {
    m.tube(0.17, 0.36, 1.05, robe, { y: -0.50, seg: 9, dark: 0.25, top: robeLit });
    fringe(m, -0.98, 0.32, 0.32, 8, 0.30, 0.09, ice, 0.15);
    m.ball(0.14, skin, { y: -1.10, seg: 8, rows: 6 });
  };
  const armL = part(body, (m) => { sleeve(m); for (let i = -1; i <= 1; i++) m.cone(0.035, 0.24, skin, { x: i * 0.07, y: -1.28, rx: PI, seg: 4 }); }, -0.62, 1.08, 0.06);
  const armR = part(body, (m) => {
    sleeve(m);
    m.tube(0.055, 0.055, 3.5, '#dfeefc', { y: -1.12, z: 0.55, rx: PI / 2, seg: 7, top: '#ffffff' });
    m.gem(0.30, eye, { y: -1.12, z: 2.55, s: [0.8, 0.8, 1.4], glow: 1.8 });
    circle(5, (a) => m.cone(0.09, 0.62, ice, { x: Math.sin(a) * 0.20, y: -1.12 + Math.cos(a) * 0.20, z: 2.40, rx: PI / 2 - Math.cos(a) * 0.4, rz: 0, ry: Math.sin(a) * 0.4, ...o }));
  }, 0.62, 1.08, 0.06);
  return { body, torso, head, armL, armR, legs: [], crown, tall: 4.9, low: 1.95, hover: true, shine: 0.5 };
}

// ------------------------------------------------------------ the frost dragon
function dragon(root) {
  const hide = '#343a92', lit = '#8fa0ff', deep = '#1b1d52', belly = '#cfe4ff', web = '#5a50c8', webLit = '#b7b2ff', ice = '#bdf0ff', eye = '#ffe05a', o = { dark: 0.3, top: lit };
  const body = group(root, 0, 2.0, 0);
  const torso = part(body, (m) => {
    m.ball(1.0, hide, { y: 0, z: 0.35, s: [1.10, 0.98, 1.25], seg: 15, rows: 10, ...o });
    m.ball(0.85, hide, { y: -0.12, z: -1.15, s: [1.02, 0.92, 1.25], seg: 13, rows: 9, ...o });
    for (let i = 0; i < 5; i++) m.box(1.15 - i * 0.10, 0.26, 0.42, belly, { y: -0.72 + i * 0.27, z: 1.08 + i * 0.14, rx: -0.85 + i * 0.18, dark: 0.15 });
    for (let i = 0; i < 7; i++) m.cone(0.20 - i * 0.012, 0.80 - i * 0.05, ice, { y: 1.12 - i * 0.09 - (i > 3 ? 0.08 * (i - 3) : 0), z: 0.95 - i * 0.50, rx: -0.5, seg: 4, top: '#ffffff' });
    for (const s of [-1, 1]) m.ball(0.52, hide, { x: s * 0.92, y: 0.36, z: 0.35, seg: 10, rows: 7, ...o });
  });
  const tail = part(body, (m) => {
    for (let i = 0; i < 9; i++) {
      const r = 0.56 - i * 0.052, z = -0.45 * i, x = Math.sin(i * 0.45) * 0.55, y = -0.12 * i + 0.012 * i * i;
      m.ball(r, hide, { x, y, z, s: [1, 0.95, 1.2], seg: 9, rows: 6, ...o });
      if (i % 2) m.cone(0.11, 0.42 - i * 0.02, ice, { x, y: y + r * 0.95, z, rx: -0.5, seg: 4, top: '#ffffff' });
    }
    m.cone(0.34, 0.95, ice, { x: Math.sin(4) * 0.4, y: -0.05, z: -4.35, rx: -PI / 2, s: [1, 1, 0.4], seg: 4, top: '#ffffff' });
  }, 0, -0.1, -2.1);
  const neck = part(body, (m) => {
    let y = 0, z = 0, a = 0.55;
    for (let i = 0; i < 5; i++) {
      const r = 0.60 - i * 0.045;
      m.ball(r, hide, { y, z, s: [0.92, 1, 1.05], seg: 11, rows: 7, ...o });
      m.box(r * 1.1, 0.26, 0.16, belly, { y: y - 0.10, z: z + r * 0.86, rx: a - 1.0, dark: 0.1 });
      m.cone(0.12, 0.48, ice, { y: y + r * 0.86, z: z - r * 0.55, rx: -0.8, seg: 4, top: '#ffffff' });
      y += Math.cos(a) * 0.44; z += Math.sin(a) * 0.44; a += 0.14;
    }
  }, 0, 0.45, 1.05);
  const throat = part(neck, (m) => { m.ball(0.55, '#8ff4ff', { y: 0.55, z: 0.62, s: [0.95, 1.15, 0.7], glow: 1.7 }); m.ball(0.38, '#e6ffff', { y: 0.55, z: 0.84, s: [0.9, 1.1, 0.6], glow: 1.8 }); });
  const head = group(neck, 0, 1.42, 1.42);
  part(head, (m) => {
    m.ball(0.56, hide, { y: 0.10, s: [0.95, 0.82, 1.10], seg: 12, rows: 8, ...o });
    m.tube(0.25, 0.42, 1.0, hide, { y: 0.06, z: 0.80, rx: PI / 2, seg: 7, s: [1.05, 1, 0.80], dark: 0.2, top: lit });
    m.box(0.36, 0.16, 0.24, lit, { y: 0.20, z: 1.18, rx: 0.2 });
    for (const s of [-1, 1]) {
      m.box(0.30, 0.15, 0.55, deep, { x: s * 0.32, y: 0.40, z: 0.34, rx: 0.12, rz: s * 0.35, top: lit });
      m.box(0.20, 0.13, 0.12, eye, { x: s * 0.36, y: 0.26, z: 0.52, rz: s * 0.3, ry: s * 0.4, glow: 2.1 });
      m.ball(0.06, '#0d0f2c', { x: s * 0.12, y: 0.24, z: 1.31, seg: 6, rows: 4 });
      for (let i = 0; i < 4; i++) m.cone(0.055, 0.22, '#ffffff', { x: s * (0.32 - i * 0.035), y: -0.16, z: 0.55 + i * 0.21, rx: PI, seg: 4 });
      for (let i = 0; i < 3; i++) m.cone(0.12, 0.62 - i * 0.12, ice, { x: s * (0.50 + i * 0.05), y: 0.02 - i * 0.17, z: -0.16, rx: -0.9, rz: -s * (1.05 + i * 0.2), seg: 4, top: '#ffffff' });
    }
  });
  const jaw = part(head, (m) => {
    m.box(0.50, 0.15, 1.05, hide, { y: -0.06, z: 0.52, dark: 0.2 });
    m.box(0.36, 0.05, 0.90, '#ff6a8a', { y: 0.03, z: 0.52 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.cone(0.05, 0.20, '#ffffff', { x: s * 0.20, y: 0.10, z: 0.45 + i * 0.24, seg: 4 });
    m.cone(0.12, 0.40, ice, { y: -0.18, z: 0.75, rx: PI - 0.5, seg: 4 });
  }, 0, -0.20, 0.10);
  const maw = part(head, (m) => m.ball(0.30, '#d9ffff', { y: -0.10, z: 0.85, s: [1, 0.8, 1.3], glow: 2 }));
  const [hornL, hornR] = both((s) => part(head, (m) => {
    let y = 0.42, z = -0.10, x = s * 0.30, a = -0.95;
    for (let i = 0; i < 6; i++) {
      const r = 0.17 - i * 0.026;
      m.tube(Math.max(0.015, r - 0.026), r, 0.40, i > 3 ? '#8fb4e6' : '#eaf4ff', { x, y, z, rx: a, rz: -s * 0.25, seg: 7, smooth: true });
      x += s * 0.10; y += Math.cos(a) * 0.34; z += Math.sin(a) * 0.34; a += 0.17;
    }
  }));
  // Each wing bends at the wrist, so it can fold.
  const wing = (s) => {
    const g = group(body, s * 0.85, 0.55, 0.05), at = ([x, y, z]) => [x * s, y, z];
    const bone = (m, a, b, r) => { const d = new T.Vector3(...b).sub(new T.Vector3(...a)), l = d.length(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); m.tube(r * 0.6, r, l, hide, { base: new T.Matrix4().compose(new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1)), seg: 6, top: lit }); };
    const wrist = [1.75, 1.05, -0.15], back = [1.45, -0.55, -1.65], root0 = [0.1, -0.35, -1.55];
    part(g, (m) => {
      bone(m, at([0, 0, 0]), at(wrist), 0.17);
      m.sheet([[0, 0, 0], wrist, back, [0.8, -0.35, -1.5], root0].map(at), web, { top: webLit });
      m.ball(0.17, lit, { x: s * wrist[0], y: wrist[1], z: wrist[2], seg: 7, rows: 5 });
      m.cone(0.09, 0.42, ice, { x: s * wrist[0], y: wrist[1] + 0.24, z: wrist[2] + 0.06, seg: 4, top: '#ffffff' });
    });
    const tip = group(g, s * wrist[0], wrist[1], wrist[2]);
    part(tip, (m) => {
      const f = [[2.45, 0.25, 0.35], [2.50, -0.55, -0.85], [1.55, -1.05, -1.75]].map(at), last = at([back[0] - wrist[0], back[1] - wrist[1], back[2] - wrist[2]]), dip = (p, q) => p.map((v, i) => (v + q[i]) * 0.44);
      for (const p of f) bone(m, [0, 0, 0], p, 0.09);
      m.sheet([[0, 0, 0], f[0], dip(f[0], f[1]), f[1], dip(f[1], f[2]), f[2], dip(f[2], last), last], web, { top: webLit });
    });
    return { g, tip };
  };
  const wings = both(wing);
  const limb = (front) => (m) => {
    m.ball(0.36, hide, { y: -0.18, s: [0.95, 1.2, 1], seg: 9, rows: 7, ...o });
    m.tube(0.24, 0.17, 0.95, hide, { y: -0.85, z: front ? 0.10 : -0.05, rx: front ? -0.2 : 0.2, seg: 8, top: lit });
    m.box(0.46, 0.18, 0.56, deep, { y: -1.36, z: 0.20, top: hide });
    for (let i = -1; i <= 1; i++) m.cone(0.08, 0.34, '#f0fbff', { x: i * 0.16, y: -1.38, z: 0.58, rx: PI / 2 + 0.15, seg: 5 });
  };
  const armL = part(body, limb(true), -0.92, -0.42, 1.0), armR = part(body, limb(true), 0.92, -0.42, 1.0);
  const legs = both((s) => part(root, limb(false), s * 0.90, 1.56, -1.25));
  return { body, torso, head, neck, tail, jaw, maw, throat, wings, armL, armR, legs, hornL, hornR, tall: 4.6, low: 2.0, wide: 1.5, shine: 0.45 };
}

// ------------------------------------------------------------ the war machine
function wagon(root, cfg) {
  const d = cfg.dark, iron = d ? '#2c3038' : '#3d353b', ironLit = d ? '#7b8595' : '#80757f', deep = '#17131a', red = d ? '#39414e' : '#9c1722', redLit = d ? '#8a96a8' : '#e8433f', trim = d ? '#c92530' : '#e7ab3c', fire = '#ffb03a', steel = '#c4ccd8';
  const body = group(root, 0, 0, 0);
  const torso = part(body, (m) => {
    m.box(8.8, 1.05, 3.1, iron, { y: 1.35, z: -0.75, dark: 0.45, top: ironLit });
    m.box(8.9, 1.20, 0.30, red, { y: 1.22, z: 0.95, rx: -0.38, dark: 0.35, top: redLit });
    for (let i = 0; i < 12; i++) m.ball(0.075, trim, { x: -4.1 + i * 0.745, y: 1.62, z: 0.95, seg: 6, rows: 4 });
    m.box(9.2, 0.42, 0.75, deep, { y: 0.45, z: 1.30, top: iron });
    for (let i = 0; i < 11; i++) m.cone(0.23, 1.0, steel, { x: -4.4 + i * 0.88, y: 0.46, z: 2.10, rx: PI / 2, seg: 6, dark: 0.3 });
    // two towers with battlements between the cannons
    for (const x of [-1.75, 1.75]) {
      m.box(1.0, 1.55, 1.6, iron, { x, y: 2.55, z: -0.75, dark: 0.35, top: ironLit });
      m.box(1.22, 0.18, 1.82, trim, { x, y: 3.30, z: -0.75 });
      for (const dx of [-0.42, 0, 0.42]) for (const dz of [-0.7, 0.7]) m.box(0.26, 0.34, 0.26, iron, { x: x + dx, y: 3.54, z: -0.75 + dz, top: ironLit });
      m.box(0.34, 0.60, 0.06, fire, { x, y: 2.55, z: 0.07, glow: 1.5 });
    }
    m.tube(1.30, 1.30, 3.3, d ? '#343944' : '#5a3029', { y: 3.15, z: -1.95, rx: PI / 2, seg: 18, smooth: true, top: d ? '#7f8a9c' : '#b0705a' });
    for (const z of [-3.2, -2.2, -1.2]) m.ring(1.32, 0.09, trim, { y: 3.15, z, seg: 22 });
    // banners at the back
    for (const s of [-1, 1]) { m.tube(0.06, 0.06, 3.4, deep, { x: s * 3.9, y: 3.4, z: -2.1, seg: 6 }); m.sheet([[s * 3.9, 5.0, -2.1], [s * 2.55, 4.85, -2.0], [s * 2.8, 4.35, -2.0], [s * 2.5, 3.85, -2.0], [s * 3.9, 3.75, -2.1]], '#d3202f', { top: '#ff5a4a' }); m.ball(0.14, trim, { x: s * 3.9, y: 5.12, z: -2.1, seg: 7, rows: 5 }); }
  });
  // The front of the furnace is a face. Its mouth is the door.
  const head = part(body, (m) => {
    m.tube(1.42, 1.34, 0.30, red, { rx: PI / 2, seg: 20, top: redLit });
    m.ring(1.38, 0.12, trim, { z: 0.14, seg: 26 });
    for (const s of [-1, 1]) {
      m.box(0.80, 0.24, 0.24, deep, { x: s * 0.52, y: 0.66, z: 0.24, rz: s * 0.34, top: iron });
      m.box(0.46, 0.25, 0.14, '#ffe26a', { x: s * 0.52, y: 0.38, z: 0.18, rz: s * 0.25, glow: 2 });
      m.horn(s * 1.05, 0.95, 0.0, 0.24, 1.5, 5, 0.9, -0.28, '#efe3cb', { tip: '#8b2a20' });
    }
    m.box(1.70, 0.86, 0.10, deep, { y: -0.52, z: 0.16 });
  }, 0, 3.15, -0.16);
  const core = part(head, (m) => { m.box(1.52, 0.70, 0.10, '#ff8a1f', { y: -0.52, z: 0.20, glow: 1.6 }); m.box(1.10, 0.42, 0.10, '#fff0a0', { y: -0.52, z: 0.23, glow: 1.8 }); });
  const jaw = part(head, (m) => {
    m.box(1.66, 0.80, 0.12, iron, { y: 0.40, top: ironLit });
    for (let i = -3; i <= 3; i++) { m.box(0.09, 0.80, 0.08, deep, { x: i * 0.22, y: 0.40, z: 0.08 }); m.cone(0.09, 0.24, steel, { x: i * 0.22, y: 0.84, z: 0.05, seg: 4 }); }
  }, 0, -0.92, 0.30);
  const guns = [-3.5, 0, 3.5].map((x) => {
    const g = group(body, x, 1.98, 0.35), tube = group(g, 0, 0.18, 0);
    part(g, (m) => { m.box(1.35, 0.55, 1.2, iron, { y: -0.12, dark: 0.3, top: ironLit }); for (const s of [-1, 1]) m.box(0.22, 0.85, 1.0, red, { x: s * 0.66, y: 0.12, top: redLit }); });
    part(tube, (m) => {
      m.ball(0.58, iron, { z: -0.35, seg: 12, rows: 8, top: ironLit });
      m.tube(0.40, 0.52, 1.7, iron, { z: 0.55, rx: PI / 2, seg: 14, smooth: true, top: ironLit });
      for (const z of [0.1, 0.75]) m.ring(0.49 - z * 0.06, 0.07, trim, { z, seg: 16 });
      m.tube(0.56, 0.44, 0.32, red, { z: 1.45, rx: PI / 2, seg: 14, top: redLit });
      m.tube(0.40, 0.40, 0.04, '#0c0709', { z: 1.62, rx: PI / 2, seg: 14 });
    });
    const lit = part(tube, (m) => m.ball(0.34, '#ffcf5a', { z: 1.62, s: [1, 1, 0.5], glow: 1.8 }));
    const plates = cfg.shutters ? both((s) => part(g, (m) => {
      m.box(0.78, 1.45, 0.18, iron, { x: s * 0.39, y: 0.20, top: ironLit });
      m.box(0.60, 0.16, 0.06, trim, { x: s * 0.39, y: 0.62, z: 0.10 });
      m.box(0.60, 0.16, 0.06, trim, { x: s * 0.39, y: -0.22, z: 0.10 });
      m.ball(0.09, steel, { x: s * 0.66, y: 0.20, z: 0.12, seg: 6, rows: 4 });
    }, 0, 0, 2.05)) : [];
    return { g, tube, lit, plates };
  });
  const wheel = (m) => {
    m.tube(0.92, 0.92, 0.46, deep, { rz: PI / 2, seg: 16, top: iron });
    m.tube(0.50, 0.50, 0.50, trim, { rz: PI / 2, seg: 10 });
    circle(8, (a) => m.cone(0.13, 0.32, steel, { y: Math.cos(a) * 1.0, z: Math.sin(a) * 1.0, rx: a, seg: 5 }));
  };
  const wheels = both((s) => [-1.9, 0.1].map((z) => part(body, wheel, s * 4.55, 0.92, z))).flat();
  const chimney = (m) => { m.tube(0.34, 0.40, 1.9, iron, { y: 0.9, seg: 10, dark: 0.4, top: ironLit }); m.tube(0.48, 0.36, 0.34, trim, { y: 1.95, seg: 10 }); m.tube(0.36, 0.36, 0.04, '#ff7a1f', { y: 2.13, seg: 10, glow: 1.6 }); };
  const stack = part(body, chimney, -0.78, 4.15, -2.7), stack2 = part(body, chimney, 0.78, 4.15, -2.7);
  return { body, torso, head, jaw, core, guns, wheels, stack, stack2, legs: [], tall: 4.7, low: 0, wide: 2.2 };
}

// ------------------------------------------------------------ the lava golem
function golem(root, cfg) {
  const d = cfg.dark, rock = d ? '#2a2438' : '#57464a', lit = d ? '#7a70a0' : '#a58c80', deep = d ? '#15111e' : '#2a1f22', lava = d ? '#ff3a24' : '#ff7a1a', hot = d ? '#ff8a5a' : '#ffd04a', o = { dark: 0.4, top: lit };
  const crack = (m, x, y, z, l, rz = 0, ry = 0, w = 0.09) => m.box(w, l, 0.12, lava, { x, y, z, rz, ry, glow: 1.55 });
  const body = group(root, 0, 1.15, 0);
  const legs = both((s) => part(root, (m) => {
    m.rock(0.62, rock, { y: -0.25, s: [1, 1.1, 1], ry: 0.5, ...o });
    m.ball(0.36, lava, { y: -0.62, seg: 8, rows: 5, glow: 1.4 });
    m.rock(0.60, rock, { y: -0.86, z: 0.14, s: [1.05, 0.62, 1.25], ry: 0.2, ...o });
  }, s * 0.78, 1.2, 0));
  const torso = part(body, (m) => {
    m.rock(1.12, rock, { y: 0.42, s: [1.15, 0.92, 0.95], ry: 0.4, ...o });
    m.rock(1.42, rock, { y: 1.62, z: -0.18, s: [1.34, 0.98, 0.90], rx: 0.3, ry: 0.2, ...o });
    m.rock(0.72, rock, { y: 2.62, z: -0.35, s: [1.5, 0.8, 1], rx: 0.6, ...o });
    for (const s of [-1, 1]) {
      m.rock(0.80, rock, { x: s * 1.62, y: 2.25, z: -0.05, s: [1.05, 0.88, 1], ry: s, rx: 0.3, ...o });
      for (let i = 0; i < 3; i++) m.cone(0.20 - i * 0.03, 0.75 - i * 0.1, deep, { x: s * (1.35 + i * 0.36), y: 2.95 - i * 0.18, z: -0.12, rz: -s * (0.15 + i * 0.35), seg: 5, top: lit });
      crack(m, s * 1.05, 0.55, 0.72, 0.8, s * 0.5, s * 0.6); crack(m, s * 1.55, 1.70, 0.72, 0.7, -s * 0.7, s * 0.7); crack(m, s * 0.42, 0.30, 1.0, 0.62, -s * 0.4);
      m.ball(0.20, hot, { x: s * 1.60, y: 2.86, z: 0.15, s: [1.6, 0.4, 1.3], seg: 7, rows: 4, glow: 1.6 });
    }
  });
  const core = part(body, (m) => { m.ball(0.66, lava, { seg: 12, rows: 9, glow: 1.6 }); m.ball(0.44, '#fff0a8', { z: 0.34, seg: 10, rows: 7, glow: 1.8 }); }, 0, 1.50, 0.78);
  const shells = both((s) => part(body, (m) => {
    m.rock(0.78, rock, { x: -s * 0.50, y: 0.05, z: 0.18, s: [0.92, 1.22, 0.42], ry: s * 0.2, ...o });
    m.rock(0.42, rock, { x: -s * 0.60, y: -0.66, z: 0.14, s: [1, 0.9, 0.6], ...o });
    crack(m, -s * 0.36, 0.12, 0.52, 0.9, s * 0.35); crack(m, -s * 0.72, -0.2, 0.46, 0.55, -s * 0.6);
  }, s * 1.02, 1.52, 0.92));
  const head = part(body, (m) => {
    m.rock(0.56, rock, { y: 0.10, s: [1.1, 0.88, 1], ry: 0.3, ...o });
    m.box(0.92, 0.22, 0.34, deep, { y: 0.26, z: 0.40, rx: 0.25, top: lit });
    m.rock(0.36, rock, { y: -0.30, z: 0.26, s: [1.25, 0.62, 1], ...o });
    for (const s of [-1, 1]) m.box(0.25, 0.13, 0.12, hot, { x: s * 0.23, y: 0.08, z: 0.52, rz: s * 0.25, glow: 2 });
    m.box(0.52, 0.07, 0.10, lava, { y: -0.16, z: 0.52, glow: 1.7 });
  }, 0, 2.62, 0.72);
  const arm = (s) => (m) => {
    m.rock(0.56, rock, { y: -0.40, s: [0.95, 1.1, 0.95], ry: s, ...o });
    m.ball(0.36, lava, { y: -0.92, seg: 9, rows: 6, glow: 1.4 });
    m.rock(0.74, rock, { y: -1.42, z: 0.10, s: [0.92, 1.05, 0.95], ry: 0.6, ...o });
    m.rock(0.74, rock, { y: -2.15, z: 0.24, s: [1.02, 0.85, 1.05], ry: 0.2, rx: 0.4, ...o });
    crack(m, 0.12, -1.45, 0.84, 0.75, 0.4); crack(m, -0.26, -2.1, 0.96, 0.5, -0.5);
    for (let i = -1; i <= 1; i++) m.rock(0.22, deep, { x: i * 0.36, y: -2.30, z: 0.94, top: lit });
  };
  const armL = part(body, arm(-1), -1.95, 1.95, 0.12), armR = part(body, arm(1), 1.95, 1.95, 0.12);
  // Rolled up, he is a ball of rock.
  const ball = part(root, (m) => {
    m.add(new T.IcosahedronGeometry(1.72, 1), rock, { dark: 0.35, top: lit });
    circle(9, (a, i) => { const b = (i % 3 - 1) * 0.7; m.rock(0.62, i % 2 ? rock : deep, { x: Math.cos(b) * Math.cos(a) * 1.4, y: Math.sin(b) * 1.4, z: Math.cos(b) * Math.sin(a) * 1.4, ry: i, top: lit }); m.box(0.12, 0.95, 0.12, lava, { x: Math.cos(a + 0.35) * 1.60, y: Math.sin(b + 0.5) * 0.7, z: Math.sin(a + 0.35) * 1.60, ry: -a, rz: 0.6, glow: 1.6 }); });
  }, 0, 1.75, 0);
  ball.visible = false;
  return { body, torso, head, armL, armR, legs, core, shells, ball, tall: 4.3, low: 1.15 };
}

// ------------------------------------------------------------ the fire titan
// Only his head, shoulders and hands are ever seen. The hands are not part of the head, so they can lie on the road.
function titan(root) {
  const rock = '#4b3436', lit = '#a87562', deep = '#22161a', lava = '#ff7a1a', hot = '#ffd84a', o = { dark: 0.4, top: lit };
  const crack = (m, x, y, z, l, rz = 0, ry = 0, w = 0.13) => m.box(w, l, 0.16, lava, { x, y, z, rz, ry, glow: 1.6 });
  const body = group(root, 0, 0, 0);
  const head = part(body, (m) => {
    m.rock(2.05, rock, { y: 2.75, z: -0.15, s: [1.12, 0.98, 0.95], ry: 0.3, ...o });
    for (const s of [-1, 1]) {
      m.rock(0.98, rock, { x: s * 1.42, y: 1.72, z: 0.75, s: [0.85, 1.15, 0.95], ry: s, ...o });
      m.box(1.75, 0.60, 1.0, deep, { x: s * 0.82, y: 3.02, z: 1.55, rx: 0.3, rz: s * 0.26, dark: 0.2, top: lit });
      m.box(0.82, 0.36, 0.30, hot, { x: s * 0.80, y: 2.46, z: 1.86, rz: s * 0.24, glow: 2.1 });
      m.horn(s * 1.55, 3.35, -0.25, 0.62, 3.6, 7, 1.25, -0.27, deep, { tip: lava });
      m.horn(s * 1.72, 2.35, -0.05, 0.40, 1.9, 5, 1.55, -0.30, deep, { tip: lava });
      crack(m, s * 1.72, 2.6, 1.10, 1.0, s * 0.4, s * 0.8); crack(m, s * 1.30, 1.55, 1.62, 0.8, -s * 0.5, s * 0.4);
      for (let i = 0; i < 3; i++) m.cone(0.15, 0.52, '#ffe9c4', { x: s * (0.32 + i * 0.40), y: 1.30, z: 1.78 - i * 0.22, rx: PI, seg: 5 });
    }
    m.rock(0.50, rock, { y: 2.12, z: 1.98, s: [0.9, 1.1, 0.8], ...o });
    m.box(2.5, 0.42, 0.9, rock, { y: 1.62, z: 1.42, dark: 0.3, top: lit });
    crack(m, 0, 3.55, 1.52, 0.9, 0.15);
    // a crown of flames
    circle(11, (a, i) => m.cone(0.30, 1.35 + (i % 3) * 0.35, '#ff5a14', { x: Math.sin(a) * 1.35, y: 4.55, z: -0.25 + Math.cos(a) * 1.1, rx: Math.cos(a) * 0.3, rz: -Math.sin(a) * 0.35, seg: 5, top: hot, glow: 1.5 }));
  });
  const maw = part(body, (m) => { m.box(2.2, 0.95, 0.8, lava, { y: 1.05, z: 1.05, glow: 1.6 }); m.box(1.5, 0.60, 0.5, '#fff0a8', { y: 1.02, z: 1.32, glow: 1.8 }); });
  const jaw = part(body, (m) => {
    m.box(2.9, 0.62, 1.7, rock, { y: -0.15, z: 0.75, ...o });
    m.rock(0.72, rock, { y: -0.42, z: 1.35, s: [1.5, 0.8, 0.9], ...o });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.cone(0.16, 0.58, '#ffe9c4', { x: s * (0.30 + i * 0.42), y: 0.36, z: 1.45 - i * 0.18, seg: 5 });
    crack(m, 0.5, -0.4, 1.95, 0.5, 0.6);
  }, 0, 0.72, 0.15);
  const bust = part(root, (m) => {
    m.rock(3.1, rock, { y: -3.4, z: -0.8, s: [1.35, 0.95, 0.75], ry: 0.3, ...o });
    for (const s of [-1, 1]) {
      m.rock(2.2, rock, { x: s * 4.0, y: -1.9, z: -0.9, s: [1.05, 0.85, 0.85], ry: s, ...o });
      for (let i = 0; i < 4; i++) m.cone(0.45, 1.7 - i * 0.2, deep, { x: s * (2.9 + i * 0.85), y: 0.15 - i * 0.28, z: -1.0, rz: -s * (0.1 + i * 0.28), seg: 5, top: lit });
      crack(m, s * 2.6, -2.6, 1.0, 2.2, s * 0.6, 0, 0.2); crack(m, s * 4.3, -1.9, 0.95, 1.6, -s * 0.5, 0, 0.2);
    }
    m.ball(1.1, lava, { y: -3.2, z: 1.2, s: [1, 1.2, 0.5], glow: 1.4 });
  });
  const neck = Array.from({ length: 4 }, (_, i) => part(root, (m) => m.rock(1.25 - i * 0.12, rock, { ry: i, ...o })));

  const loose = both((s) => {
    const g = new T.Group();
    g.userData.mat = root.userData.mat;
    const palm = group(g, 0, 0, 0);
    part(palm, (m) => {
      m.rock(1.12, rock, { y: 0.62, s: [1.20, 0.58, 1.08], ry: 0.2, ...o });
      m.rock(0.62, rock, { x: -s * 1.18, y: 0.48, z: 0.35, s: [1.15, 0.62, 0.8], ry: s * 0.6, ...o });
      m.rock(0.46, rock, { x: -s * 1.62, y: 0.38, z: 0.92, s: [0.8, 0.66, 1.2], ...o });
      m.cone(0.20, 0.55, '#ffe9c4', { x: -s * 1.72, y: 0.30, z: 1.50, rx: PI / 2 + 0.2, seg: 5 });
      crack(m, 0.25, 1.06, 0.25, 0.10, 0, 0, 1.1); crack(m, -0.35, 1.08, -0.25, 0.10, 0, 0.6, 0.9);
      m.ball(0.42, hot, { y: 1.02, z: -0.02, s: [1.1, 0.35, 1.1], seg: 9, rows: 5, glow: 1.6 });
    });
    const fingers = part(palm, (m) => {
      for (let i = 0; i < 4; i++) {
        const x = -0.93 + i * 0.62, l = i === 0 || i === 3 ? 0.85 : 1;
        m.rock(0.40, rock, { x, y: 0.10, z: 0.22, s: [0.82, 0.78, 1.15 * l], ry: 0.2, ...o });
        m.ball(0.20, lava, { x, y: 0.12, z: 0.62 * l, seg: 7, rows: 4, glow: 1.5 });
        m.rock(0.34, rock, { x, y: 0.02, z: 0.98 * l, s: [0.82, 0.74, 1.2 * l], ...o });
        m.cone(0.19, 0.55, '#ffe9c4', { x, y: -0.08, z: 1.48 * l, rx: PI / 2 + 0.25, seg: 5 });
      }
    }, 0, 0.55, 0.95);
    const links = Array.from({ length: 5 }, (_, i) => part(g, (m) => { m.rock(0.72 + i * 0.13, rock, { ry: i, rx: i * 0.5, ...o }); m.ball(0.60 + i * 0.11, lava, { x: 0.12, z: 0.3, seg: 7, rows: 5, glow: 1.4 }); }));
    return Object.assign(g, { palm, fingers, links });
  });
  return { body, torso: head, head, jaw, maw, bust, neck, hands: loose, loose, legs: [], tall: 5.0, low: 0, wide: 1.6, plain: true };
}

export const BUILD = { yeti, witch, dragon, wagon, golem, titan };
