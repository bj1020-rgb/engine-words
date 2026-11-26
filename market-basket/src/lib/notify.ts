import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/** 알림 권한 요청 후 Expo 푸시 토큰 반환 (실기기 + EAS projectId 가 있을 때만 토큰 발급) */
export async function registerForPush(): Promise<{ granted: boolean; token: string | null }> {
  if (!supported) return { granted: false, token: null };
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('price', {
      name: '가격 변동 알림',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return { granted: false, token: null };

  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!Device.isDevice || !projectId) return { granted: true, token: null };
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { granted: true, token: data };
  } catch {
    return { granted: true, token: null };
  }
}

/** 앱 실행 중 실시간 변동을 즉시 알려 주는 로컬 알림 */
export async function notifyLocal(title: string, body: string) {
  if (!supported) return;
  await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
}
