import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CITIES, tagRoutes } from '../src/cities.js';
import { DAY_END, DAY_START, Network, UNDERGROUND, plane, shift } from '../src/network.js';
import { LONG, LOOK, chance, departure, programme } from '../src/rides.js';
import { DAY as WEEKDAY, SUNDAY } from './day.js';

const load = (c) => { const b = readFileSync(`public/data/${c}.bin`), net = new Network(JSON.parse(readFileSync(`public/data/${c}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); tagRoutes(net, CITIES[c]); return { net, ...plane(net.origin) }; };
const worlds = {}, world = (c) => (worlds[c] ??= load(c));
const underway = ({ net }, trip, t) => t >= net.tStart[trip] && t < net.tripEnd(trip);

for (const [key, city] of Object.entries(CITIES)) {
  test(`${key}: three or four rides to try, each on lines that exist`, () => {
    const lines = new Set(world(key).net.routes.map((r) => r.key));
    assert.ok(city.rides.length === 3 || city.rides.length === 4);
    assert.equal(new Set(city.rides.map((r) => r.key)).size, city.rides.length);
    for (const ride of city.rides) { assert.match(ride.key, /^[a-z-]+$/); for (const line of ride.lines) assert.ok(lines.has(line), `${ride.key}: ${line}`); }
  });
  test(`${key}: every ride runs from morning to evening, and comes back the next morning`, () => {
    const w = world(key), { net } = w; net.setDate(WEEKDAY);
    for (const ride of city.rides) {
      for (let t = 8 * 3600; t < 19 * 3600; t += 600) {
        const c = chance(w, ride, WEEKDAY, t); assert.equal(c.ended, undefined); assert.equal(c.day, WEEKDAY, `${ride.key} at ${t}`); assert.ok(net.runs(c.trip));
        assert.ok(underway(w, c.trip, c.t ?? t), `${ride.key} at ${t}: that trip is not under way`); if (c.t !== null) assert.ok(c.t > t + 60 || !underway(w, c.trip, t), `${ride.key} at ${t}: no need to wait`);
      }
      const night = chance(w, ride, WEEKDAY, DAY_END - 120); if (night.t !== null && night.day !== WEEKDAY) assert.equal(night.day, shift(WEEKDAY, 1), ride.key);
    }
  });
  test(`${key}: after the last day of its timetable, a ride goes back to that day`, () => {
    const w = world(key), { net } = w, last = net.days.at(-1); net.setDate(last);
    for (const ride of city.rides) {
      const c = chance(w, ride, last, DAY_END - 1); assert.ok(c.ended, ride.key); assert.ok(c.day <= last); assert.ok(c.t >= DAY_START && c.t < DAY_END);
      assert.ok(net.runs(c.trip, net.servicesOn(c.day))); assert.ok(underway(w, c.trip, c.t));
    }
  });
}

test('a ride that only goes one way leaves out the vehicles going the other way', () => {
  const w = world('vancouver'), { net } = w, ride = CITIES.vancouver.rides.find((r) => r.key === 'seabus'), names = new Set(); net.setDate(WEEKDAY);
  for (let t = 8 * 3600; t < 19 * 3600; t += 300) names.add(net.stops[net.stopsOf(chance(w, ride, WEEKDAY, t).trip).at(-1).stop][0]);
  assert.deepEqual([...names].map((n) => /Waterfront/.test(n)), [true]);
});

test('the next ride is the earliest one, and a late vehicle still counts as there', () => {
  const w = world('ottawa'), { net } = w, ride = CITIES.ottawa.rides.find((r) => r.key === 'airport'), found = []; net.setDate(WEEKDAY);
  for (let t = 10 * 3600; t < 12 * 3600; t += 20) { const c = chance(w, ride, WEEKDAY, t); if (c.t !== null) found.push([t, c.t, c.trip]); }
  assert.ok(found.length > 50); for (const [t, at, trip] of found) for (const [u, later, other] of found) if (u > t && u < at) assert.deepEqual([later, other], [at, trip]); // it stays the same one until it comes
  const [t, at, trip] = found[0]; assert.equal(chance(w, ride, WEEKDAY, at).trip, trip); assert.equal(chance(w, ride, WEEKDAY, at).t, null);
  assert.notEqual(chance(w, ride, WEEKDAY, at + 900, (other) => (other === trip ? at : at + 900)).trip, undefined);
  assert.equal(chance(w, ride, WEEKDAY, t + 30, (other) => (other === trip ? at : t + 30)).trip, trip); // early or late, what counts is where it is
});

/** What cinematic mode shows from second `t` to `end`, one scene after another, as cinema.js carries it out: { ...scene, from, to }. */
function watch(w, city, t, end) {
  const plan = programme(w, city), log = []; let next = plan.next(t);
  while (t < end) {
    const { trip, shots } = next, from = t; let then;
    if (shots) { t = w.net.tStart[trip] + shots.at(-1).end; then = plan.next(t); } else for (t += next.look; !(then = plan.next(t)) && t < end; t++);
    log.push({ ...next, from, to: t }); next = then;
  }
  return log;
}
const DAYTIME = [9 * 3600, 15 * 3600], NIGHT = [25 * 3600, 28 * 3600];
/** How long before a scene the last one was that `same` finds, in seconds. */
const since = (log, i, same) => log[i].from - (log.slice(0, i).findLast((l) => same(l, log[i]))?.to ?? -Infinity);

for (const [key, city] of Object.entries(CITIES)) {
  test(`${key}: a ride has cameras, and one of them is there at its spot`, () => {
    for (const ride of city.rides) {
      assert.ok(ride.shots.length, ride.key); for (const [view, from, to] of ride.shots) { assert.ok(['driver', 'street', 'above'].includes(view), `${ride.key}: ${view}`); assert.ok(from < to, `${ride.key}: from ${from} to ${to}`); }
      assert.ok(ride.shots.some(([, from, to]) => from < 0 && to > 0), `${ride.key}: nobody would see its spot`);
    }
  });
  test(`${key}: cinematic mode shows every ride, each only where its cameras can see`, () => {
    const w = world(key), { net } = w; net.setDate(WEEKDAY); const log = watch(w, city, ...DAYTIME);
    for (const { ride, trip, shots, from, to } of log.filter((l) => l.ride)) {
      assert.ok(net.runs(trip) && underway(w, trip, from) && underway(w, trip, to), ride.key); assert.ok(to - from >= 25 && to - from <= LONG, `${ride.key} for ${to - from} seconds`);
      const metres = (s) => net.progress(trip, s).dist, { dist: spot } = net.project(net.shapeOf(trip), ...w.toLocal(...ride.at)); let at = from, before;
      for (const { view, end } of shots) {
        const till = net.tStart[trip] + end; assert.notEqual(view, before, 'a change of camera, but not of view'); assert.ok(till - at >= 25, `${ride.key}: ${view} for ${till - at} seconds`);
        assert.ok(ride.shots.some(([v, a, b]) => v === view && metres(at + 3) >= spot + a - 1 && metres(till) <= spot + b + 1), `${ride.key}: ${view} from ${metres(at) - spot} to ${metres(till) - spot}`); at = till; before = view;
      }
      let still = 0; for (let s = from; s < to; s++) { still = metres(s + 1) - metres(s) < 0.1 ? still + 1 : 0; assert.ok(still < 40, `${ride.key}: stands for too long`); }
    }
    for (const ride of city.rides) assert.ok(log.filter((l) => l.ride === ride).length > 3, ride.key);
  });
  test(`${key}: cinematic mode doesn't show the same again and again`, () => {
    const w = world(key); w.net.setDate(WEEKDAY); const log = watch(w, city, ...DAYTIME);
    log.forEach((l, i) => {
      if (l.sight) assert.ok(since(log, i, (a) => a.sight === l.sight) >= 300, `${l.sight.name} at ${l.from}`);
      if (l.ride) assert.ok(since(log, i, (a) => a.ride === l.ride) >= 480, `${l.ride.key} at ${l.from}`);
    });
  });
  test(`${key}: whatever else cinematic mode follows is really there, in the open, on its way and on a line not just seen`, () => {
    const w = world(key), { net } = w, line = (l) => l.trip !== undefined && net.routes[net.tRoute[l.trip]].key;
    for (const day of [WEEKDAY, SUNDAY]) for (const hours of [DAYTIME, NIGHT]) {
      net.setDate(day); const log = watch(w, city, ...hours);
      log.forEach((l, i) => {
        const { trip, shots, from, to } = l, what = `${line(l)} on ${day} at ${from}`; if (!shots || l.ride) return;
        assert.ok(net.runs(trip) && underway(w, trip, from) && underway(w, trip, to), what); assert.ok(to - from > 39.9 && to - from < 60.1, `${what} for ${to - from} seconds`); assert.deepEqual(shots.map((s) => s.view), ['above']);
        assert.ok(since(log, i, (a) => line(a) === line(l)) >= 600, `${what} is back`); assert.ok(net.progress(trip, to).dist - net.progress(trip, from).dist > 200, `${what} hardly moves`);
        for (let s = from; s < to; s += 5) assert.ok(net.pointAt(net.shapeOf(trip), net.progress(trip, s).dist, [])[2] >= UNDERGROUND, `${what} is in a tunnel`);
      });
    }
  });
  test(`${key}: the next departure is a real one, and after the last day there is none`, () => {
    const { net } = world(key), last = net.days.at(-1);
    for (const day of [WEEKDAY, SUNDAY, last]) {
      net.setDate(day);
      for (let t = DAY_START; t < DAY_END; t += 600) {
        const next = departure(net, t); if (next === undefined) { assert.equal(day, last); continue; }
        assert.ok(next >= t); assert.equal(net.activeTrips(next + 1).length > 0, true); if (!net.activeTrips(t).length) for (let s = t; s < next; s += 60) assert.equal(net.activeTrips(s).length, 0, `something moves on ${day} at ${s}`);
      }
    }
  });
}
test('cinematic mode follows what runs at night instead of waiting for the first ride', () => {
  const w = world('toronto'), [t, end] = [4 * 3600, 4 * 3600 + 1200]; w.net.setDate(shift(WEEKDAY, 1));
  const log = watch(w, CITIES.toronto, t, end), above = log.filter((l) => l.sight).reduce((sum, l) => sum + l.to - l.from, 0);
  assert.ok(above < 600, `${above} seconds above the city`); assert.ok(new Set(log.flatMap((l) => (l.shots ? [w.net.tRoute[l.trip]] : []))).size > 8);
});
test('cinematic mode stays above the city while nothing runs', () => {
  const w = world('calgary'), [t, noon] = [27 * 3600, 12 * 3600]; w.net.setDate(WEEKDAY); // 3 am
  const plan = programme(w, CITIES.calgary), first = plan.next(t); assert.equal(first.sight.name, 'Calgary'); for (let s = 1; s < 1800; s++) assert.equal(plan.next(t + s), undefined);
  assert.ok(programme(w, CITIES.calgary).next(noon, () => t).sight); // it goes by where the vehicles are, not by the clock alone
});
