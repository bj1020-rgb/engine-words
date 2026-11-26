import type { Item, Market } from './types';

export const MARKETS: Market[] = [
  { id: 'mangwon', name: '망원시장', district: '마포구' },
  { id: 'tongin', name: '통인시장', district: '종로구' },
  { id: 'gwangjang', name: '광장시장', district: '종로구' },
  { id: 'namdaemun', name: '남대문시장', district: '중구' },
  { id: 'gyeongdong', name: '경동시장', district: '동대문구' },
];

export const ITEMS: Item[] = [
  { id: 'cabbage', name: '배추', unit: '1포기', emoji: '🥬', category: '채소' },
  { id: 'radish', name: '무', unit: '1개', emoji: '🥕', category: '채소' },
  { id: 'greenonion', name: '대파', unit: '1단', emoji: '🌿', category: '채소' },
  { id: 'onion', name: '양파', unit: '1.5kg', emoji: '🧅', category: '채소' },
  { id: 'potato', name: '감자', unit: '1kg', emoji: '🥔', category: '채소' },
  { id: 'apple', name: '사과', unit: '1kg', emoji: '🍎', category: '과일' },
  { id: 'egg', name: '계란', unit: '30구', emoji: '🥚', category: '축산' },
  { id: 'pork', name: '삼겹살', unit: '600g', emoji: '🥓', category: '축산' },
  { id: 'mackerel', name: '고등어', unit: '1손', emoji: '🐟', category: '수산' },
  { id: 'tofu', name: '두부', unit: '1모', emoji: '🧈', category: '가공' },
];

export const BASE_PRICES: Record<string, number> = {
  cabbage: 4200,
  radish: 2300,
  greenonion: 3000,
  onion: 5500,
  potato: 4800,
  apple: 9800,
  egg: 7200,
  pork: 16500,
  mackerel: 8000,
  tofu: 1800,
};

export const marketById = (id: string) => MARKETS.find((m) => m.id === id);
export const itemById = (id: string) => ITEMS.find((i) => i.id === id);
