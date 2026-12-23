// The weather on the map: which look was chosen, how one turns into the next, and what the weather service last said.
import { tell } from './notice.js';
import { instant } from './time.js';
import { calm } from './ui.js';
import { CLEAR, LOOKS, lookOf, lying, readReport, readSnow, recent, reportAt, snowAt } from './weather.js';
import { memory, say } from './words.js';
import { changed, city, net, state } from './world.js';

const FADE = 2000, STEP = 60, HOUR = 3600e3; // milliseconds: from one look to the next, and between two changes of colour on the way

/** How much of everything the map shows now, on its way to what was chosen (see CLEAR). Always changed in place. */
export const weather = { ...CLEAR };
let from = null, goal = CLEAR, since = 0, drawn = 0;

// --- reports ----------------------------------------------------------------------
let report = null, snow = null, answered = 0, next = 0, failed = 0; // failed: how often in a row. answered: when the service was last asked, whether or not it knew anything
/** Is the map at the present, give or take an hour? Reports say nothing about any other time. */
const present = () => state.synced || Math.abs(instant(net.day, state.t) - Date.now()) < HOUR;
const TROUBLE = {
  elsewhen: () => say('The map is set to another time, so it shows clear weather.'), old: () => say('The last weather report is too old, so the map shows clear weather.'),
  missing: () => say('There’s no weather report right now, so the map shows clear weather.'), waiting: () => say('Asking for the latest report'),
};
const trouble = () => (!present() ? 'elsewhen' : !answered ? 'waiting' : !report ? 'missing' : recent(report, answered) ? null : 'old');
/** For the list: { report, depth }, or { why } if there is nothing to show. */
export const reported = () => { const why = trouble(); return why ? { why: TROUBLE[why]() } : { report, depth: lying(snow, answered) }; };

/** Asks for the latest report while someone wants to know. New ones come every hour, and more often when the weather turns. */
export async function ask() {
  if ((state.weather !== 'current' && state.menu !== 'weather') || document.hidden || Date.now() < next) return;
  next = Date.now() + Math.min(600_000, 60_000 * 2 ** failed++); // longer each time, because the service counts the requests of all visitors together
  const get = async (address, read) => read(await (await fetch(address, { signal: AbortSignal.timeout(20_000) })).json()), { sky, ground } = city.weather;
  const [a, b] = await Promise.allSettled([get(reportAt(sky), readReport), get(snowAt(ground), readSnow)]);
  if (a.value) { report = a.value; failed = 0; next = Date.now() + 600_000; } if (b.value) snow = b.value;
  answered = Date.now(); changed();
}

// --- looks ------------------------------------------------------------------------
let shown = null; // whether the current weather was to be seen a moment ago
/** Settles what the map is to look like. Called a few times a second, because time goes on and reports arrive. */
export function look() {
  const now = state.weather === 'current', why = now && trouble();
  if (shown && now && why && why !== 'waiting') tell(TROUBLE[why]);
  shown = now && !why; const to = !now ? LOOKS[state.weather] : why ? CLEAR : lookOf(report, lying(snow, answered));
  if (Object.keys(to).some((k) => to[k] !== goal[k])) { from = { ...weather }; goal = to; since = performance.now(); }
}
/** Is that clear weather, whatever was chosen? */
export const plain = () => Object.keys(CLEAR).every((k) => goal[k] === CLEAR[k]);
/** One step towards it. Returns whether anything has changed. */
export function drift(now = performance.now(), atOnce = calm.matches) {
  if (!from || (!atOnce && now - drawn < STEP)) return false;
  const u = atOnce ? 1 : Math.min(1, Math.max(0, now - since) / FADE), part = u * u * (3 - 2 * u); drawn = now;
  for (const k in weather) weather[k] = from[k] + (goal[k] - from[k]) * part;
  if (u === 1) from = null; return true;
}
/** `name`: 'clear', 'rain', 'snow' or 'current'. It stays until something else is chosen. */
export function setWeather(name) { state.weather = name; memory.set('weather', name); look(); ask(); changed(); }
