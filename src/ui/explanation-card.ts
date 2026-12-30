import { getRegion } from '../domain/regions';
import { PLACE_TYPE_LABELS } from '../domain/stamps';
import type { SoundStamp } from '../domain/types';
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

/**
 * 해설 카드: 제목·위치·다시 듣기(횟수 제한 없음)·해설·감상 포인트·태그·출처/라이선스·수정 내역.
 * 소리를 못 들어도 이 카드만으로 학습·수집이 가능하다.
 */
export function createExplanationCard(options: ExplanationOptions): ExplanationController {
  const { stamp } = options;
  const seq = ++expSeq;
  const titleId = `exp-title-${seq}`;
  const compact = options.compact === true;
  const headingTag = options.headingLevel ?? (compact ? 'h3' : 'h2');

  const listen = createListenCard({
    stamp,
    mode: 'unlimited',
    idleLabel: '다시 듣기',
    testIdPrefix: options.replayTestIdPrefix ?? 'replay',
  });

  const mapSvg = createRegionMap({
    highlight: stamp.region,
    showLabels: false,
    className: 'explanation-map',
    description: `학습용 단순화 세계 지도. 이 소리는 ${getRegion(stamp.region).label} 권역에 있어요.`,
  });

  const meta = el(
    'div',
    { class: 'explanation-meta' },
    el(
      'p',
      { class: 'explanation-badges' },
      regionBadge(stamp.region),
      el('span', { class: 'place-chip' }, PLACE_TYPE_LABELS[stamp.placeType]),
      stamp.isSample ? sampleBadge() : null,
    ),
    el(headingTag, { class: 'explanation-title', id: titleId, 'data-testid': 'explanation-title' }, stamp.title),
    el('p', { class: 'explanation-location' }, `${stamp.country} · ${stamp.city}`),
  );

  const hero = el('div', { class: 'explanation-hero' }, mapSvg, meta);

  const replayBlock = el(
    'div',
    { class: 'explanation-replay' },
    listen.element,
  );

  const facts = el(
    'dl',
    { class: 'explanation-facts' },
    el(
      'div',
      { class: 'fact' },
      el('dt', {}, '어떤 소리인가요?'),
      el('dd', { 'data-testid': 'explanation-description' }, stamp.description),
    ),
    el(
      'div',
      { class: 'fact' },
      el('dt', {}, '들어 볼 점'),
      el('dd', { 'data-testid': 'explanation-point' }, stamp.listeningPoint),
    ),
  );

  const noteBlock = createListenNoteEditor(stamp.id, { compact });

  const tagList = el('p', { class: 'tag-list', dataset: { region: stamp.region } });
  tagList.appendChild(el('span', { class: 'sr-only' }, '태그: '));
  for (const tag of stamp.tags) {
    tagList.appendChild(el('span', { class: 'tag' }, `#${tag}`));
  }

  const licenseLine = el(
    'p',
    { class: 'license-line', 'data-testid': 'license-line' },
    el('strong', {}, '출처·라이선스 '),
    `${stamp.license} · ${stamp.creator}${stamp.recordedAt ? ` · ${stamp.recordedAt}` : ''}`,
  );
  const sourceBlock = el(
    'div',
    { class: 'source-block' },
    licenseLine,
    stamp.sourceUrl
      ? el('p', { class: 'source-url' }, el('strong', {}, '출처 링크 '), stamp.sourceUrl)
      : null,
    el('p', { class: 'modified-line', 'data-testid': 'modified-line' }, el('strong', {}, '수정 '), stamp.modifiedNote),
    el(
      'p',
      { class: 'map-disclaimer' },
      '※ 지도는 학습용으로 단순화한 권역 표시예요. 정확한 국경을 나타내지 않아요.',
    ),
  );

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

  const footnote = compact
    ? null
    : el(
        'p',
        { class: 'explain-footnote' },
        '해설을 본 우표는 정답과 상관없이 우표첩에 붙어요. 점수와 순위는 저장하지 않아요.',
      );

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
    facts,
    noteBlock,
    tagList,
    sourceBlock,
    collectedNote,
    nextButton,
    footnote,
  );

  return {
    element: article,
    listen,
    destroy() {
      listen.destroy();
    },
  };
}
