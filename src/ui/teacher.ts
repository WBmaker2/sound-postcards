import { showToast } from '../app/toast';
import type { View } from '../app/view';
import { TEACHER_CONTENT, type TeacherWorksheet } from '../data/teacher-content';
import { downloadLessonKit } from '../export/lesson-kit';
import { getLanguage, t } from '../i18n';
import { el, icon } from './dom';

function blankLines(count: number, className = 'ws-lines'): HTMLElement {
  const wrap = el('div', { class: className, 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) wrap.appendChild(el('span', { class: 'ws-line' }));
  return wrap;
}

function buildWorksheet(ws: TeacherWorksheet): HTMLElement {
  const thead = el(
    'thead',
    {},
    el(
      'tr',
      {},
      el('th', { scope: 'col', class: 'ws-col-label' }, ws.colLabel),
      ...ws.soundCols.map((label) => el('th', { scope: 'col' }, label)),
    ),
  );
  const tbody = el('tbody');
  for (const row of ws.rows) {
    tbody.appendChild(
      el(
        'tr',
        {},
        el('th', { scope: 'row' }, row.label),
        ...ws.soundCols.map(() => el('td', {}, blankLines(row.lines))),
      ),
    );
  }
  const table = el(
    'table',
    { class: 'worksheet-table' },
    el('caption', { class: 'sr-only' }, ws.caption),
    thead,
    tbody,
  );

  return el(
    'section',
    { class: 'worksheet', id: 'worksheet', 'data-testid': 'worksheet', 'aria-labelledby': 'worksheet-heading' },
    el(
      'header',
      { class: 'worksheet-head' },
      el('p', { class: 'worksheet-kicker' }, ws.kicker),
      el('h2', { id: 'worksheet-heading' }, ws.title),
      el(
        'p',
        { class: 'worksheet-fields' },
        el('span', {}, ws.name, ' ', el('span', { class: 'ws-blank ws-blank-short', 'aria-hidden': 'true' })),
        el('span', {}, ws.group, ' ', el('span', { class: 'ws-blank ws-blank-short', 'aria-hidden': 'true' })),
        el('span', {}, ws.date, ' ', el('span', { class: 'ws-blank ws-blank-mid', 'aria-hidden': 'true' })),
      ),
    ),
    el('p', { class: 'worksheet-guide' }, ws.guide),
    table,
    el(
      'section',
      { class: 'worksheet-questions' },
      el('h3', {}, ws.questionsTitle),
      el(
        'ol',
        {},
        ...ws.questions.map((question) => el('li', {}, question, blankLines(2))),
      ),
    ),
    el(
      'section',
      { class: 'worksheet-compare' },
      el('h3', {}, ws.compareTitle),
      el('p', {}, ws.comparePrompt),
      blankLines(3),
    ),
    el(
      'section',
      { class: 'worksheet-selfcheck' },
      el('h3', {}, ws.selfChecksTitle),
      el(
        'ul',
        { class: 'worksheet-checks' },
        ...ws.selfChecks.map((check) =>
          el('li', {}, el('span', { class: 'ws-check', 'aria-hidden': 'true' }), el('span', {}, check)),
        ),
      ),
    ),
    el(
      'div',
      { class: 'worksheet-summary' },
      el('h3', {}, ws.summaryTitle),
      el('p', {}, ws.summaryPrompt),
      blankLines(2),
    ),
  );
}

export function renderTeacherView(): View {
  const content = TEACHER_CONTENT[getLanguage()];
  const root = el('div', { class: 'view view-teacher' });
  const container = el('div', { class: 'container teacher-container' });
  root.appendChild(container);

  const topbar = el(
    'header',
    { class: 'topbar no-print' },
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, t('nav.home'))),
    el(
      'div',
      { class: 'topbar-title-wrap' },
      el('h1', { class: 'topbar-title' }, t('home.teacher')),
      el('span', { class: 'topbar-note topbar-subnote' }, content.topNote),
    ),
    el(
      'button',
      { type: 'button', class: 'btn btn-primary btn-small', 'data-testid': 'teacher-print-top', onclick: () => window.print() },
      icon('print', 18),
      el('span', {}, content.printTop),
    ),
  );

  const hero = el(
    'section',
    { class: 'teacher-hero no-print' },
    el('p', { class: 'eyebrow' }, content.kicker),
    el('h2', { class: 'teacher-hero-title' }, content.title),
    el('p', { class: 'teacher-hero-lead' }, content.lead),
    el(
      'div',
      { class: 'teacher-hero-actions' },
      el('a', { class: 'btn btn-primary', href: '#/quiz?mode=today' }, icon('headphones', 18), el('span', {}, content.actions.today)),
      el('a', { class: 'btn btn-secondary', href: '#/quiz?mode=trip' }, icon('globe', 18), el('span', {}, content.actions.trip)),
      el('a', { class: 'btn btn-secondary', href: '#/my' }, icon('mic', 18), el('span', {}, content.actions.my)),
      el(
        'a',
        { class: 'btn btn-secondary', href: '#/classroom', 'data-testid': 'teacher-classroom' },
        icon('users', 18),
        el('span', {}, content.actions.classroom),
      ),
      el(
        'button',
        { type: 'button', class: 'btn btn-secondary btn-pulse', 'data-testid': 'teacher-print', onclick: () => window.print() },
        icon('print', 18),
        el('span', {}, content.actions.print),
      ),
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn-secondary',
          'data-testid': 'teacher-kit',
          onclick: () => {
            downloadLessonKit(getLanguage());
            showToast(t('teacher.kitSaved'), 'success');
          },
        },
        icon('download', 18),
        el('span', {}, content.actions.kit),
      ),
    ),
    el('p', { class: 'teacher-print-note' }, content.printNote),
    el('p', { class: 'teacher-print-note' }, content.kitNote),
  );

  const goalCard = el(
    'section',
    { class: 'teacher-card no-print', 'aria-labelledby': 'teacher-goals-heading' },
    el('h2', { id: 'teacher-goals-heading' }, content.goalsHeading),
    el(
      'div',
      { class: 'teacher-card-grid' },
      el(
        'div',
        {},
        el('h3', {}, content.goalsTitle),
        el('ul', { class: 'teacher-list' }, ...content.goals.map((goal) => el('li', {}, goal))),
      ),
      el(
        'div',
        {},
        el('h3', {}, content.infoTitle),
        el(
          'dl',
          { class: 'teacher-info' },
          ...content.info.map((item) => el('div', {}, el('dt', {}, item.term), el('dd', {}, item.text))),
        ),
      ),
    ),
  );

  const flowList = el('ol', { class: 'lesson-flow' });
  for (const step of content.steps) {
    flowList.appendChild(
      el(
        'li',
        { class: 'lesson-step' },
        el(
          'div',
          { class: 'lesson-step-head' },
          el('span', { class: 'lesson-time' }, step.time),
          el('span', { class: 'lesson-phase' }, step.phase),
        ),
        el('h3', { class: 'lesson-step-title' }, step.title),
        ...step.paragraphs.map((text) => el('p', { class: 'lesson-step-text' }, text)),
        el(
          'div',
          { class: 'lesson-tips' },
          el('p', { class: 'lesson-tips-label' }, step.tipsLabel),
          el('ul', {}, ...step.tips.map((tip) => el('li', {}, tip))),
        ),
      ),
    );
  }
  const flowSection = el(
    'section',
    { class: 'teacher-section no-print', 'aria-labelledby': 'lesson-flow-heading' },
    el('div', { class: 'section-head' }, el('h2', { id: 'lesson-flow-heading' }, content.flowHeading)),
    flowList,
  );

  const variantsSection = el(
    'section',
    { class: 'teacher-section no-print', 'aria-labelledby': 'teacher-variants-heading' },
    el('div', { class: 'section-head' }, el('h2', { id: 'teacher-variants-heading' }, content.variantsHeading)),
    el(
      'div',
      { class: 'teacher-variants' },
      ...content.variants.map((variant) =>
        el(
          'article',
          { class: 'teacher-variant' },
          el(
            'div',
            { class: 'teacher-variant-head' },
            el('h3', {}, variant.name),
            el('span', { class: 'teacher-variant-time' }, variant.time),
          ),
          el('p', { class: 'teacher-variant-summary' }, variant.summary),
          el('ul', { class: 'teacher-list' }, ...variant.items.map((item) => el('li', {}, item))),
        ),
      ),
    ),
  );

  const subjectsSection = el(
    'section',
    { class: 'teacher-card no-print', 'aria-labelledby': 'teacher-subjects-heading' },
    el('h2', { id: 'teacher-subjects-heading' }, content.subjectsHeading),
    el(
      'dl',
      { class: 'teacher-subjects' },
      ...content.subjects.map((item) =>
        el('div', {}, el('dt', {}, item.subject), el('dd', {}, item.tip)),
      ),
    ),
  );

  const careSection = el(
    'section',
    { class: 'teacher-card no-print', 'aria-labelledby': 'teacher-care-heading' },
    el('h2', { id: 'teacher-care-heading' }, content.careHeading),
    el(
      'div',
      { class: 'teacher-card-grid' },
      ...content.careCols.map((col) =>
        el(
          'div',
          {},
          el('h3', {}, col.title),
          el('ul', { class: 'teacher-list' }, ...col.items.map((item) => el('li', {}, item))),
        ),
      ),
    ),
  );

  const extendSection = el(
    'section',
    { class: 'teacher-card no-print', 'aria-labelledby': 'teacher-extend-heading' },
    el('h2', { id: 'teacher-extend-heading' }, content.extendHeading),
    el('ul', { class: 'teacher-list' }, ...content.extendItems.map((item) => el('li', {}, item))),
  );

  container.append(
    topbar,
    hero,
    goalCard,
    flowSection,
    variantsSection,
    subjectsSection,
    careSection,
    extendSection,
    buildWorksheet(content.worksheet),
    el('p', { class: 'teacher-footnote no-print' }, content.footnote),
  );

  return { el: root };
}
