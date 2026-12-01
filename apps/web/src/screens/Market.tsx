import { useState } from 'react';
import { get, post } from '../api';
import { Empty, MoneyInput, m2, tl, useAction, usePoll } from '../ui';

export function MarketView({ me, refresh }: { me: any; refresh: () => void }) {
  const { data, reload } = usePoll(() => get('/api/market'), 8000);
  const { busy, run } = useAction();
  const [sel, setSel] = useState<string | null>(null);
  const [price, setPrice] = useState(0);
  if (!data) return <div className="panel full">Yükleniyor…</div>;
  const done = () => { reload(); refresh(); };
  const active = data.listings.filter((l: any) => l.status === 'active');
  const closed = data.listings.filter((l: any) => l.status !== 'active');
  const chosen = data.sellable.find((p: any) => p.id === sel);
  return (
    <div className="market">
      <section className="panel">
        <h2>Arsa pazarı</h2>
        <p className="muted small">Oyuncular boş arsalarını birbirine satar. Para ve tapu aynı anda, tek işlemde el değiştirir. Satıcıdan %{(data.feePct * 100).toFixed(0)} komisyon kesilir.</p>
        {active.length ? (
          <table className="tbl">
            <thead><tr><th>Parsel</th><th>Semt</th><th>Alan</th><th>İmar</th><th>Satıcı</th><th>Fiyat</th><th>m²</th><th /></tr></thead>
            <tbody>
              {active.map((l: any) => (
                <tr key={l.id} className={l.mine ? 'me' : ''}>
                  <td>{l.no}</td><td>{l.district}</td><td>{m2(l.area_m2)}</td><td>KAKS {Number(l.kaks).toFixed(2)} · {l.max_floors} kat</td>
                  <td><i className="dot" style={{ background: l.seller_color }} /> {l.seller_name}</td>
                  <td><b>{tl(l.price, true)}</b><br /><small className="muted">Belediye ilanı {tl(l.asking_price, true)}</small></td>
                  <td>{tl(Number(l.price) / Number(l.area_m2), true)}</td>
                  <td>{l.mine
                    ? <button className="ghost" disabled={!!busy} onClick={() => run('c', () => post(`/api/market/${l.id}/cancel`), 'İlan kaldırıldı').then((r) => r && done())}>Kaldır</button>
                    : <button className="primary" disabled={!!busy || me.kpi.cash < Number(l.price)} onClick={() => confirm(`${l.no} parselini ${tl(l.price)} karşılığında al?`) && run('b', () => post(`/api/market/${l.id}/buy`), 'Arsa senin').then((r) => r && done())}>{me.kpi.cash < Number(l.price) ? 'Nakit yetersiz' : 'Satın al'}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty title="Pazarda ilan yok">İlk ilanı sen ver: boştaki arsanı sağdan seç.</Empty>}
        {closed.length > 0 && <><h4>Son işlemler</h4>{closed.slice(0, 10).map((l: any) => <div key={l.id} className="small">{l.no} · {l.district} · {l.status === 'sold' ? `${l.seller_name} → ${l.buyer_name}: ${tl(l.price, true)}` : 'İlan kaldırıldı'}</div>)}</>}
      </section>
      <aside className="rightpanel">
        <h3>Arsanı sat</h3>
        {data.sellable.length ? (
          <>
            <div className="plist">
              {data.sellable.map((p: any) => (
                <button key={p.id} className={`pitem ${sel === p.id ? 'on' : ''}`} onClick={() => { setSel(p.id); setPrice(Math.round(Number(p.acquired_price) * 1.15 / 100000) * 100000); }}>
                  <b>{p.no}</b><span>{p.district} · {m2(p.area_m2)}</span>
                </button>
              ))}
            </div>
            {chosen && (
              <div className="buybox">
                <div className="facts"><div><span>Alış fiyatın</span><b>{tl(chosen.acquired_price)}</b></div><div><span>Belediye ilanı</span><b>{tl(chosen.asking_price)}</b></div></div>
                <MoneyInput label="Satış fiyatı" value={price} onChange={setPrice} step={50000} />
                <small className="muted">Eline geçecek: {tl(price - Math.round(price * data.feePct))} · Kâr/zarar: {tl(price - Math.round(price * data.feePct) - Number(chosen.acquired_price))}</small>
                <button className="primary wide" disabled={!!busy || price <= 0} onClick={() => run('l', () => post('/api/market/list', { parcelId: chosen.id, price }), 'İlan yayında').then((r) => { if (r) { setSel(null); done(); } })}>Pazara koy</button>
              </div>
            )}
          </>
        ) : <Empty title="Satılabilir boş arsan yok">Projesi olmayan arsalar burada listelenir.</Empty>}
      </aside>
    </div>
  );
}
