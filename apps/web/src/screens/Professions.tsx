import { useEffect, useMemo, useState } from 'react';
import { get, post } from '../api';
import { Bar, Countdown, Empty, Stat, tl, useAction, usePoll } from '../ui';
import { AnimatedNumber } from '../charts';

/** Meslekler: diploma sınavları (30 soru, 21 doğru ile geçilir), diplomalar ve avantajları. */
export function ProfessionsView({ refresh, goStray }: { refresh: () => void; goStray: () => void }) {
  const { data, reload } = usePoll(() => get('/api/exams'), 15000);
  const { busy, run } = useAction();
  const [exam, setExam] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  if (!data) return <div className="panel full">Meslekler yükleniyor…</div>;
  const start = (id: string) => run(`s-${id}`, () => post('/api/exams/start', { profession: id })).then((r) => { if (r) { setResult(null); setExam(r); } });
  if (exam) return <ExamRunner exam={exam} onDone={(r) => { setExam(null); setResult(r); reload(); refresh(); }} onLeave={() => { setExam(null); reload(); }} />;
  const dips = data.exams.filter((e: any) => e.diploma).length;
  return (
    <div className="profs fadein">
      <div className="fin-head">
        <div>
          <h2>🎓 Meslekler ve diploma sınavları</h2>
          <p className="muted small">Her sınavda soru bankasından rastgele {data.rules.questions} soru gelir, şıkların sırası karışıktır. {data.rules.pass} doğru ile mezun olursun; süre {data.rules.minutes} dk. Kalırsan {data.rules.retryMin} dk sonra yeniden girebilirsin. Sorular genel bilgi ölçer; gerçek mesleki tavsiye değildir.</p>
        </div>
        <span className="pill listed">{dips}/{data.exams.length} diploma</span>
      </div>
      {result && <ExamResult r={result} close={() => setResult(null)} goStray={goStray} />}
      {data.open && !exam && (
        <div className="panel warnbox pop">⏳ Süren bir sınavın var. <button className="primary" disabled={!!busy} onClick={() => start(data.open.profession)}>Kaldığın yerden devam et</button> <small className="muted">Bitiş: <Countdown to={data.open.expiresAt} /></small></div>
      )}
      <div className="profgrid">
        {data.exams.map((e: any, i: number) => (
          <div key={e.id} className={`panel prof pop ${e.diploma ? 'grad' : ''}`} style={{ animationDelay: `${i * 50}ms` }}>
            <header><span className="profico">{e.emoji}</span><span><b>{e.name}</b><small className="muted">{e.title}</small></span>{e.diploma ? <span className="pill listed">🎓 Mezun · {e.diploma.score}/30</span> : <span className="pill">{e.bankSize} soruluk banka</span>}</header>
            <p className="small">{e.perk}</p>
            {e.unlocks.length > 0 && <div className="chips">{e.unlocks.map((u: any) => <span key={u.id} className={`chip ${e.diploma ? 'on' : ''}`}>{e.diploma ? '🔓' : '🔒'} {u.name}</span>)}</div>}
            <div className="row3 small">
              <Stat label="Deneme" value={e.attempts} />
              <Stat label="En iyi" value={e.best == null ? '—' : `${e.best}/30`} tone={e.best >= 21 ? 'ok' : undefined} />
              <Stat label="Son" value={e.last ? `${e.last.score}/30` : '—'} tone={e.last ? (e.last.passed ? 'ok' : 'bad') : undefined} />
            </div>
            {!e.diploma && (e.retryAt
              ? <button className="wide" disabled>Yeniden giriş: <Countdown to={e.retryAt} /></button>
              : <button className="primary wide" disabled={!!busy || (data.open && data.open.profession !== e.id)} onClick={() => start(e.id)}>📝 Sınava gir (30 soru)</button>)}
          </div>
        ))}
      </div>
    </div>
  );
}

function ExamRunner({ exam, onDone, onLeave }: { exam: any; onDone: (r: any) => void; onLeave: () => void }) {
  const key = `sinav:${exam.attemptId}`;
  const [ans, setAns] = useState<(number | null)[]>(() => {
    try { const s = JSON.parse(sessionStorage.getItem(key) ?? 'null'); if (Array.isArray(s) && s.length === exam.questions.length) return s; } catch { /* yok */ }
    return exam.questions.map(() => null);
  });
  const [i, setI] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const { busy, run } = useAction();
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(ans)); } catch { /* depolama kapalı */ } }, [ans, key]);
  const answered = ans.filter((a) => a != null).length;
  const q = exam.questions[i];
  const submit = () => run('submit', () => post(`/api/exams/${exam.attemptId}/submit`, { answers: ans })).then((r) => { if (r) { try { sessionStorage.removeItem(key); } catch { /* */ } onDone(r); } });
  const pick = (o: number) => { const n = ans.slice(); n[i] = o; setAns(n); if (i < exam.questions.length - 1) setTimeout(() => setI((x) => Math.min(x + 1, exam.questions.length - 1)), 220); };
  return (
    <div className="examrun fadein">
      <div className="fin-head">
        <div><h2>📝 {exam.name} sınavı</h2><small className="muted">Geçmek için {exam.pass} doğru · kalan süre <b><Countdown to={exam.expiresAt} done="doldu" /></b></small></div>
        <button className="ghost" onClick={onLeave}>⟵ Sonra devam et</button>
      </div>
      <div className="panel">
        <div className="examprog"><span>Soru {i + 1}/{exam.questions.length}</span><Bar value={answered / exam.questions.length} /><span>{answered} cevaplandı</span></div>
        <div key={i} className="examq slidein">
          <h3>{i + 1}. {q.text}</h3>
          <div className="examopts">
            {q.options.map((o: string, k: number) => (
              <button key={k} className={ans[i] === k ? 'on' : ''} onClick={() => pick(k)}><b>{'ABCD'[k]}</b>{o}</button>
            ))}
          </div>
        </div>
        <div className="examnav">
          <button disabled={i === 0} onClick={() => setI(i - 1)}>‹ Önceki</button>
          <div className="qgrid">{exam.questions.map((_: any, k: number) => <button key={k} className={`${k === i ? 'cur' : ''} ${ans[k] != null ? 'done' : ''}`} onClick={() => setI(k)}>{k + 1}</button>)}</div>
          {i < exam.questions.length - 1 ? <button onClick={() => setI(i + 1)}>Sonraki ›</button> : <button className="primary" onClick={() => setConfirm(true)}>Bitir</button>}
        </div>
        {(confirm || answered === exam.questions.length) && (
          <div className="examsubmit pop">
            {answered < exam.questions.length && <span className="warn">{exam.questions.length - answered} soru boş; boşlar yanlış sayılır.</span>}
            <button className="primary" disabled={!!busy} onClick={submit}>✅ Sınavı teslim et</button>
            {answered < exam.questions.length && <button className="ghost" onClick={() => setConfirm(false)}>Vazgeç</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function ExamResult({ r, close, goStray }: { r: any; close: () => void; goStray: () => void }) {
  const [open, setOpen] = useState(false);
  const wrong = useMemo(() => r.review.filter((x: any) => !x.ok), [r]);
  return (
    <div className={`panel examres pop ${r.passed ? 'pass' : 'fail'}`}>
      {r.passed && <div className="confetti" aria-hidden>{Array.from({ length: 24 }, (_, k) => <i key={k} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 8) * 0.12}s` }} />)}</div>}
      <div className="scorebig"><AnimatedNumber value={r.score} /><small>/{r.total}</small></div>
      <div>
        <h3>{r.passed ? `🎓 Tebrikler, artık ${r.title}sın!` : '📚 Bu sefer olmadı'}</h3>
        <p className="small">{r.passed ? `${r.perk} İtibarın +${r.reputation} arttı.` : `Geçmek için ${r.pass} doğru gerekiyordu. Yanlışlarını incele; ${r.retryAt ? 'kısa süre sonra' : ''} yeniden girebilirsin.`}{r.late ? ' Süre dolduktan sonra teslim edildiği için cevaplar sayılmadı.' : ''}</p>
        <div className="row">
          <button onClick={() => setOpen(!open)}>{open ? 'Cevapları gizle' : `Cevap anahtarı (${wrong.length} yanlış)`}</button>
          {r.passed && r.title === 'Veteriner Hekim' && <button className="primary" onClick={goStray}>🐾 Sokak hayvanlarını tedavi et</button>}
          <button className="ghost" onClick={close}>Kapat</button>
        </div>
      </div>
      {open && <ol className="review">{r.review.map((x: any, k: number) => <li key={k} className={x.ok ? 'ok' : 'bad'}><b>{x.text}</b><span>{x.ok ? '✓' : '✗'} Senin cevabın: {x.chosen ?? 'boş'}{!x.ok && <> · Doğrusu: <em>{x.correct}</em></>}</span></li>)}</ol>}
    </div>
  );
}

const KIND: Record<string, string> = { feed: '🥣 Besleme', treat: '🩹 Tedavi', station: '🏠 İstasyon kuruldu', 'station-day': '💧 İstasyon dolduruldu' };

/** Sokak dostları: mama verme, istasyon kurma, (veteriner hekimsen) tedavi. İyilik puanı itibara dönüşür. */
export function StrayView({ me, refresh, goExams }: { me: any; refresh: () => void; goExams: () => void }) {
  const { data, reload } = usePoll(() => get('/api/strays'), 8000);
  const { busy, run } = useAction();
  const [city, setCity] = useState('');
  const [last, setLast] = useState<any>(null);
  if (!data) return <div className="panel full">Sokak dostları yükleniyor…</div>;
  const cityId = city || data.cities[0]?.id;
  const cityName = (id: string) => data.cities.find((c: any) => c.id === id)?.name ?? id;
  const done = (r: any) => { if (r) { setLast(r); reload(); refresh(); } };
  const feedCost = Math.round(data.rules.feedKg * data.rules.mamaPricePerKg);
  return (
    <div className="stray fadein">
      <div className="fin-head">
        <div><h2>🐾 Sokak dostları</h2><p className="muted small">Mama ver, mama ve su istasyonu kur; veteriner hekimsen hasta hayvanları tedavi et. Her {data.rules.pointsPerRep} iyilik puanı şirketine +1 itibar kazandırır. Stokunda evcil hayvan maması varsa önce o kullanılır.</p></div>
        <label className="small">Şehir <select value={cityId} onChange={(e) => setCity(e.target.value)}>{data.cities.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      <div className="row4 panel">
        <Stat label="Doyurulan hayvan" value={<AnimatedNumber value={data.totals.animals} />} sub={`${data.totals.kg.toLocaleString('tr-TR')} kg mama`} />
        <Stat label="İyilik puanı" value={<AnimatedNumber value={data.goodwill} />} sub={`+1 itibara ${data.nextRepIn} puan`} tone="ok" />
        <Stat label="Tedavi" value={data.totals.treats} sub={data.canTreat ? 'Veteriner hekimsin' : 'Diploma gerekir'} />
        <Stat label="Toplam bağış" value={tl(data.totals.cost, true)} />
      </div>
      {last && (
        <div className="panel okbox pop" key={JSON.stringify(last)}>
          <span className="pawrain" aria-hidden>{'🐾'.repeat(5)}</span>
          {last.cats != null && <>Mamayı döktün: <b>{last.cats} kedi</b> ve <b>{last.dogs} köpek</b> karnını doyurdu ({last.kg} kg, {last.fromStock ? 'kendi stoğundan' : tl(last.cost, true)}).</>}
          {last.case && <>Tedavi edildi: <b>{last.case}</b> ({tl(last.cost, true)}{last.clinic ? ', kliniğin sayesinde yarı fiyat' : ''}).</>}
          {last.name && <><b>{last.name}</b> kuruldu; her oyun günü {last.perDayKg} kg mama ile kendiliğinden dolar.</>}
          {last.reputation > 0 && <b className="ok"> İtibar +{last.reputation}!</b>}
        </div>
      )}
      <div className="straycards">
        <div className="panel strayact pop">
          <div className="strayico">🥣</div>
          <h3>Mama ver</h3>
          <p className="small muted">{data.rules.feedKg} kg mama ≈ {tl(feedCost, true)} · saatte {data.rules.feedPerHour} kez · +{data.rules.feedPoints} puan</p>
          <Bar value={data.hour.feedLeft / data.rules.feedPerHour} tone="ok" />
          {data.hour.feedLeft > 0
            ? <button className="primary wide" disabled={!!busy || me.kpi.cash < feedCost} onClick={() => run('feed', () => post('/api/strays/feed', { cityId })).then(done)}>🥣 {cityName(cityId)} sokaklarında besle ({data.hour.feedLeft} hak)</button>
            : <button className="wide" disabled>Yeni hak: <Countdown to={data.hour.nextFeedAt} /></button>}
        </div>
        <div className="panel strayact pop" style={{ animationDelay: '60ms' }}>
          <div className="strayico">🩺</div>
          <h3>Tedavi et</h3>
          <p className="small muted">{tl(data.treatCost, true)} / vaka{data.hasClinic ? ' (kliniğin var: yarı fiyat)' : ''} · saatte {data.rules.treatPerHour} · +{data.rules.treatPoints} puan</p>
          {data.canTreat
            ? <button className="primary wide" disabled={!!busy || data.hour.treatLeft <= 0 || me.kpi.cash < data.treatCost} onClick={() => run('treat', () => post('/api/strays/treat', { cityId })).then(done)}>🩹 Hasta bir dostu tedavi et ({data.hour.treatLeft} hak)</button>
            : <button className="wide" onClick={goExams}>🔒 Önce Veteriner Hekim diploması al</button>}
        </div>
        <div className="panel strayact pop" style={{ animationDelay: '120ms' }}>
          <div className="strayico">🏠</div>
          <h3>Mama ve su istasyonu</h3>
          <p className="small muted">Kurulum {tl(data.rules.stationCost, true)} · günde {data.rules.stationKgPerDay} kg mama kendiliğinden · {data.stations.length}/{data.rules.maxStations}</p>
          <button className="primary wide" disabled={!!busy || data.stations.length >= data.rules.maxStations || me.kpi.cash < data.rules.stationCost} onClick={() => run('st', () => post('/api/strays/stations', { cityId })).then(done)}>🏠 {cityName(cityId)} için istasyon kur</button>
        </div>
      </div>
      <div className="split2">
        <div className="panel">
          <h4>İstasyonlarım</h4>
          {data.stations.length === 0 ? <Empty title="Henüz istasyonun yok">İstasyon kurarsan sen oyunda yokken de her gün sokak hayvanları beslenir.</Empty> : (
            <ul className="plain">{data.stations.map((s: any) => <li key={s.id} className="rowin"><span>🏠 {s.name}</span><small className="muted">son dolum gün {s.lastDay}</small><button className="ghost small" disabled={!!busy} onClick={() => run(`c-${s.id}`, () => post(`/api/strays/stations/${s.id}/close`), 'İstasyon kapatıldı').then(() => reload())}>Kapat</button></li>)}</ul>
          )}
          <h4 style={{ marginTop: 14 }}>Son iyilikler</h4>
          {data.recent.length === 0 ? <p className="muted small">Henüz kayıt yok.</p> : <ul className="plain">{data.recent.map((r: any, k: number) => <li key={k} className="rowin"><span>{KIND[r.kind]} · {cityName(r.cityId)}</span><small className="muted">{r.animals ? `${r.animals} hayvan · ` : ''}{tl(r.cost, true)}{r.points ? ` · +${r.points} puan` : ''}</small></li>)}</ul>}
        </div>
        <div className="panel">
          <h4>🏅 En çok hayvan doyuran şirketler</h4>
          {data.leaderboard.length === 0 ? <p className="muted small">İlk sen ol!</p> : <ol className="lb">{data.leaderboard.map((t: any, k: number) => <li key={k} className="rowin"><i style={{ background: t.color }} />{t.name}<b>{t.animals.toLocaleString('tr-TR')} 🐾</b></li>)}</ol>}
        </div>
      </div>
    </div>
  );
}
