import * as Location from 'expo-location';
import type { Coords } from './geo';

export class LocationDeniedError extends Error {
  constructor() {
    super('위치 권한이 없어요. 설정에서 위치 접근을 허용해 주세요.');
  }
}

const timeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('위치를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.')), ms))]);

/**
 * 현재 위치 (시장 단위 정렬이므로 대략적인 정확도로 충분).
 * @param prompt false 면 권한을 새로 묻지 않음 (앱 시작 시 조용히 갱신할 때)
 */
export async function getCurrentCoords(prompt = true): Promise<Coords> {
  let perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted && prompt && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new LocationDeniedError();

  const recent = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000, requiredAccuracy: 1000 }).catch(() => null);
  if (recent) return { latitude: recent.coords.latitude, longitude: recent.coords.longitude };
  const pos = await timeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 15_000);
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
}
