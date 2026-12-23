// The drawings of a train: its side, its front and its roof, to scale and in metres, like the views in a model kit.
// A pen draws every shape twice: once in its colour, and once as what the surface is made of.
const MADE = { paint: [128, 128], glass: [255, 128], steel: [0, 128], head: [128, 255], tail: [128, 255], both: [128, 255], none: [128, 0] }; // how much it is glass, or steel, and whether it is a lamp, or nothing at all
const USUAL = { glass: '#12181d', steel: '#b4babf', head: '#eef0ea', tail: '#8e1a16', both: '#c477c4', none: '#101214' };

class Pen {
  /** A picture of so many metres. `left` and `top` are the coordinates of its upper left corner. */
  constructor(wide, tall, left, top, scale) {
    this.size = [Math.max(4, Math.round(wide * scale)), Math.max(4, Math.round(tall * scale))];
    this.on = [0, 1].map(() => { const g = Object.assign(document.createElement('canvas'), { width: this.size[0], height: this.size[1] }).getContext('2d', { willReadFrequently: true }), x = this.size[0] / wide, y = this.size[1] / tall; g.setTransform(x, 0, 0, -y, -left * x, top * y); return g; });
    this.flip = 1; this.over = [-1, 1]; this.back = left; this.ahead = left + wide;
  }
  /** `what`: a colour, a material (glass, steel, head, tail, both, none), or both, as in 'glass #203040'. `line`: only the line itself, so thick. */
  put(what, path, line = 0) {
    const [a, b] = what.split(' '), made = MADE[a] ?? MADE.paint, color = b ?? USUAL[a] ?? a;
    [color, `rgb(${made[0]},${made[1]},0)`].forEach((style, i) => {
      const g = this.on[i]; g.save(); if (this.flip < 0) g.scale(...this.over); g.beginPath(); path(g);
      if (line) { Object.assign(g, { strokeStyle: style, lineWidth: line, lineJoin: 'round', lineCap: 'butt' }); g.stroke(); } else { g.fillStyle = style; g.fill(); }
      g.restore();
    });
  }
  /** From one corner to the opposite one, with rounded corners if wanted. */
  box(x1, z1, x2, z2, what, round = 0) { this.put(what, (g) => g.roundRect(Math.min(x1, x2), Math.min(z1, z2), Math.abs(x2 - x1), Math.abs(z2 - z1), round)); }
  disc(x, z, r, what) { this.put(what, (g) => g.arc(x, z, r, 0, 7)); }
  /** A shape with these corners, all of them rounded by `round`, or one by its own third number. */
  shape(points, what, round = 0) { this.put(what, (g) => trace(g, points, round, true)); }
  line(points, wide, what, round = 0) { this.put(what, (g) => trace(g, points, round, false), wide); }
  /** Draws it here and mirrored: left and right of a front, both halves of a side that looks the same from either end, or left and right of a roof. */
  both(draw) { draw(this); this.flip *= -1; draw(this); this.flip *= -1; }
  /** The two pictures as numbers for the graphics card: colour with glass, and lamps with gaps. */
  done() {
    const [w, h] = this.size, [a, b] = this.on.map((g) => g.getImageData(0, 0, w, h).data), marks = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { a[i * 4 + 3] = b[i * 4]; marks[i] = b[i * 4 + 1]; }
    return { wide: w, high: h, paint: new Uint8Array(a.buffer), marks };
  }
}

function trace(g, points, round, closed) {
  const n = points.length, at = (i) => points[(i + n) % n], bend = (i) => g.arcTo(at(i)[0], at(i)[1], at(i + 1)[0], at(i + 1)[1], at(i)[2] ?? round);
  if (closed) { g.moveTo((at(0)[0] + at(-1)[0]) / 2, (at(0)[1] + at(-1)[1]) / 2); for (let i = 0; i < n; i++) bend(i); g.closePath(); return; }
  g.moveTo(at(0)[0], at(0)[1]); for (let i = 1; i < n - 1; i++) bend(i); g.lineTo(at(-1)[0], at(-1)[1]);
}

/** Wheels, frames and boxes under the floor. A model may draw its own over them. */
function gear(pen, { wheels = [], wheel = 0.4, axles = 1.8 }, floor) {
  pen.box(pen.back, 0, pen.ahead, floor + 0.1, 'none');
  if (!wheels.length) return;
  const inner = [Math.min(...wheels) + axles, Math.max(...wheels) - axles];
  if (inner[1] - inner[0] > 1) pen.box(inner[0], floor * 0.4, inner[1], floor + 0.1, '#1d2125', 0.05);
  for (const x of wheels) {
    pen.box(x - axles / 2 - 0.35, wheel * 0.75, x + axles / 2 + 0.35, Math.max(floor + 0.1, wheel * 1.3), '#24282c', 0.06);
    for (const s of [-1, 1]) for (const [r, c] of [[1, '#17191c'], [0.82, '#5d6266'], [0.3, '#2b2f33']]) pen.disc(x + (s * axles) / 2, wheel, wheel * r, c);
  }
}

/** The pictures of one kind of car, each made when it is called for. `scale`: points per metre. */
export function drawCar(model, car, scale) {
  const { wide, tall, floor } = shapeOf(model, car), body = model.paint ?? '#c8ccd0', front = car.front ?? model.front;
  const drawn = (side) => { const pen = new Pen(car.long, tall, -car.long / 2, tall, scale); gear(pen, car, floor); pen.box(pen.back, floor, pen.ahead, tall, body); side(pen); return pen.done(); };
  const parts = { side() { return drawn(car.side); }, ...(car.left && { left() { return drawn(car.left); } }), roof() {
    const pen = new Pen(car.long, wide, -car.long / 2, wide / 2, scale * 0.6); pen.over = [1, -1]; pen.box(pen.back, -wide, pen.ahead, wide, model.lid ?? '#c8ccd0'); car.roof?.(pen); return pen.done();
  } };
  if (car.nose) parts.front = () => {
    const pen = new Pen(wide, tall, -wide / 2, tall, scale * 1.25); pen.box(-wide, 0, wide, floor + 0.1, 'none'); pen.box(-0.7, (car.wheel ?? 0.4) * 0.6, 0.7, floor + 0.1, '#1a1d20');
    pen.both(() => pen.box(0.68, 0, 0.82, floor + 0.1, '#33383c', 0.02)); pen.box(-wide, floor, wide, tall, body); front(pen); return pen.done();
  };
  return parts;
}

/** A car's own measures, or those of the whole train. */
export function shapeOf(model, car) {
  const section = car.section ?? model.section;
  return { section, floor: section[0][1], tall: section.at(-1)[1], wide: 2 * Math.max(...section.map(([y]) => y)), nose: car.nose === true ? model.nose : car.nose };
}
