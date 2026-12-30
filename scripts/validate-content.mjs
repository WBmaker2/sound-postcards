#!/usr/bin/env node
/**
 * 콘텐츠·번역 검증 — npm run validate:content
 * - 5개 팩 78개 우표의 영어 번역(제목·힌트·해설·감상 포인트) 완전성
 * - 국가·도시 이름 조각의 PLACE_EN 번역 완전성
 * - 한국어·영어 UI 문자열 사전의 키·자리표시자 일치
 */
import { stampsPack } from '../src/data/stamps-pack.ts';
import { THEME_PACKS } from '../src/data/theme-packs.ts';
import { PLACE_EN, STAMP_TRANSLATIONS_EN } from '../src/data/stamp-translations.ts';
import { MESSAGES } from '../src/i18n/index.ts';

const errors = [];
const err = (message) => errors.push(message);
const HANGUL = /[\uac00-\ud7a3]/;
const packs = [stampsPack, ...THEME_PACKS];
const stamps = packs.flatMap((pack) => pack.stamps);
const ids = new Set(stamps.map((stamp) => stamp.id));
const FIELDS = ['title', 'hint', 'description', 'listeningPoint'];

for (const stamp of stamps) {
  const tr = STAMP_TRANSLATIONS_EN[stamp.id];
  if (!tr) {
    err(`우표 ${stamp.id}: 영어 번역이 없습니다`);
    continue;
  }
  for (const field of FIELDS) {
    const value = tr[field];
    if (typeof value !== 'string' || value.trim().length < 5) {
      err(`우표 ${stamp.id}: ${field} 영어 번역이 비어 있거나 너무 짧습니다`);
    } else if (HANGUL.test(value)) {
      err(`우표 ${stamp.id}: ${field} 영어 번역에 한글이 남아 있습니다`);
    }
  }
  if (stamp.isSample && typeof tr.title === 'string' && !tr.title.startsWith('Sample · ')) {
    err(`우표 ${stamp.id}: 예시 팩 영어 제목은 "Sample · "로 시작해야 합니다`);
  }
}
for (const id of Object.keys(STAMP_TRANSLATIONS_EN)) {
  if (!ids.has(id)) err(`번역에만 있는 우표 ID: ${id}`);
}

for (const stamp of stamps) {
  for (const part of `${stamp.country} · ${stamp.city}`.split(' · ')) {
    const value = PLACE_EN[part];
    if (!value) err(`위치 이름 "${part}"(${stamp.id})의 영어 표기가 PLACE_EN에 없습니다`);
    else if (HANGUL.test(value)) err(`PLACE_EN["${part}"]에 한글이 남아 있습니다`);
  }
}

const koKeys = Object.keys(MESSAGES.ko).sort();
const enKeys = Object.keys(MESSAGES.en).sort();
if (koKeys.length !== enKeys.length || koKeys.some((key, i) => key !== enKeys[i])) {
  err('한국어·영어 UI 사전의 키가 다릅니다');
}
const placeholders = (text) => {
  const set = new Set();
  for (const match of String(text).matchAll(/\{(\w+)\}/g)) set.add(match[1]);
  return [...set].sort().join(',');
};
for (const key of koKeys) {
  const ko = MESSAGES.ko[key];
  const en = MESSAGES.en[key];
  if (typeof ko !== 'string' || ko.trim().length === 0) err(`ko 문자열 "${key}"가 비어 있습니다`);
  if (typeof en !== 'string' || en.trim().length === 0) err(`en 문자열 "${key}"가 비어 있습니다`);
  if (typeof ko === 'string' && typeof en === 'string' && placeholders(ko) !== placeholders(en)) {
    err(`"${key}"의 자리표시자가 다릅니다 (ko: ${placeholders(ko)} / en: ${placeholders(en)})`);
  }
}

if (errors.length > 0) {
  for (const message of errors) console.error('✗ ' + message);
  console.error(`\n콘텐츠 검증 실패: ${errors.length}건`);
  process.exit(1);
}
console.log(
  `✓ 콘텐츠 검증 통과: 우표 ${stamps.length}개 영어 번역, 위치 조각 ${Object.keys(PLACE_EN).length}개, UI 문자열 ${koKeys.length}개(한/영 키·자리표시자 일치)`,
);
