import { useState } from 'react';
import { get, post } from '../api';
import { Bar, Countdown, Empty, Stat, tl, useAction, usePoll } from '../ui';

type Tab = 'garaj' | 'galeri' | 'hasarli';
const ST: Record<string, string> = { idle: 'Garajda', rented: 'Kirada', repair: 'Onarımda', auction: 'Mezatta' };

/** Araçlar: garajım, sıfır araç galerisi, hasarlı araç pazarı. */
export function GarageView({ me, refresh, goMezat }: { me: any; refresh: () => void; goMezat: () => void }) {
  const { data, reload } = usePoll(() => get('/api/garage'), 5000);
  const [tab, setTab] = useState<Tab>('garaj');
  const [cat, setCat] = useState('');
  const { busy, run } = useAction();
  if (!data) return <div className="panel full">Garaj yükleniyor…</div>;
  const done = () => { reload(); refresh(); };
  const vs: any[] = data.vehicles;
  const income = vs.reduce((a, v) => a + (v.status === 'rented' ? v.rentPerDay * 0.85 : 0), 0);
  const cats = [...new Set<string>(data.models.map((m: any) => m.cat))];
  return (
    <div className="garage fadein">
      <div className="fin-head">
        <div className="seg tabsx">
          <button className={tab === 'garaj' ? 'on' : ''} onClick={() => setTab('garaj')}>🚗 Garajım ({vs.length})</button>
          <button className={tab === 'galeri' ? 'on' : ''} onClick={() => setTab('galeri')}>✨ Sıfır araç galerisi</button>
          <button className={tab === 'hasarli' ? 'on' : ''} onClick={() => setTab('hasarli')}>🛠 Hasarlı araç pazarı ({data.offers.filter((o: any) => !o.sold).length})</button>
        </div>
        <span className="pill listed">Kiradan saatlik net ≈ {tl(income, true)}</span>
      </div>
      {tab === 'garaj' && (vs.length === 0 ? <div className="panel"><Empty title="Garajın boş">Galeriden sıfır araç al ya da hasarlı araç pazarından ucuza alıp onar. Kiraya verirsen her oyun günü (gerçek saat) kira geliri gelir.</Empty></div> : (
        <div className="cars">
          {vs.map((v, i) => (
            <div key={v.id} className={`panel car pop ${v.status}`} style={{ animationDelay: `${i * 40}ms` }}>
              <header><span className="carico">{v.emoji}</span><span><b>{v.brand} {v.name}</b><small className="plate">{v.plate}</small></span><span className={`pill ${v.status === 'rented' ? 'listed' : v.status === 'repair' ? 'construction' : ''}`}>{ST[v.status]}</span></header>
              <div className="row4">
                <Stat label="Piyasa değeri" value={tl(v.value, true)} sub={`Maliyet ${tl(v.bookValue, true)}`} tone={v.value >= v.bookValue ? 'ok' : 'bad'} />
                <Stat label="Kira / oyun günü" value={tl(v.rentPerDay, true)} sub="%15 bakım düşülür" />
                <Stat label="Yaş · km" value={`${v.ageDays} g`} sub={`${v.km.toLocaleString('tr-TR')} km`} />
                <Stat label="Toplam kira" value={tl(v.rentIncome, true)} />
              </div>
              <div className="condbar"><span>Kondisyon %{Math.round(v.condition * 100)}</span><Bar value={v.condition} tone={v.condition > 0.7 ? 'ok' : v.condition > 0.4 ? 'warn' : 'bad'} /></div>
              {v.damage > 0 && <div className="callout bad">🔧 %{Math.round(v.damage * 100)} hasar ({v.damageKind}). Onarım {tl(v.repairCost, true)} → onarılmış değer {tl(v.repairedValue, true)}</div>}
              {v.status === 'repair' && <p className="small">Onarım bitişi: <b><Countdown to={v.repairUntil} /></b></p>}
              <div className="btnrow">
                {v.status === 'idle' && v.damage > 0 && <button className="primary" disabled={!!busy || me.kpi.cash < v.repairCost} onClick={() => run(`r-${v.id}`, () => post(`/api/garage/${v.id}/repair`), 'Araç onarıma girdi (10 dk)').then((r) => r && done())}>🔧 Onar</button>}
                {v.status === 'idle' && v.damage <= 0.05 && <button className="primary" disabled={!!busy} onClick={() => run(`k-${v.id}`, () => post(`/api/garage/${v.id}/rent`, { on: true }), 'Kiraya verildi').then((r) => r && done())}>🔑 Kiraya ver</button>}
                {v.status === 'rented' && <button disabled={!!busy} onClick={() => run(`k-${v.id}`, () => post(`/api/garage/${v.id}/rent`, { on: false }), 'Kiradan alındı').then((r) => r && done())}>Kiradan al</button>}
                <label className="chk"><input type="checkbox" checked={v.kasko} disabled={!!busy} onChange={(e) => run(`s-${v.id}`, () => post(`/api/garage/${v.id}/kasko`, { on: e.target.checked }), e.target.checked ? 'Kasko yapıldı' : 'Kasko iptal').then((r) => r && done())} /> Kasko</label>
                {v.status === 'idle' && <button disabled={!!busy} onClick={() => confirm(`Galeri ${tl(v.dealerPrice)} öder. Satılsın mı?`) && run(`g-${v.id}`, () => post<any>(`/api/garage/${v.id}/sell`), (r) => `Satıldı: ${tl(r.price)} (${r.gain >= 0 ? 'kâr' : 'zarar'} ${tl(Math.abs(r.gain))})`).then((r) => r && done())}>Galeriye sat · {tl(v.dealerPrice, true)}</button>}
                {v.status === 'idle' && <button onClick={goMezat}>⚒ Mezatta sat</button>}
              </div>
            </div>
          ))}
        </div>
      ))}
      {tab === 'galeri' && (
        <>
          <div className="seg small"><button className={!cat ? 'on' : ''} onClick={() => setCat('')}>Hepsi</button>{cats.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}</div>
          <div className="models">
            {data.models.filter((m: any) => !cat || m.cat === cat).map((m: any, i: number) => (
              <div key={m.id} className="panel model pop" style={{ animationDelay: `${i * 30}ms` }}>
                <div className="mshow"><span>{m.emoji}</span></div>
                <b>{m.brand} {m.name}</b><small className="muted">{m.cat} · {m.note}</small>
                <div className="row2"><Stat label="Fiyat" value={tl(m.price, true)} /><Stat label="Kira / gün" value={tl(m.rentPerDay, true)} sub={`~${m.paybackDays} günde öder`} /></div>
                <div className="btnrow">
                  <button className="primary" disabled={!!busy || me.kpi.cash < m.price} onClick={() => run(`b-${m.id}`, () => post('/api/garage/buy', { modelId: m.id, kasko: true }), `${m.name} alındı (kaskolu)`).then((r) => r && done())}>Kaskolu al</button>
                  <button disabled={!!busy || me.kpi.cash < m.price} onClick={() => run(`b-${m.id}`, () => post('/api/garage/buy', { modelId: m.id }), `${m.name} alındı`).then((r) => r && done())}>Kaskosuz</button>
                </div>
              </div>
            ))}
          </div>
          <p className="muted small">Marka ve model adları oyun için uydurulmuştur. Kiradaki araç yıpranır ve kaza yapabilir; kasko onarımın %90'ını öder.</p>
        </>
      )}
      {tab === 'hasarli' ? (
        <>
          <p className="muted small">Pazar her oyun günü (gerçek saat) yenilenir · yenilenmeye <Countdown to={data.nextRefreshAt} />. "Kâr potansiyeli" = onarıp galeriye satarsan kalan kâr (mezatta daha yükseğe satabilirsin).</p>
          <div className="models">
            {data.offers.map((o: any, i: number) => (
              <div key={o.slot} className={`panel model pop ${o.sold ? 'sold' : ''}`} style={{ animationDelay: `${i * 30}ms` }}>
                <div className="mshow dmg"><span>{o.emoji}</span><em>%{Math.round(o.damage * 100)}</em></div>
                <b>{o.brand} {o.name}</b><small className="muted">{o.damageKind} · {o.ageDays} gün · {o.km.toLocaleString('tr-TR')} km · kondisyon %{Math.round(o.condition * 100)}</small>
                <div className="row2"><Stat label="Fiyat" value={tl(o.price, true)} /><Stat label="Onarım" value={tl(o.repairCost, true)} /></div>
                <div className="row2"><Stat label="Onarılmış değer" value={tl(o.repairedValue, true)} /><Stat label="Kâr potansiyeli" value={tl(o.potential, true)} tone={o.potential > 0 ? 'ok' : 'bad'} /></div>
                <button className="primary wide" disabled={!!busy || o.sold || me.kpi.cash < o.price} onClick={() => run(`d-${o.slot}`, () => post('/api/garage/buy-damaged', { slot: o.slot }), 'Hasarlı araç alındı; garajda onarabilirsin').then((r) => r && done())}>{o.sold ? 'Satıldı' : 'Satın al'}</button>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
