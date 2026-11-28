import { ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

export const C = {
  bg: '#F7F5F0',
  card: '#FFFFFF',
  text: '#1C1B19',
  sub: '#6B675E',
  line: '#E7E2D8',
  primary: '#1F8A5B',
  primarySoft: '#E3F3EA',
  accent: '#F08A24',
  up: '#D93A3A', // 국내 관례: 상승 = 빨강
  down: '#2F6FEB', // 하락 = 파랑
};

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: !!active }}>
      <Text style={[s.chipText, active && s.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Button({ title, onPress, disabled, variant = 'primary' }: { title: string; onPress: () => void; disabled?: boolean; variant?: 'primary' | 'ghost' }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, variant === 'ghost' && s.btnGhost, (disabled || pressed) && { opacity: disabled ? 0.4 : 0.8 }]}
    >
      <Text style={[s.btnText, variant === 'ghost' && { color: C.primary }]}>{title}</Text>
    </Pressable>
  );
}

export function Change({ pct, style }: { pct: number | null; style?: TextStyle }) {
  if (pct === null || Math.abs(pct) < 0.05) return <Text style={[s.change, { color: C.sub }, style]}>– 변동 없음</Text>;
  const up = pct > 0;
  return (
    <Text style={[s.change, { color: up ? C.up : C.down }, style]}>
      {up ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}%
    </Text>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionText}>{children}</Text>
      {right}
    </View>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, marginRight: 8 },
  chipOn: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { color: C.text, fontSize: 14, fontWeight: '500' },
  chipTextOn: { color: '#fff' },
  btn: { backgroundColor: C.primary, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnGhost: { backgroundColor: C.primarySoft },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  change: { fontSize: 13, fontWeight: '700' },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 10 },
  sectionText: { fontSize: 17, fontWeight: '800', color: C.text },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.text },
  label: { fontSize: 13, fontWeight: '700', color: C.sub, marginBottom: 6, marginTop: 14 },
});
