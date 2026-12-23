import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CITIES } from '../src/cities.js';
import { DAY_END, DAY_START, Network, shift } from '../src/network.js';
import { DAY } from './day.js';

const load = (c) => { const b = readFileSync(`public/data/${c}.bin`); return new Network(JSON.parse(readFileSync(`public/data/${c}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const SMALL = /^exo_/; // some of exo's bus sectors do not run every day
for (const [key, city] of Object.entries(CITIES)) {
  const net = load(key);
  test(`${key}: every agency runs every day, except those whose timetable is said to end sooner`, () => {
    net.days.forEach((day, i) => assert.ok(!i || day === shift(net.days[i - 1], 1), `a gap before ${day}`));
    const agency = net.routes.map((r) => (r.id.includes(':') ? r.id.split(':')[0] : '')), of = new Map(); // service -> the agencies with trips on it
    net.tSvc.forEach((s, trip) => { if (!of.has(s)) of.set(s, new Set()); of.get(s).add(agency[net.tRoute[trip]]); });
    const all = new Set(agency), lastOf = {}, gaps = [];
    for (const day of net.days) { const here = new Set(net.dates[day].flatMap((s) => [...of.get(s) ?? []])); for (const a of all) if (here.has(a)) lastOf[a] = day; else if (!(net.ends[a] < day) && !SMALL.test(a)) gaps.push(`${a || 'main'} ${day}`); }
    assert.deepEqual(gaps, []); for (const [a, last] of Object.entries(net.ends)) { assert.equal(lastOf[a], last, a); assert.ok(last < net.days.at(-1)); assert.ok(city.agencies?.[a], `${a} needs a name in cities.js`); }
  });
  test(`${key}: a trip counts from the second it leaves until the second it arrives`, () => {
    net.setDate(DAY); const { rail, road } = net.activity(97);
    for (let k = 0; k < 97; k += 12) { const t = DAY_START + k * 900; assert.deepEqual(net.movingAt(t), { rail: rail[k], road: road[k] }); assert.equal(rail[k] + road[k], [...net.trips].filter((i) => net.tStart[i] <= t && t < net.due(i)).length); }
    const trip = net.trips.find((i) => net.tStart[i] > 12 * 3600 && net.tripEnd(i) < DAY_END), on = (t) => net.activeTrips(t).includes(trip), end = net.tripEnd(trip);
    assert.deepEqual([net.tStart[trip] - 1, net.tStart[trip], end - 1, end].map(on), [false, true, true, false]);
  });
}
