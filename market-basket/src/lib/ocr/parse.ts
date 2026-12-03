/**
 * 가격표 OCR 결과(자유 텍스트)에서 품목과 가격을 찾아내는 파서.
 * OCR 엔진(Cloud Vision / Tesseract)과 무관하게 동작하며 외부 의존성이 없습니다.
 */

export type OcrCatalogItem = { id: string; name: string; aliases?: string[] };

export type OcrMatch = {
  itemId: string;
  price: number;
  /** 근거가 된 원문 */
  source: string;
  score: number;
};

export type OcrParseResult = {
  text: string;
  /** 품목과 가격이 짝지어진 결과 (한 사진에 여러 품목 가능) */
  matches: OcrMatch[];
  /** 품목과 상관없이 읽힌 가격 후보 (점수 높은 순) */
  prices: number[];
};

type Candidate = { value: number; score: number; index: number };
type Occurrence = { itemId: string; start: number; end: number };

/** 숫자 바로 뒤에 오면 가격이 아니라 수량/규격인 단위 */
const QTY_UNIT = /^\s*(kg|㎏|g|그램|구|개|포기|단|손|모|망|근|봉|팩|마리|알|입|%|박스|box|cm|ml|l|리터|키로|인분|줄|통|판|kg당)/i;
const DISCOUNT_BEFORE = /(할인|특가|판매가|오늘|행사|균일)\s*[:：]?\s*$/;
const LIST_BEFORE = /(정가|원가|소비자가|시중가)\s*[:：]?\s*$/;
/** 한 글자 품목명 앞에 붙어도 되는 수식어 */
const SINGLE_PREFIX = ['제주', '월동', '국산', '국내산', '햇', '왕', '알'];

/** OCR 에서 흔한 숫자 오인식 교정 */
export function normalizeOcrText(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => {
      // "3OO" 처럼 연속된 오인식도 고치도록 바뀌지 않을 때까지 반복
      let prev;
      do {
        prev = line;
        line = line.replace(/(?<=\d[,.]?)[OoD](?=[\d,.OoD]|원|윈|$|\s)/g, '0');
      } while (line !== prev);
      return line
        .replace(/(?<=\d)[lI|](?=\d)/g, '1')
        .replace(/(\d)\s*([,.])\s*(\d{3})(?!\d)/g, '$1$2$3') // "4 , 300" → "4,300"
        .replace(/(\d)\s*윈/g, '$1원');
    })
    .join('\n');
}

/** 전화번호·날짜·시간처럼 가격이 아닌 숫자 덩어리 제거 */
function maskNonPrices(s: string) {
  return s
    .replace(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g, (m) => ' '.repeat(m.length))
    .replace(/\d{1,4}\s*[/:]\s*\d{1,2}(\s*[/:]\s*\d{1,4})?/g, (m) => ' '.repeat(m.length));
}

/** 문자열 일부(offset 부터)에서 가격 후보 추출 */
function priceCandidates(line: string, from = 0, to = line.length, base?: number): Candidate[] {
  const seg = maskNonPrices(line.slice(from, to));
  const out: Candidate[] = [];

  const push = (value: number, index: number, bonus: number) => {
    if (value < 100 || value > 1_000_000) return;
    let score = bonus;
    if (value % 100 === 0) score += 1;
    if (base) score += value >= base / 3 && value <= base * 3 ? 2 : -6;
    const before = seg.slice(Math.max(0, index - 8), index);
    if (DISCOUNT_BEFORE.test(before)) score += 2;
    if (LIST_BEFORE.test(before)) score -= 2;
    out.push({ value, score, index: from + index });
  };

  // "1만 2천원", "2만원", "1만5000원"
  const covered: [number, number][] = [];
  for (const m of seg.matchAll(/(\d+)\s*만\s*(?:(\d+)\s*천)?\s*(\d{1,4})?\s*(원)?/g)) {
    const v = Number(m[1]) * 10000 + Number(m[2] ?? 0) * 1000 + Number(m[3] ?? 0);
    push(v, m.index!, m[4] ? 3 : 2);
    covered.push([m.index!, m.index! + m[0].length]);
  }
  // "3천원", "3천5백원"
  for (const m of seg.matchAll(/(\d+)\s*천\s*(?:(\d)\s*백)?\s*(원)?/g)) {
    if (covered.some(([a, b]) => m.index! >= a && m.index! < b)) continue;
    push(Number(m[1]) * 1000 + Number(m[2] ?? 0) * 100, m.index!, m[3] ? 3 : 1);
    covered.push([m.index!, m.index! + m[0].length]);
  }
  // "4,300원", "₩4300", "4300"
  for (const m of seg.matchAll(/(₩|\\)?\s*(?<![\d.,])(\d{1,3}(?:[,.]\d{3})+|\d+)(?![\d]|[.,]\d)\s*(원)?/g)) {
    const numStart = m.index! + m[0].indexOf(m[2]);
    if (covered.some(([a, b]) => numStart >= a && numStart < b)) continue;
    const after = seg.slice(numStart + m[2].length);
    if (!m[3] && QTY_UNIT.test(after)) continue;
    if (/^\s*(만|천)/.test(after)) continue;
    const value = Number(m[2].replace(/[.,]/g, ''));
    const hasSep = /[,.]/.test(m[2]);
    if (!m[3] && !m[1] && !hasSep && value % 10 !== 0) continue;
    push(value, numStart, (m[3] || m[1] ? 3 : 0) + (hasSep ? 1 : 0));
  }
  return out;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 한 줄에서 품목명 위치 찾기 (OCR 이 글자 사이에 넣는 공백 허용) */
function findItems(line: string, items: OcrCatalogItem[]): Occurrence[] {
  const found: Occurrence[] = [];
  for (const it of items) {
    const names = [...new Set([it.name, ...(it.aliases ?? [])])].sort((a, b) => b.length - a.length);
    for (const name of names) {
      const pattern = [...name].map(escapeRe).join('\\s*');
      const re =
        name.length === 1
          ? new RegExp(`(?:^|(?<=[^가-힣])|(?<=${SINGLE_PREFIX.join('|')}))${pattern}(?:우)?(?=[^가-힣]|$)`, 'g')
          : new RegExp(pattern, 'g');
      for (const m of line.matchAll(re)) {
        found.push({ itemId: it.id, start: m.index!, end: m.index! + m[0].length });
      }
    }
  }
  // 겹치는 결과는 앞선·긴 것 우선
  found.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const out: Occurrence[] = [];
  for (const o of found) {
    const last = out[out.length - 1];
    if (last && o.start < last.end) continue;
    out.push(o);
  }
  return out;
}

const best = (cs: Candidate[]) => cs.reduce<Candidate | null>((b, c) => (!b || c.score > b.score || (c.score === b.score && c.index > b.index) ? c : b), null);

export function parsePriceTag(raw: string, items: OcrCatalogItem[], basePrices: Record<string, number> = {}): OcrParseResult {
  const text = normalizeOcrText(raw);
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const occByLine = lines.map((l) => findItems(l, items));
  const byItem = new Map<string, OcrMatch>();

  lines.forEach((line, li) => {
    const occs = occByLine[li];
    occs.forEach((o, oi) => {
      const base = basePrices[o.itemId];
      const segEnd = occs[oi + 1]?.start ?? line.length;
      let cands = priceCandidates(line, o.end, segEnd, base);
      let source = line.slice(o.start, segEnd).trim();
      // 같은 줄에 가격이 없으면 다음 줄들(다른 품목이 나오기 전까지)에서 찾기
      if (!cands.length && oi === occs.length - 1) {
        for (let k = li + 1; k < Math.min(lines.length, li + 4); k++) {
          const stop = occByLine[k][0]?.start ?? lines[k].length;
          cands = cands.concat(priceCandidates(lines[k], 0, stop, base));
          if (stop < lines[k].length) break;
        }
        source = lines.slice(li, li + 4).join(' ');
      }
      const b = best(cands);
      if (!b || b.score < 1) return;
      const prev = byItem.get(o.itemId);
      if (!prev || b.score > prev.score) byItem.set(o.itemId, { itemId: o.itemId, price: b.value, source, score: b.score });
    });
  });

  // 품목이 하나만 보이면 문서 전체에서 가장 그럴듯한 가격을 사용
  const allOcc = occByLine.flat();
  const distinct = [...new Set(allOcc.map((o) => o.itemId))];
  if (distinct.length === 1 && !byItem.size) {
    const id = distinct[0];
    const b = best(lines.flatMap((l) => priceCandidates(l, 0, l.length, basePrices[id])));
    if (b && b.score >= 1) byItem.set(id, { itemId: id, price: b.value, source: text.trim(), score: b.score });
  }

  const all = lines.flatMap((l) => priceCandidates(l)).filter((c) => c.score >= 1).sort((a, b) => b.score - a.score);
  const prices = [...new Set(all.map((c) => c.value))].slice(0, 5);

  return { text, matches: [...byItem.values()], prices };
}

// 내부 함수 테스트용
export const __test = { priceCandidates, findItems };
