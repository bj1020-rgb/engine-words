import { createDemoRepository } from './demoRepository';
import { createFirebaseRepository, readFirebaseConfig } from './firebaseRepository';
import type { Repository } from './types';

let repo: Repository | null = null;

/** Firebase 환경변수가 있으면 Firebase, 없으면 데모 저장소 사용 */
export function getRepository(): Repository {
  if (!repo) {
    const cfg = readFirebaseConfig();
    repo = cfg ? createFirebaseRepository(cfg) : createDemoRepository();
  }
  return repo;
}

export * from './types';
export * from './catalog';
