// How the tricks of the upgrade trees look: burning road, ricochets, lightning from the sky. These are methods of View.
import { SHAPE } from './gl.js';
import { clamp, lerp, rand, GOLD, GREEN } from './viewkit.js';

const FLAMES = 130;             // drawn at once, all fires together
const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

export const trickView = {
  drawFires(sim, t) {
    let left = FLAMES * this.detail;
    const flame = (x, y, h, size, ph, k, spin) => this.air.put(x, h, -y, size, size * 1.3, SHAPE.smoke, 1, lerp(0.66, 0.16, ph), lerp(0.18, 0.02, ph), 0.9 * k * (1 - ph * ph), 0.78, spin);
    for (const f of sim.fires) {
      f.seen ??= t;
      const k = Math.min(1, (t - f.seen) * 5, f.t * 2.2), flick = 0.86 + 0.14 * Math.sin(t * 19 + f.id * 3);
      this.ground.put(f.x, 0.036, -f.y, f.r * 2.5, f.l * 2.5, SHAPE.soft, 0.05, 0.02, 0.02, 0.7 * k);
      this.ground.put(f.x, 0.041, -f.y, f.r * 2.9, f.l * 2.9, SHAPE.soft, 1, 0.40, 0.07, 0.55 * k * flick, 0.92);
      const n = Math.min(left, clamp(Math.round(f.r * f.l * 5), 4, 24));
      left -= n;
      for (let i = 0; i < n; i++) {
        const a = hash(f.id * 7.3 + i), b = hash(f.id * 3.1 + i * 1.7 + 9), ph = (t * 1.5 + a * 7 + b) % 1;
        flame(f.x + (a * 2 - 1) * f.r * 0.88, f.y + (b * 2 - 1) * f.l * 0.88, 0.22 + ph * 0.95, lerp(1.0, 0.38, ph) * (0.7 + 0.5 * b), ph, k, i + t * 2);
      }
    }
    // the boss keeps burning for a while
    if (sim.bossFire > 0 && sim.boss) {
      const o = sim.boss.aim, k = Math.min(1, sim.bossFire * 2.5);
      for (let i = 0; i < 9; i++) { const a = hash(i + 0.5), ph = (t * 1.3 + a * 5 + i * 0.37) % 1; flame(o.x + (a * 2 - 1) * (o.hw || 1.2) * 0.9, o.y - 0.7, 0.5 + hash(i + 40) * 2.2 + ph * 1.1, lerp(1.25, 0.5, ph), ph, k, i + t * 2); }
    }
  },

  drawGlances(dt) {
    for (let i = this.glances.length - 1; i >= 0; i--) {
      const g = this.glances[i], k = 1 - (g.t += dt) / 0.11;
      if (k <= 0) { this.glances.splice(i, 1); continue; }
      this.streaks.put(g.x1, 0.6, -g.y1, g.x0, 0.6, -g.y0, 0.2 * (0.5 + 0.5 * k), 1, 0.86, 0.35, k);
    }
  },
};

export const trickEvents = (v) => ({
  glance(x0, y0, x1, y1) { if (v.glances.length < 40) v.glances.push({ x0, y0, x1, y1, t: 0 }); },
  storm(x, y) {
    v.zap(x, y);
    v.zap(x + rand(-0.5, 0.5), y + 0.1);
    v.light(x, y, 4.5, 0.6, 0.8, 1, 1.7, 0.3);
    v.puff({ x, h: 0.06, z: -y, a: 1, b: 5.4, life: 0.32, r: 0.55, g: 0.85, bl: 1, alpha: 0.95, add: 0.9, shape: SHAPE.ring, flat: true });
    v.puff({ x, h: 0.7, z: -y, a: 2.6, b: 3.6, life: 0.14, r: 0.8, g: 0.95, bl: 1, alpha: 1, add: 1 });
    v.spray(14, x, 0.4, -y, 6, 0.16, 0.7, 0.92, 1, 1);
    v.shake(0.14);
  },
  healed(n) { v.float('+' + n, v.sim.x + rand(-1, 1), 1.9, -v.sim.y - 0.3, 0.95, GREEN, 0.8, 1.6); },
  crate(by) { v.float(`Damage +${Math.round(by * 100)}%`, clamp(v.sim.x, -2.9, 2.9), 2.5, -v.sim.y - 1.4, 0.95, GOLD, 1.5, 1.1); },
});
