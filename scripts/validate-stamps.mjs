#!/usr/bin/env node
/**
 * 내장 우표 팩·오디오 파일 검증 — npm run validate:stamps
 * 규칙: docs/design/sound-postcards.md 4.3, docs/DATA_GUIDE.md
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { stampsPack as pack } from '../src/data/stamps-pack.ts';

const ROOT = resolve(import.meta.dirname, '..');
const PUBLIC_DIR = join(ROOT, 'public');

const REGIONS = ['east-asia', 'southeast-south-asia', 'europe', 'africa', 'americas', 'oceania'];
const PLACE_TYPES = ['nature', 'street', 'market', 'water', 'transport', 'festival', 'animal', 'daily'];
const LICENSES = ['CC0-1.0', 'PD', 'CC-BY-4.0', 'written-consent'];
const STAMP_TAGS = [
  '물', '물결', '비', '바람', '숲', '새', '동물', '사람', '시장', '거리', '교통', '기차', '배', '자전거',
  '음식', '집', '일상', '축제', '음악', '종', '밤', '아침', '도시', '자연', '겨울',
];
const FORBIDDEN_TERMS = [
  '빈곤', '가난', '불쌍', '비참', '전쟁', '재난', '참사', '미개', '원시', '후진', '야만', '지저분',
  '구걸', '동정', '기형', '미친',
];
const LIMITS = { title: 24, hint: 50, description: 160, listeningPoint: 70, tagsMin: 2, tagsMax: 3, durationMin: 8, durationMax: 10 };
const MAX_BYTES = 120 * 1024;
const AUDIO_SRC = /^\/audio\/stamps\/[a-z0-9-]+\.(ogg|mp3)$/;
const SOURCE_URL = /^https:\/\/\S+$/;
const RECORDED_AT = /^\d{4}(-\d{2})?$/;

const errors = [];
const warnings = [];
const err = (message) => errors.push(message);
const chars = (value) => Array.from(String(value)).length;
const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;

function checkPack() {
  if (pack?.format !== 'sound-postcards') err(`format이 "sound-postcards"가 아닙니다: ${pack?.format}`);
  if (pack?.version !== 1) err(`version이 1이 아닙니다: ${pack?.version}`);
  for (const field of ['packId', 'title', 'publishedAt', 'licenseSummary']) {
    if (!nonEmpty(pack?.[field])) err(`팩 ${field}가 비어 있습니다.`);
  }
  if (typeof pack?.isSample !== 'boolean') err('팩 isSample이 불리언이 아닙니다.');
  if (!Array.isArray(pack?.stamps)) {
    err('stamps가 배열이 아닙니다.');
    return;
  }
  if (pack.stamps.length !== 30) err(`우표 개수는 30개여야 합니다. (현재 ${pack.stamps.length}개)`);

  const seen = new Set();
  const regionCounts = Object.fromEntries(REGIONS.map((id) => [id, 0]));
  const idRegex = /^[a-z]+(-[a-z]+)*-\d{2}$/;
  const audioSrcSeen = new Set();

  pack.stamps.forEach((stamp, index) => {
    const id = nonEmpty(stamp?.id) ? stamp.id : `stamps[${index}]`;
    if (!nonEmpty(stamp?.id)) err(`${id}: id가 비어 있습니다.`);
    else if (!idRegex.test(stamp.id)) err(`${id}: id 형식이 "europe-03"처럼 되어야 합니다.`);
    else if (seen.has(stamp.id)) err(`${id}: id가 중복되었습니다.`);
    seen.add(stamp?.id);

    if (!REGIONS.includes(stamp?.region)) err(`${id}: 허용되지 않은 권역 ${stamp?.region}`);
    else {
      regionCounts[stamp.region] += 1;
      const prefix = stamp.id?.replace(/-\d{2}$/, '');
      if (prefix !== stamp.region) err(`${id}: id 앞부분이 권역(${stamp.region})과 다릅니다.`);
    }

    for (const field of ['title', 'country', 'city', 'hint', 'description', 'listeningPoint', 'creator', 'modifiedNote']) {
      if (!nonEmpty(stamp?.[field])) err(`${id}: ${field}가 비어 있습니다.`);
    }
    if (nonEmpty(stamp?.title) && chars(stamp.title) > LIMITS.title) err(`${id}: 제목이 ${LIMITS.title}자를 넘습니다 (${chars(stamp.title)}자).`);
    if (nonEmpty(stamp?.hint) && chars(stamp.hint) > LIMITS.hint) err(`${id}: 힌트가 ${LIMITS.hint}자를 넘습니다 (${chars(stamp.hint)}자).`);
    if (nonEmpty(stamp?.description) && chars(stamp.description) > LIMITS.description) err(`${id}: 해설이 ${LIMITS.description}자를 넘습니다 (${chars(stamp.description)}자).`);
    if (nonEmpty(stamp?.listeningPoint) && chars(stamp.listeningPoint) > LIMITS.listeningPoint) err(`${id}: 감상 포인트가 ${LIMITS.listeningPoint}자를 넘습니다 (${chars(stamp.listeningPoint)}자).`);

    if (!PLACE_TYPES.includes(stamp?.placeType)) err(`${id}: 허용되지 않은 placeType ${stamp?.placeType}`);

    if (typeof stamp?.durationSec !== 'number' || stamp.durationSec < LIMITS.durationMin || stamp.durationSec > LIMITS.durationMax) {
      err(`${id}: durationSec은 ${LIMITS.durationMin}~${LIMITS.durationMax} 사이여야 합니다 (${stamp?.durationSec}).`);
    }

    if (!Array.isArray(stamp?.tags)) err(`${id}: tags가 배열이 아닙니다.`);
    else {
      if (stamp.tags.length < LIMITS.tagsMin || stamp.tags.length > LIMITS.tagsMax) err(`${id}: 태그는 ${LIMITS.tagsMin}~${LIMITS.tagsMax}개여야 합니다.`);
      if (new Set(stamp.tags).size !== stamp.tags.length) err(`${id}: 태그가 중복되었습니다.`);
      for (const tag of stamp.tags) if (!STAMP_TAGS.includes(tag)) err(`${id}: 허용되지 않은 태그 "${tag}"`);
    }

    if (!LICENSES.includes(stamp?.license)) err(`${id}: 허용되지 않은 license ${stamp?.license}`);
    const hasSourceUrl = nonEmpty(stamp?.sourceUrl);
    if (hasSourceUrl && !SOURCE_URL.test(stamp.sourceUrl)) err(`${id}: sourceUrl은 https:// 주소여야 합니다.`);
    if (stamp?.license === 'CC-BY-4.0') {
      if (!nonEmpty(stamp.creator)) err(`${id}: CC-BY-4.0은 creator가 필수입니다.`);
      if (!hasSourceUrl) err(`${id}: CC-BY-4.0은 sourceUrl이 필수입니다.`);
    }
    if (stamp?.license === 'written-consent' && !nonEmpty(stamp?.consentRecordId)) {
      err(`${id}: written-consent는 consentRecordId(동의 기록 ID)가 필수입니다.`);
    }
    if (stamp?.recordedAt && !RECORDED_AT.test(stamp.recordedAt)) err(`${id}: recordedAt 형식이 잘못되었습니다 (${stamp.recordedAt}).`);
    if (typeof stamp?.isSample !== 'boolean') err(`${id}: isSample이 불리언이 아닙니다.`);
    if (pack.isSample && stamp?.isSample !== true) err(`${id}: 예시 팩인데 isSample이 true가 아닙니다.`);

    if (pack.isSample || stamp?.isSample === true) {
      for (const field of ['title', 'country', 'city']) {
        if (typeof stamp?.[field] !== 'string' || !stamp[field].includes('예시')) {
          err(`${id}: 예시 우표는 ${field}에 "예시"가 포함되어야 합니다.`);
        }
      }
    }

    for (const field of ['title', 'hint', 'description', 'listeningPoint']) {
      const value = stamp?.[field];
      if (typeof value !== 'string') continue;
      for (const term of FORBIDDEN_TERMS) {
        if (value.includes(term)) err(`${id}: ${field}에 금지 표현 "${term}"`);
      }
    }

    if (typeof stamp?.audioSrc !== 'string' || !AUDIO_SRC.test(stamp.audioSrc)) {
      err(`${id}: audioSrc는 /audio/stamps/<id>.ogg 또는 .mp3 여야 합니다 (${stamp?.audioSrc}).`);
      return;
    }
    if (audioSrcSeen.has(stamp.audioSrc)) err(`${id}: audioSrc가 다른 우표와 겹칩니다.`);
    audioSrcSeen.add(stamp.audioSrc);

    const audioPath = join(PUBLIC_DIR, stamp.audioSrc.replace(/^\//, ''));
    if (!existsSync(audioPath)) {
      err(`${id}: 오디오 파일이 없습니다 — public${stamp.audioSrc}`);
      return;
    }
    const size = statSync(audioPath).size;
    if (size > MAX_BYTES) err(`${id}: 오디오 파일이 ${MAX_BYTES / 1024}KB를 넘습니다 (${size}B).`);
    if (size === 0) err(`${id}: 오디오 파일이 비어 있습니다.`);

    // ffprobe가 있으면 실제 길이·채널·비트레이트 확인
    const probe = spawnSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration,bit_rate:stream=codec_name,channels', '-of', 'json', audioPath],
      { encoding: 'utf8' },
    );
    if (probe.error || probe.status !== 0) {
      warnings.push(`${id}: ffprobe로 실제 길이를 확인하지 못했습니다(도구 없음 또는 오류).`);
    } else {
      try {
        const info = JSON.parse(probe.stdout);
        const duration = Number(info.format?.duration);
        const bitRate = Number(info.format?.bit_rate);
        const stream = info.streams?.[0] ?? {};
        if (!Number.isFinite(duration) || duration < LIMITS.durationMin || duration > LIMITS.durationMax) {
          err(`${id}: 실제 오디오 길이가 ${LIMITS.durationMin}~${LIMITS.durationMax}초 범위 밖입니다 (${duration}s).`);
        }
        if (stream.channels !== 1) err(`${id}: 오디오는 모노여야 합니다 (channels=${stream.channels}).`);
        if (!['opus', 'mp3'].includes(stream.codec_name)) err(`${id}: 코덱은 opus 또는 mp3여야 합니다 (${stream.codec_name}).`);
        if (Number.isFinite(bitRate) && (bitRate < 32000 || bitRate > 80000)) {
          warnings.push(`${id}: 비트레이트 ${Math.round(bitRate / 1000)}kbps (권장 48~64kbps)`);
        }
      } catch {
        warnings.push(`${id}: ffprobe 출력을 해석하지 못했습니다.`);
      }
    }
  });

  for (const region of REGIONS) {
    if (regionCounts[region] !== 5) err(`권역 ${region}의 우표가 5개가 아닙니다 (${regionCounts[region]}개).`);
  }

  // audioSrc·id가 팩과 무관한 파일이 남아 있지 않은지 확인
  // LICENSE.md에 모든 우표 ID가 기록되어 있는지 확인
  const licenseFile = join(PUBLIC_DIR, 'audio', 'LICENSE.md');
  if (!existsSync(licenseFile)) {
    err('public/audio/LICENSE.md가 없습니다.');
  } else {
    const licenseText = readFileSync(licenseFile, 'utf8');
    for (const stamp of pack.stamps) {
      if (!licenseText.includes(stamp.id)) err(`LICENSE.md에 ${stamp.id} 항목이 없습니다.`);
    }
  }

  // 알 수 없는 권역별 개수
  const total = Object.values(regionCounts).reduce((sum, n) => sum + n, 0);
  const audioTotal = pack.stamps.reduce((sum, stamp) => {
    const audioPath = join(PUBLIC_DIR, String(stamp.audioSrc).replace(/^\//, ''));
    return sum + (existsSync(audioPath) ? statSync(audioPath).size : 0);
  }, 0);

  return { total, audioTotal };
}

const result = checkPack();

if (warnings.length > 0) {
  console.log('참고:');
  for (const warning of warnings) console.log(`  - ${warning}`);
}

if (errors.length > 0) {
  console.error(`\n우표 팩 검증 실패 — 오류 ${errors.length}건:`);
  for (const message of errors) console.error(`  ✗ ${message}`);
  process.exit(1);
}

const audioMB = (result.audioTotal / (1024 * 1024)).toFixed(2);
console.log(`✓ 우표 팩 검증 통과: ${result.total}개 우표, 권역별 5개, 라이선스·출처·길이·오디오(${audioMB}MB) 확인`);
console.log(`  팩: ${pack.packId} (${pack.isSample ? '개발용 예시 팩' : '배포 팩'})`);
