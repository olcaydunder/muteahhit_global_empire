import { useState } from 'react';
import { get, post } from '../api';
import { Countdown, Empty, Stat, m2, tl, useAction, useNow, usePoll } from '../ui';
import { ApplicationCard } from './MapView';

/** Arazilerim: sahip olunan ve kiralanan araziler, hasat, başvurular, kira sözleşmeleri. */
export function LandView({ refresh, show }: { refresh: () => void; show: (p: { cityId: string; ilceId: string | null; mahalleId: string | null; parcelId: string }) => void }) {
  const { data, reload } = usePoll(() => get('/api/land'), 5000, []);
  const { busy, run } = useAction();
  const [tab, setTab] = useState<'araziler' | 'basvurular' | 'kira'>('araziler');
  const now = useNow(1000);
  if (!data) return <div className="panel"><p className="muted">Yükleniyor…</p></div>;
  const ps: any[] = data.parcels;
  const tarim = ps.filter((p) => p.zoning === 'tarim');
  const ready = ps.filter((p) => p.orchardReady || p.planting_status === 'ready' || (p.planting_ready_at && new Date(p.planting_ready_at).getTime() <= now));
  const pending = data.applications.filter((a: any) => a.status === 'pending');
  const goto = (p: any) => show({ cityId: p.city_id, ilceId: p.mahalle_id ? p.district_id : null, mahalleId: p.mahalle_id ?? null, parcelId: p.id });
  const harvest = (p: any) => run(`h-${p.id}`, () => post<any>(`/api/parcels/${p.id}/harvest`), (r) => `${r.crop}: ${r.qty} ton stoğa girdi`).then((r) => { if (r) { reload(); refresh(); } });
  return (
    <div className="landscreen">
      <div className="row4">
        <Stat label="Arazi / arsa" value={ps.length} sub={`${tarim.length} tarım arazisi`} />
        <Stat label="Toplam alan" value={m2(ps.reduce((a, p) => a + Number(p.area_m2), 0))} />
        <Stat label="Hasada hazır" value={ready.length} tone={ready.length ? 'ok' : undefined} />
        <Stat label="Süren başvuru" value={pending.length} />
      </div>
      <div className="seg">
        <button className={tab === 'araziler' ? 'on' : ''} onClick={() => setTab('araziler')}>Arazilerim</button>
        <button className={tab === 'basvurular' ? 'on' : ''} onClick={() => setTab('basvurular')}>Başvurular{pending.length ? ` (${pending.length})` : ''}</button>
        <button className={tab === 'kira' ? 'on' : ''} onClick={() => setTab('kira')}>Kira sözleşmeleri</button>
      </div>
      {tab === 'araziler' && (ps.length === 0 ? (
        <Empty title="Henüz arazin yok">Harita ekranında il → ilçe → mahalle/köy seç; tarla, bahçe veya imarlı arsa satın al ya da hazine tarlası kirala.</Empty>
      ) : (
        <>
          {ready.length > 1 && <button className="primary" disabled={!!busy} onClick={async () => { for (const p of ready) await harvest(p); }}>🧺 Hazır olanların hepsini hasat et ({ready.length})</button>}
          <div className="landlist">
            {ps.map((p) => {
              const plantReady = p.planting_ready_at && new Date(p.planting_ready_at).getTime() <= now;
              return (
                <div key={p.id} className="landrow">
                  <div>
                    <b>{p.label}</b>{p.leased && <span className="pill">Kiralık</span>}
                    <small className="muted">{[p.mahalle_name, p.district_name].filter(Boolean).join(', ')} · {m2(p.area_m2)} · {p.no}</small>
                    <small>
                      {p.project_name ? `🏗 ${p.project_name}` : p.planting_crop ? (plantReady ? '🧺 Ürün hasada hazır' : <>🌱 Ekili · <Countdown to={p.planting_ready_at} /></>) : p.orchard ? (p.orchardReady ? '🧺 Bahçe hasada hazır' : `🌳 ${p.tree_count} ağaç · ${p.ageSeasons}. sezon`) : p.zoning === 'tarim' ? 'Boş tarla — ekim yapabilirsin' : 'İmarlı arsa'}
                    </small>
                  </div>
                  <div className="btns">
                    {(p.orchardReady || plantReady) && <button className="primary" disabled={!!busy} onClick={() => harvest(p)}>Hasat</button>}
                    <button onClick={() => goto(p)}>Haritada göster</button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ))}
      {tab === 'basvurular' && (data.applications.length === 0 ? (
        <Empty title="Başvurun yok">İmar planı değişikliği, ağaç sökümü ve hazine kiralama başvuruları parsel panelindeki "İşlemler" sekmesinden yapılır.</Empty>
      ) : (
        <div className="appgrid">
          {data.applications.map((a: any) => (
            <div key={a.id}>
              <ApplicationCard a={a} title={`${a.name} · ${a.mahalle_name ?? a.district_name}`} busy={!!busy} onCancel={() => run('iptal', () => post(`/api/land/applications/${a.id}/cancel`), 'Başvuru geri çekildi').then(() => reload())} />
              <button className="ghost small" onClick={() => goto({ ...a, id: a.parcel_id })}>Parseli haritada göster ({a.no})</button>
            </div>
          ))}
        </div>
      ))}
      {tab === 'kira' && (data.leases.length === 0 ? (
        <Empty title="Kira sözleşmen yok">Haritada mor renkli hazine tarlalarını Milli Emlak'tan kiralayabilirsin. Kira her sezon (30 dk) kasadan tahsil edilir; nakit yetmezse sözleşme feshedilir.</Empty>
      ) : (
        <table className="tbl">
          <thead><tr><th>Parsel</th><th>Alan</th><th>Sezonluk kira</th><th>Ödenen sezon</th><th>Durum</th></tr></thead>
          <tbody>
            {data.leases.map((l: any) => (
              <tr key={l.id}><td>{l.no}</td><td>{m2(l.area_m2)}</td><td>{tl(l.rent_per_season)}</td><td>{l.seasons_paid}</td>
                <td>{l.status === 'active' ? <>Aktif · sonraki tahsilat <Countdown to={l.next_rent_at} /></> : `Bitti: ${l.end_reason ?? ''}`}</td></tr>
            ))}
          </tbody>
        </table>
      ))}
      <p className="muted small">Hasat edilen ürünler stoğa girer: Sanayi → Dünya pazarı sekmesinden satabilir ya da fabrikanda (un, meyve suyu, zeytinyağı…) işleyebilirsin.</p>
    </div>
  );
}
