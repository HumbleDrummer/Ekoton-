// Panel EKOTONE OWNER SETUP — wyłącznie dla uwierzytelnionego właściciela.
// Sekcja A: dane do przelewu (walidacja IBAN MOD-97 po stronie serwera, bez potwierdzania własności).
// Sekcja B: dane sprzedawcy (bez wymyślonych wartości).
// Sekcja C: przegląd i jedno-klikowe zatwierdzenie cennika i oferty (DRAFT -> APPROVED).
// Bezpieczna konstrukcja DOM (wyłącznie createElement / textContent). Zero trwałego zapisu tokenów.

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
 * @param {number} minor
 * @param {string} [currency]
 */
function formatMoney(minor, currency = 'PLN') {
  return `${(minor / 100).toFixed(2).replace('.', ',')} ${currency}`;
}

/**
 * @param {HTMLElement} container
 * @param {string | null} ownerToken
 * @param {(msg: string, isErr?: boolean) => void} onStatus
 */
export async function renderOwnerSetupPanel(container, ownerToken, onStatus) {
  container.replaceChildren();
  container.appendChild(el('h3', 'EKOTONE OWNER SETUP', 'margin:0 0 6px 0;font-size:17px;color:#fbbf24;'));
  container.appendChild(
    el(
      'p',
      'Konfiguracja sprzedawcy bez edycji kodu źródłowego. Dane rachunku trafiają wyłącznie do serwera (.commerce-data/owner-config.json poza Git i poza publicznym API).',
      'margin:0 0 14px 0;font-size:12px;color:#94a3b8;line-height:1.5;'
    )
  );

  if (!ownerToken) {
    container.appendChild(
      el(
        'div',
        'Zaloguj się hasłem właściciela (ADMIN_UNLOCK_SECRET), aby odblokować EKOTONE OWNER SETUP.',
        'padding:12px;background:#451a03;border:1px solid #d97706;border-radius:8px;color:#fef3c7;font-size:13px;'
      )
    );
    return;
  }

  const resp = await fetch('/api/commerce/admin/owner-setup', {
    headers: { Authorization: `Bearer ${ownerToken}` }
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.success) {
    container.appendChild(el('p', `Odmowa dostępu (${resp.status}): ${data.error || ''}`, 'color:#fca5a5;font-size:13px;'));
    return;
  }

  const readiness = data.readiness || { missingCount: 0, missingFields: [] };
  const readyBox = el(
    'div',
    readiness.missingCount === 0
      ? 'Kompletność Owner Setup: WSZYSTKIE POLA UZUPEŁNIONE (pamiętaj, że sprzedaż publiczna nadal wymaga przejścia bramki prawnej i Secret Managera).'
      : `Brakujące pola przed sprzedażą publiczną (${readiness.missingCount}): ${(readiness.missingFields || []).join(' · ')}`,
    `padding:10px 14px;border-radius:8px;margin-bottom:16px;font-size:12px;font-weight:600;background:${readiness.missingCount === 0 ? '#064e3b' : '#451a03'};color:${readiness.missingCount === 0 ? '#d1fae5' : '#fef3c7'};border:1px solid ${readiness.missingCount === 0 ? '#10b981' : '#d97706'};`
  );
  container.appendChild(readyBox);

  // --- Sekcja A — Dane do przelewu ---
  const secA = el('section', undefined, 'background:#1e293b;border:1px solid #334155;border-radius:12px;padding:16px;margin-bottom:16px;');
  secA.appendChild(el('h4', 'Sekcja A — Dane do przelewu', 'margin:0 0 8px 0;font-size:14px;color:#38bdf8;'));
  if (data.bank?.ibanMasked) {
    secA.appendChild(
      el('div', `Aktualnie zapisany IBAN (zamaskowany): ${data.bank.ibanMasked} · źródło: ${data.bank.source}`, 'font-size:12px;color:#6ee7b7;margin-bottom:8px;')
    );
  }
  const bankForm = document.createElement('form');
  bankForm.style.cssText = 'display:grid;gap:8px;max-width:520px;';
  const benInput = document.createElement('input');
  benInput.type = 'text';
  benInput.required = true;
  benInput.placeholder = 'Nazwa odbiorcy / właściciela rachunku';
  benInput.value = String(data.bank?.beneficiaryName || '');
  benInput.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';

  const ibanInput = document.createElement('input');
  ibanInput.type = 'text';
  ibanInput.required = true;
  ibanInput.placeholder = 'IBAN / numer rachunku bankowego (weryfikacja sumy MOD-97)';
  ibanInput.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';

  const swiftInput = document.createElement('input');
  swiftInput.type = 'text';
  swiftInput.placeholder = 'BIC/SWIFT (opcjonalnie)';
  swiftInput.value = String(data.bank?.swift || '');
  swiftInput.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';

  const curSel = document.createElement('select');
  curSel.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';
  for (const c of ['PLN', 'EUR', 'USD', 'GBP']) {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    if (c === (data.bank?.currency || 'PLN')) opt.selected = true;
    curSel.appendChild(opt);
  }

  const saveBankBtn = document.createElement('button');
  saveBankBtn.type = 'submit';
  saveBankBtn.textContent = 'Zapisz dane do przelewu (walidacja IBAN)';
  saveBankBtn.style.cssText = 'padding:10px 14px;min-height:44px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:600;cursor:pointer;';

  bankForm.append(benInput, ibanInput, swiftInput, curSel, saveBankBtn);
  bankForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await fetch('/api/commerce/admin/owner-setup/bank', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        beneficiaryName: benInput.value,
        iban: ibanInput.value,
        swift: swiftInput.value,
        currency: curSel.value
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) {
      onStatus(`Błąd danych bankowych: ${j.error || r.status}`, true);
      return;
    }
    onStatus('Zapisano zweryfikowany format danych do przelewu (bez ujawniania IBAN w publicznym API).');
    await renderOwnerSetupPanel(container, ownerToken, onStatus);
  });
  secA.appendChild(bankForm);
  container.appendChild(secA);

  // --- Sekcja B — Dane sprzedawcy ---
  const secB = el('section', undefined, 'background:#1e293b;border:1px solid #334155;border-radius:12px;padding:16px;margin-bottom:16px;');
  secB.appendChild(el('h4', 'Sekcja B — Dane sprzedawcy (wymagane przed publiczną sprzedażą)', 'margin:0 0 8px 0;font-size:14px;color:#38bdf8;'));
  const sellerForm = document.createElement('form');
  sellerForm.style.cssText = 'display:grid;gap:8px;max-width:520px;';

  const nameIn = document.createElement('input');
  nameIn.type = 'text';
  nameIn.required = true;
  nameIn.placeholder = 'Imię i nazwisko albo nazwa firmy';
  nameIn.value = String(data.seller?.legalName || '');
  nameIn.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';

  const addrIn = document.createElement('input');
  addrIn.type = 'text';
  addrIn.required = true;
  addrIn.placeholder = 'Adres sprzedawcy (ulica, kod, miasto, kraj)';
  addrIn.value = String(data.seller?.address || '');
  addrIn.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';

  const taxIn = document.createElement('input');
  taxIn.type = 'text';
  taxIn.placeholder = 'NIP (jeżeli dotyczy)';
  taxIn.value = String(data.seller?.taxId || '');
  taxIn.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';

  const vatSel = document.createElement('select');
  vatSel.required = true;
  vatSel.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';
  for (const [val, lbl] of [
    ['', '— Wybierz status VAT / sposób rozliczenia —'],
    ['unregistered_business', 'Działalność nierejestrowana (limit kwartalny 2026)'],
    ['vat_exempt_art113', 'Zwolnienie podmiotowe z VAT (art. 113)'],
    ['active_vat_payer', 'Czynny podatnik VAT'],
    ['other', 'Inna forma rozliczenia']
  ]) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = lbl;
    if (val === (data.seller?.vatStatus || '')) opt.selected = true;
    vatSel.appendChild(opt);
  }

  const mailIn = document.createElement('input');
  mailIn.type = 'email';
  mailIn.required = true;
  mailIn.placeholder = 'Adres e-mail wsparcia';
  mailIn.value = String(data.seller?.supportEmail || '');
  mailIn.style.cssText = 'padding:10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;';

  const saveSellerBtn = document.createElement('button');
  saveSellerBtn.type = 'submit';
  saveSellerBtn.textContent = 'Zapisz dane sprzedawcy';
  saveSellerBtn.style.cssText = 'padding:10px 14px;min-height:44px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:600;cursor:pointer;';

  sellerForm.append(nameIn, addrIn, taxIn, vatSel, mailIn, saveSellerBtn);
  sellerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await fetch('/api/commerce/admin/owner-setup/seller', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        legalName: nameIn.value,
        address: addrIn.value,
        taxId: taxIn.value,
        vatStatus: vatSel.value,
        supportEmail: mailIn.value
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) {
      onStatus(`Błąd danych sprzedawcy: ${j.error || r.status}`, true);
      return;
    }
    onStatus('Zapisano dane sprzedawcy po stronie serwera.');
    await renderOwnerSetupPanel(container, ownerToken, onStatus);
  });
  secB.appendChild(sellerForm);
  container.appendChild(secB);

  // --- Sekcja C — Zatwierdzenie oferty i cennika ---
  const secC = el('section', undefined, 'background:#1e293b;border:1px solid #334155;border-radius:12px;padding:16px;');
  const pStatus = data.pricing?.status || 'DRAFT';
  secC.appendChild(el('h4', `Sekcja C — Oferta i cennik (status: ${pStatus})`, 'margin:0 0 8px 0;font-size:14px;color:#38bdf8;'));

  for (const t of data.tiers || []) {
    const row = el('div', undefined, 'padding:8px 10px;background:#0f172a;border-radius:8px;margin-bottom:6px;font-size:12px;');
    const prices = Object.entries(t.billingCycles || {})
      .map(([k, v]) => `${k}: ${formatMoney(Number(/** @type {any} */ (v).amountMinor), 'PLN')}`)
      .join(' · ');
    row.appendChild(el('div', `${t.name} — ${prices || 'wycena indywidualna'}`, 'font-weight:700;color:#e2e8f0;'));
    row.appendChild(el('div', `Wsparcie: ${t.supportLevel} · Aktualizacje: ${t.updatesMonthsIncluded} mies.`, 'color:#94a3b8;'));
    secC.appendChild(row);
  }

  const approveBtn = document.createElement('button');
  approveBtn.type = 'button';
  approveBtn.textContent = pStatus === 'APPROVED' ? 'Cofnij do statusu DRAFT' : 'Zatwierdź cały cennik i ofertę (APPROVED)';
  approveBtn.style.cssText = `margin-top:10px;padding:12px 16px;min-height:44px;border-radius:8px;border:none;background:${pStatus === 'APPROVED' ? '#475569' : '#059669'};color:#fff;font-weight:700;cursor:pointer;`;
  approveBtn.addEventListener('click', async () => {
    const targetApprove = pStatus !== 'APPROVED';
    const r = await fetch('/api/commerce/admin/owner-setup/approve-pricing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ approved: targetApprove })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) {
      onStatus(`Błąd zatwierdzania cennika: ${j.error || r.status}`, true);
      return;
    }
    onStatus(targetApprove ? 'Cennik zatwierdzony (APPROVED).' : 'Cennik przywrócony do statusu DRAFT.');
    await renderOwnerSetupPanel(container, ownerToken, onStatus);
  });
  secC.appendChild(approveBtn);
  container.appendChild(secC);
}
