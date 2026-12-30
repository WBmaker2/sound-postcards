import type { SoundStamp } from '../domain/types';
import { openModal } from '../app/modal';
import { t } from '../i18n';
import { createExplanationCard } from './explanation-card';

/** 우표첩에서 모은 우표를 눌렀을 때 여는 상세 모달 (빼기 버튼 없음) */
export function openStampDetailModal(stamp: SoundStamp): void {
  let controller: ReturnType<typeof createExplanationCard> | null = null;
  const card = createExplanationCard({
    stamp,
    compact: true,
    headingLevel: 'h3',
    collectedNote: t('exp.modalNote'),
  });
  controller = card;
  openModal({
    title: t('exp.modalTitle'),
    body: card.element,
    size: 'md',
    testId: 'stamp-detail-modal',
    onClose: () => controller?.destroy(),
  });
}
