import { useState } from 'react';
import { CityDiorama } from '../Iso';
import { NewsTicker } from './News';
import { get } from '../api';
import { Countdown, tl, usePoll } from '../ui';
import { AnimatedNumber, BarChart, LineChart, Money } from '../charts';

export const SRC_TR: Record<string, string> = {
  sale: '🏠 Daire satışı', rent: '🔑 Kira', 'goods-sale': '🏭 Ürün satışı', 'goods-autosale': '🏭 Otomatik satış', 'contract-progress': '⚖ İhale hakedişi', 'market-sale': '⇄ Pazar',
  'land-harvest': '🌾 Hasat', interest: '💸 Faiz', salary: '👷 Maaş', overhead: '🏢 Ofis', 'loan-installment': '🏦 Taksit', 'loan-fee': '🏦 Dosya masrafı', 'loan-early-fee': '🏦 Erken ödeme',
  'land-rent': '📜 Hazine kirası', 'land-fee': '📐 Harçlar', hakedis: '🏗 Hakediş', 'facility-opex': '⚙ Tesis gideri', 'facility-depr': '⚙ Amortisman', 'season-prize': '🏆 Lig', 'ranking-prize': '🏆 Sıralama',
  'gold-sell': '🥇 Altın satışı', complete: '🏗 Tamamlanan', 'goods-cogs': '🏭 Ürün maliyeti', tax: '🧾 Vergi', 'parcel-sale': '🗺 Arsa satışı', 'market-fee': '⇄ Pazar komisyonu', quest: '🎁 Görev', mission: '🎯 Günlük görev', login: '📅 Giriş ödülü', achievement: '🏅 Başarım',
  'stray-food': '🐾 Mama bağışı', 'stray-treat': '🩺 Sokak tedavisi', 'stray-station': '🏠 Mama istasyonu',
};

/** Şirket paneli: sıra, net varlık/nakit grafiği, günlük kâr, haftalık gelir-gider dağılımı, varlık sayıları. */
export function DashboardPanel({ go, me }: { go: (s: any) => void; me?: any }) {
  const { data } = usePoll(() => get('/api/dashboard'), 15000);
  const [range, setRange] = useState<24 | 96>(24);
  if (!data) return <section className="panel"><p className="muted">Panel yükleniyor…</p></section>;
  const s = data.snapshots.slice(-range);
  const labels = s.map((x: any) => `Gün ${x.day} · ${new Date(x.at).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`);
  const profit = s.map((x: any, i: number) => (i === 0 ? 0 : x.revenue - x.expense - (s[i - 1].revenue - s[i - 1].expense))).slice(1);
  const inc = data.weekBySource.filter((r: any) => r.income > 0).sort((a: any, b: any) => b.income - a.income);
  const exp = data.weekBySource.filter((r: any) => r.expense > 0).sort((a: any, b: any) => b.expense - a.expense);
  const maxI = Math.max(1, ...inc.map((r: any) => r.income)), maxE = Math.max(1, ...exp.map((r: any) => r.expense));
  const c = data.counts;
  return (
    <>
      <section className="panel dash-city slidein">
        <CityDiorama delivered={me?.company?.deliveredProjects ?? 0} projects={c.projects ?? 0} facilities={c.facilities ?? 0} agri={c.agri ?? 0} parcels={c.parcels ?? 0} color={me?.company?.color ?? '#f08a24'} seed={me?.company?.name ?? 'sirket'} onEmpty={() => go('harita')} />
        <div className="citychips"><span>🏢 {me?.company?.deliveredProjects ?? 0} bina</span><span>🏗 {c.projects ?? 0} şantiye</span><span>🏭 {c.facilities ?? 0} tesis</span><span>🌾 {c.agri ?? 0} tarım arazisi</span><span>🗺 {c.parcels ?? 0} parsel</span></div>
      </section>
      <section className="panel dash-rank slidein">
        <div className="rankbadge pop"><span>Dünya sırası</span><b>#<AnimatedNumber value={data.rank} /></b><small>{data.totalCompanies} şirket içinde</small></div>
        <div className="rankinfo">
          {data.rank > 1 ? <p>Bir üstündeki şirkete <b><Money v={data.gapToNext} /></b> net varlık farkın var.</p> : <p className="ok">🏆 Dünyanın en değerli şirketi sensin!</p>}
          <p className="muted small">Sıralama ekranında haftalık kâr, en büyük iş, kredi puanı, hasat ve ihale kategorileri de var; her hafta ilk 3’e ödül verilir.</p>
          <button onClick={() => go('siralama')}>Sıralamalara git →</button>
        </div>
      </section>
      <NewsTicker open={() => go('haber')} />
      <WorldFeed />
      <section className="panel slidein d1">
        <div className="hrow"><h3>📈 Net varlık ve nakit</h3><div className="seg small"><button className={range === 24 ? 'on' : ''} onClick={() => setRange(24)}>24 saat</button><button className={range === 96 ? 'on' : ''} onClick={() => setRange(96)}>4 gün</button></div></div>
        <LineChart series={[{ name: 'Net varlık', color: '#f08a24', values: s.map((x: any) => x.netWorth) }, { name: 'Nakit', color: '#3b82c4', values: s.map((x: any) => x.cash) }]} labels={labels} />
      </section>
      <section className="panel slidein d2">
        <h3>💹 Oyun günü başına kâr</h3>
        <BarChart values={profit} labels={labels.slice(1)} />
        <h4>Sıra geçmişi</h4>
        <LineChart series={[{ name: 'Sıra (küçük daha iyi)', color: '#46a758', values: s.map((x: any) => -(x.rank ?? 0)) }]} labels={labels} format={(v) => `#${Math.round(-v)}`} height={90} area={false} />
      </section>
      <section className="panel slidein d3">
        <h3>🧾 Bu haftanın gelir ve giderleri</h3>
        <div className="row2">
          <div className="hbars">{inc.length === 0 ? <p className="muted">Bu hafta gelir yok.</p> : inc.slice(0, 8).map((r: any) => <div key={r.source}><span>{SRC_TR[r.source] ?? r.source}</span><i className="up" style={{ width: `${(r.income / maxI) * 100}%` }} /><b className="ok">{tl(r.income, true)}</b></div>)}</div>
          <div className="hbars">{exp.length === 0 ? <p className="muted">Bu hafta gider yok.</p> : exp.slice(0, 8).map((r: any) => <div key={r.source}><span>{SRC_TR[r.source] ?? r.source}</span><i className="down" style={{ width: `${(r.expense / maxE) * 100}%` }} /><b className="bad">{tl(r.expense, true)}</b></div>)}</div>
        </div>
      </section>
      <section className="panel slidein d4">
        <h3>🏢 Şirketin bir bakışta</h3>
        <div className="tiles">
          {[['🗺', 'Arsa/arazi', c.parcels, 'harita'], ['🌾', 'Tarım arazisi', c.agri, 'arazi'], ['🏗', 'Süren proje', c.projects, 'projeler'], ['🏠', 'Satıştaki daire', c.unitsForSale, 'projeler'], ['🔑', 'Kiradaki daire', c.rented, 'projeler'],
            ['⚙', 'Tesis', c.facilities, 'sanayi'], ['⚖', 'Süren ihale işi', c.tendersActive, 'ihale'], ['👷', 'Çalışan', c.employees, 'ekip'], ['🏦', 'Açık kredi', c.loans, 'finans'], ['📐', 'Süren başvuru', c.applications, 'arazi'], ['⭐', 'Kredi puanı', data.company.creditScore, 'finans'], ['🏅', 'İtibar', data.company.reputation, 'genel']]
            .map(([i, l, v, g], k) => <button key={l as string} className="tile pop" style={{ animationDelay: `${k * 35}ms` }} onClick={() => go(g)}><span>{i}</span><b><AnimatedNumber value={Number(v)} /></b><small>{l}</small></button>)}
        </div>
      </section>
    </>
  );
}

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return m < 1 ? 'şimdi' : m < 60 ? `${m} dk önce` : m < 1440 ? `${Math.floor(m / 60)} sa önce` : `${Math.floor(m / 1440)} gün önce`;
};

/** Dünya akışı: şirketlerin herkese açık hareketleri. Yapay şirketler her zaman NPC rozetiyle gösterilir. */
export function WorldFeed() {
  const { data } = usePoll(() => get('/api/world/feed'), 12000);
  const [onlyPlayers, setOnlyPlayers] = useState(false);
  if (!data) return null;
  const ev = data.events.filter((e: any) => !onlyPlayers || !e.npc);
  return (
    <section className="panel worldfeed slidein">
      <div className="hrow">
        <h3>🌍 Dünya akışı <span className="livedot" aria-hidden /></h3>
        <label className="small"><input type="checkbox" checked={onlyPlayers} onChange={(e) => setOnlyPlayers(e.target.checked)} /> Yalnız oyuncular</label>
      </div>
      <p className="muted small">Dünyada {data.companies.players} oyuncu şirketi ve {data.companies.npcs} yapay (NPC) şirket var. NPC'ler aynı kurallarla ihaleye girer, mezatta alıp satar; ödül alamaz.</p>
      {ev.length === 0 ? <p className="muted small">Henüz hareket yok.</p> : (
        <ul className="feedlist">
          {ev.slice(0, 14).map((e: any) => (
            <li key={e.id} className="feeditem">
              <span className="feedico">{e.icon}</span>
              <span className="feedtext"><i className="dot" style={{ background: e.color }} /><b>{e.company.replace('[NPC] ', '')}</b>{e.npc && <em className="npcbadge">NPC</em>} {e.text}</span>
              <small className="muted">{ago(e.at)}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const UNIT_FMT: Record<string, (v: number) => string> = {
  tl: (v) => tl(v, true), puan: (v) => String(Math.round(v)), adet: (v) => Math.round(v).toLocaleString('tr-TR'),
  ton: (v) => `${(v / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} t`, gram: (v) => `${(v / 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} gr`,
};
const CAT_ICON: Record<string, string> = { 'net-varlik': '💰', 'hafta-kar': '📈', 'ay-kar': '🗓', 'toplam-kar': '🏦', 'en-iyi-is': '💎', 'kredi-puani': '⭐', teslim: '🏗', hasat: '🌾', ihale: '⚖', altin: '🥇' };

export function RankingsView({ me }: { me: any }) {
  const [cat, setCat] = useState('net-varlik');
  const [npc, setNpc] = useState(false);
  const { data } = usePoll(() => get(`/api/rankings?cat=${cat}${npc ? '&npc=1' : ''}`), 15000, [cat, npc]);
  const info = data?.categories.find((c: any) => c.id === cat);
  const fmt = UNIT_FMT[info?.unit ?? 'tl'];
  return (
    <div className="rankings fadein">
      <div className="catbar">{(data?.categories ?? []).map((c: any) => <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{CAT_ICON[c.id]} {c.name}{c.weekly ? ' 🏆' : ''}</button>)}</div>
      {data && (
        <div className="rank-grid">
          <div className="panel slidein">
            <div className="hrow"><h3>{CAT_ICON[cat]} {info?.name}</h3>{info?.weekly && <span className="pill construction">Hafta bitimine <Countdown to={data.endsAt} /></span>}</div>
            {data.npcCount > 0 && <label className="small npc-toggle"><input type="checkbox" checked={npc} onChange={(e) => setNpc(e.target.checked)} /> Yapay (NPC) şirketleri de göster ({data.npcCount}) <span className="muted">· NPC'ler ödül alamaz</span></label>}
            <p className="muted small">{info?.note}{info?.weekly ? ` · Hafta sonunda ilk 3: ${info.prizes.map((p: number) => tl(p, true)).join(' / ')}` : ''}</p>
            {data.rows.length >= 3 && (
              <div className="podium">
                {[1, 0, 2].map((i) => { const r = data.rows[i]; return r && <div key={r.id} className={`pod p${i + 1} pop`} style={{ animationDelay: `${i * 120}ms` }}><span className="medal">{['🥇', '🥈', '🥉'][i]}</span><i className="dot" style={{ background: r.color }} /><b>{r.name}</b><small>{r.owner}</small><em>{fmt(r.value)}</em></div>; })}
              </div>
            )}
            <table className="tbl">
              <thead><tr><th>#</th><th>Şirket</th><th>Kurucu</th><th>{info?.name}</th></tr></thead>
              <tbody>
                {data.rows.map((r: any, i: number) => (
                  <tr key={r.id} className={`${r.mine ? 'me' : ''} rowin`} style={{ animationDelay: `${Math.min(i, 20) * 25}ms` }}>
                    <td>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</td>
                    <td><i className="dot" style={{ background: r.color }} /> <b>{r.name}</b>{r.detail ? <small className="muted"> · {r.detail}</small> : null}</td>
                    <td>{r.owner}</td><td><b>{fmt(r.value)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.me && data.me.rank > 100 && <p>Senin sıran: <b>#{data.me.rank}</b> · {fmt(data.me.value)}</p>}
          </div>
          <div className="panel slidein d1">
            <h3>🏆 Geçen haftanın kazananları</h3>
            {data.lastWeek.length === 0 ? <p className="muted">İlk hafta henüz bitmedi. Pazartesi 00:00’da ödüller dağıtılır.</p> : (
              <ul className="winners">{data.lastWeek.map((w: any, i: number) => <li key={i}><span>{CAT_ICON[w.category]} {data.categories.find((c: any) => c.id === w.category)?.name}</span> <b>{['🥇', '🥈', '🥉'][w.rank - 1]} {w.name}</b> <small className="muted">{w.username}</small> <em className="ok">+{tl(w.prize, true)}</em></li>)}</ul>
            )}
            <h3>🎖 Senin ödüllerin</h3>
            {data.myAwards.length === 0 ? <p className="muted">Henüz yok — bu hafta bir kategoride ilk 3’e gir!</p> : <ul className="winners">{data.myAwards.map((a: any, i: number) => <li key={i}>Hafta {a.season}: {CAT_ICON[a.category]} {data.categories.find((c: any) => c.id === a.category)?.name} — {a.rank}. <em className="ok">+{tl(a.prize, true)}</em></li>)}</ul>}
          </div>
        </div>
      )}
    </div>
  );
}

/** "Sen yokken" penceresi. */
export function AwayModal({ away, onClose }: { away: any; onClose: () => void }) {
  const h = Math.floor(away.minutes / 60), m = away.minutes % 60;
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal away pop" role="dialog" aria-label="Sen yokken" onClick={(e) => e.stopPropagation()}>
        <header><h3>👋 Tekrar hoş geldin! Sen yokken…</h3><button className="ghost icon" onClick={onClose}>✕</button></header>
        <div className="modal-body">
          <p className="muted">{h > 0 ? `${h} saat ` : ''}{m} dakikadır yoktun{h > 0 ? ` (${h} oyun günü geçti)` : ''}.</p>
          <div className={`awaytotal ${away.cashDelta >= 0 ? 'ok' : 'bad'}`}>Kasana net <b><Money v={away.cashDelta} compact={false} /></b> {away.cashDelta >= 0 ? 'girdi' : 'çıktı'}</div>
          {away.items.length > 0 && <ul className="awaylist">{away.items.map((i: any, k: number) => <li key={i.source} className="slidein" style={{ animationDelay: `${k * 60}ms` }}><span>{i.label}</span><small>{i.count} işlem</small><b className={i.cash >= 0 ? 'ok' : 'bad'}>{i.cash >= 0 ? '+' : ''}{tl(i.cash, true)}</b></li>)}</ul>}
          {away.notes.length > 0 && <><h4>Bildirimler</h4><ul className="awaynotes">{away.notes.map((n: any, k: number) => <li key={k} className={`note ${n.severity}`}>{n.message}</li>)}</ul></>}
          {away.quiet && <p>Sakin geçti; önemli bir hareket olmadı. Bir proje başlat ya da tarla ek — sen yokken de çalışsın!</p>}
        </div>
        <footer><button className="primary" onClick={onClose}>Devam et</button></footer>
      </div>
    </div>
  );
}
