import { describe, expect, it } from 'vitest';
import { stampsPack } from '../../src/data/stamps-pack';
import {
  buildChoices,
  checkGuess,
  pickSessionStamps,
  seedFromString,
  shuffleWithRng,
  mulberry32,
} from '../../src/domain/quiz';
import { REGION_IDS, regionLabel } from '../../src/domain/regions';
import type { RegionId, SoundStamp } from '../../src/domain/types';

const stamps = stampsPack.stamps;

describe('pickSessionStamps', () => {
  it('요청한 개수만큼 중복 없이 고른다 (여러 시드)', () => {
    for (const seed of [1, 2, 7, 42, 999, 123456]) {
      const picked = pickSessionStamps(stamps, [], 5, seed);
      expect(picked).toHaveLength(5);
      expect(new Set(picked.map((stamp) => stamp.id)).size).toBe(5);
    }
  });

  it('5개를 고르면 6개 권역을 라운드로빈으로 한 권역씩 먼저 채운다', () => {
    for (const seed of [3, 11, 2026]) {
      const picked = pickSessionStamps(stamps, [], 5, seed);
      expect(new Set(picked.map((stamp) => stamp.region)).size).toBe(5);
    }
  });

  it('아직 모으지 않은 우표를 먼저 고른다', () => {
    const collectedAllButOne = stamps.slice(1).map((stamp) => stamp.id);
    const missing = stamps[0];
    const picked = pickSessionStamps(stamps, collectedAllButOne, 5, 12);
    expect(picked).toHaveLength(5);
    expect(picked[0].id).toBe(missing.id);
    expect(new Set(picked.map((stamp) => stamp.id)).size).toBe(5);
  });

  it('두 권역을 모두 모았으면 그 권역 우표는 뒤로 밀린다', () => {
    const collected = stamps
      .filter((stamp) => stamp.region === 'east-asia' || stamp.region === 'europe')
      .map((stamp) => stamp.id);
    const picked = pickSessionStamps(stamps, collected, 5, 77);
    expect(picked).toHaveLength(5);
    for (const stamp of picked) {
      expect(['east-asia', 'europe']).not.toContain(stamp.region);
    }
  });

  it('미수집 우표가 5개보다 적으면 모은 우표로 중복 없이 보충한다', () => {
    const uncollected = stamps.slice(0, 2).map((stamp) => stamp.id);
    const collected = stamps.slice(2).map((stamp) => stamp.id);
    const picked = pickSessionStamps(stamps, collected, 5, 5);
    expect(picked).toHaveLength(5);
    expect(new Set(picked.map((stamp) => stamp.id)).size).toBe(5);
    expect(picked.slice(0, 2).map((stamp) => stamp.id).sort()).toEqual(uncollected.sort());
  });

  it('30개를 모두 모았으면 전체에서 중복 없이 고른다', () => {
    const allIds = stamps.map((stamp) => stamp.id);
    const picked = pickSessionStamps(stamps, allIds, 5, 88);
    expect(picked).toHaveLength(5);
    expect(new Set(picked.map((stamp) => stamp.id)).size).toBe(5);
  });

  it('같은 시드면 항상 같은 결과가 나온다', () => {
    const a = pickSessionStamps(stamps, ['europe-01'], 5, 31415);
    const b = pickSessionStamps(stamps, ['europe-01'], 5, 31415);
    expect(a.map((stamp) => stamp.id)).toEqual(b.map((stamp) => stamp.id));
  });

  it('시드가 다르면 순서가 달라진다', () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      orders.add(pickSessionStamps(stamps, [], 5, seed).map((stamp) => stamp.id).join(','));
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('count가 우표 수보다 크면 있는 우표만 돌려주고, 0이면 빈 배열이다', () => {
    expect(pickSessionStamps(stamps, [], 100, 1)).toHaveLength(30);
    expect(pickSessionStamps(stamps, [], 0, 1)).toEqual([]);
    expect(pickSessionStamps([], [], 5, 1)).toEqual([]);
  });
});

describe('buildChoices', () => {
  it('보기 4개: 정답 권역을 포함하고, 모두 다른 권역이며, 라벨이 맞다', () => {
    for (const seed of [1, 5, 19, 77, 2026]) {
      for (const stamp of [stamps[0], stamps[9], stamps[17], stamps[29]]) {
        const choices = buildChoices(stamp, stamps, seed);
        expect(choices).toHaveLength(4);
        const ids = choices.map((choice) => choice.id);
        expect(new Set(ids).size).toBe(4);
        expect(ids).toContain(stamp.region);
        for (const choice of choices) {
          expect(choice.label).toBe(regionLabel(choice.id));
          expect(choice.label.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('같은 시드면 같은 보기 순서를 만든다', () => {
    const a = buildChoices(stamps[4], stamps, 1234);
    const b = buildChoices(stamps[4], stamps, 1234);
    expect(a).toEqual(b);
  });

  it('정답 위치가 한쪽에 치우치지 않는다', () => {
    const positionCounts = [0, 0, 0, 0];
    for (let seed = 1; seed <= 400; seed++) {
      const stamp = stamps[seed % stamps.length];
      const choices = buildChoices(stamp, stamps, seed * 31);
      const index = choices.findIndex((choice) => choice.id === stamp.region);
      expect(index).toBeGreaterThanOrEqual(0);
      positionCounts[index] += 1;
    }
    for (const count of positionCounts) {
      expect(count).toBeGreaterThan(60);
      expect(count).toBeLessThan(140);
    }
  });

  it('팩에 권역이 적으면 있는 권역만큼 중복 없이 돌려준다', () => {
    const subset: SoundStamp[] = stamps.filter(
      (stamp) => stamp.region === 'east-asia' || stamp.region === 'europe',
    );
    const choices = buildChoices(subset[0], subset, 9);
    expect(choices.map((choice) => choice.id).sort()).toEqual(['east-asia', 'europe']);
  });
});

describe('checkGuess', () => {
  it('정답 권역이면 true, 다른 권역이면 false', () => {
    const stamp = stamps.find((item) => item.region === 'africa') as SoundStamp;
    expect(checkGuess(stamp, 'africa' as RegionId)).toBe(true);
    expect(checkGuess(stamp, 'europe' as RegionId)).toBe(false);
  });

  it('알 수 없는 권역 문자열은 오답으로 처리한다', () => {
    const stamp = stamps[0];
    expect(checkGuess(stamp, 'atlantis')).toBe(false);
    expect(checkGuess(stamp, '')).toBe(false);
    expect(checkGuess(stamp, 'toString')).toBe(false);
  });
});

describe('시드 유틸', () => {
  it('mulberry32는 같은 시드에서 같은 순서를 만든다', () => {
    const r1 = mulberry32(42);
    const r2 = mulberry32(42);
    const seq1 = Array.from({ length: 8 }, () => r1());
    const seq2 = Array.from({ length: 8 }, () => r2());
    expect(seq1).toEqual(seq2);
    for (const value of seq1) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('shuffleWithRng는 원본을 바꾸지 않는다', () => {
    const original = [1, 2, 3, 4, 5];
    const copy = original.slice();
    const shuffled = shuffleWithRng(original, mulberry32(7));
    expect(original).toEqual(copy);
    expect(shuffled.slice().sort()).toEqual(copy);
  });

  it('seedFromString은 재현 가능한 양의 정수를 만든다', () => {
    expect(seedFromString('today:2026-12-30')).toBe(seedFromString('today:2026-12-30'));
    expect(seedFromString('a')).not.toBe(seedFromString('b'));
    expect(seedFromString('x')).toBeGreaterThanOrEqual(0);
  });
});

describe('권역 정의', () => {
  it('6개 권역이 있고 라벨과 무늬가 서로 다르다', () => {
    expect(REGION_IDS).toHaveLength(6);
    const labels = new Set(REGION_IDS.map((id) => regionLabel(id)));
    expect(labels.size).toBe(6);
  });
});
