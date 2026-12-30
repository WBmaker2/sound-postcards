import type { SoundStamp } from '../domain/types';
import { getLanguage, t } from '../i18n';
import {
  creatorName,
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

/**
 * 해설 카드: 제목·위치·다시 듣기(횟수 제한 없음)·해설·감상 포인트·감상 노트·태그·출처/라이선스·수정 내역.
 * 소리를 못 들어도 이 카드만으로 학습·수집이 가능하다.
 */
export function createExplanationCard(options: ExplanationOptions): ExplanationController {
  const { stamp } = options;
  const lang = getLanguage();
  const seq = ++expSeq;
  const titleId = `exp-title-${seq}`;
  const compact = options.compact === true;
  const headingTag = options.headingLevel ?? (compact ? 'h3' : 'h2');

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
