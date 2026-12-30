import { store } from '../app/store';
import {
  cacheAudioPack,
  packAudioUrls,
  requestPackStatus,
  type PackCacheProgress,
} from '../app/offline';
import { stampsPack } from '../data/stamps-pack';
import { el, icon } from './dom';

const TOTAL = stampsPack.stamps.length;
const urls = packAudioUrls(stampsPack);
/** 30개 합계 약 1.8MB (각 약 60KB) */
const PACK_SIZE_LABEL = '약 1.8MB';

export interface OfflinePackPanelOptions {
  compact?: boolean;
  testIdPrefix?: string;
}

export interface OfflinePackPanelController {
  element: HTMLElement;
  refreshStatus(): Promise<void>;
  destroy(): void;
}

/**
 * 오프라인 소리 팩 저장 패널 (설정·우표첩에서 공용).
 * 페이지 CSP가 connect-src 'none'이라 서비스 워커에 캐시를 맡기고 진행률만 받아 표시한다.
 */
export function createOfflinePackPanel(options: OfflinePackPanelOptions = {}): OfflinePackPanelController {
  const prefix = options.testIdPrefix ?? 'offline';
  const compact = options.compact === true;

  let supported: boolean | null = null;
  let cachedCount = 0;
  let busy = false;
  let progress: PackCacheProgress | null = null;
  let failedUrls: string[] = [];
  let message = '';
  let destroyed = false;

  const statusText = el('p', { class: 'offline-status', 'data-testid': `${prefix}-status` }, '이 기기에 저장된 소리를 확인하고 있어요…');
  const sizeNote = el(
    'p',
    { class: 'offline-size-note' },
    `소리 30개를 모두 저장하면 약 1.8MB의 공간을 써요. 한 번 들은 소리는 저절로 이 기기에 저장돼요.`,
  );
  const progressFill = el('div', { class: 'progress-fill' });
  const progressBar = el(
    'div',
    {
      class: 'progress-track',
      role: 'progressbar',
      'aria-label': '오프라인 소리 팩 저장 진행률',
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
  const button = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary offline-button',
      'data-testid': `${prefix}-button`,
    },
    iconWrap,
    el('span', { class: 'offline-button-label' }, '오프라인 소리 팩 저장'),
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
    const label = button.querySelector<HTMLElement>('.offline-button-label');
    const iconSpan = button.querySelector<HTMLElement>('.btn-icon');

    if (supported === false) {
      statusText.textContent = `이 기기에 저장된 소리: 확인할 수 없어요`;
      button.disabled = true;
      if (label) label.textContent = '오프라인 소리 팩 저장';
      noteForUnsupported.hidden = false;
      noteForUnsupported.textContent =
        '오프라인 소리 팩 저장은 배포된 앱(HTTPS 또는 localhost)의 서비스 워커가 준비됐을 때 쓸 수 있어요. 지금은 한 번 들은 소리만 기기에 남아요.';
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
      statusText.textContent = '이 기기에 저장된 소리를 확인하고 있어요…';
      button.disabled = true;
      sizeNote.hidden = compact ? true : false;
      return;
    }

    // supported === true
    if (busy && progress) {
      const activeTotal = progress.total > 0 ? progress.total : TOTAL;
      statusText.textContent = `오프라인 소리 팩을 저장하는 중이에요. (${progress.processed} / ${activeTotal})`;
      progressBar.hidden = false;
      progressBar.setAttribute('aria-valuemax', String(activeTotal));
      progressBar.setAttribute('aria-valuenow', String(progress.processed));
      progressFill.style.width = `${activeTotal > 0 ? (progress.processed / activeTotal) * 100 : 0}%`;
      progressText.hidden = false;
      progressText.textContent = `저장 ${progress.processed} / ${activeTotal} · 남은 소리 ${Math.max(0, activeTotal - progress.processed)}개`;
      button.disabled = true;
      if (label) label.textContent = `저장하는 중… (${progress.processed} / ${activeTotal})`;
      if (iconSpan) iconSpan.replaceChildren(icon('headphones', 20));
    } else {
      progressBar.hidden = true;
      progressText.hidden = true;
      if (cachedCount >= TOTAL) {
        statusText.textContent = `이 기기에 저장된 소리: ${cachedCount} / ${TOTAL}`;
        button.disabled = true;
        if (label) label.textContent = '30개 모두 저장됨';
        if (iconSpan) iconSpan.replaceChildren(icon('check', 20));
      } else if (failedUrls.length > 0) {
        statusText.textContent = `이 기기에 저장된 소리: ${cachedCount} / ${TOTAL}`;
        button.disabled = false;
        if (label) label.textContent = `저장하지 못한 ${failedUrls.length}개 다시 시도`;
        if (iconSpan) iconSpan.replaceChildren(icon('download', 20));
      } else {
        statusText.textContent = `이 기기에 저장된 소리: ${cachedCount} / ${TOTAL}`;
        button.disabled = false;
        if (label) {
          label.textContent =
            cachedCount > 0
              ? `오프라인 소리 팩 저장 (남은 ${TOTAL - cachedCount}개)`
              : `오프라인 소리 팩 저장 (30개 · ${PACK_SIZE_LABEL})`;
        }
        if (iconSpan) iconSpan.replaceChildren(icon('download', 20));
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
      store.setPackCacheCount(cachedCount, cachedCount === TOTAL);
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
      store.setPackCacheCount(cachedCount, cachedCount === TOTAL);
    } else {
      cachedCount = Math.min(TOTAL, Math.max(previousCached, previousCached + outcome.done));
    }
    failedUrls = outcome.failed;
    if (failedUrls.length === 0 && cachedCount >= TOTAL) {
      message = `소리 ${TOTAL}개를 모두 이 기기에 저장했어요. 이제 인터넷이 없어도 들을 수 있어요.`;
    } else if (failedUrls.length > 0) {
      message = `소리 ${cachedCount}개를 저장했어요. ${failedUrls.length}개는 저장하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.`;
    } else {
      message = `소리 ${cachedCount}개를 이 기기에 저장했어요.`;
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
