import { confirmModal } from '../app/modal';
import { store } from '../app/store';
import { showToast } from '../app/toast';
import type { View } from '../app/view';
import { getPackById, MAIN_PACK_ID } from '../data/theme-packs';
import { getRegion, REGIONS } from '../domain/regions';
import type { RegionId, SoundStamp, StampPack } from '../domain/types';
import { getLanguage, t } from '../i18n';
import { packShortName, regionName, regionPatternName, stampLocation, stampText } from '../i18n/content';
import { el, icon } from './dom';
import { openStampDetailModal } from './stamp-detail-modal';
import { createOfflinePackPanel, type OfflinePackPanelController } from './offline-pack';
import { createRegionMap } from './region-map';
import { regionSwatch } from './region-ui';

type Filter = RegionId | 'all';

function buildStampSlot(stamp: SoundStamp, collected: boolean): HTMLElement {
  const region = getRegion(stamp.region);
  const lang = getLanguage();
  const name = regionName(region.id, lang);
  if (!collected) {
    return el(
      'button',
      {
        type: 'button',
        class: 'stamp-slot is-locked',
        disabled: true,
        'data-testid': `stamp-locked-${stamp.id}`,
        dataset: { region: region.id },
        'aria-label': t('album.lockedAria', { region: name }),
      },
      el('span', { class: 'stamp-locked-art', 'aria-hidden': 'true' }, '?'),
      el('span', { class: 'stamp-locked-text' }, t('album.lockedText')),
      el('span', { class: 'stamp-locked-region' }, `${name} · ${regionPatternName(region.id, lang)}`),
    );
  }
  return el(
    'button',
    {
      type: 'button',
      class: 'stamp-slot is-collected',
      'data-testid': `stamp-${stamp.id}`,
      dataset: { region: region.id },
      'aria-label': t('album.stampAria', { region: name, title: stampText(stamp, 'title', lang) }),
      onclick: () => openStampDetailModal(stamp),
    },
    el(
      'span',
      { class: `stamp-head pattern-${region.pattern}` },
      el('span', { class: 'stamp-region-badge' }, name),
      el('span', { class: 'stamp-mark', 'aria-hidden': 'true' }, t('album.mark')),
    ),
    el('span', { class: 'stamp-title' }, stampText(stamp, 'title', lang)),
    el('span', { class: 'stamp-loc' }, stampLocation(stamp, lang)),
    el(
      'span',
      { class: 'stamp-foot' },
      icon('check', 15),
      el('span', {}, t('album.collectedFoot')),
    ),
  );
}

export function renderAlbumView(params: URLSearchParams = new URLSearchParams()): View {
  const lang = getLanguage();
  const pack: StampPack = getPackById(params.get('pack'));
  const isMain = pack.packId === MAIN_PACK_ID;
  const maxCount = pack.stamps.length;
  const shortPack = packShortName(pack, lang);
  const packRegions = REGIONS.filter((region) => pack.stamps.some((stamp) => stamp.region === region.id));

  const root = el('div', { class: 'view view-album' });
  const container = el('div', { class: 'container album-container' });
  root.appendChild(container);

  let filter: Filter = 'all';

  // ── 머리글 ──────────────────────────────────────────────
  const progressSpan = el('span', { class: 'topbar-progress', 'data-testid': 'album-progress' });
  const topbar = el(
    'header',
    { class: 'topbar' },
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, t('nav.home'))),
    el(
      'div',
      { class: 'topbar-title-wrap' },
      el('h1', { class: 'topbar-title' }, isMain ? t('album.title') : shortPack),
      isMain ? null : el('span', { class: 'topbar-note topbar-subnote' }, t('album.themeSubnote')),
    ),
    progressSpan,
  );

  // ── 요약 ────────────────────────────────────────────────
  const summaryBig = el('p', { class: 'album-summary-big' });
  const summaryText = el('p', { class: 'album-summary-text' });
  const summary = el(
    'section',
    { class: 'album-summary', 'aria-label': t('album.summaryAria') },
    el(
      'div',
      { class: 'album-summary-copy' },
      el('p', { class: 'eyebrow' }, isMain ? t('album.eyebrowMain') : t('album.eyebrowTheme', { pack: shortPack })),
      summaryBig,
      summaryText,
    ),
    el('div', { class: 'album-summary-map', 'aria-hidden': 'true' }, createRegionMap({ showLabels: false })),
  );

  // ── 권역 필터 ───────────────────────────────────────────
  const filtersWrap = el('div', {
    class: 'filter-chips',
    role: 'group',
    'aria-label': t('album.filtersAria'),
    'data-testid': 'album-filters',
  });
  interface FilterButton {
    id: Filter;
    button: HTMLButtonElement;
    count: HTMLSpanElement;
  }
  const filterButtons: FilterButton[] = [];
  const addFilterButton = (id: Filter, label: string, swatch: Node | null) => {
    const count = el('span', { class: 'filter-count' });
    const button = el(
      'button',
      {
        type: 'button',
        class: 'filter-chip',
        'data-testid': `filter-${id}`,
        'aria-pressed': 'false',
        onclick: () => {
          filter = id;
          paintFilters();
          paintGrid();
        },
      },
      swatch,
      el('span', { class: 'filter-label' }, label),
      count,
    );
    filterButtons.push({ id, button, count });
    filtersWrap.appendChild(button);
  };
  addFilterButton('all', t('album.filterAll'), null);
  for (const region of packRegions) {
    addFilterButton(region.id, regionName(region.id, lang), regionSwatch(region.id));
  }

  // ── 우표 그리드 ─────────────────────────────────────────
  const gridWrap = el('div', {
    class: `album-grid${isMain ? '' : ' is-theme'}`,
    'data-testid': 'album-grid',
  });

  // ── 아래쪽 관리 ─────────────────────────────────────────
  const myCountSpan = el('span');
  const myLink = el(
    'a',
    { class: 'btn btn-secondary', href: '#/my', 'data-testid': 'album-go-my' },
    icon('headphones', 20),
    el('span', {}, t('album.mySounds')),
    myCountSpan,
  );
  const offlinePanel: OfflinePackPanelController | null = isMain
    ? createOfflinePackPanel({ compact: true, testIdPrefix: 'album-offline' })
    : null;
  const resetButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-danger-ghost',
      'data-testid': 'album-reset',
      onclick: () => void handleReset(),
    },
    icon('trash', 18),
    el('span', {}, t('album.reset')),
  );
  const actions = el(
    'section',
    { class: 'album-actions', 'aria-label': t('album.actionsAria') },
    el('div', { class: 'album-actions-row' }, myLink, resetButton),
    offlinePanel ? offlinePanel.element : null,
    isMain
      ? el('p', { class: 'album-reset-note' }, t('album.resetNoteMain'))
      : el('p', { class: 'album-reset-note', 'data-testid': 'theme-offline-note' }, t('album.resetNoteTheme')),
  );

  container.append(topbar, summary, filtersWrap, gridWrap, actions);

  function paintSummary(): void {
    const total = store.totalCollectedInPack(pack);
    progressSpan.textContent = `${total} / ${maxCount}`;
    summaryBig.textContent = `${total} / ${maxCount}`;
    if (total === 0) {
      summaryText.textContent = isMain
        ? t('album.summaryEmptyMain')
        : t('album.summaryEmptyTheme', { pack: shortPack });
    } else if (total >= maxCount) {
      summaryText.textContent = t('album.summaryAll', { max: maxCount });
    } else {
      summaryText.textContent = t('album.summarySome', { total, left: maxCount - total });
    }
  }

  function paintFilters(): void {
    const progress = store.regionProgressForPack(pack);
    const total = store.totalCollectedInPack(pack);
    for (const item of filterButtons) {
      const active = item.id === filter;
      item.button.classList.toggle('is-active', active);
      item.button.setAttribute('aria-pressed', String(active));
      if (item.id === 'all') {
        item.count.textContent = `${total} / ${maxCount}`;
      } else {
        const counts = progress[item.id];
        item.count.textContent = `${counts.collected} / ${counts.total}`;
      }
    }
  }

  function paintGrid(): void {
    gridWrap.replaceChildren();
    const progress = store.regionProgressForPack(pack);
    const regions = filter === 'all' ? packRegions : packRegions.filter((region) => region.id === filter);
    for (const region of regions) {
      const inRegion = pack.stamps.filter((stamp) => stamp.region === region.id);
      const counts = progress[region.id];
      const name = regionName(region.id, lang);
      const grid = el('div', { class: 'stamp-grid' });
      for (const stamp of inRegion) {
        grid.appendChild(buildStampSlot(stamp, store.hasCollectedInPack(pack.packId, stamp.id)));
      }
      gridWrap.appendChild(
        el(
          'section',
          {
            class: 'album-region',
            'data-testid': `album-region-${region.id}`,
            'aria-labelledby': `album-region-heading-${region.id}`,
          },
          el(
            'div',
            { class: 'album-region-head' },
            el(
              'h2',
              { class: 'album-region-title', id: `album-region-heading-${region.id}` },
              regionSwatch(region.id),
              el('span', {}, name),
            ),
            el(
              'span',
              { class: 'album-region-count' },
              `${counts.collected} / ${counts.total}`,
              el('span', { class: 'album-region-pattern' }, ` · ${regionPatternName(region.id, lang)}`),
            ),
          ),
          grid,
        ),
      );
    }
  }

  function paintAll(): void {
    paintSummary();
    paintFilters();
    paintGrid();
    myCountSpan.textContent = `(${store.state.mySounds.length})`;
  }

  async function handleReset(): Promise<void> {
    const total = store.totalCollectedInPack(pack);
    if (total === 0) {
      showToast(t('album.toastNothing'));
      return;
    }
    const confirmed = await confirmModal({
      title: isMain ? t('album.resetTitleMain') : t('album.resetTitleTheme', { pack: shortPack }),
      body: isMain ? t('album.resetBodyMain', { total }) : t('album.resetBodyTheme', { total }),
      confirmLabel: isMain ? t('album.resetConfirmMain') : t('album.resetConfirmTheme'),
      cancelLabel: t('common.cancel'),
      danger: true,
      testId: 'album-reset',
    });
    if (!confirmed) return;
    store.clearPackCollection(pack.packId);
    paintAll();
    showToast(t('album.toastCleared'), 'success');
  }

  paintAll();
  const unsubscribe = store.subscribe(() => {
    myCountSpan.textContent = `(${store.state.mySounds.length})`;
  });
  if (offlinePanel) void offlinePanel.refreshStatus();

  return {
    el: root,
    cleanup() {
      unsubscribe();
      offlinePanel?.destroy();
    },
  };
}
