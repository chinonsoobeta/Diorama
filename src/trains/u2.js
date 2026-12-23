// The Siemens-Duewag U2 (since 1978): square, two windscreens under a round roof. Edmonton's wears a blue band, Calgary's stripes that meet in a V. Both cities keep it only for a few more years.
import { arm, coupler, panes } from './trams.js';

const H = 11.5, RIM = '#1a1e21', CREAM = '#e8e4da', SKY = '#4aa0c6', NAVY = '#262c44', PLUM = '#8a2c5c', SILVER = '#dcdcd6', BLUE = '#2747a0', GREY = '#a9acab';

function openings(pen) {
  const list = [[-5.3, -4.0], [-1.95, -0.82], [-0.7, 0.42], [0.54, 1.6]]; for (const [a, b] of list) pen.box(a - 0.05, 1.77, b + 0.05, 2.87, RIM, 0.14); panes(pen, 1.83, 2.81, list, 0.1); for (const [a, b] of list) pen.box(a, 2.5, b, 2.53, RIM);
  for (const x of [-2.97, 2.5]) { pen.box(x - 0.68, 0.94, x + 0.68, 2.98, '#8f9393', 0.03); for (const at of [-0.5, -0.17, 0.17, 0.5]) { pen.box(x + at - 0.155, 0.97, x + at + 0.155, 2.95, '#c9cac6', 0.03); pen.box(x + at - 0.115, 1.35, x + at + 0.115, 2.85, RIM, 0.08); pen.box(x + at - 0.09, 1.38, x + at + 0.09, 2.82, 'glass', 0.07); } }
  pen.box(3.42, 1.77, 4.98, 2.92, RIM, 0.14); panes(pen, 1.83, 2.86, [[3.48, 4.17], [4.23, 4.92]], 0.1);
}
const roof = (pen) => { pen.box(pen.back, -0.75, 4.2, 0.75, '#9b9f9f'); };
const half = (side) => ({ long: H, nose: true, wheels: [-5.9, 1.82], wheel: 0.36, axles: 1.8, inset: 0.1, side, roof }), pole = arm(-3.2, 3.5);
const cars = (side) => ({ a: { ...half(side), boxes: [[1.6, 0, 3.36, 1.8, 0.9, 0.18, '#aeb2b1'], ...pole.boxes, ...coupler(H / 2)], bars: pole.bars }, b: { ...half(side), boxes: [[0.4, 0, 3.36, 3.6, 0.9, 0.2, '#aeb2b1'], ...coupler(H / 2)] } });
const units = (n) => Array(n).fill(['a', '-b']).flat();
/** The two windscreens, the box with the destination and the round lamps. */
function face(pen, lamp) {
  pen.both(() => {
    pen.shape([[0.035, 1.84], [1.18, 1.84], [1.16, 2.82, 0.14], [0.035, 2.85]], RIM, 0.13); pen.shape([[0.09, 1.9], [1.11, 1.9], [1.09, 2.76, 0.1], [0.09, 2.79]], 'glass #232b30', 0.09); pen.line([[1.0, 1.84], [0.62, 2.08], [0.55, 2.45]], 0.025, '#0b0d0f');
    pen.disc(1.03, lamp, 0.13, '#33373a'); pen.disc(1.03, lamp, 0.1, 'head'); pen.disc(0.79, lamp + 0.07, 0.055, 'tail'); pen.disc(0.79, lamp - 0.07, 0.055, '#d98a25'); pen.disc(0.84, 3.14, 0.045, 'tail'); pen.disc(0.84, 3.03, 0.045, '#d98a25');
  });
  pen.box(-0.76, 2.89, 0.76, 3.29, RIM, 0.07);
}

const calgary = {
  section: [[1.24, 0.55], [1.31, 1.0], [1.325, 1.6], [1.31, 2.7], [1.27, 2.98], [1.15, 3.13], [0.9, 3.26], [0.5, 3.37], [0, 3.41]],
  nose: { rake: [[0.55, 0.06], [1.0, 0], [1.75, 0], [2.95, 0.14], [3.2, 0.19], [3.34, 0.27], [3.41, 0.6]], round: [[0, 0], [0.75, 0.05], [1.08, 0.13], [1.2, 0.22], [1.325, 0.5]] },
  paint: CREAM, lid: '#c9c6be', bellows: '#3a3d3f', ends: '#3a3d3f', open: true, gap: 0.3, coupled: 0.95, decks: [0.97], driver: true, train: units(4),
  cars: cars((pen) => {
    pen.box(pen.back, 0.4, pen.ahead, 4, CREAM); pen.box(pen.back, 0.4, pen.ahead, 0.82, NAVY); for (const [z, what] of [[1.64, SKY], [1.5, NAVY], [1.36, PLUM]]) pen.box(pen.back, z, pen.ahead, z + 0.09, what); openings(pen);
  }),
  front(pen) {
    pen.box(-1.4, 0.4, 1.4, 4, CREAM); pen.box(-1.4, 0.4, 1.4, 0.82, NAVY);
    pen.both(() => { for (const [z, y, foot, what] of [[1.685, 0.42, 0.07, SKY], [1.545, 0.56, 0.23, NAVY], [1.405, 0.7, 0.38, PLUM]]) pen.line([[1.5, z], [y, z], [foot, 0.82]], 0.09, what); });
    face(pen, 1.12); pen.box(-0.75, 0.68, 0.75, 0.88, '#b9b4a8', 0.03);
  },
  sign: { front: [0, 3.09, 1.42, 2], side: [] },
};
export default calgary;

export const edmonton = {
  ...calgary, train: units(5), paint: SILVER, lid: '#c4c5c1',
  cars: cars((pen) => { pen.box(pen.back, 0.4, pen.ahead, 4, SILVER); pen.box(pen.back, 0.4, pen.ahead, 1.3, GREY); pen.box(pen.back, 1.36, pen.ahead, 1.68, BLUE); openings(pen); }),
  front(pen) { pen.box(-1.4, 0.4, 1.4, 4, SILVER); pen.box(-1.4, 0.4, 1.4, 1.3, GREY); pen.box(-1.4, 1.36, 1.4, 1.74, BLUE); face(pen, 1.08); pen.box(-0.8, 0.66, 0.8, 0.86, '#c3c2ba', 0.03); pen.box(-0.8, 0.755, 0.8, 0.765, '#85878a'); },
};
export const metro = { ...edmonton, train: units(3) };
