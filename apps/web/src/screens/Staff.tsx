import { get, post } from '../api';
import { Bar, Empty, Stat, pct, tl, useAction, usePoll } from '../ui';

const ICON: Record<string, string> = { satis: '🤝', mimar: '📐', santiye: '👷' };

export function StaffView({ refresh }: { refresh: () => void }) {
  const { data, reload } = usePoll(() => get('/api/staff'), 10000);
  const { busy, run } = useAction();
  if (!data) return <div className="panel full">Yükleniyor…</div>;
  const done = () => { reload(); refresh(); };
  const e = data.effects;
  return (
    <div className="staff">
      <section className="panel hero">
        <h2>Ekip</h2>
        <div className="row4">
          <Stat label="Çalışan" value={data.employees.length} sub={`Rol başına en çok ${data.roles[0].max}`} />
          <Stat label="Günlük maaş" value={tl(data.payroll)} sub="Her oyun günü defterden ödenir" />
          <Stat label="Pazarlık becerisi" value={pct(e.salesSkill)} sub={`Ruhsat süresi ×${e.permitTime.toFixed(2)}`} />
          <Stat label="İnşaat hızı" value={`×${e.buildSpeed.toFixed(2)}`} sub={`Kalite +${e.quality.toFixed(1)} puan`} />
        </div>
        <p className="muted small">Aday listesi her oyun günü (gerçek 1 saat) yenilenir. İşten çıkarmada {data.severanceDays} günlük maaş tazminat ödenir.</p>
      </section>
      {data.roles.map((r: any) => {
        const mine = data.employees.filter((x: any) => x.role === r.id);
        return (
          <section key={r.id} className="panel role">
            <header><h3>{ICON[r.id]} {r.name}</h3><span className="muted small">{r.effect}</span></header>
            <div className="role-skill"><span>Rol gücü</span><Bar value={r.skill / 100} tone="ok" /><b>{Math.round(r.skill)}</b></div>
            <h4>Kadro ({mine.length}/{r.max})</h4>
            {mine.length ? (
              <div className="people">
                {mine.map((x: any) => (
                  <div key={x.id} className="person hired">
                    <b>{x.name}</b><small>{x.trait}</small>
                    <span>Beceri {x.skill}</span><Bar value={x.skill / 100} />
                    <span>{tl(x.salary_day)}/gün</span>
                    <button className="ghost" disabled={!!busy} onClick={() => confirm(`${x.name} işten çıkarılsın mı? ${tl(Number(x.salary_day) * data.severanceDays)} tazminat ödenir.`) && run('fire', () => post(`/api/staff/${x.id}/fire`), 'İşten çıkarıldı').then((ok) => ok && done())}>Çıkar</button>
                  </div>
                ))}
              </div>
            ) : <Empty title="Bu rolde kimse yok" />}
            <h4>Adaylar</h4>
            <div className="people">
              {r.candidates.map((c: any) => (
                <div key={c.key} className="person">
                  <b>{c.name}</b><small>{c.trait}</small>
                  <span>Beceri {c.skill}</span><Bar value={c.skill / 100} tone={c.skill >= 75 ? 'ok' : c.skill >= 50 ? 'acc' : 'warn'} />
                  <span>{tl(c.salaryDay)}/gün</span>
                  <button className="primary" disabled={!!busy || mine.length >= r.max} onClick={() => run('hire', () => post(`/api/staff/hire`, { key: c.key }), `${c.name} işe alındı`).then((ok) => ok && done())}>İşe al</button>
                </div>
              ))}
              {!r.candidates.length && <Empty title="Bugünkü adayların hepsi alındı" />}
            </div>
          </section>
        );
      })}
    </div>
  );
}
