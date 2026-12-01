import { useEffect, useMemo, useState } from 'react';
import { get, post } from '../api';
import { Countdown, Empty, MoneyInput, Stat, tl, useAction, useNow, usePoll } from '../ui';
import { Money } from '../charts';

type Tab = 'acik' | 'sat' | 'ilanlarim' | 'tekliflerim' | 'gecmis';

function VsBadge({ vs }: { vs: { pct: number; label: string } }) {
  const c = Math.abs(vs.pct) < 0.03 ? 'neutral' : vs.pct < 0 ? 'cheap' : 'pricey';
  return <span className={`vsb ${c}`}>{vs.pct < -0.03 ? '▼' : vs.pct > 0.03 ? '▲' : '●'} {vs.label}</span>;
}

export function MezatView({ me, refresh }: { me: any; refresh: () => void }) {
  const [tab, setTab] = useState<Tab>('acik');
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('bitis');
  const qs = new URLSearchParams({ ...(type ? { type } : {}), ...(q.length >= 2 ? { q } : {}), sort }).toString();
  const { data, reload } = usePoll(() => get(`/api/mezat?${qs}`), 3000, [qs]);
  const [sel, setSel] = useState<string | null>(null);
  const done = () => { reload(); refresh(); };
  if (!data) return <div className="panel full">Mezat yükleniyor…</div>;
  const selA = [...data.open, ...data.mine, ...data.myBids].find((a: any) => a.id === sel);
  return (
    <div className="mezat fadein">
      <div className="fin-head">
        <div className="seg tabsx">
          {([['acik', `⚒ Açık mezatlar (${data.open.length})`], ['sat', '➕ Mezata çıkar'], ['ilanlarim', `📋 İlanlarım (${data.mine.filter((a: any) => a.status === 'active').length})`], ['tekliflerim', `🙋 Tekliflerim (${data.myBids.filter((a: any) => a.status === 'active').length})`], ['gecmis', '📜 Son satışlar']] as [Tab, string][]).map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>)}
        </div>
        {data.escrow > 0 && <span className="pill construction">Emanetteki tekliflerin: {tl(data.escrow, true)}</span>}
      </div>
      {tab === 'acik' && (
        <>
          <div className="filters">
            <div className="seg small"><button className={!type ? 'on' : ''} onClick={() => setType('')}>Hepsi</button>{Object.entries(data.types).map(([k, t]: any) => <button key={k} className={type === k ? 'on' : ''} onClick={() => setType(k)}>{t.emoji} {t.name}</button>)}</div>
            <input className="tsearch" placeholder="Ara…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="bitis">Bitişi yakın</option><option value="firsat">En fırsatlı (piyasanın altı)</option><option value="ucuz">En ucuz</option><option value="pahali">En pahalı</option></select>
          </div>
          <div className="mz-grid">
            <div className="auclist">
              {data.open.length === 0 && <Empty title="Açık mezat yok">İlk ilanı sen aç: "Mezata çıkar" sekmesinden ürün, arsa, yarım kalmış inşaat veya araç sat.</Empty>}
              {data.open.map((a: any, i: number) => <AuctionCard key={a.id} a={a} i={i} on={sel === a.id} onClick={() => setSel(a.id)} />)}
            </div>
            <aside className="panel aucdetail">{selA ? <AuctionDetail a={selA} me={me} done={done} /> : <p className="muted">Bir ilana dokun: teklif geçmişi, piyasa ortalaması ve teklif kutusu burada.</p>}</aside>
          </div>
        </>
      )}
      {tab === 'sat' && <SellForm me={me} done={() => { done(); setTab('ilanlarim'); }} />}
      {tab === 'ilanlarim' && <MyList list={data.mine} empty="Henüz ilanın yok." me={me} done={done} />}
      {tab === 'tekliflerim' && <MyList list={data.myBids} empty="Henüz teklif vermedin." me={me} done={done} bids />}
      {tab === 'gecmis' && (
        <div className="panel">
          <h3>📜 Son mezat satışları</h3>
          {data.avgByType.length > 0 && <div className="row4">{data.avgByType.map((x: any) => <Stat key={x.item_type} label={`${data.types[x.item_type].emoji} ${data.types[x.item_type].name}`} value={`${x.n} satış`} sub={`Ortalama: piyasanın %${Math.round(Number(x.r) * 100)}’i`} />)}</div>}
          <table className="tbl"><thead><tr><th>Ürün</th><th>Satış fiyatı</th><th>Piyasaya göre</th><th>Satıcı → Alıcı</th><th>Zaman</th></tr></thead>
            <tbody>{data.history.map((h: any, i: number) => <tr key={i} className="rowin" style={{ animationDelay: `${i * 20}ms` }}><td>{data.types[h.item_type].emoji} {h.title}</td><td><b>{tl(h.final_price)}</b></td><td><VsBadge vs={h.vs} /></td><td>{h.seller_name} → {h.buyer_name}</td><td>{new Date(h.closed_at).toLocaleString('tr-TR', { day: '2-digit', hour: '2-digit', minute: '2-digit' })}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AuctionCard({ a, i, on, onClick }: { a: any; i: number; on: boolean; onClick: () => void }) {
  const now = useNow(1000);
  const left = new Date(a.ends_at).getTime() - now;
  return (
    <button className={`auccard pop ${on ? 'on' : ''} ${left < 60_000 ? 'hot' : ''} ${a.leading ? 'leading' : ''}`} style={{ animationDelay: `${Math.min(i, 15) * 30}ms` }} onClick={onClick}>
      <span className="aemoji">{a.emoji}</span>
      <span className="ainfo"><b>{a.title}</b><small>{a.detail}</small><small className="muted">Satıcı: {a.seller_name}{a.mine ? ' (sen)' : ''}</small></span>
      <span className="aprice"><b>{tl(a.current, true)}</b><VsBadge vs={a.vs} /><small>{a.bid_count} teklif · <Countdown to={a.ends_at} done="bitti" /></small>{a.leading && <em>👑 Önde sensin</em>}</span>
    </button>
  );
}

function AuctionDetail({ a, me, done }: { a: any; me: any; done: () => void }) {
  const { busy, run } = useAction();
  const [amt, setAmt] = useState(a.minNext);
  useEffect(() => { setAmt(a.minNext); }, [a.id, a.minNext]);
  const vs = useMemo(() => ({ pct: (amt - Number(a.market_price)) / Math.max(1, Number(a.market_price)) }), [amt, a.market_price]);
  return (
    <div className="ppanel fadein" key={a.id}>
      <header><b>{a.emoji} {a.title}</b><span className={`pill ${a.status === 'active' ? 'listed' : ''}`}>{a.status === 'active' ? 'Açık' : a.status === 'sold' ? 'Satıldı' : a.status === 'expired' ? 'Teklifsiz bitti' : a.status === 'failed' ? 'Devir başarısız' : 'Geri çekildi'}</span></header>
      <small className="muted">{a.typeName} · {a.detail}</small>
      <div className="row2">
        <Stat label={a.highest_bid ? 'En yüksek teklif' : 'Başlangıç fiyatı'} value={<Money v={a.current} compact={false} />} sub={a.leader_name ? `Önde: ${a.leader_name}` : 'Henüz teklif yok'} />
        <Stat label="Piyasa ortalaması" value={tl(a.market_price)} sub={<VsBadge vs={a.vs} />} />
      </div>
      <div className="row2">
        <Stat label="Kalan süre" value={<Countdown to={a.ends_at} done="bitti" />} sub="Son 60 sn'de teklif gelirse 60 sn uzar" />
        {a.buy_now ? <Stat label="Hemen al" value={tl(a.buy_now)} /> : <Stat label="Teklif sayısı" value={a.bid_count} />}
      </div>
      {a.status === 'active' && !a.mine && (
        <>
          <MoneyInput label={`Teklifin (en az ${tl(a.minNext)})`} value={amt} onChange={setAmt} step={10000} />
          <div className="seg small">{[0, 0.05, 0.1, 0.25].map((k) => <button key={k} onClick={() => setAmt(Math.ceil(a.minNext * (1 + k) / 100) * 100)}>{k ? `+%${k * 100}` : 'En az'}</button>)}<button onClick={() => setAmt(Number(a.market_price))}>Piyasa</button></div>
          <p className={`small ${vs.pct < 0 ? 'ok' : vs.pct > 0.1 ? 'bad' : ''}`}>Teklifin piyasa ortalamasının {vs.pct < 0 ? `%${Math.round(-vs.pct * 100)} altında` : `%${Math.round(vs.pct * 100)} üstünde`}.</p>
          <button className="primary wide" disabled={!!busy || amt < a.minNext || amt > me.kpi.cash + (a.leading ? Number(a.highest_bid) : 0)} onClick={() => run('bid', () => post<any>(`/api/mezat/${a.id}/bid`, { amount: amt }), (r) => r.bought ? 'Satın aldın!' : r.extended ? 'Teklif verildi; süre 60 sn uzadı' : 'Teklif verildi (tutar emanete alındı)').then((r) => r && done())}>⚒ Teklif ver</button>
          {a.buy_now && <button className="wide" disabled={!!busy || Number(a.buy_now) > me.kpi.cash} onClick={() => run('bn', () => post<any>(`/api/mezat/${a.id}/buy-now`), (r) => r.bought ? `Satın alındı: ${tl(r.amount)}` : `Devir yapılamadı: ${r.reason}`).then((r) => r && done())}>⚡ Hemen al · {tl(a.buy_now, true)}</button>}
          <p className="muted small">Teklif tutarı emanete alınır; teklifin geçilirse anında iade edilir. Kazanırsan devir otomatik yapılır.</p>
        </>
      )}
      {a.mine && a.status === 'active' && (a.bid_count === 0
        ? <button className="wide" disabled={!!busy} onClick={() => run('c', () => post(`/api/mezat/${a.id}/cancel`), 'İlan geri çekildi').then((r) => r && done())}>İlanı geri çek</button>
        : <p className="muted small">Teklif almış ilan geri çekilemez.</p>)}
      {a.fail_reason && <p className="warn small">{a.fail_reason}</p>}
    </div>
  );
}

function MyList({ list, empty, me, done, bids }: { list: any[]; empty: string; me: any; done: () => void; bids?: boolean }) {
  const [sel, setSel] = useState<string | null>(null);
  const a = list.find((x) => x.id === sel);
  if (!list.length) return <div className="panel"><Empty title={empty}>Açık mezatlar sekmesinden fırsatları izle.</Empty></div>;
  return (
    <div className="mz-grid">
      <div className="auclist">{list.map((x, i) => (
        <div key={x.id}>
          <AuctionCard a={{ ...x, leading: bids ? x.my_status === 'leading' && x.status === 'active' : x.leading }} i={i} on={sel === x.id} onClick={() => setSel(x.id)} />
          {bids && <small className={`mybid ${x.my_status}`}>Senin teklifin {tl(x.my_amount, true)} · {x.status !== 'active' ? (x.buyer_company_id === me.company.id ? '🏆 Kazandın' : 'Kapandı') : x.my_status === 'leading' ? '👑 Öndesin' : 'Geçildin'}</small>}
          {!bids && x.status === 'sold' && <small className="mybid won">Satıldı: {tl(x.final_price, true)} → {x.buyer_name}</small>}
        </div>
      ))}</div>
      <aside className="panel aucdetail">{a ? <AuctionDetail a={{ ...a, mine: !bids }} me={me} done={done} /> : <p className="muted">Bir ilana dokun.</p>}</aside>
    </div>
  );
}

function SellForm({ me, done }: { me: any; done: () => void }) {
  const { data } = usePoll(() => get('/api/mezat/sellable'), 15000);
  const [type, setType] = useState<'goods' | 'parcel' | 'project' | 'vehicle'>('goods');
  const [ref, setRef] = useState('');
  const [qty, setQty] = useState(1);
  const [start, setStart] = useState(0);
  const [buyNow, setBuyNow] = useState(0);
  const [dur, setDur] = useState(30);
  const { busy, run } = useAction();
  const list: any[] = data ? (data as any)[{ goods: 'goods', parcel: 'parcels', project: 'projects', vehicle: 'vehicles' }[type]] : [];
  const item = list.find((x) => x.ref === ref);
  const market = item ? (type === 'goods' ? Math.round(item.market * qty) : item.market) : 0;
  useEffect(() => { setRef(list[0]?.ref ?? ''); }, [type, data]);
  useEffect(() => { if (item) { setStart(Math.round(market * 0.9 / 10000) * 10000 || 10000); setBuyNow(Math.round(market * 1.1 / 10000) * 10000); if (type === 'goods') setQty(Math.min(item.qty, Math.max(1, Math.floor(item.qty)))); } }, [ref]);
  useEffect(() => { if (item) { setStart(Math.round(market * 0.9 / 10000) * 10000 || 10000); setBuyNow(Math.round(market * 1.1 / 10000) * 10000); } }, [qty]);
  if (!data) return <div className="panel">Yükleniyor…</div>;
  const pct = (v: number) => (market ? Math.round(((v - market) / market) * 100) : 0);
  return (
    <div className="fin-grid">
      <div className="panel slidein">
        <h3>➕ Mezata çıkar</h3>
        <div className="seg">{Object.entries(data.types).map(([k, t]: any) => <button key={k} className={type === k ? 'on' : ''} onClick={() => setType(k)}>{t.emoji} {t.name}</button>)}</div>
        <p className="muted small">{data.types[type].info}</p>
        {list.length === 0 ? <Empty title="Satılabilir varlığın yok">{type === 'goods' ? 'Hasat et veya tesis üret.' : type === 'parcel' ? 'Boş bir arsan olmalı.' : type === 'project' ? 'İnşaatı süren bir projen olmalı.' : 'Garajında boşta bir araç olmalı.'}</Empty> : (
          <>
            <label className="field"><span>Varlık</span>
              <select value={ref} onChange={(e) => setRef(e.target.value)}>{list.map((x) => <option key={x.ref} value={x.ref}>{x.title}{x.detail ? ` — ${x.detail}` : ''}{type === 'goods' ? ` (${x.qty.toLocaleString('tr-TR')} ${x.unit})` : ''}</option>)}</select>
            </label>
            {type === 'goods' && item && <label className="field"><span>Miktar ({item.unit}, en çok {item.qty.toLocaleString('tr-TR')})</span><input type="number" min={0.001} max={item.qty} step={1} value={qty} onChange={(e) => setQty(Math.min(item.qty, Number(e.target.value)))} /></label>}
            {item && (
              <div className="mkt fadein">
                <div><span>Piyasa ortalaması</span><b>{tl(market)}</b></div>
                <div><span>Senin maliyetin (defter)</span><b>{tl(type === 'goods' ? Math.round(item.book / item.qty * qty) : item.book)}</b></div>
              </div>
            )}
            <MoneyInput label={`Başlangıç fiyatı (${pct(start) >= 0 ? '+' : ''}${pct(start)}% piyasaya göre)`} value={start} onChange={setStart} step={10000} />
            <div className="seg small">{[-0.3, -0.15, 0, 0.15].map((k) => <button key={k} onClick={() => setStart(Math.max(10000, Math.round(market * (1 + k) / 10000) * 10000))}>{k === 0 ? 'Piyasa' : `${k > 0 ? '+' : ''}${k * 100}%`}</button>)}</div>
            <MoneyInput label={`"Hemen al" fiyatı (0 = yok; ${pct(buyNow) >= 0 ? '+' : ''}${pct(buyNow)}%)`} value={buyNow} onChange={setBuyNow} step={10000} />
            <div className="field"><span>Süre</span><div className="seg">{data.rules.durationsMin.map((d: number) => <button key={d} className={dur === d ? 'on' : ''} onClick={() => setDur(d)}>{d < 60 ? `${d} dk` : `${d / 60} sa`}</button>)}</div></div>
            <p className="muted small">Satış olursa %{data.rules.feePct * 100} komisyon kesilir. Teklif gelmezse varlık sana geri döner. Teklif almış ilan geri çekilemez.</p>
            <button className="primary wide" disabled={!!busy || !item || start < 10000 || (buyNow > 0 && buyNow < start)} onClick={() => run('sell', () => post<any>('/api/mezat', { type, ref, qty: type === 'goods' ? qty : undefined, startPrice: start, buyNow: buyNow > 0 ? buyNow : null, durationMin: dur }), (r) => `İlan açıldı · ${r.vs.label}`).then((r) => r && done())}>⚒ Mezata çıkar</button>
          </>
        )}
      </div>
      <div className="panel slidein d1 mzinfo">
        <h3>Mezat nasıl işler?</h3>
        <ol>
          <li>Ürün, arsa, <b>yarım kalmış inşaat</b> veya araç seç; başlangıç ve istersen "hemen al" fiyatı koy.</li>
          <li>Her ilanda <b>piyasa ortalaması</b> görünür; fiyatın piyasanın altında mı üstünde mi anında yazılır.</li>
          <li>Alıcılar en az %2 artırarak teklif verir; teklif parası emanete alınır, geçilince iade edilir.</li>
          <li>Son 60 saniyede gelen teklif süreyi 60 saniye uzatır (son saniye kapma yok).</li>
          <li>Süre bitince en yüksek teklif kazanır; para ve varlık aynı anda el değiştirir.</li>
          <li>Yarım kalmış inşaatı alan, kaldığı yerden devam eder (alıcının şubesi ve proje sınırı olmalı).</li>
        </ol>
      </div>
    </div>
  );
}
