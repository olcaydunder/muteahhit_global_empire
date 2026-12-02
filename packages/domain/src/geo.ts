/**
 * Gerçek harita yerleşimi: her semtin gerçek şehirdeki kara üzerindeki bir noktaya bağlanması
 * ve parsellerin metre ölçüsüyle enlem/boylam çokgenine dönüştürülmesi.
 * Semt adları kurgusaldır; konumlar yalnız haritada yön bulmak içindir.
 */
import { CITIES, COUNTRY, DISTRICTS } from './catalog';
import { PROVINCES } from './provinces';

// [enlem, boylam] — semt sırası: merkez, kıyı/su kenarı, yeni konut, sanayi
const CITY_ANCHORS: Record<string, [number, number][]> = {
  baku: [[40.3777, 49.8532], [40.3580, 49.8460], [40.4180, 49.9120], [40.4260, 49.7480]],
  tiflis: [[41.6970, 44.7990], [41.7230, 44.7870], [41.7600, 44.7600], [41.6780, 44.9000]],
  sofya: [[42.6950, 23.3240], [42.6650, 23.3000], [42.7120, 23.2550], [42.7190, 23.4060]],
  bukres: [[44.4350, 26.1000], [44.4620, 26.0850], [44.4100, 26.1650], [44.4700, 26.1950]],
  atina: [[37.9760, 23.7300], [37.9320, 23.6950], [38.0450, 23.7900], [37.9600, 23.6250]],
  almati: [[43.2390, 76.9450], [43.2040, 76.9320], [43.2750, 76.8600], [43.3180, 76.9800]],
  taskent: [[41.3110, 69.2790], [41.3400, 69.2350], [41.3600, 69.3350], [41.2550, 69.2150]],
  kahire: [[30.0480, 31.2400], [30.0630, 31.2200], [30.0350, 31.4500], [30.1250, 31.3800]],
  kazablan: [[33.5880, -7.6150], [33.5930, -7.6600], [33.5450, -7.6300], [33.5900, -7.5450]],
  ber: [[52.5200, 13.4050], [52.4850, 13.4450], [52.5650, 13.3350], [52.4680, 13.5100]],
  amsterda: [[52.3700, 4.8900], [52.3850, 4.8550], [52.3500, 4.9500], [52.4000, 4.8200]],
  viyana: [[48.2080, 16.3730], [48.2250, 16.4000], [48.2650, 16.4350], [48.1550, 16.4300]],
  varsova: [[52.2300, 21.0100], [52.2450, 21.0300], [52.1800, 20.9700], [52.2900, 21.0700]],
  milano: [[45.4640, 9.1900], [45.4520, 9.1750], [45.4900, 9.2050], [45.5100, 9.2600]],
  madrid: [[40.4170, -3.7050], [40.4130, -3.6820], [40.4700, -3.6900], [40.3600, -3.7000]],
  paris: [[48.8650, 2.3400], [48.8550, 2.3000], [48.8950, 2.3900], [48.9200, 2.3600]],
  dubai: [[25.1970, 55.2750], [25.0800, 55.1400], [25.0400, 55.2300], [25.0100, 55.0700]],
  riyad: [[24.7130, 46.6750], [24.6500, 46.7100], [24.8000, 46.6400], [24.6300, 46.8100]],
  doha: [[25.2860, 51.5250], [25.3200, 51.5150], [25.3500, 51.4600], [25.2050, 51.5700]],
  londra: [[51.5140, -0.0900], [51.5000, -0.1450], [51.5400, -0.0100], [51.5150, 0.0750]],
  zurih: [[47.3770, 8.5400], [47.3600, 8.5450], [47.3950, 8.5050], [47.4150, 8.5500]],
  newyork: [[40.7540, -73.9840], [40.7700, -73.9550], [40.6650, -73.9150], [40.6800, -74.0000]],
  toronto: [[43.6530, -79.3830], [43.6420, -79.4100], [43.7500, -79.4100], [43.6800, -79.5600]],
  saopaulo: [[-23.5610, -46.6560], [-23.5880, -46.6580], [-23.6500, -46.7000], [-23.6650, -46.5500]],
  meksiko: [[19.4330, -99.1330], [19.4200, -99.1800], [19.3500, -99.1600], [19.4900, -99.1700]],
  sanghay: [[31.2400, 121.4800], [31.2350, 121.5150], [31.2000, 121.4200], [31.3500, 121.5900]],
  tokyo: [[35.6810, 139.7670], [35.6450, 139.7850], [35.6950, 139.6300], [35.5650, 139.7350]],
  seul: [[37.4980, 127.0280], [37.5250, 126.9300], [37.6050, 127.0700], [37.4800, 126.8800]],
  sidney: [[-33.8700, 151.2070], [-33.8900, 151.2750], [-33.8150, 151.0000], [-33.9300, 151.1500]],
};

// İstanbul semtleri (karada, gerçek mahallelere yakın)
const IST: Record<string, [number, number]> = {
  'ist-merkez': [41.0600, 28.9870], // Şişli
  'ist-sahil': [40.9800, 28.8560], // Ataköy
  'ist-yeni': [41.0930, 28.8020], // Başakşehir
  'ist-sanayi': [41.0700, 28.7700], // İkitelli
  'ist-uni': [41.1060, 29.0210], // Maslak
  'ist-eski': [41.0110, 28.9560], // Fatih
  'ist-orman': [41.0350, 29.1800], // Çekmeköy
  'ist-aks': [41.0230, 29.1150], // Ümraniye
};

export function districtAnchor(districtId: string): [number, number] | null {
  if (IST[districtId]) return IST[districtId];
  const d = DISTRICTS.find((x) => x.id === districtId);
  if (!d) return null;
  const prov = PROVINCES.find((p) => p.cityId === d.cityId);
  if (prov) {
    // il merkezi çevresinde 2–4 km aralıklı semt noktaları
    const OFF: [number, number][] = [[0, 0], [0.024, 0.03], [-0.03, -0.022], [0.022, -0.036], [-0.026, 0.034], [0.04, 0.004]];
    const i = DISTRICTS.filter((x) => x.cityId === d.cityId).indexOf(d);
    const o = OFF[i] ?? [0, 0];
    return [prov.lat + o[0], prov.lon + o[1]];
  }
  const list = CITY_ANCHORS[d.cityId];
  if (!list) return null;
  const order = ['merkez', 'sahil', 'yeni', 'sanayi'];
  const i = order.indexOf(d.type);
  return list[i >= 0 ? i : 0];
}

/** Şehir merkezi (haritanın açılış noktası): semt noktalarının ortalaması. */
export function cityCenter(cityId: string): [number, number] | null {
  const pts = DISTRICTS.filter((d) => d.cityId === cityId).map((d) => districtAnchor(d.id)).filter(Boolean) as [number, number][];
  if (!pts.length) { // hazır semti olmayan (türetilen) ülke: ülkenin etiket noktası
    const k = COUNTRY[CITIES.find((c) => c.id === cityId)?.countryCode ?? ''];
    return k ? [k.lat, k.lon] : null;
  }
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
}

const M_PER_DEG_LAT = 111_320;
/**
 * Parselin gerçek ölçülü çokgeni: semt noktası etrafında 4 sütun × 3 satır ada; parseller arası 14 m yol.
 * Parsel numarası (…-01 … -12) satır/sütunu belirler. Döndürür: [enlem, boylam] köşeleri.
 */
export function parcelPolygon(p: { id: string; district_id: string; frontage_m: number | string; depth_m: number | string }): [number, number][] | null {
  const a = districtAnchor(p.district_id);
  if (!a) return null;
  const n = Number(p.id.slice(-2)) - 1;
  const row = Math.floor(n / 4), col = n % 4;
  const CELL_W = 52, CELL_D = 48, STREET = 14; // metre
  const totalW = 4 * CELL_W + 3 * STREET, totalD = 3 * CELL_D + 2 * STREET;
  const w = Math.min(CELL_W - 4, Number(p.frontage_m)), d = Math.min(CELL_D - 4, Number(p.depth_m));
  const cx = -totalW / 2 + col * (CELL_W + STREET) + CELL_W / 2;
  const cy = totalD / 2 - row * (CELL_D + STREET) - CELL_D / 2;
  const mLon = M_PER_DEG_LAT * Math.cos((a[0] * Math.PI) / 180);
  const pt = (x: number, y: number): [number, number] => [a[0] + y / M_PER_DEG_LAT, a[1] + x / mLon];
  return [pt(cx - w / 2, cy + d / 2), pt(cx + w / 2, cy + d / 2), pt(cx + w / 2, cy - d / 2), pt(cx - w / 2, cy - d / 2)];
}
