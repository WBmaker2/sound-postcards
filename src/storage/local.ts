import { normalizeCollection } from '../domain/collection';
import { normalizeSettings } from '../domain/settings';
import type { Collection, Settings } from '../domain/types';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const STORAGE_KEYS = {
  collection: 'sound-postcards:v1:collection',
  settings: 'sound-postcards:v1:settings',
  packCacheState: 'sound-postcards:v1:packCacheState',
  notes: 'sound-postcards:v1:notes',
} as const;

/** 기본 팩은 기존 키를 그대로 쓰고, 테마 팩은 키 뒤에 팩 ID를 붙여 따로 보관한다. */
export function collectionKey(packId: string, mainPackId: string): string {
  return packId === mainPackId ? STORAGE_KEYS.collection : `${STORAGE_KEYS.collection}:${packId}`;
}

export function loadCollectionAt(
  store: KeyValueStore | null,
  key: string,
  validIds?: Iterable<string>,
): Collection {
  return normalizeCollection(readJson(store, key), validIds);
}

export function saveCollectionAt(store: KeyValueStore | null, key: string, collection: Collection): boolean {
  return writeJson(store, key, collection);
}

export interface PackCacheState {
  savedCount: number;
  complete: boolean;
  updatedAt: number;
}

export function getLocalStorage(): KeyValueStore | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    const probe = '__sound_postcards_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export function readJson(store: KeyValueStore | null, key: string): unknown {
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (raw === null) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeJson(store: KeyValueStore | null, key: string, value: unknown): boolean {
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(store: KeyValueStore | null, key: string): boolean {
  if (!store) return false;
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(store: KeyValueStore | null): Settings {
  return normalizeSettings(readJson(store, STORAGE_KEYS.settings));
}

export function saveSettings(store: KeyValueStore | null, settings: Settings): boolean {
  return writeJson(store, STORAGE_KEYS.settings, normalizeSettings(settings));
}

export function loadCollection(store: KeyValueStore | null, validIds?: Iterable<string>): Collection {
  return normalizeCollection(readJson(store, STORAGE_KEYS.collection), validIds);
}

export function saveCollection(store: KeyValueStore | null, collection: Collection): boolean {
  return writeJson(store, STORAGE_KEYS.collection, collection);
}

export function loadPackCacheState(store: KeyValueStore | null): PackCacheState | null {
  const raw = readJson(store, STORAGE_KEYS.packCacheState);
  if (typeof raw !== 'object' || raw === null) return null;
  const source = raw as Record<string, unknown>;
  const savedCount = typeof source.savedCount === 'number' && Number.isFinite(source.savedCount) ? source.savedCount : 0;
  return {
    savedCount: Math.max(0, Math.round(savedCount)),
    complete: source.complete === true,
    updatedAt: typeof source.updatedAt === 'number' ? source.updatedAt : 0,
  };
}

export function savePackCacheState(store: KeyValueStore | null, state: PackCacheState): boolean {
  return writeJson(store, STORAGE_KEYS.packCacheState, state);
}
