/**
 * PWA 설치 안내: beforeinstallprompt 이벤트를 보관했다가 사용자가 설정에서 누를 때 설치 창을 띄운다.
 * 설치 여부는 기기 안에서만 확인하며 어디에도 보내지 않는다.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type InstallListener = () => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
let initialized = false;
const listeners = new Set<InstallListener>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) return true;
  } catch {
    // matchMedia를 못 쓰면 아래 navigator.standalone으로 확인한다
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true;
}

export function initInstallPrompt(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedFlag = true;
    notify();
  });
}

export interface InstallState {
  /** 설치 창을 띄울 수 있는지 (브라우저가 beforeinstallprompt를 보낸 경우) */
  canPrompt: boolean;
  /** 이미 앱처럼 설치되어 실행 중인지 */
  installed: boolean;
}

export function getInstallState(): InstallState {
  return {
    canPrompt: deferredPrompt !== null && !installedFlag && !isStandaloneDisplay(),
    installed: installedFlag || isStandaloneDisplay(),
  };
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const promptEvent = deferredPrompt;
  if (!promptEvent) return 'unavailable';
  deferredPrompt = null;
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    return choice.outcome === 'accepted' ? 'accepted' : 'dismissed';
  } catch {
    return 'unavailable';
  } finally {
    notify();
  }
}

export function subscribeInstall(listener: InstallListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
