import type { SoundStamp } from '../domain/types';
import { UPDATES } from '../data/updates';
import { openModal } from '../app/modal';
import { el, icon } from './dom';
import { createExplanationCard } from './explanation-card';

/** 우표첩에서 모은 우표를 눌렀을 때 여는 상세 모달 (빼기 버튼 없음) */
export function openStampDetailModal(stamp: SoundStamp): void {
  let controller: ReturnType<typeof createExplanationCard> | null = null;
  const card = createExplanationCard({
    stamp,
    compact: true,
    headingLevel: 'h3',
    collectedNote: '우표첩에 모은 우표예요.',
  });
  controller = card;
  openModal({
    title: '우표 자세히 보기',
    body: card.element,
    size: 'md',
    testId: 'stamp-detail-modal',
    onClose: () => controller?.destroy(),
  });
}

function helpSection(title: string, paragraphs: string[]): HTMLElement {
  return el(
    'section',
    { class: 'help-section' },
    el('h3', {}, title),
    ...paragraphs.map((text) => el('p', {}, text)),
  );
}

export function openHelpModal(): void {
  const body = el(
    'div',
    { class: 'help-body' },
    el(
      'p',
      { class: 'help-lead' },
      '10초 소리 우표는 세계의 짧은 소리를 듣고 권역을 추리하며 우표를 모으는 듣기 놀이예요. 점수와 순위 대신, 해설을 본 우표가 우표첩에 한 장씩 붙습니다.',
    ),
    helpSection('소리 듣고 추리하기', [
      '소리는 ‘소리 듣기’ 버튼을 누를 때만 재생돼요. 자동으로 재생되지 않아요.',
      '추리 단계에서는 소리를 두 번까지 들을 수 있어요. 해설 카드에 오면 ‘다시 듣기’로 몇 번이든 들을 수 있어요.',
      '보기 네 개 중 하나를 고르면 바로 정답을 알려 주고 해설 카드가 열려요. 건너뛰고 해설을 먼저 봐도 괜찮아요.',
    ]),
    helpSection('소리를 못 들어도 괜찮아요', [
      '‘힌트 보기’로 듣기 전 감각 힌트를 볼 수 있고, ‘소리를 못 들어요 · 힌트로 계속’을 누르면 소리 없이도 추리할 수 있어요.',
      '해설 카드에는 어떤 소리인지 설명한 글과 들어 볼 점, 태그, 출처가 모두 들어 있어요.',
    ]),
    helpSection('우표는 어떻게 모이나요?', [
      '정답을 맞혔는지와 상관없이 해설 카드에 도달하면 그 우표가 우표첩에 붙어요. 모은 우표는 30칸 우표첩에서 권역별로 볼 수 있어요.',
      '‘세계 소리 여행’은 아직 모으지 않은 우표를 중심으로 5문제를 연달아 내요. 정확히 찾은 수는 결과 화면에서만 보여 주고 어디에도 저장하지 않아요.',
    ]),
    helpSection('내 10초 소리 기록', [
      '‘내 10초 소리 기록’에서 내 주변의 소리를 최대 10초 동안 녹음할 수 있어요. 마이크 권한은 ‘녹음 시작’을 누를 때만 요청하고, 10초가 되면 저절로 멈춰요.',
      '녹음과 메모는 이 기기의 브라우저 저장소(IndexedDB)에만 남고, 서버나 인터넷 어디로도 보내지 않아요.',
      '사람 목소리, 이름, 집 주소처럼 누군가를 알아볼 수 있는 내용은 담지 말아 주세요. 빗소리, 발소리, 물소리, 주방 소리처럼 사람을 특정할 수 없는 소리를 추천해요.',
    ]),
    helpSection('오프라인으로 쓰기', [
      '앱을 한 번 연 뒤에는 인터넷이 없어도 해설과 추리를 이어 갈 수 있어요.',
      '소리는 한 번 들은 것부터 이 기기에 저장되고, 설정이나 우표첩의 ‘오프라인 소리 팩 저장’으로 30개를 모두 받아 둘 수 있어요. 저장하지 않은 소리는 오프라인에서 안내 문구와 함께 재생되지 않아요.',
    ]),
    helpSection('테마 팩·감상 노트·달력·수업 카드', [
      '홈의 ‘테마 소리 팩’에서 바다 소리 12, 숲과 새 12, 도시의 하루 12, 축제와 음악 12를 따로 모을 수 있어요. 기본 우표첩과 저장 공간이 분리되어 있어요.',
      '해설 카드와 우표 상세 창의 ‘소리 감상 노트’에 들리는 요소 3가지와 떠오르는 장면을 적어 두면 이 기기에만 저장되고, 해설의 ‘들어 볼 점’과 비교할 수 있어요.',
      '‘내 10초 소리 기록’에서 내 우표를 카드 PNG로 저장하거나 최근 5개를 ‘학교 소리 포스터’로 만들 수 있고, ‘내 우표 달력’에서 날짜별로 모아 볼 수 있어요.',
      '선생님은 ‘교사용 수업 카드’에서 40분 수업 흐름과 인쇄용 활동지(‘PDF로 저장’ 포함)를 쓸 수 있어요.',
    ]),
    helpSection('키보드로 쓰기', [
      'Tab·Shift+Tab으로 이동하고, Enter 또는 Space로 선택해요. 보기 네 개 사이에서는 화살표 키로도 옮겨 다닐 수 있어요.',
      'Esc를 누르면 열려 있는 창을 닫을 수 있어요.',
    ]),
  );
  openModal({
    title: '도움말',
    body,
    size: 'md',
    testId: 'help-modal',
  });
}

export function openUpdatesModal(): void {
  const body = el(
    'div',
    { class: 'updates-body' },
    el(
      'p',
      { class: 'updates-lead' },
      '설계 문서를 처음 쓴 날부터 지금까지, 어떤 과정으로 프로그램이 바뀌었는지 날짜별로 모았어요.',
    ),
  );
  for (const entry of UPDATES) {
    const items = el('ul', { class: 'updates-list' });
    for (const item of entry.items) items.appendChild(el('li', {}, item));
    body.appendChild(
      el(
        'section',
        { class: 'updates-entry' },
        el('h3', { class: 'updates-date' }, formatDateLabel(entry.date)),
        items,
      ),
    );
  }
  const note = el(
    'p',
    { class: 'updates-note' },
    icon('history', 18),
    '자세한 기록은 프로젝트의 docs/UPDATELOG.md에 남아 있어요.',
  );
  body.appendChild(note);
  openModal({
    title: '업데이트 내역',
    body,
    size: 'md',
    testId: 'updates-modal',
  });
}

function formatDateLabel(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  return `${match[1]}년 ${Number(match[2])}월 ${Number(match[3])}일`;
}
