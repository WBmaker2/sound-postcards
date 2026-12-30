import { stopClip } from '../audio/player';
import { confirmModal } from '../app/modal';
import { navigate } from '../app/router';
import {
  advanceSession,
  beginSession,
  clearCurrentSession,
  currentStep,
  getCurrentSession,
  markStepExplained,
  setCurrentSession,
  type QuizMode,
  type QuizSession,
  type StepState,
} from '../app/session';
import { store } from '../app/store';
import { showToast } from '../app/toast';
import type { View } from '../app/view';
import { stampsPack } from '../data/stamps-pack';
import { getPackById, MAIN_PACK_ID } from '../data/theme-packs';
import { checkGuess } from '../domain/quiz';
import { getRegion } from '../domain/regions';
import type { RegionId, StampPack } from '../domain/types';
import { el, icon } from './dom';
import { createExplanationCard } from './explanation-card';
import { formatKoreanDate } from './home';
import { createListenCard } from './listen-card';
import { regionBadge, regionSwatch } from './region-ui';

function koreanDateFromString(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  return formatKoreanDate(new Date(year, month - 1, day));
}

interface BuiltPhase {
  element: HTMLElement;
  destroy: () => void;
}

export function renderQuizView(params: URLSearchParams): View {
  const mode: QuizMode = params.get('mode') === 'today' ? 'today' : 'trip';
  const requestedPack = getPackById(params.get('pack'));
  // 오늘의 우표는 언제나 기본(세계) 팩에서 고른다. 테마 팩은 여행 모드에서만 쓴다.
  const pack: StampPack = mode === 'today' ? stampsPack : requestedPack;
  let session: QuizSession;
  if (mode === 'trip') {
    const existing = getCurrentSession();
    if (
      existing &&
      existing.mode === 'trip' &&
      existing.packId === pack.packId &&
      !existing.finished &&
      existing.index < existing.steps.length
    ) {
      session = existing;
    } else {
      session = beginSession('trip', pack, store.collectionFor(pack.packId));
      setCurrentSession(session);
    }
  } else {
    session = beginSession('today', stampsPack, store.collectionFor(MAIN_PACK_ID));
    setCurrentSession(session);
  }

  const root = el('div', { class: 'view view-quiz' });
  const container = el('div', { class: 'container quiz-container' });
  root.appendChild(container);

  let stepCleanup: (() => void) | null = null;
  let destroyed = false;

  function cleanupStep(): void {
    if (stepCleanup) {
      const fn = stepCleanup;
      stepCleanup = null;
      fn();
    }
    stopClip();
  }

  function header(): HTMLElement {
    const isToday = session.mode === 'today';
    const tripName = pack.packId === MAIN_PACK_ID ? '세계 소리 여행' : pack.title;
    const titleText = isToday
      ? `오늘의 소리 우표 · ${koreanDateFromString(session.dateStr)}`
      : `${tripName} · ${session.index + 1} / ${session.steps.length}`;
    const backButton = el(
      'button',
      { type: 'button', class: 'topbar-back', 'data-testid': 'quiz-back', onclick: () => void handleBack() },
      icon('back', 20),
      el('span', {}, '홈'),
    );
    const dots = isToday
      ? null
      : el(
          'div',
          { class: 'trip-dots', 'aria-hidden': 'true' },
          ...session.steps.map((_, i) =>
            el('span', {
              class: `trip-dot${i < session.index ? ' is-done' : i === session.index ? ' is-current' : ''}`,
            }),
          ),
        );
    const right = isToday
      ? el('span', { class: 'topbar-note' }, '하루에 한 장')
      : el(
          'button',
          { type: 'button', class: 'btn btn-ghost btn-small', 'data-testid': 'quit-trip', onclick: () => void handleQuit() },
          '그만두기',
        );
    return el(
      'header',
      { class: 'topbar' },
      backButton,
      el(
        'div',
        { class: 'topbar-title-wrap' },
        el('h1', { class: 'topbar-title', 'data-testid': 'quiz-title' }, titleText),
        dots,
      ),
      right,
    );
  }

  async function handleQuit(): Promise<void> {
    if (session.mode === 'today') {
      cleanupStep();
      clearCurrentSession();
      navigate('#/home');
      return;
    }
    const quit = await confirmModal({
      title: '여행을 그만둘까요?',
      body: '지금까지 해설을 본 우표는 우표첩에 남아요. 정확히 찾은 수는 저장하지 않아요.',
      confirmLabel: '그만두기',
      cancelLabel: '계속 듣기',
      testId: 'quit',
    });
    if (quit) {
      cleanupStep();
      clearCurrentSession();
      navigate('#/home');
    }
  }

  async function handleBack(): Promise<void> {
    if (session.mode === 'today') {
      cleanupStep();
      clearCurrentSession();
      navigate('#/home');
      return;
    }
    await handleQuit();
  }

  function selectRegion(step: StepState, regionId: RegionId): void {
    if (step.phase !== 'quiz') return;
    const correct = checkGuess(step.stamp, regionId);
    stopClip();
    const isNew = store.addStampToPack(pack.packId, step.stamp.id);
    markStepExplained(session, step, {
      selected: regionId,
      answered: true,
      correct,
      collectedNew: isNew,
      alreadyOwnedBefore: !isNew,
    });
    renderStep('banner');
    window.scrollTo(0, 0);
  }

  function skipQuestion(step: StepState): void {
    if (step.phase !== 'quiz') return;
    stopClip();
    const isNew = store.addStampToPack(pack.packId, step.stamp.id);
    markStepExplained(session, step, {
      selected: null,
      answered: false,
      correct: false,
      collectedNew: isNew,
      alreadyOwnedBefore: !isNew,
    });
    renderStep('banner');
    window.scrollTo(0, 0);
  }

  function handleNext(): void {
    const total = store.totalCollectedInPack(pack);
    showToast(`우표첩에 붙였어요! (${total} / ${pack.stamps.length})`, 'success', 2400);
    if (session.mode === 'trip') {
      const { finished } = advanceSession(session);
      if (finished) {
        navigate('#/result');
      } else {
        renderStep('question');
        window.scrollTo(0, 0);
      }
    } else {
      clearCurrentSession();
      navigate('#/album');
    }
  }

  function buildQuizPhase(step: StepState): BuiltPhase {
    const listen = createListenCard({
      stamp: step.stamp,
      mode: 'limited',
      remaining: step.remainingPlays,
      testIdPrefix: 'listen',
      onPlayStarted: (remaining) => {
        step.remainingPlays = remaining;
      },
    });

    const hintId = `hint-panel-${session.index}`;
    const hintPanel = el(
      'div',
      {
        class: 'hint-panel',
        id: hintId,
        'data-testid': 'hint-panel',
        tabindex: '-1',
        hidden: !step.hintOpen,
      },
      el('p', { class: 'hint-label' }, '듣기 전 감각 힌트'),
      el('p', { class: 'hint-text' }, step.stamp.hint),
    );
    const hintToggleLabel = el('span', {}, step.hintOpen ? '힌트 접기' : '힌트 보기');
    const hintToggle = el(
      'button',
      {
        type: 'button',
        class: 'hint-toggle',
        'aria-expanded': String(step.hintOpen),
        'aria-controls': hintId,
        'data-testid': 'hint-toggle',
      },
      hintToggleLabel,
      icon('chevron', 18, 'icon hint-chevron'),
    );
    const syncHint = () => {
      hintPanel.hidden = !step.hintOpen;
      hintToggle.setAttribute('aria-expanded', String(step.hintOpen));
      hintToggleLabel.textContent = step.hintOpen ? '힌트 접기' : '힌트 보기';
    };
    hintToggle.addEventListener('click', () => {
      step.hintOpen = !step.hintOpen;
      syncHint();
    });

    const textModeNote = el(
      'p',
      { class: 'text-mode-note', 'data-testid': 'text-mode-note', hidden: !step.textMode },
      '소리 없이도 괜찮아요. 위의 힌트를 보고 권역을 고르거나, ‘건너뛰고 해설 보기’로 넘어가도 우표가 붙어요.',
    );
    const textModeButton = el(
      'button',
      {
        type: 'button',
        class: 'btn btn-secondary btn-small text-mode-btn',
        'data-testid': 'text-mode-button',
        onclick: () => {
          step.textMode = true;
          step.hintOpen = true;
          syncHint();
          textModeButton.hidden = true;
          textModeNote.hidden = false;
          hintPanel.focus({ preventScroll: false });
        },
      },
      icon('textMode', 18),
      el('span', {}, '소리를 못 들어요 · 힌트로 계속'),
    );
    if (step.textMode) textModeButton.hidden = true;

    const hintArea = el(
      'div',
      { class: 'hint-area' },
      el('div', { class: 'hint-controls' }, hintToggle, textModeButton),
      hintPanel,
      textModeNote,
    );

    const questionId = 'quiz-question';
    const choiceButtons: HTMLButtonElement[] = [];
    const choicesWrap = el('div', {
      class: 'choices',
      role: 'radiogroup',
      'aria-labelledby': questionId,
      'data-testid': 'choices',
    });
    for (const choice of step.choices) {
      const region = getRegion(choice.id);
      const button = el(
        'button',
        {
          type: 'button',
          class: 'choice',
          role: 'radio',
          'aria-checked': 'false',
          'data-testid': `choice-${choice.id}`,
          dataset: { region: region.id, pattern: region.pattern },
          onclick: () => selectRegion(step, choice.id),
        },
        el(
          'span',
          { class: 'choice-top' },
          regionSwatch(region.id, 'choice-swatch'),
          el('span', { class: 'choice-label' }, choice.label),
        ),
        el('span', { class: 'choice-pattern' }, region.patternLabel),
      );
      choiceButtons.push(button);
      choicesWrap.appendChild(button);
    }
    choicesWrap.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement | null;
      const index = target ? choiceButtons.indexOf(target as HTMLButtonElement) : -1;
      if (index === -1) return;
      const count = choiceButtons.length;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        choiceButtons[(index + 1) % count].focus();
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        choiceButtons[(index - 1 + count) % count].focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        choiceButtons[0].focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        choiceButtons[count - 1].focus();
      }
    });

    const questionBlock = el(
      'section',
      { class: 'question-block', 'aria-labelledby': questionId },
      el(
        'h2',
        { class: 'quiz-question', id: questionId, tabindex: '-1', 'data-testid': 'quiz-question' },
        '이 소리는 어느 권역의 소리일까요?',
      ),
      el('p', { class: 'question-sub' }, '권역은 색·무늬·이름으로 구분해요. 헷갈려도 괜찮아요.'),
      choicesWrap,
      el(
        'div',
        { class: 'question-foot' },
        el(
          'button',
          {
            type: 'button',
            class: 'link-btn',
            'data-testid': 'skip-button',
            onclick: () => skipQuestion(step),
          },
          '건너뛰고 해설 보기',
        ),
        el('span', { class: 'question-foot-note' }, '정답을 못 맞혀도 해설을 보면 우표가 붙어요'),
      ),
    );

    const element = el(
      'div',
      { class: 'quiz-phase' },
      el(
        'p',
        { class: 'stage-kicker' },
        session.mode === 'today' ? '오늘의 문제 · 소리를 들어 보세요' : `문제 ${session.index + 1} · 소리를 들어 보세요`,
      ),
      listen.element,
      hintArea,
      questionBlock,
    );

    return {
      element,
      destroy: () => {
        listen.destroy();
      },
    };
  }

  function buildExplainPhase(step: StepState): BuiltPhase {
    const stamp = step.stamp;
    const correctRegion = getRegion(stamp.region);

    let variant: 'correct' | 'wrong' | 'skipped' = 'skipped';
    let mainText: string;
    let subText: string | null = null;
    if (step.answered && step.correct) {
      variant = 'correct';
      mainText = '정확히 찾았어요!';
    } else if (step.answered) {
      variant = 'wrong';
      mainText = `아쉽지만 이 소리의 고향은 ${correctRegion.label}이에요.`;
      subText = '괜찮아요. 해설을 읽고 우표를 붙이면 돼요.';
    } else {
      variant = 'skipped';
      mainText = `정답은 ${correctRegion.label}이에요.`;
      subText = '건너뛰어도 우표는 우표첩에 붙어요. 해설을 천천히 읽어 보세요.';
    }

    const subLine =
      variant === 'correct'
        ? el('p', { class: 'result-sub' }, '이 소리의 고향은 ', regionBadge(stamp.region), '이에요.')
        : el('p', { class: 'result-sub' }, subText ?? '');
    const banner = el(
      'div',
      {
        class: `result-banner result-${variant}`,
        role: 'status',
        tabindex: '-1',
        'data-result-banner': '',
        'data-result': variant,
        'data-testid': 'result-banner',
      },
      el(
        'span',
        { class: 'result-icon', 'aria-hidden': 'true' },
        icon(variant === 'correct' ? 'check' : variant === 'wrong' ? 'globe' : 'textMode', 22),
      ),
      el(
        'div',
        { class: 'result-text' },
        el('p', { class: 'result-main' }, mainText),
        subLine,
      ),
    );

    const total = store.totalCollectedInPack(pack);
    const collectedNote = step.collectedNew
      ? `우표첩에 새로 붙였어요. (${total} / ${pack.stamps.length})`
      : `이미 우표첩에 있던 우표예요. (${total} / ${pack.stamps.length})`;

    const isTrip = session.mode === 'trip';
    const isLast = session.index >= session.steps.length - 1;
    const nextLabel = isTrip
      ? isLast
        ? '우표첩에 붙이기 → 결과 보기'
        : '우표첩에 붙이기 → 다음 우표'
      : '우표첩에 붙이기 → 우표첩 보기';

    const card = createExplanationCard({
      stamp,
      banner,
      collectedNote,
      nextAction: {
        label: nextLabel,
        onClick: handleNext,
        testId: 'next-button',
        pulse: true,
      },
      replayTestIdPrefix: 'replay',
    });

    return {
      element: card.element,
      destroy: () => card.destroy(),
    };
  }

  function renderStep(focusTarget: 'banner' | 'question' | 'none' = 'none'): void {
    if (destroyed) return;
    cleanupStep();
    const step = currentStep(session);
    container.replaceChildren();
    container.appendChild(header());
    const stage = el('div', { class: 'quiz-stage' });
    container.appendChild(stage);
    const built = step.phase === 'quiz' ? buildQuizPhase(step) : buildExplainPhase(step);
    stage.appendChild(built.element);
    stepCleanup = built.destroy;

    if (focusTarget === 'banner') {
      stage.querySelector<HTMLElement>('[data-result-banner]')?.focus({ preventScroll: true });
    } else if (focusTarget === 'question') {
      stage.querySelector<HTMLElement>('#quiz-question')?.focus({ preventScroll: true });
    }
  }

  renderStep('none');

  return {
    el: root,
    cleanup() {
      destroyed = true;
      cleanupStep();
    },
  };
}
