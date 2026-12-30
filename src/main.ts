import './styles/main.css';
import { initInstallPrompt } from './app/install';
import { closeAllModals } from './app/modal';
import { registerServiceWorker } from './app/offline';
import { parseHash } from './app/router';
import { store } from './app/store';
import type { View } from './app/view';
import { t } from './i18n';
import { el } from './ui/dom';
import { renderHomeView } from './ui/home';

const foundMain = document.getElementById('main');
if (!foundMain) throw new Error('앱을 넣을 #main 요소를 찾지 못했어요.');
const mainRoot: HTMLElement = foundMain;

let currentView: View | null = null;
let renderSeq = 0;

type Route = ReturnType<typeof parseHash>;

/**
 * 경로별 화면은 첫 방문 때 동적 import로 불러온다(코드 분할).
 * 첫 화면(홈)만 바로 포함하고 나머지는 필요할 때만 받아 첫 전송량을 줄인다.
 * 서비스 워커가 모든 조각을 미리 저장하므로 오프라인에서도 그대로 열린다.
 */
async function createView(route: Route): Promise<{ view: View; title: string }> {
  switch (route.name) {
    case 'quiz': {
      const { renderQuizView } = await import('./ui/quiz-view');
      const today = route.params.get('mode') === 'today';
      return {
        view: renderQuizView(route.params),
        title: today ? t('titles.quizToday') : t('titles.quizTrip'),
      };
    }
    case 'result': {
      const { renderResultView } = await import('./ui/result');
      return { view: renderResultView(), title: t('titles.result') };
    }
    case 'album': {
      const { renderAlbumView } = await import('./ui/album');
      return { view: renderAlbumView(route.params), title: t('titles.album') };
    }
    case 'my': {
      const { renderMySoundsView } = await import('./ui/my-sounds');
      return { view: renderMySoundsView(), title: t('titles.my') };
    }
    case 'licenses': {
      const { renderLicensesView } = await import('./ui/licenses');
      return { view: renderLicensesView(route.params), title: t('titles.licenses') };
    }
    case 'settings': {
      const { renderSettingsView } = await import('./ui/settings');
      return { view: renderSettingsView(), title: t('titles.settings') };
    }
    case 'teacher': {
      const { renderTeacherView } = await import('./ui/teacher');
      return { view: renderTeacherView(), title: t('titles.teacher') };
    }
    case 'calendar': {
      const { renderCalendarView } = await import('./ui/calendar');
      return { view: renderCalendarView(), title: t('titles.calendar') };
    }
    case 'classroom': {
      const { renderClassroomView } = await import('./ui/classroom');
      return { view: renderClassroomView(), title: t('titles.classroom') };
    }
    case 'portfolio': {
      const { renderPortfolioView } = await import('./ui/portfolio');
      return { view: renderPortfolioView(), title: t('titles.portfolio') };
    }
    case 'home':
    default:
      return { view: renderHomeView(), title: t('titles.home') };
  }
}

function showFallback(): void {
  mainRoot.replaceChildren();
  const fallback = document.createElement('div');
  fallback.className = 'view';
  const box = document.createElement('section');
  box.className = 'empty-card';
  const h1 = document.createElement('h1');
  h1.textContent = t('error.title');
  const p = document.createElement('p');
  p.textContent = t('error.body');
  const a = document.createElement('a');
  a.className = 'btn btn-primary';
  a.href = '#/home';
  a.textContent = t('error.home');
  box.append(h1, p, a);
  fallback.appendChild(box);
  mainRoot.appendChild(fallback);
}

async function renderRoute(): Promise<void> {
  const seq = ++renderSeq;
  closeAllModals();
  if (currentView?.cleanup) {
    try {
      currentView.cleanup();
    } catch (error) {
      console.warn('화면을 정리하다 문제가 생겼어요.', error);
    }
  }
  currentView = null;

  const route = parseHash(window.location.hash);
  let created: { view: View; title: string };
  try {
    created = await createView(route);
  } catch (error) {
    console.error('화면을 그리지 못했어요.', error);
    if (seq === renderSeq) showFallback();
    return;
  }

  if (seq !== renderSeq) {
    created.view.cleanup?.();
    return;
  }

  document.title = created.title;
  mainRoot.replaceChildren(created.view.el);
  currentView = created.view;
  window.scrollTo(0, 0);
  mainRoot.focus({ preventScroll: true });
}

function setupOfflineBanner(): void {
  const banner = document.getElementById('offline-banner');
  if (!banner) return;
  const update = () => {
    banner.hidden = navigator.onLine !== false;
  };
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}

function setupSkipLink(): void {
  const skipLink = document.querySelector<HTMLAnchorElement>('.skip-link');
  if (!skipLink) return;
  // 해시 라우터를 쓰므로 href="#main" 이동이 홈으로 바뀌지 않게 직접 포커스만 옮긴다.
  skipLink.addEventListener('click', (event) => {
    event.preventDefault();
    mainRoot.focus({ preventScroll: true });
    mainRoot.scrollIntoView({ block: 'start' });
  });
}

/** 새 서비스 워커가 활성화되어 새 버전을 쓸 수 있을 때 화면 아래에 안내 배너를 띄운다. */
function showUpdateBanner(): void {
  if (document.getElementById('update-banner')) return;
  const banner = el(
    'div',
    { id: 'update-banner', class: 'update-banner', role: 'status', 'data-testid': 'update-banner' },
    el('span', { class: 'update-banner-text' }, t('update.ready')),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-primary btn-small',
        'data-testid': 'update-reload',
        onclick: () => window.location.reload(),
      },
      t('update.reload'),
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn-ghost btn-small',
        'data-testid': 'update-dismiss',
        onclick: () => banner.remove(),
      },
      t('update.dismiss'),
    ),
  );
  document.body.appendChild(banner);
}

// 서비스 워커 등록을 화면보다 먼저 시작해, 첫 화면의 오프라인 저장 패널이 설치 완료를 기다릴 수 있게 한다.
initInstallPrompt();
void registerServiceWorker(showUpdateBanner);
store.init();
setupSkipLink();
setupOfflineBanner();
window.addEventListener('hashchange', () => {
  void renderRoute();
});
void renderRoute();
