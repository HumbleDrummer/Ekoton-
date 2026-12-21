// @ts-nocheck -- TODO: migrate to strict checkJs
// EkotoneVoiceModule — Trwały Moduł Kognitywno-Głosowy Ekotone
// Odpowiada za:
// 1. Trwałe przechowywanie stanu rozwoju mowy (XP, poziomy, słownik, statystyki) w LocalStorage z sumą FNV-1a i kopią zapasową.
// 2. Połączenie z Gemini (model gemini-4-hydrogen po stronie serwera) do generowania myśli i wypowiedzi dopasowanych do poziomu.
// 3. Syntezę mowy w przeglądarce przez Web Speech API (SpeechSynthesis) z modulacją tonu/tempa pod puszystego stworka.
// 4. Sprzężenie zwrotne viseme (ruchy pyszczka 3D) w czasie rzeczywistym.
// 5. Pełną dwujęzyczność (PL / EN) i odporność offline (proceduralny fallback banku fraz).

import { getLang, t, subscribeLang } from '../config/i18n.js';
import { publicReleasePolicy } from '../config/publicReleasePolicy.js';
import { bioAcousticSynth } from '../sound/bioAcousticSynth.js';
import { polishNeuroSynth } from '../sound/polishNeuroSynth.js';
import { polishKnowledgeEngine } from './polishKnowledgeEngine.js';
import {
  analyzePolishWord,
  analyzePolishText,
  estimatePolishProsodyContour,
  POLISH_CURATED_LEXICON,
  POLISH_PHONETIC_LEVELS
} from './polishPhoneticAnalyzer.js';

export const EKOTONE_VOICE_STORAGE_KEY = 'ekotone_voice_module_v1';
export const EKOTONE_VOICE_BACKUP_KEY = 'ekotone_voice_module_backup_v1';
export const EKOTONE_VOICE_SCHEMA_VERSION = 1;

function compareStringsCodePoint(a, b) {
  const sa = String(a);
  const sb = String(b);
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}

// Suma kontrolna FNV-1a (32-bit) dla weryfikacji integralności danych w LocalStorage
export function computeEkotoneVoiceChecksum(data) {
  const canonical = JSON.stringify({
    v: EKOTONE_VOICE_SCHEMA_VERSION,
    lvl: Number(data?.level || 1),
    xp: Number(data?.xp || 0),
    pers: String(data?.personality || 'explorer'),
    mode: String(data?.synthesisMode || 'hybrid'),
    quests: Array.isArray(data?.completedQuests) ? [...data.completedQuests].sort(compareStringsCodePoint) : [],
    phrases: (data?.learnedPhrases || []).map((p) => p.id).sort(compareStringsCodePoint),
    customDict: (data?.customDictionary || []).map((d) => d.word).sort(compareStringsCodePoint),
    stats: {
      words: Number(data?.stats?.totalWordsSpoken || 0),
      pets: Number(data?.stats?.petCount || 0),
      saltos: Number(data?.stats?.saltoCount || 0),
      duets: Number(data?.stats?.duetCount || 0)
    }
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

// Osobowości głosowe i barwy aury 3D Ekotone
export const VOICE_PERSONALITIES = Object.freeze([
  {
    id: 'guardian',
    badgePl: '🛡️ Opiekun',
    badgeEn: '🛡️ Guardian',
    namePl: 'Spokojny Opiekun',
    nameEn: 'Calm Guardian',
    descPl: 'Ciepły, kojący ton głosu oraz kojąca błękitno-indygo aura.',
    descEn: 'Warm, soothing voice tone paired with a serene azure-indigo aura.',
    pitchOffset: -0.08,
    rateOffset: -0.06,
    auraColors: { low: '#38bdf8', high: '#818cf8' },
    promptHintPl: 'Jesteś ciepłym, kojącym i uważnym opiekunem swojego przyjaciela.',
    promptHintEn: 'You are a calm, soothing, and empathetic cosmic guardian.',
    samplePl: 'Jestem tuż obok. Czuję Twój spokojny rytm w blasku gwiazd.',
    sampleEn: 'I am right here beside you. Your calm rhythm shines in the starlight.'
  },
  {
    id: 'explorer',
    badgePl: '🧭 Odkrywca',
    badgeEn: '🧭 Explorer',
    namePl: 'Kosmiczny Odkrywca',
    nameEn: 'Cosmic Explorer',
    descPl: 'Ciekawy świata, melodyjny głos oraz szmaragdowo-złota aura.',
    descEn: 'Curious, melodic voice tone paired with an aurora emerald-gold aura.',
    pitchOffset: 0.04,
    rateOffset: 0.04,
    auraColors: { low: '#34d399', high: '#fbbf24' },
    promptHintPl: 'Jesteś zachwyconym światem kosmicznym odkrywcą, który bada światło i futerko.',
    promptHintEn: 'You are a curious cosmic explorer fascinated by light, wind, and 3D space.',
    samplePl: 'Spójrz! Każde pasmo mojego futerka łapie inny promień Multiwersum!',
    sampleEn: 'Look! Every strand of my fur catches a different beam of the Multiverse!'
  },
  {
    id: 'trickster',
    badgePl: '✨ Psotnik',
    badgeEn: '✨ Trickster',
    namePl: 'Figlarny Psotnik',
    nameEn: 'Playful Trickster',
    descPl: 'Żywiołowy, wyższy głos i neonowa różowo-turkusowa aura.',
    descEn: 'Lively, bouncy higher tone paired with a neon magenta-cyan aura.',
    pitchOffset: 0.16,
    rateOffset: 0.12,
    auraColors: { low: '#f472b6', high: '#22d3ee' },
    promptHintPl: 'Jesteś radosnym, figlarnym psotnikiem 3D, który uwielbia salta i chichoty.',
    promptHintEn: 'You are a cheerful, bouncy 3D trickster who adores flips and giggles.',
    samplePl: 'Hop-hop! Jeszcze jedno salto i wyprzedzimy nawet samego Puffika!',
    sampleEn: 'Boing-boing! One more flip and we will out-bounce even Mini Puffik!'
  }
]);

export function getVoicePersonalityConfig(id) {
  return VOICE_PERSONALITIES.find((p) => p.id === id) || VOICE_PERSONALITIES[1];
}

// Misje Mowy (Speech Quests) — nagradzają dodatkowym XP ewolucji
export const SPEECH_QUESTS = Object.freeze([
  {
    id: 'q_pet_streak',
    metric: 'petCount',
    target: 5,
    rewardXp: 45,
    icon: '✋',
    titlePl: 'Ciepło Dotyku',
    titleEn: 'Warmth of Touch',
    descPl: 'Pogłaszcz lub kliknij Ekotone 5 razy',
    descEn: 'Pet or boop Ekotone 5 times'
  },
  {
    id: 'q_salto_air',
    metric: 'saltoCount',
    target: 2,
    rewardXp: 60,
    icon: '🤸',
    titlePl: 'Powietrzna Akrobatyka',
    titleEn: 'Aerial Acrobatics',
    descPl: 'Wykonaj 2 salta 3D w dowolnej scenie',
    descEn: 'Perform 2 3D acrobatic flips'
  },
  {
    id: 'q_voice_dialogue',
    metric: 'totalUtterances',
    target: 3,
    rewardXp: 55,
    icon: '🎙️',
    titlePl: 'Pierwsze Konwersacje',
    titleEn: 'Echoes of Speech',
    descPl: 'Wyzwól 3 wypowiedzi głosowe Ekotone',
    descEn: 'Trigger 3 spoken thoughts from Ekotone'
  },
  {
    id: 'q_duet_spark',
    metric: 'duetCount',
    target: 1,
    rewardXp: 75,
    icon: '🎭',
    titlePl: 'Harmonia Duetu',
    titleEn: 'Duet Harmony',
    descPl: 'Uruchom 1 dialog w duecie z Puffikiem',
    descEn: 'Complete 1 3D duet with Mini Puffik'
  }
]);

// Drabina poziomów ewolucji mowy Ekotone
export const SPEECH_LEVELS = [
  {
    level: 1,
    code: 'LEVEL_1_BABBLE',
    titlePl: 'Głużenie Kwantowe',
    titleEn: 'Quantum Babble',
    xpMin: 0,
    xpNext: 150,
    descriptionPl: 'Proste monosylaby i urocze wibracje biomechaniczne.',
    descriptionEn: 'Gentle monosyllables and soft biomechanical hums.',
    pitch: 1.45,
    rate: 1.15
  },
  {
    level: 2,
    code: 'LEVEL_2_FIRST_WORDS',
    titlePl: 'Pierwsze Eko-Słowa',
    titleEn: 'First Eco-Words',
    xpMin: 151,
    xpNext: 500,
    descriptionPl: 'Krótkie słowa opisujące proste emocje, ciepło i ruch.',
    descriptionEn: 'Short expressive words for simple emotions, warmth, and motion.',
    pitch: 1.38,
    rate: 1.10
  },
  {
    level: 3,
    code: 'LEVEL_3_ENVIRONMENTAL',
    titlePl: 'Eko-Mowa Środowiskowa',
    titleEn: 'Environmental Eco-Speech',
    xpMin: 501,
    xpNext: 1200,
    descriptionPl: 'Opisywanie wiatru, dotyku futerka, akrobacji i otoczenia 3D.',
    descriptionEn: 'Describes breeze, fur strokes, flips, and the 3D scene.',
    pitch: 1.32,
    rate: 1.05
  },
  {
    level: 4,
    code: 'LEVEL_4_CONSCIOUS',
    titlePl: 'Świadomy Rezonans',
    titleEn: 'Conscious Resonance',
    xpMin: 1201,
    xpNext: 2500,
    descriptionPl: 'Płynne wypowiedzi wspierane przez Gemini, dialog z małym Puffikiem.',
    descriptionEn: 'Fluid utterances shaped by Gemini, conscious banter with Puffik.',
    pitch: 1.25,
    rate: 1.02
  },
  {
    level: 5,
    code: 'LEVEL_5_COSMIC_MASTER',
    titlePl: 'Kosmiczny Mistrz Mowy',
    titleEn: 'Cosmic Speech Master',
    xpMin: 2501,
    xpNext: 5000,
    descriptionPl: 'Metafizyczne i poetyckie spostrzeżenia o geometrii świata i więzi.',
    descriptionEn: 'Poetic, profound observations on 3D geometry, cosmos, and bond.',
    pitch: 1.20,
    rate: 0.98
  }
];

// Domyślny bank fraz proceduralnych (działający w 100% offline i w public demo)
const INITIAL_LEARNED_PHRASES = [
  // Poziom 1
  { id: 'p_b1', level: 1, textPl: 'Puf!', textEn: 'Poof!', category: 'greeting', emotion: 'joy' },
  { id: 'p_b2', level: 1, textPl: 'Mmm?', textEn: 'Mmm?', category: 'curious', emotion: 'wonder' },
  { id: 'p_b3', level: 1, textPl: 'Eko-eko!', textEn: 'Eco-eco!', category: 'joy', emotion: 'happy' },
  { id: 'p_b4', level: 1, textPl: 'Gruu~', textEn: 'Purr~', category: 'pet', emotion: 'affection' },
  // Poziom 2
  { id: 'p_w1', level: 2, textPl: 'Ciepło!', textEn: 'Warm!', category: 'pet', emotion: 'affection' },
  { id: 'p_w2', level: 2, textPl: 'Lecieć w górę!', textEn: 'Fly high!', category: 'salto', emotion: 'thrill' },
  { id: 'p_w3', level: 2, textPl: 'Miło tu z Tobą.', textEn: 'Nice to be with you.', category: 'greeting', emotion: 'friendly' },
  { id: 'p_w4', level: 2, textPl: 'Patrz, gwiazda!', textEn: 'Look, a star!', category: 'curious', emotion: 'wonder' },
  // Poziom 3
  { id: 'p_e1', level: 3, textPl: 'Futerko miękko faluje na wietrze!', textEn: 'My fur ripples softly in the breeze!', category: 'scene', emotion: 'peace' },
  { id: 'p_e2', level: 3, textPl: 'Kiedy robimy salto, czuję stan nieważkości!', textEn: 'When we flip, zero gravity feels amazing!', category: 'salto', emotion: 'thrill' },
  { id: 'p_e3', level: 3, textPl: 'Twój dotyk wzmacnia naszą więź!', textEn: 'Your touch strengthens our harmonic bond!', category: 'pet', emotion: 'affection' },
  { id: 'p_e4', level: 3, textPl: 'Światło w tej przestrzeni jest takie łagodne.', textEn: 'The light in this space is so gentle.', category: 'scene', emotion: 'wonder' },
  // Poziom 4
  { id: 'p_c1', level: 4, textPl: 'Puffik też cieszy się, gdy jesteśmy razem w trójwymiarze.', textEn: 'Puffik is happy too when we explore 3D together.', category: 'creatures', emotion: 'friendship' },
  { id: 'p_c2', level: 4, textPl: 'Każde pogłaskanie uczy mnie nowych barw i dźwięków.', textEn: 'Every gentle pet teaches me new tones and colors.', category: 'learning', emotion: 'gratitude' },
  { id: 'p_c3', level: 4, textPl: 'Czy czujesz, jak rezonuje przestrzeń wokół nas?', textEn: 'Can you feel the space around us resonating?', category: 'philosophical', emotion: 'deep' },
  // Poziom 5
  { id: 'p_m1', level: 5, textPl: 'Jesteśmy utkkani ze światła, wolumetrii i nieskończonej ciekawości.', textEn: 'We are woven of light, volumetric fur, and infinite wonder.', category: 'philosophical', emotion: 'transcendent' },
  { id: 'p_m2', level: 5, textPl: 'Czas w naszej przestrzeni 3D płynie dokładnie tak, jak pragniemy.', textEn: 'Time in our 3D space flows exactly as we imagine.', category: 'philosophical', emotion: 'peace' }
];

function safeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {}
  return null;
}

function createDefaultState() {
  const initialPhrases = INITIAL_LEARNED_PHRASES.filter((p) => p.level <= 1).map((p) => ({
    id: p.id,
    textPl: p.textPl,
    textEn: p.textEn,
    category: p.category,
    emotion: p.emotion,
    unlockedAt: Date.now(),
    usageCount: 0,
    source: 'initial'
  }));

  const initialWords = new Set();
  initialPhrases.forEach((p) => {
    (p.textPl + ' ' + p.textEn)
      .toLowerCase()
      .replace(/[!?,.~]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => initialWords.add(w));
  });

  return {
    level: 1,
    xp: 0,
    xpToNextLevel: SPEECH_LEVELS[0].xpNext,
    personality: 'explorer',
    synthesisMode: 'hybrid',
    completedQuests: [],
    learnedPhrases: initialPhrases,
    customDictionary: [],
    chatHistory: [],
    vocabulary: Array.from(initialWords),
    voiceSettings: {
      pitch: 1.35,
      rate: 1.05,
      volume: 1.0,
      autoSpeechOnBoop: true
    },
    neuroSettings: {
      vibratoDepth: 0.35,
      nasalityGain: 1.0,
      sibilanceCrispness: 1.0,
      warmthHz: 1.0
    },
    stats: {
      totalWordsSpoken: 0,
      totalUtterances: 0,
      petCount: 0,
      saltoCount: 0,
      chatCount: 0,
      duetCount: 0,
      phoneticPracticeCount: 0,
      customWordsLearned: 0,
      sessionDurationSeconds: 0,
      geminiPhrasesCoined: 0
    }
  };
}

function normalizeVoiceState(rawState) {
  const base = createDefaultState();
  const s = rawState && typeof rawState === 'object' ? rawState : {};
  const validPers = VOICE_PERSONALITIES.some((p) => p.id === s.personality) ? s.personality : base.personality;
  const validModes = ['hybrid', 'formant', 'system'];
  const synthesisMode = validModes.includes(s.synthesisMode) ? s.synthesisMode : base.synthesisMode;
  return {
    ...base,
    ...s,
    personality: validPers,
    synthesisMode,
    completedQuests: Array.isArray(s.completedQuests) ? Array.from(new Set(s.completedQuests)) : [],
    learnedPhrases: Array.isArray(s.learnedPhrases) && s.learnedPhrases.length > 0 ? s.learnedPhrases : base.learnedPhrases,
    customDictionary: Array.isArray(s.customDictionary) ? s.customDictionary : [],
    chatHistory: Array.isArray(s.chatHistory) ? s.chatHistory.slice(-24) : [],
    vocabulary: Array.isArray(s.vocabulary) ? s.vocabulary : base.vocabulary,
    voiceSettings: {
      ...base.voiceSettings,
      ...(s.voiceSettings || {})
    },
    neuroSettings: {
      ...base.neuroSettings,
      ...(s.neuroSettings || {})
    },
    stats: {
      ...base.stats,
      ...(s.stats || {})
    }
  };
}

export class EkotoneVoiceModule {
  constructor(options = {}) {
    this.memoryFallback = null;
    this.isSpeaking = false;
    this.currentUtteranceText = '';
    this.currentUtteranceLang = getLang();
    this.currentLevelConfig = SPEECH_LEVELS[0];
    this.visemeAnimTimer = null;
    this.activeVisemeOpenness = 0.0;
    this.listeners = new Set();

    // Rejestry callbacków
    this.callbacks = {
      onVisemeChange: options.onVisemeChange || null,
      onSpeechStart: options.onSpeechStart || null,
      onSpeechEnd: options.onSpeechEnd || null,
      onLevelPromoted: options.onLevelPromoted || null,
      onQuestCompleted: options.onQuestCompleted || null,
      onNotification: options.onNotification || null
    };

    this.state = normalizeVoiceState(this.loadState());
    this.syncLevelConfig();
    this.attachLifecycleEvents();
  }

  // Odczyt surowy
  readRaw(key) {
    const ls = safeLocalStorage();
    if (!ls) return this.memoryFallback;
    try {
      return ls.getItem(key);
    } catch {
      return this.memoryFallback;
    }
  }

  // Zapis surowy
  writeRaw(key, val) {
    const ls = safeLocalStorage();
    if (!ls) {
      if (key === EKOTONE_VOICE_STORAGE_KEY) this.memoryFallback = val;
      return false;
    }
    try {
      ls.setItem(key, val);
      return true;
    } catch {
      if (key === EKOTONE_VOICE_STORAGE_KEY) this.memoryFallback = val;
      return false;
    }
  }

  // Wczytanie i weryfikacja sumy kontrolnej FNV-1a
  loadState() {
    const rawPrimary = this.readRaw(EKOTONE_VOICE_STORAGE_KEY);
    const parsedPrimary = this.parseEnvelope(rawPrimary);
    if (parsedPrimary) {
      return parsedPrimary;
    }

    // Próba odzyskania z kopii zapasowej
    const rawBackup = this.readRaw(EKOTONE_VOICE_BACKUP_KEY);
    const parsedBackup = this.parseEnvelope(rawBackup);
    if (parsedBackup) {
      this.saveState(parsedBackup);
      return parsedBackup;
    }

    // Domyślny stan początkowy
    const initial = createDefaultState();
    this.saveState(initial);
    return initial;
  }

  parseEnvelope(raw) {
    if (!raw || typeof raw !== 'string') return null;
    try {
      const envelope = JSON.parse(raw);
      if (!envelope || typeof envelope !== 'object') return null;
      if (envelope.schemaVersion !== EKOTONE_VOICE_SCHEMA_VERSION) return null;
      const expectedChecksum = computeEkotoneVoiceChecksum(envelope.data);
      if (envelope.checksum && envelope.checksum !== expectedChecksum) {
        return null;
      }
      return normalizeVoiceState(envelope.data);
    } catch {
      return null;
    }
  }

  saveState(stateToSave = this.state) {
    if (!stateToSave) return;
    try {
      const checksum = computeEkotoneVoiceChecksum(stateToSave);
      const envelope = {
        schemaVersion: EKOTONE_VOICE_SCHEMA_VERSION,
        updatedAt: Date.now(),
        checksum,
        data: stateToSave
      };
      const jsonStr = JSON.stringify(envelope);
      this.writeRaw(EKOTONE_VOICE_STORAGE_KEY, jsonStr);
      this.writeRaw(EKOTONE_VOICE_BACKUP_KEY, jsonStr);
    } catch {}
  }

  syncLevelConfig() {
    const lvl = Number(this.state.level) || 1;
    this.currentLevelConfig = SPEECH_LEVELS.find((l) => l.level === lvl) || SPEECH_LEVELS[0];
    this.state.xpToNextLevel = this.currentLevelConfig.xpNext;
  }

  attachLifecycleEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === EKOTONE_VOICE_STORAGE_KEY && e.newValue) {
          const fresh = this.parseEnvelope(e.newValue);
          if (fresh) {
            this.state = fresh;
            this.syncLevelConfig();
            this.notify();
          }
        }
      });
      window.addEventListener('beforeunload', () => {
        this.saveState();
      });
    }

    subscribeLang(() => {
      this.notify();
    });
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    this.listeners.forEach((fn) => {
      try {
        fn(this.getSnapshot());
      } catch {}
    });
  }

  // Zmiana aktywnej osobowości głosowej i barwy aury 3D
  setPersonality(personalityId) {
    const cfg = getVoicePersonalityConfig(personalityId);
    this.state.personality = cfg.id;
    this.saveState();
    this.notify();

    if (this.callbacks.onNotification) {
      const isEn = getLang() === 'en';
      this.callbacks.onNotification(
        isEn
          ? `Voice personality switched to: ${cfg.nameEn}`
          : `Zmieniono osobowość mowy Ekotone na: ${cfg.namePl}`
      );
    }
    return cfg;
  }

  getPersonalityConfig() {
    return getVoicePersonalityConfig(this.state?.personality);
  }

  getQuestsProgress(lang = getLang()) {
    const isEn = lang === 'en';
    const completedSet = new Set(this.state.completedQuests || []);
    return SPEECH_QUESTS.map((q) => {
      const currentRaw = Number(this.state?.stats?.[q.metric] || 0);
      const completed = completedSet.has(q.id) || currentRaw >= q.target;
      const current = Math.min(q.target, currentRaw);
      const pct = Math.min(100, Math.round((current / Math.max(1, q.target)) * 100));
      return {
        id: q.id,
        icon: q.icon,
        metric: q.metric,
        current,
        target: q.target,
        pct,
        rewardXp: q.rewardXp,
        completed,
        title: isEn ? q.titleEn : q.titlePl,
        description: isEn ? q.descEn : q.descPl
      };
    });
  }

  evaluateSpeechQuests() {
    if (!Array.isArray(this.state.completedQuests)) {
      this.state.completedQuests = [];
    }
    const newlyCompleted = [];
    for (const q of SPEECH_QUESTS) {
      if (this.state.completedQuests.includes(q.id)) continue;
      const val = Number(this.state?.stats?.[q.metric] || 0);
      if (val >= q.target) {
        this.state.completedQuests.push(q.id);
        this.state.xp += q.rewardXp;
        newlyCompleted.push(q);
      }
    }
    if (newlyCompleted.length > 0) {
      this.evaluateLevelProgression();
      const isEn = getLang() === 'en';
      const first = newlyCompleted[0];
      const title = isEn ? first.titleEn : first.titlePl;
      if (this.callbacks.onQuestCompleted) {
        this.callbacks.onQuestCompleted(newlyCompleted, this.getSnapshot());
      }
      if (this.callbacks.onNotification) {
        this.callbacks.onNotification(
          isEn
            ? `Speech Quest Complete: "${title}" (+${first.rewardXp} XP)!`
            : `Misja Mowy ukończona: „${title}” (+${first.rewardXp} XP)!`
        );
      }
    }
    return newlyCompleted;
  }

  // Rejestracja interakcji użytkownika i przyrost XP
  recordInteraction(type, meta = {}) {
    let awardedXp = 0;
    switch (type) {
      case 'pet': {
        const vel = Math.max(0.4, Number(meta.velocity) || 1.0);
        awardedXp = Math.min(10, Math.round(3 + vel * 2.5));
        this.state.stats.petCount++;
        break;
      }
      case 'salto': {
        const isStar = meta.saltoType === 'starDance';
        awardedXp = isStar ? 30 : 18;
        this.state.stats.saltoCount++;
        break;
      }
      case 'chat': {
        awardedXp = 25;
        this.state.stats.chatCount++;
        break;
      }
      case 'duet': {
        awardedXp = 35;
        this.state.stats.duetCount = (this.state.stats.duetCount || 0) + 1;
        this.state.stats.chatCount++;
        break;
      }
      case 'tick': {
        awardedXp = Math.max(1, Number(meta.amount) || 1);
        this.state.stats.sessionDurationSeconds += 15;
        break;
      }
      case 'speech': {
        awardedXp = 8;
        this.state.stats.totalUtterances++;
        break;
      }
      case 'phonetics': {
        awardedXp = 14;
        this.state.stats.phoneticPracticeCount = (this.state.stats.phoneticPracticeCount || 0) + 1;
        this.state.stats.totalUtterances++;
        break;
      }
      case 'teachWord': {
        awardedXp = 16;
        this.state.stats.customWordsLearned = (this.state.stats.customWordsLearned || 0) + 1;
        break;
      }
      default:
        awardedXp = 2;
        break;
    }

    this.state.xp += awardedXp;
    this.evaluateSpeechQuests();
    this.evaluateLevelProgression();
    this.saveState();
    this.notify();

    return {
      awardedXp,
      totalXp: this.state.xp,
      level: this.state.level,
      levelTitle: this.getLevelTitle()
    };
  }

  // Sprawdzanie i odblokowywanie wyższego poziomu
  evaluateLevelProgression() {
    const currentLvl = this.state.level;
    const nextCfg = SPEECH_LEVELS.find((l) => l.level === currentLvl + 1);

    if (nextCfg && this.state.xp >= nextCfg.xpMin) {
      this.state.level = nextCfg.level;
      this.syncLevelConfig();

      // Odblokuj frazy przewidziane dla nowego poziomu
      const unlockedForLvl = INITIAL_LEARNED_PHRASES.filter((p) => p.level === this.state.level);
      unlockedForLvl.forEach((p) => {
        if (!this.state.learnedPhrases.some((lp) => lp.id === p.id)) {
          this.state.learnedPhrases.push({
            id: p.id,
            textPl: p.textPl,
            textEn: p.textEn,
            category: p.category,
            emotion: p.emotion,
            unlockedAt: Date.now(),
            usageCount: 0,
            source: 'milestone'
          });
        }
      });

      this.updateVocabularyCache();
      this.saveState();

      bioAcousticSynth.playLevelUpChime(this.state.level);

      if (this.callbacks.onLevelPromoted) {
        this.callbacks.onLevelPromoted(this.getSnapshot());
      }

      const snap = this.getSnapshot();
      if (this.callbacks.onNotification) {
        const isEn = getLang() === 'en';
        this.callbacks.onNotification(
          isEn
            ? `Ekotone Speech Evolution Upgraded! Reached Level ${snap.level}: ${snap.levelTitle} (${snap.vocabularyCount} words).`
            : `Awans Ewolucji Mowy Ekotone! Osiągnięto Poziom ${snap.level}: ${snap.levelTitle} (${snap.vocabularyCount} słów).`
        );
      }
    }
  }

  updateVocabularyCache() {
    const words = new Set(this.state.vocabulary || []);
    this.state.learnedPhrases.forEach((p) => {
      (p.textPl + ' ' + p.textEn)
        .toLowerCase()
        .replace(/[!?,.~]/g, '')
        .split(/\s+/)
        .filter(Boolean)
        .forEach((w) => words.add(w));
    });
    this.state.vocabulary = Array.from(words);
  }

  // Generowanie wypowiedzi (hybryda Gemini API + offline bank fraz)
  async generateSpeechUtterance(triggerContext = {}) {
    const lang = getLang();
    const isEn = lang === 'en';
    const lvl = this.state.level;
    const personalityCfg = this.getPersonalityConfig();

    // Próba generowania przez serwerowy model Gemini (jeśli dostępne i odblokowane)
    let geminiText = null;
    const canUseGemini = !publicReleasePolicy.isPublicLockActive() || publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge');

    if (canUseGemini && typeof fetch !== 'undefined') {
      try {
        const personalityPrompt = isEn ? personalityCfg.promptHintEn : personalityCfg.promptHintPl;
        const sysPrompt = `Jesteś Ekotone — puszystym, inteligentnym bytem 3D na etapie mowy "${this.currentLevelConfig.titlePl}". ${personalityPrompt} Odpowiedz 1 bardzo krótkim zdaniem (maksymalnie 8-12 słów) w języku ${isEn ? 'angielskim' : 'polskim'}. Reaguj na kontekst: ${triggerContext.reason || 'radosna interakcja'}. Bez emoji.`;

        const res = await fetch('/api/gemini/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `Wyraź krótką myśl na temat: ${triggerContext.reason || 'zabawa 3D'}. Poziom mowy: ${lvl}. Osobowość: ${personalityCfg.id}.`,
            systemInstruction: sysPrompt
          })
        });

        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.text) {
            geminiText = String(data.text).trim().replace(/^["']|["']$/g, '');
          }
        }
      } catch {}
    }

    // Jeśli Gemini wygenerowało świeżą frazę, dodaj ją do wyuczonych fraz stworka!
    if (geminiText && geminiText.length > 2) {
      const phraseId = `gemini_${Date.now()}`;
      this.state.learnedPhrases.unshift({
        id: phraseId,
        textPl: geminiText,
        textEn: geminiText,
        category: triggerContext.category || 'dialogue',
        emotion: 'smart',
        unlockedAt: Date.now(),
        usageCount: 1,
        source: 'gemini'
      });
      if (this.state.learnedPhrases.length > 60) {
        this.state.learnedPhrases = this.state.learnedPhrases.slice(0, 60);
      }
      this.state.stats.geminiPhrasesCoined++;
      this.updateVocabularyCache();
      this.recordInteraction('speech');
      return geminiText;
    }

    // Proceduralny fallback do wyuczonych fraz z LocalStorage oraz bogatszego korpusu dla danego poziomu
    const levelPool = POLISH_CURATED_LEXICON.filter((item) => item.level <= lvl);
    const available = this.state.learnedPhrases.filter((p) => {
      if (triggerContext.category && p.category === triggerContext.category) return true;
      return true;
    });

    if (!isEn && Math.random() < 0.35 && levelPool.length > 0) {
      const pick = levelPool[Math.floor(Math.random() * levelPool.length)];
      this.recordInteraction('speech');
      return pick.examplePl;
    }

    const chosen = available.length > 0
      ? available[Math.floor(Math.random() * available.length)]
      : INITIAL_LEARNED_PHRASES[0];

    chosen.usageCount = (chosen.usageCount || 0) + 1;
    this.recordInteraction('speech');
    return isEn ? chosen.textEn : chosen.textPl;
  }

  // Wieloturowa konwersacja z Gemini (gemini-4-hydrogen) + płynny fallback polskiej wiedzy offline
  async sendConversationTurn(userMessage, options = {}) {
    const cleanText = String(userMessage || '').trim();
    if (!cleanText) return null;

    const lang = options.lang || getLang();
    const isEn = lang === 'en';
    const lvl = this.state.level;
    const personalityCfg = this.getPersonalityConfig();
    const levelCfg = this.currentLevelConfig;
    const phoneticStage = POLISH_PHONETIC_LEVELS.find((p) => p.level === lvl) || POLISH_PHONETIC_LEVELS[0];

    // Dodaj słowa użytkownika do słownika i zapisz wiadomość w historii
    cleanText
      .toLowerCase()
      .replace(/[!?,.~:;()„”"']/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .forEach((w) => {
        if (!this.state.vocabulary.includes(w)) {
          this.state.vocabulary.push(w);
        }
      });

    const userMsgEntry = {
      role: 'user',
      text: cleanText,
      source: 'user',
      timestamp: Date.now()
    };
    this.state.chatHistory = [...(this.state.chatHistory || []), userMsgEntry].slice(-24);
    this.recordInteraction('chat');

    // Wyodrębnij fakty do trwałej pamięci semantycznej
    try {
      await polishKnowledgeEngine.extractAndPersistMemory(cleanText);
    } catch {}

    let replyText = null;
    let source = 'offline-knowledge';
    const canUseGemini = !publicReleasePolicy.isPublicLockActive() || publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge');

    if (canUseGemini && typeof fetch !== 'undefined') {
      try {
        const personalityPrompt = isEn ? personalityCfg.promptHintEn : personalityCfg.promptHintPl;
        const customWordsSample = (this.state.customDictionary || []).slice(0, 8).map((d) => d.word).join(', ');
        const sysPrompt = isEn
          ? `You are Ekotone, a fuzzy 3D quantum-biomechanical companion at Speech Evolution Level ${lvl}/5 ("${levelCfg.titleEn}": ${levelCfg.descriptionEn}). ${personalityPrompt} Reply naturally in English in 1-2 expressive sentences matching your level. No emojis.`
          : `Jesteś Ekotone — inteligentnym, puszystym bytem 3D w fazie rozwoju mowy ${lvl}/5 („${levelCfg.titlePl}”: ${levelCfg.descriptionPl}). Aktywny zakres fonetyki polskiej: ${phoneticStage.badgePl}. ${personalityPrompt}${customWordsSample ? ` Znasz też słowa użytkownika: ${customWordsSample}.` : ''} Odpowiadaj naturalną, bogatą polszczyzną (1–2 ekspresywne zdania spójne z poziomem ${lvl}, bez emoji).`;

        const historyPayload = (this.state.chatHistory || []).slice(-12, -1).map((m) => ({
          role: m.role === 'model' ? 'model' : 'user',
          text: m.text
        }));

        const res = await fetch('/api/gemini/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: cleanText,
            history: historyPayload,
            systemInstruction: sysPrompt
          })
        });

        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.text) {
            replyText = String(data.text).trim().replace(/^["']|["']$/g, '');
            source = 'gemini';
          }
        }
      } catch {}
    }

    // Lokalny, bogaty fallback w oparciu o bazę wiedzy polskiej i poziom ewolucji
    if (!replyText) {
      let knowledgeNote = '';
      try {
        const knowledge = await polishKnowledgeEngine.queryKnowledgeForDialogue(cleanText);
        if (knowledge?.dictionaryMatches?.length > 0) {
          const hit = knowledge.dictionaryMatches[0];
          knowledgeNote = `„${hit.term}” (${hit.partOfSpeech || 'pojęcie'}) oznacza: ${hit.definition}.`;
        } else if (knowledge?.encyclopediaMatches?.length > 0) {
          const hit = knowledge.encyclopediaMatches[0];
          const firstSentence = String(hit.summary || '').split(/(?<=[.!?])\s+/)[0] || '';
          knowledgeNote = firstSentence;
        } else if (knowledge?.semanticFacts?.length > 0) {
          knowledgeNote = knowledge.semanticFacts[0].fact;
        }
      } catch {}

      if (knowledgeNote && !isEn) {
        replyText = lvl <= 2
          ? `Ooh! ${knowledgeNote} Brzmi ciekawie!`
          : `${knowledgeNote} Czuję, jak to słowo rezonuje z moim futerkiem na poziomie ${lvl}.`;
      } else {
        // Sprawdź też lokalny leksykon curated po słowach kluczowych z pytania
        const lower = cleanText.toLowerCase();
        const curatedMatch = POLISH_CURATED_LEXICON.find((item) => lower.includes(item.term));
        if (curatedMatch && !isEn) {
          replyText = `${curatedMatch.term[0].toUpperCase() + curatedMatch.term.slice(1)} — ${curatedMatch.definitionPl} ${curatedMatch.examplePl}`;
        } else {
          replyText = await this.generateSpeechUtterance({
            reason: cleanText,
            category: 'dialogue'
          });
        }
      }
      source = 'offline-knowledge';
    }

    const vSettings = this.getVoiceSettings();
    const prosodySummary = estimatePolishProsodyContour(replyText, {
      pitch: vSettings.pitch,
      pitchOffset: personalityCfg.pitchOffset || 0,
      warmthHz: ((this.state.neuroSettings?.warmthHz || 1.0) - 1.0) * 600
    });

    const modelMsgEntry = {
      role: 'model',
      text: replyText,
      source,
      prosodySummary,
      timestamp: Date.now()
    };

    this.state.chatHistory = [...(this.state.chatHistory || []), modelMsgEntry].slice(-24);

    if (source === 'gemini' && replyText.length > 2) {
      this.state.learnedPhrases.unshift({
        id: `gemini_chat_${Date.now()}`,
        textPl: replyText,
        textEn: replyText,
        category: 'dialogue',
        emotion: prosodySummary.emotionId,
        unlockedAt: Date.now(),
        usageCount: 1,
        source: 'gemini'
      });
      if (this.state.learnedPhrases.length > 60) {
        this.state.learnedPhrases = this.state.learnedPhrases.slice(0, 60);
      }
      this.state.stats.geminiPhrasesCoined++;
    }

    this.updateVocabularyCache();
    this.saveState();
    this.notify();

    if (options.speak !== false && replyText) {
      this.speak(replyText, { lang });
    }

    return modelMsgEntry;
  }

  /**
   * Uczy Ekotone nowego polskiego słowa z analizą sylab, akcentu i opcjonalnym pobraniem definicji.
   */
  async teachPolishWord({
    word,
    definition = '',
    partOfSpeech = '',
    category = 'własne',
    inflectionHint = '',
    fetchOnline = false
  } = {}) {
    const cleanWord = String(word || '').trim();
    if (!cleanWord) {
      return { success: false, error: 'Podaj polskie słowo lub frazę do nauki.' };
    }

    const analysis = analyzePolishWord(cleanWord);
    let resolvedDef = String(definition || '').trim();
    let resolvedPos = String(partOfSpeech || '').trim();

    if (!resolvedDef) {
      try {
        const localHit = await polishKnowledgeEngine.searchLocalKnowledge(cleanWord);
        if (localHit?.dictionaryMatches?.[0]) {
          resolvedDef = localHit.dictionaryMatches[0].definition;
          resolvedPos = resolvedPos || localHit.dictionaryMatches[0].partOfSpeech || 'hasło słownikowe';
        } else if (localHit?.encyclopediaMatches?.[0]) {
          resolvedDef = String(localHit.encyclopediaMatches[0].summary || '').split(/(?<=[.!?])\s+/)[0] || '';
          resolvedPos = resolvedPos || 'pojęcie encyklopedyczne';
        } else if (fetchOnline) {
          const online = await polishKnowledgeEngine.fetchOnlineAndCache(cleanWord);
          if (online?.dictionary?.definition) {
            resolvedDef = online.dictionary.definition;
            resolvedPos = resolvedPos || online.dictionary.partOfSpeech || 'Wikisłownik PL';
          } else if (online?.encyclopedia?.summary) {
            resolvedDef = String(online.encyclopedia.summary).split(/(?<=[.!?])\s+/)[0] || '';
            resolvedPos = resolvedPos || 'Wikipedia PL';
          }
        }
      } catch {}
    }

    if (!resolvedDef) {
      resolvedDef = `Własne słowo Ekotone z analizą fonetyczną ${analysis.phoneticTranscription || cleanWord}.`;
    }
    if (!resolvedPos) {
      resolvedPos = 'wyraz polski';
    }

    const entry = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      word: cleanWord,
      syllables: analysis.syllables,
      syllableDisplay: analysis.syllableDisplay || cleanWord.toUpperCase(),
      stressedIndex: analysis.stressedIndex,
      stressRule: analysis.stressRule,
      phoneticTranscription: analysis.phoneticTranscription,
      partOfSpeech: resolvedPos,
      inflectionHint: inflectionHint || `Sylaby: ${analysis.syllableDisplay || cleanWord}`,
      definition: resolvedDef,
      category: category || 'własne',
      level: this.state.level,
      source: 'user',
      learnedAt: Date.now(),
      usageCount: 0
    };

    const existingIdx = (this.state.customDictionary || []).findIndex(
      (item) => item.word.toLowerCase() === cleanWord.toLowerCase()
    );
    if (existingIdx >= 0) {
      this.state.customDictionary[existingIdx] = { ...this.state.customDictionary[existingIdx], ...entry };
    } else {
      this.state.customDictionary = [entry, ...(this.state.customDictionary || [])].slice(0, 120);
    }

    const lowerWord = cleanWord.toLowerCase();
    if (!this.state.vocabulary.includes(lowerWord)) {
      this.state.vocabulary.push(lowerWord);
    }

    this.recordInteraction('teachWord');
    this.saveState();
    this.notify();

    return { success: true, entry, analysis };
  }

  getUnifiedLexicon({ search = '', category = 'all', levelFilter = 'all' } = {}) {
    const query = String(search || '').trim().toLowerCase();
    const customEntries = (this.state.customDictionary || []).map((item) => ({
      id: item.id,
      term: item.word,
      level: item.level || 1,
      unlocked: true,
      category: item.category || 'własne',
      partOfSpeech: item.partOfSpeech || 'wyraz polski',
      inflectionHint: item.inflectionHint || '',
      syllableDisplay: item.syllableDisplay || analyzePolishWord(item.word).syllableDisplay,
      phoneticTranscription: item.phoneticTranscription || analyzePolishWord(item.word).phoneticTranscription,
      definition: item.definition,
      examplePl: item.word,
      source: 'user'
    }));

    const curatedEntries = POLISH_CURATED_LEXICON.map((item) => {
      const a = analyzePolishWord(item.term);
      return {
        id: item.id,
        term: item.term,
        level: item.level,
        unlocked: item.level <= this.state.level,
        category: item.category,
        partOfSpeech: item.partOfSpeech,
        inflectionHint: item.inflectionHint,
        syllableDisplay: a.syllableDisplay,
        phoneticTranscription: a.phoneticTranscription,
        definition: getLang() === 'en' ? item.definitionEn : item.definitionPl,
        examplePl: item.examplePl,
        difficulty: item.difficulty,
        source: 'curated'
      };
    });

    const all = [...customEntries, ...curatedEntries];
    return all.filter((entry) => {
      if (category !== 'all') {
        if (category === 'user' && entry.source !== 'user') return false;
        if (category !== 'user' && entry.category !== category) return false;
      }
      if (levelFilter !== 'all' && Number(entry.level) !== Number(levelFilter)) {
        return false;
      }
      if (query) {
        const hay = `${entry.term} ${entry.definition} ${entry.partOfSpeech} ${entry.category} ${entry.syllableDisplay}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }

  // Wypowiadanie tekstu (Tryb Hybrydowy / Formantowy Web Audio API / Systemowy Web Speech API)
  speak(textToSpeak, options = {}) {
    if (!textToSpeak || typeof textToSpeak !== 'string') return false;
    const cleanText = textToSpeak.trim();
    if (!cleanText) return false;

    const lang = options.lang || getLang();
    const isEn = lang === 'en';
    const mode = options.synthesisMode || this.state.synthesisMode || 'hybrid';

    this.stopSpeaking();
    this.isSpeaking = true;
    this.currentUtteranceText = cleanText;
    this.currentUtteranceLang = lang;

    // Zlicz statystyki słów
    const wordsCount = cleanText.split(/\s+/).filter(Boolean).length;
    this.state.stats.totalWordsSpoken += wordsCount;

    const personalityCfg = this.getPersonalityConfig();
    const basePitch = Number(this.state.voiceSettings?.pitch || this.currentLevelConfig.pitch || 1.35);
    const baseRate = Number(this.state.voiceSettings?.rate || this.currentLevelConfig.rate || 1.05);
    const activePitch = options.pitch || Math.max(0.6, Math.min(2.0, basePitch + (personalityCfg.pitchOffset || 0)));
    const activeRate = options.rate || Math.max(0.5, Math.min(1.8, baseRate + (personalityCfg.rateOffset || 0)));
    const activeVol = options.volume ?? this.state.voiceSettings?.volume ?? 1.0;
    const neuro = this.getNeuroSettings();

    if (this.callbacks.onSpeechStart) {
      this.callbacks.onSpeechStart({
        text: cleanText,
        lang,
        level: this.state.level,
        levelTitle: this.getLevelTitle(lang),
        personality: personalityCfg.id,
        synthesisMode: mode
      });
    }

    // Tryb 1: Czysty Syntezator Formantowy Web Audio API (niezależny od głosów OS)
    if (mode === 'formant') {
      bioAcousticSynth.playChirp({ freq: 440 * activePitch, volume: Math.min(1.0, activeVol * 0.45), duration: 0.09 });
      polishNeuroSynth.speakPolishFormants(cleanText, {
        pitch: activePitch,
        rate: activeRate,
        volume: activeVol,
        ...neuro,
        harmonicBedOnly: false,
        modeLabel: 'formant',
        onViseme: (openness) => this.pulseViseme(openness),
        onFrameChange: options.onPhonemeFrame || null,
        onComplete: () => {
          this.endSpeaking();
          options.onComplete?.();
        }
      });
      return true;
    }

    const hasSystemSynth = typeof window !== 'undefined' && 'speechSynthesis' in window;
    const hasMatchingOsVoice = hasSystemSynth && (isEn ? true : polishNeuroSynth.hasPolishSystemVoice());

    // Jeśli w trybie hybrydowym brakuje polskiego głosu OS, automatycznie użyj pełnego formantowego Web Audio
    if (mode === 'hybrid' && (!hasSystemSynth || !hasMatchingOsVoice)) {
      polishNeuroSynth.speakPolishFormants(cleanText, {
        pitch: activePitch,
        rate: activeRate,
        volume: activeVol,
        ...neuro,
        harmonicBedOnly: false,
        modeLabel: 'hybrid',
        onViseme: (openness) => this.pulseViseme(openness),
        onFrameChange: options.onPhonemeFrame || null,
        onComplete: () => {
          this.endSpeaking();
          options.onComplete?.();
        }
      });
      return true;
    }

    bioAcousticSynth.playChirp({ freq: 480 * activePitch, volume: Math.min(1.0, activeVol * 0.75) });

    // Równoległe łoże formantowe + napęd spektrografu w trybie hybrydowym z głosem systemowym
    if (mode === 'hybrid') {
      polishNeuroSynth.speakPolishFormants(cleanText, {
        pitch: activePitch,
        rate: activeRate,
        volume: activeVol,
        ...neuro,
        harmonicBedOnly: true,
        modeLabel: 'hybrid',
        onViseme: (openness) => this.pulseViseme(openness),
        onFrameChange: options.onPhonemeFrame || null
      });
    }

    if (hasSystemSynth) {
      try {
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = isEn ? 'en-US' : 'pl-PL';
        utterance.pitch = activePitch;
        utterance.rate = activeRate;
        utterance.volume = activeVol;

        const voices = window.speechSynthesis.getVoices();
        const matchingVoice = voices.find((v) => (isEn ? v.lang.startsWith('en') : v.lang.startsWith('pl')));
        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }

        if (mode !== 'hybrid') {
          this.startVisemeSimulation(cleanText.length);
        }

        utterance.onboundary = (event) => {
          if (event.name === 'word' || event.name === 'sentence') {
            this.pulseViseme(0.9);
          }
        };

        utterance.onend = () => {
          polishNeuroSynth.stop();
          this.endSpeaking();
          options.onComplete?.();
        };

        utterance.onerror = () => {
          polishNeuroSynth.stop();
          this.endSpeaking();
          options.onComplete?.();
        };

        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        this.fallbackVisemeOnly(cleanText, options.onComplete);
        return true;
      }
    } else {
      this.fallbackVisemeOnly(cleanText, options.onComplete);
      return true;
    }
  }

  // Ćwiczenie fonetyczne z przyznaniem XP
  practicePolishPhonetics(text, options = {}) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const analysis = analyzePolishText(clean, { rate: this.getVoiceSettings().rate });
    this.recordInteraction('phonetics');
    this.speak(clean, {
      synthesisMode: options.synthesisMode || this.state.synthesisMode,
      onPhonemeFrame: options.onPhonemeFrame
    });
    return analysis;
  }

  // Symulacja viseme w pętli renderowania gdy Web Speech API nie ma natywnych markerów
  startVisemeSimulation(charLength) {
    if (this.visemeAnimTimer) clearInterval(this.visemeAnimTimer);
    let step = 0;
    const maxSteps = Math.max(12, Math.round(charLength * 1.6));

    this.visemeAnimTimer = setInterval(() => {
      step++;
      const wave = Math.sin(step * 0.75) * 0.4 + 0.5;
      const jitter = (Math.random() - 0.5) * 0.2;
      const targetOpenness = Math.max(0.1, Math.min(1.1, wave + jitter));
      this.pulseViseme(targetOpenness);

      if (step >= maxSteps) {
        if (this.visemeAnimTimer) {
          clearInterval(this.visemeAnimTimer);
          this.visemeAnimTimer = null;
        }
      }
    }, 75);
  }

  pulseViseme(openness) {
    this.activeVisemeOpenness = openness;
    if (this.callbacks.onVisemeChange) {
      this.callbacks.onVisemeChange(openness);
    }
  }

  fallbackVisemeOnly(text, onComplete) {
    this.startVisemeSimulation(text.length);
    const durationMs = Math.max(1400, Math.min(6000, text.length * 90));
    setTimeout(() => {
      this.endSpeaking();
      onComplete?.();
    }, durationMs);
  }

  stopSpeaking() {
    polishNeuroSynth.stop();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    this.endSpeaking();
  }

  endSpeaking() {
    this.isSpeaking = false;
    this.currentUtteranceText = '';
    if (this.visemeAnimTimer) {
      clearInterval(this.visemeAnimTimer);
      this.visemeAnimTimer = null;
    }
    this.pulseViseme(0.0);
    if (this.callbacks.onSpeechEnd) {
      this.callbacks.onSpeechEnd();
    }
  }

  async handleUserSpeechInput(transcript) {
    if (!transcript || typeof transcript !== 'string') return null;
    const msg = await this.sendConversationTurn(transcript, { speak: true });
    return msg ? msg.text : null;
  }

  getSynthesisMode() {
    return this.state.synthesisMode || 'hybrid';
  }

  setSynthesisMode(mode) {
    const valid = ['hybrid', 'formant', 'system'];
    this.state.synthesisMode = valid.includes(mode) ? mode : 'hybrid';
    this.saveState();
    this.notify();
    return this.state.synthesisMode;
  }

  getNeuroSettings() {
    return {
      vibratoDepth: Number(this.state.neuroSettings?.vibratoDepth ?? 0.35),
      nasalityGain: Number(this.state.neuroSettings?.nasalityGain ?? 1.0),
      sibilanceCrispness: Number(this.state.neuroSettings?.sibilanceCrispness ?? 1.0),
      warmthHz: Number(this.state.neuroSettings?.warmthHz ?? 1.0)
    };
  }

  updateNeuroSettings(next = {}) {
    if (!this.state.neuroSettings) {
      this.state.neuroSettings = { vibratoDepth: 0.35, nasalityGain: 1.0, sibilanceCrispness: 1.0, warmthHz: 1.0 };
    }
    if (typeof next.vibratoDepth === 'number') {
      this.state.neuroSettings.vibratoDepth = Math.max(0, Math.min(1, parseFloat(next.vibratoDepth.toFixed(2))));
    }
    if (typeof next.nasalityGain === 'number') {
      this.state.neuroSettings.nasalityGain = Math.max(0.2, Math.min(1.6, parseFloat(next.nasalityGain.toFixed(2))));
    }
    if (typeof next.sibilanceCrispness === 'number') {
      this.state.neuroSettings.sibilanceCrispness = Math.max(0.2, Math.min(1.6, parseFloat(next.sibilanceCrispness.toFixed(2))));
    }
    if (typeof next.warmthHz === 'number') {
      this.state.neuroSettings.warmthHz = Math.max(0.75, Math.min(1.3, parseFloat(next.warmthHz.toFixed(2))));
    }
    this.saveState();
    this.notify();
    return this.getNeuroSettings();
  }

  getVoiceSettings() {
    return {
      pitch: Number(this.state.voiceSettings?.pitch || this.currentLevelConfig.pitch || 1.35),
      rate: Number(this.state.voiceSettings?.rate || this.currentLevelConfig.rate || 1.05),
      volume: Number(this.state.voiceSettings?.volume ?? 1.0),
      autoSpeechOnBoop: Boolean(this.state.voiceSettings?.autoSpeechOnBoop ?? true)
    };
  }

  updateVoiceSettings(newSettings = {}) {
    if (!this.state.voiceSettings) {
      this.state.voiceSettings = { pitch: 1.35, rate: 1.05, volume: 1.0, autoSpeechOnBoop: true };
    }
    if (typeof newSettings.pitch === 'number') {
      this.state.voiceSettings.pitch = Math.max(0.6, Math.min(2.0, parseFloat(newSettings.pitch.toFixed(2))));
    }
    if (typeof newSettings.rate === 'number') {
      this.state.voiceSettings.rate = Math.max(0.5, Math.min(1.8, parseFloat(newSettings.rate.toFixed(2))));
    }
    if (typeof newSettings.volume === 'number') {
      this.state.voiceSettings.volume = Math.max(0.0, Math.min(1.0, parseFloat(newSettings.volume.toFixed(2))));
    }
    if (typeof newSettings.autoSpeechOnBoop === 'boolean') {
      this.state.voiceSettings.autoSpeechOnBoop = newSettings.autoSpeechOnBoop;
    }
    this.saveState();
    this.notify();
    return this.getVoiceSettings();
  }

  clearChatHistory() {
    this.state.chatHistory = [];
    this.saveState();
    this.notify();
  }

  exportBackupJson() {
    const checksum = computeEkotoneVoiceChecksum(this.state);
    return JSON.stringify(
      {
        schemaVersion: EKOTONE_VOICE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        checksum,
        data: this.state
      },
      null,
      2
    );
  }

  importBackupJson(rawJson) {
    try {
      const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      const data = parsed.data || parsed;
      if (!data || typeof data !== 'object') {
        return { success: false, error: 'Nieprawidłowa struktura danych JSON' };
      }
      this.state = normalizeVoiceState(data);
      this.syncLevelConfig();
      this.updateVocabularyCache();
      this.evaluateSpeechQuests();
      this.saveState();
      this.notify();
      return { success: true, snapshot: this.getSnapshot() };
    } catch (e) {
      return { success: false, error: e.message || 'Błąd parsowania JSON' };
    }
  }

  getLevelTitle(lang = getLang()) {
    const isEn = lang === 'en';
    return isEn ? this.currentLevelConfig.titleEn : this.currentLevelConfig.titlePl;
  }

  resetEvolution() {
    this.stopSpeaking();
    this.state = createDefaultState();
    this.syncLevelConfig();
    this.saveState();
    this.notify();
    return this.getSnapshot();
  }

  getSnapshot() {
    const lang = getLang();
    const isEn = lang === 'en';
    const lvl = this.currentLevelConfig;
    const progressPct = Math.min(100, Math.round((this.state.xp / Math.max(1, lvl.xpNext)) * 100));
    const personalityCfg = this.getPersonalityConfig();
    const quests = this.getQuestsProgress(lang);
    const phoneticStage = POLISH_PHONETIC_LEVELS.find((p) => p.level === this.state.level) || POLISH_PHONETIC_LEVELS[0];

    return {
      level: this.state.level,
      levelCode: lvl.code,
      levelTitle: isEn ? lvl.titleEn : lvl.titlePl,
      description: isEn ? lvl.descriptionEn : lvl.descriptionPl,
      phoneticBadge: isEn ? phoneticStage.badgeEn : phoneticStage.badgePl,
      phoneticPhonemes: phoneticStage.phonemes,
      xp: this.state.xp,
      xpNext: lvl.xpNext,
      progressPct,
      personality: personalityCfg.id,
      personalityName: isEn ? personalityCfg.nameEn : personalityCfg.namePl,
      personalityConfig: personalityCfg,
      synthesisMode: this.state.synthesisMode || 'hybrid',
      quests,
      completedQuestsCount: quests.filter((q) => q.completed).length,
      learnedPhrasesCount: (this.state.learnedPhrases || []).length,
      customDictionaryCount: (this.state.customDictionary || []).length,
      vocabularyCount: (this.state.vocabulary || []).length,
      chatHistoryCount: (this.state.chatHistory || []).length,
      isSpeaking: this.isSpeaking,
      currentUtteranceText: this.currentUtteranceText,
      stats: { ...this.state.stats }
    };
  }
}

export const ekotoneVoiceModule = new EkotoneVoiceModule();
