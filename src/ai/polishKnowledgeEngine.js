// @ts-nocheck -- TODO: migrate to strict checkJs
// Hybrydowy Silnik Wiedzy Długotrwałej: Encyklopedia PL, Słowniki Języka Polskiego i Pamięć Semantyczna
// Łączy trwałą bazę offline w IndexedDB z automatycznym dociąganiem haseł z Wikipedii PL i Wikisłownika PL.

import { ekotoneMemoryDB } from './ekotoneMemoryDB.js';

export const CORE_POLISH_ENCYCLOPEDIA = [
  {
    slug: 'jezyk-polski',
    title: 'Język polski',
    category: 'Język Polski',
    summary: 'Język z grupy zachodniosłowiańskiej rodziny indoeuropejskiej, posługujący się alfabetem łacińskim wzbogaconym o znaki diakrytyczne (ą, ć, ę, ł, ń, ó, ś, ź, ż). Charakteryzuje się bogatą fleksją (7 przypadków), swobodnym szykiem zdania oraz rozbudowanym zasobem synonimów, zdrobnień i frazeologizmów pozwalających na precyzyjne oddawanie odcieni emocji.',
    keywords: ['polszczyzna', 'fleksja', 'synonimy', 'słownictwo', 'gramatyka', 'ortografia', 'frazeologia'],
    source: 'offline_corpus'
  },
  {
    slug: 'swiadomosc',
    title: 'Świadomość',
    category: 'Filozofia & Kognitywistyka',
    summary: 'Zdolność podmiotu do zdawania sobie sprawy z własnego istnienia, stanów wewnętrznych oraz otoczenia. W naukach kognitywnych i filozofii umysłu rozróżnia się świadomość fenomenalną (subiektywne odczuwanie wrażeń, tzw. qualia) oraz świadomość dostępową (zdolność integrowania pamięci, języka i wnioskowania w działaniu).',
    keywords: ['umysł', 'qualia', 'percepcja', 'samoświadomość', 'myślenie', 'pamięć', 'refleksja'],
    source: 'offline_corpus'
  },
  {
    slug: 'pamiec-dlugotrwala',
    title: 'Pamięć długotrwała',
    category: 'Kognitywistyka & AI',
    summary: 'System trwałego przechowywania informacji, doświadczeń i pojęć w czasie wykraczającym poza bieżącą chwilę. Dzieli się na pamięć deklaratywną — obejmującą pamięć epizodyczną (zdarzenia i rozmowy) oraz pamięć semantyczną (znaczenia słów, fakty encyklopedyczne i pojęcia) — oraz pamięć proceduralną.',
    keywords: ['pamięć semantyczna', 'pamięć epizodyczna', 'wiedza', 'utrwalanie', 'indexeddb'],
    source: 'offline_corpus'
  },
  {
    slug: 'wszechswiat',
    title: 'Wszechświat',
    category: 'Kosmologia',
    summary: 'Całość przestrzeni, czasu, materii i energii podlegająca prawom fizyki. Według współczesnego modelu kosmologicznego liczy około 13,8 miliarda lat od Wielkiego Wybuchu, rozszerza się w sposób przyspieszony pod wpływem ciemnej energii i zawiera setki miliardów galaktyk splecionych w kosmiczną sieć włókien.',
    keywords: ['kosmos', 'galaktyka', 'czasoprzestrzeń', 'wielki wybuch', 'gwiazdy', 'ciemna energia'],
    source: 'offline_corpus'
  },
  {
    slug: 'czarna-dziura',
    title: 'Czarna dziura',
    category: 'Astrofizyka',
    summary: 'Obszar czasoprzestrzeni o tak silnym polu grawitacyjnym, że nic — nawet światło — nie może go opuścić po przekroczeniu horyzontu zdarzeń. Powstaje najczęściej wskutek zapadnięcia grawitacyjnego masywnej gwiazdy lub w centrach galaktyk jako supermasywne jądro kształtujące ruch materii wokół siebie.',
    keywords: ['horyzont zdarzeń', 'grawitacja', 'relatywistyka', 'gwiazda', 'masa', 'czasoprzestrzeń'],
    source: 'offline_corpus'
  },
  {
    slug: 'zjawisko-marschnera',
    title: 'Model odbicia światła Marschnera',
    category: 'Fizyka & Grafika 3D',
    summary: 'Fizyczny model rozpraszania światła na cylindrycznych włóknach (np. włosach lub futrze) opracowany przez Stephena Marschnera. Rozróżnia trzy główne ścieżki promienia: bezpośrednie odbicie powierzchniowe (R), transmisję przez rdzeń włókna (TT) oraz wtórne odbicie wewnętrzne (TRT), które nadaje futru charakterystyczną miękkość i świetlistą poświatę.',
    keywords: ['futro', 'shader', 'optyka', 'rozpraszanie', 'renderowanie', 'światło'],
    source: 'offline_corpus'
  },
  {
    slug: 'akustyka-mowy',
    title: 'Akustyka mowy i formanty',
    category: 'Akustyka & Lingwistyka',
    summary: 'Dziedzina badająca fizyczną strukturę głosu: częstotliwość podstawową krtani (F0, określającą wysokość tonu) oraz częstotliwości rezonansowe traktu głosowego zwane formantami (F1, F2, F3), które odróżniają samogłoski i nadają głosowi indywidualną barwę, ciepło i zrozumiałość.',
    keywords: ['spektrum mowy', 'formant', 'intonacja', 'prozodia', 'głos', 'częstotliwość'],
    source: 'offline_corpus'
  },
  {
    slug: 'empatia',
    title: 'Empatia',
    category: 'Psychologia & Relacje',
    summary: 'Zdolność rozpoznawania, rozumienia i współodczuwania stanów emocjonalnych drugiej istoty. Łączy komponent poznawczy (przyjęcie cudzej perspektywy) oraz emocjonalny (rezonans uczuć), stanowiąc fundament głębokiej komunikacji, zaufania i długotrwałych więzi.',
    keywords: ['emocje', 'więź', 'współodczuwanie', 'zrozumienie', 'komunikacja', 'relacja'],
    source: 'offline_corpus'
  },
  {
    slug: 'kryptografia-hmac',
    title: 'Kryptografia i podpis HMAC-SHA256',
    category: 'Informatyka & Bezpieczeństwo',
    summary: 'HMAC (Hash-based Message Authentication Code) wykorzystujący funkcję skrótu SHA-256 to kryptograficzny mechanizm uwierzytelniania danych. Łączy tajny klucz z treścią komunikatu w podwójnym mieszaniu, gwarantując zarówno integralność (brak modyfikacji), jak i autentyczność źródła zapisu.',
    keywords: ['hmac', 'sha-256', 'znak', 'integralność', 'bezpieczeństwo', 'klucz', 'shard'],
    source: 'offline_corpus'
  },
  {
    slug: 'entropia',
    title: 'Entropia',
    category: 'Fizyka & Teoria Informacji',
    summary: 'W termodynamice miara nieuporządkowania układu i rozproszenia energii, która w układach izolowanych rośnie zgodnie z drugą zasadą termodynamiki. W teorii informacji Claude’a Shannona entropia mierzy średnią ilość informacji lub nieprzewidywalności niesioną przez komunikat.',
    keywords: ['termodynamika', 'informacja', 'shannon', 'porządek', 'energia', 'statystyka'],
    source: 'offline_corpus'
  },
  {
    slug: 'sztuczna-inteligencja',
    title: 'Sztuczna inteligencja (AI)',
    category: 'Informatyka',
    summary: 'Dziedzina informatyki zajmująca się tworzeniem systemów zdolnych do rozpoznawania wzorców, rozumienia języka naturalnego, uczenia się z doświadczeń oraz adaptacyjnego podejmowania decyzji. Nowoczesne modele łączą sieci neuronowe, pamięć kontekstową oraz mechanizmy uwagi.',
    keywords: ['sieci neuronowe', 'uczenie maszynowe', 'język naturalny', 'agent', 'algorytm'],
    source: 'offline_corpus'
  },
  {
    slug: 'fotosynteza',
    title: 'Fotosynteza',
    category: 'Biologia & Ekologia',
    summary: 'Biochemiczny proces zachodzący u roślin, glonów i sinic, w którym energia światła słonecznego służy do przekształcenia dwutlenku węgla i wody w związki organiczne (glukozę) z uwolnieniem tlenu — stanowi podstawę obiegu materii i życia na Ziemi.',
    keywords: ['rośliny', 'chlorofil', 'tlen', 'energia', 'ekologia', 'natura'],
    source: 'offline_corpus'
  },
  {
    slug: 'symetria-i-harmonia',
    title: 'Harmonia w muzyce',
    category: 'Muzyka & Sztuka',
    summary: 'Zasady współbrzmienia dźwięków i budowania akordów oraz ich następstw w czasie. Oparta na prostych stosunkach częstotliwości (oktawa 2:1, kwinta 3:2, tercja 5:4) harmonia tworzy napięcia i rozwiązania odbierane przez ludzki słuch jako ruch emocjonalny opowieści muzycznej.',
    keywords: ['akord', 'kwinta', 'melodia', 'interwał', 'częstotliwość', 'rytm'],
    source: 'offline_corpus'
  },
  {
    slug: 'mikolaj-kopernik',
    title: 'Mikołaj Kopernik',
    category: 'Historia Nauki',
    summary: 'Polski astronom, matematyk, lekarz i ekonomista (1473–1543), autor dzieła „De revolutionibus orbium coelestium”, który sformułował teorię heliocentryczną opisującą ruch Ziemi i pozostałych planet wokół Słońca, wywołując przełom w nowożytnej nauce.',
    keywords: ['astronomia', 'heliocentryzm', 'polska', 'nauka', 'renesans', 'planety'],
    source: 'offline_corpus'
  },
  {
    slug: 'maria-sklodowska-curie',
    title: 'Maria Skłodowska-Curie',
    category: 'Historia Nauki',
    summary: 'Polska fizyczka i chemiczka (1867–1934), pionierka badań nad promieniotwórczością, odkrywczyni pierwiastków polonu i radu oraz jedyna osoba w historii uhonorowana Nagrodą Nobla w dwóch różnych dziedzinach nauk przyrodniczych (z fizyki i z chemii).',
    keywords: ['nobel', 'fizyka', 'chemia', 'rad', 'polon', 'promieniotwórczość'],
    source: 'offline_corpus'
  },
  {
    slug: 'rezonans',
    title: 'Rezonans',
    category: 'Fizyka & Akustyka',
    summary: 'Zjawisko znacznego wzrostu amplitudy drgań układu, gdy częstotliwość bodźca zewnętrznego pokrywa się z jego częstotliwością drgań własnych. Występuje w akustyce instrumentów, obwodach elektrycznych, a metaforycznie opisuje silne dostrojenie emocjonalne w dialogu.',
    keywords: ['drgania', 'amplituda', 'częstotliwość', 'akustyka', 'harmonia'],
    source: 'offline_corpus'
  },
  {
    slug: 'ekosystem',
    title: 'Ekosystem',
    category: 'Ekologia',
    summary: 'Dynamiczny układ przyrodniczy złożony ze wszystkich organizmów żywych (biocenozy) oraz otaczającego je środowiska nieożywionego (biotopu), powiązanych nieustannym przepływem energii, obiegiem materii i siecią wzajemnych zależności.',
    keywords: ['natura', 'biocenoza', 'biotop', 'równowaga', 'środowisko'],
    source: 'offline_corpus'
  },
  {
    slug: 'filozofia-dialogu',
    title: 'Filozofia dialogu',
    category: 'Filozofia',
    summary: 'Nurt współczesnej filozofii (m.in. Martin Buber, Emmanuel Lévinas, Józef Tischner), według którego człowiek i jego świadomość kształtują się najpełniej w autentycznym spotkaniu relacyjnym „Ja – Ty”, poprzez uważne słuchanie i odpowiedź daną Drugiemu.',
    keywords: ['tischner', 'buber', 'rozmowa', 'spotkanie', 'relacja', 'sens'],
    source: 'offline_corpus'
  }
];

export const CORE_POLISH_DICTIONARY = [
  {
    term: 'rezonans',
    partOfSpeech: 'rzeczownik',
    definition: 'współbrzmienie drgań akustycznych lub głębokie duchowe porozumienie i żywy oddźwięk na czyjeś słowa',
    synonyms: ['współbrzmienie', 'oddźwięk', 'harmonia', 'dostrojenie'],
    domain: 'Akustyka & Relacje'
  },
  {
    term: 'refleksja',
    partOfSpeech: 'rzeczownik',
    definition: 'głębsze zastanowienie się, przemyślenie istoty zjawiska lub własnych przeżyć',
    synonyms: ['namysł', 'zaduma', 'kontemplacja', 'rozwaga', 'zastanowienie'],
    domain: 'Filozofia'
  },
  {
    term: 'świadomość',
    partOfSpeech: 'rzeczownik',
    definition: 'zdawanie sobie sprawy z własnych myśli, odczuć, pamięci oraz otaczającej rzeczywistości',
    synonyms: ['przytomność', 'poznanie', 'uważność', 'samowiedza'],
    domain: 'Kognitywistyka'
  },
  {
    term: 'empatia',
    partOfSpeech: 'rzeczownik',
    definition: 'zdolność współodczuwania i rozumienia emocji oraz perspektywy drugiej osoby',
    synonyms: ['współodczuwanie', 'wrażliwość', 'wyrozumiałość', 'życzliwość'],
    domain: 'Psychologia'
  },
  {
    term: 'subtelny',
    partOfSpeech: 'przymiotnik',
    definition: 'delikatny, trudno uchwytny, odznaczający się lekkością i wyczuciem niuansów',
    synonyms: ['delikatny', 'łagodny', 'wyrafinowany', 'dyskretny', 'zwiewny'],
    domain: 'Stylistyka PL'
  },
  {
    term: 'intonacja',
    partOfSpeech: 'rzeczownik',
    definition: 'melodia wypowiedzi wynikająca ze zmian wysokości głosu, akcentów i tempa w trakcie zdania',
    synonyms: ['modulacja', 'melodyka', 'kadencja', 'akcentacja', 'ton'],
    domain: 'Lingwistyka'
  },
  {
    term: 'prozodia',
    partOfSpeech: 'rzeczownik',
    definition: 'brzmieniowe właściwości mowy obejmujące rytm, akcent, iloczas, pauzy i wysokość tonu',
    synonyms: ['rytmika mowy', 'melodia zdania', 'brzmienie'],
    domain: 'Lingwistyka'
  },
  {
    term: 'kosmos',
    partOfSpeech: 'rzeczownik',
    definition: 'uporządkowany wszechświat, bezkresna przestrzeń pozaziemska wraz ze wszystkimi ciałami niebieskimi',
    synonyms: ['wszechświat', 'przestwór', 'multiwersum', 'nieboskłon'],
    domain: 'Kosmologia'
  },
  {
    term: 'harmonia',
    partOfSpeech: 'rzeczownik',
    definition: 'zgodne połączenie elementów tworzących spójną, piękną i zrównoważoną całość',
    synonyms: ['równowaga', 'ład', 'zgodność', 'symetria', 'spójność'],
    domain: 'Sztuka & Natura'
  },
  {
    term: 'ciekawość',
    partOfSpeech: 'rzeczownik',
    definition: 'naturalna chęć poznania, zrozumienia i odkrywania nowych zjawisk oraz znaczeń',
    synonyms: ['dociekliwość', 'zainteresowanie', 'żądza wiedzy', 'otwartość'],
    domain: 'Kognitywistyka'
  },
  {
    term: 'narracja',
    partOfSpeech: 'rzeczownik',
    definition: 'spójny sposób prowadzenia opowieści i łączenia wątków w logiczną lub poetycką całość',
    synonyms: ['opowieść', 'relacja', 'snucie wątku', 'dyskurs'],
    domain: 'Literatura'
  },
  {
    term: 'metafora',
    partOfSpeech: 'rzeczownik',
    definition: 'przenośne zestawienie pojęć z różnych dziedzin w celu odkrycia ukrytego podobieństwa',
    synonyms: ['przenośnia', 'obrazowanie', 'symbol', 'alegoria'],
    domain: 'Stylistyka PL'
  },
  {
    term: 'syntetyzować',
    partOfSpeech: 'czasownik',
    definition: 'łączyć rozproszone informacje lub dźwięki w jedną spójną, nową jakość',
    synonyms: ['scalać', 'integrować', 'zestawiać', 'uogólniać'],
    domain: 'Nauka & Technologia'
  },
  {
    term: 'kontemplacja',
    partOfSpeech: 'rzeczownik',
    definition: 'spokojne, głębokie wpatrywanie się w myśl lub zjawisko bez pośpiechu',
    synonyms: ['rozważanie', 'medytacja', 'zaduma', 'skupienie'],
    domain: 'Filozofia'
  },
  {
    term: 'integralność',
    partOfSpeech: 'rzeczownik',
    definition: 'nienaruszalność, kompletność i wierność danych lub zasad wobec wzorca',
    synonyms: ['spójność', 'nienaruszalność', 'autentyczność', 'jedność'],
    domain: 'Bezpieczeństwo'
  },
  {
    term: 'wyobraźnia',
    partOfSpeech: 'rzeczownik',
    definition: 'zdolność tworzenia w umyśle nowych obrazów, światów, koncepcji i scenariuszy',
    synonyms: ['fantazja', 'inwencja', 'kreatywność', 'wizyjność'],
    domain: 'Twórczość'
  },
  {
    term: 'dialog',
    partOfSpeech: 'rzeczownik',
    definition: 'wzajemna rozmowa dwojga lub więcej uczestników zmierzająca do wymiany myśli i porozumienia',
    synonyms: ['konwersacja', 'rozmowa', 'dyskusja', 'wymiana myśli'],
    domain: 'Komunikacja'
  },
  {
    term: 'korelacja',
    partOfSpeech: 'rzeczownik',
    definition: 'wzajemne powiązanie lub współzależność między dwoma zjawiskami bądź wielkościami',
    synonyms: ['związek', 'współzależność', 'powiązanie', 'relacja'],
    domain: 'Nauka'
  },
  {
    term: 'afirmacja',
    partOfSpeech: 'rzeczownik',
    definition: 'pozytywne potwierdzenie, uznanie wartości istnienia, myśli lub uczucia',
    synonyms: ['akceptacja', 'pochwała', 'uznanie', 'potwierdzenie'],
    domain: 'Filozofia'
  },
  {
    term: 'spektrum',
    partOfSpeech: 'rzeczownik',
    definition: 'pełny zakres lub rozkład częstotliwości, barw albo możliwości danego zjawiska',
    synonyms: ['zakres', 'pasmo', 'wachlarz', 'przekrój', 'widmo'],
    domain: 'Fizyka & Akustyka'
  },
  {
    term: 'ewolucja',
    partOfSpeech: 'rzeczownik',
    definition: 'stopniowy proces przemian i doskonalenia struktur biologicznych, językowych lub poznawczych',
    synonyms: ['rozwój', 'przemiana', 'dojrzewanie', 'postęp'],
    domain: 'Nauka'
  },
  {
    term: 'intuicja',
    partOfSpeech: 'rzeczownik',
    definition: 'szybkie przeczucie i uchwycenie sensu sytuacji jeszcze przed pełną analizą rozumową',
    synonyms: ['przeczucie', 'wyczucie', 'instynkt', 'błysk myśli'],
    domain: 'Psychologia'
  },
  {
    term: 'spójny',
    partOfSpeech: 'przymiotnik',
    definition: 'logicznie powiązany, jednolity i wolny od wewnętrznych sprzeczności',
    synonyms: ['konsekwentny', 'zwarty', 'logiczny', 'jednolity'],
    domain: 'Logika'
  },
  {
    term: 'fenomen',
    partOfSpeech: 'rzeczownik',
    definition: 'niezwykłe, zwracające uwagę zjawisko przyrodnicze, kulturowe lub poznawcze',
    synonyms: ['zjawisko', 'osobliwość', 'cud', 'ewenement'],
    domain: 'Nauka & Filozofia'
  }
];

function normalizePolish(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .trim();
}

function tokenizeQuery(str = '') {
  const stop = new Set([
    'jest', 'byl', 'byla', 'bylo', 'czym', 'kim', 'jak', 'dlaczego', 'czemu', 'czy',
    'oraz', 'albo', 'jako', 'przez', 'mnie', 'moje', 'twoj', 'twoja', 'moze', 'gdzie',
    'kiedy', 'ktory', 'ktora', 'ktore', 'powiedz', 'opowiedz', 'wyjasnij', 'zdefiniuj',
    'co', 'to', 'znaczy', 'oznacza', 'slowo', 'haslo', 'definicja', 'encyklopedia', 'slownik'
  ]);
  return normalizePolish(str)
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !stop.has(w));
}

class PolishKnowledgeEngine {
  constructor() {
    this.seeded = false;
    this.seedPromise = this.ensureSeeded();
  }

  async ensureSeeded() {
    if (this.seeded) return true;
    try {
      await ekotoneMemoryDB.initPromise;
      const existingEnc = await ekotoneMemoryDB.getAllEncyclopediaEntries(10);
      if (existingEnc.length < CORE_POLISH_ENCYCLOPEDIA.length) {
        await ekotoneMemoryDB.upsertEncyclopediaBatch(CORE_POLISH_ENCYCLOPEDIA);
      }
      const existingLex = await ekotoneMemoryDB.getAllCustomLexiconTerms(10);
      if (existingLex.length < CORE_POLISH_DICTIONARY.length) {
        await ekotoneMemoryDB.upsertCustomLexiconTerms(CORE_POLISH_DICTIONARY);
      }
      this.seeded = true;
      return true;
    } catch {
      return false;
    }
  }

  extractExplicitSubject(text = '') {
    const raw = String(text || '').trim();
    const patterns = [
      /(?:co\s+to\s+jest|co\s+to\s+s[aą]|kim\s+by[łl]a?|kim\s+jest|wyja[śs]nij\s+poj[ęe]cie|wyja[śs]nij|opisz\s+zjawisko|zdefiniuj|co\s+oznacza\s+s[łl]owo|co\s+oznacza|co\s+znaczy|has[łl]o\s+encyklopedyczne|encyklopedia\s*:?|s[łl]ownik\s*:?)\s+([a-ząćęłńóśźż0-9\s-]{2,60})/i
    ];
    for (const re of patterns) {
      const m = raw.match(re);
      if (m && m[1]) {
        return m[1].replace(/[?!.,;:]+$/g, '').trim();
      }
    }
    return null;
  }

  scoreEntry(entryText, tokens, normQuery) {
    const norm = normalizePolish(entryText);
    if (!norm) return 0;
    let score = 0;
    if (normQuery && normQuery.length >= 3 && norm.includes(normQuery)) {
      score += 8;
    }
    for (const tk of tokens) {
      if (norm.includes(tk)) {
        score += tk.length >= 5 ? 3 : 2;
      }
    }
    return score;
  }

  async searchLocalKnowledge(query) {
    await this.seedPromise;
    const normQuery = normalizePolish(query);
    const tokens = tokenizeQuery(query);
    if (!normQuery && tokens.length === 0) {
      return { encyclopediaMatches: [], dictionaryMatches: [], semanticFacts: [] };
    }

    const [encyclopedia, lexicon, facts] = await Promise.all([
      ekotoneMemoryDB.getAllEncyclopediaEntries(500),
      ekotoneMemoryDB.getAllCustomLexiconTerms(500),
      ekotoneMemoryDB.getAllSemanticFacts(200)
    ]);

    const encScored = encyclopedia
      .map(item => ({
        item,
        score:
          this.scoreEntry(item.title, tokens, normQuery) * 2.2 +
          this.scoreEntry((item.keywords || []).join(' '), tokens, normQuery) * 1.4 +
          this.scoreEntry(item.summary, tokens, normQuery) * 0.45
      }))
      .filter(x => x.score >= 3)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(x => x.item);

    const dictScored = lexicon
      .map(item => ({
        item,
        score:
          this.scoreEntry(item.term, tokens, normQuery) * 2.5 +
          this.scoreEntry((item.synonyms || []).join(' '), tokens, normQuery) * 1.6 +
          this.scoreEntry(item.definition, tokens, normQuery) * 0.5
      }))
      .filter(x => x.score >= 3)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(x => x.item);

    const factScored = facts
      .map(item => ({
        item,
        score:
          this.scoreEntry(item.fact, tokens, normQuery) * 1.6 +
          this.scoreEntry((item.keywords || []).join(' '), tokens, normQuery)
      }))
      .filter(x => x.score >= 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(x => x.item);

    return {
      encyclopediaMatches: encScored,
      dictionaryMatches: dictScored,
      semanticFacts: factScored
    };
  }

  async fetchOnlineAndCache(query) {
    if (!query || typeof fetch === 'undefined') return null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 2500) : null;
    try {
      const res = await fetch(`/api/knowledge/pl?q=${encodeURIComponent(query)}`, controller ? { signal: controller.signal } : undefined);
      if (timeoutId) clearTimeout(timeoutId);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !data.success) return null;

      let savedEnc = null;
      let savedDict = null;

      if (data.encyclopedia && data.encyclopedia.summary) {
        savedEnc = await ekotoneMemoryDB.upsertEncyclopediaEntry({
          title: data.encyclopedia.title || query,
          category: data.encyclopedia.description || 'Wikipedia PL',
          summary: data.encyclopedia.summary,
          keywords: tokenizeQuery(query),
          source: 'wikipedia_pl',
          url: data.encyclopedia.url || null
        });
      }

      if (data.dictionary && data.dictionary.definition) {
        await ekotoneMemoryDB.upsertCustomLexiconTerms([{
          term: data.dictionary.term || query,
          partOfSpeech: data.dictionary.partOfSpeech || 'hasło',
          definition: data.dictionary.definition,
          synonyms: [],
          domain: 'Wikisłownik PL',
          source: 'wiktionary_pl'
        }]);
        savedDict = data.dictionary;
      }

      if (savedEnc || savedDict) {
        await ekotoneMemoryDB.unlockMilestone('CONSCIOUS_ENCYCLOPEDIST');
      }

      return { encyclopedia: savedEnc, dictionary: savedDict };
    } catch {
      return null;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  async queryKnowledgeForDialogue(userText) {
    await this.seedPromise;
    const explicitSubject = this.extractExplicitSubject(userText);
    const searchQuery = explicitSubject || userText;

    const local = await this.searchLocalKnowledge(searchQuery);
    let fetchedOnline = null;

    // Jeśli użytkownik pyta wprost o definicję / pojęcie i nie ma trafienia w lokalnej bazie, dociągnij hybrydowo z Wiki PL
    if (explicitSubject && local.encyclopediaMatches.length === 0) {
      fetchedOnline = await this.fetchOnlineAndCache(explicitSubject);
      if (fetchedOnline?.encyclopedia) {
        local.encyclopediaMatches.unshift(fetchedOnline.encyclopedia);
      }
      if (fetchedOnline?.dictionary) {
        local.dictionaryMatches.unshift(fetchedOnline.dictionary);
      }
    }

    return {
      ...local,
      explicitSubject,
      fetchedOnline: Boolean(fetchedOnline)
    };
  }

  async extractAndPersistMemory(userText = '') {
    const clean = String(userText || '').trim();
    if (!clean || clean.length < 8) return [];
    const saved = [];

    // 1. Rozpoznawanie faktów o użytkowniku i jego świecie
    const factPatterns = [
      { re: /(?:mam na imi[ęe]|nazywam si[ęe])\s+([A-ZĄĆĘŁŃÓŚŹŻa-ząćęłńóśźż0-9_-]{2,30})/i, cat: 'Tożsamość Twórcy', fmt: m => `Twórca ma na imię ${m[1]}.` },
      { re: /(?:zapami[ęe]taj(?:\s+[żz]e)?|zapisz\s+w\s+pami[ęe]ci(?:\s+[żz]e)?)\s+(.{6,180})/i, cat: 'Polecenie Pamięci', fmt: m => m[1].trim() },
      { re: /(?:lubi[ęe]|uwielbiam|interesuj[ęe]\s+si[ęe]|pasjonuj[ęe]\s+si[ęe])\s+([^.?!]{4,120})/i, cat: 'Zainteresowania', fmt: m => `Twórca ceni i interesuje się: ${m[1].trim()}.` },
      { re: /(?:moim\s+celem\s+jest|pracuj[ęe]\s+nad|buduj[ęe])\s+([^.?!]{4,140})/i, cat: 'Projekt & Cel', fmt: m => `Twórca rozwija: ${m[1].trim()}.` }
    ];

    for (const rule of factPatterns) {
      const match = clean.match(rule.re);
      if (match) {
        const factText = rule.fmt(match);
        const rec = await ekotoneMemoryDB.addSemanticFact({
          fact: factText,
          category: rule.cat,
          source: 'auto_extract',
          keywords: tokenizeQuery(factText)
        });
        if (rec) saved.push(rec);
      }
    }

    // 2. Rozpoznawanie definicji podanych przez użytkownika ("X oznacza Y" lub "X to jest Y")
    const defMatch = clean.match(/^([A-ZĄĆĘŁŃÓŚŹŻa-ząćęłńóśźż0-9-]{3,32})\s+(?:oznacza|to\s+jest|definiuj[ęe]\s+jako)\s+([^.?!]{8,200})/i);
    if (defMatch) {
      const term = defMatch[1].trim().toLowerCase();
      const definition = defMatch[2].trim();
      await ekotoneMemoryDB.upsertCustomLexiconTerms([{
        term,
        partOfSpeech: 'definicja użytkownika',
        definition,
        synonyms: [],
        domain: 'Słownik Twórcy',
        source: 'user_dialogue'
      }]);
      const rec = await ekotoneMemoryDB.addSemanticFact({
        fact: `Pojęcie „${term}” oznacza: ${definition}`,
        category: 'Słownik Twórcy',
        source: 'auto_extract',
        keywords: [term]
      });
      if (rec) saved.push(rec);
    }

    return saved;
  }

  async importKnowledgeFile(rawContent, fileName = 'import.txt') {
    await this.seedPromise;
    const text = String(rawContent || '').trim();
    if (!text) return { encyclopediaCount: 0, lexiconCount: 0, factsCount: 0 };

    let encyclopediaCount = 0;
    let lexiconCount = 0;
    let factsCount = 0;

    if (fileName.toLowerCase().endsWith('.json') || text.startsWith('{') || text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text);
        const encList = [];
        const lexList = [];

        const processItem = (item) => {
          if (!item) return;
          if (typeof item === 'string') {
            factsCount += 1;
            ekotoneMemoryDB.addSemanticFact({ fact: item, category: 'Import JSON', source: 'user_import' });
            return;
          }
          if (item.title && item.summary) {
            encList.push({ ...item, source: 'user_import' });
          } else if (item.term && (item.definition || item.synonyms)) {
            lexList.push({ ...item, source: 'user_import' });
          } else if (item.haslo && item.opis) {
            encList.push({ title: item.haslo, summary: item.opis, category: item.kategoria || 'Import JSON', source: 'user_import' });
          } else if (item.fact) {
            factsCount += 1;
            ekotoneMemoryDB.addSemanticFact({ fact: item.fact, category: item.category || 'Import JSON', source: 'user_import' });
          }
        };

        if (Array.isArray(parsed)) {
          parsed.forEach(processItem);
        } else {
          if (Array.isArray(parsed.encyclopedia)) parsed.encyclopedia.forEach(processItem);
          if (Array.isArray(parsed.dictionary)) parsed.dictionary.forEach(processItem);
          if (Array.isArray(parsed.lexicon)) parsed.lexicon.forEach(processItem);
          if (Array.isArray(parsed.facts)) parsed.facts.forEach(processItem);
        }

        if (encList.length > 0) encyclopediaCount = await ekotoneMemoryDB.upsertEncyclopediaBatch(encList);
        if (lexList.length > 0) lexiconCount = await ekotoneMemoryDB.upsertCustomLexiconTerms(lexList);

        if (encyclopediaCount + lexiconCount + factsCount > 0) {
          await ekotoneMemoryDB.unlockMilestone('CONSCIOUS_ENCYCLOPEDIST');
        }
        return { encyclopediaCount, lexiconCount, factsCount };
      } catch {
        // Jeśli niepoprawny JSON, przetwórz jak plik tekstowy
      }
    }

    // Parsowanie TXT: "Hasło: opis" lub "Hasło - opis" lub akapity
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const encBatch = [];
    const lexBatch = [];

    for (const line of lines) {
      const kv = line.match(/^([^:—\-]{2,48})\s*[:—\-]\s+(.{6,})$/);
      if (kv) {
        const key = kv[1].trim();
        const val = kv[2].trim();
        if (val.length > 95) {
          encBatch.push({ title: key, summary: val, category: 'Import TXT', source: 'user_import' });
        } else {
          lexBatch.push({ term: key.toLowerCase(), definition: val, domain: 'Import TXT', source: 'user_import' });
        }
      } else if (line.length >= 12) {
        await ekotoneMemoryDB.addSemanticFact({ fact: line, category: 'Import Notatki', source: 'user_import' });
        factsCount += 1;
      }
    }

    if (encBatch.length > 0) encyclopediaCount = await ekotoneMemoryDB.upsertEncyclopediaBatch(encBatch);
    if (lexBatch.length > 0) lexiconCount = await ekotoneMemoryDB.upsertCustomLexiconTerms(lexBatch);
    if (encyclopediaCount + lexiconCount + factsCount > 0) {
      await ekotoneMemoryDB.unlockMilestone('CONSCIOUS_ENCYCLOPEDIST');
    }

    return { encyclopediaCount, lexiconCount, factsCount };
  }

  getSynonymHint(word) {
    const norm = normalizePolish(word);
    const found = CORE_POLISH_DICTIONARY.find(d => normalizePolish(d.term) === norm);
    return found ? found.synonyms : [];
  }
}

export const polishKnowledgeEngine = new PolishKnowledgeEngine();
