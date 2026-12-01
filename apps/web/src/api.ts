/** Sunucu istemcisi. İstemci hiçbir para/zaman/kalite değerini belirlemez; yalnızca niyet gönderir. */
export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number, public fieldErrors?: Record<string, string> | null, public correlationId?: string) { super(message); }
}

let serverOffset = 0; // sunucu saati − istemci saati
export const serverNow = () => Date.now() + serverOffset;
export function syncClock(iso?: string) { if (iso) serverOffset = new Date(iso).getTime() - Date.now(); }

const newKey = () => (crypto as any).randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export async function api<T = any>(method: string, url: string, body?: unknown, opts: { idem?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { 'x-requested-with': 'mge' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (opts.idem) headers['idempotency-key'] = newKey();
  let r: Response;
  try {
    r = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' });
  } catch {
    throw new ApiError('NETWORK', 'Sunucuya ulaşılamadı. Bağlantını kontrol et.', 0);
  }
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw new ApiError(data?.code ?? 'ERROR', data?.message ?? 'İşlem başarısız', r.status, data?.fieldErrors, data?.correlationId);
  if (data?.serverTime) syncClock(data.serverTime);
  return data as T;
}

export const get = <T = any>(u: string) => api<T>('GET', u);
export const post = <T = any>(u: string, b: unknown = {}, idem = false) => api<T>('POST', u, b, { idem });
export const put = <T = any>(u: string, b: unknown) => api<T>('PUT', u, b);
