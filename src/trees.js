// The upgrade trees: one for each weapon and each assist, and no two alike. This file says what is in them and what can be
// taken. What the tricks do is in tricks.js, sim.js and assists.js.
// You earn points for a weapon or an assist by playing with it. An upgrade costs one point, and there are fewer points
// than upgrades, so everyone ends up with a weapon of their own. Points can be taken back at any time.
// Nothing grows while you leave it aside, but beating one level with it is enough to catch up.
//   at: its place in the tree, as [column, row]    from: one of these has to be yours first    icon: the picture of a trick
//   plus: what a plain upgrade says on its plate    mul, add, set: what it changes about the weapon or assist in data.js
//   paint: the colour a last upgrade gives to the gun
// either: groups of upgrades of which you can only have one
import { ASSISTS, LEVELS } from './data.js';

// Playing with a weapon or an assist earns it experience (xp). This is how much it takes for each point.
export const POINTS = { weapon: [10, 36, 70, 112, 162, 220, 290, 380], assist: [14, 44, 86, 138, 200, 280] };
// What a level is worth, 1 to 15: half of it for the road and half for the boss, so a lost one counts as well.
const worth = (level) => 8 + 2 * level;
export const earned = (sim, level) => Math.floor(worth(level) * sim.done + 1e-6);
// Par: what it has once you have used it on every level up to this one and won each at the first try. A new weapon or assist
// starts at par for the levels behind you, and whatever you beat a level with has at least par for that level.
const FIRST = { weapon: 1, assist: 2 + LEVELS.findIndex((l) => l.unlock.assist) };
export function par(kind, level) { let xp = 0; for (let l = FIRST[kind]; l <= level; l++) xp += worth(l); return xp; }
export const kindOf = (id) => (id in ASSISTS ? 'assist' : 'weapon');
export const xpOf = (save, id) => save.xp[id] || 0;
// All its points: those it has earned, and one for every new weapon you gave up for it (`extra`). A tree has room for only so many.
export const pointsOf = (save, id, xp = xpOf(save, id)) => Math.min(ROOM[id], pointsFor(kindOf(id), xp) + (save.extra[id] || 0));
export const hasRoom = (save, id) => pointsOf(save, id) < ROOM[id];
export const toSpend = (save, id) => pointsOf(save, id) - (save.picks[id]?.length || 0);
// How many points it would have at par, if that is more than it has.
export function behind(save, id) { const n = pointsOf(save, id, par(kindOf(id), save.beaten)); return n > pointsOf(save, id) ? n : 0; }

const pc = (v) => (v < 0 ? '\u2212' : '+') + Math.abs(v) + '%';
// A plain upgrade: `by` percent more of everything in `keys`.
const more = (name, by, keys, at, from, text, extra) => ({ name, plus: pc(by), at, from, text, mul: Object.fromEntries(keys.map((k) => [k, 1 + by / 100])), ...extra });

const damage = (at, from, by = 10) => more('Damage', by, ['dmg'], at, from, `${by}% more damage with every shot.`);
const rate = (at, from, by = 8) => more('Fire rate', by, ['rate'], at, from, `Shoots ${by}% faster.`);
const big = (at, from, by) => more('Big targets', by, ['big'], at, from, `${by}% more damage to barriers, bombs and bosses.`);
const ready = (at, from, by = 15) => ({ name: 'Kills needed', plus: pc(-by), at, from, text: `It takes ${by}% fewer kills until you can call it.`, mul: { need: 1 - by / 100 } });

export const TREES = {
  // ---------------------------------------------------------------- weapons
  rifle: {
    either: [['gold', 'twin']],
    nodes: {
      dmg: damage([1, 0]),
      range: more('Range', 20, ['range'], [0, 1], ['dmg'], 'Shots fly 20% further.'),
      rate: rate([2, 1], ['dmg']),
      aim: { name: 'Steady aim', icon: 'aim', at: [0, 2], from: ['range'], text: '20% more damage while you stand still.', set: { aim: 0.2 } },
      big: big([1, 2], ['range', 'rate'], 25),
      run: { name: 'Run and gun', icon: 'run', at: [2, 2], from: ['rate'], text: 'Shoots 35% faster while you are on the move.', set: { run: 0.35 } },
      core: { name: 'Steel core', icon: 'pierce', at: [0, 3], from: ['aim'], text: 'Every third shot goes through the first enemy and hits the next.', set: { core: 0.34 } },
      rico: { name: 'Ricochet', icon: 'ricochet', at: [1, 3], from: ['big'], text: 'Shots bounce off to a second enemy close by.', set: { rico: 0.25 } },
      rate2: rate([2, 3], ['run']),
      gold: { name: 'Golden shot', icon: 'star', at: [0, 4], from: ['core', 'rico'], text: 'Every tenth shot is a golden one. It hits five times as hard, and flies on through everyone it kills.', set: { gold: 5 }, paint: '#ffc935' },
      twin: { name: 'Twin barrels', icon: 'twin', at: [2, 4], from: ['rico', 'rate2'], text: 'Every soldier fires two shots side by side. Together they do a quarter more damage.', set: { twin: 0.625 }, paint: '#ff6a3a' },
    },
  },

  shotgun: {
    either: [['wide', 'tight'], ['fire', 'both', 'slug']],
    nodes: {
      wide: { name: 'Wide spray', icon: 'wide', at: [0, 0], text: 'Sprays a quarter wider, with one more pellet.', mul: { spread: 1.25 }, add: { pellets: 1 } },
      tight: { name: 'Tight spray', icon: 'tight', at: [2, 0], text: 'Pellets stay close together and fly 20% further.', mul: { spread: 0.65, range: 1.2 } },
      dmg: damage([1, 1], ['wide', 'tight']),
      pellet: { name: 'Pellets', plus: '+1', at: [0, 1], from: ['wide'], text: 'One more pellet in every shot.', add: { pellets: 1 } },
      rate: rate([1, 2], ['dmg']),
      range: more('Range', 15, ['range'], [2, 1], ['tight'], 'Pellets fly 15% further.'),
      shove: { name: 'Big shove', icon: 'push', at: [0, 2], from: ['pellet', 'dmg'], text: 'Every hit throws the enemy back, and whoever is beside him.', set: { shove: 0.55 } },
      rico: { name: 'Ricochet', icon: 'ricochet', at: [0, 3], from: ['shove'], text: 'Pellets bounce off to a second enemy close by.', set: { rico: 0.2 } },
      close: { name: 'Point blank', icon: 'close', at: [1, 3], from: ['shove', 'rate', 'big'], text: '50% more damage to everything right in front of you.', set: { close: 1.5 } },
      big: big([2, 2], ['range', 'dmg'], 30),
      run: { name: 'Run and gun', icon: 'run', at: [2, 3], from: ['big'], text: 'Shoots 35% faster while you are on the move.', set: { run: 0.35 } },
      fire: { name: 'Fire shells', icon: 'flame', at: [0, 4], from: ['rico', 'close'], text: 'Pellets set enemies on fire, and bosses too.', set: { heat: 1.6, burn: 2, warm: 0.5, sear: 0.5 }, paint: '#ff5a1f' },
      both: { name: 'Both barrels', icon: 'shotgun', at: [1, 4], from: ['close'], text: 'Every fourth shot fires twice as many pellets.', set: { both: 2.2 }, paint: '#ffc935' },
      slug: { name: 'Slugs', icon: 'heavy', at: [2, 4], from: ['close', 'run'], text: 'Every third shot is a heavy slug that goes right through whoever is first.', set: { slug: 0.85 }, paint: '#dfe6f0' },
    },
  },

  bouncer: {
    either: [['cluster', 'ice']],
    nodes: {
      hop: { name: 'Hops', plus: '+1', at: [0, 0], text: 'Every bomb hops one more time.', add: { bounces: 1 } },
      rate: rate([2, 0]),
      dmg: damage([1, 1], ['hop', 'rate']),
      blast: more('Blast', 20, ['blast'], [0, 2], ['dmg'], 'Every hop hits a 20% wider area.'),
      first: { name: 'First strike', icon: 'heavy', at: [1, 2], from: ['dmg'], text: 'The first landing hits 50% harder.', set: { first: 1.5 } },
      shove: { name: 'Big shove', icon: 'push', at: [2, 2], from: ['dmg'], text: 'Every hop throws the horde back further.', set: { push: 1.4 } },
      dmg2: damage([0, 3], ['blast']),
      gain: { name: 'Momentum', icon: 'grow', at: [1, 3], from: ['first'], text: 'Every hop hits 10% harder than the one before it.', set: { gain: 1.1 } },
      big: big([2, 3], ['shove'], 40),
      cluster: { name: 'Cluster', icon: 'cluster', at: [0, 4], from: ['dmg2', 'gain'], text: 'The last hop bursts into three small bombs.', set: { cluster: 0.3 }, paint: '#ff5a1f' },
      ice: { name: 'Ice bombs', icon: 'frost', at: [2, 4], from: ['gain', 'big'], text: 'Everyone a bomb hits freezes to the spot for a moment.', set: { stun: 0.8, thaw: 3.6 }, paint: '#8fe0ff' },
    },
  },

  boomerang: {
    either: [['ring', 'split']],
    nodes: {
      dmg: damage([1, 0]),
      range: more('Range', 15, ['reach'], [0, 1], ['dmg'], 'Boomerangs fly 15% further before they turn round.'),
      rate: rate([1, 1], ['dmg']),
      cuts: { name: 'Cuts', plus: '+1', at: [2, 1], from: ['dmg'], text: 'Cuts through one more enemy, both ways.', add: { cuts: 1 } },
      hover: { name: 'Hover', icon: 'again', at: [0, 2], from: ['range'], text: 'At the far end they spin on the spot for a moment, and cut everyone around them.', set: { hover: 0.35 } },
      ring: { name: 'Blade ring', icon: 'ring', at: [1, 2], from: ['hover', 'blade'], text: 'Every third boomerang circles your squad before it comes home.', set: { ring: 2.2 }, paint: '#8fe0ff' },
      blade: more('Blade size', 40, ['width'], [2, 2], ['cuts'], 'Blades 40% bigger, so they cut a wider path.'),
      home: { name: 'Hard return', icon: 'home', at: [0, 3], from: ['hover'], text: '40% more damage on the way back.', set: { home: 1.4 } },
      split: { name: 'Split in two', icon: 'split', at: [1, 3], from: ['home', 'big'], text: 'Every boomerang splits in two on the way home, or when it hits a boss.', set: { split: 0.9 }, paint: '#ff6a3a' },
      big: big([2, 3], ['blade'], 25),
      cuts2: { name: 'Cuts', plus: '+1', at: [1, 4], from: ['home', 'big'], text: 'Cuts through one more enemy, both ways.', add: { cuts: 1 } },
    },
  },

  minigun: {
    either: [['hot', 'over']],
    nodes: {
      spin: { name: 'Quick start', icon: 'rapid', at: [1, 0], text: 'Reaches full speed in half the time.', mul: { spin: 0.5 } },
      rate: rate([0, 1], ['spin'], 8),
      dmg: damage([1, 1], ['spin']),
      range: more('Range', 20, ['range'], [2, 1], ['spin'], 'Shots fly 20% further.'),
      big: big([0, 2], ['rate'], 30),
      keep: { name: 'Flywheel', icon: 'keep', at: [1, 2], from: ['dmg'], text: 'Slows down only half as much when you move.', mul: { rest: 2 }, set: { low: 0.7 } },
      dug: { name: 'Dug in', icon: 'armour', at: [0, 3], from: ['big', 'keep'], text: 'You lose a third fewer soldiers while you stand still.', set: { dug: 0.33 } },
      fury: { name: 'Frenzy', icon: 'rapid', at: [1, 3], from: ['keep'], text: 'The more enemies you take down, the faster it shoots, up to 20%.', set: { fury: 0.2 } },
      core: { name: 'Steel core', icon: 'pierce', at: [2, 3], from: ['keep'], text: 'Every third shot goes through the first enemy and hits the next.', set: { core: 0.34 } },
      hot: { name: 'Red hot', icon: 'flame', at: [0, 4], from: ['dug', 'fury'], text: 'At full speed its shots set enemies on fire, and bosses too.', set: { hot: 0.2, heat: 5, burn: 1.5, warm: 0.6, sear: 0.4 }, paint: '#ff4a1f' },
      over: { name: 'Overdrive', icon: 'grow', at: [2, 4], from: ['fury', 'core'], text: 'Keeps getting faster as long as you stand still, up to 40% more.', set: { over: 0.4 }, paint: '#ffc935' },
    },
  },

  rocket: {
    either: [['cluster', 'napalm', 'giant']],
    nodes: {
      dmg: damage([1, 0]),
      speed: { name: 'Fast rockets', icon: 'rapid', at: [0, 1], from: ['dmg'], text: 'Rockets fly 50% faster and 10% further.', mul: { speed: 1.5, range: 1.1 } },
      blast: more('Blast', 10, ['blast'], [1, 1], ['dmg'], 'Every rocket blows a 10% wider hole.'),
      rate: rate([2, 1], ['dmg']),
      shove: { name: 'Big shove', icon: 'push', at: [0, 2], from: ['speed'], text: 'Every blast throws the horde back further.', set: { push: 1.4 } },
      cuts: { name: 'Shrapnel', icon: 'chain', at: [1, 2], from: ['blast'], text: 'Every blast hurts one more enemy in full.', add: { cuts: 1 } },
      seek: { name: 'Seekers', icon: 'aim', at: [2, 2], from: ['rate'], text: 'Rockets steer towards whatever is closest to you.', set: { seek: 7 } },
      rate2: rate([0, 3], ['shove']),
      blast2: more('Blast', 10, ['blast'], [1, 3], ['cuts'], 'Every rocket blows a 10% wider hole.'),
      big: big([2, 3], ['seek'], 35),
      cluster: { name: 'Cluster', icon: 'cluster', at: [0, 4], from: ['rate2', 'blast2'], text: 'Three small bombs fly out of every blast.', set: { cluster: 0.17 }, paint: '#ff6a3a' },
      napalm: { name: 'Napalm', icon: 'flame', at: [1, 4], from: ['blast2'], text: 'The road burns where a rocket hits.', set: { napalm: 0.26 }, paint: '#ff4a1f' },
      giant: { name: 'Giant rocket', icon: 'rocket', at: [2, 4], from: ['blast2', 'big'], text: 'Every sixth rocket is a giant one, with a much bigger blast.', set: { giant: 1.8 }, paint: '#ffc935' },
    },
  },

  flame: {
    either: [['wild', 'road', 'blue']],
    nodes: {
      range: more('Range', 12, ['range'], [1, 0], undefined, 'Flames reach 12% further.'),
      wide: { name: 'Wide flames', icon: 'wide', at: [0, 1], from: ['range'], text: 'Every flame is half as wide again.', mul: { width: 1.5 }, add: { cuts: 0.2 } },
      dmg: damage([2, 1], ['range']),
      fuel: { name: 'Sticky fuel', icon: 'flame', at: [0, 2], from: ['wide'], text: 'Enemies keep burning for two seconds, and bosses too.', set: { heat: 1, burn: 2, sear: 0.08 } },
      rate: rate([1, 2], ['wide', 'dmg']),
      big: big([2, 2], ['dmg'], 35),
      cuts: { name: 'Thick flames', icon: 'chain', at: [0, 3], from: ['fuel'], text: 'Every flame burns through more enemies before it dies.', add: { cuts: 0.7 } },
      shove: { name: 'Backdraught', icon: 'push', at: [1, 3], from: ['rate'], text: 'The flames push the horde back.', set: { shove: 0.6 } },
      range2: more('Range', 12, ['range'], [2, 3], ['big'], 'Flames reach 12% further.'),
      wild: { name: 'Wildfire', icon: 'wild', at: [0, 4], from: ['cuts', 'shove'], text: 'Enemies burn, and whoever dies on fire sets fire to the ones beside them.', set: { wild: 1.1, heat: 1.3, burn: 2.5, sear: 0.14 }, paint: '#ff3a1f' },
      road: { name: 'Burning road', icon: 'road', at: [1, 4], from: ['shove'], text: 'The road in front of you stays on fire.', set: { road: 1.6 }, paint: '#ffa21f' },
      blue: { name: 'Blue flame', icon: 'arc', at: [2, 4], from: ['shove', 'range2'], text: 'A narrow, hotter flame: 15% more damage, and it reaches 15% further.', mul: { dmg: 1.15, range: 1.15, fan: 0.6 }, set: { blue: 1 }, paint: '#4aa8ff' },
    },
  },

  arc: {
    either: [['fork', 'storm', 'over']],
    nodes: {
      range: more('Range', 15, ['range'], [1, 0], undefined, 'Lightning strikes 15% further away.'),
      dmg: damage([2, 0]),
      jump: { name: 'Jumps', plus: '+1', at: [0, 1], from: ['range'], text: 'Lightning jumps to one more enemy.', add: { jumps: 1 } },
      rate: rate([1, 1], ['range', 'dmg']),
      big: big([0, 2], ['jump'], 40),
      wire: { name: 'Conductor', icon: 'arc', at: [1, 2], from: ['jump', 'rate'], text: 'From the last enemy, lightning jumps on to a barrier, a bomb or a boss close by.', set: { wire: 0.5 } },
      stun: { name: 'Stun', icon: 'stun', at: [2, 2], from: ['rate'], text: 'Whoever is struck stands still for a moment.', set: { stun: 0.7, thaw: 1 } },
      gain: { name: 'Build-up', icon: 'grow', at: [0, 3], from: ['big', 'wire'], text: 'Every jump does 6% more damage than the one before it.', set: { gain: 1.06 } },
      jump2: { name: 'Jumps', plus: '+1', at: [1, 3], from: ['wire', 'stun'], text: 'Lightning jumps to one more enemy.', add: { jumps: 1 } },
      fork: { name: 'Fork', icon: 'split', at: [0, 4], from: ['gain', 'jump2'], text: 'Every strike splits in two at the first enemy.', set: { fork: 0.45 }, paint: '#b98cff' },
      storm: { name: 'Storm', icon: 'storm', at: [1, 4], from: ['jump2'], text: 'Every few seconds lightning from the sky strikes where the horde is thickest.', set: { storm: 4 }, paint: '#ffe26a' },
      over: { name: 'Overload', icon: 'chain', at: [2, 4], from: ['jump2'], text: 'The last enemy that is struck blows up.', set: { over: 0.75 }, paint: '#ff7ad0' },
    },
  },

  // ---------------------------------------------------------------- assists
  flare: {
    either: [['napalm', 'wave']],
    nodes: {
      need: ready([1, 0]),
      bombs: { name: 'Bombs', plus: '+3', at: [0, 1], from: ['need'], text: 'Three more bombs, further up the road.', add: { bombs: 3 } },
      daze: { name: 'Knock-out', icon: 'stun', at: [1, 1], from: ['need'], text: 'A direct hit keeps a boss down one and a half seconds longer.', add: { daze: 1.5 } },
      blast: more('Blast', 30, ['blast'], [2, 1], ['need'], 'Every bomb hits a 30% wider area.'),
      sides: { name: 'Wide carpet', icon: 'wide', at: [0, 2], from: ['bombs'], text: 'Bombs fall on the side lanes too, and break the bombs and barriers there.', set: { sides: 1 } },
      buster: { name: 'Buster', icon: 'slayer', at: [1, 2], from: ['daze'], text: 'A direct hit hurts a boss twice as much.', mul: { worth: 2 } },
      need2: ready([2, 2], ['blast']),
      napalm: { name: 'Napalm', icon: 'flame', at: [0, 3], from: ['sides', 'buster'], text: 'The road burns for eight seconds where the bombs fell.', set: { napalm: 8 } },
      wave: { name: 'Second wave', icon: 'again', at: [2, 3], from: ['buster', 'need2'], text: 'The jets turn round and bomb the far end of the road too, or a boss once more.', set: { wave: 0.6 } },
    },
  },

  drop: {
    either: [['medic', 'crate']],
    nodes: {
      men: more('Soldiers', 25, ['men'], [0, 0], undefined, '25% more soldiers with every drop.'),
      need: ready([1, 0]),
      nades: { name: 'Grenades', plus: '+3', at: [2, 0], text: 'They throw three more grenades on the way down.', add: { nades: 3 } },
      men2: more('Soldiers', 25, ['men'], [0, 1], ['men'], '25% more soldiers with every drop.'),
      cover: { name: 'Cover fire', icon: 'rapid', at: [1, 1], from: ['need'], text: 'Your whole squad fires much faster for five seconds after they land.', set: { cover: 5 } },
      blast: more('Blast', 25, ['blast'], [2, 1], ['nades'], 'Every grenade hits a 25% wider area.'),
      stick: { name: 'Sticky', icon: 'slayer', at: [1, 2], from: ['men2', 'cover', 'blast'], text: 'Grenades hurt bosses too.', set: { stick: 0.008 } },
      medic: { name: 'Medics', icon: 'medic', at: [0, 3], from: ['stick'], text: 'For 15 seconds after every drop, half of the soldiers you lose get back on their feet.', set: { medic: 15 } },
      crate: { name: 'Ammo crate', icon: 'chest', at: [2, 3], from: ['stick'], text: 'Every drop brings better ammunition: 4% more damage for the rest of the level.', set: { crate: 0.04 } },
    },
  },

  turret: {
    either: [['twin', 'tracks']],
    nodes: {
      need: ready([1, 0]),
      rate: rate([1, 1], ['need'], 20),
      time: { name: 'Time', plus: '+3 s', at: [0, 2], from: ['rate'], text: 'Stays for three more seconds.', add: { time: 3 } },
      punch: more('Bosses', 30, ['punch'], [1, 2], ['rate'], '30% more damage to bosses, barriers and bombs.'),
      shell: { name: 'Shells', icon: 'cluster', at: [2, 2], from: ['rate'], text: 'Every eighth shot bursts and takes those around it along.', set: { shell: 1.3 } },
      twin: { name: 'Two turrets', icon: 'twin', at: [0, 4], from: ['time', 'bang'], text: 'Sets down two turrets. Each does two thirds of the damage.', set: { twin: 0.66 } },
      bang: { name: 'Big bang', icon: 'chain', at: [1, 3], from: ['punch'], text: 'Blows up when its time is over, and takes everyone near it along. It hurts a boss too.', set: { bang: 5.5 } },
      tracks: { name: 'On tracks', icon: 'tracks', at: [2, 4], from: ['shell', 'bang'], text: 'Drives along in front of your squad and runs over whoever comes close.', set: { tracks: 5 } },
    },
  },

  dome: {
    either: [['mirror', 'guard']],
    nodes: {
      need: ready([1, 0]),
      feed: { name: 'Recharge', icon: 'again', at: [0, 1], from: ['need'], text: 'Kills count towards the next dome while this one is still up.', set: { busy: 0.6 } },
      time: { name: 'Time', plus: '+2 s', at: [2, 1], from: ['need'], text: 'Stays up for two seconds longer.', add: { time: 2 } },
      shock: { name: 'Static', icon: 'arc', at: [0, 2], from: ['feed'], text: 'Lightning strikes whoever comes close to the dome.', set: { shock: 5 } },
      cover: { name: 'Safe aim', icon: 'rapid', at: [2, 2], from: ['time'], text: 'Your squad fires 50% faster while the dome is up.', set: { cover: 1.5 } },
      heal: { name: 'First aid', icon: 'medic', at: [0, 3], from: ['shock'], text: 'Every second under the dome, your squad grows by 2%.', set: { heal: 0.02 } },
      burst: { name: 'Big burst', icon: 'push', at: [2, 3], from: ['cover'], text: 'The burst at the end goes further up the road, and hurts a boss.', set: { burst: 0.05, waves: 13 } },
      mirror: { name: 'Mirror', icon: 'mirror', at: [0, 4], from: ['heal', 'burst'], text: 'Every blow the dome takes from a boss is thrown back at him.', set: { mirror: 0.06 } },
      guard: { name: 'Guardian', icon: 'armour', at: [2, 4], from: ['heal', 'burst'], text: 'Goes up by itself, once it is charged, when a heavy blow is about to land.', set: { guard: 0.08 } },
    },
  },

  roller: {
    either: [['convoy', 'again']],
    nodes: {
      ride: { name: 'Passengers', icon: 'squad', at: [0.5, 0], text: 'Soldiers ride along and jump off at your squad, 8% more every time.', set: { ride: 0.08 } },
      need: ready([1.5, 0]),
      worth: more('Crash', 40, ['worth'], [0.5, 1], ['ride'], 'Running into a boss hurts him 40% more.'),
      far: { name: 'Full tank', icon: 'range', at: [1.5, 1], from: ['need'], text: 'Drives all the way up the road.', set: { go: 56 } },
      daze: { name: 'Knock-out', icon: 'stun', at: [0.5, 2], from: ['worth'], text: 'A boss it runs into stays down one and a half seconds longer.', add: { daze: 1.5 } },
      need2: ready([1.5, 2], ['far']),
      tar: { name: 'Hot tar', icon: 'flame', at: [0.5, 3], from: ['daze', 'need2'], text: 'Leaves a track of tar behind that burns for nine seconds.', set: { tar: 9 } },
      quake: { name: 'Earthquake', icon: 'quake', at: [1.5, 3], from: ['daze', 'need2'], text: 'The ground shakes: until a second after it is gone, the horde does not get anywhere.', set: { quake: 1 } },
      convoy: { name: 'Convoy', icon: 'roller', at: [0.5, 4], from: ['tar', 'quake'], text: 'Two smaller ones drive up the other lanes.', set: { convoy: 0.04 } },
      again: { name: 'Second drive', icon: 'again', at: [1.5, 4], from: ['tar', 'quake'], text: 'Another one follows ten seconds later.', set: { again: 10 } },
    },
  },

  laser: {
    either: [['fan', 'focus']],
    nodes: {
      need: ready([1, 0]),
      time: { name: 'Time', plus: '+1.5 s', at: [1, 1], from: ['need'], text: 'Burns for one and a half seconds longer.', add: { time: 1.5 } },
      long: more('Reach', 40, ['reach'], [0, 2], ['time'], 'Burns 40% further up the road.'),
      cover: { name: 'Follow up', icon: 'rapid', at: [2, 2], from: ['time'], text: 'Your squad fires 35% faster while the beam is on.', set: { cover: 1.35 } },
      big: more('Big targets', 25, ['punch', 'worth'], [1, 2], ['time'], '25% more damage to barriers, bombs and bosses.'),
      glow: { name: 'Afterglow', icon: 'flame', at: [1, 3], from: ['long', 'big', 'cover'], text: 'The road keeps burning where the beam has been.', set: { glow: 4 } },
      fan: { name: 'Three beams', icon: 'wide', at: [0, 4], from: ['glow'], text: 'Two weaker beams, one on each side.', set: { fan: 0.24 } },
      focus: { name: 'Focus', icon: 'grow', at: [2, 4], from: ['glow'], text: 'Gets hotter the longer it burns, and up to 60% stronger.', set: { focus: 0.6 } },
    },
  },
};

// ---------------------------------------------------------------- the rules
export const pointsFor = (kind, xp = 0) => POINTS[kind].filter((need) => xp >= need).length;
// How full the bar to the next point is, or null when there are no more to earn.
export function barFor(save, id, xp = xpOf(save, id)) {
  const steps = POINTS[kindOf(id)], n = pointsFor(kindOf(id), xp), from = n ? steps[n - 1] : 0;
  return n === steps.length || pointsOf(save, id, xp) === ROOM[id] ? null : (xp - from) / (steps[n] - from);
}
export const rivals = (id, node) => (TREES[id].either.find((g) => g.includes(node)) || []).filter((k) => k !== node);

const linked = (n, mine) => !n.from || n.from.some((k) => mine.includes(k));
// Only what still hangs together: walks the tree from its first row.
function held(id, picks) {
  const { nodes } = TREES[id], out = [];
  for (let more = true; more;) {
    more = false;
    for (const k of picks) if (nodes[k] && !out.includes(k) && linked(nodes[k], out) && !rivals(id, k).some((r) => out.includes(r))) { out.push(k); more = true; }
  }
  return out;
}
// The most upgrades you can have at once: goes through every way to choose from the groups.
const ROOM = Object.fromEntries(Object.entries(TREES).map(([id, { nodes, either }]) => {
  const shut = either.reduce((all, g) => all.flatMap((out) => g.map((k) => [...out, ...g.filter((o) => o !== k)])), [[]]);
  return [id, Math.max(...shut.map((out) => held(id, Object.keys(nodes).filter((k) => !out.includes(k))).length))];
}));
// Makes sense of upgrades from a save: no more than there are points for.
export function fit(id, picks, max) {
  const list = held(id, Array.isArray(picks) ? picks : []);
  return held(id, list.slice(0, max));
}
export const take = (id, picks, node) => { const rest = rivals(id, node).reduce((p, r) => (p.includes(r) ? give(id, p, r) : p), picks); return held(id, [...rest, node]); };
export const give = (id, picks, node) => held(id, picks.filter((k) => k !== node));

// mine, open (can be taken now), other (you have its rival instead) or shut
export function stateOf(id, picks, node) {
  if (picks.includes(node)) return 'mine';
  if (!linked(TREES[id].nodes[node], picks)) return 'shut';
  return rivals(id, node).some((k) => picks.includes(k)) ? 'other' : 'open';
}

// The weapon or assist with its upgrades.
export function tune(all, id, picks = []) {
  const out = { ...all[id] };
  for (const k of picks) {
    const n = TREES[id].nodes[k];
    for (const [f, v] of Object.entries(n.mul || {})) out[f] = (out[f] ?? 1) * v;
    for (const [f, v] of Object.entries(n.add || {})) out[f] = (out[f] ?? 0) + v;
    Object.assign(out, n.set);
    if (n.paint) out.paint = n.paint;
  }
  return out;
}
