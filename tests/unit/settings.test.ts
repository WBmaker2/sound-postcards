import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, clampVolume, normalizeSettings } from '../../src/domain/settings';
import {
  STORAGE_KEYS,
  getLocalStorage,
  loadCollection,
  loadPackCacheState,
  loadSettings,
  readJson,
  removeKey,
  saveCollection,
  savePackCacheState,
  saveSettings,
  writeJson,
  type KeyValueStore,
} from '../../src/storage/local';
import { addStamp, emptyCollection } from '../../src/domain/collection';

interface MemoryStore extends KeyValueStore {
  data: Record<string, string>;
}

function memoryStore(initial: Record<string, string> = {}): MemoryStore {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

function throwingStore(): KeyValueStore {
  return {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };
}

describe('설정 기본값과 정규화', () => {
  it('기본값은 볼륨 70, 보통 글자, 밝은 테마, 고대비·모션 줄이기 꺼짐, 한국어다', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      volume: 70,
      fontSize: 'md',
      theme: 'light',
      highContrast: false,
      reducedMotion: false,
      language: 'ko',
    });
  });

  it('잘못되거나 비어 있는 값은 기본값으로 채운다', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings('oops')).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ fontSize: 'xxl', theme: 'neon', reducedMotion: 'yes', volume: 'loud', highContrast: 'yes' })).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('올바른 값은 그대로 두고 볼륨은 0~100 정수로 다듬는다', () => {
    expect(clampVolume(150)).toBe(100);
    expect(clampVolume(-20)).toBe(0);
    expect(clampVolume(72.6)).toBe(73);
    expect(clampVolume(Number.NaN)).toBe(70);
    expect(
      normalizeSettings({ volume: 42, fontSize: 'xl', theme: 'dark', reducedMotion: true, language: 'en', highContrast: true }),
    ).toEqual({
      volume: 42,
      fontSize: 'xl',
      theme: 'dark',
      highContrast: true,
      reducedMotion: true,
      language: 'en',
    });
    expect(normalizeSettings({ volume: -3, fontSize: 'lg', theme: 'dark', reducedMotion: true })).toEqual({
      volume: 0,
      fontSize: 'lg',
      theme: 'dark',
      highContrast: false,
      reducedMotion: true,
      language: 'ko',
    });
    expect(normalizeSettings({ language: 'fr' }).language).toBe('ko');
  });
});

describe('localStorage 저장·복원', () => {
  it('설정을 저장하고 다시 읽으면 같은 값이 나온다', () => {
    const store = memoryStore();
    const settings = {
      volume: 30,
      fontSize: 'lg' as const,
      theme: 'dark' as const,
      highContrast: true,
      reducedMotion: true,
      language: 'en' as const,
    };
    expect(saveSettings(store, settings)).toBe(true);
    expect(store.data[STORAGE_KEYS.settings]).toBeTypeOf('string');
    expect(loadSettings(store)).toEqual(settings);
  });

  it('손상된 JSON이나 이상한 값이면 기본값을 돌려준다', () => {
    const broken = memoryStore({ [STORAGE_KEYS.settings]: '{not json!!' });
    expect(loadSettings(broken)).toEqual(DEFAULT_SETTINGS);
    const wrongShape = memoryStore({ [STORAGE_KEYS.settings]: JSON.stringify({ volume: 'x', theme: 9 }) });
    expect(loadSettings(wrongShape)).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('수집 현황을 저장하고 다시 읽으면 복원된다', () => {
    const store = memoryStore();
    const collection = addStamp(addStamp(emptyCollection(), 'europe-01', 10), 'africa-02', 20);
    expect(saveCollection(store, collection)).toBe(true);
    expect(loadCollection(store, ['europe-01', 'africa-02'])).toEqual(collection);
  });

  it('손상된 수집 JSON은 빈 수집으로 돌려준다', () => {
    const broken = memoryStore({ [STORAGE_KEYS.collection]: 'nope{' });
    expect(loadCollection(broken)).toEqual({ stampIds: [], collectedAt: {} });
    const oldIds = memoryStore({
      [STORAGE_KEYS.collection]: JSON.stringify({ stampIds: ['europe-01', 'removed-stamp'], collectedAt: { 'europe-01': 5 } }),
    });
    expect(loadCollection(oldIds, ['europe-01'])).toEqual({ stampIds: ['europe-01'], collectedAt: { 'europe-01': 5 } });
  });

  it('저장소가 값을 거부하거나 막혀도 예외를 던지지 않는다', () => {
    const deny = throwingStore();
    expect(readJson(deny, 'k')).toBeNull();
    expect(writeJson(deny, 'k', { a: 1 })).toBe(false);
    expect(removeKey(deny, 'k')).toBe(false);
    expect(saveSettings(deny, DEFAULT_SETTINGS)).toBe(false);
    expect(loadSettings(deny)).toEqual(DEFAULT_SETTINGS);
    expect(readJson(null, 'k')).toBeNull();
    expect(writeJson(null, 'k', 1)).toBe(false);
    expect(removeKey(null, 'k')).toBe(false);
  });

  it('오프라인 소리 팩 상태를 저장·복원한다', () => {
    const store = memoryStore();
    expect(loadPackCacheState(store)).toBeNull();
    savePackCacheState(store, { savedCount: 12, complete: false, updatedAt: 99 });
    expect(loadPackCacheState(store)).toEqual({ savedCount: 12, complete: false, updatedAt: 99 });
    store.data[STORAGE_KEYS.packCacheState] = '{broken';
    expect(loadPackCacheState(store)).toBeNull();
  });

  it('키 이름은 sound-postcards:v1 접두사를 쓴다', () => {
    expect(STORAGE_KEYS.collection).toBe('sound-postcards:v1:collection');
    expect(STORAGE_KEYS.settings).toBe('sound-postcards:v1:settings');
    expect(STORAGE_KEYS.packCacheState).toBe('sound-postcards:v1:packCacheState');
  });

  it('브라우저 localStorage가 없는 환경에서는 null을 돌려준다', () => {
    expect(getLocalStorage()).toBeNull();
  });
});
