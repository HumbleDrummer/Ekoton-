// @ts-nocheck -- TODO: migrate to strict checkJs
// Okno Personalizacji Użytkownika dla Bytu Ekotone (Personalization Window)
// Kompleksowe centrum sterowania wszystkimi aspektami Ekotone:
// Osobowość AI, Neuro-Głos, Wygląd i Futro 3D, Fizyka i GPU, Środowisko/HUD oraz Prywatność/Znak.

import { personalizationManager, PERSONALIZATION_PRESETS } from './personalizationManager.js';
import { voiceEngine, COSMIC_VOICE_PROFILES, TRAJECTORY_BIASES } from './voiceEngine.js';
import { CREATURE_BREEDS } from '../shop/creatureBreeds.js';
import { ENVIRONMENT_PRESETS } from '../environments.js';
import { integrityCard } from '../security/integrityCard.js';
import { ownerEnclave } from '../security/ownerEnclave.js';
import { biometricEnclave } from '../security/biometricEnclave.js';
import { syncOfflineInteractionsNow } from './offlineSyncManager.js';

let modalElement = null;
let activeSection = 'ai';
let unsubscribeNeuro = null;
let unsubscribeExperiences = null;
let runtimeContextRef = {};

const SECTIONS = [
  { id: 'ai', label: 'Osobowość i AI', summary: 'Imię, archetyp i styl dialogu' },
  { id: 'voice', label: 'Neuro-Głos', summary: 'Ewolucja intonacji i akustyka' },
  { id: 'appearance', label: 'Wygląd i Futro 3D', summary: 'Rasa, włókna i akcesoria' },
  { id: 'physics', label: 'Fizyka i Wydajność', summary: 'Ruch, mimika i tryb 60 FPS' },
  { id: 'environment', label: 'Środowisko i HUD', summary: 'Scena, światło i zanikanie UI' },
  { id: 'security', label: 'Prywatność i Znak', summary: 'HMAC, offline i kopia profilu' }
];

const ARCHETYPES = [
  { id: 'companion', name: 'Empatyczny Towarzysz', desc: 'Ciepły, uważny przyjaciel budujący głęboką relację i wspierający w codziennych zadaniach.' },
  { id: 'explorer', name: 'Ciekawski Badacz', desc: 'Zadaje trafne pytania, analizuje naukę oraz dane sieciowe z entuzjazmem odkrywcy.' },
  { id: 'zen_sage', name: 'Mędrzec Zen', desc: 'Spokojny, wyważony, skupiony na harmonii, oddechu i klarowności myśli.' },
  { id: 'orchestrator', name: 'Kreatywny Orkiestrator', desc: 'Dynamiczny strateg gotowy natychmiast koordynować subagentów i wieloetapowe zadania.' }
];

const HAIRSTYLES = [
  { id: 0, label: 'Naturalny Puff' },
  { id: 1, label: 'Punk Mohawk' },
  { id: 2, label: 'Lwia Grzywa' },
  { id: 3, label: 'Puffy Afro' },
  { id: 4, label: 'Kosmiczne Kolce' }
];

const EXPRESSION_PRESETS = [
  { id: 'beamingJoy', label: 'Promienna Radość' },
  { id: 'sereneCalm', label: 'Ciepły Spokój' },
  { id: 'curiousWonder', label: 'Ciekawskie Zdziwienie' }
];

const ACCESSORIES = [
  { id: 'plasma_crown', label: 'Korona Plazmowa' },
  { id: 'star_amulet', label: 'Amulet Gwiazdy' },
  { id: 'cyber_visor', label: 'Wizjer Cyber' },
  { id: 'void_wings', label: 'Skrzydła Próżni' }
];

export function setPersonalizationRuntimeContext(ctx) {
  runtimeContextRef = ctx || {};
}

export function openPersonalizationWindow(initialSection = null) {
  if (initialSection && SECTIONS.some(s => s.id === initialSection)) {
    activeSection = initialSection;
  }

  if (modalElement) {
    modalElement.remove();
    modalElement = null;
  }

  modalElement = document.createElement('div');
  modalElement.id = 'ekotone-personalization-modal';
  modalElement.className = 'pers-modal-backdrop';
  modalElement.setAttribute('role', 'dialog');
  modalElement.setAttribute('aria-modal', 'true');
  modalElement.setAttribute('aria-label', 'Personalizacja działania Ekotone');

  modalElement.innerHTML = `
    <div class="pers-modal-shell">
      <!-- Górny pasek okna personalizacji -->
      <header class="pers-modal-header">
        <div class="pers-header-title-group">
          <h2 class="pers-modal-title">Personalizacja Ekotone</h2>
          <p class="pers-modal-subtitle">
            Pełna konfiguracja zachowania, Neuro-Głosu, fizyki 3D i bezpieczeństwa
          </p>
        </div>

        <div class="pers-header-presets" aria-label="Szybkie profile konfiguracji">
          ${Object.values(PERSONALIZATION_PRESETS).map(p => `
            <button type="button" class="pers-preset-btn" data-preset="${p.id}" title="${escapeAttr(p.description)}">
              ${escapeHtml(p.name)}
            </button>
          `).join('')}
        </div>

        <button type="button" class="pers-close-btn" id="pers-close-btn" aria-label="Zamknij okno personalizacji">Zamknij</button>
      </header>

      <!-- Dwukolumnowy układ: Nawigacja kategorii + Obszar ustawień -->
      <div class="pers-modal-body">
        <nav class="pers-sidebar" aria-label="Kategorie personalizacji">
          ${SECTIONS.map(sec => `
            <button type="button" class="pers-nav-item ${sec.id === activeSection ? 'active' : ''}" data-section="${sec.id}">
              <span class="pers-nav-label">${escapeHtml(sec.label)}</span>
              <span class="pers-nav-desc">${escapeHtml(sec.summary)}</span>
            </button>
          `).join('')}
        </nav>

        <main class="pers-workspace" id="pers-workspace-content">
          <!-- Renderowane dynamicznie dla aktywnej sekcji -->
        </main>
      </div>

      <footer class="pers-modal-footer">
        <div class="pers-footer-meta font-mono tabular-nums" id="pers-footer-status">
          Zapisano lokalnie · 60 FPS Ready · Shards &amp; Neuro-Voice Active
        </div>
        <div class="pers-footer-actions">
          <button type="button" class="pers-btn-secondary" id="pers-btn-export">Eksportuj JSON</button>
          <button type="button" class="pers-btn-secondary" id="pers-btn-import">Importuj JSON</button>
          <input type="file" id="pers-file-import" accept=".json" style="display: none;" />
          <button type="button" class="pers-btn-danger" id="pers-btn-reset">Przywróć domyślne</button>
        </div>
      </footer>
    </div>
  `;

  document.body.appendChild(modalElement);
  bindShellEvents();
  renderActiveSection();

  if (unsubscribeNeuro) {
    unsubscribeNeuro();
    unsubscribeNeuro = null;
  }
  unsubscribeNeuro = voiceEngine.subscribeNeuroVoice(() => {
    if (activeSection === 'voice' && modalElement) {
      updateNeuroTelemetryBars();
    }
  });

  if (unsubscribeExperiences) {
    unsubscribeExperiences();
    unsubscribeExperiences = null;
  }
  if (voiceEngine.subscribeExperiences) {
    unsubscribeExperiences = voiceEngine.subscribeExperiences(() => {
      if ((activeSection === 'voice' || activeSection === 'ai') && modalElement) {
        updateNeuroTelemetryBars();
      }
    });
  }
}

export function closePersonalizationWindow() {
  if (unsubscribeNeuro) {
    unsubscribeNeuro();
    unsubscribeNeuro = null;
  }
  if (unsubscribeExperiences) {
    unsubscribeExperiences();
    unsubscribeExperiences = null;
  }
  if (modalElement) {
    modalElement.remove();
    modalElement = null;
  }
}

function bindShellEvents() {
  if (!modalElement) return;

  const closeBtn = modalElement.querySelector('#pers-close-btn');
  if (closeBtn) closeBtn.addEventListener('click', closePersonalizationWindow);

  modalElement.addEventListener('click', (e) => {
    if (e.target === modalElement) closePersonalizationWindow();
  });

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && modalElement) {
      closePersonalizationWindow();
      window.removeEventListener('keydown', onKeyDown);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  modalElement.querySelectorAll('.pers-nav-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
      activeSection = e.currentTarget.getAttribute('data-section');
      modalElement.querySelectorAll('.pers-nav-item').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-section') === activeSection);
      });
      renderActiveSection();
    });
  });

  modalElement.querySelectorAll('.pers-preset-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const presetId = e.currentTarget.getAttribute('data-preset');
      personalizationManager.applyPreset(presetId);
      const presetName = PERSONALIZATION_PRESETS[presetId]?.name || presetId;
      setFooterStatus(`Aktywowano profil: ${presetName}`);
      renderActiveSection();
      if (runtimeContextRef.onNotification) {
        runtimeContextRef.onNotification(`Zastosowano profil personalizacji: ${presetName}`);
      }
    });
  });

  const exportBtn = modalElement.querySelector('#pers-btn-export');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      personalizationManager.exportConfigJSON();
      setFooterStatus('Wyeksportowano profil konfiguracji do pliku JSON');
    });
  }

  const importBtn = modalElement.querySelector('#pers-btn-import');
  const importInput = modalElement.querySelector('#pers-file-import');
  if (importBtn && importInput) {
    importBtn.addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const res = personalizationManager.importConfigJSON(text);
      if (res.success) {
        setFooterStatus('Zaimportowano profil konfiguracji z pliku JSON');
        renderActiveSection();
      } else {
        setFooterStatus(`Błąd importu: ${res.error}`);
      }
    });
  }

  const resetBtn = modalElement.querySelector('#pers-btn-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      personalizationManager.resetToDefaults();
      setFooterStatus('Przywrócono ustawienia fabryczne Ekotone');
      renderActiveSection();
    });
  }
}

function setFooterStatus(msg) {
  if (!modalElement) return;
  const el = modalElement.querySelector('#pers-footer-status');
  if (el) el.textContent = msg;
}

function renderActiveSection() {
  if (!modalElement) return;
  const workspace = modalElement.querySelector('#pers-workspace-content');
  if (!workspace) return;

  const cfg = personalizationManager.getConfig();

  if (activeSection === 'ai') renderAISection(workspace, cfg);
  else if (activeSection === 'voice') renderVoiceSection(workspace, cfg);
  else if (activeSection === 'appearance') renderAppearanceSection(workspace, cfg);
  else if (activeSection === 'physics') renderPhysicsSection(workspace, cfg);
  else if (activeSection === 'environment') renderEnvironmentSection(workspace, cfg);
  else if (activeSection === 'security') renderSecuritySection(workspace, cfg);
}

/* --------------------------------------------------------------------------
   1. SEKCJA OSOBOWOŚCI I ZACHOWANIA AI
   -------------------------------------------------------------------------- */
function renderAISection(container, cfg) {
  const ai = cfg.ai;
  container.innerHTML = `
    <div class="pers-section-header">
      <h3 class="pers-section-title">Osobowość i Zachowanie AI</h3>
      <p class="pers-section-desc">Określ, jak Ekotone zwraca się do Ciebie, jaki przyjmuje charakter i jak samodzielnie reaguje.</p>
    </div>

    <div class="pers-control-block">
      <label class="pers-field-label" for="pers-ai-username">Jak Ekotone ma się do Ciebie zwracać</label>
      <input type="text" id="pers-ai-username" class="pers-text-input" value="${escapeAttr(ai.userName)}" maxlength="32" placeholder="np. Twórco, Marek, Przyjacielu" />
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Archetyp charakteru</span>
      <div class="pers-choice-grid cols-2">
        ${ARCHETYPES.map(a => `
          <button type="button" class="pers-choice-card ${ai.personalityArchetype === a.id ? 'selected' : ''}" data-archetype="${a.id}">
            <strong class="pers-choice-title">${escapeHtml(a.name)}</strong>
            <span class="pers-choice-sub">${escapeHtml(a.desc)}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-control-block">
      <div class="pers-slider-row">
        <label class="pers-field-label" for="pers-ai-proactivity">Poziom autonomii i inicjatywy</label>
        <span class="pers-val-mono font-mono tabular-nums" id="val-ai-proactivity">${Math.round(ai.proactivityLevel * 100)}%</span>
      </div>
      <input type="range" id="pers-ai-proactivity" class="pers-range" min="0" max="1" step="0.05" value="${ai.proactivityLevel}" />
      <p class="pers-help-text">Określa skłonność bytu do spontanicznych odruchów, nawiązywania do faktów i uruchamiania subagentów.</p>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Styl i długość odpowiedzi</span>
      <div class="pers-segmented-group">
        ${[
          { id: 'concise', label: 'Zwięzły (1-2 zdania)' },
          { id: 'balanced', label: 'Zbalansowany' },
          { id: 'rich', label: 'Rozbudowany i twórczy' }
        ].map(opt => `
          <button type="button" class="pers-seg-btn ${ai.responseVerbosity === opt.id ? 'active' : ''}" data-verbosity="${opt.id}">
            ${opt.label}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-toggles-list">
      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Trwała pamięć rozmów w IndexedDB</span>
          <span class="pers-toggle-sub">Zapisuj historię dialogów i relacji lokalnie na urządzeniu</span>
        </div>
        <input type="checkbox" id="pers-ai-memory" class="pers-checkbox" ${ai.memoryPersistence ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Automatycznie odczytuj odpowiedzi głosem</span>
          <span class="pers-toggle-sub">Ekotone automatycznie wypowiada nowe odpowiedzi z użyciem Neuro-Głosu</span>
        </div>
        <input type="checkbox" id="pers-ai-autospeak" class="pers-checkbox" ${ai.autoSpeakReplies ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Ewolucja priorytetów instrukcji z doświadczeń</span>
          <span class="pers-toggle-sub">Pozwól silnikowi Neuro-Głosu adaptować priorytety promptu po każdej interakcji w IndexedDB</span>
        </div>
        <input type="checkbox" id="pers-ai-exp-adapt" class="pers-checkbox" ${voiceEngine.getExperienceTelemetry?.().autoPriorityAdaptation !== false ? 'checked' : ''} />
      </label>
    </div>

    <div class="pers-control-block" style="margin-top: 14px;">
      <div class="pers-slider-row" style="margin-bottom: 6px;">
        <span class="pers-field-label" style="margin: 0;">Trajektoria ewolucji doświadczeń</span>
        <button type="button" class="pers-btn-secondary" id="pers-btn-open-exp-hud" style="padding: 4px 10px; font-size: 11px;">
          Otwórz Inspektor Decyzji
        </button>
      </div>
      <div class="pers-segmented-group">
        ${Object.values(TRAJECTORY_BIASES).map(tr => {
          const active = voiceEngine.getExperienceTelemetry?.().trajectoryBias === tr.id;
          return `
            <button type="button" class="pers-seg-btn ${active ? 'active' : ''}" data-pers-traj="${tr.id}" title="${escapeAttr(tr.description)}">
              ${escapeHtml(tr.label.split(' ')[0])}
            </button>
          `;
        }).join('')}
      </div>
      <p class="pers-help-text font-mono tabular-nums" id="pers-ai-exp-summary">
        ${formatPersExperienceSummary()}
      </p>
    </div>
  `;

  container.querySelector('#pers-ai-username').addEventListener('input', (e) => {
    personalizationManager.updateSetting('ai', 'userName', e.target.value.trim() || 'Twórco');
    setFooterStatus('Zaktualizowano imię użytkownika dla dialogów AI');
  });

  container.querySelectorAll('[data-archetype]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.currentTarget.getAttribute('data-archetype');
      personalizationManager.updateSetting('ai', 'personalityArchetype', id);
      renderActiveSection();
    });
  });

  const proSlider = container.querySelector('#pers-ai-proactivity');
  const proVal = container.querySelector('#val-ai-proactivity');
  proSlider.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    proVal.textContent = `${Math.round(val * 100)}%`;
    personalizationManager.updateSetting('ai', 'proactivityLevel', val);
  });

  container.querySelectorAll('[data-verbosity]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const v = e.currentTarget.getAttribute('data-verbosity');
      personalizationManager.updateSetting('ai', 'responseVerbosity', v);
      renderActiveSection();
    });
  });

  container.querySelector('#pers-ai-memory').addEventListener('change', (e) => {
    personalizationManager.updateSetting('ai', 'memoryPersistence', e.target.checked);
  });

  container.querySelector('#pers-ai-autospeak').addEventListener('change', (e) => {
    personalizationManager.updateSetting('ai', 'autoSpeakReplies', e.target.checked);
  });

  const expAdaptEl = container.querySelector('#pers-ai-exp-adapt');
  if (expAdaptEl && voiceEngine.setAutoPriorityAdaptation) {
    expAdaptEl.addEventListener('change', async (e) => {
      await voiceEngine.setAutoPriorityAdaptation(e.target.checked);
      setFooterStatus(e.target.checked ? 'Włączono ewolucję priorytetów instrukcji' : 'Wstrzymano automatyczną zmianę priorytetów');
    });
  }

  container.querySelectorAll('[data-pers-traj]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const biasId = btn.getAttribute('data-pers-traj');
      if (voiceEngine.setTrajectoryBias) {
        await voiceEngine.setTrajectoryBias(biasId);
        renderActiveSection();
      }
    });
  });

  const openInspectorBtn = container.querySelector('#pers-btn-open-exp-hud');
  if (openInspectorBtn) {
    openInspectorBtn.addEventListener('click', () => {
      closePersonalizationWindow();
      window.dispatchEvent(new CustomEvent('ekotone:open-experience-inspector'));
    });
  }
}

/* --------------------------------------------------------------------------
   2. SEKCJA NEURO-GŁOSU I AKUSTYKI
   -------------------------------------------------------------------------- */
function renderVoiceSection(container, cfg) {
  const v = cfg.voice;
  const neuro = voiceEngine.getNeuroTelemetry();

  container.innerHTML = `
    <div class="pers-section-header">
      <h3 class="pers-section-title">Neuro-Głos i Akustyka</h3>
      <p class="pers-section-desc">Warstwa ucząca się, która dopasowuje intonację, ciepło i rytm fraz do Twoich interakcji.</p>
    </div>

    <!-- Panel stanu Neuro-Głosu -->
    <div class="pers-neuro-panel">
      <div class="pers-neuro-top">
        <div>
          <span class="pers-field-label" style="margin-bottom: 2px;">Stan adaptacji neuronowej</span>
          <div class="pers-neuro-meta font-mono tabular-nums" id="pers-neuro-meta">
            Epoka #${neuro.generationEpoch} · Interakcje: ${neuro.totalInteractionsLearned} · ${escapeHtml(neuro.lastTriggerReason)}
          </div>
        </div>
        <button type="button" class="pers-btn-secondary" id="pers-neuro-reset">Resetuj wagi</button>
      </div>

      <div class="pers-neuro-vectors" id="pers-neuro-vectors">
        ${renderNeuroVectorBarsHTML(neuro.weights)}
      </div>

      <div class="pers-neuro-exp-strip font-mono tabular-nums" id="pers-neuro-exp-strip">
        ${formatPersExperienceSummary()}
      </div>

      <div class="pers-neuro-training-row">
        <span class="pers-training-lbl">Trenuj intonację:</span>
        <button type="button" class="pers-train-btn" data-feedback="warmer">Cieplej</button>
        <button type="button" class="pers-train-btn" data-feedback="livelier">Żywiej</button>
        <button type="button" class="pers-train-btn" data-feedback="calmer">Spokojniej</button>
        <button type="button" class="pers-train-btn" data-feedback="curious">Ciekawiej</button>
        <button type="button" class="pers-train-btn primary" id="pers-neuro-test-speak">Przetestuj frazę</button>
      </div>
    </div>

    <div class="pers-toggles-list">
      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Aktywne uczenie Neuro-Głosu</span>
          <span class="pers-toggle-sub">Dynamicznie kształtuje intonację i pauzy po każdym dialogu oraz głaskaniu</span>
        </div>
        <input type="checkbox" id="pers-v-neuro-enabled" class="pers-checkbox" ${neuro.enabled ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Synteza mowy Ekotone (Głos główny)</span>
          <span class="pers-toggle-sub">Włącz lub całkowicie wycisz wypowiedzi głosowe</span>
        </div>
        <input type="checkbox" id="pers-v-speech" class="pers-checkbox" ${v.speechEnabled ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Bio-harmoniczny rezonans podczas mowy</span>
          <span class="pers-toggle-sub">Delikatna kosmiczna kwinta Web Audio towarzysząca intonacji głosu</span>
        </div>
        <input type="checkbox" id="pers-v-bed" class="pers-checkbox" ${v.bioHarmonicBedEnabled ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Bio-mruczenie (38 Hz) podczas głaskania</span>
          <span class="pers-toggle-sub">Proceduralne drganie dostosowane do nauczonego ciepła głosu</span>
        </div>
        <input type="checkbox" id="pers-v-purr" class="pers-checkbox" ${v.purrEnabled ? 'checked' : ''} />
      </label>
    </div>

    <div class="pers-sliders-grid">
      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-v-plasticity">Szybkość uczenia (Plastyczność)</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-v-plasticity">${neuro.plasticityRate.toFixed(2)}</span>
        </div>
        <input type="range" id="pers-v-plasticity" class="pers-range" min="0.04" max="0.45" step="0.02" value="${neuro.plasticityRate}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-v-depth">Głębia modulacji emocjonalnej</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-v-depth">${neuro.modulationDepth.toFixed(2)}x</span>
        </div>
        <input type="range" id="pers-v-depth" class="pers-range" min="0" max="1.5" step="0.05" value="${neuro.modulationDepth}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-v-pitch">Bazowa wysokość tonu (Pitch)</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-v-pitch">${voiceEngine.getPitch().toFixed(2)}x</span>
        </div>
        <input type="range" id="pers-v-pitch" class="pers-range" min="0.5" max="2.0" step="0.05" value="${voiceEngine.getPitch()}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-v-rate">Bazowe tempo mowy (Rate)</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-v-rate">${voiceEngine.getRate().toFixed(2)}x</span>
        </div>
        <input type="range" id="pers-v-rate" class="pers-range" min="0.5" max="2.0" step="0.05" value="${voiceEngine.getRate()}" />
      </div>
    </div>

    <div class="pers-control-block">
      <label class="pers-field-label" for="pers-v-profile">Kosmiczny profil bazowy</label>
      <select id="pers-v-profile" class="pers-select-input">
        ${Object.entries(COSMIC_VOICE_PROFILES).map(([key, prof]) => `
          <option value="${key}" ${voiceEngine.getCosmicProfile() === key ? 'selected' : ''}>
            ${escapeHtml(prof.name)} — ${escapeHtml(prof.description)}
          </option>
        `).join('')}
      </select>
    </div>
  `;

  container.querySelector('#pers-neuro-reset').addEventListener('click', () => {
    voiceEngine.resetNeuroVoice();
    renderActiveSection();
  });

  container.querySelectorAll('[data-feedback]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const fb = e.currentTarget.getAttribute('data-feedback');
      voiceEngine.recordIntonationFeedback(fb);
      updateNeuroTelemetryBars();
      voiceEngine.speak('Dostroiłem swoją intonację zgodnie z Twoją wskazówką!');
    });
  });

  container.querySelector('#pers-neuro-test-speak').addEventListener('click', () => {
    voiceEngine.speak('Witaj! Czy słyszysz, jak moja intonacja dopasowuje się do naszego rytmu rozmowy?');
  });

  container.querySelector('#pers-v-neuro-enabled').addEventListener('change', (e) => {
    personalizationManager.updateSetting('voice', 'neuroAdaptEnabled', e.target.checked);
  });

  container.querySelector('#pers-v-speech').addEventListener('change', (e) => {
    personalizationManager.updateSetting('voice', 'speechEnabled', e.target.checked);
  });

  container.querySelector('#pers-v-bed').addEventListener('change', (e) => {
    personalizationManager.updateSetting('voice', 'bioHarmonicBedEnabled', e.target.checked);
  });

  container.querySelector('#pers-v-purr').addEventListener('change', (e) => {
    personalizationManager.updateSetting('voice', 'purrEnabled', e.target.checked);
  });

  container.querySelector('#pers-v-plasticity').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    container.querySelector('#val-v-plasticity').textContent = val.toFixed(2);
    personalizationManager.updateSetting('voice', 'plasticityRate', val);
  });

  container.querySelector('#pers-v-depth').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    container.querySelector('#val-v-depth').textContent = `${val.toFixed(2)}x`;
    personalizationManager.updateSetting('voice', 'emotionModulationDepth', val);
  });

  container.querySelector('#pers-v-pitch').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    container.querySelector('#val-v-pitch').textContent = `${val.toFixed(2)}x`;
    personalizationManager.updateSetting('voice', 'pitch', val);
  });

  container.querySelector('#pers-v-rate').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    container.querySelector('#val-v-rate').textContent = `${val.toFixed(2)}x`;
    personalizationManager.updateSetting('voice', 'rate', val);
  });

  container.querySelector('#pers-v-profile').addEventListener('change', (e) => {
    personalizationManager.updateSetting('voice', 'cosmicProfile', e.target.value);
    container.querySelector('#pers-v-pitch').value = voiceEngine.getPitch();
    container.querySelector('#val-v-pitch').textContent = `${voiceEngine.getPitch().toFixed(2)}x`;
    container.querySelector('#pers-v-rate').value = voiceEngine.getRate();
    container.querySelector('#val-v-rate').textContent = `${voiceEngine.getRate().toFixed(2)}x`;
  });
}

function renderNeuroVectorBarsHTML(weights) {
  const axes = [
    { key: 'warmth', label: 'Ciepło (Warmth)' },
    { key: 'energy', label: 'Energia (Energy)' },
    { key: 'cadence', label: 'Kadencja (Cadence)' },
    { key: 'curiosity', label: 'Ciekawość (Curiosity)' },
    { key: 'resonance', label: 'Rezonans (Resonance)' }
  ];
  return axes.map(ax => {
    const pct = Math.round((weights[ax.key] || 0.5) * 100);
    return `
      <div class="pers-vector-row">
        <div class="pers-vector-head">
          <span>${ax.label}</span>
          <span class="font-mono tabular-nums">${pct}%</span>
        </div>
        <div class="pers-vector-track">
          <div class="pers-vector-fill" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');
}

function formatPersExperienceSummary() {
  if (!voiceEngine.getExperienceTelemetry) return '';
  const exp = voiceEngine.getExperienceTelemetry();
  const top = exp.rankedAxes.slice(0, 3).map(a => `${a.shortLabel} ${Math.round(a.weight)}%`).join(' · ');
  return `Doświadczenia: ${exp.experiencesTotal} · Trajektoria: ${exp.trajectoryMeta.label} · TOP Priorytety: ${top}`;
}

function updateNeuroTelemetryBars() {
  if (!modalElement) return;
  const neuro = voiceEngine.getNeuroTelemetry();
  const metaEl = modalElement.querySelector('#pers-neuro-meta');
  const vecEl = modalElement.querySelector('#pers-neuro-vectors');
  const expStripEl = modalElement.querySelector('#pers-neuro-exp-strip');
  const aiExpEl = modalElement.querySelector('#pers-ai-exp-summary');
  if (metaEl) {
    metaEl.textContent = `Epoka #${neuro.generationEpoch} · Interakcje: ${neuro.totalInteractionsLearned} · ${neuro.lastTriggerReason}`;
  }
  if (vecEl) {
    vecEl.innerHTML = renderNeuroVectorBarsHTML(neuro.weights);
  }
  if (expStripEl) {
    expStripEl.textContent = formatPersExperienceSummary();
  }
  if (aiExpEl) {
    aiExpEl.textContent = formatPersExperienceSummary();
  }
}

/* --------------------------------------------------------------------------
   3. SEKCJA WYGLĄDU, RAS I FUTRA 3D
   -------------------------------------------------------------------------- */
function renderAppearanceSection(container, cfg) {
  const app = cfg.appearance;
  const creature = runtimeContextRef.blobCreature;

  container.innerHTML = `
    <div class="pers-section-header">
      <h3 class="pers-section-title">Wygląd, Rasy &amp; Futro 3D</h3>
      <p class="pers-section-desc">Skonfiguruj cieniowanie Marschnera, geometrię 60 000 włókien, fryzurę i akcesoria 3D.</p>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Szybki wybór rasy („Kotona”)</span>
      <div class="pers-choice-grid cols-3">
        ${CREATURE_BREEDS.map(b => `
          <button type="button" class="pers-choice-card ${app.breedId === b.id ? 'selected' : ''}" data-breed="${b.id}">
            <strong class="pers-choice-title">${escapeHtml(b.name)}</strong>
            <span class="pers-choice-sub">${escapeHtml(b.badge)} · ${escapeHtml(b.shortDesc.slice(0, 48))}...</span>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-sliders-grid">
      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-a-length">Długość włókien</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-a-length">${Number(app.furLength).toFixed(2)}</span>
        </div>
        <input type="range" id="pers-a-length" class="pers-range" min="0.12" max="0.65" step="0.01" value="${app.furLength}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-a-density">Gęstość futra</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-a-density">${Math.round(app.furDensity * 100)}%</span>
        </div>
        <input type="range" id="pers-a-density" class="pers-range" min="0.30" max="1.0" step="0.02" value="${app.furDensity}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-a-clump">Zbijanie pasm (Clumping)</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-a-clump">${Number(app.clumping).toFixed(2)}</span>
        </div>
        <input type="range" id="pers-a-clump" class="pers-range" min="0.0" max="1.0" step="0.02" value="${app.clumping}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-a-curl">Skręt loków (Curliness)</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-a-curl">${Number(app.curliness).toFixed(2)}</span>
        </div>
        <input type="range" id="pers-a-curl" class="pers-range" min="0.0" max="1.0" step="0.02" value="${app.curliness}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-a-rough">Szorstkość Marschnera</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-a-rough">${Number(app.roughness).toFixed(2)}</span>
        </div>
        <input type="range" id="pers-a-rough" class="pers-range" min="0.10" max="1.0" step="0.02" value="${app.roughness}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-a-spec">Połysk refleksów (Specular)</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-a-spec">${Number(app.specular).toFixed(2)}</span>
        </div>
        <input type="range" id="pers-a-spec" class="pers-range" min="0.0" max="1.5" step="0.02" value="${app.specular}" />
      </div>
    </div>

    <div class="pers-colors-row">
      <label class="pers-color-field">
        <span class="pers-field-label">Kolor rdzenia futra</span>
        <input type="color" id="pers-a-basecolor" value="${app.baseColor}" />
      </label>
      <label class="pers-color-field">
        <span class="pers-field-label">Kolor końcówek włókien</span>
        <input type="color" id="pers-a-tipcolor" value="${app.tipColor}" />
      </label>
      <label class="pers-toggle-row" style="flex: 1;">
        <div>
          <span class="pers-toggle-title">Tryb Plazmowy (Świecące końcówki)</span>
          <span class="pers-toggle-sub">Efekt bio-luminescencji na krańcach włókien</span>
        </div>
        <input type="checkbox" id="pers-a-plasma" class="pers-checkbox" ${app.plasmaMode ? 'checked' : ''} />
      </label>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Fryzura 3D</span>
      <div class="pers-segmented-group">
        ${HAIRSTYLES.map(h => `
          <button type="button" class="pers-seg-btn ${Number(app.hairstyle) === h.id ? 'active' : ''}" data-hair="${h.id}">
            ${h.label}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Akcesoria 3D na Ekotone</span>
      <div class="pers-segmented-group">
        ${ACCESSORIES.map(acc => {
          const equipped = creature && creature.isAccessoryEquipped ? creature.isAccessoryEquipped(acc.id) : false;
          return `
            <button type="button" class="pers-seg-btn ${equipped ? 'active' : ''}" data-acc="${acc.id}">
              ${equipped ? '✓ ' : ''}${acc.label}
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-breed]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.currentTarget.getAttribute('data-breed');
      personalizationManager.updateSetting('appearance', 'breedId', id);
      renderActiveSection();
    });
  });

  const bindRange = (id, valId, key, fmt = v => v.toFixed(2)) => {
    const el = container.querySelector(`#${id}`);
    const out = container.querySelector(`#${valId}`);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const num = parseFloat(e.target.value);
      if (out) out.textContent = fmt(num);
      personalizationManager.updateSetting('appearance', key, num);
    });
  };

  bindRange('pers-a-length', 'val-a-length', 'furLength');
  bindRange('pers-a-density', 'val-a-density', 'furDensity', v => `${Math.round(v * 100)}%`);
  bindRange('pers-a-clump', 'val-a-clump', 'clumping');
  bindRange('pers-a-curl', 'val-a-curl', 'curliness');
  bindRange('pers-a-rough', 'val-a-rough', 'roughness');
  bindRange('pers-a-spec', 'val-a-spec', 'specular');

  container.querySelector('#pers-a-basecolor').addEventListener('input', (e) => {
    personalizationManager.updateSetting('appearance', 'baseColor', e.target.value);
  });
  container.querySelector('#pers-a-tipcolor').addEventListener('input', (e) => {
    personalizationManager.updateSetting('appearance', 'tipColor', e.target.value);
  });
  container.querySelector('#pers-a-plasma').addEventListener('change', (e) => {
    personalizationManager.updateSetting('appearance', 'plasmaMode', e.target.checked);
  });

  container.querySelectorAll('[data-hair]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const h = Number(e.currentTarget.getAttribute('data-hair'));
      personalizationManager.updateSetting('appearance', 'hairstyle', h);
      renderActiveSection();
    });
  });

  container.querySelectorAll('[data-acc]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const accId = e.currentTarget.getAttribute('data-acc');
      if (creature && creature.toggleAccessory) {
        creature.toggleAccessory(accId);
        voiceEngine.playCosmicChime(1.3);
        renderActiveSection();
      }
    });
  });
}

/* --------------------------------------------------------------------------
   4. SEKCJA FIZYKI, MIMIKI I WYDAJNOŚCI GPU
   -------------------------------------------------------------------------- */
function renderPhysicsSection(container, cfg) {
  const ph = cfg.physics;
  container.innerHTML = `
    <div class="pers-section-header">
      <h3 class="pers-section-title">Fizyka, Ekspresja &amp; Wydajność GPU</h3>
      <p class="pers-section-desc">Reguluj dynamikę wiatru, mimikę twarzy, czułość dotyku oraz profil klatkażu 60 FPS.</p>
    </div>

    <div class="pers-sliders-grid">
      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-p-wind">Siła wiatru w uniwersum</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-p-wind">${Number(ph.windStrength).toFixed(2)}</span>
        </div>
        <input type="range" id="pers-p-wind" class="pers-range" min="0" max="2.5" step="0.05" value="${ph.windStrength}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-p-touch">Czułość na dotyk i głaskanie</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-p-touch">${Number(ph.touchSensitivity).toFixed(2)}x</span>
        </div>
        <input type="range" id="pers-p-touch" class="pers-range" min="0.3" max="2.0" step="0.05" value="${ph.touchSensitivity}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-p-joy">Poziom radości uśmiechu</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-p-joy">${Math.round(ph.smileJoy * 100)}%</span>
        </div>
        <input type="range" id="pers-p-joy" class="pers-range" min="0.0" max="1.0" step="0.02" value="${ph.smileJoy}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-p-live">Żywiołowość mimiki</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-p-live">${Math.round(ph.smileLiveliness * 100)}%</span>
        </div>
        <input type="range" id="pers-p-live" class="pers-range" min="0.0" max="1.0" step="0.02" value="${ph.smileLiveliness}" />
      </div>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Preset mimiki twarzy</span>
      <div class="pers-segmented-group">
        ${EXPRESSION_PRESETS.map(ep => `
          <button type="button" class="pers-seg-btn ${ph.expressionPreset === ep.id ? 'active' : ''}" data-expr="${ep.id}">
            ${ep.label}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Rozdzielczość renderowania (DPR)</span>
      <div class="pers-segmented-group">
        ${[
          { id: '1x', label: '1.0x (Oszczędny)' },
          { id: '1.5x', label: '1.5x (Zbalansowany)' },
          { id: 'auto', label: 'Auto Retina' }
        ].map(d => `
          <button type="button" class="pers-seg-btn ${ph.dprMode === d.id ? 'active' : ''}" data-dpr="${d.id}">
            ${d.label}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-toggles-list">
      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Akceleracja GPGPU Verlet Fur (60 000 włókien)</span>
          <span class="pers-toggle-sub">Wyłączenie przełącza silnik w lekki tryb analityczny WebGL</span>
        </div>
        <input type="checkbox" id="pers-p-gpufur" class="pers-checkbox" ${ph.gpuFurEnabled ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Tryb Ultra-Wydajności Mobile (60 FPS)</span>
          <span class="pers-toggle-sub">Redukuje liczbę warstw do 24 i pasm do 18k dla maksymalnej płynności</span>
        </div>
        <input type="checkbox" id="pers-p-perf" class="pers-checkbox" ${ph.performanceMode ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Strażnik Auto-FPS Guard</span>
          <span class="pers-toggle-sub">Automatycznie optymalizuje jakość, gdy liczba klatek spadnie poniżej 33 FPS</span>
        </div>
        <input type="checkbox" id="pers-p-autofps" class="pers-checkbox" ${ph.autoFPSGuard ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Towarzysz Kosmiczny („Gwiezdny Pływak”)</span>
          <span class="pers-toggle-sub">Orbitujący świetlisty towarzysz reagujący na akrobacje</span>
        </div>
        <input type="checkbox" id="pers-p-companion" class="pers-checkbox" ${ph.companionVisible ? 'checked' : ''} />
      </label>

      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Tryb Snu / Czuwania</span>
          <span class="pers-toggle-sub">Wycisza bytu do spokojnego snu pod gwiazdami</span>
        </div>
        <input type="checkbox" id="pers-p-sleep" class="pers-checkbox" ${ph.sleepMode ? 'checked' : ''} />
      </label>
    </div>
  `;

  const bindNum = (id, outId, key, fmt) => {
    const el = container.querySelector(`#${id}`);
    const out = container.querySelector(`#${outId}`);
    el.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      out.textContent = fmt(val);
      personalizationManager.updateSetting('physics', key, val);
    });
  };
  bindNum('pers-p-wind', 'val-p-wind', 'windStrength', v => v.toFixed(2));
  bindNum('pers-p-touch', 'val-p-touch', 'touchSensitivity', v => `${v.toFixed(2)}x`);
  bindNum('pers-p-joy', 'val-p-joy', 'smileJoy', v => `${Math.round(v * 100)}%`);
  bindNum('pers-p-live', 'val-p-live', 'smileLiveliness', v => `${Math.round(v * 100)}%`);

  container.querySelectorAll('[data-expr]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      personalizationManager.updateSetting('physics', 'expressionPreset', e.currentTarget.getAttribute('data-expr'));
      renderActiveSection();
    });
  });

  container.querySelectorAll('[data-dpr]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      personalizationManager.updateSetting('physics', 'dprMode', e.currentTarget.getAttribute('data-dpr'));
      renderActiveSection();
    });
  });

  container.querySelector('#pers-p-gpufur').addEventListener('change', e => personalizationManager.updateSetting('physics', 'gpuFurEnabled', e.target.checked));
  container.querySelector('#pers-p-perf').addEventListener('change', e => personalizationManager.updateSetting('physics', 'performanceMode', e.target.checked));
  container.querySelector('#pers-p-autofps').addEventListener('change', e => personalizationManager.updateSetting('physics', 'autoFPSGuard', e.target.checked));
  container.querySelector('#pers-p-companion').addEventListener('change', e => personalizationManager.updateSetting('physics', 'companionVisible', e.target.checked));
  container.querySelector('#pers-p-sleep').addEventListener('change', e => personalizationManager.updateSetting('physics', 'sleepMode', e.target.checked));
}

/* --------------------------------------------------------------------------
   5. SEKCJA ŚRODOWISKA, ŚWIATŁA I INTERFEJSU HUD
   -------------------------------------------------------------------------- */
function renderEnvironmentSection(container, cfg) {
  const env = cfg.environment;
  container.innerHTML = `
    <div class="pers-section-header">
      <h3 class="pers-section-title">Środowisko, Oświetlenie &amp; Interfejs HUD</h3>
      <p class="pers-section-desc">Wybierz przestrzeń kosmiczną, skonfiguruj światło 3-punktowe i zachowanie nakładki HUD.</p>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Aktywna scena 3D</span>
      <div class="pers-choice-grid cols-3">
        ${ENVIRONMENT_PRESETS.map(sc => `
          <button type="button" class="pers-choice-card ${env.sceneId === sc.id ? 'selected' : ''}" data-scene="${sc.id}">
            <strong class="pers-choice-title">${escapeHtml(sc.name)}</strong>
            <span class="pers-choice-sub">${escapeHtml(sc.subtitle)}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-sliders-grid">
      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-e-angle">Kąt światła kluczowego</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-e-angle">${Math.round(env.lightAngle)}°</span>
        </div>
        <input type="range" id="pers-e-angle" class="pers-range" min="-180" max="180" step="2" value="${env.lightAngle}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-e-lint">Natężenie światła głównego</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-e-lint">${Number(env.lightIntensity).toFixed(2)}</span>
        </div>
        <input type="range" id="pers-e-lint" class="pers-range" min="0.2" max="2.5" step="0.05" value="${env.lightIntensity}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-e-rim">Światło konturowe (Rim)</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-e-rim">${Number(env.rimIntensity).toFixed(2)}</span>
        </div>
        <input type="range" id="pers-e-rim" class="pers-range" min="0.0" max="2.5" step="0.05" value="${env.rimIntensity}" />
      </div>

      <div class="pers-control-block">
        <div class="pers-slider-row">
          <label class="pers-field-label" for="pers-e-fadetime">Czas przed zaniknięciem UI</label>
          <span class="pers-val-mono font-mono tabular-nums" id="val-e-fadetime">${(env.uiFadeTimeoutMs / 1000).toFixed(1)} s</span>
        </div>
        <input type="range" id="pers-e-fadetime" class="pers-range" min="1500" max="15000" step="500" value="${env.uiFadeTimeoutMs}" />
      </div>
    </div>

    <div class="pers-colors-row">
      <label class="pers-color-field">
        <span class="pers-field-label">Barwa światła głównego</span>
        <input type="color" id="pers-e-keycolor" value="${env.keyColor}" />
      </label>

      <label class="pers-toggle-row" style="flex: 1;">
        <div>
          <span class="pers-toggle-title">Całkowite znikanie menu (Auto-Hide)</span>
          <span class="pers-toggle-sub">Menu całkowicie znika do 0% przy bezczynności lub klawiszem H</span>
        </div>
        <input type="checkbox" id="pers-e-autofade" class="pers-checkbox" ${env.uiAutoFade ? 'checked' : ''} />
      </label>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Sposób ukrywania menu (Klawisz [H] lub strefa krawędzi)</span>
      <div class="pers-segmented-group">
        ${[
          { id: 'complete', label: 'Pełne po bezczynności' },
          { id: 'manual_only', label: 'Tylko klawisz H / przycisk' }
        ].map(hm => `
          <button type="button" class="pers-seg-btn ${(env.uiHideMode || 'complete') === hm.id ? 'active' : ''}" data-hidemode="${hm.id}">
            ${hm.label}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-toggles-list">
      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Estymacja światła kamery AR</span>
          <span class="pers-toggle-sub">Automatycznie dopasowuje temperaturę barwową i kierunek światła w trybie AR</span>
        </div>
        <input type="checkbox" id="pers-e-arlight" class="pers-checkbox" ${env.arLightEstimation ? 'checked' : ''} />
      </label>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Domyślny układ okna terminala HUD</span>
      <div class="pers-segmented-group">
        ${[
          { id: 'minimized', label: 'Zminimalizowany' },
          { id: 'docked', label: 'Zadokowany' },
          { id: 'expanded', label: 'Rozwinięty' }
        ].map(m => `
          <button type="button" class="pers-seg-btn ${env.hudDefaultState === m.id ? 'active' : ''}" data-hudmode="${m.id}">
            ${m.label}
          </button>
        `).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-scene]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      personalizationManager.updateSetting('environment', 'sceneId', e.currentTarget.getAttribute('data-scene'));
      renderActiveSection();
    });
  });

  const bindEnvRange = (id, outId, key, fmt) => {
    const el = container.querySelector(`#${id}`);
    const out = container.querySelector(`#${outId}`);
    el.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      out.textContent = fmt(val);
      personalizationManager.updateSetting('environment', key, val);
    });
  };
  bindEnvRange('pers-e-angle', 'val-e-angle', 'lightAngle', v => `${Math.round(v)}°`);
  bindEnvRange('pers-e-lint', 'val-e-lint', 'lightIntensity', v => v.toFixed(2));
  bindEnvRange('pers-e-rim', 'val-e-rim', 'rimIntensity', v => v.toFixed(2));
  bindEnvRange('pers-e-fadetime', 'val-e-fadetime', 'uiFadeTimeoutMs', v => `${(v / 1000).toFixed(1)} s`);

  container.querySelector('#pers-e-keycolor').addEventListener('input', (e) => {
    personalizationManager.updateSetting('environment', 'keyColor', e.target.value);
  });
  container.querySelector('#pers-e-autofade').addEventListener('change', (e) => {
    personalizationManager.updateSetting('environment', 'uiAutoFade', e.target.checked);
  });
  container.querySelector('#pers-e-arlight').addEventListener('change', (e) => {
    personalizationManager.updateSetting('environment', 'arLightEstimation', e.target.checked);
  });

  container.querySelectorAll('[data-hudmode]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      personalizationManager.updateSetting('environment', 'hudDefaultState', e.currentTarget.getAttribute('data-hudmode'));
      renderActiveSection();
    });
  });

  container.querySelectorAll('[data-hidemode]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      personalizationManager.updateSetting('environment', 'uiHideMode', e.currentTarget.getAttribute('data-hidemode'));
      renderActiveSection();
    });
  });
}

/* --------------------------------------------------------------------------
   6. SEKCJA PRYWATNOŚCI, OFFLINE I KRYPTOGRAFII „ZNAK”
   -------------------------------------------------------------------------- */
function renderSecuritySection(container, cfg) {
  const sec = cfg.security;
  const shard = integrityCard.getShardStatus();
  const isLocked = ownerEnclave.isEnclaveLocked();

  container.innerHTML = `
    <div class="pers-section-header">
      <h3 class="pers-section-title">Prywatność, Offline &amp; Kryptografia „Znak”</h3>
      <p class="pers-section-desc">Zarządzaj podpisami HMAC shardu danych, synchronizacją bez sieci i ochroną biometryczną.</p>
    </div>

    <div class="pers-toggles-list">
      <label class="pers-toggle-row">
        <div>
          <span class="pers-toggle-title">Automatyczne pieczętowanie interakcji HMAC „Znak”</span>
          <span class="pers-toggle-sub">Generuje kryptograficzny łańcuch autentyczności dla każdej rozmowy i zdarzenia</span>
        </div>
        <input type="checkbox" id="pers-s-hmac" class="pers-checkbox" ${sec.hmacAutoSign ? 'checked' : ''} />
      </label>
    </div>

    <div class="pers-control-block">
      <span class="pers-field-label">Strategia synchronizacji offline</span>
      <div class="pers-segmented-group">
        ${[
          { id: 'hybrid', label: 'Hybrydowa (Priorytet + Batch)' },
          { id: 'local_only', label: 'Tylko lokalnie (IndexedDB)' },
          { id: 'instant', label: 'Natychmiastowa (Real-time)' }
        ].map(st => `
          <button type="button" class="pers-seg-btn ${sec.syncStrategy === st.id ? 'active' : ''}" data-sync="${st.id}">
            ${st.label}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pers-security-status-box">
      <div class="pers-sec-row">
        <span class="pers-sec-lbl">Integralność lokalnego shardu „Znak”</span>
        <span class="font-mono tabular-nums ${shard.isAuthentic ? 'text-emerald-400' : 'text-rose-400'}">
          ${shard.statusLabel} · ${shard.chainIndex} bloków
        </span>
      </div>
      <div class="pers-sec-row">
        <span class="pers-sec-lbl">Ostatni podpis HMAC</span>
        <code class="font-mono text-cyan-300 text-xs">${escapeHtml(shard.shortSignature)}</code>
      </div>
      <div class="pers-sec-row">
        <span class="pers-sec-lbl">Klucz biometryczny / Skarbiec</span>
        <span class="font-mono text-xs text-slate-300">
          ${biometricEnclave.hasRegisteredPasskey ? 'Passkey aktywny' : 'Ochrona PIN'} · ${isLocked ? 'Zaryglowany' : 'Odblokowany'}
        </span>
      </div>

      <div class="pers-sec-actions">
        <button type="button" class="pers-btn-secondary" id="pers-s-verify-shard">Zweryfikuj Shard Teraz</button>
        <button type="button" class="pers-btn-secondary" id="pers-s-sync-now">Synchronizuj Offline Teraz</button>
        <button type="button" class="pers-btn-secondary" id="pers-s-enroll-bio">Zarejestruj Passkey (Biometria)</button>
      </div>
    </div>
  `;

  container.querySelector('#pers-s-hmac').addEventListener('change', (e) => {
    personalizationManager.updateSetting('security', 'hmacAutoSign', e.target.checked);
  });

  container.querySelectorAll('[data-sync]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      personalizationManager.updateSetting('security', 'syncStrategy', e.currentTarget.getAttribute('data-sync'));
      renderActiveSection();
    });
  });

  container.querySelector('#pers-s-verify-shard').addEventListener('click', async () => {
    const res = await integrityCard.verifyShardAuthenticity();
    setFooterStatus(`Shard Znak: ${res.statusLabel} (${res.chainIndex} bloków)`);
    renderActiveSection();
  });

  container.querySelector('#pers-s-sync-now').addEventListener('click', async () => {
    const res = await syncOfflineInteractionsNow();
    const count = res?.syncedCount ?? 0;
    setFooterStatus(`Zsynchronizowano ${count} oczekujących interakcji do mózgu Ekotone`);
  });

  container.querySelector('#pers-s-enroll-bio').addEventListener('click', async () => {
    setFooterStatus('Oczekiwanie na potwierdzenie czytnika biometrycznego...');
    const res = await biometricEnclave.registerBiometricKey(cfg.ai.userName || 'Twórca Ekotone');
    if (res.success) {
      setFooterStatus('Zarejestrowano nowy klucz biometryczny Passkey!');
      renderActiveSection();
    } else {
      setFooterStatus(res.reason || 'Nie udało się zarejestrować klucza biometrycznego');
    }
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}
