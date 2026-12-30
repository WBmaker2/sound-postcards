import { test, expect, type Page } from '@playwright/test';

interface AuditIssue {
  kind: string;
  detail: string;
}

/** 화면에 보이는 컨트롤의 접근 가능한 이름·레이블·중복 ID·그림 설명·터치 크기를 점검한다. */
async function auditPage(page: Page): Promise<AuditIssue[]> {
  return page.evaluate(() => {
    const issues: Array<{ kind: string; detail: string }> = [];
    const isVisible = (el: Element): boolean => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && el.getClientRects().length > 0;
    };
    const labelledByText = (el: Element): string => {
      const id = el.getAttribute('aria-labelledby');
      if (!id) return '';
      return id
        .split(/\s+/)
        .map((part) => document.getElementById(part)?.textContent?.trim() ?? '')
        .join(' ')
        .trim();
    };

    // 1) 이름 없는 버튼·링크·라디오
    const controls = document.querySelectorAll('button, a[href], [role="radio"], [role="button"]');
    for (const el of controls) {
      if (!isVisible(el)) continue;
      const name =
        (el.getAttribute('aria-label') ?? '').trim() ||
        labelledByText(el) ||
        (el.textContent ?? '').trim() ||
        (el.getAttribute('title') ?? '').trim();
      if (!name) {
        issues.push({
          kind: 'unnamed-control',
          detail: `${el.tagName.toLowerCase()}.${el.className}`,
        });
      }
    }

    // 2) 레이블 없는 입력
    const fields = document.querySelectorAll(
      'input:not([type="hidden"]), select, textarea',
    );
    for (const el of fields) {
      if (!isVisible(el)) continue;
      const id = el.getAttribute('id');
      const hasLabel =
        (el.getAttribute('aria-label') ?? '').trim() ||
        labelledByText(el) ||
        (id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : null) ||
        el.closest('label');
      if (!hasLabel) {
        issues.push({
          kind: 'unlabeled-field',
          detail: `${el.tagName.toLowerCase()}#${id ?? ''}[name=${el.getAttribute('name') ?? ''}]`,
        });
      }
    }

    // 3) 중복 ID
    const idCounts = new Map<string, number>();
    for (const el of document.querySelectorAll('[id]')) {
      idCounts.set(el.id, (idCounts.get(el.id) ?? 0) + 1);
    }
    for (const [id, count] of idCounts) {
      if (count > 1) issues.push({ kind: 'duplicate-id', detail: `${id} ×${count}` });
    }

    // 4) 설명 없는 그림(SVG role=img, img)
    for (const el of document.querySelectorAll('svg[role="img"]')) {
      if (!isVisible(el)) continue;
      const name = (el.getAttribute('aria-label') ?? '').trim() || el.querySelector('title')?.textContent?.trim() || '';
      if (!name) issues.push({ kind: 'unlabeled-svg', detail: el.getAttribute('class') ?? 'svg' });
    }
    for (const el of document.querySelectorAll('img')) {
      if (!isVisible(el)) continue;
      if (!(el.getAttribute('alt') ?? '').trim()) issues.push({ kind: 'missing-alt', detail: el.getAttribute('src') ?? 'img' });
    }

    // 5) 작은 버튼(최소 48px 높이, 44px 너비)
    const tapTargets = document.querySelectorAll('button, a.btn, a.topbar-back');
    for (const el of tapTargets) {
      if (!isVisible(el)) continue;
      if (el.classList.contains('skip-link')) continue;
      // 등장 애니메이션(transform)에 영향받지 않는 레이아웃 크기로 잰다
      const element = el as HTMLElement;
      if (element.offsetHeight < 47.5 || element.offsetWidth < 44) {
        issues.push({
          kind: 'small-target',
          detail: `${el.tagName.toLowerCase()}.${el.className} ${element.offsetWidth}×${element.offsetHeight}`,
        });
      }
    }

    // 6) 라디오 그룹은 이름이 있어야 한다
    for (const group of document.querySelectorAll('[role="radiogroup"]')) {
      const name = (group.getAttribute('aria-label') ?? '').trim() || labelledByText(group);
      if (!name) issues.push({ kind: 'unnamed-radiogroup', detail: group.className });
    }

    return issues;
  });
}

async function expectNoIssues(page: Page, label: string): Promise<void> {
  const issues = await auditPage(page);
  expect(issues, `${label} 접근성 점검에서 문제가 발견됐어요: ${JSON.stringify(issues)}`).toEqual([]);
}

test.describe('접근성 자동 점검', () => {
  test('모든 화면과 모달에 이름 없는 컨트롤·레이블 없는 입력·중복 ID·설명 없는 그림이 없다', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('today-cta')).toBeVisible();
    await expectNoIssues(page, '홈');

    await page.getByTestId('open-help').click();
    await expect(page.getByTestId('help-modal')).toBeVisible();
    await expectNoIssues(page, '도움말 모달');
    await page.keyboard.press('Escape');

    await page.getByTestId('today-cta').click();
    await expect(page.getByTestId('explanation-card')).toHaveCount(0);
    await expectNoIssues(page, '듣기·추리');
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('explanation-card')).toBeVisible();
    await expectNoIssues(page, '해설 카드');
    await page.getByTestId('next-button').click();
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');
    await expectNoIssues(page, '우표첩');

    await page.locator('.stamp-slot.is-collected').first().click();
    await expect(page.getByTestId('stamp-detail-modal')).toBeVisible();
    await expectNoIssues(page, '우표 상세 모달');
    await page.keyboard.press('Escape');

    await page.getByTestId('album-reset').click();
    await expect(page.getByTestId('album-reset-modal')).toBeVisible();
    await expectNoIssues(page, '초기화 확인 모달');
    await page.keyboard.press('Escape');

    await page.goto('/#/my');
    await expect(page.getByTestId('record-start')).toBeVisible();
    await expectNoIssues(page, '내 10초 소리 기록');

    await page.goto('/#/licenses');
    await expect(page.getByTestId('license-row')).toHaveCount(30);
    await expectNoIssues(page, '라이선스·출처');

    await page.goto('/#/settings');
    await expect(page.getByTestId('volume-range')).toBeVisible();
    await expectNoIssues(page, '설정');
    await page.getByTestId('settings-updates').click();
    await expect(page.getByTestId('updates-modal')).toBeVisible();
    await expectNoIssues(page, '업데이트 내역 모달');
    await page.keyboard.press('Escape');

    await page.goto('/#/result');
    await expect(page.getByTestId('result-empty')).toBeVisible();
    await expectNoIssues(page, '빈 결과 화면');

    await page.goto('/#/teacher');
    await expect(page.getByTestId('worksheet')).toBeVisible();
    await expectNoIssues(page, '교사용 수업 카드');

    await page.goto('/#/classroom');
    await expect(page.getByTestId('classroom-timer-time')).toBeVisible();
    await expectNoIssues(page, '수업 모드');

    await page.goto('/#/portfolio');
    await expect(page.getByTestId('portfolio-empty')).toBeVisible();
    await expectNoIssues(page, '나의 소리 포트폴리오');

    await page.goto('/#/calendar');
    await expect(page.getByTestId('calendar-month')).toBeVisible();
    await expectNoIssues(page, '내 우표 달력');

    await page.goto('/#/album?pack=theme-forest-v1');
    await expect(page.getByTestId('album-progress')).toHaveText('0 / 12');
    await expectNoIssues(page, '테마 우표첩');

    await page.goto('/#/licenses?pack=theme-city-v1');
    await expect(page.getByTestId('license-row')).toHaveCount(12);
    await expectNoIssues(page, '테마 팩 라이선스');
  });

  test('영어 화면에서도 모든 화면과 모달에 접근성 문제가 없다', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'sound-postcards:v1:settings',
        JSON.stringify({ volume: 70, fontSize: 'md', theme: 'light', reducedMotion: false, language: 'en' }),
      );
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.hero-title')).toHaveText('Sound Postcards');
    await expectNoIssues(page, '영어 홈');

    await page.getByTestId('open-help').click();
    await expect(page.getByTestId('help-modal')).toBeVisible();
    await expectNoIssues(page, '영어 도움말 모달');
    await page.keyboard.press('Escape');

    await page.getByTestId('today-cta').click();
    await expect(page.getByTestId('quiz-question')).toHaveText('Which region is this sound from?');
    await expectNoIssues(page, '영어 듣기·추리');
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('explanation-card')).toBeVisible();
    await expectNoIssues(page, '영어 해설 카드');
    await page.getByTestId('next-button').click();
    await expect(page.getByTestId('album-progress')).toHaveText('1 / 30');
    await expectNoIssues(page, '영어 우표첩');

    await page.locator('.stamp-slot.is-collected').first().click();
    await expect(page.getByTestId('stamp-detail-modal')).toBeVisible();
    await expectNoIssues(page, '영어 우표 상세 모달');
    await page.keyboard.press('Escape');

    await page.getByTestId('album-reset').click();
    await expect(page.getByTestId('album-reset-modal')).toBeVisible();
    await expectNoIssues(page, '영어 초기화 확인 모달');
    await page.keyboard.press('Escape');

    await page.goto('/#/my');
    await expect(page.getByTestId('record-start')).toBeVisible();
    await expectNoIssues(page, '영어 내 10초 소리 기록');

    await page.goto('/#/licenses');
    await expect(page.getByTestId('license-row')).toHaveCount(30);
    await expectNoIssues(page, '영어 라이선스·출처');

    await page.goto('/#/settings');
    await expect(page.getByTestId('volume-range')).toBeVisible();
    await expectNoIssues(page, '영어 설정');
    await page.getByTestId('settings-updates').click();
    await expect(page.getByTestId('updates-modal')).toBeVisible();
    await expectNoIssues(page, '영어 업데이트 내역 모달');
    await page.keyboard.press('Escape');

    await page.goto('/#/result');
    await expect(page.getByTestId('result-empty')).toBeVisible();
    await expectNoIssues(page, '영어 빈 결과 화면');

    await page.goto('/#/teacher');
    await expect(page.getByTestId('worksheet')).toBeVisible();
    await expectNoIssues(page, '영어 교사용 수업 카드');

    await page.goto('/#/classroom');
    await expect(page.getByTestId('classroom-timer-time')).toBeVisible();
    await expectNoIssues(page, '영어 수업 모드');

    await page.goto('/#/portfolio');
    await expect(page.getByTestId('portfolio-empty')).toBeVisible();
    await expectNoIssues(page, '영어 포트폴리오');

    await page.goto('/#/calendar');
    await expect(page.getByTestId('calendar-month')).toBeVisible();
    await expectNoIssues(page, '영어 내 우표 달력');

    await page.goto('/#/album?pack=theme-forest-v1');
    await expect(page.getByTestId('album-progress')).toHaveText('0 / 12');
    await expectNoIssues(page, '영어 테마 우표첩');

    await page.goto('/#/licenses?pack=theme-city-v1');
    await expect(page.getByTestId('license-row')).toHaveCount(12);
    await expectNoIssues(page, '영어 테마 팩 라이선스');
  });

  test('모달은 포커스를 가두고, Esc로 닫으면 연 버튼으로 포커스를 돌려준다', async ({ page }) => {
    await page.goto('/');
    const opener = page.getByTestId('open-help');
    await opener.focus();
    await page.keyboard.press('Enter');
    const modal = page.getByTestId('help-modal');
    await expect(modal).toBeVisible();

    const focusInsideModal = () =>
      page.evaluate(() => {
        const dialog = document.querySelector('[role="dialog"]');
        return dialog ? dialog.contains(document.activeElement) : false;
      });

    expect(await focusInsideModal()).toBe(true);
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Tab');
      expect(await focusInsideModal(), `Tab ${i + 1}회 뒤 포커스가 모달 밖으로 나갔어요`).toBe(true);
    }
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await focusInsideModal()).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal')).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('핵심 위젯: 파형 그림 설명, 상태 알림, 라디오 그룹 이름, 잠긴 우표 텍스트', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('today-cta').click();

    const canvas = page.getByTestId('listen-canvas');
    await expect(canvas).toHaveAttribute('role', 'img');
    await expect(canvas).toHaveAttribute('aria-label', /^10초 파형/);
    await expect(page.getByTestId('listen-live')).toHaveAttribute('aria-live', 'polite');

    const group = page.getByRole('radiogroup');
    await expect(group).toHaveAttribute('aria-labelledby', 'quiz-question');
    await expect(page.getByRole('radio')).toHaveCount(4);
    const choiceTexts = await page.locator('.choice').allInnerTexts();
    for (const text of choiceTexts) {
      // 권역 이름과 무늬 이름이 글자로 함께 적혀 있다 (색에만 의존하지 않음)
      expect(text.replace(/\s+/g, ' ').trim().length).toBeGreaterThan(4);
    }

    // 힌트 패널은 접힌 상태에서는 숨겨지고 aria-expanded로 상태를 알린다
    const hintToggle = page.getByTestId('hint-toggle');
    await expect(hintToggle).toHaveAttribute('aria-expanded', 'false');
    await hintToggle.click();
    await expect(hintToggle).toHaveAttribute('aria-expanded', 'true');

    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('sample-badge').first()).toHaveText('예시 소리');
    await expect(page.getByTestId('sample-badge').first()).toBeVisible();

    await page.getByTestId('next-button').click();
    const locked = page.locator('.stamp-slot.is-locked').first();
    await expect(locked).toHaveAttribute('aria-label', /아직 모으지 않은 우표/);
    await expect(locked).toContainText('아직 모으지 않은 우표');

    await page.goto('/#/my');
    await expect(page.getByTestId('record-live')).toHaveAttribute('aria-live', 'polite');
    await expect(page.getByTestId('record-start')).toContainText('녹음 시작');
    await expect(page.getByTestId('my-privacy-note')).toContainText('이 기기에만 저장돼요');

    await page.goto('/#/settings');
    await expect(page.getByTestId('settings-offline-button')).toBeVisible();
  });
});
