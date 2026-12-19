export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const BEST_TIME_KEY = 'tidebreaker.best.v1';

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadBestTime(storage: StorageLike | null = defaultStorage()): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(BEST_TIME_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function saveBestTime(time: number, storage: StorageLike | null = defaultStorage()): void {
  if (!storage || !Number.isFinite(time) || time <= 0) return;
  try {
    const current = loadBestTime(storage);
    if (current === null || time < current) {
      storage.setItem(BEST_TIME_KEY, String(time));
    }
  } catch {
    // Storage can fail in private mode. The race still works without a saved best time.
  }
}
