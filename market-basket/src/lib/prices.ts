import { ITEMS, MARKETS } from '../data/catalog';
import type { PriceEntry } from '../data/types';

export type MarketPrice = {
  marketId: string;
  latest: PriceEntry;
  previous?: PriceEntry;
};

export type ItemSummary = {
  itemId: string;
  avg: number;
  prevAvg: number | null;
  changePct: number | null;
  min: MarketPrice | null;
  markets: MarketPrice[];
  registrations: number;
};

/** 시장·품목별 최신가와 직전가 (entries 는 최신순 정렬 가정) */
export function latestByMarket(entries: PriceEntry[], itemId: string, marketIds?: string[]): MarketPrice[] {
  const map = new Map<string, MarketPrice>();
  for (const e of entries) {
    if (e.itemId !== itemId) continue;
    if (marketIds && !marketIds.includes(e.marketId)) continue;
    const cur = map.get(e.marketId);
    if (!cur) map.set(e.marketId, { marketId: e.marketId, latest: e });
    else if (!cur.previous) cur.previous = e;
  }
  return [...map.values()].sort((a, b) => a.latest.price - b.latest.price);
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

export function summarizeItem(entries: PriceEntry[], itemId: string, marketIds?: string[]): ItemSummary {
  const markets = latestByMarket(entries, itemId, marketIds);
  const a = avg(markets.map((m) => m.latest.price));
  const prevs = markets.map((m) => m.previous?.price ?? m.latest.price);
  const hasPrev = markets.some((m) => m.previous);
  const p = hasPrev ? avg(prevs) : null;
  return {
    itemId,
    avg: Math.round(a / 10) * 10,
    prevAvg: p,
    changePct: p ? ((a - p) / p) * 100 : null,
    min: markets[0] ?? null,
    markets,
    registrations: entries.filter((e) => e.itemId === itemId && (!marketIds || marketIds.includes(e.marketId))).length,
  };
}

/** 인기 품목 = 최근 등록이 많은 순 */
export function popularItems(entries: PriceEntry[], marketIds?: string[]): ItemSummary[] {
  return ITEMS.map((i) => summarizeItem(entries, i.id, marketIds))
    .filter((s) => s.markets.length > 0)
    .sort((a, b) => b.registrations - a.registrations);
}

export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

export function timeAgo(ms: number) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return '방금 전';
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  return `${Math.floor(s / 86400)}일 전`;
}

export const ALL_MARKET_IDS = MARKETS.map((m) => m.id);
