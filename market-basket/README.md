# 🧺 우리동네 장바구니

전통시장 실시간 가격 정보 공유 앱. 상인에게는 홍보 기회를, 소비자에게는 합리적 소비를.

| 구분 | 기능 | 화면 |
|---|---|---|
| 소비자 | 인기 품목 시세·등락(▲빨강 / ▼파랑), 시장 필터 | `홈` |
| 소비자 | 품목별 시장 가격 비교, 최저가·절약액 | `시장 비교` |
| 소비자 | 품목 상세(시장별 최신가, 최근 등록 내역) | `item/[id]` |
| 판매자 | 휴대폰 본인 인증 → 사진 한 장 + 품목 탭 + 가격 입력으로 등록 | `가격 등록` |
| 판매자 | **가격표 사진 OCR**: 사진에서 품목·가격 자동 입력, 시세판이면 여러 품목 한 번에 등록 | `가격 등록` |
| 공통 | 즐겨 찾는 시장·관심 품목, 가격 변동 푸시 알림 | `관심·알림` |
| 소비자 | **위치 기반 주변 시장**: 가까운 순 정렬, 거리 표시, `📍 내 주변` 시세, 거리순 비교 | 전 화면 |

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

## 가격표 사진 OCR 자동 입력

사진을 찍거나 고르면 글자를 읽어 품목과 가격을 자동으로 채웁니다. 판매자는 결과를 확인만 하고 등록하면 됩니다.

- **여러 품목**: "오늘의 시세" 같은 가격판은 품목별로 짝지어 보여 주고, `읽은 N개 한 번에 등록` 버튼으로 일괄 등록
- **가격 인식 규칙** (`src/lib/ocr/parse.ts`): `4,300원`·`₩4300`·`1만2천원`·`3천원` 표기, 다음 줄에 적힌 가격, `정가` 대신 `할인가` 우선, 수량(`30구`, `600g`, `1.5kg`)·전화번호·날짜 제외, 현재 시세의 1/3~3배를 벗어난 숫자 제외, OCR 오인식(`O`→`0`, `윈`→`원`, 글자 사이 공백) 교정
- **품목 인식**: 품목명 + 별칭(`특란`→계란, `홍로`→사과 등, `src/data/catalog.ts` 의 `aliases`). 한 글자 품목(`무`)은 `무료`·`무농약` 같은 단어 속에서는 무시

| 환경 | OCR 엔진 |
|---|---|
| Firebase 연결 (Android·iOS·웹) | **Google Cloud Vision** — `ocrPriceTag` 함수. 본인 인증된 판매자만 호출 가능(비용 관리). Google Cloud 콘솔에서 *Cloud Vision API* 를 사용 설정하세요 (월 1,000건 무료, 이후 1,000건당 약 1.5달러) |
| 데모 모드 · 웹 | 브라우저 내 **Tesseract.js** (한국어). 처음 사용할 때 언어 데이터(~2MB)를 내려받음 |
| 데모 모드 · 휴대폰 | 사용 불가 안내 후 직접 입력 (Firebase 연결 시 사용 가능) |

테스트: `npm test` (OCR 파서, 거리 계산)

## 위치 기반 주변 시장

홈의 `📍 내 위치로 가까운 시장 보기` 또는 `관심·알림` 탭의 `내 위치 사용` 스위치로 켭니다.

- **홈**: 시장 칩이 가까운 순으로 정렬되고 거리가 표시됩니다. `📍 내 주변` 칩을 누르면 주변 시장만의 시세·등락과 최저가 시장 거리를 보여 줍니다.
- **시장 비교**: `가격순 / 거리순` 정렬. 전체 최저가가 멀리 있으면 `내 주변 최저가`를 함께 안내합니다.
- **관심·알림**, **판매자 인증**: 시장 목록이 가까운 순으로 정렬되고, 판매자 인증에서는 가장 가까운 시장이 기본으로 선택됩니다.
- **내 주변 기준**: 반경 5km 이내 시장. 반경 안에 2곳 미만이면 가장 가까운 3곳 (`src/lib/geo.ts`).
- **개인정보**: 위치는 기기 안에서 거리 계산에만 쓰고 서버로 보내지 않습니다. 대략적인 위치 권한(사용 중일 때만)만 요청하며, 한 번 켜 두면 다음 실행 때는 권한을 다시 묻지 않고 조용히 갱신합니다.
- 시장 좌표는 `src/data/catalog.ts` 의 `lat`, `lng` 에서 관리합니다.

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
  lib/geo.ts           거리 계산·정렬·내 주변 판정 (테스트: geo.test.ts)
  lib/location.ts      위치 권한·현재 위치 (expo-location)
  lib/ocr/             가격표 OCR (엔진 연결 + 품목·가격 파서와 테스트)
firebase/              보안 규칙, 인덱스, Cloud Functions
```

시장·품목 목록은 `src/data/catalog.ts` 에서 수정합니다.

## 다음 단계 제안

- 신고/검수 기능, 판매자 가게 프로필 페이지
