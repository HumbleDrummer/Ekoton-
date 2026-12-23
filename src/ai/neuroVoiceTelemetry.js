// @ts-nocheck -- TODO: migrate to strict checkJs
// neuroVoiceTelemetry.js — Telemetria i Autonomiczny Rozwój Fundamentu Neurogłosu Ekotone 3D
// Śledzi w czasie rzeczywistym:
// 1. Matrycę 38 fonemów polskich i poziom ich opanowania (mastery 0.0 - 1.0)
// 2. Korelację bodźców fizycznych z symulacji 3D (głaskanie, salto, wiatr, kolizje) z syntezą głosu
// 3. Trajektorię krtani F0 oraz formantów F1, F2, F3 w przestrzeni samogłoskowej
// 4. Manualne wzmacnianie wag fonemów i eksport/import wyuczonego profilu bio-akustycznego

import { POLISH_PHONEME_SPECS, POLISH_PHONETIC_LEVELS } from './polishPhoneticAnalyzer.js';
import { polishNeuroSynth } from '../sound/polishNeuroSynth.js';
import { ekotoneVoiceModule } from './ekotoneVoiceModule.js';
import { synapticPhysicsEngine, mapStimulusToChannel } from './synapticPhysicsEngine.js';

export const NEURO_VOICE_STORAGE_KEY = 'ekotone_neuro_voice_telemetry_v1';
export const NEURO_VOICE_SCHEMA_VERSION = 1;

function computeFnv1a32(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

// Mapowanie fonemu na poziom rozwojowy mowy (1 - 5)
function resolvePhonemeStage(symbol) {
  for (const lvl of POLISH_PHONETIC_LEVELS) {
    if (lvl.phonemes && lvl.phonemes.includes(symbol)) {
      return lvl.level;
    }
  }
  return 3;
}

export class NeuroVoiceTelemetryManager {
  constructor() {
    this.subscribers = new Set();
    this.phonemes = new Map();
    this.stimulusLog = [];
    this.maxLogLength = 30;
    this.stats = {
      totalStimuli: 0,
      totalPhonemeHits: 0,
      manualBoosts: 0,
      autonomousUtterances: 0,
      lastStimulusType: 'none',
      lastStimulusTime: 0
    };
    this.currentTelemetry = {
      activeF0: 210,
      activeF1: 540,
      activeF2: 1480,
      activeF3: 2560,
      activePhoneme: '·',
      activeCategory: 'vowel',
      nasalGain: 0,
      noiseGain: 0,
      stimulusIntensity: 0
    };

    this.initPhonemes();
    this.loadPersistedState();
    this.wireVoiceModule();
  }

  initPhonemes() {
    for (const [sym, spec] of Object.entries(POLISH_PHONEME_SPECS)) {
      const stage = resolvePhonemeStage(sym);
      // Początkowy mastery: wyższy dla poziomu 1, stopniowo mniejszy dla wyższych
      const baseMastery = stage === 1 ? 0.35 : stage === 2 ? 0.20 : stage === 3 ? 0.12 : stage === 4 ? 0.06 : 0.02;
      this.phonemes.set(sym, {
        symbol: sym,
        ipa: spec.ipa,
        type: spec.type,
        voiced: spec.voiced,
        formants: [...spec.formants],
        nasal: spec.nasal || 0,
        noiseGain: spec.noiseGain || 0,
        noiseFreq: spec.noiseFreq || 0,
        durationMs: spec.durationMs || 100,
        stage,
        mastery: baseMastery,
        practiceHits: 0,
        lastHitAt: 0,
        recentActive: false
      });
    }
  }

  loadPersistedState() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(NEURO_VOICE_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && data.version === NEURO_VOICE_SCHEMA_VERSION && data.masteryMap) {
        for (const [sym, m] of Object.entries(data.masteryMap)) {
          const ph = this.phonemes.get(sym);
          if (ph && typeof m.mastery === 'number') {
            ph.mastery = Math.max(0.01, Math.min(1.0, m.mastery));
            ph.practiceHits = Number(m.hits) || ph.practiceHits;
          }
        }
        if (data.stats) {
          this.stats = { ...this.stats, ...data.stats };
        }
      }
    } catch (e) {
      console.warn('Nie udało się wczytać profilu telemetrii neurogłosu:', e);
    }
  }

  persistState() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const masteryMap = {};
      for (const [sym, ph] of this.phonemes.entries()) {
        masteryMap[sym] = { mastery: Number(ph.mastery.toFixed(4)), hits: ph.practiceHits };
      }
      const payload = {
        version: NEURO_VOICE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        stats: this.stats,
        masteryMap
      };
      window.localStorage.setItem(NEURO_VOICE_STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }

  wireVoiceModule() {
    // Reaguj na zmiany poziomu w EkotoneVoiceModule
    if (typeof ekotoneVoiceModule !== 'undefined' && ekotoneVoiceModule.subscribe) {
      ekotoneVoiceModule.subscribe((state) => {
        const lvl = state.level || 1;
        // Zapewnij minimalny bazowy mastery dla fonemów z odblokowanego poziomu
        let changed = false;
        for (const ph of this.phonemes.values()) {
          if (ph.stage <= lvl) {
            const minAllowed = 0.15 + (lvl - ph.stage) * 0.12;
            if (ph.mastery < minAllowed) {
              ph.mastery = Math.min(1.0, minAllowed);
              changed = true;
            }
          }
        }
        if (changed) {
          this.persistState();
          this.notify();
        }
      });
    }
  }

  // Główny rejestrator bodźców fizycznych z symulacji 3D
  recordPhysicsStimulus(type, meta = {}) {
    const now = Date.now();
    this.stats.totalStimuli += 1;
    this.stats.lastStimulusType = type;
    this.stats.lastStimulusTime = now;

    let targetPhonemes = [];
    let utteranceHint = '';
    let f0 = 210;
    let xpAward = 2;
    const velocity = Math.max(0.2, Math.min(3.5, Number(meta.velocity) || 1.0));

    switch (type) {
      case 'pet': {
        // Głaskanie: samogłoski ustne i nosowe (mruczenie, błogostan)
        targetPhonemes = velocity > 1.8 ? ['o', 'u', 'm', 'ą'] : ['m', 'u', 'a'];
        f0 = Math.round(195 + velocity * 28);
        utteranceHint = velocity > 1.8 ? 'Mmrruu~ (szybkie głaskanie)' : 'Mmm... (miękkie głaskanie)';
        xpAward = Math.min(8, Math.round(2 + velocity * 2));
        break;
      }
      case 'salto': {
        // Salto 360°: zwarte, wybuchowe i otwarte samogłoski
        targetPhonemes = ['h', 'o', 'p', 'b', 'a'];
        f0 = 285;
        utteranceHint = 'Hopp! (akrobacja 360°)';
        xpAward = 12;
        break;
      }
      case 'wave': {
        // Fala wiatru: spółgłoski szczelinowe i szeleszczące
        targetPhonemes = ['sz', 'w', 'f', 'u'];
        f0 = 230;
        utteranceHint = 'Szszuuu... (podmuch wiatru)';
        xpAward = 6;
        break;
      }
      case 'sleep': {
        // Drzemka: delikatny oddech i nosowość
        targetPhonemes = ['ch', 'h', 'm', 'e'];
        f0 = 160;
        utteranceHint = 'Hhh... zzz... (spokojny sen)';
        xpAward = 4;
        break;
      }
      case 'creature_toggle': {
        // Zmiana liczby stworków (duet): spółgłoski dźwięczne
        targetPhonemes = ['d', 'z', 'j', 'e'];
        f0 = 245;
        utteranceHint = 'Dwa byty w rezonansie!';
        xpAward = 8;
        break;
      }
      case 'gravity': {
        targetPhonemes = ['p', 'b', 't', 'd', 'k', 'g'];
        f0 = Math.round(180 + velocity * 36);
        utteranceHint = `Grawitacja & impuls (${velocity.toFixed(1)}G)`;
        xpAward = 7;
        break;
      }
      case 'quantum':
      case 'quantum_collapse': {
        targetPhonemes = ['ą', 'ę', 'ś', 'ć', 'ź', 'ń'];
        f0 = Math.round(250 + velocity * 42);
        utteranceHint = meta.bitstring
          ? `Kolaps |${meta.bitstring}⟩ — rezonans kwantowy!`
          : 'Splątanie kwantowe futra!';
        xpAward = 10;
        break;
      }
      case 'manual_boost': {
        const sym = String(meta.symbol || 'a');
        targetPhonemes = [sym];
        f0 = 220;
        utteranceHint = `Ręczne wzmocnienie [${sym}]`;
        xpAward = 5;
        break;
      }
      default: {
        targetPhonemes = ['a', 'o'];
        f0 = 210;
        utteranceHint = 'Reakcja sensoryczna';
        xpAward = 2;
        break;
      }
    }

    // Połącz bodziec z silnikiem synaptycznym (adaptacja Hebba + waga kanału)
    const channelId = mapStimulusToChannel(type);
    const synRes = type === 'manual_boost'
      ? null
      : synapticPhysicsEngine.recordStimulus(channelId, Math.max(0.15, Math.min(1.2, velocity / 2.2)));
    const synMod = synapticPhysicsEngine.computeVoiceModulation();
    const learnScale = synRes ? synRes.learningMultiplier : synMod.learningMultiplier;
    const modulatedF0 = Math.round(Math.max(110, Math.min(520, f0 * synMod.pitchMultiplier)));

    // Ucz i wzmacniaj skojarzone fonemy proporcjonalnie do wagi synapsy
    for (const sym of targetPhonemes) {
      const ph = this.phonemes.get(sym);
      if (ph) {
        ph.practiceHits += 1;
        ph.lastHitAt = now;
        ph.recentActive = true;
        // Wzrost mastery z malejącym przyrostem (krzywa uczenia sigmoidalna) skalowany wagą synapsy
        const headroom = 1.0 - ph.mastery;
        ph.mastery = Number(Math.min(1.0, ph.mastery + headroom * 0.045 * learnScale).toFixed(4));
        this.stats.totalPhonemeHits += 1;

        // Reset podświetlenia po 1.2s
        setTimeout(() => {
          ph.recentActive = false;
          this.notify();
        }, 1200);
      }
    }

    // Wyznacz parametry telemetryczne z uwzględnieniem modulacji synaptycznej
    const firstPh = this.phonemes.get(targetPhonemes[0]) || this.phonemes.get('a');
    this.currentTelemetry = {
      activeF0: modulatedF0,
      activeF1: Math.round((firstPh?.formants[0] || 540) * synMod.warmthHz),
      activeF2: Math.round((firstPh?.formants[1] || 1480) * (0.9 + synMod.pitchMultiplier * 0.1)),
      activeF3: firstPh?.formants[2] || 2560,
      activePhoneme: firstPh?.symbol || '·',
      activeCategory: firstPh?.type || 'vowel',
      nasalGain: Number(((firstPh?.nasal || 0) * synMod.nasalityGain).toFixed(2)),
      noiseGain: Number(((firstPh?.noiseGain || 0) * synMod.sibilanceCrispness).toFixed(2)),
      stimulusIntensity: velocity
    };

    // Dodaj wpis do dziennika korelacji
    const logEntry = {
      id: `${now}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      timeFormatted: new Date(now).toLocaleTimeString('pl-PL'),
      stimulusType: type,
      intensity: velocity.toFixed(2),
      phonemes: [...targetPhonemes],
      f0: modulatedF0,
      utterance: utteranceHint,
      xpAward
    };
    this.stimulusLog.unshift(logEntry);
    if (this.stimulusLog.length > this.maxLogLength) {
      this.stimulusLog.pop();
    }

    this.persistState();
    this.notify();
    return logEntry;
  }

  // Ręczne wzmocnienie wybranego fonemu (trening laboratoryjny)
  boostPhoneme(symbol, delta = 0.08) {
    const ph = this.phonemes.get(symbol);
    if (!ph) return false;
    this.stats.manualBoosts += 1;
    ph.mastery = Number(Math.min(1.0, ph.mastery + delta).toFixed(4));
    ph.practiceHits += 1;
    ph.lastHitAt = Date.now();
    this.recordPhysicsStimulus('manual_boost', { symbol, velocity: 1.5 });

    // Przyznaj XP w module mowy
    if (typeof ekotoneVoiceModule !== 'undefined' && ekotoneVoiceModule.recordInteraction) {
      ekotoneVoiceModule.recordInteraction('phonetics', { symbol, amount: 6 });
    }
    this.persistState();
    this.notify();
    return true;
  }

  // Syntetyczny odsłuch próbki pojedynczego fonemu przez PolishNeuroSynth
  playPhonemePreview(symbol) {
    const ph = this.phonemes.get(symbol);
    if (!ph) return false;

    // Przetestuj odsłuch przez syntezator formantowy z modulacją synaptyczną
    if (typeof polishNeuroSynth !== 'undefined' && polishNeuroSynth.speakPolishFormants) {
      const mod = synapticPhysicsEngine.computeVoiceModulation();
      const sampleWord = ph.type === 'vowel' || ph.type === 'nasal-vowel'
        ? `${symbol} ${symbol} ${symbol}`
        : `${symbol}a ${symbol}o ${symbol}u`;
      polishNeuroSynth.speakPolishFormants(sampleWord, {
        pitch: Math.max(0.65, Math.min(1.95, (this.currentTelemetry.activeF0 / 170) * mod.pitchMultiplier)).toFixed(2),
        rate: Math.max(0.6, Math.min(1.65, 1.05 * mod.rateMultiplier)),
        volume: 0.85,
        vibratoDepth: mod.vibratoDepth,
        nasalityGain: mod.nasalityGain,
        sibilanceCrispness: mod.sibilanceCrispness,
        warmthHz: mod.warmthHz
      });
    }
    this.recordPhysicsStimulus('manual_boost', { symbol, velocity: 1.0 });
    return true;
  }

  // Impuls testowy z panelu Synaps Fizyki (wyzwala naukę + opcjonalnie mowę z bieżącą modulacją)
  triggerSynapseChannelPulse(channelId, intensity = 1.15, speakSample = true) {
    const stimType = channelId === 'wind'
      ? 'wave'
      : channelId === 'touch'
        ? 'pet'
        : channelId === 'gravity'
          ? 'gravity'
          : 'quantum';
    const entry = this.recordPhysicsStimulus(stimType, { velocity: intensity });
    if (speakSample && typeof polishNeuroSynth !== 'undefined' && polishNeuroSynth.speakPolishFormants) {
      const mod = synapticPhysicsEngine.computeVoiceModulation();
      const phrase = channelId === 'wind'
        ? 'Szszuu!'
        : channelId === 'touch'
          ? 'Mmrruu!'
          : channelId === 'gravity'
            ? 'Hopp! Puf!'
            : 'Ćśiń!';
      polishNeuroSynth.speakPolishFormants(phrase, {
        pitch: Math.max(0.65, Math.min(1.95, 1.2 * mod.pitchMultiplier)),
        rate: Math.max(0.6, Math.min(1.65, 1.05 * mod.rateMultiplier)),
        volume: 0.82,
        vibratoDepth: mod.vibratoDepth,
        nasalityGain: mod.nasalityGain,
        sibilanceCrispness: mod.sibilanceCrispness,
        warmthHz: mod.warmthHz
      });
    }
    return entry;
  }

  getPhonemeMatrix() {
    return Array.from(this.phonemes.values());
  }

  getStimulusLog() {
    return [...this.stimulusLog];
  }

  getTelemetry() {
    return {
      ...this.currentTelemetry,
      overallMastery: this.computeAverageMastery(),
      stats: { ...this.stats }
    };
  }

  computeAverageMastery() {
    if (this.phonemes.size === 0) return 0;
    let sum = 0;
    for (const ph of this.phonemes.values()) {
      sum += ph.mastery;
    }
    return Math.round((sum / this.phonemes.size) * 100);
  }

  // Eksport wyuczonego modelu neurogłosu do JSON z sumą FNV-1a
  exportProfileJson() {
    const masteryData = {};
    for (const [sym, ph] of this.phonemes.entries()) {
      masteryData[sym] = {
        mastery: Number(ph.mastery.toFixed(4)),
        hits: ph.practiceHits,
        ipa: ph.ipa,
        type: ph.type,
        stage: ph.stage
      };
    }
    const core = JSON.stringify({
      version: NEURO_VOICE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      stats: this.stats,
      masteryData
    }, null, 2);

    const checksum = computeFnv1a32(core);
    return JSON.stringify({
      schema: 'EKOTONE_NEURO_VOICE_PROFILE_V1',
      checksum,
      payload: JSON.parse(core)
    }, null, 2);
  }

  // Import profilu z weryfikacją spójności
  importProfileJson(rawJson) {
    try {
      const envelope = JSON.parse(rawJson);
      if (envelope.schema !== 'EKOTONE_NEURO_VOICE_PROFILE_V1' || !envelope.payload || !envelope.checksum) {
        return { success: false, error: 'Nieprawidłowy nagłówek profilu neurogłosu.' };
      }
      const recomputed = computeFnv1a32(JSON.stringify(envelope.payload, null, 2));
      if (recomputed !== envelope.checksum) {
        return { success: false, error: 'Błąd sumy kontrolnej FNV-1a profilu.' };
      }

      const p = envelope.payload;
      if (p.masteryData) {
        for (const [sym, item] of Object.entries(p.masteryData)) {
          const ph = this.phonemes.get(sym);
          if (ph && typeof item.mastery === 'number') {
            ph.mastery = Math.max(0.01, Math.min(1.0, item.mastery));
            ph.practiceHits = Number(item.hits) || 0;
          }
        }
      }
      if (p.stats) {
        this.stats = { ...this.stats, ...p.stats };
      }

      this.persistState();
      this.notify();
      return { success: true };
    } catch (e) {
      return { success: false, error: `Błąd parsowania JSON: ${e?.message || e}` };
    }
  }

  // Reset profilu uczenia się fonemów do stanu fabrycznego
  resetToFactory() {
    this.initPhonemes();
    this.stimulusLog = [];
    this.stats = {
      totalStimuli: 0,
      totalPhonemeHits: 0,
      manualBoosts: 0,
      autonomousUtterances: 0,
      lastStimulusType: 'none',
      lastStimulusTime: 0
    };
    this.persistState();
    this.notify();
  }

  subscribe(listener) {
    this.subscribers.add(listener);
    listener(this.getTelemetry());
    return () => this.subscribers.delete(listener);
  }

  notify() {
    const t = this.getTelemetry();
    for (const sub of this.subscribers) {
      try { sub(t); } catch {}
    }
  }
}

export const neuroVoiceTelemetry = new NeuroVoiceTelemetryManager();
