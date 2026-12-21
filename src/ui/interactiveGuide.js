// @ts-nocheck -- TODO: migrate to strict checkJs
// Interaktywna Polska Instrukcja Obsługi Ekotone, Hologramu 4D, Modelu AI i Niebieskiego Malucha
// Każdy krok zawiera żywy przycisk akcji, który od razu wywołuje funkcję w scenie 3D i wskazuje kontrolkę w menu.

let guideModalEl = null;
let guideHandlers = {};
let activeCategory = 'model';
let spotlightTimer = null;

export const GUIDE_SECTIONS = Object.freeze([
  {
    id: 'model',
    title: 'Model AI na Hologramie',
    intro: 'Podłącz darmowy model działający lokalnie w przeglądarce (zero instalacji) albo własny model z komputera (np. Microsoft Phi-4 w Ollama).',
    steps: [
      {
        id: 'open_ai_tab',
        title: '1. Otwórz zakładkę Model AI w Hologramie',
        desc: 'Przełącza dolny panel Hologramu 4D na sekcję wyboru modelu językowego i pokazuje pasek stanu połączenia.',
        actionLabel: 'Pokaż zakładkę AI',
        run: (h) => h.switchHoloTab?.('model', '#holo-tab-model')
      },
      {
        id: 'load_webgpu_ai',
        title: '2. Wypróbuj darmowy model w przeglądarce',
        desc: 'Uruchamia wbudowany model Qwen 2.5 lub Microsoft Phi-3.5 bezpośrednio na karcie graficznej (WebGPU) — bez kluczy API.',
        actionLabel: 'Załaduj Qwen 2.5',
        run: (h) => {
          h.switchHoloTab?.('model', '#holo-btn-ai-load');
          h.loadRecommendedBrowserModel?.();
        }
      },
      {
        id: 'detect_pc_ollama',
        title: '3. Podłącz własny model z komputera (Microsoft Phi-4)',
        desc: 'Skanuje lokalny port Ollamy (11434) lub LM Studio (1234) i automatycznie wyszukuje Twoje lokalne modele PC.',
        actionLabel: 'Wykryj modele PC',
        run: (h) => {
          h.switchHoloTab?.('model', '#holo-btn-ai-detect-pc');
          h.detectLocalPcModels?.();
        }
      },
      {
        id: 'test_ai_ping',
        title: '4. Szybki test głosu i myśli Ekotone',
        desc: 'Wysyła krótkie powitanie do podłączonego modelu lokalnego (albo lokalnego silnika PL) i rozświetla krawędzie hologramu 4D.',
        actionLabel: 'Przetestuj rozmowę',
        run: (h) => h.runQuickAiTest?.()
      }
    ]
  },
  {
    id: 'hologram',
    title: 'Hologram 4D i Nawigacja',
    intro: 'Wszystkie funkcje hologramu pogrupowano w 4 czytelne zakładki po polsku. Klawisz H całkowicie chowa menu, a klawisz O włącza soczewkę Jednego Oka.',
    steps: [
      {
        id: 'holo_optics',
        title: '1. Optyka 4D i rozmycie krawędzi światłem',
        desc: 'Przełącza panel na Optykę 4D i przełącza tryb projekcji świetlnej reagującej na kąt lampy w scenie.',
        actionLabel: 'Przełącz Optykę 4D',
        run: (h) => {
          h.switchHoloTab?.('optics', '#holo-btn-proj-mode');
          h.cycleHoloProjection?.();
        }
      },
      {
        id: 'holo_node_pulse',
        title: '2. Impuls nowego węzła wiedzy',
        desc: 'Dodaje żywy węzeł myśli na orbicie i wywołuje fizyczne drgnięcie masy-sprężyny szkła 4D.',
        actionLabel: 'Wyślij impuls węzła',
        run: (h) => {
          h.switchHoloTab?.('optics', '#holo-btn-pulse-node');
          h.pulseKnowledgeNode?.();
        }
      },
      {
        id: 'holo_atlas',
        title: '3. Mapa Światła Multiwersum (skrót M)',
        desc: 'Otwiera pełnoekranowy atlas 4 stadiów ewolucji światła, gdzie jednym kliknięciem zmienisz nastrój całej sceny 3D.',
        actionLabel: 'Otwórz Atlas Światła',
        run: (h) => h.toggleUniverseAtlas?.()
      }
    ]
  },
  {
    id: 'creatures',
    title: 'Niebieski Maluch i Ręka 3D',
    intro: 'Ekotone i rozbudowany niebieski Puffik (z nowymi szafirowymi oczami i kryształem serca) są niezależnymi istotami — możesz przestawiać Puffika ręką po podłodze.',
    steps: [
      {
        id: 'puffik_hand_guide',
        title: '1. Kierowanie ręką i przeciąganie Puffika',
        desc: 'Włącza tryb „Prowadź Dłonią”: ruszaj myszką po scenie, a niebieski Puffik pobiegnie za wskazaniem Twojej ręki lub złap go wprost i przesuń.',
        actionLabel: 'Włącz prowadzenie ręką',
        run: (h) => {
          h.switchHoloTab?.('creatures', '#holo-btn-formation-mode');
          h.enableHandGuideFormation?.();
        }
      },
      {
        id: 'puffik_pirouette',
        title: '2. Radosny piruet i podskok niebieskiego malucha',
        desc: 'Wywołuje podwójny obrót Puffika w 3D z rozbłyskiem szafirowych oczu i kryształka na piersi.',
        actionLabel: 'Zrób piruet Puffika',
        run: (h) => {
          h.switchHoloTab?.('creatures', '#holo-btn-puffik-spin');
          h.triggerPuffikPirouette?.();
        }
      },
      {
        id: 'creatures_talk',
        title: '3. Autonomiczna rozmowa obu maluchów',
        desc: 'Ekotone i Puffik zwracają oczy ku sobie, wymieniają powitalne iskry i prowadzą dialog w dymkach dopasowany do etapu rozwoju mowy.',
        actionLabel: 'Uruchom rozmowę',
        run: (h) => {
          h.switchHoloTab?.('creatures', '#holo-btn-social-talk');
          h.startCreaturesConversation?.();
        }
      },
      {
        id: 'puffik_eyes_speech',
        title: '4. Szafirowe oczy i System Ewolucji Mowy Puffika',
        desc: 'Zmień nastrój szafirowych oczu albo sprawdź, jak brzmi głos Puffika na obecnym etapie ewolucji mowy (Etap I–V).',
        actionLabel: 'Ćwicz Głos Puffika',
        run: (h) => {
          h.switchHoloTab?.('creatures', '#holo-puffik-speech-box');
          h.cyclePuffikEyeMood?.();
          h.practicePuffikSpeech?.();
        }
      }
    ]
  },
  {
    id: 'security',
    title: 'Bezpieczeństwo i Porządek Plików',
    intro: 'Inspektor Bezpieczeństwa weryfikuje integralność procesów SHA-256 i znaku wodnego ZWM2, a Agent Plików porządkuje wybrane foldery w bezpiecznym trybie próbnym.',
    steps: [
      {
        id: 'verify_sha',
        title: '1. Natychmiastowe sprawdzenie spójności SHA-256',
        desc: 'Przelicza na żywo korzeń dowodowy (Merkle Root) i weryfikuje pionowy znak wodny ZWM2.',
        actionLabel: 'Sprawdź Spójność',
        run: (h) => {
          h.switchHoloTab?.('security', '#holo-btn-verify-integrity');
          h.verifyIntegrityNow?.();
        }
      },
      {
        id: 'open_file_agent',
        title: '2. Agent Porządku i Integracji Plików PC',
        desc: 'Otwiera okno Agenta Plików z audytem próbnym i eksportem skryptu PowerShell Win11 chronionego znakiem ZWM2.',
        actionLabel: 'Otwórz Agenta Plików',
        run: (h) => h.openFileAgentModal?.()
      }
    ]
  }
]);

export function spotlightMenuElement(selector) {
  if (typeof document === 'undefined' || !selector) return;
  const el = document.querySelector(selector);
  if (!el) return;

  document.querySelectorAll('.ekotone-guide-spotlight').forEach((node) => {
    node.classList.remove('ekotone-guide-spotlight');
  });
  if (spotlightTimer) {
    clearTimeout(spotlightTimer);
    spotlightTimer = null;
  }

  try {
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch {}

  el.classList.add('ekotone-guide-spotlight');
  spotlightTimer = setTimeout(() => {
    el.classList.remove('ekotone-guide-spotlight');
  }, 2600);
}

export function setInteractiveGuideHandlers(handlers = {}) {
  guideHandlers = { ...guideHandlers, ...handlers };
}

function renderGuideBody() {
  if (!guideModalEl) return;
  const section = GUIDE_SECTIONS.find((s) => s.id === activeCategory) || GUIDE_SECTIONS[0];

  guideModalEl.querySelectorAll('.guide-tab-btn').forEach((btn) => {
    const isAct = btn.getAttribute('data-guide-tab') === section.id;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', String(isAct));
  });

  const introEl = guideModalEl.querySelector('#ekotone-guide-intro');
  if (introEl) introEl.textContent = section.intro;

  const listEl = guideModalEl.querySelector('#ekotone-guide-steps');
  if (!listEl) return;

  listEl.innerHTML = section.steps.map((step) => `
    <article class="guide-step-card">
      <div class="guide-step-info">
        <h3 class="guide-step-title">${step.title}</h3>
        <p class="guide-step-desc">${step.desc}</p>
      </div>
      <button type="button" class="guide-run-btn whitespace-nowrap shrink-0" data-run-step="${step.id}">
        ${step.actionLabel}
      </button>
    </article>
  `).join('');

  listEl.querySelectorAll('[data-run-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stepId = btn.getAttribute('data-run-step');
      const step = section.steps.find((s) => s.id === stepId);
      if (!step) return;
      step.run(guideHandlers);
      const statusEl = guideModalEl.querySelector('#ekotone-guide-live-status');
      if (statusEl) {
        statusEl.textContent = `Wykonano: ${step.title} — zobacz podświetlony element i reakcję w scenie 3D.`;
      }
    });
  });
}

export function openInteractiveGuideModal(initialTab = null) {
  if (typeof document === 'undefined') return;
  if (initialTab && GUIDE_SECTIONS.some((s) => s.id === initialTab)) {
    activeCategory = initialTab;
  }

  if (!guideModalEl) {
    guideModalEl = document.createElement('div');
    guideModalEl.id = 'ekotone-interactive-guide-modal';
    guideModalEl.className = 'guide-modal-backdrop';
    guideModalEl.setAttribute('role', 'dialog');
    guideModalEl.setAttribute('aria-modal', 'false');
    guideModalEl.setAttribute('aria-label', 'Działająca Polska Instrukcja Obsługi');

    guideModalEl.innerHTML = `
      <div class="guide-modal-card">
        <header class="guide-modal-header">
          <div>
            <h2 class="guide-modal-title">Instrukcja Obsługi Na Żywo (PL)</h2>
            <p class="guide-modal-sub">Każdy przycisk poniżej od razu wskazuje opcję w menu i uruchamia prawdziwą akcję w hologramie 3D.</p>
          </div>
          <button type="button" class="guide-close-btn whitespace-nowrap shrink-0" id="ekotone-guide-close">Zamknij</button>
        </header>

        <nav class="guide-tabs-bar" role="tablist" aria-label="Działy instrukcji">
          ${GUIDE_SECTIONS.map((s) => `
            <button type="button" role="tab" class="guide-tab-btn whitespace-nowrap shrink-0" data-guide-tab="${s.id}">${s.title}</button>
          `).join('')}
        </nav>

        <p class="guide-section-intro" id="ekotone-guide-intro"></p>

        <div class="guide-steps-list" id="ekotone-guide-steps"></div>

        <footer class="guide-modal-footer">
          <span class="guide-live-status font-mono" id="ekotone-guide-live-status">Gotowe: kliknij wybrany przycisk po prawej, aby przetestować funkcję na żywo.</span>
        </footer>
      </div>
    `;

    document.body.appendChild(guideModalEl);

    guideModalEl.addEventListener('click', (e) => {
      if (e.target === guideModalEl) closeInteractiveGuideModal();
    });
    guideModalEl.querySelector('#ekotone-guide-close')?.addEventListener('click', () => {
      closeInteractiveGuideModal();
    });
    guideModalEl.querySelectorAll('[data-guide-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-guide-tab') || 'model';
        renderGuideBody();
      });
    });
  }

  renderGuideBody();
  guideModalEl.classList.add('is-open');
}

export function closeInteractiveGuideModal() {
  if (!guideModalEl) return;
  guideModalEl.classList.remove('is-open');
}

export function toggleInteractiveGuideModal() {
  if (guideModalEl && guideModalEl.classList.contains('is-open')) {
    closeInteractiveGuideModal();
    return false;
  }
  openInteractiveGuideModal();
  return true;
}
