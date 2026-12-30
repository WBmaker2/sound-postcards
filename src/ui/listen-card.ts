import {
  getPlayerSnapshot,
  playClip,
  stopClip,
  subscribePlayer,
  type PlayerSnapshot,
  type PlayerStatus,
} from '../audio/player';
import { describeWaveform, drawWaveform, waveformForStamp } from '../audio/waveform';
import { resolveAudioUrl } from '../app/offline';
import { isReducedMotion } from '../app/store';
import type { SoundStamp } from '../domain/types';
import { getLanguage, t } from '../i18n';
import { el, icon } from './dom';

export interface ListenCardOptions {
  stamp: SoundStamp;
  /** limited: 추리 단계(남은 횟수 제한). unlimited: 해설 카드·상세(횟수 제한 없음) */
  mode: 'limited' | 'unlimited';
  /** limited 모드의 남은 횟수 (기본 2) */
  remaining?: number;
  /** limited 모드에서 재생이 실제로 시작된 뒤 남은 횟수를 알려 준다 */
  onPlayStarted?: (remaining: number) => void;
  /** unlimited 모드 버튼 기본 라벨 (없으면 언어별 '다시 듣기') */
  idleLabel?: string;
  testIdPrefix?: string;
}

export interface ListenCardController {
  element: HTMLElement;
  setRemaining(remaining: number): void;
  refresh(): void;
  stopIfPlaying(): void;
  destroy(): void;
}

let listenSeq = 0;

function clock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds - 0.0001));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/**
 * 소리 듣기 버튼 + 파형 캔버스 + 남은 시간 + 상태 알림을 묶은 재사용 컴포넌트.
 * 자동 재생하지 않으며 사용자 클릭에서만 재생한다. 한 번에 하나만 재생되는 건 플레이어가 보장한다.
 */
export function createListenCard(options: ListenCardOptions): ListenCardController {
  const prefix = options.testIdPrefix ?? `listen-${++listenSeq}`;
  const limited = options.mode === 'limited';
  const maxPlays = 2;
  let remaining = limited ? Math.min(maxPlays, Math.max(0, options.remaining ?? 2)) : Infinity;
  const src = resolveAudioUrl(options.stamp.audioSrc);
  const duration = options.stamp.durationSec;
  const peaks = waveformForStamp(options.stamp.id);

  let lastOwnStatus: PlayerStatus | 'other' = 'other';
  let destroyed = false;
  let lastDrawProgress = -1;
  let lastMotion: string | null = null;

  const iconWrap = el('span', { class: 'listen-icon', 'aria-hidden': 'true' });
  const labelSpan = el('span', { class: 'listen-label' });
  const button = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-listen',
      'data-testid': `${prefix}-button`,
      'aria-label': t('listen.listen'),
    },
    iconWrap,
    labelSpan,
  );

  const canvas = el('canvas', {
    class: 'waveform-canvas',
    role: 'img',
    'aria-label': describeWaveform(peaks, getLanguage()),
    'data-testid': `${prefix}-canvas`,
  });
  const progressFill = el('div', { class: 'wave-progress-fill' });
  const progressTrack = el(
    'div',
    { class: 'wave-progress', 'data-testid': `${prefix}-progress`, hidden: true },
    progressFill,
  );
  const timeText = el(
    'span',
    { class: 'listen-time', 'data-testid': `${prefix}-time` },
    t('listen.time', { clock: clock(duration) }),
  );
  const metaRow = el(
    'div',
    { class: 'listen-meta' },
    timeText,
    el('span', { class: 'listen-caption' }, t('listen.caption')),
  );
  const liveRegion = el('p', {
    class: 'sr-only',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true',
    'data-testid': `${prefix}-live`,
  });
  const exhaustedNote = el(
    'p',
    { class: 'listen-exhausted', 'data-testid': `${prefix}-exhausted`, hidden: true },
    t('listen.exhaustedNote'),
  );
  const errorBox = el('p', {
    class: 'listen-error',
    role: 'alert',
    'data-testid': `${prefix}-error`,
    hidden: true,
  });
  const waveWrap = el('div', { class: 'listen-wave' }, canvas, progressTrack, metaRow);
  const mainWrap = el(
    'div',
    { class: 'listen-main' },
    button,
    el('p', { class: 'listen-sub' }, t('listen.sub')),
    exhaustedNote,
  );
  const element = el(
    'section',
    {
      class: 'listen-card',
      'aria-label': t('listen.sectionAria'),
      'data-testid': `${prefix}-card`,
    },
    mainWrap,
    waveWrap,
    liveRegion,
    errorBox,
  );

  function announce(message: string): void {
    liveRegion.textContent = message;
  }

  function isMine(snap: PlayerSnapshot): boolean {
    return snap.src === src;
  }

  function currentOwnStatus(snap: PlayerSnapshot): PlayerStatus | 'other' {
    return isMine(snap) ? snap.status : 'other';
  }

  function draw(progress: number, reduced: boolean): void {
    if (reduced) {
      drawWaveform(canvas, peaks, 0);
    } else {
      drawWaveform(canvas, peaks, progress);
    }
    canvas.setAttribute('data-motion', reduced ? 'static' : 'animated');
  }

  function refresh(snapOverride?: PlayerSnapshot): void {
    if (destroyed) return;
    const snap = snapOverride ?? getPlayerSnapshot();
    const mine = isMine(snap);
    const status = mine ? snap.status : 'idle';
    const reduced = isReducedMotion();
    const replayLabel = options.idleLabel ?? t('listen.replay');

    // 버튼 상태
    let labelText: string;
    let ariaLabel: string;
    let disabled = false;
    let iconName: 'speaker' | 'stop' = 'speaker';
    if (status === 'loading') {
      labelText = t('listen.loading');
      ariaLabel = t('listen.loadingAria');
      disabled = true;
    } else if (status === 'playing') {
      labelText = t('listen.stop');
      ariaLabel = t('listen.stopAria');
      iconName = 'stop';
    } else if (limited && remaining <= 0) {
      labelText = t('listen.exhaustedBtn', { max: maxPlays });
      ariaLabel = t('listen.exhaustedAria');
      disabled = true;
    } else if (limited) {
      labelText = t('listen.limited', { remaining, max: maxPlays });
      ariaLabel = t('listen.ariaRemaining', { n: remaining });
    } else {
      labelText = replayLabel;
      ariaLabel = replayLabel;
    }
    labelSpan.textContent = labelText;
    button.setAttribute('aria-label', ariaLabel);
    button.disabled = disabled;
    button.classList.toggle('is-playing', status === 'playing');
    button.classList.toggle('is-loading', status === 'loading');
    iconWrap.replaceChildren(icon(iconName, 22));

    // 파형·진행
    const elapsed = mine ? Math.max(0, snap.currentTime) : 0;
    const rawProgress = mine ? Math.max(0, Math.min(1, elapsed / duration)) : 0;
    const progress = status === 'ended' && mine ? 1 : rawProgress;

    progressTrack.hidden = !reduced;
    if (reduced) {
      progressFill.style.width = `${(progress * 100).toFixed(2)}%`;
    }

    const motionChanged = lastMotion !== (reduced ? 'static' : 'animated');
    const progressChanged = Math.abs(progress - lastDrawProgress) > 0.004;
    if (reduced) {
      // 모션 줄이기: 실루엣은 정적, 진행 막대만 가끔 갱신
      if (motionChanged || lastDrawProgress < 0) {
        draw(progress, true);
        lastDrawProgress = progress;
      }
    } else if (motionChanged || progressChanged || status !== lastOwnStatus) {
      draw(progress, false);
      lastDrawProgress = progress;
    }
    lastMotion = reduced ? 'static' : 'animated';

    // 남은 시간
    if (status === 'error') {
      timeText.textContent = t('listen.timeNone');
    } else if (status === 'ended' && mine) {
      timeText.textContent = t('listen.time', { clock: '0:00' });
    } else {
      const left = Math.max(0, duration - elapsed);
      timeText.textContent = t('listen.time', { clock: clock(left) });
    }

    // 오류 안내 (플레이어의 오류 종류를 현재 언어 문구로 바꿔 보여 준다)
    if (mine && status === 'error' && snap.errorMessage) {
      errorBox.hidden = false;
      errorBox.textContent = snap.errorKind === 'offline' ? t('audio.offline') : t('audio.loadError');
    } else {
      errorBox.hidden = true;
      errorBox.textContent = '';
    }

    // 횟수 소진 안내
    exhaustedNote.hidden = !(limited && remaining <= 0 && status !== 'playing' && status !== 'loading');

    // 상태 변화 알림 (aria-live)
    const own = currentOwnStatus(snap);
    if (own !== lastOwnStatus) {
      const wasMineActive = lastOwnStatus === 'playing' || lastOwnStatus === 'loading';
      if (own === 'loading') {
        announce(t('listen.liveLoading'));
      } else if (own === 'playing') {
        // limited 모드의 시작 알림은 횟수를 줄인 뒤 handleClick에서 한 번만 알린다.
        if (!limited) announce(t('listen.liveStarted'));
      } else if (own === 'ended') {
        if (limited) {
          announce(
            remaining > 0
              ? t('listen.liveEndedLimitedLeft', { n: remaining })
              : t('listen.liveEndedLimitedNone'),
          );
        } else {
          announce(t('listen.liveEnded'));
        }
      } else if (wasMineActive && (own === 'idle' || own === 'other')) {
        announce(t('listen.liveStopped'));
      }
      lastOwnStatus = own;
    }
  }

  async function handleClick(): Promise<void> {
    const snap = getPlayerSnapshot();
    if (isMine(snap) && (snap.status === 'playing' || snap.status === 'loading')) {
      stopClip();
      return;
    }
    if (limited && remaining <= 0) return;
    await playClip(src);
    const after = getPlayerSnapshot();
    if (after.src === src && after.status === 'playing' && limited) {
      remaining = Math.max(0, remaining - 1);
      options.onPlayStarted?.(remaining);
      refresh();
      announce(t('listen.liveStartedLimited', { n: remaining }));
    }
  }

  const onClick = () => {
    void handleClick();
  };
  button.addEventListener('click', onClick);

  const unsubscribe = subscribePlayer((snap) => refresh(snap));

  let resizeObserver: ResizeObserver | null = null;
  const onResize = () => {
    if (destroyed) return;
    lastDrawProgress = -1;
    lastMotion = null;
    refresh();
  };
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(canvas);
  }
  window.addEventListener('resize', onResize);

  refresh();

  return {
    element,
    setRemaining(next: number) {
      remaining = limited ? Math.max(0, Math.min(maxPlays, next)) : Infinity;
      refresh();
    },
    refresh() {
      refresh();
    },
    stopIfPlaying() {
      const snap = getPlayerSnapshot();
      if (isMine(snap) && (snap.status === 'playing' || snap.status === 'loading')) stopClip();
    },
    destroy() {
      if (destroyed) return;
      const snap = getPlayerSnapshot();
      if (isMine(snap) && (snap.status === 'playing' || snap.status === 'loading')) stopClip();
      destroyed = true;
      unsubscribe();
      button.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
    },
  };
}
