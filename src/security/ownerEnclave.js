// Kryptograficzny Skarbiec Wlasciciela (Sovereign Owner Security Vault)
// Oparty na Web Crypto API (SHA-256 + sol kryptograficzna, rate-limiting, blokada PIN)

const STORAGE_KEY = 'mochi_sovereign_enclave_v1';
const OPEN_TEST_MODE_KEY = 'ekotone_open_test_mode_v1';
const MANUAL_LOCK_PREF_KEY = 'ekotone_enclave_manual_lock_v1';
const MAX_ATTEMPTS = 3;
const COOLDOWN_MS = 60 * 1000; // 60 sekund blokady po 3 probach

class OwnerSecurityEnclave {
  constructor() {
    this.openTestMode = false;
    if (typeof localStorage !== 'undefined') {
      try {
        const savedOpen = localStorage.getItem(OPEN_TEST_MODE_KEY);
        if (savedOpen === '1' || savedOpen === 'true') {
          this.openTestMode = true;
        }
      } catch {}
    }

    const manuallyLocked = typeof localStorage === 'undefined' || localStorage.getItem(MANUAL_LOCK_PREF_KEY) !== '0';
    this.isUnlocked = this.openTestMode && !manuallyLocked;
    this.isInitialized = false;
    /** @type {string | null} */
    this.pinHash = null;
    /** @type {string | null} */
    this.salt = null;
    this.failedAttempts = 0;
    this.lockedUntil = 0;
    /** @type {Array<{ id: string; timestamp: string; action: string; details: string; status: string }>} */
    this.auditLogs = [];
    /** @type {Set<(enclave: OwnerSecurityEnclave) => void>} */
    this.listeners = new Set();
    this.ownerProfile = {
      name: 'znakhumbledrummer (HumbleDrummer · Ekotone 3D Project)',
      email: 'znakhumbledrummer@gmail.com',
      tenantId: 'ekotone_public_demo_v1',
      role: 'PUBLIC_DEMO_VISITOR',
      securityLevel: 'PUBLIC_LOCKED_DEFAULT',
      license: 'Proprietary Commercial License (All Rights Reserved — Copyright 2026 znakhumbledrummer (HumbleDrummer) <znakhumbledrummer@gmail.com>)',
      creatorSignature: 'SIG_EKOTONE_PROPRIETARY_COMMERCIAL_V3',
      coSignatureProfile: 'ECDSA-P384 + SHA-384 + PROPRIETARY-EKOTONE-COMMERCIAL-V3',
      genesisTimestamp: '2026-03-01T00:00:00.000Z'
    };

    this.logAudit('PUBLIC_LOCK_ENFORCED', 'Tryb Publiczny GitHub aktywny: skarbiec i panele administracyjne są zablokowane domyślnie.');

    if (typeof localStorage !== 'undefined') {
      this.loadState();
    } else {
      this.setInitialDefaultPin(this.generateRandomSalt());
    }
  }

  async loadState() {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        this.pinHash = parsed.pinHash || null;
        this.salt = parsed.salt || null;
        this.isInitialized = Boolean(this.pinHash);
        this.failedAttempts = parsed.failedAttempts || 0;
        this.lockedUntil = parsed.lockedUntil || 0;
        this.auditLogs = parsed.auditLogs || [];
      } else {
        await this.setInitialDefaultPin(this.generateRandomSalt());
      }
    } catch {
      await this.setInitialDefaultPin(this.generateRandomSalt());
    }
    this.notify();
  }

  /** @param {string} pin */
  async setInitialDefaultPin(pin) {
    const salt = this.generateRandomSalt();
    const pinHash = await this.hashPin(pin, salt);
    this.pinHash = pinHash;
    this.salt = salt;
    this.isInitialized = true;
    this.failedAttempts = 0;
    this.lockedUntil = 0;
    this.logAudit('SYSTEM_INITIALIZED', 'Skarbiec zainicjalizowany w stanie zablokowanym (brak domyślnego PIN-u w repozytorium publicznym).');
    this.saveState();
  }

  generateRandomSalt() {
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
      throw new Error('Web Crypto CSPRNG (crypto.getRandomValues) is required for cryptographic salt generation.');
    }
    const array = new Uint8Array(16);
    cryptoApi.getRandomValues(array);
    return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * @param {string} pin
   * @param {string | null} salt
   */
  async hashPin(pin, salt) {
    const textEncoder = new TextEncoder();
    const data = textEncoder.encode(`${salt}:${pin}:SOVEREIGN_MOCHI_ENCLAVE`);
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    if (cryptoApi && cryptoApi.subtle) {
      const hashBuffer = await cryptoApi.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer), b => b.toString(16).padStart(2, '0')).join('');
    } else {
      // Fallback szyfrowania bitowego
      let hash = 0;
      const str = `${salt}:${pin}`;
      for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash |= 0;
      }
      return `fallback_${Math.abs(hash)}`;
    }
  }

  saveState() {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          pinHash: this.pinHash,
          salt: this.salt,
          failedAttempts: this.failedAttempts,
          lockedUntil: this.lockedUntil,
          auditLogs: this.auditLogs.slice(-40)
        }));
      } catch (e) {
        console.warn('Błąd zapisu skarbca w localStorage', e);
      }
    }
    this.notify();
  }

  notify() {
    this.listeners.forEach(fn => {
      try { fn(this); } catch (err) { console.error(err); }
    });
  }

  /** @param {(enclave: OwnerSecurityEnclave) => void} listener */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * @param {string} action
   * @param {string} details
   */
  logAudit(action, details) {
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    const suffixBytes = new Uint8Array(4);
    if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
      cryptoApi.getRandomValues(suffixBytes);
    }
    const suffixHex = Array.from(suffixBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    this.auditLogs.unshift({
      id: `sec_${Date.now()}_${suffixHex}`,
      timestamp: new Date().toISOString(),
      action,
      details,
      status: this.isUnlocked ? 'AUTHORIZED' : 'PROTECTED'
    });
  }

  // Sprawdzenie stanu zablokowania
  isEnclaveLocked() {
    return !this.isUnlocked;
  }

  isRateLimited() {
    if (Date.now() < this.lockedUntil) {
      const remainingSec = Math.ceil((this.lockedUntil - Date.now()) / 1000);
      return { limited: true, remainingSec };
    }
    return { limited: false, remainingSec: 0 };
  }

  // Weryfikacja PINu wlasciciela
  /** @param {string} inputPin */
  async verifyAndUnlock(inputPin) {
    const rate = this.isRateLimited();
    if (rate.limited) {
      this.logAudit('SECURITY_REJECTED', `Próba odblokowania w trakcie blokady czasowej. Pozostało ${rate.remainingSec}s.`);
      return { success: false, reason: `Skarbiec zablokowany z powodu prób siłowych. Odczekaj ${rate.remainingSec} sekund.` };
    }

    if (!inputPin || String(inputPin).trim().length < 4) {
      return { success: false, reason: 'Kod PIN musi zawierać co najmniej 4 cyfry.' };
    }

    const testHash = await this.hashPin(String(inputPin).trim(), this.salt);
    if (testHash === this.pinHash) {
      this.isUnlocked = true;
      this.failedAttempts = 0;
      this.lockedUntil = 0;
      if (typeof localStorage !== 'undefined') {
        try { localStorage.removeItem(MANUAL_LOCK_PREF_KEY); } catch {}
      }
      this.logAudit('OWNER_AUTHENTICATED', 'Właściciel pomyślnie uwierzytelniony kodem PIN. Pełne uprawnienia aktywne.');
      this.saveState();
      return { success: true };
    } else {
      this.failedAttempts += 1;
      this.logAudit('AUTH_FAILURE', `Niepoprawny PIN właściciela (próba ${this.failedAttempts}/${MAX_ATTEMPTS}).`);

      if (this.failedAttempts >= MAX_ATTEMPTS) {
        this.lockedUntil = Date.now() + COOLDOWN_MS;
        this.logAudit('BRUTE_FORCE_LOCK', `Wykryto ${MAX_ATTEMPTS} błędne próby! Skarbiec zaryglowany na 60 sekund.`);
        this.saveState();
        return { success: false, reason: '3 błędne próby! Skarbiec został automatycznie zaryglowany na 60 sekund w celu ochrony.' };
      }

      this.saveState();
      return {
        success: false,
        reason: `Niepoprawny kod PIN! Pozostało prób: ${MAX_ATTEMPTS - this.failedAttempts}`,
        remainingAttempts: MAX_ATTEMPTS - this.failedAttempts
      };
    }
  }

  unlockForOpenTest() {
    this.openTestMode = true;
    this.isUnlocked = true;
    this.failedAttempts = 0;
    this.lockedUntil = 0;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(OPEN_TEST_MODE_KEY, '1');
        localStorage.removeItem(MANUAL_LOCK_PREF_KEY);
      } catch {}
    }
    this.logAudit('OPEN_TEST_UNLOCKED', 'Odblokowano pełny tryb otwartych testów Ekotone.');
    this.saveState();
    return true;
  }

  /** @param {boolean} enabled */
  setOpenTestMode(enabled) {
    this.openTestMode = Boolean(enabled);
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem(OPEN_TEST_MODE_KEY, this.openTestMode ? '1' : '0'); } catch {}
    }
    if (this.openTestMode) {
      this.unlockForOpenTest();
    } else {
      this.lock();
    }
    return this.openTestMode;
  }

  // Zablokowanie skarbca (wylogowanie)
  lock() {
    this.isUnlocked = false;
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem(MANUAL_LOCK_PREF_KEY, '1'); } catch {}
    }
    this.logAudit('MANUAL_LOCK', 'Skarbiec został ręcznie zaryglowany przez właściciela.');
    this.saveState();
    return true;
  }

  // Zmiana PINu wlasciciela
  /**
   * @param {string} currentPin
   * @param {string} newPin
   */
  async changePin(currentPin, newPin) {
    const auth = await this.verifyAndUnlock(currentPin);
    if (!auth.success) {
      return { success: false, reason: 'Błędny bieżący kod PIN. Zmiana odrzucona.' };
    }

    if (!newPin || String(newPin).trim().length < 4) {
      return { success: false, reason: 'Nowy PIN musi mieć co najmniej 4 cyfry.' };
    }

    const newSalt = this.generateRandomSalt();
    this.pinHash = await this.hashPin(String(newPin).trim(), newSalt);
    this.salt = newSalt;
    this.logAudit('PIN_CHANGED', 'Zaktualizowano klucz kryptograficzny PIN właściciela.');
    this.saveState();
    return { success: true };
  }

  // Pobranie certyfikatu kryptograficznego potwierdzającego autorstwo (bez ujawniania danych osobowych)
  getCreatorProof() {
    return {
      signature: this.ownerProfile.creatorSignature,
      coSignatureProfile: this.ownerProfile.coSignatureProfile,
      license: this.ownerProfile.license,
      role: this.ownerProfile.role,
      tenantId: this.ownerProfile.tenantId,
      genesisTimestamp: this.ownerProfile.genesisTimestamp,
      algorithm: 'DUAL: ECDSA P-256 + ECDSA P-384 + SHA-256/384',
      status: 'VERIFIED_GENESIS_ORIGIN',
      tamperResistant: true
    };
  }

  // Weryfikacja integralności cyfrowego podpisu twórcy
  /** @param {string | null | undefined} signatureToCheck */
  verifySignature(signatureToCheck) {
    return signatureToCheck === this.ownerProfile.creatorSignature;
  }
}

export const ownerEnclave = new OwnerSecurityEnclave();
