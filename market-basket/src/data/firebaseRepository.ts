import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import type { PriceEntry, Repository, Seller, VerifyRequest } from './types';

export type FirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

/** EXPO_PUBLIC_FIREBASE_* 환경변수가 모두 있으면 설정을 반환 */
export function readFirebaseConfig(): FirebaseConfig | null {
  const cfg = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
  return Object.values(cfg).every(Boolean) ? (cfg as FirebaseConfig) : null;
}

/** 최근 7일치 가격만 실시간 구독 */
const WINDOW_MS = 7 * 86_400_000;

export function createFirebaseRepository(config: FirebaseConfig): Repository {
  const app = getApps()[0] ?? initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  const functions = getFunctions(app, 'asia-northeast3');

  const ensureUser = async () => auth.currentUser ?? (await signInAnonymously(auth)).user;

  return {
    mode: 'firebase',

    subscribePrices(cb) {
      const q = query(
        collection(db, 'prices'),
        where('createdAt', '>=', Timestamp.fromMillis(Date.now() - WINDOW_MS)),
        orderBy('createdAt', 'desc'),
        limit(2000),
      );
      return onSnapshot(q, (snap) => {
        cb(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              marketId: v.marketId,
              itemId: v.itemId,
              price: v.price,
              shopName: v.shopName,
              sellerId: v.sellerId,
              photoUrl: v.photoUrl ?? null,
              // serverTimestamp 반영 전(로컬 쓰기 직후)에는 null 이므로 현재 시각으로 대체
              createdAt: v.createdAt?.toMillis?.() ?? Date.now(),
            } satisfies PriceEntry;
          }),
        );
      });
    },

    async addPrice(seller, input) {
      const user = await ensureUser();
      let photoUrl: string | null = null;
      if (input.photoUri) {
        const blob = await (await fetch(input.photoUri)).blob();
        const r = ref(storage, `price-photos/${user.uid}/${Date.now()}.jpg`);
        await uploadBytes(r, blob, { contentType: 'image/jpeg' });
        photoUrl = await getDownloadURL(r);
      }
      // 보안 규칙에서 seller 커스텀 클레임을 확인하므로 미인증 사용자는 쓰기 불가
      await addDoc(collection(db, 'prices'), {
        marketId: input.marketId,
        itemId: input.itemId,
        price: input.price,
        shopName: input.shopName,
        sellerId: user.uid,
        sellerName: seller.name,
        photoUrl,
        createdAt: serverTimestamp(),
      });
    },

    async requestVerification(req: VerifyRequest) {
      await ensureUser();
      await httpsCallable(functions, 'requestSellerVerification')(req);
    },

    async confirmVerification(req, code): Promise<Seller> {
      const user = await ensureUser();
      await httpsCallable(functions, 'confirmSellerVerification')({ ...req, code });
      // 서버가 부여한 seller 클레임을 토큰에 반영
      await user.getIdToken(true);
      return { uid: user.uid, ...req, verified: true };
    },

    async recognizeText(image) {
      await ensureUser();
      if (!image.base64) throw new Error('이미지 데이터를 읽지 못했습니다. 사진을 다시 선택해 주세요.');
      const res = await httpsCallable<{ imageBase64: string }, { text: string }>(functions, 'ocrPriceTag')({ imageBase64: image.base64 });
      return res.data.text;
    },

    async saveDevice(token, favorites) {
      const user = await ensureUser();
      await setDoc(
        doc(db, 'devices', user.uid),
        { expoPushToken: token, favoriteMarkets: favorites.markets, favoriteItems: favorites.items, updatedAt: serverTimestamp() },
        { merge: true },
      );
    },
  };
}
