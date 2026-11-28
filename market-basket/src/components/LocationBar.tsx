import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../lib/AppState';
import { C } from './ui';

/** 위치 상태 표시 + 켜기 버튼 (위치가 꺼져 있을 때 "가까운 시장 보기" 유도) */
export function LocationBar({ offLabel = '📍 내 위치로 가까운 시장 보기' }: { offLabel?: string }) {
  const { location, locate, nearbyMarketIds } = useApp();

  if (location.status === 'locating') {
    return (
      <View style={[st.bar, st.neutral]}>
        <ActivityIndicator size="small" color={C.primary} />
        <Text style={st.text}>현재 위치 확인 중…</Text>
      </View>
    );
  }
  if (location.status === 'on') {
    return (
      <Pressable onPress={locate} style={[st.bar, st.neutral]} accessibilityHint="현재 위치를 다시 확인합니다">
        <Text style={st.text}>📍 내 위치 기준 · 가까운 시장 {nearbyMarketIds.length}곳</Text>
        <Text style={st.link}>새로고침</Text>
      </Pressable>
    );
  }
  const failed = location.status === 'denied' || location.status === 'error';
  return (
    <Pressable onPress={locate} style={[st.bar, failed ? st.warn : st.cta]}>
      <Text style={[st.text, { color: failed ? '#8A4B00' : C.primary, fontWeight: '700', flex: 1 }]}>
        {failed ? location.message : offLabel}
      </Text>
      <Text style={[st.link, failed && { color: '#8A4B00' }]}>{failed ? '다시 시도' : '켜기'}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, marginBottom: 12 },
  neutral: { backgroundColor: C.card, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cta: { backgroundColor: C.primarySoft },
  warn: { backgroundColor: '#FFF1DF' },
  text: { fontSize: 13, color: C.text, flexShrink: 1 },
  link: { fontSize: 13, fontWeight: '700', color: C.primary, marginLeft: 'auto' },
});
