export type RecorderErrorCode = 'unsupported' | 'permission' | 'no-device' | 'unknown';

export class RecorderError extends Error {
  code: RecorderErrorCode;
  constructor(code: RecorderErrorCode, message: string) {
    super(message);
    this.name = 'RecorderError';
    this.code = code;
  }
}

export interface RecordingResult {
  blob: Blob;
  durationSec: number;
  mime: string;
  sizeBytes: number;
}

export interface RecordingHandlers {
  /** 100ms 간격으로 지난 시간(ms)을 알려 준다 */
  onTick?: (elapsedMs: number) => void;
  /** 0~1로 정규화한 입력 크기 */
  onLevel?: (level: number) => void;
  /** 10초에 도달해 자동으로 멈췄을 때 결과를 알려 준다 */
  onAutoStop?: (result: RecordingResult) => void;
}

export interface RecordingSession {
  stop(): Promise<RecordingResult>;
  cancel(): void;
  elapsedMs(): number;
  readonly maxSec: number;
}

const MIME_PRIORITY = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];

export function pickRecorderMime(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return null;
  for (const mime of MIME_PRIORITY) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return null;
}

export function isRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined'
  );
}

function mapGetUserMediaError(error: unknown): RecorderError {
  const name = (error as { name?: string } | null)?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return new RecorderError('permission', '마이크 권한이 거부되었어요.');
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return new RecorderError('no-device', '사용할 수 있는 마이크가 없어요.');
  }
  return new RecorderError('unknown', '마이크를 시작하지 못했어요.');
}

/**
 * 최대 maxSec초 녹음을 시작한다. 마이크 권한은 이 함수를 호출할 때(녹음 시작 버튼 클릭)만 요청한다.
 * 기능이 지원되지 않거나 권한이 거부되면 RecorderError를 던진다.
 */
export async function startRecording(maxSec = 10, handlers: RecordingHandlers = {}): Promise<RecordingSession> {
  if (!isRecordingSupported()) {
    throw new RecorderError('unsupported', '이 브라우저에서는 녹음을 할 수 없어요.');
  }

  let stream: MediaStream;
  try {
    // 자연 소리를 최대한 그대로 담기 위해 자동 보정 기능을 끈다.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (error) {
    throw mapGetUserMediaError(error);
  }

  const mime = pickRecorderMime();
  let recorder: MediaRecorder;
  try {
    recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  } catch {
    for (const track of stream.getTracks()) track.stop();
    throw new RecorderError('unsupported', '이 브라우저에서는 녹음을 할 수 없어요.');
  }

  const startedAt = Date.now();
  const chunks: Blob[] = [];
  let elapsed = 0;
  let stopped = false;
  let cancelled = false;
  let autoStopRequested = false;
  let stopPromise: Promise<RecordingResult> | null = null;
  let resolveStop: ((result: RecordingResult) => void) | null = null;
  let rejectStop: ((error: Error) => void) | null = null;
  let intervalId: ReturnType<typeof setInterval> | null = null;

  // 입력 크기 표시용 (녹음 중에만 사용)
  let levelContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let levelBuffer: Float32Array | null = null;

  try {
    const Ctor =
      typeof window !== 'undefined'
        ? (window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        : undefined;
    if (Ctor) {
      levelContext = new Ctor();
      const source = levelContext.createMediaStreamSource(stream);
      analyser = levelContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      levelBuffer = new Float32Array(analyser.fftSize);
      if (levelContext.state === 'suspended') void levelContext.resume().catch(() => undefined);
    }
  } catch {
    levelContext = null;
    analyser = null;
    levelBuffer = null;
  }

  const clearTimer = () => {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };

  const releaseResources = () => {
    clearTimer();
    for (const track of stream.getTracks()) track.stop();
    if (levelContext) {
      const ctx = levelContext;
      levelContext = null;
      void ctx.close().catch(() => undefined);
    }
  };

  const sampleLevel = () => {
    if (!analyser || !levelBuffer) return;
    try {
      analyser.getFloatTimeDomainData(levelBuffer as Float32Array<ArrayBuffer>);
      let sum = 0;
      for (let i = 0; i < levelBuffer.length; i++) sum += levelBuffer[i] * levelBuffer[i];
      const rms = Math.sqrt(sum / levelBuffer.length);
      handlers.onLevel?.(Math.min(1, Math.sqrt(rms) * 2.2));
    } catch {
      // 레벨 표시는 실패해도 녹음에는 영향이 없다
    }
  };

  const buildResult = (): RecordingResult => {
    const type = recorder.mimeType || mime || 'audio/webm';
    const blob = new Blob(chunks, { type });
    const durationSec = Math.min(maxSec, Math.max(0, elapsed / 1000));
    return { blob, durationSec, mime: type, sizeBytes: blob.size };
  };

  recorder.ondataavailable = (event: BlobEvent) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  recorder.onerror = () => {
    if (stopped) return;
    stopped = true;
    releaseResources();
    rejectStop?.(new RecorderError('unknown', '녹음 중 문제가 생겼어요.'));
  };
  recorder.onstop = () => {
    if (cancelled) {
      releaseResources();
      return;
    }
    if (stopped) {
      // onerror 등으로 이미 정리된 경우
      releaseResources();
      return;
    }
    stopped = true;
    releaseResources();
    const result = buildResult();
    resolveStop?.(result);
    if (autoStopRequested) {
      autoStopRequested = false;
      queueMicrotask(() => handlers.onAutoStop?.(result));
    }
  };

  const requestStop = (auto: boolean) => {
    if (stopped || cancelled) return;
    if (recorder.state === 'inactive') {
      // onstop이 불리지 않는 상태를 직접 마무리한다
      stopped = true;
      clearTimer();
      releaseResources();
      const result = buildResult();
      resolveStop?.(result);
      if (auto && !cancelled) queueMicrotask(() => handlers.onAutoStop?.(result));
      return;
    }
    if (auto) autoStopRequested = true;
    clearTimer();
    try {
      recorder.stop();
    } catch {
      // 이미 멈춘 경우 onstop이 정리한다
    }
  };

  stopPromise = new Promise<RecordingResult>((resolve, reject) => {
    resolveStop = resolve;
    rejectStop = reject;
  });
  // 아무도 await하지 않는 stopPromise의 거부가 처리되지 않은 예외로 보이지 않게 한다.
  stopPromise.catch(() => undefined);

  try {
    recorder.start(250);
  } catch {
    stopped = true;
    releaseResources();
    throw new RecorderError('unsupported', '이 브라우저에서는 녹음을 할 수 없어요.');
  }
  elapsed = Date.now() - startedAt;

  intervalId = setInterval(() => {
    if (stopped || cancelled) return;
    elapsed = Date.now() - startedAt;
    if (elapsed >= maxSec * 1000) {
      elapsed = maxSec * 1000;
      handlers.onTick?.(elapsed);
      handlers.onLevel?.(0);
      requestStop(true);
      return;
    }
    handlers.onTick?.(elapsed);
    sampleLevel();
  }, 100);

  return {
    maxSec,
    elapsedMs: () => (stopped || cancelled ? elapsed : Math.min(maxSec * 1000, Date.now() - startedAt)),
    stop() {
      requestStop(false);
      return stopPromise as Promise<RecordingResult>;
    },
    cancel() {
      if (cancelled) return;
      cancelled = true;
      stopped = true;
      clearTimer();
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // 무시
      }
      releaseResources();
    },
  };
}
