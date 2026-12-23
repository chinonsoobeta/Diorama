// Fetches live vehicle positions for the page. It keeps the TransLink key on the server and stays inside
// TransLink's 1,000 requests a day: one request per 100 s at most, only while someone is watching (864 a day).
// The rest is room for Vercel, which may run a second copy of this for a while.
import { crc32 } from 'node:zlib';
import gtfs from 'gtfs-realtime-bindings';
const MIN_GAP = 90_000, DAY = 86_400_000;
const GRT = 'https://webapps.regionofwaterloo.ca/api/grt-routes/api/vehiclepositions';
// `shift` matches SHIFT in tools/build_data.py, which keeps agencies' trip ids apart.
const FEEDS = {
  toronto: [
    { url: 'https://gtfsrt.ttc.ca/vehicles/position?format=binary' },
    { url: 'https://www.miapp.ca/GTFS_RT/Vehicle/VehiclePositions.pb', shift: 1_000_000_000 },
    { url: 'https://gtfs-rt-merge.prod.bt-cadavl.com/BramptonTransit/GTFS/merged_VehiclePosition.pb', shift: 1_100_000_000 },
    { url: 'https://opendata.hamilton.ca/GTFS-RT/GTFS_VehiclePositions.pb', shift: 1_200_000_000 },
    { url: 'https://drtonline.durhamregiontransit.com/gtfsrealtime/VehiclePositions', shift: 1_500_000_000 },
  ],
  calgary: [{ url: 'https://data.calgary.ca/download/am7c-qe3u/application%2Foctet-stream' }],
  edmonton: [{ url: 'https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/Vehicle/VehiclePositions.pb' }],
  waterloo: [{ url: `${GRT}/1` }, { url: `${GRT}/2`, shift: 4_000_000_000 }],
};

const shifted = (id, shift) => String(shift + (/^\d+$/.test(id) ? Number(id) : crc32(id) & 0xFFFFFFF));

export function decode(bytes, shift = 0, now = Date.now()) {
  const feed = gtfs.transit_realtime.FeedMessage.decode(bytes), sent = Number(feed.header.timestamp);
  if (Math.abs(now - sent * 1000) > DAY) throw new Error('This feed is from another day'); // one that was left behind says nothing about now
  return feed.entity.filter((e) => e.vehicle?.position && e.vehicle.trip?.tripId).map((e) => {
    const at = Number(e.vehicle.timestamp);
    return {
      trip: shift ? shifted(e.vehicle.trip.tripId, shift) : e.vehicle.trip.tripId, route: e.vehicle.trip.routeId,
      lat: e.vehicle.position.latitude, lon: e.vehicle.position.longitude,
      time: at > 1.5e9 ? Math.min(at, sent) : sent, // Calgary's own vehicle times are not real clock times, and nobody can report from the future
    };
  }).filter((v) => sent - v.time < 600);
}

/** One city's feeds, fetched together and shared by everyone who asks within the gap. The answer says how many ms to `wait` for a newer one. */
export function liveProxy(feeds, fetcher = fetch, now = Date.now) {
  const gap = Math.max(MIN_GAP, ...feeds.map((f) => f.gap ?? 0)); let last = -Infinity, body = null, pending = null;
  async function refresh() {
    last = now(); // set first, so failures also wait their turn
    const lists = await Promise.allSettled(feeds.map(async ({ url, shift }) => {
      const res = await fetcher(url, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`The live feed answered ${res.status}`);
      return decode(new Uint8Array(await res.arrayBuffer()), shift, now());
    }));
    const good = lists.filter((l) => l.status === 'fulfilled'); // one agency's feed failing must not hide the others
    if (!good.length) throw lists[0]?.reason;
    body = { status: 'ok', vehicles: good.flatMap((l) => l.value) };
  }
  return async (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    const answer = (what) => {
      const wait = Math.max(0, last + gap - now());
      res.setHeader('Vercel-CDN-Cache-Control', `max-age=${Math.ceil(wait / 1000)}`); // online, Vercel keeps the answer for everyone until there may be news
      res.end(JSON.stringify({ ...what, wait }));
    };
    try {
      if (now() - last >= gap) pending = refresh();
      await pending;
      answer(body);
    } catch {
      answer({ status: 'error', vehicles: body?.vehicles ?? [] }); // never echo the URL: it can hold the key
    }
  };
}

/** Answers /api/live/<city>, but only to this site's own pages: others have no business with the key's daily requests. */
export function liveRouter(key) {
  const vancouver = key ? [{ url: `https://gtfsapi.translink.ca/v3/gtfsposition?apikey=${encodeURIComponent(key)}`, gap: 100_000 }] : [];
  if (!key) console.log('There is no TransLink key, so Vancouver has no live reports.');
  const cities = Object.fromEntries(Object.entries({ ...FEEDS, vancouver }).map(([c, f]) => [c, liveProxy(f)]));
  return (req, res) => {
    const city = req.url.split('?')[0].split('/').pop(), from = req.headers['sec-fetch-site'] ?? 'none';
    if (req.method !== 'GET' || !['same-origin', 'none'].includes(from)) { res.statusCode = 403; return res.end('{}'); }
    if (Object.hasOwn(cities, city)) return cities[city](req, res);
    res.statusCode = 404; res.end('{}');
  };
}
