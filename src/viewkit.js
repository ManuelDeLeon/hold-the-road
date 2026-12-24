// Small things that every file of the picture uses.
import * as T from './three.js';

export const C = (h) => new T.Color(h);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const rand = (a, b) => a + Math.random() * (b - a);

export const WHITE = C('#ffffff'), ORANGE = C('#f6981d'), BLUE = C('#1c8df0'), RED = C('#ff5a4a'), GOLD = C('#ffd23f'), ICE = C('#bfeaff'), GREEN = C('#7dff9a');
export const TRAP = C('#d81f2c'), PURPLE = C('#8a3ff0'), YELLOW = C('#eeb200'), FROZEN = C('#7cc3e6'), INK = C('#1c1a22'), STEEL = C('#59606c');
