// Ties the rules, the picture, the sound and the screens together.
import { View } from './view.js';
import { Sim, KINDS } from './sim.js';
import { Sound } from './audio.js';
import { Save, owed, canStay } from './save.js';
import { UI } from './ui.js';
import { ROAD, WORLDS, LEVELS, WEAPONS, UPGRADES, ASSISTS, BOSSES, upgradeCost, foeFor, foeBy } from './data.js';
import { earned, par, xpOf, kindOf, pointsOf, barFor } from './trees.js';

const REACH = 4.4;          // how far sideways the squad can be sent
const PACE = 22;            // how fast the squad runs to a finger that is somewhere else
const TIP = 46;             // the finger can be this many pixels behind the squad, so that you still see its number
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Brings v into the range from a to b, by one step at most.
const into = (v, a, b, step) => (v < a ? Math.min(a, v + step) : v > b ? Math.max(b, v - step) : v);
// Said once, when the first gate of its kind comes into sight.
const GATE_TIPS = {
  '-': 'Red gates take soldiers away. Step out of their way',
  o: 'Revolving door: the side that faces you as you pass is the one that counts',
  O: 'One side of this door doubles your squad, the other halves it',
  3: 'This door has three sides. Watch it turn',
  n: 'Shoot this gate to push its number up',
  i: 'Shoot the ice off this gate before it reaches you',
  r: 'Yellow gates make your squad fire faster for a while',
};

// Lowers the picture quality in steps while frames come too slowly.
class Quality {
  constructor(view) {
    this.view = view;
    const best = Math.min(devicePixelRatio || 1, 2);
    this.steps = [[best, 1], [1.5, 0.85], [1.25, 0.65], [1, 0.5], [0.8, 0.35]].filter(([r], i) => !i || r < best);
    this.at = 0;
    this.sum = this.n = 0;
    this.first = 0;
  }
  set(i) { this.at = i; const [ratio, detail] = this.steps[i]; this.view.detail = detail; this.view.resize(ratio); }
  tick(ms) {
    if (this.done || ms > 120) return;
    this.sum += ms;
    if (++this.n < 80) return;
    const mean = this.sum / this.n;
    this.sum = this.n = 0;
    this.first ||= mean;
    if (mean < 21) return;
    if (this.at < this.steps.length - 1) this.set(this.at + 1);
    else {
      // Even the lowest setting is no faster, so something else sets the pace, such as a phone's battery saver.
      if (mean > this.first * 0.9) this.set(Math.min(1, this.steps.length - 1));
      this.done = true;
    }
  }
}

class Game {
  constructor(canvas, root) {
    this.canvas = canvas;
    this.save = new Save();
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.sound = new Sound(this.save.data.mute);
    this.ui = new UI(root, this);
    this.view = new View(canvas, '"Lilita One", sans-serif');
    this.view.calm = this.view.world.calm = this.calm;
    this.quality = new Quality(this.view);
    this.mode = 'home';               // home, play, pick, pause, over
    this.keys = new Set();
    this.fingers = new Map();
    this.last = 0;
    this.speed = 1;
    this.fx = this.makeFx();
    this.level = Math.min(this.save.data.beaten, LEVELS.length - 1);
    this.listen();
  }

  begin() {
    this.ui.mount();
    this.home();
    this.view.r.compile(this.view.scene, this.view.cam);
    requestAnimationFrame((t) => { this.last = t; this.loop(t); });
    this.save.connect((reset) => {
      this.sound.setMuted(this.save.data.mute);
      if (this.mode !== 'home' && !reset) return;   // the home screen shows it later
      this.level = Math.min(this.save.data.beaten, LEVELS.length - 1);
      this.home();
    });
    setTimeout(() => { this.settled = true; this.sound.prepare(this.world.look); }, 400);         // the first frames matter more than the music
  }

  // ------------------------------------------------------------ getting ready
  get world() { return WORLDS[LEVELS[this.level].world]; }
  kit() {
    const s = this.save.data, next = this.level === s.beaten;
    return { ...s.up, weapon: s.weapon, hero: s.hero, parts: s.picks[s.weapon], skills: s.picks[s.hero], foe: next ? (s.foe || foeFor(this.level, s.up)) * foeBy(this.level, s.extra[s.weapon]) : 1 };
  }

  // Puts the chosen level behind the home screen. With `keep`, soldiers already standing there stay put.
  stage(keep = false) {
    const seed = keep ? this.seed : (Math.random() * 1e9) | 0;
    this.seed = seed;
    this.sim = new Sim(LEVELS[this.level], this.kit(), { seed, fx: this.fx });
    const w = WEAPONS[this.save.data.weapon];
    this.sound.weaponKind = KINDS[w.kind];
    this.sound.fast = w.rate > 6;
    if (this.settled) this.sound.prepare(this.world.look);
    this.view.attach(this.sim, this.save.data.weapon, keep);
    this.lead = null;                 // the finger that steers
    this.banked = this.grown = 0;     // what this run has paid so far, in coins and in experience
    this.before = Object.fromEntries([this.sim.kit.weapon, this.sim.kit.hero].filter(Boolean).map((id) => [id, xpOf(this.save.data, id)]));
    this.speed = 1;
    this.after = 0;
    this.hint = null;
    this.shown = new Set();
  }

  home() {
    this.mode = 'home';
    this.stage();
    this.sound.setMusic('menu');
    this.view.raise(this.ui.home());
    if (owed(this.save.data)) this.ui.newWeapon();
  }

  choose(i) { this.sound.play('tap', 0.5); this.level = i; this.stage(); this.view.raise(this.ui.home()); }

  equip(id) {
    const s = this.save.data;
    if (!s.weapons.includes(id)) return;
    s.weapon = id;
    this.save.write();
    this.sound.play('tap', 0.5);
    if (this.mode === 'home') { this.stage(); this.view.raise(this.ui.home()); }
  }

  // The new weapon you picked. Like a new assist, it is as far as it would be if you had used it all along. If you picked the
  // one you are using, it gets one more point instead.
  award(id) {
    const s = this.save.data, stay = id === s.weapon;
    if (!owed(s) || (stay ? !canStay(s) : s.weapons.includes(id))) return;
    if (stay) s.extra[id] = (s.extra[id] || 0) + 1;
    else { s.weapons.push(id); this.catchUp(id, s.beaten); }
    this.save.write();
    this.sound.play('buy', 0.5);
  }
  // Brings a weapon or an assist up to par for a level, if it has less. True if that gave it points.
  catchUp(id, level) {
    const s = this.save.data, had = pointsOf(s, id), least = par(kindOf(id), level);
    if (xpOf(s, id) < least) s.xp[id] = least;
    return pointsOf(s, id) > had;
  }

  // Takes an upgrade from a tree, or gives some back.
  train(id, picks) {
    const s = this.save.data, more = picks.length >= (s.picks[id]?.length || 0);
    s.picks[id] = picks;
    this.save.write();
    this.sound.play(more ? 'buy' : 'tap', 0.5);
    if (this.mode === 'home') { this.stage(true); this.view.raise(this.ui.foot); }
  }

  // The assist you bring along. On the defeat screen the squad behind it is already gone, so only the home screen redraws.
  bring(id) {
    const s = this.save.data;
    if (!s.heroes.includes(id)) return;
    s.hero = id;
    this.save.write();
    this.sound.play('tap', 0.5);
    if (this.mode === 'home') { this.stage(true); this.view.raise(this.ui.home()); }
  }
  hire(id, b) {
    const s = this.save.data, cost = ASSISTS[id].cost;
    if (s.heroes.includes(id)) return false;
    if (s.coins < cost) { this.ui.refuse(b); this.sound.play('tap', 0.4, 0.6); return false; }
    s.coins -= cost;
    s.heroes.push(id);
    this.catchUp(id, s.beaten);
    this.bring(id);
    this.sound.play('buy', 0.5);
    return true;
  }

  buy(id, b) {
    const s = this.save.data, cost = upgradeCost(id, s.up[id]);
    if (s.up[id] >= UPGRADES[id].max || s.coins < cost) { this.ui.refuse(b); this.sound.play('tap', 0.4, 0.6); return; }
    s.coins -= cost;
    s.up[id]++;
    this.save.write();
    this.sound.play('buy', 0.5);
    this.stage(true);
    this.view.cheer(id);
    this.view.raise(this.ui.home());
    this.ui.root.querySelectorAll('.gate')[Object.keys(UPGRADES).indexOf(id)]?.focus({ preventScroll: true });
  }

  // Back to level 1 with nothing won.
  reset() {
    this.save.reset();
    this.level = 0;
    this.sound.play('slam', 0.4, 1.4);
    this.home();
  }

  toggleSound() {
    const s = this.save.data;
    s.mute = !s.mute;
    this.save.write();
    this.sound.unlock();
    this.sound.setMuted(s.mute);
  }

  // ------------------------------------------------------------ playing
  play() {
    if (this.mode !== 'home') return;
    this.mode = 'play';
    this.ui.play.classList.add('open');
    this.ui.base.firstChild.classList.add('leaving');
    this.sound.play('slam', 0.4, 1.4);
    this.sound.setMusic('battle');
    this.view.raise(null);
    this.sim.start();
    const started = this.sim, s = this.save.data;
    if (this.level === s.beaten && !s.foe) { s.foe = foeFor(this.level, s.up); this.save.write(); }
    setTimeout(() => {
      if (this.sim !== started || this.mode === 'home') return;
      this.ui.hud();
      if (this.level && this.level === this.save.data.beaten && this.world.levels[0].boss === LEVELS[this.level].boss) { this.hint = { id: 'world', left: 2.4 }; this.ui.say('', null, this.world.name); }       // a new place
      if (this.mode === 'pause') this.ui.paused();         // paused while the barrier was still opening
    }, this.calm ? 0 : 340);
  }

  restart() {
    this.bank();
    this.stage();
    this.mode = 'home';
    this.ui.hud();
    this.mode = 'play';
    this.view.raise(null);
    this.sound.setMusic('battle');
    this.sim.start();
  }

  leave() { this.bank(); this.home(); }

  pause() {
    if (this.mode !== 'play' || this.sim.state !== 'run') return;
    this.mode = 'pause';
    this.keys.clear();
    this.wasMusic = this.sound.mode;
    this.sound.setMusic('menu');
    this.ui.paused();
  }
  resume() {
    if (this.mode !== 'pause') return;
    this.mode = 'play';
    this.sound.setMusic(this.wasMusic);
    this.ui.over(null);
  }

  useAssist() { if (this.mode === 'play' && this.sim.useAssist()) this.learn('hero'); }

  // Moves what this run has paid so far into the save: the coins, and the experience for the weapon and assist that were in
  // it. Safe to call at any time.
  bank() {
    const { sim } = this, s = this.save.data, coins = Math.floor(sim.coins) - this.banked, xp = earned(sim, sim.level.number) - this.grown;
    if (coins <= 0 && xp <= 0) return;
    if (coins > 0) { this.banked += coins; s.coins += coins; s.earned += coins; }
    if (xp > 0) { this.grown += xp; for (const id of Object.keys(this.before)) s.xp[id] = xpOf(s, id) + xp; }
    this.save.write();
  }

  finish() {
    const sim = this.sim, s = this.save.data, level = LEVELS[this.level], won = sim.state === 'won';
    this.mode = 'over';
    this.bank();
    let unlock = null;
    const caught = won ? Object.keys(this.before).filter((id) => this.catchUp(id, level.number)) : [];
    if (won && this.level === s.beaten) {
      s.beaten = this.level + 1;
      s.foe = 0;
      unlock = { ...level.unlock };
      // An assist you have already bought is paid back. A new weapon is picked on the next screen.
      if (s.heroes.includes(unlock.assist)) { unlock.back = unlock.assist; unlock.coins = ASSISTS[unlock.assist].cost; unlock.assist = null; }
      if (unlock.assist) { s.heroes.push(unlock.assist); s.hero ??= unlock.assist; }
      if (unlock.coins) { s.coins += unlock.coins; s.earned += unlock.coins; }
      this.level = Math.min(s.beaten, LEVELS.length - 1);
    }
    if (won) this.save.write();
    const cheapest = Math.min(...Object.keys(UPGRADES).filter((k) => s.up[k] < UPGRADES[k].max).map((k) => upgradeCost(k, s.up[k])));
    this.ui.result({
      won, level, unlock, coins: Math.floor(sim.coins), left: sim.n, why: sim.why, progress: sim.way,
      grown: Object.entries(this.before).map(([id, xp]) => { const more = pointsOf(s, id) - pointsOf(s, id, xp); return { id, was: more ? 0 : barFor(s, id, xp) ?? 1, points: more, caught: caught.includes(id) }; }),
      boss: sim.boss ? sim.boss.hp / sim.boss.max : 0, canBuy: s.coins >= cheapest,
      tip: sim.boss && sim.why === 'boss' ? BOSSES[level.boss.id].tip : null,
    });
  }

  // ------------------------------------------------------------ teaching
  learn(id) { const s = this.save.data; if (!s.seen[id]) { s.seen[id] = true; this.save.write(); } if (this.hint?.id === id) { this.hint = null; this.ui.hush(); } }
  teach(id, text, ico, secs = 7, once = false) {
    if (this.hint || this.save.data.seen[id] || this.shown.has(id)) return;
    this.shown.add(id);
    this.hint = { id, left: secs, once };
    this.ui.say(text, ico);
  }
  coach(dt) {
    const sim = this.sim, L = sim.lanes;
    if (this.hint && (this.hint.left -= dt) <= 0) { if (this.hint.once) this.learn(this.hint.id); this.hint = null; this.ui.hush(); }
    if (sim.boss) { if (sim.arena && sim.assistReady) this.teach('hero', `${sim.assist.name} ready. Tap the button`, null, 12); return; }
    this.teach('move', 'Drag to move your squad', 'hand', 9);
    this.teach('roam', 'Drag up and down too, to step forward and back', 'hand', 9);
    if (L.some((l) => l.gates.some((g) => g.odd !== undefined && g.y < 20 && g.y > 3))) this.teach('turns', 'Doors turn when their bar is full. Meet them on the good side', null, 6, true);
    if (sim.time > 2.5 && L.some((l) => l.gates.some((g) => !g.big))) this.teach('gates', 'Walk into blue gates to grow your squad', null);
    if (sim.time > 9 && L[0].vault?.hp > 0) this.teach('vault', 'Stand in front of the barrier to shoot it open', null);
    if (L.some((l) => l.bombs.length)) this.teach('bombs', 'Shoot bombs before they reach your row', null);
    for (const l of L) for (const g of l.gates) if (g.y < 19 && g.y > 3 && GATE_TIPS[g.k]) this.teach('gate' + g.k.toUpperCase(), GATE_TIPS[g.k], null, 5.5, true);
    if (sim.level.waves[0].kegs && !this.save.data.seen.kegs && sim.time > 2.5) this.teach('kegs', 'Shoot the barrel carriers. They blow up everyone around them', null, 6, true);
    if (sim.assistReady) this.teach('hero', `${sim.assist.name} ready. Tap the button`, null, 12);
  }

  makeFx() {
    const own = {
      gate: (g) => { if (!g.big) this.learn('gates'); },
      barrierBreak: () => this.learn('vault'),
      bomb: (b, landed) => { if (!landed) this.learn('bombs'); },
      pack: (side) => this.teach('wolves', `Wolves are coming down the ${side < 0 ? 'left' : 'right'} wall. Shoot them early`, null, 5.5, true),
      pick: (offer) => { this.mode = 'pick'; this.keys.clear(); this.ui.hush(); this.hint = null; this.ui.pick(offer, this.sim.kit.weapon, (id) => this.pick(id)); },
      bossIn: (b) => { this.hint = { id: 'boss', left: 3.5 }; this.ui.say('', null, b.cfg.name); },
      bossState: (b, s) => {
        const tip = s === 'roar' ? b.cfg.tip : b.cfg.tips?.[s];
        if (!tip || (s !== 'roar' && this.shown.has('boss ' + s))) return;
        this.shown.add('boss ' + s);
        this.hint = { id: 'boss', left: 6 };
        this.ui.say(tip);
      },
      bossPhase: (b) => { if (b.p.say) { this.hint = { id: 'boss', left: 6 }; this.ui.say(b.p.say); } },
      fury: (b) => { this.hint = { id: 'boss', left: 4 }; this.ui.say(`${b.cfg.name} is furious and getting faster. End this!`); },
      won: () => { this.speed = 0.25; this.ui.hush(); this.hint = null; },
      lost: () => { this.speed = 0.35; this.after = 1.0; this.ui.hush(); this.hint = null; },
    };
    // Each event goes to the picture first, then the sound, then the game itself.
    const fx = {};
    for (const k of new Set([...Object.keys(this.view.fx), ...Object.keys(this.sound.fx), ...Object.keys(own)])) {
      const list = [this.view.fx[k], this.sound.fx[k], own[k]].filter(Boolean);
      fx[k] = list.length === 1 ? list[0] : (a, b, c, d, e) => { for (const f of list) f(a, b, c, d, e); };
    }
    return fx;
  }

  pick(id) {
    if (this.mode !== 'pick') return;
    this.sound.play('buy', 0.5);
    this.mode = 'play';
    this.ui.over(null);
    this.sim.pick(id);
  }

  // ------------------------------------------------------------ input
  listen() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button) return;
      this.touch(e.pointerId, e.clientX, e.clientY, e.pointerType === 'mouse');
      try { c.setPointerCapture(e.pointerId); } catch { /* the pointer may already be gone */ }
    });
    c.addEventListener('pointermove', (e) => this.drag(e));
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(k, (e) => this.lift(e));
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    const wake = () => this.sound.unlock();
    for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, wake, { passive: true, capture: true });

    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === 'p') {
        if (this.mode === 'play') this.pause(); else if (this.mode === 'pause') this.resume(); else if (this.mode === 'home' && !owed(this.save.data)) this.ui.over(null);
      } else if (this.mode === 'play') {
        if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(k)) { this.keys.add(k); e.preventDefault(); }
        if (k === ' ' && !e.repeat) { this.useAssist(); e.preventDefault(); }
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.pause(); if (this.sim && this.mode !== 'home') this.bank(); this.save.push(); this.sound.sleep(); } else this.sound.wake();
    });
    new ResizeObserver(() => { this.view.resize(); this.ui.box = null; if (this.mode === 'home' && this.ui.foot) this.view.raise(this.ui.foot, true); this.view.frame(0); }).observe(c);
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.dark = true; this.pause(); });
    c.addEventListener('webglcontextrestored', () => { this.dark = false; this.view.world.paint(); });
  }

  // The squad is where your finger is. It keeps the spot where you took hold of it, and if you touch somewhere else it runs
  // to your finger. With two fingers down the one that moves leads, so a resting thumb, or one the phone has lost track of,
  // cannot block the other.
  touch(id, x, y, mouse = false) {
    const f = { x, y, sx: x, sy: y, mouse };
    this.fingers.set(id, f);
    if (!this.lead && this.mode === 'play') this.grab(f);
  }
  lift(e) {
    if (this.lead === this.fingers.get(e.pointerId)) this.lead = null;
    this.fingers.delete(e.pointerId);
  }
  drag(e) {
    const f = this.fingers.get(e.pointerId), now = performance.now();
    if (!f) return;
    f.x = e.clientX; f.y = e.clientY;
    if (this.mode !== 'play') return;
    if (this.lead === f) f.at = now;
    else if (!this.lead || (Math.hypot(f.x - f.sx, f.y - f.sy) > 10 && now - this.lead.at > 150)) this.grab(f);
  }
  grab(f) {
    const old = this.lead, p = this.view.spot(this.sim.tx, this.sim.ty);
    if (old) { old.sx = old.x; old.sy = old.y; }
    this.lead = f;
    f.at = performance.now();
    f.lx = f.x; f.ly = f.y;                       // where it was a frame ago
    f.ox = p.x - f.x; f.oy = p.y - f.y;           // from the finger to the squad, in pixels
    f.away = null;                                // whether the squad still has to come to it
    f.blown = 0;                                  // how far the wind has pushed the squad away from it
  }
  steer(dt) {
    const sim = this.sim, v = this.view, f = this.lead;
    sim.low = clamp(v.lowest(sim.radius), ROAD.rows[0], 0);       // the more soldiers, the more room they need
    sim.ty = Math.max(sim.ty, sim.low);
    v.tip = f && !f.mouse ? f : null;             // what a thumb covers is shown elsewhere
    if (!f) return;
    const across = v.scaleAt(sim.ty), rise = v.riseAt(sim.ty), rear = sim.radius * 0.82 * rise;
    // As long as the finger is on the squad or just behind it, the squad keeps that distance. From further away it comes
    // all the way: with its middle in line with the finger, and near enough to touch.
    let side = Math.max(14, sim.radius * across * 0.5), back = rear + TIP, front = rear * 0.5;
    f.away ??= Math.abs(f.ox) > side || f.oy < -back || f.oy > front;
    if (f.away) { side = front = 0; back = rear + 16; }
    f.ox = into(f.ox * Math.exp(-Math.hypot(f.x - f.lx, f.y - f.ly) / 130), -side, side, PACE * across * dt);
    f.lx = f.x; f.ly = f.y;
    // Close to the lower edge the squad comes nearer to the finger, or it could never get all the way down.
    const edge = v.h - 36, room = edge - v.spot(0, sim.low).y;
    back = Math.min(back, room + 0.6 * Math.max(0, edge - f.y));
    front = Math.max(front, -back);
    f.oy = into(f.oy, -back, front, PACE * rise * dt);
    const y = clamp(v.rowAt(f.y + f.oy), sim.low, ROAD.rows[1]);
    if (f.away && Math.abs(f.ox) <= side && f.oy >= -back && f.oy <= front) f.away = false;
    this.send(v.sideAt(f.x + f.ox, y) + f.blown, y);
  }
  // Sends the squad to a place on the road, as far as it can go.
  send(x, y) {
    const sim = this.sim, tx = clamp(x, -REACH, REACH), ty = clamp(y, sim.low, ROAD.rows[1]);
    this.moved = (this.moved || 0) + Math.abs(tx - sim.tx);
    this.climbed = (this.climbed || 0) + Math.abs(ty - sim.ty);
    sim.tx = tx;
    sim.ty = ty;
    if (this.moved > 2.5) this.learn('move');
    if (this.climbed > 4) this.learn('roam');
  }

  // ------------------------------------------------------------ every frame
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const ms = now - this.last;
    this.last = now;
    if (this.dark) return;
    const real = clamp(ms / 1000, 0, 0.1);
    if (this.mode === 'play' && !document.hidden) this.quality.tick(ms);      // before drawing: a new size clears the canvas
    this.step(real);
  }

  step(real) {
    const still = this.mode === 'pick' || this.mode === 'pause', sim = this.sim;
    const dt = still ? 0 : real * this.speed;
    if (this.mode === 'play') {
      const k = this.keys, dir = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0);
      const way = (k.has('arrowup') || k.has('w') ? 1 : 0) - (k.has('arrowdown') || k.has('s') ? 1 : 0);
      this.steer(real);
      if (dir || way) this.send(sim.tx + dir * 12 * real, sim.ty + way * 9 * real);
      const parts = Math.max(1, Math.ceil(dt * 30 - 0.001)), from = sim.tx;
      for (let i = 0; i < parts && (sim.state === 'run' || sim.state === 'won'); i++) sim.step(dt / parts);
      // Wind blows the squad off the finger, but only by a step or so, and afterwards it comes back.
      if (this.lead) this.lead.blown = (this.lead.blown + sim.tx - from) * Math.exp(-dt * (sim.wind ? 4.5 : 8));
      if (sim.state === 'run' && this.ui.playing) this.coach(real);
      this.speed = Math.min(1, this.speed + real * (this.speed < 0.5 ? 0.35 : 1.2));
      if (this.ui.playing) this.ui.update(sim);
      if (sim.state === 'won' && sim.fade <= 0) this.finish();
      if (sim.state === 'lost' && (this.after -= real) <= 0) this.finish();
    } else this.lead = this.view.tip = null;        // a finger that is still down takes hold again when it moves
    const side = this.view.frame(dt);
    if (side) this.sound.thunder(side);
  }
}

// claude.ai reloads the page when a new version is published and hands over what was going on before.
const handedOver = () => new Promise((ok) => {
  const hot = window.claude?.hot;
  if (!hot?.ready) { ok(hot?.data); return; }
  setTimeout(ok, 1500);
  hot.ready(ok);
});

async function boot() {
  const root = document.getElementById('ui'), canvas = document.getElementById('game');
  try {
    const before = handedOver();
    // The numbers in the scene are drawn from this font, so it has to be there first.
    await Promise.race([document.fonts.load('40px "Lilita One"', '+1').catch(() => null), new Promise((ok) => setTimeout(ok, 4000))]);
    const game = new Game(canvas, root), was = await before;
    if (Number.isInteger(was?.level) && was.level >= 0 && was.level <= game.level) game.level = was.level;
    window.game = game;
    game.begin();
    window.claude?.hot?.snapshot?.(() => { game.bank(); return { level: game.level }; });
  } catch (e) {
    console.error(e);
    new UI(root, null).fatal('The road is closed', 'This game draws with WebGL, and this browser has it turned off or missing. Try an up-to-date Chrome or Safari.');
  }
}
boot();
