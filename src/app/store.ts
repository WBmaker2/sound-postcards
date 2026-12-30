import { setPlayerVolume } from '../audio/player';
import { stampsPack } from '../data/stamps-pack';
import { addStamp, emptyCollection, regionProgress, totalCollected, type RegionProgress } from '../domain/collection';
import { DEFAULT_SETTINGS, normalizeSettings } from '../domain/settings';
import { sortMySounds } from '../domain/my-sounds';
import type { Collection, MySoundMeta, MySoundRecord, Settings } from '../domain/types';
import { createMySoundsStore, type MySoundsStore } from '../storage/idb';
import {
  getLocalStorage,
  loadCollection,
  loadPackCacheState,
  loadSettings,
  saveCollection,
  savePackCacheState,
  saveSettings,
  type KeyValueStore,
} from '../storage/local';

export interface AppState {
  settings: Settings;
  collection: Collection;
  mySounds: MySoundRecord[];
  idbAvailable: boolean;
  mySoundsLoaded: boolean;
  packCacheCount: number | null;
}

type StoreListener = (state: AppState) => void;

const state: AppState = {
  settings: { ...DEFAULT_SETTINGS },
  collection: emptyCollection(),
  mySounds: [],
  idbAvailable: true,
  mySoundsLoaded: false,
  packCacheCount: null,
};

const listeners = new Set<StoreListener>();
let storage: KeyValueStore | null = null;
let idbStore: MySoundsStore | null = null;
let idbOpenFailed = false;
let mySoundsLoadPromise: Promise<void> | null = null;
let mediaQuery: MediaQueryList | null = null;

function notify(): void {
  for (const listener of listeners) listener(state);
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

export function isReducedMotion(): boolean {
  return document.documentElement.dataset.motion === 'reduce';
}

/** 설정과 시스템의 prefers-reduced-motion을 합쳐 실제 모션 설정을 돌려준다. */
export function effectiveReducedMotion(settings: Settings = state.settings): boolean {
  return settings.reducedMotion || prefersReducedMotion();
}

function applyDocumentSettings(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = state.settings.theme;
  root.dataset.fontSize = state.settings.fontSize;
  root.dataset.motion = effectiveReducedMotion() ? 'reduce' : 'full';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.settings.theme === 'dark' ? '#14181F' : '#F4EDE0');
  setPlayerVolume(state.settings.volume);
}

async function ensureIdbStore(): Promise<MySoundsStore | null> {
  if (idbStore) return idbStore;
  if (idbOpenFailed) return null;
  try {
    idbStore = await createMySoundsStore();
    state.idbAvailable = true;
    return idbStore;
  } catch {
    idbOpenFailed = true;
    state.idbAvailable = false;
    return null;
  }
}

function notifyAfterIdbChange(): void {
  state.mySounds = sortMySounds(state.mySounds);
  notify();
}

export const store = {
  get state(): AppState {
    return state;
  },

  init(): void {
    if (typeof window === 'undefined') return;
    storage = getLocalStorage();
    state.settings = loadSettings(storage);
    state.collection = loadCollection(
      storage,
      stampsPack.stamps.map((stamp) => stamp.id),
    );
    const cached = loadPackCacheState(storage);
    state.packCacheCount = cached ? Math.min(stampsPack.stamps.length, cached.savedCount) : null;
    applyDocumentSettings();

    if (typeof window.matchMedia === 'function') {
      mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = () => {
        applyDocumentSettings();
        notify();
      };
      if (typeof mediaQuery.addEventListener === 'function') mediaQuery.addEventListener('change', onChange);
      else if (typeof mediaQuery.addListener === 'function') mediaQuery.addListener(onChange);
    }
    // 내 우표는 뒤에서 비동기로 읽는다 (IndexedDB를 못 쓰면 안내만 띄우고 앱은 그대로 동작)
    void store.loadMySounds();
  },

  subscribe(listener: StoreListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  // ── 설정 ────────────────────────────────────────────────
  updateSettings(patch: Partial<Settings>): void {
    state.settings = normalizeSettings({ ...state.settings, ...patch });
    saveSettings(storage, state.settings);
    applyDocumentSettings();
    notify();
  },

  resetSettings(): void {
    state.settings = { ...DEFAULT_SETTINGS };
    saveSettings(storage, state.settings);
    applyDocumentSettings();
    notify();
  },

  // ── 우표첩(수집) ─────────────────────────────────────────
  addToCollection(stampId: string, now: number = Date.now()): boolean {
    const before = state.collection.stampIds.length;
    const next = addStamp(state.collection, stampId, now);
    if (next === state.collection || next.stampIds.length === before) return false;
    state.collection = next;
    saveCollection(storage, state.collection);
    notify();
    return true;
  },

  clearCollection(): void {
    state.collection = emptyCollection();
    saveCollection(storage, state.collection);
    notify();
  },

  hasCollected(stampId: string): boolean {
    return state.collection.stampIds.includes(stampId);
  },

  totalCollected(): number {
    return totalCollected(state.collection, stampsPack.stamps);
  },

  regionProgress(): RegionProgress {
    return regionProgress(state.collection, stampsPack.stamps);
  },

  // ── 오프라인 소리 팩 상태 ────────────────────────────────
  setPackCacheCount(count: number | null, complete?: boolean): void {
    state.packCacheCount = count;
    if (count !== null) {
      savePackCacheState(storage, {
        savedCount: count,
        complete: complete ?? count >= stampsPack.stamps.length,
        updatedAt: Date.now(),
      });
    }
    notify();
  },

  // ── 내 우표 (IndexedDB, 기기 전용) ───────────────────────
  loadMySounds(): Promise<void> {
    if (state.mySoundsLoaded) return Promise.resolve();
    if (mySoundsLoadPromise) return mySoundsLoadPromise;
    mySoundsLoadPromise = (async () => {
      const idb = await ensureIdbStore();
      if (idb) {
        try {
          state.mySounds = await idb.list();
        } catch {
          state.mySounds = [];
        }
      }
      state.mySoundsLoaded = true;
      notify();
    })();
    return mySoundsLoadPromise;
  },

  async addMySound(record: MySoundRecord): Promise<void> {
    const idb = await ensureIdbStore();
    if (!idb) throw new Error('IndexedDB를 사용할 수 없어요.');
    await idb.put(record);
    state.mySounds = [...state.mySounds.filter((item) => item.id !== record.id), record];
    notifyAfterIdbChange();
  },

  async updateMySound(meta: MySoundMeta): Promise<MySoundRecord> {
    const idb = await ensureIdbStore();
    if (!idb) throw new Error('IndexedDB를 사용할 수 없어요.');
    const updated = await idb.updateMeta(meta);
    state.mySounds = state.mySounds.map((item) => (item.id === updated.id ? updated : item));
    notifyAfterIdbChange();
    return updated;
  },

  async deleteMySound(id: string): Promise<void> {
    const idb = await ensureIdbStore();
    if (!idb) throw new Error('IndexedDB를 사용할 수 없어요.');
    await idb.delete(id);
    state.mySounds = state.mySounds.filter((item) => item.id !== id);
    notify();
  },

  async clearMySounds(): Promise<void> {
    const idb = await ensureIdbStore();
    if (!idb) throw new Error('IndexedDB를 사용할 수 없어요.');
    await idb.clear();
    state.mySounds = [];
    notify();
  },
};
