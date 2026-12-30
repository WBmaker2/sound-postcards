import type { View } from '../app/view';
import { ALL_PACKS, getPackById, MAIN_PACK_ID } from '../data/theme-packs';
import { getLanguage, t } from '../i18n';
import {
  creatorName,
  licenseName,
  modifiedNote,
  packLicenseSummary,
  packShortName,
  packTitle,
  placeTypeName,
  stampLocation,
  stampText,
} from '../i18n/content';
import { el, icon } from './dom';
import { regionBadge } from './region-ui';

export function renderLicensesView(params: URLSearchParams = new URLSearchParams()): View {
  const lang = getLanguage();
  const selectedPack = getPackById(params.get('pack'));
  const isMain = selectedPack.packId === MAIN_PACK_ID;
  const selectedShort = packShortName(selectedPack, lang);
  const selectedTitle = packTitle(selectedPack, lang);
  const root = el('div', { class: 'view view-licenses' });
  const container = el('div', { class: 'container narrow-container' });
  root.appendChild(container);

  const topbar = el(
    'header',
    { class: 'topbar' },
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, t('nav.home'))),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, t('lic.title'))),
    el(
      'span',
      { class: 'topbar-note' },
      t('lic.topNote', {
        packs: ALL_PACKS.length,
        stamps: ALL_PACKS.reduce((sum, pack) => sum + pack.stamps.length, 0),
      }),
    ),
  );
  container.appendChild(topbar);

  // 팩 선택 (해시 링크라 다시 열어도 팩이 유지된다)
  const packChips = el('div', { class: 'filter-chips', role: 'group', 'aria-label': t('lic.packAria') });
  for (const pack of ALL_PACKS) {
    const active = pack.packId === selectedPack.packId;
    const href = pack.packId === MAIN_PACK_ID ? '#/licenses' : `#/licenses?pack=${pack.packId}`;
    packChips.appendChild(
      el(
        'a',
        {
          class: `filter-chip${active ? ' is-active' : ''}`,
          href,
          'aria-current': active ? 'page' : 'false',
          'data-testid': `license-pack-${pack.packId}`,
        },
        el('span', { class: 'filter-label' }, pack.packId === MAIN_PACK_ID ? t('lic.mainPack') : packShortName(pack, lang)),
        el('span', { class: 'filter-count' }, `${pack.stamps.length}`),
      ),
    );
  }
  container.appendChild(packChips);

  const content = el('div', { class: 'licenses-body' });

  if (selectedPack.isSample) {
    content.appendChild(
      el(
        'section',
        { class: 'sample-banner', 'data-testid': 'sample-pack-banner' },
        el('span', { class: 'sample-badge' }, t('common.sampleBadge')),
        el(
          'div',
          {},
          el('h2', {}, t('lic.sampleHeading')),
          el('p', {}, t('lic.sampleBody', { pack: selectedShort, count: selectedPack.stamps.length })),
        ),
      ),
    );
  }

  // ── 팩 요약 ─────────────────────────────────────────────
  content.appendChild(
    el(
      'section',
      { class: 'license-section', 'aria-labelledby': 'license-summary-heading' },
      el('h2', { id: 'license-summary-heading' }, t('lic.summaryHeading')),
      el('p', { class: 'license-pack-title' }, `${selectedTitle} (${selectedPack.packId})`),
      el('p', {}, packLicenseSummary(selectedPack, lang)),
      el(
        'ul',
        { class: 'license-rules' },
        el('li', {}, t('lic.rule1')),
        el('li', {}, t('lic.rule2')),
        el('li', {}, t('lic.rule3')),
        el('li', {}, t('lic.rule4')),
        el('li', {}, t('lic.rule5')),
      ),
      el(
        'p',
        { class: 'license-doc-link' },
        t('lic.docPre'),
        el('a', { href: './audio/LICENSE.md', target: '_blank', rel: 'noopener' }, 'public/audio/LICENSE.md'),
        t('lic.docPost'),
      ),
    ),
  );

  // ── 우표 표 ─────────────────────────────────────────────
  const rows = selectedPack.stamps.map((stamp) => {
    return el(
      'tr',
      { 'data-testid': 'license-row', dataset: { stamp: stamp.id } },
      el(
        'th',
        { scope: 'row' },
        el('span', { class: 'license-stamp-title' }, stampText(stamp, 'title', lang)),
        stamp.isSample ? el('span', { class: 'sample-badge sample-badge-small' }, t('common.sampleBadge')) : null,
      ),
      el('td', {}, el('span', { class: 'table-region' }, regionBadge(stamp.region))),
      el('td', {}, stampLocation(stamp, lang)),
      el('td', {}, el('span', { class: 'license-code', title: licenseName(stamp.license, lang) }, stamp.license)),
      el('td', {}, creatorName(stamp.creator, lang)),
      el('td', { class: 'td-url' }, stamp.sourceUrl ? stamp.sourceUrl : el('span', { class: 'muted' }, t('lic.noSource'))),
      el(
        'td',
        {},
        modifiedNote(stamp.modifiedNote, lang),
        el('span', { class: 'license-place' }, ` · ${placeTypeName(stamp.placeType, lang)}`),
      ),
    );
  });

  const table = el(
    'table',
    { class: 'license-table' },
    el('caption', { class: 'sr-only' }, t('lic.tableCaption', { pack: selectedShort, count: selectedPack.stamps.length })),
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        el('th', { scope: 'col' }, t('lic.colTitle')),
        el('th', { scope: 'col' }, t('lic.colRegion')),
        el('th', { scope: 'col' }, t('lic.colLocation')),
        el('th', { scope: 'col' }, t('lic.colLicense')),
        el('th', { scope: 'col' }, t('lic.colCreator')),
        el('th', { scope: 'col' }, t('lic.colSource')),
        el('th', { scope: 'col' }, t('lic.colModified')),
      ),
    ),
    el('tbody', {}, ...rows),
  );

  content.appendChild(
    el(
      'section',
      { class: 'license-section', 'aria-labelledby': 'license-table-heading' },
      el(
        'h2',
        { id: 'license-table-heading' },
        isMain ? t('lic.tableHeadingMain') : t('lic.tableHeadingTheme', { pack: selectedShort }),
      ),
      el('p', {}, t('lic.tableIntro')),
      el(
        'div',
        {
          class: 'table-scroll',
          tabindex: '0',
          role: 'region',
          'aria-label': t('lic.tableScrollAria', { pack: selectedShort }),
        },
        table,
      ),
    ),
  );

  // ── 앱 라이선스 안내 ─────────────────────────────────────
  const appItems: Array<[string, string]> = [
    [t('lic.appMapTerm'), t('lic.appMapText')],
    [t('lic.appFontTerm'), t('lic.appFontText')],
    [t('lic.appOssTerm'), t('lic.appOssText')],
    [t('lic.appPrivacyTerm'), t('lic.appPrivacyText')],
  ];
  content.appendChild(
    el(
      'section',
      { class: 'license-section', 'aria-labelledby': 'app-license-heading' },
      el('h2', { id: 'app-license-heading' }, t('lic.appHeading')),
      el(
        'dl',
        { class: 'license-dl' },
        ...appItems.map(([term, text]) => el('div', {}, el('dt', {}, term), el('dd', {}, text))),
      ),
    ),
  );

  container.appendChild(content);
  return { el: root };
}
