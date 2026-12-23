// Counts how many vehicles move in each city through every day of its timetable, for the list of cities on the map.
// Writes public/data/moving.json: { city: { days: { '2026-12-21': 0, … }, kinds: [[97 counts, every 15 minutes from 4 am], …] } }
import { readFileSync, writeFileSync } from 'node:fs';
import { Network } from '../src/network.js';

const folder = new URL('../public/data/', import.meta.url), found = {};
for (const city of ['vancouver', 'calgary', 'edmonton', 'waterloo', 'toronto', 'ottawa', 'montreal']) {
  const bin = readFileSync(new URL(`${city}.bin`, folder)), net = new Network(JSON.parse(readFileSync(new URL(`${city}.json`, folder))), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
  const kinds = [], days = {};
  for (const day of Object.keys(net.dates).sort()) {
    if (!net.dates[day].length) continue;
    net.setDate(day); const { rail, road } = net.activity(97), key = Array.from(road, (n, i) => n + rail[i]).join(); // many days run alike
    days[day] = kinds.includes(key) ? kinds.indexOf(key) : kinds.push(key) - 1;
  }
  found[city] = { days, kinds: kinds.map((k) => k.split(',').map(Number)) };
  console.log(`${city}: ${Object.keys(days).length} days, ${kinds.length} kinds`);
}
writeFileSync(new URL('moving.json', folder), JSON.stringify(found));
