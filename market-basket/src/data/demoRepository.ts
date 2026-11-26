import { BASE_PRICES, ITEMS, MARKETS } from './catalog';
import type { NewPriceInput, PriceEntry, Repository, Seller, VerifyRequest } from './types';

/** 데모 모드 인증번호 */
export const DEMO_CODE = '123456';

const SHOPS = ['청과상회', '알뜰상회', '형제상회', '대박상회', '싱싱마트'];

/** 시드 고정 난수 — 실행할 때마다 같은 데모 데이터 */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function seed(): PriceEntry[] {
  const rand = rng(20261126);
  const now = Date.now();
  const out: PriceEntry[] = [];
  let n = 0;
  MARKETS.forEach((m, mi) => {
    ITEMS.forEach((it) => {
      // 시장마다 등록 빈도가 다르도록 일부 조합은 건너뜀
      if (rand() < 0.15) return;
      const base = BASE_PRICES[it.id] * (0.88 + rand() * 0.24);
      const days = 3 + Math.floor(rand() * 3);
      for (let d = days; d >= 0; d--) {
        const drift = 1 + (rand() - 0.5) * 0.14;
        const price = Math.round((base * drift) / 100) * 100;
        out.push({
          id: `seed-${n++}`,
          marketId: m.id,
          itemId: it.id,
          price,
          shopName: SHOPS[(mi + d) % SHOPS.length],
          sellerId: `seed-seller-${mi}`,
          photoUrl: null,
          createdAt: now - d * 86_400_000 - Math.floor(rand() * 6) * 3_600_000,
        });
      }
    });
  });
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Firebase 설정 없이 바로 실행해 볼 수 있는 메모리 기반 저장소.
 * 실시간 DB와 동일하게 구독자에게 변경을 즉시 전달합니다.
 */
export function createDemoRepository(): Repository {
  let entries = seed();
  const listeners = new Set<(e: PriceEntry[]) => void>();
  const emit = () => listeners.forEach((l) => l(entries));
  let pending: VerifyRequest | null = null;

  // 다른 판매자들이 실시간으로 등록하는 상황을 흉내 냄 (45초마다 1건)
  const rand = rng(Date.now() % 100000);
  setInterval(() => {
    const m = MARKETS[Math.floor(rand() * MARKETS.length)];
    const it = ITEMS[Math.floor(rand() * ITEMS.length)];
    const last = entries.find((e) => e.marketId === m.id && e.itemId === it.id);
    const basis = last?.price ?? BASE_PRICES[it.id];
    const price = Math.max(100, Math.round((basis * (1 + (rand() - 0.5) * 0.12)) / 100) * 100);
    entries = [
      {
        id: `live-${Date.now()}`,
        marketId: m.id,
        itemId: it.id,
        price,
        shopName: SHOPS[Math.floor(rand() * SHOPS.length)],
        sellerId: 'demo-other',
        photoUrl: null,
        createdAt: Date.now(),
      },
      ...entries,
    ];
    emit();
  }, 45_000);

  return {
    mode: 'demo',
    subscribePrices(cb) {
      listeners.add(cb);
      cb(entries);
      return () => listeners.delete(cb);
    },
    async addPrice(seller: Seller, input: NewPriceInput) {
      if (!seller.verified) throw new Error('본인 인증이 필요합니다.');
      entries = [
        {
          id: `me-${Date.now()}`,
          marketId: input.marketId,
          itemId: input.itemId,
          price: input.price,
          shopName: input.shopName,
          sellerId: seller.uid,
          photoUrl: input.photoUri ?? null,
          createdAt: Date.now(),
        },
        ...entries,
      ];
      emit();
    },
    async requestVerification(req) {
      pending = req;
    },
    async confirmVerification(req, code) {
      if (!pending || pending.phone !== req.phone) throw new Error('인증번호를 먼저 요청해 주세요.');
      if (code !== DEMO_CODE) throw new Error('인증번호가 올바르지 않습니다.');
      pending = null;
      return { uid: `demo-${req.phone}`, ...req, verified: true };
    },
    async saveDevice() {
      /* 데모 모드에서는 서버 푸시 대신 앱 내 로컬 알림만 사용 */
    },
  };
}
