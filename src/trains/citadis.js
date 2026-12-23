// The Alstom Citadis Spirit: four long sections and a steep, rounded front. Ottawa's Line 1 runs them in pairs, white and red. Toronto's Line 6 runs single ones, pale grey and black.
import { arc } from './shape.js';
import { arm, door, panes } from './trams.js';

const BAND = '#14181c', BELT = 1.3, TOP = 2.98, RED = '#d3212e';
const make = ({ white, brow, chin, red, roof }, train) => {
  const body = (pen) => { pen.box(pen.back, 0.2, pen.ahead, 4, white); pen.box(pen.back, BELT, pen.ahead, TOP, BAND); pen.box(pen.back, 0.2, pen.ahead, 0.3, '#5c6164'); pen.box(pen.back, 3.2, pen.ahead, 3.215, '#a9adae'); };
  const glass = (pen, ...list) => panes(pen, BELT + 0.09, TOP - 0.09, list, 0.07), leaf = (pen, x) => door(pen, x, 0.32, TOP + 0.03, '#1e2428', { sill: 0.55, line: '#7a8083' });
  const deck = (pen) => { pen.box(pen.back, -0.98, pen.ahead, 0.98, roof); }, pole = arm(3.6, 3.62), low = { wheel: 0.3, axles: 1.9, inset: 0.12 }, box = (x, long, high = 0.25) => [x, 0, 3.5, long, 1.7, high, '#c6c9ca'];
  const swoosh = (pen, points) => { if (red) pen.line(points, 0.08, RED); };
  return {
    section: [[1.24, 0.2], [1.3, 0.6], [1.325, 1.1], [1.325, 2.6], [1.28, 3.1], ...arc(1.0, 3.22, 0.28, 5, 80, 4), [0.9, 3.5], [0, 3.52]],
    nose: { rake: [[0.2, 0.2], [0.55, 0], [0.95, 0.08], [1.4, 0.32], [2.9, 1.25], [3.25, 1.5], [3.43, 1.85], [3.52, 2.6]], round: [[0, 0], [0.5, 0.1], [0.85, 0.32], [1.05, 0.56], [1.2, 0.9], [1.325, 1.6]] },
    paint: white, lid: brow, bellows: '#1d2023', open: true, gap: 0.36, coupled: 0.7, decks: [0.6], driver: true, train,
    cars: {
      cab: {
        long: 12.4, nose: true, wheels: [-6.38, 1.7], ...low, roof: (pen) => pen.box(pen.back, -0.98, 2.6, 0.98, roof), boxes: [box(-3.2, 3.8), box(1.0, 2.8, 0.3)],
        side(pen) {
          body(pen); glass(pen, [-6.1, -5.0], [-3.2, -1.85], [-1.72, -0.35], [-0.22, 1.1], [2.75, 3.65]); leaf(pen, -4.1); leaf(pen, 1.95); swoosh(pen, [[-6.3, 0.5], [-2, 0.62, 6], [1.6, 0.98, 5], [4.6, 1.16]]);
          if (red) { pen.box(3.72, 0.31, 7, 3.05, white); pen.shape([[7, 0.2], [2.9, 0.2], [3.3, 0.62], [3.15, 0.95], [3.75, 1.2], [3.62, 1.7], [4.1, 1.95], [4.02, 2.45], [4.35, 2.98], [7, 2.98]], RED, 0.03); }
          else { pen.shape([[3.72, 1.24], [3.72, 3.1], [4.5, 3.1], [7, 3.1], [7, 0.86], [5.2, 0.9, 0.5], [4.6, 1.24, 0.3]], BAND); pen.shape([[3.3, 4], [3.9, 3.05, 0.3], [4.5, 3.0, 0.2], [7, 2.9], [7, 4]], brow); pen.line([[3.72, 3.16], [4.2, 2.95, 0.3], [4.62, 1.9, 1], [4.5, 1.2, 0.5], [3.7, 1.1]], 0.12, white); }
          pen.shape([[4.62, 3.02, 0.2], [4.86, 1.9, 1], [5.3, 1.1, 0.4], [5.72, 0.84], [7, 0.84], [7, 3.02]], BAND); pen.shape([[4.78, 2.86, 0.1], [4.98, 1.95, 0.8], [5.3, 1.36], [7, 1.36], [7, 2.86]], 'glass');
        },
      },
      two: { long: 11.3, wheels: [-5.83, 5.83], ...low, side(pen) { body(pen); glass(pen, [-5.5, -4.1], [-2.45, -1.3], [-1.18, -0.06], [0.06, 1.18], [1.3, 2.45], [4.1, 5.5]); leaf(pen, -3.27); leaf(pen, 3.27); swoosh(pen, [[-5.7, 0.98], [-1, 0.62, 6], [5.7, 0.5]]); }, roof: deck, boxes: [box(-2.6, 3.4), box(2.4, 3.6, 0.3)] },
      one: { long: 11.3, wheels: [-5.83, 5.83], ...low, side(pen) { body(pen); glass(pen, [-5.5, -4.1], [-3.98, -2.45], [-2.33, -0.85], [0.85, 2.33], [2.45, 3.98], [4.1, 5.5]); leaf(pen, 0); swoosh(pen, [[-5.7, 0.98], [-1, 0.62, 6], [5.7, 0.5]]); }, roof: deck, boxes: [box(-2.2, 4.2), ...pole.boxes], bars: pole.bars },
    },
    front(pen) {
      pen.box(-1.4, 0.2, 1.4, 4, brow); pen.box(-1.4, 0.66, 1.4, 3.08, BAND); pen.shape([[-1.4, 0.2], [1.4, 0.2], [1.4, 0.98], [0.9, 0.78, 0.6], [0, 0.7, 2], [-0.9, 0.78, 0.6], [-1.4, 0.98]], chin);
      pen.shape([[-0.84, 1.34], [0.84, 1.34], [1.12, 1.9, 0.5], [1.07, 2.42, 0.05], [-1.07, 2.42, 0.05], [-1.12, 1.9, 0.5]], 'glass #1d252a', 0.2); pen.box(-0.95, 2.46, 0.95, 2.97, '#07090b', 0.05); pen.line([[0.1, 1.32], [-0.5, 1.7], [-0.62, 2.4]], 0.028, '#07090b');
      pen.both(() => { pen.disc(0.72, 1.1, 0.085, 'head'); pen.disc(0.92, 1.16, 0.05, '#c98a2b'); pen.disc(0.9, 1.02, 0.045, 'tail'); if (red) pen.box(0.68, 3.14, 0.82, 3.24, '#d8952e', 0.02); });
    },
    sign: { front: [0, 2.715, 1.75, 2], side: [] },
  };
};
const unit = ['cab', 'two', 'one', '-cab'], ottawa = make({ white: '#eceded', brow: '#e6e8e8', chin: RED, red: true, roof: '#b4b8b9' }, [...unit, ...unit]);
export default ottawa;
/** Toronto's Line 6. */
export const finch = make({ white: '#d6d8d7', brow: '#171b1f', chin: '#d6d8d7', red: false, roof: '#9ea3a5' }, unit);
