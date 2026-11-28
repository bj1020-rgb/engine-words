import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, Card, Change, Chip, SectionTitle } from '../../components/ui';
import { LocationBar } from '../../components/LocationBar';
import { itemById, marketById } from '../../data';
import { NEARBY, useApp } from '../../lib/AppState';
import { formatDistance } from '../../lib/geo';
import { popularItems, timeAgo, won } from '../../lib/prices';

export default function Home() {
  const { prices, loading, favorites, selectedMarket, setSelectedMarket, repo, location, sortedMarkets, nearbyMarketIds, distanceTo } = useApp();
  const isNearby = selectedMarket === NEARBY && nearbyMarketIds.length > 0;
  const single = selectedMarket && !isNearby && selectedMarket !== NEARBY ? selectedMarket : null;
  const marketIds = isNearby ? nearbyMarketIds : single ? [single] : undefined;
  const list = useMemo(() => popularItems(prices, marketIds), [prices, single, isNearby, nearbyMarketIds]);
  const ups = list.filter((x) => (x.changePct ?? 0) > 0.05).length;
  const downs = list.filter((x) => (x.changePct ?? 0) < -0.05).length;
  const lastUpdate = prices[0]?.createdAt;

  const dist = (id: string) => {
    const d = distanceTo(id);
    return d === null ? '' : ` · ${formatDistance(d)}`;
  };
  const scopeLabel = isNearby ? `내 주변 시장 ${nearbyMarketIds.length}곳` : single ? marketById(single)?.name : '우리동네 전체 시장';

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={C.primary} />;

  return (
    <FlatList
      data={list}
      keyExtractor={(x) => x.itemId}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      ListHeaderComponent={
        <View>
          {repo.mode === 'demo' && (
            <Text style={st.demo}>데모 모드 · 예시 데이터가 실시간으로 갱신됩니다</Text>
          )}
          <LocationBar />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            <Chip label="전체 시장" active={!selectedMarket} onPress={() => setSelectedMarket(null)} />
            {location.status === 'on' && <Chip label="📍 내 주변" active={isNearby} onPress={() => setSelectedMarket(NEARBY)} />}
            {sortedMarkets.map((m) => (
              <Chip
                key={m.id}
                label={`${favorites.markets.includes(m.id) ? '★ ' : ''}${m.name}${dist(m.id)}`}
                active={single === m.id}
                onPress={() => setSelectedMarket(m.id)}
              />
            ))}
          </ScrollView>

          <Card style={{ backgroundColor: C.primary, borderColor: C.primary }}>
            <Text style={st.heroSub}>{scopeLabel} · 오늘의 시세</Text>
            <View style={st.heroRow}>
              <View style={st.heroCell}>
                <Text style={st.heroNum}>{list.length}</Text>
                <Text style={st.heroLabel}>품목</Text>
              </View>
              <View style={st.heroCell}>
                <Text style={[st.heroNum, { color: '#FFD3D3' }]}>▲ {ups}</Text>
                <Text style={st.heroLabel}>올랐어요</Text>
              </View>
              <View style={st.heroCell}>
                <Text style={[st.heroNum, { color: '#CFE0FF' }]}>▼ {downs}</Text>
                <Text style={st.heroLabel}>내렸어요</Text>
              </View>
            </View>
            {lastUpdate && <Text style={st.heroSub}>마지막 등록 {timeAgo(lastUpdate)}</Text>}
          </Card>

          <SectionTitle>🔥 인기 품목 시세</SectionTitle>
        </View>
      }
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item: sum }) => {
        const it = itemById(sum.itemId)!;
        const min = sum.min;
        return (
          <Pressable onPress={() => router.push(`/item/${sum.itemId}`)}>
            <Card style={st.row}>
              <Text style={st.emoji}>{it.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={st.name}>
                  {it.name} <Text style={st.unit}>{it.unit}</Text>
                </Text>
                {min && !single && (
                  <Text style={st.min}>
                    최저 {marketById(min.marketId)?.name} {won(min.latest.price)}
                    <Text style={st.dist}>{dist(min.marketId)}</Text>
                  </Text>
                )}
                {single && min && <Text style={st.min}>{min.latest.shopName} · {timeAgo(min.latest.createdAt)}</Text>}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={st.price}>{won(sum.avg)}</Text>
                <Change pct={sum.changePct} />
              </View>
            </Card>
          </Pressable>
        );
      }}
      ListEmptyComponent={<Text style={{ color: C.sub, textAlign: 'center', marginTop: 20 }}>아직 등록된 가격이 없어요.</Text>}
    />
  );
}

const st = StyleSheet.create({
  demo: { backgroundColor: '#FFF1DF', color: '#8A4B00', fontSize: 12, padding: 8, borderRadius: 8, marginBottom: 12, textAlign: 'center' },
  heroSub: { color: '#DDF3E7', fontSize: 13 },
  heroRow: { flexDirection: 'row', marginVertical: 14 },
  heroCell: { flex: 1, alignItems: 'center' },
  heroNum: { color: '#fff', fontSize: 24, fontWeight: '800' },
  heroLabel: { color: '#DDF3E7', fontSize: 12, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  emoji: { fontSize: 30 },
  name: { fontSize: 17, fontWeight: '700', color: C.text },
  unit: { fontSize: 13, fontWeight: '400', color: C.sub },
  min: { fontSize: 13, color: C.primary, marginTop: 3 },
  dist: { color: C.sub },
  price: { fontSize: 17, fontWeight: '800', color: C.text, marginBottom: 2 },
});
