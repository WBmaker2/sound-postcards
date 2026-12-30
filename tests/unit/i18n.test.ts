import { afterEach, describe, expect, it } from 'vitest';
import { stampsPack } from '../../src/data/stamps-pack';
import { PLACE_EN, STAMP_TRANSLATIONS_EN } from '../../src/data/stamp-translations';
import { ALL_PACKS, THEME_PACKS } from '../../src/data/theme-packs';
import { LICENSE_LABELS, PLACE_TYPE_LABELS } from '../../src/domain/stamps';
import { validateMySoundDraft, validateRecordedDuration, MY_SOUND_TAGS } from '../../src/domain/my-sounds';
import { formatDateKeyLabel, formatMonthLabel } from '../../src/domain/calendar';
import { normalizeSettings } from '../../src/domain/settings';
import { describeWaveform } from '../../src/audio/waveform';
import { MESSAGES, getLanguage, setLanguage, t, tIn } from '../../src/i18n';
import {
  creatorName,
  formatDateKeyFull,
  formatDateLongFromKey,
  formatMonthName,
  formatShortDate,
  licenseName,
  localizePlace,
  modifiedNote,
  mySoundTagLabel,
  packShortName,
  packTitle,
  placeTypeName,
  regionMapLabel,
  regionName,
  regionPatternName,
  stampLocation,
  stampTagLabel,
  stampText,
  weekdayNames,
} from '../../src/i18n/content';
import type { PlaceType, RegionId, StampLicense } from '../../src/domain/types';

const ALL_STAMPS = ALL_PACKS.flatMap((pack) => pack.stamps);

afterEach(() => {
  setLanguage('ko');
});

describe('UI 문자열 사전', () => {
  it('한국어와 영어 사전이 같은 키를 모두 갖고 비어 있지 않다', () => {
    const koKeys = Object.keys(MESSAGES.ko).sort();
    const enKeys = Object.keys(MESSAGES.en).sort();
    expect(enKeys).toEqual(koKeys);
    for (const key of koKeys) {
      expect(MESSAGES.ko[key as keyof typeof MESSAGES.ko].trim().length, `ko ${key}`).toBeGreaterThan(0);
      expect(MESSAGES.en[key as keyof typeof MESSAGES.en].trim().length, `en ${key}`).toBeGreaterThan(0);
    }
  });

  it('t()는 현재 언어와 자리표시자를 따르고, 기본은 한국어다', () => {
    expect(getLanguage()).toBe('ko');
    expect(t('titles.settings')).toBe('설정 · 10초 소리 우표');
    setLanguage('en');
    expect(getLanguage()).toBe('en');
    expect(t('titles.settings')).toBe('Settings · Sound Postcards');
    expect(t('quiz.collectedNew', { total: 3, max: 30 })).toBe('Added to your album. (3 / 30)');
    expect(tIn('ko', 'quiz.collectedNew', { total: 3, max: 30 })).toBe('우표첩에 새로 붙였어요. (3 / 30)');
    // 없는 자리표시자는 그대로 둔다
    expect(t('quiz.collectedNew')).toContain('{total}');
  });
});

describe('우표 영어 번역', () => {
  it('5개 팩 78개 우표 모두 제목·힌트·해설·감상 포인트 영어 번역이 있다', () => {
    expect(ALL_PACKS).toHaveLength(5);
    expect(ALL_STAMPS).toHaveLength(78);
    expect(Object.keys(STAMP_TRANSLATIONS_EN)).toHaveLength(78);
    for (const stamp of ALL_STAMPS) {
      const tr = STAMP_TRANSLATIONS_EN[stamp.id];
      expect(tr, stamp.id).toBeTruthy();
      for (const field of ['title', 'hint', 'description', 'listeningPoint'] as const) {
        expect(tr[field].trim().length, `${stamp.id}.${field}`).toBeGreaterThan(10);
        expect(tr[field], `${stamp.id}.${field} 한글 잔존`).not.toMatch(/[가-힣]/);
      }
      expect(tr.title.startsWith('Sample · '), stamp.id).toBe(true);
      expect(stampText(stamp, 'title', 'en')).toBe(tr.title);
      expect(stampText(stamp, 'hint', 'en')).toBe(tr.hint);
      expect(stampText(stamp, 'description', 'en')).toBe(tr.description);
      expect(stampText(stamp, 'listeningPoint', 'en')).toBe(tr.listeningPoint);
      // 한국어는 원문 그대로
      expect(stampText(stamp, 'title', 'ko')).toBe(stamp.title);
    }
  });

  it('모든 나라·도시 이름 조각이 영어 위치 표기로 번역되고, 한국어는 원문 그대로다', () => {
    for (const stamp of ALL_STAMPS) {
      for (const part of `${stamp.country} · ${stamp.city}`.split(' · ')) {
        expect(PLACE_EN[part], part).toBeTruthy();
        expect(PLACE_EN[part]).not.toMatch(/[가-힣]/);
      }
      const enLocation = stampLocation(stamp, 'en');
      expect(enLocation, stamp.id).not.toMatch(/[가-힣]/);
      expect(enLocation).toBe(`${localizePlace(stamp.country, 'en')} · ${localizePlace(stamp.city, 'en')}`);
      expect(stampLocation(stamp, 'ko')).toBe(`${stamp.country} · ${stamp.city}`);
    }
  });

  it('권역·무늬·장소 유형·라이선스·태그 라벨을 영어로 바꾼다', () => {
    const regions: RegionId[] = ['east-asia', 'southeast-south-asia', 'europe', 'africa', 'americas', 'oceania'];
    for (const id of regions) {
      expect(regionName(id, 'ko').length).toBeGreaterThan(0);
      expect(regionName(id, 'en'), id).toMatch(/^[A-Za-z &]+$/);
      expect(regionMapLabel(id, 'en')).toMatch(/^[A-Za-z &]+$/);
      expect(regionPatternName(id, 'en')).toMatch(/^[A-Za-z ]+$/);
    }
    expect(regionName('europe', 'en')).toBe('Europe');
    expect(regionName('southeast-south-asia', 'en')).toBe('Southeast & South Asia');
    expect(regionMapLabel('southeast-south-asia', 'en')).toBe('SE & S Asia');

    const placeTypes = Object.keys(PLACE_TYPE_LABELS) as PlaceType[];
    for (const type of placeTypes) {
      expect(placeTypeName(type, 'ko')).toBe(PLACE_TYPE_LABELS[type]);
      expect(placeTypeName(type, 'en')).toMatch(/^[A-Za-z]+$/);
    }
    const licenses = Object.keys(LICENSE_LABELS) as StampLicense[];
    for (const lic of licenses) {
      expect(licenseName(lic, 'ko')).toBe(LICENSE_LABELS[lic]);
      expect(licenseName(lic, 'en')).toMatch(/^[A-Za-z0-9. ()-]+$/);
    }

    // 우표 태그는 한국어 데이터 값을 그대로 두고 화면 표기만 바꾼다
    expect(stampTagLabel('물', 'ko')).toBe('물');
    expect(stampTagLabel('물', 'en')).toBe('water');
    expect(stampTagLabel('축제', 'en')).toBe('festival');

    // 내 우표 태그 9종
    for (const tag of MY_SOUND_TAGS) {
      expect(mySoundTagLabel(tag, 'ko')).toBe(tag);
      expect(mySoundTagLabel(tag, 'en')).toMatch(/^[A-Za-z]+$/);
    }
    expect(mySoundTagLabel('자연', 'en')).toBe('Nature');
    expect(mySoundTagLabel('기타', 'en')).toBe('Other');
  });

  it('제작자·수정 내역·팩 이름을 영어로 보여 준다', () => {
    expect(ALL_PACKS).toHaveLength(5);
    for (const pack of ALL_PACKS) {
      expect(packTitle(pack, 'ko')).toBe(pack.title);
      expect(packTitle(pack, 'en'), pack.packId).not.toMatch(/[가-힣]/);
      expect(packShortName(pack, 'en'), pack.packId).not.toMatch(/[가-힣]/);
    }
    expect(packShortName(stampsPack, 'en')).toBe('World Sound Stamps');
    expect(packShortName(THEME_PACKS[0], 'en')).toBe('Ocean Sounds 12');
    const creator = ALL_STAMPS[0].creator;
    expect(creatorName(creator, 'ko')).toBe(creator);
    expect(creatorName(creator, 'en')).toBe('Sound Postcards team (synthetic sample sound)');
    const edited = ALL_STAMPS[0].modifiedNote;
    expect(modifiedNote(edited, 'ko')).toBe(edited);
    expect(modifiedNote(edited, 'en')).toContain('10 seconds');
  });
});

describe('영어 날짜·달력 표기', () => {
  it('홈·달력·내 우표 날짜가 언어별로 다르게 표시된다', () => {
    expect(formatDateLongFromKey('2026-12-30', 'ko')).toBe('12월 30일 수요일');
    expect(formatDateLongFromKey('2026-12-30', 'en')).toBe('Wednesday, December 30');
    expect(formatMonthLabel(2026, 11, 'ko')).toBe('2026년 12월');
    expect(formatMonthLabel(2026, 11, 'en')).toBe('December 2026');
    expect(formatMonthName(2026, 0, 'en')).toBe('January 2026');
    expect(formatDateKeyLabel('2026-12-30', 'ko')).toBe('2026년 12월 30일 (수)');
    expect(formatDateKeyLabel('2026-12-30', 'en')).toBe('December 30, 2026 (Wed)');
    expect(formatDateKeyFull('2026-12-30', 'ko')).toBe('2026년 12월 30일 (수)');
    expect(formatShortDate(new Date(2026, 11, 30).getTime(), 'ko')).toBe('2026. 12. 30.');
    expect(formatShortDate(new Date(2026, 11, 30).getTime(), 'en')).toBe('Dec 30, 2026');
    expect(weekdayNames('ko', 'short')).toEqual(['일', '월', '화', '수', '목', '금', '토']);
    expect(weekdayNames('en', 'short')).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(weekdayNames('en', 'long')[0]).toBe('Sunday');
  });
});

describe('영어 검증 메시지·파형 설명·설정', () => {
  it('내 우표 검증과 녹음 길이 안내가 선택한 언어로 나온다', () => {
    const empty = validateMySoundDraft({ title: '', description: '', tags: [], placeNote: '' }, 'en');
    expect(empty.ok).toBe(false);
    expect(empty.errors.title).toBe('Please enter a title.');
    expect(empty.errors.tags).toBe('Pick at least one tag.');
    const ko = validateMySoundDraft({ title: '', description: '', tags: [], placeNote: '' }, 'ko');
    expect(ko.errors.title).toBe('제목을 적어 주세요.');
    const longEn = validateMySoundDraft({ title: 'a'.repeat(100), description: 'b'.repeat(500), tags: ['자연', '자연'], placeNote: 'c'.repeat(100) }, 'en');
    expect(longEn.errors.title).toContain('24');
    expect(longEn.errors.description).toContain('80');
    expect(longEn.errors.tags).toBe('You can’t pick the same tag twice.');
    expect(longEn.errors.placeNote).toContain('30');
    expect(validateRecordedDuration(0, 'en')).toBe('Too short. Please record at least 1 second.');
    expect(validateRecordedDuration(12, 'en')).toBe('Recordings can’t be longer than 10 seconds.');
    expect(validateRecordedDuration(0, 'ko')).toBe('너무 짧아요. 1초 이상 녹음해 주세요.');
    expect(validateRecordedDuration(5, 'en')).toBeNull();
  });

  it('파형 설명이 언어를 따르고, 기본값은 한국어다', () => {
    expect(describeWaveform([0, 0, 0])).toBe('10초 파형이에요. 소리 크기가 아주 작게 보여요.');
    expect(describeWaveform([], 'en')).toBe('10-second waveform. No waveform data available.');
    expect(describeWaveform([0, 0, 0], 'en')).toBe('10-second waveform. The sound looks very quiet.');
    expect(describeWaveform([0.2, 0.2, 0.2, 0.9, 0.9, 0.9, 0.2, 0.2, 0.2], 'en')).toContain('loud in the middle');
    expect(describeWaveform([0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.9, 0.9, 0.9], 'en')).toContain('toward the end');
    expect(describeWaveform([0.9, 0.9, 0.9, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2], 'en')).toContain('fading');
    expect(describeWaveform([0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6], 'en')).toContain('fairly even');
    expect(describeWaveform([0.2, 0.2, 0.2, 0.9, 0.9, 0.9, 0.2, 0.2, 0.2], 'ko')).toContain('가운데에서');
  });

  it('설정 정규화는 language를 ko/en만 허용하고 기본은 ko다', () => {
    expect(normalizeSettings({}).language).toBe('ko');
    expect(normalizeSettings({ language: 'en' }).language).toBe('en');
    expect(normalizeSettings({ language: 'jp' }).language).toBe('ko');
    expect(normalizeSettings({ volume: 50, language: 'en' }).volume).toBe(50);
  });
});
