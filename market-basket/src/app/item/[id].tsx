import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, Card, Change, SectionTitle } from '../../components/ui';
import { itemById, marketById } from '../../data';
import { useApp } from '../../lib/AppState';
import { summarizeItem, timeAgo, won } from '../../lib/prices';

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { prices, favorites, toggleFavoriteItem } = useApp();
  const item = itemById(id);
  const sum = useMemo(() => summarizeItem(prices, id), [prices, id]);
  const history = useMemo(() => prices.filter((p) => p.itemId === id).slice(0, 20), [prices, id]);

  if (!item) return <Text style={{ padding: 16 }}>알 수 없는 품목입니다.</Text>;
  const fav = favorites.items.includes(item.id);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Stack.Screen options={{ title: `${item.emoji} ${item.name}` }} />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={st.sub}>시장 평균 · {item.unit}</Text>
          <Pressable onPress={() => toggleFavoriteItem(item.id)}>
            <Text style={{ color: fav ? C.accent : C.sub, fontWeight: '700' }}>{fav ? '★ 관심 품목' : '☆ 관심 등록'}</Text>
          </Pressable>
        </View>
        <Text style={st.big}>{won(sum.avg)}</Text>
        <Change pct={sum.changePct} style={{ fontSize: 15 }} />
      </Card>

      <SectionTitle>시장별 최신가</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {sum.markets.map((m, i) => {
          const pct = m.previous ? ((m.latest.price - m.previous.price) / m.previous.price) * 100 : null;
          return (
            <View key={m.marketId} style={[st.row, i > 0 && st.divider]}>
              <Text style={st.name}>{marketById(m.marketId)?.name}</Text>
              <Change pct={pct} style={{ marginRight: 10 }} />
              <Text style={st.price}>{won(m.latest.price)}</Text>
            </View>
          );
        })}
      </Card>

      <SectionTitle>최근 등록 내역</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {history.map((p, i) => (
          <View key={p.id} style={[st.row, i > 0 && st.divider]}>
            <View style={{ flex: 1 }}>
              <Text style={st.name}>
                {marketById(p.marketId)?.name} · {p.shopName}
              </Text>
              <Text style={st.sub}>{timeAgo(p.createdAt)}</Text>
            </View>
            <Text style={st.price}>{won(p.price)}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  sub: { fontSize: 12, color: C.sub, marginTop: 2 },
  big: { fontSize: 32, fontWeight: '800', color: C.text, marginVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  name: { flex: 1, fontSize: 15, fontWeight: '600', color: C.text },
  price: { fontSize: 15, fontWeight: '800', color: C.text },
});
