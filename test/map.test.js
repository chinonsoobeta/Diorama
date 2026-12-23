import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Network, ROAD, UNDERGROUND } from '../src/network.js';
import { CITIES, routeBadge, tagRoutes } from '../src/cities.js';
import { Boards, layOut } from '../src/boards.js';
import { sunAt, windowsLit, dress } from '../src/light.js';
import { detail, palette, style } from '../src/basemap.js';
import { bodyOf, longest, modelsOf } from '../src/trains/fleet.js';
import vancouver from '../src/trains/fleet-a.js';
import big from '../src/trains/fleet-b.js';
import light from '../src/trains/fleet-c.js';
import { planOf, shapeCar } from '../src/trains/shape.js';
import { layTracks, guideways, platforms, signs } from '../src/tracks.js';
import { DAY } from './day.js';

const TORONTO = [43.65, -79.38], near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(2)}, expected ${b}`);

test('the sun is where the almanac puts it', () => {
  const noon = sunAt(Date.parse('2026-12-21T17:16Z'), TORONTO); near(noon.alt, 22.9, 0.3, 'height at noon'); near(noon.az, 180, 1, 'direction at noon');
  near(sunAt(Date.parse('2026-12-21T21:44Z'), TORONTO).alt, -0.8, 0.6, 'height at sunset'); near(sunAt(Date.parse('2026-12-21T21:44Z'), TORONTO).az, 237, 2, 'direction at sunset');
  near(sunAt(Date.parse('2026-06-21T17:20Z'), TORONTO).alt, 69.8, 0.4, 'height at midsummer noon');
});
test('windows light up in the evening and go dark overnight', () => {
  for (let t = 4 * 3600; t <= 28 * 3600; t += 600) assert.ok(windowsLit(t) > 0 && windowsLit(t) < 0.6);
  assert.ok(windowsLit(18 * 3600) > 4 * windowsLit(28 * 3600));
});
test('every height of the sun gives a full palette, and text stays readable', () => {
  const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const names = Object.keys(palette(30));
  for (let alt = -20; alt <= 60; alt += 0.5) {
    const p = palette(alt); assert.deepEqual(Object.keys(p).sort(), [...names].sort());
    for (const [k, v] of Object.entries(p)) assert.ok(typeof v === 'number' ? v > 0 && v < 1 : /^#[0-9a-f]{6}$/.test(v), `${k} at ${alt}: ${v}`);
    const [a, b] = [light(p.text), light(p.halo)].sort((x, y) => y - x); assert.ok((a + 0.05) / (b + 0.05) > 4.5, `text at ${alt}`);
  }
});
test('buildings keep their heights for a few kilometres, and only in a view close enough to see them', () => {
  const metre = 1 / (40075016.7 * Math.cos((49.28 * Math.PI) / 180)), zoomOf = detail(49.28, 9500), at = (zoom, ...metres) => zoomOf(zoom, ...metres.map((m) => m * metre)); // how far off, how high above it, how far to the middle of the view
  assert.ok(at(14.2, 5000, 1500, 2600) >= 14); assert.ok(at(14.2, 20000, 1500, 2600) < 12); // nothing past the horizon
  assert.ok(at(12.5, 5000, 5000, 7000) < 13.5); assert.ok(at(16, 300, 400, 500) > 15.5); // the whole city, and a street
});
test('the map library still draws buildings the way our windows and shadows expect', () => {
  const shaders = readFileSync('node_modules/maplibre-gl/dist/maplibre-gl.mjs', 'utf8').match(/`[^`]*void main\(\)[^`]*`/g);
  const changed = shaders.filter((s) => dress(s) !== s);
  assert.equal(changed.length, 2, `${changed.length} of ${shaders.length} shaders changed`);
  assert.ok(dress(changed.find((s) => s.includes('gl_Position'))).includes('via_wall=')); assert.ok(dress(changed.find((s) => s.includes('fragColor'))).includes('via_face(v_color)'));
});

test('no two names in sight share a picture, and the one unseen for longest makes room', () => {
  const b = new Boards(); b.draw = (name) => { name.drawn = true; }; // nothing to draw on here
  const all = (from, n) => Array.from({ length: n }, (_, i) => b.of(`To ${from + i}`)); b.turn++; all(0, 31); const at = all(0, 31);
  assert.deepEqual([...at].sort((x, y) => x - y), Array.from({ length: 31 }, (_, i) => i + 1)); assert.equal(b.of('One more'), 0); // 0 is the board without a name
  b.turn++; assert.deepEqual(all(1, 30), at.slice(1)); b.of('One more'); assert.equal(b.of('One more'), at[0]); assert.notEqual(b.of('One more'), b.of('To 5'));
  let drawn = 0; b.draw = (name) => { drawn++; name.drawn = true; }; for (let i = 0; i < 9; i++) { b.turn++; all(60, 40); if (i === 1) drawn = 0; } assert.equal(drawn, 0); // a crowd of more than there is room for is not drawn over and over
});
for (const c of Object.keys(CITIES)) test(`${c}: trains say where they go and run on the tracks drawn for them, and stops stand beside the road`, () => {
  const b = readFileSync(`public/data/${c}.bin`), n = new Network(JSON.parse(readFileSync(`public/data/${c}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), { modes } = CITIES[c];
  n.setDate(DAY); tagRoutes(n, CITIES[c]);
  // Every train carries the words of its card, whole, on both boards, and in letters that can be read from the street behind it. Node has no canvas, so the letters are only about as wide as real ones.
  const long = (s) => [...s].reduce((w, l) => w + (/[ilIj'’.,|]/.test(l) ? 0.28 : /[mw]/i.test(l) ? 0.85 : /[ -]/.test(l) ? 0.33 : 0.57), 0), one = (s) => s.replace(/\s/g, '');
  for (const id of new Set([...n.trips].filter((t) => !ROAD.has(n.routes[n.tRoute[t]].kind)).map((t) => `${n.tRoute[t]}/${n.tHead[t]}`))) for (const side of [false, true]) {
    const [r, h] = id.split('/'), route = n.routes[r], to = CITIES[c].head(n.heads[h], route), { lines, size, narrow, room } = layOut(to, route.kind === 'streetcar' ? routeBadge(CITIES[c], route) : '', long, side);
    assert.equal(one(lines.join('')), one(to)); assert.ok(size >= (side ? 34 : 46), `${to}: letters of ${size.toFixed()} points`); assert.ok(lines.every((l) => long(l) * size * narrow <= room + 0.01), to);
  }
  const { runs, near: tracks } = layTracks(n, modes); let on = 0, off = 0, wrong = 0, beside = 0; const p = [];
  for (const r of runs) for (const q of r.points) assert.ok([q.x, q.y, q.z, q.dx, q.dy].every(Number.isFinite));
  for (const t of n.activeTrips(17 * 3600)) {
    const route = n.routes[n.tRoute[t]]; if (ROAD.has(route.kind) || route.kind === 'seabus') continue;
    const which = modes.indexOf(route.mode); n.runOn(n.shapeOf(t), n.progress(t, 17 * 3600).dist, p);
    let mine = 1e9, other = 1e9; tracks.each(p, 12, (left, same, w) => { if (w !== which) return; if (same) mine = Math.min(mine, Math.abs(left)); else if (Math.abs(left) < Math.abs(other)) other = left; });
    if (mine < 1.6) on++; else off++;
    if (other < 12) { if (other < -0.5) wrong++; else beside++; } // 0 is a single track, shared both ways
  }
  assert.ok(on > 0 && off <= on * 0.02, `${off} of ${on + off} trains are off their track`);
  if (['vancouver', 'calgary', 'edmonton', 'waterloo'].includes(c)) assert.ok(wrong <= beside * 0.1, `${wrong} of ${wrong + beside} trains run on the left`);
  const way = guideways(runs), { above, below } = platforms(n, tracks);
  assert.equal(way.position.length % 3, 0); assert.ok(way.index.every((i) => i < way.position.length / 3)); assert.ok(way.pillars.every((q) => q.z >= 5.5));
  assert.ok(above.length > 0 && below.every((q) => q.z < UNDERGROUND + 2)); assert.ok(signs(n).length > 100);
  // Every trip has a model of its line, the same one after 4 am, and each model runs about as often as the share of it in service.
  for (const mode of modes) {
    const models = modelsOf(mode); if (!models.length) continue; const met = new Map(), mine = [...n.trips].filter((t) => n.routes[n.tRoute[t]].mode === mode);
    for (const t of mine) { const { model, cars, len } = bodyOf(n, t), next = n.overnight(t); assert.ok(models.includes(model)); assert.ok(cars * len <= longest(mode) + 0.01); if (next !== undefined) assert.equal(bodyOf(n, next).model, model); met.set(model, (met.get(model) ?? 0) + 1); }
    const fleet = [vancouver, big, light].flatMap((f) => f[c]?.[mode.key] ?? []), all = fleet.reduce((sum, [, trains]) => sum + trains, 0); assert.equal(fleet.length, models.length);
    if (mine.length > 100 && !fleet.some(([, , when]) => when)) for (const [model, trains] of fleet) { const is = (met.get(model) ?? 0) / mine.length; assert.ok(Math.abs(is - trains / all) <= 0.12, `${mode.key}: ${Math.round(is * 100)} % of the trips instead of ${Math.round((trains / all) * 100)} %`); }
    for (const m of models) {
      const { long, cars } = planOf(m); assert.ok(long > 12 && long < 340, `${mode.key}: ${long} m`); assert.ok(cars.every((car, i) => !i || car.at < cars[i - 1].at));
      for (const kind in m.cars) { const s = shapeCar(m, m.cars[kind]); assert.ok(s.position.every(Number.isFinite) && s.normal.every(Number.isFinite), `${mode.key}: ${kind}`); assert.ok(s.index.length / 3 < 9000, `${mode.key}: ${kind} has ${s.index.length / 3} faces`); }
    }
  }
});

test('the map library accepts our style and its lists of buildings', async () => { // a number listed twice would take every building away
  const { validateStyleMin } = await import('@maplibre/maplibre-gl-style-spec'); // comes with maplibre-gl
  assert.deepEqual(validateStyleMin(style(TORONTO[0])).map((e) => e.message), []);
});
test('puddles can tell the ground from the water', () => { // by the depth MapLibre gives every flat layer (scene.js)
  const { layers } = style(TORONTO[0]), water = layers.findIndex((l) => l.id === 'water');
  layers.forEach((l, i) => { if (['background', 'fill'].includes(l.type)) assert.ok(i <= water, l.id); if (l.type === 'fill-extrusion') assert.ok(i > water, l.id); });
  const library = readFileSync('node_modules/maplibre-gl/dist/maplibre-gl-dev.mjs', 'utf8');
  for (const rule of ['1 - ((1 + this.currentLayer) * NUM_SUBLAYERS + n) * DEPTH_EPSILON', '1 - (layerCount + 2) * NUM_SUBLAYERS * DEPTH_EPSILON', 'setDepthRangeFor3D(style._order.length)']) assert.ok(library.includes(rule), rule);
});
