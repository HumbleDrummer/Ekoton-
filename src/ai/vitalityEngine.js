// Ekotone Vitality Telemetry Engine
// Odpowiada za agregację metryk w czasie rzeczywistym:
// 1. Naprężenia fizyki (Verlet strain, bezwładność, shockwave, rotacja)
// 2. Stan emocjonalny (Joy, Liveliness, Calm/Sleep, Empathy)
// 3. Wydajność cieniowania futra (FPS, Frame Time, Strands, Shells, Stability)

class VitalityEngine {
  constructor() {
    this.historyLimit = 100;
    /** @type {Array<Record<string, any>>} */
    this.history = [];
    this.isPaused = false;
    this.empathyScore = 88; // 0-100 rapport score
    this.manualStressPulse = 0.0;
    this.sampleCounter = 0;

    // Początkowy stan witalności
    this.latestSnapshot = {
      timestamp: Date.now(),
      sampleIndex: 0,
      physics: {
        inertiaForce: 0.12,
        verletStrain: 0.08,
        shockwave: 0.0,
        angularStress: 0.05,
        overallStress: 0.10
      },
      emotion: {
        joy: 0.85,
        liveliness: 0.90,
        calm: 0.75,
        empathy: 0.88,
        overallVitality: 0.86,
        isSleeping: false
      },
      performance: {
        fps: 60,
        frameTimeMs: 16.6,
        strands: 60000,
        shells: 64,
        frameStability: 0.98,
        gpuMode: 'WebGPU 64-Shells'
      }
    };
  }

  recordSample({
    velocityLength = 0,
    angularVelLength = 0,
    displacementLength = 0,
    pointerVelocityLength = 0,
    boopShockwave = 0,
    isPointerOver = false,
    smileJoy = 0.85,
    smileLiveliness = 0.90,
    isSleeping = false,
    dt = 0.016,
    performanceMode = false,
    gpuFurEnabled = true
  }) {
    if (this.isPaused) return this.latestSnapshot;

    // Decay manual stress pulse
    if (this.manualStressPulse > 0.001) {
      this.manualStressPulse *= Math.exp(-dt * 3.5);
    } else {
      this.manualStressPulse = 0.0;
    }

    // Normalizacja naprężeń fizyki [0.0 - 1.0]
    const inertiaForce = Math.min(1.0, (displacementLength * 1.8) + (velocityLength * 0.4) + this.manualStressPulse);
    const verletStrain = Math.min(1.0, (pointerVelocityLength * 0.6) + (isPointerOver ? 0.35 : 0.05));
    const shockwave = Math.min(1.0, boopShockwave);
    const angularStress = Math.min(1.0, angularVelLength * 0.25);
    const overallStress = Math.min(1.0, (inertiaForce * 0.4) + (verletStrain * 0.3) + (shockwave * 0.2) + (angularStress * 0.1));

    // Normalizacja wektorów emocji
    const joy = Math.min(1.0, Math.max(0.0, smileJoy));
    const liveliness = isSleeping ? 0.08 : Math.min(1.0, Math.max(0.1, smileLiveliness + (isPointerOver ? 0.15 : 0.0)));
    const calm = isSleeping ? 0.95 : Math.max(0.05, 1.0 - (overallStress * 0.85));
    const empathy = Math.min(1.0, this.empathyScore / 100);
    const overallVitality = Math.min(1.0, (joy * 0.35) + (liveliness * 0.25) + (calm * 0.20) + (empathy * 0.20));

    // Wydajność cieniowania futra
    const fps = dt > 0 ? Math.min(60, Math.round(1 / dt)) : 60;
    const frameTimeMs = Math.round(dt * 1000 * 10) / 10;
    const strands = performanceMode ? 18000 : 60000;
    const shells = performanceMode ? 24 : 64;
    const frameStability = Math.min(1.0, Math.max(0.2, fps / 60));
    const gpuMode = !gpuFurEnabled ? 'WebGL Analytical' : (performanceMode ? 'WebGPU 24-Shells (Eco)' : 'WebGPU 64-Shells (HiFi)');

    this.sampleCounter++;
    const snapshot = {
      timestamp: Date.now(),
      sampleIndex: this.sampleCounter,
      physics: {
        inertiaForce: Math.round(inertiaForce * 100) / 100,
        verletStrain: Math.round(verletStrain * 100) / 100,
        shockwave: Math.round(shockwave * 100) / 100,
        angularStress: Math.round(angularStress * 100) / 100,
        overallStress: Math.round(overallStress * 100) / 100
      },
      emotion: {
        joy: Math.round(joy * 100) / 100,
        liveliness: Math.round(liveliness * 100) / 100,
        calm: Math.round(calm * 100) / 100,
        empathy: Math.round(empathy * 100) / 100,
        overallVitality: Math.round(overallVitality * 100) / 100,
        isSleeping: Boolean(isSleeping)
      },
      performance: {
        fps,
        frameTimeMs,
        strands,
        shells,
        frameStability: Math.round(frameStability * 100) / 100,
        gpuMode
      }
    };

    this.latestSnapshot = snapshot;
    this.history.push(snapshot);
    if (this.history.length > this.historyLimit) {
      this.history.shift();
    }

    return snapshot;
  }

  injectStress(amount = 0.65) {
    this.manualStressPulse = Math.min(1.0, this.manualStressPulse + amount);
    this.empathyScore = Math.max(40, this.empathyScore - 2);
    return this.manualStressPulse;
  }

  boostEmpathy(amount = 1.5) {
    this.empathyScore = Math.min(100, this.empathyScore + amount);
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    return this.isPaused;
  }

  getSnapshot() {
    return this.latestSnapshot;
  }

  getHistory() {
    return this.history;
  }

  exportJson() {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({
      exportTime: new Date().toISOString(),
      entity: 'Ekotone (Mochi-Puff)',
      latestSnapshot: this.latestSnapshot,
      historyCount: this.history.length,
      history: this.history
    }, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute('href', dataStr);
    dlAnchorElem.setAttribute('download', `ekotone-vitality-telemetry-${Date.now()}.json`);
    dlAnchorElem.click();
  }
}

export const vitalityEngine = new VitalityEngine();
