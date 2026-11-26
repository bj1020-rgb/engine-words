import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { C, Card, SectionTitle } from '../../components/ui';
import { ITEMS, MARKETS } from '../../data';
import { useApp } from '../../lib/AppState';

function Row({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={st.row} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
      <View style={{ flex: 1 }}>
        <Text style={st.label}>{label}</Text>
        {sub ? <Text style={st.sub}>{sub}</Text> : null}
      </View>
      <Text style={[st.star, { color: on ? C.accent : '#D3CDBF' }]}>{on ? '★' : '☆'}</Text>
    </Pressable>
  );
}

export default function Watch() {
  const { favorites, toggleFavoriteItem, toggleFavoriteMarket, notificationsOn, setNotificationsOn } = useApp();

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Card style={st.notif}>
        <View style={{ flex: 1 }}>
          <Text style={st.notifTitle}>가격 변동 푸시 알림</Text>
          <Text style={st.sub}>
            {Platform.OS === 'web' ? '웹 미리보기에서는 알림이 지원되지 않아요.' : '즐겨 찾는 시장·관심 품목의 가격이 바뀌면 알려드려요.'}
          </Text>
        </View>
        <Switch
          value={notificationsOn}
          onValueChange={async (v) => {
            const ok = await setNotificationsOn(v);
            if (v && !ok && Platform.OS !== 'web') alert('설정에서 알림 권한을 허용해 주세요.');
          }}
          trackColor={{ true: C.primary }}
        />
      </Card>

      <SectionTitle right={<Text style={st.count}>{favorites.markets.length}곳</Text>}>즐겨 찾는 시장</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {MARKETS.map((m, i) => (
          <View key={m.id} style={i > 0 && st.divider}>
            <Row label={m.name} sub={m.district} on={favorites.markets.includes(m.id)} onPress={() => toggleFavoriteMarket(m.id)} />
          </View>
        ))}
      </Card>

      <SectionTitle right={<Text style={st.count}>{favorites.items.length}개</Text>}>관심 품목</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {ITEMS.map((it, i) => (
          <View key={it.id} style={i > 0 && st.divider}>
            <Row label={`${it.emoji} ${it.name}`} sub={it.unit} on={favorites.items.includes(it.id)} onPress={() => toggleFavoriteItem(it.id)} />
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  notif: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  notifTitle: { fontSize: 16, fontWeight: '800', color: C.text },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  label: { fontSize: 16, fontWeight: '600', color: C.text },
  sub: { fontSize: 12, color: C.sub, marginTop: 2 },
  star: { fontSize: 24 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  count: { color: C.sub },
});
