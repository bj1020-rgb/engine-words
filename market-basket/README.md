# 🧺 우리동네 장바구니

전통시장 실시간 가격 정보 공유 앱. 상인에게는 홍보 기회를, 소비자에게는 합리적 소비를.

| 구분 | 기능 | 화면 |
|---|---|---|
| 소비자 | 인기 품목 시세·등락(▲빨강 / ▼파랑), 시장 필터 | `홈` |
| 소비자 | 품목별 시장 가격 비교, 최저가·절약액 | `시장 비교` |
| 소비자 | 품목 상세(시장별 최신가, 최근 등록 내역) | `item/[id]` |
| 판매자 | 휴대폰 본인 인증 → 사진 한 장 + 품목 탭 + 가격 입력으로 등록 | `가격 등록` |
| 공통 | 즐겨 찾는 시장·관심 품목, 가격 변동 푸시 알림 | `관심·알림` |

## 기술 스택

- **앱**: Expo (React Native, TypeScript) + Expo Router — Android / iOS / 웹 동시 지원
- **서버**: Firebase — Firestore(실시간 DB), Auth, Storage(가격표 사진), Cloud Functions(서울 리전)
- **알림**: expo-notifications + Expo Push (서버) / 앱 실행 중에는 로컬 알림

## 바로 실행해 보기 (데모 모드)

Firebase 설정 없이도 예시 데이터로 모든 기능이 동작합니다. 45초마다 다른 상인의 가격 등록이 들어와 실시간 갱신을 확인할 수 있고, 판매자 인증번호는 `123456` 입니다.

```bash
cd market-basket
npm install
npx expo start        # 휴대폰의 Expo Go 앱으로 QR 스캔
npx expo start --web  # 브라우저 미리보기
```

> 푸시 알림과 카메라는 실제 기기에서 확인하세요. Expo Go 에서는 원격 푸시가 제한되므로 `npx eas-cli build --profile development` 로 개발 빌드를 만드는 것을 권장합니다.

## Firebase 연결 (운영 모드)

1. Firebase 프로젝트 생성 → **Firestore**, **Storage**, **Authentication(익명 로그인 사용 설정)** 활성화, Functions 사용을 위해 Blaze 요금제 전환
2. `.env.example` 을 `.env` 로 복사하고 웹 앱 설정값 입력 → 앱이 자동으로 Firebase 모드로 전환
3. 백엔드 배포
   ```bash
   cd firebase
   npm --prefix functions install
   npx firebase-tools use --add          # 프로젝트 선택
   npx firebase-tools deploy             # 보안 규칙 + 인덱스 + 함수
   ```
4. 푸시 알림: `npx eas-cli init` 으로 EAS 프로젝트를 연결하면(`app.json` 의 `extra.eas.projectId`) 기기별 Expo 푸시 토큰이 발급되어 `devices` 컬렉션에 저장됩니다.

### 데이터 구조

| 컬렉션 | 내용 | 권한 |
|---|---|---|
| `prices` | marketId, itemId, price, shopName, sellerId, photoUrl, createdAt | 읽기 공개 / 쓰기는 `seller` 클레임 보유자만 |
| `sellers/{uid}` | 인증된 판매자 프로필 | 본인 읽기, 쓰기는 함수만 |
| `devices/{uid}` | Expo 푸시 토큰, 즐겨찾기 시장·관심 품목 | 본인만 |
| `verifications/{uid}` | 인증번호 해시·만료·시도 횟수 | 클라이언트 접근 불가 |

### 신뢰성 확보 (판매자 본인 인증)

`requestSellerVerification` → `confirmSellerVerification` 함수가 6자리 인증번호(3분 만료, 5회 제한)를 확인한 뒤 계정에 `seller: true` 커스텀 클레임을 부여합니다. 보안 규칙이 이 클레임을 검사하므로 인증하지 않은 사용자는 가격을 등록할 수 없습니다.

⚠️ `firebase/functions/src/index.ts` 의 `sendSms()` 는 현재 로그만 남깁니다. 출시 전 국내 문자 발송 서비스(NCP SENS, 솔라피 등) 또는 PASS 휴대폰 본인확인(PortOne 등)으로 교체해야 합니다.

### 가격 변동 알림

`onPriceCreated` 함수가 새 가격이 직전 가격과 다르면, 해당 품목을 관심 등록했거나 해당 시장을 즐겨 찾는 기기에 푸시를 보냅니다. 앱이 켜져 있는 동안에는 실시간 구독으로 로컬 알림도 표시합니다.

## 폴더 구조

```
src/
  app/                 화면 (Expo Router)
    (tabs)/index.tsx   홈 – 인기 품목 시세
    (tabs)/compare.tsx 시장 비교
    (tabs)/sell.tsx    판매자 인증 + 가격 등록
    (tabs)/watch.tsx   관심 시장·품목, 알림 설정
    item/[id].tsx      품목 상세
  data/                저장소 인터페이스, 데모/Firebase 구현, 시장·품목 목록
  lib/                 앱 상태, 시세 계산, 알림
firebase/              보안 규칙, 인덱스, Cloud Functions
```

시장·품목 목록은 `src/data/catalog.ts` 에서 수정합니다.

## 다음 단계 제안

- 가격표 사진 OCR(예: Google Cloud Vision)로 가격 자동 입력
- 위치 기반 "주변 시장" 정렬 (expo-location)
- 신고/검수 기능, 판매자 가게 프로필 페이지
