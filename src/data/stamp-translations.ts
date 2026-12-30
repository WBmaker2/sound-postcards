/** 우표 해설 영어 번역(78개 전부)과 예시 위치 이름 영문 표기. 한국어 원문은 각 팩 데이터에 있다. */
export interface StampTranslation {
  title: string;
  hint: string;
  description: string;
  listeningPoint: string;
}

export const PLACE_EN: Record<string, string> = {
  '예시 국가': 'Example country',
  '예시 도시': 'Example city',
  '예시 바다': 'Example sea',
  '예시 해안': 'Example coast',
  '예시 항구': 'Example harbor',
  '예시 석호': 'Example lagoon',
  '예시 숲': 'Example forest',
  '예시 동네': 'Example neighborhood',
  '예시 거리': 'Example street',
  '예시 카페': 'Example café',
  '예시 지하철': 'Example metro',
  '예시 시장': 'Example market',
  '예시 공원': 'Example park',
  '예시 도서관': 'Example library',
  '예시 골목': 'Example alley',
  '예시 야시장': 'Example night market',
  '예시 광장': 'Example plaza',
  '예시 해변': 'Example beach',
  한국: 'Korea',
  담양: 'Damyang',
  일본: 'Japan',
  교토: 'Kyoto',
  부산: 'Busan',
  중국: 'China',
  쑤저우: 'Suzhou',
  대만: 'Taiwan',
  타이베이: 'Taipei',
  태국: 'Thailand',
  담넌싸둑: 'Damnoen Saduak',
  말레이시아: 'Malaysia',
  보르네오: 'Borneo',
  인도: 'India',
  뭄바이: 'Mumbai',
  베트남: 'Vietnam',
  호이안: 'Hoi An',
  인도네시아: 'Indonesia',
  자와: 'Java',
  포르투갈: 'Portugal',
  리스본: 'Lisbon',
  스위스: 'Switzerland',
  '알프스 마을': 'Alpine village',
  이탈리아: 'Italy',
  베네치아: 'Venice',
  핀란드: 'Finland',
  라우마: 'Rauma',
  프랑스: 'France',
  리옹: 'Lyon',
  모로코: 'Morocco',
  오아시스: 'Oasis',
  케냐: 'Kenya',
  '초원 마을': 'Savanna village',
  가나: 'Ghana',
  케이프코스트: 'Cape Coast',
  마라케시: 'Marrakesh',
  남아프리카공화국: 'South Africa',
  케이프타운: 'Cape Town',
  캐나다: 'Canada',
  옐로나이프: 'Yellowknife',
  브라질: 'Brazil',
  리우데자네이루: 'Rio de Janeiro',
  멕시코: 'Mexico',
  과달라하라: 'Guadalajara',
  미국: 'United States',
  뉴욕: 'New York',
  페루: 'Peru',
  쿠스코: 'Cusco',
  피지: 'Fiji',
  난디: 'Nadi',
  호주: 'Australia',
  케언스: 'Cairns',
  뉴질랜드: 'New Zealand',
  로토루아: 'Rotorua',
  시드니: 'Sydney',
  멜버른: 'Melbourne',
  동해: 'East Sea',
  발리: 'Bali',
  그리스: 'Greece',
  에게해: 'Aegean Sea',
  동굴: 'Cave',
  칠레: 'Chile',
  발파라이소: 'Valparaíso',
  산호초: 'Coral reef',
  베이오브아일랜즈: 'Bay of Islands',
  래브라도: 'Labrador',
  칭다오: 'Qingdao',
  노르웨이: 'Norway',
  피오르: 'Fjord',
  나미비아: 'Namibia',
  스와코프문트: 'Swakopmund',
  필리핀: 'Philippines',
  팔라완: 'Palawan',
  독일: 'Germany',
  슈바르츠발트: 'Black Forest',
  레드우드: 'Redwoods',
  야쿠시마: 'Yakushima',
  우간다: 'Uganda',
  부윈디: 'Bwindi',
  태즈메이니아: 'Tasmania',
  깟바: 'Cat Ba',
  사보: 'Savo',
  뉴잉글랜드: 'New England',
  안지: 'Anji',
  마우: 'Mau',
  타만네가라: 'Taman Negara',
  애로우타운: 'Arrowtown',
  북촌: 'Bukchon',
  영국: 'United Kingdom',
  런던: 'London',
  시애틀: 'Seattle',
  이집트: 'Egypt',
  카이로: 'Cairo',
  방콕: 'Bangkok',
  푸에블라: 'Puebla',
  아크라: 'Accra',
  페낭: 'Penang',
  오클랜드: 'Auckland',
  '트리니다드 토바고': 'Trinidad and Tobago',
  포트오브스페인: 'Port of Spain',
  오스트리아: 'Austria',
  빈: 'Vienna',
  과테말라: 'Guatemala',
  안티과: 'Antigua',
  서울: 'Seoul',
  웰링턴: 'Wellington',
  욕야카르타: 'Yogyakarta',
  체코: 'Czechia',
  프라하: 'Prague',
  시안: "Xi'an",
  세부: 'Cebu',
};

export const STAMP_TRANSLATIONS_EN: Record<string, StampTranslation> = {
  // ── 기본 팩 ──────────────────────────────────────────────
  'east-asia-01': {
    title: 'Sample · Bamboo Grove Wind',
    hint: 'Hollow bamboo stalks clack together in the dry wind.',
    description:
      'Wind moving through a bamboo grove. Leaves rustle and hollow stalks knock together, and the sound widens whenever the breeze picks up.',
    listeningPoint: 'Listen for how the texture changes as the wind softens and strengthens.',
  },
  'east-asia-02': {
    title: 'Sample · Railway Crossing',
    hint: 'Clanging crossing bells with a low rumble growing closer.',
    description:
      'The warning bell at a railway crossing before a train passes. A steady metallic clang is followed by the low vibration of wheels rolling along the track.',
    listeningPoint: 'Compare the quick rhythm of the bell with the rumble that grows as the train approaches.',
  },
  'east-asia-03': {
    title: 'Sample · Morning Fish Market',
    hint: 'Lapping water, gull calls, and boxes being set down.',
    description:
      'A fish market opening early in the morning. Harbor ripples, gull calls, the dull thud of crates being set down, and the murmur of people all layer together.',
    listeningPoint: 'Listen for the distance between the close water sounds and the voices spreading from far away.',
  },
  'east-asia-04': {
    title: 'Sample · Rain at the Eaves',
    hint: 'Raindrops on roof tiles and clear drips from the eaves.',
    description:
      'Rain falling on a tiled roof. Between the close rain, drops gather at the eaves and fall with a hollow plink into puddles in the courtyard.',
    listeningPoint: 'Find the distinct drops falling amid the steady rain.',
  },
  'east-asia-05': {
    title: 'Sample · Alley Noodle Shop',
    hint: 'A bubbling pot and bowls clinking lightly.',
    description:
      'A small noodle shop kitchen in the early evening. A big pot bubbles away, bowls and spoons clink softly, and conversations murmur in the back.',
    listeningPoint: 'Notice which sounds seem closer: the boiling water or the bowls.',
  },
  'southeast-south-asia-01': {
    title: 'Sample · Floating Market Morning',
    hint: 'Boats gliding on water, paddles, and people laughing.',
    description:
      'A morning at a floating market where small boats pass by. Water, paddling, and the voices of people trading all overlap.',
    listeningPoint: 'Listen for the distance between the nearby water sounds and the far voices.',
  },
  'southeast-south-asia-02': {
    title: 'Sample · Tropical Frog Chorus',
    hint: 'Urgent frog calls against a calm night backdrop.',
    description:
      'A chorus of frogs in a tropical forest after sunset. Frogs of different pitches call in turn, with crickets and forest breeze softly underneath.',
    listeningPoint: 'Compare the pitches of frogs calling nearby and those calling farther away.',
  },
  'southeast-south-asia-03': {
    title: 'Sample · Train Arriving at the Station',
    hint: 'Clattering rails and a long, bending screech of brakes.',
    description:
      'A train slowly pulling into a large station. Clattering tracks grow louder from afar, with a horn and a drawn-out brake sound mixing into the murmur of the platform.',
    listeningPoint: 'Listen for how the clatter speeds up and grows as the train nears.',
  },
  'southeast-south-asia-04': {
    title: 'Sample · Cycle Rickshaw Alley',
    hint: 'A bright bicycle bell and clicking gears.',
    description:
      'A cycle rickshaw carrying passengers passes through an alley. The clear bell rings twice, and when pedaling stops the rear gears click softly to a halt.',
    listeningPoint: 'Follow which way the small clicking sound moves after the bell rings.',
  },
  'southeast-south-asia-05': {
    title: 'Sample · Monsoon Downpour',
    hint: 'Heavy rain and low thunder far away.',
    description:
      'A sudden heavy downpour. Big drops drum on broad leaves and wind shakes the foliage while thunder rolls low in the distance.',
    listeningPoint: 'Separate the weight of the rain from the pauses between thunder rolls.',
  },
  'europe-01': {
    title: 'Sample · Tram Alley',
    hint: 'Steel wheels scraping a curve and a jangling bell.',
    description:
      'A tram climbing a narrow street. The steel wheels sing on the uphill bend, rattle over track joints, and a bright bell rings out through the alley.',
    listeningPoint: 'Find where the pitch of the wheels meets the ringing bell.',
  },
  'europe-02': {
    title: 'Sample · Alpine Pasture Bells',
    hint: 'Dull, low cowbells carrying across the meadow.',
    description:
      'Cowbells as cattle graze on a sloping meadow. A large low bell and a small clear bell ring at irregular intervals while wind sweeps the grass.',
    listeningPoint: 'Compare the pitch and ring length of the big bell and the small bell.',
  },
  'europe-03': {
    title: 'Sample · Waterside Stone Steps',
    hint: 'Waves lapping stone steps and wet footsteps.',
    description:
      'Footsteps on stone steps that touch the water. Each passing boat sends ripples slapping the steps, footsteps echo on wet stone, and a distant boat engine hums along.',
    listeningPoint: 'Count the rhythm of the lapping waves along with the footsteps.',
  },
  'europe-04': {
    title: 'Sample · Pine Forest Wind',
    hint: 'Long wind through pines and a woodpecker tapping.',
    description:
      'Wind passing through a wide pine forest. Branches and needles brush together as long wind sounds glide by, and a woodpecker taps quickly on a trunk.',
    listeningPoint: 'Listen for the woodpecker between gusts of wind that come near and fade away.',
  },
  'europe-05': {
    title: 'Sample · Plaza Flea Market',
    hint: 'Murmuring voices, clinking cups, and a distant accordion.',
    description:
      'A market square and an open-air café. Conversations and clinking cups mix with chairs being pulled, while a small accordion melody drifts from far off.',
    listeningPoint: 'Tell apart the nearby talk from the far-off melody.',
  },
  'africa-01': {
    title: 'Sample · Oasis Wind',
    hint: 'Dry wind brushing sand, palm leaves, and trickling water.',
    description:
      'Dry wind crossing the edge of an oasis. Low dusty gusts and rustling palm fronds sit alongside water trickling softly between stones.',
    listeningPoint: 'Find the spots where the dry wind gives way to clear water sounds.',
  },
  'africa-02': {
    title: 'Sample · Savanna Dawn',
    hint: 'A long low bird call answered by small chirps.',
    description:
      'A wide savanna just before sunrise. A low, long bird call is followed by small birds chirping briefly, over quiet insects and distant wind.',
    listeningPoint: 'Alternate between the slow big-bird call and the quick small-bird chirps.',
  },
  'africa-03': {
    title: 'Sample · Coastal Village Drums',
    hint: 'Hand drums in rhythmic patterns with waves behind.',
    description:
      'Drums played in a coastal village ahead of a festival. Large low drums, mid-pitched drums, and hand slaps weave a tight rhythm with waves rolling behind.',
    listeningPoint: 'Count the pattern the low drums and high slaps trade back and forth.',
  },
  'africa-04': {
    title: 'Sample · Metalworking Alley',
    hint: 'Small hammers tapping bright metal in a murmuring market.',
    description:
      'A metalworking alley inside a market. Each tap of a small hammer on brass rings out clearly, while voices and cart wheels continue beyond.',
    listeningPoint: 'Separate the short hammer taps from the long ring of the metal.',
  },
  'africa-05': {
    title: 'Sample · Harbor City Station',
    hint: 'A low two-tone horn and short departure bells.',
    description:
      'A station in a city near the sea. A deep two-tone horn sounds, followed by short chimes, footsteps, and the clatter of a train pulling out.',
    listeningPoint: 'Listen for how the rhythm changes once the train starts to move.',
  },
  'americas-01': {
    title: 'Sample · Snowy Forest Wind',
    hint: 'Howling low wind and crunching footsteps in snow.',
    description:
      'A winter forest under snow in the far north. Wind moans between the trees, snow crunches with every step, and an owl calls softly in the distance.',
    listeningPoint: 'Follow the rise and fall of the wind alongside the crunch of steps.',
  },
  'americas-02': {
    title: 'Sample · Ocean Beach Waves',
    hint: 'Big waves rolling in and breaking into white foam.',
    description:
      'Waves rolling onto a wide beach. A low growl builds as each wave breaks into foam, then water retreats with a hiss of sand and pebbles.',
    listeningPoint: 'Compare the moment a wave breaks with the sound of it draining back.',
  },
  'americas-03': {
    title: 'Sample · Plaza Festival Music',
    hint: 'Lively brass melody, strummed guitar, and clapping.',
    description:
      'Music from a festival in a plaza. A bright melody like two trumpets, quick guitar strums, a scraped rhythm, and clapping blend cheerfully.',
    listeningPoint: 'Find the instruments that keep the rhythm going when the melody pauses.',
  },
  'americas-04': {
    title: 'Sample · Subway Platform',
    hint: 'Rising rumble, a metallic brake screech, and a ding-dong chime.',
    description:
      'A subway train pulling into a station platform. A low rumble and sharp brake screech grow louder, then a two-note chime rings clearly before the doors close.',
    listeningPoint: 'Count the order and spacing of the brake screech and the chime.',
  },
  'americas-05': {
    title: 'Sample · Hilltop Village Market',
    hint: 'Breathy flute melody, people, and small bells.',
    description:
      'A morning market in a hilltop village. A gentle flute-like melody drifts over the murmur of people and cart wheels.',
    listeningPoint: 'Feel the distance between the far flute tune and the close market sounds.',
  },
  'oceania-01': {
    title: 'Sample · Coral Lagoon Waves',
    hint: 'Gentle lagoon ripples and low surf far away.',
    description:
      'The shore of an island ringed by coral reefs. Soft ripples wash the sand, low surf rolls in from the outer sea, and tropical birds call.',
    listeningPoint: 'Tell apart the near ripples from the low pulse of the far sea.',
  },
  'oceania-02': {
    title: 'Sample · Laughing Bird of the Bush',
    hint: 'A bird call that sounds like laughter, plus cicadas.',
    description:
      'Birdsong from the scrubland. A big bird call that sounds like a group laughing together is followed by water-like warbles and cicadas.',
    listeningPoint: 'Count how the pitch of the laughing call drops step by step.',
  },
  'oceania-03': {
    title: 'Sample · Sheep on a Green Pasture',
    hint: 'Trembling "baa" calls and little bells.',
    description:
      'Sheep grazing on a green pasture. Several call out in turn with a trembling baa, while tiny bells and wind sweep the grass.',
    listeningPoint: 'Count the pitch of the bleats and the rings of the little bells.',
  },
  'oceania-04': {
    title: 'Sample · Ferry Harbor',
    hint: 'A deep, heavy ship horn and waves slapping the quay.',
    description:
      'A harbor where ferries come and go. A long low horn sounds, with waves slapping the water’s edge, gulls calling, and a wooden pier creaking.',
    listeningPoint: 'Find the small ripples and gull calls that continue while the horn blows.',
  },
  'oceania-05': {
    title: 'Sample · Street Guitar',
    hint: 'Guitar chords in the street, footsteps, and small coins.',
    description:
      'Someone playing guitar in an alley. A melody flows over gentle chords while passers-by step along and coins drop into a case.',
    listeningPoint: 'Separate the low bass notes from the high melody notes.',
  },

  // ── 바다 소리 12 ──────────────────────────────────────────
  'theme-ocean-01': {
    title: 'Sample · Calm Morning Sea',
    hint: 'Small ripples gently washing the sand.',
    description:
      'Gentle waves arriving at the sea at sunrise. Low surf breaks softly, and a gull calls a few times in the distance as morning opens up.',
    listeningPoint: 'Listen for the interval between waves and the distance of the far gull.',
  },
  'theme-ocean-02': {
    title: 'Sample · Breaking Surf',
    hint: 'A low growl building into white, breaking surf.',
    description:
      'Big waves rolling onto a beach and breaking. A low rumble builds, spreads into foamy spray, and then fades as the water pulls back.',
    listeningPoint: 'Tell apart the low rumble just before a wave breaks from the foam after.',
  },
  'theme-ocean-03': {
    title: 'Sample · Pebble Beach Waves',
    hint: 'Pebbles clicking as the wave drains away.',
    description:
      'Waves on a beach of pebbles instead of sand. Each time a wave slides back, countless pebbles click and rattle against one another.',
    listeningPoint: 'Count how long the pebbles keep rattling as the water drains.',
  },
  'theme-ocean-04': {
    title: 'Sample · Sea Cave Echoes',
    hint: 'Low waves bouncing back again and again from cave walls.',
    description:
      'Inside a sea cave where the tide flows in and out. Each incoming wave rumbles against the walls and returns several times, each echo quieter.',
    listeningPoint: 'Count how many echoes follow the first wave.',
  },
  'theme-ocean-05': {
    title: 'Sample · Harbor Breakwater',
    hint: 'A channel bell ringing at steady intervals over the water.',
    description:
      'A harbor breakwater where boats come and go. Water slaps the stone wall, a small channel bell rings at regular intervals, and ropes creak.',
    listeningPoint: 'Listen to the time between bell rings and the water sounds in between.',
  },
  'theme-ocean-06': {
    title: 'Sample · Lagoon Ripples',
    hint: 'Calm ripples, tiny drops, and an occasional island bird.',
    description:
      'Soft ripples in a lagoon ringed by coral reefs. Gentle water washes the sand, small drops plink, and a tropical bird calls from far off.',
    listeningPoint: 'Find the tiny drops and bird calls between the calm ripples.',
  },
  'theme-ocean-07': {
    title: 'Sample · Rain on the Sea',
    hint: 'Raindrops drumming the surface over a low swell.',
    description:
      'Rain falling over the sea. Dense raindrops tap the surface while low waves slowly roll in and slip away underneath.',
    listeningPoint: 'Listen for how the dense rain overlaps the low rhythm of the waves.',
  },
  'theme-ocean-08': {
    title: 'Sample · Icy Sea Morning',
    hint: 'Clear cracks of ice inside a cold wind.',
    description:
      'A cold, windy sea with ice. Low waves brush between ice floes, and from far off comes the clear, short crack of splitting ice.',
    listeningPoint: 'Count the distinct ice cracks between the gusts of wind.',
  },
  'theme-ocean-09': {
    title: 'Sample · Passing Cargo Ship',
    hint: 'A low ship engine and a far two-tone horn.',
    description:
      'A cargo ship passing far out at sea. A deep engine hum swells closer and fades, mixed with the bow cutting water and a distant horn.',
    listeningPoint: 'Find the moment the engine hum is at its loudest.',
  },
  'theme-ocean-10': {
    title: 'Sample · Sea Wind and Gulls',
    hint: 'Strong wind and gulls calling across rising and falling pitches.',
    description:
      'Wind blowing hard above a sea cliff. Gusts sweep the grass and change pitch while gulls flap and call one after another.',
    listeningPoint: 'Compare how the wind swells and fades with the pitch of the gull calls.',
  },
  'theme-ocean-11': {
    title: 'Sample · Lighthouse Night Sea',
    hint: 'A quiet night swell and a long low foghorn far off.',
    description:
      'A calm night sea breathing slowly. Low waves roll in and a foghorn from a distant lighthouse vessel sounds long and deep.',
    listeningPoint: 'Listen for how the water changes before and after the horn.',
  },
  'theme-ocean-12': {
    title: 'Sample · Under Coral Reef',
    hint: 'Muffled bubbles and tiny crackles underwater.',
    description:
      'Sounds just below the surface near a coral reef. Muffled bubbles pop in a row while tiny fish and coral crackle softly.',
    listeningPoint: 'Tell apart the muffled bubbles from the small crackles of the reef.',
  },

  // ── 숲과 새 12 ───────────────────────────────────────────
  'theme-forest-01': {
    title: 'Sample · Morning Forest Chorus',
    hint: 'Many birds calling in turn with a low long call mixed in.',
    description:
      'Birds singing all at once in a sunlit morning forest. Short chirps from small birds alternate with a low, drawn-out call.',
    listeningPoint: 'Tell apart the high quick chirps from the low long call.',
  },
  'theme-forest-02': {
    title: 'Sample · Woodpecker Forest',
    hint: 'Quick repeated knocks on a tree trunk.',
    description:
      'A woodpecker drumming on a tree in a forest of big trees. Short, fast taps repeat several times while wind brushes the leaves.',
    listeningPoint: 'Count how many taps come in each burst.',
  },
  'theme-forest-03': {
    title: 'Sample · Rainy Forest',
    hint: 'Rain on leaves and distinct drops falling from big leaves.',
    description:
      'Rain in a mossy forest. Dense rain taps the leaves while drops gathered on broad leaves fall with a clear plink.',
    listeningPoint: 'Separate the steady rain from the clear big-leaf drops.',
  },
  'theme-forest-04': {
    title: 'Sample · Forest Stream',
    hint: 'Clear water bubbling between stones.',
    description:
      'A small forest stream running between stones. Water bubbles wherever it meets a rock, and a bird occasionally calls from far off.',
    listeningPoint: 'Imagine the shape of each stone from how the stream’s pitch changes.',
  },
  'theme-forest-05': {
    title: 'Sample · Owl in the Night Forest',
    hint: 'A low, long "hoo" and the hum of night insects.',
    description:
      'An owl calling in a quiet forest after dark. Low round hoots repeat a few times with insects humming softly in between.',
    listeningPoint: 'Count the pitch and length of each owl call.',
  },
  'theme-forest-06': {
    title: 'Sample · Summer Cicadas',
    hint: 'Ringing cicadas and a hot breeze.',
    description:
      'Cicadas filling a midsummer forest. High ringing calls swell and fade like waves while a hot breeze shakes the leaves.',
    listeningPoint: 'Count the cycle of the cicada calls rising and falling.',
  },
  'theme-forest-07': {
    title: 'Sample · Wind in a Pine Forest',
    hint: 'Long wind moaning between the trees.',
    description:
      'Wind passing through a dense forest of needled pines. Long gusts roll in and slide away, and a bird calls low in the distance.',
    listeningPoint: 'Find the creak of branches within the wind’s swell and fall.',
  },
  'theme-forest-08': {
    title: 'Sample · Cuckoo Call',
    hint: 'A two-note call alternating high and low.',
    description:
      'A cuckoo calling at the forest edge. A clear high-then-low call repeats steadily while small birds chirp lightly.',
    listeningPoint: 'Count the repeats of the two-note call and find the small birds in between.',
  },
  'theme-forest-09': {
    title: 'Sample · Rain in the Bamboo Grove',
    hint: 'Rain with hollow stalks knocking in between.',
    description:
      'Rain in a bamboo grove. Drops fall from the leaves while hollow stalks bump together with hollow tocks.',
    listeningPoint: 'Compare the hollow bamboo knocks with the higher rain drops.',
  },
  'theme-forest-10': {
    title: 'Sample · Misty Dawn Forest',
    hint: 'A very quiet forest with sparse bird calls and drops.',
    description:
      'A misty dawn forest with almost no wind. Dew drops from leaves while a single bird calls long in the distance.',
    listeningPoint: 'Listen closely to the smallest sounds and find the dropping dew.',
  },
  'theme-forest-11': {
    title: 'Sample · Forest Birds and Water Drops',
    hint: 'Clear drops falling between small bird chirps.',
    description:
      'A forest after the rain has stopped. Small birds chirp briefly while drops falling from leaves tap the ground distinctly.',
    listeningPoint: 'Write down the order of the bird calls and water drops.',
  },
  'theme-forest-12': {
    title: 'Sample · Autumn Leaf Path',
    hint: 'Dry leaves crunching with every step.',
    description:
      'Walking a forest path deep in fallen leaves. Each step crunches dry leaves, autumn wind shakes the branches, and a bird calls in the distance.',
    listeningPoint: 'Listen to the spacing of the steps and the length of each crunch.',
  },

  // ── 도시의 하루 12 ───────────────────────────────────────
  'theme-city-01': {
    title: 'Sample · Dawn Bicycle Alley',
    hint: 'A bright bell and clicking gears.',
    description:
      'A bicycle passing through an alley before dawn. A clear bell rings and, when pedaling stops, the gears click softly to a halt.',
    listeningPoint: 'Listen for when the clicking gears stop after the bell.',
  },
  'theme-city-02': {
    title: 'Sample · Morning Crossing Signal',
    hint: 'High and low tones alternating at the crossing.',
    description:
      'People crossing the street at rush hour. High and low signal tones alternate steadily over footsteps and traffic passing in the distance.',
    listeningPoint: 'Count the high-low pattern of the crossing signal.',
  },
  'theme-city-03': {
    title: 'Sample · Café Espresso Bar',
    hint: 'Steam, grinding beans, and cups clinking softly.',
    description:
      'Inside a morning café counter. The coffee machine steams and grinds beans while cups clink and guests murmur low.',
    listeningPoint: 'Notice which lasts longer: the steam or the grinding.',
  },
  'theme-city-04': {
    title: 'Sample · Subway Turnstile',
    hint: 'A short beep followed by the clack of a closing gate.',
    description:
      'Subway turnstiles at rush hour. Each card tap gives a short beep, the gate clacks shut, and footsteps and train rumble follow.',
    listeningPoint: 'Count the order and spacing of the beep and the gate.',
  },
  'theme-city-05': {
    title: 'Sample · Morning Traditional Market',
    hint: 'Murmuring people, crates thudding, and a bell far off.',
    description:
      'A market alley opening early. Thuds of crates land between murmurs of people while bicycle bells and cart wheels pass by.',
    listeningPoint: 'Feel the distance between the nearby crates and the far bell.',
  },
  'theme-city-06': {
    title: 'Sample · Park Fountain',
    hint: 'Water spraying out and pattering down.',
    description:
      'A fountain in the middle of a city park. Water jets spray steadily and droplets splash around while birds chirp nearby.',
    listeningPoint: 'Tell apart the steady jets from the splashing drops.',
  },
  'theme-city-07': {
    title: 'Sample · Library Pages Turning',
    hint: 'Quiet page turns in a silent room.',
    description:
      'A quiet library reading room. On a very low hush, someone turning a page gives a dry paper sound and a wall clock ticks.',
    listeningPoint: 'Feel the stillness built only from very small sounds.',
  },
  'theme-city-08': {
    title: 'Sample · Afternoon Bus Stop',
    hint: 'A low bus engine hum and a two-note door chime.',
    description:
      'An afternoon bus stop. The bus eases to a stop with engine hum and a hiss of air, then a two-note chime rings clearly before the doors open.',
    listeningPoint: 'Write down the order of sounds as the bus comes to a stop.',
  },
  'theme-city-09': {
    title: 'Sample · Rainy Car Alley',
    hint: 'Cars sliding over wet pavement with rain.',
    description:
      'Cars passing through an alley in the rain. Tyre spray swells and fades each time a car passes, and a horn sounds twice far off.',
    listeningPoint: 'Listen for pitch and volume changes as a car comes near and leaves.',
  },
  'theme-city-10': {
    title: 'Sample · Evening Corner Shop',
    hint: 'A short melody from the door and a low fridge hum.',
    description:
      'A small shop in the early evening. Every time the automatic door opens a short melody rings, the fridge hums low inside, and footsteps pass outside.',
    listeningPoint: 'Count how many notes are in the door melody.',
  },
  'theme-city-11': {
    title: 'Sample · Night Market Food Alley',
    hint: 'Sizzling food, clinking bowls, and voices.',
    description:
      'A night market food alley. Food sizzles on griddles, bowls and spoons clink lightly, and talk and cart wheels mix in.',
    listeningPoint: 'Separate the sizzle from the bowls and find what is closer.',
  },
  'theme-city-12': {
    title: 'Sample · Far City Night',
    hint: 'Low traffic hum with occasional trains far off.',
    description:
      'Listening to the city from afar late at night. A low traffic hum sits underneath occasional passing cars and a distant train rolling and fading.',
    listeningPoint: 'Tell apart the far cars from the train rumble.',
  },

  // ── 축제와 음악 12 ───────────────────────────────────────
  'theme-festival-01': {
    title: 'Sample · Plaza Drum Festival',
    hint: 'Big and small drums trading patterns with clapping.',
    description:
      'Several drums played together at a festival plaza. Low big drums and high drums trade quickly while claps and laughter back them up.',
    listeningPoint: 'Count the rule the low drums and high hits trade back and forth.',
  },
  'theme-festival-02': {
    title: 'Sample · Steel Pan Melody',
    hint: 'A bright rounded melody struck from metal pans with shakers.',
    description:
      'A cheerful melody played on struck metal pans. Round bright notes dance quickly over guitar rhythm and shakers.',
    listeningPoint: 'Listen to the melody rise and fall alongside the quick shaker beat.',
  },
  'theme-festival-03': {
    title: 'Sample · Accordion Waltz',
    hint: 'A flowing accordion tune over a three-beat rhythm.',
    description:
      'An accordion playing a waltz from the corner of a plaza. Bass notes and chords make a three-part pulse while a soft melody spins above.',
    listeningPoint: 'Count "one, two, three" and tell the strong first beat from the other two.',
  },
  'theme-festival-04': {
    title: 'Sample · Plaza Marimba Play',
    hint: 'Round, bouncy notes tapped on wooden keys.',
    description:
      'A marimba played in a plaza. Bouncy round notes skip along while people clap in time.',
    listeningPoint: 'Find the highest and lowest notes in the quick tune.',
  },
  'theme-festival-05': {
    title: 'Sample · Marching Band Parade',
    hint: 'Big and small drums leading a march with brass melody.',
    description:
      'A parade crossing a plaza. Bass drum and snare keep a steady step while brass play a bright tune.',
    listeningPoint: 'Find where the drum step and brass melody overlap.',
  },
  'theme-festival-06': {
    title: 'Sample · Distant Fireworks',
    hint: 'Distant thuds and sparkling sparks.',
    description:
      'Fireworks blooming across a far night sky. Soft deep thuds alternate while the sparks scatter and fizz gently.',
    listeningPoint: 'Listen for how long the sparks last after each thud.',
  },
  'theme-festival-07': {
    title: 'Sample · Daytime Handbell Ensemble',
    hint: 'Bright chords shaken from small handbells.',
    description:
      'Several people shaking handbells at a daytime festival. Clear bells of different pitches layer into rhythm with drums and claps behind.',
    listeningPoint: 'Find the highest and lowest bell among the ringing.',
  },
  'theme-festival-08': {
    title: 'Sample · Harmonica and Guitar',
    hint: 'A soft blown tune over strummed guitar chords.',
    description:
      'Someone playing harmonica and guitar on a plaza corner. Guitar strums soft chords while the harmonica carries a singing melody above.',
    listeningPoint: 'Find the guitar rhythm continuing even when the harmonica pauses.',
  },
  'theme-festival-09': {
    title: 'Sample · Flute and Drums',
    hint: 'A breathy flute tune with steady drum patterns.',
    description:
      'A flute and drums playing together in a plaza. Breathy flute melody lines stretch long over steady drum patterns.',
    listeningPoint: 'Listen for the drum rhythm while the flute holds a long note.',
  },
  'theme-festival-10': {
    title: 'Sample · Evening Plaza Chorus',
    hint: 'Many voices holding slow chords that change gently.',
    description:
      'Several people singing together in an evening plaza. Low and high voices hold long chords, then move slowly to the next.',
    listeningPoint: 'Find the moment the chord changes and the high tune above it.',
  },
  'theme-festival-11': {
    title: 'Sample · Great Bell and Drums',
    hint: 'Deep ringing bells and drums in steady beats.',
    description:
      'A great bell and drums sounding together at a festival plaza. Deep long bell tones spread at intervals while drums keep a steady beat underneath.',
    listeningPoint: 'Count how many drum beats land while one bell tone rings.',
  },
  'theme-festival-12': {
    title: 'Sample · Quiet Evening Song',
    hint: 'Soft plucked strings with gentle humming above.',
    description:
      'Singing with a small plucked instrument by the beach at sunset. Clear single-string plucks sit under a soft humming-like melody drifting quietly.',
    listeningPoint: 'Compare the order of the plucked strings with the long melody notes.',
  },
};
