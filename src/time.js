// The city's own clock. A service day runs 4 am to 4 am, so late trains belong to the evening before.
import { DAY_START, shift } from './network.js';
import { city, net, state } from './world.js';

const PARTS = new Intl.DateTimeFormat('en-CA', { timeZone: city.zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** The service day and second of a real instant. */
export function serviceTime(ms = Date.now(), parts = PARTS) {
  const p = Object.fromEntries(parts.formatToParts(ms).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`, t = +p.hour * 3600 + +p.minute * 60 + +p.second + (ms % 1000) / 1000;
  return t < DAY_START ? { date: shift(date, -1), t: t + 86400 } : { date, t };
}
/** The same for another city's time zone. */
export const timeIn = (zone) => serviceTime(Date.now(), new Intl.DateTimeFormat('en-CA', { ...PARTS.resolvedOptions(), hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: zone }));

/** Real instant for a second of the chosen service day. */
export function instant(date, t) {
  const guess = Date.parse(`${date}T00:00Z`) + t * 1000 + 8 * 36e5, s = serviceTime(guess);
  const drift = (Date.parse(s.date) - Date.parse(date)) / 1000 + s.t - t;
  return guess - drift * 1000;
}
/** Hours the city's clock is ahead of the reader's own; negative when it is behind. */
export function hoursAhead() {
  const ms = instant(net.day, state.t), here = -new Date(ms).getTimezoneOffset() * 60, wall = Date.parse(`${net.day}T00:00Z`) / 1000 + state.t;
  return Math.round(((wall - ms / 1000 - here) / 3600) * 2) / 2;
}
