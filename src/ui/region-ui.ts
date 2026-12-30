import { getRegion } from '../domain/regions';
import type { RegionId } from '../domain/types';
import { regionName } from '../i18n/content';
import { t } from '../i18n';
import { el } from './dom';

/** 권역의 색과 무늬를 함께 보여 주는 작은 원형 표본 (장식) */
export function regionSwatch(regionId: RegionId, extraClass = ''): HTMLSpanElement {
  const region = getRegion(regionId);
  return el('span', {
    class: `region-swatch pattern-${region.pattern} ${extraClass}`.trim(),
    dataset: { region: region.id },
    'aria-hidden': 'true',
  });
}

/** 권역 이름 배지: 색 + 무늬 + 이름을 함께 표시한다. (현재 언어로 이름 표시) */
export function regionBadge(regionId: RegionId, extraClass = ''): HTMLSpanElement {
  const region = getRegion(regionId);
  return el(
    'span',
    {
      class: `region-badge pattern-${region.pattern} ${extraClass}`.trim(),
      dataset: { region: region.id },
    },
    regionName(regionId),
  );
}

export function sampleBadge(): HTMLSpanElement {
  return el('span', { class: 'sample-badge', 'data-testid': 'sample-badge' }, t('common.sampleBadge'));
}
