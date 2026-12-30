# 10초 소리 우표 — 음원 수집·라이선스·검수 절차 (DATA_GUIDE)

이 문서는 내장 우표 팩(`src/data/stamps-pack.ts`, `public/audio/stamps/`, `public/audio/LICENSE.md`)에 들어가는 소리를
**어떻게 고르고, 편집하고, 확인하고, 게시하는지**를 정리한 절차서입니다.

- 관련 문서: `docs/design/sound-postcards.md` §4.3, `docs/IMPLEMENTATION_PLAN.md`
- 검증 명령: `npm run validate:stamps`
- 현재 상태: **개발용 예시 팩** — 기본 팩 30개 + 테마 소리 팩 4종(각 12개) = 78개 소리는 모두 제작팀이 직접 합성한 예시 음원(실제 현장음 아님, CC0-1.0)
- `public/audio/LICENSE.md`는 `npm run license:generate`로 5개 팩 전체를 다시 만들 수 있습니다.

---

## 1. 기본 원칙

1. **라이선스가 분명한 소리만** 싣습니다. 출처·라이선스·기여자(제작자)가 확인되지 않는 파일은 커밋하지 않습니다.
2. **허용 라이선스는 네 가지뿐**입니다.
   - `CC0-1.0` — 퍼블릭 도메인 기증 (출처 URL은 가능하면 기록)
   - `PD` — 퍼블릭 도메인 (출처 URL은 가능하면 기록)
   - `CC-BY-4.0` — 저작자 표시 필요 (`creator`, `https://` `sourceUrl` **필수**, 수정 내역 표시)
   - `written-consent` — 녹음 제공자의 명시적 서면 동의 (`consentRecordId` **필수**, 레포 내부 문서에 동의 기록 보관)
3. **지역·문화를 존중합니다.** 지역·민족을 웃음거리·희화화하는 표현, 재난·전쟁·빈곤을 소비하는 소재, 식별 가능한 개인 목소리·이름은 쓰지 않습니다.
4. **모든 수정을 밝힙니다.** 10초 이내 편집, 시작·끝 50ms 페이드, 피크 -3dBFS 음량 정규화, Opus 48kbps 모노 인코딩(또는 MP3 64kbps).
5. **소리 없이도 이해되게 씁니다.** 힌트 1문장(≤50자), 해설 2~3문장(≤160자), 감상 포인트 1문장(≤70자)을 모든 우표에 씁니다. 힌트에는 정답 권역 이름을 직접 넣지 않습니다.

---

## 2. 작업 순서 (요약)

1. 후보 수집 (라이선스 확인이 쉬운 음원)
2. 라이선스·출처 증빙 정리
3. 10초 편집·정규화·인코딩
4. 파형 피크 생성 및 데이터 작성
5. 사실 확인(2인) + 문화 존중 검수
6. `LICENSE.md` 갱신, `npm run validate:stamps` 통과
7. PR 체크리스트 확인 후 게시

---

## 3. 1단계 — 후보 수집

### 좋은 출처

- **자체 녹음 + 서면 동의**: 학교·지역 공원·집 근처의 빗소리, 발소리, 물소리 등. 사람을 특정할 수 없는 소리를 우선합니다.
  - 녹음 전 동의서(또는 학교 공용 기기 사용 규정)에 용도(비영리 교육용 앱, 편집·정규화, CC-BY 또는 CC0 게시)를 적고 보관합니다.
  - 동의 기록 ID 예: `CONSENT-2027-001` → 우표 데이터의 `consentRecordId`에 적고, 내부 동의 문서(비공개)에 같은 ID로 보관합니다.
- **CC0 / 퍼블릭 도메인 아카이브**: Freesound의 CC0 음원, 공공기관·박물관·도서관의 퍼블릭 도메인 기록 등.
  - 각 파일의 원본 페이지 URL과 라이선스 표시를 캡처해 둡니다.
- **CC-BY 4.0 음원**: 저작자·출처 URL·변경 사실을 모두 표시할 수 있을 때만 사용합니다.

### 쓰지 않는 것

- 라이선스 표기가 없는 파일, "무료"라고만 적힌 다운로드, 재배포가 금지된 스트리밍 음원
- 개인 목소리가 또렷하게 들리거나 이름·집 주소·학교 이름을 알 수 있는 소리
- 타인의 문화를 희화화하거나 재난·전쟁·빈곤을 소재로 삼는 소리
- 큰 소리(사이렌 근접, 폭죽 등)로 놀라게 할 수 있는 소리

---

## 4. 2단계 — 라이선스 증빙

| 라이선스 | `creator` | `sourceUrl` | 추가 필드 | 비고 |
| --- | --- | --- | --- | --- |
| `CC0-1.0` | 필수 | 선택(`https://`) | — | 출처를 아는 경우 기록 권장 |
| `PD` | 필수 | 선택(`https://`) | — | 퍼블릭 도메인 근거(연도·기관)를 `modifiedNote` 또는 `sourceUrl`로 |
| `CC-BY-4.0` | **필수** | **필수** | — | 앱 화면·LICENSE.md에 저작자 표시와 "수정: …" 병기 |
| `written-consent` | 필수 | 선택 | `consentRecordId` **필수** | 동의 문서 원본은 레포 밖 비공개 보관, ID만 데이터에 기록 |

> `npm run validate:stamps`가 위 표를 검사합니다. `validateStampPack` 단위 테스트도 같은 규칙을 확인합니다.

---

## 5. 3단계 — 10초 편집·정규화·인코딩

### 목표 규격

| 항목 | 규격 |
| --- | --- |
| 길이 | 8~10초 (현재 예시 팩은 10초, 컨테이너 실측 약 9.99초) |
| 파일 형식 | `.ogg` (Ogg Opus 48~64kbps 모노) 또는 `.mp3` (64kbps 모노) + 같은 이름의 `.m4a` AAC 48kbps 모노 대체 파일(iOS Safari 등 Opus 미지원 브라우저용) |
| 파일 크기 | 각 파일 120KB 이하 (10초 Opus/AAC 48kbps ≈ 60KB) |
| 페이드 | 시작 50ms 페이드 인, 끝 50ms 페이드 아웃 |
| 음량 | 피크 -3dBFS 정규화, 갑작스러운 큰 소리 없음 |
| 경로/이름 | `public/audio/stamps/<id>.ogg` (예: `europe-03.ogg`, `audioSrc: "/audio/stamps/europe-03.ogg"`) |

### 편집 예시 (ffmpeg)

```bash
# 1) 원본에서 10초 구간을 자르고, 50ms 페이드 인/아웃, 피크 -3dBFS 정규화 (2-pass loudnorm 대신 단순 gain)
ffmpeg -y -ss 00:00:12 -t 10 -i source.wav \
  -af "afade=t=in:st=0:d=0.05,afade=t=out:st=9.95:d=0.05,volume=0dB" \
  -ar 48000 -ac 1 -c:a pcm_s16le edit.wav

# 2) 피크 측정 후 -3dBFS가 되도록 gain 조정 (예: max_volume이 -8.2dB이면 +5.2dB)
ffmpeg -i edit.wav -af volumedetect -f null - 2>&1 | grep -E "max_volume|mean_volume"
ffmpeg -y -i edit.wav -af "volume=5.2dB" normalized.wav

# 3) Ogg Opus 48kbps 모노로 인코딩
ffmpeg -y -i normalized.wav -c:a libopus -b:a 48k -vbr off -ac 1 -application audio \
  -compression_level 10 -map_metadata -1 public/audio/stamps/europe-03.ogg

# 4) iOS Safari 등 Opus 미지원 브라우저용 AAC(.m4a) 대체 파일 — 모든 .ogg에 대해 한 번에 생성
npm run audio:fallbacks
```

- 편집으로 원본의 어떤 부분을 잘랐는지 `modifiedNote`에 적습니다. 예: `"10초 편집(00:12~00:22), 50ms 페이드, -3dBFS 음량 정규화"`.
- 예시 팩은 합성이므로 `"합성 예시 음원 10초 편집, 50ms 페이드, -3dBFS 음량 정규화"`로 적습니다.

### 파형 피크

`src/data/waveforms.ts`(기본 팩 30개)와 `src/data/theme-waveforms.ts`(테마 팩 48개)에는 각 우표의 파형 피크 120개(클립 피크 기준 0~255, base64)가 들어 있습니다.
현재는 `node scripts/generate-audio.mjs`와 `node scripts/generate-theme-audio.mjs`가 합성과 함께 생성합니다. 실제 현장음으로 바꿀 때는 같은 방식으로
오디오의 피크를 계산해 `WAVEFORMS[<id>]`(기본 팩) 또는 `THEME_WAVEFORMS[<id>]`(테마 팩) 항목을 같은 base64 형식(120바이트)으로 바꿔 주면 됩니다.

```js
// 예: 120버킷 최대 진폭 → 0~255 바이트 → base64
// (원본 샘플에서 computePeaks를 적용하고 255를 곱해 반올림)
```

파형이 없거나 깨져도 앱은 0으로 채운 파형을 보여 주고 활동은 그대로 됩니다.

---

## 6. 4단계 — 우표 데이터 작성

`src/data/stamps-pack.ts`의 `stamps` 배열에 항목을 추가·수정합니다. 필드와 제한은 `src/domain/stamps.ts`와 같습니다.

```ts
{
  id: 'europe-03',                 // 권역 접두 + 두 자리 번호, 고유
  title: '…',                      // ≤ 24자 (예시 팩은 "예시" 포함)
  region: 'europe',                // east-asia | southeast-south-asia | europe | africa | americas | oceania
  country: '포르투갈', city: '리스본',
  placeType: 'water',              // nature | street | market | water | transport | festival | animal | daily
  audioSrc: '/audio/stamps/europe-03.ogg',
  durationSec: 9.9,                // 8~10
  hint: '…',                       // ≤ 50자, 정답 권역 이름은 넣지 않기
  description: '…',                // ≤ 160자, 2~3문장, 사실에 근거
  listeningPoint: '…',             // ≤ 70자
  tags: ['물결', '거리'],           // 2~3개, STAMP_TAG_OPTIONS 안에서
  license: 'CC-BY-4.0',           // 네 가지 중 하나
  creator: '…',                    // 기여자/기관
  sourceUrl: 'https://…',          // CC-BY는 필수, 가능하면 https
  recordedAt: '2026-06',           // 선택, YYYY 또는 YYYY-MM
  modifiedNote: '10초 편집, 50ms 페이드, -3dBFS 음량 정규화',
  isSample: false,                 // 실제 배포 팩은 false
}
```

### 6권역 균형

- 6개 권역 × 5개 = 30개를 유지합니다.
- 각 권역에 자연(2)·도시/거리 또는 시장(1)·물가/시장(1)·교통/동물/축제/일상(1)을 고르게 배분해 고정관념을 피합니다.
- 도시·자연·일상의 소리를 균형 있게 담고, 같은 나라·도시에 쏠리지 않게 합니다.

### 테마 소리 팩 (Phase 5)

- `src/data/theme-packs.ts`에 4종(바다 소리 12 · 숲과 새 12 · 도시의 하루 12 · 축제와 음악 12)이 있습니다.
- 각 팩은 별도 `packId`(`theme-ocean-v1`, `theme-forest-v1`, `theme-city-v1`, `theme-festival-v1`)를 갖고, 12개 우표가 6개 권역에 2개씩 들어 있습니다.
- 우표 ID는 `theme-ocean-01` … 처럼 팩을 알 수 있는 접두사를 쓰고, 오디오는 기본 팩과 같은 `public/audio/stamps/<id>.ogg` 규칙을 따릅니다.
- 테마 팩 우표첩은 기본 우표첩과 다른 localStorage 키(`sound-postcards:v1:collection:<packId>`)에 저장되고, 라이선스·검증 규칙(길이·라이선스·예시 표시·금칙어·오디오 용량)은 기본 팩과 같습니다.
- 예시 음원은 `scripts/generate-theme-audio.mjs`가 합성하며, 실제 현장음으로 교체할 때도 위와 같은 라이선스·검수 절차를 그대로 적용합니다.

### 영어 번역 (v0.3.0)

- 우표를 추가·수정하면 `src/data/stamp-translations.ts`의 `STAMP_TRANSLATIONS_EN`에 같은 ID로 `title`·`hint`·`description`·`listeningPoint` 네 필드의 영어 번역을 넣습니다. 제목은 예시 팩에서 `"Sample · …"`로 시작합니다.
- 새 나라·도시 이름 조각이 생기면 같은 파일의 `PLACE_EN`에 영문 표기를 추가합니다. `country`·`city`는 `" · "`로 이어 적고, 조각마다 `PLACE_EN` 항목이 있어야 합니다.
- 태그는 데이터의 한국어 표준값을 그대로 두고 `src/i18n/content.ts`의 `STAMP_TAG_EN`(우표 태그)·`MY_TAG_KEYS`(내 우표 태그)에서 화면 표기만 바꿉니다. 새 태그를 추가하면 두 곳의 영어 이름도 함께 넣습니다.
- `npm test`의 `tests/unit/i18n.test.ts`가 5개 팩 78개 우표의 번역 누락·위치 이름 조각 누락·한국어 잔존 여부를 검사합니다.
- 화면에 새 문구를 넣을 때는 `src/i18n/index.ts`의 `ko`에 키를 추가하고 `en`에 같은 키의 영어 문구를 넣습니다(타입이 누락을 잡습니다). 교사용 수업 카드·활동지는 `src/data/teacher-content.ts`, 도움말은 `src/data/help-content.ts`, 업데이트 내역은 `src/data/updates.ts`의 `itemsEn`에 언어별로 적습니다.

### 문장 작성 팁

- **힌트**: 듣기 전 상상할 수 있는 감각 단어로 씁니다. "물결이 규칙적으로 부딪히는 소리"처럼요. 정답 권역·국가 이름은 넣지 않습니다.
- **해설**: "무엇이 들리는지 + 어떤 상황인지"를 2~3문장으로 씁니다. 확인되지 않은 사실을 단정하지 않습니다.
- **감상 포인트**: "무엇과 무엇을 비교해 들어 보세요"처럼 구체적인 듣기 과제를 씁니다.
- **금칙어**: `src/domain/stamps.ts`의 `FORBIDDEN_TERMS`(빈곤·가난·전쟁·재난·미개·야만 등)는 검증에서 거부됩니다. 사람을 동정하거나 희화화하는 표현도 쓰지 않습니다.

---

## 7. 5단계 — 사실 확인(2인)과 문화 존중 검수

### 사실 확인 (2인)

- [ ] 국가·도시·장소 유형이 실제 녹음 장소와 맞는가?
- [ ] 해설에 적은 소리 요소(예: "트램 종소리", "딱따구리")가 실제 파일에서 들리는가?
- [ ] `recordedAt`·`modifiedNote`·`license`·`creator`·`sourceUrl`이 원본 파일·기록과 일치하는가?
- [ ] 한 사람이 작성하고, 다른 한 사람이 원본 파일을 직접 듣고 대조했는가?

### 문화 존중 검수

- [ ] 특정 지역·민족을 웃음거리·희화화·미개하게 묘사하지 않는가?
- [ ] 재난·전쟁·빈곤·질병을 소재로 소비하지 않는가?
- [ ] 식별 가능한 개인 목소리·이름·집 주소·학교 이름이 들어 있지 않은가?
- [ ] 종교·의례 소리를 상업적으로 소비하거나 맥락을 왜곡하지 않았는가? (필요 시 사용하지 않음)
- [ ] 지역을 하나의 고정관념으로만 표현하지 않았는가? (예: 아프리카 권역에 자연·시장·교통·축제를 고루 배분)

---

## 8. 6단계 — 라이선스 문서와 검증

1. `public/audio/LICENSE.md`의 우표별 표에 새 항목(또는 수정 내용)을 반영합니다. 모든 ID가 빠짐없이 들어가야 합니다.
2. `src/data/stamps-pack.ts`의 `licenseSummary`와 `isSample`을 실제 상태에 맞게 고칩니다.
3. 검증과 테스트를 실행합니다.

```bash
npm run validate:stamps   # 팩·라이선스·길이·오디오 파일(.ogg+.m4a 용량, ffprobe 실제 길이·모노·비트레이트) 검사
npm run validate:content  # 78개 우표 영어 번역·PLACE_EN·한/영 UI 사전 키·자리표시자 검사
npm run typecheck
npm test
npm run build
npm run size:check        # 첫 화면 전송량(gzip) 100KB 예산 검사
npm run test:e2e          # Chromium 전체 + Firefox·WebKit 교차 브라우저 스모크
```

`validate:stamps`가 확인하는 것 (기본 팩 30개 + 테마 팩 4종 × 12개 = 5개 팩 전체):

- `format`/`version`, 개수(기본 30개·권역별 5개, 테마 12개), 팩 ID·우표 ID 고유, `audioSrc` 형식
- 제목(≤24)·힌트(≤50)·해설(≤160)·감상 포인트(≤70), `placeType`·`tags`(2~3개) 허용값
- 라이선스별 필수 필드, `sourceUrl` https, `recordedAt` 형식
- `isSample: true`면 제목·국가·도시에 `"예시"` 포함
- 금칙어
- 오디오 파일 존재, Ogg/MP3와 AAC(.m4a) 대체 파일 모두 120KB 이하, (ffprobe가 있으면) 실제 길이 8~10초, 모노, opus/mp3, 비트레이트(권장 48~64kbps 범위 밖이면 경고)
- `public/audio/LICENSE.md`에 모든 우표 ID가 기록되어 있는지
- `validate:content`는 우표 78개 영어 번역 4필드(한글 잔존·예시 접두사 포함), `PLACE_EN` 위치 조각, 한국어·영어 UI 사전 키와 `{자리표시자}` 일치를 확인합니다.

---

## 9. 예시 팩을 실제 현장음 팩으로 교체할 때

> 실제 현장음 파일럿 12개 전용 절차·검수 서명표·템플릿은 [`docs/REAL_PACK_PILOT.md`](REAL_PACK_PILOT.md)와 [`docs/templates/field-pack-pilot.json`](templates/field-pack-pilot.json)에 있습니다. 먼저 파일럿 12개로 절차를 검증한 뒤 전체 팩으로 넓히는 것을 권장합니다.

1. 30개 실제 음원을 위 절차대로 모으고 검수합니다.
2. `public/audio/stamps/`의 파일을 실제 음원으로 바꾸고 `src/data/stamps-pack.ts`의 `stamps`·`licenseSummary`·`isSample`을 갱신합니다.
   - `isSample: false`로 바꾸면 제목·국가·도시의 `"예시"` 요구는 사라지지만, 실제 제목·국가·도시를 정확히 적어야 합니다.
   - 예시 팩의 합성 스크립트(`scripts/generate-audio.mjs`)는 실제 음원과 섞지 않도록 파일을 따로 보관하거나 제거합니다.
3. `src/data/waveforms.ts`의 파형 피크를 실제 파일에 맞게 갱신합니다.
4. `public/audio/LICENSE.md`를 실제 출처 표로 다시 작성합니다.
5. 화면의 `예시 소리` 배지는 `isSample` 값에 따라 자동으로 사라집니다. 라이선스 화면의 예시 팩 안내 배너도 `pack.isSample`로 자동으로 숨겨집니다. 테마 팩(`src/data/theme-packs.ts`)도 같은 방식으로 교체하고 `npm run license:generate`로 `LICENSE.md`를 다시 만드세요.
   - 실제 현장음 제목·해설로 바꿀 때 `src/data/stamp-translations.ts`의 영어 번역과 `PLACE_EN`(실제 국가·도시 영문 표기), `README`·`docs/UPDATELOG.md` 등 안내 문구의 ‘합성 예시’ 표현도 함께 고칩니다. 예시 접두사 `"Sample · "` 검사는 예시 팩에만 해당합니다.
6. 앱 버전과 `docs/UPDATELOG.md`·`CHANGELOG.md`를 갱신하고, 배포 후 실제 기기에서 10초 클립 품질·볼륨·갑작스러운 큰 소리가 없는지 확인합니다.

---

## 10. PR 체크리스트

- [ ] 새/수정 우표의 라이선스가 네 가지 중 하나이고 증빙이 있다
- [ ] CC-BY는 `creator`·`sourceUrl`·수정 내역이 모두 있다
- [ ] written-consent는 `consentRecordId`가 있고 비공개 동의 기록과 연결된다
- [ ] 식별 가능한 개인 정보·목소리가 없다
- [ ] 문화 존중 검수와 2인 사실 확인을 마쳤다
- [ ] `public/audio/LICENSE.md`를 갱신했다
- [ ] `npm run validate:stamps && npm run typecheck && npm test && npm run build`가 통과한다 (E2E 포함)
- [ ] 화면에 `예시 소리` 배지(예시 팩) 또는 실제 출처 표기가 올바로 보인다
- [ ] `STAMP_TRANSLATIONS_EN`·`PLACE_EN`에 새 우표·위치의 영어 번역이 있고, `tests/unit/i18n.test.ts`가 통과한다
