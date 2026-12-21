// @ts-nocheck -- TODO: migrate to strict checkJs
// Centralny Menedżer Personalizacji Bytu Ekotone (Personalization Manager)
// Zarządza wszystkimi aspektami działania Ekotone:
// 1. Osobowość i Zachowanie AI
// 2. Neuro-Głos i Akustyka
// 3. Wygląd, Rasy & Futro 3D
// 4. Fizyka, Ekspresja & Wydajność GPU
// 5. Środowisko, Światło & Interfejs HUD
// 6. Prywatność, Synchronizacja Offline & Kryptografia „Znak”

import { voiceEngine } from './voiceEngine.js';
import { uiAutoFadeManager } from './uiAutoFadeManager.js';

const PERSONALIZATION_STORAGE_KEY = 'ekotone_user_personalization_v1';

export const PERSONALIZATION_PRESETS = {
  harmonious: {
    id: 'harmonious',
    name: 'Harmonijny Towarzysz',
    description: 'Zbalansowana osobowość, adaptacyjny Neuro-Głos i pełna jakość futra 60 FPS.',
    values: {
      ai: {
        personalityArchetype: 'companion',
        proactivityLevel: 0.65,
        responseVerbosity: 'balanced',
        autoSpeakReplies: true
      },
      voice: {
        neuroAdaptEnabled: true,
        plasticityRate: 0.16,
        emotionModulationDepth: 1.0,
        bioHarmonicBedEnabled: true,
        cosmicProfile: 'cosmic',
        purrEnabled: true,
        chimesEnabled: true
      },
      physics: {
        windStrength: 0.95,
        touchSensitivity: 1.0,
        performanceMode: false,
        autoFPSGuard: true,
        sleepMode: false
      },
      environment: {
        uiAutoFade: true,
        uiFadeTimeoutMs: 3500
      }
    }
  },
  zen_focus: {
    id: 'zen_focus',
    name: 'Tryb Zen i Skupienie',
    description: 'Wyciszony, kojący głos Głębokiego Zen, miękkie ruchy i dyskretny interfejs.',
    values: {
      ai: {
        personalityArchetype: 'zen_sage',
        proactivityLevel: 0.25,
        responseVerbosity: 'concise',
        autoSpeakReplies: true
      },
      voice: {
        neuroAdaptEnabled: true,
        plasticityRate: 0.12,
        emotionModulationDepth: 0.75,
        bioHarmonicBedEnabled: true,
        cosmicProfile: 'deep_zen',
        purrEnabled: true,
        chimesEnabled: false
      },
      appearance: {
        breedId: 'matcha_zen'
      },
      physics: {
        windStrength: 0.45,
        touchSensitivity: 0.85,
        expressionPreset: 'sereneCalm',
        smileJoy: 0.68
      },
      environment: {
        sceneId: 'meadow',
        uiAutoFade: true,
        uiFadeTimeoutMs: 2200
      }
    }
  },
  lab_60fps: {
    id: 'lab_60fps',
    name: 'Laboratorium 60 FPS',
    description: 'Maksymalna responsywność na telefonach i precyzyjna kontrola telemetrii bez zanikania HUD.',
    values: {
      ai: {
        personalityArchetype: 'explorer',
        proactivityLevel: 0.50,
        responseVerbosity: 'concise'
      },
      physics: {
        performanceMode: true,
        autoFPSGuard: true,
        dprMode: '1x',
        windStrength: 0.75
      },
      environment: {
        sceneId: 'studio',
        uiAutoFade: false
      },
      security: {
        hmacAutoSign: true,
        syncStrategy: 'hybrid'
      }
    }
  },
  max_expression: {
    id: 'max_expression',
    name: 'Maksymalna Ekspresja',
    description: 'Żywy profil Zorza Polarna, wysoka plastyczność Neuro-Głosu i plazmowe ubarwienie.',
    values: {
      ai: {
        personalityArchetype: 'orchestrator',
        proactivityLevel: 0.90,
        responseVerbosity: 'rich',
        autoSpeakReplies: true
      },
      voice: {
        neuroAdaptEnabled: true,
        plasticityRate: 0.28,
        emotionModulationDepth: 1.35,
        bioHarmonicBedEnabled: true,
        cosmicProfile: 'aurora',
        purrEnabled: true,
        chimesEnabled: true
      },
      appearance: {
        breedId: 'cyber_neon',
        plasmaMode: true,
        furLength: 0.44
      },
      physics: {
        windStrength: 1.35,
        touchSensitivity: 1.45,
        smileJoy: 0.98,
        smileLiveliness: 1.0,
        expressionPreset: 'beamingJoy'
      },
      environment: {
        sceneId: 'multiverse'
      }
    }
  }
};

export function createDefaultPersonalizationConfig() {
  return {
    ai: {
      userName: 'Twórco',
      personalityArchetype: 'companion', // 'companion' | 'explorer' | 'zen_sage' | 'orchestrator'
      proactivityLevel: 0.65,
      responseVerbosity: 'balanced',     // 'concise' | 'balanced' | 'rich'
      memoryPersistence: true,
      autoSpeakReplies: true
    },
    voice: {
      speechEnabled: voiceEngine.isSpeechEnabled(),
      neuroAdaptEnabled: voiceEngine.getNeuroTelemetry().enabled,
      plasticityRate: voiceEngine.getNeuroTelemetry().plasticityRate,
      emotionModulationDepth: voiceEngine.getNeuroTelemetry().modulationDepth,
      bioHarmonicBedEnabled: voiceEngine.bioHarmonicBedEnabled,
      purrEnabled: voiceEngine.purrEnabled,
      chimesEnabled: voiceEngine.chimesEnabled,
      cosmicProfile: voiceEngine.getCosmicProfile(),
      pitch: voiceEngine.getPitch(),
      rate: voiceEngine.getRate(),
      volume: voiceEngine.getVolume()
    },
    appearance: {
      breedId: 'sakura',
      furLength: 0.31,
      furDensity: 0.75,
      clumping: 0.35,
      curliness: 0.23,
      roughness: 0.77,
      specular: 0.24,
      baseColor: '#5e2bff',
      tipColor: '#ff9ec7',
      plasmaMode: false,
      hairstyle: 0
    },
    physics: {
      windStrength: 0.95,
      touchSensitivity: 1.0,
      smileWidth: 1.50,
      smileJoy: 0.85,
      smileLiveliness: 0.90,
      expressionPreset: 'beamingJoy',
      gpuFurEnabled: true,
      performanceMode: false,
      autoFPSGuard: true,
      dprMode: 'auto',
      companionVisible: true,
      sleepMode: false
    },
    environment: {
      sceneId: 'studio',
      keyColor: '#fff7ed',
      lightAngle: -74,
      lightIntensity: 1.35,
      rimIntensity: 1.35,
      arLightEstimation: true,
      uiAutoFade: uiAutoFadeManager.isEnabled(),
      uiFadeTimeoutMs: uiAutoFadeManager.idleTimeoutMs,
      uiHideMode: uiAutoFadeManager.hideMode || 'complete',
      hudDefaultState: 'docked'
    },
    security: {
      hmacAutoSign: true,
      syncStrategy: 'hybrid' // 'hybrid' | 'local_only' | 'instant'
    }
  };
}

class PersonalizationManager {
  constructor() {
    this.config = createDefaultPersonalizationConfig();
    this.runtimeBridge = null;
    this.listeners = new Set();
    this.loadConfig();
  }

  loadConfig() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(PERSONALIZATION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const def = createDefaultPersonalizationConfig();
        for (const section of Object.keys(def)) {
          if (parsed[section] && typeof parsed[section] === 'object') {
            this.config[section] = { ...def[section], ...parsed[section] };
          }
        }
      }
    } catch {}
  }

  saveConfig() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(PERSONALIZATION_STORAGE_KEY, JSON.stringify(this.config));
    } catch {}
  }

  registerRuntimeBridge(bridge) {
    this.runtimeBridge = bridge;
    this.syncVoiceAndUIManagers();
  }

  getConfig() {
    return JSON.parse(JSON.stringify(this.config));
  }

  get(section, key) {
    return this.config[section] ? this.config[section][key] : undefined;
  }

  syncVoiceAndUIManagers() {
    const v = this.config.voice;
    voiceEngine.toggleSpeech(v.speechEnabled);
    voiceEngine.setNeuroAdaptEnabled(v.neuroAdaptEnabled);
    voiceEngine.setNeuroPlasticity(v.plasticityRate);
    voiceEngine.setNeuroModulationDepth(v.emotionModulationDepth);
    voiceEngine.setBioHarmonicBedEnabled(v.bioHarmonicBedEnabled);
    voiceEngine.setPurrEnabled(v.purrEnabled);
    voiceEngine.setChimesEnabled(v.chimesEnabled);

    const e = this.config.environment;
    uiAutoFadeManager.toggleEnabled(e.uiAutoFade);
    uiAutoFadeManager.setIdleTimeout(e.uiFadeTimeoutMs);
    if (e.uiHideMode) uiAutoFadeManager.setHideMode(e.uiHideMode);
  }

  updateSetting(section, key, value) {
    if (!this.config[section]) return;
    this.config[section][key] = value;

    // 1. Natychmiastowa aplikacja ustawień głosu
    if (section === 'voice') {
      if (key === 'speechEnabled') voiceEngine.toggleSpeech(value);
      if (key === 'neuroAdaptEnabled') voiceEngine.setNeuroAdaptEnabled(value);
      if (key === 'plasticityRate') voiceEngine.setNeuroPlasticity(value);
      if (key === 'emotionModulationDepth') voiceEngine.setNeuroModulationDepth(value);
      if (key === 'bioHarmonicBedEnabled') voiceEngine.setBioHarmonicBedEnabled(value);
      if (key === 'purrEnabled') voiceEngine.setPurrEnabled(value);
      if (key === 'chimesEnabled') voiceEngine.setChimesEnabled(value);
      if (key === 'cosmicProfile') {
        voiceEngine.setCosmicProfile(value);
        this.config.voice.pitch = voiceEngine.getPitch();
        this.config.voice.rate = voiceEngine.getRate();
        this.config.voice.volume = voiceEngine.getVolume();
      }
      if (key === 'pitch') voiceEngine.setPitch(value);
      if (key === 'rate') voiceEngine.setRate(value);
      if (key === 'volume') voiceEngine.setVolume(value);
    }

    // 2. Natychmiastowa aplikacja ustawień Auto-Fade & HUD
    if (section === 'environment') {
      if (key === 'uiAutoFade') uiAutoFadeManager.toggleEnabled(value);
      if (key === 'uiFadeTimeoutMs') uiAutoFadeManager.setIdleTimeout(value);
      if (key === 'uiHideMode') uiAutoFadeManager.setHideMode(value);
    }

    // 3. Przekazanie do mostka symulacji Three.js / Shaders / UI
    if (this.runtimeBridge && typeof this.runtimeBridge.applySetting === 'function') {
      this.runtimeBridge.applySetting(section, key, value, this.config);
    }

    this.saveConfig();
    this.notify();
  }

  applyPreset(presetId) {
    const preset = PERSONALIZATION_PRESETS[presetId];
    if (!preset) return false;

    for (const [section, entries] of Object.entries(preset.values)) {
      if (!this.config[section]) continue;
      for (const [k, v] of Object.entries(entries)) {
        this.updateSetting(section, k, v);
      }
    }

    return true;
  }

  resetToDefaults() {
    this.config = createDefaultPersonalizationConfig();
    this.syncVoiceAndUIManagers();
    if (this.runtimeBridge && typeof this.runtimeBridge.applyFullConfig === 'function') {
      this.runtimeBridge.applyFullConfig(this.config);
    }
    this.saveConfig();
    this.notify();
  }

  exportConfigJSON() {
    const dataStr = JSON.stringify({
      exportedAt: new Date().toISOString(),
      version: 'ekotone-personalization-v1',
      config: this.config,
      neuroVoiceWeights: voiceEngine.getNeuroTelemetry().weights
    }, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ekotone-personalizacja-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  importConfigJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      const incoming = parsed.config || parsed;
      const def = createDefaultPersonalizationConfig();
      for (const section of Object.keys(def)) {
        if (incoming[section] && typeof incoming[section] === 'object') {
          for (const [k, v] of Object.entries(incoming[section])) {
            if (k in def[section]) {
              this.updateSetting(section, k, v);
            }
          }
        }
      }
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    const snapshot = this.getConfig();
    this.listeners.forEach(fn => {
      try { fn(snapshot); } catch {}
    });
  }
}

export const personalizationManager = new PersonalizationManager();
