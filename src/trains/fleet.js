// Which trains run where. Nobody publishes which train makes which trip, so each trip keeps one model for good, in the proportions in which they are really in service.
import { CITIES } from '../cities.js';
import { shapeOf } from './draw.js';
import { planOf } from './shape.js';
import a from './fleet-a.js';
import b from './fleet-b.js';
import c from './fleet-c.js';

const fleets = new Map(); // by line: [{ body, trains, when }]
for (const [city, lines] of [a, b, c].flatMap(Object.entries)) for (const [key, models] of Object.entries(lines)) {
  const mode = CITIES[city].modes.find((m) => m.key === key);
  fleets.set(mode, models.map(([model, trains, when]) => {
    const { long, cars } = planOf(model), n = cars.length, { wide, tall } = shapeOf(model, model.cars[cars[0].kind]);
    return { trains, when, body: { ...mode.body, model, cars: n, len: long / n, wid: wide, hgt: tall, pxL: (mode.body.pxL * mode.body.cars) / n } }; // from afar, trains of every model are equally long
  }));
}

/** A number from 0 to 1 that belongs to a trip, always the same one. */
const lot = (id) => { let h = Math.imul(id ^ (id >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };
/** The number of a trip or, as commuter trains and the REM have none here, the time it starts and its line, which are the same for the copies in network.js. */
const idOf = (net, trip) => net.tId[trip] || ((net.tStart[trip] + 172800) % 86400) * 64 + net.tRoute[trip];
/** The size and the looks of the vehicle that makes a trip, as `body` in cities.js, with a `model` where there is one. */
export function bodyOf(net, trip) {
  const { mode } = net.routes[net.tRoute[trip]], f = fleets.get(mode); if (!f) return mode.body; if (f.length === 1) return f[0].body;
  let chosen = net.trains?.[trip]; if (chosen) return f[chosen - 1].body; // worked out once
  const can = f.map((m) => (!m.when || m.when(net, trip) ? m.trains : 0)); let at = lot(idOf(net, trip)) * can.reduce((n, v) => n + v, 0); chosen = can.findIndex((v) => (at -= v) < 0) + 1 || 1;
  (net.trains ??= new Uint8Array(net.tStart.length))[trip] = chosen; return f[chosen - 1].body;
}
/** The models on a line, and how long its longest train is, in metres. */
export const modelsOf = (mode) => (fleets.get(mode) ?? []).map((m) => m.body.model);
export const longest = (mode) => Math.max(...(fleets.get(mode)?.map((m) => m.body) ?? [mode.body]).map((b) => b.cars * b.len));
