import { useEffect, useMemo, useRef, useState } from 'react';
import { CITIES, COUNTRY, DISTRICTS, cityBounds, districtBlock } from '@mge/domain';
import { get, post } from '../api';
import { MoneyInput, STATUS_TR, Stat, m2, tl, useAction, usePoll } from '../ui';

const ZONING_TR: Record<string, string> = { konut: 'Konut', karma: 'Karma (konut + ticaret)', sanayi: 'Sanayi', park: 'Yeşil alan' };

export function MapView({ me, refresh, openProject, city, setCity }: { me: any; refresh: () => void; openProject: (id: string) => void; city: string; setCity: (c: string) => void }) {
  const { data, reload } = usePoll(() => get(`/api/map/${city}`), 8000, [city]);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<'hepsi' | 'satilik' | 'benim'>('hepsi');
  const bounds = cityBounds(city);
  const [view, setView] = useState({ x: 0, y: 0, w: bounds.w, h: bounds.h });
  useEffect(() => { const b = cityBounds(city); setView({ x: 0, y: 0, w: b.w, h: b.h }); setSel(null); }, [city]);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean; pts: Map<number, { x: number; y: number }>; dist?: number } | null>(null);

  const parcels: any[] = data?.parcels ?? [];
  const parcel = parcels.find((p) => p.id === sel);
  const cityDef = CITIES.find((c) => c.id === city)!;
  const branchCodes: string[] = (me.branches ?? []).map((b: any) => b.country_code);
  const locked = !branchCodes.includes(cityDef.countryCode);

  const toLocal = (cx: number, cy: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: view.x + ((cx - r.left) / r.width) * view.w, y: view.y + ((cy - r.top) / r.height) * view.h };
  };
  const zoom = (factor: number, cx?: number, cy?: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    const c = toLocal(cx ?? r.left + r.width / 2, cy ?? r.top + r.height / 2);
    const nw = Math.max(bounds.w / 6, Math.min(bounds.w * 1.3, view.w * factor));
    const nh = nw * (view.h / view.w);
    setView({ x: c.x - ((c.x - view.x) / view.w) * nw, y: c.y - ((c.y - view.y) / view.h) * nh, w: nw, h: nh });
  };
  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (!drag.current) drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, pts: new Map() };
    drag.current.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !d.pts.has(e.pointerId)) return;
    d.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (d.pts.size === 2) {
      const [a, b] = [...d.pts.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (d.dist) zoom(d.dist / dist, (a.x + b.x) / 2, (a.y + b.y) / 2);
      d.dist = dist; d.moved = true;
      return;
    }
    const r = svgRef.current!.getBoundingClientRect();
    const dx = ((e.clientX - d.x) / r.width) * view.w, dy = ((e.clientY - d.y) / r.height) * view.h;
    if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6) d.moved = true;
    if (d.moved) setView((v) => ({ ...v, x: d.vx - dx, y: d.vy - dy }));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.pts.delete(e.pointerId);
    if (d.pts.size === 0) {
      if (!d.moved) {
        const t = (e.target as Element).closest('[data-parcel]');
        setSel(t ? t.getAttribute('data-parcel') : null);
      }
      drag.current = null;
    } else d.dist = undefined;
  };

  const districts = useMemo(() => DISTRICTS.filter((d) => d.cityId === city), [city]);
  const fill = (p: any) => {
    if (p.zoning === 'park') return 'url(#park)';
    if (p.owner_company_id) return p.owner_color;
    if (p.zoning === 'sanayi') return '#5c5a52';
    return '#2f5b45';
  };
  const dim = (p: any) => (filter === 'satilik' && p.status !== 'listed') || (filter === 'benim' && p.owner_company_id !== me.company.id);

  return (
    <div className="mapwrap">
      <div className="map-tools">
        <select className="citysel" value={city} onChange={(e) => setCity(e.target.value)}>
          {CITIES.map((c) => <option key={c.id} value={c.id}>{COUNTRY[c.countryCode].flag} {c.name}{branchCodes.includes(c.countryCode) ? '' : ' 🔒'}</option>)}
        </select>
        <div className="seg">{(['hepsi', 'satilik', 'benim'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'hepsi' ? 'Hepsi' : f === 'satilik' ? 'Satılık' : 'Benim'}</button>)}</div>
        <div className="seg"><button onClick={() => zoom(0.75)} aria-label="Yakınlaş">＋</button><button onClick={() => zoom(1.33)} aria-label="Uzaklaş">－</button><button onClick={() => setView({ x: 0, y: 0, w: bounds.w, h: bounds.h })}>Sığdır</button></div>
        <div className="legend"><i style={{ background: '#2f5b45' }} />Satılık <i style={{ background: me.company.color }} />Senin <i style={{ background: '#5c5a52' }} />Sanayi <i className="pk" />Yeşil alan</div>
      </div>
      <div className="map-and-panel">
        <svg ref={svgRef} className="map" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid meet"
          onWheel={(e) => zoom(e.deltaY > 0 ? 1.12 : 0.89, e.clientX, e.clientY)} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <defs>
            <pattern id="park" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#2e6a3a" /><circle cx="4" cy="4" r="2.2" fill="#3f8a4c" /></pattern>
            <pattern id="water" width="16" height="8" patternUnits="userSpaceOnUse"><rect width="16" height="8" fill="#16344f" /><path d="M0 4 Q4 1 8 4 T16 4" stroke="#24527a" fill="none" /></pattern>
          </defs>
          <rect x={-400} y={-400} width={bounds.w + 800} height={bounds.h + 800} fill="#1a2430" />
          {/* ana caddeler */}
          {Array.from({ length: 6 }).map((_, i) => <rect key={'v' + i} x={i * 300 + 12} y={-400} width={16} height={bounds.h + 800} fill="#262f3b" />)}
          {Array.from({ length: 4 }).map((_, i) => <rect key={'h' + i} x={-400} y={i * 240 + 12} width={bounds.w + 800} height={16} fill="#262f3b" />)}
          {districts.map((d) => {
            const b = districtBlock(d);
            return (
              <g key={d.id}>
                {d.type === 'sahil' && <rect x={b.x - 30} y={b.y + b.h + 4} width={b.w + 60} height={26} fill="url(#water)" />}
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={6} fill={d.type === 'sanayi' ? '#2a2a26' : d.type === 'orman' ? '#1f3324' : '#222d38'} stroke="#344354" />
                <text x={b.x + 8} y={b.y - 8} className="dname">{d.name}</text>
                <text x={b.x + b.w - 8} y={b.y - 8} className="dprice" textAnchor="end">{tl(d.saleM2, true)}/m²</text>
              </g>
            );
          })}
          {parcels.map((p) => {
            const mine = p.owner_company_id === me.company.id;
            const floors = Number(p.floors ?? 0);
            const built = p.project_status === 'ready' || p.project_status === 'completed' ? floors : Number(p.floors_done ?? 0);
            const bw = p.w * 0.55, bd = p.d * 0.5, bx = p.x + (p.w - bw) / 2, by = p.y + (p.d - bd) / 2 + 3;
            const hgt = built * 3.2;
            return (
              <g key={p.id} data-parcel={p.id} className={`parcel ${sel === p.id ? 'sel' : ''} ${dim(p) ? 'dim' : ''}`} role="button" aria-label={`Parsel ${p.id}`}>
                <rect x={p.x} y={p.y} width={p.w} height={p.d} rx={2} fill={fill(p)} fillOpacity={p.owner_company_id ? 0.55 : 1} stroke={mine ? '#fff' : '#0e151d'} strokeWidth={mine ? 1.2 : 0.7} />
                {built > 0 && (
                  <g>
                    <rect x={bx + 3} y={by - hgt + 3} width={bw} height={bd + hgt} fill="rgba(0,0,0,.35)" />
                    <rect x={bx} y={by - hgt} width={bw} height={bd + hgt} fill={p.project_status === 'construction' ? '#9aa1ab' : '#dfe6ee'} stroke="#1b2430" strokeWidth={0.5} />
                    <rect x={bx} y={by - hgt} width={bw} height={bd} fill={p.project_status === 'construction' ? '#b8bec6' : p.owner_color} fillOpacity={0.9} />
                    {Array.from({ length: built }).map((_, i) => <line key={i} x1={bx} x2={bx + bw} y1={by + bd + 0 - i * 3.2} y2={by + bd - i * 3.2} stroke="#5d6a79" strokeWidth={0.4} />)}
                  </g>
                )}
                {p.project_status === 'construction' && <text x={p.x + p.w - 6} y={p.y + 9} fontSize={9}>🏗</text>}
                {p.status === 'listed' && !dim(p) && <text x={p.x + p.w / 2} y={p.y + p.d / 2 + 3} className="pprice" textAnchor="middle">{tl(p.asking_price, true).replace(' ₺', '')}</text>}
                {p.owner_short && !built && <text x={p.x + p.w / 2} y={p.y + p.d / 2 + 3} className="powner" textAnchor="middle">{p.owner_short}</text>}
              </g>
            );
          })}
        </svg>
        <aside className="rightpanel">
          {parcel ? <ParcelPanel p={parcel} me={me} locked={locked} onChange={() => { reload(); refresh(); }} openProject={openProject} /> : (
            <div className="hint">
              <h3>{cityDef.name}</h3>
              <p>Bir parsele dokun: imar bilgisi, fiyat ve satın alma seçenekleri burada görünür.</p>
              <p className="muted">Sürükle: kaydır · Tekerlek/iki parmak: yakınlaştır</p>
              {locked && <p className="warn">Bu ülkede işlem için şube gerekir: {COUNTRY[cityDef.countryCode].openRequirement.deliveredProjects} teslim, {COUNTRY[cityDef.countryCode].openRequirement.reputation} itibar. Ülkeler ekranından aç.</p>}
              <div className="row2"><Stat label="Satılık parsel" value={parcels.filter((p) => p.status === 'listed').length} /><Stat label="Senin parselin" value={parcels.filter((p) => p.owner_company_id === me.company.id).length} /></div>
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
