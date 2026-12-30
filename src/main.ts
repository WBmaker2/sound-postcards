import './styles/main.css';
import { closeAllModals } from './app/modal';
import { registerServiceWorker } from './app/offline';
import { parseHash } from './app/router';
import { store } from './app/store';
import type { View } from './app/view';
import { renderAlbumView } from './ui/album';
import { renderCalendarView } from './ui/calendar';
import { renderHomeView } from './ui/home';
import { renderLicensesView } from './ui/licenses';
import { renderMySoundsView } from './ui/my-sounds';
import { renderQuizView } from './ui/quiz-view';
import { renderResultView } from './ui/result';
import { renderSettingsView } from './ui/settings';
import { renderTeacherView } from './ui/teacher';

const foundMain = document.getElementById('main');
if (!foundMain) throw new Error('앱을 넣을 #main 요소를 찾지 못했어요.');
const mainRoot: HTMLElement = foundMain;

let currentView: View | null = null;
let renderSeq = 0;

function createView(route: ReturnType<typeof parseHash>): { view: View; title: string } {
  switch (route.name) {
    case 'quiz': {
      const today = route.params.get('mode') === 'today';
      return {
        view: renderQuizView(route.params),
        title: today ? '오늘의 소리 우표 · 10초 소리 우표' : '세계 소리 여행 · 10초 소리 우표',
      };
    }
    case 'result':
      return { view: renderResultView(), title: '여행 결과 · 10초 소리 우표' };
    case 'album':
      return { view: renderAlbumView(route.params), title: '우표첩 · 10초 소리 우표' };
    case 'my':
      return { view: renderMySoundsView(), title: '내 10초 소리 기록 · 10초 소리 우표' };
    case 'licenses':
      return { view: renderLicensesView(route.params), title: '라이선스·출처 · 10초 소리 우표' };
    case 'settings':
      return { view: renderSettingsView(), title: '설정 · 10초 소리 우표' };
    case 'teacher':
      return { view: renderTeacherView(), title: '교사용 수업 카드 · 10초 소리 우표' };
    case 'calendar':
      return { view: renderCalendarView(), title: '내 우표 달력 · 10초 소리 우표' };
    case 'home':
    default:
      return { view: renderHomeView(), title: '10초 소리 우표' };
  }
}

function renderRoute(): void {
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
    created = createView(route);
  } catch (error) {
    console.error('화면을 그리지 못했어요.', error);
    mainRoot.replaceChildren();
    const fallback = document.createElement('div');
    fallback.className = 'view';
    const box = document.createElement('section');
    box.className = 'empty-card';
    const h1 = document.createElement('h1');
    h1.textContent = '화면을 불러오지 못했어요';
    const p = document.createElement('p');
    p.textContent = '잠시 뒤 다시 시도하거나 홈으로 돌아가 주세요.';
    const a = document.createElement('a');
    a.className = 'btn btn-primary';
    a.href = '#/home';
    a.textContent = '홈으로';
    box.append(h1, p, a);
    fallback.appendChild(box);
    mainRoot.appendChild(fallback);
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

// 서비스 워커 등록을 화면보다 먼저 시작해, 첫 화면의 오프라인 저장 패널이 설치 완료를 기다릴 수 있게 한다.
void registerServiceWorker();
store.init();
setupSkipLink();
setupOfflineBanner();
window.addEventListener('hashchange', renderRoute);
renderRoute();
