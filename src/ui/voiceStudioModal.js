// @ts-nocheck -- TODO: migrate to strict checkJs
// VoiceStudioModal — Akustyczne Studio Rozwoju Mowy, Polskiego Neuro-Syntezatora i Słownika Ekotone 3D
// Zawiera 6 zakładek:
// 1. Drabina Rozwoju (5 poziomów + matryca fonetyczna + 3 osobowości + 4 misje XP)
// 2. Neuro-Syntezator & Spektrograf (Web Audio Formanty F1/F2/F3/Fn + analiza sylab/akcentu + Canvas FFT + Mikrofon)
// 3. Słownik Polski & Nauka Słów (wyszukiwarka, filtry poziomów/kategorii, odmiana gramatyczna, nauka własnych słów)
// 4. Konwersacja z Gemini (wieloturowy dialog gemini-4-hydrogen, podgląd konturu prosodii, fallback wiedzy PL)
// 5. Duet 3D z Puffikiem (scena 1/2 stworków + wyzwalacz duetu na żywo)
// 6. Integralność & Kopia JSON (FNV-1a eksport/import + bezpieczny dwustopniowy reset)

import { ekotoneVoiceModule, SPEECH_LEVELS, VOICE_PERSONALITIES } from '../ai/ekotoneVoiceModule.js';
import { ekotoneSpeechRecognition } from '../ai/ekotoneSpeechRecognition.js';
import { ekotoneDuetManager } from '../ai/ekotoneDuetManager.js';
import {
  analyzePolishText,
  POLISH_PHONETIC_LEVELS,
  POLISH_TONGUE_TWISTERS
} from '../ai/polishPhoneticAnalyzer.js';
import { polishNeuroSynth } from '../sound/polishNeuroSynth.js';
import { getLang, subscribeLang } from '../config/i18n.js';
import { publicReleasePolicy } from '../config/publicReleasePolicy.js';
import { renderNeuroVoiceView } from './neuroVoiceMonitorModal.js';
import { renderSynapticPhysicsView } from './synapticPhysicsPanel.js';

let modalOverlay = null;
let activeTab = 'progression'; // 'progression' | 'neuro_foundation' | 'synapses' | 'tuning' | 'dictionary' | 'gemini' | 'duet' | 'backup'
let unsubscribeVoice = null;
let unsubscribeLang = null;
let embeddedViewCleanup = null;
let voiceStudioHooks = {};

export function setVoiceStudioHooks(hooks = {}) {
  voiceStudioHooks = { ...voiceStudioHooks, ...hooks };
}

// Stan lokalny zakładek
let dictSearchQuery = '';
let dictCategoryFilter = 'all';
let dictLevelFilter = 'all';
let dictIncludePhrases = false;
let teachStatusMsg = '';
let isTeachingWord = false;

let phoneticInputText = 'Chrząszcz brzmi w trzcinie, a futerko Ekotone miękko faluje.';
let activePhonemeCursor = -1;
let spectrographRafId = null;

let isSendingChat = false;
let duetCustomTopic = '';
let sttLiveTranscript = '';
let isSttListening = false;
let resetConfirmArmed = false;
let resetConfirmTimer = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openVoiceStudioModal(initialTab = null) {
  if (initialTab && ['progression', 'tuning', 'dictionary', 'gemini', 'duet', 'backup', 'neuro_foundation', 'synapses'].includes(initialTab)) {
    activeTab = initialTab;
  }

  if (modalOverlay) {
    modalOverlay.hidden = false;
    renderContent();
    return;
  }

  modalOverlay = document.createElement('div');
  modalOverlay.id = 'ekotone-voice-studio-modal';
  modalOverlay.className = 'vs-modal-backdrop';
  modalOverlay.setAttribute('role', 'dialog');
  modalOverlay.setAttribute('aria-modal', 'true');
  modalOverlay.setAttribute('aria-label', 'Ekotone Voice Studio');

  modalOverlay.innerHTML = `
    <div class="vs-modal-shell">
      <header class="vs-modal-header">
        <div>
          <div class="vs-kicker font-mono">EKOTONE NEURO-VOICE · OBSIDIAN ACOUSTIC LAB</div>
          <h2 class="vs-modal-title">Studio Ewolucji Mowy, Neuro-Głosu PL &amp; Słownika</h2>
        </div>
        <button type="button" class="vs-close-btn" id="vs-modal-close" aria-label="Zamknij okno">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </header>

      <nav class="vs-tab-bar" role="tablist">
        <button type="button" class="vs-tab-btn" data-tab="progression">Drabina Rozwoju</button>
        <button type="button" class="vs-tab-btn" data-tab="neuro_foundation">Fundament Neurogłosu</button>
        <button type="button" class="vs-tab-btn" data-tab="synapses">Synapsy Fizyki</button>
        <button type="button" class="vs-tab-btn" data-tab="tuning">Neuro-Syntezator &amp; Spektrograf</button>
        <button type="button" class="vs-tab-btn" data-tab="dictionary">Słownik Polski &amp; Nauka</button>
        <button type="button" class="vs-tab-btn" data-tab="gemini">Konwersacja Gemini</button>
        <button type="button" class="vs-tab-btn" data-tab="duet">Duet z Puffikiem</button>
        <button type="button" class="vs-tab-btn" data-tab="backup">Integralność &amp; Kopia</button>
      </nav>

      <div class="vs-modal-body" id="vs-modal-body-container"></div>
    </div>
  `;

  document.body.appendChild(modalOverlay);

  modalOverlay.querySelector('#vs-modal-close').addEventListener('click', closeVoiceStudioModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeVoiceStudioModal();
  });

  modalOverlay.querySelectorAll('.vs-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-tab') || 'progression';
      stopSpectrographLoop();
      renderContent();
    });
  });

  window.addEventListener('keydown', onKeyDown);

  unsubscribeVoice = ekotoneVoiceModule.subscribe(() => {
    if (modalOverlay && !modalOverlay.hidden) {
      // Unikaj przerywania pisania w polach aktywnych podczas mowy — odświeżaj kontener tylko gdy bezpieczne
      const activeEl = document.activeElement;
      const isEditingInput = activeEl && modalOverlay.contains(activeEl) &&
        (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT');
      if (!isEditingInput) {
        renderContent();
      }
    }
  });

  unsubscribeLang = subscribeLang(() => {
    if (modalOverlay && !modalOverlay.hidden) {
      renderContent();
    }
  });

  renderContent();
}

function onKeyDown(e) {
  if (e.key === 'Escape' && modalOverlay && !modalOverlay.hidden) {
    closeVoiceStudioModal();
  }
}

export function closeVoiceStudioModal() {
  stopSpectrographLoop();
  if (embeddedViewCleanup) {
    embeddedViewCleanup();
    embeddedViewCleanup = null;
  }
  if (ekotoneSpeechRecognition.isListening) {
    ekotoneSpeechRecognition.stopListening();
  }
  if (modalOverlay) {
    modalOverlay.hidden = true;
  }
}

function stopSpectrographLoop() {
  if (spectrographRafId && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(spectrographRafId);
    spectrographRafId = null;
  }
}

function renderContent() {
  if (!modalOverlay) return;
  stopSpectrographLoop();
  if (embeddedViewCleanup) {
    embeddedViewCleanup();
    embeddedViewCleanup = null;
  }

  const isEn = getLang() === 'en';
  const snap = ekotoneVoiceModule.getSnapshot();

  const kickerEl = modalOverlay.querySelector('.vs-kicker');
  const titleEl = modalOverlay.querySelector('.vs-modal-title');
  if (kickerEl) {
    kickerEl.textContent = isEn
      ? 'EKOTONE NEURO-VOICE · OBSIDIAN ACOUSTIC LAB'
      : 'EKOTONE NEURO-GŁOS PL · LABORATORIUM AKUSTYCZNE';
  }
  if (titleEl) {
    titleEl.textContent = isEn
      ? 'Ekotone Voice Evolution, Formant Synth & Polish Lexicon'
      : 'Studio Ewolucji Mowy, Neuro-Głosu PL & Słownika Ekotone';
  }

  const tabLabels = {
    progression: isEn ? 'Evolution (1–5)' : 'Drabina Rozwoju (1–5)',
    neuro_foundation: isEn ? '🧠 Neuro-Foundation' : '🧠 Fundament Neurogłosu',
    synapses: isEn ? '⚡ Physics Synapses' : '⚡ Synapsy Fizyki',
    tuning: isEn ? 'Neuro-Synth & Scope' : 'Neuro-Syntezator & Widmo',
    dictionary: isEn ? 'Polish Lexicon' : 'Słownik Polski & Nauka',
    gemini: isEn ? 'Gemini Dialogue' : 'Konwersacja Gemini',
    duet: isEn ? '3D Duet' : 'Duet z Puffikiem',
    backup: isEn ? 'Integrity & JSON' : 'Integralność & Kopia'
  };

  modalOverlay.querySelectorAll('.vs-tab-btn').forEach((btn) => {
    const tKey = btn.getAttribute('data-tab');
    btn.textContent = tabLabels[tKey] || tKey;
    btn.classList.toggle('active', tKey === activeTab);
  });

  const bodyContainer = modalOverlay.querySelector('#vs-modal-body-container');
  if (!bodyContainer) return;

  switch (activeTab) {
    case 'progression':
      bodyContainer.innerHTML = renderProgressionTab(snap, isEn);
      attachProgressionEvents(bodyContainer);
      break;
    case 'neuro_foundation':
      bodyContainer.replaceChildren();
      embeddedViewCleanup = renderNeuroVoiceView(bodyContainer, { embedded: true });
      break;
    case 'synapses':
      bodyContainer.replaceChildren();
      embeddedViewCleanup = renderSynapticPhysicsView(bodyContainer, {
        embedded: true,
        onGravityChange: voiceStudioHooks.onGravityChange
      });
      break;
    case 'tuning':
      bodyContainer.innerHTML = renderTuningTab(snap, isEn);
      attachTuningEvents(bodyContainer);
      break;
    case 'dictionary':
      bodyContainer.innerHTML = renderDictionaryTab(snap, isEn);
      attachDictionaryEvents(bodyContainer);
      break;
    case 'gemini':
      bodyContainer.innerHTML = renderGeminiTab(snap, isEn);
      attachGeminiEvents(bodyContainer);
      break;
    case 'duet':
      bodyContainer.innerHTML = renderDuetTab(snap, isEn);
      attachDuetEvents(bodyContainer);
      break;
    case 'backup':
      bodyContainer.innerHTML = renderBackupTab(snap, isEn);
      attachBackupEvents(bodyContainer);
      break;
    default:
      bodyContainer.innerHTML = '';
      break;
  }
}

// =============================================================================
// TAB 1: Drabina Rozwoju (5 Poziomów + Matryca Fonetyczna PL + Osobowości + Misje)
// =============================================================================
function renderProgressionTab(snap, isEn) {
  const modeNames = {
    hybrid: isEn ? 'Hybrid Formant + PL' : 'Hybrydowy (Formanty + PL)',
    formant: isEn ? 'Pure Web Audio Formants' : 'Czyste Formanty Web Audio',
    system: isEn ? 'System Voice + DSP' : 'Systemowy PL + Bio-DSP'
  };

  const personalitiesHtml = VOICE_PERSONALITIES.map((p) => {
    const isActive = snap.personality === p.id;
    const badge = isEn ? p.badgeEn : p.badgePl;
    const name = isEn ? p.nameEn : p.namePl;
    const desc = isEn ? p.descEn : p.descPl;
    return `
      <button
        type="button"
        class="vs-personality-card ${isActive ? 'is-active' : ''}"
        data-personality-id="${p.id}"
        aria-pressed="${isActive ? 'true' : 'false'}"
      >
        <div class="vs-personality-top">
          <span class="vs-personality-badge font-mono">${esc(badge)}</span>
          <span class="vs-aura-swatch" aria-hidden="true" style="background: linear-gradient(135deg, ${p.auraColors.low}, ${p.auraColors.high});"></span>
        </div>
        <div class="vs-personality-name">${esc(name)}</div>
        <div class="vs-personality-desc">${esc(desc)}</div>
        <div class="vs-personality-meta font-mono tabular-nums">
          ${p.pitchOffset >= 0 ? '+' : ''}${p.pitchOffset.toFixed(2)} ${isEn ? 'pitch' : 'F0'} · ${p.rateOffset >= 0 ? '+' : ''}${p.rateOffset.toFixed(2)} ${isEn ? 'rate' : 'tempo'}
        </div>
      </button>
    `;
  }).join('');

  const quests = snap.quests || [];
  const questsHtml = quests.map((q) => `
    <div class="vs-quest-card ${q.completed ? 'is-completed' : ''}">
      <div class="vs-quest-head">
        <span class="vs-quest-title">${esc(q.icon)} ${esc(q.title)}</span>
        <span class="vs-quest-xp font-mono tabular-nums">${q.completed ? (isEn ? '● DONE' : '● UKOŃCZONO') : `+${q.rewardXp} XP`}</span>
      </div>
      <p class="vs-quest-desc">${esc(q.description)}</p>
      <div class="vs-quest-progress-row">
        <div class="vs-progress-track">
          <div class="vs-progress-bar ${q.completed ? 'is-complete' : ''}" style="width: ${q.pct}%;"></div>
        </div>
        <span class="vs-quest-count font-mono tabular-nums">${q.current}/${q.target}</span>
      </div>
    </div>
  `).join('');

  const levelsHtml = SPEECH_LEVELS.map((lvl) => {
    const isCurrent = snap.level === lvl.level;
    const isUnlocked = snap.level >= lvl.level;
    const title = isEn ? lvl.titleEn : lvl.titlePl;
    const desc = isEn ? lvl.descriptionEn : lvl.descriptionPl;
    const phonStage = POLISH_PHONETIC_LEVELS.find((p) => p.level === lvl.level);
    const phonBadge = phonStage ? (isEn ? phonStage.badgeEn : phonStage.badgePl) : '';
    const phonList = phonStage ? phonStage.phonemes.join(' · ') : '';

    return `
      <div class="vs-level-card ${isCurrent ? 'is-current' : ''} ${isUnlocked ? 'is-unlocked' : 'is-locked'}">
        <div class="vs-level-head">
          <div class="vs-level-badge font-mono">
            ${isCurrent ? '▶ ' : isUnlocked ? '● ' : '○ '}${isEn ? 'LEVEL' : 'POZIOM'} ${lvl.level}
          </div>
          <div class="vs-level-xp font-mono tabular-nums">
            ${lvl.xpMin} – ${lvl.xpNext} XP
          </div>
        </div>
        <h4 class="vs-level-title">${esc(title)}</h4>
        <p class="vs-level-desc">${esc(desc)}</p>
        <div class="vs-level-phonetics">
          <div class="vs-level-phon-title">${esc(phonBadge)}</div>
          <div class="vs-level-phon-list font-mono">${esc(phonList)}</div>
        </div>
        <div class="vs-level-meta font-mono tabular-nums">
          ${isEn ? 'Pitch' : 'Ton'}: ${lvl.pitch}x · ${isEn ? 'Rate' : 'Tempo'}: ${lvl.rate}x
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="vs-tab-section">
      <div class="vs-hero-stats">
        <div class="vs-stat-box">
          <span class="vs-stat-label">${isEn ? 'Active Stage' : 'Etap Ewolucji'}</span>
          <span class="vs-stat-value font-mono tabular-nums">${snap.level} / 5</span>
          <span class="vs-stat-sub">${esc(snap.levelTitle)} · ${esc(snap.phoneticBadge)}</span>
        </div>
        <div class="vs-stat-box">
          <span class="vs-stat-label">${isEn ? 'Experience Points' : 'Punkty Doświadczenia'}</span>
          <span class="vs-stat-value font-mono tabular-nums">${snap.xp} / ${snap.xpNext} XP</span>
          <div class="vs-progress-track">
            <div class="vs-progress-bar" style="width: ${snap.progressPct}%;"></div>
          </div>
        </div>
        <div class="vs-stat-box">
          <span class="vs-stat-label">${isEn ? 'Neuro-Voice Mode' : 'Silnik Neuro-Głosu'}</span>
          <span class="vs-stat-value">${esc(snap.personalityName)}</span>
          <span class="vs-stat-sub font-mono">${esc(modeNames[snap.synthesisMode] || snap.synthesisMode)}</span>
        </div>
        <div class="vs-stat-box">
          <span class="vs-stat-label">${isEn ? 'Polish Lexicon & Activity' : 'Słownik PL & Aktywność'}</span>
          <span class="vs-stat-value font-mono tabular-nums">${snap.vocabularyCount} ${isEn ? 'words' : 'słów'}</span>
          <span class="vs-stat-sub font-mono tabular-nums">${snap.customDictionaryCount} ${isEn ? 'taught' : 'własnych'} · ${snap.stats.petCount} ${isEn ? 'pets' : 'głaskań'} · ${snap.stats.saltoCount} ${isEn ? 'flips' : 'salt'}</span>
        </div>
      </div>

      <div class="vs-section-title">
        <div>
          <h3>${isEn ? 'Voice Personality & 3D Particle Aura' : 'Osobowość Głosu & Paleta Aury 3D'}</h3>
          <p class="vs-subtitle">${isEn ? 'Adjusts timbre, F0 register, and 3D particle colors around Ekotone.' : 'Kształtuje rejestr F0, styl odpowiedzi AI i kolory aury 3D wokół Ekotone.'}</p>
        </div>
        <div class="vs-actions-row">
          <button type="button" class="vs-btn vs-btn-primary vs-btn-sm" id="btn-quick-sample-speech">
            🔊 ${isEn ? 'Speak Thought' : 'Wypowiedz Myśl Ekotone'}
          </button>
          <button type="button" class="vs-btn vs-btn-sm" id="btn-open-neuro-lab">
            🎛️ ${isEn ? 'Open Formant Lab' : 'Otwórz Spektrograf PL'}
          </button>
        </div>
      </div>

      <div class="vs-personalities-grid">${personalitiesHtml}</div>

      <div class="vs-section-title">
        <div>
          <h3>${isEn ? 'Speech Evolution Quests' : 'Misje Mowy & Bonusy XP'}</h3>
          <p class="vs-subtitle">${isEn ? '3D touch, flips, dialogues, and duets accelerate Ekotone speech mastery.' : 'Dotyk, salta 3D, rozmowy i duety z Puffikiem przyspieszają rozwój głosu.'}</p>
        </div>
      </div>

      <div class="vs-quests-grid">${questsHtml}</div>

      <div class="vs-section-title">
        <div>
          <h3>${isEn ? '5 Speech & Polish Phonetics Stages' : '5 Poziomów Rozwoju Mowy & Zakres Polskich Głosek'}</h3>
          <p class="vs-subtitle">${isEn ? 'Each stage expands vocal formants, Polish clusters, and syntax.' : 'Każdy awans odblokowuje kolejne klasy głosek polskich, nosówki, szeleszczące oraz zbitki.'}</p>
        </div>
      </div>

      <div class="vs-levels-grid">${levelsHtml}</div>
    </div>
  `;
}

function attachProgressionEvents(container) {
  const btn = container.querySelector('#btn-quick-sample-speech');
  if (btn) {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const text = await ekotoneVoiceModule.generateSpeechUtterance({ reason: 'przegląd drabiny rozwoju mowy' });
      if (text) ekotoneVoiceModule.speak(text);
      setTimeout(() => { btn.disabled = false; }, 1100);
    });
  }

  const labBtn = container.querySelector('#btn-open-neuro-lab');
  if (labBtn) {
    labBtn.addEventListener('click', () => {
      activeTab = 'tuning';
      renderContent();
    });
  }

  container.querySelectorAll('.vs-personality-card').forEach((card) => {
    card.addEventListener('click', () => {
      const pid = card.getAttribute('data-personality-id');
      if (!pid) return;
      const cfg = ekotoneVoiceModule.setPersonality(pid);
      const isEn = getLang() === 'en';
      ekotoneVoiceModule.speak(isEn ? cfg.sampleEn : cfg.samplePl);
      renderContent();
    });
  });
}

// =============================================================================
// TAB 2: Neuro-Syntezator Polskiej Mowy & Spektrograf Formantów na Żywo
// =============================================================================
function renderTuningTab(snap, isEn) {
  const settings = ekotoneVoiceModule.getVoiceSettings();
  const neuro = ekotoneVoiceModule.getNeuroSettings();
  const mode = ekotoneVoiceModule.getSynthesisMode();
  const isMicSupported = ekotoneSpeechRecognition.isSupported();
  const analysis = analyzePolishText(phoneticInputText, { rate: settings.rate });

  const modes = [
    {
      id: 'hybrid',
      label: isEn ? 'Hybrid PL + Formant DSP' : 'Hybrydowy (Formanty + PL)',
      hint: isEn ? 'Combines Polish voice with real-time Web Audio formant bed & FFT.' : 'Łączy głos PL z torem formantowym Web Audio i widmem FFT.'
    },
    {
      id: 'formant',
      label: isEn ? 'Pure Web Audio Formants' : 'Czyste Formanty Web Audio',
      hint: isEn ? '100% standalone procedural F0 + F1/F2/F3 + nasal Fn + sibilants.' : '100% niezależna synteza F0, F1–F3, ą/ę oraz sz/cz/ś/ć w Web Audio.'
    },
    {
      id: 'system',
      label: isEn ? 'System Voice + Bio-DSP' : 'Systemowy PL + Bio-DSP',
      hint: isEn ? 'Native browser TTS with bio-acoustic chirp onset.' : 'Systemowy głos przeglądarki z bio-akustycznym początkiem.'
    }
  ];

  const modeBtnsHtml = modes.map((m) => `
    <button
      type="button"
      class="vs-mode-card ${mode === m.id ? 'is-active' : ''}"
      data-synth-mode="${m.id}"
      aria-pressed="${mode === m.id ? 'true' : 'false'}"
    >
      <div class="vs-mode-name">${esc(m.label)}</div>
      <div class="vs-mode-hint">${esc(m.hint)}</div>
    </button>
  `).join('');

  const twistersHtml = POLISH_TONGUE_TWISTERS.map((tt) => `
    <button type="button" class="vs-filter-btn vs-twister-btn" data-twister="${esc(tt.text)}">
      ${esc(tt.labelPl)}
    </button>
  `).join('');

  const phonemeTokensHtml = analysis.frames.slice(0, 72).map((f, idx) => {
    if (f.type === 'pause') {
      return '<span class="vs-phon-sep">·</span>';
    }
    const isActive = idx === activePhonemeCursor;
    const isNasal = f.nasalGain > 0.2;
    const isSibilant = f.type === 'sibilant' || f.type === 'affricate';
    const cls = [
      'vs-phon-chip',
      f.stressed ? 'is-stressed' : '',
      isNasal ? 'is-nasal' : '',
      isSibilant ? 'is-sibilant' : '',
      isActive ? 'is-playing-frame' : ''
    ].filter(Boolean).join(' ');
    return `<span class="${cls}" data-frame-idx="${idx}" title="F1:${f.formantsHz[0]} F2:${f.formantsHz[1]} Hz">[${esc(f.symbol)}/${esc(f.ipa)}]</span>`;
  }).join('');

  const telemetry = polishNeuroSynth.getTelemetry();

  return `
    <div class="vs-tab-section">
      <div class="vs-section-title">
        <div>
          <h3>${isEn ? 'Polish Neuro-Voice Acoustic Synthesizer' : 'Zaawansowany Neuro-Syntezator Mowy Polskiej'}</h3>
          <p class="vs-subtitle">${isEn ? 'Select synthesis engine, tune vocal tract formants, and inspect live Polish phonetics.' : 'Przełącz silnik akustyczny, dostrój formanty traktu głosowego i obserwuj widmo na żywo.'}</p>
        </div>
        <div class="vs-actions-row">
          <button type="button" class="vs-btn vs-btn-primary" id="btn-play-phonetics">
            ▶ ${isEn ? 'Synthesize Polish Text' : 'Syntezuj Mowę PL'}
          </button>
          <button type="button" class="vs-btn" id="btn-stop-phonetics">
            ■ ${isEn ? 'Stop' : 'Zatrzymaj'}
          </button>
        </div>
      </div>

      <div class="vs-mode-grid">${modeBtnsHtml}</div>

      <div class="vs-acoustic-console">
        <div class="vs-tuning-panel vs-console-controls">
          <div class="vs-panel-kicker font-mono">${isEn ? 'VOCAL TRACT & PROSODY PARAMETERS' : 'PARAMETRY KRTANI I TRAKTU GŁOSOWEGO'}</div>

          <div class="vs-control-group">
            <div class="vs-label-row">
              <label for="vs-slider-pitch">${isEn ? 'Base Pitch (F0)' : 'Wysokość Tonu (F0)'}</label>
              <span class="font-mono tabular-nums" id="vs-val-pitch">${settings.pitch.toFixed(2)}x</span>
            </div>
            <input type="range" id="vs-slider-pitch" min="0.6" max="2.0" step="0.05" value="${settings.pitch}">
          </div>

          <div class="vs-control-group">
            <div class="vs-label-row">
              <label for="vs-slider-rate">${isEn ? 'Articulation Rate' : 'Tempo Artykulacji'}</label>
              <span class="font-mono tabular-nums" id="vs-val-rate">${settings.rate.toFixed(2)}x</span>
            </div>
            <input type="range" id="vs-slider-rate" min="0.5" max="1.8" step="0.05" value="${settings.rate}">
          </div>

          <div class="vs-control-group">
            <div class="vs-label-row">
              <label for="vs-slider-volume">${isEn ? 'Master Gain' : 'Głośność Wyjścia'}</label>
              <span class="font-mono tabular-nums" id="vs-val-volume">${Math.round(settings.volume * 100)}%</span>
            </div>
            <input type="range" id="vs-slider-volume" min="0.0" max="1.0" step="0.05" value="${settings.volume}">
          </div>

          <div class="vs-control-group">
            <div class="vs-label-row">
              <label for="vs-slider-nasal">${isEn ? 'Nasal Resonance (ą/ę)' : 'Rezonans Nosowy (ą, ę, ń)'}</label>
              <span class="font-mono tabular-nums" id="vs-val-nasal">${Math.round(neuro.nasalityGain * 100)}%</span>
            </div>
            <input type="range" id="vs-slider-nasal" min="0.2" max="1.6" step="0.05" value="${neuro.nasalityGain}">
          </div>

          <div class="vs-control-group">
            <div class="vs-label-row">
              <label for="vs-slider-sibilance">${isEn ? 'Sibilant Crispness (ś/sz/cz)' : 'Szum Szeleszczących (ś, sz, cz)'}</label>
              <span class="font-mono tabular-nums" id="vs-val-sibilance">${Math.round(neuro.sibilanceCrispness * 100)}%</span>
            </div>
            <input type="range" id="vs-slider-sibilance" min="0.2" max="1.6" step="0.05" value="${neuro.sibilanceCrispness}">
          </div>

          <div class="vs-control-group">
            <div class="vs-label-row">
              <label for="vs-slider-vibrato">${isEn ? 'LFO Vibrato Depth' : 'Wibrato Krtaniowe LFO'}</label>
              <span class="font-mono tabular-nums" id="vs-val-vibrato">${Math.round(neuro.vibratoDepth * 100)}%</span>
            </div>
            <input type="range" id="vs-slider-vibrato" min="0.0" max="1.0" step="0.05" value="${neuro.vibratoDepth}">
          </div>

          <div class="vs-control-group">
            <div class="vs-label-row">
              <label for="vs-slider-warmth">${isEn ? 'Formant Shift (F1/F2)' : 'Przesunięcie Formantów'}</label>
              <span class="font-mono tabular-nums" id="vs-val-warmth">${neuro.warmthHz.toFixed(2)}x</span>
            </div>
            <input type="range" id="vs-slider-warmth" min="0.75" max="1.30" step="0.05" value="${neuro.warmthHz}">
          </div>

          <div class="vs-actions-row">
            <button type="button" class="vs-btn vs-btn-sm" id="btn-test-tuning">🔊 ${isEn ? 'Quick Test' : 'Szybki Test'}</button>
            <button type="button" class="vs-btn vs-btn-sm" id="btn-reset-tuning">${isEn ? 'Defaults' : 'Domyślne'}</button>
          </div>
        </div>

        <div class="vs-console-stage">
          <div class="vs-spectrograph-card">
            <div class="vs-spectrograph-head">
              <span class="vs-panel-kicker font-mono">${isEn ? 'LIVE FORMANT & FFT SPECTROGRAPH (0–4.5 kHz)' : 'SPEKTROGRAF FORMANTÓW & FALA AKUSTYCZNA NA ŻYWO'}</span>
              <span class="vs-live-badge font-mono tabular-nums" id="vs-spec-telemetry">
                ${telemetry.isPlaying ? '● AKTYWNY' : '○ GOTOWY'} · F0 ${telemetry.activeF0} Hz · F1 ${telemetry.activeF1} · F2 ${telemetry.activeF2} · F3 ${telemetry.activeF3} Hz
              </span>
            </div>
            <canvas id="vs-spectrograph-canvas" class="vs-spectrograph-canvas"></canvas>
          </div>

          <div class="vs-phonetic-deck">
            <div class="vs-label-row">
              <label for="vs-phonetic-input" class="vs-panel-kicker font-mono">${isEn ? 'POLISH PHONETIC & SYLLABLE ANALYZER' : 'ANALIZATOR FONETYKI, SYLAB I AKCENTU POLSKIEGO'}</label>
              <span class="font-mono tabular-nums vs-subtitle">${analysis.words.length} ${isEn ? 'words' : 'słów'} · ${analysis.totalDurationMs} ms</span>
            </div>
            <div class="vs-input-group">
              <input type="text" id="vs-phonetic-input" class="vs-text-input" value="${esc(phoneticInputText)}" placeholder="Wpisz dowolne polskie zdanie z ą, ć, ę, ł, ń, ó, ś, ź, ż, sz, cz...">
              <button type="button" class="vs-btn vs-btn-primary vs-btn-sm" id="btn-analyze-speak">▶ ${isEn ? 'Speak' : 'Mów'}</button>
            </div>
            <div class="vs-filter-bar">${twistersHtml}</div>

            <div class="vs-phonetic-readout">
              <div class="vs-phon-line">
                <span class="vs-phon-label font-mono">${isEn ? 'SYLLABLES & STRESS:' : 'SYLABY & AKCENT:'}</span>
                <span class="vs-phon-syllables font-mono" id="vs-phon-syllables">${esc(analysis.syllablesJoined || '—')}</span>
              </div>
              <div class="vs-phon-line">
                <span class="vs-phon-label font-mono">IPA / TRANSKRYPCJA:</span>
                <span class="vs-phon-ipa font-mono" id="vs-phon-ipa">${esc(analysis.phoneticTranscription || '—')}</span>
              </div>
              <div class="vs-phon-chips" id="vs-phon-chips">${phonemeTokensHtml}</div>
            </div>
          </div>

          <div class="vs-mic-inline ${isSttListening ? 'is-recording' : ''}">
            <button type="button" class="vs-mic-circle vs-mic-circle-sm ${isSttListening ? 'is-active' : ''}" id="btn-toggle-mic" ${!isMicSupported ? 'disabled' : ''}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                <line x1="12" y1="19" x2="12" y2="22"></line>
              </svg>
            </button>
            <div class="vs-mic-inline-text">
              <div class="vs-mic-status font-mono">
                ${!isMicSupported
                  ? (isEn ? 'SpeechRecognition unavailable in this browser' : 'Mikrofon SpeechRecognition niedostępny w tej przeglądarce')
                  : isSttListening
                    ? (isEn ? '● Listening... Speak Polish or English' : '● Nasłuchuję mikrofonu... Mów po polsku')
                    : (isEn ? 'Voice input to Ekotone (click mic)' : 'Wejście głosowe mikrofonem (kliknij, aby rozmawiać)')}
              </div>
              <div class="vs-live-transcript" id="vs-live-transcript">
                ${sttLiveTranscript ? `„${esc(sttLiveTranscript)}”` : (isEn ? 'Transcript appears here and triggers a Gemini/Neuro reply.' : 'Rozpoznana wypowiedź uruchomi odpowiedź Ekotone.')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function startSpectrographLoop(container) {
  const canvas = container.querySelector('#vs-spectrograph-canvas');
  const telemetryEl = container.querySelector('#vs-spec-telemetry');
  if (!canvas) return;

  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const freqBuf = new Uint8Array(512);
  const timeBuf = new Uint8Array(512);

  let lastTelemetryStr = '';
  let lastIdleDrawAt = 0;

  const drawFrame = () => {
    if (!modalOverlay || modalOverlay.hidden || activeTab !== 'tuning') return;

    const tel = polishNeuroSynth.getTelemetry();
    const now = performance.now();
    if (!tel.isPlaying && lastTelemetryStr && now - lastIdleDrawAt < 350) {
      spectrographRafId = requestAnimationFrame(drawFrame);
      return;
    }
    if (!tel.isPlaying) {
      lastIdleDrawAt = now;
    }

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 560));
    const h = Math.max(140, Math.round(rect.height || 175));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Tło i siatka kalibracyjna
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 4; x++) {
      const px = (w / 4) * x;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
    }
    for (let y = 1; y <= 3; y++) {
      const py = (h / 4) * y;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    const hasAudioData = polishNeuroSynth.getAnalyserData(timeBuf, freqBuf);

    // Słupki widma FFT (zakres 0..4.8 kHz)
    const barsCount = 56;
    const barW = (w - 16) / barsCount;
    for (let i = 0; i < barsCount; i++) {
      const binIdx = Math.min(freqBuf.length - 1, Math.round(i * 1.9));
      const rawVal = hasAudioData && tel.isPlaying ? freqBuf[binIdx] / 255 : (tel.isPlaying ? 0.15 : 0.03);
      // Subtelne podbicie w okolicach aktywnych formantów gdy trwa mowa
      const hzApprox = (i / barsCount) * 4500;
      const f1Boost = tel.isPlaying ? Math.exp(-Math.pow((hzApprox - tel.activeF1) / 280, 2)) * 0.45 : 0;
      const f2Boost = tel.isPlaying ? Math.exp(-Math.pow((hzApprox - tel.activeF2) / 360, 2)) * 0.35 : 0;
      const amp = Math.min(1, Math.max(rawVal, (f1Boost + f2Boost) * 0.65));

      const bh = amp * (h - 28);
      const bx = 8 + i * barW;
      const by = h - 14 - bh;
      ctx.fillStyle = i > 34 ? 'rgba(245, 158, 11, 0.68)' : 'rgba(6, 182, 212, 0.68)';
      ctx.fillRect(bx, by, Math.max(2, barW - 2), bh);
    }

    // Markery formantów F1, F2, F3
    const markers = [
      { label: 'F1', hz: tel.activeF1, color: '#22d3ee' },
      { label: 'F2', hz: tel.activeF2, color: '#34d399' },
      { label: 'F3', hz: tel.activeF3, color: '#f59e0b' }
    ];
    markers.forEach((m) => {
      const normX = Math.max(0.03, Math.min(0.97, m.hz / 4500));
      const mx = 8 + normX * (w - 16);
      ctx.strokeStyle = m.color;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, 14);
      ctx.lineTo(mx, h - 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = m.color;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(m.label, mx + 3, 12);
    });

    // Nakładka fali czasowej (oscyloskop)
    ctx.strokeStyle = tel.isPlaying ? '#e0f2fe' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const waveSamples = 128;
    for (let i = 0; i < waveSamples; i++) {
      const px = (i / (waveSamples - 1)) * w;
      let normY = 0;
      if (hasAudioData && tel.isPlaying) {
        const idx = Math.floor((i / waveSamples) * timeBuf.length);
        normY = (timeBuf[idx] - 128) / 128;
      } else if (tel.isPlaying) {
        normY = Math.sin(i * 0.45 + performance.now() * 0.02) * 0.35 * (tel.visemeOpenness || 0.5);
      }
      const py = h * 0.42 + normY * (h * 0.28);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Etykiety skali Hz
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ['0 Hz', '1.1 kHz', '2.2 kHz', '3.4 kHz', '4.5 kHz'].forEach((lbl, idx) => {
      const lx = Math.min(w - 44, Math.max(6, (w / 4) * idx - (idx === 4 ? 42 : 0)));
      ctx.fillText(lbl, lx, h - 3);
    });

    // Aktywny fonem w rogu
    if (tel.isPlaying && tel.activePhoneme && tel.activePhoneme.trim()) {
      ctx.fillStyle = 'rgba(6, 182, 212, 0.18)';
      ctx.fillRect(w - 92, 8, 82, 24);
      ctx.strokeStyle = '#06b6d4';
      ctx.strokeRect(w - 92, 8, 82, 24);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(`[${tel.activePhoneme}/${tel.activeIpa}]`, w - 84, 24);
    }

    ctx.restore();

    if (telemetryEl) {
      const nextStr = `${tel.isPlaying ? '● AKTYWNY' : '○ GOTOWY'} · F0 ${tel.activeF0} Hz · F1 ${tel.activeF1} · F2 ${tel.activeF2} · F3 ${tel.activeF3} Hz`;
      if (nextStr !== lastTelemetryStr) {
        lastTelemetryStr = nextStr;
        telemetryEl.textContent = nextStr;
      }
    }

    spectrographRafId = requestAnimationFrame(drawFrame);
  };

  spectrographRafId = requestAnimationFrame(drawFrame);
}

function attachTuningEvents(container) {
  startSpectrographLoop(container);

  container.querySelectorAll('.vs-mode-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.getAttribute('data-synth-mode');
      ekotoneVoiceModule.setSynthesisMode(nextMode);
      renderContent();
    });
  });

  const bindRange = (id, valId, formatter, setter) => {
    const el = container.querySelector(id);
    const valEl = container.querySelector(valId);
    if (!el) return;
    el.addEventListener('input', () => {
      const num = parseFloat(el.value);
      if (valEl) valEl.textContent = formatter(num);
      setter(num);
    });
  };

  bindRange('#vs-slider-pitch', '#vs-val-pitch', (v) => v.toFixed(2) + 'x', (v) => ekotoneVoiceModule.updateVoiceSettings({ pitch: v }));
  bindRange('#vs-slider-rate', '#vs-val-rate', (v) => v.toFixed(2) + 'x', (v) => ekotoneVoiceModule.updateVoiceSettings({ rate: v }));
  bindRange('#vs-slider-volume', '#vs-val-volume', (v) => Math.round(v * 100) + '%', (v) => ekotoneVoiceModule.updateVoiceSettings({ volume: v }));
  bindRange('#vs-slider-nasal', '#vs-val-nasal', (v) => Math.round(v * 100) + '%', (v) => ekotoneVoiceModule.updateNeuroSettings({ nasalityGain: v }));
  bindRange('#vs-slider-sibilance', '#vs-val-sibilance', (v) => Math.round(v * 100) + '%', (v) => ekotoneVoiceModule.updateNeuroSettings({ sibilanceCrispness: v }));
  bindRange('#vs-slider-vibrato', '#vs-val-vibrato', (v) => Math.round(v * 100) + '%', (v) => ekotoneVoiceModule.updateNeuroSettings({ vibratoDepth: v }));
  bindRange('#vs-slider-warmth', '#vs-val-warmth', (v) => v.toFixed(2) + 'x', (v) => ekotoneVoiceModule.updateNeuroSettings({ warmthHz: v }));

  const phonInput = container.querySelector('#vs-phonetic-input');
  const updateLivePhoneticPreview = (txt) => {
    phoneticInputText = txt;
    const analysis = analyzePolishText(txt, { rate: ekotoneVoiceModule.getVoiceSettings().rate });
    const syllEl = container.querySelector('#vs-phon-syllables');
    const ipaEl = container.querySelector('#vs-phon-ipa');
    const chipsEl = container.querySelector('#vs-phon-chips');
    if (syllEl) syllEl.textContent = analysis.syllablesJoined || '—';
    if (ipaEl) ipaEl.textContent = analysis.phoneticTranscription || '—';
    if (chipsEl) {
      chipsEl.innerHTML = analysis.frames.slice(0, 72).map((f, idx) => {
        if (f.type === 'pause') return '<span class="vs-phon-sep">·</span>';
        const cls = ['vs-phon-chip', f.stressed ? 'is-stressed' : '', f.nasalGain > 0.2 ? 'is-nasal' : '', (f.type === 'sibilant' || f.type === 'affricate') ? 'is-sibilant' : ''].filter(Boolean).join(' ');
        return `<span class="${cls}" data-frame-idx="${idx}">[${esc(f.symbol)}/${esc(f.ipa)}]</span>`;
      }).join('');
    }
  };

  if (phonInput) {
    phonInput.addEventListener('input', () => {
      updateLivePhoneticPreview(phonInput.value);
    });
  }

  container.querySelectorAll('.vs-twister-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const txt = btn.getAttribute('data-twister') || '';
      if (phonInput) phonInput.value = txt;
      updateLivePhoneticPreview(txt);
      runPhoneticPlayback(txt, container);
    });
  });

  const playPhonBtn = container.querySelector('#btn-play-phonetics');
  const speakPhonBtn = container.querySelector('#btn-analyze-speak');
  const triggerPlay = () => runPhoneticPlayback(phonInput?.value || phoneticInputText, container);
  if (playPhonBtn) playPhonBtn.addEventListener('click', triggerPlay);
  if (speakPhonBtn) speakPhonBtn.addEventListener('click', triggerPlay);

  const stopPhonBtn = container.querySelector('#btn-stop-phonetics');
  if (stopPhonBtn) {
    stopPhonBtn.addEventListener('click', () => {
      activePhonemeCursor = -1;
      ekotoneVoiceModule.stopSpeaking();
      container.querySelectorAll('.vs-phon-chip.is-playing-frame').forEach((c) => c.classList.remove('is-playing-frame'));
    });
  }

  const testBtn = container.querySelector('#btn-test-tuning');
  if (testBtn) {
    testBtn.addEventListener('click', () => {
      const isEn = getLang() === 'en';
      ekotoneVoiceModule.speak(isEn ? 'Hello! My acoustic formant resonance feels crisp.' : 'Cześć! Mój polski neuro-głos brzmi krystalicznie i ciepło.');
    });
  }

  const resetBtn = container.querySelector('#btn-reset-tuning');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      ekotoneVoiceModule.updateVoiceSettings({ pitch: 1.35, rate: 1.05, volume: 1.0 });
      ekotoneVoiceModule.updateNeuroSettings({ vibratoDepth: 0.35, nasalityGain: 1.0, sibilanceCrispness: 1.0, warmthHz: 1.0 });
      renderContent();
    });
  }

  const micBtn = container.querySelector('#btn-toggle-mic');
  if (micBtn) {
    micBtn.addEventListener('click', () => {
      if (ekotoneSpeechRecognition.isListening) {
        ekotoneSpeechRecognition.stopListening();
        isSttListening = false;
        renderContent();
      } else {
        sttLiveTranscript = '';
        ekotoneSpeechRecognition.callbacks.onStart = () => {
          isSttListening = true;
          renderContent();
        };
        ekotoneSpeechRecognition.callbacks.onResult = (transcript) => {
          sttLiveTranscript = transcript;
          const trEl = container.querySelector('#vs-live-transcript');
          if (trEl) trEl.textContent = `„${transcript}”`;
        };
        ekotoneSpeechRecognition.callbacks.onFinalResult = (finalText) => {
          isSttListening = false;
          ekotoneVoiceModule.handleUserSpeechInput(finalText);
          renderContent();
        };
        ekotoneSpeechRecognition.callbacks.onError = () => {
          isSttListening = false;
          renderContent();
        };
        ekotoneSpeechRecognition.callbacks.onEnd = () => {
          isSttListening = false;
          renderContent();
        };
        ekotoneSpeechRecognition.startListening();
      }
    });
  }
}

function runPhoneticPlayback(text, container) {
  const clean = String(text || '').trim();
  if (!clean) return;
  ekotoneVoiceModule.practicePolishPhonetics(clean, {
    onPhonemeFrame: (_frame, idx) => {
      activePhonemeCursor = idx;
      if (!container) return;
      container.querySelectorAll('.vs-phon-chip.is-playing-frame').forEach((el) => el.classList.remove('is-playing-frame'));
      if (idx >= 0) {
        const target = container.querySelector(`.vs-phon-chip[data-frame-idx="${idx}"]`);
        if (target) target.classList.add('is-playing-frame');
      }
    }
  });
}

// =============================================================================
// TAB 3: Słownik Polski & Nauka Własnych Słów
// =============================================================================
function renderDictionaryTab(snap, isEn) {
  const lexicon = ekotoneVoiceModule.getUnifiedLexicon({
    search: dictSearchQuery,
    category: dictCategoryFilter,
    levelFilter: dictLevelFilter
  });

  const categories = [
    { id: 'all', label: isEn ? 'All' : 'Wszystkie' },
    { id: 'user', label: isEn ? 'Taught by You' : 'Twoje Słowa' },
    { id: 'fonetyka', label: isEn ? 'Phonetics' : 'Fonetyka PL' },
    { id: 'kosmos', label: isEn ? 'Cosmos' : 'Kosmos' },
    { id: 'natura', label: isEn ? 'Nature' : 'Natura' },
    { id: 'emocje', label: isEn ? 'Emotions' : 'Emocje' },
    { id: 'technologia', label: isEn ? 'Tech & AI' : 'Technologia' },
    { id: 'akrobatyka', label: isEn ? '3D Flips' : 'Akrobatyka' },
    { id: 'powitania', label: isEn ? 'Greetings' : 'Powitania' }
  ];

  const catBtnsHtml = categories.map((c) => `
    <button type="button" class="vs-filter-btn ${dictCategoryFilter === c.id ? 'active' : ''}" data-dict-cat="${c.id}">
      ${esc(c.label)}
    </button>
  `).join('');

  const lvlBtnsHtml = ['all', 1, 2, 3, 4, 5].map((lv) => `
    <button type="button" class="vs-filter-btn ${String(dictLevelFilter) === String(lv) ? 'active' : ''}" data-dict-lvl="${lv}">
      ${lv === 'all' ? (isEn ? 'All Levels' : 'Poz. 1–5') : `${isEn ? 'Lv' : 'Poz.'} ${lv}`}
    </button>
  `).join('');

  const lexCardsHtml = lexicon.map((entry) => `
    <div class="vs-lex-card ${entry.unlocked ? 'is-unlocked' : 'is-locked'}">
      <div class="vs-lex-head">
        <div>
          <span class="vs-lex-term">${esc(entry.term)}</span>
          <span class="vs-lex-syllables font-mono">${esc(entry.syllableDisplay)}</span>
          <span class="vs-lex-ipa font-mono">${esc(entry.phoneticTranscription)}</span>
        </div>
        <button type="button" class="vs-btn vs-btn-sm btn-play-lex" data-text="${esc(entry.examplePl || entry.term)}" data-word="${esc(entry.term)}">
          ▶ ${isEn ? 'Speak' : 'Odsłuchaj'}
        </button>
      </div>
      <div class="vs-lex-meta font-mono">
        ${entry.source === 'user' ? '★ Własne' : `Poziom ${entry.level}`} · ${esc(entry.partOfSpeech)} · ${esc(entry.category)}${!entry.unlocked ? (isEn ? ' · Preview (locked stage)' : ' · Podgląd (wyższy poziom)') : ''}
      </div>
      <div class="vs-lex-def">${esc(entry.definition)}</div>
      ${entry.inflectionHint ? `<div class="vs-lex-inflect font-mono">${isEn ? 'Inflection:' : 'Odmiana:'} ${esc(entry.inflectionHint)}</div>` : ''}
    </div>
  `).join('');

  const learnedPhrases = ekotoneVoiceModule.state.learnedPhrases || [];
  const phrasesHtml = dictIncludePhrases
    ? learnedPhrases.map((p) => {
        const text = isEn ? (p.textEn || p.textPl) : (p.textPl || p.textEn);
        return `
          <div class="vs-phrase-item">
            <div class="vs-phrase-left">
              <div class="vs-phrase-tags font-mono">
                ${esc(p.category || 'dialogue')} · ${p.source === 'gemini' ? '★ Gemini' : `Poziom ${p.level || 1}`} · użyto ${p.usageCount || 0}×
              </div>
              <div class="vs-phrase-text">„${esc(text)}”</div>
            </div>
            <button type="button" class="vs-btn vs-btn-sm btn-play-lex" data-text="${esc(text)}">▶</button>
          </div>
        `;
      }).join('')
    : '';

  return `
    <div class="vs-tab-section">
      <div class="vs-section-title">
        <div>
          <h3>${isEn ? 'Polish Lexicon, Phonetics & Word Teaching' : 'Słownik Polski, Odmiana & Nauka Nowych Słów'}</h3>
          <p class="vs-subtitle">${isEn ? 'Search curated Polish entries across Levels 1–5 or teach Ekotone custom words (+16 XP).' : 'Przeszukuj polski słownik (poziomy 1–5) lub naucz Ekotone nowych słów z analizą sylab (+16 XP).'}</p>
        </div>
        <button type="button" class="vs-btn vs-btn-sm" id="btn-toggle-phrases-view">
          ${dictIncludePhrases ? (isEn ? 'Hide Learned Phrases' : 'Ukryj Historię Fraz') : `${isEn ? 'Learned Phrases' : 'Historia Fraz'} (${learnedPhrases.length})`}
        </button>
      </div>

      <form class="vs-teach-box" id="vs-teach-form">
        <div class="vs-panel-kicker font-mono">${isEn ? 'TEACH EKOTONE A NEW POLISH WORD' : 'NAUCZ EKOTONE NOWEGO SŁOWA POLSKIEGO'}</div>
        <div class="vs-teach-grid">
          <input type="text" id="vs-teach-word" class="vs-text-input" placeholder="${isEn ? 'Polish word (e.g. blyskawica, źródło)' : 'Polskie słowo (np. źródło, zorza, grawitacja)'}" required>
          <input type="text" id="vs-teach-def" class="vs-text-input" placeholder="${isEn ? 'Definition (optional — auto-fills from Wiki/Corpus)' : 'Znaczenie (opcjonalnie — autouzupełnienie z bazy PL)'}">
          <select id="vs-teach-pos" class="vs-select-input">
            <option value="rzeczownik">rzeczownik</option>
            <option value="czasownik">czasownik</option>
            <option value="przymiotnik">przymiotnik</option>
            <option value="przysłówek">przysłówek</option>
            <option value="fraza">fraza / idiom</option>
          </select>
          <button type="submit" class="vs-btn vs-btn-primary" id="btn-teach-submit" ${isTeachingWord ? 'disabled' : ''}>
            ${isTeachingWord ? '...' : (isEn ? '+ Teach Word (+16 XP)' : '+ Naucz Słowa (+16 XP)')}
          </button>
        </div>
        ${teachStatusMsg ? `<div class="vs-teach-status font-mono">${esc(teachStatusMsg)}</div>` : ''}
      </form>

      <div class="vs-dict-toolbar">
        <input type="search" id="vs-dict-search" class="vs-text-input" value="${esc(dictSearchQuery)}" placeholder="${isEn ? 'Search words, syllables, grammar or meaning...' : 'Szukaj hasła, sylab, części mowy lub znaczenia...'}">
        <div class="vs-filter-bar">${lvlBtnsHtml}</div>
      </div>

      <div class="vs-filter-bar">${catBtnsHtml}</div>

      ${dictIncludePhrases ? `<div class="vs-phrases-list">${phrasesHtml}</div>` : ''}

      <div class="vs-lexicon-grid">
        ${lexCardsHtml || `<div class="vs-empty-notice">${isEn ? 'No lexicon entries match filters.' : 'Brak haseł spełniających wybrane kryteria.'}</div>`}
      </div>
    </div>
  `;
}

function attachDictionaryEvents(container) {
  const searchEl = container.querySelector('#vs-dict-search');
  if (searchEl) {
    searchEl.addEventListener('input', () => {
      dictSearchQuery = searchEl.value;
      // Odśwież samą listę kart bez utraty fokusu w polu wyszukiwania
      const grid = container.querySelector('.vs-lexicon-grid');
      if (grid) {
        const isEn = getLang() === 'en';
        const filtered = ekotoneVoiceModule.getUnifiedLexicon({
          search: dictSearchQuery,
          category: dictCategoryFilter,
          levelFilter: dictLevelFilter
        });
        grid.innerHTML = filtered.map((entry) => `
          <div class="vs-lex-card ${entry.unlocked ? 'is-unlocked' : 'is-locked'}">
            <div class="vs-lex-head">
              <div>
                <span class="vs-lex-term">${esc(entry.term)}</span>
                <span class="vs-lex-syllables font-mono">${esc(entry.syllableDisplay)}</span>
                <span class="vs-lex-ipa font-mono">${esc(entry.phoneticTranscription)}</span>
              </div>
              <button type="button" class="vs-btn vs-btn-sm btn-play-lex" data-text="${esc(entry.examplePl || entry.term)}">▶ ${isEn ? 'Speak' : 'Odsłuchaj'}</button>
            </div>
            <div class="vs-lex-meta font-mono">${entry.source === 'user' ? '★ Własne' : `Poziom ${entry.level}`} · ${esc(entry.partOfSpeech)} · ${esc(entry.category)}</div>
            <div class="vs-lex-def">${esc(entry.definition)}</div>
            ${entry.inflectionHint ? `<div class="vs-lex-inflect font-mono">${isEn ? 'Inflection:' : 'Odmiana:'} ${esc(entry.inflectionHint)}</div>` : ''}
          </div>
        `).join('') || `<div class="vs-empty-notice">${isEn ? 'No lexicon entries match filters.' : 'Brak haseł spełniających wybrane kryteria.'}</div>`;
        bindPlayLexButtons(grid);
      }
    });
  }

  container.querySelectorAll('[data-dict-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      dictCategoryFilter = btn.getAttribute('data-dict-cat') || 'all';
      renderContent();
    });
  });

  container.querySelectorAll('[data-dict-lvl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      dictLevelFilter = btn.getAttribute('data-dict-lvl') || 'all';
      renderContent();
    });
  });

  const togglePhrasesBtn = container.querySelector('#btn-toggle-phrases-view');
  if (togglePhrasesBtn) {
    togglePhrasesBtn.addEventListener('click', () => {
      dictIncludePhrases = !dictIncludePhrases;
      renderContent();
    });
  }

  const teachForm = container.querySelector('#vs-teach-form');
  if (teachForm) {
    teachForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const wordEl = container.querySelector('#vs-teach-word');
      const defEl = container.querySelector('#vs-teach-def');
      const posEl = container.querySelector('#vs-teach-pos');
      const word = wordEl?.value?.trim();
      if (!word || isTeachingWord) return;

      isTeachingWord = true;
      teachStatusMsg = 'Analiza fonetyczna i zapis słowa...';
      renderContent();

      const res = await ekotoneVoiceModule.teachPolishWord({
        word,
        definition: defEl?.value?.trim() || '',
        partOfSpeech: posEl?.value || 'rzeczownik',
        fetchOnline: true
      });

      isTeachingWord = false;
      if (res?.success) {
        teachStatusMsg = `Nauczono: „${res.entry.word}” (${res.entry.syllableDisplay} · ${res.entry.phoneticTranscription}) [+16 XP]`;
        ekotoneVoiceModule.speak(res.entry.word);
      } else {
        teachStatusMsg = res?.error || 'Nie udało się zapisać słowa.';
      }
      renderContent();
    });
  }

  bindPlayLexButtons(container);
}

function bindPlayLexButtons(scope) {
  scope.querySelectorAll('.btn-play-lex').forEach((btn) => {
    btn.addEventListener('click', () => {
      const txt = btn.getAttribute('data-text');
      if (txt) ekotoneVoiceModule.speak(txt);
    });
  });
}

// =============================================================================
// TAB 4: Konwersacja z Gemini (gemini-4-hydrogen) + Podgląd Prosodii & Duet
// =============================================================================
function renderGeminiTab(snap, isEn) {
  const isLocked = publicReleasePolicy.isPublicLockActive() && !publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge');
  const history = ekotoneVoiceModule.state.chatHistory || [];

  const historyHtml = history.length > 0
    ? history.map((msg, idx) => {
        const isModel = msg.role === 'model';
        const p = msg.prosodySummary;
        const sourceLabel = msg.source === 'gemini' ? 'Gemini gemini-4-hydrogen' : 'Wiedza PL (Offline)';
        return `
          <div class="vs-chat-msg ${isModel ? 'is-model' : 'is-user'}">
            <div class="vs-chat-msg-head font-mono">
              <span>${isModel ? `Ekotone · Poz. ${snap.level} · ${esc(sourceLabel)}` : (isEn ? 'You' : 'Ty')}</span>
              ${isModel ? `
                <div class="vs-chat-msg-actions">
                  <button type="button" class="vs-btn vs-btn-sm btn-chat-replay" data-msg-idx="${idx}">▶</button>
                  <button type="button" class="vs-btn vs-btn-sm btn-chat-duet" data-msg-idx="${idx}" title="Duet z Puffikiem">🎭 Duet</button>
                </div>
              ` : ''}
            </div>
            <div class="vs-chat-msg-body">${esc(msg.text)}</div>
            ${isModel && p ? `
              <div class="vs-prosody-strip font-mono tabular-nums">
                Kontur: ${esc(p.contour)} · F0 ${p.fundamentalHz} Hz · Formant ${p.formantCutoffHz} Hz · Nastrój: ${esc(p.emotionId)}
              </div>
            ` : ''}
          </div>
        `;
      }).join('')
    : `
      <div class="vs-chat-empty">
        ${isEn
          ? 'Ask Ekotone anything in Polish or English. Each reply adapts to your current Evolution Level and shows its prosodic F0/formant contour.'
          : 'Porozmawiaj z Ekotone po polsku. Każda odpowiedź dostosowuje się do aktywnego poziomu rozwoju (1–5) i pokazuje wyliczony kontur prosodyczny F0.'}
      </div>
    `;

  const quickPrompts = isEn
    ? ['What does cosmic resonance feel like?', 'Tell me about your volumetric fur!', 'Let us practice Polish tongue twisters!']
    : ['Jak brzmi rezonans naszego wszechświata?', 'Opowiedz o swoim puszystym futerku 3D!', 'Powiedz coś o języku polskim i gwiazdach!'];

  const quickHtml = quickPrompts.map((qp) => `
    <button type="button" class="vs-filter-btn btn-quick-chat" data-prompt="${esc(qp)}">${esc(qp)}</button>
  `).join('');

  return `
    <div class="vs-tab-section">
      <div class="vs-section-title">
        <div>
          <h3>${isEn ? 'Multi-Turn Gemini Conversation & Prosody Preview' : 'Wieloturowa Konwersacja Gemini (gemini-4-hydrogen)'}</h3>
          <p class="vs-subtitle">
            ${isLocked
              ? (isEn ? '● Demo fallback active: Polish Knowledge Engine + Neuro-Voice responds locally.' : '● Tryb demonstracyjny: lokalny silnik wiedzy polskiej i Neuro-Głos odpowiadają bez klucza API.')
              : (isEn ? '● Connected to server Gemini proxy with automatic offline Polish knowledge fallback.' : '● Połączenie z serwerowym Gemini aktywne (z automatycznym fallbackiem wiedzy PL offline).')}
          </p>
        </div>
        ${history.length > 0 ? `<button type="button" class="vs-btn vs-btn-sm" id="btn-clear-chat">${isEn ? 'Clear Chat' : 'Wyczyść Historię'}</button>` : ''}
      </div>

      <div class="vs-chat-thread" id="vs-chat-thread">${historyHtml}</div>

      <div class="vs-filter-bar">${quickHtml}</div>

      <form class="vs-input-group" id="vs-gemini-chat-form">
        <input
          type="text"
          id="vs-gemini-prompt"
          class="vs-text-input"
          placeholder="${isEn ? 'Write a message to Ekotone...' : 'Napisz wiadomość do Ekotone (np. co czujesz, zapytaj o pojęcie)...'}"
          ${isSendingChat ? 'disabled' : ''}
        >
        <button type="submit" class="vs-btn vs-btn-primary" id="btn-generate-gemini" ${isSendingChat ? 'disabled' : ''}>
          ${isSendingChat ? (isEn ? '● Thinking...' : '● Ekotone myśli...') : (isEn ? 'Send & Speak' : 'Wyślij i Powiedz')}
        </button>
      </form>
    </div>
  `;
}

function attachGeminiEvents(container) {
  const thread = container.querySelector('#vs-chat-thread');
  if (thread) thread.scrollTop = thread.scrollHeight;

  const submitPrompt = async (txt) => {
    const clean = String(txt || '').trim();
    if (!clean || isSendingChat) return;
    isSendingChat = true;
    renderContent();
    try {
      await ekotoneVoiceModule.sendConversationTurn(clean, { speak: true });
    } catch {}
    isSendingChat = false;
    renderContent();
  };

  const form = container.querySelector('#vs-gemini-chat-form');
  const input = container.querySelector('#vs-gemini-prompt');
  if (form && input) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitPrompt(input.value);
    });
  }

  container.querySelectorAll('.btn-quick-chat').forEach((btn) => {
    btn.addEventListener('click', () => {
      submitPrompt(btn.getAttribute('data-prompt'));
    });
  });

  container.querySelectorAll('.btn-chat-replay').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-msg-idx'));
      const entry = ekotoneVoiceModule.state.chatHistory?.[idx];
      if (entry?.text) ekotoneVoiceModule.speak(entry.text);
    });
  });

  container.querySelectorAll('.btn-chat-duet').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.getAttribute('data-msg-idx'));
      const entry = ekotoneVoiceModule.state.chatHistory?.[idx];
      if (!entry?.text) return;
      if (publicReleasePolicy.getCreaturesCount() < 2) {
        publicReleasePolicy.setCreaturesCount(2);
        window.dispatchEvent(new CustomEvent('ekotone:toggle-creatures-count', { detail: { count: 2 } }));
        await new Promise((r) => setTimeout(r, 550));
      }
      closeVoiceStudioModal();
      await ekotoneDuetManager.triggerDuet(entry.text);
    });
  });

  const clearBtn = container.querySelector('#btn-clear-chat');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      ekotoneVoiceModule.clearChatHistory();
      renderContent();
    });
  }
}

// =============================================================================
// TAB 5: Duet z Puffikiem
// =============================================================================
function renderDuetTab(snap, isEn) {
  const creaturesCount = publicReleasePolicy.getCreaturesCount();
  const isDuoActive = creaturesCount >= 2;

  return `
    <div class="vs-tab-section">
      <div class="vs-section-title">
        <div>
          <h3>${isEn ? '3D Duet & Banter with Mini Puffik' : 'Dialogi w Duecie 3D z Małym Puffikiem'}</h3>
          <p class="vs-subtitle">
            ${isDuoActive
              ? (isEn ? 'Both creatures are visible in 3D and ready to converse.' : 'Oba stworki są obecne na scenie 3D i mogą rozmawiać naprzemiennie.')
              : (isEn ? 'Summon Mini Puffik to unlock interactive 3D duets.' : 'Pokaż Małego Puffika na scenie, aby uruchomić wspólne dialogi 3D.')}
          </p>
        </div>
      </div>

      <div class="vs-duet-card">
        <div class="vs-duet-status font-mono">
          <span>${isEn ? 'STAGE STATUS:' : 'STAN SCENY:'} ${isDuoActive ? (isEn ? '● 2 CREATURES READY' : '● 2 STWORKI AKTYWNE') : (isEn ? '○ 1 CREATURE ONLY' : '○ 1 STWOREK (PUFFIK UKRYTY)')}</span>
        </div>

        <div class="vs-control-group">
          <label for="vs-duet-topic">${isEn ? 'Optional duet topic (leave empty for random banter):' : 'Temat dialogu w duecie (opcjonalnie):'}</label>
          <input type="text" id="vs-duet-topic" class="vs-text-input" value="${esc(duetCustomTopic)}" placeholder="${isEn ? 'e.g. Polish vowels, stargazing, zero gravity flips' : 'np. polskie głoski, skoki w stanie nieważkości, światło Marschnera'}">
        </div>

        <div class="vs-actions-row">
          <button type="button" class="vs-btn vs-btn-primary" id="btn-trigger-duet-now">
            🎭 ${isEn ? 'Trigger Live 3D Duet' : 'Uruchom Dialog Duetu w 3D'}
          </button>
          <button type="button" class="vs-btn" id="btn-toggle-puffik-scene">
            ${isDuoActive ? (isEn ? 'Hide Puffik (1 Creature)' : 'Ukryj Puffika (1 Stworek)') : (isEn ? 'Summon Puffik (2 Creatures)' : 'Pokaż 2 Stworki')}
          </button>
        </div>
      </div>
    </div>
  `;
}

function attachDuetEvents(container) {
  const topicInput = container.querySelector('#vs-duet-topic');
  if (topicInput) {
    topicInput.addEventListener('input', () => {
      duetCustomTopic = topicInput.value;
    });
  }

  const duetBtn = container.querySelector('#btn-trigger-duet-now');
  if (duetBtn) {
    duetBtn.addEventListener('click', async () => {
      duetBtn.disabled = true;
      if (publicReleasePolicy.getCreaturesCount() < 2) {
        publicReleasePolicy.setCreaturesCount(2);
        window.dispatchEvent(new CustomEvent('ekotone:toggle-creatures-count', { detail: { count: 2 } }));
        await new Promise((r) => setTimeout(r, 600));
      }
      const topic = duetCustomTopic.trim() || null;
      closeVoiceStudioModal();
      await ekotoneDuetManager.triggerDuet(topic);
    });
  }

  const puffikBtn = container.querySelector('#btn-toggle-puffik-scene');
  if (puffikBtn) {
    puffikBtn.addEventListener('click', () => {
      const current = publicReleasePolicy.getCreaturesCount();
      const next = current >= 2 ? 1 : 2;
      publicReleasePolicy.setCreaturesCount(next);
      window.dispatchEvent(new CustomEvent('ekotone:toggle-creatures-count', { detail: { count: next } }));
      renderContent();
    });
  }
}

// =============================================================================
// TAB 6: Integralność & Kopia Zapasowa (Backup)
// =============================================================================
function renderBackupTab(snap, isEn) {
  return `
    <div class="vs-tab-section">
      <div class="vs-section-title">
        <div>
          <h3>${isEn ? 'Storage Integrity & LocalStorage Backup' : 'Integralność Danych & Kopia Zapasowa'}</h3>
          <p class="vs-subtitle">${isEn ? 'Protected with 32-bit FNV-1a checksums and automatic mirror healing.' : 'Stan rozwoju mowy, własnego słownika i strojenia Neuro-Głosu chroni suma kontrolna FNV-1a.'}</p>
        </div>
      </div>

      <div class="vs-backup-grid">
        <div class="vs-backup-card">
          <h4>${isEn ? 'Export Full Voice State' : 'Eksportuj Stan Mowy (JSON)'}</h4>
          <p>${isEn ? 'Download a verified backup of XP, levels, custom dictionary, and Neuro-Voice tuning.' : 'Pobierz plik JSON ze zdobytym XP, poziomami, własnym słownikiem i parametrami formantów.'}</p>
          <button type="button" class="vs-btn vs-btn-primary" id="btn-export-voice-json">
            💾 ${isEn ? 'Download Backup JSON' : 'Pobierz Kopię Zapasową'}
          </button>
        </div>

        <div class="vs-backup-card">
          <h4>${isEn ? 'Import / Restore State' : 'Przywróć z Pliku JSON'}</h4>
          <p>${isEn ? 'Select a previously saved JSON file to restore speech progression.' : 'Wczytaj wcześniej zapisany plik kopii zapasowej, aby przywrócić stan Ekotone.'}</p>
          <input type="file" id="vs-file-import" accept=".json" style="display:none">
          <button type="button" class="vs-btn" id="btn-trigger-file-import">
            📂 ${isEn ? 'Choose Backup File' : 'Wybierz Plik JSON'}
          </button>
        </div>
      </div>

      <div class="vs-reset-zone">
        <h4>${isEn ? 'Reset Speech Evolution' : 'Zresetuj Postępy Mowy do Poziomu 1'}</h4>
        <p>${isEn ? 'Clears XP, custom words, and conversation history back to Level 1.' : 'Przywraca stan początkowy (Poziom 1 — Głużenie Kwantowe), czyszcząc XP i historię czatu.'}</p>
        <button type="button" class="vs-btn vs-btn-danger" id="btn-reset-voice-evolution">
          ${resetConfirmArmed
            ? (isEn ? '⚠️ Click again to confirm reset' : '⚠️ Kliknij ponownie, aby potwierdzić reset')
            : (isEn ? '⚠️ Reset Evolution State' : '⚠️ Zresetuj Rozwój Mowy')}
        </button>
      </div>
    </div>
  `;
}

function attachBackupEvents(container) {
  const exportBtn = container.querySelector('#btn-export-voice-json');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const jsonStr = ekotoneVoiceModule.exportBackupJson();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ekotone_voice_backup_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const fileInput = container.querySelector('#vs-file-import');
  const importBtn = container.querySelector('#btn-trigger-file-import');
  if (fileInput && importBtn) {
    importBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target?.result;
        if (text) {
          const res = ekotoneVoiceModule.importBackupJson(text);
          if (res.success) {
            renderContent();
          } else {
            teachStatusMsg = res.error || 'Błąd importu pliku JSON';
            renderContent();
          }
        }
      };
      reader.readAsText(file);
    });
  }

  const resetBtn = container.querySelector('#btn-reset-voice-evolution');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!resetConfirmArmed) {
        resetConfirmArmed = true;
        if (resetConfirmTimer) clearTimeout(resetConfirmTimer);
        resetConfirmTimer = setTimeout(() => {
          resetConfirmArmed = false;
          if (modalOverlay && !modalOverlay.hidden && activeTab === 'backup') {
            renderContent();
          }
        }, 4500);
        renderContent();
      } else {
        resetConfirmArmed = false;
        if (resetConfirmTimer) clearTimeout(resetConfirmTimer);
        ekotoneVoiceModule.resetEvolution();
        renderContent();
      }
    });
  }
}
