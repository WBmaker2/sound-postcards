import { REGIONS } from './regions';
import type { Collection, RegionId, SoundStamp } from './types';

export function emptyCollection(): Collection {
  return { stampIds: [], collectedAt: {} };
}

export function hasStamp(collection: Collection, stampId: string): boolean {
  return collection.stampIds.includes(stampId);
}

/** 우표를 수집 목록에 더한다(이미 있으면 그대로). 새 객체를 반환한다. */
export function addStamp(collection: Collection, stampId: string, now: number = Date.now()): Collection {
  if (!stampId || hasStamp(collection, stampId)) return collection;
  return {
    stampIds: [...collection.stampIds, stampId],
    collectedAt: { ...collection.collectedAt, [stampId]: now },
  };
}

/** 실제 팩에 있는 우표만 센다. */
export function totalCollected(collection: Collection, stamps: SoundStamp[]): number {
  const valid = new Set(stamps.map((stamp) => stamp.id));
  return collection.stampIds.filter((id) => valid.has(id)).length;
}

export type RegionProgress = Record<RegionId, { collected: number; total: number }>;

export function regionProgress(collection: Collection, stamps: SoundStamp[]): RegionProgress {
  const owned = new Set(collection.stampIds);
  const progress = {} as RegionProgress;
  for (const region of REGIONS) {
    const inRegion = stamps.filter((stamp) => stamp.region === region.id);
    progress[region.id] = {
      collected: inRegion.filter((stamp) => owned.has(stamp.id)).length,
      total: inRegion.length,
    };
  }
  return progress;
}

export function recentlyCollected(collection: Collection, stamps: SoundStamp[], limit: number): SoundStamp[] {
  const byId = new Map(stamps.map((stamp) => [stamp.id, stamp]));
  return collection.stampIds
    .filter((id) => byId.has(id))
    .map((id) => byId.get(id) as SoundStamp)
    .sort((a, b) => (collection.collectedAt[b.id] ?? 0) - (collection.collectedAt[a.id] ?? 0))
    .slice(0, Math.max(0, limit));
}

/**
 * 저장소에서 읽은 값이 손상되었거나 오래되었어도 안전한 Collection으로 바꾼다.
 * validIds를 주면 지금 팩에 없는 우표 ID는 걸러낸다.
 */
export function normalizeCollection(raw: unknown, validIds?: Iterable<string>): Collection {
  if (typeof raw !== 'object' || raw === null) return emptyCollection();
  const source = raw as { stampIds?: unknown; collectedAt?: unknown };
  const valid = validIds ? new Set(validIds) : null;
  const stampIds: string[] = [];
  const collectedAt: Record<string, number> = {};

  if (Array.isArray(source.stampIds)) {
    for (const id of source.stampIds) {
      if (typeof id !== 'string' || id.length === 0) continue;
      if (valid && !valid.has(id)) continue;
      if (stampIds.includes(id)) continue;
      stampIds.push(id);
    }
  }

  if (typeof source.collectedAt === 'object' && source.collectedAt !== null) {
    const times = source.collectedAt as Record<string, unknown>;
    for (const id of stampIds) {
      const value = times[id];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        collectedAt[id] = value;
      }
    }
  }
  return { stampIds, collectedAt };
}
