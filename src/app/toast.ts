export type ToastKind = 'info' | 'success' | 'error';

function getToastRoot(): HTMLElement | null {
  return document.getElementById('toast-root');
}

/** 화면 아래에 잠깐 나타났다 사라지는 알림. 스크린리더에는 #toast-root의 aria-live로 읽힌다. */
export function showToast(message: string, kind: ToastKind = 'info', durationMs = 3200): void {
  const root = getToastRoot();
  if (!root) return;
  while (root.children.length >= 1) root.firstElementChild?.remove();
  const toast = document.createElement('div');
  toast.className = `toast toast-${kind}`;
  toast.textContent = message;
  root.appendChild(toast);
  window.setTimeout(() => {
    toast.classList.add('toast-out');
    window.setTimeout(() => toast.remove(), 220);
  }, durationMs);
}
