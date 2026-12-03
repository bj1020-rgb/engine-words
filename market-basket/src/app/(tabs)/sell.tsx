import * as ImagePicker from 'expo-image-picker';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, C, Card, Chip, s as ui, SectionTitle } from '../../components/ui';
import { ITEMS, itemById, MARKETS, marketById } from '../../data';
import { DEMO_CODE } from '../../data/demoRepository';
import { useApp } from '../../lib/AppState';
import { OcrUnavailableError, readPriceTag, type OcrParseResult } from '../../lib/ocr';
import { timeAgo, won } from '../../lib/prices';

function notify(msg: string) {
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert('알림', msg);
}

/** 판매자 본인 인증 (휴대폰 번호 + 인증번호) */
function VerifyForm() {
  const { repo, setSeller, sortedMarkets, location } = useApp();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [shopName, setShopName] = useState('');
  // 위치가 켜져 있으면 가장 가까운 시장을 기본 선택
  const [marketId, setMarketId] = useState((location.status === 'on' ? sortedMarkets[0] : MARKETS[0]).id);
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
          {sortedMarkets.map((m) => (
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

type OcrState =
  | { status: 'idle' }
  | { status: 'reading' }
  | { status: 'done'; result: OcrParseResult }
  | { status: 'error'; message: string };

export default function Sell() {
  const { seller, setSeller, repo, prices } = useApp();
  const [photo, setPhoto] = useState<string | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [ocr, setOcr] = useState<OcrState>({ status: 'idle' });
  const [autoFilled, setAutoFilled] = useState(false);
  const ocrRun = useRef(0);

  const myRecent = useMemo(() => (seller ? prices.filter((p) => p.sellerId === seller.uid).slice(0, 5) : []), [prices, seller]);
  // 같은 시장의 직전 가격을 기본값으로 제안
  const lastHere = useMemo(
    () => (seller && itemId ? prices.find((p) => p.marketId === seller.marketId && p.itemId === itemId) : undefined),
    [prices, seller, itemId],
  );

  if (!seller) return <VerifyForm />;

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, allowsEditing: true, base64: true };
    if (camera && Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return notify('카메라 권한이 필요합니다.');
    }
    const res = camera && Platform.OS !== 'web' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled) return;
    const asset = res.assets[0];
    setPhoto(asset.uri);
    runOcr({ uri: asset.uri, base64: asset.base64 });
  };

  /** 사진에서 품목·가격을 읽어 입력칸을 자동으로 채움 */
  const runOcr = async (image: { uri: string; base64?: string | null }) => {
    const run = ++ocrRun.current;
    setOcr({ status: 'reading' });
    setAutoFilled(false);
    try {
      const result = await readPriceTag(repo, image, prices);
      if (run !== ocrRun.current) return; // 그 사이 다른 사진을 고른 경우
      setOcr({ status: 'done', result });
      const first = result.matches[0];
      if (first) {
        setItemId(first.itemId);
        setPrice(String(first.price));
        setAutoFilled(true);
      } else if (result.prices.length === 1) {
        setPrice(String(result.prices[0]));
        setAutoFilled(true);
      }
    } catch (e) {
      if (run !== ocrRun.current) return;
      setOcr({ status: 'error', message: e instanceof OcrUnavailableError ? e.message : '사진에서 글자를 읽지 못했어요. 가격을 직접 입력해 주세요.' });
    }
  };

  const clearPhoto = () => {
    ocrRun.current++;
    setPhoto(null);
    setOcr({ status: 'idle' });
    setAutoFilled(false);
  };

  /** 사진 한 장에서 찾은 여러 품목을 한 번에 등록 */
  const submitAll = async () => {
    if (ocr.status !== 'done') return;
    setBusy(true);
    try {
      for (const m of ocr.result.matches) {
        await repo.addPrice(seller, { marketId: seller.marketId, itemId: m.itemId, price: m.price, shopName: seller.shopName, photoUri: photo });
      }
      notify(`${ocr.result.matches.length}개 품목 가격을 등록했어요.`);
      clearPhoto();
      setItemId(null);
      setPrice('');
    } catch (e) {
      notify(e instanceof Error ? e.message : '등록에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const chooseItem = (id: string) => {
    setItemId(id);
    setAutoFilled(false);
    const ocrHit = ocr.status === 'done' ? ocr.result.matches.find((m) => m.itemId === id) : undefined;
    if (ocrHit) return setPrice(String(ocrHit.price));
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
      clearPhoto();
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
              <Text style={st.photoSub}>품목과 가격을 자동으로 읽어 드려요 (선택 사항)</Text>
            </View>
          )}
        </Pressable>
        <View style={st.photoLinks}>
          <Pressable onPress={() => pick(false)}>
            <Text style={st.galleryLink}>앨범에서 선택</Text>
          </Pressable>
          {photo && (
            <Pressable onPress={clearPhoto}>
              <Text style={[st.galleryLink, { color: C.sub }]}>사진 지우기</Text>
            </Pressable>
          )}
        </View>

        {ocr.status === 'reading' && (
          <Card style={st.ocrCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ActivityIndicator color={C.primary} />
              <Text style={st.ocrTitle}>가격표 읽는 중…</Text>
            </View>
          </Card>
        )}
        {ocr.status === 'error' && (
          <Card style={st.ocrCard}>
            <Text style={st.ocrMsg}>{ocr.message}</Text>
          </Card>
        )}
        {ocr.status === 'done' && (
          <Card style={st.ocrCard}>
            {ocr.result.matches.length > 0 ? (
              <>
                <Text style={st.ocrTitle}>📄 사진에서 {ocr.result.matches.length}개 품목을 읽었어요</Text>
                {ocr.result.matches.map((m) => {
                  const it = itemById(m.itemId)!;
                  const on = itemId === m.itemId;
                  return (
                    <Pressable key={m.itemId} onPress={() => chooseItem(m.itemId)} style={[st.ocrRow, on && st.ocrRowOn]}>
                      <Text style={st.ocrItem}>
                        {it.emoji} {it.name} <Text style={st.ocrUnit}>{it.unit}</Text>
                      </Text>
                      <Text style={st.ocrPrice}>{won(m.price)}</Text>
                    </Pressable>
                  );
                })}
                {ocr.result.matches.length > 1 && (
                  <View style={{ marginTop: 10 }}>
                    <Button title={`읽은 ${ocr.result.matches.length}개 한 번에 등록`} variant="ghost" disabled={busy} onPress={submitAll} />
                  </View>
                )}
              </>
            ) : ocr.result.prices.length > 0 ? (
              <>
                <Text style={st.ocrTitle}>품목은 찾지 못했어요. 아래에서 품목을 골라 주세요.</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
                  {ocr.result.prices.map((p) => (
                    <Chip key={p} label={won(p)} active={priceNum === p} onPress={() => setPrice(String(p))} />
                  ))}
                </View>
              </>
            ) : (
              <Text style={st.ocrMsg}>사진에서 가격을 찾지 못했어요. 직접 입력해 주세요.</Text>
            )}
          </Card>
        )}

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
        {autoFilled && <Text style={[st.hint, { color: C.primary }]}>📄 사진에서 자동 입력했어요. 맞는지 확인 후 등록해 주세요.</Text>}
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
  photoLinks: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
  ocrCard: { marginTop: 14, borderColor: C.primary, backgroundColor: '#FBFFFD' },
  ocrTitle: { fontSize: 15, fontWeight: '700', color: C.text },
  ocrMsg: { fontSize: 14, color: C.sub, lineHeight: 20 },
  ocrRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 10, borderRadius: 10, marginTop: 6, backgroundColor: C.bg },
  ocrRowOn: { backgroundColor: C.primarySoft },
  ocrItem: { fontSize: 15, fontWeight: '700', color: C.text },
  ocrUnit: { fontSize: 12, fontWeight: '400', color: C.sub },
  ocrPrice: { fontSize: 16, fontWeight: '800', color: C.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '18%', minWidth: 58, flexGrow: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  cellOn: { borderColor: C.primary, backgroundColor: C.primarySoft },
  cellText: { fontSize: 13, marginTop: 4, color: C.text, fontWeight: '600' },
  steps: { flexDirection: 'row', gap: 8, marginTop: 8 },
  step: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center' },
  stepText: { fontWeight: '700', color: C.text },
  recent: { fontSize: 14, color: C.text, paddingVertical: 6 },
});
