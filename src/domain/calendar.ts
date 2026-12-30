import { formatDateKeyFull, formatMonthName } from '../i18n/content';
import type { Language } from '../i18n';
import { formatLocalDate } from './stamps';

export interface CalendarCell {
  dateStr: string | null;
  day: number | null;
}

/** 월요일이 아닌 일요일 시작 달력. 주 단위(7칸) 배열로 돌려준다. */
export function monthCalendar(year: number, monthIndex: number): CalendarCell[][] {
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: CalendarCell[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push({ dateStr: null, day: null });
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = formatLocalDate(new Date(year, monthIndex, day));
    cells.push({ dateStr, day });
  }
  while (cells.length % 7 !== 0) cells.push({ dateStr: null, day: null });
  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 타임스탬프를 기기 로컬 날짜 키(YYYY-MM-DD)로 바꾼다. */
export function localDateKey(timestamp: number): string {
  return formatLocalDate(new Date(timestamp));
}

/** 내 우표를 로컬 날짜별로 묶어 최신순으로 정렬해 돌려준다. */
export function groupSoundsByDate<T extends { createdAt: number }>(records: readonly T[]): Record<string, T[]> {
  const map: Record<string, T[]> = {};
  for (const record of records) {
    const key = localDateKey(record.createdAt);
    if (!map[key]) map[key] = [];
    map[key].push(record);
  }
  for (const key of Object.keys(map)) {
    map[key].sort((a, b) => b.createdAt - a.createdAt);
  }
  return map;
}

/** 그 달에서 가장 최근에 기록이 있는 날짜 키 (없으면 null) */
export function latestRecordDateInMonth<T extends { createdAt: number }>(
  records: readonly T[],
  year: number,
  monthIndex: number,
): string | null {
  let latest: string | null = null;
  for (const record of records) {
    const date = new Date(record.createdAt);
    if (date.getFullYear() !== year || date.getMonth() !== monthIndex) continue;
    const key = formatLocalDate(date);
    if (latest === null || key > latest) latest = key;
  }
  return latest;
}

export function formatMonthLabel(year: number, monthIndex: number, lang: Language = 'ko'): string {
  return formatMonthName(year, monthIndex, lang);
}

/** "2026-12-30" → "2026년 12월 30일 (수)" 같은 읽기용 라벨 (영어면 "December 30, 2026 (Wed)") */
export function formatDateKeyLabel(dateStr: string, lang: Language = 'ko'): string {
  return formatDateKeyFull(dateStr, lang);
}
