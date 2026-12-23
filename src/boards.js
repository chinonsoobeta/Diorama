// Where each vehicle is going, in lights on its ends and its sides. A name is drawn once, when a vehicle that carries it comes near, as one picture in a stack that the shader reads.
import * as THREE from 'three';

const WIDE = 512, TALL = 144, LINE = 72, HIGH = TALL + LINE; // of one picture, in points: the board for the ends, and under it the one for the sides, with a single line
const MANY = 32, GLOW = 46; // how many pictures there are, and the even light of a board that is too far away to read: as bright as its letters are on average
const EDGE = 18, GAP = 18, ONE = 0.76, TWO = 0.43, LEAST = 0.7; // room left at the sides and after a number, the size of letters on one line and on two as a part of the height, and how narrow they may become

/** For a shader. END and SIDE: how high the two boards are, as a part of their width. `q` is a place on a board, from (0, 0) at its upper left to (1, 1), and `dx` and `dy` how far on the next pixel is.
 *  `name` is the number of the picture, `metres` the size of a pixel there: from 0.1 on nobody can read it, and only the glow is left. */
export const BOARD = `
uniform sampler2DArray names;
const float END = ${(TALL / WIDE).toFixed(5)}, SIDE = ${(LINE / WIDE).toFixed(5)};
vec3 lights(vec3 to, bool side, vec2 q, vec2 dx, vec2 dy, float name, float metres, float dark) {
  if (min(q.x, q.y) < 0.0 || max(q.x, q.y) > 1.0) return to;
  const vec3 AMBER = vec3(1.0, 0.78, 0.36); const float UNDER = ${(TALL / HIGH).toFixed(5)}; vec2 part = vec2(1.0, side ? 1.0 - UNDER : UNDER); vec3 at = vec3(q * part + vec2(0.0, side ? UNDER : 0.0), name);
  float text = mix(textureGrad(names, at, dx * part * 0.7, dy * part * 0.7).r, ${(GLOW / 255).toFixed(3)}, smoothstep(0.06, 0.1, metres)); // a little sharper than it would be by itself
  return mix(to + AMBER * textureLod(names, at, 3.5).r * 0.3 * dark, AMBER, text);
}`;

const SPLIT = /(?<=[^ –-]) (?=[^ /–-])|(?<=\S)[/–-](?=\S)/g, LITTLE = / (St|de|du|la|le|of|and|et)$/; // where a second line may begin, and what no line should end with

/** How to set a name: on one line, or for the ends on two that part after a word or a dash, whichever leaves the letters larger. A route's number stands before it, over the whole height.
 *  `long` measures a text, as many times as wide as its letters are high. */
export function layOut(to, number, long, side = false) {
  const tall = side ? LINE : TALL, first = number && { size: tall * ONE, narrow: Math.min(1, (WIDE * 0.3) / (long(number) * tall * ONE)) }, left = EDGE + (first ? long(number) * first.size * first.narrow + GAP : 0), room = WIDE - EDGE - left;
  if (number) to = to.replace(/ (- )?via .*/, ''); // the way there leaves too little room for where it goes
  const ways = [[to, 1.05]], dashes = to.split(/[–-]/).length - 1; // a line of its own looks best, unless two make the letters clearly larger
  if (!side) for (const { 0: mark, index: i } of to.matchAll(SPLIT)) {
    const a = to.slice(0, i + 1).trim(), b = to.slice(i + 1), dash = /[–-]/.test(mark); if (dash && dashes > 1) continue;
    ways.push([a, b, b === 'Station' || (dash && a.includes(' ')) ? 1.05 : dash ? 0.9 : LITTLE.test(a) ? 0.8 : 1]); // "Production Way-" and "University", but "Sheppard-Yonge" and "Station"
  }
  const set = ways.map((way) => {
    const lines = way.slice(0, -1), wide = Math.max(...lines.map(long)), size = Math.min(tall * (lines[1] ? TWO : ONE), room / (wide * LEAST)), narrow = Math.min(1, room / (wide * size));
    return { lines, size, narrow, left, room, score: size * Math.sqrt(narrow) * way.at(-1) * (1 - wide / 1000) }; // of two breaks that are as good, the more even one
  });
  return { ...set.reduce((a, b) => (b.score > a.score ? b : a)), first, middle: side ? TALL + LINE / 2 : TALL / 2 };
}

export class Boards {
  /** `ready` is called when a name has been drawn, so that a map that stands still shows it too. */
  constructor(ready) {
    Object.assign(this, { ready, names: new Map(), turn: 0 });
    this.texture = Object.assign(new THREE.DataArrayTexture(new Uint8Array(WIDE * HIGH * MANY), WIDE, HIGH, MANY), { format: THREE.RedFormat, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
    this.texture.image.data.fill(GLOW, 0, WIDE * HIGH); // the first one, for a board without a name
  }

  /** The number of the picture with this name, or 0 as long as there is none. */
  of(to, number = '') {
    const key = `${number}\n${to}`, { names, turn } = this; let name = names.get(key);
    if (!name) {
      let at = names.size + 1;
      if (at === MANY) { const [old, { layer, seen }] = names.entries().next().value; if (seen === turn) return 0; names.delete(old); at = layer; } // the one that has been out of sight for longest makes room, unless all of them are in sight
      name = { layer: at, drawn: false }; this.draw(name, key, to, number);
    }
    names.delete(key); names.set(key, name); name.seen = turn; return name.drawn ? name.layer : 0;
  }

  async draw(name, key, to, number) {
    const font = (size) => `700 ${size}px 'Overpass Variable', sans-serif`;
    await document.fonts.load(font(100), number + to).catch(() => {}); if (this.names.get(key) !== name) return;
    const g = (this.pen ??= Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH }).getContext('2d', { willReadFrequently: true }));
    const long = (text) => { g.font = font(100); return g.measureText(text).width / 100; };
    const write = (text, x, y, size, narrow) => { g.font = font(size); g.setTransform(narrow, 0, 0, 1, x, y + size * 0.35); g.fillText(text, 0, 0); }; // capitals are 0.7 of the size high
    g.resetTransform(); g.clearRect(0, 0, WIDE, HIGH); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    for (const { lines, size, narrow, left, room, first, middle } of [layOut(to, number, long), layOut(to, number, long, true)]) {
      if (first) { g.textAlign = 'left'; write(number, EDGE, middle, first.size, first.narrow); }
      g.textAlign = 'center'; lines.forEach((line, i) => write(line, left + room / 2, middle + (i - (lines.length - 1) / 2) * size * 1.06, size, narrow));
    }
    const { data } = g.getImageData(0, 0, WIDE, HIGH), start = name.layer * WIDE * HIGH, { texture } = this;
    for (let i = 0; i < WIDE * HIGH; i++) texture.image.data[start + i] = data[i * 4 + 3];
    texture.addLayerUpdate(name.layer); texture.needsUpdate = true; name.drawn = true; this.ready();
  }
}
