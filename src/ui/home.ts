import { clearCurrentSession } from '../app/session';
import { navigate } from '../app/router';
import { store } from '../app/store';
import { stampsPack } from '../data/stamps-pack';
import { THEME_PACKS } from '../data/theme-packs';
import { formatLocalDate, todayStamp } from '../domain/stamps';
import type { StampPack } from '../domain/types';
import { getLanguage, t, type MessageKey } from '../i18n';
import { formatDateLong, packShortName, regionName } from '../i18n/content';
import { openHelpModal, openUpdatesModal } from './modals';
import { el, icon, type Child } from './dom';
import { createRegionMap } from './region-map';
import { regionSwatch } from './region-ui';

function brandMark(): HTMLElement {
  return el(
    'div',
    { class: 'brand' },
    el('span', { class: 'brand-stamp', 'aria-hidden': 'true' }, getLanguage() === 'en' ? '10s' : '10초'),
    el(
      'span',
      { class: 'brand-text' },
      el('span', { class: 'brand-kicker' }, getLanguage() === 'en' ? '10-SECOND SOUND POSTCARDS' : 'SOUND POSTCARDS'),
      el('span', { class: 'brand-name' }, t('app.name')),
    ),
  );
}

/** 홈 상단 머리글 */
export function siteHeader(options: { showUtils?: boolean } = {}): HTMLElement {
  const utils = el('div', { class: 'site-utils' });
  if (options.showUtils !== false) {
    utils.appendChild(
      el(
        'a',
        { class: 'btn btn-ghost btn-small', href: '#/settings', 'data-testid': 'header-settings' },
        icon('gear', 18),
        el('span', {}, t('home.settings')),
      ),
    );
    utils.appendChild(
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-ghost btn-small',
          'data-testid': 'header-help',
          onclick: () => openHelpModal(),
        },
        icon('help', 18),
        el('span', {}, t('home.help')),
      ),
    );
  }
  return el('header', { class: 'site-header' }, brandMark(), utils);
}

export function renderHomeView(): { el: HTMLElement; cleanup?: () => void } {
  const lang = getLanguage();
  const now = new Date();
  const dateStr = formatLocalDate(now);
  const today = todayStamp(stampsPack.stamps, dateStr);
  const collectedToday = store.hasCollected(today.id);
  const total = store.totalCollected();
  const allCollected = total === stampsPack.stamps.length;

  const startTrip = () => {
    clearCurrentSession();
    navigate('#/quiz?mode=trip');
  };
  const startToday = () => {
    clearCurrentSession();
    navigate('#/quiz?mode=today');
  };

  const header = siteHeader();

  // ── 히어로 + 오늘의 우표 ─────────────────────────────────
  const heroActions = el(
    'div',
    { class: 'hero-actions' },
    el(
      'button',
      { type: 'button', class: 'btn btn-primary btn-lg btn-pulse', 'data-testid': 'start-trip', onclick: startTrip },
      icon('globe', 22),
      el('span', {}, t('home.startTrip')),
    ),
    el(
      'a',
      { class: 'btn btn-secondary btn-lg', href: '#/album', 'data-testid': 'go-album' },
      el('span', {}, t('home.viewAlbum')),
      el('span', { class: 'btn-count' }, `${total} / 30`),
    ),
    el(
      'a',
      { class: 'btn btn-secondary btn-lg', href: '#/my', 'data-testid': 'go-my' },
      icon('mic', 20),
      el('span', {}, t('home.recordMySound')),
    ),
  );

  const featureChips = el(
    'ul',
    { class: 'hero-facts', 'aria-label': t('home.factsAria') },
    el('li', {}, icon('check', 16), t('home.factNoScore')),
    el('li', {}, icon('check', 16), t('home.factNoServer')),
    el('li', {}, icon('check', 16), t('home.factNoSound')),
  );

  const heroCopy = el(
    'div',
    { class: 'hero-copy' },
    el('p', { class: 'eyebrow' }, t('app.tagline')),
    el('h1', { class: 'hero-title' }, t('app.name')),
    el('p', { class: 'hero-lead' }, t('home.lead')),
    heroActions,
    featureChips,
  );

  const todayCard = el(
    'aside',
    { class: 'today-wrap', 'aria-labelledby': 'today-heading' },
    el(
      'div',
      { class: 'today-card' },
      el(
        'div',
        { class: 'today-head' },
        el('span', { class: 'today-kicker' }, t('home.todayKicker')),
        el('span', { class: 'today-date', 'data-testid': 'today-date' }, formatDateLong(now, lang)),
      ),
      el('div', { class: 'today-map' }, createRegionMap({ showLabels: false, className: 'today-map-svg' })),
      el(
        'h2',
        { class: 'today-question', id: 'today-heading', 'data-testid': 'today-heading' },
        collectedToday ? t('home.todayQuestionDone') : t('home.todayQuestionNew'),
      ),
      el('p', { class: 'today-hint' }, collectedToday ? t('home.todayHintDone') : t('home.todayHintNew')),
      el(
        'button',
        {
          type: 'button',
          class: `btn btn-lg ${collectedToday ? 'btn-secondary' : 'btn-gold btn-pulse'}`,
          'data-testid': 'today-cta',
          onclick: startToday,
        },
        collectedToday ? t('home.todayCtaDone') : t('home.todayCtaNew'),
        icon('arrow', 20),
      ),
      el('p', { class: 'today-foot' }, collectedToday ? t('home.todayFootDone') : t('home.todayFootNew')),
    ),
  );

  const hero = el('section', { class: 'hero', 'aria-label': t('home.heroAria') }, heroCopy, todayCard);

  // ── 우표첩 진행 ──────────────────────────────────────────
  const ticks = el('div', { class: 'progress-ticks', 'aria-hidden': 'true' });
  stampsPack.stamps.forEach((stamp) => {
    const filled = store.hasCollected(stamp.id);
    ticks.appendChild(
      el('span', {
        class: `progress-tick${filled ? ' is-filled' : ''}`,
        dataset: { region: stamp.region },
      }),
    );
  });

  const progressCard = el(
    'div',
    { class: 'progress-card' },
    el(
      'div',
      { class: 'progress-top' },
      el(
        'p',
        { class: 'progress-big' },
        el('strong', { 'data-testid': 'home-progress-count' }, String(total)),
        el('span', { class: 'progress-total' }, ' / 30'),
      ),
      el(
        'p',
        { class: 'progress-caption' },
        allCollected
          ? t('home.progressCaptionAll')
          : total === 0
            ? t('home.progressCaptionNone')
            : t('home.progressCaptionSome'),
      ),
    ),
    ticks,
    el(
      'ul',
      { class: 'region-progress-list', 'aria-label': t('home.regionProgressAria') },
      ...REGION_PROGRESS_ITEMS(lang),
    ),
  );

  const progressSection = el(
    'section',
    { class: 'section home-progress', 'aria-labelledby': 'progress-heading' },
    el(
      'div',
      { class: 'section-head' },
      el('h2', { id: 'progress-heading' }, t('home.progressHeading')),
      el('a', { class: 'text-link', href: '#/album' }, t('home.progressLink')),
    ),
    progressCard,
  );

  // ── 테마 소리 팩 ─────────────────────────────────────────
  const themeMeta: Record<string, { icon: 'waves' | 'leaf' | 'city' | 'music'; tone: string; descKey: MessageKey }> = {
    'theme-ocean-v1': { icon: 'waves', tone: 'ocean', descKey: 'theme.ocean.desc' },
    'theme-forest-v1': { icon: 'leaf', tone: 'forest', descKey: 'theme.forest.desc' },
    'theme-city-v1': { icon: 'city', tone: 'city', descKey: 'theme.city.desc' },
    'theme-festival-v1': { icon: 'music', tone: 'festival', descKey: 'theme.festival.desc' },
  };
  const themeCards = THEME_PACKS.map((pack: StampPack) => {
    const meta = themeMeta[pack.packId] ?? { icon: 'music' as const, tone: 'music', descKey: 'theme.festival.desc' as MessageKey };
    const themeTotal = store.totalCollectedInPack(pack);
    const max = pack.stamps.length;
    const themeTicks = el('div', { class: 'progress-ticks theme-ticks', 'aria-hidden': 'true' });
    for (const stamp of pack.stamps) {
      themeTicks.appendChild(
        el('span', {
          class: `progress-tick${store.hasCollectedInPack(pack.packId, stamp.id) ? ' is-filled' : ''}`,
          dataset: { region: stamp.region },
        }),
      );
    }
    return el(
      'article',
      {
        class: 'theme-card',
        dataset: { tone: meta.tone },
        'data-testid': `theme-card-${pack.packId}`,
        'aria-labelledby': `theme-title-${pack.packId}`,
      },
      el(
        'div',
        { class: 'theme-card-head' },
        el('span', { class: 'theme-icon', 'aria-hidden': 'true' }, icon(meta.icon, 26)),
        el(
          'div',
          { class: 'theme-card-copy' },
          el('h3', { id: `theme-title-${pack.packId}`, class: 'theme-title' }, packShortName(pack, lang)),
          el('p', { class: 'theme-desc' }, t(meta.descKey)),
        ),
      ),
      themeTicks,
      el(
        'div',
        { class: 'theme-card-foot' },
        el(
          'p',
          { class: 'theme-progress-text' },
          `${t('home.themeProgress')} `,
          el('strong', { 'data-testid': `theme-progress-${pack.packId}` }, `${themeTotal} / ${max}`),
        ),
        el(
          'div',
          { class: 'theme-actions' },
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-primary btn-small',
              'data-testid': `theme-start-${pack.packId}`,
              onclick: () => {
                clearCurrentSession();
                navigate(`#/quiz?mode=trip&pack=${pack.packId}`);
              },
            },
            t('home.themeStart'),
            icon('arrow', 16),
          ),
          el(
            'a',
            {
              class: 'btn btn-secondary btn-small',
              href: `#/album?pack=${pack.packId}`,
              'data-testid': `theme-album-${pack.packId}`,
            },
            t('home.themeAlbum'),
          ),
        ),
      ),
    );
  });
  const themeSection = el(
    'section',
    { class: 'section theme-section', 'aria-labelledby': 'theme-heading' },
    el(
      'div',
      { class: 'section-head' },
      el('h2', { id: 'theme-heading' }, t('home.themeHeading')),
      el('p', { class: 'section-sub' }, t('home.themeSub')),
    ),
    el('div', { class: 'theme-grid' }, ...themeCards),
  );

  // ── 이렇게 놀아요 ────────────────────────────────────────
  const howSteps: Array<[string, string, string]> = [
    ['01', t('home.how1Title'), t('home.how1Text')],
    ['02', t('home.how2Title'), t('home.how2Text')],
    ['03', t('home.how3Title'), t('home.how3Text')],
  ];
  const howSection = el(
    'section',
    { class: 'section how', 'aria-labelledby': 'how-heading' },
    el('div', { class: 'section-head' }, el('h2', { id: 'how-heading' }, t('home.howHeading'))),
    el(
      'ol',
      { class: 'how-grid' },
      ...howSteps.map(([num, title, text]) =>
        el(
          'li',
          { class: 'how-card' },
          el('span', { class: 'how-num', 'aria-hidden': 'true' }, num),
          el('h3', {}, title),
          el('p', {}, text),
        ),
      ),
    ),
  );

  // ── 안내 링크 ────────────────────────────────────────────
  const footerLinks: Child[] = [
    el('a', { href: '#/licenses', 'data-testid': 'go-licenses' }, t('home.licenses')),
    el('a', { href: '#/teacher', 'data-testid': 'go-teacher' }, t('home.teacher')),
    el('a', { href: '#/calendar', 'data-testid': 'go-calendar' }, t('home.calendar')),
    el(
      'button',
      { type: 'button', class: 'link-btn', 'data-testid': 'open-updates', onclick: () => openUpdatesModal() },
      t('home.updates'),
    ),
    el(
      'button',
      { type: 'button', class: 'link-btn', 'data-testid': 'open-help', onclick: () => openHelpModal() },
      t('home.help'),
    ),
    el('a', { href: '#/settings' }, t('home.settings')),
  ];
  const footer = el(
    'footer',
    { class: 'home-footer' },
    el('nav', { class: 'footer-links', 'aria-label': t('home.footerAria') }, ...footerLinks),
    el('p', { class: 'footer-note' }, t('home.footerNote')),
    el('p', { class: 'footer-version' }, t('home.footerVersion')),
  );

  const view = el(
    'div',
    { class: 'view view-home' },
    el('div', { class: 'container' }, header, hero, progressSection, themeSection, howSection, footer),
  );

  return { el: view };
}

/** 권역별 진행 칩 (현재 언어의 권역 이름 사용) */
function REGION_PROGRESS_ITEMS(lang: ReturnType<typeof getLanguage>): HTMLLIElement[] {
  const progress = store.regionProgress();
  return REGIONS_FOR_PROGRESS.map((regionId) => {
    const counts = progress[regionId];
    const complete = counts.collected === counts.total;
    return el(
      'li',
      {
        class: `region-progress-chip${complete ? ' is-complete' : ''}`,
        dataset: { region: regionId },
        'data-testid': `home-region-${regionId}`,
      },
      regionSwatch(regionId),
      el('span', { class: 'region-chip-label' }, regionName(regionId, lang)),
      el('strong', { class: 'region-chip-count' }, `${counts.collected} / ${counts.total}`),
    );
  });
}

const REGIONS_FOR_PROGRESS = [
  'east-asia',
  'southeast-south-asia',
  'europe',
  'africa',
  'americas',
  'oceania',
] as const;
