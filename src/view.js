// Draws a Sim. It reads the simulation's state every frame and turns its events into effects.
// Bosses and their attacks are drawn by viewboss.js, and assists by viewassist.js.
import * as T from './three.js';
import { lights, litMaterial, Units, Quads, Streaks, Panels, Glyphs, Sparks, SHAPE } from './gl.js';
import * as models from './models.js';
import * as more from './models2.js';
import { World } from './world.js';
import { ROAD, SQUAD, WORLDS } from './data.js';
import { TURN, STAY, untilTurn } from './gates.js';
import { C, clamp, lerp, smooth, rand, WHITE, ORANGE, BLUE, RED, GOLD, ICE, GREEN, TRAP, PURPLE, YELLOW, FROZEN, INK, STEEL } from './viewkit.js';
import { bossView, bossEvents } from './viewboss.js';
import { assistView, assistEvents } from './viewassist.js';
import { trickView, trickEvents } from './viewtricks.js';
import { MARK } from './tricks.js';

// What a gate says on the side that faces you, and its colour.
const sign = (f, big) => (f.rapid ? ['>>>', YELLOW] : f.mul ? (f.mul > 1 ? ['\u00d72', PURPLE] : ['\u00f72', TRAP]) : f.val < 0 ? ['\u2212' + -f.val, TRAP] : ['+' + f.val, big ? ORANGE : BLUE]);

const ARC = C('#59e0ff');
const FOLLOW = 0.05;            // the camera moves sideways with the squad by this share
const SIZE = [0.64, 1.02, 0.92, 0.72], MAN = 9;       // how big each type of enemy is drawn, and the number for one of yours

export class View {
  constructor(canvas, font) {
    this.canvas = canvas;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.outputColorSpace = T.LinearSRGBColorSpace;
    this.r.autoClear = false;
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(48, 0.5, 1, 140);
    this.world = new World(this.r, this.scene);
    this.calm = false;

    const add = (p) => { this.scene.add(p.mesh); return p; };
    const horde = { walk: true, uniforms: { uSwing: { value: 0.75 }, uPace: { value: 9.5 } } };
    this.near = add(new Units(models.grunt(), 1300, { ...horde }));
    this.far = add(new Units(models.gruntFar(), 2600, { ...horde }));
    this.bearers = add(new Units(models.bearer(), 260, { ...horde }));
    this.wolves = add(new Units(more.wolf(), 220, { walk: true, four: true, uniforms: { uSwing: { value: 0.75 }, uPace: { value: 17 }, uPivot: { value: new T.Vector2(0.46, 0) } } }));
    this.kegs = add(new Units(models.grunt(models.OUTFIT.lava, true), 260, { ...horde }));
    this.outfits = {};
    this.guns = {};
    this.squad = add(new Units(this.gun('rifle'), 150, { walk: true, fine: true }));
    this.heroMan = add(new Units(models.soldier('rifle', true), 3, { walk: true, fine: true }));
    this.bombs = add(new Units(models.bomb(), 12, { fine: true }));
    this.grenades = add(new Units(models.grenade(), 160));
    this.booms = add(new Units(models.boomerang(), 220));
    this.rocks = add(new Units(models.boulder(), 24, { fine: true }));
    this.spikes = add(new Units(models.spike(), 80));
    this.iceSpikes = add(new Units(more.iceSpike(), 140));
    this.lavaSpikes = add(new Units(more.lavaSpike(), 120));
    this.icicles = add(new Units(more.icicle(), 40, { fine: true }));
    this.iceBits = add(new Units(more.iceSpike(), 24));
    this.balls = add(new Units(more.snowball(), 8, { fine: true }));
    this.iceWalls = add(new Units(more.iceWall(), 4, { fine: true }));
    this.vents = add(new Units(more.ventGrate(), 4, { fine: true }));
    this.rockets = add(new Units(more.rocketShot(), 60));
    this.poles = add(new Units(models.turnstile(), 40, { fine: true }));
    this.ices = add(new Units(models.iceBlock(), 30, { fine: true }));

    this.ground = add(new Quads(560, 3, true));
    this.danger = add(new Quads(60, 5, true));           // colours whoever stands inside a mark
    this.danger.mesh.material.depthTest = false;
    this.panels = add(new Panels(150, 4));
    this.streaks = add(new Streaks(760, 6));
    this.air = add(new Quads(640, 7, false));
    this.sparks = add(new Sparks(1100, 8));
    this.world.scale = this.sparks.uScale;
    this.glyphs = add(new Glyphs(700, 9, font));
    this.pools = [this.near, this.far, this.bearers, this.squad, this.heroMan, this.bombs, this.grenades, this.booms, this.rocks, this.spikes, this.poles, this.ices, this.wolves, this.kegs, this.iceSpikes, this.lavaSpikes, this.icicles, this.iceBits, this.balls, this.iceWalls, this.vents, this.rockets, this.ground, this.danger, this.air, this.panels, this.streaks, this.glyphs];

    this.makeAssists(add);

    // barriers: one plate for each side lane, and two that open when a level starts
    const steel = litMaterial({ fine: true });
    this.steel = steel;
    const plate = (w, x) => {
      const mat = litMaterial({ fine: true }), mesh = new T.Mesh(models.barrierPlate(w), mat);
      mesh.position.set(x, 0.78, -ROAD.wall);
      mesh.rotation.x = -0.42;
      this.scene.add(mesh);
      return mesh;
    };
    const side = ROAD.half - ROAD.mid - 0.42;
    this.plates = [plate(side, ROAD.lanes[0]), plate(side, ROAD.lanes[2])];
    this.doors = [plate(ROAD.mid - 0.14, -ROAD.mid / 2), plate(ROAD.mid - 0.14, ROAD.mid / 2)];
    this.lamps = [-(ROAD.half + 0.05), -ROAD.mid, ROAD.mid, ROAD.half + 0.05].map((x) => {
      const l = new T.Mesh(models.lamp(), litMaterial());
      l.position.set(x, 1.72, -ROAD.wall);
      this.scene.add(l);
      return l;
    });

    this.men = Array.from({ length: SQUAD.drawn }, () => ({ x: 0, y: 0, s: 0, ph: Math.random() * 6.28, kick: 0 }));
    this.corpses = [];
    this.puffs = [];
    this.floats = [];
    this.flashes = [];
    this.chunks = [];                // parts that broke off the boss
    this.bolts = [];
    this.erupts = [];                // spikes that shoot up and sink back
    this.arcs = [];                  // lightning from the squad's own guns
    this.glances = [];               // shots that bounce off
    this.packs = [];                 // where wolves are coming from
    this.opening = 0;                // how far the lane walls have gone down
    this.dyn = this.world.glow.map(() => ({ t: 0, life: 1, s: 0 }));
    this.nextDyn = 1;
    this.trauma = 0;
    this.pop = 0;
    this.door = 0;
    this.up = this.upTo = 0;
    this.time = 0;
    this.detail = 1;
    this.losing = { k: 0, t: 0, age: 0 };
    this.lastClang = 0;
    this.fx = this.makeFx();
    this.resize();
  }

  gun(id, paint) { return (this.guns[id + (paint || '')] ??= models.soldier(id, false, paint)); }

  // ------------------------------------------------------------ setting up
  resize(ratio) {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.ratio = ratio ?? this.ratio ?? Math.min(devicePixelRatio || 1, 2);
    this.r.setPixelRatio(this.ratio);
    this.r.setSize(w, h, false);
    const a = w / h, cam = this.cam;
    cam.aspect = a;
    // Fit the road's width to the screen at the squad's row. Wide windows show more scenery instead.
    const t = Math.tan((cam.fov * Math.PI) / 360), pitch = 0.71, k = 0.44;
    const d = Math.min((ROAD.half + 0.55) / (t * Math.min(a, 0.60)), 31), up = k * d * t;
    this.base = new T.Vector3(0, Math.sin(pitch) * d + Math.cos(pitch) * up, Math.cos(pitch) * d - Math.sin(pitch) * up);
    this.pitch = pitch;
    cam.rotation.set(-pitch, 0, 0);
    cam.updateProjectionMatrix();
    this.world.sky.material.uniforms.uAspect.value = a;
    this.sparks.uScale.value = (h * this.ratio) / (2 * t);
    this.w = w; this.h = h;
    this.unit = (w * 0.5) / (d * t * a);       // screen pixels for one road unit at the squad's row
    this.low = 9;                              // the lowest place where the squad's number still fits on the screen
    while (this.low > 3 && this.down(this.low, 0.68, 3) > h - 8) this.low -= 0.1;
    this.frameUp(this.up || 0);
  }

  // Slides the picture up by some pixels, so the squad stands clear of the home screen's buttons.
  frameUp(px) {
    this.up = px;
    if (px > 0.5) this.cam.setViewOffset(this.w, this.h, 0, px, this.w, this.h); else this.cam.clearViewOffset();
  }
  // How far down the screen a point on the road is, in pixels, before the picture is slid up. `drop` is a distance below it,
  // and `lift` one towards the camera.
  down(z, drop, lift = 0) {
    const y = -this.base.y, dz = z - this.base.z, s = Math.sin(this.pitch), c = Math.cos(this.pitch);
    const depth = -y * s - dz * c - lift, up = y * c - dz * s - drop;
    return (0.5 - up / (depth * 2 * Math.tan((this.cam.fov * Math.PI) / 360))) * this.h;
  }
  // How much of the road you see to each side of its middle there.
  span(z, lift = 0) {
    const depth = this.base.y * Math.sin(this.pitch) + (this.base.z - z) * Math.cos(this.pitch) - lift;
    return (depth * Math.tan((this.cam.fov * Math.PI) / 360) * this.w) / this.h;
  }
  // Screen pixels for one unit up the road, and for one unit sideways, at a row.
  riseAt(y) { return this.down(0.5 - y, 0) - this.down(-0.5 - y, 0); }
  scaleAt(y) { return this.w / 2 / this.span(-y); }
  // Where a squad at this place on the road is on the screen, and the other way round. The camera follows it a little.
  spot(x, y) { return { x: this.w / 2 + x * (1 - FOLLOW) * this.scaleAt(y), y: this.down(-y, 0) - this.up }; }
  sideAt(px, y) { return (px - this.w / 2) / ((1 - FOLLOW) * this.scaleAt(y)); }
  rowAt(py) {
    const s = Math.sin(this.pitch), c = Math.cos(this.pitch), q = (0.5 - (py + this.up) / this.h) * 2 * Math.tan((this.cam.fov * Math.PI) / 360);
    return -this.base.z - (this.base.y * (q * s + c)) / (q * c - s);
  }
  // The last row in which a squad of this size is still on the screen.
  lowest(radius) { return radius * 0.82 + 0.3 + this.rowAt(this.h - this.up - 6); }
  raise(panel, now = false) {
    const number = this.down(this.sim.radius * 0.82 + 0.35, 0.8);       // the lower edge of the squad's number
    this.upTo = panel ? clamp(number + 18 - panel.getBoundingClientRect().top, 0, this.h * 0.42) : 0;
    if (now || !this.settled || this.calm) { this.frameUp(this.upTo); this.settled = true; }
  }

  // The horde wears something else in each world.
  dress(look) {
    if (this.look === look) return;
    this.look = look;
    const p = models.OUTFIT[look], o = (this.outfits[look] ??= [models.grunt(p), models.gruntFar(p)]);
    [this.near, this.far].forEach((pool, i) => { for (const k of ['position', 'normal', 'color', 'limb']) pool.geo.setAttribute(k, o[i].attributes[k]); });
  }

  // With `keep`, soldiers who already stand there stay, and only new ones pop in.
  attach(sim, weapon, keep = false) {
    this.sim = sim;
    const look = WORLDS[sim.level.world].look;
    this.world.use(look);
    this.dress(look);
    const g = this.gun(weapon, sim.weapon.paint);
    this.arcColor = sim.kind === 6 && sim.weapon.paint ? C(sim.weapon.paint) : ARC;
    for (const k of ['position', 'normal', 'color', 'limb']) this.squad.geo.setAttribute(k, g.attributes[k]);
    this.lastX = sim.x;
    this.lastY = sim.y;
    if (keep) return;
    for (const m of this.men) m.s = 0;
    this.corpses.length = this.puffs.length = this.floats.length = this.flashes.length = 0;
    this.sparks.n = 0;
    this.door = 0;
    this.trauma = 0;
    this.lastN = sim.n;
    this.losing.k = 0;
    this.opening = this.bolts.length = this.erupts.length = this.arcs.length = this.glances.length = this.packs.length = 0;
    this.white = 0;
    this.world.open(0);
    this.world.mend();
    for (const c of this.chunks) this.scene.remove(c.o);
    this.chunks.length = 0;
    this.buildBoss(sim);
    this.endT = 0;
  }

  // An upgrade was bought: a ring of light under the squad.
  cheer(id) {
    const c = id === 'damage' ? ORANGE : id === 'rate' ? GOLD : BLUE;
    this.puff({ x: 0, h: 0.06, z: 0, a: 1.5, b: 6, life: 0.45, r: c.r, g: c.g, bl: c.b, alpha: 0.9, add: 0.8, shape: SHAPE.ring, flat: true });
    this.spray(14, 0, 0.4, 0, 4, 0.16, c.r * 1.1, c.g * 1.1, c.b * 1.1, 1);
    this.pop = 1;
  }

  // Where a point on the road is on the screen, in CSS pixels.
  project(x, y, h = 0) {
    const v = new T.Vector3(x, h, -y).project(this.cam);
    return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (0.5 - v.y * 0.5) * this.canvas.clientHeight };
  }

  // ------------------------------------------------------------ effects
  puff(o) { if (this.puffs.length < 260) this.puffs.push({ t: 0, vx: 0, vh: 0, vz: 0, add: 0, turn: Math.random() * 6.28, spin: 0, flat: false, shape: SHAPE.soft, ...o }); }
  float(str, x, h, z, size, color, life = 0.9, rise = 1.6) { if (this.floats.length < 40) this.floats.push({ str, x, h, z, size, color, life, rise, t: 0 }); }
  shake(k) { if (!this.calm) this.trauma = Math.min(1, this.trauma + k); }
  light(x, y, radius, r, g, b, s, life) {
    s *= this.world.lamp;
    const i = this.nextDyn;
    this.nextDyn = 1 + (i % (this.dyn.length - 1));
    this.world.glow[i].set(x, -y, radius, s);
    this.world.glowC[i].setRGB(r, g, b);
    this.dyn[i] = { t: 0, life, s };
  }
  spray(n, x, h, z, speed, size, r, g, b, glow, up = 1) {
    n = Math.ceil(n * this.detail);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = speed * (0.35 + Math.random() * 0.75);
      this.sparks.put(x, h, z, Math.cos(a) * v, (0.3 + Math.random()) * speed * 0.8 * up, Math.sin(a) * v, rand(0.3, 0.75), size * rand(0.6, 1.3), r, g, b, glow);
    }
  }
  boom(x, y, size, hot = true) {
    const z = -y;
    this.puff({ x, h: size * 0.4, z, a: size * 2.0, b: size * 2.8, life: 0.16, r: 1, g: 0.86, bl: 0.55, alpha: 1, add: 1 });
    this.puff({ x, h: 0.05, z, a: size * 0.6, b: size * 2.7, life: 0.38, r: 1, g: 0.75, bl: 0.4, alpha: 0.8, add: 0.7, shape: SHAPE.ring, flat: true });
    this.puff({ x, h: 0.03, z, a: size * 1.9, b: size * 1.9, life: 3.2, r: 0.05, g: 0.03, bl: 0.03, alpha: 0.62, flat: true });
    const n = size > 1.5 ? 5 : 2;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = Math.random() * size * 0.5;
      this.puff({ x: x + Math.cos(a) * d, h: size * 0.3, z: z + Math.sin(a) * d, vh: rand(0.8, 2), a: size * 0.7, b: size * 1.5, life: rand(0.25, 0.42), r: 1, g: rand(0.4, 0.7), bl: 0.12, alpha: 0.95, add: 0.75, shape: SHAPE.smoke, spin: rand(-2, 2) });
      this.puff({ x: x + Math.cos(a) * d, h: size * 0.45, z: z + Math.sin(a) * d, vh: rand(1, 2.4), a: size * 0.8, b: size * 2.0, life: rand(0.6, 1.1), r: 0.16, g: 0.12, bl: 0.13, alpha: 0.5, shape: SHAPE.smoke, spin: rand(-1, 1) });
    }
    if (hot) this.spray(size * 9, x, 0.4, z, 3 + size * 2.2, 0.14, 1, 0.75, 0.25, 1);
    this.light(x, y, size * 1.9, 1, 0.6, 0.25, 1.5, 0.35);
  }
  body(x, h, z, vx, vh, vz, type, size, turn) {
    if (this.corpses.length > 220 * this.detail) return;
    this.corpses.push({ x, h, z, vx, vh, vz, type, size, turn, t: 0, spin: rand(5, 12), life: rand(0.45, 0.7) });
  }

  makeFx() {
    let hits = 0;
    this.resetHits = () => { hits = 0; };
    const v = this;
    return {
      shot(i, x, y) {
        const m = v.men[i];
        if (m) m.kick = 1;
        if (v.flashes.length < 50) v.flashes.push({ i, x: x + 0.19, y: y + 0.45, t: 0 });
      },
      hit(x, y) {
        if (++hits > 14 * v.detail) return;
        v.sparks.put(x, 0.5, -y + 0.2, rand(-2, 2), rand(1, 4), rand(0, 3), rand(0.12, 0.26), 0.2, 1, 0.82, 0.25, 1);
        if (hits % 2 === 0) v.puff({ x: x + rand(-0.15, 0.15), h: 0.55, z: -y + 0.15, vh: 1.2, a: 0.35, b: rand(0.8, 1.25), life: rand(0.14, 0.24), r: 1, g: rand(0.55, 0.82), bl: 0.16, alpha: 0.95, add: 0.55, shape: SHAPE.smoke, spin: rand(-3, 3) });
      },
      kill(x, y, type) {
        const k = type === 1 ? 1.6 : 1;
        v.body(x, 0.1, -y, rand(-1.6, 1.6), rand(2.4, 5), rand(-4.5, -1.2), type, SIZE[type], rand(-0.6, 0.6));
        if (Math.random() < 0.7 * v.detail) { if (type === 2) v.spray(2, x, 0.45, -y, 2.6, 0.16, 0.45, 0.62, 0.9, 0); else v.spray(2 * k, x, 0.45, -y, 2.6, 0.13 * k, 0.85, 0.12, 0.14, 0); }
      },
      clash(x, y, type) {
        v.body(x, 0.2, -y, rand(-2, 2), rand(3, 5), rand(-3, 1), type, SIZE[type], 0);
        if (type === 3) { v.boom(x, y, 2.0); v.shake(0.3); }
        v.spray(3, x, 0.6, -y, 3, 0.14, 1, 0.5, 0.3, 1);
      },
      lose(k, x, y, why, soft) {
        const L = v.losing, light = why === 'horde' || soft;
        if (!light || L.age > 1.5) L.k = L.age = 0;       // a heavy blow or a long bite starts a new number
        L.k += k;
        L.t = 0;
        for (let i = 0; i < Math.min(k, light ? 1 : 9); i++) {
          const m = v.men[(Math.random() * Math.max(1, v.sim.shown)) | 0];
          v.body(m.x, 0.3, -m.y, rand(-3, 3), rand(3.5, 7), rand(1, 5), MAN, 1, 0);
        }
        if (why !== 'horde') v.shake(soft ? 0.14 : 0.5);
      },
      barrierHit(L, x) {
        L.shake = 1;
        if (++hits < 16) v.spray(1, x, 0.9, -ROAD.wall + 0.5, 3, 0.16, 1, 0.85, 0.45, 1);
      },
      barrierBreak(L) {
        v.shake(0.35);
        v.spray(26, L.x, 0.9, -ROAD.wall, 6, 0.2, 0.55, 0.58, 0.64, 0);
        v.spray(16, L.x, 0.9, -ROAD.wall, 5, 0.2, 1, 0.8, 0.2, 1);
        v.puff({ x: L.x, h: 1, z: -ROAD.wall, a: 2, b: 4.5, life: 0.22, r: 1, g: 0.9, bl: 0.6, alpha: 0.9, add: 1 });
        for (let i = 0; i < 4; i++) v.puff({ x: L.x + rand(-1, 1), h: 0.4, z: -ROAD.wall, vh: 1, a: 1, b: 2.6, life: 0.8, r: 0.42, g: 0.38, bl: 0.38, alpha: 0.45, shape: SHAPE.smoke });
        L.fall = 0.0001;
      },
      vault(L) { L.drop = 1; },
      gate(g, val, f) {
        const big = g.big || f.mul, c = f.mul ? PURPLE : g.big ? ORANGE : BLUE;
        v.float('+' + val.toLocaleString('en-US'), g.x, 2.1, -v.sim.y - 0.6, big ? 1.7 : 1.05, big ? GOLD : C('#9fdcff'), 0.8, 2.6);
        v.spray(big ? 20 : 7, g.x, 0.9, -g.y, 4.5, 0.17, c.r * 1.1, c.g * 1.1, c.b * 1.1, 1);
        v.ring(c, big ? 6 : 3.6);
      },
      trap(g) {
        v.shake(0.35);
        v.spray(12, g.x, 0.9, -g.y, 4.5, 0.18, 1, 0.16, 0.12, 1);
        v.ring(TRAP, 5);
      },
      rapid(g) {
        v.float('Rapid fire', clamp(g.x, -2.9, 2.9), 2.1, -v.sim.y - 0.6, 1.0, GOLD, 1, 2.2);
        v.spray(16, g.x, 0.9, -g.y, 4.5, 0.18, 1, 0.8, 0.1, 1);
        v.ring(YELLOW, 6);
      },
      iced(g) { v.float('Frozen shut', clamp(g.x, -2.9, 2.9), 2.0, -v.sim.y - 0.6, 0.85, ICE, 0.9, 1.4); },
      thaw(g) {
        v.shake(0.2);
        v.spray(26, g.x, 0.9, -g.y, 5, 0.24, 0.72, 0.92, 1, 0);
        v.puff({ x: g.x, h: 0.9, z: -g.y, a: 1.5, b: 3.6, life: 0.25, r: 0.7, g: 0.92, bl: 1, alpha: 0.9, add: 0.9 });
      },
      gateHit(g, crossed) {
        g.hit = 1;
        if (crossed) { v.spray(18, g.x, 0.9, -g.y, 5, 0.2, 0.3, 0.7, 1, 1); v.puff({ x: g.x, h: 0.9, z: -g.y, a: 1.6, b: 3.6, life: 0.25, r: 0.4, g: 0.75, bl: 1, alpha: 0.9, add: 0.9 }); }
        else if (++hits < 14 && Math.random() < 0.5) v.spray(1, g.x + rand(-0.8, 0.8), 0.8, -g.y + 0.3, 3, 0.14, g.ice ? 0.75 : 1, 0.92, g.ice ? 1 : 0.6, 1);
      },
      gain() { v.pop = 1; },
      bombHit(b) { if (++hits < 14) v.spray(1, b.x, 0.8, -b.y + 0.5, 3, 0.15, 1, 0.8, 0.4, 1); },
      bomb(b, landed) {
        v.boom(b.x, b.y, landed ? 3.4 : 2.9);
        v.shake(landed ? 0.9 : 0.45);
        if (landed) v.puff({ x: 0, h: 0.05, z: -v.sim.y, a: 3, b: 13, life: 0.5, r: 1, g: 0.4, bl: 0.2, alpha: 0.9, add: 0.6, shape: SHAPE.ring, flat: true });
      },
      burst(x, y, size) {
        if (size < 1) {
          v.puff({ x, h: 0.3, z: -y, a: size * 0.9, b: size * 2.0, life: 0.18, r: 1, g: 0.7, bl: 0.3, alpha: 0.9, add: 0.9, shape: SHAPE.smoke });
          if (Math.random() < 0.5) v.puff({ x, h: 0.05, z: -y, a: 0.5, b: size * 2.6, life: 0.22, r: 1, g: 0.65, bl: 0.3, alpha: 0.5, add: 0.7, shape: SHAPE.ring, flat: true });
          if (Math.random() < 0.4 * v.detail) v.spray(2, x, 0.3, -y, 4, 0.13, 1, 0.7, 0.25, 1);
        } else { v.boom(x, y, size); v.shake(0.16); }
      },
      freeze() {
        v.puff({ x: 0, h: 0.06, z: -14, a: 4, b: 34, life: 0.6, r: 0.45, g: 0.75, bl: 1, alpha: 0.34, add: 0.8, shape: SHAPE.ring, flat: true });
        v.float('Frozen', 0, 1.6, -13, 1.3, ICE, 1.3, 0.5);
      },
      won() { v.shake(1); v.endT = 0; },
      lost() { v.shake(1); },
      ...bossEvents(v, () => ++hits),
      ...assistEvents(v),
      ...trickEvents(v),
    };
  }

  ring(c, size) { this.puff({ x: this.sim.x, h: 0.06, z: -this.sim.y, a: 1.2, b: size, life: 0.35, r: c.r, g: c.g, bl: c.b, alpha: 0.8, add: 0.8, shape: SHAPE.ring, flat: true }); }
  dust(x, y, n) {
    const [r, g, b] = this.world.dirt;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      this.puff({ x: x + Math.cos(a) * 0.6, h: 0.35, z: -y + Math.sin(a) * 0.6, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vh: 1, a: 0.8, b: 2.4, life: rand(0.4, 0.8), r, g, bl: b, alpha: 0.55, shape: SHAPE.smoke });
    }
  }

  // ------------------------------------------------------------ one frame
  frame(dt) {
    const sim = this.sim, t = (this.time += dt);
    this.dt = dt;
    if (!sim) return;
    lights.uTime.value = t;
    for (const p of this.pools) p.begin();

    this.drawHazards(sim, t);
    this.drawHorde(sim, t);
    this.drawSquad(sim, dt, t);
    this.drawShots(sim, t);
    this.drawFires(sim, t);
    this.drawGlances(dt);
    this.drawLanes(sim, dt, t);
    if (sim.arena) this.drawLine(sim);
    this.drawBoss(sim, dt, t);
    this.drawAssists(sim, dt, t);
    this.drawEffects(dt, t);
    this.world.detail = this.detail;
    const thunder = this.world.step(dt, this.streaks);

    for (const p of this.pools) p.end();
    this.sparks.step(dt);
    this.resetHits();

    if (Math.abs(this.upTo - this.up) > 0.4) this.frameUp(this.up + (this.upTo - this.up) * (1 - Math.exp(-dt * 7)));
    // camera: follows a little, shakes a little
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const k = this.trauma * this.trauma, cam = this.cam;
    cam.position.set(
      this.base.x + sim.x * FOLLOW + Math.sin(t * 47) * k * 0.35,
      this.base.y + Math.sin(t * 53 + 1) * k * 0.30,
      this.base.z + Math.sin(t * 41 + 2) * k * 0.22,
    );
    cam.rotation.z = Math.sin(t * 39 + 4) * k * 0.012 - sim.x * 0.0012;
    this.r.clearDepth();            // the sky repaints every pixel, so only depth needs clearing
    this.r.render(this.scene, cam);
    return thunder;
  }

  drawHorde(sim, t) {
    const { hx, hy, ht, hflash, hphase, hrun, hburn, hstun, arena } = sim, cut = 11 + 7 * this.detail, idle = sim.state === 'ready', lost = sim.state === 'lost';
    const frost = sim.frozen > 0 ? 1 : 0;
    for (const p of [this.near, this.far, this.bearers, this.wolves, this.kegs]) {
      const u = p.mesh.material.uniforms;
      u.uFrost.value += (frost - u.uFrost.value) * 0.18;
      u.uSwing.value = frost ? 0 : 0.75;
      u.uPace.value = (idle ? 5 : 9.5) * (p === this.wolves ? 1.7 : 1);
    }
    let flames = 60 * this.detail;
    for (let i = 0; i < sim.hn; i++) {
      const x = hx[i], y = hy[i], halted = arena && !hrun[i], look = hstun[i] > 0 ? -2 : hburn[i] > 0 ? -1 : hflash[i];
      if (look === -1 && y < 24 && flames > 0) { flames--; this.air.put(x, 0.8, -y, 0.62, 0.85, SHAPE.smoke, 1, 0.42 + 0.2 * Math.sin(t * 17 + i), 0.08, 0.8, 0.75, t * 5 + i); }
      const aim = clamp((sim.x - x) * 0.3, -1, 1), turn = y > ROAD.wall ? Math.sin(hphase[i] * 7) * 0.12 : y < sim.y - 0.4 ? Math.PI - aim : aim;      // you may have stepped past them
      const cheer = lost || sim.still > 0 || (halted && !frost) ? -1 : 0;         // or thrown about by the shaking ground
      if (ht[i] === 2) {
        this.wolves.put(x, 0, -y, SIZE[2], turn, hphase[i], look, lost ? -1 : 0);
        continue;
      }
      if (ht[i] === 3) {
        this.kegs.put(x, 0, -y, SIZE[3], turn, hphase[i], look, cheer);
        if (y < 30) this.air.put(x, 1.12, -y, 0.8 + 0.25 * Math.sin(t * 13 + hphase[i]), 0.8, SHAPE.soft, 1, 0.55, 0.12, 0.7, 1);
        continue;
      }
      if (ht[i]) this.bearers.put(x, 0, -y, 1.02, turn, hphase[i], look, cheer);
      else if (y < cut) this.near.put(x, 0, -y, 0.64, turn, hphase[i], look, cheer);
      else this.far.put(x, 0, -y, 0.64, turn, hphase[i], look, cheer);
    }
  }

  drawSquad(sim, dt, t) {
    const shown = sim.shown;
    const per = 1 / Math.max(dt, 0.001), soft = 1 - Math.exp(-dt * 14);
    this.vx = lerp(this.vx || 0, (sim.x - (this.lastX ?? sim.x)) * per, soft);
    this.vy = lerp(this.vy || 0, (sim.y - (this.lastY ?? sim.y)) * per, soft);
    this.lastX = sim.x;
    this.lastY = sim.y;
    const size = lerp(1.18, 0.86, clamp((shown - 10) / 60, 0, 1));
    for (const p of [this.squad, this.heroMan]) {
      p.mesh.material.uniforms.uSwing.value = clamp(Math.hypot(this.vx, this.vy) * 0.14, 0, 0.8);
      p.mesh.material.uniforms.uPace.value = 15;
    }
    const hero = sim.assist ? 1 : 0;
    for (let i = 0; i < this.men.length; i++) {
      const m = this.men[i];
      if (i >= shown) { m.s = 0; continue; }
      // They run to where you send them. Those in the middle are the quickest, and the others stream after them.
      const tx = sim.slotX(i, sim.tx), ty = sim.slotY(i, sim.ty), ease = 1 - Math.exp(-dt * lerp(30, 17, i / shown));
      if (m.s === 0) { m.x = sim.x + rand(-0.5, 0.5); m.y = sim.y + rand(-0.5, 0.5); }
      m.s = Math.min(1, m.s + dt * 5);
      m.x += (tx - m.x) * ease;
      m.y += (ty - m.y) * ease;
      m.kick = Math.max(0, m.kick - dt * 12);
      const pop = m.s < 1 ? smooth(m.s) * (1 + 0.35 * Math.sin(m.s * Math.PI)) : 1;
      const turn = clamp(-this.vx * 0.05, -0.55, 0.55);
      (hero && i === 0 ? this.heroMan : this.squad).put(m.x, 0, -m.y + m.kick * 0.07, size * pop * (hero && i === 0 ? 1.2 : 1), turn, m.ph, 0);
      this.ground.put(m.x, 0.02, -m.y + 0.05, 1.15 * size * pop, 0.95 * size * pop, SHAPE.soft, 0.03, 0.02, 0.05, 0.75);
    }

    // muzzle flashes light up the road in front of the squad
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      if ((f.t += dt) > 0.05) { this.flashes.splice(i, 1); continue; }
      const m = this.men[f.i];
      const arc = sim.kind === 6;
      this.air.put((m ? m.x : f.x) + 0.19 * size, 0.70 * size, -(m ? m.y : f.y) - 0.98 * size, 0.75, 0.75, SHAPE.soft, arc ? 0.4 : 1, arc ? 0.9 : 0.72, arc ? 1 : 0.25, 1, 1, 0);
    }
    if (sim.rapid > 0) {
      const w = sim.radius * 2 + 1.6 + 0.1 * Math.sin(t * 20);
      this.ground.put(sim.x, 0.05, -sim.y, w, w * 0.86, SHAPE.ring, 1, 0.8, 0.15, 0.85 * Math.min(1, sim.rapid), 0.7);
    }
    const g = this.world.glow[0], firing = sim.state === 'run' && (sim.kind < 2 || sim.kind > 4);
    g.set(sim.x, -sim.y - 1.6 - sim.radius * 0.6, 2.2 + sim.radius * 0.5, firing ? 0.30 + 0.12 * Math.sin(t * 60) : 0);

    if (sim.n !== this.lastN) { this.pop = Math.max(this.pop, sim.n > this.lastN ? 1 : 0.35); this.lastN = sim.n; }
    this.pop = Math.max(0, this.pop - dt * 4.5);
    // It stays on the screen and between the walls, and down on the right it stops short of the assist button. At the very
    // back it is in front of the last soldiers.
    if (sim.state !== 'lost') {
      const n = sim.n.toLocaleString('en-US'), z = sim.radius * 0.82 + 0.35 - sim.y, at = Math.min(z, this.low), lift = 1.5 + 1.5 * clamp((z - at) * 2, 0, 1);
      const half = this.glyphs.measure(n) * 0.52, side = Math.min(this.span(at, lift) - 0.2, ROAD.half - 0.35) - half;
      const low = sim.assist ? clamp((this.down(at, 0) - this.h + 165) / 20, 0, 1) : 0;
      const x = clamp(sim.x, -side, lerp(side, Math.min(side, 1.7, 2.4 - half), low));
      // A thumb would cover it, so then it moves up to just above the fingertip.
      const per = this.w / 2 / this.span(at, lift), y = this.down(at, 0.35, lift) - this.up, tip = this.tip;
      const top = this.down(-sim.y - sim.radius * 0.82, 0) - this.up - 16, under = tip && tip.y < y + 44 && Math.abs(tip.x - this.w / 2 - x * per) < 75;
      this.raised = lerp(this.raised || 0, under ? clamp(y - tip.y + 50, 0, Math.max(0, y - top)) : 0, 1 - Math.exp(-dt * 16));
      this.glyphs.text(n, x, 0, at, 1.02 * (1 + this.pop * 0.28), this.pop > 0.4 ? GREEN : WHITE, 1, lift, this.raised / per - 0.35);
    }

    // soldiers lost in quick succession add up into one number
    const L = this.losing;
    if (L.k) {
      L.t += dt;
      L.age += dt;
      this.glyphs.text('-' + L.k.toLocaleString('en-US'), sim.x + 1.15 + sim.radius * 0.5, 1.6 + L.t * 1.4, -sim.y - 0.4, 1.0, RED, clamp(2 - L.t * 2.4, 0, 1), 2);
      if (L.t > 0.8) L.k = L.age = 0;
    }
  }

  drawShots(sim, t) {
    const { px, py, pz, pvx, pvy, pk, pl, pm } = sim, w = sim.weapon;
    for (let i = 0; i < sim.pn; i++) {
      const x = px[i], y = py[i], k = pk[i], m = pm[i];
      if (m === MARK.gold || m === MARK.slug) {
        const g = m === MARK.gold;
        this.streaks.put(x, 0.62, -y, x, 0.62, -y + (g ? 4.4 : 2.2), g ? 0.6 : 0.46, 1, g ? 0.68 : 0.88, g ? 0.03 : 0.62, g ? 0.2 : 0.7);
        this.air.put(x, 0.62, -y, g ? 1.5 : 1.0, g ? 1.5 : 1.0, SHAPE.soft, 1, g ? 0.66 : 0.8, g ? 0.1 : 0.5, 0.7, g ? 0.55 : 1);
      } else if (k === 0) this.streaks.put(x, 0.62, -y, x - pvx[i] * 0.04, 0.62, -y + 1.75, m === MARK.hot ? 0.28 : 0.22, 1, m === MARK.hot ? 0.34 : 0.80, 0.10, m === MARK.hot ? 0.75 : 0.45);
      else if (k === 1) this.streaks.put(x, 0.62, -y, x - pvx[i] * 0.022, 0.62, -y + pvy[i] * 0.022, w.heat ? 0.24 : 0.17, 1, w.heat ? 0.36 : 0.56, w.heat ? 0.02 : 0.12, w.heat ? 0.35 : 0.6);
      else if (k === 2) {
        const s = m === MARK.bit ? 0.62 : m === MARK.first ? 1.25 : 1, ice = w.stun;
        this.grenades.put(x, pz[i], -y, 0.40 * s, 0, 0, 0, t * 9 + i);
        this.ground.put(x, 0.03, -y, 0.5 * s, 0.42 * s, SHAPE.soft, 0, 0, 0, 0.5);
        this.air.put(x, pz[i] + 0.25 * s, -y + 0.15, (ice ? 0.9 : 0.5) * s, (ice ? 0.9 : 0.5) * s, SHAPE.soft, ice ? 0.4 : 1, ice ? 0.85 : 0.55, ice ? 1 : 0.15, ice ? 0.8 : 0.55, 1);
      } else if (k === 4) {
        const s = m === MARK.giant ? 2.1 : 1, turn = -Math.atan2(pvx[i], pvy[i]);
        this.rockets.put(x, 0.62 * s, -y, 1.35 * s, turn, 0, 0, 0);
        this.streaks.put(x, 0.62 * s, -y + 0.3 * s, x, 0.62 * s, -y + (0.6 + pvy[i] * 0.06) * s, 0.34 * s, 1, 0.55, 0.12, 0.8);
        this.ground.put(x, 0.03, -y, 0.5 * s, 0.8 * s, SHAPE.soft, 0, 0, 0, 0.5);
        if (Math.random() < 0.35 * this.detail) this.puff({ x, h: 0.62, z: -y + 0.5, vh: 0.4, a: 0.3, b: 0.95, life: 0.4, r: 0.62, g: 0.60, bl: 0.62, alpha: 0.45, shape: SHAPE.smoke });
      } else if (k === 5) {
        // fire: white-hot at the nozzle, then orange, then dark red as it spreads
        const f = clamp(1 - pl[i] / (w.range / w.speed), 0, 1), s = lerp(0.35, 1.7, f) * (w.width > 0.5 ? 1.25 : 1);
        if (w.blue) this.air.put(x, 0.62 + f * 0.25, -y, s * 0.85, s, SHAPE.smoke, lerp(0.75, 0.10, f), lerp(0.92, 0.30, f), 1, 0.9 * (1 - f * f * 0.7), lerp(0.95, 0.8, f), i * 2.1 + t * 5);
        else this.air.put(x, 0.62 + f * 0.35, -y, s, s * 1.15, SHAPE.smoke, 1, lerp(0.86, 0.22, f), lerp(0.45, 0.04, f), 0.9 * (1 - f * f * 0.75), lerp(0.85, 0.6, f), i * 2.1 + t * 5);
      } else {
        const s = (0.62 + (w.width - 0.4) * 1.5) * (m === MARK.half ? 0.85 : 1), ring = m === MARK.ring || m === MARK.circling, half = m === MARK.half;
        this.booms.put(x, 0.55, -y, s, t * 26 + i, 0, 0);
        this.air.put(x, 0.85, -y, s * 1.6, s * 1.6, SHAPE.ring, ring ? 0.4 : 1, ring ? 0.9 : half ? 0.45 : 0.85, ring ? 1 : half ? 0.15 : 0.35, m === MARK.circling ? 0.2 : ring || half ? 0.5 : 0.32, 0.8, 0);
      }
    }
    const col = this.arcColor;
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i], k = 1 - (a.t += this.dt) / 0.13;
      if (k <= 0) { this.arcs[i] = this.arcs[this.arcs.length - 1]; this.arcs.pop(); continue; }
      let [x, y] = a.pts[0], h = 0.7;
      for (let p = 1; p < a.pts.length; p++) {
        const [tx, ty] = a.pts[p], n = Math.max(1, Math.min(6, Math.round(Math.hypot(tx - x, ty - y) / 1.7))), x0 = x, y0 = y;
        for (let j = 1; j <= n; j++) {
          const e = j / n, last = j === n, nx = lerp(x0, tx, e) + (last ? 0 : rand(-0.32, 0.32)), ny = lerp(y0, ty, e), nh = last ? 0.55 : rand(0.45, 1.15);
          this.streaks.put(nx, nh, -ny, x + (x - nx) * 0.2, h, -(y + (y - ny) * 0.2), (a.big ? 0.42 : 0.30) * (0.5 + k * 0.5), col.r * k, col.g * k, col.b * k, 1);
          x = nx; y = ny; h = nh;
        }
        if (k > 0.6) this.air.put(tx, 0.55, -ty + 0.2, 0.95, 0.95, SHAPE.star, 0.55, 0.95, 1, k, 1, a.seed + p);
      }
    }
  }

  drawLanes(sim, dt, t) {
    sim.lanes.forEach((L, s) => {
      const plate = this.plates[s], v = L.vault, z = -ROAD.wall;
      const closed = v && v.hp > 0;
      L.shake = Math.max(0, (L.shake || 0) - dt * 9);
      if (L.drop) L.drop = Math.max(0, L.drop - dt * 3);
      if (L.fall) L.fall += dt;
      plate.visible = !!closed || (L.fall > 0 && L.fall < 0.5);
      if (closed) {
        L.fall = 0;
        const j = L.shake * 0.05;
        plate.position.set(L.x + Math.sin(t * 90) * j, 0.80 + smooth(L.drop || 0) * 5, z + Math.sin(t * 70) * j);
        plate.rotation.set(-0.42, 0, 0);
        plate.material.uniforms.uFlash.value = L.shake * 0.45;
        const label = Math.ceil(v.hp).toLocaleString('en-US').replace(',', v.hp >= 10000 ? '' : ',');
        this.glyphs.text(label, L.x, 0.82 + smooth(L.drop || 0) * 5, z, label.length > 4 ? 0.86 : 1.12, WHITE, 1, 0.55, 0);
      } else if (plate.visible) {
        plate.position.set(L.x, 0.8 + L.fall * 4 - L.fall * L.fall * 16, z - L.fall * 5);
        plate.rotation.x = -0.42 - L.fall * 8;
      }
      const outer = this.lamps[s ? 3 : 0], inner = this.lamps[s ? 2 : 1], blink = 0.7 + 0.3 * Math.sin(t * 6);
      for (const lamp of [outer, inner]) {
        const red = closed || sim.arena;
        lamp.material.uniforms.uTint.value.setRGB(red ? 1.5 : 0.25, red ? 0.18 : 1.35, red ? 0.12 : 0.4);
        if (lamp === inner) { lamp.position.y = 1.72 - 1.9 * this.opening; if (!(lamp.visible = this.opening < 1)) continue; }
        this.air.put(lamp.position.x, lamp.position.y, z, 1.3, 1.3, SHAPE.soft, red ? 1 : 0.2, red ? 0.15 : 1, red ? 0.1 : 0.35, 0.55 * blink, 1);
      }

      // gates, far ones first so near ones cover them
      const pops = v ? clamp((sim.time - v.born) * 3 - 0.2, 0.001, 1) : 1;
      for (let i = L.gates.length - 1; i >= 0; i--) {
        const g = L.gates[i];
        this.drawGate(g, sim, dt, g.big && sim.state !== 'ready' ? pops : 1);
      }

      for (const b of L.bombs) {
        const near = clamp(1 - b.y / 22, 0, 1), pulse = 0.5 + 0.5 * Math.sin(t * lerp(5, 24, near));
        this.bombs.put(b.x, 0, -b.y, 1.75, 0, 0, b.flash * 0.6 + pulse * near * 0.25, (6.283 - ((t * b.v * 1.1) % 6.283)) || 0.01);
        this.ground.put(b.x, 0.03, -b.y, 2.2, 1.7, SHAPE.soft, 0, 0, 0, 0.7);
        this.ground.put(b.x, 0.04, -b.y, 2.8 + pulse * 0.5, 2.8 + pulse * 0.5, SHAPE.ring, 1, 0.25, 0.1, 0.35 + 0.5 * near, 0.6);
        this.air.put(b.x, 1.9, -b.y, 0.8, 0.8, SHAPE.star, 1, 0.8, 0.35, 0.9, 1, t * 9);
        this.glyphs.text(Math.ceil(b.hp).toLocaleString('en-US'), b.x, 2.35, -b.y, 0.98, near > 0.45 ? RED : WHITE, 1, 0.9);
      }
    });

    if (this.opening && this.opening < 1) { this.opening = Math.min(1, this.opening + dt * 1.9); this.world.open(smooth(this.opening)); }

    // the two doors that hold the horde back until the level starts
    if (sim.state !== 'ready') this.door = Math.min(1, this.door + dt * 1.6);
    this.doors.forEach((d, i) => {
      d.visible = this.door < 1;
      d.position.set((i ? 1 : -1) * (ROAD.mid / 2), 0.80 - smooth(this.door) * 1.9, -ROAD.wall);
    });
  }

  // In a boss fight a line splits the road into a near and a far half.
  drawLine(sim) {
    const b = sim.boss, hot = b.state === 'ward', c = hot ? GOLD : ICE;
    if (b.state !== 'dead') for (let i = 0; i < 9; i++) this.ground.put(-4.68 + i * 1.17, 0.044, -sim.middle, 0.72, 0.17, SHAPE.box, c.r, c.g, c.b, hot ? 0.95 : 0.45, hot ? 0.4 : 0);
  }

  // A revolving door gets narrower as it turns, and then shows its other side. A bar at its foot fills up in the colour that
  // comes next, and it turns when the bar is full.
  drawGate(g, sim, dt, k) {
    const gone = g.y - sim.low + 0.9, pass = gone < 0 ? clamp(1 + gone / 5, 0, 1) : 1, grow = k * lerp(0.7, 1, pass);
    const door = g.sides?.length > 1, big = g.big || door || g.k === 'n' || g.k === 'x' || g.k === '/', h = g.big ? 1.42 : big ? 1.24 : 0.98, w = 2.16, at = h * 0.5 + (door || g.k === 'n' ? 0.26 : 0.12);
    const turn = clamp((sim.time - (g.turned ?? -9)) / TURN, 0, 1), left = door && g.faces ? untilTurn(g, sim) : null;
    // It is edge-on at the very moment its side changes, so it never shows you anything but what you would get.
    const off = Math.min(turn, left === null ? 1 : left / TURN), wide = off < 0.5 ? Math.max(0.05, Math.sin(off * Math.PI)) : 1;
    let f = g.faces ? g.faces[g.side] : { val: g.val };
    if (!g.faces && g.k && g.k !== '+') f = g.k === '-' ? { val: -1 } : g.k === 'n' ? { val: -1 } : f;          // still too far away to read
    const low = g.k === 'n' && f.val < 0, [str, paint] = sign(f, g.big), color = low ? STEEL : paint, hit = (g.hit = Math.max(0, (g.hit || 0) - dt * 8)), ice = g.k === 'i' && g.ice !== 0;
    const far = !g.faces && g.k && g.k !== '+' && g.k !== 'i';
    this.panels.put(g.x, at, -g.y, w * wide, h, ice ? FROZEN : color, (ice ? 0.97 : 0.88) * pass, grow * (1 + hit * 0.05));
    if (!far) this.glyphs.text(str, g.x, at, -g.y, (big ? (str.length > 3 ? 1.08 : 1.24) : 0.92) * grow * (1 + hit * 0.08), ice ? ICE : low ? RED : WHITE, pass * (ice ? 0.75 : 1), door ? 0.4 : 0.12, 0, wide);
    if (door) {
      this.poles.put(g.x, 0, -g.y, grow, 0, 0);
      if (left !== null) this.gauge(g, at - 0.04, w, 1 - left / STAY, sign(g.faces[(g.side || g.faces.length) - 1])[1], 1.35);
    }
    else if (ice) this.ices.put(g.x, 0, -g.y + 0.05, grow * (0.72 + 0.28 * (g.full ? g.ice / g.full : 1)) * (1 + hit * 0.04), 0, 0, hit * 0.25);
    else if (g.k === 'n' && g.faces && pass === 1) {
      // an arrow that asks for more, and how much higher the number can still go
      const part = clamp((g.val - g.low) / (g.max - g.low), 0.04, 1);
      if (part < 1) this.glyphs.text('\u2191', g.x + 0.8, at, -g.y, 0.8 + 0.12 * Math.sin(sim.time * 9), GOLD, 1, 0.2, 0.08 * Math.sin(sim.time * 9));
      this.gauge(g, at, w, part, part < 1 ? GOLD : GREEN);
    }
  }
  // A bar at the foot of a gate, filled up to `part`.
  gauge(g, at, w, part, color, tall = 1) {
    this.panels.put(g.x, at - 0.62, -g.y + 0.53, w, 0.28 * tall, INK, 1);
    this.panels.put(g.x - (w * (1 - part)) / 2 + 0.03, at - 0.61, -g.y + 0.56, Math.max(0.02, w * part - 0.08), 0.2 * tall, color, 1);
  }

  drawEffects(dt, t) {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      if ((c.t += dt) > c.life) { this.corpses[i] = this.corpses[this.corpses.length - 1]; this.corpses.pop(); continue; }
      c.vh -= 17 * dt;
      c.x += c.vx * dt; c.h = Math.max(0, c.h + c.vh * dt); c.z += c.vz * dt;
      const f = c.t / c.life, s = c.size * (f > 0.6 ? 1 - (f - 0.6) / 0.4 : 1), tumble = 0.05 + c.t * c.spin, flash = Math.max(0, 0.8 - f * 3);
      (c.type === MAN ? this.squad : c.type === 1 ? this.bearers : c.type === 2 ? this.wolves : this.near).put(c.x, c.h, c.z, Math.max(0.01, s), c.turn, 0, flash, tumble);
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      if ((p.t += dt) > p.life) { this.puffs[i] = this.puffs[this.puffs.length - 1]; this.puffs.pop(); continue; }
      const f = p.t / p.life, e = 1 - (1 - f) * (1 - f), s = lerp(p.a, p.b, e);
      p.x += p.vx * dt; p.h += p.vh * dt; p.z += p.vz * dt; p.turn += p.spin * dt;
      (p.flat ? this.ground : this.air).put(p.x, p.h, p.z, s, p.len || s, p.shape, p.r, p.g, p.bl, p.alpha * (1 - f * f), p.add, p.turn);
    }
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i], p = c.o.position;
      if ((c.t += dt) > 2.8) { this.scene.remove(c.o); this.chunks.splice(i, 1); continue; }
      c.v.y -= 20 * dt;
      p.addScaledVector(c.v, dt);
      if (p.y < 0.35 && c.v.y < 0) { p.y = 0.35; c.v.set(c.v.x * 0.55, c.v.y * -0.4, c.v.z * 0.55); c.spin.multiplyScalar(0.5); }
      c.o.rotation.x += c.spin.x * dt; c.o.rotation.y += c.spin.y * dt; c.o.rotation.z += c.spin.z * dt;
      if (c.t > 2.2) p.y -= (c.t - 2.2) * 2.5;
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i], k = 1 - (b.t += dt) / 0.3;
      if (k <= 0) { this.bolts.splice(i, 1); continue; }
      const glow = k > 0.6 || k < 0.45 ? k : k * 0.4;       // flickers once
      for (const [x, h, nx, nh] of b.seg) this.streaks.put(nx, nh, b.z, x + (x - nx) * 0.35, h + (h - nh) * 0.35, b.z, 0.55 * (0.5 + glow * 0.5), 0.62 * glow, 0.62 * glow, 1.0 * glow, 1);
    }
    for (let i = this.erupts.length - 1; i >= 0; i--) {
      const e = this.erupts[i], pool = e.kind === 'ice' ? this.iceSpikes : e.kind === 'rock' ? this.spikes : this.lavaSpikes;
      if ((e.t += dt) > e.life) { this.erupts.splice(i, 1); continue; }
      for (const [x, y, size, turn, wait] of e.list) {
        const f = clamp((e.t - wait) / (e.life - 0.1), 0, 1), up = f < 0.12 ? f / 0.12 : f > 0.6 ? 1 - (f - 0.6) / 0.4 : 1;
        if (up > 0.02) pool.put(x, -1.4 * size * (1 - up), -y, size, turn, 0, f < 0.2 ? 0.5 : 0, 0);
      }
    }
    // Paw prints of light run down the side a pack of wolves will come along.
    for (let i = this.packs.length - 1; i >= 0; i--) {
      const p = this.packs[i], left = 2.4 - (p.t += dt);
      if (left <= 0) { this.packs.splice(i, 1); continue; }
      const a = Math.min(1, left * 2, p.t * 4), x = p.side * 2.35;
      this.ground.put(x, 0.05, -14, 0.95, 24, SHAPE.warn, 1, 0.42, 0.10, 0.75 * a, 0.3);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const p = this.floats[i];
      if ((p.t += dt) > p.life) { this.floats.splice(i, 1); continue; }
      const f = p.t / p.life, pop = f < 0.18 ? smooth(f / 0.18) * 1.25 : f < 0.3 ? lerp(1.25, 1, (f - 0.18) / 0.12) : 1;
      this.glyphs.text(p.str, p.x, p.h + p.rise * f, p.z, p.size * pop, p.color, f > 0.7 ? (1 - f) / 0.3 : 1, 2);
    }
    for (let i = 1; i < this.dyn.length; i++) {
      const d = this.dyn[i];
      d.t += dt;
      this.world.glow[i].w = d.s * Math.max(0, 1 - d.t / d.life);
    }
    // drifting mist along the edges of the road
    for (let i = 0; i < 9; i++) {
      const s = i % 2 ? 1 : -1, z = 5 - i * 5.2, d = Math.sin(t * 0.13 + i * 1.9) * 1.6;
      const [r, g, b] = this.world.mist;
      this.air.put(s * (6.1 + Math.sin(i * 7) * 0.9) + d, 0.4, z, 7.5, 4.2, SHAPE.smoke, r, g, b, 0.17, 0, Math.sin(t * 0.05 + i) * 0.4);
    }
  }
}

Object.assign(View.prototype, bossView, assistView, trickView);
