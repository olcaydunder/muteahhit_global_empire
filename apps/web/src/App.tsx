import { useEffect, useState } from 'react';
import { AdminView } from './screens/Admin';
import { NewsView } from './screens/News';
import { SCENARIOS, gameDateLabel, gameDay } from '@mge/domain';
import { ApiError, get, post } from './api';
import { Empty, STATUS_TR, Stat, tl, useAction, useNow, usePoll } from './ui';
import { MapView, type MapFocus } from './screens/MapView';
import { LandView } from './screens/Land';
import { AwayModal, DashboardPanel, RankingsView } from './screens/Dashboard';
import { MezatView } from './screens/Mezat';
import { GarageView } from './screens/Garage';
import { ProfessionsView, StrayView } from './screens/Professions';
import { ProjectsView } from './screens/Projects';
import { FinanceView } from './screens/Finance';
import { StaffView } from './screens/Staff';
import { MarketView } from './screens/Market';
import { IndustryView } from './screens/Industry';
import { CountriesView } from './screens/Countries';
import { TendersView } from './screens/Tenders';
import { LeagueView, RewardsView, SocialView } from './screens/Social';
import { QuestBookView } from './screens/Quests';

export type Me = Awaited<ReturnType<typeof loadMe>>;
const loadMe = () => get<any>('/api/auth/me?seen=1');

type Screen = 'genel' | 'harita' | 'arazi' | 'mezat' | 'garaj' | 'meslek' | 'sokak' | 'haber' | 'yonetim' | 'projeler' | 'sanayi' | 'ihale' | 'ulkeler' | 'ekip' | 'pazar' | 'finans' | 'gorev' | 'lig' | 'sosyal' | 'siralama';
const NAV: { id: Screen; label: string; icon: string; tone?: string }[] = [
  { id: 'genel', label: 'Genel', icon: '🏙', tone: '#3b82c4' },
  { id: 'harita', label: 'Harita', icon: '🗺', tone: '#1f9d6b' },
  { id: 'haber', label: 'Haberler', icon: '📰', tone: '#d64545' },
  { id: 'arazi', label: 'Arazi', icon: '🌾', tone: '#8aa83a' },
  { id: 'projeler', label: 'Projeler', icon: '🏗', tone: '#f08a24' },
  { id: 'sanayi', label: 'Sanayi', icon: '🏭', tone: '#7b8794' },
  { id: 'ihale', label: 'İhale', icon: '⚖️', tone: '#8f74d6' },
  { id: 'ulkeler', label: 'Ülkeler', icon: '🌍', tone: '#2d9cdb' },
  { id: 'ekip', label: 'Ekip', icon: '👷', tone: '#e0a030' },
  { id: 'pazar', label: 'Pazar', icon: '🏷', tone: '#d0648a' },
  { id: 'mezat', label: 'Mezat', icon: '🔨', tone: '#b5651d' },
  { id: 'garaj', label: 'Garaj', icon: '🚗', tone: '#c0392b' },
  { id: 'meslek', label: 'Meslekler', icon: '🎓', tone: '#5b6ee1' },
  { id: 'sokak', label: 'Sokak dostları', icon: '🐾', tone: '#c98a4b' },
  { id: 'finans', label: 'Finans', icon: '💰', tone: '#2e9e5b' },
  { id: 'gorev', label: 'Görevler', icon: '🎁', tone: '#e0457b' },
  { id: 'lig', label: 'Lig', icon: '🏆', tone: '#d4a017' },
  { id: 'sosyal', label: 'Mesaj', icon: '✉️', tone: '#3aa6a6' },
  { id: 'siralama', label: 'Sıralama', icon: '👑', tone: '#b8860b' },
];
// Sonraki fazlar: dürüstçe kilitli gösterilir, sahte içerik yok.
const LOCKED: { label: string; icon: string; phase: string; note: string }[] = [
  { label: 'Mağaza', icon: '🛍', phase: 'A8', note: 'Reklamsız sürüm ve görünüm paketleri; Android sürümüyle Google Play üzerinden gelecek (gerçek ödeme ayrı onayla açılır)' },
];

export function App() {
  const [me, setMe] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'guest' | 'in'>('loading');
  const refresh = async () => {
    try { const m = await loadMe(); setMe(m); setState('in'); } catch (e) { if ((e as ApiError).status === 401) setState('guest'); else setState((s) => (s === 'loading' ? 'guest' : s)); }
  };
  useEffect(() => {
    const w = window as any;
    w.__bootStage?.(1);
    refresh().finally(() => {
      w.__bootStage?.(4);
      // Ekran çizildikten sonra açılış perdesini kaldır
      requestAnimationFrame(() => requestAnimationFrame(() => w.__bootDone?.()));
    });
  }, []);
  useEffect(() => {
    if (state !== 'in') return;
    // ekran görünürken 5 sn'de bir yenile; arka planda sorgu yok (böylece "sen yokken" özeti doğru çalışır)
    const t = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 5000);
    const v = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [state]);
  if (state === 'loading') return null; // açılış ekranı index.html'de (JS yüklenmeden de görünür)
  if (state === 'guest') return <AuthScreen onDone={refresh} />;
  // Yönetici uygulaması / adresi: oyun kabuğu olmadan yalnız yönetim paneli
  if (window.location.pathname.startsWith('/yonetim')) return <div className="adminshell"><header><Logo /><a href="/">Oyuna dön →</a></header><AdminView me={me} standalone refresh={refresh} /></div>;
  if (!me?.company) return <CompanySetup me={me} onDone={refresh} />;
  return <Shell me={me} refresh={refresh} />;
}

function Logo({ big }: { big?: boolean }) {
  return (
    <div className={`logo ${big ? 'big' : ''}`}>
      <img src="/icon.svg" alt="" />
      <div><b>MÜTEAHHİT</b><span>GLOBAL EMPIRE</span></div>
    </div>
  );
}

function AuthScreen({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ email: '', username: '', password: '', login: '', kvkk: false });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState(() => new URLSearchParams(location.search).get('giris_hatasi') ?? '');
  const [busy, setBusy] = useState(false);
  const [prov, setProv] = useState<{ google: boolean; facebook: boolean }>({ google: false, facebook: false });
  useEffect(() => { get('/api/auth/providers').then(setProv, () => {}); if (location.search) history.replaceState(null, '', '/'); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrs({}); setMsg('');
    if (mode === 'register' && !f.kvkk) { setErrs({ kvkk: 'Devam etmek için aydınlatma metnini onayla' }); return; }
    setBusy(true);
    try {
      if (mode === 'login') await post('/api/auth/login', { login: f.login, password: f.password });
      else await post('/api/auth/register', { email: f.email, username: f.username, password: f.password, kvkk: f.kvkk });
      onDone();
    } catch (err) { const a = err as ApiError; setMsg(a.message); setErrs(a.fieldErrors ?? {}); } finally { setBusy(false); }
  };
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <div className="auth">
      <div className="auth-art" aria-hidden>
        <Logo big />
        <p className="tag">Arsayı al, imara uygun tasarla, ruhsatı çıkar, şantiyeyi yönet, daireleri pazarlıkla sat. Herkes aynı kalıcı dünyada.</p>
        <ul className="bullets">
          <li>Gerçek zamanlı inşaat: 1 gerçek saat = 1 oyun günü</li>
          <li>Her 10 saniyede bir müşteri, en fazla 5 bekleyen</li>
          <li>Çift taraflı muhasebe: nakit, borç, net varlık</li>
        </ul>
      </div>
      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="tabs">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Giriş yap</button>
          <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Kayıt ol</button>
        </div>
        {mode === 'login' ? (
          <label className="field"><span>E-posta veya kullanıcı adı</span><input autoComplete="username" value={f.login} onChange={set('login')} required /></label>
        ) : (
          <>
            <label className="field"><span>E-posta</span><input type="email" autoComplete="email" value={f.email} onChange={set('email')} />{errs.email && <em>{errs.email}</em>}</label>
            <label className="field"><span>Kullanıcı adı</span><input autoComplete="nickname" value={f.username} onChange={set('username')} />{errs.username && <em>{errs.username}</em>}</label>
          </>
        )}
        <label className="field"><span>Parola</span><input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} />{errs.password && <em>{errs.password}</em>}</label>
        {mode === 'register' && (
          <label className="check"><input type="checkbox" checked={f.kvkk} onChange={set('kvkk')} /> <span><a href="/gizlilik.html" target="_blank" rel="noopener">KVKK aydınlatma metnini</a> ve <a href="/kosullar.html" target="_blank" rel="noopener">kullanım koşullarını</a> okudum. Verilerim yalnızca oyun hesabı için işlenir; istediğimde indirebilir veya hesabımı silebilirim.</span>{errs.kvkk && <em>{errs.kvkk}</em>}</label>
        )}
        {msg && <div className="form-err" role="alert">{msg}</div>}
        <button className="primary wide" disabled={busy}>{busy ? 'Bekle…' : mode === 'login' ? 'Giriş yap' : 'Hesap oluştur'}</button>
        {(prov.google || prov.facebook) && <div className="or"><span>veya</span></div>}
        {prov.google && <a className="social-btn google" href="/api/auth/oauth/google"><b>G</b> Google ile devam et</a>}
        {prov.facebook && <a className="social-btn facebook" href="/api/auth/oauth/facebook"><b>f</b> Facebook ile devam et</a>}
        <div className="soon">Gerçek para ödemesi yoktur. <a href="/gizlilik.html">KVKK ve gizlilik</a> · <a href="/kosullar.html">Koşullar</a> · pcvetpc@gmail.com</div>
      </form>
    </div>
  );
}

function CompanySetup({ me, onDone }: { me: any; onDone: () => void }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#e8762b');
  const [scenario, setScenario] = useState('aile');
  const [err, setErr] = useState('');
  const { busy, run } = useAction();
  const COLORS = ['#e8762b', '#2f80ed', '#27ae60', '#c0392b', '#8e44ad', '#16a085', '#d4ac0d', '#e84393'];
  const create = () => run('c', async () => { setErr(''); try { await post('/api/companies', { name, color, scenario }); onDone(); } catch (e) { setErr((e as ApiError).message); } });
  return (
    <div className="setup">
      <Logo />
      <h1>Şirketini kur, {me.account.username}</h1>
      <div className="setup-grid">
        <div className="panel">
          <label className="field"><span>Şirket adı</span><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Örn. Kaya Yapı" /></label>
          <div className="field"><span>Renk</span><div className="swatches">{COLORS.map((c) => <button key={c} aria-label={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}</div></div>
          <div className="preview-badge" style={{ borderColor: color }}><i style={{ background: color }}>{(name || 'FRM').slice(0, 3).toUpperCase()}</i><b>{name || 'Şirket adın'}</b><span>İstanbul merkezli müteahhitlik</span></div>
        </div>
        <div className="scen">
          {SCENARIOS.map((s) => (
            <button key={s.id} className={`scen-card ${scenario === s.id ? 'on' : ''}`} onClick={() => setScenario(s.id)}>
              <b>{s.name}</b>
              <span className="big">{tl(s.cash, true)}</span>
              <small>{s.note}</small>
              <small>Günlük gider {tl(s.overheadDay)} · kredi çarpanı {s.creditMult}</small>
            </button>
          ))}
        </div>
      </div>
      {err && <div className="form-err">{err}</div>}
      <button className="primary" disabled={!!busy || name.trim().length < 3} onClick={create}>Şirketi kur ve başla</button>
    </div>
  );
}

function Shell({ me, refresh }: { me: any; refresh: () => void }) {
  const [screen, setScreen] = useState<Screen>(() => (localStorage.getItem('mge.screen') as Screen) || 'genel');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [mapCity, setMapCity] = useState(() => { try { return localStorage.getItem('mge.city') || 'ist'; } catch { return 'ist'; } });
  const [mapFocus, setMapFocus] = useState<MapFocus | null>(null);
  useEffect(() => { try { localStorage.setItem('mge.city', mapCity); } catch { /* yok say */ } }, [mapCity]);
  const showParcel = (f: Omit<MapFocus, 'seq'>) => { setMapCity(f.cityId); setMapFocus({ ...f, seq: Date.now() }); setScreen('harita'); };
  const [lockedInfo, setLockedInfo] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const now = useNow(1000);
  useEffect(() => { try { localStorage.setItem('mge.screen', screen); } catch { /* tarayıcı depolaması kapalı olabilir */ } }, [screen]);
  useEffect(() => { const t = setInterval(() => get('/api/health').then(() => setOnline(true), () => setOnline(false)), 10000); return () => clearInterval(t); }, []);
  const unread = me.notifications.filter((n: any) => !n.read_at).length;
  const [bell, setBell] = useState(false);
  const [away, setAway] = useState<any>(null);
  // açılış perdesi kalktıktan sonra göster
  useEffect(() => { if (!me.away || me.away.quiet) return; const a = me.away; const t = setTimeout(() => setAway(a), 1800); return () => clearTimeout(t); }, [me.away?.since]);
  const [acct, setAcct] = useState(false);
  const openProject = (id: string) => { setProjectId(id); setScreen('projeler'); };
  const k = me.kpi;
  const fullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      await (window.screen.orientation as any)?.lock?.('landscape');
    } catch { /* bazı tarayıcılar yönelim kilidini desteklemez */ }
  };
  return (
    <div className="shell">
      <header className="topbar">
        <Logo />
        <div className="co"><i style={{ background: me.company.color }}>{me.company.shortName}</i><div><b>{me.company.name}</b><small>İtibar {me.company.reputation} · {me.company.deliveredProjects} teslim</small></div></div>
        <div className="date"><b>{gameDateLabel(now)}</b><small>Oyun günü {gameDay(now)}</small></div>
        <div className="kpis">
          <Stat label="Nakit" value={tl(k.cash, true)} tone={k.cash < 0 ? 'bad' : undefined} />
          <Stat label="Borç" value={tl(k.debt, true)} tone={k.debt > 0 ? 'warn' : undefined} />
          <Stat label="Net varlık" value={tl(k.netWorth, true)} />
        </div>
        <span className={`net ${online ? 'on' : 'off'}`} title={online ? 'Sunucuya bağlı' : 'Bağlantı yok'}>{online ? '● Çevrim içi' : '● Bağlantı yok'}</span>
        <button className="ghost icon bell" onClick={() => { setBell(!bell); if (!bell && unread) post('/api/notifications/read').then(refresh); }} aria-label="Bildirimler">🔔{unread > 0 && <em>{unread}</em>}</button>
        <button className="ghost icon" onClick={fullscreen} aria-label="Tam ekran" title="Tam ekran ve yatay kilit">⛶</button>
        <button className="ghost icon" onClick={() => setAcct(!acct)} aria-label="Hesap">👤</button>
      </header>
      <nav className="leftnav" aria-label="Ana menü">
        {NAV.map((n) => <button key={n.id} className={screen === n.id ? 'on' : ''} onClick={() => setScreen(n.id)}><span className="navtile" style={{ ['--tone' as any]: (n as any).tone }}>{n.icon}</span>{n.label}{n.id === 'sosyal' && (me.social?.unread || me.social?.friendRequests) ? <em className="navbadge">{(me.social.unread ?? 0) + (me.social.friendRequests ?? 0)}</em> : null}</button>)}
        {me.account?.isAdmin && <button className={screen === 'yonetim' ? 'on' : ''} onClick={() => setScreen('yonetim')}><span className="navtile" style={{ ['--tone' as any]: '#444b5a' }}>🛡</span>Yönetim</button>}
        {LOCKED.length > 0 && <hr />}
        {LOCKED.map((n) => <button key={n.label} className="locked" onClick={() => setLockedInfo(`${n.label}: ${n.note}. Bu bölüm ${n.phase} fazında açılacak.`)}><span>{n.icon}</span>{n.label}<i>🔒</i></button>)}
      </nav>
      <main className="center">
        {screen === 'genel' && <Overview me={me} go={setScreen} openProject={openProject} />}
        {screen === 'harita' && <MapView me={me} refresh={refresh} openProject={openProject} city={mapCity} setCity={setMapCity} focus={mapFocus} />}
        {screen === 'arazi' && <LandView refresh={refresh} show={showParcel} />}
        {screen === 'mezat' && <MezatView me={me} refresh={refresh} />}
        {screen === 'haber' && <NewsView />}
        {screen === 'yonetim' && <AdminView me={me} />}
        {screen === 'meslek' && <ProfessionsView refresh={refresh} goStray={() => setScreen('sokak')} />}
        {screen === 'sokak' && <StrayView me={me} refresh={refresh} goExams={() => setScreen('meslek')} />}
        {screen === 'garaj' && <GarageView me={me} refresh={refresh} goMezat={() => setScreen('mezat')} />}
        {screen === 'ulkeler' && <CountriesView me={me} refresh={refresh} goMap={(c) => { setMapCity(c); setScreen('harita'); }} />}
        {screen === 'ihale' && <TendersView me={me} refresh={refresh} />}
        {screen === 'projeler' && <ProjectsView me={me} refresh={refresh} projectId={projectId} setProjectId={setProjectId} goMap={() => setScreen('harita')} />}
        {screen === 'sanayi' && <IndustryView me={me} refresh={refresh} />}
        {screen === 'ekip' && <StaffView refresh={refresh} />}
        {screen === 'pazar' && <MarketView me={me} refresh={refresh} />}
        {screen === 'finans' && <FinanceView me={me} refresh={refresh} />}
        {screen === 'siralama' && <RankingsView me={me} />}
        {screen === 'gorev' && <GorevScreen refresh={refresh} go={(s) => setScreen(s as Screen)} />}
        {screen === 'lig' && <LeagueView />}
        {screen === 'sosyal' && <SocialView me={me} refresh={refresh} />}
      </main>
      <footer className="bottombar">
        <span className="tick">{me.notifications[0] ? <><b className={`sev ${me.notifications[0].severity}`}>●</b> {me.notifications[0].message}</> : 'Hoş geldin.'}</span>
        <span>{k.balanced ? 'Defter dengede ✓' : 'Defter dengesiz!'}</span>
        <span>Sunucu saati {new Date(now).toLocaleTimeString('tr-TR')}</span>
      </footer>
      {bell && (
        <div className="drawer" role="dialog" aria-label="Bildirimler">
          <header><b>Bildirimler</b><button className="ghost icon" onClick={() => setBell(false)}>✕</button></header>
          {me.notifications.length ? me.notifications.map((n: any) => (
            <button key={n.id} className={`note ${n.severity}`} onClick={() => { setBell(false); if (n.ref?.startsWith('project:')) openProject(n.ref.slice(8)); else if (n.ref === 'finance') setScreen('finans'); else if (n.ref === 'news') setScreen('haber'); else if (n.ref === 'map') setScreen('harita'); else if (n.ref?.startsWith('parcel:')) setScreen('arazi'); else if (n.ref === 'market') setScreen('pazar'); else if (n.ref === 'facilities') setScreen('sanayi'); else if (n.ref === 'tenders') setScreen('ihale'); else if (n.ref === 'social') setScreen('sosyal'); else if (n.ref === 'rewards') setScreen('gorev'); else if (n.ref === 'league') setScreen('lig'); else if (n.ref === 'mezat') setScreen('mezat'); else if (n.ref === 'garage') setScreen('garaj'); else if (n.ref === 'meslek') setScreen('meslek'); else if (n.ref === 'sokak') setScreen('sokak'); else if (n.ref === 'ranking') setScreen('siralama'); }}>
              <b>{n.message}</b><small>{new Date(n.created_at).toLocaleString('tr-TR')}</small>
            </button>
          )) : <Empty title="Bildirim yok" />}
        </div>
      )}
      {away && <AwayModal away={away} onClose={() => setAway(null)} />}
      {lockedInfo && <div className="drawer small" role="dialog"><header><b>Yakında</b><button className="ghost icon" onClick={() => setLockedInfo(null)}>✕</button></header><p>{lockedInfo}</p><p className="muted">Bu sürüm, belgede istenen sıraya göre önce arsa → tasarım → ruhsat → inşaat → satış → kâr döngüsünü eksiksiz çalıştırır.</p></div>}
      {acct && <AccountDrawer me={me} onClose={() => setAcct(false)} />}
      <div className="rotate" aria-hidden><div className="phone" /><b>Telefonu yan çevir</b><span>Oyun yatay ekranda oynanır.</span></div>
    </div>
  );
}

function Overview({ me, go, openProject }: { me: any; go: (s: Screen) => void; openProject: (id: string) => void }) {
  const steps = [
    { done: me.projects.length > 0 || me.kpi.cash < 0, text: 'Haritadan bir arsa satın al', act: () => go('harita') },
    { done: me.projects.length > 0, text: 'Arsada proje oluştur ve imara uygun tasarla', act: () => go('harita') },
    { done: me.projects.some((p: any) => !['draft'].includes(p.status)), text: 'Ruhsat başvurusu yap (15 sn)', act: () => go('projeler') },
    { done: me.projects.some((p: any) => ['construction', 'ready', 'completed'].includes(p.status)), text: 'İnşaatı başlat; hakedişleri zamanında öde', act: () => go('projeler') },
    { done: me.projects.some((p: any) => ['ready', 'completed'].includes(p.status)), text: 'Daireleri fiyatla, satışa aç, müşteriyle pazarlık yap', act: () => go('projeler') },
    { done: me.company.deliveredProjects > 0 && me.projects.some((p: any) => p.status === 'completed'), text: 'Tüm daireleri sat, kârı Finans’ta gör', act: () => go('finans') },
  ];
  const st = me.statements;
  return (
    <div className="overview">
      <section className="panel hero">
        <h2>{me.company.name}</h2>
        <div className="row4">
          <Stat label="Nakit" value={tl(me.kpi.cash)} />
          <Stat label="Toplam borç" value={tl(me.kpi.debt)} sub={me.kpi.payables > 0 ? `Ödenmemiş hakediş/gider ${tl(me.kpi.payables)}` : 'Gecikmiş ödeme yok'} tone={me.kpi.payables > 0 ? 'bad' : undefined} />
          <Stat label="Net varlık" value={tl(me.kpi.netWorth)} />
          <Stat label="Dönem kârı" value={tl(st.netIncome)} tone={st.netIncome < 0 ? 'bad' : 'ok'} />
        </div>
      </section>
      <DashboardPanel go={go} me={me} />
      <section className="panel">
        <h3>Yol haritası</h3>
        <ol className="steps">{steps.map((s, i) => <li key={i} className={s.done ? 'done' : ''}><button className="link" onClick={s.act}>{s.done ? '✓' : i + 1}. {s.text}</button></li>)}</ol>
      </section>
      <section className="panel">
        <h3>Projelerin</h3>
        {me.projects.length ? <div className="plist">{me.projects.map((p: any) => <button key={p.id} className="pitem" onClick={() => openProject(p.id)}><b>{p.name}</b><span className={`pill ${p.status}`}>{STATUS_TR[p.status]}</span></button>)}</div> : <Empty title="Henüz proje yok">Haritada yeşil (satılık) bir parsele dokun.</Empty>}
      </section>
      <section className="panel">
        <h3>Kredi durumu</h3>
        <div className="row3"><Stat label="Limit" value={tl(me.loan.limit, true)} /><Stat label="Kullanılan" value={tl(me.loan.outstanding, true)} /><Stat label="Yıllık faiz" value={`%${(me.loan.annualRate * 100).toFixed(0)}`} /></div>
      </section>
    </div>
  );
}

function AccountDrawer({ me, onClose }: { me: any; onClose: () => void }) {
  const { busy, run } = useAction();
  const [confirm, setConfirm] = useState('');
  const install = (window as any).__mgeInstall;
  const [apk, setApk] = useState<any>(null);
  useEffect(() => { get('/api/app-info').then((r) => setApk(r.apk), () => {}); }, []);
  return (
    <div className="drawer" role="dialog" aria-label="Hesap">
      <header><b>👤 {me.account.username}</b><button className="ghost icon" onClick={onClose}>✕</button></header>
      <small className="muted">{me.company.name}</small>
      {install && <button className="primary" onClick={async () => { install.prompt(); await install.userChoice; (window as any).__mgeInstall = null; onClose(); }}>📲 Uygulamayı ana ekrana ekle</button>}
      {apk && <a className="btnlink" href={apk.url}>📱 Android uygulamasını indir ({(apk.size / 1048576).toFixed(1)} MB)</a>}
      <p className="muted small">Android’de tarayıcı menüsünden “Ana ekrana ekle” ile de oyun tam ekran ve yatay açılır.</p>
      <a className="btnlink" href="/api/account/export" download>⬇ Verilerimi indir (KVKK)</a>
      <a className="btnlink" href="/gizlilik.html" target="_blank" rel="noopener">KVKK aydınlatma metni</a>
      <a className="btnlink" href="/kosullar.html" target="_blank" rel="noopener">Kullanım koşulları</a>
      <button onClick={async () => { await post('/api/auth/logout'); location.reload(); }}>Çıkış yap</button>
      <button className="ghost" onClick={async () => { await post('/api/auth/logout-all'); location.reload(); }}>Tüm cihazlardan çıkış</button>
      <details className="danger">
        <summary>Hesabımı sil</summary>
        <p className="small">E-posta, kullanıcı adı, giriş kimliklerin, arkadaşlıkların ve mesajların kalıcı olarak silinir. Bu işlem geri alınamaz. Onaylamak için <b>SİL</b> yaz.</p>
        <input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="SİL" />
        <button className="danger-btn" disabled={!!busy || confirm.trim().toLocaleUpperCase('tr') !== 'SİL'} onClick={() => run('del', () => post('/api/account/delete', { confirm }), 'Hesabın silindi').then((r) => r && setTimeout(() => location.reload(), 1200))}>Hesabımı kalıcı olarak sil</button>
      </details>
    </div>
  );
}

function GorevScreen({ refresh, go }: { refresh: () => void; go: (s: string) => void }) {
  const [tab, setTab] = useState<'defter' | 'gunluk'>('defter');
  return (
    <div className="gorevscreen">
      <div className="seg">{([['defter', '📚 Görev defteri (7.400+)'], ['gunluk', '🎁 Ödüller ve dönemsel görevler']] as const).map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}</div>
      <div className="gbody">{tab === 'defter' ? <QuestBookView refresh={refresh} go={go} /> : <RewardsView refresh={refresh} />}</div>
    </div>
  );
}
