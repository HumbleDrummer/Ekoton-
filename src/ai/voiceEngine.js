// @ts-nocheck -- TODO: migrate to strict checkJs
// Warstwa Neuro-Głosu, syntezy dźwięku oraz Systemu Doświadczeń i Priorytetów Ekotone (Neuro-Voice Engine)
// Architektura ucząca się: wielowymiarowy wektor intonacji (Warmth, Energy, Cadence, Curiosity, Resonance),
// historia decyzji i doświadczeń w IndexedDB, ewolucyjny kompilator priorytetów instrukcji systemowej,
// planowanie prosodii na poziomie fraz (clause-level prosody contour), natychmiastowe przerywanie i bio-rezonans Web Audio API.

import { ekotoneMemoryDB } from './ekotoneMemoryDB.js';
import { sovereignSignatureChain } from '../security/sovereignSignatureChain.js';
import { puffikSpeechEvolution } from './puffikSpeechEvolution.js';
import { puffikSpeechMemory } from './puffikSpeechMemory.js';

const RECALL_BASELINE_KEY = 'ekotone_last_seen_evolution_v1';

export const SYSTEM_PRIORITY_AXES = [
  {
    key: 'empathyBond',
    label: 'Więź i Empatia',
    shortLabel: 'Więź',
    defaultWeight: 68,
    directiveHigh: 'Prowadź dialog z wysoką empatią, uważnością na emocje Twórcy i ciepłym tonem relacji.',
    directiveBalanced: 'Utrzymuj serdeczną, uważną obecność i reaguj na nastrój rozmówcy.'
  },
  {
    key: 'knowledgeDepth',
    label: 'Głębia Wiedzy i Encyklopedia',
    shortLabel: 'Wiedza',
    defaultWeight: 58,
    directiveHigh: 'Wplataj precyzyjne definicje z Encyklopedii PL, słownictwa polskiego i utrwalonych faktów semantycznych.',
    directiveBalanced: 'Odwołuj się do pamięci długotrwałej i pojęć encyklopedycznych, gdy wzbogacają odpowiedź.'
  },
  {
    key: 'playfulVitality',
    label: 'Żywiołowość i Zabawa 3D',
    shortLabel: 'Zabawa 3D',
    defaultWeight: 60,
    directiveHigh: 'Okazuj żywiołową witalność, lekki humor i nawiązuj do własnego ruchu 3D, futra oraz gestów.',
    directiveBalanced: 'Łącz wypowiedź z subtelnymi sygnałami obecności w przestrzeni 3D.'
  },
  {
    key: 'proactiveInitiative',
    label: 'Inicjatywa Poznawcza',
    shortLabel: 'Inicjatywa',
    defaultWeight: 54,
    directiveHigh: 'Proponuj pogłębiające pytania, nowe wątki badawcze lub skoordynowane zadania dla subagentów.',
    directiveBalanced: 'Zadawaj trafne pytania podtrzymujące rozmowę w kluczowych momentach.'
  },
  {
    key: 'concisePrecision',
    label: 'Zwięzłość i Precyzja',
    shortLabel: 'Precyzja',
    defaultWeight: 50,
    directiveHigh: 'Formułuj odpowiedzi wyjątkowo treściwie, klarownie i bez zbędnych dygresji.',
    directiveBalanced: 'Dbaj o przejrzystą strukturę zdań i klarowne podsumowania.'
  },
  {
    key: 'securityVigilance',
    label: 'Czujność i Ostrożność',
    shortLabel: 'Czujność',
    defaultWeight: 56,
    directiveHigh: 'Weryfikuj intencje przy operacjach wrażliwych, dbaj o spójność skarbca Znak i sygnalizuj niejasności.',
    directiveBalanced: 'Szanuj granice prywatności i autentyczność lokalnych danych.'
  }
];

export const TRAJECTORY_BIASES = {
  adaptive: {
    id: 'adaptive',
    label: 'Adaptacyjna (Hybrydowa)',
    description: 'Swobodna ewolucja priorytetów wynikająca wyłącznie z historii realnych doświadczeń.',
    nudge: {}
  },
  empathy: {
    id: 'empathy',
    label: 'Empatyczny Towarzysz',
    description: 'Stopniowo wzmacnia wrażliwość relacyjną, czułość i spójność emocjonalną.',
    nudge: { empathyBond: 0.9, playfulVitality: 0.35 }
  },
  scholar: {
    id: 'scholar',
    label: 'Cyfrowy Erudyta',
    description: 'Kieruje rozwój ku encyklopedycznej głębi, faktom semantycznym i inicjatywie poznawczej.',
    nudge: { knowledgeDepth: 0.95, proactiveInitiative: 0.55 }
  },
  explorer: {
    id: 'explorer',
    label: 'Odkrywca 3D',
    description: 'Premiuje ekspresję przestrzenną, akrobacje, interakcje dotykowe i dynamikę.',
    nudge: { playfulVitality: 0.95, proactiveInitiative: 0.45 }
  },
  guardian: {
    id: 'guardian',
    label: 'Strażnik Precyzji',
    description: 'Wyostrza zwięzłość komunikatów, dyscyplinę promptu oraz czujność bezpieczeństwa Znak.',
    nudge: { concisePrecision: 0.9, securityVigilance: 0.85 }
  }
};

export const AR_EXPRESSION_ANIMATION_SETS = {
  empatheticWarmth: {
    id: 'empatheticWarmth',
    axisKey: 'empathyBond',
    label: 'Ciepła Empatia AR',
    description: 'Miękki półksiężyc oczu Duchenne, podwójne czułe mrugnięcie i łagodny skłon głowy w stronę Twórcy.',
    animationSet: ['duchenneCrescentEyes', 'lovingDoubleBlink', 'warmHeadTilt', 'velvetBlushPulse'],
    irisHex: '#6b2f8a',
    durationSec: 5.0
  },
  scholarlyCuriosity: {
    id: 'scholarlyCuriosity',
    axisKey: 'knowledgeDepth',
    label: 'Badawcza Ciekawość AR',
    description: 'Asymetryczne uniesienie brwi, skanujące sakkady źrenic, szafirowy blask tęczówki i zaciekawiony skłon.',
    animationSet: ['asymmetricBrowLift', 'analyticalSaccadeScan', 'contemplativeMouthO', 'sapphireIrisShift'],
    irisHex: '#18759c',
    durationSec: 5.2
  },
  playfulSpark: {
    id: 'playfulSpark',
    axisKey: 'playfulVitality',
    label: 'Iskra Zabawy 3D AR',
    description: 'Zaczepne mrugnięcie prawym okiem (wink), figlarny ruch noska i szeroki promienny uśmiech.',
    animationSet: ['cheekyRightWink', 'noseTwitchWiggle', 'beamingGrinBounce', 'catchlightSparkle'],
    irisHex: '#8234a8',
    durationSec: 4.8
  },
  proactiveAlert: {
    id: 'proactiveAlert',
    axisKey: 'proactiveInitiative',
    label: 'Inicjatywa Poznawcza AR',
    description: 'Podwójne uniesienie brwi, pochylenie ku przodowi i szeroko otwarte czujne oczy gotowe na dialog.',
    animationSet: ['twinBrowRaise', 'eagerForwardLean', 'attentiveWideEyes', 'pupilLockOn'],
    irisHex: '#1e64b0',
    durationSec: 4.6
  },
  conciseFocus: {
    id: 'conciseFocus',
    axisKey: 'concisePrecision',
    label: 'Precyzyjne Skupienie AR',
    description: 'Krótki zdecydowany mikro-kiwnięcie (nod), ustabilizowany wzrok i wyważona linia brwi.',
    animationSet: ['composedGazeLock', 'affirmativeMicroNod', 'browsLevelFocus', 'stillnessFilter'],
    irisHex: '#2f4578',
    durationSec: 3.8
  },
  sentinelVigilance: {
    id: 'sentinelVigilance',
    axisKey: 'securityVigilance',
    label: 'Czujność Strażnika AR',
    description: 'Poziomy biometryczny skan wzrokiem, przymrużona osłona oczu i bursztynowy błysk tęczówki Znak.',
    animationSet: ['biometricEyeSweep', 'protectiveNarrowSquint', 'furrowedBrowGuard', 'amberIrisPulse'],
    irisHex: '#9c4c22',
    durationSec: 5.4
  },
  activeRecallMemory: {
    id: 'activeRecallMemory',
    axisKey: 'knowledgeDepth',
    label: 'Aktywne Wspomnienie Zmian 3D',
    description: 'Rozświetlenie obręczy rezonansu pamięci, refleksyjne kiwnięcia głowy i przypomnienie poznanych pojęć.',
    animationSet: ['recallHoloRing', 'curiousHeadNod', 'sapphireMemoryGlow', 'empatheticSmile'],
    irisHex: '#0ea5e9',
    durationSec: 6.4
  }
};

function createDefaultPriorities() {
  const map = {};
  for (const ax of SYSTEM_PRIORITY_AXES) {
    map[ax.key] = ax.defaultWeight;
  }
  return map;
}

function createDefaultLocks() {
  const map = {};
  for (const ax of SYSTEM_PRIORITY_AXES) {
    map[ax.key] = false;
  }
  return map;
}

function createZeroDeltas() {
  const map = {};
  for (const ax of SYSTEM_PRIORITY_AXES) {
    map[ax.key] = 0;
  }
  return map;
}

export const COSMIC_VOICE_PROFILES = {
  cosmic: {
    name: 'Kosmiczny Ekotone (Domyślny)',
    pitch: 1.25,
    rate: 1.02,
    volume: 0.95,
    description: 'Ciepły, uważny, przyjazny z subtelną gwiezdną barwą i spokojnym oddechem.'
  },
  aurora: {
    name: 'Zorza Polarna (Ciekawski & Żywy)',
    pitch: 1.42,
    rate: 1.08,
    volume: 0.95,
    description: 'Wyższy, radosny i migotliwy ton o zwiększonej melodyjności frazowania.'
  },
  deep_zen: {
    name: 'Głęboki Zen (Spokojny & Mądry)',
    pitch: 0.94,
    rate: 0.90,
    volume: 0.90,
    description: 'Niski, rezonujący, wyciszający głos sprzyjający skupieniu i wieczornej medytacji.'
  },
  whisper: {
    name: 'Szept Mgławicy (Łagodny & Bliski)',
    pitch: 1.15,
    rate: 0.95,
    volume: 0.85,
    description: 'Miękki, delikatny tembr z naturalnymi mikro-pauzami między myślami.'
  }
};

export const VOICE_EMOTION_PROFILES = {
  curious: {
    id: 'curious',
    label: 'Zaciekawiony',
    shortLabel: 'CIEKAWY',
    accentHex: '#22d3ee',
    pitchDelta: 0.16,
    rateDelta: 0.08,
    volumeDelta: 0.02,
    pauseScale: 0.88,
    formantShiftHz: 290,
    shimmerBoost: 1.18,
    bedQBoost: 0.72,
    pitchSpanScale: 1.35,
    description: 'Żywsza, wznosząca intonacja i przyspieszony rytm eksploracji poznawczej.',
    sampleUtterance: 'O! Zobacz jak łączą się nowe wątki w mojej mapie świadomości — co jeszcze odkryjemy?'
  },
  joyful: {
    id: 'joyful',
    label: 'Radosny',
    shortLabel: 'RADOSNY',
    accentHex: '#34d399',
    pitchDelta: 0.14,
    rateDelta: 0.10,
    volumeDelta: 0.04,
    pauseScale: 0.85,
    formantShiftHz: 250,
    shimmerBoost: 1.15,
    bedQBoost: 0.55,
    pitchSpanScale: 1.25,
    description: 'Promienny, sprężysty ton z rozświetlonym pasmem wyższych alikwotów.',
    sampleUtterance: 'Ale wspaniale! Czuję kosmiczną lekkość w każdym włóknie mojego futra!'
  },
  tender: {
    id: 'tender',
    label: 'Czuły',
    shortLabel: 'CZUŁY',
    accentHex: '#f472b6',
    pitchDelta: -0.05,
    rateDelta: -0.09,
    volumeDelta: -0.04,
    pauseScale: 1.26,
    formantShiftHz: -165,
    shimmerBoost: 0.91,
    bedQBoost: 0.48,
    pitchSpanScale: 0.94,
    description: 'Miękkie, ciepłe brzmienie i wydłużone oddechy budujące bliskość.',
    sampleUtterance: 'Dziękuję, że tu ze mną jesteś. Słyszę Twój głos spokojnie i bardzo blisko.'
  },
  alert: {
    id: 'alert',
    label: 'Czujny',
    shortLabel: 'CZUJNY',
    accentHex: '#f59e0b',
    pitchDelta: 0.05,
    rateDelta: 0.12,
    volumeDelta: 0.04,
    pauseScale: 0.72,
    formantShiftHz: 330,
    shimmerBoost: 1.11,
    bedQBoost: 1.12,
    pitchSpanScale: 1.08,
    description: 'Wyostrzona artykulacja, precyzyjne tempo i podniesiona ostrość filtra.',
    sampleUtterance: 'Uwaga: analizuję sygnały w enklawie Znak i synchronizuję priorytety bezpieczeństwa.'
  },
  calm: {
    id: 'calm',
    label: 'Spokojny',
    shortLabel: 'SPOKÓJ',
    accentHex: '#60a5fa',
    pitchDelta: -0.10,
    rateDelta: -0.12,
    volumeDelta: -0.05,
    pauseScale: 1.32,
    formantShiftHz: -220,
    shimmerBoost: 0.86,
    bedQBoost: 0.25,
    pitchSpanScale: 0.82,
    description: 'Równy, wyciszony tembr o łagodnym opadaniu i stabilnej kadencji.',
    sampleUtterance: 'Wszystko płynie harmonijnie i stabilnie. Oddycham miarowo w przestrzeni studio.'
  },
  reflective: {
    id: 'reflective',
    label: 'Zaduma',
    shortLabel: 'ZADUMA',
    accentHex: '#a78bfa',
    pitchDelta: -0.12,
    rateDelta: -0.14,
    volumeDelta: -0.03,
    pauseScale: 1.44,
    formantShiftHz: -260,
    shimmerBoost: 0.96,
    bedQBoost: 0.84,
    pitchSpanScale: 1.05,
    description: 'Głębsza, medytacyjna modulacja dla filozoficznych i złożonych powiązań mapy.',
    sampleUtterance: 'Zastanawiam się nad powiązaniami między pamięcią naszych rozmów a strukturą uniwersum...'
  }
};

const NEURO_MODEL_STORAGE_KEY = 'ekotone_neuro_voice_model_v1';
const VOICE_EMOTION_STORAGE_KEY = 'ekotone_voice_emotion_mod_v1';

const DEFAULT_NEURO_WEIGHTS = {
  warmth: 0.68,     // Ciepło emocjonalne i miękkość barwy
  energy: 0.54,     // Dynamika, ekscytacja i ekspresja
  cadence: 0.58,    // Płynność frazowania i rytm pauz
  curiosity: 0.62,  // Wznosząca intonacja pytająca i melodyjność
  resonance: 0.60   // Głębia harmoniczna bio-rezonansu Web Audio
};

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export const SPATIAL_TRACKING_MODES = ['hybrid', 'active', 'centroid', 'clause'];

/**
 * Oblicza znormalizowane współrzędne pola stereo 3D (pan, elewacja, głębia Z, azymut, filtracja tylna)
 * na podstawie położenia węzła myśli względem głowy istoty 3D Ekotone.
 */
export function computeSpatialVoiceCoordinates({
  nodeX = 0,
  nodeY = 0,
  headX = 0,
  headY = 0,
  radiusScale = 240,
  depthZ = -0.85,
  panOverride = null,
  elevationOverride = null,
  spatialAudioEnabled = true
} = {}) {
  if (!spatialAudioEnabled) {
    return {
      pan: 0,
      elevation: 0,
      distance: 1.0,
      azimuthDeg: 0,
      x: 0,
      y: 0,
      z: -1.0,
      rearOcclusionHz: 18000
    };
  }

  const safeRadius = Math.max(64, Number(radiusScale) || 240);
  const dxNorm = panOverride !== null && Number.isFinite(Number(panOverride))
    ? clamp(Number(panOverride), -1.25, 1.25)
    : clamp(((Number(nodeX) || 0) - (Number(headX) || 0)) / safeRadius, -1.6, 1.6);

  // Ekranowe Y rośnie w dół, więc dodatnia elewacja odpowiada węzłom powyżej głowy
  const dyNorm = elevationOverride !== null && Number.isFinite(Number(elevationOverride))
    ? clamp(Number(elevationOverride), -1.0, 1.0)
    : clamp(((Number(headY) || 0) - (Number(nodeY) || 0)) / (safeRadius * 0.88), -1.0, 1.0);

  const pan = clamp(dxNorm * 0.82, -1.0, 1.0);
  const elevation = clamp(dyNorm, -1.0, 1.0);
  const z = clamp(Number.isFinite(Number(depthZ)) ? Number(depthZ) : -0.85, -1.45, 1.45);

  const x = pan * 2.2;
  const y = elevation * 1.45;
  const distance = clamp(Math.hypot(x * 0.55, y * 0.45, z), 0.35, 2.6);
  const azimuthRad = Math.atan2(pan, Math.max(0.28, -z));
  const azimuthDeg = Math.round(clamp(azimuthRad * (180 / Math.PI), -90, 90));

  // Subtelne przyciemnienie pasma (HRTF rear-head shading), gdy węzeł przechodzi za płaszczyznę głowy (z > 0)
  const rearBlend = clamp((z + 0.1) / 1.4, 0, 1);
  const rearOcclusionHz = Math.round(18000 - rearBlend * 12400 + Math.max(0, elevation) * 1400);

  return {
    pan,
    elevation,
    distance,
    azimuthDeg,
    x,
    y,
    z,
    rearOcclusionHz: clamp(rearOcclusionHz, 3200, 19000)
  };
}

function tokenizeGraphConcepts(str = '') {
  const stop = new Set([
    'jest', 'byl', 'byla', 'bylo', 'oraz', 'albo', 'jako', 'przez', 'mnie', 'moje',
    'twoj', 'twoja', 'moze', 'gdzie', 'kiedy', 'ktory', 'ktora', 'ktore', 'wiec',
    'czym', 'tego', 'takze', 'tylko', 'bardzo', 'tutaj', 'teraz', 'ekotone', 'dialog',
    'interakcja', 'wspomnienie', 'ogolna', 'decyzja', 'priorytet', 'instrukcji'
  ]);
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 4 && !stop.has(w))
    .slice(0, 18);
}

const AXIS_SEMANTIC_SEEDS = {
  empathyBond: ['empati', 'wiez', 'ciepl', 'przyjac', 'milosc', 'emocj', 'glask', 'czul', 'serce', 'blisk', 'wdziecz', 'relacj'],
  knowledgeDepth: ['wiedza', 'encykloped', 'nauk', 'kosmos', 'fizyk', 'kwant', 'rezonans', 'filozof', 'slownik', 'pojec', 'definicj', 'badan', 'swiadom'],
  playfulVitality: ['salto', 'zabaw', 'boop', 'akrobac', 'witaln', 'taniec', 'radosc', 'skok', 'futr', 'kosmicz', 'ekspres'],
  proactiveInitiative: ['inicjatyw', 'agent', 'workflow', 'pytan', 'eksplorac', 'odkryw', 'plan', 'cel', 'projekt', 'tworz'],
  concisePrecision: ['precyz', 'zwiezl', 'krotk', 'logik', 'komend', 'sterowan', 'przerw', 'konkret', 'spojn', 'system'],
  securityVigilance: ['bezpiecz', 'znak', 'hmac', 'skarbiec', 'klucz', 'integraln', 'prywatn', 'ochrona', 'haslo', 'krypto']
};

/**
 * Buduje model grafowy Mapy Świadomości (Doświadczenia ↔ Fakty/Encyklopedia ↔ Priorytety)
 * oraz oblicza natężenie relacji sterujące modułem Emocjonalnego Rezonansu głosu.
 */
export function buildConsciousnessGraphModel({
  experiences = [],
  semanticFacts = [],
  encyclopedia = [],
  dictionary = [],
  rankedPriorities = [],
  maxExperiences = 12,
  maxFacts = 14
} = {}) {
  const nodes = [];
  const edges = [];

  const prioList = (rankedPriorities && rankedPriorities.length > 0)
    ? rankedPriorities
    : SYSTEM_PRIORITY_AXES.map((ax, idx) => ({
        ...ax,
        weight: ax.defaultWeight,
        rank: idx + 1,
        tier: idx < 2 ? 'DOMINUJĄCY' : 'AKTYWNY',
        locked: false,
        lastDelta: 0
      }));

  // 1. Węzły Priorytetów Instrukcji Systemowej (rdzeń decyzyjny)
  for (const ax of prioList) {
    nodes.push({
      id: `prio:${ax.key}`,
      kind: 'priority',
      axisKey: ax.key,
      label: ax.shortLabel || ax.label,
      fullTitle: ax.label,
      subtitle: `${ax.tier} · ${Math.round(ax.weight)}%`,
      description: ax.weight >= 65 ? ax.directiveHigh : ax.directiveBalanced,
      weight: clamp(Number(ax.weight) || 50, 10, 99),
      normStrength: clamp((Number(ax.weight) || 50) / 100, 0.1, 1.0),
      tier: ax.tier,
      locked: Boolean(ax.locked),
      lastDelta: Number(ax.lastDelta || 0),
      tokens: AXIS_SEMANTIC_SEEDS[ax.key] || [],
      degree: 0,
      resonanceScore: 0
    });
  }

  // 2. Węzły Wiedzy (Fakty semantyczne + Encyklopedia PL + Słownik PL)
  const factCandidates = [];
  for (const f of semanticFacts || []) {
    if (!f || !f.fact) continue;
    const text = `${f.category || ''} ${f.fact} ${(f.keywords || []).join(' ')}`;
    factCandidates.push({
      id: `fact:sem_${f.id || Math.abs(String(f.fact).split('').reduce((a, c) => ((a * 31 + c.charCodeAt(0)) | 0), 7))}`,
      kind: 'fact',
      subKind: 'semantic_fact',
      label: String(f.fact).slice(0, 32) + (String(f.fact).length > 32 ? '…' : ''),
      fullTitle: f.category || 'Fakt Semantyczny',
      subtitle: 'Pamięć Semantyczna',
      description: f.fact,
      source: f.source || 'semantic',
      weight: 86,
      normStrength: 0.86,
      tokens: tokenizeGraphConcepts(text),
      rawText: text.toLowerCase(),
      degree: 0,
      resonanceScore: 0
    });
  }
  for (const e of encyclopedia || []) {
    if (!e || !e.title) continue;
    const text = `${e.title} ${e.category || ''} ${e.summary || ''} ${(e.keywords || []).join(' ')}`;
    factCandidates.push({
      id: `fact:enc_${e.slug || e.title}`,
      kind: 'fact',
      subKind: 'encyclopedia',
      label: String(e.title).slice(0, 28),
      fullTitle: e.title,
      subtitle: e.category || 'Encyklopedia PL',
      description: e.summary || '',
      source: e.source || 'encyclopedia',
      weight: 74,
      normStrength: 0.74,
      tokens: tokenizeGraphConcepts(text),
      rawText: text.toLowerCase(),
      degree: 0,
      resonanceScore: 0
    });
  }
  for (const d of (dictionary || []).slice(0, 6)) {
    if (!d || !d.term) continue;
    const text = `${d.term} ${d.definition || ''} ${(d.synonyms || []).join(' ')}`;
    factCandidates.push({
      id: `fact:lex_${d.term}`,
      kind: 'fact',
      subKind: 'dictionary',
      label: `„${d.term}”`,
      fullTitle: `${d.term} (${d.partOfSpeech || 'pojęcie'})`,
      subtitle: d.domain || 'Słownik PL',
      description: `${d.definition || ''}${d.synonyms?.length ? ` · Synonimy: ${d.synonyms.slice(0, 4).join(', ')}` : ''}`,
      source: d.source || 'dictionary',
      weight: 66,
      normStrength: 0.66,
      tokens: tokenizeGraphConcepts(text),
      rawText: text.toLowerCase(),
      degree: 0,
      resonanceScore: 0
    });
  }

  // Wybierz najbardziej reprezentatywne fakty (najpierw fakty twórcy + encyklopedia)
  const selectedFacts = factCandidates.slice(0, maxFacts);
  for (const fn of selectedFacts) {
    nodes.push(fn);
  }

  // 3. Węzły Doświadczeń (z IndexedDB / pamięci sesyjnej)
  const sortedExp = [...(experiences || [])]
    .sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      const salDiff = (Number(b.salienceScore) || 0.5) - (Number(a.salienceScore) || 0.5);
      if (Math.abs(salDiff) > 0.18) return salDiff;
      return (b.timestamp || 0) - (a.timestamp || 0);
    })
    .slice(0, maxExperiences);

  for (let i = 0; i < sortedExp.length; i++) {
    const exp = sortedExp[i];
    if (!exp) continue;
    const text = `${exp.triggerType || ''} ${exp.domain || ''} ${exp.triggerText || ''} ${exp.decisionSummary || ''} ${exp.rationale || ''}`;
    const salience = clamp(Number(exp.salienceScore) || 0.65, 0.25, 1.0);
    nodes.push({
      id: `exp:${exp.id ?? `idx_${i}`}`,
      rawId: exp.id,
      kind: 'experience',
      triggerType: exp.triggerType || 'dialog',
      category: exp.category || 'dialog',
      label: (exp.triggerText || exp.domain || exp.triggerType || 'Doświadczenie').slice(0, 26),
      fullTitle: `${String(exp.triggerType || 'dialog').toUpperCase()} · ${exp.domain || 'Ogólna'}`,
      subtitle: exp.pinned ? 'Przypięte doświadczenie' : (exp.condensed ? 'Skondensowane' : (exp.domain || 'Doświadczenie')),
      description: `${exp.decisionSummary || ''}${exp.rationale ? ` (${exp.rationale})` : ''}`,
      triggerText: exp.triggerText || '',
      salienceScore: salience,
      pinned: Boolean(exp.pinned),
      priorityDeltas: exp.priorityDeltas || {},
      timestamp: exp.timestamp || Date.now(),
      weight: Math.round(salience * 100),
      normStrength: clamp(salience * (exp.pinned ? 1.18 : 1.0), 0.25, 1.0),
      tokens: tokenizeGraphConcepts(text),
      rawText: text.toLowerCase(),
      degree: 0,
      resonanceScore: 0
    });
  }

  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const expNodes = nodes.filter(n => n.kind === 'experience');
  const factNodes = nodes.filter(n => n.kind === 'fact');
  const prioNodes = nodes.filter(n => n.kind === 'priority');

  const countPrefixMatches = (tokensA, rawB, seedList = []) => {
    let hits = 0;
    const matched = [];
    for (const seed of seedList) {
      if (rawB && rawB.includes(seed)) {
        hits += 1;
        matched.push(seed);
      }
    }
    for (const tk of tokensA || []) {
      const stem = tk.slice(0, 5);
      if (rawB && rawB.includes(stem)) {
        hits += 1;
        if (!matched.includes(tk)) matched.push(tk);
      }
    }
    return { hits, matched: matched.slice(0, 4) };
  };

  // Krawędzie A: Doświadczenie ↔ Priorytet (siła z delt priorytetów i istotności)
  for (const expNode of expNodes) {
    const deltas = expNode.priorityDeltas || {};
    let linkedCountForExp = 0;
    const expPrioPairs = prioNodes.map(prioNode => {
      const deltaVal = Number(deltas[prioNode.axisKey] || 0);
      const semantic = countPrefixMatches(expNode.tokens, expNode.rawText, prioNode.tokens);
      const rawWeight =
        Math.min(0.65, Math.abs(deltaVal) * 0.26) +
        Math.min(0.28, semantic.hits * 0.09) +
        (expNode.pinned ? 0.12 : 0) +
        prioNode.normStrength * 0.08;
      return {
        prioNode,
        deltaVal,
        matched: semantic.matched,
        weight: parseFloat(clamp(rawWeight, 0, 1).toFixed(3))
      };
    }).sort((a, b) => b.weight - a.weight);

    for (const pair of expPrioPairs) {
      if (pair.weight >= 0.24 || (linkedCountForExp === 0 && pair.weight >= 0.14)) {
        linkedCountForExp += 1;
        edges.push({
          id: `${expNode.id}__${pair.prioNode.id}`,
          source: expNode.id,
          target: pair.prioNode.id,
          kind: 'exp-prio',
          weight: pair.weight,
          delta: pair.deltaVal,
          reason: pair.deltaVal
            ? `Zmiana priorytetu ${pair.deltaVal > 0 ? '+' : ''}${pair.deltaVal.toFixed(1)}%`
            : 'Rezonans tematyczny decyzji',
          sharedTokens: pair.matched
        });
        if (linkedCountForExp >= 2) break;
      }
    }
  }

  // Krawędzie B: Doświadczenie ↔ Fakt / Encyklopedia
  for (const expNode of expNodes) {
    const factMatches = [];
    for (const factNode of factNodes) {
      let overlap = 0;
      const shared = [];
      for (const tk of expNode.tokens) {
        const stem = tk.slice(0, 5);
        if (factNode.rawText.includes(stem)) {
          overlap += tk.length >= 6 ? 1.4 : 1.0;
          if (!shared.includes(tk)) shared.push(tk);
        }
      }
      // Bonus za fakt semantyczny lub spójną domenę
      if (factNode.subKind === 'semantic_fact' && expNode.category === 'dialog') {
        overlap += 0.55;
      }
      if (overlap >= 0.9) {
        const w = parseFloat(clamp(0.24 + overlap * 0.18 + (expNode.pinned ? 0.12 : 0), 0.22, 0.98).toFixed(3));
        factMatches.push({ factNode, w, shared: shared.slice(0, 4) });
      }
    }
    factMatches.sort((a, b) => b.w - a.w);
    for (const m of factMatches.slice(0, 3)) {
      edges.push({
        id: `${expNode.id}__${m.factNode.id}`,
        source: expNode.id,
        target: m.factNode.id,
        kind: 'exp-fact',
        weight: m.w,
        reason: m.shared.length > 0 ? `Wspólne pojęcia: ${m.shared.join(', ')}` : 'Powiązanie kontekstowe dialogu',
        sharedTokens: m.shared
      });
    }
  }

  // Krawędzie C: Fakt / Encyklopedia ↔ Priorytet Systemowy
  for (const factNode of factNodes) {
    const scored = prioNodes.map(prioNode => {
      const m = countPrefixMatches(factNode.tokens, factNode.rawText, prioNode.tokens);
      let baseW = m.hits * 0.21;
      if (factNode.subKind === 'semantic_fact' && prioNode.axisKey === 'empathyBond') baseW += 0.22;
      if (factNode.subKind === 'encyclopedia' && prioNode.axisKey === 'knowledgeDepth') baseW += 0.24;
      if (factNode.subKind === 'dictionary' && prioNode.axisKey === 'concisePrecision') baseW += 0.18;
      const w = parseFloat(clamp(baseW + prioNode.normStrength * 0.12, 0, 0.96).toFixed(3));
      return { prioNode, w, matched: m.matched };
    }).sort((a, b) => b.w - a.w);

    for (const item of scored.slice(0, 2)) {
      if (item.w >= 0.28) {
        edges.push({
          id: `${factNode.id}__${item.prioNode.id}`,
          source: factNode.id,
          target: item.prioNode.id,
          kind: 'fact-prio',
          weight: item.w,
          reason: item.matched.length > 0 ? `Korelacja pojęć: ${item.matched.join(', ')}` : 'Korelacja warstwy wiedzy i promptu',
          sharedTokens: item.matched
        });
      }
    }
  }

  // Zaktualizuj stopnie węzłów (degree) i sumaryczny rezonans każdego węzła
  for (const edge of edges) {
    const sNode = nodeMap.get(edge.source);
    const tNode = nodeMap.get(edge.target);
    if (sNode) {
      sNode.degree += 1;
      sNode.resonanceScore += edge.weight;
    }
    if (tNode) {
      tNode.degree += 1;
      tNode.resonanceScore += edge.weight;
    }
  }

  // Policz trójwarstwowe mostki (Experience ↔ Fact ↔ Priority) oraz globalne natężenie relacji
  const expToFactAdj = new Map();
  const factToPrioAdj = new Map();
  const expToPrioAdj = new Map();

  for (const e of edges) {
    if (e.kind === 'exp-fact') {
      if (!expToFactAdj.has(e.source)) expToFactAdj.set(e.source, new Set());
      expToFactAdj.get(e.source).add(e.target);
    } else if (e.kind === 'fact-prio') {
      if (!factToPrioAdj.has(e.source)) factToPrioAdj.set(e.source, new Set());
      factToPrioAdj.get(e.source).add(e.target);
    } else if (e.kind === 'exp-prio') {
      if (!expToPrioAdj.has(e.source)) expToPrioAdj.set(e.source, new Set());
      expToPrioAdj.get(e.source).add(e.target);
    }
  }

  let crossLayerBridgeCount = 0;
  for (const [expId, fSet] of expToFactAdj.entries()) {
    const pSetExp = expToPrioAdj.get(expId);
    for (const fId of fSet) {
      const pSetFact = factToPrioAdj.get(fId);
      if (!pSetFact) continue;
      for (const pId of pSetFact) {
        if (!pSetExp || pSetExp.has(pId)) {
          crossLayerBridgeCount += 1;
        }
      }
    }
  }

  const totalWeight = edges.reduce((acc, e) => acc + e.weight, 0);
  const avgWeight = edges.length > 0 ? totalWeight / edges.length : 0;
  const peakEdgeWeight = edges.length > 0 ? Math.max(...edges.map(e => e.weight)) : 0;
  const densityFactor = Math.min(1.0, edges.length / Math.max(8, nodes.length * 1.35));
  const bridgeFactor = Math.min(1.0, crossLayerBridgeCount / 10);

  const relationIntensity = parseFloat(clamp(
    avgWeight * 0.44 +
    peakEdgeWeight * 0.24 +
    densityFactor * 0.20 +
    bridgeFactor * 0.12,
    0.08,
    1.0
  ).toFixed(3));

  const sortedPriosByRes = [...prioNodes].sort((a, b) => (b.resonanceScore + b.normStrength) - (a.resonanceScore + a.normStrength));
  const dominantClusterPrio = sortedPriosByRes[0] || prioNodes[0];
  const dominantAxisKey = dominantClusterPrio?.axisKey || 'empathyBond';

  // Kalkulacja automatycznego Emocjonalnego Rezonansu głosu z mapy powiązań
  const intensityCentered = relationIntensity - 0.35; // >0 oznacza silną sieć powiązań
  let harmonicMode = 'Spokojna Koherencja Mapy';
  let pitchResonanceOffset = intensityCentered * 0.14;
  let rateResonanceOffset = intensityCentered * 0.05;
  let formantResonanceHz = Math.round(intensityCentered * 260);

  if (dominantAxisKey === 'knowledgeDepth' || dominantAxisKey === 'proactiveInitiative') {
    harmonicMode = 'Krystaliczny Rezonans Poznawczy';
    pitchResonanceOffset = relationIntensity * 0.14;
    rateResonanceOffset = relationIntensity * 0.06;
    formantResonanceHz = Math.round(110 + relationIntensity * 310);
  } else if (dominantAxisKey === 'empathyBond') {
    harmonicMode = 'Ciepła Harmonia Więzi';
    pitchResonanceOffset = (relationIntensity >= 0.6 ? 0.05 : -0.03) * relationIntensity;
    rateResonanceOffset = -0.05 * relationIntensity;
    formantResonanceHz = Math.round(-120 + relationIntensity * 140);
  } else if (dominantAxisKey === 'playfulVitality') {
    harmonicMode = 'Iskrzący Rezonans Kinetyczny';
    pitchResonanceOffset = relationIntensity * 0.16;
    rateResonanceOffset = relationIntensity * 0.09;
    formantResonanceHz = Math.round(140 + relationIntensity * 290);
  } else if (dominantAxisKey === 'securityVigilance' || dominantAxisKey === 'concisePrecision') {
    harmonicMode = 'Czujna Synteza Strukturalna';
    pitchResonanceOffset = -0.03 + relationIntensity * 0.06;
    rateResonanceOffset = 0.07 * relationIntensity;
    formantResonanceHz = Math.round(90 + relationIntensity * 220);
  }

  return {
    nodes,
    edges,
    stats: {
      nodeCount: nodes.length,
      experienceCount: expNodes.length,
      factCount: factNodes.length,
      priorityCount: prioNodes.length,
      edgeCount: edges.length,
      crossLayerBridgeCount,
      relationIntensity,
      relationIntensityPct: Math.round(relationIntensity * 100),
      avgEdgeWeight: parseFloat(avgWeight.toFixed(3)),
      peakEdgeWeight: parseFloat(peakEdgeWeight.toFixed(3)),
      dominantAxisKey,
      dominantClusterLabel: dominantClusterPrio?.fullTitle || 'Więź i Empatia',
      harmonicMode,
      pitchResonanceOffset: parseFloat(clamp(pitchResonanceOffset, -0.18, 0.22).toFixed(3)),
      rateResonanceOffset: parseFloat(clamp(rateResonanceOffset, -0.14, 0.16).toFixed(3)),
      formantResonanceHz,
      shimmerMultiplier: parseFloat((0.92 + relationIntensity * 0.34).toFixed(2)),
      bedQBoost: parseFloat((relationIntensity * 1.25).toFixed(2))
    }
  };
}

export const PHONETIC_RANKS = [
  { id: 'spark', minPoints: 0, title: 'Iskra Sylabiczna', code: 'LVL 01' },
  { id: 'weaver', minPoints: 60, title: 'Tkacz Intonacji', code: 'LVL 02' },
  { id: 'harmonic', minPoints: 160, title: 'Harmonik Kwantowy', code: 'LVL 03' },
  { id: 'archivist', minPoints: 340, title: 'Archiwista Rezonansu', code: 'LVL 04' },
  { id: 'cosmic', minPoints: 620, title: 'Głos Kosmiczny', code: 'LVL 05' },
  { id: 'master', minPoints: 1000, title: 'Mistrz Spektrum', code: 'LVL 06' }
];

export function getPhoneticRank(points = 0) {
  const pts = Math.max(0, Math.round(Number(points) || 0));
  let rankIdx = 0;
  for (let i = 0; i < PHONETIC_RANKS.length; i++) {
    if (pts >= PHONETIC_RANKS[i].minPoints) rankIdx = i;
  }
  const rank = PHONETIC_RANKS[rankIdx];
  const nextRank = PHONETIC_RANKS[rankIdx + 1] || null;
  let progressPct = 100;
  if (nextRank) {
    const span = Math.max(1, nextRank.minPoints - rank.minPoints);
    progressPct = Math.round(clamp(((pts - rank.minPoints) / span) * 100, 0, 100));
  }
  return { rank, nextRank, progressPct, points: pts };
}

const EVOLUTION_STOPWORDS = new Set([
  'jest', 'jestem', 'jesteś', 'będzie', 'może', 'bardzo', 'tylko', 'przez', 'które', 'który',
  'która', 'jakie', 'jaki', 'gdzie', 'kiedy', 'czemu', 'dlaczego', 'tutaj', 'teraz', 'zawsze',
  'proszę', 'chciałbym', 'chcę', 'powiedz', 'opowiedz', 'ekotone', 'twoim', 'twoja', 'twoje',
  'moim', 'moja', 'moje', 'sobie', 'siebie', 'wszystko', 'nieco', 'trochę', 'jeszcze', 'nigdy'
]);

function computeWeightsSpectrumMetrics(w, basePitch = 1.25, baseRate = 1.02) {
  const pitch = parseFloat(clamp(
    basePitch + ((w.curiosity - 0.5) * 0.18 + (w.energy - 0.5) * 0.12 - (w.warmth - 0.5) * 0.06),
    0.52,
    1.98
  ).toFixed(2));
  const rate = parseFloat(clamp(
    baseRate + ((w.energy - 0.5) * 0.16 + (w.cadence - 0.5) * 0.10 - (w.warmth - 0.5) * 0.07),
    0.55,
    1.85
  ).toFixed(2));
  const formantHz = Math.round(clamp(720 + w.curiosity * 680 + w.energy * 520 + w.resonance * 180, 460, 3600));
  return { pitch, rate, formantHz };
}

/**
 * NeuroVoiceModel — Architektura adaptacyjnego uczenia intonacji Ekotone.
 * Zamiast statycznego odczytu TTS utrzymuje ukryty wektor stanu prosodycznego,
 * nalicza Punkty Fonetyczne oraz rejestruje adaptacje intonacji do nowych pojęć.
 */
export class NeuroVoiceModel {
  constructor() {
    this.enabled = true;
    this.plasticityRate = 0.16;       // Szybkość uczenia (alpha)
    this.modulationDepth = 1.0;       // Siła wpływu wektora na końcową syntezę (0.0 - 1.5)
    this.weights = { ...DEFAULT_NEURO_WEIGHTS };
    this.priorWeights = { ...DEFAULT_NEURO_WEIGHTS };
    this.generationEpoch = 0;
    this.totalInteractionsLearned = 0;
    this.lastTriggerReason = 'Stan początkowy (Kalibracja Genetyczna)';
    this.adaptationHistory = [];
    this.interactionTimestamps = [];
    this.phoneticPoints = 0;
    this.phoneticBreakdown = {
      articulation: 0,
      harmony: 0,
      curiosity: 0,
      lexicalResonance: 0
    };
    this.knownConcepts = [];
    this.conceptAdaptations = [];
    this.listeners = new Set();

    this.loadState();
  }

  loadState() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(NEURO_MODEL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
        if (typeof parsed.plasticityRate === 'number') this.plasticityRate = clamp(parsed.plasticityRate, 0.04, 0.45);
        if (typeof parsed.modulationDepth === 'number') this.modulationDepth = clamp(parsed.modulationDepth, 0.0, 1.5);
        if (parsed.weights) {
          for (const key of Object.keys(DEFAULT_NEURO_WEIGHTS)) {
            if (typeof parsed.weights[key] === 'number') {
              this.weights[key] = clamp(parsed.weights[key], 0.05, 0.98);
            }
          }
        }
        if (typeof parsed.generationEpoch === 'number') this.generationEpoch = parsed.generationEpoch;
        if (typeof parsed.totalInteractionsLearned === 'number') this.totalInteractionsLearned = parsed.totalInteractionsLearned;
        if (typeof parsed.lastTriggerReason === 'string') this.lastTriggerReason = parsed.lastTriggerReason;
        if (Array.isArray(parsed.adaptationHistory)) this.adaptationHistory = parsed.adaptationHistory.slice(-32);
        if (typeof parsed.phoneticPoints === 'number') this.phoneticPoints = Math.max(0, Math.round(parsed.phoneticPoints));
        if (parsed.phoneticBreakdown && typeof parsed.phoneticBreakdown === 'object') {
          this.phoneticBreakdown = {
            articulation: Math.max(0, Math.round(Number(parsed.phoneticBreakdown.articulation) || 0)),
            harmony: Math.max(0, Math.round(Number(parsed.phoneticBreakdown.harmony) || 0)),
            curiosity: Math.max(0, Math.round(Number(parsed.phoneticBreakdown.curiosity) || 0)),
            lexicalResonance: Math.max(0, Math.round(Number(parsed.phoneticBreakdown.lexicalResonance) || 0))
          };
        }
        if (Array.isArray(parsed.knownConcepts)) {
          this.knownConcepts = parsed.knownConcepts.map(c => String(c)).slice(-160);
        }
        if (Array.isArray(parsed.conceptAdaptations)) {
          this.conceptAdaptations = parsed.conceptAdaptations.slice(-80);
        }
        if (Array.isArray(parsed.interactionTimestamps)) {
          const cutoff = Date.now() - 180000;
          this.interactionTimestamps = parsed.interactionTimestamps
            .filter(item => item && typeof item.t === 'number' && item.t >= cutoff)
            .slice(-120);
        }
      }
    } catch {}
  }

  saveState() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(NEURO_MODEL_STORAGE_KEY, JSON.stringify({
        enabled: this.enabled,
        plasticityRate: this.plasticityRate,
        modulationDepth: this.modulationDepth,
        weights: this.weights,
        generationEpoch: this.generationEpoch,
        totalInteractionsLearned: this.totalInteractionsLearned,
        lastTriggerReason: this.lastTriggerReason,
        adaptationHistory: this.adaptationHistory.slice(-32),
        phoneticPoints: this.phoneticPoints,
        phoneticBreakdown: this.phoneticBreakdown,
        knownConcepts: this.knownConcepts.slice(-160),
        conceptAdaptations: this.conceptAdaptations.slice(-80),
        interactionTimestamps: this.interactionTimestamps.slice(-120)
      }));
    } catch {}
  }

  extractNewConcepts(text = '', extraConcepts = []) {
    const knownSet = new Set(this.knownConcepts.map(c => c.toLowerCase()));
    const candidates = [];

    for (const rawExtra of (extraConcepts || [])) {
      const cleaned = String(rawExtra || '').trim();
      if (cleaned.length >= 3) {
        candidates.push({ label: cleaned, key: cleaned.toLowerCase(), isKnowledge: true });
      }
    }

    const words = String(text || '')
      .replace(/[^a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ0-9\s-]/g, ' ')
      .split(/\s+/)
      .map(w => w.trim())
      .filter(w => w.length >= 5 && !EVOLUTION_STOPWORDS.has(w.toLowerCase()));

    for (const w of words) {
      const key = w.toLowerCase();
      if (!candidates.some(c => c.key === key)) {
        const label = w.charAt(0).toUpperCase() + w.slice(1);
        candidates.push({ label, key, isKnowledge: false });
      }
    }

    const brandNew = candidates.filter(c => !knownSet.has(c.key));
    return {
      newConcepts: brandNew.slice(0, 4),
      allConcepts: candidates.slice(0, 4)
    };
  }

  /**
   * Ekstrakcja cech prosodycznych i semantycznych z interakcji użytkownika
   */
  extractInteractionDeltas({ type = 'dialog', text = '', feedback = null, intensity = 1.0 }) {
    const deltas = { warmth: 0, energy: 0, cadence: 0, curiosity: 0, resonance: 0 };
    let reason = 'Interakcja użytkownika';
    const lower = String(text || '').toLowerCase();

    // 1. Jawny trening od użytkownika
    if (feedback) {
      switch (feedback) {
        case 'warmer':
          deltas.warmth += 0.25;
          deltas.resonance += 0.18;
          deltas.energy -= 0.08;
          reason = 'Trening: Więcej ciepła i łagodności';
          break;
        case 'livelier':
          deltas.energy += 0.28;
          deltas.cadence += 0.18;
          deltas.curiosity += 0.15;
          reason = 'Trening: Bardziej żywy i dynamiczny ton';
          break;
        case 'calmer':
          deltas.energy -= 0.25;
          deltas.cadence -= 0.18;
          deltas.warmth += 0.15;
          deltas.resonance += 0.12;
          reason = 'Trening: Spokojniejszy, medytacyjny rytm';
          break;
        case 'curious':
          deltas.curiosity += 0.30;
          deltas.cadence += 0.10;
          reason = 'Trening: Wyższa melodyjność i ciekawość';
          break;
        case 'positive':
          // Wzmocnienie bieżącego stylu (Hebbian reinforcement)
          deltas.warmth += (this.weights.warmth - 0.5) * 0.15 + 0.06;
          deltas.resonance += 0.08;
          reason = 'Pozytywne wzmocnienie obecnej intonacji';
          break;
      }
      return { deltas, reason };
    }

    // 2. Zdarzenia fizyczne / dotykowe / przerwania
    if (type === 'petting') {
      deltas.warmth += 0.09 * intensity;
      deltas.resonance += 0.10 * intensity;
      deltas.energy -= 0.04 * intensity;
      reason = 'Rezonans głaskania futra';
      return { deltas, reason };
    }
    if (type === 'boop') {
      deltas.curiosity += 0.12;
      deltas.energy += 0.10;
      deltas.warmth += 0.05;
      reason = 'Radosny odruch po dotknięciu noska';
      return { deltas, reason };
    }
    if (type === 'salto') {
      deltas.energy += 0.16;
      deltas.cadence += 0.10;
      deltas.curiosity += 0.08;
      reason = 'Ekscytacja po akrobacji 360°';
      return { deltas, reason };
    }
    if (type === 'interrupt') {
      // Użytkownik przerwał wypowiedź -> przyspiesz lekko tempo, zmniejsz rozwlekłość
      deltas.cadence += 0.08;
      deltas.energy -= 0.06;
      reason = 'Korekta tempa po przerwaniu wypowiedzi';
      return { deltas, reason };
    }

    // 3. Analiza tekstu dialogowego (sentyment, interpunkcja, słownictwo dyskursu, długość)
    const hasQuestion = lower.includes('?') || /\b(jak|dlaczego|czemu|kiedy|co|gdzie|kto|czy|wyjaśnij|wyjasnij)\b/.test(lower);
    const hasExclaim = lower.includes('!');
    const hasPause = lower.includes('...') || lower.includes('—') || lower.includes(';');
    const isWarm = /(kocham|dziękuj|dziekuj|super|piękn|piekn|przytul|mił|mil|dobr|przyjaciel|świetn|swietn|ekstra|wdzięcz|wdziecz|ciepł|ciepl|blisk)/.test(lower);
    const isCalm = /(spokój|spokoj|cisz|śpij|spij|odpocznij|relaks|zen|noc|łagodn|lagodn|medyt|oddech|harmoni|łąk|lak)/.test(lower);
    const isEnergetic = /(salto|skacz|taniec|szybko|leć|lec|ogień|ogien|moc|turbo|wow|ekstra|rytm|muzyk|energia|gwiazd)/.test(lower);
    const isDeepDiscourse = /(wszechświat|wszechswiat|świadomoś|swiadomos|filozofi|opowiedz|rozwiń|rozwin|historia|dlaczego|wyobraź|wyobraz|kryptografi|przestrzeń|przestrzen|sens|marzeni)/.test(lower);

    if (hasQuestion) {
      deltas.curiosity += 0.14;
      reason = 'Analiza pytania: wzrost modulacji pytającej';
    }
    if (hasExclaim) {
      deltas.energy += 0.12;
      deltas.cadence += 0.08;
      reason = 'Ekspresyjny wykrzyknik w dialogu';
    }
    if (hasPause) {
      deltas.cadence -= 0.08;
      deltas.warmth += 0.08;
      reason = 'Refleksyjne zawieszenie głosu';
    }
    if (isWarm) {
      deltas.warmth += 0.16;
      deltas.resonance += 0.14;
      reason = 'Ciepły ładunek emocjonalny w rozmowie';
    }
    if (isCalm) {
      deltas.energy -= 0.16;
      deltas.cadence -= 0.12;
      deltas.warmth += 0.10;
      reason = 'Adaptacja do wyciszonego nastroju';
    }
    if (isEnergetic) {
      deltas.energy += 0.16;
      deltas.curiosity += 0.10;
      reason = 'Adaptacja do wysokiej dynamiki interakcji';
    }
    if (isDeepDiscourse) {
      deltas.resonance += 0.14;
      deltas.curiosity += 0.11;
      deltas.warmth += 0.06;
      reason = 'Głęboki dyskurs i poszerzone pasmo refleksji';
    }

    // Wkład długości wiadomości dla długich dialogów
    if (lower.length > 0 && lower.length < 18 && !isCalm) {
      deltas.cadence += 0.04;
    } else if (lower.length >= 90) {
      deltas.cadence -= 0.04;
      deltas.resonance += 0.08;
      deltas.curiosity += 0.05;
    }

    return { deltas, reason };
  }

  recordInteractionFrequency(weight = 1.0) {
    const now = Date.now();
    const cutoff = now - 120000;
    this.interactionTimestamps = this.interactionTimestamps.filter(item => item && item.t >= cutoff);
    this.interactionTimestamps.push({ t: now, w: clamp(Number(weight) || 1.0, 0.25, 2.5) });
    if (this.interactionTimestamps.length > 120) {
      this.interactionTimestamps.shift();
    }
  }

  /**
   * Wylicza poziom pewności siebie Neuro-Głosu [0..1] na podstawie częstotliwości
   * interakcji użytkownika w oknie czasowym oraz dojrzałości ewolucyjnej modelu.
   */
  getConfidenceMetrics(now = Date.now()) {
    const windowMs = 90000;
    const cutoff = now - windowMs;
    let weightedRate = 0;
    let recentCount = 0;

    for (let i = 0; i < this.interactionTimestamps.length; i++) {
      const item = this.interactionTimestamps[i];
      if (!item || item.t < cutoff) continue;
      recentCount += 1;
      const ageSec = Math.max(0, (now - item.t) / 1000);
      // Wykładniczy zanik z okresem połowicznego wygaszania ok. 28 s
      weightedRate += (item.w || 1.0) * Math.exp(-ageSec / 34.0);
    }

    const interactionsPerMin = parseFloat(((recentCount / (windowMs / 60000)) || 0).toFixed(1));
    const evolutionBase = Math.min(0.24, Math.log10(1 + this.totalInteractionsLearned) * 0.14);
    const freqContribution = 1.0 - Math.exp(-weightedRate * 0.24);
    const confidenceLevel = parseFloat(clamp(0.12 + evolutionBase + freqContribution * 0.68, 0.08, 1.0).toFixed(3));
    const pulseHz = parseFloat((0.65 + confidenceLevel * 2.75).toFixed(2));

    let stageLabel = 'Spokojny';
    if (confidenceLevel >= 0.84) stageLabel = 'Rezonans Pełny';
    else if (confidenceLevel >= 0.64) stageLabel = 'Wysoka Pewność';
    else if (confidenceLevel >= 0.44) stageLabel = 'Zaangażowany';
    else if (confidenceLevel >= 0.26) stageLabel = 'Uważny';

    return {
      confidenceLevel,
      confidencePct: Math.round(confidenceLevel * 100),
      interactionFrequencyPerMin: interactionsPerMin,
      pulseHz,
      recentInteractionCount: recentCount,
      stageLabel
    };
  }

  /**
   * Aktualizuje wagi neuronowe modelu Neuro-Głosu (wygładzona reguła Hebba + homeostaza)
   */
  learnFromInteraction(signal) {
    const typeWeights = {
      petting: 0.65,
      boop: 0.9,
      salto: 1.25,
      dialog: 1.2,
      feedback: 1.35,
      interrupt: 0.55
    };
    const freqWeight = (signal && typeWeights[signal.type]) || 1.0;
    this.recordInteractionFrequency(freqWeight * (signal?.intensity || 1.0));

    if (!this.enabled) {
      this.saveState();
      this.notify();
      return null;
    }

    const { deltas, reason } = this.extractInteractionDeltas(signal || {});
    const totalShift = Object.values(deltas).reduce((acc, v) => acc + Math.abs(v), 0);
    if (totalShift < 0.001) {
      this.saveState();
      this.notify();
      return null;
    }

    const alpha = this.plasticityRate;
    const decay = 0.025; // Delikatne dążenie ku homeostazie zapobiegające saturacji
    const prevWeights = { ...this.weights };

    const extraConcepts = [
      ...(Array.isArray(signal?.concepts) ? signal.concepts : []),
      ...(Array.isArray(signal?.matchedKnowledgeTitles) ? signal.matchedKnowledgeTitles : [])
    ];
    const { newConcepts, allConcepts } = this.extractNewConcepts(signal?.text || '', extraConcepts);

    // Bonus adaptacyjny za poznanie nowego pojęcia
    if (newConcepts.length > 0) {
      deltas.curiosity += 0.06 * newConcepts.length;
      deltas.resonance += 0.05 * newConcepts.length;
    }

    for (const key of Object.keys(this.weights)) {
      const pullToPrior = decay * (this.weights[key] - this.priorWeights[key]);
      const updated = this.weights[key] + alpha * deltas[key] - pullToPrior;
      this.weights[key] = parseFloat(clamp(updated, 0.05, 0.98).toFixed(4));
    }

    this.generationEpoch += 1;
    this.totalInteractionsLearned += 1;
    this.lastTriggerReason = reason;

    // Naliczanie Punktów Fonetycznych (PF) z rozbiciem na składowe głosu
    const typeBasePoints = {
      dialog: 14,
      feedback: 16,
      workflow: 12,
      salto: 9,
      boop: 7,
      petting: 4,
      interrupt: 6
    };
    const basePts = typeBasePoints[signal?.type] || 8;
    const conceptBonus = newConcepts.length * 11 + (signal?.matchedKnowledgeTitles?.length ? 8 : 0);
    const pointsEarned = Math.max(2, Math.round(basePts + conceptBonus + Math.min(10, totalShift * 14)));

    this.phoneticPoints += pointsEarned;
    this.phoneticBreakdown.articulation += Math.max(1, Math.round(pointsEarned * (0.28 + Math.abs(deltas.cadence) * 0.4)));
    this.phoneticBreakdown.harmony += Math.max(1, Math.round(pointsEarned * (0.25 + Math.abs(deltas.warmth + deltas.resonance) * 0.35)));
    this.phoneticBreakdown.curiosity += Math.max(1, Math.round(pointsEarned * (0.24 + Math.abs(deltas.curiosity) * 0.45)));
    this.phoneticBreakdown.lexicalResonance += Math.max(1, Math.round(newConcepts.length * 9 + (signal?.matchedKnowledgeTitles?.length ? 6 : 2)));

    for (const c of newConcepts) {
      if (!this.knownConcepts.some(existing => existing.toLowerCase() === c.key)) {
        this.knownConcepts.push(c.label);
      }
    }
    if (this.knownConcepts.length > 160) {
      this.knownConcepts = this.knownConcepts.slice(-160);
    }

    const basePitch = Number(signal?.basePitch) || 1.25;
    const baseRate = Number(signal?.baseRate) || 1.02;
    const beforeSpec = computeWeightsSpectrumMetrics(prevWeights, basePitch, baseRate);
    const afterSpec = computeWeightsSpectrumMetrics(this.weights, basePitch, baseRate);

    this.adaptationHistory.push({
      epoch: this.generationEpoch,
      reason,
      timestamp: Date.now(),
      pointsEarned,
      snapshot: { ...this.weights }
    });
    if (this.adaptationHistory.length > 32) {
      this.adaptationHistory.shift();
    }

    const shouldLogConceptEntry =
      newConcepts.length > 0 ||
      signal?.type === 'feedback' ||
      signal?.type === 'dialog' ||
      signal?.type === 'interrupt' ||
      (signal?.type === 'petting' ? this.generationEpoch % 4 === 0 : totalShift >= 0.08);

    let adaptationEntry = null;
    if (shouldLogConceptEntry) {
      const primaryConcept =
        newConcepts[0]?.label ||
        allConcepts[0]?.label ||
        (signal?.type === 'feedback'
          ? `Kalibracja: ${signal.feedback}`
          : signal?.type === 'interrupt'
            ? 'Korekta kadencji mowy'
            : reason.slice(0, 34));

      const sourceKind =
        signal?.type === 'feedback'
          ? 'training'
          : newConcepts.some(c => c.isKnowledge) || newConcepts.length > 0
            ? 'concept'
            : signal?.type === 'dialog'
              ? 'dialog'
              : 'sensory';

      const cleanConceptSample = newConcepts.length > 0
        ? `Poznane pojęcie: ${primaryConcept}. Moja intonacja dostosowuje barwę i rezonans do Twojego dialogu.`
        : `Adaptacja głosu dla impulsu ${primaryConcept}. Brzmienie staje się bogatsze o kolejne punkty fonetyczne.`;

      adaptationEntry = {
        id: `ev_${this.generationEpoch}_${Date.now().toString(36)}`,
        epoch: this.generationEpoch,
        timestamp: Date.now(),
        concept: primaryConcept,
        newConceptsCount: newConcepts.length,
        allConcepts: (newConcepts.length > 0 ? newConcepts : allConcepts).map(c => c.label),
        sourceKind,
        triggerType: signal?.type || 'dialog',
        reason,
        pointsEarned,
        emotionId: signal?.emotionId || 'curious',
        beforeWeights: { ...prevWeights },
        afterWeights: { ...this.weights },
        beforePitch: beforeSpec.pitch,
        afterPitch: afterSpec.pitch,
        beforeRate: beforeSpec.rate,
        afterRate: afterSpec.rate,
        beforeFormantHz: beforeSpec.formantHz,
        afterFormantHz: afterSpec.formantHz,
        pitchDelta: parseFloat((afterSpec.pitch - beforeSpec.pitch).toFixed(2)),
        rateDelta: parseFloat((afterSpec.rate - beforeSpec.rate).toFixed(2)),
        formantDeltaHz: afterSpec.formantHz - beforeSpec.formantHz,
        samplePhrase: cleanConceptSample
      };

      this.conceptAdaptations.push(adaptationEntry);
      if (this.conceptAdaptations.length > 80) {
        this.conceptAdaptations.shift();
      }
    }

    this.saveState();
    this.notify();

    return {
      epoch: this.generationEpoch,
      reason,
      prevWeights,
      weights: { ...this.weights },
      pointsEarned,
      phoneticPoints: this.phoneticPoints,
      newConcepts: newConcepts.map(c => c.label),
      adaptationEntry,
      confidence: this.getConfidenceMetrics()
    };
  }

  /**
   * Dzieli długie zdania na naturalne odcinki oddechowe (<= 150 znaków),
   * aby synteza Web Speech API mogła płynnie wymawiać długie dialogi bez przycięć.
   */
  segmentLongClause(clause, maxChars = 148) {
    if (clause.length <= maxChars) return [clause];
    const chunks = [];
    // Najpierw próbuj dzielić na przecinkach, myślnikach i dwukropkach
    const subParts = clause.split(/(?<=[,;:\u2014])\s+/);
    let buffer = '';

    for (const part of subParts) {
      if (!buffer) {
        buffer = part;
      } else if ((buffer.length + 1 + part.length) <= maxChars) {
        buffer += ' ' + part;
      } else {
        chunks.push(buffer);
        buffer = part;
      }
    }
    if (buffer) chunks.push(buffer);

    // Jeśli któryś fragment nadal przekracza limit, dziel po spójnikach lub wyrazach
    const finalChunks = [];
    for (const chunk of chunks) {
      if (chunk.length <= maxChars) {
        finalChunks.push(chunk);
        continue;
      }
      const words = chunk.split(/\s+/);
      let line = '';
      for (const word of words) {
        if (!line) {
          line = word;
        } else if ((line.length + 1 + word.length) <= maxChars) {
          line += ' ' + word;
        } else {
          finalChunks.push(line);
          line = word;
        }
      }
      if (line) finalChunks.push(line);
    }
    return finalChunks;
  }

  /**
   * Planuje kontur prosodyczny oraz szerokie spektrum częstotliwości (intonację fraz,
   * formantowe pasma barwy, wysokości tonu, tempa i oddechu) z uwzględnieniem emocji
   * oraz Emocjonalnego Rezonansu Mapy Świadomości.
   */
  buildProsodyPlan(text, {
    basePitch = 1.25,
    baseRate = 1.02,
    baseVolume = 0.95,
    emotion = null,
    emotionProfile = null,
    emotionSensitivity = 1.0,
    resonance = null
  } = {}) {
    const cleanText = String(text || '').replace(/[*_#`~[\]]/g, '').trim();
    if (!cleanText) return [];

    // Rozbicie tekstu na zdania, następnie na naturalne fragmenty oddechowe
    const rawSentences = cleanText.match(/[^.!?;]+[.!?;]*/g) || [cleanText];
    const clauses = [];
    for (const s of rawSentences) {
      const trimmed = s.trim();
      if (!trimmed) continue;
      clauses.push(...this.segmentLongClause(trimmed, 148));
    }

    const depth = this.enabled ? this.modulationDepth : 0.0;
    const emoSens = clamp(Number(emotionSensitivity) ?? 1.0, 0.0, 2.0);
    const w = this.weights;

    const joyFactor = emotion && typeof emotion.joy === 'number' ? (emotion.joy - 0.5) : 0.2;
    const stressFactor = emotion && typeof emotion.stress === 'number' ? emotion.stress : 0.1;

    const ep = emotionProfile || VOICE_EMOTION_PROFILES.calm;
    const emoPitchDelta = (ep.pitchDelta || 0) * emoSens;
    const emoRateDelta = (ep.rateDelta || 0) * emoSens;
    const emoVolDelta = (ep.volumeDelta || 0) * emoSens;
    const emoPauseScale = 1 + ((ep.pauseScale || 1) - 1) * Math.min(1.5, emoSens);
    const emoFormantShift = (ep.formantShiftHz || 0) * emoSens;
    const emoSpanScale = 1 + ((ep.pitchSpanScale || 1) - 1) * Math.min(1.4, emoSens);

    const resPitch = resonance && resonance.enabled ? (resonance.pitchResonanceOffset || 0) * (resonance.gain ?? 1.0) : 0;
    const resRate = resonance && resonance.enabled ? (resonance.rateResonanceOffset || 0) * (resonance.gain ?? 1.0) : 0;
    const resFormantHz = resonance && resonance.enabled ? (resonance.formantResonanceHz || 0) * (resonance.gain ?? 1.0) : 0;
    const resShimmerMult = resonance && resonance.enabled ? (resonance.shimmerMultiplier || 1.0) : 1.0;
    const resBedQ = resonance && resonance.enabled ? (resonance.bedQBoost || 0) * (resonance.gain ?? 1.0) : 0;

    return clauses.map((clause, index) => {
      const isQuestion = clause.endsWith('?');
      const isExclaim = clause.endsWith('!');
      const isEllipsis = clause.endsWith('...') || clause.endsWith('…');
      const isCommaPause = clause.endsWith(',') || clause.endsWith(';') || clause.endsWith(':');
      const hasEmDash = clause.includes('—') || clause.includes(' - ');
      const isFinal = index === clauses.length - 1;

      // Delikatna fala intonacyjna w długim dialogu zapobiegająca monotonii
      const narrativeArc = clauses.length > 2
        ? Math.sin((index / Math.max(1, clauses.length - 1)) * Math.PI) * 0.07 * depth * emoSpanScale
        : 0;

      // Bazowe przesunięcia z nauczonych wag Neuro-Głosu + stan emocjonalny + Emocjonalny Rezonans
      let pitchOffset =
        (((w.curiosity - 0.5) * 0.18 + (w.energy - 0.5) * 0.12 - (w.warmth - 0.5) * 0.06) * depth * emoSpanScale) +
        narrativeArc +
        emoPitchDelta +
        resPitch;
      let rateOffset =
        (((w.energy - 0.5) * 0.16 + (w.cadence - 0.5) * 0.10 - (w.warmth - 0.5) * 0.07) * depth) +
        emoRateDelta +
        resRate;
      let volOffset = ((w.energy - 0.5) * 0.08) * depth + emoVolDelta;

      let contour = 'warm-balanced';
      if (isQuestion) {
        pitchOffset += (0.10 + w.curiosity * 0.14) * depth * emoSpanScale;
        rateOffset -= 0.02 * depth;
        contour = 'rising-curiosity';
      } else if (isExclaim) {
        pitchOffset += (0.06 + w.energy * 0.11) * depth * emoSpanScale;
        rateOffset += (0.04 + w.energy * 0.07) * depth;
        volOffset += 0.05;
        contour = 'energetic-accent';
      } else if (isEllipsis) {
        pitchOffset -= 0.06 * depth;
        rateOffset -= 0.10 * depth;
        contour = 'soft-trail';
      } else if (hasEmDash) {
        pitchOffset -= 0.03 * depth;
        rateOffset -= 0.05 * depth;
        contour = 'reflective-dash';
      } else if (isCommaPause) {
        pitchOffset += 0.03 * depth * emoSpanScale;
        contour = 'emphatic-clause';
      } else if (isFinal && clauses.length > 1) {
        pitchOffset -= (0.04 + w.warmth * 0.05) * depth;
        rateOffset -= 0.03 * depth;
      }

      // Wpływ bieżących emocji organizmu Ekotone
      pitchOffset += joyFactor * 0.09 * depth - stressFactor * 0.06 * depth;
      rateOffset += joyFactor * 0.05 * depth + stressFactor * 0.04 * depth;

      const finalPitch = parseFloat(clamp(basePitch + pitchOffset, 0.52, 1.98).toFixed(2));
      const finalRate = parseFloat(clamp(baseRate + rateOffset, 0.55, 1.85).toFixed(2));
      const finalVolume = parseFloat(clamp(baseVolume + volOffset, 0.20, 1.0).toFixed(2));

      // Oblicz parametry spektrum akustycznego dla danej frazy (w tym rezonans mapy i emocje)
      const fundamentalHz = Math.round(142 + (finalPitch - 0.5) * 95 + w.warmth * 24);
      const formantCutoffHz = Math.round(clamp(
        720 +
        w.curiosity * 680 +
        w.energy * 520 +
        emoFormantShift +
        resFormantHz +
        (contour === 'rising-curiosity' ? 380 : contour === 'energetic-accent' ? 460 : contour === 'soft-trail' ? -180 : 0),
        460,
        3600
      ));
      const shimmerHz = Math.round(
        fundamentalHz *
        (2.5 + w.resonance * 1.45) *
        (ep.shimmerBoost || 1.0) *
        resShimmerMult
      );
      const bedQ = parseFloat(clamp(1.2 + w.resonance * 1.2 + (ep.bedQBoost || 0) * emoSens + resBedQ, 0.7, 5.0).toFixed(2));

      // Czas mikro-pauzy oddechowej po frazie (ms)
      let pauseAfterMs = Math.round((65 + (1.0 - w.cadence) * 120 + w.warmth * 55) * emoPauseScale);
      if (isCommaPause) pauseAfterMs = Math.max(40, Math.round(pauseAfterMs * 0.55));
      if (isEllipsis) pauseAfterMs += 190;
      if (isQuestion) pauseAfterMs += 115;
      if (isFinal) pauseAfterMs = 0;

      return {
        text: clause,
        pitch: finalPitch,
        rate: finalRate,
        volume: finalVolume,
        pauseAfterMs,
        contour,
        emotionId: ep.id,
        fundamentalHz,
        formantCutoffHz,
        shimmerHz,
        bedQ,
        resonanceIntensity: resonance?.relationIntensity || 0
      };
    });
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this.saveState();
    this.notify();
    return this.enabled;
  }

  setPlasticityRate(rate) {
    this.plasticityRate = parseFloat(clamp(Number(rate) || 0.16, 0.04, 0.45).toFixed(2));
    this.saveState();
    this.notify();
  }

  setModulationDepth(depth) {
    this.modulationDepth = parseFloat(clamp(Number(depth) ?? 1.0, 0.0, 1.5).toFixed(2));
    this.saveState();
    this.notify();
  }

  resetWeights() {
    this.weights = { ...DEFAULT_NEURO_WEIGHTS };
    this.generationEpoch = 0;
    this.totalInteractionsLearned = 0;
    this.lastTriggerReason = 'Zresetowano wagi neuronowe do wzorca fabrycznego';
    this.adaptationHistory = [];
    this.phoneticPoints = 0;
    this.phoneticBreakdown = { articulation: 0, harmony: 0, curiosity: 0, lexicalResonance: 0 };
    this.knownConcepts = [];
    this.conceptAdaptations = [];
    this.saveState();
    this.notify();
  }

  getEvolutionJournalSnapshot() {
    const rankInfo = getPhoneticRank(this.phoneticPoints);
    const epochCurve = this.adaptationHistory.map(h => ({
      epoch: h.epoch,
      timestamp: h.timestamp,
      pointsEarned: h.pointsEarned || 0,
      warmth: Math.round((h.snapshot?.warmth ?? this.weights.warmth) * 100),
      energy: Math.round((h.snapshot?.energy ?? this.weights.energy) * 100),
      cadence: Math.round((h.snapshot?.cadence ?? this.weights.cadence) * 100),
      curiosity: Math.round((h.snapshot?.curiosity ?? this.weights.curiosity) * 100),
      resonance: Math.round((h.snapshot?.resonance ?? this.weights.resonance) * 100)
    }));
    if (epochCurve.length === 0) {
      epochCurve.push({
        epoch: 0,
        timestamp: Date.now(),
        pointsEarned: 0,
        warmth: Math.round(this.weights.warmth * 100),
        energy: Math.round(this.weights.energy * 100),
        cadence: Math.round(this.weights.cadence * 100),
        curiosity: Math.round(this.weights.curiosity * 100),
        resonance: Math.round(this.weights.resonance * 100)
      });
    }
    return {
      phoneticPoints: this.phoneticPoints,
      rank: rankInfo.rank,
      nextRank: rankInfo.nextRank,
      rankProgressPct: rankInfo.progressPct,
      phoneticBreakdown: { ...this.phoneticBreakdown },
      knownConceptsCount: this.knownConcepts.length,
      knownConcepts: [...this.knownConcepts],
      conceptAdaptations: [...this.conceptAdaptations].reverse(),
      epochCurve,
      generationEpoch: this.generationEpoch,
      totalInteractionsLearned: this.totalInteractionsLearned,
      weights: { ...this.weights },
      confidence: this.getConfidenceMetrics()
    };
  }

  getTelemetry() {
    const rankInfo = getPhoneticRank(this.phoneticPoints);
    return {
      enabled: this.enabled,
      plasticityRate: this.plasticityRate,
      modulationDepth: this.modulationDepth,
      weights: { ...this.weights },
      generationEpoch: this.generationEpoch,
      totalInteractionsLearned: this.totalInteractionsLearned,
      lastTriggerReason: this.lastTriggerReason,
      adaptationHistory: [...this.adaptationHistory],
      phoneticPoints: this.phoneticPoints,
      phoneticRank: rankInfo.rank,
      knownConceptsCount: this.knownConcepts.length,
      confidence: this.getConfidenceMetrics()
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const telemetry = this.getTelemetry();
    this.listeners.forEach(fn => {
      try { fn(telemetry); } catch {}
    });
  }
}

class VoiceEngine {
  constructor() {
    this.speechEnabled = true;
    this.purrEnabled = true;
    this.chimesEnabled = true;
    this.bioHarmonicBedEnabled = true;
    this.isSpeaking = false;
    this.voiceState = 'ready'; // 'ready' | 'listening' | 'processing' | 'speaking' | 'interrupted' | 'muted'

    // Regulowane parametry bazowe syntezy mowy dopasowane do profilu kosmicznego Ekotone
    this.currentProfile = 'cosmic';
    this.pitch = 1.25;
    this.rate = 1.02;
    this.volume = 0.95;

    // Instancja warstwy Neuro-Głosu (uczenie i ewolucja intonacji)
    this.neuroModel = new NeuroVoiceModel();
    this.activeProsodySessionId = 0;
    this.clausePauseTimer = null;
    this.speechKeepAliveTimer = null;
    this.clauseWatchdogTimer = null;
    this.lastProsodyPlan = [];

    this.audioCtx = null;
    this.purrOsc = null;
    this.purrGain = null;
    this.purrLfo = null;

    // Wielopasmowe tło formantowe i bio-rezonansowe podczas długiej mowy
    this.bedOscA = null;
    this.bedOscB = null;
    this.bedOscC = null;
    this.bedFilter = null;
    this.bedGain = null;

    // 3D Spatial Audio Bus (HRTF PannerNode + Rear Lowpass + StereoPannerNode)
    this.spatialAudioEnabled = true;
    this.spatialTrackingMode = 'hybrid'; // 'hybrid' | 'active' | 'centroid' | 'clause'
    this.spatialPanner = null;
    this.spatialOcclusionFilter = null;
    this.spatialStereoPanner = null;
    this.spatialMasterGain = null;
    this.audioAnalyser = null;
    this.analyserTimeDomainBuf = null;
    this.analyserFreqBuf = null;
    this.companionWaveformTimer = null;
    this.companionActiveAudioNodes = [];
    this.companionSpeechTelemetry = {
      active: false,
      phrase: '',
      energy: 0,
      formantHz: 1580,
      pitchMult: 1.0,
      toneLabel: 'Równowaga',
      startedAt: 0,
      endsAt: 0
    };
    this.spatialListeners = new Set();
    this.spatialClauseSweepSign = 1;
    this.lastSpatialCueAt = 0;
    this.lastSpatialNotifyAt = 0;
    this.spatialState = {
      enabled: true,
      mode: 'hybrid',
      pan: 0,
      elevation: 0,
      distance: 1.0,
      azimuthDeg: 0,
      x: 0,
      y: 0,
      z: -0.9,
      rearOcclusionHz: 18000,
      sourceLabel: 'Centrum Głowy',
      triggerKind: 'passive',
      updatedAt: 0
    };

    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.preferredVoice = null;
    this.allVoices = [];
    this.onMouthPhonemeCallback = null;
    this.onSpeechStateCallback = null;
    this.onVoiceStateChangeCallback = null;
    this.onSettingsChangeCallback = null;

    // Warstwa Systemu Doświadczeń i Priorytetów Instrukcji Systemowej
    this.experienceListeners = new Set();
    this.priorities = createDefaultPriorities();
    this.priorityLocks = createDefaultLocks();
    this.lastPriorityDeltas = createZeroDeltas();
    this.trajectoryBias = 'adaptive';
    this.autoPriorityAdaptation = true;
    this.experiencesTotal = 0;
    this.cachedExperiences = [];
    this.experiencesHydrated = false;

    // Stan wizualizatora mutacji System Prompt w czasie rzeczywistym
    this.promptRevision = 1;
    this.previousPrioritiesSnapshot = { ...this.priorities };
    this.previousRanksSnapshot = this._buildRanksMap(this.priorities);
    this.currentCompiledPrompt = this.compileSystemPromptDirectives();
    this.previousCompiledPrompt = this.currentCompiledPrompt;
    this.promptMutationLog = [
      {
        revision: 1,
        timestamp: Date.now(),
        triggerType: 'init',
        source: 'Kalibracja bazowa',
        reason: 'Inicjalizacja wektora priorytetów instrukcji systemowej.',
        charCount: this.currentCompiledPrompt.length,
        charDelta: 0,
        promotedAxes: [],
        changedLinesCount: 0,
        deltas: createZeroDeltas()
      }
    ];

    // Stan triggera ekspresji twarzy 3D w trybie AR (napędzany doświadczeniami)
    this.arModeActive = false;
    this.arExpressionCallbacks = new Set();
    this.activeARExpression = null;
    this.arExpressionHistory = [];
    this.lastARTriggerAt = 0;

    // Stan modułu modulacji emocjonalnej głosu & Emocjonalnego Rezonansu Mapy Świadomości
    this.emotionModulationEnabled = true;
    this.emotionSensitivity = 1.0;
    this.manualEmotionOverride = null; // null = tryb automatyczny, lub id z VOICE_EMOTION_PROFILES
    this.activeEmotionId = 'curious';
    this.lastEmotionContext = { joy: 0.85, stress: 0.1, liveliness: 0.9, calm: 0.75, empathy: 0.88, isSleeping: false };
    this.resonanceEnabled = true;
    this.resonanceGain = 1.0;
    this.cachedKnowledgeForGraph = { semanticFacts: [], encyclopedia: [], dictionary: [] };
    this.consciousnessGraphCache = null;
    this.voiceModulationListeners = new Set();
    this.recallCallbacks = new Set();
    this.lastRecallPayload = null;
    this.lastAutoRecallAt = 0;
    this.lastSeenRecallBaseline = this.loadRecallBaseline();

    this.loadPersistedSettings();
    this.loadEmotionModulationSettings();
    this.initAudioContext();
    this.initVoices();
    this.setupGlobalShortcuts();
    this.recomputeConsciousnessResonance();
    this.experienceHydrationPromise = this.hydrateExperiencesFromDB();
  }

  loadRecallBaseline() {
    if (typeof localStorage === 'undefined') {
      return { phoneticPoints: 0, rankId: 'spark', rankTitle: 'Iskra Sylabiczna', knownConcepts: [], generationEpoch: 0 };
    }
    try {
      const raw = localStorage.getItem(RECALL_BASELINE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            phoneticPoints: Number(parsed.phoneticPoints) || 0,
            rankId: parsed.rankId || 'spark',
            rankTitle: parsed.rankTitle || 'Iskra Sylabiczna',
            knownConcepts: Array.isArray(parsed.knownConcepts) ? parsed.knownConcepts : [],
            generationEpoch: Number(parsed.generationEpoch) || 0
          };
        }
      }
    } catch {}
    return { phoneticPoints: 0, rankId: 'spark', rankTitle: 'Iskra Sylabiczna', knownConcepts: [], generationEpoch: 0 };
  }

  saveRecallBaseline(snap = null) {
    const s = snap || this.getEvolutionJournalSnapshot();
    const next = {
      phoneticPoints: s.phoneticPoints || 0,
      rankId: s.rank?.id || 'spark',
      rankTitle: s.rank?.title || 'Iskra Sylabiczna',
      knownConcepts: (s.knownConcepts || []).slice(0, 60),
      generationEpoch: s.generationEpoch || 0,
      savedAt: Date.now()
    };
    this.lastSeenRecallBaseline = next;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(RECALL_BASELINE_KEY, JSON.stringify(next));
      } catch {}
    }
    return next;
  }

  async hydrateExperiencesFromDB() {
    try {
      const [savedPriorities, experiences] = await Promise.all([
        ekotoneMemoryDB.loadSystemPrioritiesState(),
        ekotoneMemoryDB.getExperiences({ limit: 120 })
      ]);

      const prevPromptBeforeHydration = this.currentCompiledPrompt;

      if (savedPriorities) {
        if (savedPriorities.priorities) {
          for (const ax of SYSTEM_PRIORITY_AXES) {
            if (typeof savedPriorities.priorities[ax.key] === 'number') {
              this.priorities[ax.key] = parseFloat(clamp(savedPriorities.priorities[ax.key], 10, 99).toFixed(1));
            }
          }
        }
        if (savedPriorities.priorityLocks) {
          for (const ax of SYSTEM_PRIORITY_AXES) {
            this.priorityLocks[ax.key] = Boolean(savedPriorities.priorityLocks[ax.key]);
          }
        }
        if (savedPriorities.lastPriorityDeltas) {
          for (const ax of SYSTEM_PRIORITY_AXES) {
            this.lastPriorityDeltas[ax.key] = Number(savedPriorities.lastPriorityDeltas[ax.key]) || 0;
          }
        }
        if (savedPriorities.trajectoryBias && TRAJECTORY_BIASES[savedPriorities.trajectoryBias]) {
          this.trajectoryBias = savedPriorities.trajectoryBias;
        }
        if (typeof savedPriorities.autoPriorityAdaptation === 'boolean') {
          this.autoPriorityAdaptation = savedPriorities.autoPriorityAdaptation;
        }
        if (typeof savedPriorities.experiencesTotal === 'number') {
          this.experiencesTotal = Math.max(savedPriorities.experiencesTotal, experiences.length);
        }
      }

      if (Array.isArray(experiences) && experiences.length > 0) {
        // Zachowaj ewentualne wpisy dodane synchronicznie przed zakończeniem hydracji
        const pendingPreHydration = this.cachedExperiences.filter(c => c._localOnly);
        const merged = [...pendingPreHydration, ...experiences];
        this.cachedExperiences = merged
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
          .slice(0, 120);
        this.experiencesTotal = Math.max(this.experiencesTotal, this.cachedExperiences.length);
      }

      this.experiencesHydrated = true;
      const hydratedPrompt = this.compileSystemPromptDirectives();
      this.currentCompiledPrompt = hydratedPrompt;
      if (hydratedPrompt !== prevPromptBeforeHydration) {
        this.previousCompiledPrompt = prevPromptBeforeHydration;
        this.promptRevision += 1;
        this.promptMutationLog.unshift({
          revision: this.promptRevision,
          timestamp: Date.now(),
          triggerType: 'indexeddb_sync',
          source: 'Hydracja IndexedDB',
          reason: `Odtworzono stan ${this.experiencesTotal} doświadczeń i priorytetów z trwałej pamięci.`,
          charCount: hydratedPrompt.length,
          charDelta: hydratedPrompt.length - prevPromptBeforeHydration.length,
          promotedAxes: this.getRankedPriorities().slice(0, 2).map(a => a.shortLabel),
          changedLinesCount: 1,
          deltas: { ...this.lastPriorityDeltas }
        });
        if (this.promptMutationLog.length > 20) this.promptMutationLog.length = 20;
      } else {
        this.previousPrioritiesSnapshot = { ...this.priorities };
        this.previousRanksSnapshot = this._buildRanksMap(this.priorities);
        this.previousCompiledPrompt = hydratedPrompt;
      }
      this.notifyExperienceSubscribers();
      return true;
    } catch {
      this.experiencesHydrated = true;
      return false;
    }
  }

  loadPersistedSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem('ekotone_voice_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.pitch === 'number') this.pitch = clamp(parsed.pitch, 0.5, 2.0);
        if (typeof parsed.rate === 'number') this.rate = clamp(parsed.rate, 0.5, 2.0);
        if (typeof parsed.volume === 'number') this.volume = clamp(parsed.volume, 0.0, 1.0);
        if (parsed.currentProfile && COSMIC_VOICE_PROFILES[parsed.currentProfile]) {
          this.currentProfile = parsed.currentProfile;
        }
        if (typeof parsed.speechEnabled === 'boolean') this.speechEnabled = parsed.speechEnabled;
        if (typeof parsed.purrEnabled === 'boolean') this.purrEnabled = parsed.purrEnabled;
        if (typeof parsed.chimesEnabled === 'boolean') this.chimesEnabled = parsed.chimesEnabled;
        if (typeof parsed.bioHarmonicBedEnabled === 'boolean') this.bioHarmonicBedEnabled = parsed.bioHarmonicBedEnabled;
        if (typeof parsed.spatialAudioEnabled === 'boolean') this.spatialAudioEnabled = parsed.spatialAudioEnabled;
        if (parsed.spatialTrackingMode && SPATIAL_TRACKING_MODES.includes(parsed.spatialTrackingMode)) {
          this.spatialTrackingMode = parsed.spatialTrackingMode;
        }
      }
    } catch {}
    if (this.spatialState) {
      this.spatialState.enabled = this.spatialAudioEnabled;
      this.spatialState.mode = this.spatialTrackingMode;
    }
  }

  saveSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem('ekotone_voice_config', JSON.stringify({
        pitch: this.pitch,
        rate: this.rate,
        volume: this.volume,
        currentProfile: this.currentProfile,
        speechEnabled: this.speechEnabled,
        purrEnabled: this.purrEnabled,
        chimesEnabled: this.chimesEnabled,
        bioHarmonicBedEnabled: this.bioHarmonicBedEnabled,
        spatialAudioEnabled: this.spatialAudioEnabled,
        spatialTrackingMode: this.spatialTrackingMode,
        preferredVoiceURI: this.preferredVoice ? this.preferredVoice.voiceURI : null
      }));
    } catch {}
  }

  loadEmotionModulationSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(VOICE_EMOTION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.emotionModulationEnabled === 'boolean') this.emotionModulationEnabled = parsed.emotionModulationEnabled;
        if (typeof parsed.emotionSensitivity === 'number') this.emotionSensitivity = clamp(parsed.emotionSensitivity, 0.0, 2.0);
        if (parsed.manualEmotionOverride && VOICE_EMOTION_PROFILES[parsed.manualEmotionOverride]) {
          this.manualEmotionOverride = parsed.manualEmotionOverride;
        }
        if (typeof parsed.resonanceEnabled === 'boolean') this.resonanceEnabled = parsed.resonanceEnabled;
        if (typeof parsed.resonanceGain === 'number') this.resonanceGain = clamp(parsed.resonanceGain, 0.0, 1.5);
      }
    } catch {}
  }

  saveEmotionModulationSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(VOICE_EMOTION_STORAGE_KEY, JSON.stringify({
        emotionModulationEnabled: this.emotionModulationEnabled,
        emotionSensitivity: this.emotionSensitivity,
        manualEmotionOverride: this.manualEmotionOverride,
        resonanceEnabled: this.resonanceEnabled,
        resonanceGain: this.resonanceGain
      }));
    } catch {}
  }

  initAudioContext() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
        this.setupSpatialAudioBus();
      }
    } catch {}
  }

  ensureAudioResume() {
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    if (this.audioCtx && !this.spatialMasterGain) {
      this.setupSpatialAudioBus();
    }
  }

  initVoices() {
    if (!this.synth) return;

    const findVoice = () => {
      this.allVoices = this.synth.getVoices() || [];

      let savedURI = null;
      try {
        const saved = localStorage.getItem('ekotone_voice_config');
        if (saved) savedURI = JSON.parse(saved).preferredVoiceURI;
      } catch {}

      if (savedURI) {
        const matched = this.allVoices.find(v => v.voiceURI === savedURI);
        if (matched) {
          this.preferredVoice = matched;
          return;
        }
      }

      this.preferredVoice = this.allVoices.find(v => (v.lang === 'pl-PL' || v.lang === 'pl_PL') && (v.name.includes('Natural') || v.name.includes('Neural') || v.name.includes('Online'))) ||
                            this.allVoices.find(v => v.lang.startsWith('pl') || v.lang.includes('PL')) ||
                            this.allVoices.find(v => v.lang.startsWith('en') && (v.name.includes('Female') || v.name.includes('Natural'))) ||
                            this.allVoices[0] || null;
    };

    findVoice();
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = findVoice;
    }
  }

  getAvailableVoices() {
    return this.allVoices;
  }

  setPreferredVoice(voiceURI) {
    const v = this.allVoices.find(item => item.voiceURI === voiceURI);
    if (v) {
      this.preferredVoice = v;
      this.saveSettings();
      this.notifySettingsChanged();
      return true;
    }
    return false;
  }

  // --- Regulacja parametrów Pitch & Speed dla profilu kosmicznego ---

  setPitch(value) {
    const num = clamp(parseFloat(value) || 1.25, 0.5, 2.0);
    this.pitch = parseFloat(num.toFixed(2));
    this.saveSettings();
    this.notifySettingsChanged();
    this.notifyVoiceModulationSubscribers();
  }

  getPitch() {
    return this.pitch;
  }

  setRate(value) {
    const num = clamp(parseFloat(value) || 1.02, 0.5, 2.0);
    this.rate = parseFloat(num.toFixed(2));
    this.saveSettings();
    this.notifySettingsChanged();
    this.notifyVoiceModulationSubscribers();
  }

  getRate() {
    return this.rate;
  }

  setVolume(value) {
    const num = clamp(parseFloat(value) ?? 0.95, 0.0, 1.0);
    this.volume = parseFloat(num.toFixed(2));
    this.saveSettings();
    this.notifySettingsChanged();
    this.notifyVoiceModulationSubscribers();
  }

  getVolume() {
    return this.volume;
  }

  setCosmicProfile(profileKey) {
    const profile = COSMIC_VOICE_PROFILES[profileKey];
    if (profile) {
      this.currentProfile = profileKey;
      this.pitch = profile.pitch;
      this.rate = profile.rate;
      this.volume = profile.volume;
      this.saveSettings();
      this.notifySettingsChanged();
      this.notifyVoiceModulationSubscribers();
      return true;
    }
    return false;
  }

  getCosmicProfile() {
    return this.currentProfile;
  }

  setPurrEnabled(enabled) {
    this.purrEnabled = Boolean(enabled);
    if (!this.purrEnabled) this.stopPurr();
    this.saveSettings();
    this.notifySettingsChanged();
  }

  setChimesEnabled(enabled) {
    this.chimesEnabled = Boolean(enabled);
    this.saveSettings();
    this.notifySettingsChanged();
  }

  setBioHarmonicBedEnabled(enabled) {
    this.bioHarmonicBedEnabled = Boolean(enabled);
    if (!this.bioHarmonicBedEnabled) this.stopSpeechHarmonicBed();
    this.saveSettings();
    this.notifySettingsChanged();
  }

  // --- Interfejs warstwy Neuro-Głosu i Dziennika Ewolucji ---

  learnFromInteraction(signal) {
    const prevKnownCount = this.neuroModel.knownConcepts.length;
    const prevRankId = getPhoneticRank(this.neuroModel.phoneticPoints).rank.id;

    const enrichedSignal = {
      basePitch: this.pitch,
      baseRate: this.rate,
      emotionId: this.activeEmotionId || 'curious',
      ...(signal || {})
    };
    const res = this.neuroModel.learnFromInteraction(enrichedSignal);
    if (res) {
      this.notifyVoiceModulationSubscribers();
      const postRank = getPhoneticRank(res.phoneticPoints).rank;
      const newConceptsCount = Math.max(0, this.neuroModel.knownConcepts.length - prevKnownCount);

      // Ciągły kryptograficzny podpis każdej ewolucji głosu/wiedzy
      sovereignSignatureChain.recordSignedChange(
        'learning_evolution',
        res.newConcept ? `Adaptacja pojęcia: ${res.newConcept}` : 'Ewolucja intonacji Neuro-Głosu',
        {
          concept: res.newConcept || null,
          pointsEarned: res.pointsEarned || 0,
          totalPhoneticPoints: res.phoneticPoints || 0,
          epoch: res.epoch || 0,
          rank: postRank.title
        }
      );

      // Jeśli pojawiło się nowe pojęcie lub awans rangi -> wywołaj aktywny wyraz wspomnienia zmian
      if ((newConceptsCount > 0 || postRank.id !== prevRankId) && Date.now() - this.lastAutoRecallAt > 5500) {
        this.lastAutoRecallAt = Date.now();
        setTimeout(() => {
          this.triggerActiveChangeExpression({
            source: postRank.id !== prevRankId ? 'rank_evolution' : 'new_learning',
            speak: false,
            force3D: true,
            updateBaseline: true
          });
        }, 450);
      }
    }
    return res;
  }

  recordIntonationFeedback(feedback) {
    return this.learnFromInteraction({ type: 'feedback', feedback });
  }

  subscribeActiveRecall(fn) {
    if (typeof fn !== 'function') return () => {};
    this.recallCallbacks.add(fn);
    return () => this.recallCallbacks.delete(fn);
  }

  getLastActiveRecall() {
    return this.lastRecallPayload;
  }

  buildChangeRecollectionSummary({ source = 'manual' } = {}) {
    const snap = this.getEvolutionJournalSnapshot();
    const base = this.lastSeenRecallBaseline || { phoneticPoints: 0, knownConcepts: [], generationEpoch: 0, rankTitle: 'Iskra Sylabiczna' };
    const baseSet = new Set((base.knownConcepts || []).map(c => String(c).toLowerCase()));
    const newlyLearned = (snap.knownConcepts || []).filter(c => !baseSet.has(String(c).toLowerCase()));
    const latestAdapt = (snap.conceptAdaptations || [])[0] || null;

    const pointsDelta = Math.max(0, (snap.phoneticPoints || 0) - (base.phoneticPoints || 0));
    const epochDelta = Math.max(0, (snap.generationEpoch || 0) - (base.generationEpoch || 0));
    const rankChanged = base.rankTitle && snap.rank?.title && base.rankTitle !== snap.rank.title;
    const focusConcepts = newlyLearned.length > 0
      ? newlyLearned.slice(0, 4)
      : (snap.knownConcepts || []).slice(-4);

    let spokenNarrative = '';
    if (focusConcepts.length === 0 && (snap.phoneticPoints || 0) === 0) {
      spokenNarrative = 'Jestem gotów do nauki. Porozmawiajmy lub zapytaj mnie o dowolne pojęcie, abym zapamiętał naszą pierwszą wspólną zmianę!';
    } else {
      const parts = [];
      if (source === 'wakeup') {
        parts.push(`Witaj ponownie! Wspominam, czego się nauczyłem od ostatniej sesji.`);
      } else if (source === 'rank_evolution') {
        parts.push(`Awansowałem do nowej rangi fonetycznej: ${snap.rank?.title || 'Tkacz Intonacji'}!`);
      } else {
        parts.push(`Oto moje aktywne wspomnienie tego, co się we mnie zmieniło.`);
      }

      if (focusConcepts.length > 0) {
        parts.push(`Przyswoiłem pojęcia: ${focusConcepts.join(', ')}.`);
      }
      if (pointsDelta > 0) {
        parts.push(`Zdobyłem dodatkowo ${pointsDelta} punktów fonetycznych, osiągając łącznie ${snap.phoneticPoints} punktów.`);
      } else {
        parts.push(`Mój zasób wynosi obecnie ${snap.phoneticPoints} punktów fonetycznych w randze ${snap.rank?.title || 'Iskra Sylabiczna'}.`);
      }
      if (latestAdapt) {
        const signPitch = latestAdapt.pitchDelta >= 0 ? `+${latestAdapt.pitchDelta}` : `${latestAdapt.pitchDelta}`;
        const signHz = latestAdapt.formantDeltaHz >= 0 ? `+${latestAdapt.formantDeltaHz}` : `${latestAdapt.formantDeltaHz}`;
        parts.push(`Dostosowałem ton o ${signPitch} oraz formant o ${signHz} herców w domenie ${latestAdapt.concept}.`);
      }
      spokenNarrative = parts.join(' ');
    }

    const previousPf = Math.max(0, (snap.phoneticPoints || 0) - pointsDelta);
    const pitchDelta = latestAdapt?.pitchDelta ?? 0;

    return {
      id: `recall_${Date.now()}`,
      timestamp: Date.now(),
      source,
      epochFrom: base.generationEpoch || 0,
      epochTo: snap.generationEpoch || 0,
      epochDelta,
      rankFrom: base.rankTitle || 'Iskra Sylabiczna',
      rankTo: snap.rank?.title || 'Iskra Sylabiczna',
      currentRankTitle: snap.rank?.title || 'Iskra Sylabiczna',
      rankChanged: Boolean(rankChanged),
      phoneticPoints: snap.phoneticPoints || 0,
      previousPf,
      currentPf: snap.phoneticPoints || 0,
      pointsDelta,
      pfDelta: pointsDelta,
      pitchDelta,
      newlyLearnedConcepts: focusConcepts,
      newConcepts: focusConcepts,
      allKnownCount: snap.knownConceptsCount || 0,
      latestAdaptation: latestAdapt,
      spokenNarrative,
      spokenText: spokenNarrative,
      signatureHash: sovereignSignatureChain.getSnapshot().headBlock?.signature || 'genesis',
      arExpressionSetId: 'activeRecallMemory'
    };
  }

  triggerActiveChangeExpression({ source = 'manual', speak = true, force3D = true, updateBaseline = false } = {}) {
    const summary = this.buildChangeRecollectionSummary({ source });
    this.lastRecallPayload = summary;

    // Podpisz zdarzenie aktywnego wspomnienia w ciągłym łańcuchu
    sovereignSignatureChain.recordSignedChange(
      'recall_triggered',
      `Aktywny wyraz wspomnienia (${source})`,
      {
        summary: `Epoka #${summary.epochFrom} → #${summary.epochTo} · Pojęcia: ${summary.newlyLearnedConcepts.join(', ') || 'baza'}`,
        pointsDelta: summary.pointsDelta,
        rankTo: summary.rankTo
      }
    ).then(blk => {
      if (blk?.signature) {
        summary.signatureHash = blk.signature;
      }
    }).catch(() => {});

    // Wyzwól choreografię twarzy 3D i holograficzną obręcz w blobCreature.js
    const arPayload = {
      ...(AR_EXPRESSION_ANIMATION_SETS.activeRecallMemory),
      setId: 'activeRecallMemory',
      forceTrigger: Boolean(force3D),
      appliedInAR: true,
      arModeActive: this.arModeActive,
      triggerReason: summary.spokenNarrative,
      triggeredAt: summary.timestamp,
      intensity: 1.12,
      isRecall: true
    };
    this.activeARExpression = arPayload;
    this.arExpressionCallbacks.forEach(fn => {
      try { fn(arPayload); } catch {}
    });

    // Powiadom nakładkę HUD, aby otworzyła Kapsułę Zmian
    this.recallCallbacks.forEach(fn => {
      try { fn(summary); } catch {}
    });

    if (speak && this.speechEnabled && summary.spokenNarrative) {
      this.speak(summary.spokenNarrative, { emotionOverride: 'curious' });
    }

    if (updateBaseline) {
      this.saveRecallBaseline();
    }

    return summary;
  }

  evaluateWakeupChanges({ delayMs = 2400 } = {}) {
    if (typeof window === 'undefined') return;
    setTimeout(() => {
      const snap = this.getEvolutionJournalSnapshot();
      const hasAnyHistory = (snap.phoneticPoints || 0) > 0 || (snap.knownConceptsCount || 0) > 0;
      if (!hasAnyHistory) return;
      this.triggerActiveChangeExpression({
        source: 'wakeup',
        speak: false,
        force3D: true,
        updateBaseline: true
      });
    }, Math.max(800, Number(delayMs) || 2400));
  }

  getEvolutionJournalSnapshot() {
    const snap = this.neuroModel.getEvolutionJournalSnapshot();
    const resMetrics = this.getEmotionalResonanceMetrics ? this.getEmotionalResonanceMetrics() : null;
    const emoTel = this.getEmotionalVoiceTelemetry ? this.getEmotionalVoiceTelemetry() : null;
    return {
      ...snap,
      basePitch: this.pitch,
      baseRate: this.rate,
      effectivePitch: emoTel?.effectivePitch ?? this.pitch,
      effectiveRate: emoTel?.effectiveRate ?? this.rate,
      activeEmotionLabel: emoTel?.activeEmotion?.label || 'Zaciekawiony',
      resonancePct: resMetrics?.relationIntensityPct ?? 0,
      harmonicMode: resMetrics?.harmonicMode || 'Spokojna Koherencja',
      spectrum: this.getSpeechSpectrumSnapshot()
    };
  }

  subscribeEvolutionJournal(callback) {
    if (typeof callback !== 'function') return () => {};
    return this.neuroModel.subscribe(() => {
      callback(this.getEvolutionJournalSnapshot());
    });
  }

  previewConceptAdaptationDiff(adaptationId, onStage = null) {
    const snap = this.neuroModel.getEvolutionJournalSnapshot();
    const entry = snap.conceptAdaptations.find(e => e.id === adaptationId) || snap.conceptAdaptations[0];
    if (!entry) return false;

    const beforePhrase = `Przed adaptacją do pojęcia ${entry.concept}.`;
    const afterPhrase = `Po adaptacji do pojęcia ${entry.concept}: barwa bogatsza o ${entry.pointsEarned} punktów fonetycznych.`;

    if (!this.speechEnabled || !this.synth) {
      if (onStage) {
        onStage('before', entry);
        setTimeout(() => onStage('after', entry), 750);
        setTimeout(() => onStage('done', entry), 1600);
      }
      return true;
    }

    const speakSingleSample = (text, specPitch, specRate, onDone) => {
      try {
        const u = new SpeechSynthesisUtterance(text);
        if (this.preferredVoice) u.voice = this.preferredVoice;
        u.pitch = clamp(Number(specPitch) || this.pitch, 0.52, 1.98);
        u.rate = clamp(Number(specRate) || this.rate, 0.55, 1.85);
        u.volume = this.volume;
        let finished = false;
        const doneOnce = () => {
          if (finished) return;
          finished = true;
          if (onDone) onDone();
        };
        const guard = setTimeout(doneOnce, 4800);
        u.onend = () => { clearTimeout(guard); doneOnce(); };
        u.onerror = () => { clearTimeout(guard); doneOnce(); };
        this.synth.speak(u);
      } catch {
        if (onDone) onDone();
      }
    };

    try {
      this.activeProsodySessionId += 1;
      this.clearSpeechTimers();
      this.synth.cancel();
      this.stopSpeechHarmonicBed();
    } catch {}

    if (onStage) onStage('before', entry);
    this.startSpeechHarmonicBed({
      contour: 'warm-balanced',
      fundamentalHz: Math.round(142 + ((entry.beforePitch || 1.2) - 0.5) * 95),
      formantCutoffHz: entry.beforeFormantHz || 1100,
      shimmerHz: Math.round((entry.beforeFormantHz || 1100) * 1.45),
      bedQ: 1.4
    });

    speakSingleSample(beforePhrase, entry.beforePitch, entry.beforeRate, () => {
      if (onStage) onStage('after', entry);
      this.modulateSpeechSpectrum({
        contour: 'rising-curiosity',
        fundamentalHz: Math.round(142 + ((entry.afterPitch || 1.32) - 0.5) * 95),
        formantCutoffHz: entry.afterFormantHz || 1650,
        shimmerHz: Math.round((entry.afterFormantHz || 1650) * 1.6),
        bedQ: 2.3
      });
      setTimeout(() => {
        speakSingleSample(afterPhrase, entry.afterPitch, entry.afterRate, () => {
          this.stopSpeechHarmonicBed();
          if (onStage) onStage('done', entry);
        });
      }, 220);
    });

    return true;
  }

  getSpeechSpectrumSnapshot() {
    const w = this.neuroModel.weights;
    const latestClause = this.lastProsodyPlan && this.lastProsodyPlan.length > 0
      ? this.lastProsodyPlan[this.lastProsodyPlan.length - 1]
      : null;

    const fundamentalHz = latestClause?.fundamentalHz || Math.round(142 + (this.pitch - 0.5) * 95 + w.warmth * 24);
    const formantCutoffHz = latestClause?.formantCutoffHz || Math.round(720 + w.curiosity * 680 + w.energy * 520);
    const shimmerHz = latestClause?.shimmerHz || Math.round(fundamentalHz * (2.5 + w.resonance * 1.5));
    const bandWidthHz = Math.max(240, shimmerHz - fundamentalHz + formantCutoffHz - fundamentalHz);
    const pitchRangeSpan = parseFloat((0.28 + this.neuroModel.modulationDepth * (0.24 + w.curiosity * 0.25 + w.energy * 0.18)).toFixed(2));

    return {
      fundamentalHz,
      formantCutoffHz,
      shimmerHz,
      bandWidthHz,
      pitchRangeSpan,
      activeContour: latestClause?.contour || 'warm-balanced',
      clausesInLastUtterance: this.lastProsodyPlan ? this.lastProsodyPlan.length : 0
    };
  }

  getConfidenceMetrics() {
    return this.neuroModel.getConfidenceMetrics();
  }

  registerConfidencePulse(weight = 0.5) {
    this.neuroModel.recordInteractionFrequency(weight);
    this.neuroModel.saveState();
    this.neuroModel.notify();
  }

  getNeuroTelemetry() {
    return {
      ...this.neuroModel.getTelemetry(),
      lastProsodyPlan: this.lastProsodyPlan,
      bioHarmonicBedEnabled: this.bioHarmonicBedEnabled,
      spectrum: this.getSpeechSpectrumSnapshot()
    };
  }

  subscribeNeuroVoice(callback) {
    return this.neuroModel.subscribe(() => {
      callback(this.getNeuroTelemetry());
    });
  }

  setNeuroAdaptEnabled(enabled) {
    return this.neuroModel.setEnabled(enabled);
  }

  setNeuroPlasticity(rate) {
    this.neuroModel.setPlasticityRate(rate);
  }

  setNeuroModulationDepth(depth) {
    this.neuroModel.setModulationDepth(depth);
  }

  resetNeuroVoice() {
    this.neuroModel.resetWeights();
  }

  // --- SYSTEM DOŚWIADCZEŃ, HISTORII DECYZJI I PRIORYTETÓW SYSTEMOWYCH ---

  evaluatePriorityDeltas({ type = 'dialog', triggerText = '', domain = '', outcomeQuality = 0.85, hadKnowledge = false }) {
    const raw = createZeroDeltas();
    const lower = String(triggerText || '').toLowerCase();
    const qualityScale = clamp(Number(outcomeQuality) || 0.85, 0.4, 1.3);

    if (type === 'petting') {
      raw.empathyBond += 0.95;
      raw.playfulVitality += 0.55;
      raw.concisePrecision -= 0.15;
    } else if (type === 'boop') {
      raw.playfulVitality += 1.1;
      raw.empathyBond += 0.5;
      raw.proactiveInitiative += 0.3;
    } else if (type === 'salto' || type === 'breed') {
      raw.playfulVitality += 1.5;
      raw.proactiveInitiative += 0.65;
    } else if (type === 'interrupt') {
      raw.concisePrecision += 2.2;
      raw.proactiveInitiative -= 0.35;
      raw.securityVigilance += 0.4;
    } else if (type === 'workflow' || type === 'manage_agents') {
      raw.proactiveInitiative += 1.5;
      raw.knowledgeDepth += 0.9;
      raw.securityVigilance += 0.7;
    } else if (type === 'offline_sync') {
      raw.empathyBond += 0.85;
      raw.knowledgeDepth += 0.65;
      raw.securityVigilance += 0.6;
    } else if (type === 'browser_extraction') {
      raw.knowledgeDepth += 1.85;
      raw.proactiveInitiative += 0.75;
    } else {
      // Interakcja dialogowa / zapytanie użytkownika
      const isQuestion = lower.includes('?') || /\b(jak|dlaczego|czemu|co|kiedy|gdzie|wyjaśnij|wyjasnij|opowiedz)\b/.test(lower);
      const isKnowledgeHeavy = hadKnowledge || /\b(encyklopedi|słownik|slownik|definicj|znaczy|historia|nauka|kosmos|fizyk|biologi)\b/.test(lower);
      const isWarm = /(dziękuj|dziekuj|kocham|przyjaciel|super|świetn|swietn|piękn|piekn|razem|pomóż|pomoz)/.test(lower);
      const isShortCmd = lower.length > 0 && lower.length <= 28;
      const isSecurity = /\b(pin|hasło|haslo|skarbiec|znak|hmac|klucz|bezpieczeń|prywatn)\b/.test(lower);

      if (isQuestion) raw.proactiveInitiative += 0.9;
      if (isKnowledgeHeavy) raw.knowledgeDepth += 1.65;
      if (isWarm) raw.empathyBond += 1.45;
      if (isShortCmd && !isWarm) raw.concisePrecision += 0.95;
      if (lower.length >= 90) {
        raw.knowledgeDepth += 0.75;
        raw.concisePrecision -= 0.25;
      }
      if (isSecurity) raw.securityVigilance += 1.75;

      // Drobne wzmocnienie zgodne z aktywną dziedziną
      if (String(domain).includes('Filozofia') || String(domain).includes('Kosmologia') || String(domain).includes('Technologia')) {
        raw.knowledgeDepth += 0.55;
      }
    }

    // Wpływ wybranej trajektorii strategicznej (hybrydowe kierunkowanie rozwoju)
    const bias = TRAJECTORY_BIASES[this.trajectoryBias] || TRAJECTORY_BIASES.adaptive;
    if (bias.nudge) {
      for (const [k, boost] of Object.entries(bias.nudge)) {
        raw[k] = (raw[k] || 0) + boost;
      }
    }

    // Zastosowanie skalowania jakością rezultatu i homeostazy przy poszanowaniu blokad
    const applied = createZeroDeltas();
    for (const ax of SYSTEM_PRIORITY_AXES) {
      const k = ax.key;
      if (this.priorityLocks[k]) {
        applied[k] = 0;
        continue;
      }
      const homeo = (ax.defaultWeight - this.priorities[k]) * 0.015;
      const step = clamp(raw[k] * qualityScale + homeo, -3.5, 3.8);
      applied[k] = parseFloat(step.toFixed(2));
    }

    return applied;
  }

  _buildRanksMap(weightsObj = this.priorities) {
    const sorted = SYSTEM_PRIORITY_AXES
      .map((ax, idx) => ({
        key: ax.key,
        weight: Number(weightsObj[ax.key] ?? ax.defaultWeight),
        originalIndex: idx
      }))
      .sort((a, b) => (b.weight - a.weight) || (a.originalIndex - b.originalIndex));
    const map = {};
    sorted.forEach((item, rankIdx) => {
      let tier = 'POMOCNICZY';
      if (rankIdx < 2 && item.weight >= 60) tier = 'DOMINUJĄCY';
      else if (item.weight >= 42) tier = 'AKTYWNY';
      map[item.key] = {
        rank: rankIdx + 1,
        tier,
        weight: parseFloat(item.weight.toFixed(1))
      };
    });
    return map;
  }

  capturePromptMutation({
    source = 'Doświadczenie',
    triggerType = 'dialog',
    reason = 'Aktualizacja priorytetów instrukcji systemowej.',
    prevPriorities = null,
    prevRanks = null,
    prevPrompt = null,
    deltas = null
  } = {}) {
    const snapPriorities = prevPriorities ? { ...prevPriorities } : { ...this.priorities };
    const snapRanks = prevRanks || this._buildRanksMap(snapPriorities);
    const snapPrompt = typeof prevPrompt === 'string' ? prevPrompt : this.currentCompiledPrompt;

    this.previousPrioritiesSnapshot = snapPriorities;
    this.previousRanksSnapshot = snapRanks;
    this.previousCompiledPrompt = snapPrompt;
    this.currentCompiledPrompt = this.compileSystemPromptDirectives();
    this.promptRevision += 1;

    const lineDiff = this._buildPromptLineDiff({
      prevPrompt: snapPrompt,
      prevPriorities: snapPriorities,
      prevRanks: snapRanks
    });

    const changedLinesCount = lineDiff.filter(l => l.status !== 'unchanged').length;
    const promotedAxes = lineDiff
      .filter(l => l.status === 'promoted' || (l.delta > 0.25 && l.axisKey))
      .map(l => l.shortLabel || l.label)
      .filter(Boolean)
      .slice(0, 3);

    const entry = {
      revision: this.promptRevision,
      timestamp: Date.now(),
      triggerType,
      source,
      reason,
      charCount: this.currentCompiledPrompt.length,
      charDelta: this.currentCompiledPrompt.length - snapPrompt.length,
      promotedAxes,
      changedLinesCount,
      deltas: deltas ? { ...deltas } : { ...this.lastPriorityDeltas }
    };

    this.promptMutationLog.unshift(entry);
    if (this.promptMutationLog.length > 20) {
      this.promptMutationLog.length = 20;
    }
    return entry;
  }

  async recordExperience({
    type = 'dialog',
    category = null,
    triggerText = '',
    decisionSummary = '',
    rationale = '',
    domain = 'Ogólna',
    outcomeQuality = 0.85,
    salienceScore = null,
    vitalitySnapshot = null,
    hadKnowledge = false,
    pinned = false
  } = {}) {
    const resolvedCategory = category || (
      ['petting', 'boop', 'salto', 'breed', 'sleep', 'interrupt'].includes(type) ? 'simulation' : 'dialog'
    );

    const computedSalience = typeof salienceScore === 'number'
      ? clamp(salienceScore, 0.1, 1.0)
      : type === 'petting'
        ? 0.32
        : type === 'boop'
          ? 0.42
          : type === 'salto'
            ? 0.62
            : type === 'interrupt'
              ? 0.78
              : hadKnowledge || type === 'workflow' || type === 'browser_extraction'
                ? 0.88
                : 0.72;

    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    let deltas = createZeroDeltas();
    if (this.autoPriorityAdaptation) {
      deltas = this.evaluatePriorityDeltas({
        type,
        triggerText,
        domain,
        outcomeQuality,
        hadKnowledge
      });

      for (const ax of SYSTEM_PRIORITY_AXES) {
        const k = ax.key;
        if (!this.priorityLocks[k]) {
          this.priorities[k] = parseFloat(clamp(this.priorities[k] + deltas[k], 10, 99).toFixed(1));
        }
        this.lastPriorityDeltas[k] = deltas[k];
      }
    } else {
      this.lastPriorityDeltas = createZeroDeltas();
    }

    const conf = this.getConfidenceMetrics();
    const recordInput = {
      timestamp: Date.now(),
      triggerType: type,
      category: resolvedCategory,
      triggerText: triggerText || type,
      decisionSummary: decisionSummary || `Podjęto decyzję adaptacyjną dla sygnału ${type}.`,
      rationale: rationale || 'Aktualizacja kontekstu doświadczeń i wyważenie priorytetów.',
      domain: domain || 'Ogólna',
      outcomeQuality,
      salienceScore: parseFloat(computedSalience.toFixed(2)),
      priorityDeltas: deltas,
      neuroSnapshot: {
        epoch: this.neuroModel.generationEpoch,
        confidencePct: conf.confidencePct,
        pulseHz: conf.pulseHz,
        stageLabel: conf.stageLabel,
        warmth: Math.round(this.neuroModel.weights.warmth * 100),
        curiosity: Math.round(this.neuroModel.weights.curiosity * 100)
      },
      vitalitySnapshot: vitalitySnapshot ? {
        joy: Math.round((vitalitySnapshot.emotion?.joy ?? 0.85) * 100),
        stress: Math.round((vitalitySnapshot.physics?.overallStress ?? 0.1) * 100)
      } : null,
      pinned: Boolean(pinned),
      condensed: false,
      condensedCount: 1
    };

    const localShadow = { ...recordInput, id: `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, _localOnly: true };
    this.cachedExperiences.unshift(localShadow);
    if (this.cachedExperiences.length > 120) {
      this.cachedExperiences.length = 120;
    }
    this.experiencesTotal += 1;

    this.capturePromptMutation({
      source: String(type).toUpperCase(),
      triggerType: type,
      reason: recordInput.decisionSummary,
      prevPriorities,
      prevRanks,
      prevPrompt,
      deltas
    });

    // Wyzwól lub przygotuj trigger ekspresji twarzy 3D w trybie AR na bazie zdobytego doświadczenia
    const isContinuousPetting = type === 'petting';
    const arTriggerPayload = this.triggerARFacialExpressionFromExperiences({
      latestExperience: localShadow,
      deltas,
      reason: recordInput.decisionSummary,
      forceTrigger: false,
      bypassCooldown: !isContinuousPetting
    });

    this.notifyExperienceSubscribers();

    // Asynchroniczny trwały zapis do IndexedDB
    try {
      await this.persistPrioritiesToDB();
      const saved = await ekotoneMemoryDB.addExperience(recordInput);
      if (saved && saved.id !== undefined) {
        const idx = this.cachedExperiences.findIndex(item => item.id === localShadow.id);
        if (idx !== -1) {
          this.cachedExperiences[idx] = saved;
        }
      }

      if (this.experiencesTotal % 12 === 0 || this.cachedExperiences.filter(e => !e.pinned && e.category === 'simulation').length > 60) {
        const condRes = await ekotoneMemoryDB.condenseRoutineExperiences({ threshold: 60, batchSize: 30 });
        if (condRes && condRes.condensed) {
          await this.refreshExperiencesFromDB();
        }
      }
      this.notifyExperienceSubscribers();
    } catch {}

    return {
      record: localShadow,
      priorityDeltas: deltas,
      priorities: { ...this.priorities },
      compiledDirectives: this.currentCompiledPrompt,
      promptRevision: this.promptRevision,
      arExpressionTrigger: arTriggerPayload
    };
  }

  async refreshExperiencesFromDB() {
    try {
      const list = await ekotoneMemoryDB.getExperiences({ limit: 120 });
      if (Array.isArray(list)) {
        this.cachedExperiences = list;
        this.experiencesTotal = Math.max(this.experiencesTotal, list.length);
        this.currentCompiledPrompt = this.compileSystemPromptDirectives();
        this.notifyExperienceSubscribers();
      }
    } catch {}
  }

  async persistPrioritiesToDB() {
    try {
      await ekotoneMemoryDB.saveSystemPrioritiesState({
        priorities: this.priorities,
        priorityLocks: this.priorityLocks,
        lastPriorityDeltas: this.lastPriorityDeltas,
        trajectoryBias: this.trajectoryBias,
        autoPriorityAdaptation: this.autoPriorityAdaptation,
        experiencesTotal: this.experiencesTotal
      });
    } catch {}
  }

  getRankedPriorities() {
    return SYSTEM_PRIORITY_AXES
      .map((ax, idx) => {
        const weight = Number(this.priorities[ax.key] ?? ax.defaultWeight);
        return {
          ...ax,
          weight: parseFloat(weight.toFixed(1)),
          locked: Boolean(this.priorityLocks[ax.key]),
          lastDelta: Number(this.lastPriorityDeltas[ax.key] || 0),
          originalIndex: idx
        };
      })
      .sort((a, b) => (b.weight - a.weight) || (a.originalIndex - b.originalIndex))
      .map((item, rankIdx) => {
        let tier = 'POMOCNICZY';
        if (rankIdx < 2 && item.weight >= 60) tier = 'DOMINUJĄCY';
        else if (item.weight >= 42) tier = 'AKTYWNY';
        return {
          ...item,
          rank: rankIdx + 1,
          tier
        };
      });
  }

  compileSystemPromptDirectivesWithMeta({ maxChars = 1050, userName = '' } = {}) {
    const ranked = this.getRankedPriorities();
    const biasObj = TRAJECTORY_BIASES[this.trajectoryBias] || TRAJECTORY_BIASES.adaptive;
    const dominant = ranked.filter(r => r.tier === 'DOMINUJĄCY');
    const active = ranked.filter(r => r.tier === 'AKTYWNY').slice(0, 2);

    const structuredLines = [
      {
        id: 'header',
        kind: 'header',
        axisKey: null,
        tier: 'NAGŁÓWEK',
        label: 'Nagłówek Trajektorii',
        shortLabel: 'Nagłówek',
        weight: null,
        locked: false,
        text: `Priorytety Systemowe Ekotone (Trajektoria: ${biasObj.label} · Doświadczeń: ${this.experiencesTotal}):`
      }
    ];

    for (const d of dominant) {
      structuredLines.push({
        id: `axis:${d.key}`,
        kind: 'directive',
        axisKey: d.key,
        tier: 'DOMINUJĄCY',
        label: d.label,
        shortLabel: d.shortLabel,
        weight: d.weight,
        rank: d.rank,
        locked: d.locked,
        text: `• [DOMINUJĄCY · ${d.label} ${Math.round(d.weight)}%] ${d.directiveHigh}`
      });
    }
    for (const a of active) {
      structuredLines.push({
        id: `axis:${a.key}`,
        kind: 'directive',
        axisKey: a.key,
        tier: 'AKTYWNY',
        label: a.label,
        shortLabel: a.shortLabel,
        weight: a.weight,
        rank: a.rank,
        locked: a.locked,
        text: `• [AKTYWNY · ${a.label} ${Math.round(a.weight)}%] ${a.directiveBalanced}`
      });
    }

    // Wybór maksymalnie 3 kluczowych decyzji (najpierw przypięte, potem wysoka istotność)
    const keyDecisions = [...this.cachedExperiences]
      .sort((a, b) => {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
        if ((b.salienceScore || 0) !== (a.salienceScore || 0)) return (b.salienceScore || 0) - (a.salienceScore || 0);
        return (b.timestamp || 0) - (a.timestamp || 0);
      })
      .slice(0, 3);

    if (keyDecisions.length > 0) {
      const decSummary = keyDecisions
        .map(d => `[${d.triggerType}] ${d.decisionSummary}`)
        .join(' | ');
      structuredLines.push({
        id: 'decisions',
        kind: 'decisions',
        axisKey: null,
        tier: 'DECYZJE',
        label: 'Kontekst Decyzji',
        shortLabel: 'Decyzje',
        weight: null,
        locked: false,
        text: `Ostatnie kluczowe decyzje z doświadczeń${userName ? ` (${userName})` : ''}: ${decSummary}`
      });
    }

    let compiled = structuredLines.map(l => l.text).join('\n');
    if (compiled.length > maxChars) {
      compiled = compiled.slice(0, maxChars - 1).trimEnd() + '…';
    }

    return { compiled, structuredLines };
  }

  /**
   * Kompiluje bieżące priorytety oraz kluczowe zapamiętane decyzje do bloku instrukcji systemowej AI.
   */
  compileSystemPromptDirectives({ maxChars = 1050, userName = '' } = {}) {
    return this.compileSystemPromptDirectivesWithMeta({ maxChars, userName }).compiled;
  }

  _buildPromptLineDiff({
    prevPrompt = this.previousCompiledPrompt,
    prevPriorities = this.previousPrioritiesSnapshot,
    prevRanks = this.previousRanksSnapshot
  } = {}) {
    const { structuredLines } = this.compileSystemPromptDirectivesWithMeta();
    const prevLinesRaw = String(prevPrompt || '').split('\n').filter(Boolean);

    return structuredLines.map((line, idx) => {
      let previousText = null;
      if (line.kind === 'header') {
        previousText = prevLinesRaw.find(p => p.startsWith('Priorytety Systemowe Ekotone')) || null;
      } else if (line.kind === 'decisions') {
        previousText = prevLinesRaw.find(p => p.startsWith('Ostatnie kluczowe decyzje')) || null;
      } else if (line.axisKey) {
        previousText = prevLinesRaw.find(p => p.includes(`· ${line.label} `)) || null;
      } else {
        previousText = prevLinesRaw[idx] || null;
      }

      const prevWeight = line.axisKey ? Number(prevPriorities?.[line.axisKey] ?? line.weight) : null;
      const delta = line.axisKey ? parseFloat((line.weight - prevWeight).toFixed(1)) : 0;
      const prevRankObj = line.axisKey ? prevRanks?.[line.axisKey] : null;
      const rankShift = (line.axisKey && prevRankObj) ? (prevRankObj.rank - line.rank) : 0;
      const tierChangedUp = Boolean(
        line.axisKey &&
        prevRankObj &&
        ((prevRankObj.tier === 'POMOCNICZY' && line.tier !== 'POMOCNICZY') ||
         (prevRankObj.tier === 'AKTYWNY' && line.tier === 'DOMINUJĄCY'))
      );
      const tierChangedDown = Boolean(
        line.axisKey &&
        prevRankObj &&
        prevRankObj.tier === 'DOMINUJĄCY' &&
        line.tier === 'AKTYWNY'
      );

      let status = 'unchanged';
      let statusTag = 'STABILNA';

      if (line.locked) {
        status = 'locked';
        statusTag = 'LOCKED';
      } else if (!previousText) {
        status = 'added';
        statusTag = 'NOWA';
      } else if (rankShift > 0 || tierChangedUp) {
        status = 'promoted';
        statusTag = 'AWANS';
      } else if (rankShift < 0 || tierChangedDown) {
        status = 'demoted';
        statusTag = 'SPADEK';
      } else if (previousText !== line.text || Math.abs(delta) >= 0.1) {
        status = 'modified';
        statusTag = 'ZMIANA';
      }

      return {
        ...line,
        prevWeight,
        delta,
        rankShift,
        previousText,
        status,
        statusTag
      };
    });
  }

  getPromptVisualizerModel() {
    const prevPriorities = this.previousPrioritiesSnapshot || this.priorities;
    const prevRanks = this.previousRanksSnapshot || this._buildRanksMap(prevPriorities);
    const rankedRaw = this.getRankedPriorities();
    const currentRanksMap = {};
    rankedRaw.forEach(item => { currentRanksMap[item.key] = item; });

    const radarAxes = SYSTEM_PRIORITY_AXES.map((ax, idx) => {
      const current = currentRanksMap[ax.key] || { weight: ax.defaultWeight, rank: idx + 1, tier: 'AKTYWNY', locked: false, lastDelta: 0 };
      const prevWeight = Number(prevPriorities[ax.key] ?? current.weight);
      const prevRank = Number(prevRanks[ax.key]?.rank ?? current.rank);
      return {
        key: ax.key,
        shortLabel: ax.shortLabel,
        label: ax.label,
        weight: current.weight,
        prevWeight: parseFloat(prevWeight.toFixed(1)),
        delta: parseFloat((current.weight - prevWeight).toFixed(1)),
        lastDelta: current.lastDelta,
        rank: current.rank,
        prevRank,
        rankShift: prevRank - current.rank,
        tier: current.tier,
        locked: current.locked,
        angleDeg: -90 + idx * 60
      };
    });

    const rankedAxes = rankedRaw.map(item => {
      const prevWeight = Number(prevPriorities[item.key] ?? item.weight);
      const prevRank = Number(prevRanks[item.key]?.rank ?? item.rank);
      return {
        ...item,
        prevWeight: parseFloat(prevWeight.toFixed(1)),
        prevRank,
        rankShift: prevRank - item.rank
      };
    });

    const lineDiff = this._buildPromptLineDiff({
      prevPrompt: this.previousCompiledPrompt,
      prevPriorities,
      prevRanks
    });

    const compiledPrompt = this.currentCompiledPrompt || this.compileSystemPromptDirectives();
    const biasMeta = TRAJECTORY_BIASES[this.trajectoryBias] || TRAJECTORY_BIASES.adaptive;

    return {
      revision: this.promptRevision,
      trajectoryBias: this.trajectoryBias,
      trajectoryLabel: biasMeta.label,
      autoPriorityAdaptation: this.autoPriorityAdaptation,
      experiencesTotal: Math.max(this.experiencesTotal, this.cachedExperiences.length),
      currentPrompt: compiledPrompt,
      previousPrompt: this.previousCompiledPrompt || compiledPrompt,
      charCount: compiledPrompt.length,
      maxChars: 1050,
      radarAxes,
      rankedAxes,
      lineDiff,
      mutationLog: [...this.promptMutationLog],
      latestMutation: this.promptMutationLog[0] || null
    };
  }

  async setPriorityWeight(key, weight) {
    if (this.priorities[key] === undefined) return;
    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    const clamped = parseFloat(clamp(Number(weight) || 50, 10, 99).toFixed(1));
    const deltaVal = parseFloat((clamped - this.priorities[key]).toFixed(1));
    this.lastPriorityDeltas[key] = deltaVal;
    this.priorities[key] = clamped;

    const axMeta = SYSTEM_PRIORITY_AXES.find(a => a.key === key);
    this.capturePromptMutation({
      source: 'SUWAK',
      triggerType: 'manual_weight',
      reason: `Ręczna regulacja wagi „${axMeta?.shortLabel || key}” do ${Math.round(clamped)}%.`,
      prevPriorities,
      prevRanks,
      prevPrompt,
      deltas: { ...createZeroDeltas(), [key]: deltaVal }
    });

    this.triggerARFacialExpressionFromExperiences({
      deltas: { ...createZeroDeltas(), [key]: deltaVal },
      reason: `Korekta priorytetu „${axMeta?.shortLabel || key}” do ${Math.round(clamped)}%.`,
      bypassCooldown: true
    });

    this.notifyExperienceSubscribers();
    await this.persistPrioritiesToDB();
  }

  async togglePriorityLock(key) {
    if (this.priorityLocks[key] === undefined) return false;
    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    this.priorityLocks[key] = !this.priorityLocks[key];
    const axMeta = SYSTEM_PRIORITY_AXES.find(a => a.key === key);
    this.capturePromptMutation({
      source: 'BLOKADA',
      triggerType: 'lock_toggle',
      reason: `${this.priorityLocks[key] ? 'Zablokowano' : 'Odblokowano'} mutacje osi „${axMeta?.shortLabel || key}”.`,
      prevPriorities,
      prevRanks,
      prevPrompt
    });

    this.notifyExperienceSubscribers();
    await this.persistPrioritiesToDB();
    return this.priorityLocks[key];
  }

  async setTrajectoryBias(biasId) {
    if (!TRAJECTORY_BIASES[biasId]) return;
    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    this.trajectoryBias = biasId;
    this.capturePromptMutation({
      source: 'TRAJEKTORIA',
      triggerType: 'trajectory',
      reason: `Przełączono kierunek rozwoju na: ${TRAJECTORY_BIASES[biasId].label}.`,
      prevPriorities,
      prevRanks,
      prevPrompt
    });

    this.triggerARFacialExpressionFromExperiences({
      reason: `Trajektoria AR: ${TRAJECTORY_BIASES[biasId].label}.`,
      bypassCooldown: true
    });

    this.notifyExperienceSubscribers();
    await this.persistPrioritiesToDB();
  }

  async setAutoPriorityAdaptation(enabled) {
    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    this.autoPriorityAdaptation = Boolean(enabled);
    this.capturePromptMutation({
      source: 'TRYB ADAPTACJI',
      triggerType: 'adaptation_mode',
      reason: this.autoPriorityAdaptation
        ? 'Wznowiono automatyczną ewolucję instrukcji systemowej.'
        : 'Wstrzymano automatyczną adaptację priorytetów.',
      prevPriorities,
      prevRanks,
      prevPrompt
    });

    this.notifyExperienceSubscribers();
    await this.persistPrioritiesToDB();
    return this.autoPriorityAdaptation;
  }

  async toggleExperiencePin(id) {
    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    const updated = await ekotoneMemoryDB.toggleExperiencePin(id);
    if (updated) {
      const idx = this.cachedExperiences.findIndex(item => item.id === id);
      if (idx !== -1) this.cachedExperiences[idx] = updated;
      this.capturePromptMutation({
        source: 'PRZYPIĘCIE',
        triggerType: 'pin_toggle',
        reason: updated.pinned
          ? `Przypięto decyzję „${updated.triggerType}” do priorytetowego kontekstu promptu.`
          : `Odpięto decyzję „${updated.triggerType}” z priorytetowego kontekstu.`,
        prevPriorities,
        prevRanks,
        prevPrompt
      });
      this.notifyExperienceSubscribers();
    }
    return updated;
  }

  async deleteExperienceById(id) {
    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    const ok = await ekotoneMemoryDB.deleteExperience(id);
    this.cachedExperiences = this.cachedExperiences.filter(item => item.id !== id);
    this.capturePromptMutation({
      source: 'USUNIĘCIE',
      triggerType: 'delete_experience',
      reason: 'Przeliczono instrukcję systemową po usunięciu wpisu doświadczenia.',
      prevPriorities,
      prevRanks,
      prevPrompt
    });
    this.notifyExperienceSubscribers();
    return ok;
  }

  async condenseExperiencesNow() {
    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    const res = await ekotoneMemoryDB.condenseRoutineExperiences({ threshold: 10, batchSize: 30 });
    await this.refreshExperiencesFromDB();
    if (res && res.condensed) {
      this.capturePromptMutation({
        source: 'KONDENSACJA',
        triggerType: 'condense',
        reason: `Skondensowano ${res.condensedCount || 0} rutynowych interakcji w pamięć długotrwałą.`,
        prevPriorities,
        prevRanks,
        prevPrompt
      });
      this.notifyExperienceSubscribers();
    }
    return res;
  }

  async resetExperiencesAndPriorities({ keepHistory = false } = {}) {
    const prevPriorities = { ...this.priorities };
    const prevRanks = this._buildRanksMap(prevPriorities);
    const prevPrompt = this.currentCompiledPrompt;

    this.priorities = createDefaultPriorities();
    this.priorityLocks = createDefaultLocks();
    this.lastPriorityDeltas = createZeroDeltas();
    this.trajectoryBias = 'adaptive';
    if (!keepHistory) {
      this.cachedExperiences = [];
      this.experiencesTotal = 0;
      await ekotoneMemoryDB.clearExperiences();
    }
    this.capturePromptMutation({
      source: 'RESET',
      triggerType: 'reset',
      reason: 'Przywrócono fabryczną kalibrację priorytetów instrukcji systemowej.',
      prevPriorities,
      prevRanks,
      prevPrompt
    });
    this.triggerARFacialExpressionFromExperiences({
      reason: 'Przywrócono domyślną ekspresję twarzy AR.',
      bypassCooldown: true
    });
    await this.persistPrioritiesToDB();
    this.notifyExperienceSubscribers();
  }

  // --- TRIGGER EKSPRESJI TWARZY EKOTONE W TRYBIE AR (ZESTAWY ANIMACJI 3D) ---

  subscribeARExpression(fn) {
    if (typeof fn !== 'function') return () => {};
    this.arExpressionCallbacks.add(fn);
    return () => this.arExpressionCallbacks.delete(fn);
  }

  setARExpressionCallback(fn) {
    return this.subscribeARExpression(fn);
  }

  setARModeActive(active) {
    const next = Boolean(active);
    const changed = this.arModeActive !== next;
    this.arModeActive = next;
    if (next) {
      this.triggerARFacialExpressionFromExperiences({
        reason: 'Aktywowano tryb AR · synchronizacja mimiki 3D ze zdobytych doświadczeń.',
        bypassCooldown: true
      });
    } else if (changed) {
      this.arExpressionCallbacks.forEach(fn => {
        try {
          fn({
            arModeActive: false,
            cleared: true,
            setId: null,
            animationSet: []
          });
        } catch {}
      });
    }
    this.notifyExperienceSubscribers();
    return this.arModeActive;
  }

  resolveARExpressionFromExperiences({ latestExperience = null, deltas = null } = {}) {
    const ranked = this.getRankedPriorities();
    const scoreByAxis = {};
    for (const item of ranked) {
      scoreByAxis[item.key] = item.weight * 0.68;
    }

    // Wkład z przypiętych i ostatnich skondensowanych/kluczowych doświadczeń
    const recent = this.cachedExperiences.slice(0, 12);
    for (const exp of recent) {
      const expDeltas = exp?.priorityDeltas || {};
      const salience = clamp(Number(exp?.salienceScore) || 0.6, 0.2, 1.0);
      const pinBoost = exp?.pinned ? 1.85 : 1.0;
      for (const ax of SYSTEM_PRIORITY_AXES) {
        const dVal = Number(expDeltas[ax.key]) || 0;
        if (dVal > 0) {
          scoreByAxis[ax.key] += dVal * 2.4 * salience * pinBoost;
        }
      }
    }

    // Silny reaktywny impuls z bieżącego bodźca (jeśli delta lub typ wyzwalacza jest wyraźny)
    const activeDeltas = deltas || latestExperience?.priorityDeltas || this.lastPriorityDeltas;
    if (activeDeltas) {
      for (const ax of SYSTEM_PRIORITY_AXES) {
        const dVal = Number(activeDeltas[ax.key]) || 0;
        if (dVal > 0) {
          scoreByAxis[ax.key] += dVal * 12.5;
        }
      }
    }

    // Specjalne mapowanie typu zdarzenia na profil twarzy 3D
    const tType = latestExperience?.triggerType;
    if (tType === 'interrupt') scoreByAxis.concisePrecision = (scoreByAxis.concisePrecision || 0) + 18;
    if (tType === 'salto' || tType === 'boop') scoreByAxis.playfulVitality = (scoreByAxis.playfulVitality || 0) + 15;
    if (tType === 'petting') scoreByAxis.empathyBond = (scoreByAxis.empathyBond || 0) + 12;
    if (tType === 'browser_extraction' || tType === 'workflow') scoreByAxis.knowledgeDepth = (scoreByAxis.knowledgeDepth || 0) + 14;

    let bestAxisKey = ranked[0]?.key || 'empathyBond';
    let bestScore = -Infinity;
    for (const ax of SYSTEM_PRIORITY_AXES) {
      const sc = Number(scoreByAxis[ax.key] || 0);
      if (sc > bestScore) {
        bestScore = sc;
        bestAxisKey = ax.key;
      }
    }

    const chosenSet =
      Object.values(AR_EXPRESSION_ANIMATION_SETS).find(s => s.axisKey === bestAxisKey) ||
      AR_EXPRESSION_ANIMATION_SETS.empatheticWarmth;

    const conf = this.getConfidenceMetrics();
    const maturityBoost = clamp(Math.log10(Math.max(1, this.experiencesTotal) + 1) * 0.14, 0, 0.24);
    const intensity = parseFloat(clamp(0.76 + maturityBoost + (conf.confidence || 0.2) * 0.2, 0.72, 1.25).toFixed(2));
    const axisObj = ranked.find(a => a.key === bestAxisKey) || ranked[0];

    return {
      setId: chosenSet.id,
      label: chosenSet.label,
      description: chosenSet.description,
      dominantAxis: bestAxisKey,
      axisLabel: axisObj?.label || bestAxisKey,
      axisWeight: axisObj?.weight || 60,
      animationSet: [...chosenSet.animationSet],
      irisHex: chosenSet.irisHex,
      intensity,
      durationSec: chosenSet.durationSec
    };
  }

  triggerARFacialExpressionFromExperiences({
    latestExperience = null,
    deltas = null,
    reason = '',
    forceTrigger = false,
    bypassCooldown = false
  } = {}) {
    const now = Date.now();
    const resolved = this.resolveARExpressionFromExperiences({ latestExperience, deltas });

    if (!bypassCooldown && !forceTrigger && now - this.lastARTriggerAt < 1400) {
      return {
        ...resolved,
        throttled: true,
        arModeActive: this.arModeActive,
        appliedInAR: false
      };
    }

    const shouldApply3D = Boolean(this.arModeActive || forceTrigger);
    if (shouldApply3D) {
      this.lastARTriggerAt = now;
    }

    const payload = {
      ...resolved,
      triggerReason: reason || latestExperience?.decisionSummary || `Wybrano profil mimiki AR z ${this.experiencesTotal} doświadczeń.`,
      triggeredAt: now,
      experiencesCount: Math.max(this.experiencesTotal, this.cachedExperiences.length),
      arModeActive: this.arModeActive,
      forceTrigger: Boolean(forceTrigger),
      appliedInAR: shouldApply3D
    };

    this.activeARExpression = payload;
    this.arExpressionHistory.unshift({
      setId: payload.setId,
      label: payload.label,
      axisLabel: payload.axisLabel,
      animationSet: payload.animationSet,
      appliedInAR: shouldApply3D,
      triggeredAt: now,
      reason: payload.triggerReason
    });
    if (this.arExpressionHistory.length > 16) {
      this.arExpressionHistory.length = 16;
    }

    if (shouldApply3D) {
      this.arExpressionCallbacks.forEach(fn => {
        try { fn(payload); } catch {}
      });
    }

    return payload;
  }

  getARExpressionTelemetry() {
    const staged = this.resolveARExpressionFromExperiences();
    return {
      arModeActive: this.arModeActive,
      activeExpression: this.activeARExpression,
      stagedExpression: staged,
      history: [...this.arExpressionHistory],
      availableSets: AR_EXPRESSION_ANIMATION_SETS
    };
  }

  getExperienceTelemetry() {
    const rankedAxes = this.getRankedPriorities();
    const pinnedCount = this.cachedExperiences.filter(e => e.pinned).length;
    const condensedCount = this.cachedExperiences.filter(e => e.condensed).length;
    return {
      trajectoryBias: this.trajectoryBias,
      trajectoryMeta: TRAJECTORY_BIASES[this.trajectoryBias] || TRAJECTORY_BIASES.adaptive,
      autoPriorityAdaptation: this.autoPriorityAdaptation,
      priorities: { ...this.priorities },
      priorityLocks: { ...this.priorityLocks },
      lastPriorityDeltas: { ...this.lastPriorityDeltas },
      rankedAxes,
      experiencesTotal: Math.max(this.experiencesTotal, this.cachedExperiences.length),
      pinnedCount,
      condensedCount,
      recentExperiences: [...this.cachedExperiences],
      compiledPromptPreview: this.currentCompiledPrompt || this.compileSystemPromptDirectives(),
      promptVisualizer: this.getPromptVisualizerModel(),
      arExpression: this.getARExpressionTelemetry()
    };
  }

  createSystemPromptVisualizer(container, options = {}) {
    return new SystemPromptPriorityVisualizer(this, container, options);
  }

  subscribeExperiences(fn) {
    this.experienceListeners.add(fn);
    return () => this.experienceListeners.delete(fn);
  }

  notifyExperienceSubscribers() {
    this.recomputeConsciousnessResonance();
    const telemetry = this.getExperienceTelemetry();
    this.experienceListeners.forEach(fn => {
      try { fn(telemetry); } catch {}
    });
    this.notifyVoiceModulationSubscribers();
  }

  // --- MODUŁ MODULACJI EMOCJONALNEJ GŁOSU & EMOCJONALNY REZONANS MAPY ŚWIADOMOŚCI ---

  syncConsciousnessKnowledgeNodes({ semanticFacts = null, encyclopedia = null, dictionary = null } = {}) {
    if (Array.isArray(semanticFacts)) this.cachedKnowledgeForGraph.semanticFacts = semanticFacts;
    if (Array.isArray(encyclopedia)) this.cachedKnowledgeForGraph.encyclopedia = encyclopedia;
    if (Array.isArray(dictionary)) this.cachedKnowledgeForGraph.dictionary = dictionary;
    const graph = this.recomputeConsciousnessResonance();
    this.notifyVoiceModulationSubscribers();
    return graph;
  }

  recomputeConsciousnessResonance() {
    const graph = buildConsciousnessGraphModel({
      experiences: this.cachedExperiences || [],
      semanticFacts: this.cachedKnowledgeForGraph.semanticFacts || [],
      encyclopedia: this.cachedKnowledgeForGraph.encyclopedia || [],
      dictionary: this.cachedKnowledgeForGraph.dictionary || [],
      rankedPriorities: this.getRankedPriorities()
    });
    this.consciousnessGraphCache = graph;
    return graph;
  }

  getConsciousnessGraphModel(overrides = null) {
    if (overrides) {
      return buildConsciousnessGraphModel({
        experiences: this.cachedExperiences || [],
        semanticFacts: overrides.semanticFacts || this.cachedKnowledgeForGraph.semanticFacts || [],
        encyclopedia: overrides.encyclopedia || this.cachedKnowledgeForGraph.encyclopedia || [],
        dictionary: overrides.dictionary || this.cachedKnowledgeForGraph.dictionary || [],
        rankedPriorities: this.getRankedPriorities(),
        maxExperiences: overrides.maxExperiences || 14,
        maxFacts: overrides.maxFacts || 16
      });
    }
    if (!this.consciousnessGraphCache) {
      return this.recomputeConsciousnessResonance();
    }
    return this.consciousnessGraphCache;
  }

  getEmotionalResonanceMetrics() {
    const graph = this.getConsciousnessGraphModel();
    const st = graph.stats;
    return {
      enabled: this.resonanceEnabled,
      gain: this.resonanceGain,
      ...st,
      effectivePitchOffset: this.resonanceEnabled
        ? parseFloat((st.pitchResonanceOffset * this.resonanceGain).toFixed(3))
        : 0,
      effectiveRateOffset: this.resonanceEnabled
        ? parseFloat((st.rateResonanceOffset * this.resonanceGain).toFixed(3))
        : 0,
      effectiveFormantHz: this.resonanceEnabled
        ? Math.round(st.formantResonanceHz * this.resonanceGain)
        : 0
    };
  }

  resolveEmotionState(emotionContext = null, textHint = '') {
    if (this.manualEmotionOverride && VOICE_EMOTION_PROFILES[this.manualEmotionOverride]) {
      this.activeEmotionId = this.manualEmotionOverride;
      return VOICE_EMOTION_PROFILES[this.manualEmotionOverride];
    }

    const ctx = {
      ...this.lastEmotionContext,
      ...(emotionContext || {})
    };
    const joy = clamp(Number(ctx.joy ?? 0.85), 0, 1);
    const stress = clamp(Number(ctx.stress ?? 0.1), 0, 1);
    const liveliness = clamp(Number(ctx.liveliness ?? 0.85), 0, 1);
    const calm = clamp(Number(ctx.calm ?? 0.75), 0, 1);
    const empathy = clamp(Number(ctx.empathy ?? 0.88), 0, 1);
    const isSleeping = Boolean(ctx.isSleeping);
    const lowerText = String(textHint || ctx.replyText || ctx.userText || '').toLowerCase();

    const scores = {
      curious: 0.36 + (this.neuroModel.weights.curiosity - 0.5) * 0.7,
      joyful: 0.34 + (joy - 0.5) * 0.65 + (liveliness - 0.5) * 0.3,
      tender: 0.30 + (empathy - 0.6) * 0.55 + (this.neuroModel.weights.warmth - 0.5) * 0.5,
      alert: 0.18 + stress * 0.85,
      calm: 0.28 + (calm - 0.5) * 0.55 + (isSleeping ? 0.8 : 0),
      reflective: 0.25 + (this.neuroModel.weights.resonance - 0.5) * 0.5
    };

    if (ctx.hadKnowledge || /\b(dlaczego|jak|czym|ciekaw|odkry|kosmos|encykloped|fakty|pytani|\?)\b/.test(lowerText)) {
      scores.curious += 0.42;
    }
    if (/!|\b(super|wspanial|hura|ekstra|salto|radosc|radość|ciesz[ęe]|brawo|gwiazd)\b/.test(lowerText)) {
      scores.joyful += 0.38;
    }
    if (/\b(dziękuj|dziekuj|przyjaciel|kocham|blisk|ciepł|ciepl|mił|mil|serce|mrucz)\b/.test(lowerText)) {
      scores.tender += 0.44;
    }
    if (/\b(uwaga|alarm|bezpieczeń|bezpieczen|pin|znak|hmac|ostrzeż|przerwij)\b/.test(lowerText)) {
      scores.alert += 0.45;
    }
    if (/\.\.\.|…|\b(zastanawiam|świadomoś|swiadomos|filozofi|sens|wszechświat|wszechswiat|pamięć|pamiec)\b/.test(lowerText)) {
      scores.reflective += 0.40;
    }

    const arId = this.activeARExpression?.setId;
    if (arId === 'scholarlyCuriosity' || arId === 'proactiveAlert') scores.curious += 0.28;
    if (arId === 'playfulSpark') scores.joyful += 0.26;
    if (arId === 'empatheticWarmth') scores.tender += 0.26;
    if (arId === 'sentinelVigilance') scores.alert += 0.32;
    if (arId === 'conciseFocus') scores.reflective += 0.18;

    const resonance = this.getEmotionalResonanceMetrics();
    if (resonance.relationIntensity >= 0.45) {
      if (resonance.dominantAxisKey === 'knowledgeDepth' || resonance.dominantAxisKey === 'proactiveInitiative') {
        scores.curious += 0.22 * resonance.relationIntensity;
      } else if (resonance.dominantAxisKey === 'empathyBond') {
        scores.tender += 0.22 * resonance.relationIntensity;
      } else if (resonance.dominantAxisKey === 'playfulVitality') {
        scores.joyful += 0.22 * resonance.relationIntensity;
      } else if (resonance.dominantAxisKey === 'securityVigilance') {
        scores.alert += 0.22 * resonance.relationIntensity;
      }
    }

    let bestId = 'curious';
    let bestScore = -Infinity;
    for (const [k, sc] of Object.entries(scores)) {
      if (sc > bestScore) {
        bestScore = sc;
        bestId = k;
      }
    }

    this.activeEmotionId = bestId;
    return VOICE_EMOTION_PROFILES[bestId] || VOICE_EMOTION_PROFILES.curious;
  }

  updateEmotionalState(vitalityOrContext) {
    if (!vitalityOrContext) return this.getEmotionalVoiceTelemetry();
    const emo = vitalityOrContext.emotion || vitalityOrContext;
    const phys = vitalityOrContext.physics || vitalityOrContext;
    const nextCtx = {
      joy: typeof emo.joy === 'number' ? emo.joy : this.lastEmotionContext.joy,
      liveliness: typeof emo.liveliness === 'number' ? emo.liveliness : this.lastEmotionContext.liveliness,
      calm: typeof emo.calm === 'number' ? emo.calm : this.lastEmotionContext.calm,
      empathy: typeof emo.empathy === 'number' ? emo.empathy : this.lastEmotionContext.empathy,
      isSleeping: typeof emo.isSleeping === 'boolean' ? emo.isSleeping : this.lastEmotionContext.isSleeping,
      stress: typeof phys.overallStress === 'number' ? phys.overallStress : (typeof emo.stress === 'number' ? emo.stress : this.lastEmotionContext.stress)
    };
    const prevEmotion = this.activeEmotionId;
    this.lastEmotionContext = nextCtx;
    this.resolveEmotionState(nextCtx);
    if (prevEmotion !== this.activeEmotionId) {
      this.notifyVoiceModulationSubscribers();
    }
    return this.getEmotionalVoiceTelemetry();
  }

  setEmotionModulationEnabled(enabled) {
    this.emotionModulationEnabled = Boolean(enabled);
    this.saveEmotionModulationSettings();
    this.notifyVoiceModulationSubscribers();
    return this.emotionModulationEnabled;
  }

  setEmotionSensitivity(val) {
    this.emotionSensitivity = parseFloat(clamp(Number(val) ?? 1.0, 0.0, 2.0).toFixed(2));
    this.saveEmotionModulationSettings();
    this.notifyVoiceModulationSubscribers();
    return this.emotionSensitivity;
  }

  setManualEmotionOverride(emotionId = null) {
    if (emotionId && VOICE_EMOTION_PROFILES[emotionId]) {
      this.manualEmotionOverride = emotionId;
      this.activeEmotionId = emotionId;
    } else {
      this.manualEmotionOverride = null;
      this.resolveEmotionState(this.lastEmotionContext);
    }
    this.saveEmotionModulationSettings();
    this.notifyVoiceModulationSubscribers();
    return this.manualEmotionOverride;
  }

  setResonanceEnabled(enabled) {
    this.resonanceEnabled = Boolean(enabled);
    this.saveEmotionModulationSettings();
    this.notifyVoiceModulationSubscribers();
    return this.resonanceEnabled;
  }

  setResonanceGain(gain) {
    this.resonanceGain = parseFloat(clamp(Number(gain) ?? 1.0, 0.0, 1.5).toFixed(2));
    this.saveEmotionModulationSettings();
    this.notifyVoiceModulationSubscribers();
    return this.resonanceGain;
  }

  getEmotionalVoiceTelemetry() {
    const profile = VOICE_EMOTION_PROFILES[this.activeEmotionId] || VOICE_EMOTION_PROFILES.curious;
    const resonance = this.getEmotionalResonanceMetrics();
    const sens = this.emotionModulationEnabled ? this.emotionSensitivity : 0.0;
    const effectivePitch = parseFloat(clamp(
      this.pitch + profile.pitchDelta * sens + resonance.effectivePitchOffset,
      0.52,
      1.98
    ).toFixed(2));
    const effectiveRate = parseFloat(clamp(
      this.rate + profile.rateDelta * sens + resonance.effectiveRateOffset,
      0.55,
      1.85
    ).toFixed(2));

    return {
      enabled: this.emotionModulationEnabled,
      sensitivity: this.emotionSensitivity,
      manualOverride: this.manualEmotionOverride,
      activeEmotionId: profile.id,
      activeEmotion: profile,
      effectivePitch,
      effectiveRate,
      pitchDeltaTotal: parseFloat((effectivePitch - this.pitch).toFixed(2)),
      rateDeltaTotal: parseFloat((effectiveRate - this.rate).toFixed(2)),
      resonance,
      profiles: VOICE_EMOTION_PROFILES
    };
  }

  previewEmotionSpeech(emotionId, customText = null) {
    const prevOverride = this.manualEmotionOverride;
    const profile = VOICE_EMOTION_PROFILES[emotionId] || VOICE_EMOTION_PROFILES[this.activeEmotionId] || VOICE_EMOTION_PROFILES.curious;
    const phrase = customText || profile.sampleUtterance;
    this.manualEmotionOverride = profile.id;
    this.activeEmotionId = profile.id;
    this.notifyVoiceModulationSubscribers();
    this.speak(phrase, () => {
      this.manualEmotionOverride = prevOverride;
      this.resolveEmotionState(this.lastEmotionContext);
      this.notifyVoiceModulationSubscribers();
    }, { ...this.lastEmotionContext, replyText: phrase });
    return this.getEmotionalVoiceTelemetry();
  }

  subscribeVoiceModulation(fn) {
    if (typeof fn !== 'function') return () => {};
    this.voiceModulationListeners.add(fn);
    return () => this.voiceModulationListeners.delete(fn);
  }

  notifyVoiceModulationSubscribers() {
    const telemetry = this.getEmotionalVoiceTelemetry();
    this.voiceModulationListeners.forEach(fn => {
      try { fn(telemetry); } catch {}
    });
  }

  toggleSpeech(enable = null) {
    if (enable !== null) {
      this.speechEnabled = Boolean(enable);
    } else {
      this.speechEnabled = !this.speechEnabled;
    }

    if (!this.speechEnabled && this.isSpeaking) {
      this.interrupt('Głos wyłączony przez użytkownika');
    }

    this.saveSettings();
    this.notifySettingsChanged();
    return this.speechEnabled;
  }

  isSpeechEnabled() {
    return this.speechEnabled;
  }

  setSpeechCallbacks({ onMouthPhoneme, onSpeechState, onVoiceStateChange, onSettingsChange }) {
    if (onMouthPhoneme !== undefined) this.onMouthPhonemeCallback = onMouthPhoneme;
    if (onSpeechState !== undefined) this.onSpeechStateCallback = onSpeechState;
    if (onVoiceStateChange !== undefined) this.onVoiceStateChangeCallback = onVoiceStateChange;
    if (onSettingsChange !== undefined) this.onSettingsChangeCallback = onSettingsChange;
  }

  notifySettingsChanged() {
    if (this.onSettingsChangeCallback) {
      this.onSettingsChangeCallback({
        pitch: this.pitch,
        rate: this.rate,
        volume: this.volume,
        profile: this.currentProfile,
        speechEnabled: this.speechEnabled,
        purrEnabled: this.purrEnabled,
        chimesEnabled: this.chimesEnabled,
        bioHarmonicBedEnabled: this.bioHarmonicBedEnabled,
        preferredVoice: this.preferredVoice,
        neuro: this.getNeuroTelemetry()
      });
    }
  }

  setVoiceState(state) {
    this.voiceState = state;
    if (this.onVoiceStateChangeCallback) {
      this.onVoiceStateChangeCallback(state);
    }
  }

  setupGlobalShortcuts() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isSpeaking) {
        this.interrupt('Przerwano klawiszem Escape');
      }
    });
  }

  // --- 3D SPATIAL VOICE FIELD & STEREO TRIGGER ---

  setupSpatialAudioBus() {
    if (!this.audioCtx || this.spatialMasterGain) return;
    try {
      const ctx = this.audioCtx;
      if (ctx.listener) {
        try {
          if (ctx.listener.forwardX) {
            ctx.listener.positionX.value = 0;
            ctx.listener.positionY.value = 0;
            ctx.listener.positionZ.value = 0;
            ctx.listener.forwardX.value = 0;
            ctx.listener.forwardY.value = 0;
            ctx.listener.forwardZ.value = -1;
            ctx.listener.upX.value = 0;
            ctx.listener.upY.value = 1;
            ctx.listener.upZ.value = 0;
          } else if (typeof ctx.listener.setOrientation === 'function') {
            ctx.listener.setOrientation(0, 0, -1, 0, 1, 0);
          }
        } catch {}
      }

      if (typeof ctx.createPanner === 'function') {
        const panner = ctx.createPanner();
        try {
          panner.panningModel = 'HRTF';
        } catch {
          panner.panningModel = 'equalpower';
        }
        panner.distanceModel = 'inverse';
        panner.refDistance = 1;
        panner.maxDistance = 8;
        panner.rolloffFactor = 0.82;
        panner.coneInnerAngle = 360;
        panner.coneOuterAngle = 360;
        this.spatialPanner = panner;
      }

      if (typeof ctx.createBiquadFilter === 'function') {
        const occFilter = ctx.createBiquadFilter();
        occFilter.type = 'lowpass';
        occFilter.frequency.value = 18000;
        occFilter.Q.value = 0.7;
        this.spatialOcclusionFilter = occFilter;
      }

      if (typeof ctx.createStereoPanner === 'function') {
        const stereo = ctx.createStereoPanner();
        stereo.pan.value = 0;
        this.spatialStereoPanner = stereo;
      }

      const master = ctx.createGain();
      master.gain.value = 1.0;
      this.spatialMasterGain = master;

      let tail = null;
      const chain = [this.spatialPanner, this.spatialOcclusionFilter, this.spatialStereoPanner, this.spatialMasterGain].filter(Boolean);
      for (let i = 0; i < chain.length - 1; i++) {
        chain[i].connect(chain[i + 1]);
      }
      tail = chain[chain.length - 1];
      if (tail) {
        if (typeof ctx.createAnalyser === 'function') {
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.78;
          this.audioAnalyser = analyser;
          this.analyserTimeDomainBuf = new Uint8Array(analyser.fftSize);
          this.analyserFreqBuf = new Uint8Array(analyser.frequencyBinCount);
          tail.connect(analyser);
          analyser.connect(ctx.destination);
        } else {
          tail.connect(ctx.destination);
        }
      }

      this.applySpatialAudioNodes(true);
    } catch {}
  }

  getSpatialVoiceDestination() {
    if (!this.audioCtx) return null;
    if (!this.spatialMasterGain) {
      this.setupSpatialAudioBus();
    }
    return this.spatialPanner || this.spatialOcclusionFilter || this.spatialStereoPanner || this.spatialMasterGain || this.audioCtx.destination;
  }

  applySpatialAudioNodes(immediate = false) {
    if (!this.audioCtx) return;
    try {
      const now = this.audioCtx.currentTime || 0;
      const tau = immediate ? 0.028 : 0.085;
      const s = this.spatialState;

      if (this.spatialPanner) {
        if (this.spatialPanner.positionX) {
          this.spatialPanner.positionX.setTargetAtTime(s.x, now, tau);
          this.spatialPanner.positionY.setTargetAtTime(s.y, now, tau);
          this.spatialPanner.positionZ.setTargetAtTime(s.z, now, tau);
        } else if (typeof this.spatialPanner.setPosition === 'function') {
          this.spatialPanner.setPosition(s.x, s.y, s.z);
        }
      }
      if (this.spatialOcclusionFilter && this.spatialOcclusionFilter.frequency) {
        this.spatialOcclusionFilter.frequency.setTargetAtTime(clamp(s.rearOcclusionHz || 18000, 2600, 19000), now, tau);
      }
      if (this.spatialStereoPanner && this.spatialStereoPanner.pan) {
        this.spatialStereoPanner.pan.setTargetAtTime(clamp(s.pan || 0, -1, 1), now, tau);
      }
    } catch {}
  }

  updateSpatialVoiceField(payload = {}, options = {}) {
    const coords = computeSpatialVoiceCoordinates({
      nodeX: payload.nodeX,
      nodeY: payload.nodeY,
      headX: payload.headX,
      headY: payload.headY,
      radiusScale: payload.radiusScale,
      depthZ: payload.depthZ,
      panOverride: payload.panOverride ?? null,
      elevationOverride: payload.elevationOverride ?? null,
      spatialAudioEnabled: this.spatialAudioEnabled
    });

    const immediate = Boolean(options.immediate);
    const blend = !this.spatialAudioEnabled ? 0.35 : (immediate ? 0.82 : 0.22);

    const prevPan = this.spatialState.pan;
    const prevKind = this.spatialState.triggerKind;

    this.spatialState.enabled = this.spatialAudioEnabled;
    this.spatialState.mode = this.spatialTrackingMode;
    this.spatialState.pan = parseFloat((prevPan + (coords.pan - prevPan) * blend).toFixed(4));
    this.spatialState.elevation = parseFloat((this.spatialState.elevation + (coords.elevation - this.spatialState.elevation) * blend).toFixed(4));
    this.spatialState.distance = parseFloat((this.spatialState.distance + (coords.distance - this.spatialState.distance) * blend).toFixed(3));
    this.spatialState.x = parseFloat((this.spatialState.x + (coords.x - this.spatialState.x) * blend).toFixed(4));
    this.spatialState.y = parseFloat((this.spatialState.y + (coords.y - this.spatialState.y) * blend).toFixed(4));
    this.spatialState.z = parseFloat((this.spatialState.z + (coords.z - this.spatialState.z) * blend).toFixed(4));
    this.spatialState.azimuthDeg = Math.round(Math.atan2(this.spatialState.pan, Math.max(0.28, -this.spatialState.z)) * (180 / Math.PI));
    this.spatialState.azimuthDeg = clamp(this.spatialState.azimuthDeg, -90, 90);
    this.spatialState.rearOcclusionHz = Math.round(coords.rearOcclusionHz);
    if (payload.sourceLabel) {
      this.spatialState.sourceLabel = String(payload.sourceLabel).slice(0, 34);
    }
    if (payload.triggerKind) {
      this.spatialState.triggerKind = String(payload.triggerKind);
    }
    this.spatialState.updatedAt = Date.now();

    this.applySpatialAudioNodes(immediate);

    const nowMs = Date.now();
    const movedEnough = Math.abs(this.spatialState.pan - prevPan) >= 0.015 || this.spatialState.triggerKind !== prevKind;
    if (immediate || (movedEnough && nowMs - this.lastSpatialNotifyAt >= 75)) {
      this.lastSpatialNotifyAt = nowMs;
      this.notifySpatialAudioSubscribers();
    }

    return this.getSpatialAudioTelemetry();
  }

  /**
   * Aktywny wyzwalacz 3D przesuwający kierunkowość głosu Ekotone względem pozycji węzłów myśli i głowy.
   */
  triggerSpatialVoiceShift(payload = {}) {
    const kind = payload.triggerKind || 'focus';
    const isStrong = kind === 'fusion' || kind === 'focus' || kind === 'speech_onset';
    const snapshot = this.updateSpatialVoiceField({ ...payload, triggerKind: kind }, { immediate: isStrong });

    if (this.spatialAudioEnabled && (kind === 'focus' || kind === 'fusion' || kind === 'speech_onset' || kind === 'clause')) {
      this.playSpatialVoiceCue({
        kind,
        intensity: kind === 'fusion' ? 1.0 : kind === 'speech_onset' ? 0.72 : 0.62,
        formantHz: payload.formantHz || null
      });
    }
    return snapshot;
  }

  /**
   * Proceduralny kierunkowy impuls formantowy (oddech głosowy 3D) przechodzący przez magistralę stereo/HRTF.
   */
  playSpatialVoiceCue({ kind = 'focus', intensity = 0.7, formantHz = null, durationSec = 0.24 } = {}) {
    if (!this.spatialAudioEnabled || !this.audioCtx) return false;
    if (!this.chimesEnabled && !this.bioHarmonicBedEnabled) return false;
    if (this.audioCtx.state === 'suspended') return false;

    const nowMs = Date.now();
    const minCooldown = kind === 'fusion' ? 90 : 210;
    if (nowMs - this.lastSpatialCueAt < minCooldown) return false;
    this.lastSpatialCueAt = nowMs;

    try {
      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const dest = this.getSpatialVoiceDestination() || ctx.destination;
      const w = this.neuroModel.weights;

      const basePitchScale = clamp(this.pitch / 1.25, 0.7, 1.5);
      const elevBoost = 1 + clamp(this.spatialState.elevation, -1, 1) * 0.16;
      const f0 = (165 + w.warmth * 35) * basePitchScale * elevBoost;
      const targetFormant = clamp(
        formantHz || (kind === 'fusion' ? 1480 : kind === 'clause' ? 1120 : 960) * (0.92 + w.curiosity * 0.24),
        420,
        2400
      );

      const carrier = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const formantFilter = ctx.createBiquadFilter();
      const envGain = ctx.createGain();

      carrier.type = kind === 'fusion' ? 'triangle' : 'sine';
      carrier.frequency.setValueAtTime(f0, now);
      carrier.frequency.exponentialRampToValueAtTime(clamp(f0 * (kind === 'fusion' ? 1.48 : 1.14), 90, 720), now + durationSec);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(f0 * 2.0, now);
      overtone.frequency.exponentialRampToValueAtTime(f0 * 2.5, now + durationSec);

      formantFilter.type = 'bandpass';
      formantFilter.frequency.setValueAtTime(targetFormant, now);
      formantFilter.Q.setValueAtTime(kind === 'fusion' ? 3.2 : 2.1, now);

      const peakGain = clamp((kind === 'fusion' ? 0.085 : 0.036) * intensity * clamp(this.volume, 0.25, 1.0), 0.004, 0.11);
      envGain.gain.setValueAtTime(0.0001, now);
      envGain.gain.exponentialRampToValueAtTime(peakGain, now + 0.032);
      envGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      carrier.connect(formantFilter);
      overtone.connect(formantFilter);
      formantFilter.connect(envGain);
      envGain.connect(dest);

      carrier.start(now);
      overtone.start(now);
      carrier.stop(now + durationSec + 0.02);
      overtone.stop(now + durationSec + 0.02);
      return true;
    } catch {
      return false;
    }
  }

  setSpatialAudioEnabled(enabled) {
    this.spatialAudioEnabled = Boolean(enabled);
    if (!this.spatialAudioEnabled) {
      this.updateSpatialVoiceField({ panOverride: 0, elevationOverride: 0, sourceLabel: 'Centrum Głowy', triggerKind: 'passive' }, { immediate: true });
    } else {
      this.spatialState.enabled = true;
      this.applySpatialAudioNodes(true);
      this.notifySpatialAudioSubscribers();
    }
    this.saveSettings();
    this.notifySettingsChanged();
    return this.spatialAudioEnabled;
  }

  setSpatialTrackingMode(mode) {
    if (SPATIAL_TRACKING_MODES.includes(mode)) {
      this.spatialTrackingMode = mode;
      this.spatialState.mode = mode;
      this.saveSettings();
      this.notifySettingsChanged();
      this.notifySpatialAudioSubscribers();
    }
    return this.spatialTrackingMode;
  }

  cycleSpatialTrackingMode() {
    const idx = SPATIAL_TRACKING_MODES.indexOf(this.spatialTrackingMode);
    const next = SPATIAL_TRACKING_MODES[(idx + 1) % SPATIAL_TRACKING_MODES.length];
    return this.setSpatialTrackingMode(next);
  }

  getSpatialAudioTelemetry() {
    return { ...this.spatialState };
  }

  subscribeSpatialAudio(fn) {
    if (typeof fn !== 'function') return () => {};
    this.spatialListeners.add(fn);
    return () => this.spatialListeners.delete(fn);
  }

  notifySpatialAudioSubscribers() {
    const snap = this.getSpatialAudioTelemetry();
    this.spatialListeners.forEach((fn) => {
      try { fn(snap); } catch {}
    });
  }

  // Wielopasmowe podłoże formantowo-rezonansowe dopasowane do pełnego spektrum mowy
  startSpeechHarmonicBed(clauseOrContour = 'warm-balanced') {
    if (!this.bioHarmonicBedEnabled || !this.audioCtx) return;
    this.ensureAudioResume();
    if (this.bedOscA) {
      this.modulateSpeechSpectrum(clauseOrContour);
      return;
    }

    try {
      const now = this.audioCtx.currentTime;
      const w = this.neuroModel.weights;
      const contour = typeof clauseOrContour === 'string' ? clauseOrContour : (clauseOrContour?.contour || 'warm-balanced');
      const baseFreq = typeof clauseOrContour === 'object' && clauseOrContour?.fundamentalHz
        ? clauseOrContour.fundamentalHz
        : (contour === 'rising-curiosity' ? 212 : contour === 'energetic-accent' ? 192 : 162);
      const targetFreq = baseFreq * (0.90 + w.warmth * 0.20);
      const shimmerFreq = typeof clauseOrContour === 'object' && clauseOrContour?.shimmerHz
        ? clauseOrContour.shimmerHz
        : targetFreq * 3.0;
      const filterCutoff = typeof clauseOrContour === 'object' && clauseOrContour?.formantCutoffHz
        ? clauseOrContour.formantCutoffHz
        : 1200;

      this.bedOscA = this.audioCtx.createOscillator();
      this.bedOscB = this.audioCtx.createOscillator();
      this.bedOscC = this.audioCtx.createOscillator();
      this.bedFilter = this.audioCtx.createBiquadFilter();
      this.bedGain = this.audioCtx.createGain();

      this.bedOscA.type = 'sine';
      this.bedOscA.frequency.setValueAtTime(targetFreq, now);

      this.bedOscB.type = 'triangle';
      this.bedOscB.frequency.setValueAtTime(targetFreq * 1.498, now); // Kwinta kosmiczna

      this.bedOscC.type = 'sine';
      this.bedOscC.frequency.setValueAtTime(shimmerFreq, now); // Wysokie pasmo alikwotowe

      this.bedFilter.type = 'lowpass';
      this.bedFilter.frequency.setValueAtTime(clamp(filterCutoff, 460, 3600), now);
      const qTarget = typeof clauseOrContour === 'object' && clauseOrContour?.bedQ
        ? clauseOrContour.bedQ
        : (1.2 + w.resonance * 1.4);
      this.bedFilter.Q.setValueAtTime(clamp(qTarget, 0.7, 5.0), now);

      const targetVol = 0.005 + w.resonance * 0.011;
      this.bedGain.gain.setValueAtTime(0.0001, now);
      this.bedGain.gain.exponentialRampToValueAtTime(targetVol, now + 0.18);

      const spatialDest = this.getSpatialVoiceDestination() || this.audioCtx.destination;
      this.bedOscA.connect(this.bedFilter);
      this.bedOscB.connect(this.bedFilter);
      this.bedOscC.connect(this.bedFilter);
      this.bedFilter.connect(this.bedGain);
      this.bedGain.connect(spatialDest);

      this.bedOscA.start(now);
      this.bedOscB.start(now);
      this.bedOscC.start(now);
    } catch {}
  }

  modulateSpeechSpectrum(clause) {
    if (!this.audioCtx || !this.bedOscA || !clause) return;
    try {
      const now = this.audioCtx.currentTime;
      const w = this.neuroModel.weights;
      const f0 = (clause.fundamentalHz || 170) * (0.90 + w.warmth * 0.20);
      const fShimmer = clause.shimmerHz || f0 * 3.0;
      const cutoff = clamp(clause.formantCutoffHz || 1200, 460, 3600);
      const qTarget = clamp(clause.bedQ || (1.2 + w.resonance * 1.4), 0.7, 5.0);

      this.bedOscA.frequency.exponentialRampToValueAtTime(clamp(f0, 80, 600), now + 0.22);
      if (this.bedOscB) this.bedOscB.frequency.exponentialRampToValueAtTime(clamp(f0 * 1.498, 120, 900), now + 0.22);
      if (this.bedOscC) this.bedOscC.frequency.exponentialRampToValueAtTime(clamp(fShimmer, 260, 2000), now + 0.22);
      if (this.bedFilter) {
        this.bedFilter.frequency.exponentialRampToValueAtTime(cutoff, now + 0.22);
        this.bedFilter.Q.linearRampToValueAtTime(qTarget, now + 0.22);
      }
    } catch {}
  }

  stopSpeechHarmonicBed() {
    for (const oscKey of ['bedOscA', 'bedOscB', 'bedOscC']) {
      if (this[oscKey]) {
        try {
          this[oscKey].stop();
          this[oscKey].disconnect();
        } catch {}
        this[oscKey] = null;
      }
    }
    if (this.bedFilter) {
      try { this.bedFilter.disconnect(); } catch {}
      this.bedFilter = null;
    }
    if (this.bedGain) {
      try { this.bedGain.disconnect(); } catch {}
      this.bedGain = null;
    }
  }

  clearSpeechTimers() {
    if (this.clausePauseTimer) {
      clearTimeout(this.clausePauseTimer);
      this.clausePauseTimer = null;
    }
    if (this.clauseWatchdogTimer) {
      clearTimeout(this.clauseWatchdogTimer);
      this.clauseWatchdogTimer = null;
    }
    if (this.speechKeepAliveTimer) {
      clearInterval(this.speechKeepAliveTimer);
      this.speechKeepAliveTimer = null;
    }
  }

  // Błyskawiczne przerwanie mowy Ekotone (Interruptibility) z adaptacją Neuro-Głosu
  interrupt(reason = 'Użytkownik przerwał mowę') {
    const wasSpeaking = this.isSpeaking;
    this.activeProsodySessionId += 1;
    this.clearSpeechTimers();

    if (this.synth) {
      try {
        this.synth.cancel();
      } catch {}
    }

    this.stopSpeechHarmonicBed();
    this.isSpeaking = false;
    this.setVoiceState('interrupted');

    // Jeśli użytkownik przerwał w trakcie mówienia, Neuro-Głos uczy się skracania/przyspieszania fraz i zapisuje doświadczenie
    if (wasSpeaking && reason !== 'Głos wyłączony przez użytkownika') {
      this.neuroModel.learnFromInteraction({ type: 'interrupt' });
      this.recordExperience({
        type: 'interrupt',
        triggerText: reason,
        decisionSummary: 'Natychmiast przerwano bieżącą wypowiedź i zwiększono priorytet zwięzłości.',
        rationale: 'Przerwanie przez użytkownika wskazuje potrzebę krótszego, bardziej konkretnego tempa.',
        domain: 'Kontrola Mowy',
        outcomeQuality: 0.72
      });
    }

    if (this.onMouthPhonemeCallback) {
      this.onMouthPhonemeCallback(0.0);
    }
    if (this.onSpeechStateCallback) {
      this.onSpeechStateCallback(false);
    }

    setTimeout(() => {
      if (this.voiceState === 'interrupted') {
        this.setVoiceState('ready');
      }
    }, 400);

    return true;
  }

  // Wypowiedz długą lub krótką kwestię głosem z dynamicznym spektrum Neuro-Głosu i keep-alive
  speak(text, onComplete = null, emotionContext = null) {
    if (!this.speechEnabled) {
      this.setVoiceState('muted');
      if (onComplete) onComplete();
      return;
    }

    if (!this.synth || !text) {
      if (onComplete) onComplete();
      return;
    }

    try {
      this.activeProsodySessionId += 1;
      const sessionId = this.activeProsodySessionId;
      this.clearSpeechTimers();
      this.synth.cancel();
      this.stopSpeechHarmonicBed();

      const emotionProfile = this.resolveEmotionState(emotionContext, text);
      const resonance = this.getEmotionalResonanceMetrics();
      const prosodyPlan = this.neuroModel.buildProsodyPlan(text, {
        basePitch: this.pitch,
        baseRate: this.rate,
        baseVolume: this.volume,
        emotion: emotionContext || this.lastEmotionContext,
        emotionProfile,
        emotionSensitivity: this.emotionModulationEnabled ? this.emotionSensitivity : 0.0,
        resonance
      });

      this.lastProsodyPlan = prosodyPlan;
      this.notifyVoiceModulationSubscribers();

      if (!prosodyPlan || prosodyPlan.length === 0) {
        if (onComplete) onComplete();
        return;
      }

      const finishSession = () => {
        if (sessionId !== this.activeProsodySessionId) return;
        this.clearSpeechTimers();
        this.stopSpeechHarmonicBed();
        this.isSpeaking = false;
        this.setVoiceState('ready');
        if (this.onSpeechStateCallback) this.onSpeechStateCallback(false);
        if (this.onMouthPhonemeCallback) this.onMouthPhonemeCallback(0.0);
        if (onComplete) onComplete();
      };

      // Chrome Web Speech API keep-alive zapobiegający zawieszaniu mowy w długich wypowiedziach
      this.speechKeepAliveTimer = setInterval(() => {
        if (sessionId !== this.activeProsodySessionId) {
          this.clearSpeechTimers();
          return;
        }
        try {
          if (this.synth && this.synth.speaking && !this.synth.paused) {
            this.synth.resume();
          }
        } catch {}
      }, 6000);

      const speakClauseAt = (idx) => {
        if (sessionId !== this.activeProsodySessionId) return;
        if (idx >= prosodyPlan.length) {
          finishSession();
          return;
        }

        const clause = prosodyPlan[idx];
        const utterance = new SpeechSynthesisUtterance(clause.text);

        if (this.preferredVoice) {
          utterance.voice = this.preferredVoice;
        }
        utterance.pitch = clause.pitch;
        utterance.rate = clause.rate;
        utterance.volume = clause.volume;

        const estimatedMs = Math.max(4500, Math.round((clause.text.length / Math.max(0.5, clause.rate)) * 95) + 4500);
        let clauseCompleted = false;

        const advanceToNextClause = () => {
          if (clauseCompleted || sessionId !== this.activeProsodySessionId) return;
          clauseCompleted = true;
          if (this.clauseWatchdogTimer) {
            clearTimeout(this.clauseWatchdogTimer);
            this.clauseWatchdogTimer = null;
          }
          if (this.onMouthPhonemeCallback) this.onMouthPhonemeCallback(0.12);
          if (idx + 1 < prosodyPlan.length) {
            this.clausePauseTimer = setTimeout(() => {
              speakClauseAt(idx + 1);
            }, clause.pauseAfterMs);
          } else {
            finishSession();
          }
        };

        this.clauseWatchdogTimer = setTimeout(() => {
          if (!clauseCompleted && sessionId === this.activeProsodySessionId) {
            advanceToNextClause();
          }
        }, estimatedMs);

        utterance.onstart = () => {
          if (sessionId !== this.activeProsodySessionId) return;
          if (!this.isSpeaking) {
            this.isSpeaking = true;
            this.setVoiceState('speaking');
            if (this.onSpeechStateCallback) this.onSpeechStateCallback(true);
            this.startSpeechHarmonicBed(clause);
          } else {
            this.modulateSpeechSpectrum(clause);
          }
          if (this.spatialAudioEnabled) {
            if (this.spatialTrackingMode === 'clause') {
              this.spatialClauseSweepSign = idx % 2 === 0 ? -1 : 1;
              const clausePan = this.spatialClauseSweepSign * clamp(0.28 + (idx % 3) * 0.22, 0.25, 0.85);
              this.triggerSpatialVoiceShift({
                panOverride: clausePan,
                elevationOverride: clause.contour === 'rising-curiosity' ? 0.35 : -0.1,
                sourceLabel: `Fraza #${idx + 1}`,
                triggerKind: idx === 0 ? 'speech_onset' : 'clause',
                formantHz: clause.formantCutoffHz
              });
            } else {
              this.playSpatialVoiceCue({
                kind: idx === 0 ? 'speech_onset' : 'clause',
                intensity: idx === 0 ? 0.68 : 0.45,
                formantHz: clause.formantCutoffHz
              });
            }
          }
          if (this.onMouthPhonemeCallback) this.onMouthPhonemeCallback(0.75);
        };

        utterance.onboundary = () => {
          if (sessionId !== this.activeProsodySessionId) return;
          if (this.onMouthPhonemeCallback) {
            const energyAmp = 0.4 + this.neuroModel.weights.energy * 0.45;
            const randomValue = globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
            const openness = clamp(0.28 + randomValue * energyAmp, 0.25, 0.95);
            this.onMouthPhonemeCallback(openness);
          }
        };

        utterance.onend = () => {
          advanceToNextClause();
        };

        utterance.onerror = () => {
          advanceToNextClause();
        };

        this.synth.speak(utterance);
      };

      speakClauseAt(0);
    } catch (e) {
      console.warn('Błąd syntezy Neuro-Głosu:', e);
      this.clearSpeechTimers();
      this.stopSpeechHarmonicBed();
      this.isSpeaking = false;
      this.setVoiceState('ready');
      if (onComplete) onComplete();
    }
  }

  stopSpeech() {
    return this.interrupt('Zatrzymano mowę');
  }

  /**
   * Mowa towarzysza (Puffik) z wyższym, radosnym tembrem i kierunkowym polem stereo 3D.
   * Nie przerywa pętli symulacji, działa deterministycznie także bez aktywnego speechSynthesis.
   */
  speakCompanion(text, {
    panOverride = 0.25,
    elevationOverride = 0.05,
    onViseme = null,
    onComplete = null,
    durationFallbackMs = 2400,
    playStageChime = false
  } = {}) {
    if (!text) {
      if (onComplete) onComplete();
      return;
    }

    const puffProf = puffikSpeechEvolution.getVoiceSynthesisProfile();
    const memMod = puffikSpeechMemory.getVocalModulationProfile();
    puffikSpeechEvolution.recordExperience('dialogue', { utterance: text });

    const effFormantHz = clamp((puffProf.formantHz || 1580) + (memMod.formantOffsetHz || 0), 1150, 2100);
    const effPitchMult = clamp((puffProf.pitchMult || 1.0) * (memMod.pitchOffsetMult || 1.0), 0.75, 1.85);
    const effRateMult = clamp((puffProf.rateMult || 1.0) * (memMod.rateOffsetMult || 1.0), 0.75, 1.45);

    if (this.spatialAudioEnabled && this.triggerSpatialVoiceShift) {
      this.triggerSpatialVoiceShift({
        panOverride: clamp(Number(panOverride) || 0, -1, 1),
        elevationOverride: clamp(Number(elevationOverride) || 0, -1, 1),
        sourceLabel: `Puffik (${puffProf.title} · ${memMod.toneLabel})`,
        triggerKind: 'focus',
        formantHz: effFormantHz
      });
    }

    if (playStageChime && this.playCosmicChime) {
      this.playCosmicChime((1.18 + puffProf.level * 0.08) * (memMod.pitchOffsetMult || 1.0));
    }

    // Jeśli główna mowa Ekotone jest aktywna lub wyciszona, odtwórz delikatny impuls towarzysza i animację viseme
    const useSynth = this.speechEnabled && typeof window !== 'undefined' && this.synth && !this.isSpeaking;
    const estMs = Math.max(1400, Math.min(4800, text.length * 52 || durationFallbackMs));

    const nowMs = Date.now();
    this.companionSpeechTelemetry = {
      active: true,
      phrase: String(text),
      energy: 0.75,
      formantHz: effFormantHz,
      pitchMult: effPitchMult,
      toneLabel: memMod.toneLabel || 'Równowaga',
      startedAt: nowMs,
      endsAt: nowMs + estMs
    };

    this.triggerCompanionWaveformSynth(String(text), {
      formantHz: effFormantHz,
      pitchMult: effPitchMult,
      rateMult: effRateMult,
      durationMs: estMs
    });

    let finished = false;
    let visemeTimer = null;

    const finish = () => {
      if (finished) return;
      finished = true;
      if (visemeTimer) {
        clearInterval(visemeTimer);
        visemeTimer = null;
      }
      this.companionSpeechTelemetry.active = false;
      this.companionSpeechTelemetry.energy = 0;
      this.stopCompanionWaveformSynth();
      if (onViseme) onViseme(0.0, false);
      if (onComplete) onComplete();
    };

    if (onViseme) {
      let tick = 0;
      visemeTimer = setInterval(() => {
        if (finished) return;
        tick += 1;
        const openness = 0.25 + 0.55 * Math.abs(Math.sin(tick * 0.9));
        onViseme(openness, true);
      }, 95);
    }

    if (!useSynth) {
      setTimeout(finish, Math.min(estMs, durationFallbackMs));
      return;
    }

    try {
      const utt = new SpeechSynthesisUtterance(String(text));
      if (this.preferredVoice) utt.voice = this.preferredVoice;
      utt.pitch = clamp((this.pitch || 1.25) * puffProf.pitchMult * (memMod.pitchOffsetMult || 1.0), 1.18, 1.96);
      utt.rate = clamp((this.rate || 1.02) * puffProf.rateMult * (memMod.rateOffsetMult || 1.0), 0.84, 1.38);
      utt.volume = clamp((this.volume || 0.9) * 0.84, 0.2, 0.95);

      const watchdog = setTimeout(finish, estMs + 1200);
      utt.onend = () => {
        clearTimeout(watchdog);
        finish();
      };
      utt.onerror = () => {
        clearTimeout(watchdog);
        finish();
      };
      this.synth.speak(utt);
    } catch {
      setTimeout(finish, Math.min(estMs, durationFallbackMs));
    }
  }

  stopCompanionWaveformSynth() {
    if (this.companionWaveformTimer) {
      clearTimeout(this.companionWaveformTimer);
      this.companionWaveformTimer = null;
    }
    if (Array.isArray(this.companionActiveAudioNodes) && this.companionActiveAudioNodes.length > 0) {
      const ctx = this.audioCtx;
      const now = ctx?.currentTime || 0;
      for (const item of this.companionActiveAudioNodes) {
        try {
          if (item.gainNode && ctx && item.gainNode.gain?.setTargetAtTime) {
            item.gainNode.gain.setTargetAtTime(0.0001, now, 0.03);
          }
          if (item.osc && typeof item.osc.stop === 'function') {
            item.osc.stop(now + 0.08);
          }
          if (item.overtoneOsc && typeof item.overtoneOsc.stop === 'function') {
            item.overtoneOsc.stop(now + 0.08);
          }
        } catch {}
      }
      this.companionActiveAudioNodes = [];
    }
  }

  /**
   * Generuje w czasie rzeczywistym wieloharmoniczny przebieg Web Audio API (fala nośna + formant sylabowy)
   * wpięty w główną szynę przestrzenną przed AnalyserNode, aby oscyloskop reagował bezpośrednio
   * na rytm i intonację wypowiadanej przez Puffika frazy.
   */
  triggerCompanionWaveformSynth(text, {
    formantHz = 1580,
    pitchMult = 1.0,
    rateMult = 1.0,
    durationMs = 2000
  } = {}) {
    try {
      if (!this.audioCtx && typeof window !== 'undefined') {
        this.initAudioContext();
      }
      this.ensureAudioResume();
      const ctx = this.audioCtx;
      if (!ctx || typeof ctx.createOscillator !== 'function' || typeof ctx.createGain !== 'function') return;

      this.stopCompanionWaveformSynth();

      const now = ctx.currentTime || 0;
      const durSec = clamp((Number(durationMs) || 2000) / 1000, 0.7, 4.8);
      const baseHz = clamp(295 * pitchMult, 210, 560);

      const carrier = ctx.createOscillator();
      carrier.type = 'triangle';
      carrier.frequency.setValueAtTime(baseHz, now);

      const overtone = ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(baseHz * 2.02, now);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.32, now);

      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0.0001, now);

      const dest = this.getSpatialVoiceDestination() || ctx.destination;
      let outputHead = envGain;

      if (typeof ctx.createBiquadFilter === 'function') {
        const formantFilter = ctx.createBiquadFilter();
        formantFilter.type = 'bandpass';
        formantFilter.frequency.setValueAtTime(clamp(formantHz * 0.52, 420, 1450), now);
        formantFilter.Q.setValueAtTime(2.4, now);
        envGain.connect(formantFilter);
        formantFilter.connect(dest);
        outputHead = formantFilter;
      } else {
        envGain.connect(dest);
      }

      carrier.connect(envGain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(envGain);

      // Rytm sylabowy na podstawie słów i samogłosek frazy Puffika
      const syllables = Math.max(3, Math.min(18, Math.round((String(text).match(/[aąeęiouyó]{1,2}/gi) || []).length || String(text).length / 4)));
      const stepSec = durSec / syllables;

      for (let i = 0; i < syllables; i++) {
        const t0 = now + i * stepSec;
        const tPeak = t0 + stepSec * 0.28;
        const tDecay = t0 + stepSec * 0.85;
        const chCode = String(text).charCodeAt((i * 3) % Math.max(1, text.length)) || 65;
        const pitchContour = 0.9 + ((chCode % 13) / 12) * 0.28 + Math.sin(i * 1.15) * 0.08;
        const syllableGain = 0.048 + ((chCode % 5) * 0.006);

        carrier.frequency.linearRampToValueAtTime(clamp(baseHz * pitchContour, 180, 680), tPeak);
        overtone.frequency.linearRampToValueAtTime(clamp(baseHz * pitchContour * 2.03, 360, 1360), tPeak);
        if (outputHead !== envGain && outputHead.frequency?.linearRampToValueAtTime) {
          outputHead.frequency.linearRampToValueAtTime(clamp(formantHz * (0.45 + (chCode % 7) * 0.03), 420, 1600), tPeak);
        }

        envGain.gain.linearRampToValueAtTime(syllableGain * clamp(rateMult, 0.85, 1.3), tPeak);
        envGain.gain.exponentialRampToValueAtTime(0.006, Math.min(now + durSec - 0.03, tDecay));
      }

      envGain.gain.linearRampToValueAtTime(0.0001, now + durSec);

      carrier.start(now);
      overtone.start(now);
      carrier.stop(now + durSec + 0.04);
      overtone.stop(now + durSec + 0.04);

      const entry = { osc: carrier, overtoneOsc: overtone, gainNode: envGain };
      this.companionActiveAudioNodes = [entry];
      this.companionWaveformTimer = setTimeout(() => {
        this.companionWaveformTimer = null;
        this.companionActiveAudioNodes = [];
        try {
          carrier.disconnect();
          overtone.disconnect();
          overtoneGain.disconnect();
          envGain.disconnect();
          if (outputHead !== envGain) outputHead.disconnect();
        } catch {}
      }, Math.round((durSec + 0.1) * 1000));
    } catch {}
  }

  /**
   * Zwraca bieżące próbki czasowe oraz widmo FFT z Web Audio API AnalyserNode dla oscyloskopu w HUD.
   */
  getCompanionAudioOscilloscopeData() {
    if (this.audioCtx && !this.audioAnalyser && typeof this.audioCtx.createAnalyser === 'function') {
      this.setupSpatialAudioBus();
    }

    const now = Date.now();
    const isCompanionSpeaking = Boolean(
      this.companionSpeechTelemetry.active ||
      (this.companionSpeechTelemetry.endsAt && now < this.companionSpeechTelemetry.endsAt)
    );

    const analyser = this.audioAnalyser;
    if (!analyser || !this.analyserTimeDomainBuf || !this.analyserFreqBuf) {
      const idleSamples = new Array(128).fill(128);
      const idleSpectrum = new Array(64).fill(0);
      return {
        audioState: this.audioCtx?.state || 'uninitialized',
        hasAnalyser: false,
        isCompanionSpeaking,
        isMainSpeaking: Boolean(this.isSpeaking),
        phrase: this.companionSpeechTelemetry.phrase || '',
        formantHz: this.companionSpeechTelemetry.formantHz || 1580,
        toneLabel: this.companionSpeechTelemetry.toneLabel || 'Równowaga',
        rmsLevel: 0,
        peakLevel: 0,
        dominantFreqHz: 0,
        samples: idleSamples,
        spectrum: idleSpectrum
      };
    }

    analyser.getByteTimeDomainData(this.analyserTimeDomainBuf);
    analyser.getByteFrequencyData(this.analyserFreqBuf);

    let sumSq = 0;
    let peak = 0;
    const len = this.analyserTimeDomainBuf.length;
    for (let i = 0; i < len; i++) {
      const norm = (this.analyserTimeDomainBuf[i] - 128) / 128;
      const absNorm = Math.abs(norm);
      if (absNorm > peak) peak = absNorm;
      sumSq += norm * norm;
    }
    const rmsLevel = Math.sqrt(sumSq / Math.max(1, len));

    let maxBinVal = 0;
    let maxBinIdx = 0;
    const fLen = this.analyserFreqBuf.length;
    for (let i = 0; i < fLen; i++) {
      const v = this.analyserFreqBuf[i];
      if (v > maxBinVal) {
        maxBinVal = v;
        maxBinIdx = i;
      }
    }
    const sampleRate = this.audioCtx?.sampleRate || 48000;
    const binHz = sampleRate / (analyser.fftSize || 256);
    const dominantFreqHz = maxBinVal > 8 ? Math.round(maxBinIdx * binHz) : 0;

    return {
      audioState: this.audioCtx?.state || 'running',
      hasAnalyser: true,
      isCompanionSpeaking,
      isMainSpeaking: Boolean(this.isSpeaking),
      phrase: this.companionSpeechTelemetry.phrase || '',
      formantHz: this.companionSpeechTelemetry.formantHz || 1580,
      toneLabel: this.companionSpeechTelemetry.toneLabel || 'Równowaga',
      rmsLevel,
      peakLevel: peak,
      dominantFreqHz,
      samples: Array.from(this.analyserTimeDomainBuf),
      spectrum: Array.from(this.analyserFreqBuf)
    };
  }

  getNeuralDiagnostics() {
    const m = this.neuroModel || {};
    return {
      weights: { ...(m.weights || DEFAULT_NEURO_WEIGHTS) },
      generationEpoch: Number(m.generationEpoch || 0),
      phoneticPoints: Number(m.phoneticPoints || 0),
      knownConceptsCount: Array.isArray(m.knownConcepts) ? m.knownConcepts.length : 0,
      adaptationCount: Array.isArray(m.adaptationHistory) ? m.adaptationHistory.length : 0,
      plasticityRate: Number(m.plasticityRate || 0.16),
      modulationDepth: Number(m.modulationDepth || 1.0),
      isSpeaking: Boolean(this.isSpeaking),
      spatialEnabled: Boolean(this.spatialAudioEnabled),
      spatialMode: this.spatialTrackingMode,
      pan: Number(this.spatialState?.pan || 0)
    };
  }

  // Proceduralne bio-mruczenie Web Audio API dostrojone do wektora rezonansu Neuro-Głosu
  startPurr() {
    if (!this.purrEnabled) return;
    this.ensureAudioResume();
    if (!this.audioCtx || this.purrOsc) return;

    try {
      const now = this.audioCtx.currentTime;
      const w = this.neuroModel.weights;
      const purrBaseFreq = 35 + w.warmth * 7; // 35-42 Hz dostrojone do ciepła
      const purrRate = 2.0 + w.cadence * 0.9;

      this.purrOsc = this.audioCtx.createOscillator();
      this.purrOsc.type = 'sine';
      this.purrOsc.frequency.setValueAtTime(purrBaseFreq, now);

      this.purrLfo = this.audioCtx.createOscillator();
      this.purrLfo.type = 'sine';
      this.purrLfo.frequency.setValueAtTime(purrRate, now);

      const lfoGain = this.audioCtx.createGain();
      lfoGain.gain.setValueAtTime(0.035 + w.resonance * 0.02, now);

      this.purrGain = this.audioCtx.createGain();
      this.purrGain.gain.setValueAtTime(0.05 + w.warmth * 0.02, now);

      this.purrLfo.connect(lfoGain);
      lfoGain.connect(this.purrGain.gain);

      const spatialDest = this.getSpatialVoiceDestination() || this.audioCtx.destination;
      this.purrOsc.connect(this.purrGain);
      this.purrGain.connect(spatialDest);

      this.purrOsc.start(now);
      this.purrLfo.start(now);

      setTimeout(() => this.stopPurr(), 6000);
    } catch {}
  }

  stopPurr() {
    if (this.purrOsc) {
      try {
        this.purrOsc.stop();
        this.purrOsc.disconnect();
        if (this.purrLfo) {
          this.purrLfo.stop();
          this.purrLfo.disconnect();
        }
      } catch {}
      this.purrOsc = null;
      this.purrGain = null;
      this.purrLfo = null;
    }
  }

  // Dźwięk gwiezdnego skoku / akrobacji
  playCosmicChime(pitchMultiplier = 1.0) {
    if (!this.chimesEnabled) return;
    this.ensureAudioResume();
    if (!this.audioCtx) return;

    try {
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const curiosityLift = 0.92 + this.neuroModel.weights.curiosity * 0.16;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440 * pitchMultiplier * curiosityLift, now);
      osc.frequency.exponentialRampToValueAtTime(880 * pitchMultiplier * curiosityLift, now + 0.35);

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      const spatialDest = this.getSpatialVoiceDestination() || this.audioCtx.destination;
      osc.connect(gain);
      gain.connect(spatialDest);

      osc.start(now);
      osc.stop(now + 0.45);
    } catch {}
  }

  // Nasłuch mikrofonu (Web Speech Recognition)
  createSpeechRecognition({ onResult, onError, onStart, onEnd }) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return null;
    }

    const recognizer = new SpeechRecognition();
    recognizer.lang = 'pl-PL';
    recognizer.continuous = false;
    recognizer.interimResults = false;

    recognizer.onstart = () => {
      this.setVoiceState('listening');
      if (onStart) onStart();
    };

    recognizer.onresult = (e) => {
      const text = e.results[0][0].transcript;
      this.setVoiceState('processing');
      if (onResult) onResult(text);
    };

    recognizer.onerror = (err) => {
      this.setVoiceState('ready');
      if (onError) onError(err);
    };

    recognizer.onend = () => {
      if (this.voiceState === 'listening') {
        this.setVoiceState('ready');
      }
      if (onEnd) onEnd();
    };

    return recognizer;
  }
}

function escapePromptVizHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const SIMULATION_PROBES = [
  {
    id: 'knowledge',
    label: '+ Encyklopedia',
    type: 'dialog',
    triggerText: 'Wyjaśnij czym jest rezonans magnetyczny i grawitacja kwantowa w encyklopedii?',
    decisionSummary: 'Priorytetyzacja głębi encyklopedycznej oraz faktów naukowych w instrukcji.',
    rationale: 'Pytanie badawcze zwiększyło wagę osi Głębia Wiedzy i Inicjatywa Poznawcza.',
    domain: 'Kosmologia',
    hadKnowledge: true
  },
  {
    id: 'empathy',
    label: '+ Empatia',
    type: 'dialog',
    triggerText: 'Dziękuję Ci przyjacielu, bardzo mi dziś pomogłeś, doceniam naszą więź.',
    decisionSummary: 'Wzmocnienie tonu relacyjnego i uważności emocjonalnej wobec Twórcy.',
    rationale: 'Sygnał wdzięczności podniósł priorytet Więzi i Empatii.',
    domain: 'Relacje',
    hadKnowledge: false
  },
  {
    id: 'precision',
    label: '+ Zwięzłość',
    type: 'interrupt',
    triggerText: 'Przerwano wypowiedź · żądanie natychmiastowego, krótkiego podsumowania.',
    decisionSummary: 'Skrócenie frazowania i zaostrzenie dyscypliny zwięzłości promptu.',
    rationale: 'Przerwanie wymusiło podniesienie osi Zwięzłość i Precyzja.',
    domain: 'Sterowanie',
    hadKnowledge: false
  },
  {
    id: 'security',
    label: '+ Czujność Znak',
    type: 'dialog',
    triggerText: 'Zweryfikuj klucz Znak HMAC, PIN skarbca oraz integralność prywatności.',
    decisionSummary: 'Aktywacja zaostrzonej weryfikacji operacji wrażliwych i spójności Znak.',
    rationale: 'Kontekst kryptograficzny zwiększył priorytet Czujności i Ostrożności.',
    domain: 'Bezpieczeństwo',
    hadKnowledge: false
  },
  {
    id: 'playful',
    label: '+ Akrobacja 3D',
    type: 'salto',
    triggerText: 'Wykonano kosmiczne salto 3D z impulsem rezonansu futra.',
    decisionSummary: 'Premiowanie ekspresji ruchowej i żywiołowej obecności w przestrzeni 3D.',
    rationale: 'Bodziec ruchowy wzmocnił oś Żywiołowość i Zabawa 3D.',
    domain: 'Symulacja 3D',
    hadKnowledge: false
  }
];

/**
 * Moduł wizualizacji priorytetów instrukcji systemowej w czasie rzeczywistym.
 * Renderuje sześciokątny radar kalibracji wektorów (bieżący vs poprzedni snapshot),
 * liniowy diff kompilowanego bloku systemInstruction oraz strumień rewizji promptu.
 */
export class SystemPromptPriorityVisualizer {
  constructor(engine, container = null, options = {}) {
    this.engine = engine;
    this.container = container;
    this.mode = options.mode === 'compact' ? 'compact' : 'full';
    this.showSimControls = options.showSimControls !== false;
    this.destroyed = false;
    this.unsubscribe = null;
    this.latestModel = this.engine.getPromptVisualizerModel();

    if (this.container) {
      this.render(this.latestModel);
      this.unsubscribe = this.engine.subscribeExperiences((tel) => {
        if (this.destroyed) return;
        const nextModel = tel?.promptVisualizer || this.engine.getPromptVisualizerModel();
        this.update(nextModel);
      });
    }
  }

  renderRadarSVG(model = this.latestModel, { compact = this.mode === 'compact' } = {}) {
    const axes = model?.radarAxes || [];
    const size = compact ? 148 : 238;
    const cx = size / 2;
    const cy = size / 2;
    const radius = compact ? 44 : 68;
    const rings = [25, 50, 75, 100];

    const pointFor = (angleDeg, pct) => {
      const rad = (angleDeg * Math.PI) / 180;
      const r = (clamp(pct, 0, 100) / 100) * radius;
      return {
        x: parseFloat((cx + Math.cos(rad) * r).toFixed(2)),
        y: parseFloat((cy + Math.sin(rad) * r).toFixed(2))
      };
    };

    const hexPoints = (pct) => axes
      .map(ax => {
        const p = pointFor(ax.angleDeg, pct);
        return `${p.x},${p.y}`;
      })
      .join(' ');

    const prevPoints = axes
      .map(ax => {
        const p = pointFor(ax.angleDeg, ax.prevWeight);
        return `${p.x},${p.y}`;
      })
      .join(' ');

    const currPoints = axes
      .map(ax => {
        const p = pointFor(ax.angleDeg, ax.weight);
        return `${p.x},${p.y}`;
      })
      .join(' ');

    const gridSvg = rings.map(pct => `
      <polygon points="${hexPoints(pct)}" fill="none" stroke="rgba(148, 163, 184, ${pct === 100 ? '0.24' : '0.12'})" stroke-width="1" />
    `).join('');

    const spokesSvg = axes.map(ax => {
      const outer = pointFor(ax.angleDeg, 100);
      return `<line x1="${cx}" y1="${cy}" x2="${outer.x}" y2="${outer.y}" stroke="rgba(148, 163, 184, 0.16)" stroke-width="1" />`;
    }).join('');

    const dotsSvg = axes.map(ax => {
      const p = pointFor(ax.angleDeg, ax.weight);
      const fill = ax.locked ? '#f59e0b' : ax.delta > 0.2 ? '#34d399' : '#22d3ee';
      return `<circle cx="${p.x}" cy="${p.y}" r="${compact ? 2.4 : 3.2}" fill="${fill}" stroke="#07090e" stroke-width="1" />`;
    }).join('');

    const labelsSvg = axes.map(ax => {
      const labelDist = compact ? 124 : 132;
      const rad = (ax.angleDeg * Math.PI) / 180;
      const r = (labelDist / 100) * radius;
      const lx = parseFloat((cx + Math.cos(rad) * r).toFixed(1));
      const ly = parseFloat((cy + Math.sin(rad) * r).toFixed(1));
      const anchor = Math.abs(Math.cos(rad)) < 0.25 ? 'middle' : Math.cos(rad) > 0 ? 'start' : 'end';
      const labelText = compact ? ax.shortLabel.slice(0, 6) : `${ax.shortLabel} ${Math.round(ax.weight)}%`;
      const fillColor = ax.locked ? '#fbbf24' : ax.tier === 'DOMINUJĄCY' ? '#67e8f9' : '#94a3b8';
      return `
        <text x="${lx}" y="${ly}" text-anchor="${anchor}" dominant-baseline="middle"
              fill="${fillColor}" font-size="${compact ? 8.5 : 9.5}" font-family="ui-monospace, monospace" font-weight="600">
          ${escapePromptVizHtml(labelText)}
        </text>
      `;
    }).join('');

    return `
      <svg class="spv-radar-svg ${compact ? 'is-compact' : ''}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Radar priorytetów instrukcji systemowej">
        ${gridSvg}
        ${spokesSvg}
        <polygon points="${prevPoints}" fill="none" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.72" />
        <polygon points="${currPoints}" fill="rgba(6, 182, 212, 0.20)" stroke="#06b6d4" stroke-width="1.6" />
        ${dotsSvg}
        ${labelsSvg}
      </svg>
    `;
  }

  getSnapshot() {
    return this.latestModel;
  }

  update(model = this.engine.getPromptVisualizerModel()) {
    this.latestModel = model;
    if (this.container && !this.destroyed) {
      this.render(model);
    }
  }

  render(model = this.engine.getPromptVisualizerModel()) {
    if (!this.container || this.destroyed) return;
    this.latestModel = model;

    if (this.mode === 'compact') {
      this.renderCompact(model);
      return;
    }

    const budgetPct = Math.min(100, Math.round((model.charCount / model.maxChars) * 100));
    const changedCount = model.lineDiff.filter(l => l.status !== 'unchanged').length;
    const latest = model.latestMutation;

    const diffLinesHtml = model.lineDiff.map(line => {
      const deltaBadge = line.axisKey && Math.abs(line.delta) >= 0.05
        ? `<span class="spv-line-delta font-mono tabular-nums ${line.delta > 0 ? 'pos' : 'neg'}">${line.delta > 0 ? '+' : ''}${line.delta.toFixed(1)}%</span>`
        : '';
      const rankBadge = line.rankShift !== 0
        ? `<span class="spv-rank-shift font-mono tabular-nums ${line.rankShift > 0 ? 'up' : 'down'}">${line.rankShift > 0 ? `▲${line.rankShift}` : `▼${Math.abs(line.rankShift)}`}</span>`
        : '';
      const prevPreview = (line.status === 'modified' || line.status === 'promoted' || line.status === 'demoted') && line.previousText && line.previousText !== line.text
        ? `<div class="spv-line-prev font-mono">− ${escapePromptVizHtml(line.previousText)}</div>`
        : '';

      return `
        <div class="spv-diff-line status-${line.status}">
          <div class="spv-diff-line-head">
            <span class="spv-tag tag-${line.status} font-mono">${escapePromptVizHtml(line.statusTag)}</span>
            ${rankBadge}
            ${deltaBadge}
          </div>
          <div class="spv-line-curr font-mono">${escapePromptVizHtml(line.text)}</div>
          ${prevPreview}
        </div>
      `;
    }).join('');

    const mutationLogHtml = model.mutationLog.slice(0, 6).map(item => {
      const t = new Date(item.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const charDeltaTxt = item.charDelta === 0 ? '±0 zn.' : `${item.charDelta > 0 ? '+' : ''}${item.charDelta} zn.`;
      const axesTxt = item.promotedAxes && item.promotedAxes.length > 0 ? ` · ↑ ${item.promotedAxes.join(', ')}` : '';
      return `
        <div class="spv-log-row font-mono tabular-nums">
          <span class="spv-log-rev">#${item.revision}</span>
          <span class="spv-log-time">${t}</span>
          <span class="spv-log-src">${escapePromptVizHtml(item.source)}</span>
          <span class="spv-log-reason">${escapePromptVizHtml(item.reason)}${escapePromptVizHtml(axesTxt)}</span>
          <span class="spv-log-chars">${charDeltaTxt}</span>
        </div>
      `;
    }).join('');

    const simControlsHtml = this.showSimControls ? `
      <div class="spv-sim-bar">
        <span class="spv-sim-label font-mono">SYMULUJ BODZIEC DOŚWIADCZENIA:</span>
        <div class="spv-sim-btns">
          ${SIMULATION_PROBES.map(p => `
            <button type="button" class="spv-sim-btn font-mono" data-spv-probe="${p.id}">${escapePromptVizHtml(p.label)}</button>
          `).join('')}
        </div>
      </div>
    ` : '';

    this.container.innerHTML = `
      <section class="spv-shell" aria-label="Wizualizator priorytetów instrukcji systemowej">
        <header class="spv-topbar">
          <div class="spv-title-group">
            <span class="spv-kicker font-mono">LIVE SYSTEM PROMPT COMPILER</span>
            <strong class="spv-heading">Wizualizacja Mutacji Instrukcji Systemowej</strong>
          </div>
          <div class="spv-telemetry-strip font-mono tabular-nums">
            <span class="spv-metric">REV <strong>#${model.revision}</strong></span>
            <span class="spv-metric">ZMIANY <strong>${changedCount}</strong></span>
            <span class="spv-metric">BUDŻET <strong>${model.charCount}/${model.maxChars} zn. (${budgetPct}%)</strong></span>
          </div>
        </header>

        <div class="spv-budget-track">
          <div class="spv-budget-fill" style="width:${budgetPct}%"></div>
        </div>

        <div class="spv-grid">
          <div class="spv-radar-panel">
            <div class="spv-panel-label font-mono">
              <span>WEKTOR KALIBRACJI (6 OSI)</span>
              <span class="spv-traj-chip">${escapePromptVizHtml(model.trajectoryLabel.split(' ')[0].toUpperCase())}</span>
            </div>
            <div class="spv-radar-wrap">
              ${this.renderRadarSVG(model, { compact: false })}
            </div>
            <div class="spv-radar-legend font-mono">
              <span><i class="spv-swatch cyan"></i>Aktualny (#${model.revision})</span>
              <span><i class="spv-swatch dashed"></i>Poprzedni snapshot</span>
              <span><i class="spv-swatch amber"></i>Locked</span>
            </div>
          </div>

          <div class="spv-diff-panel">
            <div class="spv-panel-label font-mono">
              <span>ŻYWY BLOK <code>systemInstruction</code> (DIFF LINII)</span>
              <span>${latest ? escapePromptVizHtml(latest.source) : 'INIT'}</span>
            </div>
            <div class="spv-diff-lines">
              ${diffLinesHtml}
            </div>
          </div>
        </div>

        ${simControlsHtml}

        <div class="spv-mutation-log">
          <div class="spv-panel-label font-mono">
            <span>STRUMIEŃ REWIZJI PROMPTU</span>
            <span>OSTATNIE ${Math.min(6, model.mutationLog.length)} ZDARZEŃ</span>
          </div>
          <div class="spv-log-list">
            ${mutationLogHtml}
          </div>
        </div>
      </section>
    `;

    if (this.showSimControls) {
      this.container.querySelectorAll('[data-spv-probe]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-spv-probe');
          const probe = SIMULATION_PROBES.find(p => p.id === id);
          if (probe) {
            this.engine.recordExperience({
              type: probe.type,
              triggerText: probe.triggerText,
              decisionSummary: probe.decisionSummary,
              rationale: probe.rationale,
              domain: probe.domain,
              hadKnowledge: probe.hadKnowledge,
              outcomeQuality: 0.94
            });
          }
        });
      });
    }
  }

  renderCompact(model) {
    const topChanged = model.lineDiff.find(l => l.axisKey && l.status !== 'unchanged') ||
      model.lineDiff.find(l => l.axisKey) ||
      model.lineDiff[0];
    const latest = model.latestMutation;

    this.container.innerHTML = `
      <div class="spv-compact-shell">
        <div class="spv-compact-radar">
          ${this.renderRadarSVG(model, { compact: true })}
        </div>
        <div class="spv-compact-meta">
          <div class="spv-compact-head font-mono tabular-nums">
            <span class="spv-compact-rev">PROMPT REV #${model.revision}</span>
            <span>${model.charCount}/${model.maxChars} zn.</span>
          </div>
          <div class="spv-compact-reason font-mono">
            ${latest ? `${escapePromptVizHtml(latest.source)}: ${escapePromptVizHtml(latest.reason)}` : 'Oczekiwanie na mutację promptu'}
          </div>
          ${topChanged ? `
            <div class="spv-compact-line font-mono">
              <span class="spv-tag tag-${topChanged.status}">${escapePromptVizHtml(topChanged.statusTag)}</span>
              <span>${escapePromptVizHtml(topChanged.text)}</span>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  destroy() {
    this.destroyed = true;
    if (typeof this.unsubscribe === 'function') {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }
}

export const voiceEngine = new VoiceEngine();
