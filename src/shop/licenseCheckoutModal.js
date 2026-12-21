// Moduł zakupu licencji Ekotone 3D — stan FAIL-CLOSED / BLOCKED (brak zweryfikowanej bramki płatności).
// NIE usuwa pliku; blokuje fałszywe potwierdzenia płatności, certyfikaty PAID i linki demo.

export const CHECKOUT_CONTACT_EMAIL = 'znakhumbledrummer@gmail.com';

export function getCheckoutVerificationStatus() {
  return {
    status: 'BLOCKED',
    paymentVerified: false,
    canIssuePaidCertificate: false,
    contactEmail: CHECKOUT_CONTACT_EMAIL,
    reason: 'Brak zweryfikowanego backendu płatności i podpisywania certyfikatów po stronie serwera (fail-closed).'
  };
}

/** @param {() => void} [onClose] */
export function createLicenseCheckoutModal(onClose) {
  const status = getCheckoutVerificationStatus();
  const overlay = document.createElement('div');
  overlay.className = 'ekotone-modal-overlay license-checkout-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(5,7,12,0.88);z-index:999999;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;backdrop-filter:blur(8px);';

  const card = document.createElement('div');
  card.className = 'license-modal-card';
  card.style.cssText = 'background:#0f172a;border:1px solid #b45309;border-radius:16px;width:90%;max-width:640px;padding:32px;color:#f8fafc;box-shadow:0 25px 50px -12px rgba(0,0,0,0.75);max-height:90vh;overflow-y:auto;';

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;';

  const heading = document.createElement('h2');
  heading.style.cssText = 'margin:0;font-size:20px;color:#fbbf24;';
  heading.textContent = 'Licencje komercyjne Ekotone 3D — BLOCKED / UNVERIFIED';

  const closeBtn = document.createElement('button');
  closeBtn.id = 'lc-close-btn';
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Zamknij okno licencji');
  closeBtn.style.cssText = 'background:none;border:none;color:#94a3b8;font-size:24px;cursor:pointer;';

  header.append(heading, closeBtn);

  const notice = document.createElement('div');
  notice.id = 'lc-blocked-notice';
  notice.style.cssText = 'background:#451a03;border:1px solid #d97706;border-radius:10px;padding:16px;margin-bottom:20px;color:#fef3c7;font-size:14px;line-height:1.55;';

  const noticeTitle = document.createElement('strong');
  noticeTitle.style.display = 'block';
  noticeTitle.style.marginBottom = '6px';
  noticeTitle.textContent = `Status: ${status.status} (płatność niezweryfikowana)`;

  const noticeBody = document.createElement('p');
  noticeBody.style.margin = '0';
  noticeBody.textContent = `${status.reason} Automatyczny zakup, wydawanie certyfikatów oraz pobieranie paczki komercyjnej są zablokowane.`;

  notice.append(noticeTitle, noticeBody);

  const contact = document.createElement('p');
  contact.style.cssText = 'color:#cbd5e1;font-size:14px;line-height:1.55;margin:0 0 24px 0;';
  contact.append('W sprawach zapytań o licencję komercyjną skontaktuj się bezpośrednio z właścicielem: ');
  const mailLink = document.createElement('a');
  mailLink.href = `mailto:${status.contactEmail}`;
  mailLink.textContent = status.contactEmail;
  mailLink.style.cssText = 'color:#38bdf8;text-decoration:underline;';
  contact.append(mailLink, '.');

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:12px;align-items:center;';

  const confirmBtn = document.createElement('button');
  confirmBtn.id = 'lc-confirm-btn';
  confirmBtn.type = 'button';
  confirmBtn.disabled = true;
  confirmBtn.setAttribute('aria-disabled', 'true');
  confirmBtn.textContent = 'Zakup automatyczny wyłączony (BLOCKED)';
  confirmBtn.style.cssText = 'flex:1;background:#334155;color:#94a3b8;border:1px solid #475569;padding:14px;border-radius:10px;font-weight:600;font-size:14px;cursor:not-allowed;';

  const cancelBtn = document.createElement('button');
  cancelBtn.id = 'lc-cancel-btn';
  cancelBtn.type = 'button';
  cancelBtn.textContent = 'Zamknij';
  cancelBtn.style.cssText = 'background:#1e293b;color:#cbd5e1;border:1px solid #334155;padding:14px 20px;border-radius:10px;font-size:14px;cursor:pointer;';

  actions.append(confirmBtn, cancelBtn);
  card.append(header, notice, contact, actions);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  const close = () => {
    overlay.remove();
    if (typeof onClose === 'function') onClose();
  };

  closeBtn.addEventListener('click', close);
  cancelBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
}

