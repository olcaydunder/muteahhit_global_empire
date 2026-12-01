/**
 * İzometrik şantiye/bina çizimi. Görsel, sunucudaki gerçek iş kalemlerinin (WBS) ilerlemesinden üretilir;
 * süs animasyonu değildir. Kendi çizimimizdir; ticari oyun varlığı kullanılmaz.
 */
type Task = { code: string; stage: string; floor: number | null; status: string; done_work: number | string; total_work: number | string };

const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
const iso = (x: number, y: number, z: number, ox: number, oy: number) => [ox + (x - y) * C30, oy + (x + y) * S30 - z] as const;
const pts = (a: (readonly [number, number])[]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

function Box({ x, y, z, w, d, h, top, left, right, ox, oy, stroke = 'rgba(0,0,0,.25)' }: { x: number; y: number; z: number; w: number; d: number; h: number; top: string; left: string; right: string; ox: number; oy: number; stroke?: string }) {
  if (h <= 0.01) return null;
  const P = (a: number, b: number, c: number) => iso(a, b, c, ox, oy);
  return (
    <g stroke={stroke} strokeWidth={0.6} strokeLinejoin="round">
      <polygon points={pts([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)])} fill={left} />
      <polygon points={pts([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)])} fill={right} />
      <polygon points={pts([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)])} fill={top} />
    </g>
  );
}

const PALETTE: Record<string, { wall: [string, string, string]; accent: string }> = {
  modern: { wall: ['#e7ecf2', '#c9d3de', '#aab7c6'], accent: '#3c6e91' },
  klasik: { wall: ['#efe4d2', '#d9c6a7', '#c0a983'], accent: '#8a4b2a' },
  minimal: { wall: ['#f4f4f2', '#dedcd7', '#c5c2bb'], accent: '#5b5e66' },
};

export function Building({ tasks, floors, style = 'modern', status, blocked, unitsPerFloor = 2, compact = false }: { tasks: Task[]; floors: number; style?: string; status: string; blocked?: boolean; unitsPerFloor?: number; compact?: boolean }) {
  const f = (code: string) => {
    const t = tasks.find((x) => x.code === code);
    if (!t) return status === 'ready' || status === 'completed' ? 1 : 0;
    return t.status === 'done' ? 1 : Number(t.done_work) / Number(t.total_work);
  };
  const W = 120, D = 80, FH = 26;
  const vbW = 420, vbH = 120 + floors * FH + 120;
  const ox = vbW / 2 - 10, oy = 70 + floors * FH + 10;
  const pal = PALETTE[style] ?? PALETTE.modern;
  const pit = f('C'), slab = f('D'), roof = f('G'), wall = f('F'), facade = f('J'), finish = f('K'), land = f('M');
  const building = status === 'construction' || status === 'permitted';
  const site = status !== 'draft' && status !== 'permit_pending';
  const concrete: [string, string, string] = ['#b9bec6', '#9aa1ab', '#7f8792'];
  const P = (a: number, b: number, c: number) => iso(a, b, c, ox, oy);
  const lot = 40;

  const floorsEl: JSX.Element[] = [];
  for (let i = 1; i <= floors; i++) {
    const p = f('E' + i);
    if (p <= 0) continue;
    const z = 6 + (i - 1) * FH;
    const clad = facade * floors >= i - 0.5 || (facade > 0 && i === 1);
    const filled = wall * floors >= i - 0.5;
    const col = clad ? pal.wall : concrete;
    floorsEl.push(
      <g key={i}>
        <Box x={0} y={0} z={z} w={W} d={D} h={FH * p} top={col[0]} left={col[1]} right={col[2]} ox={ox} oy={oy} />
        {/* kolon ızgarası veya pencereler */}
        {p >= 1 && Array.from({ length: Math.max(2, unitsPerFloor * 2) }).map((_, k, arr) => {
          const n = arr.length, gx = ((k + 0.5) / n) * W;
          const lit = finish * floors >= i - 0.3 && (k + i) % 3 !== 0;
          const fillW = clad ? (lit ? '#ffd27a' : '#5a7a95') : filled ? '#8c939c' : 'none';
          const a = P(gx - 7, D, z + 7), b = P(gx + 7, D, z + 7), c = P(gx + 7, D, z + FH - 6), d = P(gx - 7, D, z + FH - 6);
          return <polygon key={k} points={pts([a, b, c, d])} fill={fillW} stroke={clad || filled ? 'rgba(0,0,0,.25)' : '#6b727c'} strokeWidth={0.6} />;
        })}
        {p >= 1 && Array.from({ length: 3 }).map((_, k) => {
          const gy = ((k + 0.5) / 3) * D;
          const lit = finish * floors >= i - 0.3 && (k + i) % 2 === 0;
          const fillW = clad ? (lit ? '#ffd27a' : '#4f6c85') : filled ? '#7f868f' : 'none';
          const a = P(W, gy - 6, z + 7), b = P(W, gy + 6, z + 7), c = P(W, gy + 6, z + FH - 6), d = P(W, gy - 6, z + FH - 6);
          return <polygon key={'r' + k} points={pts([a, b, c, d])} fill={fillW} stroke={clad || filled ? 'rgba(0,0,0,.25)' : '#6b727c'} strokeWidth={0.6} />;
        })}
        {clad && p >= 1 && <polygon points={pts([P(0, D, z + FH - 2), P(W, D, z + FH - 2), P(W, D, z + FH), P(0, D, z + FH)])} fill={pal.accent} opacity={0.85} />}
      </g>,
    );
  }
  const topZ = 6 + floors * FH;
  const builtFloors = Array.from({ length: floors }, (_, i) => f('E' + (i + 1))).reduce((a, v) => a + v, 0);
  const craneH = topZ + 60;
  const trees = land > 0 ? [[-25, 20], [-25, 60], [W + 18, -20], [30, D + 22], [W - 10, D + 24]].slice(0, Math.ceil(land * 5)) : [];

  return (
    <svg className={`building ${compact ? 'compact' : ''}`} viewBox={`0 0 ${vbW} ${vbH}`} role="img" aria-label={`Bina: ${floors} kat, ${Math.round(builtFloors * 10) / 10} kat kaba yapı tamam`}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f3550" /><stop offset="1" stopColor="#0f1722" stopOpacity="0" /></linearGradient>
        <pattern id="tape" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="10" fill="#f0b429" /><rect x="5" width="5" height="10" fill="#1d1d1d" /></pattern>
      </defs>
      {/* parsel */}
      <polygon points={pts([P(-lot, -lot, 0), P(W + lot, -lot, 0), P(W + lot, D + lot, 0), P(-lot, D + lot, 0)])} fill={land >= 1 ? '#3f6b3a' : site ? '#6b5a45' : '#4a6b3f'} stroke="#2b3b2a" strokeWidth={1} />
      {land > 0 && <polygon points={pts([P(-lot + 6, D + 4, 0.2), P(W + lot - 6, D + 4, 0.2), P(W + lot - 6, D + 16, 0.2), P(-lot + 6, D + 16, 0.2)])} fill="#9aa3ad" opacity={land} />}
      {/* çit */}
      {building && <polyline points={pts([P(-lot, -lot, 8), P(W + lot, -lot, 8), P(W + lot, D + lot, 8), P(-lot, D + lot, 8), P(-lot, -lot, 8)])} fill="none" stroke="#e8edf3" strokeOpacity={0.35} strokeDasharray="3 3" />}
      {/* hafriyat çukuru */}
      {pit > 0 && slab < 1 && <polygon points={pts([P(-6, -6, 0), P(W + 6, -6, 0), P(W + 6, D + 6, 0), P(-6, D + 6, 0)])} fill="#3a2d21" opacity={0.4 + pit * 0.6} />}
      {pit > 0 && slab < 1 && <Box x={W + 30} y={-30} z={0} w={22} d={16} h={10 * pit} top="#5a4632" left="#4a3828" right="#3d2e20" ox={ox} oy={oy} />}
      {/* temel */}
      <Box x={-4} y={-4} z={0} w={W + 8} d={D + 8} h={6 * slab} top="#a0a6ae" left="#868d96" right="#6e757e" ox={ox} oy={oy} />
      {floorsEl}
      {/* çatı */}
      {roof > 0 && builtFloors >= floors - 0.01 && <Box x={-3} y={-3} z={topZ} w={W + 6} d={D + 6} h={5 * roof} top={roof >= 1 ? '#4a5563' : '#8a929c'} left="#3a4350" right="#2e3640" ox={ox} oy={oy} />}
      {roof >= 1 && <Box x={W * 0.6} y={D * 0.3} z={topZ + 5} w={18} d={14} h={12} top="#5d6a79" left="#4a5563" right="#3d4652" ox={ox} oy={oy} />}
      {/* ağaçlar */}
      {trees.map(([x, y], i) => { const [sx, sy] = P(x, y, 0); return <g key={i}><rect x={sx - 1.5} y={sy - 10} width={3} height={10} fill="#5b4330" /><circle cx={sx} cy={sy - 16} r={9} fill="#4f8a43" /><circle cx={sx + 3} cy={sy - 19} r={5} fill="#69a85a" /></g>; })}
      {/* vinç */}
      {status === 'construction' && (() => {
        const [bx, by] = P(-24, D + 20, 0);
        return (
          <g className="crane">
            <rect x={bx - 3} y={by - craneH} width={6} height={craneH} fill="#f0a020" stroke="#8a5a00" strokeWidth={0.8} />
            {Array.from({ length: Math.floor(craneH / 12) }).map((_, i) => <line key={i} x1={bx - 3} y1={by - i * 12} x2={bx + 3} y2={by - i * 12 - 12} stroke="#8a5a00" strokeWidth={0.6} />)}
            <g className="jib" style={{ transformOrigin: `${bx}px ${by - craneH}px` }}>
              <rect x={bx - 30} y={by - craneH - 4} width={170} height={5} fill="#f0a020" stroke="#8a5a00" strokeWidth={0.6} />
              <rect x={bx - 34} y={by - craneH - 6} width={14} height={10} fill="#5b6470" />
              <line x1={bx + 110} y1={by - craneH + 1} x2={bx + 110} y2={by - craneH + 40} stroke="#2b2b2b" strokeWidth={0.8} />
              <rect x={bx + 104} y={by - craneH + 40} width={12} height={6} fill="#9aa1ab" />
            </g>
          </g>
        );
      })()}
      {blocked && (() => { const [sx, sy] = P(W / 2, D + 30, 0); return <g><rect x={sx - 70} y={sy - 6} width={140} height={12} fill="url(#tape)" /><rect x={sx - 58} y={sy - 30} width={116} height={20} rx={3} fill="#b3261e" /><text x={sx} y={sy - 16} textAnchor="middle" fill="#fff" fontSize={10} fontWeight={700}>HAKEDİŞ ÖDENMEDİ</text></g>; })()}
    </svg>
  );
}
