// The gates that come down the side lanes. A level writes a stream as a string, with one letter for each gate:
//   +  more soldiers               -  fewer soldiers: get out of its way
//   x  twice as many               /  half as many
//   r  rapid fire for a while      .  a gap
//   o  a revolving door with + and -    O  one with x and /    3  one with three sides: +, - and rapid fire
//   n  a number that starts below zero and climbs while you shoot it
//   i  a + frozen in ice, worth nothing until you have shot the ice away
import { ROAD, RANK } from './data.js';

export const FLOW = 3.4;        // how fast a stream comes down the road
const SIGHT = 24;               // a gate gets its numbers here, from the size your squad has by then
export const STAY = 1.6;        // a revolving door shows a side this long
export const TURN = 0.26;       // how long the turn itself takes
export const REACH = 1.5;       // how far to the side of a gate you can be and still walk through it
const RAPID = 6;                // seconds of rapid fire

// How far a door travels from one turn to the next, and where it turns for the last time: once as it comes out of its lane
// and once more halfway down the open road. So you can step forward to meet one side of it, or wait for the other.
const pace = (g) => { const v = g.v || FLOW; return [v * STAY, ROAD.wall + 0.1 - v * STAY]; };
// How many turns it still has ahead of it at y, and the side it shows there.
const turnsAt = (g, y) => { const [gap, last] = pace(g); return Math.max(0, Math.ceil((y - last) / gap)); };
const sideAt = (g, y) => (g.odd + turnsAt(g, y)) % g.sides.length;

// A door that touches the squad stands still. So where you can choose your moment, what you see as you meet is what you get.
const touch = (s) => Math.max(1.1, s.radius * 0.82 + 0.3);
const held = (g, s) => Math.abs(s.x - g.x) < REACH && g.y - s.y < touch(s) && g.y - s.y > -1.8;
// Seconds until it turns again, or null if it will not.
export function untilTurn(g, s) {
  const n = turnsAt(g, g.y), [gap, last] = pace(g);
  if (held(g, s)) return null;
  if (sideAt(g, g.y) !== g.side) return 0;             // it turns in the next step
  return n ? (g.y - last - (n - 1) * gap) / (g.v || FLOW) : null;
}
// What a door will show when it gets to a squad that waits for it in this row.
export const faceAt = (g, row, s) => (g.odd === undefined || !g.faces ? faceOf(g) : g.faces[sideAt(g, row + touch(s))]);

const round = (v) => Math.max(1, v > 100 ? Math.round(v / 10) * 10 : v > 20 ? Math.round(v / 5) * 5 : Math.round(v));

const FACE = {
  '+': (seg) => ({ val: seg.val }),
  '-': (seg, s) => ({ val: -round(s.n * (seg.bad ?? 0.14)) }),
  x: () => ({ mul: 2 }),
  '/': () => ({ mul: 0.5 }),
  r: () => ({ rapid: RAPID }),
};
const SIDES = { o: '+-', O: 'x/', 3: '+-r' };
const ROOM = { o: 3.6, O: 3.6, 3: 3.6, n: 6.5, i: 3.4, x: 3, '/': 3, r: 2.6 };      // how much of the lane each one takes up, if not 2.1

export const roomFor = (seg, i) => ROOM[letter(seg, i)] || 2.1;
// Only one door in a stream can double your squad. When its turn comes round again it is a door with + and -.
const letter = (seg, i) => {
  const k = seg.run ? seg.run[i % seg.run.length] : '+';
  return k === 'O' && i >= seg.run.length ? 'o' : k;
};

// Doors take turns, wherever they are in the stream: at your row the first one ends on its first side, the next on its
// second, and so on. A door that can double your squad has to come first, or it ends on the side that halves it.
const doors = (run) => [...run].filter((k) => SIDES[k]).length;
const turnOf = (run, i) => Math.floor(i / run.length) * doors(run) + doors(run.slice(0, i % run.length));

// The i-th gate of a stream, or nothing for a gap.
export function makeGate(seg, i, x, y, more) {
  const k = letter(seg, i);
  if (k === '.') return null;
  const g = { x, y, v: FLOW, seg, k, side: 0, sides: SIDES[k] || (k === 'n' || k === 'i' ? '+' : k), val: seg.val, ...more };
  if (SIDES[k]) g.odd = turnOf(seg.run, i) + (seg.turn || 0);
  return g;
}

// Called for every gate on every tick, before it moves.
export function stepGate(g, s) {
  if (!g.faces) {
    if (g.y > SIGHT && g.v) return;
    g.faces = [...g.sides].map((c) => FACE[c](g.seg || g, s));
    if (g.k === 'n') {
      g.val = g.low = g.faces[0].val = -round(s.n * 0.16);
      g.max = g.seg.val;
      g.per = (s.hpFront * 210) / (g.max - g.val);        // damage for each step up
    } else if (g.k === 'i') g.ice = g.full = s.hpFront * 120;
  }
  if (g.sides.length > 1 && !held(g, s)) {
    const side = sideAt(g, g.y, s);
    if (side !== g.side) { g.side = side; g.turned = s.time; if (g.y < 16) s.fx.flip?.(g); }
  }
  g.val = g.faces[g.side].val ?? 0;
}

// What the squad gets from walking through it: a face, or null while it is frozen shut.
export const faceOf = (g) => (g.ice > 0 ? null : g.faces ? g.faces[g.side] : { val: g.val });
export const isBad = (f) => !!f && (f.val < 0 || f.mul < 1);

// Shots stop at a gate that can still be changed. Returns true if it did something.
export function shootGate(g, dmg, s) {
  if (g.ice > 0) {
    g.ice -= dmg;
    if (g.ice <= 0) { g.ice = 0; s.fx.thaw?.(g); } else s.fx.gateHit?.(g);
    return true;
  }
  if (g.k !== 'n' || !g.faces || g.val >= g.max) return false;
  const before = g.val, f = g.faces[0];
  g.sum = Math.min(g.max, (g.sum ?? f.val) + dmg / g.per);
  f.val = g.val = Math.floor(g.sum);
  if (!f.val) f.val = g.val = before < 0 ? 1 : 0;         // a gate that says 0 would look broken
  if (g.val !== before) s.fx.gateHit?.(g, before < 0 && g.val > 0);
  return true;
}

// The health of the enemies that are close to the squad now. New ones, far up the road, are already tougher.
export const frontRank = (s) => Math.max(0, s.ri - (ROAD.far - ROAD.wall) / RANK.dy);
