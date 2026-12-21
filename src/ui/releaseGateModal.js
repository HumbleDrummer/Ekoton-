// @ts-nocheck -- TODO: migrate to strict checkJs
// Modal Bramy Publikacji GitHub ("Blokuj Wszystko", Certyfikat SHA-256/ECDSA/HMAC & Strefa Właściciela)
import {
  publicReleasePolicy,
  PUBLIC_GATE_CATALOG,
  PUBLISHED_DEMO_ITEMS,
  getPublishedDemoItems,
  getPublicGateCatalog
} from '../config/publicReleasePolicy.js';
import {
  t,
  getLang,
  subscribeLang,
  getGithubSecurityMarkdownSnippet,
  getEnvTemplateSnippet
} from '../config/i18n.js';

let modalOverlay = null;
let unsubscribePolicy = null;
let unsubscribeLang = null;
let onNotifyCb = null;
let activeTab = 'public'; // 'public' | 'owner'
let ownerFormFeedback = null;
let isBusyAction = false;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateTime(isoStr, lang = getLang()) {
  if (!isoStr) return '—';
  try {
    return new Date(isoStr).toLocaleString(lang === 'en' ? 'en-US' : 'pl-PL');
  } catch {
    return String(isoStr);
  }
}

function renderCertificateCard(cert, lang = getLang()) {
  const isEn = lang === 'en';
  if (!cert) {
    return `
      <div class="rg-cert-box is-empty">
        <div class="rg-cert-head">
          <strong>${esc(t('rgCertEmptyTitle', lang))}</strong>
          <span class="rg-tag warn font-mono">${esc(t('rgCertEmptyTag', lang))}</span>
        </div>
        <p class="rg-cert-desc">${esc(t('rgCertEmptyDesc', lang))}</p>
      </div>
    `;
  }

  return `
    <div class="rg-cert-box is-signed">
      <div class="rg-cert-head">
        <strong>${esc(t('rgCertSignedTitle', lang))}</strong>
        <span class="rg-tag verified font-mono">${esc(t('rgCertSignedTag', lang))}</span>
      </div>
      <div class="rg-cert-grid font-mono">
        <div class="rg-cert-row">
          <span>${isEn ? 'Manifest SHA-256:' : 'SHA-256 Manifestu:'}</span>
          <code>${esc(cert.clientSha256)}</code>
        </div>
        <div class="rg-cert-row">
          <span>${isEn ? 'ECDSA P-256 Signature:' : 'Podpis ECDSA P-256:'}</span>
          <code>${esc(cert.ecdsaSignaturePreview || 'LOCAL_SHA256_SEAL')}</code>
        </div>
        <div class="rg-cert-row">
          <span>${isEn ? 'ECDSA P-384 Co-Signature:' : 'Współpodpis ECDSA P-384:'}</span>
          <code>${esc(cert.ecdsaCoSignaturePreview || 'MIT_SHA256_BOUND')}</code>
        </div>
        <div class="rg-cert-row">
          <span>${isEn ? 'Server HMAC-SHA256 Seal:' : 'Pieczęć Serwera HMAC-SHA256:'}</span>
          <code>${
            cert.serverSeal
              ? `${esc(String(cert.serverSeal.serverHmacSignature || '').slice(0, 32))}… (key: ${esc(cert.serverSeal.keyId)})`
              : isEn
                ? 'Guest mode — sign in via Owner Zone to add server HMAC'
                : 'Tryb gościa — zaloguj się w Strefie Właściciela, aby dodać HMAC serwera'
          }</code>
        </div>
        <div class="rg-cert-row">
          <span>${isEn ? 'Signed At / Lock State:' : 'Data podpisu / Stan blokady:'}</span>
          <code>${esc(formatDateTime(cert.signedAt, lang))} · ${cert.publicLockActive ? 'PUBLIC LOCK ON' : 'PREVIEW'}</code>
        </div>
      </div>
    </div>
  `;
}

function renderOwnerTabContent(snap, lang = getLang()) {
  const isEn = lang === 'en';
  const srv = snap.serverStatus || {};
  const isAuth = publicReleasePolicy.isOwnerSessionAuthenticated();
  const gateItems = getPublicGateCatalog(lang);

  const feedbackBanner = ownerFormFeedback
    ? `<div class="rg-feedback-banner ${ownerFormFeedback.type === 'error' ? 'is-error' : 'is-ok'}">${esc(ownerFormFeedback.message)}</div>`
    : '';

  if (!isAuth) {
    const needsClaim = Boolean(srv.needsFirstRunClaim);
    return `
      <div class="rg-owner-auth-card">
        <div class="rg-col-header">
          <h4>${esc(needsClaim ? t('rgOwnerAuthTitleFirst', lang) : t('rgOwnerAuthTitleLogin', lang))}</h4>
          <span class="rg-tag ${srv.reachable ? 'open' : 'warn'} font-mono">
            ${srv.reachable ? (srv.hasEnvSecret ? 'ENV SECRET ACTIVE' : 'SCRYPT CLAIM') : isEn ? 'SERVER OFFLINE' : 'SERWER OFFLINE'}
          </span>
        </div>
        <p class="rg-item-desc" style="margin-left:0;">
          ${
            needsClaim
              ? isEn
                ? 'No <code>ADMIN_UNLOCK_SECRET</code> was configured in server <code>.env</code>. You can claim a one-time owner secret in server RAM (scrypt hash) or set <code>ADMIN_UNLOCK_SECRET=...</code> in local <code>.env</code>.'
                : 'Na serwerze nie ustawiono zmiennej <code>ADMIN_UNLOCK_SECRET</code> w pliku <code>.env</code>. Możesz teraz jednorazowo ustanowić tajne hasło właściciela w pamięci RAM serwera (hash scrypt) lub dodać <code>ADMIN_UNLOCK_SECRET=...</code> w lokalnym pliku <code>.env</code>.'
              : isEn
                ? 'Enter the server-side <code>ADMIN_UNLOCK_SECRET</code>. The session token (<code>Bearer HMAC-SHA256</code>) stays strictly in RAM for this tab and never touches <code>localStorage</code> or GitHub.'
                : 'Wpisz tajną wartość <code>ADMIN_UNLOCK_SECRET</code> skonfigurowaną po stronie serwera. Token sesji (<code>Bearer HMAC-SHA256</code>) istnieje wyłącznie w pamięci RAM bieżącej karty i nigdy nie trafia do <code>localStorage</code> ani repozytorium GitHub.'
          }
        </p>
        ${feedbackBanner}
        <form id="rg-owner-auth-form" class="rg-owner-form">
          <div class="rg-input-group">
            <label for="rg-owner-secret-input">${esc(needsClaim ? t('rgOwnerSecretLabelFirst', lang) : t('rgOwnerSecretLabelLogin', lang))}</label>
            <input
              id="rg-owner-secret-input"
              type="password"
              autocomplete="off"
              minlength="6"
              required
              placeholder="${isEn ? 'Enter secret value…' : 'Wpisz tajną wartość…'}"
            />
          </div>
          ${
            needsClaim
              ? `
                <div class="rg-input-group">
                  <label for="rg-owner-secret-confirm">${esc(t('rgOwnerSecretConfirm', lang))}</label>
                  <input
                    id="rg-owner-secret-confirm"
                    type="password"
                    autocomplete="off"
                    minlength="6"
                    required
                    placeholder="${isEn ? 'Confirm secret value…' : 'Powtórz tajną wartość…'}"
                  />
                </div>
              `
              : ''
          }
          <div class="rg-hero-cta-group">
            <button type="submit" class="rg-lock-all-btn whitespace-nowrap shrink-0" ${isBusyAction ? 'disabled' : ''}>
              ${esc(needsClaim ? t('rgOwnerSubmitFirst', lang) : t('rgOwnerSubmitLogin', lang))}
            </button>
            <button type="button" id="rg-btn-open-owner-setup" class="rg-sec-btn whitespace-nowrap shrink-0">
              ${esc(isEn ? '🏛️ Licenses & EKOTONE OWNER SETUP' : '🏛️ Licencje i EKOTONE OWNER SETUP')}
            </button>
          </div>
        </form>
        <div class="rg-owner-guide-box">
          <strong>${isEn ? 'How PUBLIC_RELEASE_MODE works on the server:' : 'Jak działa PUBLIC_RELEASE_MODE na serwerze:'}</strong>
          <ul>
            <li>${
              isEn
                ? 'When <code>PUBLIC_RELEASE_MODE=true</code> (GitHub default), AI and extraction routes require a valid owner <code>Authorization: Bearer</code> header.'
                : 'Gdy <code>PUBLIC_RELEASE_MODE=true</code> (domyślne dla GitHuba), endpointy AI oraz ekstrakcji wymagają ważnego nagłówka <code>Authorization: Bearer</code> właściciela.'
            }</li>
            <li>${
              isEn
                ? '<code>ADMIN_UNLOCK_SECRET</code> lives only in your local <code>.env</code> or hosting env vars — never in client source files.'
                : 'Tajna wartość <code>ADMIN_UNLOCK_SECRET</code> pozostaje wyłącznie w Twoim lokalnym <code>.env</code> lub zmiennych środowiskowych hostingu — nigdy w kodzie klienta.'
            }</li>
            <li>${
              isEn
                ? 'Full deployment checklist lives in <code>OWNER_GUIDE.local.md</code> (ignored by <code>.gitignore</code>).'
                : 'Szczegółowa instrukcja publikacji znajduje się w pliku <code>OWNER_GUIDE.local.md</code> (wykluczonym z Gita przez <code>.gitignore</code>).'
            }</li>
          </ul>
        </div>
      </div>
    `;
  }

  return `
    <div class="rg-owner-dashboard">
      <div class="rg-hero-banner ready">
        <div class="rg-hero-copy">
          <h3>${isEn ? 'Owner Session Active (RAM-only Bearer HMAC-SHA256)' : 'Sesja Właściciela Aktywna (Bearer HMAC-SHA256 w RAM)'}</h3>
          <p>
            ${isEn ? 'Auth mode:' : 'Tryb autoryzacji:'} <code class="font-mono">${esc(srv.ownerAuthMode || 'server_secret')}</code> ·
            ${isEn ? 'Server key ID:' : 'ID klucza serwera:'} <code class="font-mono">${esc(srv.serverKeyId || 'local')}</code> ·
            ${isEn ? 'Algorithm:' : 'Algorytm:'} <code class="font-mono">${esc(srv.signatureAlgorithm || 'HMAC-SHA256')}</code>
          </p>
        </div>
        <div class="rg-hero-cta-group">
          <button type="button" id="rg-btn-open-owner-setup" class="rg-sec-btn whitespace-nowrap shrink-0">
            ${esc(isEn ? '🏛️ EKOTONE OWNER SETUP & Orders' : '🏛️ EKOTONE OWNER SETUP i Zamówienia')}
          </button>
          <button type="button" id="rg-btn-owner-sign" class="rg-sec-btn whitespace-nowrap shrink-0">
            ${esc(t('rgOwnerSignBtn', lang))}
          </button>
          <button type="button" id="rg-btn-owner-backup" class="rg-sec-btn whitespace-nowrap shrink-0">
            ${esc(t('rgOwnerBackupBtn', lang))}
          </button>
          <button type="button" id="rg-btn-owner-logout" class="rg-lock-all-btn whitespace-nowrap shrink-0">
            ${esc(t('rgOwnerLogoutBtn', lang))}
          </button>
        </div>
      </div>

      ${feedbackBanner}

      <section class="rg-column-card">
        <div class="rg-col-header">
          <h4>${isEn ? 'Private & Developer Modules (Owner Only)' : 'Kontrola Modułów Prywatnych i Deweloperskich (Tylko dla Właściciela)'}</h4>
          <span class="rg-col-count font-mono tabular-nums">${gateItems.length} ${esc(t('rgCountModules', lang))}</span>
        </div>
        <ul class="rg-items-list" id="rg-owner-gates-list">
          ${gateItems
            .map((gate) => {
              const unlocked = publicReleasePolicy.isFeatureUnlocked(gate.key);
              return `
              <li class="rg-item ${unlocked ? 'rg-item-preview' : 'rg-item-locked'}">
                <div class="rg-item-head">
                  <span class="rg-dot ${unlocked ? 'preview' : 'locked'}"></span>
                  <strong class="rg-item-title">${esc(gate.displayLabel)}</strong>
                  <button
                    type="button"
                    class="rg-gate-toggle-btn font-mono whitespace-nowrap shrink-0 ${unlocked ? 'is-unlocked' : 'is-locked'}"
                    data-owner-gate-key="${esc(gate.key)}"
                    aria-pressed="${unlocked ? 'true' : 'false'}"
                  >
                    ${unlocked ? (isEn ? '🔓 Unlocked' : '🔓 Odblokowane') : isEn ? '🔒 Locked' : '🔒 Zablokowane'}
                  </button>
                </div>
                <p class="rg-item-desc">${esc(gate.displayDescription)}</p>
              </li>
            `;
            })
            .join('')}
        </ul>
      </section>

      <section class="rg-column-card">
        <div class="rg-col-header">
          <h4>${isEn ? 'Cryptographic Seal & Publication Hygiene' : 'Podpis Kryptograficzny i Czystość Publikacji'}</h4>
        </div>
        ${renderCertificateCard(snap.latestCertificate, lang)}
        <div class="rg-owner-guide-box">
          <strong>${isEn ? 'Owner pre-push checklist for public GitHub:' : 'Checklista właściciela przed git push na publiczną gałąź:'}</strong>
          <ul>
            <li>${
              isEn
                ? 'Ensure <code>PUBLIC_RELEASE_MODE=true</code> and a strong <code>ADMIN_UNLOCK_SECRET</code> are set in local <code>.env</code> (git-ignored).'
                : 'Sprawdź czy w <code>.env</code> ustawiono <code>PUBLIC_RELEASE_MODE=true</code> i silne <code>ADMIN_UNLOCK_SECRET</code> (plik <code>.env</code> jest ignorowany przez <code>.gitignore</code>).'
            }</li>
            <li>${
              isEn
                ? 'Click <strong>“Lock & Sign Out for GitHub”</strong> before taking screenshots or testing as a public visitor.'
                : 'Kliknij <strong>„Wyloguj i Zablokuj pod GitHub”</strong> przed zrzutami ekranu lub testem jako zwykły użytkownik.'
            }</li>
            <li>${
              isEn
                ? 'Full Git runbook lives in <code>OWNER_GUIDE.local.md</code>.'
                : 'Pełny runbook komend Git znajdziesz w <code>OWNER_GUIDE.local.md</code>.'
            }</li>
          </ul>
        </div>
      </section>
    </div>
  `;
}

function renderModalBody() {
  if (!modalOverlay) return;
  const lang = getLang();
  const isEn = lang === 'en';
  const snap = publicReleasePolicy.getSnapshot();
  const audit = snap.audit;
  const isReady = audit.readyForPublic;
  const isAuth = publicReleasePolicy.isOwnerSessionAuthenticated();
  const publishedItems = getPublishedDemoItems(lang);
  const gateItems = getPublicGateCatalog(lang);

  const kickerEl = modalOverlay.querySelector('.rg-kicker');
  const titleEl = modalOverlay.querySelector('.rg-modal-title');
  const closeEl = modalOverlay.querySelector('#rg-btn-close');
  if (kickerEl) kickerEl.textContent = t('rgKicker', lang);
  if (titleEl) titleEl.textContent = t('rgTitle', lang);
  if (closeEl) closeEl.textContent = t('rgClose', lang);

  const statusBadge = modalOverlay.querySelector('#rg-status-badge');
  const tabPublicBtn = modalOverlay.querySelector('#rg-tab-public');
  const tabOwnerBtn = modalOverlay.querySelector('#rg-tab-owner');
  const publicPanel = modalOverlay.querySelector('#rg-panel-public');
  const ownerPanel = modalOverlay.querySelector('#rg-panel-owner');

  if (statusBadge) {
    statusBadge.textContent = isReady
      ? `${t('rgBadgePublic', lang)} (${audit.score})`
      : `${t('rgBadgeOwner', lang)} ${audit.unlockedCount}`;
    statusBadge.className = `rg-status-badge font-mono tabular-nums ${isReady ? 'ready' : 'unlocked'}`;
  }

  if (tabPublicBtn && tabOwnerBtn) {
    tabPublicBtn.textContent = t('rgTabPublic', lang);
    tabPublicBtn.classList.toggle('active', activeTab === 'public');
    tabPublicBtn.setAttribute('aria-selected', String(activeTab === 'public'));
    tabOwnerBtn.classList.toggle('active', activeTab === 'owner');
    tabOwnerBtn.setAttribute('aria-selected', String(activeTab === 'owner'));
    tabOwnerBtn.textContent = isAuth ? t('rgTabOwnerOpen', lang) : t('rgTabOwner', lang);
  }

  if (publicPanel) {
    publicPanel.style.display = activeTab === 'public' ? 'flex' : 'none';
  }
  if (ownerPanel) {
    ownerPanel.style.display = activeTab === 'owner' ? 'flex' : 'none';
  }

  if (activeTab === 'public') {
    const statusBanner = modalOverlay.querySelector('#rg-status-banner');
    const publishedList = modalOverlay.querySelector('#rg-published-list');
    const blockedList = modalOverlay.querySelector('#rg-blocked-list');
    const auditList = modalOverlay.querySelector('#rg-audit-list');
    const certHost = modalOverlay.querySelector('#rg-public-cert-host');
    const creaturesInfo = modalOverlay.querySelector('#rg-creatures-info');
    const lockAllBtn = modalOverlay.querySelector('#rg-btn-lock-all');
    const toggleCreaturesBtn = modalOverlay.querySelector('#rg-btn-toggle-creatures');
    const colPublishedTitle = modalOverlay.querySelector('#rg-col-published-title');
    const colPublishedCount = modalOverlay.querySelector('#rg-col-published-count');
    const colBlockedTitle = modalOverlay.querySelector('#rg-col-blocked-title');
    const colBlockedCount = modalOverlay.querySelector('#rg-col-blocked-count');
    const auditTitle = modalOverlay.querySelector('#rg-audit-title');
    const exportBtn = modalOverlay.querySelector('#rg-btn-export-checklist');
    const copySummaryBtn = modalOverlay.querySelector('#rg-btn-copy-summary');

    // Bilingual GitHub Cheat Sheet fields
    const cheatTitle = modalOverlay.querySelector('#rg-cheat-title');
    const cheatPubTitle = modalOverlay.querySelector('#rg-cheat-public-title');
    const cheatPubDesc = modalOverlay.querySelector('#rg-cheat-public-desc');
    const cheatSecTitle = modalOverlay.querySelector('#rg-cheat-secret-title');
    const cheatSecDesc = modalOverlay.querySelector('#rg-cheat-secret-desc');
    const copyGhMdBtn = modalOverlay.querySelector('#rg-btn-copy-gh-md');
    const copyEnvBtn = modalOverlay.querySelector('#rg-btn-copy-env-tpl');

    if (cheatTitle) cheatTitle.textContent = t('rgCheatTitle', lang);
    if (cheatPubTitle) cheatPubTitle.textContent = t('rgCheatPublicTitle', lang);
    if (cheatPubDesc) cheatPubDesc.textContent = t('rgCheatPublicDesc', lang);
    if (cheatSecTitle) cheatSecTitle.textContent = t('rgCheatSecretTitle', lang);
    if (cheatSecDesc) cheatSecDesc.textContent = t('rgCheatSecretDesc', lang);
    if (copyGhMdBtn) copyGhMdBtn.textContent = t('rgCopyGithubMd', lang);
    if (copyEnvBtn) copyEnvBtn.textContent = t('rgCopyEnvTemplate', lang);

    if (statusBanner) {
      statusBanner.className = `rg-hero-banner ${isReady ? 'ready' : 'unlocked'}`;
      statusBanner.querySelector('#rg-hero-title').textContent = isReady
        ? t('rgHeroReadyTitle', lang)
        : t('rgHeroPreviewTitle', lang);
      statusBanner.querySelector('#rg-hero-desc').textContent = isReady
        ? t('rgHeroReadyDesc', lang)
        : t('rgHeroPreviewDesc', lang);
    }

    if (lockAllBtn) {
      lockAllBtn.textContent = isReady ? t('rgLockAllBtnReady', lang) : t('rgLockAllBtnFix', lang);
    }
    if (toggleCreaturesBtn) {
      toggleCreaturesBtn.textContent = t('rgToggleCreatures', lang);
    }
    if (colPublishedTitle) colPublishedTitle.textContent = t('rgColPublished', lang);
    if (colPublishedCount) colPublishedCount.textContent = `${publishedItems.length} ${t('rgCountFeatures', lang)}`;
    if (colBlockedTitle) colBlockedTitle.textContent = t('rgColBlocked', lang);
    if (colBlockedCount) colBlockedCount.textContent = `${gateItems.length} ${t('rgCountModules', lang)}`;
    if (auditTitle) auditTitle.textContent = t('rgAuditTitle', lang);
    if (exportBtn) exportBtn.textContent = t('rgExportChecklist', lang);
    if (copySummaryBtn) copySummaryBtn.textContent = t('rgCopySummary', lang);

    if (creaturesInfo) {
      creaturesInfo.textContent =
        snap.creaturesCount === 2 ? t('rgCreaturesTwo', lang) : t('rgCreaturesOne', lang);
    }

    if (publishedList) {
      publishedList.innerHTML = publishedItems
        .map(
          (item) => `
          <li class="rg-item rg-item-open">
            <div class="rg-item-head">
              <span class="rg-dot open"></span>
              <strong class="rg-item-title">${esc(item.displayLabel)}</strong>
              <span class="rg-tag open font-mono">${esc(t('rgTagPublic', lang))}</span>
            </div>
            <p class="rg-item-desc">${esc(item.displayDescription)}</p>
          </li>
        `
        )
        .join('');
    }

    if (blockedList) {
      blockedList.innerHTML = gateItems
        .map((gate) => {
          const unlocked = publicReleasePolicy.isFeatureUnlocked(gate.key);
          return `
          <li class="rg-item ${unlocked ? 'rg-item-preview' : 'rg-item-locked'}">
            <div class="rg-item-head">
              <span class="rg-dot ${unlocked ? 'preview' : 'locked'}"></span>
              <strong class="rg-item-title">${esc(gate.displayLabel)}</strong>
              <span class="rg-tag ${unlocked ? 'warn' : 'verified'} font-mono whitespace-nowrap shrink-0">
                ${unlocked ? esc(t('rgTagPreview', lang)) : esc(t('rgTagLocked', lang))}
              </span>
            </div>
            <p class="rg-item-desc">${esc(gate.displayDescription)}</p>
          </li>
        `;
        })
        .join('');
    }

    if (auditList) {
      auditList.innerHTML = audit.checks
        .map(
          (chk) => `
          <div class="rg-audit-row ${chk.passed ? 'pass' : 'warn'}">
            <span class="rg-audit-icon font-mono">${chk.passed ? 'PASS' : isEn ? 'WARN' : 'UWAGA'}</span>
            <div class="rg-audit-text">
              <strong>${esc(chk.label)}</strong>
              <span class="font-mono">${esc(chk.detail)}</span>
            </div>
          </div>
        `
        )
        .join('');
    }

    if (certHost) {
      certHost.innerHTML = renderCertificateCard(snap.latestCertificate, lang);
    }
  } else if (ownerPanel) {
    ownerPanel.innerHTML = renderOwnerTabContent(snap, lang);

    const authForm = ownerPanel.querySelector('#rg-owner-auth-form');
    if (authForm) {
      authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isBusyAction) return;
        const secretInput = ownerPanel.querySelector('#rg-owner-secret-input');
        const confirmInput = ownerPanel.querySelector('#rg-owner-secret-confirm');
        const secretVal = secretInput?.value || '';

        if (confirmInput && secretVal !== confirmInput.value) {
          ownerFormFeedback = {
            type: 'error',
            message: isEn ? 'Secrets do not match.' : 'Wpisane hasła nie są identyczne.'
          };
          renderModalBody();
          return;
        }

        isBusyAction = true;
        ownerFormFeedback = null;
        renderModalBody();

        const srv = publicReleasePolicy.getSnapshot().serverStatus;
        const res = srv.needsFirstRunClaim
          ? await publicReleasePolicy.claimOwnerSecret(secretVal)
          : await publicReleasePolicy.unlockOwnerWithSecret(secretVal);

        isBusyAction = false;
        if (!res.success) {
          ownerFormFeedback = {
            type: 'error',
            message: res.error || (isEn ? 'Owner authorization error.' : 'Błąd autoryzacji właściciela.')
          };
        } else {
          ownerFormFeedback = {
            type: 'ok',
            message: isEn
              ? 'Owner Zone unlocked (RAM-only Bearer session active).'
              : 'Odblokowano Strefę Właściciela (sesja Bearer RAM aktywna).'
          };
          if (onNotifyCb) {
            onNotifyCb(isEn ? 'Owner Zone unlocked.' : 'Strefa Właściciela odblokowana pomyślnie.');
          }
        }
        renderModalBody();
      });
    }

    ownerPanel.querySelectorAll('[data-owner-gate-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!publicReleasePolicy.isOwnerSessionAuthenticated()) return;
        const key = btn.getAttribute('data-owner-gate-key');
        if (!key) return;
        const currentlyUnlocked = publicReleasePolicy.isFeatureUnlocked(key);
        publicReleasePolicy.setGateUnlocked(key, !currentlyUnlocked);
        if (onNotifyCb) {
          onNotifyCb(
            !currentlyUnlocked
              ? isEn
                ? `Owner preview enabled for “${key}”.`
                : `Podgląd modułu „${key}” włączony w Strefie Właściciela.`
              : isEn
                ? `Module “${key}” returned to public lock.`
                : `Moduł „${key}” przywrócony do blokady publicznej.`
          );
        }
      });
    });

    ownerPanel.querySelector('#rg-btn-open-owner-setup')?.addEventListener('click', () => {
      import('../shop/commercePortalModal.js')
        .then((mod) => mod.createCommercePortalModal({ initialTab: 'owner_setup' }))
        .catch(() => {});
    });

    ownerPanel.querySelector('#rg-btn-owner-sign')?.addEventListener('click', async () => {
      const cert = await publicReleasePolicy.signPublicReleaseManifest();
      ownerFormFeedback = {
        type: 'ok',
        message: cert?.serverSeal
          ? isEn
            ? 'Signed release manifest (SHA-256 + ECDSA + server HMAC-SHA256).'
            : 'Podpisano manifest wydania (SHA-256 + ECDSA + HMAC-SHA256 serwera).'
          : isEn
            ? 'Signed release manifest with local SHA-256 + ECDSA certificate.'
            : 'Podpisano manifest lokalnym certyfikatem SHA-256 + ECDSA.'
      };
      if (onNotifyCb) onNotifyCb(ownerFormFeedback.message);
      renderModalBody();
    });

    ownerPanel.querySelector('#rg-btn-owner-backup')?.addEventListener('click', () => {
      const exported = publicReleasePolicy.exportOwnerPrivateSnapshotJson();
      if (exported) {
        ownerFormFeedback = {
          type: 'ok',
          message: isEn
            ? 'Downloaded private owner backup snapshot (JSON).'
            : 'Pobrano prywatny backup konfiguracji właściciela (JSON).'
        };
        if (onNotifyCb) onNotifyCb(ownerFormFeedback.message);
        renderModalBody();
      }
    });

    ownerPanel.querySelector('#rg-btn-owner-logout')?.addEventListener('click', async () => {
      await publicReleasePolicy.lockOwnerAndPublicRelease();
      await publicReleasePolicy.signPublicReleaseManifest();
      ownerFormFeedback = null;
      activeTab = 'public';
      if (onNotifyCb) {
        onNotifyCb(
          isEn
            ? 'Signed out of Owner Zone and locked app for public GitHub release.'
            : 'Wylogowano ze Strefy Właściciela i zablokowano aplikację pod publikację GitHub.'
        );
      }
      renderModalBody();
    });
  }
}

export function isReleaseGateOpen() {
  return Boolean(modalOverlay);
}

export function closeReleaseGateModal() {
  if (unsubscribePolicy) {
    unsubscribePolicy();
    unsubscribePolicy = null;
  }
  if (unsubscribeLang) {
    unsubscribeLang();
    unsubscribeLang = null;
  }
  if (modalOverlay) {
    modalOverlay.remove();
    modalOverlay = null;
  }
  ownerFormFeedback = null;
}

export function openReleaseGateModal({ onNotify, initialTab = 'public' } = {}) {
  if (typeof onNotify === 'function') {
    onNotifyCb = onNotify;
  }
  activeTab = initialTab === 'owner' ? 'owner' : 'public';
  closeReleaseGateModal();

  modalOverlay = document.createElement('div');
  modalOverlay.id = 'ekotone-release-gate-modal';
  modalOverlay.className = 'rg-modal-backdrop';
  modalOverlay.setAttribute('role', 'dialog');
  modalOverlay.setAttribute('aria-modal', 'true');
  modalOverlay.setAttribute('aria-label', t('rgTitle'));

  modalOverlay.innerHTML = `
    <div class="rg-modal-shell">
      <header class="rg-modal-header">
        <div class="rg-title-group">
          <div class="rg-kicker font-mono">${esc(t('rgKicker'))}</div>
          <h2 class="rg-modal-title">${esc(t('rgTitle'))}</h2>
        </div>
        <div class="rg-header-actions">
          <span id="rg-status-badge" class="rg-status-badge font-mono tabular-nums"></span>
          <button type="button" id="rg-btn-close" class="rg-close-btn whitespace-nowrap shrink-0" aria-label="${esc(t('rgClose'))}">${esc(t('rgClose'))}</button>
        </div>
      </header>

      <div class="rg-tabs" role="tablist">
        <button type="button" id="rg-tab-public" class="rg-tab-btn active whitespace-nowrap" role="tab" aria-selected="true">
          ${esc(t('rgTabPublic'))}
        </button>
        <button type="button" id="rg-tab-owner" class="rg-tab-btn whitespace-nowrap" role="tab" aria-selected="false">
          ${esc(t('rgTabOwner'))}
        </button>
      </div>

      <div class="rg-modal-body">
        <div id="rg-panel-public" class="rg-tab-panel">
          <section id="rg-status-banner" class="rg-hero-banner ready">
            <div class="rg-hero-copy">
              <h3 id="rg-hero-title"></h3>
              <p id="rg-hero-desc"></p>
              <div class="rg-creatures-line font-mono" id="rg-creatures-info"></div>
            </div>
            <div class="rg-hero-cta-group">
              <button type="button" id="rg-btn-lock-all" class="rg-lock-all-btn whitespace-nowrap shrink-0"></button>
              <button type="button" id="rg-btn-toggle-creatures" class="rg-sec-btn whitespace-nowrap shrink-0"></button>
            </div>
          </section>

          <section class="rg-cheat-card">
            <div class="rg-col-header">
              <h4 id="rg-cheat-title"></h4>
              <div class="rg-audit-actions">
                <button type="button" id="rg-btn-copy-gh-md" class="rg-sec-btn whitespace-nowrap shrink-0"></button>
                <button type="button" id="rg-btn-copy-env-tpl" class="rg-sec-btn whitespace-nowrap shrink-0"></button>
              </div>
            </div>
            <div class="rg-cheat-grid">
              <div class="rg-cheat-item">
                <strong id="rg-cheat-public-title" class="font-mono"></strong>
                <p id="rg-cheat-public-desc"></p>
              </div>
              <div class="rg-cheat-item">
                <strong id="rg-cheat-secret-title" class="font-mono"></strong>
                <p id="rg-cheat-secret-desc"></p>
              </div>
            </div>
          </section>

          <div class="rg-columns-grid">
            <section class="rg-column-card">
              <div class="rg-col-header">
                <h4 id="rg-col-published-title"></h4>
                <span id="rg-col-published-count" class="rg-col-count font-mono tabular-nums">${PUBLISHED_DEMO_ITEMS.length}</span>
              </div>
              <ul id="rg-published-list" class="rg-items-list"></ul>
            </section>

            <section class="rg-column-card">
              <div class="rg-col-header">
                <h4 id="rg-col-blocked-title"></h4>
                <span id="rg-col-blocked-count" class="rg-col-count font-mono tabular-nums">${PUBLIC_GATE_CATALOG.length}</span>
              </div>
              <ul id="rg-blocked-list" class="rg-items-list"></ul>
            </section>
          </div>

          <section class="rg-audit-section">
            <div class="rg-col-header">
              <h4 id="rg-audit-title"></h4>
              <div class="rg-audit-actions">
                <button type="button" id="rg-btn-export-checklist" class="rg-sec-btn whitespace-nowrap shrink-0"></button>
                <button type="button" id="rg-btn-copy-summary" class="rg-sec-btn whitespace-nowrap shrink-0"></button>
              </div>
            </div>
            <div id="rg-public-cert-host"></div>
            <div id="rg-audit-list" class="rg-audit-grid"></div>
          </section>
        </div>

        <div id="rg-panel-owner" class="rg-tab-panel" style="display:none;"></div>
      </div>
    </div>
  `;

  document.body.appendChild(modalOverlay);
  renderModalBody();

  publicReleasePolicy.fetchServerReleaseStatus().then(() => {
    renderModalBody();
  }).catch(() => {});

  unsubscribePolicy = publicReleasePolicy.subscribe(() => {
    renderModalBody();
  });

  unsubscribeLang = subscribeLang(() => {
    renderModalBody();
  });

  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeReleaseGateModal();
  });

  modalOverlay.querySelector('#rg-btn-close')?.addEventListener('click', closeReleaseGateModal);

  modalOverlay.querySelector('#rg-tab-public')?.addEventListener('click', () => {
    activeTab = 'public';
    renderModalBody();
  });

  modalOverlay.querySelector('#rg-tab-owner')?.addEventListener('click', () => {
    activeTab = 'owner';
    publicReleasePolicy.fetchServerReleaseStatus().finally(() => {
      renderModalBody();
    });
  });

  modalOverlay.querySelector('#rg-btn-lock-all')?.addEventListener('click', async () => {
    const isEn = getLang() === 'en';
    await publicReleasePolicy.lockOwnerAndPublicRelease();
    const cert = await publicReleasePolicy.signPublicReleaseManifest();
    if (onNotifyCb) {
      onNotifyCb(
        isEn
          ? `Locked all modules and signed clean public release (SHA-256: ${cert.clientSha256.slice(0, 12)}…).`
          : `Zablokowano wszystkie moduły i podpisano czystą edycję publiczną (SHA-256: ${cert.clientSha256.slice(0, 12)}…).`
      );
    }
  });

  modalOverlay.querySelector('#rg-btn-toggle-creatures')?.addEventListener('click', () => {
    const isEn = getLang() === 'en';
    const count = publicReleasePolicy.toggleCreaturesCount();
    if (onNotifyCb) {
      onNotifyCb(
        count === 2
          ? isEn
            ? 'Activated 2 Creatures: Ekotone + Mini Puffik on stage.'
            : 'Aktywowano 2 Stworki: Ekotone + Mały Puffik na scenie.'
          : isEn
            ? 'Activated 1 Creature: main Ekotone only on stage.'
            : 'Aktywowano 1 Stworka: na scenie pozostał tylko główny Ekotone.'
      );
    }
  });

  modalOverlay.querySelector('#rg-btn-copy-gh-md')?.addEventListener('click', async () => {
    const isEn = getLang() === 'en';
    const md = getGithubSecurityMarkdownSnippet();
    try {
      await navigator.clipboard?.writeText(md);
      if (onNotifyCb) {
        onNotifyCb(
          isEn
            ? 'Copied concise bilingual PL/EN GitHub Markdown block to clipboard.'
            : 'Skopiowano zwięzły dwujęzyczny blok PL/EN pod GitHub (.md) do schowka.'
        );
      }
    } catch {
      if (onNotifyCb) {
        onNotifyCb(isEn ? 'Clipboard unavailable in this context.' : 'Schowek niedostępny w tym kontekście.');
      }
    }
  });

  modalOverlay.querySelector('#rg-btn-copy-env-tpl')?.addEventListener('click', async () => {
    const isEn = getLang() === 'en';
    const tpl = getEnvTemplateSnippet();
    try {
      await navigator.clipboard?.writeText(tpl);
      if (onNotifyCb) {
        onNotifyCb(
          isEn
            ? 'Copied safe .env template (PL/EN comments, zero secrets) to clipboard.'
            : 'Skopiowano bezpieczny szablon .env (PL/EN, bez kluczy) do schowka.'
        );
      }
    } catch {
      if (onNotifyCb) {
        onNotifyCb(isEn ? 'Clipboard unavailable in this context.' : 'Schowek niedostępny w tym kontekście.');
      }
    }
  });

  modalOverlay.querySelector('#rg-btn-export-checklist')?.addEventListener('click', () => {
    const isEn = getLang() === 'en';
    publicReleasePolicy.exportSanitizedChecklistJson();
    if (onNotifyCb) {
      onNotifyCb(
        isEn
          ? 'Downloaded sanitized GitHub release checklist report (JSON).'
          : 'Pobrano bezpieczny raport checklisty wydania GitHub (JSON).'
      );
    }
  });

  modalOverlay.querySelector('#rg-btn-copy-summary')?.addEventListener('click', async () => {
    const lang = getLang();
    const isEn = lang === 'en';
    const snap = publicReleasePolicy.getSnapshot();
    const cert = snap.latestCertificate;
    const pubList = getPublishedDemoItems(lang);
    const gateList = getPublicGateCatalog(lang);
    const lines = [
      '# Ekotone 3D — Public GitHub Release Checklist',
      `${isEn ? 'Public lock status' : 'Status blokady publicznej'}: ${snap.publicLockActive ? 'ACTIVE (SAFE)' : 'DISABLED'}`,
      `${isEn ? 'Audit score' : 'Wynik audytu'}: ${snap.audit.score}`,
      cert ? `SHA-256: ${cert.clientSha256}` : 'SHA-256: unsigned',
      isEn ? 'Published publicly:' : 'Publikowane publicznie:',
      ...pubList.map((i) => `- [PUBLIC] ${i.displayLabel}`),
      isEn ? 'Blocked:' : 'Zablokowane:',
      ...gateList.map(
        (g) => `- [${publicReleasePolicy.isFeatureUnlocked(g.key) ? 'PREVIEW' : 'LOCKED'}] ${g.displayLabel}`
      )
    ].join('\n');
    try {
      await navigator.clipboard?.writeText(lines);
      if (onNotifyCb) {
        onNotifyCb(
          isEn
            ? 'Copied GitHub release readiness summary to clipboard.'
            : 'Skopiowano podsumowanie gotowości GitHub do schowka.'
        );
      }
    } catch {
      if (onNotifyCb) {
        onNotifyCb(
          isEn
            ? 'Could not copy to clipboard — use Download Report JSON.'
            : 'Nie udało się skopiować do schowka — użyj przycisku Pobierz Raport JSON.'
        );
      }
    }
  });
}
