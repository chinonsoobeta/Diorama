// What the licences behind each city's timetables ask to be shown.
import { LICENCES } from './cities.js';
import { el } from './ui.js';
import { lang, say, translated } from './words.js';

const NAMES = new RegExp(`(${Object.keys(LICENCES).join('|')})`);
const line = (text, props = {}) => el('p', props, ...text.split(NAMES).map((part) => (LICENCES[part] ? el('a', { href: LICENCES[part] }, part) : part)));

/** What Environment and Climate Change Canada asks to be shown with its reports, in the words of its licence. Those from airports are NAV CANADA's. */
export const weatherCredit = () => line(say('Current weather. Data Source: Environment and Climate Change Canada and NAV CANADA. Contains information licenced under the Data Server End-use Licence of Environment and Climate Change Canada. Observational data provided by NAV CANADA. All rights reserved.'));

export const mapCredit = () => line(say('Map data from OpenStreetMap contributors, OpenMapTiles and OpenFreeMap.'));
/** What goes for every city. The two files are written by the build (tools/release.js). */
export const forAll = () => [line(say('I adapted this data for the map: routes are simplified, and positions between stops and the models of trains are estimated.')), line(say('The software licences and the licence for the track data are in files of their own.'))];

/** A city's sources as paragraphs. Wording that a licence publishes only in English stays in English. */
export function credits({ legal, credit }) {
  const only = legal.filter((s) => !translated(s));
  return [...legal.filter(translated), ...credit].map((s) => line(say(s)))
    .concat(only.length ? el('p', {}, say('Some agencies require this exact wording and provide it only in English.')) : [], only.map((s) => line(s, { lang: 'en' })));
}
