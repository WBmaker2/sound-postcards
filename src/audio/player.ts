export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'ended' | 'error';
export type PlayerErrorKind = 'offline' | 'load';

export interface PlayerSnapshot {
  status: PlayerStatus;
  src: string | null;
  currentTime: number;
  duration: number;
  errorKind: PlayerErrorKind | null;
  errorMessage: string | null;
}

export const OFFLINE_AUDIO_MESSAGE =
  '소리를 아직 이 기기에 저장하지 않았어요. 온라인에서 한 번 들으면 오프라인에서도 들을 수 있어요.';
export const LOAD_ERROR_MESSAGE = '소리를 불러오지 못했어요. 힌트와 해설로 계속해요.';

type PlayerListener = (snapshot: PlayerSnapshot) => void;

const listeners = new Set<PlayerListener>();
let snapshot: PlayerSnapshot = {
  status: 'idle',
  src: null,
  currentTime: 0,
  duration: 0,
  errorKind: null,
  errorMessage: null,
};
let audioEl: HTMLAudioElement | null = null;
let currentOnEnded: (() => void) | null = null;
let playToken = 0;
let rafId: number | null = null;
let volume = 0.7;
let playbackRate = 1;
let loopRange: { start: number; end: number } | null = null;

let audioContext: AudioContext | null = null;
let gainNode: GainNode | null = null;
let routedThroughWebAudio = false;

function emit(patch: Partial<PlayerSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener(snapshot);
}

function hasAudioContextCtor(): boolean {
  return typeof window !== 'undefined' && typeof (window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext) === 'function';
}

function newAudioContext(): AudioContext | null {
  if (!hasAudioContextCtor()) return null;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

/**
 * 볼륨을 확실히 반영하기 위해 Audio 요소를 Web Audio GainNode에 연결한다.
 * (iOS Safari는 HTMLMediaElement.volume이 읽기 전용이라 GainNode가 필요하다.)
 * 연결에 실패하면 Audio.volume으로 대신한다.
 */
function ensureAudioGraph(): void {
  if (routedThroughWebAudio || !audioEl) return;
  try {
    if (!audioContext) {
      audioContext = newAudioContext();
      if (!audioContext) return;
      gainNode = audioContext.createGain();
      gainNode.connect(audioContext.destination);
    }
    if (!gainNode) return;
    const source = audioContext.createMediaElementSource(audioEl);
    source.connect(gainNode);
    routedThroughWebAudio = true;
    if (audioContext.state === 'suspended') {
      void audioContext.resume().catch(() => undefined);
    }
  } catch {
    routedThroughWebAudio = false;
  }
  applyVolume();
}

function applyVolume(): void {
  if (audioEl) {
    try {
      audioEl.volume = routedThroughWebAudio ? 1 : volume;
    } catch {
      // 일부 브라우저는 volume 설정을 막을 수 있다 (Web Audio GainNode가 대신한다)
    }
  }
  if (gainNode && audioContext) {
    try {
      gainNode.gain.setValueAtTime(volume, audioContext.currentTime);
    } catch {
      gainNode.gain.value = volume;
    }
  }
}

export function setPlayerVolume(volume0to100: number): void {
  const clamped = Number.isFinite(volume0to100) ? Math.max(0, Math.min(100, volume0to100)) : 70;
  volume = clamped / 100;
  applyVolume();
}

function applyRate(): void {
  if (!audioEl) return;
  try {
    audioEl.defaultPlaybackRate = playbackRate;
    audioEl.playbackRate = playbackRate;
  } catch {
    // 일부 브라우저는 재생 준비 전 설정을 막을 수 있다
  }
}

/** 해설 카드의 ‘자세히 듣기’용 재생 속도 (0.5~2, 기본 1) */
export function setPlayerRate(rate: number): void {
  playbackRate = Number.isFinite(rate) ? Math.max(0.5, Math.min(2, rate)) : 1;
  applyRate();
}

export function getPlayerRate(): number {
  return playbackRate;
}

/** null이면 구간 반복을 끈다. start~end는 초 단위이며 0.2초 이상이어야 한다. */
export function setPlayerLoopRange(start: number | null, end?: number): void {
  if (start === null || typeof end !== 'number' || !Number.isFinite(start) || !Number.isFinite(end) || end - start < 0.2) {
    loopRange = null;
    return;
  }
  loopRange = { start: Math.max(0, start), end: Math.max(0, end) };
}

export function getPlayerLoopRange(): { start: number; end: number } | null {
  return loopRange ? { ...loopRange } : null;
}

function enforceLoop(el: HTMLAudioElement): void {
  if (!loopRange || snapshot.status !== 'playing') return;
  const end = Math.min(loopRange.end, Number.isFinite(el.duration) && el.duration > 0 ? el.duration : loopRange.end);
  if (end - loopRange.start < 0.2) return;
  if (el.currentTime >= end || el.currentTime < loopRange.start - 0.25) {
    try {
      el.currentTime = loopRange.start;
    } catch {
      // 메타데이터가 없으면 다음 tick에서 다시 시도한다
    }
  }
}

function stopRaf(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function tick(): void {
  const el = audioEl;
  if (!el || snapshot.status !== 'playing') {
    rafId = null;
    return;
  }
  const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : snapshot.duration;
  enforceLoop(el);
  emit({ currentTime: el.currentTime, duration });
  rafId = requestAnimationFrame(tick);
}

function startRaf(): void {
  stopRaf();
  if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(tick);
}

function classifyAndEmitError(): void {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const kind: PlayerErrorKind = offline ? 'offline' : 'load';
  stopRaf();
  emit({
    status: 'error',
    currentTime: 0,
    errorKind: kind,
    errorMessage: kind === 'offline' ? OFFLINE_AUDIO_MESSAGE : LOAD_ERROR_MESSAGE,
  });
}

function handleEnded(): void {
  if (!audioEl) return;
  // 반복 구간이 소리 끝까지 닿아 있으면 끝났을 때 시작점으로 되돌려 다시 재생한다.
  if (loopRange && loopRange.end >= (Number.isFinite(snapshot.duration) ? snapshot.duration : 0) - 0.15) {
    try {
      audioEl.currentTime = loopRange.start;
      void audioEl.play().catch(() => undefined);
      return;
    } catch {
      // 아래 일반 종료 처리
    }
  }
  stopRaf();
  const duration = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : snapshot.duration;
  emit({ status: 'ended', currentTime: duration, duration });
  const callback = currentOnEnded;
  currentOnEnded = null;
  if (callback) callback();
}

function handleError(): void {
  if (!audioEl || !snapshot.src) return;
  // 멈춘 뒤 늦게 도착한 오류 이벤트는 무시한다.
  if (snapshot.status !== 'loading' && snapshot.status !== 'playing') return;
  currentOnEnded = null;
  classifyAndEmitError();
}

function getAudio(): HTMLAudioElement {
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.preload = 'auto';
    audioEl.addEventListener('ended', handleEnded);
    audioEl.addEventListener('error', handleError);
    audioEl.addEventListener('timeupdate', () => {
      if (!audioEl || snapshot.status !== 'playing') return;
      // rAF가 없는 환경(백그라운드 탭 등)에서도 진행 시간을 반영한다.
      if (rafId === null) {
        enforceLoop(audioEl);
        const duration = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : snapshot.duration;
        emit({ currentTime: audioEl.currentTime, duration });
      }
    });
  }
  return audioEl;
}

function haltCurrent(): void {
  stopRaf();
  if (audioEl) {
    audioEl.pause();
    try {
      audioEl.currentTime = 0;
    } catch {
      // 메타데이터가 아직 없으면 currentTime을 못 바꿀 수 있다 (새 src를 넣으면 초기화된다)
    }
  }
}

/**
 * 한 번에 하나만 재생한다. 사용자 클릭 같은 제스처 안에서 호출해야 한다.
 * 재생 시작에 성공하면 await 뒤 snapshot.status가 'playing'이 되고,
 * 실패하면 'error'와 errorMessage가 채워진다(예외를 던지지 않는다).
 */
export async function playClip(src: string, onEnded?: () => void): Promise<void> {
  const el = getAudio();
  playToken++;
  const token = playToken;
  currentOnEnded = onEnded ?? null;
  stopRaf();
  el.pause();

  ensureAudioGraph();
  applyVolume();

  emit({
    status: 'loading',
    src,
    currentTime: 0,
    duration: 0,
    errorKind: null,
    errorMessage: null,
  });

  try {
    el.src = src;
    el.load();
    applyRate();
    await el.play();
    if (token !== playToken) return;
    const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : snapshot.duration;
    if (snapshot.status !== 'error') {
      emit({ status: 'playing', src, currentTime: el.currentTime, duration });
      startRaf();
    }
  } catch (error) {
    if (token !== playToken) return;
    const name = (error as { name?: string } | null)?.name;
    if (name === 'AbortError') return; // 다른 재생·정지로 중단된 경우
    if (snapshot.status === 'loading' && snapshot.src === src) {
      currentOnEnded = null;
      classifyAndEmitError();
    }
  }
}

/** 현재 재생을 멈추고 처음 상태로 돌린다. */
export function stopClip(): void {
  playToken++;
  currentOnEnded = null;
  haltCurrent();
  if (snapshot.status !== 'idle') {
    emit({ status: 'idle', currentTime: 0, errorKind: null, errorMessage: null });
  }
}

/** 같은 소리가 재생 중이면 멈추고, 아니면 처음부터 재생한다. */
export async function toggleClip(src: string, onEnded?: () => void): Promise<void> {
  if (snapshot.src === src && (snapshot.status === 'playing' || snapshot.status === 'loading')) {
    stopClip();
    return;
  }
  await playClip(src, onEnded);
}

export function getPlayerSnapshot(): PlayerSnapshot {
  return snapshot;
}

export function isPlayingSrc(src: string): boolean {
  return snapshot.src === src && (snapshot.status === 'playing' || snapshot.status === 'loading');
}

export function subscribePlayer(listener: PlayerListener): () => void {
  listeners.add(listener);
  listener(snapshot);
  return () => {
    listeners.delete(listener);
  };
}
