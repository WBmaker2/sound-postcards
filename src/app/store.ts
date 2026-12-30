import { setPlayerVolume } from '../audio/player';
import { t, setLanguage } from '../i18n';
import { MAIN_PACK_ID, THEME_PACKS } from '../data/theme-packs';
import { stampsPack } from '../data/stamps-pack';
import { addStamp, emptyCollection, regionProgress, totalCollected, type RegionProgress } from '../domain/collection';
import { parseBackup, serializeBackup, type BackupData } from '../domain/backup';
import { buildNote, emptyNote, normalizeNotesMap, type ListenNote, type ListenNotesMap } from '../domain/notes';
import { DEFAULT_SETTINGS, normalizeSettings } from '../domain/settings';
import { sortMySounds } from '../domain/my-sounds';
import type { Collection, MySoundMeta, MySoundRecord, Settings, StampPack } from '../domain/types';
import { createMySoundsStore, type MySoundsStore } from '../storage/idb';
import {
  STORAGE_KEYS,
  collectionKey,
  getLocalStorage,
  loadCollection,
  loadCollectionAt,
  loadPackCacheState,
  loadSettings,
  readJson,
  saveCollection,
  saveCollectionAt,
  savePackCacheState,
  saveSettings,
  writeJson,
  type KeyValueStore,
} from '../storage/local';

export interface AppState {
  settings: Settings;
  /** 기본(세계) 팩의 우표첩 */
  collection: Collection;
  /** 테마 팩별 우표첩 (packId → Collection) */
  themeCollections: Record<string, Collection>;
  /** 우표별 소리 감상 노트 (stampId → ListenNote), 기기 전용 */
  notes: ListenNotesMap;
  mySounds: MySoundRecord[];
  idbAvailable: boolean;
  mySoundsLoaded: boolean;
  packCacheCount: number | null;
}

type StoreListener = (state: AppState) => void;

const state: AppState = {
  settings: { ...DEFAULT_SETTINGS },
  collection: emptyCollection(),
  themeCollections: {},
  notes: {},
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
  root.dataset.contrast = state.settings.highContrast ? 'high' : 'normal';
  root.lang = state.settings.language === 'en' ? 'en' : 'ko';
  setLanguage(state.settings.language);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.settings.theme === 'dark' ? '#14181F' : '#F4EDE0');
  // 앱 바깥(index.html)에 정적으로 들어 있는 안내 문구도 언어에 맞춘다.
  const banner = document.getElementById('offline-banner');
  if (banner) banner.textContent = t('banner.offline');
  const skipLink = document.querySelector('.skip-link');
  if (skipLink) skipLink.textContent = t('skip.link');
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

async function parseBackupForStore(text: string) {
  const mainIds = stampsPack.stamps.map((stamp) => stamp.id);
  const themeIds: Record<string, string[]> = {};
  for (const pack of THEME_PACKS) themeIds[pack.packId] = pack.stamps.map((stamp) => stamp.id);
  return parseBackup(text, { mainIds, themeIds });
}

function backupSummaryOf(data: BackupData): { stamps: number; themeStamps: number; notes: number; mySounds: number } {
  return {
    stamps: data.collections.main.stampIds.length,
    themeStamps: Object.values(data.collections.themes).reduce((sum, col) => sum + col.stampIds.length, 0),
    notes: Object.keys(data.notes).length,
    mySounds: data.mySounds.length,
  };
}

function collectionForPack(packId: string): Collection {
  if (packId === MAIN_PACK_ID) return state.collection;
  return state.themeCollections[packId] ?? emptyCollection();
}

function packOf(packId: string): StampPack {
  return THEME_PACKS.find((pack) => pack.packId === packId) ?? stampsPack;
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
    state.themeCollections = {};
    for (const pack of THEME_PACKS) {
      state.themeCollections[pack.packId] = loadCollectionAt(
        storage,
        collectionKey(pack.packId, MAIN_PACK_ID),
        pack.stamps.map((stamp) => stamp.id),
      );
    }
    state.notes = normalizeNotesMap(readJson(storage, STORAGE_KEYS.notes));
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

  // ── 우표첩(수집) — 기본 팩 ──────────────────────────────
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

  // ── 우표첩(수집) — 팩 공통(기본 + 테마) ─────────────────
  collectionFor(packId: string): Collection {
    return collectionForPack(packId);
  },

  hasCollectedInPack(packId: string, stampId: string): boolean {
    return collectionForPack(packId).stampIds.includes(stampId);
  },

  addStampToPack(packId: string, stampId: string, now: number = Date.now()): boolean {
    if (packId === MAIN_PACK_ID) return store.addToCollection(stampId, now);
    const current = state.themeCollections[packId] ?? emptyCollection();
    const next = addStamp(current, stampId, now);
    if (next === current) return false;
    state.themeCollections = { ...state.themeCollections, [packId]: next };
    saveCollectionAt(storage, collectionKey(packId, MAIN_PACK_ID), next);
    notify();
    return true;
  },

  clearPackCollection(packId: string): void {
    if (packId === MAIN_PACK_ID) {
      store.clearCollection();
      return;
    }
    const empty = emptyCollection();
    state.themeCollections = { ...state.themeCollections, [packId]: empty };
    saveCollectionAt(storage, collectionKey(packId, MAIN_PACK_ID), empty);
    notify();
  },

  totalCollectedInPack(pack: StampPack): number {
    return totalCollected(collectionForPack(pack.packId), pack.stamps);
  },

  regionProgressForPack(pack: StampPack): RegionProgress {
    return regionProgress(collectionForPack(pack.packId), pack.stamps);
  },

  // ── 소리 감상 노트 (기기 전용) ──────────────────────────
  getNote(stampId: string): ListenNote {
    const note = state.notes[stampId];
    return note ? { elements: [...note.elements] as [string, string, string], scene: note.scene, updatedAt: note.updatedAt } : emptyNote();
  },

  saveNote(stampId: string, input: { elements?: unknown; scene?: unknown }): ListenNote {
    const note = buildNote(input);
    const next = { ...state.notes };
    // 빈 노트는 저장하지 않는다 (노트를 모두 지우면 항목 제거)
    const isEmpty = note.elements.every((text) => text.length === 0) && note.scene.length === 0;
    if (isEmpty) delete next[stampId];
    else next[stampId] = note;
    state.notes = next;
    writeJson(storage, STORAGE_KEYS.notes, state.notes);
    notify();
    return note;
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

  /** 녹음 다듬기: 같은 메타데이터에 오디오 Blob·길이·용량·형식만 바꾼다. */
  async replaceMySoundAudio(
    id: string,
    audio: { blob: Blob; durationSec: number; mime: string; sizeBytes: number },
  ): Promise<MySoundRecord> {
    const idb = await ensureIdbStore();
    if (!idb) throw new Error('IndexedDB를 사용할 수 없어요.');
    const existing = await idb.get(id);
    if (!existing) throw new Error('내 우표를 찾지 못했어요.');
    const updated: MySoundRecord = {
      ...existing,
      blob: audio.blob,
      durationSec: audio.durationSec,
      mime: audio.mime,
      sizeBytes: audio.sizeBytes,
    };
    await idb.put(updated);
    state.mySounds = state.mySounds.map((item) => (item.id === updated.id ? updated : item));
    notifyAfterIdbChange();
    return updated;
  },

  // ── 백업·복원 (기기 안에서만 처리) ───────────────────────
  async exportBackup(): Promise<string> {
    if (!state.mySoundsLoaded) await store.loadMySounds();
    const data: BackupData = {
      settings: state.settings,
      collections: {
        main: state.collection,
        themes: Object.fromEntries(THEME_PACKS.map((pack) => [pack.packId, collectionForPack(pack.packId)])),
      },
      notes: state.notes,
      mySounds: state.mySounds,
    };
    return serializeBackup(data);
  },

  /** 백업 파일을 적용하기 전에 요약을 확인한다. 잘못된 파일이면 null. */
  async previewBackup(text: string): Promise<{ stamps: number; themeStamps: number; notes: number; mySounds: number } | null> {
    const parsed = await parseBackupForStore(text);
    return parsed.ok ? backupSummaryOf(parsed.data) : null;
  },

  /** 백업 파일을 검증한 뒤 기기의 앱 데이터를 통째로 바꾼다. 실패하면 기존 데이터를 건드리지 않는다. */
  async importBackup(text: string): Promise<{ ok: true; summary: { stamps: number; themeStamps: number; notes: number; mySounds: number } } | { ok: false }> {
    const parsed = await parseBackupForStore(text);
    if (!parsed.ok) return { ok: false };
    const data = parsed.data;
    const idb = data.mySounds.length > 0 ? await ensureIdbStore() : idbStore ?? (await ensureIdbStore());
    if (data.mySounds.length > 0 && !idb) return { ok: false };

    // 저장: localStorage
    state.settings = data.settings;
    state.collection = data.collections.main;
    state.themeCollections = {};
    for (const pack of THEME_PACKS) {
      state.themeCollections[pack.packId] = data.collections.themes[pack.packId] ?? emptyCollection();
    }
    state.notes = data.notes;
    saveSettings(storage, state.settings);
    saveCollection(storage, state.collection);
    for (const pack of THEME_PACKS) {
      saveCollectionAt(storage, collectionKey(pack.packId, MAIN_PACK_ID), state.themeCollections[pack.packId]);
    }
    writeJson(storage, STORAGE_KEYS.notes, state.notes);

    // 저장: IndexedDB 내 우표 교체
    if (idb) {
      await idb.clear();
      for (const record of data.mySounds) await idb.put(record);
    }
    state.mySounds = sortMySounds(data.mySounds);
    state.mySoundsLoaded = true;
    applyDocumentSettings();
    notify();

    return { ok: true, summary: backupSummaryOf(data) };
  },
};

// packOf는 테마 팩을 찾을 때 쓴다 (다른 모듈에서도 쓸 수 있게 참조 유지)
export function themePackOf(packId: string): StampPack {
  return packOf(packId);
}
