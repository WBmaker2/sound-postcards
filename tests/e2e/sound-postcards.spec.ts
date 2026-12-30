import { readFileSync, statSync } from 'node:fs';
import { test, expect, type Download, type Page } from '@playwright/test';
import { STAMP_TRANSLATIONS_EN } from '../../src/data/stamp-translations';
import { stampsPack } from '../../src/data/stamps-pack';
import {
  creatorName,
  modifiedNote,
  placeTypeName,
  regionName,
  regionPatternName,
  stampLocation,
  stampTagLabel,
} from '../../src/i18n/content';
import {
  browserLocalDate,
  expectNoExternalRequests,
  expectNoHorizontalOverflow,
  getTodayInfo,
  tabUntil,
  waitForServiceWorker,
} from './helpers';

async function expectPngDownload(download: Download, filenamePattern: RegExp, minBytes: number): Promise<void> {
  expect(download.suggestedFilename()).toMatch(filenamePattern);
  const filePath = await download.path();
  expect(filePath).toBeTruthy();
  const bytes = readFileSync(filePath as string);
  expect(bytes.length).toBeGreaterThan(minBytes);
  // PNG 파일 시그니처(89 50 4E 47 0D 0A 1A 0A)
  expect(Array.from(bytes.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(statSync(filePath as string).size).toBe(bytes.length);
}

const BASE_URL = 'http://127.0.0.1:49322/';

test.describe('홈·듣기·추리·해설', () => {
  test('클릭 전에는 재생되지 않고, 듣기→힌트→정답→해설→붙이기→우표첩 1/30, 새로고침 후에도 유지된다', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/audio/stamps/')) audioRequests.push(request.url());
    });

    await page.goto('/');
    await expect(page.getByTestId('home-progress-count')).toHaveText('0');
    await expect(page.getByTestId('today-cta')).toBeVisible();
    await page.waitForTimeout(300);
    expect(audioRequests).toHaveLength(0);

    const today = await getTodayInfo(page);

    await page.getByTestId('today-cta').click();
    await expect(page.getByTestId('quiz-title')).toContainText('오늘의 소리 우표');
    const listen = page.getByTestId('listen-button');
    await expect(listen).toHaveText(/소리 듣기 \(2 \/ 2\)/);
    await page.waitForTimeout(300);
    expect(audioRequests, '듣기 버튼을 누르기 전에는 소리를 요청하지 않는다').toHaveLength(0);

    // 듣기 버튼 클릭 → 1회 재생
    await listen.click();
    await expect(listen).toHaveText('정지');
    await expect.poll(() => audioRequests.length).toBe(1);
    await expect(page.getByTestId('listen-canvas')).toHaveAttribute('data-motion', 'animated');
    await expect(page.getByTestId('listen-time')).toContainText('남은 시간 0:');
    await page.waitForTimeout(500);
    // 재생 중에 한 번 더 누르면 정지하고, 남은 횟수가 줄어든다
    await listen.click();
    await expect(listen).toHaveText(/소리 듣기 \(1 \/ 2\)/);
    expect(audioRequests).toHaveLength(1);

    // 힌트 보기
    await expect(page.getByTestId('hint-panel')).toBeHidden();
    await page.getByTestId('hint-toggle').click();
    await expect(page.getByTestId('hint-panel')).toBeVisible();
    await expect(page.getByTestId('hint-panel')).toContainText(today.stamp.hint);
    await expect(page.getByTestId('hint-toggle')).toHaveAttribute('aria-expanded', 'true');

    // 4지선다: 정답 권역 선택
    const choiceRegions = await page
      .locator('.choice')
      .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.region ?? ''));
    expect(choiceRegions).toHaveLength(4);
    expect(new Set(choiceRegions).size).toBe(4);
    expect(choiceRegions).toContain(today.stamp.region);

    await page.getByTestId(`choice-${today.stamp.region}`).click();
    await expect(page.getByTestId('explanation-card')).toBeVisible();
    await expect(page.getByTestId('result-banner')).toHaveAttribute('data-result', 'correct');
    await expect(page.getByTestId('result-banner')).toContainText('정확히 찾았어요!');
    await expect(page.locator('[data-result-banner]')).toBeFocused();
    await expect(page.getByTestId('explanation-title')).toHaveText(today.stamp.title);
    await expect(page.getByTestId('license-line')).toContainText(today.stamp.license);
    await expect(page.getByTestId('license-line')).toContainText('제작팀');
    await expect(page.getByTestId('modified-line')).toContainText('10초');
    await expect(page.getByTestId('sample-badge').first()).toBeVisible();
    await expect(page.getByTestId('collected-note')).toContainText('1 / 30');

    // 해설 카드 다시 듣기
    const replay = page.getByTestId('replay-button');
    await expect(replay).toHaveText(/다시 듣기/);
    await replay.click();
    await expect(replay).toHaveText('정지');
    await expect.poll(() => audioRequests.length).toBeGreaterThanOrEqual(2);
    await replay.click();
    await expect(replay).toHaveText(/다시 듣기/);

    // 우표첩에 붙이기 → 우표첩 1/30
    await expect(page.getByTestId('next-button')).toHaveText(/우표첩에 붙이기/);
    await page.getByTestId('next-button').click();
    await expect(page).toHaveURL(/#\/album$/);
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');
    await expect(page.locator('.stamp-slot.is-collected')).toHaveCount(1);
    await expect(page.getByTestId(`stamp-${today.stamp.id}`)).toBeVisible();

    // 새로고침 후에도 수집 유지
    await page.reload();
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');
    await page.getByRole('link', { name: '홈', exact: true }).click();
    await expect(page).toHaveURL(/#\/home$/);
    await expect(page.getByTestId('home-progress-count')).toHaveText('1');
    await expect(page.getByTestId('today-heading')).toContainText('오늘의 우표를 우표첩에 붙였어요');

    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sound-postcards:v1:collection') ?? '{}'),
    );
    expect(stored.stampIds).toContain(today.stamp.id);
  });

  test('듣기 2회를 모두 쓰면 버튼이 비활성되고, 해설 카드에서는 다시 들을 수 있다', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('today-cta').click();
    const listen = page.getByTestId('listen-button');

    await expect(listen).toHaveText(/소리 듣기 \(2 \/ 2\)/);
    await listen.click();
    await expect(listen).toHaveText('정지');
    await listen.click();
    await expect(listen).toHaveText(/소리 듣기 \(1 \/ 2\)/);
    await expect(page.getByTestId('listen-live')).toContainText('소리를 멈췄어요.');

    await listen.click();
    await expect(listen).toHaveText('정지');
    await listen.click();
    await expect(listen).toHaveText(/듣기 횟수를 다 썼어요 \(0 \/ 2\)/);
    await expect(listen).toBeDisabled();
    await expect(page.getByTestId('listen-exhausted')).toBeVisible();

    // 건너뛰어도 해설 카드로 가고 수집된다 (정확히 찾았어요 배지 없음)
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('explanation-card')).toBeVisible();
    await expect(page.getByTestId('result-banner')).toHaveAttribute('data-result', 'skipped');
    await expect(page.getByTestId('result-banner')).not.toContainText('정확히 찾았어요');
    await expect(page.getByTestId('collected-note')).toContainText('1 / 30');

    // 해설 카드에서는 횟수 제한 없이 다시 듣기
    const replay = page.getByTestId('replay-button');
    await expect(replay).toBeEnabled();
    await replay.click();
    await expect(replay).toHaveText('정지');
    await replay.click();
    await expect(replay).toHaveText(/다시 듣기/);
    await replay.click();
    await expect(replay).toHaveText('정지');
    await replay.click();
    await expect(replay).toHaveText(/다시 듣기/);
  });

  test('틀린 답을 골라도 정답 권역을 알려 주고 우표는 붙는다', async ({ page }) => {
    await page.goto('/');
    const today = await getTodayInfo(page);
    await page.getByTestId('today-cta').click();
    await expect(page.locator('.choice')).toHaveCount(4);
    const choiceRegions = await page
      .locator('.choice')
      .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.region ?? ''));
    expect(choiceRegions).toHaveLength(4);
    const wrong = choiceRegions.find((id) => id !== today.stamp.region);
    expect(wrong).toBeTruthy();

    await page.getByTestId(`choice-${wrong}`).click();
    await expect(page.getByTestId('result-banner')).toHaveAttribute('data-result', 'wrong');
    await expect(page.getByTestId('result-banner')).toContainText(
      `아쉽지만 이 소리의 고향은 ${today.correctLabel}이에요.`,
    );
    await expect(page.getByTestId('result-banner')).not.toContainText('정확히 찾았어요');
    await expect(page.getByTestId('collected-note')).toContainText('1 / 30');
    await expect(page.getByTestId('license-line')).toContainText(today.stamp.license);

    await page.getByTestId('next-button').click();
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');
  });

  test('소리를 못 들어도 힌트와 해설만으로 추리·수집을 마친다', async ({ page }) => {
    await page.goto('/');
    const today = await getTodayInfo(page);
    await page.getByTestId('today-cta').click();
    await page.getByTestId('text-mode-button').click();
    await expect(page.getByTestId('text-mode-note')).toBeVisible();
    await expect(page.getByTestId('hint-panel')).toBeVisible();
    await expect(page.getByTestId('hint-panel')).toContainText(today.stamp.hint);
    await expect(page.getByTestId('hint-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('text-mode-button')).toBeHidden();
    // 소리를 한 번도 듣지 않고 정답 선택
    await page.getByTestId(`choice-${today.stamp.region}`).click();
    await expect(page.getByTestId('explanation-card')).toContainText(today.stamp.description);
    await expect(page.getByTestId('explanation-card')).toContainText(today.stamp.listeningPoint);
    await expect(page.getByTestId('collected-note')).toContainText('1 / 30');
  });

  test('세계 소리 여행: 그만두기 확인, 5문제 결과 요약, 점수는 저장하지 않는다', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('start-trip').click();
    await expect(page.getByTestId('quiz-title')).toHaveText('세계 소리 여행 · 1 / 5');

    // 그만두기: 취소하면 계속
    await page.getByTestId('quit-trip').click();
    await expect(page.getByTestId('quit-modal')).toBeVisible();
    await page.getByTestId('quit-cancel').click();
    await expect(page.getByTestId('quiz-title')).toHaveText('세계 소리 여행 · 1 / 5');
    // 그만두기: 확인하면 홈으로
    await page.getByTestId('quit-trip').click();
    await page.getByTestId('quit-confirm').click();
    await expect(page).toHaveURL(/#\/home$/);

    // 새 여행: 5문제를 건너뛰기와 선택으로 번갈아 완료
    await page.getByTestId('start-trip').click();
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByTestId('quiz-title')).toHaveText(`세계 소리 여행 · ${i} / 5`);
      if (i % 2 === 1) {
        await page.getByTestId('skip-button').click();
      } else {
        await page.locator('.choice').first().click();
      }
      await expect(page.getByTestId('explanation-card')).toBeVisible();
      await page.getByTestId('next-button').click();
    }
    await expect(page).toHaveURL(/#\/result$/);
    await expect(page.getByTestId('result-correct')).toHaveText(/^5개 중 \d개를 정확히 찾았어요$/);
    await expect(page.getByTestId('result-collected')).toHaveText('우표 5개를 모았어요.');
    await expect(page.getByTestId('result-row')).toHaveCount(5);

    // 정확히 찾은 수·결과는 저장하지 않는다
    const storage = await page.evaluate(() => {
      const out: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i) as string;
        out[key] = localStorage.getItem(key) ?? '';
      }
      return out;
    });
    const keys = Object.keys(storage);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.every((key) => key.startsWith('sound-postcards:v1:'))).toBe(true);
    const collection = JSON.parse(storage['sound-postcards:v1:collection'] ?? '{}');
    expect(Object.keys(collection).sort()).toEqual(['collectedAt', 'stampIds']);
    expect(collection.stampIds).toHaveLength(5);
    expect(JSON.stringify(storage)).not.toContain('correct');
    expect(JSON.stringify(storage)).not.toContain('score');

    // 새로고침하면 세션 결과는 사라진다 (메모리에만 있음)
    await page.reload();
    await expect(page.getByTestId('result-empty')).toBeVisible();
  });

  test('홈의 도움말·업데이트 내역 모달과 라이선스·출처 화면', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('open-help').click();
    await expect(page.getByTestId('help-modal')).toBeVisible();
    await expect(page.getByTestId('help-modal')).toContainText('소리를 못 들어도 괜찮아요');
    // 화면의 닫기(×) 버튼으로도 닫히고, 포커스는 연 버튼으로 돌아온다
    const closeButton = page.getByTestId('help-modal').getByRole('button', { name: '닫기' });
    await expect(closeButton).toBeVisible();
    await closeButton.click();
    await expect(page.getByTestId('help-modal')).toBeHidden();
    await expect(page.getByTestId('open-help')).toBeFocused();
    // Esc로도 닫힌다
    await page.getByTestId('open-help').click();
    await expect(page.getByTestId('help-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('help-modal')).toBeHidden();

    await page.getByTestId('open-updates').click();
    await expect(page.getByTestId('updates-modal')).toBeVisible();
    await expect(page.getByTestId('updates-modal')).toContainText('업데이트 내역');
    await expect(page.getByTestId('updates-modal')).toContainText('2026년 12월 30일');
    await expect(page.getByTestId('updates-modal')).toContainText('설계 문서');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('updates-modal')).toBeHidden();

    await page.getByTestId('go-licenses').click();
    await expect(page).toHaveURL(/#\/licenses$/);
    await expect(page.getByTestId('sample-pack-banner')).toContainText('개발용 예시 팩');
    await expect(page.getByTestId('license-row')).toHaveCount(30);
    await expect(page.getByTestId('license-row').first()).toContainText('CC0-1.0');
    await expect(page.locator('.licenses-body')).toContainText('시스템 글꼴');
    await expect(page.locator('.licenses-body')).toContainText('자체 제작');
  });
});

test.describe('우표첩', () => {
  test('권역 필터·잠긴 우표·모은 우표 상세 재생·새로고침 유지·초기화 2차 확인', async ({ page }) => {
    await page.goto('/');
    const today = await getTodayInfo(page);
    await page.getByTestId('today-cta').click();
    await page.getByTestId('skip-button').click();
    await page.getByTestId('next-button').click();
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');

    // 권역 필터
    await expect(page.locator('.album-region')).toHaveCount(6);
    await page.getByTestId('filter-europe').click();
    await expect(page.getByTestId('filter-europe')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.album-region')).toHaveCount(1);
    await expect(page.getByTestId('album-region-europe')).toBeVisible();
    await page.getByTestId('filter-all').click();
    await expect(page.locator('.album-region')).toHaveCount(6);

    // 잠긴 우표는 텍스트로 읽히고 클릭할 수 없다
    const locked = page.locator('.stamp-slot.is-locked').first();
    await expect(locked).toContainText('아직 모으지 않은 우표');
    await expect(locked).toBeDisabled();
    await expect(page.locator('.stamp-slot.is-locked')).toHaveCount(29);

    // 모은 우표 상세 모달: 재생·해설·출처, 빼기 없음
    await page.getByTestId(`stamp-${today.stamp.id}`).click();
    const modal = page.getByTestId('stamp-detail-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(today.stamp.title);
    await expect(modal).toContainText(today.stamp.description);
    await expect(modal).toContainText(today.stamp.license);
    await expect(modal).not.toContainText('빼기');
    const replay = page.getByTestId('replay-button');
    await replay.click();
    await expect(replay).toHaveText('정지');
    await replay.click();
    await expect(replay).toHaveText(/다시 듣기/);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('stamp-detail-modal')).toBeHidden();

    // 새로고침 후 수집 유지
    await page.reload();
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');

    // 초기화: 취소하면 유지
    await page.getByTestId('album-reset').click();
    await expect(page.getByTestId('album-reset-modal')).toBeVisible();
    await page.getByTestId('album-reset-cancel').click();
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');

    // 초기화: 2차 확인하면 0/30
    await page.getByTestId('album-reset').click();
    await page.getByTestId('album-reset-confirm').click();
    await expect(page.getByTestId('album-progress')).toHaveText('0 / 30');
    await expect(page.locator('.stamp-slot.is-collected')).toHaveCount(0);
    await expect(page.locator('.stamp-slot.is-locked')).toHaveCount(30);
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sound-postcards:v1:collection') ?? '{}'),
    );
    expect(stored.stampIds).toEqual([]);
  });

  test('오프라인 소리 팩 저장: 30개를 모두 저장하고 오프라인에서도 상태를 확인한다', async ({ page, context }) => {
    await page.goto('/#/settings');
    await waitForServiceWorker(page);
    await expect(page.getByTestId('settings-offline-status')).toHaveText('이 기기에 저장된 소리: 0 / 30');
    await page.getByTestId('settings-offline-button').click();
    await expect(page.getByTestId('settings-offline-message')).toContainText('소리 30개를 모두 이 기기에 저장했어요', {
      timeout: 20000,
    });
    await expect(page.getByTestId('settings-offline-status')).toHaveText('이 기기에 저장된 소리: 30 / 30');
    await expect(page.getByTestId('settings-offline-button')).toBeDisabled();
    const cachedCount = await page.evaluate(async () => {
      const cache = await caches.open('sound-pack-v1');
      return (await cache.keys()).length;
    });
    expect(cachedCount).toBe(30);
    const savedState = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sound-postcards:v1:packCacheState') ?? '{}'),
    );
    expect(savedState.savedCount).toBe(30);
    expect(savedState.complete).toBe(true);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByTestId('offline-banner')).toBeVisible();
    await expect(page.getByTestId('settings-offline-status')).toHaveText('이 기기에 저장된 소리: 30 / 30');
    await expect(page.getByTestId('settings-offline-button')).toBeDisabled();
  });
});

test.describe('내 10초 소리 기록', () => {
  test('가짜 마이크로 10초 자동 정지→미리 듣기→저장→새로고침 유지→재생→편집→삭제', async ({ page }) => {
    await page.goto('/#/my');
    await expect(page.getByTestId('my-privacy-note')).toContainText('이 기기에만 저장돼요');
    await expect(page.locator('.privacy-banner')).toContainText('사람 목소리·집 주소·개인정보가 담기지 않게');

    await page.getByTestId('record-start').click();
    await expect(page.getByTestId('recording-live')).toBeVisible();
    await expect(page.getByTestId('record-stop')).toBeVisible();
    await expect(page.getByTestId('record-live')).toContainText('녹음을 시작했어요');
    await expect(page.getByTestId('record-time')).toContainText('/ 0:10');

    // 10초가 되면 자동으로 멈춘다
    await expect(page.getByTestId('draft-block')).toBeVisible({ timeout: 16000 });
    await expect(page.getByTestId('preview-time')).toContainText('길이 0:10');
    await expect(page.getByTestId('rerecord-button')).toContainText('2회 남음');
    await expect(page.getByTestId('save-my-sound')).toBeVisible();

    // 미리 듣기
    await page.getByTestId('preview-button').click();
    await expect(page.getByTestId('preview-button')).toHaveText(/정지/);
    await page.getByTestId('preview-button').click();
    await expect(page.getByTestId('preview-button')).toHaveText(/미리 듣기/);

    // 제목 없이 저장하면 오류 안내 + 첫 입력으로 포커스
    await page.getByTestId('save-my-sound').click();
    await expect(page.locator('#my-title-error')).toBeVisible();
    await expect(page.getByTestId('my-title-input')).toBeFocused();

    await page.getByTestId('my-title-input').fill('비 오는 창가');
    await expect(page.getByTestId('my-title-count')).toHaveText('7/24');
    await page.getByTestId('my-description-input').fill('빗방울이 창틀에 떨어지는 소리');
    await page.getByTestId('my-tag-물').click();
    await page.getByTestId('my-tag-집').click();
    await expect(page.getByTestId('my-tag-count')).toHaveText('2 / 3');
    await page.getByTestId('my-place-input').fill('우리 동네 창가');
    await expect(page.getByTestId('save-my-sound')).toHaveClass(/btn-pulse/);
    await page.getByTestId('save-my-sound').click();

    await expect(page.getByTestId('my-list-count')).toHaveText('1 / 20');
    await expect(page.getByTestId('my-item')).toHaveCount(1);
    const item = page.getByTestId('my-item').first();
    await expect(item).toContainText('비 오는 창가');
    await expect(item).toContainText('#물 #집');
    await expect(item).toContainText('우리 동네 창가');
    await expect(item).toContainText('0:10');
    await expect(page.getByTestId('draft-block')).toBeHidden();
    await expect(page.getByTestId('recording-live')).toHaveCount(0);

    // 내 소리 카드 PNG로 저장 (다운로드는 기기 안에서만 일어난다)
    const [cardDownload] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }),
      page.getByTestId('my-card').first().click(),
    ]);
    await expectPngDownload(cardDownload, /^sound-postcard-비 오는 창가\.png$/, 20000);

    // 학교 소리 포스터 PNG 만들기 (최근 5개)
    const [posterDownload] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }),
      page.getByTestId('my-poster').click(),
    ]);
    await expectPngDownload(posterDownload, /^school-sound-map-\d{8}\.png$/, 20000);

    // 내 우표 달력: 오늘 기록이 표시되고 그날의 소리를 다시 볼 수 있다
    const todayKey = await browserLocalDate(page);
    await page.getByTestId('my-calendar-link').click();
    await expect(page).toHaveURL(/#\/calendar$/);
    await expect(page.getByTestId('calendar-total')).toHaveText('기록 1개');
    await expect(page.getByTestId(`cal-day-${todayKey}`)).toContainText('1');
    await expect(page.getByTestId('cal-day-detail')).toContainText('비 오는 창가');
    await expect(page.getByTestId('cal-record')).toHaveCount(1);
    // 다른 달로 이동하면 기록이 없다는 안내가 나오고, 이번 달로 돌아오면 다시 보인다
    const monthBefore = await page.getByTestId('calendar-month').textContent();
    await page.getByTestId('calendar-prev').click();
    await expect(page.getByTestId('calendar-month')).not.toHaveText(monthBefore ?? '');
    await expect(page.getByTestId('cal-month-empty')).toBeVisible();
    await page.getByTestId('calendar-today').click();
    await expect(page.getByTestId('calendar-month')).toHaveText(monthBefore ?? '');
    await expect(page.getByTestId('cal-day-detail')).toContainText('비 오는 창가');
    await page.getByTestId('calendar-go-my').click();
    await expect(page).toHaveURL(/#\/my$/);
    await expect(page.getByTestId('my-item')).toHaveCount(1);

    // 새로고침 후 유지 (IndexedDB)
    await page.reload();
    await expect(page.getByTestId('my-item')).toHaveCount(1);
    await expect(page.getByTestId('my-list-count')).toHaveText('1 / 20');

    // 재생
    const play = page.getByTestId('my-play').first();
    await play.click();
    await expect(play).toHaveText(/정지/);
    await page.waitForTimeout(500);
    await play.click();
    await expect(play).toHaveText(/재생/);

    // 편집
    await page.getByTestId('my-edit').first().click();
    await expect(page.getByTestId('edit-modal')).toBeVisible();
    await page.locator('#edit-title').fill('고친 제목');
    await page.getByTestId('edit-save').click();
    await expect(page.getByTestId('edit-modal')).toBeHidden();
    await expect(page.locator('.my-item-title')).toHaveText('고친 제목');

    // 삭제: 취소 → 유지
    await page.getByTestId('my-delete').first().click();
    await expect(page.getByTestId('my-delete-modal')).toBeVisible();
    await page.getByTestId('my-delete-cancel').click();
    await expect(page.getByTestId('my-item')).toHaveCount(1);

    // 삭제: 확인 → 제거, 새로고침 후에도 없음
    await page.getByTestId('my-delete').first().click();
    await page.getByTestId('my-delete-confirm').click();
    await expect(page.getByTestId('my-item')).toHaveCount(0);
    await expect(page.getByTestId('my-list-status')).toContainText('아직 저장한 내 우표가 없어요');
    await page.reload();
    await expect(page.getByTestId('my-item')).toHaveCount(0);
    await expect(page.getByTestId('my-list-count')).toHaveText('0 / 20');

    // 업로드·공유·내보내기 버튼은 없다
    await expect(page.getByRole('button', { name: /업로드|공유|내보내기/ })).toHaveCount(0);
  });

  test('1초 미만 녹음은 거부되고, 3번 시도 후에는 새로 시작해야 한다', async ({ page }) => {
    await page.goto('/#/my');
    const start = page.getByTestId('record-start');

    for (let attempt = 1; attempt <= 3; attempt++) {
      await start.click();
      await expect(page.getByTestId('recording-live')).toBeVisible();
      await page.waitForTimeout(240);
      await page.getByTestId('record-stop').click();
      await expect(page.getByTestId('record-error')).toHaveText('너무 짧아요. 1초 이상 녹음해 주세요.');
      await expect(page.getByTestId('draft-block')).toHaveCount(0);
      if (attempt < 3) {
        await expect(start).toHaveText(`다시 녹음 (${3 - attempt}회 남음)`);
        await expect(start).toBeEnabled();
      }
    }

    await expect(start).toBeDisabled();
    await expect(start).toContainText('녹음 횟수를 다 썼어요');
    await page.getByTestId('new-start-button').click();
    await expect(page.getByTestId('record-start')).toBeEnabled();
    await expect(page.getByTestId('record-start')).toContainText('녹음 시작 (최대 10초)');
    await expect(page.getByTestId('record-error')).toHaveCount(0);
  });

  test('마이크 권한이 거부되면 안내하고, 녹음만 비활성화된다 (내장 우표는 정상)', async ({ page }) => {
    await page.addInitScript(() => {
      const media = navigator.mediaDevices;
      if (media) {
        try {
          media.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
        } catch {
          Object.defineProperty(navigator, 'mediaDevices', {
            configurable: true,
            value: { getUserMedia: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')) },
          });
        }
      }
    });
    await page.goto('/#/my');
    const start = page.getByTestId('record-start');
    await expect(start).toBeEnabled();
    await start.click();
    await expect(page.getByTestId('record-error')).toContainText('마이크를 쓸 수 없어요. 브라우저 설정을 확인하거나, 내장 우표를 들어 보세요.');
    await expect(start).toBeDisabled();
    await expect(page.getByTestId('rec-go-home')).toBeVisible();

    // 내장 우표 기능은 그대로 동작한다
    await page.getByTestId('rec-go-home').click();
    await expect(page).toHaveURL(/#\/home$/);
    const today = await getTodayInfo(page);
    await page.getByTestId('today-cta').click();
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('collected-note')).toContainText('1 / 30');
    expect(today.stamp.id).toBeTruthy();
  });
});

test.describe('오프라인', () => {
  test('오프라인: 메타·힌트·해설·추리 동작, 캐시 안 된 소리는 안내, 외부 요청 0건', async ({ page, context }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    await page.goto('/');
    await waitForServiceWorker(page);
    const today = await getTodayInfo(page);
    await context.setOffline(true);
    await page.reload();

    await expect(page.getByTestId('offline-banner')).toBeVisible();
    await expect(page.getByTestId('today-cta')).toBeVisible();
    await page.getByTestId('today-cta').click();
    const listen = page.getByTestId('listen-button');
    await expect(listen).toHaveText(/소리 듣기 \(2 \/ 2\)/);
    await listen.click();
    await expect(page.getByTestId('listen-error')).toBeVisible();
    await expect(page.getByTestId('listen-error')).toContainText('소리를 아직 이 기기에 저장하지 않았어요');
    // 실패한 재생은 듣기 횟수를 쓰지 않는다
    await expect(listen).toHaveText(/소리 듣기 \(2 \/ 2\)/);
    await expect(listen).toBeEnabled();

    await page.getByTestId('hint-toggle').click();
    await expect(page.getByTestId('hint-panel')).toContainText(today.stamp.hint);
    await page.getByTestId(`choice-${today.stamp.region}`).click();
    await expect(page.getByTestId('explanation-card')).toBeVisible();
    await expect(page.getByTestId('explanation-title')).toHaveText(today.stamp.title);
    await expect(page.getByTestId('license-line')).toContainText(today.stamp.license);
    await expect(page.getByTestId('collected-note')).toContainText('1 / 30');
    await page.getByTestId('replay-button').click();
    await expect(page.getByTestId('replay-error')).toBeVisible();
    await expect(page.getByTestId('replay-error')).toContainText('소리를 아직 이 기기에 저장하지 않았어요');

    expectNoExternalRequests(requests, BASE_URL);
  });

  test('오프라인: 한 번 들은 소리는 기기에 저장되어 오프라인에서도 재생된다', async ({ page, context }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    await page.goto('/');
    await waitForServiceWorker(page);
    await page.getByTestId('today-cta').click();
    const listen = page.getByTestId('listen-button');
    await listen.click();
    await expect(listen).toHaveText('정지');
    await page.waitForTimeout(700);
    await listen.click();
    await expect(listen).toHaveText(/소리 듣기 \(1 \/ 2\)/);

    const cached = await page.evaluate(async () => {
      const cache = await caches.open('sound-pack-v1');
      return (await cache.keys()).length;
    });
    expect(cached).toBeGreaterThanOrEqual(1);

    await page.getByTestId('quiz-back').click();
    await expect(page).toHaveURL(/#\/home$/);
    await context.setOffline(true);
    await page.reload();

    await expect(page.getByTestId('offline-banner')).toBeVisible();
    await page.getByTestId('today-cta').click();
    await listen.click();
    await expect(listen).toHaveText('정지');
    await expect(page.getByTestId('listen-live')).toContainText('소리 재생을 시작했어요');
    await expect(page.getByTestId('listen-error')).toBeHidden();
    await page.waitForTimeout(500);
    await page.getByTestId('listen-button').click();
    await expect(page.getByTestId('listen-button')).toHaveText(/소리 듣기 \(1 \/ 2\)/);

    // 해설 카드의 다시 듣기도 오프라인에서 재생된다
    await page.getByTestId('skip-button').click();
    const replay = page.getByTestId('replay-button');
    await replay.click();
    await expect(replay).toHaveText('정지');
    await expect(page.getByTestId('replay-error')).toBeHidden();
    await replay.click();

    expectNoExternalRequests(requests, BASE_URL);
  });
});

test.describe('설정·접근성 동작', () => {
  test('설정: 볼륨·글자 크기·테마·모션 줄이기 저장·복원, 설정 초기화 2차 확인', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page.getByTestId('volume-output')).toHaveText('70%');

    await page.getByTestId('volume-range').evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '30';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.getByTestId('volume-output')).toHaveText('30%');
    await page.getByTestId('font-size-lg').check();
    await page.getByTestId('theme-dark').check();
    await page.getByTestId('reduced-motion-toggle').check();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'lg');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');

    await page.reload();
    await expect(page.getByTestId('volume-output')).toHaveText('30%');
    await expect(page.getByTestId('font-size-lg')).toBeChecked();
    await expect(page.getByTestId('theme-dark')).toBeChecked();
    await expect(page.getByTestId('reduced-motion-toggle')).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sound-postcards:v1:settings') ?? '{}'),
    );
    expect(saved).toEqual({
      volume: 30,
      fontSize: 'lg',
      theme: 'dark',
      highContrast: false,
      reducedMotion: true,
      language: 'ko',
    });

    // 설정 초기화: 취소 → 유지
    await page.getByTestId('settings-reset').click();
    await expect(page.getByTestId('settings-reset-modal')).toBeVisible();
    await page.getByTestId('settings-reset-cancel').click();
    await expect(page.getByTestId('volume-output')).toHaveText('30%');

    // 설정 초기화: 확인 → 기본값
    await page.getByTestId('settings-reset').click();
    await page.getByTestId('settings-reset-confirm').click();
    await expect(page.getByTestId('volume-output')).toHaveText('70%');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'md');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
    const reset = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sound-postcards:v1:settings') ?? '{}'),
    );
    expect(reset).toEqual({
      volume: 70,
      fontSize: 'md',
      theme: 'light',
      highContrast: false,
      reducedMotion: false,
      language: 'ko',
    });
  });

  test('키보드만으로 힌트 보기·방향키 선택·수집·우표첩 상세 열기를 마친다', async ({ page }) => {
    await page.goto('/');
    const today = await getTodayInfo(page);

    // 스킵 링크로 본문으로 이동 (해시 라우터가 홈으로 바뀌지 않는다)
    // 화면을 그린 뒤 포커스는 #main에 있으므로 Shift+Tab으로 문서 첫 포커스인 스킵 링크로 간다.
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
    await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:49322\/$/);

    await tabUntil(page, (info) => info.testId === 'today-cta');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('quiz-title')).toContainText('오늘의 소리 우표');

    await tabUntil(page, (info) => info.testId === 'hint-toggle');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('hint-panel')).toBeVisible();

    await tabUntil(page, (info) => info.testId.startsWith('choice-'));
    let region = await page.evaluate(
      () => (document.activeElement as HTMLElement | null)?.dataset.region ?? '',
    );
    for (let step = 0; step < 5 && region !== today.stamp.region; step++) {
      await page.keyboard.press('ArrowRight');
      region = await page.evaluate(
        () => (document.activeElement as HTMLElement | null)?.dataset.region ?? '',
      );
    }
    expect(region).toBe(today.stamp.region);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('result-banner')).toHaveAttribute('data-result', 'correct');
    await expect(page.getByTestId('result-banner')).toBeFocused();

    await tabUntil(page, (info) => info.testId === 'next-button');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/album$/);

    await tabUntil(page, (info) => info.testId === `stamp-${today.stamp.id}`, 80);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('stamp-detail-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('stamp-detail-modal')).toBeHidden();
  });

  test('320px 폭에서 보기 4개가 2×2로 배치되고 가로 스크롤이 없다', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await expectNoHorizontalOverflow(page, '홈');
    await page.getByTestId('today-cta').click();
    await expect(page.locator('.choice')).toHaveCount(4);
    await expectNoHorizontalOverflow(page, '추리');
    const boxes = await page.locator('.choice').evaluateAll((els) =>
      els.map((el) => {
        const rect = el.getBoundingClientRect();
        return { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) };
      }),
    );
    expect(boxes).toHaveLength(4);
    const xs = Array.from(new Set(boxes.map((box) => box.x))).sort((a, b) => a - b);
    const ys = Array.from(new Set(boxes.map((box) => box.y))).sort((a, b) => a - b);
    expect(xs).toHaveLength(2);
    expect(ys).toHaveLength(2);
    expect(boxes.filter((box) => box.y === ys[0])).toHaveLength(2);
    expect(boxes.filter((box) => box.y === ys[1])).toHaveLength(2);
    for (const box of boxes) {
      expect(box.w).toBeGreaterThanOrEqual(120);
      expect(box.h).toBeGreaterThanOrEqual(48);
    }

    await page.getByTestId('skip-button').click();
    await expectNoHorizontalOverflow(page, '해설');
    await page.getByTestId('next-button').click();
    await expectNoHorizontalOverflow(page, '우표첩');
    await page.goto('/#/my');
    await expectNoHorizontalOverflow(page, '내 소리');
    await page.goto('/#/settings');
    await expectNoHorizontalOverflow(page, '설정');
    await page.goto('/#/licenses');
    await expectNoHorizontalOverflow(page, '라이선스');
    await page.goto('/#/teacher');
    await expect(page.getByTestId('worksheet')).toBeVisible();
    await expectNoHorizontalOverflow(page, '교사용 수업 카드');
    await page.goto('/#/classroom');
    await expect(page.getByTestId('classroom-timer-time')).toBeVisible();
    await expectNoHorizontalOverflow(page, '수업 모드');
    await page.goto('/#/portfolio');
    await expect(page.getByTestId('portfolio-empty')).toBeVisible();
    await expectNoHorizontalOverflow(page, '포트폴리오');
  });

  test('모션 줄이기: 파형은 정적으로 보이고 진행 막대로 보여 준다', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
    const pulseAnimation = await page
      .getByTestId('today-cta')
      .evaluate((el) => getComputedStyle(el, '::after').animationName);
    expect(pulseAnimation).toBe('none');

    await page.getByTestId('today-cta').click();
    const canvas = page.getByTestId('listen-canvas');
    await expect(canvas).toHaveAttribute('data-motion', 'static');
    const progress = page.getByTestId('listen-progress');
    await expect(progress).toBeVisible();

    await page.getByTestId('listen-button').click();
    await expect(page.getByTestId('listen-button')).toHaveText('정지');
    await page.waitForTimeout(1100);
    const widthStyle = await progress
      .locator('.wave-progress-fill')
      .evaluate((el) => (el as HTMLElement).style.width);
    expect(parseFloat(widthStyle)).toBeGreaterThan(3);
    await expect(canvas).toHaveAttribute('data-motion', 'static');
    await page.getByTestId('listen-button').click();
  });
});

test.describe('테마 팩·감상 노트·교사용 수업 카드', () => {
  test('테마 소리 팩: 바다 소리 12 여행 5문제 → 결과 → 테마 우표첩 5/12, 기본 우표첩과 분리·초기화', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.theme-card')).toHaveCount(4);
    await expect(page.getByTestId('theme-progress-theme-ocean-v1')).toHaveText('0 / 12');
    await page.getByTestId('theme-start-theme-ocean-v1').click();
    await expect(page.getByTestId('quiz-title')).toHaveText('바다 소리 12 · 1 / 5');
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByTestId('quiz-title')).toHaveText(`바다 소리 12 · ${i} / 5`);
      if (i % 2 === 1) {
        await page.getByTestId('skip-button').click();
      } else {
        await page.locator('.choice').first().click();
      }
      await expect(page.getByTestId('explanation-card')).toBeVisible();
      await expect(page.getByTestId('collected-note')).toContainText('/ 12)');
      await expect(page.getByTestId('explanation-title')).toContainText('예시 ·');
      await expect(page.getByTestId('license-line')).toContainText('CC0-1.0');
      await page.getByTestId('next-button').click();
    }
    await expect(page).toHaveURL(/#\/result$/);
    await expect(page.getByTestId('result-collected')).toHaveText('우표 5개를 모았어요.');
    await expect(page.getByTestId('result-next-line')).toContainText('아직 7칸');
    await page.getByTestId('result-to-album').click();
    await expect(page).toHaveURL(/#\/album\?pack=theme-ocean-v1$/);
    await expect(page.getByTestId('album-progress')).toHaveText('5 / 12');
    await expect(page.locator('.stamp-slot.is-collected')).toHaveCount(5);
    await expect(page.locator('.stamp-slot.is-locked')).toHaveCount(7);
    await expect(page.locator('.stamp-slot')).toHaveCount(12);

    // 테마 팩은 6개 권역 × 2개
    await expect(page.getByTestId('filter-oceania')).toContainText('0 / 2');
    await page.getByTestId('filter-oceania').click();
    await expect(page.locator('.album-region')).toHaveCount(1);
    await page.getByTestId('filter-all').click();

    // 테마 우표 상세 모달에는 출처·라이선스·예시 배지가 있다
    await page.locator('.stamp-slot.is-collected').first().click();
    const modal = page.getByTestId('stamp-detail-modal');
    await expect(modal).toContainText('예시 소리');
    await expect(modal).toContainText('CC0-1.0');
    await page.keyboard.press('Escape');

    // 테마 우표첩 초기화는 테마만 지우고 기본 우표첩은 건드리지 않는다
    await page.getByTestId('album-reset').click();
    await expect(page.getByTestId('album-reset-modal')).toContainText('바다 소리 12');
    await page.getByTestId('album-reset-confirm').click();
    await expect(page.getByTestId('album-progress')).toHaveText('0 / 12');
    const themeStored = await page.evaluate(() => localStorage.getItem('sound-postcards:v1:collection:theme-ocean-v1'));
    expect(JSON.parse(themeStored ?? '{}').stampIds).toEqual([]);

    await page.goto('/#/home');
    await expect(page.getByTestId('home-progress-count')).toHaveText('0');
    await expect(page.getByTestId('theme-progress-theme-ocean-v1')).toHaveText('0 / 12');
  });

  test('소리 감상 노트: 해설 카드에서 적으면 저장되고 우표 상세 모달·새로고침 후에도 남는다', async ({ page }) => {
    await page.goto('/');
    const today = await getTodayInfo(page);
    await page.getByTestId('today-cta').click();
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('note-block')).toBeVisible();
    await page.getByTestId('note-element-1').fill('파도 소리');
    await page.getByTestId('note-element-2').fill('멀리 갈매기');
    await page.getByTestId('note-scene').fill('아침 바다가 떠오르는 장면');
    await page.getByTestId('explanation-title').click(); // 포커스를 옮기면 바로 저장
    await expect(page.getByTestId('note-status')).toContainText('저장했어요');
    const storedNotes = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sound-postcards:v1:notes') ?? '{}'),
    );
    expect(storedNotes[today.stamp.id].elements[0]).toBe('파도 소리');
    expect(storedNotes[today.stamp.id].scene).toBe('아침 바다가 떠오르는 장면');

    await page.getByTestId('next-button').click();
    await expect(page).toHaveURL(/#\/album$/);
    await page.getByTestId(`stamp-${today.stamp.id}`).click();
    const modal = page.getByTestId('stamp-detail-modal');
    await expect(modal.getByTestId('note-element-1')).toHaveValue('파도 소리');
    await expect(modal.getByTestId('note-element-2')).toHaveValue('멀리 갈매기');
    await expect(modal.getByTestId('note-scene')).toHaveValue('아침 바다가 떠오르는 장면');
    await page.keyboard.press('Escape');

    await page.reload();
    await page.getByTestId(`stamp-${today.stamp.id}`).click();
    await expect(page.getByTestId('stamp-detail-modal').getByTestId('note-scene')).toHaveValue('아침 바다가 떠오르는 장면');

    // 노트를 모두 지우면 저장 항목도 사라진다
    const modal2 = page.getByTestId('stamp-detail-modal');
    await modal2.getByTestId('note-element-1').fill('');
    await modal2.getByTestId('note-element-2').fill('');
    await modal2.getByTestId('note-scene').fill('');
    await modal2.getByRole('heading', { name: '우표 자세히 보기' }).click();
    await expect(modal2.getByTestId('note-status')).toContainText('비웠어요');
    const afterClear = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sound-postcards:v1:notes') ?? '{}'),
    );
    expect(afterClear[today.stamp.id]).toBeUndefined();
  });

  test('교사용 수업 카드·활동지 인쇄 버튼과 테마 팩 라이선스 전환', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __printCount?: number };
      w.__printCount = 0;
      window.print = () => {
        w.__printCount = (w.__printCount ?? 0) + 1;
      };
    });
    await page.goto('/');
    await page.getByTestId('go-teacher').click();
    await expect(page).toHaveURL(/#\/teacher$/);
    await expect(page.getByTestId('worksheet')).toBeVisible();
    await expect(page.locator('.lesson-step')).toHaveCount(4);
    await expect(page.locator('.lesson-step').first()).toContainText('도입');
    await expect(page.locator('.lesson-step').last()).toContainText('정리');
    await expect(page.locator('.teacher-container')).toContainText('개인정보와 공용 기기');
    await page.getByTestId('teacher-print').click();
    expect(await page.evaluate(() => (window as unknown as { __printCount?: number }).__printCount)).toBe(1);

    // 라이선스: 테마 팩 선택 → 12개 표, 기본 팩으로 다시 전환 → 30개 표
    await page.goto('/#/licenses');
    await expect(page.getByTestId('license-row')).toHaveCount(30);
    await page.getByTestId('license-pack-theme-festival-v1').click();
    await expect(page).toHaveURL(/#\/licenses\?pack=theme-festival-v1$/);
    await expect(page.getByTestId('license-row')).toHaveCount(12);
    await expect(page.getByTestId('sample-pack-banner')).toContainText('축제와 음악 12');
    await expect(page.getByTestId('license-row').first()).toHaveAttribute('data-stamp', 'theme-festival-01');
    await expect(page.getByTestId('license-row').first()).toContainText('광장 북 축제');
    await page.getByTestId('license-pack-sound-postcards-sample-v1').click();
    await expect(page).toHaveURL(/#\/licenses$/);
    await expect(page.getByTestId('license-row')).toHaveCount(30);
  });
});

async function switchToEnglish(page: Page): Promise<void> {
  await page.goto('/#/settings');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await page.getByTestId('lang-en').check();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.topbar-title')).toHaveText('Settings');
}

/** 영어 화면에 한국어가 남아 있지 않은지 확인한다. (허용한 문구는 빼고 검사) */
async function expectNoHangul(page: Page, label: string, allow: string[] = []): Promise<void> {
  const text = await page.evaluate(() => document.body.innerText);
  let cleaned = text;
  for (const word of allow) cleaned = cleaned.split(word).join('');
  const hangul = cleaned.match(/[^\n]*[가-힣][^\n]*/g);
  expect(hangul, `${label}에 한국어 문구가 남아 있어요: ${(hangul ?? []).join(' | ')}`).toBeNull();
}

test.describe('다국어(영어) UI와 우표 해설', () => {
  test('English로 바꾸면 설정·홈·추리·해설·우표첩·도움말·업데이트·라이선스·수업 카드·달력·내 소리가 영어로 바뀌고 새로고침 후에도 유지된다', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page.getByTestId('lang-ko')).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
    await expect(page.locator('#settings-display-heading')).toHaveText('보기');

    // 언어 전환 → 즉시 설정 화면 전체가 영어로 다시 그려진다
    await switchToEnglish(page);
    await expect(page.getByTestId('lang-en')).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('header-settings')).toHaveCount(0);
    await expect(page.locator('#settings-sound-heading')).toHaveText('Sound');
    await expect(page.locator('#settings-display-heading')).toHaveText('Display');
    await expect(page.locator('#settings-offline-heading')).toHaveText('Offline Sound Pack');
    await expect(page.locator('#settings-data-heading')).toHaveText('Data & Reset');
    await expect(page.locator('#settings-backup-heading')).toHaveText('Backup & Restore');
    await expect(page.locator('#settings-install-heading')).toHaveText('Install App');
    await expect(page.locator('#settings-diagnostics-heading')).toHaveText('Device Diagnostics');
    await expect(page.getByTestId('settings-backup-export')).toContainText('Download Backup File');
    await expect(page.getByTestId('high-contrast-toggle')).toBeVisible();
    await expect(page.getByTestId('settings-reset')).toHaveText('Reset Settings');
    await expect(page.locator('.topbar-note').first()).toHaveText('Saved on this device');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sound-postcards:v1:settings') ?? '{}'));
    expect(saved.language).toBe('en');
    await expectNoHangul(page, '영어 설정', ['한국어']);

    // 새로고침 후에도 영어 유지
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('lang-en')).toBeChecked();
    await expect(page.locator('h1.topbar-title')).toHaveText('Settings');

    // 홈
    await page.goto('/#/home');
    await expect(page.getByTestId('header-settings')).toHaveText(/Settings/);
    await expect(page.getByTestId('header-help')).toHaveText(/Help/);
    await expect(page.getByTestId('start-trip')).toContainText('Start World Sound Trip');
    await expect(page.getByTestId('go-album')).toContainText('View Album');
    await expect(page.getByTestId('go-my')).toContainText('Record My 10 Seconds');
    await expect(page.getByTestId('today-heading')).toHaveText(/today’s stamp/i);
    await expect(page.locator('#today-heading')).toBeVisible();
    await expect(page.locator('.hero-title')).toHaveText('Sound Postcards');
    await expect(page.locator('.today-kicker')).toHaveText('Today’s Sound Stamp');
    await expect(page.locator('#progress-heading')).toHaveText('Album Progress');
    await expect(page.locator('#theme-heading')).toHaveText('Theme Sound Packs');
    await expect(page.locator('.theme-card')).toHaveCount(4);
    await expect(page.locator('.theme-title').first()).toHaveText('Ocean Sounds 12');
    await expect(page.locator('.theme-desc').first()).toContainText('12 waterside moods');
    await expect(page.locator('#how-heading')).toHaveText('How to Play');
    await expect(page.getByTestId('go-teacher')).toHaveText('Teacher Lesson Card');
    await expect(page.getByTestId('go-calendar')).toHaveText('My Stamp Calendar');
    await expect(page.getByTestId('go-licenses')).toHaveText('Licenses & Sources');
    await expect(page.getByTestId('open-updates')).toHaveText('Update History');
    await expect(page.locator('.footer-note')).toContainText('No accounts, no servers');
    await expect(page.locator('.skip-link')).toHaveText('Skip to main content');
    await expect(page).toHaveTitle('Sound Postcards');
    await expectNoHangul(page, '영어 홈');

    // 도움말 모달
    await page.getByTestId('open-help').click();
    const helpModal = page.getByTestId('help-modal');
    await expect(helpModal).toBeVisible();
    await expect(helpModal.locator('.modal-title')).toHaveText('Help');
    await expect(helpModal).toContainText('You Can Join Without Sound');
    await expect(helpModal).toContainText('Changing Language');
    await expect(helpModal.getByLabel('Close')).toBeVisible();
    await expectNoHangul(page, '영어 도움말 모달', ['한국어']);
    await page.keyboard.press('Escape');

    // 업데이트 내역 모달
    await page.getByTestId('open-updates').click();
    const updatesModal = page.getByTestId('updates-modal');
    await expect(updatesModal).toBeVisible();
    await expect(updatesModal.locator('.modal-title')).toHaveText('Update History');
    await expect(updatesModal.locator('.updates-date').first()).toHaveText('December 30, 2026');
    await expect(updatesModal.locator('.updates-list')).toContainText('Added a language setting');
    await expect(updatesModal.locator('.updates-list')).toContainText('Added Classroom Mode');
    await expect(updatesModal.locator('.updates-list')).toContainText('backup and restore');
    await expectNoHangul(page, '영어 업데이트 내역 모달');
    await page.keyboard.press('Escape');

    // 오늘의 우표 추리 → 영어 힌트·해설
    const today = await getTodayInfo(page);
    const tr = STAMP_TRANSLATIONS_EN[today.stamp.id];
    expect(tr).toBeTruthy();
    await page.getByTestId('today-cta').click();
    await expect(page.getByTestId('quiz-title')).toContainText('Today’s Sound Stamp');
    await expect(page.getByTestId('quiz-question')).toHaveText('Which region is this sound from?');
    await expect(page.getByTestId('listen-button')).toHaveText('Listen (2 / 2)');
    const choiceTexts = await page.locator('.choice').allInnerTexts();
    for (const text of choiceTexts) {
      expect(text).not.toMatch(/[가-힣]/);
    }
    for (const regionId of ['east-asia', 'southeast-south-asia', 'europe', 'africa', 'americas', 'oceania'] as const) {
      expect(regionName(regionId, 'en')).not.toMatch(/[가-힣]/);
    }
    const choice = page.locator(`.choice[data-region="${today.stamp.region}"]`);
    await expect(choice).toContainText(regionName(today.stamp.region, 'en'));
    await expect(choice).toContainText(regionPatternName(today.stamp.region, 'en'));

    await page.getByTestId('hint-toggle').click();
    await expect(page.getByTestId('hint-toggle')).toContainText('Hide hint');
    await expect(page.getByTestId('hint-panel')).toContainText(tr.hint);
    await expectNoHangul(page, '영어 추리');
    await page.getByTestId('skip-button').click();

    const card = page.getByTestId('explanation-card');
    await expect(page.getByTestId('result-banner')).toContainText(`The answer is ${regionName(today.stamp.region, 'en')}.`);
    await expect(page.getByTestId('explanation-title')).toHaveText(tr.title);
    await expect(page.getByTestId('explanation-description')).toHaveText(tr.description);
    await expect(page.getByTestId('explanation-point')).toHaveText(tr.listeningPoint);
    await expect(card.locator('.explanation-location')).toHaveText(stampLocation(today.stamp, 'en'));
    await expect(card.locator('.place-chip')).toHaveText(placeTypeName(today.stamp.placeType, 'en'));
    await expect(card.locator('.tag-list')).toContainText(`#${stampTagLabel(today.stamp.tags[0], 'en')}`);
    await expect(card.locator('.tag-list')).not.toContainText(`#${today.stamp.tags[0]}`);
    await expect(page.getByTestId('sample-badge').first()).toHaveText('Sample sound');
    await expect(page.getByTestId('license-line')).toContainText('Source & license');
    await expect(page.getByTestId('license-line')).toContainText(creatorName(today.stamp.creator, 'en'));
    await expect(page.getByTestId('modified-line')).toContainText(modifiedNote(today.stamp.modifiedNote, 'en'));
    await expect(card.locator('.map-disclaimer')).toContainText('simplified learning diagram');
    await expect(card.locator('.explanation-map')).toHaveAttribute('aria-label', new RegExp(`This sound is in the .* region`));
    await expect(page.getByTestId('note-block').locator('.note-title')).toHaveText('Listening Notes');
    await expect(page.getByTestId('note-element-1')).toHaveAttribute('placeholder', 'e.g. Wave sounds');
    await expect(page.getByTestId('note-scene')).toHaveAttribute('placeholder', /Sitting on a beach/);
    await expect(page.getByTestId('collected-note')).toContainText('Added to your album. (1 / 30)');
    await expect(page.getByTestId('next-button')).toContainText('Add to album → View album');
    await expect(card.locator('.explain-footnote')).toContainText('No scores or rankings are saved');
    await expectNoHangul(page, '영어 해설');
    await page.getByTestId('next-button').click();

    // 우표첩
    await expect(page).toHaveURL(/#\/album$/);
    await expect(page.locator('h1.topbar-title')).toHaveText('Album');
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');
    await expect(page.locator('.album-summary-text')).toHaveText('Stamps collected: 1. Fill the remaining 29 spots one by one.');
    await expect(page.getByTestId('album-filters')).toContainText('All');
    await expect(page.locator('.stamp-slot.is-locked').first()).toContainText('Stamp not collected yet');
    await expect(page.locator('.stamp-slot.is-locked').first()).toHaveAttribute('aria-label', /stamp not collected yet/);
    const collectedSlot = page.getByTestId(`stamp-${today.stamp.id}`);
    await expect(collectedSlot).toHaveAttribute('aria-label', `${regionName(today.stamp.region, 'en')} stamp, ${tr.title}. Collected. Open details.`);
    await expect(collectedSlot.locator('.stamp-title')).toHaveText(tr.title);
    await expect(collectedSlot.locator('.stamp-loc')).toHaveText(stampLocation(today.stamp, 'en'));
    await expect(page.getByTestId('album-reset')).toHaveText(/Reset Album/);
    await expect(page.getByTestId('album-go-my')).toContainText('My Sounds');
    await expectNoHangul(page, '영어 우표첩');
    // 잠긴 우표는 모두 영어 안내를 쓴다 (아직 모으지 않은 기본 우표)
    await expectNoHangul(page, '영어 잠긴 우표');

    // 우표 상세 모달
    await collectedSlot.click();
    const detail = page.getByTestId('stamp-detail-modal');
    await expect(detail).toBeVisible();
    await expect(detail.locator('.modal-title')).toHaveText('Stamp Details');
    await expect(detail.locator('.modal-close')).toHaveAttribute('aria-label', 'Close');
    await expect(detail.getByTestId('explanation-title')).toHaveText(tr.title);
    await expect(detail.getByTestId('explanation-description')).toHaveText(tr.description);
    await expect(detail.locator('.note-title')).toHaveText('Listening Notes');
    await expectNoHangul(page, '영어 우표 상세 모달');
    await detail.getByLabel('Close').click();
    await expect(detail).toBeHidden();

    // 라이선스·출처
    await page.goto('/#/licenses');
    await expect(page.locator('h1.topbar-title')).toHaveText('Licenses & Sources');
    await expect(page.locator('.topbar-note')).toContainText('5 packs · 78 stamps');
    await expect(page.getByTestId('sample-pack-banner')).toContainText('This is a development sample pack for now');
    await expect(page.getByTestId('sample-pack-banner')).toContainText('synthetic development samples');
    await expect(page.getByTestId('sample-pack-banner')).toContainText('World Sound Stamps');
    await expect(page.locator('#license-table-heading')).toHaveText('Source Table for All 30 Stamps');
    await expect(page.locator('.license-table thead')).toContainText('Title');
    await expect(page.locator('.license-table thead')).toContainText('Source URL');
    const firstStamp = stampsPack.stamps[0];
    const firstRow = page.getByTestId('license-row').first();
    await expect(firstRow).toContainText(STAMP_TRANSLATIONS_EN[firstStamp.id].title);
    await expect(firstRow).toContainText(stampLocation(firstStamp, 'en'));
    await expect(firstRow).toContainText(creatorName(firstStamp.creator, 'en'));
    await expect(firstRow).toContainText(modifiedNote(firstStamp.modifiedNote, 'en'));
    await expect(page.getByTestId('license-pack-sound-postcards-sample-v1')).toContainText('Main pack');
    await expect(page.getByTestId('license-pack-theme-ocean-v1')).toContainText('Ocean Sounds 12');
    await expect(page.locator('#app-license-heading')).toHaveText('What This App Uses');
    await expect(page.locator('.license-doc-link')).toContainText('Full per-stamp license text');
    await expectNoHangul(page, '영어 라이선스');
    await page.getByTestId('license-pack-theme-festival-v1').click();
    await expect(page.getByTestId('sample-pack-banner')).toContainText('Festival & Music 12');
    await expect(page.getByTestId('license-row')).toHaveCount(12);
    await expect(page.getByTestId('license-row').first()).toContainText(STAMP_TRANSLATIONS_EN['theme-festival-01'].title);
    await expectNoHangul(page, '영어 테마 라이선스');

    // 교사용 수업 카드·활동지
    await page.goto('/#/teacher');
    await expect(page.locator('h1.topbar-title')).toHaveText('Teacher Lesson Card');
    await expect(page.getByTestId('teacher-print-top')).toHaveText(/Print Worksheet/);
    await expect(page.locator('.teacher-hero-title')).toContainText('Listen to 10 seconds from the world');
    await expect(page.locator('.lesson-step')).toHaveCount(4);
    await expect(page.locator('.lesson-phase').nth(0)).toHaveText('Intro');
    await expect(page.locator('.lesson-phase').nth(1)).toHaveText('Main');
    await expect(page.locator('.lesson-phase').nth(3)).toHaveText('Wrap-up');
    await expect(page.locator('#lesson-flow-heading')).toHaveText('40-Minute Lesson Flow');
    await expect(page.getByTestId('teacher-print')).toContainText('Print Worksheet / Save as PDF');
    await expect(page.locator('#worksheet-heading')).toHaveText('Listen for 10 seconds, write down the world');
    await expect(page.locator('.worksheet-table thead')).toContainText('Sound 1');
    await expect(page.locator('.worksheet-fields')).toContainText('Name');
    await expect(page.locator('.teacher-footnote')).toContainText('My Stamp Calendar');
    await expect(page.locator('.teacher-variant')).toHaveCount(3);
    await expect(page.locator('.teacher-variants')).toContainText('5-Minute Warm-up');
    await expect(page.locator('.teacher-subjects')).toContainText('Multicultural education');
    await expect(page.locator('.worksheet-selfcheck')).toContainText('Self-check');
    await expect(page.locator('.worksheet-compare')).toContainText('Same Sound, Different Listening');
    await expect(page.getByTestId('teacher-kit')).toContainText('Download Lesson Kit HTML');
    await expectNoHangul(page, '영어 수업 카드');

    // 수업 모드
    await page.goto('/#/classroom');
    await expect(page.locator('h1.topbar-title')).toHaveText('Classroom Mode');
    await expect(page.getByTestId('classroom-timer-time')).toHaveText('05:00');
    await expect(page.getByTestId('classroom-preset-15')).toContainText('15 min');
    await expect(page.getByTestId('classroom-current-group')).toContainText('Now: Group');
    await expect(page.getByTestId('classroom-launch-today')).toContainText('Today’s Stamp');
    await expectNoHangul(page, '영어 수업 모드');

    // 포트폴리오 (아직 내 소리가 없어 빈 화면)
    await page.goto('/#/portfolio');
    await expect(page.locator('h1.topbar-title')).toHaveText('My Sound Portfolio');
    await expect(page.getByTestId('portfolio-empty')).toContainText('No portfolio yet');
    await expect(page.getByTestId('portfolio-print')).toContainText('Print Portfolio / Save as PDF');
    await expectNoHangul(page, '영어 포트폴리오');

    // 내 우표 달력
    await page.goto('/#/calendar');
    await expect(page.locator('h1.topbar-title')).toHaveText('My Stamp Calendar');
    await expect(page.locator('.topbar-subnote')).toHaveText('Saved on this device');
    await expect(page.getByTestId('calendar-month')).toHaveText(/^[A-Z][a-z]+ \d{4}$/);
    await expect(page.locator('.calendar-table thead th')).toHaveText(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    await expect(page.getByTestId('calendar-prev')).toHaveAttribute('aria-label', 'Previous month');
    await expect(page.getByTestId('calendar-next')).toHaveAttribute('aria-label', 'Next month');
    await expect(page.getByTestId('calendar-today')).toHaveText('This month');
    await expect(page.getByTestId('calendar-total')).toHaveText('No recordings');
    await expect(page.getByTestId('cal-empty')).toContainText('No recorded sounds yet');
    await expect(page.getByTestId('calendar-go-my')).toContainText('Record a Sound');
    await expectNoHangul(page, '영어 달력');

    // 내 소리
    await page.goto('/#/my');
    await expect(page.locator('h1.topbar-title')).toHaveText('My 10-Second Sounds');
    await expect(page.locator('.topbar-note')).toHaveText('Device only');
    await expect(page.getByTestId('record-start')).toContainText('Start Recording (up to 10s)');
    await expect(page.getByTestId('my-privacy-note')).toContainText('Saved on this device only · Never sent to a server');
    await expect(page.getByTestId('my-tag-자연')).toHaveText('Nature');
    await expect(page.getByTestId('my-tag-기타')).toHaveText('Other');
    await expect(page.getByTestId('my-calendar-link')).toContainText('Open My Stamp Calendar');
    await expect(page.getByTestId('my-list-status')).toContainText('No saved sounds yet');
    await expectNoHangul(page, '영어 내 소리');

    // 결과 빈 화면
    await page.goto('/#/result');
    await expect(page.getByTestId('result-empty')).toContainText('No trip results yet');
    await expect(page.getByTestId('result-new-trip')).toContainText('Start World Sound Trip');
    await expectNoHangul(page, '영어 빈 결과');

    // 테마 팩 우표첩·추리 제목
    await page.goto('/#/album?pack=theme-forest-v1');
    await expect(page.locator('h1.topbar-title')).toHaveText('Forest & Birds 12');
    await expect(page.locator('.topbar-subnote')).toHaveText('Theme pack album');
    await expect(page.getByTestId('theme-offline-note')).toContainText('Sounds in this theme pack are saved to this device');
    await expectNoHangul(page, '영어 테마 우표첩');
    await page.goto('/#/quiz?mode=trip&pack=theme-forest-v1');
    await expect(page.getByTestId('quiz-title')).toHaveText('Forest & Birds 12 · 1 / 5');
    await expect(page.getByTestId('quiz-question')).toHaveText('Which region is this sound from?');
    await expectNoHangul(page, '영어 테마 추리');

    // 설정 초기화 → 한국어로 돌아온다
    await page.goto('/#/settings');
    await page.getByTestId('settings-reset').click();
    await expect(page.getByTestId('settings-reset-modal')).toContainText('Reset settings to defaults?');
    await page.getByTestId('settings-reset-confirm').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
    await expect(page.locator('h1.topbar-title')).toHaveText('설정');
    await expect(page.getByTestId('lang-ko')).toBeChecked();

    // 실제로 요청을 가로채 외부 요청이 없었는지 확인
    const externalCheck: string[] = [];
    page.on('request', (request) => externalCheck.push(request.url()));
    await page.goto('/#/home');
    await expect(page.locator('.hero-title')).toHaveText('10초 소리 우표');
    expectNoExternalRequests(externalCheck, BASE_URL);
  });

  test('영어 화면: 320px 폭에서도 가로 스크롤이 없고 주요 화면이 영어로 표시된다', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await switchToEnglish(page);
    await expectNoHorizontalOverflow(page, '설정 (영어)');

    await page.goto('/#/home');
    await expect(page.locator('#how-heading')).toHaveText('How to Play');
    await expectNoHorizontalOverflow(page, '홈 (영어)');
    await page.getByTestId('today-cta').click();
    await expect(page.getByTestId('quiz-question')).toHaveText('Which region is this sound from?');
    await expectNoHorizontalOverflow(page, '추리 (영어)');
    await page.getByTestId('hint-toggle').click();
    await page.getByTestId('skip-button').click();
    await expectNoHorizontalOverflow(page, '해설 (영어)');
    await page.getByTestId('next-button').click();
    await expectNoHorizontalOverflow(page, '우표첩 (영어)');
    await page.goto('/#/my');
    await expectNoHorizontalOverflow(page, '내 소리 (영어)');
    await page.goto('/#/licenses');
    await expectNoHorizontalOverflow(page, '라이선스 (영어)');
    await page.goto('/#/teacher');
    await expectNoHorizontalOverflow(page, '수업 카드 (영어)');
    await page.goto('/#/calendar');
    await expectNoHorizontalOverflow(page, '달력 (영어)');
    await page.goto('/#/result');
    await expectNoHorizontalOverflow(page, '결과 (영어)');
    await page.goto('/#/classroom');
    await expect(page.getByTestId('classroom-timer-time')).toBeVisible();
    await expectNoHorizontalOverflow(page, '수업 모드 (영어)');
    await page.goto('/#/portfolio');
    await expect(page.getByTestId('portfolio-empty')).toBeVisible();
    await expectNoHorizontalOverflow(page, '포트폴리오 (영어)');
  });
});

test.describe('v0.4.0 개선 기능', () => {
  test('수업 카드: 변형 수업·교과 팁·활동지 자기 점검·같은 소리 다른 감상·수업 꾸러미 HTML', async ({ page }) => {
    await page.goto('/#/teacher');
    await expect(page.getByTestId('worksheet')).toBeVisible();
    await expect(page.locator('.teacher-variant')).toHaveCount(3);
    await expect(page.locator('.teacher-variants')).toContainText('5분 워밍업');
    await expect(page.locator('.teacher-variants')).toContainText('20분 활동');
    await expect(page.locator('.teacher-variants')).toContainText('주제 수업');
    await expect(page.locator('.teacher-subjects > div')).toHaveCount(5);
    await expect(page.locator('.teacher-subjects')).toContainText('다문화');
    await expect(page.locator('.worksheet-selfcheck .worksheet-checks li')).toHaveCount(4);
    await expect(page.locator('.worksheet-compare')).toContainText('같은 소리, 다른 감상');
    await expect(page.locator('.worksheet-selfcheck')).toContainText('스스로 점검해요');
    await expect(page.getByTestId('teacher-classroom')).toHaveAttribute('href', '#/classroom');

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('teacher-kit').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('sound-postcards-lesson-kit-ko.html');
    const filePath = await download.path();
    const html = readFileSync(filePath as string, 'utf8');
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('<html lang="ko">');
    expect(html).toContain('10초 소리를 듣고, 세상을 적어 보아요');
    expect(html).toContain('같은 소리, 다른 감상');
    expect(html).toContain('스스로 점검해요');
    expect(html).toContain('바다 소리 12');
    expect(html).not.toContain('<script');
    expect(html.length).toBeGreaterThan(5000);
  });

  test('수업 모드: 타이머 시작·일시정지·초기화·프리셋, 모둠 수·순서·섞기, 수업 흐름 단계', async ({ page }) => {
    await page.goto('/#/classroom');
    await expect(page.locator('h1.topbar-title')).toHaveText('수업 모드');
    await expect(page.getByTestId('classroom-timer-time')).toHaveText('05:00');
    await expect(page.getByTestId('classroom-launch-today')).toHaveAttribute('href', '#/quiz?mode=today');
    await expect(page.getByTestId('classroom-launch-trip')).toHaveAttribute('href', '#/quiz?mode=trip');

    // 프리셋과 타이머
    await page.getByTestId('classroom-preset-15').click();
    await expect(page.getByTestId('classroom-timer-time')).toHaveText('15:00');
    await expect(page.getByTestId('classroom-preset-15')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('classroom-timer-start').click();
    await expect(page.getByTestId('classroom-timer-start')).toContainText('일시정지');
    await page.waitForFunction(
      () => (document.querySelector('[data-testid="classroom-timer-time"]')?.textContent ?? '') !== '15:00',
      undefined,
      { timeout: 5000 },
    );
    await page.getByTestId('classroom-timer-start').click();
    await expect(page.getByTestId('classroom-timer-start')).toContainText('시작');
    const paused = await page.getByTestId('classroom-timer-time').textContent();
    await page.waitForTimeout(500);
    await expect(page.getByTestId('classroom-timer-time')).toHaveText(paused ?? '');
    await page.getByTestId('classroom-timer-reset').click();
    await expect(page.getByTestId('classroom-timer-time')).toHaveText('15:00');

    // 수업 흐름 단계 버튼으로 타이머 시간 맞추기 (15분 단계)
    await page.getByTestId('classroom-flow-step-1').click();
    await expect(page.getByTestId('classroom-timer-time')).toHaveText('15:00');
    await page.getByTestId('classroom-flow-step-0').click();
    await expect(page.getByTestId('classroom-timer-time')).toHaveText('05:00');
    await expect(page.getByTestId('classroom-flow-step-0')).toHaveAttribute('aria-label', /타이머 맞추기/);

    // 모둠 수·순서
    await expect(page.locator('.group-pill')).toHaveCount(4);
    const first = await page.getByTestId('classroom-current-group').textContent();
    await page.getByTestId('classroom-group-next').click();
    const second = await page.getByTestId('classroom-current-group').textContent();
    expect(second).not.toBe(first);
    expect(second).toContain('지금 차례:');
    await page.getByTestId('classroom-group-prev').click();
    await expect(page.getByTestId('classroom-current-group')).toHaveText(first ?? '');
    await page.getByTestId('classroom-group-count').selectOption('3');
    await expect(page.locator('.group-pill')).toHaveCount(3);
    await page.getByTestId('classroom-group-shuffle').click();
    await expect(page.locator('.group-pill[aria-current="step"]')).toHaveCount(1);
    await expect(page.getByTestId('classroom-group-count')).toHaveValue('3');
  });

  test('접근성 설정(아주 큰 글자·고대비) 저장·복원, 기기 진단 정보 표시·복사', async ({ page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/#/settings');
    await page.getByTestId('font-size-xl').check();
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'xl');
    await page.getByTestId('high-contrast-toggle').check();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sound-postcards:v1:settings') ?? '{}'));
    expect(saved.fontSize).toBe('xl');
    expect(saved.highContrast).toBe(true);
    await page.reload();
    await expect(page.getByTestId('font-size-xl')).toBeChecked();
    await expect(page.getByTestId('high-contrast-toggle')).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'xl');
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');

    // 진단 정보 details 열기 → 값 표시 → 복사
    await page.getByTestId('settings-diagnostics-show').click();
    await expect(page.getByTestId('settings-diagnostics-text')).toBeVisible();
    const diagText = await page.getByTestId('settings-diagnostics-text').textContent();
    expect(diagText).toContain('0.4.0');
    expect(diagText).toContain('localStorage');
    expect(diagText).toContain('서비스 워커');
    expect(diagText).toContain('내 우표');
    await page.getByTestId('settings-diagnostics-copy').click();
    await expect(page.locator('.toast')).toContainText('진단 정보를 복사했어요');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain('앱 버전');
    expect(clip).toContain('0.4.0');

    // 설정 초기화 → 글자 크기·고대비 기본값
    await page.getByTestId('settings-reset').click();
    await page.getByTestId('settings-reset-confirm').click();
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'md');
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'normal');
  });

  test('해설 카드: 자세히 듣기(느리게·구간 반복), 심화 나라 맞히기(점수 저장 없음)', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('today-cta').click();
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('explanation-card')).toBeVisible();

    await expect(page.getByTestId('practice-block')).toBeVisible();
    await expect(page.getByTestId('practice-speed-normal')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('practice-speed-slow').click();
    await expect(page.getByTestId('practice-speed-slow')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('practice-speed-normal')).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId('practice-speed-normal').click();
    await expect(page.getByTestId('practice-speed-normal')).toHaveAttribute('aria-pressed', 'true');

    // 구간 반복: 시작 1초, 끝 4초
    await page.getByTestId('loop-start').evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '1';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.getByTestId('loop-end').evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '4';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.getByTestId('loop-range-text')).toHaveText('1.0초 – 4.0초 반복');
    await page.getByTestId('loop-toggle').click();
    await expect(page.getByTestId('loop-toggle')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('loop-toggle')).toHaveText('구간 반복 끄기');
    await page.getByTestId('replay-button').click();
    await expect(page.getByTestId('replay-button')).toHaveText('정지');
    await page.getByTestId('replay-button').click();
    await page.getByTestId('loop-toggle').click();
    await expect(page.getByTestId('loop-toggle')).toHaveAttribute('aria-pressed', 'false');

    // 심화 도전: 정답을 고르면 맞힘 안내와 함께 모든 보기가 비활성화된다
    const challenge = page.getByTestId('country-challenge');
    await expect(challenge.locator('.country-choice')).toHaveCount(4);
    await challenge.locator('[data-correct="true"]').click();
    await expect(page.getByTestId('country-feedback')).toHaveAttribute('data-result', 'correct');
    await expect(page.getByTestId('country-feedback')).toContainText('정확해요');
    await expect(challenge.locator('.country-choice:disabled')).toHaveCount(4);
    await page.getByTestId('country-choice-0').isDisabled();
    // 점수·결과가 저장되지 않는다
    const stored = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('score') || key.includes('result')));
    expect(stored).toEqual([]);
  });

  test('테마 팩 오프라인 저장: 숲과 새 12개를 한 번에 저장하고 상태를 확인한다', async ({ page }) => {
    await page.goto('/');
    await waitForServiceWorker(page);
    await page.goto('/#/album?pack=theme-forest-v1');
    await expect(page.getByTestId('theme-offline-panel')).toBeVisible();
    const saveButton = page.getByTestId('theme-offline-button');
    await expect(saveButton).toContainText('오프라인 소리 팩 저장');
    await saveButton.click();
    await expect(page.getByTestId('theme-offline-message')).toContainText('소리 12개를 모두 이 기기에 저장했어요', { timeout: 15000 });
    await expect(page.getByTestId('theme-offline-status')).toHaveText('이 기기에 저장된 소리: 12 / 12');
    await expect(saveButton).toBeDisabled();
    await expect(saveButton).toContainText('12개 모두 저장됨');
    // 기본 팩 상태는 덮어쓰지 않는다 (설정의 기본 팩 저장 수는 0)
    await expect(page.getByTestId('album-offline-panel')).toHaveCount(0);
  });

  test('내 소리: 검색·정렬·저장 용량·다듬기·포트폴리오 인쇄 화면', async ({ page }) => {
    await page.goto('/#/my');
    await page.getByTestId('record-start').click();
    await expect(page.getByTestId('record-stop')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(1600);
    await page.getByTestId('record-stop').click();
    await expect(page.getByTestId('draft-block')).toBeVisible({ timeout: 10000 });
    await page.getByTestId('my-title-input').fill('비 오는 창가');
    await page.getByTestId('my-description-input').fill('빗방울이 창틀에 떨어지는 소리');
    await page.getByTestId('my-tag-자연').click();
    await page.getByTestId('save-my-sound').click();
    await expect(page.locator('[data-testid="my-item"]')).toHaveCount(1);

    await expect(page.getByTestId('my-storage-usage')).toContainText('저장 용량: 약');
    await expect(page.getByTestId('my-storage-usage')).toContainText('1 / 20');
    await expect(page.getByTestId('my-list-count')).toHaveText('1 / 20');

    // 검색: 맞는 말 → 보임, 없는 말 → 안내
    await page.getByTestId('my-search').fill('빗방울');
    await expect(page.locator('[data-testid="my-item"]')).toHaveCount(1);
    await page.getByTestId('my-search').fill('없는 검색어');
    await expect(page.locator('[data-testid="my-item"]')).toHaveCount(0);
    await expect(page.getByTestId('my-list-status')).toHaveText('조건에 맞는 내 우표가 없어요.');
    await page.getByTestId('my-search').fill('');
    await expect(page.locator('[data-testid="my-item"]')).toHaveCount(1);

    // 정렬 선택
    await expect(page.getByTestId('my-sort')).toHaveValue('newest');
    await page.getByTestId('my-sort').selectOption('title');
    await expect(page.getByTestId('my-sort')).toHaveValue('title');
    await expect(page.locator('[data-testid="my-item"]')).toHaveCount(1);

    // 포트폴리오
    await page.getByTestId('my-portfolio-link').click();
    await expect(page).toHaveURL(/#\/portfolio$/);
    await expect(page.locator('.portfolio-title')).toHaveText('나의 소리 포트폴리오');
    await expect(page.getByTestId('portfolio-entry')).toHaveCount(1);
    await expect(page.getByTestId('portfolio-entry').first()).toContainText('비 오는 창가');
    await expect(page.getByTestId('portfolio-entry').first()).toContainText('빗방울이 창틀에 떨어지는 소리');
    await expect(page.getByTestId('portfolio-print')).toBeVisible();
    await expect(page.getByTestId('portfolio-count')).toHaveText('소리 1개');

    // 내 소리로 돌아와 녹음 다듬기
    await page.goto('/#/my');
    await expect(page.locator('[data-testid="my-item"]')).toHaveCount(1);
    await page.getByTestId('my-trim').first().click();
    const trimModal = page.getByTestId('trim-modal');
    await expect(trimModal).toBeVisible();
    const max = await page.getByTestId('trim-end').getAttribute('max');
    expect(Number(max)).toBeGreaterThanOrEqual(1);
    await page.getByTestId('trim-start').evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '0';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.getByTestId('trim-end').evaluate((el) => {
      const input = el as HTMLInputElement;
      input.value = '1.2';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.getByTestId('trim-length')).toContainText('1.2초');
    await page.getByTestId('trim-save').click();
    await expect(trimModal).toBeHidden({ timeout: 10000 });
    await expect(page.locator('.toast')).toContainText('녹음을 다듬었어요');
    await expect(page.locator('[data-testid="my-item"] .duration-chip')).toHaveText('0:01');
    // 새로고침 후에도 다듬은 소리가 유지된다
    await page.reload();
    await expect(page.locator('[data-testid="my-item"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="my-item"] .my-item-title')).toHaveText('비 오는 창가');
    // 다듬은 소리도 재생된다 (WAV Blob)
    await page.getByTestId('my-play').first().click();
    await expect(page.getByTestId('my-play').first()).toContainText('정지');
    await page.getByTestId('my-play').first().click();
  });

  test('백업 내려받기 → 우표첩 초기화 → 백업 불러오기 복원, 잘못된 파일 안내', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('today-cta').click();
    await page.getByTestId('skip-button').click();
    await page.getByTestId('next-button').click();
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');

    await page.goto('/#/settings');
    await page.getByTestId('theme-dark').check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('settings-backup-export').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^sound-postcards-backup-\d{8}\.json$/);
    const backupPath = await download.path();
    const backupText = readFileSync(backupPath as string, 'utf8');
    const backupJson = JSON.parse(backupText);
    expect(backupJson.format).toBe('sound-postcards-backup');
    expect(backupJson.version).toBe(1);
    expect(backupJson.collections.main.stampIds).toHaveLength(1);
    expect(backupJson.settings.theme).toBe('dark');

    // 백업 후 상태 바꾸기: 우표첩 초기화 + 밝은 테마
    await page.getByTestId('theme-light').check();
    await page.goto('/#/album');
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');
    await page.getByTestId('album-reset').click();
    await page.getByTestId('album-reset-confirm').click();
    await expect(page.getByTestId('album-progress')).toHaveText('0 / 30');

    await page.goto('/#/settings');
    // 잘못된 파일은 안내만 하고 아무것도 바꾸지 않는다
    await page.getByTestId('settings-backup-file').setInputFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{not a backup'),
    });
    await expect(page.locator('.toast')).toContainText('백업 파일을 읽지 못했어요');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // 올바른 백업 불러오기: 2차 확인 → 복원
    await page.getByTestId('settings-backup-file').setInputFiles(backupPath as string);
    const confirm = page.getByTestId('settings-backup-modal');
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText('백업 파일을 불러올까요?');
    await expect(confirm).toContainText('기본 우표 1개');
    await page.getByTestId('settings-backup-confirm').click();
    await expect(page.locator('.toast')).toContainText('백업을 불러왔어요');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.goto('/#/album');
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');
  });
});
