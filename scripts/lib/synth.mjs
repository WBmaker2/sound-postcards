/**
 * 개발용 합성 예시 음원을 만들 때 쓰는 공용 합성 도구.
 * scripts/generate-theme-audio.mjs 가 사용한다. (메인 팩 생성 스크립트와 같은 합성 방식)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, statSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SR = 44100;
export const TWO_PI = Math.PI * 2;
export const FADE_SEC = 0.05;
export const TARGET_PEAK = Math.pow(10, -3 / 20); // -3 dBFS
export const PEAK_COUNT = 120;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Track {
  constructor(durationSec) {
    // Opus 컨테이너 패딩(약 6ms)까지 10초를 넘지 않도록 0.02초 짧게 만든다.
    this.n = Math.floor((durationSec - 0.02) * SR);
    this.data = new Float32Array(this.n);
    this.duration = durationSec;
  }
}

export function biquadCoeffs(type, freq, q) {
  const f = Math.max(20, Math.min(SR / 2 - 200, freq));
  const w0 = (TWO_PI * f) / SR;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * Math.max(0.05, q));
  let b0;
  let b1;
  let b2;
  let a0;
  let a1;
  let a2;
  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = (1 - cos) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = (1 + cos) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

export function tone(track, o) {
  const t = o.t ?? 0;
  const dur = o.dur ?? 1;
  const f = o.f ?? 440;
  const f1 = o.f1 ?? null;
  const amp = o.amp ?? 0.2;
  const wave = o.wave ?? 'sine';
  const attack = o.attack ?? 0.005;
  const release = o.release ?? 0.05;
  const decay = o.decay ?? 0;
  const vibrato = o.vibrato ?? 0;
  const vibratoRate = o.vibratoRate ?? 5.5;
  const trill = o.trill ?? 0;
  const trillRate = o.trillRate ?? 25;
  const start = Math.floor(t * SR);
  const n = Math.floor(dur * SR);
  let phase = o.phase ?? 0;
  for (let i = 0; i < n; i++) {
    const idx = start + i;
    if (idx >= track.n) break;
    const u = n > 1 ? i / (n - 1) : 0;
    const time = i / SR;
    let fr = f;
    if (f1 !== null) fr = f * Math.pow(f1 / f, u);
    if (vibrato) fr *= 1 + vibrato * Math.sin(TWO_PI * vibratoRate * time);
    phase += (TWO_PI * fr) / SR;
    let s;
    if (wave === 'sine') s = Math.sin(phase);
    else if (wave === 'soft') s = Math.sin(phase) + 0.22 * Math.sin(2 * phase);
    else if (wave === 'triangle') s = (2 / Math.PI) * Math.asin(Math.sin(phase));
    else if (wave === 'saw') {
      const p = (phase / TWO_PI) % 1;
      s = 2 * (p < 0 ? p + 1 : p) - 1;
    } else if (wave === 'square') s = Math.sin(phase) >= 0 ? 1 : -1;
    else if (wave === 'brass') {
      s =
        Math.sin(phase) +
        0.5 * Math.sin(2 * phase) +
        0.32 * Math.sin(3 * phase) +
        0.2 * Math.sin(4 * phase) +
        0.1 * Math.sin(5 * phase);
      s *= 0.62;
    } else s = Math.sin(phase);
    let env = 1;
    if (attack > 0) env *= Math.min(1, time / attack);
    if (release > 0) env *= Math.min(1, Math.max(0, dur - time) / release);
    if (decay > 0) env *= Math.exp(-time * decay);
    if (trill) env *= 1 - trill * (0.5 + 0.5 * Math.sin(TWO_PI * trillRate * time));
    if (env < 0) env = 0;
    track.data[idx] += s * env * amp;
  }
}

export function noiseBand(track, o) {
  const t = o.t ?? 0;
  const dur = o.dur ?? 1;
  const amp = o.amp ?? 0.2;
  const type = o.type ?? 'bandpass';
  const f = o.f ?? 800;
  const f1 = o.f1 ?? null;
  const q = o.q ?? 1;
  const attack = o.attack ?? 0.02;
  const release = o.release ?? 0.05;
  const tremolo = o.tremolo ?? 0;
  const tremoloRate = o.tremoloRate ?? 1;
  const shape = o.shape ?? null;
  const rand = mulberry32(o.seed ?? 1);
  const start = Math.floor(t * SR);
  const n = Math.floor(dur * SR);
  let c = biquadCoeffs(type, f, q);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < n; i++) {
    const idx = start + i;
    if (idx >= track.n) break;
    const time = i / SR;
    const u = n > 1 ? i / (n - 1) : 0;
    if (f1 !== null && (i & 63) === 0) c = biquadCoeffs(type, f * Math.pow(f1 / f, u), q);
    const white = rand() * 2 - 1;
    const y = c.b0 * white + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = white;
    y2 = y1;
    y1 = y;
    let env = 1;
    if (attack > 0) env *= Math.min(1, time / attack);
    if (release > 0) env *= Math.min(1, Math.max(0, dur - time) / release);
    if (shape) env *= shape(u, time);
    if (tremolo) env *= 1 - tremolo * (0.5 + 0.5 * Math.sin(TWO_PI * tremoloRate * time + (o.tremoloPhase ?? 0)));
    if (env < 0) env = 0;
    track.data[idx] += y * env * amp;
  }
}

export function bell(track, o) {
  const t = o.t ?? 0;
  const f = o.f ?? 880;
  const amp = o.amp ?? 0.15;
  const decay = o.decay ?? 8;
  const dur = o.dur ?? Math.min(2.5, 6 / decay);
  const partials = o.partials ?? [
    [1, 1],
    [2.01, 0.45],
    [2.76, 0.3],
    [4.07, 0.18],
    [5.4, 0.1],
  ];
  for (let p = 0; p < partials.length; p++) {
    const [ratio, pa] = partials[p];
    tone(track, {
      t,
      dur,
      f: f * ratio,
      amp: amp * pa,
      wave: 'sine',
      attack: 0.002,
      release: Math.min(0.06, dur * 0.3),
      decay: decay * (0.75 + 0.35 * ratio),
    });
  }
}

export function thump(track, o) {
  const t = o.t ?? 0;
  const f = o.f ?? 110;
  const f1 = o.f1 ?? 45;
  const dur = o.dur ?? 0.22;
  const amp = o.amp ?? 0.3;
  const decay = o.decay ?? 14;
  const click = o.click ?? 0.2;
  tone(track, { t, dur, f, f1, amp, wave: 'sine', attack: 0.003, release: 0.04, decay });
  if (click > 0) {
    noiseBand(track, {
      t,
      dur: Math.min(0.04, dur),
      amp: amp * click,
      type: 'bandpass',
      f: o.clickF ?? 1400,
      q: 0.9,
      attack: 0.0008,
      release: 0.02,
      seed: o.seed ?? 5,
    });
  }
}

export function chirp(track, o) {
  tone(track, {
    t: o.t ?? 0,
    dur: o.dur ?? 0.15,
    f: o.f ?? 2400,
    f1: o.f1 ?? null,
    amp: o.amp ?? 0.1,
    wave: o.wave ?? 'soft',
    attack: o.attack ?? 0.008,
    release: o.release ?? 0.035,
    vibrato: o.vibrato ?? 0,
    vibratoRate: o.vibratoRate ?? 8,
    trill: o.trill ?? 0,
    trillRate: o.trillRate ?? 30,
  });
}

export function pluck(track, o) {
  const t = o.t ?? 0;
  const f = o.f ?? 196;
  const dur = o.dur ?? 1.2;
  const amp = o.amp ?? 0.2;
  const damping = o.damping ?? 0.996;
  const rand = mulberry32(o.seed ?? 7);
  const N = Math.max(2, Math.round(SR / f));
  const buf = new Float32Array(N);
  for (let i = 0; i < N; i++) buf[i] = rand() * 2 - 1;
  let prev = 0;
  for (let i = 0; i < N; i++) {
    const cur = buf[i];
    buf[i] = (cur + prev) * 0.5;
    prev = cur;
  }
  const start = Math.floor(t * SR);
  const n = Math.floor(dur * SR);
  let ptr = 0;
  for (let i = 0; i < n; i++) {
    const idx = start + i;
    if (idx >= track.n) break;
    const cur = buf[ptr];
    const next = buf[(ptr + 1) % N];
    buf[ptr] = (cur + next) * 0.5 * damping;
    ptr = (ptr + 1) % N;
    const env = Math.min(1, i / 40) * Math.min(1, (n - i) / (0.03 * SR));
    track.data[idx] += cur * amp * env;
  }
}

export function drop(track, o) {
  tone(track, {
    t: o.t ?? 0,
    dur: o.dur ?? 0.045,
    f: o.f ?? 500,
    f1: o.f1 ?? (o.f ?? 500) * 1.7,
    amp: o.amp ?? 0.12,
    wave: 'sine',
    attack: 0.004,
    release: (o.dur ?? 0.045) * 0.6,
  });
}

export function swells(peaks, sharpness = 1.4) {
  return (u, time) => {
    let v = 0;
    for (const [center, width, gain] of peaks) {
      const x = (time - center) / width;
      const e = Math.exp(-Math.abs(x) * 2.2);
      const s = Math.sin(Math.PI * Math.min(1, Math.max(0, (x + 1) / 2)));
      v += gain * e * Math.pow(s, sharpness);
    }
    return Math.max(0, v);
  };
}

export function finalize(track) {
  const { data, n } = track;
  const fade = Math.floor(FADE_SEC * SR);
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    data[i] *= g;
    data[n - 1 - i] *= g;
  }
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.abs(data[i]);
    if (v > peak) peak = v;
  }
  if (peak <= 0) throw new Error('empty track');
  let gain = 1 / peak;
  for (let i = 0; i < n; i++) data[i] *= gain;

  const TARGET_RMS = 0.14;
  const rmsOf = (drive) => {
    let sq = 0;
    let count = 0;
    if (drive === null) {
      for (let i = 0; i < n; i += 8) {
        sq += data[i] * data[i];
        count++;
      }
      return Math.sqrt(sq / count);
    }
    const norm = Math.tanh(drive);
    for (let i = 0; i < n; i += 8) {
      const y = Math.tanh(data[i] * drive) / norm;
      sq += y * y;
      count++;
    }
    return Math.sqrt(sq / count);
  };
  const rawRms = rmsOf(null);
  if (rawRms < TARGET_RMS) {
    let bestDrive = null;
    let bestErr = TARGET_RMS - rawRms;
    for (const drive of [1.5, 2, 2.5, 3, 3.5, 4, 5, 6]) {
      const r = rmsOf(drive);
      if (r <= rawRms) continue;
      const err = Math.abs(r - TARGET_RMS);
      if (err < bestErr) {
        bestErr = err;
        bestDrive = drive;
      }
    }
    if (bestDrive !== null) {
      const norm = Math.tanh(bestDrive);
      for (let i = 0; i < n; i++) data[i] = Math.tanh(data[i] * bestDrive) / norm;
    }
  }

  let finalPeak = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.abs(data[i]);
    if (v > finalPeak) finalPeak = v;
  }
  gain = TARGET_PEAK / finalPeak;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    data[i] *= gain;
    sumSq += data[i] * data[i];
  }
  const rms = Math.sqrt(sumSq / n);
  const peaks = new Uint8Array(PEAK_COUNT);
  for (let b = 0; b < PEAK_COUNT; b++) {
    const from = Math.floor((b * n) / PEAK_COUNT);
    const to = Math.max(from + 1, Math.floor(((b + 1) * n) / PEAK_COUNT));
    let m = 0;
    for (let i = from; i < to && i < n; i++) {
      const v = Math.abs(data[i]);
      if (v > m) m = v;
    }
    peaks[b] = Math.round((m / TARGET_PEAK) * 255);
  }
  return { peaks, rms };
}

export function writeWav(path, data) {
  const n = data.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, data[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  writeFileSync(path, buf);
}

/** 장면 목록을 합성해 .ogg(Opus 48kbps 모노)와 파형 피크 TS 파일을 만든다. */
export function renderClips({ scenes, durations, outDir, waveformFile, exportName, headerComment }) {
  mkdirSync(outDir, { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), 'sound-postcards-theme-'));
  const entries = {};
  const ids = Object.keys(scenes);
  for (const id of ids) {
    const track = new Track(durations[id] ?? 10);
    scenes[id](track);
    const { peaks, rms } = finalize(track);
    const wavPath = join(tmp, `${id}.wav`);
    const oggPath = join(outDir, `${id}.ogg`);
    writeWav(wavPath, track.data);
    const result = spawnSync(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-i', wavPath, '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'off', '-ac', '1', '-application', 'audio', '-compression_level', '10', '-map_metadata', '-1', oggPath],
      { encoding: 'utf8' },
    );
    if (result.status !== 0) throw new Error(`ffmpeg failed for ${id}: ${result.stderr}`);
    const size = statSync(oggPath).size;
    entries[id] = Buffer.from(peaks).toString('base64');
    console.log(`${id.padEnd(26)} ${String(size).padStart(6)}B  rms ${(20 * Math.log10(rms)).toFixed(1).padStart(6)} dBFS`);
  }
  const ts = `// 자동 생성 파일 — scripts/generate-theme-audio.mjs 가 만듭니다. 직접 고치지 마세요.
${headerComment}

export const WAVEFORM_PEAK_COUNT = ${PEAK_COUNT};

export const ${exportName}: Record<string, string> = {
${ids.map((id) => `  '${id}': '${entries[id]}',`).join('\n')}
};
`;
  writeFileSync(waveformFile, ts, 'utf8');
  rmSync(tmp, { recursive: true, force: true });
  console.log(`\nDone: ${ids.length} clips → ${outDir}`);
}
