// Along the edges of the map: the bar at the top, the map tools, the time bar, and the strip shown on board.
import { DAY_END, DAY_START, shift } from './network.js';
import { SKIES, addGrip, badgeOf, close, headOf, lateness, nameOf, opener, progress, reportLines, reported, showAll, stopName, toggle, viewButtons } from './panels.js';
import { looked, resetLook, riding, setFollow, straighten, turn, zoom } from './ride.js';
import { asking } from './notice.js';
import { plain, reported as reportedWeather } from './sky.js';
import { hoursAhead } from './time.js';
import { $, area, calm, clamp, el, put, set, small } from './ui.js';
import { clock, date, lang, number, onLanguage, say, speak } from './words.js';
import { MODES, act, changed, city, map, net, state, timeFor, until } from './world.js';

const SPEEDS = [1, 2, 5, 10], OPENERS = ['city', 'lines', 'search', 'sources', 'weather']; // buttons that open a menu in the panel, each by its own name
const all = (selector) => document.querySelectorAll(selector);

// --- the top bar -----------------------------------------------------------------
let label = '';
function renderTop() {
  const { only, menu } = state, name = small.matches && city.brief ? city.brief : city.name;
  put($('city-name'), say(name)); $('all').hidden = !only;
  for (const id of OPENERS) set($(id), 'aria-expanded', menu === id);
  const next = `${only?.key}/${lang}/${small.matches}`; if (next === label) return; label = next;
  const stripes = only?.badge ? [] : (only ? MODES.filter((m) => only.modes.has(m.key)) : city.groups.flatMap((g) => g[1]).map((k) => MODES.find((m) => m.key === k))).slice(0, 5);
  $('stripes').replaceChildren(...stripes.map((m) => el('i', { style: { background: m.color } })), only?.badge ? el('span', { className: 'badge', style: { '--tint': only.color } }, only.badge) : '');
  put($('only'), say(only?.name ?? (small.matches ? 'Lines' : 'All lines'))); document.body.classList.toggle('filtered', !!only);
}

// --- the time bar ------------------------------------------------------------------
const PLAY = 'M7 3.5l11.500 7.500L7 18.500z', PAUSE = 'M6 4h4v14H6zM12 4h4v14h-4z';
const running = () => state.playing || state.synced;
/** After midnight the calendar has moved on, though the service day has not. */
const midnight = () => (state.t >= 86400 ? 1 : 0);
/** The date field speaks of days as the calendar has them, like the date in view. */
function fillDate() {
  const field = $('date'), [min, max, now] = [net.days[0], net.days.at(-1), net.day].map((d) => shift(d, midnight()));
  set(field, 'min', min); set(field, 'max', max); if (field.value !== now) field.value = now;
}
function renderTime() {
  const at = (state.t - DAY_START) / (DAY_END - DAY_START), late = hoursAhead(), far = Math.abs(late), on = running();
  put($('clock'), clock(state.t));
  put($('day'), date(shift(net.day, midnight()))); if (document.activeElement !== $('date')) fillDate();
  put($('zone'), !late ? say(city.place) : far === 1 ? say(late < 0 ? '1 hour behind you' : '1 hour ahead of you') : say(late < 0 ? '{n} hours behind you' : '{n} hours ahead of you', { n: number(far, 1) }));
  $('when').classList.toggle('apart', !!late);
  drawDay(); renderTally(); $('scrub').style.setProperty('--at', at); set($('slider'), 'aria-valuetext', say('{name}: {n} moving', { name: clock(state.t), n: number(state.seen.rail + state.seen.road) }));
  if (document.activeElement !== $('slider') || on) $('slider').value = state.t;
  for (const b of all('.play')) { set(b, 'aria-label', say(on ? 'Pause' : 'Play')); set(b, 'title', say(on ? 'Pause' : 'Play')); set(b.querySelector('path'), 'd', on ? PAUSE : PLAY); }
  for (const b of all('.speed')) { put(b, `${state.speed}×`); set(b, 'aria-label', say('Playback speed, {n}×', { n: state.speed })); set(b, 'title', say('Playback speed, {n}×', { n: state.speed })); }
  set($('now'), 'aria-pressed', state.synced);
}
let graph = '', peek = null; // peek: the time on the graph that the pointer is over
/** The shape of the day behind the slider: how many of the vehicles shown run at each moment. Trains, streetcars and ferries have one colour and buses another, unless the lines shown have their own. */
function drawDay() {
  const { only } = state, next = `${net.day}/${only?.key}`; if (next === graph) return; graph = next;
  const { rail, road } = net.activity(97, (trip) => until(only, trip)), all = Array.from(road, (n, i) => n + rail[i]), top = Math.max(...all) * 1.04 || 1;
  $('road').setAttribute('d', area(all, top)); $('rail').setAttribute('d', area(Array.from(rail), top));
  const both = rail.some(Boolean) && road.some(Boolean), { style } = $('course');
  $('course').classList.toggle('both', both); for (const kind of ['rail', 'road']) if (only?.color) style.setProperty(`--${kind}`, only.color); else style.removeProperty(`--${kind}`);
  style.setProperty('--one', `var(--${rail.some(Boolean) ? 'rail' : 'road'})`);
}
const COUNTS = { rail: ['{n} train', '{n} trains'], road: ['{n} bus', '{n} buses'] };
const some = (n, [one, more]) => say(n === 1 || (!n && lang === 'fr') ? one : more, { n: number(n) });
/** What the positions of the vehicles shown are based on, in a few words. */
function source() {
  if (!state.seen.live) return say('Timetable estimates');
  const all = MODES.map((m) => m.key), keys = state.only ? [...state.only.modes] : all;
  return keys.every((k) => city.live.includes(k)) ? say('Live reports') : keys.length === all.length ? say(city.source) : say('Live reports and timetable estimates');
}
/** Above the graph: how many vehicles are moving, now or at the time the pointer is over. */
function renderTally() {
  const { only, seen } = state, { rail, road } = peek === null ? seen : net.movingAt(peek, (trip) => until(only, trip)), n = number(rail + road), name = peek !== null ? clock(peek) : only && !small.matches && nameOf({ route: only }); // on a phone, the name is in view above the map
  put($('whose'), name || ''); put($('many'), name ? say('{name}: {n} moving', { name: '', n }) : say('{n} moving', { n })); // where there's little room, the name gives way
  put($('rails'), some(rail, city.rail ?? COUNTS.rail)); put($('roads'), some(road, COUNTS.road));
  put($('source'), source()); $('source').classList.toggle('live', seen.live > 0); $('source').hidden = peek !== null;
  $('course').classList.toggle('named', !!name); $('peek').hidden = peek === null; if (peek !== null) $('scrub').style.setProperty('--peek', (peek - DAY_START) / (DAY_END - DAY_START));
}

// --- on board ------------------------------------------------------------------------
let strip = '', views = '';
function renderRide() {
  const on = riding(); $('ride').hidden = $('leave').hidden = !on; $('time').hidden = $('top').hidden = on; $('forward').hidden = !looked();
  if (!on) { strip = views = ''; return; }
  const { trip } = state.picked, p = progress(trip); if (p.done) return;
  const late = Math.round(lateness(trip) / 60), time = clock(state.t), from = small.matches ? p.next : Math.max(0, p.next - 1), near = p.stops.slice(from, from + (small.matches ? 2 : 4));
  put($('status'), !reported(trip) ? say('{time}, timetable estimate', { time }) : late > 0 ? say('{time}, {n} min late', { time, n: number(late) }) : late < 0 ? say('{time}, {n} min early', { time, n: number(-late) }) : say('{time}, on time', { time }));
  const seen = `${trip}/${from}/${near.length}/${lang}/${near.map((s) => Math.floor(s.time / 60))}`;
  if (seen !== strip) {
    const [before, place] = strip.split('/'); strip = seen;
    $('aboard').replaceChildren(badgeOf(net.routes[net.tRoute[trip]]), el('h2', {}, headOf(trip)));
    $('calls').style.setProperty('--tint', net.routes[net.tRoute[trip]].mode.color); $('calls').classList.toggle('on', from + near.length < p.stops.length);
    $('calls').replaceChildren(...near.map((s, i) => el('li', { className: from + i < p.next ? 'past' : from + i === p.next ? 'next' : '' }, el('i'), el('span', {}, stopName(s.stop)), el('time', {}, clock(s.time)))));
    if (+before === trip && +place === from - 1 && !calm.matches) $('strip').animate([{ transform: `translateX(${100 / (small.matches ? 2 : 4)}%)` }, { transform: 'none' }], { duration: 500, easing: 'ease-out' });
  }
  const base = net.patOff[net.profPat[net.tProf[trip]]] + p.next, a = net.patDist[base - 1], b = net.patDist[base], u = Math.min(1, Math.max(0, (net.progress(trip, timeFor(trip)).dist - a) / (b - a || 1)));
  $('car').style.left = `${small.matches ? 5 + u * 20 : 12.5 + u * 25}%`;
  const how = `${state.follow}/${lang}`; if (how !== views) { const held = $('ways').contains(document.activeElement); views = how; $('ways').replaceChildren(viewButtons()); if (held) $('ways').querySelector('[aria-pressed=true]')?.focus(); }
}

/** What the weather button says: the look that was chosen, or what the map shows of the current weather. */
function skyName() {
  if (state.weather !== 'current') return say('Weather: {name}', { name: say(Object.fromEntries(SKIES)[state.weather]) });
  const { report, depth, why } = reportedWeather(); return report ? say('Current weather: {name}', { name: reportLines(report, depth)[0] }) : `${say('Current weather')}. ${why}`;
}
export function renderBars() {
  document.documentElement.style.setProperty('--north', `${-map.getBearing()}deg`);
  const aboard = riding(), name = say(aboard ? 'Face forward' : 'Face north'); set($('compass'), 'aria-label', name); set($('compass'), 'title', name);
  const sky = skyName(); set($('weather'), 'aria-label', sky); set($('weather'), 'title', sky); $('weather').classList.toggle('on', !plain());
  renderTop(); renderTime(); renderRide();
  if (city.shown) put($('legend'), city.legal.slice(0, state.synced && state.corrected ? 2 : 1).join(' '));
}

// --- actions ---------------------------------------------------------------------------
export function addBars() {
  for (const id of OPENERS) $(id).onclick = () => toggle(id);
  $('all').onclick = () => { showAll(); $('lines').focus({ preventScroll: true }); };
  addGrip(); $('leave').onclick = () => setFollow('above'); $('forward').onclick = resetLook;
  $('nearer').onclick = () => zoom(true); $('further').onclick = () => zoom(false); $('left').onclick = () => turn(-30); $('right').onclick = () => turn(30); $('compass').onclick = straighten;
  for (const id of ['left', 'right']) $(id).onpointerenter = () => { $(id).title = `${$(id).ariaLabel}. ${say('On a trackpad, swipe sideways with two fingers.')}`; };

  const play = () => { const on = running(); act.unsync(); state.playing = !on; changed(); };
  for (const b of all('.play')) b.onclick = play;
  for (const b of all('.speed')) b.onclick = () => { act.unsync(); state.speed = SPEEDS[(SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length]; state.cruise = 0; state.playing = true; changed(); };
  $('now').onclick = () => { state.speed = 1; act.sync(); };
  $('slider').oninput = (e) => act.jump(+e.target.value);
  const point = (e) => { // the time that a click would go to: the thumb is 16 wide
    const { left, width } = $('slider').getBoundingClientRect(), step = +$('slider').step;
    peek = !e || e.buttons || e.pointerType === 'touch' ? null : DAY_START + Math.round((clamp((e.clientX - left - 8) / (width - 16), 0, 1) * (DAY_END - 1 - DAY_START)) / step) * step; renderTally();
  };
  $('slider').onpointermove = $('slider').onpointerdown = point; $('slider').onpointerleave = $('slider').onpointercancel = () => point();
  const ask = $('date').onfocus = () => { fillDate(); asking(midnight()); };
  $('date').onclick = (e) => { ask(); try { e.target.showPicker(); } catch { /* the field can still be typed in */ } };
  $('date').onchange = (e) => { const day = e.target.value && shift(e.target.value, -midnight()); if (net.dates[day]?.length) { act.setDay(day); asking(null); } }; // 1 am belongs to the evening before
  $('date').onblur = () => { fillDate(); asking(null); };

  const other = () => { const b = $('language'), to = lang === 'fr' ? 'en' : 'fr'; b.lang = to; put(b, to === 'fr' ? 'Français' : 'English'); };
  $('language').onclick = () => speak(lang === 'fr' ? 'en' : 'fr'); onLanguage(other); other();

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const typing = e.target.closest?.('input:not([type=range]), textarea, select');
    if (e.key === 'Escape') { if (riding() && !state.menu) setFollow('above'); else close(); }
    else if (e.key === '/' && !typing && !riding()) { e.preventDefault(); if (state.menu !== 'search') toggle('search'); }
    else if (e.key === ' ' && !e.target.closest?.('button, a, input, [role=option]')) { e.preventDefault(); play(); }
  });
  // When a key press takes away what had the focus, what came instead gets it: the ride, the card, or else the button that led there. A mouse or a finger changes nothing.
  for (const type of ['keydown', 'keyup']) addEventListener(type, () => {
    const held = document.activeElement, { menu } = state, gone = () => held !== document.body && !held.getClientRects().length && [held, document.body].includes(document.activeElement);
    setTimeout(() => { if (gone()) (riding() ? $('leave') : !$('panel').hidden ? $('panel') : $(menu ?? opener) ?? map.getCanvas()).focus({ preventScroll: true }); });
  }, true);
  // The panel ends above the bar at the bottom, whichever is there and however tall.
  const bars = new ResizeObserver((l) => { for (const { target } of l) if (target.offsetHeight) document.documentElement.style.setProperty('--bar', `${target.offsetHeight}px`); });
  bars.observe($('time')); bars.observe($('ride'));
  // Everything at the bottom stands on the line that TransLink asks for.
  new ResizeObserver(() => document.documentElement.style.setProperty('--foot', `${$('legend').offsetHeight}px`)).observe($('legend')); $('legend').hidden = !city.shown;
  // The room left above a phone's keyboard.
  const fit = () => document.documentElement.style.setProperty('--view', `${visualViewport.height}px`);
  visualViewport?.addEventListener('resize', fit); if (globalThis.visualViewport) fit();
  small.addEventListener('change', changed);
}
