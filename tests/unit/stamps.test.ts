import { describe, expect, it } from 'vitest';
import { stampsPack } from '../../src/data/stamps-pack';
import {
  MAX_AUDIO_BYTES,
  STAMP_LIMITS,
  fnv1a,
  formatLocalDate,
  todayStamp,
  validateStampPack,
  type StampAudioInfo,
} from '../../src/domain/stamps';
import type { StampPack } from '../../src/domain/types';

function clonePack(): StampPack {
  return JSON.parse(JSON.stringify(stampsPack)) as StampPack;
}

function audioInfoForPack(override?: Record<string, StampAudioInfo>): Record<string, StampAudioInfo> {
  const info: Record<string, StampAudioInfo> = {};
  for (const stamp of stampsPack.stamps) {
    info[stamp.audioSrc] = { exists: true, sizeBytes: 60907 };
  }
  return { ...info, ...override };
}

function expectError(result: ReturnType<typeof validateStampPack>, fragment: string): void {
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.errors.join('\n')).toContain(fragment);
  }
}

describe('validateStampPack', () => {
  it('내장 예시 팩 30개는 모든 규칙을 통과한다', () => {
    expect(stampsPack.stamps).toHaveLength(30);
    const result = validateStampPack(stampsPack);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pack.packId).toBe('sound-postcards-sample-v1');
  });

  it('팩 형식과 버전이 맞아야 한다', () => {
    const pack = clonePack();
    (pack as unknown as { format: string }).format = 'other';
    (pack as unknown as { version: number }).version = 2;
    const result = validateStampPack(pack);
    expectError(result, 'format');
    expectError(result, 'version');
  });

  it('우표 개수가 30개가 아니면 실패한다', () => {
    const pack = clonePack();
    pack.stamps.pop();
    const result = validateStampPack(pack);
    expectError(result, '30개');
    expectError(result, '권역 "oceania"');
  });

  it('권역별 5개가 아니면 실패한다', () => {
    const pack = clonePack();
    const moved = pack.stamps.find((stamp) => stamp.region === 'africa');
    if (moved) moved.region = 'europe';
    const result = validateStampPack(pack);
    expectError(result, '권역 "africa"');
    expectError(result, '권역 "europe"');
  });

  it('ID가 중복되면 실패한다', () => {
    const pack = clonePack();
    pack.stamps[1].id = pack.stamps[0].id;
    expectError(validateStampPack(pack), '중복');
  });

  it('제목·힌트·해설·감상 포인트 길이를 넘으면 실패한다', () => {
    const pack = clonePack();
    pack.stamps[0].title = '가'.repeat(STAMP_LIMITS.title + 1);
    pack.stamps[1].hint = '가'.repeat(STAMP_LIMITS.hint + 1);
    pack.stamps[2].description = '가'.repeat(STAMP_LIMITS.description + 1);
    pack.stamps[3].listeningPoint = '가'.repeat(STAMP_LIMITS.listeningPoint + 1);
    const result = validateStampPack(pack);
    expectError(result, '제목');
    expectError(result, '힌트');
    expectError(result, '해설');
    expectError(result, '감상 포인트');
  });

  it('허용 밖 권역·장소유형·라이선스·태그를 거부한다', () => {
    const pack = clonePack();
    (pack.stamps[0] as unknown as { region: string }).region = 'mars';
    (pack.stamps[1] as unknown as { placeType: string }).placeType = 'space';
    (pack.stamps[2] as unknown as { license: string }).license = 'MIT';
    pack.stamps[3].tags = ['바람', '없는태그'];
    const result = validateStampPack(pack);
    expectError(result, '권역');
    expectError(result, '장소 유형');
    expectError(result, '라이선스');
    expectError(result, '태그');
  });

  it('tags는 2~3개이고 중복될 수 없다', () => {
    const pack = clonePack();
    pack.stamps[0].tags = ['바람'];
    pack.stamps[1].tags = ['바람', '숲', '자연', '물'];
    pack.stamps[2].tags = ['바람', '바람'];
    const result = validateStampPack(pack);
    expectError(result, '태그는 2~3개');
    expectError(result, '태그 "바람"가 중복');
  });

  it('CC-BY-4.0은 creator와 https sourceUrl이 필수다', () => {
    const pack1 = clonePack();
    pack1.stamps[0].license = 'CC-BY-4.0';
    pack1.stamps[0].sourceUrl = '';
    const r1 = validateStampPack(pack1);
    expectError(r1, 'CC-BY-4.0은 sourceUrl');

    const pack2 = clonePack();
    pack2.stamps[0].license = 'CC-BY-4.0';
    pack2.stamps[0].creator = '';
    pack2.stamps[0].sourceUrl = 'https://example.org/sound/1';
    expectError(validateStampPack(pack2), 'CC-BY-4.0은 creator');

    const pack3 = clonePack();
    pack3.stamps[0].license = 'CC-BY-4.0';
    pack3.stamps[0].sourceUrl = 'https://example.org/sound/1';
    expect(validateStampPack(pack3).ok).toBe(true);
  });

  it('written-consent는 consentRecordId가 필수다', () => {
    const pack = clonePack();
    pack.stamps[0].license = 'written-consent';
    expectError(validateStampPack(pack), 'consentRecordId');
    pack.stamps[0].consentRecordId = 'CONSENT-2026-001';
    expect(validateStampPack(pack).ok).toBe(true);
  });

  it('sourceUrl은 https:// 주소여야 하고 recordedAt 형식을 검사한다', () => {
    const pack = clonePack();
    pack.stamps[0].sourceUrl = 'http://example.org/sound';
    pack.stamps[1].recordedAt = '2024년';
    const result = validateStampPack(pack);
    expectError(result, 'https://');
    expectError(result, 'recordedAt');
  });

  it('audioSrc는 /audio/stamps/*.ogg 또는 .mp3만 허용한다', () => {
    const pack = clonePack();
    pack.stamps[0].audioSrc = '/audio/stamps/east-asia-01.m4a';
    pack.stamps[1].audioSrc = 'https://evil.example/sound.mp3';
    pack.stamps[2].audioSrc = '/audio/stamps/../secret.ogg';
    const result = validateStampPack(pack);
    expectError(result, 'audioSrc');
  });

  it('durationSec은 8~10 사이여야 한다', () => {
    const pack = clonePack();
    pack.stamps[0].durationSec = 7.9;
    pack.stamps[1].durationSec = 10.1;
    const result = validateStampPack(pack);
    expectError(result, 'durationSec');
  });

  it('예시 팩이면 모든 우표 제목·국가·도시에 "예시"가 있어야 한다', () => {
    const pack1 = clonePack();
    pack1.stamps[0].title = '대나무 숲 바람';
    expectError(validateStampPack(pack1), '예시');

    const pack2 = clonePack();
    pack2.stamps[0].title = '예시 · 대나무 숲 바람';
    pack2.stamps[0].country = '한국';
    expectError(validateStampPack(pack2), 'country에 "예시"');

    const pack3 = clonePack();
    pack3.stamps[0].city = '담양';
    expectError(validateStampPack(pack3), 'city에 "예시"');
  });

  it('지역 비하·재난 소비 같은 금칙어를 거부한다', () => {
    const pack = clonePack();
    pack.stamps[0].description = '빈곤한 마을의 슬픈 소리예요.';
    expectError(validateStampPack(pack), '빈곤');

    const pack2 = clonePack();
    pack2.stamps[0].hint = '전쟁이 들리는 소리';
    expectError(validateStampPack(pack2), '전쟁');
  });

  it('country와 city가 비어 있으면 실패한다', () => {
    const pack = clonePack();
    pack.stamps[0].country = '   ';
    pack.stamps[1].city = '';
    const result = validateStampPack(pack);
    expectError(result, 'country가 비어');
    expectError(result, 'city가 비어');
  });

  it('audioInfo를 넘기면 파일 존재와 용량(120KB 이하)을 검사한다', async () => {
    const okInfo = audioInfoForPack();
    expect(validateStampPack(stampsPack, okInfo).ok).toBe(true);

    const missing = audioInfoForPack({ [stampsPack.stamps[0].audioSrc]: { exists: false, sizeBytes: 0 } });
    expectError(validateStampPack(stampsPack, missing), '오디오 파일');

    const tooBig = audioInfoForPack({ [stampsPack.stamps[1].audioSrc]: { exists: true, sizeBytes: MAX_AUDIO_BYTES + 1 } });
    expectError(validateStampPack(stampsPack, tooBig), '120KB');
  });

  it('스키마가 아닌 값은 오류 목록으로 돌려준다', () => {
    expect(validateStampPack(null).ok).toBe(false);
    expect(validateStampPack('hello').ok).toBe(false);
    const noStamps = validateStampPack({ ...clonePack(), stamps: 'nope' });
    expectError(noStamps, 'stamps');
  });
});

describe('todayStamp', () => {
  it('같은 날짜면 같은 우표를 돌려준다', () => {
    const a = todayStamp(stampsPack.stamps, '2026-12-30');
    const b = todayStamp(stampsPack.stamps, '2026-12-30');
    expect(a.id).toBe(b.id);
    expect(stampsPack.stamps).toContain(a);
  });

  it('날짜가 바뀌면 여러 우표에 고루 퍼진다', () => {
    const seen = new Set<string>();
    const start = new Date(2026, 0, 1);
    for (let i = 0; i < 120; i++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      seen.add(todayStamp(stampsPack.stamps, formatLocalDate(date)).id);
    }
    expect(seen.size).toBeGreaterThanOrEqual(20);
  });

  it('우표가 1개면 날짜와 상관없이 그 우표를 돌려준다', () => {
    const only = stampsPack.stamps[5];
    expect(todayStamp([only], '2026-12-30').id).toBe(only.id);
    expect(todayStamp([only], '2027-01-01').id).toBe(only.id);
  });

  it('우표가 없으면 오류를 낸다', () => {
    expect(() => todayStamp([], '2026-12-30')).toThrow();
  });

  it('fnv1a는 같은 입력에 같은 양의 정수를 돌려준다', () => {
    const h1 = fnv1a('2026-12-30');
    const h2 = fnv1a('2026-12-30');
    expect(h1).toBe(h2);
    expect(h1).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(h1)).toBe(true);
    expect(fnv1a('2026-12-31')).not.toBe(h1);
  });

  it('formatLocalDate는 로컬 날짜를 YYYY-MM-DD로 만든다', () => {
    expect(formatLocalDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(formatLocalDate(new Date(2026, 11, 30))).toBe('2026-12-30');
  });
});
