// Montréal métro, Azur (MPM-10, Bombardier and Alstom, since 2016): nine open cars on rubber tyres, a silver front with one bar of light.
import { arc } from './shape.js';

const BLUE = '#1d6db6', LIGHT = '#2f86cc', SILVER = '#a9aeb1', PALE = '#c9cdcf', BAND = '#14181c', DARK = '#15181b', EDGE = 0.98, BELT = 1.98, TOP = 3.08;

/** Rubber tyres stand almost as wide as the body, so they are drawn on it. The métro's other model has the same. */
export function tyres(pen, at, top) {
  for (const x of at) {
    pen.box(x - 1.65, 0.3, x + 1.65, top, DARK); pen.box(x - 0.5, 0.42, x + 0.5, 0.86, '#2a2f33', 0.05);
    for (const s of [-1, 1]) for (const [r, c] of [[0.49, '#0c0e10'], [0.42, '#1f2326'], [0.24, '#4d5358'], [0.09, '#22272b']]) pen.disc(x + s, 0.5, r, c);
  }
}
/** Two leaves in the colours of the wall, each with a tall window. */
function door(pen, x) {
  pen.box(x - 0.76, EDGE - 0.02, x + 0.76, TOP + 0.02, BAND, 0.05);
  for (const s of [-1, 1]) { const a = x + s * 0.02, b = x + s * 0.72; pen.box(a, EDGE, b, BELT - 0.24, BLUE); pen.box(a, EDGE, b, 1.25, LIGHT); pen.box(a, BELT - 0.24, b, BELT, PALE); pen.box(x + s * 0.09, BELT + 0.03, x + s * 0.65, 2.99, 'glass', 0.07); }
}
function side(pen, end) {
  pen.box(pen.back, EDGE, pen.ahead, 3.7, BLUE); pen.box(pen.back, EDGE, pen.ahead, 1.25, LIGHT); pen.box(pen.back, BELT - 0.24, pen.ahead, BELT, PALE); pen.box(pen.back, BELT, pen.ahead, TOP, BAND); pen.box(pen.back, TOP, pen.ahead, 3.24, PALE); pen.box(pen.back, 3.24, pen.ahead, 3.44, LIGHT); pen.box(pen.back, 3.44, pen.ahead, 3.8, '#343a3f');
  pen.box(pen.back, 0, pen.ahead, EDGE, 'none'); pen.box(-3.75, 0.36, 3.75, EDGE, DARK); for (const x of [-2.9, -1.2, 0.6, 2.3]) pen.box(x - 0.6, 0.48, x + 0.6, 0.88, '#262b2f', 0.04);
  tyres(pen, [5.35, -5.35], EDGE);
  for (const x of [-2.7, 2.7]) for (const s of [-1, 1]) { pen.box(x + s * 0.05, BELT + 0.04, x + s * 1.34, 3.0, 'glass', 0.07); pen.box(x + s * 0.15, 1.5, x + s * 1.2, 1.68, '#144f8a'); }
  for (const x of [-end, end]) pen.box(x - 0.42, BELT + 0.04, x + 0.42, 3.0, 'glass', 0.07);
  for (const x of [-5.4, 0, 5.4]) door(pen, x);
}
const roof = (pen) => { pen.both(() => pen.box(pen.back, 0.6, pen.ahead, 0.63, '#23282c')); for (const x of [-4.4, 4.4]) { pen.box(x - 1.5, -0.55, x + 1.5, 0.55, '#3d4449', 0.06); pen.both(() => pen.box(x - 1.2, 0.1, x + 1.2, 0.42, '#23282c', 0.03)); } };

export default {
  section: [[1.2, 0.42], [1.225, 0.98], [1.255, 1.7], [1.24, 2.4], [1.19, 3.08], ...arc(0.86, 3.2, 0.3, 14, 66, 4), [0.6, 3.6], [0.3, 3.69], [0, 3.71]],
  nose: { rake: [[0.42, 0.22], [0.9, 0.06], [1.45, 0], [1.9, 0.08], [3.1, 0.52], [3.4, 0.7], [3.6, 1.0], [3.71, 1.4]], round: [[0, 0], [0.6, 0.06], [0.95, 0.2], [1.12, 0.4], [1.26, 0.85]] },
  paint: BLUE, lid: '#343a3f', bellows: '#1a1d21', open: true, gap: 0.6, decks: [1.12], driver: true,
  train: ['cab', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', '-cab'],
  cars: {
    cab: {
      long: 17.09, nose: true, wheels: [5.35, -5.35], wheel: 0.5, axles: 2, inset: 0.05,
      side(pen) {
        side(pen, -7.0);
        pen.shape([[6.35, 0.3], [6.35, 1.0], [6.55, 1.7], [6.7, 2.2], [6.95, 3.44], [8.7, 3.44], [8.7, 0.3]], SILVER, 0.3); pen.shape([[6.3, 0.3], [7.45, 0.3], [7.45, 0.55], [7.0, EDGE], [6.3, EDGE]], DARK, 0.15); pen.disc(6.35, 0.5, 0.49, '#0c0e10'); pen.disc(6.35, 0.5, 0.24, '#4d5358');
        pen.shape([[6.85, 1.98], [7.72, 1.98], [7.42, 3.02], [6.98, 3.02]], BAND, 0.1); pen.shape([[6.93, 2.06], [7.6, 2.06], [7.36, 2.94], [7.03, 2.94]], 'glass', 0.08);
        pen.shape([[8.7, 3.8], [6.95, 3.8], [6.95, 3.44], [7.5, 3.36], [8.7, 3.2]], '#23282c');
      },
      roof, boxes: [[8.3, 0, 0.5, 0.5, 0.34, 0.2, '#6d7276']],
    },
    mid: { long: 16.209, wheels: [5.35, -5.35], wheel: 0.5, axles: 2, inset: 0.05, side(pen) { side(pen, 7.25); }, roof },
  },
  front(pen) {
    pen.box(-1.4, 0.3, 1.4, 3.8, SILVER); pen.box(-1.4, 0.3, 1.4, 0.5, '#7d8386');
    pen.box(-0.72, 0.44, 0.72, 0.92, '#0b0d0f', 0.07); pen.box(-0.24, 0.5, 0.24, 0.84, '#5b6064', 0.03); pen.box(-0.15, 0.58, 0.15, 0.78, '#1a1d20', 0.02);
    pen.shape([[0, 3.9], [1.3, 3.9], [1.22, 3.3, 0.1], [1.0, 1.98, 0.12], [0.72, 1.42, 0.2], [0, 1.36, 1], [-0.72, 1.42, 0.2], [-1.0, 1.98, 0.12], [-1.22, 3.3, 0.1], [-1.3, 3.9]], '#0d1013');
    pen.shape([[1.03, 2.95, 0.12], [0.9, 2.05, 0.12], [-0.9, 2.05, 0.12], [-1.03, 2.95, 0.12]], 'glass #1a2127');
    pen.box(-0.92, 2.99, 0.92, 3.5, '#050607', 0.03); pen.line([[-0.88, 1.96], [0, 1.88], [0.88, 1.96]], 0.02, '#3b4247', 1);
    pen.box(-0.54, 1.55, 0.54, 1.72, '#050607', 0.08); pen.box(-0.5, 1.56, 0.5, 1.7, 'both', 0.05);
    pen.line([[0.0, 2.0], [0.5, 2.16], [0.86, 2.7]], 0.02, '#050607', 0.2);
  },
  sign: { front: [0, 3.24, 1.75, 2] },
};
