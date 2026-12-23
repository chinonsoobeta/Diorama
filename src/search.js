// Finds lines, routes, stations and stops by name or number. Accents, capitals, punctuation and the
// difference between 'Street' and 'St' don't matter, and unfinished words count.
const SAME = [
  ['street', 'st', 'rue'], ['avenue', 'ave', 'av'], ['road', 'rd'], ['drive', 'dr'], ['boulevard', 'blvd', 'boul', 'bv', 'bl'], ['crescent', 'cres', 'cr'], ['place', 'pl'], ['square', 'sq'], ['trail', 'tr'],
  ['parkway', 'pkwy', 'py'], ['highway', 'hwy'], ['terrace', 'terr', 'tc'], ['gate', 'ga'], ['circle', 'cir', 'ci'], ['court', 'crt', 'ct'], ['station', 'stn', 'sta'], ['centre', 'center', 'ctr'], ['terminal', 'term', 'terminus'],
  ['saint', 'st'], ['sainte', 'ste'], ['mount', 'mt'], ['fort', 'ft'], ['north', 'n', 'nord'], ['south', 's', 'sud'], ['east', 'e', 'est'], ['west', 'w', 'o', 'ouest'], ['subway', 'metro'], ['bus', 'buses', 'autobus'], ['line', 'ligne'], ['train', 'trains'], ['university', 'universite'], ['airport', 'aeroport'],
];
const BETWEEN = new Set(['and', 'at', 'et', 'a', 'on', 'of', 'the', 'near']), USUAL = new Map(SAME.flatMap((s) => s.map((w) => [w, s[0]])).reverse()); // 'st' is a street before it is a saint

/** 'Berri–UQAM' as 'berri uqam'; 'Tunney's' as both 'tunney s' and 'tunneys'. */
export function fold(text) {
  const plain = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’`]/g, "'"), words = plain.replace(/[^a-z0-9]+/g, ' ').trim();
  const joined = (plain.match(/[a-z0-9]+(?:'[a-z0-9]+)+/g) ?? []).map((w) => w.replaceAll("'", ''));
  return [words, ...joined].join(' ');
}

/** Each word of a query, as every spelling it may have in a name. A leading space marks the start of a word, a trailing one its end. */
export function parse(query) {
  const words = query.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’`']/g, '').split(/[^a-z0-9]+/).filter(Boolean), told = words.filter((w) => !BETWEEN.has(w));
  return (told.length ? told : words).map((w) => [` ${w}`, ...SAME.flatMap((s) => (s.some((x) => x === w || (w.length > 2 && x.startsWith(w))) ? s.filter((x) => x !== w).map((x) => ` ${x} `) : []))]);
}

/** 'E Broadway at Main St' and 'Main St at E Broadway' are one corner, however the streets are written. */
const cornerOf = (name) => name.split(/ (?:at|and|et) |[@&/]/i).map((street) => fold(street).split(' ').map((w) => USUAL.get(w) ?? w).join(' ')).sort().join('/');
/** Stops close together become one place if they are at the same corner, or are bays of the same exchange.
 *  `stops`: [{ i, name, x, y, code, busy }]. The place goes by the name that is busiest, and is found by the `others` too. */
export function gather(stops, reach = 300) {
  const corners = new Map(), places = [];
  for (const s of stops) {
    const key = cornerOf(s.name); if (!corners.has(key)) corners.set(key, []);
    const near = corners.get(key).find(([p]) => Math.hypot(p.x - s.x, p.y - s.y) < reach);
    if (near) near.push(s); else { const place = [s]; corners.get(key).push(place); places.push(place); }
  }
  return places.map((list) => {
    const busy = new Map(); for (const s of list) busy.set(s.name, (busy.get(s.name) ?? 0) + (s.busy ?? 0));
    const [name, ...others] = [...busy.keys()].sort((a, b) => busy.get(b) - busy.get(a)), all = [...list].sort((a, b) => (b.name === name) - (a.name === name)), middle = (k) => list.reduce((sum, s) => sum + s[k], 0) / list.length;
    return { name, others, x: middle('x'), y: middle('y'), stops: all.map((s) => s.i), codes: all.map((s) => s.code) };
  });
}

/** 'Ligne Expo', 'Expo Line' and 'expo' are the same when names are compared. */
const bare = (name) => name.replace(/\b(station|stn|gare|metro|line|ligne)\b/g, '').replace(/\s+/g, ' ').trim() || name;
/** `items`: { kind, name, others?, number?, codes?, also?, x?, y?, rail?, busy? }. `others` are more names for it, and `also` holds words that should find it; `busy` is how many trips a route has. */
export const index = (items) => items.map((item) => ({ item, codes: item.codes?.map(fold), names: [item.name, ...(item.others ?? [])].map(fold).flatMap((n) => [n, bare(n)]), text: ` ${fold(`${item.number ?? ''} ${item.name} ${item.also ?? ''}`)} `, number: fold(String(item.number ?? '')) }));

const LIMIT = { stations: 6, routes: 6, stops: 8 }; // in the order they are listed when equally good
/** The best matches of each kind, [{ kind, items }], with the likeliest kind first.
 *  `from` is a point [x, y]. Of equally good places, the closest comes first; of equally good routes, rail and then the busiest. */
export function search(entries, query, from = [0, 0], limit = LIMIT) {
  const words = parse(query), whole = fold(query), short = bare(whole), found = {};
  if (!words.length) return [];
  for (const { item, codes, names, text, number } of entries) {
    const code = item.codes?.[codes.indexOf(whole)]; // the number on a stop
    if (!code && !words.every((w) => w.some((x) => text.includes(x)))) continue;
    const rank = code || number === whole ? 0 : number && words.some((w) => w[0].slice(1) === number) ? 1 : names.some((n) => n === whole || n === short) ? 1 : names.some((n) => n.startsWith(whole)) ? 2 : words.every((w) => text.includes(`${w[0]} `)) ? 3 : 4;
    (found[item.kind] ??= []).push({ item, rank, far: item.x === undefined ? 0 : Math.hypot(item.x - from[0], item.y - from[1]), code });
  }
  return Object.entries(found).map(([kind, list]) => {
    list.sort((a, b) => a.rank - b.rank || a.far - b.far || (b.item.rail ?? false) - (a.item.rail ?? false) || (b.item.busy ?? 0) - (a.item.busy ?? 0) || a.item.name.localeCompare(b.item.name));
    return { kind, best: list[0].rank, items: list.slice(0, limit[kind]).map((f) => (f.code ? { ...f.item, code: f.code } : f.item)) };
  }).sort((a, b) => a.best - b.best || Object.keys(LIMIT).indexOf(a.kind) - Object.keys(LIMIT).indexOf(b.kind));
}
