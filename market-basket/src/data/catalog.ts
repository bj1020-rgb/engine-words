import type { Item, Market } from './types';

export const MARKETS: Market[] = [
  { id: 'mangwon', name: '망원시장', district: '마포구', lat: 37.5560, lng: 126.9065 },
  { id: 'tongin', name: '통인시장', district: '종로구', lat: 37.5810, lng: 126.9700 },
  { id: 'gwangjang', name: '광장시장', district: '종로구', lat: 37.5700, lng: 126.9996 },
  { id: 'namdaemun', name: '남대문시장', district: '중구', lat: 37.5592, lng: 126.9773 },
  { id: 'gyeongdong', name: '경동시장', district: '동대문구', lat: 37.5797, lng: 127.0395 },
];

export const ITEMS: Item[] = [
  { id: 'cabbage', name: '배추', unit: '1포기', emoji: '🥬', aliases: ['배추', '통배추', '절임배추'], category: '채소' },
  { id: 'radish', name: '무', unit: '1개', emoji: '🥕', aliases: ['무', '무우'], category: '채소' },
  { id: 'greenonion', name: '대파', unit: '1단', emoji: '🌿', aliases: ['대파', '흙대파'], category: '채소' },
  { id: 'onion', name: '양파', unit: '1.5kg', emoji: '🧅', aliases: ['양파'], category: '채소' },
  { id: 'potato', name: '감자', unit: '1kg', emoji: '🥔', aliases: ['감자', '수미감자'], category: '채소' },
  { id: 'apple', name: '사과', unit: '1kg', emoji: '🍎', aliases: ['사과', '부사', '홍로', '시나노', '아오리'], category: '과일' },
  { id: 'egg', name: '계란', unit: '30구', emoji: '🥚', aliases: ['계란', '달걀', '특란', '왕란', '대란'], category: '축산' },
  { id: 'pork', name: '삼겹살', unit: '600g', emoji: '🥓', aliases: ['삼겹살', '삼겹', '오겹살'], category: '축산' },
  { id: 'mackerel', name: '고등어', unit: '1손', emoji: '🐟', aliases: ['고등어'], category: '수산' },
  { id: 'tofu', name: '두부', unit: '1모', emoji: '🧈', aliases: ['두부', '손두부'], category: '가공' },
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
