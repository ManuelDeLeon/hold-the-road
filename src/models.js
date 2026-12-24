// Every character and prop, built from simple shapes. Soldiers are 1 unit tall and scaled when drawn.
// The horde faces +z (towards the squad) and the squad faces -z (up the road).
import * as T from './three.js';
import { Mesher, litMaterial, part } from './gl.js';
import { BUILD } from './models2.js';

const shadow = (m, r, z = 0) => m.tube(r, r, 0.01, '#120a0c', { y: 0.012, z, seg: 7 });

// ------------------------------------------------------------ the horde
// What it wears in each world. It stays red everywhere, because red means enemy.
export const OUTFIT = {
  storm: { leg: '#4d0d14', arm: '#7d121b', pad: '#d3242f', body: '#a8141f', chest: '#e8434a', head: '#e52b36', top: '#ff5a55', crest: '#6d0c15', eye: '#17080a', glow: 1 },
  frost: { leg: '#3b0d1c', arm: '#7d121b', pad: '#c01c2c', body: '#a11224', chest: '#d8343f', head: '#dc2433', top: '#ff544f', crest: '#dff1ff', eye: '#150a12', glow: 1, fur: '#eef4fb' },
  lava:  { leg: '#1d1216', arm: '#331a1e', pad: '#4a2026', body: '#7a1018', chest: '#2a171b', head: '#d41f28', top: '#ff5533', crest: '#241519', eye: '#ffc23a', glow: 1.5, horns: '#f0dcc0' },
};
export function grunt(p = OUTFIT.storm, keg = false) {
  const m = new Mesher();
  shadow(m, 0.40, 0.02);
  for (const s of [-1, 1]) {
    m.box(0.15, 0.34, 0.17, p.leg, { x: s * 0.13, y: 0.17, limb: s < 0 ? 1 : 2 });
    m.ball(0.155, p.pad, { x: s * 0.32, y: 0.62, seg: 6, rows: 4, dark: 0.35 });
    if (keg) m.tube(0.06, 0.07, 0.50, p.arm, { x: s * 0.34, y: 0.86, z: 0.02, rz: s * 0.12, seg: 5 });
    else m.tube(0.06, 0.07, 0.28, p.arm, { x: s * 0.36, y: 0.46, z: 0.07, rx: -0.4, seg: 5, limb: s < 0 ? 3 : 4 });
    if (p.horns && !keg) m.cone(0.05, 0.20, p.horns, { x: s * 0.22, y: 1.00, rz: -s * 0.7, seg: 5 });
  }
  m.tube(0.27, 0.23, 0.36, p.body, { y: 0.50, seg: 7, dark: 0.4 });
  m.box(0.30, 0.20, 0.05, p.chest, { y: 0.55, z: 0.25, rx: -0.12 });
  if (p.fur) m.tube(0.25, 0.33, 0.13, p.fur, { y: 0.68, seg: 8, dark: 0.25 });
  m.ball(0.25, p.head, { y: 0.83, seg: 9, rows: 6, dark: 0.45, top: p.top });
  m.box(0.30, 0.09, 0.06, p.eye, { y: 0.79, z: 0.22, glow: p.glow });
  if (keg) {
    // a barrel of powder held up high, with a lit fuse
    m.tube(0.31, 0.31, 0.62, '#8c2f12', { y: 1.36, rz: Math.PI / 2, seg: 10, top: '#ff9a2e', glow: 1.1 });
    for (const x of [-0.22, 0.22]) m.tube(0.325, 0.325, 0.07, '#1c1216', { x, y: 1.36, rz: Math.PI / 2, seg: 10 });
    m.tube(0.33, 0.33, 0.15, '#ffd23f', { y: 1.36, rz: Math.PI / 2, seg: 10, glow: 1.5 });
    m.ball(0.09, '#fff2b0', { y: 1.74, seg: 6, rows: 4, glow: 1.8 });
    return m.build();
  }
  m.box(0.06, 0.12, 0.40, p.crest, { y: 1.06, z: -0.02, rx: 0.12 });
  // a short sword held forward
  m.box(0.045, 0.40, 0.07, '#d9d2cf', { x: 0.38, y: 0.62, z: 0.32, rx: 0.75, limb: 4 });
  return m.build();
}

export function gruntFar(p = OUTFIT.storm) {
  const m = new Mesher();
  shadow(m, 0.40, 0.02);
  m.tube(0.40, 0.20, 0.42, p.body, { y: 0.46, seg: 6, dark: 0.45, top: p.fur || p.pad });
  m.ball(0.25, p.head, { y: 0.84, seg: 6, rows: 4, dark: 0.45, top: p.top });
  m.box(0.28, 0.10, 0.06, p.eye, { y: 0.79, z: 0.21, glow: p.glow });
  return m.build();
}

export function bearer() {
  const m = new Mesher();
  shadow(m, 0.44, 0.05);
  for (const s of [-1, 1]) {
    m.box(0.17, 0.34, 0.2, '#3b0a10', { x: s * 0.14, y: 0.17, limb: s < 0 ? 1 : 2 });
    m.ball(0.19, '#b81823', { x: s * 0.34, y: 0.66, seg: 7, rows: 5, dark: 0.35 });
    m.cone(0.055, 0.22, '#e9dcc3', { x: s * 0.21, y: 1.06, rz: -s * 0.75, seg: 5 });
  }
  m.tube(0.32, 0.27, 0.42, '#7f101a', { y: 0.52, seg: 8, dark: 0.4 });
  m.ball(0.25, '#c21c28', { y: 0.90, seg: 9, rows: 6, dark: 0.45, top: '#ee4a48' });
  m.box(0.32, 0.08, 0.06, '#ffcf4a', { y: 0.87, z: 0.21, glow: 1.25 });
  // tower shield
  m.box(0.74, 0.76, 0.09, '#6f7683', { y: 0.50, z: 0.40, rx: -0.10, dark: 0.35, top: '#a3abb8' });
  m.box(0.62, 0.64, 0.05, '#a31824', { y: 0.50, z: 0.45, rx: -0.10, dark: 0.3 });
  m.box(0.10, 0.66, 0.05, '#d7dbe2', { y: 0.50, z: 0.48, rx: -0.10 });
  m.box(0.56, 0.10, 0.05, '#d7dbe2', { y: 0.56, z: 0.475, rx: -0.10 });
  return m.build();
}

// ------------------------------------------------------------ the squad
// paint: the colour of its last upgrade, on the parts that stand out
function gun(m, weapon, limb, paint) {
  const o = { limb }, lit = (hex) => paint || hex;
  const dark = '#2b2f3a', steel = '#a3aebd';
  if (weapon === 'shotgun') {
    m.box(0.10, 0.12, 0.34, '#7a4a26', { x: 0.19, y: 0.60, z: -0.26, ...o });
    for (const s of [-1, 1]) m.tube(0.034, 0.034, 0.46, steel, { x: 0.19 + s * 0.04, y: 0.63, z: -0.60, rx: Math.PI / 2, seg: 6, ...o });
    m.box(0.12, 0.10, 0.10, lit('#ffb52e'), { x: 0.19, y: 0.63, z: -0.80, ...o });
  } else if (weapon === 'bouncer') {
    m.box(0.12, 0.13, 0.30, dark, { x: 0.19, y: 0.58, z: -0.24, ...o });
    m.tube(0.095, 0.095, 0.50, steel, { x: 0.19, y: 0.64, z: -0.52, rx: Math.PI / 2, seg: 9, ...o });
    m.tube(0.12, 0.12, 0.08, lit('#ff8a1f'), { x: 0.19, y: 0.64, z: -0.76, rx: Math.PI / 2, seg: 9, ...o });
    m.tube(0.10, 0.10, 0.14, '#3a3f4c', { x: 0.19, y: 0.55, z: -0.40, rx: Math.PI / 2, seg: 8, ...o });
  } else if (weapon === 'boomerang') {
    m.box(0.30, 0.05, 0.09, lit('#ffd23f'), { x: 0.20, y: 0.78, z: -0.36, ry: 0.55, ...o });
    m.box(0.30, 0.05, 0.09, lit('#ffb01f'), { x: 0.02, y: 0.78, z: -0.36, ry: -0.55, ...o });
  } else if (weapon === 'minigun') {
    m.box(0.17, 0.19, 0.28, dark, { x: 0.19, y: 0.58, z: -0.24, ...o });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; m.tube(0.027, 0.027, 0.60, steel, { x: 0.19 + Math.cos(a) * 0.065, y: 0.62 + Math.sin(a) * 0.065, z: -0.66, rx: Math.PI / 2, seg: 5, ...o }); }
    for (const z of [-0.50, -0.90]) m.tube(0.108, 0.108, 0.06, z < -0.6 ? lit('#ffcf3a') : '#3a3f4c', { x: 0.19, y: 0.62, z, rx: Math.PI / 2, seg: 9, ...o });
    m.tube(0.12, 0.12, 0.16, lit('#ff8a1f'), { x: 0.19, y: 0.45, z: -0.26, rz: Math.PI / 2, seg: 9, ...o });
  } else if (weapon === 'rocket') {
    m.tube(0.105, 0.105, 1.0, '#5c6675', { x: 0.27, y: 0.92, z: -0.20, rx: Math.PI / 2, seg: 9, top: '#a3aebd', ...o });
    m.tube(0.15, 0.105, 0.16, dark, { x: 0.27, y: 0.92, z: 0.36, rx: Math.PI / 2, seg: 9, ...o });
    m.cone(0.10, 0.24, lit('#ff5a1f'), { x: 0.27, y: 0.92, z: -0.80, rx: -Math.PI / 2, seg: 9, ...o });
    m.box(0.05, 0.14, 0.12, lit('#ffcf3a'), { x: 0.27, y: 1.06, z: -0.30, ...o });
  } else if (weapon === 'flame') {
    m.box(0.10, 0.13, 0.34, dark, { x: 0.19, y: 0.60, z: -0.28, ...o });
    m.tube(0.045, 0.045, 0.40, steel, { x: 0.19, y: 0.64, z: -0.60, rx: Math.PI / 2, seg: 6, ...o });
    m.tube(0.10, 0.06, 0.14, '#ff8a1f', { x: 0.19, y: 0.64, z: -0.82, rx: -Math.PI / 2, seg: 8, ...o });
    m.ball(0.07, '#ffd98a', { x: 0.19, y: 0.64, z: -0.93, seg: 6, rows: 4, glow: 1.6, ...o });
    for (const s of [-1, 1]) { m.tube(0.10, 0.10, 0.40, lit('#ff7a1f'), { x: s * 0.115, y: 0.66, z: 0.36, seg: 8, top: lit('#ffb35a') }); m.ball(0.10, '#ffcf3a', { x: s * 0.115, y: 0.87, z: 0.36, seg: 8, rows: 4 }); }
  } else if (weapon === 'arc') {
    m.box(0.11, 0.14, 0.34, dark, { x: 0.19, y: 0.60, z: -0.26, ...o });
    m.tube(0.04, 0.04, 0.44, steel, { x: 0.19, y: 0.64, z: -0.62, rx: Math.PI / 2, seg: 6, ...o });
    for (const z of [-0.48, -0.60, -0.72]) m.ring(0.09, 0.026, lit('#7df3ff'), { x: 0.19, y: 0.64, z, seg: 9, rows: 4, glow: 1.4, ...o });
    m.ball(0.085, '#d8fdff', { x: 0.19, y: 0.64, z: -0.88, seg: 7, rows: 5, glow: 1.7, ...o });
    m.ball(0.12, lit('#7df3ff'), { y: 0.86, z: 0.30, seg: 8, rows: 5, glow: 1.4 });
  } else {
    m.box(0.09, 0.13, 0.36, dark, { x: 0.19, y: 0.60, z: -0.28, ...o });
    m.box(0.13, 0.05, 0.22, steel, { x: 0.19, y: 0.69, z: -0.34, ...o });
    m.tube(0.048, 0.048, 0.52, steel, { x: 0.19, y: 0.64, z: -0.68, rx: Math.PI / 2, seg: 6, ...o });
    m.box(0.055, 0.17, 0.08, '#3a3f4c', { x: 0.19, y: 0.49, z: -0.32, rx: 0.25, ...o });
    m.box(0.12, 0.10, 0.12, lit('#ffcf3a'), { x: 0.19, y: 0.64, z: -0.92, ...o });
  }
}

export function soldier(weapon, hero = false, paint = null) {
  const m = new Mesher();
  const main = hero ? '#f4f1e8' : '#2c93f2', deep = hero ? '#c9571a' : '#1559b8', light = hero ? '#ffffff' : '#7cc6ff';
  shadow(m, 0.36);
  for (const s of [-1, 1]) {
    const leg = s < 0 ? 1 : 2;
    m.box(0.17, 0.24, 0.20, deep, { x: s * 0.14, y: 0.27, limb: leg });
    m.box(0.18, 0.16, 0.27, '#1d2940', { x: s * 0.14, y: 0.09, z: -0.03, limb: leg });
    m.ball(0.125, light, { x: s * 0.255, y: 0.745, seg: 8, rows: 5, s: [1.05, 0.85, 1.1], dark: 0.45 });
    m.tube(0.075, 0.07, 0.30, main, { x: s * 0.25, y: 0.62, z: -0.16, rx: 1.15, rz: s * -0.35, seg: 6 });
    m.ball(0.07, '#1d2940', { x: s * 0.13 + 0.03, y: 0.60, z: -0.30, seg: 6, rows: 4 });
  }
  m.tube(0.28, 0.21, 0.42, main, { y: 0.59, seg: 8, s: [1, 1, 0.84], dark: 0.35, rx: -0.10 });
  m.box(0.42, 0.07, 0.33, '#1d2940', { y: 0.41 });
  // backpack with a lit strip, the part of the soldier you see most
  m.box(0.30, 0.32, 0.16, deep, { y: 0.62, z: 0.22, rx: -0.10, top: hero ? '#ff8a3a' : '#2f7fe0' });
  m.box(paint ? 0.25 : 0.20, paint ? 0.13 : 0.05, 0.03, paint || (hero ? '#ffe28a' : '#c8f2ff'), { y: 0.70, z: 0.31, glow: 1.3 });
  m.ball(0.215, main, { y: 0.96, seg: 11, rows: 7, dark: 0.3, top: light });
  m.box(0.34, 0.11, 0.10, '#10203a', { y: 0.95, z: -0.16 });
  m.box(paint ? 0.10 : 0.07, 0.06, 0.34, paint || (hero ? '#ff7a1f' : '#1559b8'), { y: 1.16, z: 0.01, rx: -0.05, glow: paint ? 1.15 : 1 });
  if (hero) {
    m.tube(0.012, 0.018, 0.55, '#2b2f3a', { x: 0.13, y: 1.05, z: 0.26, seg: 5 });      // radio aerial
    m.ball(0.04, '#ff4a2e', { x: 0.13, y: 1.33, z: 0.26, seg: 6, rows: 4, glow: 1.5 });
    m.box(0.36, 0.30, 0.05, '#e4502a', { y: 0.40, z: 0.24, rx: 0.35 });                // short cape
  }
  gun(m, weapon, 0, paint);
  return m.build();
}

// ------------------------------------------------------------ props
export function bomb() {
  const m = new Mesher();
  m.ball(0.5, '#2c2f38', { y: 0.5, seg: 14, rows: 10, top: '#565c69' });
  m.tube(0.512, 0.512, 0.16, '#ff5a1f', { y: 0.5, seg: 16, smooth: true, open: true });
  m.tube(0.505, 0.512, 0.03, '#ffd23f', { y: 0.60, seg: 16, smooth: true, open: true });
  m.tube(0.512, 0.505, 0.03, '#ffd23f', { y: 0.40, seg: 16, smooth: true, open: true });
  m.tube(0.13, 0.16, 0.14, '#8b93a1', { y: 1.02, seg: 9 });
  m.tube(0.03, 0.03, 0.20, '#d9c7a0', { y: 1.16, x: 0.03, rz: -0.35, seg: 5 });
  return m.build();
}

export function grenade() {
  const m = new Mesher();
  m.ball(0.5, '#343a48', { y: 0.45, seg: 8, rows: 6, top: '#7a8294' });
  m.tube(0.51, 0.51, 0.22, '#ff8a1f', { y: 0.45, seg: 9, open: true, smooth: true });
  return m.build();
}

export function boomerang() {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    m.box(0.78, 0.10, 0.24, '#ffc52e', { x: s * 0.30, y: 0.45, z: -0.16, ry: s * 0.62, top: '#fff0a8' });
    m.box(0.20, 0.12, 0.26, '#e2491f', { x: s * 0.56, y: 0.45, z: 0.02, ry: s * 0.62 });
  }
  return m.build();
}

export function boulder() {
  const m = new Mesher();
  m.add(new T.DodecahedronGeometry(0.92, 0), '#6b5b56', { y: 0.72, s: [1.08, 0.95, 1], rx: 0.5, ry: 0.4, dark: 0.45, top: '#b3a299' });
  m.add(new T.DodecahedronGeometry(0.44, 0), '#5a4b48', { x: 0.72, y: 0.26, z: 0.34, rx: 1, dark: 0.4, top: '#998880' });
  m.add(new T.DodecahedronGeometry(0.36, 0), '#5a4b48', { x: -0.70, y: 0.22, z: 0.46, ry: 1, dark: 0.4, top: '#998880' });
  m.add(new T.DodecahedronGeometry(0.28, 0), '#5a4b48', { x: 0.05, y: 0.18, z: 0.92, ry: 2, dark: 0.4, top: '#998880' });
  return m.build();
}

// Splinters of road that a shockwave throws up.
export function spike() {
  const m = new Mesher();
  m.cone(0.34, 1.7, '#5b4a47', { y: 0.72, rx: 0.22, seg: 5, dark: 0.5, top: '#d8c3b4' });
  m.cone(0.22, 1.1, '#4d3f3d', { x: 0.28, y: 0.42, z: 0.12, rx: 0.35, rz: -0.35, seg: 5, dark: 0.5, top: '#b8a395' });
  m.cone(0.20, 0.9, '#4d3f3d', { x: -0.27, y: 0.36, z: 0.16, rx: 0.4, rz: 0.4, seg: 5, dark: 0.5, top: '#b8a395' });
  return m.build();
}

// The pole and turntable of a revolving door. The panel that turns is drawn separately.
export function turnstile() {
  const m = new Mesher();
  m.tube(1.16, 1.24, 0.12, '#6d737c', { y: 0.06, seg: 20, top: '#a7afba' });
  m.tube(1.02, 1.02, 0.03, '#33363f', { y: 0.13, seg: 20 });
  m.tube(0.075, 0.075, 1.62, '#c9d0da', { y: 0.88, seg: 8 });
  m.ball(0.15, '#f7c417', { y: 1.72, seg: 8, rows: 6 });
  return m.build();
}

// Ice that has grown round a gate.
export function iceBlock() {
  const m = new Mesher(), o = { seg: 5, dark: 0.35, top: '#ffffff' };
  for (const [x, h, r, z, lean] of [[-1.05, 1.15, 0.30, 0.10, 0.10], [-0.72, 0.62, 0.24, 0.34, 0.20], [1.04, 1.28, 0.30, 0.08, -0.08], [0.70, 0.55, 0.25, 0.36, -0.22], [-0.25, 0.40, 0.22, 0.42, 0.05], [0.24, 0.46, 0.22, 0.40, -0.06], [-1.22, 0.60, 0.22, 0.26, 0.35], [1.24, 0.66, 0.22, 0.24, -0.35]])
    m.cone(r, h, '#8fd2f2', { x, y: h / 2 - 0.04, z, rz: lean, ...o });
  for (const x of [-0.8, -0.35, 0.1, 0.55, 0.9]) m.cone(0.11, 0.30 + (x * x) * 0.2, '#c5ecfb', { x, y: 1.06, z: 0.12, rx: Math.PI, seg: 5 });
  m.box(2.3, 0.16, 0.20, '#eaf8ff', { y: 1.22, z: 0.02, top: '#ffffff' });
  return m.build();
}

// ------------------------------------------------------------ assists
export function cargo() {
  const m = new Mesher(), k = { smooth: true };
  m.tube(0.30, 0.62, 1.0, '#dfe6ee', { rx: -Math.PI / 2, z: -2.4, seg: 12, ...k });
  m.tube(0.62, 0.62, 3.2, '#dfe6ee', { rx: -Math.PI / 2, z: -0.3, seg: 12, ...k });
  m.tube(0.62, 0.22, 1.9, '#c9d2dc', { rx: -Math.PI / 2, z: 2.2, seg: 12, ...k });
  m.box(8.4, 0.12, 1.15, '#2c93f2', { y: 0.42, z: -0.5 });
  m.box(3.2, 0.10, 0.70, '#2c93f2', { y: 0.55, z: 2.7 });
  m.box(0.12, 1.2, 0.9, '#ff7a1f', { y: 1.05, z: 2.75, rx: -0.3 });
  for (const s of [-2.6, -1.4, 1.4, 2.6]) { m.tube(0.24, 0.20, 1.0, '#5b6472', { x: s, y: 0.30, z: -0.95, rx: Math.PI / 2, seg: 9 }); m.tube(0.62, 0.62, 0.03, '#aeb8c4', { x: s, y: 0.30, z: -1.5, rx: Math.PI / 2, seg: 12 }); }
  return m.build();
}
export function chute() {
  const m = new Mesher();
  for (let i = 0; i < 10; i++) m.add(new T.SphereGeometry(0.95, 3, 5, (i / 10) * Math.PI * 2, Math.PI / 5, 0, 1.25), i % 2 ? '#ffffff' : '#ff8a1f', { y: -0.05, s: [1, 0.78, 1], smooth: true, dark: 0.2 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; m.tube(0.012, 0.012, 1.2, '#e8e4da', { x: Math.cos(a) * 0.42, y: -0.28, z: Math.sin(a) * 0.42, rz: -Math.cos(a) * 0.72, rx: Math.sin(a) * 0.72, seg: 4 }); }
  return m.build();
}
export function turretStand() {
  const m = new Mesher();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.52; m.box(0.16, 0.12, 0.85, '#4a4f58', { x: Math.sin(a) * 0.42, y: 0.20, z: Math.cos(a) * 0.42, ry: a, rx: 0.38, top: '#8b93a1' }); m.tube(0.16, 0.19, 0.08, '#f7c417', { x: Math.sin(a) * 0.80, y: 0.04, z: Math.cos(a) * 0.80, seg: 9 }); }
  m.tube(0.20, 0.26, 0.42, '#33363f', { y: 0.45, seg: 10 });
  return m.build();
}
export function turretGun() {
  const m = new Mesher();
  m.box(0.62, 0.44, 0.72, '#2c93f2', { y: 0.86, z: 0.08, dark: 0.3, top: '#7cc6ff' });
  m.box(0.70, 0.12, 0.40, '#1559b8', { y: 0.86, z: 0.20 });
  m.box(0.24, 0.16, 0.10, '#c8f2ff', { y: 0.98, z: 0.46, glow: 1.4 });
  for (const s of [-1, 1]) {
    m.box(0.22, 0.34, 0.44, '#4a4f58', { x: s * 0.42, y: 0.84, z: 0.10, top: '#8b93a1' });
    m.tube(0.075, 0.075, 0.95, '#c9d0da', { x: s * 0.18, y: 0.90, z: -0.70, rx: Math.PI / 2, seg: 8 });
    m.tube(0.11, 0.11, 0.18, '#ffcf3a', { x: s * 0.18, y: 0.90, z: -1.14, rx: Math.PI / 2, seg: 8 });
  }
  return m.build();
}
// The front drum is a model of its own, so that it can turn. Its axle is 0.45 above the ground at size 1.
export function drum() {
  const m = new Mesher();
  m.tube(0.45, 0.45, 1.26, '#8b93a1', { y: 0.45, rz: Math.PI / 2, seg: 18 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; m.box(1.22, 0.05, 0.07, '#4a4f58', { y: 0.45 + Math.sin(a) * 0.45, z: Math.cos(a) * 0.45, rx: -a }); }
  for (const s of [-1, 1]) m.tube(0.36, 0.36, 0.03, '#f7c417', { x: s * 0.635, y: 0.45, rz: Math.PI / 2, seg: 14 });
  return m.build();
}
export function roller() {
  const m = new Mesher(), y0 = 0.10;
  m.box(1.70, 0.80, 2.1, '#2c93f2', { y: y0 + 1.00, z: 0.35, dark: 0.35, top: '#7cc6ff' });
  m.box(1.74, 0.16, 2.14, '#1c1a1f', { y: y0 + 0.62, z: 0.35 });
  for (let i = 0; i < 6; i++) m.box(0.17, 0.17, 0.05, '#f7c417', { x: -0.72 + i * 0.29, y: y0 + 0.62, z: 1.43 });
  m.box(1.40, 0.95, 0.95, '#1559b8', { y: y0 + 1.85, z: 0.75, top: '#2c93f2' });
  m.box(1.24, 0.50, 0.06, '#c8f2ff', { y: y0 + 1.95, z: 1.24, glow: 1.15 });
  m.box(1.60, 0.12, 1.20, '#ff8a1f', { y: y0 + 2.38, z: 0.75, top: '#ffb35a' });
  m.tube(0.10, 0.10, 0.75, '#4a4f58', { x: 0.60, y: y0 + 1.75, z: -0.30, seg: 8 });
  for (const s of [-1, 1]) {
    m.tube(0.62, 0.62, 0.34, '#23252c', { x: s * 0.92, y: 0.62, z: 1.05, rz: Math.PI / 2, seg: 14 });
    m.tube(0.28, 0.28, 0.36, '#f7c417', { x: s * 0.93, y: 0.62, z: 1.05, rz: Math.PI / 2, seg: 10 });
    m.box(0.14, 0.26, 1.75, '#f7c417', { x: s * 1.44, y: 0.95, z: -1.05, rx: 0.06 });
  }
  m.box(3.0, 0.22, 0.24, '#f7c417', { y: 1.06, z: -0.30 });
  m.ball(0.12, '#ff7a1f', { y: y0 + 2.52, z: 0.75, seg: 8, rows: 6, glow: 1.6 });
  return m.build();
}

export function jet() {
  const m = new Mesher(), k = { smooth: true };
  m.tube(0.16, 0.42, 1.5, '#dfe6ee', { rx: -Math.PI / 2, z: -1.6, seg: 10, ...k });
  m.tube(0.42, 0.36, 2.4, '#dfe6ee', { rx: -Math.PI / 2, z: 0.35, seg: 10, ...k });
  m.ball(0.30, '#1b3558', { y: 0.30, z: -0.75, s: [0.8, 0.8, 1.7] });
  for (const s of [-1, 1]) {
    m.box(2.0, 0.08, 0.85, '#2c93f2', { x: s * 1.2, z: 0.55, ry: -s * 0.42 });
    m.box(0.85, 0.07, 0.45, '#2c93f2', { x: s * 0.55, z: 1.55, ry: -s * 0.42 });
    m.tube(0.10, 0.10, 0.7, '#e4502a', { x: s * 1.35, y: -0.18, z: 0.6, rx: Math.PI / 2, seg: 7 });
  }
  m.box(0.08, 0.75, 0.6, '#ff7a1f', { y: 0.55, z: 1.45, rx: -0.35 });
  m.ball(0.26, '#ffd98a', { z: 1.62, s: [1, 1, 1.6], glow: 1.6 });
  return m.build();
}

// ------------------------------------------------------------ bosses
// Each boss is a few parts that boss animation turns: body, head, two arms, two legs. Horns and shields are parts
// of their own, so they can break off.
const PAINT = {
  red: { plate: '#c21a26', lit: '#f0444a', deep: '#6b0d16', iron: '#2d272e', steel: '#c4ccd8', trim: '#e7ab3c', eye: '#ffd24a' },
  dark: { plate: '#2f2b37', lit: '#5b5468', deep: '#17131b', iron: '#4a0f14', steel: '#8f97a8', trim: '#c92530', eye: '#ff4a2e' },
};

export function makeBossModel(cfg) {
  const root = new T.Group();
  root.userData.mat = litMaterial({ fine: true, uniforms: { uGloss: { value: 0.55 } } });
  const p = PAINT[cfg.dark ? 'dark' : 'red'];
  const parts = BUILD[cfg.look] ? BUILD[cfg.look](root, cfg) : cfg.look === 'bull' ? bull(root, p) : knight(root, p, cfg.look === 'warlord');
  parts.mat = root.userData.mat;
  parts.sink = 0;
  parts.root = root;
  return parts;
}

function knight(root, p, lord) {
  const body = new T.Group();
  body.userData.mat = root.userData.mat;
  body.position.y = 1.55;
  root.add(body);

  const legs = [-1, 1].map((s) => part(root, (m) => {
    m.tube(0.40, 0.34, 0.85, p.iron, { y: -0.35, seg: 8 });
    m.ball(0.34, p.plate, { y: -0.68, z: 0.18, s: [1, 0.9, 0.8], seg: 9, rows: 6, top: p.lit });
    m.tube(0.33, 0.42, 0.72, p.plate, { y: -1.05, seg: 8, dark: 0.35 });
    m.box(0.62, 0.30, 0.95, p.iron, { y: -1.42, z: 0.16 });
    m.box(0.56, 0.12, 0.30, p.trim, { y: -1.36, z: 0.56 });
  }, s * 0.55, 1.58, 0));

  const torso = part(body, (m) => {
    // skirt of plates
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      m.box(0.56, 0.92, 0.12, i % 2 ? p.plate : p.deep, { x: Math.sin(a) * 0.92, y: 0.05, z: Math.cos(a) * 0.80, ry: a, rx: -0.12, dark: 0.3 });
      if (i % 2) m.box(0.58, 0.10, 0.15, p.trim, { x: Math.sin(a) * 0.96, y: -0.38, z: Math.cos(a) * 0.84, ry: a });
    }
    m.tube(0.86, 0.80, 0.30, p.iron, { y: 0.55, seg: 12, smooth: true });
    m.box(0.42, 0.34, 0.16, p.trim, { y: 0.55, z: 0.80 });
    m.tube(1.12, 0.78, 1.15, p.plate, { y: 1.25, seg: 12, smooth: true, s: [1, 1, 0.82], dark: 0.35, top: p.lit });
    m.ball(0.62, p.lit, { x: -0.42, y: 1.45, z: 0.50, s: [0.9, 0.75, 0.6] });
    m.ball(0.62, p.lit, { x: 0.42, y: 1.45, z: 0.50, s: [0.9, 0.75, 0.6] });
    m.add(new T.OctahedronGeometry(0.24), p.trim, { y: 1.18, z: 0.94, s: [1, 1.5, 0.5], glow: 1.15 });
    m.tube(0.50, 0.66, 0.30, p.iron, { y: 1.90, seg: 10 });
    for (const s of [-1, 1]) {
      m.ball(0.66, p.plate, { x: s * 1.30, y: 1.72, s: [1.05, 0.82, 1], seg: 12, rows: 8, dark: 0.3, top: p.lit });
      m.ring(0.60, 0.075, p.trim, { x: s * 1.32, y: 1.55, rx: Math.PI / 2, rz: 0, ry: s * 0.18 });
      for (let i = 0; i < 3; i++) m.cone(0.12, 0.5, p.steel, { x: s * (1.25 + i * 0.22), y: 2.32 - i * 0.18, z: 0.0, rz: -s * (0.15 + i * 0.4), seg: 7 });
    }
    if (lord) {
      // cape, wide enough to read from behind the horde
      for (let i = 0; i < 7; i++) {
        const t = i / 6 - 0.5;
        m.box(0.46, 2.9, 0.09, i % 2 ? '#7d0d18' : '#9c1520', { x: t * 2.5, y: 0.35, z: -0.95 - Math.cos(t * 3) * 0.25, rx: 0.16, rz: t * 0.22, dark: 0.45 });
      }
    }
  });

  const head = part(body, (m) => {
    m.ball(0.50, p.plate, { y: 0.32, seg: 14, rows: 10, dark: 0.35, top: p.lit });
    m.tube(0.50, 0.40, 0.44, p.iron, { y: 0.10, z: 0.05, seg: 10 });
    m.box(0.62, 0.10, 0.14, p.eye, { y: 0.24, z: 0.46, glow: 1.7 });
    m.box(0.10, 0.50, 0.10, p.trim, { y: 0.16, z: 0.52 });
    if (lord) {
      for (let i = 0; i < 7; i++) {
        const a = (i / 6 - 0.5) * 2.4;
        m.cone(0.09, 0.42, p.trim, { x: Math.sin(a) * 0.46, y: 0.86, z: Math.cos(a) * 0.36, seg: 4, glow: 1.1 });
      }
    } else {
      for (let i = 0; i < 6; i++) m.box(0.13, 0.34 - Math.abs(i - 2) * 0.04, 0.20, i % 2 ? p.trim : p.lit, { y: 0.90 - Math.max(0, i - 2) * 0.13, z: 0.28 - i * 0.17, rx: -0.2 - i * 0.18 });
    }
  }, 0, 2.05, 0.05);
  const [hornL, hornR] = lord ? [-1, 1].map((s) => part(head, (m) => {
    let x = s * 0.40, y = 0.55, a = 0.9;
    for (let i = 0; i < 5; i++) {
      const r = 0.20 - i * 0.034;
      m.tube(r * 0.82, r, 0.40, i < 3 ? '#e9dcc3' : '#b08a5a', { x, y, rz: -s * a, seg: 8, smooth: true });
      x += s * Math.sin(a) * 0.35; y += Math.cos(a) * 0.35; a -= 0.33;
    }
  })) : [];

  const arm = (s) => (m) => {
    m.tube(0.27, 0.25, 0.85, p.iron, { y: -0.45, seg: 8 });
    m.tube(0.36, 0.28, 0.75, p.plate, { y: -1.10, z: 0.15, rx: -0.35, seg: 9, dark: 0.3, top: p.lit });
    m.ring(0.35, 0.06, p.trim, { y: -0.80, z: 0.04, rx: Math.PI / 2 - 0.35, seg: 12 });
    m.ball(0.32, p.iron, { y: -1.52, z: 0.32, seg: 9, rows: 6 });
  };
  const armL = part(body, arm(-1), -1.38, 1.68, 0);
  const shield = part(armL, (m) => {
    m.tube(1.42, 1.42, 0.14, p.deep, { rx: Math.PI / 2, seg: 26, smooth: false });
    m.tube(1.24, 1.30, 0.18, p.plate, { z: 0.05, rx: Math.PI / 2, seg: 26 });
    m.ring(1.36, 0.11, p.trim, { z: 0.08, seg: 28, rows: 6 });
    m.ball(0.44, p.steel, { z: 0.12, s: [1, 1, 0.65], top: '#ffffff' });
    for (let i = 0; i < 4; i++) m.box(0.20, 0.78, 0.09, p.lit, { x: Math.sin(i * Math.PI / 2 + 0.785) * 0.82, y: Math.cos(i * Math.PI / 2 + 0.785) * 0.82, z: 0.15, rz: -(i * Math.PI / 2 + 0.785) });
  }, 0, -1.05, 0.72);
  const armR = part(body, (m) => {
    arm(1)(m);
    const y = -1.52, L = lord ? 3.7 : 3.1;
    m.tube(0.09, 0.09, 0.85, p.deep, { y, z: 0.45, rx: Math.PI / 2, seg: 7 });
    m.ball(0.15, p.trim, { y, z: 0.02 });
    m.box(1.10, 0.18, 0.20, p.trim, { y, z: 0.92 });
    m.box(0.40, 0.08, L, p.steel, { y, z: 0.95 + L / 2, top: '#f2f6fb' });
    m.box(0.12, 0.12, L * 0.92, lord ? '#ffb23a' : '#8c96a8', { y, z: 0.95 + L * 0.46, glow: lord ? 1.35 : 1 });
    m.cone(0.283, 0.55, p.steel, { y, z: 0.95 + L + 0.27, rx: Math.PI / 2, seg: 4, s: [1, 1, 0.29], ry: 0 });
  }, 1.38, 1.68, 0);
  return { body, torso, head, armL, armR, legs, shield, hornL, hornR, tall: lord ? 5.4 : 4.7 };
}

function bull(root, p) {
  const body = new T.Group();
  body.userData.mat = root.userData.mat;
  body.position.y = 1.15;
  root.add(body);
  const hide = p.deep === '#17131b' ? '#3a3440' : '#7a1a1c', hideLit = p.deep === '#17131b' ? '#6a6075' : '#b8322f';

  const legs = [-1, 1].map((s) => part(root, (m) => {
    m.tube(0.52, 0.40, 0.75, hide, { y: -0.28, seg: 9, smooth: true, dark: 0.3 });
    m.tube(0.36, 0.50, 0.48, p.iron, { y: -0.78, seg: 8 });
    m.box(0.72, 0.26, 0.85, '#1b1416', { y: -1.03, z: 0.12 });
  }, s * 0.72, 1.18, -0.1));

  const torso = part(body, (m) => {
    m.ball(1.0, hide, { y: 0.45, z: -0.05, s: [1.15, 0.95, 0.95], seg: 14, rows: 10, dark: 0.35, top: hideLit });
    m.ball(1.0, hide, { y: 1.45, z: 0.20, s: [1.55, 1.08, 1.12], seg: 16, rows: 11, dark: 0.3, top: hideLit });
    m.tube(1.10, 1.02, 0.34, p.iron, { y: 0.15, seg: 14, smooth: true });
    m.box(0.60, 0.42, 0.18, p.trim, { y: 0.15, z: 1.0 });
    // iron harness across the back
    for (const s of [-1, 1]) {
      m.box(0.26, 2.3, 0.14, p.iron, { x: s * 0.45, y: 1.45, z: 1.28, rz: s * 0.35, rx: -0.15 });
      m.ball(0.82, p.plate, { x: s * 1.55, y: 1.95, z: 0.10, s: [1, 0.78, 1], seg: 13, rows: 8, dark: 0.3, top: p.lit });
      m.ring(0.74, 0.09, p.trim, { x: s * 1.55, y: 1.78, z: 0.10, rx: Math.PI / 2 });
      for (let i = 0; i < 4; i++) {
        const a = i * 1.3 - 1.9;
        m.cone(0.13, 0.62, p.steel, { x: s * 1.6 + Math.sin(a) * 0.38, y: 2.62 - Math.abs(Math.sin(a)) * 0.14, z: 0.1 + Math.cos(a) * 0.38, rz: -Math.sin(a) * 0.5, rx: Math.cos(a) * 0.5, seg: 7 });
      }
    }
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2;
      m.cone(0.24, 0.62, i % 2 ? '#2a1a18' : '#453028', { x: Math.sin(a) * 0.80, y: 2.28, z: 0.45 + Math.cos(a) * 0.62, rx: Math.cos(a) * 1.25, rz: -Math.sin(a) * 1.25, seg: 5 });
    }
  });

  const head = part(body, (m) => {
    m.ball(0.66, p.plate, { y: 0.12, z: 0.10, s: [1.0, 0.92, 1.05], seg: 13, rows: 9, dark: 0.3, top: p.lit });
    m.box(0.80, 0.55, 0.72, p.iron, { y: -0.22, z: 0.62, rx: 0.15 });
    m.box(0.92, 0.16, 0.30, p.trim, { y: 0.10, z: 0.62 });
    m.ring(0.21, 0.055, p.trim, { y: -0.50, z: 0.98, seg: 14 });
    for (const s of [-1, 1]) {
      m.box(0.24, 0.11, 0.12, p.eye, { x: s * 0.34, y: 0.02, z: 0.74, rz: s * 0.3, glow: 1.8 });
      m.tube(0.27, 0.30, 0.34, '#d9c8a6', { x: s * 0.52, y: 0.32, z: 0.05, rz: -s * 1.45, seg: 9, smooth: true });      // the stump that is left
    }
  }, 0, 1.75, 1.05);
  const [hornL, hornR] = [-1, 1].map((s) => part(head, (m) => {
    let x = s * 0.66, y = 0.36, z = 0.05, a = 1.45;
    for (let i = 0; i < 6; i++) {
      const r = 0.28 - i * 0.041;
      m.tube(r * 0.84, r, 0.46, i < 4 ? '#efe3cb' : '#8b2a20', { x, y, z, rz: -s * a, rx: 0.10 * i, seg: 9, smooth: true });
      x += s * Math.sin(a) * 0.40; y += Math.cos(a) * 0.40; z += 0.05 * i; a -= 0.36;
    }
  }));

  const arm = (s) => (m) => {
    m.tube(0.46, 0.36, 1.05, hide, { y: -0.50, seg: 10, smooth: true, dark: 0.25, top: hideLit });
    m.tube(0.44, 0.36, 0.85, p.iron, { y: -1.28, z: 0.12, seg: 9, rx: -0.15 });
    m.ring(0.43, 0.07, p.trim, { y: -0.92, z: 0.06, rx: Math.PI / 2, seg: 12 });
    m.ball(0.48, hide, { y: -1.82, z: 0.25, seg: 10, rows: 7, top: hideLit });
    for (let i = 0; i < 3; i++) m.cone(0.10, 0.30, p.steel, { x: (i - 1) * 0.26, y: -1.80, z: 0.74, rx: Math.PI / 2, seg: 6 });
  };
  const armL = part(body, arm(-1), -1.72, 1.65, 0.15), armR = part(body, arm(1), 1.72, 1.65, 0.15);
  return { body, torso, head, armL, armR, legs, hornL, hornR, tall: 4.0, bull: true };
}

// ------------------------------------------------------------ barriers
// A steel plate with hazard stripes along its edges, tilted towards the camera.
export function barrierPlate(w, h = 1.15) {
  const m = new Mesher(), t = 0.22;
  m.box(w, h, 0.30, '#7d848f', { dark: 0.25, top: '#9aa2ad' });
  m.box(w * 0.94, h - t * 2 - 0.08, 0.06, '#565d68', { z: 0.16, dark: 0.2 });
  const n = Math.round(w / 0.30);
  for (const y of [h / 2 - t / 2, -h / 2 + t / 2]) {
    m.box(w, t, 0.05, '#f7c417', { y, z: 0.165 });
    for (let i = 0; i < n; i += 2) {
      // slanted black bars
      const g = new T.BufferGeometry(), x0 = -w / 2 + (i / n) * w, x1 = x0 + w / n, k = 0.13;
      const a = Math.max(-w / 2, x0), b = Math.min(w / 2, x1), c = Math.min(w / 2, a + k), d = Math.min(w / 2, b + k), y0 = y - t / 2, y1 = y + t / 2;
      g.setAttribute('position', new T.Float32BufferAttribute([a, y0, 0, b, y0, 0, d, y1, 0, a, y0, 0, d, y1, 0, c, y1, 0], 3));
      g.computeVertexNormals();
      m.add(g, '#1c1a1f', { z: 0.196 });
    }
  }
  for (const s of [-1, 1]) for (const y of [0.18, -0.18]) m.ball(0.05, '#c3cad4', { x: s * (w / 2 - 0.16), y, z: 0.19, seg: 6, rows: 4 });
  return m.build();
}

export function lamp() {
  const m = new Mesher();
  m.ball(0.17, '#ffffff', { seg: 10, rows: 7, glow: 1 });
  return m.build();
}
