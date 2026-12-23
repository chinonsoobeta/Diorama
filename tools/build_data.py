"""Turn published GTFS schedules + OpenStreetMap track tags into a compact browser bundle.
Usage: python3 -I tools/build_data.py vancouver|montreal|toronto|calgary|edmonton|ottawa|waterloo
Writes public/data/<city>.json and .bin"""
import heapq
import csv, json, math, os, re, struct, sys, array, zlib, datetime as D
from collections import Counter, defaultdict
CITY = sys.argv[1]
# feeds: folder -> prefix that keeps ids from different agencies apart. Live trip ids belong to the unprefixed feed.
#   'longueuil:2027:' is the next timetable of the agency 'longueuil:'. It shares only the routes: a stop may have moved.
# first: the first day to keep. The last one is the last on which the agency without a prefix runs.
# kind(prefix, route_type, short_name) -> how a route is drawn and moves.
# tagged: kinds whose height comes from OpenStreetMap -> the railway tags to look for.
# agencies shown as a mode of their own: prefix -> kind
LOCAL = {f'{a}:': a for a in ('miway', 'brampton', 'durham', 'hamilton', 'laval', 'longueuil', 'gatineau')}
def by_type(kinds, rapid='$^'):
    return lambda pre, ty, sn: LOCAL.get(pre) or kinds.get(ty) or ('rapid' if re.match(rapid, sn) else 'bus')
def toronto(pre, ty, sn):
    if pre in LOCAL: return LOCAL[pre]
    if pre == 'go:': return 'go' if ty == '2' else 'gobus'
    if pre == 'up:': return 'up'
    if ty == '0': return 'lrt' if sn in ('5', '6') else 'streetcar'
    return 'subway' if ty == '1' else 'rapid' if re.match(r'9\d\d$', sn) else 'bus'
EXO = 'trains citcrc citla citpi citso citsv citvr lrrs mrclasso mrclm omitsju'.split()
LRT = {'lrt': ('light_rail', 'tram', 'subway')}
CFG = {
    'vancouver': dict(origin=(49.25, -123.0), osm='data/osm/rail.json', feeds={'data/gtfs': ''},
                      kind=by_type({'1': 'skytrain', '2': 'wce', '4': 'seabus'}, r'R\d|099$'), tagged={'skytrain': ('subway',)}, first='20260907'),
    'montreal': dict(origin=(45.52, -73.62), osm='data/osm/montreal.json', feeds={'data/stm': '', 'data/rem': 'rem:', **{f'data/exo_{a}': f'exo_{a}:' for a in EXO}, 'data/laval': 'laval:', 'data/longueuil': 'longueuil:', 'data/longueuil_2027': 'longueuil:2027:'},
                     kind=by_type({'1': 'metro', '0': 'rem', '2': 'exo'}, r'4\d\d$|747$'), tagged={'metro': ('subway',), 'rem': ('light_rail',)},
                     first='20261221'),
    'toronto': dict(origin=(43.70, -79.40), osm='data/osm/toronto.json', feeds={'data/ttc': '', 'data/go': 'go:', 'data/up': 'up:', **{f'data/{a}': f'{a}:' for a in ('miway', 'brampton', 'durham', 'hamilton')}},
                    kind=toronto, tagged={'subway': ('subway',), 'streetcar': ('tram',), **LRT}, first='20261222'),
    'calgary': dict(origin=(51.045, -114.07), osm='data/osm/calgary.json', feeds={'data/calgary': ''},
                    kind=by_type({'0': 'lrt'}, r'30\d$|M[A-Z]$'), tagged=LRT, first='20261221'),
    'edmonton': dict(origin=(53.54, -113.49), osm='data/osm/edmonton.json', feeds={'data/edmonton': ''},
                     kind=by_type({'0': 'lrt'}, r'\d+X$'), tagged=LRT, first='20261221'),
    'ottawa': dict(origin=(45.40, -75.69), osm='data/osm/ottawa.json', feeds={'data/ottawa': '', 'data/gatineau': 'gatineau:'},
                   kind=by_type({'0': 'lrt'}), tagged=LRT, first='20261221'),
    'waterloo': dict(origin=(43.45, -80.49), osm='data/osm/waterloo.json', feeds={'data/waterloo': '', 'data/ion': 'ion:'},
                     kind=by_type({'0': 'lrt'}, r'2\d\d$|302$'), tagged=LRT, first='20261221'),
}[CITY]
IDS = {'route_id', 'service_id', 'trip_id', 'shape_id', 'stop_id', 'parent_station'}
def rd(f):
    for folder, pre in CFG['feeds'].items():
        if not os.path.exists(f'{folder}/{f}'): continue  # calendar and feed_info are optional
        agency = pre[:pre.find(':')+1]
        for row in csv.DictReader(open(f'{folder}/{f}', encoding='utf-8-sig')):
            row['_pre'] = agency
            if pre:
                for k in IDS & row.keys():
                    if row[k]: row[k] = (agency if k == 'route_id' else pre)+row[k]
            yield row
LAT0, LON0 = CFG['origin']
C = 40075016.686 * math.cos(math.radians(LAT0))
merc = lambda lat: 0.5 - math.log(math.tan(math.pi/4 + math.radians(lat)/2)) / (2*math.pi)
Y0 = merc(LAT0)
def xy(lat, lon):  # local metres, x east, y north
    return ((lon-LON0)/360*C, -(merc(lat)-Y0)*C)
def sec(t):
    h, m, s = t.split(':'); return int(h)*3600+int(m)*60+int(s)

# services by date
cal = list(rd('calendar.txt')); ex = defaultdict(dict)
for c in rd('calendar_dates.txt'): ex[c['date']][c['service_id']] = c['exception_type']
info = list(rd('feed_info.txt'))
p = lambda s: D.datetime.strptime(s, '%Y%m%d').date()
wd = 'monday tuesday wednesday thursday friday saturday sunday'.split()
def services(d):
    k = d.strftime('%Y%m%d')
    A = {c['service_id'] for c in cal if c['start_date'] <= k <= c['end_date'] and c[wd[d.weekday()]] == '1'}
    for s, e in ex[k].items(): (A.add if e == '1' else A.discard)(s)
    return A
runs = {t['service_id']: t['_pre'] for t in rd('trips.txt')}  # every service with trips -> its agency
def last_day(agency):
    d = p(max([c['end_date'] for c in cal if c['_pre'] == agency]+[k for k, v in ex.items() if any(runs.get(s) == agency for s in v)]))
    while not any(runs.get(s) == agency for s in services(d)): d -= D.timedelta(1)
    return d
dates, d, end = {}, p(CFG.get('first') or max(i['feed_start_date'] for i in info)), last_day('')
last = {a[:-1]: last_day(a) for a in {pre[:pre.find(':')+1] for pre in CFG['feeds'].values()} if a}
ends = {a: l.isoformat() for a, l in sorted(last.items(), key=lambda x: x[1]) if l < end}  # agencies whose timetable ends sooner: the app says so
before = d-D.timedelta(1); eve = services(before)  # not a day to choose, but its night buses are still out when the first day begins at 4 am
while d <= end: dates[d.isoformat()] = services(d); d += D.timedelta(1)

wanted = set().union(*dates.values())

# routes
routes, rix = [], {}
for r in rd('routes.txt'):
    if r['route_type'] in ('715', '1501') or r['route_id'] in rix: continue  # HandyDART and exo's taxis run on demand; a next timetable repeats its routes
    sn = r['route_short_name']
    kind = CFG['kind'](r['_pre'], r['route_type'], sn)
    rix[r['route_id']] = len(routes)
    routes.append(dict(id=r['route_id'], short=sn.lstrip('0'), name=r['route_long_name'], kind=kind))
trips = [t for t in rd('trips.txt') if t['route_id'] in rix and t['service_id'] in wanted | eve]
for t in trips:  # buses filling in for streetcars are listed under the streetcar's route
    if 'Replacement Bus' in t['trip_headsign'] and routes[rix[t['route_id']]]['kind'] == 'streetcar':
        o = routes[rix[t['route_id']]]; t['route_id'] += ':bus'
        if t['route_id'] not in rix: rix[t['route_id']] = len(routes); routes.append({**o, 'id': t['route_id'], 'kind': 'bus'})
        t['shape_id'] += '|bus'
keep = {t['trip_id'] for t in trips}

# stops
S = {s['stop_id']: s for s in rd('stops.txt')}
st = defaultdict(list)
for s in rd('stop_times.txt'):
    if s['trip_id'] in keep and s['arrival_time'] and s['departure_time']:
        st[s['trip_id']].append((int(s['stop_sequence']), s['stop_id'], sec(s['arrival_time']), sec(s['departure_time']), float(s.get('shape_dist_traveled') or 0)*1000))
trips = [t for t in trips if t['service_id'] in wanted or max((q[2] for q in st[t['trip_id']]), default=0) > 27.5*3600]

# shapes
raw = defaultdict(list); used = {t['shape_id'] for t in trips}
clones = {u[:-4]: u for u in used if u.endswith('|bus')}
for p in rd('shapes.txt'):
    for sid in (p['shape_id'], clones.get(p['shape_id'])):
        if sid in used:  # distances are measured here, except TransLink's: units differ between agencies
            raw[sid].append((int(p['shape_pt_sequence']), float(p['shape_pt_lat']), float(p['shape_pt_lon']), float(p['shape_dist_traveled'])*1000 if CITY == 'vancouver' else None))
if any(t['shape_id'] not in raw for t in trips): print('  NO SHAPE', Counter(t['route_id'] for t in trips if t['shape_id'] not in raw))
trips = [t for t in trips if t['shape_id'] in raw]
shape_kind = {t['shape_id']: routes[rix[t['route_id']]]['kind'] for t in trips}

# OSM structure -> approximate rail height, indexed on a 50 m grid
def height(t):
    try: l = int(t.get('layer', '0').split(';')[0])
    except ValueError: l = 0
    if t.get('tunnel') not in (None, 'no', 'building_passage'): return {-3: -26, -2: -19}.get(l, -11)
    if t.get('bridge') not in (None, 'no'): return {2: 13, 3: 18}.get(l, 9)
    return 0
grid = defaultdict(list)  # every 8 m of track, for stretches that the search below cannot follow
for w in json.load(open(CFG['osm']))['elements']:
    t = w['tags']
    if t.get('service') or 'Broadway Extension' in t.get('name', ''): continue
    P = [xy(g['lat'], g['lon']) for g in w['geometry']]; h = height(t)
    for a, b in zip(P, P[1:]):
        n = max(1, int(math.dist(a, b)/8))
        for i in range(n+1):
            x, y = a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n
            grid[t['railway'], int(x//50), int(y//50)].append((x, y, h, t.get('name', '')))
def near(tags, x, y):
    best = (1e9, 0); gx, gy = int(x//50), int(y//50)
    for i in range(gx-1, gx+2):
        for j in range(gy-1, gy+2):
            for px, py, h, _ in (q for tag in tags for q in grid.get((tag, i, j), ())):
                d = (px-x)**2+(py-y)**2
                if d < best[0]: best = (d, h)
    return math.sqrt(best[0]), best[1]

def simplify(P, tol, rise=0):
    keepi = {0, len(P)-1}; stack = [(0, len(P)-1)]
    while stack:
        a, b = stack.pop(); ax, ay = P[a][:2]; dx, dy = P[b][0]-ax, P[b][1]-ay; L = dx*dx+dy*dy
        m, mi = tol, None
        for i in range(a+1, b):
            u = max(0, min(1, ((P[i][0]-ax)*dx+(P[i][1]-ay)*dy)/L)) if L else 0
            d = math.hypot(P[i][0]-ax-u*dx, P[i][1]-ay-u*dy)
            if rise: d = max(d, abs(P[i][2]-P[a][2]-u*(P[b][2]-P[a][2]))/rise)
            if d > m: m, mi = d, i
        if mi: keepi.add(mi); stack += [(a, mi), (mi, b)]
    return [P[i] for i in sorted(keepi)]

geo = {}
def snap(P, pts):
    """Distance along shape P for each stop: the in-order set of nearby points with the least
    total offset. Feed distances are not used: TransLink counts from the first stop, not the
    start of the shape, and the STM publishes none."""
    prev = None
    for sx, sy in pts:
        near_, seg = [], []
        for a, b in zip(P, P[1:]):
            dx, dy = b[0]-a[0], b[1]-a[1]
            u = max(0, min(1, ((sx-a[0])*dx+(sy-a[1])*dy)/(dx*dx+dy*dy or 1)))
            seg.append((math.hypot(a[0]+dx*u-sx, a[1]+dy*u-sy), a[3]+(b[3]-a[3])*u))
        low = min(c for c, _ in seg)+40
        for i, (c, q) in enumerate(seg):  # local minima only
            if c <= low and (i == 0 or c <= seg[i-1][0]) and (i == len(seg)-1 or c <= seg[i+1][0]): near_.append((c, q))
        if prev is None: cur = [(c, q, (q,)) for c, q in near_]
        else:
            cur = []
            for c, q in near_:
                best = min(((pc, path) for pc, pq, path in prev if pq <= q+0.5), default=None)
                if best: cur.append((best[0]+c, q, best[1]+(max(q, best[1][-1]),)))
            if not cur:  # nothing in order: hold position
                snap.held += 1; cur = [(pc+100, pq, path+(pq,)) for pc, pq, path in prev]
        prev = cur
    return list(min(prev)[2])
snap.held = 0

# The STM's metro shapes are rough straight lines, so follow the mapped tunnels instead.
def tunnel(line, ends):
    graph = defaultdict(list)
    for w in json.load(open(CFG['osm']))['elements']:
        t = w['tags']; name = t.get('name', '').lower()
        if t['railway'] != 'subway' or t.get('service') or not (name == '' or line in name): continue
        P = [(g['lat'], g['lon']) for g in w['geometry']]
        for a, b in zip(P, P[1:]):
            d = math.dist(xy(*a), xy(*b)); graph[a].append((b, d)); graph[b].append((a, d))
    dist = {n: math.dist(xy(*n), ends[0]) for n in graph}
    for n in list(graph):  # leave the track as close to the last station as possible
        e = math.dist(xy(*n), ends[1])
        if e < 140: graph[n].append(('end', e*3))
    heap = [(d*3, n, None) for n, d in dist.items() if d < 140]; heapq.heapify(heap); prev = {}
    while heap:
        d, n, p = heapq.heappop(heap)
        if n in prev: continue
        prev[n] = p
        if n == 'end':
            out = []; n = p
            while n: out.append(n); n = prev[n]
            return out[::-1]
        for m, e in graph[n]:
            if m not in prev: heapq.heappush(heap, (d+e, m, n))
if CITY == 'montreal':
    longest = {}
    for t in trips:
        if len(st[t['trip_id']]) > len(st.get(longest.get(t['shape_id']), ())): longest[t['shape_id']] = t['trip_id']
    for sid in [k for k in raw if shape_kind[k] == 'metro']:
        line = {'1': 'verte', '2': 'orange', '4': 'jaune', '5': 'bleue'}[sid.split('_')[0]]
        q = sorted(st[longest[sid]]); at = [xy(float(S[a[1]]['stop_lat']), float(S[a[1]]['stop_lon'])) for a in q]
        path = tunnel(line, (at[0], at[-1]))
        worst = max(min(math.dist(xy(*p), a) for p in path) for a in at) if path else 1e9
        if worst < 150: raw[sid] = [(i, la, lo, None) for i, (la, lo) in enumerate(path)]
        far = max(range(len(at)), key=lambda i: min(math.dist(xy(*p), at[i]) for p in path or [(0, 0)]))
        print('  metro shape', sid, line, 'follows tunnels' if worst < 150 else 'KEPT AS PUBLISHED', round(worst), 'm from', S[q[far][1]]['stop_name'])

# Agencies publish one rough line for both directions. OpenStreetMap has every track, so find the likeliest
# way along real tracks: near the published line, about as long, on the right-hand track, and never
# through a turn that a train could not make.
class Tracks:
    STEP, REACH, WIDE = 50, 230, 160  # metres: between samples of a shape, along the tracks from one sample to the next, and aside
    SLOW = {'crossover': 1.3, 'siding': 1.15, 'spur': 2}
    def __init__(self, tags):
        self.E, self.out, self.grid, self.memo = [], defaultdict(list), defaultdict(list), {}
        for wi, w in enumerate(json.load(open(CFG['osm']))['elements']):
            t = w['tags']; P = [(g['lat'], g['lon']) for g in w['geometry']]
            if t['railway'] not in tags or t.get('service') == 'yard' or 'Broadway Extension' in t.get('name', ''): continue
            one = t.get('oneway') or t.get('railway:preferred_direction') or ''
            for a, b in zip(P, P[1:]):
                p, q = xy(*a), xy(*b); L = math.dist(p, q)
                if L < 0.05: continue
                for u, v, m, n, back in ((p, q, a, b, one in ('-1', 'backward')), (q, p, b, a, one in ('yes', 'forward', '1'))):
                    self.out[m].append(len(self.E))
                    self.E.append([u, v, L, ((v[0]-u[0])/L, (v[1]-u[1])/L), n, 3 if back else 1 if one else None, self.SLOW.get(t.get('service'), 1), height(t), wi])
        for i, e in enumerate(self.E):
            n = max(1, math.ceil(e[2]/30))
            for c in {(int((e[0][0]+(e[1][0]-e[0][0])*k/n)//self.WIDE), int((e[0][1]+(e[1][1]-e[0][1])*k/n)//self.WIDE)) for k in range(n+1)}: self.grid[c].append(i)
        for e in self.E:  # trains keep right: a track with its twin on the right is the wrong one of the two
            x, y = (e[0][0]+e[1][0])/2, (e[0][1]+e[1][1])/2; right = left = False
            for f in self.close(x, y):
                g = self.E[f]
                if g[3][0]*e[3][0]+g[3][1]*e[3][1] < 0.96: continue
                ox, oy = x-g[0][0], y-g[0][1]; on = ox*g[3][0]+oy*g[3][1]
                if on < -1 or on > g[2]+1: continue
                aside = ox*g[3][1]-oy*g[3][0]  # how far right of g this track is
                if -16 < aside < -2: right = True
                if 2 < aside < 16: left = True
            if e[5] is None: e[5] = 2 if right and not left else 1.3 if right else 1
            e.append(0 if right or left else 1)
    def close(self, x, y):
        gx, gy = int(x//self.WIDE), int(y//self.WIDE)
        return {i for a in (-1, 0, 1) for b in (-1, 0, 1) for i in self.grid.get((gx+a, gy+b), ())}
    def onward(self, e):
        ux, uy = self.E[e][3]
        for f in self.out[self.E[e][4]]:
            turn = ux*self.E[f][3][0]+uy*self.E[f][3][1]
            if turn > 0.55: yield f, (1-turn)*12
    def reach(self, e, room=0):
        """Every track within reach of the end of e: cost, length and the track before it."""
        if not room and e in self.memo: return self.memo[e]
        got, heap = {}, [(c, 0.0, f, -1) for f, c in self.onward(e)]; heapq.heapify(heap)
        while heap:
            c, L, f, before = heapq.heappop(heap)
            if f in got: continue
            got[f] = (c, L, before); x = self.E[f]
            if L+x[2] < (room or self.REACH):
                for g, k in self.onward(f):
                    if g not in got: heapq.heappush(heap, (c+x[2]*(x[5]*x[6]-1)+k, L+x[2], g, f))
        if not room: self.memo[e] = got
        return got
    def follow(self, P):
        """[(x, y, height, metres, 1 if mapped as a single track)]. Where nothing is mapped, the published line, without a height."""
        n = max(2, round(P[-1][3]/self.STEP)+1); O, j = [], 0
        for k in range(n):
            d = P[-1][3]*k/(n-1)
            while j < len(P)-2 and P[j+1][3] < d: j += 1
            a, b = P[j], P[j+1]; u = (d-a[3])/((b[3]-a[3]) or 1); O.append((a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u, d))
        chains, front = [], []  # front: [cost, track, metres along it, step before]
        def close_chain(k):
            if front:
                s = min(front, key=lambda s: s[0]); c = []
                while s: c.append(s); s = s[3]
                if len(c) > 2: chains.append((O[k-len(c)][2], O[k-1][2], c[::-1]))
        for k, (x, y, d) in enumerate(O):
            p, q = O[max(0, k-1)], O[min(n-1, k+1)]; l = math.dist(p[:2], q[:2]) or 1; dx, dy = (q[0]-p[0])/l, (q[1]-p[1])/l; best = {}
            for i in self.close(x, y):
                e = self.E[i]
                if e[3][0]*dx+e[3][1]*dy < 0.35: continue
                t = min(e[2], max(0, (x-e[0][0])*e[3][0]+(y-e[0][1])*e[3][1])); off = math.hypot(e[0][0]+e[3][0]*t-x, e[0][1]+e[3][1]*t-y)
                key = (e[8], i & 1)
                if off < self.WIDE and (key not in best or off < best[key][0]): best[key] = (off, i, t)
            step = d-O[k-1][2] if k else 0; now = []
            for off, i, t in sorted(best.values())[:12]:
                hit = min((off/12)**2, 9); e = self.E[i]; win = None
                for s in front:
                    f = self.E[s[1]]
                    if s[1] == i and t >= s[2]-3: L, c = max(0, t-s[2]), 0
                    else:
                        r = self.reach(s[1]).get(i)
                        if not r: continue
                        L, c = f[2]-s[2]+r[1]+t, r[0]
                    c += (L if s[1] == i else t)*(e[5]*e[6]-1)
                    cost = s[0]+hit+abs(L-step)/12+c/10
                    if win is None or cost < win[0]: win = [cost, i, max(t, s[2]) if s[1] == i else t, s]
                if win: now.append(win)
                elif not front: now.append([hit, i, t, None])
            if front and not now:
                close_chain(k); front = []
                now = [[min((off/12)**2, 9), i, t, None] for off, i, t in sorted(best.values())[:12]]
            front = now
        close_chain(n)
        whole = []  # where the published line strayed too far, two ends may still be joined along the tracks
        for a, b, c in chains:
            if whole:
                gap = a-whole[-1][1]; s = whole[-1][2][-1]; got = self.reach(s[1], gap*1.4+150); r = got.get(c[0][1])
                if r and abs(self.E[s[1]][2]-s[2]+r[1]+c[0][2]-gap) < gap*0.3+40:
                    c[0].append(got); whole[-1] = (whole[-1][0], b, whole[-1][2]+c); continue
            whole.append((a, b, c))
        def at(d):
            j = next((j for j in range(1, len(P)-1) if P[j][3] >= d), len(P)-1); a, b = P[j-1], P[j]; u = (d-a[3])/((b[3]-a[3]) or 1); return a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u
        out = []
        def add(x, y, h, one=0):
            if not out or math.dist(out[-1][:2], (x, y)) > 0.3: out.append((x, y, h, out[-1][3]+math.dist(out[-1][:2], (x, y)) if out else 0.0, one))
        def ride(i, a, b):  # long tracks are cut at the same places for every shape, so that shared stretches stay identical
            e = self.E[i]; m = math.ceil(e[2]/40)
            for g in [e[2]*q/m for q in range(m+1) if a < e[2]*q/m < b]+[b]: add(e[0][0]+e[3][0]*g, e[0][1]+e[3][1]*g, e[7], e[9])
        def spot(s): e = self.E[s[1]]; return e[0][0]+e[3][0]*s[2], e[0][1]+e[3][1]*s[2]
        def publish(a, b, u, v):  # the published line between metres a and b, eased onto the tracks at its ends
            for p in P:
                if a < p[3] < b:
                    f, g = max(0, 1-(p[3]-a)/200), max(0, 1-(b-p[3])/200); f, g = (f/(f+g), g/(f+g)) if f+g > 1 else (f, g)
                    add(p[0]+u[0]*f+v[0]*g, p[1]+u[1]*f+v[1]*g, None)
        done, aside = -1, (0, 0)
        for a, b, c in whole:
            x, y = spot(c[0]); q = at(a); start = x-q[0], y-q[1]
            publish(done, a-1, aside, start); ride(c[0][1], c[0][2], c[0][2])
            for s, t in zip(c, c[1:]):
                if s[1] == t[1] and len(t) < 5: ride(s[1], s[2], t[2]); continue
                got, via = t[4] if len(t) > 4 else self.reach(s[1]), []; f = got[t[1]][2]
                while f >= 0: via.append(f); f = got[f][2]
                ride(s[1], s[2], self.E[s[1]][2])
                for f in reversed(via): ride(f, 0, self.E[f][2])
                ride(t[1], 0, t[2])
            q = at(b); x, y = spot(c[-1]); done, aside = b+1, (x-q[0], y-q[1])
        publish(done, P[-1][3]+1, aside, (0, 0))
        return out, sum(b-a for a, b, c in whole)

def keep_right(P, by):
    """Both directions share one published line, so move each to its own side of it: `by` metres, for all points or for each."""
    out = []
    for i, p in enumerate(P):
        a, b = P[max(0, i-1)], P[min(len(P)-1, i+1)]; u = [p[0]-a[0], p[1]-a[1]]; v = [b[0]-p[0], b[1]-p[1]]
        for w in (u, v):
            l = math.hypot(*w)
            if l: w[0] /= l; w[1] /= l
        if not any(u): u = v
        if not any(v): v = u
        nx, ny = u[1]+v[1], -u[0]-v[0]; l = math.hypot(nx, ny)
        if l < 0.4: nx, ny, l = u[1]*2, -u[0]*2, 2
        k = (by if isinstance(by, (int, float)) else by[i])*min(1.6, 2/l)/l; out.append((p[0]+nx*k, p[1]+ny*k, p[2], p[3]))
    return out
ASIDE = {'seabus': 9, 'wce': 2.2, 'exo': 2.2, 'go': 2.2, 'up': 2.2}  # metres; buses 2.4

def straighten(P, sid):
    """Some published rail lines run on past a station, back again, and only then onward. Take out what they repeat."""
    def way(i, step):  # which way the line goes over the next 5 m
        j = i
        while 0 <= j+step < len(P) and math.dist(P[i][:2], P[j][:2]) < 5: j += step
        l = math.dist(P[i][:2], P[j][:2]) or 1; return (P[j][0]-P[i][0])/l, (P[j][1]-P[i][1])/l
    def turns(i): u, v = way(i, -1), way(i, 1); return u[0]*v[0]+u[1]*v[1] > 0.85  # onward is back where it came from
    def before(q, i, far):  # nearest earlier place on the line: how far off, its metres
        best = (1e9, 0)
        for k in range(i, 0, -1):
            a, b = P[k-1], P[k]
            if P[i][3]-b[3] > far: break
            dx, dy = b[0]-a[0], b[1]-a[1]; u = min(1, max(0, ((q[0]-a[0])*dx+(q[1]-a[1])*dy)/((dx*dx+dy*dy) or 1)))
            best = min(best, (math.hypot(a[0]+dx*u-q[0], a[1]+dy*u-q[1]), a[3]+(b[3]-a[3])*u))
        return best
    i = 1; cut = 0
    while i < len(P)-1:
        if turns(i):
            j = i+1  # follow it back for as long as it retraces itself
            while j < len(P) and P[j][3]-P[i][3] < 1500 and before(P[j], i, 1600)[0] < 14 and not (P[j][3]-P[i][3] > 25 and j < len(P)-1 and turns(j)): j += 1
            if j < len(P)-1 and P[j][3]-P[i][3] < 1500:
                if before(P[j], i, 1600)[0] >= 14: j -= 1  # it left for good
                to = before(P[j], i, 1600)[1]; k = max(q for q in range(i+1) if P[q][3] <= max(0, to-1)); cut += P[j][3]-to
                rest = P[j:] if j > i else P[i+1:]; P = P[:k+1]+rest; i = max(1, k-2)
                d = P[k][3]
                for q in range(k+1, len(P)): d += math.dist(P[q-1][:2], P[q][:2]); P[q] = (*P[q][:3], d)
        i += 1
    if cut > 30: print(f'  {shape_kind[sid]} line {sid}: took out {cut:.0f} m travelled back and forth')
    return P

def passing(sids):
    """Line -> the points of its tracks used both ways on which the timetable has trains meet: in reality there are two tracks, but only one is mapped, or joined to the rest.
    What happens within 300 m of the ends of such a stretch does not count: times between stations are not exact, and a train may wait there."""
    spots = {s: {(round(p[0]), round(p[1])): p[3] for p in ways[s]} for s in sids}
    days, laid, runs, out = {a: {k for k, v in dates.items() if a in v} for a in wanted}, {}, defaultdict(list), defaultdict(set)
    for t in trips:
        sid, q = t['shape_id'], sorted(st[t['trip_id']])
        if sid not in spots or len(q) < 2: continue
        k = sid, tuple(a[1] for a in q)
        if k not in laid: laid[k] = snap(ways[sid], [xy(float(S[i]['stop_lat']), float(S[i]['stop_lon'])) for i in k[1]])
        runs[sid].append((days.get(t['service_id'], set()), [(d, x) for a, d in zip(q, laid[k]) for x in a[2:4]]))
    def inside(sid, a, b):  # on which days, from when until when each train is between metres a and b
        def at(run, m): (d, t), (e, u) = next((x for x in zip(run, run[1:]) if x[1][0] > m), (run[-1], run[-1])); return t+(u-t)*max(0, m-d)/((e-d) or 1)
        return [(on, at(run, a), at(run, b)) for on, run in runs[sid] if run[0][0] < b and run[-1][0] > a]
    for s in sids:
        for o in sids:
            if s >= o: continue
            shared = [(d, spots[o][k]) for k, d in spots[s].items() if k in spots[o]]; parts = []
            for d, e in shared:  # onward on one is back on the other
                if parts and d-parts[-1][-1][0] < 150 and 0 < parts[-1][-1][1]-e < 150: parts[-1].append((d, e))
                else: parts.append([(d, e)])
            for (a, f), *_, (b, e) in (p for p in parts if len(p) > 1 and p[-1][0]-p[0][0] > 600):
                back = inside(o, e+300, f-300)
                if not any(x < v and u < y and d & g for d, x, y in inside(s, a+300, b-300) for g, u, v in back): continue
                out[line[s]].update(p[:2] for p in ways[s] if a <= p[3] <= b); out[line[o]].update(p[:2] for p in ways[o] if e <= p[3] <= f)
                print(f'  {shape_kind[s]} lines {s} and {o}: trains meet on {b-a:.0f} m of the same track, drawn as two')
    return out

shp, shape_off, six = array.array('f'), [0], {}
tracks, matched, ways = {}, defaultdict(lambda: [0, 0]), {}
for sid, pts in raw.items():
    pts.sort(); P = []
    for _, la, lo, d in pts:
        x, y = xy(la, lo)
        if d is None: d = P[-1][3]+math.dist(P[-1][:2], (x, y)) if P else 0.0
        if P and d <= P[-1][3]: continue
        P.append((x, y, 0, d))
    if shape_kind[sid] in ('skytrain', 'metro', 'rem', 'subway', 'lrt', 'streetcar', 'wce', 'exo', 'go', 'up'): P = straighten(P, sid)
    if shape_kind[sid] in CFG['tagged']:
        tags = CFG['tagged'][shape_kind[sid]]; tracks[tags] = tracks.get(tags) or Tracks(tags)
        matched[shape_kind[sid]][1] += P[-1][3]; P, on = tracks[tags].follow(P); matched[shape_kind[sid]][0] += on
    ways[sid] = P
PAIRED = ('subway', 'metro', 'skytrain')  # always two tracks, even where only one line is mapped
line = {t['shape_id']: t['route_id'] for t in trips}; both = passing([sid for sid in ways if shape_kind[sid] in ('lrt', *PAIRED)])
for sid, P in ways.items():
    if shape_kind[sid] in CFG['tagged']:
        tags = CFG['tagged'][shape_kind[sid]]; two = [int(bool(shape_kind[sid] in PAIRED and p[4]) or any(math.dist(p[:2], q) < 21 for q in both.get(line[sid], ()))) for p in P]  # some shapes have a point more between two others
        if any(two):
            by = []
            for i, p in enumerate(P): w = [two[k] for k in range(max(0, i-12), min(len(P), i+13)) if abs(P[k][3]-p[3]) < 60]; by.append(1.9*sum(w)/len(w))
            P = keep_right(P, by)
        hs, H = [], []  # height every 15 m, then ramps: the average over about 200 m
        for a, b in zip(P, P[1:]):
            while len(hs)*15 <= b[3]:
                u = (len(hs)*15-a[3])/(b[3]-a[3]); h = b[2]
                if a[2] is None or h is None: d, h = near(tags, a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u); h = h if d < 45 else (hs[-1] if hs else 0)
                hs.append(min(h, 0) if shape_kind[sid] == 'streetcar' else min(h, -11) if shape_kind[sid] == 'metro' else h)  # road bridges are drawn at street level
        for i in range(len(hs)): w = hs[max(0, i-7):i+8]; H.append(sum(w)/len(w))
        P = [(p[0], p[1], H[min(len(H)-1, round(p[3]/15))], p[3]) for p in P]
    else: P = keep_right(simplify(P, 1.5), ASIDE.get(shape_kind[sid], 2.4))
    six[sid] = len(six); geo[sid] = P
    for q in P: shp.extend(q)
    shape_off.append(len(shp)//4)

# patterns (stop list along a shape) and timing profiles
stops, stix, pats, pix, profs, prix = [], {}, [], {}, [], {}
heads, hix, svcs, vix = [], {}, [], {}
def stop(i):
    if i not in stix:
        s = S[i]; x, y = xy(float(s['stop_lat']), float(s['stop_lon']))
        stix[i] = len(stops); stops.append([s['stop_name'], round(x, 1), round(y, 1), s.get('parent_station') or '', s.get('stop_code') or ''])
    return stix[i]
def idx(v, L, M):
    if v not in M: M[v] = len(L); L.append(v)
    return M[v]
snapped = {}
rows = []; fast = Counter(); dw = 0
for t in trips:
    q = sorted(st[t['trip_id']])
    if len(q) < 2: continue
    kind = shape_kind[t['shape_id']]
    if CITY == 'vancouver' and kind == 'wce':  # feed lists each station twice, once as a bus-style stop
        q = [a for i, a in enumerate(q) if not (i+1 < len(q) and q[i+1][4]-a[4] < 60)]
    dw += sum(a[2] != a[3] for a in q)
    key = (t['shape_id'], tuple(a[1] for a in q))
    if key not in snapped: snapped[key] = snap(geo[t['shape_id']], [stops[stop(a[1])][1:3] for a in q])
    d = snapped[key]; tm = [float(a[2]) for a in q]
    tm[0] = float(q[0][3])  # a trip starts when it leaves
    i = 0
    while i < len(q)-1:  # spread stops that share one minute
        j = i
        while j+1 < len(q) and tm[j+1] <= tm[i]: j += 1
        if j > i:  # up to the next time given, or at the end of a trip, within the minute given and at 30 km/h
            z = min(j+1, len(q)-1); end = tm[z] if z > j else tm[i]+min(59-tm[i]%60, (d[j]-d[i])/8)
            for k in range(i+1, j+1): tm[k] = tm[i]+(end-tm[i])*(d[k]-d[i])/max(1, d[z]-d[i])
        i = j+1
    for k in range(len(q)-1):
        if tm[k+1] > tm[k] and (d[k+1]-d[k])/(tm[k+1]-tm[k]) > 40: fast[kind] += 1
    b = q[0][3]
    p = idx((six[t['shape_id']], tuple(stop(a[1]) for a in q), tuple(round(x) for x in d)), pats, pix)
    f = idx((p, tuple(round(x-b) for x in tm)), profs, prix)
    rows.append((b, f, rix[t['route_id']], idx(t['trip_headsign'], heads, hix), idx(t['service_id'], svcs, vix), t['trip_id'], int(t.get('direction_id') or 0)))
rows.sort()

# binary: named little-endian sections
sec_ = {}; blob = bytearray()
def put(n, ty, v):
    while len(blob) % 4: blob.append(0)
    a = v if isinstance(v, array.array) else array.array(ty, v); sec_[n] = [ty, len(blob), len(a)]; blob.extend(a.tobytes())
put('shapes', 'f', shp); put('shapeOff', 'I', shape_off)
po = [0]; ps = []; pd = []
for s, q, d in pats: ps += q; pd += d; po.append(len(ps))
put('patShape', 'H', [q[0] for q in pats]); put('patOff', 'I', po); put('patStop', 'H', ps); put('patDist', 'I', pd)
fo = [0]; ft = []
for q, tt in profs: ft += tt; fo.append(len(ft))
put('profPat', 'H', [q[0] for q in profs]); put('profOff', 'I', fo); put('profTime', 'H', ft)
for n, ty, i in (('tStart', 'I', 0), ('tProf', 'I', 1), ('tRoute', 'H', 2), ('tHead', 'H', 3), ('tSvc', 'B' if len(svcs) < 256 else 'H', 4), ('tDir', 'B', 6)): put(n, ty, [r[i] for r in rows])
# Live feeds each number their own trips, so every extra agency's ids are moved to a range of their own.
# Durham's ids are text, so they are hashed. tools/live-proxy.js does the same with the live reports.
SHIFT = {'ion': 4_000_000_000, 'miway': 1_000_000_000, 'brampton': 1_100_000_000, 'hamilton': 1_200_000_000, 'durham': 1_500_000_000}
def live_id(tid):
    pre, _, i = tid.rpartition(':')
    if not pre: return int(i) if i.isdigit() else 0
    if pre not in SHIFT: return 0
    return SHIFT[pre] + (int(i) if i.isdigit() else zlib.crc32(i.encode()) & 0xFFFFFFF)
ids = [live_id(r[5]) for r in rows]
if len({i for i in ids if i}) < sum(1 for i in ids if i): print('  CLASHING LIVE IDS')
put('tId', 'I', ids)
open(f'public/data/{CITY}.bin', 'wb').write(blob)
par = {}
for s in stops:
    if s[3] and s[3] in S:
        q = S[s[3]]; x, y = xy(float(q['stop_lat']), float(q['stop_lon'])); par[s[3]] = [q['stop_name'], round(x, 1), round(y, 1)]
json.dump(dict(origin=[LON0, LAT0], sections=sec_, routes=routes, stops=stops, parents=par, heads=heads, dates={k: sorted(vix[a] for a in v if a in vix) for k, v in dates.items()}, eve={before.isoformat(): sorted(vix[a] for a in eve if a in vix)}, ends=ends, version=[i.get('feed_version') for i in info]),
          open(f'public/data/{CITY}.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(CITY, 'trips', len(rows), 'patterns', len(pats), 'profiles', len(profs), 'stops', len(stops), 'services', len(svcs), 'MB', round(len(blob)/1e6, 1))
print('  too fast (>144 km/h)', dict(fast), 'stops held', snap.held, 'dates', min(dates), max(dates), 'sooner', ends)
for k, (a, b) in matched.items(): print(f'  {k}: {a/max(b, 1):.1%} of {b/1000:.0f} km follows mapped tracks')
