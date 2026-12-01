import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { formatMoney, formatDuration } from '@mge/domain';
import { ApiError, serverNow } from './api';

export const tl = (minor: number | string | null | undefined, compact = false) => (minor == null ? '—' : formatMoney(Number(minor), 'TRY', compact));
export const m2 = (v: number | string) => `${Number(v).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} m²`;
export const pct = (v: number, d = 0) => `%${(v * 100).toLocaleString('tr-TR', { maximumFractionDigits: d })}`;
export { formatDuration };

// ---------- bildirim (toast) ----------
type Toast = { id: number; kind: 'ok' | 'err' | 'info'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Math.random();
    setList((l) => [...l.slice(-3), { id, kind, text }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), kind === 'err' ? 6000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

/** Sunucu işlemi: tekrar tıklamaya kilit + hata mesajı. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(async <T,>(key: string, fn: () => Promise<T>, okText?: string | ((r: T) => string)): Promise<T | undefined> => {
    if (busy) return;
    setBusy(key);
    try {
      const r = await fn();
      if (okText) toast('ok', typeof okText === 'function' ? okText(r) : okText);
      return r;
    } catch (e) {
      const err = e as ApiError;
      toast('err', err.message + (err.code === 'INTERNAL' && err.correlationId ? ` (kod ${err.correlationId.slice(0, 8)})` : ''));
    } finally { setBusy(null); }
  }, [busy, toast]);
  return { busy, run };
}

export function usePoll<T>(fn: () => Promise<T>, ms: number, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const reload = useCallback(async () => {
    try { setData(await fnRef.current()); setError(null); } catch (e) { setError(e as ApiError); }
  }, []);
  useEffect(() => {
    let alive = true;
    setData(null);
    const tick = async () => { if (alive && document.visibilityState !== 'hidden') await reload(); };
    tick();
    const t = setInterval(tick, ms);
    return () => { alive = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, error, reload };
}

export function useNow(ms = 250) {
  const [n, setN] = useState(serverNow());
  useEffect(() => { const t = setInterval(() => setN(serverNow()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}

export function Countdown({ to, done = 'şimdi' }: { to: string | number | null; done?: string }) {
  const now = useNow(250);
  if (to == null) return <>—</>;
  const left = new Date(to).getTime() - now;
  return <>{left <= 0 ? done : formatDuration(left)}</>;
}

export function Bar({ value, tone = 'acc' }: { value: number; tone?: 'acc' | 'ok' | 'warn' | 'bad' }) {
  return <div className={`bar ${tone}`} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>;
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'ok' | 'bad' | 'warn' }) {
  return <div className="stat"><span>{label}</span><b className={tone}>{value}</b>{sub && <small>{sub}</small>}</div>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><b>{title}</b>{children && <p>{children}</p>}</div>;
}

export function Modal({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header><h3>{title}</h3><button className="ghost icon" onClick={onClose} aria-label="Kapat">✕</button></header>
        <div className="modal-body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </div>
  );
}

/** Tutar girişi: kullanıcı TL yazar, sunucuya kuruş gider. */
export function MoneyInput({ value, onChange, label, step = 1000 }: { value: number; onChange: (minor: number) => void; label: string; step?: number }) {
  const [txt, setTxt] = useState(String(Math.round(value / 100)));
  useEffect(() => { setTxt(String(Math.round(value / 100))); }, [value]);
  return (
    <label className="field">
      <span>{label}</span>
      <div className="money-in">
        <button type="button" className="ghost" onClick={() => onChange(Math.max(step * 100, value - step * 100))} aria-label="Azalt">−</button>
        <input inputMode="numeric" value={Number(txt || 0).toLocaleString('tr-TR')} onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 13); setTxt(d); onChange(Number(d || 0) * 100); }} />
        <span className="unit">₺</span>
        <button type="button" className="ghost" onClick={() => onChange(value + step * 100)} aria-label="Artır">+</button>
      </div>
    </label>
  );
}

export const STATUS_TR: Record<string, string> = {
  draft: 'Tasarım', permit_pending: 'Ruhsat bekliyor', permitted: 'Ruhsatlı', construction: 'İnşaat', ready: 'Satışta', completed: 'Tamamlandı', cancelled: 'İptal',
  listed: 'Satılık', owned: 'Senin', in_project: 'Projede', restricted: 'Yapılaşma yok',
  WAITING: 'Bekliyor', IN_NEGOTIATION: 'Görüşmede', CONTRACTED: 'Satış yapıldı', REJECTED: 'Reddedildi', EXPIRED: 'Ayrıldı', LOST: 'Kaybedildi',
  unlisted: 'İlanda değil', sold: 'Satıldı', reserved: 'Rezerve', rented: 'Kirada',
};
