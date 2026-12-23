// Our own base map style, so the whole city can move between day and night.
import { air, rgb } from './light.js';

const NIGHT = { land: '#0f1927', grass: '#12251f', wood: '#0e1f1c', water: '#060f1c', walk: '#152231', road: '#1e2d3e', tar: '#1e2d3e', mark: '#5f7081', major: '#29394d', lane: '#50606f', build: '#31445c', glass: '#0d1622', text: '#c6d4e0', halo: '#0a1420', sky: '#060d19', horizon: '#1d3654', bus: '#4d6a85', bed: '#1c2836', rail: '#7f93a7', deck: '#46586b', sun: '#8fb2ee', shine: 0.3, soft: '#a9c0ea', fill: 0.62 };
const DUSK = { land: '#343b58', grass: '#2f4a4a', wood: '#294241', water: '#274574', walk: '#3d4564', road: '#4a5274', tar: '#474e6e', mark: '#a7aac2', major: '#596185', lane: '#8f93ae', build: '#8287a8', glass: '#33436f', text: '#fff3e6', halo: '#262c49', sky: '#2f4a86', horizon: '#f0a27a', bus: '#8f97b8', bed: '#4b4b63', rail: '#aea3b4', deck: '#9191ab', sun: '#ffb07c', shine: 0.62, soft: '#a4afe2', fill: 0.62 };
const GOLD = { land: '#d9cfc4', grass: '#b9c29d', wood: '#a3b38f', water: '#86a9c4', walk: '#e6dccf', road: '#f3e9db', tar: '#c5b9af', mark: '#fbf1e4', major: '#f6ecde', lane: '#c3b8ab', build: '#f1e2cf', glass: '#8a9cb4', text: '#33394a', halo: '#f5ece0', sky: '#7ba4cf', horizon: '#f8cd9c', bus: '#8f97a8', bed: '#a99c8f', rail: '#776f72', deck: '#cfc4b8', sun: '#ffbe7d', shine: 0.52, soft: '#e9e0e4', fill: 0.88 };
const DAY = { land: '#dfe3de', grass: '#c6dcb8', wood: '#b3cfa8', water: '#8abbd6', walk: '#eceeeb', road: '#fbfcfb', tar: '#c3c8ca', mark: '#ffffff', major: '#ffffff', lane: '#b9c1c5', build: '#e2ded5', glass: '#7ba0b8', text: '#2b3d4a', halo: '#f7f8f5', sky: '#62a8da', horizon: '#e2eef4', bus: '#8ba0ad', bed: '#b5aea2', rail: '#6d757b', deck: '#d0d1cc', sun: '#fff1d8', shine: 0.42, soft: '#e6edf4', fill: 0.78 };

/** Something between two colours, or between two numbers. */
export const mix = (a, b, u) => { if (typeof a === 'number') return a + (b - a) * u; const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round((v + (q[i] - v) * u) * 255).toString(16).padStart(2, '0')).join('')}`; };
const blend = (a, b, u) => Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], u)]));

/** Palette for a sun altitude in degrees. */
export function palette(alt) {
  if (alt <= -9) return NIGHT;
  if (alt < -1) return blend(NIGHT, DUSK, (alt + 9) / 8);
  // Text switches from light to dark in one step: halfway greys are unreadable.
  if (alt < 3) return { ...blend(DUSK, GOLD, (alt + 1) / 4), ...(alt > 1 ? { text: GOLD.text, halo: GOLD.halo } : { text: DUSK.text, halo: DUSK.halo }) };
  if (alt < 12) return blend(GOLD, DAY, (alt - 3) / 9);
  return DAY;
}

const FOG = 0.72; // haze starts at 1 / (1 - FOG) times the distance to the middle of the view
const font = ['Noto Sans Regular'], bold = ['Noto Sans Bold'];
const majors = ['motorway', 'trunk', 'primary'], streets = ['secondary', 'tertiary', 'minor'];

// Buildings on the map that trains run through: the outer walls of some stations (Main Street-Science World, Davies, Clareview,
// Lawrence West, Mount Dennis, Grand-Moulin) and the pylons of the SkyBridge. Without them, one sees the train at its platform.
// Neighbouring buildings of the same height often share one number, so only those with a number to themselves can be left out.
const SHELLS = [3638383702, 7353119212, 14533023032, 438109182, 14317317312, 9096940932, 11204583920,
  688997700, // Hurdman in Ottawa. The other piece with this number lies in the margin of a tile, where it is not drawn
];
// Others stay, but are drawn only from so many metres up, because the map has them too low for a train to pass under: number, metres.
const RAISED = [
  9517777782, 5.5, // the footbridge across the tracks west of Union Station in Toronto
  1095996240, 12.5, // six towers around Main Street-Science World in Vancouver, one of them with the Expo Line running through its foot
  5861089190, 5, // fifteen pieces of the +15 walkways in downtown Calgary, one of them across 7 Avenue at 3 Street
];
// What stands on the ground below them all the same: number, then outlines. First the five towers nothing runs through, then the walls on both sides of the tracks.
const FEET = [[1095996240,
  [[-123.10836, 49.26976], [-123.108, 49.26975], [-123.10801, 49.26946], [-123.10837, 49.26946]],
  [[-123.10239, 49.27177], [-123.10246, 49.27176], [-123.10243, 49.27173], [-123.10235, 49.27172], [-123.10236, 49.27167], [-123.10239, 49.27161], [-123.10251, 49.27148], [-123.10262, 49.27143], [-123.10269, 49.27149], [-123.10272, 49.2715], [-123.10272, 49.27148], [-123.10292, 49.27147], [-123.10292, 49.27157], [-123.1029, 49.27163], [-123.10286, 49.27168], [-123.10271, 49.2718], [-123.1026, 49.27185], [-123.10245, 49.2719]],
  [[-123.10066, 49.27362], [-123.10025, 49.27361], [-123.10027, 49.27321], [-123.10067, 49.27328]],
  [[-123.10045, 49.27895], [-123.10008, 49.27894], [-123.1001, 49.27871], [-123.10047, 49.27872]],
  [[-123.10094, 49.27337], [-123.10096, 49.27332], [-123.10146, 49.27341], [-123.10146, 49.27343], [-123.10114, 49.27343]],
  [[-123.10101, 49.27318], [-123.10103, 49.27314], [-123.10128, 49.27316], [-123.10148, 49.2732], [-123.10148, 49.27326]],
]];

/** Towns and neighbourhoods in the reader's language, where the map knows it. */
export const placeNames = (lang) => ['coalesce', ['get', `name:${lang}`], ['get', 'name']];

/** `latitude` sets the scale, so that roads keep their real width at street level. */
export function style(latitude) {
  const src = { source: 'osm' }, scale = (512 * 2 ** 14) / (40075016.7 * Math.cos((latitude * Math.PI) / 180)); // pixels per metre at zoom 14
  const is = (k, ...v) => ['in', ['get', k], ['literal', v]], open = ['!=', ['get', 'brunnel'], 'tunnel'];
  /** Real width in metres from zoom 14 up; a fixed width in pixels further out. */
  const wide = (metres, far = []) => ['interpolate', ['exponential', 2], ['zoom'], ...far, 14, ['*', metres, scale], 22, ['*', metres, scale * 256]];
  const size = ['match', ['get', 'class'], 'motorway', 12, 'trunk', 13, 'primary', 14.5, 'secondary', 12.5, 'tertiary', 10.5, 8], round = { 'line-cap': 'round', 'line-join': 'round' };
  const tall = (f, seed) => ['interpolate', ['linear'], ['zoom'], 13, seed, 13.8, ['+', f, seed]], own = ['*', ['%', ['to-number', ['id'], 0], 97], 0.0001]; // see light.js
  const fade = ['interpolate', ['linear'], ['zoom'], 16, 1, 17, 0]; // up close there are platforms
  const post = ['interpolate', ['linear'], ['zoom'], 18, 1, 19, 0]; // and stop signs
  const solid = { 'fill-extrusion-height': tall(['coalesce', ['get', 'render_height'], 5], 0), 'fill-extrusion-base': tall(['match', ['id'], ...RAISED, ['coalesce', ['get', 'render_min_height'], 0]], own) }, standing = ['all', ['!=', ['get', 'hide_3d'], true], ['!', ['in', ['id'], ['literal', SHELLS]]]];
  const built = { type: 'fill-extrusion', minzoom: 13, paint: { ...solid, 'fill-extrusion-color': ['to-color', ['get', 'colour'], '#808080'] } };
  const feet = FEET.flatMap(([id, ...outlines]) => outlines.map((o) => ({ type: 'Feature', id: id % 97, properties: { render_height: RAISED[RAISED.indexOf(id) + 1] }, geometry: { type: 'Polygon', coordinates: [[...o, o[0]]] } }))); // with this number, `own` gives them the windows of what they carry
  const casts = ['>=', ['coalesce', ['get', 'render_height'], 5], ['step', ['zoom'], 13, 15, 0]]; // from afar, shadows of houses cost much and show little
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      routes: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      stops: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      stations: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      picked: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      feet: { type: 'geojson', data: { type: 'FeatureCollection', features: feet } },
    },
    layers: [
      { id: 'land', type: 'background' },
      { id: 'grass', type: 'fill', ...src, 'source-layer': 'landcover', filter: is('class', 'grass') },
      { id: 'green', type: 'fill', ...src, 'source-layer': 'landuse', filter: is('class', 'cemetery', 'pitch', 'playground', 'track') },
      { id: 'wood', type: 'fill', ...src, 'source-layer': 'landcover', filter: is('class', 'wood') },
      { id: 'water', type: 'fill', ...src, 'source-layer': 'water' },
      { id: 'stream', type: 'line', ...src, 'source-layer': 'waterway', minzoom: 12, filter: open, paint: { 'line-width': wide(5, [12, 0.5]) } },
      { id: 'path', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 15, filter: ['all', is('class', 'path', 'service', 'track', 'pier'), open], paint: { 'line-width': wide(['match', ['get', 'class'], 'service', 4.5, 2]) } },
      { id: 'walk', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 15, layout: round, filter: ['all', is('class', ...streets, 'primary'), open], paint: { 'line-width': wide(['+', size, 6]) } },
      { id: 'road', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 11.5, layout: round, filter: ['all', is('class', ...streets), open], paint: { 'line-width': wide(size, [11.5, 0.3]) } },
      { id: 'major', type: 'line', ...src, 'source-layer': 'transportation', layout: round, filter: ['all', is('class', ...majors), open], paint: { 'line-width': wide(size, [8, 0.5, 11, 1.1]) } },
      { id: 'lane', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 17, filter: ['all', is('class', 'primary', 'secondary', 'tertiary'), open], paint: { 'line-width': wide(0.18), 'line-dasharray': [17, 33] } },
      { id: 'bus-routes', type: 'line', source: 'routes', filter: ['get', 'road'], layout: { 'line-join': 'round' }, paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.5, 14, 1.4], 'line-opacity': 0.12 } }, // faint, because variants of a route share most streets
      ...['only-route', 'picked-route'].map((id) => ({ id, type: 'line', source: 'routes', filter: ['==', ['get', 'shape'], -1], layout: round, paint: { 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 14, 3.5, 17, 6, 20, 26], 'line-color': '#ffd23f', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.5, 1, 18.5, 0.35] } })),
      { id: 'street-name', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 14.6, filter: is('class', 'primary', 'secondary', 'tertiary', 'minor', 'trunk'), layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['get', 'name'], 'text-font': font, 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10, 17, 13, 20, 26], 'text-letter-spacing': 0.03, 'text-padding': 12, 'text-max-angle': 30 } },
      { id: 'bus-stops', type: 'circle', source: 'stops', minzoom: 14.5, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14.5, 1.5, 17, 3.5], 'circle-stroke-width': 1, 'circle-opacity': post, 'circle-stroke-opacity': post } },
      { id: 'shade', type: 'fill-extrusion', ...src, 'source-layer': 'building', minzoom: 13, filter: ['all', standing, casts], paint: { ...solid, 'fill-extrusion-base': tall(['coalesce', ['get', 'render_min_height'], 0], own), 'fill-extrusion-color': '#000000', 'fill-extrusion-vertical-gradient': false } }, // a shadow begins at the ground
      { id: 'building', ...src, 'source-layer': 'building', filter: standing, ...built },
      { id: 'feet', source: 'feet', ...built },
      { id: 'station-dot', type: 'circle', source: 'stations', minzoom: 10, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 1.5, 13, 3.5, 16, 7], 'circle-color': '#ffffff', 'circle-stroke-color': '#101c2b', 'circle-stroke-width': 1.5, 'circle-opacity': fade, 'circle-stroke-opacity': fade } },
      { id: 'place', type: 'symbol', ...src, 'source-layer': 'place', maxzoom: 13.5, filter: is('class', 'city', 'town', 'suburb'), layout: { 'text-field': placeNames('en'), 'text-font': font, 'text-size': ['match', ['get', 'class'], 'city', 15, 'town', 13, 11], 'text-padding': 12 } },
      { id: 'station-name', type: 'symbol', source: 'stations', minzoom: 12, layout: { 'text-field': ['get', 'name'], 'text-font': bold, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 15, 13, 18, 16], 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-padding': 5, 'text-max-width': 8 } },
      { id: 'picked-ring', type: 'circle', source: 'picked', paint: { 'circle-radius': 12, 'circle-color': '#101c2b', 'circle-stroke-color': '#ffd23f', 'circle-stroke-width': 4 } },
      { id: 'picked-dot', type: 'circle', source: 'picked', paint: { 'circle-radius': 6.5, 'circle-color': '#ffffff' } },
    ],
  };
}

/** Only the most detailed tiles know how tall buildings are, so ask for those further out than MapLibre would:
 *  up to `reach` metres from the camera, and in any case a little past the middle of the view, which is further
 *  away in a tall window. Distances arrive as a share of the way around the world. */
export function detail(latitude, reach) {
  const limit = reach / (40075016.7 * Math.cos((latitude * Math.PI) / 180));
  return (zoom, flat, up, middle) => {
    const far = Math.hypot(flat, up), usual = zoom + Math.log2(middle / far) + Math.log2(up / far) / 2 + 0.07;
    return zoom > 12.9 && far < Math.min(Math.max(limit, middle * 1.35), middle * 2.2) ? Math.max(14, usual) : usual;
  };
}

/** `sun`: { alt, az, strength, shadow }, the light to draw by. After dark that is the moon. `ground`: how wet it is, how much snow
 *  lies on it and in what colour, how much of the sun `cloud` hides, and how close `fog` brings the haze (weather.js). */
export function paint(map, p, sun, { cloud, wet, snow, cover, fog }) {
  const set = (l, k, v) => map.setPaintProperty(l, k, v), start = mix(FOG, 0.02, fog);
  set('land', 'background-color', p.land); set('water', 'fill-color', p.water); set('stream', 'line-color', p.water);
  set('grass', 'fill-color', p.grass); set('green', 'fill-color', p.grass); set('wood', 'fill-color', p.wood);
  for (const l of ['walk', 'path']) set(l, 'line-color', p.walk);
  const down = (far, close) => ['interpolate', ['linear'], ['zoom'], 16.5, far, 18.2, close]; // white streets on the map are asphalt once you stand on them
  set('road', 'line-color', down(p.road, p.tar)); set('major', 'line-color', down(p.major, p.tar)); set('lane', 'line-color', down(p.lane, p.mark)); set('bus-routes', 'line-color', p.bus);
  set('bus-stops', 'circle-color', p.land); set('bus-stops', 'circle-stroke-color', p.bus);
  for (const l of ['place', 'station-name', 'street-name']) { set(l, 'text-color', p.text); set(l, 'text-halo-color', p.halo); set(l, 'text-halo-width', l === 'street-name' ? 1 : 1.6); }
  set('street-name', 'text-opacity', ['interpolate', ['linear'], ['zoom'], 18.4, 0.75, 19, 0]); // unreadable from the ground
  set('shade', 'fill-extrusion-opacity', sun.shadow);
  map.setLayoutProperty('shade', 'visibility', sun.shadow > 0.02 ? 'visible' : 'none');
  map.setSky({ 'sky-color': p.sky, 'horizon-color': p.horizon, 'fog-color': p.horizon, 'sky-horizon-blend': Math.min(1, 0.6 + 2 * fog * fog), 'horizon-fog-blend': 0.6, 'fog-ground-blend': start }); // thin haze stays low, so that skylines show against the sky. Fog fills it
  map.setLight({ anchor: 'map', position: [1.15, sun.az, 90 - sun.alt], color: p.sun, intensity: p.shine * sun.strength, 'ambient-color': p.soft, 'ambient-intensity': p.fill });
  air.depth[1] = sun.shadow; air.fog[2] = start;
  const alt = (sun.alt * Math.PI) / 180, az = (sun.az * Math.PI) / 180, flat = Math.cos(alt);
  for (const [name, v] of Object.entries({ weather: [wet, snow, cloud], cover: rgb(cover), haze: rgb(p.horizon), build: rgb(p.build), glass: rgb(p.glass), bed: rgb(p.bed), rail: rgb(p.rail), deck: rgb(p.deck), ink: rgb(p.halo), beam: rgb(p.sun), soft: [...rgb(p.soft), p.fill], sun: [Math.sin(az) * flat, Math.cos(az) * flat, Math.sin(alt), p.shine * sun.strength] })) Object.assign(air[name], v);
}
