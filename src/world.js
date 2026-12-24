// The place a level happens in: sky, road, walls, scenery and weather. There is one look for each world.
import * as T from './three.js';
import { Mesher, litMaterial, lights } from './gl.js';
import { ROAD } from './data.js';
import { rng } from './sim.js';

const NOISE = /* glsl */ `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p, float per) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(mod(i, per)), h21(mod(i + vec2(1, 0), per)), f.x), mix(h21(mod(i + vec2(0, 1), per)), h21(mod(i + 1., per)), f.x), f.y);
  }
  float fbm(vec2 p, float per) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * vn(p, per); p *= 2.; per *= 2.; a *= .5; } return s; }
  vec2 vor(vec2 p, float per) {
    vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), c = mod(i + g, per), o = vec2(h21(c), h21(c + 17.3));
      float d = length(g + o - f);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return vec2(a, b - a);
  }`;

// Draws a shader once into a texture, so the phone never has to compute it again. The same texture is painted over
// when another world comes up, or when the phone has dropped its graphics memory.
class Baked {
  constructor(renderer, w, h) {
    this.r = renderer;
    this.rt = new T.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false, anisotropy: 4 });
    this.quad = new T.Mesh(new T.PlaneGeometry(1, 1));
    this.quad.frustumCulled = false;
    this.scene = new T.Scene();
    this.scene.add(this.quad);
    this.mats = {};
  }
  paint(name, body) {
    this.quad.material = this.mats[name] ??= new T.ShaderMaterial({
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }',
      fragmentShader: `varying vec2 vU; ${NOISE} void main() { ${body} }`,
    });
    this.r.setRenderTarget(this.rt);
    this.r.render(this.scene, new T.Camera());
    this.r.setRenderTarget(null);
  }
}

const c = (hex, k = 1) => new T.Color(hex).multiplyScalar(k), v3 = (...a) => new T.Vector3(...a);
// In the road's picture, the fourth channel says where it glows.
const LOOKS = {
  storm: {
    light: { uKeyDir: v3(-0.3, 0.86, 0.42), uKey: c('#ffe2bd', 0.62), uSky: c('#a79fc4', 0.72), uGround: c('#4a2f2a'), uRimL: c('#ff8a2e', 0.75), uRimR: c('#8f7bff', 0.7), uFog: c('#7d4a4c'), uFogAt: new T.Vector2(24, 64) },
    left: v3(0.34, 0.10, -0.10), right: v3(-0.02, 0, 0.34), hot: v3(0, 0, 0), dim: v3(0.70, 0.74, 0.84), low: 0.38,
    mist: [0.60, 0.52, 0.58], dirt: [0.5, 0.43, 0.41], bolts: true,
    sky: /* glsl */ `
      vec2 p = vU * vec2(3., 6.);          // whole periods, so the clouds repeat without a seam as they drift
      vec2 w = vec2(fbm(p + 1.7, 3.), fbm(p + 9.2, 3.));
      float n = fbm(p + 2.4 * w, 3.), m = fbm(p * 2. + 2.2 * w + 4., 6.);
      float side = smoothstep(.30, .70, vU.x + (n - .5) * .35);
      float k = smoothstep(.36, .62, n * .72 + m * .32);
      vec3 warm = mix(vec3(.40, .18, .13), mix(vec3(.95, .50, .24), vec3(1., .86, .58), smoothstep(.45, 1., k)), k);
      vec3 cool = mix(vec3(.22, .19, .35), mix(vec3(.54, .48, .74), vec3(.92, .89, 1.), smoothstep(.45, 1., k)), k);
      vec3 col = mix(warm, cool, side);
      gl_FragColor = vec4(col, 1.);`,
    road: /* glsl */ `
      vec2 p = vU * 5.;
      #define H(q) (fbm((q), 5.) * .75 + fbm((q) * 4. + 3., 20.) * .30 - .16 * (1. - smoothstep(.0, .07, vor((q) * 2. + 1.3 * vec2(vn((q) * 3., 15.), vn((q) * 3. + 7., 15.)), 10.).y)) * smoothstep(.48, .62, fbm((q) + 5., 5.)))
      float e = .012, h = H(p), dx = H(p + vec2(e, 0.)) - h, dy = H(p + vec2(0., e)) - h;
      float lit = clamp(.55 + (dx * .8 + dy * 1.0) * -9., .1, 1.25);
      vec3 col = mix(vec3(.17, .145, .14), vec3(.47, .41, .375), smoothstep(.15, .85, h));
      col = mix(col, vec3(.40, .35, .37), .35 * fbm(p * 2. + 11., 10.));
      float peb = smoothstep(.16, .05, vor(p * 7., 35.).x) * step(.78, vn(floor(p * 7.) + .5, 35.));
      col = mix(col * (.45 + .85 * lit), vec3(.55, .50, .47) * (.5 + .7 * lit), peb * .6);
      gl_FragColor = vec4(col, 0.);`,
  },
  frost: {
    light: { uKeyDir: v3(0.24, 0.86, 0.44), uKey: c('#e6efff', 0.66), uSky: c('#9db8e6', 0.80), uGround: c('#4a5a82'), uRimL: c('#46ffb4', 0.50), uRimR: c('#5c8cff', 0.85), uFog: c('#7d9cc6'), uFogAt: new T.Vector2(26, 66) },
    left: v3(-0.10, 0.12, 0.02), right: v3(-0.12, -0.02, 0.16), hot: v3(0, 0, 0), dim: v3(0.72, 0.80, 0.92), low: 0.55,
    mist: [0.74, 0.85, 1.0], dirt: [0.90, 0.95, 1.0], lamp: 0.42, snow: { n: 420, fall: -0.10, sway: 0.55, size: 0.17, color: v3(0.95, 0.98, 1), glow: 0 },
    // northern lights: folded curtains, green on the left and blue to violet on the right
    sky: /* glsl */ `
      vec2 p = vU * vec2(3., 6.);
      float w = fbm(p * vec2(1., .5) + 3., 3.), n = fbm(p + 2. * vec2(w, fbm(p + 8.3, 3.)), 3.);
      vec3 col = mix(vec3(.05, .12, .27), vec3(.17, .28, .52), smoothstep(.25, .75, n));
      float ray = fbm(vec2(vU.x * 12. + w * 3., 4.), 12.), fold = vn(vec2(vU.x * 6. + w * 4., 1.), 6.);
      float band = 0.;
      for (int i = 0; i < 4; i++) { float at = fract(float(i) * .25 + .07 + .10 * sin(vU.x * 6.283 + float(i) * 1.7) + .06 * w), d = fract(vU.y - at); band += exp(-d * 15.) * smoothstep(0., .012, d) * (.45 + .9 * fold); }
      vec3 tint = mix(vec3(.16, .95, .58), mix(vec3(.20, .62, 1.), vec3(.55, .36, 1.), smoothstep(.6, 1., vU.x)), smoothstep(.35, .75, vU.x + (w - .5) * .4));
      col += tint * band * (.35 + 1.1 * ray * ray);
      vec2 g = floor(vU * vec2(90., 180.)), f = fract(vU * vec2(90., 180.)) - .5;
      col += vec3(.8, .9, 1.) * step(.985, h21(g)) * smoothstep(.22, .0, length(f)) * (1. - min(1., band));
      gl_FragColor = vec4(col, 1.);`,
    // packed snow with drifts, blue shadows, and patches where the ice shows through
    road: /* glsl */ `
      vec2 p = vU * 5.;
      #define H(q) (fbm(q, 5.) * .8 + fbm((q) * 4. + 3., 20.) * .22)
      float e = .012, h = H(p), dx = H(p + vec2(e, 0.)) - h, dy = H(p + vec2(0., e)) - h;
      float lit = clamp(.62 + (dx * -.7 + dy) * -7., .25, 1.2);
      vec3 col = mix(vec3(.40, .50, .68), vec3(.70, .77, .88), smoothstep(.2, .8, h)) * (.55 + .60 * lit);
      float ice = smoothstep(.56, .68, fbm(p + 9., 5.));
      vec2 v = vor(p * 2. + vn(p * 3., 15.), 10.);
      vec3 glaze = mix(vec3(.24, .42, .62), vec3(.44, .64, .82), fbm(p * 4. + 2., 20.)) + .32 * (1. - smoothstep(.0, .035, v.y));
      col = mix(col, glaze, ice * .75);
      col += .10 * step(.93, vn(floor(p * 40.) + .5, 200.)) * (1. - ice);
      gl_FragColor = vec4(col * .92, 0.);`,
  },
  lava: {
    light: { uKeyDir: v3(-0.28, 0.86, 0.42), uKey: c('#ffd2a6', 0.66), uSky: c('#9c8794', 0.74), uGround: c('#8c3413'), uRimL: c('#ff5a1c', 0.95), uRimR: c('#7f9cff', 0.62), uFog: c('#5e2119'), uFogAt: new T.Vector2(26, 66) },
    left: v3(0.40, 0.04, -0.12), right: v3(0.02, 0.02, 0.22), hot: v3(1.0, 0.36, 0.06), dim: v3(0.74, 0.70, 0.74), low: 0.45,
    mist: [0.40, 0.17, 0.12], dirt: [0.34, 0.28, 0.28], snow: { n: 150, fall: 0.085, sway: 0.9, size: 0.15, color: v3(1, 0.52, 0.12), glow: 1 },
    sky: /* glsl */ `
      vec2 p = vU * vec2(3., 6.);
      vec2 w = vec2(fbm(p + 1.7, 3.), fbm(p + 9.2, 3.));
      float n = fbm(p + 2.8 * w, 3.), m = fbm(p * 2. + 2.2 * w + 4., 6.), k = smoothstep(.34, .66, n * .72 + m * .32);
      vec3 col = mix(vec3(.10, .035, .04), mix(vec3(.46, .12, .07), vec3(1., .46, .14), smoothstep(.5, 1., k)), k * k);
      float side = smoothstep(.45, .95, vU.x + (n - .5) * .4);
      col = mix(col, col * vec3(.55, .60, .95) + vec3(.02, .02, .06), side * .7);
      gl_FragColor = vec4(col, 1.);`,
    // paving of black stone with fire in its joints
    road: /* glsl */ `
      vec2 p = vU * 5., q = p * 2.4 + .55 * vec2(vn(p * 3., 15.), vn(p * 3. + 7., 15.));
      vec2 v = vor(q, 12.);
      float e = .012, h = fbm(p * 2., 10.), dx = fbm((p + vec2(e, 0.)) * 2., 10.) - h, dy = fbm((p + vec2(0., e)) * 2., 10.) - h;
      float slab = vn(q, 12.), lit = clamp(.58 + (dx * .8 + dy) * -5., .15, 1.2), joint = 1. - smoothstep(.02, .10, v.y);
      vec3 col = mix(vec3(.17, .135, .145), vec3(.38, .315, .315), smoothstep(.2, .8, h * .75 + slab * .2)) * (.5 + .75 * lit);
      col *= 1. - .62 * joint;
      col += vec3(.10, .085, .085) * smoothstep(.10, .16, v.y) * (1. - smoothstep(.16, .26, v.y)) * lit;
      float fire = (1. - smoothstep(.0, .055, v.y)) * smoothstep(.50, .66, fbm(p + 5., 5.));
      gl_FragColor = vec4(col, fire);`,
  },
};

export class World {
  constructor(renderer, scene) {
    this.scene = scene;
    this.time = 0;
    this.boltAt = 2.2;
    this.bolt = null;
    this.r = rng(77);
    this.calm = false;              // softer flashes for people who ask for reduced motion
    this.detail = 1;
    this.sets = {};
    this.falling = 0;               // how far the road behind the titan has gone down
    this.skyPic = new Baked(renderer, 512, 1024);
    this.roadPic = new Baked(renderer, 1024, 1024);
    this.uLow = { value: 0.38 };

    this.sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uMap: { value: this.skyPic.rt.texture }, uTime: lights.uTime, uBolt: lights.uBolt, uSide: { value: 0 }, uAspect: { value: 0.5 }, uLow: this.uLow },
      vertexShader: 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU; uniform sampler2D uMap; uniform float uTime, uBolt, uSide, uAspect, uLow;
        void main() {
          // Keep the picture's left half on the left and its right half on the right at any screen shape.
          vec2 p = vec2(vU.x, vU.y * min(1., .55 / uAspect) * .9);
          vec3 a = texture2D(uMap, p + vec2(0., uTime * .006)).rgb;
          vec3 b = texture2D(uMap, vec2(p.x, p.y * 1.7 + .3 - uTime * .011)).rgb;
          float lum = dot(b, vec3(.33));
          vec3 col = a * (.66 + .75 * smoothstep(.15, .75, lum));
          col *= mix(uLow, 1.12, smoothstep(.10, .72, vU.y));
          float g = exp(-6. * pow(vU.x - uSide, 2.) - 5. * pow(vU.y - .82, 2.));
          col += uBolt * g * vec3(.75, .72, 1.);
          gl_FragColor = vec4(col, 1.);
        }`,
    }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);

    this.glow = Array.from({ length: 6 }, () => new T.Vector4(0, 0, 1, 0));       // x, z, radius, strength
    this.glowC = Array.from({ length: 6 }, () => new T.Color(1, 0.6, 0.2));
    this.uOpen = { value: 0 };              // 1 once the lane walls are down
    this.uTear = { value: 999 };            // past this, the road has fallen away
    this.uLook = { uSideL: { value: v3(0, 0, 0) }, uSideR: { value: v3(0, 0, 0) }, uHot: { value: v3(0, 0, 0) }, uDim: { value: v3(1, 1, 1) } };
    const rock = { value: this.roadPic.rt.texture };
    const road = new T.Mesh(new T.PlaneGeometry(ROAD.half * 2 + 0.6, 92, 1, 24).rotateX(-Math.PI / 2).translate(0, 0, -34), new T.ShaderMaterial({
      uniforms: { ...lights, uRock: rock, uL: { value: this.glow }, uLC: { value: this.glowC }, uOpen: this.uOpen, uTear: this.uTear, ...this.uLook },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 vP; uniform sampler2D uRock; uniform vec4 uL[6]; uniform vec3 uLC[6];
        uniform vec3 uFog, uSideL, uSideR, uHot, uDim; uniform vec2 uFogAt; uniform float uBolt, uOpen, uTear, uTime;
        void main() {
          vec2 uv = vP.xz / 11.;
          vec4 t = texture2D(uRock, uv);
          vec3 a = t.rgb, b = texture2D(uRock, uv * .29 + .37).rgb;
          vec3 col = a * (.62 + 1.25 * b.r);
          float y = -vP.z, ax = abs(vP.x), past = smoothstep(8.95, 9.1, y) * (1. - uOpen);
          float edge = uTear - y + (a.r - .3) * 5. + sin(vP.x * 2.1) * .35;
          if (edge < 0.) discard;
          col = mix(col, col * uDim + .012, smoothstep(2.74, 2.80, ax) * past);
          col *= .50 + .50 * smoothstep(0., .9, 5.25 - ax);
          col *= mix(1., .55 + .45 * smoothstep(0., .42, abs(ax - 2.75)), past);
          float s = vP.x / 5.2;
          col *= vec3(1.06, 1., .98) + uSideL * max(-s, 0.) * max(-s, 0.) + uSideR * max(s, 0.) * max(s, 0.);
          for (int i = 0; i < 6; i++) {
            vec2 d = vP.xz - uL[i].xy;
            col += (col * 1.3 + .05) * uLC[i] * uL[i].w * exp(-dot(d, d) / (uL[i].z * uL[i].z));
          }
          col *= 1. + uBolt * .35;
          // The joints glow most along the sides, where no attack has to be read.
          col += uHot * t.a * (.22 + .78 * smoothstep(2., 5., ax)) * (.72 + .28 * sin(uTime * 1.4 + vP.z * .8 + b.g * 9.));
          col += uHot * 1.5 * (1. - smoothstep(0., 1.1, edge)) * step(uTear, 900.);
          float f = clamp((y - uFogAt.x) / (uFogAt.y - uFogAt.x), 0., 1.);
          col = mix(col, uFog, f * f * .82);
          gl_FragColor = vec4(col, 1.);
        }`,
    }));
    road.renderOrder = -5;
    scene.add(road);
    // A river of lava far below the fortress. It borrows its pattern from the road.
    this.river = new T.Mesh(new T.PlaneGeometry(60, 110, 1, 12).rotateX(-Math.PI / 2).translate(0, -3.2, -40), new T.ShaderMaterial({
      uniforms: { ...lights, uRock: rock },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 vP; uniform sampler2D uRock; uniform float uTime; uniform vec3 uFog; uniform vec2 uFogAt;
        void main() {
          vec2 p = vP.xz / 15.;
          float w = texture2D(uRock, p * .5 + uTime * .004).g;
          float n = texture2D(uRock, p + vec2(w * .5, uTime * .018)).g, m = texture2D(uRock, p * 1.9 - vec2(w * .3, uTime * -.027)).g;
          float heat = smoothstep(.10, .34, n * .6 + m * .5);
          vec3 col = mix(vec3(1., .74, .24), mix(vec3(.96, .30, .05), vec3(.22, .05, .04), smoothstep(.45, 1., heat)), smoothstep(0., .5, heat));
          float f = clamp((-vP.z - uFogAt.x) / (uFogAt.y - uFogAt.x), 0., 1.);
          gl_FragColor = vec4(mix(col, uFog * 1.35, f * .7), 1.);
        }`,
    }));
    this.river.renderOrder = -6;
    this.river.visible = false;
    scene.add(this.river);
    this.use('storm');
  }

  // Changes the whole place to another world's look.
  use(look) {
    if (this.look === look) return;
    const L = LOOKS[look], old = this.sets[this.look];
    if (old) for (const m of Object.values(old)) m.visible = false;
    this.look = look;
    for (const [k, v] of Object.entries(L.light)) lights[k].value.copy(v);
    lights.uKeyDir.value.normalize();
    this.uLook.uSideL.value.copy(L.left); this.uLook.uSideR.value.copy(L.right); this.uLook.uHot.value.copy(L.hot); this.uLook.uDim.value.copy(L.dim);
    this.uLow.value = L.low;
    this.mist = L.mist;
    this.dirt = L.dirt;
    this.lamp = L.lamp ?? 1;                // how much a glow lights up the ground; snow needs much less
    this.river.visible = look === 'lava';
    this.bolt = null;
    lights.uBolt.value = 0;
    const set = (this.sets[look] ??= this.build(look, L));
    for (const m of Object.values(set)) m.visible = true;
    this.walls = set.walls;
    this.paint();
  }
  paint() {
    this.skyPic.paint(this.look, LOOKS[this.look].sky);
    this.roadPic.paint(this.look, LOOKS[this.look].road);
  }

  build(look, L) {
    const still = new Mesher(), walls = new Mesher(), far = new Mesher(), r = rng(5);
    this[look](still, walls, r, far);
    const mat = litMaterial(), set = { still: new T.Mesh(still.build(), mat), walls: new T.Mesh(walls.build(), mat) };
    if (far.pos.length) set.far = new T.Mesh(far.build(), mat);
    for (const m of Object.values(set)) m.renderOrder = -4;
    if (L.snow) set.weather = this.weather(L.snow);
    this.scene.add(...Object.values(set));
    return set;
  }

  // The striped posts where the lanes begin are the same in every world, because they tell you where the lanes are.
  posts(m, walls, top) {
    for (const s of [-1, 1]) for (const [to, px] of [[walls, s * ROAD.mid], [m, s * (ROAD.half + 0.05)]]) {
      for (let i = 0; i < 5; i++) to.box(0.44, 0.30, 0.44, i % 2 ? '#1d1a20' : '#f7c417', { x: px, y: 0.15 + i * 0.30, z: -ROAD.wall });
      to.box(0.54, 0.10, 0.54, top, { x: px, y: 1.54, z: -ROAD.wall });
    }
  }

  // Walls, lane dividers, rocks and dead trees.
  storm(m, walls, r) {
    const steel = '#6f6a73', dark = '#3d3941', top = '#a19aa6';
    const near = 9, far = -78, len = near - far, mid = (near + far) / 2;
    for (const s of [-1, 1]) {
      const x = s * (ROAD.half + 0.22);
      m.box(0.34, 0.70, len, steel, { x, y: 0.32, z: mid, dark: 0.45, top });
      m.box(0.46, 0.12, len, top, { x: x + s * 0.02, y: 0.72, z: mid });
      for (let z = near - 1; z > far; z -= 3.1) {
        m.box(0.52, 1.18, 0.50, dark, { x: x + s * 0.06, y: 0.56, z, rz: s * -0.06, dark: 0.35, top: '#8a838f' });
        m.box(0.60, 0.12, 0.58, top, { x: x + s * 0.02, y: 1.18, z, rz: s * -0.06 });
      }
      const d = s * ROAD.mid, zs = -ROAD.wall;
      walls.box(0.20, 0.52, 70, steel, { x: d, y: 0.24, z: zs - 35, dark: 0.45, top });
      walls.box(0.28, 0.09, 70, top, { x: d, y: 0.53, z: zs - 35 });
      for (let z = zs - 3; z > far; z -= 3.1) walls.box(0.32, 0.82, 0.32, dark, { x: d, y: 0.40, z, dark: 0.3, top: '#8a838f' });
    }
    this.posts(m, walls, top);
    // boulders below the edge of the road
    for (let i = 0; i < 40; i++) {
      const s = i % 2 ? 1 : -1, z = 8 - i * 1.6 - r() * 1.5, k = 0.5 + r() * 0.9;
      m.add(new T.DodecahedronGeometry(1, 0), '#1f171c', { x: s * (6.2 + r() * 1.5), y: -1.0 - r() * 0.8, z, s: [k * (0.8 + r() * 0.5), k * (0.6 + r() * 0.5), k], rx: r() * 6, ry: r() * 6, dark: 0.6, top: '#3a2e34' });
    }
    // dead trees
    const plant = (x, y, z, size, lean) => this.tree(m, r, x, y, z, size, lean);
    const spots = [[-7.4, 1.6, 1.1], [-8.8, -7, 1.25], [-7.6, -16, 1.3], [-9.6, -25, 1.6], [-8.2, -36, 1.7], [-10.5, -50, 2.1], [-13, -14, 1.9], [-15, -32, 2.4]];
    for (const [x, z, k] of spots) {
      plant(x, -2.6, z, k, 0.16);
      plant(-x + (r() - 0.5) * 1.2, -2.6, z - 3 - r() * 3, k * (0.9 + r() * 0.25), -0.16);
    }
    // twisted branches reaching in at the bottom corners, close to the camera
    plant(-6.6, -0.9, 6.6, 0.95, 0.62);
    plant(6.8, -0.9, 6.9, 0.9, -0.62);
  }

  // A suspension bridge under snow: stone parapets with lanterns, pylons with cables, pines on the cliffs beside it.
  frost(m, walls, r) {
    const stone = '#6f86ad', dark = '#3c4f75', snow = '#f1f7ff', ice = '#8fd0f5';
    const near = 9, far = -78, len = near - far, mid = (near + far) / 2;
    for (const s of [-1, 1]) {
      const x = s * (ROAD.half + 0.22), d = s * ROAD.mid, zs = -ROAD.wall;
      m.box(0.36, 0.70, len, stone, { x, y: 0.32, z: mid, dark: 0.45, top: '#9fb5d8' });
      m.box(0.56, 0.20, len, snow, { x: x + s * 0.02, y: 0.76, z: mid, dark: 0.15 });
      let i = 0;
      for (let z = near - 1; z > far; z -= 3.1, i++) {
        m.box(0.52, 1.20, 0.52, dark, { x: x + s * 0.06, y: 0.56, z, dark: 0.35, top: stone });
        m.ball(0.40, snow, { x: x + s * 0.05, y: 1.20, z, s: [1, 0.62, 1], seg: 8, rows: 5 });
        if (i % 2) { m.box(0.24, 0.34, 0.24, '#ffd27a', { x: x + s * 0.05, y: 1.62, z, glow: 1.7 }); m.cone(0.26, 0.24, dark, { x: x + s * 0.05, y: 1.92, z, seg: 4, ry: 0.785 }); }
        else m.ball(0.55, snow, { x: x - s * 0.18, y: 0.02, z: z - 1.4, s: [0.9, 0.5, 1.7], seg: 8, rows: 5, dark: 0.15 });
      }
      walls.box(0.22, 0.50, 70, stone, { x: d, y: 0.24, z: zs - 35, dark: 0.45, top: ice });
      walls.box(0.34, 0.14, 70, snow, { x: d, y: 0.54, z: zs - 35 });
      for (let z = zs - 3; z > far; z -= 3.1) { walls.box(0.34, 0.78, 0.34, dark, { x: d, y: 0.38, z, dark: 0.3, top: stone }); walls.ball(0.26, snow, { x: d, y: 0.80, z, s: [1, 0.6, 1], seg: 7, rows: 4 }); }
      // pylons, the cables between them, and the ropes the bridge hangs from
      const px = s * 6.55, tall = 8.4, at = [6, -19, -44, -69];
      for (const z of at.slice(1)) {
        m.box(1.05, tall + 4, 1.25, stone, { x: px, y: tall / 2 - 2, z, dark: 0.5, top: '#a5bbdd' });
        for (const y of [2.2, 4.8, 7.2]) m.box(1.25, 0.26, 1.45, snow, { x: px, y, z, dark: 0.1 });
        m.cone(1.05, 1.5, dark, { x: px, y: tall + 0.72, z, seg: 4, ry: 0.785, top: snow });
        m.box(0.10, 1.0, 0.5, '#ffd27a', { x: px - s * 0.52, y: 3.5, z, glow: 1.6 });
      }
      for (let k = 0; k < at.length - 1; k++) {
        const z0 = at[k], z1 = at[k + 1], n = 9, h = (f) => 1.7 + (tall - 1.9) * (2 * f - 1) ** 2;
        for (let j = 0; j < n; j++) {
          const f0 = j / n, f1 = (j + 1) / n, a = v3(px, h(f0), z0 + (z1 - z0) * f0), b = v3(px, h(f1), z0 + (z1 - z0) * f1), dir = b.clone().sub(a), l = dir.length();
          m.tube(0.10, 0.10, l * 1.04, dark, { base: new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir.normalize()), v3(1, 1, 1)), seg: 5, top: snow });
          if (j) m.box(0.05, h(f0) - 0.6, 0.05, dark, { x: px, y: 0.6 + (h(f0) - 0.6) / 2, z: a.z });
        }
      }
    }
    this.posts(m, walls, snow);
    for (let i = 0; i < 34; i++) {
      const s = i % 2 ? 1 : -1, z = 7 - i * 1.9 - r() * 1.5, k = 0.7 + r() * 1.1, x = s * (7.4 + r() * 2.4 + i * 0.05);
      m.add(new T.DodecahedronGeometry(1, 0), '#2c426b', { x, y: -2.6 - r(), z, s: [k * 1.3, k * (1.1 + r() * 0.7), k * 1.2], rx: r() * 0.6, ry: r() * 6, dark: 0.5, top: '#dcebff' });
      if (i % 3 === 0) m.cone(0.35 * k, 2.6 * k, '#4f94cc', { x: x + s * 0.4, y: -1.4, z: z - 0.8, rz: s * -0.18, seg: 5, dark: 0.4, top: '#e8f8ff' });
    }
    const pine = (x, y, z, k) => {
      m.tube(0.10 * k, 0.16 * k, 0.9 * k, '#3a2b2a', { x, y: y + 0.4 * k, z, seg: 6 });
      for (let i = 0; i < 4; i++) m.cone((1.15 - i * 0.24) * k, (1.35 - i * 0.12) * k, '#16404a', { x, y: y + (1.2 + i * 0.72) * k, z, ry: i, seg: 7, dark: 0.45, top: '#eaf5ff' });
    };
    for (const [x, z, k] of [[-8.6, -4, 1.1], [-9.6, -12, 1.4], [-8.8, -26, 1.5], [-11, -33, 1.9], [-10, -52, 2.2], [-13.5, -20, 1.9], [-15, -42, 2.5], [-7.9, 3.4, 0.9]]) {
      pine(x, -2.4, z, k);
      pine(-x + (r() - 0.5), -2.4, z - 3 - r() * 3, k * (0.85 + r() * 0.3));
    }
  }

  // The way into a fortress: battlements with fire bowls, round towers with banners, obsidian spires in the lava.
  lava(m, walls, r, far) {
    const stone = '#3f333a', dark = '#231a20', top = '#80696f', gold = '#c98a2e', cut = -(ROAD.wall + 1.6);
    const wall = (to, z0, z1) => {
      for (const s of [-1, 1]) {
        const x = s * (ROAD.half + 0.30);
        to.box(0.55, 1.6, z0 - z1, stone, { x, y: 0.0, z: (z0 + z1) / 2, dark: 0.5, top });
        for (let z = z0 - 0.5; z > z1 + 0.3; z -= 1.55) to.box(0.62, 0.52, 0.82, stone, { x, y: 1.05, z, dark: 0.3, top });
      }
    };
    wall(m, 9, cut); wall(far, cut, -78);
    for (const s of [-1, 1]) {
      const x = s * (ROAD.half + 0.34), d = s * ROAD.mid, zs = -ROAD.wall;
      for (let z = 5.4; z > -76; z -= 9.3) {
        const to = z > cut ? m : far;
        to.box(0.80, 1.9, 0.80, dark, { x, y: 0.55, z, dark: 0.35, top: stone });
        to.tube(0.52, 0.28, 0.34, gold, { x, y: 1.68, z, seg: 9 });
        to.ball(0.36, '#ff8a1f', { x, y: 1.92, z, s: [1, 0.6, 1], seg: 8, rows: 5, glow: 1.6 });
        to.cone(0.26, 0.75, '#ffd34a', { x, y: 2.28, z, seg: 6, glow: 1.6 });
      }
      walls.box(0.24, 0.56, 70, stone, { x: d, y: 0.26, z: zs - 35, dark: 0.45, top });
      for (let z = zs - 1.2; z > -78; z -= 1.55) walls.box(0.30, 0.30, 0.72, dark, { x: d, y: 0.62, z, dark: 0.2, top });
      for (const [z, tx, k] of [[-15.5, 7.6, 1.05], [-33, 8.3, 1.25], [-54, 9.2, 1.5]]) {
        const cx = s * tx, h = 8.4 * k;
        m.tube(1.5 * k, 1.85 * k, h + 3, stone, { x: cx, y: h / 2 - 2.6, z, seg: 14, dark: 0.55, top: '#6d565c' });
        m.tube(1.85 * k, 1.60 * k, 0.75 * k, dark, { x: cx, y: h - 0.9, z, seg: 14, top: stone });
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; m.box(0.62 * k, 0.72 * k, 0.40 * k, stone, { x: cx + Math.sin(a) * 1.62 * k, y: h - 0.3, z: z + Math.cos(a) * 1.62 * k, ry: a, top }); }
        for (const y of [0.42, 0.68]) m.box(0.42 * k, 0.95 * k, 0.30, '#ff9a2e', { x: cx - s * 0.35 * k, y: h * y, z: z + 1.66 * k, ry: -s * 0.2, glow: 1.6 });
        const bx = cx - s * 1.15 * k;
        m.sheet([[bx, h * 0.72, z + 1.5 * k], [bx + s * 0.9 * k, h * 0.72, z + 1.78 * k], [bx + s * 0.9 * k, h * 0.30, z + 1.85 * k], [bx + s * 0.45 * k, h * 0.22, z + 1.8 * k], [bx, h * 0.30, z + 1.55 * k]], '#8e121c', { top: '#e33a35' });
      }
    }
    this.posts(m, walls, top);
    for (let i = 0; i < 40; i++) {
      const s = i % 2 ? 1 : -1, z = 7 - i * 1.7 - r() * 1.4, k = 0.5 + r() * 1.0, x = s * (6.9 + r() * 4.5);
      m.add(new T.DodecahedronGeometry(1, 0), '#ff5a14', { x, y: -3.0, z, s: [k * 1.25, k * (0.7 + r() * 0.8), k * 1.1], ry: r() * 6, top: '#20161b' });
      if (i % 3 === 0) m.cone(0.42 * k, 3.4 * k, '#7a2a14', { x: x + s * 0.5, y: -2.0 + 0.9 * k, z: z - 0.6, rz: s * (r() - 0.6) * 0.4, seg: 5, top: '#1a1218' });
    }
  }

  tree(m, r, x, y, z, size, lean) {
    const up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
    const grow = (p, dir, len, rad, depth) => {
      const bends = depth === 0 ? 3 : 2;
      let at = p.clone(), d = dir.clone(), w = rad;
      for (let i = 0; i < bends; i++) {
        d.add(new T.Vector3((r() - 0.5) * 0.75, (r() - 0.35) * 0.45, (r() - 0.5) * 0.75)).normalize();
        const step = len / bends, to = at.clone().addScaledVector(d, step), nw = w * 0.76;
        q.setFromUnitVectors(up, d);
        const base = new T.Matrix4().compose(at.clone().lerp(to, 0.5), q, one);
        m.tube(nw, w, step * 1.12, '#1c1113', { base, seg: depth > 2 ? 4 : 6, smooth: true, top: '#2a181a' });
        at = to; w = nw;
        if (depth < 4 && (i > 0 || depth > 0)) {
          const n = depth === 0 ? 2 : r() < 0.6 ? 1 : 2;
          for (let k = 0; k < n; k++) {
            const side = d.clone().add(new T.Vector3((r() - 0.5) * 2.1, r() * 0.7, (r() - 0.5) * 2.1)).normalize();
            grow(at, side, len * (0.55 + r() * 0.2), w * 0.72, depth + 1);
          }
        }
      }
    };
    grow(new T.Vector3(x, y, z), new T.Vector3(lean, 1, 0).normalize(), 3.4 * size, 0.30 * size, 0);
  }

  // Snow or embers: points that the graphics card moves by itself.
  weather({ n, fall, sway, size, color, glow }) {
    const g = new T.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n), r = rng(9);
    for (let i = 0; i < n; i++) { p[i * 3] = r(); p[i * 3 + 1] = r(); p[i * 3 + 2] = r(); s[i] = r(); }
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('seed', new T.BufferAttribute(s, 1));
    const m = new T.Points(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { uTime: lights.uTime, uFall: { value: fall }, uSway: { value: sway }, uSize: { value: size }, uColor: { value: color }, uGlow: { value: glow }, uScale: this.scale || { value: 800 } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime, uFall, uSway, uSize, uScale; varying float vA;
        void main() {
          float k = .6 + .8 * fract(seed * 7.31), h = fract(position.y + uTime * uFall * k);
          vec3 w = vec3((position.x - .5) * 28. + sin(uTime * (.5 + k) + seed * 40.) * uSway, h * 17. - 2., mix(11., -44., position.z) + cos(uTime * .6 + seed * 30.) * uSway);
          vec4 m = viewMatrix * vec4(w, 1.);
          vA = smoothstep(0., .1, h) * (1. - smoothstep(.85, 1., h)) * (.55 + .45 * fract(seed * 13.7));
          gl_PointSize = max(1.5, uSize * k * uScale / -m.z);
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uGlow; varying float vA;
        void main() { float r = length(gl_PointCoord - .5) * 2., a = (1. - smoothstep(.25, 1., r)) * vA; gl_FragColor = vec4(uColor * a, a * (1. - uGlow)); }`,
    }));
    m.frustumCulled = false;
    m.renderOrder = 10;
    m.userData.n = n;
    return m;
  }

  strike() {
    const left = this.r() < 0.5, x0 = (left ? -1 : 1) * (9 + this.r() * 5), z = -26 - this.r() * 22;
    const seg = [];
    const run = (x, h, w, depth) => {
      while (h > -3) {
        const nx = x + (this.r() - 0.5) * 2.6, nh = h - 0.9 - this.r() * 1.5;
        seg.push([x, h, nx, nh, w]);
        if (depth < 2 && this.r() < 0.22) run(nx, nh, w * 0.5, depth + 1);
        x = nx; h = nh;
        if (depth && this.r() < 0.18) return;
      }
    };
    run(x0, 15, 0.42, 0);
    this.bolt = { seg, z, t: 0 };
    this.sky.material.uniforms.uSide.value = left ? 0.05 : 0.95;
    return left;
  }

  // How far the lane walls have gone down, from 0 to 1.
  open(k) {
    this.uOpen.value = k;
    this.walls.position.y = -1.75 * k;
    this.walls.visible = k < 1;
  }

  // The road past y breaks off and sinks, together with the walls on it.
  tear(y) { this.falling = 0.0001; this.uTear.value = 40; this.tearAt = y - 0.6; }
  mend() {
    this.falling = 0;
    this.uTear.value = 999;
    const f = this.sets[this.look].far;
    if (f) { f.position.y = 0; f.visible = true; }
  }

  // Returns -1 or 1 when lightning strikes on the left or right, so the sound can follow it.
  step(dt, streaks) {
    this.time += dt;
    const set = this.sets[this.look];
    if (set.weather) set.weather.geometry.setDrawRange(0, Math.round(set.weather.userData.n * Math.max(0.4, this.detail)));
    if (this.falling && this.falling < 1) {
      this.falling = Math.min(1, this.falling + dt * 0.75);
      const k = this.falling * this.falling;
      this.uTear.value = 40 + (this.tearAt - 40) * Math.min(1, this.falling * 1.6);
      if (set.far) { set.far.position.y = -16 * k; set.far.visible = k < 1; }
    }
    let heard = 0;
    if (LOOKS[this.look].bolts && this.time > this.boltAt) { this.boltAt = this.time + 5 + this.r() * 7; heard = this.strike() ? -1 : 1; }
    let k = 0;
    const b = this.bolt;
    if (b) {
      b.t += dt;
      k = b.t < 0.07 ? 1 : b.t < 0.13 ? 0.35 : b.t < 0.2 ? 0.85 : Math.max(0, 0.85 - (b.t - 0.2) * 2.4);
      if (b.t > 0.56) this.bolt = null;
      else for (const [x, h, nx, nh, w] of b.seg) streaks.put(x, h, b.z, nx, nh, b.z, w * (0.5 + k), 0.72 * k, 0.70 * k, 1.0 * k, 1);
    }
    lights.uBolt.value = k * (this.calm ? 0.2 : 0.8);
    return heard;
  }
}
