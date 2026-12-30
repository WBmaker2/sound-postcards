# 10초 소리 우표 구현 계획

- 작성일: 2026-12-30
- 근거 문서: `docs/design/sound-postcards.md` (v0.1)
- 상태: Phase 1~3 구현·배포 완료 + Phase 4 개발용 예시 팩(합성음) 대체 완료 + Phase 5 확장(테마 팩 4종·감상 노트·내 소리 카드/포스터 PNG·교사용 수업 카드·내 우표 달력) v0.2.0 + 다국어(영어) UI·우표 해설 번역 v0.3.0 + 개선·발전 방향 구현(수업 모드·수업 자료/꾸러미·내 소리 검색/다듬기/포트폴리오·백업/복원·테마 오프라인·설치/업데이트/진단·접근성/자세히 듣기/나라 맞히기·AAC 대체 파일·검증 강화) v0.4.0 구현·배포. 실제 현장음 파일럿 녹음·검수와 교사/학생 파일럿은 외부 실행 필요
- 배포: 정적 빌드(GitHub Pages 대응 설정 포함). 실제 원격 배포는 별도 요청 시 진행

---

## 1. 구현 범위

| 구분 | 포함 여부 | 내용 |
| --- | --- | --- |
| Phase 1 | 포함 | 우표 스키마·검증 스크립트·개발 예시 팩 30개, 홈·듣기·힌트·4지선다 추리·해설 카드·오늘의 소리 우표 |
| Phase 2 | 포함 | 우표첩(30칸·권역 필터·상세·초기화), 세계 소리 여행 5문제·결과 요약, 수집·설정 로컬 저장, 라이선스·출처 화면 |
| Phase 3 | 포함 | 내 10초 소리 녹음·메타 입력·IndexedDB·미리 듣기·편집·삭제, 설정 화면, PWA 오프라인·오프라인 소리 팩 저장, 접근성, 단위·E2E 테스트 |
| Phase 4 | 개발용 대체 | 라이선스가 명확한 **자체 합성 예시 음원 30개**(CC0-1.0)로 팩 구성. 모든 카드·라이선스 화면에 `예시 소리` 배지. 실제 현장음 수집·검수는 별도 작업으로 남김 |
| Phase 5 | 제외 | 테마 팩, 내 소리 카드 PNG, 감상 노트, 수업 카드 PDF, 달력, 다국어, 정밀 추리, 학교 소리 포스터 |
| 배포 | 준비만 | `base: './'` 상대 경로, GitHub Pages 워크플로 파일 추가. 원격 저장소 생성·푸시·배포는 별도 승인 후 |

### 비목표 (설계 문서 그대로 지킨다)

- 서버·계정·업로드·공유·좋아요·댓글 없음
- 위치 권한·GPS·지도 타일 없음
- 음성 인식·자동 태깅·AI 없음
- 점수·랭킹·보상·가챠 없음, "정확히 찾은 수"는 세션 메모리에만 존재하고 저장하지 않음

---

## 2. 기술 스택과 프로젝트 구조

- Vite + TypeScript(strict), Vanilla TS + CSS. 런타임 외부 라이브러리 0개
- HTMLAudioElement 기반 단일 플레이어(한 번에 하나만 재생, 볼륨 반영, 종료·오류 이벤트)
- Web Audio `AnalyserNode`는 녹음 중 입력 레벨 표시에만 사용
- MediaRecorder + getUserMedia(녹음 시작 버튼에서만 권한 요청)
- IndexedDB `sound-postcards` / `mySounds` (내 우표 Blob·메타, 최대 20개)
- localStorage (`sound-postcards:v1:collection`, `:settings`, `:packCacheState`)
- Service Worker(빌드 시 Vite 플러그인으로 생성): 앱 셸 precache, 오디오는 `sound-pack-v1` 캐시에 첫 청취 시 또는 전체 저장 시 캐시
- 테스트: Vitest(단위) + fake-indexeddb, Playwright(Chromium E2E, 가짜 마이크 플래그)
- 폰트: 시스템 폰트만 사용(외부 폰트·CDN 없음), 아이콘·지도 SVG는 자체 제작

### 파일 구조 (설계 문서 7.2 기준 + 보강)

```
sound-postcards/
├── index.html
├── package.json / tsconfig.json / vite.config.ts / vitest.config.ts / playwright.config.ts
├── .gitignore / .github/workflows/deploy.yml
├── public/
│   ├── favicon.svg, icons/icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
│   ├── manifest.webmanifest
│   └── audio/stamps/*.ogg (30), audio/LICENSE.md
├── scripts/
│   ├── generate-audio.mjs      # 합성 예시 음원 30개 + 파형 피크 생성
│   ├── generate-icons.py       # PWA 아이콘 PNG 생성(Pillow, 개발용 스크립트)
│   └── validate-stamps.mjs     # 팩·오디오 파일 검증(ffprobe 가능 시 실제 길이 확인)
├── src/
│   ├── main.ts
│   ├── app/ (router, store, modal, offline, update-log 데이터)
│   ├── domain/ (types, regions, stamps, quiz, collection, my-sounds, settings, waveform)
│   ├── data/ (stamps-pack.ts, waveforms.ts, updates.ts, map-geometry.ts)
│   ├── audio/ (player.ts, waveform.ts, recorder.ts)
│   ├── storage/ (idb.ts, local.ts)
│   ├── ui/ (home, quiz-view, listen-card, explanation-card, region-map, album, my-sounds, licenses, settings, help, update-log-modal, toast, dom)
│   └── styles/main.css
├── tests/unit/*.test.ts, tests/e2e/sound-postcards.spec.ts, tests/e2e/accessibility.spec.ts
└── docs/ (design/, IMPLEMENTATION_PLAN.md, DATA_GUIDE.md, UPDATELOG.md)
```

---

## 3. 데이터 설계

### 3.1 내장 팩 (30개)

- 6권역 × 5개, ID는 `east-asia-01` … `oceania-05` 형식, 오디오는 `/audio/stamps/<id>.ogg` 규칙
- 권역별 배분: 자연/물가 2 · 도시/시장 1~2 · 교통/축제/동물/일상 1 (고정관념을 피하는 도시·자연·일상 소재)
- 모든 항목에 제목(≤24자)·힌트(≤50자)·해설(≤160자)·감상 포인트(≤70자)·태그 2~3개·라이선스·제작자·수정 내역
- 개발 예시 팩이므로 제목·국가·도시에 모두 `예시`를 포함하고 `isSample: true`, 라이선스는 자체 합성음이므로 `CC0-1.0`
- 파형 피크 120개를 0~255 문자열로 인코딩해 `src/data/waveforms.ts`에 내장(번들 크기 절약)

### 3.2 검증 규칙 (`npm run validate:stamps`)

| 항목 | 규칙 |
| --- | --- |
| 팩 | `format === "sound-postcards"`, `version === 1`, `stamps.length === 30`, 권역별 5개, ID 고유, `isSample` 일관 |
| 길이 | 제목 ≤24, 힌트 ≤50, 해설 ≤160, 감상 포인트 ≤70, 태그 2~3개(허용 목록) |
| 허용값 | `region`, `placeType`, `license`, `tags`, `country`/`city` 비어 있지 않음 |
| 라이선스 | `CC-BY-4.0`은 `creator`·`https://` `sourceUrl` 필수, `written-consent`는 `consentRecordId` 필수, 기타는 `sourceUrl` 있으면 `https://` |
| 오디오 | `/audio/stamps/*.ogg|*.mp3`만, 파일 존재, 크기 ≤ 120KB, `durationSec` 8~10, ffprobe 있으면 실제 길이 8~10초·모노 확인 |
| 예시 팩 | `isSample: true`면 모든 제목·국가·도시에 `예시` 포함 |
| 금칙어 | 지역·민족 비하, 재난·전쟁·빈곤 소비 표현, 식별 가능한 개인 이름 금지 목록 검사 |

`validateStampPack(raw, audioInfo?)`는 런타임·스크립트 공용. 파일 존재·용량은 `audioInfo` 맵을 넘길 때만 검사하고, 실제 오디오 검증은 스크립트가 담당한다.

### 3.3 추리·수집

- `todayStamp(stamps, localDate)`: 날짜 문자열 FNV-1a 해시 % 우표 수
- `pickSessionStamps(stamps, collection, count, seed)`: 시드 RNG(mulberry32)로 권역 내부를 섞고, 6권역 라운드로빈으로 미수집 우표를 먼저 채운 뒤 부족하면 수집한 우표로 보충. 세션 내 중복 없음
- `buildChoices(stamp, stamps, seed)`: 정답 + 서로 다른 다른 권역 3개를 시드로 뽑아 셔플, `{id, label}` 4개
- `checkGuess(stamp, regionId)`: 권역 일치 여부(알 수 없는 값은 오답)
- 듣기 횟수(추리 단계 2회)는 세션 메모리 상태로만 관리, 새로고침 시 초기화
- **수집 시점**: 해설 카드에 도달하는 순간 `collection`에 추가(중복 없음, `collectedAt` 기록). `우표첩에 붙이기` 버튼은 붙임 확인 토스트 후 다음 문제/결과/우표첩으로 이동
- 세션 결과(정확히 찾은 수·모은 수)는 저장하지 않음

### 3.4 내 우표

- 메타 검증(제목 1~24자 필수, 설명 ≤80자, 태그 1~3개 허용 목록, 장소 메모 ≤30자, 길이 1~10초)
- 최대 20개: 21번째 저장 시 가장 오래된 우표를 지울지 2차 확인 → 확인 시 삭제 후 저장, 취소 시 초안 유지
- `QuotaExceededError`(및 유사 저장 공간 오류) → 안내 문구 표시, 초안 유지
- IndexedDB를 쓸 수 없으면 "이 브라우저에서는 내 우표를 저장할 수 없어요. 미리 듣기만 가능해요." 안내, 내장 우표는 정상 동작
- 삭제·전체 삭제 시 레코드와 Blob URL 해제, 2차 확인

---

## 4. 화면·상태 설계

### 4.1 라우터

| 해시 | 화면 |
| --- | --- |
| `#/home` | 홈(오늘의 우표, 우표첩 진행, 시작 버튼들) |
| `#/quiz?mode=today` | 오늘의 우표 듣기·추리 |
| `#/quiz?mode=trip` | 세계 소리 여행(5문제) — 세션은 메모리, 없으면 홈으로 안내 |
| `#/result` | 여행 결과 요약(메모리 세션) |
| `#/album` | 우표첩(30칸, 권역 필터, 상세 모달, 초기화, 내 우표 보기) |
| `#/my` | 내 10초 소리 기록(녹음→꾸미기→저장, 목록·재생·편집·삭제) |
| `#/licenses` | 라이선스·출처 |
| `#/settings` | 설정(볼륨·글자·테마·모션·오프라인 소리 팩·내 우표 전체 삭제·데이터 안내) |

### 4.2 홈

- 헤더: 브랜드, `설정`, `?`(도움말 모달)
- 오늘의 소리 우표 카드: 로컬 날짜 표시, 권역 색 실루엣 지도, 아직 안 모았으면 `오늘의 우표 듣기 →`(btn-pulse), 모았으면 `오늘의 우표 다시 보기`
- 우표첩 진행 `N / 30` + 권역별 칩
- `세계 소리 여행 시작`(btn-pulse, primary), `우표첩 보기`, `내 10초 소리 기록`
- 유틸리티: `라이선스·출처`, `업데이트 내역`(모달), `도움말`
- 오프라인 상태 표시(오프라인일 때 "오프라인 모드 · 저장된 소리와 해설로 활동할 수 있어요")

### 4.3 듣기·추리 화면

- 헤더: `← 홈`, 제목(`세계 소리 여행 · 1 / 5` 또는 `오늘의 소리 우표`), 여행은 `그만두기`(확인 모달)
- 듣기 카드: `소리 듣기 (2 / 2)` 버튼(남은 횟수 표시, 재생 중에는 `정지`), 파형 캔버스(정적 실루엣 + 재생 진행 오버레이), 남은 시간 `0:07`, `aria-live` 상태 알림
- 재생 실패: 오프라인이면 "소리를 아직 이 기기에 저장하지 않았어요…", 그 외 "소리를 불러오지 못했어요. 힌트와 해설로 계속해요."
- 힌트 토글(기본 접힘), `소리를 못 들어요 · 힌트로 계속`(텍스트 모드: 힌트 펼침 + 안내)
- 4지선다 `role="radiogroup"` 큰 버튼 4개(권역 색·패턴·이름), 320px에서 2×2, 키보드 선택(Enter/Space, 방향키 이동)
- `건너뛰고 해설 보기` 링크(배지 없이 수집)
- 응답 즉시 채점 → 해설 카드로 포커스 이동
- 해설 카드: 결과 배너("정확히 찾았어요!" / "아쉽지만 이 소리의 고향은 ○○예요" / 건너뜀 안내), 제목·국가·도시, `다시 듣기`(무제한), 파형, 해설, 감상 포인트, 태그, 출처·라이선스·수정 내역, `예시 소리` 배지, 단순화 지도 안내, `우표첩에 붙이기 → 다음 우표`(today는 `우표첩에서 보기`, 마지막은 `결과 보기`)

### 4.4 우표첩

- 30칸 우표 모양 그리드(권역별 5칸씩 묶음), 권역 필터 `전체` + 6권역(N/5)
- 모은 우표: 권역 배지·제목·국가/도시 텍스트, 클릭 시 상세 모달(재생·해설·출처·라이선스, 빼기 없음)
- 안 모은 우표: `?` 실루엣 + "아직 모으지 않은 우표" 텍스트, 클릭 불가(aria-disabled)
- `내 우표 보기 (N)`, `오프라인 소리 팩 저장`(진행률), `우표첩 초기화`(2차 확인, 내 우표는 유지)

### 4.5 내 10초 소리 기록

- 상단 고지: "이 기기에만 저장돼요 · 서버로 보내지 않아요" + 안전 안내
- 녹음: `녹음 시작 (최대 10초)` → 권한 요청 → `녹음 중 0:04 / 0:10` + 입력 레벨 막대·`정지` → 10초 자동 정지
- 1초 미만: "너무 짧아요. 1초 이상 녹음해 주세요." 재시도, 총 3회 시도 후 `새로 시작`
- 미리 듣기(단일 플레이어), 제목·설명·태그(1~3개 칩)·장소 메모, 글자 수 카운터, `내 우표로 저장`
- 저장 후 목록 `내 우표 (N / 20)`: 재생, 편집(모달), 삭제(2차 확인), `전체 삭제`(2차 확인)
- 마이크 미지원·권한 거부: "마이크를 쓸 수 없어요…" 안내 + 내장 우표로 이동 버튼

### 4.6 라이선스·출처 / 설정 / 모달

- 라이선스: 예시 팩 안내 배너, 30개 우표 표(제목·권역·국가/도시·라이선스·기여자·출처 URL·수정), 앱 사용 음원 라이선스 요약, 지도·아이콘 자체 제작, 시스템 폰트, 개발 도구만 오픈 소스임을 명시
- 설정: 볼륨 0~100(기본 70), 글자 크기(기본/크게), 테마(밝게/어둡게), 모션 줄이기, 오프라인 소리 팩 저장(상태 N/30·진행률·재시도), 내 우표 전체 삭제, 설정 초기화(2차 확인), 데이터 저장 위치 안내
- 공용 확인 모달: `role="dialog" aria-modal="true"`, 포커스 트랩, `Esc` 닫기, 배경 클릭 닫기, 열기 전 포커스 복원
- 홈의 `업데이트 내역` 버튼 → `docs/UPDATELOG.md` 기반 모달(날짜별 목록, 최신순)

---

## 5. 오디오·PWA 설계

### 5.1 플레이어 (`src/audio/player.ts`)

- 모듈 단일 `Audio` 요소, `playClip(src)` 호출 시 이전 재생 정지 후 새로 재생
- 상태 이벤트(`loading/playing/paused/ended/error`)와 진행 시간(rAF, 모션 줄이기 시 `timeupdate`) 구독
- 볼륨은 설정 값/100을 재생 시작 시 반영
- 오류 시 오프라인 여부·캐시 여부로 안내 문구 구분
- 화면 이동·새 재생 시 `stopClip()`

### 5.2 녹음 (`src/audio/recorder.ts`)

- `isRecordingSupported()`: `navigator.mediaDevices.getUserMedia` + `window.MediaRecorder` 확인
- `startRecording(maxSec, handlers)`: `getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}})` → `MediaRecorder` MIME 우선순위(`audio/webm;codecs=opus`, `audio/mp4`, `audio/ogg;codecs=opus`) → 청크 수집 → `Date.now()` 기준 10초 타이머 자동 정지 → Blob
- `RecordingSession`: `stop()`(Blob 반환), `cancel()`, `elapsedMs()`, `onLevel`(AnalyserNode RMS), 모든 트랙 `track.stop()`
- 페이지 이탈·라우트 변경 시 `cancel()`

### 5.3 파형

- 생성 스크립트가 각 오디오의 피크 120개(0~255)를 만들어 `waveforms.ts`에 저장
- 캔버스: 장치 픽셀 비율 반영, 막대 실루엣 + 재생 비율까지 색 채움, 모션 줄이기면 정적 표시 + 진행 막대(트랙)
- 접근성: `role="img"`, 파형 형태를 말로 설명하는 `aria-label`(예: "10초 파형, 가운데에서 소리가 커졌다가 잦아들어요")

### 5.4 서비스 워커·오프라인

- 빌드 시 `dist/sw.js` 생성:
  - `PRECACHE`: `./`, `index.html`, JS/CSS/아이콘/manifest/`sw.js` 제외. **오디오(`/audio/stamps/`)는 제외**해 초기 로드를 가볍게 유지
  - `CACHE_NAME = sound-postcards-<hash>`, 활성화 시 이전 앱 셸 캐시 삭제. 오디오 캐시 `sound-pack-v1`은 유지
  - navigation: 네트워크 우선, 실패 시 캐시 `index.html`
  - 오디오 요청: `sound-pack-v1` 캐시 우선 → 없으면 Range 없는 네트워크 요청으로 전체 응답을 받아 캐시 저장 → 오프라인 실패 시 504
  - 그 외 정적 자원: 앱 셸 캐시 우선
  - 메시지: `CACHE_PACK`(30개 순차 저장, 진행 상황 브로드캐스트), `PACK_STATUS`(캐시된 개수 응답)
- 앱의 `오프라인 소리 팩 저장`: 서비스 워커에 `CACHE_PACK` 요청, 진행률 `N / 30` 표시, 실패 항목은 `다시 시도` 제공. 저장된 개수는 설정·우표첩에서 표시
- CSP(빌드 시 메타 태그 주입): `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'none'; base-uri 'none'; form-action 'none'` — 페이지에서 `fetch`를 쓰지 않고 서비스 워커 메시지로 캐시를 다룬다

---

## 6. 단계별 작업 목록

### Phase 0 — 준비
- [x] `package.json`, TypeScript/Vite/Vitest/Playwright 설정, `.gitignore`
- [x] `docs/IMPLEMENTATION_PLAN.md`(이 문서), `docs/DATA_GUIDE.md`

### Phase 1 — 우표·추리
- [x] 합성 예시 음원 30개 생성(오디오 8~10초, Ogg Opus 48kbps 모노, ≤120KB, 50ms 페이드, 피크 -3dBFS) + 파형 피크
- [x] `stamps-pack.ts` 30개 데이터, `validate-stamps.mjs`, `validateStampPack`·`todayStamp`
- [x] `regions.ts`(권역 정의·색·패턴), `map-geometry.ts`(학습용 단순화 SVG), `region-map.ts`
- [x] `quiz.ts`(시드 RNG, 문제 선택, 보기 생성, 채점), `collection.ts`
- [x] `player.ts`, `waveform.ts`
- [x] 홈(오늘의 우표·진행·시작 버튼·도움말·업데이트 내역), 듣기·추리 화면, 해설 카드, 결과 화면
- [x] 단위 테스트: stamps, quiz, collection, waveform

### Phase 2 — 우표첩·여행·라이선스·설정 저장
- [x] `store.ts`(설정·수집 로드/저장/구독), `local.ts`(손상 JSON 방어)
- [x] 우표첩(30칸·필터·상세 모달·진행·초기화 2차 확인)
- [x] 세계 소리 여행 5문제·결과 요약(저장 없음)
- [x] 라이선스·출처 화면, 설정 화면(볼륨·글자·테마·모션·데이터 안내·설정 초기화)
- [x] `modal.ts`(포커스 트랩·Esc), `toast.ts`
- [x] 단위 테스트: settings, local 저장 손상 JSON

### Phase 3 — 내 소리·PWA·접근성·검증
- [x] `my-sounds.ts`(검증·태그·정리), `idb.ts`, `recorder.ts`, `my-sounds.ts` UI
- [x] `offline.ts`, Vite 서비스 워커/CSP 플러그인, `manifest.webmanifest`, 아이콘 PNG
- [x] 오프라인 소리 팩 저장 UI(설정·우표첩), 오프라인 안내 문구
- [x] 접근성: 랜드마크·스킵 링크·포커스 표시·aria-live·키보드·reduced-motion·다크 테마·320px 2×2
- [x] CSS 디자인 시스템(종이·우표·여행 일지 테마, 6권역 색·패턴, 다크 테마)
- [x] 단위 테스트: my-sounds, idb(fake-indexeddb)
- [x] E2E: 오늘의 우표 추리→수집, 2회 제한, 오답 수집, 여행 5문제 결과, 우표첩, 내 소리 녹음·저장·삭제, 권한 거부, 오프라인, 키보드·320px·reduced-motion, 접근성 점검
- [x] `npm run validate:stamps && npm run typecheck && npm test && npm run build && npm run test:e2e`
- [x] 초기 전송량(gzip) 100KB 이하 확인, 첫 화면 로드·오디오 크기 점검
- [x] ego-browser로 실제 화면 점검(모바일 폭·다크 테마·녹음 흐름)
- [x] `docs/UPDATELOG.md` 갱신

---

## 7. 테스트 계획

### 단위 (Vitest)

| 파일 | 핵심 케이스 |
| --- | --- |
| `stamps.test.ts` | 정상 30개, 개수 불일치, ID 중복, 길이 초과, 허용 밖 권역·장소·라이선스, CC-BY 필수값 누락, written-consent 동의 ID 누락, `isSample` 예시 누락, 금칙어, 오디오 정보(존재·용량) 위반, durationSec 범위, `todayStamp` 재현성·분포·1개 처리 |
| `quiz.test.ts` | 5개 중복 없음, 미수집 우선, 권역 라운드로빈, 전부 수집 시 전체에서 선택, 보기 4개·정답 포함·다른 권역·중복 없음, 시드 재현, `checkGuess` 정답/오답/알 수 없는 권역 |
| `collection.test.ts` | 중복 추가 없음, 권역별 N/5 합 30, 수집 시각, 초기화, 손상 데이터 방어 |
| `my-sounds.test.ts` | 제목·설명·태그·장소 메모 검증, 태그 1~3개, 최대 20개·가장 오래된 것 판별, 1초 미만 거부, 용량 초과 오류 판별, 메타 편집 검증 |
| `waveform.test.ts` | 피크 개수·범위 -1~1, 빈 버퍼 방어, 인코딩/디코딩 왕복, 파형 설명 문구 |
| `settings.test.ts` | 기본값, 볼륨·글자·테마·모션 저장·복원, 손상 JSON 기본값 |
| `idb.test.ts` | fake-indexeddb로 저장·목록(최신순)·수정·삭제·전체 삭제, 상한 관련 정리 |

### E2E (Playwright, Chromium)

1. 홈 오늘의 우표: 클릭 전 재생 없음 → 듣기 → 힌트 → 4지선다 → 해설·출처·라이선스 → 붙이기 → 우표첩 1/30 → 새로고침 후 유지
2. 듣기 2회 소진 후 버튼 비활성, 해설 카드 `다시 듣기` 가능
3. 오답 선택: 정답 권역 안내 문구 + 수집됨
4. 세계 소리 여행 5문제 → 결과 요약(정확히 찾은 수·모은 수), 점수 저장 없음(새로고침 시 초기화)
5. 우표첩: 권역 필터, 잠긴 우표 텍스트, 모은 우표 상세·재생, 초기화 2차 확인, 내 우표는 유지
6. 가짜 마이크: 녹음 10초 자동 정지 → 미리 듣기 → 제목·태그 입력 → 저장 → 목록 → 새로고침 유지 → 편집 → 삭제 2차 확인
7. 마이크 권한 거부: 안내·녹음 비활성, 내장 우표 기능 정상
8. 오프라인: 앱 셸·메타·해설·추리 동작, 캐시 안 된 오디오 안내, 외부 네트워크 요청 0건
9. 키보드만으로 추리·수집 완료, 320px 보기 2×2, reduced-motion 파형 정적 표시
10. 접근성 자동 점검: 이름 없는 컨트롤·레이블 없는 입력·중복 ID·설명 없는 SVG 0건

### 수동·콘텐츠 점검

- 30개 우표 라이선스·출처·수정 내역이 실제 파일과 일치(모두 예시 배지·CC0)
- 힌트·해설에 지역 비하·재난 소비·식별 가능한 개인 정보 없음
- 실제 기기(iOS/Android) 마이크 권한·IndexedDB·오프라인 동작은 배포 후 확인 항목으로 남김

---

## 8. 성능·보안·개인정보 점검

- 초기 전송량(gzip): JS+CSS+HTML+매니페스트 합계 100KB 이하 목표, 오디오는 요청 시 로드
- 오디오 30개 합계 3.6MB 이하(각 ≤120KB, 10초 Opus 48kbps ≈ 60KB)
- 외부 요청 0건: 폰트·이미지·스크립트·분석 도구 없음, CSP로 `connect-src 'none'`
- 모든 사용자 입력 텍스트는 `textContent`로만 렌더, 길이 제한은 입력 속성 + 도메인 검증 이중 적용
- 마이크는 `녹음 시작` 클릭 시에만 요청, 10초 자동 정지, 화면 이탈 시 트랙 정지
- 내 우표는 IndexedDB에만 저장하며 내보내기·업로드 기능 없음

---

## 9. 위험과 대응

| 위험 | 대응 |
| --- | --- |
| CSP `connect-src 'none'` 때문에 페이지에서 `fetch` 불가 | 오프라인 소리 팩 저장·현황 조회를 서비스 워커 메시지로 처리 |
| `<audio>` Range 요청(206)은 Cache API에 저장 불가 | 서비스 워커가 오디오 요청을 가로채 Range 없는 전체 요청으로 받아 저장 후 응답 |
| Vite 개발 서버에는 서비스 워커가 없음 | 오프라인 저장 버튼은 서비스 워커 미지원 시 안내만 표시(빌드 미리보기·배포에서 정상 동작) |
| iOS Safari MediaRecorder MIME 차이 | `audio/webm;codecs=opus` → `audio/mp4` → `audio/ogg;codecs=opus` 순 지원 여부 확인 후 사용 |
| 합성 예시 음원의 품질·현장감 한계 | 모든 화면에 `예시 소리` 배지, 라이선스 화면·`LICENSE.md`에 합성음 명시, Phase 4에서 실녹음 교체 전제 |
| 오프라인 첫 로드(서비스 워커 설치 전) | 첫 방문은 온라인 필수, 설치 후 오프라인 동작. 오프라인 상태 표시 제공 |
| 테스트 환경 오디오 재생 | Chromium 실제 오디오 재생 + 필요 시 `HTMLMediaElement` 상태 확인, 실패 시 원인 분석 후 모킹 |

---

## 10. 완료 기준 (Definition of Done)

- [x] `npm run validate:stamps` 통과(30개, 라이선스·길이·용량·길이(초) 규칙)
- [x] `npm run typecheck` 통과
- [x] `npm test` 전체 통과
- [x] `npm run build` 성공, 초기 전송량(gzip) 100KB 이하
- [x] `npm run test:e2e` 전체 통과
- [x] 설계 문서 3.1 MVP 체크리스트 전 항목 동작
- [x] `docs/DATA_GUIDE.md`, `docs/UPDATELOG.md`, `public/audio/LICENSE.md` 작성
- [x] 실제 브라우저(ego-browser) 화면 점검 및 문제 없음
- [x] GitHub 저장소(`WBmaker2/sound-postcards`) 생성·`main` 푸시·GitHub Pages 배포 — https://wbmaker2.github.io/sound-postcards/

---

## 11. Phase 5 확장 구현 결과 (v0.2.0)

| 항목 | 상태 | 내용 |
| --- | --- | --- |
| 테마 소리 팩 4종 | 완료 | 바다 소리 12 · 숲과 새 12 · 도시의 하루 12 · 축제와 음악 12 (합성 예시 음원 48개, CC0-1.0, 팩별 `packId`·우표첩·여행·라이선스·검증) |
| 내 소리 카드 PNG | 완료 | 우표 모양 카드 이미지(제목·파형·설명·태그·장소 메모·날짜·길이), 기기에만 저장 |
| 소리 감상 노트 | 완료 | ‘들리는 요소 3가지’ + ‘떠오르는 장면’ 로컬 저장, 해설 카드·우표 상세 창에서 해설과 비교 |
| 교사용 수업 카드·활동지 | 완료 | 40분 흐름(도입·전개·정리), 배려·안전 안내, 인쇄용 활동지(A4 인쇄 CSS, 인쇄 창에서 PDF 저장) |
| 내 우표 일기 달력 | 완료 | 월 달력·날짜별 기록·이전/다음 달·그날의 소리 재생 |
| 학교 소리 지도(오프라인 반출) | 완료 | 최근 내 우표 5개를 A4 가로 비율 PNG 포스터로 저장 |
| 다국어 UI(영어) | 완료 (v0.3.0) | 우표 78개 번역과 UI 문자열 전면 교체 — 아래 12절 참고 |
| 정밀 추리 모드(국가 선택) | 보류 | 국가별 데이터·검수가 충분할 때 구현 |

### Phase 5 검증 (v0.2.0)

- `npm run validate:stamps`: 5개 팩 · 우표 78개 · 오디오 4.53MB 통과
- `npm test`: 단위 테스트 117개 통과(8개 파일, `phase5.test.ts` 포함)
- `npm run test:e2e`: Playwright Chromium E2E 23개 통과(테마 여행·감상 노트·카드/포스터 PNG 다운로드·달력·교사 카드·테마 라이선스·접근성 점검 확대)
- `npm run build`: 성공, 첫 화면 전송량 gzip 약 88KB(목표 100KB 이하)

---

## 12. 다국어(영어) 구현 결과 (v0.3.0)

| 항목 | 상태 | 내용 |
| --- | --- | --- |
| 언어 설정 | 완료 | 설정 → 언어(한국어/English), 기본 한국어, `Settings.language` 저장·복원, `html lang`·화면 제목·오프라인 안내·건너뛰기 링크 갱신 |
| UI 문자열 | 완료 | `src/i18n/index.ts`의 `ko` 기준 `MessageKey` + `en` 동일 키(컴파일 타임 누락 검출), `t(key, vars)` / `tIn(lang, key, vars)` |
| 우표 번역 | 완료 | 5개 팩 78개 우표의 제목·힌트·해설·감상 포인트(`src/data/stamp-translations.ts`), 국가·도시 토큰 `PLACE_EN` |
| 라벨·날짜 | 완료 | 권역·무늬·장소 유형·라이선스·태그·제작자·수정 내역·팩 이름, 홈 날짜·달력 월/요일/날짜·내 우표 날짜, 내 소리 검증·녹음 길이 안내, 파형 설명 |
| 긴 콘텐츠 | 완료 | 교사용 수업 카드·활동지(`teacher-content.ts`), 도움말(`help-content.ts`), 업데이트 내역 `itemsEn`, 라이선스 표·앱 라이선스 안내, 카드/포스터 PNG 문구 |
| 코드 분할 | 완료 | 홈 외 화면을 동적 `import()`로 분리, 서비스 워커가 모든 조각 미리 캐시(오프라인 유지) |
| 정밀 추리 모드(국가 선택) | 보류 | 국가별 데이터·검수가 충분할 때 구현 |

### v0.3.0 검증

- `npm run validate:stamps`: 5개 팩 · 우표 78개 · 오디오 4.53MB 통과
- `npm test`: 단위 테스트 127개 통과(9개 파일, `tests/unit/i18n.test.ts` 10개 추가)
- `npm run test:e2e`: Playwright Chromium E2E 26개 통과(영어 전환 전체 흐름·영어 320px·영어 접근성 점검 추가)
- `npm run build`: 성공, 첫 화면 전송량 gzip 약 80KB(HTML 1.1 + CSS 12.6 + JS 66.3, 나머지 화면은 동적 조각) — 목표 100KB 이하

---

## 13. 개선·발전 방향 구현 결과 (v0.4.0)

상세 계획과 외부 실행 항목은 `docs/IMPROVEMENT_PLAN.md` 참고.

| 항목 | 상태 | 내용 |
| --- | --- | --- |
| 수업 모드 | 완료 | `#/classroom`: 바로 열기, 활동 타이머, 모둠 순서, 수업 흐름 단계 타이머 |
| 수업 자료 확장 | 완료 | 변형 수업 3종, 교과별 팁 5종, 활동지 자기 점검·같은 소리 다른 감상, 수업 꾸러미 HTML |
| 내 소리 강화 | 완료 | 검색·정렬·저장 용량·녹음 다듬기(16kHz WAV)·인쇄용 포트폴리오(`#/portfolio`) |
| 백업·복원 | 완료 | JSON 파일(우표첩·테마·노트·내 우표 오디오·설정), 형식 검증·2차 확인 |
| 오프라인·PWA | 완료 | 테마 팩 오프라인 저장, 설치 버튼, 새 버전 배너, 기기 진단 정보 |
| 접근성·듣기 | 완료 | 글자 크기 3단계, 고대비·강제 색상, 0.75×·A-B 반복, 심화 나라 맞히기 |
| 오디오 호환 | 완료 | AAC(.m4a) 대체 파일 78개 + Opus 미지원 브라우저 자동 선택 |
| 검증·CI | 완료 | `validate:content`, `size:check`, Chromium 전체 + Firefox·WebKit `@cross-browser` |
| 실제 현장음 파일럿 | 외부 실행 필요 | 절차·템플릿(`docs/REAL_PACK_PILOT.md`) 준비. 실제 녹음·검수 전이므로 합성 예시 표기 유지 |
| 교사·학생 파일럿 / 실사용자 접근성 / 쉬운글 / 추가 언어 | 외부 실행 필요 | `docs/IMPROVEMENT_PLAN.md` 2.2절 |

### v0.4.0 검증

- `npm run validate:stamps`: 5개 팩·78개 우표·Ogg/AAC 대체 파일·LICENSE.md 통과
- `npm run validate:content`: 우표 78개 영어 번역·PLACE_EN·한/영 UI 사전 키·자리표시자 통과
- `npm test`: 단위 테스트 137개(10개 파일) 통과
- `npm run test:e2e`: Chromium 전체 + Firefox·WebKit 교차 브라우저 스모크 통과
- `npm run build`: 성공, `npm run size:check`: 첫 화면 전송량 gzip 약 90KB(목표 100KB 이하)
