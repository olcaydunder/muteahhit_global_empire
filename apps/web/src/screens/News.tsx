import { useState } from 'react';
import { get } from '../api';
import { Countdown, Empty, usePoll } from '../ui';

const pct = (v: number) => `${v > 0 ? '+' : ''}${v.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}%`;
/** Etki rozetleri: arsa, daire, talep, inşaat maliyeti, kredi faizi, hasar. Maliyet ve faiz artışı kötü (kırmızı) sayılır. */
function Chips({ n }: { n: any }) {
  const chip = (label: string, v: number, goodUp: boolean, unit = '%') => v !== 0 && (
    <span key={label} className={`fxchip ${(v > 0) === goodUp ? 'up' : 'down'}`}>{label} {unit === '%' ? pct(v) : `${v > 0 ? '+' : ''}${v.toLocaleString('tr-TR')} puan`}</span>
  );
  return (
    <div className="fxchips">
      {chip('🗺 Arsa', n.land, true)}{chip('🏢 Daire', n.sale, true)}{chip('👥 Talep', n.demand, true)}{chip('🧱 İnşaat maliyeti', n.build, false)}{chip('🏦 Kredi faizi', n.rate, false, 'puan')}
      {n.damage > 0 && <span className="fxchip down">💥 Hasar %{n.damage.toLocaleString('tr-TR')}</span>}
    </div>
  );
}
function Card({ n, past }: { n: any; past?: boolean }) {
  return (
    <article className={`newscard ${n.cat}${n.affectsMe ? ' mine' : ''}${past ? ' past' : ''}`} style={{ ['--nc' as any]: n.color }}>
      <div className="newsico"><span>{n.icon}</span></div>
      <div className="newsbody">
        <div className="newsmeta"><em style={{ color: n.color }}>{n.catName}</em><span>📍 {n.place}</span>{n.affectsMe && <b className="minebadge">Seni etkiliyor</b>}</div>
        <h4>{n.title}</h4>
        <p className="small">{n.body}</p>
        <Chips n={n} />
        {!past && <p className="small tip">💡 {n.tip}</p>}
        {n.damagedAssets > 0 && <p className="small warn">Bölgede {n.damagedAssets} tesis ve şantiye hasar gördü.</p>}
        <small className="muted">{past ? `Sona erdi: ${new Date(n.endsAt).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : <>Etkisi bitiyor: <Countdown to={n.endsAt} /></>}</small>
      </div>
    </article>
  );
}

/** Haberler: yürürlükteki ülke haberleri ve afetler; bölgesel fiyat ve finans etkileri. */
export function NewsView() {
  const { data } = usePoll(() => get('/api/news'), 15000);
  const [cat, setCat] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  if (!data) return <div className="panel full">Haberler yükleniyor…</div>;
  const act = data.active.filter((n: any) => (!cat || n.cat === cat) && (!onlyMine || n.affectsMe));
  const mineCount = data.active.filter((n: any) => n.affectsMe).length;
  return (
    <div className="newsview">
      <section className="panel newshead slidein">
        <div className="hrow"><h3>📰 Ülke haberleri <span className="livedot" aria-hidden /></h3><span className="muted small">{data.active.length} haber yürürlükte · {mineCount} tanesi seni etkiliyor</span></div>
        <p className="muted small">İmar kararları, yatırımlar, afetler ve ekonomi haberleri bulunduğu yerde arsa fiyatını, daire değerini, alıcı talebini, inşaat maliyetini ve kredi faizini değiştirir. Etki, haber sona erene kadar sürer. Yaklaşık {data.slotMinutes} dakikada bir yeni haber gelir.</p>
        <div className="chips">
          <button className={!cat ? 'on' : ''} onClick={() => setCat('')}>Tümü</button>
          {Object.entries(data.cats).map(([k, v]: any) => <button key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{v.name}</button>)}
          <label className="small"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> Yalnız beni etkileyenler</label>
        </div>
      </section>
      <section className="newslist">
        {act.length === 0 ? <div className="panel"><Empty title="Bu süzgeçte yürürlükte haber yok." /></div> : act.map((n: any) => <Card key={n.id} n={n} />)}
      </section>
      {data.past.length > 0 && (
        <section className="panel">
          <h3>Geçmiş haberler</h3>
          <div className="newslist pastlist">{data.past.slice(0, 12).map((n: any) => <Card key={n.id} n={n} past />)}</div>
        </section>
      )}
    </div>
  );
}

/** Panel şeridi: en güncel üç haber; dokununca Haberler ekranı açılır. */
export function NewsTicker({ open }: { open: () => void }) {
  const { data } = usePoll(() => get('/api/news'), 20000);
  if (!data || !data.active.length) return null;
  const top = [...data.active].sort((a: any, b: any) => Number(b.affectsMe) - Number(a.affectsMe) || b.id - a.id).slice(0, 3);
  return (
    <section className="panel newsticker slidein" onClick={open} role="button" tabIndex={0}>
      <div className="hrow"><h3>📰 Haberler <span className="livedot" aria-hidden /></h3><span className="muted small">Tümünü gör ›</span></div>
      <ul>
        {top.map((n: any) => (
          <li key={n.id}><span className="tico" style={{ background: n.color }}>{n.icon}</span><span className="ttext"><b>{n.title}</b>{n.affectsMe && <em className="minebadge">Seni etkiliyor</em>}<Chips n={n} /></span></li>
        ))}
      </ul>
    </section>
  );
}
