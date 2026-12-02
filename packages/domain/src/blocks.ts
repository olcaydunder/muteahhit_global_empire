/**
 * Sokağa uyumlu parsel üretimi: gerçek yol, su, bina ve arazi kullanımı geometrisinden yapı adalarını çıkarır, adaları parsellere böler.
 * Yöntem (raster): bölge 2,5 m ızgaraya çizilir; yollar genişliğiyle, sular dolu olarak işaretlenir. Kalan boş alanın
 * bağlantılı her parçası bir "ada"dır (sınırı yollar ve sulardır). Adalar, uzun eksenine dik kesilerek hedef alana iner; her parçanın
 * dış sınırı çıkarılıp sadeleştirilir. Böylece hiçbir parsel yolun ya da suyun üstüne binmez; binalı parseller ayrıca işaretlenir.
 * Koordinatlar metredir (bölge merkezi 0,0; x doğu, y kuzey). Saf ve deterministiktir (rastgelelik `r` ile verilir).
 */
export type P2 = [number, number];
export interface StreetFeatures {
  roads: { pts: P2[]; width: number }[];
  /** her özellik: halkalar (dış + delikler); çift-tek kuralıyla doldurulur */
  water: P2[][][];
  buildings: P2[][][];
  /** arazi kullanımı; sonraki öğe öncekinin üstüne yazar (öncelik sırası) */
  zones: { kind: string; rings: P2[][] }[];
}
export interface BlockInfo { /** ada sıra no */ i: number; area: number; /** bina kaplı oran 0–1 */ built: number; /** adanın yarıdan fazlasını kaplayan kullanım */ zone: string | null }
export interface BlockParcel {
  P: P2[]; area: number; cx: number; cy: number; built: number; zone: string | null; block: BlockInfo;
  /** yola bitişik kenar uzunluğu (m, yaklaşık); 0 ise iç parsel */ roadM: number; /** iki ayrı yöne cepheli (köşe ya da çift cephe) */ corner: boolean;
}
export interface BlockOpts {
  W: number; H: number; f: StreetFeatures; r: () => number; max: number;
  /** adanın hedef parsel alanı (m²) */ avgFor: (b: BlockInfo) => number;
  /** parsel konabilir mi (kara/ülke sınırı sınaması); 10 m aralıkla örneklenir */ allow?: (x: number, y: number) => boolean;
  /** verilirse yalnız bu yarıçaplı daire içi kullanılır */ radius?: number;
  minArea?: number;
}
export const BLOCK_RES = 2.5;

export function blockParcels(o: BlockOpts): BlockParcel[] {
  const R = BLOCK_RES, nx = Math.max(4, Math.floor(o.W / R)), ny = Math.max(4, Math.floor(o.H / R)), N = nx * ny;
  const x0 = (-nx * R) / 2, y0 = (-ny * R) / 2; // ızgara bölgenin içinde kalır (kenarda en çok 2,5 m pay)
  const mask = new Uint8Array(N), bm = new Uint8Array(N), zg = new Uint8Array(N); // mask: 0 boş, 1 yol, 2 su, 3 kapsam dışı
  const ci = (x: number) => Math.floor((x - x0) / R), cj = (y: number) => Math.floor((y - y0) / R);
  const fill = (rings: P2[][], out: Uint8Array, v: number) => {
    let lo = Infinity, hi = -Infinity;
    for (const g of rings) for (const p of g) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; }
    if (!(hi >= y0) || !(lo <= -y0)) return;
    const xs: number[] = [];
    for (let j = Math.max(0, cj(lo)); j <= Math.min(ny - 1, cj(hi)); j++) {
      const y = y0 + (j + 0.5) * R; xs.length = 0;
      for (const g of rings) for (let k = 0, n = g.length, q = n - 1; k < n; q = k++) {
        const a = g[k], b = g[q];
        if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil((xs[k] - x0) / R - 0.5)), b = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / R - 0.5));
        for (let i = a; i <= b; i++) out[j * nx + i] = v;
      }
    }
  };
  const kinds: string[] = [];
  for (const z of o.f.zones) { let k = kinds.indexOf(z.kind); if (k < 0) { if (kinds.length >= 250) continue; k = kinds.push(z.kind) - 1; } fill(z.rings, zg, k + 1); }
  for (const b of o.f.buildings) fill(b, bm, 1);
  for (const w of o.f.water) fill(w, mask, 2);
  for (const rd of o.f.roads) {
    const rad = rd.width / 2 + 1.2, r2 = rad * rad; // yol yarı genişliği + kaldırım payı
    for (let k = 0; k + 1 < rd.pts.length; k++) {
      const a = rd.pts[k], b = rd.pts[k + 1];
      if (Math.max(a[0], b[0]) < x0 - rad || Math.min(a[0], b[0]) > -x0 + rad || Math.max(a[1], b[1]) < y0 - rad || Math.min(a[1], b[1]) > -y0 + rad) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9;
      const i0 = Math.max(0, ci(Math.min(a[0], b[0]) - rad)), i1 = Math.min(nx - 1, ci(Math.max(a[0], b[0]) + rad));
      const j0 = Math.max(0, cj(Math.min(a[1], b[1]) - rad)), j1 = Math.min(ny - 1, cj(Math.max(a[1], b[1]) + rad));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) * R - a[0], py = y0 + (j + 0.5) * R - a[1];
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / L2)), ex = px - t * dx, ey = py - t * dy;
        if (ex * ex + ey * ey <= r2) mask[j * nx + i] = 1;
      }
    }
  }
  if (o.radius) { const q = o.radius * o.radius; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * R, y = y0 + (j + 0.5) * R; if (x * x + y * y > q) mask[j * nx + i] = 3; } }
  if (o.allow) {
    const S = 4;
    for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
      if (o.allow(x0 + (i + S / 2) * R, y0 + (j + S / 2) * R)) continue;
      for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++) mask[b * nx + a] = 3;
    }
  }

  // etiketleme: tag -1 kapalı, -2 boş (henüz atanmamış), ≥0 parça kimliği
  const tag = new Int32Array(N);
  for (let k = 0; k < N; k++) tag[k] = mask[k] === 0 ? -2 : -1;
  let nextId = 0;
  const stack: number[] = [];
  const flood = (s: number, from: number, to: number): Int32Array => {
    const acc: number[] = [];
    stack.length = 0; stack.push(s); tag[s] = to;
    while (stack.length) {
      const c = stack.pop()!; acc.push(c);
      const i = c % nx;
      if (i + 1 < nx && tag[c + 1] === from) { tag[c + 1] = to; stack.push(c + 1); }
      if (i > 0 && tag[c - 1] === from) { tag[c - 1] = to; stack.push(c - 1); }
      if (c + nx < N && tag[c + nx] === from) { tag[c + nx] = to; stack.push(c + nx); }
      if (c - nx >= 0 && tag[c - nx] === from) { tag[c - nx] = to; stack.push(c - nx); }
    }
    return Int32Array.from(acc);
  };
  const stat = (cells: Int32Array) => {
    let b = 0; const h = new Int32Array(kinds.length + 1);
    for (const c of cells) { b += bm[c]; h[zg[c]]++; }
    let best = 0;
    for (let k = 1; k < h.length; k++) if (h[k] > (best ? h[best] : 0)) best = k;
    return { built: b / cells.length, zone: best > 0 && h[best] / cells.length >= 0.5 ? kinds[best - 1] : null };
  };
  const minCells = Math.ceil((o.minArea ?? 180) / (R * R));
  const blocks: { cells: Int32Array; info: BlockInfo; avg: number }[] = [];
  for (let s = 0; s < N; s++) {
    if (tag[s] !== -2) continue;
    const cells = flood(s, -2, nextId++);
    if (cells.length < minCells) continue;
    const st = stat(cells), info: BlockInfo = { i: blocks.length, area: cells.length * R * R, built: st.built, zone: st.zone };
    blocks.push({ cells, info, avg: Math.max(200, o.avgFor(info)) });
  }
  // parsel sayısı sınırı: tahmini sayı sınırı aşıyorsa hedef alanlar orantılı büyür
  const est = blocks.reduce((a, b) => a + Math.max(1, b.info.area / b.avg), 0);
  const k = est > o.max * 0.8 ? est / (o.max * 0.8) : 1;

  const pieces: { cells: Int32Array; id: number; info: BlockInfo }[] = [];
  const split = (cells: Int32Array, id: number, info: BlockInfo, avg: number, depth: number) => {
    if (cells.length < minCells) return;
    const area = cells.length * R * R, target = avg * (0.75 + o.r() * 0.5);
    if (area <= target * 1.4 || depth > 22) { pieces.push({ cells, id, info }); return; }
    // ana eksen (PCA): kesim adanın uzun eksenine dik yapılır
    let mx = 0, my = 0;
    for (const c of cells) { mx += c % nx; my += (c / nx) | 0; }
    mx /= cells.length; my /= cells.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const c of cells) { const dx = (c % nx) - mx, dy = ((c / nx) | 0) - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
    const proj = new Float32Array(cells.length);
    for (let q = 0; q < cells.length; q++) { const c = cells[q]; proj[q] = ((c % nx) - mx) * ux + (((c / nx) | 0) - my) * uy; }
    const sorted = Float32Array.from(proj).sort();
    const cut = sorted[Math.floor(sorted.length * (0.42 + o.r() * 0.16))];
    const idA = nextId++, idB = nextId++;
    let nA = 0;
    for (let q = 0; q < cells.length; q++) { const a = proj[q] <= cut; tag[cells[q]] = a ? idA : idB; if (a) nA++; }
    if (nA === 0 || nA === cells.length) { for (const c of cells) tag[c] = id; pieces.push({ cells, id, info }); return; }
    for (const c of cells) {
      const t = tag[c];
      if (t !== idA && t !== idB) continue;
      const nid = nextId++;
      split(flood(c, t, nid), nid, info, avg, depth + 1);
    }
  };
  for (const b of blocks) split(b.cells, tag[b.cells[0]], b.info, b.avg * k, 0);
  if (pieces.length > o.max) { pieces.sort((a, b) => b.cells.length - a.cells.length); pieces.length = o.max; pieces.sort((a, b) => a.id - b.id); }

  const out: BlockParcel[] = [];
  for (const pc of pieces) {
    const { cells, id } = pc;
    const P = simplify(contour(cells, id, tag, nx, ny).map(([i, j]) => [x0 + i * R, y0 + j * R] as P2), 2.7);
    if (P.length < 3) continue;
    const st = stat(cells);
    let cx = 0, cy = 0, rn = 0, rx = 0, ry = 0, rxx = 0, ryy = 0, rxy = 0;
    for (const c of cells) {
      const i = c % nx, j = (c / nx) | 0; cx += i; cy += j;
      if ((i + 1 < nx && mask[c + 1] === 1) || (i > 0 && mask[c - 1] === 1) || (j + 1 < ny && mask[c + nx] === 1) || (j > 0 && mask[c - nx] === 1)) { rn++; rx += i; ry += j; rxx += i * i; ryy += j * j; rxy += i * j; }
    }
    let corner = false;
    if (rn >= 4) { // yola bitişik hücreler tek doğru üzerinde değilse (küçük özdeğer büyükse) iki cephe var demektir
      const a = rxx / rn - (rx / rn) ** 2, b = ryy / rn - (ry / rn) ** 2, c = rxy / rn - (rx / rn) * (ry / rn);
      const minor = (a + b) / 2 - Math.sqrt(((a - b) / 2) ** 2 + c * c);
      corner = Math.sqrt(Math.max(0, minor)) * R > 3.2;
    }
    out.push({ P, area: cells.length * R * R, cx: x0 + (cx / cells.length + 0.5) * R, cy: y0 + (cy / cells.length + 0.5) * R, built: st.built, zone: st.zone, block: pc.info, roadM: Math.round(rn * R), corner });
  }
  return out;
}

/** Parçanın dış sınırı (ızgara köşe koordinatlarında). */
function contour(cells: Int32Array, id: number, tag: Int32Array, nx: number, ny: number): P2[] {
  const has = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < ny && tag[j * nx + i] === id;
  const W = nx + 1, next = new Map<number, number[]>(); // başlangıç köşesi → bitiş köşeleri (iç taraf solda)
  const add = (ai: number, aj: number, bi: number, bj: number) => { const k = aj * W + ai, l = next.get(k); if (l) l.push(bj * W + bi); else next.set(k, [bj * W + bi]); };
  for (const c of cells) {
    const i = c % nx, j = (c / nx) | 0;
    if (!has(i, j - 1)) add(i, j, i + 1, j);
    if (!has(i + 1, j)) add(i + 1, j, i + 1, j + 1);
    if (!has(i, j + 1)) add(i + 1, j + 1, i, j + 1);
    if (!has(i - 1, j)) add(i, j + 1, i, j);
  }
  let best: number[] = [];
  while (next.size) {
    const start = next.keys().next().value as number;
    const loop: number[] = []; let cur = start;
    for (let guard = 0; guard < 2_000_000; guard++) {
      const outs = next.get(cur);
      if (!outs?.length) break;
      const nxt = outs.pop()!; if (!outs.length) next.delete(cur);
      loop.push(cur); cur = nxt;
      if (cur === start) break;
    }
    if (loop.length > best.length) best = loop;
  }
  return best.map((k) => [k % W, (k / W) | 0] as P2);
}
/** Kapalı halka için Douglas–Peucker (yinelemeli; ızgara basamaklarını düz kenara çevirir). */
function simplify(P: P2[], tol: number): P2[] {
  if (P.length < 5) return P;
  let far = 0, fd = -1;
  for (let k = 1; k < P.length; k++) { const d = (P[k][0] - P[0][0]) ** 2 + (P[k][1] - P[0][1]) ** 2; if (d > fd) { fd = d; far = k; } }
  const ring = [...P, P[0]], keep = new Uint8Array(ring.length);
  keep[0] = keep[far] = keep[ring.length - 1] = 1;
  const todo: [number, number][] = [[0, far], [far, ring.length - 1]];
  while (todo.length) {
    const [s, e] = todo.pop()!;
    if (e - s < 2) continue;
    const a = ring[s], b = ring[e], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    let mi = -1, md = tol;
    for (let k = s + 1; k < e; k++) { const d = Math.abs((b[0] - a[0]) * (a[1] - ring[k][1]) - (a[0] - ring[k][0]) * (b[1] - a[1])) / len; if (d > md) { md = d; mi = k; } }
    if (mi >= 0) { keep[mi] = 1; todo.push([s, mi], [mi, e]); }
  }
  const out: P2[] = [];
  for (let k = 0; k < ring.length - 1; k++) if (keep[k]) out.push(ring[k]);
  return out;
}
