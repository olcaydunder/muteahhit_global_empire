import { useEffect, useMemo, useState } from 'react';
import { ACCOUNT_NAMES, loanPlan } from '@mge/domain';
import { get, post } from '../api';
import { Countdown, MoneyInput, Stat, tl, useAction, usePoll } from '../ui';
import { AnimatedNumber, Gauge, LineChart, Money } from '../charts';

type Tab = 'ozet' | 'bankalar' | 'kredilerim' | 'puan' | 'altin' | 'defter';

export function FinanceView({ me, refresh }: { me: any; refresh: () => void }) {
  const [tab, setTab] = useState<Tab>(() => { try { return (localStorage.getItem('mge.fintab') as Tab) || 'ozet'; } catch { return 'ozet'; } });
  useEffect(() => { try { localStorage.setItem('mge.fintab', tab); } catch { /* yok */ } }, [tab]);
  const bank = usePoll(() => get('/api/bank'), 5000);
  const done = () => { refresh(); bank.reload(); };
  const b = bank.data;
  const tabs: [Tab, string][] = [['ozet', '📊 Özet'], ['bankalar', '🏦 Bankalar'], ['kredilerim', `💳 Kredilerim${b ? ` (${b.loans.filter((l: any) => l.status !== 'closed').length})` : ''}`], ['puan', '⭐ Kredi puanı'], ['altin', '🥇 Altın'], ['defter', '📒 Defter']];
  return (
    <div className="finance2 fadein">
      <div className="fin-head">
        <div className="seg tabsx">{tabs.map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>)}</div>
        {b && <div className="scorechip" style={{ borderColor: b.band.color }}><span>Kredi puanı</span><b style={{ color: b.band.color }}><AnimatedNumber value={b.score} /></b><small>{b.band.name}</small></div>}
      </div>
      {tab === 'ozet' && <Summary me={me} done={done} />}
      {tab === 'bankalar' && (b ? <Banks b={b} me={me} done={done} goLoans={() => setTab('kredilerim')} /> : <p className="muted">Yükleniyor…</p>)}
      {tab === 'kredilerim' && (b ? <Loans b={b} me={me} done={done} /> : <p className="muted">Yükleniyor…</p>)}
      {tab === 'puan' && (b ? <Score b={b} /> : <p className="muted">Yükleniyor…</p>)}
      {tab === 'altin' && (b ? <Gold b={b} me={me} done={done} /> : <p className="muted">Yükleniyor…</p>)}
      {tab === 'defter' && <Ledger />}
    </div>
  );
}

function Summary({ me, done }: { me: any; done: () => void }) {
  const { busy, run } = useAction();
  const st = me.statements;
  const b = (code: string) => Number(st.balances?.[code] ?? 0);
  return (
    <div className="fin-grid">
      <div className="panel slidein">
        <h3>Bilanço</h3>
        <div className="row2">
          <table className="tbl mini"><tbody>
            {['100', '150', '151', '152', '153', '154', '155', '254'].filter((c) => b(c) !== 0 || ['100', '150'].includes(c)).map((c) => <tr key={c}><td>{ACCOUNT_NAMES[c]}</td><td><Money v={b(c)} compact={false} /></td></tr>)}
            <tr className="sum"><td>Toplam aktif</td><td><Money v={st.assets} compact={false} /></td></tr>
          </tbody></table>
          <table className="tbl mini"><tbody>
            {['300', '320', '360', '381'].map((c) => <tr key={c}><td>{ACCOUNT_NAMES[c]}</td><td>{tl(-b(c) || 0)}</td></tr>)}
            <tr><td>Sermaye</td><td>{tl(st.capital)}</td></tr>
            <tr><td>Dönem kârı / zararı</td><td className={st.netIncome < 0 ? 'bad' : 'ok'}>{tl(st.netIncome)}</td></tr>
            <tr className="sum"><td>Pasif + özkaynak</td><td>{tl(st.liabilities + st.equity)}</td></tr>
          </tbody></table>
        </div>
        <p className={st.balanced ? 'ok' : 'bad'}>{st.balanced ? '✓ Aktif = Pasif + Özkaynak' : '✕ Defter dengesiz — destek ile iletişime geç'}</p>
      </div>
      <div className="panel slidein d1">
        <h3>Gelir tablosu</h3>
        <table className="tbl mini"><tbody>
          {['600', '601', '602', '603', '604', '605'].filter((c) => b(c)).map((c) => <tr key={c}><td>{ACCOUNT_NAMES[c]}</td><td className={-b(c) < 0 ? 'bad' : 'ok'}>{tl(-b(c) || 0)}</td></tr>)}
          {['620', '621', '622', '632', '633', '634', '635', '636', '637', '638', '639', '660', '691', '750'].filter((c) => b(c)).map((c) => <tr key={c}><td>{ACCOUNT_NAMES[c]}</td><td className="bad">−{tl(b(c))}</td></tr>)}
          <tr className="sum"><td>Net kâr</td><td className={st.netIncome < 0 ? 'bad' : 'ok'}><Money v={st.netIncome} compact={false} /></td></tr>
        </tbody></table>
        <p className="muted small">Kredi kullanımı gelir değildir; anapara geri ödemesi gider değildir. Faiz, dosya masrafı ve erken ödeme ücreti finansman gideridir.</p>
        {me.kpi.payables > 0 && (
          <div className="callout bad pulse">
            <p>Ödenmemiş hakediş / gider: <b>{tl(me.kpi.payables)}</b>. Ödenmezse şantiye durur, itibar ve kredi puanı düşer.</p>
            <button className="primary" disabled={!!busy} onClick={() => run('pay', () => post<any>('/api/finance/pay-payables'), (r: any) => `${r.count} borç ödendi`).then((r) => r && done())}>Borçları öde</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Banks({ b, me, done, goLoans }: { b: any; me: any; done: () => void; goLoans: () => void }) {
  const [sel, setSel] = useState<string>(() => b.banks.find((x: any) => x.quote.ok)?.id ?? b.banks[0].id);
  const bank = b.banks.find((x: any) => x.id === sel);
  const [term, setTerm] = useState<number>(bank.terms[0]);
  const [amount, setAmount] = useState<number>(0);
  const { busy, run } = useAction();
  useEffect(() => { setTerm(bank.terms[Math.min(1, bank.terms.length - 1)]); setAmount(Math.min(bank.quote.available, 1_000_000_00)); }, [sel]);
  const plan = useMemo(() => (amount > 0 ? loanPlan(amount, bank.quote.rate, term, bank.feePct) : null), [amount, term, sel, bank.quote.rate]);
  return (
    <div className="banks">
      <div className="banklist">
        {b.score < b.floor && <div className="callout bad">Kredi puanın <b>{b.score}</b>. 1150 altına hiçbir banka kredi vermez. Borçlarını öde, taksitlerini aksatma; puanın yükselir.</div>}
        {b.banks.map((x: any, i: number) => (
          <button key={x.id} className={`bankcard pop ${sel === x.id ? 'on' : ''} ${x.quote.ok ? '' : 'off'}`} style={{ ['--bc' as any]: x.color, animationDelay: `${i * 40}ms` }} onClick={() => setSel(x.id)}>
            <span className="blogo" style={{ background: x.color }}>{x.short}</span>
            <span className="bname"><b>{x.name}</b><small>{x.kind} · “{x.motto}”</small></span>
            <span className="brate"><b>%{(x.quote.rate * 100).toFixed(1)}</b><small>{x.quote.ok ? `${tl(x.quote.available, true)} limit` : x.quote.reasons[0]}</small></span>
          </button>
        ))}
      </div>
      <div className="panel bankdetail slidein" key={sel} style={{ borderTop: `4px solid ${bank.color}` }}>
        <h3><span className="blogo" style={{ background: bank.color }}>{bank.short}</span> {bank.name}</h3>
        <p className="muted small">{bank.note}</p>
        <div className="row3">
          <Stat label="Yıllık faiz (senin puanınla)" value={`%${(bank.quote.rate * 100).toFixed(2)}`} />
          <Stat label="Kullanılabilir limit" value={tl(bank.quote.available, true)} sub={`Banka üst sınırı ${tl(bank.maxAmount, true)}`} />
          <Stat label="En az puan" value={bank.minScore} tone={b.score >= bank.minScore ? 'ok' : 'bad'} />
        </div>
        <div className="row3">
          <Stat label="Dosya masrafı" value={`%${(bank.feePct * 100).toFixed(1)}`} />
          <Stat label="Erken kapama ücreti" value={bank.earlyPct ? `%${(bank.earlyPct * 100).toFixed(1)}` : 'Yok'} />
          <Stat label="Bu bankaya borcun" value={tl(bank.outstanding, true)} />
        </div>
        {!bank.quote.ok ? <div className="callout bad">{bank.quote.reasons.map((r: string) => <p key={r}>• {r}</p>)}</div> : (
          <>
            <div className="field"><span>Vade (oyun günü = gerçek saat)</span>
              <div className="seg">{bank.terms.map((t: number) => <button key={t} className={term === t ? 'on' : ''} onClick={() => setTerm(t)}>{t} gün</button>)}</div>
            </div>
            <MoneyInput label="Kredi tutarı" value={amount} onChange={(v) => setAmount(Math.min(v, bank.quote.available))} step={100000} />
            <input type="range" min={0} max={bank.quote.available} step={100000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="range" />
            {plan && (
              <div className="plan fadein">
                <div><span>Günlük taksit (ilk gün)</span><b>{tl(plan.firstDay)}</b></div>
                <div><span>Toplam faiz</span><b className="bad">{tl(plan.totalInterest)}</b></div>
                <div><span>Dosya masrafı</span><b>{tl(plan.fee)}</b></div>
                <div><span>Toplam maliyet</span><b>{tl(plan.totalCost)}</b></div>
              </div>
            )}
            <p className="muted small">Taksit her oyun günü (gerçek saat) kasadan otomatik çekilir. Ödenemeyen taksit gecikmeye düşer ve puanını düşürür; vade sonunda kapanmazsa temerrüt olur (puan −150, faiz %50 artar).</p>
            <button className="primary wide" disabled={!!busy || amount < 100_000} onClick={() => run('loan', () => post<any>('/api/bank/loan', { bankId: bank.id, termDays: term, amount }, true), (r) => `${bank.name}: ${tl(r.amount)} hesabına geçti`).then((r) => { if (r) { done(); goLoans(); } })}>Krediyi çek</button>
          </>
        )}
      </div>
    </div>
  );
}

function Loans({ b, me, done }: { b: any; me: any; done: () => void }) {
  const { busy, run } = useAction();
  const [amt, setAmt] = useState<Record<string, number>>({});
  const active = b.loans.filter((l: any) => l.status !== 'closed');
  const closed = b.loans.filter((l: any) => l.status === 'closed');
  return (
    <div className="loans">
      {active.length === 0 && <div className="panel"><p className="muted">Açık kredin yok. Bankalar sekmesinden puanına uygun bankayı seç.</p></div>}
      {active.map((l: any, i: number) => {
        const paidPct = 1 - l.outstanding / l.principal;
        return (
          <div key={l.id} className={`panel loancard pop ${l.status}`} style={{ borderLeft: `5px solid ${l.color ?? '#888'}`, animationDelay: `${i * 50}ms` }}>
            <header><b>{l.bank}</b><span className={`pill ${l.status === 'default' ? 'bad' : l.overdue > 0 ? 'construction' : 'listed'}`}>{l.revolving ? 'Rotatif' : l.status === 'default' ? 'Temerrüt' : l.overdue > 0 ? 'Gecikmede' : 'Düzenli'}</span></header>
            <div className="progress"><i style={{ width: `${paidPct * 100}%` }} /></div>
            <div className="row4">
              <Stat label="Kalan borç" value={tl(l.outstanding, true)} sub={`Çekilen ${tl(l.principal, true)}`} />
              <Stat label="Faiz" value={`%${(l.rate * 100).toFixed(1)}`} />
              <Stat label={l.revolving ? 'Vade' : 'Kalan vade'} value={l.revolving ? 'Vadesiz' : `${l.daysLeft} gün`} />
              <Stat label="Günlük taksit" value={l.nextInstallment ? tl(l.nextInstallment, true) : '—'} sub={l.overdue > 0 ? `Gecikmiş ${tl(l.overdue, true)}` : undefined} tone={l.overdue > 0 ? 'bad' : undefined} />
            </div>
            <div className="row2">
              <MoneyInput label={`Erken ödeme${l.earlyPct ? ` (ücret %${(l.earlyPct * 100).toFixed(1)})` : ''}`} value={amt[l.id] ?? Math.min(l.outstanding, me.kpi.cash)} onChange={(v) => setAmt({ ...amt, [l.id]: v })} step={100000} />
              <button className="primary" disabled={!!busy || me.kpi.cash <= 0} onClick={() => run(`p-${l.id}`, () => post<any>(`/api/bank/loan/${l.id}/prepay`, { amount: amt[l.id] ?? Math.min(l.outstanding, me.kpi.cash) }), (r) => r.remaining === 0 ? 'Kredi kapandı, puanın +30' : `${tl(r.paid)} ödendi${r.fee ? ` (+${tl(r.fee)} ücret)` : ''}`).then((r) => r && done())}>Öde</button>
            </div>
          </div>
        );
      })}
      {closed.length > 0 && <details className="panel"><summary>Kapanan krediler ({closed.length})</summary>
        <table className="tbl mini"><tbody>{closed.map((l: any) => <tr key={l.id}><td>{l.bank}</td><td>{tl(l.principal, true)}</td><td>%{(l.rate * 100).toFixed(1)}</td><td>{l.termDays ? `${l.termDays} gün` : 'rotatif'}</td></tr>)}</tbody></table>
      </details>}
    </div>
  );
}

function Score({ b }: { b: any }) {
  const rules = Object.entries(b.rules as Record<string, number>);
  return (
    <div className="fin-grid">
      <div className="panel slidein scorepanel">
        <Gauge value={b.score} max={1900} color={b.band.color} label={b.band.name} marks={[1150, 1400, 1650, 1850]} />
        <p className="small">{b.band.note}</p>
        <div className="bands">
          {[['0–1149', 'Riskli', '#e5484d'], ['1150–1399', 'Orta', '#f5a524'], ['1400–1649', 'İyi', '#46a758'], ['1650–1849', 'Çok iyi', '#30a46c'], ['1850–1900', 'Mükemmel', '#3e63dd']].map(([r, n, c]) => <span key={r} style={{ borderColor: c }}><b style={{ color: c }}>{n}</b>{r}</span>)}
        </div>
        <h4>Puan geçmişi</h4>
        <LineChart series={[{ name: 'Puan', color: b.band.color, values: b.history.map((h: any) => h.score) }]} labels={b.history.map((h: any) => new Date(h.at).toLocaleString('tr-TR'))} format={(v) => String(Math.round(v))} height={130} />
      </div>
      <div className="panel slidein d1">
        <h3>Puanını ne etkiler?</h3>
        <table className="tbl mini"><tbody>
          {rules.sort((x, y) => y[1] - x[1]).map(([k, v]) => <tr key={k}><td>{b.ruleText[k] ?? k}</td><td className={v >= 0 ? 'ok' : 'bad'}>{v > 0 ? '+' : ''}{v}{['payableDay', 'highDebtDay', 'lowDebtDay', 'installmentOk'].includes(k) ? ' / gün' : ''}</td></tr>)}
        </tbody></table>
        <p className="muted small">En yüksek puan 1900. Günlük borç cezaları puanı tek başına 900 altına indirmez; temerrüt ve gecikmeler indirebilir.</p>
        <h4>Son hareketler</h4>
        <ul className="events">
          {b.events.length === 0 && <li className="muted">Henüz hareket yok.</li>}
          {b.events.map((e: any, i: number) => <li key={i} className="fadein"><b className={e.delta >= 0 ? 'ok' : 'bad'}>{e.delta > 0 ? '+' : ''}{e.delta}</b> {e.text}{e.count > 1 ? ` ×${e.count}` : ''} <small className="muted">→ {e.score_after} · {new Date(e.at).toLocaleString('tr-TR')}</small></li>)}
        </ul>
      </div>
    </div>
  );
}

function Gold({ b, me, done }: { b: any; me: any; done: () => void }) {
  const g = b.gold;
  const [grams, setGrams] = useState(10);
  const { busy, run } = useAction();
  const pl = g.value - g.cost;
  const first = g.chart[0].price, last = g.chart[g.chart.length - 1].price;
  const ch = (last - first) / first;
  return (
    <div className="fin-grid">
      <div className="panel slidein">
        <h3>🥇 Gram altın <span className={ch >= 0 ? 'ok' : 'bad'}>{ch >= 0 ? '▲' : '▼'} %{(Math.abs(ch) * 100).toFixed(2)} (48 saat)</span></h3>
        <div className="row3">
          <Stat label="Alış (sen alırken)" value={<Money v={g.buy} compact={false} />} />
          <Stat label="Satış (sen satarken)" value={<Money v={g.sell} compact={false} />} />
          <Stat label="Makas" value={`%${(g.spread * 100).toFixed(1)}`} />
        </div>
        <LineChart series={[{ name: 'Gram altın', color: '#e0a526', values: g.chart.map((c: any) => c.price) }]} labels={g.chart.map((c: any) => new Date(c.at).toLocaleString('tr-TR', { day: '2-digit', hour: '2-digit', minute: '2-digit' }))} format={(v) => tl(v)} height={170} />
        <p className="muted small">Fiyat oyun dünyasında saat saat değişir (gerçek piyasa değildir). Ucuzken alıp pahalıyken satarak kâr edebilirsin; alış-satış makası küçük alım-satımı kârsız yapar.</p>
      </div>
      <div className="panel slidein d1">
        <h3>Altın kasan</h3>
        <div className="row3">
          <Stat label="Gram" value={<AnimatedNumber value={g.grams} format={(v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} />} />
          <Stat label="Bugünkü değeri" value={tl(g.value, true)} />
          <Stat label="Kâr / zarar" value={tl(pl, true)} tone={pl >= 0 ? 'ok' : 'bad'} sub={`Maliyet ${tl(g.cost, true)}`} />
        </div>
        <label className="field"><span>Gram</span><input type="number" inputMode="decimal" min={0.01} step={1} value={grams} onChange={(e) => setGrams(Number(e.target.value))} /></label>
        <div className="seg small">{[1, 10, 50, 100, 500, 1000].map((n) => <button key={n} onClick={() => setGrams(n)}>{n} gr</button>)}<button onClick={() => setGrams(Math.floor((me.kpi.cash / g.buy) * 100) / 100)}>Tüm nakit</button><button onClick={() => setGrams(g.grams)}>Hepsi</button></div>
        <div className="row2">
          <button className="primary" disabled={!!busy || grams <= 0 || grams * g.buy > me.kpi.cash} onClick={() => run('buy', () => post<any>('/api/gold/trade', { side: 'buy', grams }), (r) => `${r.grams} gr altın alındı: ${tl(r.total)}`).then((r) => r && done())}>Al · {tl(Math.round(grams * g.buy), true)}</button>
          <button disabled={!!busy || grams <= 0 || grams > g.grams} onClick={() => run('sell', () => post<any>('/api/gold/trade', { side: 'sell', grams }), (r) => `${r.grams} gr satıldı: ${tl(r.total)} (${r.gain >= 0 ? 'kâr' : 'zarar'} ${tl(Math.abs(r.gain))})`).then((r) => r && done())}>Sat · {tl(Math.round(grams * g.sell), true)}</button>
        </div>
        {g.trades.length > 0 && <table className="tbl mini"><tbody>{g.trades.map((t: any, i: number) => <tr key={i}><td>{t.side === 'buy' ? '🟢 Alış' : '🔴 Satış'}</td><td>{Number(t.grams).toLocaleString('tr-TR')} gr</td><td>{tl(t.price)}</td><td>{new Date(t.at).toLocaleString('tr-TR', { day: '2-digit', hour: '2-digit', minute: '2-digit' })}</td></tr>)}</tbody></table>}
      </div>
    </div>
  );
}

function Ledger() {
  const { data } = usePoll(() => get('/api/finance/ledger'), 6000);
  return (
    <div className="panel ledger">
      <h3>Defter (son kayıtlar)</h3>
      <table className="tbl">
        <thead><tr><th>Gün</th><th>Açıklama</th><th>Hesap</th><th>Borç</th><th>Alacak</th></tr></thead>
        <tbody>
          {data?.entries.flatMap((e: any) => e.lines.map((l: any, i: number) => (
            <tr key={e.id + i} className={i === 0 ? 'first' : ''}>
              <td>{i === 0 ? e.game_day : ''}</td><td>{i === 0 ? e.description : ''}</td>
              <td>{l.account_code} {ACCOUNT_NAMES[l.account_code]}</td><td>{Number(l.debit) ? tl(l.debit) : ''}</td><td>{Number(l.credit) ? tl(l.credit) : ''}</td>
            </tr>
          )))}
        </tbody>
      </table>
    </div>
  );
}
export { Countdown };
