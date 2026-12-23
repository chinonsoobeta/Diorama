// English is written in place, in the pages and the code. French is looked up by the English text (french.js).
import french, { brief } from './french.js';

/** Small things worth remembering between visits. A private window may refuse; then nothing is remembered. */
export const memory = {
  get(name) { try { return localStorage.getItem(`viaduct-${name}`); } catch { return null; } },
  set(name, value) { try { localStorage.setItem(`viaduct-${name}`, value); } catch { /* fine */ } },
};

const page = globalThis.document?.documentElement, phone = globalThis.matchMedia?.('(max-width: 760px)'); // both absent in tests
/** 'en' or 'fr'. public/first.js has already chosen one for the page. */
export let lang = page?.lang.slice(0, 2) === 'fr' ? 'fr' : 'en';
export const locale = () => `${lang}-CA`;

/** `text` in the current language, with each {name} filled in from `fill`. Phones get shorter words where there are some, except in `full`. */
export const say = (text, fill, full) => { const s = (lang === 'fr' && ((!full && phone?.matches && brief[text]) || french[text])) || text; return fill ? s.replace(/\{(\w+)\}/g, (all, k) => fill[k] ?? all) : s; };
export const translated = (text) => lang === 'en' || Object.hasOwn(french, text);

export const number = (n, digits = 0) => n.toLocaleString(locale(), { maximumFractionDigits: digits });
/** Seconds since midnight as '5:04 pm' or '17 h 04'. `bare` leaves out am and pm. */
export function clock(t, bare = false) {
  t = ((t % 86400) + 86400) % 86400; // a trip left over from the day before began at a time below zero
  const h = Math.floor(t / 3600), m = String(Math.floor((t % 3600) / 60)).padStart(2, '0');
  return lang === 'fr' ? `${h}\u00a0h\u00a0${m}` : `${h % 12 || 12}:${m}${bare ? '' : h < 12 ? '\u00a0am' : '\u00a0pm'}`;
}
const DATES = { short: { weekday: 'short', month: 'short', day: 'numeric' }, long: { weekday: 'long', month: 'long', day: 'numeric' }, plain: { month: 'long', day: 'numeric' } };
/** '2026-12-21' as 'Mon, Dec 21' or 'lun. 21 déc.'. In French the first of the month is '1er'. */
export function date(iso, style = 'short') {
  const text = new Date(`${iso}T12:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-US', { ...DATES[style], timeZone: 'UTC' });
  const words = lang === 'fr' ? text.replace(/\b1(?=\s)/, '1er') : text; return style === 'plain' ? words.replace(' ', '\u00a0') : words; // 'January 1' in a sentence stays on one line
}

const first = new WeakMap();
/** Puts every element marked `data-say` into the current language. The mark names what to translate:
 *  its text (the default) or attributes, as in data-say="aria-label title". */
export function translate(root = document) {
  for (const e of root.querySelectorAll('[data-say]')) {
    const parts = (e.dataset.say || 'text').split(' ');
    if (!first.has(e)) first.set(e, parts.map((p) => (p === 'text' ? e.textContent.trim().replace(/\s+/g, ' ') : e.getAttribute(p))));
    parts.forEach((p, i) => { const words = say(first.get(e)[i], null, p !== 'text'); if (p === 'text') e.textContent = words.replace(/(\d) (?=[ap]m\b)/g, '$1\u00a0'); else e.setAttribute(p, words); }); // '5 pm' stays on one line
  }
}

if (page) { translate(); page.classList.remove('wait'); }

const listeners = new Set();
export const onLanguage = (f) => listeners.add(f);
export function speak(next) {
  lang = next; memory.set('language', next);
  if (page) { page.lang = locale(); translate(); }
  for (const f of listeners) f();
}
phone?.addEventListener('change', () => { if (page && lang === 'fr') { translate(); for (const f of listeners) f(); } });
// Going back to a page the browser kept: the language may have changed since.
globalThis.addEventListener?.('pageshow', (e) => { const now = memory.get('language'); if (e.persisted && now && now !== lang) speak(now); });
