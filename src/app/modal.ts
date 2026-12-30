import { t } from '../i18n';

export type ModalActionKind = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface ModalAction {
  label: string;
  kind?: ModalActionKind;
  onClick?: (close: () => void) => void;
  testId?: string;
  autofocus?: boolean;
  pulse?: boolean;
}

export interface ModalOptions {
  title: string;
  body: Node | string;
  actions?: ModalAction[];
  size?: 'sm' | 'md' | 'lg';
  onClose?: () => void;
  dismissible?: boolean;
  testId?: string;
  hideClose?: boolean;
}

interface ModalEntry {
  overlay: HTMLElement;
  dialog: HTMLElement;
  previousFocus: Element | null;
  onClose?: () => void;
  dismissible: boolean;
}

const stack: ModalEntry[] = [];
let modalSeq = 0;
let keyHandlerInstalled = false;

function focusableIn(container: HTMLElement): HTMLElement[] {
  const selector =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((node) => {
    if (node.hasAttribute('hidden')) return false;
    if (node.getAttribute('aria-hidden') === 'true') return false;
    if (node.closest('[hidden]')) return false;
    return node.getClientRects().length > 0;
  });
}

function closeEntry(entry: ModalEntry): void {
  const index = stack.indexOf(entry);
  if (index === -1) return;
  stack.splice(index, 1);
  entry.overlay.remove();
  if (stack.length === 0) document.body.classList.remove('modal-open');
  const previous = entry.previousFocus;
  if (previous instanceof HTMLElement && document.contains(previous)) {
    previous.focus({ preventScroll: true });
  }
  entry.onClose?.();
}

function closeTop(): void {
  const top = stack[stack.length - 1];
  if (top) closeEntry(top);
}

function installKeyHandler(): void {
  if (keyHandlerInstalled) return;
  keyHandlerInstalled = true;
  document.addEventListener('keydown', (event) => {
    const top = stack[stack.length - 1];
    if (!top) return;
    if (event.key === 'Escape') {
      if (top.dismissible) {
        event.preventDefault();
        closeTop();
      }
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = focusableIn(top.dialog);
    if (focusable.length === 0) {
      event.preventDefault();
      top.dialog.focus({ preventScroll: true });
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    const inside = active instanceof Node && top.dialog.contains(active);
    if (!inside) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

/**
 * 접근 가능한 모달을 연다: role="dialog" aria-modal, 포커스 트랩, Esc/배경 클릭으로 닫기,
 * 닫을 때 이전에 포커스가 있던 곳으로 되돌리기.
 */
export function openModal(options: ModalOptions): { close: () => void; dialog: HTMLElement } {
  installKeyHandler();
  const id = `modal-title-${++modalSeq}`;
  const dismissible = options.dismissible !== false;

  const overlay = document.createElement('div');
  overlay.className = 'modal-backdrop';

  const dialog = document.createElement('div');
  dialog.className = `modal modal-${options.size ?? 'md'}`;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', id);
  dialog.setAttribute('tabindex', '-1');
  if (options.testId) dialog.setAttribute('data-testid', options.testId);

  const header = document.createElement('div');
  header.className = 'modal-header';
  const heading = document.createElement('h2');
  heading.id = id;
  heading.className = 'modal-title';
  heading.textContent = options.title;
  header.appendChild(heading);

  // 기본으로 닫기(×) 버튼을 보여 주고, 명시적으로 숨길 때만 감춘다.
  if (options.hideClose !== true) {
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'icon-btn modal-close';
    closeButton.setAttribute('aria-label', t('common.close'));
    closeButton.innerHTML =
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    closeButton.addEventListener('click', () => closeEntry(entry));
    header.appendChild(closeButton);
  }

  const body = document.createElement('div');
  body.className = 'modal-body';
  if (typeof options.body === 'string') {
    const paragraph = document.createElement('p');
    paragraph.textContent = options.body;
    body.appendChild(paragraph);
  } else {
    body.appendChild(options.body);
  }

  dialog.appendChild(header);
  dialog.appendChild(body);

  let entry: ModalEntry;

  if (options.actions && options.actions.length > 0) {
    const footer = document.createElement('div');
    footer.className = 'modal-actions';
    for (const action of options.actions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `btn btn-${action.kind ?? 'secondary'} modal-action`;
      if (action.pulse) button.classList.add('btn-pulse');
      button.textContent = action.label;
      if (action.testId) button.setAttribute('data-testid', action.testId);
      if (action.autofocus) button.setAttribute('data-autofocus', '');
      button.addEventListener('click', () => {
        if (action.onClick) action.onClick(() => closeEntry(entry));
        else closeEntry(entry);
      });
      footer.appendChild(button);
    }
    dialog.appendChild(footer);
  }

  overlay.appendChild(dialog);
  overlay.addEventListener('mousedown', (event) => {
    if (dismissible && event.target === overlay) closeEntry(entry);
  });

  const previousFocus = document.activeElement;
  entry = {
    overlay,
    dialog,
    previousFocus: previousFocus instanceof HTMLElement ? previousFocus : null,
    onClose: options.onClose,
    dismissible,
  };
  stack.push(entry);
  document.body.classList.add('modal-open');
  document.body.appendChild(overlay);

  // 포커스: data-autofocus → 첫 입력 요소 → 첫 포커스 가능 요소 → 다이얼로그
  const preferred = dialog.querySelector<HTMLElement>('[data-autofocus]');
  const focusable = focusableIn(dialog);
  const target = preferred ?? focusable[0] ?? dialog;
  target.focus({ preventScroll: true });

  return { close: () => closeEntry(entry), dialog };
}

export interface ConfirmOptions {
  title: string;
  body: string | Node;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  testId?: string;
  modalTestId?: string;
  onConfirm?: () => void | Promise<void>;
}

/** 2차 확인 모달. 확인을 누르면 true, 취소·Esc·배경 클릭이면 false로 끝난다. */
export function confirmModal(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const prefix = options.testId ?? 'confirm';
    openModal({
      title: options.title,
      body: options.body,
      size: 'sm',
      testId: options.modalTestId ?? `${prefix}-modal`,
      onClose: () => finish(false),
      actions: [
        {
          label: options.cancelLabel ?? t('common.cancel'),
          kind: 'secondary',
          testId: `${prefix}-cancel`,
          autofocus: true,
          onClick: (close) => {
            finish(false);
            close();
          },
        },
        {
          label: options.confirmLabel,
          kind: options.danger ? 'danger' : 'primary',
          testId: `${prefix}-confirm`,
          onClick: (close) => {
            finish(true);
            close();
            void options.onConfirm?.();
          },
        },
      ],
    });
  });
}

/** 열려 있는 모달이 있는지 (라우트 이동 시 정리용) */
export function hasOpenModal(): boolean {
  return stack.length > 0;
}

export function closeAllModals(): void {
  while (stack.length > 0) closeTop();
}
