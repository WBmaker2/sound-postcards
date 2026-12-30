import { isPlayingSrc, stopClip, subscribePlayer, toggleClip } from '../audio/player';
import { store } from '../app/store';
import type { View } from '../app/view';
import {
  formatDateKeyLabel,
  formatMonthLabel,
  groupSoundsByDate,
  latestRecordDateInMonth,
  monthCalendar,
} from '../domain/calendar';
import { formatDuration } from '../domain/my-sounds';
import { formatLocalDate } from '../domain/stamps';
import type { MySoundRecord } from '../domain/types';
import { el, icon } from './dom';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 내 우표 일기 달력: 날짜별로 기록한 내 우표를 월 달력으로 보고 그날의 소리를 들어 본다. */
export function renderCalendarView(): View {
  const now = new Date();
  let year = now.getFullYear();
  let monthIndex = now.getMonth();
  let selectedDate: string | null = null;
  let mounted = true;
  let wasLoaded = store.state.mySoundsLoaded;

  const objectUrls = new Map<string, string>();
  const playButtons = new Map<string, { button: HTMLButtonElement; title: string }>();
  const playStateKeys = new Map<string, string>();

  const root = el('div', { class: 'view view-calendar' });
  const container = el('div', { class: 'container narrow-container' });
  root.appendChild(container);

  const totalSpan = el('span', { class: 'topbar-note', 'data-testid': 'calendar-total' });
  const topbar = el(
    'header',
    { class: 'topbar' },
    el('a', { class: 'topbar-back', href: '#/my' }, icon('back', 20), el('span', {}, '내 소리')),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, '내 우표 달력'), el('span', { class: 'topbar-note topbar-subnote' }, '기기에만 저장')),
    totalSpan,
  );

  const intro = el(
    'p',
    { class: 'calendar-intro' },
    '날짜별로 기록한 내 우표를 달력에서 모아 봐요. 숫자가 있는 날짜를 누르면 그날의 소리를 다시 들을 수 있어요.',
  );

  const monthLabel = el('h2', {
    class: 'calendar-month',
    id: 'calendar-month',
    'data-testid': 'calendar-month',
    'aria-live': 'polite',
    'aria-atomic': 'true',
  });
  const prevButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary btn-small calendar-nav-btn',
      'data-testid': 'calendar-prev',
      'aria-label': '이전 달',
      onclick: () => shiftMonth(-1),
    },
    icon('back', 18),
    el('span', { 'aria-hidden': 'true' }, '이전 달'),
  );
  const todayButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-ghost btn-small',
      'data-testid': 'calendar-today',
      onclick: () => {
        const current = new Date();
        year = current.getFullYear();
        monthIndex = current.getMonth();
        selectedDate = defaultDateForMonth();
        paintAll();
      },
    },
    '이번 달',
  );
  const nextButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary btn-small calendar-nav-btn',
      'data-testid': 'calendar-next',
      'aria-label': '다음 달',
      onclick: () => shiftMonth(1),
    },
    el('span', { 'aria-hidden': 'true' }, '다음 달'),
    icon('arrow', 18),
  );
  const monthBar = el(
    'div',
    { class: 'calendar-bar' },
    prevButton,
    el('div', { class: 'calendar-month-wrap' }, monthLabel, todayButton),
    nextButton,
  );

  const calendarWrap = el('div', { class: 'calendar-wrap' });
  const detailWrap = el('div', { class: 'cal-detail-wrap' });

  container.append(
    topbar,
    intro,
    monthBar,
    calendarWrap,
    detailWrap,
    el(
      'div',
      { class: 'calendar-actions' },
      el('a', { class: 'btn btn-secondary', href: '#/my', 'data-testid': 'calendar-go-my' }, icon('mic', 18), el('span', {}, '소리 기록하러 가기')),
      el('a', { class: 'btn btn-secondary', href: '#/teacher' }, icon('print', 18), el('span', {}, '교사용 수업 카드')),
    ),
  );

  function urlForRecord(record: MySoundRecord): string {
    let url = objectUrls.get(record.id);
    if (!url) {
      url = URL.createObjectURL(record.blob);
      objectUrls.set(record.id, url);
    }
    return url;
  }

  function defaultDateForMonth(): string | null {
    const records = store.state.mySounds;
    const grouped = groupSoundsByDate(records);
    const today = new Date();
    if (year === today.getFullYear() && monthIndex === today.getMonth()) {
      const todayKey = formatLocalDate(today);
      if ((grouped[todayKey] ?? []).length > 0) return todayKey;
    }
    return latestRecordDateInMonth(records, year, monthIndex);
  }

  function shiftMonth(delta: number): void {
    const next = new Date(year, monthIndex + delta, 1);
    year = next.getFullYear();
    monthIndex = next.getMonth();
    selectedDate = defaultDateForMonth();
    paintAll();
  }

  function refreshPlaybackUI(): void {
    if (!mounted) return;
    for (const [id, entry] of playButtons) {
      const url = objectUrls.get(id);
      const playing = url ? isPlayingSrc(url) : false;
      const key = playing ? 'playing' : 'idle';
      if (playStateKeys.get(id) === key) continue;
      playStateKeys.set(id, key);
      entry.button.replaceChildren(icon(playing ? 'stop' : 'play', 16), el('span', {}, playing ? '정지' : '재생'));
      entry.button.setAttribute('aria-label', `${entry.title} ${playing ? '정지' : '재생'}`);
    }
  }

  function renderCalendar(): void {
    const records = store.state.mySounds;
    const grouped = groupSoundsByDate(records);
    const todayKey = formatLocalDate(new Date());
    const weeks = monthCalendar(year, monthIndex);

    const thead = el(
      'thead',
      {},
      el(
        'tr',
        {},
        ...WEEKDAYS.map((label, index) =>
          el('th', { scope: 'col', class: index === 0 ? 'is-sun' : index === 6 ? 'is-sat' : '' }, label),
        ),
      ),
    );
    const tbody = el('tbody');
    for (const week of weeks) {
      const row = el('tr');
      for (let d = 0; d < 7; d++) {
        const cell = week[d];
        if (!cell || !cell.dateStr || cell.day === null) {
          row.appendChild(el('td', { class: 'cal-cell is-empty' }));
          continue;
        }
        const dateStr = cell.dateStr;
        const dayRecords = grouped[dateStr] ?? [];
        const cellsClass = [
          'cal-cell',
          dateStr === todayKey ? 'is-today' : '',
          dayRecords.length > 0 ? 'has-records' : '',
          dateStr === selectedDate ? 'is-selected' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const td = el('td', { class: cellsClass });
        if (dayRecords.length === 0) {
          td.appendChild(el('span', { class: 'cal-daynum' }, String(cell.day)));
        } else {
          td.appendChild(
            el(
              'button',
              {
                type: 'button',
                class: 'cal-day-btn',
                'data-testid': `cal-day-${dateStr}`,
                'aria-label': `${monthIndex + 1}월 ${cell.day}일 ${WEEKDAYS[d]}요일, 내 우표 ${dayRecords.length}개, ${dayRecords[0].title}`,
                'aria-pressed': String(dateStr === selectedDate),
                onclick: () => {
                  selectedDate = dateStr;
                  paintAll();
                },
              },
              el('span', { class: 'cal-daynum' }, String(cell.day)),
              el('span', { class: 'cal-count', 'aria-hidden': 'true' }, String(dayRecords.length)),
              el('span', { class: 'cal-mini-title', 'aria-hidden': 'true' }, dayRecords[0].title),
            ),
          );
        }
        row.appendChild(td);
      }
      tbody.appendChild(row);
    }
    calendarWrap.replaceChildren(
      el(
        'table',
        { class: 'calendar-table' },
        el('caption', { class: 'sr-only' }, `${formatMonthLabel(year, monthIndex)} 내 우표 달력`),
        thead,
        tbody,
      ),
      el(
        'p',
        { class: 'cal-legend' },
        el('span', { class: 'cal-legend-dot', 'aria-hidden': 'true' }, '1'),
        '숫자가 표시된 날짜를 누르면 그날 기록한 소리를 아래에서 다시 들을 수 있어요.',
      ),
    );
  }

  function renderDetail(): void {
    playButtons.clear();
    playStateKeys.clear();
    detailWrap.replaceChildren();

    if (!store.state.mySoundsLoaded) {
      detailWrap.appendChild(el('p', { class: 'list-status' }, '내 우표를 불러오는 중이에요…'));
      return;
    }
    const records = store.state.mySounds;
    if (records.length === 0) {
      detailWrap.appendChild(
        el(
          'div',
          { class: 'cal-empty', 'data-testid': 'cal-empty' },
          el('p', {}, '아직 기록한 내 우표가 없어요. ‘내 10초 소리 기록’에서 첫 소리를 담아 보세요.'),
          el('a', { class: 'btn btn-primary', href: '#/my' }, icon('mic', 18), el('span', {}, '내 소리 기록으로 가기')),
        ),
      );
      return;
    }

    const grouped = groupSoundsByDate(records);
    if (!selectedDate) {
      detailWrap.appendChild(
        el(
          'p',
          { class: 'cal-detail-hint', 'data-testid': 'cal-month-empty' },
          `이 달에는 기록한 내 우표가 없어요. 다른 달을 살펴보거나 소리가 있는 날짜를 눌러 보세요.`,
        ),
      );
      return;
    }
    const dayRecords = grouped[selectedDate] ?? [];
    const section = el(
      'section',
      {
        class: 'cal-detail',
        'data-testid': 'cal-day-detail',
        'aria-label': `${formatDateKeyLabel(selectedDate)} 내 우표`,
      },
      el(
        'div',
        { class: 'cal-detail-head' },
        el('h2', { 'data-testid': 'cal-detail-date' }, formatDateKeyLabel(selectedDate)),
        el('span', { class: 'cal-detail-count' }, `${dayRecords.length}개`),
      ),
    );
    if (dayRecords.length === 0) {
      section.appendChild(el('p', { class: 'cal-detail-hint' }, '이 날 기록한 소리는 없어요.'));
      detailWrap.appendChild(section);
      return;
    }

    const list = el('ul', { class: 'cal-record-list' });
    for (const record of dayRecords) {
      const url = urlForRecord(record);
      const playButton = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-secondary btn-small',
          'data-testid': 'cal-play',
          'aria-label': `${record.title} 재생`,
          onclick: () => {
            void toggleClip(url);
          },
        },
        icon('play', 16),
        el('span', {}, '재생'),
      );
      playButtons.set(record.id, { button: playButton, title: record.title });
      const metaParts = [
        record.tags.map((tag) => `#${tag}`).join(' '),
        record.placeNote ? `장소 메모: ${record.placeNote}` : '',
        `길이 ${formatDuration(record.durationSec)}`,
      ].filter(Boolean);
      list.appendChild(
        el(
          'li',
          { class: 'cal-record', 'data-testid': 'cal-record' },
          el(
            'div',
            { class: 'cal-record-main' },
            el('h3', { class: 'cal-record-title' }, record.title),
            el('p', { class: 'cal-record-meta' }, metaParts.join(' · ')),
            record.description ? el('p', { class: 'cal-record-desc' }, record.description) : null,
          ),
          playButton,
        ),
      );
    }
    section.appendChild(list);
    detailWrap.appendChild(section);
  }

  function paintAll(): void {
    if (!mounted) return;
    monthLabel.textContent = formatMonthLabel(year, monthIndex);
    const records = store.state.mySounds;
    totalSpan.textContent = records.length > 0 ? `기록 ${records.length}개` : '기록 없음';
    renderCalendar();
    renderDetail();
    refreshPlaybackUI();
  }

  // 첫 달: 오늘이 있는 달로 시작하고, 기록이 있는 날짜를 골라 둔다.
  selectedDate = defaultDateForMonth();
  paintAll();

  const unsubscribePlayer = subscribePlayer(() => refreshPlaybackUI());
  const unsubscribeStore = store.subscribe(() => {
    if (!mounted) return;
    const nowLoaded = store.state.mySoundsLoaded;
    if (!wasLoaded && nowLoaded) {
      wasLoaded = true;
      selectedDate = defaultDateForMonth();
    } else if (selectedDate === null) {
      selectedDate = defaultDateForMonth();
    }
    paintAll();
  });
  if (!store.state.mySoundsLoaded) void store.loadMySounds();

  return {
    el: root,
    cleanup() {
      mounted = false;
      stopClip();
      unsubscribePlayer();
      unsubscribeStore();
      for (const url of objectUrls.values()) URL.revokeObjectURL(url);
      objectUrls.clear();
    },
  };
}
