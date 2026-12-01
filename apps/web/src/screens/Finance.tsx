import { useState } from 'react';
import { ACCOUNT_NAMES } from '@mge/domain';
import { get, post } from '../api';
import { MoneyInput, Stat, tl, useAction, usePoll } from '../ui';

export function FinanceView({ me, refresh }: { me: any; refresh: () => void }) {
  const { data, reload } = usePoll(() => get('/api/finance/ledger'), 6000);
  const { busy, run } = useAction();
  const [draw, setDraw] = useState(Math.min(me.loan.available, 500_000_000));
  const [repay, setRepay] = useState(Math.min(me.loan.outstanding, me.kpi.cash));
  const st = me.statements;
  const done = () => { refresh(); reload(); };
  const b = (code: string) => Number(st.balances?.[code] ?? 0);
  return (
    <div className="finance">
      <div className="panel">
        <h3>Bilanço</h3>
        <div className="row2">
          <div>
            <h4>Aktif</h4>
            <table className="tbl mini"><tbody>
              {['100', '150', '151', '152', '153', '254'].map((c) => <tr key={c}><td>{ACCOUNT_NAMES[c]}</td><td>{tl(b(c))}</td></tr>)}
              <tr className="sum"><td>Toplam aktif</td><td>{tl(st.assets)}</td></tr>
            </tbody></table>
          </div>
          <div>
            <h4>Pasif ve özkaynak</h4>
            <table className="tbl mini"><tbody>
              {['300', '320', '360', '381'].map((c) => <tr key={c}><td>{ACCOUNT_NAMES[c]}</td><td>{tl(-b(c) || 0)}</td></tr>)}
              <tr><td>Sermaye</td><td>{tl(st.capital)}</td></tr>
              <tr><td>Dönem kârı / zararı</td><td className={st.netIncome < 0 ? 'bad' : 'ok'}>{tl(st.netIncome)}</td></tr>
              <tr className="sum"><td>Toplam pasif + özkaynak</td><td>{tl(st.liabilities + st.equity)}</td></tr>
            </tbody></table>
          </div>
        </div>
        <p className={st.balanced ? 'ok' : 'bad'}>{st.balanced ? '✓ Aktif = Pasif + Özkaynak' : '✕ Defter dengesiz — destek ile iletişime geç'}</p>
      </div>
      <div className="panel">
        <h3>Gelir tablosu</h3>
        <table className="tbl mini"><tbody>
          {['600', '601', '602'].map((c) => <tr key={c}><td>{ACCOUNT_NAMES[c]}</td><td className={-b(c) < 0 ? 'bad' : ''}>{tl(-b(c) || 0)}</td></tr>)}
          {['620', '632', '633', '634', '660', '691'].map((c) => <tr key={c}><td>{ACCOUNT_NAMES[c]}</td><td className={b(c) ? "bad" : ""}>{b(c) ? "−" : ""}{tl(b(c))}</td></tr>)}
          <tr className="sum"><td>Net kâr</td><td className={st.netIncome < 0 ? 'bad' : 'ok'}>{tl(st.netIncome)}</td></tr>
        </tbody></table>
        <p className="muted small">Kredi kullanımı gelir değildir; anapara geri ödemesi gider değildir.</p>
      </div>
      <div className="panel">
        <h3>Kredi</h3>
        <div className="row3"><Stat label="Limit" value={tl(me.loan.limit, true)} /><Stat label="Kullanılabilir" value={tl(me.loan.available, true)} /><Stat label="Yıllık faiz" value={`%${(me.loan.annualRate * 100).toFixed(1)}`} sub="Günlük tahakkuk" /></div>
        <MoneyInput label="Kullanılacak tutar" value={draw} onChange={setDraw} step={100000} />
        <button className="primary" disabled={!!busy || draw <= 0 || draw > me.loan.available} onClick={() => run('draw', () => post('/api/finance/loan/draw', { amount: draw }, true), 'Kredi hesabına geçti').then((r) => r && done())}>Kredi kullan</button>
        <MoneyInput label="Geri ödeme" value={repay} onChange={setRepay} step={100000} />
        <button disabled={!!busy || repay <= 0 || me.loan.outstanding <= 0} onClick={() => run('repay', () => post('/api/finance/loan/repay', { amount: repay }), 'Ödeme yapıldı').then((r) => r && done())}>Kredi öde</button>
        {me.kpi.payables > 0 && (
          <div className="callout bad">
            <p>Ödenmemiş hakediş / gider: <b>{tl(me.kpi.payables)}</b>. Ödenmezse şantiye durur ve itibar düşer.</p>
            <button className="primary" disabled={!!busy} onClick={() => run('pay', () => post<any>('/api/finance/pay-payables'), (r: any) => `${r.count} borç ödendi`).then((r) => r && done())}>Borçları öde</button>
          </div>
        )}
      </div>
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
    </div>
  );
}
