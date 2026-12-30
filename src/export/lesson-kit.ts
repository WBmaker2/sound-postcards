import { THEME_PACKS } from '../data/theme-packs';
import { TEACHER_CONTENT } from '../data/teacher-content';
import { getLanguage, type Language } from '../i18n';
import { packShortName } from '../i18n/content';
import { downloadBlob } from './card';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const KIT_TEXT: Record<
  Language,
  {
    offlineTitle: string;
    offlineItems: string[];
    themesTitle: string;
    worksheetLabel: string;
    footer: string;
    printHint: string;
    lines: number;
  }
> = {
  ko: {
    offlineTitle: '인터넷 없이 쓰는 방법',
    offlineItems: [
      '이 파일은 브라우저에서 바로 열어 인쇄할 수 있어요. 인쇄 창에서 ‘PDF로 저장’을 고르면 PDF로 보관할 수 있어요.',
      '10초 소리 우표 앱을 한 번 연 뒤에는 인터넷이 없어도 앱 화면과 해설을 쓸 수 있어요. 소리는 우표첩이나 설정의 ‘오프라인 소리 팩 저장’으로 미리 받아 두세요.',
      '교실 기기에 앱을 설치하려면 설정의 ‘앱 설치’를 누르거나 브라우저 메뉴의 ‘홈 화면에 추가’를 이용하세요.',
      '오늘의 우표는 날짜마다 바뀌므로 수업 전에 한 번 열어 두면 좋아요. 수업 흐름은 큰 화면 발표용 ‘수업 모드’에서 타이머와 함께 쓸 수 있어요.',
    ],
    themesTitle: '함께 쓸 수 있는 테마 소리 팩',
    worksheetLabel: '활동지',
    footer: '이 파일은 10초 소리 우표 교사용 수업 꾸러미예요. 계정·서버 없이 이 기기에서만 만들어졌어요.',
    printHint: '인쇄 창에서 ‘PDF로 저장’을 고르면 이 꾸러미를 PDF 파일로 보관할 수 있어요.',
    lines: 3,
  },
  en: {
    offlineTitle: 'How to Use Without Internet',
    offlineItems: [
      'Open this file directly in a browser to print it. Choose “Save as PDF” in the print dialog to keep a PDF copy.',
      'Once Sound Postcards has been opened, the app and explanations work without internet. Save sounds ahead of time with “Save Offline Sound Pack” in the album or Settings.',
      'To install the app on a classroom device, press “Install App” in Settings or use “Add to Home Screen” in the browser menu.',
      'Today’s Stamp changes each day, so open it once before class. Use Classroom Mode on the big screen for the lesson flow, timer, and group order.',
    ],
    themesTitle: 'Theme Sound Packs to Use Together',
    worksheetLabel: 'Worksheet',
    footer: 'This file is the Sound Postcards Teacher Lesson Kit. It was made only on this device, with no accounts or servers.',
    printHint: 'Choose “Save as PDF” in the print dialog to keep this kit as a PDF file.',
    lines: 3,
  },
};

function lines(count: number): string {
  return `<div class="ws-lines" aria-hidden="true">${'<span class="ws-line"></span>'.repeat(count)}</div>`;
}

/** 인터넷 없이 열어 인쇄할 수 있는 자체 완결 수업 꾸러미 HTML 문자열. */
export function buildLessonKitHtml(lang: Language = getLanguage()): string {
  const c = TEACHER_CONTENT[lang];
  const kit = KIT_TEXT[lang];
  const ws = c.worksheet;
  const themeNames = THEME_PACKS.map((pack) => packShortName(pack, lang));

  const worksheetRows = ws.rows
    .map(
      (row) =>
        `<tr><th scope="row">${esc(row.label)}</th>${ws.soundCols
          .map(() => `<td>${lines(row.lines)}</td>`)
          .join('')}</tr>`,
    )
    .join('');
  const steps = c.steps
    .map(
      (step) => `
      <li class="step">
        <p class="step-meta"><span class="pill">${esc(step.time)}</span><span class="phase">${esc(step.phase)}</span></p>
        <h3>${esc(step.title)}</h3>
        ${step.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
        <div class="tips"><strong>${esc(step.tipsLabel)}</strong><ul>${step.tips.map((tip) => `<li>${esc(tip)}</li>`).join('')}</ul></div>
      </li>`,
    )
    .join('');
  const variants = c.variants
    .map(
      (variant) => `
      <div class="card">
        <h3>${esc(variant.name)} <span class="pill">${esc(variant.time)}</span></h3>
        <p>${esc(variant.summary)}</p>
        <ul>${variant.items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
      </div>`,
    )
    .join('');
  const subjects = c.subjects
    .map((item) => `<li><strong>${esc(item.subject)}</strong> ${esc(item.tip)}</li>`)
    .join('');

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.title)} · Sound Postcards</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #f3ebdd; color: #1f2430; font-family: system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; line-height: 1.65; }
  .page { max-width: 900px; margin: 0 auto; padding: 28px 20px 40px; }
  header.hero { border-bottom: 3px solid #1f2430; padding-bottom: 14px; margin-bottom: 20px; }
  .kicker { color: #9a2a16; font-weight: 800; font-size: 0.82rem; letter-spacing: 0.06em; margin: 0 0 4px; }
  h1 { font-size: clamp(1.5rem, 4vw, 2.1rem); margin: 0 0 8px; line-height: 1.3; }
  h2 { font-size: 1.25rem; margin: 26px 0 10px; border-left: 6px solid #b8361f; padding-left: 10px; }
  h3 { font-size: 1.03rem; margin: 14px 0 6px; }
  .lead { color: #424958; margin: 0; }
  .card, .step { background: #fffcf5; border: 1.5px solid #b3a58b; border-radius: 12px; padding: 12px 14px; margin: 10px 0; break-inside: avoid; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
  ul, ol { margin: 6px 0 10px; padding-left: 1.25rem; }
  li { margin: 3px 0; }
  .pill { display: inline-block; background: #b8361f; color: #fff; border-radius: 999px; padding: 1px 9px; font-size: 0.78rem; font-weight: 800; vertical-align: middle; }
  .phase { color: #9a2a16; font-weight: 800; font-size: 0.78rem; margin-left: 6px; }
  .tips { background: #f8f1e4; border-left: 4px solid #b3a58b; border-radius: 8px; padding: 8px 10px; margin-top: 8px; font-size: 0.9rem; }
  .kv { display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; font-size: 0.9rem; }
  .kv dt { font-weight: 700; } .kv dd { margin: 0; color: #424958; }
  .themes { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; padding: 0; }
  .themes li { background: #fffcf5; border: 1.5px solid #b3a58b; border-radius: 999px; padding: 4px 12px; font-weight: 700; font-size: 0.9rem; }
  .worksheet { background: #fff; border: 2px solid #1f2430; border-radius: 16px; padding: 18px; margin-top: 24px; color: #111; }
  .worksheet h2 { border: 0; padding: 0; margin: 0 0 6px; }
  .ws-fields { display: flex; flex-wrap: wrap; gap: 8px 22px; font-weight: 700; font-size: 0.9rem; margin: 8px 0 10px; }
  .blank { display: inline-block; width: 6em; border-bottom: 1.5px solid #555; height: 1.1em; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 14px; table-layout: fixed; }
  th, td { border: 1.5px solid #444; padding: 6px; text-align: left; vertical-align: top; }
  thead th { background: #f1f1f1; text-align: center; }
  tbody th { background: #f8f8f8; font-size: 0.85rem; width: 24%; }
  .ws-lines { display: flex; flex-direction: column; gap: 17px; padding-top: 4px; }
  .ws-line { display: block; height: 10px; border-bottom: 1px dashed #777; }
  .checklist { list-style: none; padding: 0; }
  .checklist li { display: flex; gap: 8px; align-items: flex-start; margin: 6px 0; }
  .check { display: inline-block; flex: none; width: 15px; height: 15px; border: 1.5px solid #333; margin-top: 4px; }
  .foot { margin-top: 24px; color: #5b6170; font-size: 0.82rem; text-align: center; border-top: 1px solid #d7cab3; padding-top: 12px; }
  @media print {
    @page { size: A4; margin: 14mm; }
    body { background: #fff; color: #111; }
    .page { max-width: none; padding: 0; }
    .no-print { display: none !important; }
    .card, .step { break-inside: avoid; box-shadow: none; }
    .worksheet { border-radius: 0; padding: 0; border: 0; break-inside: auto; }
  }
</style>
</head>
<body>
<div class="page">
  <header class="hero">
    <p class="kicker">${esc(c.kicker)}</p>
    <h1>${esc(c.title)}</h1>
    <p class="lead">${esc(c.lead)}</p>
    <p class="lead no-print"><strong>${esc(kit.printHint)}</strong></p>
  </header>

  <h2>${esc(c.goalsHeading)}</h2>
  <div class="grid">
    <div class="card"><h3>${esc(c.goalsTitle)}</h3><ul>${c.goals.map((goal) => `<li>${esc(goal)}</li>`).join('')}</ul></div>
    <div class="card"><h3>${esc(c.infoTitle)}</h3><dl class="kv">${c.info.map((item) => `<dt>${esc(item.term)}</dt><dd>${esc(item.text)}</dd>`).join('')}</dl></div>
  </div>

  <h2>${esc(c.flowHeading)}</h2>
  <ol>${steps}</ol>

  <h2>${esc(c.variantsHeading)}</h2>
  <div class="grid">${variants}</div>

  <h2>${esc(c.subjectsHeading)}</h2>
  <ul>${subjects}</ul>

  <h2>${esc(c.careHeading)}</h2>
  <div class="grid">${c.careCols
    .map((col) => `<div class="card"><h3>${esc(col.title)}</h3><ul>${col.items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul></div>`)
    .join('')}</div>

  <h2>${esc(c.extendHeading)}</h2>
  <ul>${c.extendItems.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>

  <h2>${esc(kit.offlineTitle)}</h2>
  <div class="card"><ul>${kit.offlineItems.map((item) => `<li>${esc(item)}</li>`).join('')}</ul></div>

  <h2>${esc(kit.themesTitle)}</h2>
  <ul class="themes">${themeNames.map((name) => `<li>${esc(name)}</li>`).join('')}</ul>

  <section class="worksheet">
    <p class="kicker">${esc(ws.kicker)}</p>
    <h2>${esc(ws.title)}</h2>
    <p class="ws-fields"><span>${esc(ws.name)} <span class="blank"></span></span><span>${esc(ws.group)} <span class="blank"></span></span><span>${esc(ws.date)} <span class="blank"></span></span></p>
    <p>${esc(ws.guide)}</p>
    <table>
      <thead><tr><th>${esc(ws.colLabel)}</th>${ws.soundCols.map((col) => `<th>${esc(col)}</th>`).join('')}</tr></thead>
      <tbody>${worksheetRows}</tbody>
    </table>
    <h3>${esc(ws.questionsTitle)}</h3>
    <ol>${ws.questions.map((question) => `<li>${esc(question)}${lines(2)}</li>`).join('')}</ol>
    <h3>${esc(ws.compareTitle)}</h3>
    <p>${esc(ws.comparePrompt)}</p>
    ${lines(kit.lines)}
    <h3>${esc(ws.selfChecksTitle)}</h3>
    <ul class="checklist">${ws.selfChecks.map((item) => `<li><span class="check" aria-hidden="true"></span><span>${esc(item)}</span></li>`).join('')}</ul>
    <h3>${esc(ws.summaryTitle)}</h3>
    <p>${esc(ws.summaryPrompt)}</p>
    ${lines(2)}
  </section>
  <p class="foot">${esc(kit.footer)}</p>
</div>
</body>
</html>
`;
}

/** 수업 꾸러미 HTML 파일을 내려받는다. (서버 전송 없음) */
export function downloadLessonKit(lang: Language = getLanguage()): string {
  const html = buildLessonKitHtml(lang);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const filename = `sound-postcards-lesson-kit-${lang}.html`;
  downloadBlob(blob, filename);
  return filename;
}
