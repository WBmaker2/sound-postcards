import { afterEach, describe, expect, it } from 'vitest';
import { encodeWavPcm16 } from '../../src/audio/trim';
import { HELP_SECTIONS } from '../../src/data/help-content';
import { TEACHER_CONTENT } from '../../src/data/teacher-content';
import { UPDATES } from '../../src/data/updates';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  base64ToBytes,
  blobToBase64,
  createBackupFile,
  parseBackup,
  serializeBackup,
  type BackupData,
} from '../../src/domain/backup';
import { MY_SOUND_LIMITS } from '../../src/domain/my-sounds';
import { buildLessonKitHtml } from '../../src/export/lesson-kit';
import { getLanguage, setLanguage, t } from '../../src/i18n';

afterEach(() => {
  setLanguage('ko');
});

describe('WAV 인코더 (녹음 다듬기)', () => {
  it('16-bit 모노 PCM WAV 헤더와 샘플을 올바르게 쓴다', async () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1, 2, -2]);
    const blob = encodeWavPcm16(samples, 16000);
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(44 + samples.length * 2);
    const view = new DataView(await blob.arrayBuffer());
    const ascii = (offset: number, length: number) =>
      Array.from({ length }, (_, i) => String.fromCharCode(view.getUint8(offset + i))).join('');
    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(12, 4)).toBe('fmt ');
    expect(ascii(36, 4)).toBe('data');
    expect(view.getUint32(4, true)).toBe(36 + samples.length * 2);
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(16000 * 2);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(samples.length * 2);
    // 0, 0.5, -0.5, 1(클램프), -1(클램프), 2→1, -2→-1
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(Math.round(0.5 * 0x7fff));
    expect(view.getInt16(48, true)).toBe(Math.round(-0.5 * 0x8000));
    expect(view.getInt16(50, true)).toBe(0x7fff);
    expect(view.getInt16(52, true)).toBe(-0x8000);
    expect(view.getInt16(54, true)).toBe(0x7fff);
    expect(view.getInt16(56, true)).toBe(-0x8000);
  });

  it('빈 샘플도 유효한 WAV(44바이트)를 만든다', () => {
    const blob = encodeWavPcm16(new Float32Array([]), 8000);
    expect(blob.size).toBe(44);
  });
});

describe('백업·복원 직렬화', () => {
  function sampleData(): BackupData {
    const blob = new Blob([new Uint8Array([1, 2, 3, 4, 250, 0, 128])], { type: 'audio/webm' });
    return {
      settings: {
        volume: 42,
        fontSize: 'xl',
        theme: 'dark',
        highContrast: true,
        reducedMotion: true,
        language: 'en',
      },
      collections: {
        main: { stampIds: ['east-asia-01', 'europe-02'], collectedAt: { 'east-asia-01': 100, 'europe-02': 200 } },
        themes: {
          'theme-ocean-v1': { stampIds: ['theme-ocean-01'], collectedAt: { 'theme-ocean-01': 300 } },
        },
      },
      notes: {
        'east-asia-01': { elements: ['바람', '대나무', '새'], scene: '숲속 산책', updatedAt: 50 },
      },
      mySounds: [
        {
          id: 'my-1',
          title: '비 오는 창가',
          description: '빗방울 소리',
          tags: ['자연', '물'],
          placeNote: '우리 동네',
          durationSec: 5.4,
          mime: 'audio/webm',
          sizeBytes: 7,
          createdAt: 123456,
          blob,
        },
      ],
    };
  }

  const valid = {
    mainIds: ['east-asia-01', 'europe-02', 'unknown-removed'],
    themeIds: {
      'theme-ocean-v1': ['theme-ocean-01', 'theme-ocean-02'],
      'theme-forest-v1': ['theme-forest-01'],
    },
  };

  it('Base64 변환은 바이너리를 그대로 되돌린다', async () => {
    const bytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
    const b64 = await blobToBase64(new Blob([bytes]));
    const back = base64ToBytes(b64);
    expect(back).not.toBeNull();
    expect(Array.from(back as Uint8Array)).toEqual(Array.from(bytes));
    expect(base64ToBytes('not base64!!')).toBeNull();
    expect(base64ToBytes('')).toBeNull();
  });

  it('백업 파일을 만들고 다시 읽으면 데이터가 복원된다', async () => {
    const data = sampleData();
    const file = await createBackupFile(data, Date.UTC(2026, 11, 30, 12));
    expect(file.format).toBe(BACKUP_FORMAT);
    expect(file.version).toBe(BACKUP_VERSION);
    expect(file.exportedAt).toMatch(/^2026-12-30T/);
    expect(file.mySounds[0].audioBase64).toBeTruthy();

    const text = await serializeBackup(data, Date.UTC(2026, 11, 30, 12));
    const parsed = await parseBackup(text, valid);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.settings).toEqual(data.settings);
    expect(parsed.data.collections.main).toEqual(data.collections.main);
    expect(parsed.data.collections.themes['theme-ocean-v1']).toEqual(data.collections.themes['theme-ocean-v1']);
    expect(parsed.data.collections.themes['theme-forest-v1']).toEqual({ stampIds: [], collectedAt: {} });
    expect(parsed.data.notes).toEqual(data.notes);
    expect(parsed.data.mySounds).toHaveLength(1);
    const restored = parsed.data.mySounds[0];
    expect(restored.title).toBe('비 오는 창가');
    expect(restored.tags).toEqual(['자연', '물']);
    expect(restored.blob.type).toBe('audio/webm');
    expect(Array.from(new Uint8Array(await restored.blob.arrayBuffer()))).toEqual([1, 2, 3, 4, 250, 0, 128]);
  });

  it('현재 앱에 없는 우표 ID·노트는 걸러 내고 빈 내 우표도 허용한다', async () => {
    const data = sampleData();
    data.collections.main.stampIds.push('removed-stamp');
    data.notes['removed-stamp'] = { elements: ['x', '', ''], scene: '', updatedAt: 1 };
    data.mySounds = [];
    const parsed = await parseBackup(JSON.stringify(await createBackupFile(data)), valid);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.collections.main.stampIds).toEqual(['east-asia-01', 'europe-02']);
    expect(parsed.data.collections.themes['theme-forest-v1'].stampIds).toEqual([]);
    expect(parsed.data.notes['removed-stamp']).toBeUndefined();
    expect(parsed.data.notes['east-asia-01']).toBeTruthy();
    expect(parsed.data.mySounds).toEqual([]);
  });

  it('잘못된 백업 파일은 형식 오류이며 아무 데이터도 돌려주지 않는다', async () => {
    expect(await parseBackup('not json', valid)).toEqual({ ok: false, error: 'invalid' });
    expect(await parseBackup('{}', valid)).toEqual({ ok: false, error: 'invalid' });
    const base = JSON.parse(await serializeBackup(sampleData()));
    const variants: unknown[] = [
      { ...base, format: 'other' },
      { ...base, version: 2 },
      { ...base, exportedAt: 'not-a-date' },
      { ...base, mySounds: [{ ...base.mySounds[0], audioBase64: '@@@@' }] },
      { ...base, mySounds: [{ ...base.mySounds[0], tags: [] }] },
      { ...base, mySounds: [{ ...base.mySounds[0], tags: ['없는태그'] }] },
      { ...base, mySounds: [{ ...base.mySounds[0], title: 'a'.repeat(25) }] },
      { ...base, mySounds: [{ ...base.mySounds[0], durationSec: 0.2 }] },
      { ...base, mySounds: [base.mySounds[0], base.mySounds[0]] },
      { ...base, mySounds: Array.from({ length: MY_SOUND_LIMITS.maxCount + 1 }, (_, i) => ({ ...base.mySounds[0], id: `my-${i}` })) },
    ];
    for (const variant of variants) {
      expect(await parseBackup(JSON.stringify(variant), valid)).toEqual({ ok: false, error: 'invalid' });
    }
  });
});

describe('수업 자료·도움말·업데이트 내역 언어 일치', () => {
  it('교사용 수업 콘텐츠는 한국어·영어 구조와 길이가 같고 새 자료가 들어 있다', () => {
    const ko = TEACHER_CONTENT.ko;
    const en = TEACHER_CONTENT.en;
    expect(ko.steps).toHaveLength(4);
    expect(en.steps).toHaveLength(4);
    expect(ko.variants.map((v) => v.items.length)).toEqual(en.variants.map((v) => v.items.length));
    expect(ko.variants).toHaveLength(3);
    expect(en.variants).toHaveLength(3);
    expect(ko.subjects).toHaveLength(5);
    expect(en.subjects).toHaveLength(5);
    expect(ko.worksheet.selfChecks.length).toBeGreaterThanOrEqual(4);
    expect(ko.worksheet.selfChecks).toHaveLength(en.worksheet.selfChecks.length);
    expect(ko.worksheet.compareTitle.length).toBeGreaterThan(0);
    expect(en.worksheet.compareTitle.length).toBeGreaterThan(0);
    expect(ko.actions.kit.length).toBeGreaterThan(0);
    expect(en.actions.classroom.length).toBeGreaterThan(0);
    expect(ko.kitNote.length).toBeGreaterThan(0);
    expect(en.kitNote.length).toBeGreaterThan(0);
  });

  it('도움말과 업데이트 내역은 한국어·영어 항목 수가 같다', () => {
    expect(HELP_SECTIONS.ko).toHaveLength(HELP_SECTIONS.en.length);
    expect(HELP_SECTIONS.ko.length).toBeGreaterThanOrEqual(10);
    for (const entry of UPDATES) {
      expect(entry.items).toHaveLength(entry.itemsEn.length);
      expect(entry.items.every((item) => item.trim().length > 0)).toBe(true);
      expect(entry.itemsEn.every((item) => item.trim().length > 0 && !/[가-힣]/.test(item))).toBe(true);
    }
  });

  it('수업 꾸러미 HTML은 언어별로 완결된 정적 문서를 만든다', () => {
    const koHtml = buildLessonKitHtml('ko');
    expect(koHtml).toContain('<!doctype html>');
    expect(koHtml).toContain('<html lang="ko">');
    expect(koHtml).toContain(TEACHER_CONTENT.ko.worksheet.title);
    expect(koHtml).toContain(TEACHER_CONTENT.ko.worksheet.selfChecksTitle);
    expect(koHtml).toContain('바다 소리 12');
    expect(koHtml).not.toContain('<script');
    const enHtml = buildLessonKitHtml('en');
    expect(enHtml).toContain('<html lang="en">');
    expect(enHtml).toContain(TEACHER_CONTENT.en.worksheet.title);
    expect(enHtml).toContain('Ocean Sounds 12');
    expect(enHtml).not.toContain('<script');
    // 사용자 입력이 아닌 정적 콘텐츠만 들어가고, 위험한 태그가 그대로 들어가지 않는다
    expect(enHtml).not.toMatch(/<script|onerror=/i);
  });
});

describe('v0.4.0 새 UI 문구', () => {
  it('수업 모드·포트폴리오·백업 문구가 언어별로 있다', () => {
    expect(t('classroom.title')).toBe('수업 모드');
    setLanguage('en');
    expect(getLanguage()).toBe('en');
    expect(t('classroom.title')).toBe('Classroom Mode');
    expect(t('portfolio.title')).toBe('My Sound Portfolio');
    expect(t('settings.backupTitle')).toBe('Backup & Restore');
    expect(t('exp.countryHeading')).toContain('Which country');
    expect(t('update.reload')).toBe('Reload to Update');
  });
});
