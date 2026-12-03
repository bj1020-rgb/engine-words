import type { OcrImage, Repository } from '../../data/types';

export { OcrUnavailableError } from './recognize';

type TesseractWorker = { recognize(image: string): Promise<{ data: { text: string } }> };
let worker: Promise<TesseractWorker> | null = null;

/** 웹: 서버 OCR 이 있으면 사용, 없으면 브라우저에서 Tesseract(한국어) 로 인식 */
export async function recognizeImage(repo: Repository, image: OcrImage): Promise<string> {
  if (repo.recognizeText) return repo.recognizeText(image);
  if (!worker) {
    worker = import('tesseract.js').then(({ createWorker }) => createWorker(['kor', 'eng']));
    worker.catch(() => (worker = null));
  }
  const { data } = await (await worker).recognize(image.uri);
  return data.text;
}
