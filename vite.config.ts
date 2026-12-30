import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'none'; base-uri 'none'; form-action 'none'";

function cspPlugin(): Plugin {
  return {
    name: 'sound-postcards-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return {
        html,
        tags: [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
            injectTo: 'head-prepend',
          },
        ],
      };
    },
  };
}

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = resolve(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

/**
 * 서비스 워커를 빌드 산출물에서 자동 생성한다.
 * - 앱 셸(index.html, JS, CSS, 아이콘, 매니페스트)은 설치 시 미리 캐시
 * - 소리 파일(/audio/stamps/*)은 초기 캐시에서 제외하고, 첫 청취 시 또는
 *   '오프라인 소리 팩 저장'(CACHE_PACK 메시지) 때 sound-pack-v1 캐시에 담는다.
 * - 페이지 CSP가 connect-src 'none'이므로 오디오 팩 캐시 작업은 서비스 워커 안에서 한다.
 */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'sound-postcards-service-worker',
    apply: 'build',
    closeBundle() {
      const dist = resolve(process.cwd(), 'dist');
      const files = walkFiles(dist)
        .map((full) => `./${relative(dist, full).split(sep).join('/')}`)
        .filter(
          (rel) =>
            rel !== './sw.js' &&
            !rel.endsWith('.map') &&
            !rel.startsWith('./audio/stamps/'),
        )
        .sort();
      const precache = Array.from(new Set(['./', './index.html', ...files]));
      const version = createHash('sha256').update(precache.join('|')).digest('hex').slice(0, 12);
      const sw = `/* 10초 소리 우표 서비스 워커 — 빌드할 때 자동 생성됩니다. */
const CACHE_NAME = 'sound-postcards-${version}';
const AUDIO_CACHE = 'sound-pack-v1';
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const scope = self.registration.scope;
      await cache.addAll(PRECACHE.map((path) => new URL(path, scope).href));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('sound-postcards-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

function isAudioRequest(url) {
  return url.origin === self.location.origin && url.pathname.includes('/audio/stamps/');
}

async function handleAudio(request) {
  const url = new URL(request.url);
  const cache = await caches.open(AUDIO_CACHE);
  const cached = await cache.match(url.href, { ignoreVary: true, ignoreSearch: true });
  if (cached) return cached;
  try {
    // <audio>의 Range 요청에도 전체 응답(200)을 받아 캐시한 뒤 그대로 돌려준다.
    // (206 Partial Content는 Cache API에 저장할 수 없다.)
    const response = await fetch(url.href, { cache: 'no-store' });
    if (response.ok && response.status === 200) {
      await cache.put(url.href, response.clone());
      return response;
    }
    return response;
  } catch {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isAudioRequest(url)) {
    event.respondWith(handleAudio(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const scope = self.registration.scope;
        const indexUrl = new URL('./index.html', scope).href;
        try {
          // 온라인일 때는 새 index.html을 받아 새 버전이 바로 보이게 한다.
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            await cache.put(indexUrl, fresh.clone());
          }
          return fresh;
        } catch {
          const cached =
            (await cache.match(indexUrl, { ignoreVary: true })) ||
            (await cache.match(new URL('./', scope).href, { ignoreVary: true }));
          if (cached) return cached;
          return new Response('오프라인 상태예요. 앱을 한 번 연 뒤 다시 시도해 주세요.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      if (cached) return cached;
      try {
        return await fetch(request);
      } catch {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })(),
  );
});

// 오프라인 소리 팩 저장·현황 조회 (페이지는 fetch 대신 이 메시지를 사용한다)
self.addEventListener('message', (event) => {
  const data = event.data || {};
  const port = event.ports && event.ports[0];
  const reply = (message) => {
    if (port) port.postMessage(message);
  };

  if (data.type === 'PACK_STATUS') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(AUDIO_CACHE);
        const results = [];
        for (const url of data.urls || []) {
          const hit = await cache.match(url, { ignoreVary: true, ignoreSearch: true });
          results.push(Boolean(hit));
        }
        reply({ type: 'PACK_STATUS_RESULT', requestId: data.requestId, statuses: results });
      })(),
    );
    return;
  }

  if (data.type === 'CACHE_PACK') {
    event.waitUntil(
      (async () => {
        const urls = data.urls || [];
        const done = [];
        const failed = [];
        const cache = await caches.open(AUDIO_CACHE);
        for (const url of urls) {
          let ok = false;
          try {
            const existing = await cache.match(url, { ignoreVary: true, ignoreSearch: true });
            if (existing) {
              ok = true;
            } else {
              const response = await fetch(url, { cache: 'no-store' });
              if (!response.ok || response.status !== 200) throw new Error('HTTP ' + response.status);
              await cache.put(url, response.clone());
              ok = true;
            }
          } catch {
            ok = false;
          }
          if (ok) done.push(url);
          else failed.push(url);
          reply({
            type: 'CACHE_PACK_PROGRESS',
            requestId: data.requestId,
            processed: done.length + failed.length,
            total: urls.length,
            done: done.length,
            failed: failed.length,
            url,
            ok,
          });
        }
        reply({ type: 'CACHE_PACK_RESULT', requestId: data.requestId, done, failed });
      })(),
    );
  }
});
`;
      writeFileSync(resolve(dist, 'sw.js'), sw, 'utf8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [cspPlugin(), serviceWorkerPlugin()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    sourcemap: false,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
