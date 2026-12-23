// What stays put along the lines: rails, guideways, pillars and platforms, as plain numbers in local metres.
import { ROAD, UNDERGROUND } from './network.js';
import { rgb } from './light.js';
import { longest } from './trains/fleet.js';

export const RAILWAY = 0, STREET = 1, WATER = 2;
const TYPE = { streetcar: STREET, seabus: WATER }, SLOPE = 0.4; // higher than this, the track needs something to stand on

/** Finds the tracks near a place. */
export class Near {
  constructor() { this.cells = new Map(); }
  add(points, which) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.y - a.y); if (l < 0.01) continue;
      const piece = { a, l, ux: (b.x - a.x) / l, uy: (b.y - a.y) / l, which }, n = Math.ceil(l / 15); let was;
      for (let k = 0; k <= n; k++) { const c = this.cell(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n); if (c === was) continue; was = c; if (this.cells.has(c)) this.cells.get(c).push(piece); else this.cells.set(c, [piece]); }
    }
  }
  cell(x, y) { return Math.floor(x / 30) * 131072 + Math.floor(y / 30); }
  /** Calls `found(metres to the left, same way?, which)` for each track running along at `p`, facing (dx, dy). */
  each([x, y, z, dx, dy], reach, found) {
    for (let i = Math.floor((x - reach) / 30); i <= Math.floor((x + reach) / 30); i++) for (let j = Math.floor((y - reach) / 30); j <= Math.floor((y + reach) / 30); j++) {
      for (const { a, l, ux, uy, which } of this.cells.get(i * 131072 + j) ?? []) {
        const px = x - a.x, py = y - a.y, at = px * ux + py * uy, along = ux * dx + uy * dy;
        if (at < -1 || at > l + 1 || Math.abs(along) < 0.94 || Math.abs(a.z - z) > 5) continue;
        const left = (px * uy - py * ux) * (along > 0 ? 1 : -1); if (Math.abs(left) <= reach) found(left, along > 0, which);
      }
    }
  }
}

/** Every stretch of track once per direction: { near, runs: [{ which, type, points: [{ x, y, z, d, dx, dy, lane }] }] }.
 *  `lane` is 0, or tells apart the second and later lines on the same track. */
export function layTracks(net, modes) {
  const S = net.shapes, byMode = new Map(), near = new Near(), runs = [];
  for (let i = 0; i < net.tStart.length; i++) {
    const r = net.routes[net.tRoute[i]]; if (ROAD.has(r.kind)) continue;
    if (!byMode.has(r.mode)) byMode.set(r.mode, { type: TYPE[r.kind] ?? RAILWAY, shapes: new Set() });
    byMode.get(r.mode).shapes.add(net.shapeOf(i));
  }
  for (const [mode, { type, shapes }] of byMode) {
    const which = modes.indexOf(mode), reach = type === WATER ? 40 : 1.5;
    for (const s of shapes) {
      const points = []; for (let i = net.shapeOff[s]; i < net.shapeOff[s + 1]; i++) points.push({ x: S[i * 4], y: S[i * 4 + 1], z: S[i * 4 + 2], d: S[i * 4 + 3], lane: 0 });
      aim(points); const fresh = []; let run = null, was = true;
      points.forEach((p, i) => {
        let laid = false; const others = new Set();
        near.each([p.x, p.y, p.z, p.dx, p.dy], reach, (_, same, w) => { if (w === which) laid ||= same || type === WATER; else if (same) others.add(w); });
        p.lane = others.size;
        if (laid && was) run = null;
        else { if (!run) { run = { which, type, points: i ? [points[i - 1]] : [] }; fresh.push(run); } run.points.push(p); }
        was = laid;
      });
      for (const r of fresh) if (r.points.length > 1) { runs.push(r); near.add(r.points, which); }
    }
  }
  // `lane` keeps to one side of the map in both directions.
  for (const { points } of runs) { const a = points[0], b = points.at(-1), s = b.x - a.x + (b.y - a.y) * 0.37 < 0 ? -1 : 1; for (const p of points) p.lane = Math.abs(p.lane) * s; }
  for (const run of runs) run.points = bend(run.points);
  return { runs, near };
}
/** Which way the track runs at every point. */
function aim(points) { points.forEach((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; p.dx = (b.x - a.x) / l; p.dy = (b.y - a.y) / l; }); }
/** Round off the corners between mapped points, so that rails curve. */
function bend(points) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.y - a.y), turn = 1 - (a.dx * b.dx + a.dy * b.dy), n = turn > 0.00003 && turn < 0.3 ? Math.min(8, Math.ceil(l / 5)) : 1;
    for (let k = 1; k < n; k++) {
      const t = k / n, u = t * t * (3 - 2 * t), v = t * (1 - t) * (1 - t) * l, w = -t * t * (1 - t) * l, dx = a.dx + (b.dx - a.dx) * t, dy = a.dy + (b.dy - a.dy) * t, s = Math.hypot(dx, dy) || 1;
      out.push({ x: a.x + (b.x - a.x) * u + a.dx * v + b.dx * w, y: a.y + (b.y - a.y) * u + a.dy * v + b.dy * w, z: a.z + (b.z - a.z) * t, d: a.d + (b.d - a.d) * t, lane: a.lane, dx: dx / s, dy: dy / s });
    }
    out.push(b);
  }
  return out;
}

/** A flat ribbon along every run; the shader widens and paints it. */
export function ribbons(runs, modes) {
  const position = [], side = [], tint = [], info = [], index = [];
  for (const { which, type, points } of runs) {
    const [r, g, b] = rgb(modes[which].color);
    points.forEach((p, i) => {
      const v = position.length / 3;
      for (const k of [-1, 1]) { position.push(p.x, p.y, p.z); side.push(-p.dy, p.dx, k, p.d % 4200); tint.push(r, g, b); info.push(p.z < UNDERGROUND ? 1 : 0, which, type, p.lane); }
      if (i) index.push(v - 2, v - 1, v, v - 1, v + 1, v);
    });
  }
  return { position, side, tint, info, index };
}

// Cross-section of a guideway: pairs of [across, up] from the rails, with the way each face looks.
// Low ramps stand on solid walls instead.
const face = (a, b, na, nu) => ({ a, b, na, nu });
const FACES = [1, -1].flatMap((s) => [
  face(['wide', 'wall'], ['wide', 'floor'], s, 0), face(['wide', 'floor'], ['foot', 'under'], s * 0.7, -0.7),
  face(['lip', 'wall'], ['wide', 'wall'], 0, 1), face(['lip', 'top'], ['lip', 'wall'], -s, 0),
].map((f) => ({ ...f, s })));
export function guideways(runs) {
  const position = [], normal = [], index = [], pillars = [], cells = new Map();
  /** One pillar carries both tracks where they run side by side. */
  const stand = (x, y, z, dx, dy) => {
    const cx = Math.floor(x / 12), cy = Math.floor(y / 12);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of cells.get(`${cx + i},${cy + j}`) ?? []) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 7.5 && !p.both && Math.abs(p.z - z) < 1.5 && Math.abs(p.dx * dx + p.dy * dy) > 0.9) { p.x = (p.x + x) / 2; p.y = (p.y + y) / 2; p.wide = d + 2.4; p.both = true; return; }
    }
    const p = { x, y, z, dx, dy, wide: 3 }, k = `${cx},${cy}`; pillars.push(p); if (cells.has(k)) cells.get(k).push(p); else cells.set(k, [p]);
  };
  for (const { type, points } of runs) {
    if (type !== RAILWAY) continue;
    const up = (p) => p && p.z > SLOPE && !p.lane;
    for (const f of [...FACES, { a: ['foot', 'under'], b: ['-foot', 'under'], na: 0, nu: -1, s: 1 }]) {
      points.forEach((p, i) => {
        if (!up(p)) return;
        const high = p.z > 5, X = { wide: 2.3, lip: 2.08, foot: high ? 1.15 : 2.3, '-foot': high ? -1.15 : -2.3 }, Z = { wall: 0.62, top: 0, floor: high ? -0.75 : -p.z, under: high ? -1.75 : -p.z }, v = position.length / 3;
        for (const [x, z] of [f.a, f.b]) { const q = X[x] * f.s; position.push(p.x - p.dy * q, p.y + p.dx * q, p.z + Z[z]); normal.push(-p.dy * f.na, p.dx * f.na, f.nu); }
        if (up(points[i - 1])) index.push(v - 2, v - 1, v, v - 1, v + 1, v);
      });
    }
    // Pillars stand where the line crosses a 30 m grid, which lines up those of neighbouring tracks.
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]; if (!up(a) || !up(b) || Math.min(a.z, b.z) < 6) continue;
      const [p, q] = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? [a.x, b.x] : [a.y, b.y], from = Math.floor(p / 30), to = Math.floor(q / 30);
      for (let k = Math.min(from, to) + 1; k <= Math.max(from, to); k++) { const u = (k * 30 - p) / (q - p); stand(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u, a.dx, a.dy); }
    }
  }
  return { position, normal, index, pillars };
}

/** Platforms beside the stops of every railway, in short pieces that follow the curve of the track.
 *  Each piece: { x, y, z, dx, dy, long, wide, tall, tone }, `z` being its underside. */
export function platforms(net, near) {
  const seen = new Set(), done = [], above = [], below = [], p = [];
  const taken = (x, y, dx, dy, on, off) => done.some((q) => { const ox = x - q[0], oy = y - q[1]; return Math.abs(ox * dx + oy * dy) < on && Math.abs(ox * dy - oy * dx) < off && Math.abs(q[2] * dx + q[3] * dy) > 0.9; });
  for (let i = 0; i < net.tStart.length; i++) {
    const pattern = net.profPat[net.tProf[i]]; if (seen.has(pattern)) continue; seen.add(pattern);
    const { kind, mode } = net.routes[net.tRoute[i]]; if (ROAD.has(kind) || kind in TYPE) continue;
    const shape = net.patShape[pattern], low = mode.body.look === 'tram' ? 0.35 : mode.body.look === 'bilevel' ? 0.3 : 1.05, length = Math.min(longest(mode), 300) + 6;
    for (let k = net.patOff[pattern]; k < net.patOff[pattern + 1]; k++) {
      const at = net.patDist[k], [x, y, z, dx, dy] = net.runOn(shape, at, p), sides = []; near.each(p, 24, (left) => sides.push(left));
      const left = Math.min(...sides.filter((s) => s > 2.4)), right = Math.min(...sides.filter((s) => s < -2.4).map((s) => -s));
      // Between two tracks if there is room, otherwise on the right.
      const island = left > 6.6 && left < 20, wide = island ? left - 3.3 : Math.min(3.8, right - 3.3), aside = island ? left / 2 : -(1.65 + wide / 2);
      if (wide < 1.5 || taken(x - dy * aside, y + dx * aside, dx, dy, 60, 3)) continue;
      done.push([x - dy * aside, y + dx * aside, dx, dy]);
      const n = Math.ceil(length / 16), long = length / n, deep = z < UNDERGROUND, out = deep ? below : above;
      for (let j = 0; j < n; j++) {
        net.runOn(shape, at + (j + 0.5) * long - length / 2, p);
        const put = (off, z0, l, w, tall, tone, on = 0) => out.push({ x: p[0] - p[4] * off + p[3] * on, y: p[1] + p[3] * off + p[4] * on, z: p[2] + z0, dx: p[3], dy: p[4], long: l, wide: w, tall, tone });
        const base = deep || p[2] > 5 ? -0.9 : -Math.max(0, p[2]); put(aside, base, long + 0.15, wide, low - base, 'slab');
        if (deep) continue;
        for (const s of island ? [1, -1] : [1]) put(aside + s * (wide / 2 - 0.32), low, long + 0.15, 0.3, 0.03, 'edge');
        if (low > 0.5 && Math.abs(j + 0.5 - n / 2) < n * 0.36) { put(aside, low + 3.3, long + 0.15, Math.max(1.6, wide - 0.5), 0.22, 'roof'); put(aside, low, 0.22, 0.22, 3.3, 'post', -long / 4); put(aside, low, 0.22, 0.22, 3.3, 'post', long / 4); }
      }
    }
  }
  return { above, below };
}

/** A post with a sign at every stop along a street, facing the vehicles that call there. */
export function signs(net) {
  const seen = new Set(), done = new Set(), out = [], p = [];
  for (let i = 0; i < net.tStart.length; i++) {
    const pattern = net.profPat[net.tProf[i]]; if (seen.has(pattern)) continue; seen.add(pattern);
    const { kind } = net.routes[net.tRoute[i]]; if (!ROAD.has(kind) && kind !== 'streetcar') continue;
    for (let k = net.patOff[pattern]; k < net.patOff[pattern + 1]; k++) {
      const s = net.patStop[k]; if (done.has(s)) continue; done.add(s);
      const [, x, y] = net.stops[s], [px, py, , dx, dy] = net.runOn(net.patShape[pattern], net.patDist[k], p), side = (y - py) * dx - (x - px) * dy, off = Math.max(0, 5.2 - Math.abs(side)) * (side > 0 ? 1 : -1); // never on the road itself
      const at = { x: x - dy * off, y: y + dx * off, dx, dy };
      out.push({ ...at, z: 0, long: 0.09, wide: 0.09, tall: 2.9, tone: 'post' }, { ...at, x: at.x - dx * 0.08, y: at.y - dy * 0.08, z: 2.15, long: 0.05, wide: 0.5, tall: 0.75, tone: 'sign' });
    }
  }
  return out;
}
