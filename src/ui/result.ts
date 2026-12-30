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
import { getLanguage, t } from '../i18n';
import { packShortName, stampLocation, stampText } from '../i18n/content';
import { el, icon } from './dom';
import { openStampDetailModal } from './stamp-detail-modal';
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
      el('span', {}, t('nav.home')),
    ),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, title)),
    el('span', { class: 'topbar-note' }, t('result.topNote')),
  );
}

function stepStatus(step: StepState): { label: string; variant: 'correct' | 'wrong' | 'skipped' } {
  if (step.answered && step.correct) return { label: t('result.statusCorrect'), variant: 'correct' };
  if (step.answered) return { label: t('result.statusWrong'), variant: 'wrong' };
  return { label: t('result.statusSkipped'), variant: 'skipped' };
}

function albumHashForPack(pack: StampPack): string {
  return pack.packId === MAIN_PACK_ID ? '#/album' : `#/album?pack=${pack.packId}`;
}

function quizHashForPack(pack: StampPack): string {
  return pack.packId === MAIN_PACK_ID ? '#/quiz?mode=trip' : `#/quiz?mode=trip&pack=${pack.packId}`;
}

export function renderResultView(): View {
  const lang = getLanguage();
  const session = getCurrentSession();
  const root = el('div', { class: 'view view-result' });
  const container = el('div', { class: 'container result-container' });
  root.appendChild(container);

  if (!session || session.mode !== 'trip' || !session.finished) {
    container.appendChild(
      el(
        'section',
        { class: 'empty-card', 'data-testid': 'result-empty' },
        el('h1', {}, t('result.emptyTitle')),
        el('p', {}, t('result.emptyBody')),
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
            t('result.emptyStart'),
            icon('arrow', 20),
          ),
          el('a', { class: 'btn btn-secondary btn-lg', href: '#/home' }, t('result.emptyHome')),
        ),
      ),
    );
    return { el: root };
  }

  const pack = getPackById(session.packId);
  const isMain = pack.packId === MAIN_PACK_ID;
  const shortPack = packShortName(pack, lang);
  container.appendChild(resultTopbar(isMain ? t('result.headingMain') : t('result.headingTheme', { pack: shortPack })));

  const total = session.steps.length;
  const correct = session.totalCorrect;
  const met = session.totalMet;
  const newOnes = session.totalNew;
  const existing = met - newOnes;

  const summary = el(
    'section',
    { class: 'result-hero', 'aria-labelledby': 'result-heading' },
    el('p', { class: 'eyebrow' }, isMain ? t('result.eyebrowMain') : t('result.eyebrowTheme', { pack: shortPack })),
    el(
      'h2',
      { id: 'result-heading', class: 'result-heading' },
      el(
        'span',
        { class: 'result-correct', 'data-testid': 'result-correct' },
        t('result.correct', { total, correct }),
      ),
    ),
    el('p', { class: 'result-collected', 'data-testid': 'result-collected' }, t('result.collected', { met })),
    existing > 0 ? el('p', { class: 'result-existing' }, t('result.existing', { new: newOnes, old: existing })) : null,
    el('p', { class: 'result-save-note' }, t('result.saveNote')),
  );

  const list = el('ol', { class: 'result-list', 'aria-label': t('result.listAria') });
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
          el('h3', { class: 'result-row-title' }, stampText(step.stamp, 'title', lang)),
          el(
            'p',
            { class: 'result-row-meta' },
            regionBadge(step.stamp.region),
            el('span', { class: 'result-row-location' }, stampLocation(step.stamp, lang)),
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
          t('result.detailBtn'),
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
        ? t('result.nextLineMoreMain', { remaining })
        : t('result.nextLineMoreTheme', { pack: shortPack, remaining })
      : isMain
        ? t('result.nextLineAllMain')
        : t('result.nextLineAllTheme', { pack: shortPack });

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
      isMain ? t('result.toAlbumMain') : t('result.toAlbumTheme', { pack: shortPack }),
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
      t('result.tryAgain'),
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
      t('result.homeBtn'),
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
        t('result.shareNote'),
      ),
    ),
  );

  return { el: root };
}
