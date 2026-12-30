/**
 * 녹음 다듬기: 브라우저 안에서 오디오를 디코딩해 고른 구간만 16kHz 모노 WAV(16-bit PCM)로 다시 저장한다.
 * 서버·외부 라이브러리 없이 Web Audio API만 사용한다.
 */

export const TRIM_SAMPLE_RATE = 16000;

/** Float32(-1..1) 모노 샘플을 16-bit PCM WAV Blob으로 만든다. (순수 함수) */
export function encodeWavPcm16(samples: Float32Array, sampleRate: number): Blob {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const raw = samples[i];
    const clamped = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
    const value = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(offset, value, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export interface TrimmedAudio {
  blob: Blob;
  durationSec: number;
  sizeBytes: number;
  mime: 'audio/wav';
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? null;
}

function getOfflineContextCtor(): typeof OfflineAudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.OfflineAudioContext ??
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext ??
    null
  );
}

/** Blob에서 startSec~endSec 구간을 잘라 16kHz 모노 WAV로 다시 만든다. */
export async function trimAudioBlob(blob: Blob, startSec: number, endSec: number): Promise<TrimmedAudio> {
  const AudioCtor = getAudioContextCtor();
  const OfflineCtor = getOfflineContextCtor();
  if (!AudioCtor || !OfflineCtor) throw new Error('audio-context-unavailable');

  const decodeCtx = new AudioCtor();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeCtx.decodeAudioData(await blob.arrayBuffer());
  } finally {
    void decodeCtx.close().catch(() => undefined);
  }
  const total = decoded.duration;
  if (!Number.isFinite(total) || total <= 0) throw new Error('decode-failed');
  const start = Math.max(0, Math.min(total, startSec));
  const end = Math.max(start, Math.min(total, endSec));
  const span = end - start;
  if (span < 0.1) throw new Error('too-short');
  const frames = Math.max(1, Math.ceil(span * TRIM_SAMPLE_RATE));
  const offline = new OfflineCtor(1, frames, TRIM_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0, start, span);
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0);
  const wav = encodeWavPcm16(samples, TRIM_SAMPLE_RATE);
  return {
    blob: wav,
    durationSec: Math.round(rendered.duration * 10) / 10,
    sizeBytes: wav.size,
    mime: 'audio/wav',
  };
}
