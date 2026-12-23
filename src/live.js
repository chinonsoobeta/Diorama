// Turns reported positions into a delay for each trip, so that vehicles keep moving
// smoothly between reports instead of jumping every 90 seconds.
import { LATE, ROAD } from './network.js';

const AT_END = 60; // metres

/** Seconds behind the timetable, by trip. `serviceSecond` gives the time of a report as a second of the chosen day. */
export function delaysFromLive(net, vehicles, toLocal, serviceSecond) {
  const delays = new Map();
  for (const v of vehicles) {
    const own = net.tripIndex.get(Number(v.trip)), t = serviceSecond(v.time), [x, y] = toLocal(v.lon, v.lat);
    if (own === undefined || (v.route && !net.routes[net.tRoute[own]].id.split(':').includes(v.route))) continue; // a trip of another route: one of the two is wrong
    for (const trip of net.entries(own)) { // around 4 am it may be yesterday's trip
      if (!net.runs(trip) || t < net.tStart[trip]) continue; // waiting at the first stop for its time is not running early
      const shape = net.shapeOf(trip), hit = net.project(shape, x, y, net.progress(trip, t).dist);
      if (hit.off > 150) continue; // on detour or bad fix: keep the timetable
      if (t > net.tripEnd(trip) && net.progress(trip, Infinity).dist - hit.dist < AT_END) continue; // has arrived, and waits there for its next trip
      const delay = t - net.timeAt(trip, hit.dist);
      if (Math.abs(delay) < LATE) delays.set(trip, delay);
    }
  }
  return delays;
}

const paces = new Map(); // how fast the delay of a train is changing, in seconds per second
/** Moves the delays that vehicles are drawn with towards the reported ones, `dt` seconds on. A vehicle that turns out to be
 *  further back waits until it is right instead of driving backwards, and one that should be further on goes up to twice as
 *  fast. On rails that is for the stops, where a train stands longer or leaves sooner. On the way it goes a quarter slower or
 *  faster at most, and changes its pace gently, as somebody may be riding along. A vehicle is only put right at once if it is
 *  far from its place, and all of them are when the first reports arrive. */
export function settle(net, t, drawn, reported, dt) {
  const fresh = !drawn.size, within = (x, most) => Math.min(most, Math.max(-most, x));
  const step = (trip, now, goal) => {
    const rails = !ROAD.has(net.kind(trip)), most = rails && !net.stands(trip, t - now) ? 0.25 : 1; if (Math.abs(goal - now) > (rails ? 240 : 180)) return goal;
    let pace = within((goal - now) / 5, most); if (most < 1) { const was = within(paces.get(trip) ?? 0, most); pace = was + within(pace - was, dt / 20); }
    if (rails) paces.set(trip, pace); return now + pace * dt;
  };
  for (const [trip, now] of drawn) if (!reported.has(trip)) { const next = step(trip, now, 0); if (Math.abs(next) < 0.01) drawn.delete(trip); else drawn.set(trip, next); } // back to the timetable
  for (const [trip, goal] of reported) drawn.set(trip, step(trip, drawn.get(trip) ?? (fresh ? goal : 0), goal));
}
