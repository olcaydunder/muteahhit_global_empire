import { useState } from 'react';
import { COUNTRY } from '@mge/domain';
import { get, post } from '../api';
import { Bar, Countdown, Empty, MoneyInput, Stat, formatDuration, tl, useAction, usePoll } from '../ui';

export function TendersView({ me, refresh }: { me: any; refresh: () => void }) {
  const [country, setCountry] = useState<string>('TR');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('yakin');
  const qs = new URLSearchParams({ ...(country ? { country } : {}), ...(category ? { category } : {}), ...(q.length >= 2 ? { q } : {}), sort }).toString();
  const { data, reload } = usePoll(() => get(`/api/tenders?${qs}`), 5000, [qs]);
  const [sel, setSel] = useState<any>(null);
  const [amount, setAmount] = useState(0);
  const { busy, run } = useAction();
  if (!data) return <div className="panel full">Yükleniyor…</div>;
  const done = () => { reload(); refresh(); };
  const R = data.rules;
  const active = data.mine.filter((m: any) => m.status === 'awarded');
  const pick = (t: any) => { setSel(t); setAmount(Number(t.my_bid ?? Math.round(Number(t.estimate) * 0.92 / 100000) * 100000)); };
  const canBid = (t: any) => data.branches.includes(t.country_code);
  return (
    <div className="tenders">
      <div className="panel tlist">
        <header className="sq-head">
          <h3>Kamu ihaleleri</h3>
          <select value={country} onChange={(e) => { setCountry(e.target.value); setSel(null); }}>
            <option value="">Tüm ülkeler</option>
            {Object.values(COUNTRY).map((k) => <option key={k.code} value={k.code}>{k.flag} {k.name}{data.branches.includes(k.code) ? '' : ' 🔒'}</option>)}
          </select>
          <select value={category} onChange={(e) => { setCategory(e.target.value); setSel(null); }}>
            <option value="">Tüm işler</option>
            {[...new Set<string>((data.facets ?? []).filter((f: any) => !country || f.country_code === country).map((f: any) => f.category))].sort((a, b) => a.localeCompare(b, 'tr')).map((c) => <option key={c} value={c}>{c} ({(data.facets ?? []).filter((f: any) => f.category === c && (!country || f.country_code === country)).reduce((a: number, f: any) => a + f.n, 0)})</option>)}
          </select>
          <input className="tsearch" placeholder="İhale ara (il, iş adı)…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="yakin">Kapanışı yakın</option><option value="buyuk">En büyük bedel</option><option value="kucuk">En küçük bedel</option></select>
          <span className="pill listed">{(data.totalOpen ?? 0).toLocaleString('tr-TR')} açık ihale · listede {data.open.length}</span>
          <span className="muted small">Kapalı zarf · en düşük geçerli teklif kazanır · aşırı düşük sınırı %{R.lowLimit * 100} · teminat %{R.bondPct * 100}</span>
        </header>
        {active.length > 0 && (
          <div className="contracts">
            <h4>Yürüyen işlerin</h4>
            {active.map((m: any) => (
              <div key={m.id} className="contract">
                <b>{COUNTRY[m.country_code]?.flag} {m.name}</b>
                <Bar value={Number(m.progress)} tone="ok" />
                <small>%{Math.round(Number(m.progress) * 100)} · kalan {formatDuration(Math.max(0, new Date(m.started_at).getTime() + Number(m.duration_ms) - Date.now()))} · tahsil {tl(m.revenue_paid, true)} / {tl(m.winning_bid, true)} · maliyet {tl(m.cost_paid, true)} / {tl(m.contract_cost, true)}</small>
              </div>
            ))}
          </div>
        )}
        <table className="tbl">
          <thead><tr><th>İhale</th><th>Yaklaşık maliyet</th><th>Süre</th><th>Şart</th><th>Teklif</th><th>Kapanış</th></tr></thead>
          <tbody>
            {data.open.map((t: any) => (
              <tr key={t.id} className={`${sel?.id === t.id ? 'me' : ''} ${canBid(t) ? '' : 'sold'}`} onClick={() => pick(t)} style={{ cursor: 'pointer' }}>
                <td>{COUNTRY[t.country_code]?.flag} {t.name}<br /><small className="muted">{t.category}</small></td>
                <td>{tl(t.estimate, true)}</td>
                <td>{formatDuration(Number(t.duration_ms))}</td>
                <td><small>{t.min_reputation ? `İtibar ${t.min_reputation}` : '—'}{t.min_delivered ? ` · ${t.min_delivered} iş` : ''}</small></td>
                <td>{t.bids} firma{t.my_bid && <><br /><b className="ok">Senin: {tl(t.my_bid, true)}</b></>}</td>
                <td><Countdown to={t.closes_at} done="açılıyor" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.open.length && <Empty title="Açık ihale yok">Yeni ihaleler kısa süre içinde ilan edilir.</Empty>}
        {data.results.length > 0 && (
          <><h4>Sonuçlanan ihaleler</h4>
            {data.results.slice(0, 12).map((r: any) => (
              <div key={r.id} className="small res">
                {COUNTRY[r.country_code]?.flag} {r.name}: {r.status === 'cancelled' ? 'geçerli teklif çıkmadı, iptal' : <>kazanan <b>{r.winner_name}</b> {tl(r.winning_bid, true)} ({r.bid_count} teklif)</>}
                {r.my_status && <span className={r.my_status === 'won' ? 'ok' : 'muted'}> · senin teklifin {tl(r.my_amount, true)} — {{ won: 'kazandı', lost: 'kaybetti', invalid: 'elendi', withdrawn: 'geri çekildi' }[r.my_status as string]}</span>}
              </div>
            ))}
          </>
        )}
      </div>
      <aside className="rightpanel">
        {sel ? (
          <>
            <h3>{COUNTRY[sel.country_code]?.flag} {sel.name}</h3>
            <small className="muted">{sel.category} · {COUNTRY[sel.country_code]?.name}</small>
            <div className="facts">
              <div><span>Yaklaşık maliyet</span><b>{tl(sel.estimate)}</b></div>
              <div><span>İş süresi</span><b>{formatDuration(Number(sel.duration_ms))}</b></div>
              <div><span>Geçerli teklif aralığı</span><b>{tl(Number(sel.estimate) * R.lowLimit, true)} – {tl(Number(sel.estimate) * R.highLimit, true)}</b></div>
              <div><span>Kapanış</span><b><Countdown to={sel.closes_at} /></b></div>
            </div>
            <p className="muted small">Gerçek maliyet bilinmez; yaklaşık maliyetten %16’ya kadar düşük olabilir. Çok düşük teklif kazandırır ama zarar ettirebilir. Şantiye şefi maliyeti düşürür. İş bitince teminat iade edilir, itibar +{R.reputationGain} ve iş deneyimi kazanılır.</p>
            {(() => {
              const br = (me.branches ?? []).find((b: any) => b.country_code === sel.country_code);
              const repOk = !br || br.reputation >= sel.min_reputation, delOk = me.company.deliveredProjects >= sel.min_delivered;
              return (sel.min_reputation > 0 || sel.min_delivered > 0) && (
                <ul className="reqs">
                  {sel.min_reputation > 0 && <li className={repOk ? 'ok' : 'bad'}>Ülkede {sel.min_reputation} itibar (sende {br?.reputation ?? '—'})</li>}
                  {sel.min_delivered > 0 && <li className={delOk ? 'ok' : 'bad'}>{sel.min_delivered} iş deneyimi (sende {me.company.deliveredProjects})</li>}
                </ul>
              );
            })()}
            {canBid(sel) ? (
              <>
                <MoneyInput label="Teklifin" value={amount} onChange={setAmount} step={100000} />
                <Stat label="Geçici teminat" value={tl(Math.round(amount * R.bondPct))} sub={amount < Number(sel.estimate) * R.lowLimit ? '⚠ Aşırı düşük: elenir' : amount > Number(sel.estimate) * R.highLimit ? '⚠ Üst sınırı aşıyor: elenir' : 'Teklif geçerli aralıkta'} tone={amount < Number(sel.estimate) * R.lowLimit || amount > Number(sel.estimate) * R.highLimit ? 'bad' : 'ok'} />
                <button className="primary wide" disabled={!!busy || amount <= 0} onClick={() => run('bid', () => post<any>(`/api/tenders/${sel.id}/bid`, { amount }), (r: any) => r.warning ?? 'Teklif zarfı verildi').then((r) => r && done())}>{sel.my_bid ? 'Teklifi güncelle' : 'Teklif ver'}</button>
                {sel.my_bid && <button className="ghost wide" disabled={!!busy} onClick={() => run('w', () => post(`/api/tenders/${sel.id}/withdraw`), 'Teklif geri çekildi, teminat iade edildi').then((r) => { if (r) { setSel({ ...sel, my_bid: null }); done(); } })}>Teklifi geri çek</button>}
              </>
            ) : <div className="callout">Bu ülkenin ihalelerine girmek için önce Ülkeler ekranından şube açmalısın.</div>}
            <p className="muted small">Kazanırsan iş hemen başlar; idare ilerledikçe hakediş öder, maliyetler kasadan çıkar. Nakit yetmezse maliyet borca yazılır.</p>
          </>
        ) : <Empty title="Bir ihale seç">Listeden bir ihaleye dokun; teklif aralığı ve teminat burada görünür.{me.company.deliveredProjects === 0 && <><br />İlk iş deneyimini konut projesi teslim ederek veya şartsız ihale kazanarak edinebilirsin.</>}</Empty>}
      </aside>
    </div>
  );
}
