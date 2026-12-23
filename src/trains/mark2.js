// SkyTrain Mark II (Bombardier): married pairs with a round front around a narrow windscreen. The first cars (2000 to 2002) are white and run as pairs on the Millennium Line; the later ones (2009) are charcoal and blue, four cars on the Expo Line.
import { arc } from './shape.js';

const GOLD = '#e9b22f', BLACK = '#12161a';
const model = ({ upper, lower, belt, line, roof, frame, waves, train }) => {
  const door = (pen, x) => {
    pen.line([[x - 0.78, 0.5], [x - 0.78, 2.96], [x + 0.78, 2.96], [x + 0.78, 0.5]], 0.05, '#22282d');
    for (const s of [-1, 1]) { pen.box(x + s * 0.1, 1.45, x + s * 0.66, 2.72, frame, 0.12); pen.box(x + s * 0.13, 1.48, x + s * 0.63, 2.69, 'glass', 0.1); } pen.box(x - 0.012, 0.5, x + 0.012, 2.96, BLACK);
  };
  return {
    section: [[1.25, 0.5], [1.3, 0.9], [1.325, 1.5], [1.3, 2.4], [1.25, 2.85], ...arc(0.95, 2.86, 0.3, 12, 62, 4), [0.7, 3.27], [0.35, 3.37], [0, 3.4]],
    nose: { rake: [[0.5, 0.2], [0.95, 0], [1.4, 0.04], [2.6, 0.5], [3.0, 0.75], [3.25, 1.15], [3.4, 1.9]], round: [[0, 0], [0.55, 0.05], [0.9, 0.24], [1.1, 0.5], [1.25, 0.95], [1.33, 1.5]] },
    paint: upper, lid: roof, bellows: '#2a2e32', open: true, gap: 0.6, coupled: 0.75, decks: [0.95], train,
    cars: { cab: {
      long: 16.7, nose: true, wheels: [5.1, -5.4], wheel: 0.29, axles: 1.7,
      side(pen) {
        pen.box(pen.back, belt, pen.ahead, 3.5, upper); pen.box(pen.back, 0.5, pen.ahead, belt, lower); waves(pen); if (line) pen.box(pen.back, belt - 0.03, pen.ahead, belt + 0.03, line);
        for (const [a, b] of [[-8.0, -6.25], [-4.2, -2.75], [-2.55, -1.1], [0.85, 2.3], [2.5, 3.1]]) { pen.box(a, 1.52, b, 2.76, frame, 0.14); pen.box(a + 0.05, 1.57, b - 0.05, 2.71, 'glass', 0.1); pen.box(a + 0.05, 2.4, b - 0.05, 2.43, frame); }
        for (const x of [-5.2, -0.1, 4.1]) door(pen, x); pen.box(5.25, 1.6, 6.0, 2.74, frame, 0.14); pen.box(5.3, 1.65, 5.95, 2.69, 'glass', 0.1);
      },
      roof(pen) { pen.both(() => pen.box(pen.back, 0.8, pen.ahead, 0.83, '#8b9297')); for (const x of [-5, 0.4, 5]) pen.box(x - 1.2, -0.58, x + 1.2, 0.58, '#969da2', 0.1); },
      boxes: [[8.0, 0, 0.3, 0.6, 0.42, 0.26, '#5a5f63'], [8.3, 0, 0.36, 0.16, 0.3, 0.14, '#33373b']],
    } },
    front(pen) {
      pen.box(-1.4, belt, 1.4, 3.5, upper); pen.box(-1.4, 0.4, 1.4, belt, lower); if (line) pen.box(-1.4, belt - 0.03, 1.4, belt + 0.03, line); pen.box(-0.8, 0.3, 0.8, 0.66, 'none');
      pen.box(-1.4, 3.1, 1.4, 3.5, roof); pen.shape([[-0.7, 3.06, 0.16], [0.7, 3.06, 0.16], [0.62, 1.42, 0.14], [-0.62, 1.42, 0.14]], '#0c0f12'); pen.shape([[-0.63, 2.98, 0.12], [0.63, 2.98, 0.12], [0.55, 1.5, 0.1], [-0.55, 1.5, 0.1]], 'glass #1a2329');
      pen.shape([[-0.56, 1.66], [0.56, 1.66], [0.55, 1.51, 0.08], [-0.55, 1.51, 0.08]], 'glass #8b9598'); pen.box(-0.67, 2.62, 0.67, 3.02, '#07090b', 0.04);
      pen.both(() => { pen.box(0.42, 0.88, 0.98, 1.06, '#23292e', 0.04); for (const y of [0.57, 0.83]) pen.box(y - 0.11, 0.9, y + 0.11, 1.04, 'head', 0.02); pen.box(1.02, 0.9, 1.14, 1.04, 'tail', 0.02); });
      pen.line([[0, 1.36], [0.3, 1.8], [0.42, 2.45]], 0.035, '#07090b');
    },
    sign: { front: [0, 2.82, 1.32, 2] },
  };
};
/** A band along the side that swells out of nothing and thins again, from x0 to x1 and from the height z0 up to z1. */
const wave = (pen, color, thick, x0, x1, z0, z1) => { const at = (s) => Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * Math.sin((t * Math.PI) / 2) + s * thick * Math.sin(Math.PI * t ** 0.7)]; }); pen.shape([...at(0.5), ...at(-0.5).reverse()], color, 0); };

/** 2009: in the colours of the buses. */
export const late = model({ upper: '#41474d', lower: '#1b5cb8', belt: 1.26, line: GOLD, roof: '#a4abb0', frame: BLACK, train: ['cab', '-cab', 'cab', '-cab'], waves(pen) { wave(pen, '#b9b7ab', 0.42, -8.4, 3.2, 0.6, 1.12); wave(pen, GOLD, 0.09, -6, 5, 0.56, 1.2); } });
/** 2002: white, with waves. */
export default model({ upper: '#e6e9ea', lower: '#d5d9db', belt: 0.95, line: null, roof: '#c3c9cc', frame: '#1c2125', train: ['cab', '-cab'], waves(pen) { wave(pen, '#6f97cf', 0.34, -8.4, 4.6, 0.66, 1.3); wave(pen, '#e5b64a', 0.16, -6, 5.6, 0.58, 1.2); } });
