/**
 * Search history cache.
 *
 * The history lives in the local storage of the mini program. The storage adapter is
 * injected so the logic can be unit tested with an in-memory implementation.
 *
 * The list keeps at most SEARCH_HISTORY_LIMIT entries, the newest first, and it can be
 * cleared in one action (AC3).
 */
import { SEARCH_HISTORY_LIMIT, pushSearchHistory } from '../utils/resource-query';

/** The subset of the wx storage API this module needs. */
export interface StorageAdapter {
  get(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** The storage key of the search history. */
export const SEARCH_HISTORY_KEY = 'member-space:resource:search-history';

/** Read the cached history; a damaged record is treated as an empty history. */
export function loadSearchHistory(storage: StorageAdapter): string[] {
  const raw = storage.get(SEARCH_HISTORY_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is string => typeof item === 'string')
      .slice(0, SEARCH_HISTORY_LIMIT);
  } catch {
    return [];
  }
}

/** Write the history back to the cache. */
export function saveSearchHistory(storage: StorageAdapter, history: string[]): string[] {
  const capped = history.slice(0, SEARCH_HISTORY_LIMIT);
  storage.set(SEARCH_HISTORY_KEY, JSON.stringify(capped));
  return capped;
}

/** Append one keyword to the cached history (newest first, capped, de-duplicated). */
export function appendSearchHistory(storage: StorageAdapter, history: string[], keyword: string): string[] {
  return saveSearchHistory(storage, pushSearchHistory(history, keyword));
}

/** Clear the cached history in one action. */
export function clearStoredSearchHistory(storage: StorageAdapter): string[] {
  storage.remove(SEARCH_HISTORY_KEY);
  return [];
}

/** An in-memory storage adapter, used by the tests and by the simulator demo. */
export function createMemoryStorage(initial: Record<string, string> = {}): StorageAdapter {
  const map: Record<string, string> = Object.assign({}, initial);
  return {
    get(key: string): string | undefined {
      return map[key];
    },
    set(key: string, value: string): void {
      map[key] = value;
    },
    remove(key: string): void {
      delete map[key];
    },
  };
}
