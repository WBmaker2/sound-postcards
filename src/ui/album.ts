import { confirmModal } from '../app/modal';
import { store } from '../app/store';
import { showToast } from '../app/toast';
import type { View } from '../app/view';
import { getPackById, MAIN_PACK_ID, packDisplayName } from '../data/theme-packs';
import { getRegion, REGIONS } from '../domain/regions';
import type { RegionId, SoundStamp, StampPack } from '../domain/types';
import { el, icon } from './dom';
import { openStampDetailModal } from './modals';
import { createOfflinePackPanel, type OfflinePackPanelController } from './offline-pack';
import { createRegionMap } from './region-map';
import { regionSwatch } from './region-ui';

type Filter = RegionId | 'all';

function buildStampSlot(stamp: SoundStamp, collected: boolean): HTMLElement {
  const region = getRegion(stamp.region);
  if (!collected) {
    return el(
      'button',
      {
        type: 'button',
        class: 'stamp-slot is-locked',
        disabled: true,
        'data-testid': `stamp-locked-${stamp.id}`,
        dataset: { region: region.id },
        'aria-label': `${region.label} 권역, 아직 모으지 않은 우표`,
      },
      el('span', { class: 'stamp-locked-art', 'aria-hidden': 'true' }, '?'),
      el('span', { class: 'stamp-locked-text' }, '아직 모으지 않은 우표'),
      el('span', { class: 'stamp-locked-region' }, `${region.label} · ${region.patternLabel}`),
    );
  }
  return el(
    'button',
    {
      type: 'button',
      class: 'stamp-slot is-collected',
      'data-testid': `stamp-${stamp.id}`,
      dataset: { region: region.id },
      'aria-label': `${region.label} 권역 우표, ${stamp.title}. 모은 우표. 눌러서 자세히 보기`,
      onclick: () => openStampDetailModal(stamp),
    },
    el(
      'span',
      { class: `stamp-head pattern-${region.pattern}` },
      el('span', { class: 'stamp-region-badge' }, region.label),
      el('span', { class: 'stamp-mark', 'aria-hidden': 'true' }, '10초'),
    ),
    el('span', { class: 'stamp-title' }, stamp.title),
    el('span', { class: 'stamp-loc' }, `${stamp.country} · ${stamp.city}`),
    el(
      'span',
      { class: 'stamp-foot' },
      icon('check', 15),
      el('span', {}, '모은 우표'),
    ),
  );
}

export function renderAlbumView(params: URLSearchParams = new URLSearchParams()): View {
  const pack: StampPack = getPackById(params.get('pack'));
  const isMain = pack.packId === MAIN_PACK_ID;
  const maxCount = pack.stamps.length;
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
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, '홈')),
    el(
      'div',
      { class: 'topbar-title-wrap' },
      el('h1', { class: 'topbar-title' }, isMain ? '우표첩' : pack.title),
      isMain ? null : el('span', { class: 'topbar-note topbar-subnote' }, '테마 소리 팩 우표첩'),
    ),
    progressSpan,
  );

  // ── 요약 ────────────────────────────────────────────────
  const summaryBig = el('p', { class: 'album-summary-big' });
  const summaryText = el('p', { class: 'album-summary-text' });
  const summary = el(
    'section',
    { class: 'album-summary', 'aria-label': '우표첩 요약' },
    el(
      'div',
      { class: 'album-summary-copy' },
      el('p', { class: 'eyebrow' }, isMain ? '해설을 본 우표가 한 장씩 붙어요' : `${packDisplayName(pack)} · 해설을 본 우표가 한 장씩 붙어요`),
      summaryBig,
      summaryText,
    ),
    el('div', { class: 'album-summary-map', 'aria-hidden': 'true' }, createRegionMap({ showLabels: false })),
  );

  // ── 권역 필터 ───────────────────────────────────────────
  const filtersWrap = el('div', {
    class: 'filter-chips',
    role: 'group',
    'aria-label': '권역 필터',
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
  addFilterButton('all', '전체', null);
  for (const region of packRegions) {
    addFilterButton(region.id, region.label, regionSwatch(region.id));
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
    el('span', {}, '내 우표 보기 '),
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
    el('span', {}, '우표첩 초기화'),
  );
  const actions = el(
    'section',
    { class: 'album-actions', 'aria-label': '우표첩 관리와 오프라인 저장' },
    el('div', { class: 'album-actions-row' }, myLink, resetButton),
    offlinePanel ? offlinePanel.element : null,
    isMain
      ? el(
          'p',
          { class: 'album-reset-note' },
          '‘우표첩 초기화’는 기본 팩에서 모은 우표만 지워요. 테마 팩 우표첩·내 우표(녹음)·설정은 그대로 남아요.',
        )
      : el(
          'p',
          { class: 'album-reset-note', 'data-testid': 'theme-offline-note' },
          '이 테마 팩의 소리는 한 번 들으면 이 기기에 자동으로 저장돼요. 기본 팩 30개는 설정에서 ‘오프라인 소리 팩 저장’으로 한 번에 받을 수 있어요.',
        ),
  );

  container.append(topbar, summary, filtersWrap, gridWrap, actions);

  function paintSummary(): void {
    const total = store.totalCollectedInPack(pack);
    progressSpan.textContent = `${total} / ${maxCount}`;
    summaryBig.textContent = `${total} / ${maxCount}`;
    if (total === 0) {
      summaryText.textContent = isMain
        ? '아직 모은 우표가 없어요. 세계 소리 여행에서 첫 우표를 붙여 보세요.'
        : `아직 모은 우표가 없어요. ${pack.title} 여행을 시작해 첫 우표를 붙여 보세요.`;
    } else if (total >= maxCount) {
      summaryText.textContent = `${maxCount}칸을 모두 채웠어요! 모은 우표를 눌러 언제든 다시 들을 수 있어요.`;
    } else {
      summaryText.textContent = `우표 ${total}개를 모았어요. 남은 ${maxCount - total}칸도 하나씩 채워 보세요.`;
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
              el('span', {}, region.label),
            ),
            el(
              'span',
              { class: 'album-region-count' },
              `${counts.collected} / ${counts.total}`,
              el('span', { class: 'album-region-pattern' }, ` · ${region.patternLabel}`),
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
      showToast('초기화할 우표가 없어요.');
      return;
    }
    const confirmed = await confirmModal({
      title: isMain ? '우표첩을 초기화할까요?' : `${pack.title} 우표를 초기화할까요?`,
      body: isMain
        ? `모은 우표 ${total}개를 모두 지울까요? 내 우표(녹음)와 설정은 그대로 남아요. 이 작업은 되돌릴 수 없어요.`
        : `이 테마 팩에서 모은 우표 ${total}개를 모두 지울까요? 다른 우표첩과 내 우표(녹음), 설정은 그대로 남아요. 이 작업은 되돌릴 수 없어요.`,
      confirmLabel: isMain ? '우표첩 비우기' : '테마 우표 비우기',
      cancelLabel: '취소',
      danger: true,
      testId: 'album-reset',
    });
    if (!confirmed) return;
    store.clearPackCollection(pack.packId);
    paintAll();
    showToast('우표첩을 비웠어요. 내 우표와 설정은 그대로예요.', 'success');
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
