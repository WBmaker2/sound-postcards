export interface UpdateEntry {
  date: string;
  items: string[];
  /** 영어 UI용 번역 (items와 같은 순서) */
  itemsEn: string[];
}

/**
 * 화면의 '업데이트 내역' 모달에 보여 주는 내용.
 * docs/UPDATELOG.md 와 같은 내용을 날짜별로 담는다 (최신 날짜가 위).
 */
export const UPDATES: UpdateEntry[] = [
  {
    date: '2026-12-30',
    items: [
      '수업 모드(발표용 큰 화면·활동 타이머·모둠 순서)와 짧게·주제별로 바꿔 쓰는 수업안, 교과별 활용 팁, 활동지 자기 점검·‘같은 소리, 다른 감상’ 칸을 더했어요.',
      '인터넷 없이 열어 인쇄하는 수업 꾸러미 HTML 내려받기와 나의 소리 포트폴리오 인쇄를 넣었어요.',
      '내 우표 검색·정렬·녹음 다듬기, 우표첩·감상 노트·내 우표·설정을 파일 하나로 백업·복원하는 기능을 넣었어요.',
      '테마 팩 오프라인 저장, 앱 설치 안내, 새 버전 알림, 기기 진단 정보, 글자 크기 아주 크게·고대비 보기, 자세히 듣기(0.75배속·구간 반복), 심화 나라 맞히기를 넣었어요.',
      '한국어와 English를 오갈 수 있는 언어 설정을 넣었어요. 화면 문구와 78개 우표의 제목·힌트·해설·감상 포인트를 영어로도 볼 수 있어요.',
      '테마 소리 팩 4종(바다 소리 12 · 숲과 새 12 · 도시의 하루 12 · 축제와 음악 12)을 새로 만들었어요. 홈의 테마 소리 팩에서 여행을 시작하고, 팩마다 12칸 우표첩을 기본 우표첩과 따로 모을 수 있어요.',
      '해설 카드와 우표 상세 창에 소리 감상 노트를 넣었어요. 들리는 요소 3가지와 떠오르는 장면을 적으면 이 기기에만 저장되고, 해설의 들어 볼 점과 비교할 수 있어요.',
      '내 우표를 우표 모양 카드 PNG로 저장하거나, 최근 5개를 모아 학교 소리 포스터 PNG(오프라인 반출용)로 만들 수 있어요.',
      '내 우표 달력에서 날짜별로 기록한 소리를 다시 듣고, 교사용 수업 카드에서 40분 수업 흐름과 인쇄용 활동지(인쇄 창에서 PDF 저장)를 쓸 수 있어요.',
      '모든 소리와 라이선스 문서를 5개 팩 78개 우표 기준으로 넓혔어요.',
      '설계 문서를 바탕으로 구현 계획을 docs/IMPLEMENTATION_PLAN.md와 docs/DATA_GUIDE.md에 정리했어요.',
      '10초 소리 우표를 처음 만들었어요. 세계 10초 소리 우표 30개(개발용 합성 예시 팩), 오늘의 소리 우표, 4지선다 권역 추리, 해설 카드, 우표첩, 세계 소리 여행을 넣었어요.',
      '내 주변의 10초 소리를 직접 녹음해 이 기기에만 저장하는 내 우표를 만들었어요. 제목·설명·태그·장소 메모를 붙이고 다시 듣거나 편집·삭제할 수 있어요.',
      '인터넷이 없어도 해설과 추리가 되도록 오프라인 앱을 준비하고, 설정과 우표첩에서 소리 30개를 한 번에 기기에 저장하는 오프라인 소리 팩 저장을 넣었어요.',
      '라이선스·출처 화면, 설정(볼륨·글자 크기·테마·모션 줄이기), 도움말, 업데이트 내역을 넣었어요. 모든 소리에 예시 소리 배지를 표시했어요.',
      '단위 테스트, 브라우저 테스트, 접근성 점검(키보드 이동·320px 2×2 보기·모션 줄이기)을 마쳤어요.',
      'GitHub Pages에 배포했어요. 이제 https://wbmaker2.github.io/sound-postcards/ 주소로 설치 없이 바로 열 수 있어요.',
      '모달 창의 닫기 버튼이 보이지 않던 문제를 고쳤어요. 이제 도움말·업데이트 내역·우표 상세 창을 화면의 × 버튼으로도 닫을 수 있어요.',
      '10초 소리 우표 설계 문서 초안을 docs/design/sound-postcards.md에 작성했어요. 세계 10초 소리 우표 30개·라이선스/출처 스키마, 듣기·추리·우표첩, 내 10초 소리 로컬 녹음을 정리했어요.',
    ],
    itemsEn: [
      'Added Classroom Mode (big-screen presenter, activity timer, group order), shorter and themed lesson variants, subject ideas, and worksheet self-check and “Same Sound, Different Listening” sections.',
      'Added a Lesson Kit HTML download you can open and print without internet, plus a printable My Sound Portfolio.',
      'Added search and sorting for My Sounds, recording trimming, and single-file backup and restore for your album, listening notes, My Sounds, and settings.',
      'Added offline saving for theme packs, install guidance, new-version notices, device diagnostics, extra-large text and high contrast, Listen Closely (0.75× speed and section loop), and an optional country challenge.',
      'Added a language setting to switch between Korean and English. The interface and all 78 stamp titles, hints, explanations, and listening points are available in English too.',
      'Added four Theme Sound Packs (Ocean 12 · Forest & Birds 12 · City Day 12 · Festival & Music 12). Start a trip from the home screen and collect each 12-stamp album separately from the main album.',
      'Added Listening Notes to the explanation card and stamp details. Write three sound elements and a scene that comes to mind; notes stay on this device and can be compared with the explanation.',
      'Save each of your sounds as a stamp-shaped Card PNG, or gather your latest 5 sounds into a School Sound Poster PNG for offline display.',
      'Replay recorded sounds by date in My Stamp Calendar, and use the Teacher Lesson Card for a 40-minute lesson flow with a printable worksheet (save as PDF from the print dialog).',
      'Expanded all sounds and license documents to 5 packs and 78 stamps.',
      'Wrote the implementation plan (docs/IMPLEMENTATION_PLAN.md) and data guide (docs/DATA_GUIDE.md) from the design document.',
      'First release of Sound Postcards: 30 world sounds (development sample pack), Today’s Sound Stamp, 4-choice region guessing, explanation cards, the album, and World Sound Trip.',
      'Added My Sounds: record a 10-second sound around you, stored only on this device, with title, description, tags, and place note plus replay, edit, and delete.',
      'Added an offline-capable app and “Save Offline Sound Pack” in Settings and the album to store all 30 sounds on this device at once.',
      'Added the Licenses & Sources screen, Settings (volume, text size, theme, reduce motion), Help, and Update History. Every sound carries a Sample sound badge.',
      'Added unit tests, browser tests, and accessibility checks (keyboard navigation, 320px 2×2 choices, reduce motion).',
      'Published on GitHub Pages at https://wbmaker2.github.io/sound-postcards/ — no install needed.',
      'Fixed a bug where the modal close (×) button wasn’t shown; Help, Update History, and Stamp Details now close with the on-screen button too.',
      'Wrote the initial design document for Sound Postcards in docs/design/sound-postcards.md: the 30-stamp schema, licenses and sources, listening and guessing, the album, and local recording.',
    ],
  },
];
