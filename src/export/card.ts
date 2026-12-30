import { computePeaks } from '../audio/waveform';
import { formatDuration } from '../domain/my-sounds';
import type { MySoundRecord } from '../domain/types';
import { getLanguage, t } from '../i18n';
import { formatShortDate, mySoundTagLabel } from '../i18n/content';

/**
 * 내 소리 카드 PNG와 학교 소리 포스터 PNG를 브라우저 캔버스로 그린다.
 * 외부 라이브러리·외부 이미지 없이 기기 안에서만 만들어지고, 파일은 사용자가 직접 저장한다.
 */

export const CARD_SIZE = { width: 1080, height: 1380 } as const;
export const POSTER_SIZE = { width: 1600, height: 1200 } as const;

const COLORS = {
  paper: '#F3EBDD',
  surface: '#FFFCF5',
  surface2: '#F8F1E4',
  ink: '#1F2430',
  inkSoft: '#424958',
  inkMute: '#5B6170',
  line: '#D7CAB3',
  accent: '#B8361F',
  accentSoft: '#F6DED7',
  accentInk: '#7A2114',
  gold: '#E7B04A',
  goldInk: '#241A06',
  white: '#FFFFFF',
};

const FONT_SERIF = `'AppleMyungjo', 'Nanum Myeongjo', 'Batang', 'Noto Serif KR', Georgia, serif`;
const FONT_SANS = `'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif`;
const FONT_MONO = `ui-monospace, 'SF Mono', Menlo, Consolas, monospace`;

type Ctx = CanvasRenderingContext2D;

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, lineWidth = 0): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/** 한국어·영어가 섞인 문장을 글자 폭에 맞춰 줄바꿈한다. maxLines를 넘으면 마지막 줄에 …를 붙인다. */
export function wrapCanvasText(ctx: Ctx, text: string, maxWidth: number, maxLines: number): string[] {
  const source = text.trim();
  if (source.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  const pushCurrent = () => {
    if (current.length > 0) {
      lines.push(current);
      current = '';
    }
  };
  for (const ch of source) {
    if (ch === '\n') {
      pushCurrent();
      continue;
    }
    const candidate = current + ch;
    if (ctx.measureText(candidate).width <= maxWidth || current.length === 0) {
      current = candidate;
      continue;
    }
    // 공백이면 그 자리에서 줄을 바꾸고, 공백이 아닌 긴 낱말이면 글자 단위로 나눈다.
    if (/\s/.test(ch)) {
      pushCurrent();
    } else {
      pushCurrent();
      current = ch;
    }
  }
  pushCurrent();
  if (lines.length <= maxLines) return lines;
  const cut = lines.slice(0, maxLines);
  let last = cut[maxLines - 1];
  while (last.length > 0 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
  cut[maxLines - 1] = `${last}…`;
  return cut;
}

/** 파일 이름에 쓸 수 없는 문자를 바꾸고 길이를 줄인다. */
export function sanitizeCardFilename(title: string, prefix = 'sound-postcard'): string {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 28)
    .trim();
  return `${prefix}-${cleaned.length > 0 ? cleaned : 'my-sound'}.png`;
}

function formatCardDate(timestamp: number): string {
  if (getLanguage() === 'en') return formatShortDate(timestamp, 'en');
  const d = new Date(timestamp);
  return `${d.getFullYear()}. ${String(d.getMonth() + 1).padStart(2, '0')}. ${String(d.getDate()).padStart(2, '0')}.`;
}

/** 녹음 Blob에서 파형 피크 120개를 뽑는다. 브라우저가 디코딩하지 못하면 0으로 채운 배열을 돌려준다. */
export async function peaksFromBlob(blob: Blob, buckets = 120): Promise<number[]> {
  const zeros = new Array<number>(buckets).fill(0);
  try {
    const Ctor =
      typeof window !== 'undefined'
        ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        : undefined;
    if (!Ctor) return zeros;
    const ctx = new Ctor();
    try {
      const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
      return computePeaks(buffer.getChannelData(0), buckets);
    } finally {
      void ctx.close().catch(() => undefined);
    }
  } catch {
    return zeros;
  }
}

export interface CardInput {
  title: string;
  description: string;
  tags: string[];
  placeNote: string;
  createdAt: number;
  durationSec: number;
  peaks: number[];
}

function drawWaveform(ctx: Ctx, peaks: number[], x: number, y: number, width: number, height: number, barGap = 3): void {
  const count = Math.max(1, peaks.length || 120);
  const step = width / count;
  const barWidth = Math.max(2, step - barGap);
  let max = 0;
  for (const value of peaks) if (Number.isFinite(value) && value > max) max = value;
  const scale = max > 0.02 ? max : 1;
  ctx.save();
  if (!(max > 0.02)) {
    // 파형을 읽지 못했을 때는 잔잔한 기본 모양을 그린다.
    for (let i = 0; i < count; i++) {
      const v = 0.18 + 0.1 * Math.sin(i / 5) * Math.sin(i / 13);
      const h = Math.max(3, v * height);
      fillRoundRect(ctx, x + i * step, y + (height - h) / 2, barWidth, h, barWidth / 2, COLORS.line);
    }
    ctx.restore();
    return;
  }
  for (let i = 0; i < count; i++) {
    const value = Number.isFinite(peaks[i]) ? Math.max(0, peaks[i]) / scale : 0;
    const h = Math.max(4, value * height);
    const color = value > 0.78 ? COLORS.accent : COLORS.ink;
    fillRoundRect(ctx, x + i * step, y + (height - h) / 2, barWidth, h, barWidth / 2, color);
  }
  ctx.restore();
}

function drawTags(ctx: Ctx, tags: string[], x: number, y: number, maxWidth: number, fontSize: number): number {
  let cursorX = x;
  let cursorY = y;
  ctx.font = `700 ${fontSize}px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  for (const tag of tags) {
    const label = `#${mySoundTagLabel(tag, getLanguage())}`;
    const textWidth = ctx.measureText(label).width;
    const pillW = textWidth + fontSize * 1.2;
    const pillH = fontSize * 1.85;
    if (cursorX + pillW > x + maxWidth) {
      cursorX = x;
      cursorY += pillH + fontSize * 0.35;
    }
    fillRoundRect(ctx, cursorX, cursorY, pillW, pillH, pillH / 2, COLORS.accentSoft);
    ctx.fillStyle = COLORS.accentInk;
    ctx.fillText(label, cursorX + pillW / 2 - textWidth / 2, cursorY + pillH / 2 + 1);
    cursorX += pillW + fontSize * 0.3;
  }
  return cursorY + fontSize * 1.85;
}

/** 내 소리 카드 PNG 캔버스 (1080×1380). 우표 모양 카드에 제목·파형·태그·날짜를 담는다. */
export function createMySoundCardCanvas(input: CardInput): HTMLCanvasElement {
  const { width, height } = CARD_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.textBaseline = 'alphabetic';

  // 종이 바탕 + 점무늬
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(31, 36, 48, 0.07)';
  for (let y = 12; y < height; y += 44) {
    for (let x = 12; x < width; x += 44) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 우표 카드 그림자 + 카드
  const cx = 80;
  const cy = 80;
  const cw = width - 160;
  const ch = height - 160;
  const radius = 34;
  fillRoundRect(ctx, cx + 14, cy + 14, cw, ch, radius, 'rgba(31, 36, 48, 0.22)');
  fillRoundRect(ctx, cx, cy, cw, ch, radius, COLORS.surface, COLORS.ink, 8);

  // 우표 톱니 구멍 (가장자리를 따라 종이색 원)
  const holeR = 15;
  ctx.fillStyle = COLORS.paper;
  for (let x = cx + 52; x < cx + cw - 30; x += 54) {
    for (const y of [cy, cy + ch]) {
      ctx.beginPath();
      ctx.arc(x, y, holeR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let y = cy + 52; y < cy + ch - 30; y += 54) {
    for (const x of [cx, cx + cw]) {
      ctx.beginPath();
      ctx.arc(x, y, holeR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 위쪽 빨간 띠
  const bandX = cx + 44;
  const bandY = cy + 46;
  const bandW = cw - 88;
  const bandH = 154;
  fillRoundRect(ctx, bandX, bandY, bandW, bandH, 20, COLORS.accent);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let i = -2; i < 18; i++) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bandX + i * 54, bandY + bandH);
    ctx.lineTo(bandX + i * 54 + 46, bandY);
    ctx.lineTo(bandX + i * 54 + 60, bandY);
    ctx.lineTo(bandX + i * 54 + 14, bandY + bandH);
    ctx.closePath();
    ctx.clip();
    ctx.fillRect(bandX, bandY, bandW, bandH);
    ctx.restore();
  }
  ctx.fillStyle = COLORS.white;
  ctx.font = `800 46px ${FONT_SANS}`;
  ctx.fillText(t('card.bandTitle'), bandX + 36, bandY + 66);
  ctx.font = `600 26px ${FONT_SANS}`;
  ctx.fillStyle = '#FFE5DC';
  ctx.fillText(t('card.bandSub'), bandX + 36, bandY + 112);
  fillRoundRect(ctx, bandX + bandW - 150, bandY + 42, 112, 68, 16, COLORS.gold);
  ctx.fillStyle = COLORS.goldInk;
  ctx.font = `800 36px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('card.bandMark'), bandX + bandW - 94, bandY + 78);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 파형
  drawWaveform(ctx, input.peaks, cx + 64, cy + 250, cw - 128, 230, 3.4);

  // 제목
  const titleX = cx + 64;
  const maxTextWidth = cw - 128;
  let cursorY = cy + 590;
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 76px ${FONT_SERIF}`;
  const titleLines = wrapCanvasText(ctx, input.title, maxTextWidth, 2);
  for (const line of titleLines) {
    ctx.fillText(line, titleX, cursorY);
    cursorY += 92;
  }
  cursorY -= titleLines.length > 1 ? 20 : 24;

  // 설명
  const description = input.description.trim() || t('card.emptyDesc');
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `500 34px ${FONT_SANS}`;
  const descLines = wrapCanvasText(ctx, description, maxTextWidth, 3);
  cursorY += 20;
  for (const line of descLines) {
    cursorY += 48;
    ctx.fillText(line, titleX, cursorY);
  }

  // 태그
  cursorY += 34;
  const tagsEndY = drawTags(ctx, input.tags, titleX, cursorY, maxTextWidth, 30);

  // 장소 메모
  let afterTagsY = tagsEndY + 18;
  if (input.placeNote.trim().length > 0) {
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `600 30px ${FONT_SANS}`;
    const placeLines = wrapCanvasText(ctx, t('card.placeNote', { note: input.placeNote.trim() }), maxTextWidth, 1);
    if (placeLines[0]) {
      ctx.fillText(placeLines[0], titleX, afterTagsY + 28);
      afterTagsY += 44;
    }
  }

  // 아래 구분선과 날짜·길이
  const footerY = cy + ch - 118;
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(titleX, footerY);
  ctx.lineTo(cx + cw - 64, footerY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COLORS.inkMute;
  ctx.font = `600 28px ${FONT_MONO}`;
  ctx.fillText(t('card.footer', { date: formatCardDate(input.createdAt), dur: formatDuration(input.durationSec) }), titleX, footerY + 58);

  // 오른쪽 아래 작은 소인 고리
  const sealX = cx + cw - 118;
  const sealY = footerY + 30;
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 35, 0.4, 5.2);
  ctx.stroke();
  ctx.fillStyle = COLORS.accent;
  ctx.font = `800 22px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(t('card.seal'), sealX, sealY + 8);
  ctx.textAlign = 'left';

  return canvas;
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG를 만들지 못했어요.'));
      }, 'image/png');
    } catch (error) {
      reject(error instanceof Error ? error : new Error('PNG를 만들지 못했어요.'));
    }
  });
}

/** Blob URL을 만들어 앵커 클릭으로 내려받게 한다. (서버 전송 없음, 기기 안에서만 저장) */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportMySoundCard(record: MySoundRecord): Promise<string> {
  const peaks = await peaksFromBlob(record.blob);
  const canvas = createMySoundCardCanvas({
    title: record.title,
    description: record.description,
    tags: record.tags,
    placeNote: record.placeNote,
    createdAt: record.createdAt,
    durationSec: record.durationSec,
    peaks,
  });
  const blob = await canvasToPngBlob(canvas);
  const filename = sanitizeCardFilename(record.title, 'sound-postcard');
  downloadBlob(blob, filename);
  return filename;
}

export interface PosterCardInput extends CardInput {
  index: number;
}

/** 학교 소리 지도 포스터 PNG (1600×1200, A4 가로 비율). 최근 내 우표 5개를 카드처럼 담는다. */
export function createSchoolPosterCanvas(cards: PosterCardInput[]): HTMLCanvasElement {
  const { width, height } = POSTER_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(31, 36, 48, 0.06)';
  for (let y = 14; y < height; y += 42) {
    for (let x = 14; x < width; x += 42) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 머리글
  ctx.fillStyle = COLORS.accent;
  ctx.font = `800 28px ${FONT_SANS}`;
  ctx.fillText(t('poster.kicker'), 70, 84);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 78px ${FONT_SERIF}`;
  ctx.fillText(t('poster.title'), 68, 168);
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `500 28px ${FONT_SANS}`;
  ctx.fillText(t('poster.lead'), 70, 212);

  const slots = [
    { x: 70, y: 262 },
    { x: 575, y: 262 },
    { x: 1080, y: 262 },
    { x: 322, y: 690 },
    { x: 828, y: 690 },
  ];
  const cardW = 450;
  const cardH = 390;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const card = cards[i];
    if (!card) {
      roundRectPath(ctx, slot.x, slot.y, cardW, cardH, 22);
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 12]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.inkMute;
      ctx.font = `600 26px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(t('poster.empty'), slot.x + cardW / 2, slot.y + cardH / 2);
      ctx.textAlign = 'left';
      continue;
    }
    // 카드 그림자 + 종이
    fillRoundRect(ctx, slot.x + 8, slot.y + 8, cardW, cardH, 22, 'rgba(31, 36, 48, 0.18)');
    fillRoundRect(ctx, slot.x, slot.y, cardW, cardH, 22, COLORS.surface, COLORS.ink, 5);
    // 위쪽 띠
    fillRoundRect(ctx, slot.x + 18, slot.y + 18, cardW - 36, 58, 12, COLORS.accent);
    ctx.fillStyle = COLORS.white;
    ctx.font = `800 24px ${FONT_SANS}`;
    ctx.fillText(t('poster.cardLabel', { n: String(card.index + 1).padStart(2, '0') }), slot.x + 34, slot.y + 56);
    ctx.textAlign = 'right';
    ctx.font = `700 20px ${FONT_MONO}`;
    ctx.fillText(formatDuration(card.durationSec), slot.x + cardW - 32, slot.y + 55);
    ctx.textAlign = 'left';
    // 제목 (최대 2줄)
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 34px ${FONT_SERIF}`;
    const titleLines = wrapCanvasText(ctx, card.title, cardW - 48, 2);
    let ty = slot.y + 116;
    for (const line of titleLines) {
      ctx.fillText(line, slot.x + 24, ty);
      ty += 40;
    }
    // 파형
    drawWaveform(ctx, card.peaks, slot.x + 26, slot.y + 188, cardW - 52, 96, 2.6);
    // 태그·날짜
    const tagsText = card.tags.map((tag) => `#${mySoundTagLabel(tag, getLanguage())}`).join(' ');
    ctx.fillStyle = COLORS.accentInk;
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.fillText(wrapCanvasText(ctx, tagsText, cardW - 48, 1)[0] ?? '', slot.x + 24, slot.y + 322);
    ctx.fillStyle = COLORS.inkMute;
    ctx.font = `600 20px ${FONT_MONO}`;
    ctx.fillText(`${formatCardDate(card.createdAt)}${card.placeNote ? ` · ${wrapCanvasText(ctx, card.placeNote, cardW - 230, 1)[0] ?? ''}` : ''}`, slot.x + 24, slot.y + 358);
  }

  ctx.fillStyle = COLORS.inkMute;
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText(t('poster.foot'), 70, height - 42);
  return canvas;
}

export async function exportSchoolPoster(records: readonly MySoundRecord[]): Promise<string> {
  const latest = records.slice(0, 5);
  const cards: PosterCardInput[] = [];
  for (let i = 0; i < latest.length; i++) {
    const record = latest[i];
    const peaks = await peaksFromBlob(record.blob);
    cards.push({
      index: i,
      title: record.title,
      description: record.description,
      tags: record.tags,
      placeNote: record.placeNote,
      createdAt: record.createdAt,
      durationSec: record.durationSec,
      peaks,
    });
  }
  const canvas = createSchoolPosterCanvas(cards);
  const blob = await canvasToPngBlob(canvas);
  const date = new Date();
  const filename = `school-sound-map-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}.png`;
  downloadBlob(blob, filename);
  return filename;
}
