// SkyTrain Mark V (Alstom, since 2025): five open cars, bright blue, with lamps like hockey sticks.
import { arc } from './shape.js';

const BLUE = '#1763c4', DEEP = '#124f9e', BAND = '#191e23', GREY = '#434a50', GOLD = '#f0b429', BELT = 1.52, TOP = 3.02;

/** Two leaves with a dark frame down to the sill. */
function door(pen, x) {
  pen.box(x - 0.85, 0.45, x + 0.85, TOP + 0.03, BAND); pen.box(x - 0.77, 0.52, x + 0.77, BELT, BLUE); pen.box(x - 0.77, BELT - 0.03, x + 0.77, BELT + 0.03, GOLD);
  for (const s of [-1, 1]) pen.box(x + s * 0.06, BELT + 0.09, x + s * 0.7, 2.93, 'glass', 0.06);
  pen.box(x - 0.012, 0.45, x + 0.012, TOP, '#0b0e11');
}
function side(pen, doors, windows) {
  pen.box(pen.back, 0.45, pen.ahead, 3.5, BLUE); pen.box(pen.back, 0.45, pen.ahead, 0.56, DEEP); pen.box(pen.back, BELT, pen.ahead, TOP, BAND); pen.box(pen.back, BELT - 0.03, pen.ahead, BELT + 0.03, GOLD);
  for (const [a, b] of windows) { pen.box(a, BELT + 0.08, b, 2.95, 'glass', 0.07); if (b - a > 1.7) pen.box((a + b) / 2 - 0.02, BELT + 0.08, (a + b) / 2 + 0.02, 2.95, BAND); }
  for (const x of doors) door(pen, x);
}
const hatches = (pen, at) => { for (const x of at) { pen.box(x - 1.3, -0.62, x + 1.3, 0.62, '#155bb5', 0.08); pen.both(() => { for (const k of [-0.8, 0, 0.8]) pen.box(x + k - 0.3, 0.2, x + k + 0.3, 0.5, DEEP, 0.03); }); } pen.both(() => pen.box(pen.back, 0.86, pen.ahead, 0.88, DEEP)); };

export default {
  section: [[1.27, 0.45], [1.31, 0.9], [1.325, 1.5], [1.29, 2.4], [1.24, 2.92], ...arc(0.98, 2.95, 0.25, 15, 62, 4), [0.72, 3.33], [0.36, 3.44], [0, 3.47]],
  nose: { rake: [[0.45, 0.16], [0.9, 0], [1.35, 0.06], [2.9, 0.62], [3.12, 0.76], [3.3, 1.05], [3.47, 1.75]], round: [[0, 0], [0.7, 0.08], [1.02, 0.24], [1.2, 0.5], [1.33, 1.0]] },
  paint: BLUE, lid: '#1a6ad0', bellows: '#1d2125', open: true, gap: 0.7, decks: [0.95],
  train: ['cab', 'mid', 'mid', 'mid', '-cab'],
  cars: {
    cab: {
      long: 17.1, nose: true, wheels: [5.3, -5.4], wheel: 0.29, axles: 1.7,
      side(pen) {
        side(pen, [3.25, -1.05, -5.35], [[4.2, 6.0], [-0.1, 2.3], [-4.4, -2], [-8.35, -6.3]]);
        pen.shape([[6.2, 3.03], [8.6, 3.03], [8.6, 0.9], [8.35, 0.95], [6.2, BELT]], GREY); pen.line([[6.15, BELT], [6.5, 1.46], [8.6, 0.98]], 0.06, GOLD, 0.4);
        pen.shape([[6.15, BELT - 0.02], [6.5, 1.43], [8.6, 0.95], [8.6, 0.45], [6.15, 0.45]], BLUE, 0);
      },
      roof(pen) { hatches(pen, [4.2, -0.6, -5.2]); },
      boxes: [[8.25, 0, 0.3, 0.55, 0.42, 0.26, '#6a6f73'], [8.5, 0, 0.36, 0.14, 0.3, 0.14, '#3a3e42']],
    },
    mid: { long: 15.93, wheels: [5.2, -5.2], wheel: 0.29, axles: 1.7, side(pen) { side(pen, [4.35, 0, -4.35], [[5.3, 7.75], [0.95, 3.4], [-3.4, -0.95], [-7.75, -5.3]]); }, roof(pen) { hatches(pen, [4.6, 0, -4.6]); } },
  },
  front(pen) {
    pen.box(-1.4, 0.45, 1.4, 3.5, GREY); pen.box(-0.9, 0.3, 0.9, 0.7, 'none');
    pen.shape([[-1.5, 2.94], [-1.2, 2.96], [0, 3.26, 2.4], [1.2, 2.96], [1.5, 2.94], [1.5, 3.6], [-1.5, 3.6]], '#1a6ad0');
    pen.both(() => { pen.shape([[0.8, 0.98], [1.4, 1.16], [1.4, 0.4], [0.84, 0.4]], BLUE); pen.line([[0.84, 0.98], [1.4, 1.16]], 0.05, GOLD); });
    pen.shape([[0, 3.22, 2.4], [1.14, 2.96, 0.14], [1.13, 2], [0.88, 0.93, 0.05], [0.84, 0.6], [-0.84, 0.6], [-0.88, 0.93, 0.05], [-1.13, 2], [-1.14, 2.96, 0.14]], '#0f1316');
    pen.shape([[0, 3.13, 2.4], [1.0, 2.9, 0.16], [0.98, 2.5], [0.7, 1.24, 0.16], [0, 1.1, 1.5], [-0.7, 1.24, 0.16], [-0.98, 2.5], [-1.0, 2.9, 0.16]], '#1b2126');
    pen.shape([[0.9, 2.55, 0.08], [0.63, 1.4, 0.1], [-0.63, 1.4, 0.1], [-0.9, 2.55, 0.08]], '#7b8488'); pen.shape([[0.87, 2.53, 0.08], [0.61, 1.43, 0.09], [-0.61, 1.43, 0.09], [-0.87, 2.53, 0.08]], 'glass #1b242a'); pen.shape([[0.65, 1.6], [0.61, 1.44, 0.09], [-0.61, 1.44, 0.09], [-0.65, 1.6]], 'glass #97a1a4'); // the pale dashboard
    pen.box(-0.9, 2.56, 0.9, 3.05, '#07090b', 0.04);
    pen.both(() => {
      pen.shape([[1.11, 2.76], [1.065, 1.64, 0.1], [0.8, 1.27], [0.84, 1.45], [0.985, 1.66, 0.1], [1.085, 2.76]], 'head');
      pen.disc(0.97, 2.86, 0.055, 'tail'); pen.box(0.93, 0.56, 1.13, 0.82, '#0f1316', 0.05); pen.disc(1.03, 0.7, 0.05, '#8d9396');
    });
    pen.line([[0.02, 1.02], [-0.55, 2.0], [-0.6, 2.5]], 0.025, '#07090b'); pen.box(-0.78, 0.72, 0.78, 0.84, '#23292e');
  },
  sign: { front: [0, 2.805, 1.76, 2] },
};
