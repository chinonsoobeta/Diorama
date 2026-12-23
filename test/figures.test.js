import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WEST_TO_EAST } from '../src/cities.js';
import { Network } from '../src/network.js';

// The front page is about one day. Its numbers are typed in, so they are checked here against the timetables.
const DAY = '2026-12-22', moving = JSON.parse(readFileSync('public/data/moving.json')), table = [...readFileSync('index.html', 'utf8').matchAll(/data-n="(\d+)">([\d,]+)</g)], script = readFileSync('src/landing.js', 'utf8');
test('the front page names the day it describes', () => {
  const name = (lang, order) => new Intl.DateTimeFormat(lang, { ...order, timeZone: 'UTC' }).format(new Date(DAY)), order = { day: 'numeric', month: 'long', year: 'numeric' };
  assert.ok(readFileSync('index.html', 'utf8').includes(`on ${name('en-CA', order)}.`)); assert.ok(readFileSync('src/french.js', 'utf8').replaceAll('\u00a0', ' ').includes(` ${name('fr-CA', order)}`)); assert.ok(readFileSync('index.html', 'utf8').includes(`A ${name('en-CA', { weekday: 'long' })} in Toronto`));
});
const list = (name) => JSON.parse(script.match(new RegExp(`const ${name} = (\\[.*?\\]);`))[1]);
const on = (key) => { const b = readFileSync(`public/data/${key}.bin`), n = new Network(JSON.parse(readFileSync(`public/data/${key}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); if (!n.dates[DAY]?.length) return null; n.setDate(DAY); return n; };

WEST_TO_EAST.forEach((key, row) => test(`${key}: the counts match the timetable`, (t) => {
  const net = on(key); if (!net) return t.skip('newer timetable');
  const { rail, road } = net.activity(97), all = Array.from(road, (n, i) => n + rail[i]); assert.deepEqual(moving[key].kinds[moving[key].days[DAY]], all);
  assert.equal(all.length, 97); assert.equal(all[52], [...net.trips].filter((i) => net.tStart[i] <= 61200 && net.due(i) > 61200).length, 'moving at 5 pm');
  assert.equal(+table[row][1], all[52], 'in the table of cities'); assert.equal(table[row][2], all[52].toLocaleString('en-CA'));
  if (key === 'toronto') { assert.deepEqual(list('ALL'), all); assert.deepEqual(list('RAIL'), [...rail]); }
}));
