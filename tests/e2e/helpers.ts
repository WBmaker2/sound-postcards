import { expect, type Page } from '@playwright/test';
import { stampsPack } from '../../src/data/stamps-pack';
import { todayStamp } from '../../src/domain/stamps';
import { getRegion } from '../../src/domain/regions';

export async function browserLocalDate(page: Page): Promise<string> {
  return page.evaluate(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
}

export interface TodayInfo {
  date: string;
  stamp: (typeof stampsPack.stamps)[number];
  correctLabel: string;
}

export async function getTodayInfo(page: Page): Promise<TodayInfo> {
  const date = await browserLocalDate(page);
  const stamp = todayStamp(stampsPack.stamps, date);
  return { date, stamp, correctLabel: getRegion(stamp.region).label };
}

/** 서비스 워커가 활성화되어 페이지를 제어할 때까지 기다린다. */
export async function waitForServiceWorker(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean(navigator.serviceWorker && navigator.serviceWorker.controller), undefined, {
    timeout: 15000,
  });
}

export interface FocusInfo {
  testId: string;
  role: string;
  tag: string;
  text: string;
  region: string;
}

/** 현재 포커스에서 Tab을 눌러 조건에 맞는 요소까지 이동한다. */
export async function tabUntil(
  page: Page,
  predicate: (info: FocusInfo) => boolean,
  maxTabs = 60,
): Promise<FocusInfo> {
  for (let i = 0; i < maxTabs; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate<FocusInfo>(() => {
      const active = document.activeElement as HTMLElement | null;
      return {
        testId: active?.getAttribute('data-testid') ?? '',
        role: active?.getAttribute('role') ?? '',
        tag: active?.tagName ?? '',
        text: (active?.textContent ?? '').trim(),
        region: active?.dataset?.region ?? '',
      };
    });
    if (predicate(info)) return info;
  }
  throw new Error('Tab으로 원하는 요소에 닿지 못했어요.');
}

/** 모든 수신 요청이 같은 출처(또는 blob/data)인지 확인한다 (외부 요청 0건). */
export function expectNoExternalRequests(requests: string[], baseUrl = 'http://127.0.0.1:49322/'): void {
  const external = requests.filter(
    (url) => !url.startsWith(baseUrl) && !url.startsWith('blob:') && !url.startsWith('data:'),
  );
  expect(external, `외부 요청이 있었어요: ${external.join(', ')}`).toEqual([]);
}

export async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const sizes = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(sizes.scroll, `${label}: 가로 스크롤이 생겼어요 (${sizes.scroll} > ${sizes.client})`).toBeLessThanOrEqual(
    sizes.client + 1,
  );
}
