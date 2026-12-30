import { describe, expect, it } from 'vitest';
import {
  MY_SOUND_LIMITS,
  MY_SOUND_TAGS,
  QUOTA_MESSAGE,
  TOO_SHORT_MESSAGE,
  buildMySoundMeta,
  clampDurationSec,
  cleanMySoundDraft,
  formatDuration,
  isQuotaError,
  needsEviction,
  oldestMySound,
  remainingAttempts,
  sortMySounds,
  toMySoundMeta,
  updateMySoundMeta,
  validateMySoundDraft,
  validateRecordedDuration,
  type MySoundDraft,
} from '../../src/domain/my-sounds';
import type { MySoundRecord } from '../../src/domain/types';

function validDraft(overrides: Partial<MySoundDraft> = {}): MySoundDraft {
  return {
    title: '비 오는 창가',
    description: '빗방울이 창틀에 떨어지는 소리',
    tags: ['물', '집'],
    placeNote: '우리 동네 창가',
    ...overrides,
  };
}

describe('validateMySoundDraft', () => {
  it('올바른 입력은 통과한다', () => {
    expect(validateMySoundDraft(validDraft())).toEqual({ ok: true, errors: {} });
  });

  it('제목은 필수이고 24자까지다', () => {
    expect(validateMySoundDraft(validDraft({ title: '' })).errors.title).toBeTruthy();
    expect(validateMySoundDraft(validDraft({ title: '   ' })).errors.title).toBeTruthy();
    const max = '가'.repeat(MY_SOUND_LIMITS.title);
    expect(validateMySoundDraft(validDraft({ title: max })).ok).toBe(true);
    expect(validateMySoundDraft(validDraft({ title: `${max}가` })).errors.title).toBeTruthy();
  });

  it('설명은 80자까지, 비어 있어도 된다', () => {
    expect(validateMySoundDraft(validDraft({ description: '' })).ok).toBe(true);
    const max = '가'.repeat(MY_SOUND_LIMITS.description);
    expect(validateMySoundDraft(validDraft({ description: max })).ok).toBe(true);
    expect(validateMySoundDraft(validDraft({ description: `${max}가` })).errors.description).toBeTruthy();
  });

  it('장소 메모는 30자까지, 비어 있어도 된다', () => {
    expect(validateMySoundDraft(validDraft({ placeNote: '' })).ok).toBe(true);
    const max = '가'.repeat(MY_SOUND_LIMITS.placeNote);
    expect(validateMySoundDraft(validDraft({ placeNote: max })).ok).toBe(true);
    expect(validateMySoundDraft(validDraft({ placeNote: `${max}가` })).errors.placeNote).toBeTruthy();
  });

  it('태그는 1~3개이고 허용 목록만 쓸 수 있으며 중복은 안 된다', () => {
    expect(validateMySoundDraft(validDraft({ tags: [] })).errors.tags).toBeTruthy();
    expect(validateMySoundDraft(validDraft({ tags: ['물'] })).ok).toBe(true);
    expect(validateMySoundDraft(validDraft({ tags: ['자연', '물', '거리'] })).ok).toBe(true);
    expect(validateMySoundDraft(validDraft({ tags: ['자연', '물', '거리', '교통'] })).errors.tags).toBeTruthy();
    expect(validateMySoundDraft(validDraft({ tags: ['없는태그'] })).errors.tags).toBeTruthy();
    expect(validateMySoundDraft(validDraft({ tags: ['물', '물'] })).errors.tags).toBeTruthy();
    expect(MY_SOUND_TAGS).toEqual(['자연', '물', '거리', '교통', '시장', '집', '동물', '축제', '기타']);
  });

  it('앞뒤 공백은 길이 계산에서 제외한다', () => {
    const max = '가'.repeat(MY_SOUND_LIMITS.title);
    expect(validateMySoundDraft(validDraft({ title: `  ${max}  ` })).ok).toBe(true);
  });
});

describe('cleanMySoundDraft / buildMySoundMeta / updateMySoundMeta', () => {
  it('공백을 정리하고 허용 태그만 남기며 중복을 없앤다', () => {
    const cleaned = cleanMySoundDraft({
      title: '  비 오는 창가  ',
      description: '  설명  ',
      tags: ['물', '없는태그', '물', '집'],
      placeNote: '  공원  ',
    });
    expect(cleaned).toEqual({
      title: '비 오는 창가',
      description: '설명',
      tags: ['물', '집'],
      placeNote: '공원',
    });
  });

  it('buildMySoundMeta는 길이를 0.1초 단위 10초 상한으로 정리한다', () => {
    const meta = buildMySoundMeta({
      id: 'abc',
      createdAt: 1700000000000,
      durationSec: 10.08,
      mime: 'audio/webm;codecs=opus',
      sizeBytes: 50000,
      draft: validDraft({ title: '  제목  ' }),
    });
    expect(meta).toEqual({
      id: 'abc',
      title: '제목',
      description: '빗방울이 창틀에 떨어지는 소리',
      tags: ['물', '집'],
      placeNote: '우리 동네 창가',
      durationSec: 10,
      mime: 'audio/webm;codecs=opus',
      sizeBytes: 50000,
      createdAt: 1700000000000,
    });
  });

  it('updateMySoundMeta는 녹음 정보를 그대로 두고 메모만 고친다', () => {
    const base = buildMySoundMeta({
      id: 'id-1',
      createdAt: 100,
      durationSec: 4.2,
      mime: 'audio/mp4',
      sizeBytes: 1234,
      draft: validDraft(),
    });
    const updated = updateMySoundMeta(base, {
      title: '새 제목',
      description: '새 설명',
      tags: ['자연'],
      placeNote: '',
    });
    expect(updated.id).toBe('id-1');
    expect(updated.createdAt).toBe(100);
    expect(updated.durationSec).toBe(4.2);
    expect(updated.sizeBytes).toBe(1234);
    expect(updated.title).toBe('새 제목');
    expect(updated.tags).toEqual(['자연']);
  });

  it('toMySoundMeta는 blob을 뺀다', () => {
    const record: MySoundRecord = {
      ...buildMySoundMeta({
        id: 'id-2',
        createdAt: 5,
        durationSec: 3,
        mime: 'audio/webm',
        sizeBytes: 10,
        draft: validDraft(),
      }),
      blob: new Blob(['abc'], { type: 'audio/webm' }),
    };
    const meta = toMySoundMeta(record);
    expect('blob' in meta).toBe(false);
    expect(meta.id).toBe('id-2');
  });
});

describe('녹음 길이와 시도 횟수', () => {
  it('1초 미만 녹음은 거부한다', () => {
    expect(validateRecordedDuration(0)).toBe(TOO_SHORT_MESSAGE);
    expect(validateRecordedDuration(0.99)).toBe(TOO_SHORT_MESSAGE);
    expect(validateRecordedDuration(Number.NaN)).toBe(TOO_SHORT_MESSAGE);
    expect(validateRecordedDuration(1)).toBeNull();
    expect(validateRecordedDuration(10)).toBeNull();
    expect(validateRecordedDuration(10.4)).toBeNull();
    expect(validateRecordedDuration(11)).toBeTruthy();
  });

  it('clampDurationSec는 0.1초 단위로 반올림하고 10초를 넘지 않는다', () => {
    expect(clampDurationSec(10.8)).toBe(10);
    expect(clampDurationSec(4.26)).toBe(4.3);
    expect(clampDurationSec(0.98)).toBe(1);
    expect(clampDurationSec(-3)).toBe(0);
    expect(clampDurationSec(Number.NaN)).toBe(0);
  });

  it('다시 녹음은 모두 3회까지 시도할 수 있다', () => {
    expect(remainingAttempts(0)).toBe(3);
    expect(remainingAttempts(1)).toBe(2);
    expect(remainingAttempts(2)).toBe(1);
    expect(remainingAttempts(3)).toBe(0);
    expect(remainingAttempts(7)).toBe(0);
  });

  it('formatDuration은 m:ss 형식이다', () => {
    expect(formatDuration(10)).toBe('0:10');
    expect(formatDuration(9.6)).toBe('0:10');
    expect(formatDuration(4.2)).toBe('0:04');
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(61)).toBe('1:01');
    expect(formatDuration(-1)).toBe('0:00');
  });
});

describe('최대 20개와 정리', () => {
  const make = (id: string, createdAt: number): MySoundRecord => ({
    ...buildMySoundMeta({
      id,
      createdAt,
      durationSec: 3,
      mime: 'audio/webm',
      sizeBytes: 100,
      draft: validDraft({ title: id }),
    }),
    blob: new Blob(['x']),
  });

  it('20개가 되면 가장 오래된 우표를 지울지 확인해야 한다', () => {
    expect(needsEviction(0)).toBe(false);
    expect(needsEviction(19)).toBe(false);
    expect(needsEviction(20)).toBe(true);
    expect(needsEviction(21)).toBe(true);
  });

  it('oldestMySound는 createdAt이 가장 작은 우표를 찾는다', () => {
    expect(oldestMySound([])).toBeNull();
    const records = [make('b', 200), make('c', 100), make('a', 50)];
    expect(oldestMySound(records)?.id).toBe('a');
    expect(oldestMySound([make('z', 5), make('y', 5)])?.id).toBe('y');
  });

  it('sortMySounds는 최신 순으로 정렬하고 원본을 바꾸지 않는다', () => {
    const records = [make('a', 100), make('b', 300), make('c', 200)];
    const sorted = sortMySounds(records);
    expect(sorted.map((record) => record.id)).toEqual(['b', 'c', 'a']);
    expect(records.map((record) => record.id)).toEqual(['a', 'b', 'c']);
  });

  it('isQuotaError는 저장 공간 부족 오류를 알아본다', () => {
    const quota = new Error('quota');
    quota.name = 'QuotaExceededError';
    expect(isQuotaError(quota)).toBe(true);
    expect(isQuotaError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' })).toBe(true);
    expect(isQuotaError({ code: 22 })).toBe(true);
    expect(isQuotaError({ code: 1014 })).toBe(true);
    expect(isQuotaError(new Error('The quota has been exceeded.'))).toBe(true);
    expect(isQuotaError(new Error('network down'))).toBe(false);
    expect(isQuotaError(null)).toBe(false);
    expect(isQuotaError('quota')).toBe(false);
    expect(QUOTA_MESSAGE).toContain('저장 공간이 부족');
  });
});
