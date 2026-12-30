import { navigate } from '../app/router';
import {
  beginSession,
  clearCurrentSession,
  getCurrentSession,
  setCurrentSession,
  type StepState,
} from '../app/session';
import { store } from '../app/store';
import type { View } from '../app/view';
import { stampsPack } from '../data/stamps-pack';
import { getPackById, MAIN_PACK_ID } from '../data/theme-packs';
import type { StampPack } from '../domain/types';
import { el, icon } from './dom';
import { openStampDetailModal } from './modals';
import { regionBadge } from './region-ui';

function resultTopbar(title: string): HTMLElement {
  return el(
    'header',
    { class: 'topbar' },
    el(
      'button',
      {
        type: 'button',
        class: 'topbar-back',
        'data-testid': 'result-home-back',
        onclick: () => {
          clearCurrentSession();
          navigate('#/home');
        },
      },
      icon('back', 20),
      el('span', {}, '홈'),
    ),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, title)),
    el('span', { class: 'topbar-note' }, '저장하지 않음'),
  );
}

function stepStatus(step: StepState): { label: string; variant: 'correct' | 'wrong' | 'skipped' } {
  if (step.answered && step.correct) return { label: '정확히 찾았어요', variant: 'correct' };
  if (step.answered) return { label: '아쉽지만 해설로 배웠어요', variant: 'wrong' };
  return { label: '건너뛰고 해설로 배웠어요', variant: 'skipped' };
}

function albumHashForPack(pack: StampPack): string {
  return pack.packId === MAIN_PACK_ID ? '#/album' : `#/album?pack=${pack.packId}`;
}

function quizHashForPack(pack: StampPack): string {
  return pack.packId === MAIN_PACK_ID ? '#/quiz?mode=trip' : `#/quiz?mode=trip&pack=${pack.packId}`;
}

export function renderResultView(): View {
  const session = getCurrentSession();
  const root = el('div', { class: 'view view-result' });
  const container = el('div', { class: 'container result-container' });
  root.appendChild(container);

  if (!session || session.mode !== 'trip' || !session.finished) {
    container.appendChild(
      el(
        'section',
        { class: 'empty-card', 'data-testid': 'result-empty' },
        el('h1', {}, '여행 결과가 없어요'),
        el(
          'p',
          {},
          '여행 결과는 저장하지 않아요. 새로고침했거나 여행을 마치지 않았다면, 세계 소리 여행을 새로 시작해 볼까요?',
        ),
        el(
          'div',
          { class: 'empty-actions' },
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-primary btn-lg btn-pulse',
              'data-testid': 'result-new-trip',
              onclick: () => {
                const next = beginSession('trip', stampsPack, store.collectionFor(MAIN_PACK_ID));
                setCurrentSession(next);
                navigate('#/quiz?mode=trip');
              },
            },
            '세계 소리 여행 시작',
            icon('arrow', 20),
          ),
          el('a', { class: 'btn btn-secondary btn-lg', href: '#/home' }, '홈으로'),
        ),
      ),
    );
    return { el: root };
  }

  const pack = getPackById(session.packId);
  const isMain = pack.packId === MAIN_PACK_ID;
  container.appendChild(resultTopbar(isMain ? '세계 소리 여행 결과' : `${pack.title} 결과`));

  const total = session.steps.length;
  const correct = session.totalCorrect;
  const met = session.totalMet;
  const newOnes = session.totalNew;
  const existing = met - newOnes;

  const summary = el(
    'section',
    { class: 'result-hero', 'aria-labelledby': 'result-heading' },
    el('p', { class: 'eyebrow' }, isMain ? '세계 소리 여행을 마쳤어요' : `${pack.title} 여행을 마쳤어요`),
    el(
      'h2',
      { id: 'result-heading', class: 'result-heading' },
      el('span', { class: 'result-correct', 'data-testid': 'result-correct' }, `${total}개 중 ${correct}개를 정확히 찾았어요`),
    ),
    el('p', { class: 'result-collected', 'data-testid': 'result-collected' }, `우표 ${met}개를 모았어요.`),
    existing > 0
      ? el(
          'p',
          { class: 'result-existing' },
          `이번 여행에서 새로 붙인 우표는 ${newOnes}개이고, 이미 우표첩에 있던 우표 ${existing}개를 다시 만났어요.`,
        )
      : null,
    el(
      'p',
      { class: 'result-save-note' },
      '정확히 찾은 수는 점수로 매기지 않고 어디에도 저장하지 않아요. 해설을 본 우표는 모두 우표첩에 남아요.',
    ),
  );

  const list = el('ol', { class: 'result-list', 'aria-label': '이번 여행에서 만난 우표' });
  session.steps.forEach((step) => {
    const status = stepStatus(step);
    list.appendChild(
      el(
        'li',
        { class: `result-row result-row-${status.variant}`, 'data-testid': 'result-row' },
        el(
          'span',
          { class: 'result-row-mark', 'aria-hidden': 'true' },
          icon(status.variant === 'correct' ? 'check' : status.variant === 'wrong' ? 'globe' : 'speaker', 20),
        ),
        el(
          'div',
          { class: 'result-row-main' },
          el('p', { class: 'result-row-status' }, status.label),
          el('h3', { class: 'result-row-title' }, step.stamp.title),
          el(
            'p',
            { class: 'result-row-meta' },
            regionBadge(step.stamp.region),
            el('span', { class: 'result-row-location' }, `${step.stamp.country} · ${step.stamp.city}`),
          ),
        ),
        el(
          'button',
          {
            type: 'button',
            class: 'btn btn-ghost btn-small',
            'data-testid': 'result-open-detail',
            onclick: () => openStampDetailModal(step.stamp),
          },
          '해설 보기',
        ),
      ),
    );
  });

  // 팩별 남은 우표 안내
  const collected = store.totalCollectedInPack(pack);
  const remaining = pack.stamps.length - collected;
  const nextLine =
    remaining > 0
      ? isMain
        ? `우표첩에는 아직 ${remaining}칸이 비어 있어요. 다음 여행에서 더 채워 볼까요?`
        : `‘${pack.title}’ 우표첩에는 아직 ${remaining}칸이 비어 있어요.`
      : isMain
        ? '우표첩 30칸을 모두 채웠어요! 언제든 다시 들으며 추리해도 좋아요.'
        : `‘${pack.title}’ 12칸을 모두 채웠어요! 언제든 다시 들으며 추리해도 좋아요.`;

  const actions = el(
    'div',
    { class: 'result-actions' },
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-primary btn-lg btn-pulse',
        'data-testid': 'result-to-album',
        onclick: () => {
          clearCurrentSession();
          navigate(albumHashForPack(pack));
        },
      },
      isMain ? '우표첩 보기' : `${pack.title} 우표첩 보기`,
      icon('arrow', 20),
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-secondary btn-lg',
        'data-testid': 'result-new-trip',
        onclick: () => {
          const next = beginSession('trip', pack, store.collectionFor(pack.packId));
          setCurrentSession(next);
          navigate(quizHashForPack(pack));
        },
      },
      '다시 여행하기',
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-secondary btn-lg',
        'data-testid': 'result-to-home',
        onclick: () => {
          clearCurrentSession();
          navigate('#/home');
        },
      },
      '홈으로',
    ),
  );

  container.appendChild(
    el(
      'div',
      { class: 'result-body' },
      summary,
      el('p', { class: 'result-next-line', 'data-testid': 'result-next-line' }, nextLine),
      list,
      actions,
      el(
        'p',
        { class: 'result-share-note' },
        icon('lock', 16),
        '이 결과는 이 화면에서만 보여요. 다른 사람에게 보내거나 공유하는 기능은 없어요.',
      ),
    ),
  );

  return { el: root };
}
