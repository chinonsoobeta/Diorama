// Paints a train that is near with the drawings of its model. The light, the haze and the people behind the windows are those of every other vehicle.

/** `board`: the shader code for destinations, see boards.js. `far`: that for `vec3 plain(vec2 ends)`, how a vehicle looks from afar. */
export const TRAIN = {
  vertex: (air, instance) => `${air}${instance}
attribute float part; attribute vec3 tone; uniform vec3 size;
varying vec3 p; varying vec3 n; varying vec3 facing; varying vec3 look; varying vec2 far; varying vec3 plainly; flat varying vec4 dim; flat varying vec4 what; flat varying vec3 color; flat varying float name; flat varying float piece;
void main() {
  float chosen = step(3.5, kind.y); p = position * vec3(L, W, H) / size; n = normal; facing = vec3(way.xy * n.x + vec2(-way.y, way.x) * n.y, n.z);
  vec3 at_ = place(p); look = at_ - eye; dim = vec4(L, W, H, kind.x); what = vec4(kind.y - 4.0 * chosen, kind.z, fract(at.w), chosen); color = skin.rgb; name = floor(at.w); piece = part; plainly = tone;
  vec4 q = view * vec4(at_, 1.0); far = vec2(q.w, lens.x * q.w / lens.y); gl_Position = nearer(q, kind.z * W * 1.2);
}`,
  fragment: (air, board, far) => `${air}${board}
uniform float opacity; uniform float ghost; uniform sampler2D sidePaint; uniform sampler2D sideMarks; uniform sampler2D leftPaint; uniform sampler2D leftMarks; uniform sampler2D frontPaint; uniform sampler2D frontMarks; uniform sampler2D roofPaint; uniform vec3 size; uniform vec3 decks; uniform vec4 signFront; uniform vec3 signSide[3];
varying vec3 p; varying vec3 n; varying vec3 facing; varying vec3 look; varying vec2 far; varying vec3 plainly; flat varying vec4 dim; flat varying vec4 what; flat varying vec3 color; flat varying float name; flat varying float piece;
const vec3 WARM = vec3(1.0, 0.90, 0.72), PALE = vec3(0.94, 0.955, 0.97), INK = vec3(0.06, 0.08, 0.105);
${far}
vec3 near() {
  float dark = city.z; vec3 ax = normalize(n), nor = normalize(facing), a = abs(ax), px = dFdx(p), py = dFdy(p), to = normalize(look); int kind_ = int(piece + 0.5);
  if (kind_ > 1) { // one plain colour. Bellows have folds
    vec3 c = plainly; if (kind_ == 3) c *= mix(mix(0.65, 1.5, smoothstep(0.2, 0.8, abs(fract(p.x / 0.09) - 0.5) * 2.0)), 1.0, smoothstep(0.02, 0.05, far.y));
    return lit(c, nor) * mix(0.72, 1.0, smoothstep(0.0, 1.2, p.z));
  }
  // Every point wears the drawing that it faces. size: length, width and height of the car.
  bool lid = kind_ == 0 && ax.z > 0.8 && a.x < 0.55, end = !lid && ax.x > a.y; vec4 paint; float mark = 0.5;
  if (lid) paint = textureGrad(roofPaint, vec2(p.x / size.x + 0.5, 0.5 - p.y / size.y), px.xy / size.xy, py.xy / size.xy);
  else {
    vec2 q = vec2(end ? p.y : p.x, -p.z), by = 1.0 / vec2(end ? size.y : size.x, size.z), dx = vec2(end ? px.y : px.x, -px.z) * by, dy = vec2(end ? py.y : py.x, -py.z) * by; q = q * by + vec2(0.5, 1.0);
    if (end) { paint = textureGrad(frontPaint, q, dx, dy); mark = textureGrad(frontMarks, q, dx, dy).r; } else if (p.y > 0.0) { paint = textureGrad(leftPaint, q, dx, dy); mark = textureGrad(leftMarks, q, dx, dy).r; } else { paint = textureGrad(sidePaint, q, dx, dy); mark = textureGrad(sideMarks, q, dx, dy).r; }
  }
  if (mark < 0.25) discard;
  if (kind_ == 1) nor = normalize(vec3(nor.xy, 0.0));
  float glass = clamp(paint.a * 2.0 - 1.0, 0.0, 1.0), steel = clamp(1.0 - paint.a * 2.0, 0.0, 1.0), lamp = clamp(mark * 2.0 - 1.0, 0.0, 1.0); vec3 c = paint.rgb, back = reflect(to, nor); float graze = pow(1.0 - abs(dot(to, nor)), 4.0);
  // What shines back: the sky from above, and the street from below.
  vec3 sky = mix(mix(INK * 2.0, haze, 0.35), haze * 1.05, smoothstep(-0.12, 0.25, back.z)) * mix(1.0, 0.5, dark);
  vec3 shade = lit(c, nor) * mix(kind_ == 1 ? 0.45 : 0.72, 1.0, kind_ == 1 ? 0.0 : smoothstep(0.0, 1.2, p.z)), was = shade;
  shade = mix(shade, shade * mix(0.8, 1.12, smoothstep(-0.3, 0.5, back.z)) + sky * 0.12, steel) + (kind_ == 0 ? sky * graze * 0.22 : vec3(0.0));
  if (glass > 0.0) {
    // Behind the glass: the sky by day, a lit cabin with people in it by night. decks: how high the floor or the two floors are, and whether a driver sits in front in the dark.
    float deck = p.z > decks.y ? decks.y : decks.x, u = end ? p.y : p.x, cell = u / 0.82, up = p.z - deck; bool cab = end && decks.z > 0.5; vec2 pane = vec2(floor(cell), (end ? 3.0 : p.y > 0.0 ? 1.0 : 2.0) + deck);
    float stands = step(0.72, own(pane + 7.0 + floor(what.z * 31.0))) * 0.42, someone = cab ? 0.0 : step(0.42, own(pane + floor(what.z * 89.0))) * (1.0 - smoothstep(0.03, 0.08, far.y)); vec2 k = vec2((fract(cell) - 0.5) * 0.82 - (own(pane.yx + what.z * 53.0) - 0.5) * 0.36, up - 0.72 - stands);
    float person = someone * (1.0 - smoothstep(-0.015, 0.015, min(length(k - vec2(0.0, 0.42)) - 0.115, max(abs(k.x) - 0.22 + max(k.y - 0.12, 0.0) * 0.8, k.y - 0.26))));
    vec3 day = mix(c * (0.55 + 0.55 * soft.w), sky, 0.13 + 0.12 * clamp(up - 0.8, 0.0, 1.2) + 0.6 * graze) * mix(1.0, 0.7, person), night = WARM * (cab ? 0.14 + 0.2 * smoothstep(0.6, 2.2, up) : 0.6 + 0.26 * clamp((up - 0.6) / 1.5, 0.0, 1.0)) * (1.0 - 0.82 * person) + c * 0.25;
    shade = mix(shade, mix(day, night, dark), glass);
  }
  if (gl_FrontFacing && kind_ == 0) { // where it goes. The rear shows it too
    vec3 s = end ? signFront.xyz : signSide[0]; bool one = !end || signFront.w < 1.5; if (!end) for (int i = 1; i < 3; i++) if (abs(p.x - signSide[i].x) < abs(p.x - s.x)) s = signSide[i];
    if (s.z > 0.0 && !lid) { float h = one ? SIDE : END; vec2 by = vec2(end ? 1.0 : -sign(p.y), -1.0 / h) / s.z; shade = lights(shade, one, vec2(0.5) + vec2((end ? p.y : p.x) - s.x, p.z - s.y) * by, (end ? px.yz : px.xz) * by, (end ? py.yz : py.xz) * by, name, far.y, dark); }
  }
  if (lamp > 0.0) { // what: 1 for a front that leads, 2 for one at the back of the train, 0 for one between two cars
    bool last = what.x > 1.5, either = c.b > c.g * 1.4 && c.r > c.g * 1.4, red = either ? last : c.r > c.g * 2.0; float on = either ? step(0.5, what.x) : red ? float(last) : step(0.5, what.x) * float(!last); if (either) was = lit(vec3(c.g * 1.4), nor);
    shade = mix(shade, mix(was * (red ? 0.75 : 0.85), red ? vec3(1.0, 0.10, 0.07) * mix(0.95, 1.2, dark) : vec3(1.0, 0.97, 0.88) * mix(1.02, 1.4, dark), on), lamp);
  }
  return shade;
}
void main() {
  if (ghost > 0.5 && piece > 0.5) discard; // of what is hidden, only the outline shines through
  float simple = max(max(what.y, smoothstep(0.12, 0.4, far.y)), ghost * 0.65); // in the colour of the line, or a dark train would not show at all
  vec3 c = simple < 0.999 ? near() : vec3(0.0); if (simple > 0.001) c = mix(c, plain(vec2(step(0.5, what.x), 0.0)), simple);
  gl_FragColor = vec4(seen(c, far.x), 1.0) * opacity;
}`,
};
