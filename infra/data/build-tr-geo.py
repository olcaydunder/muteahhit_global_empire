#!/usr/bin/env python3
"""
Türkiye il → ilçe → mahalle/köy oyun verisini üretir: apps/api/data/tr-geo.json

Kaynaklar (lisanslarıyla):
  * İl/ilçe/mahalle/köy adları ve nüfusları: github.com/ubeydeozdmr/turkiye-api (MIT)
  * İlçe sınırları: geoBoundaries gbOpen TUR ADM1/ADM2 — OpenStreetMap katkıcıları (ODbL 1.0)
  * Göller/barajlar (parseller suya düşmesin): Natural Earth 10m lakes + lakes_europe (kamu malı)

Mahallelerin gerçek koordinatı kaynakta olmadığından konumlar oyun için türetilir:
mahalleler ilçe merkezi çevresinde, köyler ilçe sınırı içinde dağıtılır. Her nokta ilçe sınırının
(dolayısıyla karanın) içindedir. Kullanım: python3 build-tr-geo.py <turkiye-api/datasets/2025> <adm1.geojson> <adm2.geojson> <çıktı> [göl.geojson ...]
"""
import json, math, random, sys, unicodedata
from shapely.geometry import shape, Point, Polygon, MultiPolygon
from shapely.ops import polylabel
from shapely.prepared import prep

src, adm1p, adm2p, out = sys.argv[1:5]
from shapely.geometry import box
from shapely.ops import unary_union
_tr = box(25.5, 35.8, 45, 42.2)
_lakes = []
for lp in sys.argv[5:]:
    for f in json.load(open(lp))['features']:
        g = shape(f['geometry'])
        if g.intersects(_tr):
            _lakes.append(g.buffer(0.0015))
LAKES = unary_union(_lakes) if _lakes else None

def norm(s):
    s = s.replace('İ', 'i').replace('I', 'ı').lower()
    s = s.replace('(merkez)', '').replace(' merkez', '').strip()
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').replace('ı', 'i')
    return ''.join(c for c in s if c.isalnum())

provs = {p['id']: p for p in json.load(open(f'{src}/provinces.json'))}
dists = json.load(open(f'{src}/districts.json'))
neigh = json.load(open(f'{src}/neighborhoods.json'))
vill = json.load(open(f'{src}/villages.json'))
adm1 = [(f['properties']['shapeName'], shape(f['geometry'])) for f in json.load(open(adm1p))['features']]
adm2 = [(f['properties']['shapeName'], shape(f['geometry'])) for f in json.load(open(adm2p))['features']]

prov_by_norm = {norm(p['name']): pid for pid, p in provs.items()}
adm1_prov = []
for name, g in adm1:
    pid = prov_by_norm.get(norm(name))
    if pid is None:
        sys.exit(f'il eşleşmedi: {name}')
    adm1_prov.append((pid, prep(g), g))

def prov_of(g):
    pt = g.representative_point()
    for pid, pg, _ in adm1_prov:
        if pg.contains(pt):
            return pid
    best = max(adm1_prov, key=lambda t: t[2].intersection(g).area)
    return best[0]

# ilçe adı eşleme (il içinde)
dist_by_prov = {}
for d in dists:
    dist_by_prov.setdefault(d['provinceId'], {})[norm(d['name'])] = d

poly_of = {}
unmatched = []
for name, g in adm2:
    pid = prov_of(g)
    cand = dist_by_prov.get(pid, {})
    key = norm({'Imbros': 'Gökçeada', 'Prince Islands': 'Adalar', 'Karakeçeli': 'Karakeçili'}.get(name, name))
    d = cand.get(key)
    if d is None and (key == norm(provs[pid]['name']) or key == ''):
        d = cand.get('merkez')
    if d is None:
        # il adıyla aynı ilçe (ör. "Aksaray merkez" → "Merkez")
        if key.startswith(norm(provs[pid]['name'])):
            d = cand.get('merkez')
    if d is None:
        unmatched.append((provs[pid]['name'], name))
        continue
    poly_of[d['id']] = g if d['id'] not in poly_of else poly_of[d['id']].union(g)

missing = [(provs[d['provinceId']]['name'], d['name']) for d in dists if d['id'] not in poly_of]
print('eşleşmeyen sınır:', unmatched)
print('sınırı olmayan ilçe:', missing)

def largest(g):
    if isinstance(g, MultiPolygon):
        return max(g.geoms, key=lambda x: x.area)
    return g

mh_by_d = {}
for n in neigh:
    mh_by_d.setdefault(n['districtId'], []).append(('m', n))
for v in vill:
    mh_by_d.setdefault(v['districtId'], []).append(('k', v))

def r6(v):
    return round(v, 5)

result = {'source': 'turkiye-api (MIT) + geoBoundaries/OpenStreetMap (ODbL)', 'provinces': [], 'districts': []}
for pid, p in sorted(provs.items()):
    result['provinces'].append({'plate': pid, 'name': p['name'], 'lat': p['coordinates']['latitude'], 'lon': p['coordinates']['longitude'],
                                'coastal': p['isCoastal'], 'metro': p['isMetropolitan'], 'pop': p['population']})

for d in sorted(dists, key=lambda x: (x['provinceId'], x['name'])):
    g = poly_of.get(d['id'])
    p = provs[d['provinceId']]
    if g is None:
        continue
    main = largest(g)
    land = main.difference(LAKES) if LAKES is not None and main.intersects(LAKES) else main
    lat0 = main.centroid.y
    kx = math.cos(math.radians(lat0))
    m2deg = 1 / 111_320
    inner = land.buffer(-250 * m2deg)
    if inner.is_empty or inner.area < main.area * 0.2:
        inner = land.buffer(-80 * m2deg)
    if inner.is_empty:
        inner = land
    inner = largest(inner)
    pin = prep(inner)
    cpt = Point(p['coordinates']['longitude'], p['coordinates']['latitude'])
    if pin.contains(cpt):
        center = (cpt.x, cpt.y)
    else:
        lab = polylabel(inner, tolerance=0.002)
        center = (lab.x, lab.y)
    rnd = random.Random(d['id'])
    items = mh_by_d.get(d['id'], [])
    # Büyükşehirlerde eski köyler 2014'ten beri "mahalle"dir: az nüfuslu mahalleler kırsal ('r') sayılır, köy gibi dağıtılır
    lim = 1500 if p['isMetropolitan'] else 300
    def kind_of(k, n):
        return 'r' if k == 'm' and (n.get('population') or 0) < lim else k
    items = [(kind_of(k, n), n) for (k, n) in items]
    urban = sorted([x for x in items if x[0] == 'm'], key=lambda t: -(t[1].get('population') or 0))
    rural = [x for x in items if x[0] in ('k', 'r')]
    placed = []
    def ok(x, y, mind):
        for (px, py) in placed:
            dx = (x - px) * kx * 111_320
            dy = (y - py) * 111_320
            if dx * dx + dy * dy < mind * mind:
                return False
        return True
    # mahalleler: merkezden spiral (altıgen ızgara), 430 m aralık
    out_m = []
    spacing = 430
    ring = 0
    cand = []
    while len(cand) < len(urban) * 4 + 50 and ring < 60:
        if ring == 0:
            cand.append((0, 0))
        else:
            for k in range(6 * ring):
                a = 2 * math.pi * k / (6 * ring)
                cand.append((ring * spacing * math.cos(a), ring * spacing * math.sin(a)))
        ring += 1
    ci = 0
    for kind, n in urban:
        while ci < len(cand):
            dx, dy = cand[ci]; ci += 1
            x = center[0] + dx / (111_320 * kx); y = center[1] + dy / 111_320
            if pin.contains(Point(x, y)):
                placed.append((x, y)); out_m.append((kind, n, x, y)); break
        else:
            break
    # köyler: ilçe sınırı içinde rastgele, birbirinden en az 1,1 km
    minx, miny, maxx, maxy = inner.bounds
    for kind, n in rural:
        mind = 1100
        for t in range(900):
            x = rnd.uniform(minx, maxx); y = rnd.uniform(miny, maxy)
            if t and t % 300 == 0:
                mind *= 0.6
            if pin.contains(Point(x, y)) and ok(x, y, mind):
                placed.append((x, y)); out_m.append((kind, n, x, y)); break
    simp = main.simplify(0.004, preserve_topology=True)
    ring_pts = [[r6(yy), r6(xx)] for (xx, yy) in list(simp.exterior.coords)]
    result['districts'].append({
        'id': d['id'], 'plate': d['provinceId'], 'name': d['name'], 'pop': d.get('population') or 0, 'km2': (d.get('area') or {}).get('value') or 0,
        'center': [r6(center[1]), r6(center[0])], 'outline': ring_pts,
        'mh': [[n['id'], n['name'], kind, n.get('population') or 0, r6(y), r6(x)] for (kind, n, x, y) in out_m],
    })

# Her mahalle/köy noktasının en yakın komşusuna uzaklığı (m): parsel kümeleri birbirine binmesin
pts = [(d, i, m[4], m[5]) for d in result['districts'] for i, m in enumerate(d['mh'])]
cell = 0.02
grid = {}
for k, (_, _, la, lo) in enumerate(pts):
    grid.setdefault((int(la / cell), int(lo / cell)), []).append(k)
for k, (d, i, la, lo) in enumerate(pts):
    kx = math.cos(math.radians(la)) * 111_320
    best = 5000.0
    ci, cj = int(la / cell), int(lo / cell)
    for a in range(ci - 2, ci + 3):
        for b in range(cj - 2, cj + 3):
            for q in grid.get((a, b), []):
                if q == k:
                    continue
                dy = (pts[q][2] - la) * 111_320; dx = (pts[q][3] - lo) * kx
                best = min(best, math.hypot(dx, dy))
    d['mh'][i].append(int(best))

json.dump(result, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
tot = sum(len(d['mh']) for d in result['districts'])
print('il', len(result['provinces']), 'ilçe', len(result['districts']), 'mahalle+köy', tot, 'girdi', len(neigh) + len(vill))
