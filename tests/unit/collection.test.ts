import { describe, expect, it } from 'vitest';
import { stampsPack } from '../../src/data/stamps-pack';
import {
  addStamp,
  emptyCollection,
  hasStamp,
  normalizeCollection,
  recentlyCollected,
  regionProgress,
  totalCollected,
} from '../../src/domain/collection';
import { REGION_IDS } from '../../src/domain/regions';

const stamps = stampsPack.stamps;

describe('collection', () => {
  it('빈 수집은 0개다', () => {
    const empty = emptyCollection();
    expect(empty.stampIds).toEqual([]);
    expect(empty.collectedAt).toEqual({});
    expect(totalCollected(empty, stamps)).toBe(0);
  });

  it('우표를 더하면 ID와 수집 시각이 기록된다', () => {
    const c1 = addStamp(emptyCollection(), 'europe-01', 1000);
    expect(c1.stampIds).toEqual(['europe-01']);
    expect(c1.collectedAt['europe-01']).toBe(1000);
    expect(hasStamp(c1, 'europe-01')).toBe(true);
    expect(hasStamp(c1, 'europe-02')).toBe(false);
  });

  it('같은 우표를 다시 더해도 중복되지 않고 처음 시각이 유지된다', () => {
    const c1 = addStamp(emptyCollection(), 'europe-01', 1000);
    const c2 = addStamp(c1, 'europe-01', 2000);
    expect(c2.stampIds).toEqual(['europe-01']);
    expect(c2.collectedAt['europe-01']).toBe(1000);
    expect(c2).toBe(c1);
    expect(addStamp(c1, '', 3000)).toBe(c1);
  });

  it('원본을 바꾸지 않고 새 객체를 돌려준다', () => {
    const c1 = emptyCollection();
    const c2 = addStamp(c1, 'africa-02', 5);
    expect(c1.stampIds).toEqual([]);
    expect(c2.stampIds).toEqual(['africa-02']);
  });

  it('권역별 진행은 각 5칸, 합이 30이다', () => {
    const fresh = regionProgress(emptyCollection(), stamps);
    let total = 0;
    for (const regionId of REGION_IDS) {
      expect(fresh[regionId].total).toBe(5);
      expect(fresh[regionId].collected).toBe(0);
      total += fresh[regionId].total;
    }
    expect(total).toBe(30);

    let c = emptyCollection();
    c = addStamp(c, 'europe-01', 1);
    c = addStamp(c, 'europe-02', 2);
    c = addStamp(c, 'east-asia-03', 3);
    c = addStamp(c, 'not-a-real-stamp', 4);
    const progress = regionProgress(c, stamps);
    expect(progress.europe).toEqual({ collected: 2, total: 5 });
    expect(progress['east-asia']).toEqual({ collected: 1, total: 5 });
    expect(progress.africa).toEqual({ collected: 0, total: 5 });
    let collected = 0;
    for (const regionId of REGION_IDS) collected += progress[regionId].collected;
    expect(collected).toBe(3);
    expect(totalCollected(c, stamps)).toBe(3);
  });

  it('팩에 없는 ID는 개수에 세지 않는다', () => {
    const c = addStamp(emptyCollection(), 'atlantis-99', 1);
    expect(totalCollected(c, stamps)).toBe(0);
  });

  it('최근 수집 순으로 정렬해 돌려준다', () => {
    let c = emptyCollection();
    c = addStamp(c, 'europe-01', 100);
    c = addStamp(c, 'africa-01', 300);
    c = addStamp(c, 'americas-01', 200);
    const recent = recentlyCollected(c, stamps, 2);
    expect(recent.map((stamp) => stamp.id)).toEqual(['africa-01', 'americas-01']);
    expect(recentlyCollected(c, stamps, 10)).toHaveLength(3);
  });

  it('손상되거나 오래된 저장 값을 안전하게 정리한다', () => {
    expect(normalizeCollection(null)).toEqual({ stampIds: [], collectedAt: {} });
    expect(normalizeCollection('broken')).toEqual({ stampIds: [], collectedAt: {} });
    expect(normalizeCollection({ stampIds: 'nope' })).toEqual({ stampIds: [], collectedAt: {} });

    const normalized = normalizeCollection(
      {
        stampIds: ['europe-01', 'europe-01', 42, null, 'old-stamp-99', 'africa-01'],
        collectedAt: { 'europe-01': 123, 'africa-01': 'bad', 'old-stamp-99': 9 },
      },
      stamps.map((stamp) => stamp.id),
    );
    expect(normalized.stampIds).toEqual(['europe-01', 'africa-01']);
    expect(normalized.collectedAt).toEqual({ 'europe-01': 123 });
  });

  it('normalizeCollection은 음수·NaN 시각을 버린다', () => {
    const normalized = normalizeCollection({
      stampIds: ['europe-01', 'europe-02'],
      collectedAt: { 'europe-01': -5, 'europe-02': Number.NaN },
    });
    expect(normalized.collectedAt).toEqual({});
  });
});
