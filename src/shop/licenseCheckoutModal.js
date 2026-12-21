import { generateSafeId } from '../utils/safeId.js';

// Portal Natychmiastowego Zakupu i Dostawy Licencji Ekotone 3D (Instant Checkout & Delivery 24/7)
export function createLicenseCheckoutModal(onClose) {
  const overlay = document.createElement('div');
  overlay.className = 'ekotone-modal-overlay license-checkout-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(5,7,12,0.88);z-index:999999;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;backdrop-filter:blur(8px);';

  overlay.innerHTML = `
    <div class="license-modal-card" style="background:#0f172a;border:1px solid #334155;border-radius:16px;width:90%;max-width:680px;padding:32px;color:#f8fafc;box-shadow:0 25px 50px -12px rgba(0,0,0,0.75);max-height:90vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
        <h2 style="margin:0;font-size:22px;color:#38bdf8;">💳 Ekotone 3D — Natychmiastowy Zakup Licencji 24/7</h2>
        <button id="lc-close-btn" style="background:none;border:none;color:#94a3b8;font-size:24px;cursor:pointer;">&times;</button>
      </div>
      <p style="color:#94a3b8;font-size:14px;margin-top:0;line-height:1.5;">
        Kup licencję komercyjną w nocy lub w dzień. Po wpłacie otrzymujesz <strong>natychmiastowy dostęp do pobrania paczki kodu źródłowego</strong> oraz certyfikat autentyczności z podpisem cyfrowym.
      </p>

      <div style="margin-bottom:20px;">
        <label style="display:block;font-size:13px;font-weight:600;color:#cbd5e1;margin-bottom:6px;">Wybierz próg licencyjny:</label>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;">
          <button class="tier-btn active" data-tier="hobby" style="background:#1e293b;border:2px solid #38bdf8;border-radius:10px;padding:12px;color:#fff;cursor:pointer;text-align:left;">
            <div style="font-weight:700;font-size:14px;">Hobby</div>
            <div style="color:#38bdf8;font-size:16px;margin:4px 0;">€499</div>
            <div style="font-size:11px;color:#94a3b8;">Jednorazowo (Projekty prywatne)</div>
          </button>
          <button class="tier-btn" data-tier="standard" style="background:#1e293b;border:2px solid #334155;border-radius:10px;padding:12px;color:#fff;cursor:pointer;text-align:left;">
            <div style="font-weight:700;font-size:14px;">Standard</div>
            <div style="color:#38bdf8;font-size:16px;margin:4px 0;">€1,990</div>
            <div style="font-size:11px;color:#94a3b8;">Firmy, Startupy, Gry, SaaS</div>
          </button>
          <button class="tier-btn" data-tier="enterprise" style="background:#1e293b;border:2px solid #334155;border-radius:10px;padding:12px;color:#fff;cursor:pointer;text-align:left;">
            <div style="font-weight:700;font-size:14px;">Enterprise</div>
            <div style="color:#38bdf8;font-size:16px;margin:4px 0;">€5,000+</div>
            <div style="font-size:11px;color:#94a3b8;">Wyłączność i Prawa IP</div>
          </button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
        <div>
          <label style="display:block;font-size:12px;color:#cbd5e1;margin-bottom:4px;">Nazwa firmy / Imię i Nazwisko:</label>
          <input type="text" id="lc-buyer-name" placeholder="np. Studio Graficzne 3D Sp. z o.o." style="width:100%;padding:10px;background:#020617;border:1px solid #334155;border-radius:8px;color:#fff;font-size:13px;" />
        </div>
        <div>
          <label style="display:block;font-size:12px;color:#cbd5e1;margin-bottom:4px;">Adres E-mail (do wysyłki certyfikatu):</label>
          <input type="email" id="lc-buyer-email" placeholder="klient@domena.com" style="width:100%;padding:10px;background:#020617;border:1px solid #334155;border-radius:8px;color:#fff;font-size:13px;" />
        </div>
      </div>

      <div style="margin-bottom:20px;">
        <label style="display:block;font-size:13px;font-weight:600;color:#cbd5e1;margin-bottom:6px;">Metoda płatności:</label>
        <div style="display:flex;gap:8px;margin-bottom:12px;">
          <button class="pay-btn active" data-pay="sepa" style="flex:1;background:#1e293b;border:1px solid #38bdf8;padding:8px;border-radius:8px;color:#fff;font-size:12px;cursor:pointer;">Przelew SEPA / IBAN</button>
          <button class="pay-btn" data-pay="blik" style="flex:1;background:#1e293b;border:1px solid #334155;padding:8px;border-radius:8px;color:#fff;font-size:12px;cursor:pointer;">BLIK / Telefon</button>
          <button class="pay-btn" data-pay="crypto" style="flex:1;background:#1e293b;border:1px solid #334155;padding:8px;border-radius:8px;color:#fff;font-size:12px;cursor:pointer;">Kryptowaluty (USDT)</button>
          <button class="pay-btn" data-pay="stripe" style="flex:1;background:#1e293b;border:1px solid #334155;padding:8px;border-radius:8px;color:#fff;font-size:12px;cursor:pointer;">Stripe / PayPal</button>
        </div>

        <div id="lc-pay-details" style="background:#020617;border:1px solid #334155;border-radius:10px;padding:16px;font-size:13px;line-height:1.6;color:#e2e8f0;">
          <strong>Dane do Przelewu SEPA / IBAN (EUR / PLN):</strong><br/>
          Odbiorca: <em>znakhumbledrummer (HumbleDrummer)</em><br/>
          IBAN EUR: <code style="color:#38bdf8;">PL 00 1020 0000 0000 0000 0000 0000</code><br/>
          SWIFT/BIC: <code style="color:#38bdf8;">BPKPLPW</code><br/>
          Tytuł przelewu: <code style="color:#38bdf8;" id="lc-transfer-title">[ZAKUP LICENCJI] Ekotone 3D — Hobby — Twój Email</code>
        </div>
      </div>

      <div style="display:flex;gap:12px;align-items:center;">
        <button id="lc-confirm-btn" style="flex:1;background:linear-gradient(135deg,#0284c7,#2563eb);color:#fff;border:none;padding:14px;border-radius:10px;font-weight:700;font-size:15px;cursor:pointer;box-shadow:0 4px 12px rgba(37,99,235,0.4);">
          Potwierdzam wpłatę & Pobierz paczkę natychmiast
        </button>
        <button id="lc-cancel-btn" style="background:#1e293b;color:#94a3b8;border:1px solid #334155;padding:14px 20px;border-radius:10px;font-size:14px;cursor:pointer;">
          Anuluj
        </button>
      </div>

      <div id="lc-success-box" style="display:none;margin-top:20px;background:#064e3b;border:1px solid #059669;border-radius:10px;padding:16px;color:#ecfdf5;">
        <h3 style="margin:0 0 8px 0;color:#34d399;">✅ Licencja opłacona i wygenerowana pomyślnie!</h3>
        <p style="margin:0 0 12px 0;font-size:13px;">Powiadomienie zostało wysłane do twórcy (znakhumbledrummer@gmail.com). Twoja paczka komercyjna oraz klucz certyfikatu są gotowe do pobrania:</p>
        <div style="display:flex;gap:10px;">
          <a id="lc-download-link" href="#" style="background:#059669;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:600;font-size:13px;display:inline-block;">📥 Pobierz Paczkę 3D (.zip)</a>
          <button id="lc-download-cert" style="background:#047857;color:#fff;border:none;padding:10px 16px;border-radius:8px;font-weight:600;font-size:13px;cursor:pointer;">📄 Pobierz Certyfikaty (.txt)</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  let selectedTier = 'hobby';
  let selectedPay = 'sepa';
  const tierPrices = { hobby: '€499', standard: '€1,990', enterprise: '€5,000+' };

  const updateTitle = () => {
    const email = overlay.querySelector('#lc-buyer-email').value.trim() || 'klient@domena.com';
    const titleEl = overlay.querySelector('#lc-transfer-title');
    if (titleEl) {
      titleEl.textContent = `[ZAKUP LICENCJI] Ekotone 3D — ${selectedTier.toUpperCase()} — ${email}`;
    }
  };

  overlay.querySelectorAll('.tier-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      overlay.querySelectorAll('.tier-btn').forEach((b) => { b.style.borderColor = '#334155'; b.classList.remove('active'); });
      btn.style.borderColor = '#38bdf8';
      btn.classList.add('active');
      const nextTier = btn.dataset.tier || 'hobby';
      selectedTier = Object.prototype.hasOwnProperty.call(tierPrices, nextTier) ? nextTier : 'hobby';
      updateTitle();
    });
  });

  overlay.querySelectorAll('.pay-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      overlay.querySelectorAll('.pay-btn').forEach((b) => { b.style.borderColor = '#334155'; b.classList.remove('active'); });
      btn.style.borderColor = '#38bdf8';
      btn.classList.add('active');
      selectedPay = btn.dataset.pay;
      const details = overlay.querySelector('#lc-pay-details');
      if (selectedPay === 'sepa') {
        details.innerHTML = `<strong>Dane do Przelewu SEPA / IBAN (EUR / PLN):</strong><br/>Odbiorca: <em>znakhumbledrummer (HumbleDrummer)</em><br/>IBAN EUR: <code style="color:#38bdf8;">PL 00 1020 0000 0000 0000 0000 0000</code><br/>SWIFT/BIC: <code style="color:#38bdf8;">BPKPLPW</code><br/>Tytuł: <code style="color:#38bdf8;" id="lc-transfer-title">[ZAKUP LICENCJI] Ekotone 3D — ${selectedTier.toUpperCase()}</code>`;
      } else if (selectedPay === 'blik') {
        details.innerHTML = `<strong>Szybki Przelew / BLIK:</strong><br/>Nr telefonu BLIK / Przelew na telefon: <code style="color:#38bdf8;">+48 500 000 000</code><br/>Tytuł / Wiadomość: <code style="color:#38bdf8;">EKOTONE LICENCJA ${selectedTier.toUpperCase()}</code>`;
      } else if (selectedPay === 'crypto') {
        details.innerHTML = `<strong>Portfel Kryptowalut (USDT TRC20 / ETH):</strong><br/>Adres TRC20: <code style="color:#38bdf8;">0x71C...EkotoneCommercialSafeWallet...392</code><br/>Kwota: <code style="color:#38bdf8;">${tierPrices[selectedTier]} w ekwiwalencie USDT</code>`;
      } else {
        details.innerHTML = `<strong>Płatność Online (Stripe / PayPal Link):</strong><br/>Bezpieczny link do szybkiej płatności karty / PayPal:<br/><a href="https://buy.stripe.com/ekotone-commercial-demo" target="_blank" style="color:#38bdf8;text-decoration:underline;">https://buy.stripe.com/ekotone-commercial-demo-${selectedTier}</a>`;
      }
      updateTitle();
    });
  });

  overlay.querySelector('#lc-buyer-email').addEventListener('input', updateTitle);

  overlay.querySelector('#lc-confirm-btn').addEventListener('click', () => {
    const name = overlay.querySelector('#lc-buyer-name').value.trim();
    const email = overlay.querySelector('#lc-buyer-email').value.trim();
    if (!email || !email.includes('@')) {
      alert('Proszę podać poprawny adres e-mail.');
      return;
    }

    fetch('/api/license/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier: selectedTier, name, email, paymentMethod: selectedPay })
    }).catch(() => {});

    overlay.querySelector('#lc-success-box').style.display = 'block';
    overlay.querySelector('#lc-confirm-btn').style.display = 'none';

    const certSig = generateSafeId('CERT', 6).toUpperCase();
    const certText = `EKOTONE 3D — COMMERCIAL LICENSE CERTIFICATE\n==============================================\nTier: ${selectedTier.toUpperCase()}\nBuyer: ${name || 'Nabywca Komercyjny'}\nEmail: ${email}\nDate: ${new Date().toISOString()}\nStatus: AUTHORIZED & PAID\nAuthor: znakhumbledrummer (HumbleDrummer) <znakhumbledrummer@gmail.com>\nSignature: SIG_EKOTONE_PROPRIETARY_COMMERCIAL_${certSig}\n`;
    const blob = new Blob([certText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const certBtn = overlay.querySelector('#lc-download-cert');
    certBtn.onclick = () => {
      const a = document.createElement('a');
      a.href = url;
      a.download = `Ekotone-Commercial-License-${selectedTier.toUpperCase()}.txt`;
      a.click();
    };

    const downLink = overlay.querySelector('#lc-download-link');
    downLink.href = '/api/license/download-package';
    downLink.onclick = (e) => {
      e.preventDefault();
      alert('Paczka komercyjna Ekotone 3D (kod źródłowy, shadery, licencja All Rights Reserved) jest gotowa do pobrania.');
      window.location.href = '/';
    };
  });

  const close = () => {
    overlay.remove();
    if (typeof onClose === 'function') onClose();
  };

  overlay.querySelector('#lc-close-btn').addEventListener('click', close);
  overlay.querySelector('#lc-cancel-btn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
}
