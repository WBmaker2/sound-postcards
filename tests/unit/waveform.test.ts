import { describe, expect, it } from 'vitest';
import { WAVEFORM_PEAK_COUNT, WAVEFORMS } from '../../src/data/waveforms';
import { stampsPack } from '../../src/data/stamps-pack';
import {
  computePeaks,
  decodePeaks,
  describeWaveform,
  encodePeaks,
  waveformForStamp,
} from '../../src/audio/waveform';

describe('computePeaks', () => {
  it('요청한 개수만큼 피크를 뽑고 값은 0~1(범위 -1~1 안)이다', () => {
    const samples = new Float32Array(480);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.sin((i / 480) * Math.PI * 2 * 4);
    const peaks = computePeaks(samples, 120);
    expect(peaks).toHaveLength(120);
    for (const peak of peaks) {
      expect(peak).toBeGreaterThanOrEqual(-1);
      expect(peak).toBeLessThanOrEqual(1);
      expect(peak).toBeGreaterThanOrEqual(0);
    }
    expect(Math.max(...peaks)).toBeGreaterThan(0.8);
  });

  it('구간별 최대 진폭을 절댓값으로 계산한다', () => {
    const peaks = computePeaks([0.5, -1, 0.2, 0.9], 2);
    expect(peaks).toEqual([1, 0.9]);
  });

  it('1보다 큰 값은 1로 자르고 NaN은 0으로 다룬다', () => {
    const peaks = computePeaks([2.5, Number.NaN, -0.4], 2);
    expect(peaks[0]).toBe(1);
    expect(peaks[1]).toBeCloseTo(0.4, 5);
  });

  it('빈 버퍼는 0으로 채운 배열을 돌려주고 예외를 내지 않는다', () => {
    const peaks = computePeaks(new Float32Array(0), 12);
    expect(peaks).toHaveLength(12);
    expect(peaks.every((value) => value === 0)).toBe(true);
  });

  it('버킷이 0 이하이거나 샘플 수보다 많아도 안전하다', () => {
    expect(computePeaks([0.5, 0.5], 0)).toEqual([]);
    expect(computePeaks([0.5, 0.5], -3)).toEqual([]);
    const more = computePeaks([1, 0.5], 5);
    expect(more).toHaveLength(5);
    for (const value of more) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});

describe('피크 인코딩/디코딩', () => {
  it('encode → decode 왕복 값이 1/255 안에서 보존된다', () => {
    const peaks = [0, 0.1, 0.5, 0.75, 1];
    const decoded = decodePeaks(encodePeaks(peaks), peaks.length);
    expect(decoded).toHaveLength(5);
    for (let i = 0; i < peaks.length; i++) {
      expect(Math.abs(decoded[i] - peaks[i])).toBeLessThanOrEqual(1 / 255 + 1e-9);
    }
  });

  it('범위를 벗어난 피크는 0~1로 잘라 인코딩한다', () => {
    const decoded = decodePeaks(encodePeaks([-2, 3]), 2);
    expect(decoded[0]).toBe(0);
    expect(decoded[1]).toBe(1);
  });

  it('잘못된 인코딩이나 빈 문자열은 0으로 채운 배열을 돌려준다', () => {
    const bad = decodePeaks('!!!not-base64!!!', 6);
    expect(bad).toHaveLength(6);
    expect(bad.every((value) => value === 0)).toBe(true);
    const empty = decodePeaks('', 4);
    expect(empty).toEqual([0, 0, 0, 0]);
  });
});

describe('내장 파형 데이터', () => {
  it('모든 우표에 120개 피크가 있고 값이 0~1이다', () => {
    expect(Object.keys(WAVEFORMS).sort()).toEqual(stampsPack.stamps.map((stamp) => stamp.id).sort());
    for (const stamp of stampsPack.stamps) {
      const peaks = waveformForStamp(stamp.id);
      expect(peaks).toHaveLength(WAVEFORM_PEAK_COUNT);
      for (const value of peaks) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
      expect(Math.max(...peaks)).toBeGreaterThan(0.5);
    }
  });

  it('모르는 우표 ID는 0으로 채운 120개 배열을 돌려준다', () => {
    const peaks = waveformForStamp('unknown-stamp');
    expect(peaks).toHaveLength(WAVEFORM_PEAK_COUNT);
    expect(peaks.every((value) => value === 0)).toBe(true);
  });
});

describe('describeWaveform', () => {
  const make = (first: number, middle: number, last: number) => {
    const peaks: number[] = [];
    for (let i = 0; i < 120; i++) {
      peaks.push(i < 40 ? first : i < 80 ? middle : last);
    }
    return peaks;
  };

  it('모양에 따라 다른 말 설명을 만든다', () => {
    expect(describeWaveform(make(0.2, 0.9, 0.2))).toContain('가운데');
    expect(describeWaveform(make(0.2, 0.2, 0.9))).toContain('뒤로 갈수록');
    expect(describeWaveform(make(0.9, 0.2, 0.2))).toContain('앞에서');
    expect(describeWaveform(make(0.5, 0.5, 0.5))).toContain('고르게');
  });

  it('빈 배열과 0 배열을 안전하게 설명한다', () => {
    expect(describeWaveform([])).toContain('10초 파형');
    expect(describeWaveform(new Array(120).fill(0))).toContain('아주 작게');
  });

  it('모든 내장 파형에 대해 10초 파형 설명을 만든다', () => {
    for (const stamp of stampsPack.stamps) {
      const text = describeWaveform(waveformForStamp(stamp.id));
      expect(text.startsWith('10초 파형')).toBe(true);
    }
  });
});
