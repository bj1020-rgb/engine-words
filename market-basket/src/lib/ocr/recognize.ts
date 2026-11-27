import type { OcrImage, Repository } from '../../data/types';

export class OcrUnavailableError extends Error {
  constructor() {
    super('사진 자동 인식은 Firebase(Cloud Vision) 연결 후 사용할 수 있어요. 가격을 직접 입력해 주세요.');
  }
}

/** 네이티브(Android/iOS): 서버 OCR(Cloud Vision) 사용 */
export async function recognizeImage(repo: Repository, image: OcrImage): Promise<string> {
  if (repo.recognizeText) return repo.recognizeText(image);
  throw new OcrUnavailableError();
}
