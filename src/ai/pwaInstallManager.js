/**
 * Ekotone Centrum Wdrożenia Bytu (Windows 11 Zero-Install + PWA Edge / Chrome / Android)
 * Łączy tryb "Instalacja bez instalacji (Byt)" dla Windows 11 z natywnym mechanizmem PWA Standalone.
 */

import {
  generateWin11ZeroInstallBundle,
  triggerBrowserDownload,
  deployZeroInstallToFolder
} from '../deploy/win11ZeroInstallPackager.js';
import { publicReleasePolicy } from '../config/publicReleasePolicy.js';

class PWAInstallManager {
  constructor() {
    /** @type {(Event & { prompt: () => Promise<void>, userChoice: Promise<{ outcome: string }> }) | null} */
    this.deferredPrompt = null;
    this.isInstalled = false;
    this.isWindows = /windows/i.test(navigator.userAgent);
    this.isAndroid = /android/i.test(navigator.userAgent);
    this.isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    this.isOnline = typeof navigator.onLine === 'boolean' ? navigator.onLine : true;
    /** @type {HTMLDivElement | null} */
    this.modalEl = null;
    /** @type {HTMLButtonElement | null} */
    this.installBtn = null;
    /** @type {HTMLDivElement | null} */
    this.offlineBadge = null;
    /** @type {HTMLDivElement | null} */
    this.offlineBanner = null;
    /** @type {string} */
    this.activeModalTab = 'win11_byt';
    /** @type {Awaited<ReturnType<typeof generateWin11ZeroInstallBundle>> | null} */
    this.latestBundle = null;

    this.checkStandalone();
    this.bindEvents();
    this.injectUI();
  }

  checkStandalone() {
    this.isInstalled =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.navigator.standalone === true;
  }

  bindEvents() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = /** @type {Event & { prompt: () => Promise<void>, userChoice: Promise<{ outcome: string }> }} */ (e);
      this.updateUI();
    });

    window.addEventListener('appinstalled', () => {
      this.isInstalled = true;
      this.deferredPrompt = null;
      this.updateUI();
      this.showToast('Sukces: Ekotone został osadzony jako samodzielne okno systemowe!');
    });

    window.addEventListener('online', () => {
      this.isOnline = true;
      this.updateOfflineBadge();
      this.showToast('Połączono z siecią — pełny dostęp do chmury Gemini.');
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.updateOfflineBadge();
      this.showToast('Tryb offline — pamięć Bytu i symulacja 3D działają autonomicznie.');
    });
  }

  injectUI() {
    const nav = document.getElementById('page-nav');
    if (!nav) return;

    this.offlineBadge = document.createElement('div');
    this.offlineBadge.id = 'pwa-network-badge';
    this.offlineBadge.className = 'pwa-network-badge';
    this.updateOfflineBadge();
    nav.appendChild(this.offlineBadge);

    this.installBtn = document.createElement('button');
    this.installBtn.type = 'button';
    this.installBtn.className = 'nav-pill pwa-install-btn';
    this.installBtn.setAttribute('aria-label', 'Pobierz Byt Windows 11 lub zainstaluj aplikację');
    this.installBtn.addEventListener('click', () => {
      this.openInstallModal(this.isAndroid ? 'pwa_app' : 'win11_byt');
    });
    nav.appendChild(this.installBtn);

    this.injectOfflineBanner();
    this.updateUI();
    this.syncPublicGate();
    publicReleasePolicy.subscribe(() => this.syncPublicGate());
  }

  syncPublicGate() {
    const unlocked = publicReleasePolicy.isFeatureUnlocked('windowsPackager');
    if (this.installBtn) {
      this.installBtn.style.display = unlocked ? '' : 'none';
    }
    if (this.offlineBadge) {
      this.offlineBadge.style.display = unlocked ? '' : 'none';
    }
    if (!unlocked && this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
  }

  injectOfflineBanner() {
    if (this.offlineBanner || typeof document === 'undefined') return;
    const banner = document.createElement('div');
    banner.id = 'pwa-offline-banner';
    banner.className = 'pwa-offline-banner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    banner.hidden = true;
    banner.innerHTML = `
      <span class="pwa-offline-dot" aria-hidden="true"></span>
      <span>Tryb offline aktywny — fizyka 3D, pamięć mowy Puffika i baza IndexedDB działają lokalnie na Twoim komputerze.</span>
    `;
    document.body.appendChild(banner);
    this.offlineBanner = banner;
    this.updateOfflineBadge();
  }

  updateOfflineBadge() {
    if (this.offlineBadge) {
      if (this.isOnline) {
        this.offlineBadge.className = 'pwa-network-badge online';
        this.offlineBadge.innerHTML = `<span class="badge-text">Online</span>`;
        this.offlineBadge.title = 'Połączono z chmurą modeli AI';
      } else {
        this.offlineBadge.className = 'pwa-network-badge offline';
        this.offlineBadge.innerHTML = `<span class="badge-text">Offline</span>`;
        this.offlineBadge.title = 'Brak sieci: autonomiczny mózg lokalny i fizyka 3D aktywne';
      }
    }
    if (this.offlineBanner) {
      this.offlineBanner.hidden = Boolean(this.isOnline);
    }
  }

  updateUI() {
    if (!this.installBtn) return;

    if (this.isInstalled) {
      this.installBtn.classList.add('installed');
      this.installBtn.innerHTML = `
        <svg class="pwa-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20 6L9 17l-5-5"/>
        </svg>
        <span>Byt Win11 · Standalone</span>
      `;
      this.installBtn.title = 'Pobierz pakiet Windows 11 Zero-Install lub zarządzaj aplikacją';
    } else {
      this.installBtn.classList.remove('installed');
      this.installBtn.innerHTML = `
        <svg class="pwa-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        <span>Byt Windows 11</span>
      `;
      this.installBtn.title = 'Pobierz pakiet Windows 11 (Instalacja bez instalacji) lub zainstaluj okno PWA';
    }
  }

  async triggerNativePrompt() {
    if (this.deferredPrompt) {
      try {
        await this.deferredPrompt.prompt();
        const choice = await this.deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          this.isInstalled = true;
          this.deferredPrompt = null;
          this.updateUI();
          this.closeInstallModal();
          this.showToast('Instalowanie okna Ekotone...');
        }
      } catch (err) {
        console.warn('Błąd wywołania instalacji PWA:', err);
      }
    } else {
      this.openInstallModal('win11_byt');
    }
  }

  async ensureBundle() {
    this.latestBundle = await generateWin11ZeroInstallBundle({
      originUrl: window.location?.origin || ''
    });
    return this.latestBundle;
  }

  async renderModalBody() {
    if (!this.modalEl) return;
    const body = this.modalEl.querySelector('#pwa-dynamic-body');
    if (!body) return;

    const tabs = this.modalEl.querySelectorAll('[data-install-tab]');
    tabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-install-tab') === this.activeModalTab));

    if (this.activeModalTab === 'win11_byt') {
      body.innerHTML = `<div class="win11-loading font-mono">Generuję podpisany pakiet Windows 11 Zero-Install i osadzam znaki wodne w pionie kodu…</div>`;
      const bundle = await this.ensureBundle();
      const headBlock = bundle.signedExportBlock;

      body.innerHTML = `
        <div class="win11-hero-card">
          <div class="win11-hero-top">
            <div>
              <h4>Tryb Bytu Windows 11 — Instalacja bez Instalacji</h4>
              <p>Uruchamia Ekotone bez wpisów w Rejestrze, bez Program Files i bez uprawnień Administratora (UAC). Przed startem weryfikuje własny szyfrowany znak wodny w pionie kodu (ZWM2) oraz sumy SHA-256, a profil przeglądarki działa w izolacji RAM/Temp.</p>
            </div>
            <div class="win11-seal-meta font-mono tabular-nums">
              <span>Blok #${headBlock?.seq ?? 1}</span>
              <span aria-hidden="true">·</span>
              <span>ZWM2 Epoka #${bundle.verticalWatermarkSample.epoch}</span>
            </div>
          </div>

          <div class="win11-primary-actions">
            <button type="button" class="pwa-primary-install-btn" id="win11-download-zip">
              Pobierz Pakiet Bytu ZIP (${(bundle.zipSizeBytes / 1024).toFixed(1)} KB)
            </button>
            <button type="button" class="win11-secondary-btn" id="win11-deploy-folder">
              Osadź Byt w folderze Windows 11
            </button>
            <button type="button" class="win11-secondary-btn" id="win11-open-sec-inspector">
              Inspektor Podpisu i Pionu Kodu
            </button>
          </div>
          <div class="win11-status-line font-mono" id="win11-deploy-status">
            Pakiet podpisany przez właściciela (${bundle.signedExportBlock?.shortSignature || 'SHA-256'}). Rozpakuj ZIP lub osadź w katalogu i uruchom dwuklikiem <b>Uruchom-Ekotone-Byt.cmd</b>.
          </div>
        </div>

        <div class="win11-files-list">
          ${bundle.files.map((f, idx) => `
            <div class="win11-file-row">
              <div class="win11-file-info">
                <strong class="font-mono">${f.name}</strong>
                <span>${f.role}</span>
                <code class="font-mono">SHA-256: ${(f.sha256 || '').slice(0, 22)}…</code>
              </div>
              <button type="button" class="win11-file-dl-btn" data-win11-dl-idx="${idx}">Pobierz plik</button>
            </div>
          `).join('')}
        </div>
      `;

      body.querySelector('#win11-download-zip')?.addEventListener('click', () => {
        triggerBrowserDownload(bundle.zipFileName, bundle.zipBytes, 'application/zip');
        const st = body.querySelector('#win11-deploy-status');
        if (st) st.textContent = `Pobrano ${bundle.zipFileName} (${bundle.files.length} zweryfikowanych plików Windows 11).`;
        this.showToast(`Pobrano podpisany pakiet ${bundle.zipFileName}`);
      });

      body.querySelector('#win11-deploy-folder')?.addEventListener('click', async () => {
        const st = /** @type {HTMLElement | null} */ (body.querySelector('#win11-deploy-status'));
        if (st) st.textContent = 'Wybierz docelowy folder na Windows 11…';
        const res = await deployZeroInstallToFolder(bundle);
        if (st) {
          st.textContent = res.success
            ? `Sukces! Osadzono ${res.filesWritten} podpisanych plików Bytu w: ${res.folderName}`
            : (res.reason || 'Nie udało się zapisać plików w folderze.');
          st.style.color = res.success ? '#34d399' : '#fbbf24';
        }
      });

      body.querySelector('#win11-open-sec-inspector')?.addEventListener('click', () => {
        this.closeInstallModal();
        import('../security/securityInspectorModal.js')
          .then(({ openSecurityInspectorModal }) => openSecurityInspectorModal())
          .catch(() => {});
      });

      body.querySelectorAll('[data-win11-dl-idx]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const target = /** @type {Element | null} */ (e.currentTarget);
          const i = Number(target?.getAttribute('data-win11-dl-idx'));
          const f = bundle.files[i];
          if (!f) return;
          triggerBrowserDownload(f.name, f.content, 'text/plain;charset=utf-8');
          this.showToast(`Pobrano ${f.name}`);
        });
      });
    } else {
      body.innerHTML = `
        <div class="pwa-features-grid">
          <div class="pwa-feature-item">
            <span class="pwa-feat-icon">⚡</span>
            <div>
              <strong>Okno systemowe Edge / Chrome / Android</strong>
              <p>Uruchamia Ekotone jako samodzielne okno bez paska adresu z pełną obsługą offline.</p>
            </div>
          </div>
          <div class="pwa-feature-item">
            <span class="pwa-feat-icon">💾</span>
            <div>
              <strong>Maksymalna pamięć offline</strong>
              <p>Fizyka futra 60k włókien, procedury mowy i dziennik ewolucji IndexedDB działają lokalnie.</p>
            </div>
          </div>
          <div class="pwa-feature-item">
            <span class="pwa-feat-icon">🛡️</span>
            <div>
              <strong>Łańcuch Podpisów Twórcy</strong>
              <p>Szyfrowana enklawa danych i ciągły podpis SHA-256/P-256 każdej ewolucji Bytu.</p>
            </div>
          </div>
        </div>

        <div class="pwa-action-box">
          ${
            this.isInstalled
              ? `<div class="pwa-manual-guide">
                  <div class="pwa-guide-step">
                    <strong>✓ Ekotone działa jako zainstalowana aplikacja okienkowa (Standalone):</strong>
                    <span>Możesz korzystać z pełnej pamięci offline i pobrać pakiet Windows 11 Zero-Install z pierwszej zakładki.</span>
                  </div>
                </div>`
              : this.deferredPrompt
              ? `<button type="button" class="pwa-primary-install-btn" id="pwa-trigger-direct">Zainstaluj teraz jako aplikację</button>`
              : `<div class="pwa-manual-guide">
                  <div class="pwa-guide-step">
                    <strong>Microsoft Edge / Chrome (Windows 11 & Android):</strong>
                    <span>Kliknij ikonę aplikacji na pasku adresu lub menu (⋯ / ⋮) → <b>Aplikacje → Zainstaluj tę witrynę jako aplikację</b>.</span>
                  </div>
                  ${
                    this.isIOS
                      ? `<div class="pwa-guide-step">
                          <strong>Safari iOS:</strong>
                          <span>Dotknij <b>Udostępnij</b> → <b>Do ekranu początkowego</b>.</span>
                        </div>`
                      : ''
                  }
                </div>`
          }
        </div>
      `;

      body.querySelector('#pwa-trigger-direct')?.addEventListener('click', () => {
        this.triggerNativePrompt();
      });
    }
  }

  /** @param {string | null} [initialTab] */
  openInstallModal(initialTab = null) {
    if (this.modalEl) {
      this.modalEl.remove();
    }
    if (initialTab) {
      this.activeModalTab = initialTab;
    }

    const modal = document.createElement('div');
    modal.id = 'pwa-install-modal';
    modal.className = 'pwa-install-modal-overlay';
    modal.innerHTML = `
      <div class="pwa-install-card win11-modal-wide" role="dialog" aria-modal="true" aria-labelledby="pwa-dialog-title">
        <button type="button" class="pwa-close-btn" id="pwa-modal-close" aria-label="Zamknij okno">✕</button>

        <div class="pwa-card-header">
          <div class="pwa-brand-icon">
            <img src="/pwa-192x192.png" alt="Ekotone Logo" width="56" height="56" />
          </div>
          <div>
            <h3 id="pwa-dialog-title" class="pwa-title">Ekotone Byt · Windows 11 Zero-Install & PWA</h3>
            <p class="pwa-subtitle">Autonomiczny byt bez instalacji w systemie · Podpisy SHA-256 · Znak wodny w pionie kodu</p>
          </div>
        </div>

        <div class="win11-tab-strip" role="tablist">
          <button type="button" class="win11-tab-btn active" data-install-tab="win11_byt">Byt Windows 11 (Zero-Install ZIP / Pliki)</button>
          <button type="button" class="win11-tab-btn" data-install-tab="pwa_app">Aplikacja Okienkowa (Edge / Chrome / Android)</button>
        </div>

        <div id="pwa-dynamic-body"></div>
      </div>
    `;

    document.body.appendChild(modal);
    this.modalEl = modal;

    modal.querySelector('#pwa-modal-close')?.addEventListener('click', () => this.closeInstallModal());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) this.closeInstallModal();
    });

    modal.querySelectorAll('[data-install-tab]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = /** @type {Element | null} */ (e.currentTarget);
        this.activeModalTab = target?.getAttribute('data-install-tab') || 'win11_byt';
        this.renderModalBody();
      });
    });

    this.renderModalBody();
  }

  closeInstallModal() {
    if (this.modalEl) {
      this.modalEl.classList.add('closing');
      setTimeout(() => {
        if (this.modalEl) {
          this.modalEl.remove();
          this.modalEl = null;
        }
      }, 200);
    }
  }

  /** @param {string} message */
  showToast(message) {
    const existing = document.querySelector('.pwa-status-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'pwa-status-toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('visible');
    }, 10);

    setTimeout(() => {
      toast.classList.remove('visible');
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  }
}

/** @type {PWAInstallManager | null} */
let pwaManagerInstance = null;

export function initPWAInstallManager() {
  if (!pwaManagerInstance && typeof window !== 'undefined') {
    pwaManagerInstance = new PWAInstallManager();
  }
  return pwaManagerInstance;
}

export function triggerPWAInstall() {
  const mgr = pwaManagerInstance || initPWAInstallManager();
  if (mgr) {
    mgr.openInstallModal('win11_byt');
  }
}

export function openPWAInstallModal(tab = 'win11_byt') {
  const mgr = pwaManagerInstance || initPWAInstallManager();
  if (mgr) {
    mgr.openInstallModal(tab);
  }
}
