import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, C, Card, Chip, s as ui, SectionTitle } from '../../components/ui';
import { ITEMS, itemById, MARKETS, marketById } from '../../data';
import { DEMO_CODE } from '../../data/demoRepository';
import { useApp } from '../../lib/AppState';
import { timeAgo, won } from '../../lib/prices';

function notify(msg: string) {
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert('알림', msg);
}

/** 판매자 본인 인증 (휴대폰 번호 + 인증번호) */
function VerifyForm() {
  const { repo, setSeller } = useApp();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [shopName, setShopName] = useState('');
  const [marketId, setMarketId] = useState(MARKETS[0].id);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const req = { name: name.trim(), phone: phone.replace(/\D/g, ''), shopName: shopName.trim(), marketId };
  const formOk = req.name.length >= 2 && /^01\d{8,9}$/.test(req.phone) && req.shopName.length >= 1;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : '오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={st.title}>판매자 본인 인증</Text>
        <Text style={st.desc}>신뢰할 수 있는 가격 정보를 위해 휴대폰 본인 인증을 마친 상인만 가격을 등록할 수 있어요.</Text>

        <Text style={ui.label}>이름</Text>
        <TextInput style={ui.input} value={name} onChangeText={setName} placeholder="홍길동" editable={!sent} />
        <Text style={ui.label}>휴대폰 번호</Text>
        <TextInput style={ui.input} value={phone} onChangeText={setPhone} placeholder="01012345678" keyboardType="phone-pad" editable={!sent} />
        <Text style={ui.label}>상호명</Text>
        <TextInput style={ui.input} value={shopName} onChangeText={setShopName} placeholder="예) 망원청과" editable={!sent} />
        <Text style={ui.label}>소속 시장</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {MARKETS.map((m) => (
            <Chip key={m.id} label={m.name} active={m.id === marketId} onPress={() => !sent && setMarketId(m.id)} />
          ))}
        </ScrollView>

        {!sent ? (
          <View style={{ marginTop: 20 }}>
            <Button title="인증번호 받기" disabled={!formOk || busy} onPress={() => run(async () => { await repo.requestVerification(req); setSent(true); })} />
          </View>
        ) : (
          <>
            <Text style={ui.label}>인증번호 6자리</Text>
            <TextInput style={ui.input} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="000000" />
            {repo.mode === 'demo' && <Text style={st.hint}>데모 모드 인증번호: {DEMO_CODE}</Text>}
            <View style={{ marginTop: 16, gap: 8 }}>
              <Button title="인증 완료" disabled={code.length !== 6 || busy} onPress={() => run(async () => setSeller(await repo.confirmVerification(req, code)))} />
              <Button title="정보 수정" variant="ghost" onPress={() => { setSent(false); setCode(''); }} />
            </View>
          </>
        )}
      </Card>
    </ScrollView>
  );
}

const PRICE_STEPS = [-500, -100, 100, 500];

export default function Sell() {
  const { seller, setSeller, repo, prices } = useApp();
  const [photo, setPhoto] = useState<string | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);

  const myRecent = useMemo(() => (seller ? prices.filter((p) => p.sellerId === seller.uid).slice(0, 5) : []), [prices, seller]);
  // 같은 시장의 직전 가격을 기본값으로 제안
  const lastHere = useMemo(
    () => (seller && itemId ? prices.find((p) => p.marketId === seller.marketId && p.itemId === itemId) : undefined),
    [prices, seller, itemId],
  );

  if (!seller) return <VerifyForm />;

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, allowsEditing: true, aspect: [4, 3] };
    if (camera && Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return notify('카메라 권한이 필요합니다.');
    }
    const res = camera && Platform.OS !== 'web' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled) setPhoto(res.assets[0].uri);
  };

  const chooseItem = (id: string) => {
    setItemId(id);
    const last = prices.find((p) => p.marketId === seller.marketId && p.itemId === id);
    if (last && !price) setPrice(String(last.price));
  };

  const priceNum = Number(price.replace(/\D/g, ''));
  const canSubmit = !!itemId && priceNum >= 10 && !busy;

  const submit = async () => {
    if (!itemId) return;
    setBusy(true);
    try {
      await repo.addPrice(seller, { marketId: seller.marketId, itemId, price: priceNum, shopName: seller.shopName, photoUri: photo });
      notify(`${itemById(itemId)?.name} ${won(priceNum)} 등록 완료! 소비자 화면에 바로 반영됩니다.`);
      setPhoto(null);
      setItemId(null);
      setPrice('');
    } catch (e) {
      notify(e instanceof Error ? e.message : '등록에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={st.sellerRow}>
          <Text style={st.sellerText}>
            ✅ {seller.shopName} · {marketById(seller.marketId)?.name}
          </Text>
          <Pressable onPress={() => setSeller(null)}>
            <Text style={{ color: C.sub, fontSize: 13 }}>로그아웃</Text>
          </Pressable>
        </View>

        <Pressable onPress={() => pick(true)} style={st.photoBox}>
          {photo ? (
            <Image source={{ uri: photo }} style={st.photo} />
          ) : (
            <View style={{ alignItems: 'center' }}>
              <Text style={{ fontSize: 40 }}>📷</Text>
              <Text style={st.photoText}>가격표 사진 한 장 찍기</Text>
              <Text style={st.photoSub}>사진은 선택 사항이에요</Text>
            </View>
          )}
        </Pressable>
        <Pressable onPress={() => pick(false)}>
          <Text style={st.galleryLink}>앨범에서 선택</Text>
        </Pressable>

        <SectionTitle>품목</SectionTitle>
        <View style={st.grid}>
          {ITEMS.map((i) => (
            <Pressable key={i.id} onPress={() => chooseItem(i.id)} style={[st.cell, itemId === i.id && st.cellOn]}>
              <Text style={{ fontSize: 24 }}>{i.emoji}</Text>
              <Text style={[st.cellText, itemId === i.id && { color: C.primary }]}>{i.name}</Text>
            </Pressable>
          ))}
        </View>

        <SectionTitle right={itemId ? <Text style={{ color: C.sub }}>{itemById(itemId)?.unit} 기준</Text> : undefined}>가격</SectionTitle>
        <TextInput
          style={[ui.input, { fontSize: 24, fontWeight: '800', textAlign: 'right' }]}
          value={priceNum ? priceNum.toLocaleString('ko-KR') : ''}
          onChangeText={setPrice}
          keyboardType="number-pad"
          placeholder="0"
        />
        <View style={st.steps}>
          {PRICE_STEPS.map((d) => (
            <Pressable key={d} style={st.step} onPress={() => setPrice(String(Math.max(0, priceNum + d)))}>
              <Text style={st.stepText}>{d > 0 ? `+${d}` : d}</Text>
            </Pressable>
          ))}
        </View>
        {lastHere && <Text style={st.hint}>우리 시장 직전 등록가 {won(lastHere.price)} ({timeAgo(lastHere.createdAt)})</Text>}

        <View style={{ marginTop: 20 }}>
          <Button title={busy ? '등록 중…' : '가격 등록하기'} disabled={!canSubmit} onPress={submit} />
        </View>

        {myRecent.length > 0 && (
          <>
            <SectionTitle>내가 등록한 가격</SectionTitle>
            {myRecent.map((p) => (
              <Text key={p.id} style={st.recent}>
                {itemById(p.itemId)?.emoji} {itemById(p.itemId)?.name} {won(p.price)} · {timeAgo(p.createdAt)}
              </Text>
            ))}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '800', color: C.text },
  desc: { fontSize: 14, color: C.sub, marginTop: 6, lineHeight: 20 },
  hint: { fontSize: 13, color: C.accent, marginTop: 8 },
  sellerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sellerText: { fontSize: 14, fontWeight: '700', color: C.primary },
  photoBox: { height: 190, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: '#CFC8B8', backgroundColor: '#FBFAF6', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  photoText: { fontSize: 16, fontWeight: '700', color: C.text, marginTop: 6 },
  photoSub: { fontSize: 12, color: C.sub, marginTop: 2 },
  galleryLink: { color: C.primary, textAlign: 'center', marginTop: 10, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '18%', minWidth: 58, flexGrow: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  cellOn: { borderColor: C.primary, backgroundColor: C.primarySoft },
  cellText: { fontSize: 13, marginTop: 4, color: C.text, fontWeight: '600' },
  steps: { flexDirection: 'row', gap: 8, marginTop: 8 },
  step: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center' },
  stepText: { fontWeight: '700', color: C.text },
  recent: { fontSize: 14, color: C.text, paddingVertical: 6 },
});
