// GO Transit: Bombardier's BiLevel coaches in the old, dark and the new, bright green, mixed in every train, with an MP40 or MP54 locomotive at one end and a cab car at the other.
import { band, cab, coach } from './coach.js';
import { SLIM, engine } from './engine.js';

const LEAF = '#6fa53f', LIME = '#5db330', DEEP = '#0c7d5e', WHITE = '#e8ebe8';
const bright = { doors: WHITE, end: WHITE, lid: '#c3c8c6', wall(pen) { band(pen, 0.3, 5, WHITE); pen.shape([[-7, 3.2], [1.6, 3.2], [3.4, 3.5], [6.6, 3.95], [6.6, 5], [-7, 5]], LEAF, 0.3); band(pen, 0.3, 2.06, LIME); pen.shape([[0.5, 2.1], [6.6, 1.35], [6.6, 2.1]], WHITE); } };
const dark = { doors: '#dfe5e0', end: '#cfd4d1', lid: '#a5aba9', wall(pen) { band(pen, 0.3, 5, DEEP); band(pen, 2.06, 3.1, WHITE); } };
const nose = (paint, base) => Object.assign(paint, { base });
const cars = {
  bright: coach(bright), dark: coach(dark), smooth: cab(bright, { face: '#eef0ee', visor: true }),
  mp54: engine({ long: 20.73, shape: SLIM, lid: LEAF, grille: '#38502a', front: nose(() => {}, '#eceeec'), wall(pen, h) { band(pen, 0.9, 5, WHITE); pen.shape([[-h, 3.1], [h - 6, 3.1], [h - 2.6, 3.7], [h - 2.6, 5], [-h, 5]], LEAF, 0.5); pen.shape([[-h, 1.75], [h - 5, 1.7], [h - 1.6, 1.05], [-h, 1.05]], LIME); } }),
  mp40: engine({ long: 20.73, shape: SLIM, lid: DEEP, grille: '#0b4537', front: nose((pen) => pen.shape([[0, 1.1], [1.2, 2.7], [1.2, 5], [-1.2, 5], [-1.2, 2.7]], WHITE), DEEP), wall(pen, h) { band(pen, 0.9, 5, DEEP); pen.shape([[-h, 1.75], [2, 1.75, 6], [h - 2.2, 1.1], [h - 3.2, 1.1], [2, 2.3, 6], [-h, 2.35]], '#e9dfae'); pen.shape([[h - 3.6, 5], [h - 2.2, 3.1, 1], [h, 2.5], [h, 5]], WHITE); } }),
};
const model = { cars, gap: 0, coupled: 0, decks: [0.6, 2.86], driver: true, paint: WHITE };
const row = (list) => list.flatMap((c) => [c, `-${c}`]), B = 'bright', D = 'dark';
/** Twelve coaches, pulled. */
export default { ...model, train: ['mp40', ...row([B, D, B, B, D, D, B, D, B, D, B]), B, '-smooth'] };
/** The same, pushed, with the cab car in front. */
export const pushed = { ...model, train: ['smooth', `-${B}`, ...row([B, D, B, B, D, B, D, D, B, B, D]), '-mp54'] };
