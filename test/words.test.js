import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import french, { brief, same } from '../src/french.js';
import { CITIES, LICENCES } from '../src/cities.js';
import { clock, date, number, say, speak, translated } from '../src/words.js';

const quoted = (s) => [...s.matchAll(/(=== )?'((?:[^'\\]|\\.)*)'/g)].filter((m) => !m[1]).map((m) => m[2].replaceAll("\\'", "'"));
/** The words inside the first argument of every say(…). */
function spoken(source) {
  const out = [];
  for (const { index } of source.matchAll(/\bsay\(/g)) {
    const from = index + 4; let i = from, depth = 0, quote = '';
    for (; i < source.length; i++) {
      const c = source[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; } else if ('\'"`'.includes(c)) quote = c;
      else if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { if (!depth--) break; } else if (c === ',' && !depth) break;
    }
    out.push(...quoted(source.slice(from, i)));
  }
  return out;
}
/** The text and attributes marked data-say in a page. */
function marked(page) {
  return [...page.matchAll(/<\w+([^>]*\sdata-say(?:="([^"]*)")?[^>]*)>([^<]*)/g)].flatMap(([, tag, parts = 'text', text]) => parts.split(' ').map((p) => (p === 'text' ? text.trim().replace(/\s+/g, ' ') : tag.match(new RegExp(`\\s${p}="([^"]*)"`))[1])));
}
const files = readdirSync('src').filter((f) => f.endsWith('.js') && f !== 'french.js').map((f) => readFileSync(`src/${f}`, 'utf8'));
const tables = files.join('\n').match(/const (HEADINGS|VIEWS|SKIES|TOWARD|BOUND|COUNTS) = .*/g);
const cities = Object.values(CITIES).flatMap((c) => [c.name, c.brief, c.place, c.note, c.source, ...(c.rail ?? []), ...c.modes.flatMap((m) => [m.name, m.short]), ...c.groups.map((g) => g[0]), ...Object.values(c.agencies ?? {}), ...c.regions.flatMap((r) => Object.keys(r)), ...c.rides.map((r) => r.name), ...c.credit]).filter(Boolean);
const legal = Object.values(CITIES).flatMap((c) => c.legal);
const used = new Set([...files.flatMap(spoken), ...['index.html', 'map.html'].flatMap((f) => marked(readFileSync(f, 'utf8'))), ...tables.flatMap((t) => (/VIEWS|SKIES/.test(t) ? [...t.matchAll(/\['\w+', '([^']*)'\]/g)].map((m) => m[1]) : quoted(t))), ...cities].filter((p) => !/^\d+$/.test(p)));

test('everything on screen has French', () => {
  assert.equal(tables.length, 6); assert.ok(used.size > 280, `only ${used.size} phrases found`);
  assert.deepEqual([...used].filter((p) => !Object.hasOwn(french, p) && !same.includes(p)), []);
});
test('no phrase is in the French dictionary twice', () => {
  const [first] = readFileSync('src/french.js', 'utf8').split('export const brief'), keys = [...first.matchAll(/^  '((?:[^'\\]|\\.)*)':/gm)].map((m) => m[1]);
  assert.ok(keys.length > 200); assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), []);
});
test('no French is left over from words that have changed', () => {
  assert.deepEqual([...Object.keys(french), ...same].filter((p) => !used.has(p) && !legal.includes(p)), []);
  assert.deepEqual(Object.keys(brief).filter((p) => !Object.hasOwn(french, p)), []);
  assert.deepEqual(same.filter((p) => Object.hasOwn(french, p)), []);
});
test('French keeps every blank to fill in, and French typography', () => {
  const blanks = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [en, fr] of [...Object.entries(french), ...Object.entries(brief)]) {
    assert.deepEqual(blanks(fr), blanks(en), en); assert.ok(fr.trim() === fr && fr, en);
    assert.doesNotMatch(fr, /'|[^\u00a0]:(?!\/)|«[^\u00a0]|[^\u00a0]»|\s[;!?]/, fr);
  }
});
test('nothing on screen is strung together with dots', () => {
  for (const text of [...used, ...legal, ...Object.values(french), ...Object.values(brief), ...files.flatMap(quoted), readFileSync('index.html', 'utf8'), readFileSync('map.html', 'utf8')]) assert.doesNotMatch(text, /[·•‧∙⋅]|&middot;|&bull;/);
});
test('every licence that can be opened is one the sources name', () => {
  const text = [...used, ...legal].flatMap((s) => [s, french[s] ?? '']).join('\n');
  assert.deepEqual(Object.keys(LICENCES).filter((name) => !text.includes(name)), []);
});
test('the front page shows what TransLink and Metrolinx ask to have in view, word for word', () => {
  const page = readFileSync('index.html', 'utf8'), theirs = legal.filter((s) => /^(Route and arrival data|Data used in this product)/.test(s));
  assert.equal(theirs.length, 2); for (const s of theirs) assert.ok(page.includes(`<p>${s}</p>`), s);
});
test('times, dates and numbers read as they should in both languages', () => {
  const plain = (s) => s.replace(/[\u00a0\u202f]/g, ' ');
  assert.deepEqual([clock(61440), clock(1200), clock(90000), clock(43200, true), date('2027-01-01'), number(2551), say('{n} moving', { n: 3 })].map(plain), ['5:04 pm', '12:20 am', '1:00 am', '12:00', 'Fri, Jan 1', '2,551', '3 moving']);
  assert.ok(legal.every(translated)); speak('fr');
  assert.deepEqual([clock(61440), clock(1200), clock(90000), date('2027-01-01'), date('2026-12-31', 'plain'), date('2026-12-21'), number(2551), say('{n} moving', { n: 3 })].map(plain), ['17 h 04', '0 h 20', '1 h 00', 'ven. 1er janv.', '31 décembre', 'lun. 21 déc.', '2 551', '3 en circulation']);
  assert.equal(say('Not a phrase we have'), 'Not a phrase we have');
  assert.equal(legal.filter((s) => !translated(s)).length, 9, 'licences published in English only'); speak('en');
});
