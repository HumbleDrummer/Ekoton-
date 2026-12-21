// @ts-nocheck -- TODO: migrate to strict checkJs
// System Pamięci Mowy Niebieskiego Puffika (Lexicon Enrichment + 3-Warstwowa Ewaluacja Intencji i Wagi Tonu)
// Z każdym cyklem interakcji z AI Puffik wzbogaca słownik, ocenia trafność interpretacji intencji użytkownika
// oraz dynamicznie koryguje wagi swojego tonu, melodii głosu i doboru słów.

import { puffikSpeechEvolution } from './puffikSpeechEvolution.js';
import { puffikLanguageStorageBridge } from './puffikLanguageStorageBridge.js';

const MAX_LEXICON_ENTRIES = 160;
const MAX_PATTERN_ENTRIES = 80;
const MAX_CYCLE_HISTORY = 40;

const DEFAULT_WEIGHTS = Object.freeze({
  intentAlignment: 0.62,
  vocalWarmth: 0.58,
  melodicPitch: 0.55,
  articulationPrecision: 0.52,
  lexicalCuriosity: 0.60
});

const POLISH_STOPWORDS = new Set([
  'jest', 'są', 'być', 'będzie', 'byl', 'była', 'było', 'oraz', 'albo', 'lub', 'ale', 'lecz',
  'że', 'żeby', 'gdy', 'jak', 'jako', 'jaki', 'jaka', 'jakie', 'ten', 'ta', 'to', 'tego', 'tej',
  'tym', 'tych', 'dla', 'przez', 'przy', 'pod', 'nad', 'przed', 'poza', 'bez', 'czy', 'nie', 'tak',
  'już', 'też', 'tylko', 'może', 'możesz', 'bardzo', 'tutaj', 'teraz', 'wtedy', 'więc', 'kiedy',
  'gdzie', 'kto', 'kogo', 'komu', 'czym', 'czego', 'mnie', 'mną', 'tobie', 'ciebie', 'cie', 'ci',
  'nam', 'was', 'ich', 'jego', 'jej', 'swój', 'swoje', 'wszystko', 'wszystkie', 'proszę', 'prosze',
  'mam', 'masz', 'mamy', 'chcę', 'chce', 'chciałbym', 'razem', 'sobie', 'siebie', 'się', 'sie',
  'ekotone', 'puffik', 'puffika', 'puffikowi'
]);

const SEED_LEXICON = [
  { word: 'szafir', weight: 0.68, count: 2, toneTag: 'ciepły', contextDomain: 'Hologram' },
  { word: 'rezonans', weight: 0.64, count: 2, toneTag: 'harmonijny', contextDomain: 'Kosmos' },
  { word: 'iskierka', weight: 0.61, count: 1, toneTag: 'śpiewny', contextDomain: 'Puffik' },
  { word: 'hologram', weight: 0.59, count: 1, toneTag: 'ciekawy', contextDomain: 'Scena 4D' }
];

const SEED_PATTERNS = [
  { pattern: 'szafirowe światło', intent: 'emocja_więź', weight: 0.66, count: 2, toneTag: 'ciepły' },
  { pattern: 'błękitny rezonans', intent: 'wiedza_dialog', weight: 0.62, count: 1, toneTag: 'harmonijny' }
];

const CORRECTION_PATTERNS = [
  /nie o to/,
  /źle zrozumiał/,
  /zle zrozumial/,
  /nie zrozumiał/,
  /nie zrozumial/,
  /błędn/,
  /bledn/,
  /pomyłk/,
  /pomylk/,
  /to nie to/,
  /nie o tym/,
  /nie tak/,
  /popraw/,
  /myli/,
  /bez sensu/,
  /powtórz/,
  /powtorz/,
  /nie chodziło/,
  /nie chodzilo/
];

const PRAISE_PATTERNS = [
  /\bsuper\b/,
  /świetn/,
  /swietn/,
  /dokładnie/,
  /dokladnie/,
  /tak o to/,
  /idealnie/,
  /brawo/,
  /trafn/,
  /dobrze zrozumiał/,
  /dobrze zrozumial/,
  /perfekt/,
  /zgadza się/,
  /zgadza sie/,
  /genialn/,
  /właśnie tak/,
  /wlasnie tak/,
  /dobra robota/
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function round3(v) {
  return Number(clamp(Number(v) || 0, 0, 1).toFixed(3));
}

function tokenizePolishWords(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !/^\d+$/.test(w) && !POLISH_STOPWORDS.has(w));
}

function tokenizePolishPatterns(text = '') {
  const words = tokenizePolishWords(text);
  const patterns = [];
  for (let i = 0; i < words.length - 1; i++) {
    const a = words[i];
    const b = words[i + 1];
    if (a !== b) {
      patterns.push(`${a} ${b}`.slice(0, 44));
    }
  }
  return Array.from(new Set(patterns)).slice(0, 8);
}

function inferIntentCategory(userText = '', controlResult = null) {
  if (controlResult?.triggered && controlResult?.action) {
    return `akcja:${controlResult.action}`;
  }
  const lower = String(userText || '').toLowerCase();
  if (lower.includes('?')) return 'pytanie_poznawcze';
  if (/zrób|pokaż|otwórz|włącz|wyłącz|zmień|ustaw|przejdź|sprawdź/.test(lower)) return 'polecenie';
  if (/czuję|kocham|lubię|smutn|radoś|super|dziękuję/.test(lower)) return 'emocja_więź';
  if (/dlaczego|czym jest|wyjaśnij|opowiedz|jak działa/.test(lower)) return 'wiedza_dialog';
  return 'swobodny_dialog';
}

export class PuffikSpeechMemoryManager {
  constructor() {
    this.weights = { ...DEFAULT_WEIGHTS };
    this.config = {
      learningRateMultiplier: 1.0,
      intentSensitivity: 1.0,
      vocabularyAbsorptionRate: 1.0
    };
    this.lexicon = SEED_LEXICON.map((entry) => ({ ...entry, lastSeenAt: Date.now() }));
    this.patterns = SEED_PATTERNS.map((entry) => ({ ...entry, lastSeenAt: Date.now() }));
    this.cycles = [];
    this.totalCycles = 0;
    this.accurateCycles = 0;
    this.correctedCycles = 0;
    this.lastAccuracyPct = 76;
    this.listeners = new Set();
    this.feedbackListeners = new Set();

    this.loadState();
    puffikLanguageStorageBridge.registerProvider('memory', {
      getState: () => this.serializeState(),
      applyExternalState: (ext) => {
        this.applyStateObject(ext);
        this.notify();
      }
    });
  }

  serializeState() {
    return {
      weights: { ...this.weights },
      config: { ...this.config },
      lexicon: this.lexicon.slice(0, MAX_LEXICON_ENTRIES),
      patterns: this.patterns.slice(0, MAX_PATTERN_ENTRIES),
      cycles: this.cycles.slice(0, MAX_CYCLE_HISTORY),
      totalCycles: this.totalCycles,
      accurateCycles: this.accurateCycles,
      correctedCycles: this.correctedCycles,
      lastAccuracyPct: this.lastAccuracyPct
    };
  }

  applyStateObject(parsed) {
    if (!parsed || typeof parsed !== 'object') return;
    if (parsed.weights && typeof parsed.weights === 'object') {
      for (const k of Object.keys(DEFAULT_WEIGHTS)) {
        if (typeof parsed.weights[k] === 'number') {
          this.weights[k] = clamp(parsed.weights[k], 0.12, 1.0);
        }
      }
    }
    if (parsed.config && typeof parsed.config === 'object') {
      if (typeof parsed.config.learningRateMultiplier === 'number') {
        this.config.learningRateMultiplier = clamp(parsed.config.learningRateMultiplier, 0.2, 3.0);
      }
      if (typeof parsed.config.intentSensitivity === 'number') {
        this.config.intentSensitivity = clamp(parsed.config.intentSensitivity, 0.4, 2.0);
      }
      if (typeof parsed.config.vocabularyAbsorptionRate === 'number') {
        this.config.vocabularyAbsorptionRate = clamp(parsed.config.vocabularyAbsorptionRate, 0.2, 3.0);
      }
    }
    if (Array.isArray(parsed.lexicon) && parsed.lexicon.length > 0) {
      this.lexicon = parsed.lexicon
        .filter((x) => x && typeof x.word === 'string')
        .slice(0, MAX_LEXICON_ENTRIES);
    }
    if (Array.isArray(parsed.patterns) && parsed.patterns.length > 0) {
      this.patterns = parsed.patterns
        .filter((x) => x && typeof x.pattern === 'string')
        .slice(0, MAX_PATTERN_ENTRIES);
    }
    if (Array.isArray(parsed.cycles)) {
      this.cycles = parsed.cycles.slice(0, MAX_CYCLE_HISTORY);
    }
    if (typeof parsed.totalCycles === 'number') this.totalCycles = Math.max(0, parsed.totalCycles);
    if (typeof parsed.accurateCycles === 'number') this.accurateCycles = Math.max(0, parsed.accurateCycles);
    if (typeof parsed.correctedCycles === 'number') this.correctedCycles = Math.max(0, parsed.correctedCycles);
    if (typeof parsed.lastAccuracyPct === 'number') this.lastAccuracyPct = clamp(parsed.lastAccuracyPct, 10, 100);
  }

  loadState() {
    try {
      const parsed = puffikLanguageStorageBridge.readMemoryState();
      if (!parsed) return;
      this.applyStateObject(parsed);
    } catch {}
  }

  saveState() {
    try {
      puffikLanguageStorageBridge.writeMemoryState(this.serializeState());
    } catch {}
  }

  updateConfig(patch = {}) {
    if (patch.learningRateMultiplier !== undefined) {
      this.config.learningRateMultiplier = clamp(Number(patch.learningRateMultiplier) || 1.0, 0.2, 3.0);
    }
    if (patch.intentSensitivity !== undefined) {
      this.config.intentSensitivity = clamp(Number(patch.intentSensitivity) || 1.0, 0.4, 2.0);
    }
    if (patch.vocabularyAbsorptionRate !== undefined) {
      this.config.vocabularyAbsorptionRate = clamp(Number(patch.vocabularyAbsorptionRate) || 1.0, 0.2, 3.0);
    }
    this.saveState();
    this.notify();
    return { ...this.config };
  }

  resolveToneProfile() {
    const w = this.weights;
    if (w.intentAlignment < 0.48 || w.articulationPrecision > w.melodicPitch + 0.14) {
      return {
        id: 'focused_learner',
        label: 'Uważny Uczeń',
        emoji: '🎯',
        styleNote: 'skupiony, staranny dobór słów po korekcie intencji'
      };
    }
    if (w.intentAlignment >= 0.72 && w.vocalWarmth >= 0.66) {
      return {
        id: 'warm_confident',
        label: 'Czuły i Pewny',
        emoji: '💙',
        styleNote: 'ciepły, pogodny i bardzo pewny trafności intencji'
      };
    }
    if (w.articulationPrecision >= 0.70) {
      return {
        id: 'crystal_precise',
        label: 'Krystalicznie Precyzyjny',
        emoji: '💎',
        styleNote: 'klarowny, zwięzły i uporządkowany merytorycznie'
      };
    }
    if (w.melodicPitch >= 0.68 || w.lexicalCuriosity >= 0.72) {
      return {
        id: 'melodic_explorer',
        label: 'Śpiewny Odkrywca',
        emoji: '✨',
        styleNote: 'entuzjastyczny, śpiewny i chłonny nowych polskich słów'
      };
    }
    return {
      id: 'cobalt_harmony',
      label: 'Błękitna Harmonia',
      emoji: '🌊',
      styleNote: 'zrównoważony, empatyczny i melodyjny'
    };
  }

  /**
   * Warstwa 1: Wykrywa w nowej wypowiedzi użytkownika pochwałę lub korektę dotyczącą POPRZEDNIEGO cyklu.
   */
  detectFollowUpCorrectionOrPraise(userText = '') {
    const latest = this.cycles[0];
    if (!latest) return { detected: null, cycleId: null };

    const lower = String(userText || '').toLowerCase().trim();
    const isShortFollowUp = lower.length <= 120;

    if (CORRECTION_PATTERNS.some((rx) => rx.test(lower))) {
      const updated = this.applyManualFeedback(latest.id, 'mismatch', {
        source: 'auto_followup_sentiment',
        note: 'Wykryto sygnał korekty intencji w odpowiedzi użytkownika.'
      });
      return { detected: 'mismatch', cycleId: latest.id, result: updated };
    }

    if (isShortFollowUp && PRAISE_PATTERNS.some((rx) => rx.test(lower))) {
      const updated = this.applyManualFeedback(latest.id, 'accurate', {
        source: 'auto_followup_sentiment',
        note: 'Wykryto potwierdzenie trafności intencji w odpowiedzi użytkownika.'
      });
      return { detected: 'accurate', cycleId: latest.id, result: updated };
    }

    return { detected: null, cycleId: null };
  }

  /**
   * Warstwa 2: Automatyczna ocena cyklu interakcji z AI i aktualizacja słownika + wektora wag.
   */
  evaluateInteractionCycle({
    userText = '',
    replyText = '',
    controlResult = null,
    knowledge = null,
    usedLocalLLM = false,
    usedOnlineGemini = false
  } = {}) {
    const inferredIntent = inferIntentCategory(userText, controlResult);
    const userTokens = tokenizePolishWords(userText);
    const replyTokens = tokenizePolishWords(replyText);

    // Semantyczne pokrycie tematyczne (prefiks 4-znakowy polskich rdzeni)
    const replyStems = new Set(replyTokens.map((t) => t.slice(0, 4)));
    let stemHits = 0;
    for (const ut of userTokens) {
      if (replyStems.has(ut.slice(0, 4))) stemHits += 1;
    }
    const overlapRatio = userTokens.length > 0 ? Math.min(1, stemHits / Math.min(4, userTokens.length)) : 0.65;

    const hadKnowledge = Boolean(
      (knowledge?.encyclopediaMatches?.length || 0) > 0 ||
      (knowledge?.dictionaryMatches?.length || 0) > 0 ||
      (knowledge?.semanticFacts?.length || 0) > 0
    );

    let score = 0.36;
    if (controlResult?.triggered) score += 0.34;
    if (hadKnowledge) score += 0.14;
    score += overlapRatio * 0.28;
    if (usedLocalLLM || usedOnlineGemini) score += 0.08;
    if (replyText && replyText.length >= 24) score += 0.06;
    if (controlResult && !controlResult.triggered && inferredIntent === 'polecenie') {
      // Użytkownik wydał komendę, ale żadna akcja 3D/systemowa nie odpaliła -> ostrożniejsza ocena
      score -= 0.14;
    }

    const autoAccuracy = Number(clamp(score, 0.22, 0.98).toFixed(2));
    const lr = 0.065 * (this.config?.learningRateMultiplier || 1.0) * (this.config?.intentSensitivity || 1.0);
    const prevWeights = { ...this.weights };

    if (autoAccuracy >= 0.68) {
      const boost = (autoAccuracy - 0.55) * lr * 2.2;
      this.weights.intentAlignment = round3(clamp(this.weights.intentAlignment + boost, 0.12, 1.0));
      this.weights.vocalWarmth = round3(clamp(this.weights.vocalWarmth + boost * 0.82, 0.12, 1.0));
      this.weights.melodicPitch = round3(clamp(this.weights.melodicPitch + boost * 0.55, 0.15, 0.96));
      this.weights.lexicalCuriosity = round3(clamp(this.weights.lexicalCuriosity + boost * 0.90, 0.15, 1.0));
      this.weights.articulationPrecision = round3(clamp(this.weights.articulationPrecision + boost * 0.35, 0.18, 1.0));
      this.accurateCycles += 1;
    } else if (autoAccuracy < 0.54) {
      const penalty = (0.60 - autoAccuracy) * lr * 2.0;
      this.weights.intentAlignment = round3(clamp(this.weights.intentAlignment - penalty * 0.85, 0.12, 1.0));
      this.weights.articulationPrecision = round3(clamp(this.weights.articulationPrecision + penalty * 1.15, 0.20, 1.0));
      this.weights.melodicPitch = round3(clamp(this.weights.melodicPitch - penalty * 0.45, 0.15, 0.92));
    } else {
      this.weights.lexicalCuriosity = round3(clamp(this.weights.lexicalCuriosity + 0.014, 0.15, 1.0));
      this.weights.intentAlignment = round3(clamp(this.weights.intentAlignment + 0.008, 0.12, 1.0));
    }

    const tone = this.resolveToneProfile();
    const learnedWords = this.absorbLexiconWords([...userTokens, ...replyTokens], {
      accuracy: autoAccuracy,
      toneTag: tone.label,
      contextDomain: inferredIntent
    });
    const learnedPatterns = this.absorbLanguagePatterns(
      [...tokenizePolishPatterns(userText), ...tokenizePolishPatterns(replyText)],
      {
        accuracy: autoAccuracy,
        toneTag: tone.label,
        intent: inferredIntent
      }
    );

    this.totalCycles += 1;
    this.lastAccuracyPct = Math.round(autoAccuracy * 100);

    const cycleId = `pmem_${Date.now()}_${this.totalCycles}`;
    const cycleRecord = {
      id: cycleId,
      timestamp: Date.now(),
      userText: String(userText).slice(0, 140),
      replyText: String(replyText).slice(0, 180),
      inferredIntent,
      controlAction: controlResult?.action || null,
      autoAccuracy,
      userFeedback: 'pending',
      finalScore: autoAccuracy,
      learnedWords,
      learnedPatterns,
      toneLabel: tone.label,
      toneEmoji: tone.emoji,
      weightsSnapshot: { ...this.weights },
      weightDeltas: {
        intentAlignment: Number((this.weights.intentAlignment - prevWeights.intentAlignment).toFixed(3)),
        vocalWarmth: Number((this.weights.vocalWarmth - prevWeights.vocalWarmth).toFixed(3)),
        articulationPrecision: Number((this.weights.articulationPrecision - prevWeights.articulationPrecision).toFixed(3))
      }
    };

    this.cycles.unshift(cycleRecord);
    if (this.cycles.length > MAX_CYCLE_HISTORY) {
      this.cycles.length = MAX_CYCLE_HISTORY;
    }

    // Zasil system ewolucji mowy Puffika proporcjonalnie do jakości cyklu
    puffikSpeechEvolution.recordExperience(usedLocalLLM || usedOnlineGemini ? 'ai_sync' : 'dialogue', {
      xpOverride: autoAccuracy >= 0.72 ? 14 : 7,
      utterance: replyText
    });

    this.saveState();
    this.notify();
    return cycleRecord;
  }

  /**
   * Warstwa 3: Bezpośrednia ocena z interfejsu (Trafnie ✓ / Koryguj intencję ✕) lub sygnału z dialogu.
   */
  applyManualFeedback(cycleId = null, verdict = 'accurate', meta = {}) {
    const target = cycleId
      ? this.cycles.find((c) => c.id === cycleId)
      : this.cycles[0];

    const isAccurate = verdict === 'accurate';
    const prevFeedback = target ? target.userFeedback : 'pending';
    if (target && prevFeedback === verdict) {
      return { alreadyApplied: true, cycle: target, snapshot: this.getSnapshot() };
    }

    const lr = 0.085;
    if (isAccurate) {
      this.weights.intentAlignment = round3(clamp(this.weights.intentAlignment + lr, 0.12, 1.0));
      this.weights.vocalWarmth = round3(clamp(this.weights.vocalWarmth + lr * 0.78, 0.12, 1.0));
      this.weights.melodicPitch = round3(clamp(this.weights.melodicPitch + lr * 0.45, 0.15, 0.96));
      this.weights.lexicalCuriosity = round3(clamp(this.weights.lexicalCuriosity + lr * 0.65, 0.15, 1.0));
      if (prevFeedback !== 'accurate') this.accurateCycles += 1;
      this.lastAccuracyPct = Math.min(100, Math.round((this.lastAccuracyPct * 0.4) + 96 * 0.6));
      if (target) {
        target.userFeedback = 'accurate';
        target.finalScore = 0.96;
        // Wzmocnij słowa i wzorce językowe z udanego cyklu
        for (const w of target.learnedWords || []) {
          const item = this.lexicon.find((x) => x.word === w);
          if (item) item.weight = round3(clamp(item.weight + 0.12, 0.1, 1.0));
        }
        for (const p of target.learnedPatterns || []) {
          const pat = this.patterns.find((x) => x.pattern === p);
          if (pat) pat.weight = round3(clamp(pat.weight + 0.12, 0.1, 1.0));
        }
      }
      puffikSpeechEvolution.recordExperience('reward', { xpOverride: 16 });
    } else {
      this.weights.intentAlignment = round3(clamp(this.weights.intentAlignment - lr * 1.1, 0.12, 1.0));
      this.weights.articulationPrecision = round3(clamp(this.weights.articulationPrecision + lr * 1.15, 0.18, 1.0));
      this.weights.melodicPitch = round3(clamp(this.weights.melodicPitch - lr * 0.50, 0.15, 0.92));
      this.weights.vocalWarmth = round3(clamp(this.weights.vocalWarmth - lr * 0.25, 0.15, 1.0));
      if (prevFeedback !== 'mismatch') this.correctedCycles += 1;
      this.lastAccuracyPct = Math.max(18, Math.round((this.lastAccuracyPct * 0.45) + 28 * 0.55));
      if (target) {
        target.userFeedback = 'mismatch';
        target.finalScore = 0.24;
        // Osłab wagi błędnie przypisanych słów i wzorców w tym cyklu
        for (const w of target.learnedWords || []) {
          const item = this.lexicon.find((x) => x.word === w);
          if (item) item.weight = round3(clamp(item.weight - 0.10, 0.1, 1.0));
        }
        for (const p of target.learnedPatterns || []) {
          const pat = this.patterns.find((x) => x.pattern === p);
          if (pat) pat.weight = round3(clamp(pat.weight - 0.10, 0.1, 1.0));
        }
      }
    }

    const tone = this.resolveToneProfile();
    if (target) {
      target.toneLabel = tone.label;
      target.toneEmoji = tone.emoji;
      target.feedbackNote = meta.note || '';
    }

    this.saveState();
    const snap = this.getSnapshot();
    this.notify(snap);

    this.feedbackListeners.forEach((fn) => {
      try {
        fn({ verdict: isAccurate ? 'accurate' : 'mismatch', cycle: target, snapshot: snap });
      } catch {}
    });

    return { alreadyApplied: false, cycle: target, snapshot: snap };
  }

  absorbLexiconWords(tokens = [], { accuracy = 0.7, toneTag = 'harmonia', contextDomain = 'dialog' } = {}) {
    const addedOrBoosted = [];
    const unique = Array.from(new Set(tokens)).slice(0, 8);
    const weightGain = accuracy >= 0.68 ? 0.085 : 0.025;
    const now = Date.now();

    for (const word of unique) {
      const clean = word.slice(0, 24);
      const existing = this.lexicon.find((e) => e.word === clean);
      if (existing) {
        existing.count += 1;
        existing.weight = round3(clamp(existing.weight + weightGain, 0.1, 1.0));
        existing.lastSeenAt = now;
        existing.toneTag = toneTag;
        addedOrBoosted.push(clean);
      } else {
        this.lexicon.push({
          word: clean,
          weight: round3(clamp(0.38 + accuracy * 0.28, 0.2, 0.9)),
          count: 1,
          toneTag,
          contextDomain,
          lastSeenAt: now
        });
        addedOrBoosted.push(clean);
      }
    }

    // Sortuj wg wagi i częstotliwości, utrzymuj rozsądny limit pamięci
    this.lexicon.sort((a, b) => (b.weight * 2 + b.count * 0.05) - (a.weight * 2 + a.count * 0.05));
    if (this.lexicon.length > MAX_LEXICON_ENTRIES) {
      this.lexicon.length = MAX_LEXICON_ENTRIES;
    }
    return addedOrBoosted.slice(0, 5);
  }

  absorbLanguagePatterns(patterns = [], { accuracy = 0.7, toneTag = 'harmonia', intent = 'swobodny_dialog' } = {}) {
    const addedOrBoosted = [];
    const unique = Array.from(new Set(patterns)).slice(0, 6);
    const absorbMult = clamp(this.config?.vocabularyAbsorptionRate || 1.0, 0.2, 3.0);
    const weightGain = (accuracy >= 0.68 ? 0.08 : 0.03) * absorbMult;
    const now = Date.now();

    for (const rawPattern of unique) {
      const clean = String(rawPattern || '').trim().slice(0, 44);
      if (!clean) continue;
      const existing = this.patterns.find((p) => p.pattern === clean);
      if (existing) {
        existing.count += 1;
        existing.weight = round3(clamp(existing.weight + weightGain, 0.12, 1.0));
        existing.toneTag = toneTag;
        existing.intent = intent;
        existing.lastSeenAt = now;
        addedOrBoosted.push(clean);
      } else {
        this.patterns.push({
          pattern: clean,
          intent,
          weight: round3(clamp(0.40 + accuracy * 0.26, 0.2, 0.92)),
          count: 1,
          toneTag,
          lastSeenAt: now
        });
        addedOrBoosted.push(clean);
      }
    }

    this.patterns.sort((a, b) => (b.weight * 2 + b.count * 0.06) - (a.weight * 2 + a.count * 0.06));
    if (this.patterns.length > MAX_PATTERN_ENTRIES) {
      this.patterns.length = MAX_PATTERN_ENTRIES;
    }
    return addedOrBoosted.slice(0, 4);
  }

  getTopLearnedWords(limit = 8) {
    return this.lexicon.slice(0, limit).map((e) => e.word);
  }

  getTopLearnedPatterns(limit = 6) {
    return this.patterns.slice(0, limit).map((e) => e.pattern);
  }

  /**
   * Zwraca profil modulacji syntezy mowy Puffika w oparciu o aktualny wektor wag.
   */
  getVocalModulationProfile() {
    const w = this.weights;
    const tone = this.resolveToneProfile();
    const pitchOffsetMult = clamp(0.92 + w.melodicPitch * 0.15 + w.vocalWarmth * 0.04, 0.88, 1.14);
    const rateOffsetMult = clamp(0.94 + w.lexicalCuriosity * 0.08 - (w.articulationPrecision - 0.5) * 0.10, 0.86, 1.08);
    const formantOffsetHz = Math.round((w.melodicPitch - 0.5) * 180 + (w.vocalWarmth - 0.5) * 90);

    return {
      pitchOffsetMult: Number(pitchOffsetMult.toFixed(3)),
      rateOffsetMult: Number(rateOffsetMult.toFixed(3)),
      formantOffsetHz,
      toneId: tone.id,
      toneLabel: tone.label,
      toneEmoji: tone.emoji
    };
  }

  /**
   * Dyrektywa do promptu AI opisująca aktualny słownik, wyuczone wzorce językowe, wagi oraz ton wypowiedzi Puffika.
   */
  getPromptMemoryDirective() {
    const tone = this.resolveToneProfile();
    const topWords = this.getTopLearnedWords(6);
    const topPatterns = this.getTopLearnedPatterns(4);
    const accPct = Math.round(this.weights.intentAlignment * 100);
    return `Pamięć mowy Puffika (cykle: ${this.totalCycles}, trafność intencji: ${accPct}%, obecny ton: ${tone.label} — ${tone.styleNote}): ulubione poznane słowa [${topWords.join(', ')}], utrwalone wzorce fraz [${topPatterns.join(', ')}]. Wplataj naturalnie te pojęcia i dopasowuj styl wypowiedzi do poziomu zrozumienia intencji użytkownika.`;
  }

  /**
   * Wzbogaca kwestie Puffika w rozmowach w spoczynku o przyswojone słowa i wzorce ze słownika.
   */
  enrichPuffikUtterance(baseText = '', topic = 'idleAmbient') {
    const clean = String(baseText || '').trim();
    if (!clean) return clean;
    if (topic === 'sleepyWhisper') return clean;

    const patternCandidates = this.patterns.filter((p) => p.weight >= 0.58 && !clean.toLowerCase().includes(p.pattern));
    const wordCandidates = this.lexicon.filter((w) => w.weight >= 0.58 && !clean.toLowerCase().includes(w.word));
    const usePattern = patternCandidates.length > 0 && (this.totalCycles % 3 === 1 || wordCandidates.length === 0);

    const chosenPhrase = usePattern
      ? patternCandidates[this.totalCycles % Math.min(4, patternCandidates.length)]?.pattern
      : wordCandidates[this.totalCycles % Math.min(4, wordCandidates.length)]?.word;

    if (!chosenPhrase) return clean;

    const tone = this.resolveToneProfile();
    if (this.weights.intentAlignment < 0.48) {
      return `${clean} Uważnie wsłuchuję się we frazę „${chosenPhrase}”.`;
    }
    if (this.totalCycles % 2 === 0 && clean.length < 78) {
      return `${clean} (${tone.emoji} „${chosenPhrase}”!)`;
    }
    return clean;
  }

  exportMemoryJson() {
    const bridgeSnap = puffikLanguageStorageBridge.exportUnifiedSnapshot();
    const exportObj = {
      ...bridgeSnap,
      owner: 'ekotone-open-demo',
      weights: this.weights,
      config: this.config,
      lexicon: this.lexicon,
      patterns: this.patterns,
      totalCycles: this.totalCycles,
      accurateCycles: this.accurateCycles,
      correctedCycles: this.correctedCycles,
      recentCycles: this.cycles.slice(0, 30)
    };
    const jsonStr = JSON.stringify(exportObj, null, 2);
    if (typeof document === 'undefined' || typeof Blob === 'undefined') return jsonStr;
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Puffik-Speech-Memory-Backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1500);
    return jsonStr;
  }

  importMemoryJson(rawJsonOrObj) {
    const status = puffikLanguageStorageBridge.importUnifiedSnapshot(rawJsonOrObj);
    const snap = this.getSnapshot();
    this.notify(snap);
    return { status, snapshot: snap };
  }

  resetMemory() {
    this.weights = { ...DEFAULT_WEIGHTS };
    this.lexicon = SEED_LEXICON.map((entry) => ({ ...entry, lastSeenAt: Date.now() }));
    this.patterns = SEED_PATTERNS.map((entry) => ({ ...entry, lastSeenAt: Date.now() }));
    this.cycles = [];
    this.totalCycles = 0;
    this.accurateCycles = 0;
    this.correctedCycles = 0;
    this.lastAccuracyPct = 76;
    this.saveState();
    const snap = this.getSnapshot();
    this.notify(snap);
    return snap;
  }

  getSnapshot() {
    const tone = this.resolveToneProfile();
    const latestCycle = this.cycles[0] || null;
    const bridgeStatus = puffikLanguageStorageBridge.getStatus();
    return {
      weights: { ...this.weights },
      tone,
      lexiconSize: this.lexicon.length,
      patternsSize: this.patterns.length,
      topWords: this.lexicon.slice(0, 8),
      topPatterns: this.patterns.slice(0, 6),
      totalCycles: this.totalCycles,
      accurateCycles: this.accurateCycles,
      correctedCycles: this.correctedCycles,
      lastAccuracyPct: this.lastAccuracyPct,
      latestCycle,
      recentCycles: this.cycles.slice(0, 8),
      bridgeStatus
    };
  }

  onFeedback(fn) {
    if (typeof fn !== 'function') return () => {};
    this.feedbackListeners.add(fn);
    return () => this.feedbackListeners.delete(fn);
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

export const puffikSpeechMemory = new PuffikSpeechMemoryManager();
