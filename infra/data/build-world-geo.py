#!/usr/bin/env python3
"""Dünya kara/ülke sınırları, göller ve yerleşimler → apps/api/data/world-geo.json + packages/domain/src/worldcountries.ts
Kaynak: Natural Earth 1:10m (kamu malı) — admin_0_countries, lakes, populated_places (github.com/nvkelso/natural-earth-vector).
Kullanım: python3 -I infra/data/build-world-geo.py <NE geojson klasörü>
Koordinatlar 0,001° (≈110 m) hassasiyetle tam sayıya çevrilir ve fark (delta) kodlamasıyla saklanır: [x0,y0,dx,dy,...] (x=lon×1000, y=lat×1000)."""
import json, sys, os
src = sys.argv[1]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
Q = 1000

def ring(coords):
    pts = []
    for lon, lat in coords:
        p = (round(lon * Q), round(lat * Q))
        if not pts or pts[-1] != p: pts.append(p)
    if len(pts) > 1 and pts[0] == pts[-1]: pts.pop()
    if len(pts) < 3: return None
    out = [pts[0][0], pts[0][1]]
    for a, b in zip(pts, pts[1:]): out += [b[0] - a[0], b[1] - a[1]]
    return out

def polys(geom):
    P = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    res = []
    for poly in P:
        rs = [ring(r) for r in poly]
        if rs[0] is None: continue
        xs = [c[0] for c in poly[0]]; ys = [c[1] for c in poly[0]]
        res.append({'b': [round(min(xs), 3), round(min(ys), 3), round(max(xs), 3), round(max(ys), 3)], 'r': [r for r in rs if r]})
    return res

CONT = {'Africa': 'Afrika', 'Asia': 'Asya', 'Europe': 'Avrupa', 'North America': 'Amerika', 'South America': 'Amerika', 'Oceania': 'Okyanusya', 'Seven seas (open ocean)': 'Okyanusya'}
countries, rows, seen = [], [], {}
for f in json.load(open(os.path.join(src, 'ne_10m_admin_0_countries.geojson')))['features']:
    p = f['properties']
    code = p.get('ISO_A2_EH') or p.get('ISO_A2')
    if not code or code == '-99' or code == 'AQ' or len(code) != 2: continue
    ps = polys(f['geometry'])
    if not ps: continue
    if code in seen:  # aynı koda bağlı parçalar (bağımlı bölgeler) birleştirilir
        seen[code]['p'] += ps; continue
    c = {'c': code, 'p': ps}
    seen[code] = c; countries.append(c)
    pop = max(1, p.get('POP_EST') or 1); gdp = p.get('GDP_MD') or 0
    rows.append([code, p.get('NAME_TR') or p['NAME'], CONT.get(p.get('CONTINENT'), 'Diğer'), round(p.get('LABEL_Y') or 0, 2), round(p.get('LABEL_X') or 0, 2), round(gdp * 1e6 / pop), int(pop)])

lakes = []
for f in json.load(open(os.path.join(src, 'ne_10m_lakes.geojson')))['features']:
    if f['geometry']: lakes += polys(f['geometry'])

places, capital, biggest = [], {}, {}
for f in json.load(open(os.path.join(src, 'ne_10m_populated_places.geojson')))['features']:
    p = f['properties']
    lon, lat = f['geometry']['coordinates'][:2]
    name = p.get('NAME_TR') or p.get('NAME') or p.get('NAMEASCII')
    pop = int(p.get('POP_MAX') or 0)
    iso = p.get('ISO_A2') or ''
    cap = 1 if str(p.get('FEATURECLA', '')).startswith('Admin-0 capital') else 0
    if not name: continue
    places.append([name, round(lat, 3), round(lon, 3), pop, iso, cap])
    if cap and iso not in capital: capital[iso] = name
    if iso not in biggest or pop > biggest[iso][1]: biggest[iso] = (name, pop)
for r in rows: r.append(capital.get(r[0]) or (biggest.get(r[0]) or (r[1], 0))[0])
rows.sort(key=lambda r: r[1])

out = os.path.join(ROOT, 'apps/api/data/world-geo.json')
json.dump({'q': Q, 'source': 'Natural Earth 1:10m (public domain)', 'countries': countries, 'lakes': lakes, 'places': places}, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
ts = os.path.join(ROOT, 'packages/domain/src/worldcountries.ts')
with open(ts, 'w') as fh:
    fh.write('/** Otomatik üretildi: infra/data/build-world-geo.py (Natural Earth 1:10m, kamu malı). Elle düzenleme.\n')
    fh.write(' *  [kod, Türkçe ad, kıta, etiket enlemi, etiket boylamı, kişi başı GSYH (USD, yaklaşık), nüfus, başkent/merkez] */\n')
    fh.write('export type WorldCountryRow = [string, string, string, number, number, number, number, string];\n')
    fh.write('export const WORLD_COUNTRY_ROWS: WorldCountryRow[] = [\n')
    for r in rows: fh.write('  ' + json.dumps(r, ensure_ascii=False) + ',\n')
    fh.write('];\n')
print(len(countries), 'ülke/bölge', len(lakes), 'göl', len(places), 'yerleşim', os.path.getsize(out), 'bayt')
print([r for r in rows if r[0] in ('TR', 'FR', 'NO', 'US', 'GL', 'XK')])
