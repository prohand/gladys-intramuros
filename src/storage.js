// -----------------------------------------------------------------------------
// Small JSON store under /data, the only writable volume of the container
// (the rootfs is read-only). It remembers which IntraMuros items were already
// seen, so a restart does not fire the scene triggers again for old news.
//
// A storage failure is never fatal: the integration keeps working in memory,
// it only forgets across restarts.
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'storage' });

export const DEFAULT_STATE_FILE = '/data/intramuros-state.json';

/** JSON file storage: `load()` resolves `{}` when there is nothing yet. */
export function createFileStorage(path = DEFAULT_STATE_FILE) {
  return {
    async load() {
      try {
        const parsed = JSON.parse(await readFile(path, 'utf8'));
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (err) {
        if (err.code !== 'ENOENT') {
          logger.warn(`Cannot read ${path}, starting fresh: ${err.message}`);
        }
        return {};
      }
    },
    async save(data) {
      try {
        await mkdir(dirname(path), { recursive: true });
        // Write then rename: a crash mid-write never leaves a truncated file.
        const tmp = `${path}.tmp`;
        await writeFile(tmp, JSON.stringify(data));
        await rename(tmp, path);
      } catch (err) {
        logger.warn(`Cannot write ${path}: ${err.message}`);
      }
    },
  };
}

/** In-memory storage, for the tests. */
export function createMemoryStorage(initial = {}) {
  let data = structuredClone(initial);
  return {
    async load() {
      return structuredClone(data);
    },
    async save(next) {
      data = structuredClone(next);
    },
    peek() {
      return data;
    },
  };
}
