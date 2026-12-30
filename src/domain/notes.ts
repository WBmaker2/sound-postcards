export interface ListenNote {
  /** 들리는 요소 3가지 (각각 짧은 메모) */
  elements: [string, string, string];
  /** 떠오르는 장면 */
  scene: string;
  updatedAt: number;
}

export const NOTE_LIMITS = {
  element: 24,
  scene: 80,
} as const;

export type ListenNotesMap = Record<string, ListenNote>;

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return Array.from(value.trim()).slice(0, maxLength).join('');
}

export function emptyNote(): ListenNote {
  return { elements: ['', '', ''], scene: '', updatedAt: 0 };
}

/** 저장소에서 읽은 감상 노트를 안전한 형태로 정리한다. */
export function normalizeNote(raw: unknown): ListenNote {
  if (typeof raw !== 'object' || raw === null) return emptyNote();
  const source = raw as { elements?: unknown; scene?: unknown; updatedAt?: unknown };
  const rawElements = Array.isArray(source.elements) ? source.elements : [];
  const elements: [string, string, string] = [
    cleanText(rawElements[0], NOTE_LIMITS.element),
    cleanText(rawElements[1], NOTE_LIMITS.element),
    cleanText(rawElements[2], NOTE_LIMITS.element),
  ];
  return {
    elements,
    scene: cleanText(source.scene, NOTE_LIMITS.scene),
    updatedAt: typeof source.updatedAt === 'number' && Number.isFinite(source.updatedAt) ? source.updatedAt : 0,
  };
}

/** 손상된 노트 모음(JSON)을 안전하게 정리한다. 내용이 빈 노트는 버린다. */
export function normalizeNotesMap(raw: unknown): ListenNotesMap {
  const result: ListenNotesMap = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return result;
  for (const [stampId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!stampId || typeof value !== 'object' || value === null) continue;
    const note = normalizeNote(value);
    if (hasNoteContent(note)) result[stampId] = note;
  }
  return result;
}

export function hasNoteContent(note: ListenNote): boolean {
  return note.elements.some((text) => text.length > 0) || note.scene.length > 0;
}

/** 저장용 노트를 만든다 (앞뒤 공백 제거, 길이 제한, 갱신 시각 기록). */
export function buildNote(input: { elements?: unknown; scene?: unknown }, now: number = Date.now()): ListenNote {
  const normalized = normalizeNote({ elements: input.elements, scene: input.scene, updatedAt: now });
  return { ...normalized, updatedAt: now };
}
