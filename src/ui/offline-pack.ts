import { store } from '../app/store';
import {
  cacheAudioPack,
  packAudioUrls,
  requestPackStatus,
  type PackCacheProgress,
} from '../app/offline';
import { stampsPack } from '../data/stamps-pack';
import type { StampPack } from '../domain/types';
import { t } from '../i18n';
import { el, icon } from './dom';

export interface OfflinePackPanelOptions {
  compact?: boolean;
  testIdPrefix?: string;
  /** 저장할 팩 (기본: 기본 팩 30개) */
  pack?: StampPack;
  /** 기본 팩 상태를 설정 화면과 공유할지 (테마 팩은 false) */
  trackStore?: boolean;
}

export interface OfflinePackPanelController {
  element: HTMLElement;
  refreshStatus(): Promise<void>;
  destroy(): void;
}

/**
 * 오프라인 소리 팩 저장 패널 (설정·우표첩에서 공용, 기본 팩 30개).
 * 페이지 CSP가 connect-src 'none'이라 서비스 워커에 캐시를 맡기고 진행률만 받아 표시한다.
 */
export function createOfflinePackPanel(options: OfflinePackPanelOptions = {}): OfflinePackPanelController {
  const prefix = options.testIdPrefix ?? 'offline';
  const compact = options.compact === true;
  const pack = options.pack ?? stampsPack;
  const trackStore = options.trackStore !== false;
  const TOTAL = pack.stamps.length;
  const urls = packAudioUrls(pack);
  const sizeMb = (Math.max(1, TOTAL) * 0.06).toFixed(1).replace(/\.0$/, '');

  let supported: boolean | null = null;
  let cachedCount = 0;
  let busy = false;
  let progress: PackCacheProgress | null = null;
  let failedUrls: string[] = [];
  let message = '';
  let destroyed = false;

  const statusText = el('p', { class: 'offline-status', 'data-testid': `${prefix}-status` }, t('offline.checking'));
  const sizeNote = el('p', { class: 'offline-size-note' }, t('offline.sizeNote', { total: TOTAL, mb: sizeMb }));
  const progressFill = el('div', { class: 'progress-fill' });
  const progressBar = el(
    'div',
    {
      class: 'progress-track',
      role: 'progressbar',
      'aria-label': t('offline.progressAria'),
      'aria-valuemin': '0',
      'aria-valuemax': String(TOTAL),
      'aria-valuenow': '0',
      hidden: true,
    },
    progressFill,
  );
  const progressText = el('p', { class: 'offline-progress-text', 'data-testid': `${prefix}-progress`, hidden: true });
  const messageText = el('p', {
    class: 'offline-message',
    'data-testid': `${prefix}-message`,
    role: 'status',
    'aria-live': 'polite',
    hidden: true,
  });
  const iconWrap = el('span', { class: 'btn-icon', 'aria-hidden': 'true' }, icon('download', 20));
  const labelSpan = el('span', { class: 'offline-button-label' }, t('offline.defaultBtn'));
  const button = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary offline-button',
      'data-testid': `${prefix}-button`,
    },
    iconWrap,
    labelSpan,
  );
  const noteForUnsupported = el('p', { class: 'offline-unsupported', hidden: true });

  const element = el(
    'div',
    { class: `offline-panel${compact ? ' is-compact' : ''}`, 'data-testid': `${prefix}-panel` },
    statusText,
    progressBar,
    progressText,
    messageText,
    compact ? null : sizeNote,
    button,
    noteForUnsupported,
  );

  function paint(): void {
    if (destroyed) return;
    if (supported === false) {
      statusText.textContent = t('offline.unsupportedStatus');
      button.disabled = true;
      labelSpan.textContent = t('offline.defaultBtn');
      noteForUnsupported.hidden = false;
      noteForUnsupported.textContent = t('offline.unsupportedNote');
      progressBar.hidden = true;
      progressText.hidden = true;
      messageText.hidden = true;
      button.hidden = true;
      sizeNote.hidden = compact ? true : false;
      return;
    }

    noteForUnsupported.hidden = true;
    button.hidden = false;
    if (supported === null) {
      statusText.textContent = t('offline.checking');
      button.disabled = true;
      sizeNote.hidden = compact ? true : false;
      return;
    }

    // supported === true
    if (busy && progress) {
      const activeTotal = progress.total > 0 ? progress.total : TOTAL;
      statusText.textContent = t('offline.savingStatus', { processed: progress.processed, total: activeTotal });
      progressBar.hidden = false;
      progressBar.setAttribute('aria-valuemax', String(activeTotal));
      progressBar.setAttribute('aria-valuenow', String(progress.processed));
      progressFill.style.width = `${activeTotal > 0 ? (progress.processed / activeTotal) * 100 : 0}%`;
      progressText.hidden = false;
      progressText.textContent = t('offline.progressText', {
        processed: progress.processed,
        total: activeTotal,
        left: Math.max(0, activeTotal - progress.processed),
      });
      button.disabled = true;
      labelSpan.textContent = t('offline.savingBtn', { processed: progress.processed, total: activeTotal });
      iconWrap.replaceChildren(icon('headphones', 20));
    } else {
      progressBar.hidden = true;
      progressText.hidden = true;
      if (cachedCount >= TOTAL) {
        statusText.textContent = t('offline.countStatus', { cached: cachedCount, total: TOTAL });
        button.disabled = true;
        labelSpan.textContent = t('offline.allSavedBtn', { total: TOTAL });
        iconWrap.replaceChildren(icon('check', 20));
      } else if (failedUrls.length > 0) {
        statusText.textContent = t('offline.countStatus', { cached: cachedCount, total: TOTAL });
        button.disabled = false;
        labelSpan.textContent = t('offline.retryBtn', { n: failedUrls.length });
        iconWrap.replaceChildren(icon('download', 20));
      } else {
        statusText.textContent = t('offline.countStatus', { cached: cachedCount, total: TOTAL });
        button.disabled = false;
        labelSpan.textContent =
          cachedCount > 0
            ? t('offline.saveRemainingBtn', { n: TOTAL - cachedCount })
            : t('offline.saveAllBtn');
        iconWrap.replaceChildren(icon('download', 20));
      }
    }
    sizeNote.hidden = compact ? true : false;
    messageText.hidden = message.length === 0;
    messageText.textContent = message;
  }

  async function refreshStatus(): Promise<void> {
    const result = await requestPackStatus(urls);
    if (destroyed) return;
    supported = result.supported;
    if (result.supported) {
      cachedCount = result.statuses.filter(Boolean).length;
      if (trackStore) store.setPackCacheCount(cachedCount, cachedCount === TOTAL);
    }
    paint();
  }

  async function startSaving(): Promise<void> {
    if (busy || supported !== true) return;
    const targets = failedUrls.length > 0 ? failedUrls.slice() : urls.slice();
    if (targets.length === 0) return;
    busy = true;
    message = '';
    progress = { processed: 0, total: targets.length, done: 0, failed: 0 };
    paint();
    let outcome;
    try {
      outcome = await cacheAudioPack(targets, (p) => {
        if (destroyed) return;
        progress = p;
        paint();
      });
    } catch {
      outcome = { supported: false, done: 0, failed: targets };
    }
    if (destroyed) return;
    busy = false;
    progress = null;
    if (!outcome.supported) {
      supported = false;
      paint();
      return;
    }
    const previousCached = cachedCount;
    const status = await requestPackStatus(urls);
    if (destroyed) return;
    if (status.supported) {
      cachedCount = status.statuses.filter(Boolean).length;
      if (trackStore) store.setPackCacheCount(cachedCount, cachedCount === TOTAL);
    } else {
      cachedCount = Math.min(TOTAL, Math.max(previousCached, previousCached + outcome.done));
    }
    failedUrls = outcome.failed;
    if (failedUrls.length === 0 && cachedCount >= TOTAL) {
      message = t('offline.msgAll', { total: TOTAL });
    } else if (failedUrls.length > 0) {
      message = t('offline.msgPartial', { cached: cachedCount, failed: failedUrls.length });
    } else {
      message = t('offline.msgSome', { cached: cachedCount });
    }
    paint();
  }

  const onClick = () => {
    void startSaving();
  };
  button.addEventListener('click', onClick);
  paint();

  return {
    element,
    refreshStatus,
    destroy() {
      destroyed = true;
      button.removeEventListener('click', onClick);
    },
  };
}
