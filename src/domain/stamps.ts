import { isRegionId, REGION_IDS } from './regions';
import type { PlaceType, SoundStamp, StampLicense, StampPack } from './types';

export const PACK_FORMAT = 'sound-postcards';
export const PACK_VERSION = 1;
export const STAMP_COUNT = 30;
export const STAMPS_PER_REGION = 5;
export const MAX_AUDIO_BYTES = 120 * 1024;

export const STAMP_LIMITS = {
  title: 24,
  hint: 50,
  description: 160,
  listeningPoint: 70,
  tagsMin: 2,
  tagsMax: 3,
  durationMin: 8,
  durationMax: 10,
} as const;

export const PLACE_TYPES: PlaceType[] = [
  'nature',
  'street',
  'market',
  'water',
  'transport',
  'festival',
  'animal',
  'daily',
];

export const PLACE_TYPE_LABELS: Record<PlaceType, string> = {
  nature: '자연',
  street: '거리',
  market: '시장',
  water: '물가',
  transport: '교통',
  festival: '축제',
  animal: '동물',
  daily: '일상',
};

export const STAMP_LICENSES: StampLicense[] = ['CC0-1.0', 'PD', 'CC-BY-4.0', 'written-consent'];

export const LICENSE_LABELS: Record<StampLicense, string> = {
  'CC0-1.0': 'CC0 1.0 (퍼블릭 도메인 기증)',
  PD: '퍼블릭 도메인 (PD)',
  'CC-BY-4.0': 'CC BY 4.0 (저작자 표시)',
  'written-consent': '서면 동의 (written consent)',
};

/** 내장 우표 태그 허용 목록 */
export const STAMP_TAG_OPTIONS = [
  '물',
  '물결',
  '비',
  '바람',
  '숲',
  '새',
  '동물',
  '사람',
  '시장',
  '거리',
  '교통',
  '기차',
  '배',
  '자전거',
  '음식',
  '집',
  '일상',
  '축제',
  '음악',
  '종',
  '밤',
  '아침',
  '도시',
  '자연',
  '겨울',
] as const;

/** 지역·민족 비하, 재난·전쟁·빈곤 소비, 강한 부정 표현 금지 목록 */
export const FORBIDDEN_TERMS = [
  '빈곤',
  '가난',
  '불쌍',
  '비참',
  '전쟁',
  '재난',
  '참사',
  '미개',
  '원시',
  '후진',
  '야만',
  '지저분',
  '구걸',
  '동정',
  '기형',
  '미친',
] as const;

const AUDIO_SRC_PATTERN = /^\/audio\/stamps\/[a-z0-9-]+\.(ogg|mp3)$/;
const SOURCE_URL_PATTERN = /^https:\/\/\S+$/;
const RECORDED_AT_PATTERN = /^\d{4}(-\d{2})?$/;

export interface StampAudioInfo {
  exists: boolean;
  sizeBytes: number;
}

export type StampPackValidation = { ok: true; pack: StampPack } | { ok: false; errors: string[] };

export interface StampPackValidationOptions {
  /** 우표 개수 (기본 30, 테마 팩은 12) */
  expectedCount?: number;
  /** 권역별 우표 수 (기본 5, null이면 권역별 개수를 검사하지 않음) */
  stampsPerRegion?: number | null;
  /** id 앞부분이 권역과 같은지 검사할지 (기본 true, 테마 팩은 false) */
  requireIdRegionPrefix?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function charLength(value: string): number {
  return Array.from(value).length;
}

function hasForbiddenTerm(text: string): string | null {
  for (const term of FORBIDDEN_TERMS) {
    if (text.includes(term)) return term;
  }
  return null;
}

/**
 * 우표 팩을 검증한다. 파일 존재·용량은 audioInfo(경로 → 정보)를 넘길 때만 확인하고,
 * 실제 오디오 검사는 scripts/validate-stamps.mjs 가 담당한다.
 */
export function validateStampPack(
  raw: unknown,
  audioInfo?: Record<string, StampAudioInfo>,
  options: StampPackValidationOptions = {},
): StampPackValidation {
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ['팩이 객체가 아닙니다.'] };
  const expectedCount = options.expectedCount ?? STAMP_COUNT;
  const stampsPerRegion = options.stampsPerRegion === undefined ? STAMPS_PER_REGION : options.stampsPerRegion;
  const requireIdRegionPrefix = options.requireIdRegionPrefix ?? true;

  if (raw.format !== PACK_FORMAT) errors.push(`format은 "${PACK_FORMAT}"여야 합니다.`);
  if (raw.version !== PACK_VERSION) errors.push(`version은 ${PACK_VERSION}이어야 합니다.`);
  if (!isNonEmptyString(raw.packId)) errors.push('packId가 비어 있습니다.');
  if (!isNonEmptyString(raw.title)) errors.push('팩 title이 비어 있습니다.');
  if (typeof raw.isSample !== 'boolean') errors.push('팩 isSample은 불리언이어야 합니다.');
  if (!isNonEmptyString(raw.publishedAt)) errors.push('publishedAt이 비어 있습니다.');
  if (!isNonEmptyString(raw.licenseSummary)) errors.push('licenseSummary가 비어 있습니다.');

  if (!Array.isArray(raw.stamps)) {
    errors.push('stamps는 배열이어야 합니다.');
    return { ok: false, errors };
  }

  const stamps = raw.stamps;
  if (stamps.length !== expectedCount) {
    errors.push(`우표는 정확히 ${expectedCount}개여야 합니다. (현재 ${stamps.length}개)`);
  }

  const packIsSample = raw.isSample === true;
  const regionCounts = new Map<string, number>();
  const seenIds = new Set<string>();

  stamps.forEach((stamp, index) => {
    const label = `stamps[${index}]`;
    if (!isRecord(stamp)) {
      errors.push(`${label}: 객체가 아닙니다.`);
      return;
    }

    // id
    if (!isNonEmptyString(stamp.id)) {
      errors.push(`${label}: id가 비어 있습니다.`);
    } else if (seenIds.has(stamp.id)) {
      errors.push(`${label}: id "${stamp.id}"가 중복되었습니다.`);
    } else {
      seenIds.add(stamp.id);
    }
    const idLabel = isNonEmptyString(stamp.id) ? `우표 ${stamp.id}` : label;

    // region
    if (!isRegionId(stamp.region)) {
      errors.push(`${idLabel}: 허용되지 않은 권역 "${String(stamp.region)}"입니다.`);
    } else {
      regionCounts.set(stamp.region, (regionCounts.get(stamp.region) ?? 0) + 1);
      if (requireIdRegionPrefix && isNonEmptyString(stamp.id)) {
        const prefix = stamp.id.replace(/-\d{2}$/, '');
        if (prefix !== stamp.region) errors.push(`${idLabel}: id 앞부분이 권역(${stamp.region})과 다릅니다.`);
      }
    }

    // text fields
    for (const field of ['title', 'country', 'city', 'hint', 'description', 'listeningPoint', 'creator', 'modifiedNote'] as const) {
      if (!isNonEmptyString(stamp[field])) {
        errors.push(`${idLabel}: ${field}가 비어 있습니다.`);
      }
    }

    if (isNonEmptyString(stamp.title) && charLength(stamp.title) > STAMP_LIMITS.title) {
      errors.push(`${idLabel}: 제목은 ${STAMP_LIMITS.title}자 이하여야 합니다.`);
    }
    if (isNonEmptyString(stamp.hint) && charLength(stamp.hint) > STAMP_LIMITS.hint) {
      errors.push(`${idLabel}: 힌트는 ${STAMP_LIMITS.hint}자 이하여야 합니다.`);
    }
    if (isNonEmptyString(stamp.description) && charLength(stamp.description) > STAMP_LIMITS.description) {
      errors.push(`${idLabel}: 해설은 ${STAMP_LIMITS.description}자 이하여야 합니다.`);
    }
    if (isNonEmptyString(stamp.listeningPoint) && charLength(stamp.listeningPoint) > STAMP_LIMITS.listeningPoint) {
      errors.push(`${idLabel}: 감상 포인트는 ${STAMP_LIMITS.listeningPoint}자 이하여야 합니다.`);
    }

    // placeType
    if (!PLACE_TYPES.includes(stamp.placeType as PlaceType)) {
      errors.push(`${idLabel}: 허용되지 않은 장소 유형 "${String(stamp.placeType)}"입니다.`);
    }

    // audio
    if (typeof stamp.audioSrc !== 'string' || !AUDIO_SRC_PATTERN.test(stamp.audioSrc)) {
      errors.push(`${idLabel}: audioSrc는 /audio/stamps/<id>.ogg 또는 .mp3 형식이어야 합니다.`);
    }
    if (
      typeof stamp.durationSec !== 'number' ||
      !Number.isFinite(stamp.durationSec) ||
      stamp.durationSec < STAMP_LIMITS.durationMin ||
      stamp.durationSec > STAMP_LIMITS.durationMax
    ) {
      errors.push(`${idLabel}: durationSec은 ${STAMP_LIMITS.durationMin}~${STAMP_LIMITS.durationMax} 사이여야 합니다.`);
    }

    // tags
    if (!Array.isArray(stamp.tags)) {
      errors.push(`${idLabel}: tags는 배열이어야 합니다.`);
    } else {
      if (stamp.tags.length < STAMP_LIMITS.tagsMin || stamp.tags.length > STAMP_LIMITS.tagsMax) {
        errors.push(`${idLabel}: 태그는 ${STAMP_LIMITS.tagsMin}~${STAMP_LIMITS.tagsMax}개여야 합니다.`);
      }
      const tagSet = new Set<string>();
      for (const tag of stamp.tags) {
        if (typeof tag !== 'string' || !(STAMP_TAG_OPTIONS as readonly string[]).includes(tag)) {
          errors.push(`${idLabel}: 허용되지 않은 태그 "${String(tag)}"입니다.`);
        }
        if (typeof tag === 'string') {
          if (tagSet.has(tag)) errors.push(`${idLabel}: 태그 "${tag}"가 중복되었습니다.`);
          tagSet.add(tag);
        }
      }
    }

    // license
    if (!STAMP_LICENSES.includes(stamp.license as StampLicense)) {
      errors.push(`${idLabel}: 허용되지 않은 라이선스 "${String(stamp.license)}"입니다.`);
    }
    const hasSourceUrl = isNonEmptyString(stamp.sourceUrl);
    if (hasSourceUrl && !SOURCE_URL_PATTERN.test(stamp.sourceUrl as string)) {
      errors.push(`${idLabel}: sourceUrl은 https://로 시작하는 주소여야 합니다.`);
    }
    if (stamp.license === 'CC-BY-4.0') {
      if (!isNonEmptyString(stamp.creator)) errors.push(`${idLabel}: CC-BY-4.0은 creator가 필요합니다.`);
      if (!hasSourceUrl) errors.push(`${idLabel}: CC-BY-4.0은 sourceUrl이 필요합니다.`);
    }
    if (stamp.license === 'written-consent') {
      if (!isNonEmptyString(stamp.consentRecordId)) {
        errors.push(`${idLabel}: written-consent는 consentRecordId(동의 기록 ID)가 필요합니다.`);
      }
    }
    if (stamp.recordedAt !== undefined && stamp.recordedAt !== '') {
      if (typeof stamp.recordedAt !== 'string' || !RECORDED_AT_PATTERN.test(stamp.recordedAt)) {
        errors.push(`${idLabel}: recordedAt은 "YYYY" 또는 "YYYY-MM" 형식이어야 합니다.`);
      }
    }
    if (typeof stamp.isSample !== 'boolean') {
      errors.push(`${idLabel}: isSample은 불리언이어야 합니다.`);
    }

    // 예시 우표 표시 규칙
    if (packIsSample || stamp.isSample === true) {
      for (const field of ['title', 'country', 'city'] as const) {
        const value = stamp[field];
        if (typeof value !== 'string' || !value.includes('예시')) {
          errors.push(`${idLabel}: 예시 우표는 ${field}에 "예시"가 포함되어야 합니다.`);
        }
      }
    }

    // 금칙어
    for (const field of ['title', 'hint', 'description', 'listeningPoint'] as const) {
      const value = stamp[field];
      if (typeof value === 'string') {
        const found = hasForbiddenTerm(value);
        if (found) errors.push(`${idLabel}: ${field}에 쓸 수 없는 표현 "${found}"이(가) 있습니다.`);
      }
    }

    // 오디오 파일 정보(선택)
    if (audioInfo && typeof stamp.audioSrc === 'string') {
      const info = audioInfo[stamp.audioSrc];
      if (!info || !info.exists) {
        errors.push(`${idLabel}: 오디오 파일 ${stamp.audioSrc}이(가) 없습니다.`);
      } else if (info.sizeBytes > MAX_AUDIO_BYTES) {
        errors.push(`${idLabel}: 오디오 파일이 ${Math.round(MAX_AUDIO_BYTES / 1024)}KB를 넘습니다. (${info.sizeBytes}B)`);
      }
    }
  });

  if (stampsPerRegion !== null) {
    for (const regionId of REGION_IDS) {
      const count = regionCounts.get(regionId) ?? 0;
      if (count !== stampsPerRegion) {
        errors.push(`권역 "${regionId}"의 우표는 ${stampsPerRegion}개여야 합니다. (현재 ${count}개)`);
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, pack: raw as unknown as StampPack };
}

/** FNV-1a 32비트 해시 (문자열 → 양의 정수) */
export function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** 로컬 날짜를 YYYY-MM-DD로 (UTC 변환 없이 기기 날짜 기준) */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 같은 날 모든 기기에서 같은 우표가 나오도록 날짜 문자열 해시로 고른다. */
export function todayStamp(stamps: SoundStamp[], localDate: string): SoundStamp {
  if (stamps.length === 0) throw new Error('우표가 없어요.');
  return stamps[fnv1a(localDate) % stamps.length];
}

export function findStampById(pack: StampPack, id: string): SoundStamp | undefined {
  return pack.stamps.find((stamp) => stamp.id === id);
}

export function stampsByRegion(pack: StampPack, regionId: string): SoundStamp[] {
  return pack.stamps.filter((stamp) => stamp.region === regionId);
}

/** 오늘의 우표를 기준으로 같은 오디오가 절대 경로로 바뀌지 않게 상대 경로로 계산한다. */
export function audioUrlFor(audioSrc: string, baseHref: string): string {
  return new URL(audioSrc.replace(/^\//, ''), baseHref).href;
}
