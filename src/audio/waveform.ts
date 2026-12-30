import { THEME_WAVEFORMS } from '../data/theme-waveforms';
import { WAVEFORM_PEAK_COUNT, WAVEFORMS } from '../data/waveforms';

/** 샘플 배열에서 구간별 최대 진폭(0~1)을 뽑는다. 빈 버퍼는 0으로 채운 배열을 돌려준다. */
export function computePeaks(samples: Float32Array | number[], buckets = WAVEFORM_PEAK_COUNT): number[] {
  if (!Number.isFinite(buckets) || buckets <= 0) return [];
  const count = Math.floor(buckets);
  const peaks = new Array<number>(count).fill(0);
  if (!samples || samples.length === 0) return peaks;
  const n = samples.length;
  for (let b = 0; b < count; b++) {
    const from = Math.floor((b * n) / count);
    const to = Math.min(n, Math.max(from + 1, Math.floor(((b + 1) * n) / count)));
    let max = 0;
    for (let i = from; i < to; i++) {
      const value = Math.abs(Number(samples[i]));
      if (Number.isFinite(value) && value > max) max = value;
    }
    peaks[b] = Math.min(1, max);
  }
  return peaks;
}

/** 피크 배열(0~1)을 base64 문자열(바이트 0~255)로 바꾼다. */
export function encodePeaks(peaks: readonly number[]): string {
  let binary = '';
  for (const peak of peaks) {
    const clamped = Number.isFinite(peak) ? Math.max(0, Math.min(1, peak)) : 0;
    binary += String.fromCharCode(Math.round(clamped * 255));
  }
  return btoa(binary);
}

/** base64 문자열을 0~1 피크 배열로 되돌린다. 잘못된 값이면 0으로 채운 배열을 돌려준다. */
export function decodePeaks(encoded: string, buckets = WAVEFORM_PEAK_COUNT): number[] {
  const empty = () => new Array<number>(Math.max(0, Math.floor(buckets))).fill(0);
  if (typeof encoded !== 'string' || encoded.length === 0) return empty();
  try {
    const binary = atob(encoded);
    if (binary.length === 0) return empty();
    const peaks: number[] = [];
    for (let i = 0; i < binary.length; i++) peaks.push(binary.charCodeAt(i) / 255);
    return peaks;
  } catch {
    return empty();
  }
}

export function waveformForStamp(stampId: string): number[] {
  const encoded = WAVEFORMS[stampId] ?? THEME_WAVEFORMS[stampId];
  if (!encoded) return new Array<number>(WAVEFORM_PEAK_COUNT).fill(0);
  return decodePeaks(encoded);
}

/** 파형 모양을 말로 설명한다(스크린리더용 그림 설명). */
export function describeWaveform(peaks: readonly number[]): string {
  if (!peaks || peaks.length === 0) return '10초 파형이에요. 파형 정보가 없어요.';
  const third = Math.max(1, Math.floor(peaks.length / 3));
  const avg = (from: number, to: number) => {
    let sum = 0;
    for (let i = from; i < to; i++) sum += Number.isFinite(peaks[i]) ? peaks[i] : 0;
    return sum / Math.max(1, to - from);
  };
  const first = avg(0, third);
  const middle = avg(third, third * 2);
  const last = avg(third * 2, peaks.length);
  const loudest = Math.max(first, middle, last);
  if (loudest < 0.02) return '10초 파형이에요. 소리 크기가 아주 작게 보여요.';
  if (middle > first * 1.25 && middle > last * 1.25) {
    return '10초 파형, 가운데에서 소리가 커졌다가 잠잠해져요.';
  }
  if (last > first * 1.25 && last > middle * 1.1) {
    return '10초 파형, 뒤로 갈수록 소리가 커져요.';
  }
  if (first > last * 1.25 && first > middle * 1.1) {
    return '10초 파형, 앞에서 소리가 크고 뒤로 갈수록 잦아들어요.';
  }
  return '10초 파형, 처음부터 끝까지 소리가 비교적 고르게 이어져요.';
}

export interface WaveformPalette {
  idle: string;
  played: string;
}

function readPalette(canvas: HTMLCanvasElement): WaveformPalette {
  const style = getComputedStyle(canvas);
  const idle = style.getPropertyValue('--wave-idle').trim() || '#9aa3b2';
  const played = style.getPropertyValue('--wave-played').trim() || '#c8402a';
  return { idle, played };
}

/**
 * 캔버스에 파형을 그린다. progress(0~1)까지의 막대는 played 색, 나머지는 idle 색.
 * 색은 CSS 사용자 지정 속성(--wave-idle, --wave-played)에서 읽어 테마를 따른다.
 */
export function drawWaveform(
  canvas: HTMLCanvasElement,
  peaks: readonly number[],
  progress = 0,
  palette?: WaveformPalette,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const cssWidth = canvas.clientWidth || 560;
  const cssHeight = canvas.clientHeight || 72;
  const width = Math.max(1, Math.round(cssWidth * dpr));
  const height = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.clearRect(0, 0, width, height);
  if (!peaks || peaks.length === 0) return;
  const colors = palette ?? readPalette(canvas);

  let maxPeak = 0;
  for (const peak of peaks) {
    if (Number.isFinite(peak) && peak > maxPeak) maxPeak = peak;
  }
  const scale = maxPeak > 0.02 ? maxPeak : 1;
  const clampedProgress = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const count = peaks.length;
  const step = width / count;
  const barWidth = Math.max(1, step * 0.56);
  const minBar = Math.max(2, 2 * dpr);
  const maxBar = height - 2 * dpr;

  for (let i = 0; i < count; i++) {
    const value = Number.isFinite(peaks[i]) ? Math.max(0, peaks[i]) / scale : 0;
    const barHeight = Math.max(minBar, Math.min(maxBar, value * maxBar));
    const x = i * step + (step - barWidth) / 2;
    const y = (height - barHeight) / 2;
    const fraction = (i + 0.5) / count;
    ctx.fillStyle = fraction <= clampedProgress ? colors.played : colors.idle;
    const radius = Math.min(barWidth / 2, 2 * dpr);
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, radius);
      ctx.fill();
    } else {
      ctx.fillRect(x, y, barWidth, barHeight);
    }
  }
}
