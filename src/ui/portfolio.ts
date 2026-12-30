import { store } from '../app/store';
import type { View } from '../app/view';
import { formatDuration } from '../domain/my-sounds';
import type { MySoundRecord } from '../domain/types';
import { getLanguage, t, tIn } from '../i18n';
import { formatShortDate, mySoundTagLabel } from '../i18n/content';
import { el, icon } from './dom';

function buildEntry(record: MySoundRecord, index: number, total: number, lang: ReturnType<typeof getLanguage>): HTMLElement {
  const metaParts = [
    tIn(lang, 'portfolio.created', { date: formatShortDate(record.createdAt, lang) }),
    tIn(lang, 'portfolio.length', { dur: formatDuration(record.durationSec) }),
  ];
  const tags = record.tags.map((tag) => `#${mySoundTagLabel(tag, lang)}`).join(' ');
  return el(
    'article',
    { class: 'portfolio-entry', 'data-testid': 'portfolio-entry' },
    el(
      'header',
      { class: 'portfolio-entry-head' },
      el('p', { class: 'portfolio-entry-kicker' }, tIn(lang, 'portfolio.entry', { n: index + 1, total })),
      el('h2', { class: 'portfolio-entry-title' }, record.title),
      el('p', { class: 'portfolio-entry-meta' }, metaParts.join(' · ')),
    ),
    el('p', { class: 'portfolio-entry-desc' }, record.description.trim() || tIn(lang, 'portfolio.descEmpty')),
    record.placeNote.trim()
      ? el('p', { class: 'portfolio-entry-place' }, tIn(lang, 'portfolio.place', { note: record.placeNote.trim() }))
      : null,
    tags ? el('p', { class: 'portfolio-entry-tags' }, tags) : null,
  );
}

/** 나의 소리 포트폴리오: 내 우표 전체를 인쇄용 카드 목록으로 모은다. (서버 전송 없음) */
export function renderPortfolioView(): View {
  const lang = getLanguage();
  const root = el('div', { class: 'view view-portfolio' });
  const container = el('div', { class: 'container narrow-container portfolio-container' });
  root.appendChild(container);

  const topbar = el(
    'header',
    { class: 'topbar no-print' },
    el('a', { class: 'topbar-back', href: '#/my' }, icon('back', 20), el('span', {}, t('nav.mySounds'))),
    el(
      'div',
      { class: 'topbar-title-wrap' },
      el('h1', { class: 'topbar-title' }, t('portfolio.title')),
      el('span', { class: 'topbar-note topbar-subnote' }, t('portfolio.topNote')),
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-primary btn-small',
        'data-testid': 'portfolio-print-top',
        onclick: () => window.print(),
      },
      icon('print', 18),
      el('span', {}, t('portfolio.printTop')),
    ),
  );
  container.appendChild(topbar);

  const intro = el('p', { class: 'portfolio-intro no-print' }, t('portfolio.intro'));
  container.appendChild(intro);

  const count = el('span', { class: 'portfolio-count', 'data-testid': 'portfolio-count' });
  const body = el('div', { class: 'portfolio-body', 'data-testid': 'portfolio-body' });
  const actions = el(
    'div',
    { class: 'portfolio-actions no-print' },
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-primary btn-pulse',
        'data-testid': 'portfolio-print',
        onclick: () => window.print(),
      },
      icon('print', 18),
      el('span', {}, t('portfolio.print')),
    ),
    el('a', { class: 'btn btn-secondary', href: '#/my' }, t('nav.mySounds')),
    el('p', { class: 'portfolio-notice' }, t('portfolio.notice')),
  );

  const cover = el(
    'header',
    { class: 'portfolio-cover' },
    el('p', { class: 'portfolio-kicker' }, t('portfolio.kicker')),
    el('p', { class: 'portfolio-title' }, t('portfolio.title')),
    count,
  );
  container.append(cover, body, actions);
  // 화면용 머리글(topbar)의 h1과 인쇄용 표지의 h1이 중복되지 않도록 화면에서는 표지를 아래에 둔다.
  // (인쇄에서는 topbar가 숨겨지므로 표지 제목만 보인다.)

  function paint(): void {
    body.replaceChildren();
    const records = store.state.mySounds;
    count.textContent = t('portfolio.count', { n: records.length });
    if (!store.state.mySoundsLoaded) {
      body.appendChild(el('p', { class: 'list-status' }, t('my.listLoading')));
      return;
    }
    if (records.length === 0) {
      body.appendChild(
        el(
          'div',
          { class: 'empty-card portfolio-empty', 'data-testid': 'portfolio-empty' },
          el('h2', {}, t('portfolio.emptyTitle')),
          el('p', {}, t('portfolio.emptyBody')),
          el('a', { class: 'btn btn-primary', href: '#/my' }, t('portfolio.emptyBtn')),
        ),
      );
      return;
    }
    const total = records.length;
    records.forEach((record, index) => body.appendChild(buildEntry(record, index, total, lang)));
    body.appendChild(el('p', { class: 'portfolio-foot' }, t('portfolio.foot')));
  }

  paint();
  const unsubscribe = store.subscribe(paint);
  if (!store.state.mySoundsLoaded) void store.loadMySounds();

  return {
    el: root,
    cleanup() {
      unsubscribe();
    },
  };
}
