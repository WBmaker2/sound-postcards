import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { buildMySoundMeta } from '../../src/domain/my-sounds';
import { createMySoundsStore, type MySoundsStore } from '../../src/storage/idb';
import type { MySoundRecord } from '../../src/domain/types';

let seq = 0;
const openStores: MySoundsStore[] = [];

async function freshStore(): Promise<MySoundsStore> {
  seq += 1;
  const store = await createMySoundsStore({ dbName: `sound-postcards-test-${seq}` });
  openStores.push(store);
  return store;
}

function makeRecord(id: string, createdAt: number, title = id, blob = new Blob(['sound'], { type: 'audio/webm;codecs=opus' })): MySoundRecord {
  return {
    ...buildMySoundMeta({
      id,
      createdAt,
      durationSec: 4.5,
      mime: blob.type,
      sizeBytes: blob.size,
      draft: { title, description: `${title} 설명`, tags: ['물'], placeNote: '' },
    }),
    blob,
  };
}

afterEach(() => {
  while (openStores.length > 0) openStores.pop()?.close();
});

describe('mySounds IndexedDB 저장소', () => {
  it('저장한 우표를 최신 순으로 돌려준다', async () => {
    const store = await freshStore();
    expect(await store.list()).toEqual([]);
    await store.put(makeRecord('a', 100, '오래된 소리'));
    await store.put(makeRecord('b', 300, '최신 소리'));
    await store.put(makeRecord('c', 200, '중간 소리'));
    const list = await store.list();
    expect(list.map((record) => record.id)).toEqual(['b', 'c', 'a']);
    expect(list[0].title).toBe('최신 소리');
  });

  it('Blob이 그대로 보관되고 get으로 꺼낼 수 있다', async () => {
    const store = await freshStore();
    const blob = new Blob(['hello-audio-bytes'], { type: 'audio/mp4' });
    const record = makeRecord('with-blob', 150, '미리 듣기', blob);
    await store.put(record);
    const loaded = await store.get('with-blob');
    expect(loaded).not.toBeNull();
    expect(loaded?.blob).toBeInstanceOf(Blob);
    expect(loaded?.blob.type).toBe('audio/mp4');
    expect(loaded?.blob.size).toBe(blob.size);
    expect(loaded?.mime).toBe('audio/mp4');
    expect(loaded?.durationSec).toBe(4.5);
    expect(await store.get('missing')).toBeNull();
  });

  it('메타데이터만 고치면 Blob과 녹음 정보는 그대로 남는다', async () => {
    const store = await freshStore();
    const record = makeRecord('edit-1', 500, '처음 제목');
    await store.put(record);
    const { blob: _blob, ...meta } = record;
    const updated = await store.updateMeta({
      ...meta,
      title: '고친 제목',
      description: '고친 설명',
      tags: ['자연', '물'],
      placeNote: '우리 동네 공원',
    });
    expect(updated.title).toBe('고친 제목');
    expect(updated.tags).toEqual(['자연', '물']);
    expect(updated.blob).toBeInstanceOf(Blob);
    expect(updated.createdAt).toBe(500);
    expect(updated.durationSec).toBe(4.5);

    const loaded = await store.get('edit-1');
    expect(loaded?.title).toBe('고친 제목');
    expect(loaded?.blob).toBeInstanceOf(Blob);
    expect(loaded?.placeNote).toBe('우리 동네 공원');
  });

  it('없는 우표를 고치려 하면 오류를 낸다', async () => {
    const store = await freshStore();
    const record = makeRecord('missing-edit', 1);
    await expect(store.updateMeta(record)).rejects.toThrow();
  });

  it('삭제와 전체 삭제가 동작한다', async () => {
    const store = await freshStore();
    await store.put(makeRecord('a', 1));
    await store.put(makeRecord('b', 2));
    await store.put(makeRecord('c', 3));
    await store.delete('b');
    expect((await store.list()).map((record) => record.id)).toEqual(['c', 'a']);
    await store.clear();
    expect(await store.list()).toEqual([]);
  });

  it('최대 20개까지 저장하고 순서를 유지한다', async () => {
    const store = await freshStore();
    for (let i = 0; i < 20; i++) {
      await store.put(makeRecord(`sound-${String(i).padStart(2, '0')}`, 1000 + i));
    }
    const list = await store.list();
    expect(list).toHaveLength(20);
    expect(list[0].id).toBe('sound-19');
    expect(list[19].id).toBe('sound-00');
  });
});
