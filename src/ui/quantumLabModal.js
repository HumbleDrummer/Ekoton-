// @ts-nocheck -- TODO: migrate to strict checkJs
// QuantumLabModal — Hard Master Architect Quantum Computer & Operations Console
// Aesthetic: Deep Space Obsidian (#07090E), Hairline Slate (#1E293B), Phosphor Cyan (#06B6D4) & Amber (#F59E0B)
// 5 Zakładek: Kokpit QPU & Kriogenika | Edytor Obwodów | Surface Code MWPM | 25 Technologii Przyszłości | Architekt & Symbioza 3D

import {
  QUANTUM_GATE_DEFS,
  QUANTUM_PRESET_CIRCUITS
} from '../quantum/quantumCoreEngine.js';
import {
  QUANTUM_TECH_LAYERS,
  QUANTUM_TECHNOLOGIES,
  QUANTUM_ARCHITECTURE_PRESETS,
  quantumController
} from '../quantum/quantumTechCatalog.js';
import { getLang, subscribeLang } from '../config/i18n.js';
import { publicReleasePolicy } from '../config/publicReleasePolicy.js';

let modalOverlay = null;
let activeTab = 'core'; // 'core' | 'circuits' | 'qec' | 'tech20' | 'architect'
let unsubscribeQuantum = null;
let unsubscribeLang = null;

// Lokalny stan UI
let selectedLayerFilter = 'all';
let techSearchQuery = '';
let selectedTargetQubit = 0;
let selectedControlQubit = 1;
let selectedThetaRad = Math.PI / 2;
let selectedQecPauli = 'X';
let isSynthesizingBlueprint = false;
let lastActionFeedback = '';
let blochRotAngle = 0.42;
let blochRafId = null;

// Callbacki wstrzykiwane przez main.js dla symbiozy 3D/Audio/XP
let runtimeHooks = {
  onMeasureCollapse: null,
  onQuantumAction: null,
  onSummonTwoCreatures: null,
  onLaunchFurSimulation: null,
  onNotify: null
};

export function setQuantumLabHooks(hooks = {}) {
  runtimeHooks = { ...runtimeHooks, ...hooks };
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isEn() {
  return getLang() === 'en';
}

function getTechName(t) {
  return isEn() ? t.nameEn : t.namePl;
}

function getLayerLabel(layerId) {
  const layer = QUANTUM_TECH_LAYERS.find((l) => l.id === layerId);
  if (!layer) return layerId;
  return isEn() ? layer.nameEn : layer.namePl;
}

function getHealthBadge(healthStatus) {
  const en = isEn();
  if (healthStatus === 'COHERENT') {
    return {
      symbol: '●',
      cls: 'is-coherent',
      label: en ? 'Coherent' : 'Koherentny'
    };
  }
  if (healthStatus === 'THERMAL_DRIFT') {
    return {
      symbol: '▲',
      cls: 'is-drift',
      label: en ? 'Thermal Drift' : 'Dryf Termiczny'
    };
  }
  return {
    symbol: '✖',
    cls: 'is-decohering',
    label: en ? 'Decohering' : 'Dekoherencja'
  };
}

export function openQuantumLabModal(initialTab = null) {
  if (initialTab && ['core', 'circuits', 'qec', 'tech20', 'architect'].includes(initialTab)) {
    activeTab = initialTab;
  }

  if (modalOverlay) {
    modalOverlay.hidden = false;
    renderContent();
    startCanvasLoop();
    return;
  }

  modalOverlay = document.createElement('div');
  modalOverlay.id = 'ekotone-quantum-lab-modal';
  modalOverlay.className = 'ql-modal-backdrop';
  modalOverlay.setAttribute('role', 'dialog');
  modalOverlay.setAttribute('aria-modal', 'true');
  modalOverlay.setAttribute('aria-label', 'Ekotone Quantum Computer Hard Master Lab');

  modalOverlay.innerHTML = `
    <div class="ql-modal-shell">
      <header class="ql-modal-header">
        <div class="ql-header-title-block">
          <div class="ql-kicker font-mono">EKOTONE QPU-25 · HARD MASTER QUANTUM ARCHITECT LAB</div>
          <h2 class="ql-modal-title" id="ql-modal-title-text"></h2>
        </div>
        <div class="ql-header-actions">
          <span class="ql-health-indicator font-mono" id="ql-top-health"></span>
          <button type="button" class="ql-close-btn" id="ql-modal-close" aria-label="Zamknij Laboratorium Kwantowe">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </header>

      <div class="ql-telemetry-ribbon font-mono" id="ql-telemetry-ribbon"></div>

      <nav class="ql-tab-bar" role="tablist" id="ql-tab-bar"></nav>

      <div class="ql-modal-body" id="ql-modal-body-container"></div>
    </div>
  `;

  document.body.appendChild(modalOverlay);

  modalOverlay.querySelector('#ql-modal-close').addEventListener('click', closeQuantumLabModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeQuantumLabModal();
  });

  window.addEventListener('keydown', onKeyDown);

  unsubscribeQuantum = quantumController.subscribe(() => {
    if (modalOverlay && !modalOverlay.hidden) {
      const activeEl = document.activeElement;
      const typingInsideInput =
        activeEl &&
        modalOverlay.contains(activeEl) &&
        (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT');
      if (typingInsideInput) {
        updateTelemetryRibbon(quantumController.getSnapshot());
        return;
      }
      renderContent();
    }
  });

  unsubscribeLang = subscribeLang(() => {
    if (modalOverlay && !modalOverlay.hidden) {
      renderContent();
    }
  });

  renderContent();
  startCanvasLoop();
}

export function closeQuantumLabModal() {
  stopCanvasLoop();
  if (modalOverlay) {
    modalOverlay.hidden = true;
  }
}

export function isQuantumLabOpen() {
  return Boolean(modalOverlay && !modalOverlay.hidden);
}

function onKeyDown(e) {
  if (!modalOverlay || modalOverlay.hidden) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeQuantumLabModal();
  }
}

function syncHeaderAndTabs(snap) {
  if (!modalOverlay) return;
  const en = isEn();
  const titleEl = modalOverlay.querySelector('#ql-modal-title-text');
  if (titleEl) {
    titleEl.textContent = en
      ? 'Ekotone Quantum Computer & 25-Tech Hard Master Core'
      : 'Komputer Kwantowy Ekotone · Rdzeń Architekta Hard Master (25 Technologii)';
  }

  const health = getHealthBadge(snap.hardware.healthStatus);
  const topHealthEl = modalOverlay.querySelector('#ql-top-health');
  if (topHealthEl) {
    topHealthEl.className = `ql-health-indicator font-mono ${health.cls}`;
    topHealthEl.textContent = `${health.symbol} ${health.label}`;
  }

  updateTelemetryRibbon(snap);

  const tabs = [
    { id: 'core', pl: 'Kokpit QPU & Kriogenika', en: 'QPU Core & Cryogenics' },
    { id: 'circuits', pl: 'Edytor Obwodów & Stan', en: 'Quantum Circuits (6Q)' },
    { id: 'qec', pl: 'Surface Code & MWPM', en: 'Surface Code QEC' },
    { id: 'tech20', pl: '20 Technologii Przyszłości (25/25)', en: '20 Frontier Techs (25)' },
    { id: 'architect', pl: 'Architekt Gemini & Symbioza 3D', en: 'Architect AI & 3D Symbiosis' }
  ];

  const tabBar = modalOverlay.querySelector('#ql-tab-bar');
  if (tabBar) {
    tabBar.innerHTML = tabs
      .map(
        (tab) => `
          <button type="button" class="ql-tab-btn${tab.id === activeTab ? ' active' : ''}" data-qtab="${tab.id}" role="tab" aria-selected="${tab.id === activeTab}">
            ${esc(en ? tab.en : tab.pl)}
          </button>
        `
      )
      .join('');

    tabBar.querySelectorAll('.ql-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-qtab') || 'core';
        renderContent();
      });
    });
  }
}

function updateTelemetryRibbon(snap) {
  if (!modalOverlay) return;
  const ribbon = modalOverlay.querySelector('#ql-telemetry-ribbon');
  if (!ribbon) return;
  const hw = snap.hardware;
  const en = isEn();
  ribbon.innerHTML = `
    <div class="ql-metric-cell">
      <span class="ql-metric-key">T_mix</span>
      <span class="ql-metric-val">${snap.tempMk.toFixed(1)} mK</span>
    </div>
    <div class="ql-metric-cell">
      <span class="ql-metric-key">T2 COHERENCE</span>
      <span class="ql-metric-val">${hw.t2Us} μs</span>
    </div>
    <div class="ql-metric-cell">
      <span class="ql-metric-key">${en ? '2Q FIDELITY' : 'WIERNOŚĆ 2Q'}</span>
      <span class="ql-metric-val">${hw.fidelity2Q.toFixed(3)}%</span>
    </div>
    <div class="ql-metric-cell">
      <span class="ql-metric-key">LOGICAL p_L</span>
      <span class="ql-metric-val">${hw.logicalErrorRate.toExponential(2)}</span>
    </div>
    <div class="ql-metric-cell">
      <span class="ql-metric-key">${en ? 'COOLING MARGIN' : 'ZAPAS CHŁODZENIA'}</span>
      <span class="ql-metric-val ${hw.coolingMarginUw < 0 ? 'is-danger' : 'is-cyan'}">${hw.coolingMarginUw} μW</span>
    </div>
    <div class="ql-metric-cell">
      <span class="ql-metric-key">DECODER</span>
      <span class="ql-metric-val">${hw.decoderGhz.toFixed(2)} GHz</span>
    </div>
    <div class="ql-metric-cell">
      <span class="ql-metric-key">${en ? 'LOGICAL QUBITS' : 'KUBITY LOGICZNE'}</span>
      <span class="ql-metric-val is-amber">${hw.logicalQubits} qL</span>
    </div>
    <div class="ql-metric-cell">
      <span class="ql-metric-key">TECH MATRIX</span>
      <span class="ql-metric-val">${hw.activeCount}/${hw.totalCount}</span>
    </div>
  `;
}

function renderContent() {
  if (!modalOverlay) return;
  const snap = quantumController.getSnapshot();
  syncHeaderAndTabs(snap);

  const body = modalOverlay.querySelector('#ql-modal-body-container');
  if (!body) return;

  if (activeTab === 'core') {
    body.innerHTML = renderCoreTab(snap);
    bindCoreTabEvents(body, snap);
    drawBlochCanvas();
  } else if (activeTab === 'circuits') {
    body.innerHTML = renderCircuitsTab(snap);
    bindCircuitsTabEvents(body, snap);
    drawProbabilityHistogram(snap);
  } else if (activeTab === 'qec') {
    body.innerHTML = renderQecTab(snap);
    bindQecTabEvents(body);
  } else if (activeTab === 'tech20') {
    body.innerHTML = renderTech20Tab(snap);
    bindTech20TabEvents(body);
  } else if (activeTab === 'architect') {
    body.innerHTML = renderArchitectTab(snap);
    bindArchitectTabEvents(body);
  }
}

// ============================================================================
// TAB 1: KOKPIT QPU, KRIOGENIKA & SFERA BLOCHA
// ============================================================================
function renderCoreTab(snap) {
  const en = isEn();
  const hw = snap.hardware;
  const b0 = snap.blochVectors[0] || { x: 0, y: 0, z: 1, purity: 1, p0: 1, p1: 0, phaseRad: 0 };
  const pillars = QUANTUM_TECHNOLOGIES.filter((t) => t.tier === 'pillar');
  const activeSet = new Set(snap.activeTechIds);
  const hasHiggs = activeSet.has('room_higgs_graphene');

  const cryoStages = [
    { name: '300 K Vacuum Flange', target: '300 K', load: 'Room Interface', pct: 100 },
    { name: '50 K PT1 Shield', target: '48.4 K', load: 'NbTi Loom', pct: 84 },
    { name: '4 K Cryo-CMOS MUX / SFQ', target: '3.92 K', load: `${Math.round(hw.heatLoadUw * 0.4)} mW`, pct: 68 },
    { name: '800 mK Still Stage', target: '780 mK', load: 'He-3 Return', pct: 46 },
    {
      name: hasHiggs ? '15 mK Mixing + Higgs Lock' : 'Mixing Chamber (QPU Die)',
      target: `${snap.tempMk.toFixed(1)} mK`,
      load: `${hw.heatLoadUw} / ${hw.coolingCapacityUw} μW`,
      pct: Math.max(8, Math.min(100, Math.round((hw.heatLoadUw / Math.max(1, hw.coolingCapacityUw)) * 100)))
    }
  ];

  return `
    <div class="ql-launch-bar">
      <div class="ql-launch-meta">
        <span class="ql-launch-title">${en ? '⚛ Live 3D Quantum Fur Superposition & Bell Entanglement' : '⚛ Symulacja Superpozycji i Splątania Futra 3D na Żywo'}</span>
        <span class="ql-launch-sub">${en ? 'Auto-summons Puffik, projects cyan/amber eigenstates & interference fringes onto fur, and opens floating Live HUD.' : 'Automatycznie przywołuje Puffika, włącza dualne barwy |0⟩/|1⟩, prążki interferencyjne, drgania Rabiego oraz pływający pasek HUD.'}</span>
      </div>
      <button type="button" class="ql-btn ql-btn-cyan" id="btn-ql-launch-fur-sim">
        ${en ? 'Launch 3D Fur Simulation' : 'Uruchom Symulację Futra 3D'}
      </button>
    </div>
    <div class="ql-split-grid">
      <div class="ql-panel-col">
        <div class="ql-card">
          <div class="ql-card-head">
            <h3 class="ql-card-title">${en ? 'Live Bloch Sphere · Qubit q0' : 'Sfera Blocha Na Żywo · Kubit q0'}</h3>
            <span class="ql-mono-tag font-mono">|ψ⟩ S(ρ₀) = ${snap.entanglementEntropy.toFixed(3)} ebit</span>
          </div>
          <div class="ql-bloch-wrap">
            <canvas id="ql-bloch-canvas" width="320" height="270"></canvas>
            <div class="ql-bloch-stats font-mono">
              <div><span>⟨X⟩</span><strong>${b0.x.toFixed(3)}</strong></div>
              <div><span>⟨Y⟩</span><strong>${b0.y.toFixed(3)}</strong></div>
              <div><span>⟨Z⟩</span><strong>${b0.z.toFixed(3)}</strong></div>
              <div><span>Tr(ρ²)</span><strong>${b0.purity.toFixed(3)}</strong></div>
              <div><span>P(|0⟩)</span><strong>${(b0.p0 * 100).toFixed(1)}%</strong></div>
              <div><span>P(|1⟩)</span><strong>${(b0.p1 * 100).toFixed(1)}%</strong></div>
            </div>
          </div>
          <div class="ql-quick-gate-row">
            <span class="ql-inline-label font-mono">${en ? 'Pulse q0:' : 'Impuls q0:'}</span>
            ${['H', 'X', 'Y', 'Z', 'S', 'T'].map((g) => `<button type="button" class="ql-btn ql-btn-sm ql-quick-q0-gate" data-gate="${g}">${g}</button>`).join('')}
            <button type="button" class="ql-btn ql-btn-sm ql-btn-amber" id="btn-ql-core-measure">${en ? 'Measure' : 'Pomiar'}</button>
          </div>
        </div>

        <div class="ql-card">
          <div class="ql-card-head">
            <h3 class="ql-card-title">${en ? 'Dilution Cryostat Thermal Stack' : 'Stos Termiczny Kriostatu Rozcieńczalnikowego'}</h3>
            <span class="ql-mono-tag font-mono">T1 = ${hw.t1Us} μs</span>
          </div>
          <div class="ql-cryo-stack">
            ${cryoStages.map((s) => `
              <div class="ql-cryo-stage">
                <div class="ql-cryo-row font-mono">
                  <span>${esc(s.name)}</span>
                  <span class="ql-cryo-meta">${esc(s.target)} · ${esc(s.load)}</span>
                </div>
                <div class="ql-progress-track">
                  <div class="ql-progress-fill" style="width:${s.pct}%"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="ql-panel-col">
        <div class="ql-card">
          <div class="ql-card-head">
            <h3 class="ql-card-title">${en ? 'Cryogenic Control & Architecture Presets' : 'Sterowanie Kriogeniczne & Presety Architektury'}</h3>
          </div>
          <div class="ql-slider-group">
            <label class="ql-slider-label">
              <span>${en ? 'Mixing Chamber Temperature (T_mix)' : 'Temperatura Komory Mieszającej (T_mix)'}</span>
              <strong class="font-mono" id="ql-temp-readout">${snap.tempMk.toFixed(1)} mK</strong>
            </label>
            <input type="range" id="ql-temp-slider" min="4" max="300" step="0.5" value="${snap.tempMk}">
          </div>
          <div class="ql-slider-group">
            <label class="ql-slider-label">
              <span>${en ? 'Environmental Decoherence Noise Floor' : 'Poziom Szumu Dekoherencji Otoczenia'}</span>
              <strong class="font-mono" id="ql-noise-readout">${(snap.noiseLevel * 100).toFixed(1)}%</strong>
            </label>
            <input type="range" id="ql-noise-slider" min="0" max="0.4" step="0.005" value="${snap.noiseLevel}">
          </div>

          <div class="ql-preset-arch-grid">
            ${QUANTUM_ARCHITECTURE_PRESETS.map((p) => `
              <button type="button" class="ql-btn ql-arch-preset-btn" data-arch-id="${p.id}">
                ${esc(en ? p.nameEn : p.namePl)}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="ql-card">
          <div class="ql-card-head">
            <h3 class="ql-card-title">${en ? '5 Core Quantum Hardware Pillars' : '5 Podstawowych Filarów Rdzenia QPU'}</h3>
            <span class="ql-mono-tag font-mono">${hw.activePillars}/5</span>
          </div>
          <div class="ql-pillars-list">
            ${pillars.map((tech) => {
              const active = activeSet.has(tech.id);
              return `
                <div class="ql-pillar-item ${active ? 'is-active' : ''}">
                  <div class="ql-pillar-main">
                    <div class="ql-pillar-title">${esc(getTechName(tech))}</div>
                    <div class="ql-pillar-eq font-mono">${esc(tech.equation)}</div>
                    <div class="ql-pillar-desc">${esc(en ? tech.mechanismEn : tech.mechanismPl)}</div>
                  </div>
                  <button type="button" class="ql-btn ql-btn-sm ql-toggle-tech-btn ${active ? 'is-on' : ''}" data-tech-id="${tech.id}">
                    ${active ? (en ? 'ACTIVE' : 'AKTYWNA') : (en ? 'ENABLE' : 'WŁĄCZ')}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindCoreTabEvents(body, snap) {
  body.querySelector('#btn-ql-launch-fur-sim')?.addEventListener('click', () => {
    closeQuantumLabModal();
    runtimeHooks.onLaunchFurSimulation?.({ regime: 'bell_entanglement' });
  });

  body.querySelectorAll('.ql-quick-q0-gate').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gate = btn.getAttribute('data-gate');
      quantumController.addGate({ gate, target: 0 });
      runtimeHooks.onQuantumAction?.({ type: 'gate', gate });
    });
  });

  body.querySelector('#btn-ql-core-measure')?.addEventListener('click', () => {
    const res = quantumController.measureOnce();
    lastActionFeedback = `${isEn() ? 'Wavefunction collapsed to' : 'Kolaps funkcji falowej do'} |${res.bitstring}⟩`;
    runtimeHooks.onMeasureCollapse?.(res);
  });

  const tempSlider = body.querySelector('#ql-temp-slider');
  const tempOut = body.querySelector('#ql-temp-readout');
  if (tempSlider) {
    tempSlider.addEventListener('input', () => {
      const val = Number(tempSlider.value);
      if (tempOut) tempOut.textContent = `${val.toFixed(1)} mK`;
      quantumController.setCryoParams({ tempMk: val });
    });
  }

  const noiseSlider = body.querySelector('#ql-noise-slider');
  const noiseOut = body.querySelector('#ql-noise-readout');
  if (noiseSlider) {
    noiseSlider.addEventListener('input', () => {
      const val = Number(noiseSlider.value);
      if (noiseOut) noiseOut.textContent = `${(val * 100).toFixed(1)}%`;
      quantumController.setCryoParams({ noiseLevel: val });
    });
  }

  body.querySelectorAll('.ql-arch-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-arch-id');
      quantumController.applyArchitecturePreset(id);
      runtimeHooks.onQuantumAction?.({ type: 'arch_preset', id });
    });
  });

  body.querySelectorAll('.ql-toggle-tech-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-tech-id');
      quantumController.toggleTechnology(id);
      runtimeHooks.onQuantumAction?.({ type: 'toggle_tech', id });
    });
  });
}

// ============================================================================
// TAB 2: WIELOKUBITOWY EDYTOR OBWODÓW (1–6 QUBITS / 64 AMPLITUDES)
// ============================================================================
function renderCircuitsTab(snap) {
  const en = isEn();
  const nq = snap.numQubits;
  if (selectedTargetQubit >= nq) selectedTargetQubit = 0;
  if (selectedControlQubit >= nq) selectedControlQubit = Math.max(0, nq - 1);

  const singleGates = ['H', 'X', 'Y', 'Z', 'S', 'T', 'RX', 'RY', 'RZ'];
  const multiGates = ['CNOT', 'CZ', 'CRZ', 'SWAP', 'CCX'];

  return `
    <div class="ql-stack">
      <div class="ql-card">
        <div class="ql-card-head">
          <h3 class="ql-card-title">${en ? 'Register Size & Quantum Algorithm Presets' : 'Rejestr Kubitów & Algorytmy Wzorcowe'}</h3>
          <span class="ql-mono-tag font-mono">C^${1 << nq} (${1 << nq} ${en ? 'states' : 'stanów'}) · S(ρ) = ${snap.entanglementEntropy.toFixed(4)} ebit</span>
        </div>

        <div class="ql-circuit-top-controls">
          <div class="ql-qubit-selector">
            <span class="ql-inline-label font-mono">${en ? 'Qubits:' : 'Kubity:'}</span>
            ${[1, 2, 3, 4, 5, 6].map((n) => `
              <button type="button" class="ql-btn ql-btn-sm ql-qubit-cnt-btn ${nq === n ? 'is-on' : ''}" data-nq="${n}">${n}Q</button>
            `).join('')}
          </div>

          <div class="ql-preset-circuits-row">
            ${QUANTUM_PRESET_CIRCUITS.map((p) => `
              <button type="button" class="ql-btn ql-btn-sm ql-circuit-preset-btn ${snap.activePresetId === p.id ? 'is-on' : ''}" data-preset-id="${p.id}">
                ${esc(en ? p.nameEn : p.namePl)}
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="ql-card">
        <div class="ql-card-head">
          <h3 class="ql-card-title">${en ? 'Unitary Gate Injector & Timeline' : 'Iniektor Bramek Unitarnych & Oś Czasu'}</h3>
          <div class="ql-btn-group">
            <button type="button" class="ql-btn ql-btn-sm ql-btn-amber" id="btn-ql-measure">${en ? 'Measure (1 Shot)' : 'Pomiar (Kolaps)'}</button>
            <button type="button" class="ql-btn ql-btn-sm" id="btn-ql-sample">${en ? 'Sample 1024 Shots' : 'Próbkuj 1024 Rzuty'}</button>
            <button type="button" class="ql-btn ql-btn-sm ql-btn-danger" id="btn-ql-clear-circuit">${en ? 'Clear' : 'Wyczyść'}</button>
          </div>
        </div>

        <div class="ql-gate-targeting font-mono">
          <label>${en ? 'Target q:' : 'Cel q:'}
            <select id="ql-sel-target">
              ${Array.from({ length: nq }, (_, i) => `<option value="${i}" ${i === selectedTargetQubit ? 'selected' : ''}>q${i}</option>`).join('')}
            </select>
          </label>
          <label>${en ? 'Control c:' : 'Sterujący c:'}
            <select id="ql-sel-control" ${nq < 2 ? 'disabled' : ''}>
              ${Array.from({ length: nq }, (_, i) => `<option value="${i}" ${i === selectedControlQubit ? 'selected' : ''}>q${i}</option>`).join('')}
            </select>
          </label>
          <label>θ (rad):
            <select id="ql-sel-theta">
              <option value="${Math.PI / 4}" ${Math.abs(selectedThetaRad - Math.PI / 4) < 0.05 ? 'selected' : ''}>π/4</option>
              <option value="${Math.PI / 2}" ${Math.abs(selectedThetaRad - Math.PI / 2) < 0.05 ? 'selected' : ''}>π/2</option>
              <option value="${Math.PI}" ${Math.abs(selectedThetaRad - Math.PI) < 0.05 ? 'selected' : ''}>π</option>
              <option value="${Math.PI / 8}" ${Math.abs(selectedThetaRad - Math.PI / 8) < 0.05 ? 'selected' : ''}>π/8</option>
            </select>
          </label>
        </div>

        <div class="ql-gate-palette">
          ${singleGates.map((g) => `<button type="button" class="ql-btn ql-btn-sm ql-add-gate-btn" data-gate="${g}" title="${esc(en ? QUANTUM_GATE_DEFS[g].descEn : QUANTUM_GATE_DEFS[g].descPl)}">${g}</button>`).join('')}
          <span class="ql-palette-sep"></span>
          ${multiGates.map((g) => {
            const disabled = (g === 'CCX' && nq < 3) || (g !== 'CCX' && nq < 2);
            return `<button type="button" class="ql-btn ql-btn-sm ql-add-gate-btn" data-gate="${g}" ${disabled ? 'disabled' : ''} title="${esc(en ? QUANTUM_GATE_DEFS[g].descEn : QUANTUM_GATE_DEFS[g].descPl)}">${g}</button>`;
          }).join('')}
        </div>

        <div class="ql-gate-timeline" id="ql-gate-timeline">
          ${snap.circuitGates.length === 0
            ? `<div class="ql-empty-inline">${en ? 'Empty circuit |0...0⟩ — click gates above or choose a preset.' : 'Pusty obwód |0...0⟩ — dodaj bramki powyżej lub wybierz algorytm.'}</div>`
            : snap.circuitGates.map((op, idx) => {
                const desc = op.control !== undefined
                  ? (op.control2 !== undefined ? `${op.gate}(q${op.control},q${op.control2}→q${op.target})` : `${op.gate}(q${op.control}→q${op.target})`)
                  : (op.theta !== undefined ? `${op.gate}(q${op.target}, ${(op.theta / Math.PI).toFixed(2)}π)` : `${op.gate}(q${op.target})`);
                return `<button type="button" class="ql-gate-chip font-mono" data-gate-idx="${idx}" title="${en ? 'Click to remove gate' : 'Kliknij, aby usunąć bramkę'}">${esc(desc)} ×</button>`;
              }).join('')}
        </div>
      </div>

      <div class="ql-split-grid">
        <div class="ql-card">
          <div class="ql-card-head">
            <h3 class="ql-card-title">${en ? 'Statevector Probability Distribution |αᵢ|²' : 'Rozkład Prawdopodobieństwa Stanów Bazowych |αᵢ|²'}</h3>
            <span class="ql-mono-tag font-mono">${snap.circuitGates.length} ${en ? 'gates' : 'bramek'}</span>
          </div>
          <canvas id="ql-prob-canvas" width="520" height="220"></canvas>
        </div>

        <div class="ql-card">
          <div class="ql-card-head">
            <h3 class="ql-card-title">${en ? 'Measurement & Shot Readout' : 'Wynik Pomiaru & Rozkład Próbkowania'}</h3>
          </div>
          <div class="ql-measurement-box font-mono">
            ${snap.lastMeasurement
              ? `<div class="ql-collapse-banner">${en ? 'COLLAPSED STATE:' : 'SKOLAPSOWANY STAN:'} <strong>|${esc(snap.lastMeasurement.bitstring)}⟩</strong> (p = ${(snap.lastMeasurement.probability * 100).toFixed(2)}%)</div>`
              : `<div class="ql-muted-line">${esc(lastActionFeedback || (en ? 'State is coherent in superposition. Click Measure or Sample.' : 'Stan w koherentnej superpozycji. Kliknij Pomiar lub Próbkuj 1024 Rzuty.'))}</div>`}
            ${snap.lastShots && snap.lastShots.length > 0
              ? `<div class="ql-shots-table">
                  ${snap.lastShots.slice(0, 8).map((s) => `
                    <div class="ql-shot-row">
                      <span>|${esc(s.bitstring)}⟩</span>
                      <div class="ql-shot-bar-wrap"><div class="ql-shot-bar" style="width:${Math.round(s.ratio * 100)}%"></div></div>
                      <span>${s.count} (${(s.ratio * 100).toFixed(1)}%)</span>
                    </div>
                  `).join('')}
                </div>`
              : ''}
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindCircuitsTabEvents(body, snap) {
  body.querySelectorAll('.ql-qubit-cnt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      quantumController.setNumQubits(Number(btn.getAttribute('data-nq')));
    });
  });

  body.querySelectorAll('.ql-circuit-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-preset-id');
      quantumController.loadCircuitPreset(id);
      runtimeHooks.onQuantumAction?.({ type: 'circuit_preset', id });
    });
  });

  body.querySelector('#ql-sel-target')?.addEventListener('change', (e) => {
    selectedTargetQubit = Number(e.target.value) || 0;
  });
  body.querySelector('#ql-sel-control')?.addEventListener('change', (e) => {
    selectedControlQubit = Number(e.target.value) || 0;
  });
  body.querySelector('#ql-sel-theta')?.addEventListener('change', (e) => {
    selectedThetaRad = Number(e.target.value) || Math.PI / 2;
  });

  body.querySelectorAll('.ql-add-gate-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gate = btn.getAttribute('data-gate');
      const def = QUANTUM_GATE_DEFS[gate];
      const op = { gate, target: selectedTargetQubit };
      if (def?.category === 'two' || def?.category === 'two_param') {
        op.control = selectedControlQubit === selectedTargetQubit
          ? (selectedTargetQubit + 1) % snap.numQubits
          : selectedControlQubit;
      }
      if (def?.category === 'three') {
        const qList = Array.from({ length: snap.numQubits }, (_, i) => i).filter((i) => i !== selectedTargetQubit);
        op.control = qList[0] ?? 0;
        op.control2 = qList[1] ?? 1;
      }
      if (def?.params === 1) {
        op.theta = selectedThetaRad;
      }
      quantumController.addGate(op);
      runtimeHooks.onQuantumAction?.({ type: 'gate', gate });
    });
  });

  body.querySelectorAll('.ql-gate-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const idx = Number(chip.getAttribute('data-gate-idx'));
      quantumController.removeGate(idx);
    });
  });

  body.querySelector('#btn-ql-clear-circuit')?.addEventListener('click', () => {
    quantumController.clearCircuit();
  });

  body.querySelector('#btn-ql-measure')?.addEventListener('click', () => {
    const res = quantumController.measureOnce();
    lastActionFeedback = `${isEn() ? 'Collapsed to' : 'Kolaps pomiaru do'} |${res.bitstring}⟩`;
    runtimeHooks.onMeasureCollapse?.(res);
  });

  body.querySelector('#btn-ql-sample')?.addEventListener('click', () => {
    quantumController.sampleShots(1024);
    runtimeHooks.onQuantumAction?.({ type: 'sample_shots' });
  });
}

// ============================================================================
// TAB 3: SURFACE CODE ERROR CORRECTION & DEKODER MWPM
// ============================================================================
function renderQecTab(snap) {
  const en = isEn();
  const sc = snap.surfaceCode;
  const d = sc.distance;

  const gridCells = [];
  for (let r = 0; r < d; r++) {
    for (let c = 0; c < d; c++) {
      const idx = r * d + c;
      const hasX = sc.xErrors[idx] === 1;
      const hasZ = sc.zErrors[idx] === 1;
      const errLabel = hasX && hasZ ? 'Y' : hasX ? 'X' : hasZ ? 'Z' : 'I';
      gridCells.push(`
        <button type="button" class="ql-qec-qubit ${errLabel !== 'I' ? `has-err err-${errLabel}` : ''}" data-r="${r}" data-c="${c}">
          <span class="ql-qec-coord font-mono">D(${r},${c})</span>
          <strong class="font-mono">${errLabel === 'I' ? '○' : errLabel}</strong>
        </button>
      `);
    }
  }

  return `
    <div class="ql-split-grid">
      <div class="ql-card">
        <div class="ql-card-head">
          <h3 class="ql-card-title">${en ? `Planar Surface Code Lattice (d = ${d})` : `Krata Surface Code (dystans d = ${d})`}</h3>
          <span class="ql-mono-tag font-mono">${sc.syndromes.activeCount} ${en ? 'active syndromes' : 'aktywnych syndromów'}</span>
        </div>

        <div class="ql-qec-toolbar">
          <div class="ql-btn-group">
            ${[3, 5, 7].map((dist) => `<button type="button" class="ql-btn ql-btn-sm ql-qec-dist-btn ${d === dist ? 'is-on' : ''}" data-dist="${dist}">d = ${dist}</button>`).join('')}
          </div>
          <div class="ql-btn-group">
            ${['X', 'Z', 'Y'].map((p) => `<button type="button" class="ql-btn ql-btn-sm ql-qec-pauli-btn ${selectedQecPauli === p ? 'is-on' : ''}" data-pauli="${p}">${en ? 'Inject' : 'Wstrzyknij'} ${p}</button>`).join('')}
          </div>
        </div>

        <div class="ql-qec-grid" style="grid-template-columns: repeat(${d}, minmax(0, 1fr));">
          ${gridCells.join('')}
        </div>

        <div class="ql-qec-actions">
          <button type="button" class="ql-btn ql-btn-amber" id="btn-ql-burst">${en ? 'Inject Thermal Burst' : 'Wstrzyknij Impuls Termiczny'}</button>
          <button type="button" class="ql-btn ql-btn-cyan" id="btn-ql-mwpm">${en ? 'Run MWPM Decoder' : 'Uruchom Dekoder MWPM'}</button>
          <button type="button" class="ql-btn" id="btn-ql-qec-reset">${en ? 'Reset Patch' : 'Resetuj Kratę'}</button>
        </div>
      </div>

      <div class="ql-panel-col">
        <div class="ql-card">
          <div class="ql-card-head">
            <h3 class="ql-card-title">${en ? 'Stabilizer Parity & Logical Observable' : 'Parzystość Stabilizatorów & Stan Logiczny'}</h3>
          </div>
          <div class="ql-qec-metrics font-mono">
            <div><span>${en ? 'Logical Observable X_L / Z_L:' : 'Obserwabla Logiczna X_L / Z_L:'}</span>
              <strong class="${sc.logical.failed ? 'is-danger' : 'is-coherent'}">
                ${sc.logical.failed ? (en ? '✖ LOGICAL ERROR' : '✖ BŁĄD LOGICZNY') : (en ? '● CLEAN LOGICAL |0⟩_L' : '● CZYSTY STAN |0⟩_L')}
              </strong>
            </div>
            <div><span>${en ? 'Z-Stabilizer Defects (X-err):' : 'Defekty Stabilizatorów Z (błędy X):'}</span>
              <strong>${sc.syndromes.zSyndromes.filter((s) => s.active).map((s) => `(${s.r},${s.c})`).join(', ') || '0'}</strong>
            </div>
            <div><span>${en ? 'X-Stabilizer Defects (Z-err):' : 'Defekty Stabilizatorów X (błędy Z):'}</span>
              <strong>${sc.syndromes.xSyndromes.filter((s) => s.active).map((s) => `(${s.r},${s.c})`).join(', ') || '0'}</strong>
            </div>
            <div><span>${en ? 'Corrected Cycles / Failures:' : 'Skorygowane Cykle / Porażki:'}</span>
              <strong>${sc.totalCorrected} / ${sc.logicalFailures}</strong>
            </div>
          </div>
        </div>

        <div class="ql-card">
          <div class="ql-card-head">
            <h3 class="ql-card-title">${en ? 'MWPM Decoder Execution Log' : 'Dziennik Parowania Grafowego MWPM'}</h3>
          </div>
          <div class="ql-decoder-log font-mono">
            ${sc.lastDecoderLog.length === 0
              ? `<div>${en ? 'Click any data qubit D(r,c) or Inject Thermal Burst, then run MWPM.' : 'Kliknij dowolny kubit danych D(r,c) lub Impuls Termiczny i uruchom dekoder MWPM.'}</div>`
              : sc.lastDecoderLog.map((line) => `<div>› ${esc(line)}</div>`).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindQecTabEvents(body) {
  body.querySelectorAll('.ql-qec-dist-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      quantumController.setCodeDistance(Number(btn.getAttribute('data-dist')));
    });
  });

  body.querySelectorAll('.ql-qec-pauli-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedQecPauli = btn.getAttribute('data-pauli') || 'X';
      renderContent();
    });
  });

  body.querySelectorAll('.ql-qec-qubit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const r = Number(btn.getAttribute('data-r'));
      const c = Number(btn.getAttribute('data-c'));
      quantumController.injectSurfaceError(r, c, selectedQecPauli);
    });
  });

  body.querySelector('#btn-ql-burst')?.addEventListener('click', () => {
    quantumController.injectThermalBurst();
    runtimeHooks.onQuantumAction?.({ type: 'qec_burst' });
  });

  body.querySelector('#btn-ql-mwpm')?.addEventListener('click', () => {
    quantumController.runSurfaceDecoder();
    runtimeHooks.onQuantumAction?.({ type: 'qec_decode' });
  });

  body.querySelector('#btn-ql-qec-reset')?.addEventListener('click', () => {
    quantumController.resetSurfacePatch();
  });
}

// ============================================================================
// TAB 4: KATALOG 25 TECHNOLOGII (5 FILARÓW + 20 TECHNOLOGII PRZYSZŁOŚCI)
// ============================================================================
function renderTech20Tab(snap) {
  const en = isEn();
  const activeSet = new Set(snap.activeTechIds);
  const q = techSearchQuery.trim().toLowerCase();

  const filtered = QUANTUM_TECHNOLOGIES.filter((tech) => {
    if (selectedLayerFilter !== 'all' && tech.layer !== selectedLayerFilter) return false;
    if (!q) return true;
    return (
      tech.namePl.toLowerCase().includes(q) ||
      tech.nameEn.toLowerCase().includes(q) ||
      tech.equation.toLowerCase().includes(q) ||
      tech.mechanismPl.toLowerCase().includes(q) ||
      tech.mechanismEn.toLowerCase().includes(q)
    );
  });

  return `
    <div class="ql-stack">
      <div class="ql-card">
        <div class="ql-tech-controls">
          <div class="ql-layer-filters">
            ${QUANTUM_TECH_LAYERS.map((layer) => `
              <button type="button" class="ql-btn ql-btn-sm ql-layer-btn ${selectedLayerFilter === layer.id ? 'is-on' : ''}" data-layer="${layer.id}">
                ${esc(en ? layer.nameEn : layer.namePl)}
              </button>
            `).join('')}
          </div>
          <div class="ql-tech-actions">
            <input type="search" id="ql-tech-search" class="ql-input" placeholder="${en ? 'Filter 25 technologies, formulas...' : 'Filtruj 25 technologii, równania...'}" value="${esc(techSearchQuery)}">
            <button type="button" class="ql-btn ql-btn-cyan" id="btn-ql-activate-all">${en ? 'Activate All 25' : 'Aktywuj Wszystkie 25'}</button>
          </div>
        </div>
      </div>

      <div class="ql-tech-grid">
        ${filtered.map((tech) => {
          const active = activeSet.has(tech.id);
          const missingDeps = tech.dependencies.filter((depId) => !activeSet.has(depId));
          const depNames = missingDeps.map((depId) => {
            const dep = QUANTUM_TECHNOLOGIES.find((t) => t.id === depId);
            return dep ? getTechName(dep).slice(0, 28) : depId;
          });
          const e = tech.effects;
          return `
            <article class="ql-tech-card ${active ? 'is-active' : ''}" data-tier="${tech.tier}" data-tech-id="${tech.id}">
              <div class="ql-tech-card-top">
                <span class="ql-tech-layer-tag font-mono">${esc(getLayerLabel(tech.layer))}</span>
                <button type="button" class="ql-btn ql-btn-sm ql-toggle-tech-card-btn ${active ? 'is-on' : ''}" data-tech-id="${tech.id}">
                  ${active ? (en ? 'ACTIVE' : 'AKTYWNA') : (en ? 'ENABLE' : 'WŁĄCZ')}
                </button>
              </div>
              <h4 class="ql-tech-title">${esc(getTechName(tech))}</h4>
              <code class="ql-tech-eq font-mono">${esc(tech.equation)}</code>
              <p class="ql-tech-desc">${esc(en ? tech.mechanismEn : tech.mechanismPl)}</p>
              <div class="ql-tech-req">
                <strong>${en ? 'Req:' : 'Wymogi:'}</strong> ${esc(en ? tech.requirementsEn : tech.requirementsPl)}
              </div>
              <div class="ql-tech-footer font-mono">
                <span>T2×${e.t2Mult} · -${Math.round(e.errorReduction * 100)}% err · ΔQ ${e.heatLoadDeltaUw >= 0 ? '+' : ''}${e.heatLoadDeltaUw}μW</span>
                <span class="${missingDeps.length ? 'is-drift' : 'is-coherent'}">
                  ${missingDeps.length ? `▲ ${en ? 'Req:' : 'Wymaga:'} ${esc(depNames.join(', '))}` : (en ? '● Unlocked' : '● Gotowa')}
                </span>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function bindTech20TabEvents(body) {
  body.querySelectorAll('.ql-layer-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedLayerFilter = btn.getAttribute('data-layer') || 'all';
      renderContent();
    });
  });

  const searchInput = body.querySelector('#ql-tech-search');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      techSearchQuery = searchInput.value;
      const pos = searchInput.selectionStart;
      renderContent();
      const refreshed = modalOverlay?.querySelector('#ql-tech-search');
      if (refreshed) {
        refreshed.focus();
        if (typeof pos === 'number') refreshed.setSelectionRange(pos, pos);
      }
    });
  }

  body.querySelector('#btn-ql-activate-all')?.addEventListener('click', () => {
    quantumController.activateAllTechnologies();
    runtimeHooks.onQuantumAction?.({ type: 'activate_all_25' });
  });

  body.querySelectorAll('.ql-toggle-tech-card-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-tech-id');
      quantumController.toggleTechnology(id);
      runtimeHooks.onQuantumAction?.({ type: 'toggle_tech', id });
    });
  });
}

// ============================================================================
// TAB 5: ARCHITEKT GEMINI & SYMBIOZA ZE SCENĄ 3D EKOTONE
// ============================================================================
function renderArchitectTab(snap) {
  const en = isEn();
  const sym = snap.symbiosis;
  const geminiAllowed = !publicReleasePolicy.isPublicLockActive() || publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge');

  const symItems = [
    {
      key: 'furModulation',
      titlePl: 'Modulacja Fazy Futerka 3D Ekotone',
      titleEn: '3D Fur Phase & Superposition Modulation',
      descPl: 'Amplituda superpozycji i entropia splątania modulują blask końcówek włosa oraz falę plazmową Ekotone.',
      descEn: 'Superposition amplitude and entanglement entropy modulate Ekotone fur shimmer and plasma waves.'
    },
    {
      key: 'bellTether3D',
      titlePl: 'Most Splątania Bella 3D (Ekotone ↔ Puffik)',
      titleEn: '3D Bell Optical Tether (Ekotone ↔ Puffik)',
      descPl: 'Renderuje świetlistą nić kwantową między Ekotone a Małym Puffikiem, gdy oba stworki są na scenie.',
      descEn: 'Renders a live quantum photon tether between Ekotone and Mini Puffik when both creatures are active.'
    },
    {
      key: 'collapseAudio',
      titlePl: 'Syntezator Akordów Kolapsu (Web Audio)',
      titleEn: 'Quantum Collapse Harmonic Synth (Web Audio)',
      descPl: 'Pomiar stanu kwantowego generuje czysty akord harmoniczny Web Audio i impuls kinetyczny boopShockwave.',
      descEn: 'Wavefunction collapse triggers a procedural Web Audio chord and 3D boopShockwave pulse.'
    },
    {
      key: 'grantXp',
      titlePl: 'Ewolucja Mowy Ekotone z Badań Kwantowych',
      titleEn: 'Award Ekotone Speech Evolution XP',
      descPl: 'Eksperymenty kwantowe i aktywacja technologii przyszłości przyznają XP w module ewolucji głosu.',
      descEn: 'Quantum circuits and frontier hardware activations award Ekotone Voice Evolution XP.'
    }
  ];

  const quickGoals = en
    ? [
        'Design a 1000-logical-qubit fault-tolerant processor using qLDPC + Cryo-SFQ',
        'Eliminate thermal decoherence at 4 mK with Landauer-Zero & Maxwell Demon Cooler',
        'Synthesize Ekotone-Puffik Bell optical tether blueprint'
      ]
    : [
        'Zaprojektuj procesor 1000 kubitów logicznych na kodach qLDPC i dekoderze Krio-SFQ',
        'Zredukuj rozpraszanie ciepła w 4 mK przez Logikę Landauer-Zero i Demona Maxwella',
        'Opracuj architekturę optycznego splątania Ekotone ↔ Puffik o zerowej dyspersji'
      ];

  return `
    <div class="ql-split-grid">
      <div class="ql-card">
        <div class="ql-card-head">
          <h3 class="ql-card-title">${en ? 'Ekotone 3D & Neuro-Voice Symbiosis' : 'Symbioza Komputera Kwantowego ze Sceną 3D'}</h3>
        </div>
        <div class="ql-symbiosis-list">
          ${symItems.map((item) => {
            const on = Boolean(sym[item.key]);
            return `
              <div class="ql-symbiosis-row">
                <div>
                  <div class="ql-pillar-title">${esc(en ? item.titleEn : item.titlePl)}</div>
                  <div class="ql-pillar-desc">${esc(en ? item.descEn : item.descPl)}</div>
                </div>
                <button type="button" class="ql-btn ql-btn-sm ql-sym-toggle-btn ${on ? 'is-on' : ''}" data-sym-key="${item.key}">
                  ${on ? (en ? 'ON' : 'WŁ') : (en ? 'OFF' : 'WYŁ')}
                </button>
              </div>
            `;
          }).join('')}
        </div>
        <div class="ql-sym-actions">
          <button type="button" class="ql-btn ql-btn-cyan" id="btn-ql-arch-launch-fur-sim">
            ${en ? 'Launch Live 3D Fur Simulation' : 'Uruchom Symulację Futra 3D'}
          </button>
          <button type="button" class="ql-btn" id="btn-ql-summon-two">
            ${en ? 'Summon Puffik (2 Creatures)' : 'Przywołaj Puffika (2 Stworki)'}
          </button>
        </div>
      </div>

      <div class="ql-card">
        <div class="ql-card-head">
          <h3 class="ql-card-title">${en ? 'Hard Master Architect Console' : 'Konsola Architekta QPU Hard Master'}</h3>
          <span class="ql-mono-tag font-mono">${geminiAllowed ? 'gemini-4-hydrogen' : 'LOCAL ARCHITECT'}</span>
        </div>

        <form id="ql-architect-form" class="ql-architect-form">
          <input type="text" id="ql-architect-prompt" class="ql-input" placeholder="${en ? 'Describe quantum hardware target or bottleneck...' : 'Opisz cel architektury kwantowej lub wąskie gardło...'}" autocomplete="off">
          <button type="submit" class="ql-btn ql-btn-cyan" id="btn-ql-synthesize" ${isSynthesizingBlueprint ? 'disabled' : ''}>
            ${isSynthesizingBlueprint ? (en ? 'Synthesizing...' : 'Synteza...') : (en ? 'Synthesize Blueprint' : 'Generuj Projekt')}
          </button>
        </form>

        <div class="ql-quick-prompts">
          ${quickGoals.map((g) => `<button type="button" class="ql-btn ql-btn-sm ql-quick-goal-btn" data-goal="${esc(g)}">${esc(g.slice(0, 56))}…</button>`).join('')}
        </div>

        <div class="ql-blueprint-feed" id="ql-blueprint-feed">
          ${snap.architectHistory.length === 0
            ? `<div class="ql-empty-inline">${en ? 'Enter a design objective above to synthesize a Hard Master QPU specification.' : 'Wpisz cel projektowy powyżej, aby wygenerować specyfikację Hard Master QPU.'}</div>`
            : snap.architectHistory.map((entry) => `
                <article class="ql-blueprint-card">
                  <div class="ql-blueprint-meta font-mono">
                    <span>${esc(entry.source)}</span>
                    <span>${new Date(entry.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <pre class="ql-blueprint-text">${esc(entry.text)}</pre>
                </article>
              `).join('')}
        </div>
      </div>
    </div>
  `;
}

function bindArchitectTabEvents(body) {
  body.querySelectorAll('.ql-sym-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-sym-key');
      const cur = quantumController.state.symbiosis[key];
      quantumController.setSymbiosis({ [key]: !cur });
    });
  });

  body.querySelector('#btn-ql-arch-launch-fur-sim')?.addEventListener('click', () => {
    closeQuantumLabModal();
    runtimeHooks.onLaunchFurSimulation?.({ regime: 'bell_entanglement' });
  });

  body.querySelector('#btn-ql-summon-two')?.addEventListener('click', () => {
    runtimeHooks.onSummonTwoCreatures?.();
  });

  body.querySelectorAll('.ql-quick-goal-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = body.querySelector('#ql-architect-prompt');
      if (input) input.value = btn.getAttribute('data-goal') || '';
    });
  });

  const form = body.querySelector('#ql-architect-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSynthesizingBlueprint) return;
      const input = body.querySelector('#ql-architect-prompt');
      const goal = input?.value?.trim() || '';
      isSynthesizingBlueprint = true;
      renderContent();
      const allowGemini = !publicReleasePolicy.isPublicLockActive() || publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge');
      await quantumController.synthesizeArchitectureBlueprint(goal, {
        allowGemini,
        lang: getLang()
      });
      isSynthesizingBlueprint = false;
      runtimeHooks.onQuantumAction?.({ type: 'blueprint' });
      renderContent();
    });
  }
}

// ============================================================================
// CANVAS RENDERERS: BLOCH SPHERE (3D WIREFRAME) & PROBABILITY HISTOGRAM
// ============================================================================
function startCanvasLoop() {
  stopCanvasLoop();
  let lastTs = 0;
  const step = (ts) => {
    if (!modalOverlay || modalOverlay.hidden) return;
    if (ts - lastTs > 60) {
      lastTs = ts;
      blochRotAngle += 0.025;
      if (activeTab === 'core') {
        drawBlochCanvas();
      }
    }
    blochRafId = requestAnimationFrame(step);
  };
  blochRafId = requestAnimationFrame(step);
}

function stopCanvasLoop() {
  if (blochRafId !== null) {
    cancelAnimationFrame(blochRafId);
    blochRafId = null;
  }
}

function drawBlochCanvas() {
  if (!modalOverlay) return;
  const canvas = modalOverlay.querySelector('#ql-bloch-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const R = Math.min(w, h) * 0.36;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, w, h);

  const cosA = Math.cos(blochRotAngle);
  const sinA = Math.sin(blochRotAngle);
  const tilt = 0.36;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  function project(x, y, z) {
    // Quantum Z -> Up, X -> front/right, Y -> side
    const rx = x * cosA - y * sinA;
    const ry = x * sinA + y * cosA;
    const rz = z;
    const py = rz * cosT - ry * sinT;
    return [cx + rx * R, cy - py * R];
  }

  // Outer sphere rim
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  // Equator ellipse
  ctx.strokeStyle = 'rgba(6, 182, 212, 0.24)';
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const [px, py] = project(Math.cos(a), Math.sin(a), 0);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Meridian
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const [px, py] = project(Math.cos(a), 0, Math.sin(a));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Axes labels
  ctx.fillStyle = '#64748b';
  ctx.font = '11px monospace';
  const [zTopX, zTopY] = project(0, 0, 1.16);
  const [zBotX, zBotY] = project(0, 0, -1.16);
  const [xTipX, xTipY] = project(1.18, 0, 0);
  ctx.fillText('|0⟩', zTopX - 10, zTopY + 4);
  ctx.fillText('|1⟩', zBotX - 10, zBotY + 4);
  ctx.fillText('|+⟩', xTipX - 10, xTipY + 4);

  const b0 = quantumController.statevector.getBlochVector(0);
  const [vx, vy] = project(b0.x, b0.y, b0.z);

  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(vx, vy);
  ctx.stroke();

  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.arc(vx, vy, 5.5, 0, Math.PI * 2);
  ctx.fill();

  if (quantumController.statevector.numQubits >= 2) {
    const b1 = quantumController.statevector.getBlochVector(1);
    const [v1x, v1y] = project(b1.x, b1.y, b1.z);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(v1x, v1y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(v1x, v1y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProbabilityHistogram(snap) {
  if (!modalOverlay) return;
  const canvas = modalOverlay.querySelector('#ql-prob-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, w, h);

  const probs = snap.probabilities || [];
  const nq = snap.numQubits || 2;
  let items = probs.map((p, i) => ({
    label: i.toString(2).padStart(nq, '0'),
    p
  }));
  if (items.length > 16) {
    items = items
      .slice()
      .sort((a, b) => b.p - a.p)
      .slice(0, 16);
  }

  const padL = 24;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const barW = Math.max(8, Math.floor(plotW / Math.max(1, items.length) - 6));
  const step = plotW / Math.max(1, items.length);

  items.forEach((it, idx) => {
    const x = padL + idx * step + (step - barW) * 0.5;
    const bh = Math.max(2, it.p * plotH);
    const y = padT + (plotH - bh);

    ctx.fillStyle = it.p > 0.25 ? '#06b6d4' : '#38bdf8';
    ctx.fillRect(x, y, barW, bh);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`|${it.label}⟩`, x + barW * 0.5, h - 12);

    if (it.p >= 0.04) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`${Math.round(it.p * 100)}%`, x + barW * 0.5, Math.max(11, y - 5));
    }
  });
}
