import { getLanguage, tIn, type Language } from '../i18n';
import type { MySoundMeta, MySoundRecord } from './types';

export const MY_SOUND_TAGS = ['자연', '물', '거리', '교통', '시장', '집', '동물', '축제', '기타'] as const;
export type MySoundTag = (typeof MY_SOUND_TAGS)[number];

export const MY_SOUND_LIMITS = {
  title: 24,
  description: 80,
  placeNote: 30,
  tagsMin: 1,
  tagsMax: 3,
  minDurationSec: 1,
  maxDurationSec: 10,
  maxCount: 20,
  maxAttempts: 3,
} as const;

export const TOO_SHORT_MESSAGE = '너무 짧아요. 1초 이상 녹음해 주세요.';
export const QUOTA_MESSAGE = '이 기기 저장 공간이 부족해요. 오래된 내 우표를 정리해 주세요.';
export const IDB_UNAVAILABLE_MESSAGE =
  '이 브라우저에서는 내 우표를 저장할 수 없어요. 미리 듣기만 가능해요.';
export const MIC_UNAVAILABLE_MESSAGE =
  '마이크를 쓸 수 없어요. 브라우저 설정을 확인하거나, 내장 우표를 들어 보세요.';
export const PRIVACY_GUIDE =
  '사람 목소리·집 주소·개인정보가 담기지 않게 해 주세요. 빗소리, 발소리, 물소리, 주방 소리처럼 사람을 특정할 수 없는 소리를 추천해요.';

export interface MySoundDraft {
  title: string;
  description: string;
  tags: string[];
  placeNote: string;
}

export type MySoundField = 'title' | 'description' | 'tags' | 'placeNote';
export type MySoundErrors = Partial<Record<MySoundField, string>>;

function charLength(value: string): number {
  return Array.from(value).length;
}

/** 입력값(trim 후 기준)을 검사한다. UI는 이 결과의 필드별 오류를 보여 준다. */
export function validateMySoundDraft(
  draft: MySoundDraft,
  lang: Language = getLanguage(),
): { ok: boolean; errors: MySoundErrors } {
  const errors: MySoundErrors = {};
  const title = draft.title.trim();
  const description = draft.description.trim();
  const placeNote = draft.placeNote.trim();

  if (title.length === 0) {
    errors.title = tIn(lang, 'my.errTitleRequired');
  } else if (charLength(title) > MY_SOUND_LIMITS.title) {
    errors.title = tIn(lang, 'my.errTitleLong', { max: MY_SOUND_LIMITS.title });
  }

  if (charLength(description) > MY_SOUND_LIMITS.description) {
    errors.description = tIn(lang, 'my.errDescLong', { max: MY_SOUND_LIMITS.description });
  }

  if (!Array.isArray(draft.tags) || draft.tags.length < MY_SOUND_LIMITS.tagsMin) {
    errors.tags = tIn(lang, 'my.errTagsMin');
  } else if (draft.tags.length > MY_SOUND_LIMITS.tagsMax) {
    errors.tags = tIn(lang, 'my.errTagsMax', { max: MY_SOUND_LIMITS.tagsMax });
  } else {
    const unique = new Set(draft.tags);
    if (unique.size !== draft.tags.length) errors.tags = tIn(lang, 'my.errTagsDup');
    const unknown = draft.tags.find((tag) => !(MY_SOUND_TAGS as readonly string[]).includes(tag));
    if (unknown) errors.tags = tIn(lang, 'my.errTagsUnknown');
  }

  if (charLength(placeNote) > MY_SOUND_LIMITS.placeNote) {
    errors.placeNote = tIn(lang, 'my.errPlaceLong', { max: MY_SOUND_LIMITS.placeNote });
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

/** 저장 직전에 앞뒤 공백을 정리하고 허용 태그만 남긴다. */
export function cleanMySoundDraft(draft: MySoundDraft): MySoundDraft {
  const allowed = new Set<string>(MY_SOUND_TAGS);
  return {
    title: draft.title.trim(),
    description: draft.description.trim(),
    tags: Array.from(new Set(draft.tags.filter((tag) => allowed.has(tag)))),
    placeNote: draft.placeNote.trim(),
  };
}

/** 녹음 길이(초) 검증: 1초 미만이면 안내 문구, 정상이면 null */
export function validateRecordedDuration(durationSec: number, lang: Language = getLanguage()): string | null {
  if (!Number.isFinite(durationSec) || durationSec < MY_SOUND_LIMITS.minDurationSec) {
    return tIn(lang, 'my.tooShort');
  }
  if (durationSec > MY_SOUND_LIMITS.maxDurationSec + 0.5) {
    return tIn(lang, 'my.tooLong');
  }
  return null;
}

/** 실제 녹음 시간을 0.1초 단위로 정리하고 10초 상한에 맞춘다. */
export function clampDurationSec(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const clamped = Math.min(MY_SOUND_LIMITS.maxDurationSec, seconds);
  return Math.round(clamped * 10) / 10;
}

/** 20개가 이미 있으면 새 우표를 저장하기 전에 가장 오래된 것을 지울지 물어야 한다. */
export function needsEviction(existingCount: number): boolean {
  return existingCount >= MY_SOUND_LIMITS.maxCount;
}

/** 가장 오래된 내 우표 (createdAt이 가장 작은 것, 같으면 id 순) */
export function oldestMySound<T extends MySoundMeta>(records: readonly T[]): T | null {
  if (records.length === 0) return null;
  return records.reduce((oldest, current) => {
    if (current.createdAt < oldest.createdAt) return current;
    if (current.createdAt === oldest.createdAt && current.id < oldest.id) return current;
    return oldest;
  });
}

/** 최신 순 정렬 (원본 유지) */
export function sortMySounds<T extends MySoundMeta>(records: readonly T[]): T[] {
  return records.slice().sort((a, b) => {
    if (b.createdAt !== a.createdAt) return b.createdAt - a.createdAt;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function remainingAttempts(attemptsUsed: number): number {
  return Math.max(0, MY_SOUND_LIMITS.maxAttempts - attemptsUsed);
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** 녹음 파일 메타데이터 생성 (검증된 draft를 넣는다고 가정) */
export function buildMySoundMeta(params: {
  id: string;
  createdAt: number;
  durationSec: number;
  mime: string;
  sizeBytes: number;
  draft: MySoundDraft;
}): MySoundMeta {
  const cleaned = cleanMySoundDraft(params.draft);
  return {
    id: params.id,
    title: cleaned.title,
    description: cleaned.description,
    tags: cleaned.tags,
    placeNote: cleaned.placeNote,
    durationSec: clampDurationSec(params.durationSec),
    mime: params.mime,
    sizeBytes: params.sizeBytes,
    createdAt: params.createdAt,
  };
}

/** 제목·설명·태그·장소 메모만 고친다. 녹음 데이터(id·createdAt·blob 등)는 그대로 둔다. */
export function updateMySoundMeta(existing: MySoundMeta, draft: MySoundDraft): MySoundMeta {
  const cleaned = cleanMySoundDraft(draft);
  return {
    ...existing,
    title: cleaned.title,
    description: cleaned.description,
    tags: cleaned.tags,
    placeNote: cleaned.placeNote,
  };
}

export function toMySoundMeta(record: MySoundRecord): MySoundMeta {
  const { blob: _blob, ...meta } = record;
  return meta;
}

/** IndexedDB 저장 공간 부족 오류인지 판별한다. */
export function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: unknown; code?: unknown; message?: unknown };
  const name = typeof candidate.name === 'string' ? candidate.name : '';
  const message = typeof candidate.message === 'string' ? candidate.message.toLowerCase() : '';
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') return true;
  if (candidate.code === 22 || candidate.code === 1014) return true;
  return message.includes('quota') || message.includes('storage is full');
}
