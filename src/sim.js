// The rules of the game, with no graphics or sound, so the browser and the test bot run the same code.
// Anything worth seeing or hearing is reported through the `fx` callbacks.
import { ROAD, RANK, SQUAD, ENEMIES, WEAPONS, MOST, UPGRADES, BOOSTS, ASSISTS, BOMB } from './data.js';
import { tune } from './trees.js';
import { tricks, MARK } from './tricks.js';
import { Boss } from './boss.js';
import { CROWD, RUN } from './bosskit.js';
import { HAZARDS } from './hazards.js';
import { ASSIST } from './assists.js';
import { FLOW, REACH, roomFor, makeGate, stepGate, faceOf, isBad, shootGate, frontRank } from './gates.js';

export const HMAX = 2700;   // most enemies alive at once
export const PMAX = 700;    // most shots in the air
export const KINDS = { bullet: 0, pellet: 1, bounce: 2, boomerang: 3, rocket: 4, flame: 5, arc: 6 };

const CELL = 0.5, GX = 26, GY = 132, OX = -6.5, OY = -4;   // lookup grid for finding enemies
const GRAVITY = 26;
const PUSH = 0.18;              // how long an enemy is thrown back by a burst, in seconds
const ONE = [0], TWINS = [-0.17, 0.17];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Soldiers stand in a sunflower pattern, so any number of them makes a tidy round crowd.
const SUNX = new Float32Array(SQUAD.drawn), SUNY = new Float32Array(SQUAD.drawn);
for (let i = 0; i < SQUAD.drawn; i++) {
  const r = Math.sqrt(i + 0.35), a = i * 2.39996;
  SUNX[i] = Math.cos(a) * r;
  SUNY[i] = Math.sin(a) * r * 0.82;
}

export class Sim {
  // kit: { squad, rate, damage } upgrade levels, plus weapon and hero ids and what was taken from their trees (parts, skills).
  constructor(level, kit, { seed = 1, fx = {} } = {}) {
    this.level = level;
    this.kit = kit;
    this.fx = fx;
    this.rand = rng(seed);
    this.state = 'ready';            // ready, run, pick, won, lost
    this.time = 0;

    this.weapon = tune(WEAPONS, kit.weapon, kit.parts);
    this.kind = KINDS[this.weapon.kind];
    this.rateMul = 1 + UPGRADES.rate.step * kit.rate;
    this.dmgMul = 1 + UPGRADES.damage.step * kit.damage;
    this.mods = { rate: 1, dmg: 1, pierce: 0, gate: 1, barrier: 1, boss: 1, frost: 0, chain: 0, armour: 0 };
    this.taken = [];

    this.n = SQUAD.start + UPGRADES.squad.step * kit.squad;
    this.best = this.n;
    this.x = this.tx = this.vx = 0;
    this.y = this.ty = this.vy = 0;
    this.low = ROAD.rows[0];         // the last row it fits in. How far down that is depends on the screen
    this.wind = 0;                   // how fast a dragon's wings push the squad sideways
    this.spin = 0;                   // how far the minigun has spun up
    this.steady = 1;                 // 1 once the squad stands still, 0 on the move
    this.shotAcc = 0;
    this.shotNo = 0;
    this.count = 0;                  // for weapons whose every so many shots is a special one
    this.red = 0;                    // how long the minigun has been at full speed
    this.fury = 0;                   // 0..1, goes up with every enemy that falls
    this.force = 0;                  // damage the squad fires per second
    this.fires = [];                 // where the road is on fire
    this.bossFire = 0;               // seconds the boss keeps burning
    this.alight = 0;                 // seconds until the last burning enemy is out
    this.stormT = 2;
    this.armourAcc = 0;

    this.kills = 0;
    this.coins = 0;
    this.lostBy = {};

    this.assist = kit.hero ? tune(ASSISTS, kit.hero, kit.skills) : null;
    this.charge = 0;
    this.helpers = [];               // assists that are at work
    this.dome = 0;                   // radius of the shield dome while it is up
    this.cover = 1;                  // how much faster the squad fires while an assist covers it
    this.medic = 0;                  // seconds in which lost soldiers get back up, and how many are about to
    this.hurt = 0;
    this.crates = 0;
    this.queue = [];                 // blasts that go off after a delay
    this.hazards = [];               // a boss's attacks, on their way or already there
    this.gifts = [];                 // a row of gates to choose one from
    this.softAcc = 0;
    this.rapid = 0;                  // seconds of rapid fire left from a yellow gate
    this.frostT = 8;
    this.frozen = 0;
    this.slow = 1;                   // the horde's speed: 0 while frozen
    this.slowBoss = 1;
    this.still = 0;                  // the ground shakes: the horde does not get anywhere

    // horde
    this.hn = 0;
    this.nextId = 1;
    for (const k of ['hx', 'hy', 'hhp', 'hhome', 'hflash', 'hphase', 'hmax', 'hpush', 'hline', 'hburn', 'hheat', 'hstun']) this[k] = new Float32Array(HMAX);
    this.ht = new Uint8Array(HMAX);
    this.hid = new Int32Array(HMAX);
    this.hcut = new Int32Array(HMAX);
    this.hrun = new Uint8Array(HMAX);      // 3 runs along the wall. In a boss fight, 1 still attacks, 2 runs straight down the road, 0 stands in the crowd
    this.herd = [this.hx, this.hy, this.hhp, this.hhome, this.hflash, this.hphase, this.hmax, this.hpush, this.hline, this.ht, this.hid, this.hcut, this.hrun, this.hburn, this.hheat, this.hstun];
    this.first = new Int32Array(GX);       // the enemy closest to the squad in each column of the grid
    this.head = new Int32Array(GX * GY);
    this.link = new Int32Array(HMAX);

    // shots
    this.pn = 0;
    for (const k of ['px', 'py', 'pz', 'pvx', 'pvy', 'pvz', 'pd', 'pl', 'pa', 'pb', 'pc']) this[k] = new Float32Array(PMAX);
    this.pk = new Uint8Array(PMAX);
    this.pp = new Int16Array(PMAX);
    this.plast = new Int32Array(PMAX);
    this.pm = new Uint8Array(PMAX);        // a mark on shots that are not like the others
    this.shotId = 1;

    // the ranks still to come
    this.plan = [];
    for (const w of level.waves) for (let r = 0; r < w.rows; r++) {
      const beat = w.big ? r % w.big : -1;
      this.plan.push({ cols: beat === w.big - 1 || beat === w.big - 2 ? 0 : w.cols, big: w.big && beat === w.big - 2 ? (w.cols > 11 ? 7 : 5) : 0, fill: w.fill ?? 1, kegs: w.kegs && r % w.kegs === w.kegs - 1 ? 2 : 0 });
    }
    this.packs = (level.packs || []).map((p) => ({ ...p, next: p.t }));      // wolves, a few at a time
    this.total = this.plan.reduce((n, p) => n + p.cols * p.fill * ENEMIES[0].coin + p.big * ENEMIES[1].coin, 0);
    this.ri = 0;
    this.march = 0;
    this.hpNow = this.hpAt(0);
    this.boss = null;
    this.bossWait = 1.5;
    this.arena = false;              // the boss has smashed the lane walls and the whole road is open
    for (let y = ROAD.start; y < ROAD.far; y += RANK.dy) this.spawnRank(y);
    this.ri0 = this.ri;               // ranks already on the road at the start

    // side lanes
    this.lanes = [level.left, level.right].map((plan, i) => ({
      side: i, x: ROAD.lanes[i * 2], plan: plan || [], si: 0, seg: null, vault: null, gates: [], bombs: [], acc: 0, made: 0, room: 0,
    }));
    for (const L of this.lanes) this.stepPlan(L, true);
  }

  get shown() { return Math.min(this.n, SQUAD.drawn); }
  get spread() { return lerp(0.42, 0.3, clamp((this.shown - 12) / 60, 0, 1)); }
  get radius() { return this.spread * Math.sqrt(this.shown + 0.35); }
  get progress() { return clamp(this.ri / this.plan.length, 0, 1); }
  get way() { return clamp((this.ri - this.ri0) / (this.plan.length - this.ri0), 0, 1); }   // the same, counted from the start of the level
  get done() { return this.state === 'won' ? 1 : (this.way + (this.boss ? clamp(1 - this.boss.hp / this.boss.max, 0, 1) : 0)) / 2; }      // how much of the level is behind you
  slotX(i, x = this.x) { return clamp(x + SUNX[i] * this.spread, -ROAD.half + 0.35, ROAD.half - 0.35); }
  slotY(i, y = this.y) { return y + SUNY[i] * this.spread; }
  get middle() { return this.level.split || 0; }      // splits the open road into a near and a far half
  // The share of the soldiers you can see that stand past this row.
  past(row) {
    let k = 0;
    for (let i = 0; i < this.shown; i++) if (this.slotY(i) > row) k++;
    return k / Math.max(1, this.shown);
  }

  start() { if (this.state === 'ready') this.state = 'run'; }

  // ------------------------------------------------------------ one tick
  step(dt) {
    if (this.state !== 'run' && !(this.state === 'won' && this.fade > 0)) return;
    this.time += dt;
    if (this.state === 'won') this.fade -= dt;
    if (this.wind) this.tx = clamp(this.tx + this.wind * dt, -4.4, 4.4);
    const was = this.x;
    this.x += (this.tx - this.x) * (1 - Math.exp(-dt * 20));
    this.vx = (this.x - was) / dt;
    const from = this.y;
    this.y += (this.ty - this.y) * (1 - Math.exp(-dt * 20));
    this.vy = (this.y - from) / dt;

    if (this.mods.frost) {
      this.frostT -= dt;
      if (this.frostT <= 0) { this.frostT = 11; this.frozen = 3; this.fx.freeze?.(); }
    }
    this.frozen = Math.max(0, this.frozen - dt);
    this.still = Math.max(0, this.still - dt);
    this.slow = this.frozen > 0 || this.still > 0 ? 0 : 1;
    this.slowBoss = this.frozen > 0 ? 0.4 : 1;

    this.stepRanks(dt);
    for (const L of this.lanes) this.stepLane(L, dt);
    this.buildGrid();
    if (this.state === 'run') this.fire(dt);
    this.stepShots(dt);
    this.stepQueue(dt);
    this.stepFire(dt);
    this.stepHorde(dt);
    if (this.boss) this.boss.step(dt * this.slowBoss);
    this.stepHazards(dt * this.slowBoss);
    this.stepGifts(dt);
    this.stepHelpers(dt);
    this.sweepDead();
    this.stepPicks();
  }

  // ------------------------------------------------------------ the horde
  // A grunt's health in a rank. It grows quickly at first, then steadily.
  hpAt(rank) { return (this.kit.foe || 1) * this.level.hp[0] * Math.pow(this.level.hp[1] / this.level.hp[0], Math.pow(Math.min(1, rank / this.plan.length), 0.55)); }
  get hpFront() { return this.hpAt(frontRank(this)); }
  spawnRank(y) {
    const p = this.plan[this.ri] || { cols: RANK.cols, big: 0, fill: 1 };
    this.hpNow = this.hpAt(this.ri);
    const odd = this.ri & 1;
    this.ri++;
    if (p.big) {
      const gap = Math.min(0.757, (2 * ROAD.mid - 0.2) / p.big);
      for (let i = 0; i < p.big; i++) this.addEnemy((i - (p.big - 1) / 2) * gap, y, 1);
      return;
    }
    const kegs = p.kegs ? [0, 1].map((k) => ((this.rand() + k) * p.cols * 0.5) | 0) : null;
    for (let c = 0; c < p.cols; c++) {
      if (p.fill < 1 && this.rand() > p.fill) continue;
      const x = (c - (p.cols - 1) / 2 + (odd ? 0.25 : -0.25)) * RANK.dx + (this.rand() - 0.5) * 0.07;
      this.addEnemy(x, y + (this.rand() - 0.5) * 0.08, kegs?.includes(c) ? 3 : 0);
    }
  }
  // Wolves in a double file between the horde and the lane wall. They overtake everyone.
  sendPack(p) {
    const side = p.side || (this.rand() < 0.5 ? -1 : 1);
    for (let i = 0; i < p.n; i++) {
      const e = this.addEnemy(side * (i & 1 ? 2.5 : 2.2), ROAD.far + i * 0.62, 2);
      if (e < 0) return;
      this.hrun[e] = 3;
      this.hhp[e] = this.hmax[e] = this.hpFront * ENEMIES[2].hp;
    }
    this.fx.pack?.(side);
  }

  addEnemy(x, y, type) {
    if (this.hn >= HMAX) return -1;
    const i = this.hn++;
    this.hx[i] = this.hhome[i] = x;
    this.hy[i] = y;
    this.ht[i] = type;
    this.hhp[i] = this.hmax[i] = this.hpNow * ENEMIES[type].hp;
    this.hflash[i] = 0;
    this.hphase[i] = this.rand() * 6.283;
    this.hid[i] = this.nextId++;
    this.hcut[i] = 0;
    this.hrun[i] = 0;
    this.hpush[i] = -1;
    this.hburn[i] = 0;
    this.hstun[i] = -9;
    return i;
  }

  stepRanks(dt) {
    if (!this.arena) {
      this.march += this.level.speed * this.slow * dt;
      while (this.march >= RANK.dy) { this.march -= RANK.dy; this.spawnRank(ROAD.far - this.march); }
      if (this.ri < this.plan.length) for (const p of this.packs) if (this.time >= p.next && !(this.time > p.until)) { p.next += p.every; this.sendPack(p); }
    }
    if (!this.boss && this.ri >= this.plan.length) {
      this.bossWait -= dt;
      if (this.bossWait <= 0) {
        const b = this.level.boss;
        this.boss = new Boss(this, b.id, Math.round(b.hp * clamp(Math.sqrt(this.n / b.squad), 0.6, 2) * (this.kit.foe || 1)));
        this.fx.bossIn?.(this.boss);
      }
    }
  }

  // The boss has landed. The gates stop, the lane walls go down and the horde falls back into a crowd around the fight.
  // Past `end` there is no road left at all.
  openArena(y, end = 1e9) {
    this.arena = true;
    for (let i = 0; i < this.hn; i++) if (this.hy[i] > end) this.hhp[i] = 0;
    for (const L of this.lanes) { L.plan = []; L.seg = L.vault = null; L.gates.length = L.bombs.length = 0; }
    this.fx.arena?.(y);
    this.clearAround(0, y, 4.6);
    const { hy, hhp, hhome, hline } = this, wide = (ROAD.half - 0.4) / (ROAD.mid - 0.25), close = Math.min(ROAD.wall + 1, this.y + 7);
    let front = 1e9, near = 0;
    for (let i = 0; i < this.hn; i++) if (hhp[i] > 0 && hy[i] > close) front = Math.min(front, hy[i]);
    const back = Math.max(0, CROWD - front);
    for (let i = 0; i < this.hn; i++) {
      if (hhp[i] <= 0) continue;
      if (hy[i] <= close) { this.hrun[i] = 1; continue; }       // too close to turn round
      this.hrun[i] = 0;
      hline[i] = hy[i] + back;
      hhome[i] *= wide;
      if (hline[i] < CROWD + 7) near++;
    }
    // After a one-sided level there may be few left, so more come up to watch.
    for (let r = 0; r < 12 && near < 190 && end > CROWD; r++) for (let c = 0; c < 20; c++, near++) {
      const i = this.addEnemy((c - 9.5) * 0.5 + (this.rand() - 0.5) * 0.3, CROWD + 13 + r * 0.6 + this.rand() * 0.3, 0);
      if (i >= 0) hline[i] = CROWD + r * 0.6 + this.rand() * 0.3;
    }
  }

  // A line of runners from wall to wall, with a gap of width w around x. Type 2 are wolves.
  wall(x, w, rows, type = 0) {
    const wide = type === 2 ? 0.62 : 0.44, half = Math.round(4.84 / wide);
    for (let r = 0; r < rows; r++) for (let c = -half; c <= half; c++) {
      const at = c * wide + (r % 2 ? 0.1 : -0.1);
      if (Math.abs(at - x) < w / 2) continue;
      const i = this.addEnemy(at + (this.rand() - 0.5) * 0.08, CROWD - 0.6 + r * (type === 2 ? 0.95 : 0.6) + this.rand() * 0.15, type);
      if (i >= 0) this.hrun[i] = 2;
    }
    this.fx.stampede?.(x, w);
  }

  stepHorde(dt) {
    const v = this.level.speed * this.slow, R = this.radius, reach = (R * 0.86 + 0.28) ** 2, sx = this.x, sy = this.y, row = sy + 0.15, near = ROAD.wall + sy * (sy > 0 ? 2 : 1), midAim = clamp(sx, -2, 2) * 0.75;
    const { hx, hy, hhp, hhome, hflash, hrun, hpush, hline, hstun } = this, drift = 1.4 * dt, step = v * dt, walk = 8 * dt * this.slow, chase = 6 * dt * this.slow;
    for (let i = 0; i < this.hn; i++) {
      if (hhp[i] <= 0) continue;
      if (hflash[i] > 0) hflash[i] -= dt * 7;
      const home = hhome[i], run = hrun[i];
      let x = hx[i], y = hy[i];
      if (this.arena && !run) {
        if (y !== hline[i]) hy[i] = y + clamp(hline[i] - y, -walk, walk);
        if (x !== home) hx[i] = x + clamp(home - x, -walk, walk);
        continue;
      }
      if (hstun[i] > -4 && (hstun[i] -= dt) > 0) continue;
      if (hpush[i] > -2) {
        hpush[i] -= dt;
        if (hpush[i] > 0) { hy[i] = y + 3.4 * dt; continue; }
      }
      if (run === 2) {
        y -= RUN * dt * this.slow;
        if (y < -7) { hhp[i] = 0; continue; }
      } else if (run === 3) {
        // Wolves keep to the wall, and jump at you from the side once they are past it.
        const from = y;
        y -= step * ENEMIES[2].pace;
        if (y < ROAD.wall - 1.5) { const m = (y - sy < 3 ? 9 : 2) * dt * this.slow; x += clamp(sx + home * 0.2 - x, -m, m); }
        if (y < row) y = Math.min(row, from + chase);       // if you have stepped past them, they turn round
      } else if (y > ROAD.wall) {
        y -= y < near ? step * (1 + (RANK.rush - 1) * Math.min(1, (near - y) / 2.5)) : step;
        if (x !== home) x += clamp(home - x, -drift, drift);
      } else {
        // Past the walls they break into a run, sooner if you have stepped forward, and at the last moment they swing round
        // to wherever you are.
        const k = clamp((near - y) / 2.5, 0, 1), from = y;
        y -= step * (1 + (RANK.rush - 1) * k);
        if (y - sy > 2.4) { const m = 1.7 * dt * this.slow; x += clamp(midAim + home * 0.55 - x, -m, m); }
        else { const m = 7.5 * dt * this.slow; x += clamp(sx + home * 0.12 - x, -m, m); }
        if (y < row) y = Math.min(row, from + chase);
      }
      hx[i] = x;
      hy[i] = y;
      if (y - sy > 4) continue;
      const dx = x - sx, dy = (y - sy) * 1.15;
      if (dx * dx + dy * dy < reach && !this.safe) {
        // Those a boss sends take one soldier you can see each, however big the squad is.
        const cost = Math.ceil(ENEMIES[this.ht[i]].cost * (run === 2 ? Math.max(1, this.n / SQUAD.drawn) : 1));
        hhp[i] = 0;                  // it reached the squad, so it earns nothing
        this.fx.clash?.(x, y, this.ht[i]);
        this.lose(cost, x, y, 'horde');
        if (this.state !== 'run') return;
      }
    }
  }

  hurtEnemy(i, dmg) {
    const d = Math.min(this.hhp[i], dmg);
    this.hhp[i] -= dmg;
    this.hflash[i] = 1;
    if (this.hhp[i] <= 0) this.dead(i);
    return d;
  }

  dead(i) {
    const type = this.ht[i];
    this.hhp[i] = 0;
    this.kills++;
    this.coins += ENEMIES[type].coin * this.level.pay.horde / this.total;
    if (this.assist) this.charge = Math.min(this.assist.need, this.charge + ENEMIES[type].cost * (this.helpers.some((a) => !a.late) ? this.assist.busy || 0 : 1));     // its own kills don't count
    this.fx.kill?.(this.hx[i], this.hy[i], type);
    if (this.weapon.wild && this.hburn[i] > 0) this.spreadFire(i);
    if (this.weapon.fury) this.fury = Math.min(1, this.fury + 0.05);
    if (type === 3) { const hp = this.hmax[i] / ENEMIES[3].hp; this.queue.push({ t: 0.06, x: this.hx[i], y: this.hy[i], r: ENEMIES[3].blast, budget: hp * 16, per: hp * 2, keg: true }); }
    if (this.mods.chain && this.rand() < this.mods.chain) {
      this.queue.push({ t: 0.08, x: this.hx[i], y: this.hy[i], r: 1.05, budget: this.hpNow * 5, per: this.hpNow * 1.5, small: true });
    }
  }

  sweepDead() {
    for (let i = this.hn - 1; i >= 0; i--) {
      if (this.hhp[i] > 0) continue;
      const j = --this.hn;
      if (i !== j) for (const a of this.herd) a[i] = a[j];
    }
  }

  buildGrid() {
    const { head, link, hx, hy, first } = this;
    head.fill(-1);
    first.fill(-1);
    for (let i = 0; i < this.hn; i++) {
      let g = ((hy[i] - OY) / CELL) | 0, c = ((hx[i] - OX) / CELL) | 0;
      if (g < 0) g = 0; else if (g >= GY) g = GY - 1;
      if (c < 0) c = 0; else if (c >= GX) c = GX - 1;
      const k = g * GX + c;
      link[i] = head[k];
      head[k] = i;
      if (first[c] < 0 || hy[i] < hy[first[c]]) first[c] = i;
    }
  }

  // The closest enemy in front of a shot at x that covered ya..yb this tick.
  nearest(x, ya, yb, skip) {
    const g0 = Math.max(0, ((ya - 0.45 - OY) / CELL) | 0), g1 = Math.min(GY - 1, ((yb + 0.45 - OY) / CELL) | 0);
    const c0 = Math.max(0, ((x - 0.42 - OX) / CELL) | 0), c1 = Math.min(GX - 1, ((x + 0.42 - OX) / CELL) | 0);
    let best = -1, by = 1e9;
    for (let g = g0; g <= g1; g++) for (let c = c0; c <= c1; c++) {
      for (let e = this.head[g * GX + c]; e >= 0; e = this.link[e]) {
        if (this.hhp[e] <= 0) continue;
        const ey = this.hy[e], r = ENEMIES[this.ht[e]].radius, dx = this.hx[e] - x;
        if (ey >= by || dx > r || dx < -r || ey < ya - r || ey > yb + r || this.hid[e] === skip) continue;
        best = e; by = ey;
      }
    }
    return best;
  }

  // Damage shared out among everything within r. Barriers, bombs and bosses take `big`.
  splash(x, y, r, budget, per, big = 0) {
    const g0 = Math.max(0, ((y - r - OY) / CELL) | 0), g1 = Math.min(GY - 1, ((y + r - OY) / CELL) | 0);
    const c0 = Math.max(0, ((x - r - OX) / CELL) | 0), c1 = Math.min(GX - 1, ((x + r - OX) / CELL) | 0);
    for (let g = g0; g <= g1 && budget > 0; g++) for (let c = c0; c <= c1 && budget > 0; c++) {
      for (let e = this.head[g * GX + c]; e >= 0 && budget > 0; e = this.link[e]) {
        if (this.hhp[e] <= 0) continue;
        const dx = this.hx[e] - x, dy = this.hy[e] - y;
        if (dx * dx + dy * dy < r * r) budget -= this.hurtEnemy(e, Math.min(per, budget));
      }
    }
    if (big && this.boss) this.boss.hit(x, y - r, y + r, big);
  }

  // Throws back the enemies around a burst. Each needs a moment before it can be thrown again, so this slows the horde but cannot stop it.
  // k: how much further than usual. Whoever is thrown further takes longer to be ready for the next one.
  knock(x, y, r, k = 1) {
    const ready = -0.7 * k ** 0.9;
    const g0 = Math.max(0, ((y - r - OY) / CELL) | 0), g1 = Math.min(GY - 1, ((y + r - OY) / CELL) | 0);
    const c0 = Math.max(0, ((x - r - OX) / CELL) | 0), c1 = Math.min(GX - 1, ((x + r - OX) / CELL) | 0);
    for (let g = g0; g <= g1; g++) for (let c = c0; c <= c1; c++) for (let e = this.head[g * GX + c]; e >= 0; e = this.link[e]) {
      if (this.hpush[e] <= ready && (this.hx[e] - x) ** 2 + (this.hy[e] - y) ** 2 < r * r) this.hpush[e] = (this.ht[e] ? PUSH * 0.5 : PUSH) * k;
    }
  }

  clearAround(x, y, r) {
    for (let i = 0; i < this.hn; i++) {
      if (this.hhp[i] > 0 && (this.hx[i] - x) ** 2 + (this.hy[i] - y) ** 2 < r * r) this.dead(i);
    }
  }

  // ------------------------------------------------------------ the squad
  fire(dt) {
    const w = this.weapon, shooters = Math.min(this.n, w.guns || SQUAD.shooters), shown = this.shown;
    if (shooters <= 0) return;
    this.rapid = Math.max(0, this.rapid - dt);
    const still = Math.abs(this.vx) < 1.6 && Math.abs(this.vy) < 1.6;
    this.steady = clamp(this.steady + (still ? 4 : -4) * dt, 0, 1);
    let rate = shooters * w.rate * this.rateMul * this.mods.rate * this.haste;
    if (w.run) rate *= 1 + w.run * (1 - this.steady);
    if (w.fury) { this.fury = Math.max(0, this.fury - dt * 0.7); rate *= 1 + w.fury * this.fury; }
    if (w.spin) {
      this.spin = clamp(this.spin + (!still ? -dt / w.rest : this.spin < 1 || !w.over ? dt / w.spin : (dt * w.over) / 5), 0, 1 + (w.over || 0));
      this.red = this.spin < 1 ? 0 : this.red + dt;
      rate *= this.spin > 1 ? this.spin : lerp(w.low, 1, this.spin);
    }
    const each = w.twin ? 2 : Math.max(1, (w.pellets || 0) / 5);       // shots in the air for every shot fired
    const load = Math.max(1, (rate * each) / MOST[w.kind]), dmg = w.dmg * this.dmgMul * this.mods.dmg * (this.n / shooters) * load * (w.aim ? 1 + w.aim * this.steady : 1);
    this.force = (rate / load) * dmg;
    this.shotAcc += (rate / load) * dt;
    if (w.storm) this.stepStorm(dt);
    while (this.shotAcc >= 1) {
      this.shotAcc--;
      this.shotNo = (this.shotNo + 0.6180339887) % 1;
      this.count++;
      const i = (this.shotNo * shown) | 0, x = this.slotX(i), y = this.slotY(i) + 0.55;
      this.fx.shot?.(i, x, y);
      if (this.kind === 0) {
        if (w.gold && this.count % 10 === 0) this.mark(this.shoot(0, x, y, 0, w.speed * 1.25, dmg * w.gold, w.range / w.speed, this.mods.pierce), MARK.gold);
        else for (const s of w.twin ? TWINS : ONE) {
          const p = this.shoot(0, x + s, y, (this.rand() - 0.5) * w.fan, w.speed, dmg * (w.twin || 1), w.range / w.speed, this.mods.pierce + (w.core && this.rand() < w.core ? 1 : 0));
          if (w.hot && this.red > w.hot) this.mark(p, MARK.hot);
        }
      } else if (this.kind === 1) {
        if (w.slug && this.count % 3 === 0) { this.mark(this.shoot(1, x, y, 0, w.speed * 1.2, dmg * w.pellets * w.slug, (w.range * 1.3) / (w.speed * 1.2), 1 + this.mods.pierce), MARK.slug); continue; }
        const n = Math.round(w.pellets * (w.both && this.count % 4 === 0 ? w.both : 1)), wide = w.spread * (n > w.pellets ? 1.5 : 1);
        for (let k = 0; k < n; k++) {
          const a = ((k + this.rand()) / n - 0.5) * 2 * wide;
          this.shoot(1, x, y, Math.sin(a) * w.speed, Math.cos(a) * w.speed, dmg, (w.range * (0.8 + this.rand() * 0.35)) / w.speed, this.mods.pierce);
        }
      } else if (this.kind === 2) {
        const p = this.shoot(2, x, y, 0, 0, dmg, 1, w.bounces + this.mods.pierce);
        if (p >= 0) { if (w.first) this.mark(p, MARK.first); this.lob(p, true); }
      } else if (this.kind === 3) {
        const p = this.shoot(3, x, y, 0, 0, dmg, w.time, 0);
        if (p >= 0) {
          this.pa[p] = x; this.pb[p] = y; this.pc[p] = this.y;
          this.pvx[p] = (this.rand() < 0.5 ? -1 : 1) * w.swing * (0.6 + this.rand() * 0.7);
          this.pvz[p] = dmg * (w.cuts + 2 * this.mods.pierce);     // damage left on this pass
          if (w.ring && this.count % 3 === 0) this.mark(p, MARK.ring);
        }
      } else if (this.kind === 4) {
        const giant = w.giant && this.count % 6 === 0;
        this.mark(this.shoot(4, x, y, (this.rand() - 0.5) * 1.6, w.speed * 0.4, giant ? dmg * w.giant : dmg, 9, 0), giant ? MARK.giant : 0);
      } else if (this.kind === 5) {
        const a = (this.rand() - 0.5) * w.fan, v = w.speed * (0.9 + this.rand() * 0.2), p = this.shoot(5, x, y, Math.sin(a) * v, Math.cos(a) * v, dmg, w.range / w.speed, 0);
        if (p >= 0) this.pvz[p] = dmg * (w.cuts + 1.5 * this.mods.pierce);
      } else this.zap(x, y, dmg, w);
    }
  }
  // How much faster everyone fires than usual.
  get haste() { return (this.rapid ? 1.7 : 1) * this.cover; }
  mark(p, m) { if (p >= 0) this.pm[p] = m; }

  // Lightning: strikes the closest thing ahead and jumps on from there.
  zap(x, y, dmg, w) {
    let e = -1, best = 1e9;
    for (const d of [0, -0.75, 0.75, -1.5, 1.5]) {
      const k = this.nearest(x + d, y, y + w.range, -1);
      if (k >= 0 && this.hy[k] + Math.abs(d) * 1.4 < best) { best = this.hy[k] + Math.abs(d) * 1.4; e = k; }
    }
    const pts = [[x, y]], big = this.hitBig(x, y, Math.min(y + w.range, best), dmg * w.big);
    if (big) { pts.push([x, big]); this.fx.arc?.(pts, true); return; }
    if (e < 0) { this.fx.arc?.([[x, y], [x + (this.rand() - 0.5) * 2, y + 5]], false); return; }
    const id = (this.shotId = (this.shotId + 2) & 0x3fffffff), first = [this.hx[e], this.hy[e]];
    this.chain(e, dmg, w.jumps + this.mods.pierce, id, pts, w);
    if (!w.fork) return;
    const next = this.leap(...first, id, w);
    if (next >= 0) this.chain(next, dmg, Math.round((w.jumps + this.mods.pierce - 1) * w.fork), id, [first], w);
  }
  chain(e, dmg, jumps, id, pts, w) {
    const was = dmg;
    let ex = 0, ey = 0;
    for (let j = 0; j < jumps && e >= 0; j++) {
      ex = this.hx[e]; ey = this.hy[e];
      pts.push([ex, ey]);
      this.hcut[e] = id;
      this.hurtEnemy(e, dmg);
      if (w.stun) this.stun(e, w);
      if (w.gain) dmg *= w.gain;
      this.fx.hit?.(ex, ey, 6);
      e = this.leap(ex, ey, id, w);
    }
    const end = w.wire && this.wire(ex, ey, was * w.big * w.wire);
    if (end) pts.push(end);
    this.fx.arc?.(pts, !!end);
    if (w.over) this.queue.push({ t: 0.03, x: ex, y: ey, r: 1.1, budget: dmg * w.over * 2, per: dmg * w.over, small: true });
  }
  // The closest enemy that this strike has not hit yet, or -1.
  leap(x, y, id, w) {
    const r = w.leap, g0 = Math.max(0, ((y - r - OY) / CELL) | 0), g1 = Math.min(GY - 1, ((y + r - OY) / CELL) | 0), c0 = Math.max(0, ((x - r - OX) / CELL) | 0), c1 = Math.min(GX - 1, ((x + r - OX) / CELL) | 0);
    let near = r * r, e = -1;
    for (let g = g0; g <= g1; g++) for (let c = c0; c <= c1; c++) for (let k = this.head[g * GX + c]; k >= 0; k = this.link[k]) {
      const d2 = (this.hx[k] - x) ** 2 + (this.hy[k] - y) ** 2;
      if (this.hhp[k] > 0 && this.hcut[k] !== id && d2 < near && d2 > 0.15) { near = d2; e = k; }
    }
    return e;
  }

  // big: what its damage is multiplied by against barriers, bombs and bosses
  shoot(kind, x, y, vx, vy, dmg, life, pierce, big = this.weapon.big) {
    if (this.pn >= PMAX) return -1;
    const i = this.pn++;
    this.pk[i] = kind; this.px[i] = x; this.py[i] = y; this.pz[i] = 0.6;
    this.pvx[i] = vx; this.pvy[i] = vy; this.pvz[i] = 0; this.pa[i] = big;
    this.pd[i] = this.pb[i] = dmg; this.pc[i] = 0; this.pm[i] = 0; this.pl[i] = life; this.pp[i] = pierce; this.plast[i] = this.shotId = (this.shotId + 2) & 0x3fffffff;
    return i;
  }

  // Sends a bouncing bomb to its next landing place: whatever is closest to the squad. After the first
  // burst it always goes a little to one side, so it works its way along the front line. False if there is nothing left.
  lob(i, thrown) {
    const x = this.px[i], y = this.py[i], { hx, hy, hhp, first } = this, far = this.y + 15;
    let bx = x, by = 0, best = 1e9;
    const offer = (tx, ty, score) => { if (score < best) { best = score; bx = tx; by = ty; } };
    for (let c = 0; c < GX; c++) {
      const e = first[c];
      if (e < 0 || hhp[e] <= 0 || hy[e] > far) continue;
      const dx = Math.abs(hx[e] - x);
      if (thrown ? dx < 4.5 : dx > 0.6 && dx < 3.4) offer(hx[e], hy[e] - 0.25, hy[e] + dx * (thrown ? 0.4 : 0.1) + this.rand() * 0.9);
    }
    if (this.boss) for (const o of this.boss.targets) if (Math.abs(o.x - x) < o.hw + 1.5) offer(clamp(x, o.x - o.hw * 0.7, o.x + o.hw * 0.7), o.y, o.y - 1);
    for (const h of this.hazards) if (h.hp > 0 && !h.back && Math.abs(h.x - x) < 1.6) offer(h.x, h.y - 0.4, h.y * 0.6);
    for (const L of this.lanes) {
      if (Math.abs(x - L.x) > 1.6) continue;
      for (const o of L.bombs) if (o.y < 17) offer(o.x, o.y - o.v * 0.4, o.y * 0.6);
      for (const g of L.gates) if ((g.k === 'n' || g.k === 'i') && g.y < 17 && g.y > 2) offer(L.x, g.y - g.v * 0.4, 6 + g.y * 0.1);
      if (L.vault?.hp > 0) offer(L.x + (this.rand() - 0.5) * 1.6, ROAD.wall, 7);
    }
    if (best === 1e9) { if (!thrown) return false; by = this.y + 9; }
    const air = thrown ? 0.34 + (by - y) * 0.028 : 0.36;
    this.pvx[i] = (bx - x) / air;
    this.pvy[i] = (by - y) / air;
    this.pvz[i] = (GRAVITY * air) / 2 - (thrown ? this.pz[i] / air : 0);
    this.pl[i] = air;
    return true;
  }

  dropShot(i) {
    const j = --this.pn;
    if (i === j) return;
    for (const a of [this.px, this.py, this.pz, this.pvx, this.pvy, this.pvz, this.pd, this.pl, this.pa, this.pb, this.pc, this.pk, this.pp, this.plast, this.pm]) a[i] = a[j];
  }

  stepShots(dt) {
    const w = this.weapon;
    for (let i = this.pn - 1; i >= 0; i--) {
      this.pl[i] -= dt;
      const kind = this.pk[i];
      if (kind === 2) this.stepBounce(i, dt, w);
      else if (kind === 4) this.stepRocket(i, dt, w);
      else if (this.pl[i] <= 0) { if (kind !== 3 || !this.circle(i)) this.dropShot(i); }
      else if (kind <= 1) this.stepBullet(i, dt);
      else if (kind === 5) this.stepFlame(i, dt, w);
      else this.stepBoomerang(i, dt, w);
    }
  }

  stepBullet(i, dt) {
    const w = this.weapon, own = this.pm[i] !== MARK.other, y0 = this.py[i], y1 = y0 + this.pvy[i] * dt, x = this.px[i] + this.pvx[i] * dt;
    this.px[i] = x; this.py[i] = y1;
    const k1 = w.close && y1 - this.y < 5.5 && this.pk[i] === 1 ? w.close : 1;       // point blank
    if (this.hitBig(x, y0, y1, this.pd[i] * this.pa[i] * k1, own && w.heat && (!w.hot || this.pm[i] === MARK.hot))) { this.dropShot(i); return; }
    let from = y0;
    for (let k = 0; k < 12; k++) {
      const e = this.nearest(x, from, y1, this.plast[i]);
      if (e < 0) return;
      const d = this.pd[i] * k1, hp = this.hhp[e], ey = this.hy[e];
      this.plast[i] = this.hid[e];
      this.touch(i, e);
      this.hurtEnemy(e, d);
      this.fx.hit?.(this.hx[e], ey, this.pk[i]);
      if (this.pp[i] > 0) this.pp[i]--;                 // piercing: it carries on at full strength
      else if ((this.pd[i] = (d - hp) / k1) <= 0.01) {
        if (w.rico && own) this.glance(x, ey, this.pb[i] * w.rico, this.hid[e]);
        this.dropShot(i);
        return;
      }
      from = ey;
    }
  }

  stepBounce(i, dt, w) {
    this.px[i] += this.pvx[i] * dt;
    this.py[i] += this.pvy[i] * dt;
    this.pvz[i] -= GRAVITY * dt;
    this.pz[i] = Math.max(0, this.pz[i] + this.pvz[i] * dt);
    if (this.pl[i] > 0) return;
    const m = this.pm[i], x = this.px[i], y = this.py[i], d = this.pd[i] * (m === MARK.first ? w.first : 1), bit = m === MARK.bit, r = w.blast * (this.pc[i] || 1);
    if (m === MARK.first) this.pm[i] = 0;
    this.pz[i] = 0;
    this.hitBig(x, y - 0.7, y + 0.7, d * w.big);
    this.splash(x, y, r, d, Math.max(this.hpNow, d * 0.4));
    this.knock(x, y, r, w.push);
    if (w.stun) this.each(x, y, r, (e) => this.stun(e, w));
    if (w.gain) this.pd[i] *= w.gain;
    this.fx.burst?.(x, y, bit ? 0.6 : m === MARK.first ? 1.15 : 0.8);
    if (--this.pp[i] > 0 && this.lob(i, false)) return;
    if (w.cluster && !bit) this.scatter(x, y, d * w.cluster, 0.8);
    this.dropShot(i);
  }

  // Picks up speed, and goes off against the first thing in its way.
  stepRocket(i, dt, w) {
    this.pvy[i] = Math.min(w.speed * 1.5, this.pvy[i] + w.speed * 3 * dt);
    if (w.seek) this.pvx[i] += (clamp((this.prey(this.px[i]) - this.px[i]) * 4, -w.seek, w.seek) - this.pvx[i]) * Math.min(1, dt * 9);
    const y0 = this.py[i], y1 = y0 + this.pvy[i] * dt, x = this.px[i] + this.pvx[i] * dt, d = this.pd[i];
    this.px[i] = x; this.py[i] = y1;
    const e = this.nearest(x, y0, y1, -1);
    if (!this.hitBig(x, y0, y1, d * w.big) && e < 0 && y1 < this.y + w.range) return;
    const y = e >= 0 ? this.hy[e] : y1, giant = this.pm[i] === MARK.giant, r = w.blast * (giant ? 1.6 : 1);
    this.splash(x, y, r, d * (w.cuts + 1.5 * this.mods.pierce), d);
    this.knock(x, y, r * 1.15, w.push);
    if (w.napalm) this.blaze(x, y, r * 0.7, 2, d * w.napalm).big = this.force * w.big * 0.25;
    this.fx.burst?.(x, y, giant ? 1.9 : 0.99);
    if (w.cluster) this.scatter(x, y, d * w.cluster, 0.65);
    this.dropShot(i);
  }

  stepFlame(i, dt, w) {
    const k = Math.exp(-dt * 0.9), y0 = this.py[i], y1 = y0 + (this.pvy[i] *= k) * dt, x = this.px[i] + this.pvx[i] * dt;
    this.px[i] = x; this.py[i] = y1;
    if (w.road && this.pl[i] < dt * 1.5 && this.rand() < 0.25) this.blaze(x, y1, 0.9, 2.5, this.pd[i] * w.road).big = this.force * w.big * 0.16;
    if (this.hitBig(x, y0, y1, this.pd[i] * w.big, w.heat)) { this.dropShot(i); return; }
    if (this.slice(i, x, y0 - 0.25, y1 + 0.25, w.width)) this.dropShot(i);
  }

  // Hurts everything in a small box that this shot has not touched yet. True once the shot has nothing left to give.
  slice(i, x, lo, hi, half) {
    const id = this.plast[i];
    const g0 = Math.max(0, ((lo - 0.3 - OY) / CELL) | 0), g1 = Math.min(GY - 1, ((hi + 0.3 - OY) / CELL) | 0);
    const c0 = Math.max(0, ((x - half - 0.3 - OX) / CELL) | 0), c1 = Math.min(GX - 1, ((x + half + 0.3 - OX) / CELL) | 0);
    for (let g = g0; g <= g1; g++) for (let c = c0; c <= c1; c++) for (let e = this.head[g * GX + c]; e >= 0; e = this.link[e]) {
      if (this.hhp[e] <= 0 || this.hcut[e] === id || Math.abs(this.hx[e] - x) > half || this.hy[e] < lo || this.hy[e] > hi) continue;
      this.hcut[e] = id;
      this.touch(i, e);
      this.pvz[i] -= this.hurtEnemy(e, Math.min(this.pd[i], this.pvz[i]));
      this.fx.hit?.(this.hx[e], this.hy[e], this.pk[i]);
      if (this.pvz[i] <= 0) return true;
    }
    return false;
  }

  stepBoomerang(i, dt, w) {
    if (this.pm[i] === MARK.circling) { this.stepCircle(i, dt, w); return; }
    if (w.hover && this.pl[i] <= w.time / 2 && !this.pp[i] && this.hover(i, dt, w)) return;
    const f = 1 - this.pl[i] / w.time, back = f > 0.5;
    const home = f > 0.5 ? (f - 0.5) * 2 : 0;
    const y0 = this.py[i], y1 = this.pb[i] + Math.sin(f * Math.PI) * w.reach + (this.y - this.pc[i]) * home * home;
    const x = this.pa[i] + (this.x - this.pa[i]) * home * home + Math.sin(f * Math.PI * 2) * this.pvx[i];
    if (back && !this.pp[i]) {
      this.pp[i] = 1;
      this.plast[i]++;
      if (w.home) this.pd[i] *= w.home;
      this.pvz[i] = this.pd[i] * (w.cuts + 2 * this.mods.pierce);
      if (w.split) this.halve(i, w.split);
    }
    this.px[i] = x; this.py[i] = y1; this.pz[i] = 0.7;
    if (!back && this.hitBig(x, y0, y1, this.pd[i] * w.big * (w.split ? 1.3 : 1))) {
      this.fx.hit?.(x, y1, 3);
      this.pl[i] = Math.max(0.02, w.time * f);        // it glances off and flies home
      this.pp[i] = 1; this.pvz[i] = 0;
      this.pb[i] = y1 - Math.sin((1 - f) * Math.PI) * w.reach;
      if (w.split) this.halve(i, 1);
      return;
    }
    if (this.pvz[i] <= 0) return;
    this.slice(i, x, Math.min(y0, y1) - 0.25, Math.max(y0, y1) + 0.25, w.width);
  }

  // Barriers, bombs and the boss all stop a shot. Returns how far up the road it was stopped, or 0.
  // hot: this shot sets a boss on fire.
  hitBig(x, y0, y1, dmg, hot = false) {
    for (const L of this.lanes) {
      if (Math.abs(x - L.x) > 1.4) continue;
      for (const b of L.bombs) {
        if (Math.abs(x - b.x) < 0.85 && y1 > b.y - 0.7 && y0 < b.y + 0.7) { const y = b.y; this.hitBomb(L, b, dmg); return y; }
      }
      for (const g of L.gates) if ((g.k === 'n' || g.k === 'i') && g.y > 1 && y1 > g.y - 0.3 && y0 < g.y + 0.3 && g.y < 21 && shootGate(g, dmg * this.mods.barrier, this)) return g.y;
      const v = L.vault;
      if (v && v.hp > 0 && y1 > ROAD.wall - 0.25 && y0 < ROAD.wall + 0.25) { this.hitBarrier(L, dmg, x); return ROAD.wall; }
    }
    for (const h of this.hazards) {
      if (h.kind === 'ball' && !h.back && Math.abs(x - h.x) < 1.25 && y1 > h.y - 0.9 && y0 < h.y + 0.9) { this.hitBall(h, dmg); return h.y; }
      if (h.kind === 'rock' && Math.abs(x - h.x) < h.r * 0.8 && y1 > h.y - 0.5 && y0 < h.y + 0.5) { this.fx.rockHit?.(x, h.y); return h.y; }
      if ((h.kind === 'snowball' || h.kind === 'block') && h.hp > 0 && Math.abs(x - h.x) < (h.hw || h.r) && y1 > h.y - 0.7 && y0 < h.y + 0.7) { this.wear(h, dmg); return h.y; }
    }
    const y = this.boss ? this.boss.hit(x, y0, y1, dmg) : 0;
    if (y && hot) this.bossFire = this.weapon.burn;
    return y;
  }
  // Snowballs and blocks of ice are shot to pieces.
  wear(h, dmg) {
    h.hp -= dmg * this.mods.barrier;
    h.flash = 1;
    if (h.hp > 0) { this.fx.iceHit?.(h); return; }
    h.gone = true;
    this.hazards = this.hazards.filter((o) => o !== h);
    this.fx.iceBreak?.(h);
  }
  // Shot down to nothing, a boss's bomb flies back at him.
  hitBall(h, dmg) {
    h.hp -= dmg * this.mods.barrier;
    h.flash = 1;
    this.fx.bombHit?.(h);
    if (h.hp > 0) return;
    h.back = true;
    h.x0 = h.x; h.y0 = h.y; h.k = 0;
    this.fx.ballBack?.(h);
  }

  // ------------------------------------------------------------ a boss's attacks
  hazard(kind, o) {
    const h = { kind, t: 0, ...o };
    this.hazards.push(h);
    this.fx.warn?.(h);
    return h;
  }
  stepHazards(dt) {
    if (!this.hazards.length) return;
    for (const h of [...this.hazards]) {
      h.t += dt;
      if (!h.gone && HAZARDS[h.kind].step(h, this, dt)) h.gone = true;
    }
    this.hazards = this.hazards.filter((h) => !h.gone);
  }
  // The boss was interrupted, so whatever he had started comes to nothing.
  calm() {
    for (const h of this.hazards) if (!h.keep) h.gone = true;
    this.hazards = this.hazards.filter((h) => h.keep);
    this.wind = 0;
    this.fx.calm?.();
  }

  // Rolls over the enemies around x and y.
  flatten(x, y, r) { for (let i = 0; i < this.hn; i++) if (this.hhp[i] > 0 && Math.abs(this.hx[i] - x) < r && Math.abs(this.hy[i] - y) < 1.3) this.dead(i); }

  // Something strikes the squad and takes `share` of the soldiers standing where `hits` is true. The outermost ones get away.
  // Returns how much of the squad that was. Soft blows come in many small parts, which add up.
  strike(hits, share, soft = false) {
    const n = this.shown, { x, y } = this;
    let k = 0;
    for (let i = 0; i < n; i++) if (hits(x + (this.slotX(i) - x) * 0.85, y + (this.slotY(i) - y) * 0.85)) k++;
    const part = k / Math.max(1, n);
    if (!share || !k || (!soft && part < 0.04)) return part;
    let gone = this.n * share * part;
    if (soft) { this.softAcc += gone; gone = Math.floor(this.softAcc); this.softAcc -= gone; } else gone = Math.ceil(gone);
    if (gone) this.lose(gone, x, y, 'boss', soft);
    return part;
  }

  // The nearest boulder in the way of someone who runs down the road from y.
  rockAhead(x, hw, y) {
    let best = null;
    for (const h of this.hazards) if (h.kind === 'rock' && Math.abs(h.x - x) < hw * 0.5 + h.r * 0.8 && h.y < y && (!best || h.y > best.y)) best = h;
    return best;
  }
  breakRock(h) { h.gone = true; this.fx.rockBreak?.(h); }

  // Three gates side by side. You can only take one, and the best is on the far side.
  gift(k) {
    const far = this.x > 0 ? 0 : 2;
    this.gifts = ROAD.lanes.map((x, i) => ({ x, y: 18, val: Math.max(5, Math.round((this.best * k * (i === far ? 1.5 : i === 1 ? 1 : 0.6)) / 5) * 5), big: true }));
    this.fx.gift?.();
  }
  stepGifts(dt) {
    if (!this.gifts.length) return;
    for (const g of this.gifts) g.y -= 5 * dt;
    if (this.gifts[0].y - this.y > 0.9 || this.state !== 'run') return;
    const g = this.gifts.find((o) => Math.abs(o.x - this.x) < 1.985);
    if (g) { this.gifts = []; this.fx.gate?.(g, g.val, g); this.gain(g.val, g.x); }
    else if (this.gifts[0].y < -6) this.gifts = [];
  }

  lose(k, x, y, why, soft = false) {
    if (this.state !== 'run' || this.safe) return;
    const a = this.assist, dug = why !== 'gate' && this.weapon.dug && this.steady > 0.5 ? this.weapon.dug : 0, armour = dug + this.mods.armour * (1 - dug);
    if (!this.dome && a?.guard && this.charge >= a.need && why !== 'gate' && k > this.n * a.guard) { this.useAssist(); this.dome = this.radius; }
    if (this.dome) { if (a.mirror && why === 'boss' && this.time > (this.thrownAt || 0)) { this.thrownAt = this.time + 0.8; this.thrown = true; } this.fx.shrug?.(why); return; }
    if (armour) {
      this.armourAcc += k * armour;
      const saved = Math.floor(this.armourAcc);
      this.armourAcc -= saved;
      k -= saved;
    }
    k = Math.min(k, this.n);
    if (k <= 0) return;
    this.n -= k;
    if (this.medic > 0 && why !== 'gate') this.hurt += k * 0.5;
    this.lostBy[why] = (this.lostBy[why] || 0) + k;
    this.fx.lose?.(k, x, y, why, soft);
    if (this.n <= 0) { this.state = 'lost'; this.why = why; this.fx.lost?.(why); }
  }

  gain(k, x) {
    this.n += k;
    this.best = Math.max(this.best, this.n);
    this.fx.gain?.(k, x);
  }

  // ------------------------------------------------------------ side lanes
  stepPlan(L, first) {
    const next = L.plan[L.si];
    if (next && this.time >= next.t && !(L.vault && L.vault.gates.length)) {
      L.si++;
      L.seg = next;
      L.acc = L.room = 0;
      L.made = 0;
      L.vault = null;
      if (next.kind === 'vault') {
        L.vault = { hp: next.hp, max: next.hp, born: this.time, open: false, gates: [] };
        for (let i = 0; i < next.n; i++) {
          const g = makeGate(next, i, L.x, ROAD.wall + 2.2 + i * 2.5, { v: 0, big: true });
          L.vault.gates.push(g);
          L.gates.push(g);
        }
        if (!first) this.fx.vault?.(L);
      } else if (next.kind === 'gates' && first) {
        let y = 6;
        while (y < ROAD.far) { this.addGate(L, y); y += L.room; }
        L.room = y - ROAD.far;
        L.acc = 0;
      } else if (next.kind === 'bombs') L.acc = next.every - (next.first ?? 0.5);
    }
  }

  stepLane(L, dt) {
    this.stepPlan(L, false);
    const seg = L.seg;
    if (seg && seg.kind === 'gates') {
      L.acc += FLOW * dt;
      if (L.acc >= L.room) { L.acc -= L.room; this.addGate(L, ROAD.far); }
    } else if (seg && seg.kind === 'bombs' && this.state === 'run' && !this.safe && !(seg.until && this.time > seg.until)) {
      L.acc += dt;
      if (L.acc >= seg.every) {
        L.acc -= seg.every;
        const share = seg.until ? (this.time - seg.t) / (seg.until - seg.t) : this.progress;
        this.addBomb(L.side, seg.hp * lerp(1, seg.grow || 1, clamp(share, 0, 1)), 4.6);
      }
    }

    for (let i = L.gates.length - 1; i >= 0; i--) {
      const g = L.gates[i];
      stepGate(g, this);
      const y = (g.y -= g.v * dt), near = y - this.y;
      if (near > 0.9) { g.met = false; continue; }
      // A good gate can still be caught a little late. A bad one only counts at the moment it reaches your row, and
      // jumping forward does not take you past it.
      const now = !g.met;
      g.met = true;
      if ((now || near > (isBad(faceOf(g)) ? 0.35 : -0.9)) && Math.abs(this.x - L.x) < REACH && this.state === 'run') {
        L.gates.splice(i, 1);
        this.walkThrough(g);
      } else if (y < -8) L.gates.splice(i, 1);
      else continue;
      if (L.vault) { const k = L.vault.gates.indexOf(g); if (k >= 0) L.vault.gates.splice(k, 1); }
    }
    if (L.vault && L.vault.open && !L.vault.gates.length) L.vault = null;

    for (let i = L.bombs.length - 1; i >= 0; i--) {
      const b = L.bombs[i];
      b.y -= b.v * dt * (this.frozen > 0 ? 0.3 : 1);
      b.flash = Math.max(0, b.flash - dt * 7);
      if (b.y - this.y <= 0.6) {
        L.bombs.splice(i, 1);
        this.fx.bomb?.(b, true);
        this.lose(Math.ceil(this.n * BOMB.hit) + 2, this.x, this.y, 'bomb');
      }
    }
  }

  addGate(L, y) {
    const g = makeGate(L.seg, L.made, L.x, y);
    L.room = roomFor(L.seg, L.made++);
    if (g) L.gates.push(g);
  }
  walkThrough(g) {
    const f = faceOf(g);
    if (!f) { this.fx.iced?.(g); return; }
    const k = f.mul ? Math.round(this.n * f.mul) - this.n : f.val > 0 ? Math.round(f.val * this.mods.gate) : f.val || 0;
    if (f.rapid) { this.rapid = f.rapid; this.fx.rapid?.(g, f.rapid); }
    else if (isBad(f)) { this.fx.trap?.(g, k); this.lose(Math.min(-k, this.n - 1), g.x, this.y, 'gate'); }      // a gate never takes your last soldier
    else { this.fx.gate?.(g, k, f); this.gain(k, g.x); }
  }

  addBomb(side, hp, v) {
    const L = this.lanes[side];
    const b = { x: L.x, y: ROAD.far - 6, hp: Math.round(hp), max: Math.round(hp), v, flash: 0 };
    L.bombs.push(b);
    this.fx.bombIn?.(b);
  }

  hitBarrier(L, dmg, x) {
    const v = L.vault;
    v.hp -= dmg * this.mods.barrier;
    this.fx.barrierHit?.(L, x);
    if (v.hp <= 0) {
      v.hp = 0;
      v.open = true;
      for (const g of v.gates) g.v = 6;
      this.fx.barrierBreak?.(L);
    }
  }

  // A bomb you shoot goes off where it is and takes the enemies next to it along.
  hitBomb(L, b, dmg) {
    b.hp -= dmg * this.mods.barrier;
    b.flash = 1;
    this.fx.bombHit?.(b);
    if (b.hp > 0) return;
    L.bombs.splice(L.bombs.indexOf(b), 1);
    this.fx.bomb?.(b, false);
    this.queue.push({ t: 0.02, x: b.x * 0.72, y: b.y, r: 3.1, budget: this.hpNow * 60, per: this.hpNow * 3, quiet: true });
  }

  // ------------------------------------------------------------ boosts, hero, ending
  stepPicks() {
    const picks = this.level.picks;
    if (!picks || this.state !== 'run' || this.taken.length >= picks.length || this.progress < picks[this.taken.length]) return;
    const pool = Object.keys(BOOSTS).filter((id) => !this.taken.includes(id) && !(id === 'breaker' && this.taken.length));
    this.offer = [];
    while (this.offer.length < 3) this.offer.push(pool.splice((this.rand() * pool.length) | 0, 1)[0]);
    this.state = 'pick';
    this.fx.pick?.(this.offer);
  }

  pick(id) {
    if (this.state !== 'pick') return;
    this.taken.push(id);
    const m = this.mods;
    if (id === 'pierce') m.pierce = 1;
    else if (id === 'rapid') m.rate *= 1.3;
    else if (id === 'heavy') m.dmg *= 1.35;
    else if (id === 'recruits') this.gain(Math.max(8, Math.round(this.n * 0.5)), this.x);
    else if (id === 'gates') m.gate *= 1.5;
    else if (id === 'breaker') m.barrier = 3;
    else if (id === 'frost') { m.frost = 1; this.frostT = 0.4; }
    else if (id === 'chain') m.chain = 0.09;
    else if (id === 'armour') m.armour = 1 / 3;
    else if (id === 'slayer') m.boss = 1.6;
    this.state = 'run';
  }

  get assistReady() { return this.assist && this.charge >= this.assist.need && this.state === 'run'; }

  useAssist() {
    if (!this.assistReady) return false;
    this.charge = 0;
    const id = this.kit.hero, a = { id, t: 0, ...ASSIST[id].start(this) };
    this.helpers.push(a);
    this.fx.assist?.(a);
    return true;
  }
  stepHelpers(dt) {
    for (const a of this.helpers) { a.t += dt; a.done = ASSIST[a.id].step(a, this, dt); }
    if (this.helpers.some((a) => a.done)) this.helpers = this.helpers.filter((a) => !a.done);
    // Medics get the wounded back on their feet, a few at a time.
    if (this.medic > 0 || this.hurt >= 1) {
      const was = this.medic;
      this.medic = Math.max(0, was - dt);
      if (this.hurt >= 1 && (this.medic % 1.2 > was % 1.2 || !this.medic)) { const up = Math.floor(this.hurt); this.hurt -= up; this.gain(up, this.x); this.fx.healed?.(up); }
    }
  }
  // Hurting the boss charges the assist too.
  power(share) { if (this.assist) this.charge = Math.min(this.assist.need, this.charge + share * ASSISTS[this.kit.hero].need * 1.4); }
  // What a squad of this size does per second with rifles. Assists are measured against it, so no weapon spoils them.
  get punch() { return this.n * WEAPONS.rifle.rate * this.rateMul * this.mods.rate * this.haste * WEAPONS.rifle.dmg * this.dmgMul * this.mods.dmg; }

  // Flattens whatever is within w of x, around y. Returns true if it ran into the boss.
  crush(x, y, w) {
    for (let i = 0; i < this.hn; i++) if (this.hhp[i] > 0 && Math.abs(this.hx[i] - x) < w && Math.abs(this.hy[i] - y) < 1.2) this.dead(i);
    for (const L of this.lanes) {
      if (Math.abs(L.x - x) > 1.5) continue;
      for (const b of [...L.bombs]) if (Math.abs(b.y - y) < 1.5) this.hitBomb(L, b, 1e9);
      if (L.vault?.hp > 0 && y > ROAD.wall - 0.8) this.hitBarrier(L, 1e9, x);
    }
    for (const h of this.hazards) {
      if (Math.abs(h.x - x) > w + 0.6 || Math.abs(h.y - y) > 1.5) continue;
      if (h.kind === 'rock') this.breakRock(h); else if (h.kind === 'ball' && !h.back) this.hitBall(h, 1e9); else if (h.hp > 0 && !h.back) this.wear(h, 1e9);
    }
    const b = this.boss;
    return !!b && b.state !== 'dead' && b.targets.some((o) => o.vul > 0 && Math.abs(o.x - x) < w + o.hw * 0.7 && Math.abs(o.y - y) < 1.6);
  }

  // Burns a strip from the squad to `reach`: enemies die in a moment, bigger things take steady damage. `k` is how hot it is,
  // and `lean` is how far it goes to the side for every step up the road.
  burnLine(x, w, reach, dt, k = 1, lean = 0) {
    const per = this.hpNow * 5 * k * dt, c = this.assist, at = (y) => x + lean * (y - this.y);
    for (let i = 0; i < this.hn; i++) if (this.hhp[i] > 0 && Math.abs(this.hx[i] - at(this.hy[i])) < w && this.hy[i] < reach) this.hurtEnemy(i, per);
    const dmg = this.punch * c.punch * k * dt, b = this.boss;
    for (const L of this.lanes) {
      for (const o of [...L.bombs]) if (o.y < reach && Math.abs(L.x - at(o.y)) <= 1.5) this.hitBomb(L, o, dmg);
      if (L.vault?.hp > 0 && reach > ROAD.wall && Math.abs(L.x - at(ROAD.wall)) <= 1.5) this.hitBarrier(L, dmg, L.x);
    }
    for (const h of [...this.hazards]) if (h.hp > 0 && !h.back && Math.abs(h.x - at(h.y)) < 1.6 && h.y < reach) { if (h.kind === 'ball') this.hitBall(h, dmg); else this.wear(h, dmg); }
    if (b) b.burn(at(b.aim.y), reach, c.worth * k * dt);
  }

  stepQueue(dt) {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      if ((q.t -= dt) > 0) continue;
      this.queue.splice(i, 1);
      const b = this.boss;
      if (q.run && this.arena) q.x += b.aim.x;
      this.splash(q.x, q.y, q.r, q.budget, q.per);
      if (q.fire) this.blaze(q.x, q.y, q.r * 0.85, q.fire, this.hpNow * 0.35).big = this.punch * 0.4;
      if (q.smash) for (const L of this.lanes) if (Math.abs(L.x - q.x) < 1) { for (const o of [...L.bombs]) if (Math.abs(o.y - q.y) < 2.4) this.hitBomb(L, o, q.smash); if (L.vault?.hp > 0 && Math.abs(q.y - ROAD.wall) < 2.4) this.hitBarrier(L, q.smash, L.x); }
      if (q.stick && b && b.state !== 'dead') b.struck({ worth: q.stick, quiet: true });
      if (q.run?.left && b && b.aim.vul && Math.abs(b.aim.y - q.y) < (q.run.reach || 2.2)) { q.run.left = false; b.struck({ worth: q.run.worth, daze: q.run.daze }); }
      if (!q.quiet) this.fx.burst?.(q.x, q.y, q.size ?? (q.small ? 0.9 : q.keg ? 1.3 : 2.6));
    }
  }

  bossDown() {
    this.safe = true;
    this.coins += this.level.pay.boss;
    this.state = 'won';
    this.fade = 2.4;
    this.gifts = [];
    // The rest of the horde goes down in a ring spreading out from the boss.
    for (let i = 0; i < 16; i++) this.queue.push({ t: 0.35 + i * 0.09, x: 0, y: this.boss.y, r: (i + 1) * 3.4, budget: 1e9, per: 1e9, quiet: true });
    this.fx.won?.();
  }
}

Object.assign(Sim.prototype, tricks);
