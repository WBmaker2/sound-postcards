export type Child = Node | string | number | null | undefined | false;
export type Attrs = Record<string, unknown>;

function setAttrs(node: Element, attrs: Attrs): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') {
      node.setAttribute('class', String(value));
    } else if (key === 'dataset' && typeof value === 'object' && value !== null) {
      Object.assign((node as HTMLElement).dataset, value as Record<string, string>);
    } else if (key === 'text') {
      node.textContent = String(value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    } else if (key === 'value') {
      (node as HTMLInputElement).value = String(value);
    } else if (key === 'checked') {
      (node as HTMLInputElement).checked = Boolean(value);
    } else if (value === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(value));
    }
  }
}

function appendChildren(node: Element, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child)));
  }
}

/** HTML 요소를 안전하게 만든다. 문자열 자식은 항상 textContent로 들어간다. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  setAttrs(node, attrs);
  appendChildren(node, children);
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** SVG 요소를 만든다. (자식은 문자열이면 textNode가 된다) */
export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  setAttrs(node, attrs);
  appendChildren(node, children);
  return node;
}

export function clearNode(node: Element): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function setStyleVar(node: HTMLElement, name: string, value: string): void {
  node.style.setProperty(name, value);
}

/** 자체 제작 인라인 SVG 아이콘 (외부 아이콘·폰트 없음) */
export function icon(name: IconName, size = 20, className = 'icon'): SVGSVGElement {
  const paths: Record<IconName, string> = {
    back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    gear: '<circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3.2v2.4M12 18.4v2.4M3.2 12h2.4M18.4 12h2.4M5.8 5.8l1.7 1.7M16.5 16.5l1.7 1.7M18.2 5.8l-1.7 1.7M7.5 16.5l-1.7 1.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    help: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.4 9.3a2.7 2.7 0 1 1 4.2 2.3c-.9.6-1.6 1.1-1.6 2.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.15" fill="currentColor"/>',
    speaker: '<path d="M4 9.5h3.4L12 5.6v12.8l-4.6-3.9H4z" fill="currentColor"/><path d="M15.4 8.6a4.8 4.8 0 0 1 0 6.8M17.9 6.1a8.3 8.3 0 0 1 0 11.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2.2" fill="currentColor"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    mic: '<rect x="9" y="3.5" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.8 11.2a6.2 6.2 0 0 0 12.4 0M12 17.4v3M8.6 20.4h6.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" fill="none" stroke="currentColor" stroke-width="2"/>',
    check: '<path d="M5 12.5l4.3 4.3L19 6.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    close: '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
    chevron: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
    arrow: '<path d="M5 12h13.5M12.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
    trash: '<path d="M5 7h14M9.5 7V4.8h5V7M7.2 7l.9 12.2h7.8L16.8 7M10.2 10.4v5.6M13.8 10.4v5.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    edit: '<path d="M4.5 19.5l1-4.2L15.8 5a2.1 2.1 0 0 1 3 3L8.5 18.3zM13.8 7l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    download: '<path d="M12 4v10.5M7.5 10.5L12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    globe: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3.6 12h16.8M12 3.4c2.6 2.6 3.8 5.4 3.8 8.6s-1.2 6-3.8 8.6c-2.6-2.6-3.8-5.4-3.8-8.6S9.4 6 12 3.4z" fill="none" stroke="currentColor" stroke-width="1.7"/>',
    history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.5M4.5 4.5v4h4M12 8v4.2l2.8 1.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    headphones: '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><rect x="3.5" y="13" width="4" height="6.2" rx="1.8" fill="currentColor"/><rect x="16.5" y="13" width="4" height="6.2" rx="1.8" fill="currentColor"/>',
    textMode: '<path d="M5 6h14M12 6v12M9 18h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    pause: '<rect x="6.5" y="5.5" width="4" height="13" rx="1.4" fill="currentColor"/><rect x="13.5" y="5.5" width="4" height="13" rx="1.4" fill="currentColor"/>',
    waves:
      '<path d="M2.5 8c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 4.4-2 6.6 0M2.5 12.5c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 4.4-2 6.6 0M2.5 17c2.2-2 4.4-2 6.6 0s4.4 2 6.6 0 4.4-2 6.6 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    leaf: '<path d="M5 19c0-8 4.5-13 14-14 1 9-4 14-11.5 14M5 19c2.5-4.5 5.5-7 9-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    city: '<path d="M4 20V9l5-3v14M9 20V4l6 3v13M15 20v-8l5 2v6M3 20h18M11.5 8.5h1M11.5 12h1M11.5 15.5h1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    music:
      '<path d="M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    calendar:
      '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v3.5M16 3v3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    card: '<rect x="4" y="5" width="16" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="1.5" fill="currentColor"/><path d="M5.5 17l4.5-4.5 3 3 2.2-2.2 3.3 3.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    print:
      '<path d="M7 8V4h10v4M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v6H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    trim:
      '<circle cx="6.5" cy="7" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="17" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.6 8.6L19 18M8.6 15.4L19 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    install:
      '<path d="M12 3.5v10M8 9.5l4 4 4-4M5 16.5v2.5h14v-2.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
    copy:
      '<rect x="8" y="8" width="11" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2"/>',
    search:
      '<circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 15l5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    clock:
      '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.2V12l3.2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    users:
      '<circle cx="9" cy="8.5" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.8 19c.4-3 2.5-4.8 5.2-4.8s4.8 1.8 5.2 4.8M16 6a2.8 2.8 0 0 1 0 5.5M17.3 14.5c1.7.5 2.7 1.9 3 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  };
  const svg = svgEl('svg', {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    class: className,
    'aria-hidden': 'true',
    focusable: 'false',
  });
  svg.innerHTML = paths[name];
  return svg;
}

export type IconName =
  | 'back'
  | 'gear'
  | 'help'
  | 'speaker'
  | 'stop'
  | 'play'
  | 'mic'
  | 'lock'
  | 'check'
  | 'close'
  | 'chevron'
  | 'arrow'
  | 'trash'
  | 'edit'
  | 'download'
  | 'globe'
  | 'history'
  | 'headphones'
  | 'textMode'
  | 'pause'
  | 'waves'
  | 'leaf'
  | 'city'
  | 'music'
  | 'calendar'
  | 'card'
  | 'print'
  | 'trim'
  | 'install'
  | 'copy'
  | 'search'
  | 'clock'
  | 'users';
