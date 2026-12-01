import { useMemo, useState } from 'react';
import { get, post } from '../api';
import { Bar, Countdown, Empty, Stat, formatDuration, tl, useAction, useNow, usePoll } from '../ui';

type Tab = 'tesisler' | 'yeni' | 'depo' | 'pazar' | 'arge';
const ICON: Record<string, string> = {
  Tarım: '🌾', Hayvancılık: '🐄', Ormancılık: '🌲', Madencilik: '⛏', 'Yapı malzemeleri': '🧱', Metal: '🔩', Kimya: '⚗', Tekstil: '🧵', Mobilya: '🪑',
  Gıda: '🍞', Enerji: '⚡', Otomotiv: '🚗', Lojistik: '🚚', 'İnşaat hizmetleri': '🏗', Turizm: '🏨', Perakende: '🛒', Teknoloji: '💻', Sağlık: '🩺', Eğitim: '🎓', Hizmet: '🧰',
};
const qtyFmt = (q: number) => q.toLocaleString('tr-TR', { maximumFractionDigits: q < 10 ? 2 : 0 });

export function IndustryView({ me, refresh }: { me: any; refresh: () => void }) {
  const [tab, setTab] = useState<Tab>('tesisler');
  const { data, reload } = usePoll(() => get('/api/industry'), 4000);
  const done = () => { reload(); refresh(); };
  return (
    <div className="industry">
      <div className="seg tabs5">
        {([['tesisler', 'Tesislerim'], ['yeni', 'Yeni tesis kur'], ['depo', 'Depo'], ['pazar', 'Dünya pazarı'], ['arge', 'Ar-Ge']] as [Tab, string][]).map(([id, t]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{t}{id === 'tesisler' && data ? ` (${data.facilities.length})` : ''}</button>
        ))}
      </div>
      <div className="ind-body">
        {!data ? <div className="panel">Yükleniyor…</div> : (
          <>
            {tab === 'tesisler' && <Facilities d={data} onChange={done} goNew={() => setTab('yeni')} goMarket={() => setTab('pazar')} />}
            {tab === 'yeni' && <NewFacility d={data} me={me} onChange={() => { done(); setTab('tesisler'); }} />}
            {tab === 'depo' && <Warehouse d={data} onChange={done} />}
            {tab === 'pazar' && <WorldMarket me={me} onChange={done} />}
            {tab === 'arge' && <Research d={data} me={me} onChange={done} />}
          </>
        )}
      </div>
    </div>
  );
}

function Facilities({ d, onChange, goNew, goMarket }: { d: any; onChange: () => void; goNew: () => void; goMarket: () => void }) {
  const { busy, run } = useAction();
  const now = useNow(1000);
  if (!d.facilities.length) return <div className="panel"><Empty title="Henüz tesisin yok">Tarladan fabrikaya, otelden rent a car’a kadar 100’den fazla sektörden birini seç.<br /><button className="primary" onClick={goNew}>Yeni tesis kur</button></Empty></div>;
  return (
    <div className="fac-grid">
      {d.facilities.map((f: any) => {
        const next = new Date(f.nextCycleAt).getTime();
        const prog = f.status === 'active' ? 1 - Math.max(0, next - now) / f.cycleMs : 0;
        return (
          <div key={f.id} className={`panel fac ${f.status} ${f.starved ? 'starved' : ''}`}>
            <header><b>{ICON[f.category] ?? '🏭'} {f.name}</b><span className={`pill ${f.status === 'active' ? 'ready' : f.status === 'building' ? 'construction' : ''}`}>{{ building: 'Kuruluyor', active: f.starved ? 'Hammadde yok' : 'Üretimde', paused: 'Durduruldu' }[f.status as string]}</span></header>
            <small className="muted">{f.sectorName} · {f.siteName}{f.parcelId ? ` · parsel ${f.parcelId}` : ''} · Seviye {f.level}</small>
            {f.status === 'building' && <div className="callout">Kurulum bitiyor: <b><Countdown to={f.readyAt} /></b></div>}
            {f.status === 'active' && <div className="cycle"><Bar value={prog} tone={f.starved ? 'bad' : 'ok'} /><small>{f.starved ? 'Girdi bekleniyor' : `Sonraki parti ${formatDuration(Math.max(0, next - now))}`}</small></div>}
            <div className="io">
              <div><span>Döngü başına</span><b>+{qtyFmt(f.output.perCycle)} {f.output.unit === 'hizmet' ? '' : f.output.unit} {f.output.name}</b>{f.output.service && <small>Anında satılır</small>}</div>
              {f.inputs.length > 0 && <div><span>Girdi</span>{f.inputs.map((i: any) => <b key={i.sku}>−{qtyFmt(i.qty)} {i.unit} {i.name}</b>)}</div>}
            </div>
            <div className="facts">
              <div><span>Günlük gider</span><b>{tl(f.opexDay, true)}</b></div>
              <div><span>Defter değeri</span><b>{tl(f.bookValue, true)}</b></div>
              <div><span>Toplam üretim</span><b>{qtyFmt(f.produced)}</b></div>
              <div><span>Döngü</span><b>{formatDuration(f.cycleMs)}</b></div>
            </div>
            {(f.canAutoBuy || f.canAutoSell) && (
              <div className="autos">
                {f.canAutoBuy && <label className="check"><input type="checkbox" checked={f.autoBuy} disabled={!!busy} onChange={(e) => run('ab', () => post(`/api/facilities/${f.id}/automation`, { autoBuy: e.target.checked }), e.target.checked ? 'Eksik girdi pazardan otomatik alınacak' : 'Otomatik alım kapandı').then((r) => r && onChange())} /><span>Eksik girdiyi otomatik al</span></label>}
                {f.canAutoSell && <label className="check"><input type="checkbox" checked={f.autoSell} disabled={!!busy} onChange={(e) => run('as', () => post(`/api/facilities/${f.id}/automation`, { autoSell: e.target.checked }), e.target.checked ? 'Ürün üretildikçe otomatik satılacak' : 'Otomatik satış kapandı').then((r) => r && onChange())} /><span>Üretileni otomatik sat</span></label>}
              </div>
            )}
            <div className="actions">
              {f.upgradeCost != null && <button disabled={!!busy || f.status === 'building'} onClick={() => run('up', () => post(`/api/facilities/${f.id}/upgrade`), 'Tesis yükseltildi').then((r) => r && onChange())}>Seviye {f.level + 1} · {tl(f.upgradeCost, true)}</button>}
              {f.status === 'active' && <button className="ghost" disabled={!!busy} onClick={() => run('p', () => post(`/api/facilities/${f.id}/pause`), 'Üretim durduruldu').then((r) => r && onChange())}>Durdur</button>}
              {f.status === 'paused' && <button className="primary" disabled={!!busy} onClick={() => run('r', () => post(`/api/facilities/${f.id}/resume`), 'Üretim başladı').then((r) => r && onChange())}>Başlat</button>}
              {f.starved && <button className="primary" onClick={goMarket}>Girdi al</button>}
              <button className="ghost" disabled={!!busy} onClick={() => confirm(`${f.name} kapatılsın mı? Ekipman ${tl(f.salvage)} karşılığında satılır.`) && run('c', () => post(`/api/facilities/${f.id}/close`), 'Tesis kapatıldı').then((r) => r && onChange())}>Kapat</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function NewFacility({ d, me, onChange }: { d: any; me: any; onChange: () => void }) {
  const { data } = usePoll(() => get('/api/sectors'), 600000);
  const [cat, setCat] = useState<string>('Hepsi');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<any>(null);
  const [parcel, setParcel] = useState<string>('');
  const { busy, run } = useAction();
  const list = useMemo(() => (data?.sectors ?? []).filter((s: any) => (cat === 'Hepsi' || s.category === cat) && (!q || `${s.name} ${s.facility} ${s.output.name}`.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')))), [data, cat, q]);
  if (!data) return <div className="panel">Yükleniyor…</div>;
  return (
    <div className="newfac">
      <div className="panel catalog">
        <div className="cat-tools">
          <input placeholder={`${data.sectors.length} sektörde ara: un, otel, rent a car…`} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="chips">{['Hepsi', ...data.categories].map((c: string) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{ICON[c] ?? ''} {c}</button>)}</div>
        </div>
        <div className="sec-list">
          {list.map((s: any) => {
            const noLic = !!s.license && !(d.diplomas ?? []).includes(s.license.id);
            const locked = me.company.reputation < s.minReputation || noLic;
            return (
              <button key={s.id} className={`sec ${sel?.id === s.id ? 'on' : ''} ${locked ? 'locked' : ''}`} onClick={() => { setSel(s); setParcel(''); }}>
                <b>{ICON[s.category]} {s.name}</b>
                <small>{s.facility} · {s.siteName}</small>
                <span>{tl(s.setupCost, true)} kurulum · ≈{tl(s.estDayNet, true)}/gün</span>
                {noLic ? <i>🎓 {s.license.title} diploması</i> : locked && <i>🔒 İtibar {s.minReputation}</i>}
              </button>
            );
          })}
          {!list.length && <Empty title="Eşleşen sektör yok" />}
        </div>
      </div>
      <aside className="rightpanel">
        {sel ? (
          <>
            <h3>{ICON[sel.category]} {sel.name}</h3>
            <small className="muted">{sel.facility} · {sel.siteName} · {sel.category}</small>
            <div className="facts">
              <div><span>Kurulum</span><b>{tl(sel.setupCost)}</b></div>
              <div><span>Günlük gider</span><b>{tl(sel.opexDay)}</b></div>
              <div><span>Döngü</span><b>{formatDuration(sel.cycleMin * 6000)}</b></div>
              <div><span>Ürün fiyatı</span><b>{tl(sel.output.price)}/{sel.output.unit === 'hizmet' ? 'iş' : sel.output.unit}</b></div>
              <div><span>Tahmini net</span><b className={sel.estDayNet > 0 ? 'ok' : 'bad'}>{tl(sel.estDayNet)}/gün</b></div>
              <div><span>Geri dönüş</span><b>{sel.paybackDays ? `≈${sel.paybackDays} oyun günü` : '—'}</b></div>
            </div>
            <div className="io">
              <div><span>Üretir</span><b>{qtyFmt(sel.output.perCycle)} {sel.output.unit === 'hizmet' ? '' : sel.output.unit} {sel.output.name}</b>{sel.output.service && <small>Hizmet: üretildiği anda satılır</small>}</div>
              <div><span>Girdiler (1 birim için)</span>{sel.inputs.length ? sel.inputs.map((i: any) => <b key={i.sku}>{qtyFmt(i.qty)} {i.unit} {i.name}</b>) : <b>Yok</b>}</div>
            </div>
            <p className="muted small">Tahmin, girdilerin pazardan alındığı ve ürünün taban fiyattan satıldığı varsayımıyla hesaplanır. Girdiyi kendin üretirsen kâr artar; çok satılan üründe fiyat düşer.</p>
            {sel.site === 'osb' && d.industrialParcels.length > 0 && (
              <label className="field"><span>Yer</span>
                <select value={parcel} onChange={(e) => setParcel(e.target.value)}>
                  <option value="">Organize sanayi (kira gideri dahil)</option>
                  {d.industrialParcels.map((p: any) => <option key={p.id} value={p.id}>Kendi parselim {p.no} — gider %30 düşük</option>)}
                </select>
              </label>
            )}
            {sel.license && !(d.diplomas ?? []).includes(sel.license.id) && <p className="warn small">🎓 Bu işletmeyi açmak için {sel.license.title} diploması gerekir. Meslekler ekranından sınava gir: 30 soruda 21 doğru yeterli.</p>}
            <button className="primary wide" disabled={!!busy || me.company.reputation < sel.minReputation || me.kpi.cash < sel.setupCost || (!!sel.license && !(d.diplomas ?? []).includes(sel.license.id))} onClick={() => run('b', () => post<any>('/api/facilities', { sectorId: sel.id, parcelId: parcel || undefined }), (r: any) => `${r.name} kuruluyor`).then((r) => r && onChange())}>
              {me.company.reputation < sel.minReputation ? `İtibar ${sel.minReputation} gerekli` : me.kpi.cash < sel.setupCost ? 'Nakit yetersiz' : `Kur · ${tl(sel.setupCost, true)}`}
            </button>
          </>
        ) : <Empty title="Bir sektör seç">Soldaki listeden sektör seç; kurulum maliyeti, girdiler ve tahmini kâr burada görünür.</Empty>}
      </aside>
    </div>
  );
}

function Warehouse({ d, onChange }: { d: any; onChange: () => void }) {
  const { busy, run } = useAction();
  const [qty, setQty] = useState<Record<string, number>>({});
  if (!d.inventory.length) return <div className="panel"><Empty title="Depo boş">Tesislerin ürettiği mallar ve pazardan aldığın girdiler burada durur.</Empty></div>;
  const total = d.inventory.reduce((a: number, i: any) => a + i.qty * i.price, 0);
  return (
    <div className="panel">
      <div className="row3"><Stat label="Ürün çeşidi" value={d.inventory.length} /><Stat label="Defter değeri" value={tl(d.inventory.reduce((a: number, i: any) => a + i.value, 0), true)} /><Stat label="Bugünkü piyasa değeri" value={tl(total, true)} /></div>
      <table className="tbl">
        <thead><tr><th>Ürün</th><th>Miktar</th><th>Ort. maliyet</th><th>Piyasa fiyatı</th><th>Sat</th></tr></thead>
        <tbody>
          {d.inventory.map((i: any) => {
            const q = qty[i.sku] ?? i.qty;
            return (
              <tr key={i.sku}>
                <td>{i.name}</td><td>{qtyFmt(i.qty)} {i.unit}</td><td>{tl(i.qty ? i.value / i.qty : 0)}</td><td>{tl(i.price)}</td>
                <td className="sellcell">
                  <input type="number" min={0} max={i.qty} step="any" value={Number(q.toFixed(3))} onChange={(e) => setQty({ ...qty, [i.sku]: Math.max(0, Math.min(i.qty, Number(e.target.value) || 0)) })} />
                  <button className="primary" disabled={!!busy || q <= 0} onClick={() => run('s', () => post<any>('/api/goods/sell', { sku: i.sku, qty: q }), (r: any) => `${tl(r.total)} karşılığında satıldı (birim ${tl(r.unitPrice)})`).then((r) => r && onChange())}>Sat</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small">Aynı gün çok satılan üründe dünya fiyatı düşer (en fazla %50’ye). Ertesi oyun günü talep yenilenir.</p>
    </div>
  );
}

function WorldMarket({ me, onChange }: { me: any; onChange: () => void }) {
  const { data, reload } = usePoll(() => get('/api/world-market'), 6000);
  const { busy, run } = useAction();
  const [q, setQ] = useState('');
  const [buy, setBuy] = useState<Record<string, number>>({});
  if (!data) return <div className="panel">Yükleniyor…</div>;
  const rows = data.skus.filter((k: any) => !k.service && (!q || k.name.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr'))));
  return (
    <div className="panel">
      <div className="cat-tools"><input placeholder="Ürün ara…" value={q} onChange={(e) => setQ(e.target.value)} /><span className="muted small">Oyun günü {data.day} · fiyatlar tüm oyuncuların bugünkü satışına göre</span></div>
      <table className="tbl">
        <thead><tr><th>Ürün</th><th>Satış fiyatı</th><th>Talep</th><th>Alış (ithal)</th><th>Üreten sektörler</th><th>Al</th></tr></thead>
        <tbody>
          {rows.map((k: any) => {
            const ratio = Math.min(1, k.soldToday / k.dailyDemand);
            const amount = buy[k.id] ?? 1;
            return (
              <tr key={k.id}>
                <td>{k.name} <small className="muted">/{k.unit}</small></td>
                <td>{tl(k.price)} <small className={k.price < k.basePrice ? 'bad' : 'ok'}>{k.price < k.basePrice ? '▼' : '▲'}</small></td>
                <td className="w120"><Bar value={ratio} tone={ratio > 0.8 ? 'bad' : ratio > 0.5 ? 'warn' : 'ok'} /><small>{qtyFmt(k.soldToday)} / {qtyFmt(k.dailyDemand)}</small></td>
                <td>{k.importPrice ? tl(k.importPrice) : <small className="muted">Yalnız üretimle</small>}</td>
                <td className="small muted">{k.producers.slice(0, 2).join(', ') || 'İthal'}</td>
                <td className="sellcell">{k.importable && <>
                  <input type="number" min={0} step="any" value={amount} onChange={(e) => setBuy({ ...buy, [k.id]: Math.max(0, Number(e.target.value) || 0) })} />
                  <button disabled={!!busy || amount <= 0 || me.kpi.cash < k.importPrice * amount} onClick={() => run('b', () => post<any>('/api/goods/buy', { sku: k.id, qty: amount }), (r: any) => `${tl(r.total)} ödendi, depoya eklendi`).then((r) => { if (r) { reload(); onChange(); } })}>Al</button>
                </>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Research({ d, me, onChange }: { d: any; me: any; onChange: () => void }) {
  const { busy, run } = useAction();
  return (
    <div className="research">
      <div className="panel hero"><h3>Ar-Ge</h3><p className="muted">Her araştırma seviyesi o kategorideki tüm tesislerde üretimi %8 artırır, girdi kullanımını %3 azaltır. En çok 5 seviye.</p></div>
      {d.research.map((r: any) => (
        <div key={r.category} className="panel rcard">
          <b>{ICON[r.category]} {r.category}</b>
          <small className="muted">{r.sectors} sektör</small>
          <div className="dots">{Array.from({ length: 5 }).map((_, i) => <i key={i} className={i < r.level ? 'on' : ''} />)}</div>
          <small>Üretim +%{r.level * 8} · Girdi −%{r.level * 3}</small>
          {r.nextCost != null ? <button className="primary" disabled={!!busy || me.kpi.cash < r.nextCost} onClick={() => run('r', () => post('/api/research', { category: r.category }), `${r.category} araştırması tamamlandı`).then((x) => x && onChange())}>Seviye {r.level + 1} · {tl(r.nextCost, true)}</button> : <span className="ok">Tamamlandı</span>}
        </div>
      ))}
    </div>
  );
}
