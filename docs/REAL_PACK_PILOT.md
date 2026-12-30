# 실제 현장음 파일럿 팩 절차 (12개)

> 현재 앱의 78개 소리는 모두 **개발용 합성 예시 음원**이며 화면·라이선스에 그렇게 표시됩니다.
> 실제 현장음으로 표기되는 음원은 아직 없습니다. 이 문서는 첫 실제 현장음 파일럿 팩 12개를 안전하게 수집·검수·교체하기 위한 절차와 템플릿입니다.

## 1. 목표와 범위

- **목표**: 기존 테마 팩 1종(12개, 6개 권역 × 2개)을 라이선스와 검수가 끝난 실제 현장음으로 교체할 수 있는지 끝까지 검증한다.
- **권장 첫 대상**: `theme-ocean-v1`(바다 소리 12) 또는 `theme-forest-v1`(숲과 새 12). 주제가 분명해 수집·검수가 쉽습니다.
- **하지 않는 것**: 합성 예시 음원을 실제 현장음처럼 표기하기, 라이선스가 불분명한 음원 섞기, 검수 없이 팩 수를 늘리기.
- **교체 전까지**: `isSample: true`와 `예시 소리` 배지, 합성 예시 안내를 그대로 유지합니다.

## 2. 수집 전 준비

- [ ] 녹음자·제공자에게 사용 목적(비영리 교육용 정적 웹 앱, 오프라인 저장·인쇄 포함)을 설명하고 라이선스 동의를 받는다.
- [ ] 허용 라이선스 중 하나를 고른다: `CC0-1.0`, `PD`, `CC-BY-4.0`, `written-consent`.
- [ ] `CC-BY-4.0`은 저작자 표시·출처 URL·변경 표시를 데이터에 넣는다. `written-consent`는 내부 동의 기록 ID(`consentRecordId`)를 남기고 원본 동의서는 저장소 밖 안전한 곳에 보관한다.
- [ ] 사람 목소리·이름·집 주소·차량 번호처럼 개인을 특정할 수 있는 소리는 녹음하지 않는다(불가피하게 들어간 경우 편집하거나 폐기).
- [ ] 소리가 나는 상황·장소·시각을 기록하고, 지역과 문화를 희화화하거나 고정관념으로 이끄는 제목·문구를 피한다.

## 3. 기술 규격

| 항목 | 기준 |
| --- | --- |
| 길이 | 8~10초 (`durationSec` 8~10, 10초 초과 금지) |
| 시작·끝 | 50ms 페이드 인/아웃, 갑작스러운 큰 소리 완화 |
| 음량 | 피크 -3dBFS 정규화 |
| 원본/배포 | `public/audio/stamps/<id>.ogg` (Ogg Opus 48kbps 모노) + 같은 이름의 `.m4a` (AAC 48kbps 모노, iOS Safari용) |
| 용량 | 파일당 120KB 이하 |
| 파형 | `npm run audio:generate` 또는 테마 생성 스크립트 규칙에 맞춰 피크 120개 갱신 |
| ID | 기존 팩 규칙(`theme-ocean-01` …) 유지, 한 팩 안에서 고유 |
| 위치 | `country`·`city`는 `"국가"` 또는 `"지역 · 국가"` 형식. `PLACE_EN`에 각 조각의 영문 표기 필수 |

`npm run audio:fallbacks`로 모든 `.ogg` 옆에 `.m4a` 대체 파일을 만든 뒤 `npm run validate:stamps`로 파일 존재·용량·길이(ffprobe 가능 시)·라이선스 문서를 확인합니다.

## 4. 데이터 작성

1. `src/data/theme-packs.ts`의 해당 팩에서 우표 12개의 필드를 갱신합니다.
   - `title`, `hint`, `description`, `listeningPoint`(한국어), `country`, `city`, `placeType`, `tags`, `license`, `creator`, `sourceUrl`, `recordedAt`, `modifiedNote`, `isSample: false`.
   - 실제 팩에서는 제목·국가·도시에 `"예시"`가 들어가지 않습니다.
   - `isSample: false`로 바꾸면 화면의 `예시 소리` 배지와 라이선스 화면의 예시 팩 배너가 자동으로 사라집니다. 팩에 섞인 예시가 하나라도 있으면 `isSample: true`를 유지합니다.
2. `src/data/stamp-translations.ts`의 `STAMP_TRANSLATIONS_EN`에 같은 ID로 영어 4개 필드(`title`, `hint`, `description`, `listeningPoint`)를 넣습니다. 실제 팩 제목은 `"Sample · "` 접두사를 붙이지 않습니다(현재 `tests/unit/i18n.test.ts`의 접두사 검사는 예시 팩 전용으로 함께 조정).
3. 새 국가·도시 조각을 `PLACE_EN`에 추가합니다.
4. `src/data/theme-packs.ts`의 `licenseSummary`를 실제 상태에 맞게 고치고 `npm run license:generate`로 `public/audio/LICENSE.md`를 다시 만듭니다.
5. `scripts/regenerate-theme-waveforms` 또는 기존 생성 흐름으로 파형 피크(`src/data/theme-waveforms.ts`)를 새 파일에 맞게 갱신합니다.
6. `npm run verify`와 `npm run test:e2e`를 통과시킵니다.
7. `docs/UPDATELOG.md`, `CHANGELOG.md`, 앱 내 업데이트 내역, README의 “합성 예시” 문구를 실제 상태에 맞게 갱신합니다.

템플릿: [`docs/templates/field-pack-pilot.json`](templates/field-pack-pilot.json) — 12개 중 1개 예시와 채워 넣을 필드 목록을 담았습니다.

## 5. 사실 확인(2인)과 문화 존중 검수

- [ ] **사실 확인 A**: 국가·도시·장소 유형이 실제 녹음 장소와 맞는가?
- [ ] **사실 확인 B**: 해설에 적은 소리 요소(예: “파도가 자갈을 굴리는 소리”)가 실제 파일에서 들리는가? 다른 사람이 파일을 독립적으로 듣고 확인한다.
- [ ] `recordedAt`, `modifiedNote`, `license`, `creator`, `sourceUrl`이 원본 파일·동의 기록과 일치하는가?
- [ ] 특정 지역·문화를 웃음거리·미개함·가난·재난 소비로 다루지 않는가?
- [ ] 같은 지역의 소리가 관광지·이국적 풍경에만 치우치지 않고 일상의 소리를 포함하는가?
- [ ] 제목·힌트·해설·영어 번역에 사실과 다른 단정이나 고정관념이 없는가?
- [ ] `npm run validate:content`와 `npm run validate:stamps`가 통과하는가?

## 6. 검수 서명표 (템플릿)

| 역할 | 이름/소속 | 날짜 | 서명/확인 |
| --- | --- | --- | --- |
| 녹음·라이선스 확인 |  |  |  |
| 사실 확인 1 |  |  |  |
| 사실 확인 2 (독립) |  |  |  |
| 문화 존중 검수 |  |  |  |
| 영어 번역 검수 |  |  |  |

## 7. 현재 상태 (2026-12-30)

- 실제 현장음 파일럿 팩: **녹음·검수 전 (미완료)** — 파일과 서명이 준비되면 위 절차대로 1단계부터 진행합니다.
- 앱은 합성 예시 팩임을 모든 카드·라이선스 화면·업데이트 내역에 명시하고 있습니다.
- 수집이 끝나면 `isSample: false`로 바꾸기 전에 이 문서의 체크리스트를 모두 채웁니다.
