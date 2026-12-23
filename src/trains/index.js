// Trains that look like the real ones. A model is one small file of measures and drawings; here it becomes shapes and pictures for the graphics card, when it first comes near.
//
// A model, in metres. In a car x runs forwards from its middle, z up from the top of the rails and y to the left, which is to the right as one sees the front.
//   section: half the cross-section as [half width, height], from the lower edge of the body up to the middle of the roof. `arc` in shape.js makes round corners.
//   nose: { rake, round, more }: how far the front lies behind its foremost point: rake by height on the middle line, as [height, metres], and further by distance from it: round, as [distance, metres]. more(distance, height) adds what neither can say.
//   train: the kinds of car, front to back; '-' stands the other way round. gap: between two cars, coupled: between two fronts that meet. open: one can walk through, so bellows fill the gap.
//   cars: { kind: { long, wheels: [middle of each bogie], wheel: radius, axles: distance between two of them, inset: how far wheels lie behind the skin, nose: true or a nose of its own, section, front, sign: likewise its own,
//     side(pen), roof(pen), boxes: [x, y, z, long, wide, high, colour] by the middle of the lower side, bars: [x, y, z, x, y, z, thick, colour] } }
//   front(pen). side is drawn in (x, z), front in (y, z), roof in (x, y). One drawing serves both sides, unless a car has a left(pen) of its own, drawn in the same way: x still runs forwards. A drawing covers the car up to its full length and height; the shape cuts it. Where a nose curves, a point wears the drawing that it faces, so both should agree there.
//   Below the body wheels are drawn already; draw 'none' for a gap, also in the body. Lamps are drawn as 'head', 'tail', or 'both' for one that is white in front and red at the rear: they light up by themselves. A colour of one's own for 'tail' must be red; 'both' has none.
//   sign: { front: [y, z, wide, lines], side: [[x, z, wide], …] }: the middle of the letters and how wide they may be. Their field is 0.28 times as high with two lines, 0.14 with one, and on a side. The dark display behind them belongs to the drawing.
//   paint, lid, ends, bellows: what the body, the roof, plain ends and bellows are made of, as '#rrggbb'. decks: the floors one stands on, one or two heights. driver: true if somebody drives, in the dark.
//
// Which models run where is said in fleet-a.js, fleet-b.js and fleet-c.js: { city: { line: [[model, trains in service, when], …] } }, the newest model first. The same model with other cars is a model of its own: { ...model, train: […] }.
//   when(net, trip): whether a model can make that trip. It must not depend on the day that is shown, or a trip would change its train. Without it: always.
import * as THREE from 'three';
import { drawCar, shapeOf } from './draw.js';
import { planOf, shapeCar } from './shape.js';
import { TRAIN } from './shader.js';

export { TRAIN, planOf };

const picture = (data, wide, high, format, sharp) => Object.assign(new THREE.DataTexture(data, wide, high, format), { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: sharp ? 8 : 4, unpackAlignment: 1, needsUpdate: true });
const blank = () => picture(new Uint8Array([128, 128, 128, 128]), 1, 1, THREE.RGBAFormat);

/** One kind of car, ready to draw: its shape and what its shader reads. `steps` are the parts of the work that are still to do, so that they can be spread over several frames. */
export function makeCar(model, kind, scale) {
  const car = model.cars[kind], { gap = 0.5 } = model, reach = gap / 2 + 0.06, g = new THREE.BufferGeometry(), { tall, wide } = shapeOf(model, car), sign = { ...model.sign, ...car.sign }, none = blank();
  const uniforms = Object.fromEntries(['sidePaint', 'sideMarks', 'leftPaint', 'leftMarks', 'frontPaint', 'frontMarks', 'roofPaint'].map((k) => [k, { value: none }]));
  uniforms.size = { value: new THREE.Vector3(car.long, wide, tall) }; uniforms.decks = { value: new THREE.Vector3(...(model.decks ?? [shapeOf(model, car).floor + 0.2]), 99, 0).setZ(model.driver ? 1 : 0) };
  const sides = (sign.side ?? []).slice(0, 3), at = car.nose && sign.front; uniforms.signFront = { value: new THREE.Vector4(...(at ? [at[0], at[1], at[2], at[3] ?? 2] : [0, 0, 0, 1])) };
  uniforms.signSide = { value: [0, 1, 2].map((i) => new THREE.Vector3(...(sides[i] ?? sides[0] ?? [0, 0, 0]))) };
  const made = [none], steps = [() => {
    const s = shapeCar(model, car, model.open ? [reach, car.nose ? 0 : reach] : [0, 0]);
    for (const [name, n] of [['position', 3], ['normal', 3], ['part', 1], ['tone', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(s[name], n)); g.setIndex(s.index);
  }, ...Object.entries(drawCar(model, car, scale)).map(([name, draw]) => () => {
    const { wide: w, high, paint, marks } = draw(), a = picture(paint, w, high, THREE.RGBAFormat, true); uniforms[`${name}Paint`].value = a; made.push(a);
    if (name !== 'roof') { const b = picture(marks, w, high, THREE.RedFormat); uniforms[`${name}Marks`].value = b; made.push(b); }
    if (name === 'side' && !car.left) for (const k of ['Paint', 'Marks']) uniforms[`left${k}`].value = uniforms[`side${k}`].value;
  })];
  return { geometry: g, uniforms, steps, free() { g.dispose(); for (const t of made) t.dispose(); }, get bytes() { return made.reduce((n, t) => n + (t.image.data.length * 4) / 3, 0); } };
}

const working = new WeakMap();
/** For `when` in a fleet: only on working days, from about 6 to 9 am and from 3 to 6:30 pm. */
export function rush(net, trip) {
  let on = working.get(net); // how much more often a service runs from Monday to Friday than at weekends
  if (!on) { on = new Map(); for (const [day, list] of Object.entries(net.dates)) { const n = new Date(`${day}T12:00Z`).getUTCDay(); for (const s of list) on.set(s, (on.get(s) ?? 0) + (n % 6 ? 1 : -2)); } working.set(net, on); }
  const t = (net.tStart[trip] + 86400) % 86400; return on.get(net.tSvc[trip]) > 0 && ((t >= 21600 && t < 32400) || (t >= 54000 && t < 66600));
}
