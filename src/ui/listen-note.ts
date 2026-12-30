import { store } from '../app/store';
import { NOTE_LIMITS, hasNoteContent } from '../domain/notes';
import { el } from './dom';

let noteSeq = 0;

const ELEMENT_PLACEHOLDERS = ['예: 물결 소리', '예: 멀리서 새 울음', '예: 바람 소리'];

/**
 * 소리 감상 노트: 들리는 요소 3가지와 떠오르는 장면을 적어 두는 로컬 메모.
 * 입력을 잠시 멈추거나 포커스를 옮기면 기기(localStorage)에만 자동 저장한다.
 */
export function createListenNoteEditor(stampId: string, options: { compact?: boolean } = {}): HTMLElement {
  const seq = ++noteSeq;
  const current = store.getNote(stampId);

  const elementInputs = [0, 1, 2].map((i) => {
    const input = el('input', {
      type: 'text',
      id: `note-${seq}-el-${i + 1}`,
      class: 'text-input',
      maxlength: String(NOTE_LIMITS.element),
      placeholder: ELEMENT_PLACEHOLDERS[i],
      autocomplete: 'off',
      'data-testid': `note-element-${i + 1}`,
    });
    input.value = current.elements[i];
    return input;
  });
  const sceneInput = el('textarea', {
    id: `note-${seq}-scene`,
    class: 'text-input text-area note-scene',
    rows: '2',
    maxlength: String(NOTE_LIMITS.scene),
    placeholder: '예: 아침 바닷가에 앉아 바람을 맞는 장면',
    'data-testid': 'note-scene',
  });
  sceneInput.value = current.scene;

  const status = el(
    'p',
    { class: 'note-status', role: 'status', 'aria-live': 'polite', 'data-testid': 'note-status' },
    hasNoteContent(current) ? '이 기기에 저장된 노트를 불러왔어요.' : '노트는 이 기기에만 저장돼요.',
  );

  let timer: number | null = null;

  const collect = () => ({ elements: elementInputs.map((input) => input.value), scene: sceneInput.value });

  function flush(): void {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    const note = store.saveNote(stampId, collect());
    status.textContent = hasNoteContent(note) ? '저장했어요. 이 기기에만 남아요.' : '노트를 비웠어요.';
  }

  function scheduleSave(): void {
    status.textContent = '적는 중…';
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(flush, 450);
  }

  for (const input of elementInputs) {
    input.addEventListener('input', scheduleSave);
    input.addEventListener('blur', () => {
      if (timer !== null) flush();
    });
  }
  sceneInput.addEventListener('input', scheduleSave);
  sceneInput.addEventListener('blur', () => {
    if (timer !== null) flush();
  });

  return el(
    'section',
    {
      class: `note-block${options.compact ? ' is-compact' : ''}`,
      'aria-labelledby': `note-${seq}-heading`,
      'data-testid': 'note-block',
    },
    el(
      'div',
      { class: 'note-head' },
      el('h3', { id: `note-${seq}-heading`, class: 'note-title' }, '소리 감상 노트'),
      el('span', { class: 'note-privacy' }, '이 기기에만 저장'),
    ),
    el(
      'p',
      { class: 'note-hint' },
      '들리는 요소 3가지와 떠오르는 장면을 짧게 적어 두고, 위의 해설·들어 볼 점과 비교해 보세요. 비워 두어도 괜찮아요.',
    ),
    el(
      'div',
      { class: 'note-elements' },
      ...elementInputs.map((input, i) =>
        el(
          'div',
          { class: 'note-field' },
          el('label', { for: input.id }, `들리는 요소 ${i + 1}`),
          input,
        ),
      ),
    ),
    el(
      'div',
      { class: 'note-field' },
      el('label', { for: sceneInput.id }, '떠오르는 장면'),
      sceneInput,
    ),
    status,
  );
}
