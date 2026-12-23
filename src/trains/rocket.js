// Toronto's subway, Toronto Rocket (Bombardier, since 2011): six open cars, or four on the Sheppard line, in brushed steel, with a white front under a black dome.
import { arc } from './shape.js';

const STEEL = 'steel #a3a8ab', PALE = '#d9dcdc', DARK = '#14181b', EDGE = 1.0;

function door(pen, x) {
  pen.box(x - 0.8, EDGE, x + 0.8, 3.14, '#5b6165', 0.05); pen.box(x - 0.77, EDGE + 0.03, x + 0.77, 3.11, 'steel #b3b8ba', 0.04); pen.box(x - 0.012, EDGE + 0.03, x + 0.012, 3.11, DARK);
  for (const s of [-1, 1]) { pen.box(x + s * 0.12, 1.9, x + s * 0.62, 3.0, DARK, 0.12); pen.box(x + s * 0.155, 1.935, x + s * 0.585, 2.965, 'glass', 0.1); pen.box(x + s * 0.2, 2.02, x + s * 0.4, 2.14, '#d8c02a', 0.02); }
}
const pane = (pen, x, h) => { pen.box(x - h, 1.88, x + h, 2.98, DARK, 0.14); pen.box(x - h + 0.05, 1.93, x + h - 0.05, 2.93, 'glass', 0.11); };
function side(pen, doors, windows) {
  pen.box(pen.back, 0.86, pen.ahead, 4, STEEL); pen.box(pen.back, 0.86, pen.ahead, 1.02, '#6e7477'); pen.box(pen.back, 3.2, pen.ahead, 3.235, '#7d8386'); pen.box(pen.back, 3.36, pen.ahead, 4, '#5d6467'); pen.box(pen.back, 1.52, pen.ahead, 1.535, '#8b9194');
  for (const x of windows) pane(pen, x, 0.88); for (const x of doors) door(pen, x);
}
const roof = (pen) => { for (const x of [-6.6, 0, 6.6]) pen.box(x - 1.7, -0.7, x + 1.7, 0.7, '#4a5154', 0.08); };
const under = { wheels: [7.6, -7.6], wheel: 0.36, axles: 2.1, inset: 0.3 };

const model = {
  section: [[1.5, 0.9], [1.55, 1.1], [1.57, 1.7], [1.55, 2.6], [1.49, 3.14], ...arc(1.12, 3.16, 0.37, 10, 68, 5), [0.7, 3.6], [0, 3.645]],
  nose: { rake: [[0.9, 0.02], [1.1, 0], [1.5, 0.05], [2.0, 0.2], [3.0, 0.66], [3.4, 0.98], [3.645, 1.6]], round: [[0, 0], [0.7, 0.07], [1.15, 0.24], [1.4, 0.48], [1.57, 0.85]] },
  paint: '#a3a8ab', lid: '#5d6467', bellows: '#1d2124', open: true, gap: 0.5, decks: [1.105], driver: true,
  cars: {
    cab: {
      long: 22.78, nose: true, ...under,
      side(pen) {
        side(pen, [7.45, 2.05, -3.35, -8.75], [4.75, -0.65, -6.05]);
        pen.shape([[8.75, 0.86], [8.75, 3.3], [9.2, 3.3], [9.6, 3.24], [11.5, 3.0], [11.5, 0.86]], PALE); pen.shape([[8.9, 4], [8.95, 3.34], [9.6, 3.24, 0.2], [10.3, 2.75, 0.3], [10.62, 1.9], [11.5, 1.6], [11.5, 4]], '#121619');
        pen.box(9.0, 1.05, 9.72, 3.14, '#8f9598', 0.06); pen.box(9.03, 1.08, 9.69, 3.11, '#cdd1d1', 0.05); pen.box(9.14, 2.0, 9.58, 2.98, DARK, 0.1); pen.box(9.18, 2.04, 9.54, 2.94, 'glass', 0.08); pen.box(9.86, 1.35, 9.92, 2.6, '#767c80');
      },
      roof(pen) { roof(pen); pen.box(8.9, -2, pen.ahead, 2, '#121619'); },
      boxes: [[10.9, 0, 0.42, 0.7, 0.4, 0.3, '#383d40'], [10.98, 0, 0.8, 0.7, 1.9, 0.12, '#1e2326']],
    },
    mid: { long: 22.4, ...under, side(pen) { side(pen, [8.4, 2.8, -2.8, -8.4], [5.6, 0, -5.6]); pen.both(() => pane(pen, 10.15, 0.5)); }, roof },
  },
  front(pen) {
    pen.box(-1.7, 0.6, 1.7, 4, PALE); pen.box(-1.7, 0.6, 1.7, 0.98, '#b9bdbd'); pen.shape([[-0.85, 0.6], [-0.85, 1.1, 0.06], [0.85, 1.1, 0.06], [0.85, 0.6]], '#1a1e21'); for (let y = -0.72; y < 0.7; y += 0.2) pen.shape([[y, 1.0], [y + 0.1, 1.0], [y + 0.16, 1.06], [y + 0.06, 1.06]], '#d2b21f');
    pen.shape([[0, 1.5, 2], [0.75, 1.6, 0.4], [1.24, 2.1, 0.4], [1.42, 2.8, 0.3], [1.6, 3.2], [1.6, 4], [-1.6, 4], [-1.6, 3.2], [-1.42, 2.8, 0.3], [-1.24, 2.1, 0.4], [-0.75, 1.6, 0.4]], '#0f1316');
    pen.box(-0.4, 1.72, 0.4, 2.88, 'glass #1c252a', 0.06); pen.box(-0.91, 2.93, 0.91, 3.43, '#050607', 0.04);
    pen.both(() => {
      pen.shape([[0.5, 1.76, 0.08], [0.78, 1.82, 0.2], [1.13, 2.2, 0.3], [1.26, 2.82, 0.15], [0.5, 2.88, 0.06]], 'glass #1c252a'); pen.line([[0.45, 1.1], [0.45, 1.54]], 0.03, '#1a1e21'); pen.line([[0.95, 1.56], [0.86, 1.95], [0.6, 2.3]], 0.025, '#07090a', 0.1);
      pen.disc(1.08, 3.24, 0.085, '#8c9296'); pen.disc(1.08, 3.24, 0.065, 'both'); pen.disc(1.22, 3.1, 0.06, '#8c9296'); pen.shape([[1.02, 1.0], [1.02, 1.34, 0.08], [1.36, 1.42, 0.1], [1.42, 1.0]], '#22272a'); pen.disc(1.2, 1.2, 0.125, '#a5abad'); pen.disc(1.2, 1.2, 0.1, 'both');
    });
  },
  sign: { front: [0, 3.18, 1.75, 2] },
};
/** Six cars, as on Line 1. */
export default { ...model, train: ['cab', 'mid', 'mid', 'mid', 'mid', '-cab'] };
/** Four, as on Line 4. */
export const four = { ...model, train: ['cab', 'mid', 'mid', '-cab'] };
