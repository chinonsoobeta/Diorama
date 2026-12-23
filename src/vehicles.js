// How vehicles look. Every bus and every car of a train is the same rounded shell, drawn thousands
// of times in one go. The shader paints the rest: windows, doors, wheels and lights up close, and a
// plain bright shape from far away, where vehicles are drawn larger than life.
import { BOARD } from './boards.js';
import { HAZE } from './light.js';

export const LOOKS = { bus: 0, tram: 1, metro: 2, bilevel: 3, ferry: 4, house: 5 }; // `house` is the wheelhouse on top of a ferry

/** Shared by every shader of the 3D layer: light, haze and where the camera is. */
export const AIR = `
uniform mat4 view; uniform vec3 eye; uniform vec3 lens; uniform vec4 fog; uniform vec3 haze; uniform vec4 sun; uniform vec3 beam; uniform vec4 soft; uniform vec4 city;
${HAZE}
vec3 lit(vec3 c, vec3 n) { return c * (soft.rgb * soft.w * (0.92 + 0.16 * n.z) + beam * sun.w * max(dot(n, sun.xyz), 0.0)); }
vec3 seen(vec3 c, float w) { return mix(c, haze, hazeAt(fog, w)); }
float between(float v, float a, float b, float s) { return smoothstep(a - s, a + s, v) * (1.0 - smoothstep(b - s, b + s, v)); }
float own(vec2 q) { vec3 k = fract(vec3(q.xyx) * 0.1031); k += dot(k, k.yzx + 33.33); return fract((k.x + k.y) * k.z); }
/** Draw a point as if it were \`metres\` nearer, so that larger-than-life vehicles are not cut off by the walls beside them. */
vec4 nearer(vec4 q, float metres) { q.z += lens.z * (q.w / max(q.w - metres / lens.x, q.w * 0.2) - 1.0); return q; }`;
// lens: metres per pixel in the middle of the view, distance to it in pixels, and the depth constant of the projection

// Per vehicle: where (x, y, z, and the picture with its destination plus its own number, less than 1), which way (heading, length, width),
// skin (colour, height) and kind (look, ends, larger than life 0..1, slope).
// `ends`: 1 if this car is the front of the train, 2 the back, 3 both, plus 4 when it is the chosen one.
export const INSTANCE = `
attribute vec4 at; attribute vec4 way; attribute vec4 skin; attribute vec4 kind;
#define L way.z
#define W way.w
#define H skin.w
vec3 place(vec3 p) { return vec3(at.xy + way.xy * p.x + vec2(-way.y, way.x) * p.y, at.z + p.z + p.x * kind.w); }`;

/** Sixteen columns around the plan, four rows up: floor, top of the wall, halfway round the roof's edge, roof. */
export function shell() {
  const turn = [], corner = [], index = [], cols = 16;
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) {
    for (let i = 0; i < 4; i++) {
      const a = ((from + i * 30) * Math.PI) / 180;
      for (const [up, el] of [[0, 0], [1, 0], [1, 0.8], [1, Math.PI / 2]]) { turn.push(Math.cos(a), Math.sin(a), Math.cos(el), Math.sin(el)); corner.push(sx, sy, up); }
    }
  }
  for (let c = 0; c < cols; c++) for (let r = 0; r < 3; r++) { const a = c * 4 + r, b = ((c + 1) % cols) * 4 + r; index.push(a, b, b + 1, a, b + 1, a + 1); }
  for (let c = 1; c < cols - 1; c++) index.push(3, c * 4 + 3, c * 4 + 7);
  return { turn, corner, index };
}

/** How a vehicle looks from afar. `ends`: 1 where it ends in front and at the back. */
export const PLAIN = `
vec3 plain(vec2 ends) {
  float hw = dim.y * 0.5, hl = dim.x * 0.5, dark = city.z; vec3 nor = normalize(facing);
  float rim = max(abs(p.y) / hw, max(ends.x - (hl - p.x) / hw, ends.y - (hl + p.x) / hw));
  vec3 c = dim.w < 0.5 ? color : mix(PALE, color, smoothstep(0.42, 0.56, rim));
  return mix(lit(c, nor), c * (0.86 + 0.14 * max(nor.z, 0.0)), mix(0.5, 0.88, dark));
}`;

export const VEHICLE = {
  vertex: `${AIR}${INSTANCE}
attribute vec4 turn; attribute vec3 corner;
varying vec3 p; varying vec3 n; varying vec3 facing; varying vec2 far; flat varying vec4 dim; flat varying vec4 what; flat varying vec3 color; flat varying float name;
void main() {
  float chosen = step(3.5, kind.y), ends = kind.y - 4.0 * chosen, big = kind.z; bool rail = kind.x > 0.5 && kind.x < 3.5;
  bool end = corner.x > 0.0 ? mod(ends, 2.0) > 0.5 : ends > 1.5;
  float edge = min(W * mix(0.1, 0.2, big), 0.6 + W * big), r = end ? min(W * mix(0.17, 0.44, big), L * 0.45) : 0.0;
  vec2 a = end ? turn.xy : vec2(0.0, corner.y); float in_ = r - edge + edge * turn.z;
  p = vec3(corner.x * (L * 0.5 - r) + (end ? a.x * in_ : 0.0), corner.y * (W * 0.5 - r) + a.y * in_, corner.z * (H - edge) + edge * turn.w);
  if (end) p.x -= corner.x * (rail ? 0.42 : corner.x > 0.0 ? 0.16 : 0.04) * (1.0 - big) * p.z / H; // windscreens lean back
  n = vec3(turn.xy * turn.z, turn.w); facing = vec3(way.xy * n.x + vec2(-way.y, way.x) * n.y, n.z);
  dim = vec4(L, W, H, kind.x); what = vec4(ends, big, fract(at.w), chosen); color = skin.rgb; name = floor(at.w);
  vec4 q = view * vec4(place(p), 1.0); far = vec2(q.w, lens.x * q.w / lens.y); gl_Position = nearer(q, big * W * 1.2);
}`,
  fragment: `${AIR}${BOARD}
uniform float opacity;
varying vec3 p; varying vec3 n; varying vec3 facing; varying vec2 far; flat varying vec4 dim; flat varying vec4 what; flat varying vec3 color; flat varying float name;
const vec3 WARM = vec3(1.0, 0.90, 0.72), PALE = vec3(0.94, 0.955, 0.97), INK = vec3(0.06, 0.08, 0.105);
vec3 near() {
  float len = dim.x, wide = dim.y, tall = dim.z, hl = len * 0.5, hw = wide * 0.5, dark = city.z; int look = int(dim.w + 0.5);
  bool front = mod(what.x, 2.0) > 0.5, back = what.x > 1.5;
  vec3 ax = normalize(n), nor = normalize(facing), px = dFdx(p), py = dFdy(p), s = (abs(px) + abs(py)) * 0.6 + 0.002, c = color, glow = vec3(0.0);
  float u = p.x, y = abs(p.y), v = p.z, top = smoothstep(0.55, 0.8, ax.z); bool side = abs(ax.y) > abs(ax.x);
  // What this point is part of. Glass has a pane number and a place within the pane.
  float glass = 0.0, trim = 0.0, door = 0.0, lamp = 0.0, tail = 0.0; vec2 board = vec2(0.0), pane = vec2(0.0), in_ = vec2(0.0, 0.5); // board: how wide it is, and how high up its top
  if (look == 0) { // bus
    if (side) {
      float wheel = min(length(vec2(u - hl + 2.75, v - 0.48)), length(vec2(u + hl - 3.3, v - 0.48))); if (len > 15.0) wheel = min(wheel, length(vec2(u - hl + 8.7, v - 0.48)));
      if (v < 0.27 && wheel > 0.48) discard;
      float cell = (u + hl) / 1.5; pane = vec2(floor(cell), 1.0); in_ = vec2((fract(cell) - 0.5) * 1.5, v - 1.1);
      trim = between(v, 0.98, 2.62, s.z) * between(u, -hl + 0.42, hl - 0.2, s.x);
      glass = between(v, 1.1, 2.52, s.z) * between(fract(cell), 0.035, 0.965, s.x / 1.5) * between(u, -hl + 0.5, hl - 0.28, s.x);
      if (p.y < 0.0) { // doors open to the kerb
        float at_ = min(abs(u - hl + 1.3), abs(u - (len > 15.0 ? 1.0 : -0.9))); if (len > 15.0) at_ = min(at_, abs(u + hl - 5.2));
        float open = 1.0 - smoothstep(0.66 - s.x, 0.66 + s.x, at_); door = open * between(v, 0.3, 2.62, s.z);
        glass = mix(glass, between(at_, 0.05, 0.58, s.x) * between(v, 0.45, 2.5, s.z), open); trim = max(trim, door); if (open > 0.5) in_ = vec2(at_ - 0.3, v - 0.7);
      }
      float tyre = 1.0 - smoothstep(0.48 - s.x, 0.48 + s.x, wheel), arch = (1.0 - smoothstep(0.6 - s.x, 0.6 + s.x, wheel)) * step(v, 1.08);
      c = mix(c * mix(0.8, 1.0, smoothstep(0.5, 0.9, v)), INK * 0.6, arch); c = mix(c, mix(vec3(0.5), INK * 0.8, smoothstep(0.24 - s.x, 0.24 + s.x, wheel)), tyre); if (arch > 0.5) { glass = 0.0; trim = 0.0; }
    } else if (ax.x > 0.0) {
      if (v < 0.2) discard;
      trim = (1.0 - smoothstep(hw - 0.12 - s.y, hw - 0.12 + s.y, y)) * between(v, 0.92, 3.05, s.z); board = vec2(wide - 0.4, 2.94); glass = trim * between(v, 1.0, board.y - board.x * END - 0.04, s.z); in_ = vec2(9.0, v - 1.0);
      lamp = between(y, hw - 0.62, hw - 0.24, s.y) * between(v, 0.56, 0.74, s.z);
    } else {
      if (v < 0.27) discard;
      float w = 1.0 - smoothstep(hw - 0.34 - s.y, hw - 0.34 + s.y, y); trim = w * between(v, 1.5, 2.5, s.z); glass = w * between(v, 1.6, 2.4, s.z); in_ = vec2(9.0, v - 1.6);
      c = mix(c, c * 0.62, w * between(v, 0.5, 1.3, s.z) * step(0.5, fract(v / 0.11))); tail = between(y, hw - 0.3, hw - 0.12, s.y) * between(v, 0.75, 1.5, s.z);
    }
    vec3 lid = mix(color, PALE, 0.3); float unit = max(between(u, -hl + 1.0, -hl + 4.2, s.x), between(u, 0.6, 2.6, s.x)) * (1.0 - smoothstep(0.86 - s.y, 0.86 + s.y, y));
    c = mix(c, mix(lid, lid * (0.72 + 0.1 * step(0.5, fract(u / 0.32))), unit), top);
  } else if (look < 4) { // trains and trams
    float low = look == 1 ? 0.3 : look == 3 ? 0.62 : 1.02, sill = look == 1 ? 0.98 : look == 3 ? 1.02 : tall * 0.5, head = look == 1 ? 2.62 : look == 3 ? 1.95 : tall * 0.76, up = look == 3 ? 2.6 : head + 0.16;
    if (side) {
      float n_ = look == 1 ? 1.0 : look == 3 ? 2.0 : max(2.0, floor(len / 5.4)), gap = len / n_, at_ = abs(mod(u + hl, gap) - gap * 0.5), bogie = min(abs(u - hl + 2.5), abs(u + hl - 2.5));
      if (v < low - 0.02) { // running gear
        if (look == 1) { if (v < 0.12) discard; } else if (bogie > 1.55 && (v < low * 0.42 || abs(u) > hl - 4.6)) discard;
        c = INK * (0.75 + 0.5 * step(0.5, fract(u * 0.9)) * step(1.55, bogie));
      } else {
        float hatch = 1.0 - smoothstep(0.7 - s.x, 0.7 + s.x, at_), cell = (u + hl) / 1.45; door = hatch * between(v, low, up, s.z);
        float ends_ = between(u, -hl + (back ? 1.0 : 0.25), hl - (front ? 1.0 : 0.25), s.x);
        pane = vec2(floor(cell), 1.0); in_ = vec2((fract(cell) - 0.5) * 1.45, v - sill);
        trim = between(v, sill - 0.12, head + 0.12, s.z) * ends_; glass = between(v, sill, head, s.z) * between(fract(cell), 0.03, 0.97, s.x / 1.45) * ends_ * smoothstep(0.7, 0.72, at_);
        if (look == 3) { float hi = between(v, 2.8, 3.62, s.z) * ends_; trim = max(trim, between(v, 2.68, 3.74, s.z) * ends_); glass = max(glass, hi * between(fract(cell), 0.03, 0.97, s.x / 1.45)); if (v > 2.4) { pane.y = 2.0; in_.y = v - 2.8; } }
        float leaf = between(at_, 0.07, 0.56, s.x) * between(v, sill - 0.25, head, s.z) * hatch; glass = max(glass * (1.0 - door), leaf); if (door > 0.5) in_ = vec2(at_ - 0.3, v - sill + 0.1);
        c = mix(c, PALE, door * 0.85); trim *= 1.0 - door; c = mix(c, INK, hatch * between(at_, -0.02, 0.02, s.x) * step(low, v) * (1.0 - step(up, v)));
        c = mix(c, PALE, smoothstep(up + 0.02, up + 0.12, v));
        if (look > 1 || front || back) { // above a door, or between two decks. A tram has short parts, and only the first and the last one carry it
          board = look == 3 ? vec2(3.9, 2.65) : look == 1 ? vec2(4.0, 3.38) : vec2(3.3, head + 0.6);
          trim = max(trim, between(v, board.y - board.x * SIDE, board.y, s.z) * (1.0 - smoothstep(board.x * 0.5 - s.x, board.x * 0.5 + s.x, abs(u))));
        }
      }
    } else {
      if (v < 0.35) discard;
      bool cab = ax.x > 0.0 ? front : back;
      if (cab) {
        float sit = look == 3 ? 2.45 : look == 1 ? 1.05 : tall * 0.44, over = tall - wide * 0.1 - 0.07, in2 = 1.0 - smoothstep(hw - 0.19 - s.y, hw - 0.19 + s.y, y);
        trim = in2 * between(v, sit - 0.1, over, s.z); board = vec2(wide - 0.38, over); glass = in2 * between(v, sit, over - board.x * END - 0.04, s.z); in_ = vec2(9.0, v - sit);
        float on = between(y, hw - 0.72, hw - 0.3, s.y) * between(v, sit - 0.5, sit - 0.32, s.z);
        if (ax.x > 0.0) lamp = on; else tail = on; c = mix(c, INK, 1.0 - smoothstep(0.55, 0.62, v));
      } else c = mix(color * 0.7, INK, 1.0 - smoothstep(hw - 0.4, hw - 0.36, y));
    }
    float unit = between(abs(u), len * 0.12, len * 0.12 + min(3.0, len * 0.24), s.x) * (1.0 - smoothstep(0.84 - s.y, 0.84 + s.y, y));
    vec3 lid = PALE * 0.93; c = mix(c, mix(color, mix(lid, lid * (0.7 + 0.1 * step(0.5, fract(u / 0.36))), unit), smoothstep(0.93, 0.99, ax.z)), top);
  } else { // ferry
    float base = look == 4 ? 2.0 : 0.0, sill = base + (look == 4 ? 0.7 : 0.9), head = base + (look == 4 ? 2.3 : 1.95), k = side ? u : p.y, cell = k / 1.9;
    float rim_ = (side ? hl : hw) - 0.8; pane = vec2(floor(cell), side ? 1.0 : 2.0); in_ = vec2((fract(cell) - 0.5) * 1.9, v - sill);
    trim = between(v, sill - 0.12, head + 0.12, s.z) * between(k, -rim_ - 0.1, rim_ + 0.1, side ? s.x : s.y); glass = between(v, sill, head, s.z) * between(fract(cell), 0.05, 0.95, (side ? s.x : s.y) / 1.9) * between(k, -rim_, rim_, side ? s.x : s.y);
    c = mix(color, PALE, look == 4 ? smoothstep(base - s.z, base + s.z, v) : 1.0); c = mix(c, PALE, between(v, 1.2, 1.4, s.z) * (look == 4 ? 1.0 : 0.0)); c = mix(c, look == 4 ? vec3(0.62, 0.68, 0.72) : color, smoothstep(0.9, 0.99, ax.z));
  }
  float wall = 1.0 - top; glass *= wall; trim *= wall;
  c = mix(c, INK, trim); vec3 to = lit(c, nor) * mix(0.72, 1.0, smoothstep(0.0, 1.2, v));
  // Behind the glass: the sky by day, a lit cabin with people in it by night.
  float someone = step(0.42, own(pane + floor(what.z * 89.0))) * (1.0 - smoothstep(0.03, 0.08, far.y)); vec2 k = in_ - vec2((own(pane.yx + what.z * 53.0) - 0.5) * 0.5, 0.0);
  float person = someone * (1.0 - smoothstep(-0.015, 0.015, min(length(k - vec2(0.0, 0.42)) - 0.115, max(abs(k.x) - 0.22 + max(k.y - 0.12, 0.0) * 0.8, k.y - 0.26))));
  vec3 day = mix(INK * 1.4, haze, 0.18 + 0.2 * clamp(in_.y, 0.0, 1.0)) * mix(1.0, 0.55, person * 0.7), night = WARM * (in_.x > 5.0 ? 0.16 + 0.3 * smoothstep(0.1, 1.5, in_.y) * (1.0 - 0.5 * smoothstep(0.2, 1.2, y)) : 0.62 + 0.24 * clamp(in_.y, 0.0, 1.2)) * (1.0 - 0.82 * person);
  to = mix(to, mix(day * (0.45 + 0.65 * soft.w), night, dark), glass);
  if (board.x > 0.0 && gl_FrontFacing) { // where it goes. When a wall hides a vehicle, its far side shines through as well, but not the letters there
    vec2 size = vec2(side ? -sign(p.y) : sign(ax.x), -1.0 / (side ? SIDE : END)) / board.x;
    to = lights(to, side, vec2(0.5, 0.0) + vec2(side ? u : p.y, v - board.y) * size, (side ? px.xz : px.yz) * size, (side ? py.xz : py.yz) * size, name, far.y, dark);
  }
  to = mix(to, vec3(1.0, 0.97, 0.88) * mix(0.96, 1.4, dark), lamp); to = mix(to, vec3(0.95, 0.09, 0.07) * mix(0.75, 1.15, dark), tail);
  return to;
}
${PLAIN}
void main() {
  float simple = max(what.y, smoothstep(0.12, 0.4, far.y)); vec3 c = simple < 0.999 ? near() : vec3(0.0); if (simple > 0.001) c = mix(c, plain(vec2(step(0.5, mod(what.x, 2.0)), step(1.5, what.x))), simple);
  gl_FragColor = vec4(seen(c, far.x), 1.0) * opacity;
}`,
};

/** One quad on the ground and two that face the viewer, for the light of the lamps. */
export function flats() {
  const spot = [], index = [];
  for (let part = 0; part < 3; part++) { const v = part * 4; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) spot.push(x, y, part); index.push(v, v + 1, v + 2, v, v + 2, v + 3); }
  return { spot, index };
}

/** What a vehicle does to the ground: shadow, light ahead, a wake, its mirror image in a wet street, and the yellow ring around the chosen one. */
export const GROUND = {
  vertex: `${AIR}${INSTANCE}
attribute vec3 spot; uniform vec2 screen; uniform vec3 weather;
varying vec3 p; varying vec3 from; varying vec2 far; flat varying vec4 paint; flat varying vec4 dim; flat varying vec4 what; flat varying vec3 fell; flat varying vec3 color;
void main() {
  float chosen = step(3.5, kind.y), ends = kind.y - 4.0 * chosen, big = kind.z, scale = mix(1.0, W / 2.7, big), dark = city.z; bool front = mod(ends, 2.0) > 0.5, back = ends > 1.5;
  dim = vec4(L, W, H, kind.x); what = vec4(ends, big, scale, chosen); color = vec3(0.0); from = vec3(0.0); paint = vec4(0.0); far = vec2(1.0); p = vec3(spot.xy, spot.z); gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (spot.z < 0.5) {
    vec2 off = eye.xy - at.xy; from = vec3(dot(off, way.xy), dot(off, vec2(-way.y, way.x)), eye.z - at.z); // the camera, as the vehicle sees it
    paint = vec4(skin.rgb, weather.x * (1.0 - big) * (1.0 - smoothstep(0.4, 1.4, abs(at.z))) * step(kind.x, 3.5));
    // The shadow falls away from the sun; up on a guideway or down in a tunnel only the part under the train shows.
    vec2 fall = -sun.xy / max(sun.z, 0.2) * H * 0.9 * (1.0 - smoothstep(0.0, 1.5, at.z)) * step(-1.9, at.z); fall *= min(1.0, 7.0 * scale / max(length(fall), 0.001));
    fell = vec3(dot(fall, way.xy), dot(fall, vec2(-way.y, way.x)), smoothstep(0.02, 0.12, sun.z) * (1.0 - dark) * (1.0 - weather.z));
    vec4 q = view * vec4(at.xyz, 1.0); float m = lens.x * q.w / lens.y, pad = max(max(1.0 * scale, chosen * 5.0 * m), 15.0 * step(0.01, paint.w)), ahead = kind.x < 3.5 && front ? 17.0 * dark * (1.0 - big) : 0.0, wake = kind.x > 3.5 && kind.x < 4.5 ? 90.0 : 0.0;
    float joint = big < 0.5 ? 0.175 : -0.5 * big; // half the gap to the next car, see place() in scene.js
    p.x = spot.x > 0.0 ? L * 0.5 + (front ? pad + ahead + max(fell.x, 0.0) : joint) : -L * 0.5 - (back ? pad + wake - min(fell.x, 0.0) : joint);
    p.y = spot.y > 0.0 ? W * 0.5 + pad + max(fell.y, 0.0) + ahead * 0.2 + wake * 0.2 : -W * 0.5 - pad + min(fell.y, 0.0) - ahead * 0.2 - wake * 0.2;
    q = view * vec4(place(vec3(p.xy, 0.05)), 1.0); far = vec2(q.w, m); gl_Position = nearer(q, big * W * 1.2);
  } else if (dark > 0.05 && big < 0.5 && kind.x < 3.5 && (spot.z < 1.5 ? front : back)) {
    bool head = spot.z < 1.5; vec3 c = place(vec3((head ? 0.5 : -0.5) * L + (head ? 0.3 : -0.3), 0.0, head ? 0.75 : 1.1)), to = normalize(eye - c); float facing = dot(to.xy, way.xy) * (head ? 1.0 : -1.0);
    if (facing < 0.05) return;
    vec4 q = view * vec4(c, 1.0); if (q.w < 1.0) return; float m = lens.x * q.w / lens.y, r = (head ? 3.4 : 1.9) / m + 2.0;
    color = (head ? vec3(1.0, 0.93, 0.78) * 0.5 : vec3(1.0, 0.16, 0.1) * 0.4) * dark * smoothstep(0.05, 0.6, facing) * (1.0 - 2.0 * big) * (1.0 - smoothstep(0.35, 0.8, m)); far = vec2(q.w, m);
    q.xy += spot.xy * r * 2.0 / screen * q.w; gl_Position = nearer(q, 1.5);
  }
}`,
  fragment: `${AIR}
varying vec3 p; varying vec3 from; varying vec2 far; flat varying vec4 paint; flat varying vec4 dim; flat varying vec4 what; flat varying vec3 fell; flat varying vec3 color;
/** The vehicle as a wet street shows it, upside down: a plain box with windows and lamps. Its colour, and how clearly it is seen. */
vec4 mirror(bool front, bool back) {
  vec3 to = normalize(vec3(p.xy - from.xy, max(from.z, 0.3))); float rough = own(floor(p.xy * 3.0)) - 0.5; to.xy += to.yx * vec2(-1.0, 1.0) * rough * 0.03;
  vec3 a = (vec3(back ? -dim.x * 0.5 : -99.0, -dim.y * 0.5, 0.25) - vec3(p.xy, 0.0)) / (to + 1e-5), b = (vec3(front ? dim.x * 0.5 : 99.0, dim.y * 0.5, dim.z + 0.25) - vec3(p.xy, 0.0)) / (to + 1e-5), in_ = min(a, b), out_ = max(a, b);
  float d = max(max(in_.x, in_.y), in_.z); if (d <= 0.0 || d >= min(min(out_.x, out_.y), out_.z)) return vec4(0.0);
  vec3 hit = vec3(p.xy, 0.0) + to * d; bool end = in_.x >= max(in_.y, in_.z), ahead = hit.x > 0.0; float z = hit.z - 0.25, dark = city.z, glass = smoothstep(0.9, 1.2, z) * (1.0 - smoothstep(2.3, 2.7, z));
  vec3 c = mix(lit(paint.rgb, vec3(0.0, 0.0, 1.0)) * 0.8 * mix(1.0, 0.55, dark), mix(vec3(0.16, 0.19, 0.22), vec3(0.95, 0.78, 0.52), dark), glass * (end ? 0.75 : 0.9));
  if (end) c += (ahead ? vec3(1.6, 1.49, 1.25) : vec3(1.3, 0.16, 0.10)) * exp(-pow((abs(hit.y) - dim.y * 0.32) / 0.34, 2.0) - pow((z - 0.7) / 1.1, 2.0)) * (0.25 + 0.75 * dark);
  return vec4(c, paint.w * min((0.05 + 0.95 * pow(1.0 - to.z, 4.0)) * 1.25, 0.85) * exp(-d * 0.05) * (0.86 + 0.14 * rough)); // clearest where one looks along the street
}
float box(vec2 q, vec2 h, float r) { vec2 d = abs(q) - h + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
void main() {
  if (p.z > 0.5) { float r = length(p.xy), a = max(0.0, 1.0 - r); gl_FragColor = vec4(color * (a * a * a + 0.6 * pow(a, 12.0)) * (1.0 - hazeAt(fog, far.x)), 0.0); return; }
  vec2 h = dim.xy * 0.5, q = p.xy; float k = what.z, big = what.y, dark = city.z; bool front = mod(what.x, 2.0) > 0.5, back = what.x > 1.5;
  if (!front && q.x > 0.0 || !back && q.x < 0.0) q.x *= 0.5; // the next car carries on
  float r = dim.y * mix(0.17, 0.44, big), under = box(q, h, r), away = box(q - fell.xy * 0.5, h + abs(fell.xy) * 0.5, r);
  float shadow = max(mix(0.5, 0.62, dark) * (1.0 - smoothstep(-0.35 * k, 0.75 * k, under)), 0.3 * fell.z * (1.0 - smoothstep(-0.25 * k, 0.35 * k, away)));
  vec3 light = vec3(0.0); float white = 0.0;
  if (dim.w > 3.5) { // ferries leave a wake
    float b = -p.x - h.x, spread = h.y * 0.75 + max(b, 0.0) * 0.16; shadow *= 0.5;
    white = step(0.0, b) * exp(-b / 34.0) * (0.5 * exp(-pow((abs(p.y) - spread) / 1.3, 2.0)) + 0.32 * (1.0 - smoothstep(0.0, spread, abs(p.y))) * (0.6 + 0.4 * sin(b * 1.7 + 3.0 * sin(p.y * 0.8)))) * (1.0 - big);
  } else if (front && p.x > h.x) {
    float a = p.x - h.x, w = 0.8 + a * 0.3; light = vec3(1.0, 0.9, 0.7) * 0.42 * dark * (1.0 - big) * exp(-a / 6.0) * smoothstep(0.0, 1.2, a) * (1.0 - smoothstep(w * 0.4, w * 1.25, abs(p.y)));
  }
  float ring = what.w * (1.0 - smoothstep(2.6, 3.4, under / max(far.y, 0.001))) * smoothstep(0.12, 0.4, far.y);
  float clear = 1.0 - hazeAt(fog, far.x); shadow *= clear * (1.0 - ring); vec3 c = mix(light, vec3(1.0, 0.824, 0.247), ring) + vec3(0.8, 0.9, 0.95) * white * mix(1.0, 0.45, dark);
  gl_FragColor = vec4(c * clear, max(shadow, max(ring, white * 0.8) * clear));
  if (paint.w > 0.01 && under > 0.0) { vec4 m = mirror(front, back); m.a *= smoothstep(0.0, 0.25, under) * clear; gl_FragColor = vec4(gl_FragColor.rgb * (1.0 - m.a) + m.rgb * m.a, max(gl_FragColor.a, m.a)); }
}`,
};
