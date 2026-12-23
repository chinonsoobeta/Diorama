// Weather, as far as the eye goes: what cloud, rain, snow and fog do to the colours of the city, and how a report from a
// weather station becomes a look. It never touches where vehicles are. Nothing here needs a page, so that it can be tested by itself.
import { mix } from './basemap.js';
import { rgb } from './light.js';

/** How much there is of everything, from 0 to 1. cloud: over the whole sky. wet, snow: on the ground. fog: how close the haze comes. rain, flakes: in the air. */
export const CLEAR = { cloud: 0, wet: 0, snow: 0, fog: 0, rain: 0, flakes: 0 };
/** The looks one can choose. The haze stays thin in both, so that a skyline still shows: thick fog comes only from a report.
 *  Clouds that bring snow let more light through, so the colours of dawn and dusk stay. */
export const LOOKS = {
  clear: CLEAR,
  rain: { ...CLEAR, cloud: 1, wet: 1, fog: 0.12, rain: 0.65 },
  snow: { ...CLEAR, cloud: 0.5, snow: 1, fog: 0.12, flakes: 0.65 },
};

// --- colours ----------------------------------------------------------------------
const WET = { tar: 0.36, road: 0.25, major: 0.25, walk: 0.3, land: 0.15, grass: 0.17, wood: 0.17, bed: 0.35, deck: 0.16, build: 0.08 }; // how much darker rain makes things. Asphalt the most, though not so much that the land beside it looks dry
const WHITE = { land: 0.8, grass: 0.86, wood: 0.5, walk: 0.72, bed: 0.55, deck: 0.35, build: 0.18 }, SLUSH = { road: 0.6, major: 0.6, tar: 0.6 }; // how much of them snow covers

const within = (v) => Math.min(1, Math.max(0, v));
const hex = (c) => `#${c.map((v) => Math.round(within(v) * 255).toString(16).padStart(2, '0')).join('')}`;
const times = (c, k) => hex(rgb(c).map((v) => v * k));
const grey = (c, u) => { const p = rgb(c), l = 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]; return hex(p.map((v, i) => v + (l * [0.97, 1, 1.04][i] - v) * u)); };
/** Snow takes on some of the colour of the light, though not how bright it is. */
const tinted = (c, by) => { const l = rgb(by), most = Math.max(...l); return hex(rgb(c).map((v, i) => v * (0.5 + (0.5 * l[i]) / most))); };

/** The city's colours, its light and its ground in some weather, all as `paint` takes them (basemap.js). `alt` is how high the sun stands.
 *  Without any weather the colours and the light stay as they are. */
export function under({ cloud, wet, snow, fog }, palette, light, alt) {
  const p = { ...palette }, sun = { ...light }, night = within((3 - alt) / 8);
  if (cloud) { // an even, grey light from everywhere
    for (const k in p) if (typeof p[k] === 'string' && k !== 'text' && k !== 'halo') p[k] = grey(p[k], 0.42 * cloud);
    for (const [k, day, dark] of [['sky', '#a9b6bf', '#141b26'], ['horizon', '#cbd3d7', '#2a3341'], ['sun', '#e9eef2', '#e9eef2'], ['soft', '#e3e9ee', '#9fb0c8']]) p[k] = mix(p[k], mix(day, dark, night), cloud);
    for (const k of ['land', 'grass', 'wood', 'walk', 'road', 'major', 'build', 'water']) p[k] = times(p[k], 1 - 0.1 * cloud);
    p.fill += 0.1 * cloud * (1 - night); sun.strength *= 1 - 0.86 * cloud; sun.shadow *= 1 - cloud;
  }
  if (wet) { // darker, with a little of the sky in it
    for (const k in WET) p[k] = mix(times(p[k], 1 - WET[k] * wet), p.horizon, 0.08 * wet);
    p.mark = times(p.mark, 1 - 0.15 * wet); p.sky = times(p.sky, 1 - 0.12 * wet); // rain clouds are darker than others, and pale buildings far away stand out against them
  }
  const cover = tinted(mix('#f3f6f9', '#5d6d86', night), p.soft), slush = mix('#c9d0d6', '#3a4659', night);
  if (snow) {
    for (const k in WHITE) p[k] = mix(p[k], cover, WHITE[k] * snow);
    for (const k in SLUSH) p[k] = mix(p[k], slush, SLUSH[k] * snow);
    p.water = mix(p.water, '#1b2f4e', 0.7 * snow * night); // still blue at night, not a hole in the snow
  }
  if (fog) p.sky = mix(p.sky, p.horizon, 0.85 * fog);
  return { p, sun, ground: { cloud, wet, snow, cover, fog } };
}

// --- reports ----------------------------------------------------------------------
// Environment and Climate Change Canada answers any website directly, without a key. A report has the sky at the city's airport.
// How deep the snow lies is measured elsewhere, by stations of their own (cities.js).
const API = 'https://api.weather.gc.ca/collections', PARTS = ['iconCode.value', 'condition.en', 'condition.fr', 'temperature.value.en', 'station.value.en', 'station.value.fr', 'timestamp.en'];
export const reportAt = (id) => `${API}/citypageweather-realtime/items?f=json&identifier=${id}&skipGeometry=true&properties=${PARTS.map((k) => `currentConditions.${k}`)}`;
export const snowAt = (id) => `${API}/swob-realtime/items?f=json&msc_id-value=${id}&sortby=-date_tm-value&limit=1&skipGeometry=true&properties=date_tm-value,avg_snw_dpth_pst5mts,snw_dpth`;

/** What an answer says: { code, words, at } and more, or null when it says nothing about the sky. `words`, `station`: { en, fr }. */
export function readReport(answer) {
  const { iconCode, condition: words, temperature, station, timestamp } = answer.features?.[0]?.properties?.currentConditions ?? {}, code = iconCode?.value, at = Date.parse(timestamp?.en);
  return Number.isInteger(code) && words?.en && at ? { code, words, at, degrees: temperature?.value?.en ?? null, station: station?.value } : null;
}
/** How deep the snow lies, in centimetres: { depth, at }, or null. On bare ground the sensors waver by a centimetre or so. */
export function readSnow(answer) {
  const { avg_snw_dpth_pst5mts: mean, snw_dpth: last, 'date_tm-value': time } = answer.features?.[0]?.properties ?? {}, depth = mean ?? last, at = Date.parse(time);
  return typeof depth === 'number' && at ? { depth: depth < 1.5 ? 0 : depth, at } : null;
}

const HOUR = 3600e3;
/** Reports come every hour. One that is older than two has been missed since, and says little about now. Snow on the ground changes more slowly. */
export const recent = (report, now) => !!report && now - report.at < 2 * HOUR, lying = (snow, now) => (snow && now - snow.at < 6 * HOUR ? snow.depth : 0);

const COVER = { 0: 0, 1: 0, 2: 0.35, 3: 0.7, 23: 0.35, 25: 0.35, 26: 0, 30: 0, 31: 0, 32: 0.35, 33: 0.7, 43: 0.35, 44: 0.35, 45: 0.35 }; // of the sky, by the number of the report's picture. All others: all of it
/** The look a report describes. What falls, and how hard, is in its words. Nothing is made up: ground is white only where snow was measured,
 *  and wet only while rain falls. 'Precipitation' may be either, and a thunderstorm may be dry, so then there are only clouds. */
export function lookOf({ code, words: { en } }, depth = 0) {
  const says = (what) => what.test(en), low = says(/patches|shallow/i), hard = !says(/rain/i) && says(/drizzle/i) ? 0.25 : says(/heavy/i) ? 1 : says(/light/i) ? 0.35 : 0.65;
  const rain = says(/rain|drizzle/i) ? hard : 0, flakes = says(/snow|flurries|ice pellets/i) && !says(/drifting/i) ? hard : 0, share = rain && flakes ? 0.6 : 1;
  const fog = low ? 0.45 : says(/fog/i) ? 1 : says(/mist/i) ? 0.6 : says(/haze|smoke|dust|sand|ash|blowing/i) ? 0.5 : 0;
  return {
    cloud: flakes && !rain ? 0.6 : low ? 0.35 : COVER[code] ?? 1, wet: rain ? 1 : 0, snow: within((depth - 1) / 3), fog: Math.max(fog, 0.18 * rain, flakes && 0.1 + 0.35 * flakes),
    rain: rain * share, flakes: flakes * share,
  };
}
