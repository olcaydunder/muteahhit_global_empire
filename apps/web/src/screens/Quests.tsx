import { useCallback, useEffect, useState } from 'react';
import { get, post } from '../api';
import { Bar, Empty, tl, useAction } from '../ui';

type Filter = 'hepsi' | 'alinabilir' | 'devam' | 'tamam';

export function QuestBookView({ refresh, go }: { refresh: () => void; go: (screen: string) => void }) {
  const [data, setData] = useState<any>(null);
  const [chapter, setChapter] = useState<string>('Eğitim');
  const [filter, setFilter] = useState<Filter>('hepsi');
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const { busy, run } = useAction();
  // Defter binlerce görev içerir: sunucudan yalnız seçili bölüm ya da arama sonucu istenir (bölüm değişince eski liste ekranda kalır)
  useEffect(() => { const t = setTimeout(() => setTerm(q.trim()), 350); return () => clearTimeout(t); }, [q]);
  const reload = useCallback(async () => {
    try { setData(await get(`/api/quests?chapter=${encodeURIComponent(chapter)}${term ? `&q=${encodeURIComponent(term)}` : ''}`)); } catch { /* sonraki turda yeniden denenir */ }
  }, [chapter, term]);
  useEffect(() => { reload(); const t = setInterval(() => { if (document.visibilityState !== 'hidden') reload(); }, 12000); return () => clearInterval(t); }, [reload]);
  if (!data) return <div className="panel full">Yükleniyor…</div>;
  const done = () => { reload(); refresh(); };
  const chapters: [string, { total: number; claimed: number; ready: number }][] = data.chapters.map((c: any) => [c.name, c]);
  const list = data.quests.filter((x: any) => filter === 'hepsi' || (filter === 'alinabilir' && x.done && !x.claimed && x.unlocked) || (filter === 'devam' && !x.done) || (filter === 'tamam' && x.claimed));
  const t = data.tutorialNext;
  return (
    <div className="questbook">
      <aside className="panel qchapters">
        <div className="qhead">
          <b>Görev defteri</b>
          <small>{data.claimed.toLocaleString('tr-TR')} / {data.total.toLocaleString('tr-TR')} tamamlandı</small>
          <Bar value={data.claimed / data.total} tone="ok" />
          <button className="primary" disabled={!!busy || !data.ready} onClick={() => run('all', () => post<any>('/api/quests/claim-all'), (r: any) => `${r.count} görev ödülü alındı: ${tl(r.total)}`).then((r) => r && done())}>Hazır olanları al ({data.ready})</button>
        </div>
        <input placeholder="Görevlerde ara…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chlist">
          {chapters.map(([name, c]) => (
            <button key={name} className={`ch ${chapter === name && !term ? 'on' : ''}`} onClick={() => { setChapter(name); setQ(''); }}>
              <span>{name}</span><small>{c.claimed}/{c.total}{c.ready ? <em> · {c.ready} hazır</em> : null}</small>
            </button>
          ))}
        </div>
      </aside>
      <section className="panel qmain">
        {t && (
          <div className="tutor">
            <div className="tstep">Eğitim · adım {data.tutorial.step}/{data.tutorial.total}</div>
            <h3>🎓 {t.title}</h3>
            <p>{t.lesson}</p>
            <div className="tbar"><Bar value={t.value / t.target} tone={t.done ? 'ok' : 'acc'} /><small>{Math.floor(t.value).toLocaleString('tr-TR')} / {t.target.toLocaleString('tr-TR')} · ödül {tl(t.reward)}</small></div>
            <div className="actions">
              {t.done ? <button className="primary" disabled={!!busy} onClick={() => run('t', () => post(`/api/quests/${t.id}/claim`), `Ödül alındı: ${tl(t.reward)}`).then((r) => r && done())}>Ödülü al, sonraki derse geç</button>
                : t.go && <button className="primary" onClick={() => go(t.go)}>Hemen yap →</button>}
            </div>
          </div>
        )}
        <div className="qtools">
          <h3>{term ? `Arama: “${q}”` : chapter}</h3>
          <div className="seg small">{([['hepsi', 'Hepsi'], ['alinabilir', 'Alınabilir'], ['devam', 'Devam eden'], ['tamam', 'Tamamlanan']] as [Filter, string][]).map(([id, label]) => <button key={id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>{label}</button>)}</div>
        </div>
        <div className="qlist">
          {list.slice(0, 300).map((x: any) => (
            <div key={x.id} className={`quest ${x.claimed ? 'claimed' : x.done && x.unlocked ? 'ready' : ''} ${!x.unlocked ? 'locked' : ''}`}>
              <button className="qtitle" onClick={() => setOpen(open === x.id ? null : x.id)}>
                <span className="qicon">{x.claimed ? '✅' : !x.unlocked ? '🔒' : x.done ? '🎁' : '📘'}</span>
                <b>{x.title}</b>
                <small>{tl(x.reward, true)}</small>
              </button>
              <Bar value={x.value / x.target} tone={x.done ? 'ok' : 'acc'} />
              <small className="muted">{Math.floor(x.value).toLocaleString('tr-TR')} / {x.target.toLocaleString('tr-TR')}</small>
              {open === x.id && <p className="lesson">{x.lesson}</p>}
              <div className="qact">
                {x.done && !x.claimed && x.unlocked && <button className="primary small" disabled={!!busy} onClick={() => run('c', () => post(`/api/quests/${x.id}/claim`), `Ödül alındı: ${tl(x.reward)}`).then((r) => r && done())}>Ödülü al</button>}
                {!x.done && x.go && <button className="ghost small" onClick={() => go(x.go)}>Git →</button>}
                {open !== x.id && <button className="ghost small" onClick={() => setOpen(x.id)}>Nasıl yapılır?</button>}
              </div>
            </div>
          ))}
          {!list.length && <Empty title="Bu filtrede görev yok" />}
          {data.matches > data.quests.length && <p className="muted small">{data.matches.toLocaleString('tr-TR')} görevden ilk {data.quests.length} tanesi gösteriliyor; aramayı daralt.</p>}
        </div>
      </section>
    </div>
  );
}
