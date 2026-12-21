// Portal sprzedaży, przelewów tradycyjnych, konta klienta i panelu administratora Ekotone 3D.
// Bezpieczna konstrukcja DOM (wyłącznie createElement / textContent — brak wstrzykiwania HTML).
// Tokeny sesji są trzymane wyłącznie w pamięci RAM (nigdy w localStorage).
import { renderOwnerSetupPanel } from './ownerSetupPanel.js';
import { publicReleasePolicy } from '../config/publicReleasePolicy.js';

/** @type {string | null} */
let inMemoryCustomerToken = null;
/** @type {any} */
let cachedCatalog = null;
let cachedCatalogAt = 0;

/**
 * @param {number} minor
 * @param {string} [currency]
 */
function formatMoney(minor, currency = 'PLN') {
  return `${(minor / 100).toFixed(2).replace('.', ',')} ${currency}`;
}

/**
 * @param {string} tag
 * @param {string} [text]
 * @param {string} [css]
 */
function el(tag, text, css) {
  const node = document.createElement(tag);
  if (typeof text === 'string') node.textContent = text;
  if (css) node.style.cssText = css;
  return node;
}

/**
 * @typedef {{ initialTab?: 'tiers' | 'order' | 'account' | 'admin' | 'owner_setup', onClose?: () => void }} CommerceModalOptions
 */

/**
 * @param {CommerceModalOptions | (() => void)} [optionsOrOnClose]
 */
export function createCommercePortalModal(optionsOrOnClose) {
  const opts = typeof optionsOrOnClose === 'function' ? { onClose: optionsOrOnClose } : (optionsOrOnClose || {});
  const onClose = opts.onClose;
  const existing = document.getElementById('ekotone-commerce-portal-modal');
  if (existing) {
    existing.remove();
  }

  const overlay = el(
    'div',
    undefined,
    'position:fixed;inset:0;background:rgba(5,7,12,0.9);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,sans-serif;backdrop-filter:blur(8px);'
  );
  overlay.id = 'ekotone-commerce-portal-modal';
  overlay.className = 'ekotone-commerce-portal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Ekotone 3D — Licencje i EKOTONE OWNER SETUP');

  const card = el(
    'div',
    undefined,
    'background:#0f172a;border:1px solid #334155;border-radius:16px;width:100%;max-width:960px;max-height:92vh;display:flex;flex-direction:column;color:#f8fafc;box-shadow:0 25px 50px -12px rgba(0,0,0,0.8);overflow:hidden;'
  );

  // Header
  const header = el(
    'div',
    undefined,
    'display:flex;justify-content:space-between;align-items:center;padding:18px 24px;border-bottom:1px solid #1e293b;background:#0b1220;'
  );
  const titleWrap = el('div');
  const title = el('h2', 'Ekotone 3D — Licencje, Przelewy i Konto', 'margin:0;font-size:19px;color:#f8fafc;');
  const sub = el(
    'div',
    'NO PAYMENT PROOF → NO LICENSE · Sesje wyłącznie w RAM · Hasło właściciela z Secrets.',
    'margin-top:4px;font-size:12px;color:#94a3b8;'
  );
  titleWrap.append(title, sub);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.id = 'commerce-portal-close-btn';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Zamknij portal licencji');
  closeBtn.style.cssText = 'background:none;border:none;color:#cbd5e1;font-size:26px;cursor:pointer;min-width:48px;min-height:48px;';
  header.append(titleWrap, closeBtn);

  // Banner status
  const statusBanner = el(
    'div',
    'Ładowanie statusu sprzedaży z serwera...',
    'padding:10px 24px;background:#451a03;border-bottom:1px solid #b45309;color:#fef3c7;font-size:12px;font-weight:600;'
  );

  // Tabs
  const tabBar = el('div', undefined, 'display:flex;gap:4px;padding:10px 24px;border-bottom:1px solid #1e293b;background:#0b1220;flex-wrap:wrap;');
  const body = el('div', undefined, 'padding:20px 24px;overflow-y:auto;flex:1;');

  const validTabs = new Set(['tiers', 'order', 'account', 'admin', 'owner_setup']);
  /** @type {'tiers' | 'order' | 'account' | 'admin' | 'owner_setup'} */
  let activeTab = opts.initialTab && validTabs.has(opts.initialTab) ? opts.initialTab : 'tiers';
  /** @type {any} */
  let catalog = Date.now() - cachedCatalogAt < 15000 ? cachedCatalog : null;
  /** @type {string} */
  let selectedTierId = 'PROFESSIONAL';
  /** @type {string} */
  let selectedCycle = 'perpetual';
  /** @type {any} */
  let lastOrder = null;

  /** @type {Array<{ id: 'tiers' | 'order' | 'account' | 'admin' | 'owner_setup', label: string, btn: HTMLButtonElement }>} */
  const tabButtons = [];

  function getActiveOwnerToken() {
    return publicReleasePolicy.getOwnerToken();
  }

  function syncTabStyles() {
    for (const t of tabButtons) {
      const isAct = t.id === activeTab;
      t.btn.style.cssText = `padding:10px 16px;min-height:44px;border-radius:8px;border:1px solid ${isAct ? '#38bdf8' : '#334155'};background:${isAct ? '#0c4a6e' : '#1e293b'};color:${isAct ? '#e0f2fe' : '#cbd5e1'};cursor:pointer;font-size:13px;font-weight:600;`;
    }
  }

  /** @param {'tiers' | 'order' | 'account' | 'admin' | 'owner_setup'} id */
  function switchTab(id) {
    activeTab = id;
    syncTabStyles();
    renderBody();
  }

  for (const def of /** @type {const} */ ([
    { id: 'tiers', label: 'Oferta i Licencje' },
    { id: 'order', label: 'Zamówienie / Przelew' },
    { id: 'account', label: 'Moje Konto' },
    { id: 'admin', label: 'Panel Administratora' },
    { id: 'owner_setup', label: '🔐 Właściciel · EKOTONE OWNER SETUP' }
  ])) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = `commerce-tab-${def.id}`;
    b.textContent = def.label;
    b.addEventListener('click', () => switchTab(def.id));
    tabBar.appendChild(b);
    tabButtons.push({ id: def.id, label: def.label, btn: b });
  }
  syncTabStyles();

  /**
   * Przyjazne logowanie hasłem właściciela (ADMIN_UNLOCK_SECRET) bez kopiowania surowych tokenów.
   * @param {HTMLElement} container
   * @param {string} headingText
   * @param {() => void} onAuthenticated
   */
  function renderOwnerPasswordLoginCard(container, headingText, onAuthenticated) {
    const srv = publicReleasePolicy.getSnapshot().serverStatus;
    const cardBox = el(
      'div',
      undefined,
      'background:#1e293b;border:1px solid #334155;border-radius:12px;padding:18px;max-width:560px;display:grid;gap:12px;'
    );
    cardBox.appendChild(el('h3', headingText, 'margin:0;font-size:16px;color:#fbbf24;'));

    const missingSigning = srv.reachable && srv.publicReleaseMode && !srv.sessionSigningAvailable;
    const missingAdminSecret = srv.reachable && srv.publicReleaseMode && !srv.hasEnvSecret;

    if (missingSigning || missingAdminSecret) {
      const warnBox = el(
        'div',
        undefined,
        'background:#451a03;border:1px solid #d97706;border-radius:10px;padding:12px;color:#fef3c7;font-size:12.5px;line-height:1.55;display:grid;gap:6px;'
      );
      warnBox.appendChild(
        el(
          'strong',
          'Wymagane 2 wpisy w panelu Secrets w AI Studio (bez tego logowanie jest bezpiecznie zablokowane):'
        )
      );
      if (missingSigning) {
        warnBox.appendChild(
          el('div', '1. SESSION_SIGNING_SECRET — wklej ze schowka (Ctrl+V) wartość wygenerowaną wcześniej w PowerShell.')
        );
      }
      if (missingAdminSecret) {
        warnBox.appendChild(
          el('div', '2. ADMIN_UNLOCK_SECRET — wpisz wymyślone przez siebie hasło właściciela (minimum 6 znaków).')
        );
      }
      warnBox.appendChild(
        el('div', 'Po zapisaniu w Secrets odśwież podgląd aplikacji i wpisz swoje hasło poniżej.', 'color:#fde68a;')
      );
      cardBox.appendChild(warnBox);
    } else {
      const helperTxt = srv.needsFirstRunClaim
        ? 'Wpisz i potwierdź jednorazowe hasło właściciela (zostanie zaszyfrowane w pamięci RAM serwera).'
        : 'Wpisz swoje hasło właściciela ustawione jako ADMIN_UNLOCK_SECRET w AI Studio Secrets.';
      cardBox.appendChild(el('p', helperTxt, 'margin:0;font-size:13px;color:#cbd5e1;line-height:1.5;'));
    }

    const form = document.createElement('form');
    form.id = 'commerce-owner-login-form';
    form.style.cssText = 'display:grid;gap:10px;';

    const passInput = document.createElement('input');
    passInput.id = 'commerce-owner-password-input';
    passInput.type = 'password';
    passInput.autocomplete = 'off';
    passInput.minLength = 6;
    passInput.required = true;
    passInput.placeholder = srv.needsFirstRunClaim
      ? 'Ustaw hasło właściciela (min. 6 znaków)'
      : 'Wpisz swoje hasło właściciela...';
    passInput.style.cssText = 'padding:12px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #475569;font-size:14px;';
    form.appendChild(passInput);

    /** @type {HTMLInputElement | null} */
    let confirmInput = null;
    if (srv.needsFirstRunClaim) {
      confirmInput = document.createElement('input');
      confirmInput.id = 'commerce-owner-password-confirm';
      confirmInput.type = 'password';
      confirmInput.autocomplete = 'off';
      confirmInput.minLength = 6;
      confirmInput.required = true;
      confirmInput.placeholder = 'Powtórz hasło właściciela...';
      confirmInput.style.cssText = 'padding:12px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #475569;font-size:14px;';
      form.appendChild(confirmInput);
    }

    const msgLine = el('div', '', 'font-size:12.5px;min-height:18px;');

    const submitBtn = document.createElement('button');
    submitBtn.id = 'commerce-owner-login-btn';
    submitBtn.type = 'submit';
    submitBtn.textContent = srv.needsFirstRunClaim ? 'Ustanów hasło i wejdź' : 'Zaloguj właściciela';
    submitBtn.style.cssText = 'padding:12px 16px;min-height:48px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;font-size:14px;';
    form.append(submitBtn, msgLine);

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const secretVal = passInput.value;
      if (confirmInput && secretVal !== confirmInput.value) {
        msgLine.textContent = 'Wpisane hasła nie są identyczne.';
        msgLine.style.color = '#fca5a5';
        return;
      }
      submitBtn.disabled = true;
      msgLine.textContent = 'Weryfikacja hasła na serwerze...';
      msgLine.style.color = '#94a3b8';

      const currentSrv = await publicReleasePolicy.fetchServerReleaseStatus();
      const res = currentSrv.needsFirstRunClaim
        ? await publicReleasePolicy.claimOwnerSecret(secretVal)
        : await publicReleasePolicy.unlockOwnerWithSecret(secretVal);

      submitBtn.disabled = false;
      if (!res.success) {
        msgLine.textContent = res.error || 'Nie udało się zalogować.';
        msgLine.style.color = '#fca5a5';
        return;
      }
      statusBanner.textContent = 'Zalogowano jako właściciel (sesja HMAC w pamięci RAM).';
      statusBanner.style.background = '#064e3b';
      onAuthenticated();
    });

    cardBox.appendChild(form);
    container.appendChild(cardBox);
    requestAnimationFrame(() => {
      try { passInput.focus({ preventScroll: true }); } catch {}
    });
  }

  /**
   * @param {HTMLElement} container
   * @param {() => void} onLogoutDone
   */
  function appendOwnerSessionBar(container, onLogoutDone) {
    const bar = el(
      'div',
      undefined,
      'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;background:#064e3b;border:1px solid #10b981;border-radius:10px;margin-bottom:14px;font-size:12px;color:#d1fae5;'
    );
    bar.appendChild(el('span', 'Sesja właściciela aktywna (wyłącznie RAM · bezpieczne wylogowanie usuwa klucz sesji).'));
    const logoutBtn = document.createElement('button');
    logoutBtn.id = 'commerce-owner-logout-btn';
    logoutBtn.type = 'button';
    logoutBtn.textContent = 'Wyloguj właściciela';
    logoutBtn.style.cssText = 'padding:8px 14px;min-height:44px;border-radius:8px;border:1px solid #6ee7b7;background:#065f46;color:#ecfdf5;font-weight:600;cursor:pointer;';
    logoutBtn.addEventListener('click', async () => {
      await publicReleasePolicy.lockOwnerAndPublicRelease();
      statusBanner.textContent = 'Wylogowano ze strefy właściciela.';
      statusBanner.style.background = '#451a03';
      onLogoutDone();
    });
    bar.appendChild(logoutBtn);
    container.appendChild(bar);
  }

  function renderTiers() {
    body.replaceChildren();
    if (!catalog) {
      body.appendChild(el('p', 'Brak odpowiedzi z /api/commerce/catalog.', 'color:#fca5a5;'));
      return;
    }
    const taxNote = el('p', String(catalog.product?.taxNote || ''), 'font-size:12px;color:#cbd5e1;background:#1e293b;padding:12px;border-radius:8px;margin:0 0 16px 0;');
    body.appendChild(taxNote);

    const grid = el('div', undefined, 'display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;');
    for (const tier of catalog.tiers || []) {
      const box = el(
        'div',
        undefined,
        'background:#1e293b;border:1px solid #334155;border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:10px;'
      );
      box.appendChild(el('h3', String(tier.name), 'margin:0;font-size:16px;color:#38bdf8;'));
      box.appendChild(el('p', String(tier.tagline), 'margin:0;font-size:12px;color:#cbd5e1;line-height:1.45;'));
      const comm = el(
        'div',
        tier.commercialUse ? 'Użytek komercyjny: TAK' : 'Użytek komercyjny: NIE (prywatny)',
        `font-size:11px;font-weight:700;color:${tier.commercialUse ? '#6ee7b7' : '#fcd34d'};`
      );
      box.appendChild(comm);

      const ul = el('ul', undefined, 'margin:0;padding-left:18px;font-size:12px;color:#e2e8f0;line-height:1.5;flex:1;');
      for (const feat of tier.features || []) {
        ul.appendChild(el('li', String(feat)));
      }
      box.appendChild(ul);

      if (tier.autoOrderAllowed) {
        const perp = tier.billingCycles?.perpetual;
        const ann = tier.billingCycles?.annual;
        if (perp) box.appendChild(el('div', `Wieczysta: ${formatMoney(perp.amountMinor)}`, 'font-size:13px;font-weight:700;'));
        if (ann) box.appendChild(el('div', `Roczna: ${formatMoney(ann.amountMinor)} / rok`, 'font-size:12px;color:#94a3b8;'));

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = `Wybierz ${tier.name}`;
        btn.style.cssText = 'margin-top:6px;padding:10px 12px;min-height:44px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:600;cursor:pointer;font-size:13px;';
        btn.addEventListener('click', () => {
          selectedTierId = tier.id;
          selectedCycle = 'perpetual';
          switchTab('order');
        });
        box.appendChild(btn);
      } else {
        const est = tier.annualEstimateFromMinor
          ? `Wycena indywidualna (orientacyjnie od ${formatMoney(tier.annualEstimateFromMinor)} / rok)`
          : 'Wycena indywidualna';
        box.appendChild(el('div', est, 'font-size:12px;color:#fde68a;font-weight:600;'));
        const mail = document.createElement('a');
        mail.href = `mailto:${catalog.product?.ownerContactEmail || 'znakhumbledrummer@gmail.com'}`;
        mail.textContent = 'Kontakt w sprawie oferty';
        mail.style.cssText = 'display:block;text-align:center;padding:10px;border-radius:8px;border:1px solid #475569;color:#e2e8f0;text-decoration:none;font-size:12px;';
        box.appendChild(mail);
      }
      grid.appendChild(box);
    }
    body.appendChild(grid);
  }

  function renderOrder() {
    body.replaceChildren();
    if (!catalog) {
      body.appendChild(el('p', 'Brak katalogu.', 'color:#fca5a5;'));
      return;
    }
    if (!catalog.ordersAcceptedNow) {
      const blocked = el(
        'div',
        'Składanie zamówień jest aktualnie WYŁĄCZONE (PUBLIC_SALES_ENABLED=false, COMMERCE_LOCAL_MODE=false). Ten widok działa wyłącznie jako podgląd architektury.',
        'background:#451a03;border:1px solid #d97706;color:#fef3c7;padding:14px;border-radius:10px;font-size:13px;margin-bottom:16px;'
      );
      body.appendChild(blocked);
    }

    const form = document.createElement('form');
    form.style.cssText = 'display:grid;gap:12px;max-width:560px;';

    const tierSel = document.createElement('select');
    tierSel.style.cssText = 'padding:10px;border-radius:8px;background:#1e293b;color:#f8fafc;border:1px solid #334155;';
    for (const t of catalog.tiers || []) {
      if (!t.autoOrderAllowed) continue;
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      if (t.id === selectedTierId) opt.selected = true;
      tierSel.appendChild(opt);
    }

    const cycleSel = document.createElement('select');
    cycleSel.style.cssText = 'padding:10px;border-radius:8px;background:#1e293b;color:#f8fafc;border:1px solid #334155;';
    for (const [k, label] of [
      ['perpetual', 'Wieczysta (12 mies. aktualizacji)'],
      ['annual', 'Roczna'],
      ['monthly', 'Miesięczna']
    ]) {
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = label;
      if (k === selectedCycle) opt.selected = true;
      cycleSel.appendChild(opt);
    }

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.required = true;
    nameInput.placeholder = 'Imię i nazwisko lub nazwa firmy';
    nameInput.style.cssText = 'padding:10px;border-radius:8px;background:#1e293b;color:#f8fafc;border:1px solid #334155;';

    const emailInput = document.createElement('input');
    emailInput.type = 'email';
    emailInput.required = true;
    emailInput.placeholder = 'Adres e-mail do licencji i konta';
    emailInput.style.cssText = 'padding:10px;border-radius:8px;background:#1e293b;color:#f8fafc;border:1px solid #334155;';

    const termsWrap = el('label', undefined, 'display:flex;gap:8px;align-items:flex-start;font-size:12px;color:#cbd5e1;');
    const termsChk = document.createElement('input');
    termsChk.type = 'checkbox';
    termsChk.required = true;
    termsWrap.append(termsChk, el('span', `Akceptuję roboczy regulamin sprzedaży i licencję (wersja ${catalog.termsVersion}).`));

    const consentWrap = el('label', undefined, 'display:flex;gap:8px;align-items:flex-start;font-size:12px;color:#cbd5e1;');
    const consentChk = document.createElement('input');
    consentChk.type = 'checkbox';
    consentWrap.append(
      consentChk,
      el('span', 'Opcjonalnie (art. 38 ust. 1 pkt 13 ustawy o prawach konsumenta): żądam rozpoczęcia dostarczania treści cyfrowych przed upływem 14 dni i przyjmuję do wiadomości utratę prawa odstąpienia po rozpoczęciu spełniania świadczenia.')
    );

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.textContent = 'Utwórz zamówienie (PENDING_PAYMENT)';
    submitBtn.disabled = !catalog.ordersAcceptedNow;
    submitBtn.style.cssText = `padding:12px 16px;min-height:48px;border-radius:8px;border:none;background:${catalog.ordersAcceptedNow ? '#0284c7' : '#334155'};color:#fff;font-weight:700;cursor:${catalog.ordersAcceptedNow ? 'pointer' : 'not-allowed'};`;

    const msgBox = el('div', '', 'font-size:13px;');

    form.append(
      el('label', 'Poziom licencji', 'font-size:12px;color:#94a3b8;'),
      tierSel,
      el('label', 'Cykl rozliczeniowy', 'font-size:12px;color:#94a3b8;'),
      cycleSel,
      el('label', 'Nabywca', 'font-size:12px;color:#94a3b8;'),
      nameInput,
      el('label', 'Adres e-mail', 'font-size:12px;color:#94a3b8;'),
      emailInput,
      termsWrap,
      consentWrap,
      submitBtn,
      msgBox
    );

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      msgBox.textContent = 'Tworzenie zamówienia...';
      msgBox.style.color = '#94a3b8';
      const resp = await fetch('/api/commerce/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tierId: tierSel.value,
          billingCycle: cycleSel.value,
          customerName: nameInput.value,
          customerEmail: emailInput.value,
          acceptedTermsVersion: catalog.termsVersion,
          acceptDigitalImmediateConsent: consentChk.checked
        })
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.success) {
        msgBox.textContent = `Błąd: ${json.error || resp.status}`;
        msgBox.style.color = '#fca5a5';
        return;
      }
      lastOrder = json.order;
      if (json.customerToken) {
        inMemoryCustomerToken = json.customerToken;
      }
      renderOrder();
    });

    body.appendChild(form);

    if (lastOrder) {
      const box = el(
        'div',
        undefined,
        'margin-top:20px;background:#1e293b;border:1px solid #38bdf8;border-radius:12px;padding:16px;font-size:13px;line-height:1.6;'
      );
      box.appendChild(el('h3', `Zamówienie ${lastOrder.orderId} — ${lastOrder.status}`, 'margin:0 0 8px 0;color:#38bdf8;font-size:15px;'));
      box.appendChild(el('div', `Kwota: ${formatMoney(lastOrder.amountMinor, lastOrder.currency)}`));
      box.appendChild(el('div', `Tytuł przelewu: ${lastOrder.transferTitle}`));
      box.appendChild(el('div', `Termin płatności: ${lastOrder.paymentDeadline}`));
      const pi = lastOrder.paymentInstructions;
      if (pi) {
        box.appendChild(el('div', `Status konta bankowego: ${pi.status}`));
        if (pi.configured) {
          box.appendChild(el('div', `Odbiorca: ${pi.beneficiaryName}`));
          box.appendChild(el('div', `IBAN: ${pi.iban}`));
          if (pi.swift) box.appendChild(el('div', `SWIFT: ${pi.swift}`));
        } else {
          box.appendChild(el('div', pi.notice, 'color:#fde68a;margin-top:6px;'));
        }
      }
      if (lastOrder.status === 'PENDING_PAYMENT' && inMemoryCustomerToken) {
        const revBtn = document.createElement('button');
        revBtn.type = 'button';
        revBtn.textContent = 'Zgłoś wykonanie przelewu (PAYMENT_REVIEW)';
        revBtn.style.cssText = 'margin-top:12px;padding:10px 14px;min-height:44px;border-radius:8px;border:none;background:#d97706;color:#fff;font-weight:600;cursor:pointer;';
        revBtn.addEventListener('click', async () => {
          const r = await fetch(`/api/commerce/orders/${encodeURIComponent(lastOrder.orderId)}/payment-review`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${inMemoryCustomerToken}`
            },
            body: JSON.stringify({ customerNote: 'Zgłoszenie klienta z portalu.' })
          });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.success) {
            lastOrder = j.order;
            renderOrder();
          }
        });
        box.appendChild(revBtn);
      }
      body.appendChild(box);
    }
  }

  async function renderAccount() {
    body.replaceChildren();
    body.appendChild(el('h3', 'MOJE KONTO → ZAMÓWIENIA → LICENCJE → POBIERANIE', 'margin:0 0 12px 0;font-size:15px;color:#38bdf8;'));
    if (!inMemoryCustomerToken) {
      body.appendChild(
        el(
          'p',
          'Brak aktywnej sesji klienta w pamięci RAM. Utwórz zamówienie w zakładce „Zamówienie / Przelew”, aby uzyskać podgląd zamówienia i licencji (dane innych klientów są izolowane po stronie serwera).',
          'color:#cbd5e1;font-size:13px;'
        )
      );
      return;
    }
    const resp = await fetch('/api/commerce/account', {
      headers: { Authorization: `Bearer ${inMemoryCustomerToken}` }
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || !json.success) {
      body.appendChild(el('p', `Brak dostępu: ${json.error || resp.status}`, 'color:#fca5a5;'));
      return;
    }
    body.appendChild(el('div', `Konto: ${json.email}`, 'font-size:13px;color:#94a3b8;margin-bottom:12px;'));

    body.appendChild(el('h4', `Zamówienia (${json.orders.length})`, 'margin:12px 0 6px 0;font-size:14px;'));
    for (const o of json.orders) {
      body.appendChild(
        el('div', `${o.orderId} · ${o.tierName} · ${formatMoney(o.amountMinor, o.currency)} · ${o.status} · tytuł: ${o.transferTitle}`, 'padding:10px;background:#1e293b;border-radius:8px;margin-bottom:6px;font-size:12px;')
      );
    }

    body.appendChild(el('h4', `Licencje (${json.licenses.length})`, 'margin:14px 0 6px 0;font-size:14px;'));
    for (const l of json.licenses) {
      body.appendChild(
        el('div', `${l.licenseId} · ${l.licenseKey} · ${l.tierName} · ${l.status} · urządzenia: ${l.activatedDevices.length}/${l.maxDevices}`, 'padding:10px;background:#1e293b;border-radius:8px;margin-bottom:6px;font-size:12px;')
      );
    }

    body.appendChild(el('h4', `Pobieranie (${json.downloads.length})`, 'margin:14px 0 6px 0;font-size:14px;'));
    for (const d of json.downloads) {
      const row = el('div', undefined, 'padding:10px;background:#1e293b;border-radius:8px;margin-bottom:6px;font-size:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;');
      row.appendChild(el('span', `${d.packageName} (${d.artifactStatus})`));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Pobierz manifest licencji';
      btn.style.cssText = 'padding:8px 12px;min-height:44px;border-radius:6px;border:none;background:#059669;color:#fff;font-weight:600;cursor:pointer;';
      btn.addEventListener('click', async () => {
        const tr = await fetch('/api/commerce/downloads/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${inMemoryCustomerToken}`
          },
          body: JSON.stringify({ licenseId: d.licenseId, packageId: d.packageId })
        });
        const tj = await tr.json().catch(() => ({}));
        if (tr.ok && tj.downloadUrl) {
          window.open(tj.downloadUrl, '_blank', 'noopener');
        }
      });
      row.appendChild(btn);
      body.appendChild(row);
    }
  }

  async function renderAdmin() {
    body.replaceChildren();
    const ownerToken = getActiveOwnerToken();
    if (!ownerToken) {
      renderOwnerPasswordLoginCard(body, 'Logowanie do Panelu Administratora', () => {
        void renderAdmin();
      });
      return;
    }

    appendOwnerSessionBar(body, () => {
      void renderAdmin();
    });
    body.appendChild(el('h3', 'Panel Administratora — Zamówienia i Licencje', 'margin:0 0 12px 0;font-size:15px;color:#fbbf24;'));

    const out = el('div', 'Ładowanie danych zamówień...', 'margin-top:8px;font-size:12px;');
    body.appendChild(out);

    const loadOverview = async () => {
      const tok = getActiveOwnerToken();
      if (!tok) {
        void renderAdmin();
        return;
      }
      const resp = await fetch('/api/commerce/admin/overview', {
        headers: { Authorization: `Bearer ${tok}` }
      });
      const json = await resp.json().catch(() => ({}));
      out.replaceChildren();
      if (!resp.ok || !json.success) {
        out.appendChild(el('p', `Odmowa dostępu (${resp.status}): ${json.error || ''}`, 'color:#fca5a5;'));
        return;
      }
      out.appendChild(
        el(
          'div',
          `Zamówienia: ${json.totalOrders} · Oczekujące: ${json.pendingPayment} · Do weryfikacji: ${json.paymentReview} · Wydane: ${json.paidAndAvailable} · Zwroty: ${json.refunded} · Kolejka e-mail (lokalna): ${json.totalEmailsQueued || 0}`,
          'margin-bottom:12px;color:#e2e8f0;'
        )
      );
      for (const o of json.orders || []) {
        const cardRow = el('div', undefined, 'padding:10px;background:#1e293b;border:1px solid #334155;border-radius:8px;margin-bottom:8px;display:grid;gap:6px;');
        cardRow.appendChild(el('div', `${o.orderId} · ${o.customerEmail} · ${formatMoney(o.amountMinor, o.currency)} · ${o.status} · tytuł: ${o.transferTitle}`));
        if (o.status === 'PENDING_PAYMENT' || o.status === 'PAYMENT_REVIEW') {
          const actRow = el('div', undefined, 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;');
          const refIn = document.createElement('input');
          refIn.type = 'text';
          refIn.placeholder = 'Numer referencyjny przelewu z banku';
          refIn.style.cssText = 'padding:8px;border-radius:6px;background:#0f172a;color:#f8fafc;border:1px solid #475569;min-width:220px;';
          const confBtn = document.createElement('button');
          confBtn.type = 'button';
          confBtn.textContent = 'Potwierdź wpływ i wydaj licencję';
          confBtn.style.cssText = 'padding:8px 12px;min-height:44px;border-radius:6px;border:none;background:#059669;color:#fff;font-weight:600;cursor:pointer;';
          confBtn.addEventListener('click', async () => {
            const cr = await fetch(`/api/commerce/admin/orders/${encodeURIComponent(o.orderId)}/confirm-payment`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
              body: JSON.stringify({
                receivedAmountMinor: o.amountMinor,
                currency: o.currency,
                bankReference: refIn.value
              })
            });
            const cj = await cr.json().catch(() => ({}));
            if (!cr.ok || !cj.success) {
              statusBanner.textContent = `Błąd potwierdzania: ${cj.error || cr.status}`;
              return;
            }
            statusBanner.textContent = `Potwierdzono przelew dla ${o.orderId} — wydano licencję.`;
            await loadOverview();
          });
          actRow.append(refIn, confBtn);
          cardRow.appendChild(actRow);
        }
        out.appendChild(cardRow);
      }

      if (Array.isArray(json.emailOutbox) && json.emailOutbox.length > 0) {
        out.appendChild(el('h4', `Kolejka e-mail (${json.emailOutbox.length}, tryb LOCAL_OUTBOX_NO_SMTP)`, 'margin:14px 0 6px 0;font-size:13px;color:#38bdf8;'));
        for (const msg of json.emailOutbox.slice(0, 10)) {
          out.appendChild(el('div', `${msg.template} → ${msg.to} · ${msg.subject}`, 'padding:8px;background:#0f172a;border:1px solid #334155;border-radius:6px;margin-bottom:4px;font-size:11px;'));
        }
      }
    };

    await loadOverview();
  }

  async function renderOwnerSetup() {
    body.replaceChildren();
    const ownerToken = getActiveOwnerToken();
    if (!ownerToken) {
      renderOwnerPasswordLoginCard(body, 'Zaloguj się, aby otworzyć EKOTONE OWNER SETUP', () => {
        void renderOwnerSetup();
      });
      return;
    }

    const panelHost = el('div');
    appendOwnerSessionBar(body, () => {
      void renderOwnerSetup();
    });
    body.appendChild(panelHost);

    await renderOwnerSetupPanel(panelHost, ownerToken, (msg, isErr) => {
      statusBanner.textContent = msg;
      statusBanner.style.background = isErr ? '#7f1d1d' : '#064e3b';
    });
  }

  function renderBody() {
    if (activeTab === 'tiers') renderTiers();
    else if (activeTab === 'order') renderOrder();
    else if (activeTab === 'account') { void renderAccount(); }
    else if (activeTab === 'owner_setup') { void renderOwnerSetup(); }
    else { void renderAdmin(); }
  }

  /** @param {KeyboardEvent} e */
  const onModalKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };
  const close = () => {
    window.removeEventListener('keydown', onModalKeyDown);
    overlay.remove();
    if (typeof onClose === 'function') onClose();
  };
  window.addEventListener('keydown', onModalKeyDown);
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  card.append(header, statusBanner, tabBar, body);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  renderBody();

  const initialHasEnvSecret = publicReleasePolicy.getSnapshot().serverStatus.hasEnvSecret;
  const initialNeedsClaim = publicReleasePolicy.getSnapshot().serverStatus.needsFirstRunClaim;

  Promise.all([
    fetch('/api/commerce/catalog').then((r) => r.json()).catch(() => null),
    publicReleasePolicy.fetchServerReleaseStatus().catch(() => null)
  ]).then(([data, srvAfter]) => {
    if (data && data.success !== false) {
      catalog = data;
      cachedCatalog = data;
      cachedCatalogAt = Date.now();
      const modeText = data.publicSalesEnabled
        ? 'SPRZEDAŻ PUBLICZNA WŁĄCZONA'
        : data.commerceLocalMode
          ? 'TRYB LOKALNY TESTOWY — SPRZEDAŻ PUBLICZNA WYŁĄCZONA'
          : 'SPRZEDAŻ PUBLICZNA WYŁĄCZONA (TYLKO PODGLĄD)';
      statusBanner.textContent = `${modeText} · Bank: ${data.bankTransferStatus} · Ceny: ${data.pricingApprovalStatus || 'DRAFT'}`;
    } else {
      statusBanner.textContent = 'Nie udało się połączyć z backendem /api/commerce/catalog (fail-closed).';
    }
    const activeEl = document.activeElement;
    const isTyping = Boolean(
      activeEl &&
      body.contains(activeEl) &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')
    );
    const serverChanged = Boolean(
      srvAfter &&
      (srvAfter.hasEnvSecret !== initialHasEnvSecret || srvAfter.needsFirstRunClaim !== initialNeedsClaim)
    );
    if (!isTyping && (activeTab === 'tiers' || activeTab === 'order' || serverChanged)) {
      renderBody();
    }
  });
}
