// exo's commuter trains: Bombardier's MultiLevel coaches with an F59PHI, ALP-45DP or F59PH locomotive, and CRRC's new coaches with a Siemens Charger.
import { band, cab, coach } from './coach.js';
import { SLIM, TALL, engine } from './engine.js';

const BLUE = '#2647a0', SKY = '#8fbbe6', WHITE = '#e8ecef', SILVER = '#b3b8b9', GREY = '#a6a8a3', BLACK = '#101316';
const based = (base, paint = () => {}) => Object.assign(paint, { base });
/** Waves in white and light blue, from the tail up to `z` at the tip. */
const waves = (pen, h, z) => { for (const [d, c] of [[0, WHITE], [-0.22, SKY], [-0.42, BLUE]]) pen.line([[-h, 1.35 + d], [-h * 0.45, 1.4 + d, 3], [h * 0.2, z + 0.5 + d, 4], [h, z + d]], 0.24, c, 4); };
const multi = { flat: true, tall: 4.42, doors: '#8f9392', end: '#7b8080', lid: '#8f9595', wall(pen) { band(pen, 0.3, 5, GREY); band(pen, 0.3, 1.1, BLUE); pen.shape([[-7, 1.1], [-7, 2.7], [-4, 2.5, 3], [0.5, 1.75, 3], [7, 1.5], [7, 1.1]], SKY); pen.shape([[-7, 1.1], [-7, 2.3], [-4.4, 2.2, 2], [-1.6, 1.1]], BLUE); pen.line([[-7, 2.76], [-4, 2.56, 3], [0.5, 1.82, 3], [7, 1.56]], 0.1, WHITE, 3); } };
const crrc = (patch) => ({ flat: true, tall: 4.6, doors: '#c6c9ca', end: '#8d9293', lid: '#9fa4a5', wall(pen) { band(pen, 0.3, 5, SILVER); band(pen, 0.3, 0.62, '#54595b'); if (patch) for (const [a, b, low, high] of [[-6.6, -5.5, 0.62, 4.2], [-4.4, -3.6, 1.0, 3.4], [-2.9, -2.3, 2.1, 4.2]]) pen.box(a, low, b, high, patch); } });
const alp = engine({ long: 21.8, shape: TALL, lid: '#7f8688', mask: '#16264f', front: based(BLUE, (pen) => { pen.box(-2, 1.25, 2, 1.5, WHITE); pen.box(-2, 1.05, 2, 1.25, SKY); }), wall(pen, h) { band(pen, 0.9, 5, SILVER); pen.shape([[h - 5.2, 5], [h - 3.6, 2.6, 2], [h - 2.4, 1.5], [h, 1.5], [h, 5]], BLUE); pen.shape([[-h, 1], [-h, 2.6], [-h * 0.6, 3.2, 3], [0, 1.6, 4], [h * 0.4, 1]], BLUE); waves(pen, h, 1.3); } });
const model = {
  gap: 0, coupled: 0, decks: [0.6, 2.6], driver: true, paint: SILVER,
  cars: {
    multi: coach(multi), multicab: cab(multi, { face: '#8f9595', visor: true, trim: BLUE }), plain: coach(crrc()), rose: coach(crrc('#d94f78')), crrccab: cab(crrc(), { face: '#c3c7c8', visor: true }), alp,
    phi: engine({ long: 17.86, shape: SLIM, lid: BLUE, mask: '#1c367f', front: based('#c2c6c7', (pen) => { pen.box(-2, 2.55, 2, 5, BLUE); [WHITE, SKY, BLUE].forEach((c, i) => pen.box(-2, 2.2 - i * 0.2, 2, 2.67 - i * 0.22, c)); }), wall(pen, h) { band(pen, 0.9, 5, SILVER); pen.shape([[h - 9, 5], [h - 6.4, 2.95, 2], [h, 2.5], [h, 5]], BLUE); waves(pen, h, 2.55); } }),
    charger: engine({ long: 21.79, shape: TALL, lid: '#6e7476', mask: '#050607', front: based(BLACK), wall(pen, h) { band(pen, 0.9, 5, '#a8adae'); pen.shape([[h - 2.0, 0.9], [h - 1.5, 2.6, 0.6], [h - 3.0, 4.0, 0.6], [h - 3.4, 5], [h, 5], [h, 0.9]], BLACK); } }),
    f59: engine({ long: 17.73, shape: TALL, lid: '#8d9395', mask: '#1d3c78', front: based('#5d9ad8', (pen) => pen.box(-2, 1.05, 2, 1.6, BLUE)), wall(pen, h) { band(pen, 0.9, 5, SILVER); pen.shape([[h - 4.4, 5], [h - 3.2, 1.6, 1], [h - 3.2, 0.9], [h, 0.9], [h, 5]], '#5d9ad8'); waves(pen, h, 1.3); } }),
  },
};
const row = (...list) => list.flatMap((c) => [c, `-${c}`]), M = 'multi';
/** With an F59PHI. */
export default { ...model, train: ['phi', ...row(M, M, M, M, M), M, '-multicab'] };
/** With an ALP-45DP, which pushes here. */
export const alps = { ...model, train: ['multicab', `-${M}`, ...row(M, M, M, M, M, M), '-alp'] };
/** With an F59PH, as mostly to Mascouche. */
export const old = { ...model, train: ['f59', ...row(M, M, M, M, M), M, '-multicab'] };
/** The new trains to Saint-Jérôme and Vaudreuil. */
export const fresh = { ...model, train: ['charger', 'plain', '-rose', 'rose', '-plain', ...row('plain', 'rose', 'plain', 'rose'), 'plain', '-crrccab'] };
