// synapticPhysicsEngine.js — Silnik Synaptyczny Fizyki Futra i Autouczenia Głosu Ekotone 3D
// Łączy 4 rzeczywiste sygnały fizyczne (wiatr, dotyk, grawitacja, kwantowe splątanie)
// z wagami synaps (0.00–2.00), regułą adaptacji Hebba, presetami połączeń oraz modulacją
// parametrów syntezatora formantowego (F0, F1–F3, nosowość, szum szczelinowy, wibrato).

export const SYNAPTIC_STORAGE_KEY = 'ekotone_synaptic_physics_v1';
export const SYNAPTIC_SCHEMA_VERSION = 1;
export const SYNAPTIC_MIN_WEIGHT = 0.0;
export const SYNAPTIC_MAX_WEIGHT = 2.0;

/** @typedef {'wind' | 'touch' | 'gravity' | 'quantum'} SynapseChannelId */

/**
 * @param {string} str
 * @returns {string}
 */
function computeFnv1a32(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * @param {number} v
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(v, min, max) {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

export const SYNAPSE_CHANNELS = Object.freeze([
  {
    id: /** @type {SynapseChannelId} */ ('wind'),
    labelPl: 'Wiatr',
    labelEn: 'Wind',
    shortPl: 'Wiatr',
    shortEn: 'Wind',
    icon: '🌬️',
    color: '#38bdf8',
    descPl: 'Pobudza szum szczelinowy, tempo oddechu i spółgłoski szeleszczące.',
    descEn: 'Drives sibilant air noise, breath rate, and fricative consonants.',
    targetPhonemes: ['sz', 's', 'w', 'f', 'z', 'u', 'ch'],
    utterancePl: 'Szszuu... wiatr czesze futerko!',
    utteranceEn: 'Shhwoo... wind brushes the fur!',
    acousticHintPl: 'Szum & Tempo',
    acousticHintEn: 'Air & Rate'
  },
  {
    id: /** @type {SynapseChannelId} */ ('touch'),
    labelPl: 'Dotyk',
    labelEn: 'Touch',
    shortPl: 'Dotyk',
    shortEn: 'Touch',
    icon: '✋',
    color: '#10b981',
    descPl: 'Wzmacnia ciepłe formanty, mruczenie nosowe i łagodny ton krtani.',
    descEn: 'Boosts warm formants, nasal purring, and gentle vocal pitch.',
    targetPhonemes: ['m', 'a', 'o', 'u', 'n', 'b', 'e'],
    utterancePl: 'Mmrruu... ciepły dotyk!',
    utteranceEn: 'Mmrroo... warm touch!',
    acousticHintPl: 'Ciepło & Nosowość',
    acousticHintEn: 'Warmth & Nasal'
  },
  {
    id: /** @type {SynapseChannelId} */ ('gravity'),
    labelPl: 'Grawitacja',
    labelEn: 'Gravity',
    shortPl: 'Grawit.',
    shortEn: 'Gravity',
    icon: '🪐',
    color: '#f59e0b',
    descPl: 'Wyzwalacz spółgłosek zwartych, energii skoku i dynamicznego F0.',
    descEn: 'Triggers plosive consonants, bounce energy, and dynamic F0.',
    targetPhonemes: ['p', 'b', 't', 'd', 'k', 'g', 'h'],
    utterancePl: 'Hopp! Puf! Ciężar i skok!',
    utteranceEn: 'Hopp! Poof! Gravity bounce!',
    acousticHintPl: 'Impuls & F0',
    acousticHintEn: 'Impact & F0'
  },
  {
    id: /** @type {SynapseChannelId} */ ('quantum'),
    labelPl: 'Kwantowe splątanie',
    labelEn: 'Quantum entanglement',
    shortPl: 'Kwant',
    shortEn: 'Quantum',
    icon: '⚛️',
    color: '#a78bfa',
    descPl: 'Dodaje wibrato, miękkie głoski palatalne i harmoniczne rezonanse.',
    descEn: 'Adds vibrato shimmer, palatal consonants, and harmonic lift.',
    targetPhonemes: ['ą', 'ę', 'ś', 'ć', 'ź', 'ń', 'i', 'j'],
    utterancePl: 'Ćśiń! Rezonans splątania!',
    utteranceEn: 'Shiin! Entanglement resonance!',
    acousticHintPl: 'Wibrato & Harm.',
    acousticHintEn: 'Vibrato & Harm.'
  }
]);

export const SYNAPSE_PRESETS = Object.freeze([
  {
    id: 'balanced',
    labelPl: 'Zrównoważony',
    labelEn: 'Balanced',
    weights: { wind: 1.0, touch: 1.0, gravity: 1.0, quantum: 1.0 },
    hebbianEnabled: true
  },
  {
    id: 'wind',
    labelPl: 'Wiatr',
    labelEn: 'Wind',
    weights: { wind: 1.85, touch: 0.75, gravity: 0.55, quantum: 0.90 },
    hebbianEnabled: true
  },
  {
    id: 'touch',
    labelPl: 'Dotyk',
    labelEn: 'Touch',
    weights: { wind: 0.65, touch: 1.85, gravity: 0.60, quantum: 0.85 },
    hebbianEnabled: true
  },
  {
    id: 'gravity',
    labelPl: 'Grawitacja',
    labelEn: 'Gravity',
    weights: { wind: 0.55, touch: 0.70, gravity: 1.90, quantum: 0.75 },
    hebbianEnabled: true
  },
  {
    id: 'quantum',
    labelPl: 'Kwant',
    labelEn: 'Quantum',
    weights: { wind: 0.85, touch: 0.80, gravity: 0.55, quantum: 1.95 },
    hebbianEnabled: true
  }
]);

/** @type {Record<SynapseChannelId, typeof SYNAPSE_CHANNELS[number]>} */
const CHANNEL_MAP = /** @type {any} */ ({});
for (const def of SYNAPSE_CHANNELS) {
  CHANNEL_MAP[def.id] = def;
}

/**
 * @param {string} type
 * @returns {SynapseChannelId}
 */
export function mapStimulusToChannel(type) {
  switch (type) {
    case 'wave':
    case 'wind':
      return 'wind';
    case 'pet':
    case 'touch':
    case 'sleep':
      return 'touch';
    case 'salto':
    case 'gravity':
    case 'bounce':
      return 'gravity';
    case 'quantum':
    case 'quantum_collapse':
    case 'creature_toggle':
      return 'quantum';
    default:
      return 'touch';
  }
}

export class SynapticPhysicsEngine {
  constructor() {
    /** @type {Set<(snap: ReturnType<SynapticPhysicsEngine['getSnapshot']>) => void>} */
    this.subscribers = new Set();
    /** @type {Record<SynapseChannelId, number>} */
    this.weights = { wind: 1.0, touch: 1.0, gravity: 1.0, quantum: 1.0 };
    /** @type {Record<SynapseChannelId, number>} */
    this.activations = { wind: 0.12, touch: 0.18, gravity: 0.10, quantum: 0.14 };
    /** @type {Record<SynapseChannelId, number>} */
    this.hitCounts = { wind: 0, touch: 0, gravity: 0, quantum: 0 };
    /** @type {Record<SynapseChannelId, number>} */
    this.lastPulseAt = { wind: 0, touch: 0, gravity: 0, quantum: 0 };
    this.hebbianEnabled = true;
    this.learningRate = 0.06;
    this.decayRate = 0.008;
    this.activePresetId = 'balanced';
    this.adaptationCount = 0;
    this.gravityForce = 2.8; // matches gpuPhysics.js uGravity default
    /** @type {Array<{ id: string, channel: SynapseChannelId, intensity: number, weightAfter: number, delta: number, timestamp: number, timeFormatted: string }>} */
    this.pulseHistory = [];
    this.maxHistory = 24;
    this.loadPersistedState();
  }

  loadPersistedState() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(SYNAPTIC_STORAGE_KEY);
      if (!raw) return;
      const env = JSON.parse(raw);
      if (!env || env.schema !== 'EKOTONE_SYNAPTIC_PHYSICS_V1' || !env.payload || !env.checksum) return;
      const recomputed = computeFnv1a32(JSON.stringify(env.payload));
      if (recomputed !== env.checksum) return;
      this.applyPayload(env.payload);
    } catch {
      // Ignore corrupt local state and keep safe defaults
    }
  }

  /**
   * @param {any} payload
   */
  applyPayload(payload) {
    if (!payload || typeof payload !== 'object') return;
    if (payload.weights && typeof payload.weights === 'object') {
      for (const ch of SYNAPSE_CHANNELS) {
        const w = Number(payload.weights[ch.id]);
        if (Number.isFinite(w)) {
          this.weights[ch.id] = Number(clamp(w, SYNAPTIC_MIN_WEIGHT, SYNAPTIC_MAX_WEIGHT).toFixed(3));
        }
      }
    }
    if (payload.hitCounts && typeof payload.hitCounts === 'object') {
      for (const ch of SYNAPSE_CHANNELS) {
        const c = Number(payload.hitCounts[ch.id]);
        if (Number.isFinite(c) && c >= 0) this.hitCounts[ch.id] = Math.floor(c);
      }
    }
    if (typeof payload.hebbianEnabled === 'boolean') this.hebbianEnabled = payload.hebbianEnabled;
    if (Number.isFinite(Number(payload.learningRate))) {
      this.learningRate = Number(clamp(Number(payload.learningRate), 0.01, 0.20).toFixed(3));
    }
    if (Number.isFinite(Number(payload.gravityForce))) {
      this.gravityForce = Number(clamp(Number(payload.gravityForce), 0.5, 6.0).toFixed(2));
    }
    if (typeof payload.activePresetId === 'string') this.activePresetId = payload.activePresetId;
    if (Number.isFinite(Number(payload.adaptationCount))) {
      this.adaptationCount = Math.max(0, Math.floor(Number(payload.adaptationCount)));
    }
  }

  buildPayload() {
    return {
      version: SYNAPTIC_SCHEMA_VERSION,
      weights: { ...this.weights },
      hitCounts: { ...this.hitCounts },
      hebbianEnabled: this.hebbianEnabled,
      learningRate: this.learningRate,
      gravityForce: this.gravityForce,
      activePresetId: this.activePresetId,
      adaptationCount: this.adaptationCount
    };
  }

  persistState() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const payload = this.buildPayload();
      const checksum = computeFnv1a32(JSON.stringify(payload));
      window.localStorage.setItem(
        SYNAPTIC_STORAGE_KEY,
        JSON.stringify({ schema: 'EKOTONE_SYNAPTIC_PHYSICS_V1', checksum, payload })
      );
    } catch {
      // Storage quota or unavailable
    }
  }

  /**
   * @param {SynapseChannelId} channelId
   * @param {number} weight
   * @param {boolean} [markCustom]
   */
  setWeight(channelId, weight, markCustom = true) {
    if (!CHANNEL_MAP[channelId]) return false;
    const clamped = Number(clamp(Number(weight), SYNAPTIC_MIN_WEIGHT, SYNAPTIC_MAX_WEIGHT).toFixed(2));
    this.weights[channelId] = clamped;
    if (markCustom) this.activePresetId = 'custom';
    this.persistState();
    this.notify();
    return true;
  }

  /** @param {boolean} enabled */
  setHebbianEnabled(enabled) {
    this.hebbianEnabled = Boolean(enabled);
    this.persistState();
    this.notify();
  }

  /** @param {number} rate */
  setLearningRate(rate) {
    this.learningRate = Number(clamp(Number(rate), 0.01, 0.20).toFixed(2));
    this.persistState();
    this.notify();
  }

  /** @param {number} force */
  setGravityForce(force) {
    this.gravityForce = Number(clamp(Number(force), 0.5, 6.0).toFixed(2));
    this.persistState();
    this.notify();
  }

  /** @param {string} presetId */
  applyPreset(presetId) {
    const preset = SYNAPSE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return false;
    for (const ch of SYNAPSE_CHANNELS) {
      this.weights[ch.id] = Number(clamp(preset.weights[ch.id], SYNAPTIC_MIN_WEIGHT, SYNAPTIC_MAX_WEIGHT).toFixed(2));
      this.activations[ch.id] = Number(clamp(0.2 + preset.weights[ch.id] * 0.25, 0, 1).toFixed(3));
    }
    this.hebbianEnabled = preset.hebbianEnabled;
    this.activePresetId = preset.id;
    this.persistState();
    this.notify();
    return true;
  }

  /**
   * Rejestruje pobudzenie z fizyki futra, aktualizuje aktywację, opcjonalnie wykonuje krok Hebba.
   * @param {SynapseChannelId} channelId
   * @param {number} [rawIntensity]
   * @param {{ silent?: boolean }} [opts]
   */
  recordStimulus(channelId, rawIntensity = 1.0, opts = {}) {
    const def = CHANNEL_MAP[channelId];
    if (!def) return null;
    const norm = clamp(Number(rawIntensity) || 0.6, 0.05, 1.5);
    const normUnit = clamp(norm, 0, 1);
    const now = Date.now();

    this.hitCounts[channelId] += 1;
    this.lastPulseAt[channelId] = now;
    this.activations[channelId] = Number(clamp(Math.max(this.activations[channelId] * 0.35 + normUnit * 0.65, normUnit), 0.05, 1.0).toFixed(3));

    let delta = 0;
    if (this.hebbianEnabled) {
      const prevW = this.weights[channelId];
      // Reguła Hebba z ograniczonym nasyceniem: Δw = η * x * y * (1 - w / wMax)
      const headroom = 1.0 - prevW / SYNAPTIC_MAX_WEIGHT;
      const response = clamp(0.45 + (prevW / SYNAPTIC_MAX_WEIGHT) * 0.55, 0.25, 1.0);
      delta = this.learningRate * norm * response * Math.max(0.08, headroom);
      this.weights[channelId] = Number(clamp(prevW + delta, SYNAPTIC_MIN_WEIGHT, SYNAPTIC_MAX_WEIGHT).toFixed(3));

      // Łagodny zanik pozostałych bezczynnych synaps w kierunku neutralnego 0.25
      for (const ch of SYNAPSE_CHANNELS) {
        if (ch.id === channelId) continue;
        const cur = this.weights[ch.id];
        if (cur > 0.25) {
          const drop = this.decayRate * this.learningRate * norm * (cur - 0.25);
          this.weights[ch.id] = Number(clamp(cur - drop, 0.25, SYNAPTIC_MAX_WEIGHT).toFixed(3));
        }
        this.activations[ch.id] = Number(clamp(this.activations[ch.id] * 0.92, 0.02, 1.0).toFixed(3));
      }
      this.adaptationCount += 1;
    } else {
      for (const ch of SYNAPSE_CHANNELS) {
        if (ch.id === channelId) continue;
        this.activations[ch.id] = Number(clamp(this.activations[ch.id] * 0.92, 0.02, 1.0).toFixed(3));
      }
    }

    const weightAfter = this.weights[channelId];
    const learningMultiplier = Number(clamp(0.25 + weightAfter * 0.95, 0.25, 2.25).toFixed(2));
    const entry = {
      id: `${now}_${Math.random().toString(36).slice(2, 6)}`,
      channel: channelId,
      intensity: Number(norm.toFixed(2)),
      weightAfter,
      delta: Number(delta.toFixed(4)),
      timestamp: now,
      timeFormatted: new Date(now).toLocaleTimeString('pl-PL')
    };
    this.pulseHistory.unshift(entry);
    if (this.pulseHistory.length > this.maxHistory) {
      this.pulseHistory.pop();
    }

    if (!opts.silent) {
      this.persistState();
      this.notify();
    }

    return {
      entry,
      channelId,
      weight: weightAfter,
      activation: this.activations[channelId],
      learningMultiplier,
      targetPhonemes: [...def.targetPhonemes],
      utterancePl: def.utterancePl,
      utteranceEn: def.utteranceEn,
      acoustic: this.computeVoiceModulation()
    };
  }

  /**
   * Płynne wygaszanie aktywacji bez zapisu do storage (do pętli animacji UI).
   * @param {number} dtSec
   */
  decayActivations(dtSec) {
    const k = Math.exp(-Math.max(0, dtSec) * 1.4);
    let changed = false;
    for (const ch of SYNAPSE_CHANNELS) {
      const next = Number((this.activations[ch.id] * k).toFixed(3));
      if (Math.abs(next - this.activations[ch.id]) >= 0.01) {
        this.activations[ch.id] = Math.max(0.02, next);
        changed = true;
      }
    }
    if (changed) this.notify();
  }

  /**
   * Wyznacza deterministyczne modulatory akustyczne dla PolishNeuroSynth.
   */
  computeVoiceModulation() {
    /** @type {Record<SynapseChannelId, number>} */
    const eff = {
      wind: this.weights.wind * (0.55 + this.activations.wind * 0.45),
      touch: this.weights.touch * (0.55 + this.activations.touch * 0.45),
      gravity: this.weights.gravity * (0.55 + this.activations.gravity * 0.45),
      quantum: this.weights.quantum * (0.55 + this.activations.quantum * 0.45)
    };

    const pitchMultiplier = clamp(
      1.0 + (eff.quantum - 0.8) * 0.16 + (eff.wind - 0.8) * 0.08 - (eff.touch - 0.8) * 0.06 + (eff.gravity - 0.8) * 0.04,
      0.72,
      1.62
    );
    const rateMultiplier = clamp(
      1.0 + (eff.wind - 0.8) * 0.16 + (eff.gravity - 0.8) * 0.12 - (eff.touch - 0.8) * 0.08,
      0.76,
      1.42
    );
    const nasalityGain = clamp(0.6 + eff.touch * 0.36 + eff.quantum * 0.24, 0.35, 1.65);
    const sibilanceCrispness = clamp(0.55 + eff.wind * 0.48 + eff.gravity * 0.12, 0.35, 1.75);
    const vibratoDepth = clamp(0.10 + eff.quantum * 0.34 + eff.wind * 0.08, 0.05, 0.92);
    const warmthHz = clamp(0.84 + eff.touch * 0.18 - eff.gravity * 0.06 + eff.quantum * 0.05, 0.78, 1.30);
    const avgWeight = (this.weights.wind + this.weights.touch + this.weights.gravity + this.weights.quantum) / 4;
    const learningMultiplier = clamp(0.25 + avgWeight * 0.85, 0.25, 2.2);

    /** @type {SynapseChannelId} */
    let dominantChannel = 'balanced' === this.activePresetId ? 'touch' : 'wind';
    let bestScore = -1;
    for (const ch of SYNAPSE_CHANNELS) {
      const score = this.weights[ch.id] * 0.65 + this.activations[ch.id] * 0.35;
      if (score > bestScore) {
        bestScore = score;
        dominantChannel = ch.id;
      }
    }

    return {
      pitchMultiplier: Number(pitchMultiplier.toFixed(3)),
      rateMultiplier: Number(rateMultiplier.toFixed(3)),
      nasalityGain: Number(nasalityGain.toFixed(2)),
      sibilanceCrispness: Number(sibilanceCrispness.toFixed(2)),
      vibratoDepth: Number(vibratoDepth.toFixed(2)),
      warmthHz: Number(warmthHz.toFixed(2)),
      learningMultiplier: Number(learningMultiplier.toFixed(2)),
      dominantChannel
    };
  }

  /**
   * @param {SynapseChannelId} channelId
   */
  getChannelLearningMultiplier(channelId) {
    const w = this.weights[channelId] ?? 1.0;
    return Number(clamp(0.25 + w * 0.95, 0.25, 2.25).toFixed(2));
  }

  exportProfileJson() {
    const payload = this.buildPayload();
    const checksum = computeFnv1a32(JSON.stringify(payload));
    return JSON.stringify(
      {
        schema: 'EKOTONE_SYNAPTIC_PHYSICS_V1',
        exportedAt: new Date().toISOString(),
        checksum,
        payload
      },
      null,
      2
    );
  }

  /** @param {string} rawJson */
  importProfileJson(rawJson) {
    try {
      const env = JSON.parse(rawJson);
      if (!env || env.schema !== 'EKOTONE_SYNAPTIC_PHYSICS_V1' || !env.payload || !env.checksum) {
        return { success: false, error: 'Nieprawidłowy format profilu synaps.' };
      }
      const recomputed = computeFnv1a32(JSON.stringify(env.payload));
      if (recomputed !== env.checksum) {
        return { success: false, error: 'Błąd sumy kontrolnej FNV-1a profilu synaps.' };
      }
      this.applyPayload(env.payload);
      this.persistState();
      this.notify();
      return { success: true };
    } catch (err) {
      return { success: false, error: `Błąd JSON: ${err instanceof Error ? err.message : String(err)}` };
    }
  }

  resetToFactory() {
    this.weights = { wind: 1.0, touch: 1.0, gravity: 1.0, quantum: 1.0 };
    this.activations = { wind: 0.12, touch: 0.18, gravity: 0.10, quantum: 0.14 };
    this.hitCounts = { wind: 0, touch: 0, gravity: 0, quantum: 0 };
    this.lastPulseAt = { wind: 0, touch: 0, gravity: 0, quantum: 0 };
    this.hebbianEnabled = true;
    this.learningRate = 0.06;
    this.activePresetId = 'balanced';
    this.adaptationCount = 0;
    this.gravityForce = 2.8;
    this.pulseHistory = [];
    this.persistState();
    this.notify();
  }

  getSnapshot() {
    return {
      weights: { ...this.weights },
      activations: { ...this.activations },
      hitCounts: { ...this.hitCounts },
      lastPulseAt: { ...this.lastPulseAt },
      hebbianEnabled: this.hebbianEnabled,
      learningRate: this.learningRate,
      gravityForce: this.gravityForce,
      activePresetId: this.activePresetId,
      adaptationCount: this.adaptationCount,
      modulation: this.computeVoiceModulation(),
      pulseHistory: this.pulseHistory.slice(0, 10)
    };
  }

  /**
   * @param {(snap: ReturnType<SynapticPhysicsEngine['getSnapshot']>) => void} listener
   */
  subscribe(listener) {
    this.subscribers.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.subscribers.delete(listener);
    };
  }

  notify() {
    const snap = this.getSnapshot();
    for (const sub of this.subscribers) {
      try {
        sub(snap);
      } catch {
        // Ignore failing listener
      }
    }
  }
}

export const synapticPhysicsEngine = new SynapticPhysicsEngine();
