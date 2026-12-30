import { test, expect } from '@playwright/test';
import { expectNoHorizontalOverflow, expectNoExternalRequests } from './helpers';

const BASE_URL = 'http://127.0.0.1:49322/';

/** Chromium·Firefox·WebKit에서 모두 도는 핵심 스모크 시나리오 (녹음 기능 제외) */
test('홈·언어·수업 모드·추리·해설 핵심 흐름 @cross-browser', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  await page.goto('/');
  await expect(page.locator('.hero-title')).toHaveText('10초 소리 우표');
  await expect(page.locator('.theme-card')).toHaveCount(4);

  // 언어 전환 → 영어
  await page.goto('/#/settings');
  await page.getByTestId('lang-en').check();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1.topbar-title')).toHaveText('Settings');

  // 수업 모드: 타이머·모둠 순서
  await page.goto('/#/classroom');
  await expect(page.locator('h1.topbar-title')).toHaveText('Classroom Mode');
  await expect(page.getByTestId('classroom-timer-time')).toHaveText('05:00');
  await page.getByTestId('classroom-timer-start').click();
  await page.waitForFunction(
    () => (document.querySelector('[data-testid="classroom-timer-time"]')?.textContent ?? '') !== '05:00',
    undefined,
    { timeout: 5000 },
  );
  await page.getByTestId('classroom-timer-reset').click();
  await expect(page.getByTestId('classroom-timer-time')).toHaveText('05:00');
  await page.getByTestId('classroom-group-next').click();
  await expect(page.getByTestId('classroom-current-group')).toContainText('Now:');
  await expectNoHorizontalOverflow(page, '수업 모드 (영어)');

  // 추리 → 해설 → 나라 맞히기
  await page.goto('/#/quiz?mode=today');
  await expect(page.getByTestId('quiz-question')).toHaveText('Which region is this sound from?');
  await page.getByTestId('skip-button').click();
  await expect(page.getByTestId('explanation-title')).toBeVisible();
  await expect(page.getByTestId('explanation-card')).toContainText('Listening point');
  await expect(page.getByTestId('practice-block')).toBeVisible();
  await expect(page.getByTestId('country-challenge')).toBeVisible();
  await page.getByTestId('practice-speed-slow').click();
  await expect(page.getByTestId('practice-speed-slow')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('practice-speed-normal').click();
  await expect(page.getByTestId('practice-speed-normal')).toHaveAttribute('aria-pressed', 'true');
  await expectNoHorizontalOverflow(page, '해설 (영어)');

  // 라이선스·교사 카드·포트폴리오
  await page.goto('/#/licenses');
  await expect(page.locator('h1.topbar-title')).toHaveText('Licenses & Sources');
  await expect(page.getByTestId('license-row')).toHaveCount(30);
  await page.goto('/#/teacher');
  await expect(page.getByTestId('worksheet')).toBeVisible();
  await expect(page.locator('.teacher-variant')).toHaveCount(3);
  await page.goto('/#/portfolio');
  await expect(page.getByTestId('portfolio-empty')).toBeVisible();

  expectNoExternalRequests(requests, BASE_URL);
});
