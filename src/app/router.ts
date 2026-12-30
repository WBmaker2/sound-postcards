export type RouteName =
  | 'home'
  | 'quiz'
  | 'result'
  | 'album'
  | 'my'
  | 'licenses'
  | 'settings'
  | 'teacher'
  | 'calendar'
  | 'classroom'
  | 'portfolio';

export interface Route {
  name: RouteName;
  params: URLSearchParams;
  raw: string;
}

const ROUTE_NAMES: RouteName[] = [
  'home',
  'quiz',
  'result',
  'album',
  'my',
  'licenses',
  'settings',
  'teacher',
  'calendar',
  'classroom',
  'portfolio',
];

export function parseHash(hash: string): Route {
  const raw = hash || '#/home';
  let path = raw.startsWith('#') ? raw.slice(1) : raw;
  let query = '';
  const queryIndex = path.indexOf('?');
  if (queryIndex >= 0) {
    query = path.slice(queryIndex + 1);
    path = path.slice(0, queryIndex);
  }
  path = path.replace(/^\/+/, '').replace(/\/+$/, '');
  const first = path.split('/')[0]?.toLowerCase() ?? '';
  const name = (ROUTE_NAMES as string[]).includes(first) ? (first as RouteName) : 'home';
  return { name, params: new URLSearchParams(query), raw };
}

/** 해시 라우트로 이동한다. 같은 주소면 강제로 다시 그리도록 hashchange를 발생시킨다. */
export function navigate(hash: string): void {
  const target = hash.startsWith('#') ? hash : `#${hash.startsWith('/') ? hash : `/${hash}`}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = target;
}

export function homeHref(): string {
  return '#/home';
}

export function routeHref(name: RouteName, params?: Record<string, string>): string {
  const base = `#/${name}`;
  if (!params) return base;
  const query = new URLSearchParams(params).toString();
  return query ? `${base}?${query}` : base;
}
