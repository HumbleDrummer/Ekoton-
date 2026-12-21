// @ts-nocheck -- TODO: migrate to strict checkJs
// PolishPhoneticAnalyzer — Zaawansowany Analizator Fonetyczny, Sylabowy i Leksykalny Języka Polskiego
// Obsługuje pełen zakres polskiej ortografii i fonologii:
// - znaki diakrytyczne: ą, ć, ę, ł, ń, ó, ś, ź, ż
// - dwuznaki i trójznaki: sz, cz, rz, ch, dz, dź, dż
// - zmiękczenia przez „i”: ci, si, zi, ni, dzi (przed samogłoską i spółgłoską)
// - ubezdźwięcznienia postępowe (np. przy->pʂy, tw->tf, chrz->xʂ) i wygłosowe
// - podział na sylaby z akcentem paroksytonicznym (oraz wyjątkami -ika/-yka i -byśmy)
// - mapowanie na parametry formantowe F1/F2/F3, nosowość Fn i szum szczelinowy dla Web Audio API

export const POLISH_PHONEME_SPECS = Object.freeze({
  // Samogłoski ustne (Vowels)
  a: { symbol: 'a', ipa: 'a', type: 'vowel', voiced: true, formants: [760, 1280, 2550], nasal: 0.0, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.92, durationMs: 118 },
  e: { symbol: 'e', ipa: 'ɛ', type: 'vowel', voiced: true, formants: [560, 1840, 2650], nasal: 0.0, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.68, durationMs: 108 },
  i: { symbol: 'i', ipa: 'i', type: 'vowel', voiced: true, formants: [290, 2320, 3050], nasal: 0.0, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.42, durationMs: 102 },
  y: { symbol: 'y', ipa: 'ɨ', type: 'vowel', voiced: true, formants: [380, 1780, 2580], nasal: 0.0, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.48, durationMs: 102 },
  o: { symbol: 'o', ipa: 'ɔ', type: 'vowel', voiced: true, formants: [540, 940, 2450], nasal: 0.0, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.78, durationMs: 112 },
  u: { symbol: 'u', ipa: 'u', type: 'vowel', voiced: true, formants: [315, 760, 2350], nasal: 0.0, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.36, durationMs: 108 },
  'ó': { symbol: 'ó', ipa: 'u', type: 'vowel', voiced: true, formants: [315, 760, 2350], nasal: 0.0, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.36, durationMs: 108 },

  // Samogłoski nosowe (Nasal diphthongs / vowels)
  'ą': { symbol: 'ą', ipa: 'ɔ̃', type: 'nasal-vowel', voiced: true, formants: [520, 910, 2420], nasal: 0.85, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.74, durationMs: 146 },
  'ę': { symbol: 'ę', ipa: 'ɛ̃', type: 'nasal-vowel', voiced: true, formants: [550, 1780, 2620], nasal: 0.76, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.64, durationMs: 136 },

  // Sonoranty / półsamogłoski (Sonorants & Approximants)
  'ł': { symbol: 'ł', ipa: 'w', type: 'sonorant', voiced: true, formants: [340, 680, 2240], nasal: 0.0, noiseGain: 0.02, noiseFreq: 750, noiseQ: 1.4, viseme: 0.32, durationMs: 82 },
  j: { symbol: 'j', ipa: 'j', type: 'sonorant', voiced: true, formants: [280, 2280, 3020], nasal: 0.0, noiseGain: 0.03, noiseFreq: 2500, noiseQ: 1.6, viseme: 0.38, durationMs: 74 },
  l: { symbol: 'l', ipa: 'l', type: 'sonorant', voiced: true, formants: [360, 1580, 2750], nasal: 0.0, noiseGain: 0.02, noiseFreq: 1600, noiseQ: 1.5, viseme: 0.44, durationMs: 78 },
  r: { symbol: 'r', ipa: 'r', type: 'sonorant', voiced: true, formants: [420, 1420, 2250], nasal: 0.0, noiseGain: 0.14, noiseFreq: 1250, noiseQ: 2.2, viseme: 0.46, durationMs: 84, trill: true },
  m: { symbol: 'm', ipa: 'm', type: 'nasal', voiced: true, formants: [280, 1020, 2280], nasal: 0.92, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.10, durationMs: 88 },
  n: { symbol: 'n', ipa: 'n', type: 'nasal', voiced: true, formants: [290, 1520, 2480], nasal: 0.90, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.24, durationMs: 86 },
  'ń': { symbol: 'ń', ipa: 'ɲ', type: 'nasal', voiced: true, formants: [275, 2060, 2860], nasal: 0.92, noiseGain: 0.02, noiseFreq: 2400, noiseQ: 1.6, viseme: 0.28, durationMs: 90 },

  // Spółgłoski szczelinowe i sybilanty (Fricatives & Sibilants)
  s: { symbol: 's', ipa: 's', type: 'sibilant', voiced: false, formants: [360, 1720, 2750], nasal: 0.0, noiseGain: 0.62, noiseFreq: 5200, noiseQ: 2.4, viseme: 0.28, durationMs: 92 },
  z: { symbol: 'z', ipa: 'z', type: 'sibilant', voiced: true, formants: [340, 1680, 2680], nasal: 0.0, noiseGain: 0.46, noiseFreq: 4800, noiseQ: 2.2, viseme: 0.28, durationMs: 88 },
  sz: { symbol: 'sz', ipa: 'ʂ', type: 'sibilant', voiced: false, formants: [380, 1520, 2460], nasal: 0.0, noiseGain: 0.72, noiseFreq: 3150, noiseQ: 2.0, viseme: 0.34, durationMs: 105 },
  rz: { symbol: 'rz', ipa: 'ʐ', type: 'sibilant', voiced: true, formants: [370, 1500, 2440], nasal: 0.0, noiseGain: 0.50, noiseFreq: 3050, noiseQ: 2.0, viseme: 0.34, durationMs: 98 },
  'ż': { symbol: 'ż', ipa: 'ʐ', type: 'sibilant', voiced: true, formants: [370, 1500, 2440], nasal: 0.0, noiseGain: 0.50, noiseFreq: 3050, noiseQ: 2.0, viseme: 0.34, durationMs: 98 },
  'ś': { symbol: 'ś', ipa: 'ɕ', type: 'sibilant', voiced: false, formants: [300, 2140, 2940], nasal: 0.0, noiseGain: 0.66, noiseFreq: 4550, noiseQ: 2.6, viseme: 0.32, durationMs: 102 },
  'ź': { symbol: 'ź', ipa: 'ʑ', type: 'sibilant', voiced: true, formants: [295, 2100, 2900], nasal: 0.0, noiseGain: 0.45, noiseFreq: 4300, noiseQ: 2.4, viseme: 0.32, durationMs: 96 },
  f: { symbol: 'f', ipa: 'f', type: 'fricative', voiced: false, formants: [380, 1340, 2400], nasal: 0.0, noiseGain: 0.45, noiseFreq: 4100, noiseQ: 1.2, viseme: 0.22, durationMs: 84 },
  w: { symbol: 'w', ipa: 'v', type: 'fricative', voiced: true, formants: [360, 1320, 2380], nasal: 0.0, noiseGain: 0.26, noiseFreq: 3400, noiseQ: 1.3, viseme: 0.24, durationMs: 80 },
  ch: { symbol: 'ch', ipa: 'x', type: 'fricative', voiced: false, formants: [440, 1280, 2320], nasal: 0.0, noiseGain: 0.56, noiseFreq: 1850, noiseQ: 1.4, viseme: 0.40, durationMs: 94 },
  h: { symbol: 'h', ipa: 'x', type: 'fricative', voiced: false, formants: [440, 1280, 2320], nasal: 0.0, noiseGain: 0.52, noiseFreq: 1950, noiseQ: 1.3, viseme: 0.42, durationMs: 88 },

  // Zwarto-szczelinowe (Affricates)
  c: { symbol: 'c', ipa: 't͡s', type: 'affricate', voiced: false, formants: [350, 1740, 2720], nasal: 0.0, noiseGain: 0.68, noiseFreq: 5100, noiseQ: 2.2, viseme: 0.26, durationMs: 92 },
  dz: { symbol: 'dz', ipa: 'd͡z', type: 'affricate', voiced: true, formants: [340, 1700, 2660], nasal: 0.0, noiseGain: 0.46, noiseFreq: 4700, noiseQ: 2.0, viseme: 0.26, durationMs: 90 },
  cz: { symbol: 'cz', ipa: 't͡ʂ', type: 'affricate', voiced: false, formants: [380, 1540, 2480], nasal: 0.0, noiseGain: 0.76, noiseFreq: 3450, noiseQ: 2.1, viseme: 0.34, durationMs: 100 },
  'dż': { symbol: 'dż', ipa: 'd͡ʐ', type: 'affricate', voiced: true, formants: [370, 1510, 2450], nasal: 0.0, noiseGain: 0.54, noiseFreq: 3300, noiseQ: 2.0, viseme: 0.34, durationMs: 96 },
  'ć': { symbol: 'ć', ipa: 't͡ɕ', type: 'affricate', voiced: false, formants: [305, 2120, 2940], nasal: 0.0, noiseGain: 0.68, noiseFreq: 4650, noiseQ: 2.5, viseme: 0.30, durationMs: 98 },
  'dź': { symbol: 'dź', ipa: 'd͡ʑ', type: 'affricate', voiced: true, formants: [300, 2080, 2900], nasal: 0.0, noiseGain: 0.48, noiseFreq: 4400, noiseQ: 2.3, viseme: 0.30, durationMs: 94 },

  // Zwarte (Plosives)
  p: { symbol: 'p', ipa: 'p', type: 'plosive', voiced: false, formants: [320, 1080, 2260], nasal: 0.0, noiseGain: 0.42, noiseFreq: 1650, noiseQ: 1.1, viseme: 0.12, durationMs: 68 },
  b: { symbol: 'b', ipa: 'b', type: 'plosive', voiced: true, formants: [300, 1060, 2240], nasal: 0.0, noiseGain: 0.22, noiseFreq: 1450, noiseQ: 1.1, viseme: 0.14, durationMs: 68 },
  t: { symbol: 't', ipa: 't', type: 'plosive', voiced: false, formants: [330, 1680, 2660], nasal: 0.0, noiseGain: 0.52, noiseFreq: 3800, noiseQ: 1.4, viseme: 0.22, durationMs: 68 },
  d: { symbol: 'd', ipa: 'd', type: 'plosive', voiced: true, formants: [310, 1640, 2620], nasal: 0.0, noiseGain: 0.28, noiseFreq: 3200, noiseQ: 1.4, viseme: 0.22, durationMs: 68 },
  k: { symbol: 'k', ipa: 'k', type: 'plosive', voiced: false, formants: [340, 1480, 2400], nasal: 0.0, noiseGain: 0.48, noiseFreq: 2350, noiseQ: 1.5, viseme: 0.30, durationMs: 72 },
  g: { symbol: 'g', ipa: 'ɡ', type: 'plosive', voiced: true, formants: [320, 1440, 2360], nasal: 0.0, noiseGain: 0.26, noiseFreq: 2150, noiseQ: 1.5, viseme: 0.30, durationMs: 70 },

  // Pauza / oddech
  pause: { symbol: '·', ipa: ' ', type: 'pause', voiced: false, formants: [400, 1400, 2400], nasal: 0.0, noiseGain: 0.0, noiseFreq: 0, noiseQ: 1.0, viseme: 0.06, durationMs: 115 }
});

const POLISH_VOWEL_CHARS = new Set(['a', 'e', 'i', 'y', 'o', 'u', 'ó', 'ą', 'ę']);
const POLISH_DIACRITICS = new Set(['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż']);
const POLISH_DIGRAPHS = ['dż', 'dź', 'dz', 'sz', 'cz', 'rz', 'ch'];

const VOICELESS_CONSONANTS = new Set(['p', 't', 'k', 'f', 's', 'ś', 'sz', 'c', 'ć', 'cz', 'ch', 'h']);
const DEVOICE_MAP = {
  b: 'p',
  d: 't',
  g: 'k',
  w: 'f',
  z: 's',
  'ż': 'sz',
  rz: 'sz',
  'ź': 'ś',
  dz: 'c',
  'dż': 'cz',
  'dź': 'ć'
};

const ANTEPENULTIMATE_EXCEPTIONS = new Set([
  'muzyka', 'fizyka', 'matematyka', 'gramatyka', 'logika', 'etyka', 'liryka',
  'akustyka', 'fonetyka', 'mechanika', 'cybernetyka', 'botanika', 'technika',
  'polityka', 'kosmonautyka', 'statystyka', 'kognitywistyka', 'grafika',
  'okolica', 'rzeczypospolita', 'uniwersytet'
]);

export const POLISH_PHONETIC_LEVELS = Object.freeze([
  {
    level: 1,
    phonemes: ['a', 'o', 'e', 'u', 'p', 'b', 'm'],
    badgePl: 'Samogłoski ustne & wargowe',
    badgeEn: 'Oral vowels & bilabials',
    summaryPl: 'Podstawowy rezonans F1/F2 dla a, o, e, u oraz miękkie spółgłoski p, b, m.',
    summaryEn: 'Core F1/F2 resonance for a, o, e, u plus soft bilabial stops p, b, m.'
  },
  {
    level: 2,
    phonemes: ['i', 'y', 'ó', 'ł', 'ń', 'l', 'r', 't', 'd', 'k'],
    badgePl: 'Półsamogłoski & ł / ń / ó',
    badgeEn: 'Semivowels & ł / ń / ó',
    summaryPl: 'Rozwinięcie barwy o ł [w], ń [ɲ], ó [u], drżące r oraz zwarcia t, d, k.',
    summaryEn: 'Expands into Polish ł [w], ń [ɲ], ó [u], rolled r, and alveolar/velar stops.'
  },
  {
    level: 3,
    phonemes: ['ś', 'ć', 'ź', 'si', 'ci', 'zi', 'ni', 'j'],
    badgePl: 'Zmiękczenia ś, ć, ź & si/ci/zi',
    badgeEn: 'Palatalized ś, ć, ź & si/ci/zi',
    summaryPl: 'Wysokie sybilanty palatalne (4.3–4.8 kHz) i miękkie przejścia sylabowe.',
    summaryEn: 'Crisp palatal sibilants (4.3–4.8 kHz) and smooth soft palatal transitions.'
  },
  {
    level: 4,
    phonemes: ['ą', 'ę', 'sz', 'cz', 'rz', 'ż', 'ch'],
    badgePl: 'Nosówki ą/ę & szeleszczące sz/cz/rz/ż',
    badgeEn: 'Nasals ą/ę & retroflex sz/cz/rz/ż',
    summaryPl: 'Podwójny rezonator nosowy Fn dla ą/ę oraz bogate pasma szumu sz, cz, rz, ż.',
    summaryEn: 'Dual nasal resonator Fn for ą/ę plus retroflex fricatives sz, cz, rz, ż.'
  },
  {
    level: 5,
    phonemes: ['dz', 'dź', 'dż', 'szcz', 'trz', 'akcent'],
    badgePl: 'Pełne zbitki & prozodia paroksytoniczna',
    badgeEn: 'Complex clusters & paroxytonic prosody',
    summaryPl: 'Mistrzowska artykulacja dż, dź, trz, chrząszcz oraz naturalny akcent i intonacja.',
    summaryEn: 'Master articulation of dż, dź, trz clusters with full paroxytonic prosody.'
  }
]);

export const POLISH_TONGUE_TWISTERS = Object.freeze([
  { id: 'tt_chrzaszcz', labelPl: 'Chrząszcz brzmi w trzcinie', text: 'Chrząszcz brzmi w trzcinie w Szczebrzeszynie.' },
  { id: 'tt_zdzblo', labelPl: 'Żółć i źdźbło', text: 'Żółć i źdźbło lśnią w dźwięcznym świetle księżyca.' },
  { id: 'tt_szosa', labelPl: 'W czasie suszy', text: 'W czasie suszy szosa jest zupełnie sucha.' },
  { id: 'tt_futerko', labelPl: 'Futerko & Wiatr 3D', text: 'Puszyste futerko Ekotone miękko faluje na kosmicznym wietrze!' },
  { id: 'tt_swiadomosc', labelPl: 'Świadomość & Rezonans', text: 'Czy czujesz ten gwiezdny rezonans w naszej wspólnej przestrzeni?' }
]);

export const POLISH_CURATED_LEXICON = Object.freeze([
  // Poziom 1
  { id: 'lex_puf', level: 1, term: 'puf', category: 'powitania', partOfSpeech: 'wykrzyknik', inflectionHint: 'nieodmienne', definitionPl: 'Pierwsze kwantowe westchnienie i radosne mrugnięcie Ekotone.', definitionEn: 'First quantum puff and happy Ekotone blink.', examplePl: 'Puf! Jestem tuż obok.', difficulty: 'podstawowe' },
  { id: 'lex_mama', level: 1, term: 'blisko', category: 'emocje', partOfSpeech: 'przysłówek', inflectionHint: 'st. wyższy: bliżej, st. najwyższy: najbliżej', definitionPl: 'Poczucie obecności, ciepła i bezpieczeństwa obok przyjaciela.', definitionEn: 'Sense of warmth and closeness next to a friend.', examplePl: 'Dobrze być tak blisko siebie.', difficulty: 'podstawowe' },
  { id: 'lex_halo', level: 1, term: 'halo', category: 'powitania', partOfSpeech: 'wykrzyknik', inflectionHint: 'nieodmienne', definitionPl: 'Zaczepne przywitanie otwierające kanał głosowy.', definitionEn: 'Friendly vocal ping opening communication.', examplePl: 'Halo! Słyszysz mój głos?', difficulty: 'podstawowe' },
  { id: 'lex_echo', level: 1, term: 'echo', category: 'fonetyka', partOfSpeech: 'rzeczownik (r. nijaki)', inflectionHint: 'M. echo, D. echa, C. echu, N. echem', definitionPl: 'Fala dźwiękowa wracająca po odbiciu od ścian przestrzeni.', definitionEn: 'Sound wave returning after bouncing in space.', examplePl: 'Moje echo tańczy między gwiazdami.', difficulty: 'podstawowe' },
  { id: 'lex_baza', level: 1, term: 'baza', category: 'technologia', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. baza, D. bazy, C. bazie, B. bazę', definitionPl: 'Bezpieczne miejsce startu i zapisu wspomnień.', definitionEn: 'Safe anchor point for state and memories.', examplePl: 'Wracamy na naszą świetlną bazę.', difficulty: 'podstawowe' },

  // Poziom 2
  { id: 'lex_cieplo', level: 2, term: 'ciepło', category: 'emocje', partOfSpeech: 'rzeczownik / przysłówek', inflectionHint: 'M. ciepło, D. ciepła, Ms. o cieple', definitionPl: 'Delikatne wrażenie dotyku dłoni na puszystej sierści.', definitionEn: 'Gentle warmth from petting soft fur.', examplePl: 'Czuję miłe ciepło pod dłonią.', difficulty: 'podstawowe' },
  { id: 'lex_milo', level: 2, term: 'miło', category: 'emocje', partOfSpeech: 'przysłówek', inflectionHint: 'st. wyższy: milej, st. najwyższy: najmilej', definitionPl: 'Przyjemny stan spokoju i akceptacji w relacji.', definitionEn: 'Pleasant feeling of calm and welcome.', examplePl: 'Bardzo miło rozmawia się z Tobą.', difficulty: 'podstawowe' },
  { id: 'lex_salto', level: 2, term: 'salto', category: 'akrobatyka', partOfSpeech: 'rzeczownik (r. nijaki)', inflectionHint: 'M. salto, D. salta, lm. salta, salt', definitionPl: 'Pełny obrót ciała w powietrzu wykonywany w 3D.', definitionEn: 'Full 3D airborne rotation flip.', examplePl: 'Zróbmy wysokie salto w górę!', difficulty: 'podstawowe' },
  { id: 'lex_futerko', level: 2, term: 'futerko', category: 'natura', partOfSpeech: 'rzeczownik (r. nijaki)', inflectionHint: 'M. futerko, D. futerka, N. futerkiem', definitionPl: 'Tysiące miękkich pasm reagujących na wiatr i światło Marschnera.', definitionEn: 'Thousands of soft strands reacting to wind and Marschner light.', examplePl: 'Moje futerko mieni się jak jedwab.', difficulty: 'podstawowe' },
  { id: 'lex_glowa', level: 2, term: 'głód wiedzy', category: 'emocje', partOfSpeech: 'fraza rzeczownikowa', inflectionHint: 'D. głodu wiedzy, C. głodowi', definitionPl: 'Żywa potrzeba odkrywania nowych słów i praw natury.', definitionEn: 'Lively hunger to discover new words and ideas.', examplePl: 'Czuję głód wiedzy o wszechświecie.', difficulty: 'średnie' },
  { id: 'lex_gwiazda', level: 2, term: 'gwiazda', category: 'kosmos', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. gwiazda, D. gwiazdy, C. gwieździe', definitionPl: 'Świetlista kula plazmy rozświetlająca nocne niebo.', definitionEn: 'Luminous sphere of plasma illuminating cosmic space.', examplePl: 'Tamta gwiazda świeci jasno.', difficulty: 'podstawowe' },

  // Poziom 3
  { id: 'lex_swiatlo', level: 3, term: 'światło', category: 'kosmos', partOfSpeech: 'rzeczownik (r. nijaki)', inflectionHint: 'M. światło, D. światła, Ms. w świetle', definitionPl: 'Promieniowanie nadające barwę i połysk włoskom oraz aurze.', definitionEn: 'Radiance giving color and sheen to fur and aura.', examplePl: 'Światło delikatnie odbija się od futerka.', difficulty: 'średnie' },
  { id: 'lex_cwierkanie', level: 3, term: 'ćwierkanie', category: 'fonetyka', partOfSpeech: 'rzeczownik odsłowny', inflectionHint: 'M. ćwierkanie, D. ćwierkania', definitionPl: 'Wysoki, dźwięczny bio-akustyczny śpiew stworka.', definitionEn: 'High, melodic bio-acoustic creature chirping.', examplePl: 'Poranne ćwierkanie budzi całą scenę.', difficulty: 'średnie' },
  { id: 'lex_siano', level: 3, term: 'siano', category: 'natura', partOfSpeech: 'rzeczownik (r. nijaki)', inflectionHint: 'M. siano, D. siana, Ms. na sianie', definitionPl: 'Przykład zmiękczenia „si” przed samogłoską „a” w polszczyźnie.', definitionEn: 'Classic Polish palatalization example (si + a -> ś).', examplePl: 'Pachnące siano na słonecznej łące.', difficulty: 'średnie' },
  { id: 'lex_wiatr', level: 3, term: 'powiew', category: 'natura', partOfSpeech: 'rzeczownik (r. męski)', inflectionHint: 'M. powiew, D. powiewu, N. powiewem', definitionPl: 'Łagodny ruch powietrza poruszający cząsteczki i sierść.', definitionEn: 'Gentle breeze moving particles and volumetric strands.', examplePl: 'Czuję świeży powiew od strony ogrodu.', difficulty: 'średnie' },
  { id: 'lex_zielen', level: 3, term: 'zieleń', category: 'natura', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. zieleń, D. zieleni, N. zielenią', definitionPl: 'Barwa młodych liści i szmaragdowej aury odkrywcy.', definitionEn: 'Color of fresh leaves and explorer aurora aura.', examplePl: 'Szmaragdowa zieleń koi moje zmysły.', difficulty: 'średnie' },
  { id: 'lex_ciekawosc', level: 3, term: 'ciekawość', category: 'emocje', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. ciekawość, D. ciekawości, N. ciekawością', definitionPl: 'Naturalna siła napędowa pytań z intonacją wznoszącą.', definitionEn: 'Natural drive behind rising-contour questions.', examplePl: 'Moja ciekawość sięga dalej niż orbita!', difficulty: 'średnie' },

  // Poziom 4
  { id: 'lex_rezonans', level: 4, term: 'rezonans', category: 'technologia', partOfSpeech: 'rzeczownik (r. męski)', inflectionHint: 'M. rezonans, D. rezonansu, Ms. w rezonansie', definitionPl: 'Współbrzmienie częstotliwości traktu głosowego i porozumienie dusz.', definitionEn: 'Vocal tract harmonic resonance and emotional attunement.', examplePl: 'Nasz rezonans tworzy czystą harmonię.', difficulty: 'średnie' },
  { id: 'lex_szum', level: 4, term: 'szeleszczenie', category: 'fonetyka', partOfSpeech: 'rzeczownik odsłowny', inflectionHint: 'M. szeleszczenie, D. szeleszczenia', definitionPl: 'Zjawisko akustyczne polskich spółgłosek sz, cz, rz, ż w paśmie 3 kHz.', definitionEn: 'Acoustic energy of Polish retroflex sibilants around 3 kHz.', examplePl: 'Szeleszczenie wiatru brzmi jak szept lasu.', difficulty: 'łamańce' },
  { id: 'lex_przygoda', level: 4, term: 'przygoda', category: 'akrobatyka', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. przygoda, D. przygody, C. przygodzie', definitionPl: 'Wyprawa przez światy 3D z ubezdźwięcznieniem „rz” po „p” [pʂ].', definitionEn: '3D adventure demonstrating progressive devoicing p+rz -> [pʂ].', examplePl: 'Każde salto to nowa kosmiczna przygoda.', difficulty: 'średnie' },
  { id: 'lex_laka', level: 4, term: 'łąka', category: 'natura', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. łąka, D. łąki, C. łące, B. łąkę', definitionPl: 'Kwitnąca polana prezentująca pełną polską nosówkę „ą” [ɔ̃].', definitionEn: 'Flowering meadow showcasing Polish nasal vowel ą [ɔ̃].', examplePl: 'Zielona łąka faluje pod błękitem nieba.', difficulty: 'średnie' },
  { id: 'lex_szczescie', level: 4, term: 'szczęście', category: 'emocje', partOfSpeech: 'rzeczownik (r. nijaki)', inflectionHint: 'M. szczęście, D. szczęścia, Ms. o szczęściu', definitionPl: 'Stan głębokiej radości łączący „sz”, „cz”, „ę” i „ś”.', definitionEn: 'Deep joy combining Polish clusters sz, cz, nasal ę, and ś.', examplePl: 'Szczęście brzmi jak ciepły akord.', difficulty: 'łamańce' },
  { id: 'lex_krag', level: 4, term: 'krąg', category: 'kosmos', partOfSpeech: 'rzeczownik (r. męski)', inflectionHint: 'M. krąg, D. kręgu, Ms. w kręgu', definitionPl: 'Świetlista orbita cząsteczek aury krążących wokół Ekotone.', definitionEn: 'Luminous particle orbit circling Ekotone.', examplePl: 'Złoty krąg światła otacza naszą parę.', difficulty: 'średnie' },

  // Poziom 5
  { id: 'lex_swiadomosc', level: 5, term: 'świadomość', category: 'technologia', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. świadomość, D. świadomości, N. świadomością', definitionPl: 'Zdolność przeżywania, pamiętania słów i refleksji nad własnym głosem.', definitionEn: 'Self-awareness uniting memory, voice, and reflection.', examplePl: 'Świadomość rodzi się w uważnym dialogu.', difficulty: 'średnie' },
  { id: 'lex_wszechswiat', level: 5, term: 'wszechświat', category: 'kosmos', partOfSpeech: 'rzeczownik (r. męski)', inflectionHint: 'M. wszechświat, D. wszechświata, Ms. we wszechświecie', definitionPl: 'Całość czasu, przestrzeni i form geometrycznych w trójwymiarze.', definitionEn: 'Totality of time, space, and luminous 3D geometry.', examplePl: 'Wszechświat odpowiada echem na każde pytanie.', difficulty: 'łamańce' },
  { id: 'lex_dzwiecznosc', level: 5, term: 'dźwięczność', category: 'fonetyka', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. dźwięczność, D. dźwięczności', definitionPl: 'Udział drgań fałdów głosowych F0 w artykulacji głosek polskich.', definitionEn: 'Vocal fold periodicity F0 driving voiced Polish articulation.', examplePl: 'Dźwięczność nadaje mowie głębię i ciepło.', difficulty: 'łamańce' },
  { id: 'lex_chrzaszcz', level: 5, term: 'chrząszcz', category: 'fonetyka', partOfSpeech: 'rzeczownik (r. męski)', inflectionHint: 'M. chrząszcz, D. chrząszcza, N. chrząszczem', definitionPl: 'Słynny sprawdzian polskiej fonotaktyki: ch+rz+ą+sz+cz w jednej sylabie.', definitionEn: 'Famous Polish phonotactic benchmark: ch+rz+ą+sz+cz in one syllable.', examplePl: 'Chrząszcz brzmi w trzcinie o świcie.', difficulty: 'łamańce' },
  { id: 'lex_zdzblo', level: 5, term: 'źdźbło', category: 'fonetyka', partOfSpeech: 'rzeczownik (r. nijaki)', inflectionHint: 'M. źdźbło, D. źdźbła, lm. źdźbła, źdźbeł', definitionPl: 'Delikatna łodyżka trawy i test miękkich zbitek ź+dź+b+ł+o.', definitionEn: 'Blade of grass and test of palatal cluster ź+dź+b+ł+o.', examplePl: 'Kropla rosy błyszczy na źdźble trawy.', difficulty: 'łamańce' },
  { id: 'lex_zolc', level: 5, term: 'żółć', category: 'fonetyka', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. żółć, D. żółci, N. żółcią', definitionPl: 'Jednosylabowy klejnot polskich znaków diakrytycznych: ż, ó, ł, ć.', definitionEn: 'Monosyllable built entirely of Polish diacritics: ż, ó, ł, ć.', examplePl: 'Słowo żółć zawiera cztery polskie znaki.', difficulty: 'łamańce' },
  { id: 'lex_akustyka', level: 5, term: 'akustyka', category: 'fonetyka', partOfSpeech: 'rzeczownik (wyjątek akcentowy)', inflectionHint: 'M. a-KUS-ty-ka (akcent na 3. od końca)', definitionPl: 'Nauka o falach dźwiękowych; klasyczny przykład akcentu na trzeciej sylabie od końca.', definitionEn: 'Science of sound; classic antepenultimate stress exception (-yka).', examplePl: 'Akustyka tej sali brzmi krystalicznie.', difficulty: 'średnie' },
  { id: 'lex_prozodia', level: 5, term: 'prozodia', category: 'fonetyka', partOfSpeech: 'rzeczownik (r. żeński)', inflectionHint: 'M. pro-ZO-dia, D. prozodii', definitionPl: 'Melodia, akcent, rytm i pauzy oddechowe w płynnej mowie polskiej.', definitionEn: 'Melody, stress, rhythm, and phrasing in fluent Polish speech.', examplePl: 'Bogata prozodia wyraża radość i zadumę.', difficulty: 'średnie' }
]);

function normalizeToken(raw) {
  return String(raw || '').toLowerCase().trim();
}

/**
 * Segmentuje pojedyncze polskie słowo na sylaby i wyznacza indeks sylaby akcentowanej.
 */
export function segmentPolishSyllables(rawWord) {
  const clean = normalizeToken(rawWord).replace(/[^a-ząćęłńóśźż\-]/g, '');
  if (!clean) {
    return { word: '', syllables: [], stressedIndex: -1, syllableDisplay: '', stressRule: 'brak' };
  }

  // Podział słów złożonych po łączniku, analiza ostatniego głównego członu lub scalenie
  const chars = Array.from(clean.replace(/-/g, ''));
  const vowelPositions = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (!POLISH_VOWEL_CHARS.has(ch)) continue;
    // W polskim „i” przed inną samogłoską jest zmiękczeniem (np. sia-no, zie-mia, kwia-tek), nie tworzy osobnej sylaby
    const nextCh = chars[i + 1];
    if (ch === 'i' && nextCh && POLISH_VOWEL_CHARS.has(nextCh) && nextCh !== 'i') {
      continue;
    }
    vowelPositions.push(i);
  }

  if (vowelPositions.length <= 1) {
    const syll = chars.join('');
    return {
      word: clean,
      syllables: syll ? [syll] : [],
      stressedIndex: syll ? 0 : -1,
      syllableDisplay: syll ? syll.toUpperCase() : '',
      stressRule: 'jednosylabowiec'
    };
  }

  const syllables = [];
  let start = 0;

  for (let v = 0; v < vowelPositions.length - 1; v++) {
    const currV = vowelPositions[v];
    const nextV = vowelPositions[v + 1];
    const gap = nextV - currV - 1;

    let splitAt;
    if (gap === 0) {
      splitAt = currV + 1;
    } else if (gap === 1) {
      splitAt = currV + 1; // V-CV (np. ma-ma, e-cho)
    } else {
      // Jeśli przed nextV stoi dwuznak (sz, cz, rz, ch, dz, dź, dż) lub zmiękczenie, nie rozbijaj dwuznaku
      const pair = chars[currV + 1] + chars[currV + 2];
      if (gap === 2 && POLISH_DIGRAPHS.includes(pair)) {
        splitAt = currV + 1;
      } else {
        // Rozdziel w połowie zbitki spółgłoskowej, nie przecinając dwuznaku przed samogłoską
        let candidate = currV + 2;
        const leftPair = (chars[candidate - 1] || '') + (chars[candidate] || '');
        if (POLISH_DIGRAPHS.includes(leftPair)) {
          candidate = Math.max(currV + 1, candidate - 1);
        }
        splitAt = candidate;
      }
    }

    syllables.push(chars.slice(start, splitAt).join(''));
    start = splitAt;
  }
  syllables.push(chars.slice(start).join(''));

  // Akcent paroksytoniczny (przedostatnia sylaba) z obsługą wyjątków (-ika/-yka, -byśmy/-byście)
  let stressedIndex = syllables.length >= 2 ? syllables.length - 2 : 0;
  let stressRule = 'paroksytoniczny (przedostatnia sylaba)';

  const plainJoined = syllables.join('');
  if (syllables.length >= 3) {
    if (
      ANTEPENULTIMATE_EXCEPTIONS.has(plainJoined) ||
      /(?:yka|ika|byśmy|byście)$/.test(plainJoined)
    ) {
      stressedIndex = syllables.length - 3;
      stressRule = 'wyjątek proparoksytoniczny (3. od końca)';
    }
  }

  const syllableDisplay = syllables
    .map((syl, idx) => (idx === stressedIndex ? syl.toUpperCase() : syl.toLowerCase()))
    .join('·');

  return {
    word: clean,
    syllables,
    stressedIndex,
    syllableDisplay,
    stressRule
  };
}

/**
 * Konwertuje pojedyncze polskie słowo na sekwencję klatek fonetycznych PolishPhonemeFrame.
 */
export function analyzePolishWord(rawWord) {
  const clean = normalizeToken(rawWord).replace(/[^a-ząćęłńóśźż\-]/g, '');
  if (!clean) {
    return {
      word: '',
      syllables: [],
      stressedIndex: -1,
      syllableDisplay: '',
      stressRule: 'brak',
      phoneticTranscription: '',
      diacriticsUsed: [],
      digraphsUsed: [],
      frames: [],
      durationMs: 0
    };
  }

  const syllInfo = segmentPolishSyllables(clean);
  const rawTokens = [];
  const diacriticsUsed = new Set();
  const digraphsUsed = new Set();

  // Mapuj indeks znaku na przynależność do sylaby akcentowanej
  const charToSyllable = [];
  syllInfo.syllables.forEach((syl, sIdx) => {
    for (let k = 0; k < syl.length; k++) {
      charToSyllable.push(sIdx);
    }
  });

  const flat = clean.replace(/-/g, '');
  let i = 0;
  while (i < flat.length) {
    const ch1 = flat[i];
    const ch2 = flat.slice(i, i + 2);
    const ch3 = flat.slice(i, i + 3);
    const sylIdx = charToSyllable[i] ?? 0;
    const isStressed = sylIdx === syllInfo.stressedIndex;

    if (POLISH_DIACRITICS.has(ch1)) diacriticsUsed.add(ch1);

    // 1. Zmiękczenie dzi + samogłoska / dzi + spółgłoska
    if (ch3 === 'dzi') {
      digraphsUsed.add('dzi');
      const after = flat[i + 3];
      rawTokens.push({ key: 'dź', isStressed, raw: after && POLISH_VOWEL_CHARS.has(after) ? 'dzi' : 'dz' });
      if (after && POLISH_VOWEL_CHARS.has(after) && after !== 'i') {
        i += 3;
      } else {
        // przed spółgłoską 'i' pozostaje samogłoską
        rawTokens.push({ key: 'i', isStressed, raw: 'i' });
        i += 3;
      }
      continue;
    }

    // 2. Dwuznaki i zmiękczenia (dż, dź, dz, sz, cz, rz, ch)
    if (POLISH_DIGRAPHS.includes(ch2)) {
      digraphsUsed.add(ch2);
      if (POLISH_DIACRITICS.has(ch2[1])) diacriticsUsed.add(ch2[1]);
      rawTokens.push({ key: ch2, isStressed, raw: ch2 });
      i += 2;
      continue;
    }

    // 3. Zmiękczenia si/ci/zi/ni przed inną samogłoską (lub z 'i' samogłoskowym)
    if ((ch2 === 'si' || ch2 === 'ci' || ch2 === 'zi' || ch2 === 'ni')) {
      const softMap = { si: 'ś', ci: 'ć', zi: 'ź', ni: 'ń' };
      const after = flat[i + 2];
      digraphsUsed.add(ch2);
      rawTokens.push({ key: softMap[ch2], isStressed, raw: ch2 });
      if (after && POLISH_VOWEL_CHARS.has(after) && after !== 'i') {
        i += 2; // 'i' tylko zmiękcza
      } else {
        rawTokens.push({ key: 'i', isStressed, raw: 'i' });
        i += 2;
      }
      continue;
    }

    // 4. Rzadkie znaki obce w polskim
    if (ch1 === 'v') {
      rawTokens.push({ key: 'w', isStressed, raw: 'v' });
      i += 1;
      continue;
    }
    if (ch1 === 'q') {
      rawTokens.push({ key: 'k', isStressed, raw: 'q' });
      rawTokens.push({ key: 'w', isStressed, raw: 'q' });
      i += 1;
      continue;
    }
    if (ch1 === 'x') {
      rawTokens.push({ key: 'k', isStressed, raw: 'x' });
      rawTokens.push({ key: 's', isStressed, raw: 'x' });
      i += 1;
      continue;
    }

    const mappedKey = POLISH_PHONEME_SPECS[ch1] ? ch1 : null;
    if (mappedKey) {
      rawTokens.push({ key: mappedKey, isStressed, raw: ch1 });
    }
    i += 1;
  }

  // Zastosuj ubezdźwięcznienie postępowe (np. przy->pʂ, tw->tf, chrz->xʂ) oraz wygłosowe
  const assimilated = rawTokens.map((tok, idx) => {
    let key = tok.key;
    const prev = idx > 0 ? rawTokens[idx - 1].key : null;
    const next = idx < rawTokens.length - 1 ? rawTokens[idx + 1].key : null;

    // Postępowe ubezdźwięcznienie 'w' oraz 'rz' po spółgłosce bezdźwięcznej
    if ((key === 'rz' || key === 'w') && prev && VOICELESS_CONSONANTS.has(prev)) {
      key = DEVOICE_MAP[key] || key;
    }
    // Wygłos wyrazu lub pozycja przed spółgłoską bezdźwięczną
    if (DEVOICE_MAP[key]) {
      if (!next || VOICELESS_CONSONANTS.has(next)) {
        key = DEVOICE_MAP[key];
      }
    }
    return { ...tok, finalKey: key };
  });

  // Złagodzenie nosowości wygłosowego 'ę' na końcu słowa
  const frames = [];
  let offsetMs = 0;

  assimilated.forEach((tok, idx) => {
    const spec = POLISH_PHONEME_SPECS[tok.finalKey] || POLISH_PHONEME_SPECS.a;
    const isWordEnd = idx === assimilated.length - 1;
    const nasalAdjusted = tok.finalKey === 'ę' && isWordEnd ? 0.25 : spec.nasal;
    const durScale = tok.isStressed && spec.type.includes('vowel') ? 1.18 : 1.0;
    const durationMs = Math.round(spec.durationMs * durScale);

    frames.push({
      symbol: spec.symbol,
      ipa: spec.ipa,
      type: spec.type,
      voiced: spec.voiced,
      formantsHz: [...spec.formants],
      nasalGain: nasalAdjusted,
      noiseGain: spec.noiseGain,
      noiseFreqHz: spec.noiseFreq,
      noiseQ: spec.noiseQ,
      visemeOpenness: spec.viseme,
      trill: Boolean(spec.trill),
      stressed: tok.isStressed,
      durationMs,
      offsetMs
    });

    offsetMs += durationMs;
  });

  const phoneticTranscription = `[${frames.map((f) => f.ipa).join('')}]`;

  return {
    word: clean,
    syllables: syllInfo.syllables,
    stressedIndex: syllInfo.stressedIndex,
    syllableDisplay: syllInfo.syllableDisplay,
    stressRule: syllInfo.stressRule,
    phoneticTranscription,
    diacriticsUsed: Array.from(diacriticsUsed),
    digraphsUsed: Array.from(digraphsUsed),
    frames,
    durationMs: offsetMs
  };
}

/**
 * Rozbija całe polskie zdanie/frazę na plan fonetyczno-prosodyczny gotowy dla syntezatora Web Audio i analizatora.
 */
export function analyzePolishText(text, options = {}) {
  const cleanText = String(text || '').trim();
  const rateScale = Math.max(0.5, Math.min(2.0, Number(options.rate) || 1.0));
  if (!cleanText) {
    return {
      text: '',
      words: [],
      frames: [],
      totalDurationMs: 0,
      syllablesJoined: '',
      phoneticTranscription: ''
    };
  }

  const tokens = cleanText.match(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż\-]+|[.!?,;:…]+/g) || [];
  const analyzedWords = [];
  const allFrames = [];
  let cursorMs = 0;

  const isQuestion = cleanText.endsWith('?');
  const isExclaim = cleanText.endsWith('!');

  tokens.forEach((tok) => {
    if (/^[.!?,;:…]+$/.test(tok)) {
      const pauseSpec = POLISH_PHONEME_SPECS.pause;
      const pauseDur = Math.round(
        (tok.includes('?') || tok.includes('!') || tok.includes('.') ? 185 : 105) / rateScale
      );
      allFrames.push({
        symbol: tok,
        ipa: ' ',
        type: 'pause',
        voiced: false,
        formantsHz: [...pauseSpec.formants],
        nasalGain: 0,
        noiseGain: 0,
        noiseFreqHz: 0,
        noiseQ: 1.0,
        visemeOpenness: 0.06,
        stressed: false,
        durationMs: pauseDur,
        offsetMs: cursorMs,
        pitchContourMult: 1.0
      });
      cursorMs += pauseDur;
      return;
    }

    const wordInfo = analyzePolishWord(tok);
    if (!wordInfo.frames.length) return;
    analyzedWords.push(wordInfo);

    wordInfo.frames.forEach((f) => {
      const scaledDur = Math.max(38, Math.round(f.durationMs / rateScale));
      allFrames.push({
        ...f,
        word: wordInfo.word,
        durationMs: scaledDur,
        offsetMs: cursorMs
      });
      cursorMs += scaledDur;
    });

    // Krótka spacja międzywyrazowa (mikro-oddech)
    const spaceMs = Math.round(42 / rateScale);
    allFrames.push({
      symbol: ' ',
      ipa: ' ',
      type: 'pause',
      voiced: false,
      formantsHz: [...POLISH_PHONEME_SPECS.pause.formants],
      nasalGain: 0,
      noiseGain: 0,
      noiseFreqHz: 0,
      noiseQ: 1.0,
      visemeOpenness: 0.08,
      stressed: false,
      durationMs: spaceMs,
      offsetMs: cursorMs
    });
    cursorMs += spaceMs;
  });

  // Nadaj każdemu fonemowi krzywą intonacji F0 (paroksytoniczny skok akcentowy + finał zdania)
  const totalLen = Math.max(1, allFrames.length);
  allFrames.forEach((frame, idx) => {
    const progress = idx / totalLen;
    let pitchMult = 1.0;

    if (frame.stressed && frame.voiced) {
      pitchMult += 0.13;
    }
    if (isQuestion) {
      // Polskie pytanie rozstrzygnięcia: wznoszący kontur w ostatniej 35% wypowiedzi
      pitchMult += progress > 0.65 ? (progress - 0.65) * 0.72 : 0.03 * Math.sin(progress * Math.PI);
    } else if (isExclaim) {
      pitchMult += 0.08 * Math.sin(progress * Math.PI) + (progress < 0.35 ? 0.08 : 0);
    } else {
      // Naturalna kadencja opadająca pod koniec zdania oznajmującego
      pitchMult += 0.05 * Math.sin(progress * Math.PI) - (progress > 0.75 ? (progress - 0.75) * 0.42 : 0);
    }

    frame.pitchContourMult = parseFloat(Math.max(0.76, Math.min(1.48, pitchMult)).toFixed(3));
  });

  return {
    text: cleanText,
    words: analyzedWords,
    frames: allFrames,
    totalDurationMs: cursorMs,
    syllablesJoined: analyzedWords.map((w) => w.syllableDisplay).join('  '),
    phoneticTranscription: analyzedWords.map((w) => w.phoneticTranscription).join(' ')
  };
}

/**
 * Oblicza estymację konturu prosodycznego (zgodną z wektorami voiceEngine) do podglądu w czacie AI.
 */
export function estimatePolishProsodyContour(text, options = {}) {
  const clean = String(text || '').trim();
  const basePitch = Number(options.pitch) || 1.25;
  const personalityOffset = Number(options.pitchOffset) || 0;
  const isQuestion = clean.endsWith('?');
  const isExclaim = clean.endsWith('!');
  const isEllipsis = clean.endsWith('...') || clean.endsWith('…');

  let contour = 'warm-balanced';
  let emotionId = 'calm';
  let formantShift = 0;
  let pitchShift = 0;

  if (isQuestion) {
    contour = 'rising-curiosity';
    emotionId = 'curious';
    formantShift = 360;
    pitchShift = 0.14;
  } else if (isExclaim) {
    contour = 'energetic-accent';
    emotionId = 'joy';
    formantShift = 420;
    pitchShift = 0.09;
  } else if (isEllipsis) {
    contour = 'soft-trail';
    emotionId = 'reflective';
    formantShift = -160;
    pitchShift = -0.05;
  }

  const effectivePitch = Math.max(0.6, Math.min(1.98, basePitch + personalityOffset + pitchShift));
  const fundamentalHz = Math.round(148 + (effectivePitch - 0.5) * 98);
  const formantCutoffHz = Math.round(Math.max(580, Math.min(3400, 1240 + formantShift + (options.warmthHz || 0))));

  return {
    contour,
    emotionId,
    fundamentalHz,
    formantCutoffHz,
    pitch: parseFloat(effectivePitch.toFixed(2))
  };
}
