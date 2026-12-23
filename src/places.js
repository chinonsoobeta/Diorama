// What the map shows besides vehicles: stations, stops and the streets buses take.
// Also which of it to show, where to look to see it, and everything search looks through.
import { ROAD } from './network.js';
import { APART, groupKey, routeBadge, routeName, stationName, stationsOf } from './cities.js';
import { placeIn, placeName } from './link.js';
import { gather, index } from './search.js';
import { clamp, small } from './ui.js';
import { lang, say } from './words.js';
import { MODES, among, city, map, layer, net, padding, state, timeFor, toLngLat, toLocal, changed, underWay } from './world.js';

const features = (list) => ({ type: 'FeatureCollection', features: list });
const point = (x, y, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: toLngLat(x, y) } });
const pattern = (trip) => net.profPat[net.tProf[trip]];
const stopsOn = (p) => net.patStop.subarray(net.patOff[p], net.patOff[p + 1]);

let stations, busStops, drawn, listed = null, entries = null; // stations by key; bus stops are the stops that belong to none; drawn: the paths of routes, by shape

/** Works out which stops are stations, and what they are called in the current language. */
export function findPlaces() {
  const rail = new Map(), seen = new Set(); drawn = new Map();
  for (let i = 0; i < net.tStart.length; i++) {
    const p = pattern(i), { kind, mode } = net.routes[net.tRoute[i]];
    if (seen.has(p)) continue; seen.add(p);
    if (APART.has(kind)) drawn.set(net.patShape[p], kind);
    if (!ROAD.has(kind) && kind !== 'streetcar') for (const s of stopsOn(p)) { if (!rail.has(s)) rail.set(s, new Set()); rail.get(s).add(mode.key); }
  }
  stations = stationsOf(net, city, rail); busStops = [...net.stops.keys()].filter((i) => !rail.has(i)); entries = null;
}
/** When the page is put away (main.js). */
export function forgetPlaces() { stations = busStops = drawn = listed = entries = null; }

export function drawPlaces() {
  map.getSource('stations').setData(features([...stations].map(([key, s]) => point(s.x, s.y, { key, name: s.name, modes: [...s.modes].join(' ') }))));
  if (map.getSource('stops').filled) return; // only the names of stations depend on the language
  map.getSource('stops').filled = true;
  map.getSource('stops').setData(features(busStops.map((i) => point(net.stops[i][1], net.stops[i][2], { i }))));
  map.getSource('routes').setData(features([...drawn].map(([shape, kind]) => {
    const line = []; for (let i = net.shapeOff[shape]; i < net.shapeOff[shape + 1]; i++) line.push(toLngLat(net.shapes[i * 4], net.shapes[i * 4 + 1]));
    return { type: 'Feature', properties: { shape, kind, road: ROAD.has(kind) }, geometry: { type: 'LineString', coordinates: line } };
  })));
}

// --- places to open -----------------------------------------------------------------
/** What a click on a station or stop is about. Its name is looked up each time, as it may depend on the language. */
export const stationAt = (key) => { const s = stations.get(key); return { get name() { return stationName(net, city, s.stops[0]); }, stops: new Set(s.stops), at: [s.x, s.y], station: true }; };
export const stopsAt = (list, at) => ({ get name() { return city.stop(net.stops[list[0]]); }, stops: new Set(list), at });
export const stopAt = (i) => stopsAt([i], [net.stops[i][1], net.stops[i][2]]);

/** The station, stop or street corner an address speaks of: whichever is closest to where that was. */
export function placeFrom({ station, stop, corner }) {
  const said = placeIn({ toLocal }, station ?? stop ?? corner); if (!said) return null;
  const closest = (list, reach) => { let best, far = reach; for (const p of list) { const d = Math.hypot(p.x - said.at[0], p.y - said.at[1]); if (d < far) { far = d; best = p; } } return best; };
  if (station) { const s = closest([...stations].map(([key, { x, y }]) => ({ key, x, y })), 300); return s ? stationAt(s.key) : null; }
  if (corner) { const c = closest(searchable().flatMap(({ item }) => (item.kind === 'stops' ? [item] : [])), 150); return c ? stopsAt(c.stops, [c.x, c.y]) : null; }
  const all = net.stops.map(([, x, y, , code], i) => ({ i, x, y, code: String(code ?? '') })), s = (said.code && closest(all.filter((p) => p.code === said.code), 2000)) || closest(all, 60);
  return s ? stopAt(s.i) : null;
}

/** Where to point the camera to see a place, a vehicle or all of a line. Null for several routes together, which are all over the region. */
export function viewOf({ at, trip, route }) {
  const room = padding();
  if (at) return { center: toLngLat(...at), zoom: clamp(map.getZoom(), 16, 17.5), pitch: Math.min(60, map.getPitch()), elevation: 0, padding: room };
  if (trip !== undefined) { const [x, y] = net.pointAt(net.shapeOf(trip), net.progress(trip, timeFor(trip)).dist, []); return { center: toLngLat(x, y), zoom: Math.max(15.5, map.getZoom()), pitch: Math.min(60, map.getPitch()), elevation: 0, padding: room }; }
  if (several(route)) return null;
  const spots = spotsOf(route); return spots.length ? framed(spots, 40, 15.5) : null;
}
/** The closest view that has all of these spots in it, in local metres, whichever way the map is turned. */
function framed(spots, pitch, maxZoom) {
  const room = padding(), margin = small.matches ? 20 : 56, bearing = map.getBearing(), { clientWidth, clientHeight } = map.getContainer(), RAD = Math.PI / 180, cos = Math.cos(bearing * RAD), sin = Math.sin(bearing * RAD);
  const w = Math.max(40, (clientWidth - room.left - room.right) / 2 - margin), h = Math.max(40, (clientHeight - room.top - room.bottom) / 2 - margin); // half of the free room, in pixels
  const turned = spots.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]), [u, v] = [0, 1].map((k) => { let low = Infinity, high = -Infinity; for (const p of turned) { low = Math.min(low, p[k]); high = Math.max(high, p[k]); } return (low + high) / 2; });
  const flat = Math.cos(pitch * RAD), near = Math.sin(pitch * RAD) / (1.5 * clientHeight), world = 360 * (toLocal(1, 0)[0] - toLocal(0, 0)[0]) / 512; // tilting squeezes the map, and makes what is near larger; MapLibre looks on from 1.5 times the window's height
  let scale = 2 ** maxZoom / world; // pixels to a metre
  for (const p of turned) { const across = Math.abs(p[0] - u), up = p[1] - v; scale = Math.min(scale, ...[across / w - near * up, up * (flat / h - near), -up * (flat / h + near)].filter((x) => x > 0).map((x) => 1 / x)); }
  return { center: toLngLat(u * cos + v * sin, v * cos - u * sin), zoom: Math.log2(scale * world), pitch, bearing, elevation: 0, padding: room };
}

/** Ring the place that is open, or the one that the vehicles shown are on their way to. The stops at a corner get a ring each, a station or bus loop only one. */
export function mark() {
  const place = state.picked?.stops ? state.picked : state.only?.place;
  const spots = !place ? [] : place.stops.size > 8 || place.station ? [place.at] : [...place.stops].map((i) => [net.stops[i][1], net.stops[i][2]]);
  map.getSource('picked').setData(features(spots.map(([x, y]) => point(x, y))));
}

// --- showing some lines by themselves -------------------------------------------
/** Choices for `showOnly`: one line, a group of lines, a single route, or the vehicles that still have to call at a place. */
export const oneLine = (m, name = m.name) => ({ key: m.key, name, color: m.color, modes: new Set([m.key]) });
export const oneGroup = ([name, keys]) => (keys.length > 1 ? { key: groupKey(name), name, modes: new Set(keys) } : oneLine(MODES.find((m) => m.key === keys[0]), name));
const wayTo = (place) => `to/${Object.entries(placeName({ net, toLngLat }, place))[0].join('/')}`;
let bound = null;
export function heading(place) {
  if (bound?.place === place && bound.day === net.day) return bound;
  const calls = new Map(), routes = new Set(), { stops } = place; // calls: where in a pattern of stops the last call at this place is
  for (const i of net.trips) { const p = pattern(i); if (!calls.has(p)) calls.set(p, stopsOn(p).findLastIndex((s) => stops.has(s))); if (calls.get(p) >= 0) routes.add(net.tRoute[i]); }
  for (const [p, last] of calls) if (last < 0) calls.delete(p);
  return bound = { key: wayTo(place), get name() { return say('Approaching vehicles'); }, place, day: net.day, calls, routes, modes: new Set([...routes].map((r) => net.routes[r].mode.key)) };
}
/** Is this what is shown, or about somewhere else? */
export const headingTo = (place) => state.only?.key === wayTo(place);
/** The view that takes in a place and the vehicles that reach it first. */
export function viewAround(only) {
  const wait = (trip) => { const prof = net.tProf[trip]; return net.tStart[trip] + net.profTime[net.profOff[prof] + only.calls.get(net.profPat[prof])] - timeFor(trip); };
  const first = underWay().filter((trip) => among(only, trip)).map((trip) => ({ trip, wait: wait(trip) })).filter((v) => v.wait > 0).sort((a, b) => a.wait - b.wait).slice(0, 6);
  return framed([only.place.at, ...first.map(({ trip }) => net.pointAt(net.shapeOf(trip), net.progress(trip, timeFor(trip)).dist, []))], Math.min(50, map.getPitch()), 16.5);
}

/** The choice with this key, or null. */
export const linesFor = (key) => (key?.startsWith('to/') ? headingFrom(key) : null) ?? [...city.groups.map(oneGroup), ...MODES.map((m) => oneLine(m)), ...(key?.includes('/') ? allRoutes().map((r) => r.only) : [])].find((only) => only.key === key) ?? null;
const headingFrom = (key) => { const [, kind, ...where] = key.split('/'), place = placeFrom({ [kind]: where.join('/') }); return place && heading(place); };
/** Does a choice take in several routes, each with a number of its own? */
export const several = (only) => !only.routes && (only.modes.size > 1 || APART.has([...only.modes][0]));

export function patternsOf(routes) {
  const today = net.trips.filter((i) => routes.has(net.tRoute[i])), all = today.length ? today : net.tRoute.reduce((a, r, i) => { if (routes.has(r)) a.push(i); return a; }, []);
  return new Set(Array.from(all, pattern));
}

/** Show some lines by themselves, or everything when `only` is null. */
export function showOnly(only) {
  state.only = only;
  const show = (id, yes) => map.setLayoutProperty(id, 'visibility', yes ? 'visible' : 'none'), listed = (list) => ['literal', [...list]];
  const modes = only && [...only.modes], street = !only || modes.some((m) => ROAD.has(m) || m === 'streetcar');
  const paths = only?.routes ? [...(only.calls?.keys() ?? patternsOf(only.routes))] : [], calls = only?.routes && new Set(paths.flatMap((p) => [...stopsOn(p)]));
  show('bus-routes', street && !calls); show('bus-stops', street);
  map.setFilter('bus-routes', ['all', ['get', 'road'], only ? ['in', ['get', 'kind'], listed(modes)] : true]);
  map.setFilter('only-route', ['in', ['get', 'shape'], listed(paths.map((p) => net.patShape[p]))]);
  map.setFilter('bus-stops', calls && ['in', ['get', 'i'], listed(calls)]);
  const near = calls ? [...stations].filter(([, s]) => s.stops.some((i) => calls.has(i))) : only && !street ? [...stations].filter(([, s]) => modes.some((m) => s.modes.has(m))) : null;
  for (const id of ['station-dot', 'station-name']) map.setFilter(id, near && ['in', ['get', 'key'], listed(near.map(([key]) => key))]);
  layer.only(only && (calls ? new Set(modes.filter((m) => !APART.has(m))) : only.modes)); // a route that shares its tracks is drawn over them
  mark(); map.triggerRepaint(); changed();
}

/** Every stop of a choice of lines, in local metres. */
function spotsOf(only) {
  const routes = only.routes ?? new Set(net.routes.flatMap((r, i) => (only.modes.has(r.mode.key) ? [i] : [])));
  return [...new Set([...patternsOf(routes)].flatMap((p) => [...stopsOn(p)]))].map((s) => net.stops[s].slice(1, 3));
}

// --- search ----------------------------------------------------------------------
const MIXED = city.modes.some((m) => ROAD.has(m.key) && m.key !== 'bus' && m.key !== 'rapid'); // several bus agencies, so say which

function routeItems() {
  const found = new Map(), busy = new Uint32Array(net.routes.length); for (const i of net.trips) busy[net.tRoute[i]]++;
  net.routes.forEach((r, i) => { if (!found.has(r.key)) found.set(r.key, { key: r.key, r, apart: APART.has(r.kind), badge: routeBadge(city, r), ids: [] }); found.get(r.key).ids.push(i); });
  return [...found.values()].map(({ key, r, apart, badge, ids }) => {
    const group = city.groups.find((g) => g[1].includes(r.mode.key))[0], words = [r.mode.name, r.mode.short ?? '', group].flatMap((w) => [w, say(w)]).join(' ');
    if (!apart) return { kind: 'routes', name: say(r.mode.name), number: [...new Set(ids.map((i) => net.routes[i].short))].join(' '), also: words, color: r.mode.color, busy: ids.reduce((n, i) => n + busy[i], 0), rail: !ROAD.has(r.kind), only: oneLine(r.mode) }; // Calgary's Red Line is also 201
    ids.sort((a, b) => busy[b] - busy[a]); // a new version of a route may be in the timetable already
    const name = () => [...new Set(ids.filter((i) => r.kind === 'laval' || i === ids[0]).map((i) => routeName(city, net.routes[i])))].filter(Boolean).join(' / ') || say(r.mode.name);
    return { kind: 'routes', name: name(), number: badge, badge, color: r.mode.color, busy: ids.reduce((n, i) => n + busy[i], 0), also: words, agency: MIXED && ROAD.has(r.kind) ? r.mode.short : r.kind === 'streetcar' ? r.mode.name : '', rail: !ROAD.has(r.kind), only: { key, get name() { return name(); }, badge, color: r.mode.color, modes: new Set([r.mode.key]), routes: new Set(ids) } };
  });
}

/** Every line and route, for the language and day in view. */
function allRoutes() { if (listed?.lang !== lang || listed.day !== net.day) { listed = routeItems(); listed.lang = lang; listed.day = net.day; } return listed; }
/** Those that a choice of lines takes in, except for the ones that do not run that day. */
export const routesIn = (only) => allRoutes().filter((r) => r.busy && only.modes.has([...r.only.modes][0]));

/** Everything that can be searched for, prepared the first time it is needed. */
export function searchable() {
  if (entries?.lang === lang && entries.day === net.day) return entries;
  const known = (k) => [city.modes.find((m) => m.key === k).name, city.groups.find((g) => g[1].includes(k))[0]].flatMap((w) => [w, say(w)]); // 'métro Berri' and 'Waterfront station' are ways to ask
  const code = (i) => String(net.stops[i][4] ?? ''), through = new Map(), calls = new Map(), busy = new Uint32Array(net.stops.length); // the routes at each stop, and how many vehicles call there
  for (const i of net.trips) { const p = pattern(i); if (!through.has(p)) through.set(p, []); through.get(p).push(net.tRoute[i]); }
  for (const [p, trips] of through) { const routes = new Set(trips); for (const s of stopsOn(p)) { busy[s] += trips.length; if (!calls.has(s)) calls.set(s, new Set()); for (const r of routes) calls.get(s).add(r); } }
  const places = [...stations].map(([key, s]) => ({ kind: 'stations', key, name: s.name, x: s.x, y: s.y, stops: s.stops, codes: s.stops.map(code), also: ['station gare', ...[...s.modes].flatMap(known)].join(' ') }));
  const stops = gather(busStops.map((i) => ({ i, name: city.stop(net.stops[i]), x: net.stops[i][1], y: net.stops[i][2], code: code(i), busy: busy[i] }))).map((p) => ({ kind: 'stops', ...p }));
  entries = Object.assign(index([...allRoutes(), ...places, ...stops]), { lang, day: net.day, calls }); return entries;
}

/** The lines that call at a place that day, as badges: [{ key, mode, text, color }]. */
export function linesAt(stops) {
  const calls = searchable().calls, found = new Map();
  for (const s of stops) for (const i of calls.get(s) ?? []) { const r = net.routes[i]; found.set(r.key, { key: r.key, mode: r.mode.key, text: routeBadge(city, r), color: r.mode.color, road: ROAD.has(r.kind) }); }
  return [...found.values()].sort((a, b) => a.road - b.road || a.text.localeCompare(b.text, 'en', { numeric: true }));
}
