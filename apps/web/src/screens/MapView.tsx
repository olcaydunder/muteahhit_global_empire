import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CITIES, COUNTRY, DISTRICTS, cityCenter, districtAnchor, parcelPolygon } from '@mge/domain';
import { get, post } from '../api';
import { MoneyInput, STATUS_TR, Stat, m2, tl, useAction, usePoll } from '../ui';

const ZONING_TR: Record<string, string> = { konut: 'Konut', karma: 'Karma (konut + ticaret)', sanayi: 'Sanayi', park: 'Yeşil alan' };

export function MapView({ me, refresh, openProject, city, setCity }: { me: any; refresh: () => void; openProject: (id: string) => void; city: string; setCity: (c: string) => void }) {
  const { data, reload } = usePoll(() => get(`/api/map/${city}`), 8000, [city]);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<'hepsi' | 'satilik' | 'benim'>('hepsi');
  const [style, setStyle] = useState<'normal' | 'koyu'>(() => { try { return (localStorage.getItem('mge.mapstyle') as any) || 'normal'; } catch { return 'normal'; } });
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const labelRef = useRef<L.LayerGroup | null>(null);

  const parcels: any[] = data?.parcels ?? [];
  const parcel = parcels.find((p) => p.id === sel);
  const cityDef = CITIES.find((c) => c.id === city)!;
  const branchCodes: string[] = (me.branches ?? []).map((b: any) => b.country_code);
  const locked = !branchCodes.includes(cityDef.countryCode);
  const districts = useMemo(() => DISTRICTS.filter((d) => d.cityId === city), [city]);

  // Harita bir kez kurulur (OpenStreetMap gerçek harita döşemeleri)
  useEffect(() => {
    if (!boxRef.current || mapRef.current) return;
    const m = L.map(boxRef.current, { zoomControl: false, attributionControl: true, minZoom: 3, maxZoom: 19, preferCanvas: false });
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    // CARTO Voyager: OpenStreetMap verisinden üretilmiş, uygulamalarda kullanılabilen ücretsiz döşemeler (API anahtarı yok)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19, subdomains: 'abcd', detectRetina: false,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıcıları &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
    }).addTo(m);
    layerRef.current = L.layerGroup().addTo(m);
    labelRef.current = L.layerGroup().addTo(m);
    m.on('click', () => setSel(null));
    m.on('zoomend', () => boxRef.current?.classList.toggle('far', m.getZoom() < 15));
    mapRef.current = m;
    return () => { m.remove(); mapRef.current = null; };
  }, []);

  // Şehir değişince oraya uç
  useEffect(() => {
    const m = mapRef.current; if (!m) return;
    const c = cityCenter(city);
    if (c) m.setView(c, 12, { animate: false });
    setSel(null);
    setTimeout(() => m.invalidateSize(), 50);
  }, [city]);

  const fill = (p: any) => {
    if (p.zoning === 'park') return '#2e8b4a';
    if (p.owner_company_id) return p.owner_color;
    if (p.zoning === 'sanayi') return '#7a7466';
    return '#1f9d6b';
  };
  const dim = (p: any) => (filter === 'satilik' && p.status !== 'listed') || (filter === 'benim' && p.owner_company_id !== me.company.id);

  // Parselleri ve semt etiketlerini çiz
  useEffect(() => {
    const m = mapRef.current, lg = layerRef.current, lab = labelRef.current;
    if (!m || !lg || !lab) return;
    lg.clearLayers(); lab.clearLayers();
    for (const d of districts) {
      const a = districtAnchor(d.id); if (!a) continue;
      const own = parcels.filter((p) => p.district_id === d.id);
      const forSale = own.filter((p) => p.status === 'listed').length;
      const icon = L.divIcon({ className: 'dlabel', html: `<b>${d.name}</b><span>${tl(d.saleM2, true)}/m² · ${forSale} satılık</span>`, iconSize: [150, 36], iconAnchor: [75, 36] });
      const top: [number, number] = [a[0] + 120 / 111_320, a[1]]; // adanın kuzeyinde, parselleri örtmesin
      L.marker(top, { icon, interactive: true }).on('click', () => m.flyTo(a, 17, { duration: 0.8 })).addTo(lab);
      L.circle(a, { radius: 190, color: '#f08a24', weight: 1, dashArray: '4 6', fill: false, interactive: false }).addTo(lab);
    }
    for (const p of parcels) {
      const poly = parcelPolygon(p); if (!poly) continue;
      const mine = p.owner_company_id === me.company.id;
      const built = p.project_status === 'ready' || p.project_status === 'completed' ? Number(p.floors ?? 0) : Number(p.floors_done ?? 0);
      const shape = L.polygon(poly, {
        color: sel === p.id ? '#f08a24' : mine ? '#ffffff' : '#0e151d', weight: sel === p.id ? 3 : mine ? 2 : 1,
        fillColor: fill(p), fillOpacity: dim(p) ? 0.12 : p.owner_company_id ? 0.6 : 0.5, opacity: dim(p) ? 0.3 : 1,
      });
      shape.on('click', (e) => { L.DomEvent.stopPropagation(e); setSel(p.id); });
      const tip = p.status === 'listed' ? `${tl(p.asking_price, true)} · ${Math.round(Number(p.area_m2))} m²` : p.owner_name ? `${p.owner_name}${p.project_name ? ' · ' + p.project_name : ''}` : STATUS_TR[p.status];
      shape.bindTooltip(tip, { direction: 'top', className: 'ptip', opacity: 0.95 });
      shape.addTo(lg);
      // bina: kat sayısı kadar yükselen işaret
      if (built > 0 || p.project_status === 'construction') {
        const c = poly.reduce((acc, q) => [acc[0] + q[0] / 4, acc[1] + q[1] / 4], [0, 0]) as [number, number];
        const html = p.project_status === 'construction' ? `<div class="bmark cons">🏗<i>${built}/${p.floors ?? '?'}</i></div>` : `<div class="bmark" style="--c:${p.owner_color}"><i>${built} kat</i></div>`;
        L.marker(c, { icon: L.divIcon({ className: '', html, iconSize: [44, 26], iconAnchor: [22, 13] }), interactive: false }).addTo(lg);
      }
    }
  }, [data, sel, filter, me.company.id, districts]);

  useEffect(() => { try { localStorage.setItem('mge.mapstyle', style); } catch { /* yok say */ } }, [style]);

  return (
    <div className="mapwrap">
      <div className="map-tools">
        <select className="citysel" value={city} onChange={(e) => setCity(e.target.value)}>
          <optgroup label="🇹🇷 Türkiye — 81 il">
            {CITIES.filter((c) => c.countryCode === 'TR').sort((x, y) => x.name.localeCompare(y.name, 'tr')).map((c) => <option key={c.id} value={c.id}>{c.name}{branchCodes.includes('TR') ? '' : ' 🔒'}</option>)}
          </optgroup>
          <optgroup label="🌍 Dünya">
            {CITIES.filter((c) => c.countryCode !== 'TR').map((c) => <option key={c.id} value={c.id}>{COUNTRY[c.countryCode].flag} {c.name}{branchCodes.includes(c.countryCode) ? '' : ' 🔒'}</option>)}
          </optgroup>
        </select>
        <div className="seg">{(['hepsi', 'satilik', 'benim'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'hepsi' ? 'Hepsi' : f === 'satilik' ? 'Satılık' : 'Benim'}</button>)}</div>
        <div className="seg">{districts.map((d) => <button key={d.id} onClick={() => { const a = districtAnchor(d.id); if (a) mapRef.current?.flyTo(a, 17, { duration: 0.8 }); }}>{d.name}</button>)}</div>
        <div className="seg"><button className={style === 'normal' ? 'on' : ''} onClick={() => setStyle('normal')}>Gündüz</button><button className={style === 'koyu' ? 'on' : ''} onClick={() => setStyle('koyu')}>Gece</button></div>
        <div className="legend"><i style={{ background: '#1f9d6b' }} />Satılık <i style={{ background: me.company.color }} />Senin <i style={{ background: '#7a7466' }} />Sanayi <i style={{ background: '#2e8b4a' }} />Yeşil alan</div>
      </div>
      <div className="map-and-panel">
        <div ref={boxRef} className={`map leaf ${style === 'koyu' ? 'night' : ''}`} />
        <aside className="rightpanel">
          {parcel ? <ParcelPanel p={parcel} me={me} locked={locked} onChange={() => { reload(); refresh(); }} openProject={openProject} /> : (
            <div className="hint">
              <h3>{COUNTRY[cityDef.countryCode].flag} {cityDef.name}</h3>
              <p>Gerçek şehir haritası. Semt adına dokun, haritada oraya uç; parsele dokun, imar bilgisi ve satın alma seçenekleri burada görünür.</p>
              <p className="muted small">Sürükle: kaydır · İki parmak / tekerlek: yakınlaştır</p>
              {locked && <p className="warn">Bu ülkede işlem için şube gerekir: {COUNTRY[cityDef.countryCode].openRequirement.deliveredProjects} teslim, {COUNTRY[cityDef.countryCode].openRequirement.reputation} itibar. Ülkeler ekranından aç.</p>}
              <div className="row2"><Stat label="Satılık parsel" value={parcels.filter((p) => p.status === 'listed').length} /><Stat label="Senin parselin" value={parcels.filter((p) => p.owner_company_id === me.company.id).length} /></div>
              <p className="muted small">Semt adları ve parseller oyun için kurgusaldır; harita konumu yalnız yön bulmak içindir.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function ParcelPanel({ p, me, locked, onChange, openProject }: { p: any; me: any; locked: boolean; onChange: () => void; openProject: (id: string) => void }) {
  const { busy, run } = useAction();
  const [offer, setOffer] = useState(Math.round(Number(p.asking_price) * 0.9 / 100000) * 100000);
  const [counter, setCounter] = useState<number | null>(null);
  useEffect(() => { setOffer(Math.round(Number(p.asking_price) * 0.9 / 100000) * 100000); setCounter(null); }, [p.id]);
  const d = DISTRICTS.find((x) => x.id === p.district_id)!;
  const mine = p.owner_company_id === me.company.id;
  const area = Number(p.area_m2);
  return (
    <div className="ppanel">
      <header><b>{d.name}</b><span className={`pill ${p.status}`}>{STATUS_TR[p.status]}</span></header>
      <small className="muted">{p.no} · {p.id}</small>
      <div className="facts">
        <div><span>Alan</span><b>{m2(area)}</b></div>
        <div><span>Cephe × derinlik</span><b>{Number(p.frontage_m)} × {Number(p.depth_m)} m</b></div>
        <div><span>İmar</span><b>{ZONING_TR[p.zoning]}</b></div>
        <div><span>KAKS / TAKS</span><b>{Number(p.kaks).toFixed(2)} / {Number(p.taks).toFixed(2)}</b></div>
        <div><span>Emsal alanı</span><b>{m2(area * Number(p.kaks))}</b></div>
        <div><span>En fazla kat</span><b>{p.max_floors}</b></div>
        <div><span>Zemin riski</span><b>{['', 'Düşük', 'Orta', 'Yüksek'][p.ground_risk]}</b></div>
        <div><span>Eğim</span><b>%{p.slope}</b></div>
        <div><span>Konum</span><b>{p.transit}{p.corner ? ' · köşe' : ''}</b></div>
        <div><span>Bölge satış</span><b>{tl(d.saleM2)}/m²</b></div>
      </div>
      <p className="muted small">{d.blurb}</p>
      {p.owner_company_id && !mine && <p>Sahibi: <b>{p.owner_name}</b></p>}
      {p.status === 'listed' && (
        <div className="buybox">
          <Stat label="Satış fiyatı" value={tl(p.asking_price)} sub={`${tl(Number(p.asking_price) / area)}/m²`} />
          {locked ? <p className="warn">Bu ülke kilitli: önce Ülkeler ekranından şube açmalısın.</p> : (
            <>
              <button className="primary wide" disabled={!!busy || me.kpi.cash < Number(p.asking_price)} onClick={() => run('buy', () => post(`/api/parcels/${p.id}/buy`, {}, true), 'Arsa satın alındı').then((r) => r && onChange())}>
                {me.kpi.cash < Number(p.asking_price) ? 'Nakit yetersiz' : 'Hemen satın al'}
              </button>
              <MoneyInput label="Pazarlık teklifin" value={offer} onChange={setOffer} step={50000} />
              <button className="wide" disabled={!!busy} onClick={() => run('offer', () => post<any>(`/api/parcels/${p.id}/offer`, { amount: offer }), (r) => r.outcome === 'accepted' ? 'Satıcı kabul etti, arsa senin' : r.message).then((r: any) => { if (!r) return; if (r.outcome === 'countered') setCounter(r.counter); if (r.outcome === 'accepted') onChange(); })}>Teklif ver</button>
              {counter && (
                <div className="counter">
                  <span>Satıcının karşı teklifi: <b>{tl(counter)}</b></span>
                  <button className="primary" disabled={!!busy} onClick={() => run('acc', () => post(`/api/parcels/${p.id}/accept-counter`, { counter }), 'Arsa satın alındı').then((r) => r && onChange())}>Kabul et</button>
                </div>
              )}
            </>
          )}
        </div>
      )}
      {mine && p.status === 'owned' && p.zoning !== 'sanayi' && (
        <button className="primary wide" disabled={!!busy} onClick={() => run('proj', () => post<any>('/api/projects', { parcelId: p.id }), 'Proje oluşturuldu').then((r: any) => { if (r) { onChange(); openProject(r.id); } })}>Bu arsada proje başlat</button>
      )}
      {mine && p.zoning === 'sanayi' && <p className="muted">Sanayi parseli: fabrika kurulumu A5 fazında açılacak.</p>}
      {mine && p.project_id && <button className="wide" onClick={() => openProject(p.project_id)}>Projeye git: {p.project_name}</button>}
    </div>
  );
}
