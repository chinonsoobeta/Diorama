// Double-deck coaches for commuter trains, in halves: a coach looks the same from both ends, so half of one, drawn once, stands back to back with itself. Half a coach also has the sloping end of the BiLevel, which a whole car could have at only one end.
import { arc } from './shape.js';

export const HALF = 12.95, sign = { front: [0, 3.66, 1.75, 2] };
const DARK = '#14181b';
export const band = (pen, from, to, what) => pen.box(pen.back, from, pen.ahead, to, what);
/** So many windows side by side from a to b. */
export const windows = (pen, a, b, low, high, n, space = 0.16) => { const w = (b - a) / n; for (let i = 0; i < n; i++) { const x = a + i * w + space / 2, y = x + w - space; pen.box(x, low, y, high, DARK, 0.12); pen.box(x + 0.04, low + 0.04, y - 0.04, high - 0.04, 'glass', 0.09); } };
export function door(pen, x, low, high, what, half = 0.66) {
  pen.box(x - half, low, x + half, high, '#2a2f33', 0.04); pen.box(x - half + 0.03, low + 0.03, x + half - 0.03, high - 0.03, what, 0.03); if (half > 0.5) pen.box(x - 0.012, low, x + 0.012, high, DARK);
  for (const s of half > 0.5 ? [-1, 1] : [0]) { const y = x + s * half * 0.5; pen.box(y - 0.2, low + 0.85, y + 0.2, high - 0.18, DARK, 0.08); pen.box(y - 0.17, low + 0.88, y + 0.17, high - 0.21, 'glass', 0.06); }
}
/** The bogie, on the skin, because between the bogies the body hangs lower. */
function bogie(pen, x, line = 1.02) {
  pen.shape([[x - 2.3, 0.2], [x - 1.75, line], [7, line], [7, 0.2]], '#0d1012'); pen.box(x - 1.65, 0.46, x + 1.65, 0.86, '#25292d', 0.1);
  for (const s of [-1.22, 1.22]) for (const [r, c] of [[0.42, '#17191c'], [0.35, '#565c60'], [0.12, '#2b2f33']]) pen.disc(x + s, 0.42, r, c);
}
/** `look`: { wall(pen, x): what the skin looks like, line for line, doors: their colour, lid, end: the colour of its end, tall, flat: with straight ends and one narrow door, as the cars of exo }. */
export function coach({ wall, doors, end, lid = '#a9aeb0', flat, tall = 4.85 }) {
  const top = tall - 4.85;
  return {
    long: HALF, wheels: [3.3], wheel: 0.42, axles: 2.44, inset: 0.3, lid,
    section: [[1.4, 0.36], [1.5, 0.7], [1.5, 3.4 + top], [1.4, 4.1 + top], ...arc(1.0, 4.3 + top, 0.36, 10, 62, 4, 0.4), [0.5, 4.82 + top], [0, tall]],
    nose: { rake: flat ? [[0.36, 0.3], [tall, 0.3]] : [[0.36, 0.3], [4.1, 0.3], [4.18, 0.5], [4.85, 3.1]] },
    side(pen) {
      wall(pen); bogie(pen, 3.3);
      if (flat) { windows(pen, -6.4, 1.6, 3.12 + top, 3.88 + top, 6); windows(pen, -6.4, 0.4, 1.2, 1.94, 5); windows(pen, 3.5, 5.9, 2.0, 2.76, 2); door(pen, 2.4, 1.05, 3.0, doors, 0.44); }
      else { windows(pen, -6.42, 1.6, 3.5, 4.26, 6); windows(pen, -6.42, -1.35, 1.24, 1.96, 4); windows(pen, 1.0, 4.6, 2.1, 2.86, 3); door(pen, -0.42, 0.42, 2.66, doors); }
    },
    roof(pen) { pen.box(pen.back, -2, pen.ahead, 2, lid); for (let x = -5.6; x < 6; x += 1.4) pen.box(x, -2, x + 0.03, 2, '#83898c'); },
    front(pen) { pen.box(-2, 0.3, 2, 5, end); pen.box(-2, 0.3, 2, 1.0, '#101315'); pen.box(-0.62, 1.0, 0.62, 3.3, '#1b1f22', 0.05); },
  };
}
/** The same with a driver's cab: a flat end with a door in the middle, or, with `visor`, a smooth front with one large pane. */
export function cab(look, { face, trim, visor, glow = 1.55 }) {
  const c = coach(look);
  return {
    ...c, sign: visor ? { front: [0, 3.72, 1.75, 2] } : sign,
    ...(visor && { nose: { rake: [[0.36, 0.12], [1.0, 0], [1.7, 0.03], [3.2, 0.3], [4.05, 0.55], [4.3, 0.8], [4.85, 2.2]], round: [[0, 0], [0.9, 0.06], [1.25, 0.18], [1.5, 0.42]] } }),
    side(pen) { c.side(pen); if (!visor) return; pen.shape([[5.0, 0.95], [5.35, 5], [7, 5], [7, 0.95]], face, 0.1); pen.box(5.55, 2.35, 5.95, 3.3, DARK, 0.08); pen.box(5.59, 2.39, 5.91, 3.26, 'glass', 0.06); pen.shape([[6.02, 2.3], [5.86, 4.1], [7, 4.1], [7, 2.3]], '#0b0e10', 0.06); },
    boxes: [[6.1, 0, 0.62, 0.9, 0.4, 0.32, '#2b2f32'], [6.1, 0, 0.2, 0.3, 2.4, 0.42, '#22272a'], ...(visor ? [] : [-0.5, -0.25, 0, 0.25, 0.5].map((y) => [4.7, y, 4.5, 0.4, 0.12, 0.12, '#c9ccca']))], // horns
    front(pen) {
      pen.box(-2, 0.3, 2, 5, face); pen.box(-2, 0.3, 2, 0.98, '#15191b');
      if (visor) {
        pen.shape([[1.22, 2.24, 0.15], [1.4, 4.02, 0.16], [-1.4, 4.02, 0.16], [-1.22, 2.24, 0.15]], '#0b0e10'); pen.shape([[1.14, 2.34, 0.1], [1.26, 3.4, 0.08], [-1.26, 3.4, 0.08], [-1.14, 2.34, 0.1]], 'glass #18201f');
        pen.both(() => { pen.disc(0.17, 2.02, 0.1, '#3a4044'); pen.disc(0.17, 2.02, 0.08, 'both'); pen.shape([[0.62, glow], [0.72, glow + 0.22], [1.3, glow + 0.32], [1.3, glow]], '#1c2124', 0.06); pen.disc(0.84, glow + 0.12, 0.09, 'both'); pen.disc(1.1, glow + 0.14, 0.09, 'both'); pen.line([[0.6, 2.36], [0.75, 3.0]], 0.03, '#050607'); });
        if (trim) pen.box(-2, 1.0, 2, 1.22, trim); return;
      }
      pen.both(() => { trim(pen); pen.box(0.62, 2.3, 1.36, 3.24, DARK, 0.1); pen.box(0.67, 2.35, 1.31, 3.19, 'glass #1a2226', 0.08); pen.disc(1.16, 1.98, 0.12, '#777d7f'); pen.disc(1.16, 1.98, 0.09, 'tail'); pen.disc(1.16, 1.5, 0.14, '#9ba1a2'); pen.disc(1.16, 1.5, 0.11, 'both'); });
      pen.box(-0.55, 1.0, 0.55, 3.36, '#3f4547', 0.08); pen.box(-0.43, 1.05, 0.43, 3.28, face, 0.04); pen.box(-0.22, 2.2, 0.22, 3.06, DARK, 0.1); pen.box(-0.18, 2.24, 0.18, 3.02, 'glass', 0.08); pen.box(-0.92, 3.4, 0.92, 3.92, '#07090a', 0.04);
    },
  };
}
