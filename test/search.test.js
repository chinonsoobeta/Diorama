import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CITIES, aside } from '../src/cities.js';
import { fold, gather, index, search } from '../src/search.js';

const names = (groups) => groups.map((g) => [g.kind, ...g.items.map((i) => i.name)]);
const SMALL = index([
  { kind: 'routes', name: 'Broadway B-Line', number: '99', busy: 300 }, { kind: 'routes', name: 'Châteauguay', number: '24', busy: 12 }, { kind: 'routes', name: 'Sherbrooke', number: '24', busy: 220 },
  { kind: 'routes', name: 'Waterfront Station / False Creek South', number: '50', busy: 90 }, { kind: 'routes', name: 'Expo Line', also: 'Ligne Expo SkyTrain', busy: 700 },
  { kind: 'routes', name: 'King', number: '504', also: 'TTC buses', busy: 415 }, { kind: 'routes', name: 'King', number: '504', also: 'Streetcars', busy: 274, rail: true },
  { kind: 'stations', name: 'Waterfront', also: 'station gare Expo Line SkyTrain', x: 0, y: 0 }, { kind: 'stations', name: 'Berri–UQAM', also: 'station gare Métro', x: 9000, y: 0 }, { kind: 'stations', name: "Tunney's Pasture", x: 0, y: 9000 },
  { kind: 'stops', name: 'Main St / E Hastings St', codes: ['50110', '50235'], x: 800, y: 0 }, { kind: 'stops', name: 'Hwy 99 / Lawrence Way', codes: ['59990'], x: 5000, y: 0 },
  { kind: 'stops', name: 'King St / 5th Ave', codes: ['99'], x: 3000, y: 0 }, { kind: 'stops', name: 'King St / 1st Ave', codes: ['12'], x: 100, y: 0 },
]);
const find = (query, from) => names(search(SMALL, query, from));

test('a number finds the route first, then stops', () => { assert.deepEqual(find('99')[0], ['routes', 'Broadway B-Line']); assert.equal(find('99')[1][0], 'stops'); });
test('of two routes with one number, the busier comes first', () => assert.deepEqual(find('24'), [['routes', 'Sherbrooke', 'Châteauguay']]));
test('a streetcar comes before the buses standing in for it', () => assert.deepEqual(search(SMALL, '504')[0].items.map((i) => i.also), ['Streetcars', 'TTC buses']));
test('the number on a bus stop finds that very stop', () => assert.deepEqual(search(SMALL, '50235')[0].items.map((i) => [i.name, i.code]), [['Main St / E Hastings St', '50235']]));
test('codes with letters are found however they are typed, and shown as they are written', () => {
  const list = index([{ kind: 'stops', name: 'Ambleside / New Orchard North', stops: [7], codes: ['NJ090'], x: 0, y: 0 }, { kind: 'stations', name: 'Brighouse', stops: [1, 2], codes: ['61385', '61386'], x: 0, y: 0 }]);
  for (const q of ['NJ090', 'nj090', ' Nj090 ']) assert.deepEqual(search(list, q)[0].items.map((i) => [i.name, i.code]), [['Ambleside / New Orchard North', 'NJ090']], q);
  assert.deepEqual(search(list, '61386')[0].items.map((i) => [i.name, i.code]), [['Brighouse', '61386']]); // the number on a platform finds its station
});
test('a line is found by its own name, in either language, before the streets that share it', () => {
  const list = index([{ kind: 'stops', name: 'Expo Blvd / Nelson St', x: 0, y: 0 }, { kind: 'routes', name: 'Canada Way', number: '123' }, { kind: 'routes', name: 'Ligne Canada', rail: true }, { kind: 'routes', name: 'Ligne Expo', rail: true }]);
  for (const q of ['expo', 'Expo Line', 'ligne expo', 'EXPO']) assert.equal(names(search(list, q))[0][1], 'Ligne Expo', q);
  for (const q of ['canada', 'Canada Line', 'ligne canada']) assert.equal(names(search(list, q))[0][1], 'Ligne Canada', q);
});
test('a station comes before the routes named after it', () => { for (const q of ['waterf', 'waterfront', 'Waterfront station', 'skytrain waterfront']) assert.deepEqual(find(q)[0], ['stations', 'Waterfront'], q); });
test('accents, dashes, apostrophes and capitals make no difference', () => {
  for (const q of ['berri uqam', 'BERRI-UQAM', 'Berri–UQAM', 'uqam', 'métro berri', 'station Berri']) assert.deepEqual(find(q), [['stations', 'Berri–UQAM']], q);
  for (const q of ['tunneys', "tunney's", 'Tunney’s p']) assert.deepEqual(find(q), [['stations', "Tunney's Pasture"]], q);
  assert.equal(fold('Côte-des-Neiges'), 'cote des neiges');
});
test('street corners work in any order, spelled out or short, in either language', () => { for (const q of ['main and hastings', 'Hastings Street & Main Street', 'e hastings main', 'main st / east hastings', 'rue main et hastings']) assert.deepEqual(find(q), [['stops', 'Main St / E Hastings St']], q); });
test('of equally good matches, the nearest comes first', () => { assert.deepEqual(find('king st')[0].slice(1), ['King St / 1st Ave', 'King St / 5th Ave']); assert.deepEqual(find('king st', [3100, 0])[0].slice(1), ['King St / 5th Ave', 'King St / 1st Ave']); });
test('nothing is found for nothing, or for nonsense', () => { for (const q of ['', '  ', '/', 'zzyzx']) assert.deepEqual(find(q), []); });

test('both sides of a street are one place, and the same name far away is another', () => {
  const at = (i, x, code) => ({ i, name: 'Main St / 1st Ave', x, y: 0, code }), found = gather([at(1, 0, '1'), at(2, 40, '2'), at(3, 9000, '3')]);
  assert.deepEqual(found.map((p) => [p.stops, p.codes]), [[[1, 2], ['1', '2']], [[3], ['3']]]);
});

test('a corner is one place whichever street comes first, with all its stops', () => {
  const at = (i, name, x, y, code, busy) => ({ i, name, x, y, code, busy });
  const found = gather([at(1, 'Main St at E Broadway', 0, 0, '1', 200), at(2, 'E Broadway at Main St', 55, 10, '2', 90), at(3, 'East Broadway & Main Street', 60, 0, '3', 5), at(4, 'Main St at E 10 Ave', 0, -90, '4', 200), at(5, 'E Broadway at Main St', 9000, 0, '5', 1)]);
  assert.deepEqual(found.map((p) => [p.name, p.stops]), [['Main St at E Broadway', [1, 2, 3]], ['Main St at E 10 Ave', [4]], ['E Broadway at Main St', [5]]]);
  for (const q of ['main broadway', 'broadway and main', 'e broadway at main st']) assert.equal(search(index(found.map((p) => ({ kind: 'stops', ...p }))), q)[0].items[0].name, 'Main St at E Broadway', q);
});
test('the bays of a bus station are one place, and a single stop says which bay it is', () => {
  for (const [key, published, name, beside] of [['montreal', 'Terminus Longueuil Porte C20', 'Terminus Longueuil', 'Gate C20'], ['montreal', 'Terminus Châteauguay - Quai 12 (sur rue)', 'Terminus Châteauguay', 'Bay 12'], ['montreal', 'Station Kirkland quai 2', 'Station Kirkland', 'Bay 2'], ['montreal', 'Pierre-Dupuy / Quai Bickerdike', 'Pierre-Dupuy / Quai Bickerdike', ''], ['montreal', 'Promenades Saint-Bruno / face à la porte 3', 'Promenades Saint-Bruno / face à la porte 3', ''],
    ['ottawa', 'HURDMAN D', 'Hurdman', 'Bay D'], ['ottawa', 'HUNT CLUB LOOP - STOP 2A', 'Hunt Club Loop', 'Bay 2A'], ['ottawa', 'QUAI LOCAL de la CITÉ #10', 'Quai Local de la Cité', 'Bay 10'], ['ottawa', 'ALBERT / BAY', 'Albert / Bay', ''],
    ['toronto', 'College St at Bay St', 'College St at Bay St', ''], ['vancouver', 'Northbound Main St @ E Broadway', 'Main St at E Broadway', 'Northbound']])
    assert.deepEqual([CITIES[key].stop([published, 0, 0, null, '1']), aside(published)], [name, beside], published);
});

for (const [key, query, wanted] of [['vancouver', 'granville georgia', /Granville/], ['toronto', 'king spadina', /King St.*Spadina|Spadina.*King St/], ['montreal', 'sherbrooke saint-denis', /Sherbrooke|Saint-Denis/], ['calgary', 'centre st 6 av', /Centre ST/i], ['edmonton', 'jasper 109', /Jasper/], ['ottawa', 'bank catherine', /Bank/], ['waterloo', 'king university', /King.*University|University.*King/]])
  test(`${key}: a real street corner can be found`, () => {
    const { stops } = JSON.parse(readFileSync(`public/data/${key}.json`)), city = CITIES[key];
    const items = gather(stops.map((s, i) => ({ i, name: city.stop(s), x: s[1], y: s[2], code: String(s[4] ?? '') }))).map((p) => ({ kind: 'stops', ...p })), [group] = search(index(items), query);
    assert.match(group?.items[0].name ?? '', wanted);
  });
