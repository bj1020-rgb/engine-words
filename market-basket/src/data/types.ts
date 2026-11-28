export type Market = {
  id: string;
  name: string;
  district: string;
  /** 시장 중심 좌표 (WGS84) */
  lat: number;
  lng: number;
};

export type Item = {
  id: string;
  name: string;
  unit: string;
  emoji: string;
  /** 가격표에 흔히 쓰이는 다른 이름 (OCR 품목 인식용) */
  aliases?: string[];
  category: '채소' | '과일' | '축산' | '수산' | '가공';
};

/** 판매자가 등록한 가격 한 건 (Firestore `prices` 컬렉션의 문서) */
export type PriceEntry = {
  id: string;
  marketId: string;
  itemId: string;
  price: number;
  shopName: string;
  sellerId: string;
  photoUrl?: string | null;
  createdAt: number; // epoch ms
};

/** 본인 인증을 마친 판매자 */
export type Seller = {
  uid: string;
  name: string;
  phone: string;
  shopName: string;
  marketId: string;
  verified: boolean;
};

export type NewPriceInput = {
  marketId: string;
  itemId: string;
  price: number;
  shopName: string;
  photoUri?: string | null;
};

export type VerifyRequest = {
  name: string;
  phone: string;
  shopName: string;
  marketId: string;
};

/**
 * 데이터 계층 인터페이스. 데모(메모리) 구현과 Firebase 구현이 같은 모양을 가집니다.
 */
export interface Repository {
  readonly mode: 'demo' | 'firebase';
  /** 실시간 가격 구독. 변경될 때마다 전체 목록(최근 순)을 콜백으로 전달 */
  subscribePrices(cb: (entries: PriceEntry[]) => void): () => void;
  addPrice(seller: Seller, input: NewPriceInput): Promise<void>;
  /** 1단계: 휴대폰 인증번호 요청 */
  requestVerification(req: VerifyRequest): Promise<void>;
  /** 2단계: 인증번호 확인 → 인증된 판매자 반환 */
  confirmVerification(req: VerifyRequest, code: string): Promise<Seller>;
  /** 가격표 사진의 글자 인식 (서버 OCR). 지원하지 않으면 undefined */
  recognizeText?(image: OcrImage): Promise<string>;
  /** 푸시 토큰과 관심 목록 저장 (서버가 가격 변동 시 푸시 발송에 사용) */
  saveDevice(token: string | null, favorites: { markets: string[]; items: string[] }): Promise<void>;
}

export type OcrImage = { uri: string; base64?: string | null };
