/**
 * ARLightingUtility — High-Performance AR Camera Light & Ambient Analyzer
 * Dynamically analyzes environmental video frames to update 3D fur scene lighting,
 * ambient hemisphere colors, tone mapping exposure, and color temperature.
 *
 * Security & Fluidity Features:
 * - Sanitized parameter bounds (clamped numerical inputs, regex hex color safety).
 * - Zero-GC downsampled canvas sampling (160x90 with 3x pixel step).
 * - Adaptive frame budget guard (throttling when frame rate drops).
 * - Exponential Moving Average (EMA) Hermite damping for silky flicker-free transitions.
 * - Non-skin weight mask filtering (prevents portrait face tones from biasing ambient room color).
 * - Integration with Owner Enclave cryptographic verification for developer diagnostics.
 */

import * as THREE from 'three';
import { ownerEnclave } from '../security/ownerEnclave.js';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

/**
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @param {number} [fallback]
 */
function clamp(val, min, max, fallback = min) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

/**
 * @param {unknown} val
 * @param {string} [fallback]
 */
function sanitizeHex(val, fallback = '#ffffff') {
  if (typeof val === 'string' && HEX_COLOR_REGEX.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

export class ARLightingUtility {
  /** @param {{ enabled?: boolean; autoAdapt?: boolean; sensitivity?: 'smooth' | 'balanced' | 'fast'; ambientOffset?: number; kelvinLock?: number | null }} [options] */
  constructor(options = {}) {
    this.enabled = options.enabled !== undefined ? options.enabled : true;
    this.autoAdapt = options.autoAdapt !== undefined ? options.autoAdapt : true;
    /** @type {'smooth' | 'balanced' | 'fast'} */
    this.sensitivity = options.sensitivity || 'balanced';
    this.ambientOffset = options.ambientOffset || 0.0;
    /** @type {number | null} */
    this.kelvinLock = options.kelvinLock || null;

    // Internal downsampled analysis canvas
    this.cvCanvas = document.createElement('canvas');
    this.cvCanvas.width = 160;
    this.cvCanvas.height = 90;
    this.cvCtx = this.cvCanvas.getContext('2d', { willReadFrequently: true });

    // Pre-allocated reusable Three.js color objects (Zero-GC inside frame loop)
    this.tmpKeyColor = new THREE.Color();
    this.tmpSkyColor = new THREE.Color();
    this.tmpGndColor = new THREE.Color();

    // Smoothed state parameters (EMA Damped)
    this.lightState = {
      luminancePct: 100,
      luxEstimate: 450,
      ambientIntensity: 0.68,
      keyIntensity: 1.42,
      rimIntensity: 1.25,
      exposure: 1.08,
      lightAngle: -32,
      kelvin: 5500,
      keyColor: '#fffdf7',
      hemiSkyColor: '#e0f2fe',
      hemiGroundColor: '#475569',
      isLiveCamera: false,
      sampleTimeMs: 0.1,
      frameInterval: 1, // sample every Nth frame based on FPS budget
      isManualOverride: false
    };

    this.lastAnalysisTime = 0;
    this.frameCount = 0;
    /** @type {Set<(state: Record<string, any>) => void>} */
    this.listeners = new Set();
  }

  /**
   * Set sensitivity speed factor
   * @param {'smooth' | 'balanced' | 'fast'} mode
   */
  setSensitivity(mode) {
    if (['smooth', 'balanced', 'fast'].includes(mode)) {
      this.sensitivity = mode;
    }
  }

  /**
   * Manual offset override for ambient brightness boost (-0.3 to +0.5)
   * @param {number} offset
   */
  setAmbientOffset(offset) {
    this.ambientOffset = clamp(offset, -0.4, 0.6, 0.0);
  }

  /**
   * Lock or unlock Kelvin color temperature
   * @param {number | null | undefined} kelvinVal
   */
  setKelvinLock(kelvinVal) {
    if (kelvinVal === null || kelvinVal === undefined) {
      this.kelvinLock = null;
    } else {
      this.kelvinLock = clamp(kelvinVal, 2200, 9500, 5500);
    }
  }

  /**
   * Main computer vision video analysis frame step
   * Safely inspects video or canvas source and computes environmental illuminant metrics.
   * @param {CanvasImageSource | null} videoSource
   * @param {boolean} [isLive]
   * @param {number} [currentFps]
   */
  analyzeFrame(videoSource, isLive = false, currentFps = 60) {
    if (!this.enabled || !this.autoAdapt) return this.lightState;

    // Performance budget guard: adapt sampling rate if framerate drops
    const targetInterval = currentFps < 45 ? 4 : (currentFps < 55 ? 2 : 1);
    this.frameCount++;
    if (this.frameCount % targetInterval !== 0) {
      return this.lightState;
    }

    const t0 = performance.now();

    if (!videoSource || !this.cvCtx) return this.lightState;

    // Security & Safety: Validate video readiness before drawing
    if (videoSource instanceof HTMLVideoElement && videoSource.readyState < 2) {
      return this.lightState;
    }

    try {
      this.cvCtx.drawImage(videoSource, 0, 0, 160, 90);
      const imgData = this.cvCtx.getImageData(0, 0, 160, 90);
      const data = imgData.data;

      let totalLum = 0;
      let sampleCount = 0;
      let leftLum = 0;
      let rightLum = 0;
      let leftCount = 0;
      let rightCount = 0;
      let sumWX = 0;
      let sumWY = 0;
      let sumDirW = 0;

      let skyR = 0, skyG = 0, skyB = 0, skyW = 0;
      let gndR = 0, gndG = 0, gndB = 0, gndW = 0;
      let sumWR = 0, sumWG = 0, sumWB = 0, sumColW = 0;

      // Downsampled 1-in-3 pixel grid loop (Zero-GC)
      for (let y = 4; y < 86; y += 2) {
        for (let x = 4; x < 156; x += 3) {
          const idx = (y * 160 + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          // Rec. 709 Relative Luminance
          const lum = (r * 299 + g * 587 + b * 114) / 1000;
          totalLum += lum;
          sampleCount++;

          if (x < 80) {
            leftLum += lum;
            leftCount++;
          } else {
            rightLum += lum;
            rightCount++;
          }

          // Portrait mask: Exclude human skin/hair tones from corrupting room ambient color
          const inPortraitZone = x > 38 && x < 122 && y > 12 && y < 84;
          const isSkinTone = r > g * 1.07 && g >= b * 0.96 && lum < 220;
          const nonSkinWeight = (inPortraitZone && isSkinTone) ? 0.04 : (isSkinTone ? 0.18 : 1.0);

          if (y < 45) {
            const sw = nonSkinWeight * (0.3 + 0.7 * Math.max(0.0, (lum - 80) / 175));
            skyR += r * sw;
            skyG += g * sw;
            skyB += b * sw;
            skyW += sw;
          } else {
            const gw = nonSkinWeight * 0.5;
            gndR += r * gw;
            gndG += g * gw;
            gndB += b * gw;
            gndW += gw;
          }

          if (y < 76) {
            const highL = Math.max(0.01, (lum - 45.0) / 210.0);
            const dirW = highL * highL * highL * highL;
            sumWX += ((x / 160.0) * 2.0 - 1.0) * dirW;
            sumWY += (1.0 - y / 90.0) * dirW;
            sumDirW += dirW;

            const colW = dirW * nonSkinWeight;
            sumWR += r * colW;
            sumWG += g * colW;
            sumWB += b * colW;
            sumColW += colW;
          }
        }
      }

      if (sampleCount === 0) return this.lightState;

      const avgLum = totalLum / sampleCount;
      const normLum = clamp(avgLum / 155.0, 0.12, 1.45, 0.68);

      const avgLeft = leftCount > 0 ? leftLum / leftCount : avgLum;
      const avgRight = rightCount > 0 ? rightLum / rightCount : avgLum;
      const sideBias = (avgRight - avgLeft) / Math.max(18.0, avgLum);
      const centX = sumDirW > 0 ? sumWX / sumDirW : 0.0;
      const combinedDirX = clamp(centX * 1.45 + sideBias * 1.65, -1.0, 1.0, 0.0);
      const targetAngle = clamp(combinedDirX * 155.0, -165, 165, -32);

      // Target intensity & exposure curves
      const targetKeyInt = clamp(0.28 + Math.pow(normLum, 1.3) * 1.55, 0.35, 2.45, 1.42);
      const targetRimInt = clamp(0.20 + normLum * 1.15, 0.22, 1.95, 1.25);
      const targetAmbInt = clamp(0.30 + normLum * 0.48 + this.ambientOffset, 0.25, 1.20, 0.68);
      const targetExposure = clamp(0.75 + normLum * 0.38, 0.70, 1.35, 1.08);

      // Target illuminant RGB
      const rawR = sumColW > 0.001 ? sumWR / sumColW : 254;
      const rawG = sumColW > 0.001 ? sumWG / sumColW : 251;
      const rawB = sumColW > 0.001 ? sumWB / sumColW : 246;

      const cMean = (rawR + rawG + rawB) / 3.0;
      const balR = cMean + (rawR - cMean) * 1.15;
      const balG = cMean + (rawG - cMean) * 1.15;
      const balB = cMean + (rawB - cMean) * 1.15;
      const maxC = Math.max(1, balR, balG, balB);

      const normR = (balR / maxC) * 255;
      const normG = (balG / maxC) * 255;
      const normB = (balB / maxC) * 255;

      const targetKeyR = clamp(normR * 0.48 + 255 * 0.52, 200, 255, 255);
      const targetKeyG = clamp(normG * 0.48 + 252 * 0.52, 200, 255, 253);
      const targetKeyB = clamp(normB * 0.48 + 248 * 0.52, 190, 255, 247);

      const bRatio = (normB + 40) / (normR + 40);
      const calculatedKelvin = Math.round(clamp(2600 + bRatio * 2900, 2400, 8800, 5500) / 50) * 50;
      const targetKelvin = this.kelvinLock !== null ? this.kelvinLock : calculatedKelvin;

      // Determine smoothing factor (EMA Damping)
      const alphaMap = { smooth: 0.14, balanced: 0.32, fast: 0.58 };
      const alpha = alphaMap[this.sensitivity] || 0.32;

      // Exponential Moving Average updates
      this.lightState.lightAngle += (targetAngle - this.lightState.lightAngle) * alpha;
      this.lightState.keyIntensity += (targetKeyInt - this.lightState.keyIntensity) * alpha;
      this.lightState.rimIntensity += (targetRimInt - this.lightState.rimIntensity) * alpha;
      this.lightState.ambientIntensity += (targetAmbInt - this.lightState.ambientIntensity) * alpha;
      this.lightState.exposure += (targetExposure - this.lightState.exposure) * alpha;

      const rHex = Math.round(targetKeyR).toString(16).padStart(2, '0');
      const gHex = Math.round(targetKeyG).toString(16).padStart(2, '0');
      const bHex = Math.round(targetKeyB).toString(16).padStart(2, '0');
      this.lightState.keyColor = sanitizeHex(`#${rHex}${gHex}${bHex}`, '#fffdf7');

      if (skyW > 0.001) {
        const sR = skyR / skyW;
        const sG = skyG / skyW;
        const sB = skyB / skyW;
        const skHexR = Math.round(clamp(sR * 0.45 + 224 * 0.55, 180, 255)).toString(16).padStart(2, '0');
        const skHexG = Math.round(clamp(sG * 0.45 + 242 * 0.55, 180, 255)).toString(16).padStart(2, '0');
        const skHexB = Math.round(clamp(sB * 0.45 + 254 * 0.55, 180, 255)).toString(16).padStart(2, '0');
        this.lightState.hemiSkyColor = sanitizeHex(`#${skHexR}${skHexG}${skHexB}`, '#e0f2fe');
      }

      if (gndW > 0.001) {
        const gR = gndR / gndW;
        const gG = gndG / gndW;
        const gB = gndB / gndW;
        const gnHexR = Math.round(clamp(gR * 0.5 + 71 * 0.5, 40, 180)).toString(16).padStart(2, '0');
        const gnHexG = Math.round(clamp(gG * 0.5 + 85 * 0.5, 40, 180)).toString(16).padStart(2, '0');
        const gnHexB = Math.round(clamp(gB * 0.5 + 105 * 0.5, 40, 180)).toString(16).padStart(2, '0');
        this.lightState.hemiGroundColor = sanitizeHex(`#${gnHexR}${gnHexG}${gnHexB}`, '#475569');
      }

      this.lightState.kelvin = targetKelvin;
      this.lightState.luminancePct = Math.round(normLum * 100);
      this.lightState.luxEstimate = Math.round(normLum * 650);
      this.lightState.isLiveCamera = isLive;
      this.lightState.sampleTimeMs = Number((performance.now() - t0).toFixed(2));
      this.lightState.frameInterval = targetInterval;

      this.notifyListeners();
    } catch (err) {
      console.warn('ARLightingUtility: Safe canvas fallback handling:', err);
    }

    return this.lightState;
  }

  /**
   * Apply calculated environmental light parameters directly into Three.js scene lights & uniforms
   * @param {{ simState?: any; furSystem?: any; renderer?: any; keyLight?: any; rimLight?: any; hemiLight?: any }} params
   */
  applyToScene({ simState, furSystem, renderer, keyLight, rimLight, hemiLight }) {
    if (!this.enabled || !this.autoAdapt) return;

    const ls = this.lightState;

    if (simState) {
      simState.lightAngle = Math.round(ls.lightAngle);
      simState.lightIntensity = Number(ls.keyIntensity.toFixed(2));
      simState.rimIntensity = Number(ls.rimIntensity.toFixed(2));
      simState.ambientIntensity = Number(ls.ambientIntensity.toFixed(2));
      simState.exposure = Number(ls.exposure.toFixed(2));
      simState.keyColor = ls.keyColor;
      simState.hemiSkyColor = ls.hemiSkyColor;
      simState.hemiGroundColor = ls.hemiGroundColor;
    }

    if (keyLight) {
      const rad = (ls.lightAngle * Math.PI) / 180.0;
      keyLight.position.set(Math.sin(rad) * 2.8, 2.1, Math.cos(rad) * 2.8);
      keyLight.intensity = ls.keyIntensity * 1.35;
      keyLight.color.set(ls.keyColor);
    }

    if (rimLight) {
      rimLight.intensity = ls.rimIntensity * 1.15;
    }

    if (hemiLight) {
      hemiLight.color.set(ls.hemiSkyColor);
      hemiLight.groundColor.set(ls.hemiGroundColor);
      hemiLight.intensity = ls.ambientIntensity * 1.10;
    }

    if (renderer) {
      renderer.toneMappingExposure = ls.exposure;
    }

    if (furSystem && furSystem.sharedUniforms) {
      const u = furSystem.sharedUniforms;
      if (u.uKeyLightColor) u.uKeyLightColor.value.set(ls.keyColor);
      if (u.uKeyLightIntensity) u.uKeyLightIntensity.value = ls.keyIntensity;
      if (u.uRimIntensity) u.uRimIntensity.value = ls.rimIntensity;
      if (u.uHemiSkyColor) u.uHemiSkyColor.value.set(ls.hemiSkyColor);
      if (u.uHemiGroundColor) u.uHemiGroundColor.value.set(ls.hemiGroundColor);
      if (u.uAmbientIntensity) u.uAmbientIntensity.value = ls.ambientIntensity;

      const rad = (ls.lightAngle * Math.PI) / 180.0;
      if (u.uKeyLightDir) {
        u.uKeyLightDir.value.set(Math.sin(rad) * 2.8, 2.1, Math.cos(rad) * 2.8).normalize();
      }
    }
  }

  /**
   * Returns current smoothed AR lighting telemetry metrics.
   */
  getMetrics() {
    return { ...this.lightState };
  }

  /**
   * Verified Creator Enclave Privilege Check for Diagnostic Dumps
   */
  getDiagnosticReport() {
    const isOwnerVerified = Boolean(ownerEnclave && !ownerEnclave.isEnclaveLocked());
    return {
      version: '2.0.0-ar-lighting-utility',
      isOwnerVerified,
      creatorProof: ownerEnclave ? ownerEnclave.getCreatorProof() : 'SOVEREIGN_UNVERIFIED',
      currentState: { ...this.lightState },
      utilityConfig: {
        enabled: this.enabled,
        autoAdapt: this.autoAdapt,
        sensitivity: this.sensitivity,
        ambientOffset: this.ambientOffset,
        kelvinLock: this.kelvinLock
      }
    };
  }

  /** @param {(state: Record<string, any>) => void} callback */
  onTelemetryUpdate(callback) {
    if (typeof callback === 'function') {
      this.listeners.add(callback);
    }
    return () => this.listeners.delete(callback);
  }

  notifyListeners() {
    this.listeners.forEach((fn) => {
      try { fn(this.lightState); } catch {}
    });
  }
}

export const arLightingUtility = new ARLightingUtility();
