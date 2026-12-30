import type { StampPack } from '../domain/types';

/** 서비스 워커·앱이 함께 쓰는 오디오 캐시 이름 */
export const AUDIO_CACHE_NAME = 'sound-pack-v1';

let opusSupport: boolean | null = null;

/** 이 브라우저가 Ogg Opus를 재생할 수 있는지 확인한다. (iOS Safari 등은 AAC 대체 파일을 쓴다) */
export function supportsOggOpus(): boolean {
  if (opusSupport !== null) return opusSupport;
  try {
    if (typeof document === 'undefined') {
      opusSupport = true;
    } else {
      const probe = document.createElement('audio');
      opusSupport = probe.canPlayType('audio/ogg; codecs="opus"') !== '';
    }
  } catch {
    opusSupport = true;
  }
  return opusSupport;
}

/**
 * 우표 데이터의 /audio/stamps/... 경로를 배포 위치(base)에 맞는 절대 URL로 바꾼다.
 * Ogg Opus를 지원하지 않는 브라우저에서는 같은 이름의 .m4a(AAC) 대체 파일을 고른다.
 */
export function resolveAudioUrl(audioSrc: string): string {
  let path = audioSrc;
  if (!supportsOggOpus() && /\.(ogg|mp3)$/.test(path)) path = path.replace(/\.(ogg|mp3)$/, '.m4a');
  return new URL(path.replace(/^\//, ''), document.baseURI).href;
}

export function packAudioUrls(pack: StampPack): string[] {
  return pack.stamps.map((stamp) => resolveAudioUrl(stamp.audioSrc));
}

interface PackStatusMessage {
  type?: string;
  requestId?: string;
  statuses?: boolean[];
}

interface PackProgressMessage {
  type?: string;
  requestId?: string;
  processed?: number;
  total?: number;
  done?: number | string[];
  failed?: number | string[];
}

export interface PackCacheProgress {
  processed: number;
  total: number;
  done: number;
  failed: number;
}

export interface PackCacheOutcome {
  supported: boolean;
  done: number;
  failed: string[];
}

export interface PackStatusOutcome {
  supported: boolean;
  statuses: boolean[];
}

let requestSeq = 0;

export async function getActiveServiceWorker(): Promise<ServiceWorker | null> {
  // 개발 서버에서는 서비스 워커를 등록하지 않으므로 오프라인 저장을 제공하지 않는다.
  if (!import.meta.env.PROD) return null;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    if (navigator.serviceWorker.controller) return navigator.serviceWorker.controller;
    // 첫 방문 직후에는 서비스 워커가 설치·활성화되는 중일 수 있어 ready를 잠시 기다린다.
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000)),
    ]);
    if (!registration) return null;
    return navigator.serviceWorker.controller ?? registration.active ?? null;
  } catch {
    return null;
  }
}

/** 오디오가 이 기기의 sound-pack-v1 캐시에 있는지 확인한다 (네트워크 요청 없음). */
export async function isAudioCached(src: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const hit = await cache.match(src, { ignoreVary: true, ignoreSearch: true });
    return Boolean(hit);
  } catch {
    return false;
  }
}

/** 30개 오디오 URL 중 캐시에 이미 있는 것을 확인한다. */
export async function requestPackStatus(urls: string[]): Promise<PackStatusOutcome> {
  const unsupported: PackStatusOutcome = { supported: false, statuses: urls.map(() => false) };
  const worker = await getActiveServiceWorker();
  if (!worker) return unsupported;

  return new Promise<PackStatusOutcome>((resolve) => {
    const requestId = `status-${++requestSeq}`;
    const channel = new MessageChannel();
    let finished = false;
    const finish = (value: PackStatusOutcome) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      channel.port1.close();
      resolve(value);
    };
    const timer = window.setTimeout(() => finish({ supported: true, statuses: urls.map(() => false) }), 5000);
    channel.port1.onmessage = (event: MessageEvent<PackStatusMessage>) => {
      const data = event.data;
      if (data?.type === 'PACK_STATUS_RESULT' && data.requestId === requestId) {
        const statuses = Array.isArray(data.statuses) && data.statuses.length === urls.length
          ? data.statuses.map(Boolean)
          : urls.map(() => false);
        finish({ supported: true, statuses });
      }
    };
    worker.postMessage({ type: 'PACK_STATUS', requestId, urls }, [channel.port2]);
  });
}

/**
 * 서비스 워커에게 소리 30개를 sound-pack-v1 캐시에 저장해 달라고 요청한다.
 * 페이지 CSP(connect-src 'none') 때문에 페이지에서 직접 fetch하지 않고 워커가 대신 받는다.
 */
export async function cacheAudioPack(
  urls: string[],
  onProgress?: (progress: PackCacheProgress) => void,
): Promise<PackCacheOutcome> {
  const worker = await getActiveServiceWorker();
  if (!worker) return { supported: false, done: 0, failed: urls };

  return new Promise<PackCacheOutcome>((resolve) => {
    const requestId = `pack-${++requestSeq}`;
    const channel = new MessageChannel();
    let finished = false;
    let timer = 0;
    const finish = (value: PackCacheOutcome) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      channel.port1.close();
      resolve(value);
    };
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => finish({ supported: true, done: 0, failed: urls }), 15000);
    };
    resetTimer();
    channel.port1.onmessage = (event: MessageEvent<PackProgressMessage>) => {
      const data = event.data;
      if (!data || data.requestId !== requestId || finished) return;
      if (data.type === 'CACHE_PACK_PROGRESS') {
        resetTimer();
        onProgress?.({
          processed: typeof data.processed === 'number' ? data.processed : 0,
          total: typeof data.total === 'number' ? data.total : urls.length,
          done: typeof data.done === 'number' ? data.done : 0,
          failed: typeof data.failed === 'number' ? data.failed : 0,
        });
      } else if (data.type === 'CACHE_PACK_RESULT') {
        const doneList = Array.isArray(data.done) ? data.done : [];
        const failedList = Array.isArray(data.failed) ? data.failed.filter((url): url is string => typeof url === 'string') : [];
        finish({ supported: true, done: doneList.length, failed: failedList });
      }
    };
    worker.postMessage({ type: 'CACHE_PACK', requestId, urls }, [channel.port2]);
  });
}

/**
 * 빌드된 앱에서 서비스 워커를 등록한다 (개발 서버에서는 등록하지 않는다).
 * 페이지를 연 뒤 새 서비스 워커가 활성화되어 제어권을 가져가면 onUpdate를 부른다(첫 설치 때는 부르지 않는다).
 */
export async function registerServiceWorker(onUpdate?: () => void): Promise<void> {
  if (!import.meta.env.PROD) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let notified = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || notified) return;
      notified = true;
      onUpdate?.();
    });
    const swUrl = new URL(`${import.meta.env.BASE_URL}sw.js`, document.baseURI).href;
    const registration = await navigator.serviceWorker.register(swUrl);
    if (hadController) void registration.update().catch(() => undefined);
  } catch (error) {
    console.warn('서비스 워커를 등록하지 못했어요.', error);
  }
}
