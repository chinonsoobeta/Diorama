// Search: one box for lines, routes, stations, street corners and the numbers on bus stops.
import { badge, close, visit } from './panels.js';
import { linesAt, searchable, stationAt, stopAt, stopsAt } from './places.js';
import { search } from './search.js';
import { clamp, el, icon, put, set } from './ui.js';
import { number, say } from './words.js';
import { map, toLocal } from './world.js';

const HEADINGS = { routes: 'Routes', stations: 'Stations', stops: 'Stops' };
let query = ''; // kept, so that opening search again starts where it was left

export function finder() { return { key: 'search', name: 'search', build }; }

function build() {
  let found = [], at = 0;
  const input = el('input', { id: 'query', type: 'search', value: query, placeholder: say('Route, station, street or stop'), ariaLabel: say('Search'), autocomplete: 'off', spellcheck: false, enterKeyHint: 'search', attrs: { role: 'combobox', 'aria-controls': 'results', 'aria-autocomplete': 'list', 'data-k': 'query' } });
  const results = el('div', { id: 'results', role: 'listbox', ariaLabel: say('Search') }), told = el('p', { className: 'sr', role: 'status' }), hint = el('p', { className: 'prose' });

  const point = (i) => { // the arrow keys move this mark while typing goes on
    at = clamp(i, 0, Math.max(0, found.length - 1));
    results.querySelectorAll('[role=option]').forEach((o, k) => { set(o, 'aria-selected', k === at); if (k === at) o.scrollIntoView({ block: 'nearest' }); });
    if (found.length) set(input, 'aria-activedescendant', `option-${at}`); else input.removeAttribute('aria-activedescendant');
  };
  const look = () => {
    query = input.value.trim(); const c = map.getCenter(), groups = query ? search(searchable(), query, toLocal(c.lng, c.lat)) : []; found = groups.flatMap((g) => g.items);
    let i = 0;
    results.replaceChildren(...groups.map((g) => el('div', { role: 'group', attrs: { 'aria-labelledby': `kind-${g.kind}` } }, el('h3', { id: `kind-${g.kind}` }, say(HEADINGS[g.kind])), ...g.items.map((item) => option(item, i++)))));
    set(input, 'aria-expanded', found.length > 0); hint.hidden = found.length > 0;
    put(hint, query ? `${say('No results for “{text}”.', { text: query })} ${say('Check the spelling or try part of a name.')}` : say('Try a station name, two cross streets, a route number or the number on a bus stop.'));
    put(told, !query ? '' : !found.length ? say('No results for “{text}”.', { text: query }) : found.length === 1 ? say('1 result') : say('{n} results', { n: number(found.length) })); point(0);
  };
  const option = (item, i) => {
    const lines = item.stops ? linesAt(item.stops) : [], more = lines.length - 7;
    return el('div', { id: `option-${i}`, role: 'option', className: 'option', onclick: () => go(item), onpointermove: () => at !== i && point(i) },
      item.kind === 'routes' && (item.badge ? badge(item.badge, item.color) : el('i', { className: 'stripe', style: { '--tint': item.color } })),
      el('span', {}, item.name, item.code && el('small', {}, say('Stop {code}', { code: item.code })), lines.length > 0 && el('span', { className: 'calling' }, ...lines.slice(0, more > 1 ? 6 : 7).map((l) => badge(l.text, l.color)), more > 1 && `+${more + 1}`)),
      item.agency && el('small', {}, say(item.agency)));
  };

  input.oninput = look;
  input.onkeydown = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); point(at + step); } else if (e.key === 'Enter' && found[at]) { e.preventDefault(); go(found[at]); }
    else if (e.key === 'Escape' && input.value) { e.stopPropagation(); input.value = ''; look(); }
  };
  look();
  return [el('div', { className: 'box' }, icon('find'), input, closer()), told, hint, results];
}
const closer = () => el('button', { type: 'button', className: 'close', ariaLabel: say('Close'), title: say('Close'), onclick: close }, icon('close'));

/** Open what was found, and take the map there. */
function go(item) {
  document.activeElement?.blur(); // puts a phone's keyboard away before measuring the room that is left
  visit(item.kind === 'routes' ? { route: item.only } : item.kind === 'stations' ? stationAt(item.key) : item.code ? stopAt(item.stops[item.codes.indexOf(item.code)]) : stopsAt(item.stops, [item.x, item.y]));
}
