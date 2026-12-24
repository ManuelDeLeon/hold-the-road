// Things on the road that can hurt the squad in a boss fight: marked strikes, shockwaves and thrown weapons.
// Each kind has a `step`, which returns true once it is over, and a `when`, which makes a test for a place on the road
// (x sideways, y up the road): in how many seconds it is struck there, or NEVER. The test bot dodges by `when`.
import { ROAD } from './data.js';

export const NEVER = Infinity;
const EDGE = ROAD.half + 0.6;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// The stretches of a row that lie outside the gaps.
export const outside = (gaps) => {
  const out = [];
  let at = -EDGE;
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) { if (a > at) out.push([at, a]); at = Math.max(at, b); }
  if (at < EDGE) out.push([at, EDGE]);
  return out;
};

// A smooth curve through [seconds, x, y] points.
export function along(pts, t) {
  let i = 0;
  while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
  const p1 = pts[i], p2 = pts[i + 1], p0 = pts[i - 1] || p1, p3 = pts[i + 2] || p2, f = clamp((t - p1[0]) / (p2[0] - p1[0]), 0, 1);
  const at = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f * f * f);
  return [at(1), at(2)];
}

// ------------------------------------------------------------ shapes on the road
// A rectangle: from x - hw to x + hw, and from row y0 to row y1. Without y0 it runs down to the squad and past it.
const box = (h) => (x, y) => Math.abs(x - h.x) < h.hw && y > (h.y0 ?? -99) && y < (h.y1 ?? 99);
const circle = (h) => (x, y) => (x - h.x) ** 2 + (y - h.y) ** 2 < h.r * h.r;
// Everything within hw of the line from [x0, y0] to [x1, y1].
const line = ({ x0, y0, x1, y1, hw }) => {
  const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy;
  return (x, y) => { const k = clamp(((x - x0) * dx + (y - y0) * dy) / len, 0, 1); return (x - x0 - dx * k) ** 2 + (y - y0 - dy * k) ** 2 < hw * hw; };
};
const SHAPES = { strip: box, band: box, spot: circle, leg: line, refuge: (h) => { const safe = circle(h); return (x, y) => !safe(x, y); } };
export const inside = (h) => SHAPES[h.kind](h);

// ------------------------------------------------------------ how they strike
const BODY = ['charge', 'sword', 'cleave', 'plunge', 'shadow', 'claw', 'dive', 'fist', 'slap', 'hand', 'ram'];      // blows he deals in person

// He hurts himself on the shield dome.
function bump(h, s) {
  if (!s.dome || h.bumped || !(h.part > 0.1) || !BODY.includes(h.look)) return;
  h.bumped = true;
  s.boss.vul ||= s.boss.idle;            // even if nothing could touch him on the way
  s.boss.struck({ worth: 0.03, daze: 1.6 });
}

// The strike lands. `part` is how much of the squad was standing in it, from 0 to 1.
function land(h, s, hits) {
  h.part = s.strike(hits, h.share);
  s.fx.land?.(h, h.part);
  h.then?.(h.part);
  bump(h, s);
  return true;
}
// Something that moves hits each soldier once, at the moment it gets to him.
function pass(h, s, hits) {
  const was = h.was;
  h.was = hits;
  h.part = (h.part || 0) + s.strike(was ? (x, y) => hits(x, y) && !was(x, y) : hits, h.share, true);
  bump(h, s);
}
// Everything in a marked shape is struck at the same moment.
const timed = {
  when: (h) => { const hits = inside(h), left = h.dur - h.t; return (x, y) => (hits(x, y) ? left : NEVER); },
  step: (h, s) => h.t >= h.dur && land(h, s, inside(h)),
};
// It lies on the road for a while and costs a few soldiers for as long as you stand in it.
const lasting = (from, till) => ({
  when: (h) => { const hits = box(h), left = Math.max(0, from - h.t); return (x, y) => (hits(x, y) ? left : NEVER); },
  step(h, s, dt) { if (h.t > from && h.t < h.dur - till) s.strike(box(h), h.share * dt, true); return h.t >= h.dur; },
});
const harmless = () => () => NEVER;
// How big a snowball will be when it gets to row y, if nobody shoots at it.
export const sizeAt = (h, y) => lerp(h.small, h.wide, Math.min(1, h.hp / h.cap + (h.grow * Math.max(0, h.y - y)) / h.v));

export const HAZARDS = {
  strip: timed,         // a marked strip along the road
  band: timed,          // a marked rectangle, such as half of the road from wall to wall
  spot: timed,          // a marked circle, where something comes down
  leg: timed,           // a straight run from one place to another
  refuge: timed,        // the whole road, except for one circle

  // A wall that rolls down the road, with gaps to slip through.
  wave: {
    when: (h) => (x, y) => (h.hit || h.gaps.some(([a, b]) => x > a && x < b) ? NEVER : Math.max(0, h.aim - h.t) + Math.max(0, h.y - y - 0.4) / h.v),
    step(h, s, dt) {
      if (h.t < h.aim) return false;
      h.y -= h.v * dt;
      if (!h.hit && h.y - s.y <= 0.4) { h.hit = true; land(h, s, (x) => !h.gaps.some(([a, b]) => x > a && x < b)); }
      return h.y < -7;
    },
  },

  // Something thrown that flies along a curve and hits whoever it touches.
  disc: {
    when(h) {
      const end = h.pts[h.pts.length - 1][0], t = h.t - h.aim, spots = [];
      for (let q = Math.max(0, t); q < end; q += 0.05) spots.push([q - t, ...along(h.pts, q)]);
      return (x, y) => spots.find(([, u, v]) => (x - u) ** 2 + (y - v) ** 2 < h.hw * h.hw)?.[0] ?? NEVER;
    },
    step(h, s) {
      const t = h.t - h.aim;
      if (t < 0) return false;
      [h.x, h.y] = along(h.pts, t);
      const { x, y, hw } = h;
      pass(h, s, circle({ x, y, r: hw }));
      return t >= h.pts[h.pts.length - 1][0];
    },
  },

  // Someone, or a blade, breath or beam, that goes across the road once, after a warning. It covers the rows from y0 to y1.
  sweep: {
    when(h) {
      const dir = Math.sign(h.to - h.from) || 1, len = Math.abs(h.to - h.from), hits = box({ ...h, x: (h.from + h.to) / 2, hw: len / 2 + h.hw });
      return (x, y) => (hits(x, y) ? Math.max(0, h.aim - h.t + (h.dur * clamp((x - h.from) * dir - h.hw, 0, len)) / len) : NEVER);
    },
    step(h, s) {
      const f = (h.t - h.aim) / h.dur;
      if (f < 0) return false;
      h.x = lerp(h.from, h.to, Math.min(1, f));
      pass(h, s, box({ ...h }));
      return f >= 1;
    },
  },

  // A great bomb. Shoot its number down and it flies back at the boss.
  ball: {
    when: (h) => (x, y) => (h.back || Math.abs(x - (h.k < 1 ? h.x1 : h.x)) > h.r ? NEVER : (1 - h.k) * 0.6 + Math.max(0, (h.k < 1 ? h.y1 : h.y) - y - 0.7) / h.v),
    step(h, s, dt) {
      const b = s.boss;
      if (h.back) {
        h.k += dt / 0.55;
        const k = Math.min(1, h.k);
        h.x = lerp(h.x0, b.x, k); h.y = lerp(h.y0, b.y - 0.6, k); h.z = Math.sin(k * Math.PI) * 3.4 + k * 1.4;
        if (k < 1) return false;
        b.struck(h);
        return true;
      }
      if (h.k < 1) {                         // in the air, on its way down from his hand
        h.k = Math.min(1, h.k + dt / 0.6);
        h.x = lerp(h.x0, h.x1, h.k); h.y = lerp(h.y0, h.y1, h.k); h.z = (1 - h.k) * 2.6 + Math.sin(h.k * Math.PI) * 2.4;
        return false;
      }
      h.y -= h.v * dt;
      h.flash = Math.max(0, h.flash - dt * 7);
      return h.y - s.y <= 0.7 && land(h, s, circle(h));
    },
  },

  burn: lasting(0.4, 0),                 // fire left on the road
  pit: lasting(0.25, 0.3),               // a hole in the road: whoever stands over it falls

  // A snowball that picks up snow as it rolls: small near whoever pushed it, and huge at the lower end of the road.
  // Shots wear it down again. It rolls on until it meets somebody.
  snowball: {
    when: (h) => (x, y) => (h.y - y > -0.5 && Math.abs(x - h.x1) < sizeAt(h, y) ? Math.max(0, h.y - y - 0.6) / h.v : NEVER),
    step(h, s, dt) {
      h.y -= h.v * dt;
      h.x += clamp(h.x1 - h.x, -5 * dt, 5 * dt);
      h.hp = Math.min(h.cap, h.hp + h.cap * h.grow * dt);
      h.flash = Math.max(0, (h.flash || 0) - dt * 7);
      h.r = sizeAt(h, h.y);
      if (h.y - s.y > 0.6 || h.y - s.y < -1.5 || s.strike(circle(h), 0) < 0.04) return h.y < -10;
      h.share *= 0.35 + (0.65 * h.hp) / h.cap;
      return land(h, s, circle(h));
    },
  },

  // A block of ice that stops shots until they have broken it.
  block: { when: harmless, step(h, s, dt) { h.flash = Math.max(0, (h.flash || 0) - dt * 7); return h.t >= h.dur; } },

  // A steam vent. It glows, then it blows, over and over. It only bothers a golem.
  vent: {
    when: harmless,
    step(h, s) {
      const c = (h.t + h.off) % h.every, cold = h.t < (h.cold || 0), on = !cold && h.t > 1 && c < 0.6;
      h.heat = cold ? 0 : clamp(1 - (h.every - c) / 1.5, 0, 1);
      if (on && !h.blow) s.fx.vent?.(h);
      h.blow = on;
      return h.t >= h.dur;
    },
  },

  // A boulder that stays where it fell. It stops shots, and a charging bull.
  rock: { when: harmless, step: (h) => h.t >= h.dur },
};
