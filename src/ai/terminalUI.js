// @ts-nocheck -- TODO: migrate to strict checkJs
// Interfejs Okna Terminala CLI, Czatu AI i Skarbca PIN Wlasciciela
import { voiceEngine } from './voiceEngine.js';
import { ownerEnclave } from '../security/ownerEnclave.js';
import { CREATURE_BREEDS, applyBreed } from '../shop/creatureBreeds.js';
import { warehouseEngine } from '../shop/warehouseEngine.js';
import { PRODUCTS } from '../shop/products.js';
import { biometricEnclave } from '../security/biometricEnclave.js';
import { secureVaultRepository } from '../security/secureVaultRepository.js';
import { publicReleasePolicy } from '../config/publicReleasePolicy.js';

let terminalOverlay = null;
let currentTab = 'terminal'; // 'terminal' | 'chat' | 'security'
let blobCreatureRef = null;
let furSystemRef = null;
let onNotificationCallback = null;
let commandHistory = [];
let historyIndex = -1;

const CHAT_BRAIN_KNOWLEDGE = [
  {
    triggers: ['kim jesteś', 'kim jestes', 'co potrafisz', 'who are you', 'twoja rola'],
    response: 'Jestem Mochi-Puff – Twoim autonomicznym, cyfrowym bytem 3D! Posiadam żywe futerko z fizyką cząstek, potrafię wykonywać salta, rozmawiać głosem, zarządzać Twoimi magazynami i strzec Twojego skarbca.'
  },
  {
    triggers: ['zrób salto', 'zrob salto', 'skacz', 'flip', 'salto'],
    response: 'Jasne! Patrz na to kosmiczne salto!',
    action: 'salto'
  },
  {
    triggers: ['magazyn', 'stany', 'ile sztuk', 'towar', 'sklep'],
    response: 'Twoje magazyny są aktywne i zsynchronizowane. Wpisz komendę "stock" w terminalu lub przejdź do wtyczki sklepu, aby zobaczyć stany na żywo!'
  },
  {
    triggers: ['bezpieczeństwo', 'pin', 'hasło', 'właściciel', 'wlasciciel', 'zabezpieczenie'],
    response: 'Skarbiec Sovereign Enclave chroni Twoje zasoby kluczem SHA-256 z soleniem. Tylko Ty, jako zweryfikowany właściciel z PINem, masz pełną kontrolę.'
  },
  {
    triggers: ['futerko', 'kolor', 'rasa', 'zmień wygląd', 'zmien wyglad', 'koton'],
    response: 'Wybierz jedną z moich 6 ras w hubie kotonów! Mogę być Sakura Mochi, Cyber-Neonem, Voidem z próżni lub Złotą Plazmą!'
  }
];

export function initTerminalUI({ blobCreature, furSystem, onNotification }) {
  blobCreatureRef = blobCreature;
  furSystemRef = furSystem;
  onNotificationCallback = onNotification;

  createFloatingTerminalButton();
  createTerminalDom();

  const syncTerminalGate = () => {
    const unlocked = publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge');
    const floatBtn = document.getElementById('floating-terminal-btn');
    if (floatBtn) {
      floatBtn.style.display = unlocked ? '' : 'none';
    }
    if (!unlocked && isTerminalOpen()) {
      closeTerminal();
    }
  };
  syncTerminalGate();
  publicReleasePolicy.subscribe(syncTerminalGate);

  // Skrot klawiszowy: tylda ~ lub Shift+T otwiera terminal (tylko gdy moduł odblokowany)
  window.addEventListener('keydown', (e) => {
    if ((e.key === '`' || e.key === '~' || (e.shiftKey && e.key === 'T')) && !isInputFocused()) {
      if (!publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge')) return;
      e.preventDefault();
      toggleTerminal();
    }
  });

  ownerEnclave.subscribe(() => {
    updateVaultStatusUI();
    if (isTerminalOpen() && currentTab === 'security') {
      renderSecurityTab();
    }
  });
}

function isInputFocused() {
  const active = document.activeElement;
  return active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
}

function notify(text) {
  if (onNotificationCallback) onNotificationCallback(text);
}

function createFloatingTerminalButton() {
  if (document.getElementById('floating-terminal-btn')) return;

  const btn = document.createElement('button');
  btn.id = 'floating-terminal-btn';
  btn.className = 'floating-terminal-trigger';
  btn.setAttribute('title', 'Otwórz Terminal CLI & Czat AI (Skrót: ~)');
  btn.innerHTML = `
    <span class="term-btn-icon">💻</span>
    <span class="term-btn-label">Terminal & Czat</span>
    <span class="vault-status-dot ${ownerEnclave.isEnclaveLocked() ? 'locked' : 'unlocked'}" id="vault-pill-dot" title="${ownerEnclave.isEnclaveLocked() ? 'Skarbiec PIN: Zablokowany' : 'Właściciel: Uwierzytelniony'}"></span>
  `;

  btn.addEventListener('click', () => {
    toggleTerminal();
  });

  document.body.appendChild(btn);
}

function updateVaultStatusUI() {
  const dot = document.getElementById('vault-pill-dot');
  if (dot) {
    const isLocked = ownerEnclave.isEnclaveLocked();
    dot.className = `vault-status-dot ${isLocked ? 'locked' : 'unlocked'}`;
    dot.title = isLocked ? 'Skarbiec PIN: Zablokowany' : 'Właściciel: Uwierzytelniony';
  }

  const badge = document.getElementById('term-vault-badge');
  if (badge) {
    const isLocked = ownerEnclave.isEnclaveLocked();
    badge.className = `term-vault-pill ${isLocked ? 'locked' : 'unlocked'}`;
    badge.textContent = isLocked ? '🔒 SKARBIEC ZABLOKOWANY' : '🔓 WŁAŚCICIEL ZALOGOWANY';
  }
}

function createTerminalDom() {
  if (terminalOverlay) return;

  terminalOverlay = document.createElement('div');
  terminalOverlay.id = 'mochi-terminal-overlay';
  terminalOverlay.className = 'term-overlay term-hidden';

  terminalOverlay.innerHTML = `
    <div class="term-backdrop" id="term-backdrop"></div>
    <div class="term-window" id="term-window">
      <!-- Pasek tytulu okna terminala -->
      <div class="term-header">
        <div class="term-traffic-lights">
          <span class="traffic-light light-red" id="term-close-light" title="Zamknij (Esc)"></span>
          <span class="traffic-light light-yellow" id="term-min-light" title="Zminimalizuj"></span>
          <span class="traffic-light light-green" id="term-max-light" title="Powiększ"></span>
        </div>

        <div class="term-title-row">
          <span class="term-title-host">mochi@sovereign-enclave:~</span>
          <span class="term-vault-pill ${ownerEnclave.isEnclaveLocked() ? 'locked' : 'unlocked'}" id="term-vault-badge">
            ${ownerEnclave.isEnclaveLocked() ? '🔒 SKARBIEC ZABLOKOWANY' : '🔓 WŁAŚCICIEL ZALOGOWANY'}
          </span>
        </div>

        <div class="term-header-tabs">
          <button class="term-tab-btn active" data-tab="terminal">💻 Terminal CLI</button>
          <button class="term-tab-btn" data-tab="chat">💬 Czat ze Stworkiem</button>
          <button class="term-tab-btn" data-tab="security">🛡️ Skarbiec PIN</button>
        </div>
      </div>

      <!-- Obszar zawartosci -->
      <div class="term-body" id="term-body-area">
        <!-- Renderowane dynamicznie -->
      </div>
    </div>
  `;

  document.body.appendChild(terminalOverlay);

  // Zdarzenia
  document.getElementById('term-backdrop').addEventListener('click', closeTerminal);
  document.getElementById('term-close-light').addEventListener('click', closeTerminal);
  document.getElementById('term-min-light').addEventListener('click', closeTerminal);
  document.getElementById('term-max-light').addEventListener('click', () => {
    document.getElementById('term-window').classList.toggle('term-fullscreen');
  });

  terminalOverlay.querySelectorAll('.term-tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tab = e.currentTarget.getAttribute('data-tab');
      switchTerminalTab(tab);
    });
  });

  renderTerminalTab();
}

export function openTerminal(tab = 'terminal') {
  if (!publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge')) {
    notify('Terminal & Czat AI jest zablokowany w Edycji Publicznej GitHub.');
    return;
  }
  if (!terminalOverlay) createTerminalDom();
  terminalOverlay.classList.remove('term-hidden');
  terminalOverlay.classList.add('term-visible');
  switchTerminalTab(tab);

  // Skup uwage na input
  setTimeout(() => {
    const input = document.getElementById('term-cmd-input') || document.getElementById('chat-msg-input');
    if (input) input.focus();
  }, 100);
}

export function closeTerminal() {
  if (terminalOverlay) {
    terminalOverlay.classList.remove('term-visible');
    terminalOverlay.classList.add('term-hidden');
  }
}

export function toggleTerminal() {
  if (isTerminalOpen()) {
    closeTerminal();
  } else {
    openTerminal();
  }
}

export function isTerminalOpen() {
  return terminalOverlay && terminalOverlay.classList.contains('term-visible');
}

function switchTerminalTab(tab) {
  currentTab = tab;
  terminalOverlay.querySelectorAll('.term-tab-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tab);
  });

  const bodyArea = document.getElementById('term-body-area');
  if (!bodyArea) return;

  if (tab === 'terminal') {
    renderTerminalTab();
  } else if (tab === 'chat') {
    renderChatTab();
  } else if (tab === 'security') {
    renderSecurityTab();
  }
}

// -------------------------------------------------------------
// 1. ZAKLADKA: TERMINAL CLI
// -------------------------------------------------------------
function renderTerminalTab() {
  const bodyArea = document.getElementById('term-body-area');
  if (!bodyArea) return;

  bodyArea.innerHTML = `
    <div class="terminal-cli-container">
      <div class="terminal-log-stream" id="term-log-stream">
        <div class="term-welcome-msg">
          <pre class="term-ascii-logo">
  __  __            _     _       ____         __  __ 
 |  \\/  | ___   ___| |__ (_)     |  _ \\ _   _ / _|/ _|
 | |\\/| |/ _ \\ / __| '_ \\| |_____| |_) | | | | |_| |_ 
 | |  | | (_) | (__| | | | |_____|  __/| |_| |  _|  _|
 |_|  |_|\\___/ \\___|_| |_|_|     |_|    \\__,_|_| |_|  
          </pre>
          <div class="term-intro-text">
            <span>Cyfrowy Byt v2.6 · Sovereign Node · Status: ONLINE</span><br/>
            <span>Wpisz <strong>help</strong>, aby wyświetlić listę dostępnych poleceń CLI.</span><br/>
            <span>Wpisz <strong>speak [tekst]</strong>, aby stworzenie wypowiedziało kwestię na głos.</span>
          </div>
        </div>
      </div>

      <div class="terminal-input-row">
        <span class="term-prompt-prefix">mochi@universe:~$</span>
        <input type="text" id="term-cmd-input" class="term-cmd-input" autocomplete="off" spellcheck="false" placeholder="Wpisz polecenie (np. help, salto, stock, breed)..." />
        <button class="term-run-btn" id="term-run-btn">Wykonaj ↵</button>
      </div>
    </div>
  `;

  const input = document.getElementById('term-cmd-input');
  const runBtn = document.getElementById('term-run-btn');

  const executeCurrentInput = () => {
    const cmd = input.value.trim();
    if (!cmd) return;
    commandHistory.push(cmd);
    historyIndex = commandHistory.length;
    input.value = '';
    executeCommand(cmd);
  };

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      executeCurrentInput();
    } else if (e.key === 'ArrowUp') {
      if (historyIndex > 0) {
        historyIndex--;
        input.value = commandHistory[historyIndex] || '';
      }
    } else if (e.key === 'ArrowDown') {
      if (historyIndex < commandHistory.length - 1) {
        historyIndex++;
        input.value = commandHistory[historyIndex] || '';
      } else {
        historyIndex = commandHistory.length;
        input.value = '';
      }
    }
  });

  runBtn.addEventListener('click', executeCurrentInput);
}

function appendTerminalLog(html, type = 'output') {
  const stream = document.getElementById('term-log-stream');
  if (!stream) return;

  const line = document.createElement('div');
  line.className = `term-line line-${type}`;
  line.innerHTML = html;
  stream.appendChild(line);
  stream.scrollTop = stream.scrollHeight;
}

function executeCommand(rawCmd) {
  appendTerminalLog(`<span class="term-prompt-echo">mochi@universe:~$</span> ${escapeHtml(rawCmd)}`, 'input');

  const parts = rawCmd.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  switch (cmd) {
    case 'help': {
      appendTerminalLog(`
<strong>DOSTĘPNE POLECENIA SYSTEMOWE:</strong>
  • <strong>speak &lt;tekst&gt;</strong>      - Stworzenie wypowiada tekst głosem i animuje usta
  • <strong>salto [typ]</strong>          - Wykonaj akrobację (frontflip, backflip, corkscrew, starDance)
  • <strong>stock</strong> / <strong>wh</strong>           - Wyświetl stan wszystkich 3 magazynów na żywo
  • <strong>breed [nazwa]</strong>        - Zmień rasę (sakura, cyber, void, gold, matcha, aurora)
  • <strong>equip &lt;przedmiot&gt;</strong>     - Załóż akcesorium 3D (crown, amulet, visor, wings)
  • <strong>unequip &lt;przedmiot&gt;</strong>   - Zdejmij akcesorium 3D
  • <strong>purr [on|off]</strong>        - Włącz/wyłącz proceduralne kocie mruczenie Web Audio
  • <strong>voice [on|off]</strong>       - Włącz/wyłącz syntezę głosu
  • <strong>bio auth</strong>            - Autoryzuj dostęp biometrią (WebAuthn / Passkey)
  • <strong>bio register</strong>        - Zarejestruj klucz biometryczny urządzenia
  • <strong>pin status</strong>          - Pokaż status zabezpieczenia skarbca właściciela
  • <strong>pin lock</strong>            - Zarygluj skarbiec (wymagany kod PIN do odblokowania)
  • <strong>pin unlock &lt;kod&gt;</strong>     - Odblokuj skarbiec kodem PIN
  • <strong>status</strong>               - Pokaż telemetrię bio-mechaniczną bytu
  • <strong>clear</strong>                - Wyczyść ekran terminala
      `, 'info');
      break;
    }

    case 'speak': {
      const text = args.join(' ');
      if (!text) {
        appendTerminalLog('Użycie: speak &lt;tekst do wypowiedzenia&gt;', 'error');
        return;
      }
      appendTerminalLog(`[Głos]: Mówię: "${escapeHtml(text)}"`, 'success');
      voiceEngine.speak(text);
      notify(`Głos: ${text}`);
      break;
    }

    case 'salto': {
      const type = args[0] || 'frontflip';
      if (blobCreatureRef && blobCreatureRef.triggerSalto) {
        blobCreatureRef.triggerSalto(type, null, () => {
          voiceEngine.playCosmicChime(1.2);
        });
        appendTerminalLog(`Wykonano akrobację: <strong>${type}</strong>!`, 'success');
        voiceEngine.speak('Hopsa! Ale kosmiczny obrót!');
      } else {
        appendTerminalLog('Brak aktywnego obiektu fizyki akrobacji.', 'error');
      }
      break;
    }

    case 'stock':
    case 'wh': {
      const centralTotal = PRODUCTS.reduce((acc, p) => acc + warehouseEngine.getStock(p.sku, 'WH-CENTRAL'), 0);
      const expressTotal = PRODUCTS.reduce((acc, p) => acc + warehouseEngine.getStock(p.sku, 'WH-EXPRESS'), 0);
      const digitalTotal = PRODUCTS.reduce((acc, p) => acc + warehouseEngine.getStock(p.sku, 'WH-DIGITAL'), 0);

      let tableHtml = `
<strong>STAN MAGAZYNÓW (LIVE INVENTORY):</strong>
--------------------------------------------------------------------------------
SKU                PRODUKT                  WH-CENTRAL  WH-EXPRESS  WH-DIGITAL
--------------------------------------------------------------------------------
`;
      PRODUCTS.forEach(p => {
        const c = String(warehouseEngine.getStock(p.sku, 'WH-CENTRAL')).padEnd(10);
        const e = String(warehouseEngine.getStock(p.sku, 'WH-EXPRESS')).padEnd(10);
        const d = String(warehouseEngine.getStock(p.sku, 'WH-DIGITAL')).padEnd(10);
        const name = (p.name.length > 22 ? p.name.slice(0, 20) + '..' : p.name).padEnd(25);
        tableHtml += `${p.sku.padEnd(19)}${name}${c}${e}${d}\n`;
      });
      tableHtml += `--------------------------------------------------------------------------------
SUMA SZTUK:                                  ${String(centralTotal).padEnd(10)}${String(expressTotal).padEnd(10)}${String(digitalTotal).padEnd(10)}`;

      appendTerminalLog(`<pre class="font-mono text-xs">${tableHtml}</pre>`, 'info');
      break;
    }

    case 'breed': {
      const breedArg = args[0] ? args[0].toLowerCase() : null;
      if (!breedArg) {
        appendTerminalLog(`Dostępne rasy: ${CREATURE_BREEDS.map(b => `<strong>${b.id}</strong>`).join(', ')}`, 'info');
        return;
      }
      const match = CREATURE_BREEDS.find(b => b.id.includes(breedArg));
      if (match) {
        applyBreed(match.id, {
          creature: blobCreatureRef,
          furSystem: furSystemRef,
          voiceEngine,
          onNotification: notify
        });
        appendTerminalLog(`Pomyślnie przetransformowano stworzenie w rasę: <strong>${match.name}</strong>!`, 'success');
      } else {
        appendTerminalLog(`Nieznana rasa: "${breedArg}". Wpisz "breed" bez parametrów.`, 'error');
      }
      break;
    }

    case 'equip': {
      const item = args[0] ? args[0].toLowerCase() : '';
      const map = {
        crown: 'plasma_crown',
        amulet: 'star_amulet',
        visor: 'cyber_visor',
        wings: 'void_wings'
      };
      const itemId = map[item] || item;
      if (blobCreatureRef && blobCreatureRef.equipAccessory) {
        const ok = blobCreatureRef.equipAccessory(itemId);
        if (ok) {
          appendTerminalLog(`Założono akcesorium 3D: <strong>${itemId}</strong>`, 'success');
          voiceEngine.playCosmicChime(1.5);
          voiceEngine.speak('Wyglądam wspaniale z tym akcesorium!');
        } else {
          appendTerminalLog(`Nie znaleziono akcesorium: ${item}. Dostępne: crown, amulet, visor, wings.`, 'error');
        }
      }
      break;
    }

    case 'unequip': {
      const item = args[0] ? args[0].toLowerCase() : '';
      const map = {
        crown: 'plasma_crown',
        amulet: 'star_amulet',
        visor: 'cyber_visor',
        wings: 'void_wings'
      };
      const itemId = map[item] || item;
      if (blobCreatureRef && blobCreatureRef.unequipAccessory) {
        blobCreatureRef.unequipAccessory(itemId);
        appendTerminalLog(`Zdjęto akcesorium: <strong>${itemId}</strong>`, 'info');
      }
      break;
    }

    case 'purr': {
      const state = args[0] ? args[0].toLowerCase() : 'toggle';
      if (state === 'on') {
        voiceEngine.startPurr();
        appendTerminalLog('Włączono ciągłe bio-mruczenie Web Audio API.', 'success');
      } else if (state === 'off') {
        voiceEngine.stopPurr();
        appendTerminalLog('Wyłączono mruczenie.', 'info');
      } else {
        appendTerminalLog('Użycie: purr on | purr off', 'info');
      }
      break;
    }

    case 'voice': {
      const state = args[0] ? args[0].toLowerCase() : 'toggle';
      voiceEngine.speechEnabled = state === 'on';
      appendTerminalLog(`Synteza mowy jest teraz: <strong>${voiceEngine.speechEnabled ? 'WŁĄCZONA' : 'WYŁĄCZONA'}</strong>`, 'info');
      break;
    }

    case 'pin': {
      const sub = args[0] ? args[0].toLowerCase() : 'status';
      if (sub === 'status') {
        const isLocked = ownerEnclave.isEnclaveLocked();
        appendTerminalLog(`Status Skarbca: <strong>${isLocked ? 'ZARYGLOWANY 🔒' : 'ODBLOKOWANY 🔓'}</strong>. Właściciel: ${ownerEnclave.ownerProfile.name}`, isLocked ? 'warning' : 'success');
      } else if (sub === 'lock') {
        ownerEnclave.lock();
        appendTerminalLog('Skarbiec został pomyślnie zaryglowany.', 'info');
      } else if (sub === 'unlock') {
        const pinCode = args[1];
        if (!pinCode) {
          appendTerminalLog('Użycie: pin unlock &lt;kod_pin&gt;', 'error');
          return;
        }
        ownerEnclave.verifyAndUnlock(pinCode).then(res => {
          if (res.success) {
            appendTerminalLog('Uwierzytelnienie udane! Witaj, Właścicielu.', 'success');
            voiceEngine.speak('Witaj, Właścicielu! Skarbiec odblokowany.');
          } else {
            appendTerminalLog(`Błąd autoryzacji: ${res.reason}`, 'error');
          }
        });
      }
      break;
    }

    case 'bio': {
      const sub = args[0] ? args[0].toLowerCase() : 'auth';
      if (sub === 'register') {
        appendTerminalLog('Inicjalizacja rejestracji klucza biometrycznego WebAuthn...', 'info');
        biometricEnclave.registerBiometricKey().then(res => {
          if (res.success) {
            appendTerminalLog('Zarejestrowano klucz biometryczny (WebAuthn / Passkey)!', 'success');
            voiceEngine.speak('Klucz biometryczny zarejestrowany.');
          } else {
            appendTerminalLog(`Błąd rejestracji biometrii: ${res.reason}`, 'error');
          }
        });
      } else {
        appendTerminalLog('Oczekiwanie na skan biometryczny urządzenia...', 'info');
        biometricEnclave.verifyBiometricKey().then(res => {
          if (res.success) {
            appendTerminalLog('Autoryzacja biometryczna udana! Skarbiec odblokowany.', 'success');
            voiceEngine.speak('Witaj, Właścicielu! Klucz biometryczny zweryfikowany.');
          } else {
            appendTerminalLog(`Błąd weryfikacji biometrycznej: ${res.reason}`, 'error');
          }
        });
      }
      break;
    }

    case 'status': {
      appendTerminalLog(`
<strong>TELEMETRIA SYSTEMOWA CYFROWEGO BYTU:</strong>
  • Stan bytu: AUTONOMOUS LIVING ENTITY
  • Enklawa Właściciela: ${ownerEnclave.isEnclaveLocked() ? 'LOCKED (PROTECTED)' : 'UNLOCKED (ROOT ACCESS)'}
  • Mowa & TTS: ${voiceEngine.speechEnabled ? 'ACTIVE (Web Speech)' : 'MUTED'}
  • Silnik Audio: ${voiceEngine.audioCtx ? voiceEngine.audioCtx.state : 'OFFLINE'}
  • Salto & Akrobacje: GOTOWE (360° Verlet Inertia)
  • Magazyny: 3 węzły online (WH-CENTRAL, WH-EXPRESS, WH-DIGITAL)
      `, 'info');
      break;
    }

    case 'clear': {
      const stream = document.getElementById('term-log-stream');
      if (stream) stream.innerHTML = '';
      break;
    }

    default: {
      appendTerminalLog(`Nieznane polecenie: "${escapeHtml(rawCmd)}". Wpisz <strong>help</strong>, aby zobaczyć listę.`, 'error');
      break;
    }
  }
}

// -------------------------------------------------------------
// 2. ZAKLADKA: CZAT ZE STWORKIEM
// -------------------------------------------------------------
function renderChatTab() {
  const bodyArea = document.getElementById('term-body-area');
  if (!bodyArea) return;

  bodyArea.innerHTML = `
    <div class="chat-tab-container">
      <div class="chat-messages-stream" id="chat-messages-stream">
        <div class="chat-msg msg-creature">
          <div class="chat-avatar">✨</div>
          <div class="chat-bubble">
            <span class="chat-sender-name">Mochi-Puff:</span>
            <p>Cześć! Jestem Twoim cyfrowym bytem w tej przestrzeni. Porozmawiaj ze mną, zapytaj o magazyny, powiedz żebym zrobił salto, albo użyj mikrofonu!</p>
          </div>
        </div>
      </div>

      <div class="chat-input-bar">
        <button class="chat-mic-btn" id="chat-mic-btn" title="Mów do stworka (Mikrofon)">🎙️</button>
        <input type="text" id="chat-msg-input" placeholder="Napisz coś do Mochi-Puffa..." autocomplete="off" />
        <button class="chat-send-btn" id="chat-send-btn">Wyślij ↵</button>
      </div>
    </div>
  `;

  const input = document.getElementById('chat-msg-input');
  const sendBtn = document.getElementById('chat-send-btn');
  const micBtn = document.getElementById('chat-mic-btn');

  const sendMessage = () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    handleUserChatMessage(text);
  };

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendMessage();
  });
  sendBtn.addEventListener('click', sendMessage);

  // Obsluga STT mikrofonu
  let isListening = false;
  micBtn.addEventListener('click', () => {
    if (isListening) return;
    const recognizer = voiceEngine.createSpeechRecognition({
      onResult: (spokenText) => {
        micBtn.classList.remove('mic-active');
        isListening = false;
        input.value = spokenText;
        sendMessage();
      },
      onError: (err) => {
        micBtn.classList.remove('mic-active');
        isListening = false;
        notify('Błąd mikrofonu lub brak uprawnień.');
      }
    });

    if (recognizer) {
      isListening = true;
      micBtn.classList.add('mic-active');
      notify('🎙️ Słucham... Powiedz coś!');
      recognizer.start();
    } else {
      notify('Rozpoznawanie mowy nie jest wspierane w tej przeglądarce.');
    }
  });
}

function handleUserChatMessage(userText) {
  appendChatMessage(userText, 'user');

  // Dopasuj odpowiedz stworzenia
  const lower = userText.toLowerCase();
  let matched = CHAT_BRAIN_KNOWLEDGE.find(k => k.triggers.some(t => lower.includes(t)));

  let replyText = '';
  if (matched) {
    replyText = matched.response;
    if (matched.action === 'salto' && blobCreatureRef && blobCreatureRef.triggerSalto) {
      blobCreatureRef.triggerSalto('corkscrew', null, () => {
        voiceEngine.playCosmicChime(1.3);
      });
    }
  } else {
    // Generatywna odpowiedz z charakterem bytu
    const genericReplies = [
      `Fascynujące! Zgadzam się z Tobą. W tej przestrzeni multiwersum wszystko nabiera nowego sensu.`,
      `Rozumiem Cię doskonale! Czuję, jak moje futerko wchłania kosmiczną energię, gdy ze mną rozmawiasz.`,
      `Prawda! Jako Twój cyfrowy byt zawsze pilnuję Twoich zasobów i skarbca.`,
      `To brzmi jak świetny pomysł! Chcesz, żebym zrobił salto, czy sprawdził stany w magazynach?`
    ];
    replyText = genericReplies[Math.floor(Math.random() * genericReplies.length)];
  }

  // Wypowiedz kwestie i pokaz w dymku
  setTimeout(() => {
    appendChatMessage(replyText, 'creature');
    voiceEngine.speak(replyText);
  }, 350);
}

function appendChatMessage(text, sender = 'user') {
  const stream = document.getElementById('chat-messages-stream');
  if (!stream) return;

  const msgDiv = document.createElement('div');
  msgDiv.className = `chat-msg msg-${sender}`;
  msgDiv.innerHTML = `
    <div class="chat-avatar">${sender === 'user' ? '👤' : '✨'}</div>
    <div class="chat-bubble">
      <span class="chat-sender-name">${sender === 'user' ? 'Ty (Właściciel):' : 'Mochi-Puff:'}</span>
      <p>${escapeHtml(text)}</p>
    </div>
  `;
  stream.appendChild(msgDiv);
  stream.scrollTop = stream.scrollHeight;
}

// -------------------------------------------------------------
// 3. ZAKLADKA: SKARBIEC PIN & BEZPIECZEŃSTWO
// -------------------------------------------------------------
function renderSecurityTab() {
  const bodyArea = document.getElementById('term-body-area');
  if (!bodyArea) return;

  const isLocked = ownerEnclave.isEnclaveLocked();
  const rateLimit = ownerEnclave.isRateLimited();

  bodyArea.innerHTML = `
    <div class="security-vault-container">
      <div class="vault-hero-card ${isLocked ? 'vault-locked' : 'vault-unlocked'}">
        <div class="vault-hero-icon">${isLocked ? '🔒' : '🔓'}</div>
        <div class="vault-hero-details">
          <h3>${isLocked ? 'Skarbiec Właściciela Zaryglowany' : 'Skarbiec Odblokowany (Dostęp ROOT)'}</h3>
          <p>${isLocked ? 'Wszystkie krytyczne operacje (edycja magazynów, konfiguracja webhooków) wymagają weryfikacji kodem PIN.' : 'Jesteś w pełni uwierzytelniony jako Właściciel. Masz pełną kontrolę nad systemem.'}</p>
        </div>
        <button class="btn-vault-toggle" id="btn-vault-lock-toggle">
          ${isLocked ? 'Odblokuj Skarbiec' : 'Zarygluj Skarbiec 🔒'}
        </button>
      </div>

      ${isLocked ? `
        <!-- Formularz odblokowania Biometrycznego i PIN -->
        <div class="pin-entry-card">
          <h4>Uwierzytelnienie Właściciela</h4>
          <p class="pin-desc">Klucz Biometryczny WebAuthn (Touch ID / Face ID / Passkey) lub solony kod PIN SHA-256.</p>
          
          <div class="bio-terminal-actions">
            <button class="btn-primary bio-term-btn" id="btn-term-biometric-auth">
              👆 Uwierzytelnij Biometrycznie (WebAuthn)
            </button>
            <button class="btn-secondary bio-term-btn" id="btn-term-biometric-register">
              🔑 Zarejestruj Nowy Passkey
            </button>
          </div>

          <div class="bio-divider-term"><span>LUB KODEM PIN</span></div>

          ${rateLimit.limited ? `
            <div class="rate-limit-banner">
              ⚠️ Zbyt wiele błędnych prób! Skarbiec zablokowany na jeszcze <strong>${rateLimit.remainingSec}s</strong>.
            </div>
          ` : `
            <div class="pin-input-group">
              <input type="password" id="vault-pin-input" maxlength="8" placeholder="••••" />
              <button class="btn-primary" id="btn-submit-pin">Autoryzuj PIN ↵</button>
            </div>
            <div id="pin-error-msg" class="pin-error-msg"></div>
          `}
        </div>
      ` : `
        <!-- Panel zarzadzania PINem i uprawnieniami wlasciciela -->
        <div class="owner-controls-grid">
          <div class="owner-card">
            <h4>Klucz Enklawy Twórcy (Cyfrowy Podpis)</h4>
            <div class="owner-data-row">
              <span>Tożsamość:</span>
              <strong>${ownerEnclave.ownerProfile.name}</strong>
            </div>
            <div class="owner-data-row">
              <span>Podpis Cyfrowy:</span>
              <strong class="font-mono text-pink-400 text-[10.5px]">${ownerEnclave.ownerProfile.creatorSignature}</strong>
            </div>
            <div class="owner-data-row">
              <span>Tenant Usługi:</span>
              <strong class="font-mono text-slate-300">${ownerEnclave.ownerProfile.tenantId}</strong>
            </div>
            <div class="owner-data-row">
              <span>Algorytm:</span>
              <strong class="font-mono text-cyan-400">ECDSA + SHA-256 PBKDF2</strong>
            </div>
          </div>

          <div class="owner-card">
            <h4>Zmień Kod PIN Właściciela</h4>
            <div class="change-pin-form">
              <input type="password" id="current-pin-input" placeholder="Bieżący PIN..." />
              <input type="password" id="new-pin-input" placeholder="Nowy PIN (min. 4 cyfry)..." />
              <button class="btn-sm btn-primary" id="btn-save-new-pin">Zapisz Nowy PIN</button>
            </div>
            <div id="change-pin-msg" class="pin-status-msg"></div>
          </div>
        </div>
      `}

      <!-- Dziennik Audytu Bezpieczenstwa -->
      <div class="security-audit-card">
        <h4>Dziennik Zdarzeń Bezpieczeństwa (Audit Trail)</h4>
        <div class="audit-stream">
          ${ownerEnclave.auditLogs.slice(0, 6).map(log => `
            <div class="audit-item">
              <span class="audit-time">${new Date(log.timestamp).toLocaleTimeString()}</span>
              <span class="audit-action">${log.action}</span>
              <span class="audit-details">${log.details}</span>
              <span class="audit-badge ${log.status}">${log.status}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  // Obsluga odblokowania biometrycznego WebAuthn
  const bioAuthBtn = document.getElementById('btn-term-biometric-auth');
  const bioRegBtn = document.getElementById('btn-term-biometric-register');
  const errMsg = document.getElementById('pin-error-msg');

  if (bioAuthBtn) {
    bioAuthBtn.addEventListener('click', async () => {
      if (errMsg) errMsg.textContent = 'Oczekiwanie na skan biometryczny...';
      const res = await biometricEnclave.verifyBiometricKey();
      if (res.success) {
        notify('Klucz biometryczny zweryfikowany!');
        voiceEngine.speak('Klucz biometryczny zweryfikowany. Witaj, Właścicielu!');
        renderSecurityTab();
      } else {
        if (errMsg) errMsg.textContent = res.reason;
        notify(res.reason);
      }
    });
  }

  if (bioRegBtn) {
    bioRegBtn.addEventListener('click', async () => {
      if (errMsg) errMsg.textContent = 'Rejestracja nowego klucza biometrycznego Passkey...';
      const res = await biometricEnclave.registerBiometricKey();
      if (res.success) {
        notify('Zarejestrowano nowy klucz biometryczny!');
        voiceEngine.speak('Klucz biometryczny został pomyślnie zarejestrowany.');
        renderSecurityTab();
      } else {
        if (errMsg) errMsg.textContent = res.reason;
        notify(res.reason);
      }
    });
  }

  // Obsluga odblokowania PIN
  const submitPinBtn = document.getElementById('btn-submit-pin');
  const pinInput = document.getElementById('vault-pin-input');
  if (submitPinBtn && pinInput) {
    const handleAuth = async () => {
      const pin = pinInput.value;
      const res = await ownerEnclave.verifyAndUnlock(pin);
      if (res.success) {
        await secureVaultRepository.deriveKey(pin, ownerEnclave.salt || 'ekotone_salt');
        notify('Skarbiec pomyślnie odblokowany!');
        voiceEngine.speak('Autoryzacja udana. Witaj, Właścicielu!');
        renderSecurityTab();
      } else {
        if (errMsg) errMsg.textContent = res.reason;
        notify(res.reason);
      }
    };
    submitPinBtn.addEventListener('click', handleAuth);
    pinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleAuth();
    });
  }

  // Obsluga blokowania
  const lockToggleBtn = document.getElementById('btn-vault-lock-toggle');
  if (lockToggleBtn) {
    lockToggleBtn.addEventListener('click', () => {
      if (!isLocked) {
        ownerEnclave.lock();
        notify('Skarbiec zaryglowany.');
        renderSecurityTab();
      }
    });
  }

  // Obsluga zmiany PINu
  const savePinBtn = document.getElementById('btn-save-new-pin');
  if (savePinBtn) {
    savePinBtn.addEventListener('click', async () => {
      const cur = document.getElementById('current-pin-input')?.value;
      const next = document.getElementById('new-pin-input')?.value;
      const msgEl = document.getElementById('change-pin-msg');
      const res = await ownerEnclave.changePin(cur, next);
      if (res.success) {
        if (msgEl) {
          msgEl.className = 'pin-status-msg text-emerald-400';
          msgEl.textContent = 'Pomyślnie zaktualizowano kod PIN właściciela!';
        }
        notify('PIN właściciela został pomyślnie zmieniony.');
      } else {
        if (msgEl) {
          msgEl.className = 'pin-status-msg text-rose-400';
          msgEl.textContent = res.reason;
        }
      }
    });
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
