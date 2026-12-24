// How the assists look. These are methods of View. Each one draws what assists.js keeps in sim.helpers.
import * as T from './three.js';
import { Units, SHAPE } from './gl.js';
import * as models from './models.js';
import { C, clamp, lerp, smooth, rand, GOLD, GREEN } from './viewkit.js';
import { THROW } from './assists.js';

// Surfaces that glow by themselves: the shield dome and the laser beam.
const GLOW = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };

export const assistView = {
  makeAssists(add) {
    this.jets = add(new Units(models.jet(), 4, { fine: true }));
    this.cargo = add(new Units(models.cargo(), 2, { fine: true }));
    this.chutes = add(new Units(models.chute(), 20, { fine: true }));
    this.stands = add(new Units(models.turretStand(), 6, { fine: true }));
    this.turrets = add(new Units(models.turretGun(), 6, { fine: true }));
    this.rollers = add(new Units(models.roller(), 6, { fine: true }));
    this.drums = add(new Units(models.drum(), 18, { fine: true }));
    this.pools.push(this.jets, this.cargo, this.chutes, this.stands, this.turrets, this.rollers, this.drums);

    const time = { value: 0 };
    this.dome = new T.Mesh(new T.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), new T.ShaderMaterial({
      ...GLOW, uniforms: { uTime: time, uK: { value: 1 }, uHit: { value: 0 } },
      vertexShader: 'varying vec3 vN, vV, vP; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: /* glsl */ `
        varying vec3 vN, vV, vP; uniform float uTime, uK, uHit;
        float hex(vec2 p) { p *= vec2(1., 1.1547); p = vec2(p.x + p.y * .5, p.y); vec2 i = floor(p), f = fract(p); float m = mod(i.x + i.y, 3.), a = step(1., m), b = step(2., m); vec2 e = step(f.xy, f.yx);
          return dot(e, 1. - f.yx + a * (f.x + f.y - 1.) + b * (f.yx - 2. * f.xy)); }
        void main() {
          float rim = pow(1. - abs(dot(normalize(vN), vV)), 2.2);
          vec2 q = vec2(atan(vP.z, vP.x) * 4.77, vP.y * 5.);
          float cells = 1. - smoothstep(.02, .09, hex(q));
          float scan = smoothstep(.10, 0., abs(vP.y - fract(uTime * .55) * 1.1));
          float foot = smoothstep(.16, 0., vP.y);
          float a = (.10 + rim * .75 + cells * .20 + scan * .22 + foot * .5 + uHit * .35) * uK;
          vec3 col = mix(vec3(.20, .66, 1.), vec3(.86, .98, 1.), clamp(rim * .8 + cells * .35 + uHit, 0., 1.));
          gl_FragColor = vec4(col * a, a * .30);
        }`,
    }));
    this.beam = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      ...GLOW, uniforms: { uTime: time, uK: { value: 1 }, uLen: { value: 1 } },
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU; uniform float uTime, uK, uLen;
        float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(fract(sin(i * 91.7) * 43758.5), fract(sin((i + 1.) * 91.7) * 43758.5), f); }
        void main() {
          float y = vU.y * uLen, x = abs(vU.x - .5) * 2.;
          float w = .62 + .10 * n1(y * 1.3 - uTime * 34.) + .05 * sin(uTime * 60.);
          float core = 1. - smoothstep(w * .28, w * .42, x), body = 1. - smoothstep(w * .45, w, x), halo = exp(-x * x * 3.2) - .04;
          float ends = smoothstep(0., .4, y) * smoothstep(0., 1.2, uLen - y);
          float pulse = .85 + .15 * step(.5, fract(y * .35 - uTime * 6.));
          vec3 col = vec3(1.) * core + vec3(.25, .85, 1.) * body * pulse + vec3(.05, .35, 1.) * max(halo, 0.) * .8;
          gl_FragColor = vec4(col * ends * uK, (body * .8 + core * .2) * ends * uK * .8);
        }`,
    }));
    const beside = () => { const mat = this.beam.material.clone(); mat.uniforms.uTime = time; return new T.Mesh(this.beam.geometry, mat); };
    this.beams = [this.beam, beside(), beside()];
    for (const m of [this.dome, ...this.beams]) { m.frustumCulled = m.visible = false; m.renderOrder = 7; this.scene.add(m); }
    this.glowTime = time;
  },

  drawAssists(sim, dt, t) {
    this.glowTime.value = t;
    this.dome.visible = false;
    for (const b of this.beams) b.visible = false;
    this.domeHit = Math.max(0, (this.domeHit || 0) - dt * 5);
    for (const a of sim.helpers) this[DRAW[a.id]](a, sim, dt, t);
  },

  drawJets(a, sim) {
    const again = a.t > 2.3 ? -1 : 1, t = again < 0 ? a.t - 2.3 : a.t;      // the second time they come back down the road
    for (let i = 0; i < 3; i++) {
      const f = (t - Math.abs(i - 1) * 0.12) * 36, y = again < 0 ? 62 - f : -16 + f, x = (i - 1) * 2.6 + Math.sin(t * 3 + i) * 0.15;
      this.jets.put(x, 7.2, -y, 1.0, Math.sin(t * 2 + i) * 0.05 + (again < 0 ? Math.PI : 0), 0, 0, 0);
      this.ground.put(x, 0.04, -y, 3.4, 3.2, SHAPE.soft, 0, 0, 0.02, 0.5);
      for (const s of [-1, 1]) this.streaks.put(x + s * 0.3, 7.2, -y + 1.6 * again, x + s * 0.3, 7.2, -y + 5.5 * again, 0.35, 0.75, 0.85, 1, 0.7);
    }
  },

  drawDrop(a, sim) {
    const t = a.t, y = -20 + t * 34, n = Math.min(16, a.n), R = Math.max(1.6, sim.radius * 0.9);
    this.cargo.put(0, 8.5, -y, 1.0, 0, 0, 0, 0);
    this.ground.put(0, 0.04, -y, 7, 4, SHAPE.soft, 0, 0, 0.02, 0.5);
    for (let i = 0; i < n; i++) {
      const start = 0.12 + (i / n) * 0.42, f = clamp((t - start) / (a.dur - 0.12 - start), 0, 1);
      if (f <= 0) continue;
      const ang = i * 2.4, d = R * Math.sqrt((i + 0.6) / n), h = 9 * (1 - f) * (1 - f * 0.25), sway = Math.sin(t * 5 + i * 2) * 0.22 * (1 - f);
      const x = sim.x + Math.cos(ang) * d + sway, z = Math.sin(ang) * d * 0.82 - sim.y;
      this.squad.put(x, h, z, 0.9, 0, 0, 0, 0);
      this.chutes.put(x, h + 1.05, z, 1.05 * Math.min(1, f * 6), i, 0, 0, 0);
      this.ground.put(x, 0.045, z, 1.7 - h * 0.09, 1.4 - h * 0.08, SHAPE.soft, 0.02, 0.02, 0.05, 0.55);
    }
    for (const [i, g] of a.thrown.entries()) {
      const f = (t - g.t) / THROW, x = lerp(sim.x + (i % 2 ? 1 : -1) * R * 0.6, g.x, f), y = lerp(sim.y, g.y, f);
      if (f < 1) { this.grenades.put(x, 4.5 * (1 - f) + 2.4 * Math.sin(f * Math.PI) + 0.3, -y, 0.62, 0, 0, 0, f * 11); this.ground.put(x, 0.045, -y, 0.9, 0.7, SHAPE.soft, 0, 0, 0.02, 0.5); }
    }
  },

  drawTurret(a, sim, dt, t) {
    const fall = clamp(a.t / 0.3, 0, 1), left = a.dur - a.t, h = (1 - fall * fall) * 9, out = clamp(left / 0.3, 0, 1);
    if (fall === 1 && !a.down) { a.down = true; this.shake(0.35); this.dust(a.x, a.y, 6); this.puff({ x: a.x, h: 0.06, z: -a.y, a: 1, b: 5, life: 0.35, r: 0.4, g: 0.75, bl: 1, alpha: 0.9, add: 0.8, shape: SHAPE.ring, flat: true }); }
    a.kick = Math.max(0, (a.kick || 0) - dt * 14);
    const size = 1.95 * smooth(out), turn = -a.turn;
    this.stands.put(a.x, h, -a.y, size, 0, 0, 0, 0);
    this.turrets.put(a.x + Math.sin(turn) * a.kick * 0.12, h, -a.y + Math.cos(turn) * a.kick * 0.12, size, turn, 0, 0, 0);
    this.ground.put(a.x, 0.03, -a.y, 3.2 * out, 2.7 * out, SHAPE.soft, 0.02, 0.02, 0.05, 0.8);
    if (sim.assist.tracks) for (const s of [-1, 1]) for (const d of [-0.42, 0.42]) this.drums.put(a.x + s * 0.72, h + 0.02, -a.y + d, 0.62 * smooth(out), 0, 0, 0, (6.283 - ((a.y * 3 + 60) % 6.283)) || 0.01);
    // the ring closes as its time runs out
    const w = 2.3 + 1.9 * clamp(left / a.dur, 0, 1);
    this.ground.put(a.x, 0.05, -a.y, w, w * 0.86, SHAPE.ring, 0.35, 0.75, 1, 0.8 * out, 0.5);
    if (a.flash > 0) {
      a.flash -= dt;
      const c = Math.cos(a.turn), s = Math.sin(a.turn), ox = a.side * 0.35;
      this.air.put(a.x + s * 2.35 + ox * c, 1.8, -a.y - c * 2.35 + ox * s, 1.4, 1.25, SHAPE.star, 1, 0.82, 0.35, 1, 1, t * 40);
    }
  },

  drawDome(a, sim, dt, t) {
    const r = sim.dome || sim.radius * 0.86 + 1, left = a.dur - a.t, u = this.dome.material.uniforms;
    const pop = a.t < 0.3 ? smooth(a.t / 0.3) * (1 + 0.25 * Math.sin((a.t / 0.3) * Math.PI)) : 1;
    this.dome.visible = true;
    this.dome.position.set(sim.x, 0, -sim.y);
    this.dome.scale.set(r * pop, Math.min(2.7, r * 0.95) * pop, r * 0.92 * pop);
    u.uK.value = left < 1.5 ? 0.55 + 0.45 * Math.sin(t * 24) : 1;          // it flickers before it goes
    u.uHit.value = this.domeHit;
    this.ground.put(sim.x, 0.05, -sim.y, r * 2.15 * pop, r * 1.95 * pop, SHAPE.ring, 0.35, 0.8, 1, 0.9, 0.7);
    this.ground.put(sim.x, 0.045, -sim.y, r * 2.6, r * 2.3, SHAPE.soft, 0.15, 0.5, 1, 0.35, 0.8);
  },

  drawRoller(a, sim, dt, t) {
    if (a.t < 0) return;                     // the second one is still on its way
    const jolt = Math.abs(Math.sin(t * 34)) * 0.05, z = -a.y;
    this.rollers.put(a.x, jolt, z, a.size, 0, 0, 0, 0);
    this.drums.put(a.x, 0.06, z - 1.62 * a.size, a.size * 2.1, 0, 0, 0, (6.283 - (((a.y + 20) * 1.05) % 6.283)) || 0.01);
    if (sim.assist.ride && !a.side && !a.off) for (let i = 0; i < 6; i++) this.squad.put(a.x + (i % 2 ? 1 : -1) * 0.5 * a.size, 1.5 * a.size + jolt, z + (0.1 + (i >> 1) * 0.55) * a.size, 0.8, 0, 0, 0, 0);
    this.ground.put(a.x, 0.035, z, 5.2 * a.size, 6.4 * a.size, SHAPE.soft, 0, 0, 0.02, 0.8);
    this.shake(dt * 1.6);
    if (Math.random() < dt * 40) this.puff({ x: a.x + rand(-1.6, 1.6) * a.size, h: 0.3, z: z - 1.2, vh: 1.2, vx: rand(-1.5, 1.5), a: 0.7, b: 2.2, life: rand(0.35, 0.6), r: 0.5, g: 0.43, bl: 0.41, alpha: 0.5, shape: SHAPE.smoke });
    if (Math.random() < dt * 14) this.puff({ x: a.x + 0.72 * a.size, h: 2.6 * a.size, z: z + 1.0, vh: 2.2, vz: 1.5, a: 0.3, b: 1.3, life: 0.6, r: 0.16, g: 0.15, bl: 0.18, alpha: 0.55, shape: SHAPE.smoke });
  },

  drawLaser(a, sim, dt, t) {
    const c = sim.assist, from = sim.y + sim.radius * 0.82 + 0.5, len = Math.max(0.1, a.reach - from), k = Math.min(1, a.t * 8) * clamp((a.dur - a.t) * 5, 0, 1), hot = a.heat || 1, wide = (c.wide / 1.1) * (0.8 + 0.2 * hot);
    for (const [i, lean] of (c.fan ? [0, -c.fan, c.fan] : [0]).entries()) {
      const B = this.beams[i], mid = from + len / 2, x = a.x + lean * (mid - sim.y), s = i ? 0.55 : 1, turn = -Math.atan(lean);
      B.visible = len > 0.2;
      B.position.set(x, 0.72 - i * 0.02, -mid);
      B.rotation.y = turn;
      B.scale.set(3.4 * (0.75 + 0.25 * k) * wide * s, 1, len / Math.cos(turn));
      B.material.uniforms.uK.value = k * (i ? 0.8 : 0.85 + 0.15 * hot);
      B.material.uniforms.uLen.value = len;
      this.ground.put(x, 0.04, -mid, 4.6 * wide * s, len + 2, SHAPE.box, 0.10, 0.45, 1, 0.20 * k * hot, 1, turn);
      this.ground.put(x, 0.035, -mid, 1.3 * wide * s, len, SHAPE.box, 0.02, 0.01, 0.02, 0.5 * k, 0, turn);
    }
    this.air.put(a.x, 0.75, -from, 2.6 + 0.4 * Math.sin(t * 50), 2.6, SHAPE.soft, 0.5, 0.9, 1, 0.9 * k, 1);
    this.light(a.x, from + 3, 4, 0.3, 0.75, 1, 1.1 * k, 0.12);
    this.shake(dt * 1.1);
    for (let i = 0; i < 3; i++) if (Math.random() < dt * 45 * this.detail) this.sparks.put(a.x + rand(-0.6, 0.6), 0.6, -(from + Math.random() * len), rand(-4, 4), rand(2, 6), rand(-3, 3), rand(0.2, 0.45), 0.2, 0.7, 0.95, 1, 1);
  },
};
const DRAW = { flare: 'drawJets', drop: 'drawDrop', turret: 'drawTurret', dome: 'drawDome', roller: 'drawRoller', laser: 'drawLaser' };

export const assistEvents = (v) => ({
  assist(a) {
    if (a.id === 'drop') v.float('+' + a.n, a.x ?? v.sim.x, 3.4, 0.4 - v.sim.y, 1.5, GREEN, 1.7, 1);
    if (a.id === 'dome') v.puff({ x: v.sim.x, h: 0.06, z: -v.sim.y, a: 1, b: 9, life: 0.4, r: 0.35, g: 0.8, bl: 1, alpha: 0.9, add: 0.9, shape: SHAPE.ring, flat: true });
  },
  turret(a) { a.flash = 0.045; a.kick = 1; },
  // Something ran into the shield dome.
  shrug() { v.domeHit = 1; },
  // The dome bursts and its shockwave runs up the road.
  shock(y) {
    v.shake(0.6);
    v.light(0, 4, 8, 0.4, 0.8, 1, 1.6, 0.5);
    v.puff({ x: v.sim.x, h: 1, z: -v.sim.y, a: 3, b: 9, life: 0.25, r: 0.5, g: 0.88, bl: 1, alpha: 0.9, add: 1 });
    for (let i = 0; i < 4; i++) v.puff({ x: v.sim.x * (1 - i * 0.25), h: 0.07, z: -v.sim.y - i * 1.5, a: 2, b: 14 + i * 9, life: 0.45 + i * 0.14, r: 0.4, g: 0.82, bl: 1, alpha: 0.9 - i * 0.15, add: 0.85, shape: SHAPE.ring, flat: true });
  },
  // The steamroller runs into the boss.
  crash(a) {
    v.boom(a.x, a.y, 2.8);
    v.shake(0.9);
    v.spray(26, a.x, 1, -a.y, 7, 0.3, 0.95, 0.72, 0.15, 0);
    v.float('Crash!', a.x, 4.4, -a.y, 1.3, GOLD, 1, 0.8);
  },
});
