// Three.js layer drawn inside MapLibre's own 3D scene: tracks, guideways, stations and vehicles.
import * as THREE from 'three';
import { MercatorCoordinate } from 'maplibre-gl';
import { Boards } from './boards.js';
import { air, breathe } from './light.js';
import { FLAKES, LOOP, PACE, RAIN, ROOM } from './rain.js';
import { UNDERGROUND } from './network.js';
import { layTracks, ribbons, guideways, platforms, signs } from './tracks.js';
import { Depot } from './trains/depot.js';
import { bodyOf } from './trains/fleet.js';
import { planOf } from './trains/shape.js';
import { AIR, VEHICLE, GROUND, LOOKS, shell, flats } from './vehicles.js';

const MAX = 9000, MODES = 16; // most cars drawn at once and most modes per city
const DROPS = 26000, LOFTY = [60, 140]; // most drops or flakes in the air, and how high the camera is, in metres, when the last of them are out of sight

const TRACK = {
  vertex: `${AIR}
attribute vec4 side; attribute vec3 tint; attribute vec4 info; uniform float show[${MODES}];
varying vec4 on; varying vec3 far; flat varying vec3 color; flat varying vec3 what;
void main() {
  vec4 q = view * vec4(position, 1.0); float m = lens.x * q.w / lens.y, big = max(m, 0.02), lane = info.w;
  float body = info.x > 0.5 ? 2.5 : info.z < 0.5 ? 2.15 : info.z < 1.5 ? 1.15 : 3.0, wide = max(body, 2.6 * big), apart = smoothstep(0.3, 0.9, m) * lane * 3.3 * big;
  on = vec4(side.z * wide, side.w, info.x, show[int(info.y + 0.5)]); far = vec3(q.w, m, position.z); color = tint; what = vec3(info.z, lane, body);
  gl_Position = view * vec4(position.xy + side.xy * (side.z * wide + apart), position.z, 1.0);
}`,
  fragment: `${AIR}
uniform float under; uniform float ghost; uniform vec3 bed; uniform vec3 rail; uniform vec3 ink; uniform vec3 deck; uniform vec3 weather;
varying vec4 on; varying vec3 far; flat varying vec3 color; flat varying vec3 what;
void main() {
  if (abs(step(0.5, on.z) - under) > 0.5) discard;
  float x = abs(on.x), m = far.y, soft_ = max(fwidth(on.x) * 0.7, 0.004), close = 1.0 - smoothstep(0.1, 0.34, m), dark = city.z; vec3 c = color; float a;
  float edge = weather.y * (1.0 - dark) * smoothstep(0.5, 0.75, dot(c, vec3(0.3, 0.59, 0.11))); // on snow by day, the lighter a line is, the darker an edge it needs
  if (under > 0.5) { // a tunnel, seen through the ground
    float line = 1.0 - smoothstep(1.4 * m - soft_, 1.4 * m + soft_, x), rim = 1.0 - smoothstep(2.2 * m - soft_, 2.2 * m + soft_, x), wall = smoothstep(2.1, 2.42, x), tube = 0.13 + 0.62 * wall + 0.35 * (1.0 - smoothstep(0.1, 0.1 + soft_ * 2.0, x));
    a = mix(max(line * 0.92, rim * mix(0.6, 0.85, edge)), tube, close); c = mix(mix(c * mix(mix(0.62, 0.2, dark), 0.4, edge), c, line), mix(c, vec3(1.0), 0.1) * (1.0 - 0.5 * edge * smoothstep(2.25, 2.4, x)), close);
  } else if (what.x > 1.5) { // the ferry's way across the water
    a = (1.0 - smoothstep(1.1 * m - soft_, 1.1 * m + soft_, x)) * mix(0.75, 0.0, close) * mix(1.0, step(0.4, fract(on.y / (12.0 * max(lens.x, 0.5)))), 0.9);
  } else {
    float half_ = mix(max(1.6 * m, 0.55), what.x > 0.5 ? 0.09 : 0.15, close), line = 1.0 - smoothstep(half_ - soft_, half_ + soft_, x);
    if (abs(what.y) > 0.5) { a = line * mix(1.0, step(0.5, fract(on.y / 6.0)), 1.0 - smoothstep(0.3, 0.9, m)); // a second line on the same track
    } else {
      float ground = (1.0 - smoothstep(what.z - 0.12 - soft_, what.z + soft_, x)) * (1.0 - smoothstep(0.35, 0.8, m)), casing = (1.0 - smoothstep(half_ + 0.75 * m, half_ + 0.75 * m + soft_, x)) * (1.0 - close) * 0.6;
      float tie = what.x > 0.5 ? 0.0 : (1.0 - smoothstep(1.24, 1.24 + soft_, x)) * mix(0.42, smoothstep(0.26, 0.3, abs(fract(on.y / 0.7) - 0.5)), 1.0 - smoothstep(0.02, 0.08, m));
      float steel = (1.0 - smoothstep(0.05, 0.05 + soft_, abs(x - 0.76))) * close * min(1.0, 0.11 / max(m, 0.001));
      vec3 base = lit(mix(bed, deck * 0.92, smoothstep(0.4, 1.6, far.z)) * (what.x > 0.5 ? 0.9 : 1.0 + 0.22 * (tie - 0.42)), vec3(0.0, 0.0, 1.0)) * 1.15;
      float groundA = what.x > 0.5 ? ground * 0.35 : ground * 0.96; a = max(groundA, casing);
      vec3 mark = mix(c, c * (0.75 + 0.35 * dark), close); float lineA = line * mix(1.0, 0.9, close);
      c = mix(mix(mix(ink, c * 0.5, edge), base, groundA / max(a, 0.001)), rail * mix(1.0, 0.85, dark), steel); a = max(a, steel); c = mix(c, mark, lineA); a = max(a, lineA);
    }
  }
  a *= on.w * mix(1.0, under > 0.5 ? 0.42 : 0.3, ghost); if (a < 0.004) discard;
  gl_FragColor = vec4(seen(c, far.x), 1.0) * a;
}`,
};

/** The shadow of a guideway on the street below. It lies just under the street, where shadows of buildings hide it, and all of it at one depth: none falls twice. */
const SHADE = {
  vertex: `${AIR}
attribute vec4 side; attribute vec4 info; varying vec2 on; varying float far;
void main() {
  float h = info.x > 0.5 || info.z > 0.5 ? 0.0 : max(position.z - 1.0, 0.0); vec2 fall = -sun.xy / max(sun.z, 0.02); fall *= min(1.0, city.w / max(length(fall), 0.001)) * h;
  on = vec2(side.z * 2.5, h); vec4 q = view * vec4(position.xy + side.xy * on.x + fall, -0.9, 1.0); far = q.w; gl_Position = h > 0.0 ? q : vec4(2.0, 2.0, 2.0, 1.0);
}`,
  fragment: `${AIR}
varying vec2 on; varying float far; uniform vec3 depth;
void main() { if (abs(on.x) > 2.3 || on.y < 0.3) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, depth.y * (1.0 - hazeAt(fog, far))); }`,
};

/** Concrete and steel: guideways, pillars and platforms. `tone` picks the material. */
const SOLID = {
  vertex: (boxes) => `${AIR}
${boxes ? 'attribute vec4 at; attribute vec4 way; attribute vec2 more;' : ''}
varying vec3 facing; varying vec3 spot; varying float far; flat varying float tone;
void main() {
  ${boxes ? 'vec3 p = position * vec3(way.zw, at.w), o = normal / vec3(way.zw, at.w); o = normalize(o); p = vec3(at.xy + way.xy * p.x + vec2(-way.y, way.x) * p.y, at.z + p.z); facing = vec3(way.xy * o.x + vec2(-way.y, way.x) * o.y, o.z); tone = more.x; spot = position * vec3(way.zw, at.w);' : 'vec3 p = position; facing = normal; tone = 0.0; spot = position;'}
  vec4 q = view * vec4(p, 1.0); far = q.w; gl_Position = q;
}`,
  fragment: `${AIR}
uniform vec3 deck; uniform vec3 weather; uniform vec3 cover; uniform float opacity;
varying vec3 facing; varying vec3 spot; varying float far; flat varying float tone;
void main() {
  vec3 n = normalize(facing); int t = int(tone + 0.5); float dark = city.z, top = smoothstep(0.5, 0.9, n.z);
  vec3 c = t == 1 ? vec3(1.0, 0.80, 0.22) : t == 2 ? mix(vec3(0.86, 0.89, 0.91), deck, 0.35) : t == 3 ? deck * 0.62 : deck; if (t == 0 && n.z < -0.4) c *= 0.7;
  vec3 to = lit(c, n);
  if (t == 1) to = mix(to, c, 0.6 * dark);
  if (t == 4) { to = lit(deck * (1.08 + 0.05 * step(0.5, fract(spot.x / 1.2))), n) + vec3(1.0, 0.86, 0.62) * dark * mix(0.10, 0.30, top); } // platforms are lit at night
  if (t == 2) to = mix(to, cover, weather.y * 0.8 * top) + vec3(1.0, 0.9, 0.7) * dark * 0.12;
  if (t == 5) { vec2 q = abs(vec2(spot.y, spot.z - 0.375)); vec3 sign_ = q.x > 0.2 || q.y > 0.325 ? vec3(0.96) : abs(spot.z - 0.375) < 0.05 ? vec3(0.96) : vec3(0.86, 0.12, 0.16); to = lit(sign_, n) * mix(1.0, 1.25, dark); }
  gl_FragColor = vec4(seen(to, far), 1.0) * opacity;
}`,
};
const TONE = { slab: 4, edge: 1, roof: 2, post: 3, sign: 5, pillar: 0 };

const CLOSE = 0.42, SOON = 1.6; // metres per pixel up to which a train is drawn as its model: from there on both look alike. And how much further off a model is made ready
const LARGE = 1.8; // on a map of the whole city, real sizes would be specks: how much more than the least size in cities.js to draw them

export class TransitLayer {
  constructor(net, modes, onFrame) {
    this.id = 'transit'; this.type = 'custom'; this.renderingMode = '3d';
    this.net = net; this.modes = modes; this.onFrame = onFrame; this.mpp = 10;
    this.camera = new THREE.Camera(); this.scene = new THREE.Scene(); this.inverse = new THREE.Matrix4();
    this.drawn = []; this.selected = -1; this.colors = new Map(); this.busColor = modes.find((m) => m.key === 'bus').color;
    this.uniforms = { view: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, lens: { value: new THREE.Vector3(1, 1, 0) }, screen: { value: new THREE.Vector2(1, 1) }, show: { value: new Array(MODES).fill(1) }, names: { value: null } };
    // aboard: riding along with the chosen vehicle. still: nothing is to move by itself. falling: how much rain and snow is in the air. clock: seconds they have been falling
    Object.assign(this, { aboard: false, still: false, falling: { rain: 0, flakes: 0 }, clock: 0 }); this.fall = { clock: { value: 0 }, home: { value: new THREE.Vector3() }, ride: { value: new THREE.Vector3() } };
    for (const name of ['fog', 'haze', 'sun', 'beam', 'soft', 'city', 'bed', 'rail', 'deck', 'ink', 'depth', 'weather', 'cover']) this.uniforms[name] = { value: air[name] };
  }

  onAdd(map, gl) {
    this.map = map;
    const o = MercatorCoordinate.fromLngLat(this.net.origin), s = 1 / (40075016.686 * Math.cos((this.net.origin[1] * Math.PI) / 180)); // same Earth size as our local metres; MapLibre's own helper differs by 0.1%
    this.local = new THREE.Matrix4().makeTranslation(o.x, o.y, 0).scale(new THREE.Vector3(s, -s, s));
    this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
    this.buildTracks(); this.buildVehicles();
  }

  /** The map is being taken down: give back the graphics memory. */
  onRemove() {
    this.scene.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    this.boards?.texture.dispose(); this.depot.free(); this.renderer.dispose(); this.scene.clear(); this.map = this.net = this.renderer = this.above = this.below = this.falls = null;
  }

  /** Everything is drawn from back to front in `order`, with colours already multiplied by their opacity. */
  mesh(geometry, { vertex, fragment }, order, { solid = false, ghost = false, extra = {} } = {}) {
    const material = new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, opacity: { value: 1 }, ghost: { value: ghost ? 1 : 0 }, ...extra }, vertexShader: vertex, fragmentShader: fragment, transparent: true, premultipliedAlpha: true, depthWrite: solid, side: solid ? THREE.FrontSide : THREE.DoubleSide, depthFunc: ghost ? THREE.GreaterDepth : THREE.LessEqualDepth });
    const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return m;
  }

  /** Draw all of a mesh at one depth. MapLibre does so with every flat layer: each is one step nearer than the layer before, and all of them are behind anything solid. */
  lay(mesh, depth) {
    const gl = this.renderer.getContext(); mesh.onBeforeRender = () => gl.depthRange(depth(), depth()); mesh.onAfterRender = () => gl.depthRange(...this.range);
  }

  buildTracks() {
    const { net, modes } = this, { runs, near } = layTracks(net, modes), f = (v, n) => new THREE.Float32BufferAttribute(v, n);
    const r = ribbons(runs, modes), g = new THREE.BufferGeometry();
    g.setAttribute('position', f(r.position, 3)); g.setAttribute('side', f(r.side, 4)); g.setAttribute('tint', f(r.tint, 3)); g.setAttribute('info', f(r.info, 4)); g.setIndex(r.index);
    for (const [under, ghost, order] of [[1, true, 1], [1, false, 2], [0, false, 12]]) this.mesh(g, TRACK, order, { ghost, extra: { under: { value: under } } });

    const way = guideways(runs), { above, below } = platforms(net, near);
    this.near = []; // too small to see from afar
    if (way.index.length) {
      const d = new THREE.BufferGeometry(); d.setAttribute('position', f(way.position, 3)); d.setAttribute('normal', f(way.normal, 3)); d.setIndex(way.index);
      const solid = this.mesh(d, { vertex: SOLID.vertex(false), fragment: SOLID.fragment }, 10, { solid: true }); solid.material.side = THREE.DoubleSide;
      const shade = this.mesh(g, SHADE, 8); Object.assign(shade.material, { depthWrite: true, depthFunc: THREE.LessDepth });
      this.lay(shade, () => this.range[1]); this.near.push(shade, solid);
    }
    const boxes = (shape, list, order, opacity = 1) => {
      if (!list.length) return;
      const b = new THREE.InstancedBufferGeometry(); b.index = shape.index; b.setAttribute('position', shape.attributes.position); b.setAttribute('normal', shape.attributes.normal); b.instanceCount = list.length;
      const at = new Float32Array(list.length * 4), w = new Float32Array(list.length * 4), more = new Float32Array(list.length * 2);
      list.forEach((q, i) => { at.set([q.x, q.y, q.z, q.tall], i * 4); w.set([q.dx, q.dy, q.long, q.wide], i * 4); more[i * 2] = TONE[q.tone]; });
      for (const [name, v, n] of [['at', at, 4], ['way', w, 4], ['more', more, 2]]) b.setAttribute(name, new THREE.InstancedBufferAttribute(v, n));
      const m = this.mesh(b, { vertex: SOLID.vertex(true), fragment: SOLID.fragment }, order, { solid: opacity === 1, extra: { opacity: { value: opacity } } }); this.near.push(m); return m;
    };
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), round = new THREE.CylinderGeometry(0.5, 0.5, 1, 14).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    this.signs = boxes(box, signs(net), 11); // only from close by
    boxes(box, above, 11); boxes(box, below, 3, 0.4);
    boxes(round, way.pillars.map((p) => ({ x: p.x, y: p.y, z: -0.2, dx: p.dx, dy: p.dy, long: 1.7, wide: 1.7, tall: p.z - 2.2, tone: 'pillar' })), 10);
    boxes(box, way.pillars.map((p) => ({ x: p.x, y: p.y, z: p.z - 2.5, dx: p.dx, dy: p.dy, long: 1.6, wide: p.wide, tall: 0.8, tone: 'pillar' })), 10);
  }

  buildVehicles() {
    this.depot = new Depot(this);
    const f = (v, n) => new THREE.Float32BufferAttribute(v, n), hull = shell(), flat = flats();
    const group = () => Object.fromEntries(['at', 'way', 'skin', 'kind'].map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return [name, a]; }));
    const body = (own) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('turn', f(hull.turn, 4)); g.setAttribute('corner', f(hull.corner, 3)); g.setIndex(hull.index); for (const k in own) g.setAttribute(k, own[k]); g.instanceCount = 0; return g; };
    const on = (own) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('spot', f(flat.spot, 3)); g.setIndex(flat.index); for (const k in own) g.setAttribute(k, own[k]); g.instanceCount = 0; return g; };
    const above = group(), below = group();
    // Trains underground show through the street. What a building hides shines through faintly.
    this.above = { ...above, count: 0, all: [this.mesh(on(above), GROUND, 13), this.mesh(body(above), VEHICLE, 15, { solid: true })], chosen: this.mesh(body(above), VEHICLE, 14, { ghost: true, extra: { opacity: { value: 0.4 } } }) };
    this.above.ground = this.above.all[0];
    this.below = { ...below, count: 0, all: [this.mesh(body(below), VEHICLE, 4, { ghost: true, extra: { opacity: { value: 0.22 } } }), this.mesh(on(below), GROUND, 5), this.mesh(body(below), VEHICLE, 6, { solid: true, extra: { opacity: { value: 0.88 } } })] }; this.below.ground = this.below.all[1];
  }

  /** Made when it first rains or snows. Drops and flakes share one cloud of random places around the camera. */
  buildWeather() {
    const seed = new THREE.InstancedBufferAttribute(Float32Array.from({ length: DROPS * 4 }, Math.random), 4), corners = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);
    const fall = (look) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', corners); g.setAttribute('seed', seed); g.setIndex([0, 1, 2, 0, 2, 3]); return this.mesh(g, look, 60, { extra: this.fall }); };
    this.falls = { rain: fall(RAIN), flakes: fall(FLAKES) }; this.open = 1; this.was = this.uniforms.eye.value.clone();
  }

  /** Rain and snow around the camera. They thin out as it rises above the streets, and stay outside when it follows a train into a tunnel. */
  weather() {
    const { falling, falls, fall: { clock, home, ride }, uniforms: { eye: { value: eye } } } = this;
    if (!falls) { if (falling.rain || falling.flakes) { this.buildWeather(); this.weather(); } return; }
    const dt = (this.clock - clock.value + LOOP) % LOOP, first = this.drawn[0], inside = this.aboard && first?.trip === this.selected && first.z < UNDERGROUND, step = eye.clone().sub(this.was); if (dt) step.clampLength(0, PACE * dt);
    this.open += (!inside - this.open) * (dt ? 1 - Math.exp(-dt * 4) : 1); clock.value = this.clock; this.was.copy(eye); home.value.set(...home.value.add(step).toArray().map((v, i) => ((v % ROOM[i]) + ROOM[i]) % ROOM[i]));
    if (dt) ride.value.lerp(step.divideScalar(dt), 1 - Math.exp(-dt * 5));
    const near = this.open * Math.min(1, Math.max(0, (LOFTY[1] - eye.z) / (LOFTY[1] - LOFTY[0])));
    for (const k in falls) { const { geometry, material } = falls[k]; geometry.instanceCount = Math.round(DROPS * falling[k]); material.uniforms.opacity.value = near; falls[k].visible = !this.still && falling[k] * near > 0.01; }
  }

  get raining() { return !!this.falls && (this.falls.rain.visible || this.falls.flakes.visible); }

  /** Fade every line that is not in `keys`, a set; null shows them all. */
  only(keys) { this.uniforms.show.value = this.uniforms.show.value.map((_, i) => (!keys || keys.has(this.modes[i]?.key) ? 1 : 0.13)); }

  color(hex) { let c = this.colors.get(hex); if (!c) { c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); this.colors.set(hex, c); } return c; }

  /** `vehicles`: [{ trip, dist }]. Fills in where every car is, how large, and how it looks. */
  place(vehicles) {
    const { net, above, below, depot, mpp, uniforms: { eye: { value: eye }, lens: { value: lens }, names } } = this, a = [0, 0, 0, 1, 0], b = [0, 0, 0, 1, 0]; let chosen = 0;
    const sight = lens.y * 0.1, low = eye.z < sight; if (low) { this.boards ??= new Boards(() => this.map?.triggerRepaint()); this.boards.turn++; names.value = this.boards.texture; } // metres: from further away nobody can read where a vehicle is going
    above.count = below.count = 0; this.drawn.length = 0; depot.begin(); const later = [], close = lens.y * CLOSE; // cars drawn as their model still have a shadow and lights, so they stand behind all the others
    const add = (m, [at, way, skin, kind]) => { const i = m.count * 4; if (m.count >= MAX) return; m.count++; m.at.array.set(at, i); m.way.array.set(way, i); m.skin.array.set(skin, i); m.kind.array.set(kind, i); };
    const draw = (v) => {
      const route = net.routes[net.tRoute[v.trip]], body = bodyOf(net, v.trip), shape = net.shapeOf(v.trip), picked = v.trip === this.selected, boost = picked ? 1.35 : 1;
      const len = Math.max(body.len, body.pxL * LARGE * mpp * boost), wide = Math.max(body.wid, body.pxW * LARGE * mpp * boost), tall = Math.max(body.hgt, wide * 0.62), big = Math.min(1, Math.max(0, (wide / body.wid - 1.25) / 1.25));
      const [r, g, bl] = this.color(route.kind === 'bus' ? this.busColor : route.mode.color), look = LOOKS[body.look ?? 'metro'], n = body.cars, reach = len * 0.36; let name;
      const put = (m, x, y, z, seed, dx, dy, l, w, h, kind, ends, slope, as) => { const car = [[x, y, z, seed], [dx, dy, l, w], [r, g, bl, h], [kind, ends + (picked ? 4 : 0), big, slope]]; if (as) { depot.put(as[0], m === below, as[1], ...car); later.push([m, car]); } else add(m, car); };
      const plan = body.model && planOf(body.model).cars, scale = len / body.len; let kinds = picked && plan ? depot.get(body.model) : null, asked = !!kinds;
      for (let k = 0; k < n; k++) {
        // The middle and direction of a car follow from its two bogies, so that it turns smoothly.
        const car = plan?.[k], own = car && body.model.cars[car.kind], d = v.dist + (car ? car.at * scale : ((n - 1) / 2 - k) * len), bogie = own?.wheels?.length > 1 ? Math.max(...own.wheels) * scale : own ? own.long * scale * 0.36 : reach;
        net.runOn(shape, d + bogie, a); net.runOn(shape, d - bogie, b);
        const l = Math.hypot(a[0] - b[0], a[1] - b[1]), dx = l > 1 ? (a[0] - b[0]) / l : a[3], dy = l > 1 ? (a[1] - b[1]) / l : a[4], aside = (wide - body.wid) * 0.32; // enlarged vehicles keep right, so both directions stay apart
        const x = (a[0] + b[0]) / 2 + dy * aside, y = (a[1] + b[1]) / 2 - dx * aside, z = (a[2] + b[2]) / 2, slope = l > 1 ? (a[2] - b[2]) / l : 0, m = z < UNDERGROUND ? below : above, seed = ((v.trip * 0.61803) % 1) * 0.9 + k * 0.007;
        if (k === n >> 1) this.drawn.push({ trip: v.trip, x, y, z });
        const ends = (k === 0 ? 1 : 0) + (k === n - 1 ? 2 : 0), read = low && look < 4 && (x - eye.x) ** 2 + (y - eye.y) ** 2 < sight ** 2;
        const off = car ? (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 : Infinity; if (!asked && off < (close * SOON) ** 2) { asked = true; kinds = depot.get(body.model); }
        const as = kinds && off < close ** 2 ? [kinds[car.kind], car.back] : null, long = as ? own.long * scale : car ? own.long * scale + (big < 0.5 ? 0 : body.model.gap ?? 0.5) : len;
        put(m, x, y, z, (read ? (name ??= this.boards.of(...this.goes(v.trip))) : 0) + seed, dx, dy, as || (car && big < 0.5) ? long : n > 1 && big < 0.5 ? len - 0.35 : long + big, wide, look === 4 ? tall * 0.68 : tall, look, ends, slope, as);
        if (look === 4) put(m, x + dx * len * 0.05, y + dy * len * 0.05, z + tall * 0.68, seed, dx, dy, len * 0.4, wide * 0.55, tall * 0.36, LOOKS.house, 0, 0);
      }
      if (picked) chosen = above.count;
    };
    for (const v of vehicles) if (v.trip === this.selected) draw(v); // first, so that it can be drawn again by itself
    for (const v of vehicles) if (v.trip !== this.selected) draw(v);
    for (const m of [above, below]) m.shells = m.count; for (const [m, car] of later) add(m, car); depot.end(); depot.go();
    for (const m of [above, below]) {
      for (const g of m.all) { const n = g === m.ground ? m.count : m.shells; g.geometry.instanceCount = n; g.visible = n > 0; }
      for (const name of ['at', 'way', 'skin', 'kind']) { m[name].clearUpdateRanges(); m[name].addUpdateRange(0, m.count * 4); m[name].needsUpdate = true; }
    }
    above.chosen.geometry.instanceCount = chosen; above.chosen.visible = chosen > 0;
  }

  /** Before the map draws: the haze follows the camera, for the buildings as well as for us. */
  prerender(_gl, args) {
    const { middle, metre } = breathe(this.map, args), { clientWidth: w, clientHeight: h } = this.map.getCanvas();
    this.mpp = 1 / metre; this.uniforms.lens.value.set(1 / metre, middle, 0); this.uniforms.screen.value.set(w, h); this.onAir?.();
  }

  render(gl, args) {
    this.range ??= gl.getParameter(gl.DEPTH_RANGE); // the depths MapLibre keeps for solid things
    const u = this.uniforms, m = u.view.value.fromArray(args.defaultProjectionData.mainMatrix).multiply(this.local);
    const i = this.inverse.copy(m).invert().elements; // the camera is the point that lands on (0, 0, z, 0)
    u.eye.value.set(i[8] / i[11], i[9] / i[11], i[10] / i[11]); u.lens.value.z = 1 / i[11];
    for (const n of this.near) n.visible = this.mpp < 5;
    if (this.signs) this.signs.visible = this.mpp < 0.5;
    this.camera.projectionMatrix.copy(m);
    this.onFrame(); this.weather();
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
  }

  /** Closest vehicle to a screen point, within `reach` pixels. */
  pick(pt, reach = 16) {
    const { clientWidth: w, clientHeight: h } = this.map.getCanvas(), v = new THREE.Vector4();
    let best = null, bd = reach;
    for (const d of this.drawn) {
      v.set(d.x, d.y, d.z + 2, 1).applyMatrix4(this.camera.projectionMatrix);
      if (v.w <= 0) continue;
      const r = Math.hypot(((v.x / v.w + 1) / 2) * w - pt.x, ((1 - v.y / v.w) / 2) * h - pt.y);
      if (r < bd) { bd = r; best = d; }
    }
    return best;
  }
}
