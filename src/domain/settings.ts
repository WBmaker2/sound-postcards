import type { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  volume: 70,
  fontSize: 'md',
  theme: 'light',
  highContrast: false,
  reducedMotion: false,
  language: 'ko',
};

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SETTINGS.volume;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** 저장소·인자에서 읽은 값을 안전한 설정으로 바꾼다. 잘못된 항목은 기본값으로 채운다. */
export function normalizeSettings(raw: unknown): Settings {
  if (typeof raw !== 'object' || raw === null) return { ...DEFAULT_SETTINGS };
  const source = raw as Record<string, unknown>;
  return {
    volume: typeof source.volume === 'number' ? clampVolume(source.volume) : DEFAULT_SETTINGS.volume,
    fontSize:
      source.fontSize === 'xl' || source.fontSize === 'lg' || source.fontSize === 'md'
        ? source.fontSize
        : DEFAULT_SETTINGS.fontSize,
    theme: source.theme === 'dark' || source.theme === 'light' ? source.theme : DEFAULT_SETTINGS.theme,
    highContrast:
      typeof source.highContrast === 'boolean' ? source.highContrast : DEFAULT_SETTINGS.highContrast,
    reducedMotion:
      typeof source.reducedMotion === 'boolean' ? source.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    language: source.language === 'en' || source.language === 'ko' ? source.language : DEFAULT_SETTINGS.language,
  };
}
