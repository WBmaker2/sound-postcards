import type { View } from '../app/view';
import { el, icon } from './dom';

interface LessonStep {
  time: string;
  phase: string;
  title: string;
  paragraphs: string[];
  tips: string[];
}

const STEPS: LessonStep[] = [
  {
    time: '5분',
    phase: '도입',
    title: '오늘의 소리 우표로 귀 열기',
    paragraphs: [
      '‘오늘의 소리 우표’를 함께 듣고, 어떤 장소의 소리인지 자유롭게 상상해 말해 봅니다.',
      '소리는 ‘소리 듣기’를 눌렀을 때만 나오고, 추리 단계에서는 두 번까지 들을 수 있어요.',
    ],
    tips: [
      '스피커 볼륨을 미리 확인하고, 소리를 못 듣는 학생에게는 ‘힌트 보기’와 파형을 함께 보여 주세요.',
      '정답을 서두르지 말고 “무엇이 들렸나요?”를 먼저 묻습니다.',
    ],
  },
  {
    time: '15분',
    phase: '전개',
    title: '세계 소리 여행 5문제로 권역 추리하기',
    paragraphs: [
      '개인 또는 모둠별로 ‘세계 소리 여행’을 시작해 5문제를 풉니다. 정답 여부와 상관없이 해설 카드에 도달하면 우표가 우표첩에 붙어요.',
      '보기를 고르기 전에 “물소리가 들려서 물가일 것 같아요”처럼 근거를 한 문장으로 말하게 합니다.',
    ],
    tips: [
      '틀렸을 때는 “아쉽지만 이 소리의 고향은 ○○예요”라는 안내를 읽고, 해설에서 소리의 요소를 찾아 발표합니다.',
      '조용한 교실이나 소리를 듣기 어려운 학생은 ‘소리를 못 들어요 · 힌트로 계속’을 안내하세요.',
    ],
  },
  {
    time: '12분',
    phase: '전개',
    title: '우리 교실 10초 소리 녹음하기',
    paragraphs: [
      '모둠마다 기기 1대씩 ‘내 10초 소리 기록’을 열어 교실 주변의 소리를 최대 10초 동안 녹음합니다.',
      '제목·설명·태그(1~3개)·장소 메모를 붙여 ‘내 우표’로 저장하고, 감상 노트에 들리는 요소 3가지와 떠오르는 장면을 적습니다.',
    ],
    tips: [
      '사람 목소리, 이름, 집 주소처럼 개인을 알 수 있는 내용은 담지 않도록 녹음 전에 꼭 안내합니다. 교실 소리는 가글 소리·책장 넘기는 소리·연필 소리처럼 사람을 특정할 수 없는 것으로 골라요.',
      '녹음은 이 기기의 브라우저에만 저장되고 서버로 전송되지 않습니다. 공용 기기는 수업 후 ‘전체 삭제’를 눌러 주세요.',
      '녹음은 3번까지 다시 시도할 수 있고, 10초가 되면 저절로 멈춰요.',
    ],
  },
  {
    time: '8분',
    phase: '정리',
    title: '감상 나누기와 활동지 정리',
    paragraphs: [
      '활동지를 마무리하며 가장 인상 깊었던 소리와 까닭을 모둠별로 나눕니다.',
      '내 우표에서 ‘카드 PNG’를 눌러 나만의 소리 카드를 만들고, ‘학교 소리 포스터’로 학급의 소리를 모아 볼 수 있어요.',
    ],
    tips: [
      '활동지의 ‘들어 볼 점’과 친구의 감상 노트를 비교하며 “같은 소리도 다르게 들릴 수 있다”는 점을 이야기해 보세요.',
      '수업이 끝나면 공용 기기의 내 우표를 지우고, 기기를 정리합니다.',
    ],
  },
];

function blankLines(count: number, className = 'ws-lines'): HTMLElement {
  const wrap = el('div', { class: className, 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) wrap.appendChild(el('span', { class: 'ws-line' }));
  return wrap;
}

function buildWorksheet(): HTMLElement {
  const columns = ['소리 1', '소리 2', '소리 3'];
  const rows: Array<[string, number]> = [
    ['제목', 1],
    ['어느 권역일까요? (근거도 함께)', 2],
    ['들리는 요소 3가지', 3],
    ['떠오르는 장면', 2],
  ];
  const thead = el(
    'thead',
    {},
    el(
      'tr',
      {},
      el('th', { scope: 'col', class: 'ws-col-label' }, '적는 칸'),
      ...columns.map((label) => el('th', { scope: 'col' }, label)),
    ),
  );
  const tbody = el('tbody');
  for (const [label, lineCount] of rows) {
    tbody.appendChild(
      el(
        'tr',
        {},
        el('th', { scope: 'row' }, label),
        ...columns.map(() => el('td', {}, blankLines(lineCount))),
      ),
    );
  }
  const table = el(
    'table',
    { class: 'worksheet-table' },
    el('caption', { class: 'sr-only' }, '소리 3가지를 듣고 제목, 권역과 근거, 들리는 요소, 떠오르는 장면을 적는 활동지 표'),
    thead,
    tbody,
  );

  return el(
    'section',
    { class: 'worksheet', id: 'worksheet', 'data-testid': 'worksheet', 'aria-labelledby': 'worksheet-heading' },
    el(
      'header',
      { class: 'worksheet-head' },
      el('p', { class: 'worksheet-kicker' }, '10초 소리 우표 · 활동지'),
      el('h2', { id: 'worksheet-heading' }, '10초 소리를 듣고, 세상을 적어 보아요'),
      el(
        'p',
        { class: 'worksheet-fields' },
        el('span', {}, '이름 ', el('span', { class: 'ws-blank ws-blank-short', 'aria-hidden': 'true' })),
        el('span', {}, '반·모둠 ', el('span', { class: 'ws-blank ws-blank-short', 'aria-hidden': 'true' })),
        el('span', {}, '날짜 ', el('span', { class: 'ws-blank ws-blank-mid', 'aria-hidden': 'true' })),
      ),
    ),
    el('p', { class: 'worksheet-guide' }, '소리를 듣고 떠오르는 것을 먼저 적은 뒤, 해설을 읽으며 맞는지 확인해 보세요. 틀려도 괜찮아요.'),
    table,
    el(
      'section',
      { class: 'worksheet-questions' },
      el('h3', {}, '생각을 펼쳐요'),
      el(
        'ol',
        {},
        el('li', {}, '가장 인상 깊었던 소리와 그 까닭을 적어 보세요.', blankLines(2)),
        el('li', {}, '내가 직접 기록한 10초 소리를 소개해 보세요. (어디서, 무엇이 들렸나요?)', blankLines(2)),
        el('li', {}, '틀렸지만 해설을 읽고 새로 알게 된 점을 적어 보세요.', blankLines(2)),
      ),
    ),
    el(
      'div',
      { class: 'worksheet-summary' },
      el('h3', {}, '한 줄 정리'),
      el('p', {}, '오늘의 10초 소리 우표에서 기억에 남는 한 가지'),
      blankLines(2),
    ),
  );
}

export function renderTeacherView(): View {
  const root = el('div', { class: 'view view-teacher' });
  const container = el('div', { class: 'container teacher-container' });
  root.appendChild(container);

  const topbar = el(
    'header',
    { class: 'topbar no-print' },
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, '홈')),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, '교사용 수업 카드'), el('span', { class: 'topbar-note topbar-subnote' }, '40분 수업')),
    el(
      'button',
      { type: 'button', class: 'btn btn-primary btn-small', 'data-testid': 'teacher-print-top', onclick: () => window.print() },
      icon('print', 18),
      el('span', {}, '활동지 인쇄'),
    ),
  );

  const hero = el(
    'section',
    { class: 'teacher-hero no-print' },
    el('p', { class: 'eyebrow' }, '교실에서 바로 쓰는 40분 수업'),
    el('h2', { class: 'teacher-hero-title' }, '세계의 10초 소리를 듣고, 우리 교실의 10초 소리를 기록해요'),
    el(
      'p',
      { class: 'teacher-hero-lead' },
      '‘10초 소리 우표’는 세계의 짧은 현장음을 듣고 권역을 추리해 우표처럼 모으는 듣기 활동 앱이에요. 정답을 맞히지 못해도 해설을 보면 우표가 붙기 때문에, 점수 경쟁 없이 소리에 집중하고 서로의 감상을 나눌 수 있어요.',
    ),
    el(
      'div',
      { class: 'teacher-hero-actions' },
      el('a', { class: 'btn btn-primary', href: '#/quiz?mode=today' }, icon('headphones', 18), el('span', {}, '오늘의 우표 열기')),
      el('a', { class: 'btn btn-secondary', href: '#/quiz?mode=trip' }, icon('globe', 18), el('span', {}, '세계 소리 여행 열기')),
      el('a', { class: 'btn btn-secondary', href: '#/my' }, icon('mic', 18), el('span', {}, '내 소리 기록 열기')),
      el(
        'button',
        { type: 'button', class: 'btn btn-secondary btn-pulse', 'data-testid': 'teacher-print', onclick: () => window.print() },
        icon('print', 18),
        el('span', {}, '활동지 인쇄 / PDF로 저장'),
      ),
    ),
    el(
      'p',
      { class: 'teacher-print-note' },
      '인쇄 창에서 프린터 대신 ‘PDF로 저장’을 고르면 활동지를 PDF 파일로 보관할 수 있어요. 인쇄할 때는 수업 카드와 버튼이 빠지고 활동지만 A4로 깔끔하게 나와요.',
    ),
  );

  const goalCard = el(
    'section',
    { class: 'teacher-card no-print', 'aria-labelledby': 'teacher-goals-heading' },
    el('h2', { id: 'teacher-goals-heading' }, '배움 목표와 준비물'),
    el(
      'div',
      { class: 'teacher-card-grid' },
      el(
        'div',
        {},
        el('h3', {}, '배움 목표'),
        el(
          'ul',
          { class: 'teacher-list' },
          el('li', {}, '10초 소리에 집중해 들리는 요소를 두 가지 이상 말하고 적을 수 있어요.'),
          el('li', {}, '소리를 듣고 권역이나 장소를 추리하며 근거를 들어 설명할 수 있어요.'),
          el('li', {}, '세계 여러 지역의 일상 소리를 존중하며 듣고, 내 주변의 소리를 직접 기록할 수 있어요.'),
        ),
      ),
      el(
        'div',
        {},
        el('h3', {}, '수업 정보'),
        el(
          'dl',
          { class: 'teacher-info' },
          el('div', {}, el('dt', {}, '대상'), el('dd', {}, '초등 3학년 ~ 고등학생 · 사회·음악·영어·다문화 수업')),
          el('div', {}, el('dt', {}, '시간'), el('dd', {}, '40분 (도입 5분 · 전개 15분 + 12분 · 정리 8분)')),
          el('div', {}, el('dt', {}, '준비물'), el('dd', {}, '인터넷이 되는 기기(모둠별 1대 권장), 스피커 또는 이어폰, 인쇄한 활동지(선택)')),
          el('div', {}, el('dt', {}, '계정·설치'), el('dd', {}, '없음. 브라우저에서 주소만 열면 되고, 내 우표는 기기에만 저장돼요.')),
        ),
      ),
    ),
  );

  const flowList = el('ol', { class: 'lesson-flow' });
  for (const step of STEPS) {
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
          el('p', { class: 'lesson-tips-label' }, '교사 팁'),
          el('ul', {}, ...step.tips.map((tip) => el('li', {}, tip))),
        ),
      ),
    );
  }
  const flowSection = el(
    'section',
    { class: 'teacher-section no-print', 'aria-labelledby': 'lesson-flow-heading' },
    el('div', { class: 'section-head' }, el('h2', { id: 'lesson-flow-heading' }, '40분 수업 흐름')),
    flowList,
  );

  const careSection = el(
    'section',
    { class: 'teacher-card no-print', 'aria-labelledby': 'teacher-care-heading' },
    el('h2', { id: 'teacher-care-heading' }, '배려와 안전 안내'),
    el(
      'div',
      { class: 'teacher-card-grid' },
      el(
        'div',
        {},
        el('h3', {}, '모든 학생이 참여하려면'),
        el(
          'ul',
          { class: 'teacher-list' },
          el('li', {}, '소리를 듣기 어려운 학생에게는 ‘힌트 보기’, 파형, 해설 카드, ‘소리를 못 들어요 · 힌트로 계속’을 함께 안내해요. 소리 없이도 추리·수집·녹음 활동을 마칠 수 있어요.'),
          el('li', {}, '시끄러운 교실에서는 이어폰이나 작은 스피커를 쓰고, ‘볼륨’을 미리 맞춰 두세요.'),
          el('li', {}, '모든 우표의 해설·힌트는 사실에 근거해 쓰여 있고, 지역과 문화를 웃음거리나 고정관념으로 다루지 않아요.'),
          el('li', {}, '힌트를 보거나 틀려도 불이익이 없고, 점수·순위·등급을 저장하지 않아요.'),
        ),
      ),
      el(
        'div',
        {},
        el('h3', {}, '개인정보와 공용 기기'),
        el(
          'ul',
          { class: 'teacher-list' },
          el('li', {}, '녹음에는 사람 목소리, 이름, 집 주소처럼 개인을 특정할 수 있는 내용을 담지 않게 해요. 빗소리, 발소리, 물소리, 책장 소리처럼 사람을 특정할 수 없는 소리를 고르세요.'),
          el('li', {}, '마이크는 ‘녹음 시작’을 누를 때만 켜지고 10초에 자동으로 멈추며, 녹음과 메모는 기기(IndexedDB)에만 저장되고 서버로 전송되지 않아요.'),
          el('li', {}, '공용 기기에서는 수업이 끝난 뒤 ‘내 10초 소리 기록 → 전체 삭제’로 녹음을 지워 주세요. 우표첩은 ‘우표첩 초기화’로 따로 지울 수 있어요.'),
          el('li', {}, '녹음한 소리를 카드 PNG·포스터로 저장할 때도 파일은 그 기기에만 저장되고 어디에도 업로드되지 않아요.'),
        ),
      ),
    ),
  );

  const extendSection = el(
    'section',
    { class: 'teacher-card no-print', 'aria-labelledby': 'teacher-extend-heading' },
    el('h2', { id: 'teacher-extend-heading' }, '수업을 더 넓혀 보기'),
    el(
      'ul',
      { class: 'teacher-list' },
      el('li', {}, '테마 소리 팩(바다 소리 12 · 숲과 새 12 · 도시의 하루 12 · 축제와 음악 12)으로 주제 수업을 이어 갈 수 있어요. 홈의 ‘테마 소리 팩’에서 시작해 보세요.'),
      el('li', {}, '‘내 10초 소리 기록’에서 카드 PNG로 내 소리 카드를 만들고, ‘학교 소리 포스터’로 최근 소리 5개를 모아 A4 가로 포스터를 인쇄할 수 있어요.'),
      el('li', {}, '‘내 우표 달력’에서 날짜별로 기록한 소리를 달력으로 모아 보며 한 달 소리 일기를 만들 수 있어요.'),
      el('li', { class: 'no-print' }, '활동지를 인쇄하거나 PDF로 저장하려면 위의 ‘활동지 인쇄 / PDF로 저장’ 버튼을 누르세요.'),
    ),
  );

  container.append(
    topbar,
    hero,
    goalCard,
    flowSection,
    careSection,
    extendSection,
    buildWorksheet(),
    el(
      'p',
      { class: 'teacher-footnote no-print' },
      '활동지를 다 적었다면 ‘내 우표 달력’이나 ‘내 10초 소리 기록’으로 이어서 기록해 보세요.',
    ),
  );

  return { el: root };
}
