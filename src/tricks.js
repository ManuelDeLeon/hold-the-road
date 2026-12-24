// What the upgrade trees add to the rules: fire, stunned enemies, shots with a mark and so on. These are methods of Sim.
// Without upgrades none of this does anything.
import { ROAD } from './data.js';

const CELL = 0.5, GX = 26, GY = 132, OX = -6.5, OY = -4;   // the same grid as in sim.js
const GRAVITY = 26, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Marks on shots that are not like the others.
export const MARK = { gold: 1, hot: 2, slug: 3, bit: 4, ring: 5, circling: 6, half: 7, giant: 8, other: 9, first: 10 };

export const tricks = {
  // Calls f for every living enemy within r.
  each(x, y, r, f) {
    const g0 = Math.max(0, ((y - r - OY) / CELL) | 0), g1 = Math.min(GY - 1, ((y + r - OY) / CELL) | 0);
    const c0 = Math.max(0, ((x - r - OX) / CELL) | 0), c1 = Math.min(GX - 1, ((x + r - OX) / CELL) | 0);
    for (let g = g0; g <= g1; g++) for (let c = c0; c <= c1; c++) for (let e = this.head[g * GX + c]; e >= 0; e = this.link[e]) {
      if (this.hhp[e] > 0 && (this.hx[e] - x) ** 2 + (this.hy[e] - y) ** 2 < r * r) f(e);
    }
  },

  // What a hit does besides the damage.
  touch(i, e) {
    const w = this.weapon, m = this.pm[i];
    if (m === MARK.other) return;
    if (w.shove) this.knock(this.hx[e], this.hy[e], w.shove);
    if (w.heat && (!w.hot || m === MARK.hot)) {
      const heat = this.pb[i] * w.heat;
      if (w.warm) this.each(this.hx[e], this.hy[e], w.warm, (k) => this.ignite(k, heat, w.burn)); else this.ignite(e, heat, w.burn);
    }
  },

  // ------------------------------------------------------------ fire
  ignite(e, heat, secs) {
    if (!(this.hburn[e] > 0) || heat > this.hheat[e]) this.hheat[e] = heat;
    if (secs > this.hburn[e]) this.hburn[e] = secs;
    if (secs > this.alight) this.alight = secs;
  },
  // Sets a piece of road on fire: r to each side and l up and down. Where it is burning already, it only burns on. What it
  // returns can be given a `big`: the damage per second to a boss who stands in it.
  blaze(x, y, r, secs, heat, l = r) {
    const old = this.fires.find((f) => Math.abs(f.x - x) < f.r * 0.5 && Math.abs(f.y - y) < f.l * 0.5 && f.l > l * 0.6);
    if (old) { old.t = Math.max(old.t, secs); old.heat = Math.max(old.heat, heat); return old; }
    const f = { x, y, r, l, t: secs, dur: secs, heat, big: 0, id: this.fireId = (this.fireId || 0) + 1 };
    if (this.fires.length < 64) this.fires.push(f);
    return f;
  },
  stepFire(dt) {
    const b = this.boss;
    let sear = 0;
    if (b && this.bossFire > 0) { this.bossFire -= dt; sear = this.force * this.weapon.big * this.weapon.sear; }
    for (let k = this.fires.length - 1; k >= 0; k--) {
      const f = this.fires[k];
      if ((f.t -= dt) <= 0) { this.fires.splice(k, 1); continue; }
      const g0 = Math.max(0, ((f.y - f.l - OY) / CELL) | 0), g1 = Math.min(GY - 1, ((f.y + f.l - OY) / CELL) | 0);
      const c0 = Math.max(0, ((f.x - f.r - OX) / CELL) | 0), c1 = Math.min(GX - 1, ((f.x + f.r - OX) / CELL) | 0);
      for (let g = g0; g <= g1; g++) for (let c = c0; c <= c1; c++) for (let e = this.head[g * GX + c]; e >= 0; e = this.link[e]) {
        if (this.hhp[e] > 0 && Math.abs(this.hx[e] - f.x) < f.r && Math.abs(this.hy[e] - f.y) < f.l) this.ignite(e, f.heat, 0.25);
      }
      if (b && f.big > sear && b.inside(f)) sear = f.big;
    }
    if (sear) b.scorch(sear * dt);
    if (!(this.alight > 0)) return;
    this.alight -= dt;
    const { hburn, hheat, hhp } = this;
    for (let i = 0; i < this.hn; i++) {
      if (!(hburn[i] > 0) || hhp[i] <= 0) continue;
      hburn[i] -= dt;
      hhp[i] -= hheat[i] * dt;
      if (hhp[i] <= 0) this.dead(i);
    }
  },
  // Whoever dies on fire passes it on.
  spreadFire(i) {
    const heat = this.hheat[i], secs = this.weapon.burn;
    this.each(this.hx[i], this.hy[i], this.weapon.wild, (e) => { if (!(this.hburn[e] > 0.3)) this.ignite(e, heat, secs); });
  },

  // ------------------------------------------------------------ stunned
  // Whoever was stunned keeps going for a while (thaw) before it can happen again.
  stun(e, w) { if (this.hstun[e] <= -w.thaw) this.hstun[e] = w.stun; },

  // ------------------------------------------------------------ shots
  // A shot bounces off to someone else close by.
  glance(x, y, dmg, skip) {
    let best = -1, near = 5;
    this.each(x, y, 2.2, (e) => { const d = (this.hx[e] - x) ** 2 + (this.hy[e] - y) ** 2; if (d < near && d > 0.02 && this.hid[e] !== skip) { near = d; best = e; } });
    if (best < 0) return;
    this.fx.glance?.(x, y, this.hx[best], this.hy[best]);
    this.hurtEnemy(best, dmg);
  },
  // Small bombs fly out of a blast.
  scatter(x, y, dmg, size) {
    for (let k = 0; k < 3; k++) {
      const p = this.shoot(2, x, y, 0, 0, dmg, 1, 1);
      if (p < 0) return;
      const a = ((k + this.rand()) / 3) * TAU, air = 0.28 + this.rand() * 0.12, far = 1 + this.rand() * 0.9;
      this.pm[p] = MARK.bit;
      this.pc[p] = size;
      this.pz[p] = 0.1;
      this.pvx[p] = (Math.cos(a) * far) / air;
      this.pvy[p] = (Math.sin(a) * far) / air;
      this.pvz[p] = (GRAVITY * air) / 2;
      this.pl[p] = air;
    }
  },
  // The place across the road a rocket steers for: whatever is closest to the squad.
  prey(x) {
    let best = 1e9, to = x;
    const offer = (tx, y) => { const d = y + Math.abs(tx - x) * 0.6; if (y > this.y && d < best) { best = d; to = tx; } };
    for (let c = 0; c < GX; c++) { const e = this.first[c]; if (e >= 0 && this.hhp[e] > 0 && Math.abs(this.hx[e] - x) < 5) offer(this.hx[e], this.hy[e]); }
    if (this.boss) for (const o of this.boss.targets) offer(clamp(x, o.x - o.hw * 0.6, o.x + o.hw * 0.6), o.vul > 0 ? o.y - 2 : o.y + 4);
    for (const h of this.hazards) if (h.hp > 0 && !h.back) offer(h.x, h.y);
    for (const L of this.lanes) {
      if (Math.abs(x - L.x) > 1.6) continue;
      for (const b of L.bombs) offer(b.x, b.y);
      for (const g of L.gates) if ((g.k === 'n' || g.k === 'i') && g.y > 2 && g.y < 17) offer(L.x, g.y);
      if (L.vault?.hp > 0) offer(clamp(x, L.x - 1, L.x + 1), ROAD.wall);
    }
    return to;
  },

  // Lightning goes on from the last enemy to something big close by. Returns where that is.
  wire(x, y, dmg) {
    const near = (o, r) => Math.abs(o.x - x) < r && Math.abs(o.y - y) < 2.6;
    if (this.boss) for (const o of this.boss.targets) if (o.vul > 0 && near(o, o.hw + 1.8) && this.boss.hit(o.x, o.y, o.y, dmg)) return [o.x, o.y];
    for (const h of this.hazards) if (h.hp > 0 && !h.back && near(h, 2.6)) { if (h.kind === 'ball') this.hitBall(h, dmg); else this.wear(h, dmg); return [h.x, h.y]; }
    for (const L of this.lanes) {
      for (const o of L.bombs) if (near(o, 3)) { const at = [o.x, o.y]; this.hitBomb(L, o, dmg); return at; }
      if (L.vault?.hp > 0 && near({ x: L.x, y: ROAD.wall }, 3.6)) { this.hitBarrier(L, dmg, L.x); return [L.x - Math.sign(L.x), ROAD.wall]; }
    }
    return null;
  },

  // At the far end a boomerang spins on the spot for a moment. True while it does.
  hover(i, dt, w) {
    if (!this.pvy[i]) { this.plast[i] = this.shotId = (this.shotId + 2) & 0x3fffffff; this.pvz[i] = this.pd[i] * w.cuts * 0.7; }
    if ((this.pvy[i] += dt) >= w.hover) return false;
    this.pl[i] += dt;
    if (this.pvz[i] > 0) this.slice(i, this.px[i], this.py[i] - 0.9, this.py[i] + 0.9, 0.9);
    return true;
  },

  // A boomerang comes home. True if it circles the squad first.
  circle(i) {
    if (this.pm[i] !== MARK.ring) return false;
    this.pm[i] = MARK.circling;
    this.pl[i] = this.weapon.ring;
    this.pa[i] = Math.atan2(this.py[i] - this.y, this.px[i] - this.x);
    this.pc[i] = 9;
    return true;
  },
  stepCircle(i, dt, w) {
    const turn = 5.6 * dt, far = this.radius * 0.86 + 1.1;
    this.pa[i] += turn;
    if ((this.pc[i] += turn) > Math.PI) { this.pc[i] = 0; this.plast[i] = this.shotId = (this.shotId + 2) & 0x3fffffff; this.pvz[i] = this.pd[i] * w.cuts * 2; }      // every half turn it cuts afresh
    const x = (this.px[i] = this.x + Math.cos(this.pa[i]) * far), y = (this.py[i] = this.y + Math.sin(this.pa[i]) * far * 0.9);
    if (this.pvz[i] > 0) this.slice(i, x, y - 0.35, y + 0.35, w.width + 0.15);
  },
  // At the far end a boomerang splits, and the other half flies home on the other side.
  halve(i, k) {
    this.pm[i] = MARK.half;
    this.pd[i] *= k;
    const p = this.shoot(3, 0, 0, 0, 0, 0, 0, 1);
    if (p < 0) return;
    for (const a of [this.px, this.py, this.pz, this.pvy, this.pvz, this.pd, this.pl, this.pa, this.pb, this.pc]) a[p] = a[i];
    this.pvx[p] = -this.pvx[i];
    this.pvz[p] *= k;
    this.pvz[i] *= k;
    this.pm[p] = MARK.half;
  },

  // ------------------------------------------------------------ lightning from the sky
  stepStorm(dt) {
    if ((this.stormT -= dt) > 0) return;
    const w = this.weapon, b = this.boss, o = this.arena ? b.aim : null, reach = this.y + w.range * 1.2;
    let x = 0, y = 0, most = 0;
    if (o && o.vul > 0 && b.state !== 'dead') { x = o.x; y = o.y; most = 99; }
    else for (let k = 0; k < 14 && this.hn; k++) {
      const e = (this.rand() * this.hn) | 0;
      if (this.hhp[e] <= 0 || this.hy[e] > reach || this.hy[e] < this.y) continue;
      let n = 0;
      this.each(this.hx[e], this.hy[e], 1.7, () => n++);
      if (n > most) { most = n; x = this.hx[e]; y = this.hy[e]; }
    }
    if (most < 5) { this.stormT = 0.2; return; }
    this.stormT = w.storm;
    this.fx.storm?.(x, y);
    this.splash(x, y, 2, this.force * w.storm * 1.5, this.force * 0.8);
    if (o) b.hit(x, y - 0.5, y + 0.5, this.force * w.big * w.storm * 0.3);
  },
};
