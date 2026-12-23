// Diesel locomotives of the commuter trains. Two shapes: the round, sloping nose of the MP40 and the F59PHI, and the upright one of the ALP-45DP, the Charger and the F59PH.
import { arc } from './shape.js';

const DARK = '#12161a', BLACK = '#0a0d0f';
export const SLIM = { nose: { rake: [[0.9, 0.12], [1.15, 0], [2.0, 0.1], [2.55, 0.42], [3.3, 1.05], [4.1, 1.95], [4.3, 2.3], [4.62, 4.0]], round: [[0, 0], [0.7, 0.1], [1.15, 0.36], [1.55, 0.95]] }, glass: [3.3, 4.02], sign: 2.93, lamp: 1.86, cab: 2.6 };
export const TALL = { nose: { rake: [[0.9, 0.1], [1.15, 0], [2.3, 0.08], [3.6, 0.62], [4.1, 0.95], [4.62, 2.2]], round: [[0, 0], [0.8, 0.05], [1.25, 0.2], [1.55, 0.5]] }, glass: [2.72, 3.5], sign: 3.79, lamp: 1.85, cab: 1.5 };

/** `shape`: SLIM or TALL. wall(pen, x): its paint, where x is the tip; front(pen): that of its nose; mask: the colour round the glass. */
export function engine({ long, shape, wall, front, lid, mask = DARK, grille = '#3b4144' }) {
  const h = long / 2, { nose, glass: [low, high], lamp } = shape, x = h - shape.cab;
  return {
    long, nose, wheels: [h - 4.0, 4.2 - h], wheel: 0.51, axles: 2.75, inset: 0.3, lid, sign: { front: [0, shape.sign, 1.75, 2] },
    section: [[1.5, 0.95], [1.55, 1.2], [1.55, 3.3], [1.46, 3.7], ...arc(1.0, 3.95, 0.42, 14, 58, 4), [0.7, 4.52], [0, 4.62]],
    side(pen) {
      wall(pen, h); pen.box(pen.back, 0.93, pen.ahead, 1.1, '#23282b'); pen.box(-2.4, 0.3, 2.4, 0.95, DARK, 0.12);
      for (let i = 0; i < 6; i++) pen.box(-h + 1.0 + i * 1.75, 3.42, -h + 2.5 + i * 1.75, 3.86, grille, 0.03);
      pen.line([[x - 2.2, 1.2], [x - 2.2, 3.3], [x - 1.45, 3.3], [x - 1.45, 1.2]], 0.025, DARK, 0.04); pen.box(x - 2.04, 2.4, x - 1.61, 3.1, DARK, 0.06); pen.box(x - 2.0, 2.44, x - 1.65, 3.06, 'glass', 0.05); // the door
      pen.shape([[x - 1.25, 2.6], [x - 1.25, 3.36], [x - 0.4, 3.36], [x + 0.05, 2.6]], DARK, 0.08); pen.shape([[x - 1.18, 2.66], [x - 1.18, 3.3], [x - 0.44, 3.3], [x - 0.06, 2.66]], 'glass', 0.06);
      pen.line([[x - 2.32, 1.1], [x - 2.32, 2.9]], 0.04, '#c5c9c9'); pen.line([[x - 1.36, 1.1], [x - 1.36, 2.9]], 0.04, '#c5c9c9');
    },
    roof(pen) { pen.box(pen.back, -2, pen.ahead, 2, lid); for (const at of [-h + 2.4, -h + 5.4, -h + 8.4]) { pen.box(at - 1.1, -0.8, at + 1.1, 0.8, '#2c3134', 0.1); pen.disc(at, 0, 0.62, '#4a5053'); pen.disc(at, 0, 0.16, '#22272a'); } },
    boxes: [[h - 0.3, 0, 0.72, 0.9, 0.42, 0.32, '#3a322d'], [h - 0.75, 0, 0.16, 0.5, 2.5, 0.5, '#2f3538'], [h - 0.55, 0, 0.62, 0.5, 2.6, 0.34, '#1b2022'], [-1.5, 0, 4.56, 2.2, 0.7, 0.16, '#3b4144'], [x - 1.7, 0, 4.58, 0.4, 0.9, 0.16, '#6a7073']], // coupler, plough, exhaust and horns
    front(pen) {
      pen.box(-2, 0.9, 2, 5, front.base ?? '#cccccc'); front(pen);
      pen.shape([[1.02, low - 0.06, 0.1], [1.12, high + 0.05, 0.16], [-1.12, high + 0.05, 0.16], [-1.02, low - 0.06, 0.1]], mask); pen.both(() => pen.shape([[0.04, low, 0.06], [0.96, low, 0.1], [1.05, high, 0.12], [0.04, high, 0.06]], 'glass #18201f'));
      pen.box(-0.91, shape.sign - 0.255, 0.91, shape.sign + 0.255, BLACK, 0.06); // number boards in reality
      pen.both(() => { pen.box(0.54, lamp - 0.15, 1.14, lamp + 0.15, '#2a2f32', 0.14); pen.disc(0.71, lamp, 0.115, 'both'); pen.disc(0.97, lamp, 0.095, 'both'); });
      pen.box(-2, 0.9, 2, 1.08, '#23282b');
    },
  };
}
