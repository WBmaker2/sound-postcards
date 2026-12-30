import { confirmModal } from '../app/modal';
import { effectiveReducedMotion, store } from '../app/store';
import { showToast } from '../app/toast';
import type { View } from '../app/view';
import { stampsPack } from '../data/stamps-pack';
import { MY_SOUND_LIMITS } from '../domain/my-sounds';
import type { Settings } from '../domain/types';
import { STORAGE_KEYS } from '../storage/local';
import { el, icon } from './dom';
import { openHelpModal, openUpdatesModal } from './modals';
import { createOfflinePackPanel } from './offline-pack';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

function segmented<T extends string>(
  name: string,
  legend: string,
  options: SegmentedOption<T>[],
  current: T,
  testIdPrefix: string,
  onChange: (value: T) => void,
): { fieldset: HTMLFieldSetElement; inputs: HTMLInputElement[] } {
  const inputs: HTMLInputElement[] = [];
  const group = el('div', { class: 'segmented' });
  for (const option of options) {
    const input = el('input', {
      type: 'radio',
      name,
      value: option.value,
      checked: option.value === current,
      'data-testid': `${testIdPrefix}-${option.value}`,
      onchange: () => {
        if (input.checked) onChange(option.value);
      },
    });
    inputs.push(input);
    group.appendChild(
      el('label', { class: 'segmented-option' }, input, el('span', {}, option.label)),
    );
  }
  const fieldset = el(
    'fieldset',
    { class: 'setting-field' },
    el('legend', {}, legend),
    group,
  );
  return { fieldset, inputs };
}

export function renderSettingsView(): View {
  const root = el('div', { class: 'view view-settings' });
  const container = el('div', { class: 'container narrow-container' });
  root.appendChild(container);

  const topbar = el(
    'header',
    { class: 'topbar' },
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, '홈')),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, '설정')),
    el('span', { class: 'topbar-note' }, '이 기기에만 저장'),
  );
  container.appendChild(topbar);

  const content = el('div', { class: 'settings-body' });

  // ── 소리 ────────────────────────────────────────────────
  const volumeOutput = el('output', { class: 'volume-output', for: 'setting-volume', 'data-testid': 'volume-output' });
  const volumeInput = el('input', {
    type: 'range',
    id: 'setting-volume',
    class: 'volume-range',
    min: '0',
    max: '100',
    step: '5',
    value: String(store.state.settings.volume),
    'aria-describedby': 'volume-hint',
    'data-testid': 'volume-range',
    oninput: () => {
      store.updateSettings({ volume: Number(volumeInput.value) });
    },
  });
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-sound-heading' },
      el('h2', { id: 'settings-sound-heading' }, '소리'),
      el(
        'div',
        { class: 'setting-field' },
        el(
          'div',
          { class: 'volume-label-row' },
          el('label', { for: 'setting-volume' }, '볼륨'),
          volumeOutput,
        ),
        volumeInput,
        el('div', { class: 'volume-scale', 'aria-hidden': 'true' }, el('span', {}, '0'), el('span', {}, '50'), el('span', {}, '100')),
        el(
          'p',
          { class: 'field-hint', id: 'volume-hint' },
          '기본은 70이에요. 재생 중에도 바로 바뀌고, 0을 고르면 소리가 나지 않아요.',
        ),
      ),
    ),
  );

  // ── 보기 ────────────────────────────────────────────────
  const fontSeg = segmented<Settings['fontSize']>(
    'setting-font-size',
    '글자 크기',
    [
      { value: 'md', label: '보통' },
      { value: 'lg', label: '크게' },
    ],
    store.state.settings.fontSize,
    'font-size',
    (value) => store.updateSettings({ fontSize: value }),
  );
  const themeSeg = segmented<Settings['theme']>(
    'setting-theme',
    '테마',
    [
      { value: 'light', label: '밝게' },
      { value: 'dark', label: '어둡게' },
    ],
    store.state.settings.theme,
    'theme',
    (value) => store.updateSettings({ theme: value }),
  );
  const motionInput = el('input', {
    type: 'checkbox',
    id: 'setting-reduced-motion',
    class: 'switch-input',
    checked: store.state.settings.reducedMotion,
    'data-testid': 'reduced-motion-toggle',
    'aria-describedby': 'motion-hint',
    onchange: () => {
      store.updateSettings({ reducedMotion: motionInput.checked });
    },
  });
  const motionHint = el('p', { class: 'field-hint', id: 'motion-hint' });
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-display-heading' },
      el('h2', { id: 'settings-display-heading' }, '보기'),
      fontSeg.fieldset,
      themeSeg.fieldset,
      el(
        'div',
        { class: 'setting-field switch-field' },
        el(
          'label',
          { class: 'switch-label', for: 'setting-reduced-motion' },
          el(
            'span',
            { class: 'switch-text' },
            el('span', { class: 'switch-title' }, '모션 줄이기'),
            el(
              'span',
              { class: 'switch-desc' },
              '파형 애니메이션과 화면 전환 움직임을 줄이고, 파형은 정적인 모양과 진행 막대로 보여 줘요.',
            ),
          ),
          motionInput,
        ),
        motionHint,
      ),
    ),
  );

  // ── 오프라인 소리 팩 ─────────────────────────────────────
  const offlinePanel = createOfflinePackPanel({ testIdPrefix: 'settings-offline' });
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-offline-heading' },
      el('h2', { id: 'settings-offline-heading' }, '오프라인 소리 팩'),
      el(
        'p',
        { class: 'field-hint' },
        '인터넷이 없어도 세계 소리 우표를 들을 수 있도록 소리 30개를 이 기기에 저장해 둘 수 있어요. 앱 화면과 해설은 한 번 연 뒤부터는 오프라인에서도 그대로 동작해요.',
      ),
      offlinePanel.element,
    ),
  );

  // ── 내 우표 ──────────────────────────────────────────────
  const myCountText = el('p', { class: 'field-hint', 'data-testid': 'settings-my-count' });
  const clearMyButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-danger-ghost',
      'data-testid': 'settings-clear-my-sounds',
      onclick: () => void handleClearMySounds(),
    },
    icon('trash', 18),
    el('span', {}, '내 우표 전체 삭제'),
  );
  async function handleClearMySounds(): Promise<void> {
    const count = store.state.mySounds.length;
    if (count === 0) return;
    const ok = await confirmModal({
      title: '내 우표를 모두 삭제할까요?',
      body: `녹음한 내 우표 ${count}개와 메모를 이 기기에서 모두 지울까요? 이 작업은 되돌릴 수 없고, 우표첩에 모은 세계 우표와 설정은 그대로 남아요.`,
      confirmLabel: '내 우표 모두 삭제',
      cancelLabel: '취소',
      danger: true,
      testId: 'settings-clear-my',
    });
    if (!ok) return;
    try {
      await store.clearMySounds();
      showToast('내 우표를 모두 지웠어요. 우표첩과 설정은 그대로예요.', 'success');
    } catch {
      showToast('내 우표를 지우지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'error');
    }
  }
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-my-heading' },
      el('h2', { id: 'settings-my-heading' }, '내 우표'),
      myCountText,
      el(
        'p',
        { class: 'field-hint' },
        '내 우표는 이 기기의 브라우저 저장소(IndexedDB)에만 저장돼요. 우표첩에 모은 세계 우표와는 따로 관리해요.',
      ),
      clearMyButton,
    ),
  );

  // ── 데이터와 초기화 ──────────────────────────────────────
  const resetSettingsButton = el(
    'button',
    {
      type: 'button',
      class: 'btn btn-secondary',
      'data-testid': 'settings-reset',
      onclick: () => void handleResetSettings(),
    },
    '설정 초기화',
  );
  async function handleResetSettings(): Promise<void> {
    const ok = await confirmModal({
      title: '설정을 기본값으로 되돌릴까요?',
      body: '볼륨 70, 보통 글자 크기, 밝은 테마, 모션 줄이기 꺼짐으로 돌아가요. 우표첩에 모은 우표와 내 우표, 오프라인 소리 팩은 그대로 남아요.',
      confirmLabel: '설정 초기화',
      cancelLabel: '취소',
      testId: 'settings-reset',
    });
    if (!ok) return;
    store.resetSettings();
    showToast('설정을 기본값으로 되돌렸어요.', 'success');
  }
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-data-heading' },
      el('h2', { id: 'settings-data-heading' }, '데이터와 초기화'),
      el(
        'dl',
        { class: 'data-dl' },
        el(
          'div',
          {},
          el('dt', {}, '우표첩·설정'),
          el('dd', {}, `이 브라우저의 localStorage (${STORAGE_KEYS.collection}, ${STORAGE_KEYS.settings}, ${STORAGE_KEYS.packCacheState})`),
        ),
        el(
          'div',
          {},
          el('dt', {}, '내 우표(녹음)'),
          el('dd', {}, `이 기기의 IndexedDB “sound-postcards” 저장소의 mySounds (최대 ${MY_SOUND_LIMITS.maxCount}개, 오디오 Blob과 메모)`),
        ),
        el(
          'div',
          {},
          el('dt', {}, '오프라인 소리 팩'),
          el('dd', {}, '이 브라우저의 Cache Storage “sound-pack-v1” (기본 팩 소리 30개)'),
        ),
        el(
          'div',
          {},
          el('dt', {}, '소리 감상 노트'),
          el(
            'dd',
            {},
            `이 브라우저의 localStorage (${STORAGE_KEYS.notes}) — 우표마다 ‘들리는 요소 3가지’와 ‘떠오르는 장면’ 메모`,
          ),
        ),
        el(
          'div',
          {},
          el('dt', {}, '테마 소리 팩'),
          el('dd', {}, '테마 팩 우표첩은 기본 우표첩과 별도 키(localStorage)에 저장되고, 테마 소리는 한 번 들으면 Cache Storage에 자동 저장돼요.'),
        ),
        el(
          'div',
          {},
          el('dt', {}, '서버·계정·개인정보'),
          el('dd', {}, '계정, 서버, 위치 권한, 광고, 분석 도구를 쓰지 않아요. 녹음과 메모는 어디로도 전송되지 않아요.'),
        ),
      ),
      el(
        'div',
        { class: 'settings-actions' },
        resetSettingsButton,
        el('a', { class: 'btn btn-secondary', href: '#/album' }, '우표첩에서 초기화하기'),
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => openHelpModal() }, '도움말 보기'),
      ),
    ),
  );

  // ── 앱 정보 ──────────────────────────────────────────────
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-about-heading' },
      el('h2', { id: 'settings-about-heading' }, '앱 정보'),
      el('p', { class: 'field-hint' }, `10초 소리 우표 v0.2.0 · 개발용 예시 팩(${stampsPack.packId}) · 무료, 계정 없음`),
      el(
        'div',
        { class: 'settings-actions' },
        el('button', { type: 'button', class: 'btn btn-secondary', 'data-testid': 'settings-updates', onclick: () => openUpdatesModal() }, icon('history', 18), '업데이트 내역'),
        el('a', { class: 'btn btn-secondary', href: '#/licenses', 'data-testid': 'settings-licenses' }, '라이선스·출처'),
        el('a', { class: 'btn btn-secondary', href: '#/teacher', 'data-testid': 'settings-teacher' }, icon('print', 18), '교사용 수업 카드'),
        el('a', { class: 'btn btn-secondary', href: '#/calendar' }, icon('calendar', 18), '내 우표 달력'),
      ),
    ),
  );

  container.appendChild(content);

  // ── 상태 동기화 ──────────────────────────────────────────
  function syncControls(): void {
    const s = store.state.settings;
    volumeInput.value = String(s.volume);
    volumeOutput.textContent = `${s.volume}%`;
    volumeInput.setAttribute('aria-valuetext', `${s.volume}%`);
    for (const input of fontSeg.inputs) input.checked = input.value === s.fontSize;
    for (const input of themeSeg.inputs) input.checked = input.value === s.theme;
    motionInput.checked = s.reducedMotion;

    const systemMotion = effectiveReducedMotion({ ...s, reducedMotion: false });
    if (s.reducedMotion && systemMotion) {
      motionHint.textContent = '모션 줄이기를 켰어요. 기기의 ‘동작 줄이기’ 설정도 함께 적용 중이에요.';
    } else if (s.reducedMotion) {
      motionHint.textContent = '모션 줄이기를 켰어요. 파형은 정적으로, 진행은 막대로 보여 줘요.';
    } else if (systemMotion) {
      motionHint.textContent = '기기의 ‘동작 줄이기’ 설정이 켜져 있어서 자동으로 모션을 줄여 보여 줘요.';
    } else {
      motionHint.textContent = '기본은 꺼짐이에요. 켜면 파형이 정적으로 보이고 진행 막대로 바뀌어요.';
    }

    const myCount = store.state.mySounds.length;
    myCountText.textContent = store.state.idbAvailable
      ? `지금 내 우표 ${myCount} / ${MY_SOUND_LIMITS.maxCount}개`
      : '이 브라우저에서는 내 우표를 저장할 수 없어요. 미리 듣기만 가능해요.';
    clearMyButton.disabled = myCount === 0 || !store.state.idbAvailable;
  }
  syncControls();
  const unsubscribe = store.subscribe(syncControls);
  void offlinePanel.refreshStatus();

  return {
    el: root,
    cleanup() {
      unsubscribe();
      offlinePanel.destroy();
    },
  };
}
