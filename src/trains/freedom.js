// The Flexity Freedom (Alstom, once Bombardier): low, black in front over a pale bumper. Waterloo's ION has five sections and two cabs, Line 5 pairs of one-cab cars back to back, Edmonton's Valley Line seven sections.
import { arc } from './shape.js';
import { arm, door, panes } from './trams.js';

const BAND = '#13171b', LOW = 1.12;
/** `skirt`, `line` above it, `edge` of the roof, `pillar` beside the windscreen, `brow` over it, `lights` in the brow, `TOP` of the windows, `rim` along the roof, `leafs` for the doors by the cab. */
const make = ({ skirt, line, edge, pillar, brow, lights, roof = '#9ea3a5', TOP = 3.08, rim, leafs = '#1d2327' }, train, two) => {
  const step = line === skirt ? LOW : 0.84;
  const body = (pen) => { pen.box(pen.back, 0.2, pen.ahead, LOW, skirt); pen.box(pen.back, step, pen.ahead, LOW, line); pen.box(pen.back, LOW, pen.ahead, TOP, BAND); pen.box(pen.back, TOP, pen.ahead, 3.8, edge); pen.box(pen.back, 0.2, pen.ahead, 0.27, '#4b5053'); if (rim) pen.box(pen.back, 3.36, pen.ahead, 3.8, rim); };
  const glass = (pen, ...list) => panes(pen, LOW + 0.1, TOP - 0.08, list, 0.05), leaf = (pen, x) => door(pen, x, 0.3, TOP, '#1d2327', { sill: 0.5, line: '#6d7376' });
  const single = (pen, x) => { pen.box(x - 0.44, 0.28, x + 0.44, TOP + 0.02, '#6d7376', 0.03); pen.box(x - 0.42, 0.3, x + 0.42, TOP, leafs, 0.03); pen.box(x - 0.31, 0.62, x + 0.31, TOP - 0.12, 'glass', 0.06); };
  const deck = (pen) => { pen.box(pen.back, -1.0, pen.ahead, 1.0, roof); }, pole = arm(0.7, 3.62), low = { wheel: 0.3, axles: 1.85, inset: 0.12 }, box = (x, long) => [x, 0, 3.5, long, 1.7, 0.24, '#bcc0c1'];
  const middle = { long: 3.5, wheels: [0], ...low, side(pen) { body(pen); glass(pen, [-1.6, -0.05], [0.05, 1.6]); }, roof: deck };
  const front = (pen) => {
    pen.box(-1.4, 0.2, 1.4, 1.3, skirt); if (step < LOW) pen.box(-1.4, 0.76, 1.4, 1.3, line); pen.box(-1.4, 1.2, 1.4, 4, pillar); pen.shape([[-1.4, 1.06], [-0.9, 0.98, 0.5], [0, 0.94, 2], [0.9, 0.98, 0.5], [1.4, 1.06], [1.2, 1.8, 0.6], [1.12, 3.0], [-1.12, 3.0], [-1.2, 1.8, 0.6]], BAND); pen.box(-1.4, 3.02, 1.4, 4, brow); pen.box(-1.12, 2.8, 1.12, 3.1, brow);
    pen.shape([[-1.0, 1.42], [1.0, 1.42], [1.09, 1.9], [1.05, 2.45, 0.05], [-1.05, 2.45, 0.05], [-1.09, 1.9]], 'glass #1b2228', 0.12); pen.box(-0.95, 2.49, 0.95, 3.0, '#07090b', 0.04); pen.line([[-0.25, 1.4], [0.35, 1.72], [0.6, 2.4]], 0.028, '#07090b');
    pen.both(() => { pen.disc(0.62, 1.17, 0.07, 'head'); pen.disc(0.82, 1.18, 0.06, 'head'); pen.disc(1.0, 1.2, 0.05, 'tail'); pen.disc(0.44, 1.16, 0.045, '#c98a2b'); if (lights) pen.disc(0.62, 3.2, 0.05, lights); }); pen.box(-0.5, 0.32, 0.5, 0.33, '#6d7376');
  };
  return {
    section: [[1.24, 0.2], [1.3, 0.6], [1.325, 1.1], [1.325, 2.6], [1.28, 3.1], ...arc(1.0, 3.22, 0.28, 5, 80, 4), [0.9, 3.5], [0, 3.52]],
    nose: { rake: [[0.2, 0.14], [0.5, 0], [0.95, 0.06], [1.4, 0.2], [2.9, 0.72], [3.25, 0.86], [3.42, 1.1], [3.52, 1.8]], round: [[0, 0], [0.6, 0.08], [0.95, 0.25], [1.14, 0.48], [1.24, 0.75], [1.325, 1.15]] },
    paint: edge, lid: brow, bellows: '#1b1e21', open: true, gap: 0.4, coupled: 0.7, decks: [0.35], driver: true, train,
    cars: {
      cab: {
        long: 7.25, nose: true, wheels: [-1.3], ...low, roof: (pen) => pen.box(pen.back, -1.0, 1.4, 1.0, roof), boxes: [box(-1.0, 3.6)],
        side(pen) {
          body(pen); glass(pen, [-3.45, -2.1], [-2.0, -0.6], [-0.5, 0.6]);
          pen.shape([[1.86, LOW], [1.86, TOP - 0.02], [2.3, TOP, 0.5], [2.86, 2.5, 0.4], [3.1, 1.2], [3.1, 1.02], [4, 0.94], [4, 4], [1.86, 4]], pillar); pen.box(1.86, TOP, 2.3, 4, edge); pen.shape([[1.5, 4], [2.1, 3.2, 0.5], [2.9, 2.96], [4, 2.96], [4, 4]], brow); // the pillar runs from the roof down into the bumper
          pen.shape([[1.6, LOW], [1.6, TOP], [2.0, TOP - 0.02, 0.35], [2.4, 2.3, 0.4], [2.7, LOW]], BAND); single(pen, 1.15); pen.shape([[1.68, 1.24], [1.68, TOP - 0.12], [1.97, TOP - 0.14, 0.25], [2.3, 2.3, 0.4], [2.59, 1.24]], 'glass', 0.06); pen.shape([[2.92, 2.97], [3.06, 2.4], [3.2, 1.9], [3.3, 1.08], [4, 0.96], [4, 2.97]], BAND);
        },
      },
      door: { long: 5.6, side(pen) { body(pen); if (two) { glass(pen, [-2.7, -2.2], [-0.6, 0.6], [2.2, 2.7]); leaf(pen, -1.4); leaf(pen, 1.4); } else { glass(pen, [-2.65, -0.85], [0.85, 2.65]); leaf(pen, 0); } }, roof: deck, boxes: [box(0, 4.2)] },
      mid: { ...middle, boxes: [box(-0.2, 2.6)] }, pole: { ...middle, boxes: pole.boxes, bars: pole.bars },
      end: { // no cab: a plain back with a window, always coupled to the other car's
        long: 7.25, nose: { rake: [[0.2, 0.1], [0.6, 0], [2.9, 0.12], [3.3, 0.3], [3.52, 0.9]], round: [[0, 0], [0.9, 0.04], [1.18, 0.16], [1.325, 0.45]] }, wheels: [-1.3], ...low, roof: deck, boxes: [box(-0.6, 4.4)],
        side(pen) { body(pen); glass(pen, [-3.45, -2.1], [-2.0, -0.6], [-0.5, 0.6], [1.9, 3.1]); single(pen, 1.15); },
        front(pen) { pen.box(-1.4, 0.2, 1.4, LOW, skirt); pen.box(-1.4, LOW, 1.4, 4, BAND); pen.box(-0.9, 1.4, 0.9, 2.8, 'glass', 0.08); pen.both(() => pen.disc(1.05, 1.0, 0.06, 'tail')); },
      },
    },
    front, sign: { front: [0, 2.745, 1.78, 2], side: [] },
  };
};
const five = ['cab', 'door', 'pole', 'door', '-cab'], seven = ['cab', 'door', 'mid', 'door', 'pole', 'door', '-cab'], VALLEY = { skirt: '#2450b4', line: '#e9ebec', edge: '#e4e7e9', pillar: '#e9ebec', brow: '#2b3035', lights: '#3d8cff', TOP: 2.84, rim: '#2450b4', leafs: '#dfe2e3' };

/** Waterloo. */
export const ion = make({ skirt: '#d3d6d7', line: '#d3d6d7', edge: '#2d62b8', pillar: '#d3d6d7', brow: '#1c2c4c' }, five);
/** Toronto's Line 5. */
export const eglinton = make({ skirt: '#d9dbda', line: '#d9dbda', edge: '#23282c', pillar: '#d9dbda', brow: '#14181b', lights: '#3d8cff', roof: '#7d8386' }, ['cab', 'door', 'pole', 'door', '-end', 'end', 'door', 'pole', 'door', '-cab']);
/** Edmonton: one car, and two on every third train. */
export const valley = make(VALLEY, seven, true), valleyTwo = make(VALLEY, [...seven, ...seven], true);
export default ion;
