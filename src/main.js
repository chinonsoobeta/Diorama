// The map page: loads one city's timetable, draws its vehicles where they should be, and keeps time.
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { Map as LibreMap, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { addAddress, aim, opening, settleUp } from './address.js';
import { addBars, renderBars } from './bars.js';
import { detail, paint, palette, placeNames, style } from './basemap.js';
import { addCinema, roam } from './cinema.js';
import { routeBadge, tagRoutes } from './cities.js';
import { air, dressBuildings, sunAt, windowsLit } from './light.js';
import { fileOf, unpacked } from './files.js';
import { delaysFromLive, settle } from './live.js';
import { DAY_END, DAY_START, Network, ROAD, plane, shift } from './network.js';
import { over, renderNotice, tell } from './notice.js';
import { headOf, pick, renderPanel, routeOf } from './panels.js';
import { drawPlaces, findPlaces, forgetPlaces, heading, showOnly, stationAt, stopAt } from './places.js';
import { addGestures, follow, riding, wander } from './ride.js';
import { LOOP } from './rain.js';
import { TransitLayer } from './scene.js';
import { ask, drift, look, weather } from './sky.js';
import { instant, serviceTime } from './time.js';
import { $, calm, clamp, el, put, small } from './ui.js';
import { under } from './weather.js';
import { lang, memory, onLanguage, say } from './words.js';
import { MODES, begin, changed, city, cityKey, layer, map, meet, modeOf, net, padding, shown, state, timeFor, toLocal, underWay, unwatch, watch } from './world.js';

setWorkerUrl(new URL(workerUrl, location.href).href);

// --- vehicles ---------------------------------------------------------------
/** Every vehicle to draw now. Also counts them. */
function vehiclesNow() {
  const list = [], counts = Object.fromEntries(MODES.map((m) => [m.key, 0])), seen = { rail: 0, road: 0, live: 0 }; let corrected = 0;
  for (const trip of underWay()) {
    const live = state.synced && state.target.has(trip); counts[modeOf(trip).key]++; if (live) corrected++;
    if (!shown(trip)) continue;
    list.push({ trip, dist: net.progress(trip, timeFor(trip)).dist }); seen[ROAD.has(net.kind(trip)) ? 'road' : 'rail']++; if (live) seen.live++;
  }
  Object.assign(state, { counts, corrected, seen }); return list;
}

let lastShade = null, lastLook = 0;
function shade() {
  const now = sunAt(instant(net.day, state.t), city.sun), alt = Math.round(now.alt * 2) / 2, az = Math.round(now.az), key = [alt > -9 ? `${alt}/${az}` : 'night', ...Object.values(weather)].join();
  air.city[1] = windowsLit(state.t);
  if (key === lastShade) return;
  lastShade = key; air.city[2] = clamp((3 - alt) / 8, 0, 1);
  // The light turns from the sun to the moon after dusk, fading out in between.
  const day = alt > -6, { p, sun, ground } = under(weather, palette(alt), { alt: day ? Math.max(alt, 3) : 55, az: day ? az : 320, strength: clamp(Math.abs(alt + 6) / 2, 0.05, 1), shadow: 0.24 * clamp(alt / 5, 0, 1) }, alt); paint(map, p, sun, ground);
  layer.busColor = alt > 1 - 3 * weather.snow ? '#1b3a5c' : '#d5dfe8'; // pale buses vanish on a daytime map, dark ones at night. Snow stays bright for longer
}

/** A computer that cannot keep up draws no rain or snow in the air, and then fewer pixels, instead of stuttering. */
let pace = {};
function keepPace(ms) {
  if (pace.weather !== state.weather) pace = { weather: state.weather, frames: 0, ms: 0, was: null }; // another look, another try
  if (pace.done || ms > 150 || !map.areTilesLoaded()) return; // paused or still loading, not slow
  pace.ms += ms; if (++pace.frames < 150) return;
  const mean = pace.ms / pace.frames, sharp = map.getPixelRatio(), { was } = pace, doubt = was && mean > was.mean * 0.9;
  pace.frames = pace.ms = 0; pace.was = null;
  if (was?.sharp < sharp) { // sharp again for a moment, to see whether fewer pixels had helped
    if (mean * 0.9 > was.mean) map.setPixelRatio(was.sharp); else pace.done = true; // they had not, as on a phone that saves power
  } else if (mean > 28 && layer.raining) { pace.dry = true;
  } else if (mean > 28 && (doubt || sharp > 1)) {
    pace.was = { mean, sharp }; map.setPixelRatio(doubt ? was.sharp : Math.max(1, sharp * 0.75));
  }
}

// --- time -------------------------------------------------------------------
let prev = performance.now(), frame = 0, drawn = 0;
/** Milliseconds between two pictures: about 60 a second while riding along. In a wide view a vehicle moves less than a pixel in that time, so 30 look the same for half the work. */
const gap = () => (state.follow || state.speed * 25 > layer.mpp * 30 ? 12 : 28); // at 25 metres a second
function tick(now) {
  // Ask for the picture before the next tick: in the other order the map draws only every second time.
  if ((state.playing || state.synced) && now - drawn > gap()) { roam(Math.min(0.25, (now - drawn) / 1000)); drawn = now; map.triggerRepaint(); }
  frame = requestAnimationFrame(tick); keepPace(now - prev);
  const dt = Math.min(0.25, (now - prev) / 1000); prev = now;
  if (state.synced) {
    const s = serviceTime();
    if (s.date === net.day || net.dates[s.date]?.length) { state.t = s.t; if (s.date !== net.day) turnDay(s.date); }
    else { unsync(); Object.assign(state, { t: DAY_END - 1, playing: false }); limits(); } // the timetable has run out
    settle(net, state.t, state.delays, state.target, dt);
  } else if (state.playing) {
    state.t += dt * state.speed;
    if (state.t >= DAY_END) {
      const next = shift(net.day, 1);
      if (net.dates[next]?.length) { state.t = DAY_START; turnDay(next); } else { state.t = DAY_END - 1; state.playing = false; }
    }
  }
  if (state.follow && state.picked?.trip !== undefined) follow(dt);
  Object.assign(layer, { aboard: riding(), still: calm.matches || !!pace.dry }); if (state.playing || state.synced) layer.clock = (layer.clock + dt) % LOOP; // what falls stops when time does
  if (drift(now)) { shade(); map.triggerRepaint(); }
  if (now - lastLook > 200) { lastLook = now; look(); shade(); changed(); }
}
function unsync() { state.synced = false; state.delays.clear(); state.target.clear(); }
function sync() {
  const s = serviceTime(); if (!net.dates[s.date]?.length) return;
  if (s.date !== net.day) setDay(s.date);
  Object.assign(state, { t: s.t, synced: true, playing: true }); correct();
  changed(); map.triggerRepaint(); pollLive();
}
/** Trips are numbered across all days, but a picked one may not run on the new day. */
function setDay(iso) {
  net.setDate(iso); limits(); if (!map) return;
  if (state.picked?.trip !== undefined && !net.trips.includes(state.picked.trip)) pick(null);
  if (state.only?.routes) showOnly(state.only.place ? heading(state.only.place) : state.only); // a route may take other streets on another day
}
/** 4 am: whatever is still on the road carries on into the new day, where it goes by another number. */
function turnDay(iso) {
  const on = (trip) => (shift(net.day, 1) === iso ? net.overnight(trip) : undefined), carry = (m) => new Map([...m].flatMap(([k, v]) => (on(k) === undefined ? [] : [[on(k), v]])));
  Object.assign(state, { delays: carry(state.delays), target: carry(state.target) });
  const { picked } = state, same = picked?.trip === undefined ? undefined : on(picked.trip); if (same !== undefined) picked.trip = layer.selected = same;
  setDay(iso);
}
function limits() { $('now').hidden = over(); }

let nextPoll = 0; const reports = new Map(); // the latest one about each trip
/** Seconds are counted from the shown day, so that a report from 3:59 am still counts at 4:01. */
const second = (s) => { const at = serviceTime(s * 1000); return at.t + (Date.parse(at.date) - Date.parse(net.day)) / 1000; };
function correct() {
  for (const [trip, v] of reports) if (Date.now() / 1000 - v.time > 900) reports.delete(trip); // good for a quarter of an hour
  state.target = delaysFromLive(net, reports.values(), toLocal, second);
}
async function pollLive() {
  if (!city.live || !state.synced || document.hidden || Date.now() < nextPoll) return;
  nextPoll = Date.now() + 90_000;
  try {
    const answer = await fetch(`/api/live/${cityKey}`, { signal: AbortSignal.timeout(20_000) }); if (!answer.ok) throw new Error(`Live reports: ${answer.status}`);
    const r = await answer.json(); state.live = r.status ?? 'error'; if (r.wait >= 0) nextPoll = Date.now() + r.wait - 1000 * (answer.headers.get('age') ?? 0); // when there may be news. An answer that was kept has waited a while already
    for (const v of r.vehicles ?? []) if (!(reports.get(v.trip)?.time > v.time)) reports.set(v.trip, v);
  } catch { state.live = 'error'; }
  if (state.synced) correct();
}

// --- start --------------------------------------------------------------------
const loading = $('loading'), EDGES = ['top', 'tools', 'dock']; // out of reach (inert) until the map is there
function label() {
  document.title = say('Diorama: {city}', { city: say(city.name) }); $('map').setAttribute('aria-label', say('3D map of transit {place}', { place: say(city.place) }));
}

async function start() {
  $('stuck').remove(); memory.set('city', cityKey); label(); put(loading.lastElementChild, say('Loading {city}', { city: say(city.name) }));
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('no WebGL');
  const get = async (name) => {
    const quiet = new AbortController(), limit = setTimeout(() => quiet.abort(), 30_000), r = await fetch(fileOf(name), { signal: quiet.signal }); clearTimeout(limit); // once it answers, it may take its time
    if (!r.ok) throw new Error(`${name}: ${r.status}`); return r;
  };
  const [meta, bin] = await Promise.all([get(`${cityKey}.json`).then((r) => r.json()), get(`${cityKey}.bin`).then(unpacked)]);
  const timetable = new Network(meta, bin); tagRoutes(timetable, city); meet({ net: timetable, ...plane(timetable.origin) });

  const { day, live, ...time } = opening(); Object.assign(state, time); setDay(day); findPlaces();

  meet({ map: new LibreMap({ container: 'map', style: style(city.sun[0]), ...begin, minZoom: 8.5, maxZoom: 22, maxPitch: 85, maxBounds: city.bounds, attributionControl: false, canvasContextAttributes: { antialias: true } }) });
  const dress = dressBuildings(map.getCanvas().getContext('webgl2')); // before any building is drawn
  if (import.meta.env.DEV) window.app = { state, map, net: () => net, layer: () => layer };
  map.setPadding(padding()); aim();
  map.once('style.load', () => { map.getSource('osm').calculateTileZoom = detail(city.sun[0], small.matches ? 7000 : 9500); });
  map.on('webglcontextlost', () => { settleUp(); halt(); const stopped = setTimeout(() => fail(STOPPED), 5000); map.once('webglcontextrestored', () => { clearTimeout(stopped); revive(); }); });
  let streets = false, checks = 0, again = 6; const arrival = (e) => { if (e.sourceId === 'osm' && e.tile?.state === 'loaded') { streets = true; map.off('sourcedata', arrival); } }; map.on('sourcedata', arrival);
  await ready();

  meet({ layer: new TransitLayer(net, MODES, () => layer.place(vehiclesNow())) }); Object.assign(layer, { onAir: dress, falling: weather, goes: (trip) => [headOf(trip), ROAD.has(net.kind(trip)) || net.kind(trip) === 'streetcar' ? routeBadge(city, routeOf(trip)) : ''] });
  map.addLayer(layer, 'station-dot');
  meet({ act: { sync, unsync, setDay: (day) => { unsync(); setDay(day); lastShade = null; map.triggerRepaint(); changed(); }, jump: (t) => { unsync(); state.t = t; shade(); map.triggerRepaint(); changed(); } } });
  speak(); addBars();
  for (const id of EDGES) $(id).inert = false;
  look(); drift(undefined, true); addClicks(); addGestures(); addCinema(); shade(); watch(renderPanel); watch(renderBars); watch(renderNotice); if (live) sync(); else changed();
  onLanguage(() => { if (!map) return; label(); findPlaces(); speak(); showOnly(state.only); });
  addAddress();
  frame = requestAnimationFrame(tick); ask();
  polling = setInterval(() => {
    pollLive(); ask(); if (streets || document.hidden) return;
    if (++checks === 2) tell(() => say('The street map isn’t loading right now. Transit lines and vehicles still work.')); // ten seconds in view without a single street
    if (checks === again) { // after 30 seconds, one minute, two…: MapLibre itself asks only once where the tiles are. Tiles that failed have to go first, or it waits for them for good
      again *= 2; map.style.tileManagers?.osm?.clearTiles(); const osm = map.getSource('osm'); osm.setUrl(osm.url);
    }
  }, 5000);
  loading.classList.add('done'); setTimeout(() => { if (loading.classList.contains('done')) loading.remove(); }, 450);
}
/** Waits for the first full picture. If the streets take longer than 8 seconds, the map opens without them. It cannot do without MapLibre's worker, which also draws the stations.
 *  Only time in which the browser draws counts: a page opened in the background gets its map once someone looks at it. */
async function ready() {
  const whole = map.once('load'); let waited = 0;
  while (!(await Promise.race([whole, new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 500)); })]))) {
    waited += 500;
    if (waited > 8000 && map.isSourceLoaded('stations')) return;
    if (waited > 20_000) throw new Error('the map’s worker never answered');
  }
}

/** Browsers keep a page that is left, to make going back quick. A map kept like that would hold on to hundreds of megabytes,
 *  so it is given up here, and made again on return from what the address says. */
let polling = 0;
const halt = () => { cancelAnimationFrame(frame); clearInterval(polling); unwatch(); };
addEventListener('pagehide', () => {
  settleUp(); halt(); map?.remove();
  meet({ net: null, map: null, layer: null }); forgetPlaces(); reports.clear(); delete window.app;
});
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

/** The names on the map, in the current language. */
function speak() { drawPlaces(); map.setLayoutProperty('place', 'text-field', placeNames(lang)); map.getCanvas().setAttribute('aria-label', say('Map')); }

function addClicks() {
  const placeAt = (pt) => map.queryRenderedFeatures([[pt.x - 6, pt.y - 6], [pt.x + 6, pt.y + 6]], { layers: ['station-dot', 'station-name', 'bus-stops'] })[0];
  map.on('click', (e) => {
    const v = layer.pick(e.point), f = v ? null : placeAt(e.point);
    if (v) pick({ trip: v.trip });
    else if (f) pick(f.source === 'stations' ? stationAt(f.properties.key) : stopAt(f.properties.i));
    else if (!riding()) pick(null);
  });
  map.on('mousemove', (e) => { if (!e.originalEvent.buttons) map.getCanvas().style.cursor = layer.pick(e.point, 12) || placeAt(e.point) ? 'pointer' : ''; });
  map.on('dragstart', (e) => { if (e.originalEvent && state.follow === 'above' && !(e.originalEvent.touches?.length > 1)) wander(); });
}

/** Covers the page again with a sentence and the ways out of here. */
function fail(words, again = true) {
  loading.classList.remove('done'); loading.classList.add('failed'); if (!loading.isConnected) document.body.append(loading);
  loading.querySelector('.ways-out')?.remove(); put(loading.querySelector('p'), words()); for (const id of EDGES) $(id).inert = true;
  loading.append(el('div', { className: 'ways-out' }, again && el('button', { type: 'button', onclick: () => location.reload() }, say('Reload the page')), el('a', { href: './' }, say('Diorama home page'))));
}
/** The graphics chip took back everything that was drawn, and now lends itself again. Starting over is quick, and the address knows the rest.
 *  If that happens within a minute of the last time, it is left to the reader. */
function revive() {
  if (performance.getEntriesByType('navigation')[0]?.type === 'reload' && performance.now() < 60_000) fail(STOPPED); else location.reload();
}
const STOPPED = () => say('The map stopped working. Reload the page to bring it back.');

start().catch((e) => {
  console.error(e); if (e.message === 'no WebGL') fail(() => say('You can’t see the 3D map in this browser. Try the latest version of Chrome, Edge, Firefox or Safari.'), false);
  else fail(() => say('The map didn’t load. Reload the page. If that doesn’t help, check your internet connection.'));
});
