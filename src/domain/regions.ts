import type { RegionId } from './types';

export type RegionPattern = 'dots' | 'stripes' | 'waves' | 'zigzag' | 'grid' | 'diamonds';

export interface RegionDefinition {
  id: RegionId;
  label: string;
  /** 지도 위에 넣는 짧은 이름 */
  mapLabel: string;
  /** 색만으로 구분하지 않도록 함께 쓰는 무늬 */
  pattern: RegionPattern;
  patternLabel: string;
  /** 배지 배경·지도 채움에 쓰는 진한 색 (흰 글자와 대비 4.5:1 이상) */
  color: string;
  /** 카드·칩의 연한 배경 */
  softLight: string;
  softDark: string;
}

export const REGIONS: RegionDefinition[] = [
  {
    id: 'east-asia',
    label: '동아시아',
    mapLabel: '동아시아',
    pattern: 'dots',
    patternLabel: '점무늬',
    color: '#B23A2A',
    softLight: '#F7DFD8',
    softDark: '#4A2620',
  },
  {
    id: 'southeast-south-asia',
    label: '동남아·남아시아',
    mapLabel: '동남·남아',
    pattern: 'stripes',
    patternLabel: '빗금무늬',
    color: '#176B5F',
    softLight: '#D5ECE7',
    softDark: '#173B36',
  },
  {
    id: 'europe',
    label: '유럽',
    mapLabel: '유럽',
    pattern: 'waves',
    patternLabel: '물결무늬',
    color: '#2B5599',
    softLight: '#D9E4F6',
    softDark: '#1E2F4D',
  },
  {
    id: 'africa',
    label: '아프리카',
    mapLabel: '아프리카',
    pattern: 'zigzag',
    patternLabel: '지그재그 무늬',
    color: '#9A4D0E',
    softLight: '#F6E2CB',
    softDark: '#452B16',
  },
  {
    id: 'americas',
    label: '아메리카',
    mapLabel: '아메리카',
    pattern: 'grid',
    patternLabel: '격자무늬',
    color: '#6D3A86',
    softLight: '#EADCF2',
    softDark: '#372443',
  },
  {
    id: 'oceania',
    label: '오세아니아',
    mapLabel: '오세아니아',
    pattern: 'diamonds',
    patternLabel: '마름모무늬',
    color: '#0C6B84',
    softLight: '#D3EAF0',
    softDark: '#123A44',
  },
];

export const REGION_IDS: RegionId[] = REGIONS.map((region) => region.id);

export function isRegionId(value: unknown): value is RegionId {
  return typeof value === 'string' && REGION_IDS.includes(value as RegionId);
}

export function getRegion(id: RegionId): RegionDefinition {
  const found = REGIONS.find((region) => region.id === id);
  if (!found) throw new Error(`알 수 없는 권역: ${id}`);
  return found;
}

export function getRegionOrNull(id: unknown): RegionDefinition | null {
  return isRegionId(id) ? (REGIONS.find((region) => region.id === id) ?? null) : null;
}

export function regionLabel(id: RegionId): string {
  return getRegion(id).label;
}
