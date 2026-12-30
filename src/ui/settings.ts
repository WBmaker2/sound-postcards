import { confirmModal } from '../app/modal';
import { navigate } from '../app/router';
import { effectiveReducedMotion, store } from '../app/store';
import { showToast } from '../app/toast';
import type { View } from '../app/view';
import { stampsPack } from '../data/stamps-pack';
import { MY_SOUND_LIMITS } from '../domain/my-sounds';
import type { Settings } from '../domain/types';
import { t } from '../i18n';
import { STORAGE_KEYS, collectionKey } from '../storage/local';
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
    group.appendChild(el('label', { class: 'segmented-option' }, input, el('span', {}, option.label)));
  }
  const fieldset = el('fieldset', { class: 'setting-field' }, el('legend', {}, legend), group);
  return { fieldset, inputs };
}

export function renderSettingsView(): View {
  const root = el('div', { class: 'view view-settings' });
  const container = el('div', { class: 'container narrow-container' });
  root.appendChild(container);

  const topbar = el(
    'header',
    { class: 'topbar' },
    el('a', { class: 'topbar-back', href: '#/home' }, icon('back', 20), el('span', {}, t('nav.home'))),
    el('div', { class: 'topbar-title-wrap' }, el('h1', { class: 'topbar-title' }, t('settings.title'))),
    el('span', { class: 'topbar-note' }, t('settings.topNote')),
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
      el('h2', { id: 'settings-sound-heading' }, t('settings.soundHeading')),
      el(
        'div',
        { class: 'setting-field' },
        el(
          'div',
          { class: 'volume-label-row' },
          el('label', { for: 'setting-volume' }, t('settings.volume')),
          volumeOutput,
        ),
        volumeInput,
        el('div', { class: 'volume-scale', 'aria-hidden': 'true' }, el('span', {}, '0'), el('span', {}, '50'), el('span', {}, '100')),
        el('p', { class: 'field-hint', id: 'volume-hint' }, t('settings.volumeHint')),
      ),
    ),
  );

  // ── 보기 ────────────────────────────────────────────────
  const fontSeg = segmented<Settings['fontSize']>(
    'setting-font-size',
    t('settings.fontSize'),
    [
      { value: 'md', label: t('settings.fontMd') },
      { value: 'lg', label: t('settings.fontLg') },
    ],
    store.state.settings.fontSize,
    'font-size',
    (value) => store.updateSettings({ fontSize: value }),
  );
  const themeSeg = segmented<Settings['theme']>(
    'setting-theme',
    t('settings.theme'),
    [
      { value: 'light', label: t('settings.themeLight') },
      { value: 'dark', label: t('settings.themeDark') },
    ],
    store.state.settings.theme,
    'theme',
    (value) => store.updateSettings({ theme: value }),
  );
  const langSeg = segmented<Settings['language']>(
    'setting-language',
    t('settings.language'),
    [
      { value: 'ko', label: t('settings.langKo') },
      { value: 'en', label: t('settings.langEn') },
    ],
    store.state.settings.language,
    'lang',
    (value) => {
      store.updateSettings({ language: value });
      // 화면 전체를 새 언어로 다시 그린다 (설정 화면은 해시로 다시 열면 새로 그려진다)
      navigate('#/settings');
    },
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
      el('h2', { id: 'settings-display-heading' }, t('settings.displayHeading')),
      langSeg.fieldset,
      el('p', { class: 'field-hint' }, t('settings.languageHint')),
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
            el('span', { class: 'switch-title' }, t('settings.motionTitle')),
            el('span', { class: 'switch-desc' }, t('settings.motionDesc')),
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
      el('h2', { id: 'settings-offline-heading' }, t('settings.offlineHeading')),
      el('p', { class: 'field-hint' }, t('settings.offlineDesc')),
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
    el('span', {}, t('settings.clearMy')),
  );
  async function handleClearMySounds(): Promise<void> {
    const count = store.state.mySounds.length;
    if (count === 0) return;
    const ok = await confirmModal({
      title: t('my.clearTitle'),
      body: t('my.clearBody', { count }),
      confirmLabel: t('my.clearConfirm'),
      cancelLabel: t('common.cancel'),
      danger: true,
      testId: 'settings-clear-my',
    });
    if (!ok) return;
    try {
      await store.clearMySounds();
      showToast(t('my.toastClearedAll'), 'success');
    } catch {
      showToast(t('settings.clearMyError'), 'error');
    }
  }
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-my-heading' },
      el('h2', { id: 'settings-my-heading' }, t('settings.myHeading')),
      myCountText,
      el('p', { class: 'field-hint' }, t('settings.myDesc')),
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
    t('settings.resetSettings'),
  );
  async function handleResetSettings(): Promise<void> {
    const ok = await confirmModal({
      title: t('settings.resetTitle'),
      body: t('settings.resetBody'),
      confirmLabel: t('settings.resetConfirm'),
      cancelLabel: t('common.cancel'),
      testId: 'settings-reset',
    });
    if (!ok) return;
    store.resetSettings();
    navigate('#/settings');
    showToast(t('settings.resetToast'), 'success');
  }
  const storedKeys = [
    collectionKey('sound-postcards-sample-v1', 'sound-postcards-sample-v1'),
    `${STORAGE_KEYS.collection}:<packId>`,
    STORAGE_KEYS.settings,
    STORAGE_KEYS.packCacheState,
    STORAGE_KEYS.notes,
  ].join(', ');
  const dataItems: Array<[string, string]> = [
    [t('settings.dataCollected'), t('settings.dataCollectedDesc', { keys: storedKeys })],
    [t('settings.dataSounds'), t('settings.dataSoundsDesc', { max: MY_SOUND_LIMITS.maxCount })],
    [t('settings.dataOffline'), t('settings.dataOfflineDesc')],
    [t('settings.dataNotes'), t('settings.dataNotesDesc', { key: STORAGE_KEYS.notes })],
    [t('settings.dataThemes'), t('settings.dataThemesDesc')],
    [t('settings.dataPrivacy'), t('settings.dataPrivacyDesc')],
  ];
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-data-heading' },
      el('h2', { id: 'settings-data-heading' }, t('settings.dataHeading')),
      el('dl', { class: 'data-dl' }, ...dataItems.map(([term, desc]) => el('div', {}, el('dt', {}, term), el('dd', {}, desc)))),
      el(
        'div',
        { class: 'settings-actions' },
        resetSettingsButton,
        el('a', { class: 'btn btn-secondary', href: '#/album' }, t('settings.resetFromAlbum')),
        el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => openHelpModal() }, t('settings.openHelp')),
      ),
    ),
  );

  // ── 앱 정보 ──────────────────────────────────────────────
  content.appendChild(
    el(
      'section',
      { class: 'settings-card', 'aria-labelledby': 'settings-about-heading' },
      el('h2', { id: 'settings-about-heading' }, t('settings.aboutHeading')),
      el('p', { class: 'field-hint' }, t('settings.aboutText', { packId: stampsPack.packId })),
      el(
        'div',
        { class: 'settings-actions' },
        el(
          'button',
          { type: 'button', class: 'btn btn-secondary', 'data-testid': 'settings-updates', onclick: () => openUpdatesModal() },
          icon('history', 18),
          t('settings.updates'),
        ),
        el(
          'a',
          { class: 'btn btn-secondary', href: '#/licenses', 'data-testid': 'settings-licenses' },
          t('settings.licenses'),
        ),
        el(
          'a',
          { class: 'btn btn-secondary', href: '#/teacher', 'data-testid': 'settings-teacher' },
          icon('print', 18),
          t('settings.teacher'),
        ),
        el(
          'a',
          { class: 'btn btn-secondary', href: '#/calendar' },
          icon('calendar', 18),
          t('settings.calendar'),
        ),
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
    for (const input of langSeg.inputs) input.checked = input.value === s.language;
    motionInput.checked = s.reducedMotion;

    const systemMotion = effectiveReducedMotion({ ...s, reducedMotion: false });
    if (s.reducedMotion && systemMotion) motionHint.textContent = t('settings.motionHintBoth');
    else if (s.reducedMotion) motionHint.textContent = t('settings.motionHintOn');
    else if (systemMotion) motionHint.textContent = t('settings.motionHintSystem');
    else motionHint.textContent = t('settings.motionHintOff');

    const myCount = store.state.mySounds.length;
    myCountText.textContent = store.state.idbAvailable
      ? t('settings.myCount', { count: myCount, max: MY_SOUND_LIMITS.maxCount })
      : t('my.idbUnavailable');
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
