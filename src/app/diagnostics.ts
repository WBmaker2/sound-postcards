import { packAudioUrls, requestPackStatus } from './offline';
import { isStandaloneDisplay } from './install';
import { store } from './store';
import { APP_VERSION } from './version';
import { stampsPack } from '../data/stamps-pack';
import { getLanguage, t } from '../i18n';

export interface DiagnosticsInfo {
  appVersion: string;
  online: boolean;
  standalone: boolean;
  swReady: boolean;
  cachedAudio: number | null;
  totalAudio: number;
  mySoundsCount: number;
  mySoundsKb: number;
  localStorageAvailable: boolean;
  userAgent: string;
}

/** 문제를 살펴볼 때 쓰는 기기 정보를 모은다. 모든 처리는 기기 안에서만 이뤄진다. */
export async function collectDiagnostics(): Promise<DiagnosticsInfo> {
  let localStorageAvailable = false;
  try {
    const probe = '__sound_postcards_diag__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    localStorageAvailable = true;
  } catch {
    localStorageAvailable = false;
  }
  const urls = packAudioUrls(stampsPack);
  let swReady = false;
  let cachedAudio: number | null = null;
  try {
    const status = await requestPackStatus(urls);
    swReady = status.supported;
    if (status.supported) cachedAudio = status.statuses.filter(Boolean).length;
  } catch {
    swReady = false;
  }
  const myBytes = store.state.mySounds.reduce((sum, item) => sum + Math.max(0, item.sizeBytes), 0);
  return {
    appVersion: APP_VERSION,
    online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
    standalone: isStandaloneDisplay(),
    swReady,
    cachedAudio,
    totalAudio: urls.length,
    mySoundsCount: store.state.mySounds.length,
    mySoundsKb: Math.round(myBytes / 1024),
    localStorageAvailable,
    userAgent: typeof navigator === 'undefined' ? '' : navigator.userAgent,
  };
}

export interface DiagnosticsRow {
  label: string;
  value: string;
}

/** 화면 표시와 복사용 텍스트를 함께 만든다. */
export function formatDiagnostics(info: DiagnosticsInfo): { rows: DiagnosticsRow[]; text: string } {
  const lang = getLanguage();
  void lang;
  const rows: DiagnosticsRow[] = [
    { label: t('settings.diagApp'), value: info.appVersion },
    { label: t('settings.diagOnline'), value: info.online ? t('settings.diagOnlineYes') : t('settings.diagOnlineNo') },
    { label: t('settings.diagDisplay'), value: info.standalone ? t('settings.diagStandalone') : t('settings.diagBrowserMode') },
    { label: t('settings.diagSw'), value: info.swReady ? t('settings.diagSwReady') : t('settings.diagSwNotReady') },
    {
      label: t('settings.diagAudioCache'),
      value: `${info.cachedAudio === null ? '—' : info.cachedAudio} / ${info.totalAudio}`,
    },
    {
      label: t('settings.diagMySounds'),
      value: t('settings.diagMySoundsValue', { count: info.mySoundsCount, kb: info.mySoundsKb }),
    },
    {
      label: t('settings.diagLocalStorage'),
      value: info.localStorageAvailable ? t('settings.diagLocalStorageYes') : t('settings.diagLocalStorageNo'),
    },
    { label: t('settings.diagUserAgent'), value: info.userAgent },
  ];
  const text = rows.map((row) => `${row.label}: ${row.value}`).join('\n');
  return { rows, text };
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 아래 대체 방법 시도
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
