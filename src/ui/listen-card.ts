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
import { el, icon } from './dom';

export interface ListenCardOptions {
  stamp: SoundStamp;
  /** limited: 추리 단계(남은 횟수 제한). unlimited: 해설 카드·상세(횟수 제한 없음) */
  mode: 'limited' | 'unlimited';
  /** limited 모드의 남은 횟수 (기본 2) */
  remaining?: number;
  /** limited 모드에서 재생이 실제로 시작된 뒤 남은 횟수를 알려 준다 */
  onPlayStarted?: (remaining: number) => void;
  /** unlimited 모드 버튼 기본 라벨 */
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
  const waveformLabel = describeWaveform(peaks);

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
      'aria-label': '소리 듣기',
    },
    iconWrap,
    labelSpan,
  );

  const canvas = el('canvas', {
    class: 'waveform-canvas',
    role: 'img',
    'aria-label': waveformLabel,
    'data-testid': `${prefix}-canvas`,
  });
  const progressFill = el('div', { class: 'wave-progress-fill' });
  const progressTrack = el(
    'div',
    { class: 'wave-progress', 'data-testid': `${prefix}-progress`, hidden: true },
    progressFill,
  );
  const timeText = el('span', { class: 'listen-time', 'data-testid': `${prefix}-time` }, `남은 시간 ${clock(duration)}`);
  const metaRow = el(
    'div',
    { class: 'listen-meta' },
    timeText,
    el('span', { class: 'listen-caption' }, '파형은 소리의 모양을 보여 줘요'),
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
    '두 번 다 들었어요. 이제 권역을 고르거나 힌트를 봐 주세요. 해설 카드에서는 다시 들을 수 있어요.',
  );
  const errorBox = el('p', {
    class: 'listen-error',
    role: 'alert',
    'data-testid': `${prefix}-error`,
    hidden: true,
  });
  const waveWrap = el(
    'div',
    { class: 'listen-wave' },
    canvas,
    progressTrack,
    metaRow,
  );
  const mainWrap = el(
    'div',
    { class: 'listen-main' },
    button,
    el('p', { class: 'listen-sub' }, '누를 때만 재생돼요 · 자동 재생 없음'),
    exhaustedNote,
  );
  const element = el(
    'section',
    { class: 'listen-card', 'aria-label': '소리 듣기', 'data-testid': `${prefix}-card` },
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

    // 버튼 상태
    let labelText: string;
    let ariaLabel: string;
    let disabled = false;
    let iconName: 'speaker' | 'stop' | 'pause' = 'speaker';
    if (status === 'loading') {
      labelText = '소리 불러오는 중…';
      ariaLabel = '소리를 불러오는 중';
      disabled = true;
    } else if (status === 'playing') {
      labelText = '정지';
      ariaLabel = '소리 정지';
      iconName = 'stop';
    } else if (limited && remaining <= 0) {
      labelText = `듣기 횟수를 다 썼어요 (0 / ${maxPlays})`;
      ariaLabel = '듣기 횟수를 다 썼어요';
      disabled = true;
    } else if (limited) {
      labelText = `소리 듣기 (${remaining} / ${maxPlays})`;
      ariaLabel = `소리 듣기, 남은 횟수 ${remaining}회`;
    } else {
      labelText = options.idleLabel ?? '다시 듣기';
      ariaLabel = labelText;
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
      timeText.textContent = '남은 시간 —';
    } else if (status === 'ended' && mine) {
      timeText.textContent = '남은 시간 0:00';
    } else {
      const left = Math.max(0, duration - elapsed);
      timeText.textContent = `남은 시간 ${clock(left)}`;
    }

    // 오류 안내
    if (mine && status === 'error' && snap.errorMessage) {
      errorBox.hidden = false;
      errorBox.textContent = snap.errorMessage;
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
        announce('소리를 불러오는 중이에요.');
      } else if (own === 'playing') {
        // limited 모드의 시작 알림은 횟수를 줄인 뒤 handleClick에서 한 번만 알린다.
        if (!limited) announce('소리 재생을 시작했어요.');
      } else if (own === 'ended') {
        announce(
          limited
            ? remaining > 0
              ? `소리가 끝났어요. 남은 듣기 횟수 ${remaining}회.`
              : '소리가 끝났어요. 듣기 횟수를 다 썼어요.'
            : '소리가 끝났어요.',
        );
      } else if (wasMineActive && (own === 'idle' || own === 'other')) {
        announce('소리를 멈췄어요.');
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
      // 남은 횟수를 버튼·알림에 즉시 반영
      refresh();
      announce(`소리 재생을 시작했어요. 남은 듣기 횟수 ${remaining}회.`);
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

  // 첫 그리기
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
