// @ts-nocheck -- TODO: migrate to strict checkJs
// Silnik Kontekstowy 4D HUD, Warstwowego Glassmorphismu oraz Reorganizacji Menu wg Punktów Fonetycznych (PF)
// Łączy stan sceny 3D (kamera, światło, sen, mowa, emocje) z adaptacyjnym układem interfejsu HUD i ochroną 60 FPS.

const HUD4D_PARALLAX_STORAGE_KEY = 'ekotone_hud4d_parallax_v1';

export const PHONETIC_RANK_THRESHOLDS = [
  { stage: 'lvl1', minPf: 0, label: 'LVL 1 · Iskra Sylabiczna', nextPf: 120 },
  { stage: 'lvl2', minPf: 120, label: 'LVL 2 · Włókno Rezonansu', nextPf: 320 },
  { stage: 'lvl3', minPf: 320, label: 'LVL 3 · Chór Wielowymiarowy', nextPf: 650 },
  { stage: 'lvl4', minPf: 650, label: 'LVL 4 · Suwerenny Głos 4D', nextPf: 1200 }
];

export const ENVIRONMENT_CHROMATIC_PROFILES = {
  studio: { keyRgb: '255, 244, 224', rimRgb: '196, 181, 253', label: 'Studio Neon' },
  multiverse: { keyRgb: '167, 139, 250', rimRgb: '34, 211, 238', label: 'Multiverse' },
  meadow: { keyRgb: '125, 211, 252', rimRgb: '52, 211, 153', label: 'Cloud Sky' },
  highrise: { keyRgb: '251, 191, 36', rimRgb: '244, 114, 182', label: 'Cozy Desk' },
  ar: { keyRgb: '56, 189, 248', rimRgb: '16, 185, 129', label: 'AR Spatial' }
};

/**
 * Katalog akcji HUD z progami Punktów Fonetycznych (PF), wagą kontekstu 3D
 * oraz pod-opisami wyświetlanymi w szufladach hover-expand.
 */
export const HUD_ACTIONS_CATALOG = [
  {
    id: 'recall',
    cmd: 'recall_changes',
    label: '🧠 Co się zmieniło?',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 1,
    priorityContexts: ['speaking', 'dream', 'studio', 'multiverse'],
    highlightClass: 'highlight-cmap',
    expandHint: 'Aktywny Wyraz 3D · wspomina czego Ekotone się nauczył'
  },
  {
    id: 'evolution',
    cmd: 'open_evolution',
    label: '🧬 Dziennik Ewolucji',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 2,
    priorityContexts: ['studio', 'multiverse', 'speaking'],
    highlightClass: 'highlight-cmap',
    expandHint: 'Punkty Fonetyczne PF · wykres epok i historia adaptacji'
  },
  {
    id: 'win11',
    cmd: 'install_win11',
    label: '💠 Byt Win11',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 3,
    priorityContexts: ['highrise', 'studio'],
    highlightClass: 'highlight-android',
    expandHint: 'Zero-Install na Windows 11 (.ps1 / .cmd / .html / .zip)'
  },
  {
    id: 'security_inspector',
    cmd: 'open_security_inspector',
    label: '🛡️ Pion Kodu & Podpis',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 4,
    priorityContexts: ['highrise', 'ar', 'studio'],
    highlightClass: 'highlight-cmap',
    expandHint: 'Łańcuch ECDSA P-256 i szyfrowana kolumna pionowa ZWM2'
  },
  {
    id: 'ar_lighting',
    cmd: 'światło ar',
    label: '💡 Telemetria AR',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 5,
    priorityContexts: ['ar'],
    highlightClass: 'highlight-cmap',
    expandHint: 'Estymacja światła kamery i kotwiczenie przestrzenne'
  },
  {
    id: 'cmap',
    cmd: 'open_cmap',
    label: '🕸️ Mapa Świadomości',
    tierLabel: 'LVL 2 · 120+ PF',
    minPf: 120,
    baseOrder: 6,
    priorityContexts: ['multiverse', 'speaking', 'meadow'],
    highlightClass: 'highlight-cmap',
    expandHint: 'Graf pojęć i Emocjonalny Rezonans węzłów'
  },
  {
    id: 'evo_desktop',
    cmd: 'toggle_evolution_desktop',
    label: '🖥️ Ewolucja na Pulpicie',
    tierLabel: 'LVL 2 · 120+ PF',
    minPf: 120,
    baseOrder: 7,
    priorityContexts: ['studio', 'highrise'],
    highlightClass: 'highlight-cmap',
    expandHint: 'Pływający hologram oscyloskopu 4D / Picture-in-Picture'
  },
  {
    id: 'salto',
    cmd: 'salto frontflip',
    label: '🤸‍♂️ Salto 3D',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 8,
    priorityContexts: ['meadow', 'multiverse'],
    highlightClass: '',
    expandHint: 'Akrobacja 360° z fizyką futra i impulsem radości'
  },
  {
    id: 'duplex',
    cmd: 'toggle_duplex',
    label: '⚡ Ciągły Dialog',
    tierLabel: 'LVL 3 · 320+ PF',
    minPf: 320,
    baseOrder: 9,
    priorityContexts: ['speaking', 'ar'],
    highlightClass: 'highlight-duplex',
    expandHint: 'Tryb Full-Duplex VAD z natychmiastowym przerwaniem'
  },
  {
    id: 'browser',
    cmd: 'open_browser',
    label: '🌐 Przeglądarka',
    tierLabel: 'LVL 2 · 120+ PF',
    minPf: 120,
    baseOrder: 10,
    priorityContexts: ['highrise', 'studio'],
    highlightClass: 'highlight-browser',
    expandHint: 'Wbudowana przeglądarka wiedzy z ekstrakcją faktów'
  },
  {
    id: 'agents',
    cmd: 'dispatch_workflow',
    label: '🤖 Subagenci 4D',
    tierLabel: 'LVL 4 · 650+ PF',
    minPf: 650,
    baseOrder: 11,
    priorityContexts: ['multiverse', 'highrise'],
    highlightClass: 'highlight-agents',
    expandHint: 'Orkiestrator wielu agentów: zwiad, synteza i 3D'
  },
  {
    id: 'long_dialog',
    cmd: 'Opowiedz dłuższą refleksję o kosmosie, świadomości i muzyce, abyśmy mogli rozwinąć dialog.',
    label: '🗣️ Długi dialog',
    tierLabel: 'LVL 3 · 320+ PF',
    minPf: 320,
    baseOrder: 12,
    priorityContexts: ['speaking', 'multiverse', 'meadow'],
    highlightClass: '',
    expandHint: 'Rozbudowana synteza filozoficzna w modulacji emocji'
  },
  {
    id: 'vitality',
    cmd: 'witalność',
    label: '📊 Wykres D3',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 13,
    priorityContexts: ['studio', 'ar'],
    highlightClass: '',
    expandHint: 'Telemetria witalności, tętna GPU i kinematyki'
  },
  {
    id: 'memory',
    cmd: 'pamięć',
    label: '🧠 Pamięć',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 14,
    priorityContexts: ['dream', 'highrise'],
    highlightClass: '',
    expandHint: 'Trwała baza doświadczeń IndexedDB i Milestones'
  },
  {
    id: 'voice_toggle',
    cmd: 'toggle_voice',
    label: '🔊 Przełącz głos',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 15,
    priorityContexts: ['speaking'],
    highlightClass: '',
    expandHint: 'Natychmiastowe wyciszenie lub aktywacja mowy'
  },
  {
    id: 'hide_menus',
    cmd: 'hide_menus_now',
    label: '👁️ Ukryj Menu [H]',
    tierLabel: 'LVL 1',
    minPf: 0,
    baseOrder: 16,
    priorityContexts: ['ar', 'meadow', 'dream'],
    highlightClass: '',
    expandHint: 'Czysta scena 3D/AR · przywróć klawiszem H lub krawędzią'
  }
];

export function resolvePhoneticStage(pf = 0) {
  const val = Math.max(0, Number(pf) || 0);
  let active = PHONETIC_RANK_THRESHOLDS[0];
  for (const tier of PHONETIC_RANK_THRESHOLDS) {
    if (val >= tier.minPf) active = tier;
  }
  const span = Math.max(1, active.nextPf - active.minPf);
  const progressPct = active.stage === 'lvl4'
    ? 100
    : Math.max(0, Math.min(100, Math.round(((val - active.minPf) / span) * 100)));

  return {
    ...active,
    pf: val,
    progressPct,
    remainingToNext: active.stage === 'lvl4' ? 0 : Math.max(0, active.nextPf - val)
  };
}

/**
 * Oblicza dynamiczną kolejność i status odblokowania kafelków menu w oparciu o Punkty Fonetyczne (PF)
 * oraz aktualny kontekst symulacji 3D (scena, sen, mowa, aktywna emocja).
 */
export function computeAdaptiveActionOrder(actions = HUD_ACTIONS_CATALOG, context = {}) {
  const pf = Math.max(0, Number(context.pf) || 0);
  const env = String(context.environment || 'studio').toLowerCase();
  const isSleeping = Boolean(context.isSleeping);
  const isSpeaking = Boolean(context.isSpeaking);
  const openTestMode = context.openTestMode !== undefined
    ? Boolean(context.openTestMode)
    : Boolean(hud4DController?.openTestMode);

  const activeTags = new Set([env]);
  if (isSleeping) activeTags.add('dream');
  if (isSpeaking) activeTags.add('speaking');

  return actions
    .map((item) => {
      const unlocked = openTestMode || pf >= (item.minPf || 0);
      const recentlyUnlocked = unlocked && item.minPf > 0 && !openTestMode && (pf - item.minPf) <= 60;
      const contextMatches = (item.priorityContexts || []).filter(tag => activeTags.has(tag));

      // Punktacja priorytetu 4D: odblokowane i dopasowane kontekstowo trafiają na front paska
      let score = 100 - (item.baseOrder || 10);
      if (!unlocked) score -= 40;
      if (recentlyUnlocked) score += 28;
      score += contextMatches.length * 18;
      if (item.id === 'ar_lighting' && env === 'ar') score += 45;
      if ((item.id === 'cmap' || item.id === 'agents') && env === 'multiverse') score += 26;
      if (item.id === 'duplex' && isSpeaking) score += 32;

      return {
        ...item,
        unlocked,
        recentlyUnlocked,
        isContextHot: contextMatches.length > 0 && unlocked,
        contextScore: score
      };
    })
    .sort((a, b) => {
      if (b.contextScore !== a.contextScore) return b.contextScore - a.contextScore;
      return (a.baseOrder || 0) - (b.baseOrder || 0);
    });
}

function hexToRgbTriplet(hexStr = '#fff7ed') {
  const clean = String(hexStr || '').replace('#', '').trim();
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `${r}, ${g}, ${b}`;
  }
  return '56, 189, 248';
}

class Hud4DController {
  constructor() {
    this.parallaxEnabled = true;
    this.openTestMode = false;
    this.isSoftwareWebGL = false;
    this.lastSyncMs = 0;
    this.fpsEma = 60;
    this.lastSnapshot = {
      environment: 'studio',
      isSleeping: false,
      isSpeaking: false,
      tiltX: 0,
      tiltY: 0,
      keyRgb: '255, 244, 224',
      rimRgb: '196, 181, 253',
      pf: 0,
      stage: 'lvl1',
      openTestMode: false,
      glassMode: 'optical-3d'
    };
    this.listeners = new Set();

    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem(HUD4D_PARALLAX_STORAGE_KEY);
        if (saved === '0' || saved === 'false') this.parallaxEnabled = false;
        const savedOpen = localStorage.getItem('ekotone_hud4d_open_test_v1');
        if (savedOpen === '1' || savedOpen === 'true') this.openTestMode = true;
        this.lastSnapshot.openTestMode = this.openTestMode;
      } catch {}
    }
  }

  setOpenTestMode(enabled) {
    this.openTestMode = Boolean(enabled);
    this.lastSnapshot.openTestMode = this.openTestMode;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('ekotone_hud4d_open_test_v1', this.openTestMode ? '1' : '0');
      } catch {}
    }
    this.notify();
    return this.openTestMode;
  }

  detectRendererCapabilities(renderer) {
    if (!renderer || typeof renderer.getContext !== 'function') return;
    try {
      const gl = renderer.getContext();
      if (!gl) return;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = ext
        ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      this.isSoftwareWebGL = /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(rendererStr);
      this.applyGlassPerformanceClass(false);
    } catch {}
  }

  applyGlassPerformanceClass(performanceMode = false) {
    if (typeof document === 'undefined' || !document.body) return;
    const isLowGpu = this.isSoftwareWebGL || performanceMode || this.fpsEma < 46 || document.body.classList.contains('record-mode');
    document.body.classList.toggle('gpu-glass-safe', isLowGpu);
    this.lastSnapshot.glassMode = isLowGpu ? 'optical-emulated-60fps' : 'layered-backdrop-3d';
  }

  setParallaxEnabled(enabled) {
    this.parallaxEnabled = Boolean(enabled);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(HUD4D_PARALLAX_STORAGE_KEY, this.parallaxEnabled ? '1' : '0');
      } catch {}
    }
    if (!this.parallaxEnabled && typeof document !== 'undefined' && document.body) {
      document.body.style.setProperty('--hud4d-tilt-x', '0deg');
      document.body.style.setProperty('--hud4d-tilt-y', '0deg');
    }
    this.notify();
    return this.parallaxEnabled;
  }

  isParallaxEnabled() {
    return this.parallaxEnabled;
  }

  /**
   * Synchronizuje parametry 3D sceny z warstwami CSS 4D HUD (maksymalnie ~30Hz bez alokacji GC).
   */
  updateSimulationContext({
    camera = null,
    controlsTarget = null,
    environment = 'studio',
    keyColor = '#fff7ed',
    rimIntensity = 1.0,
    isSleeping = false,
    isSpeaking = false,
    emotionId = 'curious',
    fps = 60,
    pf = null,
    performanceMode = false
  } = {}) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastSyncMs < 34) return;
    this.lastSyncMs = now;

    this.fpsEma = this.fpsEma * 0.85 + Math.min(60, Math.max(10, Number(fps) || 60)) * 0.15;
    this.applyGlassPerformanceClass(performanceMode);

    let tiltX = 0;
    let tiltY = 0;
    if (this.parallaxEnabled && camera && camera.position) {
      const tx = controlsTarget?.x || 0;
      const ty = controlsTarget?.y || 0;
      const tz = controlsTarget?.z || 0;
      const dx = camera.position.x - tx;
      const dy = camera.position.y - ty;
      const dz = camera.position.z - tz;
      const azimuth = Math.atan2(dx, Math.max(0.2, Math.abs(dz)));
      const elevation = Math.atan2(dy, Math.hypot(dx, dz) || 1);
      // Delikatne pochylenie HUD 4D zachowujące idealną czytelność tekstu
      tiltY = Math.max(-3.2, Math.min(3.2, azimuth * 4.0));
      tiltX = Math.max(-2.6, Math.min(2.6, -elevation * 3.8));
    }

    // Jeśli użytkownik właśnie pisze w polu tekstowym, zeruj perspektywę 3D dla perfekcyjnej ostrości czcionek
    const isTyping = typeof document !== 'undefined' &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (isTyping) {
      tiltX = 0;
      tiltY = 0;
    }

    const envProf = ENVIRONMENT_CHROMATIC_PROFILES[environment] || ENVIRONMENT_CHROMATIC_PROFILES.studio;
    const keyRgb = keyColor ? hexToRgbTriplet(keyColor) : envProf.keyRgb;
    const rimRgb = envProf.rimRgb;
    const speakPulse = isSpeaking ? '1' : '0';
    const rimNorm = Math.max(0.25, Math.min(1.6, Number(rimIntensity) || 1.0));

    const prevEnv = this.lastSnapshot.environment;
    const prevSleep = this.lastSnapshot.isSleeping;
    const prevSpeak = this.lastSnapshot.isSpeaking;

    this.lastSnapshot = {
      ...this.lastSnapshot,
      environment,
      isSleeping: Boolean(isSleeping),
      isSpeaking: Boolean(isSpeaking),
      emotionId,
      tiltX,
      tiltY,
      keyRgb,
      rimRgb,
      pf: pf !== null ? pf : this.lastSnapshot.pf
    };

    if (typeof document !== 'undefined' && document.body) {
      const rootStyle = document.body.style;
      rootStyle.setProperty('--hud4d-tilt-x', `${tiltX.toFixed(2)}deg`);
      rootStyle.setProperty('--hud4d-tilt-y', `${tiltY.toFixed(2)}deg`);
      rootStyle.setProperty('--hud4d-key-rgb', keyRgb);
      rootStyle.setProperty('--hud4d-rim-rgb', rimRgb);
      rootStyle.setProperty('--hud4d-rim-alpha', (0.16 + rimNorm * 0.14).toFixed(2));
      rootStyle.setProperty('--hud4d-speak-pulse', speakPulse);

      document.body.setAttribute('data-scene-context', environment);
      document.body.classList.toggle('hud4d-creature-sleeping', Boolean(isSleeping));
      document.body.classList.toggle('hud4d-creature-speaking', Boolean(isSpeaking));
      document.body.classList.toggle('hud4d-parallax-on', this.parallaxEnabled);

      const hudEl = document.getElementById('ekotone-persistent-hud');
      if (hudEl) {
        hudEl.setAttribute('data-scene-context', environment);
      }
    }

    if (prevEnv !== environment || prevSleep !== Boolean(isSleeping) || prevSpeak !== Boolean(isSpeaking)) {
      this.notify();
    }
  }

  updatePhoneticProgress(pf = 0) {
    const info = resolvePhoneticStage(pf);
    const prevStage = this.lastSnapshot.stage;
    this.lastSnapshot.pf = info.pf;
    this.lastSnapshot.stage = info.stage;

    if (typeof document !== 'undefined' && document.body) {
      document.body.style.setProperty('--hud4d-evo-progress', `${info.progressPct}%`);
    }

    if (prevStage !== info.stage) {
      this.notify();
    }
    return info;
  }

  getSnapshot() {
    return { ...this.lastSnapshot };
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try { fn(snap); } catch {}
    });
  }
}

export const hud4DController = new Hud4DController();
