// The models that are near enough to be seen as such. A model is made when one of its trains first comes near, a little with every picture, and until then the train keeps the shell of every other vehicle.
import * as THREE from 'three';
import { BOARD } from '../boards.js';
import { AIR, INSTANCE, PLAIN } from '../vehicles.js';
import { TRAIN, makeCar } from './index.js';

const MOST = 240, WORK = 4; // cars of one kind drawn at once, and milliseconds for each picture in which there is something to make
const NAMES = ['at', 'way', 'skin', 'kind'], LOOK = { vertex: TRAIN.vertex(AIR, INSTANCE), fragment: TRAIN.fragment(AIR, BOARD, PLAIN) };

export class Depot {
  /** `layer`: the one of scene.js. */
  constructor(layer) {
    Object.assign(this, { layer, models: new Map(), cars: new Map(), work: [] }); // models: { ready, kinds: { kind: { car, above, below } } }. cars: the same kinds, each once, as models that differ only in their train share them
    this.scale = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) < 4 ? 40 : 80; // points per metre in the drawings. Phones get a quarter of them
  }

  /** The kinds of car of a model once they are made, and an order for them before. */
  get(model) {
    let m = this.models.get(model);
    if (!m) {
      this.models.set(model, (m = { ready: false, kinds: {} }));
      for (const kind of new Set(model.train.map((k) => k.replace('-', '')))) {
        const own = model.cars[kind]; let k = this.cars.get(own);
        if (!k) { this.cars.set(own, (k = { car: makeCar(model, kind, this.scale) })); this.work.push(...k.car.steps, () => this.assemble(k)); }
        m.kinds[kind] = k;
      }
      this.work.push(() => this.layer.renderer.compileAsync(this.layer.scene, this.layer.camera).then(() => { m.ready = true; this.layer.map?.triggerRepaint(); })); // the map need not wait for the graphics card
    }
    return m.ready ? m.kinds : null;
  }

  assemble(k) {
    const { car } = k, group = (looks) => {
      const own = Object.fromEntries(NAMES.map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return [name, a]; }));
      const all = looks.map(([order, how, opacity]) => { const g = new THREE.InstancedBufferGeometry(); g.index = car.geometry.index; for (const from of [car.geometry.attributes, own]) for (const name in from) g.setAttribute(name, from[name]); g.instanceCount = 0; const m = this.layer.mesh(g, LOOK, order, { ...how, extra: { ...car.uniforms, opacity: { value: opacity } } }); m.visible = false; return m; });
      return { ...own, all, count: 0, chosen: 0 };
    };
    k.above = group([[15, { solid: true }, 1], [14, { ghost: true }, 0.4]]); k.above.hidden = k.above.all[1]; k.below = group([[6, { solid: true }, 0.88], [4, { ghost: true }, 0.22]]); // as the shells in scene.js
  }

  /** A car that stands `back` to front is turned round, and what is uphill for the train is downhill for it. The chosen train comes first. */
  put(k, under, back, [x, y, z, seed], [dx, dy, l, w], [r, g, b, h], [look, ends, big, slope]) {
    const m = under ? k.below : k.above, i = m.count * 4, s = back ? -1 : 1; if (m.count >= MOST) return; m.count++; if (ends > 3) m.chosen = m.count;
    m.at.array.set([x, y, z, seed], i); m.way.array.set([dx * s, dy * s, l, w], i); m.skin.array.set([r, g, b, h], i); m.kind.array.set([look, ends, big, slope * s], i);
  }

  each(what) { for (const k of this.cars.values()) if (k.below) { what(k.above); what(k.below); } }
  begin() { this.each((m) => { m.count = m.chosen = 0; }); }
  end() {
    this.each((m) => {
      m.all.forEach((mesh) => { const n = mesh === m.hidden ? m.chosen : m.count; mesh.geometry.instanceCount = n; mesh.visible = n > 0; });
      if (m.count) for (const name of NAMES) { m[name].clearUpdateRanges(); m[name].addUpdateRange(0, m.count * 4); m[name].needsUpdate = true; }
    });
  }

  /** Makes a little more of what has been ordered. */
  go() { if (!this.work.length) return; const until = performance.now() + WORK; while (this.work.length && performance.now() < until) this.work.shift()(); this.layer.map.triggerRepaint(); }
  free() { for (const { car } of this.cars.values()) car.free(); this.models.clear(); this.cars.clear(); this.work.length = 0; }
}
