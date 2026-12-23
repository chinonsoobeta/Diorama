import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CITIES, groupKey, tagRoutes } from '../src/cities.js';
import { join, moment, placeIn, placeName, read, serves, tripName, tripNamed } from '../src/link.js';
import { Network, plane } from '../src/network.js';
import { speak } from '../src/words.js';
import { DAY, SATURDAY } from './day.js';

const van = CITIES.vancouver, world = (key) => {
  const b = readFileSync(`public/data/${key}.bin`), net = new Network(JSON.parse(readFileSync(`public/data/${key}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  tagRoutes(net, CITIES[key]); return { net, ...plane(net.origin) };
};

test('an address is readable, and says the same when it is read back', () => {
  const parts = { city: 'vancouver', line: 'bus/99', stop: '50640@49.23533,-123.18541', view: 'street', map: '15.2/49.23533/-123.18541/-28/60', day: '2026-12-22', time: '17:05', ride: '' }, text = join(parts);
  assert.equal(text, 'city=vancouver&line=bus/99&stop=50640@49.23533,-123.18541&view=street&map=15.2/49.23533/-123.18541/-28/60&day=2026-12-22&time=17:05');
  const want = read(`?${text}`, van); assert.deepEqual([want.line, want.stop, want.view, want.day, want.t], ['bus/99', parts.stop, 'street', '2026-12-22', 61500]);
  assert.deepEqual(want.camera, { zoom: 15.2, center: [-123.18541, 49.23533], bearing: -28, pitch: 60 });
  assert.equal(new URLSearchParams(join({ line: 'hamilton/X IND&=#' })).get('line'), 'hamilton/X IND&=#');
  assert.equal(read(`?${join({ city: 'vancouver', ride: 'all' })}`, van).ride, 'all'); // cinematic mode, so no ride may have that name
  for (const city of Object.values(CITIES)) assert.ok(city.rides.every((r) => r.key !== 'all'));
});
test('nonsense in an address is left out', () => {
  for (const s of ['', '?', '?map=&day=&time=', '?map=14', '?map=14/x/y', '?map=99/49.2/-123', '?map=14/45.5/-73.6', '?map=14/49.2/-123/0/95', '?day=tomorrow&time=soon', '?day=2026-13-45&time=25:00', '?day=2026-02-30', '?time=9:5', '?view=side'])
    assert.deepEqual(Object.entries(read(s, van)).filter(([, v]) => v !== undefined), [], s);
  assert.deepEqual([read('?day=2026-12-24', van), read('?time=6:30', van)].map((w) => [w.day, w.t]), [['2026-12-24', undefined], [undefined, 23400]]);
});
test('times are written the way the clock shows them, before and after midnight', () => {
  for (const [day, t, shows] of [['2026-12-22', 14400, '2026-12-22 04:00'], ['2026-12-22', 86399, '2026-12-22 23:59'], ['2026-12-22', 86400, '2026-12-23 00:00'], ['2026-12-31', 100740, '2027-01-01 03:59']]) {
    const m = moment(day, t); assert.equal(`${m.day} ${m.time}`, shows);
    const back = read(`?${join(m)}`, van); assert.deepEqual([back.day, back.t], [day, t - (t % 60)]);
  }
});

/** Chosen lines, the stops of a place, and whether the lines stay chosen when that place is opened. */
const CORNER = /(E Broadway @ Main St|Main St @ E Broadway)$/, PLACES = {
  vancouver: [['expo', /^Commercial-Broadway Station @ Platform/, true], ['expo', CORNER, false], ['expo millennium canada', /^Waterfront Station @ (Platform|West Coast)/, true], ['bus rapid', /^Commercial-Broadway Station @ Platform/, false],
    ['rapid/99', CORNER, true], ['bus/N9', CORNER, true], ['bus/N9', /^(North|South)bound Main St @ E Broadway/, false], ['wce', /^Waterfront Station @ (Platform|West Coast)/, true]], // a night bus at noon, a stop around the corner, and a train that rests on weekends
  toronto: [['streetcar/504', /^Union Station (-|GO)/, false], ['streetcar', /^King St West at Bay St/, true], ['streetcar/510', /^Spadina Station -/, false], ['streetcar/510', /^Spadina Station Streetcar/, true]], // a streetcar's stop at a subway station is a place of its own
};

for (const key of Object.keys(CITIES)) {
  const w = world(key), { net } = w, city = CITIES[key];
  for (const [lines, name, stay] of PLACES[key] ?? []) test(`${key}: ${lines} ${stay ? 'stays' : 'makes way'} at ${name}, on any day`, () => {
    const stops = new Set(net.stops.flatMap((s, i) => (name.test(s[0]) ? [i] : []))), routes = new Set(net.routes.flatMap((r, i) => (r.key === lines ? [i] : []))); assert.ok(stops.size > 0);
    for (const day of [DAY, SATURDAY]) { net.setDate(day); assert.equal(serves(net, lines.includes('/') ? { modes: new Set([lines.split('/')[0]]), routes } : { modes: new Set(lines.split(' ')) }, stops), stay); }
  });
  test(`${key}: every trip can be found by its name, on any day`, () => {
    for (const day of [net.days[0], DAY, net.days.at(-1)]) {
      net.setDate(day); let twins = 0, tried = 0;
      for (let k = 0; k < net.trips.length; k += 23) {
        const trip = net.trips[k], name = tripName(w, trip), found = tripNamed(w, name); tried++;
        assert.match(name, /^[\w/ -]+@-?\d+:\d\d(:\d\d)?@[^@]+(@[^@]+)?$/); assert.notEqual(found, undefined, name);
        if (net.tProf[found] === net.tProf[trip]) continue; // the same trip, or a second bus sent along with it, as for schools in Ottawa
        twins++; // two vehicles that leave one stop for the same place at the same time, but not by the same stops
        const [a, b] = [found, trip].map((i) => [net.tStart[i], net.routes[net.tRoute[i]].key, net.stopsOf(i)[0].stop, net.stopsOf(i).at(-1).stop]); assert.deepEqual(a, b);
      }
      assert.ok(twins <= tried * 0.005, `${twins} of ${tried} trips on ${day} share their name`);
    }
    for (const name of [undefined, '', '@', 'bus', 'bus/99@noon@1', 'nothing/1@13:05@1', '@@@@']) assert.equal(tripNamed(w, name), undefined, String(name));
  });
  test(`${key}: on another day, a trip’s name doesn’t lead to a vehicle that starts elsewhere`, () => {
    net.setDate(DAY); const names = []; for (let k = 0; k < net.trips.length; k += 97) names.push(tripName(w, net.trips[k]));
    net.setDate(SATURDAY); let renumbered = 0;
    for (const name of names) {
      const [line, at, from] = name.split('@'), found = tripNamed(w, name); if (found !== undefined) assert.equal(tripName(w, found).split('@')[2], from, name);
      if (tripNamed(w, `${line}@${at}@gone`) !== undefined) renumbered++;
    }
    assert.ok(renumbered > 0); // a number that no stop has any more: then the only trip at that time will do
  });
  test(`${key}: a stop comes back as the same stop`, () => {
    for (let i = 0; i < net.stops.length; i += 61) {
      const at = [net.stops[i][1], net.stops[i][2]], { stop } = placeName(w, { stops: new Set([i]), at }), back = placeIn(w, stop);
      assert.ok(Math.hypot(back.at[0] - at[0], back.at[1] - at[1]) < 1.5, stop); assert.equal(back.code ?? '', String(net.stops[i][4] ?? ''));
    }
    assert.deepEqual(Object.keys(placeName(w, { stops: new Set([0, 1]), at: [0, 0] })), ['corner']); assert.deepEqual(Object.keys(placeName(w, { stops: new Set([0]), at: [0, 0], station: true })), ['station']);
    for (const text of [undefined, '', 'here', '49.2', '1,2,3', '@']) assert.equal(placeIn(w, text), null);
  });
  test(`${key}: every line has a name of its own, in either language`, () => {
    const names = net.routes.map((r) => r.key), groups = city.groups.filter((g) => g[1].length > 1).map((g) => groupKey(g[0]));
    assert.ok(groups.every((g) => /^[a-z-]+$/.test(g) && !names.includes(g) && !city.modes.some((m) => m.key === g))); assert.equal(new Set(groups).size, groups.length);
    speak('fr'); tagRoutes(net, city); assert.deepEqual(net.routes.map((r) => r.key), names); speak('en');
  });
}
