// What is on screen, as an address: the part after the '?'. Nothing here needs a page, so that it can be tested by itself.
import { DAY_START, shift } from './network.js';

/** { line: 'bus/99' } as 'line=bus/99'. Empty parts are left out. An address may hold slashes, commas, colons and @ as they are. */
export const join = (parts) => Object.entries(parts).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%(?:2F|2C|3A|40)/g, decodeURIComponent)}`).join('&');

/** An address taken apart. Whatever makes no sense is left out. */
export function read(search, { bounds: [[west, south], [east, north]] }) {
  const q = new URLSearchParams(search), text = Object.fromEntries(['line', 'trip', 'station', 'stop', 'corner', 'ride'].map((k) => [k, q.get(k) || undefined]));
  const [zoom, lat, lon, bearing = 0, pitch = 0] = (q.get('map') ?? '').split('/').map(Number);
  const seen = zoom >= 8.5 && zoom <= 22 && lat > south && lat < north && lon > west && lon < east && Math.abs(bearing) <= 360 && pitch >= 0 && pitch <= 85;
  return { ...text, view: ['street', 'driver'].find((v) => v === q.get('view')), camera: seen ? { zoom, center: [lon, lat], bearing, pitch } : undefined, ...when(q.get('day'), q.get('time')) };
}

// --- times ------------------------------------------------------------------------
const two = (n) => String(n).padStart(2, '0');
/** The day and time a clock shows: at 1 am the calendar has moved on, though the service day has not. */
export const moment = (day, t) => ({ day: shift(day, t >= 86400 ? 1 : 0), time: `${two(Math.floor(t / 3600) % 24)}:${two(Math.floor((t % 3600) / 60))}` });
/** The service day and second for them. Either may be missing. */
function when(day, time) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time ?? ''), t = m ? +m[1] * 3600 + +m[2] * 60 : undefined, early = t < DAY_START;
  const on = /^\d{4}-\d\d-\d\d$/.test(day ?? '') && !Number.isNaN(Date.parse(day)) && shift(day, 0) === day ? shift(day, early ? -1 : 0) : undefined;
  return { day: on, t: early ? t + 86400 : t };
}
/** Seconds of the service day as '13:05', or '13:05:30'. A trip may start before the day does ('-1:30') or late in the night ('25:10'). */
const start = (t) => { const a = Math.abs(t); return `${t < 0 ? '-' : ''}${Math.floor(a / 3600)}:${two(Math.floor((a % 3600) / 60))}${a % 60 ? `:${two(a % 60)}` : ''}`; };
const second = (text = '') => { const m = /^(-?)(\d\d?):(\d\d)(?::(\d\d))?$/.exec(text); return m ? (m[1] ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60 + +(m[4] ?? 0)) : null; };

// --- places -----------------------------------------------------------------------
const spot = ([lon, lat]) => `${lat.toFixed(5)},${lon.toFixed(5)}`;
/** A place by its position, because names depend on the language and some numbers are used twice. A single stop has its number as well. */
export function placeName({ net, toLngLat }, { stops, at, station }) {
  const where = spot(toLngLat(...at)), code = stops.size === 1 && net.stops[[...stops][0]][4];
  return station ? { station: where } : stops.size > 1 ? { corner: where } : { stop: code ? `${code}@${where}` : where };
}
/** { code, at: [x, y] } for a place written as above, or null. */
export function placeIn({ toLocal }, text) {
  const m = /^(?:(.+)@)?(-?\d+\.?\d*),(-?\d+\.?\d*)$/.exec(text ?? ''); return m && { code: m[1], at: toLocal(+m[3], +m[2]) };
}

/** Does one of these lines (a choice from places.js) call at one of these stops, on whatever day? On a day without it, a line still belongs there. */
export function serves(net, { modes, routes }, stops) {
  const seen = new Set();
  return net.tProf.some((prof, trip) => {
    const p = net.profPat[prof], r = net.tRoute[trip]; if (seen.has(p) || !(routes ? routes.has(r) : modes.has(net.routes[r].mode.key))) return false;
    seen.add(p); return net.patStop.subarray(net.patOff[p], net.patOff[p + 1]).some((s) => stops.has(s));
  });
}

// --- trips ------------------------------------------------------------------------
// Published trip numbers change with every timetable, and some agencies give none. So a trip goes by its line,
// the time it starts on the day shown, and its first stop. If that fits several, its last stop is added.
const known = ({ net, toLngLat }, stop) => { const [, x, y, , code] = net.stops[stop]; return String(code || spot(toLngLat(x, y))); };
const ends = (world, trip) => { const s = world.net.stopsOf(trip); return [s[0], s.at(-1)].map(({ stop }) => known(world, stop)); };
/** The trips of the day shown that start at `t` on a line. */
function starting({ net }, line, t) {
  const found = [];
  for (let k = net.lowerBound(t); k < net.trips.length && net.tStart[net.trips[k]] === t; k++) if (net.routes[net.tRoute[net.trips[k]]].key === line) found.push(net.trips[k]);
  return found;
}
export function tripName(world, trip) {
  const { net } = world, line = net.routes[net.tRoute[trip]].key, t = net.tStart[trip], [from, to] = ends(world, trip);
  return [line, start(t), from, ...(starting(world, line, t).filter((i) => ends(world, i)[0] === from).length > 1 ? [to] : [])].join('@');
}
/** The trip with that name on the day shown, if there is one. A stop can get a new number: if nothing goes by the old one any more, the line's only trip at that time is the one. */
export function tripNamed(world, name = '') {
  const [line, at, from, to] = name.split('@'), t = second(at), found = t === null ? [] : starting(world, line, t);
  return found.find((i) => { const [a, b] = ends(world, i); return a === from && (!to || b === to); }) ?? (found.length === 1 && !world.net.stops.some((_, stop) => known(world, stop) === from) ? found[0] : undefined);
}
