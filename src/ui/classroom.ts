import type { View } from '../app/view';
import { TEACHER_CONTENT } from '../data/teacher-content';
import { getLanguage, t } from '../i18n';
import { el, icon, type IconName } from './dom';

const PRESET_MINUTES = [5, 15, 12, 8] as const;
const GROUP_MIN = 2;
const GROUP_MAX = 8;

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function shuffled(count: number): number[] {
  const list = Array.from({ length: count }, (_, i) => i + 1);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** 수업 모드: 큰 화면 발표용 바로 열기, 활동 타이머, 모둠 순서, 수업 흐름 한눈에 보기. */
export function renderClassroomView(): View {
  const lang = getLanguage();
  const teacher = TEACHER_CONTENT[lang];
  const root = el('div', { class: 'view view-classroom' });
  const container = el('div', { class: 'container classroom-container' });
  root.appendChild(container);

  const topbar = el(
    'header',
    { class: 'topbar' },
    el('a', { class: 'topbar-back', href: '#/teacher' }, icon('back', 20), el('span', {}, t('home.teacher'))),
    el(
      'div',
      { class: 'topbar-title-wrap' },
      el('h1', { class: 'topbar-title' }, t('classroom.title')),
      el('span', { class: 'topbar-note topbar-subnote' }, t('classroom.topNote')),
    ),
    el(
      'a',
      { class: 'btn btn-ghost btn-small', href: '#/home', 'data-testid': 'classroom-home' },
      icon('headphones', 18),
      el('span', {}, t('nav.home')),
    ),
  );
  container.appendChild(topbar);
  container.appendChild(el('p', { class: 'classroom-intro' }, t('classroom.intro')));

  // ── 바로 열기 ────────────────────────────────────────────
  const launches: Array<{ href: string; label: string; icon: IconName; testId: string }> = [
    { href: '#/quiz?mode=today', label: t('classroom.openToday'), icon: 'headphones', testId: 'classroom-launch-today' },
    { href: '#/quiz?mode=trip', label: t('classroom.openTrip'), icon: 'globe', testId: 'classroom-launch-trip' },
    { href: '#/my', label: t('classroom.openMy'), icon: 'mic', testId: 'classroom-launch-my' },
    { href: '#/album', label: t('classroom.openAlbum'), icon: 'card', testId: 'classroom-launch-album' },
    { href: '#/teacher', label: t('classroom.openTeacher'), icon: 'print', testId: 'classroom-launch-teacher' },
  ];
  const quickSection = el(
    'section',
    { class: 'classroom-section', 'aria-labelledby': 'classroom-quick-heading' },
    el('h2', { id: 'classroom-quick-heading' }, t('classroom.quickHeading')),
    el(
      'div',
      { class: 'classroom-launches' },
      ...launches.map((item) =>
        el(
          'a',
          { class: 'classroom-launch', href: item.href, 'data-testid': item.testId },
          el('span', { class: 'classroom-launch-icon', 'aria-hidden': 'true' }, icon(item.icon, 28)),
          el('span', { class: 'classroom-launch-label' }, item.label),
          icon('arrow', 18),
        ),
      ),
    ),
  );

  // ── 활동 타이머 ──────────────────────────────────────────
  let selectedMinutes: number = PRESET_MINUTES[0];
  let totalMs = selectedMinutes * 60_000;
  let remainingMs = totalMs;
  let running = false;
  let endAt = 0;
  let intervalId: number | null = null;

  const timerTime = el('p', {
    class: 'timer-time',
    'data-testid': 'classroom-timer-time',
    'aria-hidden': 'true',
  });
  const timerStatus = el('p', {
    class: 'timer-status',
    role: 'status',
    'aria-live': 'polite',
    'data-testid': 'classroom-timer-status',
  });
  const timerFill = el('div', { class: 'timer-fill' });
  const timerBar = el(
    'div',
    {
      class: 'timer-bar',
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': String(totalMs / 1000),
      'aria-valuenow': String(Math.ceil(remainingMs / 1000)),
      'data-testid': 'classroom-timer-bar',
    },
    timerFill,
  );
  const timerVisual = el(
    'div',
    { class: 'timer-visual', role: 'timer', 'aria-label': t('classroom.timeLeft') },
    el('span', { class: 'timer-label', 'aria-hidden': 'true' }, t('classroom.timeLeft')),
    timerTime,
    timerStatus,
    timerBar,
  );

  const startButton = el(
    'button',
    { type: 'button', class: 'btn btn-primary btn-lg', 'data-testid': 'classroom-timer-start' },
    icon('play', 20),
    el('span', {}, t('classroom.timerStart')),
  );
  const resetButton = el(
    'button',
    { type: 'button', class: 'btn btn-secondary btn-lg', 'data-testid': 'classroom-timer-reset' },
    icon('history', 20),
    el('span', {}, t('classroom.timerReset')),
  );
  const timerControls = el('div', { class: 'timer-controls' }, startButton, resetButton);

  const presetButtons: HTMLButtonElement[] = [];
  const presetRow = el(
    'div',
    { class: 'timer-presets', role: 'group', 'aria-label': t('classroom.presetLabel') },
    ...PRESET_MINUTES.map((minutes) => {
      const button = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-secondary timer-preset',
          'data-testid': `classroom-preset-${minutes}`,
          'aria-pressed': 'false',
          onclick: () => setPreset(minutes),
        },
        t('classroom.presetMinutes', { n: minutes }),
      );
      presetButtons.push(button);
      return button;
    }),
  );

  const timerSection = el(
    'section',
    { class: 'classroom-section classroom-timer', 'aria-labelledby': 'classroom-timer-heading' },
    el('h2', { id: 'classroom-timer-heading' }, t('classroom.timerHeading')),
    timerVisual,
    presetRow,
    timerControls,
  );

  function stopInterval(): void {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  }

  function paintTimer(): void {
    const clock = formatClock(remainingMs);
    timerTime.textContent = clock;
    const up = remainingMs <= 0;
    timerStatus.textContent = up ? t('classroom.timeUp') : '';
    timerVisual.classList.toggle('is-up', up);
    timerVisual.classList.toggle('is-running', running);
    timerBar.setAttribute('aria-valuemax', String(Math.round(totalMs / 1000)));
    timerBar.setAttribute('aria-valuenow', String(Math.ceil(remainingMs / 1000)));
    timerBar.setAttribute('aria-valuetext', clock);
    timerFill.style.width = `${totalMs > 0 ? Math.max(0, Math.min(100, (remainingMs / totalMs) * 100)) : 0}%`;
    startButton.replaceChildren(
      icon(running ? 'pause' : 'play', 20),
      el('span', {}, running ? t('classroom.timerPause') : t('classroom.timerStart')),
    );
    startButton.setAttribute('aria-pressed', String(running));
    for (const button of presetButtons) {
      const minutes = Number(button.dataset.minutes ?? 0);
      const active = minutes === selectedMinutes;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }
  // 버튼 dataset에 분을 저장해 둔다
  presetButtons.forEach((button, index) => {
    button.dataset.minutes = String(PRESET_MINUTES[index]);
  });

  function tick(): void {
    if (!running) return;
    remainingMs = Math.max(0, endAt - performance.now());
    if (remainingMs <= 0) {
      remainingMs = 0;
      running = false;
      stopInterval();
    }
    paintTimer();
  }

  function startTimer(): void {
    if (running) {
      remainingMs = Math.max(0, endAt - performance.now());
      running = false;
      stopInterval();
      paintTimer();
      return;
    }
    if (remainingMs <= 0) remainingMs = totalMs;
    running = true;
    endAt = performance.now() + remainingMs;
    stopInterval();
    intervalId = window.setInterval(tick, 200);
    paintTimer();
  }

  function resetTimer(): void {
    running = false;
    stopInterval();
    remainingMs = totalMs;
    paintTimer();
  }

  function setPreset(minutes: number): void {
    selectedMinutes = minutes;
    totalMs = minutes * 60_000;
    running = false;
    stopInterval();
    remainingMs = totalMs;
    paintTimer();
  }

  startButton.addEventListener('click', startTimer);
  resetButton.addEventListener('click', resetTimer);

  // ── 모둠 순서 ────────────────────────────────────────────
  let groupCount = 4;
  let groupOrder = shuffled(groupCount);
  let groupIndex = 0;

  const currentGroupText = el('p', { class: 'group-current', 'data-testid': 'classroom-current-group' });
  const groupList = el('div', { class: 'group-order', role: 'list', 'aria-label': t('classroom.groupOrderAria') });
  const groupCountSelect = el(
    'select',
    { id: 'classroom-group-count', class: 'text-input classroom-group-select', 'data-testid': 'classroom-group-count' },
    ...Array.from({ length: GROUP_MAX - GROUP_MIN + 1 }, (_, i) => {
      const n = GROUP_MIN + i;
      return el('option', { value: String(n), selected: n === groupCount }, t('classroom.groupCountOption', { n }));
    }),
  );
  const prevGroup = el(
    'button',
    { type: 'button', class: 'btn btn-secondary', 'data-testid': 'classroom-group-prev' },
    icon('back', 18),
    el('span', {}, t('classroom.prevGroup')),
  );
  const nextGroup = el(
    'button',
    { type: 'button', class: 'btn btn-primary', 'data-testid': 'classroom-group-next' },
    el('span', {}, t('classroom.nextGroup')),
    icon('arrow', 18),
  );
  const shuffleButton = el(
    'button',
    { type: 'button', class: 'btn btn-ghost', 'data-testid': 'classroom-group-shuffle' },
    icon('users', 18),
    el('span', {}, t('classroom.shuffleGroups')),
  );

  function paintGroups(): void {
    groupOrder = groupOrder.slice(0, groupCount);
    groupIndex = Math.max(0, Math.min(groupOrder.length - 1, groupIndex));
    const current = groupOrder[groupIndex] ?? 1;
    currentGroupText.textContent = t('classroom.currentGroup', {
      group: t('classroom.groupLabel', { n: current }),
    });
    groupList.replaceChildren(
      ...groupOrder.map((group, index) => {
        const isCurrent = index === groupIndex;
        return el(
          'div',
          {
            class: `group-pill${isCurrent ? ' is-current' : ''}`,
            role: 'listitem',
            'data-testid': `classroom-group-${group}`,
            'aria-current': isCurrent ? 'step' : undefined,
          },
          el('span', { class: 'group-pill-number' }, String(group)),
          el(
            'span',
            { class: 'group-pill-label' },
            t('classroom.groupLabel', { n: group }),
            isCurrent ? el('span', { class: 'group-pill-badge' }, t('classroom.currentBadge')) : null,
          ),
        );
      }),
    );
  }
  groupCountSelect.addEventListener('change', () => {
    groupCount = Math.max(GROUP_MIN, Math.min(GROUP_MAX, Number(groupCountSelect.value) || GROUP_MIN));
    groupOrder = shuffled(groupCount);
    groupIndex = 0;
    paintGroups();
  });
  prevGroup.addEventListener('click', () => {
    groupIndex = (groupIndex - 1 + groupOrder.length) % groupOrder.length;
    paintGroups();
  });
  nextGroup.addEventListener('click', () => {
    groupIndex = (groupIndex + 1) % groupOrder.length;
    paintGroups();
  });
  shuffleButton.addEventListener('click', () => {
    groupOrder = shuffled(groupCount);
    groupIndex = 0;
    paintGroups();
  });

  const groupSection = el(
    'section',
    { class: 'classroom-section classroom-groups', 'aria-labelledby': 'classroom-groups-heading' },
    el('h2', { id: 'classroom-groups-heading' }, t('classroom.groupsHeading')),
    el(
      'div',
      { class: 'group-count-row' },
      el('label', { for: 'classroom-group-count' }, t('classroom.groupCountLabel')),
      groupCountSelect,
    ),
    currentGroupText,
    groupList,
    el('div', { class: 'group-controls' }, prevGroup, nextGroup, shuffleButton),
  );

  // ── 수업 흐름 한눈에 보기 ────────────────────────────────
  const flowList = el(
    'div',
    { class: 'classroom-flow-list' },
    ...teacher.steps.map((step, index) => {
      const minutes = PRESET_MINUTES[index] ?? 5;
      const button = el(
        'button',
        {
          type: 'button',
          class: 'classroom-flow-step',
          'data-testid': `classroom-flow-step-${index}`,
          'aria-label': t('classroom.flowTimerAria', { title: step.title, time: step.time }),
          onclick: () => setPreset(minutes),
        },
        el('span', { class: 'flow-time' }, step.time),
        el('span', { class: 'flow-phase' }, step.phase),
        el('span', { class: 'flow-title' }, step.title),
        icon('clock', 18),
      );
      return button;
    }),
  );
  const flowSection = el(
    'section',
    { class: 'classroom-section classroom-flow', 'aria-labelledby': 'classroom-flow-heading' },
    el('h2', { id: 'classroom-flow-heading' }, t('classroom.flowHeading')),
    el('p', { class: 'classroom-flow-note' }, t('classroom.flowNote')),
    flowList,
  );

  container.append(quickSection, timerSection, groupSection, flowSection);
  paintTimer();
  paintGroups();

  return {
    el: root,
    cleanup() {
      stopInterval();
    },
  };
}
