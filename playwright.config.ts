import { defineConfig } from '@playwright/test';

/**
 * 프로젝트 E2E 설정. 실행: npm run test:e2e
 * 빌드 미리보기 서버(49322)를 띄워 서비스 워커·CSP·오프라인 동작을 실제 빌드로 검증한다.
 * 가짜 마이크 플래그로 MediaRecorder 녹음 흐름을 테스트한다.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:49322',
    viewport: { width: 1280, height: 900 },
    serviceWorkers: 'allow',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    permissions: ['microphone'],
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 49322 --strictPort',
    url: 'http://127.0.0.1:49322',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
