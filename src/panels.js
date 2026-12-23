// The one panel: on the left of a wide window, a sheet from the bottom of a phone, where a card can fold down to a single row.
// It shows a menu (city, lines, search, sources, weather) or a card about the picked vehicle, stop or route. The list of weather opens beside its own button instead.
import { play } from './cinema.js';
import { CITIES, WEST_TO_EAST, aside, routeBadge } from './cities.js';
import { credits, forAll, mapCredit, weatherCredit } from './credits.js';
import { fileOf } from './files.js';
import { AHEAD, DAY_START, LATE } from './network.js';
import { finder } from './finder.js';
import { join, moment, serves } from './link.js';
import { span, tell } from './notice.js';
import { heading, headingTo, linesAt, linesFor, mark, oneGroup, oneLine, routesIn, several, showOnly, viewAround, viewOf } from './places.js';
import { riding, setFollow, wander } from './ride.js';
import { chance } from './rides.js';
import { ask, reported as reportedWeather, setWeather } from './sky.js';
import { serviceTime, timeIn } from './time.js';
import { $, el, icon, put, set, small } from './ui.js';
import { clock, date, lang, number, say } from './words.js';
import { MODES, act, among, changed, city, cityKey, layer, map, modeOf, net, padding, shown, state, timeFor, toLocal, underWay } from './world.js';

export const badge = (text, color) => el('span', { className: 'badge', style: { '--tint': color } }, text);
export const routeOf = (trip) => net.routes[net.tRoute[trip]];
export const badgeOf = (r) => badge(routeBadge(city, r), r.mode.color);
export const headOf = (trip) => city.head(net.heads[net.tHead[trip]], routeOf(trip));
export const stopName = (i) => city.stop(net.stops[i]);
/** What stands for some lines: the number of a route, or the colour of each line. */
const signOf = (only) => (only.badge ? badge(only.badge, only.color) : only.modes.size > 1 ? el('span', { className: 'stripes' }, ...MODES.filter((m) => only.modes.has(m.key)).slice(0, 5).map((m) => el('i', { style: { background: m.color } }))) : el('i', { className: 'stripe', style: { '--tint': only.color } }));
/** Seconds a vehicle runs behind its timetable, by the latest live report. */
export const lateness = (trip) => (state.synced ? state.target.get(trip) ?? 0 : 0);
export const reported = (trip) => state.synced && state.target.has(trip);
export const underway = (trip) => { const t = timeFor(trip); return t >= net.tStart[trip] && t < net.tripEnd(trip); };

/** What a card is about: a mark, if it has one, and a name. */
const titleOf = ({ trip, route, name }) => (trip !== undefined ? [badgeOf(routeOf(trip)), headOf(trip)] : route ? [signOf(route), say(route.name)] : [null, name]);
/** The same in words. */
export const nameOf = ({ trip, route, name }) => (trip !== undefined ? `${routeBadge(city, routeOf(trip))} ${headOf(trip)}` : route ? [route.badge, say(route.name)].filter(Boolean).join(' ') : name);

// --- opening and closing ---------------------------------------------------------
// Every card opened is a step in the browser's history (address.js), so going back is the same as the browser's own Back button.
/** Show a card about a vehicle { trip }, a place { name, stops, at }, a route { route }, or nothing. One opened `within` another can go back to it.
 *  A vehicle under way is followed, from `view`, and `still` is as in `setFollow`. */
export function pick(what, { within = false, view = 'above', still } = {}) {
  setFollow(false); state.depth = within && state.picked ? state.depth + 1 : 0; choose(what);
  if (what?.trip !== undefined && underway(what.trip)) setFollow(view, { still });
}
/** Show a card about a place or line, and take the map there. */
export function visit(what, how) { pick(what, how); const view = viewOf(what); if (view) map.flyTo({ ...view, maxDuration: 3500 }); }
/** The next chance to take a ride: see rides.js. */
export const nextRide = (ride, day = net.day, t = state.t) => chance({ net, toLocal }, ride, day, t, day === net.day ? timeFor : undefined);
/** What to say when the clock has gone to the next ride, on `day` or another. */
export const moved = (next, day) => {
  const at = moment(next.day, next.t), words = { date: date(at.day, 'plain'), time: clock(next.t) };
  return say(next.ended ? 'The timetable for this ride ends on {date}, so I’ve moved the clock back.' : next.day === day ? 'The next ride is at {time}, so I’ve moved the clock ahead.' : 'The next ride is on {date} at {time}, so I’ve moved the clock ahead.', words);
};
/** Gets on one of the rides to try: at once if a vehicle is there, otherwise at the time of the next one. */
export function board(ride, still) {
  const { day } = net, next = nextRide(ride); if (!next) return;
  if (next.t !== null) { if (next.day !== day) act.setDay(next.day); act.jump(next.t); tell(() => moved(next, day)); } else if (!still) tell(null);
  if (!state.synced) state.playing = true;
  pick({ trip: next.trip }, { view: 'street', still });
}
/** What an address asks for: some lines by themselves, and a card that has `depth` others to go back to. */
export function reopen(only, what, depth = 0) {
  setFollow(false, { land: false }); if (only?.key !== state.only?.key) showOnly(only);
  state.depth = depth; choose(what?.route ? { route: state.only } : what);
}
export let opener = null; // the button of the menu that the card in view was chosen from, by its name
function choose(what) {
  if (what && (state.menu || !state.depth)) opener = state.menu;
  Object.assign(state, { picked: what, menu: null, strayed: false }); layer.selected = what?.trip ?? -1; unfolded = folded = false; if (what) suit(what);
  map.setFilter('picked-route', ['==', ['get', 'shape'], what?.trip !== undefined ? net.shapeOf(what.trip) : -1]);
  mark(); changed(); map.triggerRepaint();
}
/** The map always shows what the card is about, however that was opened. Lines shown by themselves stay so with a vehicle or a place of theirs, and make way for anything else. */
function suit(what) {
  const { only } = state;
  if (what.route ? what.route === only : !only || (what.trip !== undefined ? shown(what.trip) : only.place ? headingTo(what) : serves(net, only, what.stops))) return;
  showOnly(what.route ?? null);
  if (what.stops && !only.place) tell(() => (state.picked === what && !state.only ? say('The departures here don’t include “{name}”, so I’m showing all lines again.', { name: nameOf({ route: only }) }) : '')); // nobody asked for that
}
/** Every line again. A card about some of them closes, any other stays. */
export function showAll() { showOnly(null); state.menu = null; if (state.picked?.route) pick(null); else changed(); }
export function toggle(menu) {
  state.menu = state.menu === menu ? null : menu; changed();
  if (state.menu && state.menu !== 'lines' && state.menu !== 'search') ($('panel').querySelector('[aria-pressed=true], [aria-current=true]') ?? $('panel')).focus(); // from these buttons the Tab key would lead elsewhere first
}
/** Close what is open: first a menu, then a card. Returns whether there was anything. */
export function close() {
  if (state.menu) { const opener = $(state.menu); state.menu = null; changed(); opener?.focus({ preventScroll: true }); return true; }
  if (!state.picked) return false;
  pick(null); return true;
}

// --- drawing ---------------------------------------------------------------------
const MENUS = { city: cityMenu, lines: linesMenu, search: finder, sources: sourcesMenu, weather: weatherMenu };
const cardOf = (p) => (!p ? null : p.trip !== undefined ? vehicleCard : !p.route ? stopCard : several(p.route) ? groupCard : routeCard);
let subject = null, version = '', unfolded = false, folded = false; // unfolded: a long list is shown to its end. folded: on a phone, only the top row of the card is.

/** Every maker returns { key, build, update }: the panel is only rebuilt when `key` changes. */
export function renderPanel() {
  const box = $('panel'), make = MENUS[state.menu] ?? (riding() ? null : cardOf(state.picked)), about = state.menu ?? state.picked;
  if (box.hidden !== !make) { box.hidden = !make; document.body.classList.toggle('open', !!make); }
  renderGrip(!!make && !state.menu && small.matches);
  const fill = (nodes) => { for (const node of [...box.children]) if (node.id !== 'grip') node.remove(); box.append(...nodes); };
  if (!make) { subject = null; version = ''; fill([]); return; }
  const { key, build, update, name = state.menu ? 'menu' : 'card' } = make(), next = `${lang}/${small.matches}/${key}`, same = subject === about;
  if (!same || next !== version) {
    const top = same ? box.scrollTop : 0, inside = box.contains(document.activeElement) && !$('grip').contains(document.activeElement), held = inside && document.activeElement.dataset.k;
    box.className = name; fill(build().filter(Boolean)); box.scrollTop = top; subject = about; version = next;
    if (inside) (box.querySelector(`[data-k="${CSS.escape(held || 'none')}"]`) ?? box).focus({ preventScroll: true });
    if (!same) box.querySelector('input')?.select();
  }
  update?.();
}
/** On a phone a card covers the time bar, so its top row has the clock and the play button. */
function renderGrip(on) {
  $('grip').hidden = !on; document.body.classList.toggle('folded', on && folded); if (!on) return;
  put($('grip-time'), clock(state.t)); const name = $('grip-name'), text = folded ? `${lang}/${nameOf(state.picked)}` : '';
  if (name.dataset.of !== text) { name.dataset.of = text; name.replaceChildren(...(folded ? titleOf(state.picked).filter(Boolean).map((x) => (x.nodeType ? x : el('span', {}, x))) : [])); }
  const words = say(folded ? 'Show details' : 'Hide details'); for (const a of ['aria-label', 'title']) set($('fold'), a, words); set($('fold'), 'aria-expanded', !folded);
}
function fold(to) { folded = to; $('panel').scrollTop = 0; changed(); }
/** The buttons on that row, and swiping it down or up. */
export function addGrip() {
  let from = null; const grip = $('grip'); $('fold').onclick = () => fold(!folded); $('grip-close').onclick = close; $('grip-name').onclick = () => fold(false);
  grip.onpointerdown = (e) => { from = e.pointerType === 'touch' ? e.clientY : null; };
  grip.onpointerup = (e) => { if (from !== null && Math.abs(e.clientY - from) > 24) fold(e.clientY > from); from = null; };
}
const keyed = (k, node) => { node.dataset.k = k; return node; };
const closeButton = () => keyed('close', el('button', { type: 'button', className: 'close', ariaLabel: say('Close'), title: say('Close'), onclick: close }, icon('close')));
/** The name of a menu, which on a wide window its own button already shows. */
const sheetTitle = (text) => small.matches && el('div', { className: 'title' }, el('h2', {}, text), closeButton());
const cardHead = (mark, name, ...under) => el('div', { className: 'head' }, el('div', {},
  !state.menu && state.depth > 0 && keyed('back', el('button', { type: 'button', className: 'close back', ariaLabel: say('Back'), title: say('Back'), onclick: () => history.back() }, icon('back'))),
  el('div', { className: 'named' }, mark, el('h2', {}, name)), (state.menu || !small.matches) && closeButton()), ...under);

// --- menus ------------------------------------------------------------------------
let elsewhere = null; // vehicles moving in the other cities, every quarter of an hour
const total = () => Object.values(state.counts).reduce((a, b) => a + b, 0);
const countOf = (only) => (only.routes ? underWay().filter((trip) => among(only, trip)).length : [...only.modes].reduce((n, key) => n + (state.counts[key] ?? 0), 0));
function movingIn(key) {
  if (key === cityKey) return total();
  const c = elsewhere?.[key], now = timeIn(CITIES[key].zone), day = c?.kinds[c.days[now.date]]; if (!day) return null;
  const at = (now.t - DAY_START) / 900, i = Math.floor(at); return Math.round(day[i] + ((day[i + 1] ?? day[i]) - day[i]) * (at - i));
}

function cityMenu() {
  return {
    key: 'city', name: 'city',
    build() {
      if (!elsewhere) { elsewhere = {}; fetch(fileOf('moving.json')).then((r) => r.json()).then((f) => { elsewhere = f; changed(); }, () => {}); }
      const stops = WEST_TO_EAST.map((k) => keyed(k, el('button', { type: 'button', className: 'stop', attrs: k === cityKey ? { 'aria-current': 'true' } : {}, onclick: () => (k === cityKey ? close() : location.assign(`map.html?${join({ city: k, weather: state.weather !== 'clear' && state.weather })}`)) },
        el('i', { className: 'dot' }), el('span', {}, say(CITIES[k].name)), el('small'))));
      const go = (view) => { state.menu = null; wander(); changed(); map.flyTo({ ...view, elevation: 0, padding: padding(), duration: 2200 }); };
      const areas = city.regions.flatMap((g) => Object.entries(g)).map(([name, view]) => el('button', { type: 'button', className: 'chip', onclick: () => go(view) }, say(name)));
      const cinema = keyed('cinema', el('button', { type: 'button', className: 'line', onclick: () => play() }, icon('cinema'), el('span', {}, say('Cinematic mode'), el('small', {}, say('Plays these rides one after another, with nothing else on screen')))));
      const rides = city.rides.map((ride) => keyed(`ride/${ride.key}`, el('button', { type: 'button', className: 'line', onclick: () => board(ride) }, markOf(ride), el('span', {}, say(ride.name), el('small')))));
      return [sheetTitle(say('Choose a city')), el('div', { className: 'stops', role: 'group', ariaLabel: say('Choose a city') }, ...stops), el('div', { className: 'rides' }, el('p', {}, say('Rides to try')), cinema, ...rides),
        el('div', { className: 'areas' }, el('p', {}, say('Choose an area')), el('div', { className: 'chips' }, ...areas))];
    },
    update() {
      for (const node of document.querySelectorAll('#panel .stop')) { const n = movingIn(node.dataset.k); put(node.lastChild, n === null ? '' : say('{n} moving', { n: number(n) })); }
      const minute = `${net.day}/${Math.floor(state.t / 60)}/${lang}`;
      for (const ride of city.rides) { const node = document.querySelector(`[data-k="ride/${ride.key}"] small`); if (node.dataset.at !== minute) { node.dataset.at = minute; put(node, waitFor(ride)); } }
    },
  };
}
/** The number of a ride's line, or the colour of several. */
function markOf({ lines }) {
  const routes = net.routes.filter((r) => lines.includes(r.key));
  return new Set(routes.map((r) => r.key)).size === 1 ? badgeOf(routes[0]) : el('i', { className: 'stripe', style: { '--tint': routes[0].mode.color } });
}
/** When one can take a ride, if not now. */
function waitFor(ride) {
  const next = nextRide(ride); if (!next || next.t === null) return '';
  const { day } = moment(next.day, next.t), words = { date: date(day, 'plain'), time: clock(next.t) };
  return say(next.ended ? 'No timetable after {date}' : next.day === net.day || day === moment(net.day, state.t).day ? 'Next ride at {time}' : 'Next ride on {date} at {time}', words);
}

function linesMenu() {
  const note = () => {
    if (!city.live || $('now').hidden) return say('All positions here are estimates from the timetable.');
    if (!state.synced) return say('You’re seeing timetable estimates. Live reports are only used when “Now” is on.');
    if (state.live !== 'off' && !state.corrected) return say('Live reports aren’t available right now. You’re seeing timetable estimates.');
    return `${say(city.note)}${state.corrected ? ` ${say(state.corrected === 1 ? 'Right now, there’s a report for one vehicle.' : 'Right now, there are reports for {n} vehicles.', { n: number(state.corrected) })}` : ''}`;
  };
  // Choosing a line opens the same card as finding it does.
  const { only } = state, groups = city.groups.map(oneGroup), rows = [null, ...(only?.routes ? [only] : []), ...groups], current = (key) => ((only?.key ?? 'all') === key ? { 'aria-current': 'true' } : {});
  const row = (lines) => keyed(lines?.key ?? 'all', el('button', { type: 'button', className: 'row', attrs: current(lines?.key ?? 'all'), onclick: () => (lines ? visit(lines.place ?? { route: lines }) : showAll()) }, lines?.badge && signOf(lines), el('span', {}, say(lines?.name ?? 'All lines')), el('small', {})));
  const chip = (m) => {
    const short = say(m.short ?? m.name), full = say(m.name), digit = /^\d$/.test(short), b = keyed(m.key, el('button', { type: 'button', className: digit ? 'chip number' : 'chip', attrs: current(m.key), style: { '--tint': m.color }, onclick: () => visit({ route: oneLine(m) }) }, !digit && el('i'), short));
    if (short !== full) b.ariaLabel = full;
    b.onpointerenter = () => { b.title = say('{name}: {n} moving', { name: full, n: number(state.counts[m.key] ?? 0) }); };
    return b;
  };
  return {
    key: `lines/${only?.key ?? ''}`, name: 'lines',
    build: () => [sheetTitle(say('Lines')), row(null), only?.routes && row(only),
      ...groups.map((g) => el('div', { className: 'group' }, row(g), g.modes.size > 1 && el('div', { className: 'chips' }, ...MODES.filter((m) => g.modes.has(m.key)).map(chip)))),
      el('p', { className: 'note' })],
    update() {
      document.querySelectorAll('#panel .row small').forEach((node, i) => put(node, i ? number(countOf(rows[i])) : say('{n} moving', { n: number(total()) })));
      put(document.querySelector('#panel .note'), note());
    },
  };
}

function sourcesMenu() {
  return {
    key: 'sources',
    build: () => [cardHead(null, say('Where the data comes from')), el('div', { className: 'prose' }, el('p', {}, span()), ...credits(city), ...forAll(), weatherCredit(),
      mapCredit(), el('p', {}, say('I built Diorama as a personal project. It isn’t affiliated with or endorsed by any transit agency.')))],
  };
}

// --- cards ------------------------------------------------------------------------
export const SKIES = [['clear', 'Clear'], ['rain', 'Rain'], ['snow', 'Snow'], ['current', 'Current weather']];
/** What the station reported, in its own words, and how old that is. The depth of the snow comes from another station. */
export function reportLines({ words, degrees, station, at }, depth) {
  const own = (names = {}) => (names[lang] ?? names.en ?? '').replaceAll('\'', '’'), text = own(words), sky = text[0] + text.slice(1).toLowerCase(), cm = Math.round(depth); // 'Mostly Cloudy' in a list like the others
  return [degrees === null ? sky : say('{sky}, {n}°C', { sky, n: number(Math.round(degrees) || 0).replace('-', '−') }), `${own(station)}, ${clock(serviceTime(at).t)}`, cm && say('Snow on the ground in the area: {n} cm', { n: cm }), say('Source: Environment and Climate Change Canada and NAV CANADA')];
}
function weatherMenu() {
  return {
    key: 'weather', name: 'weather',
    build() {
      ask(); const rows = SKIES.map(([key, name]) => keyed(key, el('button', { type: 'button', className: 'row', onclick: () => setWeather(key) }, el('span', {}, say(name)))));
      rows.at(-1).setAttribute('aria-describedby', 'report');
      return [sheetTitle(say('Weather')), el('div', { className: 'looks', role: 'group', ariaLabel: say('Weather') }, ...rows, el('p', { id: 'report', role: 'status' }, el('span'), el('span'), el('span'), el('span'))),
        el('p', { className: 'note' }, say('This only changes how the map looks. Vehicles still follow the timetable and live reports.'))];
    },
    update() {
      const { report, depth, why } = reportedWeather(), now = state.weather === 'current', lines = report ? reportLines(report, depth) : now ? [why] : [];
      for (const row of document.querySelectorAll('#panel .row')) set(row, 'aria-pressed', row.dataset.k === state.weather); // not 'aria-current': 'Snow, current' sounds like the weather outside
      [...$('report').children].forEach((node, i) => put(node, lines[i] || '')); $('report').hidden = !lines.length;
    },
  };
}

export const VIEWS = [['above', 'From above'], ['street', 'Street level'], ['driver', 'Driver’s view']];
export const viewButtons = () => el('div', { className: 'views', role: 'group', ariaLabel: say('Choose a view') }, ...VIEWS.map(([how, name]) => keyed(how, el('button', { type: 'button', className: 'stop', ariaPressed: String(state.follow === how), onclick: () => setFollow(how) }, el('i', { className: 'dot' }), say(name)))));

/** Where a trip is: its stops with the times now expected, the one it comes to next, and whether it has begun or ended. */
export function progress(trip) {
  const t = timeFor(trip), late = lateness(trip), stops = net.stopsOf(trip).map((s) => ({ stop: s.stop, time: s.time + late, due: s.time }));
  return { t, stops, next: net.progress(trip, t).next, begun: t >= stops[0].due, done: t >= net.tripEnd(trip) };
}

function vehicleCard() {
  const { trip } = state.picked, route = routeOf(trip), p = progress(trip), late = Math.round(lateness(trip) / 60), live = reported(trip) && p.begun && !p.done;
  const status = p.done ? say('This trip has finished') : !p.begun ? say('Leaves at {time}', { time: clock(p.stops[0].time) }) : !live ? say('Position based on the timetable')
    : late > 0 ? say('{n} min late (live report)', { n: number(late) }) : late < 0 ? say('{n} min early (live report)', { n: number(-late) }) : say('On time (live report)');
  const from = p.done ? p.stops.length - 1 : Math.max(0, p.next - 1), few = small.matches ? 3 : 5, all = unfolded || p.stops.length - from <= few + 1, // never fold away a single stop
     list = p.stops.slice(from, all ? undefined : from + few), more = p.stops.length - from - list.length;
  const stop = (s, i) => el('li', { className: p.begun && i === 0 ? 'past' : i === (p.begun ? 1 : 0) ? 'next' : '' }, el('i'), el('span', {}, stopName(s.stop)), el('time', {}, clock(s.time)));
  return {
    key: `${p.next}/${p.begun}/${status}/${state.follow}/${state.strayed}/${all}/${state.depth}/${list.map((s) => Math.floor(s.time / 60))}`,
    build: () => [cardHead(...titleOf(state.picked), el('p', { className: live ? 'live' : '' }, status)),
      p.begun && !p.done && el('div', { className: 'ways' }, viewButtons(), state.strayed && keyed('return', el('button', { type: 'button', className: 'wide', onclick: () => setFollow(state.resume) }, say('Back to vehicle')))),
      !p.done && el('ol', { className: 'calls', style: { '--tint': route.mode.color } }, ...list.map(stop),
        (more > 0 || unfolded) && el('li', { className: 'more' }, keyed('more', el('button', { type: 'button', ariaExpanded: String(unfolded), onclick: () => { unfolded = !unfolded; changed(); } }, more > 0 ? say('{n} more stops', { n: number(more) }) : say('Fewer stops')))))],
  };
}

const goTo = (trip) => pick({ trip }, { within: true });
const line = (trip, under, at) => keyed(`t${trip}`, el('button', { type: 'button', className: 'line', onclick: () => goTo(trip) }, badgeOf(routeOf(trip)), el('span', {}, headOf(trip), under && el('small', {}, under)), at && el('time', {}, at)));

let soon = {};
/** Trips leaving a place in the next three hours, with live corrections, one row for every line and destination. Lines shown by themselves are listed by themselves too.
 *  A departure stays as long as the clock shows its minute, because a train may still be on its way in. */
function leaving(stops) {
  const late = state.synced && state.target.size ? LATE : 0, now = state.t, minute = now - (now % 60), rows = new Map();
  if (soon.stops === stops && soon.only === state.only && soon.day === net.day && soon.late === late && soon.minute === minute && Math.abs(soon.t - now) < 5) return soon.rows; // a busy station takes a while to work out
  const all = net.departures(stops, minute - late, now + AHEAD + late).map((d) => ({ trip: d.trip, time: d.time + lateness(d.trip) })).filter((d) => d.time >= minute && d.time <= now + AHEAD && shown(d.trip)).sort((a, b) => a.time - b.time);
  for (const d of all) { const key = `${net.tRoute[d.trip]}/${headOf(d.trip)}`; if (!rows.has(key)) rows.set(key, { ...d, times: [] }); const r = rows.get(key); if (r.times.length < 2) r.times.push(d.time); }
  soon = { stops, only: state.only, day: net.day, late, minute, t: now, rows: [...rows.values()].slice(0, 30) }; return soon.rows;
}
const FEW = 14; // a big bus terminal has some fifty lines
const moreLines = (n) => keyed('more', el('button', { type: 'button', className: 'badge rest', title: say('{n} more routes', { n: number(n) }), ariaLabel: say('{n} more routes', { n: number(n) }), onclick: () => { unfolded = true; changed(); } }, `+${number(n)}`));
/** The number of a line, which opens the card about it. */
function lineButton({ key, text, color }) {
  const route = linesFor(key), name = nameOf({ route });
  return keyed(`l${key}`, el('button', { type: 'button', className: 'badge', title: name, ariaLabel: name, style: { '--tint': color }, onclick: () => visit({ route }, { within: true }) }, text));
}
function stopCard() {
  const place = state.picked, { stops } = place, rows = leaving(stops), only = stops.size === 1 && net.stops[[...stops][0]], way = only && aside(only[0]), code = only?.[4], lines = linesAt(stops);
  const { only: chosen } = state, cut = !unfolded && lines.length > FEW + 1, on = headingTo(place), coming = on || underWay().some((trip) => among(heading(place), trip));
  const name = chosen && !on && lines.some((l) => (chosen.routes ? l.key !== chosen.key : !chosen.modes.has(l.mode))) && nameOf({ route: chosen }); // said when the list leaves out other lines that call here
  const approach = () => {
    if (on) { showOnly(null); return; }
    folded = small.matches; showOnly(heading(place)); renderPanel(); map.flyTo({ ...viewAround(state.only), maxDuration: 2500 }); // the map is what to look at now
  };
  return {
    key: `${rows.map((r) => `${r.trip}@${r.times.map((x) => Math.floor(x / 60))}`)}/${lines.map((l) => l.key)}/${cut}/${on}/${coming}/${name}/${state.depth}`,
    build: () => [cardHead(...titleOf(place), (way || code) && el('p', { className: 'facts' }, way && el('span', {}, way), code && el('span', {}, say('Stop {code}', { code })))),
      lines.length > 1 && el('div', { className: 'serving' }, ...(cut ? lines.slice(0, FEW) : lines).map(lineButton), cut && moreLines(lines.length - FEW)),
      (coming || name) && el('div', { className: 'chips coming' }, coming && keyed('coming', el('button', { type: 'button', className: 'chip', onclick: approach }, say(on ? 'Show all vehicles' : 'Show approaching vehicles'))),
        name && keyed('all', el('button', { type: 'button', className: 'chip', onclick: showAll }, say('All lines')))),
      el('h3', { className: 'label' }, name ? say(rows.length ? 'Departures: {name}' : '{name}: no departures in the next three hours', { name }) : rows.length ? say('Departures') : say('No departures in the next three hours')),
      el('ul', { className: 'list' }, ...rows.map((r) => el('li', {}, line(r.trip, null, r.times.map((x) => clock(x, true)).join(', ')))))],
  };
}

const inMotion = (n) => (n === 1 ? say('1 moving') : n ? say('{n} moving', { n: number(n) }) : say('No vehicles moving'));
let ranked = {};
/** Several routes together: each one, the busiest first. The numbers are always right, but the order only changes every quarter of an hour. */
function groupCard() {
  const only = state.picked.route, moving = new Map(), at = `${only.key}/${net.day}/${lang}/${Math.floor(state.t / 900)}`;
  for (const trip of underWay()) { const { key } = routeOf(trip); moving.set(key, (moving.get(key) ?? 0) + 1); }
  const count = (r) => moving.get(r.only.key) ?? 0;
  if (ranked.at !== at) ranked = { at, routes: routesIn(only).map((r) => [r, count(r)]).sort(([a, n], [b, m]) => m - n || a.number.localeCompare(b.number, 'en', { numeric: true })).map(([r]) => r) };
  const { routes } = ranked, few = small.matches ? 12 : 20, all = unfolded || routes.length <= few + 3, list = all ? routes : routes.slice(0, few);
  return {
    key: `${at}/${all}/${state.depth}`, name: 'card low',
    build: () => [cardHead(...titleOf(state.picked), el('p')),
      el('ul', { className: 'list' }, ...list.map((r) => el('li', {}, keyed(`r${r.only.key}`, el('button', { type: 'button', className: 'line', onclick: () => visit({ route: r.only }, { within: true }) }, signOf(r.only), el('span', {}, r.name, r.agency && only.modes.size > 1 && el('small', {}, say(r.agency))), el('span', { className: 'count' }))))),
        routes.length > few + 3 && el('li', { className: 'more' }, keyed('more', el('button', { type: 'button', ariaExpanded: String(unfolded), onclick: () => { unfolded = !unfolded; changed(); } }, unfolded ? say('Fewer routes') : say('{n} more routes', { n: number(routes.length - few) })))))],
    update() {
      put(document.querySelector('#panel .head p'), inMotion(countOf(only)));
      document.querySelectorAll('#panel .count').forEach((node, i) => put(node, number(count(list[i]))));
    },
  };
}

function routeCard() {
  const only = state.picked.route, moving = underWay().filter(shown).map((trip) => { const p = progress(trip); return { trip, next: p.stops[p.next]?.stop, head: headOf(trip) }; }).sort((a, b) => a.head.localeCompare(b.head) || a.trip - b.trip);
  const first = moving.length ? null : net.trips.find((i) => net.tStart[i] > state.t && shown(i)) ?? -1;
  return {
    key: `${moving.map((m) => `${m.trip}/${m.next}`)}/${first}/${state.depth}`, name: 'card low',
    build: () => [cardHead(...titleOf(state.picked), el('p', {}, inMotion(moving.length))),
      first !== null && el('p', { className: 'prose' }, first < 0 ? say('No more trips for the day') : say('Next departure from {stop}, {time}', { stop: stopName(net.stopsOf(first)[0].stop), time: clock(net.tStart[first]) })),
      el('ul', { className: 'list' }, ...moving.slice(0, 60).map((m) => el('li', {}, line(m.trip, m.next !== undefined && say('Next stop: {stop}', { stop: stopName(m.next) })))))],
  };
}
