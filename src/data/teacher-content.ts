import type { Language } from '../i18n';

export interface TeacherStep {
  time: string;
  phase: string;
  title: string;
  paragraphs: string[];
  tipsLabel: string;
  tips: string[];
}

export interface TeacherVariant {
  name: string;
  time: string;
  summary: string;
  items: string[];
}

export interface TeacherSubjectTip {
  subject: string;
  tip: string;
}

export interface TeacherWorksheet {
  kicker: string;
  title: string;
  name: string;
  group: string;
  date: string;
  guide: string;
  colLabel: string;
  soundCols: string[];
  caption: string;
  rows: Array<{ label: string; lines: number }>;
  questionsTitle: string;
  questions: string[];
  compareTitle: string;
  comparePrompt: string;
  selfChecksTitle: string;
  selfChecks: string[];
  summaryTitle: string;
  summaryPrompt: string;
}

export interface TeacherContent {
  topNote: string;
  printTop: string;
  kicker: string;
  title: string;
  lead: string;
  actions: { today: string; trip: string; my: string; print: string; classroom: string; kit: string };
  printNote: string;
  kitNote: string;
  goalsHeading: string;
  goalsTitle: string;
  goals: string[];
  infoTitle: string;
  info: Array<{ term: string; text: string }>;
  flowHeading: string;
  steps: TeacherStep[];
  variantsHeading: string;
  variants: TeacherVariant[];
  subjectsHeading: string;
  subjects: TeacherSubjectTip[];
  careHeading: string;
  careCols: Array<{ title: string; items: string[] }>;
  extendHeading: string;
  extendItems: string[];
  worksheet: TeacherWorksheet;
  footnote: string;
}

export const TEACHER_CONTENT: Record<Language, TeacherContent> = {
  ko: {
    topNote: '40분 수업',
    printTop: '활동지 인쇄',
    kicker: '교실에서 바로 쓰는 40분 수업',
    title: '세계의 10초 소리를 듣고, 우리 교실의 10초 소리를 기록해요',
    lead: '‘10초 소리 우표’는 세계의 짧은 현장음을 듣고 권역을 추리해 우표처럼 모으는 듣기 활동 앱이에요. 정답을 맞히지 못해도 해설을 보면 우표가 붙기 때문에, 점수 경쟁 없이 소리에 집중하고 서로의 감상을 나눌 수 있어요.',
    actions: {
      today: '오늘의 우표 열기',
      trip: '세계 소리 여행 열기',
      my: '내 소리 기록 열기',
      print: '활동지 인쇄 / PDF로 저장',
      classroom: '수업 모드 열기',
      kit: '수업 꾸러미 HTML 내려받기',
    },
    printNote:
      '인쇄 창에서 프린터 대신 ‘PDF로 저장’을 고르면 활동지를 PDF 파일로 보관할 수 있어요. 인쇄할 때는 수업 카드와 버튼이 빠지고 활동지만 A4로 깔끔하게 나와요.',
    kitNote:
      '수업 꾸러미 HTML은 인터넷 없이 브라우저에서 열어 인쇄할 수 있는 수업안·활동지 파일이에요. 파일은 이 기기에서만 만들어지고 어디에도 전송되지 않아요.',
    goalsHeading: '배움 목표와 준비물',
    goalsTitle: '배움 목표',
    goals: [
      '10초 소리에 집중해 들리는 요소를 두 가지 이상 말하고 적을 수 있어요.',
      '소리를 듣고 권역이나 장소를 추리하며 근거를 들어 설명할 수 있어요.',
      '세계 여러 지역의 일상 소리를 존중하며 듣고, 내 주변의 소리를 직접 기록할 수 있어요.',
    ],
    infoTitle: '수업 정보',
    info: [
      { term: '대상', text: '초등 3학년 ~ 고등학생 · 사회·음악·영어·다문화 수업' },
      { term: '시간', text: '40분 (도입 5분 · 전개 15분 + 12분 · 정리 8분)' },
      { term: '준비물', text: '인터넷이 되는 기기(모둠별 1대 권장), 스피커 또는 이어폰, 인쇄한 활동지(선택)' },
      { term: '계정·설치', text: '없음. 브라우저에서 주소만 열면 되고, 내 우표는 기기에만 저장돼요.' },
    ],
    flowHeading: '40분 수업 흐름',
    steps: [
      {
        time: '5분',
        phase: '도입',
        title: '오늘의 소리 우표로 귀 열기',
        paragraphs: [
          '‘오늘의 소리 우표’를 함께 듣고, 어떤 장소의 소리인지 자유롭게 상상해 말해 봅니다.',
          '소리는 ‘소리 듣기’를 눌렀을 때만 나오고, 추리 단계에서는 두 번까지 들을 수 있어요.',
        ],
        tipsLabel: '교사 팁',
        tips: [
          '스피커 볼륨을 미리 확인하고, 소리를 못 듣는 학생에게는 ‘힌트 보기’와 파형을 함께 보여 주세요.',
          '정답을 서두르지 말고 “무엇이 들렸나요?”를 먼저 묻습니다.',
        ],
      },
      {
        time: '15분',
        phase: '전개',
        title: '세계 소리 여행 5문제로 권역 추리하기',
        paragraphs: [
          '개인 또는 모둠별로 ‘세계 소리 여행’을 시작해 5문제를 풉니다. 정답 여부와 상관없이 해설 카드에 도달하면 우표가 우표첩에 붙어요.',
          '보기를 고르기 전에 “물소리가 들려서 물가일 것 같아요”처럼 근거를 한 문장으로 말하게 합니다.',
        ],
        tipsLabel: '교사 팁',
        tips: [
          '틀렸을 때는 “아쉽지만 이 소리의 고향은 ○○예요”라는 안내를 읽고, 해설에서 소리의 요소를 찾아 발표합니다.',
          '조용한 교실이나 소리를 듣기 어려운 학생은 ‘소리를 못 들어요 · 힌트로 계속’을 안내하세요.',
        ],
      },
      {
        time: '12분',
        phase: '전개',
        title: '우리 교실 10초 소리 녹음하기',
        paragraphs: [
          '모둠마다 기기 1대씩 ‘내 10초 소리 기록’을 열어 교실 주변의 소리를 최대 10초 동안 녹음합니다.',
          '제목·설명·태그(1~3개)·장소 메모를 붙여 ‘내 우표’로 저장하고, 감상 노트에 들리는 요소 3가지와 떠오르는 장면을 적습니다.',
        ],
        tipsLabel: '교사 팁',
        tips: [
          '사람 목소리, 이름, 집 주소처럼 개인을 알 수 있는 내용은 담지 않도록 녹음 전에 꼭 안내합니다. 교실 소리는 가글 소리·책장 넘기는 소리·연필 소리처럼 사람을 특정할 수 없는 것으로 골라요.',
          '녹음은 이 기기의 브라우저에만 저장되고 서버로 전송되지 않습니다. 공용 기기는 수업 후 ‘전체 삭제’를 눌러 주세요.',
          '녹음은 3번까지 다시 시도할 수 있고, 10초가 되면 저절로 멈춰요.',
        ],
      },
      {
        time: '8분',
        phase: '정리',
        title: '감상 나누기와 활동지 정리',
        paragraphs: [
          '활동지를 마무리하며 가장 인상 깊었던 소리와 까닭을 모둠별로 나눕니다.',
          '내 우표에서 ‘카드 PNG’를 눌러 나만의 소리 카드를 만들고, ‘학교 소리 포스터’로 학급의 소리를 모아 볼 수 있어요.',
        ],
        tipsLabel: '교사 팁',
        tips: [
          '활동지의 ‘들어 볼 점’과 친구의 감상 노트를 비교하며 “같은 소리도 다르게 들릴 수 있다”는 점을 이야기해 보세요.',
          '수업이 끝나면 공용 기기의 내 우표를 지우고, 기기를 정리합니다.',
        ],
      },
    ],
    variantsHeading: '짧게·주제별로 바꿔 쓰기',
    variants: [
      {
        name: '5분 워밍업',
        time: '5분',
        summary: '수업 시작이나 쉬는 시간 뒤에 귀를 여는 짧은 활동이에요.',
        items: [
          '오늘의 소리 우표를 함께 듣고 “무엇이 들렸나요?”에 한 가지씩 말해요.',
          '권역을 하나 골라 손을 들거나 가리키게 하고, 정답과 해설은 한 줄만 읽어요.',
          '소리를 못 듣는 학생은 힌트와 파형만 보고 참여해요.',
        ],
      },
      {
        name: '20분 활동',
        time: '20분',
        summary: '세계 소리 여행 5문제와 내 소리 녹음 1개를 묶은 짧은 수업이에요.',
        items: [
          '모둠별로 세계 소리 여행 5문제를 풀고 해설에서 들리는 요소를 찾아요. (12분)',
          '모둠마다 교실 소리 1개를 10초 이내로 녹음해 ‘내 우표’로 저장해요. (6분)',
          '가장 인상 깊었던 소리 한 가지를 모둠별로 나눠요. (2분)',
        ],
      },
      {
        name: '주제 수업',
        time: '40분',
        summary: '테마 소리 팩 하나를 골라 주제를 깊게 들여다보는 수업이에요.',
        items: [
          '바다 소리 12, 숲과 새 12, 도시의 하루 12, 축제와 음악 12 중 주제를 골라요.',
          '테마 팩 우표를 들으며 “이 소리가 나는 장소는 어떤 모습일까?”를 상상해 그려요.',
          '같은 테마의 내 소리를 1개 녹음해 테마 우표첩 옆에 붙여요.',
        ],
      },
    ],
    subjectsHeading: '교과별 활용 팁',
    subjects: [
      { subject: '국어', tip: '들리는 요소를 감각 형용사로 표현하고, 해설과 비교하며 “들은 대로 쓰기”를 해요.' },
      { subject: '사회', tip: '권역을 추리한 근거를 말하고, 기후·생활 방식과 소리의 관계를 이야기해요.' },
      { subject: '음악', tip: '소리의 세기·빠르기·겹침을 파형과 함께 살펴보고, 비슷한 리듬을 몸으로 표현해요.' },
      { subject: '영어', tip: '영어 화면으로 바꿔 Listen / Hint / Listening point 문장을 읽고 따라 말해요.' },
      { subject: '다문화', tip: '서로 다른 지역의 일상 소리를 존중하며 듣고, “같은 소리도 다르게 들릴 수 있다”를 나눠요.' },
    ],
    careHeading: '배려와 안전 안내',
    careCols: [
      {
        title: '모든 학생이 참여하려면',
        items: [
          '소리를 듣기 어려운 학생에게는 ‘힌트 보기’, 파형, 해설 카드, ‘소리를 못 들어요 · 힌트로 계속’을 함께 안내해요. 소리 없이도 추리·수집·녹음 활동을 마칠 수 있어요.',
          '시끄러운 교실에서는 이어폰이나 작은 스피커를 쓰고, ‘볼륨’을 미리 맞춰 두세요.',
          '모든 우표의 해설·힌트는 사실에 근거해 쓰여 있고, 지역과 문화를 웃음거리나 고정관념으로 다루지 않아요.',
          '힌트를 보거나 틀려도 불이익이 없고, 점수·순위·등급을 저장하지 않아요.',
        ],
      },
      {
        title: '개인정보와 공용 기기',
        items: [
          '녹음에는 사람 목소리, 이름, 집 주소처럼 개인을 특정할 수 있는 내용을 담지 않게 해요. 빗소리, 발소리, 물소리, 책장 소리처럼 사람을 특정할 수 없는 소리를 고르세요.',
          '마이크는 ‘녹음 시작’을 누를 때만 켜지고 10초에 자동으로 멈추며, 녹음과 메모는 기기(IndexedDB)에만 저장되고 서버로 전송되지 않아요.',
          '공용 기기에서는 수업이 끝난 뒤 ‘내 10초 소리 기록 → 전체 삭제’로 녹음을 지워 주세요. 우표첩은 ‘우표첩 초기화’로 따로 지울 수 있어요.',
          '녹음한 소리를 카드 PNG·포스터로 저장할 때도 파일은 그 기기에만 저장되고 어디에도 업로드되지 않아요.',
        ],
      },
    ],
    extendHeading: '수업을 더 넓혀 보기',
    extendItems: [
      '테마 소리 팩(바다 소리 12 · 숲과 새 12 · 도시의 하루 12 · 축제와 음악 12)으로 주제 수업을 이어 갈 수 있어요. 홈의 ‘테마 소리 팩’에서 시작해 보세요.',
      '‘내 10초 소리 기록’에서 카드 PNG로 내 소리 카드를 만들고, ‘학교 소리 포스터’로 최근 소리 5개를 모아 A4 가로 포스터를 인쇄할 수 있어요.',
      '‘내 우표 달력’에서 날짜별로 기록한 소리를 달력으로 모아 보며 한 달 소리 일기를 만들 수 있어요.',
      '활동지를 인쇄하거나 PDF로 저장하려면 위의 ‘활동지 인쇄 / PDF로 저장’ 버튼을 누르세요.',
    ],
    worksheet: {
      kicker: '10초 소리 우표 · 활동지',
      title: '10초 소리를 듣고, 세상을 적어 보아요',
      name: '이름',
      group: '반·모둠',
      date: '날짜',
      guide: '소리를 듣고 떠오르는 것을 먼저 적은 뒤, 해설을 읽으며 맞는지 확인해 보세요. 틀려도 괜찮아요.',
      colLabel: '적는 칸',
      soundCols: ['소리 1', '소리 2', '소리 3'],
      caption: '소리 3가지를 듣고 제목, 권역과 근거, 들리는 요소, 떠오르는 장면을 적는 활동지 표',
      rows: [
        { label: '제목', lines: 1 },
        { label: '어느 권역일까요? (근거도 함께)', lines: 2 },
        { label: '들리는 요소 3가지', lines: 3 },
        { label: '떠오르는 장면', lines: 2 },
      ],
      questionsTitle: '생각을 펼쳐요',
      questions: [
        '가장 인상 깊었던 소리와 그 까닭을 적어 보세요.',
        '내가 직접 기록한 10초 소리를 소개해 보세요. (어디서, 무엇이 들렸나요?)',
        '틀렸지만 해설을 읽고 새로 알게 된 점을 적어 보세요.',
      ],
      compareTitle: '같은 소리, 다른 감상',
      comparePrompt: '같은 소리를 들은 친구와 떠오른 장면이 어떻게 달랐나요? 두 사람의 감상을 적어 보세요.',
      selfChecksTitle: '스스로 점검해요',
      selfChecks: [
        '들리는 요소를 두 가지 이상 말하거나 적었다.',
        '추측한 권역이나 장소의 근거를 한 문장으로 설명했다.',
        '친구의 감상이 나와 달라도 존중하며 들었다.',
        '녹음에 사람을 특정할 수 있는 내용을 담지 않았다.',
      ],
      summaryTitle: '한 줄 정리',
      summaryPrompt: '오늘의 10초 소리 우표에서 기억에 남는 한 가지',
    },
    footnote: '활동지를 다 적었다면 ‘내 우표 달력’이나 ‘내 10초 소리 기록’으로 이어서 기록해 보세요.',
  },
  en: {
    topNote: '40-minute lesson',
    printTop: 'Print Worksheet',
    kicker: 'A ready-to-use 40-minute lesson',
    title: 'Listen to 10 seconds from the world, then record 10 seconds of your classroom',
    lead: 'Sound Postcards is a listening app where students hear short field sounds from around the world and guess their region to collect them like stamps. Because reading the explanation always earns the stamp, everyone can focus on listening and share what they noticed — no score competition.',
    actions: {
      today: 'Open Today’s Stamp',
      trip: 'Open World Sound Trip',
      my: 'Open My Sounds',
      print: 'Print Worksheet / Save as PDF',
      classroom: 'Open Classroom Mode',
      kit: 'Download Lesson Kit HTML',
    },
    printNote:
      'In the print dialog, choose “Save as PDF” instead of a printer to keep the worksheet as a PDF. Printing hides the lesson card and buttons and prints only the worksheet on A4.',
    kitNote:
      'The Lesson Kit HTML is a lesson plan and worksheet you can open and print in a browser without internet. The file is made only on this device and never sent anywhere.',
    goalsHeading: 'Learning Goals & Materials',
    goalsTitle: 'Learning goals',
    goals: [
      'Focus on a 10-second sound and name or write at least two things they hear.',
      'Guess the region or place of a sound and explain the evidence for their guess.',
      'Respect everyday sounds from around the world and record sounds from their own surroundings.',
    ],
    infoTitle: 'Lesson info',
    info: [
      { term: 'Audience', text: 'Grades 3–12 · social studies, music, English, multicultural classes' },
      { term: 'Time', text: '40 minutes (intro 5 · main 15 + 12 · wrap-up 8)' },
      { term: 'Materials', text: 'Internet-connected device (one per group suggested), speaker or headphones, printed worksheet (optional)' },
      { term: 'Accounts & install', text: 'None. Just open the address in a browser; My Sounds stay on the device.' },
    ],
    flowHeading: '40-Minute Lesson Flow',
    steps: [
      {
        time: '5 min',
        phase: 'Intro',
        title: 'Warm up ears with Today’s Sound Stamp',
        paragraphs: [
          'Listen to Today’s Sound Stamp together and invite students to imagine aloud what place it might be.',
          'Sound plays only when Listen is pressed, and guessing allows two listens.',
        ],
        tipsLabel: 'Teacher tips',
        tips: [
          'Check speaker volume first. For students who can’t hear the sound, show Show hint and the waveform.',
          'Don’t rush the answer — ask “What did you hear?” first.',
        ],
      },
      {
        time: '15 min',
        phase: 'Main',
        title: 'Guess regions on a 5-question World Sound Trip',
        paragraphs: [
          'Students play a 5-question World Sound Trip individually or in groups. Right or wrong, reaching the explanation card adds the stamp to the album.',
          'Before choosing, ask each student to give one sentence of evidence, such as “I heard water, so I think it’s waterside.”',
        ],
        tipsLabel: 'Teacher tips',
        tips: [
          'When a guess is wrong, read the “Almost! This sound’s home is …” message and find the sound elements in the explanation together.',
          'In a quiet classroom or for students who can’t listen, suggest “Can’t hear it? Continue with hints.”',
        ],
      },
      {
        time: '12 min',
        phase: 'Main',
        title: 'Record 10 seconds of your classroom',
        paragraphs: [
          'Each group opens My 10-Second Sounds on one device and records a sound around the classroom for up to 10 seconds.',
          'Add a title, description, 1–3 tags, and a place note, save it to My Sounds, then write three sound elements and a scene in Listening Notes.',
        ],
        tipsLabel: 'Teacher tips',
        tips: [
          'Before recording, remind everyone not to capture voices, names, or addresses that could identify a person. Choose sounds like a water bottle, turning pages, or pencils.',
          'Recordings stay only in this device’s browser and are never sent to a server. On shared devices, press Delete All after class.',
          'Students can re-record up to 3 times, and recording stops automatically at 10 seconds.',
        ],
      },
      {
        time: '8 min',
        phase: 'Wrap-up',
        title: 'Share reflections and finish the worksheet',
        paragraphs: [
          'Complete the worksheet and share each group’s most memorable sound and why.',
          'In My Sounds, press Card PNG to make a personal sound card, or press School Sound Poster to gather the class’s latest 5 sounds.',
        ],
        tipsLabel: 'Teacher tips',
        tips: [
          'Compare the worksheet’s listening point with classmates’ Listening Notes and talk about how the same sound can be heard differently.',
          'At the end of class, delete My Sounds on shared devices and tidy up.',
        ],
      },
    ],
    variantsHeading: 'Shorten or Focus the Lesson',
    variants: [
      {
        name: '5-Minute Warm-up',
        time: '5 min',
        summary: 'A quick listening warm-up at the start of class or after a break.',
        items: [
          'Listen to Today’s Sound Stamp together and have everyone name one thing they heard.',
          'Have students point to or call out a region, then read just one line of the explanation.',
          'Students who can’t hear the sound can join using the hint and waveform.',
        ],
      },
      {
        name: '20-Minute Activity',
        time: '20 min',
        summary: 'A short lesson combining the 5-question World Sound Trip with one recording.',
        items: [
          'Groups play the 5-question World Sound Trip and find sound elements in the explanations. (12 min)',
          'Each group records one classroom sound within 10 seconds and saves it to My Sounds. (6 min)',
          'Share one most memorable sound per group. (2 min)',
        ],
      },
      {
        name: 'Themed Lesson',
        time: '40 min',
        summary: 'Choose one Theme Sound Pack and explore a topic in depth.',
        items: [
          'Choose Ocean 12, Forest & Birds 12, City Day 12, or Festival & Music 12.',
          'Listen to theme stamps and imagine: “What does the place where this sound happens look like?” Draw it.',
          'Record one sound of your own on the same theme and add it beside the theme album.',
        ],
      },
    ],
    subjectsHeading: 'Subject Ideas',
    subjects: [
      { subject: 'Language arts', tip: 'Describe sounds with sensory words, then compare with the explanation in a “write what you heard” activity.' },
      { subject: 'Social studies', tip: 'Explain the evidence for a region guess and discuss how climate and daily life relate to sounds.' },
      { subject: 'Music', tip: 'Look at loudness, pace, and layers with the waveform, then express a similar rhythm with your body.' },
      { subject: 'English', tip: 'Switch to English UI, read Listen / Hint / Listening point aloud, and repeat the sentences.' },
      { subject: 'Multicultural education', tip: 'Listen respectfully to everyday sounds from other regions and share how “the same sound can be heard differently.”' },
    ],
    careHeading: 'Inclusion & Safety Notes',
    careCols: [
      {
        title: 'So every student can join',
        items: [
          'For students who can’t hear the sound, offer Show hint, the waveform, the explanation card, and “Can’t hear it? Continue with hints.” Guessing, collecting, and recording all work without sound.',
          'In a noisy classroom, use headphones or a small speaker and set Volume beforehand.',
          'Every explanation and hint is based on facts and treats regions and cultures with respect — never as a joke or stereotype.',
          'Seeing hints or guessing wrong has no penalty, and no scores, rankings, or grades are saved.',
        ],
      },
      {
        title: 'Privacy & shared devices',
        items: [
          'Don’t record voices, names, home addresses, or anything that could identify a person. Choose sounds like rain, footsteps, water, or turning pages.',
          'The microphone turns on only when Start Recording is pressed and stops automatically at 10 seconds. Recordings and notes stay in the device’s IndexedDB and are never sent to a server.',
          'On shared devices, delete recordings after class via My 10-Second Sounds → Delete All. The album can be cleared separately with Reset Album.',
          'Card PNGs and posters are saved only on that device and are never uploaded anywhere.',
        ],
      },
    ],
    extendHeading: 'Extend the Lesson',
    extendItems: [
      'Continue with Theme Sound Packs (Ocean 12 · Forest & Birds 12 · City Day 12 · Festival & Music 12) from the home screen.',
      'In My 10-Second Sounds, make a Card PNG for each sound, or press School Sound Poster to gather the latest 5 sounds into an A4 landscape poster to print.',
      'Use My Stamp Calendar to see recordings by date and build a month-long sound diary.',
      'To print or save the worksheet as a PDF, press Print Worksheet / Save as PDF above.',
    ],
    worksheet: {
      kicker: 'Sound Postcards · Worksheet',
      title: 'Listen for 10 seconds, write down the world',
      name: 'Name',
      group: 'Class / Group',
      date: 'Date',
      guide: 'Write what you notice first, then read the explanation to check. Wrong guesses are fine.',
      colLabel: 'Notes',
      soundCols: ['Sound 1', 'Sound 2', 'Sound 3'],
      caption: 'Worksheet table for three sounds: title, region with evidence, things you hear, and scene that comes to mind',
      rows: [
        { label: 'Title', lines: 1 },
        { label: 'Which region? (with evidence)', lines: 2 },
        { label: 'Three things you hear', lines: 3 },
        { label: 'Scene that comes to mind', lines: 2 },
      ],
      questionsTitle: 'Share your thoughts',
      questions: [
        'Which sound stayed with you most, and why?',
        'Introduce the 10-second sound you recorded. (Where was it, and what did you hear?)',
        'What did you learn from an explanation after a wrong guess?',
      ],
      compareTitle: 'Same Sound, Different Listening',
      comparePrompt: 'How did the scene in your mind differ from a friend’s? Write both of your impressions.',
      selfChecksTitle: 'Self-check',
      selfChecks: [
        'I named or wrote at least two things I heard.',
        'I explained my region or place guess with one sentence of evidence.',
        'I listened respectfully even when a friend’s impression differed from mine.',
        'My recording contains nothing that could identify a person.',
      ],
      summaryTitle: 'One-line takeaway',
      summaryPrompt: 'One thing to remember from today’s Sound Postcards',
    },
    footnote: 'Once the worksheet is done, keep going in My Stamp Calendar or My 10-Second Sounds.',
  },
};
