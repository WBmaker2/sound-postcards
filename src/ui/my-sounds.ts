import {
  getPlayerSnapshot,
  isPlayingSrc,
  stopClip,
  subscribePlayer,
  toggleClip,
  type PlayerSnapshot,
} from '../audio/player';
import {
  RecorderError,
  isRecordingSupported,
  startRecording,
  type RecordingResult,
  type RecordingSession,
} from '../audio/recorder';
import { confirmModal, openModal } from '../app/modal';
import { store } from '../app/store';
import { showToast } from '../app/toast';
import type { View } from '../app/view';
import {
  IDB_UNAVAILABLE_MESSAGE,
  MIC_UNAVAILABLE_MESSAGE,
  MY_SOUND_LIMITS,
  MY_SOUND_TAGS,
  PRIVACY_GUIDE,
  QUOTA_MESSAGE,
  buildMySoundMeta,
  clampDurationSec,
  formatDuration,
  isQuotaError,
  needsEviction,
  oldestMySound,
  remainingAttempts,
  toMySoundMeta,
  updateMySoundMeta,
  validateMySoundDraft,
  validateRecordedDuration,
  type MySoundDraft,
  type MySoundErrors,
} from '../domain/my-sounds';
import type { MySoundRecord } from '../domain/types';
import { exportMySoundCard, exportSchoolPoster } from '../export/card';
import { el, icon } from './dom';

type Phase = 'idle' | 'requesting' | 'recording' | 'processing' | 'draft';

interface DraftRecording {
  blob: Blob;
  url: string;
  durationSec: number;
  mime: string;
  sizeBytes: number;
}

interface RecordingViewRefs {
  timeEl: HTMLElement;
  remainEl: HTMLElement;
  bars: HTMLElement[];
  progressFill: HTMLElement;
}

const EMPTY_DRAFT: MySoundDraft = { title: '', description: '', tags: [], placeNote: '' };
const LEVEL_PATTERN = [0.35, 0.62, 0.88, 1, 0.7, 0.48, 0.92, 0.78, 0.55, 0.96, 0.66, 0.44, 0.76, 0.52];

function charCount(value: string): number {
  return Array.from(value).length;
}

function makeId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // 아래 대체 ID 사용
  }
  return `my-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatCreatedAt(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}.`;
}

function clockText(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds - 0.0001));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

interface DraftFormController {
  element: HTMLElement;
  getDraft(): MySoundDraft;
  setDraft(draft: MySoundDraft): void;
  showErrors(errors: MySoundErrors): void;
  clearErrors(): void;
  clearFieldError(field: MySoundFieldName): void;
  focusFirstError(errors: MySoundErrors): void;
  isValidNow(): boolean;
}

type MySoundFieldName = 'title' | 'description' | 'tags' | 'placeNote';

/** 내 우표 꾸미기 폼(제목·설명·태그·장소 메모). 녹음 화면과 편집 모달에서 함께 쓴다. */
function createDraftForm(
  prefix: string,
  initial: MySoundDraft,
  onChange?: (valid: boolean) => void,
): DraftFormController {
  const selected = new Set<string>();

  const titleInput = el('input', {
    type: 'text',
    id: `${prefix}-title`,
    class: 'text-input',
    maxlength: String(MY_SOUND_LIMITS.title),
    autocomplete: 'off',
    placeholder: '예: 비 오는 창가',
    'aria-describedby': `${prefix}-title-count ${prefix}-title-error`,
    'data-testid': `${prefix}-title-input`,
  });
  const titleCount = el('span', { class: 'char-count', id: `${prefix}-title-count`, 'data-testid': `${prefix}-title-count` }, '0/24');
  const titleError = el('p', { class: 'field-error', id: `${prefix}-title-error`, role: 'alert', hidden: true });

  const descInput = el('textarea', {
    id: `${prefix}-description`,
    class: 'text-input text-area',
    rows: '2',
    maxlength: String(MY_SOUND_LIMITS.description),
    placeholder: '예: 빗방울이 창틀에 떨어지는 소리 (선택)',
    'aria-describedby': `${prefix}-description-count ${prefix}-description-error`,
    'data-testid': `${prefix}-description-input`,
  });
  const descCount = el('span', { class: 'char-count', id: `${prefix}-description-count`, 'data-testid': `${prefix}-description-count` }, '0/80');
  const descError = el('p', { class: 'field-error', id: `${prefix}-description-error`, role: 'alert', hidden: true });

  const tagCount = el('span', { class: 'char-count', id: `${prefix}-tags-count`, 'data-testid': `${prefix}-tag-count` }, '0 / 3');
  const tagButtons: HTMLButtonElement[] = [];
  const tagGroup = el('div', {
    class: 'tag-picker',
    role: 'group',
    'aria-labelledby': `${prefix}-tags-label-text`,
    'data-testid': `${prefix}-tags`,
  });
  for (const tag of MY_SOUND_TAGS) {
    const button = el(
      'button',
      {
        type: 'button',
        class: 'tag-toggle',
        'aria-pressed': 'false',
        'data-tag': tag,
        'data-testid': `${prefix}-tag-${tag}`,
        onclick: () => toggleTag(tag),
      },
      tag,
    );
    tagButtons.push(button);
    tagGroup.appendChild(button);
  }
  const tagsError = el('p', { class: 'field-error', id: `${prefix}-tags-error`, role: 'alert', hidden: true });

  const placeInput = el('input', {
    type: 'text',
    id: `${prefix}-place`,
    class: 'text-input',
    maxlength: String(MY_SOUND_LIMITS.placeNote),
    autocomplete: 'off',
    placeholder: '예: 우리 동네 공원 (선택)',
    'aria-describedby': `${prefix}-place-count ${prefix}-place-hint ${prefix}-place-error`,
    'data-testid': `${prefix}-place-input`,
  });
  const placeCount = el('span', { class: 'char-count', id: `${prefix}-place-count`, 'data-testid': `${prefix}-place-count` }, '0/30');
  const placeError = el('p', { class: 'field-error', id: `${prefix}-place-error`, role: 'alert', hidden: true });

  const errorElements: Record<MySoundFieldName, HTMLElement> = {
    title: titleError,
    description: descError,
    tags: tagsError,
    placeNote: placeError,
  };

  function updateCounters(): void {
    titleCount.textContent = `${charCount(titleInput.value)}/24`;
    descCount.textContent = `${charCount(descInput.value)}/80`;
    placeCount.textContent = `${charCount(placeInput.value)}/30`;
    tagCount.textContent = `${selected.size} / 3`;
  }

  function syncTags(): void {
    const full = selected.size >= MY_SOUND_LIMITS.tagsMax;
    for (const button of tagButtons) {
      const tag = button.dataset.tag ?? '';
      const active = selected.has(tag);
      button.classList.toggle('is-selected', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-disabled', String(!active && full));
    }
    tagCount.textContent = `${selected.size} / 3`;
  }

  function getDraft(): MySoundDraft {
    return {
      title: titleInput.value,
      description: descInput.value,
      tags: Array.from(selected),
      placeNote: placeInput.value,
    };
  }

  function isValidNow(): boolean {
    return validateMySoundDraft(getDraft()).ok;
  }

  function clearFieldError(field: MySoundFieldName): void {
    const errorEl = errorElements[field];
    errorEl.hidden = true;
    errorEl.textContent = '';
    if (field === 'tags') tagGroup.removeAttribute('aria-invalid');
    else {
      const input = field === 'title' ? titleInput : field === 'description' ? descInput : placeInput;
      input.removeAttribute('aria-invalid');
    }
  }

  function clearErrors(): void {
    (['title', 'description', 'tags', 'placeNote'] as MySoundFieldName[]).forEach(clearFieldError);
  }

  function showErrors(errors: MySoundErrors): void {
    for (const field of ['title', 'description', 'tags', 'placeNote'] as MySoundFieldName[]) {
      const message = errors[field];
      if (message) {
        errorElements[field].textContent = message;
        errorElements[field].hidden = false;
        if (field === 'tags') tagGroup.setAttribute('aria-invalid', 'true');
        else {
          const input = field === 'title' ? titleInput : field === 'description' ? descInput : placeInput;
          input.setAttribute('aria-invalid', 'true');
        }
      } else {
        clearFieldError(field);
      }
    }
  }

  function focusFirstError(errors: MySoundErrors): void {
    if (errors.title) {
      titleInput.focus();
    } else if (errors.description) {
      descInput.focus();
    } else if (errors.tags) {
      (tagButtons.find((button) => button.getAttribute('aria-pressed') === 'true') ?? tagButtons[0])?.focus();
    } else if (errors.placeNote) {
      placeInput.focus();
    }
  }

  function toggleTag(tag: string): void {
    if (selected.has(tag)) selected.delete(tag);
    else if (selected.size < MY_SOUND_LIMITS.tagsMax) selected.add(tag);
    else return;
    syncTags();
    clearFieldError('tags');
    onChange?.(isValidNow());
  }

  let ready = false;
  function setDraft(draft: MySoundDraft): void {
    titleInput.value = draft.title;
    descInput.value = draft.description;
    placeInput.value = draft.placeNote;
    selected.clear();
    for (const tag of draft.tags) {
      if ((MY_SOUND_TAGS as readonly string[]).includes(tag) && selected.size < MY_SOUND_LIMITS.tagsMax) selected.add(tag);
    }
    updateCounters();
    syncTags();
    clearErrors();
    if (ready) onChange?.(isValidNow());
  }

  const onTextChange = () => {
    clearFieldError('title');
    updateCounters();
    onChange?.(isValidNow());
  };
  const onDescChange = () => {
    clearFieldError('description');
    updateCounters();
    onChange?.(isValidNow());
  };
  const onPlaceChange = () => {
    clearFieldError('placeNote');
    updateCounters();
    onChange?.(isValidNow());
  };
  titleInput.addEventListener('input', onTextChange);
  descInput.addEventListener('input', onDescChange);
  placeInput.addEventListener('input', onPlaceChange);

  const element = el(
    'div',
    { class: 'draft-form' },
    el(
      'div',
      { class: 'form-row' },
      el(
        'div',
        { class: 'form-label-row' },
        el('label', { for: `${prefix}-title` }, '제목 ', el('span', { class: 'required-mark' }, '필수')),
        titleCount,
      ),
      titleInput,
      titleError,
    ),
    el(
      'div',
      { class: 'form-row' },
      el('div', { class: 'form-label-row' }, el('label', { for: `${prefix}-description` }, '설명 ', el('span', { class: 'optional-mark' }, '선택')), descCount),
      descInput,
      descError,
    ),
    el(
      'div',
      { class: 'form-row' },
      el(
        'div',
        { class: 'form-label-row' },
        el('span', { class: 'form-label', id: `${prefix}-tags-label-text` }, '태그 ', el('span', { class: 'required-mark' }, '1~3개')),
        tagCount,
      ),
      tagGroup,
      tagsError,
    ),
    el(
      'div',
      { class: 'form-row' },
      el('div', { class: 'form-label-row' }, el('label', { for: `${prefix}-place` }, '장소 메모 ', el('span', { class: 'optional-mark' }, '선택')), placeCount),
      placeInput,
      el('p', { class: 'field-hint', id: `${prefix}-place-hint` }, '‘우리 동네 공원’처럼 넓은 표현만 적어 주세요. 집 주소나 이름은 적지 마세요.'),
      placeError,
    ),
  );

  // 첫 상태 반영 (이때는 onChange를 부르지 않는다)
  setDraft(initial);
  ready = true;

  return {
    element,
    getDraft,
    setDraft,
    showErrors,
    clearErrors,
    clearFieldError,
    focusFirstError,
    isValidNow,
  };
}

export function renderMySoundsView(): View {
  const root = el('div', { class: 'view view-my' });
  const container = el('div', { class: 'container narrow-container' });
  root.appendChild(container);

  // ── 머리글 ──────────────────────────────────────────────
  const topbar = el(
    'header',
    { class: 'topbar' },
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, '홈')),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, '내 10초 소리 기록')),
    el('span', { class: 'topbar-note' }, '기기 전용'),
  );
  container.appendChild(topbar);

  const content = el('div', { class: 'my-body' });

  const quickLinks = el(
    'div',
    { class: 'my-quick-links' },
    el(
      'a',
      { class: 'btn btn-secondary btn-small', href: '#/calendar', 'data-testid': 'my-calendar-link' },
      icon('calendar', 18),
      el('span', {}, '내 우표 달력 보기'),
    ),
    el(
      'a',
      { class: 'btn btn-ghost btn-small', href: '#/teacher', 'data-testid': 'my-teacher-link' },
      icon('print', 18),
      el('span', {}, '교사용 수업 카드'),
    ),
  );

  // ── 녹음 카드 ───────────────────────────────────────────
  const recorderSlot = el('div', { class: 'recorder-slot', 'data-testid': 'recorder-slot' });
  const recordLive = el('p', {
    class: 'sr-only',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true',
    'data-testid': 'record-live',
  });
  const recorderCard = el(
    'section',
    { class: 'my-card recorder-card', 'aria-labelledby': 'rec-heading' },
    el('div', { class: 'card-head' }, el('h2', { id: 'rec-heading' }, '10초 소리 녹음'), el('span', { class: 'card-tag' }, '최대 10초')),
    el('p', { class: 'card-desc' }, '주변의 소리를 최대 10초 동안 녹음해요. 마이크는 ‘녹음 시작’을 누를 때만 켜지고, 10초가 되면 저절로 멈춰요.'),
    el('p', { class: 'card-desc card-desc-small' }, '처음에는 ‘1초 이상’ 녹음해야 저장할 수 있고, 다시 녹음은 모두 3번까지 할 수 있어요.'),
    recorderSlot,
    recordLive,
  );

  // ── 꾸미기 폼 ───────────────────────────────────────────
  const draftForm = createDraftForm('my', EMPTY_DRAFT, (valid) => {
    saveButton.classList.toggle('btn-pulse', valid && draft !== null && phase === 'draft');
    formError.hidden = true;
    formError.textContent = '';
  });
  const formError = el('p', { class: 'form-error', role: 'alert', 'data-testid': 'form-error', hidden: true });
  const saveLabel = el('span', {}, '내 우표로 저장');
  const saveButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-primary btn-lg',
      'data-testid': 'save-my-sound',
      onclick: () => void handleSave(),
    },
    icon('check', 20),
    saveLabel,
  );
  const idbNoticeForm = el('p', { class: 'idb-notice', 'data-testid': 'idb-notice', role: 'status', hidden: true });
  const formCard = el(
    'section',
    { class: 'my-card form-card', 'aria-labelledby': 'form-heading', hidden: true },
    el('div', { class: 'card-head' }, el('h2', { id: 'form-heading' }, '우표 꾸미기'), el('span', { class: 'card-tag' }, '제목 필수 · 태그 1~3개')),
    draftForm.element,
    idbNoticeForm,
    formError,
    el('div', { class: 'form-actions' }, saveButton),
  );

  // ── 내 우표 목록 ─────────────────────────────────────────
  const listCount = el('span', { class: 'list-count', 'data-testid': 'my-list-count' }, '0 / 20');
  const clearAllButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-ghost btn-small btn-danger-text',
      'data-testid': 'clear-all-my-sounds',
      onclick: () => void handleClearAll(),
    },
    '전체 삭제',
  );
  const listStatus = el('p', { class: 'list-status', 'data-testid': 'my-list-status' });
  const listRoot = el('ul', { class: 'my-list', 'data-testid': 'my-sound-list' });
  const listHeading = el('h2', { id: 'list-heading', tabindex: '-1' }, '내 우표');
  const posterButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary btn-small',
      'data-testid': 'my-poster',
      onclick: () => void handlePoster(),
    },
    icon('print', 18),
    el('span', {}, '학교 소리 포스터 만들기 (최근 5개)'),
  );
  const posterWrap = el(
    'div',
    { class: 'my-poster-row', hidden: true },
    posterButton,
    el('p', { class: 'my-poster-note' }, '최근 내 우표 5개를 A4 가로 비율(1600×1200) PNG 포스터로 저장해요. 파일은 이 기기에만 저장돼요.'),
  );
  const listCard = el(
    'section',
    { class: 'my-card list-card', 'aria-labelledby': 'list-heading' },
    el('div', { class: 'card-head' }, listHeading, el('div', { class: 'list-head-right' }, listCount, clearAllButton)),
    listStatus,
    posterWrap,
    listRoot,
  );

  content.append(
    el(
      'section',
      { class: 'privacy-banner', 'aria-label': '개인정보 안내' },
      el(
        'p',
        { class: 'privacy-lock', 'data-testid': 'my-privacy-note' },
        icon('lock', 18),
        el('strong', {}, '이 기기에만 저장돼요 · 서버로 보내지 않아요'),
      ),
      el('p', { class: 'privacy-guide' }, PRIVACY_GUIDE),
      el('p', { class: 'privacy-guide privacy-guide-sub' }, '학교나 친구와 함께 쓰는 기기라면 사용한 뒤 내 우표를 지워 주세요.'),
    ),
    quickLinks,
    recorderCard,
    formCard,
    listCard,
  );
  container.appendChild(content);

  // ── 화면 상태 ───────────────────────────────────────────
  let mounted = true;
  let phase: Phase = 'idle';
  let micDisabled = false;
  let errorMessage = '';
  let attemptsUsed = 0;
  let draft: DraftRecording | null = null;
  let saving = false;
  let recordingToken = 0;
  let recorderSession: RecordingSession | null = null;
  let recRefs: RecordingViewRefs | null = null;
  let announcedThresholds = new Set<number>();

  // paintRecorder()가 갱신하는 참조들
  let previewButton: HTMLButtonElement | null = null;
  let previewTime: HTMLElement | null = null;
  let previewError: HTMLElement | null = null;
  let previewStateKey = '';
  const playButtons = new Map<string, { button: HTMLButtonElement; title: string }>();
  const playStateKeys = new Map<string, string>();
  const objectUrls = new Map<string, string>();

  function announce(message: string): void {
    recordLive.textContent = message;
  }

  function urlForRecord(record: MySoundRecord): string {
    let url = objectUrls.get(record.id);
    if (!url) {
      url = URL.createObjectURL(record.blob);
      objectUrls.set(record.id, url);
    }
    return url;
  }

  function revokeRecordUrl(id: string): void {
    const url = objectUrls.get(id);
    if (url) {
      URL.revokeObjectURL(url);
      objectUrls.delete(id);
    }
  }

  // ── 재생 버튼 상태 갱신 ─────────────────────────────────
  function refreshPlaybackUI(snap: PlayerSnapshot = getPlayerSnapshot()): void {
    if (!mounted) return;
    if (previewButton && draft) {
      const mine = snap.src === draft.url;
      const active = mine && (snap.status === 'playing' || snap.status === 'loading');
      const stateKey = `${mine ? snap.status : 'other'}:${draft.url}`;
      if (stateKey !== previewStateKey) {
        previewStateKey = stateKey;
        previewButton.replaceChildren(
          icon(active ? 'stop' : 'play', 18),
          el('span', {}, snap.status === 'loading' && mine ? '불러오는 중…' : active ? '정지' : '미리 듣기'),
        );
        previewButton.setAttribute('aria-label', active ? '미리 듣기 정지' : '녹음한 소리 미리 듣기');
        previewButton.disabled = mine && snap.status === 'loading';
      }
      if (previewTime) {
        if (active) {
          const left = Math.max(0, draft.durationSec - (mine ? snap.currentTime : 0));
          previewTime.textContent = `재생 중 · 남은 시간 ${clockText(left)}`;
        } else {
          previewTime.textContent = `길이 ${formatDuration(draft.durationSec)} · ${Math.max(1, Math.round(draft.sizeBytes / 1024))}KB`;
        }
      }
      if (previewError) {
        if (mine && snap.status === 'error' && snap.errorMessage) {
          previewError.hidden = false;
          previewError.textContent = snap.errorMessage;
        } else {
          previewError.hidden = true;
        }
      }
    }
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

  const unsubscribePlayer = subscribePlayer((snap) => refreshPlaybackUI(snap));

  // ── 녹음 UI 그리기 ───────────────────────────────────────
  function paintRecorder(): void {
    if (!mounted) return;
    recorderSlot.replaceChildren();
    recRefs = null;
    previewButton = null;
    previewTime = null;
    previewError = null;
    previewStateKey = '';

    if (phase === 'requesting' || phase === 'processing') {
      recorderSlot.appendChild(
        el(
          'div',
          { class: 'rec-status-block', 'data-testid': phase === 'requesting' ? 'rec-requesting' : 'rec-processing', role: 'status' },
          el('span', { class: 'rec-spinner', 'aria-hidden': 'true' }),
          el('p', { class: 'rec-status-text' }, phase === 'requesting' ? '마이크 권한을 확인하고 있어요…' : '녹음을 마무리하는 중이에요…'),
        ),
      );
      return;
    }

    if (phase === 'recording') {
      const timeEl = el('span', { class: 'rec-time', 'data-testid': 'record-time' }, '0:00 / 0:10');
      const remainEl = el('span', { class: 'rec-remain', 'data-testid': 'record-remain' }, '남은 시간 10초');
      const barsWrap = el('div', { class: 'level-meter', 'aria-hidden': 'true' });
      const bars: HTMLElement[] = [];
      for (let i = 0; i < LEVEL_PATTERN.length; i++) {
        const bar = el('span', { class: 'level-bar' });
        bar.style.height = '10%';
        bars.push(bar);
        barsWrap.appendChild(bar);
      }
      const progressFill = el('div', { class: 'progress-fill' });
      const stopButton = el(
        'button',
        { type: 'button', class: 'btn btn-danger btn-lg', 'data-testid': 'record-stop', onclick: () => void stopRecording() },
        icon('stop', 20),
        el('span', {}, '정지'),
      );
      recorderSlot.appendChild(
        el(
          'div',
          { class: 'rec-live-block', 'data-testid': 'recording-live' },
          el(
            'div',
            { class: 'rec-live-head' },
            el('span', { class: 'rec-pill' }, el('span', { class: 'rec-dot rec-dot-live', 'aria-hidden': 'true' }), el('span', {}, '녹음 중')),
            timeEl,
            remainEl,
          ),
          barsWrap,
          el('div', { class: 'progress-track rec-progress', 'aria-hidden': 'true' }, progressFill),
          el(
            'div',
            { class: 'rec-controls' },
            stopButton,
            el('p', { class: 'rec-tip' }, '10초가 되면 저절로 멈춰요. 지금 멈추려면 ‘정지’를 눌러 주세요.'),
          ),
        ),
      );
      recRefs = { timeEl, remainEl, bars, progressFill };
      const session = recorderSession;
      if (session) updateRecordingDisplay(session.elapsedMs());
      return;
    }

    // idle / draft
    const hasDraft = phase === 'draft' && draft !== null;
    if (hasDraft && draft) {
      const currentDraft = draft;
      previewButton = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-secondary',
          'data-testid': 'preview-button',
          onclick: () => {
            void toggleClip(currentDraft.url);
          },
        },
        icon('play', 18),
        el('span', {}, '미리 듣기'),
      );
      previewTime = el('span', { class: 'preview-time', 'data-testid': 'preview-time' });
      previewError = el('p', { class: 'preview-error', role: 'alert', hidden: true });
      const remaining = remainingAttempts(attemptsUsed);
      const reRecordButton = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-secondary',
          'data-testid': 'rerecord-button',
          disabled: remaining <= 0 || micDisabled,
          onclick: () => void startNewRecording(true),
        },
        icon('mic', 18),
        el('span', {}, `다시 녹음 (${remaining}회 남음)`),
      );
      const newStartButton = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-ghost',
          'data-testid': 'new-start-button',
          onclick: () => handleNewStart(),
        },
        '새로 시작',
      );
      recorderSlot.appendChild(
        el(
          'div',
          { class: 'draft-block', 'data-testid': 'draft-block' },
          el('div', { class: 'draft-preview' }, previewButton, previewTime),
          previewError,
          remaining <= 0
            ? el(
                'p',
                { class: 'rec-limit-note', 'data-testid': 'attempt-limit-note' },
                '녹음은 3번까지 할 수 있어요. 이대로 저장하거나 ‘새로 시작’을 눌러 주세요.',
              )
            : null,
          el('div', { class: 'draft-actions' }, reRecordButton, newStartButton),
        ),
      );
    }

    if (errorMessage) {
      recorderSlot.appendChild(
        el('p', { class: 'record-error', role: 'alert', 'data-testid': 'record-error' }, errorMessage),
      );
    }

    if (!hasDraft) {
      if (micDisabled) {
        recorderSlot.appendChild(
          el(
            'div',
            { class: 'rec-idle' },
            el(
              'button',
              { type: 'button', class: 'btn btn-primary btn-lg', disabled: true, 'data-testid': 'record-start' },
              el('span', {}, '녹음 시작 (사용할 수 없음)'),
            ),
            el(
              'a',
              { class: 'btn btn-secondary', href: '#/home', 'data-testid': 'rec-go-home' },
              icon('headphones', 18),
              el('span', {}, '내장 우표 들으러 가기'),
            ),
          ),
        );
      } else {
        const remaining = remainingAttempts(attemptsUsed);
        if (remaining <= 0) {
          recorderSlot.appendChild(
            el(
              'div',
              { class: 'rec-idle' },
              el(
                'button',
                { type: 'button', class: 'btn btn-primary btn-lg', disabled: true, 'data-testid': 'record-start' },
                el('span', {}, '녹음 횟수를 다 썼어요 (3 / 3)'),
              ),
              el(
                'button',
                { type: 'button', class: 'btn btn-secondary', 'data-testid': 'new-start-button', onclick: () => handleNewStart() },
                '새로 시작',
              ),
              el('p', { class: 'rec-note' }, '‘새로 시작’을 누르면 녹음을 처음부터 다시 할 수 있어요.'),
            ),
          );
        } else {
          const startLabel = attemptsUsed > 0 ? `다시 녹음 (${remaining}회 남음)` : '녹음 시작 (최대 10초)';
          recorderSlot.appendChild(
            el(
              'div',
              { class: 'rec-idle' },
              el(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-primary btn-lg btn-pulse',
                  'data-testid': 'record-start',
                  onclick: () => void startNewRecording(attemptsUsed > 0),
                },
                el('span', { class: 'rec-dot', 'aria-hidden': 'true' }),
                el('span', {}, startLabel),
              ),
              el(
                'p',
                { class: 'rec-note' },
                '마이크 권한은 이 버튼을 누를 때만 요청해요. 조용한 곳에서 사람을 특정할 수 없는 소리를 담아 보세요.',
              ),
            ),
          );
        }
      }
    }

    refreshPlaybackUI();
  }

  function paintFormVisibility(): void {
    if (!mounted) return;
    const hasDraft = draft !== null && phase === 'draft';
    formCard.hidden = draft === null;
    const idbOk = store.state.idbAvailable;
    idbNoticeForm.hidden = idbOk;
    idbNoticeForm.textContent = idbOk ? '' : IDB_UNAVAILABLE_MESSAGE;
    saveButton.disabled = saving || !idbOk || draft === null;
    saveLabel.textContent = saving ? '저장하는 중…' : '내 우표로 저장';
    const valid = draftForm.isValidNow();
    saveButton.classList.toggle('btn-pulse', valid && hasDraft && !saving && idbOk);
  }

  function updateRecordingDisplay(elapsedMs: number): void {
    if (!recRefs) return;
    const elapsedSec = Math.floor(elapsedMs / 1000);
    recRefs.timeEl.textContent = `0:${String(Math.min(10, elapsedSec)).padStart(2, '0')} / 0:10`;
    const remainSec = Math.max(0, Math.ceil((10000 - elapsedMs) / 1000));
    recRefs.remainEl.textContent = `남은 시간 ${remainSec}초`;
    recRefs.progressFill.style.width = `${Math.min(100, (elapsedMs / 10000) * 100)}%`;
    for (const threshold of [5, 2]) {
      if (remainSec <= threshold && !announcedThresholds.has(threshold)) {
        announcedThresholds.add(threshold);
        announce(`녹음 중, ${threshold}초 남았어요.`);
      }
    }
  }

  function updateLevelDisplay(level: number): void {
    if (!recRefs) return;
    const clamped = Math.max(0, Math.min(1, level));
    recRefs.bars.forEach((bar, index) => {
      const height = 10 + clamped * LEVEL_PATTERN[index] * 88;
      bar.style.height = `${height.toFixed(1)}%`;
    });
  }

  // ── 녹음 시작·정지·완료 ─────────────────────────────────
  async function startNewRecording(isRetry: boolean): Promise<void> {
    if (phase === 'requesting' || phase === 'recording' || phase === 'processing') return;
    if (micDisabled) return;
    if (isRetry && attemptsUsed >= MY_SOUND_LIMITS.maxAttempts) return;
    if (!isRetry && attemptsUsed >= MY_SOUND_LIMITS.maxAttempts) return;
    // 미리 듣기·다른 소리가 재생 중이면 멈춘다
    stopClip();
    const token = ++recordingToken;
    errorMessage = '';
    phase = 'requesting';
    paintRecorder();
    announce('마이크 권한을 확인하고 있어요.');
    try {
      const session = await startRecording(10, {
        onTick: (ms) => {
          if (token === recordingToken) updateRecordingDisplay(ms);
        },
        onLevel: (level) => {
          if (token === recordingToken) updateLevelDisplay(level);
        },
        onAutoStop: (result) => {
          if (token !== recordingToken) return;
          recorderSession = null;
          void finishRecording(token, result);
        },
      });
      if (!mounted || token !== recordingToken) {
        session.cancel();
        return;
      }
      recorderSession = session;
      attemptsUsed += 1;
      announcedThresholds = new Set();
      phase = 'recording';
      paintRecorder();
      updateRecordingDisplay(0);
      paintFormVisibility();
      announce('녹음을 시작했어요. 최대 10초예요.');
    } catch (error) {
      if (!mounted || token !== recordingToken) return;
      const code = error instanceof RecorderError ? error.code : 'unknown';
      if (code !== 'unknown') {
        micDisabled = true;
        errorMessage = MIC_UNAVAILABLE_MESSAGE;
      } else {
        errorMessage = '녹음을 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
      }
      phase = draft ? 'draft' : 'idle';
      paintRecorder();
      paintFormVisibility();
      announce(errorMessage);
    }
  }

  async function stopRecording(): Promise<void> {
    if (phase !== 'recording' || !recorderSession) return;
    const session = recorderSession;
    recorderSession = null;
    const token = recordingToken;
    phase = 'processing';
    paintRecorder();
    try {
      const result = await session.stop();
      await finishRecording(token, result);
    } catch {
      if (!mounted || token !== recordingToken) return;
      phase = draft ? 'draft' : 'idle';
      errorMessage = '녹음을 마치지 못했어요. 다시 시도해 주세요.';
      paintRecorder();
      paintFormVisibility();
      announce(errorMessage);
    }
  }

  async function finishRecording(token: number, result: RecordingResult): Promise<void> {
    if (!mounted || token !== recordingToken) return;
    phase = 'processing';
    paintRecorder();
    const shortMessage = validateRecordedDuration(result.durationSec);
    if (shortMessage) {
      errorMessage = shortMessage;
      phase = draft ? 'draft' : 'idle';
      paintRecorder();
      paintFormVisibility();
      announce(shortMessage);
      return;
    }
    const durationSec = clampDurationSec(result.durationSec);
    if (draft) URL.revokeObjectURL(draft.url);
    draft = {
      blob: result.blob,
      url: URL.createObjectURL(result.blob),
      durationSec,
      mime: result.mime,
      sizeBytes: result.sizeBytes,
    };
    errorMessage = '';
    phase = 'draft';
    paintRecorder();
    paintFormVisibility();
    draftForm.clearErrors();
    formError.hidden = true;
    announce(`녹음이 끝났어요. ${formatDuration(durationSec)}짜리 소리예요. 미리 듣고 꾸며서 저장해 보세요.`);
  }

  function handleNewStart(): void {
    recordingToken++;
    if (recorderSession) {
      recorderSession.cancel();
      recorderSession = null;
    }
    stopClip();
    if (draft) {
      URL.revokeObjectURL(draft.url);
      draft = null;
    }
    attemptsUsed = 0;
    errorMessage = '';
    phase = 'idle';
    draftForm.setDraft({ ...EMPTY_DRAFT, tags: [] });
    draftForm.clearErrors();
    formError.hidden = true;
    formError.textContent = '';
    paintRecorder();
    paintFormVisibility();
    announce('새로 시작할 준비가 됐어요. ‘녹음 시작’을 눌러 주세요.');
    recorderSlot.querySelector<HTMLButtonElement>('[data-testid="record-start"]')?.focus();
  }

  // ── 저장 ────────────────────────────────────────────────
  async function handleSave(): Promise<void> {
    if (saving || !draft) return;
    if (!store.state.idbAvailable) {
      formError.hidden = false;
      formError.textContent = IDB_UNAVAILABLE_MESSAGE;
      return;
    }
    const values = draftForm.getDraft();
    const validation = validateMySoundDraft(values);
    if (!validation.ok) {
      draftForm.showErrors(validation.errors);
      draftForm.focusFirstError(validation.errors);
      return;
    }
    draftForm.clearErrors();
    formError.hidden = true;

    let evictId: string | null = null;
    if (needsEviction(store.state.mySounds.length)) {
      const oldest = oldestMySound(store.state.mySounds);
      if (oldest) {
        const ok = await confirmModal({
          title: '가장 오래된 내 우표를 삭제할까요?',
          body: `내 우표는 ${MY_SOUND_LIMITS.maxCount}개까지 저장할 수 있어요. 가장 오래된 ‘${oldest.title}’을(를) 지우고 지금 녹음한 소리를 저장할까요?`,
          confirmLabel: '가장 오래된 우표 지우고 저장',
          cancelLabel: '취소',
          danger: true,
          testId: 'my-evict',
        });
        if (!ok) return;
        evictId = oldest.id;
      }
    }

    const record: MySoundRecord = {
      ...buildMySoundMeta({
        id: makeId(),
        createdAt: Date.now(),
        durationSec: draft.durationSec,
        mime: draft.mime,
        sizeBytes: draft.sizeBytes,
        draft: values,
      }),
      blob: draft.blob,
    };

    saving = true;
    paintFormVisibility();
    try {
      if (evictId) {
        stopIfPlayingId(evictId);
        await store.deleteMySound(evictId);
        revokeRecordUrl(evictId);
      }
      await store.addMySound(record);
      URL.revokeObjectURL(draft.url);
      draft = null;
      attemptsUsed = 0;
      errorMessage = '';
      phase = 'idle';
      saving = false;
      draftForm.setDraft({ ...EMPTY_DRAFT, tags: [] });
      draftForm.clearErrors();
      paintRecorder();
      paintFormVisibility();
      renderList();
      showToast('내 우표에 저장했어요. 이 기기에만 남아요.', 'success');
      listHeading.focus({ preventScroll: true });
      listCard.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      saving = false;
      paintFormVisibility();
      formError.hidden = false;
      formError.textContent = isQuotaError(error)
        ? QUOTA_MESSAGE
        : '내 우표를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
    }
  }

  // ── 목록 ────────────────────────────────────────────────
  function stopIfPlayingId(id: string): void {
    const url = objectUrls.get(id);
    if (url && isPlayingSrc(url)) stopClip();
  }

  function renderList(): void {
    if (!mounted) return;
    const records = store.state.mySounds;
    listCount.textContent = `${records.length} / ${MY_SOUND_LIMITS.maxCount}`;
    clearAllButton.disabled = records.length === 0 || !store.state.idbAvailable;
    posterWrap.hidden = records.length === 0 || !store.state.idbAvailable;
    posterButton.disabled = records.length === 0;
    playButtons.clear();
    playStateKeys.clear();
    listRoot.replaceChildren();

    if (!store.state.mySoundsLoaded) {
      listStatus.hidden = false;
      listStatus.textContent = '내 우표를 불러오는 중이에요…';
      return;
    }
    if (!store.state.idbAvailable) {
      listStatus.hidden = false;
      listStatus.textContent = IDB_UNAVAILABLE_MESSAGE;
    } else if (records.length === 0) {
      listStatus.hidden = false;
      listStatus.textContent = '아직 저장한 내 우표가 없어요. 위에서 ‘녹음 시작’을 눌러 첫 소리를 담아 보세요.';
    } else {
      listStatus.hidden = true;
      listStatus.textContent = '';
    }

    for (const record of records) {
      const url = urlForRecord(record);
      const playButton = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-secondary btn-small',
          'data-testid': 'my-play',
          'aria-label': `${record.title} 재생`,
          onclick: () => {
            void toggleClip(url);
          },
        },
        icon('play', 16),
        el('span', {}, '재생'),
      );
      playButtons.set(record.id, { button: playButton, title: record.title });

      const metaParts: string[] = [];
      metaParts.push(record.tags.map((tag) => `#${tag}`).join(' '));
      if (record.placeNote) metaParts.push(`장소 메모: ${record.placeNote}`);
      metaParts.push(formatCreatedAt(record.createdAt));

      const item = el(
        'li',
        { class: 'my-item', 'data-testid': 'my-item', dataset: { soundId: record.id } },
        el(
          'div',
          { class: 'my-item-main' },
          el(
            'div',
            { class: 'my-item-head' },
            el('h3', { class: 'my-item-title' }, record.title),
            el('span', { class: 'duration-chip' }, formatDuration(record.durationSec)),
          ),
          el('p', { class: 'my-item-meta' }, metaParts.join(' · ')),
          record.description ? el('p', { class: 'my-item-desc' }, record.description) : null,
        ),
        el(
          'div',
          { class: 'my-item-actions' },
          playButton,
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-small',
              'data-testid': 'my-edit',
              'aria-label': `${record.title} 편집`,
              onclick: () => openEditModal(record),
            },
            icon('edit', 16),
            el('span', {}, '편집'),
          ),
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-small',
              'data-testid': 'my-card',
              'aria-label': `${record.title} 카드 PNG로 저장`,
              onclick: () => void handleExportCard(record),
            },
            icon('card', 16),
            el('span', {}, '카드 PNG'),
          ),
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-small btn-danger-text',
              'data-testid': 'my-delete',
              'aria-label': `${record.title} 삭제`,
              onclick: () => void handleDelete(record),
            },
            icon('trash', 16),
            el('span', {}, '삭제'),
          ),
        ),
      );
      listRoot.appendChild(item);
    }
    refreshPlaybackUI();
  }

  async function handleDelete(record: MySoundRecord): Promise<void> {
    const ok = await confirmModal({
      title: '내 우표를 삭제할까요?',
      body: `‘${record.title}’을(를) 이 기기에서 지울까요? 지우면 되돌릴 수 없어요.`,
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
      testId: 'my-delete',
    });
    if (!ok) return;
    stopIfPlayingId(record.id);
    try {
      await store.deleteMySound(record.id);
      revokeRecordUrl(record.id);
      renderList();
      showToast('내 우표를 삭제했어요.');
    } catch {
      showToast('내 우표를 삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'error');
    }
  }

  async function handleExportCard(record: MySoundRecord): Promise<void> {
    try {
      await exportMySoundCard(record);
      showToast('내 소리 카드를 PNG로 저장했어요.');
    } catch {
      showToast('카드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'error');
    }
  }

  async function handlePoster(): Promise<void> {
    const records = store.state.mySounds;
    if (records.length === 0) return;
    posterButton.disabled = true;
    try {
      await exportSchoolPoster(records);
      showToast(`학교 소리 포스터를 PNG로 저장했어요. (최근 ${Math.min(5, records.length)}개)`);
    } catch {
      showToast('포스터를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'error');
    } finally {
      posterButton.disabled = store.state.mySounds.length === 0;
    }
  }

  async function handleClearAll(): Promise<void> {
    const count = store.state.mySounds.length;
    if (count === 0) return;
    const ok = await confirmModal({
      title: '내 우표를 모두 삭제할까요?',
      body: `녹음한 내 우표 ${count}개와 메모를 이 기기에서 모두 지울까요? 이 작업은 되돌릴 수 없어요. 우표첩에 모은 세계 우표와 설정은 그대로 남아요.`,
      confirmLabel: '모두 삭제',
      cancelLabel: '취소',
      danger: true,
      testId: 'my-clear-all',
    });
    if (!ok) return;
    stopClip();
    try {
      await store.clearMySounds();
      for (const id of Array.from(objectUrls.keys())) revokeRecordUrl(id);
      renderList();
      showToast('내 우표를 모두 지웠어요. 우표첩과 설정은 그대로예요.', 'success');
    } catch {
      showToast('내 우표를 지우지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'error');
    }
  }

  function openEditModal(record: MySoundRecord): void {
    const initial: MySoundDraft = {
      title: record.title,
      description: record.description,
      tags: record.tags,
      placeNote: record.placeNote,
    };
    const form = createDraftForm('edit', initial);
    const errorBox = el('p', { class: 'form-error', role: 'alert', 'data-testid': 'edit-error', hidden: true });
    openModal({
      title: '내 우표 편집',
      body: el('div', { class: 'edit-body' }, form.element, errorBox),
      size: 'md',
      testId: 'edit-modal',
      actions: [
        { label: '취소', kind: 'secondary', testId: 'edit-cancel' },
        {
          label: '저장',
          kind: 'primary',
          testId: 'edit-save',
          onClick: (close) => {
            void (async () => {
              const values = form.getDraft();
              const validation = validateMySoundDraft(values);
              if (!validation.ok) {
                form.showErrors(validation.errors);
                form.focusFirstError(validation.errors);
                return;
              }
              form.clearErrors();
              errorBox.hidden = true;
              try {
                const updated = updateMySoundMeta(toMySoundMeta(record), values);
                await store.updateMySound(updated);
                close();
                renderList();
                showToast('내 우표를 고쳤어요.', 'success');
              } catch {
                errorBox.hidden = false;
                errorBox.textContent = '내 우표를 고치지 못했어요. 잠시 뒤 다시 시도해 주세요.';
              }
            })();
          },
        },
      ],
    });
  }

  // ── 화면 준비 ───────────────────────────────────────────
  if (!isRecordingSupported()) {
    micDisabled = true;
    errorMessage = MIC_UNAVAILABLE_MESSAGE;
  }
  paintRecorder();
  paintFormVisibility();
  renderList();

  const unsubscribeStore = store.subscribe(() => {
    if (!mounted) return;
    renderList();
    paintFormVisibility();
  });

  const onPageHide = () => {
    recordingToken++;
    if (recorderSession) {
      recorderSession.cancel();
      recorderSession = null;
    }
    stopClip();
  };
  window.addEventListener('pagehide', onPageHide);

  void store.loadMySounds();

  return {
    el: root,
    cleanup() {
      mounted = false;
      recordingToken++;
      if (recorderSession) {
        recorderSession.cancel();
        recorderSession = null;
      }
      stopClip();
      unsubscribePlayer();
      unsubscribeStore();
      window.removeEventListener('pagehide', onPageHide);
      if (draft) {
        URL.revokeObjectURL(draft.url);
        draft = null;
      }
      for (const id of Array.from(objectUrls.keys())) revokeRecordUrl(id);
    },
  };
}
