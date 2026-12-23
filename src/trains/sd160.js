// The Siemens SD160 (since 2001): white, with narrow panes in the doors and a tall fairing on the roof. Calgary's has a red wave, Edmonton's a blue band and a front that leans back.
import { arm, coupler, panes } from './trams.js';

const H = 11.8, DARK = '#15191c', RED = '#cf2230', TAN = '#8d7f74', CREAM = '#efece4', WHITE = '#eeece5', BLUE = '#2747a0', GREY = '#8e9296';

/** Windows in dark rims, and doors that wear what the body wears: only seams and panes are drawn. */
function openings(pen) {
  const list = [[-5.4, -4.1], [-2.0, -0.95], [-0.78, 0.27], [0.44, 1.49]]; for (const [a, b] of list) pen.box(a - 0.06, 1.63, b + 0.06, 2.81, DARK, 0.17); panes(pen, 1.69, 2.75, list, 0.12);
  for (const x of [-3.05, 2.42]) { for (const at of [-0.67, 0, 0.67]) pen.box(x + at - 0.014, 0.94, x + at + 0.014, 3.02, '#4a4e50'); pen.box(x - 0.67, 3.0, x + 0.67, 3.03, '#4a4e50'); for (const at of [-0.33, 0.33]) { pen.box(x + at - 0.17, 1.42, x + at + 0.17, 2.8, DARK, 0.15); pen.box(x + at - 0.12, 1.47, x + at + 0.12, 2.75, 'glass', 0.11); } }
}
const roof = (pen) => { pen.box(pen.back, -0.6, 3.2, 0.6, '#a5a9aa'); };
const half = (side) => ({ long: H, nose: true, wheels: [-6.05, 1.67], wheel: 0.34, axles: 1.8, inset: 0.1, side, roof }), pole = arm(-3.6, 3.78), hvac = [1.4, 0, 3.72, 2.6, 1.1, 0.16, '#c3c6c7'];
const cars = (side) => ({ a: { ...half(side), boxes: [hvac, ...pole.boxes, ...coupler(H / 2)], bars: pole.bars }, b: { ...half(side), boxes: [hvac, [-3, 0, 3.72, 2.4, 1.1, 0.14, '#b3b7b8'], ...coupler(H / 2)] } });
const units = (n) => Array(n).fill(['a', '-b']).flat();
const lamps = (pen, z) => pen.both(() => { pen.box(0.78, z, 1.12, z + 0.2, '#6d7072', 0.05); pen.box(0.92, z + 0.02, 1.1, z + 0.18, 'head', 0.03); pen.box(0.8, z + 0.02, 0.9, z + 0.18, 'tail', 0.03); });

const calgary = {
  section: [[1.22, 0.5], [1.31, 1.0], [1.327, 1.5], [1.31, 2.9], [1.25, 3.16], [0.98, 3.6], [0.86, 3.68], [0, 3.72]],
  nose: { rake: [[0.5, 0.12], [0.9, 0.02], [1.2, 0], [2.0, 0.08], [3.16, 0.26], [3.3, 0.42], [3.62, 1.35], [3.72, 2.2]], round: [[0, 0], [0.8, 0.05], [1.08, 0.13], [1.2, 0.24], [1.33, 0.6]] },
  paint: CREAM, lid: RED, bellows: '#3a3d3f', ends: '#3a3d3f', open: true, gap: 0.3, coupled: 0.92, decks: [0.985], driver: true, train: units(4),
  cars: cars((pen) => {
    pen.box(pen.back, 0.4, pen.ahead, 1.1, TAN); pen.box(pen.back, 1.06, pen.ahead, 3.04, CREAM); pen.box(pen.back, 3.04, pen.ahead, 4, RED); pen.box(pen.back, 3.17, pen.ahead, 3.2, '#a81b27');
    pen.shape([[-6.2, 1.02], [-6.2, 1.24], [-4.4, 1.2, 3], [-1.2, 1.5, 4], [1.6, 1.48, 4], [4.2, 1.3, 3], [7, 1.3], [7, 0.86], [4.0, 0.9, 3], [1, 1.02, 3], [-2, 1.12, 3]], RED);
    openings(pen); pen.box(3.42, 1.46, 4.78, 2.86, DARK, 0.18); pen.box(3.52, 1.56, 4.68, 2.76, 'glass', 0.1); pen.box(3.52, 2.13, 4.68, 2.18, DARK); pen.box(4.07, 2.15, 4.12, 2.76, DARK);
  }),
  front(pen) {
    pen.box(-1.4, 0.4, 1.4, 3.1, CREAM); pen.box(-1.4, 0.4, 1.4, 1.0, TAN); pen.shape([[-1.4, 1.3], [-1.05, 1.28, 0.3], [0, 1.02, 0.7], [1.05, 1.28, 0.3], [1.4, 1.3], [1.4, 0.86], [1.05, 0.86, 0.3], [0, 0.72, 0.7], [-1.05, 0.86, 0.3], [-1.4, 0.86]], RED);
    pen.box(-1.4, 3.04, 1.4, 4, RED); pen.box(-1.13, 1.5, 1.13, 2.64, DARK, 0.14); pen.box(-1.05, 1.58, 1.05, 2.56, 'glass #20282c', 0.08); pen.box(-0.92, 2.7, 0.92, 3.2, DARK, 0.12);
    for (const z of [0.56, 0.62, 0.68]) pen.box(-1.4, z, 1.4, z + 0.02, '#6f645b'); lamps(pen, 0.8); pen.both(() => { pen.box(0.96, 2.92, 1.02, 3.08, '#d9861f', 0.02); pen.box(1.04, 2.92, 1.1, 3.08, '#b3241d', 0.02); pen.line([[1.0, 1.45], [0.6, 1.62], [0.2, 1.66]], 0.03, '#0b0d0f'); });
  },
  sign: { front: [0, 2.95, 1.65, 2], side: [] },
};
export default calgary;

export const edmonton = {
  ...calgary, train: units(5), lid: WHITE, paint: WHITE,
  nose: { rake: [[0.5, 0.1], [0.9, 0.02], [1.2, 0], [1.6, 0.05], [3.2, 0.62], [3.42, 0.76], [3.62, 1.1], [3.72, 2.0]], round: [[0, 0], [0.8, 0.07], [1.05, 0.16], [1.18, 0.3], [1.33, 0.75]] },
  cars: cars((pen) => {
    pen.box(pen.back, 0.4, pen.ahead, 4, WHITE); pen.box(pen.back, 1.24, pen.ahead, 1.56, BLUE); pen.box(pen.back, 0.96, pen.ahead, 1.2, GREY); pen.box(pen.back, 0.93, pen.ahead, 0.96, '#c9c7c0'); pen.box(pen.back, 3.14, pen.ahead, 3.16, '#c9c7c0');
    openings(pen); pen.shape([[3.5, 1.64], [3.5, 2.9, 0.18], [4.42, 2.9, 0.2], [4.86, 1.64, 0.12]], DARK, 0.12); pen.shape([[3.58, 1.72], [3.58, 2.82, 0.12], [4.36, 2.82, 0.14], [4.74, 1.72, 0.08]], 'glass', 0.08);
  }),
  front(pen) {
    pen.box(-1.4, 0.4, 1.4, 4, WHITE); pen.box(-1.4, 1.24, 1.4, 1.56, BLUE); pen.box(-1.4, 0.86, 1.4, 1.2, GREY); for (const z of [0.6, 0.68, 0.76]) pen.box(-1.4, z, 1.4, z + 0.02, '#bdbab2');
    pen.shape([[-1.14, 1.64], [1.14, 1.64], [0.98, 3.2], [-0.98, 3.2]], DARK, 0.08); pen.shape([[-1.05, 1.72], [1.05, 1.72], [0.96, 2.62], [-0.96, 2.62]], 'glass #20282c', 0.05);
    lamps(pen, 0.94); pen.line([[0, 1.62], [-0.2, 2.0], [-0.55, 2.6]], 0.03, '#0b0d0f'); pen.line([[0.05, 1.62], [0.25, 1.95], [0.1, 2.6]], 0.03, '#0b0d0f');
  },
  sign: { front: [0, 2.9, 1.75, 2], side: [] },
};
/** The Metro Line's shorter train. */
export const metro = { ...edmonton, train: units(3) };
