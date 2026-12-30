import { sortMySounds, toMySoundMeta } from '../domain/my-sounds';
import type { MySoundMeta, MySoundRecord } from '../domain/types';

export const DB_NAME = 'sound-postcards';
export const DB_VERSION = 1;
export const STORE_NAME = 'mySounds';

export interface MySoundsStore {
  list(): Promise<MySoundRecord[]>;
  get(id: string): Promise<MySoundRecord | null>;
  put(record: MySoundRecord): Promise<void>;
  updateMeta(meta: MySoundMeta): Promise<MySoundRecord>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
  close(): void;
}

export interface MySoundsStoreOptions {
  factory?: IDBFactory;
  dbName?: string;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB 요청 실패'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB 트랜잭션 실패'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB 트랜잭션 중단'));
  });
}

/** sound-postcards 데이터베이스를 연다. mySounds 스토어(키: id)를 만든다. */
export function openMySoundsDb(factory?: IDBFactory, dbName = DB_NAME): Promise<IDBDatabase> {
  const targetFactory = factory ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
  if (!targetFactory) return Promise.reject(new Error('IndexedDB를 사용할 수 없어요.'));
  return new Promise((resolve, reject) => {
    const request = targetFactory.open(dbName, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB를 열지 못했어요.'));
    request.onblocked = () => reject(new Error('IndexedDB가 다른 탭에서 사용 중이에요.'));
  });
}

export async function createMySoundsStore(options: MySoundsStoreOptions = {}): Promise<MySoundsStore> {
  const db = await openMySoundsDb(options.factory, options.dbName);

  const get = async (id: string): Promise<MySoundRecord | null> => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(id) as IDBRequest<MySoundRecord | undefined>;
    const result = await requestToPromise(request);
    return result ?? null;
  };

  return {
    async list() {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll() as IDBRequest<MySoundRecord[]>;
      const records = await requestToPromise(request);
      return sortMySounds(records);
    },
    get,
    async put(record) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      await transactionDone(tx);
    },
    async updateMeta(meta) {
      const existing = await get(meta.id);
      if (!existing) throw new Error('내 우표를 찾지 못했어요.');
      const updated: MySoundRecord = { ...toMySoundMeta(existing), ...meta, blob: existing.blob };
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(updated);
      await transactionDone(tx);
      return updated;
    },
    async delete(id) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      await transactionDone(tx);
    },
    async clear() {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      await transactionDone(tx);
    },
    close() {
      db.close();
    },
  };
}
