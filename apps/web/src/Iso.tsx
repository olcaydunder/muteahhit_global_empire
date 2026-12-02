import { useMemo } from 'react';

/**
 * 3B görünümlü (eğik izdüşüm) şirket şehri: teslim edilen binalar, şantiyeler, tesisler, tarım arazileri ve boş arsalar
 * şirketin gerçek sayılarına göre çizilir. Tamamı SVG'dir (resim dosyası yok); ışık, gölge ve küçük hareketler CSS iledir.
 */
type P = [number, number];
const KX = 0.45, KY = 0.38; // derinliğin (y) ekrana yansıması: sağa ve yukarı kayma
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const str = (a: P[]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
/** Deterministik küçük rastgele (şirkete göre aynı şehir çizilsin). */
function rnd(seed: number) { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

interface View { s: number; ox: number; oy: number }
const pr = (v: View, x: number, y: number, z: number): P => [v.ox + (x + KX * y) * v.s, v.oy - (z + KY * y) * v.s];

function Box({ v, x, y, z = 0, w, d, h, c, k }: { v: View; x: number; y: number; z?: number; w: number; d: number; h: number; c: string; k?: string }) {
  const A = (dx: number, dy: number, dz: number) => pr(v, x + dx, y + dy, z + dz);
  return (
    <g key={k}>
      <polygon points={str([A(w, 0, 0), A(w, d, 0), A(w, d, h), A(w, 0, h)])} fill={shade(c, -0.34)} />
      <polygon points={str([A(0, 0, 0), A(w, 0, 0), A(w, 0, h), A(0, 0, h)])} fill={`url(#g-${c.slice(1)})`} />
      <polygon points={str([A(0, 0, h), A(w, 0, h), A(w, d, h), A(0, d, h)])} fill={shade(c, 0.3)} />
    </g>
  );
}
/** Ön ve yan yüzde kat kat pencere bantları; bazı pencereler ışıklı. */
function Windows({ v, x, y, w, d, h, floors, r, night }: { v: View; x: number; y: number; w: number; d: number; h: number; floors: number; r: () => number; night: boolean }) {
  const out: JSX.Element[] = [];
  const fh = h / floors, cols = Math.max(2, Math.round(w / 0.75));
  for (let f = 0; f < floors; f++) {
    const z1 = f * fh + fh * 0.28, z2 = f * fh + fh * 0.74;
    for (let i = 0; i < cols; i++) {
      const a = x + 0.14 * w + (i * 0.72 * w) / cols, b = a + (0.72 * w) / cols - 0.1;
      const lit = r() < (night ? 0.55 : 0.12);
      out.push(<polygon key={`f${f}-${i}`} className={lit ? 'isolit' : undefined} style={lit ? { animationDelay: `${(r() * 6).toFixed(1)}s` } : undefined}
        points={str([pr(v, a, y, z1), pr(v, b, y, z1), pr(v, b, y, z2), pr(v, a, y, z2)])} fill={lit ? '#ffd98a' : night ? '#1d3350' : '#bfe3ff'} opacity={lit ? 1 : 0.85} />);
    }
    out.push(<polygon key={`s${f}`} points={str([pr(v, x + w, y + 0.15 * d, z1), pr(v, x + w, y + 0.85 * d, z1), pr(v, x + w, y + 0.85 * d, z2), pr(v, x + w, y + 0.15 * d, z2)])} fill={night ? '#152841' : '#8fbfe6'} opacity={0.8} />);
  }
  return <>{out}</>;
}

type Kind = 'bina' | 'santiye' | 'tesis' | 'tarla' | 'arsa' | 'park';
const PAL = ['#d9b38c', '#c8c2b6', '#9db4c9', '#e0a070', '#b9a6c9', '#a8c7b4', '#d6c27a', '#c99c9c'];

export function CityDiorama({ delivered, projects, facilities, agri, parcels, color, seed, onEmpty }: { delivered: number; projects: number; facilities: number; agri: number; parcels: number; color: string; seed: string; onEmpty?: () => void }) {
  const night = useMemo(() => { const h = new Date().getHours(); return h >= 19 || h < 6; }, []);
  const scene = useMemo(() => {
    let sd = 7; for (const ch of seed) sd = (sd * 31 + ch.charCodeAt(0)) >>> 0;
    const r = rnd(sd);
    const COLS = 16, ROWS = 3, LW = 3, LD = 2.4, GX = 0.8, GY = 0.8;
    const items: { kind: Kind; h: number }[] = [];
    for (let i = 0; i < Math.min(delivered, 20); i++) items.push({ kind: 'bina', h: Math.min(6.4, 2.6 + r() * 3 + Math.min(1.6, delivered / 14)) });
    for (let i = 0; i < Math.min(projects, 4); i++) items.push({ kind: 'santiye', h: 1.6 + r() * 2.6 });
    for (let i = 0; i < Math.min(facilities, 10); i++) items.push({ kind: 'tesis', h: 1.5 + r() * 0.8 });
    for (let i = 0; i < Math.min(agri, 6); i++) items.push({ kind: 'tarla', h: 0 });
    const empty = Math.max(0, parcels - delivered - projects - agri);
    for (let i = 0; i < Math.min(empty, 5); i++) items.push({ kind: 'arsa', h: 0 });
    const total = items.length;
    while (items.length < COLS * ROWS) items.push({ kind: 'park', h: 0 });
    // yüksek yapılar arkaya, tarlalar öne; aynı sırada hafif karışık
    const rank = (k: Kind) => (k === 'bina' ? 3 : k === 'santiye' ? 2.5 : k === 'tesis' ? 1.5 : k === 'park' ? 1.2 : k === 'arsa' ? 0.8 : 0.3);
    items.sort((a, b) => rank(b.kind) + b.h * 0.12 + r() * 0.9 - (rank(a.kind) + a.h * 0.12 + r() * 0.9));
    const lots: { kind: Kind; h: number; x: number; y: number; i: number; j: number }[] = [];
    let n = 0;
    for (let j = ROWS - 1; j >= 0; j--) { // arkadan öne doldur
      const row = items.slice(n, n + COLS).sort(() => r() - 0.5); n += COLS;
      row.forEach((it, i) => lots.push({ ...it, i, j, x: i * (LW + GX), y: j * (LD + GY) }));
    }
    return { lots, total, COLS, ROWS, LW, LD, GX, GY, r };
  }, [delivered, projects, facilities, agri, parcels, seed]);

  const { lots, COLS, ROWS, LW, LD, GX, GY } = scene;
  const W = 640, H = 118;
  const spanX = COLS * (LW + GX) - GX + KX * (ROWS * (LD + GY)), s = (W - 16) / spanX;
  const v: View = { s, ox: 8, oy: H - 10 };
  const r = rnd(99 + lots.length + delivered * 7 + facilities * 13);
  const gx0 = -0.6, gx1 = COLS * (LW + GX) - GX + 0.6, gy0 = -0.5, gy1 = ROWS * (LD + GY) - GY + 0.6;
  const colors = [...new Set([...PAL, color, '#8a8f98', '#6f7b86', '#b5651d', '#7b8794', '#5d6b78', '#f0a23a', '#3f8f3a', '#2e6b2c', '#d8b048', '#8a5a2b', '#4c5a48', '#e8e2d2', '#caa15a'])].filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  const draw: JSX.Element[] = [];
  for (const L of lots) {
    const key = `${L.i}-${L.j}`;
    const { x, y } = L;
    if (L.kind === 'bina') {
      const c = L.i % 5 === 2 ? color : PAL[Math.floor(r() * PAL.length)], w = LW * (0.72 + r() * 0.22), d = LD * (0.7 + r() * 0.2), floors = Math.max(2, Math.round(L.h / 0.85));
      const bx = x + (LW - w) / 2, by = y + (LD - d) / 2;
      draw.push(<g key={key}><polygon points={str([pr(v, bx + 0.25, by, 0), pr(v, bx + w + 0.9, by, 0), pr(v, bx + w + 0.9 + 0.4, by + d, 0), pr(v, bx + 0.6, by + d, 0)])} fill="rgba(0,0,0,.22)" />
        <Box v={v} x={bx} y={by} w={w} d={d} h={L.h} c={c} /><Windows v={v} x={bx} y={by} w={w} d={d} h={L.h} floors={floors} r={r} night={night} />
        {r() < 0.6 && <Box v={v} x={bx + w * 0.3} y={by + d * 0.3} z={L.h} w={w * 0.35} d={d * 0.35} h={0.45} c="#6f7b86" />}</g>);
    } else if (L.kind === 'santiye') {
      const w = LW * 0.8, d = LD * 0.75, bx = x + 0.2, by = y + 0.3, cx = bx + w + 0.15;
      const top = pr(v, cx + 0.1, by + d * 0.5, L.h + 3.4), jib = pr(v, cx - w * 0.9, by + d * 0.5, L.h + 3.4), hook = pr(v, cx - w * 0.55, by + d * 0.5, L.h + 3.4);
      draw.push(<g key={key}><Box v={v} x={bx} y={by} w={w} d={d} h={L.h} c="#8a8f98" />
        {Array.from({ length: Math.max(1, Math.round(L.h / 0.8)) }, (_, f) => <line key={f} x1={pr(v, bx, by, (f + 1) * 0.8)[0]} y1={pr(v, bx, by, (f + 1) * 0.8)[1]} x2={pr(v, bx + w, by, (f + 1) * 0.8)[0]} y2={pr(v, bx + w, by, (f + 1) * 0.8)[1]} stroke="#5d6b78" strokeWidth="1" />)}
        <Box v={v} x={cx} y={by + d * 0.45} w={0.16} d={0.16} h={L.h + 3.4} c="#f0a23a" />
        <line x1={top[0] + 6} y1={top[1]} x2={jib[0]} y2={jib[1]} stroke="#f0a23a" strokeWidth="2.4" strokeLinecap="round" />
        <g className="isohook"><line x1={hook[0]} y1={hook[1]} x2={hook[0]} y2={hook[1] + s * 1.6} stroke="#cfd6dd" strokeWidth="0.8" /><rect x={hook[0] - 3} y={hook[1] + s * 1.6} width="6" height="4" fill="#b5651d" /></g></g>);
    } else if (L.kind === 'tesis') {
      const w = LW * 0.92, d = LD * 0.8, bx = x + 0.1, by = y + 0.25, ch = pr(v, bx + w * 0.82, by + d * 0.5, L.h + 2.3);
      draw.push(<g key={key}><Box v={v} x={bx} y={by} w={w} d={d} h={L.h} c="#7b8794" />
        {[0, 1, 2].map((q) => <polygon key={q} points={str([pr(v, bx + (q * w) / 3, by, L.h), pr(v, bx + ((q + 0.5) * w) / 3, by, L.h + 0.55), pr(v, bx + ((q + 1) * w) / 3, by, L.h), pr(v, bx + ((q + 1) * w) / 3 , by + d, L.h), pr(v, bx + ((q + 0.5) * w) / 3, by + d, L.h + 0.55), pr(v, bx + (q * w) / 3, by + d, L.h)])} fill={q % 2 ? '#93a1ae' : '#a9b6c2'} />)}
        <polygon points={str([pr(v, bx + w * 0.12, by, 0), pr(v, bx + w * 0.4, by, 0), pr(v, bx + w * 0.4, by, L.h * 0.62), pr(v, bx + w * 0.12, by, L.h * 0.62)])} fill="#39475a" />
        <Box v={v} x={bx + w * 0.76} y={by + d * 0.4} w={0.34} d={0.34} h={L.h + 2.3} c="#b5651d" />
        {[0, 1, 2].map((q) => <circle key={q} className="isosmoke" style={{ animationDelay: `${q * 1.3}s` }} cx={ch[0] + 3} cy={ch[1] - 2} r={3.2} fill="#d9dee4" />)}</g>);
    } else if (L.kind === 'tarla') {
      const c = r() < 0.5 ? '#d8b048' : '#3f8f3a';
      draw.push(<g key={key}><polygon points={str([pr(v, x + 0.05, y + 0.05, 0), pr(v, x + LW - 0.05, y + 0.05, 0), pr(v, x + LW - 0.05, y + LD - 0.05, 0), pr(v, x + 0.05, y + LD - 0.05, 0)])} fill={c} />
        {Array.from({ length: 7 }, (_, q) => <line key={q} x1={pr(v, x + 0.2 + (q * (LW - 0.4)) / 6, y + 0.1, 0)[0]} y1={pr(v, x, y + 0.1, 0)[1]} x2={pr(v, x + 0.2 + (q * (LW - 0.4)) / 6, y + LD - 0.1, 0)[0]} y2={pr(v, x, y + LD - 0.1, 0)[1]} stroke={shade(c, -0.28)} strokeWidth="1.3" />)}
        <Box v={v} x={x + LW * 0.72} y={y + LD * 0.6} w={0.5} d={0.4} h={0.5} c="#caa15a" /></g>);
    } else if (L.kind === 'arsa') {
      const sg = pr(v, x + LW * 0.5, y + LD * 0.3, 0);
      draw.push(<g key={key}><polygon points={str([pr(v, x + 0.1, y + 0.1, 0), pr(v, x + LW - 0.1, y + 0.1, 0), pr(v, x + LW - 0.1, y + LD - 0.1, 0), pr(v, x + 0.1, y + LD - 0.1, 0)])} fill="#8a7a55" stroke="#e8e2d2" strokeWidth="1" strokeDasharray="3 2" />
        <line x1={sg[0]} y1={sg[1]} x2={sg[0]} y2={sg[1] - 11} stroke="#e8e2d2" strokeWidth="1.2" /><rect x={sg[0] - 8} y={sg[1] - 18} width="16" height="8" rx="1.5" fill={color} /></g>);
    } else {
      draw.push(<g key={key}>{Array.from({ length: 2 + Math.floor(r() * 3) }, (_, q) => { const tx = x + 0.4 + r() * (LW - 0.8), ty = y + 0.3 + r() * (LD - 0.6), b = pr(v, tx, ty, 0), hh = 7 + r() * 6; return <g key={q}><rect x={b[0] - 0.8} y={b[1] - 4} width="1.6" height="4" fill="#6b4a2b" /><ellipse cx={b[0]} cy={b[1] - 4 - hh / 2} rx={hh * 0.42} ry={hh / 2} fill={r() < 0.5 ? '#2e8b4a' : '#3fa45c'} /><ellipse cx={b[0] - hh * 0.12} cy={b[1] - 4 - hh * 0.62} rx={hh * 0.2} ry={hh * 0.22} fill="rgba(255,255,255,.18)" /></g>; })}</g>);
    }
  }
  const nothing = delivered + projects + facilities + agri + parcels === 0;
  return (
    <div className={`diorama${night ? ' night' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" role="img" aria-label="Şirketinin 3B şehir görünümü">
        <defs>
          <linearGradient id="isosky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={night ? '#0a1220' : '#6fb7ee'} /><stop offset="1" stopColor={night ? '#22344e' : '#d8eefc'} /></linearGradient>
          <radialGradient id="isosun" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor={night ? '#fdfbe6' : '#fff6c4'} /><stop offset="1" stopColor={night ? 'rgba(253,251,230,0)' : 'rgba(255,225,120,0)'} /></radialGradient>
          {colors.map((c) => <linearGradient key={c} id={`g-${c.slice(1)}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={shade(c, 0.08)} /><stop offset="1" stopColor={shade(c, -0.18)} /></linearGradient>)}
        </defs>
        <rect width={W} height={H} fill="url(#isosky)" />
        <circle cx={W - 70} cy={22} r={24} fill="url(#isosun)" /><circle cx={W - 70} cy={22} r={night ? 8 : 10} fill={night ? '#f4f1d6' : '#ffe27a'} />
        {night && Array.from({ length: 26 }, (_, q) => <circle key={q} cx={(q * 97) % W} cy={(q * 53) % 60} r={q % 3 ? 0.7 : 1.1} fill="#fff" opacity={0.7} />)}
        <g className="isocloud">{[[60, 20, 0.7], [240, 12, 0.55], [420, 26, 0.75]].map(([cx, cy, k], q) => <g key={q} opacity={night ? 0.25 : 0.9}><ellipse cx={cx} cy={cy} rx={26 * k} ry={8 * k} fill="#fff" /><ellipse cx={cx + 14 * k} cy={cy - 5 * k} rx={15 * k} ry={8 * k} fill="#fff" /></g>)}</g>
        {/* uzak siluet */}
        <g opacity={night ? 0.35 : 0.3}>{Array.from({ length: 22 }, (_, q) => <rect key={q} x={q * 30 - 6} y={H - 84 - ((q * 37) % 30)} width={24} height={110} fill={night ? '#1a2a40' : '#7fa3c4'} />)}</g>
        {/* zemin ve yollar */}
        <polygon points={str([pr(v, gx0, gy0, 0), pr(v, gx1, gy0, 0), pr(v, gx1, gy1, 0), pr(v, gx0, gy1, 0)])} fill={night ? '#243528' : '#5f8f58'} />
        {Array.from({ length: ROWS + 1 }, (_, j) => { const y = j * (LD + GY) - GY; return <polygon key={`r${j}`} points={str([pr(v, gx0, y, 0), pr(v, gx1, y, 0), pr(v, gx1, y + GY, 0), pr(v, gx0, y + GY, 0)])} fill={night ? '#2a3342' : '#59626e'} />; })}
        {Array.from({ length: COLS + 1 }, (_, i) => { const x = i * (LW + GX) - GX; return <polygon key={`c${i}`} points={str([pr(v, x, gy0, 0), pr(v, x + GX, gy0, 0), pr(v, x + GX, gy1, 0), pr(v, x, gy1, 0)])} fill={night ? '#2a3342' : '#59626e'} />; })}
        {Array.from({ length: ROWS + 1 }, (_, j) => { const y = j * (LD + GY) - GY / 2, a = pr(v, gx0, y, 0), b = pr(v, gx1, y, 0); return <line key={`l${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#e9e3c9" strokeWidth="0.8" strokeDasharray="6 6" opacity="0.7" />; })}
        {draw}
        <g className="isocar"><rect x="0" y={pr(v, 0, -GY / 2, 0)[1] - 5} width="13" height="5" rx="1.5" fill={color} /><rect x="2.5" y={pr(v, 0, -GY / 2, 0)[1] - 8} width="7" height="4" rx="1.2" fill={shade('#9db4c9', 0.2)} /></g>
      </svg>
      {nothing && <button className="primary dioramacta" onClick={onEmpty}>İlk arsanı al: şehrin burada büyüyecek</button>}
    </div>
  );
}
