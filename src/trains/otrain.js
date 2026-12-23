// Ottawa's diesel trains: the Stadler FLIRT of Line 2 (since 2025), and the Alstom LINT 41 that runs alone on Line 4 and now and then in pairs on Line 2.
import { arc } from './shape.js';
import { coupler, door, panes } from './trams.js';

const RED = '#d0222c', WHITE = '#eceded', BAND = '#15191d', DARK = '#33383c', BELT = 1.72, TOP = 2.98;
const body = (pen, what) => { pen.box(pen.back, 0.3, pen.ahead, 5, what); pen.box(pen.back, 0.3, pen.ahead, 0.62, DARK); };
const jag = (pen, x, to = 1) => pen.shape([[x + to * 9, 0.62], [x - to * 0.5, 0.62], [x, 1.1], [x - to * 0.3, 1.5], [x + to * 0.35, 1.9], [x + to * 0.1, 2.5], [x + to * 0.6, 3.0], [x + to * 0.4, 3.4], [x + to * 0.8, 5], [x + to * 9, 5]], RED, 0.03); // the edge of a maple leaf

const long = { cab: 19.4, mid: 16.6, pack: 6.4 }, joint = (l) => l / 2 + 0.2, bogie = { wheel: 0.4, axles: 2.5, inset: 0.12 }, lid = (x, l) => [x, 0, 4.02, l, 1.9, 0.26, '#d9dbdb'], deck = (pen) => pen.box(pen.back, -1.05, pen.ahead, 1.05, '#c2c5c6');
const row = (from, n, wide) => Array.from({ length: n }, (_, i) => [from + i * wide + 0.06, from + (i + 1) * wide - 0.06]), leaf = (pen, x) => door(pen, x, 0.66, TOP + 0.05, '#1f2529', { sill: 1.0, line: '#7d8386', half: 0.75 });
const car = (pen, doors, windows) => { body(pen, WHITE); pen.box(pen.back, BELT, pen.ahead, TOP, BAND); panes(pen, BELT + 0.1, TOP - 0.1, windows, 0.08); for (const x of doors) leaf(pen, x); pen.box(pen.back, 3.5, pen.ahead, 3.52, '#b9bdbe'); };

export const flirt = {
  section: [[1.3, 0.4], [1.38, 0.8], [1.41, 1.4], [1.41, 2.4], [1.36, 3.1], [1.26, 3.6], ...arc(0.95, 3.72, 0.32, 10, 80, 4), [0.8, 4.05], [0, 4.08]],
  nose: { rake: [[0.4, 0.45], [0.8, 0.1], [1.3, 0], [1.75, 0.06], [2.3, 0.24], [3.7, 0.88], [3.92, 1.12], [4.02, 1.6], [4.08, 2.6]], round: [[0, 0], [0.7, 0.09], [1.0, 0.24], [1.2, 0.46], [1.32, 0.75], [1.41, 1.3]] },
  paint: WHITE, lid: RED, bellows: '#24282b', open: true, gap: 0.4, decks: [0.78], driver: true, train: ['cab', 'mid', 'pack', 'mid', '-cab'],
  cars: {
    cab: {
      long: long.cab, nose: true, wheels: [-joint(long.cab), 5.6], ...bogie, boxes: [lid(-5.4, 5.6), lid(1.2, 4.6), [9.55, 0, 0.82, 0.5, 0.95, 0.42, '#1b1e20']],
      side(pen) { car(pen, [-4.6, 3.1], [...row(-9.6, 3, 1.38), ...row(-3.7, 4, 1.48), ...row(4.0, 1, 1.3)]); jag(pen, 6.1); pen.box(5.75, 0.95, 6.55, 3.05, '#c21f2a', 0.05); pen.box(5.9, 1.9, 6.4, 2.9, 'glass', 0.08); pen.shape([[6.95, 1.95], [6.95, 2.95, 0.15], [7.85, 2.95, 0.15], [8.4, 1.95]], BAND, 0.1); pen.shape([[7.04, 2.03], [7.04, 2.86, 0.1], [7.8, 2.86, 0.1], [8.24, 2.03]], 'glass', 0.06); },
      roof(pen) { pen.box(pen.back, -1.05, 5.6, 1.05, '#c2c5c6'); pen.box(pen.back, -2, 5.6, -1.05, WHITE); pen.box(pen.back, 1.05, 5.6, 2, WHITE); },
    },
    mid: { long: long.mid, wheels: [-joint(long.mid), joint(long.mid)], ...bogie, side(pen) { car(pen, [-3.9, 3.9], [...row(-8.1, 2, 1.68), ...row(-3.0, 4, 1.5), ...row(4.75, 2, 1.68)]); }, roof(pen) { pen.box(pen.back, -2, pen.ahead, 2, WHITE); deck(pen); }, boxes: [lid(-3.8, 5.2), lid(3.4, 4.4)] },
    pack: { long: long.pack, wheels: [-joint(long.pack), joint(long.pack)], ...bogie, side(pen) { body(pen, WHITE); pen.box(-2.9, 0.95, 2.9, 3.2, '#c9cccc', 0.05); for (const x of [-2.1, -0.7, 0.7, 2.1]) for (let z = 1.1; z < 3.0; z += 0.14) pen.box(x - 0.6, z, x + 0.6, z + 0.07, '#5d6366'); }, roof(pen) { pen.box(pen.back, -2, pen.ahead, 2, '#a4a9aa'); }, boxes: [[0, 0, 4.02, 4.8, 1.7, 0.3, '#8c9294']] }, // the engines
  },
  front(pen) {
    pen.box(-1.5, 0.3, 1.5, 5, RED); pen.box(-1.5, 0.3, 1.5, 0.72, DARK); pen.shape([[-0.95, 1.86], [0.95, 1.86], [1.2, 2.2, 0.3], [1.1, 3.5, 0.4], [0.75, 3.9, 0.3], [-0.75, 3.9, 0.3], [-1.1, 3.5, 0.4], [-1.2, 2.2, 0.3]], BAND, 0.12); pen.shape([[-0.88, 1.95], [0.88, 1.95], [1.08, 2.25, 0.25], [1.03, 3.1], [-1.03, 3.1], [-1.08, 2.25, 0.25]], 'glass #232b30', 0.1); pen.box(-0.92, 3.14, 0.92, 3.66, '#07090b', 0.05);
    pen.box(-0.62, 0.8, 0.62, 1.3, '#23272a', 0.06); pen.both(() => { pen.shape([[0.62, 1.42], [1.14, 1.5], [1.2, 1.76], [0.7, 1.62]], BAND, 0.04); pen.disc(0.8, 1.54, 0.055, 'head'); pen.disc(0.94, 1.58, 0.05, 'head'); pen.disc(1.08, 1.62, 0.05, 'tail'); pen.box(0.82, 0.85, 1.22, 1.22, '#2b2f32', 0.05); for (const z of [0.92, 1.0, 1.08, 1.16]) pen.box(0.86, z, 1.18, z + 0.02, '#565c60'); pen.box(0.74, 3.7, 0.86, 3.74, 'head'); });
    pen.line([[0.1, 1.9], [0.5, 2.3], [0.2, 2.95]], 0.03, '#07090b');
  },
  sign: { front: [0, 3.4, 1.75, 2], side: [] },
};

const LINT = 20.1;
export const lint = {
  section: [[1.26, 0.45], [1.34, 0.9], [1.375, 1.5], [1.375, 2.4], [1.3, 3.1], [1.12, 3.5], ...arc(0.8, 3.55, 0.3, 15, 80, 3), [0.7, 3.84], [0, 3.88]],
  nose: { rake: [[0.45, 0.8], [0.95, 0.3], [1.35, 0.03], [1.65, 0], [2.0, 0.22], [3.3, 1.75], [3.65, 2.25], [3.8, 2.8], [3.88, 3.6]], round: [[0, 0], [0.6, 0.09], [0.95, 0.26], [1.14, 0.48], [1.27, 0.8], [1.375, 1.5]] },
  paint: RED, lid: RED, bellows: '#24282b', open: true, gap: 0.5, coupled: 1.1, decks: [0.78], driver: true, train: ['half', '-half'],
  cars: {
    half: {
      long: LINT, nose: true, wheels: [-LINT / 2 - 0.25, 5.2], wheel: 0.4, axles: 2.1, inset: 0.12, boxes: [[-5.6, 0, 3.82, 3.4, 1.6, 0.46, '#9a9fa1'], [0.4, 0, 3.82, 4.6, 1.6, 0.4, '#b4b8b9'], ...coupler(LINT / 2 - 0.35, 0.95), [LINT / 2 - 0.62, 0, 0.24, 0.5, 1.8, 0.26, '#5a6063']],
      side(pen) {
        body(pen, RED); pen.box(pen.back, 0.62, pen.ahead, 0.7, '#8f959a'); const list = [...row(-9.7, 5, 1.62), ...row(0.35, 2, 1.62), ...row(3.75, 1, 1.2)]; for (const [a, b] of list) pen.box(a - 0.03, 1.72, b + 0.03, 2.92, BAND, 0.12); panes(pen, 1.78, 2.86, list, 0.09); door(pen, -0.62, 0.7, 3.0, '#23292d', { sill: 1.05, line: '#e2e4e4', half: 0.72 });
        pen.box(pen.back, 3.1, 5.8, 3.12, '#a81a23'); pen.shape([[5.5, 1.75], [5.75, 2.9, 0.3], [6.6, 3.1, 0.3], [7.2, 2.92, 0.4], [8.55, 1.75, 0.1]], BAND, 0.1); pen.shape([[5.62, 1.85], [5.85, 2.8, 0.25], [6.6, 2.98, 0.3], [7.1, 2.83, 0.35], [8.25, 1.85, 0.1]], 'glass', 0.06); pen.box(6.55, 1.75, 6.66, 3.0, RED);
      },
      roof(pen) { pen.box(pen.back, -0.9, 5.0, 0.9, '#a7abac'); },
    },
  },
  front(pen) {
    pen.box(-1.5, 0.3, 1.5, 5, RED); pen.box(-1.5, 0.3, 1.5, 0.95, DARK); pen.box(-0.5, 0.9, 0.5, 1.36, '#1b1e20', 0.08);
    pen.shape([[-0.98, 1.92], [0.98, 1.92], [1.02, 2.4, 0.4], [0.84, 3.5, 0.3], [0.55, 3.66, 0.3], [-0.55, 3.66, 0.3], [-0.84, 3.5, 0.3], [-1.02, 2.4, 0.4]], BAND, 0.1); pen.shape([[-0.9, 2.46], [0.9, 2.46], [0.9, 2.6, 0.2], [0.77, 3.42, 0.25], [-0.77, 3.42, 0.25], [-0.9, 2.6, 0.2]], 'glass #2a3338', 0.08);
    pen.box(-0.92, 1.95, 0.92, 2.43, '#07090b', 0.04); pen.both(() => { pen.disc(0.8, 1.62, 0.085, 'head'); pen.disc(0.97, 1.7, 0.05, 'tail'); pen.disc(0.84, 1.44, 0.05, 'tail'); pen.disc(0.4, 3.72, 0.04, 'head'); }); pen.line([[0, 3.6], [0.1, 3.0], [-0.25, 2.5]], 0.03, '#07090b');
  },
  sign: { front: [0, 2.19, 1.7, 2], side: [] },
};
/** Two coupled units, now and then on Line 2. */
export const lintTwo = { ...lint, train: ['half', '-half', 'half', '-half'] };
export default flirt;
