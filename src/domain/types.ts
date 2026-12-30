export type RegionId =
  | 'east-asia'
  | 'southeast-south-asia'
  | 'europe'
  | 'africa'
  | 'americas'
  | 'oceania';

export type StampLicense = 'CC0-1.0' | 'PD' | 'CC-BY-4.0' | 'written-consent';

export type PlaceType =
  | 'nature'
  | 'street'
  | 'market'
  | 'water'
  | 'transport'
  | 'festival'
  | 'animal'
  | 'daily';

export type SoundStamp = {
  id: string;
  title: string;
  region: RegionId;
  country: string;
  city: string;
  placeType: PlaceType;
  audioSrc: string;
  durationSec: number;
  hint: string;
  description: string;
  listeningPoint: string;
  tags: string[];
  license: StampLicense;
  creator: string;
  sourceUrl?: string;
  recordedAt?: string;
  modifiedNote: string;
  isSample: boolean;
  consentRecordId?: string;
};

export type StampPack = {
  format: 'sound-postcards';
  version: 1;
  packId: string;
  title: string;
  isSample: boolean;
  publishedAt: string;
  licenseSummary: string;
  stamps: SoundStamp[];
};

export type MySoundMeta = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  placeNote: string;
  durationSec: number;
  mime: string;
  sizeBytes: number;
  createdAt: number;
};

export type MySoundRecord = MySoundMeta & { blob: Blob };

export type Collection = {
  stampIds: string[];
  collectedAt: Record<string, number>;
};

export type Settings = {
  volume: number;
  fontSize: 'md' | 'lg' | 'xl';
  theme: 'light' | 'dark';
  /** 고대비 보기: 더 진한 색과 굵은 테두리 */
  highContrast: boolean;
  reducedMotion: boolean;
  /** UI·우표 해설 언어 (한국어 / English) */
  language: 'ko' | 'en';
};
