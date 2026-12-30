import { REGIONS, regionLabel } from './regions';
import type { RegionId, SoundStamp } from './types';

export interface QuizChoice {
  id: RegionId;
  label: string;
}

/** 재현 가능한 32비트 시드 난수 생성기 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 문자열을 시드 숫자로 바꾼다 (날짜+모드 등) */
export function seedFromString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** 원본을 바꾸지 않고 시드 난수로 섞은 새 배열을 반환한다 */
export function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * 세계 소리 여행 세션에 쓸 우표를 고른다.
 * - 아직 모으지 않은 우표를 먼저, 6개 권역을 라운드로빈으로 한 개씩 순환하며 채운다.
 * - 미수집 우표가 모자라면 이미 모은 우표로 채우고, 어느 경우에도 세션 안에서 중복되지 않는다.
 * - 같은 seed면 항상 같은 결과가 나온다.
 */
export function pickSessionStamps(
  stamps: SoundStamp[],
  collection: string[],
  count: number,
  seed = 1,
): SoundStamp[] {
  if (count <= 0 || stamps.length === 0) return [];
  const wanted = Math.min(count, stamps.length);
  const rng = mulberry32(seed);
  const collected = new Set(collection);
  const regionOrder: string[] = REGIONS.map((region) => region.id);
  const knownRegions = new Set(regionOrder);

  const buildPools = (poolStamps: SoundStamp[]): { fresh: SoundStamp[][]; seen: SoundStamp[][] } => {
    const fresh: SoundStamp[][] = [];
    const seen: SoundStamp[][] = [];
    for (const regionId of regionOrder) {
      const inRegion = poolStamps.filter((stamp) => stamp.region === regionId);
      if (inRegion.length === 0) continue;
      const uncollected = shuffleWithRng(
        inRegion.filter((stamp) => !collected.has(stamp.id)),
        rng,
      );
      const collectedOnes = shuffleWithRng(
        inRegion.filter((stamp) => collected.has(stamp.id)),
        rng,
      );
      if (uncollected.length > 0) fresh.push(uncollected);
      if (collectedOnes.length > 0) seen.push(collectedOnes);
    }
    // 알 수 없는 권역이 섞여 있어도 빠뜨리지 않는다
    const other = poolStamps.filter((stamp) => !knownRegions.has(stamp.region));
    if (other.length > 0) {
      const otherFresh = shuffleWithRng(other.filter((stamp) => !collected.has(stamp.id)), rng);
      const otherSeen = shuffleWithRng(other.filter((stamp) => collected.has(stamp.id)), rng);
      if (otherFresh.length > 0) fresh.push(otherFresh);
      if (otherSeen.length > 0) seen.push(otherSeen);
    }
    return { fresh, seen };
  };

  const { fresh, seen } = buildPools(stamps);
  const result: SoundStamp[] = [];

  const takeRoundRobin = (pools: SoundStamp[][]) => {
    let progressed = true;
    while (result.length < wanted && progressed) {
      progressed = false;
      for (const pool of pools) {
        if (result.length >= wanted) break;
        const next = pool.shift();
        if (next) {
          result.push(next);
          progressed = true;
        }
      }
    }
  };

  takeRoundRobin(fresh);
  takeRoundRobin(seen);
  return result;
}

/**
 * 4지선다 보기: 정답 권역 + 다른 권역 3개를 시드로 고르고 순서도 섞는다.
 * 팩에 권역이 4개 미만이면 있는 권역만큼만(중복 없이) 돌려준다.
 */
export function buildChoices(stamp: SoundStamp, stamps: SoundStamp[], seed: number): QuizChoice[] {
  const rng = mulberry32(seed);
  const presentRegions = new Set(stamps.map((item) => item.region));
  const others = REGIONS.map((region) => region.id).filter(
    (id) => id !== stamp.region && presentRegions.has(id),
  );
  const picked: RegionId[] = [stamp.region, ...shuffleWithRng(others, rng).slice(0, 3)];
  return shuffleWithRng(picked, rng).map((id) => ({ id, label: regionLabel(id) }));
}

/** 선택한 권역이 정답인지. 알 수 없는 값이면 오답 처리한다. */
export function checkGuess(stamp: SoundStamp, regionId: string): boolean {
  return typeof regionId === 'string' && stamp.region === regionId;
}
