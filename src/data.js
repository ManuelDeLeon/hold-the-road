// Every number that shapes the game: levels, bosses, weapons and prices.
// Distances are in road units. The squad stands at 0 and the horde comes from ROAD.far.

export const ROAD = {
  half: 5.2,                // half the road's width
  mid: 2.75,                // half the middle lane's width
  lanes: [-3.97, 0, 3.97],  // lane centres: left, middle, right
  edge: 1.95,               // past this, the squad counts as standing in a side lane
  wall: 9,                  // the lane walls and barriers start here
  far: 60,                  // where new things appear
  start: 20,                // where the front rank waits when a level begins
  rows: [-6, 6],            // how far the squad can step back and forward. On a phone the screen ends before -6, and it stops there
};

export const RANK = {
  dx: 0.385, dy: 0.4, cols: 14,  // spacing of the horde
  rush: 2.1,                     // how much faster it runs once it is past the walls
};

export const SQUAD = {
  start: 10,      // soldiers in a new game
  drawn: 80,      // most soldiers shown; past that, each shot hits harder
  shooters: 40,   // most soldiers that fire separate shots
};

// Enemies, by type number.
export const ENEMIES = [
  { name: 'grunt',  hp: 1,   radius: 0.22, cost: 1, coin: 1 },
  { name: 'bearer', hp: 5.5, radius: 0.40, cost: 3, coin: 5 },
  { name: 'wolf',   hp: 1.3, radius: 0.34, cost: 2, coin: 2, pace: 2.5 },      // runs past the others along the walls
  { name: 'keg',    hp: 1.7, radius: 0.30, cost: 5, coin: 3, blast: 1.6 },     // blows up and takes everyone near it along
];

// A bomb that reaches your row takes this share of the squad.
export const BOMB = { hit: 0.2 };

// ---------------------------------------------------------------- weapons
// dmg is per shot. `big` multiplies it against barriers, bombs and bosses. What more they can learn is in trees.js.
export const WEAPONS = {
  rifle: {
    name: 'Rifle', kind: 'bullet', rate: 4, dmg: 1, speed: 44, range: 20, fan: 1.1, big: 1.4,
    text: 'Straight shots with a long reach. Good against barriers and bosses.',
  },
  shotgun: {
    name: 'Shotgun', kind: 'pellet', rate: 1.55, dmg: 0.93, pellets: 5, spread: 0.27, speed: 40, range: 13, big: 0.95,
    text: 'Sprays wide and hits hard up close. Short reach.',
  },
  bouncer: {
    name: 'Bouncing bombs', kind: 'bounce', rate: 0.62, dmg: 3.6, bounces: 4, blast: 1.15, big: 0.5,
    text: 'They hop along the front of the horde and throw it back.',
  },
  boomerang: {
    name: 'Boomerangs', kind: 'boomerang', rate: 0.9, dmg: 1.45, cuts: 5, reach: 17, swing: 1.5, width: 0.4, time: 1.5, big: 4.4,
    text: 'Cut through the horde on the way out and again on the way back.',
  },
  minigun: {
    name: 'Minigun', kind: 'bullet', rate: 10.5, dmg: 0.62, speed: 48, range: 20, fan: 2.4, big: 1.2, spin: 1.3, rest: 1.1, low: 0.5,
    text: 'Spins up while you stand still and slows down when you move.',
  },
  rocket: {
    name: 'Rocket launcher', kind: 'rocket', rate: 0.62, dmg: 3.4, cuts: 4, guns: 14, speed: 24, range: 21, blast: 1.45, big: 2.25,
    text: 'Every rocket blows a hole in the horde and throws back what is left.',
  },
  flame: {
    name: 'Flamethrower', kind: 'flame', rate: 5, dmg: 0.86, cuts: 3.3, guns: 16, speed: 19, range: 11.6, fan: 0.34, width: 0.42, big: 1.7,
    text: 'Burns straight through everything close by. Short reach.',
  },
  arc: {
    name: 'Lightning gun', kind: 'arc', rate: 1.5, dmg: 1.42, jumps: 5, leap: 1.7, guns: 12, range: 15.5, big: 2.35,
    text: 'Strikes at once and jumps from one enemy to the next.',
  },
};
// Most shots a second that are worked out one by one. Past that, each one hits harder instead.
export const MOST = { bullet: 460, pellet: 110, bounce: 60, boomerang: 90, rocket: 26, flame: 130, arc: 34 };

// ---------------------------------------------------------------- permanent upgrades
export const UPGRADES = {
  squad:  { name: 'Squad size', step: 2,    unit: '',  cost: 45, grow: 1.32, max: 40 },
  rate:   { name: 'Fire rate',  step: 0.07, unit: '%', cost: 40, grow: 1.32, max: 40 },
  damage: { name: 'Damage',     step: 0.10, unit: '%', cost: 40, grow: 1.32, max: 40 },
};
export const upgradeCost = (id, level) =>
  Math.round(UPGRADES[id].cost * Math.pow(UPGRADES[id].grow, level) / 5) * 5;

// ---------------------------------------------------------------- boosts, picked during a level
export const BOOSTS = {
  pierce:   { name: 'Piercing shots', text: 'Shots go through the first enemy and hit the next.',
              alt: { bouncer: 'Every bomb bounces one more time.', boomerang: 'Boomerangs cut through more enemies.', rocket: 'Rockets blow bigger holes.', flame: 'Flames burn through more enemies.', arc: 'Lightning jumps one more time.' } },
  rapid:    { name: 'Rapid fire', text: 'The whole squad fires 30% faster.' },
  heavy:    { name: 'Heavy rounds', text: 'Every shot does 35% more damage.' },
  recruits: { name: 'Reinforcements', text: 'Your squad grows by half right now.' },
  gates:    { name: 'Better gates', text: 'Gates give 50% more soldiers.' },
  breaker:  { name: 'Barrier breaker', text: 'Triple damage to barriers and bombs.' },
  frost:    { name: 'Deep freeze', text: 'The horde freezes for 3 seconds, again and again.' },
  chain:    { name: 'Chain reaction', text: 'Some enemies explode when they die.' },
  armour:   { name: 'Body armour', text: 'You lose a third fewer soldiers.' },
  slayer:   { name: 'Boss hunter', text: '60% more damage to the boss.' },
};

// ---------------------------------------------------------------- assists
// Help you can call once kills have charged it. You bring one into a level.
// need: how many kills charge it    busy: how much a kill counts while it is at work, for one that stays long
// cost: its price in coins. The other numbers are what its tree in trees.js can change; assists.js uses them.
//   worth: the share of a boss's health a direct hit takes    daze: how long it keeps him down    punch: damage to big things, next to what your squad does
export const ASSISTS = {
  flare:  { name: 'Airstrike',    need: 240, cost: 300, bombs: 10, blast: 2.7, worth: 0.05, daze: 1.8, text: 'Jets bomb the road ahead. A direct hit knocks a boss down.' },
  drop:   { name: 'Paratroopers', need: 260, cost: 250, men: 1, nades: 6, blast: 2.4, text: 'More soldiers float down and throw grenades. The bigger your squad, the more of them.' },
  turret: { name: 'Gun turret',   need: 200, busy: 0.1, cost: 350, time: 14, rate: 24, range: 22, punch: 0.45, text: 'Stays where you set it down and fires for 14 seconds.' },
  dome:   { name: 'Shield dome',  need: 350, cost: 450, time: 6, waves: 9, text: 'Nothing can hurt your squad for 6 seconds.' },
  roller: { name: 'Steamroller',  need: 320, cost: 600, worth: 0.07, daze: 2, go: 34, text: 'Drives up your lane and flattens the horde, bombs and barriers.' },
  laser:  { name: 'Laser beam',   need: 260, cost: 750, time: 6, wide: 1.1, reach: 36, punch: 2.2, worth: 0.024, text: 'Burns everything in front of you for 6 seconds. Move to steer it.' },
};

// ---------------------------------------------------------------- bosses
// A phase runs its moves in a loop until his health falls to the next phase's `at`. The moves are in boss.js;
// a number after a colon says how many. Shots do little unless he gives you an opening.
//   hw: half his width    aim: seconds of warning    stun, stuck: how long an opening lasts
//   hit: the share of the squad a blow takes if it catches all of it    shield: how fast his shield follows you
//   fast: speeds the phase up    bare: his shield is gone    fire: his sword sets the road alight
//   gift: gates that give back this share of your best squad    off: the parts that break off him
//   shell: how much of a shot gets through while he gives no opening    enter: how he arrives, if he does not drop from the sky
//   snow, block, throat, gun: the health of the things you can shoot, as a share of his own    claws: how far they reach across the road    ram: how much harder his ram hits than his other blows
//   tips: what to say the first time he does something    vents: where steam comes up, as [x, y]    cold: how long a vent rests after it has cracked him    rest: how much his hands feel while they do nothing

export const BOSSES = {
  bull: {
    name: 'The Bull', look: 'bull', size: 1, hw: 1.9, tip: 'He runs at you. Step aside at the last moment, then fire while he is dazed.',
    tips: { crossAim: 'Now he comes from the side. Step forward or back.' },
    aim: 1.2, stun: 2.7, hit: 0.25,
    phases: [
      { moves: ['prowl', 'charge', 'cross', 'stampede'] },
      { at: 0.5, moves: ['ricochet', 'stampede:2', 'cross', 'charge:2'], fast: 1.1, off: ['hornL'] },
    ],
  },
  bull2: {
    name: 'The Iron Bull', look: 'bull', size: 1.12, hw: 2.05, dark: true, tip: 'Only a boulder can stop him. Stand behind one when he charges.',
    aim: 1.1, stun: 2.7, hit: 0.28, rocks: true,
    phases: [
      { moves: ['rocks', 'charge', 'cross', 'stampede', 'charge'] },
      { at: 0.5, moves: ['rocks:3', 'charge', 'ricochet', 'charge', 'cross:2', 'stampede:3'], fast: 1.12, off: ['hornL'] },
    ],
  },
  knight: {
    name: 'The Shield Knight', look: 'knight', size: 1, hw: 2.3, tip: 'His shield follows you. Go one way, then quickly the other, and fire past it.',
    tips: { throwAim: 'He throws it along your row. Step forward or back.', cleaveAim: 'Get back, out of the reach of his sword.', plungeAim: 'Get in close. Only the circle is safe.' },
    aim: 1.2, stuck: 1.8, hit: 0.25, shield: 1.6,
    phases: [
      { moves: ['guard', 'toss', 'slam', 'toss:2'] },
      { at: 0.5, moves: ['cleave', 'storm', 'cleave:3', 'leap', 'wave'], bare: true, off: ['shield'] },
    ],
  },
  knight2: {
    name: 'The Black Knight', look: 'knight', size: 1.1, hw: 2.4, dark: true, tip: 'When he leaps, get out of his shadow. He is open when he lands.',
    tips: { cleaveAim: 'Get back, out of the reach of his sword.', plungeAim: 'Get in close. Only the circle is safe.' },
    aim: 1.1, stuck: 1.7, hit: 0.31, shield: 2.2,
    phases: [
      { moves: ['guard', 'slam:2', 'toss:2', 'leap'] },
      { at: 0.5, moves: ['storm:4', 'cleave:4', 'leap', 'march', 'wave:2'], bare: true, off: ['shield'] },
    ],
  },
  warlord: {
    name: 'The Red Warlord', look: 'warlord', size: 1.32, hw: 2.7, final: true, tip: 'Keep off the burning ground, and fire when he pulls his sword out.',
    aim: 1.15, stuck: 1.7, stun: 2.4, hit: 0.33, shield: 2, bomb: 0.012,
    phases: [
      { moves: ['guard', 'slam', 'toss', 'slam:2'], fire: true },
      { at: 0.68, moves: ['bombs', 'leap', 'cleave', 'storm', 'wave'], bare: true, off: ['shield'], gift: 0.2, say: 'Shoot his bombs. They fly back at him.' },
      { at: 0.34, moves: ['chess:3', 'bombs:3', 'leap', 'cleave:3', 'storm:4', 'wave:2'], bare: true, fast: 1.15, off: ['hornL', 'hornR'], gift: 0.25, say: 'Follow the lightning. It never strikes the same place twice.' },
    ],
  },
  yeti: {
    name: 'The Yeti', look: 'yeti', size: 1.12, hw: 2.1, tip: 'Shoot his snowballs small before they reach you. Hit him hard while he digs for more.',
    tips: { heave: 'Two big ones. They are still small up close to him.' },
    aim: 1.2, stuck: 1.7, stun: 2.6, hit: 0.28, snow: 0.04, claws: 6.3,
    phases: [
      { moves: ['snowballs', 'icicles', 'avalanche'] },
      { at: 0.5, moves: ['whiteout', 'avalanche', 'icicles:5', 'snowballs:3'], fast: 1.06, off: ['hornL'], say: 'When he hides in the snow, look for his eyes and get out of the way.' },
    ],
  },
  yeti2: {
    name: 'The Old Yeti', look: 'yeti', size: 1.22, hw: 2.25, dark: true, tip: 'His claws reach right across the road. Step forward or back, twice.',
    tips: { heave: 'Two big ones. They are still small up close to him.' },
    aim: 1.1, stuck: 1.6, stun: 2.5, hit: 0.31, snow: 0.045, claws: 10.6,
    phases: [
      { moves: ['whiteout:2', 'snowballs:2', 'icicles:5', 'avalanche'] },
      { at: 0.5, moves: ['howl', 'avalanche', 'whiteout:2', 'icicles:5', 'snowballs:3'], fast: 1.08, off: ['hornL', 'hornR'] },
    ],
  },
  witch: {
    name: 'The Ice Witch', look: 'witch', size: 1.05, hw: 1.65, hop: 0.8, tip: 'She freezes half the road at a time. Step forward or back.',
    tips: { ward: 'Her frost stops shots from afar. Step over the line.', split: 'Only the real witch has a shadow. The lane in front of her is safe.' },
    aim: 1.3, stuck: 1.6, stun: 2.3, hit: 0.29, block: 0.03, wave: 'frost',
    phases: [
      { moves: ['halves', 'ward', 'mirror', 'lances'] },
      { at: 0.5, moves: ['halves:4', 'icewall', 'lances:5', 'ward', 'mirror:2', 'wave'], fast: 1.05, off: ['crown'] },
    ],
  },
  witch2: {
    name: 'The Ice Queen', look: 'witch', size: 1.18, hw: 1.75, hop: 0.8, dark: true, tip: 'Keep your eye on the one with the shadow, and stand in front of her.',
    tips: { freeze: 'The whole road freezes. Only the warm circle is safe.' },
    aim: 1.2, stuck: 1.5, stun: 2.2, hit: 0.32, block: 0.035, wave: 'frost',
    phases: [
      { moves: ['mirror', 'freeze', 'icewall', 'lances:5'] },
      { at: 0.5, moves: ['freeze:3', 'mirror:3', 'gust', 'wave:2', 'lances:6'], fast: 1.12, off: ['crown'] },
    ],
  },
  dragon: {
    name: 'The Frost Dragon', look: 'dragon', size: 1.2, hw: 2.7, final: true, enter: 'swoop', tip: 'Shoot his throat while it glows and he chokes on his own breath.',
    aim: 1.15, stuck: 1.7, stun: 2.5, hit: 0.33, throat: 0.03,
    phases: [
      { moves: ['breath', 'dive', 'breath:2', 'dive:2'] },
      { at: 0.68, moves: ['smashIce', 'gust', 'breath', 'howl', 'dive:2'], gift: 0.2, off: ['hornL'], say: 'Keep off the hole. The bridge freezes over again.' },
      { at: 0.34, moves: ['hail:6', 'dive:3', 'smashIce', 'breath:2', 'gust:4'], fast: 1.1, gift: 0.25, off: ['hornR'], say: 'Push against the wind.' },
    ],
  },
  wagon: {
    name: 'The War Machine', look: 'wagon', size: 1, hw: 3.4, enter: 'drive', shell: 0.2, hop: 0, steady: true, tip: 'Break a cannon and its lane is safe. Break all three and his furnace opens.',
    tips: { torch: 'His fire sweeps your whole row. Step forward or back.', rev: 'He is going to ram you. Get back, he does not come all the way down.', barrage: 'Shells, row by row. Step onto the row that has just been hit.' },
    aim: 1.2, stuck: 1.8, stun: 2, hit: 0.34, gun: 0.09,
    phases: [
      { moves: ['volley', 'torch:2', 'ram', 'volley', 'barrage'] },
      { at: 0.5, moves: ['volley:2', 'torch:3', 'mortar:5', 'barrage', 'ram'], fast: 1.08, off: ['stack'] },
    ],
  },
  wagon2: {
    name: 'The Iron Fortress', look: 'wagon', size: 1.04, hw: 3.5, dark: true, enter: 'drive', shell: 0.2, hop: 0, steady: true, shutters: true, tip: 'His cannons can only be hurt while their shutters are open.',
    tips: { rev: 'He is going to ram you. Get back, he does not come all the way down.', barrage: 'Shells, row by row. Step onto the row that has just been hit.', crossfire: 'His mortars cover the lane in between, near or far. Find the place that is left.' },
    aim: 1.15, stuck: 1.8, stun: 2, hit: 0.3, ram: 1.75, gun: 0.075, bomb: 0.018,
    phases: [
      { moves: ['mortar:3', 'volley:2', 'ram', 'crossfire:2'] },
      { at: 0.5, moves: ['mortar:4', 'bombs', 'crossfire:3', 'barrage', 'ram', 'torch'], fast: 1.12, off: ['stack'], say: 'Shoot his bombs. They fly back at him.' },
    ],
  },
  golem: {
    name: 'The Lava Golem', look: 'golem', size: 1.12, hw: 2.1, shell: 0.1, hop: 0.5, tip: 'Nothing gets through his shell. Lead him over a steam vent to crack it.',
    tips: { hunt: 'He keeps his distance. Step back and he comes down the road.' },
    aim: 1.2, stuck: 1.7, stun: 3.3, hit: 0.35, vents: [[-3.2, 8.2], [3.2, 4.4]],
    phases: [
      { moves: ['hunt', 'hurl'] },
      { at: 0.5, moves: ['hunt:5', 'tumble', 'hurl:4'], fast: 1.1 },
    ],
  },
  golem2: {
    name: 'The Obsidian Golem', look: 'golem', size: 1.2, hw: 2.2, dark: true, shell: 0.06, hop: 0.5, tip: 'Watch which vent starts to glow, and lead him over it.',
    aim: 1.1, stuck: 1.6, stun: 3, hit: 0.35, vents: [[-3.3, 7.6], [0, 4.2], [3.3, 6]], cold: 9, march: 'lava',
    phases: [
      { moves: ['hunt', 'tumble', 'hurl:4'] },
      { at: 0.5, moves: ['hunt:5', 'march', 'tumble:3', 'hurl:5'], fast: 1.16 },
    ],
  },
  titan: {
    name: 'The Fire Titan', look: 'titan', size: 1, hw: 2.5, final: true, enter: 'rise', home: 13, high: 6, steady: true, rest: 0.3, tip: 'His hand comes down on you. Get back, and shoot it while it lies there.',
    tips: { swipeAim: 'His hand sweeps your whole row. Step forward or back.', stare: 'His eyes burn along your row, and then back again.' },
    aim: 1.15, stuck: 1.9, stun: 2, hit: 0.38, hail: 'lava', march: 'lava',
    phases: [
      { moves: ['slap', 'swipe', 'fists', 'slap:2'] },
      { at: 0.66, moves: ['glare', 'slap:2', 'hail', 'swipe', 'fists:5'], gift: 0.2, say: 'His hands have grown back. Break them again.' },
      { at: 0.34, moves: ['bow', 'furnaceBreath', 'glare', 'march:4', 'furnaceBreath', 'hail:9'], fast: 1.1, gift: 0.25, say: 'Fire into his mouth while he breathes in. Then get out of the way.' },
    ],
  },
};

// ---------------------------------------------------------------- levels
// hp: a grunt's health at the start and end of the level. It grows by a steady percentage.
// waves: ranks of the horde. cols 0 is a gap; big puts a wall of shield-bearers every so many ranks.
// left / right: what the side lanes carry, from second `t`.
//   vault: a numbered barrier with gates locked behind it
//   gates: a steady stream of small gates. `run` says which kinds, over and over; the letters are in gates.js.
//          `bad` is the share of the squad that a red gate takes. With `turn` 1, its doors start on their other side.
//   bombs: a bomb every so many seconds
// picks: how far through the horde the two boost choices come.
// split: the row between the near and the far half of the road, for a boss who strikes one or the other.
// boss: hp is for a squad of about `squad`; a bigger or smaller one shifts it part of the way.
// pay: coins for the whole horde and for the boss.
// unlock: what beating it for the first time brings. With `weapon` you pick a new one. That is rare on purpose, so that you get to
// know the ones you have: after level 1, after level 3, and then after every fourth. Nobody ends up with all of them.
export const WORLDS = [
  {
    name: 'Storm road', look: 'storm', text: 'Where the horde was first seen.',
    levels: [
      {
        hp: [0.7, 11], speed: 1.15,
        waves: [{ rows: 80, cols: 8 }, { rows: 5, cols: 0 }, { rows: 75, cols: 12 }, { rows: 4, cols: 0 }, { rows: 95, cols: 14 }],
        left:  [{ t: 0, kind: 'vault', hp: 100, val: 5, n: 4 }, { t: 24, kind: 'vault', hp: 300, val: 8, n: 4 }, { t: 48, kind: 'vault', hp: 700, val: 12, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 1 }, { t: 12, kind: 'gates', val: 2, run: '+++++-' }],
        boss: { id: 'bull', hp: 11000, squad: 60 },
        pay: { horde: 90, boss: 60 },
        unlock: { weapon: true },
      },
      {
        hp: [1.1, 157], speed: 1.2, picks: [0.42, 0.72],
        waves: [{ rows: 84, cols: 14, big: 28 }, { rows: 5, cols: 0 }, { rows: 85, cols: 14, big: 21 }, { rows: 4, cols: 0 }, { rows: 98, cols: 14, big: 16 }],
        left:  [{ t: 0, kind: 'vault', hp: 200, val: 9, n: 4 }, { t: 24, kind: 'vault', hp: 700, val: 16, n: 4 }, { t: 48, kind: 'vault', hp: 1800, val: 25, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 1, run: '+++-' }, { t: 12, kind: 'gates', val: 3, run: '++-+--+r' }, { t: 40, kind: 'gates', val: 6, run: '++-+--+-r' }],
        boss: { id: 'knight', hp: 39200, squad: 120 },
        pay: { horde: 130, boss: 80 },
        unlock: { assist: 'flare' },
      },
      {
        hp: [1.5, 58.8], speed: 1.25, picks: [0.42, 0.72],
        waves: [{ rows: 90, cols: 14, big: 30 }, { rows: 5, cols: 0 }, { rows: 90, cols: 14, big: 18 }, { rows: 4, cols: 0 }, { rows: 100, cols: 14, big: 15 }],
        left:  [{ t: 0, kind: 'vault', hp: 350, val: 15, n: 4 }, { t: 17, kind: 'vault', hp: 800, val: 20, n: 4 }, { t: 34, kind: 'vault', hp: 1700, val: 28, n: 4 }, { t: 51, kind: 'vault', hp: 3000, val: 40, n: 4 }],
        right: [{ t: 3, kind: 'bombs', hp: 80, grow: 7, every: 9.5 }],
        boss: { id: 'bull2', hp: 82800, squad: 200 },
        pay: { horde: 180, boss: 110 },
        unlock: { weapon: true },
      },
      {
        hp: [2, 17400], speed: 1.3, picks: [0.42, 0.72],
        waves: [{ rows: 92, cols: 14, big: 23 }, { rows: 5, cols: 0 }, { rows: 94, cols: 14, big: 16 }, { rows: 4, cols: 0 }, { rows: 105, cols: 14, big: 13 }],
        left:  [{ t: 0, kind: 'vault', hp: 555, val: 30, n: 4 }, { t: 20, kind: 'bombs', hp: 400, grow: 3, every: 9, until: 40 }, { t: 40, kind: 'vault', hp: 4444, val: 77, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 9, run: 'o' }, { t: 18, kind: 'gates', val: 16, run: 'oor' }, { t: 42, kind: 'bombs', hp: 700, grow: 3, every: 9.5, until: 60 }, { t: 62, kind: 'gates', val: 24, run: 'oo-' }],
        boss: { id: 'knight2', hp: 150000, squad: 350 },
        pay: { horde: 240, boss: 150 },
        unlock: { coins: 200 },
      },
      {
        hp: [3, 32300], speed: 1.3, picks: [0.4, 0.7],
        waves: [{ rows: 95, cols: 14, big: 19 }, { rows: 5, cols: 0 }, { rows: 96, cols: 14, big: 14 }, { rows: 4, cols: 0 }, { rows: 108, cols: 14, big: 12 }],
        left:  [{ t: 0, kind: 'vault', hp: 999, val: 111, n: 2 }, { t: 22, kind: 'vault', hp: 5555, val: 111, n: 3 }, { t: 46, kind: 'vault', hp: 16666, val: 111, n: 6 }],
        right: [{ t: 0, kind: 'gates', val: 30, run: 'n' }, { t: 14, kind: 'gates', val: 60, run: 'n-o' }, { t: 26, kind: 'bombs', hp: 1500, grow: 4, every: 10, until: 52 }, { t: 54, kind: 'gates', val: 111, run: 'no-r' }],
        boss: { id: 'warlord', hp: 703000, squad: 1000 },
        pay: { horde: 320, boss: 400 },
        unlock: { world: 1 },
      },
    ],
  },
  {
    name: 'Frozen bridge', look: 'frost', text: 'Wolves run ahead of the horde here, and some gates are frozen shut.',
    levels: [
      {
        hp: [2.2, 22500], speed: 1.25, picks: [0.42, 0.72],
        waves: [{ rows: 90, cols: 10, big: 30 }, { rows: 5, cols: 0 }, { rows: 92, cols: 10, big: 22 }, { rows: 4, cols: 0 }, { rows: 104, cols: 10, big: 18 }],
        packs: [{ t: 8, every: 9, n: 6, until: 40 }, { t: 44, every: 7, n: 9 }],
        left:  [{ t: 0, kind: 'vault', hp: 500, val: 20, n: 4 }, { t: 22, kind: 'vault', hp: 1900, val: 33, n: 4 }, { t: 46, kind: 'vault', hp: 6000, val: 55, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 8, run: 'i' }, { t: 14, kind: 'gates', val: 12, run: 'i-i+' }, { t: 42, kind: 'gates', val: 18, run: 'i-ir-' }],
        boss: { id: 'yeti', hp: 356000, squad: 639 },
        pay: { horde: 380, boss: 180 },
        unlock: { coins: 300 },
      },
      {
        hp: [2.4, 53500], speed: 1.28, picks: [0.42, 0.72], split: 1.5,
        waves: [{ rows: 92, cols: 10, big: 28 }, { rows: 5, cols: 0 }, { rows: 94, cols: 10, big: 20 }, { rows: 4, cols: 0 }, { rows: 105, cols: 10, big: 16 }],
        packs: [{ t: 6, every: 8, n: 8, until: 40 }, { t: 42, every: 6, n: 10 }],
        left:  [{ t: 0, kind: 'gates', val: 14, run: '.+.-' }, { t: 14, kind: 'vault', hp: 2200, val: 44, n: 4 }, { t: 42, kind: 'vault', hp: 8000, val: 88, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 6, run: '+-+.+-+.+-+.+-+.+-.O', turn: 1 }, { t: 0.1, kind: 'gates', val: 7, run: '+-.o' }, { t: 26, kind: 'gates', val: 16, run: 'i-.oi-r' }, { t: 60, kind: 'gates', val: 25, run: 'i+-.O-' }],
        boss: { id: 'witch', hp: 533000, squad: 782 },
        pay: { horde: 450, boss: 220 },
        unlock: { weapon: true },
      },
      {
        hp: [2.6, 40600], speed: 1.3, picks: [0.42, 0.72],
        waves: [{ rows: 94, cols: 10, big: 24 }, { rows: 5, cols: 0 }, { rows: 96, cols: 10, big: 18 }, { rows: 4, cols: 0 }, { rows: 108, cols: 10, big: 14 }],
        packs: [{ t: 6, every: 8, n: 8, until: 40 }, { t: 42, every: 5.5, n: 10 }],
        left:  [{ t: 0, kind: 'vault', hp: 700, val: 30, n: 4 }, { t: 20, kind: 'vault', hp: 3000, val: 60, n: 4 }, { t: 44, kind: 'vault', hp: 10000, val: 100, n: 4 }],
        right: [{ t: 3, kind: 'bombs', hp: 700, grow: 3, every: 10, until: 36 }, { t: 38, kind: 'gates', val: 30, run: 'i-oi-r' }],
        boss: { id: 'yeti2', hp: 277000, squad: 786 },
        pay: { horde: 520, boss: 260 },
        unlock: { coins: 500 },
      },
      {
        hp: [2.8, 86500], speed: 1.32, picks: [0.42, 0.72],
        waves: [{ rows: 95, cols: 10, big: 22 }, { rows: 5, cols: 0 }, { rows: 97, cols: 10, big: 16 }, { rows: 4, cols: 0 }, { rows: 108, cols: 10, big: 13 }],
        packs: [{ t: 5, every: 7, n: 8, until: 40 }, { t: 42, every: 5.5, n: 12 }],
        left:  [{ t: 0, kind: 'gates', val: 16, run: 'n' }, { t: 14, kind: 'vault', hp: 2200, val: 66, n: 4 }, { t: 36, kind: 'vault', hp: 10000, val: 111, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 12, run: 'o' }, { t: 14, kind: 'bombs', hp: 1200, grow: 2, every: 10, until: 32 }, { t: 33, kind: 'gates', val: 30, run: 'oi-r' }],
        boss: { id: 'witch2', hp: 613000, squad: 974 },
        pay: { horde: 600, boss: 300 },
        unlock: { coins: 600 },
      },
      {
        hp: [3, 472000], speed: 1.32, picks: [0.4, 0.7],
        waves: [{ rows: 96, cols: 10, big: 19 }, { rows: 5, cols: 0 }, { rows: 98, cols: 10, big: 14 }, { rows: 4, cols: 0 }, { rows: 110, cols: 10, big: 12 }],
        packs: [{ t: 5, every: 7, n: 10, until: 40 }, { t: 42, every: 5, n: 12 }],
        left:  [{ t: 0, kind: 'vault', hp: 1111, val: 99, n: 2 }, { t: 20, kind: 'vault', hp: 8888, val: 111, n: 4 }, { t: 46, kind: 'vault', hp: 33333, val: 222, n: 5 }],
        right: [{ t: 0, kind: 'gates', val: 40, run: 'n' }, { t: 14, kind: 'gates', val: 30, run: 'i-O-' }, { t: 30, kind: 'bombs', hp: 3500, grow: 3, every: 10, until: 54 }, { t: 56, kind: 'gates', val: 120, run: 'n-ir' }],
        boss: { id: 'dragon', hp: 4670000, squad: 2785 },
        pay: { horde: 700, boss: 900 },
        unlock: { world: 2 },
      },
    ],
  },
  {
    name: 'Lava fortress', look: 'lava', text: 'Some of the horde carry powder kegs. Hit one and it takes its neighbours along.',
    levels: [
      {
        hp: [3.4, 177000], speed: 1.3, picks: [0.42, 0.72],
        waves: [{ rows: 94, cols: 14, big: 26, kegs: 6 }, { rows: 5, cols: 0 }, { rows: 96, cols: 14, big: 20, kegs: 5 }, { rows: 4, cols: 0 }, { rows: 106, cols: 14, big: 16, kegs: 4 }],
        left:  [{ t: 0, kind: 'vault', hp: 900, val: 33, n: 4 }, { t: 20, kind: 'vault', hp: 4500, val: 66, n: 4 }, { t: 44, kind: 'vault', hp: 14000, val: 111, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 12, run: '3' }, { t: 18, kind: 'gates', val: 20, run: '3+-' }, { t: 46, kind: 'gates', val: 40, run: '3-+' }],
        boss: { id: 'wagon', hp: 1540000, squad: 1349 },
        pay: { horde: 820, boss: 420 },
        unlock: { weapon: true },
      },
      {
        hp: [3.7, 264000], speed: 1.32, picks: [0.42, 0.72],
        waves: [{ rows: 95, cols: 14, big: 24, kegs: 6 }, { rows: 5, cols: 0 }, { rows: 97, cols: 14, big: 18, kegs: 5 }, { rows: 4, cols: 0 }, { rows: 108, cols: 14, big: 15, kegs: 4 }],
        left:  [{ t: 0, kind: 'gates', val: 20, run: '+-O' }, { t: 15, kind: 'vault', hp: 5000, val: 77, n: 4 }, { t: 38, kind: 'vault', hp: 20000, val: 133, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 14, run: 'n-' }, { t: 14, kind: 'bombs', hp: 1800, grow: 2, every: 10, until: 32 }, { t: 33, kind: 'gates', val: 44, run: 'n-r' }],
        boss: { id: 'golem', hp: 1090000, squad: 1192 },
        pay: { horde: 940, boss: 500 },
        unlock: { coins: 1000 },
      },
      {
        hp: [4, 228000], speed: 1.34, picks: [0.42, 0.72],
        waves: [{ rows: 96, cols: 14, big: 22, kegs: 5 }, { rows: 5, cols: 0 }, { rows: 98, cols: 14, big: 16, kegs: 4 }, { rows: 4, cols: 0 }, { rows: 108, cols: 14, big: 13, kegs: 4 }],
        left:  [{ t: 0, kind: 'vault', hp: 1200, val: 44, n: 4 }, { t: 18, kind: 'gates', val: 36, run: 'O-o' }, { t: 42, kind: 'vault', hp: 24000, val: 150, n: 4 }],
        right: [{ t: 0, kind: 'gates', val: 16, run: '3-' }, { t: 22, kind: 'bombs', hp: 3500, grow: 2, every: 9.5, until: 44 }, { t: 46, kind: 'gates', val: 60, run: '3-n' }],
        boss: { id: 'wagon2', hp: 817000, squad: 1348 },
        pay: { horde: 1080, boss: 600 },
        unlock: { coins: 1200 },
      },
      {
        hp: [4.4, 366000], speed: 1.35, picks: [0.42, 0.72],
        waves: [{ rows: 97, cols: 14, big: 20, kegs: 5 }, { rows: 5, cols: 0 }, { rows: 100, cols: 14, big: 15, kegs: 4 }, { rows: 4, cols: 0 }, { rows: 110, cols: 14, big: 12, kegs: 3 }],
        left:  [{ t: 0, kind: 'gates', val: 24, run: 'o' }, { t: 14, kind: 'vault', hp: 6000, val: 88, n: 4 }, { t: 36, kind: 'vault', hp: 28000, val: 166, n: 4 }],
        right: [{ t: 3, kind: 'bombs', hp: 1500, grow: 3, every: 9.5, until: 22 }, { t: 20, kind: 'gates', val: 40, run: '3-' }, { t: 38, kind: 'gates', val: 70, run: 'n-O' }],
        boss: { id: 'golem2', hp: 2300000, squad: 2658 },
        pay: { horde: 1240, boss: 750 },
        unlock: { coins: 1300 },
      },
      {
        hp: [5, 1730000], speed: 1.35, picks: [0.4, 0.7],
        waves: [{ rows: 98, cols: 14, big: 18, kegs: 5 }, { rows: 5, cols: 0 }, { rows: 102, cols: 14, big: 13, kegs: 4 }, { rows: 4, cols: 0 }, { rows: 112, cols: 14, big: 11, kegs: 3 }],
        left:  [{ t: 0, kind: 'vault', hp: 2222, val: 150, n: 2 }, { t: 20, kind: 'vault', hp: 16666, val: 222, n: 4 }, { t: 48, kind: 'vault', hp: 77777, val: 333, n: 6 }],
        right: [{ t: 0, kind: 'gates', val: 60, run: '3' }, { t: 16, kind: 'gates', val: 90, run: 'n-O' }, { t: 34, kind: 'bombs', hp: 7000, grow: 3, every: 9.5, until: 58 }, { t: 60, kind: 'gates', val: 200, run: '3-nr' }],
        boss: { id: 'titan', hp: 7790000, squad: 5441 },
        pay: { horde: 1500, boss: 2500 },
        unlock: { end: true, weapon: true },
      },
    ],
  },
];

// Someone who replays a world outgrows the next one. So a squad that comes to a level of World 2 or 3 for the first time
// with more upgrades than usual meets a horde and a boss that are tougher to match. It is settled on that first visit:
// whatever you buy after a loss helps in full.
// ARRIVE: the usual upgrades on arrival, as [squad size, fire rate and damage]. The bot measures them.
export const ARRIVE = [[0, 0], [0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [7, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 11], [12, 12], [12, 13], [13, 14]];
const strength = (squad, rate, damage) =>
  Math.pow(SQUAD.start + UPGRADES.squad.step * squad, 0.35) * (1 + UPGRADES.rate.step * rate) * (1 + UPGRADES.damage.step * damage);
export function foeFor(i, up) {
  if (i < WORLDS[0].levels.length) return 1;
  const [squad, other] = ARRIVE[i], over = strength(up.squad, up.rate, up.damage) / strength(squad, other, other);
  return Math.min(5, Math.max(1, Math.pow(over / 1.06, 0.9)));
}
// The same for each point you took instead of a new weapon, but that costs you less than half of what the point brings. It goes
// by the weapon you bring along, so after a loss you can change to one without such points and don't pay for them.
export const foeBy = (i, extra = 0) => (i < WORLDS[0].levels.length ? 1 : 1 + 0.045 * extra);

export const LEVELS = WORLDS.flatMap((w, world) => w.levels.map((l) => ({ ...l, world }))).map((l, i) => ({ ...l, number: i + 1 }));
