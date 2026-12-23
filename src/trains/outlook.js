// Toronto's streetcar, the Flexity Outlook (Bombardier, since 2014): five sections on three bogies, red and white around a dark band of windows. One cab, and doors on the right only.
import { arc } from './shape.js';

const RED = '#c4202d', DEEP = '#a31a26', WHITE = '#efede8', BAND = '#14181b', LOW = 0.78, BELT = 1.24, TOP = 2.88;

/** Red below, white, the band of windows, white and the red edge of the roof. */
function body(pen) {
  pen.box(pen.back, 0.2, pen.ahead, LOW, RED); pen.box(pen.back, LOW, pen.ahead, BELT, WHITE); pen.box(pen.back, BELT, pen.ahead, TOP, BAND); pen.box(pen.back, TOP, pen.ahead, 3.12, WHITE); pen.box(pen.back, 3.12, pen.ahead, 3.6, RED);
}
const panes = (pen, ...at) => { for (const [a, b] of at) { pen.box(a, BELT + 0.07, b, TOP - 0.09, 'glass', 0.06); pen.box(a + 0.05, 2.42, b - 0.05, 2.44, '#30373c'); } };
const seams = (pen, ...at) => { for (const x of at) pen.box(x - 0.012, 0.2, x + 0.012, LOW, DEEP); };
/** Dark from the step to the band, with tall glass: one leaf or two. */
function door(pen, x, leaves) {
  const half = leaves === 2 ? 0.7 : 0.45; pen.box(x - half, 0.26, x + half, TOP, '#22282c', 0.03);
  for (const s of leaves === 2 ? [-1, 1] : [0]) pen.box(x + (s ? s * 0.06 : -0.37), 0.42, x + (s ? s * 0.63 : 0.37), TOP - 0.1, 'glass', 0.05);
  pen.box(x - half, 0.2, x + half, 0.27, '#d9b32c');
}
const deck = (pen) => { pen.box(pen.back, -0.86, pen.ahead, 0.86, '#a9adae'); };

function cab(pen, doors) {
  body(pen); panes(pen, [-3.8, -2.35], [-2.25, -0.75], [-0.65, 0.75]); seams(pen, -3, -0.4); if (doors) door(pen, 1.45, 1); else panes(pen, [0.85, 1.9]);
  pen.shape([[2.0, 2.79], [2.86, 2.72, 0.25], [3.05, BELT + 0.08, 0.1], [2.0, BELT + 0.08]], 'glass', 0.06);
  pen.shape([[1.5, TOP], [2.4, TOP, 0.5], [2.92, 2.5, 0.3], [3.14, BELT], [3.28, 0.9], [4, 0.9], [4, 3.7], [1.5, 3.7]], WHITE); // the white sweeps down beside the windscreen
  pen.shape([[0.6, 3.12], [2.3, 3.12, 0.7], [2.95, 2.86], [4, 2.86], [4, 3.7], [0.6, 3.7]], RED); pen.shape([[3.02, 2.9], [3.12, 2.5], [3.36, 1.24], [4, 1.24], [4, 2.9]], BAND);
  pen.shape([[1.95, LOW], [2.4, 0.76, 0.5], [3.05, 0.42, 0.4], [4, 0.36], [4, 1], [1.95, 1]], WHITE); pen.shape([[3.34, 1.26], [4, 1.26], [4, 0.72], [3.3, 0.76]], RED); pen.box(-2.9, 0.24, -0.5, 0.7, DEEP, 0.05); pen.box(-2.87, 0.27, -0.53, 0.67, RED, 0.05);
}
function middle(pen, doors) { body(pen); if (doors) { panes(pen, [-2.25, -0.85], [0.85, 2.25]); door(pen, 0, 2); } else panes(pen, [-2.25, -0.8], [-0.7, 0.7], [0.8, 2.25]); seams(pen, -1.4, 1.4); }
function tail(pen, doors) { body(pen); panes(pen, [-2.85, -1.5], [-1.4, 0], [0.1, 0.5], [1.45, 2.2]); if (doors) door(pen, 0.97, 1); else panes(pen, [0.55, 1.4]); seams(pen, -2.4, 0.2); pen.box(2.3, LOW - 0.06, 4, 3.4, RED); pen.box(2.3, 0.34, 4, LOW - 0.06, WHITE); }

export default {
  section: [[1.19, 0.2], [1.25, 0.5], [1.27, 1.1], [1.27, 2.4], [1.24, 2.9], [1.17, 3.2], ...arc(0.93, 3.24, 0.2, 5, 80, 4), [0.86, 3.4], [0, 3.42]],
  nose: { rake: [[0.2, 0.12], [0.45, 0], [0.95, 0.02], [1.3, 0.12], [2.95, 0.68], [3.22, 0.84], [3.36, 1.08], [3.42, 1.7]], round: [[0, 0], [0.6, 0.09], [0.95, 0.27], [1.12, 0.5], [1.2, 0.72], [1.27, 1.1]] },
  paint: RED, lid: RED, bellows: '#1c1f22', open: true, gap: 0.45, decks: [0.35], driver: true,
  train: ['cab', 'door', 'mid', 'door', '-tail'],
  cars: {
    cab: {
      long: 7.95, nose: true, wheels: [-1.7], wheel: 0.3, axles: 1.8, inset: 0.12, side: (pen) => cab(pen, true), left: (pen) => cab(pen, false),
      roof(pen) { pen.box(pen.back, -0.86, 1.7, 0.86, '#a9adae'); }, boxes: [[-1.2, 0, 3.4, 3.6, 1.6, 0.3, '#c9cccc']],
    },
    door: { long: 4.8, side: (pen) => middle(pen, true), left: (pen) => middle(pen, false), roof: deck, boxes: [[0, 0, 3.4, 3.4, 1.6, 0.26, '#c2c6c7']] },
    mid: {
      long: 4.8, wheels: [0], wheel: 0.3, axles: 1.8, inset: 0.12, side: (pen) => middle(pen, false), roof: deck,
      boxes: [[-1.5, 0, 3.4, 1.4, 1.6, 0.26, '#c2c6c7'], [0.75, 0, 3.4, 1.5, 0.9, 0.12, '#5c6266'], [0.35, 0, 5.1, 0.3, 1.5, 0.05, '#33383c']],
      bars: [[1.2, 0.35, 3.5, 0, 0.3, 4.2, 0.06, '#5c6266'], [1.2, -0.35, 3.5, 0, -0.3, 4.2, 0.06, '#5c6266'], [0, 0.3, 4.2, 0.35, 0.3, 5.1, 0.04, '#5c6266'], [0, -0.3, 4.2, 0.35, -0.3, 5.1, 0.04, '#5c6266']],
    },
    tail: { // it stands the other way round, so what is its left is the right of the train, where the doors are
      long: 6.05, nose: { rake: [[0.2, 0.1], [0.5, 0], [1.3, 0.05], [3.0, 0.32], [3.2, 0.42], [3.36, 0.7], [3.42, 1.2]], round: [[0, 0], [0.6, 0.06], [0.95, 0.2], [1.12, 0.38], [1.2, 0.55], [1.27, 0.85]] }, wheels: [-1.1], wheel: 0.3, axles: 1.8, inset: 0.12,
      side: (pen) => tail(pen, false), left: (pen) => tail(pen, true),
      front(pen) {
        pen.box(-1.3, 0.2, 1.3, 3.5, RED); pen.box(-1.3, 0.34, 1.3, 0.72, WHITE); pen.shape([[-0.98, 1.36], [0.98, 1.36], [0.94, 2.98, 0.2], [-0.94, 2.98, 0.2]], BAND, 0.06); pen.box(-0.92, 2.46, 0.92, 2.98, '#07090b', 0.04); pen.box(-0.9, 1.42, 0.9, 2.42, 'glass', 0.06);
        pen.both(() => { pen.disc(0.9, 1.12, 0.07, 'tail'); pen.disc(0.72, 1.12, 0.05, '#e8a33a'); pen.disc(0.8, 3.12, 0.05, 'tail'); });
      },
      roof(pen) { pen.box(pen.back, -0.86, 2.0, 0.86, '#a9adae'); }, boxes: [[-0.8, 0, 3.4, 3.2, 1.6, 0.28, '#c9cccc']],
    },
  },
  front(pen) {
    pen.box(-1.3, 0.2, 1.3, 3.5, WHITE); pen.shape([[-1.3, 2.8], [1.3, 2.8], [1.3, 3.6], [-1.3, 3.6]], RED);
    pen.shape([[-1.12, 1.26], [1.12, 1.26], [1.17, 1.7], [1.1, 2.98, 0.24], [0, 3.05, 3], [-1.1, 2.98, 0.24], [-1.17, 1.7]], BAND, 0.04);
    pen.shape([[-1.02, 1.34], [1.02, 1.34], [1.09, 1.7], [1.05, 2.42], [-1.05, 2.42], [-1.09, 1.7]], 'glass #1a2126', 0.06); pen.box(-0.92, 2.46, 0.92, 2.98, '#07090b', 0.04);
    pen.box(-1.3, 0.72, 1.3, 1.24, RED); pen.box(-1.3, 0.985, 1.3, 1.0, DEEP); pen.box(-1.3, 0.72, 1.3, 0.74, DEEP); pen.shape([[-1.3, 0.2], [1.3, 0.2], [1.3, 0.42], [0, 0.32, 3], [-1.3, 0.42]], RED);
    pen.both(() => { for (const y of [0.6, 0.8]) pen.disc(y, 1.12, 0.075, '#15181a'); pen.disc(0.6, 1.12, 0.062, 'head'); pen.disc(0.8, 1.12, 0.05, '#e8a33a'); pen.box(0.2, 1.1, 0.48, 1.135, 'head'); pen.disc(0.84, 3.15, 0.055, '#3d8cff'); });
    pen.line([[-0.1, 1.3], [0.62, 1.72], [0.7, 2.1]], 0.025, '#07090b');
  },
  sign: { front: [0, 2.72, 1.75, 2], side: [] },
};
