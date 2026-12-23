// Toronto's subway, T1 (Bombardier, 1995 to 2001): married pairs in ribbed aluminium, flat fronts with a door in the middle and a sign above it. Six cars on Line 2.
import { arc } from './shape.js';

const ALU = 'steel #a7abab', RIB = 'steel #8a8f90', DARK = '#15191b', EDGE = 1.0;

const pane = (pen, a, b) => { pen.box(a, 1.92, b, 2.9, 'steel #6f7576', 0.14); pen.box(a + 0.05, 1.97, b - 0.05, 2.85, 'glass', 0.11); };
function door(pen, x) {
  pen.box(x - 0.61, EDGE, x + 0.61, 3.06, '#4a4f51', 0.05); pen.box(x - 0.57, EDGE + 0.02, x + 0.57, 3.02, 'steel #9da2a3', 0.03); pen.box(x - 0.012, EDGE + 0.02, x + 0.012, 3.02, DARK);
  for (const s of [-1, 1]) { pen.box(x + s * 0.1, 1.82, x + s * 0.47, 2.86, DARK, 0.09); pen.box(x + s * 0.13, 1.85, x + s * 0.44, 2.83, 'glass', 0.07); }
}
export default {
  section: [[1.55, 0.86], [1.57, 1.0], [1.57, 2.75], [1.53, 3.02], ...arc(1.1, 3.04, 0.42, 10, 60, 5), [0.8, 3.56], [0.4, 3.63], [0, 3.65]],
  nose: { rake: [[0.86, 0], [3.0, 0], [3.4, 0.08], [3.65, 0.24]], round: [[0, 0], [0.4, 0.01], [1.2, 0.1], [1.45, 0.17], [1.57, 0.28]] },
  paint: '#a7abab', lid: '#767c7d', ends: '#6d7374', gap: 0.55, decks: [1.1], driver: true,
  train: ['cab', '-cab', 'cab', '-cab', 'cab', '-cab'], // a pair stands back to back, with a cab at either end
  cars: { cab: {
    long: 22.45, nose: true, wheels: [7.5, -7.5], wheel: 0.36, axles: 2.1, inset: 0.3,
    side(pen) {
      pen.box(pen.back, 0.84, pen.ahead, 4, ALU); for (let z = 0.94; z < 1.74; z += 0.1) { pen.box(pen.back, z, pen.ahead, z + 0.045, RIB); pen.box(pen.back, z + 0.045, pen.ahead, z + 0.06, 'steel #c3c7c7'); }
      pen.box(pen.back, 1.78, pen.ahead, 1.8, RIB); pen.box(pen.back, 3.1, pen.ahead, 3.125, RIB); pen.box(pen.back, 3.3, pen.ahead, 4, '#7e8485');
      for (const x of [5.45, 0, -5.45]) for (const s of [-1, 1]) pane(pen, x + (s < 0 ? -0.98 : 0.09), x + (s < 0 ? -0.09 : 0.98));
      pane(pen, -10.75, -9.35); pane(pen, 9.35, 10.55); pen.box(9.94, 1.96, 9.98, 2.86, '#6f7576');
      for (const x of [8.15, 2.72, -2.72, -8.15]) door(pen, x);
    },
    roof(pen) { for (const x of [-6, 0, 6]) pen.box(x - 1.5, -0.6, x + 1.5, 0.6, '#686e70', 0.06); },
    boxes: [[11.0, 0, 0.45, 0.6, 0.4, 0.28, '#2e3234'], [11.2, 0, 0.86, 0.22, 1.9, 0.1, '#24292b'], ...[-1, 1].flatMap((s) => [1.16, 1.42, 1.68].map((z) => [11.24, s * 1.05, z, 0.12, 0.72, 0.06, '#7f8586']))], // guards that keep people out of the gap between two cars
    bars: [-1, 1].flatMap((s) => [[11.3, s * 0.52, 1.2, 11.3, s * 0.52, 2.1, 0.035, '#c3c7c7'], [11.26, s * 1.38, 1.1, 11.26, s * 1.38, 1.86, 0.05, '#8d9394']]),
  } },
  front(pen) {
    pen.box(-1.7, 0.8, 1.7, 4, ALU); pen.box(-1.7, 0.8, 1.7, 0.98, '#3a3f41'); 
    pen.box(-0.42, 0.98, 0.42, 2.93, '#22272a', 0.05); pen.box(-0.36, 1.0, 0.36, 2.88, 'steel #8f9495', 0.05); pen.box(-0.22, 1.86, 0.22, 2.72, DARK, 0.1); pen.box(-0.18, 1.9, 0.18, 2.68, 'glass', 0.08);
    for (const z of [1.35, 1.6, 1.85]) pen.line([[-0.4, z + 0.12], [0, z - 0.04], [0.4, z + 0.12]], 0.025, '#101315', 0.3); // chains across the door
    pen.box(-0.92, 2.97, 0.92, 3.5, '#6b7172', 0.03); pen.box(-0.88, 3.0, 0.88, 3.47, '#060708', 0.02);
    pen.both(() => {
      pen.box(0.62, 1.82, 1.36, 2.82, '#25292b', 0.16); pen.box(0.67, 1.87, 1.31, 2.77, 'glass #1b2327', 0.13);
      pen.box(0.95, 3.04, 1.36, 3.24, '#3a3f41', 0.03); pen.disc(1.05, 3.14, 0.08, 'head'); pen.disc(1.25, 3.14, 0.08, 'tail'); pen.disc(1.28, 1.05, 0.09, '#5b6162'); pen.disc(1.28, 1.05, 0.075, 'both');
    });
  },
  sign: { front: [0, 3.235, 1.7, 2] },
};
