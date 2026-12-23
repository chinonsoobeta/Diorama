import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import gtfs from 'gtfs-realtime-bindings';
import { DAY_END, LATE, Network } from '../src/network.js';
import { delaysFromLive, settle } from '../src/live.js';
import { decode, liveProxy, liveRouter } from '../tools/live-proxy.js';
import { DAY } from './day.js';

const load = (c) => { const b = readFileSync(`public/data/${c}.bin`), n = new Network(JSON.parse(readFileSync(`public/data/${c}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); n.setDate(DAY); return n; };
const net = load('vancouver'), length = (i) => net.progress(i, Infinity).dist;
/** What a bus reports at second `t` from `dist` metres along its route. */
const report = (n, trip, dist, time, more) => { const p = n.pointAt(n.shapeOf(trip), dist, []); return { trip: String(n.tId[trip]), lon: p[0], lat: p[1], time, ...more }; };
const read = (n, ...list) => delaysFromLive(n, list, (x, y) => [x, y], (s) => s);
const bus = net.trips.find((i) => net.kind(i) === 'bus' && !net.tTurn[i] && net.tStart[i] > 13 * 3600 && net.tripEnd(i) - net.tStart[i] > 2400 && length(i) > 12000);

test('a bus waiting at its first stop is not early', () => {
  assert.equal(read(net, report(net, bus, 5, net.tStart[bus] - 600)).size, 0);
  assert.ok(Math.abs(read(net, report(net, bus, 5, net.tStart[bus] + 300)).get(bus) - 300) < 60); // but it can leave late
});
test('a bus that stays at its last stop is not getting later and later', () => {
  assert.equal(read(net, report(net, bus, length(bus), net.tripEnd(bus) + 900)).size, 0);
  assert.ok(read(net, report(net, bus, length(bus) - 2000, net.tripEnd(bus) + 900)).get(bus) > 900); // still on the way
});
test('a report whose route is not the route of its trip is left alone', () => {
  const half = [length(bus) / 2, net.timeAt(bus, length(bus) / 2) + 120], mine = net.routes[net.tRoute[bus]].id, other = net.routes.find((r) => r.id !== mine).id;
  assert.equal(read(net, report(net, bus, ...half, { route: other })).size, 0);
  for (const route of [mine, '', undefined]) assert.equal(read(net, report(net, bus, ...half, { route })).size, 1); // some agencies don't say
  const tor = load('toronto'), stand = tor.trips.find((i) => tor.routes[tor.tRoute[i]].id === '501:bus' && tor.tId[i]); // the TTC calls the buses on a streetcar route by the route's own number
  assert.equal(read(tor, report(tor, stand, 3000, tor.timeAt(stand, 3000) + 60, { route: '501' })).size, 1);
});
test('a vehicle most of an hour late is on the road until it arrives', () => {
  const late = 45 * 60, t = net.tripEnd(bus) + late - 300, d = read(net, report(net, bus, net.progress(bus, t - late).dist, t)).get(bus);
  assert.ok(Math.abs(d - late) < 60, String(d)); assert.ok(d < LATE && net.activeTrips(t, LATE).includes(bus));
  assert.ok(net.trips.some((i) => net.tripEnd(i) > DAY_END - late && net.overnight(i) !== undefined)); // also when the day changes meanwhile
});
test('new reports never drive a bus backwards, nor faster than twice its speed', () => {
  for (const [was, is] of [[0, 100], [0, -100], [240, 110], [-60, 90], [30, 31]]) {
    const drawn = new Map([[bus, was]]), start = net.tStart[bus] + 600; let t = start, clock = t - was;
    for (; t < start + 200 && Math.abs(drawn.get(bus) - is) > 0.5; t += 1 / 60) { settle(net, t, drawn, new Map([[bus, is]]), 1 / 60); const next = t + 1 / 60 - drawn.get(bus); assert.ok(next >= clock - 1e-9 && next - clock <= 2 / 60 + 1e-9, `${was} to ${is}`); clock = next; }
    assert.ok(t - start < Math.abs(is - was) + 20, `${was} to ${is} took ${t - start} s`);
  }
});
test('a train is put right at its stops, and on the way so gently that nobody aboard is shaken', () => {
  const ion = load('waterloo'), trip = ion.trips.find((i) => ion.kind(i) === 'lrt' && !ion.tTurn[i] && ion.tStart[i] > 12 * 3600), dt = 1 / 30, start = ion.tStart[trip] + 400;
  for (const [is, soon] of [[100, 200], [-100, 500], [230, 330], [-230, 1000]]) {
    const drawn = new Map([[trip, 0]]); let t = start, speed = null;
    for (; Math.abs(drawn.get(trip) - is) > 1; t += dt) {
      const clock = t - drawn.get(trip), stands = ion.stands(trip, clock), { dist } = ion.progress(trip, clock); settle(ion, t, drawn, new Map([[trip, is]]), dt);
      const next = t + dt - drawn.get(trip), pace = (next - clock) / dt, now = (ion.progress(trip, next).dist - dist) / dt, at = `${is} s, after ${(t - start).toFixed(1)} s`;
      assert.ok(stands ? pace > -1e-9 && pace < 2 + 1e-9 : pace > 0.75 - 1e-9 && pace < 1.25 + 1e-9, `pace ${pace}, ${at}`);
      assert.ok(speed === null || Math.abs(now - speed) / dt < 2, `${(Math.abs(now - speed) / dt).toFixed(2)} m/s², ${at}`); speed = now;
      assert.ok(t - start < soon, `not right yet, ${at}`);
    }
  }
  const far = new Map([[trip, 0]]); settle(ion, start, far, new Map([[trip, 250]]), dt); assert.equal(far.get(trip), 250); // more than four minutes: at once
});
test('vehicles are put right at once when the first reports arrive, or when they are far off', () => {
  const [a, b, c] = net.trips.filter((i) => net.kind(i) === 'bus').slice(-3), t = net.tStart[a], go = (drawn, ...reported) => settle(net, t, drawn, new Map(reported), 1 / 60);
  const drawn = new Map(); go(drawn, [a, 100], [b, -700]); assert.deepEqual([...drawn], [[a, 100], [b, -700]]);
  go(drawn, [a, 400], [b, -700], [c, 90]); assert.equal(drawn.get(a), 400); assert.ok(drawn.get(c) > 0 && drawn.get(c) < 1); // one that was on time until now
  for (let i = 0; i < 60 * 120; i++) go(drawn, [b, -700]); assert.deepEqual([...drawn.keys()], [b]); // without reports, back to the timetable
});

const F = gtfs.transit_realtime.FeedMessage, feed = (at, sent = 2e9) => F.encode(F.create({ header: { gtfsRealtimeVersion: '2.0', timestamp: sent }, entity: [{ id: '1', vehicle: { trip: { tripId: '42' }, position: { latitude: 49.25, longitude: -123 }, timestamp: at } }] })).finish();
test('no vehicle reports from the future', () => { assert.equal(decode(feed(2e9 + 600), 0, 2e12)[0].time, 2e9); assert.equal(decode(feed(2e9 - 60), 0, 2e12)[0].time, 2e9 - 60); assert.equal(decode(feed(2e9 - 700), 0, 2e12).length, 0); });
test('a feed that was left behind counts as one that failed', async () => {
  for (const days of [-1.1, 1.1]) assert.throws(() => decode(feed(2e9), 0, 2e12 + days * 864e5)); assert.equal(decode(feed(2e9), 0, 2e12 + 0.9 * 864e5).length, 1);
  const say = async (now) => { let body; await liveProxy([{ url: 'x' }], async () => new Response(feed(2e9)), () => now)({}, { setHeader() {}, end(b) { body = JSON.parse(b); } }); return body.status; };
  assert.deepEqual([await say(2e12), await say(2e12 + 2 * 864e5)], ['ok', 'error']);
});
test('a page that waits as long as it is told gets news every time, every 90 seconds', async () => {
  let clock = 0, down = false; const asked = [], h = liveProxy([{ url: 'x' }], async () => { asked.push(clock / 1000); clock += 400; if (down) throw new Error('down'); return new Response(feed(2e9)); }, () => 2e12 + clock);
  const ask = () => new Promise((r) => h({}, { setHeader() {}, end: (b) => r(JSON.parse(b)) }));
  for (let next = 0; clock < 600_000; clock += 5000) if (clock >= next) { down = asked.length === 3; next = clock + (await ask()).wait; }
  assert.ok(asked.length >= 6 && asked.every((t, i) => !i || (t - asked[i - 1] >= 90 && t - asked[i - 1] < 96)), asked.join());
});
test('only this site’s own pages may ask for reports, and without a key Vancouver’s are missing like any others', async () => {
  const ask = async (method, from, url = '/vancouver') => { const res = { setHeader() {}, end(b) { this.body = b; } }; await liveRouter()({ method, url, headers: from ? { 'sec-fetch-site': from } : {} }, res); return [res.statusCode ?? 200, res.body]; };
  assert.deepEqual({ ...JSON.parse((await ask('GET', 'same-origin'))[1]), wait: 0 }, { status: 'error', vehicles: [], wait: 0 }); assert.equal((await ask('GET'))[0], 200);
  for (const [m, from] of [['GET', 'cross-site'], ['GET', 'same-site'], ['POST', 'same-origin']]) assert.deepEqual(await ask(m, from), [403, '{}']);
  assert.equal((await ask('GET', 'same-origin', '/constructor'))[0], 404);
});
