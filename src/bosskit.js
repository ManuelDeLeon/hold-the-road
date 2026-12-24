// Small things that both files of boss moves use.
export const HOLD = 10.4;            // where most bosses stand between attacks
export const CROWD = 21.5;           // where the horde stands and watches while its boss fights
export const RUN = 5.4;              // speed of the lines of runners a boss sends
export const PLAIN = 0.45;           // how much of a shot gets through armour, while a boss gives you no opening
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);
