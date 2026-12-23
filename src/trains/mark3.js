// SkyTrain Mark III (Bombardier, since 2016): the body that the Mark V took over, in four open cars, charcoal above a golden line and blue below, with a pale lamp pod on each side of the windscreen.
import mark5 from './mark5.js';

const GREY = '#41474d', BLUE = '#1b5cb8', BAND = '#20262b', GOLD = '#e9b22f', BELT = 1.32, TOP = 3.0;

function door(pen, x) {
  pen.box(x - 0.82, 0.45, x + 0.82, TOP + 0.03, '#14181c'); pen.box(x - 0.76, 0.52, x + 0.76, BELT, BLUE); pen.box(x - 0.76, BELT, x + 0.76, 2.97, GREY); pen.box(x - 0.76, BELT - 0.03, x + 0.76, BELT + 0.03, GOLD);
  for (const s of [-1, 1]) pen.box(x + s * 0.08, BELT + 0.16, x + s * 0.68, 2.86, 'glass', 0.08); pen.box(x - 0.012, 0.45, x + 0.012, TOP, '#0b0e11');
}
function side(pen, doors, windows) {
  pen.box(pen.back, 0.45, pen.ahead, 3.5, GREY); pen.box(pen.back, 0.45, pen.ahead, BELT, BLUE); pen.box(pen.back, 0.45, pen.ahead, 0.55, '#144789');
  pen.box(pen.back, 1.44, pen.ahead, 2.94, BAND); pen.box(pen.back, BELT - 0.03, pen.ahead, BELT + 0.03, GOLD);
  for (const [a, b] of windows) { pen.box(a, 1.52, b, 2.87, 'glass', 0.08); if (b - a > 1.7) pen.box((a + b) / 2 - 0.02, 1.5, (a + b) / 2 + 0.02, 2.9, BAND); }
  for (const x of doors) door(pen, x);
}
const roof = (pen) => { pen.both(() => { pen.box(pen.back, 0.84, pen.ahead, 0.87, '#8d9499'); pen.box(pen.back, 1.12, pen.ahead, 2, '#59616a'); }); for (const x of [-4.6, 0, 4.6]) pen.box(x - 1.3, -0.6, x + 1.3, 0.6, '#9aa1a6', 0.08); };

export default {
  ...mark5, paint: GREY, lid: '#a9b0b5', gap: 0.6, train: ['cab', 'mid', 'mid', '-cab'],
  cars: {
    cab: { ...mark5.cars.cab, long: 16.75, wheels: [5.2, -5.3], roof, side(pen) {
      side(pen, [3.15, -1.1, -5.3], [[4.1, 5.9], [-0.15, 2.2], [-4.35, -2.05], [-8.2, -6.25]]);
      pen.box(6.1, 1.2, 8.6, 3.5, GREY); pen.shape([[6.05, BELT], [8.6, 0.98], [8.6, 0.45], [6.05, 0.45]], BLUE, 0); pen.line([[6.0, BELT], [8.6, 0.98]], 0.06, GOLD);
    } },
    mid: { ...mark5.cars.mid, long: 16.4, roof, side(pen) { side(pen, [4.45, 0, -4.45], [[5.4, 7.95], [0.95, 3.5], [-3.5, -0.95], [-7.95, -5.4]]); } },
  },
  front(pen) {
    pen.box(-1.4, 0.45, 1.4, 3.5, GREY); pen.shape([[-1.4, 1.05], [0, 0.88, 1.5], [1.4, 1.05], [1.4, 0.4], [-1.4, 0.4]], BLUE); pen.line([[-1.4, 1.07], [-0.7, 0.92], [0.7, 0.92], [1.4, 1.07]], 0.06, GOLD, 0.5);
    pen.box(-0.86, 0.3, 0.86, 0.62, 'none'); pen.shape([[-1.5, 3.02], [-0.9, 3.14], [0, 3.3, 2], [0.9, 3.14], [1.5, 3.02], [1.5, 3.6], [-1.5, 3.6]], '#a9b0b5');
    pen.shape([[0, 3.2, 2.4], [1.08, 2.98, 0.16], [1.06, 2.5], [0.76, 1.1, 0.14], [-0.76, 1.1, 0.14], [-1.06, 2.5], [-1.08, 2.98, 0.16]], '#0d1013');
    pen.shape([[0.97, 2.54, 0.08], [0.71, 1.17, 0.12], [-0.71, 1.17, 0.12], [-0.97, 2.54, 0.08]], 'glass #1d272e'); pen.shape([[0.74, 1.36], [0.71, 1.18, 0.1], [-0.71, 1.18, 0.1], [-0.74, 1.36]], 'glass #a9b3b5');
    pen.box(-0.89, 2.57, 0.89, 3.07, '#07090b', 0.05);
    pen.both(() => {
      pen.shape([[1.16, 1.98, 0.05], [1.2, 1.7], [1.06, 1.04, 0.08], [0.84, 1.1, 0.05], [1.02, 1.75]], '#cfd4d6');
      for (const [y, z, r] of [[1.0, 1.24, 0.085], [1.06, 1.46, 0.075]]) { pen.disc(y, z, r + 0.02, '#5b6165'); pen.disc(y, z, r, 'head'); } pen.disc(0.96, 2.86, 0.055, 'tail');
    });
    pen.line([[0.02, 0.98], [-0.42, 1.75], [-0.5, 2.45]], 0.03, '#07090b');
  },
  sign: { front: [0, 2.82, 1.74, 2] },
};
