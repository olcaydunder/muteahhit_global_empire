import 'leaflet/dist/leaflet.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CITIES, COUNTRY, DISTRICTS, cityCenter, districtAnchor } from '@mge/domain';
import { get, post } from '../api';
import { Countdown, MoneyInput, STATUS_TR, Stat, m2, tl, useAction, useNow, usePoll } from '../ui';

const ZONING_TR: Record<string, string> = { konut: 'Konut', karma: 'Karma (konut + ticaret)', sanayi: 'Sanayi', park: 'Yeşil alan (kamu)', tarim: 'İmarsız tarım arazisi', mera: 'Mera (hazine)' };
export interface MapFocus { cityId: string; ilceId?: string | null; mahalleId?: string | null; parcelId?: string | null; seq: number }

const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* yok say */ } } };

/** Üzerinde eski yapı olan satılık parsel (kentsel dönüşüm): haritadaki binalar görünsün diye açık kiremit tonunda, hafif dolgulu çizilir. */
const isBuilt = (p: any) => Number(p.built_pct ?? 0) >= 0.08 && !p.owner_company_id && !p.lessee_id && p.owner_type !== 'hazine';
/** Parsel rengi: sahip/kiracı rengi, yoksa arazi niteliği. */
function fillOf(p: any) {
  if (p.owner_company_id) return p.owner_color;
  if (p.lessee_id) return p.lessee_color;
  if (p.zoning === 'park') return '#2e8b4a';
  if (p.zoning === 'orman') return '#1f6e3a';
  if (p.zoning === 'kamu') return '#8894a8';
  if (p.zoning === 'mera') return '#a7c97f';
  if (p.zoning === 'sanayi') return '#7a7466';
  if (p.zoning === 'tarim') return p.owner_type === 'hazine' ? '#8f74d6' : p.orchard ? '#3f8f3a' : '#d8b048';
  return '#1f9d6b';
}

export function MapView({ me, refresh, openProject, city, setCity, focus }: { me: any; refresh: () => void; openProject: (id: string) => void; city: string; setCity: (c: string) => void; focus?: MapFocus | null }) {
  const isTR = CITIES.find((c) => c.id === city)?.countryCode === 'TR';
  const [ilce, setIlce] = useState<string | null>(() => store.get(`mge.ilce.${city}`));
  const [mahalle, setMahalle] = useState<string | null>(() => store.get(`mge.mah.${city}`));
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<'hepsi' | 'satilik' | 'benim'>('hepsi');
  const [style, setStyle] = useState<'normal' | 'koyu'>(() => (store.get('mge.mapstyle') as any) || 'normal');
  const [zoom, setZoom] = useState(12);

  const legacy = usePoll(() => get(`/api/map/${city}`), 10000, [city]);
  const ilceler = usePoll(() => (isTR ? get(`/api/geo/il/${city}`) : Promise.resolve({ ilceler: [] })), 600000, [city]);
  const ilceInfo = usePoll(() => (ilce ? get(`/api/geo/ilce/${ilce}`) : Promise.resolve(null)), 60000, [ilce]);
  const mah = usePoll(() => (mahalle ? get(`/api/map/mahalle/${mahalle}`) : Promise.resolve(null)), 8000, [mahalle]);
  // Dünya parselleri: haritada dokunulan yerin hücresi açılır; son 9 hücre ekranda kalır ve düzenli yenilenir
  const [wcells, setWcells] = useState<string[]>([]);
  const [wparcels, setWparcels] = useState<Record<string, any[]>>({});
  const [winfo, setWinfo] = useState<any>(null);
  const [wbusy, setWbusy] = useState(false);
  const skipFly = useRef(false);
  const wpoll = usePoll(() => (wcells.length ? get(`/api/land/world/cells?ids=${wcells.join(',')}`) : Promise.resolve(null)), 12000, [wcells.join(',')]);
  useEffect(() => {
    if (!wpoll.data?.parcels) return;
    const by: Record<string, any[]> = {};
    for (const p of wpoll.data.parcels) (by[p.mahalle_id] ??= []).push(p);
    setWparcels((old) => ({ ...old, ...by }));
  }, [wpoll.data]);
  const openWorld = useRef<(lat: number, lon: number, z: number) => void>(() => {});
  openWorld.current = (lat, lon, z) => {
    if (z < 13) { setWinfo({ hint: 'Parselleri açmak için biraz daha yakınlaş, sonra haritaya dokun.' }); return; }
    if (wbusy) return;
    setWbusy(true);
    get(`/api/land/world?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`).then((r: any) => {
      setWinfo(r);
      setWparcels((old) => ({ ...old, [r.cell.id]: r.parcels }));
      setWcells((old) => [r.cell.id, ...old.filter((x) => x !== r.cell.id)].slice(0, 9));
      if (r.mahalle) { // Türkiye'de mahalle/köy kümesine dokunuldu: o mahallenin parsellerini aç
        if (r.cityId !== city) { store.set(`mge.ilce.${r.cityId}`, r.mahalle.ilceId); store.set(`mge.mah.${r.cityId}`, r.mahalle.id); setCity(r.cityId); }
        else { setIlce(r.mahalle.ilceId); setMahalle(r.mahalle.id); }
        setWinfo({ hint: `${r.mahalle.name} açıldı: bu yerleşimin parselleri gösteriliyor.` });
      } else if (r.cityId && r.cityId !== city) { // o ülkenin/ilin bağlamına geç ama haritayı yerinden oynatma
        store.set(`mge.ilce.${r.cityId}`, null); store.set(`mge.mah.${r.cityId}`, null);
        skipFly.current = true; setCity(r.cityId);
      }
    }).catch((e: any) => setWinfo({ hint: e?.message ?? 'Bu nokta açılamadı.' })).finally(() => setWbusy(false));
  };

  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const labelRef = useRef<L.LayerGroup | null>(null);
  const outlineRef = useRef<L.LayerGroup | null>(null);

  const cityDef = CITIES.find((c) => c.id === city)!;
  const branchCodes: string[] = (me.branches ?? []).map((b: any) => b.country_code);
  const locked = !branchCodes.includes(cityDef.countryCode);
  const legacyDistricts = useMemo(() => DISTRICTS.filter((d) => d.cityId === city), [city]);
  const parcels: any[] = useMemo(() => [...(legacy.data?.parcels ?? []), ...(mah.data?.parcels ?? []), ...wcells.flatMap((id) => wparcels[id] ?? [])], [legacy.data, mah.data, wcells, wparcels]);
  const mahalleler: any[] = ilceInfo.data?.mahalleler ?? [];

  // şehir değişince seçimleri o şehrin kayıtlı seçimine döndür
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setIlce(store.get(`mge.ilce.${city}`)); setMahalle(store.get(`mge.mah.${city}`)); setSel(null);
  }, [city]);
  useEffect(() => { store.set(`mge.ilce.${city}`, ilce); }, [ilce, city]);
  useEffect(() => { store.set(`mge.mah.${city}`, mahalle); }, [mahalle, city]);
  useEffect(() => { store.set('mge.mapstyle', style); }, [style]);

  // dışarıdan odak (Arazi ekranından "haritada göster")
  useEffect(() => {
    if (!focus || focus.cityId !== city) return;
    if (focus.ilceId !== undefined) setIlce(focus.ilceId ?? null);
    if (focus.mahalleId !== undefined) setMahalle(focus.mahalleId ?? null);
    if (focus.parcelId) setSel(focus.parcelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.seq]);

  // harita bir kez kurulur
  useEffect(() => {
    if (!boxRef.current || mapRef.current) return;
    const m = L.map(boxRef.current, { zoomControl: false, attributionControl: true, minZoom: 3, maxZoom: 19, worldCopyJump: true });
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    // OpenFreeMap: anahtarsız, kayıtsız, ticari kullanıma açık vektör harita (OpenStreetMap verisi)
    const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
    if (!webgl) L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıcıları' }).addTo(m);
    else import('@maplibre/maplibre-gl-leaflet').then(({ maplibreGL }) => { if (mapRef.current === m) maplibreGL({
      style: 'https://tiles.openfreemap.org/styles/liberty',
      attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · veri &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıcıları · sınırlar: geoBoundaries',
    } as any).addTo(m); }).catch(() => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap katkıcıları' }).addTo(m));
    outlineRef.current = L.layerGroup().addTo(m);
    layerRef.current = L.layerGroup().addTo(m);
    labelRef.current = L.layerGroup().addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => { setSel(null); openWorld.current(e.latlng.lat, e.latlng.lng, m.getZoom()); });
    m.on('zoomend', () => { setZoom(m.getZoom()); boxRef.current?.classList.toggle('far', m.getZoom() < 15); });
    mapRef.current = m;
    const c = cityCenter(city);
    if (c) m.setView(c, 12);
    return () => { m.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // görünüm: mahalle > ilçe > şehir
  const flewFor = useRef('');
  useEffect(() => {
    const m = mapRef.current; if (!m) return;
    const key = `${city}|${ilce}|${mahalle}`;
    if (flewFor.current === key) return;
    if (skipFly.current) { skipFly.current = false; flewFor.current = key; return; } // dünya dokunuşuyla şehir değişti: harita yerinde kalsın
    if (mahalle) {
      const mm = mahalleler.find((x) => x.id === mahalle) ?? mah.data?.mahalle;
      if (!mm) return; // liste gelince tekrar dener
      flewFor.current = key;
      m.setView([mm.lat, mm.lon], 16, { animate: false });
    } else if (ilce) {
      const il = ilceInfo.data?.ilce;
      if (!il?.center) return;
      flewFor.current = key;
      m.invalidateSize();
      if (il.outline?.length > 2) m.fitBounds(L.polygon(il.outline).getBounds(), { padding: [12, 12], animate: false });
      else m.setView(il.center, 12, { animate: false });
    } else {
      flewFor.current = key;
      const c = cityCenter(city);
      if (c) m.setView(c, 12, { animate: false });
    }
    setTimeout(() => m.invalidateSize(), 50);
  }, [city, ilce, mahalle, ilceInfo.data, mah.data, mahalleler]);

  const dim = (p: any) => (filter === 'satilik' && p.status !== 'listed') || (filter === 'benim' && p.owner_company_id !== me.company.id && p.lessee_id !== me.company.id);

  // ilçe sınırı ve mahalle noktaları
  useEffect(() => {
    const m = mapRef.current, ol = outlineRef.current, lab = labelRef.current;
    if (!m || !ol || !lab) return;
    ol.clearLayers(); lab.clearLayers();
    const il = ilceInfo.data?.ilce;
    if (il?.outline) L.polygon(il.outline, { color: '#f08a24', weight: 2, dashArray: '6 6', fill: false, interactive: false }).addTo(ol);
    if (ilce) {
      for (const x of mahalleler) {
        const on = x.id === mahalle;
        if (on) { // seçili mahalle: parselleri örtmesin diye yalnız kuzeyinde ad etiketi
          L.marker([x.lat + (x.kind === 'm' ? 140 : 75) / 111_320, x.lon], { icon: L.divIcon({ className: 'mlabel', html: `${x.name} ${x.kind === 'k' ? 'köyü' : 'mah.'}`, iconSize: [160, 20], iconAnchor: [80, 20] }), interactive: false }).addTo(lab);
          continue;
        }
        const cm = L.circleMarker([x.lat, x.lon], { radius: on ? 8 : x.kind === 'm' ? 5 : 4, color: on ? '#f08a24' : x.mine ? me.company.color : '#0e151d', weight: on ? 3 : 1.5, fillColor: x.kind === 'm' ? '#3b82c4' : x.kind === 'r' ? '#6aa84f' : '#c9a227', fillOpacity: 0.9 });
        cm.bindTooltip(`${x.name} ${x.kind === 'k' ? 'köyü' : 'mah.'}${x.mine ? ' ★' : ''}`, { permanent: zoom >= 14 || on, direction: 'top', className: 'mtip', offset: [0, -4] });
        cm.on('click', (e) => { L.DomEvent.stopPropagation(e); setMahalle(x.id); setSel(null); });
        cm.addTo(lab);
      }
    } else {
      for (const d of legacyDistricts) {
        const a = districtAnchor(d.id); if (!a) continue;
        const forSale = parcels.filter((p) => p.district_id === d.id && p.status === 'listed').length;
        const icon = L.divIcon({ className: 'dlabel', html: `<b>${d.name}</b><span>${tl(d.saleM2, true)}/m² · ${forSale} satılık</span>`, iconSize: [150, 36], iconAnchor: [75, 36] });
        L.marker([a[0] + 160 / 111_320, a[1]], { icon }).on('click', () => m.flyTo(a, 17, { duration: 0.8 })).addTo(lab);
      }
    }
  }, [ilceInfo.data, mahalle, ilce, zoom, legacyDistricts, parcels, me.company.color]);

  // parseller
  useEffect(() => {
    const lg = layerRef.current; if (!lg) return;
    lg.clearLayers();
    for (const p of parcels) {
      if (!Array.isArray(p.geom) || p.geom.length < 3) continue;
      if (ilce && !p.mahalle_id && filter !== 'benim') continue; // ilçe görünümünde hazır bölgeleri gizle
      const mine = p.owner_company_id === me.company.id || p.lessee_id === me.company.id;
      const shape = L.polygon(p.geom, {
        color: sel === p.id ? '#f08a24' : mine ? '#ffffff' : isBuilt(p) ? '#9a5b2e' : p.status === 'restricted' ? '#556' : '#0e151d', weight: sel === p.id ? 3 : mine ? 2 : 1,
        dashArray: p.lessee_id ? '5 4' : undefined,
        fillColor: isBuilt(p) ? '#d08a4a' : fillOf(p), fillOpacity: isBuilt(p) ? (dim(p) ? 0.08 : 0.2) : dim(p) ? 0.12 : p.owner_company_id || p.lessee_id ? 0.62 : p.status === 'restricted' ? 0.28 : 0.5, opacity: dim(p) ? 0.3 : 1,
      });
      shape.on('click', (e) => { L.DomEvent.stopPropagation(e); setSel(p.id); });
      const tip = p.status === 'listed' ? `${p.label ?? ''} · ${tl(p.asking_price, true)} · ${Math.round(Number(p.area_m2)).toLocaleString('tr-TR')} m²`
        : p.owner_name ? `${p.owner_name}${p.project_name ? ' · ' + p.project_name : ''}` : p.lessee_name ? `Kiracı: ${p.lessee_name}` : `${p.label ?? ''} · ${p.status === 'state' ? 'Hazine' : STATUS_TR[p.status] ?? ''}`;
      shape.bindTooltip(tip, { direction: 'top', className: 'ptip', opacity: 0.95 });
      shape.addTo(lg);
      const c = p.geom.reduce((a: number[], q: number[]) => [a[0] + q[0] / p.geom.length, a[1] + q[1] / p.geom.length], [0, 0]) as [number, number];
      const built = p.project_status === 'ready' || p.project_status === 'completed' ? Number(p.floors ?? 0) : 0;
      if (p.project_status === 'construction' || built > 0) {
        const html = p.project_status === 'construction' ? `<div class="bmark cons">🏗</div>` : `<div class="bmark" style="--c:${p.owner_color}"><i>${built} kat</i></div>`;
        L.marker(c, { icon: L.divIcon({ className: '', html, iconSize: [44, 26], iconAnchor: [22, 13] }), interactive: false }).addTo(lg);
      } else if (zoom >= 16 && (p.orchard || p.planting_crop)) {
        const em = p.planting_status === 'ready' ? '🧺' : p.planting_crop ? '🌱' : (p.label ?? '').split(' ')[0];
        L.marker(c, { icon: L.divIcon({ className: 'pemoji', html: em, iconSize: [22, 22], iconAnchor: [11, 11] }), interactive: false }).addTo(lg);
      }
    }
  }, [parcels, sel, filter, me.company.id, zoom, ilce]);

  const selParcel = parcels.find((p) => p.id === sel);
  const mahSel = mahalleler.find((x) => x.id === mahalle);
  const groups = useMemo(() => ({
    m: mahalleler.filter((x) => x.kind === 'm'), r: mahalleler.filter((x) => x.kind === 'r'), k: mahalleler.filter((x) => x.kind === 'k'),
  }), [mahalleler]);

  return (
    <div className="mapwrap">
      <div className="map-tools">
        <select className="citysel" value={city} onChange={(e) => setCity(e.target.value)} aria-label="İl / şehir">
          <optgroup label="🇹🇷 Türkiye — 81 il">
            {CITIES.filter((c) => c.countryCode === 'TR').sort((x, y) => x.name.localeCompare(y.name, 'tr')).map((c) => <option key={c.id} value={c.id}>{c.name}{branchCodes.includes('TR') ? '' : ' 🔒'}</option>)}
          </optgroup>
          <optgroup label="🌍 Dünya">
            {CITIES.filter((c) => c.countryCode !== 'TR' && COUNTRY[c.countryCode].core).map((c) => <option key={c.id} value={c.id}>{COUNTRY[c.countryCode].flag} {c.name}{branchCodes.includes(c.countryCode) ? '' : ' 🔒'}</option>)}
          </optgroup>
          <optgroup label="🗺 Diğer ülke ve bölgeler">
            {CITIES.filter((c) => !COUNTRY[c.countryCode].core).sort((x, y) => x.name.localeCompare(y.name, 'tr')).map((c) => <option key={c.id} value={c.id}>{COUNTRY[c.countryCode].flag} {c.name}{branchCodes.includes(c.countryCode) ? '' : ' 🔒'}</option>)}
          </optgroup>
        </select>
        {isTR && (
          <select className="citysel" value={ilce ?? ''} onChange={(e) => { setIlce(e.target.value || null); setMahalle(null); setSel(null); }} aria-label="İlçe">
            <option value="">Hazır gelişim bölgeleri</option>
            {(ilceler.data?.ilceler ?? []).map((i: any) => <option key={i.id} value={i.id}>{i.name} ({i.mahalleCount})</option>)}
          </select>
        )}
        {isTR && ilce && (
          <select className="citysel" value={mahalle ?? ''} onChange={(e) => { setMahalle(e.target.value || null); setSel(null); }} aria-label="Mahalle veya köy">
            <option value="">— mahalle / köy seç —</option>
            {groups.m.length > 0 && <optgroup label="🏙 Şehir mahalleleri">{groups.m.map((x: any) => <option key={x.id} value={x.id}>{x.mine ? '★ ' : ''}{x.name}</option>)}</optgroup>}
            {groups.r.length > 0 && <optgroup label="🌾 Kırsal mahalleler">{groups.r.map((x: any) => <option key={x.id} value={x.id}>{x.mine ? '★ ' : ''}{x.name}</option>)}</optgroup>}
            {groups.k.length > 0 && <optgroup label="🏡 Köyler">{groups.k.map((x: any) => <option key={x.id} value={x.id}>{x.mine ? '★ ' : ''}{x.name} köyü</option>)}</optgroup>}
          </select>
        )}
        <div className="seg">{(['hepsi', 'satilik', 'benim'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'hepsi' ? 'Hepsi' : f === 'satilik' ? 'Satılık' : 'Benim'}</button>)}</div>
        {!ilce && legacyDistricts.length > 0 && <div className="seg">{legacyDistricts.map((d) => <button key={d.id} onClick={() => { const a = districtAnchor(d.id); if (a) mapRef.current?.flyTo(a, 17, { duration: 0.8 }); }}>{d.name}</button>)}</div>}
        <div className="seg"><button className={style === 'normal' ? 'on' : ''} onClick={() => setStyle('normal')}>Gündüz</button><button className={style === 'koyu' ? 'on' : ''} onClick={() => setStyle('koyu')}>Gece</button></div>
        <div className="legend">
          <i style={{ background: '#1f9d6b' }} />İmarlı <i style={{ background: '#d8b048' }} />Tarla <i style={{ background: '#3f8f3a' }} />Bahçe <i style={{ background: '#8f74d6' }} />Hazine <i style={{ background: '#a7c97f' }} />Mera <i style={{ background: me.company.color }} />Senin
        </div>
      </div>
      <div className="map-and-panel">
        <div ref={boxRef} className={`map leaf ${style === 'koyu' ? 'night' : ''}`} />
        <div className={`worldchip ${wbusy ? 'busy' : ''}`} role="status" aria-live="polite">
          {wbusy ? '🌍 Bölge açılıyor…'
            : winfo?.hint ? `🌍 ${winfo.hint}`
            : winfo?.country ? <>{winfo.country.flag} <b>{winfo.country.name}</b> · {winfo.cell.note} · {winfo.cell.empty ? 'burada satılabilir parsel yok (kıyı, sınır ya da yerleşim içi)' : `${winfo.parcels.length} parsel`}{!winfo.country.hasBranch && <em> · 🔒 almak için bu ülkede şube gerekir</em>}</>
            : zoom >= 13 ? '🌍 Haritada herhangi bir karaya dokun: o bölgenin parselleri açılır' : '🌍 Dünyanın her yerinde arsa var: yakınlaş ve haritaya dokun'}
        </div>
        <aside className="rightpanel">
          {selParcel ? <ParcelPanel id={selParcel.id} me={me} locked={locked} onChange={() => { legacy.reload(); mah.reload(); ilceInfo.reload(); wpoll.reload(); refresh(); }} openProject={openProject} /> : (
            <div className="hint">
              {ilce && ilceInfo.data ? (
                <>
                  <h3>📍 {ilceInfo.data.ilce.name}{mahSel ? ` · ${mahSel.name} ${mahSel.kind === 'k' ? 'köyü' : 'mahallesi'}` : ''}</h3>
                  <p className="muted small">{ilceInfo.data.ilce.blurb}</p>
                  <div className="row2"><Stat label="Arsa (imarlı)" value={`${tl(ilceInfo.data.ilce.landM2, true)}/m²`} /><Stat label="Konut satış" value={`${tl(ilceInfo.data.ilce.saleM2, true)}/m²`} /></div>
                  {!mahalle && <p>Haritadaki noktalar mahalle ve köylerdir: <b style={{ color: '#3b82c4' }}>●</b> şehir mahallesi, <b style={{ color: '#6aa84f' }}>●</b> kırsal mahalle, <b style={{ color: '#c9a227' }}>●</b> köy. Birine dokun ya da yukarıdan seç; parselleri açılır.</p>}
                  {mahalle && mah.data && (
                    <>
                      <div className="row2"><Stat label="Parsel" value={mah.data.parcels.length} /><Stat label="Satılık" value={mah.data.parcels.filter((p: any) => p.status === 'listed').length} /></div>
                      <p className="muted small">Parsele dokun: niteliği (tarla, bahçe, hazine, imarlı arsa), toprak sınıfı, ağaçlar ve yapabileceğin işlemler (satın alma, kiralama, ekim, hasat, söküm, imar başvurusu) burada görünür.</p>
                    </>
                  )}
                </>
              ) : (
                <>
                  <h3>{COUNTRY[cityDef.countryCode].flag} {cityDef.name}</h3>
                  <p>{isTR ? 'Yukarıdan ilçe seç: gerçek ilçe sınırı ve tüm mahalle/köyler açılır. "Hazır gelişim bölgeleri" şehir merkezindeki imarlı hazır arsalardır.' : 'Gerçek şehir haritası. Semt adına dokun, haritada oraya uç; parsele dokun, bilgileri burada görünür.'}</p>
                  <div className="row2"><Stat label="Satılık parsel" value={parcels.filter((p) => p.status === 'listed').length} /><Stat label="Senin parselin" value={parcels.filter((p) => p.owner_company_id === me.company.id).length} /></div>
                </>
              )}
              {locked && <p className="warn">Bu ülkede işlem için şube gerekir: {COUNTRY[cityDef.countryCode].openRequirement.deliveredProjects} teslim, {COUNTRY[cityDef.countryCode].openRequirement.reputation} itibar. Ülkeler ekranından aç.</p>}
              <p className="muted small">İl, ilçe, mahalle ve köy adları gerçektir; parsel sınırları, fiyatlar ve tapu bilgileri oyun için üretilmiştir.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function ParcelPanel({ id, me, locked, onChange, openProject }: { id: string; me: any; locked: boolean; onChange: () => void; openProject: (id: string) => void }) {
  const { data, reload } = usePoll(() => get(`/api/parcels/${id}`), 4000, [id]);
  const { busy, run } = useAction();
  const [offer, setOffer] = useState(0);
  const [counter, setCounter] = useState<number | null>(null);
  const [target, setTarget] = useState<'konut' | 'sanayi'>('konut');
  const [tab, setTab] = useState<'bilgi' | 'islem' | 'basvuru'>('bilgi');
  useEffect(() => { setCounter(null); setTab('bilgi'); }, [id]);
  useEffect(() => { if (data?.parcel) setOffer(Math.round(Number(data.parcel.asking_price) * 0.9 / 100000) * 100000); }, [data?.parcel?.id]);
  const now = useNow(1000);
  if (!data) return <div className="ppanel"><p className="muted">Parsel yükleniyor…</p></div>;
  const p = data.parcel;
  const o = data.options;
  const area = Number(p.area_m2);
  const done = (r: any) => { if (r) { reload(); onChange(); } return r; };
  const pendingApps = data.applications.filter((a: any) => a.status === 'pending');
  return (
    <div className="ppanel">
      <header><b>{p.label}</b><span className={`pill ${p.status}`}>{p.status === 'state' ? (p.lessee_name ? 'Kirada' : 'Hazine') : STATUS_TR[p.status]}</span></header>
      <small className="muted">{[p.mahalle_name && `${p.mahalle_name}${data.mahalle?.kind === 'k' ? ' köyü' : ' mah.'}`, p.district_name].filter(Boolean).join(', ')} · {p.no}</small>
      <div className="seg small">
        <button className={tab === 'bilgi' ? 'on' : ''} onClick={() => setTab('bilgi')}>Bilgi</button>
        <button className={tab === 'islem' ? 'on' : ''} onClick={() => setTab('islem')}>İşlemler</button>
        <button className={tab === 'basvuru' ? 'on' : ''} onClick={() => setTab('basvuru')}>Başvurular{pendingApps.length ? ` (${pendingApps.length})` : ''}</button>
      </div>

      {tab === 'bilgi' && (
        <>
          <div className="facts">
            <div><span>Alan</span><b>{m2(area)}{p.dop_pct ? ` (DOP %${Math.round(Number(p.dop_pct) * 100)} düşüldü)` : ''}</b></div>
            <div><span>Nitelik</span><b>{ZONING_TR[p.zoning] ?? p.zoning}</b></div>
            {['konut', 'karma', 'sanayi'].includes(p.zoning) && <>
              <div><span>KAKS / TAKS</span><b>{Number(p.kaks).toFixed(2)} / {Number(p.taks).toFixed(2)}</b></div>
              <div><span>En fazla kat</span><b>{p.max_floors}</b></div>
              <div><span>Emsal alanı</span><b>{m2(area * Number(p.kaks))}</b></div>
              <div><span>Cephe × derinlik</span><b>{Number(p.frontage_m)} × {Number(p.depth_m)} m</b></div>
            </>}
            {p.zoning === 'tarim' || p.zoning === 'mera' ? <>
              <div><span>Toprak</span><b>{data.soilName}</b></div>
              <div><span>Sulama</span><b>{p.irrigated ? '💧 Sulu' : 'Kuru (yağışa bağlı)'}</b></div>
              <div><span>Dekar</span><b>{(area / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} da</b></div>
              <div><span>Tarımsal değer</span><b>{tl(data.agriValue, true)}</b></div>
            </> : null}
            <div><span>Eğim</span><b>%{p.slope}</b></div>
            <div><span>Konum</span><b>{p.transit}{p.corner ? ' · köşe' : ''}</b></div>
            <div><span>Sahibi</span><b>{p.owner_name ?? (p.owner_type === 'hazine' ? 'Hazine (devlet)' : p.status === 'restricted' ? 'Yerel malik (satmıyor)' : 'Satıcı')}</b></div>
            {p.lessee_name && <div><span>Kiracı</span><b>{p.lessee_name}</b></div>}
          </div>
          {data.orchard && (
            <div className="landbox">
              <b>{data.orchard.emoji} {data.orchard.name}</b>
              <div className="facts">
                <div><span>Ağaç / ocak</span><b>{data.orchard.trees.toLocaleString('tr-TR')} {data.orchard.unit}</b></div>
                <div><span>Yaş</span><b>{data.orchard.ageSeasons}. sezon {data.orchard.ageSeasons < data.orchard.first ? '(henüz meyve yok)' : data.orchard.ageSeasons < data.orchard.mature ? '(gelişiyor)' : '(tam verim)'}</b></div>
                <div><span>Sezonluk hasat</span><b>{data.orchard.preview.qty.toLocaleString('tr-TR')} ton ≈ {tl(data.orchard.preview.value, true)}</b></div>
                <div><span>Bakım + işçilik</span><b>{tl(data.orchard.preview.cost, true)}</b></div>
              </div>
              {data.orchard.protectedTree && <p className="muted small">Zeytinlikler kanunla korunur: söküm izni çok nadir çıkar, imar için önce sökülmesi gerekir.</p>}
            </div>
          )}
          {data.protectedSoil && p.zoning === 'tarim' && <p className="warn small">I–II. sınıf mutlak tarım arazisi: imar başvurusu Toprak Koruma Kurulu'ndan döner.</p>}
          {data.zonedValueKonut && <p className="muted small">İmar çıkarsa (DOP sonrası) tahmini arsa değeri: <b>{tl(data.zonedValueKonut, true)}</b></p>}
          {p.owner_company_id === me.company.id && p.project_id && <button className="wide" onClick={() => openProject(p.project_id)}>Projeye git: {p.project_name}</button>}
          {p.status === 'listed' && <button className="primary wide" onClick={() => setTab('islem')}>Satın al / pazarlık →</button>}
        </>
      )}

      {tab === 'islem' && (
        <div className="actions">
          {p.status === 'listed' && (
            <div className="buybox">
              <Stat label="Satış fiyatı" value={tl(p.asking_price)} sub={`${tl(Number(p.asking_price) / area)}/m²`} />
              {locked ? <p className="warn">Bu ülke kilitli: önce Ülkeler ekranından şube açmalısın.</p> : (
                <>
                  <button className="primary wide" disabled={!!busy || me.kpi.cash < Number(p.asking_price)} onClick={() => run('buy', () => post(`/api/parcels/${p.id}/buy`, {}, true), 'Arsa satın alındı').then(done)}>
                    {me.kpi.cash < Number(p.asking_price) ? 'Nakit yetersiz' : 'Hemen satın al'}
                  </button>
                  <MoneyInput label="Pazarlık teklifin" value={offer} onChange={setOffer} step={10000} />
                  <button className="wide" disabled={!!busy} onClick={() => run('offer', () => post<any>(`/api/parcels/${p.id}/offer`, { amount: offer }), (r) => r.outcome === 'accepted' ? 'Satıcı kabul etti, arsa senin' : r.message).then((r: any) => { if (!r) return; if (r.outcome === 'countered') setCounter(r.counter); if (r.outcome === 'accepted') done(r); })}>Teklif ver</button>
                  {counter && (
                    <div className="counter">
                      <span>Satıcının karşı teklifi: <b>{tl(counter)}</b></span>
                      <button className="primary" disabled={!!busy} onClick={() => run('acc', () => post(`/api/parcels/${p.id}/accept-counter`, { counter }), 'Arsa satın alındı').then(done)}>Kabul et</button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          {p.base_price != null && Number(p.base_price) !== Number(p.asking_price) && p.status === 'listed' && (
            <p className={`small ${Number(p.asking_price) > Number(p.base_price) ? 'warn' : 'ok'}`}>📰 Haber etkisi: bu bölgede arsa fiyatları şu an {Number(p.asking_price) > Number(p.base_price) ? 'yükseldi' : 'düştü'} (%{Math.abs(Math.round((Number(p.asking_price) / Number(p.base_price) - 1) * 100))}). Ayrıntı Haberler ekranında.</p>
          )}
          {isBuilt(p) && p.status === 'listed' && <p className="muted small">🏚 Üzerinde eski yapı var (yaklaşık %{Math.round(Number(p.built_pct) * 100)} yapılı). Fiyata tahliye ve yıkım dâhildir; satın alınca boş arsa gibi kullanırsın (kentsel dönüşüm).</p>}
          {p.owner_type === 'hazine' && !p.owner_company_id && p.zoning !== 'tarim' && <p className="muted">{p.zoning === 'mera' ? 'Mera' : p.zoning === 'orman' ? 'Orman' : p.zoning === 'park' ? 'Park' : `Kamu alanı (${p.transit})`} devletindir: satılmaz ve yapılaşmaya kapalıdır, ama işletme hakkı devletten kiralanır.</p>}

          <p className="muted small mono">Parsel kimliği: {p.id}</p>
          {o.kiralama && (
            <div className="landbox">
              <b>{o.kiralama.use ? `${o.kiralama.use.emoji} Devletten kirala: ${o.kiralama.use.name}` : '📜 Hazine arazisini kirala'}</b>
              {o.kiralama.use
                ? <p className="muted small">{o.kiralama.use.info} Sezonluk (30 dk) kira <b>{tl(o.kiralama.rent)}</b>; sezon getirisi <b>{o.kiralama.use.odun > 0 ? `${o.kiralama.use.odun.toLocaleString('tr-TR')} ton odun` : tl(o.kiralama.use.income)}</b>. İşletme kiraların: {o.kiralama.use.count}/{o.kiralama.use.max}.</p>
                : <p className="muted small">Milli Emlak'a başvurursun; onaylanırsa her sezon (30 dk) <b>{tl(o.kiralama.rent)}</b> kira ödersin, ekim ve hasat senin olur. Kiralıkta kalıcı ağaç dikilemez, imar yapılamaz.</p>}
              {o.kiralama.why && <p className="warn small">{o.kiralama.why}</p>}
              <button className="primary wide" disabled={!!busy || !o.kiralama.can || locked} onClick={() => run('kira', () => post(`/api/parcels/${p.id}/apply`, { kind: 'kiralama' }), 'Kiralama başvurusu yapıldı').then((r) => { done(r); if (r) setTab('basvuru'); })}>Kiralama başvurusu ({tl(o.kiralama.fee)} harç · ~{Math.round(o.kiralama.seconds)} sn)</button>
            </div>
          )}
          {data.lessee && data.lease && (
            <div className="landbox">
              <b>📜 Kira sözleşmen</b>
              <p className="small">Sezonluk kira {tl(data.lease.rent_per_season)} · {data.lease.seasons_paid}. sezon ödendi · sonraki tahsilat <Countdown to={data.lease.next_rent_at} /></p>
              {data.leaseUse && <p className="small">{data.leaseUse.emoji} {data.leaseUse.name}: her sezon sonunda <b>{data.leaseUse.odun > 0 ? `${data.leaseUse.odun.toLocaleString('tr-TR')} ton odun depona` : `${tl(data.leaseUse.income)} gelir kasaya`}</b> girer.</p>}
              <button className="wide danger" disabled={!!busy} onClick={() => confirm('Kira sözleşmesi feshedilsin mi? Ekili ürün kaybolur.') && run('fesih', () => post(`/api/parcels/${p.id}/end-lease`), 'Kira sözleşmesi feshedildi').then(done)}>Sözleşmeyi feshet</button>
            </div>
          )}

          {data.planting && (
            <div className="landbox">
              <b>{data.planting.emoji} {data.planting.cropName} ekili</b>
              {new Date(data.planting.ready_at).getTime() > now
                ? <p className="small">Yetişmesine <b><Countdown to={data.planting.ready_at} /></b> · beklenen {data.planting.estimate[0]}–{data.planting.estimate[1]} ton</p>
                : <p className="small ok">Ürün yetişti, hasada hazır!</p>}
              <button className="primary wide" disabled={!!busy || new Date(data.planting.ready_at).getTime() > now} onClick={() => run('hasat', () => post<any>(`/api/parcels/${p.id}/harvest`), (r) => `${r.crop} hasadı: ${r.qty} ton stoğa girdi (Sanayi → Dünya pazarı'nda satabilirsin)`).then(done)}>🧺 Hasat et</button>
            </div>
          )}
          {data.orchard && data.mine && (
            <div className="landbox">
              <b>{data.orchard.emoji} Bahçe hasadı</b>
              <p className="small">{data.orchard.ageSeasons < data.orchard.first ? `İlk meyve ${data.orchard.first}. sezonda.` : 'Her sezon (30 dk) bir kez hasat edilir.'} Sonraki hasat: <b><Countdown to={data.orchard.nextHarvestAt} done="hazır" /></b></p>
              <button className="primary wide" disabled={!!busy || (data.orchard.nextHarvestAt && new Date(data.orchard.nextHarvestAt).getTime() > now)} onClick={() => run('hasat', () => post<any>(`/api/parcels/${p.id}/harvest`), (r) => `${r.crop}: ${r.qty} ton stoğa girdi`).then(done)}>🧺 Hasat et (bakım {tl(data.orchard.preview.cost, true)})</button>
            </div>
          )}
          {o.ekim && (
            <div className="landbox">
              <b>🌱 Tarla ekimi</b>
              <p className="muted small">Ürün 20 dakikada yetişir. Yöresel ürünler (⭐) tam verim verir; çeltik ve domates sulu arazi ister. Hasat stoğa girer, Dünya pazarında satılır ya da fabrikanda işlenir.</p>
              <div className="croplist">
                {o.ekim.fields.map((f: any) => (
                  <button key={f.id} disabled={!!busy || !f.allowed || me.kpi.cash < f.cost} onClick={() => run('ek', () => post(`/api/parcels/${p.id}/plant`, { crop: f.id }), `${f.name} ekildi`).then(done)} title={f.allowed ? '' : 'Sulu arazi gerekir'}>
                    <span>{f.emoji} {f.name}{f.regional ? ' ⭐' : ''}</span><small>gider {tl(f.cost, true)} · ~{f.qty} t ≈ {tl(f.value, true)}</small>
                  </button>
                ))}
              </div>
            </div>
          )}
          {o.fidan && (
            <details className="landbox">
              <summary><b>🌳 Fidan dik (kalıcı bahçe kur)</b></summary>
              <p className="muted small">Fidan bedeli ve dikim işçiliği arazi yatırımı olarak yazılır. Ağaçlar birkaç sezon sonra meyve verir; tam verime ulaşınca her sezon hasat edilir.</p>
              <div className="croplist">
                {o.fidan.orchards.map((x: any) => (
                  <button key={x.id} disabled={!!busy || me.kpi.cash < x.cost} onClick={() => run('fidan', () => post(`/api/parcels/${p.id}/orchard`, { orchard: x.id }), `${x.name} kuruldu`).then(done)}>
                    <span>{x.emoji} {x.name}{x.regional ? ' ⭐' : ''}</span><small>{x.trees} {x.unit} · {tl(x.cost, true)} · ilk ürün {x.first}. sezon · tam verimde ~{tl(x.matureValue, true)}/sezon</small>
                  </button>
                ))}
              </div>
            </details>
          )}
          {o.soku && (
            <div className="landbox">
              <b>🪓 Ağaç sökümü izni</b>
              <p className="muted small">Tarım ve Orman İl Müdürlüğü yerinde inceler{o.soku.protectedTree ? '; zeytinlikte izin çok nadir çıkar' : ''}. Onaylanırsa ağaçlar sökülür, ~{o.soku.wood} ton odun stoğa girer, arazi boş tarlaya döner.</p>
              <button className="wide" disabled={!!busy || !o.soku.can} onClick={() => run('soku', () => post(`/api/parcels/${p.id}/apply`, { kind: 'soku' }), 'Söküm başvurusu yapıldı').then((r) => { done(r); if (r) setTab('basvuru'); })}>Söküm başvurusu ({tl(o.soku.fee, true)} · ~{Math.round(o.soku.seconds)} sn)</button>
            </div>
          )}
          {o.imar && (
            <div className="landbox">
              <b>📐 İmar planı değişikliği</b>
              <p className="muted small">Belediyeye başvurursun: evrak → kurum görüşleri → meclis kararı → askı (itiraz) → kesinleşme. Onaylanırsa arazinin %{Math.round(o.imar.dop[0] * 100)}–{Math.round(o.imar.dop[1] * 100)}'i (DOP) yol, park ve okul için kamuya terk edilir; kalan parsel imarlı arsa olur.</p>
              <div className="seg small"><button className={target === 'konut' ? 'on' : ''} onClick={() => setTarget('konut')}>Konut</button><button className={target === 'sanayi' ? 'on' : ''} onClick={() => setTarget('sanayi')}>Sanayi</button></div>
              <div className="facts">
                <div><span>Harç + plan bedeli</span><b>{tl(o.imar.fee, true)}</b></div>
                <div><span>Onay şansı</span><b className={o.imar.chance >= 0.5 ? 'ok' : 'bad'}>%{Math.round(o.imar.chance * 100)}</b></div>
                <div><span>İmarlı değer (tahmini)</span><b>{tl(target === 'konut' ? o.imar.valueKonut : o.imar.valueSanayi, true)}</b></div>
                <div><span>Süre</span><b>~{Math.round(o.imar.seconds / 60 * 10) / 10} dk</b></div>
              </div>
              {o.imar.protectedSoil && <p className="warn small">Mutlak tarım arazisi: kurum görüşünde reddedilir.</p>}
              {o.imar.why && <p className="warn small">{o.imar.why}</p>}
              <button className="primary wide" disabled={!!busy || !o.imar.can || me.kpi.cash < o.imar.fee} onClick={() => run('imar', () => post(`/api/parcels/${p.id}/apply`, { kind: 'imar', target }), 'İmar başvurusu belediyeye verildi').then((r) => { done(r); if (r) setTab('basvuru'); })}>İmar başvurusu yap</button>
              <p className="muted small">Reddedilirse harç ve plan bedeli geri alınmaz. Şehre yakın mahallelerde ve itibarın yüksekse şans artar.</p>
            </div>
          )}
          {data.mine && p.status === 'owned' && ['konut', 'karma'].includes(p.zoning) && !p.project_id && (
            <button className="primary wide" disabled={!!busy} onClick={() => run('proj', () => post<any>('/api/projects', { parcelId: p.id }), 'Proje oluşturuldu').then((r: any) => { if (r) { onChange(); openProject(r.id); } })}>🏗 Bu arsada proje başlat</button>
          )}
          {data.mine && p.zoning === 'sanayi' && <p className="muted small">Sanayi parseli: Sanayi ekranından bu parsele fabrika kurabilirsin.</p>}
          {!o.kiralama && !o.ekim && !o.fidan && !o.soku && !o.imar && !data.planting && !(data.orchard && data.mine) && !data.lessee && p.status !== 'listed' && !(data.mine && ['konut', 'karma', 'sanayi'].includes(p.zoning)) && !['mera', 'park', 'orman', 'kamu', 'restricted'].includes(p.zoning) && p.status !== 'restricted' && <p className="muted">Bu parselde şu an yapabileceğin bir işlem yok.</p>}
        </div>
      )}

      {tab === 'basvuru' && (
        <div className="apps">
          {data.applications.length === 0 && <p className="muted">Bu parsel için başvurun yok. İşlemler sekmesinden imar, söküm veya kiralama başvurusu yapabilirsin.</p>}
          {data.applications.map((a: any) => <ApplicationCard key={a.id} a={a} onCancel={() => run('iptal', () => post(`/api/land/applications/${a.id}/cancel`), 'Başvuru geri çekildi').then(done)} busy={!!busy} />)}
        </div>
      )}
    </div>
  );
}

export function ApplicationCard({ a, onCancel, busy, title }: { a: any; onCancel?: () => void; busy?: boolean; title?: string }) {
  const hist: any[] = (a.history ?? []).filter((h: any) => h.stage >= 0);
  return (
    <div className={`appcard ${a.status}`}>
      <header><b>{a.emoji} {title ?? a.name}</b><span className={`pill ${a.status === 'approved' ? 'listed' : a.status === 'pending' ? 'construction' : ''}`}>{a.status === 'pending' ? 'Sürüyor' : a.status === 'approved' ? 'Onaylandı' : a.status === 'rejected' ? 'Reddedildi' : 'Geri çekildi'}</span></header>
      <ol className="stages">
        {a.stages.map((s: any, i: number) => {
          const h = hist.find((x) => x.stage === i);
          const cur = a.status === 'pending' && a.stage === i;
          const st = h ? (h.ok ? 'ok' : 'bad') : cur ? 'cur' : 'wait';
          return (
            <li key={i} className={st} title={s.info}>
              <i>{st === 'ok' ? '✓' : st === 'bad' ? '✗' : st === 'cur' ? '⏳' : '○'}</i>
              <span>{s.name}{cur ? <> · <Countdown to={a.next_at} done="değerlendiriliyor" /></> : null}</span>
            </li>
          );
        })}
      </ol>
      {a.reason && <p className={a.status === 'rejected' ? 'warn small' : 'muted small'}>{a.reason}</p>}
      <small className="muted">Ödenen harç: {tl(a.fee, true)}{a.params?.target ? ` · hedef: ${a.params.target === 'sanayi' ? 'sanayi' : 'konut'}` : ''}{a.params?.rent ? ` · kira ${tl(a.params.rent, true)}/sezon` : ''}</small>
      {a.status === 'pending' && onCancel && <button className="ghost small" disabled={busy} onClick={() => confirm('Başvuru geri çekilsin mi? Harç iade edilmez.') && onCancel()}>Başvuruyu geri çek</button>}
    </div>
  );
}
