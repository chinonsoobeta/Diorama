// REM, Alstom Metropolis Saint-Laurent (since 2023): two-car sets that run alone or coupled in pairs, with nobody driving behind the black glass in its green frame.
import { arc } from './shape.js';

const WHITE = '#e6e9e8', LIME = '#8ed01c', PINE = '#1d3f39', BAND = '#1b2426', EDGE = 0.95, BELT = 1.98, TOP = 3.1;

function door(pen, x) {
  pen.box(x - 0.86, 1.0, x + 0.86, 3.24, '#0e1314', 0.09); pen.box(x - 0.83, 1.03, x + 0.83, 3.21, BAND, 0.08); pen.box(x - 0.83, 1.03, x + 0.83, BELT, WHITE); pen.box(x - 0.83, 1.43, x + 0.83, 1.49, LIME); pen.box(x - 0.014, 1.03, x + 0.014, 3.21, '#0e1314');
  for (const s of [-1, 1]) pen.box(x + s * 0.09, BELT + 0.05, x + s * 0.74, 3.08, 'glass', 0.06);
}
const model = {
  section: [[1.36, 0.7], [1.42, 0.98], [1.47, 1.6], [1.46, 2.5], [1.39, 3.2], ...arc(1.09, 3.3, 0.28, 14, 68, 4), [0.6, 3.68], [0, 3.72]],
  nose: { rake: [[0.7, 0.06], [0.98, 0], [1.06, 0.06], [1.42, 0.34], [1.6, 0.36], [2.9, 0.62], [3.4, 0.82], [3.72, 1.15]], round: [[0, 0], [0.7, 0.04], [1.1, 0.16], [1.32, 0.33], [1.47, 0.6]], more: (y, z) => 0.3 * Math.max(0, Math.min(1, (0.62 - y) / 0.2)) * Math.max(0, Math.min(1, (1.3 - z) / 0.3)) }, // the coupler hangs in a hollow
  paint: WHITE, lid: '#cfd3d2', bellows: '#1c2022', gap: 0.55, coupled: 0.9, open: true, decks: [1.1], ends: '#4a5052',
  cars: {
    cab: {
      long: 18.55, nose: true, wheels: [6.1, -6.1], wheel: 0.4, axles: 2.1, inset: 0.22,
      side(pen) {
        pen.box(pen.back, 0.66, pen.ahead, 4, WHITE); pen.box(pen.back, 0.66, pen.ahead, EDGE, '#30373a'); pen.box(pen.back, 1.43, pen.ahead, 1.49, LIME); pen.box(pen.back, BELT, pen.ahead, 3.3, BAND); pen.box(pen.back, TOP, pen.ahead, 3.42, PINE); pen.box(pen.back, 3.42, pen.ahead, 4, '#c3c8c7');
        for (const [a, b] of [[1.35, 5.2], [-4.8, -0.95], [-8.7, -7.1]]) { const n = Math.round((b - a) / 1.25), w = (b - a) / n; for (let i = 0; i < n; i++) { pen.box(a + i * w + 0.05, BELT + 0.1, a + (i + 1) * w - 0.05, 3.02, 'glass', 0.05); pen.box(a + i * w + 0.05, 2.72, a + (i + 1) * w - 0.05, 2.75, BAND); } }
        for (const x of [6.3, 0.2, -5.9]) door(pen, x);
        pen.shape([[7.72, 3.5], [8.02, BELT], [8.2, 1.62], [8.6, 1.4], [9.4, 1.4], [9.4, 4], [7.55, 4]], LIME); pen.shape([[8.2, 1.62], [8.6, 1.4], [9.4, 1.3], [9.4, 1.42], [8.62, 1.52]], '#6ba512');
      },
      roof(pen) { pen.box(pen.back, -2, pen.ahead, 2, '#cfd3d2'); pen.box(7.45, -2, pen.ahead, 2, LIME); for (const x of [-7.5, -2.6, 5.2]) pen.box(x - 1.3, -0.75, x + 1.3, 0.75, '#b4baba', 0.08); },
      boxes: [[5.2, 0, 3.7, 2.4, 1.5, 0.14, '#bcc2c1'], [-2.6, 0, 3.7, 2.4, 1.5, 0.14, '#bcc2c1'], [9.0, 0, 0.42, 0.7, 0.4, 0.3, '#54524a'], ...[-1, 1].map((s) => [8.92, s * 0.98, 0.62, 0.62, 0.66, 0.34, '#24292c'])],
      bars: [[-6.6, 0.55, 3.75, -7.6, 0.45, 4.35, 0.06, '#8a3a34'], [-6.6, -0.55, 3.75, -7.6, -0.45, 4.35, 0.06, '#8a3a34'], [-7.6, 0.5, 4.35, -6.7, 0.5, 4.95, 0.05, '#5b6163'], [-7.6, -0.5, 4.35, -6.7, -0.5, 4.95, 0.05, '#5b6163'], [-6.7, -0.85, 4.95, -6.7, 0.85, 4.95, 0.07, '#2d3234']], // the pantograph
    },
  },
  front(pen) {
    pen.box(-1.6, 0.6, 1.6, 4, LIME); pen.shape([[-1.6, 0.6], [-1.6, 1.5], [-1.2, 1.44, 0.3], [0, 1.3, 3], [1.2, 1.44, 0.3], [1.6, 1.5], [1.6, 0.6]], WHITE); pen.box(-1.6, 0.6, 1.6, EDGE, '#24292c'); pen.shape([[-0.62, 0.6], [-0.5, 1.12, 0.1], [0.5, 1.12, 0.1], [0.62, 0.6]], '#0d1011');
    for (const z of [0.72, 0.8, 0.88]) pen.both(() => pen.box(0.68, z, 1.34, z + 0.025, '#0c0e0f'));
    pen.shape([[0, 1.45, 3], [1.02, 1.6, 0.25], [1.26, 2.2, 0.4], [1.24, 3.3, 0.22], [0.8, 3.56, 0.6], [0, 3.62, 3], [-0.8, 3.56, 0.6], [-1.24, 3.3, 0.22], [-1.26, 2.2, 0.4], [-1.02, 1.6, 0.25]], '#0b0e10');
    pen.box(-0.62, 1.86, 0.62, 2.98, 'glass #1b2429', 0.07); pen.both(() => pen.shape([[0.67, 1.9, 0.1], [1.06, 2.06, 0.2], [1.17, 2.98, 0.05], [0.67, 2.98, 0.05]], 'glass #161e22'));
    pen.box(-0.94, 3.03, 0.94, 3.54, '#2b3134', 0.05); pen.box(-0.91, 3.05, 0.91, 3.52, '#07090a', 0.04);
    pen.both(() => { for (let i = 0; i < 6; i++) { const y = 0.5 + i * 0.105, z = 1.6 + i * 0.022; pen.shape([[y, z], [y + 0.045, z], [y + 0.095, z + 0.19], [y + 0.05, z + 0.19]], 'both'); } });
  },
  sign: { front: [0, 3.285, 1.75, 2] },
};
/** Two sets coupled together, as in the rush hours. */
export default { ...model, train: ['cab', '-cab', 'cab', '-cab'] };
/** One set, as at other times. */
export const two = { ...model, train: ['cab', '-cab'] };
