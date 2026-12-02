import { useCallback, useEffect, useState } from 'react';
import { get, post } from '../api';
import { Empty, Stat, tl, useAction, usePoll } from '../ui';

const dt = (v: any) => (v ? new Date(v).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
/** ₺ girişi → kuruş (tam sayı). Boş ya da geçersizse null. */
const kurus = (s: string) => { const n = Number(String(s).replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null; };
type Tab = 'ozet' | 'oyuncu' | 'toplu' | 'haber' | 'parsel' | 'kayit' | 'sunucu';
const TABS: [Tab, string][] = [['ozet', '📊 Özet'], ['oyuncu', '👥 Oyuncular'], ['toplu', '🎁 Hediye ve duyuru'], ['haber', '📰 Haberler'], ['parsel', '🗺 Parseller'], ['kayit', '🧾 İşlem kaydı'], ['sunucu', '🖥 Sunucu']];
const ACTION_TR: Record<string, string> = { 'yonetici-tanimlandi': 'Yönetici tanımlandı', 'kilit-acildi': 'Kilit açıldı', 'kilit-hatali': 'Hatalı parola denemesi', hediye: 'Hediye', 'hediye-herkese': 'Herkese hediye', kesinti: 'Kesinti', 'sirket-duzenle': 'Şirket düzenlendi', engelle: 'Hesap engellendi', 'engel-kaldir': 'Engel kaldırıldı', 'parola-sifirla': 'Parola sıfırlandı', 'duyuru-herkese': 'Herkese duyuru', bildirim: 'Bildirim', 'haber-yayinla': 'Haber yayınlandı', 'haber-bitir': 'Haber bitirildi', 'parsel-hediye': 'Parsel hediye edildi', 'parsel-fiyat': 'Parsel fiyatı değişti' };

/** Yönetici paneli: görüntüleme serbest; değiştiren işlemler için parola kilidi açılır (30 dk). Her işlem kayda geçer. */
export function AdminView({ me, standalone, refresh }: { me: any; standalone?: boolean; refresh?: () => void }) {
  const [tab, setTab] = useState<Tab>('ozet');
  const [st, setSt] = useState<any>(null);
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [apk, setApk] = useState<any>(null);
  useEffect(() => { get<any>('/api/app-info').then((r) => setApk(r.adminApk)).catch(() => undefined); }, []);
  const { busy, run } = useAction();
  const reloadSt = useCallback(async () => { try { setSt(await get('/api/admin/status')); } catch { /* yoksay */ } }, []);
  useEffect(() => { reloadSt(); const t = setInterval(reloadSt, 30000); return () => clearInterval(t); }, [reloadSt]);
  if (!me?.account?.isAdmin) return (
    <div className="panel full">
      <Empty title="Bu bölüm yalnız yöneticiye açıktır">Bu hesap ({me?.account?.username}) yönetici olarak tanımlı değil.</Empty>
      {st?.claimable && (
        <div className="adminbox" style={{ maxWidth: 420, margin: '12px auto' }}>
          <b>🛡 İlk kurulum: yönetici etkinleştirme</b>
          <p className="muted small">Oyunun sahibiysen sana verilen tek kullanımlık kodu gir. Kod bir kez çalışır ve bu hesabı yönetici yapar.</p>
          <div className="row"><input placeholder="Etkinleştirme kodu" value={code} autoComplete="off" onChange={(e) => setCode(e.target.value)} />
            <button className="primary" disabled={!!busy || !code.trim()} onClick={() => run('cl', () => post('/api/admin/claim', { code }), 'Yönetici olarak tanımlandın').then((r) => { if (r) { setCode(''); refresh?.(); reloadSt(); } })}>Etkinleştir</button></div>
        </div>
      )}
    </div>
  );
  const unlocked = !!st?.unlocked;
  return (
    <div className={`adminview${standalone ? ' standalone' : ''}`}>
      <section className={`panel adminlock ${unlocked ? 'open' : ''}`}>
        <b>🛡 Yönetici paneli · {me.account.username}</b>
        {apk && <a className="small" href={apk.url}>📱 Yönetici uygulamasını indir (APK)</a>}
        {unlocked
          ? <><span className="ok small">Kilit açık · {dt(st.until)} kadar</span><button className="small" disabled={!!busy} onClick={() => run('lk', () => post('/api/admin/lock'), 'Kilitlendi').then(reloadSt)}>Kilitle</button></>
          : <><span className="warn small">Değişiklik yapmak için hesap parolanı gir</span>
            <input type="password" autoComplete="current-password" placeholder="Parola" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && pw) run('ul', () => post('/api/admin/unlock', { password: pw }), 'Kilit açıldı').then((r) => { if (r) setPw(''); reloadSt(); }); }} />
            <button className="primary small" disabled={!!busy || !pw} onClick={() => run('ul', () => post('/api/admin/unlock', { password: pw }), 'Kilit açıldı').then((r) => { if (r) setPw(''); reloadSt(); })}>Kilidi aç</button></>}
      </section>
      <div className="seg admintabs">{TABS.map(([id, label]) => <button key={id} className={`noico ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>)}</div>
      {tab === 'ozet' && <Overview />}
      {tab === 'oyuncu' && <Users unlocked={unlocked} />}
      {tab === 'toplu' && <Bulk unlocked={unlocked} />}
      {tab === 'haber' && <NewsAdmin unlocked={unlocked} />}
      {tab === 'parsel' && <Parcels unlocked={unlocked} />}
      {tab === 'kayit' && <Audit />}
      {tab === 'sunucu' && <Server />}
    </div>
  );
}

function Overview() {
  const { data } = usePoll(() => get<any>('/api/admin/overview'), 15000);
  if (!data) return <div className="panel">Yükleniyor…</div>;
  const a = data.accounts, e = data.economy;
  return (
    <>
      <section className="panel admingrid">
        <Stat label="Oyuncu hesabı" value={a.players.toLocaleString('tr-TR')} sub={`Son 24 saatte yeni: ${a.new_day}`} />
        <Stat label="Şu an çevrim içi" value={a.online} sub={`Son 24 saatte giren: ${a.active_day}`} tone="ok" />
        <Stat label="Engelli hesap" value={a.banned} tone={a.banned ? 'warn' : undefined} />
        <Stat label="Yapay (NPC) şirket" value={a.npcs} />
        <Stat label="Oyuncuların toplam nakdi" value={tl(e.cash, true)} />
        <Stat label="Oyuncuların toplam net varlığı" value={tl(e.net_worth, true)} />
        <Stat label="Verilen hediye" value={tl(data.gifts.total, true)} sub={`${data.gifts.count} işlem`} />
        <Stat label="Parsel" value={data.land.total.toLocaleString('tr-TR')} sub={`${data.land.owned} sahipli · ${data.land.listed.toLocaleString('tr-TR')} satılık`} />
        <Stat label="Proje" value={data.projects.total} sub={`${data.projects.building} inşaatta · ${data.projects.done} bitti`} />
        <Stat label="Tesis" value={data.misc.facilities} />
        <Stat label="Açık ihale" value={data.misc.tenders.toLocaleString('tr-TR')} />
        <Stat label="Yürürlükte haber" value={data.misc.news} />
        <Stat label="Açılmış bölge" value={data.misc.regions.toLocaleString('tr-TR')} />
        <Stat label="Veritabanı" value={`${(data.misc.db_bytes / 1048576).toFixed(0)} MB`} sub={`${data.misc.entries.toLocaleString('tr-TR')} defter kaydı`} />
      </section>
      <section className="panel">
        <h3>En değerli 10 şirket</h3>
        <table className="admintable"><thead><tr><th>#</th><th>Şirket</th><th>Kullanıcı</th><th>Nakit</th><th>Net varlık</th></tr></thead>
          <tbody>{data.top.map((r: any, i: number) => <tr key={r.id}><td>{i + 1}</td><td><i className="dot" style={{ background: r.color }} /> {r.name}</td><td>{r.username}</td><td>{tl(r.cash, true)}</td><td>{tl(r.net_worth, true)}</td></tr>)}</tbody></table>
        <p className="muted small">Yöneticiler: {data.admins.join(', ') || '—'}</p>
      </section>
    </>
  );
}

function Users({ unlocked }: { unlocked: boolean }) {
  const [q, setQ] = useState(''); const [term, setTerm] = useState(''); const [sort, setSort] = useState('varlik'); const [npc, setNpc] = useState(false); const [page, setPage] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { const t = setTimeout(() => { setTerm(q.trim()); setPage(0); }, 350); return () => clearTimeout(t); }, [q]);
  const { data } = usePoll(() => get<any>(`/api/admin/users?q=${encodeURIComponent(term)}&sort=${sort}&npc=${npc ? 1 : 0}&page=${page}`), 20000, [term, sort, npc, page]);
  return (
    <div className="adminsplit">
      <section className="panel">
        <div className="admintools">
          <input placeholder="Kullanıcı adı, e-posta ya da şirket ara…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }}><option value="varlik">Net varlığa göre</option><option value="nakit">Nakde göre</option><option value="yeni">En yeni kayıt</option><option value="son">Son giriş</option></select>
          <label className="small"><input type="checkbox" checked={npc} onChange={(e) => { setNpc(e.target.checked); setPage(0); }} /> NPC</label>
        </div>
        {!data ? <p className="muted">Yükleniyor…</p> : data.users.length === 0 ? <Empty title="Sonuç yok" /> : (
          <div className="adminlist">{data.users.map((u: any) => (
            <button key={u.account_id} className={`noico adminrow ${sel === u.account_id ? 'on' : ''} ${u.banned_at ? 'banned' : ''}`} onClick={() => setSel(u.account_id)}>
              <span><b>{u.username}</b>{u.admin && <em className="minebadge">Yönetici</em>}{u.banned_at && <em className="banbadge">Engelli</em>}<small>{u.name ?? 'Şirket kurmamış'}</small></span>
              <span className="r"><b>{tl(u.net_worth, true)}</b><small>nakit {tl(u.cash, true)}</small></span>
            </button>
          ))}</div>
        )}
        {data && <div className="adminpager"><button className="small noico" disabled={page === 0} onClick={() => setPage(page - 1)}>‹ Önceki</button><span className="muted small">Sayfa {page + 1}</span><button className="small noico" disabled={!data.more} onClick={() => setPage(page + 1)}>Sonraki ›</button></div>}
      </section>
      <section className="panel">{sel ? <UserDetail id={sel} unlocked={unlocked} /> : <Empty title="Bir oyuncu seç">Ayrıntıları ve işlemleri burada görürsün.</Empty>}</section>
    </div>
  );
}

function UserDetail({ id, unlocked }: { id: string; unlocked: boolean }) {
  const { data, reload } = usePoll(() => get<any>(`/api/admin/users/${id}`), 15000, [id]);
  const { busy, run } = useAction();
  const [amt, setAmt] = useState(''); const [note, setNote] = useState(''); const [msg, setMsg] = useState(''); const [rep, setRep] = useState(''); const [score, setScore] = useState(''); const [reason, setReason] = useState(''); const [parcel, setParcel] = useState(''); const [temp, setTemp] = useState<any>(null);
  useEffect(() => { setTemp(null); setAmt(''); setNote(''); setMsg(''); setRep(''); setScore(''); setReason(''); setParcel(''); }, [id]);
  if (!data) return <p className="muted">Yükleniyor…</p>;
  const a = data.account, c = data.company, off = !!busy || !unlocked;
  const act = (k: string, fn: () => Promise<any>, ok: string) => run(k, fn, ok).then((r) => { reload(); return r; });
  return (
    <div className="admindetail">
      <h3>{a.username} {a.admin && <em className="minebadge">Yönetici</em>} {a.banned_at && <em className="banbadge">Engelli</em>}</h3>
      <p className="small muted">{a.email} · kayıt {dt(a.created_at)} · son giriş {dt(a.last_seen_at)}{a.banned_at ? ` · engel: ${a.ban_reason}` : ''}</p>
      {!unlocked && <p className="warn small">İşlem yapmak için üstten yönetici kilidini aç.</p>}
      {c ? <>
        <div className="admingrid sm">
          <Stat label="Şirket" value={c.name} sub={`${c.scenario} · ${c.home}`} />
          <Stat label="Nakit" value={tl(c.cash, true)} /><Stat label="Net varlık" value={tl(c.netWorth, true)} /><Stat label="Borç" value={tl(data.counts.debt, true)} sub={`${data.counts.loans} kredi`} />
          <Stat label="İtibar / kredi puanı" value={`${c.reputation} / ${c.creditScore}`} /><Stat label="Varlıklar" value={`${data.counts.parcels} parsel`} sub={`${data.counts.projects} proje · ${data.counts.facilities} tesis · ${data.counts.branches} şube`} />
        </div>
        <div className="adminbox"><b>🎁 Hediye / kesinti</b>
          <div className="row"><input inputMode="decimal" placeholder="Tutar (₺)" value={amt} onChange={(e) => setAmt(e.target.value)} /><input placeholder="Not (oyuncu görür)" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} /></div>
          <div className="row"><button className="primary" disabled={off || !kurus(amt)} onClick={() => act('g', () => post('/api/admin/gift', { companyId: c.id, amount: kurus(amt), note }), 'Hediye gönderildi').then((r) => r && setAmt(''))}>Hediye gönder</button>
            <button className="danger" disabled={off || !kurus(amt) || !note.trim()} onClick={() => confirm(`${a.username} kasasından ${amt} ₺ kesilsin mi?`) && act('d', () => post('/api/admin/deduct', { companyId: c.id, amount: kurus(amt), note }), 'Kesinti yapıldı').then((r) => r && setAmt(''))}>Kesinti yap (not zorunlu)</button></div>
        </div>
        <div className="adminbox"><b>🗺 Parsel hediye et</b>
          <div className="row"><input placeholder="Parsel kimliği (haritada parsel panelinde yazar)" value={parcel} onChange={(e) => setParcel(e.target.value)} /><button disabled={off || !parcel.trim()} onClick={() => act('pg', () => post(`/api/admin/parcels/${encodeURIComponent(parcel.trim())}`, { giveTo: c.id }), 'Parsel hediye edildi').then((r) => r && setParcel(''))}>Parseli ver</button></div>
        </div>
        <div className="adminbox"><b>⭐ İtibar ve kredi puanı</b>
          <div className="row"><input inputMode="numeric" placeholder={`İtibar (0–100), şu an ${c.reputation}`} value={rep} onChange={(e) => setRep(e.target.value)} /><input inputMode="numeric" placeholder={`Kredi puanı (0–1900), şu an ${c.creditScore}`} value={score} onChange={(e) => setScore(e.target.value)} />
            <button disabled={off || (!rep && !score)} onClick={() => act('s', () => post(`/api/admin/companies/${c.id}`, { ...(rep ? { reputation: Number(rep) } : {}), ...(score ? { creditScore: Number(score) } : {}) }), 'Kaydedildi').then((r) => { if (r) { setRep(''); setScore(''); } })}>Kaydet</button></div>
        </div>
        <div className="adminbox"><b>📣 Bildirim gönder</b>
          <div className="row"><input placeholder="Mesaj" value={msg} maxLength={300} onChange={(e) => setMsg(e.target.value)} /><button disabled={off || !msg.trim()} onClick={() => act('n', () => post('/api/admin/announce', { companyId: c.id, message: msg }), 'Bildirim gönderildi').then((r) => r && setMsg(''))}>Gönder</button></div>
        </div>
      </> : <p className="muted">Bu hesap henüz şirket kurmamış.</p>}
      {!a.is_npc && <div className="adminbox"><b>🔐 Hesap</b>
        <div className="row">{a.banned_at
          ? <button disabled={off} onClick={() => act('ub', () => post(`/api/admin/accounts/${a.id}/ban`, { on: false }), 'Engel kaldırıldı')}>Engeli kaldır</button>
          : <><input placeholder="Engelleme gerekçesi" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /><button className="danger" disabled={off || !reason.trim() || a.admin} onClick={() => confirm(`${a.username} engellensin mi? Tüm oturumları kapanır.`) && act('b', () => post(`/api/admin/accounts/${a.id}/ban`, { reason }), 'Hesap engellendi').then((r) => r && setReason(''))}>Hesabı engelle</button></>}
          <button disabled={off} onClick={() => confirm(`${a.username} için geçici parola üretilsin mi? Eski parola geçersiz olur.`) && act('rp', () => post<any>(`/api/admin/accounts/${a.id}/reset-password`), 'Geçici parola üretildi').then((r) => r && setTemp(r))}>Parolayı sıfırla</button></div>
        {temp && <p className="callout ok small">Geçici parola (yalnız şimdi görünür, oyuncuya ilet): <b className="mono">{temp.tempPassword}</b></p>}
      </div>}
      {data.journal?.length > 0 && <details className="adminbox"><summary><b>📒 Son 25 defter kaydı</b></summary>
        <table className="admintable"><tbody>{data.journal.map((j: any, i: number) => <tr key={i}><td className="muted">{dt(j.occurred_at)}</td><td>{j.description}</td><td className={j.cash < 0 ? 'bad' : j.cash > 0 ? 'ok' : 'muted'}>{j.cash ? tl(j.cash, true) : '—'}</td></tr>)}</tbody></table></details>}
      {data.history?.length > 0 && <details className="adminbox"><summary><b>🧾 Bu oyuncuya yapılan yönetici işlemleri</b></summary>
        <ul className="auditlist">{data.history.map((h: any, i: number) => <li key={i}><small className="muted">{dt(h.at)} · {h.admin}</small> {ACTION_TR[h.action] ?? h.action} <small className="muted">{detailText(h.detail)}</small></li>)}</ul></details>}
    </div>
  );
}
const detailText = (d: any) => Object.entries(d ?? {}).map(([k, v]) => `${k}: ${k === 'amount' || k === 'total' || k === 'value' || k === 'from' || k === 'to' || k === 'asked' ? tl(Number(v), true) : v}`).join(' · ');

function Bulk({ unlocked }: { unlocked: boolean }) {
  const { busy, run } = useAction();
  const [amt, setAmt] = useState(''); const [note, setNote] = useState(''); const [msg, setMsg] = useState('');
  const off = !!busy || !unlocked;
  return (
    <div className="adminsplit">
      <section className="panel"><h3>🎁 Tüm oyunculara hediye</h3>
        <p className="muted small">Engelli olmayan tüm gerçek oyuncuların kasasına aynı tutar yatar (NPC şirketlere verilmez). Deftere ödül geliri olarak işlenir ve herkese bildirim gider.</p>
        <label className="field"><span>Kişi başı tutar (₺)</span><input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="örn. 500000" /></label>
        <label className="field"><span>Not (oyuncular görür)</span><input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="örn. Bayram hediyesi" /></label>
        <button className="primary wide" disabled={off || !kurus(amt)} onClick={() => confirm(`Tüm oyunculara kişi başı ${amt} ₺ gönderilsin mi?`) && run('ga', () => post<any>('/api/admin/gift', { all: true, amount: kurus(amt), note }), (r: any) => `${r.count} oyuncuya toplam ${tl(r.total, true)} gönderildi`).then((r) => r && setAmt(''))}>Herkese gönder</button>
        {!unlocked && <p className="warn small">Önce yönetici kilidini aç.</p>}
      </section>
      <section className="panel"><h3>📣 Tüm oyunculara duyuru</h3>
        <p className="muted small">Mesaj, her oyuncunun bildirim zilinde görünür.</p>
        <label className="field"><span>Duyuru metni</span><input value={msg} maxLength={300} onChange={(e) => setMsg(e.target.value)} placeholder="örn. Bu akşam 23:00'te 5 dakikalık bakım var" /></label>
        <button className="primary wide" disabled={off || !msg.trim()} onClick={() => run('an', () => post<any>('/api/admin/announce', { all: true, message: msg }), (r: any) => `${r.count} oyuncuya duyuru gitti`).then((r) => r && setMsg(''))}>Duyuruyu gönder</button>
      </section>
    </div>
  );
}

function NewsAdmin({ unlocked }: { unlocked: boolean }) {
  const { data, reload } = usePoll(() => get<any>('/api/admin/news'), 15000);
  const { busy, run } = useAction();
  const [def, setDef] = useState('imar-plani'); const [city, setCity] = useState('ist'); const [country, setCountry] = useState('TR');
  const [f, setF] = useState<Record<string, string>>({});
  if (!data) return <div className="panel">Yükleniyor…</div>;
  const d = data.defs.find((x: any) => x.id === def), off = !!busy || !unlocked;
  const body = () => ({ defId: def, cityId: city, country, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])) });
  const rng = (p?: [number, number]) => (p ? `${p[0]}…${p[1]}` : 'yok');
  return (
    <div className="adminsplit">
      <section className="panel"><h3>📰 Haber yayınla</h3>
        <label className="field"><span>Haber türü</span><select value={def} onChange={(e) => { setDef(e.target.value); setF({}); }}>{data.defs.map((x: any) => <option key={x.id} value={x.id}>{x.icon} {x.title.replace('{yer}: ', '')} ({x.scope === 'country' ? 'ülke' : x.scope === 'city' ? 'şehir' : 'ilçe/semt'})</option>)}</select></label>
        {d?.scope === 'country'
          ? <label className="field"><span>Ülke kodu</span><input value={country} maxLength={2} onChange={(e) => setCountry(e.target.value.toUpperCase())} /></label>
          : <label className="field"><span>Şehir{d?.scope === 'district' ? ' (ilçe/semt rastgele seçilir)' : ''}</span><select value={city} onChange={(e) => setCity(e.target.value)}>{data.cities.map((c: any) => <option key={c.id} value={c.id}>{c.name} ({c.country_code})</option>)}</select></label>}
        <p className="muted small">Boş bırakılan etkiler türün olağan aralığından zarla belirlenir.</p>
        <div className="admingrid sm">{([['land', 'Arsa %', d?.land], ['sale', 'Daire %', d?.sale], ['demand', 'Talep %', d?.demand], ['build', 'İnşaat maliyeti %', d?.build], ['rate', 'Faiz (puan)', d?.rate], ['damage', 'Hasar %', d?.damage], ['minutes', 'Süre (dk)', d?.minutes]] as [string, string, any][]).map(([k, label, p]) => (
          <label key={k} className="field"><span>{label} <small className="muted">({rng(p)})</small></span><input inputMode="decimal" value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
        ))}</div>
        <button className="primary wide" disabled={off} onClick={() => run('np', () => post('/api/admin/news', body()), 'Haber yayınlandı').then((r) => { if (r) { setF({}); reload(); } })}>Haberi yayınla</button>
        {!unlocked && <p className="warn small">Önce yönetici kilidini aç.</p>}
      </section>
      <section className="panel"><h3>Haberler</h3>
        <div className="adminlist">{data.events.map((e: any) => (
          <div key={e.id} className={`adminrow static ${e.active ? '' : 'past'}`}>
            <span><b>{e.title}</b><small>{e.active ? `bitiş ${dt(e.endsAt)}` : `bitti ${dt(e.endsAt)}`}{e.manual ? ' · elle' : ''} · arsa {e.land}% · daire {e.sale}% · talep {e.demand}% · maliyet {e.build}%{e.rate ? ` · faiz ${e.rate}` : ''}{e.damage ? ` · hasar ${e.damage}%` : ''}</small></span>
            {e.active && <button className="small danger" disabled={off} onClick={() => run('ne', () => post(`/api/admin/news/${e.id}/end`), 'Haber bitirildi').then(reload)}>Bitir</button>}
          </div>
        ))}</div>
      </section>
    </div>
  );
}

function Parcels({ unlocked }: { unlocked: boolean }) {
  const [id, setId] = useState(''); const [p, setP] = useState<any>(null); const [price, setPrice] = useState('');
  const { busy, run } = useAction();
  const load = () => run('pl', () => get<any>(`/api/admin/parcels/${encodeURIComponent(id.trim())}`)).then((r) => r && setP(r.parcel));
  return (
    <section className="panel"><h3>🗺 Parsel bul ve fiyatını değiştir</h3>
      <p className="muted small">Parsel kimliği, haritada parsele dokununca açılan panelin en altında yazar. Sahipli ya da projeli parseller yönetimden değiştirilemez. Bir parseli oyuncuya hediye etmek için Oyuncular sekmesini kullan.</p>
      <div className="row"><input placeholder="Parsel kimliği" value={id} onChange={(e) => setId(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && id.trim() && load()} /><button disabled={!!busy || !id.trim()} onClick={load}>Bul</button></div>
      {p && <div className="adminbox">
        <b>{p.no}</b>
        <p className="small">{p.city_id} · {p.district_id} · {Math.round(Number(p.area_m2)).toLocaleString('tr-TR')} m² · imar: {p.zoning} · durum: {p.status} · {p.owner_name ? `sahibi ${p.owner_name}` : p.owner_type === 'hazine' ? 'devlet' : 'sahipsiz'} · fiyat <b>{tl(p.asking_price)}</b></p>
        {!p.owner_company_id && <div className="row"><input inputMode="decimal" placeholder="Yeni fiyat (₺)" value={price} onChange={(e) => setPrice(e.target.value)} /><button className="primary" disabled={!!busy || !unlocked || !kurus(price)} onClick={() => run('pp', () => post(`/api/admin/parcels/${encodeURIComponent(p.id)}`, { price: kurus(price) }), 'Fiyat değişti').then((r) => { if (r) { setPrice(''); load(); } })}>Fiyatı değiştir</button></div>}
      </div>}
    </section>
  );
}

function Audit() {
  const [page, setPage] = useState(0);
  const { data } = usePoll(() => get<any>(`/api/admin/audit?page=${page}`), 15000, [page]);
  if (!data) return <div className="panel">Yükleniyor…</div>;
  return (
    <section className="panel"><h3>🧾 İşlem kaydı</h3>
      <p className="muted small">Yönetici panelinden yapılan her işlem burada durur; kayıtlar değiştirilemez ve silinemez.</p>
      {data.actions.length === 0 ? <Empty title="Henüz işlem yok" /> : <ul className="auditlist">{data.actions.map((x: any) => <li key={x.id}><small className="muted">{dt(x.at)} · {x.admin}</small> <b>{ACTION_TR[x.action] ?? x.action}</b> <small className="muted">{detailText(x.detail)}</small></li>)}</ul>}
      <div className="adminpager"><button className="small noico" disabled={page === 0} onClick={() => setPage(page - 1)}>‹ Önceki</button><span className="muted small">Sayfa {page + 1}</span><button className="small noico" disabled={!data.more} onClick={() => setPage(page + 1)}>Sonraki ›</button></div>
    </section>
  );
}

function Server() {
  const { data } = usePoll(() => get<any>('/api/admin/overview'), 10000);
  if (!data) return <div className="panel">Yükleniyor…</div>;
  const s = data.server;
  return (
    <section className="panel"><h3>🖥 Sunucu durumu</h3>
      <p className="small">Tur: {s.tick.ticks.toLocaleString('tr-TR')} · atlanan {s.tick.skipped} · son tur {s.tick.lastTickMs} ms · haber üretildi {s.news.created} · harita karosu {s.streets.tilesFetched} (hata {s.streets.failures})</p>
      <table className="admintable"><thead><tr><th>İş</th><th>Çalışma</th><th>Hata</th><th>Son (ms)</th><th>En uzun (ms)</th><th>Son hata</th></tr></thead>
        <tbody>{Object.entries(s.jobs).map(([k, v]: any) => <tr key={k}><td>{k}</td><td>{v.runs.toLocaleString('tr-TR')}</td><td className={v.errors ? 'bad' : 'ok'}>{v.errors}</td><td>{v.lastMs}</td><td>{v.maxMs}</td><td className="small muted">{v.lastError ? `${dt(v.lastErrorAt)} · ${v.lastError}` : '—'}</td></tr>)}</tbody></table>
    </section>
  );
}
