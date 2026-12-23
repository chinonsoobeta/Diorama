// Montréal métro, MR-73 (Bombardier, 1976 to 1980): three-car sets, nine or six to a train, blue with a white belt, a big arched windscreen and lamps one above the other.
import { arc } from './shape.js';
import { tyres } from './azur.js';

const BLUE = '#3a80b4', DEEP = '#2c6a99', WHITE = '#e0ddd2', RUBBER = '#14181b', DARK = '#15181b', EDGE = 0.74, LOW = 1.52, BELT = 1.98;

function door(pen, x) {
  pen.box(x - 0.68, 0.92, x + 0.68, 3.16, DEEP, 0.05); pen.box(x - 0.65, 0.95, x + 0.65, 3.12, BLUE, 0.04); pen.box(x - 0.65, LOW, x + 0.65, BELT, WHITE); pen.box(x - 0.012, 0.95, x + 0.012, 3.12, DARK);
  for (const s of [-1, 1]) { pen.box(x + s * 0.08, 2.08, x + s * 0.58, 3.04, RUBBER, 0.12); pen.box(x + s * 0.12, 2.12, x + s * 0.54, 3.0, 'glass', 0.1); }
}
const pane = (pen, a, b) => { pen.box(a, 2.1, b, 2.98, RUBBER, 0.14); pen.box(a + 0.05, 2.15, b - 0.05, 2.93, 'glass', 0.11); pen.box(a + 0.06, 2.72, b - 0.06, 2.75, RUBBER); };
function side(pen, doors, windows) {
  pen.box(pen.back, 0, pen.ahead, EDGE, 'none'); pen.box(pen.back, EDGE, pen.ahead, 3.8, BLUE); pen.box(pen.back, LOW, pen.ahead, BELT, WHITE); pen.box(-3.75, 0.36, 3.75, EDGE, DARK);
  for (const x of [-2.4, -0.6, 1.4]) pen.box(x - 0.7, 0.84, x + 0.7, 1.12, DEEP, 0.03);
  for (const x of [5.35, -5.35]) pen.shape([[x - 1.75, 0.3], [x - 1.75, 0.9, 0.2], [x - 1.45, 1.1, 0.2], [x + 1.45, 1.1, 0.2], [x + 1.75, 0.9, 0.2], [x + 1.75, 0.3]], DARK); tyres(pen, [5.35, -5.35], 0.8);
  for (const [a, b] of windows) { pane(pen, a, b); pen.box(a + 0.1, 1.99, b - 0.1, 2.05, DARK); }
  for (const x of doors) door(pen, x);
}
const roof = (pen) => { for (const x of [-5.5, -1.8, 1.8, 5.5]) pen.box(x - 0.8, -0.4, x + 0.8, 0.4, '#3a444b', 0.08); pen.both(() => pen.box(pen.back, 0.86, pen.ahead, 1.3, '#386f98')); };

const model = {
  section: [[1.21, 0.5], [1.235, 1.0], [1.25, 1.7], [1.23, 2.6], [1.17, 3.12], ...arc(0.84, 3.2, 0.32, 12, 66, 4), [0.6, 3.57], [0.3, 3.64], [0, 3.66]],
  nose: { rake: [[0.5, 0.34], [1.3, 0.16], [1.5, 0], [2.0, 0], [2.06, 0.03], [3.3, 0.3], [3.5, 0.4], [3.66, 0.62]], round: [[0, 0], [0.7, 0.05], [1.08, 0.13], [1.19, 0.2], [1.25, 0.32]] },
  paint: BLUE, lid: '#46525a', gap: 0.55, coupled: 0.8, decks: [1.12], driver: true, ends: '#2a5b80',
  cars: {
    cab: {
      long: 16.7, nose: true, wheels: [5.35, -5.35], wheel: 0.5, axles: 2, inset: 0.05,
      side(pen) {
        side(pen, [5.05, 1.05, -2.95, -6.95], [[2.0, 4.1], [-2.0, 0.1], [-6.0, -3.9]]);
        pen.shape([[6.15, 0.95, 0.12], [6.15, 3.16, 0.12], [6.95, 3.16, 0.12], [6.95, 0.95, 0.12]], DEEP); pen.shape([[6.18, 0.98, 0.1], [6.18, 3.13, 0.1], [6.92, 3.13, 0.1], [6.92, 0.98, 0.1]], BLUE); pen.box(6.18, LOW, 6.92, BELT, WHITE); pen.box(6.34, 2.1, 6.78, 3.02, RUBBER, 0.12); pen.box(6.39, 2.15, 6.73, 2.97, 'glass', 0.1); pen.box(6.82, 1.72, 6.87, 2.0, '#4a4f53');
        pen.box(7.1, 0.5, 8.6, EDGE + 0.02, BLUE);
      },
      roof, boxes: [[8.0, 0, 0.5, 0.75, 0.36, 0.24, '#43484c'], [8.05, 0, 0.76, 0.6, 0.62, 0.12, '#22262a']],
    },
    mid: { long: 16.0, wheels: [5.35, -5.35], wheel: 0.5, axles: 2, inset: 0.05, side(pen) { side(pen, [6.0, 2.0, -2.0, -6.0], [[2.95, 5.05], [-1.05, 1.05], [-5.05, -2.95]]); }, roof },
  },
  front(pen) {
    pen.box(-1.4, 0.4, 1.4, 3.8, BLUE); pen.shape([[-0.62, 0.3], [-0.56, 1.02], [0.56, 1.02], [0.62, 0.3]], '#0e1113', 0.06); pen.box(-1.0, 1.24, 1.0, 1.27, DEEP);
    pen.box(-1.4, LOW, 1.4, BELT - 0.02, WHITE); pen.box(-1.4, BELT - 0.04, 1.4, BELT + 0.04, BLUE);
    pen.shape([[0, 3.62, 3], [1.02, 3.42, 0.3], [1.15, 2.08, 0.08], [-1.15, 2.08, 0.08], [-1.02, 3.42, 0.3]], RUBBER); pen.shape([[0, 3.56, 3], [0.97, 3.37, 0.28], [1.1, 2.12, 0.07], [-1.1, 2.12, 0.07], [-0.97, 3.37, 0.28]], 'glass #20292e');
    pen.box(-1.02, 2.94, 1.02, 3.2, RUBBER); pen.box(-0.9, 2.96, 0.9, 3.45, '#07090a', 0.05); // the real one shows no destination here
    pen.both(() => { pen.box(0.88, 1.44, 1.2, 2.0, '#0c0f11', 0.05); pen.disc(1.04, 1.84, 0.1, '#8c9194'); pen.disc(1.04, 1.84, 0.085, 'head'); pen.disc(1.04, 1.6, 0.1, '#8c9194'); pen.disc(1.04, 1.6, 0.085, 'tail'); });
    pen.line([[0.8, 2.12], [0.35, 2.3], [-0.5, 2.36]], 0.025, '#0a0c0d', 0.1);
  },
  sign: { front: [0, 3.2, 1.72, 2] },
};
/** Nine cars, as on the green and the yellow line. */
export default { ...model, train: ['cab', 'mid', '-cab', 'cab', 'mid', '-cab', 'cab', 'mid', '-cab'] };
/** Six, as on the blue line. */
export const six = { ...model, train: ['cab', 'mid', '-cab', 'cab', 'mid', '-cab'] };
