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
import { trimAudioBlob } from '../audio/trim';
import { confirmModal, openModal } from '../app/modal';
import { store } from '../app/store';
import { showToast } from '../app/toast';
import type { View } from '../app/view';
import {
  MY_SOUND_LIMITS,
  MY_SOUND_TAGS,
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
import { getLanguage, t } from '../i18n';
import { formatShortDate, mySoundTagLabel } from '../i18n/content';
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
  const lang = getLanguage();
  const selected = new Set<string>();

  const titleInput = el('input', {
    type: 'text',
    id: `${prefix}-title`,
    class: 'text-input',
    maxlength: String(MY_SOUND_LIMITS.title),
    autocomplete: 'off',
    placeholder: t('my.titlePh'),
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
    placeholder: t('my.descPh'),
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
      mySoundTagLabel(tag, lang),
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
    placeholder: t('my.placePh'),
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
    return validateMySoundDraft(getDraft(), getLanguage()).ok;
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
        el('label', { for: `${prefix}-title` }, `${t('my.titleLabel')} `, el('span', { class: 'required-mark' }, t('my.required'))),
        titleCount,
      ),
      titleInput,
      titleError,
    ),
    el(
      'div',
      { class: 'form-row' },
      el(
        'div',
        { class: 'form-label-row' },
        el('label', { for: `${prefix}-description` }, `${t('my.descLabel')} `, el('span', { class: 'optional-mark' }, t('my.optional'))),
        descCount,
      ),
      descInput,
      descError,
    ),
    el(
      'div',
      { class: 'form-row' },
      el(
        'div',
        { class: 'form-label-row' },
        el('span', { class: 'form-label', id: `${prefix}-tags-label-text` }, `${t('my.tagsLabel')} `, el('span', { class: 'required-mark' }, t('my.tagsRange'))),
        tagCount,
      ),
      tagGroup,
      tagsError,
    ),
    el(
      'div',
      { class: 'form-row' },
      el(
        'div',
        { class: 'form-label-row' },
        el('label', { for: `${prefix}-place` }, `${t('my.placeLabel')} `, el('span', { class: 'optional-mark' }, t('my.optional'))),
        placeCount,
      ),
      placeInput,
      el('p', { class: 'field-hint', id: `${prefix}-place-hint` }, t('my.placeHint')),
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
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, t('nav.home'))),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, t('my.title'))),
    el('span', { class: 'topbar-note' }, t('my.topNote')),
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
      el('span', {}, t('my.calendarLink')),
    ),
    el(
      'a',
      { class: 'btn btn-ghost btn-small', href: '#/teacher', 'data-testid': 'my-teacher-link' },
      icon('print', 18),
      el('span', {}, t('my.teacherLink')),
    ),
    el(
      'a',
      { class: 'btn btn-ghost btn-small', href: '#/portfolio', 'data-testid': 'my-portfolio-link' },
      icon('print', 18),
      el('span', {}, t('my.portfolioBtn')),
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
    el('div', { class: 'card-head' }, el('h2', { id: 'rec-heading' }, t('my.recHeading')), el('span', { class: 'card-tag' }, t('my.recTag'))),
    el('p', { class: 'card-desc' }, t('my.recDesc1')),
    el('p', { class: 'card-desc card-desc-small' }, t('my.recDesc2')),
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
  const saveLabel = el('span', {}, t('my.save'));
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
    el('div', { class: 'card-head' }, el('h2', { id: 'form-heading' }, t('my.formHeading')), el('span', { class: 'card-tag' }, t('my.formTag'))),
    draftForm.element,
    idbNoticeForm,
    formError,
    el('div', { class: 'form-actions' }, saveButton),
  );

  // ── 내 우표 목록 ─────────────────────────────────────────
  const listCount = el('span', { class: 'list-count', 'data-testid': 'my-list-count' }, '0 / 20');
  const storageUsage = el('span', { class: 'list-storage', 'data-testid': 'my-storage-usage' });
  const clearAllButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-ghost btn-small btn-danger-text',
      'data-testid': 'clear-all-my-sounds',
      onclick: () => void handleClearAll(),
    },
    t('my.clearAll'),
  );
  const searchInput = el('input', {
    type: 'search',
    id: 'my-search',
    class: 'text-input my-search',
    placeholder: t('my.searchPlaceholder'),
    autocomplete: 'off',
    'data-testid': 'my-search',
  });
  const sortSelect = el(
    'select',
    { id: 'my-sort', class: 'text-input my-sort', 'data-testid': 'my-sort' },
    el('option', { value: 'newest' }, t('my.sortNewest')),
    el('option', { value: 'oldest' }, t('my.sortOldest')),
    el('option', { value: 'title' }, t('my.sortTitle')),
    el('option', { value: 'duration' }, t('my.sortDuration')),
  );
  const myTools = el(
    'div',
    { class: 'my-tools' },
    el(
      'div',
      { class: 'my-tool-field my-tool-search' },
      el('label', { class: 'sr-only', for: 'my-search' }, t('my.searchLabel')),
      searchInput,
    ),
    el(
      'div',
      { class: 'my-tool-field my-tool-sort' },
      el('label', { class: 'sr-only', for: 'my-sort' }, t('my.sortLabel')),
      sortSelect,
    ),
  );
  const listStatus = el('p', { class: 'list-status', 'data-testid': 'my-list-status' });
  const listRoot = el('ul', { class: 'my-list', 'data-testid': 'my-sound-list' });
  const listHeading = el('h2', { id: 'list-heading', tabindex: '-1' }, t('my.listHeading'));
  const posterButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary btn-small',
      'data-testid': 'my-poster',
      onclick: () => void handlePoster(),
    },
    icon('print', 18),
    el('span', {}, t('my.posterBtn')),
  );
  const posterWrap = el(
    'div',
    { class: 'my-poster-row', hidden: true },
    posterButton,
    el('p', { class: 'my-poster-note' }, t('my.posterNote')),
  );
  const listCard = el(
    'section',
    { class: 'my-card list-card', 'aria-labelledby': 'list-heading' },
    el(
      'div',
      { class: 'card-head' },
      listHeading,
      el('div', { class: 'list-head-right' }, listCount, clearAllButton),
    ),
    el('p', { class: 'list-storage-row' }, storageUsage),
    myTools,
    listStatus,
    posterWrap,
    listRoot,
  );

  content.append(
    el(
      'section',
      { class: 'privacy-banner', 'aria-label': t('my.privacyStrong') },
      el(
        'p',
        { class: 'privacy-lock', 'data-testid': 'my-privacy-note' },
        icon('lock', 18),
        el('strong', {}, t('my.privacyStrong')),
      ),
      el('p', { class: 'privacy-guide' }, t('my.privacyGuide')),
      el('p', { class: 'privacy-guide privacy-guide-sub' }, t('my.privacyGuideSub')),
    ),
    quickLinks,
    recorderCard,
    formCard,
    listCard,
  );
  container.appendChild(content);

  // ── 화면 상태 ───────────────────────────────────────────
  let mounted = true;
  let searchQuery = '';
  let sortBy: 'newest' | 'oldest' | 'title' | 'duration' = 'newest';
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    renderList();
  });
  sortSelect.addEventListener('change', () => {
    sortBy = sortSelect.value as typeof sortBy;
    renderList();
  });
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
          el('span', {}, snap.status === 'loading' && mine ? t('my.previewLoading') : active ? t('my.stop') : t('my.preview')),
        );
        previewButton.setAttribute('aria-label', active ? t('my.previewStopAria') : t('my.previewAria'));
        previewButton.disabled = mine && snap.status === 'loading';
      }
      if (previewTime) {
        if (active) {
          const left = Math.max(0, draft.durationSec - (mine ? snap.currentTime : 0));
          previewTime.textContent = t('my.previewPlaying', { clock: clockText(left) });
        } else {
          previewTime.textContent = t('my.previewLength', {
            dur: formatDuration(draft.durationSec),
            kb: Math.max(1, Math.round(draft.sizeBytes / 1024)),
          });
        }
      }
      if (previewError) {
        if (mine && snap.status === 'error' && snap.errorMessage) {
          previewError.hidden = false;
          previewError.textContent = snap.errorKind === 'offline' ? t('audio.offline') : t('audio.loadError');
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
      entry.button.replaceChildren(icon(playing ? 'stop' : 'play', 16), el('span', {}, playing ? t('my.stop') : t('my.play')));
      entry.button.setAttribute('aria-label', playing ? t('my.stopAria', { title: entry.title }) : t('my.playAria', { title: entry.title }));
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
          el('p', { class: 'rec-status-text' }, phase === 'requesting' ? t('my.recRequesting') : t('my.recProcessing')),
        ),
      );
      return;
    }

    if (phase === 'recording') {
      const timeEl = el('span', { class: 'rec-time', 'data-testid': 'record-time' }, '0:00 / 0:10');
      const remainEl = el('span', { class: 'rec-remain', 'data-testid': 'record-remain' }, t('my.recRemaining', { n: 10 }));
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
        el('span', {}, t('my.stop')),
      );
      recorderSlot.appendChild(
        el(
          'div',
          { class: 'rec-live-block', 'data-testid': 'recording-live' },
          el(
            'div',
            { class: 'rec-live-head' },
            el('span', { class: 'rec-pill' }, el('span', { class: 'rec-dot rec-dot-live', 'aria-hidden': 'true' }), el('span', {}, t('my.recording'))),
            timeEl,
            remainEl,
          ),
          barsWrap,
          el('div', { class: 'progress-track rec-progress', 'aria-hidden': 'true' }, progressFill),
          el(
            'div',
            { class: 'rec-controls' },
            stopButton,
            el('p', { class: 'rec-tip' }, t('my.recTip')),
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
        el('span', {}, t('my.preview')),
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
        el('span', {}, t('my.recAgain', { n: remaining })),
      );
      const newStartButton = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-ghost',
          'data-testid': 'new-start-button',
          onclick: () => handleNewStart(),
        },
        t('my.newStart'),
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
                t('my.attemptLimitNote'),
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
              el('span', {}, t('my.recUnavailable')),
            ),
            el(
              'a',
              { class: 'btn btn-secondary', href: '#/home', 'data-testid': 'rec-go-home' },
              icon('headphones', 18),
              el('span', {}, t('my.recGoHome')),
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
                el('span', {}, t('my.attemptsExhausted')),
              ),
              el(
                'button',
                { type: 'button', class: 'btn btn-secondary', 'data-testid': 'new-start-button', onclick: () => handleNewStart() },
                t('my.newStart'),
              ),
              el('p', { class: 'rec-note' }, t('my.attemptsResetNote')),
            ),
          );
        } else {
          const startLabel = attemptsUsed > 0 ? t('my.recAgain', { n: remaining }) : t('my.recStart');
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
              el('p', { class: 'rec-note' }, t('my.recNote')),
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
    idbNoticeForm.textContent = idbOk ? '' : t('my.idbUnavailable');
    saveButton.disabled = saving || !idbOk || draft === null;
    saveLabel.textContent = saving ? t('my.saving') : t('my.save');
    const valid = draftForm.isValidNow();
    saveButton.classList.toggle('btn-pulse', valid && hasDraft && !saving && idbOk);
  }

  function updateRecordingDisplay(elapsedMs: number): void {
    if (!recRefs) return;
    const elapsedSec = Math.floor(elapsedMs / 1000);
    recRefs.timeEl.textContent = `0:${String(Math.min(10, elapsedSec)).padStart(2, '0')} / 0:10`;
    const remainSec = Math.max(0, Math.ceil((10000 - elapsedMs) / 1000));
    recRefs.remainEl.textContent = t('my.recRemaining', { n: remainSec });
    recRefs.progressFill.style.width = `${Math.min(100, (elapsedMs / 10000) * 100)}%`;
    for (const threshold of [5, 2]) {
      if (remainSec <= threshold && !announcedThresholds.has(threshold)) {
        announcedThresholds.add(threshold);
        announce(threshold === 5 ? t('my.live5') : t('my.live2'));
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
    announce(t('my.liveRequesting'));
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
      announce(t('my.liveStarted'));
    } catch (error) {
      if (!mounted || token !== recordingToken) return;
      const code = error instanceof RecorderError ? error.code : 'unknown';
      if (code !== 'unknown') {
        micDisabled = true;
        errorMessage = t('my.micUnavailable');
      } else {
        errorMessage = t('my.startError');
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
      errorMessage = t('my.finishError');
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
    announce(t('my.liveDone', { dur: formatDuration(durationSec) }));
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
    announce(t('my.liveReady'));
    recorderSlot.querySelector<HTMLButtonElement>('[data-testid="record-start"]')?.focus();
  }

  // ── 저장 ────────────────────────────────────────────────
  async function handleSave(): Promise<void> {
    if (saving || !draft) return;
    if (!store.state.idbAvailable) {
      formError.hidden = false;
      formError.textContent = t('my.idbUnavailable');
      return;
    }
    const values = draftForm.getDraft();
    const validation = validateMySoundDraft(values, getLanguage());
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
          title: t('my.evictTitle'),
          body: t('my.evictBody', { max: MY_SOUND_LIMITS.maxCount, title: oldest.title }),
          confirmLabel: t('my.evictConfirm'),
          cancelLabel: t('common.cancel'),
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
      showToast(t('my.toastSaved'), 'success');
      listHeading.focus({ preventScroll: true });
      listCard.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      saving = false;
      paintFormVisibility();
      formError.hidden = false;
      formError.textContent = isQuotaError(error) ? t('my.quota') : t('my.saveError');
    }
  }

  // ── 목록 ────────────────────────────────────────────────
  function stopIfPlayingId(id: string): void {
    const url = objectUrls.get(id);
    if (url && isPlayingSrc(url)) stopClip();
  }

  function renderList(): void {
    if (!mounted) return;
    const currentLang = getLanguage();
    const records = store.state.mySounds;
    const totalBytes = records.reduce((sum, item) => sum + Math.max(0, item.sizeBytes), 0);
    const totalKb = totalBytes > 0 ? Math.max(1, Math.round(totalBytes / 1024)) : 0;
    listCount.textContent = `${records.length} / ${MY_SOUND_LIMITS.maxCount}`;
    storageUsage.textContent = t('my.storageUsage', {
      kb: totalKb,
      count: records.length,
      max: MY_SOUND_LIMITS.maxCount,
    });
    clearAllButton.disabled = records.length === 0 || !store.state.idbAvailable;
    posterWrap.hidden = records.length === 0 || !store.state.idbAvailable;
    posterButton.disabled = records.length === 0;
    playButtons.clear();
    playStateKeys.clear();
    listRoot.replaceChildren();

    if (!store.state.mySoundsLoaded) {
      listStatus.hidden = false;
      listStatus.textContent = t('my.listLoading');
      return;
    }
    if (!store.state.idbAvailable) {
      listStatus.hidden = false;
      listStatus.textContent = t('my.idbUnavailable');
      return;
    }
    if (records.length === 0) {
      listStatus.hidden = false;
      listStatus.textContent = t('my.listEmpty');
      return;
    }

    const query = searchQuery.trim().toLowerCase();
    const filtered = records.filter((record) => {
      if (!query) return true;
      const haystack = [
        record.title,
        record.description,
        record.placeNote,
        ...record.tags,
        ...record.tags.map((tag) => mySoundTagLabel(tag, currentLang)),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
    const visible = filtered.slice();
    if (sortBy === 'oldest') visible.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    else if (sortBy === 'title') visible.sort((a, b) => a.title.localeCompare(b.title, currentLang === 'ko' ? 'ko' : 'en') || b.createdAt - a.createdAt);
    else if (sortBy === 'duration') visible.sort((a, b) => b.durationSec - a.durationSec || b.createdAt - a.createdAt);

    if (visible.length === 0) {
      listStatus.hidden = false;
      listStatus.textContent = t('my.filterEmpty');
      return;
    }
    listStatus.hidden = true;
    listStatus.textContent = '';

    for (const record of visible) {
      const url = urlForRecord(record);
      const playButton = el(
        'button',
        {
          type: 'button',
          class: 'btn btn-secondary btn-small',
          'data-testid': 'my-play',
          'aria-label': t('my.playAria', { title: record.title }),
          onclick: () => {
            void toggleClip(url);
          },
        },
        icon('play', 16),
        el('span', {}, t('my.play')),
      );
      playButtons.set(record.id, { button: playButton, title: record.title });

      const metaParts: string[] = [];
      metaParts.push(record.tags.map((tag) => `#${mySoundTagLabel(tag, currentLang)}`).join(' '));
      if (record.placeNote) metaParts.push(t('my.placeMemo', { note: record.placeNote }));
      metaParts.push(formatShortDate(record.createdAt, currentLang));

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
              'data-testid': 'my-trim',
              'aria-label': t('my.trimAria', { title: record.title }),
              onclick: () => openTrimModal(record),
            },
            icon('trim', 16),
            el('span', {}, t('my.trim')),
          ),
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-small',
              'data-testid': 'my-edit',
              'aria-label': t('my.editAria', { title: record.title }),
              onclick: () => openEditModal(record),
            },
            icon('edit', 16),
            el('span', {}, t('my.edit')),
          ),
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-small',
              'data-testid': 'my-card',
              'aria-label': t('my.cardAria', { title: record.title }),
              onclick: () => void handleExportCard(record),
            },
            icon('card', 16),
            el('span', {}, t('my.cardBtn')),
          ),
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-small btn-danger-text',
              'data-testid': 'my-delete',
              'aria-label': t('my.deleteAria', { title: record.title }),
              onclick: () => void handleDelete(record),
            },
            icon('trash', 16),
            el('span', {}, t('my.delete')),
          ),
        ),
      );
      listRoot.appendChild(item);
    }
    refreshPlaybackUI();
  }

  function openTrimModal(record: MySoundRecord): void {
    const max = Math.max(1, Math.round(record.durationSec * 10) / 10);
    const startInput = el('input', {
      type: 'range',
      id: 'trim-start',
      class: 'volume-range',
      min: '0',
      max: String(max),
      step: '0.1',
      value: '0',
      'data-testid': 'trim-start',
    });
    const endInput = el('input', {
      type: 'range',
      id: 'trim-end',
      class: 'volume-range',
      min: '0',
      max: String(max),
      step: '0.1',
      value: String(max),
      'data-testid': 'trim-end',
    });
    const lengthText = el('p', { class: 'trim-length', 'data-testid': 'trim-length', 'aria-live': 'polite' });
    const errorEl = el('p', { class: 'form-error', role: 'alert', 'data-testid': 'trim-error', hidden: true });
    let busy = false;

    function spanNow(): number {
      return Math.max(0, Math.round((Number(endInput.value) - Number(startInput.value)) * 10) / 10);
    }
    function syncTrim(): void {
      const span = spanNow();
      lengthText.textContent = t('my.trimLength', { n: span.toFixed(1) });
    }
    startInput.addEventListener('input', () => {
      if (Number(startInput.value) > Number(endInput.value)) endInput.value = startInput.value;
      errorEl.hidden = true;
      syncTrim();
    });
    endInput.addEventListener('input', () => {
      if (Number(endInput.value) < Number(startInput.value)) startInput.value = endInput.value;
      errorEl.hidden = true;
      syncTrim();
    });
    syncTrim();

    const body = el(
      'div',
      { class: 'trim-body' },
      el('p', { class: 'trim-desc' }, t('my.trimDesc')),
      el(
        'div',
        { class: 'trim-field' },
        el('label', { for: 'trim-start' }, `${t('my.trimStart')} `, el('span', { 'data-testid': 'trim-start-value' }, '0.0')),
        startInput,
      ),
      el(
        'div',
        { class: 'trim-field' },
        el('label', { for: 'trim-end' }, `${t('my.trimEnd')} `, el('span', { 'data-testid': 'trim-end-value' }, max.toFixed(1))),
        endInput,
      ),
      lengthText,
      errorEl,
    );
    const startValue = body.querySelector<HTMLElement>('[data-testid="trim-start-value"]');
    const endValue = body.querySelector<HTMLElement>('[data-testid="trim-end-value"]');
    const syncValues = () => {
      if (startValue) startValue.textContent = Number(startInput.value).toFixed(1);
      if (endValue) endValue.textContent = Number(endInput.value).toFixed(1);
    };
    startInput.addEventListener('input', syncValues);
    endInput.addEventListener('input', syncValues);

    openModal({
      title: t('my.trimTitle'),
      body,
      size: 'sm',
      testId: 'trim-modal',
      actions: [
        { label: t('common.cancel'), kind: 'secondary', testId: 'trim-cancel' },
        {
          label: t('my.trimSave'),
          kind: 'primary',
          testId: 'trim-save',
          onClick: (close) => {
            if (busy) return;
            const start = Number(startInput.value);
            const end = Number(endInput.value);
            const span = Math.round((end - start) * 10) / 10;
            if (span < 1) {
              errorEl.hidden = false;
              errorEl.textContent = t('my.trimTooShort');
              return;
            }
            if (Math.abs(span - record.durationSec) < 0.05) {
              errorEl.hidden = false;
              errorEl.textContent = t('my.trimSame');
              return;
            }
            busy = true;
            errorEl.hidden = true;
            void (async () => {
              try {
                stopIfPlayingId(record.id);
                const trimmed = await trimAudioBlob(record.blob, start, end);
                await store.replaceMySoundAudio(record.id, trimmed);
                revokeRecordUrl(record.id);
                close();
                renderList();
                showToast(t('my.trimSaved'), 'success');
              } catch {
                errorEl.hidden = false;
                errorEl.textContent = t('my.trimError');
              } finally {
                busy = false;
              }
            })();
          },
        },
      ],
    });
  }

  async function handleDelete(record: MySoundRecord): Promise<void> {
    const ok = await confirmModal({
      title: t('my.deleteTitle'),
      body: t('my.deleteBody', { title: record.title }),
      confirmLabel: t('my.deleteConfirm'),
      cancelLabel: t('common.cancel'),
      danger: true,
      testId: 'my-delete',
    });
    if (!ok) return;
    stopIfPlayingId(record.id);
    try {
      await store.deleteMySound(record.id);
      revokeRecordUrl(record.id);
      renderList();
      showToast(t('my.toastDeleted'));
    } catch {
      showToast(t('my.deleteError'), 'error');
    }
  }

  async function handleExportCard(record: MySoundRecord): Promise<void> {
    try {
      await exportMySoundCard(record);
      showToast(t('my.toastCardSaved'));
    } catch {
      showToast(t('my.toastCardError'), 'error');
    }
  }

  async function handlePoster(): Promise<void> {
    const records = store.state.mySounds;
    if (records.length === 0) return;
    posterButton.disabled = true;
    try {
      await exportSchoolPoster(records);
      showToast(t('my.toastPosterSaved', { n: Math.min(5, records.length) }));
    } catch {
      showToast(t('my.toastPosterError'), 'error');
    } finally {
      posterButton.disabled = store.state.mySounds.length === 0;
    }
  }

  async function handleClearAll(): Promise<void> {
    const count = store.state.mySounds.length;
    if (count === 0) return;
    const ok = await confirmModal({
      title: t('my.clearTitle'),
      body: t('my.clearBody', { count }),
      confirmLabel: t('my.clearConfirm'),
      cancelLabel: t('common.cancel'),
      danger: true,
      testId: 'my-clear-all',
    });
    if (!ok) return;
    stopClip();
    try {
      await store.clearMySounds();
      for (const id of Array.from(objectUrls.keys())) revokeRecordUrl(id);
      renderList();
      showToast(t('my.toastClearedAll'), 'success');
    } catch {
      showToast(t('my.clearError'), 'error');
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
      title: t('my.editTitle'),
      body: el('div', { class: 'edit-body' }, form.element, errorBox),
      size: 'md',
      testId: 'edit-modal',
      actions: [
        { label: t('common.cancel'), kind: 'secondary', testId: 'edit-cancel' },
        {
          label: t('my.editSave'),
          kind: 'primary',
          testId: 'edit-save',
          onClick: (close) => {
            void (async () => {
              const values = form.getDraft();
              const validation = validateMySoundDraft(values, getLanguage());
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
                showToast(t('my.editSaved'), 'success');
              } catch {
                errorBox.hidden = false;
                errorBox.textContent = t('my.editError');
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
    errorMessage = t('my.micUnavailable');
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
