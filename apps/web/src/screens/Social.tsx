import { useEffect, useRef, useState } from 'react';
import { get, post } from '../api';
import { Empty, tl, useAction, usePoll } from '../ui';

export function SocialView({ me, refresh }: { me: any; refresh: () => void }) {
  const { data, reload } = usePoll(() => get('/api/friends'), 8000);
  const [chat, setChat] = useState<{ id: string | null; name: string }>({ id: null, name: 'Dünya sohbeti' });
  const [username, setUsername] = useState('');
  const { busy, run } = useAction();
  const done = () => { reload(); refresh(); };
  return (
    <div className="social">
      <div className="panel friends">
        <h3>Arkadaşlar</h3>
        <form className="addfriend" onSubmit={(e) => { e.preventDefault(); run('add', () => post<any>('/api/friends', { username }), (r: any) => r.status === 'accepted' ? `${r.username} ile artık arkadaşsınız` : `${r.username} kullanıcısına istek gönderildi`).then((r) => { if (r) { setUsername(''); done(); } }); }}>
          <input placeholder="Kullanıcı adı" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} />
          <button className="primary" disabled={!!busy || !username.trim()}>Ekle</button>
        </form>
        <button className={`fitem ${chat.id === null ? 'on' : ''}`} onClick={() => setChat({ id: null, name: 'Dünya sohbeti' })}><b>🌐 Dünya sohbeti</b><small>Tüm oyuncular</small></button>
        {data?.incoming.length > 0 && <h4>Gelen istekler</h4>}
        {data?.incoming.map((f: any) => (
          <div key={f.id} className="fitem req">
            <b>{f.username}</b><small>{f.company ?? 'Şirketi yok'}</small>
            <div className="actions"><button className="primary" disabled={!!busy} onClick={() => run('acc', () => post(`/api/friends/${f.id}/accept`), 'Arkadaş eklendi').then((r) => r && done())}>Kabul</button><button className="ghost" disabled={!!busy} onClick={() => run('dec', () => post(`/api/friends/${f.id}/decline`), 'İstek reddedildi').then((r) => r && done())}>Reddet</button></div>
          </div>
        ))}
        <h4>Arkadaşların ({data?.friends.length ?? 0})</h4>
        {data?.friends.map((f: any) => (
          <button key={f.id} className={`fitem ${chat.id === f.id ? 'on' : ''}`} onClick={() => setChat({ id: f.id, name: f.username })}>
            <b><i className="dot" style={{ background: f.color ?? '#888' }} /> {f.username}{f.unread > 0 && <em className="badge">{f.unread}</em>}</b>
            <small>{f.company ?? '—'}{f.rank ? ` · #${f.rank} · ${tl(f.netWorth, true)}` : ''}</small>
          </button>
        ))}
        {data && !data.friends.length && <p className="muted small">Henüz arkadaşın yok. Sıralama ekranındaki oyuncuların kullanıcı adıyla ekleyebilirsin.</p>}
        {data?.outgoing.length > 0 && <><h4>Gönderilen istekler</h4>{data.outgoing.map((f: any) => <div key={f.id} className="small muted">{f.username} · yanıt bekleniyor</div>)}</>}
      </div>
      <Chat key={chat.id ?? 'dunya'} chat={chat} me={me} onChange={done} />
    </div>
  );
}

function Chat({ chat, me, onChange }: { chat: { id: string | null; name: string }; me: any; onChange: () => void }) {
  const [msgs, setMsgs] = useState<any[]>([]);
  const [text, setText] = useState('');
  const { busy, run } = useAction();
  const box = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  const load = async () => {
    try {
      const r = await get(`/api/messages?${chat.id ? `with=${chat.id}&` : ''}after=${last.current}`);
      if (r.messages.length) {
        last.current = r.messages[r.messages.length - 1].id;
        setMsgs((m) => [...m, ...r.messages].slice(-200));
        setTimeout(() => box.current?.scrollTo({ top: box.current.scrollHeight }), 30);
        if (chat.id) onChange();
      }
    } catch { /* bağlantı sorunu: bir sonraki turda yeniden dener */ }
  };
  useEffect(() => { load(); const t = setInterval(load, 2500); return () => clearInterval(t); }, []);
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    run('send', () => post('/api/messages', chat.id ? { to: chat.id, body } : { body })).then((r) => { if (r) { setText(''); load(); } });
  };
  return (
    <div className="panel chat">
      <header className="sq-head"><h3>{chat.id ? `💬 ${chat.name}` : '🌐 Dünya sohbeti'}</h3>
        {chat.id && <button className="ghost small" onClick={() => confirm(`${chat.name} engellensin mi? Arkadaşlıktan da çıkarılır.`) && run('blk', () => post(`/api/blocks/${chat.id}`, { block: true }), 'Oyuncu engellendi').then((r) => r && onChange())}>Engelle</button>}
        {chat.id && <button className="ghost small" onClick={() => confirm(`${chat.name} arkadaşlıktan çıkarılsın mı?`) && run('rm', () => post(`/api/friends/${chat.id}/remove`), 'Arkadaşlıktan çıkarıldı').then((r) => r && onChange())}>Arkadaşlıktan çıkar</button>}
      </header>
      <div className="msgs" ref={box}>
        {msgs.map((m) => (
          <div key={m.id} className={`msg ${m.mine ? 'mine' : ''}`}>
            {!m.mine && <b style={{ color: m.color ?? undefined }}>{m.username}{m.company ? ` · ${m.company}` : ''}</b>}
            <p>{m.body}</p>
            <small>{new Date(m.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}{!m.mine && !chat.id && <button className="link" onClick={() => run('rep', () => post(`/api/messages/${m.id}/report`, { reason: 'uygunsuz' }), 'Şikâyet alındı; teşekkürler')}> · şikâyet et</button>}</small>
          </div>
        ))}
        {!msgs.length && <Empty title="Henüz mesaj yok">İlk mesajı sen yaz.</Empty>}
      </div>
      <form className="send" onSubmit={send}>
        <input placeholder={chat.id ? 'Mesaj yaz…' : 'Herkese yaz… (saygılı ol, kişisel bilgi paylaşma)'} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
        <button className="primary" disabled={!!busy || !text.trim()}>Gönder</button>
      </form>
      <small className="muted">Dünya sohbetinde dakikada en çok 8 mesaj. 3 şikâyet alan mesaj otomatik gizlenir. Telefon, adres gibi kişisel bilgileri paylaşma.</small>
    </div>
  );
}

export function RewardsView({ refresh }: { refresh: () => void }) {
  const { data, reload } = usePoll(() => get('/api/rewards'), 10000);
  const { busy, run } = useAction();
  const [period, setPeriod] = useState('gun');
  if (!data) return <div className="panel full">Yükleniyor…</div>;
  const done = () => { reload(); refresh(); };
  const periods = data.periods ?? [];
  const cur = periods.find((p: any) => p.id === period) ?? periods[0];
  return (
    <div className="rewards">
      <section className="panel">
        <h3>🎁 Günlük giriş ödülü</h3>
        <div className="streak">{data.login.cycle.map((r: number, i: number) => {
          const day = i + 1;
          const st = data.login.streak;
          const inCycle = st > 0 && !(!data.login.claimedToday && (data.login.nextStreak - 1) % 7 === 0) ? ((st - 1) % 7) + 1 : 0;
          const next = !data.login.claimedToday && day === ((data.login.nextStreak - 1) % 7) + 1;
          return <div key={i} className={`sday ${day <= inCycle ? 'got' : ''} ${next ? 'next' : ''}`}><small>{day}. gün</small><b>{tl(r, true)}</b></div>;
        })}</div>
        <button className="primary" disabled={!!busy || data.login.claimedToday} onClick={() => run('l', () => post<any>('/api/rewards/login'), (r: any) => `${r.streak}. gün ödülü: ${tl(r.reward)}`).then((r) => r && done())}>{data.login.claimedToday ? 'Bugünkü ödül alındı — yarın tekrar gel' : `Ödülü al · ${tl(data.login.nextReward)}`}</button>
      </section>
      <section className="panel missions">
        <div className="hrow"><h3>📋 Görevler</h3><small className="muted">{cur.label} · yenilenme {new Date(cur.resetsAt).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></div>
        <div className="seg ptabs">{periods.map((p: any) => {
          const ready = p.missions.filter((m: any) => m.done && !m.claimed).length + (p.bonus.ready ? 1 : 0);
          return <button key={p.id} className={period === p.id ? 'on' : ''} onClick={() => setPeriod(p.id)}>{p.icon} {p.name}{ready > 0 && <em className="rdy">{ready}</em>}</button>;
        })}</div>
        <div className={`chest ${cur.bonus.claimed ? 'claimed' : cur.bonus.ready ? 'ready' : ''}`}>
          <span className="chestico">{cur.bonus.claimed ? '📭' : '🎁'}</span>
          <div><b>{cur.name} sandık: {tl(cur.bonus.reward, true)}</b><small>{cur.bonus.claimed ? 'Alındı' : cur.bonus.ready ? 'Tüm görevler bitti: sandığı aç!' : `Tüm ${cur.name.toLocaleLowerCase('tr')} görevleri bitir ve ödüllerini al (${cur.bonus.left} görev kaldı)`}</small></div>
          <button className={cur.bonus.ready ? 'primary' : ''} disabled={!!busy || !cur.bonus.ready} onClick={() => run('b', () => post('/api/rewards/missions/bonus', { period: cur.id }), 'Sandık açıldı').then((r) => r && done())}>{cur.bonus.claimed ? 'Alındı' : 'Sandığı aç'}</button>
        </div>
        {cur.missions.map((m: any) => (
          <div key={m.id} className={`mission ${m.claimed ? 'claimed' : m.done ? 'ready' : ''}`}>
            <div><b>{m.title}</b><small>{m.progress.toLocaleString('tr-TR')}/{m.target.toLocaleString('tr-TR')} · ödül {tl(m.reward, true)}</small></div>
            <div className="bar ok"><i style={{ width: `${(m.progress / m.target) * 100}%` }} /></div>
            <button className={m.done && !m.claimed ? 'primary' : ''} disabled={!!busy || !m.done || m.claimed} onClick={() => run('m', () => post(`/api/rewards/missions/${m.id}`, { period: cur.id }), 'Görev ödülü alındı').then((r) => r && done())}>{m.claimed ? 'Alındı' : m.done ? 'Ödülü al' : 'Devam ediyor'}</button>
          </div>
        ))}
      </section>
      <section className="panel ach">
        <h3>🏅 Başarımlar ({data.achievements.filter((a: any) => a.earned).length}/{data.achievements.length})</h3>
        <div className="achs">{data.achievements.map((a: any) => (
          <div key={a.id} className={`achv ${a.earned ? 'earned' : ''}`}>
            <span className="icon">{a.icon}</span>
            <b>{a.title}</b><small>{a.desc}</small>
            <div className="bar ok"><i style={{ width: `${Math.min(1, a.value / a.target) * 100}%` }} /></div>
            <small>{a.earned ? `Kazanıldı · ${tl(a.reward, true)}` : `${Math.min(a.value, a.target)}/${a.target} · ödül ${tl(a.reward, true)}`}</small>
          </div>
        ))}</div>
      </section>
    </div>
  );
}

export function LeagueView() {
  const { data } = usePoll(() => get('/api/league'), 15000);
  if (!data) return <div className="panel full">Yükleniyor…</div>;
  return (
    <div className="league">
      <section className="panel">
        <h2>🏆 {data.division.name} · Sezon {data.season}</h2>
        <p className="muted">Sezon bitişi: {new Date(data.endsAt).toLocaleString('tr-TR')}. Puan: sezon başından bu yana net varlık artışı. İlk 3 ödül: {data.division.prizes.map((p: number) => tl(p, true)).join(' / ')}. Büyüyen herkese katılım ödülü {tl(data.participationPrize, true)}.</p>
        <table className="tbl">
          <thead><tr><th>#</th><th>Şirket</th><th>Sezon başı</th><th>Şimdi</th><th>Artış</th></tr></thead>
          <tbody>{data.table.map((r: any) => (
            <tr key={r.id} className={r.mine ? 'me' : ''}><td>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</td><td><i className="dot" style={{ background: r.color }} /> {r.name}</td><td>{tl(r.start, true)}</td><td>{tl(r.current, true)}</td><td className={r.growth >= 0 ? 'ok' : 'bad'}>{r.growth >= 0 ? '+' : ''}{tl(r.growth, true)}</td></tr>
          ))}</tbody>
        </table>
      </section>
      <aside className="rightpanel">
        <h3>Ligler</h3>
        {data.divisions.map((d: any) => <div key={d.id} className={`facts ${d.id === data.division.id ? 'on' : ''}`}><div><span>{d.name}</span><b>{d.minNetWorth ? `≥ ${tl(d.minNetWorth, true)}` : 'Başlangıç'}</b></div><div><span>1. ödül</span><b>{tl(d.prizes[0], true)}</b></div></div>)}
        <h4>Geçmiş sezonların</h4>
        {data.past.length ? data.past.map((p: any) => <div key={p.season} className="small">Sezon {p.season}: {p.rank}. sıra · ödül {tl(p.prize ?? 0, true)}</div>) : <p className="muted small">İlk sezonun sürüyor.</p>}
      </aside>
    </div>
  );
}
