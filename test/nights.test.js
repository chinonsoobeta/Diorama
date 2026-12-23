import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DAY_END, DAY_START, Network, shift } from '../src/network.js';
import { delaysFromLive } from '../src/live.js';
import { DAY } from './day.js';

// The service day changes at 4 am, while night buses are still out and the first trains are already moving.
const load = (c) => { const b = readFileSync(`public/data/${c}.bin`); return new Network(JSON.parse(readFileSync(`public/data/${c}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const where = (n, t) => n.activeTrips(t).map((i) => [n.tRoute[i], n.shapeOf(i), Math.round(n.progress(i, t).dist)].join()).sort();

const AT_4 = { vancouver: 20, calgary: 5, edmonton: 0, waterloo: 0, toronto: 150, ottawa: 8, montreal: 50 }; // at least so many roll over into the next day; in two cities nothing ever does
for (const [c, some] of Object.entries(AT_4)) test(`${c}: the same vehicles are out before and after 4 am, in the same places`, () => {
  const n = load(c); n.setDate(DAY); const before = where(n, DAY_END), rode = n.activeTrips(DAY_END).filter((i) => n.tripEnd(i) > DAY_END + 60), on = rode.map((i) => n.overnight(i));
  n.setDate(shift(DAY, 1)); assert.deepEqual(where(n, DAY_START), before);
  on.forEach((i, k) => { assert.ok(n.runs(i)); assert.equal(n.tStart[i], n.tStart[rode[k]] - 86400); assert.equal(n.tId[i], n.tId[rode[k]]); });
  assert.ok(on.length >= some, `${on.length} vehicles at 4 am`); if (!some) for (const day of n.days) { n.setDate(day); assert.ok(n.activeTrips(DAY_END).every((i) => n.tripEnd(i) === DAY_END), day); }
});
test('the first day of the data knows about the night before', () => { for (const c of ['toronto', 'montreal']) { const n = load(c); n.setDate(n.days[0]); assert.ok(n.trips.filter((i) => n.tTurn[i] === 1).length > 50, c); assert.ok(!Object.keys(n.dates).includes(shift(n.days[0], -1))); } });
test('late at night, the first departures of the morning are listed', () => {
  const n = load('vancouver'); n.setDate(DAY); const stops = new Set(n.stops.flatMap((s, i) => (/^Metrotown Station/.test(s[0]) ? [i] : [])));
  const found = n.departures(stops, 27 * 3600).filter((d) => n.kind(d.trip) === 'skytrain'); assert.ok(found.length > 5); assert.ok(found[0].time > 28.9 * 3600 && found[0].time < 29.5 * 3600, String(found[0].time / 3600)); // about 5:20 am
  assert.equal(n.overnight(n.trips.find((i) => n.tStart[i] > 12 * 3600)), undefined); // long finished
});
test("at 4:10 am, a report about one of yesterday's buses corrects that bus", () => {
  const n = load('toronto'); n.setDate(DAY); const t = DAY_START + 600, trip = n.activeTrips(t).find((i) => n.tTurn[i] === 1 && n.tId[i] && n.kind(i) === 'bus' && t - 300 - n.tStart[i] > 600 && n.tripEnd(i) - t > 900);
  const p = n.pointAt(n.shapeOf(trip), n.progress(trip, t - 300).dist, []), d = delaysFromLive(n, [{ trip: String(n.tId[trip]), lon: p[0], lat: p[1], time: t }], (a, b) => [a, b], (s) => s);
  assert.deepEqual([...d.keys()], [trip]); assert.ok(Math.abs(d.get(trip) - 300) < 20, String(d.get(trip)));
});
