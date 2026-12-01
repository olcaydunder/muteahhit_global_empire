import { useEffect, useMemo, useState } from 'react';
import { CONCRETE, CONTRACTORS, FINISHES, LAYOUTS, SALES } from '@mge/domain';
import { get, post, put, serverNow } from '../api';
import { Building } from '../Building';
import { Bar, Countdown, Empty, MoneyInput, STATUS_TR, Stat, formatDuration, m2, pct, tl, useAction, useNow, usePoll } from '../ui';

type Tab = 'tasarim' | 'santiye' | 'satis' | 'maliyet';

export function ProjectsView({ me, refresh, projectId, setProjectId, goMap }: { me: any; refresh: () => void; projectId: string | null; setProjectId: (id: string | null) => void; goMap: () => void }) {
  const list = me.projects as any[];
  useEffect(() => { if (!projectId && list.length) setProjectId(list[0].id); }, [projectId, list.length]);
  if (!list.length) return <div className="panel full"><Empty title="Henüz projen yok">Önce haritadan bir arsa al, sonra “Bu arsada proje başlat” de.<br /><button className="primary" onClick={goMap}>Haritaya git</button></Empty></div>;
  return (
    <div className="projects">
      <div className="ptabs">{list.map((p) => <button key={p.id} className={p.id === projectId ? 'on' : ''} onClick={() => setProjectId(p.id)}>{p.name}<span className={`pill ${p.status}`}>{STATUS_TR[p.status]}</span></button>)}</div>
      {projectId && <ProjectDetail key={projectId} id={projectId} me={me} refresh={refresh} />}
    </div>
  );
}

function ProjectDetail({ id, me, refresh }: { id: string; me: any; refresh: () => void }) {
  const { data, reload } = usePoll(() => get(`/api/projects/${id}`), 2000, [id]);
  const [tab, setTab] = useState<Tab | null>(null);
  const changed = () => { reload(); refresh(); };
  useEffect(() => {
    if (data && !tab) setTab(data.project.status === 'draft' ? 'tasarim' : ['ready', 'completed'].includes(data.project.status) ? 'satis' : 'santiye');
  }, [!!data]);
  if (!data) return <div className="panel full">Yükleniyor…</div>;
  const p = data.project;
  const t: Tab = tab ?? 'tasarim';
  return (
    <div className="pdetail">
      <div className="pmain">
        <div className="seg tabs4">
          {(['tasarim', 'santiye', 'satis', 'maliyet'] as Tab[]).map((x) => <button key={x} className={t === x ? 'on' : ''} onClick={() => setTab(x)}>{{ tasarim: 'Tasarım & ruhsat', santiye: 'Şantiye', satis: 'Satış', maliyet: 'Maliyet & kâr' }[x]}</button>)}
        </div>
        {t === 'tasarim' && <DesignTab d={data} me={me} onChange={changed} />}
        {t === 'santiye' && <SiteTab d={data} onChange={changed} />}
        {t === 'satis' && <SalesTab d={data} onChange={changed} />}
        {t === 'maliyet' && <CostTab d={data} />}
      </div>
      <aside className="rightpanel">
        <h3>{p.name}</h3>
        <span className={`pill ${p.status}`}>{STATUS_TR[p.status]}</span>
        <Building tasks={data.tasks} floors={p.design.floors} style={p.design.style} status={p.status} blocked={!!p.blocked_reason} unitsPerFloor={p.design.unitsPerFloor} compact />
        <div className="facts">
          <div><span>Semt</span><b>{data.district.name}</b></div>
          <div><span>Kat × daire</span><b>{p.design.floors} × {p.design.unitsPerFloor} ({p.design.layout})</b></div>
          {p.quality != null && <div><span>Kalite</span><b>{p.quality}/100</b></div>}
          <div><span>Harcanan</span><b>{tl(p.spent, true)}</b></div>
          {p.budget && <div><span>Bütçe</span><b>{tl(p.budget, true)}</b></div>}
          {p.status === 'construction' && <div><span>Kalan süre</span><b>{p.blocked_reason ? 'Durdu' : formatDuration(p.remainingSec * 1000)}</b></div>}
        </div>
        {p.status === 'construction' && <Bar value={p.progress} tone={p.blocked_reason ? 'bad' : 'acc'} />}
      </aside>
    </div>
  );
}

// ---------------- Tasarım ----------------
function DesignTab({ d, me, onChange }: { d: any; me: any; onChange: () => void }) {
  const p = d.project;
  const editable = p.status === 'draft';
  const [form, setForm] = useState(p.design);
  const [check, setCheck] = useState(d.check);
  const [cost, setCost] = useState(d.cost);
  const { busy, run } = useAction();
  useEffect(() => {
    if (!editable) return;
    const same = JSON.stringify(form) === JSON.stringify(p.design);
    if (same) { setCheck(d.check); setCost(d.cost); return; }
    const t = setTimeout(async () => {
      try { const r = await put(`/api/projects/${p.id}/design`, form); setCheck(r.check); onChange(); } catch { /* toast yerine anlık doğrulama yeterli */ }
    }, 350);
    return () => clearTimeout(t);
  }, [JSON.stringify(form)]);
  useEffect(() => { setCost(d.cost); setCheck(d.check); }, [d.cost?.construction, d.check?.valid, JSON.stringify(d.check?.errors)]);
  const set = (k: string, v: any) => setForm({ ...form, [k]: v });
  const mt = check.metrics;
  const geo = d.parcel;
  const totalCost = cost.construction + cost.permitFee;
  const estRevenue = mt.saleableM2 * d.district.saleM2;
  const land = Number(geo.acquired_price);
  return (
    <div className="design">
      <div className="panel dform">
        <h3>Tasarım {editable ? '' : '(kilitli)'}</h3>
        <fieldset disabled={!editable || !!busy}>
          <Stepper label="Kat sayısı" value={form.floors} min={1} max={30} onChange={(v) => set('floors', v)} hint={`İmar sınırı ${geo.max_floors}`} />
          <Stepper label="Taban oturumu (m²)" value={form.footprintM2} min={40} max={2000} step={5} onChange={(v) => set('footprintM2', v)} hint={`TAKS sınırı ${m2(mt.tabanLimitM2)} · çekme içi ${m2(mt.buildableRectM2)}`} />
          <Stepper label="Kat başına daire" value={form.unitsPerFloor} min={1} max={12} onChange={(v) => set('unitsPerFloor', v)} hint={`Kat satılabilir kapasite ${m2(mt.floorSaleableCapacityM2)}`} />
          <Choice label="Daire tipi" value={form.layout} options={LAYOUTS.map((l) => ({ id: l.id, text: `${l.id} · ${l.netM2} m²` }))} onChange={(v) => set('layout', v)} />
          <Choice label="Bitiş kalitesi" value={form.finish} options={FINISHES.map((f) => ({ id: f.id, text: `${f.name} ×${f.costMult}` }))} onChange={(v) => set('finish', v)} />
          <Choice label="Beton sınıfı" value={form.concrete} options={CONCRETE.map((c) => ({ id: c.id, text: c.label + (c.structural ? '' : ' ⚠') }))} onChange={(v) => set('concrete', v)} />
          <Choice label="Taşeron" value={form.contractor} options={CONTRACTORS.map((c) => ({ id: c.id, text: `${c.name.replace(' taşeron', '')} · hız ×${c.speed}` }))} onChange={(v) => set('contractor', v)} />
          <Choice label="Mimari üslup" value={form.style} options={[{ id: 'modern', text: 'Modern' }, { id: 'klasik', text: 'Klasik' }, { id: 'minimal', text: 'Minimal' }]} onChange={(v) => set('style', v)} />
        </fieldset>
        <p className="muted small">Beton sınıfları ve imar kuralları oyun kuralıdır; gerçek mühendislik tavsiyesi değildir.</p>
      </div>
      <div className="panel dcheck">
        <h3>İmar kontrolü {check.valid ? <span className="ok">✓ Uygun</span> : <span className="bad">✕ {check.errors.length} sorun</span>}</h3>
        {!check.valid && <ul className="errs">{check.errors.map((e: any, i: number) => <li key={i}><b>{e.code}</b> {e.message}</li>)}</ul>}
        <div className="meters">
          <Meter label="Emsal (KAKS)" used={mt.gbaM2} limit={mt.emsalLimitM2} />
          <Meter label="Taban (TAKS)" used={form.footprintM2} limit={mt.tabanLimitM2} />
          <Meter label="Kat" used={form.floors} limit={geo.max_floors} unit="" />
        </div>
        <div className="row3">
          <Stat label="Daire" value={mt.units} sub={`${m2(mt.saleableM2)} satılabilir`} />
          <Stat label="İnşaat maliyeti" value={tl(cost.construction, true)} sub={`Ruhsat/proje ${tl(cost.permitFee, true)}`} />
          <Stat label="Tahmini satış" value={tl(estRevenue, true)} sub={`Brüt kâr ≈ ${tl(estRevenue - totalCost - land, true)}`} tone={estRevenue - totalCost - land > 0 ? 'ok' : 'bad'} />
        </div>
        <table className="tbl mini"><tbody>{Object.entries(cost.lines).map(([k, v]: any) => <tr key={k}><td>{({ hafriyat: 'Hafriyat ve temel', kaba: 'Kaba yapı', cephe: 'Cephe ve çatı', mep: 'Tesisat', ince: 'İnce işler', ortak: 'Ortak alan ve peyzaj' } as any)[k] ?? k}</td><td>{tl(v)}</td></tr>)}</tbody></table>
        {editable && (
          <div className="actions">
            <button className="primary" disabled={!check.valid || !!busy || me.kpi.cash < cost.permitFee} onClick={() => run('permit', () => post(`/api/projects/${p.id}/permit`, {}, true), 'Ruhsat başvurusu yapıldı').then((r) => r && onChange())}>
              Ruhsat başvurusu yap · {tl(cost.permitFee, true)}
            </button>
            <button className="ghost" disabled={!!busy} onClick={() => confirm('Taslak proje iptal edilsin mi? Arsa sende kalır.') && run('cancel', () => post(`/api/projects/${p.id}/cancel`), 'Taslak iptal edildi').then((r) => r && onChange())}>Taslağı iptal et</button>
          </div>
        )}
        {p.status === 'permit_pending' && <div className="callout">Belediye inceliyor · kalan <b><Countdown to={p.permit_ready_at} done="sonuç hazırlanıyor" /></b></div>}
        {p.status === 'permitted' && <div className="callout ok">Ruhsat onaylandı. Şantiye sekmesinden inşaatı başlat.</div>}
      </div>
    </div>
  );
}

function Stepper({ label, value, onChange, min, max, step = 1, hint }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; hint?: string }) {
  return (
    <label className="field stepper">
      <span>{label}</span>
      <div><button type="button" onClick={() => onChange(Math.max(min, value - step))}>−</button><input inputMode="numeric" value={value} onChange={(e) => onChange(Math.max(0, Math.min(max, Number(e.target.value.replace(/\D/g, '')) || 0)))} /><button type="button" onClick={() => onChange(Math.min(max, value + step))}>+</button></div>
      {hint && <small>{hint}</small>}
    </label>
  );
}
function Choice({ label, value, options, onChange }: { label: string; value: string; options: { id: string; text: string }[]; onChange: (v: string) => void }) {
  return <div className="field"><span>{label}</span><div className="chips">{options.map((o) => <button type="button" key={o.id} className={o.id === value ? 'on' : ''} onClick={() => onChange(o.id)}>{o.text}</button>)}</div></div>;
}
function Meter({ label, used, limit, unit = ' m²' }: { label: string; used: number; limit: number; unit?: string }) {
  const r = limit ? used / limit : 0;
  return <div className="meter"><span>{label}</span><Bar value={Math.min(1, r)} tone={r > 1.0001 ? 'bad' : r > 0.92 ? 'warn' : 'ok'} /><small>{Math.round(used * 10) / 10}{unit} / {Math.round(limit * 10) / 10}{unit}</small></div>;
}

// ---------------- Şantiye ----------------
function SiteTab({ d, onChange }: { d: any; onChange: () => void }) {
  const p = d.project;
  const { busy, run } = useAction();
  useNow(1000);
  if (['draft', 'permit_pending'].includes(p.status)) return <div className="panel"><Empty title="Şantiye henüz açılmadı">Önce tasarımı tamamla ve ruhsat al.{p.status === 'permit_pending' && <> Ruhsata kalan: <b><Countdown to={p.permit_ready_at} /></b></>}</Empty></div>;
  const tasks = d.tasks as any[];
  const total = tasks.reduce((a, t) => a + Number(t.cost), 0);
  return (
    <div className="site">
      <div className="panel sitevis">
        <Building tasks={tasks} floors={p.design.floors} style={p.design.style} status={p.status} blocked={!!p.blocked_reason} unitsPerFloor={p.design.unitsPerFloor} />
        {p.status === 'permitted' && (
          <div className="callout">
            <p>Ruhsat hazır. İnşaatı başlatınca arsa projeye tahsis edilir; her iş kalemi bitince hakedişi kasadan ödenir. Nakit yetmezse taşeron durur.</p>
            <button className="primary" disabled={!!busy} onClick={() => run('start', () => post(`/api/projects/${p.id}/start`, {}, true), 'İnşaat başladı').then((r) => r && onChange())}>İnşaatı başlat · bütçe ≈ {tl(d.cost.construction, true)}</button>
          </div>
        )}
        {p.blocked_reason && <div className="callout bad">Hakediş ödenemedi; şantiye durdu. Finans ekranından borcu öde veya kredi kullan.</div>}
        {p.status === 'construction' && !p.blocked_reason && <div className="sitebar"><Bar value={p.progress} /><span>%{Math.round(p.progress * 100)} · kalan {formatDuration(p.remainingSec * 1000)}</span></div>}
      </div>
      <div className="panel wbs">
        <h3>İş programı (WBS)</h3>
        <table className="tbl">
          <thead><tr><th>Kod</th><th>İş kalemi</th><th>Durum</th><th>İlerleme</th><th>Hakediş</th></tr></thead>
          <tbody>
            {tasks.map((t) => {
              const prog = t.status === 'done' ? 1 : Number(t.done_work) / Number(t.total_work);
              const left = (Number(t.total_work) - Number(t.done_work)) / Number(t.rate);
              return (
                <tr key={t.id} className={t.status}>
                  <td>{t.code}</td><td>{t.name}</td>
                  <td>{t.status === 'done' ? '✓ Bitti' : t.status === 'active' ? (p.blocked_reason ? 'Durdu' : 'Sürüyor') : 'Bekliyor'}</td>
                  <td className="w120"><Bar value={prog} tone={t.status === 'done' ? 'ok' : 'acc'} />{t.status === 'active' && !p.blocked_reason && <small>{formatDuration(left * 1000)}</small>}</td>
                  <td>{tl(t.cost, true)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr><td colSpan={4}>Toplam yapım bedeli</td><td>{tl(total, true)}</td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}

// ---------------- Satış ----------------
function SalesTab({ d, onChange }: { d: any; onChange: () => void }) {
  const p = d.project;
  const { busy, run } = useAction();
  const now = useNow(500);
  const [sel, setSel] = useState<string | null>(null);
  if (!['ready', 'completed'].includes(p.status)) return <div className="panel"><Empty title="Satış henüz açılamaz">Satış yalnızca inşaatı bitmiş ve kalite kontrolünden geçmiş projede açılır.</Empty></div>;
  const units = d.units as any[];
  const waiting = d.leads.filter((l: any) => l.status === 'WAITING');
  const active = d.leads.filter((l: any) => l.status === 'IN_NEGOTIATION');
  const closed = d.leads.filter((l: any) => !['WAITING', 'IN_NEGOTIATION'].includes(l.status)).slice(0, 8);
  const q = d.queue;
  const sold = units.filter((u) => u.status === 'sold');
  const priceAll = (body: any, msg: string) => run('price', () => post(`/api/projects/${p.id}/prices`, body), msg).then((r) => r && onChange());
  const nextIn = q?.next_arrival_at ? new Date(q.next_arrival_at).getTime() - now : null;
  return (
    <div className="sales">
      <div className="panel salesq">
        <header className="sq-head">
          <h3>Müşteri kuyruğu</h3>
          <span className="muted">{q?.enabled ? (q.pending_count >= SALES.maxWaiting ? 'Kuyruk dolu (5/5): yeni müşteri, biri ayrılınca gelir' : `Sıradaki müşteri: ${nextIn != null ? (nextIn <= 0 ? 'geliyor…' : formatDuration(nextIn)) : '—'}`) : 'Satış kapalı'}</span>
          <button className={q?.enabled ? '' : 'primary'} disabled={!!busy || p.status === 'completed'} onClick={() => run('list', () => post(`/api/projects/${p.id}/listing`, { enabled: !q?.enabled }), q?.enabled ? 'Satış kapatıldı' : 'Satış açıldı').then((r) => r && onChange())}>{q?.enabled ? 'Satışı durdur' : 'Satışa aç'}</button>
        </header>
        <div className="slots">
          {Array.from({ length: SALES.maxWaiting }).map((_, i) => {
            const l = waiting[i];
            if (!l) return <div key={i} className="slot empty">Boş</div>;
            const left = new Date(l.expires_at).getTime() - now;
            return (
              <div key={l.id} className="slot">
                <b>{l.name}</b><small>{l.profile_name}</small>
                <span>{l.pref_layout} arıyor · {l.credit ? 'kredili' : 'peşin'} · %{l.down_pct} peşinat</span>
                <span className="range">{tl(l.visible_low, true)} – {tl(l.visible_high, true)}</span>
                <Bar value={Math.max(0, left / SALES.leadLifetimeMs)} tone={left < 60000 ? 'bad' : 'warn'} />
                <small>{formatDuration(left)} bekler</small>
                <button className="primary" disabled={!!busy || active.length >= SALES.maxActivePerPlayer} onClick={() => run('claim', () => post(`/api/leads/${l.id}/claim`)).then((r) => { if (r) { setSel(l.id); onChange(); } })}>Görüş</button>
              </div>
            );
          })}
        </div>
        <AutoSales p={p} onChange={onChange} />
        {active.length >= SALES.maxActivePerPlayer && <p className="warn">Aynı anda en fazla {SALES.maxActivePerPlayer} görüşme yürütebilirsin.</p>}
        <div className="negs">
          {active.length ? active.map((l: any) => <Negotiation key={l.id} l={l} units={units} focus={sel === l.id} onChange={onChange} />) : <Empty title="Aktif görüşme yok">Kuyruktaki bir müşteriye “Görüş” de.</Empty>}
        </div>
        {closed.length > 0 && <div className="closed"><h4>Son görüşmeler</h4>{closed.map((l: any) => <div key={l.id} className={`cl ${l.status}`}><b>{l.name}</b> · {STATUS_TR[l.status]} {l.close_reason && <small>— {l.close_reason}</small>}</div>)}</div>}
      </div>
      <div className="panel units">
        <header className="sq-head">
          <h3>Daireler · {sold.length}/{units.length} satıldı</h3>
          <div className="seg small">
            <button disabled={!!busy} onClick={() => priceAll({ mode: 'market' }, 'Piyasa fiyatı uygulandı')}>Piyasa</button>
            <button disabled={!!busy} onClick={() => priceAll({ mode: 'pct', value: -5 }, 'Fiyatlar %5 indirildi')}>−%5</button>
            <button disabled={!!busy} onClick={() => priceAll({ mode: 'pct', value: 5 }, 'Fiyatlar %5 artırıldı')}>+%5</button>
            <button disabled={!!busy} onClick={() => priceAll({ mode: 'pct', value: 10 }, 'Fiyatlar %10 artırıldı')}>+%10</button>
          </div>
        </header>
        <table className="tbl">
          <thead><tr><th>Daire</th><th>Tip</th><th>Cephe</th><th>Piyasa</th><th>İlan</th><th>Maliyet</th><th>Durum</th><th /></tr></thead>
          <tbody>
            {units.map((u) => (
              <tr key={u.id} className={u.status}>
                <td>{u.code}</td><td>{u.layout} · {Number(u.net_m2)} m²</td><td>{u.orientation}</td>
                <td>{tl(u.market_value, true)}</td>
                <td>{u.status === 'sold' ? <b className="ok">{tl(u.sold_price, true)}</b> : tl(u.list_price, true)}</td>
                <td>{tl(u.cost_basis, true)}</td>
                <td>{u.status === 'sold' ? `Satıldı · ${u.buyer_name}` : u.status === 'rented' ? `Kirada · ${u.tenant_name} · ${tl(u.rent_day)}/gün` : { listed: 'İlanda', unlisted: 'İlanda değil' }[u.status as string] ?? u.status}</td>
                <td>{['listed', 'unlisted'].includes(u.status) && <button className="ghost small" disabled={!!busy} onClick={() => run('rent', () => post<any>(`/api/units/${u.id}/rent`), (r: any) => `Kiraya verildi: ${r.tenant}, günlük ${tl(r.rentDay)}`).then((r) => r && onChange())}>Kirala</button>}
                  {u.status === 'rented' && <button className="ghost small" disabled={!!busy} onClick={() => run('unrent', () => post(`/api/units/${u.id}/unrent`), 'Kiracı çıktı; daire satışa hazır').then((r) => r && onChange())}>Boşalt</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Negotiation({ l, units, focus, onChange }: { l: any; units: any[]; focus: boolean; onChange: () => void }) {
  const { busy, run } = useAction();
  const now = useNow(500);
  const listed = units.filter((u) => u.status === 'listed');
  const [unitId, setUnitId] = useState<string>(l.unit_id && listed.some((u) => u.id === l.unit_id) ? l.unit_id : listed[0]?.id);
  const unit = units.find((u) => u.id === unitId);
  const [price, setPrice] = useState<number>(Number(unit?.list_price ?? l.customer_offer));
  useEffect(() => { if (unit) setPrice(Number(unit.list_price)); }, [unitId]);
  const left = new Date(l.opened_at).getTime() + SALES.negotiationTimeoutMs - now;
  const last = l.offers[l.offers.length - 1];
  const respond = (body: any) => run('resp', () => post<any>(`/api/leads/${l.id}/respond`, body), (r: any) => r.outcome === 'sold' ? `Satış tamam: ${tl(r.price)} · kâr ${tl(r.profit)}` : r.outcome === 'counter' ? `Müşteri karşı teklif verdi: ${tl(r.counter)}` : r.outcome === 'lost' ? `Müşteri vazgeçti: ${r.reason}` : 'Görüşme kapandı').then((r) => r && onChange());
  return (
    <div className={`neg ${focus ? 'focus' : ''}`}>
      <header><b>{l.name}</b><small>{l.profile_name}</small><span className={left < 30000 ? 'bad' : 'muted'}>⏱ {formatDuration(left)}</span></header>
      <div className="negrow">
        <Stat label="Müşterinin teklifi" value={tl(l.customer_offer)} sub={`Bütçe aralığı ${tl(l.visible_low, true)} – ${tl(l.visible_high, true)}`} />
        <Stat label="Tur" value={`${l.rounds}/${SALES.maxRounds}`} sub={l.credit ? `Kredili · %${l.down_pct} peşinat` : 'Peşin ödeme'} />
      </div>
      <label className="field"><span>Daire</span>
        <select value={unitId} onChange={(e) => setUnitId(e.target.value)}>{listed.map((u) => <option key={u.id} value={u.id}>{u.code} · {u.layout} · {u.orientation} · ilan {tl(u.list_price, true)}{u.layout === l.pref_layout ? ' ★' : ''}</option>)}</select>
      </label>
      {l.offers.length > 0 && <ul className="hist">{l.offers.map((o: any) => <li key={o.round}>Tur {o.round + 1}: {tl(o.price, true)} → {o.outcome === 'counter' ? `karşı teklif ${tl(o.counter, true)}` : o.outcome === 'accept' ? 'kabul' : 'red'} <small>({pct(Number(o.probability))} · {o.reason})</small></li>)}</ul>}
      <MoneyInput label="Senin karşı teklifin" value={price} onChange={setPrice} step={10000} />
      {last && <small className="muted">Aynı fiyatı tekrar göndermek sonucu değiştirmez.</small>}
      <div className="actions">
        <button className="primary" disabled={!!busy || !unit} onClick={() => respond({ action: 'accept', unitId })}>Teklifi kabul et · {tl(l.customer_offer, true)}</button>
        <button disabled={!!busy || !unit} onClick={() => respond({ action: 'counter', unitId, price })}>Karşı teklif ver</button>
        <button className="ghost" disabled={!!busy} onClick={() => respond({ action: 'reject' })}>Reddet</button>
      </div>
    </div>
  );
}

// ---------------- Maliyet ----------------
function CostTab({ d }: { d: any }) {
  const p = d.project;
  const units = d.units as any[];
  const sold = units.filter((u) => u.status === 'sold');
  const revenue = sold.reduce((a, u) => a + Number(u.sold_price), 0);
  const basis = sold.reduce((a, u) => a + Number(u.cost_basis), 0);
  const unsoldValue = units.filter((u) => u.status !== 'sold').reduce((a, u) => a + Number(u.market_value ?? 0), 0);
  const land = Number(d.parcel.acquired_price);
  const rows = useMemo(() => [
    ['Arsa', land], ['Proje, etüt ve ruhsat', Number(p.permit_fee ?? 0)], ['Yapım (hakedişler)', d.tasks.filter((t: any) => t.status === 'done').reduce((a: number, t: any) => a + Number(t.cost), 0)],
  ], [d]);
  return (
    <div className="panel">
      <h3>Maliyet ve kâr</h3>
      <div className="row4">
        <Stat label="Toplam harcanan" value={tl(p.spent + (p.status === 'draft' || p.status === 'permit_pending' || p.status === 'permitted' ? land : 0))} />
        <Stat label="Satış geliri" value={tl(revenue)} sub={`${sold.length} daire`} />
        <Stat label="Satılan dairelerin maliyeti" value={tl(basis)} />
        <Stat label="Brüt kâr (vergi öncesi)" value={tl(revenue - basis)} tone={revenue - basis >= 0 ? 'ok' : 'bad'} />
      </div>
      <table className="tbl mini"><tbody>{rows.map(([k, v]) => <tr key={k as string}><td>{k}</td><td>{tl(v as number)}</td></tr>)}</tbody></table>
      {unsoldValue > 0 && <p className="muted">Satılmamış dairelerin piyasa değeri: {tl(unsoldValue)}</p>}
      <p className="muted small">Kesin muhasebe kayıtları Finans → Defter’dedir. Daire maliyeti, proje toplam maliyetinin net m²’ye göre dağıtılmasıyla bulunur.</p>
      <p className="muted small">Sunucu saati: {new Date(serverNow()).toLocaleString('tr-TR')}</p>
    </div>
  );
}

function AutoSales({ p, onChange }: { p: any; onChange: () => void }) {
  const { busy, run } = useAction();
  const [pctv, setPct] = useState(Math.round(Number(p.auto_min_pct ?? 0.95) * 100));
  const set = (enabled: boolean) => run('auto', () => post(`/api/projects/${p.id}/auto-sales`, { enabled, minPct: pctv / 100 }), enabled ? 'Satış yetkisi danışmana verildi' : 'Satış yetkisi geri alındı').then((r) => r && onChange());
  return (
    <div className={`callout ${p.auto_sales ? 'ok' : ''}`}>
      <p><b>Satış yetkisi</b> — satış danışmanın bekleyen müşterilerle kendisi görüşür; ilan fiyatından başlar, alt sınırın altına inmez.</p>
      <div className="actions">
        <label className="field inline"><span>Alt sınır (ilan fiyatının %’si)</span><input type="number" min={50} max={150} value={pctv} onChange={(e) => setPct(Math.max(50, Math.min(150, Number(e.target.value) || 95)))} disabled={p.auto_sales} /></label>
        {p.auto_sales ? <button disabled={!!busy} onClick={() => set(false)}>Yetkiyi geri al</button> : <button className="primary" disabled={!!busy} onClick={() => set(true)}>Danışmana devret</button>}
      </div>
    </div>
  );
}
