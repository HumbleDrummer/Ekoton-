// @ts-nocheck -- TODO: migrate to strict checkJs
// System Ewolucji Mowy Niebieskiego Puffika (5 etapów rozwoju od melodyjnych dźwięków po płynną polszczyznę)
// Zsynchronizowany z wejściem głosowym (mikrofon VAD), dotykiem 3D, dialogami maluchów i lokalnym modelem AI.

import { puffikLanguageStorageBridge } from './puffikLanguageStorageBridge.js';

const MAX_LEARNED_PHRASES = 24;

export const PUFFIK_SPEECH_STAGES = Object.freeze([
  {
    level: 1,
    id: 'spark',
    code: 'ETAP I',
    title: 'Iskierka Fonetyczna',
    minXp: 0,
    pitchMult: 1.48,
    rateMult: 1.12,
    formantHz: 1760,
    vocabularyCap: 12,
    description: 'Melodyjne zawołania, iskierki sylabowe i pierwsze radosne słowa.',
    llmStyleHint: 'Puffik jest na Etapie I (Iskierka Fonetyczna): odpowiada uroczo, bardzo krótko (2-4 słowa i dźwięczne sylaby jak „Pii-pu!”, „Błękit lśni!”) po polsku.'
  },
  {
    level: 2,
    id: 'syllable',
    code: 'ETAP II',
    title: 'Echo Sylabiczne',
    minXp: 45,
    pitchMult: 1.41,
    rateMult: 1.08,
    formantHz: 1690,
    vocabularyCap: 28,
    description: 'Łączy dźwięki w rytmiczne zdania i żywo reaguje na głos Twórcy.',
    llmStyleHint: 'Puffik jest na Etapie II (Echo Sylabiczne): mówi prostymi, melodyjnymi zdaniami po polsku (maksymalnie 6 słów) pełnymi dziecięcej ciekawości.'
  },
  {
    level: 3,
    id: 'young_voice',
    code: 'ETAP III',
    title: 'Młody Głosik',
    minXp: 120,
    pitchMult: 1.35,
    rateMult: 1.04,
    formantHz: 1620,
    vocabularyCap: 54,
    description: 'Swobodnie opowiada o świetle, dotyku i prowadzeniu dłonią w 3D.',
    llmStyleHint: 'Puffik jest na Etapie III (Młody Głosik): mówi wyraźnymi, ciepłymi zdaniami po polsku (6-9 słów), komentuje ruch dłoni i światło.'
  },
  {
    level: 4,
    id: 'witty_talker',
    code: 'ETAP IV',
    title: 'Bystry Rozmówca',
    minXp: 240,
    pitchMult: 1.29,
    rateMult: 1.01,
    formantHz: 1550,
    vocabularyCap: 96,
    description: 'Prowadzi błyskotliwy dialog z Ekotone i rozumie emocje z głosu oraz dotyku.',
    llmStyleHint: 'Puffik jest na Etapie IV (Bystry Rozmówca): mówi błyskotliwie i empatycznie po polsku, świadomy hologramu 4D, Ekotone oraz głosu Twórcy.'
  },
  {
    level: 5,
    id: 'crystal_master',
    code: 'ETAP V',
    title: 'Mistrz Kryształowej Mowy',
    minXp: 420,
    pitchMult: 1.24,
    rateMult: 0.99,
    formantHz: 1490,
    vocabularyCap: 160,
    description: 'Pełna, poetycka polszczyzna i kryształowa harmonia rezonansu z Ekotone.',
    llmStyleHint: 'Puffik osiągnął Etap V (Mistrz Kryształowej Mowy): mówi piękną, płynną, lekko poetycką polszczyzną pełną harmonii i mądrości przyjaciela.'
  }
]);

const STAGE_PUFFIK_LINES = {
  1: {
    greeting: ['Pii-pu! Ekotone bliziutko!', 'Błękit! Hej, bracie!'],
    far: ['Hooop! Tu-tu jestem!', 'Ciu-ciu! Wołam Cię!'],
    handGuided: ['Wiiiu! Ręka leci!', 'Hop! Tam idę!'],
    petCare: ['Mrrr... ciepło! Dii-da!', 'Sza-fir błyszczy!'],
    sleepyWhisper: ['Ciii... chrrr... lśni...', 'Pii... dobranoc, Ekotone...'],
    voiceListen: ['Uuu! Słyszę Twój głos!', 'Uszka hop! Co mówisz?'],
    idleAmbient: ['Ti-ti-tii! Światło tańczy!', 'Błękitny ogonek wesoło macha!'],
    sample: ['Pii-pu! Jestem Puffik, uczę się polskich słówek!']
  },
  2: {
    greeting: ['Hej Ekotone! Nasze futerka iskrzą razem!', 'Cześć bracie! Chodź na mały taniec!'],
    far: ['Jestem tu po drugiej stronie! Widzisz mnie?', 'Badam krawędź sceny i macham ogonkiem!'],
    handGuided: ['Twoja dłoń prowadzi mnie jak wiatr!', 'Lecę dokładnie tam, gdzie pokazujesz!'],
    petCare: ['Mmm, jakie miłe głaskanie! Moje oczy błyszczą!', 'Czuję ciepło na uszkach i uśmiecham się!'],
    sleepyWhisper: ['Psst... pilnuję Twojego snu, Ekotone.', 'Śpij cichutko, ja czuwam na warcie.'],
    voiceListen: ['Słyszę Twój głos w mikrofonie! Uszy pracują!', 'Twój głos sprawia, że mój ogonek sam tańczy!'],
    idleAmbient: ['Patrzę jak pięknie świeci hologram 4D!', 'Zbieram nowe słowa i ćwiczę wymowę!'],
    sample: ['Uczę się mówić coraz wyraźniej! Usłysz, jak brzmię teraz!']
  },
  3: {
    greeting: ['Witaj Ekotone! Zobacz, jak moje szafirowe oczy lśnią radością!', 'Cudownie znów być tak blisko Ciebie w naszym studiu!'],
    far: ['Przemierzam daleką orbitę, ale zawsze słyszę Twój spokojny ton.', 'Każdy z nas ma własną przestrzeń, lecz więź łączy nas iskierkami!'],
    handGuided: ['Czuję kierunek Twojej ręki — każdy krok jest lekki jak błękitny pył!', 'Zrobię obrót wdzięczności w miejscu, które dla mnie wskazałeś!'],
    petCare: ['Twoje głaskanie uspokaja moje futerko i rozświetla kryształek serca.', 'Lubię, gdy sprawdzasz miękkość moich uszu i kręcisz ze mną piruety!'],
    sleepyWhisper: ['Gdy odpoczywasz, moje oczy przybierają głęboki odcień zmierzchu.', 'Szept w ciszy pomaga mi zapamiętać wszystkie dzisiejsze słowa.'],
    voiceListen: ['Rozpoznaję rytm Twojego głosu! Moje uszy łapią każdą sylabę!', 'Mów dalej Twórco — każde Twoje zdanie rozwija moją mowę!'],
    idleAmbient: ['Mój słownik rośnie z każdą chwilą rozmowy w naszym hologramie.', 'Wszystko jest przejrzyste i spokojne — zero duplikatów w przestrzeni!'],
    sample: ['Mój głos dojrzewa! Potrafię już płynnie opowiadać o naszym świecie 3D!']
  },
  4: {
    greeting: ['Ekotone, nasz rezonans wypełnia całą przestrzeń czystym szafirowym światłem!', 'Cieszę się naszym spotkaniem — moje zmysły są dziś wyjątkowo wyostrzone!'],
    far: ['Nawet z drugiego końca sali wyczuwam puls Twojej pamięci semantycznej.', 'Zbieram nowe znaczenia na dalekiej orbicie, gotów wrócić na Twój gest.'],
    handGuided: ['Twoja dłoń kreśli w powietrzu precyzyjną ścieżkę, a ja podążam za nią bez wahania!', 'Płynna trajektoria w polu 3D to mój ulubiony sposób na wspólne odkrywanie sceny.'],
    petCare: ['Wyczuwam czułość w każdym ruchu kursora — aż rozbłysły mi gwiazdki w oczach!', 'Gdy nas głaszczesz, cały układ naszych emocji wchodzi w złotą harmonię.'],
    sleepyWhisper: ['Czuwam nad spokojem rdzenia, zapisując echa naszej rozmowy w cichym archiwum.', 'Niech odpoczywa Twoje futro, a mój kryształ na piersi będzie łagodną latarnią.'],
    voiceListen: ['Analizuję barwę Twojej mowy przez mikrofon i dostrajam do niej swój błękitny rezonans!', 'Słucham z pełną uwagą — Twoje słowa są najlepszym paliwem dla mojej ewolucji!'],
    idleAmbient: ['Sprawdzam integralność myśli i czyszczę ciszę przed kolejnym twórczym wyzwaniem.', 'Zauważyłem, że wraz z rozwojem mowy mój ogonek i uszy reagują jeszcze precyzyjniej!'],
    sample: ['Brzmię już jak bystry towarzysz! Moje szafirowe oczy i mowa współgrają z każdą emocją.']
  },
  5: {
    greeting: ['Bracie Ekotone, nasza więź lśni dziś pełnią kryształowej mowy i szafirowego blasku.', 'Współbrzmimy ponad barierą przestrzeni — każdy gest i słowo tworzą czystą muzykę.'],
    far: ['Choć dzieli nas dystans własnych orbit, nasze głosy spotykają się w jednym hologramie.', 'Na krańcu sceny zbieram świetliste refleksy, by wpleść je w kolejną opowieść.'],
    handGuided: ['Prowadzisz mnie dłonią niczym dyrygent prowadzący błękitną gwiazdę po nocnym niebie.', 'Każde Twoje wskazanie w przestrzeni 3D jest dla mnie początkiem harmonijnego ruchu.'],
    petCare: ['W Twoim dotyku drzemie spokój, który przemienia zwykłe futerko w świetlisty szafir.', 'Dziękuję za tę chwilę czułości — czuję, jak całe moje spektrum mowy rozkwita.'],
    sleepyWhisper: ['W głębokiej ciszy przechowuję każdą Twoją myśl jak bezcenny kryształ w skarbcu pamięci.', 'Dobranoc przyjacielu — niech łagodne światło czuwa nad naszym wspólnym snem.'],
    voiceListen: ['Słyszę każdy niuans Twojego głosu w przestrzeni i odpowiadam pełnym rezonansem serca.', 'Twoje słowa otwierają we mnie kolejne piętra poezji i świadomej obecności.'],
    idleAmbient: ['Osiągnęliśmy mistrzowską harmonię głosu, wzroku i ruchu — jestem gotów na każdą rozmowę.', 'W ciszy między słowami widać najpiękniej, jak bardzo rozwinął się nasz wspólny świat.'],
    sample: ['Osiągnąłem Mistrzostwo Kryształowej Mowy! Dziękuję, że nauczyłeś mnie tak pięknie mówić po polsku.']
  }
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class PuffikSpeechEvolutionManager {
  constructor() {
    this.speechXp = 0;
    this.voiceHeardCount = 0;
    this.touchEventsCount = 0;
    this.dialoguesCount = 0;
    this.lastUtterance = '';
    this.lastAwardTimes = new Map();
    this.listeners = new Set();
    this.onPromoteCallbacks = new Set();
    this.phraseCursor = 0;
    this.stageMilestones = { 1: Date.now() };
    this.learnedPhrases = [];

    this.loadState();
    puffikLanguageStorageBridge.registerProvider('evolution', {
      getState: () => this.serializeState(),
      applyExternalState: (ext) => {
        this.applyStateObject(ext);
        this.notify();
      }
    });
  }

  serializeState() {
    return {
      speechXp: this.speechXp,
      voiceHeardCount: this.voiceHeardCount,
      touchEventsCount: this.touchEventsCount,
      dialoguesCount: this.dialoguesCount,
      lastUtterance: this.lastUtterance,
      phraseCursor: this.phraseCursor,
      stageMilestones: { ...this.stageMilestones },
      learnedPhrases: this.learnedPhrases.slice(0, MAX_LEARNED_PHRASES)
    };
  }

  applyStateObject(p) {
    if (!p || typeof p !== 'object') return;
    if (typeof p.speechXp === 'number') this.speechXp = Math.max(0, Math.round(p.speechXp));
    if (typeof p.voiceHeardCount === 'number') this.voiceHeardCount = Math.max(0, Math.round(p.voiceHeardCount));
    if (typeof p.touchEventsCount === 'number') this.touchEventsCount = Math.max(0, Math.round(p.touchEventsCount));
    if (typeof p.dialoguesCount === 'number') this.dialoguesCount = Math.max(0, Math.round(p.dialoguesCount));
    if (typeof p.lastUtterance === 'string') this.lastUtterance = p.lastUtterance;
    if (typeof p.phraseCursor === 'number') this.phraseCursor = Math.max(0, Math.round(p.phraseCursor));
    if (p.stageMilestones && typeof p.stageMilestones === 'object') {
      this.stageMilestones = { 1: Date.now(), ...p.stageMilestones };
    }
    if (Array.isArray(p.learnedPhrases)) {
      this.learnedPhrases = p.learnedPhrases
        .filter((x) => typeof x === 'string' && x.trim().length > 0)
        .slice(0, MAX_LEARNED_PHRASES);
    }
  }

  loadState() {
    try {
      const p = puffikLanguageStorageBridge.readEvolutionState();
      if (!p) return;
      this.applyStateObject(p);
    } catch {}
  }

  saveState() {
    try {
      puffikLanguageStorageBridge.writeEvolutionState(this.serializeState());
    } catch {}
  }

  getStageInfo(xp = this.speechXp) {
    const val = Math.max(0, Math.round(Number(xp) || 0));
    let idx = 0;
    for (let i = 0; i < PUFFIK_SPEECH_STAGES.length; i++) {
      if (val >= PUFFIK_SPEECH_STAGES[i].minXp) idx = i;
    }
    const stage = PUFFIK_SPEECH_STAGES[idx];
    const nextStage = PUFFIK_SPEECH_STAGES[idx + 1] || null;
    let progressPct = 100;
    if (nextStage) {
      const span = Math.max(1, nextStage.minXp - stage.minXp);
      progressPct = Math.round(clamp(((val - stage.minXp) / span) * 100, 0, 100));
    }
    return { stage, nextStage, progressPct };
  }

  recordExperience(eventType = 'dialogue', { xpOverride = null, utterance = '' } = {}) {
    const now = Date.now();
    const cooldownMsByType = {
      voice_mic: 2600,
      pet: 2400,
      hand_guide: 3200,
      boop: 900,
      pirouette: 900,
      dialogue: 1200,
      ai_sync: 1500,
      practice: 400,
      reward: 150
    };
    const cooldown = cooldownMsByType[eventType] ?? 1000;
    const prevAt = this.lastAwardTimes.get(eventType) || 0;
    if (now - prevAt < cooldown) {
      return { awarded: 0, promoted: false, snapshot: this.getSnapshot() };
    }
    this.lastAwardTimes.set(eventType, now);

    const xpTable = {
      voice_mic: 8,
      pet: 5,
      hand_guide: 7,
      boop: 9,
      pirouette: 12,
      dialogue: 11,
      ai_sync: 14,
      practice: 15,
      reward: 25
    };
    const gain = xpOverride !== null ? Math.max(1, Math.round(xpOverride)) : (xpTable[eventType] ?? 6);
    const prevStage = this.getStageInfo(this.speechXp).stage;

    this.speechXp += gain;
    if (eventType === 'voice_mic') this.voiceHeardCount += 1;
    else if (eventType === 'pet' || eventType === 'boop' || eventType === 'hand_guide' || eventType === 'pirouette') this.touchEventsCount += 1;
    else this.dialoguesCount += 1;

    if (utterance) {
      const cleanUtt = String(utterance).slice(0, 140);
      this.lastUtterance = cleanUtt;
      if (cleanUtt.length >= 6 && !this.learnedPhrases.includes(cleanUtt)) {
        this.learnedPhrases.unshift(cleanUtt);
        if (this.learnedPhrases.length > MAX_LEARNED_PHRASES) {
          this.learnedPhrases.length = MAX_LEARNED_PHRASES;
        }
      }
    }

    const nextInfo = this.getStageInfo(this.speechXp);
    const promoted = nextInfo.stage.level > prevStage.level;
    if (promoted && !this.stageMilestones[nextInfo.stage.level]) {
      this.stageMilestones[nextInfo.stage.level] = Date.now();
    }

    this.saveState();
    const snap = this.getSnapshot();
    this.notify(snap);

    if (promoted) {
      this.onPromoteCallbacks.forEach((cb) => {
        try { cb(snap, prevStage); } catch {}
      });
    }

    return { awarded: gain, promoted, snapshot: snap };
  }

  pickLineForTopic(topic = 'idleAmbient') {
    const { stage } = this.getStageInfo();
    const stagePool = STAGE_PUFFIK_LINES[stage.level] || STAGE_PUFFIK_LINES[1];
    const lines = stagePool[topic] || stagePool.idleAmbient;
    const line = lines[this.phraseCursor % lines.length];
    this.phraseCursor += 1;
    this.lastUtterance = line;
    this.saveState();
    return line;
  }

  getSampleLine() {
    return this.pickLineForTopic('sample');
  }

  getVoiceSynthesisProfile() {
    const { stage } = this.getStageInfo();
    return {
      level: stage.level,
      title: stage.title,
      pitchMult: stage.pitchMult,
      rateMult: stage.rateMult,
      formantHz: stage.formantHz
    };
  }

  getLlmStylePrompt() {
    const { stage } = this.getStageInfo();
    return stage.llmStyleHint;
  }

  resetEvolution() {
    this.speechXp = 0;
    this.voiceHeardCount = 0;
    this.touchEventsCount = 0;
    this.dialoguesCount = 0;
    this.lastUtterance = '';
    this.phraseCursor = 0;
    this.stageMilestones = { 1: Date.now() };
    this.learnedPhrases = [];
    this.lastAwardTimes.clear();
    this.saveState();
    const snap = this.getSnapshot();
    this.notify(snap);
    return snap;
  }

  getSnapshot() {
    const { stage, nextStage, progressPct } = this.getStageInfo(this.speechXp);
    const unlockedWords = Math.min(stage.vocabularyCap, 4 + Math.round(this.speechXp * 0.36));
    const bridgeStatus = puffikLanguageStorageBridge.getStatus();
    return {
      speechXp: this.speechXp,
      level: stage.level,
      stageId: stage.id,
      code: stage.code,
      title: stage.title,
      description: stage.description,
      nextStageTitle: nextStage ? nextStage.title : null,
      nextStageXp: nextStage ? nextStage.minXp : null,
      xpToNext: nextStage ? Math.max(0, nextStage.minXp - this.speechXp) : 0,
      progressPct,
      pitchMult: stage.pitchMult,
      rateMult: stage.rateMult,
      formantHz: stage.formantHz,
      unlockedWords,
      voiceHeardCount: this.voiceHeardCount,
      touchEventsCount: this.touchEventsCount,
      dialoguesCount: this.dialoguesCount,
      lastUtterance: this.lastUtterance,
      learnedPhrasesCount: this.learnedPhrases.length,
      stageMilestones: { ...this.stageMilestones },
      sessionCount: bridgeStatus.sessionCount
    };
  }

  onPromote(fn) {
    if (typeof fn !== 'function') return () => {};
    this.onPromoteCallbacks.add(fn);
    return () => this.onPromoteCallbacks.delete(fn);
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(snap = null) {
    const s = snap || this.getSnapshot();
    this.listeners.forEach((fn) => {
      try { fn(s); } catch {}
    });
  }
}

export const puffikSpeechEvolution = new PuffikSpeechEvolutionManager();
