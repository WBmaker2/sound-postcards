# 10초 소리 우표 (Sound Postcards)

> 귀를 기울이면 세계가 들려요 — 세계의 10초 소리를 듣고 권역을 추리하며 우표처럼 모으고, 내 주변의 10초 소리도 직접 기록해 붙이는 듣기 문화 앱

- 배포 주소: https://wbmaker2.github.io/sound-postcards/ (GitHub Pages)
- 정적 웹 앱(PWA) · Vite + TypeScript + Vanilla CSS · 서버·계정·API·AI 없음
- **한국어·English 지원**: 설정 → 언어에서 바꾸면 화면 문구와 78개 우표의 제목·힌트·해설·감상 포인트, 교사용 수업 카드·활동지, 도움말, 라이선스 표, 내보내기 카드 문구까지 바로 새 언어로 바뀝니다(선택은 기기에 저장).
- 실행 중 외부 라이브러리·외부 요청 0건 (시스템 글꼴, 자체 제작 SVG 지도·아이콘)
- 내장 우표 **78개 · 5개 팩**: 기본 팩 30개(6개 권역 × 5개) + 테마 소리 팩 4종(바다 소리 12 · 숲과 새 12 · 도시의 하루 12 · 축제와 음악 12, 각 12개)
  - 모두 **개발용 합성 예시 팩**이며 모든 카드에 `예시 소리` 배지, CC0-1.0
- 내 10초 소리 녹음·감상 노트는 IndexedDB·localStorage에만 저장하며 어디에도 전송하지 않습니다.
- 내 우표를 카드 PNG·학교 소리 포스터 PNG로 저장하고, 날짜별 달력·검색·정렬·녹음 다듬기·인쇄용 포트폴리오로 모아 봅니다.
- **수업 도구**: 교사용 40분 수업 카드·변형 수업(5분·20분·주제)·교과별 팁·활동지 자기 점검/같은 소리 다른 감상, 발표용 **수업 모드**(타이머·모둠 순서), 오프라인 **수업 꾸러미 HTML**을 제공합니다.
- **기록 보호·오프라인**: 우표첩·감상 노트·내 우표·설정을 JSON 파일 하나로 백업·복원하고, 테마 팩 단위 오프라인 저장·앱 설치 안내·새 버전 알림·기기 진단 정보를 지원합니다.
- **접근성**: 글자 크기 3단계(보통·크게·아주 크게), 고대비 보기·강제 색상 모드, 해설 카드의 자세히 듣기(0.75× 속도·A-B 구간 반복), 선택형 심화 나라 맞히기를 제공합니다.
- **오디오 호환**: Ogg Opus 원본 + AAC(.m4a) 대체 파일을 함께 제공해 iOS Safari 등에서도 소리를 재생합니다.

## 빠르게 실행하기

```bash
npm install
npm run dev          # 개발 서버 (http://127.0.0.1:5173)
npm run build        # 타입 검사 + 정적 빌드 (dist/)
npm run preview      # 빌드 미리보기 (http://127.0.0.1:4173)
```

서비스 워커·CSP·오프라인 동작은 **빌드 결과(`npm run build && npm run preview`)**에서 확인할 수 있습니다.
개발 서버(`npm run dev`)에서는 서비스 워커를 등록하지 않으므로 오프라인 소리 팩 저장은 제공되지 않습니다.

## 검증과 테스트

```bash
npm run validate:stamps           # 5개 팩·우표 78개·라이선스·길이·오디오(.ogg+.m4a) 검증 (ffprobe가 있으면 실제 길이도 확인)
npm run validate:content          # 78개 우표 영어 번역·PLACE_EN·한/영 UI 사전 키·자리표시자 검사
npm run typecheck                 # TypeScript 검사
npm test                          # Vitest 단위 테스트 137개
npm run test:e2e                  # Playwright E2E: Chromium 전체 34개 + Firefox·WebKit 교차 브라우저 스모크 1개씩
npm run build                     # 타입 검사 + 정적 빌드
npm run size:check                # 첫 화면 전송량(gzip) 100KB 예산 검사 (약 90KB)
npm run verify                    # validate:stamps + validate:content + typecheck + test + build + size:check
npm run audio:fallbacks           # 모든 .ogg 옆에 AAC(.m4a) 대체 파일 만들기 (ffmpeg AAC 필요)
npm run audio:generate            # 기본 팩 합성 예시 음원 30개와 파형 피크 다시 만들기 (ffmpeg libopus 필요)
npm run audio:generate:themes     # 테마 팩 합성 예시 음원 48개와 파형 피크 다시 만들기
npm run license:generate          # 5개 팩의 public/audio/LICENSE.md 다시 만들기
```

E2E는 가짜 마이크 플래그(`--use-fake-device-for-media-stream`)로 녹음 흐름을 검사하고,
Playwright의 오프라인 모드·서비스 워커·320px 뷰포트·모션 줄이기·가짜 마이크 권한 거부·고대비/큰 글자·백업/복원을 함께 확인합니다.
Firefox·WebKit에서는 녹음을 제외한 핵심 흐름(`@cross-browser`)을 점검합니다.

## 노는 방법

1. **오늘의 소리 우표** — 날짜로 정해지는 오늘의 우표 1개를 듣고 권역을 추리합니다. 같은 날에는 어느 기기에서나 같은 우표가 나와요.
2. **세계 소리 여행** — 아직 모으지 않은 우표를 권역별로 골고루 5문제 풀어 봅니다. 정확히 찾은 수는 결과 화면에서만 보여 주고 저장하지 않아요.
3. **우표첩** — 해설 카드에 도달한 우표가 자동으로 붙습니다. 정답을 못 맞혀도 우표는 붙어요. 30칸을 권역별로 모아 보세요.
4. **내 10초 소리 기록** — 주변의 소리를 최대 10초 녹음해 제목·설명·태그·장소 메모를 붙이고 이 기기에만 저장합니다.
5. **소리를 못 들어도 괜찮아요** — 힌트와 해설, 텍스트 모드로 소리 없이도 추리·수집을 마칠 수 있습니다.
6. **테마 소리 팩** — 홈의 ‘테마 소리 팩’에서 바다·숲과 새·도시의 하루·축제와 음악을 주제로 12개씩 따로 모을 수 있어요. 기본 우표첩과 저장 공간이 분리되어 있습니다.
7. **소리 감상 노트** — 해설 카드·우표 상세 창에서 ‘들리는 요소 3가지’와 ‘떠오르는 장면’을 적어 두면 이 기기에만 자동 저장되고, 해설의 ‘들어 볼 점’과 비교할 수 있어요.
8. **내 소리 카드·달력·교사용 수업 카드** — 내 우표를 우표 모양 카드 PNG나 학교 소리 포스터(최근 5개, A4 가로 비율)로 저장하고, ‘내 우표 달력’에서 날짜별로 다시 듣고, ‘교사용 수업 카드’에서 40분 수업 흐름과 인쇄용 활동지(PDF 저장 포함)를 쓸 수 있어요.
9. **English 화면** — 설정의 ‘언어’에서 English를 고르면 메뉴·퀴즈·해설·우표첩·라이선스·수업 카드·달력·내 소리 화면과 우표 78개의 해설이 모두 영어로 바뀌어요. 날짜·달력·카드 PNG 문구도 영어로 나와요.
10. **수업 모드와 수업 꾸러미** — 교사용 수업 카드에서 ‘수업 모드’를 열면 큰 화면 발표용 바로 열기, 활동 타이머, 모둠 순서를 쓸 수 있어요. ‘수업 꾸러미 HTML’은 인터넷 없이 열어 인쇄하는 수업안·활동지 파일이에요.
11. **기록 보호와 접근성** — 설정에서 글자 크기(보통·크게·아주 크게), 고대비 보기, 앱 설치, 백업·복원, 기기 진단 정보를 쓸 수 있어요. 해설 카드에서는 0.75배속·구간 반복으로 자세히 듣고, 선택형 ‘심화 나라 맞히기’에 도전할 수 있어요.

## 수업 자료와 접근성

- **수업 모드** (`#/classroom`): 오늘의 우표·세계 소리 여행·내 소리·우표첩·수업 카드 바로 열기, 5/15/12/8분 타이머(시작·일시정지·초기화), 2~8모둠 순서 섞기·이전/다음, 수업 흐름 단계 버튼으로 타이머 맞추기.
- **교사용 수업 카드 확장**: 변형 수업(5분 워밍업·20분 활동·주제 수업), 교과별 활용 팁(국어·사회·음악·영어·다문화), 활동지의 자기 점검·‘같은 소리, 다른 감상’ 칸, 수업 꾸러미 HTML 내려받기.
- **내 소리**: 검색·정렬, 저장 용량 표시, 녹음 다듬기(구간 선택 후 16kHz 모노 WAV로 기기 안에서 저장), 인쇄용 ‘나의 소리 포트폴리오’(`#/portfolio`).
- **백업·복원**: 우표첩(기본·테마)·감상 노트·내 우표(오디오 포함)·설정을 JSON 파일로 내려받고 불러오기(형식 검증·2차 확인). 파일은 기기 밖으로 전송되지 않습니다.
- **접근성**: 글자 크기 3단계, 고대비 보기, `forced-colors` 스타일, 자세히 듣기(0.75×·A-B 반복), 모션 줄이기, 키보드·스크린리더용 상태 알림, 320px 대응.
- **실제 현장음 파일럿**: 수집·라이선스·사실 확인·문화 검수 절차와 템플릿은 [`docs/REAL_PACK_PILOT.md`](docs/REAL_PACK_PILOT.md)에 있습니다. 현재 78개 소리는 여전히 개발용 합성 예시이며 실제 현장음으로 표기하지 않습니다.
- **개선 계획**: [`docs/IMPROVEMENT_PLAN.md`](docs/IMPROVEMENT_PLAN.md)에 이번 구현과 외부 실행이 필요한 항목(실제 현장음 녹음·검수, 교사·학생 파일럿, 실사용자 접근성 점검, 쉬운글 감수, 추가 언어)을 구분해 정리했습니다.

## 화면

| 경로 | 화면 |
| --- | --- |
| `#/home` | 홈(오늘의 우표, 진행, 시작 버튼, 도움말·업데이트 내역) |
| `#/quiz?mode=today` | 오늘의 우표 듣기·추리 |
| `#/quiz?mode=trip` | 세계 소리 여행(5문제) |
| `#/result` | 여행 결과 요약(메모리 세션, 저장 안 함) |
| `#/album` | 우표첩(30칸·필터·상세·오프라인 저장·초기화). `?pack=theme-ocean-v1` 등으로 테마 팩 우표첩(12칸) 열기 |
| `#/my` | 내 10초 소리 기록(녹음·꾸미기·목록 검색/정렬·저장 용량·다듬기·카드 PNG·학교 소리 포스터) |
| `#/portfolio` | 나의 소리 포트폴리오(인쇄·PDF 저장용) |
| `#/calendar` | 내 우표 달력(날짜별 기록·월 이동·그날의 소리 재생) |
| `#/teacher` | 교사용 수업 카드(40분 흐름·변형 수업·교과 팁·배려/안전 안내·인쇄용 활동지·수업 꾸러미 HTML) |
| `#/classroom` | 수업 모드(발표용 바로 열기·활동 타이머·모둠 순서·수업 흐름) |
| `#/licenses` | 라이선스·출처(팩 선택, `?pack=...`) |
| `#/settings` | 설정(볼륨·글자 크기 3단계·테마·언어·고대비·모션 줄이기·오프라인 저장·앱 설치·백업/복원·진단 정보·데이터 안내) |

## 목소리·개인정보 원칙

- 마이크는 `녹음 시작`을 누르는 순간에만 권한을 요청하고 10초에 자동으로 멈춥니다.
- 녹음·메모는 기기의 IndexedDB에만 저장하며 서버 업로드·공유 기능이 없습니다. 백업 파일과 카드/포스터/수업 꾸러미는 기기 안에서만 만들어지고 사용자가 직접 저장합니다.
- 사람 목소리·이름·집 주소처럼 개인을 특정할 수 있는 내용은 담지 않도록 안내합니다.
- 위치 권한·GPS·계정·광고·분석 도구를 쓰지 않습니다. 기기 진단 정보도 화면 표시·복사용일 뿐 어디에도 전송하지 않습니다.

## 저장소 구조

| 저장소 | 내용 |
| --- | --- |
| localStorage `sound-postcards:v1:collection` | 기본 우표첩(모은 우표 ID·수집 시각) |
| localStorage `sound-postcards:v1:collection:<packId>` | 테마 팩 우표첩(팩별로 분리: `theme-ocean-v1` 등) |
| localStorage `sound-postcards:v1:notes` | 소리 감상 노트(우표별 들리는 요소 3가지·떠오르는 장면) — 기기 전용 |
| localStorage `sound-postcards:v1:settings` | 설정(볼륨·글자 크기 3단계·테마·고대비·모션 줄이기·언어) |
| localStorage `sound-postcards:v1:packCacheState` | 오프라인 소리 팩 저장 상태 |
| IndexedDB `sound-postcards` › `mySounds` | 내 우표(오디오 Blob + 메타, 최대 20개) — 기기 전용 |
| Cache Storage `sound-pack-v1` | 오프라인 소리(첫 청취 또는 전체 저장) |
| Cache Storage `sound-postcards-<버전>` | 앱 셸(빌드 시 자동 생성) |

## 폴더 구조

```
├── index.html
├── public/
│   ├── audio/stamps/*.ogg        # 78개 10초 클립 (기본 30 + 테마 48, 개발용 합성 예시)
│   ├── audio/stamps/*.m4a        # Opus 미지원 브라우저용 AAC 대체 파일 78개 (audio:fallbacks로 생성)
│   ├── audio/LICENSE.md          # 5개 팩 음원별 라이선스·출처 (license:generate로 생성)
│   ├── icons/, favicon.svg, manifest.webmanifest
├── scripts/
│   ├── generate-audio.mjs        # 기본 팩 합성 예시 음원 30개 + 파형 피크 생성
│   ├── generate-theme-audio.mjs  # 테마 팩 4종 합성 예시 음원 48개 + 파형 피크 생성
│   ├── generate-fallbacks.mjs    # AAC(.m4a) 대체 파일 78개 생성
│   ├── lib/synth.mjs             # 테마 음원 합성 공용 도구
│   ├── generate-license.mjs      # 5개 팩 LICENSE.md 생성
│   ├── generate-icons.py         # PWA 아이콘 생성 (개발용)
│   ├── validate-stamps.mjs       # 5개 팩·오디오(.ogg+.m4a)·LICENSE.md 검증
│   ├── validate-content.mjs      # 영어 번역·PLACE_EN·한/영 UI 사전 키·자리표시자 검증
│   └── check-bundle-size.mjs     # 첫 화면 전송량(gzip) 100KB 예산 검사
├── src/
│   ├── main.ts    # 해시 라우터 — 홈 외 화면은 동적 import(코드 분할), 새 버전 배너, 설치 초기화
│   ├── app/       # store(백업·복원 포함), router, session, modal, offline(SW 등록·오디오 URL), toast, view, install, diagnostics, version
│   ├── i18n/      # index.ts(한/영 UI 문자열 사전·t·tIn), content.ts(권역·무늬·태그·위치·날짜·팩 이름 번역)
│   ├── domain/    # stamps, regions, quiz, collection, my-sounds, settings, notes, calendar, backup, types
│   ├── data/      # stamps-pack, theme-packs, stamp-translations(78개 영어 번역·PLACE_EN), teacher-content, help-content, updates, waveforms·theme-waveforms(자동 생성), map-geometry
│   ├── audio/     # player(속도·구간 반복), waveform, recorder, trim(WAV 인코딩)
│   ├── export/    # card.ts(내 소리 카드·포스터 PNG), lesson-kit.ts(수업 꾸러미 HTML)
│   ├── storage/   # local, idb
│   ├── ui/        # home, quiz-view, result, listen-card, listen-note, explanation-card, region-map, album, my-sounds, portfolio, calendar, teacher, classroom, licenses, settings, modals, stamp-detail-modal, offline-pack, dom
│   └── styles/main.css
├── tests/
│   ├── unit/      # Vitest 단위 테스트
│   └── e2e/       # Playwright E2E·접근성 점검·교차 브라우저 스모크
├── docs/
│   ├── design/sound-postcards.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── IMPROVEMENT_PLAN.md
│   ├── REAL_PACK_PILOT.md
│   ├── DATA_GUIDE.md
│   ├── templates/field-pack-pilot.json
│   └── UPDATELOG.md
└── .github/workflows/  # GitHub Pages 배포·E2E
```

## 배포

- `vite.config.ts`는 `base: './'` 상대 경로를 사용해 GitHub Pages 하위 경로(`/sound-postcards/`)에서도 동작합니다.
- 빌드 시 CSP 메타 태그와 서비스 워커(`dist/sw.js`)가 자동 생성됩니다.
- `.github/workflows/deploy.yml`: `main` 브랜치에 푸시하면 `validate:stamps → validate:content → typecheck → test → build → size:check`를 거쳐 GitHub Pages에 배포합니다. (저장소 Settings → Pages → Source를 **GitHub Actions**로 설정)
- `.github/workflows/e2e.yml`: Chromium 전체 + Firefox·WebKit 교차 브라우저 스모크 테스트를 실행합니다.
- 마이크 권한은 HTTPS(또는 localhost)에서만 동작합니다.
- 실제 배포 후에는 iOS/Android 실기기에서 오디오 잠금 해제·오프라인 캐시·녹음 권한·IndexedDB 저장을 확인해 주세요.

## 소리·라이선스

- 현재 내장 소리 78개(기본 30 + 테마 48)는 실제 현장음이 아니라 제작팀이 직접 합성한 **개발용 예시 음원**이며 CC0-1.0으로 제공합니다. Ogg Opus 약 4.6MB + AAC 대체 파일 약 4.6MB, 개당 약 60KB입니다.
- 라이선스 원문: [`public/audio/LICENSE.md`](public/audio/LICENSE.md)
- 실제 현장음으로 교체하는 절차: [`docs/DATA_GUIDE.md`](docs/DATA_GUIDE.md) · 실제 현장음 파일럿 12개 절차·템플릿: [`docs/REAL_PACK_PILOT.md`](docs/REAL_PACK_PILOT.md)
- 설계 문서: [`docs/design/sound-postcards.md`](docs/design/sound-postcards.md) · 구현 계획: [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
- 업데이트 내역: [`docs/UPDATELOG.md`](docs/UPDATELOG.md) (앱 홈의 ‘업데이트 내역’ 버튼에서도 볼 수 있음)

## Phase 5 확장 및 개선 (v0.2.0·v0.3.0·v0.4.0)

- **구현함 (v0.2.0)**: 테마 소리 팩 4종(바다 소리 12·숲과 새 12·도시의 하루 12·축제와 음악 12, 팩별 우표첩·여행·라이선스), 내 소리 카드 PNG, 학교 소리 포스터 PNG(최근 5개·A4 가로 비율, 오프라인 반출용), 소리 감상 노트(로컬 저장·해설 비교), 교사용 수업 카드(40분 흐름)와 인쇄용 활동지(인쇄 창에서 PDF 저장), 내 우표 일기 달력.
- **구현함 (v0.3.0)**: 한국어·English 언어 설정(설정 → 언어). 동적 UI 문구(`src/i18n/index.ts`), 우표 78개 제목·힌트·해설·감상 포인트(`src/data/stamp-translations.ts`), 권역·무늬·장소 유형·라이선스·태그·국가/도시·제작자/수정 내역, 날짜·달력·감상 노트·내 소리·카드 PNG 문구, 도움말·업데이트 내역·교사용 수업 카드·활동지·라이선스 표까지 영어로 표시합니다. 언어 선택은 기기에 저장되며, 홈 외 화면은 동적 import로 분할해 첫 화면 전송량을 줄였습니다.
- **구현함 (v0.4.0)**: 수업 모드(`#/classroom`)·수업 자료 확장·수업 꾸러미 HTML, 내 소리 검색·정렬·저장 용량·녹음 다듬기·포트폴리오(`#/portfolio`), 백업·복원(JSON), 테마 팩 오프라인 저장, 앱 설치 안내, 새 버전 알림, 기기 진단 정보, 글자 크기 3단계·고대비·강제 색상, 자세히 듣기(0.75×·구간 반복), 선택형 심화 나라 맞히기, AAC(.m4a) 대체 오디오, `validate:content`·`size:check`·Firefox/WebKit 스모크 테스트, 실제 현장음 파일럿 절차·템플릿(`docs/REAL_PACK_PILOT.md`).
- **이번에 넣지 않음(외부 실행 필요)**: 실제 현장음 파일럿 녹음·검수, 교사·학생 파일럿, 청각장애·난청 학생 포함 실사용자 접근성 점검, 쉬운글(Easy Read) 감수, 추가 언어(원어민 검수). 자세한 내용은 [`docs/IMPROVEMENT_PLAN.md`](docs/IMPROVEMENT_PLAN.md) 참고.
