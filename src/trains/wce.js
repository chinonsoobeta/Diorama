// West Coast Express: BiLevel coaches in white and violet with a yellow line, and an F59PHI locomotive at the Mission end, which pushes in the morning and pulls in the afternoon.
import { band, cab, coach } from './coach.js';
import { SLIM, engine } from './engine.js';

const VIOLET = '#393777', WHITE = '#e9eaea', YELLOW = '#edb52c', TEAL = '#2f8f8a';
const look = { doors: WHITE, end: WHITE, lid: '#d5d8d8', wall(pen) { band(pen, 0.3, 5, WHITE); band(pen, 3.42, 4.36, VIOLET); band(pen, 0.3, 1.0, VIOLET); band(pen, 1.0, 1.04, TEAL); band(pen, 1.04, 1.16, YELLOW); } };
const model = {
  gap: 0, coupled: 0, decks: [0.6, 2.86], driver: true, paint: WHITE,
  cars: {
    coach: coach(look), cab: cab(look, { face: WHITE, trim(pen) { pen.box(0, 1.0, 2, 1.3, VIOLET); pen.box(0, 1.3, 2, 1.4, YELLOW); pen.box(0, 3.36, 2, 5, VIOLET); } }),
    engine: engine({
      long: 17.86, shape: SLIM, lid: '#33316b', mask: VIOLET, grille: '#222049',
      front: Object.assign((pen) => { pen.shape([[-2, 3.4], [-2, 2.3], [0, 2.05, 4], [2, 2.3], [2, 3.4]], YELLOW); pen.shape([[-2, 2.6], [0, 2.3, 4], [2, 2.6], [2, 2.25], [0, 1.95, 4], [-2, 2.25]], VIOLET); pen.box(-2, 3.24, 2, 5, VIOLET); pen.box(-2, 1.32, 2, 1.44, YELLOW); pen.box(-2, 0.9, 2, 1.32, VIOLET); }, { base: WHITE }),
      wall(pen, h) { band(pen, 0.9, 5, VIOLET); pen.shape([[-h, 2.75], [0, 2.75, 5], [h - 5, 3.3, 3], [h, 3.3], [h, 2.45], [h - 5, 2.5, 3], [0, 2.1, 5], [-h, 2.1]], YELLOW); pen.shape([[-h, 1.95], [0, 1.9, 5], [h - 4, 2.2, 3], [h, 2.2], [h, 1.3], [-h, 1.3]], WHITE); band(pen, 1.3, 1.42, YELLOW); },
    }),
  },
};
const row = (n) => Array.from({ length: n }, () => ['coach', '-coach']).flat();
/** To Waterfront: the cab car leads. */
export default { ...model, train: ['cab', '-coach', ...row(7), '-engine'] };
/** To Mission. */
export const pulled = { ...model, train: ['engine', ...row(7), 'coach', '-cab'] };
