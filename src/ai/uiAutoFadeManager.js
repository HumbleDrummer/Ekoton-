/**
 * UIAutoFadeManager — Hybrydowy menedżer całkowitego znikania menu Ekotone.
 * Po bezczynności lub ręcznym przełączeniu (klawisz H / przycisk) całkowicie ukrywa
 * wszystkie paski nawigacji (#scene-nav, #page-nav, #ui-root, #hud-hint, plakietkę sieci
 * oraz dok HUD we wszystkich stanach) do pełnego opacity: 0 / visibility: hidden,
 * pozostawiając 100% czystej sceny 3D/AR (oraz ewentualnie przypięty hologram 'Na Pulpicie').
 */

const MODAL_SELECTORS = [
  '#ekotone-cmap-modal',
  '#ekotone-evolution-modal',
  '#ekotone-security-inspector-modal',
  '.pers-modal-overlay',
  '#ekotone-bio-modal',
  '#pwa-install-modal',
  '#ekotone-universe-atlas.is-open',
  '#ekotone-release-gate-modal',
  '#demo-welcome-card',
  '#ekotone-shortcuts-modal'
];

const UI_TARGET_SELECTORS = [
  '#scene-nav',
  '#page-nav',
  '#ui-root',
  '#hud-hint',
  '#demo-pose-dock',
  '#pwa-network-badge',
  '#mobile-controls-btn',
  '.persistent-hud-dock',
  '#ekotone-persistent-hud',
  '.floating-store-trigger',
  '#ekotone-recall-capsule',
  '#ekotone-evo-desktop-projection',
  '.hud-mini-seal-drawer',
  '.hud-chip-hover-drawer-host',
  '#ekotone-holo-loop-deck',
  '#ekotone-holo-spatial-stage',
  '#ekotone-universe-atlas'
];

class UIAutoFadeManager {
  constructor() {
    this.enabled = true;
    this.hideMode = 'complete'; // 'complete' (pełne zniknięcie po bezczynności) | 'manual_only' (tylko H / przycisk)
    this.idleTimeoutMs = 3500;
    this.isFadedState = false;
    this.manualHidden = false;
    this.isInputFocused = false;
    this.isPointerOverUI = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.idleTimer = null;
    /** @type {number | null} */
    this.lastPointerX = null;
    /** @type {number | null} */
    this.lastPointerY = null;
    /** @type {Set<Element>} */
    this.targetElements = new Set();
    /** @type {Set<(isFaded: boolean, state: { manualHidden: boolean; hideMode: string }) => void>} */
    this.listeners = new Set();
    this.wakeZoneMounted = false;
    /** @type {MutationObserver | null} */
    this.mutationObserver = null;

    this.loadSettings();
    this.initEventListeners();
  }

  loadSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem('ekotone_autofade_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
        if (parsed.hideMode === 'complete' || parsed.hideMode === 'manual_only') {
          this.hideMode = parsed.hideMode;
        }
        if (typeof parsed.idleTimeoutMs === 'number') {
          this.idleTimeoutMs = Math.max(1000, Math.min(15000, parsed.idleTimeoutMs));
        }
      }
    } catch {}
  }

  saveSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem('ekotone_autofade_config', JSON.stringify({
        enabled: this.enabled,
        hideMode: this.hideMode,
        idleTimeoutMs: this.idleTimeoutMs
      }));
    } catch {}
  }

  hasOpenBlockingModal() {
    if (typeof document === 'undefined') return false;
    for (const sel of MODAL_SELECTORS) {
      const el = /** @type {HTMLElement | null} */ (document.querySelector(sel));
      if (el && !el.classList.contains('hidden') && el.style.display !== 'none') {
        return true;
      }
    }
    return false;
  }

  /** @param {EventTarget | null} target */
  isEventInsideMenuUI(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest(UI_TARGET_SELECTORS.join(',')));
  }

  initEventListeners() {
    if (typeof window === 'undefined') return;

    window.addEventListener('pointermove', (e) => {
      this.isPointerOverUI = this.isEventInsideMenuUI(e.target);

      // Filtr mikro-drgań kursora (< 7px) aby lekkie drgania myszy nie blokowały znikania menu
      if (this.lastPointerX !== null && this.lastPointerY !== null) {
        const dist = Math.hypot(e.clientX - this.lastPointerX, e.clientY - this.lastPointerY);
        if (dist < 7) return;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      // W trybie ręcznego ukrycia (manualHidden) sam ruch po scenie 3D nie odsłania menu
      // (dopiero najazd na strefę krawędzi lub klawisz H), dzięki czemu użytkownik może swobodnie obracać kamerę.
      if (this.manualHidden) return;

      this.resetIdleTimer();
    }, { passive: true });

    window.addEventListener('pointerdown', (e) => {
      this.isPointerOverUI = this.isEventInsideMenuUI(e.target);
      if (this.manualHidden) {
        // Jeśli kliknięto poza strefą budzenia, pozostaw czysty ekran 3D do swobodnego obracania/głaskania
        return;
      }
      this.resetIdleTimer();
    }, { passive: true });

    window.addEventListener('touchstart', (e) => {
      if (this.manualHidden) return;
      this.resetIdleTimer();
    }, { passive: true });

    window.addEventListener('wheel', () => {
      if (this.manualHidden) return;
      this.resetIdleTimer();
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      const active = document.activeElement;
      const activeTag = active?.tagName || '';
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag) || (active instanceof HTMLElement && active.isContentEditable);

      if (
        !typing &&
        (e.key === 'h' || e.key === 'H') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        document.body?.dataset?.cinemaManaged !== '1'
      ) {
        e.preventDefault();
        this.toggleManualHide();
        return;
      }

      if (!this.manualHidden) {
        this.resetIdleTimer();
      }
    });

    window.addEventListener('focusin', (e) => {
      if (e.target instanceof Element && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        this.isInputFocused = true;
        this.revealUI();
      }
    }, true);

    window.addEventListener('focusout', (e) => {
      if (e.target instanceof Element && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        this.isInputFocused = false;
        if (!this.manualHidden) {
          this.resetIdleTimer();
        }
      }
    }, true);

    this.resetIdleTimer();
  }

  refreshTargetBindings() {
    if (typeof document === 'undefined') return;
    UI_TARGET_SELECTORS.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        if (!this.targetElements.has(el)) {
          this.targetElements.add(el);
          el.addEventListener('mouseenter', () => {
            this.isPointerOverUI = true;
            if (!this.manualHidden && !this.isFadedState) {
              this.resetIdleTimer();
            }
          });
          el.addEventListener('mouseleave', () => {
            this.isPointerOverUI = false;
            if (!this.manualHidden) {
              this.resetIdleTimer();
            }
          });
        }
      });
    });
  }

  mountHybridWakeZones() {
    if (typeof document === 'undefined' || this.wakeZoneMounted || !document.body) return;
    this.wakeZoneMounted = true;

    const topWake = document.createElement('div');
    topWake.id = 'ekotone-edge-wake-top';
    topWake.className = 'ekotone-edge-wake-top';
    topWake.setAttribute('aria-hidden', 'true');
    topWake.title = 'Najedź na krawędź lub naciśnij H, aby przywrócić menu';
    topWake.addEventListener('mouseenter', () => {
      if (this.isFadedState || this.manualHidden) {
        this.manualHidden = false;
        this.revealUI();
      }
    });
    topWake.addEventListener('click', () => {
      this.manualHidden = false;
      this.revealUI();
    });
    document.body.appendChild(topWake);

    const zenBadge = document.createElement('button');
    zenBadge.type = 'button';
    zenBadge.id = 'ekotone-zen-restore-btn';
    zenBadge.className = 'ekotone-zen-restore-btn font-mono';
    zenBadge.textContent = 'Pokaż menu [H]';
    zenBadge.title = 'Przywróć ukryte menu interfejsu (klawisz H)';
    zenBadge.addEventListener('click', () => {
      this.manualHidden = false;
      this.revealUI();
    });
    document.body.appendChild(zenBadge);
  }

  registerDefaultTargets() {
    if (typeof document === 'undefined') return;
    this.refreshTargetBindings();
    this.mountHybridWakeZones();

    if (!this.mutationObserver && typeof MutationObserver !== 'undefined' && document.body) {
      this.mutationObserver = new MutationObserver(() => {
        this.refreshTargetBindings();
      });
      this.mutationObserver.observe(document.body, { childList: true, subtree: false });
    }
  }

  resetIdleTimer() {
    if (this.isFadedState && !this.manualHidden) {
      this.revealUI();
    }

    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }

    if (!this.enabled || this.hideMode === 'manual_only' || this.isInputFocused || this.manualHidden) {
      return;
    }

    this.idleTimer = setTimeout(() => {
      this.fadeUI();
    }, this.idleTimeoutMs);
  }

  fadeUI() {
    if (!this.enabled || this.isInputFocused || this.hasOpenBlockingModal()) return;
    if (document.body?.classList.contains('single-feature-quantum-demo')) return;
    if (document.body?.classList.contains('cinema-mode-active')) return;
    if (!this.manualHidden && typeof document !== 'undefined' && document.body?.classList.contains('holo-single-eye-active')) {
      return;
    }
    // Jeśli kursor użytkownika spoczywa bezpośrednio nad otwartym menu HUD, przełóż ukrycie o jeden cykl
    if (this.isPointerOverUI && !this.manualHidden) {
      this.idleTimer = setTimeout(() => this.fadeUI(), 1800);
      return;
    }
    this.refreshTargetBindings();
    this.isFadedState = true;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('ui-autofaded');
    }
    this.notifyListeners(true);
  }

  hideImmediately() {
    this.manualHidden = true;
    this.isFadedState = true;
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    this.refreshTargetBindings();
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('ui-autofaded');
      document.body.classList.add('ui-menus-hidden');
    }
    this.notifyListeners(true);
    return true;
  }

  toggleManualHide() {
    if (this.manualHidden || (this.isFadedState && document.body?.classList.contains('ui-menus-hidden'))) {
      this.manualHidden = false;
      this.revealUI();
      return false;
    }
    return this.hideImmediately();
  }

  revealUI() {
    const wasHidden = this.isFadedState || this.manualHidden;
    this.isFadedState = false;
    this.manualHidden = false;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('ui-autofaded');
      document.body.classList.remove('ui-menus-hidden');
    }
    if (wasHidden) {
      this.notifyListeners(false);
    }
    if (this.enabled && this.hideMode === 'complete' && !this.isInputFocused) {
      if (this.idleTimer) clearTimeout(this.idleTimer);
      this.idleTimer = setTimeout(() => this.fadeUI(), this.idleTimeoutMs);
    }
  }

  setHideMode(mode = 'complete') {
    this.hideMode = mode === 'manual_only' ? 'manual_only' : 'complete';
    if (this.hideMode === 'manual_only' && !this.manualHidden) {
      this.revealUI();
    } else if (this.enabled) {
      this.resetIdleTimer();
    }
    this.saveSettings();
    return this.hideMode;
  }

  /** @param {boolean | null} [forcedState] */
  toggleEnabled(forcedState = null) {
    if (forcedState !== null) {
      this.enabled = Boolean(forcedState);
    } else {
      this.enabled = !this.enabled;
    }

    if (!this.enabled) {
      this.manualHidden = false;
      this.revealUI();
      if (this.idleTimer) {
        clearTimeout(this.idleTimer);
        this.idleTimer = null;
      }
    } else {
      this.resetIdleTimer();
    }

    this.saveSettings();
    return this.enabled;
  }

  /** @param {number} ms */
  setIdleTimeout(ms) {
    this.idleTimeoutMs = Math.max(1000, Math.min(15000, Number(ms) || 3500));
    this.saveSettings();
    this.resetIdleTimer();
  }

  isFaded() {
    return this.isFadedState || this.manualHidden;
  }

  isEnabled() {
    return this.enabled;
  }

  /** @param {(isFaded: boolean, state: { manualHidden: boolean; hideMode: string }) => void} callback */
  subscribe(callback) {
    if (typeof callback === 'function') {
      this.listeners.add(callback);
    }
    return () => this.listeners.delete(callback);
  }

  /** @param {boolean} isFaded */
  notifyListeners(isFaded) {
    this.listeners.forEach(fn => {
      try { fn(isFaded, { manualHidden: this.manualHidden, hideMode: this.hideMode }); } catch {}
    });
  }
}

export const uiAutoFadeManager = new UIAutoFadeManager();

export function initUIAutoFadeManager() {
  uiAutoFadeManager.registerDefaultTargets();
  return uiAutoFadeManager;
}
