// 실행: npm test  (node --test, 외부 의존성 없음)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePriceTag } from './parse.ts';

const ITEMS = [
  { id: 'cabbage', name: '배추', aliases: ['배추', '통배추', '절임배추'] },
  { id: 'radish', name: '무', aliases: ['무', '무우'] },
  { id: 'greenonion', name: '대파', aliases: ['대파', '흙대파'] },
  { id: 'onion', name: '양파', aliases: ['양파'] },
  { id: 'apple', name: '사과', aliases: ['사과', '부사', '홍로'] },
  { id: 'egg', name: '계란', aliases: ['계란', '달걀', '특란', '왕란', '대란'] },
  { id: 'pork', name: '삼겹살', aliases: ['삼겹살', '삼겹', '오겹살'] },
  { id: 'tofu', name: '두부', aliases: ['두부', '손두부'] },
];
const BASE = { cabbage: 4200, radish: 2300, greenonion: 3000, onion: 5500, apple: 9800, egg: 7200, pork: 16500, tofu: 1800 };

const parse = (t: string) => parsePriceTag(t, ITEMS, BASE);
const pairs = (t: string) => Object.fromEntries(parse(t).matches.map((m) => [m.itemId, m.price]));

test('한 줄 가격표', () => {
  assert.deepEqual(pairs('국내산 배추 1포기 3,500원'), { cabbage: 3500 });
});

test('품목명과 가격이 다른 줄', () => {
  assert.deepEqual(pairs('해남 절임배추\n1포기\n4,300원'), { cabbage: 4300 });
});

test('수량·규격 숫자는 가격으로 보지 않음', () => {
  assert.deepEqual(pairs('특란 30구\n7,200원'), { egg: 7200 });
  assert.deepEqual(pairs('국내산 삼겹살 600g 16,800원'), { pork: 16800 });
  assert.deepEqual(pairs('양파 1.5kg 5500원'), { onion: 5500 });
});

test('여러 품목이 적힌 가격판', () => {
  assert.deepEqual(pairs('오늘의 시세\n배추 3,800\n무 2,000원\n대파 1단 2,900원\n두부 1,800원'), {
    cabbage: 3800,
    radish: 2000,
    greenonion: 2900,
    tofu: 1800,
  });
});

test('한 줄에 여러 품목', () => {
  assert.deepEqual(pairs('배추 3500원 무 1500원'), { cabbage: 3500, radish: 1500 });
});

test('만/천 단위 표기', () => {
  assert.deepEqual(pairs('홍로 사과 1kg 1만2천원'), { apple: 12000 });
  assert.deepEqual(pairs('삼겹살 2만원'), { pork: 20000 });
  assert.deepEqual(pairs('대파 3천원'), { greenonion: 3000 });
});

test('정가 대신 할인가 선택', () => {
  assert.deepEqual(pairs('사과 1kg\n정가 12,000원\n할인가 9,900원'), { apple: 9900 });
});

test('OCR 오인식 교정 (O→0, 글자 사이 공백, 윈→원)', () => {
  assert.deepEqual(pairs('배 추 1포기 4,3OO윈'), { cabbage: 4300 });
  assert.deepEqual(pairs('두부 l,8OO원'), {}); // 첫 자리 l 은 숫자 사이가 아니므로 교정하지 않음 → 800원은 비현실적
  assert.deepEqual(pairs('두부 1,8OO원'), { tofu: 1800 });
});

test('전화번호·날짜는 무시', () => {
  assert.deepEqual(pairs('망원청과 010-1234-5678\n11/27 배추 3,900원'), { cabbage: 3900 });
});

test('한 글자 품목(무)은 다른 단어 속에서 오인하지 않음', () => {
  assert.deepEqual(pairs('무료 배달\n배추 4,000원'), { cabbage: 4000 });
  assert.deepEqual(pairs('무농약 양파 5,000원'), { onion: 5000 });
  assert.deepEqual(pairs('제주무 2,500원'), { radish: 2500 });
});

test('품목을 못 찾으면 가격 후보만', () => {
  const r = parse('특가!\n3,500원');
  assert.deepEqual(r.matches, []);
  assert.deepEqual(r.prices, [3500]);
});

test('품목이 하나면 떨어진 위치의 가격도 연결', () => {
  assert.deepEqual(pairs('★ 국내산 ★\n감자 아님 계란\n\n신선 보장\n\n\n\n6,900원'), { egg: 6900 });
});

test('터무니없는 가격은 제외', () => {
  assert.deepEqual(pairs('두부 180,000원'), {});
});
