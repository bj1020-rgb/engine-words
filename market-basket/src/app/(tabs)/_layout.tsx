import { Tabs } from 'expo-router/tabs';
import { Text } from 'react-native';
import { C } from '../../components/ui';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.sub,
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '800' },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '우리동네 장바구니', tabBarLabel: '홈', tabBarIcon: icon('🏠') }} />
      <Tabs.Screen name="compare" options={{ title: '시장 비교', tabBarIcon: icon('⚖️') }} />
      <Tabs.Screen name="sell" options={{ title: '가격 등록', tabBarIcon: icon('📸') }} />
      <Tabs.Screen name="watch" options={{ title: '관심·알림', tabBarIcon: icon('🔔') }} />
    </Tabs>
  );
}
