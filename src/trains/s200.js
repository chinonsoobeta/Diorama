// Calgary's newest train, the Siemens S200 (since 2016): the black "mask" in a red frame. Two halves over a middle bogie make a car, four cars a train.
import { arc } from './shape.js';
import { arm, coupler, door, panes } from './trams.js';

const RED = '#c5202f', WHITE = '#e9eaea', BAND = '#171b20', GREY = '#85837f', LOW = 1.0, BELT = 1.62, TOP = 3.12, H = 12.2;

function side(pen) {
  pen.box(pen.back, 0.4, pen.ahead, LOW, GREY); pen.box(pen.back, LOW, pen.ahead, BELT, WHITE); pen.box(pen.back, BELT, pen.ahead, TOP, BAND); pen.box(pen.back, TOP, pen.ahead, 3.27, RED); pen.box(pen.back, 3.27, pen.ahead, 3.9, '#596067'); pen.box(pen.back, 0.98, pen.ahead, 1.01, '#5e5c59');
  pen.shape([[7, LOW], [7, 1.42], [5.2, 1.36, 2], [3.2, 1.3, 3], [1.5, 1.4, 3], [-1.4, 1.1, 4], [-3.6, LOW]], RED); pen.shape([[-6.2, 1.34], [-5, 1.24, 2], [-3.2, LOW], [-6.2, LOW]], RED); // the wave
  panes(pen, BELT + 0.14, TOP - 0.2, [[-5.7, -4.05], [-2.2, -0.55], [-0.4, 1.15], [2.95, 4.0]]); for (const x of [-3.12, 2.05]) door(pen, x, LOW - 0.02, TOP - 0.03, '#20262b', { sill: 1.45, line: '#8f9497' });
  pen.box(-1.6, 0.52, 0.2, 0.9, '#75736f', 0.04);
  pen.shape([[3.1, 3.9], [3.7, 3.2, 0.5], [4.18, 3.02, 0.2], [4.18, 1.84, 0.1], [5.3, 1.5, 0.3], [5.6, 1.3], [7, 1.3], [7, 3.9]], RED); // the hood comes down behind the cab's window and runs below it to the corner
  pen.shape([[4.3, 1.92], [4.3, 3.1, 0.12], [7, 3.1], [7, 1.0], [5.66, 1.0], [5.62, 1.36, 0.2], [5.36, 1.6, 0.3]], BAND); pen.shape([[4.38, 1.99], [4.38, 3.0, 0.1], [5.12, 3.0, 0.06], [5.42, 1.7]], 'glass', 0.05);
}
const top = (pen) => { pen.box(pen.back, -1.4, 3.2, 1.4, '#596067'); pen.box(pen.back, -0.95, 3.2, 0.95, '#8f9496'); };
const half = { long: H, nose: true, wheels: [-6.35, 1.4], wheel: 0.34, axles: 1.8, inset: 0.1, side, roof: top }, hvac = [2.0, 0, 3.5, 3.0, 1.7, 0.34, '#b9bdbf'], pole = arm(-1.6, 3.6);

const s200 = {
  section: [[1.24, 0.45], [1.31, 0.95], [1.327, 1.5], [1.3, 2.9], [1.24, 3.2], ...arc(0.95, 3.24, 0.27, 5, 80, 4), [0.8, 3.53], [0, 3.55]],
  nose: { rake: [[0.45, 0.3], [0.9, 0.06], [1.25, 0], [1.8, 0.06], [3.05, 0.38], [3.28, 0.46], [3.45, 0.75], [3.55, 1.8]], round: [[0, 0], [0.7, 0.07], [1.02, 0.2], [1.16, 0.36], [1.24, 0.6], [1.33, 1.2]] },
  paint: RED, lid: RED, bellows: '#24282b', ends: '#24282b', open: true, gap: 0.3, coupled: 0.95, decks: [0.99], driver: true, train: ['a', '-b', 'a', '-b', 'a', '-b', 'a', '-b'],
  cars: { a: { ...half, boxes: [hvac, [-4.4, 0, 3.52, 1.8, 1.4, 0.2, '#a4a9ab'], ...pole.boxes, ...coupler(H / 2)], bars: pole.bars }, b: { ...half, boxes: [hvac, [-2.6, 0, 3.52, 3.6, 1.4, 0.24, '#a4a9ab'], ...coupler(H / 2)] } },
  front(pen) {
    pen.box(-1.4, 0.4, 1.4, 4, RED); pen.box(-1.4, 1.36, 1.4, 3.2, BAND); pen.box(-1.13, 0.9, 1.13, 1.5, BAND); pen.box(-1.4, 0.4, 1.4, 0.98, GREY); pen.box(-0.85, 0.4, 0.85, 1.0, '#1f2326', 0.05);
    pen.shape([[-1.0, 1.84], [1.0, 1.84], [0.97, 2.62], [-0.97, 2.62]], 'glass #1c2329', 0.07); pen.box(-1.02, 2.66, 1.02, 3.18, '#07090b', 0.04);
    for (let z = 1.04; z < 1.75; z += 0.1) pen.box(-1.08, z, 1.08, z + 0.03, '#343a3f'); // the grille
    pen.both(() => { pen.box(0.56, 1.38, 1.06, 1.7, '#0b0d0f', 0.04); for (const z of [1.42, 1.52, 1.62]) { pen.box(0.72, z, 1.02, z + 0.065, 'head'); pen.box(0.6, z, 0.69, z + 0.065, 'tail'); } pen.box(0.94, 2.84, 0.99, 3.0, '#d8342c', 0.02); });
    pen.line([[-0.5, 1.8], [0.15, 1.95], [0.35, 2.7]], 0.03, '#07090b');
  },
  sign: { front: [0, 2.92, 1.75, 2], side: [] },
};
export default s200;
