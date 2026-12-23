// Cinematic mode: the map plays by itself, with nothing around it. One ride follows another (rides.js decides which), and in between
// the city or a part of it is in view, turning slowly, or some other vehicle from above. Every change goes through the dark.
// A click, a touch or a key ends it, and what was in view stays, now with everything around it again.
import { badgeOf, headOf, pick, routeOf, showAll } from './panels.js';
import { riding, setFollow } from './ride.js';
import { LOOK, departure, programme } from './rides.js';
import { bodyOf } from './trains/fleet.js';
import { $, calm, el, put } from './ui.js';
import { clock, say } from './words.js';
import { begin, changed, city, map, net, padding, state, timeFor, toLocal, underWay, watch } from './world.js';

const FADE = 900, BLINK = 450, LOAD = 4000, SAID = 8000, AWAKE = 4000; // milliseconds: into the dark or out of it, the same between two cameras, at most for the map to load meanwhile, for a caption, and for the pointer and the way out
const STILL = 40; // seconds: the most to look at a vehicle that doesn't move, whatever its timetable says
const TURN = 0.5, CLOSER = 1.2; // above the city: degrees a second, and how much closer than the city menu to look at a part of it

let plan = null, scene = null; // plan: what comes next, for as long as the mode is on. scene: what is in view (`next` in rides.js), unless it is just changing
let began = 0, pace = 1, turned = 0, above = false, lock = null; // pace: the playback speed above the city. On a ride, anything faster than 1× is a blur
let cover, curtain, caption, wayOut, draw; // draw: asks for a picture

/** Starts it. `still`: from an address, with nothing on screen yet that could fade away. */
export function play(still = false) {
  if (plan) return; began = performance.now();
  plan = programme({ net, toLocal }, city); pace = state.cruise || state.speed; turned = 0;
  put(wayOut, say('Leave cinematic mode')); cover.ariaLabel = say('Cinematic mode'); cover.className = ''; cover.hidden = false; wayOut.focus({ preventScroll: true });
  if (still) { enter(); curtain.style.opacity = 1; } stayAwake(); go(whatNext(), true);
}
const whatNext = () => plan.next(state.t, timeFor, performance.now() / 1000);
/** From here on it is on screen, and in the address. */
function enter() { state.cinema = true; document.body.classList.add('cinema'); showAll(); }

/** On to the next scene. */
async function go(next, first) {
  const mine = plan, over = () => plan !== mine, view = next.shots?.[0].view; scene = null; caption.className = '';
  await fade(1); if (over()) return;
  if (!state.cinema) { enter(); await null; } // the address first notes the view that is left (address.js)
  if (!state.synced) Object.assign(state, { playing: true, speed: view ? 1 : pace, cruise: 0 });
  pick(view ? { trip: next.trip } : null, { view, still: true }); above = !view;
  if (above) map.jumpTo({ ...begin, ...part(next.sight), bearing: begin.bearing + turned, elevation: 0, padding: padding() });
  else if (view === 'above') map.jumpTo(next.ride ? aslant(next.trip) : along(next.trip));
  await arrived(); if (over()) return;
  const now = performance.now(); scene = { ...next, what: state.picked, since: now, moved: now, dist: 0 }; tell(next); if (first) wake(); fade(0);
}
/** The same vehicle through another camera. */
async function change() {
  const mine = plan, now = scene, { view } = scene.shots[0], over = () => plan !== mine; scene = null;
  await fade(1, BLINK); if (over()) return;
  if (state.picked === now.what) setFollow(view, { still: true, view: view === 'above' ? aslant(now.what.trip) : null });
  await arrived(); if (over()) return;
  scene = now; fade(0, BLINK);
}
/** A part of the city as the city menu shows it, only closer. */
const part = ({ view }) => view && { center: view.center, zoom: begin.zoom - city.start.zoom + view.zoom + CLOSER };
/** From above, a vehicle runs across the picture at an angle. The smaller it is, the closer, but around a ferry there is mostly water. */
function aslant(trip) {
  const { look, len, cars } = bodyOf(net, trip), [, , , x, y] = net.pointAt(net.shapeOf(trip), net.progress(trip, timeFor(trip)).dist, []);
  return { zoom: look === 'ferry' ? 14.8 : len * cars > 30 ? 16.2 : 17, pitch: 62, bearing: (Math.atan2(x, y) * 180) / Math.PI - 40 };
}
/** Where nobody has looked for a good angle: along its street, so that no tower can hide it. The next 300 metres say which way that is, rather than a bend at a stop. */
function along(trip) {
  const at = (m) => net.pointAt(net.shapeOf(trip), net.progress(trip, timeFor(trip)).dist + m, []), [ax, ay] = at(0), [bx, by] = at(300);
  return { zoom: aslant(trip).zoom, pitch: 55, bearing: (Math.atan2(bx - ax, by - ay) * 180) / Math.PI - 6 };
}
const fade = (to, ms = FADE) => {
  const { opacity } = getComputedStyle(curtain); for (const a of curtain.getAnimations()) a.cancel();
  curtain.style.opacity = to; return curtain.animate({ opacity: [opacity, to] }, { duration: ms, easing: 'ease-in-out' }).finished.catch(() => {});
};
/** The map is there, or as much of it as came in time. */
async function arrived() { const end = performance.now() + LOAD; do await new Promise((r) => setTimeout(r, 250)); while (map && !map.areTilesLoaded() && performance.now() < end); }

/** Looks after what is in view, a few times a second. */
function step() {
  if (!scene) return;
  if (!state.playing && !state.synced) { stop(); return; } // the timetable has come to its end, and the map says so
  const now = performance.now(), { shots, what } = scene;
  if (!shots) { if (now - scene.since > (pace > 1 ? LOOK : scene.look ?? LOOK) * 1000) { scene.since += 1000; const next = whatNext(); if (next) go(next); else time(); } return; } // nothing yet: ask again in a second
  const there = state.follow === shots[0].view && state.picked === what, { trip } = state.picked ?? {}, t = there ? timeFor(trip) : 0;
  if (there) { const { dist } = net.progress(trip, t); if (Math.abs(dist - scene.dist) > 1) Object.assign(scene, { dist, moved: now }); }
  const stuck = !there || now - scene.moved > STILL * 1000; if (!stuck && t - net.tStart[trip] < shots[0].end) return;
  if (shots.length > 1 && !stuck) { scene.shots = shots.slice(1); change(); } else go(whatNext());
}
/** Above the city the camera turns with every picture. MapLibre would ask for another after each one, to place the names again: twice as many as it takes (`gap` in main.js).
 *  That adds up when nothing runs for half the night, so there it has no say. */
export function roam(dt) {
  if (!above) return;
  if (!calm.matches) { turned += dt * TURN; map.setBearing(begin.bearing + turned); }
  draw();
}

/** Ends it. For a moment nothing can be clicked, so that the touch that did it does no more than that. */
export function stop() {
  if (!plan) return;
  const shown = state.cinema; plan = scene = null; above = state.cinema = false; document.body.classList.remove('cinema'); lock?.release(); lock = null;
  if (!state.synced) { if (riding()) state.cruise = pace > 1 ? pace : 0; else if (!state.follow) state.speed = pace; }
  cover.className = caption.className = ''; fade(0, 300); setTimeout(() => { cover.hidden = !plan; }, 400); changed();
  if (shown) { for (const id of ['top', 'leave', 'tools', 'dock', 'panel']) $(id).animate({ opacity: [0, 1] }, 400); if (!state.follow) map.easeTo({ padding: padding(), duration: 600 }); }
  $(riding() ? 'leave' : 'city').focus({ preventScroll: true });
}

// --- what is said ------------------------------------------------------------------
let told = null, saying = 0, waking = 0;
function tell(next) {
  told = next; const { ride, trip, sight } = next, [mark, title, { firstChild: place }] = caption.children, town = say(city.name), name = trip === undefined || ride ? say((ride ?? sight).name) : going(headOf(trip));
  mark.replaceChildren(...(trip === undefined ? [] : [badgeOf(routeOf(trip))])); put(title, name); put(place, sight && name.includes(town) ? '' : town); time();
  caption.classList.add('on'); clearTimeout(saying); saying = setTimeout(() => caption.classList.remove('on'), SAID);
}
/** Most vehicles say what place they go to, but some only which way. */
const going = (head) => (/bound\b|^direction /i.test(head) ? head : say('To {place}', { place: head }));
/** The time and, while nothing at all is moving, that of the next departure. As long as that is so, the caption stays. */
function time() {
  const next = underWay().length ? undefined : departure(net, state.t), quiet = next !== undefined, [, now, soon] = caption.lastChild.children;
  put(now, clock(state.t)); put(soon, quiet ? say('Next departure at {time}', { time: clock(next) }) : ''); caption.classList.toggle('quiet', quiet);
}
/** The pointer moves: it can be seen, and so can the caption and the way out. */
function wake() { if (told) time(); cover.className = 'awake'; clearTimeout(waking); waking = setTimeout(() => { cover.className = ''; }, AWAKE); }

// --- keeping going ------------------------------------------------------------------
/** The screen stays on, where the browser can see to that. It gives up whenever the page is hidden. */
async function stayAwake() {
  if (!plan || document.hidden) return;
  lock = await navigator.wakeLock?.request('screen').catch(() => null); if (!plan) lock?.release();
}

export function addCinema() {
  draw = map.triggerRepaint.bind(map); map.triggerRepaint = () => { if (!above) draw(); };
  curtain = el('i'); caption = el('div', {}, el('span'), el('h2', { role: 'status' }), el('p', {}, el('span'), el('span'), el('span'))); wayOut = el('button', { type: 'button' });
  cover = el('div', { id: 'cinema', role: 'dialog', ariaModal: 'true', hidden: true }, curtain, caption, wayOut); document.body.append(cover);
  cover.onpointerup = cover.onclick = () => { if (performance.now() - began > 600) stop(); }; // not with the second half of a double click
  cover.oncontextmenu = cover.onpointerdown = cover.onmousedown = (e) => e.preventDefault(); // the keyboard focus stays where it is, too
  cover.onwheel = (e) => { e.preventDefault(); wake(); };
  cover.onpointermove = (e) => { if (e.pointerType !== 'touch' && (e.movementX || e.movementY)) wake(); };
  // Any key ends it, except for those that belong to the browser or the computer. Nothing else on the page hears them.
  addEventListener('keydown', (e) => {
    if (!plan) return; e.stopPropagation();
    if (!e.metaKey && !e.ctrlKey && !e.altKey && /^(.|Escape|Enter|Tab|Backspace|Delete|Arrow.+|Page.+|Home|End)$/.test(e.key)) { e.preventDefault(); stop(); }
  }, true);
  document.addEventListener('visibilitychange', stayAwake); watch(step);
}
