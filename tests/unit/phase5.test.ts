import { describe, expect, it } from 'vitest';
import { waveformForStamp } from '../../src/audio/waveform';
import { ALL_PACKS, MAIN_PACK_ID, THEME_PACKS, getPackById, isThemePackId } from '../../src/data/theme-packs';
import { stampsPack } from '../../src/data/stamps-pack';
import { buildChoices, pickSessionStamps } from '../../src/domain/quiz';
import { validateStampPack } from '../../src/domain/stamps';
import {
  NOTE_LIMITS,
  buildNote,
  emptyNote,
  hasNoteContent,
  normalizeNote,
  normalizeNotesMap,
} from '../../src/domain/notes';
import {
  formatDateKeyLabel,
  formatMonthLabel,
  groupSoundsByDate,
  latestRecordDateInMonth,
  localDateKey,
  monthCalendar,
} from '../../src/domain/calendar';
import { sanitizeCardFilename } from '../../src/export/card';
import { STORAGE_KEYS, collectionKey } from '../../src/storage/local';
import { REGION_IDS } from '../../src/domain/regions';

const themeOptions = { expectedCount: 12, stampsPerRegion: null, requireIdRegionPrefix: false };

describe('Phase 5 테마 소리 팩', () => {
  it('테마 팩은 4종이고 각 12개 우표가 6개 권역에 2개씩 들어 있다', () => {
    expect(THEME_PACKS).toHaveLength(4);
    expect(THEME_PACKS.map((pack) => pack.title)).toEqual(['바다 소리 12', '숲과 새 12', '도시의 하루 12', '축제와 음악 12']);
    expect(ALL_PACKS).toHaveLength(5);
    const allIds = new Set<string>();
    const allPackIds = new Set<string>();
    for (const pack of ALL_PACKS) {
      expect(allPackIds.has(pack.packId)).toBe(false);
      allPackIds.add(pack.packId);
      for (const stamp of pack.stamps) {
        expect(allIds.has(stamp.id)).toBe(false);
        allIds.add(stamp.id);
      }
    }
    expect(allIds.size).toBe(78);
    for (const pack of THEME_PACKS) {
      expect(pack.stamps).toHaveLength(12);
      for (const regionId of REGION_IDS) {
        expect(pack.stamps.filter((stamp) => stamp.region === regionId)).toHaveLength(2);
      }
    }
  });

  it('테마 팩도 기본 팩과 같은 검증 규칙을 통과한다', () => {
    for (const pack of THEME_PACKS) {
      const result = validateStampPack(pack, undefined, themeOptions);
      expect(result.ok, result.ok ? '' : result.errors.join('\n')).toBe(true);
      // 기본 검증(30개·권역별 5개)으로는 테마 팩이 거부된다
      expect(validateStampPack(pack).ok).toBe(false);
    }
    expect(stampsPack.stamps).toHaveLength(30);
  });

  it('테마 팩의 우표 ID는 모두 파형 데이터를 갖고 있다', () => {
    for (const pack of THEME_PACKS) {
      for (const stamp of pack.stamps) {
        const peaks = waveformForStamp(stamp.id);
        expect(peaks).toHaveLength(120);
        expect(Math.max(...peaks)).toBeGreaterThan(0.5);
      }
    }
  });

  it('테마 팩에서도 5문제 추리 세션과 4지선다 보기를 만들 수 있다', () => {
    for (const pack of THEME_PACKS) {
      const picked = pickSessionStamps(pack.stamps, [], 5, 4242);
      expect(picked).toHaveLength(5);
      expect(new Set(picked.map((stamp) => stamp.id)).size).toBe(5);
      expect(new Set(picked.map((stamp) => stamp.region)).size).toBe(5);
      const choices = buildChoices(picked[0], pack.stamps, 99);
      expect(choices).toHaveLength(4);
      expect(choices.map((choice) => choice.id)).toContain(picked[0].region);
      expect(new Set(choices.map((choice) => choice.id)).size).toBe(4);
    }
  });

  it('packId로 팩을 찾고 모르는 값은 기본 팩으로 돌아간다', () => {
    expect(getPackById('theme-ocean-v1').title).toBe('바다 소리 12');
    expect(getPackById('theme-festival-v1').title).toBe('축제와 음악 12');
    expect(getPackById(MAIN_PACK_ID).packId).toBe(stampsPack.packId);
    expect(getPackById('nope').packId).toBe(MAIN_PACK_ID);
    expect(getPackById(null).packId).toBe(MAIN_PACK_ID);
    expect(isThemePackId('theme-forest-v1')).toBe(true);
    expect(isThemePackId(MAIN_PACK_ID)).toBe(false);
  });

  it('팩별 우표첩 저장 키는 기본 키와 분리된다', () => {
    expect(collectionKey(MAIN_PACK_ID, MAIN_PACK_ID)).toBe(STORAGE_KEYS.collection);
    expect(collectionKey('theme-ocean-v1', MAIN_PACK_ID)).toBe('sound-postcards:v1:collection:theme-ocean-v1');
  });
});

describe('소리 감상 노트 규칙', () => {
  it('빈 노트는 내용이 없다', () => {
    const note = emptyNote();
    expect(hasNoteContent(note)).toBe(false);
    expect(note.elements).toEqual(['', '', '']);
    expect(note.scene).toBe('');
  });

  it('앞뒤 공백을 지우고 길이를 제한한다', () => {
    const long = '가'.repeat(60);
    const note = normalizeNote({
      elements: [`  ${long}  `, '물결 소리', 123],
      scene: `  ${'나'.repeat(200)}  `,
      updatedAt: 12345,
    });
    expect(Array.from(note.elements[0])).toHaveLength(NOTE_LIMITS.element);
    expect(note.elements[1]).toBe('물결 소리');
    expect(note.elements[2]).toBe('');
    expect(Array.from(note.scene)).toHaveLength(NOTE_LIMITS.scene);
    expect(note.updatedAt).toBe(12345);
  });

  it('손상된 노트 값은 빈 노트로 바꾼다', () => {
    expect(normalizeNote(null)).toEqual(emptyNote());
    expect(normalizeNote('oops')).toEqual(emptyNote());
    expect(normalizeNote({ elements: 'nope', scene: 42 })).toEqual(emptyNote());
  });

  it('buildNote는 갱신 시각을 기록하고 내용 유무를 판단한다', () => {
    const note = buildNote({ elements: ['물결 소리', '', ''], scene: '' }, 777);
    expect(note.updatedAt).toBe(777);
    expect(hasNoteContent(note)).toBe(true);
    expect(hasNoteContent(buildNote({ elements: ['  ', '', ''], scene: '  ' }))).toBe(false);
  });

  it('노트 모음에서 손상된 항목과 빈 노트를 걸러낸다', () => {
    const map = normalizeNotesMap({
      'europe-01': { elements: ['새소리', '', ''], scene: '숲', updatedAt: 5 },
      'europe-02': { elements: ['', '', ''], scene: '' },
      'europe-03': 'broken',
      'europe-04': null,
    });
    expect(Object.keys(map)).toEqual(['europe-01']);
    expect(map['europe-01'].scene).toBe('숲');
    expect(normalizeNotesMap(null)).toEqual({});
    expect(normalizeNotesMap([])).toEqual({});
  });
});

describe('내 우표 달력 규칙', () => {
  it('2026년 12월 달력은 일요일 시작 5주(35칸)이고 1일이 화요일 자리에 온다', () => {
    const weeks = monthCalendar(2026, 11);
    expect(weeks).toHaveLength(5);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    // 2026-12-01은 화요일 → 일(0), 월(1)은 빈칸, 화(2)가 1일
    expect(weeks[0][0]).toEqual({ dateStr: null, day: null });
    expect(weeks[0][1]).toEqual({ dateStr: null, day: null });
    expect(weeks[0][2]).toEqual({ dateStr: '2026-12-01', day: 1 });
    expect(weeks[4][2]).toEqual({ dateStr: '2026-12-29', day: 29 });
    expect(weeks[4][4]).toEqual({ dateStr: '2026-12-31', day: 31 });
    expect(weeks[4][5]).toEqual({ dateStr: null, day: null });
  });

  it('2월과 윤년을 처리한다', () => {
    const feb2026 = monthCalendar(2026, 1).flat().filter((cell) => cell.day !== null);
    expect(feb2026).toHaveLength(28);
    const feb2028 = monthCalendar(2028, 1).flat().filter((cell) => cell.day !== null);
    expect(feb2028).toHaveLength(29);
  });

  it('타임스탬프를 로컬 날짜 키로 바꾸고 날짜별로 최신순 묶음을 만든다', () => {
    const day1 = new Date(2026, 11, 30, 9, 0).getTime();
    const day1b = new Date(2026, 11, 30, 20, 0).getTime();
    const day2 = new Date(2026, 11, 31, 8, 0).getTime();
    expect(localDateKey(day1)).toBe('2026-12-30');
    const grouped = groupSoundsByDate([
      { id: 'a', createdAt: day1 },
      { id: 'b', createdAt: day2 },
      { id: 'c', createdAt: day1b },
    ]);
    expect(grouped['2026-12-30'].map((r) => r.id)).toEqual(['c', 'a']);
    expect(grouped['2026-12-31'].map((r) => r.id)).toEqual(['b']);
  });

  it('그 달에서 가장 최근 기록 날짜를 찾는다', () => {
    const records = [
      { createdAt: new Date(2026, 11, 3, 10, 0).getTime() },
      { createdAt: new Date(2026, 11, 30, 10, 0).getTime() },
      { createdAt: new Date(2026, 11, 15, 10, 0).getTime() },
      { createdAt: new Date(2027, 0, 5, 10, 0).getTime() },
    ];
    expect(latestRecordDateInMonth(records, 2026, 11)).toBe('2026-12-30');
    expect(latestRecordDateInMonth(records, 2026, 10)).toBeNull();
    expect(latestRecordDateInMonth([], 2026, 11)).toBeNull();
  });

  it('월·날짜 라벨을 한국어로 만든다', () => {
    expect(formatMonthLabel(2026, 11)).toBe('2026년 12월');
    expect(formatDateKeyLabel('2026-12-30')).toBe('2026년 12월 30일 (수)');
    expect(formatDateKeyLabel('broken')).toBe('broken');
  });
});

describe('내 소리 카드 파일 이름', () => {
  it('사용할 수 없는 문자를 바꾸고 빈 제목에는 기본 이름을 쓴다', () => {
    expect(sanitizeCardFilename('비 오는 창가')).toBe('sound-postcard-비 오는 창가.png');
    expect(sanitizeCardFilename('a/b:c*?"<>|')).toBe('sound-postcard-a b c.png');
    expect(sanitizeCardFilename('   ')).toBe('sound-postcard-my-sound.png');
    expect(sanitizeCardFilename('가'.repeat(60))).toBe(`sound-postcard-${'가'.repeat(28)}.png`);
    expect(sanitizeCardFilename('소리', 'school-poster')).toBe('school-poster-소리.png');
  });
});
