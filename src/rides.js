// Rides to try (cities.js), and what cinematic mode shows after what. A ride is a spot worth seeing and the lines that pass it.
// It names no trip and no stop, so it outlives any timetable. Nothing here needs a page, so that it can be tested by itself.
import { DAY_END, DAY_START, LATE, ROAD, UNDERGROUND } from './network.js';

const LEAD = 120, STAY = 30; // unless a ride says otherwise, the time to get on is from so many seconds before the spot until so many after it
const SOON = 40; // with a choice of vehicles, take the one that is about so far from the spot
const WAIT = 60; // a vehicle that comes even sooner than this is as good as there: no need to move the clock

/** How far along its way a trip passes the spot, in metres, or null if it never does, or only the other way. */
function reach({ net, toLocal }, { at, bearing }, trip) {
  const shape = net.shapeOf(trip), p = net.profPat[net.tProf[trip]], { dist, off } = net.project(shape, ...toLocal(...at));
  if (off > 60 || dist <= net.patDist[net.patOff[p]] || dist >= net.patDist[net.patOff[p + 1] - 1]) return null;
  const [, , , x, y] = net.pointAt(shape, dist, []), turned = (bearing * Math.PI) / 180;
  return bearing !== undefined && x * Math.sin(turned) + y * Math.cos(turned) < 0.5 ? null : dist;
}
const known = new WeakMap();
/** Every trip that passes the spot, whatever day it runs on: [{ trip, way, from, pass, to }]. One can get on between `from` and `to`.
 *  way: { dist, pass }, metres and seconds from the start of the trip to the spot, for all trips that keep the same times. */
function passes(world, ride) {
  if (known.has(ride)) return known.get(ride);
  const { net } = world, lines = new Set(net.routes.flatMap((r, i) => (ride.lines.includes(r.key) ? [i] : []))), ways = new Map(), all = [];
  net.tRoute.forEach((route, trip) => {
    if (!lines.has(route)) return;
    const prof = net.tProf[trip], start = net.tStart[trip];
    if (!ways.has(prof)) { const dist = reach(world, ride, trip); ways.set(prof, dist === null ? null : { dist, pass: net.timeAt(trip, dist) - start }); }
    const way = ways.get(prof), pass = start + way?.pass; if (!way) return;
    all.push({ trip, way, from: Math.ceil(Math.max(pass - (ride.lead ?? LEAD), start)), pass, to: Math.min(pass + (ride.stay ?? STAY), net.tripEnd(trip)) });
  });
  known.set(ride, all); return all;
}

/** The next chance to take a ride, seen from second `t` of a day: { trip, day, t }, with `t` for the clock to go to.
 *  It is null when a vehicle is there right now, because then there is nothing to wait for. After the last day in a
 *  timetable, it is the trip on that day closest to the same time, and `ended` is true. Undefined if there is none at all.
 *  `timeFor`: the second of its timetable that a trip is at, for those that run late. */
export function chance(world, ride, day, t, timeFor = () => t) {
  const { net } = world, all = passes(world, ride), least = (list, by) => list.reduce((a, b) => (a && by(a) <= by(b) ? a : b), undefined);
  const on = (iso) => { const services = net.servicesOn(iso); return all.filter((v) => net.runs(v.trip, services)); }, within = (v) => v.from >= DAY_START && v.from < DAY_END;
  const today = on(day), here = least(today.filter((v) => { const now = timeFor(v.trip); return now >= Math.max(v.from - WAIT, net.tStart[v.trip]) && now < v.to; }), (v) => Math.abs(v.pass - SOON - timeFor(v.trip)));
  if (here) return { trip: here.trip, day, t: null };
  for (const iso of [day, ...net.days.filter((d) => d > day)]) {
    const next = least((iso === day ? today.filter((v) => v.from > t) : on(iso)).filter(within), (v) => v.from);
    if (next) return { trip: next.trip, day: iso, t: next.from };
  }
  for (const iso of [day, ...net.days.filter((d) => d < day).reverse()]) {
    const last = least((iso === day ? today : on(iso)).filter(within), (v) => Math.abs(v.from - t));
    if (last) return { trip: last.trip, day: iso, t: last.from, ended: true };
  }
}

// --- cinematic mode ---------------------------------------------------------------
// It shows one of the rides, some other vehicle from above, or a part of the city. All of this is in seconds. Those of a vehicle count from the start of
// its trip, so that they still hold once the clock starts over at 4 am.
const WORTH = 25; // the least to see of a ride, and through one camera
const WHILE = 70; // after so long another camera takes over, if it has something to show by then
export const LONG = 150; // the most to see of a ride
const BRIEF = 40, ALONG = 60, FAR = 200; // the least and the most to see of any other vehicle, and how many metres it gets ahead meanwhile
export const LOOK = 24, WAITING = 45; // for so long a part of the city is in view: a little longer if a ride comes along by then, and else only if there is nothing else
const STAND = 40; // a vehicle that is about to stop for longer than this has been seen enough. At a platform it's less
const NEAR = 10, SHORT = 60; // a ride begins so long before the spot at the latest, or so long before one can no longer get on
const AGAIN = 480, OTHER = 600, BACK = 300; // a ride, the line of any other vehicle and a part of the city only come back after so long, as long as there is anything else
const APART = 1500, SPOT = 2500; // metres: any other vehicle is so far from where one was just seen, and from the spot of a ride on its own line
const MANY = 20, AROUND = 3500; // a part of the city is worth a look with so many vehicles within so many metres of its middle, at zoom 12

/** How many metres a vehicle gets ahead between two seconds of its trip. */
const ahead = (net, trip, from, to) => net.progress(trip, net.tStart[trip] + to).dist - net.progress(trip, net.tStart[trip] + from).dist;
/** Is it moving, or will it be in a moment? */
const leaving = (net, trip, now) => ahead(net, trip, now, now + 10) > 3;
/** Until when to look at a vehicle: `last`, or sooner if it comes to a long stop. */
function until(net, trip, now, last) {
  for (let s = now; s < last; s += 5) if (ahead(net, trip, s, s + STAND) < 30) return s + 5;
  return last;
}
const where = (net, trip, now) => net.pointAt(net.shapeOf(trip), net.progress(trip, net.tStart[trip] + now).dist, []);
/** Until when a vehicle can be followed from above: for as long as it drives straight on and in the open. Around a corner, a tower might hide it. */
function clear(net, trip, now) {
  const last = until(net, trip, now, Math.min(now + ALONG, net.tripEnd(trip) - net.tStart[trip] - 8)), [, , , ax, ay] = where(net, trip, now);
  for (let s = now; s < last; s += 5) { const [, , z, bx, by] = where(net, trip, s); if (z < UNDERGROUND || ax * bx + ay * by < 0.7) return s; }
  return last;
}
/** The cameras to see a vehicle through from second `now` to `last`, one after another: [{ view, end }]. `not`: one to begin without, if there is another.
 *  `gets`: how many metres it gets ahead between two seconds. Nobody needs another camera to see it stop. */
function cut(shots, now, last, pass, not, gets) {
  const all = []; let t = now, view;
  const worth = (at) => shots.filter((s) => { const end = Math.min(s.to, last); return s.view !== view && s.from <= at + 3 && end - at >= WORTH && (!view || gets(at, end) > FAR); });
  for (;;) {
    const open = worth(t), shot = (!view && open.find((s) => s.view !== not)) || open[0]; if (!shot) return all;
    ({ view } = shot); const end = Math.min(shot.to, last), next = Math.abs(t + WHILE - pass) < NEAR ? pass + NEAR : t + WHILE; // not just as it reaches the spot
    t = worth(next).length ? Math.min(end, next) : end;
    all.push({ view, end: t });
  }
}
/** The cameras of a ride, with `from` and `to` in seconds from the start of a trip. They are the same for all trips that keep the same times. */
function stretches({ net }, ride, { trip, way }) {
  const start = net.tStart[trip], after = (metres) => net.timeAt(trip, way.dist + metres) - start;
  return (way.shots ??= ride.shots.map(([view, from, to]) => ({ view, from: after(from), to: Math.min(after(to), net.tripEnd(trip) - start - 8) })));
}
/** In how many seconds, but at least `least`, a ride can begin. `before`: the last scene of this ride. */
function coming(world, ride, into, before, least) {
  let soon = Infinity;
  for (const v of passes(world, ride)) {
    if (!world.net.runs(v.trip)) continue;
    const { trip, way, pass, to } = v, now = into(trip), from = Math.min(...stretches(world, ride, v).filter((s) => s.view !== before?.shots[0].view).map((s) => s.from));
    const wait = Math.max(least, Math.max(from, way.pass + NEAR - LONG) + 1 - now); if (wait < soon && wait <= Math.max(pass - NEAR, to - SHORT) - world.net.tStart[trip] - now) soon = wait;
  }
  return soon;
}
/** The vehicle to take a ride with now, the one with the most to see: { trip, shots }. `into`: the second of its trip that one is at. `before`: the last scene of this ride. */
function aboard(world, ride, into, before) {
  const { net } = world; let best, most = 0;
  for (const v of passes(world, ride)) {
    const { trip, way, pass, to } = v, start = net.tStart[trip], now = into(trip); if (now < 0 || now > Math.max(pass - NEAR, to - SHORT) - start || trip === before?.trip || !net.runs(trip)) continue;
    const shots = stretches(world, ride, v); if (!shots.some((s) => s.from <= now && s.to - now >= WORTH) || !leaving(net, trip, now)) continue;
    const found = cut(shots, now, until(net, trip, now, now + LONG), way.pass, before?.shots[0].view, (from, to) => ahead(net, trip, from, to)), end = found.at(-1)?.end;
    if (end - now > most && (now > way.pass || end > way.pass + NEAR)) { best = { trip, shots: found }; most = end - now; }
  }
  return best;
}

/** Decides what comes next, by what was shown last. */
export function programme(world, city) {
  const { net, toLocal } = world, past = []; // the scenes so far, the latest last, each with the time `at` which it was over
  const sights = [{ name: city.name }, ...city.regions.flatMap((r) => Object.entries(r)).filter(([name]) => name !== city.name).map(([name, view]) => ({ name, view }))];
  return {
    /** The next scene at second `t` of the day: { ride, trip, shots }, any other vehicle { trip, shots } or { sight, look }, `look` seconds long, or undefined to stay above the city.
     *  `at`: seconds of watching. The clock is no measure for them, because it can run faster and starts over at 4 am. */
    next(t, timeFor = () => t, at = t) {
      const last = past.at(-1), into = (trip) => timeFor(trip) - net.tStart[trip]; if (last) last.at = at;
      /** How long ago a scene like this was. */
      const ago = (test) => at - (past.findLast(test)?.at ?? -1e6), key = (trip) => net.routes[net.tRoute[trip]].key;
      /** In how many seconds, but at least `least`, a ride can begin that was not seen lately. */
      const soon = (least) => Math.min(...city.rides.map((r) => coming(world, r, into, past.findLast((s) => s.ride === r), Math.max(least, AGAIN - ago((s) => s.ride === r)))));
      /** The ride not seen for the longest time, of several the one on another line, or else the rarest. `again`: even if it was just seen, through another camera. */
      const ride = (again) => {
        const seen = (r) => ago((s) => s.ride === r), line = (r) => ago((s) => s.shots && r.lines.includes(key(s.trip)));
        for (const r of city.rides.filter((r) => again || seen(r) >= AGAIN).sort((a, b) => seen(b) - seen(a) || line(b) - line(a) || passes(world, a).length - passes(world, b).length)) {
          const before = past.findLast((s) => s.ride === r), found = aboard(world, r, into, before); if (found && !(again && found.shots[0].view === before?.shots[0].view)) return { ride: r, ...found, place: toLocal(...r.at) };
        }
      };
      /** The part of the city not seen for the longest time, out of those with enough vehicles. The whole of it is always worth a look. */
      const sight = (again) => {
        const seen = (x) => ago((s) => s.sight === x), moving = net.activeTrips(t, LATE).filter((i) => into(i) >= 0 && timeFor(i) < net.tripEnd(i)).map((i) => where(net, i, into(i)));
        const busy = ({ view }) => { const [x, y] = toLocal(...view.center); return moving.filter((p) => Math.hypot(p[0] - x, p[1] - y) < AROUND * 2 ** (12 - view.zoom)).length >= MANY; };
        const found = sights.filter((x) => (again || seen(x) >= BACK) && (!x.view || busy(x))).sort((a, b) => seen(b) - seen(a))[0], wait = soon(LOOK); return found && { sight: found, look: wait < WAITING ? wait : LOOK };
      };
      /** Any other vehicle, on a line and in a place that have not been in view lately: one on rails before a bus, and then the nearest to the part of the city that was.
       *  If a ride comes along by then, it is left in time for it. */
      const other = () => {
        const enough = soon(BRIEF), near = ([x, y], [a, b]) => Math.hypot(x - a, y - b), middle = toLocal(...(past.findLast((s) => s.sight)?.sight.view ?? city.start).center), lately = past.filter((s) => s.shots && at - s.at < OTHER), lines = new Set(lately.map((s) => key(s.trip)));
        const all = net.activeTrips(t, LATE).filter((i) => into(i) >= 0 && timeFor(i) + BRIEF < net.tripEnd(i) && !lines.has(key(i))).map((i) => ({ trip: i, place: where(net, i, into(i)), road: ROAD.has(net.kind(i)) }));
        for (const { trip, place } of all.sort((a, b) => a.road - b.road || near(a.place, middle) - near(b.place, middle))) {
          if (lately.some((s) => near(s.place, place) < APART) || city.rides.some((r) => r.lines.includes(key(trip)) && near(toLocal(...r.at), place) < SPOT) || !leaving(net, trip, into(trip))) continue;
          const end = Math.min(clear(net, trip, into(trip)), into(trip) + enough); if (end - into(trip) >= BRIEF && ahead(net, trip, into(trip), end) > FAR) return { trip, shots: [{ view: 'above', end }], place };
        }
      };
      const next = (!last?.ride && ride()) || (last?.sight ? other() || sight() : sight() || other()) || ride() || (last?.sight ? ride(true) : sight(true));
      if (next) past.push(next); if (past.length > 60) past.shift(); return next;
    },
  };
}

/** The second of the day at which the next vehicle sets out, or undefined after the last day of a timetable. The list of a day goes on until 7 am of the next. */
export const departure = (net, t) => net.tStart[net.trips[net.lowerBound(t)]];
