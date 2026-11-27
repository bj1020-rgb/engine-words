import { BASE_PRICES, ITEMS } from '../../data/catalog';
import type { OcrImage, PriceEntry, Repository } from '../../data/types';
import { summarizeItem } from '../prices';
import { parsePriceTag, type OcrParseResult } from './parse';
import { recognizeImage } from './recognize';

export { OcrUnavailableError } from './recognize';
export type { OcrMatch, OcrParseResult } from './parse';

/** 현재 시세(없으면 기본 시세)를 기준가로 삼아 비현실적인 숫자를 걸러냄 */
function referencePrices(prices: PriceEntry[]) {
  return Object.fromEntries(ITEMS.map((i) => [i.id, summarizeItem(prices, i.id).avg || BASE_PRICES[i.id]]));
}

/** 가격표 사진 → 품목·가격 */
export async function readPriceTag(repo: Repository, image: OcrImage, prices: PriceEntry[]): Promise<OcrParseResult> {
  const text = await recognizeImage(repo, image);
  return parsePriceTag(text, ITEMS, referencePrices(prices));
}
