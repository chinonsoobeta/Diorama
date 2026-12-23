// The address bar. It says what is chosen, where the camera is and at what time, so that a link, a reload and the
// browser's Back and Forward buttons all lead to the same picture. Every card that is opened is a step in the history.
// What only this browser needs is kept with each step, in `history.state`: the exact time, whether it was live,
// how the vehicle was followed, and `past`, what was chosen in the steps before it.
import { play, stop } from './cinema.js';
import { join, moment, placeName, read, tripName, tripNamed } from './link.js';
import { tell } from './notice.js';
import { board, moved, nameOf, nextRide, reopen, underway } from './panels.js';
import { linesFor, placeFrom, viewOf } from './places.js';
import { riding, setFollow } from './ride.js';
import { serviceTime } from './time.js';
import { date, onLanguage, say } from './words.js';
import { begin, changed, city, cityKey, map, net, padding, state, toLngLat, toLocal, watch } from './world.js';

const world = () => ({ net, toLocal, toLngLat });
const noted = () => (Array.isArray(history.state?.past) ? history.state : null);
const asked = read(location.search, city), rideOf = (want) => city.rides.find((r) => r.key === want.ride);

// --- opening what an address asks for -------------------------------------------------
const uncovered = () => asked.day && !net.days.includes(asked.day); // a day without a timetable: the map opens at now instead
/** When the map opens: { day, t, live }, and for a time that was asked for also how it was playing. */
export function opening() {
  const s = serviceTime(), open = net.days.includes(s.date), now = { day: open ? s.date : net.days.at(-1), t: s.t, live: open }, note = noted();
  if (uncovered()) return now;
  const ride = rideOf(asked), next = ride && nextRide(ride, asked.day ?? now.day, asked.t ?? s.t);
  if (next && next.t !== null) { tell(() => moved(next, asked.day ?? now.day)); return { day: next.day, t: next.t, live: false, playing: true, speed: 1 }; }
  if (!asked.day && asked.t === undefined) return now;
  if (note?.synced && open && asked.day === s.date) { // this vehicle was live: it still is, unless it has arrived
    net.setDate(s.date); const trip = tripNamed(world(), asked.trip); if (trip !== undefined && s.t < net.tripEnd(trip) + 900) return now;
  }
  return { day: asked.day ?? now.day, t: note?.t ?? asked.t ?? s.t, live: false, playing: note?.playing ?? true, speed: note?.speed ?? 1 };
}

/** What an address asks to see: some lines by themselves, a card, and from where. A trip that doesn't run that day gives way to its own line. `lost`: something else it names isn't there. */
function wanted(want, note) {
  const trip = tripNamed(world(), want.trip), place = placeFrom(want), gone = want.trip && trip === undefined, own = gone && !place ? linesFor(want.trip.split('@')[0]) : null, only = own ?? linesFor(want.line);
  return {
    only, own, what: trip !== undefined ? { trip } : place ?? (only && (note?.card ?? true) ? only.place ?? { route: only } : null),
    camera: own ? undefined : want.camera, // the view in the link was of the vehicle
    lost: gone || (want.line && !only) || ((want.station ?? want.stop ?? want.corner) && !place) || (want.ride && !rideOf(want)),
  };
}
/** Points the camera before the map has loaded, so that only what will be in view is fetched. */
export function aim() {
  const note = noted(), ride = rideOf(asked), next = ride && nextRide(ride), { what, camera } = next ? { what: { trip: next.trip }, camera: asked.camera } : wanted(asked, note), view = camera ?? (what && viewOf(what));
  if (view) map.jumpTo({ ...view, elevation: 0, padding: note?.pad ?? padding() });
}
/** `still`: be there at once, without moving the camera there. */
function show(want, note, still) {
  if (want.ride === 'all') { play(true); return; } stop();
  const ride = rideOf(want); if (ride) { board(ride, still); return; }
  const { only, own, what, camera, lost } = wanted(want, note), { day } = moment(net.day, state.t); reopen(only, what, note?.depth);
  if (own) tell(() => (state.only?.key === own.key ? say('This trip isn’t in the timetable for {date}, so I’m showing its line.', { date: date(day, 'plain') }) : ''));
  else if (lost) tell(() => say('I couldn’t find everything in this link. It may be out of date.'));
  const how = what?.trip === undefined || !underway(what.trip) ? false : note ? note.follow : want.view ?? 'above';
  if (how) { setFollow(how, { view: camera && { zoom: camera.zoom, bearing: camera.bearing, pitch: camera.pitch }, still }); return; }
  if (what?.trip !== undefined && note?.strayed) { state.strayed = true; changed(); }
  const view = camera ? { ...camera, elevation: 0, padding: note?.pad ?? padding() } : what ? viewOf(what) : { ...begin, elevation: 0, padding: padding() };
  if (view) { if (still) map.jumpTo(view); else map.flyTo({ ...view, maxDuration: 2500 }); }
}

// --- keeping the address up to date -----------------------------------------------------
let entry = {}, past = [], queued = false, waiting = 0; // entry: this step as it was last written. waiting: for the browser to go back

/** The part of the address about what is chosen. Cinematic mode chooses for itself. */
function chosen() {
  if (state.cinema) return { ride: 'all' };
  const { picked, only } = state;
  return { line: only?.key, ...(picked?.trip !== undefined ? { trip: tripName(world(), picked.trip) } : picked?.stops ? placeName(world(), picked) : {}) };
}
const choice = (parts) => `${join(parts)}${state.picked && !state.cinema ? '&' : ''}`; // a line can be shown with its card or without
const written = ({ center: [lon, lat], zoom, bearing, pitch }) => [zoom.toFixed(2), lat.toFixed(5), lon.toFixed(5), bearing.toFixed(1), pitch.toFixed(1)].map(Number).join('/');
/** Where the camera is. The view a city opens with is not worth writing down. */
function sight() {
  const c = map.getCenter(), now = written({ center: [c.lng, c.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() });
  return riding() ? { view: state.follow } : now === written(begin) ? {} : { map: now };
}
const address = (parts, seen) => `?${join({ city: cityKey, ...parts, ...seen, weather: state.weather !== 'clear' && state.weather, ...((!state.synced || parts.trip) && moment(net.day, state.t)) })}`;
const moving = () => map.isMoving() || performance.now() < state.settle;
/** Whatever makes a step worth writing again. A vehicle being followed takes the middle of the map along with it. */
const sign = () => { if (state.cinema) return [state.synced, state.weather, Math.floor(state.t / 60)].join(); const { map: at } = sight(), t = state.synced ? '' : `${net.day}/${Math.floor(state.t / 60)}`; return [state.follow ? at?.split('/').filter((_, i) => i !== 1 && i !== 2) : at, state.follow, state.strayed, state.synced, state.playing, state.speed, state.weather, t].join(); };

/** Writes what is on screen into this step of the history, or into a new one. */
function write(how = 'replaceState', underWay = moving()) {
  const parts = chosen(), seen = state.cinema ? {} : riding() || !underWay ? sight() : how === 'pushState' ? {} : entry.seen; // on the way somewhere, the view is not known yet
  const { t, playing, speed, cruise, synced, follow, strayed, picked, depth } = state;
  history[how]({ t, playing, speed: cruise || speed, synced, follow, strayed, card: !!picked, depth, choice: choice(parts), past, pad: map.getPadding() }, '', address(parts, seen));
  entry = { choice: choice(parts), picked, parts, seen, sign: sign(), at: performance.now() }; entitle();
}
const entitle = () => {
  const about = state.picked ?? (state.only && { route: state.only }), name = state.cinema ? say('Cinematic mode') : about && nameOf(about);
  document.title = name ? say('Diorama: {name}, {city}', { name, city: say(city.name) }) : say('Diorama: {city}', { city: say(city.name) });
};

function record() {
  if (!map || waiting) return;
  const now = choice(chosen());
  if (now === entry.choice) { if (!moving() && performance.now() - entry.at > 1000 && sign() !== entry.sign) write(); return; }
  if (entry.parts.ride) { write(); return; } // cinematic mode is over. Its step is now about what it ended with, so that Back doesn't start it again
  if (state.cinema || (state.picked && state.picked !== entry.picked)) { // a card was opened: a new step. The one before keeps the view it was left with
    if (!entry.seen?.view) { const seen = riding() ? entry.seen : sight(); history.replaceState({ ...history.state, t: state.t, pad: map.getPadding() }, '', address(entry.parts, seen)); }
    past = [...past, entry.choice].slice(-60); write('pushState'); return;
  }
  // Something was closed. If the history already has a step for what is left, go back there, so that Back does not open it all again.
  const back = past.lastIndexOf(now); if (back < 0) { write(); return; }
  waiting = setTimeout(() => { waiting = 0; past = []; record(); }, 1000); history.go(back - past.length);
}
const later = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; record(); }); } };

function arrive() {
  if (!map) return;
  const note = noted(); past = note?.past ?? [];
  if (waiting) { clearTimeout(waiting); waiting = 0; entry = { ...entry, choice: note?.choice, picked: null }; if (choice(chosen()) === entry.choice) write(); else record(); return; } // the map stays as it is
  show(read(location.search, city), note, false); write();
}

/** Opens what the address asks for, and from then on the address follows. */
export function addAddress() {
  const note = noted(); past = note?.past ?? [];
  show(asked, note, true); write();
  if (uncovered()) { const { day } = moment(asked.day, asked.t ?? 0); tell(() => say('The timetable doesn’t cover {date}, the day in this link.', { date: say('{date}, {year}', { date: date(day, 'plain'), year: day.slice(0, 4) }) })); } // matters more than what was told on the way
  watch(later); map.on('moveend', later);
  addEventListener('popstate', arrive); onLanguage(() => { if (map) entitle(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) settleUp(); });
}
/** The last word before the page is left. */
export function settleUp() { if (map && !waiting && entry.at) write('replaceState', false); }
