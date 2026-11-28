import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceMeters, formatDistance, nearbyIds, sortByDistance } from './geo.ts';

const MARKETS = [
  { id: 'mangwon', lat: 37.556, lng: 126.9065 },
  { id: 'tongin', lat: 37.581, lng: 126.97 },
  { id: 'gwangjang', lat: 37.57, lng: 126.9996 },
  { id: 'namdaemun', lat: 37.5592, lng: 126.9773 },
  { id: 'gyeongdong', lat: 37.5797, lng: 127.0395 },
];
const HAPJEONG = { latitude: 37.5495, longitude: 126.9139 }; // 합정역
const JONGNO3 = { latitude: 37.5704, longitude: 126.9921 }; // 종로3가역
const BUSAN = { latitude: 35.1796, longitude: 129.0756 };

test('거리 계산: 서울시청–광화문 약 1km', () => {
  const d = distanceMeters({ latitude: 37.5663, longitude: 126.9779 }, { lat: 37.5759, lng: 126.9769 });
  assert.ok(d > 1000 && d < 1150, String(d));
});

test('거리 표기', () => {
  assert.equal(formatDistance(3), '10m');
  assert.equal(formatDistance(847), '850m');
  assert.equal(formatDistance(1234), '1.2km');
  assert.equal(formatDistance(12_600), '13km');
});

test('가까운 순 정렬', () => {
  assert.deepEqual(sortByDistance(MARKETS, HAPJEONG).map((m) => m.id).slice(0, 2), ['mangwon', 'namdaemun']);
  assert.deepEqual(sortByDistance(MARKETS, JONGNO3)[0].id, 'gwangjang');
  assert.deepEqual(sortByDistance(MARKETS, null).map((m) => m.id), MARKETS.map((m) => m.id));
});

test('내 주변: 반경 5km 이내', () => {
  assert.deepEqual(nearbyIds(MARKETS, JONGNO3), ['gwangjang', 'namdaemun', 'tongin', 'gyeongdong']);
});

test('내 주변: 반경 안에 시장이 부족하면 가까운 3곳', () => {
  assert.deepEqual(nearbyIds(MARKETS, HAPJEONG), ['mangwon', 'namdaemun', 'tongin']);
  assert.equal(nearbyIds(MARKETS, BUSAN).length, 3);
});
