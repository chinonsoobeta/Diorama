import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import gtfs from 'gtfs-realtime-bindings';
import { AHEAD, Network, ROAD } from '../src/network.js';
import { delaysFromLive } from '../src/live.js';
import { CITIES, stationsOf, tagRoutes } from '../src/cities.js';
import { liveProxy } from '../tools/live-proxy.js';
import { DAY } from './day.js';

const bin = readFileSync('public/data/vancouver.bin');
const net = new Network(JSON.parse(readFileSync('public/data/vancouver.json')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
net.setDate(DAY);
/** The stops of a trip, and a moment at which the vehicle is there: a bus at the published second, a train some time in that minute. */
const calls = (n, i) => n.stopsOf(i).map(({ stop, time }, k) => ({ stop, time: ROAD.has(n.kind(i)) ? time : Math.max(time - (time % 60), n.timeAt(i, n.patDist[n.patOff[n.profPat[n.tProf[i]]] + k])) }));

test('weekday has the trips the feed lists', () => assert.equal(net.trips.filter((i) => !net.tTurn[i]).length, 25579));
test('5 pm is busier than 5 am, and SkyTrain runs at both', () => {
  const am = net.activeTrips(5.5 * 3600), pm = net.activeTrips(17 * 3600);
  assert.ok(pm.length > 3 * am.length);
  for (const l of [am, pm]) assert.ok(l.some((t) => net.kind(t) === 'skytrain'));
});
test('vehicles never move backwards and finish at the last stop', () => {
  for (let i = 0; i < net.trips.length; i += 97) {
    const t = net.trips[i]; let last = -1;
    for (let s = net.tStart[t]; s <= net.tripEnd(t); s += 20) { const d = net.progress(t, s).dist; assert.ok(d >= last - 0.01); last = d; }
    const stops = net.patOff[net.profPat[net.tProf[t]] + 1];
    assert.equal(net.progress(t, net.tripEnd(t)).dist, net.patDist[stops - 1]);
  }
});
test('vehicles are at their stops at stop times', () => {
  const far = [];
  for (let i = 0; i < net.trips.length; i += 41) {
    const t = net.trips[i];
    for (const { stop, time } of calls(net, t)) {
      const p = net.pointAt(net.shapeOf(t), net.progress(t, time).dist, []), s = net.stops[stop];
      far.push(Math.hypot(p[0] - s[1], p[1] - s[2]));
    }
  }
  far.sort((a, b) => a - b);
  assert.ok(far[Math.floor(far.length * 0.95)] < 60, `95% within ${far[Math.floor(far.length * 0.95)]} m`);
});
test('downtown Expo Line is underground and Metrotown is elevated', () => {
  const t = net.trips.find((i) => net.routes[net.tRoute[i]].name === 'Expo Line' && net.stopsOf(i).length === 20);
  const z = (name) => { const s = calls(net, t).find((x) => net.stops[x.stop][0].startsWith(name)); return net.pointAt(net.shapeOf(t), net.progress(t, s.time).dist, [])[2]; };
  assert.ok(z('Granville') < -8); assert.ok(z('Metrotown') > 5);
});
test('a bus reported where it was due 4 minutes ago is 4 minutes late', () => {
  const now = 13 * 3600, trip = net.activeTrips(now - 240).find((t) => net.kind(t) === 'bus' && now - 240 - net.tStart[t] > 600 && net.tripEnd(t) - now > 900);
  const p = net.pointAt(net.shapeOf(trip), net.progress(trip, now - 240).dist, []);
  const d = delaysFromLive(net, [{ trip: String(net.tId[trip]), lon: p[0], lat: p[1], time: now }, { trip: 'x', lon: 0, lat: 0, time: now }], (a, b) => [a, b], (s) => s);
  assert.equal(d.size, 1); assert.ok(Math.abs(d.get(trip) - 240) < 15, String(d.get(trip)));
});
test('live proxy decodes, limits requests and never leaks the key', async () => {
  const F = gtfs.transit_realtime.FeedMessage;
  const bytes = F.encode(F.create({ header: { gtfsRealtimeVersion: '2.0', timestamp: 100 }, entity: [{ id: '1', vehicle: { trip: { tripId: '42' }, position: { latitude: 49.25, longitude: -123 }, timestamp: 99 } }] })).finish();
  let calls = 0, clock = 0, fail = false;
  const h = liveProxy([{ url: 'https://example.test/?apikey=SECRET' }], async (u) => { calls++; if (fail) throw new Error(u); return new Response(bytes); }, () => clock);
  const ask = () => new Promise((r) => h({}, { setHeader() {}, end: (b) => r(b) }));
  const [a] = await Promise.all([ask(), ask()]);
  assert.equal(JSON.parse(a).vehicles[0].trip, '42'); assert.equal(calls, 1);
  clock = 91_000; fail = true; const e = await ask();
  assert.equal(JSON.parse(e).status, 'error'); assert.equal(JSON.parse(e).vehicles.length, 1); assert.ok(!e.includes('SECRET'));
  await ask(); assert.equal(calls, 2);
});

const DURHAM = '1180__201039_Timetable_-_2026-12_HOLIDAY_WEEK'; // a trip in Durham's timetable
test('one agency\'s live feed failing leaves the others, and agencies\' trip ids stay apart', async () => {
  const F = gtfs.transit_realtime.FeedMessage;
  const feed = (tripId) => F.encode(F.create({ header: { gtfsRealtimeVersion: '2.0', timestamp: 100 }, entity: [{ id: '1', vehicle: { trip: { tripId }, position: { latitude: 43.7, longitude: -79 }, timestamp: 99 } }] })).finish();
  const h = liveProxy([{ url: 'a' }, { url: 'b', shift: 1_000_000_000 }, { url: 'c', shift: 1_500_000_000 }, { url: 'd' }], async (u) => { if (u === 'd') throw new Error('down'); return new Response(feed(u === 'c' ? DURHAM : '42')); }, () => 0);
  const r = JSON.parse(await new Promise((ok) => h({}, { setHeader() {}, end: ok })));
  assert.equal(r.status, 'ok'); assert.deepEqual(r.vehicles.slice(0, 2).map((v) => v.trip), ['42', '1000000042']);
  const n = load('toronto'); // the page's timetable uses the same numbers for Durham's text ids
  assert.equal(n.kind(n.tripIndex.get(Number(r.vehicles[2].trip))), 'durham');
});

const mb = readFileSync('public/data/montreal.bin');
const mtl = new Network(JSON.parse(readFileSync('public/data/montreal.json')), mb.buffer.slice(mb.byteOffset, mb.byteOffset + mb.length));
mtl.setDate(DAY);
test('every route in both cities has a display mode', () => {
  for (const [n, c] of [[net, CITIES.vancouver], [mtl, CITIES.montreal]]) { tagRoutes(n, c); assert.ok(n.routes.every((r) => r.mode)); }
});
test('Montréal runs all four métro lines, the REM, exo and every bus agency at 5 pm', () => {
  assert.deepEqual([...new Set(mtl.activeTrips(17 * 3600).map((t) => mtl.routes[mtl.tRoute[t]].mode.key))].sort(), ['blue', 'bus', 'exo', 'green', 'laval', 'longueuil', 'orange', 'rapid', 'rem', 'yellow']);
});
test('Montréal vehicles are at their stops at stop times, and never reverse', () => {
  const far = { metro: [], rem: [], exo: [], bus: [], rapid: [], laval: [], longueuil: [] };
  for (let i = 0; i < mtl.trips.length; i += 23) {
    const t = mtl.trips[i]; let last = -1;
    for (const { stop, time } of calls(mtl, t)) {
      const d = mtl.progress(t, time).dist, p = mtl.pointAt(mtl.shapeOf(t), d, []), s = mtl.stops[stop];
      assert.ok(d >= last - 0.01); last = d; far[mtl.kind(t)].push(Math.hypot(p[0] - s[1], p[1] - s[2]));
    }
  }
  for (const [k, l] of Object.entries(far)) { l.sort((a, b) => a - b); const p95 = l[Math.floor(l.length * 0.95)]; assert.ok(p95 < 75, `${k} ${l.length} p95 ${p95} m`); }
});
test('the métro is underground throughout', () => {
  for (const t of mtl.trips.filter((t) => mtl.kind(t) === 'metro').slice(0, 400)) for (const { time } of calls(mtl, t)) assert.ok(mtl.pointAt(mtl.shapeOf(t), mtl.progress(t, time).dist, [])[2] < -8);
});

const load = (c) => { const b = readFileSync(`public/data/${c}.bin`), n = new Network(JSON.parse(readFileSync(`public/data/${c}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); n.setDate(DAY); tagRoutes(n, CITIES[c]); return n; };
for (const c of ['toronto', 'calgary', 'edmonton', 'ottawa', 'waterloo']) test(`${c}: every mode runs around 5 pm, near its stops, with readable names`, () => {
  const n = load(c), city = CITIES[c], far = {};
  assert.ok(n.routes.every((r) => r.mode));
  assert.deepEqual([...new Set([16.75, 17, 17.25].flatMap((h) => n.activeTrips(h * 3600)).map((t) => n.routes[n.tRoute[t]].mode.key))].sort(), city.modes.map((m) => m.key).sort());
  for (let i = 0; i < n.trips.length; i++) {
    const t = n.trips[i], r = n.routes[n.tRoute[t]]; let last = -1; if (i % 61 && ROAD.has(r.kind)) continue; // every train, and some of the buses
    assert.ok(city.head(n.heads[n.tHead[t]], r).trim());
    for (const { stop, time } of calls(n, t)) {
      const d = n.progress(t, time).dist, p = n.pointAt(n.shapeOf(t), d, []), s = n.stops[stop];
      assert.ok(d >= last - 0.01); last = d; (far[r.mode.key] ??= []).push(Math.hypot(p[0] - s[1], p[1] - s[2]));
      assert.ok(city.stop(s).trim());
    }
  }
  for (const [k, l] of Object.entries(far)) { l.sort((a, b) => a - b); const p95 = l[Math.floor(l.length * 0.95)]; assert.ok(p95 < (k === 'go' ? 160 : 120), `${k}: 95% within ${Math.round(p95)} m`); } // GO gives the place of a station's building, not its platforms
});

// --- how trains move ---
const TOP = { skytrain: 80, metro: 72, subway: 75, rem: 100, lrt: 80, streetcar: 50, wce: 113, exo: 121, go: 150, up: 145, seabus: 21 }; // km/h in service
const SHORT = { line2: [0.034, 89, 10], streetcar: [0.006, 61, 35] }; // where the published seconds leave no time for that: for which part of the way from stop to stop, how fast it is then, and how many seconds it may still be late
for (const c of Object.keys(CITIES)) test(`${c}: trains keep to their usual speed, start and stop gently, and stand at every stop in the minute of the timetable`, () => {
  const n = load(c), often = new Map(), all = {}, over = {}, step = 0.5;
  for (const i of n.trips) if (!n.tTurn[i] && !ROAD.has(n.kind(i))) often.set(n.tProf[i], [i, (often.get(n.tProf[i])?.[1] ?? 0) + 1]);
  for (const [i, trips] of often.values()) {
    const kind = n.kind(i), line = n.routes[n.tRoute[i]].mode.key, stops = n.stopsOf(i), at = (k) => n.patDist[n.patOff[n.profPat[n.tProf[i]]] + k]; let left = n.timeAt(i, at(0) + 1e-9);
    assert.ok(left - stops[0].time < 45.1); // it can stand at its first stop too
    for (let k = 1; k < stops.length; k++) {
      const here = `${c} ${line} ${n.tId[i]} at ${n.stops[stops[k].stop][0]}`, come = n.timeAt(i, at(k)), end = k === stops.length - 1, go = end ? n.tripEnd(i) : n.timeAt(i, at(k) + 1e-9), minute = stops[k].time - (stops[k].time % 60);
      assert.ok(come < minute + 60 + (SHORT[line]?.[2] ?? 0) && go >= minute && (end || kind === 'streetcar' || (go - come > 9 && go - come < 45.1)), `${here}: from ${come - minute} to ${go - minute}`);
      let top = 0, gain = 0, was = 0;
      for (let t = left; t < come + step; t += step) {
        const d = n.progress(i, t).dist, v = (n.progress(i, t + step).dist - d) / step; assert.ok(v >= 0, `${here}: backwards`);
        if (t > left && t < come) assert.ok(Math.abs(n.timeAt(i, d) - t) < 1e-3, `${here}: ${n.timeAt(i, d)} is not ${t}`); top = Math.max(top, v * 3.6); gain = Math.max(gain, Math.abs(v - was) / step); was = v;
      }
      all[line] = (all[line] ?? 0) + trips; if (top > TOP[kind] * 1.01 || gain > 1.35) { over[line] = (over[line] ?? 0) + trips; assert.ok(top < (SHORT[line]?.[1] ?? 0), `${here}: ${top} km/h, ${gain} m/s²`); } left = go;
    }
  }
  for (const line in over) assert.ok(over[line] / all[line] < SHORT[line][0], `${line}: ${over[line]} of ${all[line]}`);
});
test('a train that comes in later in its last minute is on the road until then', () => {
  const late = net.trips.filter((i) => net.tripEnd(i) > net.due(i)); assert.ok(late.length > 500);
  for (const i of late) { const end = net.tripEnd(i), due = net.due(i), on = (t) => net.activeTrips(t).includes(i); assert.equal(Math.floor(end / 60), Math.floor(due / 60)); if (i % 50 === 0) assert.deepEqual([due, end - 1, end].map(on), [true, true, false]); }
});

// --- departures ---
const hm = (t) => `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}`, stopNo = (n, code) => n.stops.findIndex((s) => s[4] === String(code));
test('a bus that comes by twice is listed twice', () => {
  const s = stopNo(net, 54370), trip = net.tripIndex.get(15514058), listed = (t) => net.departures(new Set([s]), t).filter((d) => d.trip === trip).map((d) => hm(d.time));
  assert.deepEqual(listed(8 * 3600), ['8:04', '8:13']); assert.deepEqual(listed(8.2 * 3600), ['8:13']);
});
test('departures are all those of the next three hours, and no others', () => {
  const place = (n, name) => new Set(n.stops.flatMap((s, i) => (s[0].startsWith(name) ? [i] : []))), tor = load('toronto');
  for (const [n, stops, t] of [[net, new Set([stopNo(net, 58554)]), 4 * 3600], [net, place(net, 'Metrotown Station'), 17 * 3600], [net, new Set([stopNo(net, 54370)]), 7 * 3600], [tor, new Set([stopNo(tor, 14956)]), 22.33 * 3600], [tor, place(tor, 'Union Station'), 26 * 3600]]) {
    const all = []; assert.ok(stops.size && !stops.has(-1));
    for (const trip of n.trips) { const calls = n.stopsOf(trip); calls.forEach((c, k) => { if (k < calls.length - 1 && stops.has(c.stop) && !stops.has(calls[k + 1].stop) && c.time >= t && c.time <= t + AHEAD) all.push(c.time); }); }
    assert.deepEqual(n.departures(stops, t).map((d) => d.time), all.sort((a, b) => a - b));
  }
});
test('no vehicle leaps from one stop to another', () => {
  for (const c of Object.keys(CITIES)) {
    const n = c === 'vancouver' ? net : c === 'montreal' ? mtl : load(c); let leaps = 0;
    for (let p = 0; p < n.profPat.length; p++) { const a = n.profOff[p], base = n.patOff[n.profPat[p]]; for (let k = 1; k < n.profOff[p + 1] - a; k++) if (n.profTime[a + k] === n.profTime[a + k - 1] && n.patDist[base + k] - n.patDist[base + k - 1] > 40) leaps++; }
    assert.equal(leaps, 0, c);
  }
});
test('Toronto’s two Eglintons and two Mount Pleasants stay apart, and platforms stay together', () => {
  const together = {};
  for (const c of Object.keys(CITIES)) {
    const n = c === 'vancouver' ? net : c === 'montreal' ? mtl : load(c), rail = new Map();
    for (const i of n.trips) if (!ROAD.has(n.kind(i)) && n.kind(i) !== 'streetcar') for (const { stop } of n.stopsOf(i)) rail.set(stop, (rail.get(stop) ?? new Set()).add(n.routes[n.tRoute[i]].mode.key));
    const found = [...stationsOf(n, CITIES[c], rail).entries()], names = found.map(([, s]) => s.name); together[c] = found;
    assert.deepEqual([...new Set(names.filter((x, i) => names.indexOf(x) !== i))].sort(), c === 'toronto' ? ['Eglinton', 'Mount Pleasant'] : [], c);
    for (const [key, s] of found) for (const i of s.stops) assert.ok(Math.hypot(n.stops[i][1] - s.x, n.stops[i][2] - s.y) < 1000, `${c}: ${key}`);
  }
  const lines = (name) => together.toronto.filter(([, s]) => s.name === name).map(([, s]) => [...s.modes].sort().join()).sort();
  assert.equal(lines('Eglinton').length, 2); assert.ok(lines('Eglinton').includes('go')); assert.ok(lines('Mount Pleasant').includes('go'));
});
