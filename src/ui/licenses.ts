import type { View } from '../app/view';
import { ALL_PACKS, getPackById, MAIN_PACK_ID, THEME_PACKS } from '../data/theme-packs';
import { getRegion } from '../domain/regions';
import { LICENSE_LABELS, PLACE_TYPE_LABELS } from '../domain/stamps';
import { el, icon } from './dom';
import { regionBadge } from './region-ui';

export function renderLicensesView(params: URLSearchParams = new URLSearchParams()): View {
  const selectedPack = getPackById(params.get('pack'));
  const isMain = selectedPack.packId === MAIN_PACK_ID;
  const root = el('div', { class: 'view view-licenses' });
  const container = el('div', { class: 'container narrow-container' });
  root.appendChild(container);

  const topbar = el(
    'header',
    { class: 'topbar' },
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, '홈')),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, '라이선스·출처')),
    el('span', { class: 'topbar-note' }, `${ALL_PACKS.length}개 팩 · ${ALL_PACKS.reduce((sum, pack) => sum + pack.stamps.length, 0)}개 우표`),
  );
  container.appendChild(topbar);

  // 팩 선택 (해시 링크라 다시 열어도 팩이 유지된다)
  const packChips = el('div', { class: 'filter-chips', role: 'group', 'aria-label': '라이선스를 볼 팩 선택' });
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
        el('span', { class: 'filter-label' }, pack.packId === MAIN_PACK_ID ? '기본 팩' : pack.title),
        el('span', { class: 'filter-count' }, `${pack.stamps.length}개`),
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
        el('span', { class: 'sample-badge' }, '예시 소리'),
        el(
          'div',
          {},
          el('h2', {}, '지금은 개발용 예시 팩이에요'),
          el(
            'p',
            {},
            `‘${selectedPack.title}’에 들어 있는 소리 ${selectedPack.stamps.length}개는 실제 현장음이 아니라 앱 제작팀이 직접 합성한 개발용 예시 음원이에요. 모든 카드와 이 화면에 ‘예시 소리’ 배지를 붙여 실제 현장음과 섞이지 않게 했어요. 배포용 현장음 팩은 라이선스 확인과 문화 존중 검수를 거쳐 교체할 예정이에요.`,
          ),
        ),
      ),
    );
  }

  // ── 팩 요약 ─────────────────────────────────────────────
  content.appendChild(
    el(
      'section',
      { class: 'license-section', 'aria-labelledby': 'license-summary-heading' },
      el('h2', { id: 'license-summary-heading' }, '음원 라이선스 요약'),
      el('p', { class: 'license-pack-title' }, `${selectedPack.title} (${selectedPack.packId})`),
      el('p', {}, selectedPack.licenseSummary),
      el(
        'ul',
        { class: 'license-rules' },
        el('li', {}, '내장 소리는 CC0-1.0, 퍼블릭 도메인(PD), CC-BY-4.0, 명시적 서면 동의(written-consent)인 것만 써요.'),
        el('li', {}, 'CC-BY-4.0은 저작자 표시와 출처 URL, 변경 표시를 함께 남겨요.'),
        el('li', {}, '서면 동의 음원은 내부 동의 기록 ID(consentRecordId)를 데이터에 남겨요.'),
        el('li', {}, '모든 소리는 10초 이내로 편집하고 시작·끝 50ms 페이드, 피크 -3dBFS 음량 정규화를 거쳤어요. 수정 내역은 아래 표에 있어요.'),
        el('li', {}, `테마 소리 팩 ${THEME_PACKS.length}종은 기본 팩과 같은 스키마·라이선스 규칙을 따르며, 각 12개 우표가 6개 권역에 2개씩 들어 있어요.`),
      ),
      el(
        'p',
        { class: 'license-doc-link' },
        '음원별 라이선스 원문은 ',
        el('a', { href: './audio/LICENSE.md', target: '_blank', rel: 'noopener' }, 'public/audio/LICENSE.md'),
        ' 와 제작 절차 문서 docs/DATA_GUIDE.md에 정리되어 있어요.',
      ),
    ),
  );

  // ── 우표 표 ─────────────────────────────────────────────
  const rows = selectedPack.stamps.map((stamp) => {
    const region = getRegion(stamp.region);
    return el(
      'tr',
      { 'data-testid': 'license-row', dataset: { stamp: stamp.id } },
      el(
        'th',
        { scope: 'row' },
        el('span', { class: 'license-stamp-title' }, stamp.title),
        stamp.isSample ? el('span', { class: 'sample-badge sample-badge-small' }, '예시 소리') : null,
      ),
      el('td', {}, el('span', { class: 'table-region' }, regionBadge(region.id))),
      el('td', {}, `${stamp.country} · ${stamp.city}`),
      el('td', {}, el('span', { class: 'license-code', title: LICENSE_LABELS[stamp.license] }, stamp.license)),
      el('td', {}, stamp.creator),
      el('td', { class: 'td-url' }, stamp.sourceUrl ? stamp.sourceUrl : el('span', { class: 'muted' }, '출처 링크 없음')),
      el('td', {}, stamp.modifiedNote, el('span', { class: 'license-place' }, ` · ${PLACE_TYPE_LABELS[stamp.placeType]}`)),
    );
  });

  const table = el(
    'table',
    { class: 'license-table' },
    el('caption', { class: 'sr-only' }, `${selectedPack.title} 우표 ${selectedPack.stamps.length}개의 제목, 권역, 위치, 라이선스, 기여자, 출처, 수정 내역`),
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        el('th', { scope: 'col' }, '제목'),
        el('th', { scope: 'col' }, '권역'),
        el('th', { scope: 'col' }, '위치(예시)'),
        el('th', { scope: 'col' }, '라이선스'),
        el('th', { scope: 'col' }, '기여자'),
        el('th', { scope: 'col' }, '출처 URL'),
        el('th', { scope: 'col' }, '수정 내역'),
      ),
    ),
    el('tbody', {}, ...rows),
  );

  content.appendChild(
    el(
      'section',
      { class: 'license-section', 'aria-labelledby': 'license-table-heading' },
      el('h2', { id: 'license-table-heading' }, isMain ? '내장 우표 30개 출처 표' : `${selectedPack.title} 출처 표 (12개)`),
      el('p', {}, '제목·권역·위치·라이선스·기여자·출처·수정 내역을 우표마다 확인할 수 있어요.'),
      el(
        'div',
        {
          class: 'table-scroll',
          tabindex: '0',
          role: 'region',
          'aria-label': `${selectedPack.title} 라이선스 표 (가로로 스크롤할 수 있어요)`,
        },
        table,
      ),
    ),
  );

  // ── 앱 라이선스 안내 ─────────────────────────────────────
  content.appendChild(
    el(
      'section',
      { class: 'license-section', 'aria-labelledby': 'app-license-heading' },
      el('h2', { id: 'app-license-heading' }, '앱에 쓰인 것들'),
      el(
        'dl',
        { class: 'license-dl' },
        el(
          'div',
          {},
          el('dt', {}, '지도·아이콘·파형·카드 그림'),
          el(
            'dd',
            {},
            '모두 이 앱을 위해 자체 제작했어요. 세계 지도는 정확한 국경이나 영토를 나타내지 않는 학습용 단순화 그림이고, 아이콘은 직접 그린 SVG, 내 소리 카드·포스터 PNG는 브라우저 캔버스로 그 자리에서 만들어요.',
          ),
        ),
        el(
          'div',
          {},
          el('dt', {}, '글꼴'),
          el('dd', {}, '기기에 설치된 시스템 글꼴만 써요. 외부 글꼴이나 CDN을 불러오지 않아요.'),
        ),
        el(
          'div',
          {},
          el('dt', {}, '오픈 소스 라이브러리'),
          el(
            'dd',
            {},
            '앱을 실행할 때 함께 포함되는 오픈 소스 라이브러리는 없어요(Vanilla TypeScript). 빌드와 테스트에만 Vite, TypeScript, Vitest, Playwright, fake-indexeddb를 개발 도구로 써요.',
          ),
        ),
        el(
          'div',
          {},
          el('dt', {}, '외부 요청·분석 도구'),
          el(
            'dd',
            {},
            '외부 서버·광고·분석 도구·계정을 쓰지 않아요. 내가 녹음한 소리와 메모, 감상 노트는 이 기기의 저장소에만 남고 어디로도 보내지 않아요.',
          ),
        ),
      ),
    ),
  );

  container.appendChild(content);
  return { el: root };
}
