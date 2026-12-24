// How the bosses of Worlds 2 and 3 move, and what their attacks look like. viewboss.js calls these.
import { SHAPE } from './gl.js';
import { sizeAt } from './hazards.js';
import { clamp, lerp, smooth, rand, C, WHITE, RED, GOLD, ICE, INK, ORANGE } from './viewkit.js';

const PI = Math.PI;
const chance = (k) => Math.random() < k;
const ICY = [0.72, 0.92, 1], HOT = [1, 0.55, 0.14], SNOW = [0.86, 0.92, 1];

// ------------------------------------------------------------ poses
// For bosses with two arms, two legs and a head. Angles are how far each part leans forward.
const REST = { lean: 0, twist: 0, headX: 0, headY: null, armL: -0.15, armR: -0.35, wide: 0.12, sink: 0, walk: 0, turn: null, rate: 9 };
function stand(b, B, pose, x, t, go) {
  const p = { ...REST, ...pose }, ph = Math.sin(t * (p.pace || 8)), low = B.low;
  B.legs.forEach((l, i) => { l.rotation.x = (i ? -ph : ph) * p.walk; });
  go(B, 'sink', p.sink, 12);
  B.body.position.y = low + Math.abs(ph) * p.walk * 0.16 + Math.sin(t * 2.2) * 0.04 - B.sink;
  go(B.root.rotation, 'y', p.turn ?? (b.dir || 0) * 0.75, 14);
  go(B.body.rotation, 'x', p.lean, 12); go(B.body.rotation, 'y', p.twist, 14);
  go(B.head.rotation, 'x', p.headX); go(B.head.rotation, 'y', p.headY ?? clamp((x - b.x) * 0.12, -0.5, 0.5));
  go(B.armL.rotation, 'x', p.armL - ph * p.walk * 0.5, p.rate); go(B.armR.rotation, 'x', p.armR + ph * p.walk * 0.5, p.rate);
  go(B.armL.rotation, 'z', -p.wide, p.rate); go(B.armR.rotation, 'z', p.wide, p.rate);
}
const DAZED = (t) => ({ lean: 0.18 + Math.sin(t * 3) * 0.1, twist: Math.sin(t * 2.3) * 0.3, headX: 0.4, headY: Math.sin(t * 4) * 0.5, armL: 0, armR: 0, sink: 0.25 });
const beat = (t, k) => Math.max(0, Math.sin(t * k));

export const POSES = {
  yeti(v, b, B, s, f, t, dt, go) {
    let p = {};
    if (s === 'fall' || s === 'drop') p = { armL: -2.5, armR: -2.5, wide: 0.6, lean: -0.2, rate: 16 };
    else if (s === 'roar' || s === 'change') p = { lean: -0.25, headX: -0.4, armL: -1.0 - beat(t, 15) * 0.5, armR: -1.0 - beat(t + 0.21, 15) * 0.5, wide: -0.35, rate: 20 };      // beats his chest
    else if (s === 'call') p = { lean: -0.3, headX: -0.75, armL: 0.35, armR: 0.35, wide: 0.7 };
    else if (s === 'scoop' || s === 'heave') p = f < 0.6 ? { lean: 0.75, armL: -0.3, armR: -0.3, headX: -0.4, rate: 12 } : { lean: -0.15, armL: -2.2, armR: -2.2, rate: 14 };
    else if (s === 'push') p = { lean: 0.55, armL: -1.35, armR: -1.35, rate: 26 };
    else if (s === 'dig') {
      p = { turn: 2.7, lean: 0.62, armL: -0.8 + Math.sin(t * 17) * 0.8, armR: -0.8 - Math.sin(t * 17) * 0.8, headX: 0.3, headY: 0, rate: 30 };
      if (chance(dt * 40)) v.puff({ x: b.x + rand(-0.8, 0.8), h: 0.8, z: -b.y - 0.8, vz: rand(2, 5), vh: rand(3, 6), vx: rand(-2, 2), a: 0.5, b: 1.5, life: 0.6, r: 0.9, g: 0.95, bl: 1, alpha: 0.7, shape: SHAPE.smoke });
    } else if (s === 'pound') { const up = Math.sin(t * 15) > 0; p = { lean: up ? -0.2 : 0.45, armL: up ? -2.5 : -0.5, armR: up ? -2.5 : -0.5, headX: -0.2, rate: 22 }; if (!up && chance(dt * 12)) v.dust(b.x, b.y - 1.2, 1); }
    else if (s === 'hide' || s === 'lurk') p = { sink: 0.8 * f, lean: 0.4, armL: -0.6, armR: -0.6 };
    else if (s === 'claw') p = { lean: 0.35, armL: b.dir > 0 ? -1.7 : 0.4, armR: b.dir < 0 ? -1.7 : 0.4, turn: b.dir * 0.9, twist: b.dir * lerp(-0.7, 0.8, f), rate: 24, walk: 0.8, pace: 24 };
    else if (s === 'stun') p = DAZED(t);
    else if (s === 'back') p = { lean: -0.2, armL: -0.9, armR: -0.9 };
    else p = { lean: 0.22, walk: 0.32, headX: -0.2 };
    stand(b, B, p, v.sim.x, t, go);
  },

  witch(v, b, B, s, f, t, dt, go) {
    let p = { armL: -0.55 + Math.sin(t * 1.9) * 0.12, armR: -1.05, wide: 0.3 };
    if (s === 'fall') p = { armL: -2.2, armR: -2.2, wide: 0.7 };
    else if (s === 'roar' || s === 'change' || s === 'call') p = { lean: -0.2, headX: -0.3, armL: -2.5, armR: -2.6, wide: 0.5 };
    else if (s === 'split' || s === 'shuffle') p = { lean: 0.12, armL: -0.7, armR: -1.4, wide: 0.75, headY: 0, twist: Math.sin(t * 5) * 0.12 };
    else if (s === 'cast' || s === 'freeze') p = { lean: -0.12, armL: -2.4, armR: -2.55 + Math.sin(t * 26) * 0.05, wide: 0.4, headX: -0.1 };
    else if (s === 'ward') p = { lean: 0.08, headX: 0.12, armL: -1.75 + Math.sin(t * 5) * 0.08, armR: -1.85 - Math.sin(t * 5) * 0.08, wide: -0.35 };
    else if (s === 'lance') p = { lean: 0.12, armL: 0.1, armR: -1.55 + Math.sin(t * 13) * 0.45, wide: 0.15, rate: 20 };
    else if (s === 'waveAim') p = { lean: -0.2, armL: -0.4, armR: -2.8, twist: -0.4 * f };
    else if (s === 'waved') p = { lean: 0.35, armL: 0.2, armR: -0.4, twist: 0.4, rate: 24 };
    else if (s === 'flap') p = { armL: -1.6, armR: -1.6, wide: 1.1, lean: 0.1, twist: (b.dir || 0) * 0.5 };
    else if (s === 'spent' || s === 'cough') p = { lean: 0.5, headX: 0.45, armL: -0.15, armR: -0.75, wide: 0.1, sink: 0.42 };
    else if (s === 'stun') p = { ...DAZED(t), sink: 0.5 };
    stand(b, B, p, v.sim.x, t, go);
    B.body.position.y += Math.sin(t * 2.6) * 0.13;
    if (chance(dt * 9)) v.sparks.put(b.x + rand(-1, 1), rand(0.4, 3), -b.y + rand(-0.6, 0.8), rand(-0.6, 0.6), rand(1, 3), rand(-0.5, 0.5), 0.6, 0.12, 0.75, 0.95, 1, 1);
  },

  dragon(v, b, B, s, f, t, dt, go) {
    const air = b.z > 0.6, flap = Math.sin(t * (s === 'dive' ? 5 : 9));
    let neck = -0.05, head = 0.1, jaw = 0.08, wing = 0.55 + Math.sin(t * 1.8) * 0.06, fold = 1.15, lean = 0, turn = 0, side = clamp((v.sim.x - b.x) * 0.07, -0.35, 0.35), maw = 0, rate = 7;
    if (air) { wing = 0.12 + flap * 0.55; fold = -flap * 0.35 - 0.1; rate = 30; neck = 0.35; lean = s === 'dive' ? 0.18 : -0.12; turn = s === 'flyby' || s === 'takeoff' ? PI : s === 'dive' ? ((b.dir || 0) * PI) / 2 : 0; if (s === 'dive') { wing = 0.20 + flap * 0.12; jaw = 0.7; } }
    else if (s === 'inhale') { neck = -0.55; head = 0.5; jaw = 0.25 + 0.5 * f; wing = 0.75; fold = 0.7; side = (b.dir || 0) * 0.45; maw = f * 0.7; }
    else if (s === 'breathe') { neck = 0.5; head = -0.15; jaw = 0.85; wing = 0.9; fold = 0.4; side = (b.dir || 0) * 0.62; maw = 1.2; rate = 18; }
    else if (s === 'cough' || s === 'stuck') { neck = 0.75 + beat(t, 9) * 0.12; head = 0.2; jaw = 0.45; wing = 0.12; fold = 0.8; if (chance(dt * 16)) v.puff({ x: b.x, h: 1.6, z: -b.y + 3.0, vz: 1.5, vh: 0.9, vx: rand(-1, 1), a: 0.5, b: 1.7, life: 0.7, r: 0.8, g: 0.9, bl: 1, alpha: 0.5, shape: SHAPE.smoke }); }
    else if (s === 'roar' || s === 'change' || s === 'call') { neck = -0.45; head = -0.25 + Math.sin(t * 31) * 0.03; jaw = 0.85; wing = 0.85 + Math.sin(t * 11) * 0.12; fold = 0; lean = -0.2; }
    else if (s === 'flap') { wing = 0.35 + Math.sin(t * 10) * 0.75; fold = -Math.cos(t * 10) * 0.4; lean = -0.15; neck = 0.15; jaw = 0.4; side = (b.dir || 0) * 0.5; rate = 30; }
    else if (s === 'stomp') { const up = f < 0.86; lean = up ? -0.42 * smooth(Math.min(1, f * 1.4)) : 0.18; neck = up ? -0.3 : 0.3; jaw = 0.5; wing = up ? 1.0 : 0.4; fold = 0.3; rate = up ? 8 : 30; }
    else if (s === 'stun') { neck = 0.85; head = 0.25; jaw = 0.35; wing = -0.05 + Math.sin(t * 3) * 0.05; fold = 0.6; side = Math.sin(t * 2.6) * 0.45; lean = 0.08; }
    go(B.root.rotation, 'y', turn, s === 'dive' || s === 'land' || s === 'circle' ? 60 : 9);
    go(B.body.rotation, 'x', lean, 10);
    go(B.neck.rotation, 'x', neck, rate); go(B.neck.rotation, 'y', side, rate);
    go(B.head.rotation, 'x', head, rate); go(B.head.rotation, 'y', side * 0.5, rate);
    go(B.jaw.rotation, 'x', jaw, 16);
    B.wings.forEach((w, i) => { const k = i ? 1 : -1; go(w.g.rotation, 'z', k * (wing - 0.35), rate * 1.4); go(w.g.rotation, 'y', k * (air ? 0 : 0.35 * fold), rate); go(w.tip.rotation, 'y', k * fold * 0.95, rate); go(w.tip.rotation, 'z', -k * fold * 0.75, rate); });
    B.tail.rotation.y = Math.sin(t * 1.7) * 0.28; B.tail.rotation.x = air ? 0.05 : -0.16;
    B.body.position.y = B.low + Math.sin(t * 2) * 0.05 + (air ? flap * 0.18 : 0);
    const tuck = air ? 0.9 : 0;
    for (const l of [B.armL, B.armR, ...B.legs]) go(l.rotation, 'x', tuck, 8);
    B.maw.visible = maw > 0.05; B.maw.scale.setScalar(Math.max(0.01, maw * (1 + 0.12 * Math.sin(t * 40))));
    const th = b.parts.find((p) => p.id === 'throat');
    B.throat.visible = !!th;
    if (th) { B.throat.scale.setScalar(0.85 + 0.35 * f + 0.1 * Math.sin(t * 24)); v.light(b.x, b.y - 2, 3.5, 0.4, 0.9, 1, 1.0 * f, 0.1); }
    if (air && b.y < 26 && chance(dt * 26)) v.puff({ x: b.x + rand(-4, 4), h: 0.3, z: -b.y + rand(-1, 2), vh: 1, vx: rand(-2, 2), a: 1, b: 2.8, life: 0.5, r: 0.9, g: 0.95, bl: 1, alpha: 0.35, shape: SHAPE.smoke });
  },

  wagon(v, b, B, s, f, t, dt, go) {
    const sim = v.sim, moved = b.y - (B.lastY ?? b.y);
    B.lastY = b.y;
    for (const w of B.wheels) w.rotation.x -= moved / 0.9;
    const angry = s === 'roar' || s === 'change' || s === 'rev', shake = angry || s === 'drive' || s === 'ram' ? 0.045 : 0.012;
    B.body.position.set(Math.sin(t * 61) * shake, Math.abs(Math.sin(t * 47)) * shake * 1.4, 0);
    go(B.body.rotation, 'x', s === 'rev' ? -0.05 : s === 'stuck' ? 0.06 : s === 'recoil' ? -0.03 : 0, 9);
    const open = s === 'furnace' ? 2.2 : s === 'torch' || s === 'burning' ? 1.1 : angry ? 0.7 : s === 'stuck' ? 0.9 : 0;
    go(B.jaw.rotation, 'x', open, 10);
    const hot = s === 'furnace' ? 1.12 + 0.10 * Math.sin(t * 17) : 1;
    B.core.scale.set(hot, hot, 1);
    B.head.rotation.z = Math.sin(t * 33) * (angry ? 0.03 : 0);
    go(B.head.position, 'z', s === 'furnace' ? 0.25 : -0.16, 8);
    if (s === 'furnace') { v.light(b.x, b.y - 2.6, 4.2, 1, 0.5, 0.13, 0.42, 0.1); if (chance(dt * 30)) v.air.put(b.x + rand(-0.7, 0.7), rand(2.4, 4.5), -b.y + 0.8, 1.4, 1.6, SHAPE.smoke, 1, 0.5, 0.1, 0.7, 0.8, t * 3); }
    B.guns.forEach((g, i) => {
      const p = b.parts[i], live = !p || p.hp > 0, shot = p && sim.hazards.find((h) => h.gun === p && !h.gone), charge = shot ? clamp(shot.t / shot.dur, 0, 1) : 0;
      g.kick = Math.max(0, (g.kick || 0) - dt * 3.2);
      go(g.tube.rotation, 'x', !live ? 0.55 : s === 'lob' || s === 'barrage' ? -0.75 : s === 'rebuild' ? 0.55 * (1 - f) : 0.06, live ? 10 : 6);
      go(g.tube.rotation, 'z', live ? 0 : 0.2, 6);
      g.tube.position.z = -g.kick * 0.7 + (charge > 0.8 ? Math.sin(t * 80) * 0.03 : 0);
      g.lit.visible = charge > 0.05;
      g.lit.scale.setScalar(0.3 + charge * 0.9 + 0.1 * Math.sin(t * 50) * charge);
      g.plates.forEach((d, k) => go(d.position, 'x', (k ? 1 : -1) * (p?.open || !live ? 0.72 : 0), 14));
      if (charge) v.air.put(b.x + (p.dx || 0), 2.0, -p.y + 0.9, 1.0 + 1.8 * charge, 1.0 + 1.8 * charge, SHAPE.soft, 1, 0.6, 0.15, 0.7 * charge, 1);
      if (!live && chance(dt * 9)) v.puff({ x: b.x + (p?.dx || 0), h: 2.2, z: -b.y + 1.6, vh: 2.2, a: 0.5, b: 1.9, life: 0.9, r: 0.10, g: 0.09, bl: 0.10, alpha: 0.6, shape: SHAPE.smoke });
    });
    for (const k of [-1, 1]) if (chance(dt * (angry ? 16 : 6))) v.puff({ x: b.x + k * 0.78, h: 6.3, z: -b.y - 2.7, vh: 1.8, vx: rand(-0.4, 0.4), a: 0.5, b: 2.0, life: 1.2, r: 0.14, g: 0.12, bl: 0.14, alpha: 0.5, shape: SHAPE.smoke });
    if (Math.abs(moved) > 0.02 && chance(dt * 30)) v.dust(b.x + rand(-4, 4), b.y - 1, 1);
  },

  golem(v, b, B, s, f, t, dt, go) {
    const rolling = s === 'roll' || s === 'return' || (s === 'curl' && f > 0.4);
    B.body.visible = !rolling;
    for (const l of B.legs) l.visible = !rolling;
    B.ball.visible = rolling;
    if (rolling) { const moved = b.dir ? -Math.abs(b.x - B.lastX) : b.y - (B.lastY ?? b.y); B.ball.rotation.x -= moved / 1.7 + (s === 'curl' ? -dt * 14 * f : 0); B.ball.scale.setScalar(s === 'curl' ? lerp(0.8, 1, f) : 1); if (chance(dt * 24)) v.dust(b.x, b.y - 0.6, 1); }
    B.lastY = b.y;
    B.lastX = b.x;
    let p = {};
    if (s === 'fall' || s === 'drop') p = { armL: -2.4, armR: -2.4, wide: 0.5, rate: 16 };
    else if (s === 'roar' || s === 'change' || s === 'call') p = { lean: -0.22, headX: -0.3, armL: -2.2 + Math.sin(t * 14) * 0.2, armR: -2.2 - Math.sin(t * 14) * 0.2, wide: 0.5 };
    else if (s === 'hunt') p = { lean: 0.2, walk: 0.55, pace: 7, armL: -0.3, armR: -0.3 };
    else if (s === 'raise') p = { lean: -0.28 * smooth(f), armL: -2.8 * smooth(Math.min(1, f * 1.6)), armR: -2.8 * smooth(Math.min(1, f * 1.6)), rate: 16 };
    else if (s === 'punch') p = { lean: 0.6, armL: -0.45, armR: -0.45, headX: -0.2, rate: 34 };
    else if (s === 'hurl') p = f < 0.6 ? { armR: -2.9, armL: -0.6, lean: -0.25, twist: -0.4, rate: 14 } : { armR: -0.6, armL: 0.3, lean: 0.35, twist: 0.4, rate: 30 };
    else if (s === 'curl') p = { sink: 0.7 * f, lean: 0.8, armL: -1.2, armR: -1.2, rate: 12 };
    else if (s === 'stun') p = { ...DAZED(t), lean: -0.12 + Math.sin(t * 3) * 0.06, armL: 0.35, armR: 0.35, wide: 0.75, headX: -0.3 };
    else if (s === 'stuck') p = { lean: 0.3, sink: 0.3, armL: -0.5, armR: -0.5 };
    else if (s === 'back') p = { lean: -0.2, walk: 0.5 };
    else p = { walk: 0.3, lean: 0.08 };
    stand(b, B, p, v.sim.x, t, go);
    // Cracked: the plates over his heart swing open.
    const wide = b.open && s === 'stun' ? 1 : 0;
    B.shells.forEach((d, i) => { const k = i ? 1 : -1; go(d.rotation, 'y', k * wide * 1.45, 12); go(d.position, 'x', k * (1.02 + wide * 0.28), 12); });
    B.core.scale.setScalar(wide ? 1.05 + 0.14 * Math.sin(t * 14) : 0.9);
    if (wide) v.light(b.x, b.y - 2, 4.2, 1, 0.5, 0.13, 0.4, 0.1);
  },

  titan(v, b, B, s, f, t, dt, go) {
    let open = 0.06, headX = 0.06, headY = clamp((v.sim.x - b.x) * 0.05, -0.3, 0.3);
    if (s === 'roar' || s === 'change' || s === 'call' || s === 'rise') { open = 0.9; headX = -0.22 + Math.sin(t * 33) * 0.015; }
    else if (s === 'stare') { headY = (b.dir || 0) * 0.4; headX = 0.16; }
    else if (s === 'glare') { headY = (b.dir || 0) * 0.4; headX = 0.2; open = 0.3; }
    else if (s === 'gulp') { open = 0.55 + 0.45 * f; headX = -0.12 * f; }
    else if (s === 'breathe') { open = 1; headX = 0.18; }
    else if (s === 'cough' || s === 'stuck' || s === 'stun') { open = 0.5 + beat(t, 9) * 0.15; headX = 0.24; if (chance(dt * 14)) v.puff({ x: b.x + rand(-1, 1), h: 1.4 + b.z, z: -b.y + 2.4, vz: 2, vh: 1, a: 0.6, b: 2.2, life: 0.8, r: 0.12, g: 0.1, bl: 0.1, alpha: 0.6, shape: SHAPE.smoke }); }
    go(B, 'gape', open, 12);
    go(B.body.rotation, 'x', headX, 9); go(B.body.rotation, 'y', headY, s === 'glare' ? 20 : 7);
    B.body.position.y = Math.sin(t * 1.4) * 0.12;
    B.jaw.position.y = 0.72 - B.gape * 0.85; B.jaw.rotation.x = B.gape * 0.30;
    B.maw.visible = B.gape > 0.12; B.maw.scale.set(1, clamp(B.gape * 1.25, 0.1, 1.3), 1);
    // The shoulders stay where he stands when he brings his head down.
    const k = B.k, drop = (b.cfg.high - b.z) / k, near = (b.cfg.home - b.y) / k;
    if (s !== 'rise' && s !== 'dead') B.bust.position.set(-b.x * 0.5, drop - 0.4, -near - 0.4);
    B.neck.forEach((n, i) => { const e = (i + 0.6) / 4; n.position.set(lerp(0, B.bust.position.x, e), lerp(0.2, B.bust.position.y - 1.0, e), lerp(-0.7, B.bust.position.z - 0.8, e) - Math.sin(e * PI) * 0.6); });
    for (let i = 0; i < 2; i++) if (chance(dt * 26)) v.puff({ x: b.x + rand(-1.6, 1.6) * k, h: b.z + 5.0 * k, z: -b.y - 0.3, vh: rand(2, 4), a: 1.1, b: 0.3, life: rand(0.3, 0.6), r: 1, g: rand(0.35, 0.7), bl: 0.1, alpha: 0.85, add: 0.75, shape: SHAPE.smoke, spin: 2 });
    this.hands(v, b, B, s, f, t);
  },
  // The titan's hands lie on the road. Links of rock join them to his shoulders.
  hands(v, b, B, s, f, t) {
    B.hands.forEach((h, i) => {
      const k = i ? 1 : -1, rising = s === 'rise', p = rising ? { x: k * 4.1, y: 9.2, z: lerp(-9, 0, smooth(clamp(f * 1.4 - 0.4, 0, 1))), hp: 1 } : b.parts.find((q) => q.side === k);
      h.visible = !!p && p.hp > 0;
      if (!h.visible) return;
      h.position.set(p.x, p.z, -p.y);
      const high = clamp(p.z / 4, 0, 1), across = s === 'swipe' || s === 'swipeAim', mine = p.busy;
      h.palm.rotation.set(high * -0.45, across && mine ? -k * 1.25 : -k * 0.12, across && mine ? k * 0.35 : 0);
      h.fingers.rotation.x = high * 0.35 - 0.05 + Math.sin(t * 2 + i) * 0.04;
      const q = B.k, sx = (b.x * 0.5 + k * 4.0 * q - p.x) / q, sy = (b.cfg.high - 2.0 - p.z) / q, sz = -(b.cfg.home + 0.8 - p.y) / q;
      h.links.forEach((l, j) => { const e = (j + 0.75) / 5; l.position.set(sx * e + k * Math.sin(e * PI) * 0.8, 0.55 + (sy - 0.55) * e * e - Math.sin(e * PI) * 0.3, sz * e - 0.5); });
      v.ground.put(p.x, 0.035, -p.y, 3.6 * (1 - high * 0.35), 3.4 * (1 - high * 0.35), SHAPE.soft, 0, 0, 0, 0.85);
    });
  },
};

// ------------------------------------------------------------ attacks that stay on the road for a while
// Things that drop onto a marked spot in its last half second.
export const FALL = {
  rock: (v, h, k, z) => v.rocks.put(h.x, z, -h.y, h.r, h.x * 7, 0, 0, (1 - k) * 4 + 0.01),
  lava: (v, h, k, z, t) => { v.rocks.put(h.x, z, -h.y, h.r * 0.75, h.x * 7, 0, 0.35, (1 - k) * 4 + 0.01); v.air.put(h.x, z + 0.9, -h.y, 3.0, 3.4, SHAPE.smoke, 1, 0.45, 0.1, 0.85, 0.7, t * 4); v.streaks.put(h.x, z + 0.6, -h.y, h.x, z + 4.5, -h.y, 1.4, 1, 0.5, 0.12, 0.8); },
  icicle: (v, h, k, z) => { for (let i = 0; i < 3; i++) v.icicles.put(h.x + (i - 1) * h.r * 0.55, z * (1 + i * 0.05), -h.y + (i === 1 ? -0.3 : 0.25), i === 1 ? 1.35 : 1.0, i, 0, 0, 0); },
  mortar: (v, h, k, z, t) => { v.grenades.put(h.x, z, -h.y, 1.1, 0, 0, 0, t * 9); v.streaks.put(h.x, z + 0.5, -h.y, h.x, z + 3.5, -h.y, 0.8, 1, 0.6, 0.2, 0.7); },
};
// The places in a rectangle where something comes down, about two steps apart.
export const cells = (h) => {
  const w = h.hw * 2, d = h.y1 - h.y0, nx = Math.max(1, Math.round(w / 2.1)), ny = Math.max(1, Math.round(d / 2.7)), out = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push([h.x - h.hw + ((i + 0.5) * w) / nx, h.y0 + ((j + 0.5 + (i % 2 ? 0.16 : -0.16)) * d) / ny]);
  return out;
};
const amount = (v, x, h, z, hp, near) => v.glyphs.text(Math.max(1, Math.ceil(hp)).toLocaleString('en-US'), x, h, z, 1.05, near ? RED : WHITE, 1, 1.2);

export const MARKS = {
  // Half of the road, from wall to wall. Its arrows point the way out, and it fills up towards the line in the middle.
  band(v, h, t, inn) {
    const far = h.y0 > 0, len = h.y1 - h.y0, mid = (h.y0 + h.y1) / 2, fill = len * clamp(h.t / h.dur, 0, 1), at = far ? h.y1 - fill / 2 : h.y0 + fill / 2;
    v.ground.put(0, 0.045, -mid, 10.4, len, SHAPE.box, 0.02, 0.04, 0.10, 0.40 * inn);
    v.ground.put(0, 0.050, -at, 10.4, fill, SHAPE.box, 1, 0.13, 0.08, 0.40 * inn, 0.2);
    v.ground.put(0, 0.055, -mid, 10.4, len, SHAPE.band, 1, 0.16, 0.08, 0.80 * inn, 0.25, far ? 0 : PI);
    v.danger.put(0, 0.8, -mid, 10.4, len, SHAPE.box, 1, 0.16, 0.08, 0.3 * inn, 0.35);
    if (chance(0.5 * v.detail)) v.sparks.put(rand(-5, 5), 0.1, -rand(h.y0, h.y1), 0, rand(1, 3), 0, 0.5, 0.16, ...ICY, 1);
  },
  // It gets wider all the way down the road, so its mark does too.
  snowball(v, h, t, inn) {
    const low = -7.5, near = clamp(1 - (h.y - v.sim.y) / 8, 0, 1), w0 = h.r * 2, w1 = sizeAt(h, low) * 2, w = Math.max(w0, w1), k = Math.min(0.99, w0 / w), len = h.y - low, mid = -(h.y + low) / 2;
    if (len > 0.5) {
      v.ground.put(h.x1, 0.045, mid, w, len, SHAPE.cone + k, 0.10, 0.01, 0.01, 0.34 * inn);
      v.ground.put(h.x1, 0.055, mid, w, len, SHAPE.coneWarn + k, 1, 0.16, 0.08, 0.78 * inn, 0.25);
      v.danger.put(h.x1, 0.8, mid, w, len, SHAPE.cone + k, 1, 0.16, 0.08, 0.3 * inn, 0.35);
    }
    v.balls.put(h.x, 0, -h.y, h.r / 0.45, 0.3, 0, h.flash * 0.35, ((h.y * 1.1 * 2) / h.r) % 6.283 + 6.284);
    v.ground.put(h.x, 0.06, -h.y, w0 * 1.25, w0, SHAPE.soft, 0.02, 0.05, 0.12, 0.75);
    if (chance(0.3 * v.detail)) v.puff({ x: h.x + rand(-h.r, h.r), h: 0.25, z: -h.y - h.r * 0.6, vh: 1.1, a: 0.5, b: 1.5, life: 0.45, r: 0.9, g: 0.95, bl: 1, alpha: 0.5, shape: SHAPE.smoke });
    amount(v, h.x, h.r * 2 + 0.55, -h.y, h.hp, near > 0.5);
  },
  block(v, h, t) {
    const grow = smooth(clamp(h.t * 5, 0, 1)), left = clamp((h.dur - h.t) * 3, 0, 1);
    v.iceWalls.put(h.x, -0.05, -h.y, grow * (0.82 + 0.18 * (h.hp / h.max)) * Math.max(0.05, left) * 1.05, 0, 0, h.flash * 0.3);
    v.ground.put(h.x, 0.03, -h.y, 4.4, 1.9, SHAPE.soft, 0.02, 0.06, 0.14, 0.7);
    amount(v, h.x, 1.5, -h.y + 0.9, h.hp, false);
  },
  pit(v, h, t) {
    const k = smooth(clamp(h.t * 4, 0, 1)) * clamp((h.dur - h.t) * 2, 0, 1), { y0, y1 } = h, len = (y1 - y0) * lerp(0.7, 1, k), mid = -(y0 + y1) / 2;
    v.ground.put(h.x, 0.050, mid, h.hw * 2.06 * k, len, SHAPE.box, 0.62, 0.88, 1, 0.95, 0);
    v.ground.put(h.x, 0.056, mid, h.hw * 1.9 * k, len - 0.3, SHAPE.box, 0.015, 0.05, 0.11, 1, 0);
    v.ground.put(h.x + 0.2, 0.06, mid + Math.sin(t) * 0.3, h.hw * 1.3 * k, len * 0.75, SHAPE.soft, 0.05, 0.20, 0.36, 0.9, 0.3);
    for (let i = 0; i < 5; i++) v.iceBits.put(h.x + Math.sin(i * 2.7) * h.hw * 0.6 * k, -0.42 + Math.sin(t * 1.5 + i) * 0.08, mid - len * 0.36 + i * len * 0.18, 0.5 * k, i * 1.7, 0, 0, 0);
    v.danger.put(h.x, 0.8, mid, h.hw * 2, y1 - y0, SHAPE.box, 1, 0.16, 0.08, 0.3 * k, 0.35);
    if (h.dur - h.t < 1.2 && chance(0.4)) v.sparks.put(h.x + rand(-h.hw, h.hw), 0.2, -rand(y0, y1), 0, 1.5, 0, 0.5, 0.18, ...ICY, 1);
  },
  vent(v, h, t) {
    v.vents.put(h.x, 0, -h.y, 1, 0, 0, 0, 0);
    const k = h.heat;
    v.ground.put(h.x, 0.27, -h.y, 2.1, 1.9, SHAPE.hard, 1, 0.35 + 0.4 * k, 0.1, 0.12 + 0.75 * k, 0.6);
    if (k > 0) { v.ground.put(h.x, 0.05, -h.y, 5 * k, 4.6 * k, SHAPE.soft, 1, 0.45, 0.1, 0.7 * k, 0.9); v.ground.put(h.x, 0.06, -h.y, 3.6 + 0.3 * Math.sin(t * 18), 3.3, SHAPE.ring, 1, 0.75, 0.2, k, 0.5); }
    if (chance((h.blow ? 1 : 0.04 + k * 0.25) * v.detail)) for (let i = 0; i < (h.blow ? 3 : 1); i++) v.puff({ x: h.x + rand(-0.6, 0.6), h: 0.5, z: -h.y + rand(-0.4, 0.4), vh: h.blow ? rand(7, 13) : 2, vx: rand(-0.8, 0.8), a: h.blow ? 1.1 : 0.5, b: h.blow ? 3.0 : 1.2, life: rand(0.35, 0.6), r: 0.96, g: 0.94, bl: 0.92, alpha: 0.75, shape: SHAPE.smoke, spin: rand(-2, 2) });
  },
};

// A jet of something that comes out of a boss and sweeps along the squad's row.
const JET = {
  breath: { from: (b, k) => [b.x + (b.dir || 0) * 1.4, 3.0, b.y - 3.0 * k], color: [0.62, 0.92, 1], hot: [0.92, 1, 1] },
  fire: { from: (b, k) => [b.x, 2.6 * k, b.y - 1.2 * k], color: [1, 0.42, 0.08], hot: [1, 0.86, 0.35] },
};
export function drawJet(v, h, t) {
  const b = v.sim.boss, jet = JET[h.look];
  if (h.t < h.aim) return;
  if (h.look === 'beam') {
    const k = v.boss.k, turn = v.boss.body.rotation.y, row = (h.y0 + h.y1) / 2, at = -row;
    for (const s of [-1, 1]) {
      const x = b.x + s * 0.8 * k + turn * 1.8, z = b.z + 2.5 * k, y = -b.y + 1.9 * k;
      v.streaks.put(h.x + s * 0.25, 0.1, at, x, z, y, 1.0, 1, 0.30, 0.06, 0.9);
      v.streaks.put(x, z, y, h.x + s * 0.25, 0.1, at, 0.8, 1, 0.75, 0.25, 1);
      v.air.put(x, z, y + 0.3, 2.2, 2.2, SHAPE.soft, 1, 0.55, 0.1, 1, 1);
    }
    v.air.put(h.x, 0.5, at, 3.2, 3.2, SHAPE.soft, 1, 0.6, 0.15, 1, 1);
    v.spray(3, h.x, 0.3, at, 6, 0.2, 1, 0.7, 0.2, 1);
    v.ground.put(h.x, 0.06, at, 2.6, h.y1 - h.y0 + 1, SHAPE.soft, 1, 0.35, 0.05, 0.9, 0.8);
    v.shake(0.03);
    return;
  }
  if (!jet) return;
  const [x0, h0, y0] = jet.from(b, v.boss.k), ice = h.look === 'breath', far = h.y1, near = h.y0, tall = far - near > 9, n = tall ? 44 : 26;
  for (let i = 0; i < n; i++) {
    // Each puff flies to a row of its own, so the jet falls on the road like a curtain.
    const e = (i / n + t * 3.1) % 1, w = lerp(0.7, 3.4, e), c = e < 0.35 ? jet.hot : jet.color, row = tall ? lerp(near + 1, Math.min(far, y0) - 1, (i * 0.618) % 1) : (near + far) / 2 - 0.4;
    const high = tall ? lerp(h0, 0.7, e) : lerp(h0 + 1.2, 0.7, e * e);                // over the heads of whoever stands in between
    v.air.put(lerp(x0, h.x, e) + Math.sin(i * 7 + t * 19) * e * 0.7, high, -lerp(y0, row, e), w, w, SHAPE.smoke, c[0], c[1], c[2], (ice ? 0.6 : 0.72) * (1 - e * 0.35), ice ? 0.35 : 0.72, i * 1.3 + t * 2);
  }
  v.ground.put(h.x, 0.06, -(far + near) / 2, 3.4, far - near, SHAPE.soft, jet.color[0], jet.color[1], jet.color[2], ice ? 0.5 : 0.8, ice ? 0.4 : 0.8);
  v.light(h.x, tall ? v.sim.y : (near + far) / 2, tall ? 5 : 3.6, ...jet.color, 1.2, 0.15);
  v.shake(0.02);
}

// ------------------------------------------------------------ moments
// Spikes that shoot out of the road along a strip or in a circle, and sink back.
function erupt(v, kind, x, y0, y1, hw) {
  const n = Math.round(((y1 - y0) / 1.05) * Math.max(1, hw / 0.8)), list = [];
  for (let i = 0; i < n; i++) list.push([x + rand(-hw, hw) * 0.85, lerp(y0, y1, (i + Math.random() * 0.6) / n), rand(0.7, 1.35), rand(0, 6.3), rand(0, 0.10)]);
  v.erupts.push({ kind, list, t: 0, life: 0.75 });
}
const cold = (v, x, y, n = 14, speed = 5) => { v.spray(n, x, 0.6, -y, speed, 0.24, ...ICY, 0); v.puff({ x, h: 0.5, z: -y, a: 1.2, b: 3.4, life: 0.4, r: 0.85, g: 0.95, bl: 1, alpha: 0.7, shape: SHAPE.smoke }); };
const LOW = -7;                      // the lower end of the road, as far as anyone gets to see it
const glow = (v, h, r, g, b, low = 7.5) => v.puff({ x: h.x, h: 0.06, z: -(h.y1 - low) / 2, a: h.hw * 2, b: h.hw * 2, len: h.y1 + low, life: 0.3, r, g, bl: b, alpha: v.calm ? 0.3 : 0.75, add: 0.8, flat: true, turn: 0, shape: SHAPE.box });

export const LANDS = {
  snow(v, h, hurt) { v.shake(hurt ? 0.7 : 0.35); v.spray(26, h.x, 0.8, -h.y, 6, 0.32, ...SNOW, 0); for (let i = 0; i < 7; i++) v.puff({ x: h.x + rand(-h.r, h.r), h: 0.6, z: -h.y, vh: 1.5, vx: rand(-3, 3), a: 1, b: 3.2, life: rand(0.4, 0.8), r: 0.92, g: 0.96, bl: 1, alpha: 0.7, shape: SHAPE.smoke }); },
  icicle(v, h, hurt) {
    v.shake(hurt ? 0.5 : 0.22);
    if (h.kind === 'strip') { erupt(v, 'ice', h.x, LOW, h.y1, h.hw); glow(v, h, 0.5, 0.85, 1); } else { erupt(v, 'ice', h.x, h.y - h.r * 0.7, h.y + h.r * 0.7, h.r * 0.8); }
    cold(v, h.x, h.y ?? 0.4);
  },
  lance(v, h, hurt) { v.shake(hurt ? 0.6 : 0.28); erupt(v, 'ice', h.x, LOW, h.y1, h.hw); glow(v, h, 0.45, 0.85, 1); cold(v, h.x, v.sim.y + 0.5, 18); },
  floor(v, h, hurt) {
    if (h.kind === 'refuge') { v.shake(hurt ? 0.85 : 0.5); v.burstRock(h, 'ice'); for (let i = 0; i < 6; i++) { const x = rand(-4.6, 4.6), y = rand(-6, 8); if (Math.hypot(x - h.x, y - h.y) > h.r + 1) cold(v, x, y, 8); } return; }
    const mid = (h.y0 + h.y1) / 2;
    v.shake(hurt ? 0.85 : 0.5);
    erupt(v, 'ice', 0, h.y0, h.y1, 5);
    v.puff({ x: 0, h: 0.06, z: -mid, a: 10.4, b: 10.4, len: h.y1 - h.y0, life: 0.3, r: 0.5, g: 0.85, bl: 1, alpha: v.calm ? 0.3 : 0.7, add: 0.8, flat: true, turn: 0, shape: SHAPE.box });
    for (let i = 0; i < 5; i++) cold(v, -4 + i * 2, mid + rand(-1, 1), 8);
  },
  crack(v, h) { v.shake(0.95); erupt(v, 'ice', h.x, h.y0, h.y1, h.hw); for (let i = 0; i < 6; i++) cold(v, h.x + rand(-1.2, 1.2), lerp(h.y0, h.y1, (i + 0.5) / 6), 7, 6); },
  dive(v, h, hurt) { v.shake(hurt ? 1 : 0.7); for (let i = 0; i < 8; i++) v.dust(h.x + rand(-1.5, 1.5), i * 2 - 6, 3); glow(v, h, 0.8, 0.9, 1); },
  claw(v, h) { v.shake(0.5); },
  ram(v, h, hurt) { v.shake(hurt ? 1 : 0.75); for (let i = 0; i < 10; i++) v.dust(rand(-4.6, 4.6), h.y0 + rand(0, 2), 3); v.spray(34, 0, 0.6, -h.y0 - 1.5, 8, 0.24, 1, 0.75, 0.35, 1); },
  charge(v, h, hurt) { v.shake(hurt ? 0.9 : 0.55); for (let i = 0; i < 6; i++) v.dust(h.x, i * 2 - 5, 4); },
  fist(v, h, hurt) { v.shake(hurt ? 0.9 : 0.55); erupt(v, 'lava', h.x, LOW, h.y1 - 1.5, h.hw * 0.9); v.gash(h.x, h.y1, false); },
  slap(v, h, hurt) {
    const at = h.y ?? 3.4;             // a place, or a whole lane
    v.shake(hurt ? 1 : 0.8);
    for (let i = 0; i < 4; i++) v.dust(h.x + rand(-1.6, 1.6), at + rand(-1.6, 1.6), 5);
    if (h.kind === 'strip') { erupt(v, 'lava', h.x, LOW, 1, h.hw * 0.8); glow(v, h, 1, 0.5, 0.15); }
    v.puff({ x: h.x, h: 0.07, z: -at, a: 2, b: 8, life: 0.35, r: 1, g: 0.7, bl: 0.35, alpha: 0.9, add: 0.8, shape: SHAPE.ring, flat: true });
    v.spray(18, h.x, 0.4, -at, 7, 0.22, 1, 0.6, 0.2, 1);
  },
  shell(v, h, hurt) {
    const g = v.boss.guns?.[v.sim.boss.parts.indexOf(h.gun)];
    if (g) g.kick = 1;
    v.boom(h.x, h.y1 + 0.3, 1.9, false);
    for (let i = 0; i < 4; i++) v.boom(h.x + rand(-0.7, 0.7), lerp(LOW + 1, h.y1 - 2, i / 3), 1.9);
    glow(v, h, 1, 0.6, 0.2); v.shake(hurt ? 0.85 : 0.5);
  },
  mortar(v, h, hurt) { if (h.kind === 'band') { cells(h).forEach(([x, y], i) => v.boom(x + rand(-0.3, 0.3), y, 1.9, i % 2 === 0)); v.shake(hurt ? 0.8 : 0.45); } else { v.boom(h.x, h.y, 2.4); v.shake(hurt ? 0.7 : 0.35); } },
  lava(v, h, hurt) {
    v.shake(hurt ? 0.7 : 0.4);
    if (h.kind === 'strip') { erupt(v, 'lava', h.x, LOW, h.y1, h.hw); glow(v, h, 1, 0.45, 0.1); for (let i = 0; i < 4; i++) v.boom(h.x + rand(-0.6, 0.6), i * 3.4 - 4, 1.2, false); } else { v.boom(h.x, h.y, 2.2); erupt(v, 'lava', h.x, h.y - 1, h.y + 1, h.r * 0.7); }
  },
  fire(v, h, hurt) { v.shake(hurt ? 1 : 0.7); if (h.kind === 'strip') { glow(v, h, 1, 0.6, 0.15); for (let i = 0; i < 6; i++) v.boom(h.x + rand(-1.4, 1.4), i * 2.4 - 5, 2.0, false); } },
  frost(v, h, hurt) { if (hurt) v.shake(0.7); },
};

// Drawn every frame, on top of the boss: hidden eyes, wind, mirror images, and how much of each part is left.
export function drawExtras(v, b, B, t, dt) {
  const s = b.state;
  // The yeti in the snow: a white-out, and two eyes at the side he will come from.
  if (s === 'hide' || s === 'lurk') {
    const k = s === 'hide' ? clamp(b.t / b.dur, 0, 1) : 1;
    v.white = Math.max(v.white || 0, k);
    if (b.hidden) {
      // a dark shape looms up beside the road, eyes first
      const x = b.x * 0.86, z = -b.y + 0.7, near = smooth(clamp(b.t / b.dur, 0, 1)), [r, g, bl] = b.cfg.dark ? [1, 0.30, 0.12] : [0.30, 0.95, 1];
      for (let i = 0; i < 4; i++) v.air.put(x + Math.sin(i * 2.1 + t) * 0.35, 1.1 + i * 0.55, z - 0.1, 3.6 - i * 0.45, 2.6, SHAPE.smoke, 0.05, 0.09, 0.20, 0.55 + 0.4 * near, 0, i * 1.9);
      for (const e of [-0.36, 0.36]) { const p = 1 + 0.18 * Math.sin(t * 20); v.air.put(x + e, 2.35, z + 0.1, 1.5 * p, 1.1 * p, SHAPE.soft, r, g, bl, 1, 1); v.air.put(x + e, 2.35, z + 0.2, 0.46, 0.30, SHAPE.hard, lerp(r, 1, 0.6), lerp(g, 1, 0.6), lerp(bl, 1, 0.6), 1, 0.3); }
    }
  }
  // The witch behind her frost. Arrows of light lead over the line, to where shots get through it.
  if (s === 'ward') {
    const k = smooth(clamp(b.t * 4, 0, 1)) * clamp((b.dur - b.t) * 4, 0, 1), thin = b.vul > 1 ? 0.35 : 1, y0 = v.sim.middle, len = 9.2 - y0;
    v.air.put(b.x, 2.0, -b.y + 0.4, 5.8 * k, 5.2 * k, SHAPE.hard, 0.35, 0.74, 1, 0.26 * thin, 0.4);
    v.air.put(b.x, 2.0, -b.y + 0.4, 6.0 * k, 5.4 * k, SHAPE.ring, 0.72, 0.93, 1, 0.95 * thin, 0.3);
    for (let i = 0; i < 9; i++) { const a = t * 2.1 + i * 0.698; v.iceBits.put(b.x + Math.cos(a) * 2.5, 0.7 + 0.5 * Math.sin(i * 2.3 + t * 3), -b.y + Math.sin(a) * 1.5, 0.62 * k, a, 0, 0, 0); }
    if (!v.sim.hazards.some((h) => h.kind === 'band')) v.ground.put(0, 0.043, -(y0 + len / 2), 10.4, len, SHAPE.band, 1, 0.80, 0.22, 0.62 * k * thin, 0.2, PI);
  }
  v.white = Math.max(0, (v.white || 0) - dt * 0.8);
  if (v.white > 0.02) for (let i = 0; i < 16; i++) v.air.put(((i * 3.7 + t * 6) % 15) - 7.5, 1.2 + (i % 4) * 0.8, 2 - i * 1.05, 6.5, 4.4, SHAPE.smoke, 0.88, 0.94, 1, (i < 5 ? 0.22 : 0.42) * v.white, 0, i + t * 0.4);
  if (v.sim.wind && !(v.boss.maw && s === 'gulp')) {
    const a = Math.sign(v.sim.wind);
    for (let i = 0; i < 18; i++) { const x = (((i * 5.3 + t * 21) % 15) - 7.5) * a, y = (i * 2.9) % 17 - 3, h = 0.4 + (i % 5) * 0.55; v.streaks.put(x, h, -y, x - a * 2.6, h, -y, 0.13, 0.9, 0.96, 1, 0.5); }
  } else if (v.sim.wind) for (let i = 0; i < 16; i++) { const e = 1 - ((i / 16 + t * 1.5) % 1), a = i * 2.4; v.streaks.put(b.x + Math.cos(a) * 5 * e, 1.2 + e, -b.y + 2 + 10 * e, b.x + Math.cos(a) * 6 * e, 1.3 + e, -b.y + 3 + 11.5 * e, 0.16, 1, 0.7, 0.35, 0.7); }

  // Mirror images copy every joint of the real one. Only she has a shadow.
  B.twins?.forEach((twin, i) => {
    const m = b.images[i];
    twin.visible = !!m;
    if (!m) return;
    copyPose(B.root, twin);
    twin.position.set(m.x, 0, -m.y);
  });

  for (const p of b.parts) {
    if (p.hp <= 0 || p.z > 3) continue;
    const top = p.id === 'throat' ? 5.6 : p.side ? 2.6 + p.z : 3.6, w = p.hw * 1.45, part = clamp(p.hp / p.max, 0, 1), hot = p.vul > 1, z = -p.y + 0.9;
    if (hot) { const r = p.hw * 2.6 + 0.3 * Math.sin(t * 12); v.ground.put(p.x, 0.06, -p.y, r, r * 0.85, SHAPE.ring, 1, 0.82, 0.25, 0.95, 0.5); }
    v.panels.put(p.x, top, z, w, 0.36, INK, 1);
    v.panels.put(p.x - (w * (1 - part)) / 2 + 0.03, top, z + 0.03, Math.max(0.12, w * part - 0.08), 0.26, p.vul === 0 ? C('#8b94a3') : hot ? GOLD : p.flash > 0.3 ? WHITE : ORANGE, 1);
  }
}
function copyPose(a, b) {
  b.scale.copy(a.scale); b.rotation.copy(a.rotation);
  for (let i = 0; i < a.children.length; i++) { b.children[i].position.copy(a.children[i].position); copyPose(a.children[i], b.children[i]); }
}

// How each boss goes down, if he does not simply fall over backwards. `e` is the time since.
export const ENDS = {
  witch(v, b, B, e) { B.root.visible = e < 0.9; B.root.rotation.x = -e * 0.25; if (e < 0.9 && chance(0.4)) cold(v, b.x + rand(-1, 1), b.y + rand(-1, 1), 6); if (e >= 0.9 && !B.gone) { B.gone = true; v.shake(0.8); for (let i = 0; i < 5; i++) cold(v, b.x + rand(-1, 1), b.y + rand(-1, 1), 16, 8); v.puff({ x: b.x, h: 2, z: -b.y, a: 3, b: 9, life: 0.35, r: 0.7, g: 0.95, bl: 1, alpha: 0.9, add: 1 }); } },
  wagon(v, b, B, e) { B.root.rotation.z = Math.min(0.22, e * 0.2); B.root.position.y = -Math.min(1.1, e * 0.9); },
  titan(v, b, B, e) {
    B.root.position.y = b.z - e * e * 3.2; B.root.rotation.x = -Math.min(0.5, e * 0.35); B.root.rotation.z = Math.sin(e * 9) * 0.04;
    // His hands claw at the road and are dragged down after him.
    const back = clamp((e - 0.35) / 1.0, 0, 1) ** 2, down = clamp((e - 1.0) / 0.7, 0, 1) ** 2;
    for (const h of B.hands) if (h.visible) { h.position.z -= back * 11; h.position.y -= down * 7; h.position.x += Math.sin(e * 31) * 0.05; if (back > 0.05 && down < 0.3 && chance(0.35)) v.dust(h.position.x + rand(-1, 1), -h.position.z - 1.5, 1); }
  },
  dragon(v, b, B, e) { const k = smooth(clamp((e - 0.2) / 0.8, 0, 1)); B.root.rotation.z = k * 0.55; B.root.position.y = -k * 1.0; B.neck.rotation.x = lerp(-0.6, 1.0, k); },
};

export const events2 = (v, count) => ({
  fake(x, y) { if (count() < 12) v.sparks.put(x, rand(0.8, 2.6), -y + 0.7, rand(-3, 3), rand(1, 4), rand(1, 4), 0.35, 0.2, ...ICY, 0); if (v.time - v.lastClang > 1.0) { v.lastClang = v.time; v.float('Only ice', x, 3.9, -y, 0.8, ICE, 0.7, 1); } },
  shatter(images) { for (const m of images) { for (let i = 0; i < 3; i++) cold(v, m.x + rand(-0.6, 0.6), m.y, 14, 7); v.puff({ x: m.x, h: 1.6, z: -m.y, a: 2, b: 5, life: 0.25, r: 0.7, g: 0.95, bl: 1, alpha: 0.9, add: 1 }); } if (images.length) v.shake(0.3); },
  partBreak(b, p) {
    if (p.brief) return;
    v.boom(p.x, p.y, 2.6);
    v.shake(0.7);
    v.spray(24, p.x, 1.4, -p.y, 7, 0.34, 0.42, 0.36, 0.37, 0);
    v.float(p.side ? 'Hand broken!' : 'Cannon down!', p.x, 4.2, -p.y, 1.05, GOLD, 1.3, 0.8);
  },
  choke(b) { v.float('He chokes!', b.x, 5, -b.y, 1.2, GOLD, 1.4, 0.5); v.boom(b.x, b.y - 1.5, 2.6); cold(v, b.x, b.y - 2, 22, 8); v.shake(0.7); },
  crack(b) { v.float('Cracked open!', b.x, 5, -b.y, 1.2, GOLD, 1.4, 0.5); v.shake(0.8); v.spray(26, b.x, 1.6, -b.y, 7, 0.3, 0.34, 0.28, 0.3, 0); v.spray(16, b.x, 1.6, -b.y, 6, 0.2, ...HOT, 1); },
  vent(h) { v.puff({ x: h.x, h: 0.06, z: -h.y, a: 1.5, b: 5, life: 0.35, r: 1, g: 0.95, bl: 0.9, alpha: 0.8, add: 0.5, shape: SHAPE.ring, flat: true }); },
  iceHit(h) { if (count() < 12) v.spray(1, h.x + rand(-0.8, 0.8), 0.9, -h.y + 0.8, 3, 0.18, ...SNOW, 0); },
  iceBreak(h) { v.shake(0.35); v.spray(24, h.x, 0.9, -h.y, 6, 0.32, ...SNOW, 0); cold(v, h.x, h.y, 10); if (h.kind === 'snowball') v.float('Smashed!', h.x, 2.6, -h.y, 0.95, GOLD, 0.8, 1.2); },
  // The titan tears the road away behind him.
  tear(y) { v.world.tear?.(y); v.shake(1); for (const s of [-1, 0, 1]) { v.boom(s * 3.4, y - 1.2, 2.8); v.dust(s * 3, y - 2, 6); } },
  // Wolves on their way: two arrows of light down that side.
  pack(side) { v.packs.push({ side, t: 0 }); },
  arc(pts, big) { if (v.arcs.length < 46) v.arcs.push({ pts, t: 0, big, seed: Math.random() * 9 }); },
});
