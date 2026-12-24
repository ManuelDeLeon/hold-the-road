// The boss fights. Every move is a small script: it runs until it yields and goes on at the next tick.
// data.js says which moves each phase of a boss uses. The moves of Worlds 2 and 3 are in boss2.js.
import { ROAD, BOSSES } from './data.js';
import { inside } from './hazards.js';
import { HOLD, PLAIN, clamp, lerp, ease } from './bosskit.js';
import { MOVES2, SETUP, ENTRY } from './boss2.js';

const BLOCK = 0.05;                  // how much of a shot gets through a shield

export class Boss {
  constructor(sim, id, hp) {
    this.sim = sim;
    this.id = id;
    this.cfg = BOSSES[id];
    this.hp = this.max = hp;
    this.home = this.cfg.home || HOLD;                 // how far up the road he stands
    this.idle = this.cfg.shell ?? PLAIN;                // what gets through while he gives you no opening
    this.x = 0;
    this.y = this.home + 0.8;
    this.z = 24;                     // height above the road
    this.hw = this.cfg.hw;
    this.vul = 0;                    // damage multiplier: 0 means shots do nothing
    this.shield = 0;                 // sideways offset of the shield
    this.up = false;                 // the shield is raised
    this.away = false;               // the shield is in the air
    this.hidden = false;             // out of sight, and out of reach
    this.parts = [];                 // parts of him with health of their own: cannons, hands, a glowing throat
    this.images = [];                // mirror images that only look like him
    this.phase = 0;
    this.turn = -1;
    this.flash = 0;
    this.fight = 0;                  // seconds since the fight began
    this.dt = 0;
    this.script = this.arrive();
    this.script.next();
  }

  get p() { return this.cfg.phases[this.phase]; }
  // After a while he loses patience. It climbs from 0 to 1 within a minute.
  get rage() { return clamp((this.fight - (this.cfg.final ? 105 : 70)) / 60, 0, 1); }
  get fast() { return (this.p.fast || 1) * (1 + 0.9 * this.rage); }
  get armed() { return !!this.cfg.shield && !this.p.bare; }       // still has his shield
  get open() { return this.vul > 1 && !this.up; }

  // ------------------------------------------------------------ running scripts
  go(state, dur) {
    this.state = state;
    this.t = 0;
    this.dur = dur;
    this.sim.fx.bossState?.(this, state);
  }
  // Stays in one pose for `dur` seconds. `each` runs every tick with the share of the time that has passed.
  *act(state, dur, each) {
    this.go(state, dur);
    while (this.t < dur) { each?.(this.t / dur); yield; }
    each?.(1);
  }
  // Drops whatever he was doing.
  cut(script) {
    this.sim.calm();
    this.up = this.away = this.hidden = false;
    this.dir = 0;
    this.images = [];
    this.parts = this.parts.filter((p) => !p.brief);
    if (!this.cfg.high) this.z = 0;
    this.script = script;
    this.script.next();
  }

  step(dt) {
    this.dt = dt;
    this.t += dt;
    if (this.state !== 'fall') this.fight += dt;
    if (this.rage && !this.mad) { this.mad = true; this.sim.fx.fury?.(this); }
    this.flash = Math.max(0, this.flash - dt * 7);
    for (const p of this.parts) { p.flash = Math.max(0, (p.flash || 0) - dt * 7); if (p.dx !== undefined) { p.x = this.x + p.dx; p.y = this.y + p.dy; } }
    if (this.script.next().done && this.state !== 'dead') {
      const moves = this.p.moves;
      this.turn = (this.turn + 1) % moves.length;
      const [name, arg] = moves[this.turn].split(':');
      this.vul = this.idle;
      this.script = MOVES[name](this, arg ? +arg : undefined);
    }
  }

  // ------------------------------------------------------------ being shot
  // Everything a shot can aim at: his parts, himself, and his mirror images.
  get targets() {
    if (this.state === 'dead') return [];
    const out = this.parts.filter((p) => p.hp > 0 && !(p.z > 1.2));
    if (this.z < 1.2 && !this.hidden) out.push(this, ...this.images);
    return out;
  }
  // The best of them.
  get aim() {
    let best = this;
    for (const p of this.parts) if (p.hp > 0 && !(p.z > 1.2) && p.vul > (this.z > 1.2 ? 0 : best.vul)) best = p;
    return best;
  }
  // How much a shot at x hurts him, if it is fired from row y. 0 is a miss.
  mulAt(x, y = -99) {
    if (this.state === 'dead') return 0;
    for (const p of this.parts) if (p.hp > 0 && !(p.z > 1.2) && p.y > y && Math.abs(x - p.x) < p.hw) return p.vul;
    const d = x - this.x;
    if (Math.abs(d) > this.hw || this.z > 1.2 || this.hidden) return 0;
    return this.up && Math.abs(d - this.shield) < 1.4 * this.cfg.size ? BLOCK : this.vul;
  }
  // y0..y1 is the stretch the shot covered this tick. Returns where it was stopped, or 0.
  hit(x, y0, y1, dmg) {
    if (this.state === 'dead') return 0;
    const near = (o) => y1 >= o.y - 0.8 && y0 <= o.y + 0.8 && Math.abs(x - o.x) <= o.hw;
    for (const p of this.parts) {
      if (p.hp <= 0 || p.z > 1.2 || !near(p)) continue;
      const d = dmg * p.vul * this.sim.mods.boss;
      if (d) { this.sim.fx.bossHit?.(x, p.y - 0.7, d, p.vul > 1); this.harm(p, d); } else this.sim.fx.clang?.(x, p.y - 0.7);
      return p.y;
    }
    if (this.hidden || this.z > 1.2) return 0;
    for (const m of this.images) if (near(m)) { this.sim.fx.fake?.(x, m.y - 0.7); return m.y; }
    if (!near(this)) return 0;
    const mul = this.mulAt(x);
    if (mul === BLOCK) { this.hurt(dmg * mul); this.sim.fx.clang?.(x, this.y - 0.9); return this.y; }
    const d = dmg * mul * this.sim.mods.boss;
    this.hurt(d);
    if (mul < 0.2) this.sim.fx.clang?.(x, this.y - 0.7); else this.sim.fx.bossHit?.(x, this.y - 0.7, d, this.open);
    return this.y;
  }
  // Damage to a part counts for the whole boss as well.
  harm(p, dmg) {
    const phase = this.phase;
    p.hp -= dmg;
    p.flash = 1;
    if (p.hp <= 0) { p.hp = 0; this.sim.fx.partBreak?.(this, p); }
    this.wound(dmg);
    if (!p.hp && this.phase === phase && this.state !== 'dead') p.then?.(p);
  }
  hurt(dmg) {
    if (this.vul === 0) return;
    if (this.flash < 0.05) this.flash = 1;     // blinks rather than staying lit under steady fire
    this.wound(dmg);
  }
  wound(dmg) {
    if (this.state === 'dead') return;
    this.hp -= dmg;
    this.sim.power(dmg / this.max);
    const next = this.cfg.phases[this.phase + 1];
    if (next && this.hp <= this.max * next.at) {
      this.hp = this.max * next.at;
      this.phase++;
      this.turn = -1;
      this.vul = 0;
      this.cut(this.change());
      this.sim.fx.bossPhase?.(this, this.phase);
    } else if (this.hp <= 0) {
      this.hp = 0;
      this.parts = [];
      this.cut(this.fall());
      this.sim.bossDown();
    }
  }
  // Hit by something heavy: his own bomb, or an airstrike.
  struck({ worth = 0.05, daze = 0, quiet = false }) {
    const o = this.aim;
    if (!quiet) this.sim.fx.burst?.(o.x, o.y, 2.4);
    if (!o.vul || this.state === 'dead') return;
    if (o !== this) { this.harm(o, this.max * worth); return; }
    if (this.z > 4 || this.hidden) return;
    const phase = this.phase;
    this.hurt(this.max * worth);
    if (daze && !this.cfg.steady && this.phase === phase && this.state !== 'dead' && this.state !== 'stun') this.cut(this.stagger(daze));
  }
  // Does he stand in this fire?
  inside(f) { return this.targets.some((t) => t.vul > 0 && Math.abs(t.x - f.x) < f.r + t.hw * 0.6 && Math.abs(t.y - f.y) < f.l + 0.8); }
  scorch(dmg) {
    const o = this.aim, d = dmg * o.vul * this.sim.mods.boss;
    if (this.state === 'dead' || !d) return;
    if (o === this) this.hurt(d); else this.harm(o, d);
  }
  // A laser beam at x burns whatever it meets.
  burn(x, reach, worth) {
    const o = this.targets.find((t) => t.vul > 0 && t.y < reach && Math.abs(t.x - x) < t.hw);
    if (o === this) this.struck({ worth, quiet: true }); else if (o) this.harm(o, this.max * worth);
  }

  // ------------------------------------------------------------ parts of a fight every boss shares
  *arrive() {
    const s = this.sim, z = this.z, how = ENTRY[this.cfg.enter];
    if (how) { yield* how(this); this.begin(); yield* this.act('roar', 1.3); return; }
    s.hazard('spot', { x: 0, y: this.y, r: 3.4, dur: 1.5, share: 0, look: 'shadow' });
    yield* this.act('fall', 1.5, (f) => { this.z = z * (1 - f * f); });
    this.z = 0;
    s.openArena(this.y);
    this.begin();
    yield* this.act('roar', 1.3);
  }
  // At the start of the fight, and again whenever a phase begins.
  begin() { this.vul = this.idle; SETUP[this.cfg.look]?.(this); }
  *change() {
    this.sim.clearAround(this.x, this.y, 7);
    const y = this.y;
    const x = this.x;
    yield* this.act('change', 1.7, (f) => { const k = ease(Math.min(1, f * 1.6)); this.y = lerp(y, this.home, k); if (this.cfg.steady) this.x = lerp(x, 0, k); });
    this.begin();
    if (this.p.gift) this.sim.gift(this.p.gift);
  }
  *stagger(dur) { yield* this.stun(dur, 1.8); yield* this.back(); }
  *fall() { this.go('dead', 2); while (true) yield; }

  // Dazed and wide open.
  *stun(dur, mul = 2.4) {
    this.vul = mul;
    yield* this.act('stun', dur, () => this.front());
    this.vul = this.idle;
  }
  // The row where the whole squad can hit him. Shots only go up the road, so someone who came down it ends up here, in front
  // of the squad and never beside or behind it.
  get reach() { const s = this.sim; return Math.min(this.home, Math.max(3.8, s.y + s.radius * 0.82 + 2)); }
  front(rate = 8) { if (this.y < this.reach) this.y += (this.reach - this.y) * Math.min(1, this.dt * rate); }
  // Runs into a wall and is thrown back from it.
  *bounce() {
    const x = this.x, y = this.y;
    yield* this.act('back', 0.42, (f) => { this.x = lerp(x, x * 0.55, f); this.y = lerp(y, Math.max(y, this.reach), ease(f)); this.z = Math.sin(f * Math.PI) * 1.8; });
    this.z = 0;
  }
  // Jumps back to his own end of the road.
  *back(dur = 0.7) {
    const x = this.x, y = this.y, to = clamp(x * 0.4, -2, 2);
    yield* this.act('back', dur, (f) => { this.x = lerp(x, to, ease(f)); this.y = lerp(y, this.home, ease(f)); this.z = Math.sin(f * Math.PI) * (this.cfg.hop ?? 2.4); });
    this.z = 0;
  }
  // Sideways towards x at a steady pace, as far as the road is wide.
  slide(x, v) {
    const lim = ROAD.half - Math.min(this.hw, 1.9), m = v * this.dt;
    this.x += clamp(clamp(x, -lim, lim) - this.x, -m, m);
    this.y += (this.home - this.y) * Math.min(1, this.dt * 4);
  }
  // Once he is furious, one blow finishes any squad, so nobody can stall for ever.
  get share() { return lerp(this.cfg.hit, 1, this.rage); }
  // From here on an attack that followed you goes where it is.
  commit(h) { if (h.track) { h.track = false; this.sim.fx.lock?.(h); } }
  far(min) {                         // somewhere on the road at least `min` away from the squad
    const s = this.sim, x = s.x, side = x > 1 ? -1 : x < -1 ? 1 : s.rand() < 0.5 ? -1 : 1;
    return clamp(x + side * (min + s.rand() * 1.4), -3.6, 3.6);
  }
}

// ------------------------------------------------------------ moves
// Runs down the road at where you stood when he made up his mind. Returns what stopped him.
function* rush(b, k = 1) {
  const s = b.sim, aim = (b.cfg.aim * k) / b.fast, lim = ROAD.half - b.hw;
  const h = s.hazard('strip', { x: clamp(s.x, -lim, lim), hw: b.hw + 0.15, y1: b.y - 0.5, dur: aim + 0.34, share: b.share, look: 'charge', track: true });
  yield* b.act('chargeAim', aim, (f) => {
    if (f < 0.55) h.x = clamp(h.x + clamp(s.x - h.x, -9 * b.dt, 9 * b.dt), -lim, lim);      // he follows you, then commits
    else b.commit(h);
    b.slide(h.x, 6);
    b.y += (HOLD + 1.2 - b.y) * Math.min(1, b.dt * 4);
  });
  const rock = s.rockAhead(h.x, b.hw, b.y), x = b.x, y = b.y, end = s.y + 1.2, to = rock ? rock.y + 1.5 : end;
  if (rock) h.gone = true;
  yield* b.act('charge', rock ? (0.34 * (y - to)) / (y - end) : 0.34, (f) => { b.x = lerp(x, h.x, Math.min(1, f * 1.5)); b.y = lerp(y, to, f * f); });
  if (rock) { s.breakRock(rock); return 'rock'; }
  while (h.part === undefined) yield;
  return h.part > 0.3 ? 'hit' : 'miss';
}

function* slam(b, xs, aim, look = 'sword') {
  const s = b.sim, marks = xs.map((x) => s.hazard('strip', { x, hw: 1.5, y1: b.y - 0.6, dur: aim, share: b.share, look }));
  yield* b.act('slamAim', aim, () => b.slide(xs[0] - 1.35 * b.cfg.size, 5));
  while (marks[0].part === undefined) yield;
}

export const MOVES = {
  ...MOVES2,

  // Walks about and keeps an eye on you.
  *prowl(b, dur = 1.2) {
    const s = b.sim, side = s.rand() < 0.5 ? -1.7 : 1.7;
    yield* b.act('prowl', dur / b.fast, () => b.slide(s.x * 0.5 + side, 2.8));
  },

  // The bull: get out of the way and he runs his horns into the road.
  *charge(b, times = 1) {
    for (let k = 1; k <= times; k++) {
      const end = yield* rush(b, k > 1 ? 0.74 : 1);
      if (end === 'rock') { yield* b.stun(b.cfg.stun + 0.4, 2.5); break; }
      if (end === 'hit') break;
      if (k < times) yield* b.back(0.45);
      else yield* b.stun(b.cfg.rocks ? 1.1 : b.cfg.stun, b.cfg.rocks ? 1.6 : 2.4);
    }
    yield* b.back();
  },

  // Jumps off the road and comes back at you from the side, along the row you are in. He runs from one wall to the other, so
  // only a step forward or back gets you out of his way.
  *cross(b, times = 1) {
    const s = b.sim, half = b.hw * 0.82, out = 6.1, run = 0.42;
    let a = s.x > 0 ? -1 : 1, hit = false;                         // from the far side, so you see him coming
    for (let k = 0; k < times && !hit; k++, a = -a) {
      const aim = (b.cfg.aim * (k ? 1.05 : 1.5)) / b.fast, x = b.x, y = b.y;
      const h = s.hazard('sweep', { from: a * out, to: -a * 4.4, hw: 1.2, y0: s.y - half, y1: s.y + half, aim, dur: run, share: b.share, look: 'charge', track: true });
      yield* b.act('crossAim', aim, (f) => {
        if (f < 0.4) { h.y0 += clamp(s.y - half - h.y0, -8 * b.dt, 8 * b.dt); h.y1 = h.y0 + half * 2; } else b.commit(h);
        const j = Math.min(1, f / 0.42);
        b.x = lerp(x, a * out, ease(j)); b.y = lerp(y, h.y0 + half, ease(j)); b.z = Math.sin(j * Math.PI) * 3; b.dir = j < 1 ? 0 : -a * 2;
      });
      b.z = 0;
      s.fx.wallHit?.(a * 5.2, b.y);
      yield* b.act('cross', run, (f) => { b.x = lerp(a * out, -a * 3.6, f); });
      b.dir = 0;
      s.fx.wallHit?.(-a * 5.2, b.y);
      hit = (h.part || 0) > 0.3;
    }
    if (!hit) { yield* b.bounce(); yield* b.stun(b.cfg.rocks ? 1.4 : b.cfg.stun, b.cfg.rocks ? 1.8 : 2.4); }
    yield* b.back();
  },

  // Zigzags down the road off the walls, through the place where you stand. Every turn leaves a corner he does not get to.
  *ricochet(b) {
    const s = b.sim, aim = (b.cfg.aim * 1.15) / b.fast, leg = 0.3, x = b.x, y = b.y;
    const route = (a) => {
      const p = [[0, HOLD], [a * 3.7, 5.8], [-a * 3.7, 0.4], [a * 3.7, -5]];
      return [0, 1, 2].map((i) => ({ x0: p[i][0], y0: p[i][1], x1: p[i + 1][0], y1: p[i + 1][1], hw: b.hw * 0.92 }));
    };
    const cover = (a) => route(a).reduce((sum, l) => sum + s.strike(inside({ kind: 'leg', ...l }), 0), 0);
    const legs = route(cover(1) > cover(-1) ? 1 : -1), marks = legs.map((l, i) => s.hazard('leg', { ...l, dur: aim + leg * (i + 0.6), share: b.share, look: 'charge' }));
    yield* b.act('chargeAim', aim, (f) => { b.x = lerp(x, 0, ease(Math.min(1, f * 2))); b.y = lerp(y, HOLD, ease(Math.min(1, f * 2))); });
    for (const l of legs) {
      b.dir = Math.sign(l.x1 - l.x0);
      yield* b.act('charge', leg, (f) => { b.x = lerp(l.x0, l.x1, f); b.y = lerp(l.y0, l.y1, f); });
      s.fx.wallHit?.(b.x, b.y);
    }
    b.dir = 0;
    if (marks.reduce((sum, h) => sum + (h.part || 0), 0) < 0.3) { yield* b.bounce(); yield* b.stun(b.cfg.stun); }
    yield* b.back();
  },

  // Calls a line of runners with a hole in it.
  *stampede(b, rows = 3) {
    const s = b.sim, y = b.y;
    yield* b.act('call', 0.9 / b.fast, (f) => { b.y = lerp(y, HOLD + 3, ease(f)); });
    for (let i = 0; i < (b.phase > 1 ? 2 : 1); i++) {
      s.wall(b.far(2.4), 4.3, rows);
      yield* b.act('call', 1.7 / b.fast);
    }
  },

  // Boulders come down. The ones in front of you stay, and only they can stop him.
  *rocks(b, n = 2) {
    const s = b.sim, aim = 1.15 / b.fast;
    s.hazard('spot', { x: s.x, y: s.y, r: 2.1, dur: aim, share: b.share * 0.8, look: 'rock' });
    const xs = [-3.2, 0, 3.2].sort(() => s.rand() - 0.5).slice(0, n);
    for (const x of xs) s.hazard('spot', { x: x + (s.rand() - 0.5) * 0.8, y: 7.4 + s.rand(), r: 1.3, dur: aim, share: 0, look: 'rock', then() { s.hazard('rock', { x: this.x, y: this.y, r: 1.15, dur: 13 }); } });
    yield* b.act('stomp', aim, () => b.slide(0, 3));
    yield* b.act('prowl', 0.5, () => b.slide(s.x * 0.5, 3));
  },

  // The knight: his shield keeps up with you, so go one way and then quickly the other.
  *guard(b, dur = 3.6) {
    const s = b.sim, side = s.rand() < 0.5 ? -1 : 1;
    b.up = true;
    b.vul = 1.5;                      // so getting round the shield pays
    yield* b.act('guard', dur / b.fast, (f) => {
      b.slide(Math.sin(f * 5) * 2.2 * side, 1.9);
      const v = b.cfg.shield * b.dt;
      b.shield += clamp(clamp(s.x - b.x, -1.55, 1.55) - b.shield, -v, v);
    });
    b.up = false;
    b.vul = PLAIN;
  },

  // Brings his sword down where you stand, and has to pull it out again.
  *slam(b, lanes = 1) {
    const xs = [clamp(b.sim.x, -3.7, 3.7)];
    if (lanes > 1) xs.push(xs[0] > 1.2 ? xs[0] - 3.6 : xs[0] < -1.2 ? xs[0] + 3.6 : xs[0] + (b.sim.rand() < 0.5 ? -3.6 : 3.6));
    yield* slam(b, xs, b.cfg.aim / b.fast);
    if (b.p.fire) for (const x of xs) b.sim.hazard('burn', { x, hw: 1.2, y1: b.y - 0.6, dur: 4.5, share: 0.16 });
    b.vul = 1.9;
    yield* b.act('stuck', b.cfg.stuck);
    b.vul = PLAIN;
  },

  // Throws his shield across the road, along the row you are in. He has nothing to hide behind until it is back.
  *toss(b, loops = 1) {
    const s = b.sim, r = 1.15;
    let a = s.x > 0 ? -1 : 1;
    for (let i = 0; i < loops; i++, a = -a) {
      const aim = (i ? 0.8 : 1.15) / b.fast, x = b.x, y = b.y - 0.6;
      const path = (row) => [[0, x, y], [0.34, a * 5.4, row + (y - row) * 0.3], [0.5, a * 5.9, row], [0.98, -a * 5.9, row], [1.14, -a * 5.4, row + (y - row) * 0.3], [1.55, x, y]];
      const h = s.hazard('disc', { x, y, hw: r, aim, share: b.share, row: s.y, from: a * 5.2, to: -a * 5.2, cross: [0.5, 0.98], pts: path(s.y), track: true, look: 'shield' });
      yield* b.act('throwAim', aim, (f) => {
        if (f < 0.55) { h.row += clamp(s.y - h.row, -8 * b.dt, 8 * b.dt); h.pts = path(h.row); } else b.commit(h);
      });
      b.away = true;
      b.vul = 1.7;
      yield* b.act('thrown', 1.55, () => b.slide(x, 1.5));
      b.away = false;
      b.vul = PLAIN;
    }
  },

  // Swings his sword round in a wide circle, so get back. Then he drives it into the road, and it is only safe right in
  // front of him. He starts with the blow that is meant for where you stand.
  *cleave(b, n = 2) {
    const s = b.sim;
    let round = s.y > 0.5;
    for (let i = 0; i < n; i++, round = !round) {
      const aim = (i ? 1.1 : 1.45) / b.fast;
      const h = round ? s.hazard('spot', { x: 0, y: HOLD, r: 8.7, dur: aim, share: b.share, look: 'cleave' })
        : s.hazard('refuge', { x: 0, y: 5.2, r: 3.2, dur: aim, share: b.share, look: 'plunge' });
      yield* b.act(round ? 'cleaveAim' : 'plungeAim', aim, () => b.slide(0, 6));
      while (h.part === undefined) yield;
      yield* b.act(round ? 'cleave' : 'plunge', 0.3);
    }
    b.vul = 1.9;
    yield* b.act('stuck', b.cfg.stuck);
    b.vul = PLAIN;
  },

  // One blow after another, until he is out of breath.
  *storm(b, n = 3) {
    for (let i = 0; i < n; i++) yield* slam(b, [clamp(b.sim.x, -3.7, 3.7)], 0.8 / b.fast);
    yield* b.stun(b.cfg.stuck + 1.2, 2.2);
  },

  // Tears the road open in a line from wall to wall, except in one place.
  *wave(b, n = 1) {
    const s = b.sim;
    for (let i = 0; i < n; i++) {
      const aim = (i ? 0.55 : 0.9) / b.fast, g = b.far(2.6);
      s.hazard('wave', { y: b.y - 1.6, v: 6.4, aim, gaps: [[g - 2.3, g + 2.3]], share: b.share, look: b.cfg.wave || 'spikes' });
      yield* b.act('waveAim', aim, () => b.slide(0, 3));
      yield* b.act('waved', i < n - 1 ? 0.5 : 1.2);
    }
  },

  // Up out of sight, then down on your head.
  *leap(b) {
    const s = b.sim, up = 0.45, hang = 1.25 / b.fast, x = b.x, y = b.y;
    yield* b.act('leapAim', 0.45 / b.fast);
    const h = s.hazard('spot', { x: s.x, y: s.y, r: 2.8, dur: up + hang, share: b.share, look: 'shadow', track: true });
    b.vul = 0;
    yield* b.act('leap', up, (f) => { b.z = ease(f) * 18; });
    yield* b.act('hang', hang - 0.25, (f) => {
      if (f < 0.34) { h.x = clamp(h.x + clamp(s.x - h.x, -8 * b.dt, 8 * b.dt), -3.6, 3.6); h.y += clamp(s.y - h.y, -8 * b.dt, 8 * b.dt); } else b.commit(h);
      b.x = h.x; b.y = h.y + 1.6;
    });
    yield* b.act('drop', 0.25, (f) => { b.z = 18 * (1 - f * f); });
    b.z = 0;
    while (h.part === undefined) yield;
    b.vul = 2.1;
    yield* b.act('stuck', b.cfg.stuck + 0.3, () => b.front(6));
    b.vul = PLAIN;
    yield* b.back();
  },

  // Throws bombs. Shoot one empty and it goes back to where it came from.
  *bombs(b, n = 2) {
    const s = b.sim, from = s.rand() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      yield* b.act('throwAim', 0.6 / b.fast, () => b.slide(0, 3));
      const x = n > 1 ? from * (i % 2 ? -2.6 : 2.6) : clamp(s.x, -3, 3), hp = Math.round(b.max * b.cfg.bomb);
      s.hazard('ball', { x: b.x, y: b.y, z: 3, x0: b.x, y0: b.y, x1: x, y1: 9.4, k: 0, v: 2.7, r: 2.5, hp, max: hp, flash: 0, back: false, share: b.share, worth: 0.06, daze: 2.2, look: 'bomb' });
      yield* b.act('threw', 1.1 / b.fast);
    }
    yield* b.act('prowl', 1.4, () => b.slide(s.x * 0.5, 2.5));
  },

  // Lightning marches across the road from one wall to the other. Step into the strip it has just left.
  *march(b, n = 4) {
    const s = b.sim, a = s.x < 0 ? -1 : 1, aim = 0.95 / b.fast, gap = 0.46 / b.fast, w = 10.4 / n;
    for (let i = 0; i < n; i++) s.hazard('strip', { x: a * (5.2 - (i + 0.5) * w), hw: w / 2 + 0.1, y1: 13, dur: aim + i * gap, share: b.share, look: b.cfg.march || 'bolt' });
    yield* b.act('call', aim + (n - 1) * gap + 0.1, () => b.slide(0, 2));
    b.vul = 1.9;
    yield* b.act('stuck', b.cfg.stuck);
    b.vul = PLAIN;
  },

  // Lightning strikes every other square of the road, like on a chess board, and then the squares in between. The first
  // blow is meant for the square you are in.
  *chess(b, n = 2) {
    const s = b.sim, rows = [-7.5, -0.9, 3.5, 8.6], mine = (s.x > 0 ? 1 : 0) + (s.y < rows[1] ? 0 : s.y < rows[2] ? 1 : 2);
    for (let k = 0; k < n; k++) {
      const aim = (k ? 0.95 : 1.4) / b.fast, marks = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) if ((r + c + mine + k) % 2 === 0) marks.push(s.hazard('band', { x: c ? 2.8 : -2.8, hw: 2.8, y0: rows[r], y1: rows[r + 1], dur: aim, share: b.share, look: 'bolt' }));
      yield* b.act('call', aim, () => b.slide(0, 2));
      while (marks[0].part === undefined) yield;
    }
    b.vul = 1.9;
    yield* b.act('stuck', b.cfg.stuck);
    b.vul = PLAIN;
  },
};
