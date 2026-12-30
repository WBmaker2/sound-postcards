import type { Language } from '../i18n';

export interface HelpSection {
  title: string;
  paragraphs: string[];
}

export const HELP_SECTIONS: Record<Language, HelpSection[]> = {
  ko: [
    {
      title: '소리 듣고 추리하기',
      paragraphs: [
        '소리는 ‘소리 듣기’ 버튼을 누를 때만 재생돼요. 자동으로 재생되지 않아요.',
        '추리 단계에서는 소리를 두 번까지 들을 수 있어요. 해설 카드에 오면 ‘다시 듣기’로 몇 번이든 들을 수 있어요.',
        '보기 네 개 중 하나를 고르면 바로 정답을 알려 주고 해설 카드가 열려요. 건너뛰고 해설을 먼저 봐도 괜찮아요.',
      ],
    },
    {
      title: '소리를 못 들어도 괜찮아요',
      paragraphs: [
        '‘힌트 보기’로 듣기 전 감각 힌트를 볼 수 있고, ‘소리를 못 들어요 · 힌트로 계속’을 누르면 소리 없이도 추리할 수 있어요.',
        '해설 카드에는 어떤 소리인지 설명한 글과 들어 볼 점, 태그, 출처가 모두 들어 있어요.',
      ],
    },
    {
      title: '우표는 어떻게 모으나요?',
      paragraphs: [
        '정답을 맞혔는지와 상관없이 해설 카드에 도달하면 그 우표가 우표첩에 붙어요. 모은 우표는 30칸 우표첩에서 권역별로 볼 수 있어요.',
        '‘세계 소리 여행’은 아직 모으지 않은 우표를 중심으로 5문제를 연달아 내요. 정확히 찾은 수는 결과 화면에서만 보여 주고 어디에도 저장하지 않아요.',
      ],
    },
    {
      title: '내 10초 소리 기록',
      paragraphs: [
        '‘내 10초 소리 기록’에서 내 주변의 소리를 최대 10초 동안 녹음할 수 있어요. 마이크 권한은 ‘녹음 시작’을 누를 때만 요청하고, 10초가 되면 저절로 멈춰요.',
        '녹음과 메모는 이 기기의 브라우저 저장소(IndexedDB)에만 남고, 서버나 인터넷 어디로도 보내지 않아요.',
        '사람 목소리, 이름, 집 주소처럼 누군가를 알아볼 수 있는 내용은 담지 말아 주세요. 빗소리, 발소리, 물소리, 주방 소리처럼 사람을 특정할 수 없는 소리를 추천해요.',
      ],
    },
    {
      title: '오프라인으로 쓰기',
      paragraphs: [
        '앱을 한 번 연 뒤에는 인터넷이 없어도 해설과 추리를 이어 갈 수 있어요.',
        '소리는 한 번 들은 것부터 이 기기에 저장되고, 설정이나 우표첩의 ‘오프라인 소리 팩 저장’으로 30개를 모두 받아 둘 수 있어요. 저장하지 않은 소리는 오프라인에서 안내 문구와 함께 재생되지 않아요.',
      ],
    },
    {
      title: '테마 팩·감상 노트·달력·수업 카드',
      paragraphs: [
        '홈의 ‘테마 소리 팩’에서 바다 소리 12, 숲과 새 12, 도시의 하루 12, 축제와 음악 12를 따로 모을 수 있어요. 기본 우표첩과 저장 공간이 분리되어 있어요.',
        '해설 카드와 우표 상세 창의 ‘소리 감상 노트’에 들리는 요소 3가지와 떠오르는 장면을 적어 두면 이 기기에만 저장되고, 해설의 ‘들어 볼 점’과 비교할 수 있어요.',
        '‘내 10초 소리 기록’에서 내 우표를 카드 PNG로 저장하거나 최근 5개를 ‘학교 소리 포스터’로 만들 수 있고, ‘내 우표 달력’에서 날짜별로 모아 볼 수 있어요.',
        '선생님은 ‘교사용 수업 카드’에서 40분 수업 흐름과 인쇄용 활동지(‘PDF로 저장’ 포함)를 쓸 수 있어요.',
      ],
    },
    {
      title: '언어 바꾸기',
      paragraphs: [
        '설정의 ‘언어’에서 한국어와 English를 고를 수 있어요. 화면 문구와 우표의 제목·힌트·해설·감상 포인트가 고른 언어로 바로 바뀌고, 선택은 이 기기에 저장돼요.',
      ],
    },
    {
      title: '키보드로 쓰기',
      paragraphs: [
        'Tab·Shift+Tab으로 이동하고, Enter 또는 Space로 선택해요. 보기 네 개 사이에서는 화살표 키로도 옮겨 다닐 수 있어요.',
        'Esc를 누르면 열려 있는 창을 닫을 수 있어요.',
      ],
    },
  ],
  en: [
    {
      title: 'Listen and Guess',
      paragraphs: [
        'Sound plays only when you press the Listen button. It never autoplays.',
        'While guessing you can listen up to two times. On the explanation card, Replay is unlimited.',
        'Choose one of the four choices to see right away whether you were right and open the explanation card. Skipping straight to the explanation is fine too.',
      ],
    },
    {
      title: 'You Can Join Without Sound',
      paragraphs: [
        'Show hint reveals a sensory hint before you listen, and “Can’t hear it? Continue with hints” lets you guess without sound.',
        'The explanation card includes what the sound is, a listening point, tags, and sources.',
      ],
    },
    {
      title: 'How Do Stamps Collect?',
      paragraphs: [
        'Right or wrong, reaching the explanation card adds the stamp to your album. Collected stamps appear by region in the 30-slot album.',
        'World Sound Trip serves five questions in a row, prioritizing stamps you haven’t collected yet. The exact-right count appears only on the result screen and is never saved.',
      ],
    },
    {
      title: 'My 10-Second Sounds',
      paragraphs: [
        'In My 10-Second Sounds you can record your surroundings for up to 10 seconds. Microphone permission is requested only when you press Start Recording, and recording stops by itself at 10 seconds.',
        'Recordings and notes stay only in this device’s browser storage (IndexedDB) and are never sent to a server or over the internet.',
        'Please don’t capture voices, names, home addresses, or anything that could identify someone. Rain, footsteps, water, or kitchen sounds that don’t identify people are ideal.',
      ],
    },
    {
      title: 'Using Offline',
      paragraphs: [
        'Once the app has been opened, explanations and guessing keep working without internet.',
        'Sounds are saved to this device from the first time you listen, and “Save Offline Sound Pack” in Settings or the album stores all 30 at once. Sounds that aren’t saved show a message instead of playing offline.',
      ],
    },
    {
      title: 'Theme Packs, Listening Notes, Calendar & Lesson Card',
      paragraphs: [
        'Collect Ocean 12, Forest & Birds 12, City Day 12, and Festival & Music 12 separately from Theme Sound Packs on the home screen. Their storage is separate from the main album.',
        'Write three sound elements and a scene that comes to mind in Listening Notes on the explanation card or stamp details. They stay on this device and can be compared with the explanation’s listening point.',
        'In My 10-Second Sounds, save each sound as a Card PNG or gather the latest five into a School Sound Poster; My Stamp Calendar gathers them by date.',
        'Teachers can use the Teacher Lesson Card for a 40-minute lesson flow and a printable worksheet (choose “Save as PDF” when printing).',
      ],
    },
    {
      title: 'Changing Language',
      paragraphs: [
        'Choose 한국어 or English under Language in Settings. Interface text and each stamp’s title, hint, explanation, and listening point switch right away, and your choice is saved on this device.',
      ],
    },
    {
      title: 'Using the Keyboard',
      paragraphs: [
        'Use Tab and Shift+Tab to move, and Enter or Space to select. Arrow keys also move between the four choices.',
        'Press Esc to close any open dialog.',
      ],
    },
  ],
};
