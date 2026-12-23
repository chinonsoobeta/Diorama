// Following one vehicle: from above, from the street behind it, or from the driver's seat.
import { calm, clamp, small } from './ui.js';
import { bodyOf } from './trains/fleet.js';
import { state, map, net, toLngLat, toLocal, timeFor, padding, changed } from './world.js';

let placed = '';
/** Puts the camera there, unless it is there already: a paused ride should not keep redrawing the map. */
function place(camera) { const next = JSON.stringify(camera); if (next !== placed) { placed = next; map.jumpTo(camera); } }
const HIGH = { zoom: 16.5, pitch: 60 }; // over the towers
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** Takes the camera there in so many milliseconds. By itself the map would leave how high above the ground it looks until the very end, and then jump.
 *  `aside`: to get on, how far it has to turn or move over, from 0 to 1. It does that high above the vehicle first, and only then comes down behind it. All at once, its way would lead through the buildings beside the street. */
function travel(camera, ms, by = 'easeTo', aside = 0) {
  if (calm.matches) ms = 0;
  map.stop(); const from = map.getCenterElevation(), z = map.getZoom(), p = map.getPitch(); let done = ms ? 0 : 1;
  const first = aside && ms ? { ...camera, zoom: z + (HIGH.zoom - z) * aside, pitch: p + (HIGH.pitch - p) * aside } : camera;
  map.setCenterClampedToGround(!riding()); map.once('moveend', () => map.setTransformCameraUpdate(null));
  map.setTransformCameraUpdate(({ zoom, pitch }) => ({ elevation: from + (camera.elevation - from) * done, zoom: zoom + (camera.zoom - first.zoom) * done, pitch: pitch + (camera.pitch - first.pitch) * done }));
  map[by]({ ...first, duration: ms, easing: (u) => { done = smooth((u - 0.4 * aside) / (1 - 0.4 * aside)); return aside ? smooth(u / (0.6 * aside)) : done; } });
}

export function follow(dt) {
  const { trip } = state.picked, glide = 1 - Math.exp(-dt * 10);
  const t = timeFor(trip);
  for (const k in look) eased[k] += (look[k] - eased[k]) * glide;
  if (t >= net.tripEnd(trip)) { setFollow(false); return; }
  if (performance.now() < state.settle || (!riding() && (map.isZooming() || map.isRotating()))) return;
  if (riding()) { const { bottom } = map.getPadding(), room = strip(); place({ ...rideCamera(trip, t), padding: { left: 0, right: 0, top: 0, bottom: Math.abs(room - bottom) < 0.5 ? room : bottom + (room - bottom) * glide } }); return; }
  const p = net.pointAt(net.shapeOf(trip), net.progress(trip, t).dist, []), c = map.getCenter(), to = toLngLat(p[0], p[1]);
  const u = 1 - Math.exp(-dt * 8), room = padding(), had = map.getPadding(); // the panel grows and shrinks
  if (Math.hypot(to[0] - c.lng, to[1] - c.lat) < 1e-8 && Object.keys(room).every((k) => Math.abs(room[k] - had[k]) < 0.1)) return; // in place
  map.jumpTo({ center: [c.lng + (to[0] - c.lng) * u, c.lat + (to[1] - c.lat) * u], padding: Object.fromEntries(Object.keys(room).map((k) => [k, had[k] + (room[k] - had[k]) * u])) });
}

// --- riding along ---------------------------------------------------------------
// Street level and driver's view place the camera from `look`: degrees turned from straight ahead,
// degrees looking down, and metres away. Gestures change `look`; `eased` glides towards it.
const LOOK = { street: { yaw: 0, tilt: 10, dist: 40 }, driver: { yaw: 0, tilt: 5.5, dist: 36 } };
/** On a phone, the strip of stops covers so much of the picture. */
const strip = () => (small.matches && !state.cinema ? 230 : 0);
const NEAR = 35, FAR = 5000; // closer than this, the map runs out of zoom
let look = { ...LOOK.street }, eased = { ...look };
export const riding = () => state.follow in LOOK;
export const looked = () => riding() && (Math.abs(look.yaw) > 3 || Math.abs(look.tilt - LOOK[state.follow].tilt) > 2 || Math.abs(look.dist / LOOK[state.follow].dist - 1) > 0.1);
function turnLook(yaw, tilt = 0) { look.yaw += yaw; look.tilt = clamp(look.tilt + tilt, 5, 80); changed(); }
function zoomLook(factor) {
  if (state.follow === 'driver') { if (factor > 1) setFollow('street'); return; } // stepping back from the cab
  look.dist = clamp(look.dist * factor, NEAR, FAR); changed();
}
export function resetLook() { look = { ...LOOK[state.follow] }; eased.yaw = ((((eased.yaw + 180) % 360) + 360) % 360) - 180; changed(); }

/** Camera for the vehicle at `t`. Trains in a tunnel show through the ground, so the camera stays
 *  above the street and looks down at them. */
function rideCamera(trip, t, v = eased) {
  const b = bodyOf(net, trip), half = (b.cars * b.len) / 2, mid = net.progress(trip, t).dist, shape = net.shapeOf(trip), size = Math.max(1, b.wid / 6);
  const at = (d) => net.runOn(shape, d, []);
  const rad = Math.PI / 180, driver = state.follow === 'driver', nose = mid + half + 1.5;
  const a = driver ? at(nose) : at(mid - half - 30 * size), c = driver ? at(nose + 28) : at(mid - half + 10 * size);
  const heading = Math.atan2(c[0] - a[0], c[1] - a[1]) + v.yaw * rad;
  if (driver) {
    const h = Math.max(0, a[2]) + Math.min(b.hgt * 0.8, 3.4) + 1, flat = v.dist * Math.cos(v.tilt * rad);
    return map.calculateCameraOptionsFromTo(toLngLat(a[0], a[1]), h, toLngLat(a[0] + Math.sin(heading) * flat, a[1] + Math.cos(heading) * flat), h - v.dist * Math.sin(v.tilt * rad));
  }
  // Straight behind, look at the back of the vehicle; from the side or further out, at its middle.
  const away = clamp(Math.max(Math.abs(Math.sin((v.yaw * rad) / 2)) * 1.6, Math.log2(v.dist / 40) / 2), 0, 1), m = at(mid);
  const x = c[0] + (m[0] - c[0]) * away, y = c[1] + (m[1] - c[1]) * away, z = c[2] + (m[2] - c[2]) * away + b.hgt * 0.6, lift = Math.max(0, 8 - z);
  const r = Math.max(v.dist * size * (1 + (Math.abs(Math.sin(v.yaw * rad)) * half) / 35), lift / 0.85); // stand further off beside a long train
  const tilt = Math.max(clamp(v.tilt + 22 * Math.max(0, Math.log10(v.dist / 40)), 5, 85) * rad, Math.asin(lift / r)), flat = r * Math.cos(tilt), up = z + r * Math.sin(tilt); // rise as it pulls back, to clear buildings
  const near = z < 0 ? (up - 0.5) / (up - z) : 1, back = flat * (1 - near); // the map wants a point on or above the ground
  return map.calculateCameraOptionsFromTo(toLngLat(x - Math.sin(heading) * flat, y - Math.cos(heading) * flat), up, toLngLat(x - Math.sin(heading) * back, y - Math.cos(heading) * back), Math.max(z, 0.5));
}

/** The map's own gestures move the map; while riding, ours move the camera around the vehicle.
 *  Following from above, zooming keeps the vehicle in the middle. */
function gestures() {
  const ride = riding(), around = state.follow === 'above' ? { around: 'center' } : undefined;
  for (const h of ['scrollZoom', 'touchZoomRotate', 'dragPan', 'dragRotate', 'touchPitch', 'doubleClickZoom', 'keyboard']) { map[h].disable(); if (!ride) map[h].enable(h === 'scrollZoom' || h === 'touchZoomRotate' ? around : undefined); }
}

const FAR_OFF = 3000; // metres: from here on, the camera flies there
/** `how`: false, 'above', 'street' or 'driver'. land: whether to come down to the map after a ride.
 *  view: the zoom, bearing and pitch to follow with. still: be there at once, without moving the camera there. */
export function setFollow(how, { land = true, view = null, still = false } = {}) {
  const was = state.follow, wasRiding = riding(), trip = state.picked?.trip;
  if (how === was || (how && trip === undefined)) return;
  state.follow = how; state.strayed = false; if (how) state.resume = how; placed = '';
  const ride = riding(); document.body.classList.toggle('riding', ride); gestures();
  if (wasRiding && !ride) {
    if (state.speed === 1 && state.cruise) state.speed = state.cruise;
    state.cruise = 0;
  }
  changed(); // the panel first, so that the camera leaves room for it
  if (wasRiding && !how) { if (land) travel({ zoom: 16, pitch: 60, elevation: 0, padding: padding() }, 900); else map.setCenterClampedToGround(true); }
  if (how) {
    const p = net.pointAt(net.shapeOf(trip), net.progress(trip, timeFor(trip)).dist, []), c = map.getCenter(), [x, y] = toLocal(c.lng, c.lat);
    const off = Math.hypot(p[0] - x, p[1] - y), far = off > FAR_OFF, turned = Math.abs(((Math.atan2(p[3], p[4]) * 180 / Math.PI - map.getBearing() + 540) % 360) - 180), aside = ride && !wasRiding ? clamp(Math.max(turned / 90, off / 150), 0.3, 1) : 0; // not less than 0.3, because the middle of the picture moves as well: riding along, the panel lies over the map
    const ms = still || calm.matches ? 0 : far ? 2600 : 1200 + 600 * aside, by = far && ms ? 'flyTo' : 'easeTo'; state.settle = ms && performance.now() + ms + 50;
    if (ride) {
      if (!wasRiding && !state.synced && state.speed > 1) { state.cruise = state.speed; state.speed = 1; } // from the ground, anything faster is a blur
      look = { ...LOOK[how] }; eased = { ...look };
      const ahead = state.synced || state.playing ? ms / 1000 : 0;
      travel({ ...rideCamera(trip, timeFor(trip) + ahead), padding: { left: 0, right: 0, top: 0, bottom: strip() } }, ms, by, aside);
    } else travel({ zoom: wasRiding ? 16.5 : Math.max(15.5, map.getZoom()), pitch: 65, ...view, center: toLngLat(p[0], p[1]), elevation: 0, padding: padding() }, ms, by);
  }
  changed();
}
/** Stop following but remember the vehicle, so "Back to vehicle" can return to it. */
export function wander() { if (state.follow) { setFollow(false, { land: false }); state.strayed = true; changed(); } }

export const turn = (deg) => { if (riding()) turnLook(deg); else map.easeTo({ bearing: map.getBearing() + deg, duration: 350 }); };
export const zoom = (nearer) => { if (riding()) zoomLook(nearer ? 0.6 : 1.7); else map.easeTo({ zoom: map.getZoom() + (nearer ? 1 : -1), duration: 350 }); };
/** The compass: north is up, or on board, eyes forward. */
export const straighten = () => { if (riding()) resetLook(); else map.easeTo({ bearing: 0, duration: 600 }); };

export function addGestures() {
  const box = map.getCanvasContainer(), touches = new Map();
  let axis = null, lastWheel = 0;
  // Sideways swipes on a trackpad turn the map; up and down zooms, as usual. Option (Alt) turns and tilts.
  box.addEventListener('wheel', (e) => {
    const unit = e.deltaMode === 1 ? 16 : 1, dx = e.deltaX * unit, dy = e.deltaY * unit;
    if (e.timeStamp - lastWheel > 180) axis = null;
    lastWheel = e.timeStamp; axis ??= e.altKey ? 'free' : !e.ctrlKey && Math.abs(dx) > Math.abs(dy) ? 'turn' : 'zoom';
    if (axis === 'zoom' && !riding()) return;
    e.preventDefault(); e.stopPropagation();
    if (axis === 'zoom') zoomLook(Math.exp(clamp(dy, -120, 120) * (e.ctrlKey ? 0.012 : 0.006)));
    else if (riding()) turnLook(dx * 0.25, axis === 'free' ? dy * 0.12 : 0);
    else map.jumpTo({ bearing: map.getBearing() + dx * 0.25, ...(axis === 'free' && { pitch: clamp(map.getPitch() - dy * 0.12, 0, 80) }) });
  }, { capture: true, passive: false });

  const gap = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  box.addEventListener('pointerdown', (e) => { if (riding()) touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  addEventListener('pointermove', (e) => {
    const p = touches.get(e.pointerId); if (!p) return;
    if (!riding()) { touches.clear(); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y, before = touches.size === 2 ? gap() : 0;
    p.x = e.clientX; p.y = e.clientY;
    if (touches.size === 2) zoomLook(before / Math.max(20, gap()));
    else if (state.follow === 'driver') turnLook(-dx * 0.25, -dy * 0.15); // the scene moves with the pointer
    else turnLook(dx * 0.35, dy * 0.2);
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => touches.delete(e.pointerId));

  addEventListener('keydown', (e) => {
    if (!riding() || e.metaKey || e.ctrlKey || e.target.closest('input, select')) return;
    const act = { ArrowLeft: () => turnLook(-10), ArrowRight: () => turnLook(10), ArrowUp: () => turnLook(0, -4), ArrowDown: () => turnLook(0, 4), '+': () => zoomLook(0.75), '=': () => zoomLook(0.75), '-': () => zoomLook(1.35) }[e.key];
    if (act) { e.preventDefault(); act(); }
  });
}
