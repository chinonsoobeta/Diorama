// Timetable engine: where is every vehicle at second `t` of a service day?
// Coordinates are local metres (x east, y north, z up) around `origin`.
const TYPES = { f: Float32Array, I: Uint32Array, H: Uint16Array, B: Uint8Array };

export const UNDERGROUND = -2; // metres: anything lower is in a tunnel
export const DAY_START = 4 * 3600;
export const DAY_END = 28 * 3600;
export const LATE = 3600, AHEAD = 3 * 3600; // how late a vehicle may run, and how far ahead departures are listed
/** The date some days after another. */
export const shift = (iso, days) => new Date(Date.parse(`${iso}T00:00Z`) + days * 864e5).toISOString().slice(0, 10);
export const ROAD = new Set(['bus', 'rapid', 'gobus', 'miway', 'brampton', 'durham', 'hamilton', 'laval', 'longueuil', 'gatineau']); // everything else runs on its own track or water
/** How the rest moves: the usual top speed in service (km/h), how fast it gets there and brakes again (m/s²), its shortest and longest usual stop (seconds)
 *  and, where some timetables ask for more, the top speed of one that is short of time. A TTC train can do 88 km/h but usually keeps to 75. */
const PACE = {
  skytrain: [80, 1.1, 11, 22], metro: [72, 1.1, 11, 22], subway: [75, 1.1, 11, 22, 88], rem: [100, 1.1, 12, 25], lrt: [80, 1.1, 11, 22], streetcar: [50, 1.1, 2, 12, 60],
  wce: [113, 0.5, 22, 45], exo: [121, 0.5, 22, 45], go: [150, 0.5, 22, 45], up: [145, 0.7, 20, 40], seabus: [21, 0.1, 0, 0],
};
const HASTE = 1.2; // one that is short of time starts and brakes this much harder, and only then goes faster

export class Network {
  constructor(meta, buffer) {
    Object.assign(this, meta);
    for (const [name, [type, offset, length]] of Object.entries(meta.sections)) {
      this[name] = new TYPES[type](buffer, offset, length);
    }
    this.tripIndex = new Map();
    this.tId.forEach((id, i) => this.tripIndex.set(id, i));
    this.plans = new Array(this.profPat.length); this.addNights();
    this.day = null; this.days = Object.keys(this.dates).filter((d) => this.dates[d].length).sort();
  }

  /** Agencies file a night bus at 4:30 am under the day before, as 28:30, and a first train at 3:50 am under the day it opens.
   *  Such trips are entered once more, timed for the day beside their own, so that nothing is missing around 4 am.
   *  `tTurn` is 0 for a trip on its own day, 1 for one left over from the day before and -1 for one from the day after. */
  addNights() {
    const n = this.tStart.length, again = this.again = [];
    for (let i = 0; i < n; i++) {
      if (this.due(i) + 60 > DAY_END - LATE) again.push([i, 1]);
      if (this.tStart[i] < DAY_START + AHEAD) again.push([i, -1]);
    }
    for (const name of ['tStart', 'tProf', 'tRoute', 'tHead', 'tSvc', 'tId']) {
      const all = new (name === 'tStart' ? Int32Array : this[name].constructor)(n + again.length); all.set(this[name]);
      again.forEach(([i, turn], k) => { all[n + k] = this[name][i] - (name === 'tStart' ? turn * 86400 : 0); }); this[name] = all;
    }
    this.tTurn = new Int8Array(n + again.length); this.beside = new Map();
    again.forEach(([i, turn], k) => { this.tTurn[n + k] = turn; this.beside.set(i, [...this.beside.get(i) ?? [], n + k]); });
  }
  /** Every entry of a trip, given the one for its own day. */
  entries(trip) { return [trip, ...this.beside.get(trip) ?? []]; }
  /** The same vehicle once the day has changed, if it may still be on the road then. */
  overnight(trip) {
    const own = this.tTurn[trip] ? this.again[trip - (this.tStart.length - this.again.length)][0] : trip;
    return this.entries(own).find((i) => this.tTurn[i] === this.tTurn[trip] + 1);
  }
  /** What runs on a day: the services of the day after, of the day itself and of the day before, in the order of `tTurn`. */
  servicesOn(iso) { return [1, 0, -1].map((days) => shift(iso, days)).map((day) => new Set(this.dates[day] ?? this.eve?.[day] ?? [])); }
  /** Does it belong to the chosen day, or to the one that `services` are of? */
  runs(trip, services = this.services) { return services[this.tTurn[trip] + 1].has(this.tSvc[trip]); }

  setDate(iso) {
    this.day = iso; this.services = this.servicesOn(iso);
    const list = [];
    for (let i = 0; i < this.tStart.length; i++) if (this.runs(i)) list.push(i);
    this.trips = Uint32Array.from(list).sort((a, b) => this.tStart[a] - this.tStart[b]);
    this.maxDuration = 0;
    for (const i of list) this.maxDuration = Math.max(this.maxDuration, this.due(i) + 60 - this.tStart[i]);
  }

  kind(trip) { return this.routes[this.tRoute[trip]].kind; }
  /** The published second of its last stop, and the one in which it comes to rest there: for a train that can be later in the same minute (`plan`). */
  due(trip) { return this.tStart[trip] + this.profTime[this.profOff[this.tProf[trip] + 1] - 1]; }
  tripEnd(trip) { return this.tStart[trip] + this.plan(trip).end; }
  shapeOf(trip) { return this.patShape[this.profPat[this.tProf[trip]]]; }

  lowerBound(t) {
    let lo = 0, hi = this.trips.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.tStart[this.trips[m]] < t) lo = m + 1; else hi = m; }
    return lo;
  }

  /** Trips on the road at `t`: from the second one leaves until the one it arrives in, when the same bus may leave again as another trip.
   *  `slack` widens the window so late vehicles are kept. */
  activeTrips(t, slack = 0) {
    const out = [];
    const end = this.lowerBound(t + slack + 0.001);
    for (let k = this.lowerBound(t - this.maxDuration - slack); k < end; k++) {
      const i = this.trips[k], late = t - slack - this.due(i);
      if (late < 0 || (late < 60 && this.tripEnd(i) + slack > t)) out.push(i);
    }
    return out;
  }

  /** When a vehicle comes to each of its stops and leaves it again, in seconds from the start of its trip, and where they are along its shape.
   *  Many timetables give whole minutes only. Taken for exact seconds, they have a train crawl to one stop and race to the next. But 8:59 is any
   *  moment of that minute, and of all those moments this takes the ones that make the trip as even as it can be: a string through them, pulled tight.
   *  Where a timetable gives seconds, the train is standing at the stop at that second. One that is given too little time comes late, and catches up.
   *  Buses drive from one published second to the next. */
  plan(trip) {
    const prof = this.tProf[trip]; if (this.plans[prof]) return this.plans[prof];
    const a = this.profOff[prof], n = this.profOff[prof + 1] - a, base = this.patOff[this.profPat[prof]], due = this.profTime.subarray(a, a + n), at = this.patDist.subarray(base, base + n), pace = PACE[this.kind(trip)];
    if (!pace) return this.plans[prof] = { come: due, go: due, at, end: due[n - 1] };
    const [top, rate, least, most, limit = top] = pace, start = (this.tStart[trip] + 86400) % 60, run = (k) => Math.max(1, shortest(at[k + 1] - at[k], pace)); // to the stop after this one
    let whole = 0; for (let k = 1; k < n; k++) whole += (due[k] - due[k - 1]) % 60 ? -1 : 1; // above 0: whole minutes. Not every one, as stops that share a minute are spread over it
    // Every stop is two gates, to come through and to go through. Along `x` they are as far apart as the train needs with its usual speed and its shortest stops.
    const x = new Float64Array(2 * n - 2), low = x.slice(), high = x.slice(); let end = 0;
    for (let k = 0, i = -1; k < n; k++, i += 2) {
      const last = whole > 0 ? due[k] + 59 - ((due[k] + start) % 60) : due[k]; // the last second that is what the timetable says
      if (k) { x[i] = x[i - 1] + run(k - 1); low[i] = whole > 0 ? due[k] : due[k] - most; high[i] = last; end = Math.min(last, Math.max(due[k], end + run(k - 1))); }
      if (k === n - 1) low[i] = high[i] = end = Math.ceil(end); // it is over as soon as it can be
      else { x[i + 1] = k ? x[i] + Math.max(1, least) : 0; low[i + 1] = due[k]; high[i + 1] = whole > 0 ? last : due[k] + most; if (k) end = Math.min(high[i + 1], end + least); }
    }
    const y = taut(x, low, high), come = Float64Array.from(due, (_, k) => (k ? y[2 * k - 1] : 0)), go = come.slice();
    for (let k = 0; k < n - 1; k++) { // it stands for as long as its usual speed leaves time for, within reason, and is slower if there is more
      const spare = come[k + 1] - come[k] - run(k), out = spare > (k ? least : 0) ? come[k] + Math.min(most, spare) : y[2 * k];
      go[k] = Math.max(low[2 * k], Math.min(high[2 * k], out), come[k] + (k && Math.min(least, y[2 * k] - y[2 * k - 1])));
      come[k + 1] = Math.max(come[k + 1], go[k] + shortest(at[k + 1] - at[k], [limit, rate * HASTE]));
    }
    end = come[n - 1] = Math.ceil(come[n - 1]); return this.plans[prof] = { come, go, at, end, pace };
  }

  /** Distance along the trip's shape (m) and the upcoming stop. */
  progress(trip, t) {
    const { come, go, at, pace } = this.plan(trip), n = at.length, rel = t - this.tStart[trip];
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (come[m] <= rel) lo = m; else hi = m - 1; }
    if (rel < 0) return { dist: at[0], next: 0 };
    if (lo >= n - 1) return { dist: at[n - 1], next: n - 1 };
    const s = rel - go[lo], all = come[lo + 1] - go[lo], d = at[lo + 1] - at[lo]; if (s <= 0) return { dist: at[lo], next: lo + 1 };
    const [v, up] = hop(d, all, pace), done = s < up ? (v * s * s) / (2 * up) : s > all - up ? d - (v * (all - s) ** 2) / (2 * up) : v * (s - up / 2);
    return { dist: at[lo] + done, next: lo + 1 };
  }

  /** Is it standing at a stop, with more of its trip to come? */
  stands(trip, t) { return t - this.tStart[trip] <= this.plan(trip).go[Math.max(0, this.progress(trip, t).next - 1)]; }

  /** Point on a shape at `dist`, written to `out` as [x, y, z, dx, dy] (unit heading). */
  pointAt(shape, dist, out) {
    const S = this.shapes, first = this.shapeOff[shape], last = this.shapeOff[shape + 1] - 1;
    let lo = first, hi = last - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m * 4 + 3] <= dist) lo = m; else hi = m - 1; }
    const a = lo * 4, b = a + 4;
    const u = Math.min(1, Math.max(0, (dist - S[a + 3]) / (S[b + 3] - S[a + 3])));
    const dx = S[b] - S[a], dy = S[b + 1] - S[a + 1], len = Math.hypot(dx, dy) || 1;
    out[0] = S[a] + dx * u; out[1] = S[a + 1] + dy * u; out[2] = S[a + 2] + (S[b + 2] - S[a + 2]) * u;
    out[3] = dx / len; out[4] = dy / len;
    return out;
  }

  /** Like `pointAt`, but carries on straight past either end: a train stands with its middle at the last stop. */
  runOn(shape, dist, out) {
    const end = this.shapes[(this.shapeOff[shape + 1] - 1) * 4 + 3], over = dist - Math.min(end, Math.max(0, dist));
    this.pointAt(shape, dist, out); out[0] += out[3] * over; out[1] += out[4] * over;
    return out;
  }

  /** Nearest position on a shape to a point, for matching live reports to a trip. */
  project(shape, x, y, nearDist = null) {
    const S = this.shapes;
    let best = Infinity, bestDist = 0, bestOff = Infinity;
    for (let i = this.shapeOff[shape]; i < this.shapeOff[shape + 1] - 1; i++) {
      const a = i * 4, dx = S[a + 4] - S[a], dy = S[a + 5] - S[a + 1];
      const u = Math.min(1, Math.max(0, ((x - S[a]) * dx + (y - S[a + 1]) * dy) / (dx * dx + dy * dy || 1)));
      const off = Math.hypot(S[a] + dx * u - x, S[a + 1] + dy * u - y);
      const dist = S[a + 3] + (S[a + 7] - S[a + 3]) * u;
      // Loops pass the same place twice: prefer the pass closest to the timetable.
      const score = off + (nearDist === null ? 0 : Math.abs(dist - nearDist) * 0.02);
      if (score < best) { best = score; bestDist = dist; bestOff = off; }
    }
    return { dist: bestDist, off: bestOff };
  }

  /** Scheduled second of the day at which a trip reaches `dist`: `progress` the other way round. */
  timeAt(trip, dist) {
    const { come, go, at, end, pace } = this.plan(trip), n = at.length;
    if (dist <= at[0] || dist >= at[n - 1]) return this.tStart[trip] + (dist <= at[0] ? 0 : end);
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (at[m] < dist) lo = m; else hi = m - 1; }
    const s = dist - at[lo], d = at[lo + 1] - at[lo], all = come[lo + 1] - go[lo], [v, up] = hop(d, all, pace), ramp = (v * up) / 2;
    return this.tStart[trip] + go[lo] + (s < ramp ? Math.sqrt((2 * s * up) / v) : s > d - ramp ? all - Math.sqrt((2 * (d - s) * up) / v) : s / v + up / 2);
  }

  /** Scheduled stops of a trip: [{ stop, time }]. */
  stopsOf(trip) {
    const prof = this.tProf[trip], a = this.profOff[prof], n = this.profOff[prof + 1] - a;
    const base = this.patOff[this.profPat[prof]];
    return Array.from({ length: n }, (_, k) => ({ stop: this.patStop[base + k], time: this.tStart[trip] + this.profTime[a + k] }));
  }

  /** Departures between two moments from the stops in `stopSet`, which together are one place: [{ trip, time }].
   *  A trip that comes by twice is listed twice, but its calls at several bays in a row are one, at the last of them.
   *  Nothing departs from the place where its trip ends. */
  departures(stopSet, from, until = from + AHEAD) {
    const at = new Map(), out = [];
    for (let p = 0; p < this.patShape.length; p++) {
      const a = this.patOff[p], calls = [];
      for (let k = a; k < this.patOff[p + 1] - 1; k++) if (stopSet.has(this.patStop[k]) && !stopSet.has(this.patStop[k + 1])) calls.push(k - a);
      if (calls.length) at.set(p, calls);
    }
    for (let k = this.lowerBound(from - this.maxDuration); k < this.trips.length; k++) {
      const i = this.trips[k], prof = this.tProf[i];
      if (this.tStart[i] > until) break;
      for (const n of at.get(this.profPat[prof]) ?? []) {
        const time = this.tStart[i] + this.profTime[this.profOff[prof] + n];
        if (time >= from && time <= until) out.push({ trip: i, time });
      }
    }
    return out.sort((a, b) => a.time - b.time);
  }

  /** Vehicles in service at evenly spaced moments from the start of the day to its end, split into rail and road. */
  activity(moments, until = (i) => this.due(i)) {
    const step = (DAY_END - DAY_START) / (moments - 1), rail = new Float32Array(moments), road = new Float32Array(moments);
    for (const i of this.trips) {
      const arr = ROAD.has(this.kind(i)) ? road : rail, end = until(i); if (end < DAY_START) continue;
      const a = Math.max(0, Math.ceil((this.tStart[i] - DAY_START) / step)), b = Math.min(moments, Math.ceil((end - DAY_START) / step));
      for (let k = a; k < b; k++) arr[k]++;
    }
    return { rail, road };
  }
  /** The same for a single moment. */
  movingAt(t, until = (i) => this.due(i)) {
    const n = { rail: 0, road: 0 }; for (const i of this.activeTrips(t)) if (until(i) > t) n[ROAD.has(this.kind(i)) ? 'road' : 'rail']++;
    return n;
  }
}

/** From longitude and latitude to local metres around a point, and back. */
export function plane([lon0, lat0]) {
  const C = 40075016.686 * Math.cos((lat0 * Math.PI) / 180), merc = (lat) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI), y0 = merc(lat0);
  return {
    toLocal: (lon, lat) => [((lon - lon0) / 360) * C, -(merc(lat) - y0) * C],
    toLngLat: (x, y) => [lon0 + (x / C) * 360, (Math.atan(Math.exp((0.5 - (y0 - y / C)) * 2 * Math.PI)) * 360) / Math.PI - 90],
  };
}

/** Seconds that `d` metres take from stop to stop at the usual pace: starting, keeping the top speed if there is room for it, and braking. */
function shortest(d, [top, rate]) { const v = top / 3.6; return d > (v * v) / rate ? d / v + v / rate : 2 * Math.sqrt(d / rate); }

/** How `d` metres are covered in `s` seconds from stop to stop: the speed that is kept (m/s), and the seconds it takes to get to it, and to brake again. */
function hop(d, s, pace) {
  if (!pace) return [d / s, 0]; // on the road: an even speed
  const [top, usual] = pace, kept = (rate) => (rate * s - Math.sqrt(Math.max(0, rate * rate * s * s - 4 * rate * d))) / 2, v = kept(usual), hard = usual * HASTE;
  return v <= (top / 3.6) * 1.001 && usual * s * s >= 4 * d ? [v, v / usual] : [kept(hard), kept(hard) / hard];
}

/** The way from the first gate to the last, through gates that stand at `x` and are open from `low` to `high`, that bends as little as it can: a string pulled tight.
 *  One pass is enough. From the last bend that is certain two ways are still open, over the lower ends and under the upper ones. */
function taut(x, low, high) {
  const y = Float64Array.from(low), sides = [{ ends: low, way: [], up: 1 }, { ends: high, way: [], up: -1 }]; let bend = 0;
  const slope = (i, a, k, b) => (b - a) / (x[k] - x[i]);
  const fix = (k, v) => { const rise = slope(bend, y[bend], k, v); for (let i = bend + 1; i < k; i++) y[i] = y[bend] + rise * (x[i] - x[bend]); y[k] = v; bend = k; };
  for (let k = 1; k < x.length; k++) for (const { ends, way, up } of sides) {
    const other = sides[up > 0 ? 1 : 0], to = ends[k];
    while (way.length) { const j = way.at(-1), i = way.at(-2) ?? bend; if (up * (slope(i, i === bend ? y[i] : ends[i], j, ends[j]) - slope(j, ends[j], k, to)) > 0) break; way.pop(); }
    if (!way.length) while (other.way.length && up * (slope(bend, y[bend], k, to) - slope(bend, y[bend], other.way[0], other.ends[other.way[0]])) >= 0) { const j = other.way.shift(); fix(j, other.ends[j]); }
    way.push(k);
  }
  for (const k of sides[0].way) fix(k, low[k]);
  return y;
}
