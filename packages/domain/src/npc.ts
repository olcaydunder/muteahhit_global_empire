/**
 * NPC (yapay) şirketler: az oyunculu dünyada ihale, mezat ve arsa pazarını canlı tutar.
 * Dürüstlük kuralları: adlarında her zaman "[NPC]" yazar; oyuncularla aynı sunucu kurallarıyla (aynı işlevlerle) işlem yaparlar;
 * oyuncunun teklifini göremezler; ödül, lig ve sohbetlere katılmazlar; mezatta son 90 saniyede teklif vermezler.
 * Nakitleri sistemce sınırlı biçimde desteklenir (taban/tavan); bu destek defterde ayrı kaynakla izlenir.
 */
const TL = (v: number) => Math.round(v * 100);

export type NpcProfile = 'temkinli' | 'agresif' | 'ihaleci' | 'tuccar' | 'arsaci';
export const NPC_TAG = '[NPC]';
export const NPC = {
  defaultCount: 40,
  actEveryMin: [5, 14] as const, // her NPC iki hamle arasında bu kadar gerçek dakika bekler
  batch: 2, // bir turda en çok kaç NPC hamle yapar
  cashFloor: TL(10_000_000), topUpTo: TL(30_000_000), // nakit tabanın altına düşerse (oyun gününde en çok bir kez) desteklenir
  cashCeiling: TL(150_000_000), sweepTo: TL(100_000_000), // tavanı aşan nakit sistemden çekilir (şişme olmasın)
  maxPendingBids: 2, maxActiveContracts: 2, maxActiveAuctions: 3,
  lotBudgetPct: [0.01, 0.04] as const, // tek mal partisine nakdin en çok %4'ü
  goodsStart: [1.1, 1.13] as const, goodsBuyNow: [1.14, 1.18] as const, // taban fiyata göre: dünya satış fiyatının tavanı (1,10) ile ithal fiyatı (1,20) arasında → oyuncuya ithalattan ucuz, ama al-sat arbitrajı yok
  goodsCap: [0.8, 0.96] as const, vehicleCap: [0.8, 0.9] as const, parcelCap: [0.68, 0.82] as const, // oyuncu ilanlarına verecekleri en yüksek teklif (piyasa değerine oran)
  parcelAuctionMaxPrice: TL(8_000_000), maxOwnedParcels: 3,
  landBudgetPct: 0.2, landMarkup: [1.04, 1.18] as const,
  noBidLastSec: 90,
} as const;

/** Hamle ağırlıkları: ihale teklifi, mal al-mezata koy, mezatta teklif ver, arsa al-pazara koy. */
export const NPC_WEIGHTS: Record<NpcProfile, { tender: number; goods: number; bid: number; land: number; bidRange: readonly [number, number] }> = {
  temkinli: { tender: 3, goods: 2, bid: 2, land: 1, bidRange: [0.98, 1.08] },
  agresif: { tender: 3, goods: 2, bid: 4, land: 2, bidRange: [0.86, 0.98] },
  ihaleci: { tender: 7, goods: 1, bid: 1, land: 0, bidRange: [0.9, 1.02] },
  tuccar: { tender: 1, goods: 5, bid: 4, land: 0, bidRange: [0.95, 1.06] },
  arsaci: { tender: 1, goods: 1, bid: 2, land: 5, bidRange: [0.96, 1.07] },
};

const NAMES: [string, NpcProfile][] = [
  ['Karatepe Yapı', 'temkinli'], ['Bozkır İnşaat', 'agresif'], ['Yedigöl Taahhüt', 'ihaleci'], ['Çınaraltı Yapı', 'temkinli'], ['Demirkapı İnşaat', 'ihaleci'],
  ['Akçaağaç Gayrimenkul', 'arsaci'], ['Gökova Yapı', 'agresif'], ['Sarıkaya Taahhüt', 'ihaleci'], ['Ilgaz İnşaat', 'temkinli'], ['Zeytinli Yapı', 'arsaci'],
  ['Kumluca Ticaret', 'tuccar'], ['Aladağ Yapı', 'agresif'], ['Taşköprü İnşaat', 'ihaleci'], ['Yeşilırmak Taahhüt', 'ihaleci'], ['Kızılkaya Yapı', 'temkinli'],
  ['Dereboyu İnşaat', 'agresif'], ['Poyraz Ticaret', 'tuccar'], ['Lodos Yapı', 'temkinli'], ['Karayel İnşaat', 'ihaleci'], ['Meltem Gayrimenkul', 'arsaci'],
  ['Bereket Tarım Ticaret', 'tuccar'], ['Harman Yapı', 'temkinli'], ['Çamlıbel İnşaat', 'agresif'], ['Sütlüce Ticaret', 'tuccar'], ['Uzunyol Ticaret', 'tuccar'],
  ['Ağaçlı Yapı', 'arsaci'], ['Tuna Taahhüt', 'ihaleci'], ['Kıyıköy İnşaat', 'temkinli'], ['Yaylacık Yapı', 'arsaci'], ['Gediz Yapı', 'agresif'],
  ['Menderes İnşaat', 'ihaleci'], ['Fırtına Taahhüt', 'agresif'], ['Derebağ Ticaret', 'tuccar'], ['Kuzeyyıldızı Yapı', 'temkinli'], ['Altınova Gayrimenkul', 'arsaci'],
  ['Sarmaşık Yapı', 'temkinli'], ['Kervan Ticaret', 'tuccar'], ['Dorukkent İnşaat', 'ihaleci'], ['Ovacık Tarım Ticaret', 'tuccar'], ['Yakamoz Yapı', 'agresif'],
];
const COLORS = ['#5b8def', '#3ccf8e', '#e7a84a', '#f16b70', '#a78bfa', '#2dd4bf', '#f472b6', '#94a3b8'];

export interface NpcDef { n: number; name: string; shortName: string; username: string; email: string; profile: NpcProfile; color: string; reputation: number; delivered: number }
export const NPC_COMPANIES: NpcDef[] = NAMES.map(([name, profile], i) => ({
  n: i + 1, name: `${NPC_TAG} ${name}`, shortName: name.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü]/g, '').slice(0, 4).toUpperCase(),
  username: `npc_${String(i + 1).padStart(2, '0')}`, email: `npc-${String(i + 1).padStart(2, '0')}@npc.invalid`,
  profile, color: COLORS[i % COLORS.length],
  reputation: 50 + (i % 5) * 5, delivered: i % 5, // kuruluş geçmişi (bazı ihaleler deneyim ister)
}));
/** Oyuncu şirket adlarında NPC etiketi kullanılamaz. */
export const looksLikeNpcName = (name: string) => /\bnpc\b/i.test(name) || /\[\s*n\s*p\s*c/i.test(name);
