import { normalizeCollection } from './collection';
import { MY_SOUND_LIMITS, MY_SOUND_TAGS, cleanMySoundDraft, validateMySoundDraft } from './my-sounds';
import { normalizeNotesMap, type ListenNotesMap } from './notes';
import { normalizeSettings } from './settings';
import type { Collection, MySoundRecord, Settings } from './types';

export const BACKUP_FORMAT = 'sound-postcards-backup';
export const BACKUP_VERSION = 1;
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

export interface BackupCollections {
  main: Collection;
  themes: Record<string, Collection>;
}

export interface BackupData {
  settings: Settings;
  collections: BackupCollections;
  notes: ListenNotesMap;
  mySounds: MySoundRecord[];
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  settings: Settings;
  collections: BackupCollections;
  notes: ListenNotesMap;
  mySounds: Array<{
    id: string;
    title: string;
    description: string;
    tags: string[];
    placeNote: string;
    durationSec: number;
    mime: string;
    sizeBytes: number;
    createdAt: number;
    audioBase64: string;
  }>;
}

export type BackupParseResult = { ok: true; data: BackupData } | { ok: false; error: 'invalid' };

/** Blob을 Base64 문자열로 바꾼다 (브라우저·테스트 환경 공통, 큰 파일도 청크로 처리). */
export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Base64 문자열을 Uint8Array로 되돌린다. 형식이 잘못되면 null. */
export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> | null {
  if (typeof base64 !== 'string' || base64.length === 0 || base64.length % 4 !== 0) return null;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) return null;
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** 앱 데이터를 백업 파일 객체로 만든다. */
export async function createBackupFile(data: BackupData, now: number = Date.now()): Promise<BackupFile> {
  const mySounds: BackupFile['mySounds'] = [];
  for (const record of data.mySounds) {
    mySounds.push({
      ...toBackupMeta(record),
      audioBase64: await blobToBase64(record.blob),
    });
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    settings: data.settings,
    collections: data.collections,
    notes: data.notes,
    mySounds,
  };
}

function toBackupMeta(record: MySoundRecord): Omit<BackupFile['mySounds'][number], 'audioBase64'> {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    tags: [...record.tags],
    placeNote: record.placeNote,
    durationSec: record.durationSec,
    mime: record.mime,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
  };
}

export async function serializeBackup(data: BackupData, now: number = Date.now()): Promise<string> {
  const file = await createBackupFile(data, now);
  return JSON.stringify(file, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function textWithin(value: unknown, max: number, required = false): string | null {
  if (typeof value !== 'string') return required ? null : '';
  const trimmed = value.trim();
  if (Array.from(trimmed).length > max) return null;
  if (required && trimmed.length === 0) return null;
  return trimmed;
}

/**
 * 백업 JSON 문자열을 검사해 안전한 데이터로 바꾼다.
 * 잘못된 부분이 하나라도 있으면 아무것도 돌려주지 않는다(ok:false).
 * validMainIds/validThemeIds로 지금 앱에 없는 우표 ID는 걸러 낸다.
 */
export async function parseBackup(
  text: string,
  valid: { mainIds: string[]; themeIds: Record<string, string[]> },
): Promise<BackupParseResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'invalid' };
  }
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT || raw.version !== BACKUP_VERSION) {
    return { ok: false, error: 'invalid' };
  }
  if (typeof raw.exportedAt !== 'string' || Number.isNaN(Date.parse(raw.exportedAt))) {
    return { ok: false, error: 'invalid' };
  }

  const settings = normalizeSettings(raw.settings);
  const main = normalizeCollection(isRecord(raw.collections) ? raw.collections.main : null, valid.mainIds);
  const themes: Record<string, Collection> = {};
  const themesRaw = isRecord(raw.collections) && isRecord(raw.collections.themes) ? raw.collections.themes : {};
  for (const [packId, ids] of Object.entries(valid.themeIds)) {
    themes[packId] = normalizeCollection(themesRaw[packId], ids);
  }

  const allValidIds = new Set<string>([...valid.mainIds, ...Object.values(valid.themeIds).flat()]);
  const rawNotes = normalizeNotesMap(raw.notes);
  const notes: ListenNotesMap = {};
  for (const [stampId, note] of Object.entries(rawNotes)) {
    if (allValidIds.has(stampId)) notes[stampId] = note;
  }

  if (!Array.isArray(raw.mySounds) || raw.mySounds.length > MY_SOUND_LIMITS.maxCount) {
    return { ok: false, error: 'invalid' };
  }
  const mySounds: MySoundRecord[] = [];
  const seenIds = new Set<string>();
  const allowedTags = new Set<string>(MY_SOUND_TAGS);
  for (const item of raw.mySounds) {
    if (!isRecord(item)) return { ok: false, error: 'invalid' };
    const id = typeof item.id === 'string' && item.id.trim().length > 0 && item.id.length <= 100 ? item.id : null;
    if (!id || seenIds.has(id)) return { ok: false, error: 'invalid' };
    const title = textWithin(item.title, MY_SOUND_LIMITS.title, true);
    const description = textWithin(item.description, MY_SOUND_LIMITS.description);
    const placeNote = textWithin(item.placeNote, MY_SOUND_LIMITS.placeNote);
    if (title === null || description === null || placeNote === null) return { ok: false, error: 'invalid' };
    if (!Array.isArray(item.tags) || item.tags.some((tag) => typeof tag !== 'string' || !allowedTags.has(tag))) {
      return { ok: false, error: 'invalid' };
    }
    const tags = item.tags as string[];
    const draft = cleanMySoundDraft({ title, description, tags, placeNote });
    if (!validateMySoundDraft(draft, 'ko').ok) return { ok: false, error: 'invalid' };
    const durationSec = item.durationSec;
    const createdAt = item.createdAt;
    const sizeBytes = item.sizeBytes;
    const mime = typeof item.mime === 'string' && item.mime.length <= 100 ? item.mime : null;
    if (
      typeof durationSec !== 'number' ||
      !Number.isFinite(durationSec) ||
      durationSec < MY_SOUND_LIMITS.minDurationSec ||
      durationSec > MY_SOUND_LIMITS.maxDurationSec + 0.5 ||
      typeof createdAt !== 'number' ||
      !Number.isFinite(createdAt) ||
      typeof sizeBytes !== 'number' ||
      !Number.isFinite(sizeBytes) ||
      sizeBytes < 0 ||
      !mime
    ) {
      return { ok: false, error: 'invalid' };
    }
    const bytes = base64ToBytes(item.audioBase64 as string);
    if (!bytes || bytes.length === 0 || bytes.length > MAX_AUDIO_BYTES) return { ok: false, error: 'invalid' };
    seenIds.add(id);
    mySounds.push({
      id,
      title: draft.title,
      description: draft.description,
      tags: draft.tags,
      placeNote: draft.placeNote,
      durationSec,
      mime,
      sizeBytes,
      createdAt,
      blob: new Blob([bytes], { type: mime }),
    });
  }

  return {
    ok: true,
    data: { settings, collections: { main, themes }, notes, mySounds },
  };
}
