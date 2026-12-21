// Natychmiastowy punkt wejścia dla ?setup=owner / ?owner=1 / #owner-setup / #owner
// oraz natychmiastowe pokazanie przycisku 🔑 Licencje · Owner Setup przed załadowaniem ciężkiej sceny 3D.

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && import.meta.env?.DEV) {
  navigator.serviceWorker.getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => {});
  if (typeof caches !== 'undefined' && caches.keys) {
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.includes('workbox') || k.includes('vite-pwa')).map((k) => caches.delete(k))))
      .catch(() => {});
  }
}

function getPreferredLangQuick() {
  try {
    return window.localStorage?.getItem('ekotone_lang') === 'en' ? 'en' : 'pl';
  } catch {
    return 'pl';
  }
}

function isDirectOwnerSetupRequested() {
  if (typeof window === 'undefined') return false;
  const sp = new URLSearchParams(window.location.search);
  const hash = String(window.location.hash || '').toLowerCase();
  return sp.get('setup') === 'owner' || sp.get('owner') === '1' || hash === '#owner-setup' || hash === '#owner';
}

function launchOwnerSetupNow() {
  if (typeof document === 'undefined' || !document.body) return;
  if (document.getElementById('ekotone-commerce-portal-modal')) return;
  import('./commercePortalModal.js')
    .then((mod) => {
      if (!document.getElementById('ekotone-commerce-portal-modal')) {
        mod.createCommercePortalModal({ initialTab: 'owner_setup' });
      }
    })
    .catch((err) => {
      console.warn('Szybkie otwarcie EKOTONE OWNER SETUP nie powiodło się:', err);
    });
}

function mountQuickOwnerButton() {
  if (typeof document === 'undefined' || !document.body) return;
  let btn = /** @type {HTMLButtonElement | null} */ (document.getElementById('demo-btn-owner-portal'));
  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'demo-btn-owner-portal';
    btn.type = 'button';
    btn.className = 'demo-owner-fab is-owner whitespace-nowrap';
    const isEn = getPreferredLangQuick() === 'en';
    btn.textContent = isEn ? '🔑 Licenses · Owner Setup' : '🔑 Licencje · Owner Setup';
    btn.title = isEn ? 'Open Licenses & EKOTONE OWNER SETUP' : 'Otwórz okno Licencje i EKOTONE OWNER SETUP';
    btn.setAttribute('aria-label', btn.title);
    document.body.appendChild(btn);
  }
  if (!btn.dataset.ownerQuickBound) {
    btn.dataset.ownerQuickBound = '1';
    btn.addEventListener('click', () => {
      launchOwnerSetupNow();
    });
  }
}

if (typeof document !== 'undefined' && document.body) {
  // @ts-ignore — wstrzykiwane przez Vite define
  if (typeof __EKOTONE_SINGLE_FEATURE_DEMO__ !== 'undefined' && __EKOTONE_SINGLE_FEATURE_DEMO__) {
    document.body.classList.add('single-feature-quantum-demo');
  }
}

function setupBootWatchdog() {
  if (typeof document === 'undefined' || !document.body) return;
  /** @type {HTMLDivElement | null} */
  let chip = null;
  /**
   * @param {string} text
   * @param {boolean} [withReload]
   */
  const showChip = (text, withReload = false) => {
    if (document.getElementById('demo-pose-dock') || document.getElementById('ekotone-webgl-fallback')) {
      chip?.remove();
      chip = null;
      return;
    }
    if (!chip) {
      chip = document.createElement('div');
      chip.id = 'ekotone-boot-chip';
      chip.style.cssText = 'position:fixed;top:14px;right:14px;z-index:939;display:inline-flex;align-items:center;gap:10px;padding:8px 14px;border-radius:10px;background:rgba(15,23,42,0.92);border:1px solid #334155;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;font-size:12.5px;max-width:calc(100vw - 28px);';
      document.body.appendChild(chip);
    }
    chip.replaceChildren();
    const span = document.createElement('span');
    span.textContent = text;
    chip.appendChild(span);
    if (withReload) {
      const rBtn = document.createElement('button');
      rBtn.type = 'button';
      rBtn.textContent = 'Odśwież';
      rBtn.style.cssText = 'padding:6px 12px;min-height:36px;border-radius:6px;border:1px solid #38bdf8;background:#0c4a6e;color:#e0f2fe;font-weight:600;cursor:pointer;flex-shrink:0;';
      rBtn.addEventListener('click', () => window.location.reload());
      chip.appendChild(rBtn);
    }
  };

  /** @param {ErrorEvent | PromiseRejectionEvent} _ev */
  const onBootFailure = (_ev) => {
    if (document.getElementById('demo-pose-dock') || document.getElementById('ekotone-webgl-fallback')) return;
    showChip('Nie udało się załadować sceny 3D (panel Licencje działa nadal).', true);
  };
  window.addEventListener('error', onBootFailure, { once: true });
  window.addEventListener('unhandledrejection', onBootFailure, { once: true });

  setTimeout(() => {
    showChip('Ładowanie sceny 3D Ekotone...', false);
  }, 2500);

  setTimeout(() => {
    showChip('Ładowanie sceny 3D trwa dłużej niż zwykle.', true);
  }, 10000);
}

mountQuickOwnerButton();
setupBootWatchdog();

if (isDirectOwnerSetupRequested()) {
  launchOwnerSetupNow();
}
