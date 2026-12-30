#!/usr/bin/env node
/**
 * 개발용 예시 음원 30개를 합성해 public/audio/stamps/<id>.ogg 로 저장하고
 * 파형 피크(base64)를 src/data/waveforms.ts 에 기록한다.
 *
 * - 모든 소리는 이 스크립트가 직접 합성한 예시 음원(실제 현장음 아님, CC0-1.0)
 * - 8~10초, 50ms 페이드 인/아웃, 피크 -3dBFS 정규화, Ogg Opus 48kbps 모노
 * - 실행: npm run audio:generate  (ffmpeg libopus 필요)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, statSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SR = 44100;
const TWO_PI = Math.PI * 2;
const FADE_SEC = 0.05;
const TARGET_PEAK = Math.pow(10, -3 / 20); // -3 dBFS
const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = join(ROOT, 'public', 'audio', 'stamps');
const WAVEFORM_FILE = join(ROOT, 'src', 'data', 'waveforms.ts');
const PEAK_COUNT = 120;

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(join(ROOT, 'src', 'data'), { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'sound-postcards-audio-'));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Track {
  constructor(durationSec) {
    // Opus 컨테이너 패딩(약 6ms)까지 10초를 넘지 않도록 0.02초 짧게 만든다.
    this.n = Math.floor((durationSec - 0.02) * SR);
    this.data = new Float32Array(this.n);
    this.duration = durationSec;
  }
}

function biquadCoeffs(type, freq, q) {
  const f = Math.max(20, Math.min(SR / 2 - 200, freq));
  const w0 = (TWO_PI * f) / SR;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = sin / (2 * Math.max(0.05, q));
  let b0, b1, b2, a0, a1, a2;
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
    // bandpass (constant peak gain)
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

/** 기본 파형 + 주파수 미끄러짐 + 비브라토/트릴 + 엔벨로프 */
function tone(track, o) {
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

/** 필터를 거친 노이즈 (바람·물·비·군중 소리 등) */
function noiseBand(track, o) {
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

/** 불규칙한 금속/유리/종 소리 (비조화 배음) */
function bell(track, o) {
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

/** 낮은 타격음(발소리·북·나무 상자·기차 바퀴) */
function thump(track, o) {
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

/** 새소리·사이렌 등 주파수가 움직이는 짧은 소리 */
function chirp(track, o) {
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

/** 플럭(기타·하프) — Karplus-Strong */
function pluck(track, o) {
  const t = o.t ?? 0;
  const f = o.f ?? 196;
  const dur = o.dur ?? 1.2;
  const amp = o.amp ?? 0.2;
  const damping = o.damping ?? 0.996;
  const rand = mulberry32(o.seed ?? 7);
  const N = Math.max(2, Math.round(SR / f));
  const buf = new Float32Array(N);
  for (let i = 0; i < N; i++) buf[i] = rand() * 2 - 1;
  // 여기(pick) 위치를 섞어 부드러운 음색 만들기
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

/** 물방울·끓는 물 방울 */
function drop(track, o) {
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

function swells(peaks, sharpness = 1.4) {
  // peaks: [time, width, gain] 목록을 겹친 sin^2 곡선으로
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

// ─────────────────────────────────────────────────────────────
// 장면 30개
// ─────────────────────────────────────────────────────────────

const scenes = {
  'east-asia-01': (t) => {
    // 대나무 숲 바람
    noiseBand(t, { dur: 10, amp: 0.4, type: 'lowpass', f: 320, f1: 520, q: 0.7, attack: 0.8, release: 0.8, seed: 101, tremolo: 0.25, tremoloRate: 0.17, shape: swells([[2.5, 1.6, 0.8], [6.6, 1.9, 1.0]]) });
    noiseBand(t, { dur: 10, amp: 0.17, type: 'bandpass', f: 3100, f1: 2600, q: 0.8, seed: 102, shape: swells([[2.3, 1.1, 0.9], [5.0, 0.9, 0.45], [6.7, 1.2, 1.0], [8.9, 0.7, 0.4]]) });
    noiseBand(t, { dur: 10, amp: 0.08, type: 'highpass', f: 5200, q: 0.6, seed: 103, shape: swells([[2.5, 1.2, 0.8], [6.6, 1.3, 0.9]]) });
    for (const [time, f, a] of [
      [1.2, 250, 0.2],
      [3.5, 285, 0.15],
      [4.9, 240, 0.22],
      [7.2, 270, 0.18],
      [8.7, 255, 0.14],
    ]) {
      tone(t, { t: time, dur: 0.16, f, amp: a, wave: 'sine', decay: 26, attack: 0.002, release: 0.04 });
      tone(t, { t: time, dur: 0.09, f: f * 2.02, amp: a * 0.3, wave: 'sine', decay: 34 });
    }
    for (const [time, f] of [
      [3.0, 1850],
      [5.8, 1700],
      [8.1, 2000],
    ]) {
      noiseBand(t, { t: time, dur: 0.08, amp: 0.09, type: 'bandpass', f, q: 7, attack: 0.005, release: 0.03, seed: 104 + time });
    }
  },

  'east-asia-02': (t) => {
    // 기차 건널목
    const base = [743, 704, 743, 704];
    for (let k = 0; k < 19; k++) {
      const time = 0.2 + k * 0.48;
      bell(t, { t: time, f: base[k % 4], amp: 0.15, decay: 7, dur: 0.42, partials: [[1, 1], [2.32, 0.42], [3.9, 0.25], [5.1, 0.14]] });
    }
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.48, type: 'lowpass', f: 130, f1: 190, q: 0.8, attack: 2.2, release: 1.0, seed: 111, shape: swells([[6.6, 2.4, 1.0]]) });
    noiseBand(t, { t: 4.6, dur: 5.3, amp: 0.11, type: 'bandpass', f: 1700, f1: 2300, q: 2.6, attack: 1.6, release: 0.5, seed: 112 });
    for (let k = 0; k < 12; k++) {
      const time = 5.0 + k * 0.4;
      thump(t, { t: time, f: 96, f1: 52, dur: 0.2, amp: 0.16 + k * 0.006, decay: 16, click: 0.35, clickF: 1100, seed: 113 + k });
    }
    tone(t, { t: 6.2, dur: 3.4, f: 1480, f1: 1500, amp: 0.022, wave: 'sine', vibrato: 0.004, vibratoRate: 2.1, attack: 0.8, release: 0.6 });
  },

  'east-asia-03': (t) => {
    // 아침 어시장
    noiseBand(t, { t: 0, dur: 10, amp: 0.3, type: 'lowpass', f: 480, f1: 380, q: 0.7, attack: 0.6, release: 0.8, seed: 121, shape: swells([[1.4, 1.3, 0.9], [4.6, 1.4, 0.8], [7.8, 1.5, 0.95]], 1.2) });
    noiseBand(t, { t: 0.5, dur: 9.2, amp: 0.17, type: 'bandpass', f: 430, q: 0.8, attack: 0.7, release: 0.7, seed: 122, tremolo: 0.55, tremoloRate: 3.1, shape: swells([[2.2, 1.8, 0.8], [6.8, 2.0, 1.0]], 0.8) });
    noiseBand(t, { t: 0.5, dur: 9.2, amp: 0.08, type: 'bandpass', f: 820, q: 1.1, attack: 0.9, release: 0.7, seed: 123, tremolo: 0.5, tremoloRate: 4.7, shape: swells([[3.6, 1.6, 0.7], [7.4, 1.9, 0.9]], 0.8) });
    for (const [time, a] of [
      [0.8, 0.08],
      [2.9, 0.07],
      [4.5, 0.085],
      [7.2, 0.065],
    ]) {
      chirp(t, { t: time, f: 2450, f1: 1500, dur: 0.34, amp: a });
      chirp(t, { t: time + 0.32, f: 2300, f1: 1550, dur: 0.22, amp: a * 0.7 });
    }
    for (const [time, f, a] of [
      [1.4, 92, 0.3],
      [3.9, 84, 0.26],
      [6.15, 96, 0.3],
      [8.35, 88, 0.22],
    ]) {
      thump(t, { t: time, f, f1: 48, dur: 0.24, amp: a, decay: 15, click: 0.35, clickF: 700, seed: 124 + time });
    }
    noiseBand(t, { t: 2.2, dur: 0.3, amp: 0.09, type: 'bandpass', f: 1200, f1: 800, q: 1, attack: 0.03, release: 0.2, seed: 125, shape: (u) => u });
    noiseBand(t, { t: 5.3, dur: 0.3, amp: 0.08, type: 'bandpass', f: 1300, f1: 800, q: 1, attack: 0.03, release: 0.2, seed: 126, shape: (u) => u });
  },

  'east-asia-04': (t) => {
    // 기와집 처마 빗소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.2, type: 'highpass', f: 1700, q: 0.5, attack: 0.7, release: 0.9, seed: 131, tremolo: 0.18, tremoloRate: 0.6 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.13, type: 'lowpass', f: 320, q: 0.5, attack: 0.9, release: 1.0, seed: 132 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.04, type: 'bandpass', f: 3200, q: 0.7, seed: 133, shape: swells([[3.0, 2.0, 0.8], [7.5, 2.0, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.09, type: 'bandpass', f: 230, q: 4.5, attack: 1.2, release: 1.0, seed: 134 });
    const rand = mulberry32(135);
    for (let i = 0; i < 120; i++) {
      const time = 0.2 + rand() * 9.6;
      const f = 1500 + rand() * 1900;
      drop(t, { t: time, f, f1: f * (1.3 + rand() * 0.5), dur: 0.022 + rand() * 0.012, amp: 0.04 + rand() * 0.06 });
    }
    for (const [time, f] of [
      [0.9, 640],
      [2.4, 720],
      [4.0, 580],
      [5.7, 680],
      [7.3, 610],
      [8.9, 700],
    ]) {
      drop(t, { t: time, f, f1: f * 2.0, dur: 0.07, amp: 0.19 });
      drop(t, { t: time + 0.13, f: f * 0.9, f1: f * 1.8, dur: 0.05, amp: 0.07 });
    }
  },

  'east-asia-05': (t) => {
    // 저녁 골목 국수집
    const rand = mulberry32(141);
    for (let i = 0; i < 110; i++) {
      const time = 0.2 + rand() * 9.5;
      const f = 190 + rand() * 260;
      drop(t, { t: time, f, f1: f * (1.4 + rand() * 0.4), dur: 0.035 + rand() * 0.03, amp: 0.07 + rand() * 0.1 });
    }
    noiseBand(t, { t: 0, dur: 10, amp: 0.11, type: 'lowpass', f: 620, q: 0.6, attack: 0.6, release: 0.8, seed: 142, shape: (u) => 0.55 + 0.25 * Math.sin(TWO_PI * 0.4 * u) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.1, type: 'lowpass', f: 210, q: 0.7, attack: 0.8, release: 0.8, seed: 143, tremolo: 0.25, tremoloRate: 0.33 });
    noiseBand(t, { t: 0.4, dur: 9, amp: 0.09, type: 'bandpass', f: 520, q: 0.9, attack: 0.8, release: 0.8, seed: 144, tremolo: 0.55, tremoloRate: 3.8, shape: swells([[2.6, 1.6, 0.7], [6.4, 1.9, 1.0]], 0.8) });
    const clinks = [
      [0.7, 2100],
      [1.6, 2700],
      [2.9, 1900],
      [3.5, 2450],
      [4.8, 2200],
      [6.2, 2850],
      [7.0, 2050],
      [8.1, 2500],
      [9.2, 1850],
    ];
    for (const [time, f] of clinks) {
      bell(t, { t: time, f, amp: 0.06, decay: 20, dur: 0.3, partials: [[1, 1], [1.9, 0.35], [3.1, 0.2]] });
    }
    for (const time of [2.1, 5.4, 8.6]) {
      bell(t, { t: time, f: 1250, amp: 0.055, decay: 24, dur: 0.22, partials: [[1, 1], [2.4, 0.3]] });
      bell(t, { t: time + 0.14, f: 1180, amp: 0.035, decay: 26, dur: 0.18, partials: [[1, 1], [2.4, 0.3]] });
    }
  },

  'southeast-south-asia-01': (t) => {
    // 수상 시장의 아침
    noiseBand(t, { t: 0, dur: 10, amp: 0.34, type: 'lowpass', f: 560, f1: 420, q: 0.8, attack: 0.5, release: 0.8, seed: 201, shape: swells([[1.1, 1.0, 0.9], [3.6, 1.1, 0.75], [6.2, 1.2, 0.95], [8.6, 1.0, 0.8]], 1.2) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.11, type: 'bandpass', f: 1250, q: 0.9, attack: 0.5, release: 0.8, seed: 202, shape: swells([[1.3, 0.8, 0.9], [6.4, 0.9, 0.9], [8.8, 0.7, 0.7]], 1.5) });
    for (const [time, a] of [
      [0.8, 0.085],
      [1.1, 0.06],
      [3.3, 0.08],
      [5.2, 0.09],
      [5.5, 0.06],
      [7.4, 0.075],
      [8.95, 0.06],
    ]) {
      noiseBand(t, { t: time, dur: 0.28, amp: a, type: 'highpass', f: 2100, q: 0.7, attack: 0.015, release: 0.2, seed: 203 + time, shape: (u) => 1 - u });
    }
    for (const [time, a] of [
      [2.0, 0.22],
      [4.6, 0.18],
      [7.0, 0.2],
    ]) {
      thump(t, { t: time, f: 140, f1: 88, dur: 0.2, amp: a, decay: 17, click: 0.3, clickF: 800, seed: 204 + time });
    }
    noiseBand(t, { t: 2.15, dur: 0.45, amp: 0.07, type: 'bandpass', f: 720, q: 6, seed: 205, shape: (u) => Math.sin(Math.PI * u) });
    noiseBand(t, { t: 6.55, dur: 0.4, amp: 0.06, type: 'bandpass', f: 660, q: 6, seed: 206, shape: (u) => Math.sin(Math.PI * u) });
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.14, type: 'bandpass', f: 390, q: 0.8, attack: 0.8, release: 0.8, seed: 207, tremolo: 0.6, tremoloRate: 4.3, shape: swells([[2.6, 1.8, 0.7], [6.0, 1.9, 0.9]], 0.8) });
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.07, type: 'bandpass', f: 820, q: 1.1, attack: 0.9, release: 0.8, seed: 208, tremolo: 0.55, tremoloRate: 5.1, shape: swells([[4.1, 1.5, 0.6], [7.6, 1.6, 0.8]], 0.8) });
    bell(t, { t: 4.2, f: 1500, amp: 0.055, decay: 10, dur: 0.7, partials: [[1, 1], [2.3, 0.35], [3.8, 0.15]] });
    bell(t, { t: 8.4, f: 1460, amp: 0.045, decay: 11, dur: 0.6, partials: [[1, 1], [2.3, 0.35], [3.8, 0.15]] });
  },

  'southeast-south-asia-02': (t) => {
    // 열대 숲 개구리 합창
    noiseBand(t, { t: 0, dur: 10, amp: 0.05, type: 'bandpass', f: 4600, q: 8, attack: 0.8, release: 0.8, seed: 211, tremolo: 1, tremoloRate: 42 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.04, type: 'bandpass', f: 5300, q: 9, attack: 0.8, release: 0.8, seed: 212, tremolo: 1, tremoloRate: 37, tremoloPhase: 1 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.16, type: 'lowpass', f: 480, q: 0.6, attack: 1.0, release: 1.0, seed: 213, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.1 * u) });
    const frog = (time, f, pulses, gap, amp, echo = true) => {
      for (let j = 0; j < pulses; j++) {
        tone(t, { t: time + j * gap, dur: gap * 0.72, f: f * (1 - j * 0.012), f1: f * (1 - j * 0.012) * 0.92, amp: amp * (0.75 + 0.25 * (j / pulses)), wave: 'soft', attack: 0.004, release: 0.012, trill: 0.25, trillRate: 70 });
      }
      if (echo) {
        for (let j = 0; j < pulses; j++) {
          tone(t, { t: time + j * gap + 0.19, dur: gap * 0.72, f: f * (1 - j * 0.012) * 0.99, amp: amp * 0.18, wave: 'soft', attack: 0.008, release: 0.02, trill: 0.2, trillRate: 70 });
        }
      }
    };
    for (let k = 0; k < 8; k++) frog(0.25 + k * 1.15, 1340, 6, 0.034, 0.12);
    for (let k = 0; k < 6; k++) frog(0.85 + k * 1.62, 760, 4, 0.06, 0.07);
    for (let k = 0; k < 4; k++) frog(1.95 + k * 2.25, 1880, 9, 0.021, 0.055);
    noiseBand(t, { t: 7.6, dur: 1.8, amp: 0.06, type: 'bandpass', f: 2400, q: 0.7, attack: 0.3, release: 0.7, seed: 214, shape: swells([[0.9, 0.5, 1]], 1) });
  },

  'southeast-south-asia-03': (t) => {
    // 인도 기차역 풍경
    noiseBand(t, { t: 0.4, dur: 9.4, amp: 0.42, type: 'lowpass', f: 150, f1: 130, q: 0.7, attack: 2.8, release: 1.2, seed: 221, shape: swells([[7.4, 2.4, 0.9]]) });
    noiseBand(t, { t: 2.0, dur: 7.9, amp: 0.1, type: 'bandpass', f: 520, f1: 700, q: 2, attack: 2.2, release: 0.8, seed: 222 });
    for (let k = 0; k < 17; k++) {
      const time = 3.3 + k * 0.37;
      const a = 0.13 + k * 0.009;
      thump(t, { t: time, f: 82, f1: 50, dur: 0.18, amp: a, decay: 17, click: 0.3, clickF: 950, seed: 223 + k });
    }
    tone(t, { t: 6.3, dur: 2.2, f: 2320, f1: 2050, amp: 0.035, wave: 'sine', vibrato: 0.012, vibratoRate: 6, attack: 0.4, release: 0.4 });
    tone(t, { t: 6.5, dur: 1.8, f: 3100, f1: 2850, amp: 0.015, wave: 'sine', vibrato: 0.01, vibratoRate: 6, attack: 0.4, release: 0.4 });
    bell(t, { t: 0.55, f: 880, amp: 0.11, decay: 6, dur: 0.7, partials: [[1, 1], [2.4, 0.4], [4.1, 0.2]] });
    bell(t, { t: 2.0, f: 880, amp: 0.09, decay: 6, dur: 0.6, partials: [[1, 1], [2.4, 0.4], [4.1, 0.2]] });
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.15, type: 'bandpass', f: 450, q: 0.8, attack: 1.0, release: 1.0, seed: 224, tremolo: 0.5, tremoloRate: 3.3, shape: swells([[2.4, 2.0, 0.7], [7.2, 2.2, 0.95]], 0.8) });
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.07, type: 'bandpass', f: 900, q: 1, attack: 1.0, release: 1.0, seed: 225, tremolo: 0.5, tremoloRate: 4.6, shape: swells([[4.6, 1.8, 0.6], [8.2, 1.6, 0.9]], 0.8) });
  },

  'southeast-south-asia-04': (t) => {
    // 사이클 삼륜차 골목
    noiseBand(t, { t: 0, dur: 10, amp: 0.15, type: 'lowpass', f: 520, q: 0.6, attack: 0.6, release: 0.8, seed: 231, tremolo: 0.2, tremoloRate: 0.5 });
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.07, type: 'bandpass', f: 380, q: 0.9, attack: 0.8, release: 0.8, seed: 232, tremolo: 0.5, tremoloRate: 3.5, shape: swells([[2.0, 1.5, 0.7], [6.5, 1.8, 1.0]], 0.8) });
    noiseBand(t, { t: 1.2, dur: 8.4, amp: 0.1, type: 'bandpass', f: 300, q: 1.1, attack: 0.8, release: 0.8, seed: 233, shape: swells([[1.8, 0.9, 0.8], [4.4, 1.0, 0.6], [7.6, 1.1, 0.9]], 1.0) });
    for (const time of [0.9, 2.5, 4.4, 6.1, 8.0, 9.3]) {
      for (const offset of [0, 0.15]) {
        tone(t, { t: time + offset, dur: 0.55, f: 2470, amp: offset ? 0.06 : 0.09, wave: 'sine', decay: 10, attack: 0.001, release: 0.05 });
        tone(t, { t: time + offset, dur: 0.45, f: 2508, amp: offset ? 0.045 : 0.07, wave: 'sine', decay: 12, attack: 0.001, release: 0.05 });
        tone(t, { t: time + offset, dur: 0.2, f: 4950, amp: offset ? 0.012 : 0.02, wave: 'sine', decay: 26, attack: 0.001, release: 0.04 });
      }
    }
    const tick = (from, to, gap, amp) => {
      for (let time = from; time < to; time += gap) {
        noiseBand(t, { t: time, dur: 0.007, amp, type: 'bandpass', f: 3800, q: 2.2, attack: 0.0006, release: 0.004, seed: 234 + time });
      }
    };
    tick(1.4, 4.1, 0.055, 0.07);
    tick(6.7, 9.4, 0.052, 0.08);
    // 멀리서 지나가는 오토바이 저음
    tone(t, { t: 5.4, dur: 3.2, f: 68, f1: 86, amp: 0.04, wave: 'saw', attack: 0.8, release: 1.0 });
    noiseBand(t, { t: 5.4, dur: 3.2, amp: 0.05, type: 'lowpass', f: 190, q: 0.8, attack: 0.8, release: 1.0, seed: 235 });
  },

  'southeast-south-asia-05': (t) => {
    // 몬순 소나기
    noiseBand(t, { t: 0, dur: 10, amp: 0.26, type: 'highpass', f: 1300, q: 0.5, attack: 0.7, release: 0.9, seed: 241, tremolo: 0.15, tremoloRate: 0.45 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.13, type: 'bandpass', f: 4200, q: 0.7, attack: 0.8, release: 0.9, seed: 242, shape: swells([[3.5, 2.2, 0.9], [7.8, 2.0, 0.8]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.36, type: 'lowpass', f: 300, f1: 520, q: 0.7, attack: 0.8, release: 1.0, seed: 243, tremolo: 0.25, tremoloRate: 0.22, shape: swells([[3.0, 1.8, 0.8], [7.6, 1.9, 1.0]]) });
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.07, type: 'bandpass', f: 900, q: 1.5, attack: 0.8, release: 0.8, seed: 244, tremolo: 0.3, tremoloRate: 5.5 });
    const rand = mulberry32(245);
    for (let i = 0; i < 60; i++) {
      const time = 0.2 + rand() * 9.5;
      const f = 520 + rand() * 800;
      drop(t, { t: time, f, f1: f * 1.5, dur: 0.035, amp: 0.05 + rand() * 0.06 });
    }
    noiseBand(t, { t: 1.6, dur: 3.8, amp: 0.3, type: 'lowpass', f: 70, q: 0.7, attack: 0.9, release: 2.2, seed: 246, shape: swells([[1.2, 1.0, 1.0]], 1) });
    thump(t, { t: 2.5, f: 58, f1: 34, dur: 1.2, amp: 0.18, decay: 3.2, click: 0.1, clickF: 200, seed: 247 });
    noiseBand(t, { t: 7.2, dur: 2.3, amp: 0.2, type: 'lowpass', f: 62, q: 0.7, attack: 0.6, release: 1.4, seed: 248, shape: swells([[0.8, 0.7, 1.0]], 1) });
  },

  'europe-01': (t) => {
    // 리스본 트램 골목
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.38, type: 'lowpass', f: 170, f1: 200, q: 0.8, attack: 1.0, release: 0.9, seed: 301, shape: swells([[2.6, 1.4, 0.9], [4.4, 1.0, 0.55], [7.0, 1.5, 1.0]], 1.0) });
    noiseBand(t, { t: 0.5, dur: 9.0, amp: 0.06, type: 'bandpass', f: 300, q: 2, attack: 0.9, release: 0.9, seed: 302, shape: swells([[2.6, 1.3, 0.8], [7.0, 1.4, 0.9]], 1.0) });
    tone(t, { t: 1.0, dur: 2.4, f: 1280, f1: 1080, amp: 0.035, wave: 'sine', vibrato: 0.02, vibratoRate: 5.2, attack: 0.15, release: 0.3 });
    tone(t, { t: 1.0, dur: 2.4, f: 1910, f1: 1620, amp: 0.018, wave: 'sine', vibrato: 0.02, vibratoRate: 5.2, attack: 0.15, release: 0.3 });
    tone(t, { t: 5.8, dur: 2.6, f: 1120, f1: 930, amp: 0.04, wave: 'sine', vibrato: 0.018, vibratoRate: 4.8, attack: 0.2, release: 0.35 });
    tone(t, { t: 5.8, dur: 2.6, f: 1680, f1: 1400, amp: 0.02, wave: 'sine', vibrato: 0.018, vibratoRate: 4.8, attack: 0.2, release: 0.35 });
    for (let k = 0; k < 6; k++) {
      thump(t, { t: 0.6 + k * 0.55, f: 88, f1: 52, dur: 0.17, amp: 0.16 + (k >= 2 && k <= 4 ? 0.06 : 0), decay: 17, click: 0.4, clickF: 1200, seed: 303 + k });
    }
    for (let k = 0; k < 6; k++) {
      thump(t, { t: 5.0 + k * 0.55, f: 86, f1: 52, dur: 0.17, amp: 0.18 + (k >= 2 && k <= 4 ? 0.07 : 0), decay: 17, click: 0.4, clickF: 1200, seed: 310 + k });
    }
    for (const time of [0.25, 3.9, 8.2]) {
      bell(t, { t: time, f: 1060, amp: 0.1, decay: 13, dur: 0.55, partials: [[1, 1], [2.05, 0.45], [3.1, 0.2]] });
      bell(t, { t: time + 0.19, f: 1060, amp: 0.075, decay: 14, dur: 0.5, partials: [[1, 1], [2.05, 0.45], [3.1, 0.2]] });
    }
    noiseBand(t, { t: 0.6, dur: 8.8, amp: 0.07, type: 'bandpass', f: 620, q: 0.8, attack: 1.0, release: 1.0, seed: 316, tremolo: 0.55, tremoloRate: 3.6, shape: swells([[3.8, 1.8, 0.7], [6.8, 1.8, 0.9]], 0.8) });
  },

  'europe-02': (t) => {
    // 알프스 목초지 종소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.22, type: 'lowpass', f: 420, f1: 520, q: 0.7, attack: 0.9, release: 0.9, seed: 321, shape: swells([[2.8, 1.7, 0.8], [6.8, 1.8, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.05, type: 'bandpass', f: 3100, q: 0.9, seed: 322, tremolo: 0.6, tremoloRate: 0.9, shape: swells([[2.6, 1.3, 0.8], [6.8, 1.4, 0.9]]) });
    const cowbell = (time, f, amp) => {
      bell(t, { t: time, f, amp, decay: 8, dur: 0.42, partials: [[1, 1], [1.48, 0.6], [2.4, 0.4], [3.25, 0.25], [4.7, 0.15]] });
    };
    for (const time of [0.4, 1.3, 2.2, 3.4, 4.2, 5.6, 6.4, 7.3, 8.5, 9.3]) cowbell(time, 520 + (time * 37) % 14, 0.11);
    for (const time of [0.9, 2.8, 3.9, 5.0, 6.9, 7.9, 8.8]) cowbell(time, 642 + (time * 29) % 11, 0.085);
    for (const time of [1.7, 4.8, 8.2]) cowbell(time, 432, 0.045);
    for (const [time, f, f1] of [
      [2.4, 2800, 3350],
      [5.2, 3000, 3520],
      [7.7, 2700, 3200],
    ]) {
      chirp(t, { t: time, f, f1, dur: 0.14, amp: 0.04 });
      chirp(t, { t: time + 0.17, f: f * 1.05, f1: f1 * 1.03, dur: 0.11, amp: 0.03 });
    }
    tone(t, { t: 6.05, dur: 0.95, f: 152, f1: 132, amp: 0.04, wave: 'soft', attack: 0.25, release: 0.35, vibrato: 0.02, vibratoRate: 5 });
  },

  'europe-03': (t) => {
    // 베네치아 물가
    const wave = (center, width, gain) => {
      noiseBand(t, { t: Math.max(0, center - width), dur: width * 2, amp: 0.3 * gain, type: 'lowpass', f: 480, f1: 360, q: 0.7, attack: width * 0.6, release: width * 0.9, seed: 331 + center, shape: (u) => 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * u), 1.4) });
      noiseBand(t, { t: Math.max(0, center - width * 0.5), dur: width * 1.2, amp: 0.09 * gain, type: 'bandpass', f: 1300, f1: 900, q: 0.9, attack: width * 0.4, release: width * 0.6, seed: 332 + center, shape: (u) => Math.pow(Math.sin(Math.PI * u), 1.5) });
    };
    wave(1.0, 1.1, 0.9);
    wave(3.3, 1.2, 0.75);
    wave(5.6, 1.1, 0.85);
    wave(7.9, 1.3, 1.0);
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.07, type: 'lowpass', f: 240, q: 0.8, attack: 1.0, release: 1.0, seed: 333 });
    tone(t, { t: 0.3, dur: 9.4, f: 52, f1: 56, amp: 0.035, wave: 'saw', attack: 1.2, release: 1.2, vibrato: 0.012, vibratoRate: 3.1 });
    for (const [time, a] of [
      [0.8, 0.15],
      [1.5, 0.13],
      [2.2, 0.15],
      [2.9, 0.12],
      [3.6, 0.14],
      [6.6, 0.14],
      [7.3, 0.12],
      [8.0, 0.15],
      [8.7, 0.11],
    ]) {
      thump(t, { t: time, f: 160, f1: 92, dur: 0.11, amp: a, decay: 26, click: 0.5, clickF: 1500, seed: 334 + time });
      thump(t, { t: time + 0.19, f: 150, f1: 95, dur: 0.1, amp: a * 0.25, decay: 28, click: 0.2, clickF: 1300, seed: 335 + time });
    }
    for (const [time, f] of [
      [2.6, 800],
      [4.6, 880],
      [6.1, 760],
      [8.9, 840],
    ]) {
      drop(t, { t: time, f, f1: f * 1.9, dur: 0.06, amp: 0.12 });
    }
    noiseBand(t, { t: 4.9, dur: 0.4, amp: 0.08, type: 'bandpass', f: 950, f1: 600, q: 1, attack: 0.02, release: 0.25, seed: 336, shape: (u) => 1 - u });
  },

  'europe-04': (t) => {
    // 핀란드 숲의 바람
    noiseBand(t, { t: 0, dur: 10, amp: 0.36, type: 'lowpass', f: 350, f1: 600, q: 0.7, attack: 0.9, release: 1.0, seed: 341, shape: swells([[2.4, 1.6, 0.75], [6.0, 1.8, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.12, type: 'bandpass', f: 950, f1: 780, q: 1.2, attack: 1.0, release: 1.0, seed: 342, shape: swells([[2.4, 1.3, 0.8], [6.0, 1.4, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.06, type: 'highpass', f: 3200, q: 0.7, seed: 343, tremolo: 0.7, tremoloRate: 1.3, shape: swells([[2.2, 1.2, 0.7], [6.0, 1.4, 0.9]], 1.0) });
    for (const time of [2.0, 4.7, 7.4]) {
      noiseBand(t, { t: time, dur: 0.5, amp: 0.07, type: 'bandpass', f: 660, q: 6, attack: 0.08, release: 0.15, seed: 344 + time, shape: (u) => Math.sin(Math.PI * u) });
      tone(t, { t: time, dur: 0.45, f: 150, f1: 132, amp: 0.03, wave: 'saw', attack: 0.1, release: 0.15, vibrato: 0.05, vibratoRate: 6 });
    }
    for (const base of [1.2, 4.1, 8.0]) {
      for (let k = 0; k < 4; k++) {
        bell(t, { t: base + k * 0.075, f: 760, amp: 0.075 * (k === 3 ? 0.6 : 1), decay: 45, dur: 0.08, partials: [[1, 1], [1.7, 0.3]] });
        thump(t, { t: base + k * 0.075, f: 220, f1: 160, dur: 0.05, amp: 0.07, decay: 40, click: 0.3, clickF: 2200, seed: 345 + k });
      }
    }
    for (const [time, f, f1] of [
      [3.2, 2500, 2050],
      [6.3, 2700, 2200],
      [8.9, 2400, 2000],
    ]) {
      chirp(t, { t: time, f, f1, dur: 0.22, amp: 0.045, vibrato: 0.01, vibratoRate: 6 });
    }
  },

  'europe-05': (t) => {
    // 광장 벼룩시장
    noiseBand(t, { t: 0, dur: 10, amp: 0.19, type: 'bandpass', f: 420, q: 0.8, attack: 0.8, release: 0.8, seed: 351, tremolo: 0.55, tremoloRate: 3.7, shape: swells([[2.2, 1.8, 0.8], [6.6, 2.0, 1.0]], 0.8) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.09, type: 'bandpass', f: 780, q: 1, attack: 0.8, release: 0.8, seed: 352, tremolo: 0.5, tremoloRate: 4.9, shape: swells([[3.6, 1.6, 0.7], [7.8, 1.8, 0.9]], 0.8) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.05, type: 'bandpass', f: 1400, q: 1.1, attack: 1.0, release: 0.8, seed: 353, tremolo: 0.5, tremoloRate: 5.3, shape: swells([[1.5, 1.4, 0.7], [5.4, 1.6, 0.9]], 0.8) });
    for (const [time, f, a] of [
      [0.5, 1900, 0.055],
      [1.1, 2600, 0.045],
      [1.9, 2200, 0.06],
      [2.6, 3000, 0.04],
      [3.4, 1750, 0.055],
      [4.4, 2400, 0.05],
      [5.3, 2900, 0.04],
      [6.1, 2050, 0.055],
      [6.9, 2550, 0.045],
      [7.8, 1850, 0.05],
      [8.6, 2300, 0.055],
      [9.4, 2800, 0.04],
    ]) {
      bell(t, { t: time, f, amp: a, decay: 22, dur: 0.3, partials: [[1, 1], [1.62, 0.45], [2.7, 0.2]] });
    }
    for (const time of [3.0, 7.1]) {
      noiseBand(t, { t: time, dur: 0.36, amp: 0.065, type: 'bandpass', f: 800, f1: 1100, q: 4, attack: 0.05, release: 0.12, seed: 354 + time, shape: (u) => Math.sin(Math.PI * u) });
    }
    // 멀리서 들리는 손풍금 왈츠 (작게)
    const mel = [
      [4.5, 587.3, 0.55],
      [5.05, 698.5, 0.55],
      [5.6, 880.0, 0.55],
      [6.15, 784.0, 0.55],
      [6.7, 698.5, 0.55],
      [7.25, 587.3, 0.55],
      [7.8, 659.3, 0.55],
      [8.35, 784.0, 0.55],
      [8.9, 698.5, 0.8],
    ];
    for (const [time, f, dur] of mel) {
      tone(t, { t: time, dur, f, amp: 0.05, wave: 'soft', attack: 0.04, release: 0.1, vibrato: 0.008, vibratoRate: 5.5 });
      tone(t, { t: time, dur, f: f * 0.5, amp: 0.025, wave: 'triangle', attack: 0.05, release: 0.1 });
    }
  },

  'africa-01': (t) => {
    // 사막 오아시스 바람
    noiseBand(t, { t: 0, dur: 10, amp: 0.3, type: 'bandpass', f: 430, f1: 760, q: 0.9, attack: 0.8, release: 1.0, seed: 401, shape: swells([[2.8, 1.7, 0.8], [6.6, 2.0, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.34, type: 'lowpass', f: 240, q: 0.6, attack: 1.0, release: 1.0, seed: 402, shape: swells([[3.0, 1.8, 0.7], [6.6, 2.0, 1.0]], 1.0) });
    noiseBand(t, { t: 3.9, dur: 4.0, amp: 0.08, type: 'bandpass', f: 1050, f1: 1250, q: 8, attack: 1.2, release: 1.2, seed: 403, shape: swells([[1.8, 1.0, 1.0]], 1.2) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.05, type: 'highpass', f: 5200, q: 0.6, seed: 404, tremolo: 0.5, tremoloRate: 0.8, shape: swells([[3.0, 1.6, 0.8], [6.9, 1.8, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.13, type: 'bandpass', f: 2700, f1: 2300, q: 0.9, seed: 405, shape: swells([[2.7, 1.0, 0.9], [6.5, 1.1, 1.0], [8.7, 0.8, 0.45]], 1.3) });
    const rand = mulberry32(406);
    for (let i = 0; i < 34; i++) {
      const time = 1.0 + rand() * 8.6;
      const f = 700 + rand() * 800;
      drop(t, { t: time, f, f1: f * 1.5, dur: 0.035, amp: 0.04 + rand() * 0.045 });
    }
    noiseBand(t, { t: 1.4, dur: 7.6, amp: 0.035, type: 'bandpass', f: 1700, q: 1.2, attack: 0.8, release: 0.8, seed: 407 });
    bell(t, { t: 2.5, f: 700, amp: 0.035, decay: 11, dur: 0.4, partials: [[1, 1], [1.5, 0.5], [2.4, 0.3]] });
    bell(t, { t: 6.2, f: 720, amp: 0.03, decay: 11, dur: 0.4, partials: [[1, 1], [1.5, 0.5], [2.4, 0.3]] });
  },

  'africa-02': (t) => {
    // 케냐 사바나 새벽
    noiseBand(t, { t: 0, dur: 10, amp: 0.18, type: 'lowpass', f: 340, f1: 420, q: 0.7, attack: 1.0, release: 1.0, seed: 411, shape: swells([[2.6, 1.8, 0.8], [6.8, 1.9, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.05, type: 'bandpass', f: 3300, q: 6, attack: 1.0, release: 1.0, seed: 412, tremolo: 0.8, tremoloRate: 26, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.1 * u) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.055, type: 'lowpass', f: 95, q: 0.8, attack: 1.2, release: 1.2, seed: 413, shape: swells([[4.4, 2.2, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.035, type: 'bandpass', f: 2100, q: 0.8, seed: 414, tremolo: 0.6, tremoloRate: 0.7, shape: swells([[2.3, 1.2, 0.7], [6.5, 1.4, 0.9]], 1.0) });
    // 큰 새 "후-후" 울음
    for (const [time, f] of [
      [1.1, 430],
      [1.55, 395],
      [4.3, 420],
      [4.75, 382],
      [7.8, 440],
      [8.25, 400],
    ]) {
      tone(t, { t: time, dur: 0.32, f, f1: f * 0.93, amp: 0.12, wave: 'soft', attack: 0.06, release: 0.12, vibrato: 0.012, vibratoRate: 5 });
    }
    // 작은 새 지저귐
    for (const [time, base] of [
      [0.45, 2150],
      [1.85, 2300],
      [3.55, 2050],
      [5.35, 2350],
      [7.15, 2200],
      [8.85, 2100],
    ]) {
      for (let k = 0; k < 3; k++) {
        chirp(t, { t: time + k * 0.11, f: base + k * 80, f1: base * 1.35 + k * 60, dur: 0.1, amp: 0.085 - k * 0.012, trill: k === 2 ? 0.5 : 0, trillRate: 38 });
      }
      chirp(t, { t: time + 0.42, f: base * 0.92, f1: base * 1.15, dur: 0.16, amp: 0.05 });
    }
    for (const time of [2.6, 6.3]) {
      chirp(t, { t: time, f: 3400, f1: 3750, dur: 0.26, amp: 0.055, trill: 0.8, trillRate: 34 });
    }
    chirp(t, { t: 6.8, f: 3900, f1: 2600, dur: 0.14, amp: 0.05 });
  },

  'africa-03': (t) => {
    // 가나 해안 마을 북소리
    const wave = (center, width, gain) => {
      noiseBand(t, { t: Math.max(0, center - width), dur: width * 2, amp: 0.26 * gain, type: 'lowpass', f: 520, f1: 380, q: 0.7, attack: width * 0.7, release: width * 0.9, seed: 421 + center, shape: (u) => 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * u), 1.5) });
      noiseBand(t, { t: Math.max(0, center - width * 0.4), dur: width * 1.0, amp: 0.06 * gain, type: 'highpass', f: 3200, q: 0.6, attack: width * 0.3, release: width * 0.5, seed: 422 + center, shape: (u) => Math.pow(Math.sin(Math.PI * u), 2) });
    };
    wave(1.2, 1.2, 0.9);
    wave(4.8, 1.3, 0.8);
    wave(8.3, 1.3, 1.0);
    // 북 패턴: 0.15초 단위 16스텝 × 2마디 반복 (2.4초 주기)
    const bassSteps = [0, 3, 6, 8, 11, 14];
    const toneSteps = [1, 2, 4, 5, 7, 9, 10, 12, 13, 15];
    const slapSteps = [2, 5, 9, 12, 14];
    const step = 0.15;
    for (let loop = 0; loop < 4; loop++) {
      const origin = 0.25 + loop * 2.4;
      for (const s of bassSteps) {
        if (origin + s * step > 9.7) continue;
        thump(t, { t: origin + s * step, f: 102, f1: 62, dur: 0.24, amp: 0.3 + (s === 0 ? 0.06 : 0), decay: 13, click: 0.25, clickF: 600, seed: 423 + loop * 20 + s });
      }
      for (const s of toneSteps) {
        if (origin + s * step > 9.7) continue;
        tone(t, { t: origin + s * step, dur: 0.16, f: 205, f1: 172, amp: 0.2, wave: 'sine', decay: 22, attack: 0.002, release: 0.04 });
        tone(t, { t: origin + s * step, dur: 0.07, f: 410, f1: 344, amp: 0.06, wave: 'sine', decay: 30, attack: 0.002, release: 0.03 });
      }
      for (const s of slapSteps) {
        if (origin + s * step > 9.7) continue;
        noiseBand(t, { t: origin + s * step, dur: 0.1, amp: 0.13, type: 'bandpass', f: 1500, q: 1.1, attack: 0.002, release: 0.06, seed: 424 + loop * 20 + s });
      }
      for (let s = 0; s < 16; s += 2) {
        if (origin + s * step > 9.7) continue;
        noiseBand(t, { t: origin + s * step + 0.075, dur: 0.045, amp: 0.055, type: 'highpass', f: 4500, q: 0.8, attack: 0.004, release: 0.03, seed: 425 + loop * 20 + s });
      }
    }
  },

  'africa-04': (t) => {
    // 마라케시 시장
    noiseBand(t, { t: 0, dur: 10, amp: 0.16, type: 'bandpass', f: 440, q: 0.8, attack: 0.8, release: 0.8, seed: 431, tremolo: 0.55, tremoloRate: 3.4, shape: swells([[2.2, 1.8, 0.8], [6.8, 2.0, 1.0]], 0.8) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.08, type: 'bandpass', f: 820, q: 1, attack: 0.8, release: 0.8, seed: 432, tremolo: 0.5, tremoloRate: 4.7, shape: swells([[3.8, 1.6, 0.7], [8.0, 1.7, 0.9]], 0.8) });
    noiseBand(t, { t: 0.6, dur: 8.8, amp: 0.08, type: 'bandpass', f: 260, q: 2, attack: 0.9, release: 0.9, seed: 433, shape: swells([[1.4, 0.9, 0.7], [5.2, 1.1, 0.9], [8.2, 0.9, 0.7]], 1.0) });
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.045, type: 'bandpass', f: 1750, q: 1.2, attack: 0.8, release: 0.8, seed: 434, tremolo: 0.4, tremoloRate: 6 });
    const rand = mulberry32(435);
    for (let i = 0; i < 24; i++) {
      const time = 0.4 + rand() * 9.0;
      const f = 900 + rand() * 900;
      drop(t, { t: time, f, f1: f * 1.45, dur: 0.03, amp: 0.035 + rand() * 0.03 });
    }
    const groups = [[0.4, 0.9, 1.3], [3.2, 3.6, 4.0], [5.8, 6.2], [7.7, 8.1, 8.5]];
    for (const group of groups) {
      for (const time of group) {
        bell(t, { t: time, f: 2250 + (time * 173) % 800, amp: 0.06, decay: 18, dur: 0.3, partials: [[1, 1], [1.56, 0.5], [2.6, 0.3], [3.9, 0.15]] });
        thump(t, { t: time, f: 280, f1: 180, dur: 0.05, amp: 0.045, decay: 38, click: 0.6, clickF: 2600, seed: 436 + time });
      }
    }
    for (const time of [2.3, 6.9]) {
      bell(t, { t: time, f: 3100, amp: 0.035, decay: 24, dur: 0.3, partials: [[1, 1], [1.8, 0.4]] });
    }
    for (const time of [1.2, 2.8, 4.6, 6.6, 8.9]) {
      thump(t, { t: time, f: 120, f1: 80, dur: 0.12, amp: 0.07, decay: 26, click: 0.3, clickF: 1200, seed: 437 + time });
    }
  },

  'africa-05': (t) => {
    // 케이프타운 기차역
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.3, type: 'lowpass', f: 140, q: 0.7, attack: 1.0, release: 1.0, seed: 441, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.1 * u) });
    // 두 음 기차 경적
    const horn = (time, dur, amp) => {
      for (const f of [233.1, 311.1, 369.9]) {
        tone(t, { t: time, dur, f, amp: amp * (f > 300 ? 0.55 : 0.8), wave: 'brass', attack: 0.06, release: 0.25, vibrato: 0.004, vibratoRate: 4 });
      }
    };
    horn(0.5, 1.25, 0.2);
    horn(6.8, 0.75, 0.15);
    noiseBand(t, { t: 2.6, dur: 2.6, amp: 0.1, type: 'highpass', f: 2600, q: 0.7, attack: 0.3, release: 1.2, seed: 442, shape: swells([[0.8, 0.7, 1.0]], 1.0) });
    for (const time of [2.9, 3.15, 3.4]) {
      bell(t, { t: time, f: 1420, amp: 0.06, decay: 16, dur: 0.25, partials: [[1, 1], [2, 0.4]] });
    }
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.09, type: 'bandpass', f: 500, q: 0.8, attack: 0.9, release: 0.9, seed: 443, tremolo: 0.55, tremoloRate: 3.8, shape: swells([[1.6, 1.4, 0.7], [4.6, 1.6, 0.9], [8.0, 1.5, 0.7]], 0.8) });
    for (const time of [1.7, 2.05, 2.4, 2.75, 5.0, 5.35, 5.7]) {
      thump(t, { t: time, f: 155, f1: 92, dur: 0.1, amp: 0.085, decay: 28, click: 0.5, clickF: 1500, seed: 444 + time });
    }
    for (let k = 0; k < 7; k++) {
      thump(t, { t: 7.2 + k * 0.38, f: 84, f1: 50, dur: 0.17, amp: 0.09 + k * 0.012, decay: 17, click: 0.35, clickF: 1000, seed: 445 + k });
    }
  },

  'americas-01': (t) => {
    // 캐나다 북부 숲의 눈바람
    noiseBand(t, { t: 0, dur: 10, amp: 0.34, type: 'lowpass', f: 240, f1: 320, q: 0.7, attack: 0.9, release: 1.0, seed: 501, shape: swells([[3.0, 1.8, 0.8], [7.2, 1.9, 1.0]], 1.0) });
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.22, type: 'bandpass', f: 390, f1: 540, q: 6, attack: 1.2, release: 1.2, seed: 502, shape: swells([[2.0, 1.2, 0.8], [5.8, 1.5, 1.0], [8.4, 1.0, 0.7]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'highpass', f: 4200, q: 0.7, seed: 503, tremolo: 0.7, tremoloRate: 0.9, shape: swells([[3.0, 1.3, 0.7], [7.2, 1.4, 0.9]], 1.0) });
    for (const time of [0.7, 1.4, 2.1, 2.8, 3.6, 6.2, 6.9, 7.6]) {
      noiseBand(t, { t: time, dur: 0.14, amp: 0.115, type: 'bandpass', f: 1700, f1: 1300, q: 0.8, attack: 0.015, release: 0.07, seed: 504 + time, shape: (u) => Math.pow(1 - u, 1.4) });
      thump(t, { t: time, f: 128, f1: 82, dur: 0.1, amp: 0.07, decay: 30, click: 0.15, clickF: 900, seed: 505 + time });
    }
    for (const time of [4.6, 8.3]) {
      noiseBand(t, { t: time, dur: 0.55, amp: 0.06, type: 'bandpass', f: 700, q: 7, attack: 0.08, release: 0.2, seed: 506 + time, shape: (u) => Math.sin(Math.PI * u) });
      tone(t, { t: time, dur: 0.5, f: 160, f1: 140, amp: 0.025, wave: 'saw', attack: 0.1, release: 0.15, vibrato: 0.04, vibratoRate: 7 });
    }
    for (const time of [1.9, 5.35]) {
      tone(t, { t: time, dur: 0.36, f: 330, f1: 296, amp: 0.075, wave: 'soft', attack: 0.05, release: 0.12 });
      tone(t, { t: time + 0.45, dur: 0.28, f: 320, f1: 290, amp: 0.05, wave: 'soft', attack: 0.05, release: 0.1 });
    }
  },

  'americas-02': (t) => {
    // 브라질 해변 파도
    const surf = (center, width, gain) => {
      noiseBand(t, { t: Math.max(0, center - width), dur: width * 2.1, amp: 0.36 * gain, type: 'lowpass', f: 470, f1: 360, q: 0.7, attack: width * 0.75, release: width * 1.0, seed: 511 + center, shape: (u) => 0.25 + 0.75 * Math.pow(Math.sin(Math.PI * u), 1.5) });
      noiseBand(t, { t: Math.max(0, center - width * 0.1), dur: width * 1.2, amp: 0.09 * gain, type: 'highpass', f: 3300, q: 0.7, attack: width * 0.25, release: width * 0.7, seed: 512 + center, shape: (u) => Math.pow(Math.sin(Math.PI * u), 2.2) });
    };
    surf(1.3, 1.5, 0.9);
    surf(4.9, 1.6, 1.0);
    surf(8.5, 1.5, 0.95);
    noiseBand(t, { t: 0, dur: 10, amp: 0.16, type: 'lowpass', f: 120, q: 0.7, attack: 1.2, release: 1.2, seed: 513 });
    for (const [time, a] of [
      [1.5, 0.05],
      [3.0, 0.04],
      [4.3, 0.05],
      [7.6, 0.045],
    ]) {
      chirp(t, { t: time, f: 2500, f1: 1700, dur: 0.32, amp: a });
      chirp(t, { t: time + 0.3, f: 2350, f1: 1650, dur: 0.2, amp: a * 0.7 });
    }
    noiseBand(t, { t: 0.5, dur: 9, amp: 0.06, type: 'bandpass', f: 600, q: 0.7, attack: 1.0, release: 1.0, seed: 514, tremolo: 0.55, tremoloRate: 3.5, shape: swells([[2.2, 1.6, 0.7], [6.4, 1.8, 0.9]], 0.8) });
  },

  'americas-03': (t) => {
    // 멕시코 광장 축제 음악
    const N = { B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5, D6: 1174.66 };
    const chords = [
      [N.C4, N.E4, N.G4, N.C5],
      [N.C4, N.E4, N.G4, N.C5],
      [N.G4 / 2, N.B3, N.D4, N.G4],
      [N.G4 / 2, N.B3, N.D4, N.G4],
      [N.A4 / 2, N.C4, N.E4, N.A4],
      [N.A4 / 2, N.C4, N.E4, N.A4],
      [N.F4 / 2, N.A4 / 2, N.C4, N.F4],
      [N.F4 / 2, N.A4 / 2, N.C4, N.F4],
    ];
    const beat = 0.5;
    const strum = (time, chord, amp, seed) => {
      chord.forEach((f, i) => pluck(t, { t: time + i * 0.018, f, dur: 0.9, amp, damping: 0.994, seed: seed + i }));
    };
    for (let b = 0; b < 17; b++) {
      const chord = chords[b % 8];
      strum(b * beat + 0.1, chord, b % 2 === 0 ? 0.085 : 0.055, 520 + b);
      pluck(t, { t: b * beat + 0.1, f: chord[0] / 2, dur: 0.7, amp: 0.11, damping: 0.996, seed: 560 + b });
    }
    // 멜로디 (두 대의 트럼펫 느낌)
    const melody = [
      [1.1, N.E5, 0.5], [1.6, N.G5, 0.5], [2.1, N.A5, 1.0], [3.1, N.G5, 0.5], [3.6, N.E5, 0.5], [4.1, N.D5, 1.0],
      [5.1, N.E5, 0.5], [5.6, N.G5, 0.5], [6.1, N.B5, 1.0], [7.1, N.A5, 0.5], [7.6, N.G5, 0.5], [8.1, N.E5, 1.4],
    ];
    for (const [time, f, dur] of melody) {
      tone(t, { t: time, dur: dur * 0.95, f, amp: 0.095, wave: 'brass', attack: 0.025, release: 0.08, vibrato: 0.008, vibratoRate: 5.8 });
      tone(t, { t: time, dur: dur * 0.95, f: f / 2, amp: 0.04, wave: 'brass', attack: 0.03, release: 0.08 });
      tone(t, { t: time, dur: dur * 0.8, f: f * 1.5, amp: 0.018, wave: 'soft', attack: 0.04, release: 0.08 });
    }
    // 귀로(긁는 악기) 리듬
    for (let b = 0; b < 16; b++) {
      const time = 0.35 + b * beat * 0.5;
      noiseBand(t, { t: time, dur: 0.045, amp: 0.06, type: 'bandpass', f: 2600, q: 3, attack: 0.004, release: 0.03, seed: 580 + b });
      if (b % 2 === 1) noiseBand(t, { t: time + 0.09, dur: 0.08, amp: 0.045, type: 'bandpass', f: 2100, f1: 3000, q: 3, attack: 0.01, release: 0.05, seed: 590 + b });
    }
    // 박수와 환호
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.1, type: 'bandpass', f: 520, q: 0.8, attack: 0.9, release: 0.9, seed: 521, tremolo: 0.6, tremoloRate: 3.9, shape: swells([[2.5, 1.8, 0.7], [6.8, 2.0, 0.9]], 0.8) });
    for (const base of [2.1, 4.2, 6.4, 8.6]) {
      for (let k = 0; k < 7; k++) {
        noiseBand(t, { t: base + k * 0.13 + (k % 2) * 0.02, dur: 0.05, amp: 0.07, type: 'bandpass', f: 1500 + (k % 3) * 200, q: 1.2, attack: 0.002, release: 0.035, seed: 522 + base + k });
      }
    }
  },

  'americas-04': (t) => {
    // 뉴욕 지하철역
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.42, type: 'lowpass', f: 175, f1: 150, q: 0.8, attack: 1.4, release: 1.0, seed: 531, shape: swells([[2.8, 1.6, 0.9], [4.9, 1.2, 0.45], [7.1, 1.6, 1.0]], 1.0) });
    noiseBand(t, { t: 0.5, dur: 9.2, amp: 0.09, type: 'bandpass', f: 480, q: 2, attack: 1.2, release: 1.0, seed: 532, shape: swells([[2.8, 1.5, 0.8], [7.1, 1.5, 0.9]], 1.0) });
    tone(t, { t: 1.8, dur: 1.8, f: 2850, f1: 2200, amp: 0.032, wave: 'sine', vibrato: 0.02, vibratoRate: 7, attack: 0.25, release: 0.4 });
    tone(t, { t: 1.85, dur: 1.6, f: 3600, f1: 2900, amp: 0.014, wave: 'sine', vibrato: 0.02, vibratoRate: 7, attack: 0.25, release: 0.4 });
    noiseBand(t, { t: 3.6, dur: 1.0, amp: 0.09, type: 'highpass', f: 2900, q: 0.7, attack: 0.05, release: 0.5, seed: 533, shape: (u) => 1 - 0.6 * u });
    // 도어 차임 "딩-동"
    for (const [time, f] of [
      [4.3, 1318.5],
      [4.6, 1318.5],
      [5.0, 1046.5],
      [5.3, 1046.5],
    ]) {
      bell(t, { t: time, f, amp: 0.085, decay: 9, dur: 0.5, partials: [[1, 1], [2, 0.4], [3, 0.15]] });
    }
    for (const time of [0.7, 1.5, 2.9, 6.2, 7.0, 7.8, 8.6]) {
      thump(t, { t: time, f: 150, f1: 90, dur: 0.1, amp: 0.075, decay: 26, click: 0.45, clickF: 1400, seed: 534 + time });
    }
    noiseBand(t, { t: 0.8, dur: 8.6, amp: 0.05, type: 'bandpass', f: 700, q: 1.4, attack: 1.0, release: 1.0, seed: 535, tremolo: 0.5, tremoloRate: 5.1, shape: swells([[3.4, 1.2, 0.6], [6.0, 1.2, 0.7]], 0.9) });
    for (let k = 0; k < 8; k++) {
      thump(t, { t: 6.6 + k * 0.38, f: 86, f1: 52, dur: 0.17, amp: 0.1, decay: 17, click: 0.35, clickF: 1000, seed: 536 + k });
    }
  },

  'americas-05': (t) => {
    // 페루 안데스 시장
    noiseBand(t, { t: 0, dur: 10, amp: 0.15, type: 'bandpass', f: 420, q: 0.8, attack: 0.8, release: 0.8, seed: 541, tremolo: 0.55, tremoloRate: 3.3, shape: swells([[2.4, 1.8, 0.8], [6.7, 2.0, 1.0]], 0.8) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'bandpass', f: 780, q: 1, attack: 0.8, release: 0.8, seed: 542, tremolo: 0.5, tremoloRate: 4.6, shape: swells([[3.9, 1.6, 0.7], [8.1, 1.5, 0.9]], 0.8) });
    noiseBand(t, { t: 0.7, dur: 8.6, amp: 0.08, type: 'bandpass', f: 280, q: 2, attack: 0.9, release: 0.9, seed: 543, shape: swells([[1.3, 0.9, 0.7], [5.0, 1.1, 0.9], [8.4, 0.9, 0.7]], 1.0) });
    const fluteNote = (time, f, dur) => {
      tone(t, { t: time, dur, f, amp: 0.085, wave: 'soft', attack: 0.05, release: 0.1, vibrato: 0.014, vibratoRate: 5.2 });
      tone(t, { t: time, dur, f: f * 2, amp: 0.016, wave: 'sine', attack: 0.08, release: 0.1, vibrato: 0.01, vibratoRate: 5.2 });
      noiseBand(t, { t: time, dur, amp: 0.014, type: 'bandpass', f: 2300, q: 1.4, attack: 0.05, release: 0.08, seed: 544 + time });
    };
    const A5 = 880, G5 = 783.99, E5 = 659.25, D5 = 587.33, C5 = 523.25;
    const phrase1 = [[0.5, G5, 0.6], [1.1, E5, 0.45], [1.55, D5, 0.55], [2.1, E5, 0.45], [2.55, G5, 0.95]];
    const phrase2 = [[3.7, A5, 0.6], [4.3, G5, 0.45], [4.75, E5, 0.55], [5.3, D5, 0.45], [5.75, C5, 0.95]];
    const phrase3 = [[6.9, D5, 0.5], [7.4, E5, 0.5], [7.9, G5, 0.5], [8.4, A5, 0.55], [8.95, G5, 0.8]];
    for (const [time, f, dur] of [...phrase1, ...phrase2, ...phrase3]) fluteNote(time, f, dur);
    for (const [time, f] of [
      [0.7, 1400],
      [1.6, 1450],
      [2.8, 1380],
      [4.1, 1480],
      [5.5, 1400],
      [6.9, 1460],
      [8.4, 1390],
      [9.3, 1430],
    ]) {
      bell(t, { t: time, f, amp: 0.035, decay: 15, dur: 0.3, partials: [[1, 1], [1.9, 0.45], [2.8, 0.2]] });
    }
    for (const time of [1.0, 2.3, 3.4, 5.2, 7.0]) {
      thump(t, { t: time, f: 135, f1: 85, dur: 0.1, amp: 0.06, decay: 26, click: 0.3, clickF: 1200, seed: 545 + time });
    }
  },

  'oceania-01': (t) => {
    // 피지 산호초 파도
    const wave = (center, width, gain) => {
      noiseBand(t, { t: Math.max(0, center - width * 0.6), dur: width * 1.8, amp: 0.3 * gain, type: 'lowpass', f: 560, f1: 420, q: 0.7, attack: width * 0.7, release: width * 0.8, seed: 601 + center, shape: (u) => 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * u), 1.4) });
      noiseBand(t, { t: Math.max(0, center - width * 0.1), dur: width * 1.1, amp: 0.08 * gain, type: 'highpass', f: 3600, q: 0.7, attack: width * 0.25, release: width * 0.6, seed: 602 + center, shape: (u) => Math.pow(Math.sin(Math.PI * u), 2) });
    };
    wave(1.4, 1.4, 0.85);
    wave(4.8, 1.5, 1.0);
    wave(8.2, 1.4, 0.9);
    noiseBand(t, { t: 0.6, dur: 8.8, amp: 0.2, type: 'lowpass', f: 100, q: 0.8, attack: 1.0, release: 1.0, seed: 603, shape: swells([[1.6, 1.1, 0.8], [6.2, 1.3, 1.0]], 1.0) });
    for (const [time, f, f1] of [
      [1.2, 2200, 2800],
      [3.4, 2350, 2900],
      [5.8, 2150, 2700],
      [8.2, 2250, 2850],
    ]) {
      chirp(t, { t: time, f, f1, dur: 0.16, amp: 0.06 });
      chirp(t, { t: time + 0.2, f: f * 1.04, f1: f1 * 1.03, dur: 0.12, amp: 0.045 });
    }
    const rand = mulberry32(604);
    for (let i = 0; i < 22; i++) {
      const time = 0.5 + rand() * 9.0;
      const f = 900 + rand() * 600;
      drop(t, { t: time, f, f1: f * 1.4, dur: 0.04, amp: 0.035 + rand() * 0.03 });
    }
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'bandpass', f: 800, q: 0.6, attack: 1.2, release: 1.2, seed: 605, shape: swells([[3.0, 1.8, 0.7], [7.0, 1.9, 0.9]], 1.0) });
  },

  'oceania-02': (t) => {
    // 호주 부시 새소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.17, type: 'lowpass', f: 380, q: 0.7, attack: 1.0, release: 1.0, seed: 611, shape: swells([[2.6, 1.8, 0.8], [6.8, 1.9, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.075, type: 'bandpass', f: 2800, q: 0.9, attack: 1.0, release: 1.0, seed: 612, tremolo: 0.55, tremoloRate: 0.8, shape: swells([[2.4, 1.5, 0.8], [6.8, 1.6, 0.9]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.055, type: 'bandpass', f: 5200, q: 8, attack: 1.2, release: 1.0, seed: 613, tremolo: 1, tremoloRate: 38, shape: swells([[1.8, 1.3, 0.8], [4.6, 1.2, 0.6], [7.6, 1.4, 0.9]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.06, type: 'lowpass', f: 200, q: 0.7, attack: 1.2, release: 1.2, seed: 614 });
    // 쿠카부라 웃음소리 느낌
    const laugh = (start, baseF, amp) => {
      for (let k = 0; k < 9; k++) {
        const f = baseF * Math.pow(0.955, k) * (1 + 0.03 * Math.sin(k * 1.7));
        tone(t, { t: start + k * 0.105, dur: 0.075, f, f1: f * 0.9, amp: amp * (0.8 + 0.2 * Math.sin(k)), wave: 'soft', attack: 0.006, release: 0.03, trill: 0.3, trillRate: 55 });
        tone(t, { t: start + k * 0.105, dur: 0.06, f: f * 2, f1: f * 1.8, amp: amp * 0.25, wave: 'soft', attack: 0.006, release: 0.03 });
      }
    };
    laugh(1.2, 1050, 0.12);
    laugh(5.9, 980, 0.1);
    // 지빠귀류 지저귐
    const warble = (start, base, amp) => {
      const seq = [
        [0, 0.13, 1.0, 1.3, 0],
        [0.16, 0.11, 1.3, 1.1, 0],
        [0.3, 0.16, 1.05, 1.5, 0.5],
        [0.5, 0.1, 1.4, 1.2, 0],
        [0.63, 0.2, 1.0, 1.6, 0.8],
      ];
      for (const [off, dur, r0, r1, tr] of seq) {
        chirp(t, { t: start + off, f: base * r0, f1: base * r1, dur, amp: amp * (0.8 + off), trill: tr, trillRate: 34 });
      }
    };
    warble(3.2, 1950, 0.075);
    warble(7.7, 2050, 0.065);
    chirp(t, { t: 0.6, f: 2900, f1: 3400, dur: 0.2, amp: 0.04, trill: 0.6, trillRate: 30 });
    chirp(t, { t: 4.5, f: 2700, f1: 3100, dur: 0.18, amp: 0.045 });
  },

  'oceania-03': (t) => {
    // 뉴질랜드 양떼 목장
    noiseBand(t, { t: 0, dur: 10, amp: 0.19, type: 'lowpass', f: 350, f1: 460, q: 0.7, attack: 1.0, release: 1.0, seed: 621, shape: swells([[2.6, 1.8, 0.8], [6.9, 1.9, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.05, type: 'bandpass', f: 2600, q: 0.8, seed: 622, tremolo: 0.5, tremoloRate: 0.8, shape: swells([[2.4, 1.4, 0.8], [6.9, 1.5, 0.9]], 1.0) });
    const baa = (start, f, dur, amp) => {
      tone(t, { t: start, dur, f, f1: f * 0.9, amp, wave: 'brass', attack: 0.05, release: 0.18, vibrato: 0.055, vibratoRate: 8.5, trill: 0.22, trillRate: 14 });
      tone(t, { t: start, dur: dur * 0.9, f: f * 2.02, f1: f * 1.8, amp: amp * 0.3, wave: 'soft', attack: 0.06, release: 0.15, vibrato: 0.05, vibratoRate: 8.5 });
    };
    baa(0.8, 340, 0.72, 0.085);
    baa(2.4, 310, 0.6, 0.07);
    baa(3.2, 370, 0.5, 0.06);
    baa(5.4, 325, 0.75, 0.08);
    baa(6.0, 290, 0.55, 0.065);
    baa(7.8, 360, 0.65, 0.06);
    baa(8.9, 330, 0.5, 0.05);
    for (const [time, f] of [
      [0.3, 900],
      [1.9, 940],
      [3.7, 880],
      [5.1, 910],
      [6.8, 930],
      [8.4, 885],
    ]) {
      bell(t, { t: time, f, amp: 0.06, decay: 12, dur: 0.45, partials: [[1, 1], [1.5, 0.5], [2.4, 0.3]] });
    }
    for (const time of [4.2, 4.5, 4.8]) {
      thump(t, { t: time, f: 120, f1: 80, dur: 0.1, amp: 0.06, decay: 28, click: 0.3, clickF: 900, seed: 623 + time });
    }
    chirp(t, { t: 2.9, f: 2800, f1: 3300, dur: 0.14, amp: 0.035 });
    chirp(t, { t: 7.1, f: 2600, f1: 3100, dur: 0.16, amp: 0.035 });
  },

  'oceania-04': (t) => {
    // 시드니 페리 항구
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.3, type: 'lowpass', f: 520, f1: 420, q: 0.7, attack: 1.0, release: 1.0, seed: 631, shape: swells([[1.6, 1.4, 0.85], [4.6, 1.5, 0.75], [8.0, 1.5, 0.95]], 1.1) });
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.09, type: 'bandpass', f: 1250, q: 0.9, attack: 1.0, release: 1.0, seed: 632, shape: swells([[1.8, 1.0, 0.8], [4.8, 1.1, 0.7], [8.2, 1.1, 0.9]], 1.3) });
    noiseBand(t, { t: 0.5, dur: 9.0, amp: 0.14, type: 'lowpass', f: 130, q: 0.8, attack: 1.0, release: 1.0, seed: 633 });
    tone(t, { t: 0.5, dur: 9.0, f: 43, f1: 45, amp: 0.06, wave: 'saw', attack: 0.8, release: 0.9, vibrato: 0.006, vibratoRate: 3.2 });
    const horn = (time, dur, amp) => {
      for (const f of [123.5, 155.6, 185.0]) {
        tone(t, { t: time, dur, f, amp: amp * (f < 150 ? 0.85 : 0.5), wave: 'brass', attack: 0.08, release: 0.3, vibrato: 0.003, vibratoRate: 4 });
      }
    };
    horn(0.55, 1.7, 0.21);
    horn(7.15, 1.0, 0.15);
    for (const [time, a] of [
      [2.9, 0.05],
      [5.0, 0.045],
      [8.6, 0.05],
    ]) {
      chirp(t, { t: time, f: 2600, f1: 1750, dur: 0.32, amp: a });
      chirp(t, { t: time + 0.3, f: 2440, f1: 1700, dur: 0.2, amp: a * 0.7 });
    }
    noiseBand(t, { t: 2.0, dur: 0.7, amp: 0.075, type: 'bandpass', f: 900, f1: 650, q: 1, attack: 0.05, release: 0.45, seed: 634, shape: (u) => 1 - u });
    noiseBand(t, { t: 4.0, dur: 0.6, amp: 0.065, type: 'bandpass', f: 950, f1: 700, q: 1, attack: 0.05, release: 0.4, seed: 635, shape: (u) => 1 - u });
    for (const time of [3.6, 6.2]) {
      thump(t, { t: time, f: 130, f1: 80, dur: 0.16, amp: 0.09, decay: 20, click: 0.35, clickF: 900, seed: 636 + time });
      noiseBand(t, { t: time + 0.02, dur: 0.3, amp: 0.04, type: 'bandpass', f: 640, q: 6, attack: 0.04, release: 0.12, seed: 637 + time, shape: (u) => Math.sin(Math.PI * u) });
    }
  },

  'oceania-05': (t) => {
    // 멜버른 길거리 기타
    const chords = [
      [130.81, 261.63, 329.63, 392.0, 523.25],
      [98.0, 196.0, 246.94, 293.66, 392.0],
      [110.0, 220.0, 261.63, 329.63, 440.0],
      [87.31, 174.61, 220.0, 261.63, 349.23],
    ];
    const beat = 0.6;
    const strum = (time, chord, amp, seed, count = 5) => {
      for (let i = chord.length - count; i < chord.length; i++) {
        pluck(t, { t: time + (i - (chord.length - count)) * 0.016, f: chord[i], dur: 1.1, amp, damping: 0.995, seed: seed + i });
      }
    };
    for (let bar = 0; bar < 4; bar++) {
      const chord = chords[bar % 4];
      const t0 = 0.15 + bar * 2.4;
      for (let b = 0; b < 4; b++) {
        const time = t0 + b * beat;
        pluck(t, { t: time, f: chord[0], dur: 0.8, amp: 0.11, damping: 0.996, seed: 650 + bar * 10 + b });
        if (b % 2 === 0) strum(time, chord, 0.075, 660 + bar * 10 + b);
        else strum(time + beat * 0.5, chord, 0.045, 670 + bar * 10 + b, 4);
      }
    }
    // 핑거스타일 멜로디
    const mel = [
      [0.3, 523.25, 0.35], [0.6, 659.25, 0.3], [0.9, 783.99, 0.35],
      [2.7, 587.33, 0.35], [3.0, 783.99, 0.3], [3.3, 659.25, 0.35],
      [5.1, 659.25, 0.35], [5.4, 880.0, 0.3], [5.7, 783.99, 0.35],
      [7.5, 698.46, 0.35], [7.8, 659.25, 0.3], [8.1, 523.25, 0.4],
    ];
    for (const [time, f, amp] of mel) pluck(t, { t: time, f, dur: 0.9, amp, damping: 0.995, seed: 680 + time });
    // 거리 소음과 발소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.08, type: 'bandpass', f: 520, q: 0.8, attack: 0.9, release: 0.9, seed: 641, tremolo: 0.5, tremoloRate: 3.1, shape: swells([[2.4, 1.8, 0.8], [6.6, 2.0, 1.0]], 0.8) });
    for (const time of [0.4, 1.2, 2.7, 3.5, 4.4, 6.0, 6.8, 8.3, 9.1]) {
      thump(t, { t: time, f: 140, f1: 88, dur: 0.1, amp: 0.055, decay: 28, click: 0.35, clickF: 1200, seed: 642 + time });
    }
    bell(t, { t: 5.2, f: 3100, amp: 0.035, decay: 20, dur: 0.25, partials: [[1, 1], [1.8, 0.4]] });
    bell(t, { t: 8.1, f: 2850, amp: 0.03, decay: 20, dur: 0.2, partials: [[1, 1], [1.8, 0.4]] });
  },
};

const META = {
  'east-asia-01': 10,
  'east-asia-02': 10,
  'east-asia-03': 10,
  'east-asia-04': 10,
  'east-asia-05': 10,
  'southeast-south-asia-01': 10,
  'southeast-south-asia-02': 10,
  'southeast-south-asia-03': 10,
  'southeast-south-asia-04': 10,
  'southeast-south-asia-05': 10,
  'europe-01': 10,
  'europe-02': 10,
  'europe-03': 10,
  'europe-04': 10,
  'europe-05': 10,
  'africa-01': 10,
  'africa-02': 10,
  'africa-03': 10,
  'africa-04': 10,
  'africa-05': 10,
  'americas-01': 10,
  'americas-02': 10,
  'americas-03': 10,
  'americas-04': 10,
  'americas-05': 10,
  'oceania-01': 10,
  'oceania-02': 10,
  'oceania-03': 10,
  'oceania-04': 10,
  'oceania-05': 10,
};

function finalize(track) {
  const { data, n } = track;
  // 50ms 페이드 인/아웃
  const fade = Math.floor(FADE_SEC * SR);
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    data[i] *= g;
    data[n - 1 - i] *= g;
  }
  // 피크 -3dBFS 정규화
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.abs(data[i]);
    if (v > peak) peak = v;
  }
  if (peak <= 0) throw new Error('empty track');
  // 먼저 피크를 1.0 기준으로 맞춘다.
  let gain = 1 / peak;
  for (let i = 0; i < n; i++) data[i] *= gain;

  // 컨텐츠 간 음량 차이를 줄이기 위해, 조용한 클립에는 부드러운 리미터(tanh)를 살짝 건다.
  // (목표 RMS 약 -19.5 dBFS, 피크는 마지막에 다시 -3dBFS로 정규화)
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

  // 최종 피크 -3dBFS 정규화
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
  // 파형 피크 120개 (클립 피크 기준 상대값 0..255)
  const peaks = new Uint8Array(PEAK_COUNT);
  let maxPeak = 0;
  for (let b = 0; b < PEAK_COUNT; b++) {
    const from = Math.floor((b * n) / PEAK_COUNT);
    const to = Math.max(from + 1, Math.floor(((b + 1) * n) / PEAK_COUNT));
    let m = 0;
    for (let i = from; i < to && i < n; i++) {
      const v = Math.abs(data[i]);
      if (v > m) m = v;
    }
    peaks[b] = Math.round((m / TARGET_PEAK) * 255);
    if (m > maxPeak) maxPeak = m;
  }
  return { peaks, rms, peak: TARGET_PEAK, maxPeak };
}

function writeWav(path, data) {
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
    let v = Math.max(-1, Math.min(1, data[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  writeFileSync(path, buf);
}

const waveformEntries = {};
const ids = Object.keys(scenes);
if (ids.length !== 30) throw new Error(`scene count must be 30, got ${ids.length}`);

for (const id of ids) {
  const track = new Track(META[id]);
  scenes[id](track);
  const { peaks, rms } = finalize(track);
  const wavPath = join(tmp, `${id}.wav`);
  const oggPath = join(OUT_DIR, `${id}.ogg`);
  writeWav(wavPath, track.data);
  const result = spawnSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-i', wavPath, '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'off', '-ac', '1', '-application', 'audio', '-compression_level', '10', '-map_metadata', '-1', oggPath],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) throw new Error(`ffmpeg failed for ${id}: ${result.stderr}`);
  const size = statSync(oggPath).size;
  waveformEntries[id] = Buffer.from(peaks).toString('base64');
  console.log(
    `${id.padEnd(26)} ${String(size).padStart(6)}B  rms ${(20 * Math.log10(rms)).toFixed(1).padStart(6)} dBFS  peaks ${peaks.length}`,
  );
}

const ts = `// 자동 생성 파일 — scripts/generate-audio.mjs 가 만듭니다. 직접 고치지 마세요.
// 각 값은 10초 클립의 피크 120개(클립 피크 기준 0~255)를 base64로 담은 것입니다.

export const WAVEFORM_PEAK_COUNT = ${PEAK_COUNT};

export const WAVEFORMS: Record<string, string> = {
${ids.map((id) => `  '${id}': '${waveformEntries[id]}',`).join('\n')}
};
`;
writeFileSync(WAVEFORM_FILE, ts, 'utf8');
rmSync(tmp, { recursive: true, force: true });
console.log(`\nDone: ${ids.length} clips → ${OUT_DIR}`);
