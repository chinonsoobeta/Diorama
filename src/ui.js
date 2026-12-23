// Small helpers for building the interface, shared by both pages.
export const $ = (id) => document.getElementById(id);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** Phones, and windows about as narrow. */
export const small = matchMedia('(max-width: 760px)');
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** el('button', { className: 'chip', style: {…}, attrs: { role: 'option' }, onclick }, 'text', …). Empty children are skipped. */
export function el(tag, { style, attrs, ...props } = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  for (const k in style) e.style.setProperty(k, style[k]);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  e.append(...kids.filter((k) => k || k === 0)); return e;
}
/** Change a text only when it differs, so that nothing is announced or redrawn for no reason. */
export const put = (node, text) => { if (node.textContent !== text) node.textContent = text; };
export const set = (node, name, value) => { if (node.getAttribute(name) !== String(value)) node.setAttribute(name, value); };

/** The outline of a day behind a time slider: evenly spaced counts, as an area 100 high under `top`. */
export const area = (counts, top) => `M0 100${counts.map((n, i) => `L${i} ${(100 - (n / top) * 100).toFixed(1)}`).join('')}L${counts.length - 1} 100Z`;

const ICONS = {
  cinema: [24, 'M4 4.500h16a1.500 1.500 0 0 1 1.500 1.500v12a1.500 1.500 0 0 1-1.500 1.500H4A1.500 1.500 0 0 1 2.500 18V6A1.500 1.500 0 0 1 4 4.500zM10 8.700v6.600l5.400-3.300z'],
  close: [16, 'M2.5 2.5l11 11M13.5 2.5l-11 11'], back: [20, 'M17 10H4M9 4.5L3.5 10 9 15.5'], find: [20, 'M14.2 14.2L18 18M9 15.500a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13z'],
};
export function icon(name) {
  const [size, d] = ICONS[name], box = document.createElement('template');
  box.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return box.content.firstChild;
}
