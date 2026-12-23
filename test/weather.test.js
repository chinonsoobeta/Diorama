import test from 'node:test';
import assert from 'node:assert/strict';
import { paint, palette } from '../src/basemap.js';
import { CITIES } from '../src/cities.js';
import { CLEAR, LOOKS, lookOf, lying, readReport, readSnow, recent, reportAt, snowAt, under } from '../src/weather.js';

const LIGHT = { alt: 40, az: 180, strength: 1, shadow: 0.24 }, HOUR = 3600e3;
const look = (code, en, depth) => lookOf({ code, words: { en } }, depth);
const luma = (hex) => { const [r, g, b] = hex.match(/\w\w/g).map((v) => parseInt(v, 16)); return 0.3 * r + 0.59 * g + 0.11 * b; };

test('clear weather leaves the map exactly as it is, at any time of day', () => {
  for (const alt of [60, 12, 3, 0, -4, -20]) {
    const colours = palette(alt), { p, sun, ground } = under(CLEAR, colours, LIGHT, alt);
    assert.deepEqual(p, colours); assert.deepEqual(sun, LIGHT); assert.deepEqual([ground.cloud, ground.wet, ground.snow, ground.fog], [0, 0, 0, 0]);
  }
});
test('snow brightens the ground and rain darkens it, by day and by night', () => {
  for (const alt of [40, 0, -20]) {
    const of = (name) => under(LOOKS[name], palette(alt), LIGHT, alt).p, [clear, rain, snow] = ['clear', 'rain', 'snow'].map(of);
    for (const k of ['land', 'grass']) assert.ok(luma(snow[k]) > luma(clear[k]), `${k} in snow at ${alt}`);
    for (const k of ['land', 'grass', 'road']) assert.ok(luma(rain[k]) < luma(clear[k]), `${k} in rain at ${alt}`);
    assert.ok(luma(snow.land) > luma(snow.road) && luma(snow.road) > luma(snow.water), 'white ground, grey streets, darker water');
  }
});
/** How much darker the sky is than the haze at the top of a skyline, 70 pixels above the horizon in a window of 810. That is what pale buildings far away stand out by. */
const behind = (look, alt = 40) => {
  let sky; const { p, sun, ground } = under(look, palette(alt), LIGHT, alt); paint({ setPaintProperty() {}, setLayoutProperty() {}, setLight() {}, setSky(s) { sky = s; } }, p, sun, ground);
  return (luma(sky['horizon-color']) - luma(sky['sky-color'])) * (1 - (1 - 70 / (sky['sky-horizon-blend'] * 405)) ** 2);
};
test('a skyline still shows in the rain and snow one can choose, and fog that is reported hides it', () => {
  for (const name of ['rain', 'snow']) assert.ok(behind(LOOKS[name]) > 18, `${name}: ${behind(LOOKS[name])}`);
  for (const name of ['Fog', 'Mist']) assert.ok(behind(look(24, name)) < 8, `${name}: ${behind(look(24, name))}`);
  for (const [k, v] of Object.entries(look(12, 'Rain'))) assert.ok(Math.abs(v - LOOKS.rain[k]) < 0.01, `rain looks the same whether it was chosen or reported: ${k}`);
});
test('every colour stays a colour in any mixture of weather', () => {
  for (let i = 0; i < 300; i++) {
    const r = () => Math.random(), { p, sun } = under({ cloud: r(), wet: r(), snow: r(), fog: r() }, palette(r() * 80 - 30), LIGHT, r() * 80 - 30);
    for (const [k, v] of Object.entries(p)) assert.ok(typeof v === 'number' ? v > 0 && v < 1.2 : /^#[0-9a-f]{6}$/.test(v), `${k}: ${v}`);
    assert.ok(sun.strength > 0 && sun.strength <= 1 && sun.shadow >= 0);
  }
});

// Every condition that Environment and Climate Change Canada had reported by December 2026, with the number of its picture.
const NAMES = `0 Sunny|1 Mainly Sunny|2 Partly Cloudy|3 Mostly Cloudy|6 Light Rain Shower|7 Light Rain Shower and Flurries|8 Light Flurries|10 Cloudy|11 Precipitation|11 Squalls|11 Light Precipitation|11 Heavy Precipitation
12 Rain Shower|12 Light Rain and Drizzle|12 Light Rain|12 Rain|13 Rain and Drizzle|13 Heavy Rain Shower|13 Heavy Rain|14 Light Freezing Drizzle|14 Freezing Rain|14 Heavy Freezing Rain|15 Rain and Flurries|15 Light Rain and Snow|15 Heavy Rain and Snow
16 Light Snow|16 Snow|17 Flurries|18 Heavy Flurries|18 Heavy Snow|19 Thunderstorm|19 Thunderstorm with Rain|19 Heavy Thunderstorm with Rain|23 Haze|24 Fog|24 Ice Fog|24 Fog Patches|24 Shallow Fog|24 Mist|25 Drifting Snow|26 Ice Crystals
27 Snow Pellets|27 Ice Pellets|27 Hail|28 Snow Grains|28 Light Drizzle|28 Drizzle|30 Clear|31 Mainly Clear|32 Partly Cloudy|33 Mostly Cloudy|36 Light Rain Shower|38 Light Flurries|39 Thunderstorm|40 Blowing Snow|41 Funnel Cloud|42 Tornado|43 Windy|44 Smoke
45 Blowing Dust|45 Volcanic Ash|46 Thunderstorm with Hail|46 Heavy Thunderstorm with Hail|47 Thunderstorm with Dust Storm|48 Waterspout`.split(/[|\n]/).map((s) => [parseInt(s, 10), s.replace(/^\d+ /, '')]);
test('every condition that is reported becomes a sensible look', () => {
  for (const [code, name] of NAMES) {
    const l = look(code, name), rain = /rain|drizzle/i.test(name), snow = /snow|flurries|ice pellets/i.test(name) && name !== 'Drifting Snow';
    for (const [k, v] of Object.entries(l)) assert.ok(v >= 0 && v <= 1, `${name}: ${k} is ${v}`);
    assert.equal(l.rain > 0, rain, name); assert.equal(l.wet > 0, rain, name); assert.equal(l.flakes > 0, snow, name); assert.equal(l.snow, 0, `${name}: white ground only where snow was measured`);
    if (rain || snow) assert.ok(l.cloud >= 0.6 && l.fog > 0, name);
  }
  assert.ok(look(24, 'Shallow Fog').cloud < look(24, 'Fog').cloud, 'above fog that lies low there is sky');
  for (const [code, name] of [[0, 'Sunny'], [1, 'Mainly Sunny'], [30, 'Clear'], [31, 'Mainly Clear']]) assert.deepEqual(look(code, name), CLEAR, name);
});
test('light falls less than heavy, and drizzle least of all', () => {
  const [drizzle, light, rain, heavy] = [[28, 'Drizzle'], [12, 'Light Rain'], [12, 'Rain'], [13, 'Heavy Rain']].map(([c, n]) => look(c, n).rain);
  assert.ok(drizzle < light && light < rain && rain < heavy); assert.ok(look(16, 'Light Snow').flakes < look(18, 'Heavy Snow').flakes);
});
test('the ground is white only where snow was measured, whatever is in the air', () => {
  assert.equal(look(16, 'Snow', 0).snow, 0); assert.equal(look(0, 'Sunny', 1).snow, 0); assert.equal(look(0, 'Sunny', 12).snow, 1);
  const thin = look(0, 'Sunny', 2).snow; assert.ok(thin > 0 && thin < 1);
});

test('a report is read as the service sends it, and anything unusable is not', () => {
  const now = { iconCode: { value: 10 }, timestamp: { en: '2026-12-23T01:00:00Z' }, station: { value: { en: 'Vancouver Int\'l Airport', fr: 'Aéroport int. de Vancouver' } }, condition: { en: 'Cloudy', fr: 'Nuageux' }, temperature: { value: { en: 2.4 } } };
  const answer = (currentConditions) => ({ features: [{ properties: { currentConditions } }] });
  assert.deepEqual(readReport(answer(now)), { code: 10, words: { en: 'Cloudy', fr: 'Nuageux' }, at: Date.UTC(2026, 11, 23, 1), degrees: 2.4, station: { en: 'Vancouver Int\'l Airport', fr: 'Aéroport int. de Vancouver' } });
  assert.equal(readReport(answer({ ...now, iconCode: { value: 0 }, condition: { en: 'Sunny' } })).code, 0, 'the sun has the number 0'); assert.equal(readReport(answer({ ...now, temperature: undefined })).degrees, null);
  for (const bad of [{}, { features: [] }, answer({}), answer(undefined), answer({ ...now, condition: undefined }), answer({ ...now, iconCode: undefined }), answer({ ...now, timestamp: { en: '' } })]) assert.equal(readReport(bad), null);
});
test('the depth of the snow is read from either kind of station, and is never below zero', () => {
  const answer = (properties) => ({ features: [{ properties: { 'date_tm-value': '2026-12-23T01:00:00.000Z', ...properties } }] }), at = Date.UTC(2026, 11, 23, 1);
  assert.deepEqual(readSnow(answer({ avg_snw_dpth_pst5mts: 23, snw_dpth: 22 })), { depth: 23, at }); assert.deepEqual(readSnow(answer({ snw_dpth: 8 })), { depth: 8, at }); for (const bare of [-0.6, 0, 1.2]) assert.deepEqual(readSnow(answer({ snw_dpth: bare })), { depth: 0, at });
  for (const bad of [{}, { features: [] }, answer({}), answer({ snw_dpth: null }), answer({ snw_dpth: 5, 'date_tm-value': undefined })]) assert.equal(readSnow(bad), null);
});
test('old reports do not count', () => {
  const now = Date.UTC(2026, 11, 23, 3), ago = (hours) => ({ at: now - hours * HOUR, depth: 10 });
  assert.equal(recent(ago(1.9), now), true); assert.equal(recent(ago(2.1), now), false); assert.equal(recent(null, now), false);
  assert.equal(lying(ago(5), now), 10); assert.equal(lying(ago(7), now), 0); assert.equal(lying(null, now), 0);
});
test('every city has a place to ask, over an address that needs no key', () => {
  for (const [key, { weather }] of Object.entries(CITIES)) {
    assert.match(weather?.sky ?? '', /^(ab|bc|on|qc)-\d+$/, key); assert.match(weather.ground, /^\d{7}$/, key);
    for (const url of [reportAt(weather.sky), snowAt(weather.ground)]) assert.match(url, /^https:\/\/api\.weather\.gc\.ca\/collections\/[a-z-]+\/items\?f=json&/);
  }
  assert.equal(new Set(Object.values(CITIES).flatMap((c) => [c.weather.sky, c.weather.ground])).size, 14, 'no two cities share one');
});
