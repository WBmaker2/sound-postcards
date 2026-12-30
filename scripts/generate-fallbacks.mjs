#!/usr/bin/env node
/**
 * iOS Safari 등 Ogg Opus를 지원하지 않는 브라우저용 AAC(.m4a) 대체 파일을 만든다.
 * 실행: npm run audio:fallbacks  (ffmpeg AAC 인코더 필요)
 * 원본 .ogg 옆에 같은 이름의 .m4a를 저장한다. 앱은 Opus를 못 읽는 브라우저에서만 .m4a를 요청한다.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { stampsPack } from '../src/data/stamps-pack.ts';
import { THEME_PACKS } from '../src/data/theme-packs.ts';

const ROOT = resolve(import.meta.dirname, '..');
const AUDIO_DIR = join(ROOT, 'public', 'audio', 'stamps');
const MAX_BYTES = 120 * 1024;
const packs = [stampsPack, ...THEME_PACKS];
const stems = packs.flatMap((pack) => pack.stamps.map((stamp) => stamp.audioSrc.replace(/^\/audio\/stamps\//, '').replace(/\.(ogg|mp3)$/, '')));

let made = 0;
let failed = 0;
let totalBytes = 0;
for (const stem of stems) {
  const source = join(AUDIO_DIR, `${stem}.ogg`);
  const target = join(AUDIO_DIR, `${stem}.m4a`);
  if (!existsSync(source)) {
    console.error(`원본 없음: ${stem}.ogg`);
    failed++;
    continue;
  }
  const result = spawnSync(
    'ffmpeg',
    ['-y', '-hide_banner', '-loglevel', 'error', '-i', source, '-c:a', 'aac', '-b:a', '48k', '-ac', '1', '-movflags', '+faststart', target],
    { encoding: 'utf8' },
  );
  if (result.error || result.status !== 0 || !existsSync(target)) {
    console.error(`변환 실패: ${stem}`, result.error?.message ?? result.stderr);
    failed++;
    continue;
  }
  const size = statSync(target).size;
  totalBytes += size;
  if (size > MAX_BYTES) console.warn(`경고: ${stem}.m4a가 ${Math.round(size / 1024)}KB로 ${MAX_BYTES / 1024}KB를 넘습니다.`);
  made++;
}
const existingM4a = readdirSync(AUDIO_DIR).filter((name) => name.endsWith('.m4a')).length;
console.log(`AAC 대체 파일 생성: ${made}개 생성, ${failed}개 실패, ${(totalBytes / (1024 * 1024)).toFixed(2)}MB (디렉터리에 .m4a ${existingM4a}개)`);
if (failed > 0) process.exit(1);
