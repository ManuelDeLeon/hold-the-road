// Small helpers for building screens.
import { icon } from './icons.js';

export const num = (n) => Math.floor(n).toLocaleString('en-US');
export const pct = (v) => Math.round(v * 100) + '%';

export function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
export function button(cls, onTap, ...kids) {
  const b = el('button', cls, ...kids);
  b.type = 'button';
  b.addEventListener('click', onTap);
  return b;
}
// For the buttons you need in the middle of a fight. They act when the finger lifts, however long it was down: the
// browser makes no click of a long press. Next to the squad, a finger that slides was meant to steer, so it does that
// instead: for this, pass the game as `g`. Elsewhere, a finger that slides far away has changed its mind.
export function press(cls, act, g, ...kids) {
  let id = null, x = 0, y = 0, slid = false, up = -1e9;
  const b = button(cls, (e) => { if (!e.detail || performance.now() - up > 800) act(); }, ...kids);      // from the keyboard, detail is 0
  b.style.touchAction = 'none';
  b.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || id !== null) return;
    id = e.pointerId; x = e.clientX; y = e.clientY; slid = false;
    try { b.setPointerCapture(id); } catch { /* the pointer may already be gone */ }
  });
  b.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    if (!g) slid = Math.hypot(e.clientX - x, e.clientY - y) > 60;
    else if (!slid && Math.hypot(e.clientX - x, e.clientY - y) > 14) { slid = true; g.touch(id, x, y, e.pointerType === 'mouse'); }
    if (slid) g?.drag(e);
  });
  b.addEventListener('pointerup', (e) => { g?.lift(e); if (e.pointerId !== id) return; id = null; up = performance.now(); if (!slid) act(); });
  for (const k of ['pointercancel', 'lostpointercapture']) b.addEventListener(k, (e) => { g?.lift(e); if (e.pointerId === id) id = null; });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  return b;
}
export const named = (e, label) => { e.setAttribute('aria-label', label); return e; };
export const coins = (n) => el('span', 'coins', icon('coin'), el('span', '', num(n)));
