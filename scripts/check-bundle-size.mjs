#!/usr/bin/env node
/**
 * 첫 화면 전송량 예산 검사 — npm run size:check (npm run build 뒤에 실행)
 * dist/index.html이 바로 불러오는 HTML·CSS·JS·매니페스트의 gzip 합계가 100KB 이하인지 확인한다.
 * 동적 import 조각(다른 화면의 코드)과 오디오는 첫 화면 전송량에 넣지 않는다.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const LIMIT = 100 * 1024;
const indexPath = join(DIST, 'index.html');
if (!existsSync(indexPath)) {
  console.error('dist/index.html이 없습니다. 먼저 npm run build를 실행해 주세요.');
  process.exit(1);
}
const html = readFileSync(indexPath, 'utf8');
const refs = new Set();
for (const match of html.matchAll(/<script[^>]+src="([^"]+)"/g)) refs.add(match[1]);
for (const match of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"|href="([^"]+)"[^>]+rel="stylesheet"/g)) {
  refs.add(match[1] ?? match[2]);
}
const entries = [{ label: 'index.html', buffer: readFileSync(indexPath) }];
for (const ref of refs) {
  const rel = ref.replace(/^\.\//, '').replace(/^\//, '');
  const file = join(DIST, rel);
  if (!existsSync(file)) {
    console.error(`index.html이 참조하는 파일이 없습니다: ${ref}`);
    process.exit(1);
  }
  entries.push({ label: rel, buffer: readFileSync(file) });
}
const manifest = join(DIST, 'manifest.webmanifest');
if (existsSync(manifest)) entries.push({ label: 'manifest.webmanifest', buffer: readFileSync(manifest) });

let total = 0;
let totalRaw = 0;
const rows = entries.map((entry) => {
  const gz = gzipSync(entry.buffer, { level: 9 }).length;
  total += gz;
  totalRaw += entry.buffer.length;
  return { label: entry.label, raw: entry.buffer.length, gz };
});
for (const row of rows) {
  console.log(`  ${row.label.padEnd(36)} ${(row.raw / 1024).toFixed(2).padStart(8)}KB raw  ${(row.gz / 1024).toFixed(2).padStart(7)}KB gzip`);
}
console.log(`첫 화면 전송량(gzip): ${(total / 1024).toFixed(2)}KB / 예산 ${(LIMIT / 1024).toFixed(0)}KB (raw ${(totalRaw / 1024).toFixed(2)}KB)`);
if (total > LIMIT) {
  console.error(`✗ 첫 화면 전송량이 예산을 ${((total - LIMIT) / 1024).toFixed(2)}KB 초과했습니다.`);
  process.exit(1);
}
console.log('✓ 첫 화면 전송량 예산 통과');
