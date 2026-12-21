// @ts-nocheck -- TODO: migrate to strict checkJs
// Live Quantum Fur HUD — Compact non-blocking Obsidian telemetry & control bar over the 3D scene
// Aesthetic: Deep Space Obsidian (#07090E), Slate (#0F1522), 1px #1E293B, Phosphor Cyan (#06B6D4) & Amber (#F59E0B)

import { FUR_SIM_REGIMES, quantumController } from '../quantum/quantumTechCatalog.js';
import { getLang, subscribeLang } from '../config/i18n.js';
import { isSingleFeatureQuantumDemo } from '../config/publicReleasePolicy.js';

let hudEl = null;
let rafTimer = null;
let unsubscribeQuantum = null;
let unsubscribeLang = null;
let isMinimized = false;

let hudHooks = {
  onCollapse: null,
  onOpenLab: null,
  onStop: null
};

export function setQuantumFurHudHooks(hooks = {}) {
  hudHooks = { ...hudHooks, ...hooks };
}

function isEn() {
  return getLang() === 'en';
}

function ensureDom() {
  if (hudEl) return hudEl;

  hudEl = document.createElement('section');
  hudEl.id = 'ekotone-quantum-fur-hud';
  hudEl.className = 'qfh-dock';
  hudEl.setAttribute('role', 'region');
  hudEl.setAttribute('aria-label', 'Live Quantum Fur Simulation HUD');
  if (isSingleFeatureQuantumDemo()) {
    hudEl.dataset.singleFeature = '1';
  }
  hudEl.hidden = true;

  hudEl.innerHTML = `
    <div class="qfh-top-row">
      <div class="qfh-brand-status font-mono">
        <span class="qfh-status-text is-coherent" id="qfh-status-badge">● Koherentny</span>
        <span class="qfh-sep">·</span>
        <span class="qfh-kicker" id="qfh-title-label">SYMULACJA FUTRA 3D</span>
      </div>

      <div class="qfh-telemetry-strip font-mono">
        <div class="qfh-metric">
          <span class="qfh-m-key">S_CHSH</span>
          <strong class="qfh-m-val is-cyan" id="qfh-val-chsh">2.828</strong>
        </div>
        <div class="qfh-metric">
          <span class="qfh-m-key">S(ρ)</span>
          <strong class="qfh-m-val" id="qfh-val-ent">1.00</strong>
        </div>
        <div class="qfh-metric">
          <span class="qfh-m-key">T₂</span>
          <strong class="qfh-m-val" id="qfh-val-t2">0 μs</strong>
        </div>
        <div class="qfh-prob-pair" title="Ekotone q0: |0⟩ Cyan / |1⟩ Amber">
          <span class="qfh-m-key">q₀</span>
          <div class="qfh-prob-track">
            <div class="qfh-prob-c" id="qfh-bar-q0-c" style="width:50%"></div>
            <div class="qfh-prob-a" id="qfh-bar-q0-a" style="width:50%"></div>
          </div>
          <span class="qfh-prob-num" id="qfh-num-q0">50%</span>
        </div>
        <div class="qfh-prob-pair" title="Puffik q1: |0⟩ Cyan / |1⟩ Amber">
          <span class="qfh-m-key">q₁</span>
          <div class="qfh-prob-track">
            <div class="qfh-prob-c" id="qfh-bar-q1-c" style="width:50%"></div>
            <div class="qfh-prob-a" id="qfh-bar-q1-a" style="width:50%"></div>
          </div>
          <span class="qfh-prob-num" id="qfh-num-q1">50%</span>
        </div>
      </div>

      <div class="qfh-header-btns">
        ${isSingleFeatureQuantumDemo() ? '' : '<button type="button" class="qfh-btn qfh-btn-sm" id="qfh-btn-open-lab"></button>'}
        <button type="button" class="qfh-btn qfh-btn-icon" id="qfh-btn-minimize" aria-label="Zwiń/rozwiń pasek kwantowy">▾</button>
        ${isSingleFeatureQuantumDemo() ? '' : '<button type="button" class="qfh-btn qfh-btn-icon" id="qfh-btn-close" aria-label="Zatrzymaj symulację kwantową">✕</button>'}
      </div>
    </div>

    <div class="qfh-controls-row" id="qfh-controls-row">
      <button type="button" class="qfh-btn qfh-btn-cyan" id="qfh-btn-toggle-run"></button>

      <div class="qfh-regime-group" id="qfh-regime-group">
        ${FUR_SIM_REGIMES.map(
          (r) => `<button type="button" class="qfh-btn qfh-btn-sm qfh-regime-btn" data-regime="${r.id}"></button>`
        ).join('')}
      </div>

      <label class="qfh-slider-wrap font-mono">
        <span>Ω_R</span>
        <input type="range" id="qfh-rabi-slider" min="0.15" max="2.5" step="0.05" value="0.75">
        <span id="qfh-rabi-val">0.75 Hz</span>
      </label>

      <button type="button" class="qfh-btn qfh-btn-sm" id="qfh-btn-auto-recohere"></button>

      <button type="button" class="qfh-btn qfh-btn-amber" id="qfh-btn-collapse"></button>
    </div>
  `;

  document.body.appendChild(hudEl);

  hudEl.querySelector('#qfh-btn-toggle-run').addEventListener('click', () => {
    const running = quantumController.furSim.running;
    quantumController.setFurSimRunning(!running);
    syncStaticLabels();
    syncTelemetry();
  });

  hudEl.querySelectorAll('.qfh-regime-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const reg = btn.getAttribute('data-regime');
      quantumController.setFurSimRegime(reg);
      syncStaticLabels();
      syncTelemetry();
    });
  });

  const slider = hudEl.querySelector('#qfh-rabi-slider');
  slider.addEventListener('input', () => {
    const val = Number(slider.value);
    quantumController.setFurSimParams({ rabiFreqHz: val });
    const out = hudEl.querySelector('#qfh-rabi-val');
    if (out) out.textContent = `${val.toFixed(2)} Hz`;
  });

  hudEl.querySelector('#qfh-btn-auto-recohere').addEventListener('click', () => {
    const cur = quantumController.furSim.autoRecohere;
    quantumController.setFurSimParams({ autoRecohere: !cur });
    syncStaticLabels();
  });

  hudEl.querySelector('#qfh-btn-collapse').addEventListener('click', () => {
    if (hudHooks.onCollapse) {
      hudHooks.onCollapse('hud');
    } else {
      quantumController.triggerFurCollapse({ source: 'hud' });
    }
    syncTelemetry();
  });

  hudEl.querySelector('#qfh-btn-minimize').addEventListener('click', () => {
    isMinimized = !isMinimized;
    hudEl.classList.toggle('is-minimized', isMinimized);
    const minBtn = hudEl.querySelector('#qfh-btn-minimize');
    if (minBtn) minBtn.textContent = isMinimized ? '▴' : '▾';
  });

  hudEl.querySelector('#qfh-btn-open-lab')?.addEventListener('click', () => {
    hudHooks.onOpenLab?.();
  });

  hudEl.querySelector('#qfh-btn-close')?.addEventListener('click', () => {
    closeQuantumFurHud({ stopSim: true });
    hudHooks.onStop?.();
  });

  unsubscribeQuantum = quantumController.subscribe(() => {
    if (hudEl && !hudEl.hidden) {
      syncStaticLabels();
      syncTelemetry();
    }
  });

  unsubscribeLang = subscribeLang(() => {
    if (hudEl && !hudEl.hidden) {
      syncStaticLabels();
      syncTelemetry();
    }
  });

  return hudEl;
}

function syncStaticLabels() {
  if (!hudEl) return;
  const en = isEn();
  const sim = quantumController.furSim;

  const titleEl = hudEl.querySelector('#qfh-title-label');
  if (titleEl) titleEl.textContent = en ? '3D FUR QUANTUM SIM' : 'SYMULACJA FUTRA 3D';

  const labBtn = hudEl.querySelector('#qfh-btn-open-lab');
  if (labBtn) labBtn.textContent = en ? 'QPU Lab' : 'Konsola QPU';

  const runBtn = hudEl.querySelector('#qfh-btn-toggle-run');
  if (runBtn) {
    runBtn.textContent = sim.running
      ? (en ? '⏸ Pause' : '⏸ Pauza')
      : (en ? '▶ Resume' : '▶ Wznów');
  }

  hudEl.querySelectorAll('.qfh-regime-btn').forEach((btn) => {
    const id = btn.getAttribute('data-regime');
    const reg = FUR_SIM_REGIMES.find((r) => r.id === id);
    if (reg) btn.textContent = en ? reg.shortEn : reg.shortPl;
    btn.classList.toggle('is-active', sim.regime === id);
  });

  const recBtn = hudEl.querySelector('#qfh-btn-auto-recohere');
  if (recBtn) {
    recBtn.textContent = sim.autoRecohere
      ? (en ? 'Auto-Recohere: ON' : 'Rekoherencja: WŁ')
      : (en ? 'Auto-Recohere: OFF' : 'Rekoherencja: WYŁ');
    recBtn.classList.toggle('is-active', sim.autoRecohere);
  }

  const colBtn = hudEl.querySelector('#qfh-btn-collapse');
  if (colBtn) colBtn.textContent = en ? 'Collapse |ψ⟩' : 'Kolaps |ψ⟩';

  const slider = hudEl.querySelector('#qfh-rabi-slider');
  const rabiOut = hudEl.querySelector('#qfh-rabi-val');
  if (slider && document.activeElement !== slider) {
    slider.value = String(sim.rabiFreqHz);
  }
  if (rabiOut) rabiOut.textContent = `${sim.rabiFreqHz.toFixed(2)} Hz`;
}

function syncTelemetry() {
  if (!hudEl || hudEl.hidden) return;
  const en = isEn();
  const snap = quantumController.getFurSimSnapshot();

  const statusEl = hudEl.querySelector('#qfh-status-badge');
  if (statusEl) {
    if (snap.collapsed && snap.collapseOutcome) {
      statusEl.className = 'qfh-status-text is-amber';
      statusEl.textContent = `◆ ${en ? 'Collapsed' : 'Kolaps'} |${snap.collapseOutcome}⟩`;
    } else if (snap.healthStatus === 'DECOHERING') {
      statusEl.className = 'qfh-status-text is-danger';
      statusEl.textContent = `▲ ${en ? 'Decohering' : 'Dekoherecja'}`;
    } else if (snap.healthStatus === 'THERMAL_DRIFT') {
      statusEl.className = 'qfh-status-text is-amber';
      statusEl.textContent = `▲ ${en ? 'Thermal Drift' : 'Dryf Termiczny'}`;
    } else {
      statusEl.className = 'qfh-status-text is-coherent';
      statusEl.textContent = `● ${en ? 'Coherent' : 'Koherentny'}`;
    }
  }

  const chshEl = hudEl.querySelector('#qfh-val-chsh');
  if (chshEl) {
    chshEl.textContent = snap.chshS.toFixed(3);
    chshEl.className = `qfh-m-val ${snap.chshS > 2.0 ? 'is-cyan' : snap.chshS > 0 ? 'is-amber' : 'is-muted'}`;
  }

  const entEl = hudEl.querySelector('#qfh-val-ent');
  if (entEl) entEl.textContent = snap.entanglement.toFixed(2);

  const t2El = hudEl.querySelector('#qfh-val-t2');
  if (t2El) t2El.textContent = `${Math.round(snap.t2Us)} μs`;

  const p0q0Pct = Math.round(snap.p0q0 * 100);
  const p1q0Pct = Math.max(0, 100 - p0q0Pct);
  const b0c = hudEl.querySelector('#qfh-bar-q0-c');
  const b0a = hudEl.querySelector('#qfh-bar-q0-a');
  const n0 = hudEl.querySelector('#qfh-num-q0');
  if (b0c) b0c.style.width = `${p0q0Pct}%`;
  if (b0a) b0a.style.width = `${p1q0Pct}%`;
  if (n0) n0.textContent = `${p0q0Pct}%`;

  const p0q1Pct = Math.round(snap.p0q1 * 100);
  const p1q1Pct = Math.max(0, 100 - p0q1Pct);
  const b1c = hudEl.querySelector('#qfh-bar-q1-c');
  const b1a = hudEl.querySelector('#qfh-bar-q1-a');
  const n1 = hudEl.querySelector('#qfh-num-q1');
  if (b1c) b1c.style.width = `${p0q1Pct}%`;
  if (b1a) b1a.style.width = `${p1q1Pct}%`;
  if (n1) n1.textContent = `${p0q1Pct}%`;

  hudEl.classList.toggle('is-collapsed-flash', snap.collapsePulse > 0.25);
}

export function openQuantumFurHud() {
  const el = ensureDom();
  el.hidden = false;
  syncStaticLabels();
  syncTelemetry();

  if (rafTimer === null) {
    rafTimer = setInterval(syncTelemetry, 90);
  }
}

export function closeQuantumFurHud({ stopSim = false } = {}) {
  if (rafTimer !== null) {
    clearInterval(rafTimer);
    rafTimer = null;
  }
  if (hudEl) {
    hudEl.hidden = true;
  }
  if (stopSim) {
    quantumController.stopFurSimulation();
  }
}

export function isQuantumFurHudOpen() {
  return Boolean(hudEl && !hudEl.hidden);
}

export function flashQuantumFurHudCollapse() {
  syncTelemetry();
}
