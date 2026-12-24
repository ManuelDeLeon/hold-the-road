// The upgrade tree of a weapon or an assist, as a sheet over the road. The upgrades hang from the bar that shows how far
// the next point is.
import { el, button, named } from './dom.js';
import { icon } from './icons.js';
import { WEAPONS, ASSISTS } from './data.js';
import { TREES, pointsOf, toSpend, behind, barFor, hasRoom, stateOf, rivals, take, give } from './trees.js';

export const itemOf = (id) => WEAPONS[id] || ASSISTS[id];
export const points = (n) => `${n} point${n === 1 ? '' : 's'}`;

// How far the next point is. `was` is where the bar starts from, if it is to grow.
export function xpBar(s, id, was) {
  const now = barFor(s, id) ?? 1, fill = el('i');
  fill.style.transform = `scaleX(${was ?? now})`;
  if (was !== undefined) setTimeout(() => { fill.style.transform = `scaleX(${now})`; }, 350);
  return el('span', 'xp', fill);
}

const COL = 34.5, WIDE = 31, HIGH = 50, STEP = 72, TOP = 14;       // one upgrade: percent across, pixels down
const left = (n) => n.at[0] * COL, top = (n) => TOP + n.at[1] * STEP;

function lines(id, picks, high) {
  const { nodes, either } = TREES[id], art = [];
  const line = (cls, x0, y0, x1, y1) => art.push([cls, `<path class="${cls}" d="M${x0} ${y0}L${x1} ${y1}" vector-effect="non-scaling-stroke"/>`]);
  for (const [k, n] of Object.entries(nodes)) {
    const have = picks.includes(k), look = (from) => (from && have ? 'lit' : from && stateOf(id, picks, k) !== 'other' ? 'near' : '');
    if (!n.from) line(look(true), left(n) + WIDE / 2, 0, left(n) + WIDE / 2, top(n));
    for (const p of n.from || []) {
      const o = nodes[p], side = Math.sign(n.at[0] - o.at[0]), cls = look(picks.includes(p));
      if (o.at[1] === n.at[1]) line(cls, left(o) + WIDE / 2, top(o) + HIGH / 2, left(n) + WIDE / 2, top(n) + HIGH / 2);
      else line(cls, left(o) + WIDE * (0.5 + side * 0.28), top(o) + HIGH, left(n) + WIDE * (0.5 - side * 0.28), top(n));
    }
  }
  for (const g of either) for (let i = 1; i < g.length; i++) line('or', left(nodes[g[i - 1]]) + WIDE / 2, top(nodes[g[i - 1]]) + HIGH / 2, left(nodes[g[i]]) + WIDE / 2, top(nodes[g[i]]) + HIGH / 2);
  const order = ['or', '', 'near', 'lit'], t = document.createElement('div');
  t.innerHTML = `<svg viewBox="0 0 100 ${high}" preserveAspectRatio="none" style="height:${high}px" aria-hidden="true">${art.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map((a) => a[1]).join('')}</svg>`;
  return t.firstChild;
}

export function openTree(ui, id, back) {
  const { g } = ui, item = itemOf(id), name = item.name.toLowerCase(), { nodes, either } = TREES[id];
  const high = TOP + STEP * Math.max(...Object.values(nodes).map((n) => n.at[1])) + HIGH;
  const say = (k) => nodes[k].name + (nodes[k].plus ? ' ' + nodes[k].plus : '');
  const list = (ks, word) => (ks.length < 2 ? ks.map(say).join('') : `${ks.slice(0, -1).map(say).join(', ')} ${word} ${say(ks.at(-1))}`);
  const head = el('h2'), rail = el('div', 'track rail'), body = el('div', 'board-in'), board = el('div', 'board', body), info = el('div', 'info'), actions = el('div', 'actions two');
  const sheet = el('div', 'sheet tree', head, rail, board, info, actions);
  let on = null, before = null;        // the upgrade you are looking at, and what you had before you gave everything back
  body.style.height = high + 'px';
  info.setAttribute('aria-live', 'polite');
  sheet.setAttribute('role', 'dialog');
  named(sheet, `Upgrades for the ${name}`);

  const change = (picks) => { g.train(id, picks); before = null; draw(); };
  const look = (k) => { if (on === k) return; on = k; draw(); };

  // What the upgrade you tapped does, and what can be done with it.
  const about = (picks, free) => {
    if (!on) {
      const s = g.save.data, late = behind(s, id);
      const how = !hasRoom(s, id) ? 'You have every point there is room for.' : barFor(s, id) === null ? 'You have earned every point you can earn by playing.' : late ? `Beat level ${s.beaten} with the ${name} to catch up: it will have ${points(late)}.` : `You earn points by playing with the ${name}, also when you lose.`;
      const text = free ? `You have ${points(free)} to spend. Tap a blue upgrade to see what it does.` : `${how} You can give an upgrade back and take another at any time.`;
      return [[el('p', '', text)], before ? button('plain', () => change(before), 'Undo') : picks.length > 1 ? button('plain', () => { const was = picks; change([]); before = was; draw(); }, 'Give all back') : null];
    }
    const n = nodes[on], state = stateOf(id, picks, on), next = state === 'mine' ? give(id, picks, on) : take(id, picks, on), foes = rivals(id, on);
    const lost = picks.filter((k) => k !== on && !next.includes(k)), also = lost.filter((k) => !foes.includes(k)), can = state === 'mine' || (state !== 'shut' && next.length <= pointsOf(g.save.data, id));
    const notes = [];
    if (state === 'shut') notes.push(`Take ${list(n.from, 'or')} first.`);
    else if (state === 'other') notes.push(`You have ${list(lost.filter((k) => foes.includes(k)), 'and')}. Only one of them can be yours.`);
    else if (state === 'open' && !can) notes.push(barFor(g.save.data, id) === null ? 'You need another point for this, and you have earned every one you can earn by playing.' : `You need another point for this. Play with the ${name} to earn it.`);
    else if (state === 'open' && foes.length) notes.push(`If you take it, ${list(foes, 'and')} ${foes.length > 1 ? 'are' : 'is'} closed.`);
    if (can && also.length) notes.push(`${state === 'mine' ? 'Giving it back' : 'The change'} also gives back ${list(also, 'and')}.`);
    return [[el('strong', '', say(on)), el('p', '', n.text, ...(notes.length ? [' ', el('span', 'then', notes.join(' '))] : []))],
      can ? button(state === 'mine' ? 'plain' : 'go', () => change(next), state === 'mine' ? 'Give back' : state === 'other' ? 'Swap' : 'Take it') : null];
  };

  function draw() {
    const s = g.save.data, picks = s.picks[id] || [], free = toSpend(s, id), bar = barFor(s, id), at = document.activeElement?.dataset?.k;
    head.replaceChildren(el('span', 'tree-name', icon(id), item.name), ...(free ? [el('span', 'due', points(free))] : []));
    const fill = el('div', 'fill');
    fill.style.transform = `scaleX(${bar ?? 1})`;
    rail.replaceChildren(fill, el('span', 'track-t', bar === null ? `All ${pointsOf(s, id)} points earned` : 'Next point'));
    body.replaceChildren(lines(id, picks, high), ...Object.entries(nodes).map(([k, n]) => {
      const state = stateOf(id, picks, k), poor = state === 'open' && !free;
      const b = button(`node ${state}${poor ? ' poor' : ''}${on === k ? ' on' : ''}${n.plus ? '' : ' trick'}`, () => look(k), n.plus ? el('span', 'node-n', n.plus) : icon(n.icon), el('span', 'node-t', n.name));
      b.style.left = left(n) + '%';
      b.style.top = top(n) + 'px';
      b.dataset.k = k;
      if (n.paint) { b.style.setProperty('--paint', n.paint); b.classList.add('last'); }
      if (on === k) b.setAttribute('aria-pressed', 'true');
      return named(b, `${say(k)}, ${{ mine: 'yours', open: poor ? 'needs another point' : 'can be taken', shut: 'not within reach yet', other: 'closed by your other choice' }[state]}`);
    }), ...either.flatMap((e) => e.slice(1).map((k, i) => {
      const t = el('span', 'or-t', 'or');
      t.style.left = (left(nodes[e[i]]) + left(nodes[k]) + WIDE) / 2 + '%';
      t.style.top = (top(nodes[e[i]]) + top(nodes[k]) + HIGH) / 2 + 'px';
      return t;
    })));
    const [text, act] = about(picks, free);
    info.replaceChildren(...text);
    actions.replaceChildren(button('plain', back, 'Back'), ...(act ? [act] : []));
    if (at) body.querySelector(`[data-k="${at}"]`)?.focus({ preventScroll: true });
  }
  draw();
  sheet.tabIndex = -1;                  // the Tab key goes on from here
  ui.over(el('div', 'dim', sheet), sheet);
  if (!g.save.data.seen.tree) g.learn('tree');
}
