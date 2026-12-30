#!/usr/bin/env node
/**
 * Phase 5 테마 소리 팩 4종(바다 12 · 숲과 새 12 · 도시의 하루 12 · 축제와 음악 12)의
 * 개발용 합성 예시 음원 48개를 만들어 public/audio/stamps/theme-*.ogg 로 저장하고
 * 파형 피크를 src/data/theme-waveforms.ts 에 기록한다. (모두 실제 현장음 아님, CC0-1.0)
 *
 * 실행: npm run audio:generate:themes  (ffmpeg libopus 필요)
 */
import { join, resolve } from 'node:path';
import {
  Track,
  SR,
  TWO_PI,
  tone,
  noiseBand,
  bell,
  thump,
  chirp,
  pluck,
  drop,
  mulberry32,
  renderClips,
} from './lib/synth.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = join(ROOT, 'public', 'audio', 'stamps');
const WAVEFORM_FILE = join(ROOT, 'src', 'data', 'theme-waveforms.ts');

// ── 장면 조립 도우미 ────────────────────────────────────────
function oceanSurf(t, center, width, gain, opts = {}) {
  const startLow = Math.max(0, center - width);
  noiseBand(t, {
    t: startLow,
    dur: width * 2.1,
    amp: (opts.amp ?? 0.34) * gain,
    type: 'lowpass',
    f: opts.f ?? 470,
    f1: opts.f1 ?? 360,
    q: 0.7,
    attack: width * 0.7,
    release: width * 0.9,
    seed: (opts.seed ?? 700) + Math.round(center * 10),
    shape: (u) => 0.25 + 0.75 * Math.pow(Math.sin(Math.PI * u), 1.5),
  });
  if (opts.fizz !== false) {
    const startHi = Math.max(0, center - width * 0.1);
    noiseBand(t, {
      t: startHi,
      dur: width * 1.2,
      amp: (opts.fizzAmp ?? 0.085) * gain,
      type: 'highpass',
      f: opts.fizzF ?? 3300,
      q: 0.7,
      attack: width * 0.25,
      release: width * 0.7,
      seed: (opts.seed ?? 700) + 50 + Math.round(center * 10),
      shape: (u) => Math.pow(Math.sin(Math.PI * u), 2.2),
    });
  }
}

function gulls(t, times, amp = 0.05, base = 2500) {
  for (const time of times) {
    chirp(t, { t: time, f: base, f1: base * 0.68, dur: 0.32, amp });
    chirp(t, { t: time + 0.3, f: base * 0.94, f1: base * 0.66, dur: 0.2, amp: amp * 0.7 });
  }
}

function randomDrops(t, seed, count, o = {}) {
  const rand = mulberry32(seed);
  const fMin = o.fMin ?? 600;
  const fMax = o.fMax ?? 1400;
  const ampMin = o.ampMin ?? 0.04;
  const ampMax = o.ampMax ?? 0.09;
  const from = o.from ?? 0.3;
  const to = o.to ?? 9.7;
  const dur = o.dur ?? 0.04;
  for (let i = 0; i < count; i++) {
    const f = fMin + rand() * (fMax - fMin);
    drop(t, { t: from + rand() * (to - from), f, f1: f * (1.25 + rand() * 0.35), dur, amp: ampMin + rand() * (ampMax - ampMin) });
  }
}

function tock(t, time, f, amp) {
  tone(t, { t: time, dur: 0.15, f, amp, wave: 'sine', decay: 26, attack: 0.002, release: 0.04 });
  tone(t, { t: time, dur: 0.08, f: f * 2.02, amp: amp * 0.3, wave: 'sine', decay: 34 });
}

const scenes = {
  // ══ 바다 소리 12 ═══════════════════════════════════════════
  'theme-ocean-01': (t) => {
    // 잔잔한 아침 바다
    oceanSurf(t, 1.4, 1.5, 0.8, { seed: 701 });
    oceanSurf(t, 4.6, 1.6, 0.95, { seed: 702 });
    oceanSurf(t, 7.9, 1.6, 0.85, { seed: 703 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.12, type: 'lowpass', f: 180, q: 0.7, attack: 1.2, release: 1.2, seed: 704 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.055, type: 'bandpass', f: 800, q: 0.6, attack: 1.2, release: 1.2, seed: 705, shape: (u) => 0.6 + 0.4 * Math.sin(TWO_PI * 0.1 * u) });
    gulls(t, [2.2, 6.4], 0.04, 2450);
    randomDrops(t, 706, 18, { fMin: 900, fMax: 1500, ampMin: 0.02, ampMax: 0.04 });
  },
  'theme-ocean-02': (t) => {
    // 큰 파도가 부서지는 해변
    oceanSurf(t, 2.1, 1.8, 1, { amp: 0.42, f: 420, f1: 300, fizzF: 2800, fizzAmp: 0.11, seed: 711 });
    oceanSurf(t, 6.3, 1.9, 1, { amp: 0.44, f: 400, f1: 290, fizzF: 2800, fizzAmp: 0.12, seed: 712 });
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.2, type: 'lowpass', f: 95, q: 0.8, attack: 1.0, release: 1.0, seed: 713, shape: swells041([[1.9, 1.5, 0.8], [6.1, 1.6, 1.0]]) });
    noiseBand(t, { t: 3.0, dur: 1.5, amp: 0.07, type: 'highpass', f: 4200, q: 0.7, attack: 0.4, release: 0.6, seed: 714, shape: (u) => Math.pow(Math.sin(Math.PI * u), 2) });
    gulls(t, [4.3, 8.5], 0.035, 2300);
  },
  'theme-ocean-03': (t) => {
    // 자갈 해변 파도
    oceanSurf(t, 1.8, 1.5, 0.9, { f: 450, f1: 330, seed: 721 });
    oceanSurf(t, 5.2, 1.6, 1, { f: 440, f1: 320, seed: 722 });
    oceanSurf(t, 8.4, 1.4, 0.85, { seed: 723 });
    // 자갈이 굴러가는 소리 (파도가 빠질 때)
    for (const [start, dur] of [[2.2, 1.3], [5.6, 1.4], [8.8, 1.2]]) {
      noiseBand(t, { t: start, dur, amp: 0.13, type: 'bandpass', f: 2100, f1: 1500, q: 0.8, attack: 0.1, release: 0.7, seed: 724 + start, shape: (u) => Math.sin(Math.PI * Math.min(1, u * 1.15)), tremolo: 0.55, tremoloRate: 14 });
    }
    noiseBand(t, { t: 0, dur: 10, amp: 0.1, type: 'lowpass', f: 200, q: 0.7, attack: 1.0, release: 1.0, seed: 729 });
  },
  'theme-ocean-04': (t) => {
    // 동굴 속 파도 메아리
    noiseBand(t, { t: 0, dur: 10, amp: 0.14, type: 'bandpass', f: 170, q: 3.2, attack: 1.0, release: 1.0, seed: 731, shape: swells041([[2.0, 1.5, 0.8], [6.2, 1.7, 1.0]]) });
    for (const [center, width, gain, seed] of [[1.6, 1.3, 1, 732], [2.75, 1.3, 0.42, 733], [3.7, 1.2, 0.2, 734], [5.8, 1.4, 1, 735], [7.0, 1.3, 0.4, 736], [8.1, 1.1, 0.18, 737]]) {
      noiseBand(t, { t: Math.max(0, center - width), dur: width * 2, amp: 0.36 * gain, type: 'lowpass', f: 380, f1: 300, q: 0.9, attack: width * 0.5, release: width * 0.9, seed, shape: (u) => 0.2 + 0.8 * Math.pow(Math.sin(Math.PI * u), 1.4) });
    }
    for (const time of [2.4, 6.5]) drop(t, { t: time, f: 520, f1: 820, dur: 0.08, amp: 0.09 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.05, type: 'highpass', f: 3500, q: 0.7, attack: 1.2, release: 1.2, seed: 738 });
  },
  'theme-ocean-05': (t) => {
    // 항구 방파제
    oceanSurf(t, 1.2, 1.2, 0.85, { seed: 741 });
    oceanSurf(t, 5.6, 1.3, 0.9, { seed: 742 });
    oceanSurf(t, 8.9, 1.0, 0.7, { seed: 743 });
    for (const time of [0.5, 2.9, 5.3, 7.7]) bell(t, { t: time, f: 880, amp: 0.07, decay: 6, dur: 0.7, partials: [[1, 1], [2.4, 0.4], [4.1, 0.2]] });
    for (const time of [3.6, 8.3]) noiseBand(t, { t: time, dur: 0.35, amp: 0.05, type: 'bandpass', f: 700, q: 6, attack: 0.08, release: 0.12, seed: 744 + time, shape: (u) => Math.sin(Math.PI * u) });
    for (const time of [1.8, 6.7]) thump(t, { t: time, f: 135, f1: 85, dur: 0.14, amp: 0.08, decay: 22, click: 0.25, clickF: 1000, seed: 745 + time });
    gulls(t, [4.4], 0.04, 2400);
  },
  'theme-ocean-06': (t) => {
    // 석호의 잔물결
    for (const [center, width, gain] of [[1.1, 1.2, 0.8], [3.6, 1.3, 0.9], [6.0, 1.2, 0.75], [8.3, 1.2, 0.9]]) {
      noiseBand(t, { t: Math.max(0, center - width * 0.5), dur: width * 1.6, amp: 0.26 * gain, type: 'lowpass', f: 560, f1: 430, q: 0.7, attack: width * 0.6, release: width * 0.8, seed: 751 + center, shape: (u) => 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * u), 1.4) });
      noiseBand(t, { t: Math.max(0, center - width * 0.1), dur: width * 1.0, amp: 0.07 * gain, type: 'highpass', f: 3800, q: 0.7, attack: width * 0.25, release: width * 0.6, seed: 752 + center, shape: (u) => Math.pow(Math.sin(Math.PI * u), 2) });
    }
    noiseBand(t, { t: 0, dur: 10, amp: 0.06, type: 'bandpass', f: 850, q: 0.6, attack: 1.2, release: 1.2, seed: 753 });
    randomDrops(t, 754, 26, { fMin: 1000, fMax: 1700, ampMin: 0.025, ampMax: 0.05 });
    chirp(t, { t: 2.6, f: 2200, f1: 2850, dur: 0.16, amp: 0.055 });
    chirp(t, { t: 2.82, f: 2300, f1: 2800, dur: 0.12, amp: 0.04 });
    chirp(t, { t: 6.9, f: 2150, f1: 2700, dur: 0.15, amp: 0.05 });
  },
  'theme-ocean-07': (t) => {
    // 빗방울이 뛰는 바다
    noiseBand(t, { t: 0, dur: 10, amp: 0.2, type: 'highpass', f: 1500, q: 0.5, attack: 0.7, release: 0.9, seed: 761, tremolo: 0.18, tremoloRate: 0.5 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.08, type: 'bandpass', f: 4200, q: 0.7, attack: 0.8, release: 0.8, seed: 762, shape: swells041([[3.0, 2.0, 0.8], [7.2, 2.0, 1.0]]) });
    oceanSurf(t, 2.6, 1.6, 0.7, { f: 330, f1: 260, fizzF: 2200, seed: 763 });
    oceanSurf(t, 6.9, 1.8, 0.8, { f: 320, f1: 250, fizzF: 2200, seed: 764 });
    randomDrops(t, 765, 70, { fMin: 1400, fMax: 3200, ampMin: 0.035, ampMax: 0.08, dur: 0.03 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.1, type: 'lowpass', f: 230, q: 0.7, attack: 1.0, release: 1.0, seed: 766 });
  },
  'theme-ocean-08': (t) => {
    // 얼음 바다의 아침
    noiseBand(t, { t: 0, dur: 10, amp: 0.3, type: 'lowpass', f: 300, f1: 400, q: 0.7, attack: 0.9, release: 1.0, seed: 771, shape: swells041([[2.5, 1.7, 0.8], [6.4, 1.9, 1.0]]) });
    noiseBand(t, { t: 0.5, dur: 9.2, amp: 0.14, type: 'bandpass', f: 520, f1: 700, q: 6, attack: 1.2, release: 1.2, seed: 772, shape: swells041([[2.2, 1.1, 0.8], [5.6, 1.4, 1.0], [8.4, 1.0, 0.7]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.05, type: 'highpass', f: 4500, q: 0.7, seed: 773, tremolo: 0.7, tremoloRate: 0.8, shape: swells041([[2.5, 1.4, 0.8], [6.5, 1.5, 0.9]]) });
    // 얼음이 갈라지는 맑은 소리
    for (const [time, f] of [[1.3, 3200], [4.0, 2600], [5.2, 3400], [8.1, 2900]]) {
      bell(t, { t: time, f, amp: 0.045, decay: 18, dur: 0.4, partials: [[1, 1], [2.3, 0.35], [3.7, 0.2]] });
      thump(t, { t: time + 0.05, f: 190, f1: 120, dur: 0.08, amp: 0.06, decay: 30, click: 0.3, clickF: 2400, seed: 774 + time });
    }
    oceanSurf(t, 4.8, 1.4, 0.6, { f: 300, f1: 230, fizzF: 2600, seed: 775 });
  },
  'theme-ocean-09': (t) => {
    // 멀리 지나가는 화물선
    tone(t, { t: 0.4, dur: 9.0, f: 50, f1: 54, amp: 0.16, wave: 'saw', attack: 2.2, release: 2.0, vibrato: 0.01, vibratoRate: 3 });
    noiseBand(t, { t: 0.4, dur: 9.0, amp: 0.24, type: 'lowpass', f: 130, f1: 110, q: 0.8, attack: 2.0, release: 2.0, seed: 781, shape: swells041([[4.8, 2.6, 1.0]]) });
    tuneHorn(t, 2.6, 1.5, 0.1, [116.5, 155.6]);
    oceanSurf(t, 1.6, 1.4, 0.7, { seed: 782 });
    oceanSurf(t, 7.6, 1.5, 0.75, { seed: 783 });
    for (const time of [2.0, 3.3, 4.6, 6.2]) noiseBand(t, { t: time, dur: 0.5, amp: 0.06, type: 'bandpass', f: 950, f1: 650, q: 1, attack: 0.06, release: 0.35, seed: 784 + time, shape: (u) => 1 - u });
    gulls(t, [0.9, 5.6, 8.7], 0.035, 2350);
  },
  'theme-ocean-10': (t) => {
    // 바닷바람과 갈매기
    noiseBand(t, { t: 0, dur: 10, amp: 0.34, type: 'lowpass', f: 340, f1: 540, q: 0.7, attack: 0.9, release: 1.0, seed: 791, shape: swells041([[2.6, 1.7, 0.8], [6.6, 2.0, 1.0]]) });
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.16, type: 'bandpass', f: 780, f1: 1100, q: 1.1, attack: 1.1, release: 1.1, seed: 792, shape: swells041([[2.4, 1.3, 0.8], [6.4, 1.6, 1.0]]) });
    oceanSurf(t, 1.8, 1.5, 0.8, { seed: 793 });
    oceanSurf(t, 6.4, 1.6, 0.85, { seed: 794 });
    gulls(t, [0.8, 3.4, 5.0, 8.1], 0.065, 2600);
  },
  'theme-ocean-11': (t) => {
    // 밤바다 등대
    oceanSurf(t, 1.5, 1.6, 0.8, { amp: 0.28, f: 420, f1: 320, fizzAmp: 0.05, seed: 801 });
    oceanSurf(t, 5.4, 1.7, 0.85, { amp: 0.3, f: 410, f1: 310, fizzAmp: 0.05, seed: 802 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.14, type: 'lowpass', f: 170, q: 0.7, attack: 1.0, release: 1.0, seed: 803 });
    tuneHorn(t, 1.2, 1.7, 0.1, [110, 146.8], { attack: 0.12, release: 0.4 });
    tuneHorn(t, 6.6, 1.4, 0.075, [110, 146.8], { attack: 0.14, release: 0.4 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.03, type: 'bandpass', f: 3200, q: 6, seed: 804, tremolo: 0.7, tremoloRate: 0.25 });
    randomDrops(t, 805, 10, { fMin: 800, fMax: 1300, ampMin: 0.025, ampMax: 0.04 });
  },
  'theme-ocean-12': (t) => {
    // 산호초 물속 소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.22, type: 'lowpass', f: 300, f1: 420, q: 0.8, attack: 1.0, release: 1.0, seed: 811, shape: swells041([[2.4, 1.9, 0.8], [6.6, 2.1, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.08, type: 'bandpass', f: 540, q: 0.7, attack: 1.0, release: 1.0, seed: 812, shape: swells041([[3.2, 1.8, 0.7], [7.4, 1.8, 0.9]]) });
    // 물속에서 들리는 둔탁한 방울과 딱딱거림
    const rand = mulberry32(813);
    for (let i = 0; i < 34; i++) {
      const f = 260 + rand() * 360;
      drop(t, { t: 0.4 + rand() * 9.0, f, f1: f * (1.3 + rand() * 0.3), dur: 0.05 + rand() * 0.03, amp: 0.06 + rand() * 0.07 });
    }
    for (const [time, dur] of [[1.4, 0.8], [4.2, 1.0], [7.6, 0.9]]) {
      noiseBand(t, { t: time, dur, amp: 0.05, type: 'highpass', f: 3600, q: 0.8, attack: 0.1, release: 0.3, seed: 814 + time, tremolo: 0.8, tremoloRate: 28 });
    }
    tone(t, { t: 0.5, dur: 9.0, f: 68, f1: 74, amp: 0.07, wave: 'soft', attack: 1.5, release: 1.5, vibrato: 0.02, vibratoRate: 1.8 });
  },

  // ══ 숲과 새 12 ════════════════════════════════════════════
  'theme-forest-01': (t) => {
    // 아침 숲 새 합창
    noiseBand(t, { t: 0, dur: 10, amp: 0.16, type: 'lowpass', f: 350, q: 0.7, attack: 1.0, release: 1.0, seed: 901, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.1 * u) });
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.06, type: 'bandpass', f: 2700, q: 0.9, attack: 1.0, release: 1.0, seed: 902, tremolo: 0.5, tremoloRate: 0.7 });
    const voices = [
      [0.5, 2350, 0.085], [0.9, 2600, 0.07], [1.5, 2100, 0.08], [2.1, 2900, 0.055], [2.8, 2400, 0.075],
      [3.6, 2250, 0.07], [4.4, 2700, 0.06], [5.2, 2450, 0.08], [6.0, 2050, 0.07], [6.9, 3000, 0.05],
      [7.6, 2350, 0.075], [8.4, 2650, 0.06], [9.0, 2500, 0.07],
    ];
    for (const [time, base, amp] of voices) {
      for (let k = 0; k < 3; k++) {
        chirp(t, { t: time + k * 0.1, f: base + k * 70, f1: base * 1.38 + k * 50, dur: 0.1, amp: amp - k * 0.012, trill: k === 2 ? 0.5 : 0, trillRate: 36 });
      }
    }
    for (const [time, f] of [[1.9, 440], [4.9, 410], [8.0, 450]]) {
      tone(t, { t: time, dur: 0.28, f, f1: f * 0.93, amp: 0.09, wave: 'soft', attack: 0.05, release: 0.1 });
      tone(t, { t: time + 0.38, dur: 0.24, f: f * 0.96, f1: f * 0.9, amp: 0.06, wave: 'soft', attack: 0.05, release: 0.1 });
    }
  },
  'theme-forest-02': (t) => {
    // 딱따구리 숲
    noiseBand(t, { t: 0, dur: 10, amp: 0.2, type: 'lowpass', f: 380, f1: 470, q: 0.7, attack: 1.0, release: 1.0, seed: 911, shape: swells041([[2.6, 1.7, 0.8], [6.8, 1.9, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'bandpass', f: 2900, q: 0.9, seed: 912, tremolo: 0.55, tremoloRate: 0.8, shape: swells041([[2.4, 1.3, 0.8], [6.8, 1.4, 0.9]]) });
    const peck = (base, count, gap, amp) => {
      for (let k = 0; k < count; k++) {
        const time = base + k * gap;
        bell(t, { t: time, f: 760, amp: amp * (k === count - 1 ? 0.6 : 1), decay: 48, dur: 0.07, partials: [[1, 1], [1.72, 0.3]] });
        thump(t, { t: time, f: 225, f1: 165, dur: 0.05, amp: amp * 0.9, decay: 42, click: 0.3, clickF: 2300, seed: 913 + k });
      }
    };
    peck(1.1, 5, 0.07, 0.085);
    peck(3.4, 4, 0.075, 0.07);
    peck(6.2, 6, 0.07, 0.08);
    peck(8.5, 3, 0.08, 0.06);
    for (const time of [2.3, 5.2, 7.8]) chirp(t, { t: time, f: 2650, f1: 3200, dur: 0.14, amp: 0.045 });
  },
  'theme-forest-03': (t) => {
    // 빗소리 숲
    noiseBand(t, { t: 0, dur: 10, amp: 0.21, type: 'highpass', f: 1600, q: 0.5, attack: 0.7, release: 0.9, seed: 921, tremolo: 0.16, tremoloRate: 0.55 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.12, type: 'lowpass', f: 300, q: 0.6, attack: 0.9, release: 1.0, seed: 922 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.09, type: 'bandpass', f: 2500, q: 0.8, seed: 923, shape: swells041([[3.0, 2.0, 0.8], [7.4, 2.0, 1.0]]) });
    randomDrops(t, 924, 95, { fMin: 1100, fMax: 2800, ampMin: 0.04, ampMax: 0.085, dur: 0.028 });
    for (const [time, f] of [[1.2, 700], [3.8, 620], [6.1, 760], [8.7, 660]]) {
      drop(t, { t: time, f, f1: f * 2, dur: 0.07, amp: 0.14 });
      drop(t, { t: time + 0.12, f: f * 0.9, f1: f * 1.8, dur: 0.05, amp: 0.05 });
    }
  },
  'theme-forest-04': (t) => {
    // 숲속 개울
    noiseBand(t, { t: 0, dur: 10, amp: 0.24, type: 'bandpass', f: 1250, f1: 1650, q: 0.9, attack: 1.0, release: 1.0, seed: 931, tremolo: 0.25, tremoloRate: 1.3 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.1, type: 'bandpass', f: 2300, q: 1.1, attack: 0.9, release: 0.9, seed: 932, shape: (u) => 0.6 + 0.4 * Math.sin(TWO_PI * 0.8 * u) });
    randomDrops(t, 933, 48, { fMin: 520, fMax: 1150, ampMin: 0.045, ampMax: 0.1, dur: 0.035 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.12, type: 'lowpass', f: 320, q: 0.7, attack: 1.2, release: 1.2, seed: 934 });
    for (const [time, base] of [[1.6, 2500], [4.5, 2300], [7.9, 2750]]) {
      chirp(t, { t: time, f: base, f1: base * 1.32, dur: 0.13, amp: 0.045 });
      chirp(t, { t: time + 0.16, f: base * 1.04, f1: base * 1.3, dur: 0.1, amp: 0.035 });
    }
  },
  'theme-forest-05': (t) => {
    // 밤 숲의 부엉이
    noiseBand(t, { t: 0, dur: 10, amp: 0.13, type: 'lowpass', f: 300, q: 0.7, attack: 1.2, release: 1.2, seed: 941 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.045, type: 'bandpass', f: 4400, q: 8, seed: 942, tremolo: 1, tremoloRate: 41 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.036, type: 'bandpass', f: 5100, q: 9, seed: 943, tremolo: 1, tremoloRate: 36, tremoloPhase: 1 });
    const hoot = (time, f, amp) => {
      tone(t, { t: time, dur: 0.4, f, f1: f * 0.94, amp, wave: 'soft', attack: 0.06, release: 0.16, vibrato: 0.01, vibratoRate: 5 });
      tone(t, { t: time + 0.42, dur: 0.28, f: f * 0.96, f1: f * 0.9, amp: amp * 0.62, wave: 'soft', attack: 0.05, release: 0.12 });
      tone(t, { t: time + 0.95, dur: 0.42, f: f * 0.98, f1: f * 0.92, amp: amp * 0.85, wave: 'soft', attack: 0.06, release: 0.16, vibrato: 0.01, vibratoRate: 5 });
    };
    hoot(0.7, 310, 0.12);
    hoot(4.7, 290, 0.11);
    hoot(7.7, 320, 0.09);
    noiseBand(t, { t: 3.2, dur: 0.9, amp: 0.04, type: 'bandpass', f: 2400, q: 0.8, attack: 0.2, release: 0.4, seed: 944 });
  },
  'theme-forest-06': (t) => {
    // 여름 숲 매미
    noiseBand(t, { t: 0, dur: 10, amp: 0.1, type: 'bandpass', f: 4900, q: 8, attack: 1.2, release: 1.0, seed: 951, tremolo: 0.95, tremoloRate: 46, shape: swells041([[2.2, 1.4, 0.8], [4.8, 1.2, 0.5], [7.8, 1.5, 1.0]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'bandpass', f: 5600, q: 9, attack: 1.4, release: 1.0, seed: 952, tremolo: 0.95, tremoloRate: 39, tremoloPhase: 1, shape: swells041([[2.6, 1.3, 0.8], [7.2, 1.5, 0.9]], 1.0) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.17, type: 'lowpass', f: 360, q: 0.7, attack: 1.0, release: 1.0, seed: 953, shape: swells041([[2.4, 1.8, 0.8], [7.4, 1.9, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.06, type: 'bandpass', f: 3000, q: 0.9, seed: 954, tremolo: 0.5, tremoloRate: 0.8 });
    chirp(t, { t: 3.8, f: 2300, f1: 1900, dur: 0.2, amp: 0.045 });
    chirp(t, { t: 6.3, f: 2500, f1: 2050, dur: 0.18, amp: 0.04 });
  },
  'theme-forest-07': (t) => {
    // 바람 부는 잣나무 숲
    noiseBand(t, { t: 0, dur: 10, amp: 0.34, type: 'lowpass', f: 360, f1: 600, q: 0.7, attack: 1.0, release: 1.0, seed: 961, shape: swells041([[2.4, 1.7, 0.8], [6.2, 1.9, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.13, type: 'bandpass', f: 980, f1: 800, q: 1.2, attack: 1.0, release: 1.0, seed: 962, shape: swells041([[2.4, 1.4, 0.8], [6.2, 1.5, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.06, type: 'highpass', f: 3400, q: 0.7, seed: 963, tremolo: 0.65, tremoloRate: 1.2, shape: swells041([[2.3, 1.3, 0.8], [6.2, 1.4, 0.9]]) });
    for (const time of [3.3, 8.0]) noiseBand(t, { t: time, dur: 0.5, amp: 0.05, type: 'bandpass', f: 690, q: 6, attack: 0.08, release: 0.15, seed: 964 + time, shape: (u) => Math.sin(Math.PI * u) });
    for (const [time, f] of [[1.5, 420], [5.0, 400], [8.7, 430]]) {
      tone(t, { t: time, dur: 0.32, f, f1: f * 0.92, amp: 0.055, wave: 'soft', attack: 0.06, release: 0.12 });
      tone(t, { t: time + 0.42, dur: 0.28, f: f * 0.95, f1: f * 0.89, amp: 0.04, wave: 'soft', attack: 0.06, release: 0.12 });
    }
  },
  'theme-forest-08': (t) => {
    // 뻐꾸기 소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.18, type: 'lowpass', f: 360, q: 0.7, attack: 1.0, release: 1.0, seed: 971, shape: swells041([[2.8, 1.8, 0.8], [6.8, 1.9, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'bandpass', f: 2800, q: 0.9, seed: 972, tremolo: 0.55, tremoloRate: 0.8, shape: swells041([[2.6, 1.4, 0.8], [6.8, 1.4, 0.9]]) });
    const cuckoo = (time) => {
      tone(t, { t: time, dur: 0.24, f: 698, amp: 0.11, wave: 'soft', attack: 0.02, release: 0.05 });
      tone(t, { t: time + 0.28, dur: 0.3, f: 587, amp: 0.1, wave: 'soft', attack: 0.02, release: 0.06 });
    };
    for (const time of [0.9, 2.2, 3.5, 5.3, 6.6, 7.9, 8.9]) cuckoo(time);
    // 종달새 같은 가벼운 지저귐
    for (const [time, base] of [[4.4, 2200], [1.6, 2400]]) {
      for (let k = 0; k < 4; k++) chirp(t, { t: time + k * 0.09, f: base + k * 90, f1: base * 1.3 + k * 40, dur: 0.085, amp: 0.05 - k * 0.005 });
    }
  },
  'theme-forest-09': (t) => {
    // 대숲 빗소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.2, type: 'highpass', f: 1700, q: 0.5, attack: 0.7, release: 0.9, seed: 981, tremolo: 0.16, tremoloRate: 0.6 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.16, type: 'bandpass', f: 3100, q: 0.8, seed: 982, shape: swells041([[2.6, 1.2, 0.9], [6.8, 1.3, 1.0]]) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.11, type: 'lowpass', f: 330, q: 0.6, attack: 0.9, release: 1.0, seed: 983 });
    for (const [time, f, a] of [[1.4, 250, 0.17], [3.2, 280, 0.13], [5.5, 238, 0.18], [7.6, 268, 0.14], [8.9, 250, 0.11]]) {
      tock(t, time, f, a);
    }
    randomDrops(t, 984, 55, { fMin: 1400, fMax: 3000, ampMin: 0.03, ampMax: 0.065, dur: 0.024 });
  },
  'theme-forest-10': (t) => {
    // 안개 낀 새벽 숲
    noiseBand(t, { t: 0, dur: 10, amp: 0.2, type: 'lowpass', f: 320, f1: 380, q: 0.7, attack: 1.4, release: 1.4, seed: 991 });
    noiseBand(t, { t: 1.2, dur: 8.4, amp: 0.08, type: 'bandpass', f: 1200, q: 0.8, attack: 1.2, release: 1.2, seed: 992, tremolo: 0.25, tremoloRate: 0.6 });
    randomDrops(t, 993, 16, { fMin: 600, fMax: 1100, ampMin: 0.025, ampMax: 0.045, from: 1.0, to: 9.2 });
    chirp(t, { t: 1.9, f: 2300, f1: 2750, dur: 0.22, amp: 0.06, vibrato: 0.012, vibratoRate: 6 });
    chirp(t, { t: 6.1, f: 2200, f1: 2700, dur: 0.2, amp: 0.05, vibrato: 0.012, vibratoRate: 6 });
    for (const time of [3.5, 7.8]) noiseBand(t, { t: time, dur: 0.45, amp: 0.04, type: 'bandpass', f: 650, q: 6, attack: 0.08, release: 0.15, seed: 994 + time, shape: (u) => Math.sin(Math.PI * u) });
  },
  'theme-forest-11': (t) => {
    // 숲속 새와 물방울
    noiseBand(t, { t: 0, dur: 10, amp: 0.13, type: 'lowpass', f: 340, q: 0.7, attack: 1.2, release: 1.2, seed: 1001 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.09, type: 'bandpass', f: 4200, q: 8, seed: 1002, tremolo: 0.95, tremoloRate: 44, shape: swells041([[2.8, 1.3, 0.7], [7.0, 1.4, 0.9]], 1.0) });
    randomDrops(t, 1003, 26, { fMin: 700, fMax: 1500, ampMin: 0.06, ampMax: 0.12, dur: 0.05 });
    for (const [time, f] of [[1.3, 640], [2.7, 760], [4.8, 600], [6.4, 700], [8.5, 680]]) {
      drop(t, { t: time, f, f1: f * 1.9, dur: 0.07, amp: 0.13 });
      drop(t, { t: time + 0.14, f: f * 0.9, f1: f * 1.7, dur: 0.05, amp: 0.05 });
    }
    for (const [time, base] of [[0.8, 2500], [3.6, 2300], [6.0, 2700], [8.0, 2400]]) {
      chirp(t, { t: time, f: base, f1: base * 1.35, dur: 0.13, amp: 0.06 });
      chirp(t, { t: time + 0.18, f: base * 1.03, f1: base * 1.28, dur: 0.1, amp: 0.045 });
    }
  },
  'theme-forest-12': (t) => {
    // 가을 낙엽 길
    noiseBand(t, { t: 0, dur: 10, amp: 0.18, type: 'lowpass', f: 360, f1: 430, q: 0.7, attack: 1.0, release: 1.0, seed: 1011, shape: swells041([[2.6, 1.7, 0.8], [6.8, 1.9, 1.0]]) });
    // 낙엽을 밟는 바스락 발소리
    for (const time of [0.8, 1.5, 2.2, 3.0, 4.1, 4.8, 5.5, 6.5, 7.2, 7.9, 8.9]) {
      noiseBand(t, { t: time, dur: 0.2, amp: 0.15, type: 'bandpass', f: 2600, f1: 1900, q: 0.8, attack: 0.02, release: 0.1, seed: 1012 + time, shape: (u) => Math.pow(1 - u, 1.3), tremolo: 0.5, tremoloRate: 24 });
      thump(t, { t: time, f: 132, f1: 84, dur: 0.1, amp: 0.08, decay: 28, click: 0.2, clickF: 1300, seed: 1013 + time });
    }
    noiseBand(t, { t: 0, dur: 10, amp: 0.09, type: 'bandpass', f: 3000, q: 0.9, seed: 1014, tremolo: 0.5, tremoloRate: 1.0, shape: swells041([[2.4, 1.4, 0.8], [6.8, 1.5, 0.9]]) });
    chirp(t, { t: 5.1, f: 2500, f1: 2900, dur: 0.16, amp: 0.04 });
  },

  // ══ 도시의 하루 12 ═════════════════════════════════════════
  'theme-city-01': (t) => {
    // 새벽 자전거 골목
    noiseBand(t, { t: 0, dur: 10, amp: 0.13, type: 'lowpass', f: 500, q: 0.6, attack: 0.8, release: 0.8, seed: 1101, tremolo: 0.2, tremoloRate: 0.4 });
    noiseBand(t, { t: 1.0, dur: 8.4, amp: 0.07, type: 'bandpass', f: 320, q: 1.1, attack: 0.9, release: 0.9, seed: 1102, shape: swells041([[1.8, 0.9, 0.8], [4.4, 1.0, 0.6], [7.6, 1.1, 0.9]], 1.0) });
    // 자전거 톱니와 벨
    for (let time = 1.3; time < 4.2; time += 0.058) noiseBand(t, { t: time, dur: 0.007, amp: 0.065, type: 'bandpass', f: 3800, q: 2.2, attack: 0.0006, release: 0.004, seed: 1103 + time });
    for (const time of [0.4, 5.9]) {
      bell(t, { t: time, f: 2470, amp: 0.085, decay: 10, dur: 0.5, partials: [[1, 1], [1.02, 0.8], [2, 0.2]] });
      bell(t, { t: time + 0.14, f: 2508, amp: 0.065, decay: 11, dur: 0.45, partials: [[1, 1], [1.02, 0.8], [2, 0.2]] });
    }
    for (const [time, a] of [[1.9, 0.26], [4.9, 0.22], [7.7, 0.2]]) thump(t, { t: time, f: 150, f1: 88, dur: 0.16, amp: a, decay: 20, click: 0.35, clickF: 800, seed: 1104 + time });
    chirp(t, { t: 7.0, f: 2600, f1: 3000, dur: 0.12, amp: 0.03 });
  },
  'theme-city-02': (t) => {
    // 출근길 건널목 신호음
    noiseBand(t, { t: 0, dur: 10, amp: 0.13, type: 'lowpass', f: 480, q: 0.7, attack: 0.9, release: 0.9, seed: 1111, tremolo: 0.25, tremoloRate: 0.45 });
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.1, type: 'bandpass', f: 520, q: 0.8, attack: 1.0, release: 1.0, seed: 1112, tremolo: 0.6, tremoloRate: 4.2, shape: swells041([[2.4, 1.8, 0.8], [6.6, 2.0, 1.0]], 0.8) });
    // 보행 신호의 또박또박한 소리
    for (let k = 0; k < 17; k++) {
      const time = 0.3 + k * 0.56;
      const high = k % 2 === 0;
      tone(t, { t: time, dur: 0.16, f: high ? 1050 : 850, amp: 0.075, wave: 'soft', attack: 0.008, release: 0.05, decay: 6 });
    }
    for (const time of [0.9, 1.7, 2.4, 3.2, 5.1, 5.9, 7.4, 8.2]) thump(t, { t: time, f: 145, f1: 88, dur: 0.1, amp: 0.075, decay: 28, click: 0.4, clickF: 1300, seed: 1113 + time });
    noiseBand(t, { t: 4.0, dur: 2.6, amp: 0.09, type: 'bandpass', f: 280, q: 2, attack: 0.8, release: 0.7, seed: 1114, shape: swells041([[1.3, 1.0, 0.9]], 1.0) });
  },
  'theme-city-03': (t) => {
    // 카페 에스프레소 바
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.14, type: 'bandpass', f: 440, q: 0.8, attack: 0.8, release: 0.8, seed: 1121, tremolo: 0.55, tremoloRate: 3.5, shape: swells041([[2.6, 1.8, 0.7], [6.8, 2.0, 0.9]], 0.8) });
    // 증기 내뿜는 소리와 그라인더
    noiseBand(t, { t: 0.7, dur: 1.8, amp: 0.16, type: 'highpass', f: 2800, q: 0.7, attack: 0.08, release: 0.4, seed: 1122, shape: (u) => (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3) });
    noiseBand(t, { t: 3.4, dur: 0.8, amp: 0.12, type: 'bandpass', f: 320, q: 1.4, attack: 0.05, release: 0.2, seed: 1123, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 26 * u) });
    noiseBand(t, { t: 6.1, dur: 1.2, amp: 0.15, type: 'highpass', f: 3000, q: 0.7, attack: 0.06, release: 0.4, seed: 1124, shape: (u) => (u < 0.65 ? 1 : 1 - (u - 0.65) / 0.35) });
    for (const [time, f] of [[1.3, 2050], [2.6, 2600], [4.6, 2200], [5.3, 2900], [7.7, 1900], [8.6, 2500]]) {
      bell(t, { t: time, f, amp: 0.055, decay: 22, dur: 0.3, partials: [[1, 1], [1.62, 0.45], [2.7, 0.2]] });
    }
    for (const time of [2.1, 5.8, 8.9]) thump(t, { t: time, f: 160, f1: 95, dur: 0.1, amp: 0.06, decay: 28, click: 0.4, clickF: 1500, seed: 1125 + time });
  },
  'theme-city-04': (t) => {
    // 지하철 개찰구
    noiseBand(t, { t: 0, dur: 10, amp: 0.2, type: 'lowpass', f: 190, q: 0.8, attack: 1.0, release: 1.0, seed: 1131, shape: swells041([[3.2, 1.8, 0.8], [7.2, 1.9, 1.0]]) });
    noiseBand(t, { t: 0.5, dur: 9.0, amp: 0.06, type: 'bandpass', f: 650, q: 1.4, attack: 1.0, release: 1.0, seed: 1132, tremolo: 0.5, tremoloRate: 4.8 });
    for (const time of [0.6, 1.7, 2.5, 4.2, 5.3, 6.9, 8.1]) {
      bell(t, { t: time, f: 1570, amp: 0.06, decay: 20, dur: 0.2, partials: [[1, 1], [2, 0.35]] });
      thump(t, { t: time + 0.09, f: 200, f1: 120, dur: 0.07, amp: 0.07, decay: 34, click: 0.5, clickF: 1600, seed: 1133 + time });
    }
    for (const time of [1.1, 2.0, 3.5, 4.7, 5.9, 7.5, 8.6]) thump(t, { t: time, f: 145, f1: 86, dur: 0.1, amp: 0.06, decay: 28, click: 0.4, clickF: 1300, seed: 1134 + time });
    for (let k = 5; k < 8; k++) thump(t, { t: 5.6 + k * 0.38, f: 84, f1: 50, dur: 0.17, amp: 0.09, decay: 17, click: 0.3, clickF: 1000, seed: 1135 + k });
  },
  'theme-city-05': (t) => {
    // 아침 재래시장
    noiseBand(t, { t: 0, dur: 10, amp: 0.18, type: 'bandpass', f: 430, q: 0.8, attack: 0.8, release: 0.8, seed: 1141, tremolo: 0.55, tremoloRate: 3.2, shape: swells041([[2.2, 1.8, 0.8], [6.6, 2.0, 1.0]], 0.8) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.09, type: 'bandpass', f: 820, q: 1, attack: 0.8, release: 0.8, seed: 1142, tremolo: 0.5, tremoloRate: 4.6, shape: swells041([[3.8, 1.6, 0.7], [8.0, 1.6, 0.9]], 0.8) });
    noiseBand(t, { t: 0.5, dur: 8.8, amp: 0.09, type: 'bandpass', f: 270, q: 2, attack: 0.9, release: 0.9, seed: 1143, shape: swells041([[1.4, 0.9, 0.7], [5.0, 1.0, 0.9], [8.2, 0.9, 0.7]], 1.0) });
    for (const [time, a] of [[0.9, 0.27], [2.4, 0.22], [4.4, 0.25], [6.2, 0.23], [8.5, 0.2]]) thump(t, { t: time, f: 104, f1: 62, dur: 0.2, amp: a, decay: 18, click: 0.35, clickF: 800, seed: 1144 + time });
    for (const [time, f] of [[1.6, 1500], [3.1, 1420], [5.4, 1550], [7.4, 1460], [9.1, 1500]]) bell(t, { t: time, f, amp: 0.055, decay: 14, dur: 0.4, partials: [[1, 1], [2.3, 0.35], [3.8, 0.15]] });
    randomDrops(t, 1145, 24, { fMin: 700, fMax: 1400, ampMin: 0.03, ampMax: 0.06 });
  },
  'theme-city-06': (t) => {
    // 공원 분수대
    noiseBand(t, { t: 0, dur: 10, amp: 0.16, type: 'bandpass', f: 1500, f1: 1900, q: 0.8, attack: 0.9, release: 0.9, seed: 1151, tremolo: 0.3, tremoloRate: 2.2, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.12 * u) });
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'highpass', f: 4200, q: 0.7, seed: 1152, tremolo: 0.6, tremoloRate: 6.5 });
    randomDrops(t, 1153, 70, { fMin: 1200, fMax: 2800, ampMin: 0.03, ampMax: 0.07, dur: 0.025 });
    tone(t, { t: 0.3, dur: 9.4, f: 112, f1: 108, amp: 0.06, wave: 'soft', attack: 1.0, release: 1.0, vibrato: 0.01, vibratoRate: 2.4 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.1, type: 'lowpass', f: 320, q: 0.7, attack: 1.2, release: 1.2, seed: 1154 });
    for (const [time, base] of [[2.0, 2500], [5.2, 2350], [8.1, 2650]]) {
      chirp(t, { t: time, f: base, f1: base * 1.3, dur: 0.13, amp: 0.045 });
      chirp(t, { t: time + 0.17, f: base * 1.03, f1: base * 1.26, dur: 0.1, amp: 0.035 });
    }
    for (const time of [1.5, 3.3, 6.7, 8.9]) thump(t, { t: time, f: 140, f1: 85, dur: 0.1, amp: 0.045, decay: 28, click: 0.3, clickF: 1200, seed: 1155 + time });
  },
  'theme-city-07': (t) => {
    // 도서관 책 넘기는 소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.045, type: 'lowpass', f: 260, q: 0.7, attack: 0.8, release: 0.8, seed: 1161 });
    for (const time of [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5]) {
      bell(t, { t: time, f: 2100, amp: 0.03, decay: 60, dur: 0.06, partials: [[1, 1], [1.8, 0.25]] });
      thump(t, { t: time, f: 320, f1: 240, dur: 0.03, amp: 0.03, decay: 60, click: 0.3, clickF: 2400, seed: 1162 + time });
    }
    for (const [time, phase] of [[1.1, 0.18], [3.1, 0.2], [5.1, 0.19], [7.2, 0.21], [8.9, 0.17]]) {
      noiseBand(t, { t: time, dur: 0.55, amp: 0.075, type: 'bandpass', f: 3400, f1: 2400, q: 0.8, attack: 0.4, release: 0.12, seed: 1163 + time, shape: (u) => Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.5)), 1.2) });
      noiseBand(t, { t: time + 0.42, dur: 0.18, amp: 0.045, type: 'bandpass', f: 2600, q: 0.9, attack: 0.02, release: 0.12, seed: 1164 + time + phase });
    }
    for (const time of [4.3, 8.2]) thump(t, { t: time, f: 170, f1: 100, dur: 0.1, amp: 0.05, decay: 26, click: 0.2, clickF: 800, seed: 1165 + time });
  },
  'theme-city-08': (t) => {
    // 오후 버스 정류장
    tone(t, { t: 0.4, dur: 9.0, f: 46, f1: 52, amp: 0.11, wave: 'saw', attack: 1.0, release: 1.2, vibrato: 0.012, vibratoRate: 3 });
    noiseBand(t, { t: 0.4, dur: 9.0, amp: 0.18, type: 'lowpass', f: 170, q: 0.8, attack: 1.0, release: 1.2, seed: 1171, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.1 * u) });
    noiseBand(t, { t: 2.8, dur: 1.6, amp: 0.11, type: 'highpass', f: 2700, q: 0.7, attack: 0.1, release: 0.9, seed: 1172, shape: (u) => 1 - 0.6 * u });
    for (const [time, f] of [[3.9, 1318.5], [4.25, 1046.5]]) bell(t, { t: time, f, amp: 0.075, decay: 10, dur: 0.45, partials: [[1, 1], [2, 0.35]] });
    for (const time of [0.8, 1.5, 2.2, 6.4, 7.1, 7.8, 8.5]) thump(t, { t: time, f: 148, f1: 88, dur: 0.1, amp: 0.065, decay: 28, click: 0.4, clickF: 1300, seed: 1173 + time });
    noiseBand(t, { t: 0.6, dur: 9.0, amp: 0.08, type: 'bandpass', f: 500, q: 0.8, attack: 0.9, release: 0.9, seed: 1174, tremolo: 0.5, tremoloRate: 3.6, shape: swells041([[2.0, 1.6, 0.7], [6.8, 1.8, 0.9]], 0.8) });
    noiseBand(t, { t: 6.0, dur: 2.0, amp: 0.07, type: 'bandpass', f: 1800, q: 0.9, attack: 0.4, release: 0.7, seed: 1175, shape: swells041([[1.0, 0.7, 0.9]], 1.0) });
  },
  'theme-city-09': (t) => {
    // 빗길 자동차 골목
    noiseBand(t, { t: 0, dur: 10, amp: 0.18, type: 'highpass', f: 1500, q: 0.5, attack: 0.8, release: 0.9, seed: 1181, tremolo: 0.16, tremoloRate: 0.5 });
    noiseBand(t, { t: 0, dur: 10, amp: 0.12, type: 'lowpass', f: 300, q: 0.6, attack: 0.9, release: 0.9, seed: 1182 });
    for (const [center, width, gain] of [[2.0, 1.3, 0.9], [5.4, 1.4, 1], [8.4, 1.2, 0.8]]) {
      noiseBand(t, { t: Math.max(0, center - width), dur: width * 2, amp: 0.24 * gain, type: 'bandpass', f: 780, f1: 1050, q: 1.0, attack: width * 0.5, release: width * 0.8, seed: 1183 + center, shape: (u) => Math.sin(Math.PI * u) });
      noiseBand(t, { t: Math.max(0, center - width * 0.3), dur: width * 1.2, amp: 0.1 * gain, type: 'bandpass', f: 1900, f1: 1400, q: 0.8, attack: width * 0.3, release: width * 0.5, seed: 1184 + center, shape: (u) => Math.pow(Math.sin(Math.PI * u), 1.6) });
    }
    for (const time of [1.4, 4.0, 6.6]) noiseBand(t, { t: time, dur: 0.4, amp: 0.11, type: 'bandpass', f: 1200, f1: 700, q: 1, attack: 0.02, release: 0.3, seed: 1185 + time, shape: (u) => (1 - u) * (1 - u) });
    tone(t, { t: 6.1, dur: 0.45, f: 420, f1: 405, amp: 0.07, wave: 'soft', attack: 0.02, release: 0.15 });
    tone(t, { t: 6.58, dur: 0.5, f: 350, f1: 340, amp: 0.06, wave: 'soft', attack: 0.02, release: 0.15 });
  },
  'theme-city-10': (t) => {
    // 저녁 골목 편의점
    tone(t, { t: 0.2, dur: 9.6, f: 118, f1: 122, amp: 0.06, wave: 'soft', attack: 0.8, release: 0.8 });
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.11, type: 'lowpass', f: 260, q: 0.8, attack: 0.8, release: 0.8, seed: 1191 });
    // 자동문 인사 멜로디
    for (const [time, f, dur] of [[1.2, 1046.5, 0.22], [1.45, 1318.5, 0.22], [1.7, 1568, 0.4], [6.4, 1046.5, 0.2], [6.63, 1318.5, 0.2], [6.86, 1568, 0.36]]) {
      bell(t, { t: time, f, amp: 0.075, decay: 8, dur, partials: [[1, 1], [2, 0.3], [3, 0.12]] });
    }
    noiseBand(t, { t: 3.0, dur: 0.8, amp: 0.07, type: 'highpass', f: 2600, q: 0.7, attack: 0.05, release: 0.3, seed: 1192 });
    for (const time of [2.4, 3.3, 4.2, 7.6, 8.5]) thump(t, { t: time, f: 150, f1: 90, dur: 0.1, amp: 0.07, decay: 28, click: 0.4, clickF: 1300, seed: 1193 + time });
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.06, type: 'bandpass', f: 520, q: 0.8, attack: 1.0, release: 1.0, seed: 1194, tremolo: 0.5, tremoloRate: 3.3, shape: swells041([[2.0, 1.6, 0.7], [7.4, 1.7, 0.9]], 0.8) });
  },
  'theme-city-11': (t) => {
    // 야시장 음식 골목
    noiseBand(t, { t: 0.3, dur: 9.3, amp: 0.3, type: 'highpass', f: 3600, q: 0.7, seed: 1201, tremolo: 0.45, tremoloRate: 7.5, shape: swells041([[2.4, 1.8, 0.8], [6.8, 2.0, 1.0]], 0.8) });
    const rand = mulberry32(1202);
    for (let i = 0; i < 46; i++) noiseBand(t, { t: 0.5 + rand() * 8.8, dur: 0.025 + rand() * 0.03, amp: 0.05 + rand() * 0.06, type: 'bandpass', f: 2200 + rand() * 1800, q: 1.4, attack: 0.001, release: 0.015, seed: 1203 + i });
    noiseBand(t, { t: 0, dur: 10, amp: 0.16, type: 'bandpass', f: 440, q: 0.8, attack: 0.8, release: 0.8, seed: 1204, tremolo: 0.55, tremoloRate: 3.4, shape: swells041([[2.6, 1.8, 0.8], [6.8, 2.0, 1.0]], 0.8) });
    const clink = (time, f, amp) => bell(t, { t: time, f, amp, decay: 20, dur: 0.3, partials: [[1, 1], [1.9, 0.35], [3.1, 0.2]] });
    for (const [time, f] of [[0.8, 1900], [1.9, 2300], [3.0, 1750], [4.3, 2200], [5.2, 1950], [6.4, 2450], [7.3, 1850], [8.2, 2100], [9.1, 2500]]) clink(time, f, 0.055);
    for (const time of [1.2, 2.8, 4.6, 6.1, 8.0]) thump(t, { t: time, f: 105, f1: 62, dur: 0.17, amp: 0.16, decay: 20, click: 0.3, clickF: 800, seed: 1205 + time });
    for (let time = 1.4; time < 4.0; time += 0.058) noiseBand(t, { t: time, dur: 0.007, amp: 0.04, type: 'bandpass', f: 3600, q: 2.2, attack: 0.0006, release: 0.004, seed: 1206 + time });
  },
  'theme-city-12': (t) => {
    // 밤 도시의 먼 소리
    noiseBand(t, { t: 0, dur: 10, amp: 0.17, type: 'lowpass', f: 220, f1: 260, q: 0.7, attack: 1.2, release: 1.2, seed: 1211, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.08 * u) });
    noiseBand(t, { t: 0.5, dur: 9.0, amp: 0.06, type: 'bandpass', f: 520, q: 0.9, attack: 1.2, release: 1.2, seed: 1212, tremolo: 0.5, tremoloRate: 2.1 });
    for (const [center, width, gain] of [[2.2, 1.4, 0.8], [5.8, 1.6, 1.0], [8.7, 1.2, 0.7]]) {
      noiseBand(t, { t: Math.max(0, center - width), dur: width * 2, amp: 0.13 * gain, type: 'bandpass', f: 560, f1: 760, q: 0.9, attack: width * 0.6, release: width * 0.8, seed: 1213 + center, shape: (u) => Math.pow(Math.sin(Math.PI * u), 1.4) });
    }
    for (let k = 0; k < 6; k++) thump(t, { t: 6.2 + k * 0.42, f: 76, f1: 46, dur: 0.2, amp: 0.07, decay: 16, click: 0.2, clickF: 500, seed: 1214 + k });
    noiseBand(t, { t: 0.8, dur: 8.8, amp: 0.045, type: 'highpass', f: 4700, q: 0.7, seed: 1215, tremolo: 0.8, tremoloRate: 28, shape: swells041([[2.6, 1.5, 0.7], [7.6, 1.5, 0.9]], 1.0) });
    tone(t, { t: 3.6, dur: 2.4, f: 440, f1: 392, amp: 0.018, wave: 'soft', attack: 0.5, release: 0.8 });
    tone(t, { t: 3.9, dur: 2.1, f: 349, f1: 311, amp: 0.015, wave: 'soft', attack: 0.5, release: 0.8 });
  },

  // ══ 축제와 음악 12 ═════════════════════════════════════════
  'theme-festival-01': (t) => {
    // 광장 북 축제
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.13, type: 'bandpass', f: 480, q: 0.8, attack: 0.9, release: 0.9, seed: 1301, tremolo: 0.55, tremoloRate: 3.6, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.1 * u) });
    const step = 0.14;
    for (let loop = 0; loop < 4; loop++) {
      const origin = 0.2 + loop * 2.4;
      for (const s of [0, 3, 6, 8, 11, 14]) thump(t, { t: origin + s * step, f: 104, f1: 62, dur: 0.24, amp: 0.32 + (s === 0 ? 0.06 : 0), decay: 13, click: 0.25, clickF: 600, seed: 1302 + loop * 20 + s });
      for (const s of [1, 2, 4, 5, 7, 9, 10, 12, 13, 15]) {
        tone(t, { t: origin + s * step, dur: 0.16, f: 210, f1: 176, amp: 0.2, wave: 'sine', decay: 22, attack: 0.002, release: 0.04 });
        thump(t, { t: origin + s * step, f: 170, f1: 120, dur: 0.07, amp: 0.06, decay: 30, click: 0.5, clickF: 1900, seed: 1303 + loop * 20 + s });
      }
      for (const s of [0, 2, 4, 6, 8, 10, 12, 14]) noiseBand(t, { t: origin + s * step + 0.07, dur: 0.045, amp: 0.06, type: 'highpass', f: 4600, q: 0.8, attack: 0.004, release: 0.03, seed: 1304 + loop * 20 + s });
      if (loop % 2 === 1) for (const s of [4, 5, 12, 13]) noiseBand(t, { t: origin + s * step, dur: 0.05, amp: 0.07, type: 'bandpass', f: 1500, q: 1.2, attack: 0.002, release: 0.035, seed: 1305 + loop * 20 + s });
    }
  },
  'theme-festival-02': (t) => {
    // 스틸팬 선율
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.08, type: 'lowpass', f: 500, q: 0.7, attack: 0.9, release: 0.9, seed: 1311, shape: (u) => 0.35 + 0.3 * Math.pow(Math.sin(Math.PI * u), 2) });
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.05, type: 'highpass', f: 3600, q: 0.7, seed: 1312, shape: (u) => 0.35 + 0.3 * Math.pow(Math.sin(Math.PI * u), 2) });
    const N = { C4: 261.6, E4: 329.6, G4: 392.0, A4: 440.0, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784.0, A5: 880.0, C6: 1046.5 };
    const pan = (time, f, amp) => bell(t, { t: time, f: f * 2, amp, decay: 7, dur: 0.9, partials: [[1, 1], [2.0, 0.32], [3.0, 0.18], [4.02, 0.08]] });
    const mel = [
      [0.4, N.G5, 0.5], [0.9, N.G5, 0.25], [1.15, N.A5, 0.5], [1.65, N.G5, 0.5], [2.15, N.E5, 0.8],
      [3.0, N.C5, 0.4], [3.4, N.E5, 0.4], [3.8, N.G5, 0.6], [4.4, N.A5, 0.5], [4.9, N.G5, 0.9],
      [5.8, N.E5, 0.45], [6.25, N.G5, 0.45], [6.7, N.A5, 0.5], [7.2, N.C6, 0.8], [8.0, N.A5, 0.5], [8.46, N.G5, 0.5], [8.92, N.E5, 1.0],
    ];
    for (const [time, f, dur] of mel) pan(time, f, 0.095 * Math.min(1, dur + 0.4));
    for (let b = 0; b < 18; b++) {
      const time = 0.35 + b * 0.5;
      pluck(t, { t: time, f: b % 4 === 0 ? N.C4 : b % 4 === 2 ? N.E4 : N.G4, dur: 0.5, amp: 0.085, damping: 0.995, seed: 1313 + b });
      noiseBand(t, { t: time + 0.25, dur: 0.05, amp: 0.05, type: 'highpass', f: 5200, q: 0.8, attack: 0.004, release: 0.03, seed: 1314 + b });
    }
  },
  'theme-festival-03': (t) => {
    // 아코디언 왈츠
    const beat = 0.42;
    const N = { C3: 130.8, G3: 196.0, F2: 87.3, C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392.0, A4: 440.0, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784.0, A5: 880.0 };
    const chords = [
      [N.C3, [N.C4, N.E4, N.G4]], [N.C3, [N.C4, N.E4, N.G4]],
      [N.G3 / 2, [N.B4 / 2, N.D4, N.G4]], [N.G3 / 2, [N.B4 / 2, N.D4, N.G4]],
      [N.F2, [N.A4 / 2, N.C4, N.F4]], [N.F2, [N.A4 / 2, N.C4, N.F4]],
      [N.G3 / 2, [N.B4 / 2, N.D4, N.G4]], [N.G3 / 2, [N.B4 / 2, N.D4, N.G4]],
    ];
    for (let bar = 0; bar < 8; bar++) {
      const t0 = 0.2 + bar * 3 * beat;
      const [bass, chord] = chords[bar % 8];
      tone(t, { t: t0, dur: beat * 0.7, f: bass, amp: 0.15, wave: 'soft', attack: 0.01, release: 0.08, decay: 3 });
      for (let b = 1; b <= 2; b++) {
        for (const f of chord) tone(t, { t: t0 + b * beat, dur: beat * 0.55, f, amp: 0.045, wave: 'soft', attack: 0.01, release: 0.06, decay: 4 });
      }
    }
    const mel = [
      [0.2, N.E5, 1], [0.62, N.G5, 1], [1.04, N.C5, 1],
      [1.46, N.D5, 1], [1.88, N.E5, 1], [2.3, N.G5, 1], [2.72, N.E5, 2],
      [3.56, N.F5, 1], [3.98, N.A5, 1], [4.4, N.C5, 1],
      [4.82, N.D5, 1], [5.24, N.F5, 1], [5.66, N.G5, 1], [6.08, N.B4, 2],
      [6.92, N.C5, 1], [7.34, N.E5, 1], [7.76, N.G5, 1], [8.18, N.C5, 2], [9.02, N.C5, 2],
    ];
    for (const [time, f, beats] of mel) tone(t, { t: time, dur: beat * beats * 0.92, f, amp: 0.085, wave: 'brass', attack: 0.025, release: 0.08, vibrato: 0.007, vibratoRate: 5.5 });
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.05, type: 'bandpass', f: 520, q: 0.8, attack: 0.8, release: 0.8, seed: 1321, tremolo: 0.5, tremoloRate: 3.1, shape: swells041([[2.4, 1.6, 0.7], [6.8, 1.8, 0.9]], 0.8) });
  },
  'theme-festival-04': (t) => {
    // 광장 마림바 놀이
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.09, type: 'bandpass', f: 460, q: 0.8, attack: 0.8, release: 0.8, seed: 1331, tremolo: 0.55, tremoloRate: 3.8, shape: swells041([[2.4, 1.6, 0.7], [6.8, 1.8, 0.9]], 0.8) });
    const N = { C4: 261.6, D4: 293.7, E4: 329.6, G4: 392.0, A4: 440.0, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784.0, A5: 880.0, C6: 1046.5 };
    const marimba = (time, f, amp) => {
      tone(t, { t: time, dur: 0.7, f, amp, wave: 'sine', attack: 0.002, release: 0.05, decay: 7 });
      tone(t, { t: time, dur: 0.22, f: f * 4.02, amp: amp * 0.22, wave: 'sine', attack: 0.002, release: 0.04, decay: 22 });
    };
    const seq = [
      [0.4, N.C5], [0.65, N.E5], [0.9, N.G5], [1.15, N.E5], [1.4, N.A5], [1.65, N.G5], [1.9, N.E5], [2.4, N.C5],
      [2.9, N.D5], [3.15, N.G5], [3.4, N.A5], [3.65, N.G5], [3.9, N.E5], [4.15, N.D5], [4.4, N.C5], [5.1, N.G4],
      [5.6, N.C5], [5.85, N.E5], [6.1, N.G5], [6.35, N.A5], [6.6, N.C6], [6.85, N.A5], [7.1, N.G5], [7.6, N.E5],
      [8.1, N.D5], [8.35, N.E5], [8.6, N.G5], [8.85, N.E5], [9.1, N.C5],
    ];
    for (const [time, f] of seq) marimba(time, f, 0.12);
    for (const time of [0.4, 1.4, 2.4, 3.4, 4.4, 5.6, 6.6, 7.6, 8.6]) pluck(t, { t: time, f: N.C4 / 2, dur: 0.5, amp: 0.1, damping: 0.994, seed: 1332 + time });
    for (const base of [2.65, 4.65, 7.2, 9.0]) {
      for (let k = 0; k < 5; k++) noiseBand(t, { t: base + k * 0.11, dur: 0.045, amp: 0.065, type: 'bandpass', f: 1500 + (k % 3) * 180, q: 1.2, attack: 0.002, release: 0.03, seed: 1333 + base + k });
    }
  },
  'theme-festival-05': (t) => {
    // 행진 악단 퍼레이드
    const beat = 0.5;
    // 스네어 드럼 롤과 큰북
    for (let b = 0; b < 18; b++) {
      const time = 0.25 + b * beat;
      thump(t, { t: time, f: 96, f1: 58, dur: 0.22, amp: b % 2 === 0 ? 0.22 : 0.1, decay: 15, click: 0.2, clickF: 700, seed: 1341 + b });
      noiseBand(t, { t: time, dur: 0.05, amp: 0.08, type: 'bandpass', f: 1900, q: 1.1, attack: 0.002, release: 0.03, seed: 1342 + b });
    }
    for (const base of [3.0, 3.5, 6.0, 6.5]) {
      for (let k = 0; k < 8; k++) noiseBand(t, { t: base + k * 0.055, dur: 0.035, amp: 0.05 + k * 0.004, type: 'bandpass', f: 2100, q: 1.2, attack: 0.001, release: 0.02, seed: 1343 + base + k });
    }
    const N = { C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784.0, A5: 880.0, B5: 987.8, C6: 1046.5 };
    const mel = [
      [0.25, N.C5, 0.5], [0.75, N.E5, 0.5], [1.25, N.G5, 0.5], [1.75, N.C6, 0.5],
      [2.25, N.G5, 1.0], [3.25, N.E5, 0.5], [3.75, N.F5, 0.5], [4.25, N.G5, 1.0],
      [5.25, N.A5, 0.5], [5.75, N.G5, 0.5], [6.25, N.F5, 0.5], [6.75, N.E5, 0.5],
      [7.25, N.D5, 1.0], [8.25, N.C5, 1.0], [9.25, N.C5, 0.5],
    ];
    for (const [time, f, dur] of mel) {
      tone(t, { t: time, dur: dur * 0.95, f, amp: 0.085, wave: 'brass', attack: 0.02, release: 0.06, vibrato: 0.005, vibratoRate: 5.5 });
      tone(t, { t: time, dur: dur * 0.95, f: f / 2, amp: 0.035, wave: 'brass', attack: 0.025, release: 0.06 });
    }
    noiseBand(t, { t: 0.3, dur: 9.4, amp: 0.08, type: 'bandpass', f: 480, q: 0.8, attack: 0.9, release: 0.9, seed: 1344, tremolo: 0.55, tremoloRate: 3.4 });
  },
  'theme-festival-06': (t) => {
    // 불꽃놀이 먼 밤하늘
    noiseBand(t, { t: 0, dur: 10, amp: 0.12, type: 'lowpass', f: 250, q: 0.7, attack: 1.0, release: 1.0, seed: 1351, shape: swells041([[3.4, 2.4, 0.9], [7.4, 2.2, 0.8]]) });
    // 멀리서 터지는 불꽃 (작고 둔탁한 울림)
    const burst = (time, amp, seed) => {
      thump(t, { t: time, f: 78, f1: 42, dur: 0.8, amp: amp * 1.5, decay: 4.2, click: 0.15, clickF: 240, seed });
      noiseBand(t, { t: time, dur: 1.4, amp: amp * 0.6, type: 'lowpass', f: 140, q: 0.7, attack: 0.02, release: 1.1, seed: seed + 1 });
      // 반짝이는 잔불
      const rand = mulberry32(seed + 2);
      for (let i = 0; i < 26; i++) noiseBand(t, { t: time + 0.15 + rand() * 1.5, dur: 0.03 + rand() * 0.02, amp: amp * (0.25 + rand() * 0.3), type: 'highpass', f: 3600 + rand() * 1400, q: 0.9, attack: 0.001, release: 0.02, seed: seed + 3 + i });
      // 불꽃이 흩어지는 뿌연 소리
      noiseBand(t, { t: time + 0.1, dur: 1.2, amp: amp * 0.28, type: 'bandpass', f: 2600, f1: 1400, q: 0.8, attack: 0.05, release: 0.9, seed: seed + 40, shape: (u) => Math.pow(1 - u, 1.6), tremolo: 0.6, tremoloRate: 34 });
    };
    burst(1.3, 0.16, 1352);
    burst(2.9, 0.12, 1360);
    burst(4.9, 0.18, 1370);
    burst(6.7, 0.11, 1380);
    burst(8.1, 0.15, 1390);
    noiseBand(t, { t: 2.4, dur: 6.4, amp: 0.05, type: 'bandpass', f: 520, q: 0.8, attack: 0.8, release: 0.9, seed: 1399, tremolo: 0.5, tremoloRate: 4.2, shape: swells041([[2.2, 1.8, 0.7], [5.6, 1.8, 0.9]], 0.8) });
    noiseBand(t, { t: 0.4, dur: 9.2, amp: 0.04, type: 'highpass', f: 4600, q: 0.7, seed: 1400, tremolo: 0.8, tremoloRate: 27, shape: swells041([[2.8, 1.6, 0.7], [7.4, 1.6, 0.9]], 1.0) });
  },
  'theme-festival-07': (t) => {
    // 낮 축제 종소리 합주
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.12, type: 'bandpass', f: 460, q: 0.8, attack: 0.9, release: 0.9, seed: 1411, tremolo: 0.55, tremoloRate: 3.4, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.1 * u) });
    const handbell = (time, f, amp) => bell(t, { t: time, f, amp, decay: 9, dur: 0.8, partials: [[1, 1], [2.05, 0.42], [3.1, 0.22], [4.2, 0.1]] });
    const pattern = [
      [0.4, 880], [0.9, 1320], [1.4, 1100], [1.9, 1760],
      [2.6, 880], [3.1, 1320], [3.6, 1100],
      [4.3, 1760], [4.8, 1320], [5.3, 1100], [5.8, 880],
      [6.6, 880], [7.1, 1100], [7.6, 1320], [8.1, 1760], [8.6, 1320], [9.1, 1100],
    ];
    for (const [time, f] of pattern) handbell(time, f, 0.085);
    for (const time of [0.4, 1.4, 2.6, 3.6, 4.3, 5.3, 6.6, 7.6, 8.6]) thump(t, { t: time, f: 98, f1: 60, dur: 0.2, amp: 0.16, decay: 17, click: 0.2, clickF: 700, seed: 1412 + time });
    for (const base of [1.95, 4.6, 7.35]) for (let k = 0; k < 4; k++) noiseBand(t, { t: base + k * 0.12, dur: 0.05, amp: 0.06, type: 'bandpass', f: 1500 + (k % 2) * 250, q: 1.2, attack: 0.002, release: 0.03, seed: 1413 + base + k });
  },
  'theme-festival-08': (t) => {
    // 하모니카와 기타
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'bandpass', f: 520, q: 0.8, attack: 0.9, release: 0.9, seed: 1421, tremolo: 0.5, tremoloRate: 3.2, shape: swells041([[2.4, 1.8, 0.8], [6.6, 2.0, 1.0]], 0.8) });
    const chords = [
      [130.8, 196.0, 261.6, 329.6, 392.0], [98.0, 196.0, 246.9, 293.7, 392.0],
      [110.0, 220.0, 261.6, 329.6, 440.0], [87.3, 174.6, 220.0, 261.6, 349.2],
    ];
    const beat = 0.6;
    for (let bar = 0; bar < 4; bar++) {
      const chord = chords[bar % 4];
      const t0 = 0.15 + bar * 2.4;
      for (let b = 0; b < 4; b++) {
        const time = t0 + b * beat;
        pluck(t, { t: time, f: chord[0], dur: 0.8, amp: 0.1, damping: 0.995, seed: 1422 + bar * 10 + b });
        if (b % 2 === 0) for (let i = 1; i < 5; i++) pluck(t, { t: time + i * 0.022, f: chord[i], dur: 0.9, amp: 0.06, damping: 0.994, seed: 1423 + bar * 10 + b + i });
        else for (let i = 2; i < 5; i++) pluck(t, { t: time + beat * 0.5 + i * 0.02, f: chord[i], dur: 0.6, amp: 0.04, damping: 0.994, seed: 1430 + bar * 10 + b + i });
      }
    }
    // 하모니카 멜로디 (숨결이 섞인 부드러운 음색)
    const N = { C5: 523.3, D5: 587.3, E5: 659.3, G5: 784.0, A5: 880.0, C6: 1046.5 };
    const mel = [
      [0.5, N.E5, 0.5], [1.1, N.G5, 0.5], [1.7, N.A5, 0.9], [2.65, N.G5, 0.5], [3.25, N.E5, 0.9],
      [4.35, N.D5, 0.5], [4.95, N.E5, 0.5], [5.55, N.G5, 0.9], [6.5, N.E5, 0.5], [7.1, N.D5, 0.9],
      [8.25, N.C5, 0.5], [8.85, N.D5, 0.5], [9.45, N.E5, 0.4],
    ];
    for (const [time, f, dur] of mel) {
      tone(t, { t: time, dur: dur * 0.95, f, amp: 0.075, wave: 'soft', attack: 0.03, release: 0.08, vibrato: 0.012, vibratoRate: 6 });
      noiseBand(t, { t: time, dur: dur * 0.9, amp: 0.015, type: 'bandpass', f: 2400, q: 1.4, attack: 0.03, release: 0.08, seed: 1435 + time });
    }
    for (const time of [0.5, 1.7, 2.9, 4.1, 5.3, 6.5, 7.7, 8.9]) thump(t, { t: time, f: 140, f1: 86, dur: 0.1, amp: 0.05, decay: 28, click: 0.3, clickF: 1200, seed: 1436 + time });
  },
  'theme-festival-09': (t) => {
    // 피리와 북 장단
    const beat = 0.45;
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.08, type: 'bandpass', f: 500, q: 0.8, attack: 0.9, release: 0.9, seed: 1441, tremolo: 0.55, tremoloRate: 3.5 });
    // 북 장단
    for (let b = 0; b < 21; b++) {
      const time = 0.25 + b * beat;
      thump(t, { t: time, f: 108, f1: 64, dur: 0.22, amp: b % 3 === 0 ? 0.25 : 0.16, decay: 15, click: 0.25, clickF: 700, seed: 1442 + b });
      if (b % 2 === 1) tone(t, { t: time + beat * 0.5, dur: 0.14, f: 195, f1: 170, amp: 0.13, wave: 'sine', decay: 24, attack: 0.002, release: 0.04 });
    }
    // 피리 선율
    const N = { G4: 392.0, A4: 440.0, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784.0, A5: 880.0 };
    const mel = [
      [0.7, N.G5, 0.7], [1.35, N.A5, 0.4], [1.6, N.G5, 0.4], [2.05, N.E5, 0.8],
      [2.95, N.D5, 0.4], [3.25, N.E5, 0.4], [3.7, N.G5, 0.9],
      [4.75, N.A5, 0.6], [5.35, N.C5, 0.45], [5.8, N.D5, 0.45], [6.4, N.E5, 0.8],
      [7.3, N.G5, 0.4], [7.6, N.E5, 0.4], [7.95, N.D5, 0.45], [8.25, N.C5, 0.4], [8.65, N.D5, 1.0],
    ];
    for (const [time, f, dur] of mel) {
      tone(t, { t: time, dur: dur * 0.95, f, amp: 0.085, wave: 'soft', attack: 0.04, release: 0.08, vibrato: 0.012, vibratoRate: 5.2 });
      tone(t, { t: time, dur: dur * 0.95, f: f * 2, amp: 0.016, wave: 'sine', attack: 0.06, release: 0.08 });
      noiseBand(t, { t: time, dur: dur * 0.9, amp: 0.014, type: 'bandpass', f: 2200, q: 1.4, attack: 0.04, release: 0.08, seed: 1443 + time });
    }
    for (const base of [2.5, 5.2, 7.9]) for (let k = 0; k < 4; k++) noiseBand(t, { t: base + k * 0.11, dur: 0.045, amp: 0.06, type: 'bandpass', f: 1600 + (k % 2) * 200, q: 1.2, attack: 0.002, release: 0.03, seed: 1444 + base + k });
  },
  'theme-festival-10': (t) => {
    // 저녁 광장 합창
    noiseBand(t, { t: 0, dur: 10, amp: 0.07, type: 'bandpass', f: 520, q: 0.8, attack: 1.0, release: 1.0, seed: 1451, tremolo: 0.5, tremoloRate: 3.0, shape: (u) => 0.7 + 0.3 * Math.sin(TWO_PI * 0.1 * u) });
    // 느린 화음 위에 여러 목소리가 길게 이어지는 합창 (가사 없음)
    const chordList = [
      { t: 0.4, dur: 2.6, notes: [174.6, 220.0, 261.6, 329.6] },
      { t: 2.9, dur: 2.6, notes: [146.8, 196.0, 246.9, 293.7] },
      { t: 5.4, dur: 2.4, notes: [174.6, 220.0, 261.6, 349.2] },
      { t: 7.7, dur: 2.1, notes: [196.0, 246.9, 293.7, 392.0] },
    ];
    for (const chord of chordList) {
      for (const f of chord.notes) {
        for (const [detune, amp] of [[0.997, 0.055], [1.003, 0.05]]) {
          tone(t, { t: chord.t, dur: chord.dur, f: f * detune, amp, wave: 'soft', attack: 0.5, release: 0.7, vibrato: 0.006, vibratoRate: 5.1 });
        }
        tone(t, { t: chord.t, dur: chord.dur, f: f * 2, amp: 0.012, wave: 'sine', attack: 0.6, release: 0.7, vibrato: 0.005, vibratoRate: 5.2 });
      }
      tone(t, { t: chord.t, dur: chord.dur, f: chord.notes[0] / 2, amp: 0.07, wave: 'soft', attack: 0.4, release: 0.6 });
    }
    // 멀리서 들리는 한 줄기 솔로 선율
    for (const [time, f, dur] of [[1.0, 880.0, 1.2], [3.6, 783.99, 1.2], [6.1, 880.0, 1.0], [8.0, 1046.5, 1.4]]) {
      tone(t, { t: time, dur, f, amp: 0.035, wave: 'soft', attack: 0.25, release: 0.4, vibrato: 0.018, vibratoRate: 5.4 });
    }
    for (const time of [4.9, 9.1]) bell(t, { t: time, f: 1318.5, amp: 0.035, decay: 8, dur: 0.8, partials: [[1, 1], [2, 0.3]] });
  },
  'theme-festival-11': (t) => {
    // 큰 종과 북소리
    noiseBand(t, { t: 0.2, dur: 9.6, amp: 0.11, type: 'bandpass', f: 470, q: 0.8, attack: 0.9, release: 0.9, seed: 1461, tremolo: 0.55, tremoloRate: 3.2 });
    for (const [time, f, amp] of [[0.5, 131, 0.16], [4.1, 131, 0.15], [7.9, 147, 0.13]]) {
      bell(t, { t: time, f, amp, decay: 2.4, dur: 3.2, partials: [[1, 1], [2.0, 0.55], [2.9, 0.35], [4.1, 0.22], [5.5, 0.12]] });
      bell(t, { t: time + 0.02, f: f * 2.4, amp: amp * 0.25, decay: 6, dur: 1.2, partials: [[1, 1], [1.6, 0.4]] });
    }
    const beat = 0.44;
    for (let b = 0; b < 21; b++) {
      const time = 0.3 + b * beat;
      const strong = b % 4 === 0;
      thump(t, { t: time, f: 100, f1: 58, dur: 0.24, amp: strong ? 0.24 : 0.13, decay: 15, click: 0.3, clickF: 800, seed: 1462 + b });
      if (b % 4 === 2) thump(t, { t: time + beat * 0.5, f: 120, f1: 74, dur: 0.16, amp: 0.11, decay: 22, click: 0.35, clickF: 1100, seed: 1463 + b });
    }
    for (const base of [2.3, 5.5, 8.6]) for (let k = 0; k < 5; k++) noiseBand(t, { t: base + k * 0.12, dur: 0.05, amp: 0.06, type: 'bandpass', f: 1500 + (k % 2) * 220, q: 1.2, attack: 0.002, release: 0.03, seed: 1464 + base + k });
  },
  'theme-festival-12': (t) => {
    // 잔잔한 저녁 노래
    noiseBand(t, { t: 0, dur: 10, amp: 0.06, type: 'bandpass', f: 500, q: 0.8, attack: 1.0, release: 1.0, seed: 1471, tremolo: 0.5, tremoloRate: 3.0 });
    // 우쿨렐레 같은 잔잔한 아르페지오
    const chords = [
      [261.6, 329.6, 392.0, 523.3], [196.0, 246.9, 293.7, 392.0],
      [220.0, 261.6, 329.6, 440.0], [174.6, 220.0, 261.6, 349.2],
    ];
    const pattern = [0, 1, 2, 3, 2, 1, 2, 1];
    for (let bar = 0; bar < 4; bar++) {
      const chord = chords[bar % 4];
      const t0 = 0.15 + bar * 2.4;
      pattern.forEach((idx, step) => {
        pluck(t, { t: t0 + step * 0.3, f: chord[idx], dur: 1.0, amp: idx === 0 ? 0.09 : 0.06, damping: 0.995, seed: 1472 + bar * 20 + step });
      });
      pluck(t, { t: t0, f: chord[0] / 2, dur: 1.6, amp: 0.1, damping: 0.996, seed: 1473 + bar });
    }
    // 부드러운 허밍 같은 선율
    const mel = [
      [0.75, 523.3, 0.5], [1.35, 587.3, 0.5], [1.95, 659.3, 0.8],
      [3.15, 587.3, 0.5], [3.75, 523.3, 0.8],
      [4.95, 440.0, 0.5], [5.55, 523.3, 0.5], [6.15, 587.3, 0.8],
      [7.35, 493.9, 0.5], [7.95, 440.0, 0.8], [9.0, 440.0, 0.5],
    ];
    for (const [time, f, dur] of mel) {
      tone(t, { t: time, dur: dur * 0.95, f, amp: 0.055, wave: 'soft', attack: 0.08, release: 0.12, vibrato: 0.012, vibratoRate: 5 });
      tone(t, { t: time, dur: dur * 0.95, f: f / 2, amp: 0.03, wave: 'sine', attack: 0.1, release: 0.14 });
    }
    randomDrops(t, 1474, 8, { fMin: 900, fMax: 1500, ampMin: 0.025, ampMax: 0.04, from: 1.0, to: 9.0 });
  },
};

// swells041은 swells와 같은 함수지만 위 장면 정의보다 먼저 쓰이므로 이름만 바꿔 둔 별칭이다.
function swells041(peaks, sharpness = 1.4) {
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

function tuneHorn(t, time, dur, amp, freqs, o = {}) {
  for (const f of freqs) {
    tone(t, { t: time, dur, f, amp: amp * (f > 140 ? 0.7 : 1), wave: 'brass', attack: o.attack ?? 0.08, release: o.release ?? 0.35, vibrato: 0.004, vibratoRate: 4 });
  }
}

const ids = Object.keys(scenes);
if (ids.length !== 48) throw new Error(`theme scene count must be 48, got ${ids.length}`);
const durations = Object.fromEntries(ids.map((id) => [id, 10]));

renderClips({
  scenes,
  durations,
  outDir: OUT_DIR,
  waveformFile: WAVEFORM_FILE,
  exportName: 'THEME_WAVEFORMS',
  headerComment: '// 테마 소리 팩 4종(48개) 클립의 피크 120개(클립 피크 기준 0~255)를 base64로 담았습니다.',
});
