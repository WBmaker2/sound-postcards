import { PLACE_EN, STAMP_TRANSLATIONS_EN } from '../data/stamp-translations';
import { MY_SOUND_TAGS } from '../domain/my-sounds';
import { getRegion, type RegionPattern } from '../domain/regions';
import type { PlaceType, RegionId, SoundStamp, StampLicense, StampPack } from '../domain/types';
import { getLanguage, tIn, type Language, type MessageKey } from './index';

const PACK_TITLE_EN: Record<string, string> = {
  'sound-postcards-sample-v1': 'World 10-Second Sound Stamps · Development Sample Pack',
  'theme-ocean-v1': 'Ocean Sounds 12',
  'theme-forest-v1': 'Forest & Birds 12',
  'theme-city-v1': 'City Day 12',
  'theme-festival-v1': 'Festival & Music 12',
};
const PACK_SHORT_TITLE_EN: Record<string, string> = {
  'sound-postcards-sample-v1': 'World Sound Stamps',
  'theme-ocean-v1': 'Ocean Sounds 12',
  'theme-forest-v1': 'Forest & Birds 12',
  'theme-city-v1': 'City Day 12',
  'theme-festival-v1': 'Festival & Music 12',
};

/** 팩 제목 (한국어 원문 / 영어 번역) */
export function packTitle(pack: StampPack, lang: Language = getLanguage()): string {
  if (lang === 'ko') return pack.title;
  return PACK_TITLE_EN[pack.packId] ?? pack.title;
}

/** 짧은 팩 이름 (헤더·카드용) */
export function packShortName(pack: StampPack, lang: Language = getLanguage()): string {
  if (lang === 'ko') return pack.title;
  return PACK_SHORT_TITLE_EN[pack.packId] ?? pack.title;
}

/** 라이선스 요약 (영어 UI에서는 팩의 예시/배포 상태에 맞춰 문장을 만든다) */
export function packLicenseSummary(pack: StampPack, lang: Language = getLanguage()): string {
  if (lang === 'ko') return pack.licenseSummary;
  if (pack.isSample) {
    return `The ${pack.stamps.length} sounds in this pack are synthetic development samples made by the Sound Postcards team and released under CC0-1.0 (public domain dedication). They are not real field recordings.`;
  }
  return pack.licenseSummary;
}

const REGION_EN: Record<RegionId, { label: string; mapLabel: string }> = {
  'east-asia': { label: 'East Asia', mapLabel: 'East Asia' },
  'southeast-south-asia': { label: 'Southeast & South Asia', mapLabel: 'SE & S Asia' },
  europe: { label: 'Europe', mapLabel: 'Europe' },
  africa: { label: 'Africa', mapLabel: 'Africa' },
  americas: { label: 'Americas', mapLabel: 'Americas' },
  oceania: { label: 'Oceania', mapLabel: 'Oceania' },
};

const PATTERN_EN: Record<RegionPattern, string> = {
  dots: 'Dotted pattern',
  stripes: 'Striped pattern',
  waves: 'Wavy pattern',
  zigzag: 'Zigzag pattern',
  grid: 'Grid pattern',
  diamonds: 'Diamond pattern',
};

const PLACE_TYPE_EN: Record<PlaceType, string> = {
  nature: 'Nature',
  street: 'Street',
  market: 'Market',
  water: 'Waterside',
  transport: 'Transit',
  festival: 'Festival',
  animal: 'Animals',
  daily: 'Everyday',
};

const LICENSE_EN: Record<StampLicense, string> = {
  'CC0-1.0': 'CC0 1.0 (Public Domain Dedication)',
  PD: 'Public Domain (PD)',
  'CC-BY-4.0': 'CC BY 4.0 (Attribution)',
  'written-consent': 'Written consent',
};

/** 우표 태그(한국어 원문) → 영어 표기 */
export const STAMP_TAG_EN: Record<string, string> = {
  물: 'water',
  물결: 'waves',
  비: 'rain',
  바람: 'wind',
  숲: 'forest',
  새: 'birds',
  동물: 'animals',
  사람: 'people',
  시장: 'market',
  거리: 'street',
  교통: 'transit',
  기차: 'train',
  배: 'boat',
  자전거: 'bicycle',
  음식: 'food',
  집: 'home',
  일상: 'daily life',
  축제: 'festival',
  음악: 'music',
  종: 'bells',
  밤: 'night',
  아침: 'morning',
  도시: 'city',
  자연: 'nature',
  겨울: 'winter',
};

const MY_TAG_KEYS: Record<string, MessageKey> = {
  자연: 'my.tag.nature',
  물: 'my.tag.water',
  거리: 'my.tag.street',
  교통: 'my.tag.transit',
  시장: 'my.tag.market',
  집: 'my.tag.home',
  동물: 'my.tag.animal',
  축제: 'my.tag.festival',
  기타: 'my.tag.other',
};

export function regionName(id: RegionId, lang: Language = getLanguage()): string {
  return lang === 'en' ? REGION_EN[id].label : getRegion(id).label;
}

export function regionMapLabel(id: RegionId, lang: Language = getLanguage()): string {
  return lang === 'en' ? REGION_EN[id].mapLabel : getRegion(id).mapLabel;
}

export function regionPatternName(id: RegionId, lang: Language = getLanguage()): string {
  const region = getRegion(id);
  return lang === 'en' ? PATTERN_EN[region.pattern] : region.patternLabel;
}

export function placeTypeName(type: PlaceType, lang: Language = getLanguage()): string {
  if (lang === 'ko') {
    const koLabels: Record<PlaceType, string> = {
      nature: '자연',
      street: '거리',
      market: '시장',
      water: '물가',
      transport: '교통',
      festival: '축제',
      animal: '동물',
      daily: '일상',
    };
    return koLabels[type];
  }
  return PLACE_TYPE_EN[type];
}

export function licenseName(license: StampLicense, lang: Language = getLanguage()): string {
  if (lang === 'ko') {
    const koLabels: Record<StampLicense, string> = {
      'CC0-1.0': 'CC0 1.0 (퍼블릭 도메인 기증)',
      PD: '퍼블릭 도메인 (PD)',
      'CC-BY-4.0': 'CC BY 4.0 (저작자 표시)',
      'written-consent': '서면 동의 (written consent)',
    };
    return koLabels[license];
  }
  return LICENSE_EN[license];
}

export type StampTextField = 'title' | 'hint' | 'description' | 'listeningPoint';

/** 우표의 제목·힌트·해설·감상 포인트를 현재 언어로 돌려준다. */
export function stampText(stamp: SoundStamp, field: StampTextField, lang: Language = getLanguage()): string {
  if (lang === 'en') {
    const translated = STAMP_TRANSLATIONS_EN[stamp.id];
    if (translated && translated[field]) return translated[field];
  }
  return stamp[field];
}

export function localizePlace(text: string, lang: Language = getLanguage()): string {
  if (lang === 'ko') return text;
  return text
    .split(' · ')
    .map((part) => PLACE_EN[part] ?? part)
    .join(' · ');
}

export function stampLocation(stamp: SoundStamp, lang: Language = getLanguage()): string {
  return `${localizePlace(stamp.country, lang)} · ${localizePlace(stamp.city, lang)}`;
}

const CREATOR_EN: Record<string, string> = {
  '10초 소리 우표 제작팀(합성 예시 음원)': 'Sound Postcards team (synthetic sample sound)',
};
const MODIFIED_EN: Record<string, string> = {
  '합성 예시 음원 10초 편집, 50ms 페이드, -3dBFS 음량 정규화':
    'Synthetic sample edited to 10 seconds, 50ms fade, -3dBFS peak normalization',
};

/** 제작자·수정 내역 표기 (알려진 개발용 예시 값은 영어로도 보여 준다) */
export function creatorName(creator: string, lang: Language = getLanguage()): string {
  return lang === 'en' ? (CREATOR_EN[creator] ?? creator) : creator;
}

export function modifiedNote(text: string, lang: Language = getLanguage()): string {
  return lang === 'en' ? (MODIFIED_EN[text] ?? text) : text;
}

export function stampTagLabel(tag: string, lang: Language = getLanguage()): string {
  if (lang === 'ko') return tag;
  return STAMP_TAG_EN[tag] ?? tag;
}

export function mySoundTagLabel(tag: string, lang: Language = getLanguage()): string {
  const key = MY_TAG_KEYS[tag];
  return key ? tIn(lang, key) : tag;
}

export function mySoundTagField(tag: string, lang: Language = getLanguage()): string {
  return lang === 'en' ? (STAMP_TAG_EN[tag] ?? tag) : tag;
}

/** 저장은 한국어 표준 태그로 하고, 화면에는 현재 언어 이름을 보여 준다. */
export function mySoundTagOptions(lang: Language = getLanguage()): Array<{ value: string; label: string }> {
  return MY_SOUND_TAGS.map((value) => ({ value, label: mySoundTagLabel(value, lang) }));
}

const WEEKDAYS_KO_LONG = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
const WEEKDAYS_EN_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_KO_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAYS_EN_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function weekdayNames(lang: Language = getLanguage(), style: 'long' | 'short' = 'short'): string[] {
  if (lang === 'en') return style === 'long' ? WEEKDAYS_EN_LONG : WEEKDAYS_EN_SHORT;
  return style === 'long' ? WEEKDAYS_KO_LONG : WEEKDAYS_KO_SHORT;
}

/** 홈·추리 상단 날짜 표시: ko "12월 30일 수요일" / en "Wednesday, December 30" */
export function formatDateLong(date: Date, lang: Language = getLanguage()): string {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (lang === 'en') return `${WEEKDAYS_EN_LONG[date.getDay()]}, ${MONTHS_EN[date.getMonth()]} ${day}`;
  return `${month}월 ${day}일 ${WEEKDAYS_KO_LONG[date.getDay()]}`;
}

/** "YYYY-MM-DD"를 상단 날짜 표시로 바꾼다. */
export function formatDateLongFromKey(dateStr: string, lang: Language = getLanguage()): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  return formatDateLong(new Date(year, month - 1, day), lang);
}

/** 달력 머리글: ko "2026년 12월" / en "December 2026" */
export function formatMonthName(year: number, monthIndex: number, lang: Language = getLanguage()): string {
  return lang === 'en' ? `${MONTHS_EN[monthIndex]} ${year}` : `${year}년 ${monthIndex + 1}월`;
}

/** 달력 상세 날짜: ko "2026년 12월 30일 (수)" / en "December 30, 2026 (Wed)" */
export function formatDateKeyFull(dateStr: string, lang: Language = getLanguage()): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  const weekday = new Date(year, month - 1, day).getDay();
  if (lang === 'en') return `${MONTHS_EN[month - 1]} ${day}, ${year} (${WEEKDAYS_EN_SHORT[weekday]})`;
  return `${year}년 ${month}월 ${day}일 (${WEEKDAYS_KO_SHORT[weekday]})`;
}

/** 내 우표 목록 날짜: ko "2026. 12. 30." / en "Dec 30, 2026" */
export function formatShortDate(timestamp: number, lang: Language = getLanguage()): string {
  const date = new Date(timestamp);
  if (lang === 'en') return `${MONTHS_EN_SHORT[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  return `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}.`;
}
