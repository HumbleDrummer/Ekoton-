// @ts-nocheck -- TODO: migrate to strict checkJs
// Staly panel terminala HUD i czatu AI dla bytu Ekotone (Persistent HUD Overlay)
// Zawiera zakladki: Konsola & Czat, Wizualizacja D3 Witalnosci, Pamiec & Kamienie Milowe oraz Asystent Glosowy
import { EkotoneBrain } from './ekotoneBrain.js';
import { voiceEngine, COSMIC_VOICE_PROFILES, TRAJECTORY_BIASES } from './voiceEngine.js';
import { ownerEnclave } from '../security/ownerEnclave.js';
import { VitalityVizD3 } from './vitalityVizD3.js';
import { ekotoneMemoryDB } from './ekotoneMemoryDB.js';
import { openPWAInstallModal, triggerPWAInstall } from './pwaInstallManager.js';
import { initOfflineSyncManager, syncOfflineInteractionsNow, offlineSyncManager } from './offlineSyncManager.js';
import { advancedVoiceEngine } from './advancedVoiceEngine.js';
import { EkotoneBrowser } from './ekotoneBrowser.js';
import { AgentCoordinator } from './agentCoordinator.js';
import { biometricEnclave } from '../security/biometricEnclave.js';
import { secureVaultRepository } from '../security/secureVaultRepository.js';
import { creatorCardToken } from '../security/creatorCardToken.js';
import { integrityCard } from '../security/integrityCard.js';
import { personalizationManager } from './personalizationManager.js';
import { openPersonalizationWindow } from './personalizationModal.js';
import { dialogueLexicon } from './dialogueLexicon.js';
import { createHUDConfidenceParticles } from './confidenceParticlesHUD.js';
import { polishKnowledgeEngine } from './polishKnowledgeEngine.js';
import { VOICE_EMOTION_PROFILES } from './voiceEngine.js';
import { ConsciousnessMapView } from './consciousnessMapView.js';
import {
  VoiceEvolutionJournalView,
  toggleEvolutionDesktopProjection
} from './voiceEvolutionJournalView.js';
import { uiAutoFadeManager } from './uiAutoFadeManager.js';
import { openSecurityInspectorModal } from '../security/securityInspectorModal.js';
import { sovereignSignatureChain } from '../security/sovereignSignatureChain.js';
import { puffikSpeechMemory } from './puffikSpeechMemory.js';
import {
  hud4DController,
  HUD_ACTIONS_CATALOG,
  computeAdaptiveActionOrder,
  resolvePhoneticStage
} from './hud4DController.js';
import {
  renderCompactCryptoSeal,
  renderHeroCryptoSeal
} from '../security/cryptographicSealWidget.js';
import { openInteractiveGuideModal } from '../ui/interactiveGuide.js';

const CYBER_THEMES = {
  netrunner: { id: 'netrunner', label: 'NETRUNNER', short: 'CYAN' },
  neotokyo: { id: 'neotokyo', label: 'NEO-TOKIO', short: 'CRIMSON' },
  biocyber: { id: 'biocyber', label: 'BIO-CYBER', short: 'EMERALD' }
};
const CYBER_THEME_STORAGE_KEY = 'ekotone_cyber_theme_v1';

let hudContainer = null;
let ekotoneBrainInstance = null;
let vitalityVizInstance = null;
let browserInstance = null;
let agentCoordinatorInstance = null;
let stripParticlesInstance = null;
let fieldParticlesInstance = null;
let voicePromptVizInstance = null;
let memoryPromptVizInstance = null;
let consciousnessMapDockInstance = null;
let consciousnessMapModalInstance = null;
let consciousnessModalEl = null;
let evolutionJournalDockInstance = null;
let evolutionJournalModalInstance = null;
let evolutionModalEl = null;
let recallCapsuleEl = null;
let recallCapsuleAutoHideTimer = null;
let lastEvolutionLevelStage = 'lvl1';
let confidenceTickerId = null;
let activeRenderHudNeuroWidget = null;
let activeCyberTheme = (typeof localStorage !== 'undefined' && localStorage.getItem(CYBER_THEME_STORAGE_KEY)) || 'netrunner';
if (!CYBER_THEMES[activeCyberTheme]) activeCyberTheme = 'netrunner';
let knowledgeExplorerState = { query: '', kind: 'all', onlineMsg: '' };
let experienceFilterState = { filter: 'all', statusMsg: '' };
let currentHudState = personalizationManager.get('environment', 'hudDefaultState') || 'docked'; // 'minimized' | 'docked' | 'expanded'
let currentActiveTab = 'chat'; // 'chat' | 'consciousness_map' | 'vitality' | 'memory' | 'voice'

let telemetryState = {
  fps: 60,
  strands: 60000,
  moodJoy: 85,
  isSleeping: false
};

export function initPersistentTerminalHUD(context) {
  createHudDom(context);
  bindTelemetry(context);
  loadPersistedConversations();

  ekotoneBrainInstance = new EkotoneBrain({
    ...context,
    onSwitchTab: (tabId) => switchHudTab(tabId)
  });

  // Inicjalizacja menedżera synchronizacji interakcji symulacji offline do mózgu
  initOfflineSyncManager(ekotoneBrainInstance, context.onNotification);

  // Rejestracja powiadomien o odblokowanych kamieniach milowych i synchronizacji offline
  ekotoneMemoryDB.subscribe((event) => {
    if (event && event.type === 'MILESTONE_UNLOCKED' && event.milestone) {
      if (context.onNotification) {
        context.onNotification(`🏆 ODBLOKOWANO KAMIEŃ MILOWY: ${event.milestone.title} (+${event.milestone.xpReward} XP)!`);
      }
      renderMemoryTab();
    }
    if (event && (event.type === 'OFFLINE_INTERACTIONS_SYNCED' || event.type === 'OFFLINE_INTERACTION_RECORDED' || event.type === 'KNOWLEDGE_UPDATED')) {
      if (currentActiveTab === 'memory') {
        renderMemoryTab();
      }
    }
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('ekotone:open-experience-inspector', () => {
      switchHudTab('memory');
      requestAnimationFrame(() => {
        const mount = document.getElementById('memory-experience-mount');
        if (mount && mount.scrollIntoView) {
          mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  // Reakcja na stan glosu (Gotowy / Mowi / Przerwano)
  voiceEngine.setSpeechCallbacks({
    onMouthPhoneme: (openness) => {
      if (context.blobCreature && context.blobCreature.setSpeechViseme) {
        context.blobCreature.setSpeechViseme(openness);
      }
    },
    onSpeechState: (isSpeaking) => {
      updateVoiceStatusUI(isSpeaking ? 'speaking' : 'ready');
    },
    onVoiceStateChange: (state) => {
      updateVoiceStatusUI(state);
    }
  });

  initRecallCapsuleSystem(context);
  updateHudSigChainBadge();
  syncAdaptiveMenuEvolution(false);
  mountHudMiniCryptoSeal(context);

  if (sovereignSignatureChain && sovereignSignatureChain.subscribe) {
    sovereignSignatureChain.subscribe(() => {
      updateHudSigChainBadge();
      mountHudMiniCryptoSeal(context);
      if (currentActiveTab === 'creator_card') {
        renderCreatorCardTab();
      }
    });
  }

  if (hud4DController && hud4DController.subscribe) {
    hud4DController.subscribe((snap) => {
      updateHud4DContextBadge(snap);
      renderAdaptiveQuickChips(context, null, snap);
    });
  }
}

function applyCyberTheme(themeId) {
  const next = CYBER_THEMES[themeId] ? themeId : 'netrunner';
  activeCyberTheme = next;
  if (typeof document !== 'undefined' && document.body) {
    document.body.setAttribute('data-cyber-theme', next);
  }
  if (hudContainer) {
    hudContainer.setAttribute('data-cyber-theme', next);
    hudContainer.querySelectorAll('[data-cyber-pick]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-cyber-pick') === next);
    });
  }
  if (typeof localStorage !== 'undefined') {
    try { localStorage.setItem(CYBER_THEME_STORAGE_KEY, next); } catch {}
  }
}

function createHudDom(context) {
  if (hudContainer) return;

  hudContainer = document.createElement('div');
  hudContainer.id = 'ekotone-persistent-hud';
  hudContainer.className = `persistent-hud-dock hud-state-${currentHudState}`;
  applyCyberTheme(activeCyberTheme);

  hudContainer.innerHTML = `
    <div class="hud-glass-skin" aria-hidden="true"></div>
    <!-- 1. Dwuwierszowy Pasek Statusu HUD 4D (bez ucinania przycisków i z zewnętrznym hover-expand) -->
    <div class="hud-top-bar" id="hud-top-bar">
      <div class="hud-top-row-primary">
        <div class="hud-brand-area">
          <span class="hud-entity-pulse" id="hud-entity-pulse"></span>
          <div class="hud-brand-text">
            <span class="hud-name">EKOTONE 4D</span>
            <span class="hud-tag" id="hud-evo-rank-chip">LVL 1 · ISKRA SYLABICZNA</span>
            <span class="hud-evo-progress-track" title="Postęp do kolejnego szczebla ewolucji fonetycznej">
              <span class="hud-evo-progress-fill" id="hud-evo-progress-fill" style="width: 8%"></span>
            </span>
          </div>
        </div>

        <!-- Zwarty klaster kluczowej telemetrii (tabular-nums, brak overflow hidden) -->
        <div class="hud-telemetry-cluster tabular-nums">
          <div class="telemetry-pill" title="Klatkaż w czasie rzeczywistym">
            <span class="tel-lbl">FPS</span>
            <span class="tel-val" id="tel-fps">60</span>
          </div>
          <div class="telemetry-pill hud-tel-hide-mini" title="Liczba renderowanych pasm futra">
            <span class="tel-lbl">WŁÓKNA</span>
            <span class="tel-val" id="tel-strands">60k</span>
          </div>
          <div class="telemetry-pill hud-tel-hide-mini" title="Poziom radości i nastroju Ekotone">
            <span class="tel-lbl">NASTRÓJ</span>
            <span class="tel-val" id="tel-mood">85%</span>
          </div>
          <div class="telemetry-pill" title="Status łączności i synchronizacji offline">
            <span class="tel-lbl">SYNC</span>
            <span class="tel-val text-emerald-400" id="tel-sync-status">${typeof navigator !== 'undefined' && navigator.onLine ? 'ON' : 'OFF'}</span>
          </div>
          <div class="telemetry-pill znak-pill hud-tel-hide-mini" id="hud-znak-indicator" title="Autentyczność lokalnego shardu HMAC Znak">
            <span class="tel-lbl">ZNAK</span>
            <span class="tel-val text-cyan-300 font-mono" id="tel-znak-status">AUTENTYCZNY</span>
          </div>
          <div class="telemetry-pill vault-pill ${ownerEnclave.isEnclaveLocked() ? 'locked' : 'unlocked'}" id="hud-vault-indicator" title="Status Skarbca Twórcy">
            <span class="tel-val" id="hud-vault-status-text">${ownerEnclave.isEnclaveLocked() ? '🔒 PIN' : '🔓 ROOT'}</span>
          </div>
        </div>

        <!-- Mini-medalion 4D Pieczęci Kryptograficznej z szufladą hover-expand -->
        <div class="hud-mini-seal-mount" id="hud-mini-seal-mount"></div>

        <!-- Kontrolki okna HUD -->
        <div class="hud-window-controls">
          <button type="button" class="hud-icon-btn hud-4d-toggle-btn font-mono ${hud4DController.isParallaxEnabled() ? 'active' : ''}" id="hud-btn-4d-toggle" title="Przełącz głębię paralaksy 4D reagującą na kamerę 3D">4D</button>
          <button type="button" class="hud-icon-btn" id="hud-btn-hide-menus" title="Ukryj całkowicie wszystkie menu (klawisz H)">👁️</button>
          <button type="button" class="hud-icon-btn" id="hud-btn-toggle-size" title="Zmień rozmiar panelu">◱</button>
          <button type="button" class="hud-icon-btn" id="hud-btn-minimize" title="Zwiń / Rozwiń panel">_</button>
        </div>
      </div>

      <!-- Drugi wiersz paska (widoczny w trybie zadokowanym/rozszerzonym): Palety, Pieczęć, Win11 i Kontekst 3D -->
      <div class="hud-top-row-secondary">
        <div class="cyber-theme-switcher" role="group" aria-label="Paleta stylizacji cyberpunkowej menu">
          ${Object.values(CYBER_THEMES).map(th => `
            <button type="button" class="cyber-theme-btn font-mono whitespace-nowrap shrink-0 ${activeCyberTheme === th.id ? 'active' : ''}" data-cyber-pick="${th.id}" title="Styl menu: ${th.label}">${th.short}</button>
          `).join('')}
        </div>

        <div class="hud-secondary-actions">
          <button type="button" class="hud-icon-btn hud-action-pill-btn whitespace-nowrap shrink-0" id="hud-btn-guide" title="Otwórz działającą polską instrukcję obsługi z przyciskami na żywo">📖 Instrukcja</button>
          <button type="button" class="hud-icon-btn hud-action-pill-btn whitespace-nowrap shrink-0" id="hud-btn-recall-changes" title="Aktywny Wyraz: co się zmieniło i czego Ekotone się nauczył">🧠 Wspomnij</button>
          <button type="button" class="hud-icon-btn hud-action-pill-btn whitespace-nowrap shrink-0" id="hud-btn-security-inspector" title="Ciągłe podpisy kryptograficzne i Znak Wodny ZWM2">🛡️ Pion</button>
          <button type="button" class="hud-icon-btn hud-btn-install hud-action-pill-btn whitespace-nowrap shrink-0" id="hud-btn-install" title="Windows 11 Zero-Install Byt (.zip/.ps1/.html)">💠 Win11</button>
          <button type="button" class="hud-icon-btn hud-action-pill-btn whitespace-nowrap shrink-0" id="hud-biometric-indicator" title="Klucz biometryczny / Passkey">🔑 <span id="tel-bio-val">${biometricEnclave.hasRegisteredPasskey ? 'KLUCZ BIO' : 'PIN'}</span></button>
          <button type="button" class="hud-icon-btn hud-action-pill-btn whitespace-nowrap shrink-0" id="hud-sig-chain-badge" title="Łańcuch bloków SHA-256 i Pion Kodu ZWM2">⛓️ <span id="tel-sig-chain-val">1 BL</span></button>
          <button type="button" class="hud-icon-btn whitespace-nowrap shrink-0" id="hud-btn-personalization" title="Personalizacja Ekotone">⚙️</button>
          <span class="hud-4d-context-badge font-mono whitespace-nowrap shrink-0" id="hud-4d-context-badge" title="Aktywny kontekst sceny 3D sterujący priorytetem 4D">4D · STUDIO</span>
        </div>
      </div>
    </div>

    <!-- 2. Pasek Zakładek Nawigacyjnych HUD (Cyberpunk Tactical Dock) -->
    <div class="hud-tabs-nav" id="hud-tabs-nav">
      <button class="hud-tab-link active" data-tab="chat">
        💬 Czat &amp; CLI
      </button>
      <button class="hud-tab-link" data-tab="evolution">
        🧬 Dziennik Ewolucji
      </button>
      <button class="hud-tab-link" data-tab="consciousness_map">
        🕸️ Mapa Świadomości
      </button>
      <button class="hud-tab-link" data-tab="browser">
        🌐 Przeglądarka
      </button>
      <button class="hud-tab-link" data-tab="agents">
        🤖 Agenci &amp; Workflow
      </button>
      <button class="hud-tab-link" data-tab="creator_card">
        💎 Karta Znak
      </button>
      <button class="hud-tab-link" data-tab="vitality">
        📊 Witalność D3
      </button>
      <button class="hud-tab-link" data-tab="memory">
        🧠 Pamięć i Sukcesy
      </button>
      <button class="hud-tab-link" data-tab="voice">
        🎙️ Głos &amp; Agent
      </button>
    </div>

    <!-- 3. Główna zawartość zakładek dokowanego HUD -->
    <div class="hud-dock-content" id="hud-dock-content">
      <!-- A. ZAKŁADKA 1: Czat AI & Konsola CLI -->
      <div class="hud-tab-pane active" id="hud-pane-chat">
        <!-- Pasek stanu mowy (Voice State & Emotion Resonance & Instant Interrupt & Full-Duplex) -->
        <div class="hud-speech-status-bar" id="hud-speech-bar">
          <canvas id="hud-confidence-strip-canvas" class="hud-confidence-strip-canvas" aria-hidden="true"></canvas>
          <div class="speech-state-indicator">
            <span class="speech-state-dot state-ready" id="speech-state-dot"></span>
            <span class="speech-state-text" id="speech-state-text">GOTOWY DO ROZMOWY</span>
            <span class="hud-confidence-readout font-mono tabular-nums" id="hud-confidence-badge">Pewność 22% · 0.90 Hz</span>
            <span class="hud-emotion-res-chip font-mono tabular-nums" id="hud-emotion-resonance-badge" title="Aktywna modulacja emocjonalna i Emocjonalny Rezonans z Mapy Świadomości">CIEKAWY · Rezonans 24%</span>
            <button type="button" class="hud-pf-shortcut-btn font-mono tabular-nums" id="hud-phonetic-points-badge" title="Otwórz Dziennik Ewolucji Głosu">0 PF</button>
            <span class="vad-level-bar" id="vad-level-bar" title="Poziom głosu mikrofonu"></span>
          </div>
          <div class="speech-bar-actions">
            <button class="btn-speech-duplex" id="btn-speech-duplex" title="Włącz ciągłą rozmowę w czasie rzeczywistym z detekcją głosu (Full-Duplex)">
              ⚡ Ciągły Dialog: WYŁ
            </button>
            <button class="btn-speech-toggle" id="btn-speech-toggle" title="Wycisz lub włącz mowę Ekotone">
              ${voiceEngine.isSpeechEnabled() ? '🔊 Głos WŁ' : '🔇 Głos WYŁ'}
            </button>
            <button class="btn-speech-interrupt" id="btn-speech-interrupt" title="Przerwij natychmiast mowę Ekotone (Klawisz Esc)">
              ■ Przerwij
            </button>
            <button class="btn-hud-install-bar" id="btn-hud-install-bar" title="Zainstaluj Ekotone bezpośrednio na Androidzie (PWA / WebAPK)">
              📲 Instaluj na Androidzie
            </button>
          </div>
        </div>

        <!-- Pasek autentyczności shardu danych 'Znak' HMAC -->
        <div class="hud-shard-strip" id="hud-shard-strip">
          <div class="shard-strip-left">
            <span class="shard-strip-icon">🛡️</span>
            <span class="shard-strip-title">SHARD 'ZNAK':</span>
            <span class="shard-strip-badge status-authentic" id="shard-strip-badge">AUTENTYCZNY</span>
            <span class="shard-strip-sig font-mono" id="shard-strip-sig" title="Kryptograficzny podpis HMAC ostatniej interakcji">0xgenesis_znak...</span>
          </div>
          <div class="shard-strip-right">
            <span class="shard-strip-chain" id="shard-strip-chain">0 BLOKÓW</span>
            <button class="btn-shard-verify-quick" id="btn-quick-verify-shard" title="Weryfikuj autentyczność lokalnego shardu danych">✓ Weryfikuj</button>
          </div>
        </div>

        <div class="hud-chat-thread" id="hud-chat-thread">
          <div class="hud-msg msg-entity">
            <div class="hud-msg-avatar">✨</div>
            <div class="hud-msg-body">
              <span class="hud-msg-author">Ekotone [Żywy Byt]:</span>
              <p>Jestem gotów do rozmowy! Posiadam wewnętrzną przeglądarkę internetową, koordynuję zespół subagentów i reaguję na Twój głos w czasie rzeczywistym.</p>
            </div>
          </div>
        </div>

        <!-- Dynamiczne chipy akcji 4D (reorganizowane na podstawie PF + kontekstu 3D, z animacją hover-expand) -->
        <div class="hud-quick-chips-wrap" id="hud-quick-chips-wrap">
          <div class="hud-chip-hover-drawer-host" id="hud-chip-hover-drawer-host" aria-hidden="true"></div>
          <div class="hud-quick-chips" id="hud-quick-chips"></div>
        </div>

        <!-- Wiersz wprowadzania komendy / czatu -->
        <div class="hud-input-row">
          <span class="hud-cli-prompt">&gt;</span>
          <input type="text" id="hud-input-field" placeholder="Napisz do Ekotone, wydaj polecenie agentom lub mów głosem..." autocomplete="off" />
          <button class="hud-mic-btn" id="hud-mic-btn" title="Mów głosem do Ekotone (Mikrofon)">🎙️</button>
          <button class="hud-send-btn" id="hud-send-btn" title="Wyślij (Enter)">↵</button>
        </div>
      </div>

      <!-- A1. ZAKŁADKA: Dziennik Ewolucji Głosu Ekotone -->
      <div class="hud-tab-pane" id="hud-pane-evolution">
        <div class="evolution-journal-dock-mount" id="evolution-journal-dock-mount"></div>
      </div>

      <!-- A2. ZAKŁADKA: Graficzna Mapa Świadomości (Node Topology) -->
      <div class="hud-tab-pane" id="hud-pane-consciousness_map">
        <div class="consciousness-map-dock-mount" id="consciousness-map-dock-mount"></div>
      </div>

      <!-- B. ZAKŁADKA 2: Wewnętrzna Przeglądarka Internetowa -->
      <div class="hud-tab-pane" id="hud-pane-browser">
        <div class="browser-mount-point" id="browser-mount-point"></div>
      </div>

      <!-- C. ZAKŁADKA 3: Orkiestrator Agentów & Workflow Mesh -->
      <div class="hud-tab-pane" id="hud-pane-agents">
        <div class="agents-mount-point" id="agents-mount-point">
          <!-- Renderowane dynamicznie przez renderAgentsTab() -->
        </div>
      </div>

      <!-- D. ZAKŁADKA: Karta Twórcy i Token „Znak” (Kryptografia & Integralność) -->
      <div class="hud-tab-pane" id="hud-pane-creator_card">
        <div class="creator-card-mount-point" id="creator-card-mount-point">
          <!-- Renderowane dynamicznie przez renderCreatorCardTab() -->
        </div>
      </div>

      <!-- D. ZAKŁADKA 4: Precyzyjna Wizualizacja D3 Witalności -->
      <div class="hud-tab-pane" id="hud-pane-vitality">
        <div class="vitality-d3-mount-point" id="vitality-d3-mount"></div>
      </div>

      <!-- C. ZAKŁADKA 3: Pamięć IndexedDB & Kamienie Milowe Rozwoju -->
      <div class="hud-tab-pane" id="hud-pane-memory">
        <div class="memory-tab-container" id="memory-tab-content">
          <!-- Renderowane dynamicznie przez renderMemoryTab() -->
        </div>
      </div>

      <!-- D. ZAKŁADKA 4: Ustawienia Głosu i Relacji Agenta -->
      <div class="hud-tab-pane" id="hud-pane-voice">
        <div class="voice-agent-pane-body">
          <div class="voice-profile-header">
            <span class="voice-avatar-icon">🎙️</span>
            <div>
              <h4 class="voice-title">MODUŁ GŁOSU &amp; SYNTEZY KOSMICZNEJ</h4>
              <p class="voice-sub">Regulacja tonu (Pitch), tempa (Speed/Rate), profili kosmicznych i natychmiastowa instalacja Android</p>
            </div>
          </div>

          <!-- Karta Bezpośredniej Instalacji na Androidzie z poziomu panelu -->
          <div class="voice-control-group android-install-box">
            <div class="install-box-header">
              <span class="install-box-icon">🤖</span>
              <div>
                <strong class="install-box-title">BEZPOŚREDNIA INSTALACJA NA ANDROIDZIE</strong>
                <p class="install-box-desc">Zainstaluj Ekotone bezpośrednio z tego panelu na pulpicie telefonu lub tabletu (WebAPK, pełny tryb offline i brak paska przeglądarki).</p>
              </div>
            </div>
            <button class="voice-action-btn primary-install-btn" id="btn-voice-install-android">
              📲 Zainstaluj aplikację na telefonie (WebAPK)
            </button>
          </div>

          <!-- Włącznik/Wyłącznik Głosu -->
          <div class="voice-control-group voice-master-toggle-group">
            <div class="voice-toggle-row">
              <span class="voice-lbl" style="margin-bottom: 0;">SYNTEZA MOWY EKOTONE:</span>
              <button class="voice-toggle-pill ${voiceEngine.isSpeechEnabled() ? 'active' : 'muted'}" id="btn-voice-master-toggle">
                ${voiceEngine.isSpeechEnabled() ? '🔊 Głos WŁĄCZONY' : '🔇 Głos WYŁĄCZONY'}
              </button>
            </div>
          </div>

          <!-- Panel Live Neuro-Głosu (Warstwa uczenia intonacji + Cząsteczki Pewności) -->
          <div class="voice-control-group hud-neuro-box" id="hud-neuro-box">
            <div class="hud-neuro-head">
              <div>
                <span class="voice-lbl" style="margin-bottom: 2px;">NEURO-GŁOS · EWOLUCJA INTONACJI</span>
                <div class="hud-neuro-sub font-mono tabular-nums" id="hud-neuro-meta">
                  Epoka #0 · Uczenie adaptacyjne aktywne
                </div>
                <div class="hud-neuro-confidence font-mono tabular-nums" id="hud-neuro-confidence">
                  Pewność: 22% · Częstotliwość: 0.0/min · Puls: 0.90 Hz
                </div>
              </div>
              <button type="button" class="voice-action-btn" id="btn-hud-open-voice-pers" style="padding: 5px 10px; font-size: 11px;">
                ⚙️ Pełna personalizacja
              </button>
            </div>
            <div class="hud-confidence-field-wrap">
              <canvas id="hud-confidence-field-canvas" class="hud-confidence-field-canvas" aria-hidden="true"></canvas>
            </div>
            <div class="hud-neuro-axes" id="hud-neuro-axes"></div>
            <div class="hud-neuro-sub hud-spectrum-meta font-mono tabular-nums" id="hud-spectrum-meta">
              Pasmo mowy: 168–1320 Hz · Zakres: 0.56x · Słownictwo: Kosmologia &amp; Multiwersum
            </div>
            <div class="hud-neuro-priorities-row" id="hud-neuro-priorities-row">
              <span class="hud-neuro-priorities-text font-mono tabular-nums" id="hud-neuro-priorities-text">
                Trajektoria: Adaptacyjna · TOP: Więź 68% · Zabawa 3D 60% · Doświadczenia: 0
              </span>
              <button type="button" class="hud-neuro-inspector-link" id="btn-hud-open-exp-inspector">
                Inspektor decyzji
              </button>
            </div>
            <div id="hud-voice-prompt-viz"></div>
            <div class="hud-voice-evo-mini" id="hud-voice-evolution-mini">
              <div class="hud-vevo-info">
                <span class="voice-lbl" style="margin-bottom:2px;">DZIENNIK EWOLUCJI &amp; PUNKTY FONETYCZNE</span>
                <div class="hud-neuro-sub font-mono tabular-nums" id="hud-vevo-summary">0 PF · LVL 01 Iskra Sylabiczna · Pojęcia: 0</div>
              </div>
              <div class="hud-vevo-btns">
                <button type="button" class="evmod-open-map-btn font-mono" id="btn-voice-open-evo">Dziennik</button>
                <button type="button" class="evmod-open-map-btn font-mono" id="btn-voice-pin-evo-desktop">Na Pulpicie</button>
              </div>
            </div>
            <div class="hud-neuro-actions">
              <button type="button" class="hud-neuro-chip" data-hud-neuro="warmer">Cieplej</button>
              <button type="button" class="hud-neuro-chip" data-hud-neuro="livelier">Żywiej</button>
              <button type="button" class="hud-neuro-chip" data-hud-neuro="calmer">Spokojniej</button>
              <button type="button" class="hud-neuro-chip" data-hud-neuro="curious">Ciekawiej</button>
            </div>
          </div>

          <!-- Moduł Modulacji Emocjonalnej Głosu & Emocjonalnego Rezonansu Mapy Świadomości -->
          <div class="voice-control-group evmod-panel" id="hud-emotion-voice-panel">
            <div class="evmod-header">
              <div>
                <span class="voice-lbl" style="margin-bottom: 2px;">MODULACJA EMOCJONALNA &amp; EMOCJONALNY REZONANS MAPY</span>
                <div class="evmod-meta font-mono tabular-nums" id="evmod-status-line">
                  Stan: Zaciekawiony · Intonacja 1.41x · Tempo 1.10x · Rezonans Mapy 24%
                </div>
              </div>
              <button type="button" class="evmod-open-map-btn font-mono" id="btn-evmod-open-map">🕸️ Otwórz Mapę</button>
            </div>

            <div class="evmod-resonance-meter">
              <div class="evmod-res-head font-mono tabular-nums">
                <span>NATĘŻENIE RELACJI MAPY ŚWIADOMOŚCI</span>
                <span id="evmod-res-pct">24% · Spokojna Koherencja</span>
              </div>
              <div class="evmod-res-track">
                <div class="evmod-res-fill" id="evmod-res-fill" style="width: 24%"></div>
              </div>
            </div>

            <div class="evmod-toggles-row">
              <label class="evmod-check font-mono">
                <input type="checkbox" id="chk-evmod-enabled" checked />
                <span>Modulacja emocjonalna aktywna</span>
              </label>
              <label class="evmod-check font-mono">
                <input type="checkbox" id="chk-evmod-resonance" checked />
                <span>Emocjonalny Rezonans węzłów</span>
              </label>
            </div>

            <div class="evmod-sliders-grid">
              <div class="voice-slider-item">
                <div class="slider-header">
                  <span class="slider-label">Głębia modulacji emocji:</span>
                  <span class="slider-value font-mono tabular-nums" id="val-evmod-sens">100%</span>
                </div>
                <input type="range" class="voice-range-slider" id="slider-evmod-sens" min="0" max="2" step="0.05" value="1.0" />
              </div>
              <div class="voice-slider-item">
                <div class="slider-header">
                  <span class="slider-label">Wzmocnienie Rezonansu Mapy:</span>
                  <span class="slider-value font-mono tabular-nums" id="val-evmod-res-gain">100%</span>
                </div>
                <input type="range" class="voice-range-slider" id="slider-evmod-res-gain" min="0" max="1.5" step="0.05" value="1.0" />
              </div>
            </div>

            <div class="evmod-emotions-row">
              <button type="button" class="evmod-emo-btn active font-mono" data-evmod-mode="auto">AUTO</button>
              ${Object.values(VOICE_EMOTION_PROFILES).map(ep => `
                <button type="button" class="evmod-emo-btn font-mono" data-evmod-preview="${ep.id}" title="${escapeHtml(ep.description)}">
                  ${escapeHtml(ep.label)}
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Wybór Kosmicznego Profilu Mowy -->
          <div class="voice-control-group">
            <label class="voice-lbl">KOSMICZNY PROFIL MOWY EKOTONE:</label>
            <select class="voice-select" id="voice-profile-select">
              <option value="cosmic" ${voiceEngine.getCosmicProfile() === 'cosmic' ? 'selected' : ''}>✨ Kosmiczny Ekotone (Ciepły &amp; Przyjazny · 1.25x / 1.02x)</option>
              <option value="aurora" ${voiceEngine.getCosmicProfile() === 'aurora' ? 'selected' : ''}>🌌 Zorza Polarna (Ciekawski &amp; Żywy · 1.42x / 1.08x)</option>
              <option value="deep_zen" ${voiceEngine.getCosmicProfile() === 'deep_zen' ? 'selected' : ''}>🧘 Głęboki Zen (Spokojny &amp; Mądry · 0.94x / 0.90x)</option>
              <option value="whisper" ${voiceEngine.getCosmicProfile() === 'whisper' ? 'selected' : ''}>🌙 Szept Mgławicy (Łagodny &amp; Bliski · 1.15x / 0.95x)</option>
            </select>
          </div>

          <!-- Suwaki Regulacji Tonu (Pitch) i Tempa (Speed/Rate) -->
          <div class="voice-sliders-card">
            <div class="voice-slider-item">
              <div class="slider-header">
                <span class="slider-label">Wysokość tonu (Pitch):</span>
                <span class="slider-value" id="val-voice-pitch">${voiceEngine.getPitch().toFixed(2)}x</span>
              </div>
              <input type="range" class="voice-range-slider" id="slider-voice-pitch" min="0.5" max="2.0" step="0.05" value="${voiceEngine.getPitch()}" />
            </div>

            <div class="voice-slider-item">
              <div class="slider-header">
                <span class="slider-label">Tempo mowy (Speed / Rate):</span>
                <span class="slider-value" id="val-voice-rate">${voiceEngine.getRate().toFixed(2)}x</span>
              </div>
              <input type="range" class="voice-range-slider" id="slider-voice-rate" min="0.5" max="2.0" step="0.05" value="${voiceEngine.getRate()}" />
            </div>

            <div class="voice-slider-item">
              <div class="slider-header">
                <span class="slider-label">Głośność mowy:</span>
                <span class="slider-value" id="val-voice-volume">${Math.round(voiceEngine.getVolume() * 100)}%</span>
              </div>
              <input type="range" class="voice-range-slider" id="slider-voice-volume" min="0.0" max="1.0" step="0.05" value="${voiceEngine.getVolume()}" />
            </div>
          </div>

          <!-- Wybór głosu systemowego -->
          <div class="voice-control-group">
            <label class="voice-lbl">WYBÓR GŁOSU SYSTEMOWEGO (WEB SPEECH API):</label>
            <select class="voice-select" id="voice-select-dropdown">
              <option value="">Wyszukiwanie głosów systemowych...</option>
            </select>
          </div>

          <div class="voice-control-group">
            <label class="voice-lbl">TEST PROCEDURALNYCH BIO-DŹWIĘKÓW:</label>
            <div class="voice-btn-row">
              <button class="voice-action-btn" id="btn-voice-purr">
                😻 Uruchom mruczenie (38 Hz)
              </button>
              <button class="voice-action-btn" id="btn-voice-chime">
                ⭐ Kosmiczny akord plazmowy
              </button>
            </div>
          </div>

          <div class="voice-control-group">
            <label class="voice-lbl">TEST GŁOSU Z WYBRANYMI PARAMETRAMI:</label>
            <div class="voice-btn-row">
              <button class="voice-action-btn secondary" id="btn-voice-greet">
                🗣️ „Cześć przyjacielu!”
              </button>
              <button class="voice-action-btn secondary" id="btn-voice-status">
                🗣️ „Mój stan witalności jest w normie”
              </button>
            </div>
          </div>

          <div class="voice-enclave-box">
            <span class="voice-enclave-title">CERTYFIKAT PODPISU CYFROWEGO TWÓRCY</span>
            <p class="voice-enclave-desc">Klucz: <code class="font-mono text-cyan-300">${ownerEnclave.ownerProfile.creatorSignature}</code>. Kod jest zabezpieczony kryptograficznie pod kątem wdrożenia jako usługa komercyjna.</p>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(hudContainer);

  // Inicjalizacja komponentu D3 Witalności w dedykowanym kontenerze
  const vitMount = document.getElementById('vitality-d3-mount');
  if (vitMount) {
    vitalityVizInstance = new VitalityVizD3(vitMount, context.onNotification);
  }

  // Obsługa zakładek
  const tabButtons = hudContainer.querySelectorAll('.hud-tab-link');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tab = e.currentTarget.getAttribute('data-tab');
      switchHudTab(tab);
    });
  });

  // Obsługa przycisku natychmiastowego przerwania mowy
  const interruptBtn = document.getElementById('btn-speech-interrupt');
  if (interruptBtn) {
    interruptBtn.addEventListener('click', () => {
      voiceEngine.interrupt('Użytkownik kliknął przycisk przerwij');
      if (context.onNotification) context.onNotification('Mowa Ekotone została natychmiast przerwana.');
    });
  }

  // Obsługa wejścia czatu
  const inputField = document.getElementById('hud-input-field');
  const sendBtn = document.getElementById('hud-send-btn');
  const micBtn = document.getElementById('hud-mic-btn');
  const minBtn = document.getElementById('hud-btn-minimize');
  const sizeBtn = document.getElementById('hud-btn-toggle-size');
  const installBtn = document.getElementById('hud-btn-install');
  const persBtn = document.getElementById('hud-btn-personalization');
  const hideMenusBtn = document.getElementById('hud-btn-hide-menus');
  const pfShortcutBtn = document.getElementById('hud-phonetic-points-badge');
  const vaultBadge = document.getElementById('hud-vault-indicator');
  const recallTopBtn = document.getElementById('hud-btn-recall-changes');
  const secTopBtn = document.getElementById('hud-btn-security-inspector');
  const guideTopBtn = document.getElementById('hud-btn-guide');
  const sigChainBadge = document.getElementById('hud-sig-chain-badge');
  const btn4DToggle = document.getElementById('hud-btn-4d-toggle');

  if (guideTopBtn) {
    guideTopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openInteractiveGuideModal();
    });
  }

  if (btn4DToggle) {
    btn4DToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = hud4DController.setParallaxEnabled(!hud4DController.isParallaxEnabled());
      btn4DToggle.classList.toggle('active', next);
      if (context.onNotification) {
        context.onNotification(next ? '4D HUD Parallax włączony: menu reaguje na kamerę i scenę 3D.' : '4D Parallax wyłączony: tryb statyczny.');
      }
    });
  }

  if (recallTopBtn) {
    recallTopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (voiceEngine.triggerActiveChangeExpression) {
        voiceEngine.triggerActiveChangeExpression({
          source: 'hud_topbar',
          speak: true,
          force3D: true,
          reason: 'Wyzwolono Aktywny Wyraz Wspomnienia Zmian z paska HUD.'
        });
      }
    });
  }

  if (secTopBtn) {
    secTopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openSecurityInspectorModal();
    });
  }

  if (sigChainBadge) {
    sigChainBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      openSecurityInspectorModal();
    });
  }

  if (hideMenusBtn) {
    hideMenusBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const hidden = uiAutoFadeManager.hideImmediately();
      if (hidden && context.onNotification) {
        context.onNotification('Wszystkie menu zostały ukryte całkowicie. Naciśnij H lub najedź na górną krawędź, aby je przywrócić.');
      }
    });
  }

  if (pfShortcutBtn) {
    pfShortcutBtn.addEventListener('click', () => {
      switchHudTab('evolution');
    });
  }

  if (persBtn) {
    persBtn.addEventListener('click', () => {
      openPersonalizationWindow();
    });
  }

  if (installBtn) {
    installBtn.addEventListener('click', () => {
      openPWAInstallModal('win11_byt');
    });
  }

  // Subskrypcja i trening Neuro-Głosu + telemetria pewności siebie, spektrum i słownictwa w HUD
  const renderConfidenceReadouts = () => {
    if (!voiceEngine.getConfidenceMetrics) return;
    const conf = voiceEngine.getConfidenceMetrics();
    const stripBadge = document.getElementById('hud-confidence-badge');
    if (stripBadge) {
      stripBadge.textContent = `Pewność ${conf.confidencePct}% · ${conf.pulseHz.toFixed(2)} Hz · ${conf.stageLabel}`;
    }
    const fieldConf = document.getElementById('hud-neuro-confidence');
    if (fieldConf) {
      fieldConf.textContent = `Pewność: ${conf.confidencePct}% (${conf.stageLabel}) · Częstotliwość: ${conf.interactionFrequencyPerMin}/min · Puls: ${conf.pulseHz.toFixed(2)} Hz`;
    }
  };

  const renderHudNeuroWidget = () => {
    renderConfidenceReadouts();
    const metaEl = document.getElementById('hud-neuro-meta');
    const axesEl = document.getElementById('hud-neuro-axes');
    const specEl = document.getElementById('hud-spectrum-meta');
    if (!metaEl || !axesEl) return;
    const t = voiceEngine.getNeuroTelemetry();
    const lex = dialogueLexicon.getTelemetry();
    metaEl.textContent = `Epoka #${t.generationEpoch} · Interakcje: ${t.totalInteractionsLearned} · ${t.lastTriggerReason}`;
    if (specEl && t.spectrum) {
      specEl.textContent = `Pasmo: ${t.spectrum.fundamentalHz}–${t.spectrum.formantCutoffHz} Hz (alikwot ${t.spectrum.shimmerHz} Hz) · Zakres: ${t.spectrum.pitchRangeSpan}x · Słownictwo: ${lex.activeDomainLabel} (Tura #${lex.turnCount})`;
    }
    const pairs = [
      { k: 'warmth', l: 'Ciepło' },
      { k: 'energy', l: 'Energia' },
      { k: 'cadence', l: 'Kadencja' },
      { k: 'curiosity', l: 'Ciekawość' },
      { k: 'resonance', l: 'Rezonans' }
    ];
    axesEl.innerHTML = pairs.map(p => {
      const pct = Math.round((t.weights[p.k] || 0.5) * 100);
      return `
        <div class="hud-neuro-axis">
          <div class="hud-neuro-axis-lbl"><span>${p.l}</span><span class="font-mono tabular-nums">${pct}%</span></div>
          <div class="hud-neuro-track"><div class="hud-neuro-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');

    const prioTextEl = document.getElementById('hud-neuro-priorities-text');
    if (prioTextEl && voiceEngine.getExperienceTelemetry) {
      const exp = voiceEngine.getExperienceTelemetry();
      const topTwo = exp.rankedAxes.slice(0, 2).map(a => `${a.shortLabel} ${Math.round(a.weight)}%`).join(' · ');
      prioTextEl.textContent = `Trajektoria: ${exp.trajectoryMeta.label.split(' ')[0]} · TOP: ${topTwo} · Doświadczenia: ${exp.experiencesTotal}`;
    }

    if (voiceEngine.getEvolutionJournalSnapshot) {
      const evo = voiceEngine.getEvolutionJournalSnapshot();
      const pfBadge = document.getElementById('hud-phonetic-points-badge');
      if (pfBadge) {
        pfBadge.textContent = `${evo.phoneticPoints} PF · ${evo.rank.code}`;
      }
      const evoSummary = document.getElementById('hud-vevo-summary');
      if (evoSummary) {
        evoSummary.textContent = `${evo.phoneticPoints} PF · ${evo.rank.code} ${evo.rank.title} · Pojęcia: ${evo.knownConceptsCount}`;
      }
      syncAdaptiveMenuEvolution(true, evo);
    }
  };
  activeRenderHudNeuroWidget = renderHudNeuroWidget;

  // Montaż świecących cząsteczek HUD (pasek czatu + pole w zakładce Głos)
  const stripCanvas = document.getElementById('hud-confidence-strip-canvas');
  if (stripCanvas && !stripParticlesInstance) {
    stripParticlesInstance = createHUDConfidenceParticles(stripCanvas, { mode: 'strip' });
  }
  const fieldCanvas = document.getElementById('hud-confidence-field-canvas');
  if (fieldCanvas && !fieldParticlesInstance) {
    fieldParticlesInstance = createHUDConfidenceParticles(fieldCanvas, { mode: 'field' });
  }

  // Montaż kompaktowego wizualizatora priorytetów System Prompt w zakładce Głos
  const voicePromptVizEl = document.getElementById('hud-voice-prompt-viz');
  if (voicePromptVizEl && voiceEngine.createSystemPromptVisualizer && !voicePromptVizInstance) {
    voicePromptVizInstance = voiceEngine.createSystemPromptVisualizer(voicePromptVizEl, {
      mode: 'compact',
      showSimControls: false
    });
  }

  const btnVoiceOpenEvo = document.getElementById('btn-voice-open-evo');
  if (btnVoiceOpenEvo) {
    btnVoiceOpenEvo.addEventListener('click', () => {
      switchHudTab('evolution');
    });
  }

  const btnVoicePinEvoDesktop = document.getElementById('btn-voice-pin-evo-desktop');
  if (btnVoicePinEvoDesktop) {
    btnVoicePinEvoDesktop.addEventListener('click', () => {
      const pinned = toggleEvolutionDesktopProjection({
        onOpenFullJournal: () => openEvolutionJournalModal(),
        onNotification: context.onNotification
      });
      if (context.onNotification) {
        context.onNotification(pinned ? 'Przypięto Dziennik Ewolucji na pulpicie.' : 'Ukryto projekcję na pulpicie.');
      }
    });
  }

  renderHudNeuroWidget();
  voiceEngine.subscribeNeuroVoice(renderHudNeuroWidget);
  if (voiceEngine.subscribeExperiences) {
    voiceEngine.subscribeExperiences(() => {
      renderHudNeuroWidget();
      if (currentActiveTab === 'memory') {
        renderExperienceInspector();
      }
    });
  }

  if (!confidenceTickerId) {
    confidenceTickerId = setInterval(() => {
      renderConfidenceReadouts();
    }, 1000);
  }

  const openVoicePersBtn = document.getElementById('btn-hud-open-voice-pers');
  if (openVoicePersBtn) {
    openVoicePersBtn.addEventListener('click', () => {
      openPersonalizationWindow('voice');
    });
  }

  const openExpInspectorBtn = document.getElementById('btn-hud-open-exp-inspector');
  if (openExpInspectorBtn) {
    openExpInspectorBtn.addEventListener('click', () => {
      switchHudTab('memory');
      requestAnimationFrame(() => {
        const mount = document.getElementById('memory-experience-mount');
        if (mount && mount.scrollIntoView) {
          mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  hudContainer.querySelectorAll('[data-cyber-pick]').forEach(btn => {
    btn.addEventListener('click', () => {
      const themeId = btn.getAttribute('data-cyber-pick');
      applyCyberTheme(themeId);
      if (context.onNotification) {
        context.onNotification(`Aktywowano stylizację cyberpunkową menu: ${CYBER_THEMES[themeId]?.label || themeId}`);
      }
    });
  });

  // Renderowanie i synchronizacja telemetrii Modulacji Emocjonalnej & Emocjonalnego Rezonansu
  const renderEmotionalVoiceTelemetry = () => {
    if (!voiceEngine.getEmotionalVoiceTelemetry) return;
    const tel = voiceEngine.getEmotionalVoiceTelemetry();
    const res = tel.resonance;

    const stripEmoBadge = document.getElementById('hud-emotion-resonance-badge');
    if (stripEmoBadge) {
      const deltaStr = tel.pitchDeltaTotal >= 0 ? `+${tel.pitchDeltaTotal.toFixed(2)}` : tel.pitchDeltaTotal.toFixed(2);
      stripEmoBadge.textContent = `${tel.activeEmotion.shortLabel} · Rezonans ${res.relationIntensityPct}% (${deltaStr}p)`;
    }

    const statusLine = document.getElementById('evmod-status-line');
    if (statusLine) {
      statusLine.textContent = `Stan: ${tel.activeEmotion.label}${tel.manualOverride ? ' [Ręczny]' : ' [Auto]'} · Intonacja ${tel.effectivePitch.toFixed(2)}x · Tempo ${tel.effectiveRate.toFixed(2)}x · Rezonans ${res.relationIntensityPct}%`;
    }

    const resPct = document.getElementById('evmod-res-pct');
    if (resPct) {
      resPct.textContent = `${res.relationIntensityPct}% · ${res.harmonicMode} (${res.edgeCount} relacji)`;
    }
    const resFill = document.getElementById('evmod-res-fill');
    if (resFill) {
      resFill.style.width = `${res.relationIntensityPct}%`;
    }

    const chkEnabled = document.getElementById('chk-evmod-enabled');
    if (chkEnabled) chkEnabled.checked = tel.enabled;
    const chkRes = document.getElementById('chk-evmod-resonance');
    if (chkRes) chkRes.checked = Boolean(res.enabled);

    const sensSlider = document.getElementById('slider-evmod-sens');
    const sensVal = document.getElementById('val-evmod-sens');
    if (sensSlider) sensSlider.value = tel.sensitivity;
    if (sensVal) sensVal.textContent = `${Math.round(tel.sensitivity * 100)}%`;

    const gainSlider = document.getElementById('slider-evmod-res-gain');
    const gainVal = document.getElementById('val-evmod-res-gain');
    if (gainSlider) gainSlider.value = res.gain;
    if (gainVal) gainVal.textContent = `${Math.round(res.gain * 100)}%`;

    const autoBtn = hudContainer.querySelector('[data-evmod-mode="auto"]');
    if (autoBtn) autoBtn.classList.toggle('active', !tel.manualOverride);

    hudContainer.querySelectorAll('[data-evmod-preview]').forEach(btn => {
      const id = btn.getAttribute('data-evmod-preview');
      btn.classList.toggle('active', tel.activeEmotionId === id);
    });
  };

  renderEmotionalVoiceTelemetry();
  if (voiceEngine.subscribeVoiceModulation) {
    voiceEngine.subscribeVoiceModulation(renderEmotionalVoiceTelemetry);
  }

  const chkEvmodEnabled = document.getElementById('chk-evmod-enabled');
  if (chkEvmodEnabled) {
    chkEvmodEnabled.addEventListener('change', (e) => {
      voiceEngine.setEmotionModulationEnabled(e.target.checked);
      renderEmotionalVoiceTelemetry();
    });
  }

  const chkEvmodResonance = document.getElementById('chk-evmod-resonance');
  if (chkEvmodResonance) {
    chkEvmodResonance.addEventListener('change', (e) => {
      voiceEngine.setResonanceEnabled(e.target.checked);
      renderEmotionalVoiceTelemetry();
    });
  }

  const sliderEvmodSens = document.getElementById('slider-evmod-sens');
  if (sliderEvmodSens) {
    sliderEvmodSens.addEventListener('input', (e) => {
      voiceEngine.setEmotionSensitivity(e.target.value);
      renderEmotionalVoiceTelemetry();
    });
  }

  const sliderEvmodGain = document.getElementById('slider-evmod-res-gain');
  if (sliderEvmodGain) {
    sliderEvmodGain.addEventListener('input', (e) => {
      voiceEngine.setResonanceGain(e.target.value);
      renderEmotionalVoiceTelemetry();
    });
  }

  const btnEvmodOpenMap = document.getElementById('btn-evmod-open-map');
  if (btnEvmodOpenMap) {
    btnEvmodOpenMap.addEventListener('click', () => {
      switchHudTab('consciousness_map');
    });
  }

  const btnAutoEmo = hudContainer.querySelector('[data-evmod-mode="auto"]');
  if (btnAutoEmo) {
    btnAutoEmo.addEventListener('click', () => {
      voiceEngine.setManualEmotionOverride(null);
      renderEmotionalVoiceTelemetry();
    });
  }

  hudContainer.querySelectorAll('[data-evmod-preview]').forEach(btn => {
    btn.addEventListener('click', () => {
      const emoId = btn.getAttribute('data-evmod-preview');
      if (voiceEngine.previewEmotionSpeech) {
        voiceEngine.previewEmotionSpeech(emoId);
      }
      renderEmotionalVoiceTelemetry();
    });
  });

  hudContainer.querySelectorAll('[data-hud-neuro]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const fb = e.currentTarget.getAttribute('data-hud-neuro');
      voiceEngine.recordIntonationFeedback(fb);
      voiceEngine.speak('Dostrojono wektor Neuro-Głosu.');
    });
  });

  const submitInput = async () => {
    const val = inputField.value.trim();
    if (!val || !ekotoneBrainInstance) return;
    inputField.value = '';

    const shouldSign = personalizationManager.get('security', 'hmacAutoSign') !== false;
    const userSignatureResult = shouldSign
      ? await integrityCard.signInteraction({
          type: 'user_prompt',
          text: val,
          timestamp: Date.now()
        })
      : { signature: null };

    appendHudMessage(val, 'user', null, true, userSignatureResult.signature);
    updateVoiceStatusUI('processing');
    updateZnakStatusUI();

    const result = await ekotoneBrainInstance.processUserInput(val);
    if (result && result.replyText) {
      const entitySignatureResult = shouldSign
        ? await integrityCard.signInteraction({
            type: 'entity_reply',
            text: result.replyText,
            controlTriggered: result.controlTriggered,
            timestamp: Date.now()
          })
        : { signature: null };
      appendHudMessage(result.replyText, 'entity', result.controlTriggered, true, entitySignatureResult.signature, result.speechMemoryCycle || null);
      updateZnakStatusUI();
      renderHudNeuroWidget();
    }
  };

  inputField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitInput();
  });
  sendBtn.addEventListener('click', submitInput);

  // Inicjalizacja instancji przeglądarki Ekotone
  const browserMount = document.getElementById('browser-mount-point');
  if (browserMount) {
    browserInstance = new EkotoneBrowser({
      onNavigate: ({ url, title }) => {
        if (context.onNotification) {
          context.onNotification(`🌐 Ekotone wczytał stronę: ${title || url}`);
        }
      },
      onExtractKnowledge: (extraction) => {
        if (ekotoneBrainInstance) {
          ekotoneBrainInstance.absorbExtractedKnowledge(extraction);
        }
      },
      onNotification: context.onNotification
    });
    browserInstance.mount(browserMount);
  }

  // Inicjalizacja instancji koordynatora agentów
  agentCoordinatorInstance = new AgentCoordinator({
    blobCreature: context.blobCreature,
    furSystem: context.furSystem,
    envManager: context.envManager,
    onNotification: context.onNotification
  });

  agentCoordinatorInstance.subscribe((state) => {
    if (currentActiveTab === 'agents') {
      renderAgentsTab();
    }
  });

  // Obsługa przycisku Full-Duplex (Ciągły Dialog z VAD)
  const duplexBtn = document.getElementById('btn-speech-duplex');
  const vadLevelBar = document.getElementById('vad-level-bar');

  if (duplexBtn) {
    duplexBtn.addEventListener('click', async () => {
      const active = await advancedVoiceEngine.toggleFullDuplex();
      duplexBtn.innerHTML = active ? '⚡ Ciągły Dialog: WŁ' : '⚡ Ciągły Dialog: WYŁ';
      duplexBtn.classList.toggle('active', active);
      if (context.onNotification) {
        context.onNotification(active ? 'Aktywowano ciągły dialog Full-Duplex (VAD + Barge-in)' : 'Wyłączono ciągły dialog');
      }
    });
  }

  // Nasłuchiwanie aktywności VAD i wypowiedzi w trybie Full-Duplex
  advancedVoiceEngine.setUserInputCallback((spokenText) => {
    if (inputField) {
      inputField.value = spokenText;
      submitInput();
    }
  });

  advancedVoiceEngine.setVadActivityCallback(({ volumeLevel, isUserSpeaking }) => {
    if (vadLevelBar) {
      vadLevelBar.style.width = `${Math.min(100, Math.round((volumeLevel || 0) * 400))}%`;
      vadLevelBar.classList.toggle('speaking', Boolean(isUserSpeaking));
    }
    const stateDot = document.getElementById('speech-state-dot');
    const stateText = document.getElementById('speech-state-text');
    if (isUserSpeaking && stateDot && stateText) {
      stateDot.className = 'speech-state-dot state-listening';
      stateText.textContent = 'SŁUCHAM CIĘ...';
    }
  });

  // Dynamiczne chipy akcji 4D (reorganizacja po PF + kontekst 3D + hover-expand)
  renderAdaptiveQuickChips(context);

  // Zwijanie / Rozwijanie HUD
  minBtn.addEventListener('click', () => {
    if (currentHudState === 'minimized') {
      setHudState('docked');
    } else {
      setHudState('minimized');
    }
  });

  sizeBtn.addEventListener('click', () => {
    if (currentHudState === 'expanded') {
      setHudState('docked');
    } else {
      setHudState('expanded');
    }
  });

  // Skarbiec Biometryczny & PIN modal (bez window.prompt / window.alert)
  vaultBadge.addEventListener('click', () => {
    if (ownerEnclave.isEnclaveLocked()) {
      openBiometricAuthModal(context);
    } else {
      ownerEnclave.lock();
      secureVaultRepository.lock();
      updateHudVaultStatus();
      if (context.onNotification) {
        context.onNotification('🔒 Skarbiec i repozytorium zostały zaryglowane.');
      }
    }
  });

  const bioIndicator = document.getElementById('hud-biometric-indicator');
  if (bioIndicator) {
    bioIndicator.addEventListener('click', () => {
      openBiometricAuthModal(context);
    });
  }

  const syncIndicator = document.getElementById('tel-sync-status');
  if (syncIndicator) {
    syncIndicator.addEventListener('click', async () => {
      if (context.onNotification) {
        context.onNotification('🔄 Wymuszanie natychmiastowej synchronizacji offline do Mózgu Ekotone...');
      }
      await syncOfflineInteractionsNow();
      updateSyncStatusUI();
    });
  }

  const znakIndicator = document.getElementById('hud-znak-indicator');
  if (znakIndicator) {
    znakIndicator.addEventListener('click', () => {
      switchHudTab('creator_card');
      if (context.onNotification) {
        context.onNotification('💎 Otwarto kartę i panel autentyczności shardu Znak');
      }
    });
  }

  const quickVerifyBtn = document.getElementById('btn-quick-verify-shard');
  if (quickVerifyBtn) {
    quickVerifyBtn.addEventListener('click', async () => {
      quickVerifyBtn.textContent = '⏳ ...';
      const res = await integrityCard.verifyShardAuthenticity();
      updateZnakStatusUI(res);
      quickVerifyBtn.textContent = res.isAuthentic ? '✓ OK' : '⚠️ BŁĄD';
      if (context.onNotification) {
        context.onNotification(
          res.isAuthentic 
            ? `🛡️ Shard Znak jest autentyczny! Blok #${res.chainIndex} (${res.shortSignature})`
            : '⚠️ Wykryto niezgodność w shardzie danych!'
        );
      }
      setTimeout(() => {
        if (quickVerifyBtn) quickVerifyBtn.textContent = '✓ Weryfikuj';
      }, 2500);
    });
  }

  ownerEnclave.subscribe(() => {
    updateHudVaultStatus();
  });

  // STT mikrofon
  let isListening = false;
  micBtn.addEventListener('click', () => {
    if (voiceEngine.isSpeaking) {
      voiceEngine.interrupt('Mikrofon kliknięty podczas mowy');
    }

    if (isListening) return;
    const recognizer = voiceEngine.createSpeechRecognition({
      onStart: () => {
        isListening = true;
        micBtn.classList.add('mic-listening');
      },
      onResult: (spokenText) => {
        micBtn.classList.remove('mic-listening');
        isListening = false;
        inputField.value = spokenText;
        submitInput();
      },
      onError: () => {
        micBtn.classList.remove('mic-listening');
        isListening = false;
      },
      onEnd: () => {
        micBtn.classList.remove('mic-listening');
        isListening = false;
      }
    });

    if (recognizer) {
      recognizer.start();
    }
  });

  // Przełączniki wyciszenia i instalacji na Androidzie z panelu
  const btnSpeechToggle = document.getElementById('btn-speech-toggle');
  const btnMasterToggle = document.getElementById('btn-voice-master-toggle');
  const btnHudInstallBar = document.getElementById('btn-hud-install-bar');
  const btnVoiceInstallAndroid = document.getElementById('btn-voice-install-android');

  const updateVoiceToggleButtons = (enabled) => {
    if (btnSpeechToggle) {
      btnSpeechToggle.innerHTML = enabled ? '🔊 Głos WŁ' : '🔇 Głos WYŁ';
      btnSpeechToggle.classList.toggle('muted', !enabled);
    }
    if (btnMasterToggle) {
      btnMasterToggle.innerHTML = enabled ? '🔊 Głos WŁĄCZONY' : '🔇 Głos WYŁĄCZONY';
      btnMasterToggle.className = `voice-toggle-pill ${enabled ? 'active' : 'muted'}`;
    }
    updateVoiceStatusUI(enabled ? 'ready' : 'muted');
  };

  if (btnSpeechToggle) {
    btnSpeechToggle.addEventListener('click', () => {
      const enabled = voiceEngine.toggleSpeech();
      updateVoiceToggleButtons(enabled);
      if (context.onNotification) {
        context.onNotification(enabled ? 'Głos Ekotone włączony' : 'Głos Ekotone wyciszony');
      }
    });
  }

  if (btnMasterToggle) {
    btnMasterToggle.addEventListener('click', () => {
      const enabled = voiceEngine.toggleSpeech();
      updateVoiceToggleButtons(enabled);
      if (context.onNotification) {
        context.onNotification(enabled ? 'Głos Ekotone włączony' : 'Głos Ekotone wyciszony');
      }
    });
  }

  if (btnHudInstallBar) {
    btnHudInstallBar.addEventListener('click', () => {
      triggerPWAInstall();
    });
  }

  if (btnVoiceInstallAndroid) {
    btnVoiceInstallAndroid.addEventListener('click', () => {
      triggerPWAInstall();
    });
  }

  // Regulacja profilu kosmicznego i suwaków Pitch/Rate/Volume
  const profileSelect = document.getElementById('voice-profile-select');
  const sliderPitch = document.getElementById('slider-voice-pitch');
  const sliderRate = document.getElementById('slider-voice-rate');
  const sliderVolume = document.getElementById('slider-voice-volume');
  const valPitch = document.getElementById('val-voice-pitch');
  const valRate = document.getElementById('val-voice-rate');
  const valVolume = document.getElementById('val-voice-volume');

  if (profileSelect) {
    profileSelect.addEventListener('change', (e) => {
      const profileKey = e.target.value;
      voiceEngine.setCosmicProfile(profileKey);
      if (sliderPitch) sliderPitch.value = voiceEngine.getPitch();
      if (sliderRate) sliderRate.value = voiceEngine.getRate();
      if (sliderVolume) sliderVolume.value = voiceEngine.getVolume();
      if (valPitch) valPitch.textContent = `${voiceEngine.getPitch().toFixed(2)}x`;
      if (valRate) valRate.textContent = `${voiceEngine.getRate().toFixed(2)}x`;
      if (valVolume) valVolume.textContent = `${Math.round(voiceEngine.getVolume() * 100)}%`;
      if (context.onNotification) {
        context.onNotification(`Aktywowano profil kosmiczny: ${COSMIC_VOICE_PROFILES[profileKey]?.name || profileKey}`);
      }
    });
  }

  if (sliderPitch) {
    sliderPitch.addEventListener('input', (e) => {
      voiceEngine.setPitch(e.target.value);
      if (valPitch) valPitch.textContent = `${parseFloat(e.target.value).toFixed(2)}x`;
    });
  }

  if (sliderRate) {
    sliderRate.addEventListener('input', (e) => {
      voiceEngine.setRate(e.target.value);
      if (valRate) valRate.textContent = `${parseFloat(e.target.value).toFixed(2)}x`;
    });
  }

  if (sliderVolume) {
    sliderVolume.addEventListener('input', (e) => {
      voiceEngine.setVolume(e.target.value);
      if (valVolume) valVolume.textContent = `${Math.round(parseFloat(e.target.value) * 100)}%`;
    });
  }

  // Kontrolki głosu w zakładce 4
  const btnPurr = document.getElementById('btn-voice-purr');
  if (btnPurr) {
    btnPurr.addEventListener('click', () => {
      voiceEngine.startPurr();
      if (context.onNotification) context.onNotification('Proceduralny bio-mruczek Web Audio API włączony');
    });
  }

  const btnChime = document.getElementById('btn-voice-chime');
  if (btnChime) {
    btnChime.addEventListener('click', () => {
      voiceEngine.playCosmicChime(1.5);
      if (context.onNotification) context.onNotification('Kosmiczny akord harmoniczny');
    });
  }

  const btnGreet = document.getElementById('btn-voice-greet');
  if (btnGreet) {
    btnGreet.addEventListener('click', () => {
      voiceEngine.speak('Cześć przyjacielu! Cieszę się, że jesteś ze mną w tym kosmicznym świecie.');
    });
  }

  const btnStatus = document.getElementById('btn-voice-status');
  if (btnStatus) {
    btnStatus.addEventListener('click', () => {
      const snap = vitalityVizInstance ? vitalityVizInstance.getSnapshot?.() : null;
      voiceEngine.speak('Wszystkie moje parametry witalności są w normie. Stabilność GPU wynosi 98 procent.');
    });
  }

  // Wypełnienie listy dostępnych głosów
  populateVoiceSelect();
  if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => populateVoiceSelect();
  }
}

async function loadPersistedConversations() {
  try {
    const history = await ekotoneMemoryDB.getRecentHistory(12);
    if (!history || history.length === 0) return;

    const thread = document.getElementById('hud-chat-thread');
    if (!thread) return;

    thread.innerHTML = ''; // Wyczyść domyślne powitanie
    history.forEach(msg => {
      appendHudMessage(msg.text, msg.role === 'entity' ? 'entity' : 'user', msg.actionTriggered, false);
    });
    thread.scrollTop = thread.scrollHeight;
  } catch (e) {
    console.warn('Nie udało się wczytać historii z IndexedDB', e);
  }
}

export function switchHudTab(tabId) {
  currentActiveTab = tabId;
  if (!hudContainer) return;

  hudContainer.querySelectorAll('.hud-tab-link').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
  });

  hudContainer.querySelectorAll('.hud-tab-pane').forEach(pane => {
    pane.classList.toggle('active', pane.id === `hud-pane-${tabId}`);
  });

  if (tabId === 'evolution') {
    mountEvolutionJournalDock();
  }
  if (tabId === 'consciousness_map') {
    mountConsciousnessMapDock();
  }
  if (tabId === 'memory') {
    renderMemoryTab();
  }
  if (tabId === 'voice') {
    if (fieldParticlesInstance && fieldParticlesInstance.resize) {
      requestAnimationFrame(() => fieldParticlesInstance.resize());
    }
  }
  if (tabId === 'agents') {
    renderAgentsTab();
  }
  if (tabId === 'creator_card') {
    renderCreatorCardTab();
  }

  if (currentHudState === 'minimized') {
    setHudState('docked');
  }
  if (stripParticlesInstance && stripParticlesInstance.resize) {
    requestAnimationFrame(() => stripParticlesInstance.resize());
  }
}

function mountEvolutionJournalDock() {
  const mount = document.getElementById('evolution-journal-dock-mount');
  if (!mount) return;
  if (!evolutionJournalDockInstance) {
    evolutionJournalDockInstance = new VoiceEvolutionJournalView(mount, {
      mode: 'docked',
      onAskConcept: (promptText) => {
        const inputField = document.getElementById('hud-input-field');
        const sendBtn = document.getElementById('hud-send-btn');
        switchHudTab('chat');
        if (inputField && promptText) {
          inputField.value = promptText;
          if (sendBtn) sendBtn.click();
        }
      },
      onToggleExpand: () => openEvolutionJournalModal()
    });
  } else {
    evolutionJournalDockInstance.render();
  }
}

export function openEvolutionJournalModal() {
  if (evolutionModalEl) {
    closeEvolutionJournalModal();
    return;
  }
  evolutionModalEl = document.createElement('div');
  evolutionModalEl.id = 'ekotone-evolution-modal';
  evolutionModalEl.className = 'cmap-fullscreen-overlay';
  evolutionModalEl.setAttribute('data-cyber-theme', activeCyberTheme);
  evolutionModalEl.innerHTML = `<div class="cmap-fullscreen-frame evoj-modal-frame" id="evoj-modal-mount"></div>`;
  document.body.appendChild(evolutionModalEl);

  evolutionModalEl.addEventListener('click', (e) => {
    if (e.target === evolutionModalEl) closeEvolutionJournalModal();
  });

  const modalMount = evolutionModalEl.querySelector('#evoj-modal-mount');
  evolutionJournalModalInstance = new VoiceEvolutionJournalView(modalMount, {
    mode: 'modal',
    onAskConcept: (promptText) => {
      closeEvolutionJournalModal();
      const inputField = document.getElementById('hud-input-field');
      const sendBtn = document.getElementById('hud-send-btn');
      switchHudTab('chat');
      if (inputField && promptText) {
        inputField.value = promptText;
        if (sendBtn) sendBtn.click();
      }
    },
    onToggleExpand: () => closeEvolutionJournalModal()
  });
}

export function closeEvolutionJournalModal() {
  if (evolutionJournalModalInstance) {
    evolutionJournalModalInstance.destroy();
    evolutionJournalModalInstance = null;
  }
  if (evolutionModalEl) {
    evolutionModalEl.remove();
    evolutionModalEl = null;
  }
}

function mountConsciousnessMapDock() {
  const mount = document.getElementById('consciousness-map-dock-mount');
  if (!mount) return;
  if (!consciousnessMapDockInstance) {
    consciousnessMapDockInstance = new ConsciousnessMapView(mount, {
      mode: 'docked',
      onAskEkotone: (promptText) => {
        const inputField = document.getElementById('hud-input-field');
        const sendBtn = document.getElementById('hud-send-btn');
        switchHudTab('chat');
        if (inputField && promptText) {
          inputField.value = promptText;
          if (sendBtn) sendBtn.click();
        }
      },
      onToggleExpand: () => openConsciousnessMapModal()
    });
  } else {
    consciousnessMapDockInstance.loadKnowledgeAndRender();
  }
}

export function openConsciousnessMapModal() {
  if (consciousnessModalEl) {
    closeConsciousnessMapModal();
    return;
  }
  consciousnessModalEl = document.createElement('div');
  consciousnessModalEl.id = 'ekotone-cmap-modal';
  consciousnessModalEl.className = 'cmap-fullscreen-overlay';
  consciousnessModalEl.setAttribute('data-cyber-theme', activeCyberTheme);
  consciousnessModalEl.innerHTML = `<div class="cmap-fullscreen-frame" id="cmap-modal-mount"></div>`;
  document.body.appendChild(consciousnessModalEl);

  consciousnessModalEl.addEventListener('click', (e) => {
    if (e.target === consciousnessModalEl) closeConsciousnessMapModal();
  });

  const modalMount = consciousnessModalEl.querySelector('#cmap-modal-mount');
  consciousnessMapModalInstance = new ConsciousnessMapView(modalMount, {
    mode: 'modal',
    onAskEkotone: (promptText) => {
      closeConsciousnessMapModal();
      const inputField = document.getElementById('hud-input-field');
      const sendBtn = document.getElementById('hud-send-btn');
      switchHudTab('chat');
      if (inputField && promptText) {
        inputField.value = promptText;
        if (sendBtn) sendBtn.click();
      }
    },
    onToggleExpand: () => closeConsciousnessMapModal()
  });
}

export function closeConsciousnessMapModal() {
  if (consciousnessMapModalInstance) {
    consciousnessMapModalInstance.destroy();
    consciousnessMapModalInstance = null;
  }
  if (consciousnessModalEl) {
    consciousnessModalEl.remove();
    consciousnessModalEl = null;
  }
}

async function renderCreatorCardTab() {
  const mount = document.getElementById('creator-card-mount-point');
  if (!mount) return;

  const card = creatorCardToken.getDetails();
  const shard = integrityCard.getShardStatus();

  mount.innerHTML = `
    <div class="creator-card-shell">
      <div id="creator-seal-hero-mount"></div>
      <div class="creator-card-preview-wrap">
        <div class="creator-crypto-card ${card.integrityVerified ? 'verified' : 'unverified'}">
          <div class="card-chip-holo"></div>
          <div class="card-brand-header">
            <span class="card-token-sym">💎 ${escapeHtml(card.tokenSymbol)}</span>
            <span class="card-rarity">${escapeHtml(card.rarityRank)}</span>
          </div>
          <div class="card-name-strip">
            <h3 class="card-identity-name">${escapeHtml(card.tokenName)}</h3>
            <span class="card-edition-num">${escapeHtml(card.edition)}</span>
          </div>
          <div class="card-stats-grid">
            <div class="card-stat">
              <span class="lbl">CZĄSTKI PLAZMY</span>
              <span class="val font-mono text-cyan-300">${escapeHtml(card.stakedParticles)} ZNAK</span>
            </div>
            <div class="card-stat">
              <span class="lbl">EMISJA MAKSYMALNA</span>
              <span class="val font-mono text-slate-300">${escapeHtml(card.totalEmitted)}</span>
            </div>
          </div>
          <div class="card-footer-crypto">
            <span class="card-hash font-mono text-[9px] text-slate-400 truncate">${escapeHtml(card.cardHash)}</span>
            <span class="card-status-chip ${card.integrityVerified ? 'status-valid' : 'status-bad'}">
              ${card.integrityVerified ? '✓ INTEGRALNOŚĆ POTWIERDZONA' : '⚠️ BŁĄD PODPISU'}
            </span>
          </div>
        </div>
      </div>

      <div class="creator-card-control-panel">
        <div class="card-ctrl-header">
          <h4 class="card-ctrl-title">KONTROLA INTEGRALNOŚCI Z KARTĄ / TOKENEM TWÓRCY</h4>
          <p class="card-ctrl-desc">Weryfikacja tożsamości 'Znak' w standardzie kryptograficznym SHA-256 / HMAC. Token jest przygotowany pod przyszłe notowanie na giełdzie cząstek.</p>
        </div>

        <div class="card-ctrl-actions">
          <button class="btn-card-action primary" id="btn-verify-card-integrity">
            🛡️ Zweryfikuj Integralność Karty Teraz
          </button>
          <button class="btn-card-action secondary" id="btn-stake-plasma-particle">
            ✨ Doładuj Cząstki (+100 ZNAK)
          </button>
        </div>

        <div class="card-audit-box">
          <span class="card-audit-label">ADRES KONTRAKTU TWÓRCY:</span>
          <code class="font-mono text-pink-300 text-[11px] block truncate">${escapeHtml(card.creatorAddress)}</code>
          <span class="card-audit-label mt-2">CYFROWY PODPIS GENESIS:</span>
          <code class="font-mono text-cyan-300 text-[10px] block truncate">${escapeHtml(card.signature)}</code>
          <div class="card-verification-msg" id="card-verify-status-msg">
            Ostatnia weryfikacja: ${escapeHtml(new Date(card.lastVerifiedAt).toLocaleTimeString())} · Status: ${card.integrityVerified ? 'Nienaruszony' : 'Wymaga sprawdzenia'}
          </div>
        </div>

        <!-- Sekcja autentyczności lokalnego shardu danych HMAC 'Znak' -->
        <div class="card-audit-box mt-3" style="border-color: rgba(56, 189, 248, 0.35); background: rgba(8, 20, 36, 0.7);">
          <div class="flex justify-between items-center mb-1">
            <span class="card-audit-label text-cyan-300">AUTENTYCZNOŚĆ SHARDU DANYCH (HMAC 'ZNAK'):</span>
            <span class="card-status-chip ${shard.isAuthentic ? 'status-valid' : 'status-bad'}">
              ${shard.isAuthentic ? '✓ SHARD AUTHENTIC' : '⚠️ WYKRYTO NARUSZENIE'}
            </span>
          </div>
          <p class="card-ctrl-desc" style="margin-bottom: 8px;">Każda interakcja z bytem generuje pieczęć HMAC-SHA256 tworząc nienaruszalny lokalny łańcuch prawdy.</p>
          <div class="grid grid-cols-2 gap-2 text-[11px] mb-2 font-mono">
            <div>
              <span class="text-slate-400 block text-[9px]">ID SHARDU:</span>
              <span class="text-slate-200">${shard.shardId}</span>
            </div>
            <div>
              <span class="text-slate-400 block text-[9px]">ŁAŃCUCH BLOKÓW:</span>
              <span class="text-purple-300">${shard.chainIndex} interakcji</span>
            </div>
            <div class="col-span-2">
              <span class="text-slate-400 block text-[9px]">BIEŻĄCY PODPIS HMAC:</span>
              <code class="text-cyan-300 text-[10px] block truncate" title="${shard.lastSignature}">${shard.lastSignature}</code>
            </div>
          </div>
          <div class="flex gap-2">
            <button class="btn-card-action primary" id="btn-verify-shard-hmac" style="font-size: 11px; padding: 6px 12px;">
              🔍 Zweryfikuj Shard HMAC Teraz
            </button>
          </div>
          <div class="card-verification-msg" id="shard-verify-status-msg">
            Status: ${shard.statusLabel} · HMAC-SHA256 (Web Crypto)
          </div>
        </div>

        <!-- Ciągły Łańcuch Podpisów Właściciela & Znak Wodny w Pionie Kodu (ZWM2) -->
        ${(() => {
          const chain = sovereignSignatureChain.getSnapshot();
          const headSig = chain.headBlock?.signature || 'genesis';
          return `
            <div class="card-audit-box mt-3" style="border-color: rgba(16, 185, 129, 0.38); background: rgba(6, 20, 22, 0.78);">
              <div class="flex justify-between items-center mb-1">
                <span class="card-audit-label text-emerald-300">CIĄGŁY ŁAŃCUCH PODPISÓW &amp; PION KODU (ZWM2):</span>
                <span class="card-status-chip status-valid font-mono">✓ ${chain.totalBlocks} BLOKÓW · ${escapeHtml(chain.algorithm || 'P-256')}</span>
              </div>
              <p class="card-ctrl-desc" style="margin-bottom: 8px;">Każda zmiana konfiguracji, uczenie głosu i paczka Windows 11 są automatycznie podpisywane ciągłym łańcuchem hashy i zaszyfrowanym znakiem wodnym w pionie kolumnowym.</p>
              <div class="grid grid-cols-2 gap-2 text-[11px] mb-2 font-mono tabular-nums">
                <div>
                  <span class="text-slate-400 block text-[9px]">TOŻSAMOŚĆ WŁAŚCICIELA:</span>
                  <span class="text-slate-200">${escapeHtml(chain.ownerTag)}</span>
                </div>
                <div>
                  <span class="text-slate-400 block text-[9px]">BLOKADA KRYPTOGRAFICZNA:</span>
                  <span class="text-cyan-300">${chain.lockdownEnabled ? 'AKTYWNA (STRICT)' : 'MONITOROWANIE'}</span>
                </div>
                <div class="col-span-2">
                  <span class="text-slate-400 block text-[9px]">OSTATNI PODPIS ŁAŃCUCHA:</span>
                  <code class="text-emerald-300 text-[10px] block truncate">${escapeHtml(headSig)}</code>
                </div>
              </div>
              <div class="flex gap-2 flex-wrap">
                <button type="button" class="btn-card-action primary" id="btn-open-sec-inspector-from-card" style="font-size: 11px; padding: 6px 12px;">
                  🛡️ Otwórz Inspektor Pionu Kodu &amp; Łańcucha
                </button>
                <button type="button" class="btn-card-action secondary" id="btn-open-win11-from-card" style="font-size: 11px; padding: 6px 12px;">
                  🪟 Centrum Bytu Windows 11
                </button>
              </div>
            </div>
          `;
        })()}
      </div>
    </div>
  `;

  const heroSealMount = mount.querySelector('#creator-seal-hero-mount');
  if (heroSealMount) {
    renderHeroCryptoSeal(heroSealMount, {
      target: 'creator-card-hero',
      showWin11Btn: true,
      onOpenInspector: () => openSecurityInspectorModal(),
      onOpenWin11: () => openPWAInstallModal('win11_byt'),
      onStamped: () => {
        mountHudMiniCryptoSeal();
        updateHudSigChainBadge();
      }
    }).catch(() => {});
  }

  const verifyBtn = mount.querySelector('#btn-verify-card-integrity');
  const stakeBtn = mount.querySelector('#btn-stake-plasma-particle');
  const statusMsg = mount.querySelector('#card-verify-status-msg');
  const verifyShardBtn = mount.querySelector('#btn-verify-shard-hmac');
  const shardStatusMsg = mount.querySelector('#shard-verify-status-msg');
  const openSecInsBtn = mount.querySelector('#btn-open-sec-inspector-from-card');
  const openWin11Btn = mount.querySelector('#btn-open-win11-from-card');

  if (openSecInsBtn) {
    openSecInsBtn.addEventListener('click', () => openSecurityInspectorModal());
  }
  if (openWin11Btn) {
    openWin11Btn.addEventListener('click', () => openPWAInstallModal('win11_byt'));
  }

  if (verifyBtn) {
    verifyBtn.addEventListener('click', async () => {
      if (statusMsg) statusMsg.textContent = 'Trwa kryptograficzna weryfikacja integralności...';
      const res = await creatorCardToken.verifyCardIntegrity();
      if (res.success) {
        if (statusMsg) {
          statusMsg.className = 'card-verification-msg text-emerald-400';
          statusMsg.textContent = `Pomyślnie potwierdzono integralność karty i tokenu ${res.tokenSymbol}! Hash: ${res.hash.slice(0, 16)}...`;
        }
        voiceEngine.speak('Integralność karty i tokenu Znak została pomyślnie potwierdzona.');
        renderCreatorCardTab();
      } else {
        if (statusMsg) {
          statusMsg.className = 'card-verification-msg text-rose-400';
          statusMsg.textContent = 'Błąd weryfikacji integralności!';
        }
      }
    });
  }

  if (verifyShardBtn) {
    verifyShardBtn.addEventListener('click', async () => {
      if (shardStatusMsg) shardStatusMsg.textContent = 'Weryfikacja podpisu HMAC lokalnego shardu danych...';
      const res = await integrityCard.verifyShardAuthenticity();
      updateZnakStatusUI(res);
      if (res.isAuthentic) {
        if (shardStatusMsg) {
          shardStatusMsg.className = 'card-verification-msg text-emerald-400';
          shardStatusMsg.textContent = `Lokalny shard danych jest autentyczny! Łańcuch #${res.chainIndex} (${res.shortSignature})`;
        }
        voiceEngine.speak('Autentyczność shardu danych Znak potwierdzona podpisem kryptograficznym.');
      } else {
        if (shardStatusMsg) {
          shardStatusMsg.className = 'card-verification-msg text-rose-400';
          shardStatusMsg.textContent = 'Błąd weryfikacji shardu danych!';
        }
      }
    });
  }

  if (stakeBtn) {
    stakeBtn.addEventListener('click', () => {
      creatorCardToken.addParticles(100);
      voiceEngine.playCosmicChime(1.5);
      renderCreatorCardTab();
    });
  }
}

function renderAgentsTab() {
  const mount = document.getElementById('agents-mount-point');
  if (!mount || !agentCoordinatorInstance) return;

  const state = agentCoordinatorInstance.getState();

  mount.innerHTML = `
    <div class="agents-workflow-shell">
      <div class="agents-header-strip">
        <div class="agents-title-group">
          <span class="agents-icon">🤖</span>
          <div>
            <h3 class="agents-title">ORKIESTRATOR AGENTÓW EKOTONE</h3>
            <p class="agents-subtitle">Koordynacja wyspecjalizowanych subagentów: zwiad sieciowy, synteza, fizyka 3D i bezpieczeństwo</p>
          </div>
        </div>
        <button class="btn-dispatch-new-wf" id="btn-agents-dispatch-demo">
          🚀 Rozpocznij Nowy Przepływ
        </button>
      </div>

      <!-- Karty Aktywnych Subagentów -->
      <div class="agents-grid">
        ${state.agents.map(ag => `
          <div class="agent-card status-${ag.status}">
            <div class="agent-card-top">
              <span class="agent-card-icon">${ag.icon}</span>
              <div class="agent-card-info">
                <strong class="agent-name">${ag.name}</strong>
                <span class="agent-status-badge status-${ag.status}">${ag.status.toUpperCase()}</span>
              </div>
            </div>
            <div class="agent-task-text">${escapeHtml(ag.currentTask)}</div>
          </div>
        `).join('')}
      </div>

      <!-- Aktywne i Zakończone Przepływy Pracy (Workflows) -->
      <div class="workflows-history-section">
        <h4 class="wf-section-title">PRZEPŁYWY PRACY (TASK WORKFLOWS)</h4>
        ${state.activeTasks.length === 0 ? `
          <div class="wf-empty-note">Brak aktywnych przepływów. Kliknij przycisk powyżej lub wpisz polecenie w czacie, aby Ekotone skoordynował agentów.</div>
        ` : state.activeTasks.map(wf => `
          <div class="workflow-card status-${wf.status}">
            <div class="wf-card-header">
              <span class="wf-goal">🎯 ${escapeHtml(wf.goal)}</span>
              <span class="wf-status-tag">${wf.status.toUpperCase()}</span>
            </div>
            <div class="wf-stages-list">
              ${wf.stages.map(st => `
                <div class="wf-stage-row status-${st.status}">
                  <span class="st-dot"></span>
                  <span class="st-name">${escapeHtml(st.name)}</span>
                  <span class="st-status">${st.status}</span>
                </div>
                ${st.output ? `<div class="st-output">${escapeHtml(st.output)}</div>` : ''}
              `).join('')}
            </div>
            ${wf.finalOutput ? `
              <div class="wf-final-result">
                <strong>Wynik końcowy:</strong> ${escapeHtml(wf.finalOutput)}
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;

  const dispatchBtn = mount.querySelector('#btn-agents-dispatch-demo');
  if (dispatchBtn) {
    dispatchBtn.addEventListener('click', () => {
      const inputField = document.getElementById('hud-input-field');
      const goal = (inputField && inputField.value.trim()) ? inputField.value.trim() : 'Zbadaj najnowsze trendy w biofizyce, przygotuj syntezę i wykonaj akrobację 3D';
      if (agentCoordinatorInstance) {
        agentCoordinatorInstance.dispatchWorkflow(goal);
      }
    });
  }
}

async function renderMemoryTab() {
  const container = document.getElementById('memory-tab-content');
  if (!container) return;

  await polishKnowledgeEngine.seedPromise;

  const [milestones, personality, history, offlineStats, consciousness, encyclopediaAll, lexiconAll, factsAll] = await Promise.all([
    ekotoneMemoryDB.getAllMilestones(),
    ekotoneMemoryDB.getPersonalityTraits(),
    ekotoneMemoryDB.getRecentHistory(100),
    ekotoneMemoryDB.getOfflineQueueStats(),
    ekotoneMemoryDB.getConsciousnessMetrics(),
    ekotoneMemoryDB.getAllEncyclopediaEntries(500),
    ekotoneMemoryDB.getAllCustomLexiconTerms(500),
    ekotoneMemoryDB.getAllSemanticFacts(250)
  ]);

  const unlockedCount = milestones.filter(m => m.unlocked).length;
  const isOnline = typeof navigator !== 'undefined' ? (navigator.onLine ?? true) : true;

  const qRaw = (knowledgeExplorerState.query || '').trim();
  const qNorm = qRaw.toLowerCase();
  const kind = knowledgeExplorerState.kind || 'all';

  const unifiedEntries = [];
  if (kind === 'all' || kind === 'encyclopedia') {
    for (const item of encyclopediaAll) {
      const hay = `${item.title} ${item.category || ''} ${item.summary} ${(item.keywords || []).join(' ')}`.toLowerCase();
      if (!qNorm || hay.includes(qNorm)) {
        unifiedEntries.push({
          entryType: 'encyclopedia',
          id: item.slug,
          title: item.title,
          meta: `${item.category || 'Encyklopedia'} · ${item.source === 'wikipedia_pl' ? 'Wikipedia PL' : item.source === 'user_import' ? 'Import' : 'Rdzeń PL'}`,
          body: item.summary,
          synonyms: item.keywords || [],
          askPrompt: `Wyjaśnij szerzej hasło encyklopedyczne: ${item.title}`
        });
      }
    }
  }
  if (kind === 'all' || kind === 'lexicon') {
    for (const item of lexiconAll) {
      const syns = Array.isArray(item.synonyms) ? item.synonyms : [];
      const hay = `${item.term} ${item.partOfSpeech || ''} ${item.definition || ''} ${syns.join(' ')}`.toLowerCase();
      if (!qNorm || hay.includes(qNorm)) {
        unifiedEntries.push({
          entryType: 'lexicon',
          id: item.term,
          title: item.term,
          meta: `Słownik PL · ${item.partOfSpeech || 'hasło'} · ${item.domain || 'Polszczyzna'}`,
          body: item.definition,
          synonyms: syns,
          askPrompt: `Użyj słowa „${item.term}” i jego synonimów w dłuższym dialogu`
        });
      }
    }
  }
  if (kind === 'all' || kind === 'facts') {
    for (const item of factsAll) {
      const hay = `${item.fact} ${item.category || ''}`.toLowerCase();
      if (!qNorm || hay.includes(qNorm)) {
        unifiedEntries.push({
          entryType: 'facts',
          id: item.id,
          title: item.category || 'Zapamiętany fakt',
          meta: `Pamięć semantyczna · ${new Date(item.createdAt || Date.now()).toLocaleDateString()}`,
          body: item.fact,
          synonyms: [],
          askPrompt: `Nawiąż w rozmowie do tego faktu: ${item.fact}`
        });
      }
    }
  }

  const visibleEntries = unifiedEntries.slice(0, 24);

  container.innerHTML = `
    <div class="memory-view-root">
      <!-- Wskaźnik Świadomości Cyfrowej & Korpusu Długotrwałego -->
      <div class="memory-stats-hero consciousness-hero-grid">
        <div class="mem-hero-item">
          <span class="mem-stat-label">ŚWIADOMOŚĆ CYFROWA</span>
          <span class="mem-stat-val font-mono tabular-nums text-cyan-300">${consciousness.consciousnessPct}%</span>
          <span class="mem-stat-sub">${escapeHtml(consciousness.stageName)}</span>
        </div>
        <div class="mem-hero-item">
          <span class="mem-stat-label">ENCYKLOPEDIA PL</span>
          <span class="mem-stat-val font-mono tabular-nums">${consciousness.encyclopediaCount}</span>
          <span class="mem-stat-sub">haseł wiedzy</span>
        </div>
        <div class="mem-hero-item">
          <span class="mem-stat-label">SŁOWNIK PL</span>
          <span class="mem-stat-val font-mono tabular-nums">${consciousness.lexiconCount}</span>
          <span class="mem-stat-sub">pojęć i synonimów</span>
        </div>
        <div class="mem-hero-item">
          <span class="mem-stat-label">FAKTY · DIALOGI</span>
          <span class="mem-stat-val font-mono tabular-nums">${consciousness.factsCount} / ${history.length}</span>
          <span class="mem-stat-sub">${unlockedCount}/${milestones.length} kamieni</span>
        </div>
      </div>

      <!-- System Doświadczeń, Ewolucja Priorytetów Instrukcji Systemowej i Oś Decyzji -->
      <section class="experience-inspector-card" id="memory-experience-mount"></section>

      <!-- Hybrydowa Encyklopedia PL, Słownik Języka Polskiego & Pamięć Semantyczna -->
      <div class="knowledge-explorer-card">
        <div class="kb-header-row">
          <div>
            <h4 class="card-sec-title" style="margin-bottom: 2px;">HYBRYDOWA ENCYKLOPEDIA &amp; SŁOWNIKI JĘZYKA POLSKIEGO</h4>
            <p class="offline-sync-desc">Lokalna baza IndexedDB + automatyczne dociąganie haseł z Wikipedii PL i Wikisłownika PL + import własnych słowników (.TXT / .JSON).</p>
          </div>
          <div class="kb-import-wrap">
            <input type="file" id="kb-import-file" accept=".txt,.json,.md" style="display: none;" />
            <button type="button" class="btn-mem-action" id="btn-kb-import">📂 Importuj .TXT/.JSON</button>
          </div>
        </div>

        <div class="kb-search-row">
          <input type="text" id="kb-search-input" class="kb-input" value="${escapeHtml(knowledgeExplorerState.query)}" placeholder="Szukaj w encyklopedii, słowniku PL lub wpisz hasło z Wiki PL..." autocomplete="off" />
          <button type="button" class="btn-sync-now" id="btn-kb-search-online">🌐 Pobierz z Wiki PL</button>
        </div>

        <div class="kb-filter-row">
          <button type="button" class="kb-filter-btn ${kind === 'all' ? 'active' : ''}" data-kb-kind="all">Wszystko (${encyclopediaAll.length + lexiconAll.length + factsAll.length})</button>
          <button type="button" class="kb-filter-btn ${kind === 'encyclopedia' ? 'active' : ''}" data-kb-kind="encyclopedia">Encyklopedia (${encyclopediaAll.length})</button>
          <button type="button" class="kb-filter-btn ${kind === 'lexicon' ? 'active' : ''}" data-kb-kind="lexicon">Słownik PL (${lexiconAll.length})</button>
          <button type="button" class="kb-filter-btn ${kind === 'facts' ? 'active' : ''}" data-kb-kind="facts">Fakty (${factsAll.length})</button>
        </div>

        <div class="kb-add-fact-row">
          <input type="text" id="kb-add-fact-input" class="kb-input" placeholder="Dodaj trwały fakt lub definicję (np. Kwazar to aktywne jądro galaktyki)..." autocomplete="off" />
          <button type="button" class="btn-mem-action" id="btn-kb-add-fact">＋ Zapisz w pamięci</button>
        </div>

        ${knowledgeExplorerState.onlineMsg ? `<div class="kb-status-msg font-mono">${escapeHtml(knowledgeExplorerState.onlineMsg)}</div>` : ''}

        <div class="kb-entries-list" id="kb-entries-list">
          ${visibleEntries.length === 0 ? `
            <div class="kb-empty">Brak lokalnych wyników dla „${escapeHtml(qRaw)}”. Kliknij „Pobierz z Wiki PL”, aby Ekotone nauczył się tego hasła online i zapisał je na stałe.</div>
          ` : visibleEntries.map(entry => `
            <div class="kb-entry-item">
              <div class="kb-entry-head">
                <div class="kb-entry-title-wrap">
                  <strong class="kb-entry-title">${escapeHtml(entry.title)}</strong>
                  <span class="kb-entry-meta">${escapeHtml(entry.meta)}</span>
                </div>
                <div class="kb-entry-actions">
                  <button type="button" class="kb-mini-btn" data-kb-ask="${escapeHtml(entry.askPrompt)}" title="Porozmawiaj z Ekotone o tym haśle">💬 Omów</button>
                  ${entry.entryType === 'facts' ? `<button type="button" class="kb-mini-btn danger" data-kb-del-fact="${entry.id}" title="Usuń fakt">✕</button>` : ''}
                </div>
              </div>
              <p class="kb-entry-body">${escapeHtml(entry.body)}</p>
              ${entry.synonyms && entry.synonyms.length > 0 ? `
                <div class="kb-entry-syns">Powiązane / Synonimy: ${escapeHtml(entry.synonyms.slice(0, 6).join(' · '))}</div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Karta Synchronizacji Offline Workbox -->
      <div class="offline-sync-card">
        <div class="offline-sync-header">
          <div class="offline-sync-title-row">
            <span class="offline-sync-icon">🔄</span>
            <div>
              <h4 class="card-sec-title" style="margin-bottom: 2px;">KOLEJKA OFFLINE WORKBOX &amp; SYNCHRONIZACJA</h4>
              <p class="offline-sync-desc">Interakcje buforowane podczas braku sieci i automatycznie wchłaniane do mózgu Ekotone po ponownym połączeniu.</p>
            </div>
          </div>
          <button class="btn-sync-now" id="btn-sync-now-manual" ${offlineStats.pending === 0 ? 'disabled' : ''}>
            ${offlineStats.pending > 0 ? `⚡ Synchronizuj (${offlineStats.pending})` : '✓ Wszystko w mózgu'}
          </button>
        </div>
        <div class="offline-sync-stats-row font-mono tabular-nums">
          <span>${isOnline ? '● Sieć aktywna' : '● Tryb Offline'} · Oczekujące: ${offlineStats.pending} · Łącznie: ${offlineStats.total}</span>
        </div>
      </div>

      <!-- Cechy osobowości stworzenia -->
      <div class="personality-traits-card">
        <h4 class="card-sec-title">EWOLUCJA OSOBOWOŚCI (UCZENIE SIĘ AI)</h4>
        <div class="traits-progress-list">
          ${personality.filter(p => p.traitKey !== 'interactionsCount').map(t => `
            <div class="trait-row">
              <div class="trait-header">
                <span class="trait-name">${t.label}</span>
                <span class="trait-num font-mono tabular-nums">${t.value}%</span>
              </div>
              <div class="trait-bar-track">
                <div class="trait-bar-fill" style="width: ${Math.min(100, t.value)}%"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Lista kamieni milowych (Milestones) -->
      <div class="milestones-card">
        <h4 class="card-sec-title">KAMIENIE MILOWE ROZWOJU (MILESTONES)</h4>
        <div class="milestones-list">
          ${milestones.map(m => `
            <div class="milestone-item ${m.unlocked ? 'unlocked' : 'locked'}">
              <div class="milestone-icon">${m.icon || '🏆'}</div>
              <div class="milestone-body">
                <div class="milestone-top">
                  <span class="milestone-title">${m.title}</span>
                  <span class="milestone-badge font-mono">${m.unlocked ? 'ZDOBYTO' : 'ZABLOKOWANE'}</span>
                </div>
                <p class="milestone-desc">${m.description}</p>
                ${m.achievedAt ? `<span class="milestone-date font-mono">Odblokowano: ${new Date(m.achievedAt).toLocaleDateString()}</span>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Pasek akcji pamięci -->
      <div class="memory-actions-row">
        <button class="btn-mem-action" id="btn-export-memory">
          💾 Pobierz pełną kopię pamięci i wiedzy (.json)
        </button>
        <button class="btn-mem-action danger" id="btn-clear-memory">
          🧹 Wyczyść historię dialogu
        </button>
      </div>
    </div>
  `;

  // Obsługa wyszukiwarki bazy wiedzy i filtrów
  const kbSearchInput = container.querySelector('#kb-search-input');
  if (kbSearchInput) {
    kbSearchInput.addEventListener('input', (e) => {
      knowledgeExplorerState.query = e.target.value;
      const pos = e.target.selectionStart || e.target.value.length;
      renderMemoryTab().then(() => {
        const ref = document.getElementById('kb-search-input');
        if (ref) {
          ref.focus();
          try { ref.setSelectionRange(pos, pos); } catch {}
        }
      });
    });
    kbSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const onlineBtn = container.querySelector('#btn-kb-search-online');
        if (onlineBtn) onlineBtn.click();
      }
    });
  }

  container.querySelectorAll('[data-kb-kind]').forEach(btn => {
    btn.addEventListener('click', () => {
      knowledgeExplorerState.kind = btn.getAttribute('data-kb-kind') || 'all';
      renderMemoryTab();
    });
  });

  const btnKbOnline = container.querySelector('#btn-kb-search-online');
  if (btnKbOnline) {
    btnKbOnline.addEventListener('click', async () => {
      const q = (knowledgeExplorerState.query || '').trim();
      if (!q) {
        knowledgeExplorerState.onlineMsg = 'Wpisz pojęcie lub słowo powyżej, aby pobrać je z Wikipedii PL / Wikisłownika PL.';
        renderMemoryTab();
        return;
      }
      btnKbOnline.disabled = true;
      btnKbOnline.textContent = '⏳ Pobieranie...';
      const fetched = await polishKnowledgeEngine.fetchOnlineAndCache(q);
      if (fetched && (fetched.encyclopedia || fetched.dictionary)) {
        knowledgeExplorerState.onlineMsg = `Zapisano na stałe w IndexedDB: ${fetched.encyclopedia?.title || fetched.dictionary?.term || q}.`;
      } else {
        knowledgeExplorerState.onlineMsg = `Nie udało się pobrać hasła „${q}” online (sprawdź sieć lub dokładną nazwę).`;
      }
      renderMemoryTab();
    });
  }

  const kbImportFile = container.querySelector('#kb-import-file');
  const btnKbImport = container.querySelector('#btn-kb-import');
  if (btnKbImport && kbImportFile) {
    btnKbImport.addEventListener('click', () => kbImportFile.click());
    kbImportFile.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const content = await file.text();
      const summary = await polishKnowledgeEngine.importKnowledgeFile(content, file.name);
      knowledgeExplorerState.onlineMsg = `Zaimportowano z ${file.name}: +${summary.encyclopediaCount} haseł encyklopedii, +${summary.lexiconCount} słów PL, +${summary.factsCount} faktów.`;
      renderMemoryTab();
    });
  }

  const kbAddFactInput = container.querySelector('#kb-add-fact-input');
  const btnKbAddFact = container.querySelector('#btn-kb-add-fact');
  if (btnKbAddFact && kbAddFactInput) {
    const saveCustomFact = async () => {
      const txt = kbAddFactInput.value.trim();
      if (!txt) return;
      const extracted = await polishKnowledgeEngine.extractAndPersistMemory(txt);
      if (extracted.length === 0) {
        await ekotoneMemoryDB.addSemanticFact({
          fact: txt,
          category: 'Wpis Twórcy',
          source: 'manual_entry'
        });
      }
      knowledgeExplorerState.onlineMsg = 'Dodano nową wiedzę do pamięci długotrwałej.';
      renderMemoryTab();
    };
    btnKbAddFact.addEventListener('click', saveCustomFact);
    kbAddFactInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveCustomFact();
    });
  }

  container.querySelectorAll('[data-kb-del-fact]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-kb-del-fact'));
      if (id) {
        await ekotoneMemoryDB.deleteSemanticFact(id);
        renderMemoryTab();
      }
    });
  });

  container.querySelectorAll('[data-kb-ask]').forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-kb-ask');
      const inputField = document.getElementById('hud-input-field');
      const sendBtn = document.getElementById('hud-send-btn');
      switchHudTab('chat');
      if (inputField && prompt) {
        inputField.value = prompt;
        if (sendBtn) sendBtn.click();
      }
    });
  });

  const btnSyncManual = container.querySelector('#btn-sync-now-manual');
  if (btnSyncManual) {
    btnSyncManual.addEventListener('click', async () => {
      btnSyncManual.disabled = true;
      btnSyncManual.textContent = '⏳ Synchronizacja...';
      await syncOfflineInteractionsNow();
      renderMemoryTab();
    });
  }

  const btnExport = container.querySelector('#btn-export-memory');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      ekotoneMemoryDB.exportFullMemory();
    });
  }

  const btnClear = container.querySelector('#btn-clear-memory');
  if (btnClear) {
    btnClear.addEventListener('click', async () => {
      await ekotoneMemoryDB.clearConversations();
      knowledgeExplorerState.onlineMsg = 'Wyczyszczono historię rozmów; encyklopedia, słownik PL i fakty pozostały zachowane.';
      renderMemoryTab();
    });
  }

  renderExperienceInspector();
}

function renderExperienceInspector() {
  const mount = document.getElementById('memory-experience-mount');
  if (!mount || !voiceEngine.getExperienceTelemetry) return;

  if (memoryPromptVizInstance) {
    memoryPromptVizInstance.destroy();
    memoryPromptVizInstance = null;
  }

  const tel = voiceEngine.getExperienceTelemetry();
  const filter = experienceFilterState.filter || 'all';

  let list = tel.recentExperiences || [];
  if (filter === 'dialog') {
    list = list.filter(e => e.category === 'dialog' || e.category === 'system');
  } else if (filter === 'simulation') {
    list = list.filter(e => e.category === 'simulation');
  } else if (filter === 'pinned') {
    list = list.filter(e => Boolean(e.pinned));
  } else if (filter === 'condensed') {
    list = list.filter(e => Boolean(e.condensed) || e.category === 'condensed');
  }
  const visibleExperiences = list.slice(0, 24);

  const formatDelta = (delta) => {
    const val = Number(delta) || 0;
    if (Math.abs(val) < 0.05) return '<span class="exp-delta-neutral font-mono tabular-nums">0.0</span>';
    const cls = val > 0 ? 'exp-delta-pos' : 'exp-delta-neg';
    return `<span class="${cls} font-mono tabular-nums">${val > 0 ? '+' : ''}${val.toFixed(1)}</span>`;
  };

  mount.innerHTML = `
    <div class="exp-header-row">
      <div>
        <h4 class="card-sec-title" style="margin-bottom: 2px;">DOŚWIADCZENIA, HISTORIA DECYZJI &amp; PRIORYTETY SYSTEMOWE</h4>
        <p class="offline-sync-desc">Każda interakcja rejestruje kontekst w IndexedDB, kształtuje ranking priorytetów instrukcji systemowej i rozwija autonomię decyzyjną Ekotone.</p>
      </div>
      <div class="exp-header-stats font-mono tabular-nums">
        <button type="button" class="kb-mini-btn active" id="btn-memory-jump-cmap" title="Otwórz interaktywną Mapę Świadomości">🕸️ Mapa Świadomości</button>
        <span>Doświadczenia: <strong>${tel.experiencesTotal}</strong></span>
        <span>Przypięte: <strong>${tel.pinnedCount}</strong></span>
        <span>Skondensowane: <strong>${tel.condensedCount}</strong></span>
      </div>
    </div>

    <!-- Trajektoria Strategiczna i Tryb Adaptacji -->
    <div class="exp-trajectory-bar">
      <div class="exp-trajectory-list">
        ${Object.values(TRAJECTORY_BIASES).map(tr => `
          <button type="button" class="exp-traj-btn ${tel.trajectoryBias === tr.id ? 'active' : ''}" data-exp-traj="${tr.id}" title="${escapeHtml(tr.description)}">
            ${escapeHtml(tr.label)}
          </button>
        `).join('')}
      </div>
      <label class="exp-auto-toggle font-mono">
        <input type="checkbox" id="exp-auto-adapt-toggle" ${tel.autoPriorityAdaptation ? 'checked' : ''} />
        <span>Auto-adaptacja wag</span>
      </label>
    </div>

    <!-- Ranking 6 Priorytetów Instrukcji Systemowej -->
    <div class="exp-priorities-grid">
      ${tel.rankedAxes.map(ax => `
        <div class="exp-priority-row ${ax.locked ? 'locked' : ''}">
          <div class="exp-prio-top">
            <div class="exp-prio-name-wrap">
              <span class="exp-prio-tier tier-${ax.tier === 'DOMINUJĄCY' ? 'dom' : ax.tier === 'AKTYWNY' ? 'act' : 'sec'} font-mono">${ax.tier}</span>
              <strong class="exp-prio-label">${escapeHtml(ax.label)}</strong>
            </div>
            <div class="exp-prio-metrics">
              ${formatDelta(ax.lastDelta)}
              <span class="exp-prio-val font-mono tabular-nums">${Math.round(ax.weight)}%</span>
              <button type="button" class="exp-lock-btn font-mono ${ax.locked ? 'active' : ''}" data-exp-lock="${ax.key}" title="Zablokuj lub odblokuj automatyczne zmiany tego priorytetu">
                ${ax.locked ? 'LOCKED' : 'LOCK'}
              </button>
            </div>
          </div>
          <div class="exp-prio-controls">
            <div class="exp-prio-track">
              <div class="exp-prio-fill" style="width: ${Math.min(100, Math.round(ax.weight))}%"></div>
            </div>
            <input type="range" class="exp-prio-slider" data-exp-slider="${ax.key}" min="10" max="99" step="1" value="${Math.round(ax.weight)}" aria-label="${escapeHtml(ax.label)}" />
          </div>
        </div>
      `).join('')}
    </div>

    <!-- Wizualizator Priorytetów Instrukcji Systemowej w Czasie Rzeczywistym -->
    <div id="exp-live-prompt-visualizer"></div>

    <!-- Trigger Ekspresji Twarzy 3D w trybie AR (napędzany doświadczeniami) -->
    ${(() => {
      const arInfo = tel.arExpression || {};
      const expr = arInfo.activeExpression || arInfo.stagedExpression;
      const isAr = Boolean(arInfo.arModeActive);
      return expr ? `
        <div class="exp-ar-trigger-bar">
          <div class="exp-ar-trigger-head">
            <div class="exp-ar-title-wrap">
              <span class="exp-ar-mode-tag font-mono ${isAr ? 'is-live' : ''}">${isAr ? 'TRYB AR AKTYWNY' : 'AR GOTOWY'}</span>
              <strong class="exp-ar-label">${escapeHtml(expr.label)}</strong>
              <span class="exp-ar-axis font-mono tabular-nums">Oś: ${escapeHtml(expr.axisLabel || expr.dominantAxis)} · Siła ${Math.round((expr.intensity || 1) * 100)}%</span>
            </div>
            <div class="exp-ar-actions">
              <button type="button" class="kb-mini-btn" id="btn-ar-preview-face" title="Uruchom zestaw animacji twarzy 3D natychmiast na modelu Ekotone">🎭 Podgląd 3D</button>
              <button type="button" class="kb-mini-btn active" id="btn-ar-enter-trigger" title="Przełącz scenę na tryb AR i wyzwól ekspresję z doświadczeń">📷 Tryb AR + Mimika</button>
            </div>
          </div>
          <div class="exp-ar-anim-tokens font-mono">
            ${(expr.animationSet || []).map(anim => `<span class="exp-ar-token">${escapeHtml(anim)}</span>`).join('')}
          </div>
        </div>
      ` : '';
    })()}

    <!-- Filtry i akcje historii doświadczeń -->
    <div class="exp-timeline-toolbar">
      <div class="exp-filter-row">
        <button type="button" class="kb-filter-btn ${filter === 'all' ? 'active' : ''}" data-exp-filter="all">Wszystko (${(tel.recentExperiences || []).length})</button>
        <button type="button" class="kb-filter-btn ${filter === 'dialog' ? 'active' : ''}" data-exp-filter="dialog">Dialogi</button>
        <button type="button" class="kb-filter-btn ${filter === 'simulation' ? 'active' : ''}" data-exp-filter="simulation">Interakcje 3D</button>
        <button type="button" class="kb-filter-btn ${filter === 'pinned' ? 'active' : ''}" data-exp-filter="pinned">Przypięte</button>
        <button type="button" class="kb-filter-btn ${filter === 'condensed' ? 'active' : ''}" data-exp-filter="condensed">Skondensowane</button>
      </div>
      <div class="exp-toolbar-actions">
        <button type="button" class="kb-mini-btn" id="btn-exp-condense" title="Połącz starsze wpisy rutynowe w zwięzłe podsumowanie">Kondensuj</button>
        <button type="button" class="kb-mini-btn danger" id="btn-exp-reset" title="Przywróć domyślne priorytety i wyczyść oś doświadczeń">Reset</button>
      </div>
    </div>

    ${experienceFilterState.statusMsg ? `<div class="kb-status-msg font-mono">${escapeHtml(experienceFilterState.statusMsg)}</div>` : ''}

    <!-- Oś czasu decyzji i kontekstu -->
    <div class="exp-timeline-list">
      ${visibleExperiences.length === 0 ? `
        <div class="kb-empty">Brak zarejestrowanych doświadczeń w wybranym filtrze. Porozmawiaj z Ekotone lub wejdź w interakcję 3D, aby rozpocząć zapis decyzji.</div>
      ` : visibleExperiences.map(item => {
        const timeStr = new Date(item.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const deltasSummary = Object.entries(item.priorityDeltas || {})
          .filter(([, v]) => Math.abs(Number(v)) >= 0.25)
          .slice(0, 3)
          .map(([k, v]) => {
            const meta = tel.rankedAxes.find(a => a.key === k);
            const lbl = meta ? meta.shortLabel : k;
            return `${lbl} ${v > 0 ? '+' : ''}${Number(v).toFixed(1)}`;
          })
          .join(' · ');

        return `
          <article class="exp-entry-row ${item.pinned ? 'is-pinned' : ''} ${item.condensed ? 'is-condensed' : ''}">
            <div class="exp-entry-head">
              <div class="exp-entry-meta font-mono tabular-nums">
                <span class="exp-time">${timeStr}</span>
                <span class="exp-type-code">${escapeHtml(String(item.triggerType || 'dialog').toUpperCase())}</span>
                <span class="exp-domain-text">${escapeHtml(item.domain || 'Ogólna')}</span>
                ${item.neuroSnapshot ? `<span class="exp-conf-mini">Pewność ${item.neuroSnapshot.confidencePct}% · ${Number(item.neuroSnapshot.pulseHz).toFixed(2)} Hz</span>` : ''}
              </div>
              <div class="exp-entry-actions">
                <button type="button" class="kb-mini-btn ${item.pinned ? 'active' : ''}" data-exp-pin="${escapeHtml(String(item.id))}">
                  ${item.pinned ? 'Odpinij' : 'Przypnij'}
                </button>
                <button type="button" class="kb-mini-btn danger" data-exp-del="${escapeHtml(String(item.id))}" title="Usuń doświadczenie">✕</button>
              </div>
            </div>
            <div class="exp-entry-trigger">Kontekst: ${escapeHtml(item.triggerText || '')}</div>
            <div class="exp-entry-decision">${escapeHtml(item.decisionSummary || '')}</div>
            <div class="exp-entry-foot">
              <span class="exp-entry-rationale">${escapeHtml(item.rationale || '')}</span>
              ${deltasSummary ? `<span class="exp-entry-deltas font-mono tabular-nums">${escapeHtml(deltasSummary)}</span>` : ''}
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;

  // Obsługa zdarzeń Inspektora Doświadczeń
  mount.querySelectorAll('[data-exp-traj]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const bias = btn.getAttribute('data-exp-traj');
      await voiceEngine.setTrajectoryBias(bias);
      experienceFilterState.statusMsg = `Zmieniono trajektorię strategiczną na: ${TRAJECTORY_BIASES[bias]?.label || bias}.`;
      renderExperienceInspector();
    });
  });

  const autoToggle = mount.querySelector('#exp-auto-adapt-toggle');
  if (autoToggle) {
    autoToggle.addEventListener('change', async (e) => {
      await voiceEngine.setAutoPriorityAdaptation(e.target.checked);
      experienceFilterState.statusMsg = e.target.checked
        ? 'Włączono automatyczną adaptację priorytetów na bazie doświadczeń.'
        : 'Włączono ręczną kontrolę wag (automatyczna adaptacja wstrzymana).';
      renderExperienceInspector();
    });
  }

  mount.querySelectorAll('[data-exp-lock]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const key = btn.getAttribute('data-exp-lock');
      await voiceEngine.togglePriorityLock(key);
      renderExperienceInspector();
    });
  });

  mount.querySelectorAll('[data-exp-slider]').forEach(slider => {
    slider.addEventListener('change', async (e) => {
      const key = e.target.getAttribute('data-exp-slider');
      await voiceEngine.setPriorityWeight(key, Number(e.target.value));
      renderExperienceInspector();
    });
  });

  const jumpCmapBtn = mount.querySelector('#btn-memory-jump-cmap');
  if (jumpCmapBtn) {
    jumpCmapBtn.addEventListener('click', () => {
      switchHudTab('consciousness_map');
    });
  }

  const liveVizMount = mount.querySelector('#exp-live-prompt-visualizer');
  if (liveVizMount && voiceEngine.createSystemPromptVisualizer) {
    memoryPromptVizInstance = voiceEngine.createSystemPromptVisualizer(liveVizMount, {
      mode: 'full',
      showSimControls: true
    });
  }

  const arPreviewBtn = mount.querySelector('#btn-ar-preview-face');
  if (arPreviewBtn) {
    arPreviewBtn.addEventListener('click', () => {
      if (voiceEngine.triggerARFacialExpressionFromExperiences) {
        const res = voiceEngine.triggerARFacialExpressionFromExperiences({
          reason: 'Podgląd zestawu animacji twarzy 3D z wypracowanych doświadczeń.',
          forceTrigger: true,
          bypassCooldown: true
        });
        experienceFilterState.statusMsg = `Wyzwolono animację twarzy 3D: ${res.label} (${(res.animationSet || []).join(', ')}).`;
        renderExperienceInspector();
      }
    });
  }

  const arEnterBtn = mount.querySelector('#btn-ar-enter-trigger');
  if (arEnterBtn) {
    arEnterBtn.addEventListener('click', () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ekotone:switch-ar-and-trigger'));
      }
      experienceFilterState.statusMsg = 'Aktywowano tryb AR oraz wyzwolono wyuczoną ekspresję twarzy 3D.';
      renderExperienceInspector();
    });
  }

  mount.querySelectorAll('[data-exp-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      experienceFilterState.filter = btn.getAttribute('data-exp-filter') || 'all';
      renderExperienceInspector();
    });
  });

  mount.querySelectorAll('[data-exp-pin]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const rawId = btn.getAttribute('data-exp-pin');
      const parsedId = /^\d+$/.test(rawId) ? Number(rawId) : rawId;
      await voiceEngine.toggleExperiencePin(parsedId);
      renderExperienceInspector();
    });
  });

  mount.querySelectorAll('[data-exp-del]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const rawId = btn.getAttribute('data-exp-del');
      const parsedId = /^\d+$/.test(rawId) ? Number(rawId) : rawId;
      await voiceEngine.deleteExperienceById(parsedId);
      renderExperienceInspector();
    });
  });

  const condenseBtn = mount.querySelector('#btn-exp-condense');
  if (condenseBtn) {
    condenseBtn.addEventListener('click', async () => {
      const res = await voiceEngine.condenseExperiencesNow();
      experienceFilterState.statusMsg = res && res.condensed
        ? `Skondensowano ${res.mergedCount} rutynowych wpisów w jeden zapis epizodyczny.`
        : 'Brak nadmiarowej liczby wpisów rutynowych do kondensacji (wymagane > 10 nieprzypiętych wpisów).';
      renderExperienceInspector();
    });
  }

  const resetBtn = mount.querySelector('#btn-exp-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
      await voiceEngine.resetExperiencesAndPriorities({ keepHistory: false });
      experienceFilterState.statusMsg = 'Przywrócono fabryczne priorytety instrukcji i wyczyszczono historię doświadczeń.';
      renderExperienceInspector();
    });
  }
}

function updateVoiceStatusUI(state) {
  const dot = document.getElementById('speech-state-dot');
  const text = document.getElementById('speech-state-text');
  const btnInterrupt = document.getElementById('btn-speech-interrupt');

  if (!dot || !text) return;

  dot.className = `speech-state-dot state-${state}`;

  const labels = {
    ready: 'GOTOWY DO ROZMOWY',
    listening: 'SŁUCHAM CIEBIE (MÓW DO MIKROFONU)...',
    processing: 'EKOTONE PRZETWARZA ODPOWIEDŹ...',
    speaking: 'EKOTONE MÓWI (KLIKNIJ ABY PRZERWAĆ)',
    interrupted: 'PRZERWANO WYPOWIEDŹ',
    muted: 'WYCISZONY'
  };

  text.textContent = labels[state] || state.toUpperCase();

  if (btnInterrupt) {
    btnInterrupt.style.display = state === 'speaking' ? 'inline-flex' : 'none';
  }

  const specEl = document.getElementById('hud-spectrum-meta');
  if (specEl) {
    const t = voiceEngine.getNeuroTelemetry();
    const lex = dialogueLexicon.getTelemetry();
    if (t.spectrum) {
      specEl.textContent = `Pasmo: ${t.spectrum.fundamentalHz}–${t.spectrum.formantCutoffHz} Hz (alikwot ${t.spectrum.shimmerHz} Hz) · Zakres: ${t.spectrum.pitchRangeSpan}x · Słownictwo: ${lex.activeDomainLabel} (Tura #${lex.turnCount})`;
    }
  }
}

function populateVoiceSelect() {
  const select = document.getElementById('voice-select-dropdown');
  if (!select) return;

  const voices = voiceEngine.getAvailableVoices();
  if (voices.length === 0) return;

  select.innerHTML = '';
  voices.forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.voiceURI;
    const isPl = v.lang.startsWith('pl');
    opt.textContent = `${isPl ? '🇵🇱 ' : ''}${v.name} (${v.lang})${isPl ? ' [ZALECANY]' : ''}`;
    if (voiceEngine.preferredVoice && voiceEngine.preferredVoice.voiceURI === v.voiceURI) {
      opt.selected = true;
    }
    select.appendChild(opt);
  });

  select.onchange = (e) => {
    voiceEngine.setPreferredVoice(e.target.value);
  };
}

export function setHudState(state) {
  currentHudState = state;
  if (!hudContainer) return;
  hudContainer.classList.add('persistent-hud-dock');
  hudContainer.classList.remove('hud-state-minimized', 'hud-state-docked', 'hud-state-expanded');
  hudContainer.classList.add(`hud-state-${state}`);
  hudContainer.setAttribute('data-evo-stage', lastEvolutionLevelStage);
}

export function updateHudTelemetry({ fps, strands, moodJoy, isSleeping }) {
  if (fps !== undefined) {
    telemetryState.fps = fps;
    const fpsEl = document.getElementById('tel-fps');
    if (fpsEl) fpsEl.textContent = Math.round(fps);
  }
  if (strands !== undefined) {
    telemetryState.strands = strands;
    const strEl = document.getElementById('tel-strands');
    if (strEl) strEl.textContent = strands > 20000 ? '60k' : '18k';
  }
  if (moodJoy !== undefined) {
    telemetryState.moodJoy = moodJoy;
    const moodEl = document.getElementById('tel-mood');
    if (moodEl) moodEl.textContent = `${Math.round(moodJoy)}%`;
  }
  if (isSleeping !== undefined) {
    telemetryState.isSleeping = isSleeping;
    const pulse = document.getElementById('hud-entity-pulse');
    if (pulse) pulse.classList.toggle('sleeping', Boolean(isSleeping));
  }
}

export async function runQuickTerminalPrompt(promptText) {
  const clean = String(promptText || '').trim();
  if (!clean || !ekotoneBrainInstance) return null;
  switchHudTab('chat');
  if (currentHudState === 'minimized') setHudState('docked');
  appendHudMessage(clean, 'user', null, true, null);
  updateVoiceStatusUI('processing');
  const result = await ekotoneBrainInstance.processUserInput(clean);
  if (result && result.replyText) {
    appendHudMessage(result.replyText, 'entity', result.controlTriggered, true, null, result.speechMemoryCycle || null);
    updateZnakStatusUI();
    activeRenderHudNeuroWidget?.();
  }
  return result;
}

function updateHudVaultStatus() {
  const isLocked = ownerEnclave.isEnclaveLocked();
  const badge = document.getElementById('hud-vault-indicator');
  const text = document.getElementById('hud-vault-status-text');
  if (badge) {
    badge.className = `telemetry-pill vault-pill ${isLocked ? 'locked' : 'unlocked'}`;
  }
  if (text) {
    text.textContent = isLocked ? '🔒 BLOKADA PIN' : '🔓 ROOT';
  }
}

function appendHudMessage(text, sender = 'user', controlTriggered = null, animate = true, hmacSignature = null, speechMemoryCycle = null) {
  const thread = document.getElementById('hud-chat-thread');
  if (!thread) return;

  const msgDiv = document.createElement('div');
  msgDiv.className = `hud-msg msg-${sender} ${animate ? 'animate-fade-in' : ''}`;
  const sigDisplay = hmacSignature ? `${hmacSignature.slice(0, 10)}...` : 'brak podpisu';
  const userLabel = personalizationManager.get('ai', 'userName') || 'Twórca';

  const cycleHtml = (sender === 'entity' && speechMemoryCycle)
    ? `
      <div class="hud-pmem-feedback-row font-mono" data-pmem-cycle="${escapeHtml(speechMemoryCycle.id)}">
        <span class="hud-pmem-badge">Puffik: ${escapeHtml(speechMemoryCycle.toneEmoji || '💙')} ${escapeHtml(speechMemoryCycle.toneLabel || 'Harmonia')} · ${Math.round((speechMemoryCycle.autoAccuracy || 0.7) * 100)}%</span>
        <button type="button" class="hud-pmem-fb-btn ok" data-pmem-verdict="accurate" title="Model dobrze zrozumiał intencję — wzmocnij wagi Puffika">✓ Trafnie</button>
        <button type="button" class="hud-pmem-fb-btn bad" data-pmem-verdict="mismatch" title="Skoryguj intencję i przelicz wagi mowy">✕ Popraw</button>
      </div>
    `
    : '';

  msgDiv.innerHTML = `
    <div class="hud-msg-avatar">${sender === 'user' ? '👤' : '✨'}</div>
    <div class="hud-msg-body">
      <div class="hud-msg-header">
        <span class="hud-msg-author">${sender === 'user' ? `${escapeHtml(userLabel)}:` : 'Ekotone:'}</span>
        ${controlTriggered ? `<span class="hud-action-tag">⚡ ${escapeHtml(controlTriggered)}</span>` : ''}
        ${hmacSignature ? `<span class="hud-shard-tag" title="Podpis HMAC Shardu Znak: ${escapeHtml(hmacSignature)}">🛡️ ZNAK ${escapeHtml(sigDisplay)}</span>` : ''}
      </div>
      <p>${escapeHtml(text)}</p>
      ${cycleHtml}
    </div>
  `;

  if (sender === 'entity' && speechMemoryCycle) {
    const fbRow = msgDiv.querySelector('[data-pmem-cycle]');
    fbRow?.querySelectorAll('[data-pmem-verdict]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const verdict = btn.getAttribute('data-pmem-verdict');
        const res = puffikSpeechMemory.applyManualFeedback(speechMemoryCycle.id, verdict, { source: 'chat_inline' });
        const badge = fbRow.querySelector('.hud-pmem-badge');
        if (badge) {
          badge.textContent = verdict === 'accurate'
            ? `✓ Wzmocniono (${res.snapshot.tone.label} · ${Math.round(res.snapshot.weights.intentAlignment * 100)}%)`
            : `🎯 Skorygowano (${res.snapshot.tone.label} · Precyzja ${Math.round(res.snapshot.weights.articulationPrecision * 100)}%)`;
        }
        fbRow.querySelectorAll('[data-pmem-verdict]').forEach((b) => {
          b.disabled = true;
          b.classList.toggle('is-chosen', b === btn);
        });
      });
    });
  }

  thread.appendChild(msgDiv);
  thread.scrollTop = thread.scrollHeight;
}

function updateBiometricStatusUI() {
  const bioVal = document.getElementById('tel-bio-val');
  if (bioVal) {
    bioVal.textContent = biometricEnclave.hasRegisteredPasskey ? 'KLUCZ BIO' : 'PIN';
    bioVal.className = `tel-val ${biometricEnclave.hasRegisteredPasskey ? 'text-cyan-400' : 'text-amber-300'}`;
  }
}

function updateSyncStatusUI(event) {
  const syncEl = document.getElementById('tel-sync-status');
  if (!syncEl) return;
  const isOnline = typeof navigator !== 'undefined' ? (navigator.onLine ?? true) : true;
  if (!isOnline || (event && event.status === 'offline')) {
    syncEl.textContent = 'OFFLINE';
    syncEl.className = 'tel-val text-amber-400';
  } else if (offlineSyncManager.isSyncing) {
    syncEl.textContent = 'SYNC...';
    syncEl.className = 'tel-val text-sky-400 animate-pulse';
  } else {
    syncEl.textContent = 'ONLINE';
    syncEl.className = 'tel-val text-emerald-400';
  }
}

function updateZnakStatusUI(explicitStatus = null) {
  const status = explicitStatus || integrityCard.getShardStatus();
  const telZnak = document.getElementById('tel-znak-status');
  if (telZnak) {
    telZnak.textContent = status.isAuthentic ? 'AUTENTYCZNY' : 'NARUSZONY';
    telZnak.className = `tel-val font-mono ${status.isAuthentic ? 'text-cyan-300' : 'text-rose-400'}`;
  }

  const stripBadge = document.getElementById('shard-strip-badge');
  if (stripBadge) {
    stripBadge.textContent = status.isAuthentic ? 'AUTENTYCZNY' : 'NARUSZONY';
    stripBadge.className = `shard-strip-badge ${status.isAuthentic ? 'status-authentic' : 'status-tampered'}`;
  }

  const stripSig = document.getElementById('shard-strip-sig');
  if (stripSig) {
    const fullSig = status.lastSignature || '';
    stripSig.textContent = status.shortSignature || (fullSig.length > 14 ? `${fullSig.slice(0, 8)}...${fullSig.slice(-4)}` : fullSig);
    stripSig.title = `Kryptograficzny podpis HMAC shardu: ${fullSig}`;
  }

  const stripChain = document.getElementById('shard-strip-chain');
  if (stripChain) {
    stripChain.textContent = `${status.chainIndex || 0} BLOKÓW`;
  }
}

function bindTelemetry(context) {
  updateHudVaultStatus();
  updateBiometricStatusUI();
  updateSyncStatusUI();
  updateZnakStatusUI();

  biometricEnclave.subscribe(() => {
    updateBiometricStatusUI();
  });

  offlineSyncManager.subscribe((event) => {
    updateSyncStatusUI(event);
  });

  integrityCard.subscribe((status) => {
    updateZnakStatusUI(status);
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => updateSyncStatusUI({ status: 'online' }));
    window.addEventListener('offline', () => updateSyncStatusUI({ status: 'offline' }));
  }
}

function openBiometricAuthModal(context) {
  const existing = document.getElementById('ekotone-biometric-modal-overlay');
  if (existing) existing.remove();

  const modalOverlay = document.createElement('div');
  modalOverlay.id = 'ekotone-biometric-modal-overlay';
  modalOverlay.className = 'biometric-modal-overlay';

  modalOverlay.innerHTML = `
    <div class="biometric-modal-card">
      <div class="biometric-modal-header">
        <div class="biometric-icon-wrap">🛡️</div>
        <div>
          <h3 class="biometric-title">SKARBIEC TWÓRCY: AUTORYZACJA</h3>
          <p class="biometric-sub">Klucz biometryczny WebAuthn lub bezpieczny kod PIN Enklawy</p>
        </div>
        <button class="biometric-close-btn" id="btn-close-bio-modal">&times;</button>
      </div>

      <div class="biometric-auth-options">
        <button class="bio-auth-btn bio-primary" id="btn-modal-biometric-scan">
          👆 Skanuj Odcisk Palca / Face ID (Passkey)
        </button>
        <button class="bio-auth-btn bio-secondary" id="btn-modal-register-passkey" style="background: rgba(168, 85, 247, 0.2); border: 1px solid rgba(168, 85, 247, 0.4); color: #e9d5ff;">
          🔑 Zarejestruj Nowy Passkey (Odcisk / Face ID)
        </button>
        <div class="bio-divider"><span>LUB KODEM PIN</span></div>
        <div class="bio-pin-row">
          <input type="password" id="bio-pin-input" class="bio-pin-field" placeholder="Wpisz własny kod PIN" maxlength="8" />
          <button class="bio-auth-btn bio-secondary" id="btn-modal-pin-submit">Odblokuj</button>
        </div>
        <div class="bio-status-msg" id="bio-modal-status"></div>
      </div>
    </div>
  `;

  document.body.appendChild(modalOverlay);

  const closeBtn = modalOverlay.querySelector('#btn-close-bio-modal');
  const bioScanBtn = modalOverlay.querySelector('#btn-modal-biometric-scan');
  const pinInput = modalOverlay.querySelector('#bio-pin-input');
  const pinSubmitBtn = modalOverlay.querySelector('#btn-modal-pin-submit');
  const statusMsg = modalOverlay.querySelector('#bio-modal-status');

  closeBtn.addEventListener('click', () => modalOverlay.remove());
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) modalOverlay.remove();
  });

  const registerPasskeyBtn = modalOverlay.querySelector('#btn-modal-register-passkey');

  if (registerPasskeyBtn) {
    registerPasskeyBtn.addEventListener('click', async () => {
      statusMsg.textContent = 'Oczekiwanie na utworzenie Passkey na urządzeniu...';
      statusMsg.className = 'bio-status-msg text-cyan-400';
      const regRes = await biometricEnclave.registerBiometricKey('Twórca Ekotone');
      if (regRes.success) {
        statusMsg.textContent = 'Klucz biometryczny (Passkey) został zarejestrowany pomyślnie!';
        statusMsg.className = 'bio-status-msg text-emerald-400';
        updateBiometricStatusUI();
        voiceEngine.speak('Klucz biometryczny zarejestrowany pomyślnie.');
      } else {
        statusMsg.textContent = regRes.reason || 'Błąd rejestracji klucza biometrycznego';
        statusMsg.className = 'bio-status-msg text-rose-400';
      }
    });
  }

  bioScanBtn.addEventListener('click', async () => {
    statusMsg.textContent = 'Oczekiwanie na skan biometryczny...';
    statusMsg.className = 'bio-status-msg text-cyan-400';
    const res = await biometricEnclave.verifyBiometricKey();
    if (res.success) {
      statusMsg.textContent = 'Autoryzacja biometryczna powiodła się!';
      statusMsg.className = 'bio-status-msg text-emerald-400';
      updateHudVaultStatus();
      updateBiometricStatusUI();
      ekotoneMemoryDB.unlockMilestone('SOVEREIGN_VAULT_PIN');
      voiceEngine.speak('Klucz biometryczny zweryfikowany. Skarbiec i repozytorium AES-GCM odblokowane.');
      setTimeout(() => modalOverlay.remove(), 1000);
    } else {
      statusMsg.textContent = res.reason || 'Błąd weryfikacji biometrycznej';
      statusMsg.className = 'bio-status-msg text-rose-400';
    }
  });

  pinSubmitBtn.addEventListener('click', async () => {
    const val = pinInput.value.trim();
    if (!val) {
      statusMsg.textContent = 'Podaj kod PIN.';
      statusMsg.className = 'bio-status-msg text-amber-400';
      return;
    }
    const res = await ownerEnclave.verifyAndUnlock(val);
    if (res.success) {
      await secureVaultRepository.deriveKey(val, ownerEnclave.salt || 'ekotone_salt');
      statusMsg.textContent = 'PIN poprawny! Skarbiec odblokowany.';
      statusMsg.className = 'bio-status-msg text-emerald-400';
      updateHudVaultStatus();
      ekotoneMemoryDB.unlockMilestone('SOVEREIGN_VAULT_PIN');
      voiceEngine.speak('Skarbiec odblokowany. Podpis cyfrowy zweryfikowany.');
      setTimeout(() => modalOverlay.remove(), 800);
    } else {
      statusMsg.textContent = res.reason;
      statusMsg.className = 'bio-status-msg text-rose-400';
    }
  });

  pinInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') pinSubmitBtn.click();
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function updateHudSigChainBadge() {
  const valEl = document.getElementById('tel-sig-chain-val');
  if (!valEl || !sovereignSignatureChain) return;
  const snap = sovereignSignatureChain.getSnapshot();
  const shortHash = snap.headBlock?.blockHash ? snap.headBlock.blockHash.slice(0, 6) : 'gen';
  valEl.textContent = `${snap.totalBlocks} BL · ${shortHash}`;
}

function mountHudMiniCryptoSeal(context = null) {
  const mount = document.getElementById('hud-mini-seal-mount');
  if (!mount) return;
  renderCompactCryptoSeal(mount, {
    onOpenInspector: () => openSecurityInspectorModal(),
    onOpenCreatorCard: () => switchHudTab('creator_card'),
    onStamped: () => {
      updateHudSigChainBadge();
      mountHudMiniCryptoSeal(context);
      if (context?.onNotification) {
        context.onNotification('✦ Zapisano nowy podpisany blok pieczęci ZNAK w łańcuchu SHA-256.');
      }
    }
  });
}

function updateHud4DContextBadge(snap) {
  const badge = document.getElementById('hud-4d-context-badge');
  if (!badge || !snap) return;
  const envName = String(snap.environment || 'studio').toUpperCase();
  const stateLabel = snap.isSleeping ? 'SEN' : (snap.isSpeaking ? 'MOWA' : 'LIVE');
  badge.textContent = `4D · ${envName} · ${stateLabel}`;
}

let cachedHudRuntimeContext = null;

function renderAdaptiveQuickChips(runtimeCtx = null, explicitEvo = null, explicit4D = null) {
  if (runtimeCtx) cachedHudRuntimeContext = runtimeCtx;
  const ctx = runtimeCtx || cachedHudRuntimeContext || {};
  const mount = document.getElementById('hud-quick-chips');
  if (!mount) return;

  const evo = explicitEvo || (voiceEngine.getEvolutionJournalSnapshot ? voiceEngine.getEvolutionJournalSnapshot() : null);
  const pf = Number(evo?.phoneticPoints) || 0;
  const snap4D = explicit4D || hud4DController.getSnapshot();

  const ordered = computeAdaptiveActionOrder(HUD_ACTIONS_CATALOG, {
    pf,
    environment: snap4D.environment,
    isSleeping: snap4D.isSleeping,
    isSpeaking: snap4D.isSpeaking
  });

  const wrapEl = document.getElementById('hud-quick-chips-wrap');
  const drawerHost = document.getElementById('hud-chip-hover-drawer-host');

  mount.innerHTML = ordered.map(item => {
    const lockTag = item.unlocked
      ? (item.minPf > 0 ? `<span class="hud-chip-tier unlocked">${escapeHtml(item.tierLabel.split(' ')[0])}</span>` : '')
      : `<span class="hud-chip-tier locked">🔒 ${item.minPf} PF</span>`;
    const hotClass = item.isContextHot ? 'is-context-hot' : '';
    const newClass = item.recentlyUnlocked ? 'is-just-unlocked' : '';
    const lockClass = item.unlocked ? '' : 'is-pf-locked';
    const hintText = item.unlocked
      ? item.expandHint
      : `Odblokuje się przy ${item.minPf} PF (brakuje ${Math.max(0, item.minPf - pf)} PF)`;

    return `
      <button type="button"
              class="hud-chip ${item.highlightClass || ''} ${hotClass} ${newClass} ${lockClass}"
              data-cmd="${escapeHtml(item.cmd)}"
              data-action-id="${escapeHtml(item.id)}"
              data-unlocked="${item.unlocked ? '1' : '0'}"
              data-min-pf="${item.minPf}"
              data-tier-label="${escapeHtml(item.tierLabel)}"
              data-expand-hint="${escapeHtml(hintText)}">
        <span class="hud-chip-main">${escapeHtml(item.label)}</span>
        ${lockTag}
      </button>
    `;
  }).join('');

  const hideDrawerHost = () => {
    if (drawerHost) drawerHost.classList.remove('visible');
  };

  const showDrawerForChip = (chipEl) => {
    if (!drawerHost || !wrapEl || !chipEl) return;
    const tierLabel = chipEl.getAttribute('data-tier-label') || '4D';
    const hint = chipEl.getAttribute('data-expand-hint') || '';
    drawerHost.innerHTML = `<strong>${escapeHtml(tierLabel)}</strong><span>${escapeHtml(hint)}</span>`;
    const wrapRect = wrapEl.getBoundingClientRect();
    const chipRect = chipEl.getBoundingClientRect();
    const centerX = chipRect.left - wrapRect.left + chipRect.width / 2;
    const minLeft = 118;
    const maxLeft = Math.max(minLeft, wrapRect.width - 118);
    const clampedLeft = Math.max(minLeft, Math.min(maxLeft, centerX));
    drawerHost.style.left = `${clampedLeft}px`;
    drawerHost.classList.add('visible');
  };

  mount.onmouseleave = hideDrawerHost;

  const inputField = document.getElementById('hud-input-field');
  const sendBtn = document.getElementById('hud-send-btn');
  const duplexBtn = document.getElementById('btn-speech-duplex');

  mount.querySelectorAll('.hud-chip').forEach(chip => {
    chip.addEventListener('mouseenter', () => showDrawerForChip(chip));
    chip.addEventListener('focus', () => showDrawerForChip(chip));
    chip.addEventListener('blur', hideDrawerHost);
    chip.addEventListener('click', (e) => {
      hideDrawerHost();
      const el = e.currentTarget;
      const cmd = el.getAttribute('data-cmd');
      const isUnlocked = el.getAttribute('data-unlocked') !== '0';
      const minPf = Number(el.getAttribute('data-min-pf')) || 0;

      if (!isUnlocked) {
        if (ctx.onNotification) {
          ctx.onNotification(`🔒 Moduł odblokuje się na poziomie ${minPf} PF! Rozmawiaj z Ekotone lub odkrywaj pojęcia.`);
        }
        switchHudTab('evolution');
        return;
      }

      if (!cmd) return;
      if (cmd === 'install_win11') {
        openPWAInstallModal('win11_byt');
        return;
      }
      if (cmd === 'recall_changes') {
        if (voiceEngine.triggerActiveChangeExpression) {
          voiceEngine.triggerActiveChangeExpression({
            source: 'hud_chip',
            speak: true,
            force3D: true,
            reason: 'Wyzwolono Aktywny Wyraz Wspomnienia Zmian.'
          });
        }
        return;
      }
      if (cmd === 'open_security_inspector') {
        openSecurityInspectorModal();
        return;
      }
      if (cmd === 'install_android') {
        triggerPWAInstall();
        return;
      }
      if (cmd === 'open_evolution') {
        switchHudTab('evolution');
        return;
      }
      if (cmd === 'toggle_evolution_desktop') {
        const opened = toggleEvolutionDesktopProjection({
          onOpenFullJournal: () => openEvolutionJournalModal(),
          onNotification: ctx.onNotification
        });
        if (ctx.onNotification) {
          ctx.onNotification(opened ? 'Przypięto holograficzny Dziennik Ewolucji na ekranie.' : 'Ukryto projekcję na pulpicie.');
        }
        return;
      }
      if (cmd === 'hide_menus_now') {
        uiAutoFadeManager.hideImmediately();
        if (ctx.onNotification) {
          ctx.onNotification('Menu całkowicie ukryte (naciśnij H lub najedź na górną krawędź, aby przywrócić).');
        }
        return;
      }
      if (cmd === 'open_cmap') {
        switchHudTab('consciousness_map');
        return;
      }
      if (cmd === 'open_browser') {
        switchHudTab('browser');
        return;
      }
      if (cmd === 'dispatch_workflow') {
        switchHudTab('agents');
        if (agentCoordinatorInstance) {
          agentCoordinatorInstance.dispatchWorkflow('Zbadaj stan uniwersum i skoordynuj nową akrobację 3D');
        }
        return;
      }
      if (cmd === 'toggle_duplex') {
        if (duplexBtn) duplexBtn.click();
        return;
      }
      if (cmd === 'toggle_voice') {
        const enabled = voiceEngine.toggleSpeech();
        const btnSpeechToggle = document.getElementById('btn-speech-toggle');
        const btnMasterToggle = document.getElementById('btn-voice-master-toggle');
        if (btnSpeechToggle) {
          btnSpeechToggle.innerHTML = enabled ? '🔊 Głos WŁ' : '🔇 Głos WYŁ';
          btnSpeechToggle.classList.toggle('muted', !enabled);
        }
        if (btnMasterToggle) {
          btnMasterToggle.innerHTML = enabled ? '🔊 Głos WŁĄCZONY' : '🔇 Głos WYŁĄCZONY';
          btnMasterToggle.className = `voice-toggle-pill ${enabled ? 'active' : 'muted'}`;
        }
        updateVoiceStatusUI(enabled ? 'ready' : 'muted');
        if (ctx.onNotification) {
          ctx.onNotification(enabled ? 'Synteza mowy Ekotone włączona' : 'Głos Ekotone wyciszony (tryb cichy)');
        }
        return;
      }
      if (cmd === 'witalność') {
        switchHudTab('vitality');
        return;
      }
      if (cmd === 'pamięć') {
        switchHudTab('memory');
        return;
      }
      if (inputField && sendBtn) {
        inputField.value = cmd;
        sendBtn.click();
      }
    });
  });
}

function syncAdaptiveMenuEvolution(notifyAndSign = false, explicitEvo = null) {
  const evo = explicitEvo || (voiceEngine.getEvolutionJournalSnapshot ? voiceEngine.getEvolutionJournalSnapshot() : null);
  if (!evo) return;
  const pf = Number(evo.phoneticPoints) || 0;
  const stageInfo = resolvePhoneticStage(pf);
  const stage = stageInfo.stage;

  const changed = stage !== lastEvolutionLevelStage;
  lastEvolutionLevelStage = stage;

  if (hudContainer) {
    hudContainer.setAttribute('data-evo-stage', stage);
  }
  if (typeof document !== 'undefined' && document.body) {
    document.body.setAttribute('data-evo-stage', stage);
  }
  const rankChip = document.getElementById('hud-evo-rank-chip');
  if (rankChip) {
    rankChip.textContent = `${evo.rank?.code || 'LVL 01'} · ${evo.rank?.title || 'Iskra Sylabiczna'}`.toUpperCase();
  }
  const progressFill = document.getElementById('hud-evo-progress-fill');
  if (progressFill) {
    progressFill.style.width = `${stageInfo.progressPct}%`;
  }

  hud4DController.updatePhoneticProgress(pf);
  renderAdaptiveQuickChips(null, evo);

  if (changed && notifyAndSign && sovereignSignatureChain?.recordSignedChange) {
    sovereignSignatureChain.recordSignedChange(
      'menu_evolution',
      `Ewolucja interfejsu HUD 4D do stadium ${stage.toUpperCase()} (${evo.rank?.title || ''})`,
      { stage, phoneticPoints: pf, rankTitle: evo.rank?.title }
    ).catch(() => {});
  }
}

function initRecallCapsuleSystem(context) {
  if (!voiceEngine.subscribeActiveRecall) return;
  voiceEngine.subscribeActiveRecall((payload) => {
    if (!payload) return;
    renderRecallCapsule(payload, context);
  });
}

function closeRecallCapsule() {
  if (recallCapsuleAutoHideTimer) {
    clearTimeout(recallCapsuleAutoHideTimer);
    recallCapsuleAutoHideTimer = null;
  }
  if (recallCapsuleEl) {
    recallCapsuleEl.remove();
    recallCapsuleEl = null;
  }
}

function renderRecallCapsule(payload, context) {
  if (typeof document === 'undefined' || !document.body) return;
  closeRecallCapsule();

  recallCapsuleEl = document.createElement('section');
  recallCapsuleEl.id = 'ekotone-recall-capsule';
  recallCapsuleEl.className = 'recall-capsule';
  recallCapsuleEl.setAttribute('data-cyber-theme', activeCyberTheme);
  recallCapsuleEl.setAttribute('aria-label', 'Kapsuła Wspomnienia Zmian Ekotone');

  const concepts = Array.isArray(payload.newConcepts) && payload.newConcepts.length > 0
    ? payload.newConcepts
    : (payload.concepts || []).slice(0, 4);

  const pfDeltaStr = payload.pfDelta > 0 ? `+${payload.pfDelta} PF` : 'Bez delty PF';
  const pitchDeltaStr = Number(payload.pitchDelta || 0) >= 0
    ? `+${Number(payload.pitchDelta || 0).toFixed(2)}x`
    : `${Number(payload.pitchDelta || 0).toFixed(2)}x`;
  const sigShort = payload.signatureHash
    ? `${String(payload.signatureHash).slice(0, 12)}...`
    : (sovereignSignatureChain.getSnapshot().headBlock?.signature || '').slice(0, 12) + '...';

  recallCapsuleEl.innerHTML = `
    <header class="recall-drag-bar" id="recall-drag-handle">
      <div class="recall-kicker font-mono">✨ AKTYWNE WSPOMNIENIE ZMIAN · 3D HALO</div>
      <div class="recall-head-actions">
        <span class="recall-sig-tag font-mono" title="Ciągły podpis kryptograficzny wspomnienia">🛡️ ${escapeHtml(sigShort)}</span>
        <button type="button" class="recall-close-btn font-mono" id="btn-recall-close" title="Zamknij kapsułę">✕</button>
      </div>
    </header>
    <div class="recall-body">
      <p class="recall-narrative">${escapeHtml(payload.spokenText || 'Zsynchronizowano stan świadomości i ewolucji głosu Ekotone.')}</p>
      <div class="recall-deltas font-mono tabular-nums">
        <div class="recall-delta-cell">
          <span class="lbl">PUNKTY FONETYCZNE</span>
          <strong class="val">${payload.previousPf ?? 0} → ${payload.currentPf ?? 0} PF <em>(${escapeHtml(pfDeltaStr)})</em></strong>
        </div>
        <div class="recall-delta-cell">
          <span class="lbl">RANGA &amp; INTONACJA</span>
          <strong class="val">${escapeHtml(payload.currentRankTitle || 'Iskra')} · Pitch ${escapeHtml(pitchDeltaStr)}</strong>
        </div>
      </div>
      ${concepts.length > 0 ? `
        <div class="recall-concepts">
          <span class="recall-concepts-lbl font-mono">PRZYSWOJONE POJĘCIA:</span>
          <div class="recall-concepts-list">
            ${concepts.slice(0, 5).map(c => `<span class="recall-concept-chip font-mono">${escapeHtml(c)}</span>`).join('')}
          </div>
        </div>
      ` : ''}
      <div class="recall-actions">
        <button type="button" class="recall-action-btn accent font-mono whitespace-nowrap shrink-0" id="btn-recall-replay-voice">🔊 Powiedz ponownie</button>
        <button type="button" class="recall-action-btn font-mono whitespace-nowrap shrink-0" id="btn-recall-trigger-3d">✨ Wyraz 3D</button>
        <button type="button" class="recall-action-btn font-mono whitespace-nowrap shrink-0" id="btn-recall-open-journal">🧬 Dziennik</button>
      </div>
    </div>
  `;

  document.body.appendChild(recallCapsuleEl);

  const dragBar = recallCapsuleEl.querySelector('#recall-drag-handle');
  if (dragBar) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;
    dragBar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      const rect = recallCapsuleEl.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      recallCapsuleEl.style.right = 'auto';
      recallCapsuleEl.style.bottom = 'auto';
      recallCapsuleEl.style.left = `${origLeft}px`;
      recallCapsuleEl.style.top = `${origTop}px`;
      try { dragBar.setPointerCapture(e.pointerId); } catch {}
    });
    dragBar.addEventListener('pointermove', (e) => {
      if (!dragging || !recallCapsuleEl) return;
      const nx = Math.max(8, Math.min(window.innerWidth - recallCapsuleEl.offsetWidth - 8, origLeft + (e.clientX - startX)));
      const ny = Math.max(8, Math.min(window.innerHeight - recallCapsuleEl.offsetHeight - 8, origTop + (e.clientY - startY)));
      recallCapsuleEl.style.left = `${nx}px`;
      recallCapsuleEl.style.top = `${ny}px`;
    });
    dragBar.addEventListener('pointerup', () => { dragging = false; });
  }

  recallCapsuleEl.querySelector('#btn-recall-close')?.addEventListener('click', closeRecallCapsule);
  recallCapsuleEl.querySelector('#btn-recall-replay-voice')?.addEventListener('click', () => {
    if (payload.spokenText) voiceEngine.speak(payload.spokenText);
  });
  recallCapsuleEl.querySelector('#btn-recall-trigger-3d')?.addEventListener('click', () => {
    if (context?.blobCreature?.triggerRecallExpression) {
      context.blobCreature.triggerRecallExpression(6.2, 1.35);
    }
    if (voiceEngine.triggerActiveChangeExpression) {
      voiceEngine.triggerActiveChangeExpression({ source: 'capsule_3d', speak: false, force3D: true });
    }
  });
  recallCapsuleEl.querySelector('#btn-recall-open-journal')?.addEventListener('click', () => {
    switchHudTab('evolution');
  });

  recallCapsuleAutoHideTimer = setTimeout(() => {
    closeRecallCapsule();
  }, 18000);
}

export function disposePersistentTerminalHUD() {
  if (confidenceTickerId) {
    clearInterval(confidenceTickerId);
    confidenceTickerId = null;
  }
  if (recallCapsuleAutoHideTimer) {
    clearTimeout(recallCapsuleAutoHideTimer);
    recallCapsuleAutoHideTimer = null;
  }
  closeRecallCapsule();
  if (consciousnessModalEl) {
    consciousnessModalEl.remove();
    consciousnessModalEl = null;
  }
  if (evolutionModalEl) {
    evolutionModalEl.remove();
    evolutionModalEl = null;
  }
  if (hudContainer) {
    hudContainer.remove();
    hudContainer = null;
  }
  document.getElementById('ekotone-hud-strip-particles')?.remove?.();
  document.getElementById('ekotone-hud-field-particles')?.remove?.();
}

