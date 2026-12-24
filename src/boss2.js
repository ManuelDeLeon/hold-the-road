// The moves of the bosses of Worlds 2 and 3. They work like the ones in boss.js.
import { ROAD } from './data.js';
import { HOLD, CROWD, RUN, PLAIN, clamp, lerp, ease } from './bosskit.js';

const THREE = [-3.5, 0, 3.5];        // one place in each lane
const side = (s) => (s.x < 0 ? -1 : 1);
const settled = function* (h) { while (h.part === undefined && !h.gone) yield; };
// Where the squad will be in a moment, if it keeps going.
const ahead = (s, k = 0.2) => [clamp(s.x + clamp(s.vx * k, -1.2, 1.2), -4, 4), s.y + clamp(s.vy * k, -1.2, 1.2)];
// Moves a mark along with the squad's row. It covers `half` a row to each side.
const follow = (b, h, half) => { const s = b.sim; h.y0 += clamp(s.y - half - h.y0, -8 * b.dt, 8 * b.dt); h.y1 = h.y0 + half * 2; };
// Spends the time until a mark strikes. It follows the squad's row for the first part of it, and then it is set.
const track = (b, h, half) => (f) => { if (f < 0.4) follow(b, h, half); else b.commit(h); };

// How a boss arrives, if he does not simply drop out of the sky.
export const ENTRY = {
  // Rolls down the road, over his own men.
  *drive(b) {
    const s = b.sim;
    b.z = 0;
    b.y = 46;
    yield* b.act('drive', 2.4, (f) => { b.y = lerp(46, b.home, 1 - (1 - f) * (1 - f)); s.flatten(0, b.y - 1.6, 3); });
    s.openArena(b.home);
  },
  // Comes in low over your heads, turns, and lands.
  *swoop(b) {
    b.y = -12;
    b.z = 9;
    yield* b.act('flyby', 1.5, (f) => { b.y = lerp(-12, 40, f); b.z = 7 + 5 * f; });
    yield* b.act('land', 0.9, (f) => { b.y = lerp(26, b.home, ease(f)); b.z = 10 * (1 - f * f); });
    b.z = 0;
    b.sim.openArena(b.home);
  },
  // Climbs out of the lava and tears away the road behind him.
  *rise(b) {
    b.y = b.home;
    b.sim.fx.tear?.(b.home);
    b.sim.openArena(b.home - 3, b.home - 2);
    yield* b.act('rise', 2.2, (f) => { b.z = lerp(-12, b.cfg.high, ease(f)); });
  },
};

// What a boss needs before a phase of his can begin.
export const SETUP = {
  wagon(b) { arm(b, b.phase ? 0.8 : 1); },
  golem(b) {
    const v = b.cfg.vents;
    if (!b.phase) v.forEach(([x, y], i) => b.sim.hazard('vent', { x, y, every: v.length * 1.7, off: i * 1.7, dur: 1e9, keep: true }));
  },
  titan(b) {
    b.vul = 0;
    b.parts = b.phase > 1 ? [] : [-1, 1].map((k) => ({ id: k < 0 ? 'left' : 'right', side: k, x: k * 4.1, y: 9.2, z: 0, hw: 1.5, hp: b.max * 0.17, max: b.max * 0.17, vul: b.cfg.rest }));
  },
};

// ------------------------------------------------------------ the war machine
function arm(b, k) {
  b.parts = THREE.map((dx, i) => ({
    id: 'gun' + i, dx, dy: -1.3, x: b.x + dx, y: b.y - 1.3, hw: 1.45, hp: b.max * b.cfg.gun * k, max: b.max * b.cfg.gun * k, vul: b.cfg.shutters ? 0 : 1, open: !b.cfg.shutters,
    // A broken cannon takes its shot with it. Once all three are gone, the furnace is wide open.
    then(p) {
      for (const h of b.sim.hazards) if (h.gun === p) h.gone = true;
      if (b.parts.every((q) => q.hp <= 0)) b.cut(overheat(b));
    },
  }));
}
function* overheat(b) {
  b.vul = 2.3;
  yield* b.act('furnace', 5);
  b.vul = b.idle;
  yield* b.act('rebuild', 1.3);
  arm(b, 0.75);
}

// ------------------------------------------------------------ the lava golem
const ARM = 6.2;                     // how far in front of the squad he stays
// Steam from a vent under his feet cracks his shell. True if that has just happened.
function steamed(b) {
  const v = b.sim.hazards.find((h) => h.kind === 'vent' && h.blow && Math.abs(h.x - b.x) < 1.5 && Math.abs(h.y - b.y) < 1.4);
  if (!v) return false;
  if (b.cfg.cold) v.cold = v.t + b.cfg.cold;         // this one needs a rest, so he has to be led to another
  b.cut(cracked(b));
  return true;
}
function* cracked(b) {
  b.sim.fx.crack?.(b);
  yield* b.stun(b.cfg.stun, 2.5);
  yield* b.back(0.9);
}

// ------------------------------------------------------------ the dragon
function* choke(b) {
  b.sim.fx.choke?.(b);
  yield* b.stun(b.cfg.stun, 2.3);
  yield* b.back(0.6);
}
// A pit takes one side of the road away, so whatever sweeps across starts on that side.
const pitAt = (s) => s.hazards.find((h) => h.kind === 'pit' && h.dur - h.t > 1.2)?.x;
const from = (s) => { const p = pitAt(s); return p ? Math.sign(p) : side(s); };

// Ice comes up in one half of the road, near or far.
const freeze = (b, far, dur) => {
  const s = b.sim;
  return s.hazard('band', { x: 0, hw: 5.2, y0: far ? s.middle : -7.5, y1: far ? 9.2 : s.middle, dur, share: b.share * 0.8, look: 'floor' });
};

const hand = (b, k) => { const live = b.parts.filter((p) => p.hp > 0); return live.find((p) => p.side === k) || live[0]; };

// A snowball on its way to x. It starts out `small` and would be `wide` at the lower end of the road.
function roll(b, x, v, small, wide, dx = 0, hard = 1) {
  const cap = b.max * b.cfg.snow * hard, y = b.y - 1.6;
  v *= b.fast;
  b.sim.hazard('snowball', { x: b.x + dx, y, x1: x, v, hp: cap * 0.12, cap, max: cap, grow: (0.88 * v) / (y + 7), small, wide, r: small, share: b.share * 1.25, look: 'snow' });
}
function* dig(b, more = 0) {
  b.vul = 1.9;
  yield* b.act('dig', b.cfg.stuck + 0.5 + more, () => b.slide(0, 1));
  b.vul = b.idle;
}

export const MOVES2 = {
  // ---------------------------------------------------------- the yeti
  // Rolls snowballs that grow on the way. Then he digs for more snow with his back turned.
  *snowballs(b, n = 2) {
    const s = b.sim;
    for (let i = 0; i < n; i++) {
      const x = i % 2 ? b.far(2.8) : clamp(s.x, -3.2, 3.2);
      yield* b.act('scoop', (i ? 0.55 : 0.85) / b.fast, () => b.slide(x * 0.7, 6));
      roll(b, x, 4.4, 0.9, 2.9);
      yield* b.act('push', 0.45);
    }
    yield* dig(b);
  },
  // Shoves two great snowballs down the road side by side. Further down there is no room left between them, but close to
  // him they are still small.
  *avalanche(b) {
    yield* b.act('heave', 1.3 / b.fast, () => b.slide(0, 6));
    for (const k of [-1, 1]) roll(b, k * 3.7, 3.5, 0.8, 3.3, k * 1.4, 2);
    yield* b.act('push', 0.45);
    yield* dig(b, 0.9);
  },
  // Beats the ground, and icicles drop where you stand, one after another.
  *icicles(b, n = 4) {
    const s = b.sim;
    yield* b.act('pound', 0.6 / b.fast);
    for (let i = 0; i < n; i++) {
      const [x, y] = ahead(s);
      s.hazard('spot', { x, y, r: 1.75, dur: 0.85 / b.fast, share: b.share * 0.75, look: 'icicle' });
      yield* b.act('pound', 0.42 / b.fast);
    }
    yield* b.act('prowl', 0.6, () => b.slide(s.x * 0.5, 2.8));
  },
  // Vanishes in the snow and comes back beside the road, in the row you are in, claws first. The old one claws right across
  // the road, and then once more from the other side.
  *whiteout(b, n = 1) {
    const s = b.sim, half = 1.8, reach = b.cfg.claws;
    let a = side(s), hit = false;
    b.vul = 0;
    yield* b.act('hide', 0.7);
    for (let i = 0; i < n; i++, a = -a) {
      const aim = (i ? 1.4 : 1.5) / b.fast;
      const h = s.hazard('sweep', { from: a * 6.2, to: a * 6.2 - a * reach, hw: 1.1, y0: s.y - half, y1: s.y + half, aim, dur: 0.5, share: b.share, look: 'claw', track: true });
      b.hidden = true;
      b.x = a * 4.6;
      const go = track(b, h, half);
      yield* b.act('lurk', aim, (f) => { go(f); b.y = h.y0 + half; });
      b.hidden = false;
      b.dir = -a;
      yield* b.act('claw', 0.5, (f) => { b.x = a * lerp(4.6, 5.6 - reach, f); });
      b.dir = 0;
      hit ||= (h.part || 0) > 0.3;
    }
    if (!hit) yield* b.stun(b.cfg.stun);
    yield* b.back();
  },
  // Calls the wolves. They leave one gap.
  *howl(b, rows = 2) {
    const s = b.sim, y = b.y;
    yield* b.act('call', 0.9 / b.fast, (f) => { b.y = lerp(y, HOLD + 3, ease(f)); });
    s.wall(b.far(2.4), 4.3, rows, 2);
    yield* b.act('call', (CROWD - 4) / RUN);          // nothing else until they are nearly through
  },

  // ---------------------------------------------------------- the ice witch
  // Splits into three and swaps places. Two of them are ice, and only the lane in front of the real one is safe.
  *mirror(b, rounds = 1) {
    const s = b.sim;
    for (let r = 0; r < rounds; r++) {
      const x = b.x, y = b.y, at = [0, 1, 2].sort(() => s.rand() - 0.5);
      b.images = [1, 2].map(() => ({ x, y, hw: b.hw, vul: 0, fake: true }));
      const all = [b, ...b.images];
      yield* b.act('split', 0.55, (f) => all.forEach((o, i) => { o.x = lerp(x, THREE[at[i]], ease(f)); o.y = lerp(y, HOLD, f); }));
      for (let k = 0, swaps = (b.phase ? 4 : 2) + r; k < swaps; k++) {
        const i = k ? (s.rand() * 3) | 0 : 0, j = (i + 1 + ((s.rand() * 2) | 0)) % 3, p = THREE[at[i]], q = THREE[at[j]];
        yield* b.act('shuffle', (b.phase ? 0.44 : 0.58) / b.fast, (f) => {
          const e = ease(f), out = Math.sin(f * Math.PI);
          all[i].x = lerp(p, q, e); all[j].x = lerp(q, p, e);
          all[i].y = HOLD - out * 1.3; all[j].y = HOLD + out * 1.2;
        });
        [at[i], at[j]] = [at[j], at[i]];
      }
      b.vul = 1.5;
      const aim = (b.cfg.aim * 0.7) / b.fast;
      yield* b.act('cast', 0.35 / b.fast);
      const marks = b.images.map((o) => s.hazard('strip', { x: o.x, hw: 1.72, y1: HOLD - 0.7, dur: aim, share: b.share, look: 'lance' }));
      yield* b.act('cast', aim);
      yield* settled(marks[0]);
      s.fx.shatter?.(b.images);
      b.images = [];
      b.vul = 2.1;
      yield* b.act('spent', b.cfg.stuck);
      b.vul = b.idle;
    }
    yield* b.act('prowl', 0.5, () => b.slide(0, 6));
  },
  // Freezes the half of the road you are on, near or far, over and over. Each time you have to cross to the other.
  *halves(b, n = 2) {
    const s = b.sim;
    for (let i = 0; i < n; i++) {
      const h = freeze(b, s.y > s.middle, (i ? 1.1 : b.phase ? 1.3 : 1.7) / b.fast);
      yield* b.act('cast', h.dur, () => b.slide(s.x * 0.5, 2));
      yield* settled(h);
    }
    b.vul = 1.7;
    yield* b.act('spent', b.cfg.stuck);
    b.vul = b.idle;
  },
  // Wraps herself in frost that stops shots from afar. Only the soldiers who have stepped over the middle of the road
  // get through it. Then she freezes the half they stepped into.
  *ward(b) {
    const s = b.sim, hold = 3.7, aim = 1.15 / b.fast;
    let last = null, next = 1.1;
    yield* b.act('cast', 0.45, () => b.slide(0, 6));
    yield* b.act('ward', hold + aim, () => {
      b.slide(0, 3);
      b.vul = lerp(0.06, 2.1, s.past(s.middle));
      if (!last && b.t >= hold) last = freeze(b, true, aim);
      if (b.phase && b.t > next && b.t < hold - 0.5) {
        next += 1.25 / b.fast;
        s.hazard('strip', { x: clamp(s.x, -4.1, 4.1), hw: 1.2, y1: HOLD - 0.7, dur: 0.95 / b.fast, share: b.share * 0.7, look: 'lance' });
      }
    });
    b.vul = b.idle;
    yield* settled(last);
    yield* b.act('prowl', 0.5, () => b.slide(s.x * 0.4, 3));
  },
  // Lances of ice, each at the place you are heading for.
  *lances(b, n = 4) {
    const s = b.sim;
    for (let i = 0; i < n; i++) {
      s.hazard('strip', { x: clamp(s.x + clamp(s.vx * 0.22, -1.4, 1.4), -4.1, 4.1), hw: 1.2, y1: HOLD - 0.7, dur: 0.9 / b.fast, share: b.share * 0.8, look: 'lance' });
      yield* b.act('lance', 0.46 / b.fast, () => b.slide(s.x * 0.4, 2.4));
    }
    b.vul = 1.7;
    yield* b.act('spent', b.cfg.stuck);
    b.vul = b.idle;
  },
  // Freezes the whole road over, except for one warm circle. Then the warmth moves somewhere else.
  *freeze(b, n = 2) {
    const s = b.sim;
    for (let i = 0; i < n; i++) {
      const spots = [-2.1, 2.1].flatMap((x) => [Math.max(s.low, -3.6), 0.2, 4].map((y) => [x, y])).filter(([x, y]) => Math.hypot(x - s.x, y - s.y) > 3.8), [x, y] = spots[(s.rand() * spots.length) | 0];
      const h = s.hazard('refuge', { x, y, r: 3.1, dur: (i ? 1.35 : 1.75) / b.fast, share: b.share * 0.8, look: 'floor' });
      yield* b.act('freeze', h.dur, () => b.slide(0, 3));
      yield* settled(h);
    }
    b.vul = 1.7;
    yield* b.act('spent', b.cfg.stuck);
    b.vul = b.idle;
  },
  // Hides behind blocks of ice. Break them, or shoot through the lane she left open.
  *icewall(b, n = 2) {
    const s = b.sim, lanes = [...THREE].sort((p, q) => Math.abs(p - s.x) - Math.abs(q - s.x)).slice(0, n), y = 8.7;      // out of the squad's way
    for (const x of lanes) s.hazard('spot', {
      x, y, r: 1.6, dur: 0.8, share: 0, look: 'ice',
      then() { const hp = b.max * b.cfg.block; s.hazard('block', { x: this.x, y, hw: 1.7, hp, max: hp, dur: 8 }); },
    });
    yield* b.act('cast', 0.9, () => b.slide(lanes[0] * 0.8, 6));
  },

  // ---------------------------------------------------------- the frost dragon
  // Breathes over one side of the road, from the wall to the middle. Shoot his glowing throat hard enough and he chokes on it.
  *breath(b, n = 1) {
    const s = b.sim;
    let a = from(s);
    for (let i = 0; i < n; i++, a = pitAt(s) ? a : -a) {
      const aim = (i ? 0.95 : 1.3) / b.fast, hp = b.max * b.cfg.throat;
      b.parts = [{ id: 'throat', brief: true, dx: 0, dy: -1.5, x: b.x, y: b.y - 1.5, hw: 1.7, hp, max: hp, vul: 1.6, then: () => b.cut(choke(b)) }];
      s.hazard('sweep', { from: a * 6, to: -a * 0.1, hw: 1.0, y0: -7.5, y1: 8.4, aim, dur: 0.7, share: b.share, look: 'breath' });
      b.dir = a;
      yield* b.act('inhale', aim, () => b.slide(0, 4));
      b.parts = [];
      yield* b.act('breathe', 0.7, (f) => { b.dir = lerp(a, -a * 0.1, f); });
      b.dir = 0;
    }
    b.vul = 1.9;
    yield* b.act('cough', b.cfg.stuck);
    b.vul = b.idle;
  },
  // Up into the clouds, and down along the lane you are in. The next time he comes from the side, along your row.
  *dive(b, n = 1) {
    const s = b.sim, half = 1.9;
    b.vul = 0;
    yield* b.act('takeoff', 0.6, (f) => { b.z = ease(f) * 13; });
    let h;
    for (let i = 0; i < n; i++) {
      const aim = 1.3 / b.fast, a = s.x > 0 ? -1 : 1;
      if (i % 2) {
        // 0.8 seconds from one side to the other, and a third of it over the road
        h = s.hazard('sweep', { from: a * 6.4, to: -a * 6.4, hw: 1.2, y0: s.y - half, y1: s.y + half, aim: aim + 0.27, dur: 0.26, share: b.share * 0.8, look: 'dive', track: true });
        const go = track(b, h, half);
        yield* b.act('circle', aim, (f) => { go(f); b.x = 0; b.y = 40; b.z = 14; });
        b.dir = -a;
        yield* b.act('dive', 0.8, (f) => { b.x = a * lerp(20, -20, f); b.y = h.y0 + half; b.z = 1.4 + 9 * (2 * f - 1) ** 2; });
        b.dir = 0;
      } else {
        h = s.hazard('strip', { x: clamp(s.x, -3.3, 3.3), hw: 1.9, y1: 15, dur: aim + 0.38, share: b.share * 0.8, look: 'dive', track: true });
        yield* b.act('circle', aim, (f) => {
          if (f < 0.5) h.x = clamp(h.x + clamp(s.x - h.x, -9 * b.dt, 9 * b.dt), -3.3, 3.3); else b.commit(h);
          b.x = h.x; b.y = 40; b.z = 14;
        });
        yield* b.act('dive', 0.6, (f) => { b.y = lerp(24, -14, f); b.z = 1.4 + 9 * (2 * f - 1.2) ** 2; });
      }
    }
    const miss = (h.part || 0) < 0.3, x = h.kind === 'strip' ? h.x * 0.7 : 0, y = miss ? b.reach : b.home;
    yield* b.act('land', 0.75, (f) => { b.x = x; b.y = lerp(26, y, ease(f)); b.z = 11 * (1 - f * f); });
    b.z = 0;
    b.vul = b.idle;
    if (miss) yield* b.stun(b.cfg.stun, 2.2);
    yield* b.back(0.6);
  },
  // His wings push you towards one wall while icicles come down there.
  *gust(b, n = 3) {
    const s = b.sim, a = pitAt(s) ? Math.sign(pitAt(s)) : s.rand() < 0.5 ? -1 : 1;
    yield* b.act('flap', 0.5);
    s.wind = a * 3.8;
    b.dir = a;
    for (let i = 0; i < n; i++) {
      s.hazard('strip', { x: a * 3.5, hw: 1.75, y1: 8.6, dur: 1.0 / b.fast, share: b.share * 0.8, look: 'icicle' });
      yield* b.act('flap', 1.05 / b.fast);
    }
    s.wind = 0;
    b.dir = 0;
    b.vul = 1.6;
    yield* b.act('cough', b.cfg.stuck * 0.8);
    b.vul = b.idle;
  },
  // Smashes the piece you stand on out of the bridge. It takes a while to freeze over again. There is always room to get by.
  *smashIce(b) {
    const s = b.sim, y = clamp(s.y, -4.4, 3.4), piece = { x: side(s) * 3.05, hw: 2.15, y0: y - 2.9, y1: y + 2.9 };
    s.hazard('band', { ...piece, dur: 1.2 / b.fast, share: b.share * 0.8, look: 'crack', then: () => s.hazard('pit', { ...piece, dur: 9, share: 0.25 }) });
    yield* b.act('stomp', 1.2 / b.fast, () => b.slide(piece.x * 0.5, 4));
    yield* b.act('prowl', 0.5);
  },
  // Ice, or burning rock, comes down all over the road.
  *hail(b, n = 7) {
    const s = b.sim;
    yield* b.act('call', 0.4);
    for (let i = 0; i < n; i++) {
      const [x, y] = i % 2 ? [b.far(2.2), s.low + s.rand() * (5.5 - s.low)] : ahead(s, 0);
      s.hazard('spot', { x, y, r: 1.55, dur: 1.0 / b.fast, share: b.share * 0.7, look: b.cfg.hail || 'icicle' });
      yield* b.act('call', 0.34 / b.fast);
    }
    yield* b.act('prowl', 0.7, () => b.slide(s.x * 0.4, 2.5));
  },

  // ---------------------------------------------------------- the war machine
  // Two cannons fire while the third is loading. A broken cannon's lane is always safe, unless `half` is set: then mortars
  // cover the half you are in, near or far, of every lane the cannons leave out.
  *volley(b, n = 2, half = false) {
    const s = b.sim;
    for (let i = 0; i < n; i++) {
      const live = b.parts.filter((p) => p.hp > 0), rest = live.length > 2 ? live[(s.rand() * live.length) | 0] : null, aim = ((i ? 0.95 : 1.2) + (half ? 0.35 : 0)) / b.fast, far = s.y > 0.4;
      const marks = live.filter((p) => p !== rest).map((p) => {
        p.aim = aim;
        if (b.cfg.shutters) { p.vul = 1.6; p.open = true; }
        return s.hazard('strip', { x: p.x, hw: 1.73, y1: p.y - 0.6, dur: aim, share: b.share, look: 'shell', gun: p });
      });
      if (half) for (const p of b.parts) if (p === rest || p.hp <= 0) s.hazard('band', { x: p.x, hw: 1.73, y0: far ? 0.4 : -7.5, y1: far ? 8.5 : 0.4, dur: aim, share: b.share * 0.8, look: 'mortar' });
      if (!marks.length) break;
      yield* b.act(half ? 'crossfire' : 'volley', aim + 0.05);
      if (b.cfg.shutters) for (const p of b.parts) { p.vul = 0; p.open = false; }
      yield* b.act('recoil', 0.4);
    }
    yield* b.act('reload', 1.3 / b.fast);
  },
  *crossfire(b, n = 2) { yield* MOVES2.volley(b, n, true); },
  // Shells come down where you stand.
  *mortar(b, n = 4) {
    const s = b.sim;
    yield* b.act('lob', 0.35);
    for (let i = 0; i < n; i++) {
      const [x, y] = ahead(s);
      s.hazard('spot', { x, y, r: 1.85, dur: 1.0 / b.fast, share: b.share * 0.75, look: 'mortar' });
      yield* b.act('lob', 0.5 / b.fast);
    }
    yield* b.act('reload', 0.9);
  },
  // Shells walk down the road, or up it, one row after the other. Step over onto the row that has just been hit.
  *barrage(b) {
    const s = b.sim, aim = 1.35 / b.fast, gap = 0.62 / b.fast, up = s.y > 1.5, deep = 3.22;
    for (let i = 0; i < 5; i++) { const y = -7.5 + deep * (up ? i : 4 - i); s.hazard('band', { x: 0, hw: 5.2, y0: y, y1: y + deep, dur: aim + i * gap, share: b.share, look: 'mortar' }); }
    yield* b.act('barrage', aim + 4 * gap + 0.1);
    yield* b.act('reload', 1.3);
  },
  // Rolls over the road from wall to wall, but he does not get all the way down. He needs a moment to get back.
  *ram(b) {
    const s = b.sim, aim = 1.35 / b.fast, y = b.y;
    const h = s.hazard('band', { x: 0, hw: 5.2, y0: -0.9, y1: b.y - 1.6, dur: aim + 0.4, share: b.share * (b.cfg.ram || 1), look: 'ram' });
    yield* b.act('rev', aim, (f) => { b.y = lerp(y, y + 1.2, f); });
    yield* b.act('ram', 0.45, (f) => { b.y = lerp(y + 1.2, 3.6, f * f); });
    yield* settled(h);
    b.vul = 1.8;
    yield* b.act('stuck', b.cfg.stuck + 0.4);
    b.vul = b.idle;
    yield* b.act('reverse', 1.1, (f) => { b.y = lerp(3.6, b.home, ease(f)); });
  },
  // A jet of fire along your row, from one wall to the other.
  *torch(b, n = 1) {
    const s = b.sim, half = 1.6;
    let a = side(s);
    for (let i = 0; i < n; i++, a = -a) {
      const aim = (i ? 1.45 : 1.6) / b.fast;
      const h = s.hazard('sweep', { from: a * 6, to: -a * 5.4, hw: 1.0, y0: s.y - half, y1: s.y + half, aim, dur: 0.8, share: b.share, look: 'fire', track: true });
      b.dir = a;
      yield* b.act('torch', aim, track(b, h, half));
      yield* b.act('burning', 0.8);
    }
    b.dir = 0;
    yield* b.act('reload', 1.0);
  },

  // ---------------------------------------------------------- the lava golem
  // Comes after you, punching the road, and always keeps the same distance. So he goes wherever you lead him: step back and
  // he comes down the road. He can only be hurt once you have brought him over a vent.
  *hunt(b, steps = 4) {
    const s = b.sim;
    for (let i = 0; i < steps; i++) {
      yield* b.act('hunt', 1.5 / b.fast, () => {
        const m = 2.6 * b.fast * b.dt;
        b.x += clamp(clamp(s.x, -3.4, 3.4) - b.x, -m, m);
        b.y += clamp(clamp(s.y + ARM, 3.8, 8.6) - b.y, -m, m);
        steamed(b);
      });
      const h = s.hazard('strip', { x: b.x, hw: 1.65, y1: b.y - 1, dur: 0.95 / b.fast, share: b.share, look: 'fist' });
      yield* b.act('raise', 0.95 / b.fast, () => { steamed(b); });
      yield* settled(h);
      yield* b.act('punch', 0.45, () => { steamed(b); });
    }
    yield* b.back(0.9);
  },
  // Lobs burning rock. The puddles it leaves are hot for a while.
  *hurl(b, n = 3) {
    const s = b.sim;
    for (let i = 0; i < n; i++) {
      const [x, y] = ahead(s);
      s.hazard('spot', { x, y, r: 1.7, dur: 1.0 / b.fast, share: b.share * 0.75, look: 'lava', then: () => s.hazard('burn', { x, hw: 1.25, y0: y - 1.25, y1: y + 1.25, dur: 3.2, share: 0.15 }) });
      yield* b.act('hurl', 0.6 / b.fast, () => b.slide(s.x * 0.3, 2));
    }
    yield* b.act('prowl', 0.6);
  },
  // Rolls himself up and comes down the road like a boulder. The next time he comes from the side, along your row.
  *tumble(b, times = 2) {
    const s = b.sim, half = 1.75;
    for (let i = 0; i < times; i++) {
      if (i % 2) {
        const a = s.x > 0 ? -1 : 1, aim = 1.8 / b.fast, x = b.x, y = b.y;
        const h = s.hazard('sweep', { from: a * 6.2, to: -a * 5, hw: 1.3, y0: s.y - half, y1: s.y + half, aim, dur: 0.5, share: b.share, look: 'charge', track: true }), go = track(b, h, half);
        yield* b.act('curl', aim, (f) => { go(f); const j = Math.min(1, f / 0.45); b.x = lerp(x, a * 6.2, ease(j)); b.y = lerp(y, h.y0 + half, ease(j)); b.z = Math.sin(j * Math.PI) * 3; b.dir = j < 1 ? 0 : -a * 2; });
        b.z = 0;
        yield* b.act('roll', 0.62, (f) => { b.x = a * lerp(6.2, -8, f); });
        b.dir = 0;
      } else {
        const aim = (i ? 0.9 : 1.05) / b.fast, x = clamp(s.x, -3.3, 3.3), x0 = b.x;
        const h = s.hazard('strip', { x, hw: 1.95, y1: b.y - 0.6, dur: aim + 0.42, share: b.share, look: 'charge' });
        yield* b.act('curl', aim, (f) => { b.x = lerp(x0, x, ease(f)); });
        yield* b.act('roll', 0.75, (f) => { b.y = lerp(b.home, -9, f); });
        yield* settled(h);
      }
      const x = Math.abs(b.x) > 5 ? 0 : b.x;
      yield* b.act('return', 0.9, (f) => { b.y = lerp(26, b.home, ease(f)); b.x = lerp(x, 0, f); });
    }
    b.vul = 1.0;
    yield* b.act('stuck', b.cfg.stuck);
    b.vul = b.idle;
  },

  // ---------------------------------------------------------- the fire titan
  // Brings his head down to the road, once.
  *bow(b) {
    if (b.z < 0.1) { yield; return; }
    const y = b.y, z = b.z;
    b.vul = 0;
    b.home = 9.9;
    yield* b.act('bow', 1.1, (f) => { const e = ease(f); b.z = z * (1 - e); b.y = lerp(y, 9.9, e); });
    b.z = 0;
    b.vul = b.idle;
  },
  // A hand comes down on you and stays there for a moment. That is when to shoot it, so get out from under it backwards.
  *slap(b, n = 1) {
    const s = b.sim, spot = () => [clamp(s.x, -3.4, 3.4), clamp(s.y, -2.4, 5)];
    for (let i = 0; i < n; i++) {
      const p = hand(b, side(s));
      if (!p) return;
      const aim = (i ? 1.45 : 1.6) / b.fast, x0 = p.x, y0 = p.y, [x, y] = spot();
      const h = s.hazard('spot', { x, y, r: 2.6, dur: aim, share: b.share, look: 'slap', track: true });
      p.busy = true;
      yield* b.act('slap', aim, (f) => {
        const [tx, ty] = spot(), m = 9 * b.dt;
        if (f < 0.38) { h.x += clamp(tx - h.x, -m, m); h.y += clamp(ty - h.y, -m, m); } else b.commit(h);
        const up = ease(Math.min(1, f * 1.6)), down = clamp((f - 0.86) / 0.14, 0, 1);
        p.x = lerp(x0, h.x, up); p.y = lerp(y0, h.y, up); p.z = 6.5 * up * (1 - down * down);
      });
      p.z = 0;
      p.vul = 1.9;
      yield* b.act('slapped', b.cfg.stuck);
      p.vul = b.cfg.rest;
      yield* rest(b, p);
    }
  },
  // Sweeps your row clean from wall to wall, and then the hand lies there.
  *swipe(b) {
    const s = b.sim, p = hand(b, side(s));
    if (!p) return;
    const a = p.side, aim = 1.8 / b.fast, half = 1.85, x0 = p.x, y0 = p.y;
    const h = s.hazard('sweep', { from: a * 6.4, to: -a * 3.6, hw: 1.5, y0: s.y - half, y1: s.y + half, aim, dur: 0.6, share: b.share, look: 'hand', track: true }), go = track(b, h, half);
    p.busy = true;
    yield* b.act('swipeAim', aim, (f) => { go(f); const j = Math.min(1, f / 0.5); p.x = lerp(x0, a * 6.4, ease(j)); p.y = lerp(y0, h.y0 + half, ease(j)); p.z = Math.sin(j * Math.PI) * 2.5; });
    yield* b.act('swipe', 0.6, (f) => { p.x = a * lerp(6.4, -3.2, f); });
    p.vul = 1.8;
    yield* b.act('slapped', b.cfg.stuck);
    p.vul = b.cfg.rest;
    yield* rest(b, p);
  },
  // Fists hammer one lane after the other. The one just hit is the safe one.
  *fists(b, n = 3) {
    const s = b.sim, a = side(s), order = n > 3 ? [a, 0, -a, 0, a] : [a, 0, -a], gap = 0.6 / b.fast, aim = 1.15 / b.fast;
    const live = b.parts.filter((p) => p.hp > 0), start = live.map((p) => [p.x, p.y]);
    if (!live.length) return;
    order.forEach((k, i) => s.hazard('strip', { x: k * 3.5, hw: 1.74, y1: 8, dur: aim + i * gap, share: b.share * 0.9, look: 'slap' }));
    for (const p of live) { p.busy = true; p.vul = b.cfg.rest; }
    const total = aim + (order.length - 1) * gap;
    yield* b.act('fists', total, () => {
      live.forEach((p, m) => {
        // each hand takes every other blow, or all of them if it is the only one left
        let k = order.findIndex((_, i) => b.t < aim + i * gap && (live.length < 2 || i % 2 === m));
        const [x, y] = k < 0 ? start[m] : [order[k] * 3.5, 3.6], left = k < 0 ? 1 : aim + k * gap - b.t;
        p.x += (x - p.x) * Math.min(1, b.dt * 9); p.y += (y - p.y) * Math.min(1, b.dt * 9);
        p.z = k < 0 ? 0 : 5 * clamp(left * 4, 0, 1);
      });
    });
    for (const p of live) { p.z = 0; p.vul = 1.7; }
    yield* b.act('slapped', b.cfg.stuck);
    for (const p of live) p.vul = b.cfg.rest;
    for (const p of live) yield* rest(b, p, 0.3);
  },
  // His eyes burn along your row from one wall to the other, and then back along the row you have stepped into.
  *glare(b, n = 2) {
    const s = b.sim, half = 1.5;
    let a = side(s);
    for (let i = 0; i < n; i++, a = -a) {
      const aim = (i ? 1.6 : 1.75) / b.fast;
      const h = s.hazard('sweep', { from: a * 6, to: -a * 5.4, hw: 0.9, y0: s.y - half, y1: s.y + half, aim, dur: 0.75, share: b.share, look: 'beam', track: true });
      b.dir = a;
      yield* b.act('stare', aim, track(b, h, half));
      yield* b.act('glare', 0.75, (f) => { b.dir = lerp(a, -a, f); });
    }
    b.dir = 0;
    if (b.phase > 1) { b.vul = 1.9; yield* b.act('cough', b.cfg.stuck); b.vul = b.idle; }
  },
  // Draws a breath that pulls you in, with his mouth wide open. Fire into it, and get out before he breathes out.
  *furnaceBreath(b) {
    const s = b.sim, aim = 2.2 / b.fast;
    b.vul = 2.1;
    const h = s.hazard('strip', { x: 0, hw: 2.35, y1: b.y - 1, dur: aim, share: b.share * 1.2, look: 'fire', then: () => s.hazard('burn', { x: 0, hw: 1.9, y1: b.y - 1, dur: 2.6, share: 0.15 }) });
    yield* b.act('gulp', aim, () => { s.wind = clamp(-s.x * 2.4, -3.4, 3.4); });
    s.wind = 0;
    yield* settled(h);
    b.vul = b.idle;
    yield* b.act('breathe', 0.8);
  },
};

// The hand goes back to the edge of the road.
function* rest(b, p, dur = 0.55) {
  const x = p.x, y = p.y;
  yield* b.act('lift', dur, (f) => { const e = ease(f); p.x = lerp(x, p.side * 4.1, e); p.y = lerp(y, 9.2, e); p.z = Math.sin(f * Math.PI) * 2.2; });
  p.z = 0;
  p.busy = false;
}
