// Plays the game without graphics to check the balance.
//   node tools/bot.mjs                 play the campaign from a new save, many times
//   node tools/bot.mjs quick           the same for an average player only, in a quarter of the time
//   node tools/bot.mjs lanes           check that staying in one lane loses
//   node tools/bot.mjs weapons         compare the weapons on each level
//   node tools/bot.mjs assists         compare the assists on each level
//   node tools/bot.mjs tune            sweep the horde's health on every level
//   node tools/bot.mjs duel            only the boss fights, for squads of the usual size
//   node tools/bot.mjs trace 3         one run of level 3, second by second
// Most of them take options: levels=4,5  runs=40  skill=0.5  hard=1 (the horde's health)  tough=1 (the boss's)
// quick also takes to=5 (stops after level 5), several skills at once: skill=0.2,0.5,0.85, and how the bot treats the upgrade
// trees: style=loyal (stays with a weapon it likes), trade (the same, and takes points instead of new weapons), mixed (takes any
// weapon) or none (never spends a point)
// The other modes give every squad the usual number of upgrades from the trees, taken at random. trees=0 leaves them out, and
// trees=2 adds the points of someone who always took them instead of new weapons.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Sim, rng } from '../src/sim.js';
import { LEVELS, ROAD, WEAPONS, ASSISTS, upgradeCost, foeFor, foeBy, ARRIVE } from '../src/data.js';
import { HAZARDS } from '../src/hazards.js';
import { faceOf, faceAt, isBad } from '../src/gates.js';
import { TREES, earned, par, kindOf, xpOf, pointsOf, hasRoom, stateOf, take } from '../src/trees.js';

const DT = 1 / 30;
const lanesX = ROAD.lanes;

// ------------------------------------------------------------ players
// skill 0 is clumsy, 1 is sharp. An average player is about 0.5.
const LASTING = ['burn', 'pit'];      // nobody stays in these for long without noticing
export function player(sim, skill, seed) {
  const r = rng(seed);
  const think = 0.6 - 0.35 * skill, slip = 0.16 * (1 - skill), speed = 11 + 9 * skill;
  const noticed = new Map(), missed = new Map();
  let next = 0, goal = 0, row = 0, x = 0, y = 0;
  return (dt) => {
    if (sim.arena) {
      // A person sees an attack only after a moment, and now and then not at all.
      for (const h of sim.hazards) if (!h.track && !noticed.has(h)) noticed.set(h, r() < 0.16 * (1 - skill) ? (LASTING.includes(h.kind) ? sim.time + 1.5 : 1e9) : sim.time + 0.5 - 0.22 * skill + r() * 0.18);
      if (sim.time >= next || goal === null) { next = sim.time + 0.1; [goal, row] = duel(sim, skill, noticed).map((v) => v + (r() - 0.5) * (1 - skill) * 0.9); }
    } else if (sim.time >= next) { next = sim.time + think * (0.7 + r() * 0.6); goal = choose(sim, r, slip); }
    const aside = sim.arena ? null : dodge(sim, goal, skill, r, missed), to = aside ?? goal;
    if (sim.wind) x += sim.wind * dt;
    x += Math.max(-speed * dt, Math.min(speed * dt, to - x));
    sim.tx = x;
    const up = Math.max(sim.low, Math.min(ROAD.rows[1], sim.arena ? row : depth(sim, skill, missed, r)));
    y += Math.max(-speed * 0.7 * dt, Math.min(speed * 0.7 * dt, up - y));
    sim.ty = y;
    if (sim.assistReady && wanted(sim, noticed)) sim.useAssist();
  };
}

// How far forward to stand on the way to the boss: where a door shows its better side, back when the horde comes close, and
// up to it with a weapon that does not reach far.
function depth(sim, skill, seen, r) {
  const back = sim.low, far = ROAD.rows[1];
  const f = front(sim), w = sim.weapon, reach = w.range || w.reach;
  if (f - sim.y > 5) for (const L of sim.lanes) for (const g of L.gates) {
    if (g.odd === undefined || g.y > 12 || Math.abs(sim.x - L.x) > 2.6) continue;
    const row = meet(sim, L, g, skill);
    if (row === null) continue;
    const id = 'door' + g.seg.t + g.odd;
    if (!seen.has(id)) seen.set(id, r() < 0.45 * (1 - skill));             // now and then the turning is not thought of
    if (!seen.get(id)) return row;
  }
  return Math.max(back, Math.min(reach < 14 ? far * 0.6 : 0, reach < 14 ? f - reach * 0.65 : f - 5));
}

// The row where a door can still be met on its better side, the one closest to where the squad is. Null if there is none.
function meet(sim, L, g, skill) {
  if (!g.faces || g.y < sim.y + 0.9) return null;
  const back = sim.low, far = ROAD.rows[1], speed = 11 + 9 * skill, aside = Math.max(0, Math.abs(sim.x - L.x) - 1) / speed, edge = sim.radius * 0.82 + 0.3;
  if (!aside && g.y - sim.y < edge) return isBad(faceOf(g)) ? null : sim.y;              // they already touch
  const good = (y) => {
    const time = (g.y - y - edge) / g.v, need = Math.max(aside, Math.abs(y - sim.y) / (speed * 0.7));      // until it touches a squad in that row
    return time > need + (need > 0.05 ? 0.12 : -0.05) && !isBad(faceAt(g, y - 0.6, sim)) && !isBad(faceAt(g, y + 0.4, sim));
  };
  let best = null;
  for (let y = back; y <= far; y += 0.5) if (good(y) && (best === null || Math.abs(y - sim.y * 0.5) < Math.abs(best - sim.y * 0.5))) best = y;
  return best;
}

// Steps out of a side lane while a red gate goes by. Now and then a player does not see it in time.
function dodge(sim, goal, skill, r, missed) {
  for (const L of sim.lanes) {
    if (Math.abs(goal - L.x) > 1.6) continue;
    for (const g of L.gates) {
      const eta = (g.y - 0.9) / (g.v || 1e-9);
      if (g.y - sim.y < 0.3 || eta - sim.y / (g.v || 1e-9) > 0.42 || !isBad(faceAt(g, sim.y, sim))) continue;
      if (!missed.has(g)) missed.set(g, r() < 0.14 * (1 - skill));
      if (!missed.get(g)) return L.x - Math.sign(L.x) * 2.3;
    }
  }
  return null;
}
// What a stream has to offer to someone who steps out of the way of its red gates.
function offer(sim, L, time) {
  let v = 0;
  for (const g of L.gates) {
    if (!g.v || g.big || g.y > 14 || g.y < 1) continue;
    if (g.k === 'o') v += g.faces ? g.faces[0].val * 0.55 : 0;
    else if (g.k === 'O' || g.k === 'x') v += sim.n * 0.5;
    else if (g.k === '3') v += (g.seg.val || 0) * 0.5;
    else if (g.k === 'r') v += sim.n * 0.05;
    else if (g.k === 'n' || g.k === 'i') v += time > (g.y - 0.9) / g.v + 1 && g.y > (g.val > 0 && !g.ice ? 1 : 5) ? g.seg.val * 0.8 : Math.max(0, g.ice ? 0 : g.val);
    else v += Math.max(0, g.val);
  }
  return v;
}

function grab(sim, f) {
  if (f < 3) return null;
  let best = 0, x = null;
  for (const L of sim.lanes) for (const g of L.gates) {
    const door = g.odd !== undefined, eta = g.v ? (g.y - sim.y - 0.9) / g.v : 9, row = door ? meet(sim, L, g, 0.5) : 0, face = door ? row !== null && faceAt(g, row, sim) : faceOf(g);
    if (eta < 0.2 || eta > (door ? (g.k === 'O' ? 2.4 : 1.7) : 0.62) || !face || isBad(face)) continue;
    if (!(face.mul || (face.rapid && f > 5) || face.val > sim.n * 0.03)) continue;
    const worth = face.mul ? sim.n : face.val || sim.n * 0.2;            // where there is a choice, the better one
    if (worth > best) { best = worth; x = L.x; }
  }
  return x;
}

// When to call each assist.
function wanted(sim, noticed) {
  const id = sim.kit.hero, b = sim.boss, f = front(sim), close = f < 9;
  if (!sim.arena) {
    if (id === 'drop') return true;
    if (id === 'roller') return Math.abs(sim.x) < ROAD.edge ? close : f > 13 && sim.lanes.some((L) => Math.abs(L.x - sim.x) < 1 && L.vault?.hp > 0);
    if (id === 'turret') return f < 14 && Math.abs(sim.x) < 1.6;
    if (id === 'dome') return f < 3.5;
    return close;
  }
  if (id === 'drop') return true;
  if (id === 'dome') return sim.hazards.some((h) => h.share && noticed.get(h) <= sim.time && HAZARDS[h.kind].when(h)(sim.x, sim.y) < 0.6) || b.open;
  const o = b.aim;
  if (id === 'turret' || id === 'laser') return o.vul > 0.3;
  if (id === 'roller') return o.vul > 0.3 && !b.open && Math.abs(o.x - sim.x) < 1.5;
  return o.vul > 0.3 && !b.open;
}

// Where to stand in a boss fight: out of the way of what is coming, and otherwise in front of whatever is worth shooting.
// It weighs places all over the open road, each by how much of the squad would be hit there, and how soon.
const DOTS = Array.from({ length: 13 }, (_, i) => { const r = Math.sqrt((i + 0.5) / 13), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r * 0.82]; });
function duel(sim, skill, noticed) {
  const b = sim.boss, R = Math.max(0.6, sim.radius * 0.85) + 0.15, speed = 11 + 9 * skill, reach = sim.weapon.range || sim.weapon.reach || 99, near = sim.weapon.kind === 'bounce' ? 99 : reach;
  const struck = (when, x, y) => { let hit = 0, eta = 9; for (const [u, w] of DOTS) { const t = when(x + u * R, y + w * R); if (t < 3) { hit++; if (t < eta) eta = t; } } return [hit / DOTS.length, eta]; };
  const coming = [], lines = [], rows = [];
  for (const h of sim.hazards) if (h.share && noticed.get(h) <= sim.time) { const when = HAZARDS[h.kind].when(h); coming.push([when, h.share * (LASTING.includes(h.kind) ? 4 : 1), struck(when, sim.x, sim.y)[1]]); }
  for (let i = 0; i < sim.hn; i++) if (sim.hrun[i] && sim.hhp[i] > 0 && sim.hy[i] < 13) lines.push(i);
  for (let y = sim.low; y <= ROAD.rows[1] + 0.01; y += 0.75) rows.push(y);
  const ball = sim.hazards.find((h) => (h.kind === 'ball' || h.kind === 'snowball') && !h.back && noticed.get(h) <= sim.time), o = b.aim;
  let best = [0, 0], bs = -1e9;
  for (const y of rows) for (let x = -4.4; x <= 4.41; x += 0.55) {
    let v = -0.05 * (Math.abs(x - sim.x) + Math.abs(y - sim.y)) - 0.03 * Math.abs(y);
    const trip = Math.max(Math.abs(x - sim.x) / speed, Math.abs(y - sim.y) / (speed * 0.7));
    for (const [when, share, now] of coming) {
      const [part, eta] = struck(when, x, y);
      if (part) v -= (part * 34 * Math.max(0.2, share)) / (0.35 + eta);
      if (trip > now) v -= 1;                    // too far to get there in time
    }
    for (const i of lines) if (Math.abs(sim.hx[i] - x) < sim.radius + 0.3 && sim.hy[i] > y - 0.5) v -= 0.25 / (1 + (sim.hy[i] - y) * 0.3);
    if (ball && HAZARDS[ball.kind].when(ball)(ball.x1, y) > 0.6) v += 4.5 * Math.max(0, 1 - Math.abs(ball.x - x) / 2);
    else {
      const wall = sim.hazards.some((h) => h.kind === 'block' && Math.abs(h.x - x) < h.hw), far = o.y - y - 0.5 > near ? 0.25 : 1;
      const mul = b.mulAt(x, y - 0.5);                   // what lies behind the squad cannot be shot
      v += far * (2.4 * (wall ? Math.min(0.4, mul) : mul) + (o.vul && o.y > y ? 0.5 * Math.max(0, 1 - Math.abs(o.x - x) / 4) : 0));
    }
    // The witch behind her frost can only be hurt by those who have stepped over the line.
    if (b.state === 'ward') v += 2.4 * 2.1 * Math.max(0, Math.min(1, (y + R * 0.82 - sim.middle) / (R * 1.64))) * (0.5 + 0.5 * skill);
    // Leads the golem to the vent that starts to glow.
    if (b.state === 'hunt' || b.state === 'raise') for (const h of sim.hazards) if (h.kind === 'vent' && h.heat > 0) v += (1.6 + skill) * h.heat * Math.max(0, 1 - Math.abs(h.x - x) / 1.5) * Math.max(0, 1 - Math.abs(h.y - 6.2 - y) / 2.5);
    for (const g of sim.gifts) if (g.y < 12 && Math.abs(g.x - x) < 1.6) v += 1.2 + g.val / sim.n;
    if (v > bs) { bs = v; best = [x, y]; }
  }
  return best;
}

function front(sim) {
  // How close the horde is, ignoring a few stragglers.
  let near = 0;
  const seen = [];
  for (let i = 0; i < sim.hn; i++) if (sim.hy[i] < 24) seen.push(sim.hy[i]);
  if (seen.length < 6) return 24;
  seen.sort((a, b) => a - b);
  near = seen[5];
  return near;
}

function sweep(sim) {
  // Aim at whichever part of the middle lane is most advanced.
  let bx = 0, by = 1e9;
  const lo = [1e9, 1e9, 1e9];
  for (let i = 0; i < sim.hn; i++) {
    const c = sim.hx[i] < -0.9 ? 0 : sim.hx[i] > 0.9 ? 2 : 1;
    if (sim.hy[i] < lo[c]) lo[c] = sim.hy[i];
  }
  const xs = [-1.6, 0, 1.6];
  for (let c = 0; c < 3; c++) if (lo[c] < by) { by = lo[c]; bx = xs[c]; }
  return bx;
}

function choose(sim, r, slip) {
  if (r() < slip) return lanesX[(r() * 3) | 0];
  const w = sim.weapon, per = w.kind === 'pellet' ? w.pellets : 1;
  const single = w.kind === 'bounce' ? w.bounces : 1;
  const bigDps = sim.n * w.rate * sim.rateMul * sim.mods.rate * w.dmg * per * single * w.big * sim.dmgMul * sim.mods.dmg * sim.mods.barrier;
  const f = front(sim), speed = sim.level.speed;
  const gun = sim.helpers.find((a) => a.id === 'turret'), hold = gun ? Math.min(5, gun.dur - gun.t) : 0;       // it guards the road while you are at the side
  const slack = Math.max(0, f - ROAD.wall) / speed + Math.min(f, ROAD.wall) / (speed * 1.8) - 1.5 + hold;

  // 1. A bomb that will land unless we deal with it now.
  let worst = null;
  for (const L of sim.lanes) for (const b of L.bombs) {
    const eta = b.y / b.v, need = b.hp / Math.max(1, bigDps) + 0.9;
    if (b.y < (w.range || 18) + 2 && eta < need + 2.2 && (!worst || eta < worst.eta)) worst = { eta, x: L.x };
  }
  if (worst) return worst.x;

  // 2. Freed gates on the way.
  const left = sim.lanes[0], right = sim.lanes[1];
  for (const L of sim.lanes) {
    if (L.vault && L.vault.open && L.vault.gates.length && slack > 0.6) return L.x;
  }
  // 3. A good gate that is about to pass is worth a quick step to the side.
  const quick = grab(sim, f);
  if (quick !== null) return quick;
  // 4. The horde is too close.
  if (slack < 2.2) return sweep(sim);
  // 5. A barrier we can finish in the time we have.
  for (const L of sim.lanes) {
    const v = L.vault;
    if (v && v.hp > 0 && v.hp / bigDps + 2.6 < slack) return L.x;
  }
  // 6. Small gates while it is quiet.
  if (slack > 4.5) {
    const a = offer(sim, left, slack), b = offer(sim, right, slack);
    if (Math.max(a, b) > sim.n * 0.012) return a > b ? left.x : right.x;
  }
  return sweep(sim);
}

const camp = { left: lanesX[0], mid: 0, right: lanesX[2] };

// Boost choices: mostly sensible, sometimes random.
function pickBoost(sim, r, skill) {
  const rank = ['pierce', 'heavy', 'rapid', 'frost', 'gates', 'recruits', 'chain', 'slayer', 'armour', 'breaker'];
  if (r() > 0.35 + skill * 0.5) return sim.offer[(r() * 3) | 0];
  return [...sim.offer].sort((a, b) => rank.indexOf(a) - rank.indexOf(b))[0];
}

export function play(job, onTick) {
  const { level, kit, seed, how = 'smart', skill = 0.5, hard = 1, tough = 1 } = job;
  const L = LEVELS[level], sim = new Sim(hard === 1 && tough === 1 ? L : { ...L, hp: [L.hp[0], L.hp[1] * hard], boss: { ...L.boss, hp: L.boss.hp * tough } }, kit, { seed });
  if (job.w) sim.weapon = { ...sim.weapon, ...job.w };
  if (job.a) sim.assist = { ...sim.assist, ...job.a };
  const r = rng(seed * 7 + 13), drive = how === 'smart' ? player(sim, skill, seed * 31 + 5) : null;
  sim.start();
  if (job.skip) { sim.n = sim.best = job.skip; sim.hn = 0; sim.ri = sim.plan.length; sim.bossWait = 0; }     // straight to the boss
  let bossAt = 0, dance = 0, tick = 0, openT = 0, openD = 0, calls = 0, had = 0;
  const hits = [];
  if (sim.fx) sim.fx = { ...sim.fx, land: (h, part) => { if (h.share && h.kind !== 'rock') hits.push([h.look || h.kind, part]); } };
  const curve = [];
  while ((sim.state === 'run' || sim.state === 'pick') && sim.time < 260) {
    if (sim.state === 'pick') sim.pick(pickBoost(sim, r, skill));
    sim.low = Math.max(ROAD.rows[0], sim.radius * 0.82 + 0.3 - 6.6);       // as low as a phone's screen lets you go
    if (drive && !(job.still && sim.arena)) drive(DT);
    else if (drive) sim.tx = job.still === 'follow' ? sim.boss.x : 0;
    else {
      sim.tx = camp[how];
      if (sim.assistReady && front(sim) < 9) sim.useAssist();
    }
    if (job.row !== undefined) sim.ty = Math.max(job.row, sim.low);          // keeps to one row, whatever happens
    if (sim.helpers.length > had) calls++;
    had = sim.helpers.length;
    if (sim.boss && !bossAt) { bossAt = sim.time; dance = sim.n; }
    const hp = sim.boss?.hp, open = sim.arena && sim.boss.open;
    sim.step(DT);
    if (open) { openT += DT; openD += (hp - sim.boss.hp) / sim.boss.max; }
    if (onTick) onTick(sim);
    if (tick++ % 30 === 0 && !sim.boss) { const c = curve[(sim.time / 10) | 0] ??= { f: 99, n: 0 }; c.f = Math.min(c.f, front(sim)); c.n = sim.n; }
  }
  return {
    won: sim.state === 'won', t: sim.time, bossAt, n: sim.n, atBoss: dance, best: sim.best, coins: Math.round(sim.coins),
    why: sim.why || (sim.state === 'won' ? '' : 'time'), progress: sim.progress, bossLeft: sim.boss ? sim.boss.hp / sim.boss.max : 1, lostBy: sim.lostBy, kills: sim.kills, curve, openT, openD, hits, calls, done: sim.done, xp: earned(sim, level + 1),
  };
}

// Takes upgrades from a tree at random until there are `n` of them.
function grow(id, picks, n, r) {
  let p = picks;
  while (p.length < n) {
    const open = Object.keys(TREES[id].nodes).filter((k) => stateOf(id, p, k) === 'open');
    if (!open.length) break;
    p = take(id, p, open[(r() * open.length) | 0]);
  }
  return p;
}

// A whole campaign from a new save, or from level `from` with the save in `start`, up to level `to`. It spends coins on the cheapest
// upgrade, and when it may pick a new weapon, it takes any. How it uses the trees is up to its style: 'loyal' stays with a weapon it
// likes, and so does 'trade', which would rather have one more point for that than a third weapon. 'mixed' takes any it owns, and
// 'none' does the same but never spends a point. Points go to whatever can be taken.
function campaign(seed, skill, from = 0, start = {}, to = LEVELS.length, style = 'loyal') {
  const save = { squad: 0, rate: 0, damage: 0, coins: 0, weapons: ['rifle'], heroes: [], hero: null, xp: {}, extra: {}, picks: {}, beaten: from, ...start };
  const r = rng(seed), tries = [], kits = [], first = [], own = rng(seed * 13 + 7);
  let liked = 'rifle';
  const spend = (id) => { if (id) save.picks[id] = grow(id, save.picks[id] || [], pointsOf(save, id), own); };
  for (let level = from; level < to; level++) {
    let t = 0, res, foe = 0;
    do {
      const buy = () => ['squad', 'rate', 'damage'].sort((a, b) => upgradeCost(a, save[a]) - upgradeCost(b, save[b]) + (r() - 0.5))[0];
      for (let u = buy(); save.coins >= upgradeCost(u, save[u]); u = buy()) { save.coins -= upgradeCost(u, save[u]); save[u]++; }
      const any = save.weapons[(r() * save.weapons.length) | 0], weapon = style === 'loyal' || style === 'trade' ? liked : any;
      if (style !== 'none') { spend(weapon); spend(save.hero); }
      const kit = { squad: save.squad, rate: save.rate, damage: save.damage, weapon, hero: save.hero, parts: save.picks[weapon], skills: save.picks[save.hero] };
      if (!t) { kits[level] = { ...kit, extra: save.extra[weapon] || 0 }; foe = foeFor(level, kit); }
      res = play({ level, kit: { ...kit, foe: foe * foeBy(level, save.extra[weapon]) }, seed: (seed * 977 + level * 131 + t * 17) >>> 0, skill });
      if (!t) first[level] = res.won;
      save.coins += res.coins;
      for (const id of [weapon, save.hero]) if (id) save.xp[id] = Math.max(xpOf(save, id) + res.xp, res.won ? par(kindOf(id), level + 1) : 0);
      t++;
    } while (!res.won && t < 25);
    tries[level] = res.won ? t : 99;
    save.beaten = level + 1;
    const u = LEVELS[level].unlock || {};
    const left = Object.keys(WEAPONS).filter((id) => !save.weapons.includes(id));
    if (u.weapon && style === 'trade' && save.weapons.length > 1 && hasRoom(save, liked)) save.extra[liked] = (save.extra[liked] || 0) + 1;
    else if (u.weapon && left.length) {
      const got = left[(own() * left.length) | 0];
      save.weapons.push(got);
      save.xp[got] = par('weapon', level + 1);
      if (own() < 0.4) liked = got;
    }
    if (u.assist) save.hero = u.assist;
    if (u.coins) save.coins += u.coins;
  }
  return { tries, kits, first, liked, picks: save.picks, xp: save.xp, extra: save.extra };
}

// ------------------------------------------------------------ running many at once
if (!isMainThread) {
  parentPort.on('message', ({ id, fn, args }) => parentPort.postMessage({ id, out: fn === 'play' ? play(...args) : campaign(...args) }));
}

export function pool() {
  const workers = Array.from({ length: Math.max(1, availableParallelism() - 1) }, () => new Worker(fileURLToPath(import.meta.url)));
  const waiting = new Map(), idle = [...workers], jobs = [];
  let id = 0;
  const pump = () => { while (idle.length && jobs.length) idle.pop().postMessage(jobs.shift()); };
  for (const w of workers) w.on('message', (m) => { waiting.get(m.id)(m.out); waiting.delete(m.id); idle.push(w); pump(); });
  return {
    run: (fn, ...args) => new Promise((ok) => { waiting.set(++id, ok); jobs.push({ id, fn, args }); pump(); }),
    close: () => workers.forEach((w) => w.terminate()),
  };
}

const mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
// Assumed upgrades on arrival, so levels can be tuned separately.
const guess = ARRIVE
  .map(([squad, u], l) => ({ squad, rate: u, damage: u, weapon: 'rifle', hero: l > 1 ? 'flare' : null }));
// How many upgrades are usually taken on arrival, for the weapon and for the assist.
const TAKEN = [[0, 0], [1, 0], [1, 0], [2, 1], [2, 1], [3, 2], [3, 2], [4, 3], [4, 3], [5, 4], [5, 4], [6, 4], [6, 5], [6, 5], [7, 6]];
// The usual squad on level `l`, with `change` made to it. Every seed takes other upgrades. With trees = 2, its weapon also has one
// more for every time it could have taken a point instead of a new weapon.
const usual = (l, seed, change = {}, trees = 1) => {
  const kit = { ...guess[l], ...change }, r = rng(seed * 31 + l), [a, b] = trees ? TAKEN[l] : [0, 0];
  const extra = trees === 2 ? Math.max(0, LEVELS.slice(0, l).filter((v) => v.unlock.weapon).length - 1) : 0;
  return { ...kit, parts: grow(kit.weapon, [], a + extra, r), skills: kit.hero ? grow(kit.hero, [], b, r) : [], foe: foeBy(l, extra) };
};
const crowd = [170, 290, 370, 460, 950, 639, 782, 786, 974, 2785, 1349, 1192, 1348, 2658, 5441];       // the usual squad when the boss arrives
const reasons = (runs) => { const why = {}; for (const r of runs) if (!r.won) { const k = r.why + (r.bossLeft < 1 ? `@boss` : ''); why[k] = (why[k] || 0) + 1; } return Object.entries(why).map(([k, v]) => `${k} ${v}`).join(', ') || '-'; };
const pct = (v) => (100 * v).toFixed(0).padStart(3) + '%';

// The upgrades an average player owns on first reaching each level.
export { guess, usual, mean, pct };
export async function typicalKits(p, runs = 60, skill = 0.5, to = LEVELS.length, style = 'loyal') {
  const all = await Promise.all(Array.from({ length: runs }, (_, i) => p.run('campaign', i + 1, skill, 0, {}, to, style)));
  const kits = LEVELS.slice(0, to).map((_, l) => {
    const k = all.map((c) => c.kits[l]).filter(Boolean), m = (key) => Math.round(mean(k.map((x) => x[key])));
    return { squad: m('squad'), rate: m('rate'), damage: m('damage'), hero: k[0]?.hero ?? null, weapon: 'rifle' };
  });
  return { kits, all };
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] || 'campaign', started = Date.now(), opt = Object.fromEntries(process.argv.slice(3).filter((a) => a.includes('=')).map((a) => a.split('=')));
  const levels = opt.levels ? opt.levels.split(',').map((v) => v - 1) : LEVELS.map((_, l) => l), count = +(opt.runs || 0), hard = +(opt.hard || 1), tough = +(opt.tough || 1), skill = +(opt.skill || 0.5), trees = +(opt.trees ?? 1);
  if (mode === 'trace') {
    const level = (+process.argv[3] || 1) - 1, kit = { squad: 0, rate: 0, damage: 0, weapon: 'rifle', hero: null };
    for (const a of process.argv.slice(4)) { const [k, v] = a.split('='); kit[k] = isNaN(v) ? v : +v; }
    const { how = 'smart', skill = 0.5, seed = 3, ...k } = kit;
    let last = -1;
    const res = play({ level, kit: k, seed, how, skill }, (s) => {
      if ((s.time | 0) === last || (s.time | 0) % 2) return;
      last = s.time | 0;
      console.log(`${String(last).padStart(3)}s x=${s.x.toFixed(1).padStart(4)} n=${String(s.n).padStart(4)} horde=${String(s.hn).padStart(4)} front=${front(s).toFixed(1).padStart(4)} hp=${s.hpNow.toFixed(1)} left=${s.lanes[0].vault ? Math.ceil(s.lanes[0].vault.hp) : '-'} bombs=${s.lanes[0].bombs.length + s.lanes[1].bombs.length} ${s.boss ? s.boss.state + ' ' + (100 * s.boss.hp / s.boss.max).toFixed(0) + '%' : ''} ${s.taken.join(',')}`);
    });
    console.log(res);
  } else {
    const p = pool();
    if (mode === 'tune') {
      const hards = (opt.hard || '0.7,1,1.4').split(',').map(Number);
      await Promise.all(levels.map(async (l) => {
        const lines = await Promise.all(hards.map(async (hard) => {
          const runs = await Promise.all(Array.from({ length: count || 32 }, (_, i) => p.run('play', { level: l, kit: usual(l, i + 1, { ...(opt.hero && { hero: opt.hero }), ...(opt.weapon && { weapon: opt.weapon }) }, trees), seed: i + 1, skill, hard, tough })));
          const won = runs.filter((r) => r.won), at = runs.filter((r) => r.bossAt);
          const curve = Array.from({ length: 10 }, (_, k) => { const c = runs.map((r) => r.curve[k]).filter(Boolean); return c.length ? `${mean(c.map((x) => x.f)).toFixed(0)}/${mean(c.map((x) => x.n)).toFixed(0)}` : '-'; });
          return `  x${hard}  won ${pct(won.length / runs.length)}  reached boss ${pct(at.length / runs.length)} at ${mean(at.map((r) => r.bossAt)).toFixed(0)}s  fight ${mean(won.map((r) => r.t - r.bossAt)).toFixed(0)}s  squad ${mean(at.map((r) => r.atBoss)).toFixed(0)}  closest horde / squad every 10s: ${curve.join('  ')}  lost to ${reasons(runs)}`;
        }));
        console.log(`L${l + 1}\n${lines.join('\n')}`);
      }));
      p.close();
      console.log(`(${((Date.now() - started) / 1000).toFixed(0)}s)`);
      process.exit(0);
    }
    if (mode === 'duel') {
      const players = [['skill .2', { skill: 0.2 }], ['skill .5', { skill: 0.5 }], ['skill .85', { skill: 0.85 }], ['stands still', { skill: 0.5, still: 'mid' }], ['never dodges', { skill: 0.5, still: 'follow' }]];
      const rows = await Promise.all(levels.map(async (l) => {
        const out = await Promise.all(players.map(async ([name, how]) => {
          const runs = await Promise.all(Array.from({ length: count || 48 }, (_, i) => p.run('play', { level: l, kit: usual(l, i + 1, {}, trees), seed: i + 1, skip: crowd[l], tough, ...how })));
          const won = runs.filter((r) => r.won), spread = won.map((r) => r.t - r.bossAt).sort((a, b) => a - b);
          return `  ${name.padEnd(13)} won ${pct(won.length / runs.length)}  fight ${mean(spread).toFixed(0)}s (${(spread[0] || 0).toFixed(0)} to ${(spread.at(-1) || 0).toFixed(0)})  open ${mean(runs.map((r) => r.openT)).toFixed(0)}s, ${pct(mean(won.map((r) => r.openD)))} of the damage  squad left ${pct(mean(won.map((r) => r.n / r.atBoss)))}  blows that hit ${mean(runs.map((r) => r.hits.filter((h) => h[1] > 0.1).length)).toFixed(1)} of ${mean(runs.map((r) => r.hits.length)).toFixed(1)}`;
        }));
        return `L${l + 1} ${LEVELS[l].boss.id}, squad of ${crowd[l]}\n${out.join('\n')}`;
      }));
      console.log(rows.join('\n'));
      p.close();
      console.log(`(${((Date.now() - started) / 1000).toFixed(0)}s)`);
      process.exit(0);
    }
    if (mode === 'quick') {
      const to = +(opt.to || LEVELS.length), sets = await Promise.all((opt.skill || '0.5').split(',').map(async (s) => [s, await typicalKits(p, count || 90, +s, to, opt.style)]));
      for (const [s, { kits, all }] of sets) {
        if (sets.length > 1) console.log(`skill ${s}`);
        LEVELS.slice(0, to).forEach((_, l) => { const t = all.map((c) => c.tries[l]); console.log(`  L${l + 1}  first try ${pct(mean(all.map((c) => +!!c.first[l])))}  average tries ${mean(t).toFixed(2)}  most ${Math.max(...t)}  upgrades on arrival +${kits[l].squad}/${kits[l].rate}/${kits[l].damage}`); });
      }
      p.close();
      process.exit(0);
    }
    const { kits, all } = mode === 'campaign' ? await typicalKits(p, 100) : { kits: guess };
    if (mode === 'campaign') {
      for (const skill of [0.2, 0.5, 0.85]) {
        const runs = skill === 0.5 ? all : await Promise.all(Array.from({ length: 100 }, (_, i) => p.run('campaign', i + 1, skill)));
        console.log(`\nskill ${skill}: level, won first try, average tries, most tries`);
        LEVELS.forEach((_, l) => {
          const t = runs.map((c) => c.tries[l]);
          console.log(`  ${l + 1}   ${pct(mean(runs.map((c) => c.first[l] ? 1 : 0)))}   ${mean(t).toFixed(2)}   ${Math.max(...t)}`);
        });
      }
      console.log('\ntypical upgrades on arrival:', kits.map((k, i) => `L${i + 1} +${k.squad}/${k.rate}/${k.damage}`).join('  '));
      for (let l = 0; l < LEVELS.length; l++) {
        const runs = await Promise.all(Array.from({ length: 40 }, (_, i) => p.run('play', { level: l, kit: usual(l, i + 1, kits[l], trees), seed: i + 1, skill: 0.5 })));
        const won = runs.filter((r) => r.won);
        console.log(`L${l + 1} rifle: won ${pct(won.length / runs.length)}  length ${mean(won.map((r) => r.t)).toFixed(0)}s  boss fight ${mean(won.map((r) => r.t - r.bossAt)).toFixed(0)}s  squad at boss ${mean(runs.filter((r) => r.bossAt).map((r) => r.atBoss)).toFixed(0)}  left at end ${mean(won.map((r) => r.n)).toFixed(0)}  coins ${mean(runs.map((r) => r.coins)).toFixed(0)}  lost to ${reasons(runs)}`);
      }
    } else if (mode === 'lanes') {
      console.log('win rate when staying in one lane, with typical upgrades and the best weapon for it');
      const rows = await Promise.all(levels.map(async (l) => {
        const out = await Promise.all(['left', 'mid', 'right'].map(async (how) => {
          const sets = await Promise.all(Object.keys(WEAPONS).map((weapon) => Promise.all(Array.from({ length: 12 }, (_, i) => p.run('play', { level: l, kit: usual(l, i + 1, { ...kits[l], weapon }, trees), seed: i + 1, how })))));
          return `${how} ${pct(Math.max(...sets.map((runs) => mean(runs.map((r) => +r.won)))))} (best run lasted ${Math.max(...sets.flat().map((r) => r.t)).toFixed(0)}s)`;
        }));
        return `  L${l + 1}  ${out.join('   ')}`;
      }));
      console.log(rows.join('\n'));
    } else if (mode === 'assists') {
      console.log('win rate, squad when the boss arrives and at the end, and how often it was called');
      const rows = await Promise.all(levels.map(async (l) => (await Promise.all((opt.only?.split(',') || Object.keys(ASSISTS)).map(async (hero) => {
        const runs = await Promise.all(Array.from({ length: count || 40 }, (_, i) => p.run('play', { level: l, kit: usual(l, i + 1, { ...kits[l], hero: hero === 'none' ? null : hero }, trees), seed: i + 1, skill, hard, tough })));
        const won = runs.filter((r) => r.won);
        return `  L${l + 1} ${hero.padEnd(7)} ${pct(won.length / runs.length)}  ${mean(runs.filter((r) => r.bossAt).map((r) => r.atBoss)).toFixed(0).padStart(5)} ${mean(won.map((r) => r.n)).toFixed(0).padStart(5)}  ${mean(runs.map((r) => r.calls)).toFixed(1)}`;
      }))).join('\n')));
      console.log(rows.join('\n'));
    } else if (mode === 'weapons') {
      console.log('win rate, and seconds spent on the boss, for each weapon');
      const rows = await Promise.all(levels.map(async (l) => `  L${l + 1}  ` + (await Promise.all((opt.only?.split(',') || Object.keys(WEAPONS)).map(async (weapon) => {
        const runs = await Promise.all(Array.from({ length: count || 40 }, (_, i) => p.run('play', { level: l, kit: usual(l, i + 1, { ...kits[l], weapon }, trees), seed: i + 1, skill, hard, tough })));
        const won = runs.filter((r) => r.won);
        return `${weapon} ${pct(won.length / runs.length)} ${mean(won.map((r) => r.t - r.bossAt)).toFixed(0).padStart(3)}s`;
      }))).join('   ')));
      console.log(rows.join('\n'));
    }
    p.close();
    console.log(`(${((Date.now() - started) / 1000).toFixed(0)}s)`);
  }
}
