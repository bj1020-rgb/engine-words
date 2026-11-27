import { createHash, randomInt } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { ImageAnnotatorClient } from '@google-cloud/vision';

initializeApp();
setGlobalOptions({ region: 'asia-northeast3' }); // 서울
const db = getFirestore();

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const CODE_TTL_MS = 3 * 60 * 1000;
const MAX_ATTEMPTS = 5;

type VerifyReq = { name: string; phone: string; shopName: string; marketId: string; code?: string };

function validate(d: VerifyReq) {
  if (!d?.name || d.name.length < 2) throw new HttpsError('invalid-argument', '이름을 확인해 주세요.');
  if (!/^01\d{8,9}$/.test(d.phone ?? '')) throw new HttpsError('invalid-argument', '휴대폰 번호를 확인해 주세요.');
  if (!d.shopName || !d.marketId) throw new HttpsError('invalid-argument', '상호명과 시장을 입력해 주세요.');
}

/**
 * SMS 발송. 실제 서비스에서는 국내 문자 발송 서비스(예: NCP SENS, 알리고, 솔라피)나
 * 휴대폰 본인확인(PASS 등, PortOne 연동) API 로 교체하세요.
 */
async function sendSms(phone: string, text: string) {
  logger.info(`[SMS → ${phone}] ${text}`);
}

/** 1단계: 인증번호 발급 */
export const requestSellerVerification = onCall<VerifyReq>(async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  validate(req.data);
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await db.doc(`verifications/${req.auth.uid}`).set({
    phone: req.data.phone,
    codeHash: hash(code),
    attempts: 0,
    expiresAt: Timestamp.fromMillis(Date.now() + CODE_TTL_MS),
  });
  await sendSms(req.data.phone, `[우리동네 장바구니] 판매자 인증번호 ${code}`);
  return { ok: true };
});

/** 2단계: 인증번호 확인 → seller 커스텀 클레임 부여 */
export const confirmSellerVerification = onCall<VerifyReq>(async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  validate(req.data);
  const uid = req.auth.uid;
  const ref = db.doc(`verifications/${uid}`);
  const snap = await ref.get();
  const v = snap.data();
  if (!v || v.phone !== req.data.phone) throw new HttpsError('failed-precondition', '인증번호를 먼저 요청해 주세요.');
  if (v.expiresAt.toMillis() < Date.now()) throw new HttpsError('deadline-exceeded', '인증번호가 만료되었습니다.');
  if (v.attempts >= MAX_ATTEMPTS) throw new HttpsError('resource-exhausted', '시도 횟수를 초과했습니다. 다시 요청해 주세요.');
  if (v.codeHash !== hash(req.data.code ?? '')) {
    await ref.update({ attempts: FieldValue.increment(1) });
    throw new HttpsError('permission-denied', '인증번호가 올바르지 않습니다.');
  }

  await getAuth().setCustomUserClaims(uid, { seller: true });
  await db.doc(`sellers/${uid}`).set({
    name: req.data.name,
    phone: req.data.phone,
    shopName: req.data.shopName,
    marketId: req.data.marketId,
    verifiedAt: FieldValue.serverTimestamp(),
  });
  await ref.delete();
  return { ok: true };
});

/**
 * 가격표 사진 OCR (Google Cloud Vision, 한국어 힌트).
 * 비용 관리를 위해 본인 인증된 판매자만 호출 가능. 품목·가격 추출은 앱에서 수행합니다.
 */
let vision: ImageAnnotatorClient | null = null;
const MAX_IMAGE_BASE64 = 6 * 1024 * 1024;

export const ocrPriceTag = onCall<{ imageBase64?: string }>({ memory: '512MiB', timeoutSeconds: 30 }, async (req) => {
  if (!req.auth?.token.seller) throw new HttpsError('permission-denied', '본인 인증된 판매자만 사용할 수 있습니다.');
  const b64 = req.data?.imageBase64;
  if (!b64 || typeof b64 !== 'string') throw new HttpsError('invalid-argument', '이미지가 없습니다.');
  if (b64.length > MAX_IMAGE_BASE64) throw new HttpsError('invalid-argument', '이미지가 너무 큽니다.');

  vision ??= new ImageAnnotatorClient();
  const [result] = await vision.documentTextDetection({
    image: { content: b64 },
    imageContext: { languageHints: ['ko', 'en'] },
  });
  return { text: result.fullTextAnnotation?.text ?? '' };
});

/** 가격 등록 시: 해당 시장을 즐겨 찾거나 해당 품목을 관심 등록한 기기에 푸시 발송 */
export const onPriceCreated = onDocumentCreated('prices/{id}', async (event) => {
  const p = event.data?.data();
  if (!p) return;

  // 같은 시장·품목의 직전 가격과 비교해 변동이 있을 때만 알림
  const prev = await db
    .collection('prices')
    .where('marketId', '==', p.marketId)
    .where('itemId', '==', p.itemId)
    .orderBy('createdAt', 'desc')
    .limit(2)
    .get();
  const before = prev.docs.find((d) => d.id !== event.params.id)?.data();
  if (before && before.price === p.price) return;

  const [byItem, byMarket] = await Promise.all([
    db.collection('devices').where('favoriteItems', 'array-contains', p.itemId).get(),
    db.collection('devices').where('favoriteMarkets', 'array-contains', p.marketId).get(),
  ]);
  const tokens = new Set<string>();
  for (const d of [...byItem.docs, ...byMarket.docs]) {
    if (d.id === p.sellerId) continue;
    const t = d.get('expoPushToken');
    if (t) tokens.add(t);
  }
  if (!tokens.size) return;

  const diff = before ? p.price - before.price : 0;
  const arrow = diff > 0 ? `▲${diff.toLocaleString('ko-KR')}원` : diff < 0 ? `▼${(-diff).toLocaleString('ko-KR')}원` : '신규';
  const body = `${p.shopName}: ${p.price.toLocaleString('ko-KR')}원 (${arrow})`;

  // Expo 푸시 서비스는 요청당 최대 100건
  const list = [...tokens];
  for (let i = 0; i < list.length; i += 100) {
    const messages = list.slice(i, i + 100).map((to) => ({
      to,
      title: '관심 품목 가격 변동',
      body,
      channelId: 'price',
      data: { itemId: p.itemId, marketId: p.marketId },
    }));
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    });
    if (!res.ok) logger.error('Expo push 실패', res.status, await res.text());
  }
});
