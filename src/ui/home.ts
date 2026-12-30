import { clearCurrentSession } from '../app/session';
import { navigate } from '../app/router';
import { store } from '../app/store';
import { stampsPack } from '../data/stamps-pack';
import { THEME_PACKS } from '../data/theme-packs';
import { formatLocalDate, todayStamp } from '../domain/stamps';
import type { StampPack } from '../domain/types';
import { REGIONS, type RegionDefinition } from '../domain/regions';
import { openHelpModal, openUpdatesModal } from './modals';
import { el, icon, type Child } from './dom';
import { createRegionMap } from './region-map';
import { regionSwatch } from './region-ui';

const WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

export function formatKoreanDate(date: Date): string {
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEKDAYS[date.getDay()]}`;
}

function brandMark(): HTMLElement {
  return el(
    'div',
    { class: 'brand' },
    el('span', { class: 'brand-stamp', 'aria-hidden': 'true' }, '10초'),
    el(
      'span',
      { class: 'brand-text' },
      el('span', { class: 'brand-kicker' }, 'SOUND POSTCARDS'),
      el('span', { class: 'brand-name' }, '10초 소리 우표'),
    ),
  );
}

/** 홈 상단 머리글 (다른 화면에서도 재사용) */
export function siteHeader(options: { showUtils?: boolean } = {}): HTMLElement {
  const utils = el('div', { class: 'site-utils' });
  if (options.showUtils !== false) {
    utils.appendChild(
      el(
        'a',
        { class: 'btn btn-ghost btn-small', href: '#/settings', 'data-testid': 'header-settings' },
        icon('gear', 18),
        el('span', {}, '설정'),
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
        el('span', {}, '도움말'),
      ),
    );
  }
  return el('header', { class: 'site-header' }, brandMark(), utils);
}

function regionProgressItems(): HTMLLIElement[] {
  const progress = store.regionProgress();
  return REGIONS.map((region: RegionDefinition) => {
    const counts = progress[region.id];
    const complete = counts.collected === counts.total;
    return el(
      'li',
      {
        class: `region-progress-chip${complete ? ' is-complete' : ''}`,
        dataset: { region: region.id },
        'data-testid': `home-region-${region.id}`,
      },
      regionSwatch(region.id),
      el('span', { class: 'region-chip-label' }, region.label),
      el('strong', { class: 'region-chip-count' }, `${counts.collected} / ${counts.total}`),
    );
  });
}

export function renderHomeView(): { el: HTMLElement; cleanup?: () => void } {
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
      el('span', {}, '세계 소리 여행 시작'),
    ),
    el(
      'a',
      { class: 'btn btn-secondary btn-lg', href: '#/album', 'data-testid': 'go-album' },
      el('span', {}, '우표첩 보기'),
      el('span', { class: 'btn-count' }, `${total} / 30`),
    ),
    el(
      'a',
      { class: 'btn btn-secondary btn-lg', href: '#/my', 'data-testid': 'go-my' },
      icon('mic', 20),
      el('span', {}, '내 10초 소리 기록'),
    ),
  );

  const featureChips = el(
    'ul',
    { class: 'hero-facts', 'aria-label': '이 앱의 특징' },
    el('li', {}, icon('check', 16), '점수·순위 없음'),
    el('li', {}, icon('check', 16), '계정·서버 없음'),
    el('li', {}, icon('check', 16), '소리 없이도 참여'),
  );

  const heroCopy = el(
    'div',
    { class: 'hero-copy' },
    el('p', { class: 'eyebrow' }, '귀를 기울이면 세계가 들려요'),
    el('h1', { class: 'hero-title' }, '10초 소리 우표'),
    el(
      'p',
      { class: 'hero-lead' },
      '세계의 10초 소리를 듣고 어느 권역의 소리인지 추리해 보세요. 해설을 읽으면 우표가 한 장씩 우표첩에 붙고, 내 주변의 소리도 직접 녹음해 남길 수 있어요.',
    ),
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
        el('span', { class: 'today-kicker' }, '오늘의 소리 우표'),
        el('span', { class: 'today-date', 'data-testid': 'today-date' }, formatKoreanDate(now)),
      ),
      el(
        'div',
        { class: 'today-map' },
        createRegionMap({ showLabels: false, className: 'today-map-svg' }),
      ),
      el(
        'h2',
        { class: 'today-question', id: 'today-heading', 'data-testid': 'today-heading' },
        collectedToday ? '오늘의 우표를 우표첩에 붙였어요' : '오늘의 우표는 들어 봐야 알 수 있어요!',
      ),
      el(
        'p',
        { class: 'today-hint' },
        collectedToday
          ? '어느 권역의 소리였는지 기억나나요? 다시 듣고 추리해 봐도 좋아요.'
          : '여섯 권역 중 어디의 소리일까요? 오늘은 한 장만 먼저 만나 보세요.',
      ),
      el(
        'button',
        {
          type: 'button',
          class: `btn btn-lg ${collectedToday ? 'btn-secondary' : 'btn-gold btn-pulse'}`,
          'data-testid': 'today-cta',
          onclick: startToday,
        },
        collectedToday ? '오늘의 우표 다시 보기' : '오늘의 우표 듣기',
        icon('arrow', 20),
      ),
      el(
        'p',
        { class: 'today-foot' },
        collectedToday ? '오늘의 우표는 우표첩에 붙어 있어요.' : '같은 날에는 어느 기기에서 열어도 같은 우표가 나와요.',
      ),
    ),
  );

  const hero = el('section', { class: 'hero', 'aria-label': '소개와 오늘의 소리 우표' }, heroCopy, todayCard);

  // ── 우표첩 진행 ──────────────────────────────────────────
  const ticks = el('div', { class: 'progress-ticks', 'aria-hidden': 'true' });
  stampsPack.stamps.forEach((stamp) => {
    const filled = store.hasCollected(stamp.id);
    ticks.appendChild(
      el('span', {
        class: `progress-tick${filled ? ' is-filled' : ''}`,
        dataset: { region: stamp.region },
        title: undefined,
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
          ? '30개 우표를 모두 모았어요! 우표첩을 천천히 다시 들러 보세요.'
          : total === 0
            ? '아직 붙인 우표가 없어요. 오늘의 우표부터 시작해 볼까요?'
            : '해설을 본 우표가 우표첩에 붙어요. 정답을 못 맞혀도 괜찮아요.',
      ),
    ),
    ticks,
    el('ul', { class: 'region-progress-list', 'aria-label': '권역별 우표 진행' }, ...regionProgressItems()),
  );

  const progressSection = el(
    'section',
    { class: 'section home-progress', 'aria-labelledby': 'progress-heading' },
    el(
      'div',
      { class: 'section-head' },
      el('h2', { id: 'progress-heading' }, '우표첩 진행'),
      el('a', { class: 'text-link', href: '#/album' }, '우표첩 전체 보기 →'),
    ),
    progressCard,
  );

  // ── 테마 소리 팩 ─────────────────────────────────────────
  const themeMeta: Record<string, { icon: 'waves' | 'leaf' | 'city' | 'music'; desc: string; tone: string }> = {
    'theme-ocean-v1': { icon: 'waves', desc: '잔잔한 물결부터 큰 파도까지, 물가의 12가지 표정', tone: 'ocean' },
    'theme-forest-v1': { icon: 'leaf', desc: '새소리, 빗소리, 개울물이 어우러진 숲의 12가지 소리', tone: 'forest' },
    'theme-city-v1': { icon: 'city', desc: '새벽 골목부터 밤 도시까지, 하루를 따라가는 12가지 소리', tone: 'city' },
    'theme-festival-v1': { icon: 'music', desc: '북, 종, 피리, 노래로 이어지는 축제의 12가지 소리', tone: 'festival' },
  };
  const themeCards = THEME_PACKS.map((pack: StampPack) => {
    const meta = themeMeta[pack.packId] ?? { icon: 'music' as const, desc: '주제별로 모아 둔 12개 우표', tone: 'music' };
    const total = store.totalCollectedInPack(pack);
    const max = pack.stamps.length;
    const ticks = el('div', { class: 'progress-ticks theme-ticks', 'aria-hidden': 'true' });
    for (const stamp of pack.stamps) {
      ticks.appendChild(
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
        el('div', { class: 'theme-card-copy' }, el('h3', { id: `theme-title-${pack.packId}`, class: 'theme-title' }, pack.title), el('p', { class: 'theme-desc' }, meta.desc)),
      ),
      ticks,
      el(
        'div',
        { class: 'theme-card-foot' },
        el(
          'p',
          { class: 'theme-progress-text' },
          '우표첩 ',
          el('strong', { 'data-testid': `theme-progress-${pack.packId}` }, `${total} / ${max}`),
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
            '여행 시작',
            icon('arrow', 16),
          ),
          el(
            'a',
            {
              class: 'btn btn-secondary btn-small',
              href: `#/album?pack=${pack.packId}`,
              'data-testid': `theme-album-${pack.packId}`,
            },
            '우표첩',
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
      el('h2', { id: 'theme-heading' }, '테마 소리 팩'),
      el('p', { class: 'section-sub' }, '바다·숲·도시·축제를 주제로 12개씩 모은 작은 우표첩이에요. 기본 우표첩과 따로 모여요.'),
    ),
    el('div', { class: 'theme-grid' }, ...themeCards),
  );

  // ── 이렇게 놀아요 ────────────────────────────────────────
  const howSteps: Array<[string, string, string]> = [
    [
      '01',
      '10초만 집중해서 들어요',
      '‘소리 듣기’를 누를 때만 소리가 나요. 추리 단계에서는 두 번까지 들을 수 있고, 해설 카드에서는 몇 번이든 다시 들을 수 있어요.',
    ],
    [
      '02',
      '어느 권역일지 골라요',
      '동아시아부터 오세아니아까지 여섯 권역 중 하나를 골라요. 권역은 색과 무늬, 이름을 함께 보여 줘요.',
    ],
    [
      '03',
      '해설을 보면 우표가 붙어요',
      '틀려도 괜찮아요. 해설 카드까지 오면 우표첩에 한 장이 붙고, 내 주변의 10초 소리도 직접 기록해 남길 수 있어요.',
    ],
  ];
  const howSection = el(
    'section',
    { class: 'section how', 'aria-labelledby': 'how-heading' },
    el(
      'div',
      { class: 'section-head' },
      el('h2', { id: 'how-heading' }, '이렇게 놀아요'),
    ),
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
    el('a', { href: '#/licenses', 'data-testid': 'go-licenses' }, '라이선스·출처'),
    el('a', { href: '#/teacher', 'data-testid': 'go-teacher' }, '교사용 수업 카드'),
    el('a', { href: '#/calendar', 'data-testid': 'go-calendar' }, '내 우표 달력'),
    el(
      'button',
      { type: 'button', class: 'link-btn', 'data-testid': 'open-updates', onclick: () => openUpdatesModal() },
      '업데이트 내역',
    ),
    el('button', { type: 'button', class: 'link-btn', 'data-testid': 'open-help', onclick: () => openHelpModal() }, '도움말'),
    el('a', { href: '#/settings' }, '설정'),
  ];
  const footer = el(
    'footer',
    { class: 'home-footer' },
    el('nav', { class: 'footer-links', 'aria-label': '더 알아보기' }, ...footerLinks),
    el(
      'p',
      { class: 'footer-note' },
      '계정도 서버도 없어요. 내 녹음은 이 기기에만 저장되고 어디에도 보내지 않아요.',
    ),
    el(
      'p',
      { class: 'footer-version' },
      '10초 소리 우표 v0.2.0 · 지금 소리는 개발용 합성 예시 음원(CC0-1.0)이에요.',
    ),
  );

  const view = el(
    'div',
    { class: 'view view-home' },
    el('div', { class: 'container' }, header, hero, progressSection, themeSection, howSection, footer),
  );

  return { el: view };
}
