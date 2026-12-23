// UP Express, Nippon Sharyo DMU (since 2015): two or three cars in silver with bands of bronze and gold, and a sloping front behind one wide windscreen.
import { arc } from './shape.js';
import { band, door, windows } from './coach.js';

const SILVER = 'steel #c3c7cb', BRONZE = '#5f5a45', GOLD = '#a9a45c', ORANGE = '#d98a3a', DARK = '#15191b';
function side(pen, end) {
  band(pen, 1.0, 5, SILVER); band(pen, 1.0, 1.32, BRONZE); band(pen, 1.32, 1.52, GOLD); band(pen, 1.52, 1.55, ORANGE); band(pen, 3.42, 3.45, ORANGE); band(pen, 3.45, 3.62, GOLD); band(pen, 3.62, 5, BRONZE);
  windows(pen, -3.7, 3.7, 2.05, 3.02, 5, 0.3); windows(pen, -11.8, -7.6, 2.05, 3.02, 3, 0.3); windows(pen, 7.6, end, 2.05, 3.02, end > 10 ? 3 : 1, 0.3);
  for (const x of [-5.6, 5.6]) { pen.box(x - 0.98, 1.1, x + 0.98, 3.42, 'steel #a4a9ad', 0.04); door(pen, x, 1.14, 3.24, 'steel #b9bec2', 0.74); }
}
const under = { long: 25.4, wheels: [8.9, -8.9], wheel: 0.42, axles: 2.6, inset: 0.3 }, roof = (pen) => { for (const x of [-7, -2, 3]) pen.box(x - 1.6, -0.9, x + 1.6, 0.9, '#8b8d84', 0.06); };
const boxes = [[-6.5, 0, 4.0, 3.4, 1.7, 0.24, '#a3a59b'], [1.5, 0, 4.0, 4.2, 1.7, 0.24, '#a3a59b']];
const model = {
  section: [[1.46, 1.0], [1.52, 1.4], [1.52, 3.2], [1.47, 3.5], ...arc(1.1, 3.6, 0.36, 12, 62, 4), [0.7, 4.0], [0, 4.06]],
  nose: { rake: [[1.0, 0.1], [1.35, 0], [2.0, 0.12], [2.2, 0.24], [3.3, 1.05], [3.8, 1.5], [4.06, 2.2]], round: [[0, 0], [0.8, 0.06], [1.2, 0.2], [1.52, 0.5]] },
  paint: '#c3c7cb', lid: '#77766a', bellows: '#1c1f21', open: true, gap: 0.5, decks: [1.22], driver: true, ends: '#4a4a40',
  cars: {
    mid: { ...under, side(pen) { side(pen, 11.8); }, roof, boxes },
    cab: {
      ...under, nose: true, roof,
      side(pen) { side(pen, 9.4); pen.shape([[11.9, 1.0], [11.5, 2.0], [10.6, 3.62], [10.6, 5], [13, 5], [13, 1.0]], BRONZE, 0.3); pen.shape([[9.75, 2.05], [9.75, 3.02], [10.75, 3.02], [11.35, 2.05]], DARK, 0.1); pen.shape([[9.8, 2.1], [9.8, 2.97], [10.72, 2.97], [11.26, 2.1]], 'glass', 0.08); },
      boxes: [...boxes, [12.3, 0, 0.6, 0.8, 0.4, 0.34, '#33383a'], [12.1, 0, 0.3, 0.4, 2.3, 0.4, '#202527']],
    },
  },
  front(pen) {
    pen.box(-2, 0.9, 2, 5, BRONZE); pen.shape([[-1.3, 1.25], [-1.12, 2.0], [1.12, 2.0], [1.3, 1.25]], '#c3c7cb', 0.08); pen.box(-2, 0.9, 2, 1.2, '#3c3a30');
    pen.shape([[1.3, 2.08, 0.12], [1.2, 3.64, 0.16], [-1.2, 3.64, 0.16], [-1.3, 2.08, 0.12]], '#0d1012'); pen.box(-0.42, 2.14, 0.42, 3.02, 'glass #1b2328', 0.05); pen.both(() => pen.shape([[0.47, 2.14, 0.05], [1.2, 2.14, 0.1], [1.15, 3.02, 0.06], [0.47, 3.02, 0.05]], 'glass #1b2328'));
    pen.box(-0.91, 3.07, 0.91, 3.58, '#050607', 0.04); pen.box(-0.26, 3.7, 0.26, 3.88, '#2b2b25', 0.08);
    pen.both(() => { pen.disc(0.12, 3.79, 0.075, 'head'); pen.box(0.96, 1.32, 1.36, 1.92, DARK, 0.12); pen.disc(1.15, 1.74, 0.13, 'both'); pen.disc(1.15, 1.46, 0.1, 'both'); });
  },
  sign: { front: [0, 3.325, 1.75, 2] },
};
export default { ...model, train: ['cab', 'mid', '-cab'] };
export const two = { ...model, train: ['cab', '-cab'] };
