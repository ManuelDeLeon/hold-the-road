// The boss half of the picture: the marks on the road, his attacks, and the boss himself. These are methods of View.
import * as T from './three.js';
import { SHAPE } from './gl.js';
import { makeBossModel } from './models.js';
import { ROAD, BOSSES } from './data.js';
import { along, outside } from './hazards.js';
import { POSES, FALL, MARKS, LANDS, ENDS, cells, drawJet, drawExtras, events2 } from './viewboss2.js';
import { clamp, lerp, smooth, rand, C, WHITE, ORANGE, RED, GOLD } from './viewkit.js';

const BOSS_SCALE = 0.98;
const AIMING = [1, 0.62, 0.08], SET = [1, 0.16, 0.08];      // a mark on the road that still follows you, and one that will strike there

export const bossView = {
  // Built when a level is set up and hidden, so his arrival does not make the game stutter.
  buildBoss(sim) {
    if (this.boss) {
      const old = this.boss, loose = [...(old.loose || []), ...(old.twins || [])];
      this.scene.remove(old.root, ...loose);
      if (this.disc) this.scene.remove(this.disc);
      for (const g of [old.root, ...loose]) g.traverse((o) => o.geometry?.dispose());
      old.mat.dispose();
    }
    const cfg = BOSSES[sim.level.boss.id], B = (this.boss = makeBossModel(cfg));
    B.k = BOSS_SCALE * cfg.size;
    B.root.scale.setScalar(B.k);
    B.root.traverse((o) => { o.frustumCulled = false; o.renderOrder = 2; });
    B.root.visible = false;
    this.scene.add(B.root);
    for (const g of B.loose || []) { g.scale.setScalar(B.k); g.traverse((o) => { o.frustumCulled = false; o.renderOrder = 2; }); g.visible = false; this.scene.add(g); }      // hands
    if (cfg.look === 'witch') B.twins = [0, 1].map(() => { const twin = B.root.clone(); this.scene.add(twin); return twin; });
    this.disc = null;
    if (B.shield) {                  // his shield while it is in the air
      const D = (this.disc = new T.Mesh(B.shield.geometry, B.mat));
      D.scale.setScalar(B.k);
      D.frustumCulled = D.visible = false;
      D.renderOrder = 2;
      this.scene.add(D);
    }
  },

  // A sword comes down along the road.
  gash(x, y1, hurt) {
    this.shake(hurt ? 0.85 : 0.5);
    for (let i = 0; i < 6; i++) {
      const y = y1 - 1 - i * 1.7;
      this.puff({ x: x + rand(-0.7, 0.7), h: 0.4, z: -y, vh: rand(1.5, 3.5), a: 1.0, b: 2.6, life: 0.4 + i * 0.05, r: 0.5, g: 0.42, bl: 0.4, alpha: 0.6, shape: SHAPE.smoke });
      this.spray(5, x + rand(-0.8, 0.8), 0.3, -y, 4.5, 0.2, 0.42, 0.36, 0.34, 0, 1.5);
    }
    this.puff({ x, h: 0.06, z: -(y1 - 3.4) / 2, a: 3.0, b: 3.2, len: y1 + 3.4, life: 0.28, r: 1, g: 0.7, bl: 0.35, alpha: 0.95, add: 0.9, flat: true, turn: 0, shape: SHAPE.box });
    this.light(x, 4, 4, 1, 0.6, 0.3, 1.2, 0.3);
  },
  // The road bursts open everywhere, except in one circle.
  burstRock(h, kind = 'rock') {
    const list = [];
    for (let i = 0; i < 70; i++) {
      const x = rand(-5, 5), y = rand(-6.5, 8.6);
      if ((x - h.x) ** 2 + (y - h.y) ** 2 > (h.r + 0.4) ** 2) list.push([x, y, rand(0.8, 1.5), rand(0, 6.3), rand(0, 0.12)]);
    }
    this.erupts.push({ kind, list, t: 0, life: 0.8 });
    if (kind === 'rock') for (let i = 0; i < 8; i++) this.dust((i % 2 ? 1 : -1) * rand(1, 4.6), -6 + i * 1.9, 2);
    const [r, g, bl] = kind === 'ice' ? [0.6, 0.88, 1] : [1, 0.7, 0.35];
    this.puff({ x: h.x, h: 0.07, z: -h.y, a: h.r * 2, b: 22, life: 0.45, r, g, bl, alpha: 0.9, add: 0.7, shape: SHAPE.ring, flat: true });
  },
  // Lightning from the sky to a point on the road.
  zap(x, y) {
    const seg = [];
    let px = x + rand(-1.5, 1.5), h = 10;
    while (h > 0) {
      const nh = Math.max(0, h - rand(1.2, 2.4)), nx = nh ? lerp(px, x, 0.35) + rand(-0.7, 0.7) : x;
      seg.push([px, h, nx, nh]);
      px = nx; h = nh;
    }
    this.bolts.push({ seg, z: -y, t: 0 });
  },
  // Horns and shields fly off when he is hurt badly enough.
  breakOff(names) {
    for (const name of names) {
      const part = this.boss[name];
      if (!part) continue;
      part.geometry.computeBoundingBox();
      const mid = part.geometry.boundingBox.getCenter(new T.Vector3()), o = new T.Group(), mesh = new T.Mesh(part.geometry, this.boss.mat);
      part.updateWorldMatrix(true, false);
      part.matrixWorld.decompose(o.position, o.quaternion, o.scale);
      o.position.copy(mid).applyMatrix4(part.matrixWorld);
      mesh.position.copy(mid).negate();
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      o.add(mesh);
      this.scene.add(o);
      this.chunks.push({ o, t: 0, v: new T.Vector3((o.position.x < this.sim.boss.x ? -1 : 1) * rand(2.5, 4.5), rand(8, 10), rand(2, 4)), spin: new T.Vector3(rand(3, 7), rand(-4, 4), rand(3, 7)) });
      this.spray(18, o.position.x, o.position.y, o.position.z, 6, 0.24, 1, 0.85, 0.5, 1);
      part.visible = false;
    }
  },

  // Marks on the road show where a boss will strike. They are amber while they still follow you and red once
  // they are set, and they fill up from the boss's end: when a mark is full, the blow lands.
  mark(x, y0, y1, w, f, following, alpha = 1, flash = 0) {
    const [r, g, b] = following ? AIMING : SET, len = y1 - y0, k = flash > 0 ? flash * 0.7 : 0;
    this.ground.put(x, 0.045, -(y0 + y1) / 2, w, len, SHAPE.box, 0.10, 0.01, 0.01, 0.34 * alpha);
    this.ground.put(x, 0.05, -(y1 - (len * f) / 2), w * 0.96, len * f, SHAPE.box, r, g * 0.8, b, 0.42 * alpha, 0.2);
    this.ground.put(x, 0.055, -(y0 + y1) / 2, w, len, SHAPE.warn, r + k, g + k, b + k, 0.82 * alpha, 0.25);
    const top = Math.min(y1, 8.5);
    this.danger.put(x, 0.8, -(y0 + top) / 2, w, top - y0, SHAPE.box, r, g, b, (following ? 0.2 : 0.3) * alpha, 0.35);
  },
  // The same, for a square of the road that is struck all at once.
  tile(x, y0, y1, w, f, alpha = 1) {
    const [r, g, b] = SET, len = y1 - y0;
    this.ground.put(x, 0.045, -(y0 + y1) / 2, w, len, SHAPE.box, 0.10, 0.01, 0.01, 0.34 * alpha);
    this.ground.put(x, 0.05, -(y1 - (len * f) / 2), w, len * f, SHAPE.box, r, g * 0.8, b, 0.42 * alpha, 0.2);
    this.ground.put(x, 0.055, -(y0 + y1) / 2, w, len, SHAPE.tile, r, g, b, 0.85 * alpha, 0.25);
  },
  // The same, for something that crosses the road sideways, along a few rows of it. It fills up from the side it comes from.
  across(h, f, alpha = 1, flash = 0) {
    const half = Math.max(1.1, this.sim.radius * 0.82 + 0.35), y0 = h.y0 ?? -half, y1 = h.y1 ?? half, k = flash > 0 ? flash * 0.7 : 0, [r, g, b] = h.track ? AIMING : SET;
    const dir = Math.sign(h.to - h.from) || 1, lo = Math.max(-5.2, Math.min(h.from, h.to) - h.hw), hi = Math.min(5.2, Math.max(h.from, h.to) + h.hw), len = hi - lo, deep = y1 - y0, x = (lo + hi) / 2, z = -(y0 + y1) / 2, turn = (dir * Math.PI) / 2;
    this.ground.put(x, 0.045, z, deep, len, SHAPE.box, 0.10, 0.01, 0.01, 0.34 * alpha, 0, turn);
    this.ground.put((dir > 0 ? lo : hi) + (dir * len * f) / 2, 0.05, z, deep * 0.96, len * f, SHAPE.box, r, g * 0.8, b, 0.42 * alpha, 0.2, turn);
    this.ground.put(x, 0.055, z, deep, len, deep > 9 ? SHAPE.tile : SHAPE.warn, r + k, g + k, b + k, 0.82 * alpha, 0.25, turn);      // its whole length: arrows would be too long
    const top = Math.min(y1, 8.5);
    this.danger.put(x, 0.8, -(y0 + top) / 2, top - y0, len, SHAPE.box, r, g, b, (h.track ? 0.2 : 0.3) * alpha, 0.35, turn);
  },

  drawHazards(sim, t) {
    const g = this.ground;
    if (this.disc) this.disc.visible = false;
    const low = -7.5;                             // marks run down to here
    for (const h of sim.hazards) {
      const f = clamp(h.t / (h.dur || 1), 0, 1), inn = Math.min(1, h.t * 7), flash = clamp(1 - (this.time - (h.lockAt ?? -9)) * 5, 0, 1);
      if (h.kind === 'strip') this.mark(h.x, low, h.y1, h.hw * 2, f, h.track, inn, flash);
      else if (h.kind === 'spot') {
        const [r, gr, b] = !h.share ? [0.5, 0.4, 0.4] : h.track ? AIMING : SET, d = h.r * 2;
        g.put(h.x, 0.04, -h.y, d * 1.15, d * 1.05, SHAPE.soft, 0, 0, 0, (0.35 + 0.55 * f) * inn);
        g.put(h.x, 0.05, -h.y, d * f, d * f, SHAPE.hard, r, gr * 0.8, b, 0.42 * inn, 0.2);
        g.put(h.x, 0.055, -h.y, d, d, SHAPE.ring, r + flash * 0.6, gr + flash * 0.6, b + flash * 0.6, 0.95 * inn, 0.3);
        if (h.share) {
          this.danger.put(h.x, 0.8, -h.y, d, d, SHAPE.hard, r * 0.5, gr * 0.3, b * 0.3, (0.18 + 0.32 * f) * inn, 0);
          this.danger.put(h.x, 0.8, -h.y, d, d, SHAPE.ring, r, gr, b, 0.9 * inn, 0.4);
        }
        if (FALL[h.look]) {
          const k = clamp((h.t - h.dur + 0.55) / 0.55, 0, 1);
          if (k > 0) FALL[h.look](this, h, k, (1 - k * k) * 17, t);
        }
      } else if (h.kind === 'leg') {
        const dx = h.x1 - h.x0, dy = h.y1 - h.y0, len = Math.hypot(dx, dy) + h.hw, turn = Math.atan2(dx, -dy), x = (h.x0 + h.x1) / 2, z = -(h.y0 + h.y1) / 2, w = h.hw * 2, back = (len * (1 - f)) / 2 / len;
        g.put(x, 0.045, z, w, len, SHAPE.box, 0.10, 0.01, 0.01, 0.3 * inn, 0, turn);
        g.put(x - dx * back, 0.05, z + dy * back, w * 0.96, len * f, SHAPE.box, SET[0], SET[1], SET[2], 0.42 * inn, 0.2, turn);
        g.put(x, 0.055, z, w, len, SHAPE.warn, SET[0], SET[1], SET[2], 0.72 * inn, 0.25, turn);
        this.danger.put(x, 0.8, z, w, len, SHAPE.box, SET[0], SET[1], SET[2], 0.3 * inn, 0.35, turn);
      } else if (h.kind === 'refuge') {
        // Everything is struck except for the circle.
        const d = h.r * 2, p = 0.5 + 0.5 * Math.sin(t * 9), red = (x0, x1, y0, y1) => { if (x1 > x0 && y1 > y0) this.danger.put((x0 + x1) / 2, 0.8, -(y0 + y1) / 2, x1 - x0, y1 - y0, SHAPE.box, SET[0], SET[1], SET[2], 0.3 * inn, 0.35); };
        this.tile(0, low, 9.2, 10.4, f, inn);
        red(-5.2, h.x - h.r, low, 8.5);
        red(h.x + h.r, 5.2, low, 8.5);
        for (let i = 0; i < 8; i++) {                 // above and below the circle, in eight strips
          const x = h.x - h.r + ((i + 0.5) * d) / 8, w = d / 15.5, up = Math.sqrt(h.r * h.r - (x - h.x) ** 2);       // they overlap a little, so no seam shows
          red(Math.max(-5.2, x - w), Math.min(5.2, x + w), low, h.y - up);
          red(Math.max(-5.2, x - w), Math.min(5.2, x + w), h.y + up, 8.5);
        }
        const warm = h.look === 'floor', [r, gr, b] = warm ? [1, 0.76, 0.24] : [0.55, 0.86, 1];
        g.put(h.x, 0.058, -h.y, d, d, SHAPE.hard, ...(warm ? [0.52, 0.55, 0.62] : [0.08, 0.16, 0.30]), 0.94 * inn);
        if (warm) g.put(h.x, 0.0585, -h.y, d, d, SHAPE.soft, 1, 0.62, 0.18, (0.62 + 0.2 * p) * inn, 0.45);
        g.put(h.x, 0.060, -h.y, d, d, SHAPE.ring, r, gr, b, 0.95 * inn, 0.4);
        g.put(h.x, 0.059, -h.y, d * 0.98, d * 0.98, SHAPE.hard, r * 0.7, gr * 0.8, b, (0.18 + 0.14 * p) * inn, 0.5);
        if (warm && Math.random() < 0.35 * this.detail) { const a = rand(0, 6.283); this.sparks.put(h.x + Math.cos(a) * h.r * 0.9, 0.2, -h.y + Math.sin(a) * h.r * 0.9, 0, rand(1.5, 3.5), 0, 0.6, 0.2, 1, 0.72, 0.25, 1); }
      } else if (h.kind === 'wave') {
        const left = h.t < h.aim ? h.y - sim.y : Math.max(0.4, h.y - sim.y), all = h.aim + left / h.v;
        if (!h.hit) for (const [a, b] of outside(h.gaps)) {
          const lo = Math.max(a, -5.2), hi = Math.min(b, 5.2);
          if (hi - lo > 0.2) this.mark((lo + hi) / 2, low, h.y, hi - lo, clamp(h.t / all, 0, 1), false, inn * 0.85);
        }
        if (h.t > h.aim) for (const [a, b] of outside(h.gaps)) {
          const lo = Math.max(a, -5.2), hi = Math.min(b, 5.2);
          if (hi - lo > 0.2) g.put((lo + hi) / 2, 0.06, -h.y + 0.5, hi - lo, 1.5, SHAPE.box, 1, 0.5, 0.12, 0.75, 0.9);
        }
        if (h.t > h.aim) for (let i = 0; i <= 20; i++) {
          const x = -5 + i * 0.5;
          if (h.gaps.some(([a, b]) => x > a && x < b)) continue;
          (h.look === 'frost' ? this.iceSpikes : this.spikes).put(x, -0.25 + 0.25 * Math.sin(t * 30 + i * 2), -h.y + Math.sin(i * 5) * 0.2, 1.45 + 0.35 * Math.sin(i * 3.7), i * 2.4);
          if (Math.random() < 0.10 * this.detail) this.puff({ x, h: 0.3, z: -h.y - 0.4, vh: 1.6, a: 0.7, b: 2, life: 0.45, r: 0.5, g: 0.42, bl: 0.4, alpha: 0.5, shape: SHAPE.smoke });
        }
      } else if (h.kind === 'disc') {
        const at = h.t - h.aim, end = h.pts[h.pts.length - 1][0];
        for (let i = 0; i < 22; i++) {
          const q = ((i + ((t * 1.6) % 1)) / 22) * end;
          if (q < at) continue;
          const [x, y] = along(h.pts, q);
          g.put(x, 0.05, -y, 0.5, 0.5, SHAPE.hard, SET[0], 0.35, SET[2], 0.85 * inn, 0.3);
        }
        if (at < h.cross[1]) this.across({ ...h, y0: h.row - h.hw, y1: h.row + h.hw }, clamp(h.t / (h.aim + h.cross[0]), 0, 1), inn, flash);
        if (at > 0 && this.disc) {
          const D = this.disc;
          D.visible = true;
          D.position.set(h.x, 1.1, -h.y);
          D.rotation.set(-1.3, 0, t * 20);
          g.put(h.x, 0.03, -h.y, 2.9, 2.3, SHAPE.soft, 0, 0, 0, 0.75);
          this.air.put(h.x, 1.1, -h.y, 3.2, 3.2, SHAPE.ring, 1, 0.75, 0.35, 0.35, 0.8);
        }
      } else if (h.kind === 'sweep') { this.across(h, clamp(h.t / h.aim, 0, 1), inn, flash); drawJet(this, h, t); }
      else if (h.kind === 'band' && h.look !== 'floor') {
        this.tile(h.x, h.y0, h.y1, h.hw * 2 - 0.12, f, inn);
        this.danger.put(h.x, 0.8, -(h.y0 + h.y1) / 2, h.hw * 2, h.y1 - h.y0, SHAPE.box, SET[0], SET[1], SET[2], 0.3 * inn, 0.35);
        const k = FALL[h.look] ? clamp((h.t - h.dur + 0.55) / 0.55, 0, 1) : 0;
        if (k > 0) for (const [x, y] of cells(h)) FALL[h.look](this, { x, y, r: 1.2 }, k, (1 - k * k) * 17, t);
      } else if (MARKS[h.kind]) MARKS[h.kind](this, h, t, inn);
      else if (h.kind === 'ball') {
        const z = h.k < 1 || h.back ? h.z || 0 : 0, near = clamp(1 - (h.y - sim.y) / 9.4, 0, 1), pulse = 0.5 + 0.5 * Math.sin(t * lerp(6, 24, near));
        if (!h.back) {
          const x = h.k < 1 ? h.x1 : h.x;
          const at = -sim.y - 0.7;
          g.put(x, 0.05, at, h.r * 2 * near, h.r * 2 * near, SHAPE.hard, SET[0], SET[1], SET[2], 0.4, 0.2);
          g.put(x, 0.055, at, h.r * 2, h.r * 2, SHAPE.ring, SET[0], SET[1], SET[2], 0.9 * inn, 0.3);
          this.danger.put(x, 0.8, at, h.r * 2, h.r * 2, SHAPE.ring, SET[0], SET[1], SET[2], 0.7 * inn, 0.4);
          this.glyphs.text(Math.max(1, Math.ceil(h.hp)).toLocaleString('en-US'), h.x, 3.0 + z, -h.y, 1.05, near > 0.5 ? RED : WHITE, 1, 0.9);
        }
        this.bombs.put(h.x, z, -h.y, 2.3, 0, 0, h.flash * 0.6 + pulse * near * 0.25, ((h.back ? 1 : -1) * t * 6) % 6.283 + 6.284);
        g.put(h.x, 0.03, -h.y, 2.6, 2.1, SHAPE.soft, 0, 0, 0, 0.7);
        this.air.put(h.x, 2.4 + z, -h.y, 1.0, 1.0, SHAPE.star, 1, 0.8, 0.35, 0.9, 1, t * 9);
      } else if (h.kind === 'burn') {
        const a = Math.min(inn, (h.dur - h.t) * 2), y0 = h.y0 ?? low, len = h.y1 - y0;
        g.put(h.x, 0.05, -(h.y1 + y0) / 2, h.hw * 2, len, SHAPE.box, 1, 0.30, 0.05, (0.42 + 0.1 * Math.sin(t * 17)) * a, 0.7);
        for (let i = 0; i < 1.6 * len * Math.max(0.5, this.detail); i++) {
          const k = (t * 1.7 + i * 0.37) % 1, y = y0 + 0.5 + ((i * 2.71) % len), w = 1.35 * (1 - k * 0.55);
          this.air.put(h.x + Math.sin(i * 9.1) * h.hw * 0.75, 0.3 + k * 1.3, -y, w, w * 1.25, SHAPE.smoke, 1, 0.66 - k * 0.45, 0.10, 0.85 * (1 - k) * a, 0.7, i);
        }
      } else if (h.kind === 'rock') {
        const left = h.dur - h.t, k = Math.min(1, left * 1.5);
        this.rocks.put(h.x, -1.2 * (1 - k), -h.y, h.r * 1.05, h.x * 7, 0, 0, 0);
        g.put(h.x, 0.035, -h.y + 0.1, h.r * 3, h.r * 2.3, SHAPE.soft, 0, 0, 0, 0.8 * k);
      }
    }
    for (const p of sim.gifts) {
      const pass = p.y < 0 ? clamp(1 + p.y / 5, 0, 1) : 1, str = '+' + p.val;
      this.panels.put(p.x, 0.88, -p.y, 3.2, 1.5, ORANGE, 0.9 * pass);
      this.glyphs.text(str, p.x, 0.88, -p.y, str.length > 4 ? 1.1 : 1.35, WHITE, pass, 0.12, 0);
    }
  },

  // How the bulls and knights of World 1 hold themselves.
  poseWarrior(b, B, s, f, t, dt, go, still) {
    const sim = this.sim, root = B.root, k = B.k;
    let walk = 0, lean = 0, twist = 0, sink = 0, aL = -0.15, aR = -0.35, headX = 0, headY = clamp((sim.x - b.x) * 0.12, -0.5, 0.5), rate = 9;
    const wobble = Math.sin(t * 2.3) * 0.3;
    if (s === 'fall' || s === 'leap' || s === 'hang') { aL = -2.2; aR = -2.7; lean = -0.2; rate = 16; }
    else if (s === 'drop') { aL = -1; aR = -2.9; lean = 0.2; rate = 30; }
    else if (s === 'roar' || s === 'change') { lean = -0.28; headX = -0.45; aL = -1.0; aR = s === 'change' ? -2.4 : -1.2; twist = Math.sin(t * 30) * 0.05; }
    else if (s === 'call') { lean = -0.2; headX = -0.45; aL = -2.3 + Math.sin(t * 13) * 0.3; aR = -2.3 - Math.sin(t * 13) * 0.3; }
    else if (s === 'stomp') { const up = f < 0.75; aL = aR = up ? -2.5 : 0.5; lean = up ? -0.25 : 0.5; rate = up ? 9 : 28; walk = 0.4; }
    else if (s === 'back') { lean = -0.2; aL = aR = -0.9; }
    else if (s === 'prowl') { walk = 0.3; lean = B.bull ? 0.12 : 0; }
    else if (s === 'stun') { lean = (B.bull ? -0.12 : 0.2) + Math.sin(t * 3) * 0.1; twist = wobble; headX = B.bull ? 0.5 : 0.35; headY = Math.sin(t * 4) * 0.5; aL = aR = -0.05; sink = 0.25; }
    else if (s === 'guard') walk = 0.22;
    else if (s === 'chargeAim' || s === 'crossAim') { lean = 0.55; headX = 0.25; aL = aR = 0.7; walk = f > 0.25 ? 0.35 : 0; }
    else if (s === 'charge' || s === 'cross') { lean = 0.85; headX = 0.1; walk = 1.1; aL = aR = 1.1; rate = 22; }
    else if (s === 'slamAim') { aR = lerp(-0.5, -2.75, smooth(Math.min(1, f * 1.5))); lean = -0.22 * f; twist = 0.25 * f; rate = 14; }
    else if (s === 'stuck') { aR = 0.42; lean = 0.38; headX = 0.2; rate = 34; }
    else if (s === 'throwAim') { if (b.armed) { twist = 0.95 * smooth(f); aL = -1.3; } else { aR = -2.8; lean = -0.2; twist = -0.3; } rate = 14; }
    else if (s === 'thrown') { twist = -0.5; aL = -1.4; rate = 24; }
    else if (s === 'threw') { aR = -0.5; lean = 0.3; twist = 0.3; rate = 28; }
    else if (s === 'cleaveAim') { aR = -1.55; aL = -1.2; twist = -1.25 * smooth(Math.min(1, f * 1.4)); lean = -0.1; rate = 14; }
    else if (s === 'cleave') { aR = -1.5; aL = -0.6; twist = lerp(-1.25, 1.5, Math.min(1, f * 1.6)); lean = 0.25; rate = 30; }
    else if (s === 'plungeAim') { aR = -2.9; aL = -2.6; lean = -0.3 * f; sink = -0.25 * f; rate = 14; }
    else if (s === 'plunge') { aR = -0.2; aL = -0.2; lean = 0.55; sink = 0.4; rate = 34; }
    else if (s === 'waveAim') { aR = -2.5; twist = -0.75 * smooth(f); lean = -0.15; rate = 14; }
    else if (s === 'waved') { aR = 0.35; twist = 0.7; lean = 0.35; rate = 30; }
    else if (s === 'leapAim') { sink = 0.5 * smooth(f); lean = 0.5; aL = aR = 0.6; rate = 14; }
    const ph = Math.sin(t * (s === 'charge' || s === 'cross' ? 26 : 8) * still);
    B.legs[0].rotation.x = ph * walk; B.legs[1].rotation.x = -ph * walk;
    B.body.position.y = (B.bull ? 1.15 : 1.55) + Math.abs(ph) * walk * 0.16 + Math.sin(t * 2.4) * 0.03;
    go(B, 'sink', sink, 12);
    B.body.position.y -= B.sink;
    go(root.rotation, 'y', (b.dir || 0) * 0.75, 16);          // turns the way he runs
    go(B.body.rotation, 'x', lean, 12); go(B.body.rotation, 'y', twist, 14);
    go(B.head.rotation, 'x', headX); go(B.head.rotation, 'y', headY);
    go(B.armR.rotation, 'x', aR + ph * walk * 0.4, rate); go(B.armL.rotation, 'x', aL - ph * walk * 0.4, rate);
    if (B.shield) {
      const up = b.up, a = B.armL;
      B.shield.visible = b.armed && !b.away;
      go(a.position, 'x', up ? b.shield / k : -1.55, up ? 16 : 6);
      go(a.position, 'z', up ? 0.75 : 0.05, 10);
      if (up) go(a.rotation, 'x', 0, 14);
      if (up) this.ground.put(b.x + b.shield, 0.05, -b.y + 1.6 * k, 2.5 * b.cfg.size, 0.5, SHAPE.hard, 0.6, 0.8, 1, 0.5, 0.6);
    }
  },

  drawBoss(sim, dt, t) {
    const b = sim.boss, B = this.boss;
    if (!b || !B) return;
    const s = b.state, f = clamp(b.t / b.dur, 0, 1), k = B.k, root = B.root, still = sim.frozen > 0 ? 0.4 : 1;
    const go = (o, key, to, rate = 9) => { o[key] += (to - o[key]) * (1 - Math.exp(-dt * rate)); };
    root.position.set(b.x, b.z, -b.y);
    root.visible = !b.hidden;
    if (POSES[b.cfg.look]) { if (s !== 'dead') POSES[b.cfg.look](this, b, B, s, f, t, dt, go); } else this.poseWarrior(b, B, s, f, t, dt, go, still);
    drawExtras(this, b, B, t, dt);
    B.mat.uniforms.uFlash.value = b.flash * (b.open ? 1 : 0.35) * (B.shine ?? 1);
    const rage = b.cfg.final && b.phase === 2 ? 1 : 0, tint = B.mat.uniforms.uTint.value;
    tint.setRGB(1 + rage * (0.25 + 0.15 * Math.sin(t * 9)), 1 - rage * 0.12, 1 - rage * 0.15);
    B.mat.uniforms.uFrost.value = sim.frozen > 0 ? 1 : 0;

    const low = clamp(1 - b.z * 0.06, 0.3, 1), wide = B.wide || 1;
    if (!b.hidden && !B.plain) this.ground.put(b.x, 0.03, -b.y, 5.2 * k * low * wide, 4.0 * k * low, SHAPE.soft, 0.02, 0.01, 0.03, 0.85 * low);
    if (rage && b.state !== 'dead') this.ground.put(b.x, 0.05, -b.y, 7.5, 6.5, SHAPE.soft, 1, 0.2, 0.05, 0.4 + 0.15 * Math.sin(t * 9), 0.8);
    if (b.open && !b.hidden && b.z < 1.2 && b.state !== 'dead') {
      // A golden ring means every shot counts. It closes in as the chance runs out.
      const p = 0.5 + 0.5 * Math.sin(t * 12), w = (4.6 + 2.6 * (1 - f)) * Math.min(1.45, wide);
      this.ground.put(b.x, 0.06, -b.y, w, w * 0.82, SHAPE.ring, 1, 0.82, 0.25, 0.95, 0.5);
      this.ground.put(b.x, 0.058, -b.y, 4.4 * Math.min(1.45, wide), 3.6, SHAPE.hard, 1, 0.75, 0.2, 0.16 + 0.12 * p, 0.6);
    }
    if (b.state === 'stun') for (let i = 0; i < 5; i++) {
      const a = t * 3.6 + (i / 5) * 6.283;
      this.air.put(b.x + Math.cos(a) * 1.3, B.tall * k + 0.35 + Math.sin(a * 2) * 0.1, -b.y + Math.sin(a) * 0.8 - 0.4, 0.62, 0.62, SHAPE.star, 1, 0.88, 0.3, 1, 0.5, a);
    }
    if ((b.state === 'chargeAim' || (b.state === 'crossAim' && !b.z)) && Math.random() < dt * 14) this.puff({ x: b.x + rand(-0.4, 0.4), h: 1.6 * k, z: -b.y + 1.7, vz: 2.5, vh: 0.6, vx: rand(-1, 1), a: 0.4, b: 1.4, life: 0.5, r: 0.85, g: 0.8, bl: 0.8, alpha: 0.45, shape: SHAPE.smoke });
    if ((b.state === 'charge' || b.state === 'cross') && Math.random() < dt * 22) this.dust(b.x, b.y - 0.4, 1);
    if (b.state === 'dead') {
      // he topples backwards while smaller blasts go off around him
      this.endT = (this.endT || 0) + dt;
      const e = this.endT, fall = smooth(clamp((e - 0.25) / 0.75, 0, 1));
      if (ENDS[b.cfg.look]) ENDS[b.cfg.look](this, b, B, e); else { root.rotation.x = -fall * 1.42; root.position.y = 0.2 * fall; }
      if (e < 1.5 && Math.random() < dt * 13) this.boom(b.x + rand(-2, 2), b.y + rand(-1.5, 2.5), rand(0.9, 1.8));
      if (e < 1.7 && Math.random() < dt * 60) this.sparks.put(b.x + rand(-1, 1), rand(1, 3), -b.y, rand(-5, 5), rand(5, 12), rand(-2, 7), rand(0.9, 1.5), 0.3, 1, 0.82, 0.25, 0);
    } else { root.rotation.x = root.rotation.z = 0; this.endT = 0; }
  },
};

// What to show when something happens in a boss fight. `count` counts small hits, so a frame never shows too many.
export const bossEvents = (v, count) => ({
  bossIn() { v.boss.root.visible = true; },
  bossState(b, s) {
    if (s === 'roar' || s === 'call') v.shake(0.4);
    if (s === 'furnace') { v.float('Now! His furnace is open', b.x, 5.6, -b.y, 0.95, GOLD, 1.6, 0.4); v.shake(0.5); }
    if (s === 'spent' || s === 'cough' || s === 'dig') v.float('Now!', b.x, 5.2, -b.y, 1.15, GOLD, 1.2, 0.4);
    if (s === 'stun') { if (!['golem', 'dragon'].includes(b.cfg.look)) v.float('Dazed!', b.x, 4.6, -b.y - 2, 1.15, GOLD, 1.4, 0.4); v.shake(0.5); v.dust(b.x, b.y - 0.8, 9); }
    if (s === 'stuck') v.float('Now!', b.x, 4.8, -b.y, 1.15, GOLD, 1.2, 0.4);
    if (s === 'leap' || s === 'back') v.dust(b.x, b.y, 6);
  },
  bossHit(x, y, d, open) {
    if (count() > 18 * v.detail) return;
    if (open) v.sparks.put(x, rand(0.8, 2.6), -y + 0.6, rand(-4, 4), rand(2, 6), rand(1, 5), rand(0.2, 0.42), 0.32, 1, 0.88, 0.3, 1);
    else v.sparks.put(x, rand(0.8, 2.6), -y + 0.6, rand(-3, 3), rand(1, 3), rand(1, 4), rand(0.12, 0.26), 0.15, 0.85, 0.6, 0.45, 1);
  },
  clang(x, y) {
    if (count() < 14) v.sparks.put(x, rand(0.8, 2.2), -y + 0.7, rand(-4, 4), rand(0, 4), rand(2, 6), rand(0.15, 0.3), 0.2, 0.75, 0.88, 1, 1);
    if (v.time - v.lastClang > 1.1) { v.lastClang = v.time; v.float('Blocked', x, 3.6, -y, 0.8, C('#c9d6e6'), 0.7, 1); }
  },
  // The boss has landed: the lane walls burst and sink, and the gates go with them.
  arena(y) {
    v.shake(1);
    v.opening = 0.0001;
    v.dust(0, y, 14);
    v.puff({ x: 0, h: 0.06, z: -y, a: 3, b: 22, life: 0.6, r: 1, g: 0.75, bl: 0.45, alpha: 0.7, add: 0.6, shape: SHAPE.ring, flat: true });
    v.light(0, y, 6, 1, 0.6, 0.3, 1.4, 0.5);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
      const at = ROAD.wall + i * 2.6;
      v.puff({ x: s * ROAD.mid, h: 0.4, z: -at, vx: s * rand(0.5, 2.5), vh: rand(1, 2.5), a: 1, b: 2.8, life: rand(0.5, 1), r: 0.45, g: 0.4, bl: 0.4, alpha: 0.6, shape: SHAPE.smoke });
      v.spray(4, s * ROAD.mid, 0.5, -at, 4.5, 0.2, 0.5, 0.48, 0.52, 0);
    }
  },
  lock(h) { h.lockAt = v.time; },
  land(h, part) {
    const hurt = part > 0.05 && h.share;
    if (LANDS[h.look] && !(h.look === 'charge' && !v.boss.ball)) { LANDS[h.look](v, h, hurt); return; }
    if (h.look === 'charge') { v.shake(hurt ? 0.85 : 0.5); v.dust(h.x1 ?? h.x, h.y1 !== undefined && h.kind === 'leg' ? h.y1 : v.sim.y + 1.5, 9); }
    else if (h.look === 'cleave') { v.shake(hurt ? 0.85 : 0.5); for (let i = 0; i < 3; i++) v.puff({ x: h.x, h: 0.08 + i * 0.5, z: -h.y, a: h.r * (0.9 + i * 0.35), b: h.r * 2.05, life: 0.24 + i * 0.05, r: 1, g: 0.86, bl: 0.55, alpha: 0.9 - i * 0.2, add: 0.8, shape: SHAPE.ring, flat: true }); for (let i = 0; i < 14; i++) { const a = Math.PI + (i / 13) * Math.PI; v.spray(2, h.x + Math.cos(a) * h.r * 0.93, 0.5, -h.y - Math.sin(a) * h.r * 0.93, 5, 0.2, 1, 0.75, 0.35, 1); } }
    else if (h.look === 'plunge') { v.shake(hurt ? 1 : 0.75); v.burstRock(h); }
    else if (h.look === 'sword') v.gash(h.x, h.y1, hurt);
    else if (h.look === 'bolt') {
      v.shake(hurt ? 0.6 : 0.3);
      const y0 = h.y0 ?? -7, n = h.kind === 'band' ? 1 : 3;
      for (let i = 0; i < n; i++) { const y = lerp(y0, h.y1, (i + 0.5) / n); v.zap(h.x + rand(-0.6, 0.6), y); v.boom(h.x + rand(-0.5, 0.5), y, 0.8, false); }
      v.puff({ x: h.x, h: 0.07, z: -(h.y1 + y0) / 2, a: h.hw * 2, b: h.hw * 2, len: h.y1 - y0, life: 0.3, r: 0.5, g: 0.55, bl: 1, alpha: v.calm ? 0.2 : 0.42, add: 0.8, flat: true, turn: 0, shape: SHAPE.box });
      v.light(h.x, 2, 5, 0.6, 0.6, 1, 1.8, 0.3);
    } else if (h.look === 'shadow') { v.shake(0.9); v.dust(h.x, h.y, 14); v.puff({ x: h.x, h: 0.06, z: -h.y, a: 2, b: h.r * 3.4, life: 0.4, r: 1, g: 0.7, bl: 0.4, alpha: 0.8, add: 0.6, shape: SHAPE.ring, flat: true }); }
    else if (h.look === 'rock') { v.shake(0.35); v.dust(h.x, h.y, 7); v.spray(9, h.x, 0.5, -h.y, 4, 0.22, 0.45, 0.38, 0.35, 0); }
    else if (h.look === 'bomb') { v.boom(h.x, 0.7, 3.6); v.shake(0.9); }
    else if (h.look === 'spikes' && hurt) v.shake(0.7);
  },
  wallHit(x, y) { v.shake(0.4); v.dust(x, y, 6); v.spray(12, x, 0.9, -y, 6, 0.2, 1, 0.75, 0.35, 1); },
  rockHit(x, y) { if (count() < 12) v.spray(1, x, 0.8, -y + 0.8, 3, 0.15, 0.6, 0.52, 0.48, 0); },
  rockBreak(h) { v.shake(0.7); v.dust(h.x, h.y, 10); v.spray(30, h.x, 0.8, -h.y, 6.5, 0.32, 0.5, 0.42, 0.39, 0); },
  ballBack(h) {
    v.float('Sent back!', h.x, 3, -h.y, 1.05, GOLD, 1, 1);
    v.puff({ x: h.x, h: 0.9, z: -h.y, a: 2, b: 5, life: 0.25, r: 1, g: 0.85, bl: 0.4, alpha: 0.9, add: 1 });
    v.spray(16, h.x, 0.9, -h.y, 5, 0.2, 1, 0.8, 0.3, 1);
  },
  bossPhase(b, phase) {
    v.shake(0.8);
    v.boom(b.x, b.y, 3.2);
    v.breakOff(b.cfg.phases[phase].off || []);
  },
  ...events2(v, count),
});
