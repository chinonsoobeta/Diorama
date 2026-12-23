// Is the published site healthy? A line for each city, and an error at the end if something needs attention.
//   npm run check -- https://the-site               what it is like now
//   npm run check -- https://the-site 2027-01-02    what it would say on that day, about the timetables
import { CITIES, WEST_TO_EAST } from '../src/cities.js';
import { unpacked } from '../src/files.js';
import { Network } from '../src/network.js';
const [site, on] = process.argv.slice(2), now = on ? Date.parse(on) : Date.now(), SOON = 14, trouble = [];
if (!URL.canParse(site) || Number.isNaN(now)) { console.error('Which site? For example: npm run check -- https://the-site'); process.exit(1); }
const get = async (path) => { const r = await fetch(new URL(path, site), { signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`${path} doesn’t load (${r.status})`); return r; };
const left = (day) => Math.round((Date.parse(day) - now) / 864e5), when = (day) => (left(day) < 0 ? `ended on ${day}` : `ends on ${day}, in ${left(day)} days`);
const names = {}; // what the build has called each city's files: 'toronto.bin' is 'data/toronto-0a1b2c3d4e.bin'
try {
  const scripts = [...(await (await get('map.html')).text()).matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1]);
  for (const s of scripts) for (const [file, city, kind] of (await (await get(s)).text()).matchAll(/\b([a-z]+)-[0-9a-f]{10}\.(json|bin)\b/g)) names[`${city}.${kind}`] = `data/${file}`;
  if (!Object.keys(names).length) trouble.push('The map page doesn’t say where the cities’ files are');
} catch (e) { trouble.push(`The map page: ${e.message}`); }
for (const key of Object.keys(names).length ? WEST_TO_EAST : []) {
  const said = [], bad = (text) => trouble.push(`${CITIES[key].name}: ${text}`), hour = +new Intl.DateTimeFormat('en-CA', { hour: 'numeric', hourCycle: 'h23', timeZone: CITIES[key].zone }).format(Date.now());
  try {
    const net = new Network(await (await get(names[`${key}.json`])).json(), await unpacked(await get(names[`${key}.bin`]))), last = net.days.at(-1);
    said.push(`the timetable ${when(last)}`); if (left(last) < SOON) bad(`the timetable ${when(last)}`);
    for (const [agency, day] of Object.entries(net.ends)) if (left(day) < SOON) bad(`the timetable of ${CITIES[key].agencies[agency] ?? agency} ${when(day)}`);
    if (CITIES[key].live && !on) {
      const { status, vehicles = [] } = await get(`api/live/${key}`).then((r) => r.json()).catch(() => ({})), known = vehicles.filter((v) => net.tripIndex.has(Number(v.trip))).length;
      said.push(status === 'ok' ? `${known} of ${vehicles.length} live reports fit the timetable` : 'no live reports');
      if (hour >= 7 && hour < 22 && (status !== 'ok' || known < 10 || known < vehicles.length / 2)) bad(status !== 'ok' ? 'there are no live reports' : `only ${known} of ${vehicles.length} live reports fit the timetable`);
    }
  } catch (e) { bad(e.message); }
  console.log(`${CITIES[key].name.padEnd(17)}${said.join(', ') || 'didn’t load'}`);
}
if (trouble.length) { console.error(`\nNeeds attention:\n  ${trouble.join('\n  ')}`); process.exitCode = 1; } else console.log('\nAll is well.');
