// Parts that trams and light rail share.

const IRON = '#565c60';
/** A pantograph on the roof at x, z, touching the wire at `top`. For a car's `boxes` and `bars`. */
export const arm = (x, z, top = 5.1, to = 1) => {
  const knee = z + (top - z) * 0.45, back = x - to * 1.0, bars = []; for (const y of [0.3, -0.3]) bars.push([x, y * 1.15, z, back, y, knee, 0.06, IRON], [back, y, knee, x - to * 0.45, y, top, 0.04, IRON]);
  return { boxes: [[x - to * 0.4, 0, z - 0.02, 1.5, 0.9, 0.12, IRON], [x - to * 0.45, 0, top, 0.3, 1.5, 0.05, '#33383c']], bars };
};
/** A door of two leaves with tall glass, `half` wide to each side. */
export function door(pen, x, low, top, what, { half = 0.68, sill = low + 0.5, line = '#0c0e10', glass = 'glass' } = {}) {
  pen.box(x - half, low, x + half, top, line, 0.03); for (const s of [-1, 1]) { pen.box(x + s * 0.015, low + 0.02, x + s * (half - 0.03), top - 0.03, what, 0.03); pen.box(x + s * 0.1, sill, x + s * (half - 0.12), top - 0.13, glass, 0.07); }
}
/** Windows from a to b. */
export const panes = (pen, low, top, list, round = 0.08, what = 'glass') => { for (const [a, b] of list) pen.box(a, low, b, top, what, round); };
/** The coupler before a front that ends at x. */
export const coupler = (x, z = 0.5) => [[x + 0.12, 0, z, 0.7, 0.24, 0.2, '#3b3f42'], [x + 0.36, 0, z - 0.08, 0.2, 0.42, 0.36, '#6b7074']];
