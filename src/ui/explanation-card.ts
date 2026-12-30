import {
  getPlayerRate,
  setPlayerLoopRange,
  setPlayerRate,
  stopClip,
} from '../audio/player';
import { ALL_PACKS } from '../data/theme-packs';
import type { SoundStamp } from '../domain/types';
import { getLanguage, t } from '../i18n';
import {
  creatorName,
  localizePlace,
  modifiedNote,
  placeTypeName,
  regionName,
  stampLocation,
  stampTagLabel,
  stampText,
} from '../i18n/content';
import { el, icon } from './dom';
import { createListenCard, type ListenCardController } from './listen-card';
import { createListenNoteEditor } from './listen-note';
import { createRegionMap } from './region-map';
import { regionBadge, sampleBadge } from './region-ui';

let expSeq = 0;

export interface ExplanationNextAction {
  label: string;
  onClick: () => void;
  testId?: string;
  pulse?: boolean;
}

export interface ExplanationOptions {
  stamp: SoundStamp;
  /** 결과 배너(정확히 찾았어요! 등) — 퀴즈 해설에서 넘긴다 */
  banner?: Node | null;
  /** 우표첩 붙임 안내 한 줄 */
  collectedNote?: string | null;
  /** 다음 단계 버튼. 없으면 버튼을 그리지 않는다 (우표첩 상세 모달) */
  nextAction?: ExplanationNextAction | null;
  /** 상세 모달처럼 좁은 곳에서 쓰는 변형 */
  compact?: boolean;
  headingLevel?: 'h2' | 'h3';
  replayTestIdPrefix?: string;
}

export interface ExplanationController {
  element: HTMLElement;
  listen: ListenCardController;
  destroy: () => void;
}

function countryLeaf(country: string): string {
  const parts = country.split(' · ').map((part) => part.trim()).filter(Boolean);
  return parts[parts.length - 1] ?? country;
}

/** 같은 소리·다른 감상과 심화 도전에 쓸 나라 목록 (모든 팩의 국가 잎 이름) */
function allCountryLeaves(): string[] {
  const set = new Set<string>();
  for (const pack of ALL_PACKS) {
    for (const item of pack.stamps) set.add(countryLeaf(item.country));
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function buildPracticeBlock(durationSec: number): { element: HTMLElement; destroy: () => void } {
  const max = Math.max(1, Math.round(durationSec * 10) / 10);
  const state = { start: 0, end: max, rate: 1, loop: false };

  const slowButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-ghost btn-small practice-chip',
      'data-testid': 'practice-speed-slow',
      'aria-pressed': 'false',
    },
    t('exp.speedSlow'),
  );
  const normalButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary btn-small practice-chip',
      'data-testid': 'practice-speed-normal',
      'aria-pressed': 'true',
    },
    t('exp.speedNormal'),
  );
  const speedRow = el(
    'div',
    { class: 'practice-row' },
    el('span', { class: 'practice-label' }, t('exp.speed')),
    el('div', { class: 'practice-chips', role: 'group', 'aria-label': t('exp.speed') }, slowButton, normalButton),
  );

  const startInput = el('input', {
    type: 'range',
    class: 'practice-range',
    'data-testid': 'loop-start',
    min: '0',
    max: String(max),
    step: '0.5',
    value: '0',
    'aria-label': t('exp.loopStart'),
  });
  const endInput = el('input', {
    type: 'range',
    class: 'practice-range',
    'data-testid': 'loop-end',
    min: '0',
    max: String(max),
    step: '0.5',
    value: String(max),
    'aria-label': t('exp.loopEnd'),
  });
  const rangeText = el('span', { class: 'practice-range-text', 'data-testid': 'loop-range-text', 'aria-live': 'polite' });
  const loopButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary btn-small practice-chip',
      'data-testid': 'loop-toggle',
      'aria-pressed': 'false',
    },
    t('exp.loopOn'),
  );
  const loopRow = el(
    'div',
    { class: 'practice-loop' },
    el(
      'label',
      { class: 'practice-range-field' },
      el('span', { class: 'practice-label' }, t('exp.loopStart')),
      startInput,
    ),
    el(
      'label',
      { class: 'practice-range-field' },
      el('span', { class: 'practice-label' }, t('exp.loopEnd')),
      endInput,
    ),
    el('div', { class: 'practice-loop-foot' }, rangeText, loopButton),
  );
  const hint = el('p', { class: 'practice-hint' }, t('exp.loopHint'));
  const element = el(
    'section',
    { class: 'explanation-practice', 'aria-labelledby': 'practice-heading-placeholder', 'data-testid': 'practice-block' },
    el('h3', { class: 'practice-heading' }, t('exp.practiceHeading')),
    speedRow,
    loopRow,
    hint,
  );
  // 접근 가능한 이름: 제목을 id로 연결한다
  const heading = element.querySelector<HTMLElement>('.practice-heading');
  if (heading) {
    heading.id = `practice-heading-${++expSeq}`;
    element.setAttribute('aria-labelledby', heading.id);
  }

  function syncSpeed(): void {
    slowButton.setAttribute('aria-pressed', String(state.rate < 1));
    normalButton.setAttribute('aria-pressed', String(state.rate >= 1));
    slowButton.classList.toggle('is-active', state.rate < 1);
    normalButton.classList.toggle('is-active', state.rate >= 1);
  }

  function syncLoop(): void {
    const start = Math.round(state.start * 10) / 10;
    const end = Math.round(state.end * 10) / 10;
    const valid = end - start >= 0.5;
    rangeText.textContent = t('exp.loopRange', { start: start.toFixed(1), end: end.toFixed(1) });
    loopButton.disabled = !valid;
    loopButton.setAttribute('aria-pressed', String(state.loop && valid));
    loopButton.textContent = state.loop && valid ? t('exp.loopOff') : t('exp.loopOn');
    if (state.loop) {
      if (valid) setPlayerLoopRange(start, end);
      else {
        state.loop = false;
        setPlayerLoopRange(null);
      }
    }
  }

  slowButton.addEventListener('click', () => {
    state.rate = 0.75;
    setPlayerRate(0.75);
    syncSpeed();
  });
  normalButton.addEventListener('click', () => {
    state.rate = 1;
    setPlayerRate(1);
    syncSpeed();
  });
  startInput.addEventListener('input', () => {
    state.start = Number(startInput.value);
    if (state.start > state.end - 0.5) {
      state.end = Math.min(max, state.start + 0.5);
      endInput.value = String(state.end);
    }
    syncLoop();
    if (state.loop && state.end - state.start >= 0.5) setPlayerLoopRange(state.start, state.end);
  });
  endInput.addEventListener('input', () => {
    state.end = Number(endInput.value);
    if (state.end < state.start + 0.5) {
      state.start = Math.max(0, state.end - 0.5);
      startInput.value = String(state.start);
    }
    syncLoop();
    if (state.loop && state.end - state.start >= 0.5) setPlayerLoopRange(state.start, state.end);
  });
  loopButton.addEventListener('click', () => {
    state.loop = !state.loop;
    if (state.loop) setPlayerLoopRange(state.start, state.end);
    else setPlayerLoopRange(null);
    syncLoop();
  });

  syncSpeed();
  syncLoop();
  return { element, destroy: () => {} };
}

function buildCountryChallenge(stamp: SoundStamp, lang: ReturnType<typeof getLanguage>): HTMLElement {
  const correct = countryLeaf(stamp.country);
  const others = allCountryLeaves().filter((name) => name !== correct);
  // 우표 ID로 결정적인 순서를 만들어 새로고침해도 같은 보기가 나오게 한다.
  const seed = Array.from(stamp.id).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const offset = others.length > 0 ? seed % others.length : 0;
  const distractors: string[] = [];
  for (let i = 0; i < others.length && distractors.length < 3; i++) {
    const name = others[(offset + i * 3) % others.length];
    if (!distractors.includes(name)) distractors.push(name);
  }
  const choices = [correct, ...distractors];
  const shift = seed % choices.length;
  const ordered = [...choices.slice(shift), ...choices.slice(0, shift)];

  const feedback = el('p', {
    class: 'country-feedback',
    role: 'status',
    'aria-live': 'polite',
    'data-testid': 'country-feedback',
    hidden: true,
  });
  const buttons: HTMLButtonElement[] = [];
  const group = el('div', { class: 'country-choices', role: 'group', 'aria-label': t('exp.countryAnswerLabel') });
  for (const leaf of ordered) {
    const isCorrect = leaf === correct;
    const button = el(
      'button',
      {
        type: 'button',
        class: 'choice country-choice',
        'data-testid': `country-choice-${buttons.length}`,
        dataset: { country: leaf, correct: String(isCorrect) },
      },
      localizePlace(leaf, lang),
    );
    button.addEventListener('click', () => {
      for (const other of buttons) other.disabled = true;
      button.classList.add(isCorrect ? 'is-correct' : 'is-wrong');
      const correctButton = buttons.find((item) => item.dataset.correct === 'true');
      if (correctButton) correctButton.classList.add('is-correct');
      feedback.hidden = false;
      feedback.dataset.result = isCorrect ? 'correct' : 'wrong';
      feedback.textContent = t(isCorrect ? 'exp.countryCorrect' : 'exp.countryWrong', {
        country: localizePlace(correct, lang),
      });
    });
    buttons.push(button);
    group.appendChild(button);
  }

  return el(
    'section',
    { class: 'country-challenge', 'data-testid': 'country-challenge' },
    el('h3', { class: 'country-heading' }, t('exp.countryHeading')),
    el('p', { class: 'country-note' }, t('exp.countryNote')),
    group,
    feedback,
  );
}

/**
 * 해설 카드: 제목·위치·다시 듣기(횟수 제한 없음)·자세히 듣기·해설·감상 포인트·감상 노트·태그·출처/라이선스·수정 내역·심화 도전.
 * 소리를 못 들어도 이 카드만으로 학습·수집이 가능하다.
 */
export function createExplanationCard(options: ExplanationOptions): ExplanationController {
  const { stamp } = options;
  const lang = getLanguage();
  const seq = ++expSeq;
  const titleId = `exp-title-${seq}`;
  const compact = options.compact === true;
  const headingTag = options.headingLevel ?? (compact ? 'h3' : 'h2');

  // 새 해설 카드를 열면 이전 카드의 듣기 도구 설정을 기본값으로 되돌린다.
  setPlayerRate(1);
  setPlayerLoopRange(null);

  const listen = createListenCard({
    stamp,
    mode: 'unlimited',
    testIdPrefix: options.replayTestIdPrefix ?? 'replay',
  });

  const mapSvg = createRegionMap({
    highlight: stamp.region,
    showLabels: false,
    className: 'explanation-map',
    description: t('exp.mapAlt', { region: regionName(stamp.region, lang) }),
  });

  const meta = el(
    'div',
    { class: 'explanation-meta' },
    el(
      'p',
      { class: 'explanation-badges' },
      regionBadge(stamp.region),
      el('span', { class: 'place-chip' }, placeTypeName(stamp.placeType, lang)),
      stamp.isSample ? sampleBadge() : null,
    ),
    el(headingTag, { class: 'explanation-title', id: titleId, 'data-testid': 'explanation-title' }, stampText(stamp, 'title', lang)),
    el('p', { class: 'explanation-location' }, stampLocation(stamp, lang)),
  );

  const hero = el('div', { class: 'explanation-hero' }, mapSvg, meta);

  const replayBlock = el('div', { class: 'explanation-replay' }, listen.element);
  const practice = compact ? null : buildPracticeBlock(stamp.durationSec);

  const facts = el(
    'dl',
    { class: 'explanation-facts' },
    el(
      'div',
      { class: 'fact' },
      el('dt', {}, t('exp.what')),
      el('dd', { 'data-testid': 'explanation-description' }, stampText(stamp, 'description', lang)),
    ),
    el(
      'div',
      { class: 'fact' },
      el('dt', {}, t('exp.point')),
      el('dd', { 'data-testid': 'explanation-point' }, stampText(stamp, 'listeningPoint', lang)),
    ),
  );

  const noteBlock = createListenNoteEditor(stamp.id, { compact });

  const tagList = el('p', { class: 'tag-list', dataset: { region: stamp.region } });
  tagList.appendChild(el('span', { class: 'sr-only' }, t('exp.tagsSr')));
  for (const tag of stamp.tags) {
    tagList.appendChild(el('span', { class: 'tag' }, `#${stampTagLabel(tag, lang)}`));
  }

  const licenseLine = el(
    'p',
    { class: 'license-line', 'data-testid': 'license-line' },
    el('strong', {}, t('exp.source')),
    `${stamp.license} · ${creatorName(stamp.creator, lang)}${stamp.recordedAt ? ` · ${stamp.recordedAt}` : ''}`,
  );
  const sourceBlock = el(
    'div',
    { class: 'source-block' },
    licenseLine,
    stamp.sourceUrl
      ? el('p', { class: 'source-url' }, el('strong', {}, t('exp.sourceUrl')), stamp.sourceUrl)
      : null,
    el('p', { class: 'modified-line', 'data-testid': 'modified-line' }, el('strong', {}, t('exp.modified')), modifiedNote(stamp.modifiedNote, lang)),
    el('p', { class: 'map-disclaimer' }, t('exp.mapDisclaimer')),
  );

  const countryChallenge = compact ? null : buildCountryChallenge(stamp, lang);

  const collectedNote = options.collectedNote
    ? el('p', { class: 'collected-note', 'data-testid': 'collected-note' }, options.collectedNote)
    : null;

  let nextButton: HTMLButtonElement | null = null;
  if (options.nextAction) {
    const action = options.nextAction;
    nextButton = el(
      'button',
      {
        type: 'button',
        class: `btn btn-primary btn-lg btn-next${action.pulse ? ' btn-pulse' : ''}`,
        'data-testid': action.testId ?? 'next-button',
        onclick: action.onClick,
      },
      action.label,
      icon('arrow', 20),
    );
  }

  const footnote = compact ? null : el('p', { class: 'explain-footnote' }, t('quiz.footnote'));

  const article = el(
    'article',
    {
      class: `explanation-card${compact ? ' is-compact' : ''}`,
      'data-testid': 'explanation-card',
      'aria-labelledby': titleId,
    },
    options.banner ?? null,
    hero,
    replayBlock,
    practice ? practice.element : null,
    facts,
    noteBlock,
    tagList,
    sourceBlock,
    countryChallenge,
    collectedNote,
    nextButton,
    footnote,
  );

  return {
    element: article,
    listen,
    destroy() {
      listen.destroy();
      practice?.destroy();
      setPlayerRate(1);
      setPlayerLoopRange(null);
      if (getPlayerRate() !== 1) setPlayerRate(1);
      stopClip();
    },
  };
}
