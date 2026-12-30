import { buildChoices, pickSessionStamps, seedFromString, type QuizChoice } from '../domain/quiz';
import { formatLocalDate, todayStamp } from '../domain/stamps';
import type { Collection, RegionId, SoundStamp, StampPack } from '../domain/types';

export type QuizMode = 'today' | 'trip';

export interface StepState {
  stamp: SoundStamp;
  choices: QuizChoice[];
  remainingPlays: number;
  phase: 'quiz' | 'explain';
  selected: RegionId | null;
  answered: boolean;
  correct: boolean;
  hintOpen: boolean;
  textMode: boolean;
  collectedNew: boolean;
  alreadyOwnedBefore: boolean;
}

export interface QuizSession {
  mode: QuizMode;
  /** 이 세션이 쓰는 우표 팩 ID (오늘의 우표는 기본 팩) */
  packId: string;
  dateStr: string;
  seed: number;
  stamps: SoundStamp[];
  steps: StepState[];
  index: number;
  finished: boolean;
  /** 세션 동안 정확히 찾은 수 (저장하지 않음) */
  totalCorrect: number;
  /** 해설까지 본 우표 수 */
  totalMet: number;
  /** 이번 세션에서 새로 우표첩에 붙인 수 */
  totalNew: number;
}

export const TRIP_LENGTH = 5;

let currentSession: QuizSession | null = null;

function choiceSeedFor(seed: number, index: number): number {
  return (seed + Math.imul(index + 1, 0x9e3779b9)) >>> 0;
}

function createStep(stamp: SoundStamp, pack: StampPack, seed: number): StepState {
  return {
    stamp,
    choices: buildChoices(stamp, pack.stamps, seed),
    remainingPlays: 2,
    phase: 'quiz',
    selected: null,
    answered: false,
    correct: false,
    hintOpen: false,
    textMode: false,
    collectedNew: false,
    alreadyOwnedBefore: false,
  };
}

export function makeTripSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

/** 오늘의 우표(1문제) 또는 세계 소리 여행(5문제) 세션을 메모리에 새로 만든다. */
export function beginSession(
  mode: QuizMode,
  pack: StampPack,
  collection: Collection,
  options: { seed?: number; now?: Date } = {},
): QuizSession {
  const now = options.now ?? new Date();
  const dateStr = formatLocalDate(now);
  if (mode === 'today') {
    const stamp = todayStamp(pack.stamps, dateStr);
    const seed = seedFromString(`today:${dateStr}`);
    const session: QuizSession = {
      mode,
      packId: pack.packId,
      dateStr,
      seed,
      stamps: [stamp],
      steps: [createStep(stamp, pack, choiceSeedFor(seed, 0))],
      index: 0,
      finished: false,
      totalCorrect: 0,
      totalMet: 0,
      totalNew: 0,
    };
    return session;
  }
  const seed = options.seed ?? makeTripSeed();
  const stamps = pickSessionStamps(pack.stamps, collection.stampIds, TRIP_LENGTH, seed);
  const steps = stamps.map((stamp, index) => createStep(stamp, pack, choiceSeedFor(seed, index)));
  return {
    mode,
    packId: pack.packId,
    dateStr,
    seed,
    stamps,
    steps,
    index: 0,
    finished: false,
    totalCorrect: 0,
    totalMet: 0,
    totalNew: 0,
  };
}

export function getCurrentSession(): QuizSession | null {
  return currentSession;
}

export function setCurrentSession(session: QuizSession | null): void {
  currentSession = session;
}

export function clearCurrentSession(): void {
  currentSession = null;
}

export function currentStep(session: QuizSession): StepState {
  return session.steps[session.index];
}

/** 해설 카드에 도달했을 때 단계 상태와 세션 합계를 한 번만 갱신한다. */
export function markStepExplained(
  session: QuizSession,
  step: StepState,
  result: { selected: RegionId | null; answered: boolean; correct: boolean; collectedNew: boolean; alreadyOwnedBefore: boolean },
): void {
  if (step.phase === 'explain') return;
  step.phase = 'explain';
  step.selected = result.selected;
  step.answered = result.answered;
  step.correct = result.answered && result.correct;
  step.collectedNew = result.collectedNew;
  step.alreadyOwnedBefore = result.alreadyOwnedBefore;
  if (step.answered && step.correct) session.totalCorrect += 1;
  session.totalMet += 1;
  if (step.collectedNew) session.totalNew += 1;
}

export function advanceSession(session: QuizSession): { finished: boolean } {
  if (session.index + 1 < session.steps.length) {
    session.index += 1;
    return { finished: false };
  }
  session.finished = true;
  return { finished: true };
}
