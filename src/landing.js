// The front page: seven cities to open, and a day in Toronto to drag through.
import './base.css';
import './landing.css';
import { credits, forAll, mapCredit, weatherCredit } from './credits.js';
import { $, area, el, put, set } from './ui.js';
import { clock, lang, memory, number, onLanguage, say, speak } from './words.js';

// Vehicles moving in Toronto on Tuesday, December 22, 2026, every quarter of an hour from 4 am: all of them, then those on rails.
const ALL = [204, 232, 296, 396, 536, 780, 1048, 1292, 1517, 1673, 1825, 1959, 2067, 2152, 2209, 2281, 2291, 2315, 2290, 2293, 2253, 2167, 2075, 1990, 1924, 1859, 1822, 1784, 1784, 1773, 1756, 1760, 1763, 1762, 1767, 1774, 1790, 1791, 1801, 1850, 1898, 1935, 2043, 2119, 2215, 2273, 2339, 2375, 2426, 2458, 2469, 2484, 2496, 2497, 2500, 2496, 2459, 2400, 2355, 2256, 2188, 2042, 1849, 1735, 1645, 1571, 1529, 1493, 1451, 1443, 1413, 1383, 1343, 1258, 1187, 1122, 1087, 1064, 1035, 1045, 1001, 984, 958, 930, 874, 787, 668, 546, 444, 364, 304, 250, 216, 200, 193, 189, 204];
const RAIL = [39, 40, 43, 53, 67, 84, 102, 125, 162, 194, 201, 221, 242, 257, 270, 280, 291, 293, 288, 292, 289, 285, 276, 271, 264, 251, 246, 241, 238, 234, 234, 233, 230, 232, 231, 230, 232, 236, 233, 231, 233, 235, 237, 241, 241, 255, 262, 262, 269, 277, 277, 287, 291, 299, 301, 303, 302, 293, 292, 285, 283, 267, 255, 242, 235, 228, 224, 218, 211, 206, 204, 199, 194, 187, 184, 179, 172, 175, 174, 172, 169, 166, 163, 160, 154, 151, 136, 118, 94, 71, 55, 49, 39, 39, 37, 40, 39];
/** Each city's picture at dusk, with the part to keep when the window is too narrow for all of it. */
const DUSK = { vancouver: '60%', calgary: '30%', edmonton: '49%', waterloo: '45%', toronto: '55%', ottawa: '60%', montreal: '20%' };
/** The picture for each part of the day, up to an hour. */
const SKY = [[7.1, 'd-5'], [8.75, 'd-8'], [15.75, 'd-12'], [17.3, 'd-16'], [21, 'd-18'], [28.1, 'd-25']];

let city; // the one in the picture
const near = new Set(); // the picture boxes someone has scrolled close to

// --- pictures ------------------------------------------------------------------------
/** Fetch a picture for a box, ready to be shown. */
function load(box, file, at = '50%') {
  const have = box.querySelector(`[data-file='${file}']`); if (have) return have;
  const img = el('img', { src: `img/${file}.webp`, alt: '', style: { 'object-position': `${at} 100%` }, attrs: { 'data-file': file } }); box.append(img); return img;
}
/** Fade a picture in over the one before it, once it has arrived. */
async function show(box, file, at) {
  if (!near.has(box)) return;
  box.dataset.file = file; const img = load(box, file, at); await img.decode().catch(() => {});
  if (box.dataset.file === file) for (const i of box.children) i.classList.toggle('on', i === img); // else the choice has moved on
}
function whenNear(box, start) {
  new IntersectionObserver((seen, watcher) => { if (seen.some((s) => s.isIntersecting)) { watcher.disconnect(); near.add(box); start(); } }, { rootMargin: '700px 0px' }).observe(box);
}

// --- sections ------------------------------------------------------------------------
const cityOf = (link) => link.search.slice('?city='.length);
function drawCity() {
  for (const link of $('choose').children) {
    const on = cityOf(link) === city; link.classList.toggle('on', on);
    if (on) set($('dusk'), 'aria-label', say('3D view of {city} at dusk', { city: link.textContent }));
  }
  show($('dusk'), `h-${city}`, DUSK[city]);
}

function drawDay() {
  const hour = +$('slider').value, time = clock(hour * 3600);
  put($('hour'), time); put($('count'), say('{n} vehicles', { n: number(ALL[Math.round((hour - 4) * 4)]) }));
  $('scrub').style.setProperty('--at', (hour - 4) / 24); set($('slider'), 'aria-valuetext', time);
  set($('sky'), 'aria-label', say('Toronto transit map, {time} selected', { time })); return show($('sky'), SKY.find(([end]) => hour < end)[1]);
}

async function drawLicences() {
  if (!$('licences').open) return;
  const { CITIES, WEST_TO_EAST } = await import('./cities.js');
  $('licences').children[1].replaceChildren(...forAll());
  $('licences').lastElementChild.replaceChildren(...WEST_TO_EAST.map((k) => el('div', {}, el('h3', {}, say(CITIES[k].name)), ...credits(CITIES[k]))), el('div', {}, el('h3', {}, say('Weather')), weatherCredit()));
}

function draw() {
  drawCity(); drawDay(); drawLicences();
  $('map-data').replaceChildren(...mapCredit().childNodes);
  $('language').lang = lang === 'fr' ? 'en' : 'fr'; put($('language'), lang === 'fr' ? 'English' : 'Français');
  for (const cell of document.querySelectorAll('[data-n]')) put(cell, number(+cell.dataset.n));
  const heads = document.querySelectorAll('thead th'); // a phone shows them beside each cell
  for (const cell of document.querySelectorAll('td')) cell.dataset.head = heads[cell.cellIndex].textContent;
}

// --- start ---------------------------------------------------------------------------
/** The city seen last, else Vancouver. */
const last = () => { const k = memory.get('city'); return Object.hasOwn(DUSK, k ?? '') ? k : 'vancouver'; };
const top = Math.max(...ALL) * 1.04; $('road').setAttribute('d', area(ALL, top)); $('rail').setAttribute('d', area(RAIL, top));
city = last(); near.add($('dusk')); draw();
whenNear($('sky'), () => drawDay().then(() => { for (const [, file] of SKY) load($('sky'), file); })); // the rest too, so that dragging is smooth

// The mouse or the keyboard on a city brings up its picture. After a moment, so that passing over the others on the way there shows none of them.
let soon;
for (const link of $('choose').children) {
  const preview = () => { clearTimeout(soon); soon = setTimeout(() => { city = cityOf(link); drawCity(); }, 80); };
  link.onpointerenter = (e) => { if (e.pointerType === 'mouse') preview(); };
  link.onpointerleave = () => clearTimeout(soon); link.onfocus = preview;
}
$('slider').oninput = drawDay; $('licences').ontoggle = drawLicences;
$('language').onclick = () => speak(lang === 'fr' ? 'en' : 'fr'); onLanguage(draw);
addEventListener('pageshow', (e) => { if (e.persisted) { city = last(); drawCity(); } }); // back from the map, perhaps from another city
