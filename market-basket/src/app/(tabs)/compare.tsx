import { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, Card, Chip, SectionTitle } from '../../components/ui';
import { ITEMS, itemById, marketById } from '../../data';
import { useApp } from '../../lib/AppState';
import { latestByMarket, timeAgo, won } from '../../lib/prices';

export default function Compare() {
  const { prices, favorites } = useApp();
  const [itemId, setItemId] = useState(favorites.items[0] ?? ITEMS[0].id);
  const rows = useMemo(() => latestByMarket(prices, itemId), [prices, itemId]);
  const item = itemById(itemId)!;
  const min = rows[0]?.latest.price ?? 0;
  const max = rows[rows.length - 1]?.latest.price ?? 0;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {ITEMS.map((i) => (
          <Chip key={i.id} label={`${i.emoji} ${i.name}`} active={i.id === itemId} onPress={() => setItemId(i.id)} />
        ))}
      </ScrollView>

      <SectionTitle right={<Text style={{ color: C.sub }}>{item.unit} 기준</Text>}>
        {item.emoji} {item.name} 시장별 가격
      </SectionTitle>

      {rows.length > 1 && (
        <Card style={{ marginBottom: 12, backgroundColor: C.primarySoft, borderColor: C.primarySoft }}>
          <Text style={{ color: C.primary, fontWeight: '700' }}>
            {marketById(rows[0].marketId)?.name}에서 사면 최고가 대비 {won(max - min)} 아껴요
          </Text>
        </Card>
      )}

      {rows.map((r, idx) => {
        const m = marketById(r.marketId)!;
        const ratio = max ? r.latest.price / max : 1;
        const fav = favorites.markets.includes(m.id);
        return (
          <Card key={r.marketId} style={{ marginBottom: 10 }}>
            <View style={st.top}>
              <View style={{ flex: 1 }}>
                <Text style={st.market}>
                  {fav ? '★ ' : ''}
                  {m.name} <Text style={st.dist}>{m.district}</Text>
                </Text>
                <Text style={st.meta}>
                  {r.latest.shopName} · {timeAgo(r.latest.createdAt)}
                </Text>
              </View>
              {idx === 0 && <Text style={st.badge}>최저가</Text>}
              <Text style={[st.price, idx === 0 && { color: C.primary }]}>{won(r.latest.price)}</Text>
            </View>
            <View style={st.track}>
              <View style={[st.bar, { width: `${Math.max(8, ratio * 100)}%`, backgroundColor: idx === 0 ? C.primary : '#C9C3B6' }]} />
            </View>
            {r.latest.photoUrl ? <Image source={{ uri: r.latest.photoUrl }} style={st.photo} /> : null}
          </Card>
        );
      })}
      {rows.length === 0 && <Text style={{ color: C.sub, textAlign: 'center', marginTop: 20 }}>이 품목은 아직 등록된 가격이 없어요.</Text>}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  market: { fontSize: 16, fontWeight: '700', color: C.text },
  dist: { fontSize: 12, fontWeight: '400', color: C.sub },
  meta: { fontSize: 12, color: C.sub, marginTop: 3 },
  badge: { backgroundColor: C.accent, color: '#fff', fontSize: 11, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  price: { fontSize: 18, fontWeight: '800', color: C.text },
  track: { height: 6, backgroundColor: '#F0ECE4', borderRadius: 3, marginTop: 12, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  photo: { width: '100%', height: 140, borderRadius: 10, marginTop: 12 },
});
