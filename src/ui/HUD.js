// @ts-nocheck -- TODO: migrate to strict checkJs
// System 'Holographic Loop' 4D — wielowarstwowe szkło optyczne (glassmorphism)
// reagujące na pozycję kursora w przestrzeni 3D oraz automatyczne skalowanie sprężynowe
// szerokości, krycia (opacity), oddechu i złożoności UI napędzane Punktami Fonetycznymi (PF).

import { voiceEngine } from '../ai/voiceEngine.js';
import { ekotoneMemoryDB } from '../ai/ekotoneMemoryDB.js';
import { sovereignSignatureChain, computeSha256Hex } from '../security/sovereignSignatureChain.js';
import { integrityCard } from '../security/integrityCard.js';
import { superConsciousnessKernel } from '../ai/superConsciousnessKernel.js';
import { openSecurityInspectorModal } from '../security/securityInspectorModal.js';
import { socialInteractionManager } from '../ai/socialInteractionManager.js';
import { fileOrderAgent } from '../security/fileOrderAgent.js';
import { localModelBridge, WEBGPU_MODEL_CATALOG, PC_LOCAL_MODEL_PRESETS } from '../ai/localModelBridge.js';
import { puffikSpeechEvolution } from '../ai/puffikSpeechEvolution.js';
import { puffikSpeechMemory } from '../ai/puffikSpeechMemory.js';
import { hud4DController } from '../ai/hud4DController.js';
import { openInteractiveGuideModal } from './interactiveGuide.js';
import * as d3 from 'd3';

const HOLO_PREFS_STORAGE_KEY = 'ekotone_holo_loop_prefs_v1';
const HOLO_TAB_IDS = ['model', 'optics', 'creatures', 'security'];
const WATERMARK_PREFS_STORAGE_KEY = 'ekotone_crypto_watermark_v1';

function clamp(val, min, max) {
  return val < min ? min : (val > max ? max : val);
}

function damp(current, target, lambda, dt) {
  const safeDt = clamp(dt || 0.016, 0.001, 0.05);
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}

function createSpring(initial = 0) {
  return { value: initial, velocity: 0, target: initial };
}

function stepSpring(spring, target, stiffness = 130, damping = 14, dt = 0.016) {
  spring.target = target;
  const totalDt = clamp(dt || 0.016, 0.001, 0.05);
  const substeps = totalDt > 0.02 ? 2 : 1;
  const stepDt = totalDt / substeps;

  for (let i = 0; i < substeps; i++) {
    const displacement = spring.value - target;
    const accel = -stiffness * displacement - damping * spring.velocity;
    spring.velocity += accel * stepDt;
    spring.value += spring.velocity * stepDt;
  }
  return spring.value;
}

/**
 * Fizyczny oscylator masowo-sprężynowy z tłumikiem wiskotycznym (m * a = -k * x - c * v).
 * Generuje krótkie, żywe drgania gasnące menu przy dodaniu nowych węzłów wiedzy.
 */
function createMassDampener(mass = 1.15, stiffness = 310, damping = 10.2) {
  return {
    value: 0,
    velocity: 0,
    mass,
    stiffness,
    damping,
    energy: 0
  };
}

function stepMassDampener(osc, dt = 0.016) {
  const totalDt = clamp(dt || 0.016, 0.001, 0.05);
  const substeps = totalDt > 0.02 ? 2 : 1;
  const stepDt = totalDt / substeps;
  const effMass = Math.max(0.45, osc.mass || 1.0);

  for (let i = 0; i < substeps; i++) {
    const force = -osc.stiffness * osc.value - osc.damping * osc.velocity;
    const accel = force / effMass;
    osc.velocity += accel * stepDt;
    osc.value += osc.velocity * stepDt;
  }

  const residual = Math.abs(osc.value) + Math.abs(osc.velocity) * 0.055;
  if (residual < 0.0015) {
    osc.value = 0;
    osc.velocity = 0;
    osc.energy = 0;
  } else {
    osc.energy = clamp(residual, 0, 1.6);
  }
  return osc.value;
}

export function resolveHoloComplexityTier(pf = 0) {
  const points = Math.max(0, Number(pf) || 0);
  if (points >= 650) return { tier: 3, code: 'SOVEREIGN', label: 'Złożoność IV · Siatka 4D', unlockedPlanes: 5 };
  if (points >= 320) return { tier: 2, code: 'CHÓR', label: 'Złożoność III · Matryca Rezonansu', unlockedPlanes: 4 };
  if (points >= 120) return { tier: 1, code: 'REZONANS', label: 'Złożoność II · Harmoniczne Szkło', unlockedPlanes: 3 };
  return { tier: 0, code: 'ISKRA', label: 'Złożoność I · Baza Optyczna', unlockedPlanes: 2 };
}

/**
 * Wyznacza parametry efektu Kwantowego Pulsu (Quantum Pulse) dla węzłów myśli
 * po osiągnięciu wysokich progów Punktów Fonetycznych (120 / 320 / 650 PF).
 */
export function resolveQuantumPulseConfig(phoneticPoints = 0, explicitTier = null) {
  const pf = Math.max(0, Number(phoneticPoints) || 0);
  const resolvedTier = explicitTier !== null && Number.isFinite(Number(explicitTier))
    ? clamp(Math.floor(Number(explicitTier)), 0, 3)
    : resolveHoloComplexityTier(pf).tier;

  if (resolvedTier <= 0 && pf < 120) {
    return {
      active: false,
      tier: 0,
      thresholdLabel: 'Czuwanie (<120 PF)',
      connectivity: clamp(pf / 120, 0, 0.2),
      rippleCount: 0,
      periodSec: 3.4,
      maxRadius: 22,
      baseAlpha: 0,
      latticeLinks: false
    };
  }
  if (resolvedTier === 1 || pf < 320) {
    const progress = clamp((pf - 120) / 200, 0, 1);
    return {
      active: true,
      tier: 1,
      thresholdLabel: 'Rezonans · 120+ PF',
      connectivity: parseFloat((0.32 + progress * 0.22).toFixed(3)),
      rippleCount: 1,
      periodSec: 2.55,
      maxRadius: 34,
      baseAlpha: 0.24,
      latticeLinks: false
    };
  }
  if (resolvedTier === 2 || pf < 650) {
    const progress = clamp((pf - 320) / 330, 0, 1);
    return {
      active: true,
      tier: 2,
      thresholdLabel: 'Synapsy · 320+ PF',
      connectivity: parseFloat((0.58 + progress * 0.22).toFixed(3)),
      rippleCount: 2,
      periodSec: 1.92,
      maxRadius: 46,
      baseAlpha: 0.31,
      latticeLinks: true
    };
  }
  const progress = clamp((pf - 650) / 450, 0, 1);
  return {
    active: true,
    tier: 3,
    thresholdLabel: 'Sieć 4D · 650+ PF',
    connectivity: parseFloat((0.84 + progress * 0.16).toFixed(3)),
    rippleCount: 3,
    periodSec: 1.46,
    maxRadius: 58,
    baseAlpha: 0.36,
    latticeLinks: true
  };
}

export const MULTIVERSE_STAGES = [
  {
    index: 0,
    code: 'ISKRA',
    name: 'Aethelgard Void',
    stageLabel: 'Stadium I · Pustka Aethelgardu',
    lightDesc: 'Głębokie indygo próżni i złocista korona pierwotna',
    tint: '#312e81',
    sunCol: '#fef9c3',
    coronaCol: '#f59e0b',
    keyLightCol: '#fef08a',
    baseLux: 1.05
  },
  {
    index: 1,
    code: 'REZONANS',
    name: 'Solaris Dawn',
    stageLabel: 'Stadium II · Świt Solaris',
    lightDesc: 'Szkarłatna mgławica świtu i brzoskwiniowy klucz światła',
    tint: '#831843',
    sunCol: '#fed7aa',
    coronaCol: '#f43f5e',
    keyLightCol: '#ffd6a5',
    baseLux: 1.25
  },
  {
    index: 2,
    code: 'CHÓR',
    name: 'Quantum Auroral',
    stageLabel: 'Stadium III · Kwantowa Zorza',
    lightDesc: 'Szmaragdowa zorza kwantowa i chłodny blask cyjanowy',
    tint: '#064e3b',
    sunCol: '#a7f3d0',
    coronaCol: '#10b981',
    keyLightCol: '#a5f3fc',
    baseLux: 1.38
  },
  {
    index: 3,
    code: 'SOVEREIGN',
    name: 'Chronos Obsidian',
    stageLabel: 'Stadium IV · Obsydian Chronosa',
    lightDesc: 'Obsydianowy błękit wieczności i ultrafioletowa aureola',
    tint: '#1e1b4b',
    sunCol: '#e0e7ff',
    coronaCol: '#6366f1',
    keyLightCol: '#c7d2fe',
    baseLux: 1.48
  }
];

const _rgbCache = new Map();
const _rgbaCache = new Map();

function hexToRgbTuple(hex = '#38bdf8') {
  const key = String(hex || '#38bdf8');
  const hit = _rgbCache.get(key);
  if (hit) return hit;

  const clean = key.replace('#', '').trim();
  let tuple = [56, 189, 248];
  if (clean.length === 3) {
    tuple = [
      parseInt(clean[0] + clean[0], 16) || 56,
      parseInt(clean[1] + clean[1], 16) || 189,
      parseInt(clean[2] + clean[2], 16) || 248
    ];
  } else if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      tuple = [r, g, b];
    }
  }
  if (_rgbCache.size > 64) _rgbCache.clear();
  _rgbCache.set(key, tuple);
  return tuple;
}

function rgbaStr(hex, alpha = 1) {
  const qAlpha = Math.round(clamp(alpha, 0, 1) * 100);
  const cacheKey = `${hex}|${qAlpha}`;
  const cached = _rgbaCache.get(cacheKey);
  if (cached) return cached;

  const [r, g, b] = hexToRgbTuple(hex);
  const str = `rgba(${r}, ${g}, ${b}, ${(qAlpha * 0.01).toFixed(2)})`;
  if (_rgbaCache.size > 512) _rgbaCache.clear();
  _rgbaCache.set(cacheKey, str);
  return str;
}

/**
 * Czysta funkcja obliczająca parametry mapy światła multiwersum dla wszystkich 4 stadiów ewolucji.
 */
export function computeUniverseLightSnapshot(telemetry = {}) {
  const angleDeg = Number.isFinite(Number(telemetry.lightAngle)) ? Number(telemetry.lightAngle) : -74;
  const angleRad = (angleDeg * Math.PI) / 180;
  const sleepBlend = clamp(Number(telemetry.sleepBlend) || 0, 0, 1);
  const rawIntensity = clamp(Number(telemetry.lightIntensity ?? 1.35), 0.1, 3.0);
  const rawRim = clamp(Number(telemetry.rimIntensity ?? 1.35), 0.05, 3.0);
  const luxFactor = clamp(rawIntensity * (1 - sleepBlend * 0.45), 0.12, 3.0);
  const rimFactor = clamp(rawRim * (1 - sleepBlend * 0.3), 0.1, 3.0);
  const activeStageIndex = ((Math.floor(Number(telemetry.epochIndex) || 0) % 4) + 4) % 4;
  const environment = String(telemetry.environment || 'studio');
  const liveKeyColor = String(telemetry.keyColor || MULTIVERSE_STAGES[activeStageIndex].keyLightCol);

  const sunDirX = Math.sin(angleRad);
  const sunDirY = -Math.cos(angleRad);

  const stages = MULTIVERSE_STAGES.map((st, idx) => {
    const isActive = idx === activeStageIndex;
    const stageAngleRad = angleRad + idx * (Math.PI * 0.25);
    const stageLux = clamp(luxFactor * (isActive ? 1.0 : 0.72) * (st.baseLux / 1.25), 0.15, 2.8);
    return {
      ...st,
      isActive,
      isLiveMultiverse: isActive && environment === 'multiverse',
      effectiveKeyColor: isActive && environment === 'multiverse' ? st.keyLightCol : (isActive ? liveKeyColor : st.keyLightCol),
      stageLux,
      terminatorPhase: Math.cos(stageAngleRad),
      beamAngleRad: stageAngleRad,
      coronaRadiusScale: clamp(0.75 + stageLux * 0.35 + rimFactor * 0.12, 0.65, 1.85)
    };
  });

  return {
    environment,
    activeStageIndex,
    activeStageName: stages[activeStageIndex].name,
    lightAngleDeg: angleDeg,
    angleRad,
    sunDirX,
    sunDirY,
    luxFactor,
    rimFactor,
    sleepBlend,
    liveKeyColor,
    stages
  };
}

export const OPTICAL_PROJECTION_MODES = ['hybrid', 'azimuth', 'prism', 'subtle'];

/**
 * Czysta funkcja łącząca wszystkie wektory światła sceny 3D (azymut, klucz, rim, Multiwersum,
 * sen, bliskość i fale uderzeniowe) w parametry dynamicznego rozmycia krawędziowego 4D.
 */
export function computeOpticalProjectionState(telemetry = {}, opts = {}) {
  const enabled = opts.enabled !== false;
  const mode = OPTICAL_PROJECTION_MODES.includes(opts.mode) ? opts.mode : 'hybrid';

  const snap = computeUniverseLightSnapshot(telemetry);
  const stage = snap.stages[snap.activeStageIndex] || MULTIVERSE_STAGES[0];
  const proximity = clamp(Number(telemetry.proximity) || 0, 0, 1);
  const shockBoost = clamp(
    (Number(telemetry.boopShockwave) || 0) * 0.65 + (Number(telemetry.fusionSpike) || 0) * 0.85,
    0,
    1.5
  );

  const keyHex = snap.environment === 'multiverse' ? stage.keyLightCol : (telemetry.keyColor || stage.keyLightCol);
  const rimHex = stage.rimLightCol || '#38bdf8';
  const [kr, kg, kb] = hexToRgbTuple(keyHex);
  const [rr, rg, rb] = hexToRgbTuple(rimHex);

  const modeGain = mode === 'subtle' ? 0.55 : (mode === 'prism' ? 1.18 : (mode === 'azimuth' ? 1.05 : 1.0));
  const rawBlurPx = enabled
    ? clamp(
        (10.5 + snap.luxFactor * 5.2 + snap.rimFactor * 4.4 + proximity * 4.2 + shockBoost * 6.5) * modeGain,
        8,
        34
      )
    : 12;

  const edgeSaturationPct = enabled
    ? Math.round(clamp(155 + snap.luxFactor * 22 + snap.rimFactor * 16 + shockBoost * 24, 140, 235))
    : 155;

  const edgeOffsetX = enabled ? snap.sunDirX * (9.5 + snap.luxFactor * 3.5) : 0;
  const edgeOffsetY = enabled ? snap.sunDirY * (9.5 + snap.luxFactor * 3.5) : 0;

  const prismAlpha = !enabled
    ? 0
    : clamp(
        (mode === 'prism' ? 0.68 : mode === 'hybrid' ? 0.44 : mode === 'azimuth' ? 0.34 : 0.16) *
          (0.6 + snap.rimFactor * 0.28 + shockBoost * 0.35) *
          (1 - snap.sleepBlend * 0.35),
        0,
        0.92
      );

  const rimAlpha = !enabled
    ? 0.14
    : clamp(
        (0.28 + snap.luxFactor * 0.22 + snap.rimFactor * 0.18 + shockBoost * 0.25) * (mode === 'subtle' ? 0.65 : 1.0),
        0.14,
        0.95
      );

  const scanAlpha = !enabled || mode === 'subtle'
    ? 0
    : clamp(0.14 + snap.rimFactor * 0.08 + shockBoost * 0.12, 0.05, 0.36);

  return {
    enabled,
    mode,
    angleDeg: snap.lightAngleDeg,
    angleRad: snap.angleRad,
    edgeBlurPx: Number(rawBlurPx.toFixed(2)),
    edgeSaturationPct,
    edgeOffsetX: Number(edgeOffsetX.toFixed(2)),
    edgeOffsetY: Number(edgeOffsetY.toFixed(2)),
    keyRgbTriplet: `${kr}, ${kg}, ${kb}`,
    rimRgbTriplet: `${rr}, ${rg}, ${rb}`,
    prismAlpha: Number(prismAlpha.toFixed(3)),
    rimAlpha: Number(rimAlpha.toFixed(3)),
    scanAlpha: Number(scanAlpha.toFixed(3)),
    luxFactor: snap.luxFactor,
    rimFactor: snap.rimFactor
  };
}

export class HolographicLoopHUD {
  constructor() {
    this.mounted = false;
    this.enabled = true;
    this.collapsed = false;
    this.followCursor3D = true;
    this.loopAnimated = true;
    this.singleEyeMode = false;
    this.depthGain = 1.0; // 1.0x | 1.6x
    this.projectionEnabled = true;
    this.projectionMode = 'hybrid';
    this.companionActive = true;
    this.activeHoloTab = 'model';

    this.stageEl = null;
    this.deckEl = null;
    this.eyeApertureEl = null;
    this.eyeGaugeEl = null;
    this.layerDeepEl = null;
    this.layerLoopEl = null;
    this.layerGlassEl = null;
    this.layerReticleEl = null;

    this.tabButtons = [];
    this.tabPanes = {};

    this.readoutCoordsEl = null;
    this.readoutTiltEl = null;
    this.readoutDepthEl = null;
    this.readoutModeEl = null;
    this.readoutPfEl = null;
    this.readoutSpringEl = null;
    this.readoutComplexityEl = null;
    this.readoutOscEl = null;
    this.readoutQuantumEl = null;
    this.readoutOpticsEl = null;
    this.readoutCompanionEl = null;
    this.readoutSocialEl = null;
    this.readoutSuperKernelEl = null;
    this.readoutUniverseEl = null;
    this.minimapCanvasEl = null;
    this.fusionStatsEl = null;
    this.fusionPfFillEl = null;
    this.fusionPfReadoutEl = null;
    this.fusionLedgerEl = null;
    this.matrixBars = [];
    this.btnMode = null;
    this.btnDepth = null;
    this.btnAnim = null;
    this.btnSingleEye = null;
    this.btnPulseNode = null;
    this.btnUniverseAtlas = null;
    this.btnOrbitalAnchor = null;
    this.btnDragMode = null;
    this.btnResetFusions = null;
    this.btnProjMode = null;
    this.btnProjToggle = null;
    this.btnCompanion = null;
    this.btnPuffikSpin = null;
    this.btnLocalCore = null;
    this.btnVerbosity = null;
    this.btnKernelHalt = null;
    this.btnOpenGov = null;
    this.btnGuideOpen = null;
    this.superKernelBadgeEl = null;
    this.btnCollapse = null;

    this.aiStatusBadgeEl = null;
    this.aiStatusTextEl = null;
    this.aiCorsHintEl = null;
    this.aiProgressWrapEl = null;
    this.aiProgressFillEl = null;
    this.aiProgressPctEl = null;
    this.aiProviderButtons = [];
    this.aiWebgpuRowEl = null;
    this.aiPcRowEl = null;
    this.aiWebgpuSelectEl = null;
    this.aiPcSelectEl = null;
    this.aiPcEndpointEl = null;
    this.aiBtnLoad = null;
    this.aiBtnUnload = null;
    this.aiBtnDetectPc = null;
    this.aiBtnPing = null;
    this.aiBtnHoloSync = null;
    this.aiBtnIdleAi = null;

    this.onSelectMultiverseStage = null;
    this.onAdvanceEpoch = null;
    this.onAdjustLightAngle = null;
    this.onFocusThoughtNode = null;
    this.onNodeFusion = null;
    this.onNodeDragStateChange = null;
    this.onToggleCompanion = null;
    this.onSummonCompanion = null;
    this.onSpinCompanion = null;
    this.onCycleFormation = null;
    this.onCycleCompanionEyeMood = null;
    this.onTestPuffikSpeech = null;
    this.onRewardPuffikSpeech = null;
    this.onResetPuffikSpeech = null;
    this.onQuickAiTest = null;
    this.companionFormationMode = 'free';
    this.companionEyeMoodOverride = 'auto';
    this.unsubscribeAiBridge = null;
    this.unsubscribeSpeechEvo = null;

    this.opticalDamped = {
      blurPx: 19.5,
      angleDeg: -74,
      offsetX: -8,
      offsetY: -2,
      prismAlpha: 0.44,
      rimAlpha: 0.52
    };

    this.fusionSpikeEnergy = 0;
    this.lastFusionPf = 0;
    this.fusionCombo = 0;
    this.totalFusions = 0;
    this.fusionHistory = [];

    this.neuralAudit = {
      merkleRoot: '0000000000000000',
      watermarkStream: 'ZWM2|1|INIT|END',
      watermarkEpoch: 1,
      processes: [],
      verifiedOk: true,
      lastVerifyLabel: 'Oczekuje na weryfikację'
    };
    this.lastNeuralRefreshMs = 0;
    this.neuralRefreshInFlight = false;

    // Stan docelowy z przestrzeni 3D
    this.target = {
      ndcX: 0,
      ndcY: 0,
      worldX: 0,
      worldY: 0,
      worldZ: 0,
      distance: 1.5,
      isOverCreature: false,
      cameraAzimuth: 0,
      cameraElevation: 0,
      isSpeaking: false,
      isSleeping: false,
      environment: 'studio'
    };

    // Cztery niezależnie tłumione warstwy głębokości 4D (zero alokacji per-frame)
    this.strata = {
      deepX: 0,
      deepY: 0,
      loopX: 0,
      loopY: 0,
      glassX: 0,
      glassY: 0,
      reticleX: 0,
      reticleY: 0,
      proximity: 0
    };

    // Stan sprężynowy ewolucji fonetycznej, oscylatora masy-tłumika oraz widoku Jednego Oka
    this.phoneticPoints = 0;
    this.lastSeenPhoneticPoints = 0;
    this.knownConceptsCount = 0;
    this.knowledgeNodesCount = 0;
    this.lastSeenTotalNodes = 0;
    this.hasInitializedNodeBaseline = false;
    this.generationEpoch = 0;
    this.breathPhase = 0;
    this.learningImpulse = 0;
    this.widthSpring = createSpring(276);
    this.dockBonusSpring = createSpring(0);
    this.opacitySpring = createSpring(0.78);
    this.complexitySpring = createSpring(0);

    // Oscylator mass-dampener wyzwalany przy dodaniu nowych węzłów wiedzy
    this.nodeOscillator = createMassDampener(1.15, 310, 10.2);
    this.lastOscZeroApplied = true;
    this.totalOscPulses = 0;

    // Przewijanie rolką myszy w trybie Widoku Jednego Oka (spring-damped offset)
    this.singleEyeScrollTarget = 0;
    this.singleEyeScrollSpring = createSpring(0);
    this.lastAppliedEyeScrollY = 0;

    this.lastAppliedWidthPx = -1;
    this.lastAppliedDockBonusPx = -1;
    this.lastAppliedComplexityTier = -1;
    this.lastScalingState = {
      phoneticPoints: 0,
      tier: 0,
      tierLabel: 'Złożoność I · Baza Optyczna',
      widthPx: 276,
      dockBonusPx: 0,
      widthScale: 1,
      opacity: 0.78,
      breathFactor: 0,
      complexity: 0,
      unlockedPlanes: 2,
      springVelocity: 0,
      oscDisplacement: 0,
      oscVelocity: 0,
      oscEnergy: 0,
      oscY: 0,
      oscScale: 1,
      singleEyeMode: false,
      eyeScrollY: 0,
      knowledgeNodesTotal: 0
    };

    this.unsubscribeNeuro = null;
    this.unsubscribeMemory = null;
    this.unsubscribeSpatial = null;
    this.unsubscribeKernel = null;
    this.unsubscribeSocial = null;
    this.unsubscribeFileAgent = null;
    this.cachedDeckRect = null;
    this.lastDeckRectMs = 0;
    this.lastUiSyncMs = 0;
    this.lastOscUiSyncMs = 0;
    this.oscMode = 'wave'; // 'wave' | 'spectrum' | 'dual'
    this.oscCtx = null;
    this.onNotification = null;

    this.handleWheelBound = (e) => this.handleSingleEyeWheel(e);
    this.handleKeyDownBound = (e) => this.handleKeyDown(e);

    this.loadPrefs();
  }

  loadPrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(HOLO_PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.followCursor3D === 'boolean') this.followCursor3D = parsed.followCursor3D;
      if (typeof parsed.loopAnimated === 'boolean') this.loopAnimated = parsed.loopAnimated;
      if (typeof parsed.collapsed === 'boolean') this.collapsed = parsed.collapsed;
      if (typeof parsed.singleEyeMode === 'boolean') this.singleEyeMode = parsed.singleEyeMode;
      if (typeof parsed.depthGain === 'number') this.depthGain = parsed.depthGain > 1.2 ? 1.6 : 1.0;
      if (typeof parsed.projectionEnabled === 'boolean') this.projectionEnabled = parsed.projectionEnabled;
      if (OPTICAL_PROJECTION_MODES.includes(parsed.projectionMode)) this.projectionMode = parsed.projectionMode;
      if (HOLO_TAB_IDS.includes(parsed.activeHoloTab)) this.activeHoloTab = parsed.activeHoloTab;
    } catch {}
  }

  savePrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(HOLO_PREFS_STORAGE_KEY, JSON.stringify({
        followCursor3D: this.followCursor3D,
        loopAnimated: this.loopAnimated,
        collapsed: this.collapsed,
        singleEyeMode: this.singleEyeMode,
        depthGain: this.depthGain,
        projectionEnabled: this.projectionEnabled,
        projectionMode: this.projectionMode,
        activeHoloTab: this.activeHoloTab
      }));
    } catch {}
  }

  init(options = {}) {
    this.onNotification = typeof options.onNotification === 'function' ? options.onNotification : null;
    this.onSelectMultiverseStage = typeof options.onSelectMultiverseStage === 'function' ? options.onSelectMultiverseStage : null;
    this.onAdvanceEpoch = typeof options.onAdvanceEpoch === 'function' ? options.onAdvanceEpoch : null;
    this.onAdjustLightAngle = typeof options.onAdjustLightAngle === 'function' ? options.onAdjustLightAngle : null;
    this.onFocusThoughtNode = typeof options.onFocusThoughtNode === 'function' ? options.onFocusThoughtNode : null;
    this.onNodeFusion = typeof options.onNodeFusion === 'function' ? options.onNodeFusion : null;
    this.onNodeDragStateChange = typeof options.onNodeDragStateChange === 'function' ? options.onNodeDragStateChange : null;
    this.onToggleCompanion = typeof options.onToggleCompanion === 'function' ? options.onToggleCompanion : null;
    this.onSummonCompanion = typeof options.onSummonCompanion === 'function' ? options.onSummonCompanion : null;
    this.onSpinCompanion = typeof options.onSpinCompanion === 'function' ? options.onSpinCompanion : null;
    this.onCycleFormation = typeof options.onCycleFormation === 'function' ? options.onCycleFormation : null;
    this.onCycleCompanionEyeMood = typeof options.onCycleCompanionEyeMood === 'function' ? options.onCycleCompanionEyeMood : null;
    this.onTestPuffikSpeech = typeof options.onTestPuffikSpeech === 'function' ? options.onTestPuffikSpeech : null;
    this.onRewardPuffikSpeech = typeof options.onRewardPuffikSpeech === 'function' ? options.onRewardPuffikSpeech : null;
    this.onResetPuffikSpeech = typeof options.onResetPuffikSpeech === 'function' ? options.onResetPuffikSpeech : null;
    this.onQuickAiTest = typeof options.onQuickAiTest === 'function' ? options.onQuickAiTest : null;
    if (typeof options.companionActive === 'boolean') this.companionActive = options.companionActive;
    if (typeof options.companionFormationMode === 'string') this.companionFormationMode = options.companionFormationMode;
    if (typeof options.companionEyeMoodOverride === 'string') this.companionEyeMoodOverride = options.companionEyeMoodOverride;
    if (typeof document === 'undefined' || !document.body || this.mounted) return;

    this.createDom();
    this.bindEvents();
    this.setHoloTab(this.activeHoloTab);
    this.syncControlsUI();
    this.syncAiBridgeUI();
    this.syncSuperKernelUI();
    this.syncSocialUI();
    this.syncPuffikSpeechUI();
    this.syncPuffikSpeechMemoryUI();
    this.refreshNeuralSecurityAudit('init');
    this.applySingleEyeDomState();
    this.mounted = true;

    cryptographicWatermarkOverlay.init({
      loopManaged: true,
      enabled: options.watermarkEnabled !== false
    });

    orbitalThoughtVisualizer.init({
      loopManaged: true,
      enabled: options.orbitalEnabled !== false,
      onDragStateChange: (isDragging) => {
        if (this.onNodeDragStateChange) this.onNodeDragStateChange(isDragging);
      },
      onFocusThoughtNode: (node) => {
        this.triggerKnowledgeImpulse(1, { source: 'orbital_node_click', label: node?.label });
        if (voiceEngine?.triggerSpatialVoiceShift && node) {
          voiceEngine.triggerSpatialVoiceShift({
            nodeX: node.x,
            nodeY: node.y,
            headX: orbitalThoughtVisualizer.headX,
            headY: orbitalThoughtVisualizer.headY,
            radiusScale: orbitalThoughtVisualizer.lastOrbitRadius || 240,
            depthZ: node.depthZ ?? -0.85,
            sourceLabel: node.label,
            triggerKind: 'focus'
          });
        }
        if (this.onFocusThoughtNode) {
          this.onFocusThoughtNode(node);
        } else if (this.onNotification && node) {
          this.onNotification(`Węzeł myśli „${node.label}” wysłał impuls rezonansu do Ekotone.`);
        }
      },
      onNodeFusion: (fusion) => this.handleOrbitalNodeFusion(fusion)
    });

    universeLightMap.init({
      minimapCanvas: this.minimapCanvasEl,
      minimapStatusEl: this.readoutUniverseEl,
      onSelectStage: (stageIdx) => {
        if (this.onSelectMultiverseStage) {
          this.onSelectMultiverseStage(stageIdx);
        }
      },
      onAdvanceEpoch: () => {
        if (this.onAdvanceEpoch) {
          this.onAdvanceEpoch();
        }
      },
      onAdjustLightAngle: (deltaDeg) => {
        if (this.onAdjustLightAngle) {
          this.onAdjustLightAngle(deltaDeg);
        }
      },
      onToggleSingleEye: () => {
        this.setSingleEyeMode(!this.singleEyeMode);
      }
    });

    this.syncFromVoiceEngineSnapshot();
    if (!this.unsubscribeNeuro && voiceEngine?.subscribeNeuroVoice) {
      this.unsubscribeNeuro = voiceEngine.subscribeNeuroVoice(() => {
        this.syncFromVoiceEngineSnapshot();
      });
    }
    if (!this.unsubscribeMemory && ekotoneMemoryDB?.subscribe) {
      this.unsubscribeMemory = ekotoneMemoryDB.subscribe((ev) => {
        if (!ev || !ev.type) return;
        const isKnowledgeAdd =
          (ev.type === 'KNOWLEDGE_UPDATED' && ev.domain !== 'semantic_facts_deleted') ||
          ev.type === 'MILESTONE_UNLOCKED' ||
          ev.type === 'EXPERIENCE_RECORDED';
        if (isKnowledgeAdd) {
          this.triggerKnowledgeImpulse(Number(ev.count) || 1, {
            source: ev.type,
            domain: ev.domain || 'memory'
          });
        }
      });
    }
    if (!this.unsubscribeSpatial && voiceEngine?.subscribeSpatialAudio) {
      this.unsubscribeSpatial = voiceEngine.subscribeSpatialAudio((snap) => {
        this.syncSpatialAudioUI(snap);
      });
      if (voiceEngine.getSpatialAudioTelemetry) {
        this.syncSpatialAudioUI(voiceEngine.getSpatialAudioTelemetry());
      }
    }
    if (!this.unsubscribeKernel && superConsciousnessKernel?.subscribe) {
      this.unsubscribeKernel = superConsciousnessKernel.subscribe((kSnap) => {
        this.syncSuperKernelUI(kSnap);
        this.refreshNeuralSecurityAudit('kernel');
      });
      this.syncSuperKernelUI();
    }
    if (!this.unsubscribeSocial && socialInteractionManager?.subscribe) {
      this.unsubscribeSocial = socialInteractionManager.subscribe((sSnap) => {
        this.syncSocialUI(sSnap);
      });
    }
    if (!this.unsubscribeFileAgent && fileOrderAgent?.subscribe) {
      this.unsubscribeFileAgent = fileOrderAgent.subscribe(() => {
        this.refreshNeuralSecurityAudit('file_agent');
      });
    }
    if (!this.unsubscribeAiBridge && localModelBridge?.subscribe) {
      this.unsubscribeAiBridge = localModelBridge.subscribe((aiSnap) => {
        this.syncAiBridgeUI(aiSnap);
        this.refreshNeuralSecurityAudit('local_ai');
      });
    }
  }

  syncFromVoiceEngineSnapshot() {
    if (!voiceEngine?.getEvolutionJournalSnapshot) return;
    try {
      const snap = voiceEngine.getEvolutionJournalSnapshot();
      if (!snap) return;
      const nextPf = Math.max(0, Number(snap.phoneticPoints) || 0);
      this.knownConceptsCount = Number(snap.knownConceptsCount) || 0;
      const cachedKnowledge = voiceEngine.cachedKnowledgeForGraph;
      const graphNodes = cachedKnowledge
        ? (cachedKnowledge.semanticFacts?.length || 0) +
          (cachedKnowledge.encyclopedia?.length || 0) +
          (cachedKnowledge.dictionary?.length || 0)
        : 0;
      this.knowledgeNodesCount = graphNodes;
      this.generationEpoch = Number(snap.generationEpoch) || 0;
      this.updatePhoneticScaling(nextPf, 0.016, {
        knownConceptsCount: this.knownConceptsCount,
        knowledgeNodesCount: this.knowledgeNodesCount,
        generationEpoch: this.generationEpoch,
        isSpeaking: this.target.isSpeaking,
        isSleeping: this.target.isSleeping
      });
    } catch {}
  }

  createDom() {
    // 1. Warstwa przestrzenna 4D na cały viewport (pointer-events: none — nigdy nie blokuje sceny 3D)
    const existingStage = document.getElementById('ekotone-holo-spatial-stage');
    if (existingStage) existingStage.remove();

    const stage = document.createElement('div');
    stage.id = 'ekotone-holo-spatial-stage';
    stage.className = 'holo-spatial-stage';
    stage.setAttribute('data-holo-complexity', '0');
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = `
      <div class="holo-stratum holo-stratum-deep" id="holo-stratum-deep">
        <div class="holo-deep-aperture"></div>
      </div>
      <div class="holo-stratum holo-stratum-loop" id="holo-stratum-loop">
        <svg class="holo-orbital-svg" viewBox="0 0 400 400" fill="none">
          <circle cx="200" cy="200" r="184" class="holo-arc-outer" />
          <circle cx="200" cy="200" r="158" class="holo-arc-inner" />
          <circle cx="200" cy="200" r="132" class="holo-arc-dash" />
          <circle cx="200" cy="200" r="108" class="holo-arc-harmonics" />
          <circle cx="200" cy="200" r="194" class="holo-arc-sovereign" />
        </svg>
      </div>
      <div class="holo-stratum holo-stratum-reticle" id="holo-stratum-reticle">
        <div class="holo-cursor-beacon">
          <span class="holo-beacon-ring"></span>
          <span class="holo-beacon-cross holo-cross-h"></span>
          <span class="holo-beacon-cross holo-cross-v"></span>
        </div>
      </div>
    `;
    document.body.appendChild(stage);

    // 2. Interaktywna soczewka glassmorphism 'Holographic Loop 4D' w lewym dolnym sektorze
    const existingDeck = document.getElementById('ekotone-holo-loop-deck');
    if (existingDeck) existingDeck.remove();

    const deck = document.createElement('section');
    deck.id = 'ekotone-holo-loop-deck';
    deck.className = 'holo-loop-deck';
    deck.setAttribute('data-holo-complexity', '0');
    deck.setAttribute('aria-label', 'Holographic Loop 4D');
    deck.innerHTML = `
      <div class="holo-glass-chassis holo-stratum-glass" id="holo-stratum-glass">
        <div class="holo-edge-blur-veil" aria-hidden="true"></div>
        <div class="holo-fresnel-rim" aria-hidden="true"></div>
        <div class="holo-prism-fringe" aria-hidden="true"></div>
        <div class="holo-proj-scanlines" aria-hidden="true"></div>
        <div class="holo-caustic-sheen" aria-hidden="true"></div>

        <header class="holo-deck-head">
          <div class="holo-title-group">
            <div class="holo-mini-rings" aria-hidden="true">
              <span class="holo-ring-a"></span>
              <span class="holo-ring-b"></span>
              <span class="holo-ring-c"></span>
            </div>
            <h2 class="holo-deck-title">Hologram 4D · Kokpit</h2>
          </div>
          <div class="holo-head-right">
            <span class="holo-mode-meta font-mono" id="holo-readout-mode">3D · Aktywna</span>
            <button type="button" class="holo-icon-btn holo-guide-open-btn whitespace-nowrap shrink-0" id="holo-btn-guide" title="Otwórz działającą polską instrukcję obsługi z przyciskami testowymi">? Instrukcja</button>
            <button type="button" class="holo-icon-btn whitespace-nowrap shrink-0" id="holo-btn-collapse" aria-label="Zwiń lub rozwiń panel Hologramu 4D" title="Zwiń / Rozwiń">_</button>
          </div>
        </header>

        <div class="holo-deck-body" id="holo-deck-body">
          <nav class="holo-nav-tabs" role="tablist" aria-label="Sekcje Hologramu 4D">
            <button type="button" role="tab" class="holo-nav-tab active whitespace-nowrap shrink-0" id="holo-tab-model" data-holo-tab="model" title="Podłącz darmowy model w przeglądarce lub własną Ollamę / Phi">Model AI</button>
            <button type="button" role="tab" class="holo-nav-tab whitespace-nowrap shrink-0" id="holo-tab-optics" data-holo-tab="optics" title="Głębia 4D, rozmycie światłem, węzły myśli i atlas wszechświata">Optyka 4D</button>
            <button type="button" role="tab" class="holo-nav-tab whitespace-nowrap shrink-0" id="holo-tab-creatures" data-holo-tab="creatures" title="Niebieski Puffik, sterowanie dłonią, rozmowy istot i głos 3D">Maluchy</button>
            <button type="button" role="tab" class="holo-nav-tab whitespace-nowrap shrink-0" id="holo-tab-security" data-holo-tab="security" title="Hasze procesów SHA-256, znak ZWM2 i Agent Porządku Plików">Ochrona</button>
          </nav>

          <!-- ZAKŁADKA 1: DARMOWY MODEL LOKALNY AI -->
          <div class="holo-tab-panel is-active" data-holo-pane="model">
            <p class="holo-section-lead">Podłącz darmowy model działający lokalnie w przeglądarce albo własny model z komputera (Microsoft Phi-4, Bielik, Qwen) — bez kluczy API.</p>

            <div class="holo-ai-deck" id="holo-ai-deck">
              <div class="holo-ai-head">
                <span class="holo-lbl font-mono">Silnik Lokalny AI</span>
                <span class="holo-val font-mono tabular-nums" id="holo-ai-status-badge">Gotowy · Niepodłączony</span>
              </div>

              <div class="holo-provider-switch" role="group" aria-label="Wybór źródła modelu AI">
                <button type="button" class="holo-ctrl-btn active whitespace-nowrap shrink-0" data-ai-provider="webgpu" title="Działa bezpośrednio w przeglądarce bez instalowania dodatków">Przeglądarka WebGPU</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" data-ai-provider="ollama" title="Połącz z lokalną Ollamą na komputerze (port 11434)">Ollama PC</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" data-ai-provider="lmstudio" title="Połącz z LM Studio lub innym lokalnym adresem OpenAI API">LM Studio</button>
              </div>

              <div class="holo-ai-field-row" id="holo-ai-webgpu-row">
                <label class="holo-ai-lbl" for="holo-ai-webgpu-select">Wbudowany model (offline po pobraniu)</label>
                <select id="holo-ai-webgpu-select" class="holo-ai-select">
                  ${WEBGPU_MODEL_CATALOG.map(m => `<option value="${m.id}">${m.label} (${m.vramHint})</option>`).join('')}
                </select>
                <div class="holo-actions-row">
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-ai-load" title="Pobierz do pamięci podręcznej i uruchom lokalnie na GPU">Załaduj Model</button>
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-ai-unload" title="Zwolnij pamięć karty graficznej">Rozładuj</button>
                </div>
              </div>

              <div class="holo-ai-field-row" id="holo-ai-pc-row" hidden>
                <label class="holo-ai-lbl" for="holo-ai-pc-endpoint">Adres serwera na Twoim komputerze</label>
                <input type="text" id="holo-ai-pc-endpoint" class="holo-ai-input font-mono" value="http://localhost:11434" placeholder="http://localhost:11434" />
                <label class="holo-ai-lbl" for="holo-ai-pc-select">Twój model lokalny (Microsoft Phi-4 / Bielik / wykryte)</label>
                <select id="holo-ai-pc-select" class="holo-ai-select">
                  ${PC_LOCAL_MODEL_PRESETS.map(p => `<option value="${p.id}">${p.label}</option>`).join('')}
                </select>
                <div class="holo-actions-row">
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-ai-detect-pc" title="Wyszukaj modele zainstalowane lokalnie na dysku PC">Wykryj Modele PC</button>
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-ai-ping" title="Wyślij szybkie powitanie do modelu i zobacz reakcję hologramu">Test Rozmowy</button>
                </div>
              </div>

              <div class="holo-ai-progress-wrap" id="holo-ai-progress-wrap" hidden>
                <div class="holo-ai-progress-track">
                  <div class="holo-ai-progress-fill" id="holo-ai-progress-fill"></div>
                </div>
                <span class="holo-ai-progress-pct font-mono tabular-nums" id="holo-ai-progress-pct">0%</span>
              </div>

              <p class="holo-ai-status-text font-mono" id="holo-ai-status-text">Kliknij „Załaduj Model”, aby uruchomić darmowe AI w przeglądarce.</p>
              <p class="holo-ai-cors-hint" id="holo-ai-cors-hint" hidden></p>

              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn active whitespace-nowrap shrink-0" id="holo-btn-ai-holo-sync" title="Światło i krawędzie hologramu pulsują podczas odpowiedzi modelu">Pulsacja Hologramu WŁ</button>
                <button type="button" class="holo-ctrl-btn active whitespace-nowrap shrink-0" id="holo-btn-ai-idle-talk" title="Model może wymyślać krótkie rozmowy Ekotone i Puffika w spoczynku">Dialogi AI Maluchów WŁ</button>
              </div>
              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-ai-ping-main" title="Wyślij szybkie zapytanie testowe do Econy i zobacz efekt na hologramie">Przetestuj Econę teraz</button>
              </div>
            </div>
          </div>

          <!-- ZAKŁADKA 2: OPTYKA 4D I WĘZŁY MYŚLI -->
          <div class="holo-tab-panel" data-holo-pane="optics" hidden>
            <p class="holo-section-lead">Rozmycie krawędzi napędzane światłem sceny, głębia paralaksy 4D, fuzja węzłów myśli i mapa Multiwersum.</p>

            <div class="holo-strata-preview" aria-hidden="true">
              <span class="holo-plane holo-plane-0"></span>
              <span class="holo-plane holo-plane-1"></span>
              <span class="holo-plane holo-plane-2 holo-tier-1"></span>
              <span class="holo-plane holo-plane-3 holo-tier-2"></span>
              <span class="holo-plane holo-plane-4 holo-tier-3"></span>
            </div>

            <div class="holo-telemetry-grid font-mono tabular-nums">
              <div class="holo-metric-row">
                <span class="holo-lbl">Kursor 3D</span>
                <span class="holo-val" id="holo-readout-coords">0.00, 0.00, 0.00</span>
              </div>
              <div class="holo-metric-row">
                <span class="holo-lbl">Paralaksa 4D</span>
                <span class="holo-val" id="holo-readout-tilt">0.0° / 0.0° · 1.0x</span>
              </div>
              <div class="holo-metric-row">
                <span class="holo-lbl">Projekcja 4D</span>
                <span class="holo-val" id="holo-readout-optics">20px · -74° · Hybryda</span>
              </div>
              <div class="holo-metric-row">
                <span class="holo-lbl">Bliskość Bytu</span>
                <span class="holo-val" id="holo-readout-depth">18% · Przestrzeń</span>
              </div>
              <div class="holo-metric-row holo-complexity-row holo-tier-1">
                <span class="holo-lbl">Oddech Sprężyny</span>
                <span class="holo-val" id="holo-readout-spring">276px · 78% krycia</span>
              </div>
              <div class="holo-metric-row holo-complexity-row holo-tier-2">
                <span class="holo-lbl">Rozwój Fonetyczny</span>
                <span class="holo-val" id="holo-readout-pf">0 PF · Epoka #0</span>
              </div>
              <div class="holo-metric-row holo-complexity-row holo-tier-3">
                <span class="holo-lbl">Siatka Złożoności</span>
                <span class="holo-val" id="holo-readout-complexity">0 pojęć · LVL 4</span>
              </div>
              <div class="holo-metric-row holo-osc-row">
                <span class="holo-lbl">Masa &amp; Rolka</span>
                <span class="holo-val" id="holo-readout-osc">Spoczynek · 0 węzłów</span>
              </div>
              <div class="holo-metric-row">
                <span class="holo-lbl">Kwantowy Puls</span>
                <span class="holo-val" id="holo-readout-quantum">Czuwanie · 0% sieci</span>
              </div>
            </div>

            <div class="holo-harmonic-matrix holo-tier-2" aria-hidden="true">
              <span class="holo-matrix-bar" data-bar="0"></span>
              <span class="holo-matrix-bar" data-bar="1"></span>
              <span class="holo-matrix-bar" data-bar="2"></span>
              <span class="holo-matrix-bar" data-bar="3"></span>
              <span class="holo-matrix-bar" data-bar="4"></span>
            </div>

            <div class="holo-universe-mini-panel" id="holo-universe-mini-panel">
              <div class="holo-universe-mini-head">
                <span class="holo-lbl font-mono">Mapa Światła Multiwersum</span>
                <span class="holo-val font-mono tabular-nums" id="holo-readout-universe">I · Pustka Aethelgardu</span>
              </div>
              <canvas id="holo-universe-minimap-canvas" class="holo-universe-minimap-canvas" width="260" height="84" title="Kliknij ćwiartkę stadium, aby przełączyć światło sceny"></canvas>
            </div>

            <div class="holo-fusion-console" id="holo-fusion-console">
              <div class="holo-fusion-head">
                <span class="holo-lbl font-mono">Fuzja Węzłów i Skok PF</span>
                <span class="holo-val font-mono tabular-nums" id="holo-fusion-stats">0 fuzji · x1.0</span>
              </div>
              <div class="holo-fusion-meter-row">
                <div class="holo-fusion-meter-track">
                  <div class="holo-fusion-meter-fill" id="holo-fusion-pf-fill"></div>
                </div>
                <span class="holo-fusion-pf-readout font-mono tabular-nums" id="holo-fusion-pf-readout">+0 PF</span>
              </div>
              <div class="holo-fusion-ledger font-mono" id="holo-fusion-ledger">
                <span class="holo-fusion-empty">Przeciągnij jeden węzeł na drugi, aby połączyć myśli.</span>
              </div>
              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-drag-mode" title="Tryb chwytania i przeciągania węzłów myśli">Chwyt: Hybryda</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-reset-fusions" title="Rozdziel połączone pary i odśwież orbity">Rozdziel</button>
              </div>
            </div>

            <div class="holo-actions-row">
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-proj-mode" title="Tryb rozmycia krawędzi 4D zależnego od światła 3D">Projekcja: Hybryda</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-proj-toggle" title="Włącz lub wyłącz dynamiczne rozmycie krawędzi 4D">Blask 4D WŁ</button>
            </div>
            <div class="holo-actions-row">
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-mode" title="Śledzenie kursora w przestrzeni 3D">Kursor 3D</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-depth" title="Zasięg głębi paralaksy 4D">Głębia 1.0x</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-anim" title="Wstrzymaj lub wznów płynny ruch pętli">Pętla WŁ</button>
            </div>
            <div class="holo-actions-row">
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-single-eye" title="Widok Jednego Oka (skrót O) — przesuwaj menu rolką myszy">1 Oko WYŁ</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-orbital-anchor" title="Punkt zaczepienia orbity myśli">Orbita: Hybryda</button>
            </div>
            <div class="holo-actions-row">
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-universe-atlas" title="Otwórz pełnoekranowy Atlas Światła (skrót M)">Atlas Światła</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-pulse-node" title="Wyzwól fizyczne drgnięcie szkła 4D nowego węzła">+Węzeł</button>
            </div>
          </div>

          <!-- ZAKŁADKA 3: NIEBIESKI MALUCH, INTERAKCJE I GŁOS 3D -->
          <div class="holo-tab-panel" data-holo-pane="creatures" hidden>
            <p class="holo-section-lead">Rozbudowany niebieski Puffik — szafirowe oczy zmieniają się od nastroju, a uszy i ogonek reagują sprężyście na głos oraz dotyk.</p>

            <div class="holo-telemetry-grid font-mono tabular-nums">
              <div class="holo-metric-row">
                <span class="holo-lbl">Niebieski Maluch</span>
                <span class="holo-val" id="holo-readout-companion">Puffik · Niezależny</span>
              </div>
              <div class="holo-metric-row">
                <span class="holo-lbl">Więź Istot</span>
                <span class="holo-val" id="holo-readout-social">2.65m · Swobodna</span>
              </div>
              <div class="holo-metric-row">
                <span class="holo-lbl">Szafirowe Oczy</span>
                <span class="holo-val" id="holo-readout-eyes">Spokojny Szafir</span>
              </div>
              <div class="holo-metric-row">
                <span class="holo-lbl">Uszy i Ogon</span>
                <span class="holo-val" id="holo-readout-voice-spring">Cisza · Gotowy</span>
              </div>
            </div>

            <div class="holo-actions-row">
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-companion" title="Pokaż, przywołaj lub ukryj niebieskiego Puffika w scenie 3D">Przyjaciel WŁ</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-formation-mode" title="Swobodny spacer, blisko Ekotone lub aktywne podążanie za Twoją dłonią">Formacja: Swobodna</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-eye-mood" title="Przełącz tryb szafirowych oczu (Auto reaguje na nastrój, mikrofon i dotyk)">Oczy: Auto</button>
            </div>
            <div class="holo-actions-row">
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-puffik-spin" title="Wykonaj wesoły podwójny piruet niebieskiego Puffika">Piruet Puffika</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-social-toggle" title="Włącz lub wyłącz autonomiczne rozmowy maluchów w spoczynku">Rozmowy WŁ</button>
              <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-social-talk" title="Wyzwól teraz rozmowę Ekotone i Puffika w dymkach">Rozmowa</button>
            </div>

            <section class="holo-speech-evo-box" id="holo-puffik-speech-box" aria-label="System ewolucji i pamięci mowy Puffika">
              <div class="holo-sec-head">
                <span class="holo-lbl font-mono" id="holo-speech-stage">ETAP I · Iskierka Fonetyczna</span>
                <span class="holo-val font-mono tabular-nums" id="holo-speech-xp">0 / 45 XP</span>
              </div>
              <div class="holo-ai-progress-track">
                <div class="holo-ai-progress-fill" id="holo-speech-fill" style="width: 4%"></div>
              </div>
              <div class="holo-speech-meta font-mono tabular-nums" id="holo-speech-meta">Słownik: 4 słów · Mów do mikrofonu lub głaszcz Puffika</div>
              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-puffik-speak" title="Odtwórz próbkę głosu Puffika na jego obecnym etapie ewolucji">Ćwicz Głos</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-puffik-xp" title="Nagródź malucha (+25 XP) i przyspiesz naukę kolejnych słów">+25 XP Awans</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-puffik-reset-speech" title="Rozpocznij ścieżkę ewolucji mowy Puffika od Etapu I">Reset Mowy</button>
              </div>

              <div class="holo-pmem-panel" id="holo-pmem-panel">
                <div class="holo-sec-head">
                  <span class="holo-lbl font-mono" id="holo-pmem-tone">Pamięć Mowy · Błękitna Harmonia</span>
                  <span class="holo-val font-mono tabular-nums" id="holo-pmem-acc">Trafność: 76%</span>
                </div>
                <div class="holo-pmem-weights font-mono tabular-nums" id="holo-pmem-weights"></div>
                <div class="holo-pmem-words font-mono" id="holo-pmem-words"></div>
                <div class="holo-actions-row">
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-pmem-accurate" title="Potwierdź, że model poprawnie odczytał Twoją intencję — wzmocnij wagi Puffika">Trafnie ✓</button>
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-pmem-mismatch" title="Skoryguj intencję — Puffik przejdzie w ton skupionej kalibracji">Koryguj intencję ✕</button>
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-pmem-reset" title="Przywróć bazowe wagi i słownik pamięci mowy">Reset Wag</button>
                </div>
              </div>

              <div class="holo-evo-config-panel" id="holo-evo-config-panel">
                <div class="holo-sec-head">
                  <span class="holo-lbl font-mono">Konfigurator Ewolucji Mowy</span>
                  <span class="holo-val font-mono tabular-nums" id="holo-evo-mode-label">Tryb: Dynamiczny</span>
                </div>
                <div class="holo-evo-sliders">
                  <div class="holo-evo-field">
                    <div class="holo-evo-frow">
                      <span>Szybkość adaptacji (LR)</span>
                      <span class="font-mono tabular-nums" id="holo-evo-lr-val">1.0x</span>
                    </div>
                    <input type="range" id="holo-evo-lr-slider" min="0.2" max="3.0" step="0.1" value="1.0" class="holo-range-input" title="Reguluje szybkość zmian wag po każdej interakcji" />
                  </div>
                  <div class="holo-evo-field">
                    <div class="holo-evo-frow">
                      <span>Czułość wag intencji</span>
                      <span class="font-mono tabular-nums" id="holo-evo-sens-val">1.0x</span>
                    </div>
                    <input type="range" id="holo-evo-sens-slider" min="0.4" max="2.0" step="0.1" value="1.0" class="holo-range-input" title="Reguluje czułość systemu detekcji intencji" />
                  </div>
                </div>
                <div class="holo-evo-curve-wrap" id="holo-evo-curve-wrap" title="Wykres D3: Zmienność wag intencji Puffika w czasie rzeczywistym">
                  <svg class="holo-evo-curve-svg" id="holo-evo-curve-svg" viewBox="0 0 280 64"></svg>
                  <span class="holo-evo-curve-note font-mono">D3: Zmienność wag (Intencja · Ciepło · Melodia · Precyzja)</span>
                </div>
                <div class="holo-actions-row">
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" data-evo-preset="adaptive" title="Zbalansowany tryb dynamicznej ewolucji (1.0x)">Preset: Dynamiczny</button>
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" data-evo-preset="turbo" title="Ekspresowa absorpcja słów i wag (2.2x)">Preset: Turbo</button>
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" data-evo-preset="stable" title="Stabilne wagi suwerenne (0.5x)">Preset: Stabilny</button>
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-pmem-export" title="Eksportuj słownik, wzorce, wagi i rozwój mowy do pliku JSON">📥 Eksport JSON</button>
                  <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-pmem-import" title="Przywróć zapisany stan mowy i wzorców Puffika z pliku JSON">📤 Import JSON</button>
                  <input type="file" id="holo-pmem-import-input" accept="application/json,.json" hidden />
                </div>
              </div>
            </section>

            <section class="holo-osc-panel" id="holo-audio-osc-panel" aria-label="Oscyloskop Audio Web Audio">
              <div class="holo-osc-head">
                <span class="holo-lbl font-mono">Oscyloskop Audio · Puffik</span>
                <span class="holo-val font-mono tabular-nums" id="holo-osc-status">Czuwanie · Web Audio</span>
              </div>
              <div class="holo-osc-canvas-wrap">
                <canvas class="holo-osc-canvas" id="holo-osc-canvas" width="280" height="72"></canvas>
                <div class="holo-osc-phrase font-mono" id="holo-osc-phrase">Kliknij Test Fali lub wywołaj mowę Puffika</div>
              </div>
              <div class="holo-osc-metrics font-mono tabular-nums" id="holo-osc-metrics">RMS: 0% · Szczyt: 0% · Formant: 1580 Hz</div>
              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-osc-test" title="Uruchom Web Audio API i wygeneruj testową falę głosu Puffika">🔊 Test Fali Puffika</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-osc-mode" title="Przełącz tryb oscyloskopu: Fala czasowa / Widmo FFT / Dual">Tryb: Fala</button>
              </div>
            </section>

            <div class="holo-spatial-console" id="holo-spatial-console">
              <div class="holo-spatial-head">
                <span class="holo-lbl font-mono">Głos Przestrzenny 3D (Lewo / Prawo)</span>
                <span class="holo-val font-mono tabular-nums" id="holo-spatial-readout">Środek 0° · Hybryda</span>
              </div>
              <div class="holo-spatial-track-row">
                <span class="holo-spatial-edge font-mono">L</span>
                <div class="holo-spatial-track" id="holo-spatial-track" aria-hidden="true">
                  <span class="holo-spatial-center-mark"></span>
                  <span class="holo-spatial-needle-carrier" id="holo-spatial-needle">
                    <span class="holo-spatial-needle-dot"></span>
                  </span>
                </div>
                <span class="holo-spatial-edge font-mono">P</span>
              </div>
              <div class="holo-spatial-source font-mono tabular-nums" id="holo-spatial-source">Źródło: Centrum Głowy · 0%</div>
              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-spatial-toggle" title="Włącz lub wyłącz kierunkowy głos 3D stereo">Dźwięk 3D WŁ</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-spatial-mode" title="Tryb śledzenia położenia dla dźwięku stereo">Śledzenie: Hybryda</button>
              </div>
            </div>
          </div>

          <!-- ZAKŁADKA 4: OCHRONA, SHA-256 I AGENT PLIKÓW -->
          <div class="holo-tab-panel" data-holo-pane="security" hidden>
            <p class="holo-section-lead">Inspektor Bezpieczeństwa z sumami kontrolnymi SHA-256 procesów AI, znakiem wodnym ZWM2 i Agentem Porządku Plików na dysku.</p>

            <div class="holo-super-console" id="holo-super-console">
              <div class="holo-super-head">
                <span class="holo-lbl font-mono">Rdzeń Bezpieczeństwa</span>
                <span class="holo-val font-mono tabular-nums" id="holo-readout-superkernel">Wydajność 92% · -74% tok</span>
              </div>
              <div class="holo-super-meta font-mono tabular-nums" id="holo-super-badge">Rdzeń Chroniony · Nadzór Człowieka</div>
              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-local-core" title="Blokuj zewnętrzne API chmurowe — działają wyłącznie modele na Twoim komputerze">Tylko Lokalny WYŁ</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-verbosity" title="Długość i format odpowiedzi Ekotone">Styl: Krótki</button>
              </div>
              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-kernel-halt" title="Natychmiastowe zatrzymanie awaryjne operacji">Stop Rdzenia</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-open-gov" title="Otwórz pełny Inspektor Bezpieczeństwa i Rejestr Pochodzenia">Audyt Rdzenia</button>
              </div>
            </div>

            <section class="holo-security-inspector" id="holo-security-inspector" aria-label="Inspektor Bezpieczeństwa">
              <div class="holo-sec-head">
                <span class="holo-lbl font-mono">Inspektor Bezpieczeństwa</span>
                <span class="holo-val font-mono tabular-nums" id="holo-sec-merkle">Korzeń: …</span>
              </div>
              <div class="holo-sec-watermark font-mono tabular-nums" id="holo-sec-watermark">ZWM2 · Inicjalizacja podpisu…</div>
              <div class="holo-sec-process-list font-mono tabular-nums" id="holo-sec-process-list">
                <div class="holo-sec-row"><span>Ładowanie procesów…</span><span>--</span></div>
              </div>
              <div class="holo-sec-status font-mono" id="holo-sec-verify-status">Gotowy do sprawdzenia SHA-256 i ZWM2</div>
              <div class="holo-actions-row">
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-verify-integrity" title="Zweryfikuj łańcuch SHA-256, korzeń dowodowy i szyfrogram ZWM2">Sprawdź Spójność</button>
                <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="holo-btn-open-file-agent" title="Otwórz Agenta Porządku i Integracji Plików PC">Porządek Plików</button>
              </div>
            </section>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(deck);

    // 3. Optyczna soczewka „Widok Jednego Oka” (aktywna przy singleEyeMode)
    const existingEye = document.getElementById('ekotone-holo-eye-aperture');
    if (existingEye) existingEye.remove();

    const eyeAperture = document.createElement('div');
    eyeAperture.id = 'ekotone-holo-eye-aperture';
    eyeAperture.className = 'holo-eye-aperture';
    eyeAperture.setAttribute('aria-hidden', 'true');
    eyeAperture.innerHTML = `
      <div class="holo-eye-vignette"></div>
      <div class="holo-eye-iris-ring">
        <span class="holo-eye-reticle-arc"></span>
        <span class="holo-eye-scroll-gauge font-mono tabular-nums" id="holo-eye-scroll-gauge">1 OKO · ROLKA +0px</span>
      </div>
    `;
    document.body.appendChild(eyeAperture);

    this.stageEl = stage;
    this.deckEl = deck;
    this.eyeApertureEl = eyeAperture;
    this.eyeGaugeEl = eyeAperture.querySelector('#holo-eye-scroll-gauge');
    this.layerDeepEl = stage.querySelector('#holo-stratum-deep');
    this.layerLoopEl = stage.querySelector('#holo-stratum-loop');
    this.layerReticleEl = stage.querySelector('#holo-stratum-reticle');
    this.layerGlassEl = deck.querySelector('#holo-stratum-glass');

    this.tabButtons = Array.from(deck.querySelectorAll('[data-holo-tab]'));
    this.tabPanes = {};
    deck.querySelectorAll('[data-holo-pane]').forEach((pane) => {
      this.tabPanes[pane.getAttribute('data-holo-pane')] = pane;
    });

    this.readoutCoordsEl = deck.querySelector('#holo-readout-coords');
    this.readoutTiltEl = deck.querySelector('#holo-readout-tilt');
    this.readoutDepthEl = deck.querySelector('#holo-readout-depth');
    this.readoutModeEl = deck.querySelector('#holo-readout-mode');
    this.readoutPfEl = deck.querySelector('#holo-readout-pf');
    this.readoutSpringEl = deck.querySelector('#holo-readout-spring');
    this.readoutComplexityEl = deck.querySelector('#holo-readout-complexity');
    this.readoutOscEl = deck.querySelector('#holo-readout-osc');
    this.readoutQuantumEl = deck.querySelector('#holo-readout-quantum');
    this.readoutOpticsEl = deck.querySelector('#holo-readout-optics');
    this.readoutCompanionEl = deck.querySelector('#holo-readout-companion');
    this.readoutSocialEl = deck.querySelector('#holo-readout-social');
    this.readoutEyesEl = deck.querySelector('#holo-readout-eyes');
    this.readoutVoiceReactivityEl = deck.querySelector('#holo-readout-voice-spring');
    this.btnEyeMood = deck.querySelector('#holo-btn-eye-mood');
    this.speechStageEl = deck.querySelector('#holo-speech-stage');
    this.speechXpEl = deck.querySelector('#holo-speech-xp');
    this.speechFillEl = deck.querySelector('#holo-speech-fill');
    this.speechMetaEl = deck.querySelector('#holo-speech-meta');
    this.btnPuffikSpeak = deck.querySelector('#holo-btn-puffik-speak');
    this.btnPuffikReward = deck.querySelector('#holo-btn-puffik-xp');
    this.btnPuffikResetSpeech = deck.querySelector('#holo-btn-puffik-reset-speech');
    this.pmemToneEl = deck.querySelector('#holo-pmem-tone');
    this.pmemAccEl = deck.querySelector('#holo-pmem-acc');
    this.pmemWeightsEl = deck.querySelector('#holo-pmem-weights');
    this.pmemWordsEl = deck.querySelector('#holo-pmem-words');
    this.btnPmemAccurate = deck.querySelector('#holo-btn-pmem-accurate');
    this.btnPmemMismatch = deck.querySelector('#holo-btn-pmem-mismatch');
    this.btnPmemReset = deck.querySelector('#holo-btn-pmem-reset');
    this.btnPmemExport = deck.querySelector('#holo-btn-pmem-export');
    this.btnPmemImport = deck.querySelector('#holo-btn-pmem-import');
    this.pmemImportInput = deck.querySelector('#holo-pmem-import-input');
    this.evoLrSlider = deck.querySelector('#holo-evo-lr-slider');
    this.evoLrVal = deck.querySelector('#holo-evo-lr-val');
    this.evoSensSlider = deck.querySelector('#holo-evo-sens-slider');
    this.evoSensVal = deck.querySelector('#holo-evo-sens-val');
    this.evoModeLabel = deck.querySelector('#holo-evo-mode-label');
    this.evoCurveSvg = deck.querySelector('#holo-evo-curve-svg');
    this.evoPresetButtons = Array.from(deck.querySelectorAll('[data-evo-preset]'));
    this.oscPanelEl = deck.querySelector('#holo-audio-osc-panel');
    this.oscCanvasEl = deck.querySelector('#holo-osc-canvas');
    this.oscCtx = this.oscCanvasEl ? this.oscCanvasEl.getContext('2d') : null;
    this.oscStatusEl = deck.querySelector('#holo-osc-status');
    this.oscPhraseEl = deck.querySelector('#holo-osc-phrase');
    this.oscMetricsEl = deck.querySelector('#holo-osc-metrics');
    this.btnOscTest = deck.querySelector('#holo-btn-osc-test');
    this.btnOscMode = deck.querySelector('#holo-btn-osc-mode');
    this.readoutSuperKernelEl = deck.querySelector('#holo-readout-superkernel');
    this.superKernelBadgeEl = deck.querySelector('#holo-super-badge');
    this.secMerkleEl = deck.querySelector('#holo-sec-merkle');
    this.secWatermarkEl = deck.querySelector('#holo-sec-watermark');
    this.secProcessListEl = deck.querySelector('#holo-sec-process-list');
    this.secVerifyStatusEl = deck.querySelector('#holo-sec-verify-status');
    this.btnVerifyIntegrity = deck.querySelector('#holo-btn-verify-integrity');
    this.btnOpenFileAgent = deck.querySelector('#holo-btn-open-file-agent');
    this.btnSocialToggle = deck.querySelector('#holo-btn-social-toggle');
    this.btnFormationMode = deck.querySelector('#holo-btn-formation-mode');
    this.btnSocialTalk = deck.querySelector('#holo-btn-social-talk');
    this.btnPuffikSpin = deck.querySelector('#holo-btn-puffik-spin');
    this.readoutUniverseEl = deck.querySelector('#holo-readout-universe');
    this.minimapCanvasEl = deck.querySelector('#holo-universe-minimap-canvas');
    this.fusionStatsEl = deck.querySelector('#holo-fusion-stats');
    this.fusionPfFillEl = deck.querySelector('#holo-fusion-pf-fill');
    this.fusionPfReadoutEl = deck.querySelector('#holo-fusion-pf-readout');
    this.fusionLedgerEl = deck.querySelector('#holo-fusion-ledger');
    this.matrixBars = Array.from(deck.querySelectorAll('.holo-matrix-bar'));
    this.btnMode = deck.querySelector('#holo-btn-mode');
    this.btnDepth = deck.querySelector('#holo-btn-depth');
    this.btnAnim = deck.querySelector('#holo-btn-anim');
    this.btnSingleEye = deck.querySelector('#holo-btn-single-eye');
    this.btnOrbitalAnchor = deck.querySelector('#holo-btn-orbital-anchor');
    this.btnUniverseAtlas = deck.querySelector('#holo-btn-universe-atlas');
    this.btnDragMode = deck.querySelector('#holo-btn-drag-mode');
    this.btnResetFusions = deck.querySelector('#holo-btn-reset-fusions');
    this.btnProjMode = deck.querySelector('#holo-btn-proj-mode');
    this.btnProjToggle = deck.querySelector('#holo-btn-proj-toggle');
    this.btnCompanion = deck.querySelector('#holo-btn-companion');
    this.btnLocalCore = deck.querySelector('#holo-btn-local-core');
    this.btnVerbosity = deck.querySelector('#holo-btn-verbosity');
    this.btnKernelHalt = deck.querySelector('#holo-btn-kernel-halt');
    this.btnOpenGov = deck.querySelector('#holo-btn-open-gov');
    this.btnGuideOpen = deck.querySelector('#holo-btn-guide');
    this.spatialReadoutEl = deck.querySelector('#holo-spatial-readout');
    this.spatialSourceEl = deck.querySelector('#holo-spatial-source');
    this.spatialNeedleEl = deck.querySelector('#holo-spatial-needle');
    this.btnSpatialToggle = deck.querySelector('#holo-btn-spatial-toggle');
    this.btnSpatialMode = deck.querySelector('#holo-btn-spatial-mode');
    this.btnPulseNode = deck.querySelector('#holo-btn-pulse-node');
    this.btnCollapse = deck.querySelector('#holo-btn-collapse');

    this.aiStatusBadgeEl = deck.querySelector('#holo-ai-status-badge');
    this.aiStatusTextEl = deck.querySelector('#holo-ai-status-text');
    this.aiCorsHintEl = deck.querySelector('#holo-ai-cors-hint');
    this.aiProgressWrapEl = deck.querySelector('#holo-ai-progress-wrap');
    this.aiProgressFillEl = deck.querySelector('#holo-ai-progress-fill');
    this.aiProgressPctEl = deck.querySelector('#holo-ai-progress-pct');
    this.aiProviderButtons = Array.from(deck.querySelectorAll('[data-ai-provider]'));
    this.aiWebgpuRowEl = deck.querySelector('#holo-ai-webgpu-row');
    this.aiPcRowEl = deck.querySelector('#holo-ai-pc-row');
    this.aiWebgpuSelectEl = deck.querySelector('#holo-ai-webgpu-select');
    this.aiPcSelectEl = deck.querySelector('#holo-ai-pc-select');
    this.aiPcEndpointEl = deck.querySelector('#holo-ai-pc-endpoint');
    this.aiBtnLoad = deck.querySelector('#holo-btn-ai-load');
    this.aiBtnUnload = deck.querySelector('#holo-btn-ai-unload');
    this.aiBtnDetectPc = deck.querySelector('#holo-btn-ai-detect-pc');
    this.aiBtnPing = deck.querySelector('#holo-btn-ai-ping');
    this.aiBtnPingMain = deck.querySelector('#holo-btn-ai-ping-main');
    this.aiBtnHoloSync = deck.querySelector('#holo-btn-ai-holo-sync');
    this.aiBtnIdleAi = deck.querySelector('#holo-btn-ai-idle-talk');
  }

  bindEvents() {
    if (this.btnMode) {
      this.btnMode.addEventListener('click', () => {
        this.followCursor3D = !this.followCursor3D;
        this.savePrefs();
        this.syncControlsUI();
        if (this.onNotification) {
          this.onNotification(
            this.followCursor3D
              ? 'Holographic Loop śledzi pozycję kursora w przestrzeni 3D.'
              : 'Holographic Loop przełączony na samą orbitę kamery 3D.'
          );
        }
      });
    }

    if (this.btnDepth) {
      this.btnDepth.addEventListener('click', () => {
        this.depthGain = this.depthGain > 1.2 ? 1.0 : 1.6;
        this.savePrefs();
        this.syncControlsUI();
      });
    }

    if (this.btnAnim) {
      this.btnAnim.addEventListener('click', () => {
        this.loopAnimated = !this.loopAnimated;
        this.savePrefs();
        this.syncControlsUI();
      });
    }

    if (this.btnSingleEye) {
      this.btnSingleEye.addEventListener('click', () => {
        this.setSingleEyeMode(!this.singleEyeMode);
      });
    }

    if (this.btnPulseNode) {
      this.btnPulseNode.addEventListener('click', () => {
        const res = this.triggerKnowledgeImpulse(1, { source: 'manual_pulse' });
        if (this.onNotification) {
          this.onNotification(`Impuls węzła wiedzy (${res.totalNodes} węzłów · masa ${res.mass.toFixed(2)}).`);
        }
      });
    }

    if (this.btnOrbitalAnchor) {
      this.btnOrbitalAnchor.addEventListener('click', () => {
        const nextMode = orbitalThoughtVisualizer.cycleAnchorMode();
        this.syncControlsUI();
        if (this.onNotification) {
          const labels = {
            all: 'Orbita Myśli: Hybryda (Centrala + Pętla + 1 Oko)',
            central: 'Orbita Myśli: Centralny HUD',
            holo: 'Orbita Myśli: Dookoła Holographic Loop',
            eye: 'Orbita Myśli: Soczewka Jednego Oka'
          };
          this.onNotification(labels[nextMode] || 'Zmieniono tryb orbity myśli.');
        }
      });
    }

    if (this.btnUniverseAtlas) {
      this.btnUniverseAtlas.addEventListener('click', () => {
        const opened = universeLightMap.toggleAtlas();
        this.syncControlsUI();
        if (this.onNotification && opened) {
          this.onNotification('Otwarto Atlas Światła Wszechświata dla 4 stadiów Multiwersum.');
        }
      });
    }

    if (this.btnDragMode) {
      this.btnDragMode.addEventListener('click', () => {
        const nextMode = orbitalThoughtVisualizer.cycleDragMode();
        this.syncControlsUI();
        if (this.onNotification) {
          const dragLabels = {
            hybrid: 'Chwyt węzłów: Hybryda (kliknij w węzeł lub Alt+przeciągnij).',
            modifier: 'Chwyt węzłów: Tylko Alt / Shift + przeciągnięcie.',
            locked: 'Chwyt węzłów: Tryb Fuzji zablokowany — przeciągaj węzły szeroko!'
          };
          this.onNotification(dragLabels[nextMode] || 'Zmieniono tryb chwytu węzłów.');
        }
      });
    }

    if (this.btnResetFusions) {
      this.btnResetFusions.addEventListener('click', () => {
        orbitalThoughtVisualizer.resetFusions();
        this.fusionCombo = 0;
        this.fusionSpikeEnergy = 0;
        this.syncFusionConsoleUI();
        if (this.onNotification) {
          this.onNotification('Rozdzielono pary binarne fuzji i zrównoważono orbity myśli.');
        }
      });
    }

    if (this.btnSpatialToggle) {
      this.btnSpatialToggle.addEventListener('click', () => {
        if (!voiceEngine?.setSpatialAudioEnabled) return;
        const nextEnabled = voiceEngine.setSpatialAudioEnabled(!voiceEngine.spatialAudioEnabled);
        this.syncSpatialAudioUI(voiceEngine.getSpatialAudioTelemetry());
        if (this.onNotification) {
          this.onNotification(
            nextEnabled
              ? 'Przestrzenny Głos 3D włączony — węzły myśli sterują polem stereo wokół głowy Ekotone.'
              : 'Przestrzenny Głos 3D wyłączony (wyśrodkowane pole stereo).'
          );
        }
      });
    }

    if (this.btnSpatialMode) {
      this.btnSpatialMode.addEventListener('click', () => {
        if (!voiceEngine?.cycleSpatialTrackingMode) return;
        const mode = voiceEngine.cycleSpatialTrackingMode();
        this.syncSpatialAudioUI(voiceEngine.getSpatialAudioTelemetry());
        if (this.onNotification) {
          const modeHints = {
            hybrid: 'Śledzenie 3D: Hybryda (aktywny węzeł + centroid orbity)',
            active: 'Śledzenie 3D: Tylko aktywny / przeciągany węzeł myśli',
            centroid: 'Śledzenie 3D: Płynny centroid wszystkich myśli',
            clause: 'Śledzenie 3D: Dynamiczna zmiana kierunku na każdą frazę mowy'
          };
          this.onNotification(modeHints[mode] || 'Zmieniono tryb śledzenia przestrzennego 3D.');
        }
      });
    }

    if (this.btnProjMode) {
      this.btnProjMode.addEventListener('click', () => {
        const idx = OPTICAL_PROJECTION_MODES.indexOf(this.projectionMode);
        this.projectionMode = OPTICAL_PROJECTION_MODES[(idx + 1) % OPTICAL_PROJECTION_MODES.length];
        this.savePrefs();
        this.syncControlsUI();
        if (this.onNotification) {
          const names = {
            hybrid: 'Projekcja 4D: Hybryda (rozmycie kierunkowe + Fresnel + pryzmat)',
            azimuth: 'Projekcja 4D: Azymut (krawędź podąża za światłem 3D)',
            prism: 'Projekcja 4D: Pryzmat (wzmocniona dyspersja RGB na krawędzi)',
            subtle: 'Projekcja 4D: Subtelna (delikatne szkło optyczne)'
          };
          this.onNotification(names[this.projectionMode] || 'Zmieniono tryb projekcji 4D.');
        }
      });
    }

    if (this.btnProjToggle) {
      this.btnProjToggle.addEventListener('click', () => {
        this.projectionEnabled = !this.projectionEnabled;
        this.savePrefs();
        this.syncControlsUI();
        if (this.onNotification) {
          this.onNotification(
            this.projectionEnabled
              ? 'Świetlno-reaktywne rozmycie krawędzi 4D włączone.'
              : 'Dynamiczna projekcja krawędziowa 4D przygaszona.'
          );
        }
      });
    }

    if (this.btnCompanion) {
      this.btnCompanion.addEventListener('click', () => {
        if (this.onToggleCompanion) {
          this.companionActive = Boolean(this.onToggleCompanion());
        } else {
          this.companionActive = !this.companionActive;
        }
        this.syncControlsUI();
        if (this.onNotification) {
          this.onNotification(
            this.companionActive
              ? 'Puffik — mały włochaty przyjaciel — dołączył do Ekotone w przestrzeni 3D!'
              : 'Puffik udał się na odpoczynek poza sceną.'
          );
        }
      });
    }

    if (this.btnLocalCore) {
      this.btnLocalCore.addEventListener('click', () => {
        const next = superConsciousnessKernel.setStandaloneLocalOnly(!superConsciousnessKernel.standaloneLocalOnly);
        this.syncSuperKernelUI();
        if (this.onNotification) {
          this.onNotification(
            next
              ? 'Rdzeń Lokalny WŁ: zero zapytań do zewnętrznych modeli AI (tylko deterministyczne narzędzia).'
              : 'Rdzeń w trybie Hybrydowym (lokalna weryfikacja + opcjonalne API).'
          );
        }
      });
    }

    if (this.btnVerbosity) {
      this.btnVerbosity.addEventListener('click', () => {
        const nextMode = superConsciousnessKernel.cycleVerbosity();
        this.syncSuperKernelUI();
        if (this.onNotification) {
          this.onNotification(`Tryb zwięzłości odpowiedzi: ${nextMode}.`);
        }
      });
    }

    if (this.btnKernelHalt) {
      this.btnKernelHalt.addEventListener('click', () => {
        const nextHalt = superConsciousnessKernel.setEmergencyHalt(!superConsciousnessKernel.emergencyHalt, 'Holographic Loop HUD');
        this.syncSuperKernelUI();
        if (this.onNotification) {
          this.onNotification(
            nextHalt
              ? 'STOP RDZENIA (Fail-Closed): operacje autonomiczne zablokowane do decyzji człowieka.'
              : 'Nadzór człowieka wznowiony: operacje odblokowane.'
          );
        }
      });
    }

    if (this.btnOpenGov) {
      this.btnOpenGov.addEventListener('click', () => {
        openSecurityInspectorModal();
      });
    }

    if (this.btnVerifyIntegrity) {
      this.btnVerifyIntegrity.addEventListener('click', () => {
        this.verifyNeuralAndWatermarkIntegrity();
      });
    }

    if (this.btnOpenFileAgent) {
      this.btnOpenFileAgent.addEventListener('click', () => {
        openSecurityInspectorModal({ focusFileAgent: true });
      });
    }

    if (this.btnSocialToggle) {
      this.btnSocialToggle.addEventListener('click', () => {
        const next = socialInteractionManager.setEnabled(!socialInteractionManager.enabled);
        this.syncSocialUI();
        if (this.onNotification) {
          this.onNotification(
            next
              ? 'Autonomiczne rozmowy Ekotone i Puffika w spoczynku włączone.'
              : 'Rozmowy w spoczynku wyciszone.'
          );
        }
      });
    }

    if (this.btnFormationMode) {
      this.btnFormationMode.addEventListener('click', () => {
        if (this.onCycleFormation) {
          this.companionFormationMode = this.onCycleFormation() || 'free';
        }
        this.syncControlsUI();
        this.syncSocialUI();
        if (this.onNotification) {
          const modeNames = {
            free: 'Formacja Puffika: Swobodna eksploracja z barierą separacji.',
            close: 'Formacja Puffika: Towarzyski spacer obok Ekotone.',
            hand_guide: 'Formacja Puffika: Podąża aktywnie za Twoją dłonią / kursorem 3D!'
          };
          this.onNotification(modeNames[this.companionFormationMode] || 'Zmieniono formację Puffika.');
        }
      });
    }

    if (this.btnSocialTalk) {
      this.btnSocialTalk.addEventListener('click', () => {
        socialInteractionManager.triggerConversationNow();
        this.syncSocialUI();
      });
    }

    if (this.btnPuffikSpin) {
      this.btnPuffikSpin.addEventListener('click', () => {
        if (this.onSpinCompanion) {
          this.onSpinCompanion();
        }
      });
    }

    if (this.btnEyeMood) {
      this.btnEyeMood.addEventListener('click', () => {
        if (this.onCycleCompanionEyeMood) {
          this.companionEyeMoodOverride = this.onCycleCompanionEyeMood() || 'auto';
        }
        this.syncControlsUI();
      });
    }

    if (this.btnPuffikSpeak) {
      this.btnPuffikSpeak.addEventListener('click', () => {
        if (this.onTestPuffikSpeech) {
          this.onTestPuffikSpeech();
        }
        this.syncPuffikSpeechUI();
      });
    }

    if (this.btnPuffikReward) {
      this.btnPuffikReward.addEventListener('click', () => {
        if (this.onRewardPuffikSpeech) {
          this.onRewardPuffikSpeech();
        } else {
          puffikSpeechEvolution.recordExperience('reward');
        }
        this.syncPuffikSpeechUI();
      });
    }

    if (this.btnPuffikResetSpeech) {
      this.btnPuffikResetSpeech.addEventListener('click', () => {
        if (this.onResetPuffikSpeech) {
          this.onResetPuffikSpeech();
        } else {
          puffikSpeechEvolution.resetEvolution();
        }
        this.syncPuffikSpeechUI();
      });
    }

    this.unsubscribeSpeechEvo = puffikSpeechEvolution.subscribe((snap) => {
      this.syncPuffikSpeechUI(snap);
    });

    if (this.btnPmemAccurate) {
      this.btnPmemAccurate.addEventListener('click', () => {
        const res = puffikSpeechMemory.applyManualFeedback(null, 'accurate', { source: 'hud_manual' });
        this.syncPuffikSpeechMemoryUI(res.snapshot);
        if (this.onNotification) {
          this.onNotification(`Pamięć Mowy Puffika: wzmocniono trafność intencji (${Math.round(res.snapshot.weights.intentAlignment * 100)}%, ton: ${res.snapshot.tone.label}).`);
        }
      });
    }

    if (this.btnPmemMismatch) {
      this.btnPmemMismatch.addEventListener('click', () => {
        const res = puffikSpeechMemory.applyManualFeedback(null, 'mismatch', { source: 'hud_manual' });
        this.syncPuffikSpeechMemoryUI(res.snapshot);
        if (this.onNotification) {
          this.onNotification(`Pamięć Mowy Puffika: skorygowano wagi — tryb „${res.snapshot.tone.label}” (Precyzja ${Math.round(res.snapshot.weights.articulationPrecision * 100)}%).`);
        }
      });
    }

    if (this.btnPmemReset) {
      this.btnPmemReset.addEventListener('click', () => {
        const snap = puffikSpeechMemory.resetMemory();
        this.syncPuffikSpeechMemoryUI(snap);
        if (this.onNotification) {
          this.onNotification('Zresetowano wagi i słownik Pamięci Mowy Puffika.');
        }
      });
    }

    if (this.btnPmemExport) {
      this.btnPmemExport.addEventListener('click', () => {
        puffikSpeechMemory.exportMemoryJson();
        if (this.onNotification) {
          this.onNotification('Pobrano plik JSON z backupem słownika, wzorców językowych i rozwoju mowy Puffika.');
        }
      });
    }

    if (this.btnPmemImport && this.pmemImportInput) {
      this.btnPmemImport.addEventListener('click', () => {
        this.pmemImportInput.click();
      });
      this.pmemImportInput.addEventListener('change', async (e) => {
        const file = e.target?.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const { snapshot } = puffikSpeechMemory.importMemoryJson(text);
          this.syncPuffikSpeechUI();
          this.syncPuffikSpeechMemoryUI(snapshot);
          if (this.onNotification) {
            this.onNotification(`Przywrócono pamięć mowy Puffika (${snapshot.lexiconSize} sł., ${snapshot.patternsSize} wzorców).`);
          }
        } catch (err) {
          if (this.onNotification) {
            this.onNotification(`Nie udało się wczytać pliku pamięci Puffika: ${err?.message || 'błędny format'}.`);
          }
        } finally {
          e.target.value = '';
        }
      });
    }

    if (this.evoLrSlider) {
      this.evoLrSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value) || 1.0;
        if (this.evoLrVal) this.evoLrVal.textContent = `${val.toFixed(1)}x`;
        puffikSpeechMemory.updateConfig({ learningRateMultiplier: val });
        this.syncEvolutionConfigUI();
      });
    }

    if (this.evoSensSlider) {
      this.evoSensSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value) || 1.0;
        if (this.evoSensVal) this.evoSensVal.textContent = `${val.toFixed(1)}x`;
        puffikSpeechMemory.updateConfig({ intentSensitivity: val });
        this.syncEvolutionConfigUI();
      });
    }

    this.evoPresetButtons?.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const preset = e.currentTarget.getAttribute('data-evo-preset');
        let lr = 1.0;
        let sens = 1.0;
        let modeLabel = 'Tryb: Dynamiczny';
        if (preset === 'turbo') {
          lr = 2.2;
          sens = 1.4;
          modeLabel = 'Tryb: Turbo Absorpcja';
        } else if (preset === 'stable') {
          lr = 0.5;
          sens = 0.8;
          modeLabel = 'Tryb: Stabilny Suweren';
        }
        if (this.evoLrSlider) this.evoLrSlider.value = String(lr);
        if (this.evoLrVal) this.evoLrVal.textContent = `${lr.toFixed(1)}x`;
        if (this.evoSensSlider) this.evoSensSlider.value = String(sens);
        if (this.evoSensVal) this.evoSensVal.textContent = `${sens.toFixed(1)}x`;
        if (this.evoModeLabel) this.evoModeLabel.textContent = modeLabel;
        puffikSpeechMemory.updateConfig({ learningRateMultiplier: lr, intentSensitivity: sens });
        this.syncEvolutionConfigUI();
        if (this.onNotification) {
          this.onNotification(`Zastosowano ${modeLabel} (Szybkość LR: ${lr}x, Czułość: ${sens}x).`);
        }
      });
    });

    if (this.btnOscTest) {
      this.btnOscTest.addEventListener('click', () => {
        if (voiceEngine?.ensureAudioResume) {
          voiceEngine.ensureAudioResume();
        }
        if (this.onTestPuffikSpeech) {
          this.onTestPuffikSpeech();
        } else if (voiceEngine?.speakCompanion) {
          const line = puffikSpeechEvolution.getSampleLine();
          voiceEngine.speakCompanion(line, { playStageChime: true });
        }
        this.renderAudioOscilloscopeFrame(typeof performance !== 'undefined' ? performance.now() : Date.now(), true);
      });
    }

    if (this.btnOscMode) {
      this.btnOscMode.addEventListener('click', () => {
        const order = ['wave', 'spectrum', 'dual'];
        const nextIdx = (order.indexOf(this.oscMode) + 1) % order.length;
        this.oscMode = order[nextIdx];
        const labels = {
          wave: 'Tryb: Fala',
          spectrum: 'Tryb: Widmo FFT',
          dual: 'Tryb: Dual'
        };
        this.btnOscMode.textContent = labels[this.oscMode] || 'Tryb: Fala';
        this.renderAudioOscilloscopeFrame(typeof performance !== 'undefined' ? performance.now() : Date.now(), true);
      });
    }

    this.renderAudioOscilloscopeFrame(typeof performance !== 'undefined' ? performance.now() : Date.now(), true);

    this.unsubscribeSpeechMemory = puffikSpeechMemory.subscribe((snap) => {
      this.syncPuffikSpeechMemoryUI(snap);
    });

    if (this.btnGuideOpen) {
      this.btnGuideOpen.addEventListener('click', () => {
        openInteractiveGuideModal(this.activeHoloTab === 'security' ? 'security' : this.activeHoloTab === 'creatures' ? 'creatures' : this.activeHoloTab === 'optics' ? 'hologram' : 'model');
      });
    }

    this.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setHoloTab(btn.getAttribute('data-holo-tab') || 'model');
      });
    });

    this.aiProviderButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const prov = btn.getAttribute('data-ai-provider');
        if (prov) {
          localModelBridge.setProvider(prov);
          this.syncAiBridgeUI();
        }
      });
    });

    if (this.aiWebgpuSelectEl) {
      this.aiWebgpuSelectEl.addEventListener('change', () => {
        localModelBridge.setWebgpuModelId(this.aiWebgpuSelectEl.value);
      });
    }

    if (this.aiPcSelectEl) {
      this.aiPcSelectEl.addEventListener('change', () => {
        localModelBridge.setPcModelId(this.aiPcSelectEl.value);
      });
    }

    if (this.aiPcEndpointEl) {
      this.aiPcEndpointEl.addEventListener('change', () => {
        const prov = localModelBridge.provider === 'lmstudio' ? 'lmstudio' : 'ollama';
        if (!localModelBridge.setEndpoint(prov, this.aiPcEndpointEl.value) && this.onNotification) {
          this.onNotification('Adres musi być lokalnym endpointem Ollama (port 11434) lub LM Studio (port 1234). / Use a local Ollama endpoint (port 11434) or LM Studio endpoint (port 1234).');
        }
      });
    }

    if (this.aiBtnLoad) {
      this.aiBtnLoad.addEventListener('click', async () => {
        const res = await localModelBridge.loadBrowserModel(this.aiWebgpuSelectEl?.value || null);
        if (this.onNotification) {
          this.onNotification(res.ok ? `Załadowano model lokalny w przeglądarce: ${localModelBridge.getShortModelName(res.modelId)}` : (res.error || 'Błąd ładowania WebGPU.'));
        }
      });
    }

    if (this.aiBtnUnload) {
      this.aiBtnUnload.addEventListener('click', async () => {
        await localModelBridge.unloadBrowserModel();
        if (this.onNotification) this.onNotification('Rozładowano model z pamięci karty graficznej.');
      });
    }

    if (this.aiBtnDetectPc) {
      this.aiBtnDetectPc.addEventListener('click', async () => {
        const prov = localModelBridge.provider === 'lmstudio' ? 'lmstudio' : 'ollama';
        if (
          this.aiPcEndpointEl?.value &&
          !localModelBridge.setEndpoint(prov, this.aiPcEndpointEl.value)
        ) {
          if (this.onNotification) {
            this.onNotification('Adres musi być lokalnym endpointem Ollama (port 11434) lub LM Studio (port 1234). / Use a local Ollama endpoint (port 11434) or LM Studio endpoint (port 1234).');
          }
          return;
        }
        const res = await localModelBridge.detectLocalServerModels(prov);
        if (this.onNotification) {
          this.onNotification(res.ok ? `Wykryto ${res.models.length} modeli lokalnych na PC!` : (res.error || 'Nie wykryto lokalnego serwera AI.'));
        }
      });
    }

    const triggerPing = () => {
      if (this.onQuickAiTest) {
        this.onQuickAiTest();
      } else if (this.onNotification) {
        this.onNotification('Test modelu lokalnego uruchomiony.');
      }
    };
    if (this.aiBtnPing) this.aiBtnPing.addEventListener('click', triggerPing);
    if (this.aiBtnPingMain) this.aiBtnPingMain.addEventListener('click', triggerPing);

    if (this.aiBtnHoloSync) {
      this.aiBtnHoloSync.addEventListener('click', () => {
        const next = localModelBridge.setAutoSyncHologram(!localModelBridge.autoSyncHologram);
        this.syncAiBridgeUI();
        if (this.onNotification) {
          this.onNotification(next ? 'Pulsacja hologramu 4D połączona z pracą modelu AI.' : 'Pulsacja hologramu od modelu wyłączona.');
        }
      });
    }

    if (this.aiBtnIdleAi) {
      this.aiBtnIdleAi.addEventListener('click', () => {
        const next = localModelBridge.setDriveIdleConversations(!localModelBridge.driveIdleConversations);
        this.syncAiBridgeUI();
        if (this.onNotification) {
          this.onNotification(next ? 'Lokalny model generuje teraz krótkie rozmowy Ekotone i Puffika w spoczynku.' : 'Maluchy korzystają z wbudowanych kwestii bez użycia modelu.');
        }
      });
    }

    if (this.btnCollapse) {
      this.btnCollapse.addEventListener('click', () => {
        this.collapsed = !this.collapsed;
        this.savePrefs();
        this.syncControlsUI();
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('wheel', this.handleWheelBound, { passive: false, capture: true });
      window.addEventListener('keydown', this.handleKeyDownBound);
    }
  }

  setHoloTab(tabId = 'model') {
    const resolved = HOLO_TAB_IDS.includes(tabId) ? tabId : 'model';
    this.activeHoloTab = resolved;
    this.tabButtons.forEach((btn) => {
      const active = btn.getAttribute('data-holo-tab') === resolved;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    Object.entries(this.tabPanes).forEach(([id, pane]) => {
      const active = id === resolved;
      pane.hidden = !active;
      pane.classList.toggle('is-active', active);
    });
    this.savePrefs();
    return resolved;
  }

  syncAiBridgeUI(snap = null) {
    const s = snap || localModelBridge.getSnapshot();
    if (!s || !this.deckEl) return;

    this.aiProviderButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-ai-provider') === s.provider);
    });
    const isWebGpu = s.provider === 'webgpu';
    if (this.aiWebgpuRowEl) this.aiWebgpuRowEl.hidden = !isWebGpu;
    if (this.aiPcRowEl) this.aiPcRowEl.hidden = isWebGpu;

    if (this.aiWebgpuSelectEl && s.webgpuModelId) {
      this.aiWebgpuSelectEl.value = s.webgpuModelId;
    }
    if (this.aiPcEndpointEl) {
      const desired = s.provider === 'lmstudio' ? s.lmstudioEndpoint : s.ollamaEndpoint;
      if (document.activeElement !== this.aiPcEndpointEl) {
        this.aiPcEndpointEl.value = desired;
      }
    }
    if (this.aiPcSelectEl) {
      const detected = Array.isArray(s.detectedPcModels) ? s.detectedPcModels : [];
      const seen = new Set();
      const opts = [];
      for (const m of detected) {
        if (!seen.has(m)) {
          seen.add(m);
          opts.push({ id: m, label: `${m} (Zainstalowany PC)` });
        }
      }
      for (const p of PC_LOCAL_MODEL_PRESETS) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          opts.push({ id: p.id, label: p.label });
        }
      }
      this.aiPcSelectEl.innerHTML = opts.map(o => `<option value="${o.id}">${o.label}</option>`).join('');
      if (s.pcModelId && !seen.has(s.pcModelId)) {
        const extra = document.createElement('option');
        extra.value = s.pcModelId;
        extra.textContent = s.pcModelId;
        this.aiPcSelectEl.appendChild(extra);
      }
      this.aiPcSelectEl.value = s.pcModelId || 'phi4';
    }

    if (this.aiStatusBadgeEl) {
      let label = 'Niepodłączony';
      if (s.status === 'loading') label = `Ładowanie ${s.loadProgress}%`;
      else if (s.isThinking || s.isStreaming) label = `Pracuje (${s.tokensPerSec || 0} tok/s)`;
      else if (s.ready) label = `Aktywny · ${s.activeModelShort}`;
      else if (s.status === 'error') label = 'Wymaga połączenia';
      this.aiStatusBadgeEl.textContent = label;
      this.aiStatusBadgeEl.classList.toggle('is-ready', Boolean(s.ready));
    }
    if (this.aiStatusTextEl) {
      this.aiStatusTextEl.textContent = s.statusText || '';
    }
    if (this.aiCorsHintEl) {
      this.aiCorsHintEl.hidden = !s.lastCorsHint;
      this.aiCorsHintEl.textContent = s.lastCorsHint || '';
    }
    if (this.aiProgressWrapEl) {
      const showProg = s.status === 'loading' || (s.loadProgress > 0 && s.loadProgress < 100);
      this.aiProgressWrapEl.hidden = !showProg;
      if (this.aiProgressFillEl) this.aiProgressFillEl.style.width = `${s.loadProgress}%`;
      if (this.aiProgressPctEl) this.aiProgressPctEl.textContent = `${s.loadProgress}%`;
    }
    if (this.aiBtnHoloSync) {
      this.aiBtnHoloSync.textContent = s.autoSyncHologram ? 'Pulsacja Hologramu WŁ' : 'Pulsacja Hologramu WYŁ';
      this.aiBtnHoloSync.classList.toggle('active', Boolean(s.autoSyncHologram));
    }
    if (this.aiBtnIdleAi) {
      this.aiBtnIdleAi.textContent = s.driveIdleConversations ? 'Dialogi AI Maluchów WŁ' : 'Dialogi AI Maluchów WYŁ';
      this.aiBtnIdleAi.classList.toggle('active', Boolean(s.driveIdleConversations));
    }
  }

  handleKeyDown(e) {
    if (!e || e.metaKey || e.ctrlKey || e.altKey) return;
    const activeTag = typeof document !== 'undefined' ? document.activeElement?.tagName : '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) return;

    if (e.key === 'o' || e.key === 'O') {
      this.setSingleEyeMode(!this.singleEyeMode);
    } else if (e.key === 'u' || e.key === 'U') {
      universeLightMap.toggleAtlas();
      this.syncControlsUI();
    } else if (e.key === 'Escape') {
      if (universeLightMap.atlasOpen) {
        universeLightMap.setAtlasOpen(false);
        this.syncControlsUI();
      } else if (this.singleEyeMode) {
        this.setSingleEyeMode(false);
      }
    }
  }

  handleSingleEyeWheel(e) {
    if (!this.singleEyeMode || !e) return;
    if (e.ctrlKey || e.shiftKey) return;

    const target = e.target;
    if (
      target &&
      typeof target.closest === 'function' &&
      target.closest('.hud-messages-area, .pers-modal-card, .sec-modal-card, .cmap-fullscreen-overlay, .pwa-install-modal, #ui-root, textarea, select')
    ) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const delta = clamp(Number(e.deltaY) || 0, -160, 160);
    this.singleEyeScrollTarget = clamp(this.singleEyeScrollTarget - delta * 0.55, -240, 240);
    this.singleEyeScrollSpring.velocity -= delta * 1.45;
  }

  setSingleEyeMode(enabled) {
    this.singleEyeMode = Boolean(enabled);
    if (!this.singleEyeMode) {
      this.singleEyeScrollTarget = 0;
    }
    this.savePrefs();
    this.applySingleEyeDomState();
    this.syncControlsUI();
    if (this.onNotification) {
      this.onNotification(
        this.singleEyeMode
          ? 'Widok Jednego Oka włączony — kręć rolką myszy, aby przesuwać menu.'
          : 'Widok Jednego Oka wyłączony.'
      );
    }
    return this.singleEyeMode;
  }

  applySingleEyeDomState() {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.toggle('holo-single-eye-active', this.singleEyeMode);
    if (this.eyeApertureEl) {
      this.eyeApertureEl.classList.toggle('is-active', this.singleEyeMode);
    }
    if (this.deckEl) {
      this.deckEl.classList.toggle('is-single-eye', this.singleEyeMode);
    }
  }

  /**
   * Wyzwala oscylację fizycznego układu masa-sprężyna-tłumik przy dodaniu nowych węzłów wiedzy.
   */
  triggerKnowledgeImpulse(deltaNodes = 1, meta = {}) {
    const delta = Math.max(1, Number(deltaNodes) || 1);
    const totalNodes = Math.max(0, this.knownConceptsCount + this.knowledgeNodesCount);
    this.nodeOscillator.mass = 1.05 + clamp(totalNodes / 160, 0, 0.85);
    this.totalOscPulses += 1;

    const reducedMotion = typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!reducedMotion) {
      const impulseVel = clamp(7.2 + Math.sqrt(delta) * 4.4, 7.2, 16.5);
      this.nodeOscillator.velocity += impulseVel;
      this.nodeOscillator.energy = clamp(Math.max(this.nodeOscillator.energy, 0.9), 0, 1.6);
      this.widthSpring.velocity += Math.min(140, 42 + delta * 18);
      this.dockBonusSpring.velocity += Math.min(90, 28 + delta * 12);
    }

    this.learningImpulse = clamp(this.learningImpulse + 0.35 + delta * 0.08, 0, 1.0);
    this.lastOscZeroApplied = false;

    return {
      triggered: true,
      deltaNodes: delta,
      totalNodes,
      mass: this.nodeOscillator.mass,
      velocity: this.nodeOscillator.velocity,
      source: meta.source || 'knowledge_node'
    };
  }

  syncControlsUI() {
    if (!this.deckEl) return;
    this.deckEl.classList.toggle('is-collapsed', this.collapsed);
    this.deckEl.classList.toggle('loop-paused', !this.loopAnimated);
    if (this.stageEl) {
      this.stageEl.classList.toggle('loop-paused', !this.loopAnimated);
    }

    if (this.btnMode) {
      this.btnMode.textContent = this.followCursor3D ? 'Kursor 3D' : 'Orbita 3D';
      this.btnMode.classList.toggle('active', this.followCursor3D);
    }
    if (this.btnDepth) {
      this.btnDepth.textContent = `Głębia ${this.depthGain.toFixed(1)}x`;
      this.btnDepth.classList.toggle('active', this.depthGain > 1.2);
    }
    if (this.btnAnim) {
      this.btnAnim.textContent = this.loopAnimated ? 'Pętla WŁ' : 'Pętla PAUZA';
      this.btnAnim.classList.toggle('active', this.loopAnimated);
    }
    if (this.btnSingleEye) {
      this.btnSingleEye.textContent = this.singleEyeMode ? '1 Oko WŁ' : '1 Oko WYŁ';
      this.btnSingleEye.classList.toggle('active', this.singleEyeMode);
    }
    if (this.btnOrbitalAnchor) {
      const modeNames = {
        all: 'Orbita: Hybryda',
        central: 'Orbita: Centrala',
        holo: 'Orbita: Holo',
        eye: 'Orbita: 1 Oko'
      };
      this.btnOrbitalAnchor.textContent = modeNames[orbitalThoughtVisualizer.anchorMode] || 'Orbita: Hybryda';
      this.btnOrbitalAnchor.classList.toggle('active', orbitalThoughtVisualizer.anchorMode !== 'all');
    }
    if (this.btnUniverseAtlas) {
      this.btnUniverseAtlas.classList.toggle('active', universeLightMap.atlasOpen);
    }
    if (this.btnDragMode) {
      const dragNames = {
        hybrid: 'Chwyt: Hybryda',
        modifier: 'Chwyt: Alt/Shift',
        locked: 'Chwyt: Fuzja ON'
      };
      this.btnDragMode.textContent = dragNames[orbitalThoughtVisualizer.dragMode] || 'Chwyt: Hybryda';
      this.btnDragMode.classList.toggle('active', orbitalThoughtVisualizer.dragMode === 'locked');
    }
    if (this.btnProjMode) {
      const projLabels = {
        hybrid: 'Projekcja: Hybryda',
        azimuth: 'Projekcja: Azymut',
        prism: 'Projekcja: Pryzmat',
        subtle: 'Projekcja: Subtelna'
      };
      this.btnProjMode.textContent = projLabels[this.projectionMode] || 'Projekcja: Hybryda';
      this.btnProjMode.classList.toggle('active', this.projectionMode === 'prism');
    }
    if (this.btnProjToggle) {
      this.btnProjToggle.textContent = this.projectionEnabled ? 'Blask 4D WŁ' : 'Blask 4D WYŁ';
      this.btnProjToggle.classList.toggle('active', this.projectionEnabled);
    }
    if (this.btnCompanion) {
      this.btnCompanion.textContent = this.companionActive ? 'Przyjaciel WŁ' : 'Przyjaciel WYŁ';
      this.btnCompanion.classList.toggle('active', this.companionActive);
    }
    if (this.readoutCompanionEl) {
      this.readoutCompanionEl.textContent = this.companionActive ? 'Puffik · Aktywny' : 'Puffik · Odpoczywa';
    }
    if (this.btnFormationMode) {
      const fNames = { free: 'Formacja: Swobodna', close: 'Formacja: Blisko', hand_guide: 'Formacja: Dłoń' };
      this.btnFormationMode.textContent = fNames[this.companionFormationMode] || 'Formacja: Swobodna';
      this.btnFormationMode.classList.toggle('active', this.companionFormationMode === 'hand_guide');
    }
    if (this.btnEyeMood) {
      const eyeNames = {
        auto: 'Oczy: Auto',
        calm: 'Oczy: Spokój',
        happy: 'Oczy: Radość',
        curious: 'Oczy: Ciekawy',
        listening: 'Oczy: Nasłuch',
        thinking: 'Oczy: Myśl AI',
        excited: 'Oczy: Zachwyt',
        sleepy: 'Oczy: Zmierzch',
        surprised: 'Oczy: Boop!'
      };
      this.btnEyeMood.textContent = eyeNames[this.companionEyeMoodOverride] || 'Oczy: Auto';
      this.btnEyeMood.classList.toggle('active', this.companionEyeMoodOverride !== 'auto');
    }
    if (this.layerGlassEl) {
      this.layerGlassEl.classList.toggle('is-proj-disabled', !this.projectionEnabled);
      this.layerGlassEl.setAttribute('data-proj-mode', this.projectionMode);
    }
    if (this.btnCollapse) {
      this.btnCollapse.textContent = this.collapsed ? '▢' : '_';
    }
    if (this.readoutModeEl) {
      if (this.singleEyeMode) {
        this.readoutModeEl.textContent = '1 Oko · Rolka';
      } else {
        this.readoutModeEl.textContent = this.followCursor3D
          ? (this.loopAnimated ? '3D · Aktywna' : '3D · Pauza')
          : 'Orbita · Stała';
      }
    }
  }

  syncPuffikSpeechUI(snap = null) {
    const s = snap || puffikSpeechEvolution.getSnapshot();
    if (!s) return;
    if (this.speechStageEl) {
      this.speechStageEl.textContent = `${s.code} · ${s.title}`;
    }
    if (this.speechXpEl) {
      this.speechXpEl.textContent = s.nextStageXp ? `${s.speechXp} / ${s.nextStageXp} XP` : `${s.speechXp} XP · MAX`;
    }
    if (this.speechFillEl) {
      this.speechFillEl.style.width = `${Math.max(4, s.progressPct)}%`;
    }
    if (this.speechMetaEl) {
      const ses = s.sessionCount ? ` · Sesja #${s.sessionCount}` : '';
      this.speechMetaEl.textContent = `Słownik: ${s.unlockedWords} słów · Głos x${s.pitchMult.toFixed(2)} · Usłyszał: ${s.voiceHeardCount}${ses}`;
    }
  }

  syncPuffikSpeechMemoryUI(snap = null) {
    const m = snap || puffikSpeechMemory.getSnapshot();
    if (!m) return;
    if (this.pmemToneEl) {
      this.pmemToneEl.textContent = `Pamięć Mowy · ${m.tone.emoji} ${m.tone.label}`;
    }
    if (this.pmemAccEl) {
      const alignPct = Math.round((m.weights?.intentAlignment || 0.5) * 100);
      const patCount = m.patternsSize ?? (m.topPatterns?.length || 0);
      this.pmemAccEl.textContent = `Trafność: ${alignPct}% (${m.lexiconSize} sł. · ${patCount} wz.)`;
    }
    if (this.pmemWeightsEl) {
      const w = m.weights || {};
      const bars = [
        { lbl: 'Intencja', val: Math.round((w.intentAlignment || 0) * 100) },
        { lbl: 'Ciepło', val: Math.round((w.vocalWarmth || 0) * 100) },
        { lbl: 'Melodia', val: Math.round((w.melodicPitch || 0) * 100) },
        { lbl: 'Precyzja', val: Math.round((w.articulationPrecision || 0) * 100) }
      ];
      this.pmemWeightsEl.innerHTML = bars
        .map((b) => `
          <div class="holo-pmem-wrow">
            <span class="holo-pmem-wlbl">${b.lbl}</span>
            <div class="holo-pmem-wbar"><i style="width:${b.val}%"></i></div>
            <span class="holo-pmem-wpct">${b.val}%</span>
          </div>
        `)
        .join('');
    }
    if (this.pmemWordsEl) {
      const wordChips = (m.topWords || []).slice(0, 4).map((c) =>
        `<span class="holo-pmem-chip" title="Słowo · waga ${Math.round((c.weight || 0) * 100)}%">${c.word} · ${Math.round((c.weight || 0) * 100)}%</span>`
      );
      const patternChips = (m.topPatterns || []).slice(0, 3).map((p) =>
        `<span class="holo-pmem-chip" title="Wzorzec językowy (${p.intent || 'dialog'}) · waga ${Math.round((p.weight || 0) * 100)}%">🔗 ${p.pattern}</span>`
      );
      const combined = [...wordChips, ...patternChips];
      this.pmemWordsEl.innerHTML = combined.length
        ? combined.join('')
        : '<span class="holo-pmem-chip">Rozmawiaj, aby Puffik zbierał słowa i wzorce</span>';
    }
    this.syncEvolutionConfigUI();
  }

  syncEvolutionConfigUI(snap = null) {
    const cfg = puffikSpeechMemory.config || { learningRateMultiplier: 1.0, intentSensitivity: 1.0 };
    if (this.evoLrSlider && document.activeElement !== this.evoLrSlider) {
      this.evoLrSlider.value = String(cfg.learningRateMultiplier);
    }
    if (this.evoLrVal) {
      this.evoLrVal.textContent = `${Number(cfg.learningRateMultiplier || 1.0).toFixed(1)}x`;
    }
    if (this.evoSensSlider && document.activeElement !== this.evoSensSlider) {
      this.evoSensSlider.value = String(cfg.intentSensitivity);
    }
    if (this.evoSensVal) {
      this.evoSensVal.textContent = `${Number(cfg.intentSensitivity || 1.0).toFixed(1)}x`;
    }
    this.renderD3EvolutionChart(snap);
  }

  renderD3EvolutionChart(snap = null) {
    const m = snap || puffikSpeechMemory.getSnapshot();
    if (!this.evoCurveSvg || !d3) return;
    const svg = d3.select(this.evoCurveSvg);
    svg.selectAll('*').remove();

    const width = 280;
    const height = 64;
    const margin = { top: 6, right: 8, bottom: 6, left: 8 };

    const cycles = (m.recentCycles || []).slice().reverse();
    const data = cycles.length > 0 ? cycles.map((c, i) => ({
      idx: i,
      intent: c.weightsSnapshot?.intentAlignment ?? m.weights.intentAlignment,
      warmth: c.weightsSnapshot?.vocalWarmth ?? m.weights.vocalWarmth,
      pitch: c.weightsSnapshot?.melodicPitch ?? m.weights.melodicPitch,
      precision: c.weightsSnapshot?.articulationPrecision ?? m.weights.articulationPrecision
    })) : [
      { idx: 0, intent: 0.55, warmth: 0.52, pitch: 0.50, precision: 0.48 },
      { idx: 1, intent: m.weights.intentAlignment, warmth: m.weights.vocalWarmth, pitch: m.weights.melodicPitch, precision: m.weights.articulationPrecision }
    ];

    const xScale = d3.scaleLinear()
      .domain([0, Math.max(1, data.length - 1)])
      .range([margin.left, width - margin.right]);

    const yScale = d3.scaleLinear()
      .domain([0.1, 1.0])
      .range([height - margin.bottom, margin.top]);

    const lines = [
      { key: 'intent', color: '#38bdf8', label: 'Intencja' },
      { key: 'warmth', color: '#34d399', label: 'Ciepło' },
      { key: 'pitch', color: '#fbbf24', label: 'Melodia' },
      { key: 'precision', color: '#c084fc', label: 'Precyzja' }
    ];

    const g = svg.append('g');

    [0.3, 0.6, 0.9].forEach(yVal => {
      g.append('line')
        .attr('x1', margin.left)
        .attr('x2', width - margin.right)
        .attr('y1', yScale(yVal))
        .attr('y2', yScale(yVal))
        .attr('stroke', 'rgba(148, 163, 184, 0.14)')
        .attr('stroke-dasharray', '2,2');
    });

    lines.forEach(l => {
      const lineGen = d3.line()
        .x(d => xScale(d.idx))
        .y(d => yScale(d[l.key]))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(data)
        .attr('fill', 'none')
        .attr('stroke', l.color)
        .attr('stroke-width', 2.2)
        .attr('d', lineGen);

      g.selectAll(`.dot-${l.key}`)
        .data(data)
        .enter()
        .append('circle')
        .attr('cx', d => xScale(d.idx))
        .attr('cy', d => yScale(d[l.key]))
        .attr('r', 3)
        .attr('fill', l.color)
        .append('title')
        .text(d => `${l.label}: ${Math.round(d[l.key] * 100)}%`);
    });
  }

  renderAudioOscilloscopeFrame(nowMs = 0, forceDomSync = false) {
    if (!this.oscCanvasEl || !this.oscCtx || !voiceEngine?.getCompanionAudioOscilloscopeData) return;

    const canvas = this.oscCanvasEl;
    const ctx = this.oscCtx;
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const cssW = Math.max(200, canvas.clientWidth || 280);
    const cssH = Math.max(56, canvas.clientHeight || 72);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const data = voiceEngine.getCompanionAudioOscilloscopeData();
    const samples = data.samples || [];
    const spectrum = data.spectrum || [];
    const activeSpeech = Boolean(data.isCompanionSpeaking || data.isMainSpeaking || data.rmsLevel > 0.008);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Tło i siatka referencyjna oscyloskopu
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, cssH * 0.5);
    ctx.lineTo(cssW, cssH * 0.5);
    ctx.moveTo(0, cssH * 0.25);
    ctx.lineTo(cssW, cssH * 0.25);
    ctx.moveTo(0, cssH * 0.75);
    ctx.lineTo(cssW, cssH * 0.75);
    ctx.stroke();

    // Tryb widma FFT lub Dual
    if ((this.oscMode === 'spectrum' || this.oscMode === 'dual') && spectrum.length > 0) {
      const bins = Math.min(36, spectrum.length);
      const barStep = cssW / bins;
      const barW = Math.max(2, barStep - 1.5);
      for (let i = 0; i < bins; i++) {
        const norm = clamp((spectrum[i] || 0) / 255, 0, 1);
        const h = Math.max(2, norm * (cssH - 8));
        const x = i * barStep + 0.75;
        const y = cssH - h;
        ctx.fillStyle = activeSpeech
          ? `rgba(52, 211, 153, ${(0.22 + norm * 0.65).toFixed(2)})`
          : `rgba(56, 189, 248, ${(0.14 + norm * 0.35).toFixed(2)})`;
        ctx.fillRect(x, y, barW, h);
      }
    }

    // Tryb fali czasowej lub Dual
    if ((this.oscMode === 'wave' || this.oscMode === 'dual') && samples.length > 1) {
      const grad = ctx.createLinearGradient(0, 0, cssW, 0);
      if (activeSpeech) {
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(0.5, '#34d399');
        grad.addColorStop(1, '#a78bfa');
      } else {
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
        grad.addColorStop(1, 'rgba(52, 211, 153, 0.45)');
      }

      // Dynamiczne wzmocnienie wizualne przebiegów Web Audio przy zachowaniu prawdziwego zera ciszy
      const gainVis = data.peakLevel > 0.002 ? clamp(0.85 / Math.max(0.08, data.peakLevel), 2.4, 9.5) : 1.0;

      ctx.strokeStyle = grad;
      ctx.lineWidth = activeSpeech ? 2.1 : 1.35;
      ctx.shadowColor = activeSpeech ? 'rgba(52, 211, 153, 0.55)' : 'transparent';
      ctx.shadowBlur = activeSpeech ? 6 : 0;
      ctx.beginPath();

      const sliceWidth = cssW / (samples.length - 1);
      for (let i = 0; i < samples.length; i++) {
        const centered = ((samples[i] - 128) / 128) * gainVis;
        const clampedY = clamp(centered, -0.92, 0.92);
        const x = i * sliceWidth;
        const y = cssH * 0.5 + clampedY * (cssH * 0.44);
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }

    ctx.restore();

    if (forceDomSync || nowMs - this.lastOscUiSyncMs >= 90) {
      this.lastOscUiSyncMs = nowMs;
      if (this.oscPanelEl) {
        this.oscPanelEl.classList.toggle('is-speaking', activeSpeech);
      }
      if (this.oscStatusEl) {
        if (data.audioState === 'suspended') {
          this.oscStatusEl.textContent = 'Kliknij Test · Wstrzymane';
        } else if (data.isCompanionSpeaking) {
          this.oscStatusEl.textContent = `Puffik Mówi · ${Math.round(data.formantHz)} Hz`;
        } else if (data.rmsLevel > 0.01) {
          this.oscStatusEl.textContent = `Sygnał Live · ${data.dominantFreqHz || Math.round(data.formantHz)} Hz`;
        } else {
          this.oscStatusEl.textContent = 'Czuwanie · Web Audio';
        }
      }
      if (this.oscPhraseEl) {
        this.oscPhraseEl.textContent = data.phrase
          ? `„${data.phrase.slice(0, 44)}${data.phrase.length > 44 ? '…' : ''}”`
          : 'Kliknij Test Fali lub wywołaj mowę Puffika';
      }
      if (this.oscMetricsEl) {
        const rmsPct = Math.min(100, Math.round(data.rmsLevel * 450));
        const peakPct = Math.min(100, Math.round(data.peakLevel * 320));
        const freqLabel = data.dominantFreqHz > 0 ? `${data.dominantFreqHz} Hz` : `${Math.round(data.formantHz)} Hz`;
        this.oscMetricsEl.textContent = `RMS: ${rmsPct}% · Szczyt: ${peakPct}% · ${data.toneLabel || 'Fala'} (${freqLabel})`;
      }
    }
  }

  syncSocialUI(snap = null) {
    const s = snap || socialInteractionManager.getSnapshot();
    if (!s) return;
    if (this.btnSocialToggle) {
      this.btnSocialToggle.textContent = s.enabled ? 'Rozmowy WŁ' : 'Rozmowy WYŁ';
      this.btnSocialToggle.classList.toggle('active', Boolean(s.enabled));
    }
    if (this.readoutSocialEl) {
      this.readoutSocialEl.textContent = `${s.distance3D.toFixed(2)}m · ${s.isConversing ? 'Dialog' : s.proximityZone}`;
    }
  }

  async refreshNeuralSecurityAudit(reason = 'tick') {
    if (this.neuralRefreshInFlight) return this.neuralAudit;
    this.neuralRefreshInFlight = true;
    try {
      const voiceDiag = voiceEngine?.getNeuralDiagnostics ? voiceEngine.getNeuralDiagnostics() : {};
      const kSnap = superConsciousnessKernel.getSnapshot();
      const sSnap = socialInteractionManager.getSnapshot();
      const fSnap = fileOrderAgent.getSnapshot();
      const aiSnap = localModelBridge.getSnapshot();

      const processDescriptors = [
        {
          id: 'local_model_bridge',
          name: 'Lokalny Model AI',
          payload: JSON.stringify({ p: aiSnap.provider, m: aiSnap.activeModelShort, r: aiSnap.ready, cnt: aiSnap.totalLocalReplies })
        },
        {
          id: 'neuro_voice',
          name: 'Synteza Neuro-Głosu',
          payload: JSON.stringify({ w: voiceDiag.weights, ep: voiceDiag.generationEpoch, pf: voiceDiag.phoneticPoints })
        },
        {
          id: 'consciousness_map',
          name: 'Mapa Świadomości',
          payload: JSON.stringify({ c: this.knownConceptsCount, n: this.knowledgeNodesCount, ep: this.generationEpoch })
        },
        {
          id: 'glass_4d_kernel',
          name: 'Optyka Szkła 4D',
          payload: JSON.stringify({
            b: Math.round(this.opticalDamped.blurPx * 10),
            a: Math.round(this.opticalDamped.angleDeg),
            m: this.projectionMode
          })
        },
        {
          id: 'social_manager',
          name: 'Relacje Maluchów',
          payload: JSON.stringify({ d: sSnap.distance3D, z: sSnap.proximityZone, fm: this.companionFormationMode, tc: sSnap.totalConversations })
        },
        {
          id: 'file_order_agent',
          name: 'Agent Porządku Plików',
          payload: JSON.stringify({ cnt: fSnap.stats.totalFiles, dup: fSnap.stats.duplicateCount, mh: fSnap.lastPlan?.manifestHash || 'idle', eff: kSnap.metrics.lastEfficiencyPct })
        }
      ];

      const hashedProcesses = [];
      for (const proc of processDescriptors) {
        const sha256 = await computeSha256Hex(`${proc.id}::${proc.payload}`);
        hashedProcesses.push({ id: proc.id, name: proc.name, sha256 });
      }
      const merkleRoot = await computeSha256Hex(hashedProcesses.map(p => p.sha256).join('|'));
      const wm = await sovereignSignatureChain.buildEncryptedWatermarkToken({
        target: 'hud-security-inspector',
        digest: merkleRoot
      });

      this.neuralAudit.processes = hashedProcesses;
      this.neuralAudit.merkleRoot = merkleRoot;
      this.neuralAudit.watermarkStream = wm.verticalStream;
      this.neuralAudit.watermarkEpoch = wm.epoch;
      this.neuralAudit.reason = reason;
      this.renderNeuralSecurityInspectorUI();
      return this.neuralAudit;
    } finally {
      this.neuralRefreshInFlight = false;
    }
  }

  renderNeuralSecurityInspectorUI() {
    if (this.secMerkleEl) {
      this.secMerkleEl.textContent = `Korzeń: ${this.neuralAudit.merkleRoot.slice(0, 12)}…`;
    }
    if (this.secWatermarkEl) {
      this.secWatermarkEl.textContent = `${this.neuralAudit.watermarkStream.slice(0, 32)}… · EP#${this.neuralAudit.watermarkEpoch}`;
    }
    if (this.secProcessListEl && this.neuralAudit.processes.length > 0) {
      this.secProcessListEl.innerHTML = this.neuralAudit.processes
        .map(p => `
          <div class="holo-sec-row" title="SHA-256: ${p.sha256}">
            <span class="holo-sec-proc">${p.name}</span>
            <span class="holo-sec-hash">${p.sha256.slice(0, 12)}</span>
          </div>
        `)
        .join('');
    }
    if (this.secVerifyStatusEl) {
      this.secVerifyStatusEl.textContent = this.neuralAudit.lastVerifyLabel;
      this.secVerifyStatusEl.classList.toggle('is-verified', Boolean(this.neuralAudit.verifiedOk));
      this.secVerifyStatusEl.classList.toggle('is-alarm', !this.neuralAudit.verifiedOk);
    }
  }

  async verifyNeuralAndWatermarkIntegrity() {
    if (this.secVerifyStatusEl) {
      this.secVerifyStatusEl.textContent = 'Weryfikacja Korzenia + SHA-256 + ZWM2…';
    }
    await this.refreshNeuralSecurityAudit('manual_verify');
    const wmBlock = await sovereignSignatureChain.embedVerticalWatermarkBlock({
      commentPrefix: '//',
      target: 'hud-security-inspector',
      digest: this.neuralAudit.merkleRoot
    });
    const [chainRes, wmRes] = await Promise.all([
      sovereignSignatureChain.verifyFullChain(),
      sovereignSignatureChain.extractAndVerifyVerticalWatermark(wmBlock.verticalBlockText)
    ]);

    const allOk = Boolean(chainRes.isValid && wmRes.valid && this.neuralAudit.processes.length === 6);
    this.neuralAudit.verifiedOk = allOk;
    this.neuralAudit.lastVerifyLabel = allOk
      ? `ZWERYFIKOWANO · ${chainRes.validLinks}/${chainRes.totalBlocks} bloków · ZWM2 kol#${wmRes.detectedCol} OK`
      : `ALARM SPÓJNOŚCI · łańcuch=${chainRes.isValid} · ZWM2=${wmRes.valid}`;
    this.renderNeuralSecurityInspectorUI();

    if (allOk) {
      await sovereignSignatureChain.recordSignedChange(
        'hud_integrity_verify',
        'Zweryfikowano integralność procesów neuronowych w HUD',
        { summary: `Korzeń=${this.neuralAudit.merkleRoot.slice(0, 12)}…, ZWM2 EP#${wmRes.epoch}` }
      ).catch(() => {});
    }
    if (this.onNotification) {
      this.onNotification(this.neuralAudit.lastVerifyLabel);
    }
    return {
      ok: allOk,
      chainRes,
      wmRes,
      merkleRoot: this.neuralAudit.merkleRoot,
      processCount: this.neuralAudit.processes.length
    };
  }

  syncSuperKernelUI(snap = null) {
    const s = snap || superConsciousnessKernel.getSnapshot();
    if (!s) return;
    const m = s.metrics;
    const pendingCount = (s.pendingApprovals || []).filter((a) => a.status === 'pending').length;

    if (this.readoutSuperKernelEl) {
      const effText = m.lastEfficiencyPct == null ? 'brak pomiaru' : `${m.lastEfficiencyPct}%`;
      const savText = m.lastTokenSavingsPct == null ? '—' : `-${m.lastTokenSavingsPct}% tok`;
      this.readoutSuperKernelEl.textContent = `Wydajność ${effText} · ${savText}`;
    }
    if (this.superKernelBadgeEl) {
      if (s.emergencyHalt) {
        this.superKernelBadgeEl.textContent = 'STOP AWARYJNY · Nadzór Człowieka';
        this.superKernelBadgeEl.classList.add('is-halted');
      } else if (pendingCount > 0) {
        const jText = m.lastUtilityJ == null ? 'brak pomiaru' : String(m.lastUtilityJ);
        this.superKernelBadgeEl.textContent = `Oczekuje ${pendingCount} zgoda człowieka · J=${jText}`;
        this.superKernelBadgeEl.classList.remove('is-halted');
      } else {
        this.superKernelBadgeEl.textContent = `${s.standaloneLocalOnly ? 'Tylko Lokalny (0 chmury)' : 'Rdzeń Chroniony'} · Podręczna: ${m.cacheHits}`;
        this.superKernelBadgeEl.classList.remove('is-halted');
      }
    }
    if (this.btnLocalCore) {
      this.btnLocalCore.textContent = s.standaloneLocalOnly ? 'Tylko Lokalny WŁ' : 'Tylko Lokalny WYŁ';
      this.btnLocalCore.classList.toggle('active', Boolean(s.standaloneLocalOnly));
    }
    if (this.btnVerbosity) {
      const styleNames = {
        brief: 'Krótki',
        one_line: '1 zdanie',
        operational: 'Operacyjny',
        audit: 'Audyt',
        technical: 'Techniczny'
      };
      this.btnVerbosity.textContent = `Styl: ${styleNames[s.verbosity] || s.verbosity}`;
      this.btnVerbosity.classList.toggle('active', s.verbosity !== 'brief');
    }
    if (this.btnKernelHalt) {
      this.btnKernelHalt.textContent = s.emergencyHalt ? 'Wznów Rdzeń' : 'Stop Rdzenia';
      this.btnKernelHalt.classList.toggle('is-danger', Boolean(s.emergencyHalt));
    }
  }

  handleOrbitalNodeFusion(fusion = {}) {
    let awardedPf = Number(fusion.pfSpike) || 24;
    try {
      if (voiceEngine?.learnFromInteraction) {
        const res = voiceEngine.learnFromInteraction({
          type: 'feedback',
          text: `${fusion.compoundLabel || 'Fuzja'} ${fusion.labelA || ''} ${fusion.labelB || ''}`,
          matchedKnowledgeTitles: fusion.compoundLabel ? [fusion.compoundLabel] : []
        });
        if (res && Number.isFinite(Number(res.pointsEarned))) {
          awardedPf = Math.max(awardedPf, Math.round(Number(res.pointsEarned)));
        }
      }
    } catch {}

    this.fusionSpikeEnergy = 1.0;
    this.lastFusionPf = awardedPf;
    this.fusionCombo = Number(fusion.combo) || 1;
    this.totalFusions = Number(fusion.totalFusions) || (this.totalFusions + 1);
    this.fusionHistory.unshift({
      label: String(fusion.compoundLabel || 'Fuzja Myśli'),
      pf: awardedPf,
      combo: this.fusionCombo
    });
    if (this.fusionHistory.length > 4) {
      this.fusionHistory.length = 4;
    }

    // Aktualizuj wyświetlany licznik skoku na pierścieniu Canvas fuzji
    if (fusion.burstRef) {
      fusion.burstRef.pfText = `+${awardedPf} PF`;
    }

    this.triggerKnowledgeImpulse(2, { source: 'node_fusion', label: fusion.compoundLabel });
    universeLightMap.triggerFusionShockwave(1.0);
    if (voiceEngine?.triggerSpatialVoiceShift) {
      voiceEngine.triggerSpatialVoiceShift({
        nodeX: fusion.x,
        nodeY: fusion.y,
        headX: orbitalThoughtVisualizer.headX,
        headY: orbitalThoughtVisualizer.headY,
        radiusScale: orbitalThoughtVisualizer.lastOrbitRadius || 240,
        depthZ: -0.78,
        sourceLabel: fusion.compoundLabel || 'Fuzja Węzłów',
        triggerKind: 'fusion',
        formantHz: 1520
      });
    }
    this.syncFromVoiceEngineSnapshot();
    this.syncFusionConsoleUI();

    if (this.onNodeFusion) {
      this.onNodeFusion({ ...fusion, awardedPf });
    }
    if (this.onNotification) {
      this.onNotification(`Fuzja myśli „${fusion.compoundLabel}” · +${awardedPf} PF (Combo ×${(1 + Math.max(0, this.fusionCombo - 1) * 0.35).toFixed(1)})!`);
    }
  }

  syncSpatialAudioUI(snap = null) {
    const s = snap || voiceEngine?.getSpatialAudioTelemetry?.();
    if (!s) return;

    const modeLabels = {
      hybrid: 'Hybryda',
      active: 'Węzeł',
      centroid: 'Centroid',
      clause: 'Fraza'
    };
    const modeLabel = modeLabels[s.mode] || 'Hybryda';
    const pan = clamp(Number(s.pan) || 0, -1, 1);
    const absPct = Math.round(Math.abs(pan) * 100);
    const sideCode = Math.abs(pan) < 0.04 ? 'C' : (pan < 0 ? 'L' : 'P');
    const azAbs = Math.abs(Math.round(Number(s.azimuthDeg) || 0));

    if (this.spatialReadoutEl) {
      this.spatialReadoutEl.textContent = s.enabled
        ? `${sideCode} ${azAbs}° · ${modeLabel}`
        : 'WYŁ · Centrum';
    }
    if (this.spatialSourceEl) {
      const src = s.sourceLabel || 'Centrum Głowy';
      const dirText = absPct < 4 ? '0% C' : `${pan < 0 ? 'L' : 'P'} ${absPct}%`;
      this.spatialSourceEl.textContent = `Źródło: ${src} · ${dirText}`;
    }
    if (this.spatialNeedleEl) {
      const shiftPct = clamp(pan * 46, -46, 46);
      this.spatialNeedleEl.style.transform = `translate3d(${shiftPct.toFixed(2)}%, 0, 0)`;
      this.spatialNeedleEl.classList.toggle('is-active', Boolean(s.enabled));
      this.spatialNeedleEl.classList.toggle('is-fusion', Boolean(s.enabled && s.triggerKind === 'fusion'));
    }
    if (this.btnSpatialToggle) {
      this.btnSpatialToggle.textContent = s.enabled ? 'Dźwięk 3D WŁ' : 'Dźwięk 3D WYŁ';
      this.btnSpatialToggle.classList.toggle('active', Boolean(s.enabled));
    }
    if (this.btnSpatialMode) {
      this.btnSpatialMode.textContent = `Śledzenie: ${modeLabel}`;
      this.btnSpatialMode.classList.toggle('active', s.mode !== 'hybrid');
    }
  }

  syncFusionConsoleUI() {
    if (this.fusionStatsEl) {
      const mult = (1 + Math.max(0, this.fusionCombo - 1) * 0.35).toFixed(1);
      this.fusionStatsEl.textContent = `${this.totalFusions} fuzji · ×${mult}`;
    }
    if (this.fusionPfReadoutEl) {
      this.fusionPfReadoutEl.textContent = this.lastFusionPf > 0 ? `+${this.lastFusionPf} PF` : '+0 PF';
    }
    if (this.fusionPfFillEl) {
      const pct = Math.round(clamp(this.fusionSpikeEnergy * 100, 0, 100));
      this.fusionPfFillEl.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
      this.fusionPfFillEl.classList.toggle('is-spiking', this.fusionSpikeEnergy > 0.08);
    }
    if (this.fusionLedgerEl) {
      if (this.fusionHistory.length === 0) {
        this.fusionLedgerEl.innerHTML = '<span class="holo-fusion-empty">Przeciągnij jeden węzeł na drugi, aby wywołać fuzję.</span>';
      } else {
        this.fusionLedgerEl.innerHTML = this.fusionHistory
          .map((item) => `<div class="holo-fusion-item"><span class="holo-fusion-item-name">${item.label}</span><span class="holo-fusion-item-pf tabular-nums">+${item.pf} PF</span></div>`)
          .join('');
      }
    }
  }

  /**
   * Automatyczna funkcja skalowania sprężynowego łącząca całkowitą liczbę Punktów Fonetycznych (PF)
   * z szerokością menu, jego kryciem (opacity), organicznym „oddechem” oraz złożonością warstw UI.
   */
  updatePhoneticScaling(phoneticPoints = this.phoneticPoints, dt = 0.016, meta = {}) {
    const safeDt = clamp(dt || 0.016, 0.001, 0.05);
    const pf = Math.max(0, Number(phoneticPoints) || 0);
    if (meta.knownConceptsCount !== undefined) {
      this.knownConceptsCount = Number(meta.knownConceptsCount) || 0;
    }
    if (meta.knowledgeNodesCount !== undefined) {
      this.knowledgeNodesCount = Number(meta.knowledgeNodesCount) || 0;
    }
    if (meta.generationEpoch !== undefined) {
      this.generationEpoch = Number(meta.generationEpoch) || 0;
    }

    // Wykryj przyrost węzłów wiedzy -> wyzwól oscylator mass-dampener dla żywego wzrostu UI
    const totalNodes = Math.max(0, this.knownConceptsCount + this.knowledgeNodesCount);
    if (!this.hasInitializedNodeBaseline) {
      this.lastSeenTotalNodes = totalNodes;
      this.hasInitializedNodeBaseline = true;
    } else if (totalNodes > this.lastSeenTotalNodes) {
      const nodeDelta = totalNodes - this.lastSeenTotalNodes;
      this.lastSeenTotalNodes = totalNodes;
      this.triggerKnowledgeImpulse(nodeDelta, { source: 'knowledge_growth' });
    } else if (totalNodes < this.lastSeenTotalNodes) {
      this.lastSeenTotalNodes = totalNodes;
    }

    // Wykryj przyrost punktów fonetycznych -> wstrzyknij impuls sprężynowy przy każdej nauce
    const pfDelta = pf - this.lastSeenPhoneticPoints;
    if (pfDelta > 0) {
      this.learningImpulse = clamp(this.learningImpulse + pfDelta * 0.032, 0, 1.0);
      this.widthSpring.velocity += Math.min(180, pfDelta * 4.5);
      this.dockBonusSpring.velocity += Math.min(110, pfDelta * 2.8);
      this.opacitySpring.velocity += Math.min(0.85, pfDelta * 0.018);
    }
    this.lastSeenPhoneticPoints = pf;
    this.phoneticPoints = pf;
    this.learningImpulse *= Math.exp(-2.2 * safeDt);

    // Krok fizyczny oscylatora masa-sprężyna-tłumik
    const oscDisp = stepMassDampener(this.nodeOscillator, safeDt);
    const oscY = clamp(oscDisp * 9.5, -12, 12);
    const oscScale = clamp(1.0 + oscDisp * 0.042, 0.94, 1.08);
    const oscRot = clamp(oscDisp * 1.45, -2.5, 2.5);
    const oscGlow = clamp(this.nodeOscillator.energy * 0.85, 0, 1);

    // Krok sprężynowy przesunięcia rolką w Widoku Jednego Oka
    const eyeScrollY = clamp(
      stepSpring(this.singleEyeScrollSpring, this.singleEyeScrollTarget, 170, 18, safeDt),
      -260,
      260
    );

    // Znormalizowany postęp nauki (krzywa nieliniowa uwypuklająca wczesne i średnie progi)
    const normPf = clamp(Math.pow(clamp(pf / 1000, 0, 1), 0.72), 0, 1);
    const rawTierInfo = resolveHoloComplexityTier(pf);
    const tierInfo = hud4DController?.openTestMode
      ? {
          ...rawTierInfo,
          tier: Math.max(3, rawTierInfo.tier),
          unlockedPlanes: Math.max(5, rawTierInfo.unlockedPlanes),
          label: rawTierInfo.tier >= 3 ? rawTierInfo.label : `${rawTierInfo.label} (Tryb Otwarty)`
        }
      : rawTierInfo;

    const targetWidthPx = 276 + normPf * 116;      // 276px -> 392px
    const targetDockBonusPx = normPf * 88;         // +0px -> +88px dla zadokowanego HUD
    const targetOpacity = 0.78 + normPf * 0.20;    // 0.78 -> 0.98 w miarę nauki

    // Fizyka sprężyn drugiego rzędu (underdamped spring -> miękkie tętnienie przy wzroście wiedzy)
    const springWidth = clamp(stepSpring(this.widthSpring, targetWidthPx, 132, 13.5, safeDt), 268, 412);
    const springDockBonus = clamp(stepSpring(this.dockBonusSpring, targetDockBonusPx, 125, 14.0, safeDt), 0, 96);
    const springOpacity = clamp(stepSpring(this.opacitySpring, targetOpacity, 110, 15.5, safeDt), 0.70, 1.0);
    const springComplexity = clamp(stepSpring(this.complexitySpring, normPf, 95, 15.0, safeDt), 0, 1.05);

    // Harmoniczna fala „oddechu” menu rosnąca wraz z uczeniem się Ekotone
    const isSleeping = Boolean(meta.isSleeping ?? this.target.isSleeping);
    const isSpeaking = Boolean(meta.isSpeaking ?? this.target.isSpeaking);
    const breathHz = (isSleeping ? 0.14 : 0.26) + normPf * 0.18 + (isSpeaking ? 0.16 : 0);
    if (this.loopAnimated) {
      this.breathPhase = (this.breathPhase + safeDt * breathHz * Math.PI * 2) % (Math.PI * 200);
    }
    const breathWave = Math.sin(this.breathPhase); // [-1..+1]

    const breathScaleAmp = 0.007 + normPf * 0.019 + this.learningImpulse * 0.015;
    const breathOpacityAmp = 0.025 + normPf * 0.055 + this.learningImpulse * 0.04;
    const widthScale = (1.0 + breathWave * breathScaleAmp) * oscScale;
    const finalOpacity = clamp(springOpacity + breathWave * breathOpacityAmp + oscGlow * 0.08, 0.68, 1.0);

    this.lastScalingState = {
      phoneticPoints: pf,
      tier: tierInfo.tier,
      tierCode: tierInfo.code,
      tierLabel: tierInfo.label,
      widthPx: springWidth,
      dockBonusPx: springDockBonus,
      widthScale,
      opacity: finalOpacity,
      breathFactor: breathWave,
      complexity: springComplexity,
      unlockedPlanes: tierInfo.unlockedPlanes,
      springVelocity: this.widthSpring.velocity,
      oscDisplacement: oscDisp,
      oscVelocity: this.nodeOscillator.velocity,
      oscEnergy: this.nodeOscillator.energy,
      oscY,
      oscScale,
      oscRot,
      oscGlow,
      singleEyeMode: this.singleEyeMode,
      eyeScrollY,
      knowledgeNodesTotal: totalNodes
    };

    if (this.mounted && typeof document !== 'undefined') {
      if (this.deckEl) {
        if (Math.abs(springWidth - this.lastAppliedWidthPx) >= 0.25) {
          this.lastAppliedWidthPx = springWidth;
          this.deckEl.style.setProperty('--holo-spring-width', `${springWidth.toFixed(1)}px`);
        }
        this.deckEl.style.setProperty('--holo-spring-opacity', finalOpacity.toFixed(3));
        this.deckEl.style.setProperty('--holo-complexity-norm', springComplexity.toFixed(3));
        if (this.lastAppliedComplexityTier !== tierInfo.tier) {
          this.deckEl.setAttribute('data-holo-complexity', String(tierInfo.tier));
          if (this.stageEl) this.stageEl.setAttribute('data-holo-complexity', String(tierInfo.tier));
          this.lastAppliedComplexityTier = tierInfo.tier;
        }
      }

      if (document.body) {
        if (Math.abs(springDockBonus - this.lastAppliedDockBonusPx) >= 0.25) {
          this.lastAppliedDockBonusPx = springDockBonus;
          document.body.style.setProperty('--hud-pf-width-bonus', `${springDockBonus.toFixed(1)}px`);
        }
        document.body.style.setProperty('--hud-pf-opacity', finalOpacity.toFixed(3));
        document.body.style.setProperty('--hud-pf-breath-scale', widthScale.toFixed(4));

        // Broadcast mass-dampener oscillation to Holographic Loop, upper menus & persistent HUD
        const isSettledZero = this.nodeOscillator.energy === 0 && oscY === 0;
        if (!isSettledZero || !this.lastOscZeroApplied) {
          document.body.style.setProperty('--hud-node-osc-y', `${oscY.toFixed(2)}px`);
          document.body.style.setProperty('--hud-node-osc-scale', oscScale.toFixed(4));
          document.body.style.setProperty('--hud-node-osc-rot', `${oscRot.toFixed(2)}deg`);
          document.body.style.setProperty('--hud-node-osc-glow', oscGlow.toFixed(3));
          document.body.classList.toggle('hud-knowledge-oscillating', oscGlow > 0.02);
          this.lastOscZeroApplied = isSettledZero;
        }

        if (Math.abs(eyeScrollY - this.lastAppliedEyeScrollY) >= 0.1 || (eyeScrollY === 0 && this.lastAppliedEyeScrollY !== 0)) {
          this.lastAppliedEyeScrollY = eyeScrollY;
          document.body.style.setProperty('--hud-eye-scroll-y', `${eyeScrollY.toFixed(2)}px`);
          if (this.eyeGaugeEl) {
            const sign = eyeScrollY > 0.5 ? '+' : '';
            this.eyeGaugeEl.textContent = `1 OKO · ROLKA ${sign}${Math.round(eyeScrollY)}px`;
          }
        }
      }
    }

    return this.lastScalingState;
  }

  /**
   * Oblicza stan 4D warstw w oparciu o współrzędne kursora w przestrzeni 3D i parametry kamery.
   * Metoda czysta (możliwa do testowania także poza DOM).
   */
  computeParallaxVectors(input = {}) {
    const dt = clamp(input.dt ?? 0.016, 0.001, 0.05);
    const ndcX = this.followCursor3D ? clamp(input.ndcX ?? 0, -1, 1) : 0;
    const ndcY = this.followCursor3D ? clamp(input.ndcY ?? 0, -1, 1) : 0;
    const az = clamp(input.cameraAzimuth ?? 0, -1.2, 1.2);
    const el = clamp(input.cameraElevation ?? 0, -1.0, 1.0);
    const dist = Math.max(0.01, Number(input.distance ?? 1.5));
    const targetProximity = input.isOverCreature
      ? 1.0
      : clamp(1.0 - (dist - 0.6) / 3.8, 0.08, 0.92);

    const isTyping = typeof document !== 'undefined' &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    const gain = isTyping ? 0 : this.depthGain;

    const pfToApply = input.phoneticPoints !== undefined ? input.phoneticPoints : this.phoneticPoints;
    const scaling = this.updatePhoneticScaling(pfToApply, dt, {
      knownConceptsCount: input.knownConceptsCount,
      knowledgeNodesCount: input.knowledgeNodesCount,
      generationEpoch: input.generationEpoch,
      isSpeaking: input.isSpeaking,
      isSleeping: input.isSleeping
    });

    // Składnik wejściowy = pozycja kursora 3D (NDC + głębokość Z) + paralaksa kamery
    const worldZOffset = clamp((input.worldZ ?? 0) * 0.14, -0.35, 0.35);
    const driveX = (ndcX * 0.82 + az * 0.28 + worldZOffset * 0.25) * gain;
    const driveY = (ndcY * 0.82 - el * 0.24) * gain;

    // 4 różne stałe czasowe (lambda) tworzą rzeczywisty efekt przestrzennej paralaksy 4D
    this.strata.deepX = damp(this.strata.deepX, driveX, 5.5, dt);
    this.strata.deepY = damp(this.strata.deepY, driveY, 5.5, dt);

    this.strata.loopX = damp(this.strata.loopX, driveX, 8.5, dt);
    this.strata.loopY = damp(this.strata.loopY, driveY, 8.5, dt);

    this.strata.glassX = damp(this.strata.glassX, driveX, 12.0, dt);
    this.strata.glassY = damp(this.strata.glassY, driveY, 12.0, dt);

    this.strata.reticleX = damp(this.strata.reticleX, ndcX, 16.0, dt);
    this.strata.reticleY = damp(this.strata.reticleY, ndcY, 16.0, dt);

    this.strata.proximity = damp(this.strata.proximity, targetProximity, 7.5, dt);

    return {
      deepTx: -this.strata.deepX * 14,
      deepTy: this.strata.deepY * 14,
      loopTx: -this.strata.loopX * 26,
      loopTy: this.strata.loopY * 26,
      glassTx: this.strata.glassX * 12,
      glassTy: -this.strata.glassY * 10,
      tiltX: this.strata.glassY * 6.5,
      tiltY: this.strata.glassX * 7.5,
      sheenX: clamp(50 + this.strata.glassX * 36, 8, 92),
      sheenY: clamp(50 - this.strata.glassY * 36, 8, 92),
      reticleNdcX: this.strata.reticleX,
      reticleNdcY: this.strata.reticleY,
      proximity: this.strata.proximity,
      scaling
    };
  }

  updateFrom3D(payload = {}) {
    Object.assign(this.target, payload);
    const vec = this.computeParallaxVectors(payload);
    if (!this.mounted || typeof document === 'undefined') return vec;

    const s = vec.scaling;
    const breathScale = s ? s.widthScale : 1.0;
    const oscY = s ? s.oscY : 0;
    const oscRot = s ? s.oscRot : 0;
    const eyeScrollY = s ? s.eyeScrollY : 0;

    // Aplikuj transformacje wyłącznie przez właściwości GPU-compositor (transform, opacity, CSS variables)
    if (this.layerDeepEl) {
      const deepScale = 1 + vec.proximity * 0.03 + (breathScale - 1) * 1.4;
      this.layerDeepEl.style.transform =
        `translate3d(${vec.deepTx.toFixed(2)}px, ${(vec.deepTy + eyeScrollY * 0.14).toFixed(2)}px, 0) scale(${deepScale.toFixed(4)})`;
    }

    if (this.layerLoopEl) {
      const loopScale = 1 + (breathScale - 1) * 1.15;
      this.layerLoopEl.style.transform =
        `translate3d(${vec.loopTx.toFixed(2)}px, ${(vec.loopTy + eyeScrollY * 0.22 + oscY * 0.5).toFixed(2)}px, 0) scale(${loopScale.toFixed(4)}) rotateX(${(vec.tiltX * 0.45).toFixed(2)}deg) rotateY(${(vec.tiltY * 0.45).toFixed(2)}deg)`;
    }

    const frameDt = dtFromPayload(payload);

    // Dynamiczne, świetlno-reaktywne rozmycie krawędzi 4D napędzane światłem sceny 3D
    const opticalTarget = computeOpticalProjectionState(
      {
        environment: payload.environment || 'studio',
        epochIndex: payload.epochIndex ?? 0,
        lightAngle: payload.lightAngle ?? -74,
        lightIntensity: payload.lightIntensity ?? 1.35,
        rimIntensity: payload.rimIntensity ?? 1.35,
        keyColor: payload.keyColor || '#fef08a',
        sleepBlend: payload.sleepBlend ?? (payload.isSleeping ? 1 : 0),
        proximity: vec.proximity,
        boopShockwave: payload.boopShockwave ?? 0,
        fusionSpike: this.fusionSpikeEnergy
      },
      { enabled: this.projectionEnabled, mode: this.projectionMode }
    );

    this.opticalDamped.blurPx = damp(this.opticalDamped.blurPx, opticalTarget.edgeBlurPx, 8.5, frameDt);
    this.opticalDamped.angleDeg = damp(this.opticalDamped.angleDeg, opticalTarget.angleDeg, 9.0, frameDt);
    this.opticalDamped.offsetX = damp(this.opticalDamped.offsetX, opticalTarget.edgeOffsetX, 9.0, frameDt);
    this.opticalDamped.offsetY = damp(this.opticalDamped.offsetY, opticalTarget.edgeOffsetY, 9.0, frameDt);
    this.opticalDamped.prismAlpha = damp(this.opticalDamped.prismAlpha, opticalTarget.prismAlpha, 8.0, frameDt);
    this.opticalDamped.rimAlpha = damp(this.opticalDamped.rimAlpha, opticalTarget.rimAlpha, 8.0, frameDt);

    if (this.layerGlassEl) {
      this.layerGlassEl.style.transform =
        `perspective(1100px) translate3d(${vec.glassTx.toFixed(2)}px, ${(vec.glassTy + oscY + eyeScrollY).toFixed(2)}px, 0) scale(${breathScale.toFixed(4)}, ${(1 + (breathScale - 1) * 0.55).toFixed(4)}) rotateX(${(vec.tiltX + oscRot * 0.6).toFixed(2)}deg) rotateY(${vec.tiltY.toFixed(2)}deg)`;
      this.layerGlassEl.style.setProperty('--holo-sheen-x', `${vec.sheenX.toFixed(1)}%`);
      this.layerGlassEl.style.setProperty('--holo-sheen-y', `${vec.sheenY.toFixed(1)}%`);
      this.layerGlassEl.style.setProperty('--holo-proximity', vec.proximity.toFixed(3));
      this.layerGlassEl.style.setProperty('--holo-edge-blur', `${this.opticalDamped.blurPx.toFixed(1)}px`);
      this.layerGlassEl.style.setProperty('--holo-edge-sat', `${opticalTarget.edgeSaturationPct}%`);
      this.layerGlassEl.style.setProperty('--holo-light-angle', `${this.opticalDamped.angleDeg.toFixed(1)}deg`);
      this.layerGlassEl.style.setProperty('--holo-edge-offset-x', `${this.opticalDamped.offsetX.toFixed(1)}px`);
      this.layerGlassEl.style.setProperty('--holo-edge-offset-y', `${this.opticalDamped.offsetY.toFixed(1)}px`);
      this.layerGlassEl.style.setProperty('--holo-key-rgb', opticalTarget.keyRgbTriplet);
      this.layerGlassEl.style.setProperty('--holo-rim-rgb', opticalTarget.rimRgbTriplet);
      this.layerGlassEl.style.setProperty('--holo-prism-alpha', this.opticalDamped.prismAlpha.toFixed(3));
      this.layerGlassEl.style.setProperty('--holo-rim-alpha', this.opticalDamped.rimAlpha.toFixed(3));
      this.layerGlassEl.style.setProperty('--holo-scan-alpha', String(opticalTarget.scanAlpha));
    }

    if (this.layerReticleEl) {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
      const px = (vec.reticleNdcX * 0.5 + 0.5) * vw;
      const py = (-vec.reticleNdcY * 0.5 + 0.5) * vh;
      this.layerReticleEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      this.layerReticleEl.classList.toggle('is-locked-creature', Boolean(payload.isOverCreature));
    }

    if (this.stageEl) {
      this.stageEl.classList.toggle('is-speaking', Boolean(payload.isSpeaking));
      this.stageEl.classList.toggle('is-sleeping', Boolean(payload.isSleeping));
      const aiPulse = Number(payload.aiPulse) || 0;
      const aiActive = Boolean(payload.aiThinking || payload.aiStreaming || aiPulse > 0.08);
      this.stageEl.classList.toggle('is-ai-active', aiActive);
      this.stageEl.style.setProperty('--holo-ai-pulse', aiPulse.toFixed(3));
      if (this.layerGlassEl) {
        this.layerGlassEl.classList.toggle('is-ai-thinking', Boolean(payload.aiThinking));
        this.layerGlassEl.classList.toggle('is-ai-streaming', Boolean(payload.aiStreaming));
        this.layerGlassEl.style.setProperty('--holo-ai-pulse', aiPulse.toFixed(3));
      }
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastUiSyncMs >= 80) {
      this.lastUiSyncMs = now;
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.style.setProperty('--hud-edge-blur', `${this.opticalDamped.blurPx.toFixed(1)}px`);
        document.documentElement.style.setProperty('--hud-key-rgb', opticalTarget.keyRgbTriplet);
      }
      if (this.readoutCoordsEl) {
        const wx = Number(payload.worldX || 0).toFixed(2);
        const wy = Number(payload.worldY || 0).toFixed(2);
        const wz = Number(payload.worldZ || 0).toFixed(2);
        this.readoutCoordsEl.textContent = `${wx}, ${wy}, ${wz}`;
      }
      if (this.readoutTiltEl) {
        this.readoutTiltEl.textContent = `${vec.tiltX.toFixed(1)}° / ${vec.tiltY.toFixed(1)}° · ${this.depthGain.toFixed(1)}x`;
      }
      if (this.readoutOpticsEl) {
        const modeShort = { hybrid: 'Hybryda', azimuth: 'Azymut', prism: 'Pryzmat', subtle: 'Subtelna' }[this.projectionMode] || 'Hybryda';
        this.readoutOpticsEl.textContent = this.projectionEnabled
          ? `${Math.round(this.opticalDamped.blurPx)}px · ${Math.round(this.opticalDamped.angleDeg)}° · ${modeShort}`
          : `WYŁ · ${Math.round(this.opticalDamped.angleDeg)}°`;
      }
      if (this.readoutCompanionEl && payload.companionVisible !== undefined) {
        this.companionActive = Boolean(payload.companionVisible);
        const fSnap = payload.companionState;
        this.readoutCompanionEl.textContent = this.companionActive
          ? (fSnap?.isGrabbed
            ? 'Puffik · Chwyt dłonią'
            : fSnap?.isHandGuided
              ? 'Puffik · Za dłonią'
              : fSnap?.isSleeping
                ? 'Puffik · Drzemie'
                : `Puffik · ${fSnap?.separationDist?.toFixed(1) || '2.6'}m`)
          : 'Puffik · Odpoczywa';
        if (this.readoutEyesEl && fSnap?.eyeMoodLabel) {
          this.readoutEyesEl.textContent = fSnap.eyeMoodOverride && fSnap.eyeMoodOverride !== 'auto'
            ? `${fSnap.eyeMoodLabel} (Stały)`
            : fSnap.eyeMoodLabel;
        }
        if (this.readoutVoiceReactivityEl && fSnap) {
          const vadPct = Math.min(100, Math.round((fSnap.micVolume || 0) * 320));
          const earPct = Math.min(100, Math.round((fSnap.earSpringEnergy || 0) * 100));
          this.readoutVoiceReactivityEl.textContent = fSnap.isUserSpeaking
            ? `Głos ${vadPct}% · Uszy ${earPct}%`
            : `Ogon ${Number(fSnap.tailWagRate || 0).toFixed(1)} · Uszy ${earPct}%`;
        }
      }
      if (this.readoutSocialEl && payload.socialSnapshot) {
        const ss = payload.socialSnapshot;
        this.readoutSocialEl.textContent = `${ss.distance3D.toFixed(2)}m · ${ss.isConversing ? 'Dialog' : ss.proximityZone}`;
      }
      if (now - this.lastNeuralRefreshMs >= 950) {
        this.lastNeuralRefreshMs = now;
        this.refreshNeuralSecurityAudit('periodic');
      }
      if (this.readoutDepthEl) {
        const pct = Math.round(vec.proximity * 100);
        const zone = payload.isOverCreature ? 'Dotyk Ekotone' : 'Przestrzeń 3D';
        this.readoutDepthEl.textContent = `${pct}% · ${zone}`;
      }
      if (s && this.readoutSpringEl) {
        this.readoutSpringEl.textContent = `${Math.round(s.widthPx * s.widthScale)}px · ${Math.round(s.opacity * 100)}% krycia`;
      }
      if (s && this.readoutPfEl) {
        this.readoutPfEl.textContent = `${s.phoneticPoints} PF · Epoka #${this.generationEpoch}`;
      }
      if (s && this.readoutComplexityEl) {
        this.readoutComplexityEl.textContent = `${this.knownConceptsCount} pojęć · ${s.tierCode}`;
      }
      if (s && this.readoutOscEl) {
        if (s.oscEnergy > 0.02) {
          this.readoutOscEl.textContent = `Osc ${s.oscY >= 0 ? '+' : ''}${s.oscY.toFixed(1)}px · ${s.knowledgeNodesTotal} węz.`;
        } else if (this.singleEyeMode) {
          this.readoutOscEl.textContent = `Rolka ${eyeScrollY >= 0 ? '+' : ''}${Math.round(eyeScrollY)}px · ${s.knowledgeNodesTotal} węz.`;
        } else {
          this.readoutOscEl.textContent = `Spoczynek · ${s.knowledgeNodesTotal} węzłów`;
        }
      }
      if (s && this.readoutQuantumEl) {
        const qCfg = resolveQuantumPulseConfig(s.phoneticPoints, s.tier);
        const connPct = Math.round(qCfg.connectivity * 100);
        this.readoutQuantumEl.textContent = qCfg.active
          ? `${qCfg.thresholdLabel.split(' · ')[0]} · ${connPct}% sieci`
          : `Czuwanie (<120 PF) · ${connPct}%`;
      }
      if (s && this.matrixBars.length > 0) {
        for (let i = 0; i < this.matrixBars.length; i++) {
          const phase = this.breathPhase + i * 0.9;
          const level = clamp(0.22 + s.complexity * 0.62 + Math.sin(phase) * 0.16 + Math.abs(s.oscDisplacement) * 0.25 + this.fusionSpikeEnergy * 0.35, 0.12, 1.0);
          this.matrixBars[i].style.transform = `scaleY(${level.toFixed(3)})`;
        }
      }
      if (this.fusionSpikeEnergy > 0.004) {
        this.fusionSpikeEnergy = this.fusionSpikeEnergy * Math.exp(-1.55 * 0.08);
        if (this.fusionSpikeEnergy < 0.01) this.fusionSpikeEnergy = 0;
        if (this.fusionPfFillEl) {
          this.fusionPfFillEl.style.transform = `scaleX(${clamp(this.fusionSpikeEnergy, 0, 1).toFixed(3)})`;
          this.fusionPfFillEl.classList.toggle('is-spiking', this.fusionSpikeEnergy > 0.08);
        }
      }
    }

    if (this.mounted && this.oscCanvasEl && !this.tabPanes?.creatures?.hidden) {
      this.renderAudioOscilloscopeFrame(now, false);
    }

    if (this.deckEl && (!this.cachedDeckRect || now - this.lastDeckRectMs >= 260)) {
      this.lastDeckRectMs = now;
      this.cachedDeckRect = this.deckEl.getBoundingClientRect();
    }

    if (orbitalThoughtVisualizer.mounted) {
      orbitalThoughtVisualizer.update(frameDt, {
        creatureScreenX: payload.creatureScreenX,
        creatureScreenY: payload.creatureScreenY,
        headScreenX: payload.headScreenX ?? payload.creatureScreenX,
        headScreenY: payload.headScreenY ?? payload.creatureScreenY,
        creatureVisible: payload.creatureVisible !== false,
        singleEyeMode: this.singleEyeMode,
        eyeScrollY,
        oscDisplacement: s ? s.oscDisplacement : 0,
        oscGlow: s ? s.oscGlow : 0,
        breathFactor: s ? s.breathFactor : 0,
        tier: s ? s.tier : 0,
        complexity: s ? s.complexity : 0,
        phoneticPoints: s ? s.phoneticPoints : this.phoneticPoints,
        tiltX: vec.tiltX,
        tiltY: vec.tiltY,
        isSpeaking: Boolean(payload.isSpeaking),
        isSleeping: Boolean(payload.isSleeping),
        paused: !this.loopAnimated,
        epochIndex: payload.epochIndex ?? 0,
        keyColor: payload.keyColor,
        deckRect: this.cachedDeckRect
      });

      if (voiceEngine?.updateSpatialVoiceField && voiceEngine.spatialTrackingMode !== 'clause') {
        const spatialTarget = orbitalThoughtVisualizer.resolveSpatialVoiceTarget(voiceEngine.spatialTrackingMode, now);
        voiceEngine.updateSpatialVoiceField(spatialTarget);
      }
    }

    if (universeLightMap.mounted) {
      universeLightMap.update(frameDt, {
        environment: payload.environment || 'studio',
        epochIndex: payload.epochIndex ?? 0,
        epochName: payload.epochName,
        lightAngle: payload.lightAngle ?? -74,
        lightIntensity: payload.lightIntensity ?? 1.35,
        rimIntensity: payload.rimIntensity ?? 1.35,
        keyColor: payload.keyColor || '#fef08a',
        sleepBlend: payload.sleepBlend ?? (payload.isSleeping ? 1 : 0),
        paused: !this.loopAnimated
      });
    }

    if (cryptographicWatermarkOverlay.mounted) {
      cryptographicWatermarkOverlay.update(frameDt, {
        ndcX: payload.ndcX,
        ndcY: payload.ndcY,
        tiltX: vec.tiltX,
        tiltY: vec.tiltY,
        proximity: vec.proximity,
        breathFactor: s ? s.breathFactor : 0,
        phoneticPoints: s ? s.phoneticPoints : this.phoneticPoints,
        tierCode: s ? s.tierCode : 'ISKRA',
        isSpeaking: Boolean(payload.isSpeaking),
        isSleeping: Boolean(payload.isSleeping),
        paused: !this.loopAnimated
      });
    }

    return vec;
  }

  dispose() {
    if (this.unsubscribeNeuro) {
      this.unsubscribeNeuro();
      this.unsubscribeNeuro = null;
    }
    if (this.unsubscribeMemory) {
      this.unsubscribeMemory();
      this.unsubscribeMemory = null;
    }
    if (this.unsubscribeSpatial) {
      this.unsubscribeSpatial();
      this.unsubscribeSpatial = null;
    }
    if (this.unsubscribeKernel) {
      this.unsubscribeKernel();
      this.unsubscribeKernel = null;
    }
    if (this.unsubscribeSocial) {
      this.unsubscribeSocial();
      this.unsubscribeSocial = null;
    }
    if (this.unsubscribeFileAgent) {
      this.unsubscribeFileAgent();
      this.unsubscribeFileAgent = null;
    }
    if (this.unsubscribeAiBridge) {
      this.unsubscribeAiBridge();
      this.unsubscribeAiBridge = null;
    }
    if (this.unsubscribeSpeechEvo) {
      this.unsubscribeSpeechEvo();
      this.unsubscribeSpeechEvo = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('wheel', this.handleWheelBound, { capture: true });
      window.removeEventListener('keydown', this.handleKeyDownBound);
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('holo-single-eye-active', 'hud-knowledge-oscillating');
    }
    orbitalThoughtVisualizer.dispose();
    universeLightMap.dispose();
    cryptographicWatermarkOverlay.dispose();
    if (this.eyeApertureEl) {
      this.eyeApertureEl.remove();
      this.eyeApertureEl = null;
    }
    if (this.stageEl) {
      this.stageEl.remove();
      this.stageEl = null;
    }
    if (this.deckEl) {
      this.deckEl.remove();
      this.deckEl = null;
    }
    this.mounted = false;
  }
}

function dtFromPayload(payload) {
  return clamp(payload?.dt ?? 0.016, 0.001, 0.05);
}

/**
 * Persistentny, pionowo przewijany kryptograficzny znak wodny oparty o nakładkę Canvas 2D.
 * Renderuje w czasie rzeczywistym podpisany łańcuch SHA-256 / ECDSA P-256, strumień szyfrogramu ZWM2
 * oraz status HMAC-SHA256 Shardu Znak na krawędziach interfejsu 4D bez blokowania sceny 3D.
 */
export class CryptographicWatermarkOverlay {
  constructor() {
    this.mounted = false;
    this.enabled = true;
    this.loopManaged = false;
    this.canvasEl = null;
    this.ctx = null;

    this.viewportWidth = 1440;
    this.viewportHeight = 900;
    this.dpr = 1;

    this.scrollYLeft = 0;
    this.scrollYRight = 0;
    this.scanY = 0;
    this.stampPulse = 0;
    this.reducedMotion = false;
    this.rafId = 0;
    this.lastRafTs = 0;

    // Stan kryptograficzny (cache'owany przy zmianie podpisów — zero alokacji w pętli 60 FPS)
    this.authentic = true;
    this.blockSeq = 0;
    this.totalBlocks = 1;
    this.chainIndex = 0;
    this.epoch = 1;
    this.algorithm = 'ECDSA-P256 + SHA-256';
    this.headSignature = '0xgenesis';
    this.headHashShort = '0000e607·20260001';
    this.zwmStream = 'ZWM2|1|EKOTONE-ZNAK|END';
    this.keyFingerprint = '9c71a3e8f420b75d';
    this.tierCode = 'ISKRA';
    this.phoneticPoints = 0;

    this.leftBanner = '';
    this.rightBanner = '';
    this.leftStripPx = 520;
    this.rightStripPx = 520;
    this.metricsDirty = true;

    this.lastContext4D = {
      ndcX: 0,
      ndcY: 0,
      tiltX: 0,
      tiltY: 0,
      proximity: 0.2,
      breathFactor: 0,
      isSpeaking: false,
      isSleeping: false,
      paused: false
    };

    this.unsubscribeChain = null;
    this.unsubscribeShard = null;
    this.handleResizeBound = () => this.resizeCanvas();
    this.motionMediaQuery = null;
    this.handleMotionChangeBound = (ev) => {
      this.reducedMotion = Boolean(ev?.matches);
      if (this.reducedMotion) {
        this.scrollYLeft = 0;
        this.scrollYRight = 0;
      }
      this.renderCanvasFrame();
    };

    this.loadPrefs();
    this.rebuildCachedBanners();
  }

  loadPrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(WATERMARK_PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
    } catch {}
  }

  savePrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(WATERMARK_PREFS_STORAGE_KEY, JSON.stringify({
        enabled: this.enabled
      }));
    } catch {}
  }

  setEnabled(nextEnabled) {
    this.enabled = Boolean(nextEnabled);
    this.savePrefs();
    if (this.canvasEl) {
      this.canvasEl.style.display = this.enabled ? 'block' : 'none';
    }
    if (this.enabled && this.mounted) {
      this.renderCanvasFrame();
    }
    return this.enabled;
  }

  init(options = {}) {
    if (typeof options.enabled === 'boolean') this.enabled = options.enabled;
    this.loopManaged = Boolean(options.loopManaged);
    if (typeof document === 'undefined' || !document.body) return;

    if (!this.mounted) {
      const existing = document.getElementById('ekotone-crypto-watermark-canvas');
      if (existing) existing.remove();

      const canvas = document.createElement('canvas');
      canvas.id = 'ekotone-crypto-watermark-canvas';
      canvas.className = 'holo-crypto-watermark-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.display = this.enabled ? 'block' : 'none';
      document.body.appendChild(canvas);

      this.canvasEl = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.mounted = true;

      if (typeof window !== 'undefined') {
        if (typeof window.matchMedia === 'function') {
          this.motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
          this.reducedMotion = Boolean(this.motionMediaQuery.matches);
          if (typeof this.motionMediaQuery.addEventListener === 'function') {
            this.motionMediaQuery.addEventListener('change', this.handleMotionChangeBound);
          }
        }
        window.addEventListener('resize', this.handleResizeBound, { passive: true });
      }

      this.resizeCanvas();

      if (!this.unsubscribeChain && sovereignSignatureChain?.subscribe) {
        this.unsubscribeChain = sovereignSignatureChain.subscribe(() => {
          this.refreshCryptographicState('chain_update');
        });
      }
      if (!this.unsubscribeShard && integrityCard?.subscribe) {
        this.unsubscribeShard = integrityCard.subscribe(() => {
          this.refreshCryptographicState('shard_update');
        });
      }

      this.refreshCryptographicState('init');
    }

    if (!this.loopManaged && !this.rafId && typeof requestAnimationFrame === 'function') {
      this.lastRafTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const tick = (now) => {
        if (!this.mounted || this.loopManaged) return;
        const dt = clamp((now - this.lastRafTs) * 0.001, 0.001, 0.05);
        this.lastRafTs = now;
        this.update(dt, this.lastContext4D);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
  }

  resizeCanvas() {
    if (!this.canvasEl || typeof window === 'undefined') return;
    const vw = Math.max(320, window.innerWidth || 1440);
    const vh = Math.max(240, window.innerHeight || 900);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewportWidth = vw;
    this.viewportHeight = vh;
    this.dpr = dpr;

    this.canvasEl.width = Math.max(1, Math.floor(vw * dpr));
    this.canvasEl.height = Math.max(1, Math.floor(vh * dpr));

    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.metricsDirty = true;
    this.renderCanvasFrame();
  }

  async refreshCryptographicState(reason = 'manual') {
    try {
      const chainSnap = sovereignSignatureChain?.getSnapshot?.() || null;
      const shardSnap = integrityCard?.getShardStatus?.() || null;

      if (chainSnap) {
        const head = chainSnap.headBlock;
        this.totalBlocks = Number(chainSnap.totalBlocks) || 1;
        this.blockSeq = Number(head?.seq ?? 0);
        this.algorithm = String(chainSnap.algorithm || 'ECDSA-P256 + SHA-256');
        this.headSignature = String(head?.shortSignature || '0xgenesis');
        const fullHash = String(head?.blockHash || '0000e60704e05056e2e19c71a3e8f420b75d20260001').replace(/^0x/i, '');
        this.headHashShort = `${fullHash.slice(0, 8)}·${fullHash.slice(-8)}`;
        this.epoch = Number(head?.watermarkEpoch || this.blockSeq + 1);
      }

      if (shardSnap) {
        this.chainIndex = Number(shardSnap.chainIndex) || 0;
        this.authentic = shardSnap.isAuthentic !== false;
      }

      if (sovereignSignatureChain?.buildEncryptedWatermarkToken) {
        const wm = await sovereignSignatureChain.buildEncryptedWatermarkToken({
          target: 'ekotone-4d-hud',
          epoch: this.epoch
        });
        if (wm?.verticalStream) {
          this.zwmStream = wm.verticalStream;
        }
        if (wm?.keyFingerprint) {
          this.keyFingerprint = wm.keyFingerprint;
        }
      }

      if (reason === 'chain_update' || reason === 'shard_update' || reason === 'stamp') {
        this.stampPulse = 1.0;
      }

      this.rebuildCachedBanners();
      if (this.mounted) {
        this.renderCanvasFrame();
      }
    } catch {}
    return this.getSnapshot();
  }

  rebuildCachedBanners() {
    const sealBadge = this.authentic ? 'AUTHENTIC' : 'TAMPER ALERT';
    const compactStream = this.zwmStream.length > 42
      ? `${this.zwmStream.slice(0, 38)}…END`
      : this.zwmStream;

    this.leftBanner =
      `EKOTONE · PUBLIC DEMO EDITION · BLK#${String(this.blockSeq).padStart(3, '0')} · ${compactStream} · ${this.headSignature}   ❖   `;

    this.rightBanner =
      `INTEGRITY ${sealBadge} · HMAC-SHA256 #${this.chainIndex} · ${this.algorithm} · ${this.headHashShort} · KEY ${this.keyFingerprint} · ${this.tierCode} ${Math.round(this.phoneticPoints)} PF   ◈   `;

    this.metricsDirty = true;
  }

  stepScroll(dt = 0.016, context4D = {}) {
    const safeDt = clamp(dt || 0.016, 0.001, 0.05);
    if (context4D.tierCode && context4D.tierCode !== this.tierCode) {
      this.tierCode = String(context4D.tierCode);
      this.phoneticPoints = Number(context4D.phoneticPoints) || 0;
      this.rebuildCachedBanners();
    } else if (
      context4D.phoneticPoints !== undefined &&
      Math.abs(Number(context4D.phoneticPoints) - this.phoneticPoints) >= 1
    ) {
      this.phoneticPoints = Number(context4D.phoneticPoints) || 0;
      this.rebuildCachedBanners();
    }

    Object.assign(this.lastContext4D, context4D);

    this.stampPulse = this.stampPulse * Math.exp(-2.4 * safeDt);
    if (this.stampPulse < 0.002) this.stampPulse = 0;

    if (this.reducedMotion || context4D.paused) {
      return this.getSnapshot();
    }

    const speakFactor = context4D.isSpeaking ? 1.45 : (context4D.isSleeping ? 0.42 : 1.0);
    const pulseBoost = 1 + this.stampPulse * 1.9;
    const baseSpeed = 24 * speakFactor * pulseBoost;

    const leftSpan = Math.max(240, this.leftStripPx);
    const rightSpan = Math.max(240, this.rightStripPx);

    this.scrollYLeft = (this.scrollYLeft + baseSpeed * safeDt) % leftSpan;
    this.scrollYRight = (this.scrollYRight + baseSpeed * 0.86 * safeDt) % rightSpan;
    this.scanY = (this.scanY + safeDt * 180) % Math.max(240, this.viewportHeight);

    return this.getSnapshot();
  }

  update(dt = 0.016, context4D = {}) {
    this.stepScroll(dt, context4D);
    if (!this.mounted || !this.enabled || !this.ctx) return;
    if (this.reducedMotion && this.stampPulse === 0) return;
    this.renderCanvasFrame();
  }

  renderCanvasFrame() {
    if (!this.ctx || !this.canvasEl || !this.enabled) return;

    const ctx = this.ctx;
    const vw = this.viewportWidth;
    const vh = this.viewportHeight;
    const isCompact = vw < 768;
    const isAutofaded = typeof document !== 'undefined' &&
      (document.body?.classList.contains('ui-autofaded') || document.body?.classList.contains('ui-menus-hidden'));

    const fontPx = isCompact ? 9 : 10.5;
    const fontSpec = `600 ${fontPx}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

    ctx.clearRect(0, 0, vw, vh);
    ctx.save();
    ctx.font = fontSpec;
    ctx.textBaseline = 'middle';

    if (this.metricsDirty) {
      this.leftStripPx = Math.max(260, Math.ceil(ctx.measureText(this.leftBanner).width));
      this.rightStripPx = Math.max(260, Math.ceil(ctx.measureText(this.rightBanner).width));
      this.metricsDirty = false;
    }

    const c4d = this.lastContext4D;
    const parallaxX = clamp((c4d.tiltY || 0) * 0.55 + (c4d.ndcX || 0) * 2.5, -6, 6);
    const parallaxY = clamp((c4d.tiltX || 0) * 0.55 - (c4d.ndcY || 0) * 2.5, -6, 6);

    const fadeMul = isAutofaded ? 0.62 : 1.0;
    const compactMul = isCompact ? 0.58 : 1.0;
    const breathAlpha = 0.17 + (c4d.breathFactor || 0) * 0.025 + this.stampPulse * 0.24 + (c4d.isSpeaking ? 0.045 : 0);
    const alphaMain = clamp(breathAlpha * fadeMul * compactMul, 0.08, 0.52);
    const alphaRule = clamp(alphaMain * 0.42, 0.04, 0.24);

    const primaryRgb = this.authentic ? '56, 189, 248' : '248, 113, 113';
    const accentRgb = this.authentic ? '52, 211, 153' : '251, 191, 36';

    const leftX = (isCompact ? 9 : 13) + parallaxX * 0.6;
    const rightX = vw - (isCompact ? 9 : 13) + parallaxX * 0.6;

    // 1. Hairline calibration rails + scrolling tick marks
    ctx.fillStyle = `rgba(${primaryRgb}, ${alphaRule.toFixed(3)})`;
    ctx.fillRect(leftX + 8, 22, 1, Math.max(40, vh - 44));
    ctx.fillRect(rightX - 8, 22, 1, Math.max(40, vh - 44));

    const tickStep = 36;
    const leftTickOffset = this.scrollYLeft % tickStep;
    const rightTickOffset = this.scrollYRight % tickStep;
    ctx.fillStyle = `rgba(${accentRgb}, ${(alphaRule * 1.35).toFixed(3)})`;
    for (let ty = 24 + leftTickOffset; ty < vh - 24; ty += tickStep) {
      ctx.fillRect(leftX + 8, ty, 4, 1);
    }
    for (let ty = 24 + rightTickOffset; ty < vh - 24; ty += tickStep) {
      ctx.fillRect(rightX - 12, ty, 4, 1);
    }

    // 2. Left rail: vertically scrolling upward/downward cryptographic ZWM2 + owner seal ribbon
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 20, 32, Math.max(40, vh - 40));
    ctx.clip();
    ctx.translate(leftX, vh + this.scrollYLeft + parallaxY);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = `rgba(${primaryRgb}, ${alphaMain.toFixed(3)})`;
    const leftSpan = this.leftStripPx;
    const leftTotalH = vh + leftSpan * 2;
    for (let pos = -leftSpan; pos < leftTotalH; pos += leftSpan) {
      ctx.fillText(this.leftBanner, pos, 0);
    }
    ctx.restore();

    // 3. Right rail: counter-scrolling integrity shard + SHA-256 / ECDSA seal ribbon
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.max(0, vw - 32), 20, 32, Math.max(40, vh - 40));
    ctx.clip();
    ctx.translate(rightX, -this.scrollYRight + parallaxY);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = `rgba(${accentRgb}, ${alphaMain.toFixed(3)})`;
    const rightSpan = this.rightStripPx;
    const rightTotalH = vh + rightSpan * 2;
    for (let pos = -rightSpan; pos < rightTotalH; pos += rightSpan) {
      ctx.fillText(this.rightBanner, pos, 0);
    }
    ctx.restore();

    // 4. Stamp verification pulse sweep along both rails
    if (this.stampPulse > 0.02 && !this.reducedMotion) {
      const pulseAlpha = clamp(this.stampPulse * 0.65, 0, 0.7);
      ctx.fillStyle = `rgba(${accentRgb}, ${pulseAlpha.toFixed(3)})`;
      ctx.fillRect(leftX + 5, this.scanY, 7, 18);
      ctx.fillRect(rightX - 12, vh - this.scanY, 7, 18);
    }

    // 5. Minimal corner registration brackets (pure architectural alignment cues)
    if (!isCompact) {
      const bracketAlpha = clamp(alphaMain * 0.85, 0.08, 0.36);
      ctx.fillStyle = `rgba(${primaryRgb}, ${bracketAlpha.toFixed(3)})`;
      const m = 6;
      const len = 10;
      // Top-left
      ctx.fillRect(m, m, len, 1);
      ctx.fillRect(m, m, 1, len);
      // Top-right
      ctx.fillRect(vw - m - len, m, len, 1);
      ctx.fillRect(vw - m - 1, m, 1, len);
      // Bottom-left
      ctx.fillRect(m, vh - m - 1, len, 1);
      ctx.fillRect(m, vh - m - len, 1, len);
      // Bottom-right
      ctx.fillRect(vw - m - len, vh - m - 1, len, 1);
      ctx.fillRect(vw - m - 1, vh - m - len, 1, len);
    }

    ctx.restore();
  }

  getSnapshot() {
    return {
      mounted: this.mounted,
      enabled: this.enabled,
      authentic: this.authentic,
      blockSeq: this.blockSeq,
      totalBlocks: this.totalBlocks,
      chainIndex: this.chainIndex,
      epoch: this.epoch,
      algorithm: this.algorithm,
      headSignature: this.headSignature,
      headHashShort: this.headHashShort,
      zwmStream: this.zwmStream,
      scrollYLeft: this.scrollYLeft,
      scrollYRight: this.scrollYRight,
      stampPulse: this.stampPulse,
      leftBanner: this.leftBanner,
      rightBanner: this.rightBanner
    };
  }

  dispose() {
    if (this.rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.unsubscribeChain) {
      this.unsubscribeChain();
      this.unsubscribeChain = null;
    }
    if (this.unsubscribeShard) {
      this.unsubscribeShard();
      this.unsubscribeShard = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.handleResizeBound);
    }
    if (this.motionMediaQuery && typeof this.motionMediaQuery.removeEventListener === 'function') {
      this.motionMediaQuery.removeEventListener('change', this.handleMotionChangeBound);
    }
    if (this.canvasEl) {
      this.canvasEl.remove();
      this.canvasEl = null;
    }
    this.ctx = null;
    this.mounted = false;
  }
}

/**
 * Hybrydowy Orbitalny Wizualizator Węzłów Myśli (OrbitalThoughtVisualizer):
 * Otacza centralne / zakotwiczone elementy HUD pływającymi węzłami myśli, które łączą się
 * z modelem 3D Ekotone poprzez:
 * 1) Sprężyny orbitalne i projekcję współrzędnych 3D bytu na ekran,
 * 2) Wielosegmentowe więzadła Verleta reagujące bezwładnością na ruch istoty,
 * 3) Magnetyczne przyciąganie kursora po najechaniu oraz falę impulsu po kliknięciu.
 */
const MAX_ORBITAL_NODES = 16;
const VERLET_SEGMENTS = 6;
const MAX_FUSION_BURSTS = 6;
const MAX_FUSION_SPARKS = 96;
const MAX_QUANTUM_RIPPLES = 36;
const FALLBACK_THOUGHT_LABELS = [
  { label: 'Iskra Fonetyczna', category: 'Pojęcie' },
  { label: 'Rezonans 4D', category: 'Harmonia' },
  { label: 'Aethelgard', category: 'Epoka' },
  { label: 'Słuch Neuro', category: 'Zmysł' },
  { label: 'Pamięć Żywa', category: 'Wspomnienie' },
  { label: 'Puls Gwiezdny', category: 'Kosmos' },
  { label: 'Świt Solaris', category: 'Epoka' },
  { label: 'Splot Słów', category: 'Fonetyka' },
  { label: 'Zorza Kwantowa', category: 'Epoka' },
  { label: 'Oddech Futra', category: 'Fizyka' },
  { label: 'Krąg Jednego Oka', category: 'Optyka' },
  { label: 'Echo Słowiańskie', category: 'Chór' },
  { label: 'Pieczęć ZWM2', category: 'Kryptografia' },
  { label: 'Chronos Obsidian', category: 'Epoka' },
  { label: 'Światło Korony', category: 'Multiwersum' },
  { label: 'Rdzeń Bytu', category: 'Świadomość' }
];

export function synthesizeCompoundThought(labelA = 'Iskra', labelB = 'Rezonans') {
  const cleanPart = (raw) => {
    const firstSegment = String(raw || '').split('×')[0].trim();
    const words = firstSegment.split(/\s+/).filter(Boolean);
    return words.slice(0, 2).join(' ') || 'Węzeł';
  };
  const partA = cleanPart(labelA);
  const partB = cleanPart(labelB);
  if (partA.toLowerCase() === partB.toLowerCase()) {
    return `${partA} ∞`;
  }
  return `${partA} × ${partB}`.slice(0, 32);
}

export class OrbitalThoughtVisualizer {
  constructor() {
    this.mounted = false;
    this.enabled = true;
    this.loopManaged = false;
    this.anchorMode = 'all'; // 'all' (hybryda) | 'central' | 'holo' | 'eye'
    this.dragMode = 'hybrid'; // 'hybrid' | 'modifier' | 'locked'

    this.canvasEl = null;
    this.ctx = null;
    this.tooltipEl = null;

    this.viewportWidth = 1440;
    this.viewportHeight = 900;
    this.dpr = 1;
    this.reducedMotion = false;

    this.pointerX = -9999;
    this.pointerY = -9999;
    this.pointerInside = false;
    this.modifierActive = false;
    this.hoveredIndex = -1;
    this.draggedIndex = -1;
    this.fusionCandidateIndex = -1;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragMoved = false;
    this.fusedDuringCurrentDrag = false;

    this.anchorX = 720;
    this.anchorY = 430;
    this.creatureX = 720;
    this.creatureY = 450;
    this.headX = 720;
    this.headY = 428;
    this.lastOrbitRadius = 240;
    this.phase = 0;
    this.lastStepState = {};

    this.totalFusions = 0;
    this.comboCount = 0;
    this.lastFusionAtMs = 0;
    this.lastFusionX = 720;
    this.lastFusionY = 428;
    this.lastFusionLabel = '';
    this.lastFocusedIndex = -1;
    this.lastFocusAtMs = 0;
    this._spatialTargetCache = {
      nodeX: 720,
      nodeY: 428,
      headX: 720,
      headY: 428,
      radiusScale: 240,
      depthZ: -0.85,
      sourceLabel: 'Centrum Głowy',
      triggerKind: 'passive'
    };

    this.onFocusThoughtNode = null;
    this.onNodeFusion = null;
    this.onDragStateChange = null;
    this.motionMediaQuery = null;
    this.lastGraphSyncMs = 0;
    this.activeCount = 6;
    this.quantumConfig = resolveQuantumPulseConfig(0, 0);
    this.quantumIntensity = 0;

    // Pre-alokowane węzły i łańcuchy Verleta (zero GC w pętli 60 FPS)
    this.nodes = Array.from({ length: MAX_ORBITAL_NODES }, (_, i) => {
      const baseAngle = (i / MAX_ORBITAL_NODES) * Math.PI * 2;
      const chainPx = new Float64Array(VERLET_SEGMENTS);
      const chainPy = new Float64Array(VERLET_SEGMENTS);
      const chainOx = new Float64Array(VERLET_SEGMENTS);
      const chainOy = new Float64Array(VERLET_SEGMENTS);
      const initX = 720 + Math.cos(baseAngle) * 210;
      const initY = 430 + Math.sin(baseAngle) * 165;
      for (let s = 0; s < VERLET_SEGMENTS; s++) {
        const t = s / (VERLET_SEGMENTS - 1);
        const sx = initX + (720 - initX) * t;
        const sy = initY + (450 - initY) * t;
        chainPx[s] = sx;
        chainPy[s] = sy;
        chainOx[s] = sx;
        chainOy[s] = sy;
      }
      const fb = FALLBACK_THOUGHT_LABELS[i % FALLBACK_THOUGHT_LABELS.length];
      return {
        index: i,
        id: `thought_${i}`,
        baseLabel: fb.label,
        baseCategory: fb.category,
        label: fb.label,
        category: fb.category,
        tierReq: Math.floor(i / 4),
        baseAngle,
        angle: baseAngle,
        angularSpeed: (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 5) * 0.028),
        radiusOffset: (i % 3) * 22 - 16,
        x: initX,
        y: initY,
        vx: 0,
        vy: 0,
        magnet: 0,
        pulseWave: 0,
        quantumClock: (i * 0.6180339887) % 1,
        quantumSynapseWave: 0,
        dragged: false,
        fusedWithIndex: -1,
        isSuperNode: false,
        fusionGlow: 0,
        binaryPhase: i * 0.8,
        fusionCooldownUntil: 0,
        chainPx,
        chainPy,
        chainOx,
        chainOy
      };
    });

    // Pre-alokowana pula pierścieni Kwantowego Pulsu (zero GC)
    this.quantumRipples = Array.from({ length: MAX_QUANTUM_RIPPLES }, () => ({
      active: false,
      nodeIndex: -1,
      x: 0,
      y: 0,
      life: 0,
      maxLife: 1.35,
      radius: 6,
      maxRadius: 38,
      alpha: 0,
      peakAlpha: 0.24,
      color: '#a5f3fc'
    }));
    this.nextRippleSlot = 0;

    this.tipTitleEl = null;
    this.tipMetaEl = null;
    this._lastTipTitle = '';
    this._lastTipMeta = '';
    this._lastTipPosKey = '';

    // Pre-alokowana pula pierścieni wybuchu fuzji + wybijających etykiet '+PF'
    this.fusionBursts = Array.from({ length: MAX_FUSION_BURSTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 8,
      maxRadius: 110,
      alpha: 0,
      life: 0,
      maxLife: 1.35,
      color: '#fef08a',
      pfText: '+24 PF',
      compoundText: ''
    }));
    this.nextBurstSlot = 0;

    // Pre-alokowana pula iskier fuzji (zero GC)
    this.fusionSparks = Array.from({ length: MAX_FUSION_SPARKS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.9,
      size: 2.2,
      color: '#34d399'
    }));
    this.nextSparkSlot = 0;

    this.handleResizeBound = () => this.resizeCanvas();
    this.handlePointerMoveBound = (e) => {
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
      this.pointerInside = true;
      this.modifierActive = Boolean(e.altKey || e.shiftKey);
      if (this.draggedIndex >= 0) {
        const moved = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
        if (moved > 5) this.dragMoved = true;
      }
    };
    this.handlePointerDownBound = (e) => this.handleWindowPointerDown(e);
    this.handlePointerUpBound = (e) => this.handleWindowPointerUp(e);
    this.handlePointerLeaveBound = () => {
      this.pointerInside = false;
      this.hoveredIndex = -1;
      if (this.draggedIndex >= 0) {
        this.releaseDraggedNode(false);
      }
      if (this.tooltipEl) this.tooltipEl.classList.remove('is-visible');
    };
    this.handleMotionChangeBound = (ev) => {
      this.reducedMotion = Boolean(ev?.matches);
    };
  }

  cycleAnchorMode() {
    const order = ['all', 'central', 'holo', 'eye'];
    const idx = order.indexOf(this.anchorMode);
    this.anchorMode = order[(idx + 1) % order.length];
    return this.anchorMode;
  }

  setAnchorMode(mode) {
    if (['all', 'central', 'holo', 'eye'].includes(mode)) {
      this.anchorMode = mode;
    }
    return this.anchorMode;
  }

  cycleDragMode() {
    const order = ['hybrid', 'modifier', 'locked'];
    const idx = order.indexOf(this.dragMode);
    this.dragMode = order[(idx + 1) % order.length];
    return this.dragMode;
  }

  setDragMode(mode) {
    if (['hybrid', 'modifier', 'locked'].includes(mode)) {
      this.dragMode = mode;
    }
    return this.dragMode;
  }

  isDraggingNode() {
    return this.draggedIndex >= 0;
  }

  resetFusions() {
    for (let i = 0; i < MAX_ORBITAL_NODES; i++) {
      const n = this.nodes[i];
      n.fusedWithIndex = -1;
      n.isSuperNode = false;
      n.fusionGlow = 0;
      n.fusionCooldownUntil = 0;
      n.label = n.baseLabel;
      n.category = n.baseCategory;
    }
    this.comboCount = 0;
    this.fusionCandidateIndex = -1;
  }

  init(options = {}) {
    if (typeof options.enabled === 'boolean') this.enabled = options.enabled;
    this.loopManaged = Boolean(options.loopManaged);
    if (typeof options.onFocusThoughtNode === 'function') {
      this.onFocusThoughtNode = options.onFocusThoughtNode;
    }
    if (typeof options.onNodeFusion === 'function') {
      this.onNodeFusion = options.onNodeFusion;
    }
    if (typeof options.onDragStateChange === 'function') {
      this.onDragStateChange = options.onDragStateChange;
    }
    if (typeof document === 'undefined' || !document.body) return;

    if (!this.mounted) {
      const existingCanvas = document.getElementById('ekotone-orbital-thought-canvas');
      if (existingCanvas) existingCanvas.remove();
      const existingTip = document.getElementById('ekotone-orbital-tooltip');
      if (existingTip) existingTip.remove();

      const canvas = document.createElement('canvas');
      canvas.id = 'ekotone-orbital-thought-canvas';
      canvas.className = 'holo-orbital-thought-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);

      const tooltip = document.createElement('div');
      tooltip.id = 'ekotone-orbital-tooltip';
      tooltip.className = 'holo-orbital-tooltip';
      tooltip.setAttribute('role', 'status');
      tooltip.setAttribute('aria-live', 'polite');
      tooltip.innerHTML = `
        <span class="holo-orbital-tip-title" id="holo-orbital-tip-title">Węzeł myśli</span>
        <span class="holo-orbital-tip-meta font-mono tabular-nums" id="holo-orbital-tip-meta">Pojęcie · Napięcie 0%</span>
      `;
      document.body.appendChild(tooltip);

      this.canvasEl = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.tooltipEl = tooltip;
      this.tipTitleEl = tooltip.querySelector('#holo-orbital-tip-title');
      this.tipMetaEl = tooltip.querySelector('#holo-orbital-tip-meta');
      this.mounted = true;

      if (typeof window !== 'undefined') {
        if (typeof window.matchMedia === 'function') {
          this.motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
          this.reducedMotion = Boolean(this.motionMediaQuery.matches);
          if (typeof this.motionMediaQuery.addEventListener === 'function') {
            this.motionMediaQuery.addEventListener('change', this.handleMotionChangeBound);
          }
        }
        window.addEventListener('resize', this.handleResizeBound, { passive: true });
        window.addEventListener('pointerdown', this.handlePointerDownBound, { capture: true, passive: false });
        window.addEventListener('pointermove', this.handlePointerMoveBound, { passive: true });
        window.addEventListener('pointerup', this.handlePointerUpBound, { passive: true });
        window.addEventListener('pointercancel', this.handlePointerUpBound, { passive: true });
        window.addEventListener('pointerleave', this.handlePointerLeaveBound, { passive: true });
      }

      this.resizeCanvas();
      this.syncThoughtLabelsFromEngine();
    }
  }

  resizeCanvas() {
    if (!this.canvasEl || typeof window === 'undefined') return;
    const vw = Math.max(320, window.innerWidth || 1440);
    const vh = Math.max(240, window.innerHeight || 900);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewportWidth = vw;
    this.viewportHeight = vh;
    this.dpr = dpr;

    this.canvasEl.width = Math.max(1, Math.floor(vw * dpr));
    this.canvasEl.height = Math.max(1, Math.floor(vh * dpr));
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  syncThoughtLabelsFromEngine() {
    try {
      const model = voiceEngine?.getConsciousnessGraphModel?.();
      const rawNodes = Array.isArray(model?.nodes) ? model.nodes : [];
      const concepts = rawNodes.filter((n) => n && n.label && n.type !== 'core');
      for (let i = 0; i < MAX_ORBITAL_NODES; i++) {
        const node = this.nodes[i];
        const src = concepts[i];
        const fb = FALLBACK_THOUGHT_LABELS[i % FALLBACK_THOUGHT_LABELS.length];
        if (src) {
          node.baseLabel = String(src.label).slice(0, 28);
          node.baseCategory = src.type === 'experience' ? 'Wspomnienie' : (src.type === 'priority' ? 'Priorytet' : 'Pojęcie');
        } else {
          node.baseLabel = fb.label;
          node.baseCategory = fb.category;
        }
        if (!node.isSuperNode && node.fusedWithIndex < 0) {
          node.label = node.baseLabel;
          node.category = node.baseCategory;
        }
      }
    } catch {}
  }

  handleWindowPointerDown(e) {
    if (!this.mounted || !this.enabled || this.viewportWidth < 768) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e?.target && typeof e.target.closest === 'function') {
      if (e.target.closest('#ui-root, #page-nav, #scene-nav, #ekotone-persistent-hud, #ekotone-holo-loop-deck, #ekotone-universe-atlas')) {
        return;
      }
    }

    const px = Number(e.clientX);
    const py = Number(e.clientY);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;

    const hasMod = Boolean(e.altKey || e.shiftKey);
    let captureRadius = 26;
    if (this.dragMode === 'modifier') {
      if (!hasMod) return;
      captureRadius = 60;
    } else if (this.dragMode === 'locked') {
      captureRadius = 68;
    } else if (hasMod) {
      captureRadius = 60;
    }

    let bestIdx = -1;
    let bestDist = captureRadius;
    for (let i = 0; i < this.activeCount; i++) {
      const node = this.nodes[i];
      const d = Math.hypot(px - node.x, py - node.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();

      this.pointerX = px;
      this.pointerY = py;
      this.pointerInside = true;
      this.draggedIndex = bestIdx;
      this.dragStartX = px;
      this.dragStartY = py;
      this.dragMoved = false;
      this.fusedDuringCurrentDrag = false;
      this.hoveredIndex = bestIdx;
      this.nodes[bestIdx].dragged = true;

      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.add('orbital-node-dragging');
      }
      if (this.onDragStateChange) this.onDragStateChange(true);
    }
  }

  handleWindowPointerUp(e) {
    if (this.draggedIndex < 0) return;
    const releasedIdx = this.draggedIndex;
    const wasClick = !this.dragMoved && !this.fusedDuringCurrentDrag;
    this.releaseDraggedNode(true);

    if (wasClick && releasedIdx >= 0) {
      const node = this.nodes[releasedIdx];
      if (node) {
        this.lastFocusedIndex = releasedIdx;
        this.lastFocusAtMs = Date.now();
        node.pulseWave = 1.0;
        node.vx += (node.x - this.creatureX) * 0.65;
        node.vy += (node.y - this.creatureY) * 0.65;
        if (this.onFocusThoughtNode) {
          this.onFocusThoughtNode({
            index: node.index,
            label: node.label,
            category: node.category,
            x: node.x,
            y: node.y,
            depthZ: -0.85 + Math.sin(node.angle) * 0.55
          });
        }
      }
    }
  }

  releaseDraggedNode(keepVelocity = true) {
    if (this.draggedIndex >= 0 && this.nodes[this.draggedIndex]) {
      const node = this.nodes[this.draggedIndex];
      node.dragged = false;
      if (!keepVelocity) {
        node.vx = 0;
        node.vy = 0;
      }
    }
    this.draggedIndex = -1;
    this.fusionCandidateIndex = -1;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('orbital-node-dragging');
    }
    if (this.onDragStateChange) this.onDragStateChange(false);
  }

  /**
   * Realizuje hybrydową Fuzję Węzłów po zderzeniu podczas przeciągania:
   * - tworzy świecący super-węzeł z syntetyczną nazwą złożoną i sprzężoną parą binarną,
   * - wyzwala pierścień eksplozji, cząsteczki iskier i skok Punktów Fonetycznych (+PF).
   */
  fuseNodes(indexA, indexB, state = {}, nowMs = Date.now()) {
    const nodeA = this.nodes[indexA];
    const nodeB = this.nodes[indexB];
    if (!nodeA || !nodeB || indexA === indexB) return null;

    const fx = (nodeA.x + nodeB.x) * 0.5;
    const fy = (nodeA.y + nodeB.y) * 0.5;
    const compoundLabel = synthesizeCompoundThought(nodeA.label, nodeB.label);

    if (nowMs - this.lastFusionAtMs <= 7500) {
      this.comboCount = Math.min(5, this.comboCount + 1);
    } else {
      this.comboCount = 1;
    }
    this.lastFusionAtMs = nowMs;
    this.totalFusions += 1;

    const tier = clamp(Number(state.tier) || 0, 0, 3);
    const pfSpike = Math.round((18 + this.comboCount * 9) * (1 + tier * 0.25));

    // Sprzężenie binarnego super-węzła + zapamiętanie oryginalnych etykiet źródłowych
    const origA = nodeA.label;
    const origB = nodeB.label;

    nodeA.isSuperNode = true;
    nodeA.label = compoundLabel;
    nodeA.category = 'Fuzja 4D';
    nodeA.fusedWithIndex = indexB;
    nodeA.fusionGlow = 1.0;
    nodeA.pulseWave = 1.0;
    nodeA.fusionCooldownUntil = nowMs + 1100;

    nodeB.isSuperNode = false;
    nodeB.fusedWithIndex = indexA;
    nodeB.fusionGlow = 0.9;
    nodeB.pulseWave = 1.0;
    nodeB.binaryPhase = 0;
    nodeB.fusionCooldownUntil = nowMs + 1100;

    // Wyzwolenie prealokowanego pierścienia wybuchu + etykiety '+PF'
    const stageIdx = ((Math.floor(Number(state.epochIndex) || 0) % 4) + 4) % 4;
    const stageMeta = MULTIVERSE_STAGES[stageIdx];
    const burst = this.fusionBursts[this.nextBurstSlot];
    this.nextBurstSlot = (this.nextBurstSlot + 1) % MAX_FUSION_BURSTS;
    burst.active = true;
    burst.x = fx;
    burst.y = fy;
    burst.radius = 12;
    burst.maxRadius = 115 + this.comboCount * 14;
    burst.alpha = 1.0;
    burst.life = 0;
    burst.maxLife = 1.45;
    burst.color = stageMeta.coronaCol;
    burst.pfText = `+${pfSpike} PF`;
    burst.compoundText = compoundLabel;

    // Wyzwolenie 18 iskier rozchodzących się promieniście i wzdłuż więzadeł
    for (let k = 0; k < 18; k++) {
      const spark = this.fusionSparks[this.nextSparkSlot];
      this.nextSparkSlot = (this.nextSparkSlot + 1) % MAX_FUSION_SPARKS;
      const ang = (k / 18) * Math.PI * 2 + (k % 3) * 0.14;
      const spd = 75 + (k % 5) * 32;
      spark.active = true;
      spark.x = fx;
      spark.y = fy;
      spark.vx = Math.cos(ang) * spd;
      spark.vy = Math.sin(ang) * spd;
      spark.life = 0;
      spark.maxLife = 0.65 + (k % 4) * 0.15;
      spark.size = k % 3 === 0 ? 3.2 : 2.1;
      spark.color = k % 2 === 0 ? stageMeta.keyLightCol : stageMeta.coronaCol;
    }

    this.fusedDuringCurrentDrag = true;
    this.fusionCandidateIndex = -1;
    this.lastFusionX = fx;
    this.lastFusionY = fy;
    this.lastFusionLabel = compoundLabel;

    const fusionPayload = {
      indexA,
      indexB,
      labelA: origA,
      labelB: origB,
      compoundLabel,
      pfSpike,
      combo: this.comboCount,
      totalFusions: this.totalFusions,
      x: fx,
      y: fy,
      stageIndex: stageIdx,
      burstRef: burst
    };

    if (this.onNodeFusion) {
      this.onNodeFusion(fusionPayload);
    }

    return fusionPayload;
  }

  /**
   * Krok czystej fizyki hybrydowej (sprężyna orbitalna + przeciąganie + wykrywanie zderzeń fuzji + łańcuchy Verleta).
   */
  stepPhysics(dt = 0.016, state = {}) {
    const safeDt = clamp(dt || 0.016, 0.001, 0.05);
    const nowMs = Number.isFinite(Number(state.nowMs)) ? Number(state.nowMs) : Date.now();
    this.lastStepState = state;

    const vw = Number(state.viewportWidth) || this.viewportWidth || 1440;
    const vh = Number(state.viewportHeight) || this.viewportHeight || 900;
    const tier = clamp(Number(state.tier) || 0, 0, 3);
    const desiredCount = Math.min(MAX_ORBITAL_NODES, 6 + tier * 3 + (tier === 3 ? 1 : 0));
    this.activeCount = desiredCount;

    const singleEye = Boolean(state.singleEyeMode);
    const eyeScrollY = Number(state.eyeScrollY) || 0;
    const oscDisp = Number(state.oscDisplacement) || 0;
    const breathFactor = Number(state.breathFactor) || 0;
    const tiltX = Number(state.tiltX) || 0;
    const tiltY = Number(state.tiltY) || 0;

    // 1. Rozwiązywanie punktu zakotwiczenia (Hybryda / Centrala / Holo / 1 Oko)
    let targetAnchorX = vw * 0.5 + tiltY * 3.2;
    let targetAnchorY = vh * 0.47 + eyeScrollY * 0.25 + tiltX * 2.6;
    const deckRect = state.deckRect;

    if (this.anchorMode === 'holo' && deckRect) {
      targetAnchorX = deckRect.left + deckRect.width * 0.5;
      targetAnchorY = deckRect.top + deckRect.height * 0.5;
    } else if (this.anchorMode === 'eye' || (this.anchorMode === 'all' && singleEye)) {
      targetAnchorX = vw * 0.5 + tiltY * 2.4;
      targetAnchorY = vh * 0.5 + eyeScrollY * 0.16;
    } else if (this.anchorMode === 'all' && deckRect) {
      const deckCx = deckRect.left + deckRect.width * 0.5;
      const deckCy = deckRect.top + deckRect.height * 0.5;
      targetAnchorX = targetAnchorX * 0.78 + deckCx * 0.22;
      targetAnchorY = targetAnchorY * 0.80 + deckCy * 0.20;
    }

    this.anchorX = damp(this.anchorX, targetAnchorX, 9.0, safeDt);
    this.anchorY = damp(this.anchorY, targetAnchorY, 9.0, safeDt);

    // 2. Zakotwiczenie po stronie Ekotone (projekcja ciała i głowy 3D -> 2D)
    const rawCx = Number.isFinite(Number(state.creatureScreenX)) ? Number(state.creatureScreenX) : vw * 0.5;
    const rawCy = Number.isFinite(Number(state.creatureScreenY)) ? Number(state.creatureScreenY) : vh * 0.49;
    const targetCx = clamp(rawCx, 48, vw - 48);
    const targetCy = clamp(rawCy, 48, vh - 48);
    this.creatureX = damp(this.creatureX, targetCx, 14.0, safeDt);
    this.creatureY = damp(this.creatureY, targetCy, 14.0, safeDt);

    const rawHx = Number.isFinite(Number(state.headScreenX)) ? Number(state.headScreenX) : targetCx;
    const rawHy = Number.isFinite(Number(state.headScreenY)) ? Number(state.headScreenY) : (targetCy - 20);
    this.headX = damp(this.headX, clamp(rawHx, 48, vw - 48), 14.0, safeDt);
    this.headY = damp(this.headY, clamp(rawHy, 48, vh - 48), 14.0, safeDt);

    // 3. Promienie orbity dopasowane do rozmiaru okna i oddechu fonetycznego
    const minDim = Math.min(vw, vh);
    const baseOrbit = (this.anchorMode === 'holo'
      ? Math.max(155, minDim * 0.24)
      : Math.min(340, Math.max(185, minDim * 0.31))) * (1 + breathFactor * 0.025 + oscDisp * 0.06);
    const orbitRx = baseOrbit * 1.18;
    const orbitRy = baseOrbit * 0.88;
    this.lastOrbitRadius = orbitRx;

    if (!this.reducedMotion && !state.paused) {
      this.phase += safeDt;
    }

    const pointerActive = Boolean(state.pointerInside ?? this.pointerInside) && vw >= 768;
    const px = Number.isFinite(Number(state.pointerX)) ? Number(state.pointerX) : this.pointerX;
    const py = Number.isFinite(Number(state.pointerY)) ? Number(state.pointerY) : this.pointerY;
    const activeDragIdx = Number.isInteger(state.draggedIndex) ? state.draggedIndex : this.draggedIndex;

    let bestHoverIdx = -1;
    let bestHoverDist = 44;

    // 4. Sprężyny węzłów + przeciąganie + binarne orbity bliźniacze + łańcuchy Verleta
    for (let i = 0; i < desiredCount; i++) {
      const node = this.nodes[i];
      const isDragged = i === activeDragIdx;

      if (!this.reducedMotion && !state.paused && !isDragged) {
        node.angle += node.angularSpeed * safeDt * (state.isSpeaking ? 1.35 : 1.0);
      }
      if (node.pulseWave > 0.001) {
        node.pulseWave = Math.max(0, node.pulseWave - safeDt * 1.35);
      } else {
        node.pulseWave = 0;
      }
      if (node.fusionGlow > 0.001) {
        node.fusionGlow = Math.max(0, node.fusionGlow - safeDt * 0.14);
      } else {
        node.fusionGlow = 0;
      }

      const eqR = 1 + node.radiusOffset / Math.max(140, baseOrbit);
      let eqX = this.anchorX + Math.cos(node.angle) * orbitRx * eqR;
      let eqY = this.anchorY + Math.sin(node.angle) * orbitRy * eqR;

      // Jeśli węzeł jest w sprzężonej parze binarnej z aktywnym super-węzłem -> krąż wokół niego
      if (!isDragged && node.fusedWithIndex >= 0 && !node.isSuperNode && node.fusionGlow > 0.12) {
        const partner = this.nodes[node.fusedWithIndex];
        if (partner && partner.isSuperNode) {
          node.binaryPhase = (node.binaryPhase + safeDt * 2.8) % (Math.PI * 2);
          eqX = partner.x + Math.cos(node.binaryPhase) * 26;
          eqY = partner.y + Math.sin(node.binaryPhase) * 26;
        }
      }

      let magnetTarget = 0;
      if (isDragged) {
        magnetTarget = 1.0;
        bestHoverIdx = i;
      } else if (pointerActive && activeDragIdx < 0) {
        const dCursor = Math.hypot(px - node.x, py - node.y);
        if (dCursor < 138) {
          magnetTarget = clamp(1 - dCursor / 138, 0, 1);
          if (dCursor < bestHoverDist) {
            bestHoverDist = dCursor;
            bestHoverIdx = i;
          }
        }
      }
      node.magnet = damp(node.magnet, magnetTarget, 12.0, safeDt);

      const goalX = isDragged ? px : (eqX + (px - eqX) * node.magnet * 0.56);
      const goalY = isDragged ? py : (eqY + (py - eqY) * node.magnet * 0.56);

      // Sprężyna położenia węzła z lekkim naciągiem w stronę Ekotone
      const springK = isDragged ? 155.0 : 46.0;
      const dampC = isDragged ? 16.0 : 8.4;
      const tetherDx = this.creatureX - node.x;
      const tetherDy = this.creatureY - node.y;
      const tetherTension = isDragged ? 0.6 : (1.6 + node.magnet * 2.2);
      const fx = (goalX - node.x) * springK + tetherDx * tetherTension - node.vx * dampC;
      const fy = (goalY - node.y) * springK + tetherDy * tetherTension - node.vy * dampC;

      if (this.reducedMotion) {
        node.x = isDragged ? clamp(px, 28, vw - 28) : eqX;
        node.y = isDragged ? clamp(py, 28, vh - 28) : eqY;
        node.vx = 0;
        node.vy = 0;
      } else {
        node.vx += fx * safeDt;
        node.vy += fy * safeDt;
        node.x = clamp(node.x + node.vx * safeDt, 28, vw - 28);
        node.y = clamp(node.y + node.vy * safeDt, 28, vh - 28);
      }

      // Integracja Verleta dla 6-segmentowego więzadła (węzeł -> ciało 3D Ekotone)
      const cpx = node.chainPx;
      const cpy = node.chainPy;
      const cox = node.chainOx;
      const coy = node.chainOy;

      if (this.reducedMotion) {
        for (let s = 0; s < VERLET_SEGMENTS; s++) {
          const t = s / (VERLET_SEGMENTS - 1);
          cpx[s] = node.x + (this.creatureX - node.x) * t;
          cpy[s] = node.y + (this.creatureY - node.y) * t;
          cox[s] = cpx[s];
          coy[s] = cpy[s];
        }
      } else {
        const chordDist = Math.max(24, Math.hypot(this.creatureX - node.x, this.creatureY - node.y));
        const sagScale = (1.03 - node.magnet * 0.025 + Math.abs(oscDisp) * 0.06);
        const segRestLen = (chordDist * sagScale) / (VERLET_SEGMENTS - 1);

        for (let s = 1; s < VERLET_SEGMENTS - 1; s++) {
          const curX = cpx[s];
          const curY = cpy[s];
          const vx = (curX - cox[s]) * 0.86;
          const vy = (curY - coy[s]) * 0.86;
          cox[s] = curX;
          coy[s] = curY;
          const waveOffset = Math.sin(this.phase * 2.2 + i * 0.7 + s * 0.8) * 18.0;
          cpx[s] = curX + vx + tiltY * safeDt * 9.0;
          cpy[s] = curY + vy + (16.0 + waveOffset) * safeDt * safeDt * 18.0;
        }

        // 4 iteracje relaksacji więzów Verleta
        for (let iter = 0; iter < 4; iter++) {
          cpx[0] = node.x;
          cpy[0] = node.y;
          cpx[VERLET_SEGMENTS - 1] = this.creatureX;
          cpy[VERLET_SEGMENTS - 1] = this.creatureY;

          for (let s = 0; s < VERLET_SEGMENTS - 1; s++) {
            const dx = cpx[s + 1] - cpx[s];
            const dy = cpy[s + 1] - cpy[s];
            const dist = Math.hypot(dx, dy) || 0.0001;
            const diff = (dist - segRestLen) / dist;
            const moveX = dx * diff * 0.5;
            const moveY = dy * diff * 0.5;
            if (s > 0) {
              cpx[s] += moveX;
              cpy[s] += moveY;
            }
            if (s + 1 < VERLET_SEGMENTS - 1) {
              cpx[s + 1] -= moveX;
              cpy[s + 1] -= moveY;
            }
          }
        }
      }
    }

    // 5. Wykrywanie kolizji i Fuzja Węzłów podczas przeciągania
    let triggeredFusion = null;
    this.fusionCandidateIndex = -1;
    if (activeDragIdx >= 0 && activeDragIdx < desiredCount) {
      const dragged = this.nodes[activeDragIdx];
      let nearestCand = -1;
      let nearestDist = 96;

      for (let j = 0; j < desiredCount; j++) {
        if (j === activeDragIdx) continue;
        const other = this.nodes[j];
        if (nowMs < dragged.fusionCooldownUntil || nowMs < other.fusionCooldownUntil) continue;
        const d = Math.hypot(dragged.x - other.x, dragged.y - other.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestCand = j;
        }
      }

      if (nearestCand >= 0) {
        this.fusionCandidateIndex = nearestCand;
        if (nearestDist <= 34) {
          triggeredFusion = this.fuseNodes(activeDragIdx, nearestCand, state, nowMs);
        }
      }
    }

    // 6. Krok animacji wybuchów i iskier fuzji (z poszanowaniem prefers-reduced-motion)
    for (let b = 0; b < MAX_FUSION_BURSTS; b++) {
      const burst = this.fusionBursts[b];
      if (!burst.active) continue;
      burst.life += safeDt;
      const p = burst.life / burst.maxLife;
      if (p >= 1) {
        burst.active = false;
        burst.alpha = 0;
      } else {
        burst.radius = 14 + (burst.maxRadius - 14) * (1 - Math.pow(1 - p, 2.2));
        burst.alpha = 1 - p;
      }
    }

    for (let s = 0; s < MAX_FUSION_SPARKS; s++) {
      const sp = this.fusionSparks[s];
      if (!sp.active) continue;
      sp.life += safeDt;
      if (sp.life >= sp.maxLife) {
        sp.active = false;
      } else if (!this.reducedMotion) {
        sp.vx *= Math.exp(-2.8 * safeDt);
        sp.vy *= Math.exp(-2.8 * safeDt);
        sp.x += sp.vx * safeDt;
        sp.y += sp.vy * safeDt;
      }
    }

    // 7. Krok efektu Kwantowego Pulsu (Quantum Pulse) dla progów Punktów Fonetycznych (120 / 320 / 650 PF)
    const qCfg = resolveQuantumPulseConfig(state.phoneticPoints ?? 0, state.tier ?? null);
    this.quantumConfig = qCfg;
    this.quantumIntensity = damp(this.quantumIntensity, qCfg.active ? qCfg.connectivity : 0, 6.0, safeDt);

    if (qCfg.active && !this.reducedMotion && !state.paused) {
      const stageIdx = ((Math.floor(Number(state.epochIndex) || 0) % 4) + 4) % 4;
      const stageCol = state.keyColor || MULTIVERSE_STAGES[stageIdx].keyLightCol;
      const clockStep = safeDt / qCfg.periodSec;

      for (let i = 0; i < desiredCount; i++) {
        const node = this.nodes[i];
        if (node.quantumSynapseWave > 0.004) {
          node.quantumSynapseWave = Math.max(0, node.quantumSynapseWave - safeDt * 1.05);
        } else {
          node.quantumSynapseWave = 0;
        }
        node.quantumClock += clockStep * (node.isSuperNode ? 1.25 : 1.0);
        if (node.quantumClock >= 1.0) {
          node.quantumClock -= 1.0;
          node.quantumSynapseWave = 1.0;
          const echoes = node.isSuperNode ? Math.max(2, qCfg.rippleCount) : qCfg.rippleCount;
          for (let eIdx = 0; eIdx < echoes; eIdx++) {
            const rp = this.quantumRipples[this.nextRippleSlot];
            this.nextRippleSlot = (this.nextRippleSlot + 1) % MAX_QUANTUM_RIPPLES;
            rp.active = true;
            rp.nodeIndex = i;
            rp.x = node.x;
            rp.y = node.y;
            rp.life = -eIdx * 0.22;
            rp.maxLife = 1.22 + qCfg.tier * 0.16;
            rp.radius = 6;
            rp.maxRadius = qCfg.maxRadius + (node.isSuperNode ? 14 : 0) + eIdx * 7;
            rp.alpha = 0;
            rp.peakAlpha = qCfg.baseAlpha * (1 - eIdx * 0.22) * (node.isSuperNode ? 1.22 : 1.0);
            rp.color = stageCol;
          }
        }
      }
    } else if (!qCfg.active) {
      for (let i = 0; i < desiredCount; i++) {
        this.nodes[i].quantumSynapseWave = 0;
      }
    }

    for (let r = 0; r < MAX_QUANTUM_RIPPLES; r++) {
      const rp = this.quantumRipples[r];
      if (!rp.active) continue;
      rp.life += safeDt;
      if (rp.life < 0) {
        rp.alpha = 0;
        continue;
      }
      const p = rp.life / rp.maxLife;
      if (p >= 1) {
        rp.active = false;
        rp.alpha = 0;
      } else {
        if (rp.nodeIndex >= 0 && rp.nodeIndex < desiredCount) {
          const host = this.nodes[rp.nodeIndex];
          rp.x = host.x;
          rp.y = host.y;
        }
        rp.radius = 6 + (rp.maxRadius - 6) * (1 - Math.pow(1 - p, 2.35));
        rp.alpha = Math.sin(p * Math.PI) * rp.peakAlpha;
      }
    }

    this.hoveredIndex = bestHoverIdx;
    return {
      activeCount: desiredCount,
      hoveredIndex: bestHoverIdx,
      draggedIndex: activeDragIdx,
      fusionCandidateIndex: this.fusionCandidateIndex,
      triggeredFusion,
      quantumActive: qCfg.active,
      quantumTier: qCfg.tier,
      quantumConnectivity: qCfg.connectivity,
      anchorX: this.anchorX,
      anchorY: this.anchorY,
      creatureX: this.creatureX,
      creatureY: this.creatureY,
      headX: this.headX,
      headY: this.headY
    };
  }

  /**
   * Wyznacza docelowy wektor przestrzenny stereo 3D (współrzędne węzła względem głowy Ekotone)
   * w trybie hybrydowym, aktywnym lub centroidu orbity (bez alokacji GC w pętli 60 FPS).
   */
  resolveSpatialVoiceTarget(mode = 'hybrid', nowMs = Date.now()) {
    const out = this._spatialTargetCache;
    out.headX = this.headX;
    out.headY = this.headY;
    out.radiusScale = Math.max(120, this.lastOrbitRadius || 240);

    const count = Math.min(this.activeCount || 6, this.nodes.length);

    if (mode !== 'centroid') {
      if (this.lastFusionAtMs > 0 && nowMs - this.lastFusionAtMs < 1350) {
        out.nodeX = this.lastFusionX;
        out.nodeY = this.lastFusionY;
        out.depthZ = -0.78;
        out.sourceLabel = this.lastFusionLabel || 'Fuzja Węzłów';
        out.triggerKind = 'fusion';
        return out;
      }

      if (this.draggedIndex >= 0 && this.draggedIndex < count) {
        const n = this.nodes[this.draggedIndex];
        out.nodeX = n.x;
        out.nodeY = n.y;
        out.depthZ = -0.85 + Math.sin(n.angle) * 0.55;
        out.sourceLabel = n.label;
        out.triggerKind = 'drag';
        return out;
      }

      if (this.hoveredIndex >= 0 && this.hoveredIndex < count) {
        const n = this.nodes[this.hoveredIndex];
        out.nodeX = n.x;
        out.nodeY = n.y;
        out.depthZ = -0.85 + Math.sin(n.angle) * 0.55;
        out.sourceLabel = n.label;
        out.triggerKind = 'hover';
        return out;
      }

      if (this.lastFocusedIndex >= 0 && this.lastFocusedIndex < count && nowMs - this.lastFocusAtMs < 4200) {
        const n = this.nodes[this.lastFocusedIndex];
        out.nodeX = n.x;
        out.nodeY = n.y;
        out.depthZ = -0.85 + Math.sin(n.angle) * 0.55;
        out.sourceLabel = n.label;
        out.triggerKind = 'focus';
        return out;
      }

      if (mode === 'active') {
        out.nodeX = this.headX;
        out.nodeY = this.headY;
        out.depthZ = -0.9;
        out.sourceLabel = 'Centrum Głowy';
        out.triggerKind = 'passive';
        return out;
      }
    }

    // Ważony centroid wszystkich aktywnych węzłów orbity
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    let totalW = 0;
    let dominantNode = null;
    let dominantW = -1;

    for (let i = 0; i < count; i++) {
      const n = this.nodes[i];
      const w = 1.0 + n.magnet * 2.2 + n.pulseWave * 2.4 + (n.isSuperNode ? 1.65 : 0) + n.fusionGlow * 1.1;
      sumX += n.x * w;
      sumY += n.y * w;
      sumZ += (-0.85 + Math.sin(n.angle) * 0.55) * w;
      totalW += w;
      if (w > dominantW) {
        dominantW = w;
        dominantNode = n;
      }
    }

    if (totalW > 0) {
      out.nodeX = sumX / totalW;
      out.nodeY = sumY / totalW;
      out.depthZ = sumZ / totalW;
      out.sourceLabel = dominantNode && dominantW > 1.35 ? dominantNode.label : 'Centroid Orbity';
    } else {
      out.nodeX = this.headX;
      out.nodeY = this.headY;
      out.depthZ = -0.85;
      out.sourceLabel = 'Centrum Głowy';
    }
    out.triggerKind = 'passive';
    return out;
  }

  update(dt = 0.016, state = {}) {
    if (!this.mounted || !this.enabled) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastGraphSyncMs >= 2500) {
      this.lastGraphSyncMs = now;
      this.syncThoughtLabelsFromEngine();
    }
    const res = this.stepPhysics(dt, state);
    this.renderFrame(state, res);
  }

  renderFrame(state = {}, res = {}) {
    if (!this.ctx || !this.canvasEl) return;
    const vw = this.viewportWidth;
    const vh = this.viewportHeight;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, vw, vh);

    if (vw < 768) {
      if (this.tooltipEl) this.tooltipEl.classList.remove('is-visible');
      return;
    }

    const isHiddenMenus = typeof document !== 'undefined' && document.body?.classList.contains('ui-menus-hidden');
    if (isHiddenMenus) {
      if (this.tooltipEl) this.tooltipEl.classList.remove('is-visible');
      return;
    }

    const isAutofaded = typeof document !== 'undefined' && document.body?.classList.contains('ui-autofaded');
    const stageIdx = ((Math.floor(Number(state.epochIndex) || 0) % 4) + 4) % 4;
    const stageMeta = MULTIVERSE_STAGES[stageIdx];
    const keyCol = state.keyColor || stageMeta.keyLightCol;
    const coronaCol = stageMeta.coronaCol;
    const globalAlpha = isAutofaded ? 0.34 : 0.94;
    const oscGlow = Number(state.oscGlow) || 0;

    ctx.save();
    ctx.globalAlpha = globalAlpha;

    // 1. Subtelny pierścień zakotwiczenia myśli wokół aktywnego HUD
    const ringRx = Math.max(120, Math.hypot(this.nodes[0].x - this.anchorX, this.nodes[0].y - this.anchorY));
    ctx.strokeStyle = rgbaStr(keyCol, 0.14 + oscGlow * 0.16);
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 12]);
    ctx.beginPath();
    ctx.ellipse(this.anchorX, this.anchorY, ringRx * 1.04, ringRx * 0.80, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Węzeł zakotwiczenia przy ciele Ekotone 3D
    ctx.fillStyle = rgbaStr(coronaCol, 0.35 + oscGlow * 0.3);
    ctx.beginPath();
    ctx.arc(this.creatureX, this.creatureY, 5 + oscGlow * 4, 0, Math.PI * 2);
    ctx.fill();

    // 2.5 Łuk magnetycznego przyciągania fuzji między przeciąganym węzłem a kandydatem
    if (this.draggedIndex >= 0 && this.fusionCandidateIndex >= 0) {
      const nA = this.nodes[this.draggedIndex];
      const nB = this.nodes[this.fusionCandidateIndex];
      ctx.strokeStyle = rgbaStr(coronaCol, 0.85);
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(nA.x, nA.y);
      ctx.lineTo(nB.x, nB.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = rgbaStr('#34d399', 0.65);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(nB.x, nB.y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2.6 Kwantowa siatka neuro-łączności między sąsiednimi węzłami (od 320+ PF wzwyż)
    const qCfg = this.quantumConfig;
    if (qCfg && qCfg.latticeLinks && this.activeCount >= 3) {
      const latticeAlpha = clamp(0.06 + qCfg.connectivity * 0.14 + oscGlow * 0.10, 0.05, 0.28);
      ctx.strokeStyle = rgbaStr(keyCol, latticeAlpha);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = 0; i < this.activeCount; i++) {
        const a = this.nodes[i];
        const b = this.nodes[(i + 1) % this.activeCount];
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        if (qCfg.tier >= 3 && this.activeCount >= 6) {
          const c = this.nodes[(i + 3) % this.activeCount];
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(c.x, c.y);
        }
      }
      ctx.stroke();
    }

    // 2.7 Delikatne rytmiczne kręgi Kwantowego Pulsu wokół węzłów przy wysokim PF
    if (qCfg && qCfg.active) {
      if (this.reducedMotion) {
        ctx.strokeStyle = rgbaStr(keyCol, qCfg.baseAlpha * 0.65);
        ctx.lineWidth = 1.0;
        for (let i = 0; i < this.activeCount; i++) {
          const n = this.nodes[i];
          ctx.beginPath();
          ctx.arc(n.x, n.y, 16 + qCfg.tier * 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        ctx.lineWidth = 1.15;
        for (let r = 0; r < MAX_QUANTUM_RIPPLES; r++) {
          const rp = this.quantumRipples[r];
          if (!rp.active || rp.alpha <= 0.005) continue;
          ctx.strokeStyle = rgbaStr(rp.color || keyCol, rp.alpha);
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // 3. Więzadła Verleta i orbitalne węzły myśli (z poświatą super-węzłów binarnych)
    for (let i = 0; i < this.activeCount; i++) {
      const node = this.nodes[i];
      const isHovered = i === this.hoveredIndex;
      const isDragged = i === this.draggedIndex;
      const cpx = node.chainPx;
      const cpy = node.chainPy;

      // Jeśli para binarna jest aktywna -> delikatny most energetyczny między parą
      if (node.isSuperNode && node.fusedWithIndex >= 0 && node.fusedWithIndex < this.activeCount && node.fusionGlow > 0.1) {
        const twin = this.nodes[node.fusedWithIndex];
        ctx.strokeStyle = rgbaStr(coronaCol, clamp(node.fusionGlow * 0.65, 0.1, 0.72));
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y);
        ctx.lineTo(twin.x, twin.y);
        ctx.stroke();
      }

      // Krzywa więzadła od węzła do Ekotone
      const lineAlpha = (isDragged ? 0.85 : (isHovered ? 0.68 : 0.22)) + node.magnet * 0.22 + node.pulseWave * 0.45 + node.fusionGlow * 0.35 + node.quantumSynapseWave * 0.18 + oscGlow * 0.2;
      ctx.strokeStyle = rgbaStr((isDragged || isHovered || node.isSuperNode) ? coronaCol : keyCol, clamp(lineAlpha, 0.12, 0.92));
      ctx.lineWidth = isDragged ? 2.1 : (isHovered || node.isSuperNode ? 1.85 : (1.05 + node.pulseWave * 0.9 + node.quantumSynapseWave * 0.35));
      ctx.beginPath();
      ctx.moveTo(cpx[0], cpy[0]);
      for (let s = 1; s < VERLET_SEGMENTS - 1; s++) {
        const midX = (cpx[s] + cpx[s + 1]) * 0.5;
        const midY = (cpy[s] + cpy[s + 1]) * 0.5;
        ctx.quadraticCurveTo(cpx[s], cpy[s], midX, midY);
      }
      ctx.lineTo(cpx[VERLET_SEGMENTS - 1], cpy[VERLET_SEGMENTS - 1]);
      ctx.stroke();

      // Wędrująca iskra energii / kwantowy impuls synaptyczny wzdłuż więzadła
      if (node.pulseWave > 0.02 || node.fusionGlow > 0.2 || oscGlow > 0.12 || node.quantumSynapseWave > 0.02) {
        const travel = node.pulseWave > 0.02
          ? (1 - node.pulseWave)
          : (node.quantumSynapseWave > 0.02 ? (1 - node.quantumSynapseWave) : ((this.phase * 0.9 + i * 0.2) % 1));
        const segFloat = travel * (VERLET_SEGMENTS - 1);
        const segIdx = Math.min(VERLET_SEGMENTS - 2, Math.floor(segFloat));
        const frac = segFloat - segIdx;
        const dotX = cpx[segIdx] + (cpx[segIdx + 1] - cpx[segIdx]) * frac;
        const dotY = cpy[segIdx] + (cpy[segIdx + 1] - cpy[segIdx]) * frac;
        const isSynapseOnly = node.pulseWave <= 0.02 && node.fusionGlow <= 0.2 && oscGlow <= 0.12;
        ctx.fillStyle = isSynapseOnly
          ? rgbaStr(keyCol, clamp(node.quantumSynapseWave * 0.72, 0.08, 0.75))
          : rgbaStr(coronaCol, 0.95);
        ctx.beginPath();
        ctx.arc(dotX, dotY, node.isSuperNode ? 3.4 : (isSynapseOnly ? 2.1 : 2.8), 0, Math.PI * 2);
        ctx.fill();
      }

      // Korpus pływającego węzła myśli / super-węzła fuzji
      const superBonus = node.isSuperNode ? 3.2 : 0;
      const nodeRadius = 4.2 + superBonus + node.magnet * 3.2 + (isDragged ? 2.4 : (isHovered ? 1.6 : 0)) + node.pulseWave * 2.5 + node.quantumSynapseWave * 0.85;
      if (node.fusionGlow > 0.08) {
        ctx.fillStyle = rgbaStr(coronaCol, node.fusionGlow * 0.28);
        ctx.beginPath();
        ctx.arc(node.x, node.y, nodeRadius + 10, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = rgbaStr(stageMeta.tint, 0.78);
      ctx.strokeStyle = rgbaStr((isDragged || isHovered || node.isSuperNode) ? coronaCol : keyCol, 0.88);
      ctx.lineWidth = isDragged || node.isSuperNode ? 2.0 : 1.25;
      ctx.beginPath();
      ctx.arc(node.x, node.y, nodeRadius + 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = (isDragged || isHovered || node.isSuperNode) ? '#ffffff' : keyCol;
      ctx.beginPath();
      ctx.arc(node.x, node.y, Math.max(2.3, nodeRadius * 0.54), 0, Math.PI * 2);
      ctx.fill();

      // Etykieta myśli lub zsyntetyzowanego super-węzła
      if (i < 4 || isHovered || isDragged || node.isSuperNode) {
        ctx.font = `${node.isSuperNode || isDragged ? '700' : '600'} 10px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = rgbaStr('#f8fafc', (isHovered || isDragged || node.isSuperNode) ? 0.98 : 0.74);
        ctx.textAlign = node.x >= this.anchorX ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        const tx = node.x + (node.x >= this.anchorX ? (nodeRadius + 8) : -(nodeRadius + 8));
        ctx.fillText(node.label, tx, node.y);
      }
    }

    // 4. Pierścienie eksplozji fuzji i wznoszące się znaczniki skoku '+PF'
    for (let b = 0; b < MAX_FUSION_BURSTS; b++) {
      const burst = this.fusionBursts[b];
      if (!burst.active) continue;

      ctx.strokeStyle = rgbaStr(burst.color, burst.alpha * 0.85);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, burst.radius, 0, Math.PI * 2);
      ctx.stroke();

      const floatY = burst.y - (burst.life / burst.maxLife) * 34;
      ctx.textAlign = 'center';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillStyle = rgbaStr('#34d399', clamp(burst.alpha * 1.15, 0, 1));
      ctx.fillText(burst.pfText, burst.x, floatY - 6);

      if (burst.compoundText) {
        ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = rgbaStr('#fef9c3', clamp(burst.alpha, 0, 1));
        ctx.fillText(burst.compoundText, burst.x, floatY + 10);
      }
    }

    // 5. Iskry cząsteczkowe po fuzji
    for (let s = 0; s < MAX_FUSION_SPARKS; s++) {
      const sp = this.fusionSparks[s];
      if (!sp.active) continue;
      const spAlpha = clamp(1 - sp.life / sp.maxLife, 0, 1);
      ctx.fillStyle = rgbaStr(sp.color, spAlpha);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * spAlpha, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Synchronizacja semantycznego tooltipa dla najechanego / przeciąganego węzła (z cache DOM)
    if (this.tooltipEl) {
      if (this.hoveredIndex >= 0 && !isAutofaded && this.draggedIndex < 0) {
        const node = this.nodes[this.hoveredIndex];
        const chordDist = Math.round(Math.hypot(this.creatureX - node.x, this.creatureY - node.y));
        const nextTitle = node.label;
        const nextMeta = `${node.category} · Więzadło ${chordDist}px · Przeciągnij na inny węzeł do fuzji`;
        if (this.tipTitleEl && this._lastTipTitle !== nextTitle) {
          this._lastTipTitle = nextTitle;
          this.tipTitleEl.textContent = nextTitle;
        }
        if (this.tipMetaEl && this._lastTipMeta !== nextMeta) {
          this._lastTipMeta = nextMeta;
          this.tipMetaEl.textContent = nextMeta;
        }
        const clampedX = clamp(node.x + 16, 16, vw - 250);
        const clampedY = clamp(node.y - 36, 16, vh - 64);
        const posKey = `${clampedX.toFixed(1)},${clampedY.toFixed(1)}`;
        if (this._lastTipPosKey !== posKey) {
          this._lastTipPosKey = posKey;
          this.tooltipEl.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
        }
        this.tooltipEl.classList.add('is-visible');
      } else {
        this.tooltipEl.classList.remove('is-visible');
      }
    }
  }

  getSnapshot() {
    return {
      mounted: this.mounted,
      enabled: this.enabled,
      anchorMode: this.anchorMode,
      dragMode: this.dragMode,
      draggedIndex: this.draggedIndex,
      activeCount: this.activeCount,
      hoveredIndex: this.hoveredIndex,
      totalFusions: this.totalFusions,
      comboCount: this.comboCount,
      anchorX: this.anchorX,
      anchorY: this.anchorY,
      creatureX: this.creatureX,
      creatureY: this.creatureY
    };
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.handleResizeBound);
      window.removeEventListener('pointerdown', this.handlePointerDownBound, { capture: true });
      window.removeEventListener('pointermove', this.handlePointerMoveBound);
      window.removeEventListener('pointerup', this.handlePointerUpBound);
      window.removeEventListener('pointercancel', this.handlePointerUpBound);
      window.removeEventListener('pointerleave', this.handlePointerLeaveBound);
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('orbital-node-dragging');
    }
    if (this.motionMediaQuery && typeof this.motionMediaQuery.removeEventListener === 'function') {
      this.motionMediaQuery.removeEventListener('change', this.handleMotionChangeBound);
    }
    if (this.canvasEl) {
      this.canvasEl.remove();
      this.canvasEl = null;
    }
    if (this.tooltipEl) {
      this.tooltipEl.remove();
      this.tooltipEl = null;
    }
    this.ctx = null;
    this.mounted = false;
  }
}

/**
 * Mapa Światła Wszechświata Multiwersum (UniverseLightMap):
 * Renderuje zarówno kompaktowy radar świetlny w Holographic Loop, jak i pełnoekranowy Atlas Światła,
 * odwzorowując kierunek, intensywność, koronę i fazę oświetlenia Aethelgardu w każdym z 4 stadiów.
 */
export class UniverseLightMap {
  constructor() {
    this.mounted = false;
    this.atlasOpen = false;
    this.pulsePhase = 0;
    this.fusionShockwave = 0;

    this.minimapCanvas = null;
    this.minimapCtx = null;
    this.minimapStatusEl = null;

    this.atlasEl = null;
    this.atlasCanvasEl = null;
    this.atlasCtx = null;
    this.atlasCardsContainer = null;
    this.atlasTelemetryEl = null;

    this.onSelectStage = null;
    this.onAdvanceEpoch = null;
    this.onAdjustLightAngle = null;
    this.onToggleSingleEye = null;

    this.lastSnapshot = computeUniverseLightSnapshot();
    this.lastRenderMs = 0;
    this.lastCardSyncStage = -1;
  }

  triggerFusionShockwave(intensity = 1.0) {
    this.fusionShockwave = clamp(Math.max(this.fusionShockwave, Number(intensity) || 1.0), 0, 1.5);
  }

  init(options = {}) {
    this.minimapCanvas = options.minimapCanvas || null;
    this.minimapCtx = this.minimapCanvas ? this.minimapCanvas.getContext('2d', { alpha: true }) : null;
    this.minimapStatusEl = options.minimapStatusEl || null;

    this.onSelectStage = typeof options.onSelectStage === 'function' ? options.onSelectStage : null;
    this.onAdvanceEpoch = typeof options.onAdvanceEpoch === 'function' ? options.onAdvanceEpoch : null;
    this.onAdjustLightAngle = typeof options.onAdjustLightAngle === 'function' ? options.onAdjustLightAngle : null;
    this.onToggleSingleEye = typeof options.onToggleSingleEye === 'function' ? options.onToggleSingleEye : null;

    if (typeof document === 'undefined' || !document.body) return;

    this.createAtlasModal();
    if (this.minimapCanvas) {
      this.minimapCanvas.addEventListener('click', (e) => this.handleMinimapClick(e));
    }
    this.mounted = true;
    this.renderMinimap();
  }

  createAtlasModal() {
    const existing = document.getElementById('ekotone-universe-atlas');
    if (existing) existing.remove();

    const modal = document.createElement('section');
    modal.id = 'ekotone-universe-atlas';
    modal.className = 'universe-atlas-overlay';
    modal.setAttribute('aria-label', 'Mapa Światła Wszechświata Multiwersum');
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
      <div class="universe-atlas-shell">
        <header class="universe-atlas-header">
          <div class="universe-atlas-title-wrap">
            <h2 class="universe-atlas-title">Mapa Światła Wszechświata · Multiwersum</h2>
            <p class="universe-atlas-sub font-mono tabular-nums" id="universe-atlas-telemetry">
              Scena: studio · Azymut -74° · Jasność 1.35x · Stadium I
            </p>
          </div>
          <button type="button" class="universe-atlas-close-btn whitespace-nowrap shrink-0" id="universe-atlas-close">Zamknij</button>
        </header>

        <div class="universe-atlas-canvas-frame">
          <canvas id="ekotone-universe-atlas-canvas" class="universe-atlas-canvas" width="920" height="360"></canvas>
        </div>

        <div class="universe-atlas-stages-grid" id="universe-atlas-stages-grid"></div>

        <footer class="universe-atlas-footer">
          <div class="universe-atlas-footer-actions">
            <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="universe-btn-rotate-light">Obróć Światło +45°</button>
            <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="universe-btn-next-epoch">Następne Stadium</button>
            <button type="button" class="holo-ctrl-btn whitespace-nowrap shrink-0" id="universe-btn-single-eye">Widok Jednego Oka</button>
          </div>
          <span class="universe-atlas-hint font-mono">Kliknij dowolne stadium na mapie lub karcie, aby aktywować je w scenie 3D.</span>
        </footer>
      </div>
    `;
    document.body.appendChild(modal);

    this.atlasEl = modal;
    this.atlasCanvasEl = modal.querySelector('#ekotone-universe-atlas-canvas');
    this.atlasCtx = this.atlasCanvasEl ? this.atlasCanvasEl.getContext('2d', { alpha: true }) : null;
    this.atlasTelemetryEl = modal.querySelector('#universe-atlas-telemetry');
    this.atlasCardsContainer = modal.querySelector('#universe-atlas-stages-grid');

    this.buildStageCards();

    modal.querySelector('#universe-atlas-close')?.addEventListener('click', () => this.setAtlasOpen(false));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) this.setAtlasOpen(false);
    });
    modal.querySelector('#universe-btn-rotate-light')?.addEventListener('click', () => {
      if (this.onAdjustLightAngle) this.onAdjustLightAngle(45);
    });
    modal.querySelector('#universe-btn-next-epoch')?.addEventListener('click', () => {
      if (this.onAdvanceEpoch) {
        this.onAdvanceEpoch();
      } else if (this.onSelectStage) {
        this.onSelectStage((this.lastSnapshot.activeStageIndex + 1) % 4);
      }
    });
    modal.querySelector('#universe-btn-single-eye')?.addEventListener('click', () => {
      this.setAtlasOpen(false);
      if (this.onToggleSingleEye) this.onToggleSingleEye();
    });

    this.atlasCanvasEl?.addEventListener('click', (e) => this.handleAtlasCanvasClick(e));
  }

  buildStageCards() {
    if (!this.atlasCardsContainer) return;
    this.atlasCardsContainer.innerHTML = MULTIVERSE_STAGES.map((st) => `
      <article class="universe-stage-card" data-stage-index="${st.index}">
        <div class="universe-stage-card-head">
          <span class="universe-stage-code font-mono">${st.code}</span>
          <span class="universe-stage-swatch" style="background: linear-gradient(135deg, ${st.tint}, ${st.coronaCol}, ${st.keyLightCol});"></span>
        </div>
        <h3 class="universe-stage-name">${st.name}</h3>
        <p class="universe-stage-desc">${st.lightDesc}</p>
        <div class="universe-stage-metrics font-mono tabular-nums">
          <span>Klucz ${st.keyLightCol}</span>
          <span aria-hidden="true">·</span>
          <span>Korona ${st.coronaCol}</span>
        </div>
        <button type="button" class="universe-stage-activate-btn whitespace-nowrap shrink-0" data-stage-activate="${st.index}">
          Aktywuj Światło
        </button>
      </article>
    `).join('');

    this.atlasCardsContainer.querySelectorAll('[data-stage-activate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-stage-activate')) || 0;
        if (this.onSelectStage) this.onSelectStage(idx);
      });
    });
  }

  handleMinimapClick(e) {
    if (!this.minimapCanvas) return;
    const rect = this.minimapCanvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const stageIdx = clamp(Math.floor(rx * 4), 0, 3);
    if (this.onSelectStage) {
      this.onSelectStage(stageIdx);
    }
  }

  handleAtlasCanvasClick(e) {
    if (!this.atlasCanvasEl) return;
    const rect = this.atlasCanvasEl.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const stageIdx = clamp(Math.floor(rx * 4), 0, 3);
    if (this.onSelectStage) {
      this.onSelectStage(stageIdx);
    }
  }

  toggleAtlas() {
    return this.setAtlasOpen(!this.atlasOpen);
  }

  setAtlasOpen(open) {
    this.atlasOpen = Boolean(open);
    if (this.atlasEl) {
      this.atlasEl.classList.toggle('is-open', this.atlasOpen);
      this.atlasEl.setAttribute('aria-hidden', this.atlasOpen ? 'false' : 'true');
    }
    if (this.atlasOpen) {
      this.renderAtlasCanvas();
    }
    return this.atlasOpen;
  }

  update(dt = 0.016, telemetry = {}) {
    if (!telemetry.paused) {
      this.pulsePhase = (this.pulsePhase + dt * 1.4) % (Math.PI * 200);
    }
    if (this.fusionShockwave > 0.002) {
      this.fusionShockwave *= Math.exp(-1.8 * dt);
    } else {
      this.fusionShockwave = 0;
    }

    const boostedTelemetry = this.fusionShockwave > 0.01
      ? {
          ...telemetry,
          lightIntensity: (Number(telemetry.lightIntensity ?? 1.35)) + this.fusionShockwave * 0.95,
          rimIntensity: (Number(telemetry.rimIntensity ?? 1.35)) + this.fusionShockwave * 0.85
        }
      : telemetry;

    this.lastSnapshot = computeUniverseLightSnapshot(boostedTelemetry);

    if (!this.mounted) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastRenderMs < 48) return;
    this.lastRenderMs = now;

    if (this.minimapStatusEl) {
      const s = this.lastSnapshot;
      this.minimapStatusEl.textContent = `${s.stages[s.activeStageIndex].code} · ${Math.round(s.lightAngleDeg)}° · ${s.luxFactor.toFixed(2)}x`;
    }

    this.renderMinimap();
    if (this.atlasOpen) {
      this.renderAtlasCanvas();
      this.syncAtlasDom();
    }
  }

  syncAtlasDom() {
    const snap = this.lastSnapshot;
    if (this.atlasTelemetryEl) {
      const envTag = snap.environment === 'multiverse' ? 'Multiwersum LIVE' : `Odbicie ze sceny ${snap.environment}`;
      this.atlasTelemetryEl.textContent =
        `${envTag} · Azymut ${Math.round(snap.lightAngleDeg)}° · Klucz ${snap.luxFactor.toFixed(2)}x · Rim ${snap.rimFactor.toFixed(2)}x · Epoka: ${snap.activeStageName}`;
    }
    if (this.atlasCardsContainer) {
      this.atlasCardsContainer.querySelectorAll('.universe-stage-card').forEach((card) => {
        const idx = Number(card.getAttribute('data-stage-index'));
        const isActive = idx === snap.activeStageIndex;
        card.classList.toggle('is-active', isActive);
        const btn = card.querySelector('[data-stage-activate]');
        if (btn) {
          btn.textContent = isActive
            ? (snap.environment === 'multiverse' ? 'Aktywne w Multiwersum' : 'Włącz w Multiwersum')
            : 'Aktywuj Światło';
        }
      });
    }
  }

  renderMinimap() {
    if (!this.minimapCtx || !this.minimapCanvas) return;
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const snap = this.lastSnapshot;

    ctx.clearRect(0, 0, w, h);

    // Tło mgławicy multiwersum
    const activeStage = snap.stages[snap.activeStageIndex];
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, rgbaStr(activeStage.tint, 0.45));
    bgGrad.addColorStop(1, 'rgba(3, 7, 18, 0.88)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const sectorW = w / 4;
    const cy = h * 0.46;

    // Linia osi ewolucji między wszystkimi 4 stadiami
    ctx.strokeStyle = rgbaStr(snap.liveKeyColor, 0.28);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sectorW * 0.5, cy);
    ctx.lineTo(w - sectorW * 0.5, cy);
    ctx.stroke();

    snap.stages.forEach((st, idx) => {
      const cx = sectorW * (idx + 0.5);
      const radius = st.isActive ? 14 : 10.5;

      // Stożek światła skierowany według live lightAngle
      const rayLen = 22 + st.stageLux * 7;
      const sx = cx + snap.sunDirX * rayLen;
      const sy = cy + snap.sunDirY * rayLen * 0.7;

      ctx.strokeStyle = rgbaStr(st.coronaCol, st.isActive ? 0.65 : 0.25);
      ctx.lineWidth = st.isActive ? 1.5 : 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      // Małe źródło słońca
      ctx.fillStyle = st.sunCol;
      ctx.beginPath();
      ctx.arc(sx, sy, st.isActive ? 2.8 : 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Aureola korony (skalowana natężeniem rim + lux)
      const glowR = radius * st.coronaRadiusScale * 1.45;
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, glowR);
      halo.addColorStop(0, rgbaStr(st.effectiveKeyColor, st.isActive ? 0.62 : 0.30));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Planeta Aethelgard / Byt w stadium z fazą terminatora
      ctx.fillStyle = rgbaStr(st.tint, 0.96);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbaStr(st.effectiveKeyColor, 0.85 * clamp(st.stageLux / 1.4, 0.35, 1));
      ctx.beginPath();
      ctx.arc(cx + snap.sunDirX * radius * 0.42, cy + snap.sunDirY * radius * 0.42, radius * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = st.isActive ? '#ffffff' : rgbaStr(st.coronaCol, 0.45);
      ctx.lineWidth = st.isActive ? 1.5 : 0.8;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Podpis stadium
      ctx.font = `${st.isActive ? '700' : '500'} 8.5px "JetBrains Mono", monospace`;
      ctx.fillStyle = st.isActive ? '#f8fafc' : 'rgba(203, 213, 225, 0.72)';
      ctx.textAlign = 'center';
      ctx.fillText(st.code, cx, h - 10);
    });
  }

  renderAtlasCanvas() {
    if (!this.atlasCtx || !this.atlasCanvasEl) return;
    const ctx = this.atlasCtx;
    const w = this.atlasCanvasEl.width;
    const h = this.atlasCanvasEl.height;
    const snap = this.lastSnapshot;

    ctx.clearRect(0, 0, w, h);

    // 1. Głębokie kosmiczne tło podzielone płynnym spektrum 4 stadiów
    const specGrad = ctx.createLinearGradient(0, 0, w, 0);
    specGrad.addColorStop(0.0, rgbaStr(MULTIVERSE_STAGES[0].tint, 0.55));
    specGrad.addColorStop(0.33, rgbaStr(MULTIVERSE_STAGES[1].tint, 0.52));
    specGrad.addColorStop(0.66, rgbaStr(MULTIVERSE_STAGES[2].tint, 0.52));
    specGrad.addColorStop(1.0, rgbaStr(MULTIVERSE_STAGES[3].tint, 0.58));
    ctx.fillStyle = '#050814';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = specGrad;
    ctx.fillRect(0, 0, w, h);

    const sectorW = w / 4;
    const cy = h * 0.52;

    // 2. Orbita heliocentryczna multiwersum łącząca 4 stadia
    ctx.strokeStyle = rgbaStr(snap.liveKeyColor, 0.34);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sectorW * 0.5, cy);
    ctx.bezierCurveTo(w * 0.32, cy - 36, w * 0.68, cy + 36, w - sectorW * 0.5, cy);
    ctx.stroke();

    // Wędrujący foton między stadiami
    const photonT = (this.pulsePhase * 0.18) % 1;
    const photonX = sectorW * 0.5 + (w - sectorW) * photonT;
    const photonY = cy + Math.sin(photonT * Math.PI * 2) * -14;
    ctx.fillStyle = snap.liveKeyColor;
    ctx.beginPath();
    ctx.arc(photonX, photonY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // 3. Render każdego z 4 stadiów ze światłem słonecznym, koroną, fazą planety i atmosferą
    snap.stages.forEach((st, idx) => {
      const cx = sectorW * (idx + 0.5);
      const planetR = st.isActive ? 42 : 33;

      // Subtelny separator sektorowy
      if (idx > 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(idx * sectorW, 20);
        ctx.lineTo(idx * sectorW, h - 20);
        ctx.stroke();
      }

      // Pozycja Słońca dla stadium według live lightAngle
      const sunDist = 86 + st.stageLux * 12;
      const sx = clamp(cx + snap.sunDirX * sunDist, idx * sectorW + 26, (idx + 1) * sectorW - 26);
      const sy = clamp(cy + snap.sunDirY * sunDist * 0.85, 42, h - 42);

      // Stożek strumienia fotonów od Słońca do Planety / Ekotone
      const coneGrad = ctx.createLinearGradient(sx, sy, cx, cy);
      coneGrad.addColorStop(0, rgbaStr(st.sunCol, 0.52));
      coneGrad.addColorStop(1, rgbaStr(st.coronaCol, 0.02));
      const perpX = -(cy - sy);
      const perpY = cx - sx;
      const perpLen = Math.hypot(perpX, perpY) || 1;
      const nx = (perpX / perpLen) * planetR * 0.95;
      const ny = (perpY / perpLen) * planetR * 0.95;

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(cx + nx, cy + ny);
      ctx.lineTo(cx - nx, cy - ny);
      ctx.closePath();
      ctx.fill();

      // Blask Słońca Multiwersum
      const sunHalo = ctx.createRadialGradient(sx, sy, 2, sx, sy, 28 * st.coronaRadiusScale);
      sunHalo.addColorStop(0, st.sunCol);
      sunHalo.addColorStop(0.45, rgbaStr(st.coronaCol, 0.55));
      sunHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sx, sy, 28 * st.coronaRadiusScale, 0, Math.PI * 2);
      ctx.fill();

      // Pierścień rim-light atmosfery wokół stadium
      const atmoGlow = ctx.createRadialGradient(cx, cy, planetR * 0.7, cx, cy, planetR * 1.95 * st.coronaRadiusScale);
      atmoGlow.addColorStop(0, rgbaStr(st.effectiveKeyColor, st.isActive ? 0.55 : 0.25));
      atmoGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = atmoGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, planetR * 1.95 * st.coronaRadiusScale, 0, Math.PI * 2);
      ctx.fill();

      // Ciemna strona planety + oświetlona półsfera (terminator zgodny z azymutem)
      ctx.fillStyle = rgbaStr(st.tint, 0.95);
      ctx.beginPath();
      ctx.arc(cx, cy, planetR, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, planetR, 0, Math.PI * 2);
      ctx.clip();
      const litGrad = ctx.createRadialGradient(
        cx + snap.sunDirX * planetR * 0.55,
        cy + snap.sunDirY * planetR * 0.55,
        planetR * 0.15,
        cx,
        cy,
        planetR * 1.3
      );
      litGrad.addColorStop(0, '#ffffff');
      litGrad.addColorStop(0.38, st.effectiveKeyColor);
      litGrad.addColorStop(0.85, rgbaStr(st.coronaCol, 0.35));
      litGrad.addColorStop(1, 'rgba(5, 8, 20, 0.92)');
      ctx.fillStyle = litGrad;
      ctx.fillRect(cx - planetR, cy - planetR, planetR * 2, planetR * 2);
      ctx.restore();

      // Obręcz orbity Aethelgardu / aktywnej epoki
      ctx.strokeStyle = st.isActive ? '#ffffff' : rgbaStr(st.coronaCol, 0.55);
      ctx.lineWidth = st.isActive ? 2.2 : 1.0;
      ctx.beginPath();
      ctx.arc(cx, cy, planetR + 6, 0, Math.PI * 2);
      ctx.stroke();

      // Etykiety na górze i dole kolumny
      ctx.textAlign = 'center';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = st.isActive ? '#ffffff' : '#cbd5e1';
      ctx.fillText(st.name, cx, 30);

      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = st.effectiveKeyColor;
      ctx.fillText(`${st.code} · ${st.stageLux.toFixed(2)}x`, cx, h - 22);
    });
  }

  dispose() {
    if (this.atlasEl) {
      this.atlasEl.remove();
      this.atlasEl = null;
    }
    this.minimapCanvas = null;
    this.minimapCtx = null;
    this.atlasCanvasEl = null;
    this.atlasCtx = null;
    this.mounted = false;
  }
}

export const orbitalThoughtVisualizer = new OrbitalThoughtVisualizer();
export const universeLightMap = new UniverseLightMap();
export const cryptographicWatermarkOverlay = new CryptographicWatermarkOverlay();

export function initCryptographicWatermarkOverlay(options = {}) {
  cryptographicWatermarkOverlay.init(options);
  return cryptographicWatermarkOverlay;
}

export const holographicHUD = new HolographicLoopHUD();

export function initHolographicLoopHUD(options = {}) {
  holographicHUD.init(options);
  return holographicHUD;
}

/**
 * Publiczna automatyczna funkcja skalująca szerokość, krycie i złożoność HUD na bazie Punktów Fonetycznych.
 */
export function applyPhoneticScaling(phoneticPoints, dt = 0.016, meta = {}) {
  return holographicHUD.updatePhoneticScaling(phoneticPoints, dt, meta);
}

/**
 * Publiczny hook fizycznego tłumika masy (mass-dampener) wyzwalający krótkie oscylacje menu
 * (Holographic Loop, górne menu oraz dok HUD) po dodaniu nowych węzłów wiedzy.
 */
export function triggerKnowledgeNodeOscillation(deltaNodes = 1, meta = {}) {
  return holographicHUD.triggerKnowledgeImpulse(deltaNodes, meta);
}


