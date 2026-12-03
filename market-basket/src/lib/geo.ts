/** 위치 관련 순수 함수 (외부 의존성 없음 — node:test 로 테스트) */

export type Coords = { latitude: number; longitude: number };
type Place = { id: string; lat: number; lng: number };

/** 두 지점 사이 직선거리(m), 하버사인 공식 */
export function distanceMeters(a: Coords, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.latitude);
  const dLng = rad(b.lng - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 850m, 1.2km, 12km */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)}m`;
  if (m < 10_000) return `${(m / 1000).toFixed(1)}km`;
  return `${Math.round(m / 1000)}km`;
}

/** 가까운 순 정렬 (위치가 없으면 원래 순서 유지) */
export function sortByDistance<T extends Place>(places: T[], here: Coords | null): T[] {
  if (!here) return [...places];
  return [...places].sort((a, b) => distanceMeters(here, a) - distanceMeters(here, b));
}

export const NEARBY_RADIUS_M = 5_000;
export const NEARBY_MIN = 2;

/**
 * "내 주변" 시장: 반경 5km 이내. 그런 시장이 2곳 미만이면 가장 가까운 3곳.
 */
export function nearbyIds<T extends Place>(places: T[], here: Coords): string[] {
  const sorted = sortByDistance(places, here);
  const inRadius = sorted.filter((p) => distanceMeters(here, p) <= NEARBY_RADIUS_M);
  return (inRadius.length >= NEARBY_MIN ? inRadius : sorted.slice(0, 3)).map((p) => p.id);
}
