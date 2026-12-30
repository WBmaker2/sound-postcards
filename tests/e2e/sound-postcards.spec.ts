import { readFileSync, statSync } from 'node:fs';
import { test, expect, type Download } from '@playwright/test';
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
    expect(saved).toEqual({ volume: 30, fontSize: 'lg', theme: 'dark', reducedMotion: true });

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
    expect(reset).toEqual({ volume: 70, fontSize: 'md', theme: 'light', reducedMotion: false });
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
