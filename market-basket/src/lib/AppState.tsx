import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getRepository, itemById, marketById } from '../data';
import type { PriceEntry, Repository, Seller } from '../data/types';
import { notifyLocal, registerForPush } from './notify';
import { won } from './prices';

type Favorites = { markets: string[]; items: string[] };

type AppState = {
  repo: Repository;
  prices: PriceEntry[];
  loading: boolean;
  favorites: Favorites;
  toggleFavoriteMarket: (id: string) => void;
  toggleFavoriteItem: (id: string) => void;
  notificationsOn: boolean;
  setNotificationsOn: (on: boolean) => Promise<boolean>;
  seller: Seller | null;
  setSeller: (s: Seller | null) => void;
  /** 소비자 화면에서 선택한 시장 (null = 전체) */
  selectedMarket: string | null;
  setSelectedMarket: (id: string | null) => void;
};

const Ctx = createContext<AppState | null>(null);
const KEY = 'market-basket/v1';

export function AppProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(getRepository, []);
  const [prices, setPrices] = useState<PriceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState<Favorites>({ markets: ['mangwon'], items: ['cabbage', 'egg'] });
  const [notificationsOn, setNotif] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [selectedMarket, setSelectedMarket] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // 저장된 설정 불러오기
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const s = JSON.parse(raw);
        if (s.favorites) setFavorites(s.favorites);
        if (s.seller) setSeller(s.seller);
        if (s.notificationsOn) setNotif(true);
      })
      .catch(() => {})
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(KEY, JSON.stringify({ favorites, seller, notificationsOn })).catch(() => {});
  }, [favorites, seller, notificationsOn, hydrated]);

  // 서버 푸시 대상 정보(토큰·관심 목록) 동기화
  useEffect(() => {
    if (!hydrated || !notificationsOn) return;
    repo.saveDevice(pushToken, favorites).catch(() => {});
  }, [repo, pushToken, favorites, notificationsOn, hydrated]);

  // 실시간 가격 구독 + 관심 품목 변동 로컬 알림
  const seen = useRef<Set<string> | null>(null);
  const latest = useRef({ favorites, notificationsOn, seller });
  latest.current = { favorites, notificationsOn, seller };

  useEffect(() => {
    return repo.subscribePrices((entries) => {
      setPrices(entries);
      setLoading(false);
      if (!seen.current) {
        seen.current = new Set(entries.map((e) => e.id));
        return;
      }
      const fresh = entries.filter((e) => !seen.current!.has(e.id));
      fresh.forEach((e) => seen.current!.add(e.id));
      const { favorites: f, notificationsOn: on, seller: me } = latest.current;
      if (!on) return;
      for (const e of fresh) {
        if (me && e.sellerId === me.uid) continue;
        const interested = f.items.includes(e.itemId) || f.markets.includes(e.marketId);
        if (!interested) continue;
        const prev = entries.find((x) => x.id !== e.id && x.itemId === e.itemId && x.marketId === e.marketId && x.createdAt <= e.createdAt);
        if (prev && prev.price === e.price) continue;
        const item = itemById(e.itemId);
        const market = marketById(e.marketId);
        const diff = prev ? e.price - prev.price : 0;
        const arrow = diff > 0 ? `▲${won(diff)}` : diff < 0 ? `▼${won(-diff)}` : '신규 등록';
        notifyLocal(`${item?.emoji ?? ''} ${item?.name} 가격 변동`, `${market?.name} ${e.shopName}: ${won(e.price)} (${arrow})`).catch(() => {});
      }
    });
  }, [repo]);

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const setNotificationsOn = useCallback(async (on: boolean) => {
    if (!on) {
      setNotif(false);
      return true;
    }
    const { granted, token } = await registerForPush();
    setNotif(granted);
    setPushToken(token);
    return granted;
  }, []);

  const value: AppState = {
    repo,
    prices,
    loading,
    favorites,
    toggleFavoriteMarket: (id) => setFavorites((f) => ({ ...f, markets: toggle(f.markets, id) })),
    toggleFavoriteItem: (id) => setFavorites((f) => ({ ...f, items: toggle(f.items, id) })),
    notificationsOn,
    setNotificationsOn,
    seller,
    setSeller,
    selectedMarket,
    setSelectedMarket,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider 안에서 사용해야 합니다.');
  return v;
}
