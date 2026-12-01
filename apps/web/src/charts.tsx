/** Hafif, bağımlılıksız SVG grafikleri (animasyonlu): çizgi, çubuk, gösterge, sayı sayacı. */
import { useEffect, useRef, useState } from 'react';
import { tl } from './ui';

/** Sayıyı eski değerden yenisine yumuşakça sayar. */
export function AnimatedNumber({ value, format = (v: number) => Math.round(v).toLocaleString('tr-TR'), ms = 700 }: { value: number; format?: (v: number) => string; ms?: number }) {
  const [v, setV] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now(), a = from.current, b = value;
    if (a === b) return;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3);
      setV(a + (b - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = b; };
  }, [value, ms]);
  return <>{format(v)}</>;
}
export const Money = ({ v, compact = true }: { v: number; compact?: boolean }) => <AnimatedNumber value={v} format={(x) => tl(Math.round(x), compact)} />;

export interface Series { name: string; color: string; values: number[] }
/** Çok serili çizgi grafiği; çizgiler ekrana gelirken çizilir. */
export function LineChart({ series, labels, height = 160, format = (v: number) => tl(v, true), area = true }: { series: Series[]; labels?: string[]; height?: number; format?: (v: number) => string; area?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600, H = height, P = { l: 6, r: 6, t: 10, b: 18 };
  const all = series.flatMap((s) => s.values);
  if (Math.max(0, ...series.map((x) => x.values.length)) < 2) return <div className="chart-empty">Veri birikiyor… Her oyun günü (gerçek saat) bir nokta eklenir; grafik 2. saatte çizilmeye başlar.</div>;
  let lo = Math.min(...all), hi = Math.max(...all);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const n = Math.max(...series.map((s) => s.values.length));
  const x = (i: number) => P.l + (n <= 1 ? 0.5 : i / (n - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))))); }}
        onTouchMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); setHover(Math.max(0, Math.min(n - 1, Math.round(((e.touches[0].clientX - r.left) / r.width) * (n - 1))))); }}>
        {[0.25, 0.5, 0.75].map((k) => <line key={k} x1={P.l} x2={W - P.r} y1={P.t + k * (H - P.t - P.b)} y2={P.t + k * (H - P.t - P.b)} className="grid" />)}
        {lo < 0 && hi > 0 && <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} className="zero" />}
        {series.map((s, si) => {
          const pts = s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
          return (
            <g key={si}>
              {area && si === 0 && s.values.length > 1 && <polygon points={`${x(0)},${H - P.b} ${pts} ${x(s.values.length - 1)},${H - P.b}`} fill={s.color} className="area" />}
              <polyline points={pts} fill="none" stroke={s.color} strokeWidth={2.2} vectorEffect="non-scaling-stroke" className="draw" pathLength={1} />
            </g>
          );
        })}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} className="cursor" />}
      </svg>
      <div className="chart-legend">
        {series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}: <b>{format(hover != null ? s.values[hover] ?? 0 : s.values[s.values.length - 1] ?? 0)}</b></span>)}
        {hover != null && labels?.[hover] && <span className="muted">{labels[hover]}</span>}
      </div>
    </div>
  );
}

/** Pozitif/negatif çubuk grafiği (ör. günlük kâr). */
export function BarChart({ values, labels, height = 120, format = (v: number) => tl(v, true) }: { values: number[]; labels?: string[]; height?: number; format?: (v: number) => string }) {
  const [h, setH] = useState<number | null>(null);
  if (!values.length) return <div className="chart-empty">Veri birikiyor…</div>;
  const max = Math.max(1, ...values.map(Math.abs));
  const hasNeg = values.some((v) => v < 0);
  return (
    <div className="bars" style={{ height }}>
      <div className={`bars-in ${hasNeg ? 'neg' : ''}`}>
        {values.map((v, i) => (
          <div key={i} className="bar-col" onMouseEnter={() => setH(i)} onTouchStart={() => setH(i)}>
            <i className={v < 0 ? 'down' : 'up'} style={{ height: `${(Math.abs(v) / max) * (hasNeg ? 50 : 100)}%`, animationDelay: `${i * 18}ms` }} />
          </div>
        ))}
      </div>
      <small className="muted">{h != null ? `${labels?.[h] ?? ''} ${format(values[h])}` : `Son ${values.length} gün`}</small>
    </div>
  );
}

/** Yarım daire gösterge (kredi puanı). */
export function Gauge({ value, min = 0, max = 1900, color, label, marks = [] as number[] }: { value: number; min?: number; max?: number; color: string; label: string; marks?: number[] }) {
  const k = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const R = 80, C = Math.PI * R;
  const pt = (f: number) => [100 - R * Math.cos(Math.PI * f), 100 - R * Math.sin(Math.PI * f)];
  return (
    <div className="gauge">
      <svg viewBox="0 0 200 112">
        <path d="M20,100 A80,80 0 0 1 180,100" className="track" />
        <path d="M20,100 A80,80 0 0 1 180,100" stroke={color} className="val" style={{ strokeDasharray: `${C}`, strokeDashoffset: `${C * (1 - k)}` }} />
        {marks.map((m) => { const [x1, y1] = pt((m - min) / (max - min)); return <circle key={m} cx={x1} cy={y1} r={3} className="mark" />; })}
      </svg>
      <div className="gv"><b style={{ color }}><AnimatedNumber value={value} /></b><span>{label}</span></div>
    </div>
  );
}
