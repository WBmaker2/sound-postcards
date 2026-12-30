#!/usr/bin/env node
/** 우표 팩(기본 + 테마)의 라이선스·출처 문서를 public/audio/LICENSE.md에 생성한다. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ALL_PACKS } from '../src/data/theme-packs.ts';

const ROOT = resolve(import.meta.dirname, '..');
const regionNames = {
  'east-asia': '동아시아',
  'southeast-south-asia': '동남아·남아시아',
  europe: '유럽',
  africa: '아프리카',
  americas: '아메리카',
  oceania: '오세아니아',
};

let md = '# 10초 소리 우표 — 음원 라이선스·출처\n\n';
md += '이 문서는 내장 우표 팩(기본 팩 + 테마 소리 팩 4종)의 모든 소리에 대한 라이선스와 출처를 정리한 것입니다.\n';
md += '마지막 갱신: 2026-12-30\n\n';
md += '## 공통 안내\n\n';
md += '- 현재 모든 팩은 **개발용 예시 팩**이며, 소리는 앱 제작팀이 직접 합성한 예시 음원(실제 현장음 아님)입니다.\n';
md += '- 합성 예시 음원은 **CC0-1.0**(퍼블릭 도메인 기증)으로 제공됩니다.\n';
md += '- 모든 소리는 10초 이내로 편집하고 시작·끝 50ms 페이드, 피크 -3dBFS 음량 정규화, Ogg Opus 48kbps 모노 인코딩을 거쳤습니다(개당 약 60KB, 실제 길이 약 9.99초).\n';
md += '- 실제 현장음 팩으로 교체할 때는 아래 표의 라이선스·제작자·출처 URL·수정 내역을 실제 파일과 맞게 갱신합니다. (docs/DATA_GUIDE.md 참고)\n';
md += '- CC-BY-4.0 음원은 저작자 표시와 변경(수정) 표시를 함께 남기고, written-consent 음원은 내부 동의 기록 ID를 우표 데이터의 consentRecordId에 적습니다.\n';
md += '- 앱의 지도·아이콘·파형 표시는 자체 제작했고, 글꼴은 기기에 설치된 시스템 글꼴만 사용합니다.\n\n';

for (const pack of ALL_PACKS) {
  md += `## ${pack.title} (${pack.packId})\n\n`;
  md += `- 구분: ${pack.isSample ? '개발용 예시 팩(실제 현장음 아님)' : '배포 팩'}\n`;
  md += `- 우표 수: ${pack.stamps.length}개\n`;
  md += `- 라이선스 요약: ${pack.licenseSummary}\n\n`;
  md += '| ID | 제목 | 권역 | 위치(예시) | 라이선스 | 제작자 | 출처 URL | 수정 내역 |\n';
  md += '| --- | --- | --- | --- | --- | --- | --- | --- |\n';
  for (const s of pack.stamps) {
    md += `| ${s.id} | ${s.title} | ${regionNames[s.region] ?? s.region} | ${s.country} · ${s.city} | ${s.license} | ${s.creator} | ${s.sourceUrl ? s.sourceUrl : '—'} | ${s.modifiedNote} |\n`;
  }
  md += '\n';
}

md += '## 안내\n\n';
md += '- 위 소리는 모두 실제 현장 녹음이 아닌 합성 예시 음원입니다. 실제 현장음으로 교체할 때는 이 문서를 함께 갱신해 주세요.\n';
md += '- 음원별 라이선스·출처·수정 내역은 앱의 ‘라이선스·출처’ 화면에서도 팩별로 확인할 수 있습니다.\n';

mkdirSync(join(ROOT, 'public', 'audio'), { recursive: true });
writeFileSync(join(ROOT, 'public', 'audio', 'LICENSE.md'), md, 'utf8');
console.log(`public/audio/LICENSE.md written: ${md.length} chars, ${ALL_PACKS.length} packs`);
