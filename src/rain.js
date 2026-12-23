// Rain and snow in the air. Both are part of the scene: drops pass behind buildings and vehicles,
// stay where they are when the camera turns, come towards a moving train, and stop when time does.
import { AIR } from './vehicles.js';

/** Metres around the camera, and mostly in front of it, in which anything falls. Whatever leaves on one side comes back in on the other. */
export const ROOM = [46, 46, 28];
/** Seconds after which everything that falls is back where it was, so that a map left running for days stays as exact as at the start. */
export const LOOP = 128;
/** The fastest that anything comes towards the camera, in metres a second. A train pushes the air in front of it along, and any faster the streaks would all point at the middle of the picture. */
export const PACE = 8;
const v3 = (a) => `vec3(${a.map((v) => v.toFixed(3))})`;

/** `fall`: metres a second (east, north, up). shutter: for how long the eye follows a drop, in seconds.
 *  near: how close to the camera it is gone, and from where on all there. wide: half its width in metres, and the least in pixels. soft: where its edge begins. sway: metres to either side. alpha: how opaque the faintest and the clearest are. */
const falling = ({ fall, shutter, near: [gone, whole], wide: [metres, pixels], soft, taper, sway, alpha: [faint, clear], bright }) => ({
  vertex: `${AIR}
attribute vec4 seed; uniform float clock; uniform vec3 home; uniform vec3 ride; uniform float opacity; uniform vec2 screen;
varying vec2 q; flat varying vec3 size; flat varying vec4 color;
const vec3 ROOM = ${v3(ROOM)};
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); q = vec2(0.0); size = vec3(1.0); color = vec4(0.0);
  vec3 v = ROOM * floor(${v3(fall)} * (0.85 + 0.3 * seed.w) * ${LOOP}.0 / ROOM + 0.5) / ${LOOP}.0; // a whole number of rooms in every loop
  vec3 mid = 0.3 * ROOM * normalize(vec3(view[0].w, view[1].w, view[2].w)); // the middle of the room lies ahead, where one looks
  vec3 off = mod(seed.xyz * ROOM + v * clock - home - mid + ROOM * 0.5, ROOM) - ROOM * 0.5, p = off + mid; // from there, and from the camera
  float turn = 6.28319 * (clock / ${LOOP}.0 * floor(20.0 + 16.0 * seed.y) + seed.w * 7.0); p.xy += ${sway.toFixed(2)} * vec2(sin(turn), cos(turn));
  float d = length(p), up = eye.z + p.z, a = opacity * mix(${faint.toFixed(2)}, ${clear.toFixed(2)}, fract(seed.w * 11.0)) * (1.0 - smoothstep(0.34, 0.5, length(off.xy) / ROOM.x)) * (1.0 - smoothstep(0.4, 0.5, abs(off.z) / ROOM.z)) * smoothstep(${gone.toFixed(1)}, ${whole.toFixed(1)}, d); if (up < 0.0 || a < 0.01) return;
  vec3 way = (v - ride) * ${(shutter / 2).toFixed(4)}; // as seen on the move
  vec4 tip = view * vec4(eye + p + way, 1.0), end = view * vec4(eye + p - way, 1.0); if (min(tip.w, end.w) * lens.x < 0.2) return;
  vec2 line = (tip.xy / tip.w - end.xy / end.w) * screen * 0.5; float reach = length(line), m = lens.x * 0.5 * (tip.w + end.w) / lens.y, r = max(${metres.toFixed(4)} * (0.6 + 0.8 * seed.x) / m, ${pixels.toFixed(2)});
  vec2 along = reach > 0.01 ? line / reach : vec2(0.0, 1.0); vec4 at = position.y > 0.0 ? tip : end;
  size = vec3(r, reach * 0.5, 0.0); q = position.xy * vec2(r, reach * 0.5 + r); at /= at.w; at.xy += (along * position.y + vec2(-along.y, along.x) * position.x) * r * 2.0 / screen;
  vec3 lamps = vec3(1.0, 0.82, 0.58) * city.z * 0.45 * (1.0 - smoothstep(0.0, 11.0, up)); // street lights at night
  color = vec4(soft.rgb * soft.w * ${bright.toFixed(2)} + lamps, a); gl_Position = at;
}`,
  fragment: `
varying vec2 q; flat varying vec3 size; flat varying vec4 color;
void main() {
  float off = length(vec2(q.x, max(abs(q.y) - size.y, 0.0))) / size.x, a = color.a * (1.0 - smoothstep(${soft.toFixed(2)}, 1.0, off)) * (1.0 - ${taper.toFixed(2)} * smoothstep(0.5, 1.0, abs(q.y) / (size.x + size.y)));
  gl_FragColor = vec4(color.rgb, 1.0) * a;
}`,
});
export const RAIN = falling({ fall: [1.4, 0.5, -9.2], shutter: 0.06, near: [3, 10], wide: [0.0055, 0.8], soft: 0, taper: 1, sway: 0, alpha: [0.12, 0.48], bright: 1.15 });
export const FLAKES = falling({ fall: [0.7, 0.3, -1.3], shutter: 0.004, near: [1.2, 4], wide: [0.015, 1.5], soft: 0.35, taper: 0, sway: 0.35, alpha: [0.6, 0.95], bright: 1.3 });
