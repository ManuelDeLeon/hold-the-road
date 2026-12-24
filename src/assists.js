// What each assist does once it is called. It stays in sim.helpers until its `step` returns true.
// `s.assist` holds its numbers from data.js, with whatever was taken from its tree in trees.js.
import { ROAD } from './data.js';
import { MARK } from './tricks.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// The middle of the lane you are standing in.
const laneOf = (x) => ROAD.lanes[x < -ROAD.edge ? 0 : x > ROAD.edge ? 2 : 1];
// A wider blast hits more of the horde.
const area = (r, usual) => (r / usual) ** 2;

export const THROW = 0.4;       // how long a paratrooper's grenade flies

export const ASSIST = {
  // Jets come over and bomb the road ahead.
  flare: {
    start(s) {
      const c = s.assist, line = (wait, n, k, from = 4.5, back) => {
        const run = { left: true, worth: c.worth * k, daze: back ? 0 : c.daze };             // the boss is only knocked down once
        for (let i = 0; i < n; i++) {
          const t = wait + (back ? n - 1 - i : i) * 0.1, y = s.y + from + i * (s.arena ? 1.8 : 3.6);
          s.queue.push({ t, x: (s.rand() - 0.5) * 1.6, y, r: c.blast, budget: s.hpNow * 48 * area(c.blast, 2.7), per: s.hpNow * 6, run, fire: c.napalm });
          if (c.sides && i % 2) for (const x of [ROAD.lanes[0], ROAD.lanes[2]]) s.queue.push({ t, x, y, r: 2, budget: s.hpNow * 20, per: s.hpNow * 6, smash: s.punch * 1.6, fire: c.napalm });
        }
      };
      line(1.05, c.bombs, 1);
      if (c.wave) line(3.4, Math.round(c.bombs * c.wave), c.wave, s.arena ? 4.5 : 28, true);      // coming back, they bomb the far half
      return { dur: c.wave ? 5 : 2.6 };
    },
    // While the second wave is on its way, the next airstrike is already being charged.
    step(a, s) {
      if (!a.late && a.t > 2.6) { a.late = true; if (s.assist.wave) s.fx.again?.(a); }
      return a.t >= a.dur;
    },
  },

  // Fresh soldiers float down on parachutes, and throw grenades up the road on the way. An army past 700 does not grow as
  // fast any more.
  drop: {
    start: (s) => ({ dur: 1.6, n: Math.round((10 + 0.26 * s.n * Math.min(1, Math.sqrt(700 / s.n))) * s.assist.men), thrown: [] }),
    step(a, s) {
      const c = s.assist, i = a.thrown.length, b = s.boss, aim = c.stick && s.arena && b.aim.vul > 0 ? b.aim : null;
      if (i < c.nades && a.t > 0.55 + (i * 0.72) / c.nades) {
        const g = { t: a.t, x: s.x * 0.5 + (i % 2 ? 1 : -1) * 0.8, y: s.y + 4 + i * 2.6 };
        if (aim) { g.x = aim.x + (i % 2 ? 1 : -1) * 0.6; g.y = aim.y - 0.5 + (i % 3) * 0.5; }
        a.thrown.push(g);
        s.queue.push({ t: THROW, x: g.x, y: g.y, r: c.blast, budget: s.hpNow * 30 * area(c.blast, 2.4), per: s.hpNow * 6, size: 1.7, stick: aim && c.stick });
      }
      if (a.t < a.dur) return false;
      s.gain(a.n, s.x);
      if (c.cover) s.rapid = Math.max(s.rapid, c.cover);
      if (c.medic) s.medic = c.medic;
      if (c.crate && s.crates < 5) { s.crates++; s.mods.dmg *= 1 + c.crate; s.fx.crate?.(c.crate); }
      return true;
    },
  },

  // A gun that stays where you set it down. It picks its own targets, the closest ones first.
  turret: {
    start(s) {
      const c = s.assist, at = (dx) => ({ dur: c.time, x: clamp(s.x + dx, -4.2, 4.2), dx, y: s.y + s.radius * 0.82 + 1.5, acc: 0, turn: 0, side: 1 });
      if (c.twin) s.helpers.push({ id: 'turret', t: 0, ...at(-1.35) });
      return at(c.twin ? 1.35 : 0);
    },
    step(a, s, dt) {
      const c = s.assist;
      if (a.t < 0.4 || a.t > a.dur - 0.3) {
        if (a.t < a.dur) return false;
        if (c.bang) s.queue.push({ t: 0.01, x: a.x, y: a.y + 3.5, r: c.bang, budget: s.hpNow * 110, per: s.hpNow * 6, run: { left: true, reach: c.bang, worth: 0.04, daze: 1 } });
        return true;
      }
      if (c.tracks) { a.x += clamp(clamp(s.x + a.dx, -4.2, 4.2) - a.x, -c.tracks * dt, c.tracks * dt); a.y += clamp(s.y + s.radius * 0.82 + 1.5 - a.y, -c.tracks * dt, c.tracks * dt); s.each(a.x, a.y + 0.4, 1.4, (e) => s.dead(e)); }
      const b = s.arena && s.boss.state !== 'dead' && s.boss.aim, on = b && b.vul > 0, k = c.twin || 1;
      for (a.acc += c.rate * dt; a.acc >= 1; a.acc--) {
        let x = a.x, y = 1e9;
        for (let k = 0; k < 4; k++) {
          const e = s.first[(s.rand() * s.first.length) | 0];
          if (e >= 0 && s.hhp[e] > 0 && s.hy[e] < y && s.hy[e] > a.y + 0.5) { x = s.hx[e]; y = s.hy[e]; }
        }
        if (on && y > 8) { x = b.x; y = b.y; }
        if (y > c.range) continue;                       // nothing in reach
        const dir = clamp(Math.atan2(x - a.x, y - a.y - 0.9), -1.1, 1.1), v = 44, dmg = s.hpFront * 2.2;
        if (c.shell && (a.shots = (a.shots || 0) + 1) % 8 === 0) s.queue.push({ t: Math.max(0.02, (y - a.y - 1.2) / v), x, y, r: c.shell, budget: s.hpNow * 6 * k, per: s.hpNow * 2, small: true, size: 0.95 });
        a.turn += (dir - a.turn) * 0.5;
        a.side = -a.side;
        s.mark(s.shoot(0, a.x + a.side * 0.35, a.y + 1.2, Math.sin(dir) * v, Math.cos(dir) * v, dmg * k, 0.5 * (c.range / 22), 1, (s.punch * c.punch) / 24 / dmg), MARK.other);
        s.fx.turret?.(a);
      }
      return false;
    },
  },

  // Nothing gets through for a while, and whatever touches the dome dies. Then it bursts up the road.
  dome: {
    start: (s) => ({ dur: s.assist.time, acc: 0, heal: 0 }),
    step(a, s, dt) {
      const c = s.assist, b = s.boss;
      if (a.t < a.dur) {
        s.dome = s.radius * 0.86 + 1;
        if (c.cover) s.cover = c.cover;
        if (c.heal && (a.heal += dt) >= 1) { a.heal--; s.gain(Math.max(1, Math.round(s.n * c.heal)), s.x); }
        if (c.shock && (a.acc += dt) >= 0.2) {
          a.acc -= 0.2;
          let left = c.shock;
          s.each(s.x, s.y, s.dome + 3.6, (e) => {
            if (left <= 0 || s.rand() > 0.3) return;
            left--;
            const dx = s.hx[e] - s.x, dy = s.hy[e] - s.y, k = s.dome / Math.max(0.1, Math.hypot(dx, dy));
            s.fx.arc?.([[s.x + dx * k, s.y + dy * k], [s.hx[e], s.hy[e]]], false);
            s.hurtEnemy(e, s.hpFront * 4);
          });
        }
        if (s.thrown) { s.thrown = false; if (b?.aim.vul > 0) { s.fx.arc?.([[s.x, s.y + s.dome], [b.aim.x, b.aim.y - 0.6]], true); b.struck({ worth: c.mirror }); } }
        return false;
      }
      s.dome = 0;
      s.cover = 1;
      for (let i = 0; i < c.waves; i++) s.queue.push({ t: 0.02 + i * 0.045, x: 0, y: s.y + 1 + i * 2, r: 3.2, budget: 1e9, per: s.hpNow * 6, quiet: true });
      if (c.burst && b?.aim.vul > 0) b.struck({ worth: c.burst, daze: 1 });
      s.fx.shock?.();
      return true;
    },
  },

  // Drives up your lane and flattens everything on it. A boss stops it, and pays for that.
  roller: {
    start(s) {
      const c = s.assist, one = (x, side, more) => ({ id: 'roller', dur: 5, t: 0, x, y: -8, size: x && !s.arena ? 0.78 : side ? 0.95 : 1.45, worth: c.worth, last: -8, side, ...more });
      const x = s.arena ? clamp(s.x, -3.4, 3.4) : laneOf(s.x);
      if (c.convoy) for (const o of s.arena ? [x > 0.2 ? x - 3.4 : x + 3.4, x > 0.2 ? x - 6.8 : x > -0.2 ? x - 3.4 : x + 6.8] : ROAD.lanes) if (Math.abs(o - x) > 1 && Math.abs(o) < 4.3) s.helpers.push(one(o, true, { y: -11, worth: c.convoy }));
      if (c.again) s.helpers.push(one(x, false, { t: -c.again, waits: true, worth: c.worth / 2 }));
      return one(x, false);
    },
    step(a, s, dt) {
      const c = s.assist, end = s.arena ? 18 : c.go;
      if (a.waits) {
        a.late = a.t < 0;                      // until it comes, the next one is already being charged
        if (a.late) return false;
        a.waits = false;
        a.x = s.arena ? clamp(s.x, -3.4, 3.4) : laneOf(s.x);
        a.size = a.x && !s.arena ? 0.78 : 1.45;
        s.fx.again?.(a);
      }
      a.y += (s.arena ? 15 : 12) * dt;
      if (c.ride && !a.side && !a.off && a.y > s.y) { a.off = true; s.gain(Math.max(4, Math.round(s.n * c.ride)), a.x); }
      if (c.quake) s.still = Math.max(s.still, c.quake);
      const tar = (y) => { a.last = y; s.blaze(a.x, y, a.size * 1.6, c.tar, s.hpNow * 0.3, 1.3).big = s.punch * 0.4; };
      if (c.tar && a.y > s.y + 2 && a.y - a.last > 2) tar(a.y);
      if (s.crush(a.x, a.y + 1.6 * a.size, a.size * 1.75)) {
        if (c.tar) tar(s.boss.aim.y);
        s.fx.crash?.(a);
        s.boss.struck({ worth: a.worth, daze: a.side ? 0 : c.daze });
        return true;
      }
      return a.y > end;
    },
  },

  // Burns whatever is in front of you, far up the road. You steer it by moving.
  laser: {
    start: (s) => ({ dur: s.assist.time, x: s.x, reach: 0, heat: 1, lit: -9, at: -9 }),
    step(a, s, dt) {
      const c = s.assist;
      a.x = s.x;
      a.reach = Math.min(s.arena ? 17 : c.reach, a.reach + dt * 60);
      if (c.focus) a.heat = 1 + c.focus * Math.min(1, a.t / 4);
      s.burnLine(a.x, c.wide, a.reach, dt, a.heat);
      if (c.fan) for (const side of [-1, 1]) s.burnLine(a.x, c.wide * 0.8, a.reach, dt, 0.45, side * c.fan);
      if (c.cover) s.cover = c.cover;
      if (c.glow && a.t > 0.3 && (Math.abs(a.x - a.at) > c.wide || a.t - a.lit > 0.9)) { a.lit = a.t; a.at = a.x; s.blaze(a.x, (s.y + 1 + a.reach) / 2, 1, c.glow, s.hpNow * 0.3, (a.reach - s.y - 1) / 2).big = s.punch * 0.4; }
      if (a.t < a.dur) return false;
      s.cover = 1;
      return true;
    },
  },
};
