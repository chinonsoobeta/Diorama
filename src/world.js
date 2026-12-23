// What every part of the map page shares: the chosen city, the state of things, and the map once it has loaded.
import { CITIES } from './cities.js';
import { LATE } from './network.js';
import { memory } from './words.js';
import { $, small } from './ui.js';

const asked = new URLSearchParams(location.search);
/** The city in the address, else the one seen last, else Vancouver. */
export const cityKey = [asked.get('city'), memory.get('city')].find((k) => k && Object.hasOwn(CITIES, k)) ?? 'vancouver', city = CITIES[cityKey], MODES = city.modes;
/** The view a city opens with. A tall window comes closer, to show the same part of town larger instead of more of the suburbs. */
export const begin = { ...city.start, zoom: city.start.zoom + Math.max(0, Math.log2(innerHeight / 900)) };

/** only: null for every line, or a choice of lines or of vehicles on their way somewhere (places.js).
 *  picked: the vehicle { trip }, place { name, stops, at } or route { route } the panel is about.
 *  depth: how many cards one can go back through. menu: 'city', 'lines', 'search', 'sources' or 'weather' while that covers the card.
 *  weather: 'clear', 'rain', 'snow' or 'current', from the address, else as last chosen (sky.js).
 *  seen: how many of the vehicles shown are on rails, on the road, and placed by a live report. counts: all that are moving, by line.
 *  follow: false, 'above', 'street' or 'driver'. strayed: the camera has left the vehicle it was following.
 *  cinema: the map plays by itself, and nothing else is on screen (cinema.js).
 *  target: how many seconds behind the timetable each trip is by its latest report. delays: the same as drawn, which changes gradually. */
export const state = { weather: [asked.get('weather'), memory.get('weather')].find((k) => ['clear', 'rain', 'snow', 'current'].includes(k)) ?? 'clear', t: 0, speed: 1, playing: true, synced: false, only: null, picked: null, depth: 0, menu: null, follow: false, resume: 'above', strayed: false, cinema: false, settle: 0, live: 'off', corrected: 0, counts: {}, seen: { rail: 0, road: 0, live: 0 }, delays: new Map(), target: new Map() };

/** act: what the page does when its time changes: { sync, unsync, setDay, jump } (main.js). */
export let net, map, layer, toLocal, toLngLat, act;
export const meet = (w) => { ({ net, map, layer, toLocal, toLngLat, act } = { net, map, layer, toLocal, toLngLat, act, ...w }); };

let watchers = [];
/** `f` runs whenever something may look different: after every action, and a few times a second. */
export const watch = (f) => { watchers.push(f); };
export const changed = () => { for (const f of watchers) f(); };
export const unwatch = () => { watchers = []; };

export const modeOf = (trip) => net.routes[net.tRoute[trip]].mode;
export const timeFor = (trip) => state.t - (state.synced ? state.delays.get(trip) ?? 0 : 0);
/** Until when a choice takes in this trip: its end or, for those on their way to a place, the last time it calls there. -Infinity if it never does. */
export function until(only, trip) {
  if (!only?.calls) return !only || (only.routes ? only.routes.has(net.tRoute[trip]) : only.modes.has(modeOf(trip).key)) ? net.due(trip) : -Infinity;
  const prof = net.tProf[trip], last = only.calls.get(net.profPat[prof]);
  return last === undefined ? -Infinity : net.tStart[trip] + net.profTime[net.profOff[prof] + last];
}
/** Does a choice take in this vehicle now? One on its way to a place counts until 45 seconds after it has left there, or for as long as it is being watched. */
export const among = (only, trip) => until(only, trip) !== -Infinity && (!only.calls || trip === state.picked?.trip || timeFor(trip) < net.tStart[trip] + net.plan(trip).go[only.calls.get(net.profPat[net.tProf[trip]])] + 45);
/** Is this vehicle part of what is shown? */
export const shown = (trip) => !state.only || among(state.only, trip);

/** How much of the window the panel and bars cover, so that whatever the camera looks at stays clear of them.
 *  On a wide window the list of weather opens on the right, for a moment, so the map stays where it was. */
export function padding() {
  if (state.cinema) return { left: 0, right: 0, top: 0, bottom: 0 };
  const foot = $('legend').offsetHeight, aside = state.menu === 'weather' && !small.matches, open = aside ? !!state.picked : !$('panel').hidden;
  if (small.matches) return { left: 0, right: 0, top: state.only ? 130 : 80, bottom: open ? foot + Math.min(innerHeight * 0.72, $('panel').offsetHeight) : foot + 205 };
  return { left: open ? 392 : 0, right: 0, top: 60, bottom: 120 };
}

/** The trips under way now, late ones included. */
export const underWay = () => [...net.activeTrips(state.t, state.synced && state.target.size ? LATE : 0)].filter((i) => { const t = timeFor(i); return t >= net.tStart[i] && t < net.tripEnd(i); });
