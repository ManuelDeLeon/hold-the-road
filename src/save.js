// Progress. It is always kept in this browser. On a claude.ai link it is also stored for the signed-in
// player, so it follows them to other devices.
import { WEAPONS, ASSISTS, UPGRADES, LEVELS } from './data.js';
import { TREES, fit, par, kindOf, pointsOf, hasRoom } from './trees.js';

const KEY = 'hold-the-road.save.v1';
// `heroes` and `hero` are the assists you own and the one you bring. The names come from the first version.
// `foe` is how much tougher than usual the next level is for you. It is 0 until you have been there.
// `start` counts how often you have gone back to the very beginning.
// `xp` is what each weapon and assist has earned, and `picks` what you took from its tree. Once you have been in a tree it has
// a list here, even if that is empty. `extra` counts the points a weapon got because you took them instead of a new weapon.
const fresh = () => ({ v: 3, start: 0, rev: 0, coins: 0, earned: 0, up: { squad: 0, rate: 0, damage: 0 }, beaten: 0, foe: 0, weapons: ['rifle'], weapon: 'rifle', heroes: [], hero: null, xp: {}, extra: {}, picks: {}, mute: false, seen: {} });

// Some levels let you pick a new weapon. Which ones you don't have, how many times you still have to pick, and which level lets
// you pick next after those, or 0 if that was the last. Only the number of picks counts, so whoever has one more than usual
// waits until the others have caught up.
const given = (beaten) => LEVELS.slice(0, beaten).filter((l) => l.unlock.weapon).length;
const picked = (s) => s.weapons.length - 1 + Object.values(s.extra).reduce((a, b) => a + b, 0);
export const others = (s) => Object.keys(WEAPONS).filter((id) => !s.weapons.includes(id));
export const owed = (s) => Math.max(0, given(s.beaten) - picked(s));
export const nextWeapon = (s) => LEVELS.findIndex((_, i) => given(i + 1) > picked(s) + owed(s)) + 1;
// Instead of a new weapon you can take one more point for the one you use. The first time you can't, so that everyone has
// another weapon to change to.
export const canStay = (s) => s.weapons.length > 1 && hasRoom(s, s.weapon);

// Until version 2 you could not choose: each of these came with a certain level.
const CAME = { shotgun: 1, bouncer: 2, boomerang: 4, minigun: 6, rocket: 7, flame: 11, arc: 12 };

// Saves can be old, edited or damaged, so keep only what makes sense.
export function clean(raw) {
  const s = fresh();
  if (!raw || typeof raw !== 'object') return s;
  const num = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);
  s.start = num(raw.start, 1e6);
  s.rev = num(raw.rev, 1e12);
  s.coins = num(raw.coins, 1e9);
  s.earned = Math.max(s.coins, num(raw.earned, 1e9));
  for (const k of Object.keys(UPGRADES)) s.up[k] = num(raw.up?.[k], UPGRADES[k].max);
  s.beaten = num(raw.beaten, LEVELS.length);
  s.foe = raw.foe >= 1 ? Math.min(5, +raw.foe) : 0;
  s.weapons = Object.keys(WEAPONS).filter((id) => id === 'rifle' || raw.weapons?.includes?.(id));
  s.heroes = Object.keys(ASSISTS).filter((id) => raw.heroes?.includes?.(id));
  // Until version 3 the airstrike came a level later. Whoever bought it just before that gets the coins back.
  if (!(raw.v >= 3) && s.beaten === 2 && s.heroes.includes('flare')) s.coins += ASSISTS.flare.cost;
  const old = !(raw.v >= 2);
  if (old) for (const id in CAME) if (CAME[id] <= s.beaten && !s.weapons.includes(id)) s.weapons.push(id);
  for (const { unlock: u } of LEVELS.slice(0, s.beaten)) if (u.assist && !s.heroes.includes(u.assist)) s.heroes.push(u.assist);
  s.weapon = s.weapons.includes(raw.weapon) ? raw.weapon : 'rifle';
  s.hero = s.heroes.includes(raw.hero) ? raw.hero : s.heroes[0] ?? null;
  const xp = raw.xp && typeof raw.xp === 'object' ? raw.xp : null;
  for (const id of Object.keys(TREES)) if (xp?.[id] > 0) s.xp[id] = num(xp[id], 1e6);
  for (const id of s.weapons) if (raw.extra?.[id] > 0) s.extra[id] = num(raw.extra[id], LEVELS.length);
  // Back then everything you owned grew by 6 with every level, so that much stays yours. A weapon also gets par for the level it
  // came with, as it would now. In a save from before there were trees, what you use gets par for all levels behind you.
  if (old) for (const id of [...s.weapons, ...s.heroes]) {
    const level = !xp && (id === s.weapon || id === s.hero) ? s.beaten : CAME[id] <= s.beaten ? CAME[id] : 0;
    const least = Math.max(6 * s.beaten, par(kindOf(id), level));
    if (least > (s.xp[id] || 0)) s.xp[id] = least;
  }
  for (const id of Object.keys(TREES)) if (Array.isArray(raw.picks?.[id])) s.picks[id] = fit(id, raw.picks[id], pointsOf(s, id));
  s.mute = !!raw.mute;
  for (const k of Object.keys(raw.seen || {}).slice(0, 40)) s.seen[k] = true;
  return s;
}

// After a reset, only the new game counts. Within one game `earned` only ever grows, so of two saves the one with more is
// further along. `rev` counts every change and settles a tie, such as an upgrade bought on another device.
const ahead = (a, b) => (a.start !== b.start ? a.start > b.start : a.earned > b.earned || (a.earned === b.earned && a.rev > b.rev));

// What was won on either device stays won, whichever save is ahead. True if `a` gained something from `b`.
function join(a, b) {
  if (a.start !== b.start) return false;
  const won = () => JSON.stringify([a.beaten, a.foe, a.weapons, a.heroes, a.xp, a.extra, a.picks]), before = won();
  if (a.beaten === b.beaten) a.foe = Math.min(a.foe || b.foe, b.foe || a.foe);
  else if (b.beaten > a.beaten) a.foe = b.foe;
  a.beaten = Math.max(a.beaten, b.beaten);
  a.weapons = Object.keys(WEAPONS).filter((id) => a.weapons.includes(id) || b.weapons.includes(id));
  a.heroes = Object.keys(ASSISTS).filter((id) => a.heroes.includes(id) || b.heroes.includes(id));
  a.hero ??= b.hero;
  for (const id of Object.keys(TREES)) {
    for (const k of ['xp', 'extra']) if ((b[k][id] || 0) > (a[k][id] || 0)) a[k][id] = b[k][id];
    if (!a.picks[id] && b.picks[id]) a.picks[id] = [...b.picks[id]];
  }
  Object.assign(a.seen, b.seen);
  return won() !== before;
}

export class Save {
  constructor() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage may be blocked */ }
    this.data = clean(raw);
    this.doc = null;
    this.busy = false;
    this.dirty = false;
    this.fails = 0;
  }

  keep() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* keep playing without it */ } }

  write() {
    this.data.rev++;
    this.keep();
    this.dirty = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), 1200);
  }

  // Back to the very beginning, here and on every other device.
  reset() {
    this.data = { ...fresh(), start: this.data.start + 1, mute: this.data.mute };
    this.write();
    this.push();
  }

  // Follows the stored save. `onNewer` runs when it brought something this device did not have, and is told if that was a
  // reset on another device.
  async connect(onNewer) {
    try {
      if (!window.claude?.use) return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      const id = await user?.id();
      if (db && id) this.follow(db.doc(`data/users/${id}/save`), onNewer, 0);
    } catch { /* the browser copy still works */ }
  }

  follow(doc, onNewer, tries) {
    doc.onSnapshot((snap) => {
      // A copy the store has not confirmed may be out of date, so nothing is decided or written on it.
      if (snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) return;
      const theirs = snap.exists ? clean(snap.data()) : fresh(), mine = this.data, first = !this.doc;
      this.doc = doc;
      if (ahead(theirs, mine)) {
        theirs.mute = mine.mute;                 // sound stays a choice for each device
        this.data = theirs;
        this.dirty = false;
        if (join(theirs, mine)) this.write(); else this.keep();
        onNewer(theirs.start > mine.start);
      } else if ((first || mine.start > theirs.start) && ahead(mine, theirs)) {
        if (join(mine, theirs)) onNewer(false);
        this.write();
      }
    }, (e) => {
      this.doc = null;
      if (e?.code === 'unavailable' && tries < 5) setTimeout(() => this.follow(doc, onNewer, tries + 1), 3000 * (tries + 1));
    });
  }

  // One write at a time, and only when something changed.
  async push() {
    if (!this.doc || this.busy || !this.dirty) return;
    clearTimeout(this.timer);
    this.busy = true;
    this.dirty = false;
    try {
      await this.doc.set(JSON.parse(JSON.stringify(this.data)));
      this.fails = 0;
    } catch (e) {
      if (e?.code === 'unavailable' || e?.code === 'resource_exhausted') { this.dirty = true; this.fails++; }
    }
    this.busy = false;
    if (this.dirty) this.timer = setTimeout(() => this.push(), Math.min(60000, 2000 * 2 ** this.fails));
  }
}
