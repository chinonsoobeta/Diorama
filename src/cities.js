import { ROAD } from './network.js';
import { say, lang } from './words.js';
// Everything that differs between cities. Regions are grouped along fare-zone boundaries
// and labelled with the places they cover. Names are in English here; french.js has the others.
const view = (lon, lat, zoom, pitch = 50, bearing = 0) => ({ center: [lon, lat], zoom, pitch, bearing });
// A car is `len` by `wid` by `hgt` metres. Zoomed out, it is drawn at least `pxL` by `pxW` pixels, times LARGE in scene.js.
const bus = { look: 'bus', cars: 1, len: 12, wid: 2.6, hgt: 3.2, pxL: 6, pxW: 2.8 }, rapid = { look: 'bus', cars: 1, len: 18, wid: 2.6, hgt: 3.3, pxL: 9, pxW: 4 };
/** 'TUNNEY'S PASTURE' -> 'Tunney's Pasture', leaving initials and quadrants alone. */
const INITIALS = new Set(['NW', 'NE', 'SW', 'SE', 'MAX', 'CFIA', 'ACIA', 'NAIT', 'SAIT', 'GO', 'BRT', 'LRT', 'YMCA', 'WEM', 'II', 'III']);
const title = (s) => s.replace(/[A-ZÀ-Þ][A-ZÀ-Þ'’]+(?![a-z])/g, (w) => (INITIALS.has(w) ? w : w[0] + w.slice(1).toLowerCase()));
/** Titles names published entirely in capitals, and leaves the rest as they are. */
const calm = (s) => (/[A-Z][a-zà-ÿ]/.test(s) ? s : title(s)).replace(/\bMc([a-z])/g, (_, a) => `Mc${a.toUpperCase()}`).replace(/\b([LD]['’])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase());
const small = (s) => s.replace(/ (At|Of|To|And|Opposite) /g, (w) => w.toLowerCase());
const TOWARD = { N: 'northbound', S: 'southbound', E: 'eastbound', W: 'westbound', NB: 'northbound', SB: 'southbound', EB: 'eastbound', WB: 'westbound', NORTH: 'northbound', SOUTH: 'southbound', EAST: 'eastbound', WEST: 'westbound' };
const toward = (h) => calm(h.trim()).replace(/ (Nb|Sb|Eb|Wb|North|South|East|West)$/, (w) => ` ${TOWARD[w.trim().toUpperCase()]}`).replace(/ (north|south|east|west)bound$/i, (w) => ` ${say(w.trim().toLowerCase())}`);
const BOUND = { N: 'Northbound', S: 'Southbound', E: 'Eastbound', W: 'Westbound', Nord: 'Northbound', Sud: 'Southbound', Est: 'Eastbound', Ouest: 'Westbound' };
/** 'Cambie St @ W 37 Ave' as people say it. */
const corner = (s) => s.trim().replace(/\s+/g, ' ').replace(/^@ /, '').replace(/ ?@ ?/g, lang === 'fr' ? ' / ' : ' at ');
/** The half of a bilingual name, 'Airport ~ Aéroport', in the reader's language. */
const half = (s) => { const [en, fr] = s.split(' ~ '); return (lang === 'fr' && fr) || en; };
/** What a stop's published name says beside the place itself: which way its buses go, or which bay they use. */
export function aside(name) {
  const way = name.match(/^(North|South|East|West)bound\b|^([NSEW])B | - (North|South)bound$| ([NSEW])B$/), bay = name.match(/(?:(?:(?:@|at|Bus) Bay|[Qq]uai:?) +(?=\d)|^(?:Quai local|QUAI LOCAL) .*#)(\w+)\)?(?: \(sur rue\))?$|(?:Terminal(?: Stop)?|^[^a-z/]+) +(\d?[A-K])$/), gate = name.match(/ Porte ([A-Z]\d+)$/);
  return way ? say(BOUND[way[2] ?? way[4] ?? (way[1] ?? way[3])[0]]) : gate ? say('Gate {n}', { n: gate[1] }) : bay ? say('Bay {n}', { n: bay[1] ?? bay[2] }) : '';
}
/** Destinations as the agencies around Toronto write them. */
const LOCAL_HEADS = {
  miway: (h) => { // '66 N Mclaughlin To Sheridan College', '107 S Express Malton Exp'
    const [, dir, rest] = h.match(/^\S+ (?:([NSEW]) )?(.*)$/) ?? [null, null, h], end = rest.split(' To ')[1];
    return (end || `${rest.replace(/^Express (.*) Exp$/, '$1 Express')}${dir ? ` ${say(TOWARD[dir])}` : ''}`).replace(/\bGo\b/g, 'GO').replace(/\bSs\b/g, 'SS').replace(/\bCc\b/g, 'CC').replace(/\bMc([a-z])/g, (_, a) => `Mc${a.toUpperCase()}`);
  },
  brampton: (h) => small(toward(h.replace(/^\d+[A-Z]? /, ''))).replace('Zum', 'Züm').replace(/\bGo\b/g, 'GO').replace(/ (Am|Pm)$/, (w) => w.toLowerCase()),
  durham: (h) => h.replace(/^[A-Z]\d? - /, ''),
  hamilton: (h) => calm(h.replace(/^\d+[A-Za-z]? - /, '')),
};
const articulated = { look: 'tram', cars: 5, len: 6, wid: 2.6, hgt: 3.7, pxL: 3, pxW: 4.5 }, coaches = { look: 'bilevel', cars: 8, len: 26, wid: 3, hgt: 4.8, pxL: 4, pxW: 5 };
const plain = (n) => n.replace(/^Station /, '').replace(/ - Quai.*$/, '').replace(/ -\s*Zone \w$/, '');
const metro = { cars: 9, len: 17, wid: 2.5, hgt: 3.6, pxL: 3, pxW: 5 };

/** Where the licences named under `legal` and `credit` can be read. TransLink's isn't here, because its terms rule out using its web address. */
export const LICENCES = {
  'Open Government Licence – Toronto': 'https://open.toronto.ca/open-data-licence/',
  'City of Hamilton’s Open Data Licence': 'https://www.hamilton.ca/city-council/data-maps/open-data/open-data-licence-terms-and-conditions',
  'permission of Metrolinx': 'https://www.gotransit.com/en/partner-with-us/software-developers', 'Open Government Licence - Ontario - Metrolinx': 'https://assets.metrolinx.com/image/upload/v1663237565/Documents/Metrolinx/Open-Government-Licence-Ontario-Metrolinx.pdf', 'Licence du gouvernement ouvert – Ontario – Metrolinx': 'https://assets.metrolinx.com/image/upload/v1663240408/Documents/Metrolinx/Open-Government-Licence-Ontario-Metrolinx-FR.pdf',
  'City of Mississauga’s terms': 'https://mississauga.maps.arcgis.com/sharing/rest/content/items/961c790805c14d8da258ec91bf4117e3/data', 'conditions de la Ville de Mississauga': 'https://mississauga.maps.arcgis.com/sharing/rest/content/items/961c790805c14d8da258ec91bf4117e3/data',
  'City of Brampton': 'https://geohub.brampton.ca/pages/brampton-transit', 'Ville de Brampton': 'https://geohub.brampton.ca/pages/brampton-transit', 'The Regional Municipality of Durham’s Open Data Licence': 'https://www.durhamregiontransit.com/about-us/open-data/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'Société de transport de Montréal': 'https://www.stm.info/a-propos/documents-donnees/donnees-ouvertes', exo: 'https://exo.quebec/fr/a-propos/donnees-ouvertes',
  'Réseau express métropolitain': 'https://donnees.artm.quebec/catalogue/dataset/offres-de-service-planifie-du-reseau-express-metropolitain', 'Société de transport de Laval': 'https://stlaval.ca/affaires/donnees-ouvertes',
  'Open Government Licence – City of Calgary': 'https://data.calgary.ca/d/Open-Data-Terms/u45n-7awa',
  'Open Government Licence – City of Edmonton': 'https://data.edmonton.ca/stories/s/City-of-Edmonton-Open-Data-Terms-of-Use/msh8-if28/',
  'Open Government Licence – City of Ottawa': 'https://open.ottawa.ca/pages/open-data-licence', 'Licence du gouvernement ouvert – Ville d’Ottawa': 'https://ouverte.ottawa.ca/pages/licence-et-normes-du-programme',
  'under licence': 'https://www.regionofwaterloo.ca/government-and-council/transparency-and-accountability/open-data/',
  OpenStreetMap: 'https://www.openstreetmap.org/copyright', OpenMapTiles: 'https://openmaptiles.org/',
  'software licences': 'licences.txt', 'licences des logiciels': 'licences.txt', 'licence for the track data': 'data/licence.txt', 'licence des tracés': 'data/licence.txt',
  'Data Server End-use Licence': 'https://eccc-msc.github.io/open-data/en/licence/', 'licence d’utilisation finale du serveur de données': 'https://eccc-msc.github.io/open-data/fr/licence/',
};

// body: real sizes in metres, with a minimum size in screen pixels so vehicles stay visible zoomed out.
// `look` picks how it is painted (vehicles.js); without one it is a metro train.
// name: as people know the line. short: on a small button or badge, where that differs.
// brief: the city on a phone. place: after a date. groups: the lines as the list shows them. live: the lines with live reports, if any.
// note, source: the same in a sentence, and in a few words for the time bar. rail: vehicles that are not buses, one and several, where they are not all trains.
// agencies: whose timetable ends before the city's own, in the middle of a sentence.
// rides: to try, from the city menu or from a link such as map.html?city=vancouver&ride=expo. at: a spot worth seeing, on `lines` (the keys that
// routes get below). bearing: roughly the way a vehicle heads there, if only one way counts. lead, stay: seconds before and after the spot at which
// one can get on, if not the usual (rides.js). shots: what cinematic mode shows of it, best first: a camera, and from where to where, in metres along the
// line from the spot, before it negative. A camera that isn't there, or a stretch, has buildings, water or something else in the way.
// legal: sentences the licences require, word for word. credit: the rest of the sources.
// shown: they stand on the map at all times, the first for the timetable and the second for live reports. TransLink's terms ask for that; without `shown` they are only among the sources.
// weather: where Environment and Climate Change Canada looks at the sky, and where the depth of the snow is measured, by the numbers it gives them.
// head, stop, station and route turn published names into readable ones.
export const CITIES = {
  vancouver: {
    name: 'Vancouver', place: 'in Vancouver', live: ['bus', 'rapid'], sun: [49.25, -123], weather: { sky: 'bc-74', ground: '1108910' },
    // B.C. stays on UTC-7 all year. A fixed offset is right even where time zone data is out of date.
    zone: 'Etc/GMT+7',
    modes: [
      { key: 'expo', name: 'Expo Line', short: 'Expo', route: '30053', color: '#4b8dff', body: { cars: 4, len: 17, wid: 2.7, hgt: 3.4, pxL: 5, pxW: 5 } },
      { key: 'millennium', name: 'Millennium Line', short: 'Millennium', route: '30052', color: '#ffd23f', body: { cars: 2, len: 17, wid: 2.7, hgt: 3.4, pxL: 7, pxW: 5 } },
      { key: 'canada', name: 'Canada Line', short: 'Canada', route: '13686', color: '#19c3c9', body: { cars: 2, len: 20, wid: 3, hgt: 3.6, pxL: 7, pxW: 5 } },
      { key: 'wce', name: 'West Coast Express', color: '#c07be0', body: { look: 'bilevel', cars: 6, len: 26, wid: 3, hgt: 4.8, pxL: 5, pxW: 5 } },
      { key: 'seabus', name: 'SeaBus', color: '#ff8a70', body: { look: 'ferry', cars: 1, len: 34, wid: 12.5, hgt: 7, pxL: 17, pxW: 8 } },
      { key: 'rapid', name: 'Express buses', short: 'Express', color: '#5fd06f', body: rapid },
      { key: 'bus', name: 'Local buses', short: 'Local', color: '#d5dfe8', body: bus },
    ],
    groups: [['SkyTrain', ['expo', 'millennium', 'canada']], ['Train and ferry', ['wce', 'seabus']], ['Buses', ['bus', 'rapid']]],
    note: 'I use live reports for buses and the timetable for trains and ferries.', source: 'Live buses, scheduled trains and ferries', rail: ['{n} train or ferry', '{n} trains and ferries'],
    start: view(-123.108, 49.272, 13.1, 62, -28), bounds: [[-124.4, 48.7], [-121.4, 49.9]],
    regions: [
      { 'All of Metro Vancouver': view(-122.95, 49.225, 10.3) },
      { 'UBC/Vancouver': view(-123.145, 49.255, 12) },
      { 'Burnaby/New Westminster': view(-122.955, 49.235, 12), Richmond: view(-123.13, 49.172, 12.3), 'North Vancouver/West Vancouver': view(-123.1, 49.325, 12) },
      { 'Coquitlam/Port Moody': view(-122.81, 49.273, 12), 'Pitt Meadows/Maple Ridge': view(-122.63, 49.222, 12), 'Surrey/White Rock': view(-122.82, 49.12, 11.4), Delta: view(-123.02, 49.08, 11.6), Langley: view(-122.63, 49.11, 11.8) },
    ],
    rides: [
      { key: 'seabus', name: 'Cross Burrard Inlet on the SeaBus', lines: ['seabus'], at: [-123.09949, 49.2956], bearing: 216, lead: 350, stay: 150, shots: [['above', -600, 1240], ['street', 0, 1060]] },
      { key: 'expo', name: 'Ride the Expo Line into downtown', lines: ['expo'], at: [-123.09627, 49.27219], bearing: 284, lead: 75, shots: [['driver', -1550, 280], ['above', -1300, 450], ['street', 480, 1280]] },
      { key: 'canada', name: 'Cross the Fraser River on the Canada Line', lines: ['canada'], at: [-123.1177, 49.2029], bearing: 0, lead: 150, shots: [['driver', -950, 700], ['above', -1000, 700], ['street', -950, 700]] },
      { key: 'brentwood', name: 'See Brentwood’s towers from the Millennium Line', lines: ['millennium'], at: [-122.99713, 49.26625], bearing: 272, lead: 150, stay: 60, shots: [['above', -1000, 300], ['driver', -1090, 300], ['street', -1000, 300]] },
    ],
    shown: true, legal: ['Route and arrival data used in this product or service is provided by permission of TransLink. TransLink assumes no responsibility for the accuracy or currency of the Data used in this product or service.', 'Some of the data used in this product or service is provided by permission of TransLink. TransLink assumes no responsibility for the accuracy or currency of the Data used in this product or service.'], credit: [],
    stop: (s) => corner(s[0].replace(/ @ (Platform.*|Bay \w+|West Coast Express)$/, '').replace(/^(North|South|East|West)bound /, '')),
    station: (s, parent) => (parent?.[0] ?? s[0].replace(/ @ .*$/, '').replace(/ (North|South|East|West)bound$/, '')).replace(/ Station$/, ''),
    head: (h, r) => (h.match(/\bTo (.+)$/)?.[1] ?? h.replace(new RegExp(`^${r.short}\\s+`), '')).replace(/\s+/g, ' '),
  },
  montreal: {
    name: 'Montréal', place: 'in Montréal', agencies: { rem: 'the REM', laval: 'Laval’s buses' }, live: false, sun: [45.52, -73.62], weather: { sky: 'qc-147', ground: '7024745' }, zone: 'America/Toronto',
    modes: [
      { key: 'green', name: 'Green Line', short: 'Green', route: '1', color: '#00b300', body: metro },
      { key: 'orange', name: 'Orange Line', short: 'Orange', route: '2', color: '#f07a24', body: metro },
      { key: 'yellow', name: 'Yellow Line', short: 'Yellow', route: '4', color: '#ffd900', body: metro },
      { key: 'blue', name: 'Blue Line', short: 'Blue', route: '5', color: '#0095e6', body: { ...metro, cars: 6 } },
      { key: 'rem', name: 'REM', color: '#b5e655', body: { cars: 4, len: 19, wid: 2.9, hgt: 3.9, pxL: 5, pxW: 5 } },
      { key: 'exo', name: 'exo trains', short: 'exo', color: '#ff7f9f', body: coaches },
      { key: 'rapid', name: 'Express buses', short: 'Express', color: '#c990ea', body: rapid },
      { key: 'bus', name: 'Montréal and exo buses', short: 'Montréal and exo', color: '#d5dfe8', body: bus },
      { key: 'laval', name: 'Laval buses', short: 'Laval', color: '#6f9bff', body: bus },
      { key: 'longueuil', name: 'Longueuil buses', short: 'Longueuil', color: '#e8736a', body: bus },
    ],
    groups: [['Métro', ['green', 'orange', 'yellow', 'blue']], ['Trains', ['rem', 'exo']], ['Buses', ['bus', 'rapid', 'laval', 'longueuil']]],
    start: view(-73.566, 45.506, 13.4, 62, -35), bounds: [[-75.1, 44.9], [-72.4, 46.3]],
    regions: [
      { 'All of Greater Montréal': view(-73.65, 45.51, 10.6) },
      { Montréal: view(-73.6, 45.515, 12), 'Dorval/Pointe-Claire': view(-73.8, 45.465, 12) },
      { Laval: view(-73.73, 45.565, 12), 'Longueuil/Brossard': view(-73.48, 45.49, 12) },
      { 'Deux-Montagnes': view(-73.9, 45.54, 12.8), 'Saint-Jérôme': view(-74.0, 45.775, 12.5), 'Vaudreuil-Dorion': view(-74.03, 45.4, 12.3), Mascouche: view(-73.61, 45.73, 12.2), 'Candiac/La Prairie': view(-73.51, 45.395, 12.3), 'Mont-Saint-Hilaire': view(-73.21, 45.55, 12.3) },
    ],
    rides: [
      { key: 'rem', name: 'Cross the St. Lawrence on the REM', lines: ['rem'], at: [-73.5138, 45.4691], bearing: 278, lead: 80, shots: [['driver', -1550, 1700], ['above', -1550, 1850], ['street', -1550, 1700]] },
      { key: 'downtown', name: 'Ride the REM into downtown', lines: ['rem'], at: [-73.55613, 45.49424], bearing: 344, lead: 60, shots: [['driver', -1000, 550], ['above', -800, 550], ['street', -1000, 500]] },
      { key: 'mount-royal', name: 'Cross Mount Royal on the 11 bus', lines: ['bus/11'], at: [-73.593, 45.513], stay: 120, shots: [['above', -450, 400], ['street', -650, 650], ['driver', -650, 600]] },
      { key: 'old-montreal', name: 'See Old Montréal from the 50 bus', lines: ['bus/50'], at: [-73.5539, 45.5019], stay: 60, shots: [['street', -250, 320], ['above', -250, 320], ['driver', -250, 320]] },
    ],
    legal: [], credit: ['Timetables: Société de transport de Montréal, exo and Réseau express métropolitain (data from Pulsar), all three CC BY 4.0, plus Société de transport de Laval and Réseau de transport de Longueuil.'],
    stop: (s) => (s[3] ? plain(s[0]) : s[0]).replace(/( -)? ([Qq]uai:? (\d\w*|taxi)|Porte [A-Z]\d+)( \(sur rue\))?$| \(Aile [^)]*\)$/, ''),
    station: (s) => plain(s[0]),
    head: (h, r) => (['exo', 'laval', 'longueuil'].includes(r.kind) ? h : plain(h).replace(/^(Est|Ouest|Nord|Sud)(?= via |$)/, (w) => say(BOUND[w]))),
    route: (r) => (r.kind === 'metro' ? '' : r.name.replace(/\b(A\d|\d\d) - /g, '')),
    badge: (r) => (r.kind === 'exo' ? `exo${r.name.slice(0, 2) - 10}` : null), // published as '11 - Vaudreuil/Hudson', known as exo1
  },
  toronto: {
    name: 'Toronto', place: 'in Toronto', agencies: { go: 'GO trains and buses' }, live: ['streetcar', 'bus', 'rapid', 'miway', 'brampton', 'durham', 'hamilton'], sun: [43.7, -79.4], weather: { sky: 'on-143', ground: '6158355' }, zone: 'America/Toronto',
    modes: [
      { key: 'line1', name: 'Line 1 Yonge-University', short: '1', route: '1', color: '#ffcb2e', body: { cars: 6, len: 23, wid: 3.1, hgt: 3.7, pxL: 4, pxW: 5 } },
      { key: 'line2', name: 'Line 2 Bloor-Danforth', short: '2', route: '2', color: '#1fb35a', body: { cars: 6, len: 23, wid: 3.1, hgt: 3.7, pxL: 4, pxW: 5 } },
      { key: 'line4', name: 'Line 4 Sheppard', short: '4', route: '4', color: '#c45aa6', body: { cars: 4, len: 23, wid: 3.1, hgt: 3.7, pxL: 4, pxW: 5 } },
      { key: 'line5', name: 'Line 5 Eglinton', short: '5', route: '5', color: '#ff8b2b', body: { look: 'tram', cars: 10, len: 6, wid: 2.7, hgt: 3.7, pxL: 2, pxW: 5 } },
      { key: 'line6', name: 'Line 6 Finch West', short: '6', route: '6', color: '#9aa7b3', body: { look: 'tram', cars: 8, len: 6, wid: 2.7, hgt: 3.7, pxL: 2, pxW: 5 } },
      { key: 'streetcar', name: 'Streetcars', color: '#f0484f', body: articulated },
      { key: 'go', name: 'GO trains', short: 'GO', color: '#2ec4a0', body: { ...coaches, cars: 11, pxL: 3 } },
      { key: 'up', name: 'UP Express', color: '#c9a06a', body: { cars: 3, len: 26, wid: 3, hgt: 4, pxL: 6, pxW: 5 } },
      { key: 'gobus', name: 'GO buses', short: 'GO', color: '#7ad9c0', body: rapid },
      { key: 'rapid', name: 'TTC express buses', short: 'TTC express', color: '#c990ea', body: rapid },
      { key: 'bus', name: 'TTC buses', short: 'TTC', color: '#d5dfe8', body: bus },
      { key: 'miway', name: 'Mississauga buses', short: 'Mississauga', color: '#ff9b5c', body: bus },
      { key: 'brampton', name: 'Brampton buses', short: 'Brampton', color: '#6f9bff', body: bus },
      { key: 'durham', name: 'Durham buses', short: 'Durham', color: '#a4d65e', body: bus },
      { key: 'hamilton', name: 'Hamilton buses', short: 'Hamilton', color: '#e8b93a', body: bus },
    ],
    groups: [['Subway and light rail', ['line1', 'line2', 'line4', 'line5', 'line6']], ['Streetcars', ['streetcar']], ['Trains', ['go', 'up']], ['Buses', ['bus', 'rapid', 'gobus', 'miway', 'brampton', 'durham', 'hamilton']]],
    note: 'I use live reports for streetcars and all buses except GO. For the rest, I use the timetable.', source: 'Live buses and streetcars, scheduled trains', rail: ['{n} train or streetcar', '{n} trains and streetcars'],
    start: view(-79.386, 43.659, 13.4, 61, -17), bounds: [[-81.6, 42.6], [-77.7, 45.1]],
    regions: [
      { 'All of the Toronto region': view(-79.4, 43.72, 9.6), Toronto: view(-79.385, 43.7, 11.4) },
      { 'Mississauga/Brampton': view(-79.7, 43.64, 11.2), 'Vaughan/Markham': view(-79.43, 43.84, 11.5), 'Pickering/Oshawa': view(-78.97, 43.86, 11.2) },
      { 'Oakville/Burlington': view(-79.74, 43.39, 11.6), Hamilton: view(-79.87, 43.255, 12.3), 'Kitchener/Guelph': view(-80.37, 43.5, 11), Barrie: view(-79.68, 44.37, 12), 'Niagara Falls': view(-79.08, 43.11, 12) },
    ],
    rides: [
      { key: 'king', name: 'Take a King streetcar through downtown', lines: ['streetcar/504', 'streetcar/304'], at: [-79.37828, 43.6491], lead: 150, stay: 120, shots: [['street', -600, 600], ['driver', -600, 600]] },
      { key: 'valley', name: 'Cross the Don Valley on Line 2', lines: ['line2'], at: [-79.36324, 43.67534], bearing: 255, lead: 40, stay: 0, shots: [['above', -480, 400], ['driver', -300, 210]] },
      { key: 'union', name: 'Ride the UP Express into downtown', lines: ['up'], at: [-79.39916, 43.64083], bearing: 73, shots: [['driver', -1550, 440], ['street', -1550, 440]] },
      { key: 'lake', name: 'Follow a GO train along Lake Ontario', lines: ['go/LE'], at: [-79.13955, 43.77088], lead: 90, stay: 60, shots: [['above', -1220, 1220]] },
    ],
    legal: ['Contains information licensed under the Open Government Licence – Toronto.', 'Contains public sector Data made available under the City of Hamilton’s Open Data Licence.', 'Data used in this product or service is provided with the permission of Metrolinx. Metrolinx makes no representations or warranties of any kind, express or implied, with respect to the Data and assumes no responsibility for the accuracy or currency of the data used in this product or service.', 'Contains information licensed under the Open Government Licence - Ontario - Metrolinx.', 'Contains public sector information made available under The Regional Municipality of Durham’s Open Data Licence.'],
    credit: ['MiWay’s timetables and live reports are used on the City of Mississauga’s terms, which also apply to anyone who reuses this data.', 'Timetables and live reports for Brampton: Brampton Transit, City of Brampton (CC BY 4.0).'],
    stop: (s) => corner(small(calm(s[0]).replace(/ Station( -)? .*Platform.*$/, '').replace(/ ((at )?(Temporary |Lower )?Bus Bay|at Bay(?= \d)|Platform) \w+$| (North|South|East|West) Side$/i, '').replace(/(( Station)?) Stop [NSEW]B$/i, '$1').replace(/^(North|South|East|West)bound @ /, ''))).replace('Zum', 'Züm'),
    station: (s, parent) => (parent?.[0] ?? s[0]).replace(/^UP Express /, '').replace(/ GO(\/UP)?$/, '').replace(/ (Station|Stop)( - .*)?$/, '').replace(/^Union Station$/, 'Union'),
    head: (h, r) => LOCAL_HEADS[r.kind]?.(h) ?? (r.kind === 'go' || r.kind === 'gobus' ? h.replace(/^\w+ - /, '') : r.kind === 'up' ? h.replace(/^UP Express /, '') : h.split(/ towards /i).pop().trim()),
    route: (r) => (['subway', 'lrt', 'up'].includes(r.kind) || /^Route \d+$/.test(r.name) ? '' : r.name.replace('Zum', 'Züm')),
  },
  calgary: {
    // Alberta stays on UTC-6 all year, so this is fixed for the same reason as Vancouver's.
    name: 'Calgary', place: 'in Calgary', live: ['bus', 'rapid'], sun: [51.05, -114.07], weather: { sky: 'ab-52', ground: '3031094' }, zone: 'Etc/GMT+6',
    modes: [
      { key: 'red', name: 'Red Line', route: '201', color: '#f0484f', body: { cars: 4, len: 25, wid: 2.7, hgt: 3.8, pxL: 5, pxW: 5 } },
      { key: 'blue', name: 'Blue Line', route: '202', color: '#4b8dff', body: { cars: 4, len: 25, wid: 2.7, hgt: 3.8, pxL: 5, pxW: 5 } },
      { key: 'rapid', name: 'MAX and rapid buses', short: 'MAX and rapid', color: '#ffb03b', body: rapid },
      { key: 'bus', name: 'Local buses', short: 'Local', color: '#d5dfe8', body: bus },
    ],
    groups: [['CTrain', ['red', 'blue']], ['Buses', ['bus', 'rapid']]],
    note: 'I use live reports for buses and the timetable for the CTrain.', source: 'Live buses, scheduled trains',
    start: view(-114.074, 51.046, 13.2, 62, -20), bounds: [[-115, 50.6], [-113.2, 51.5]],
    regions: [
      { 'All of Calgary': view(-114.06, 51.04, 10.6), Downtown: view(-114.07, 51.047, 13.8) },
      { 'University/Tuscany': view(-114.18, 51.1, 12.2), 'Airport/Saddletowne': view(-113.98, 51.1, 12.2), 'Westbrook/69 Street': view(-114.15, 51.04, 12.8), 'Chinook/Somerset': view(-114.07, 50.95, 12) },
    ],
    rides: [
      { key: 'bow', name: 'Cross the Bow River on the Red Line', lines: ['red'], at: [-114.0837, 51.052], bearing: 168, lead: 150, shots: [['driver', -420, 680], ['street', -420, 680], ['above', -80, 390]] },
      { key: 'downtown', name: 'Ride the CTrain down 7 Avenue', lines: ['red', 'blue'], at: [-114.0668, 51.0467], stay: 120, shots: [['driver', -135, 380], ['street', -55, 170]] },
      { key: 'sunalta', name: 'Ride the Blue Line into downtown', lines: ['blue'], at: [-114.10449, 51.0449], bearing: 90, stay: 85, shots: [['driver', 440, 1150], ['street', 440, 1150], ['driver', -600, 340], ['street', -600, 340], ['above', 700, 1170]] },
    ],
    legal: ['Contains information licensed under the Open Government Licence – City of Calgary.'], credit: [],
    stop: (s) => corner(title(s[0].replace(/^[NSEW]B | [NSEW]B$/g, '').replace(/( Terminal)( Stop)? +[A-K]$/, '$1')).replace(/ \(Free Fare Zone\)$/, '').replace(' CTrain Station', ' Station')).replace('Yyc', 'YYC'),
    station: (s) => title(s[0].replace(/^[NSEW]B /, '')).replace(/ (CTrain )?Station.*$| \(Free Fare Zone\)$/, ''),
    head: (h) => title(h.trim()).replace(/ Station$/, ''),
  },
  edmonton: {
    name: 'Edmonton', place: 'in Edmonton', live: ['bus', 'rapid'], sun: [53.54, -113.49], weather: { sky: 'ab-71', ground: '3012209' }, zone: 'Etc/GMT+6',
    modes: [
      { key: 'capital', name: 'Capital Line', short: 'Capital', route: 'Capital', color: '#3d9be9', body: { cars: 5, len: 24, wid: 2.7, hgt: 3.8, pxL: 4, pxW: 5 } },
      { key: 'metro', name: 'Metro Line', short: 'Metro', route: 'Metro', color: '#f0484f', body: { cars: 3, len: 24, wid: 2.7, hgt: 3.8, pxL: 6, pxW: 5 } },
      { key: 'valley', name: 'Valley Line', short: 'Valley', route: 'Valley', color: '#3fbf5f', body: { ...articulated, cars: 7 } },
      { key: 'rapid', name: 'Express buses', short: 'Express', color: '#c990ea', body: rapid },
      { key: 'bus', name: 'Local buses', short: 'Local', color: '#d5dfe8', body: bus },
    ],
    groups: [['Light rail', ['capital', 'metro', 'valley']], ['Buses', ['bus', 'rapid']]],
    note: 'I use live reports for buses and the timetable for light rail.', source: 'Live buses, scheduled trains',
    start: view(-113.495, 53.539, 13.3, 62, -20), bounds: [[-114.5, 53], [-112.6, 54]],
    regions: [
      { 'All of the Edmonton region': view(-113.48, 53.53, 10), Edmonton: view(-113.49, 53.535, 11.6) },
      { 'St. Albert': view(-113.62, 53.635, 12.5), 'Sherwood Park': view(-113.3, 53.53, 12.3), 'Fort Saskatchewan': view(-113.21, 53.71, 12.5), 'Spruce Grove': view(-113.91, 53.54, 12.5), Beaumont: view(-113.41, 53.355, 13), 'Leduc/Airport': view(-113.56, 53.29, 11.8) },
    ],
    rides: [
      { key: 'valley', name: 'Cross the North Saskatchewan on the Valley Line', lines: ['valley'], at: [-113.4771, 53.5405], bearing: 330, lead: 150, stay: 0, shots: [['street', -440, 95], ['driver', -440, 45], ['above', -440, 100]] },
      { key: 'capital', name: 'Cross the river between downtown and the university', lines: ['capital', 'metro'], at: [-113.5125, 53.5296], lead: 40, stay: 0, shots: [['driver', -415, 225], ['street', -280, 370], ['above', -400, 380]] },
      { key: 'davies', name: 'Ride above the streets on the Valley Line', lines: ['valley'], at: [-113.4492, 53.5013], stay: 10, shots: [['street', -340, 410], ['above', -340, 410], ['driver', -340, 410]] },
    ],
    legal: ['Contains information licensed under the Open Government Licence – City of Edmonton.'],
    credit: ['The City of Edmonton publishes timetables and live reports for Edmonton Transit Service and its regional partners as open data.'],
    stop: (s) => s[0],
    route: (r) => (r.mode.route ? '' : title(r.name)),
    station: (s, parent) => (/Garage|Tail/.test(s[0]) ? null : (parent?.[0] ?? s[0]).replace(/ (Station|Stop)( Underground)?$/, '').replace(' St', ' Street').replace(' Streetreet', ' Street')),
    head: (h, r) => h.replace(new RegExp(`^${r.short}\\s+`), '').replace("Gov'T", "Gov't").replace('Nait', 'NAIT').replace('(Am)', '(am)').replace('(Pm)', '(pm)'),
  },
  ottawa: {
    name: 'Ottawa', place: 'in Ottawa', live: false, sun: [45.42, -75.69], weather: { sky: 'on-118', ground: '6105978' }, zone: 'America/Toronto',
    modes: [
      { key: 'line1', name: 'O-Train Line 1', short: '1', route: '1', color: '#f0484f', body: { look: 'tram', cars: 8, len: 12, wid: 2.7, hgt: 3.7, pxL: 3, pxW: 5 } },
      { key: 'line2', name: 'O-Train Line 2', short: '2', route: '2', color: '#5fc24e', body: { cars: 4, len: 20, wid: 2.9, hgt: 4.1, pxL: 5, pxW: 5 } },
      { key: 'line4', name: 'O-Train Line 4', short: '4', route: '4', color: '#2fa8e6', body: { cars: 2, len: 20, wid: 2.8, hgt: 4.1, pxL: 7, pxW: 5 } },
      { key: 'bus', name: 'Ottawa buses', short: 'Ottawa', color: '#d5dfe8', body: bus },
      { key: 'gatineau', name: 'Gatineau buses', short: 'Gatineau', color: '#e8b93a', body: bus },
    ],
    groups: [['O-Train', ['line1', 'line2', 'line4']], ['Buses', ['bus', 'gatineau']]],
    start: view(-75.697, 45.418, 13.3, 62, -25), bounds: [[-76.6, 44.8], [-74.9, 45.8]],
    regions: [
      { 'All of Ottawa and Gatineau': view(-75.7, 45.4, 10.2), Downtown: view(-75.695, 45.42, 13.8) },
      { 'Gatineau/Hull': view(-75.71, 45.46, 12), Aylmer: view(-75.84, 45.4, 12.8), Buckingham: view(-75.42, 45.57, 12.6) },
      { Kanata: view(-75.9, 45.31, 12.2), Barrhaven: view(-75.74, 45.275, 12.6), 'Airport/Riverside South': view(-75.67, 45.31, 12.2), Orléans: view(-75.51, 45.47, 12.4) },
    ],
    rides: [
      { key: 'rideau', name: 'Cross the Rideau River on Line 1', lines: ['line1'], at: [-75.6687, 45.4142], bearing: 290, lead: 110, shots: [['street', -390, 190], ['above', -400, 190], ['driver', -400, 120]] },
      { key: 'gatineau', name: 'Cross into Québec on a Gatineau bus', lines: ['gatineau/400', 'gatineau/31', 'gatineau/32', 'gatineau/33', 'gatineau/34', 'gatineau/35', 'gatineau/37', 'gatineau/38', 'gatineau/55', 'gatineau/59', 'gatineau/67'], at: [-75.7135, 45.4215], bearing: 330, shots: [['above', -340, 250], ['street', -300, 250]] },
      { key: 'airport', name: 'Ride Line 4 to the airport', lines: ['line4'], at: [-75.668, 45.327], bearing: 180, lead: 180, stay: 20, shots: [['street', -450, 395], ['above', -900, 395], ['driver', -450, 290]] },
    ],
    legal: ['Contains information licensed under the Open Government Licence – City of Ottawa.', 'This service incorporates the open data provided by the Société de transport de l’Outaouais (STO). The STO is not responsible for the accuracy of the information generated by this app. Last update: 2026-12-20.'],
    credit: ['Timetables: OC Transpo for Ottawa, and the STO for Gatineau.'],
    stop: (s) => calm(title(s[0].replace(/ O-TRAIN.*$/, '').replace(/^([^a-z/]+?)( - STOP)? (\d?[A-K]|OFF ONLY)$/, '$1').replace(/^(Quai local .*?) *#\d+$/i, '$1'))).replace('Uottawa', 'uOttawa'),
    station: (s, parent) => title(half(parent?.[0] ?? s[0]).replace(/ O-TRAIN.*$/, '')).replace('Uottawa', 'uOttawa'),
    head: (h) => half(h).replace(/^É (?=[A-Z])/, 'École ').replace(/^C St-?/, 'Collège St-'),
    route: (r) => (r.kind === 'lrt' ? '' : r.name.split(' <> ').map(half).join(' / ')),
  },
  waterloo: {
    name: 'Waterloo Region', brief: 'Waterloo', place: 'in Waterloo', live: ['ion', 'bus', 'rapid'], sun: [43.45, -80.49], weather: { sky: 'on-82', ground: '6143092' }, zone: 'America/Toronto',
    modes: [
      { key: 'ion', name: 'ION light rail', short: 'ION', route: '301', color: '#3aa0f0', body: articulated },
      { key: 'rapid', name: 'iXpress and ION buses', short: 'iXpress and ION', color: '#5fd06f', body: rapid },
      { key: 'bus', name: 'Local buses', short: 'Local', color: '#d5dfe8', body: bus },
    ],
    groups: [['ION light rail', ['ion']], ['Buses', ['bus', 'rapid']]],
    note: 'I use live reports for ION and buses.',
    start: view(-80.495, 43.453, 13.7, 61, -40), bounds: [[-81.1, 43.1], [-80, 43.8]],
    regions: [
      { 'All of Waterloo Region': view(-80.46, 43.44, 10.8) },
      { Waterloo: view(-80.53, 43.475, 12.8), Kitchener: view(-80.485, 43.445, 12.6), Cambridge: view(-80.32, 43.385, 12.3) },
    ],
    rides: [
      { key: 'park', name: 'Ride ION through Waterloo Park', lines: ['ion'], at: [-80.5314, 43.4666], stay: 60, shots: [['street', -335, 335], ['above', -335, 335], ['driver', -335, 335]] },
      { key: 'kitchener', name: 'Ride ION into downtown Kitchener', lines: ['ion'], at: [-80.50309, 43.4544], bearing: 114, lead: 180, shots: [['driver', -700, 340], ['street', -700, 340], ['above', -700, 340]] },
      { key: 'grand', name: 'Cross the Grand River on the 302 bus', lines: ['rapid/302'], at: [-80.41712, 43.4207], shots: [['above', -600, 600], ['street', -350, 200]] },
    ],
    legal: ['Contains information provided by the Regional Municipality of Waterloo under licence.'], credit: ['Timetables and live reports: Grand River Transit.'],
    stop: (s) => s[0].replace(/ - (North|South)bound$/, ''),
    station: (s) => s[0].replace(/ Station( - (North|South)bound)?$/, '').replace(' Of ', ' of '),
    head: (h, r) => (h ? h.replace(/^301 /, '').replace(/^[A-Z]-/, '') : r.name),
  },
};

export const WEST_TO_EAST = ['vancouver', 'calgary', 'edmonton', 'waterloo', 'toronto', 'ottawa', 'montreal'];

/** A route's own name, or '' where its line's name says it all. */
export const routeName = (city, r) => calm(corner(city.route?.(r) ?? (r.mode.route || r.kind === 'wce' || r.kind === 'seabus' || r.kind === 'up' ? '' : r.name)).replace(/\s*\/\s*/g, '/').replace(/(?<=[^/]{3})\/(?=[^/]{3})/g, ' / ')).trim();
/** What a route's badge says: its number where it has one, otherwise its line. */
export const routeBadge = (city, r) => city.badge?.(r) ?? (ROAD.has(r.kind) || r.kind === 'streetcar' || r.kind === 'go' ? r.short : say(r.mode.short ?? r.mode.name));

/** Kinds where many routes share one entry in the list of lines. */
export const APART = new Set([...ROAD, 'streetcar', 'go', 'exo']);
/** What a route goes by, in addresses too and whatever the language: 'expo', or where many routes share a line 'bus/99', or 'bus/exo_citla/24' where several agencies do. */
function routeKey(city, r) {
  if (!APART.has(r.kind)) return r.mode.key;
  const badge = routeBadge(city, r), agency = r.id.includes(':') ? r.id.split(':')[0] : '';
  return [r.mode.key, ...(agency && agency !== badge && agency !== r.mode.key ? [agency] : []), badge].join('/');
}
/** The same for a group of lines: 'Subway and light rail' is 'subway-and-light-rail'. */
export const groupKey = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Gives every route the line it belongs to, and the key it goes by. */
export function tagRoutes(net, city) {
  for (const r of net.routes) { r.mode = city.modes.find((m) => m.route && (m.route === r.id || (m.route === r.short && !ROAD.has(r.kind)))) ?? city.modes.find((m) => m.key === r.kind); r.key = routeKey(city, r); }
}

export const stationName = (net, city, stop) => city.station(net.stops[stop], net.parents[net.stops[stop][3]]);
const ELSEWHERE = 1000; // metres
/** Platforms of the same name are one station, unless they lie far apart: Toronto has two stations called Eglinton and two called
 *  Mount Pleasant. `rail` holds the lines at each stop that trains use. Gives stations by a key of their own: { name, x, y, stops, modes }. */
export function stationsOf(net, city, rail) {
  const found = new Map();
  net.stops.forEach((stop, i) => {
    const name = rail.has(i) && stationName(net, city, i); if (!name) return; // a bus stop, a depot or a turnback track
    const [, x, y] = net.parents[stop[3]] ?? stop; let key = name, s;
    for (let n = 2; (s = found.get(key)) && Math.hypot(s.x - x, s.y - y) > ELSEWHERE; n++) key = `${name}/${n}`;
    if (!s) found.set(key, s = { name, x, y, stops: [], modes: new Set() });
    s.stops.push(i); for (const m of rail.get(i)) s.modes.add(m);
  });
  return found;
}
