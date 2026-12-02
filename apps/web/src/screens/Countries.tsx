import { useState } from 'react';
import { get, post } from '../api';
import { Empty, Stat, pct, tl, useAction, usePoll } from '../ui';

// Eşdikdörtgen izdüşüm: boylam/enlem → SVG. Dünya çizimi kendi şematik ızgaramızdır (harita verisi kullanılmaz).
const W = 1000, H = 500;
const proj = (lat: number, lon: number) => ({ x: ((lon + 180) / 360) * W, y: ((90 - lat) / 180) * H });
// Kıtaların kaba şematik kutuları (yalnız yön bulmak için)
const LAND: [number, number, number, number, string][] = [
  [72, -168, 15, -52, 'Kuzey Amerika'], [13, -92, -56, -34, 'Güney Amerika'], [71, -11, 36, 40, 'Avrupa'], [37, -18, -35, 52, 'Afrika'],
  [55, 26, 12, 60, 'Orta Doğu'], [77, 40, 5, 150, 'Asya'], [-10, 112, -44, 154, 'Okyanusya'],
];

export function CountriesView({ me, refresh, goMap }: { me: any; refresh: () => void; goMap: (cityId: string) => void }) {
  const { data, reload } = usePoll(() => get('/api/countries'), 15000);
  const [sel, setSel] = useState<string>('TR');
  const [q, setQ] = useState('');
  const { busy, run } = useAction();
  if (!data) return <div className="panel full">Yükleniyor…</div>;
  const k = data.countries.find((x: any) => x.code === sel)!;
  const open = data.countries.filter((x: any) => x.branch).length;
  const color = (x: any) => (x.branch ? (x.isHome ? '#f08a24' : '#3ccf8e') : x.eligible ? '#59a9ff' : '#5c6b7d');
  return (
    <div className="countries">
      <div className="panel worldmap">
        <header className="sq-head"><h3>Dünya</h3><span className="muted small">{open}/{data.countries.length} ülke ve bölgede şuben var · Turuncu: merkez · Yeşil: şube · Mavi: açabilirsin · Gri: kilitli</span></header>
        <svg viewBox={`0 0 ${W} ${H}`} className="wsvg" role="img" aria-label="Ülke haritası">
          <rect width={W} height={H} fill="#0f1a27" rx={10} />
          {Array.from({ length: 11 }).map((_, i) => <line key={'v' + i} x1={(i * W) / 10} x2={(i * W) / 10} y1={0} y2={H} stroke="#17283a" />)}
          {Array.from({ length: 7 }).map((_, i) => <line key={'h' + i} y1={(i * H) / 6} y2={(i * H) / 6} x1={0} x2={W} stroke="#17283a" />)}
          {LAND.map(([n, w, s, e, name]) => { const a = proj(n, w), b = proj(s, e); return <g key={name}><rect x={a.x} y={a.y} width={b.x - a.x} height={b.y - a.y} rx={28} fill="#1a2c40" opacity={0.85} /><text x={(a.x + b.x) / 2} y={a.y + 16} className="cont">{name}</text></g>; })}
          {data.countries.map((x: any) => {
            const p = proj(x.lat, x.lon);
            return (
              <g key={x.code} className={`cpin ${sel === x.code ? 'sel' : ''}`} onClick={() => setSel(x.code)} role="button" aria-label={x.name}>
                <circle cx={p.x} cy={p.y} r={sel === x.code ? 13 : x.core || x.branch ? 9 : 4} fill={color(x)} stroke="#0d141d" strokeWidth={x.core || x.branch || sel === x.code ? 2 : 1} opacity={x.core || x.branch || sel === x.code ? 1 : 0.75} />
                {(x.core || x.branch || sel === x.code) && <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={10}>{x.flag}</text>}
                {(sel === x.code || x.branch) && <text x={p.x} y={p.y - 15} textAnchor="middle" className="cname">{x.city}</text>}
              </g>
            );
          })}
        </svg>
        <input className="csearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Ülke ara (${data.countries.length} ülke ve bölge)…`} aria-label="Ülke ara" />
        <div className="clist">
          {data.countries.filter((x: any) => !q.trim() || `${x.name} ${x.city} ${x.code}`.toLocaleLowerCase('tr').includes(q.trim().toLocaleLowerCase('tr'))).map((x: any) => (
            <button key={x.code} className={`citem ${sel === x.code ? 'on' : ''}`} onClick={() => setSel(x.code)}>
              <span>{x.flag}</span><b>{x.name}</b><i style={{ background: color(x) }} />
            </button>
          ))}
        </div>
      </div>
      <aside className="rightpanel">
        <h3>{k.flag} {k.name}</h3>
        <small className="muted">{k.region} · {k.city} · {k.currency} (1 {k.currency} ≈ {k.fx.toLocaleString('tr-TR', { maximumFractionDigits: 4 })} ₺)</small>
        <div className="facts">
          <div><span>Konut fiyat endeksi</span><b>×{k.priceIndex.toFixed(2)}</b></div>
          <div><span>Yapım maliyeti endeksi</span><b>×{k.buildIndex.toFixed(2)}</b></div>
          <div><span>Kâr vergisi</span><b>{pct(k.taxRate)}</b></div>
          <div><span>Kredi faizi</span><b>{pct(k.loanRateAnnual, 1)}</b></div>
          <div><span>Açık ihale</span><b>{k.openTenders}</b></div>
          <div><span>Buradaki şirketler</span><b>{k.companies}</b></div>
        </div>
        {k.branch ? (
          <>
            <div className="callout ok">{k.isHome ? 'Merkez ülken.' : 'Şuben açık.'}</div>
            <div className="row2">
              <Stat label="Yerel itibar" value={k.branch.reputation} />
              <Stat label="Yerel teslim" value={k.branch.delivered} />
            </div>
            <div className="row2">
              <Stat label="Proje" value={`${k.branch.projects}/${k.branch.limits.projects}`} sub="aynı anda" />
              <Stat label="Tesis" value={`${k.branch.facilities}/${k.branch.limits.facilities}`} />
            </div>
            <button className="primary wide" onClick={() => goMap(k.cityId)}>{k.city} haritasına git</button>
          </>
        ) : (
          <>
            <h4>Şube şartları</h4>
            <ul className="reqs">
              <li className={data.company.delivered >= k.requirement.deliveredProjects ? 'ok' : 'bad'}>{k.requirement.deliveredProjects} teslim edilmiş iş (sende {data.company.delivered})</li>
              <li className={data.company.reputation >= k.requirement.reputation ? 'ok' : 'bad'}>{k.requirement.reputation} itibar (sende {data.company.reputation})</li>
              <li className={me.kpi.cash >= k.requirement.fee ? 'ok' : 'bad'}>Açılış bedeli {tl(k.requirement.fee)}</li>
            </ul>
            <p className="muted small">Yeni ülkede başlangıç limitleri sıfırdan başlar: aynı anda {k.startLimits.projects} proje ve {k.startLimits.facilities} tesis, yerel itibar 50. Orada teslim ettikçe sınırlar büyür.</p>
            <button className="primary wide" disabled={!!busy || !k.eligible || me.kpi.cash < k.requirement.fee} onClick={() => run('b', () => post('/api/branches', { country: k.code }), `${k.name} şubesi açıldı`).then((r) => { if (r) { reload(); refresh(); } })}>
              {k.eligible ? `Şube aç · ${tl(k.requirement.fee, true)}` : 'Şartlar henüz sağlanmadı'}
            </button>
          </>
        )}
        {!data.countries.length && <Empty title="Ülke yok" />}
      </aside>
    </div>
  );
}
