// Every screen and button. It shows what main.js tells it to and calls back into the game.
import { icon } from './icons.js';
import { el, button, press, named, coins, num, pct } from './dom.js';
import { itemOf, openTree, points, xpBar } from './uitree.js';
import { WEAPONS, UPGRADES, BOOSTS, ASSISTS, BOSSES, WORLDS, LEVELS, upgradeCost } from './data.js';
import { par, pointsFor, pointsOf, toSpend, behind, hasRoom } from './trees.js';
import { others, owed, nextWeapon } from './save.js';

// How the weapons you can choose from are set out, by how many there are.
const RACKS = { 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [2, 3, 2] };

export class UI {
  constructor(root, game) {
    this.root = root;
    this.g = game;
    this.base = el('div', 'layer');
    this.top = el('div', 'layer');
    this.last = {};
  }

  mount() { this.root.replaceChildren(this.base, this.top); }
  over(node, focus) {
    this.top.replaceChildren(...(node ? [node] : []));
    if (focus) focus.focus({ preventScroll: true });
  }
  get covered() { return this.top.childElementCount > 0; }

  // ------------------------------------------------------------ home
  home() {
    const g = this.g, s = g.save.data, level = LEVELS[g.level], boss = BOSSES[level.boss.id];

    // Each world is a stretch of five levels. Its tab opens the furthest one you have reached there.
    const worlds = WORLDS.map((w, i) => {
      const first = LEVELS.findIndex((l) => l.world === i), last = first + w.levels.length - 1, open = s.beaten >= first, done = s.beaten > last, here = i === level.world;
      const b = button(`world ${w.look}${here ? ' here' : ''}${open ? '' : ' shut'}`, () => { if (!open) this.refuse(b); else if (!here) g.choose(Math.min(s.beaten, last)); },
        !open ? icon('lock') : done ? icon('check') : null, el('span', '', w.name));
      if (!open) b.setAttribute('aria-disabled', 'true');
      if (here) b.setAttribute('aria-current', 'true');
      return named(b, `${w.name}${done ? ', cleared' : open ? '' : `, locked. Beat level ${first} to get there`}`);
    });

    const plates = LEVELS.map((l, i) => {
      if (l.world !== level.world) return null;
      const done = i < s.beaten, open = i <= s.beaten, final = BOSSES[l.boss.id].final;
      const b = button(`plate${done ? ' done' : ''}${open ? '' : ' shut'}${i === g.level ? ' here' : ''}${final ? ' final' : ''}`, () => open && g.choose(i),
        open ? el('span', 'plate-n', String(l.number)) : icon('lock'), done ? el('span', 'tick', icon('check')) : null);
      if (!open) b.setAttribute('aria-disabled', 'true');
      if (i === g.level) b.setAttribute('aria-current', 'true');
      return named(b, `Level ${l.number}${done ? ', cleared' : open ? '' : ', locked'}`);
    }).filter(Boolean);

    const shop = Object.keys(UPGRADES).map((id) => {
      const u = UPGRADES[id], lv = s.up[id], cost = upgradeCost(id, lv), full = lv >= u.max, can = !full && s.coins >= cost;
      const step = u.unit ? Math.round(u.step * 100) + u.unit : u.step;
      const b = button(`gate${can ? '' : ' poor'}`, () => g.buy(id, b),
        el('span', 'gate-name', u.name), el('span', 'gate-n', full ? 'Full' : '+' + step), full ? null : el('span', 'gate-cost', coins(cost)));
      if (!can) b.setAttribute('aria-disabled', 'true');
      return named(b, full ? `${u.name}, fully upgraded` : `${u.name} +${step}, costs ${num(cost)} coins${can ? '' : ', not enough coins'}`);
    });

    this.play = button('barrier', () => g.play(),
      el('span', 'half left'), el('span', 'half right'), el('span', 'barrier-t', `Play level ${level.number}`));

    const page = el('main', 'home',
      el('header', 'bar',
        el('div', 'brand', el('h1', 'title', 'Hold the Road')),
        s.earned > 0 ? coins(s.coins) : null,
        named(button('square', () => this.settings(), icon('gear')), 'Settings')),
      el('nav', '', el('div', 'worlds', ...worlds), el('div', 'levels', ...plates)),
      el('p', 'foe', icon('slayer'), `Boss: ${boss.name}`),
      el('div', 'gap'),
      this.foot = el('div', 'foot', this.loadout(() => g.view.raise(this.home())), s.earned > 0 ? el('div', 'shop', ...shop) : null, this.play));
    page.querySelector('nav').setAttribute('aria-label', 'Levels');
    this.base.replaceChildren(page);
    this.over(null);
    return this.foot;
  }

  soundButton() {
    const g = this.g, off = g.save.data.mute;
    const b = button('square', () => { g.toggleSound(); b.replaceWith(this.soundButton()); }, icon(off ? 'muted' : 'sound'));
    return named(b, off ? 'Turn sound on' : 'Turn sound off');
  }

  // ------------------------------------------------------------ settings
  settings() {
    const g = this.g, s = g.save.data;
    const sound = button('row', () => { g.toggleSound(); show(); });
    const show = () => {
      sound.replaceChildren(icon(s.mute ? 'muted' : 'sound'), el('span', 'row-t', el('strong', '', 'Sound'), el('span', '', 'Music and effects')), el('span', 'switch'));
      sound.setAttribute('aria-checked', String(!s.mute));
    };
    sound.setAttribute('role', 'switch');
    show();
    const rows = [sound];
    if (s.earned || s.beaten) rows.push(button('row', () => this.confirmReset(), icon('again'), el('span', 'row-t', el('strong', '', 'Reset progress'), el('span', '', 'Start again from level 1'))));
    this.over(this.sheet('Settings', rows, [button('plain', () => this.over(null), 'Close')]), sound);
  }

  // Says what there is to lose. The button that keeps it comes first, so that tapping twice by mistake changes nothing.
  confirmReset() {
    const g = this.g, s = g.save.data, keep = button('go', () => this.over(null), 'Keep my progress');
    const lose = [
      ['check', s.beaten, 'level beaten', 'levels beaten'],
      ['coin', s.coins, 'coin', 'coins'],
      ['damage', Object.values(s.up).reduce((a, b) => a + b, 0), 'upgrade', 'upgrades'],
      ['shotgun', s.weapons.length - 1, 'weapon', 'weapons'],
      ['call', s.heroes.length, 'assist', 'assists'],
      ['tree', [...s.weapons, ...s.heroes].reduce((n, id) => n + pointsOf(s, id), 0), 'upgrade point', 'upgrade points'],
    ].filter(([, n]) => n > 0).map(([ico, n, one, more]) => el('li', '', icon(ico), `${num(n)} ${n === 1 ? one : more}`));
    this.over(this.sheet('Reset your progress?', [
      el('p', '', 'You go back to level 1 and lose everything you have won:'),
      el('ul', 'lose', ...lose),
      el('p', '', 'This can\u2019t be undone, and it also resets the game on your other devices.'),
    ], [keep, button('plain danger', () => g.reset(), 'Reset progress')], 'lost'), keep);
  }

  // What you take along: shown on the home screen and after a defeat. `back` returns to where it was opened, and `grown` is
  // what the last run added.
  loadout(back, grown = []) {
    const s = this.g.save.data;
    if (!s.beaten && !pointsOf(s, s.weapon)) return null;
    const slot = (id, change, what) => {
      const { name } = itemOf(id), n = toSpend(s, id);
      return el('div', 'slot',
        el('div', 'slot-t', icon(id), el('strong', '', name)),
        xpBar(s, id, grown.find((x) => x.id === id)?.was),
        el('div', 'slot-b',
          named(button('', change, 'Change'), `Change ${what}. You have the ${name.toLowerCase()}`),
          named(button(`up${n ? ' due' : ''}${n && !s.seen.tree ? ' new' : ''}`, () => openTree(this, id, back), 'Upgrade', n ? el('b', '', String(n)) : null), `Upgrade the ${name.toLowerCase()}${n ? `, ${points(n)} to spend` : ''}`)));
    };
    return el('div', 'loadout',
      slot(s.weapon, () => this.weapons(back), 'weapon'),
      s.hero ? slot(s.hero, () => this.assists(back), 'assist') : el('div', 'slot', el('div', 'slot-t', icon('call'), el('strong', '', 'No assist yet')), el('div', 'slot-b', button('', () => this.assists(back), 'Choose one'))));
  }

  // What a level has brought the weapon and the assist that were in it.
  growth(grown, level) {
    const s = this.g.save.data;
    return el('div', 'loadout grown', ...grown.map(({ id, was, points: n, caught }) => el('div', 'slot',
      el('div', 'slot-t', icon(id), el('strong', '', itemOf(id).name), n ? el('span', 'due', `+${points(n)}`) : null), xpBar(s, id, was), caught ? el('div', 'slot-n', `Caught up with level ${level}`) : null)));
  }

  // Says that something has fewer points than usual for where you are.
  lag(id) {
    const s = this.g.save.data, n = behind(s, id);
    return n ? el('span', 'lag', `Behind: ${pointsOf(s, id)} of ${points(n)}`) : null;
  }

  // Beside a weapon or an assist you own is the way to its upgrades.
  pair(row, id, back) {
    const s = this.g.save.data, n = toSpend(s, id), name = itemOf(id).name.toLowerCase();
    return el('div', 'pair', row, named(button(`tree-b${n && (id === s.weapon || id === s.hero) ? ' due' : ''}`, () => openTree(this, id, back), icon('tree'), n ? el('b', '', String(n)) : null), `Upgrade the ${name}${n ? `, ${points(n)} to spend` : ''}`));
  }

  // Not enough coins, or already full.
  refuse(b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }

  weapons(back) {
    const g = this.g, s = g.save.data, left = others(s), next = nextWeapon(s), late = s.weapons.some((id) => behind(s, id));
    let first = null;
    const rows = Object.keys(WEAPONS).filter((id) => !left.includes(id)).map((id) => {
      const w = WEAPONS[id], using = s.weapon === id;
      const b = button(`row${using ? ' using' : ''}`, () => { g.equip(id); back(); },
        icon(id), el('span', 'row-t', el('strong', '', w.name), el('span', '', w.text), this.lag(id)),
        using ? el('span', 'tick', icon('check')) : null);
      if (using) { b.setAttribute('aria-pressed', 'true'); first = b; }
      return this.pair(b, id, () => this.weapons(back));
    });
    if (next) rows.push(el('p', 'next', `Beat level ${next} and pick one of these${s.weapons.length > 1 ? ', or a point for the one you use' : ''}:`),
      ...left.map((id) => el('div', 'row shut', icon(id), el('span', 'row-t', el('strong', '', WEAPONS[id].name), el('span', '', WEAPONS[id].text)))));
    this.list('Pick a weapon', late ? el('p', '', `Beat level ${s.beaten} with one that has fallen behind, and it catches up.`) : null, rows, back, first);
  }

  // Some levels let you pick a new weapon. That has to be done before the game goes on, so it is never forgotten.
  newWeapon() {
    const g = this.g, s = g.save.data, ids = others(s), next = nextWeapon(s), home = () => (owed(s) ? this.newWeapon() : g.view.raise(this.home()));
    const about = el('p', 'about', 'Tap a weapon to see what it does.');
    let on = null;
    const racks = [], rack = (id, text, ...words) => {
      const b = button('rack', () => {
        if (!text) return this.refuse(b);
        on = id;
        racks.forEach((r) => { r.classList.toggle('on', r === b); r.setAttribute('aria-pressed', String(r === b)); });
        about.textContent = text;
        for (const t of take) { t.classList.remove('poor'); t.removeAttribute('aria-disabled'); }
        g.sound.play('tap', 0.5);
      }, icon(id), el('span', '', ...words));
      b.setAttribute('aria-pressed', 'false');
      racks.push(b);
      return b;
    };
    const shelves = RACKS[ids.length].map((n) => el('div', 'racks-r', ...ids.splice(0, n).map((id) => rack(id, WEAPONS[id].text, WEAPONS[id].name))));
    // From the second time on there is something else to pick: one more point for the weapon you use, if its tree has room for it.
    let stay = null;
    if (s.weapons.length > 1) {
      const room = hasRoom(s, s.weapon);
      stay = rack(s.weapon, room && 'One more upgrade, on top of those you earn by playing.', el('b', '', `1 more point for your ${WEAPONS[s.weapon].name.toLowerCase()}`), room ? 'Instead of a new weapon' : 'There is no upgrade left for it to buy');
      stay.classList.add('stay');
      if (!room) { stay.classList.add('poor'); stay.setAttribute('aria-disabled', 'true'); }
    }
    // Either way there are points to spend, so the tree opens when you want to use it right away.
    const take = [['go', 'Take and use it', () => { g.equip(on); openTree(this, on, home); }], ['plain', 'Take it for later', () => g.home()]].map(([cls, text, then]) => {
      const b = button(`${cls} poor`, () => { if (!on) return this.refuse(b); g.award(on); then(); }, text);
      b.setAttribute('aria-disabled', 'true');
      return b;
    });
    about.setAttribute('aria-live', 'polite');
    const page = this.sheet('Pick your new weapon', [
      el('p', '', `It comes with ${points(pointsFor('weapon', par('weapon', s.beaten)))} to spend.${next ? ` You pick another after level ${next}.` : ''}`),
      el('div', 'racks', ...shelves), ...(stay ? [stay] : []), about], take, 'choice'), box = page.firstChild;
    box.tabIndex = -1;
    this.over(page, box);
  }

  // Assists you own can be picked, and the others are for sale.
  assists(back) {
    const g = this.g, s = g.save.data, n = pointsFor('assist', par('assist', s.beaten)), late = s.heroes.some((id) => behind(s, id));
    let first = null;
    const rows = Object.entries(ASSISTS).map(([id, a]) => {
      const have = s.heroes.includes(id), using = s.hero === id, can = have || s.coins >= a.cost;
      const b = button(`row${using ? ' using' : ''}${can ? '' : ' poor'}`, () => { if (have) { g.bring(id); back(); } else if (g.hire(id, b)) { if (n) openTree(this, id, back); else back(); } },
        icon(id), el('span', 'row-t', el('strong', '', a.name), el('span', '', a.text), have ? this.lag(id) : n ? el('span', 'lag', `Comes with ${points(n)}`) : null),
        using ? el('span', 'tick', icon('check')) : have ? null : el('span', 'price', coins(a.cost)));
      if (!can) b.setAttribute('aria-disabled', 'true');
      if (!have) named(b, `${a.name}. ${a.text} Buy for ${num(a.cost)} coins${can ? '' : ', not enough coins'}`);
      if (using) { b.setAttribute('aria-pressed', 'true'); first = b; }
      return have ? this.pair(b, id, () => this.assists(back)) : b;
    });
    this.list('Pick an assist', el('p', '', `Kills charge it. When its button lights up, tap to call it in.${late ? ` Beat level ${s.beaten} with one that has fallen behind, and it catches up.` : ''}`), rows, back, first).querySelector('h2').append(coins(s.coins));
  }

  // A sheet whose rows scroll while its title and Close button stay where they are.
  list(title, intro, rows, back, first) {
    const page = this.sheet(title, [...(intro ? [intro] : []), el('div', 'rows', ...rows)], [button('plain', back, 'Close')], 'list');
    this.over(page, first);
    first?.scrollIntoView({ block: 'nearest' });
    return page;
  }

  sheet(title, body, actions = [], cls = '') {
    const d = el('div', `sheet ${cls}`, el('h2', '', title), ...body, actions.length ? el('div', 'actions', ...actions) : null);
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', title);
    return el('div', 'dim', d);
  }

  // ------------------------------------------------------------ playing
  hud() {
    const g = this.g, boss = BOSSES[LEVELS[g.level].boss.id];
    this.last = {};
    this.fill = el('div', 'fill');
    this.track = el('div', 'track', this.fill, ...(boss.phases.slice(1).map((p) => { const n = el('i', 'notch'); n.style.left = pct(p.at); return n; })), el('span', 'track-t', boss.name));
    this.track.setAttribute('role', 'progressbar');
    this.track.setAttribute('aria-label', `Way to ${boss.name}`);
    this.money = el('span', '', '0');
    this.chips = el('div', 'chips');
    this.note = el('div', 'note');
    this.note.setAttribute('aria-live', 'polite');
    this.heroB = this.box = null;
    const a = g.sim.assist;
    if (a) this.heroB = named(press('hero', () => g.useAssist(), g, icon(g.sim.kit.hero), el('span', 'hero-t', a.name)), a.name);
    this.base.replaceChildren(el('div', 'hud',
      el('div', 'bar', named(press('square', () => g.pause(), null, icon('pause')), 'Pause'), this.track, el('span', 'coins', icon('coin'), this.money)),
      this.chips, this.note, el('div', 'gap'), this.heroB));
    this.over(null);
  }

  // Called every frame, so it only touches what changed.
  update(sim) {
    const L = this.last, b = sim.boss, p = Math.round((b ? b.hp / b.max : sim.way) * 400) / 400, c = Math.floor(sim.coins);
    if (!!b !== L.boss) { L.boss = !!b; this.track.classList.toggle('boss', !!b); if (b) this.track.setAttribute('aria-label', `${b.cfg.name}, health`); }
    if (p !== L.p) { L.p = p; this.fill.style.transform = `scaleX(${p})`; this.track.setAttribute('aria-valuenow', Math.round(p * 100)); }
    if (c !== L.c) { L.c = c; this.money.textContent = num(c); }
    if (sim.taken.length !== L.taken) { L.taken = sim.taken.length; this.chips.replaceChildren(...sim.taken.map((id) => named(el('span', 'chip', icon(id)), BOOSTS[id].name))); }
    if (this.heroB) {
      const f = Math.floor((sim.charge / sim.assist.need) * 100);
      if (f !== L.f) { L.f = f; this.heroB.style.setProperty('--c', f + '%'); this.heroB.classList.toggle('ready', f >= 100); this.heroB.setAttribute('aria-disabled', f < 100); }
      // When the squad steps back as far as the button, you see it through the button.
      const r = (this.box ??= this.heroB.getBoundingClientRect()), v = this.g.view, at = v.project(sim.x, sim.y), over = Math.abs(r.x + r.width / 2 - at.x) < r.width / 2 + sim.radius * v.unit * 0.8 && Math.abs(r.y + r.height / 2 - at.y) < r.height / 2 + sim.radius * v.riseAt(sim.y) * 0.65;
      if (over !== L.over) { L.over = over; this.heroB.classList.toggle('over', over); }
    }
  }

  get playing() { return this.base.firstChild?.className === 'hud'; }
  say(text, ico, title) {
    if (!this.playing) return;
    this.note.replaceChildren(el('div', `say${title ? ' loud' : ''}`, ico ? icon(ico) : null, title ? el('strong', '', title) : null, text ? el('span', '', text) : null));
  }
  hush() { this.note?.replaceChildren(); }

  pick(offer, kind, choose) {
    const from = performance.now();
    const cards = offer.map((id) => {
      const b = BOOSTS[id];
      return button('boost', () => { if (performance.now() - from > 350) choose(id); },
        icon(id), el('span', 'row-t', el('strong', '', b.name), el('span', '', b.alt?.[kind] || b.text)));
    });
    this.over(el('div', 'dim mid', el('div', 'pick', el('h2', '', 'Choose a boost'), ...cards)), cards[0]);
  }

  paused() {
    const g = this.g, go = button('go', () => g.resume(), 'Resume');
    this.over(this.sheet('Paused', [], [go, button('plain', () => g.restart(), 'Start over'), button('plain', () => g.leave(), 'Leave level'), el('div', 'sound-row', this.soundButton(), el('claude-share'), el('claude-comment'))]), go);     // the last two show up on claude.ai only
  }

  // ------------------------------------------------------------ the end of a level
  result(r) {
    const g = this.g, boss = BOSSES[r.level.boss.id], n = r.level.number;
    const body = [], actions = [];
    const total = el('span', '', '0');
    const pay = named(el('div', 'pay', icon('coin'), total), `${num(r.coins)} coins earned`);
    let title;
    if (r.won) {
      title = r.unlock?.end ? 'You held the road' : r.unlock?.world ? `${WORLDS[r.level.world].name} cleared` : `Level ${n} cleared`;
      body.push(el('p', '', `${boss.name} is down. ${r.left === 1 ? 'One soldier' : num(r.left) + ' soldiers'} left standing.`), pay, this.growth(r.grown, n));
      const u = r.unlock;
      if (u?.assist) { const a = ASSISTS[u.assist]; body.push(this.loot(u.assist, a.name, `${a.text} Kills charge it. Tap its button to call it in.`, 'New assist')); }
      if (u?.back) body.push(this.loot('chest', `${num(u.coins)} coins`, `This level brings the ${ASSISTS[u.back].name.toLowerCase()}. You had already bought it, so you get your coins back.`, 'Refund'));
      else if (u?.coins) body.push(this.loot('chest', `${num(u.coins)} coins`, 'Loot from the fight, already in your purse.', 'Bonus'));
      if (u?.world) body.push(this.loot('road', WORLDS[u.world].name, WORLDS[u.world].text, 'New world'));
      if (u?.end) body.push(this.loot('slayer', 'All 15 levels beaten', 'Every road stays open. Go back with another weapon whenever you like.'));
      actions.push(button('go', () => g.home(), owed(g.save.data) ? 'Pick your new weapon' : 'Continue'));
    } else {
      title = r.why === 'boss' ? `${boss.name} crushed your squad` : r.why === 'bomb' ? 'A bomb finished your squad' : 'The horde broke through';
      body.push(el('p', '', r.boss ? `${boss.name} had ${Math.max(1, Math.ceil(r.boss * 100))}% health left.` : `You made it ${pct(r.progress)} of the way to ${boss.name}.`), pay);
      if (r.tip) body.push(el('p', 'tip', r.tip));
      // Another weapon may do better, so it can be changed right here.
      const kit = el('div', 'kit'), show = (grown) => kit.replaceChildren(...[this.loadout(() => { show(); this.over(page, actions[0]); }, grown)].filter(Boolean));
      show(r.grown);
      if (kit.firstChild) body.push(kit);
      const again = (cls) => button(cls, () => g.restart(), 'Try again');
      if (r.canBuy) actions.push(button('go', () => g.home(), 'Upgrade your squad'), again('plain'));
      else actions.push(again('go'), button('plain', () => g.home(), 'Back to levels'));
    }
    const page = this.sheet(title, body, actions, r.won ? 'won' : 'lost');
    this.over(page, actions[0]);
    this.count(total, r.coins);
  }

  // Something you have won, on the screen at the end of a level.
  loot(ico, name, text, kind) {
    return el('div', 'loot', icon(ico), el('div', 'row-t', kind ? el('span', 'kind', kind) : null, el('strong', '', name), el('span', '', text)));
  }

  count(node, to) {
    const t0 = performance.now(), dur = this.g.calm ? 1 : 700;
    const run = (t) => {
      const f = Math.min(1, Math.max(0, (t - t0) / dur));
      node.textContent = '+' + num(to * (1 - (1 - f) * (1 - f)));
      if (f < 1 && node.isConnected) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }

  fatal(title, text) {
    this.root.replaceChildren(el('div', 'boot', el('h1', 'title', title), el('p', '', text)));
  }
}
