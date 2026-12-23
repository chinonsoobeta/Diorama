// The métro, the REM and the big trains: for every line the models that run on it, the newest first, and how many trains of each in December 2026. Mostly fleets as listed, not a count of one day.
import azur from './azur.js';
import exo, { alps, fresh, old } from './exo.js';
import go, { pushed } from './go.js';
import { rush } from './index.js';
import mr73, { six } from './mr73.js';
import rem, { two } from './rem.js';
import rocket, { four } from './rocket.js';
import t1 from './t1.js';
import up, { two as short } from './up.js';
import wce, { pulled } from './wce.js';

const on = (...lines) => (net, trip) => lines.includes(net.routes[net.tRoute[trip]].short), west = (net, trip) => /Waterfront/.test(net.heads[net.tHead[trip]]), not = (when) => (net, trip) => !when(net, trip);

export default {
  montreal: {
    green: [[azur, 26], [mr73, 13, rush]], orange: [[azur, 45]], yellow: [[mr73, 5]], blue: [[six, 18]],
    rem: [[rem, 1, rush], [two, 1, not(rush)]],
    exo: [[fresh, 4, on('SJ', 'VH')], [alps, 20, on('SH', 'VH', 'SJ')], [exo, 8, on('VH', 'SJ', 'CA')], [old, 5, on('SH', 'MA')]],
  },
  toronto: { line1: [[rocket, 76]], line2: [[t1, 61]], line4: [[four, 6]], go: [[pushed, 1], [go, 1]], up: [[up, 4], [short, 3]] }, // GO: nobody says which end leads, so half each
  vancouver: { wce: [[wce, 1, west], [pulled, 1, not(west)]] },
};
