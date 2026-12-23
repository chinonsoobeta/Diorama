// The shape of a car: its cross-section drawn out along its length, and a front that lies as far back at every point as `nose` says.
import { shapeOf } from './draw.js';

/** Points on a part of a circle, in degrees from the side (0) up to the top (90), for a cross-section. */
export const arc = (y, z, r, from, to, n = 4, rz = r) => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [y + r * Math.cos(a), z + rz * Math.sin(a)]; });

/** A smooth curve through these points that never swings past them. Two points close together make an edge. */
function curve(points) {
  if (!points?.length) return () => 0;
  const x = points.map((p) => p[0]), y = points.map((p) => p[1]), n = x.length, d = x.slice(1).map((v, i) => (y[i + 1] - y[i]) / (v - x[i]));
  const m = x.map((_, i) => (i === 0 ? d[0] ?? 0 : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (v) => {
    if (v <= x[0]) return y[0]; if (v >= x[n - 1]) return y[n - 1];
    const i = x.findIndex((q) => q > v) - 1, h = x[i + 1] - x[i], t = (v - x[i]) / h, u = 1 - t;
    return y[i] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + y[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u;
  };
}

const BODY = 0, UNDER = 1, SOLID = 2, BELLOWS = 3; // what a point belongs to: the body, which wears the drawings; what is seen below the floor; something in one plain colour; the bellows
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), DARK = [0.09, 0.1, 0.115];

/** One kind of car. `reach`: how far bellows go out at the back and in front. */
export function shapeCar(model, car, reach = [0, 0]) {
  const { section, floor, nose } = shapeOf(model, car), hl = car.long / 2, position = [], normal = [], part = [], tone = [], index = [];
  const add = (p, n, kind, color = DARK) => { position.push(...p); const l = Math.hypot(...n) || 1; normal.push(n[0] / l, n[1] / l, n[2] / l); part.push(kind); tone.push(...color); return part.length - 1; };
  const at = (v, i) => v.slice(i * 3, i * 3 + 3);
  const tri = (a, b, c) => { // whichever way round, it faces where its corners say
    const [p, q, r] = [a, b, c].map((i) => at(position, i)), u = q.map((v, i) => v - p[i]), w = r.map((v, i) => v - p[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], to = at(normal, a).map((v, i) => v + normal[b * 3 + i] + normal[c * 3 + i]);
    if (Math.hypot(...n) > 1e-9) index.push(a, ...(n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0 ? [c, b] : [b, c]));
  };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };

  // The cross-section in small steps. A corner of less than 45 degrees is a bend: both sides share one direction, mostly that of the longer one.
  const flat = section.slice(1).map(([y, z], i) => { const dy = y - section[i][0], dz = z - section[i][1], l = Math.hypot(dy, dz) || 1e-6; return [dz / l, -dy / l, l]; });
  const strips = flat.map((f, i) => {
    const turn = (g) => { const q = !g || f[0] * g[0] + f[1] * g[1] < 0.7 ? f : [f[0] * f[2] + g[0] * g[2], f[1] * f[2] + g[1] * g[2]], l = Math.hypot(q[0], q[1]); return [q[0] / l, q[1] / l]; }, from = turn(flat[i - 1]), to = turn(flat[i + 1]), steps = Math.max(1, Math.ceil(f[2] / 0.12));
    const between = (a, b, t) => a + (b - a) * t; return Array.from({ length: steps + 1 }, (_, k) => { const t = k / steps; return { y: between(section[i][0], section[i + 1][0], t), z: between(section[i][1], section[i + 1][1], t), n: [between(from[0], to[0], t), between(from[1], to[1], t)] }; });
  });
  const rake = curve(nose?.rake), round = curve(nose?.round), more = nose?.more ?? (() => 0), behind = (y, z) => (nose ? rake(z) + round(Math.abs(y)) + more(Math.abs(y), z) : 0);
  for (const s of [1, -1]) for (const strip of strips) strip.forEach(({ y, z, n }, k) => {
    const a = add([-hl, s * y, z], [0, s * n[0], n[1]], BODY), b = add([hl - behind(y, z), s * y, z], [0, s * n[0], n[1]], BODY); if (k) quad(a, b, b - 2, a - 2);
  });

  // The ends: a front, or a plain wall.
  const rows = strips.flatMap((strip, i) => (i ? strip.slice(1) : strip)), cols = 20, e = 0.004;
  if (nose) rows.forEach(({ y: w, z }, r) => { for (let c = 0; c <= cols; c++) {
    const y = w * Math.sin((c / cols - 0.5) * Math.PI), across = (Math.sign(y) * (behind(Math.abs(y) + e, z) - behind(Math.max(0, Math.abs(y) - e), z))) / (2 * e), i = add([hl - behind(y, z), y, z], [1, across, (behind(y, z + e) - behind(y, z - e)) / (2 * e)], BODY);
    if (r && c) quad(i, i - 1, i - cols - 2, i - cols - 1);
  } });
  for (const s of nose ? [-1] : [-1, 1]) rows.forEach(({ y, z }, r) => { const [a] = [1, -1].map((t) => add([s * hl, t * y, z], [s, 0, 0], SOLID, rgb(model.ends ?? '#25292d'))); if (r) quad(a, a + 1, a - 1, a - 2); });

  // Under the floor: a plate, and walls a little further in that wear the lower edge of the drawings.
  const w = section[0][0], tip = hl - behind(w, floor), in_ = w - (car.inset ?? 0.28), low = floor - 0.02, wall = (n, kind, ...points) => quad(...points.map((p) => add(p, n, kind)));
  wall([0, 0, -1], SOLID, [-hl, w, floor], [-hl, -w, floor], [tip, -w, floor], [tip, w, floor]);
  for (const s of [1, -1]) wall([0, s, 0], UNDER, [-hl + 0.1, s * in_, 0], [-hl + 0.1, s * in_, low], [tip - 0.05, s * in_, low], [tip - 0.05, s * in_, 0]);
  if (nose) { const x = Math.min(tip - 0.1, Math.max(...(car.wheels ?? [0])) + (car.axles ?? 1.8) / 2); wall([1, 0, 0], UNDER, [x, -w, 0], [x, w, 0], [x, w, low], [x, -w, low]); } // the first pair of wheels, seen from ahead

  [-1, 1].forEach((s, i) => { if (reach[i]) for (const t of [1, -1]) for (const strip of strips) strip.forEach(({ y, z, n }, k) => {
    const [a] = [0, reach[i]].map((x) => add([s * (hl + x), t * y * 0.95, floor + 0.08 + (z - floor) * 0.955], [0, t * n[0], n[1]], BELLOWS, rgb(model.bellows ?? '#23272b'))); if (k) quad(a, a + 1, a - 1, a - 2);
  }); });

  // Whatever stands on the roof or hangs in front: boxes [x, y, z, long, wide, high, colour], placed by the middle of their lower side, and bars [x, y, z, x, y, z, thick, colour].
  const block = (c, ...half) => { const color = half.pop(); half.forEach((d, i) => { for (const s of [1, -1]) wall2(c, d.map((v) => v * s), half[(i + 1) % 3], half[(i + 2) % 3], color); }); };
  const wall2 = (c, d, u, v, color) => quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => add(c.map((o, i) => o + d[i] + u[i] * p + v[i] * q), d, SOLID, color)));
  for (const [x, y, z, l, wide, high, color] of car.boxes ?? []) block([x, y, z + high / 2], [l / 2, 0, 0], [0, wide / 2, 0], [0, 0, high / 2], rgb(color));
  for (const [x1, y1, z1, x2, y2, z2, thick, color] of car.bars ?? []) {
    const d = [x2 - x1, y2 - y1, z2 - z1], l = Math.hypot(...d), k = Math.hypot(d[0], d[1]), a = k > 0.001 * l ? [-d[1] / k, d[0] / k, 0] : [1, 0, 0], b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]].map((v) => v / l), thin = (v) => v.map((o) => (o * thick) / 2);
    block([(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2], d.map((v) => v / 2), thin(a), thin(b), rgb(color));
  }
  return { position, normal, part, tone, index };
}

/** Where every car of a train stands, front to back: which kind it is, whether it is turned round, how far its middle is ahead of the middle of the train, and how far it is to the cars before and behind it. */
function lineUp({ train, cars, gap = 0.5, coupled = gap }) {
  let long = 0; const list = train.map((name, i) => {
    const back = name[0] === '-', kind = back ? name.slice(1) : name, { long: own, nose } = cars[kind], before = i ? (nose && !back ? coupled : gap) : 0; // a front in the middle of a train faces another front
    const car = { kind, back, at: long + before + own / 2, before }; long += before + own; return car;
  });
  return { long, cars: list.map((car, i) => ({ ...car, at: long / 2 - car.at, behind: list[i + 1]?.before ?? 0 })) };
}

const plans = new Map();
/** The same, worked out once. */
export function planOf(model) { let p = plans.get(model); if (!p) plans.set(model, (p = lineUp(model))); return p; }
