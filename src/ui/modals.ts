import { HELP_SECTIONS } from '../data/help-content';
import { UPDATES } from '../data/updates';
import { openModal } from '../app/modal';
import { getLanguage, t } from '../i18n';
import { el, icon } from './dom';

export function openHelpModal(): void {
  const lang = getLanguage();
  const body = el('div', { class: 'help-body' }, el('p', { class: 'help-lead' }, t('help.lead')));
  for (const section of HELP_SECTIONS[lang]) {
    body.appendChild(
      el(
        'section',
        { class: 'help-section' },
        el('h3', {}, section.title),
        ...section.paragraphs.map((text) => el('p', {}, text)),
      ),
    );
  }
  openModal({
    title: t('help.title'),
    body,
    size: 'md',
    testId: 'help-modal',
  });
}

function formatUpdateDate(date: string, lang: 'ko' | 'en'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const dateObj = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(dateObj);
}

export function openUpdatesModal(): void {
  const lang = getLanguage();
  const body = el(
    'div',
    { class: 'updates-body' },
    el('p', { class: 'updates-lead' }, t('updates.lead')),
  );
  for (const entry of UPDATES) {
    const itemsText = lang === 'en' ? entry.itemsEn : entry.items;
    const items = el('ul', { class: 'updates-list' });
    for (const item of itemsText) items.appendChild(el('li', {}, item));
    body.appendChild(
      el(
        'section',
        { class: 'updates-entry' },
        el('h3', { class: 'updates-date' }, formatUpdateDate(entry.date, lang)),
        items,
      ),
    );
  }
  body.appendChild(el('p', { class: 'updates-note' }, icon('history', 18), t('updates.note')));
  openModal({
    title: t('updates.title'),
    body,
    size: 'md',
    testId: 'updates-modal',
  });
}
