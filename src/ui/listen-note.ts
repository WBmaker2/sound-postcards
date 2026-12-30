import { store } from '../app/store';
import { NOTE_LIMITS, hasNoteContent } from '../domain/notes';
import { t } from '../i18n';
import { el } from './dom';

let noteSeq = 0;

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
      placeholder: t((`note.el${i + 1}Ph`) as 'note.el1Ph' | 'note.el2Ph' | 'note.el3Ph'),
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
    placeholder: t('note.scenePh'),
    'data-testid': 'note-scene',
  });
  sceneInput.value = current.scene;

  const status = el(
    'p',
    { class: 'note-status', role: 'status', 'aria-live': 'polite', 'data-testid': 'note-status' },
    hasNoteContent(current) ? t('note.statusLoaded') : t('note.statusDefault'),
  );

  let timer: number | null = null;

  const collect = () => ({ elements: elementInputs.map((input) => input.value), scene: sceneInput.value });

  function flush(): void {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    const note = store.saveNote(stampId, collect());
    status.textContent = hasNoteContent(note) ? t('note.saved') : t('note.cleared');
  }

  function scheduleSave(): void {
    status.textContent = t('note.saving');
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
      el('h3', { id: `note-${seq}-heading`, class: 'note-title' }, t('note.heading')),
      el('span', { class: 'note-privacy' }, t('note.privacy')),
    ),
    el('p', { class: 'note-hint' }, t('note.hint')),
    el(
      'div',
      { class: 'note-elements' },
      ...elementInputs.map((input, i) =>
        el(
          'div',
          { class: 'note-field' },
          el('label', { for: input.id }, t('note.elementLabel', { n: i + 1 })),
          input,
        ),
      ),
    ),
    el(
      'div',
      { class: 'note-field' },
      el('label', { for: sceneInput.id }, t('note.sceneLabel')),
      sceneInput,
    ),
    status,
  );
}
