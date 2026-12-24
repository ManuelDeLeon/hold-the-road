// Shared shaders and the instanced drawing helpers. Colours are plain sRGB all the way through.
import * as T from './three.js';

T.ColorManagement.enabled = false;

const c = (hex) => new T.Color(hex);

// One set of lights for everything in the scene. world.js changes the values for each world.
export const lights = {
  uTime: { value: 0 },
  uKeyDir: { value: new T.Vector3(-0.3, 0.86, 0.42).normalize() },
  uKey: { value: c('#ffe2bd').multiplyScalar(0.62) },
  uSky: { value: c('#a79fc4').multiplyScalar(0.72) },
  uGround: { value: c('#4a2f2a') },
  uRimL: { value: c('#ff8a2e').multiplyScalar(0.75) },
  uRimR: { value: c('#8f7bff').multiplyScalar(0.7) },
  uFog: { value: c('#7d4a4c') },
  uFogAt: { value: new T.Vector2(24, 64) },
  uBolt: { value: 0 },                     // brightness of a lightning flash
};

const LIGHT = /* glsl */ `
  uniform vec3 uKeyDir, uKey, uSky, uGround, uRimL, uRimR, uFog;
  uniform vec2 uFogAt;
  uniform float uBolt;
  vec3 shade(vec3 n) {
    float up = n.y * .5 + .5;
    vec3 l = mix(uGround, uSky, up * up * .7 + up * .3);
    l += uKey * max(dot(n, uKeyDir), 0.);
    l += uRimL * pow(max(dot(n, vec3(-.9, .18, -.38)), 0.), 1.4);
    l += uRimR * pow(max(dot(n, vec3(.9, .18, -.38)), 0.), 1.4);
    return l + uBolt * vec3(.30, .28, .42) * up;
  }
  vec3 haze(vec3 col, float z) {
    float f = clamp((-z - uFogAt.x) / (uFogAt.y - uFogAt.x), 0., 1.);
    return mix(col, uFog, f * f * .82);
  }
`;

// The material for every solid thing. Options become shader defines:
//   inst   drawn many times at once    walk   legs and arms swing    four   four legs that gallop (limbs 5 to 8)
//   fine   lit per pixel, with a metal glint    glow   vertex colours above 1 stay bright
export function litMaterial({ inst = false, walk = false, four = false, fine = false, uniforms = {}, side = T.FrontSide } = {}) {
  const defines = {};
  if (inst) defines.INST = 1;
  if (walk) defines.WALK = 1;
  if (four) defines.FOUR = 1;
  if (fine) defines.FINE = 1;
  return new T.ShaderMaterial({
    defines, side,
    uniforms: {
      ...lights,
      uSwing: { value: 0.75 }, uPace: { value: 9 }, uPivot: { value: new T.Vector2(0.34, 0.62) },
      uFlash: { value: 0 }, uTint: { value: new T.Color(1, 1, 1) }, uFrost: { value: 0 }, uGloss: { value: 0.5 },
      ...uniforms,
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float limb;
      #ifdef INST
      attribute vec4 iA;   // x, height, z, size
      attribute vec4 iB;   // turn, step phase, flash (-1: on fire, -2: frozen), tumble (below 0: cheering)
      #endif
      uniform float uTime, uSwing, uPace, uFlash, uFrost;
      uniform vec2 uPivot;
      varying vec3 vC;
      #ifdef FINE
      varying vec3 vN, vP;
      #endif
      ${LIGHT}
      void main() {
        vec3 p = position, n = normal;
        float flash = uFlash;
        #ifdef WALK
          #ifdef INST
          float ph = uTime * uPace * step(-1.5, iB.z) + iB.y;
          #else
          float ph = uTime * uPace;
          #endif
          #ifdef FOUR
          float hop = sin(ph) * uSwing;
          if (limb > .5) {
            float pz = limb < 6.5 ? .38 : -.38, a = sin(ph + (limb < 5.5 ? 0. : limb < 6.5 ? .6 : limb < 7.5 ? 2.7 : 3.3)) * uSwing * 1.15, ca = cos(a), sa = sin(a);
            p.yz -= vec2(uPivot.x, pz);
            p.yz = vec2(ca * p.y - sa * p.z, sa * p.y + ca * p.z);
            p.yz += vec2(uPivot.x, pz);
          }
          if (p.y > .05) { p.y += p.z * hop * .16 + abs(hop) * .12; }      // not its shadow
          #else
          if (limb > .5) {
            float s = (limb < 1.5 || limb > 3.5) ? 1. : -1.;
            float piv = limb < 2.5 ? uPivot.x : uPivot.y;
            float a = sin(ph) * uSwing * s * (limb < 2.5 ? 1. : .55);
            float ca = cos(a), sa = sin(a);
            p.y -= piv;
            p.yz = vec2(ca * p.y - sa * p.z, sa * p.y + ca * p.z);
            p.y += piv;
            n.yz = vec2(ca * n.y - sa * n.z, sa * n.y + ca * n.z);
          }
          p.y += abs(cos(ph)) * .05 * step(.01, uSwing);
          #endif
        #endif
        #ifdef INST
          flash = max(iB.z, 0.);
          if (iB.w > .001) {
            float a = iB.w, ca = cos(a), sa = sin(a);
            p.y -= .45;
            p.yz = vec2(ca * p.y - sa * p.z, sa * p.y + ca * p.z);
            p.y += .45;
            n.yz = vec2(ca * n.y - sa * n.z, sa * n.y + ca * n.z);
          } else if (iB.w < -.5) {
            p.y += max(sin(uTime * 8. + iB.y * 3.), 0.) * .28;
          }
          float cy = cos(iB.x), sy = sin(iB.x);
          p.xz = vec2(cy * p.x + sy * p.z, -sy * p.x + cy * p.z);
          n.xz = vec2(cy * n.x + sy * n.z, -sy * n.x + cy * n.z);
          vec3 w = p * iA.w + iA.xyz;
        #else
          vec3 w = (modelMatrix * vec4(p, 1.)).xyz;
          n = normalize(mat3(modelMatrix) * n);
        #endif
        vC = color;
        #ifdef FINE
          vN = n; vP = w;
        #else
          vC = color * shade(n) + max(color - 1., 0.);
          vC = mix(vC, vC * vec3(.55, .8, 1.25) + vec3(.10, .22, .34), uFrost);
          vC = haze(vC, w.z);
        #endif
        #if !defined(FINE) || defined(INST)
        vC = mix(vC, vec3(1., .96, .9), clamp(flash, 0., 1.) * .8);
        #endif
        #ifdef INST
        if (iB.z < -1.5) vC = mix(vC, vec3(.60, .90, 1.2), .66);
        else if (iB.z < -.5) vC = mix(vC, vec3(1.3, .50 + .18 * sin(uTime * 21. + iB.y * 9.), .08), .6);
        #endif
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      uniform vec3 uTint;
      #ifdef FINE
      varying vec3 vN, vP;
      uniform float uGloss, uFlash;
      ${LIGHT}
      #endif
      void main() {
        vec3 col = vC;
        #ifdef FINE
          vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
          float glint = pow(max(dot(normalize(uKeyDir + v), n), 0.), 26.);
          float edge = pow(1. - max(dot(n, v), 0.), 3.);
          col = vC * shade(n) + max(vC - 1., 0.);
          col += glint * uGloss * vec3(1., .93, .8) + edge * (n.x < 0. ? uRimL : uRimR) * .55;
          col = haze(col, vP.z);
          col += col * uFlash * .55 + uFlash * vec3(.10, .06, .02);
        #endif
        gl_FragColor = vec4(col * uTint, 1.);
      }`,
  });
}

// ------------------------------------------------------------ building models
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();

// Collects simple shapes into one coloured mesh.
export class Mesher {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.limb = []; }

  // o: x y z, rx ry rz, s (number or [x, y, z]), limb, smooth, dark (shade towards the bottom, 0..1), top (hex at the top)
  add(geo, hex, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const s = Array.isArray(o.s) ? o.s : [o.s ?? 1, o.s ?? 1, o.s ?? 1];
    M.compose(P.set(o.x || 0, o.y || 0, o.z || 0), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(...s));
    if (o.base) M.premultiply(o.base);
    g.applyMatrix4(M);
    if (!o.smooth) g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    let lo = 1e9, hi = -1e9;
    for (let i = 1; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); }
    const a = c(hex).multiplyScalar(o.glow || 1), b = o.top ? c(o.top) : a, d = o.dark || 0;
    for (let i = 0; i < p.length; i += 3) {
      const f = hi > lo ? (p[i + 1] - lo) / (hi - lo) : 1, k = 1 - d * (1 - f);
      this.pos.push(p[i], p[i + 1], p[i + 2]);
      this.nor.push(n[i], n[i + 1], n[i + 2]);
      this.col.push((a.r + (b.r - a.r) * f) * k, (a.g + (b.g - a.g) * f) * k, (a.b + (b.b - a.b) * f) * k);
      this.limb.push(o.limb || 0);
    }
    return this;
  }
  box(w, h, d, hex, o) { return this.add(new T.BoxGeometry(w, h, d), hex, o); }
  ball(r, hex, o = {}) { return this.add(new T.SphereGeometry(r, o.seg || 10, o.rows || 7), hex, { smooth: true, ...o }); }
  tube(top, bottom, h, hex, o = {}) { return this.add(new T.CylinderGeometry(top, bottom, h, o.seg || 8, 1, !!o.open), hex, o); }
  cone(r, h, hex, o = {}) { return this.add(new T.ConeGeometry(r, h, o.seg || 6), hex, o); }
  ring(r, t, hex, o = {}) { return this.add(new T.TorusGeometry(r, t, o.rows || 5, o.seg || 18), hex, { smooth: true, ...o }); }
  rock(r, hex, o = {}) { return this.add(new T.DodecahedronGeometry(r, 0), hex, o); }
  gem(r, hex, o = {}) { return this.add(new T.OctahedronGeometry(r), hex, o); }
  // A thin sheet through a list of points, seen from both sides: a fan of triangles around the first one.
  sheet(pts, hex, o = {}) {
    const g = new T.BufferGeometry(), v = [];
    for (let i = 1; i < pts.length - 1; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1], ...pts[0], ...pts[i + 1], ...pts[i]);
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return this.add(g, hex, o);
  }
  // A horn or claw that bends: `n` pieces from r down to nothing, turning by `bend` at each.
  horn(x, y, z, r, len, n, from, bend, hex, o = {}) {
    let a = from;
    const s = Math.sign(x) || 1, up = o.lean || 0;
    for (let i = 0; i < n; i++) {
      const w = r * (1 - i / n), nw = r * (1 - (i + 1) / n), l = len / n;
      this.tube(Math.max(0.012, nw), w, l * 1.12, i > n * 0.6 && o.tip ? o.tip : hex, { x, y, z, rz: -s * a, rx: up * i, seg: 7, smooth: true });
      x += s * Math.sin(a) * l; y += Math.cos(a) * l * Math.cos(up * i); z += Math.sin(up * i) * l; a += bend;
    }
    return this;
  }

  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute('limb', new T.Float32BufferAttribute(this.limb, 1));
    return g;
  }
}

// One moving part of a boss. The material is the one its parent carries.
export function part(parent, build, x = 0, y = 0, z = 0) {
  const m = new Mesher();
  build(m);
  const mesh = new T.Mesh(m.build(), parent.userData.mat);
  mesh.userData.mat = parent.userData.mat;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.userData.mat = parent.userData.mat;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// ------------------------------------------------------------ drawing many at once
class Pool {
  constructor(max, layout) {
    this.max = max;
    this.n = 0;
    this.geo = new T.InstancedBufferGeometry();
    this.data = {};
    for (const [name, size] of Object.entries(layout)) {
      const a = new T.InstancedBufferAttribute(new Float32Array(max * size), size);
      a.setUsage(T.DynamicDrawUsage);
      this.geo.setAttribute(name, a);
      this.data[name] = a;
    }
  }
  attach(mat, order) {
    this.mesh = new T.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    return this;
  }
  begin() { this.n = 0; }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of Object.values(this.data)) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

// Solid models: soldiers, bombs, boomerangs.
export class Units extends Pool {
  constructor(geometry, max, options = {}) {
    super(max, { iA: 4, iB: 4 });
    for (const k of ['position', 'normal', 'color', 'limb']) this.geo.setAttribute(k, geometry.attributes[k]);
    this.attach(litMaterial({ inst: true, ...options }), 2);
    this.a = this.data.iA.array;
    this.b = this.data.iB.array;
  }
  put(x, h, z, size, turn = 0, phase = 0, flash = 0, tumble = 0) {
    if (this.n >= this.max) return;
    const i = this.n++ * 4, a = this.a, b = this.b;
    a[i] = x; a[i + 1] = h; a[i + 2] = z; a[i + 3] = size;
    b[i] = turn; b[i + 1] = phase; b[i + 2] = flash; b[i + 3] = tumble;
  }
}

const QUAD = new T.PlaneGeometry(1, 1);
const asQuads = (pool) => {
  pool.geo.setAttribute('position', QUAD.attributes.position);
  pool.geo.setAttribute('uv', QUAD.attributes.uv);
  pool.geo.setIndex(QUAD.index);
};
// Colour is multiplied by alpha before blending. `add` near 1 makes a quad glow instead of cover.
const BLEND = { transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };

// Soft flat shapes: shadows, glows, smoke, shockwaves and lane warnings.
// `cone` and `coneWarn` are wide at the near end. Add 0 to 0.99 to them: the share of that width at the far end.
export const SHAPE = { soft: 0, ring: 1, smoke: 2, warn: 3, star: 4, hard: 5, box: 6, band: 7, tile: 8, cone: 9, coneWarn: 10 };
export class Quads extends Pool {
  constructor(max, order, flat) {
    super(max, { qP: 4, qS: 4, qC: 4 });   // position + rotation, size + shape + add, colour
    asQuads(this);
    this.attach(new T.ShaderMaterial({
      ...BLEND, defines: flat ? { FLAT: 1 } : {}, uniforms: { ...lights },
      vertexShader: /* glsl */ `
        attribute vec4 qP, qS, qC;
        varying vec2 vU; varying vec4 vC; varying vec2 vK; varying vec2 vSize;
        void main() {
          float c = cos(qP.w), s = sin(qP.w);
          vec2 o = position.xy * qS.xy;
          o = vec2(c * o.x - s * o.y, s * o.x + c * o.y);
          vU = uv * 2. - 1.; vC = qC; vK = qS.zw; vSize = qS.xy;
          #ifdef FLAT
          gl_Position = projectionMatrix * viewMatrix * vec4(qP.x + o.x, qP.y, qP.z - o.y, 1.);
          #else
          vec4 m = viewMatrix * vec4(qP.xyz, 1.);
          m.xy += o;
          m.z += .4;
          gl_Position = projectionMatrix * m;
          #endif
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vU; varying vec4 vC; varying vec2 vK; varying vec2 vSize;
        uniform float uTime;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
        void main() {
          float r = length(vU), a = 0.;
          if (vK.x < .5) { a = 1. - smoothstep(0., 1., r); a *= a; }
          else if (vK.x < 1.5) a = smoothstep(.62, .86, r) * (1. - smoothstep(.88, 1., r));
          else if (vK.x < 2.5) { float n = noise(vU * 2.2 + vC.xy * 9.) * .6 + noise(vU * 5.) * .4; a = smoothstep(1., .25, r + (n - .5) * .9); }
          else if (vK.x < 3.5) {
            // Hazard chevrons that run towards the squad.
            vec2 p = vU * vSize * .5;
            float ch = step(.5, fract((p.y + abs(p.x) * .9) * .55 + uTime * 1.6));
            float edge = smoothstep(.80, .84, abs(vU.x));
            a = mix(.30 + .30 * ch, .95, edge) * (1. - smoothstep(.97, 1., abs(vU.y)));
          }
          else if (vK.x < 4.5) { float an = atan(vU.y, vU.x); a = 1. - smoothstep(.25 + .75 * pow(abs(cos(an * 2.)), 6.), .3 + .8 * pow(abs(cos(an * 2.)), 6.), r); }
          else if (vK.x < 5.5) a = 1. - smoothstep(.9, 1., r);
          else if (vK.x < 6.5) a = (1. - smoothstep(.94, 1., abs(vU.x))) * (1. - smoothstep(.98, 1., abs(vU.y)));
          else if (vK.x > 8.9) {
            float w = mix(1., fract(vK.x), vU.y * .5 + .5), u = abs(vU.x) / w;
            a = (1. - smoothstep(.96, 1., u)) * (1. - smoothstep(.985, 1., abs(vU.y)));
            if (vK.x > 9.99) {
              vec2 p = vU * vSize * .5;
              float ch = step(.5, fract((p.y + abs(p.x) * .9) * .55 + uTime * 1.6));
              a *= mix(.30 + .30 * ch, .95, smoothstep(vSize.x * .5 * w - .30, vSize.x * .5 * w - .22, abs(p.x)));
            }
          }
          else if (vK.x > 7.5) {
            // A frame with slanted stripes, for a place that is struck all at once.
            vec2 p = vU * vSize * .5, e = vSize * .5 - abs(p);
            a = mix(.24 + .26 * step(.5, fract((p.x + p.y) * .42 + uTime * .6)), .95, 1. - smoothstep(.13, .19, min(e.x, e.y)));
          }
          else {
            // Rows of arrowheads across the whole road. They point and run the way you should go.
            vec2 p = vU * vSize * .5;
            float ch = step(.5, fract((p.y - abs(fract(p.x / 2.6) - .5) * 2.2) * .5 + uTime * 1.4));
            a = mix(.22 + .36 * ch, .95, smoothstep(vSize.y * .5 - .24, vSize.y * .5 - .16, abs(p.y))) * (1. - smoothstep(.985, 1., abs(vU.x)));
          }
          a *= vC.a;
          if (a < .004) discard;
          gl_FragColor = vec4(vC.rgb * a, a * (1. - vK.y));
        }`,
    }), order);
  }
  put(x, h, z, w, l, shape, r, g, b, alpha, add = 0, turn = 0) {
    if (this.n >= this.max) return;
    const i = this.n++ * 4, p = this.data.qP.array, s = this.data.qS.array, k = this.data.qC.array;
    p[i] = x; p[i + 1] = h; p[i + 2] = z; p[i + 3] = turn;
    s[i] = w; s[i + 1] = l; s[i + 2] = shape; s[i + 3] = add;
    k[i] = r; k[i + 1] = g; k[i + 2] = b; k[i + 3] = alpha;
  }
}

// Glowing streaks: tracers and lightning.
export class Streaks extends Pool {
  constructor(max, order) {
    super(max, { sA: 4, sB: 3, sC: 4 });   // head + width, tail, colour + add
    asQuads(this);
    this.attach(new T.ShaderMaterial({
      ...BLEND, uniforms: {},
      vertexShader: /* glsl */ `
        attribute vec4 sA; attribute vec3 sB; attribute vec4 sC;
        varying vec2 vU; varying vec4 vC;
        void main() {
          vec3 a = (viewMatrix * vec4(sA.xyz, 1.)).xyz, b = (viewMatrix * vec4(sB, 1.)).xyz;
          vec2 d = b.xy - a.xy; d = length(d) > .0001 ? normalize(d) : vec2(0., 1.);
          vec3 m = mix(a, b, uv.y);
          m.xy += vec2(-d.y, d.x) * (uv.x - .5) * sA.w + d * (uv.y - .5) * sA.w * .5;
          vU = uv; vC = sC;
          gl_Position = projectionMatrix * vec4(m, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vU; varying vec4 vC;
        void main() {
          float x = abs(vU.x - .5) * 2.;
          float body = 1. - smoothstep(.35, 1., x), core = 1. - smoothstep(0., .5, x);
          float a = body * (1. - vU.y * vU.y);
          vec3 col = mix(vC.rgb, vec3(1.), core * .55);
          gl_FragColor = vec4(col * a, a * (1. - vC.a));
        }`,
    }), order);
  }
  put(x, h, z, tx, th, tz, width, r, g, b, add = 0.5) {
    if (this.n >= this.max) return;
    const i = this.n++, A = this.data.sA.array, B = this.data.sB.array, C = this.data.sC.array;
    A[i * 4] = x; A[i * 4 + 1] = h; A[i * 4 + 2] = z; A[i * 4 + 3] = width;
    B[i * 3] = tx; B[i * 3 + 1] = th; B[i * 3 + 2] = tz;
    C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b; C[i * 4 + 3] = add;
  }
}

// Gate panels, always square to the camera.
export class Panels extends Pool {
  constructor(max, order) {
    super(max, { gP: 4, gS: 2, gC: 4 });   // position + pop, size, colour + alpha
    asQuads(this);
    this.attach(new T.ShaderMaterial({
      transparent: true, uniforms: { ...lights },
      vertexShader: /* glsl */ `
        attribute vec4 gP; attribute vec2 gS; attribute vec4 gC;
        varying vec2 vU; varying vec4 vC; varying vec2 vS; varying float vZ;
        void main() {
          vec4 m = viewMatrix * vec4(gP.xyz, 1.);
          m.xy += position.xy * gS * gP.w;
          vU = uv; vC = gC; vS = gS; vZ = gP.z;
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vU; varying vec4 vC; varying vec2 vS; varying float vZ;
        uniform float uTime; uniform vec3 uFog; uniform vec2 uFogAt;
        void main() {
          vec2 p = (vU - .5) * vS, h = vS * .5;
          vec2 q = abs(p) - h + .13;
          float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .13;     // rounded box
          if (d > 0.) discard;
          float edge = smoothstep(-.10, -.05, d);
          float shine = smoothstep(.35, 1., vU.y) * .30;
          float sweep = smoothstep(.10, 0., abs(fract(vU.x * .5 + vU.y * .25 - uTime * .35) - .5)) * .22;
          vec3 col = vC.rgb * (.70 + .42 * vU.y) + shine * vec3(1.) * .55 + sweep;
          vec3 rim = mix(vC.rgb, vec3(1.), .55);
          col = mix(col, rim, edge);
          float f = clamp((-vZ - uFogAt.x) / (uFogAt.y - uFogAt.x), 0., 1.);
          col = mix(col, uFog, f * f * .6);
          gl_FragColor = vec4(col, mix(vC.a, 1., edge));
        }`,
    }), order);
  }
  put(x, h, z, w, l, color, alpha = 0.86, pop = 1) {
    if (this.n >= this.max) return;
    const i = this.n++, A = this.data.gP.array, S2 = this.data.gS.array, C = this.data.gC.array;
    A[i * 4] = x; A[i * 4 + 1] = h; A[i * 4 + 2] = z; A[i * 4 + 3] = pop;
    S2[i * 2] = w; S2[i * 2 + 1] = l;
    C[i * 4] = color.r; C[i * 4 + 1] = color.g; C[i * 4 + 2] = color.b; C[i * 4 + 3] = alpha;
  }
}

// Outlined numbers and words inside the 3D scene, all in one draw call.
const FIRST = 32, COLS = 12, CW = 84, CH = 100;
const CHARS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(FIRST + i)).join('') + '\u00d7\u00f7\u2212\u2191';      // times, divided by, a real minus sign and an arrow up
const cell = (ch) => { const i = ch.charCodeAt(0) - FIRST; return i < 95 ? i : CHARS.indexOf(ch); };
export class Glyphs extends Pool {
  constructor(max, order, font) {
    super(max, { tP: 4, tO: 4, tU: 4, tC: 4 });   // anchor + lift, offset + size, atlas cell, colour
    asQuads(this);
    const rows = Math.ceil(CHARS.length / COLS), cv = document.createElement('canvas');
    cv.width = COLS * CW; cv.height = rows * CH;
    const g = cv.getContext('2d');
    g.font = `64px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    this.adv = [];
    for (let i = 0; i < CHARS.length; i++) {
      const ch = CHARS[i], x = (i % COLS + 0.5) * CW, y = Math.floor(i / COLS) * CH + 72;
      g.strokeStyle = '#0f0'; g.fillStyle = '#f00'; g.lineWidth = 15;
      if (ch === '\u2191') {                 // drawn by hand, because the font has no arrows
        g.beginPath();
        for (const [px, py] of [[0, -50], [24, -22], [10, -22], [10, 0], [-10, 0], [-10, -22], [-24, -22]]) g.lineTo(x + px, y + py);
        g.closePath(); g.stroke(); g.fill();
        this.adv.push(0.52);
        continue;
      }
      g.strokeText(ch, x, y);
      g.fillText(ch, x, y);
      this.adv.push(g.measureText(ch).width / CH);
    }
    const tex = new T.CanvasTexture(cv);
    tex.anisotropy = 4;
    this.uv = [CW / cv.width, CH / cv.height];
    this.attach(new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uMap: { value: tex }, uInk: { value: c('#20151c') } },
      vertexShader: /* glsl */ `
        attribute vec4 tP, tO, tU, tC;
        varying vec2 vU; varying vec4 vC;
        void main() {
          vec4 m = viewMatrix * vec4(tP.xyz, 1.);
          m.xy += tO.xy + position.xy * tO.zw;
          m.z += tP.w;
          vU = tU.xy + vec2(uv.x, uv.y) * tU.zw; vC = tC;
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec3 uInk;
        varying vec2 vU; varying vec4 vC;
        void main() {
          vec4 t = texture2D(uMap, vU);
          float a = smoothstep(.25, .75, t.a);
          if (a * vC.a < .02) discard;
          gl_FragColor = vec4(mix(uInk, vC.rgb, smoothstep(.3, .7, t.r)), a * vC.a);
        }`,
    }), order);
  }
  // How wide a text of size 1 is.
  measure(str) { let w = 0; for (const ch of str) w += this.adv[cell(ch)] || 0.3; return w; }
  // `lift` moves the text towards the camera so it is not hidden by what it labels. `wide` squeezes it sideways.
  text(str, x, h, z, size, color, alpha = 1, lift = 0.3, up = 0, wide = 1) {
    str = String(str);
    let at = (-this.measure(str) / 2) * size;
    const { tP, tO, tU, tC } = this.data;
    for (let i = 0; i < str.length && this.n < this.max; i++) {
      const g = cell(str[i]), adv = (this.adv[g] || 0.3) * size, k = this.n++ * 4;
      tP.array[k] = x; tP.array[k + 1] = h; tP.array[k + 2] = z; tP.array[k + 3] = lift;
      tO.array[k] = (at + adv / 2) * wide; tO.array[k + 1] = up; tO.array[k + 2] = size * (CW / CH) * wide; tO.array[k + 3] = size;
      tU.array[k] = (g % COLS) * this.uv[0]; tU.array[k + 1] = 1 - (Math.floor(g / COLS) + 1) * this.uv[1];
      tU.array[k + 2] = this.uv[0]; tU.array[k + 3] = this.uv[1];
      tC.array[k] = color.r; tC.array[k + 1] = color.g; tC.array[k + 2] = color.b; tC.array[k + 3] = alpha;
      at += adv;
    }
  }
}

// Sparks, splinters and coins. Moved on the CPU and drawn as points.
export class Sparks {
  constructor(max, order) {
    this.max = max; this.n = 0;
    this.s = new Float32Array(max * 12);     // x h z, vx vh vz, life, full life, size, r g b (r above 1 means it glows)
    this.geo = new T.BufferGeometry();
    this.pos = new T.BufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage);
    this.col = new T.BufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage);
    this.geo.setAttribute('position', new T.BufferAttribute(new Float32Array(max * 3), 3));
    this.geo.setAttribute('aP', this.pos);
    this.geo.setAttribute('aC', this.col);
    this.uScale = { value: 800 };
    this.mesh = new T.Points(this.geo, new T.ShaderMaterial({
      ...BLEND, uniforms: { uScale: this.uScale },
      vertexShader: /* glsl */ `
        attribute vec4 aP, aC; varying vec4 vC; uniform float uScale;
        void main() {
          vec4 m = viewMatrix * vec4(aP.xyz, 1.);
          vC = aC;
          gl_PointSize = max(1.5, aP.w * uScale / -m.z);
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vC;
        void main() {
          vec2 p = abs(gl_PointCoord - .5) * 2.;
          float a = vC.a > .5 ? 1. - smoothstep(.2, 1., length(p)) : 1. - step(.86, max(p.x, p.y));
          gl_FragColor = vec4(vC.rgb * a, vC.a > .5 ? 0. : a);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }
  // glow: 1 for light, 0 for solid bits
  put(x, h, z, vx, vh, vz, life, size, r, g, b, glow = 0) {
    if (this.n >= this.max) return;
    const s = this.s, i = this.n++ * 12;
    s[i] = x; s[i + 1] = h; s[i + 2] = z; s[i + 3] = vx; s[i + 4] = vh; s[i + 5] = vz;
    s[i + 6] = life; s[i + 7] = glow ? -life : life; s[i + 8] = size; s[i + 9] = r; s[i + 10] = g; s[i + 11] = b;
  }
  step(dt) {
    const s = this.s, p = this.pos.array, q = this.col.array;
    for (let k = this.n - 1; k >= 0; k--) {
      const i = k * 12;
      if ((s[i + 6] -= dt) <= 0) {
        const j = --this.n * 12;
        if (i !== j) for (let m = 0; m < 12; m++) s[i + m] = s[j + m];
        continue;
      }
      s[i + 4] -= 15 * dt;
      s[i] += s[i + 3] * dt; s[i + 1] += s[i + 4] * dt; s[i + 2] += s[i + 5] * dt;
      if (s[i + 1] < 0.05) { s[i + 1] = 0.05; s[i + 4] *= -0.35; s[i + 3] *= 0.6; s[i + 5] *= 0.6; }
    }
    for (let k = 0; k < this.n; k++) {
      const i = k * 12, o = k * 4, glow = s[i + 7] < 0, f = s[i + 6] / Math.abs(s[i + 7]);
      p[o] = s[i]; p[o + 1] = s[i + 1]; p[o + 2] = s[i + 2]; p[o + 3] = s[i + 8] * Math.min(1, f * 2);
      q[o] = s[i + 9]; q[o + 1] = s[i + 10]; q[o + 2] = s[i + 11]; q[o + 3] = glow ? 1 : 0;
    }
    this.geo.setDrawRange(0, this.n);
    this.mesh.visible = this.n > 0;
    for (const a of [this.pos, this.col]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}
