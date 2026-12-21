// Klucz Biometryczny i Enklawa WebAuthn Ekotone (Biometric Enclave)
// Obsługa: WebAuthn (Passkeys / Odcisk palca / Touch ID / Face ID / Windows Hello)
// Oraz bezpieczny fallback PIN i gesty dotykowe

import { ownerEnclave } from './ownerEnclave.js';
import { secureVaultRepository } from './secureVaultRepository.js';

const CREDENTIAL_STORAGE_KEY = 'ekotone_biometric_credential_v1';

export class BiometricEnclave {
  constructor() {
    this.isWebAuthnAvailable = false;
    this.hasRegisteredPasskey = false;
    /** @type {string | null} */
    this.credentialId = null;
    /** @type {Set<(enclave: BiometricEnclave) => void>} */
    this.listeners = new Set();

    this.checkAvailability();
  }

  async checkAvailability() {
    if (typeof window !== 'undefined' && window.PublicKeyCredential && typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      try {
        const available = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        this.isWebAuthnAvailable = Boolean(available);
      } catch {
        this.isWebAuthnAvailable = false;
      }
    }

    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem(CREDENTIAL_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          this.credentialId = parsed.id;
          this.hasRegisteredPasskey = true;
        }
      } catch {}
    }
  }

  // Rejestracja klucza biometrycznego WebAuthn
  async registerBiometricKey(userName = 'Twórca Ekotone') {
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    if (typeof window === 'undefined' || !window.PublicKeyCredential || !cryptoApi?.getRandomValues) {
      return { success: false, reason: 'Twoja przeglądarka nie obsługuje WebAuthn / Passkeys.' };
    }

    const challenge = new Uint8Array(32);
    cryptoApi.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    cryptoApi.getRandomValues(userId);

    /** @type {PublicKeyCredentialCreationOptions} */
    const publicKeyCredentialCreationOptions = {
      challenge,
      rp: {
        name: 'Ekotone Sovereign Enclave',
        id: window.location.hostname === 'localhost' ? 'localhost' : window.location.hostname
      },
      user: {
        id: userId,
        name: userName,
        displayName: userName
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },  // ES256
        { alg: -257, type: 'public-key' } // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'preferred'
      },
      timeout: 60000,
      attestation: 'none'
    };

    try {
      const credential = await navigator.credentials.create({
        publicKey: publicKeyCredentialCreationOptions
      });

      if (credential) {
        this.credentialId = credential.id;
        this.hasRegisteredPasskey = true;
        if (typeof localStorage !== 'undefined') {
          try {
            localStorage.setItem(CREDENTIAL_STORAGE_KEY, JSON.stringify({
              id: credential.id,
              createdAt: Date.now()
            }));
          } catch {}
        }

        ownerEnclave.logAudit('BIOMETRIC_ENROLLED', 'Zarejestrowano klucz biometryczny platformy (WebAuthn / Passkey).');
        this.notify();
        return { success: true };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, reason: `Błąd rejestracji biometrii: ${msg}` };
    }

    return { success: false, reason: 'Rejestracja przerwana.' };
  }

  // Weryfikacja biometryczna i odblokowanie skarbca
  async verifyBiometricKey() {
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    if (typeof window === 'undefined' || !window.PublicKeyCredential || !cryptoApi?.getRandomValues) {
      return { success: false, reason: 'Brak obsługi WebAuthn na urządzeniu.' };
    }

    const challenge = new Uint8Array(32);
    cryptoApi.getRandomValues(challenge);

    /** @type {PublicKeyCredentialRequestOptions} */
    const publicKeyCredentialRequestOptions = {
      challenge,
      timeout: 60000,
      userVerification: 'required',
      rpId: window.location.hostname === 'localhost' ? 'localhost' : window.location.hostname
    };

    if (this.credentialId) {
      publicKeyCredentialRequestOptions.allowCredentials = [{
        id: Uint8Array.from(atob(this.credentialId.replace(/_/g, '/').replace(/-/g, '+')), c => c.charCodeAt(0)),
        type: 'public-key',
        transports: ['internal']
      }];
    }

    try {
      const assertion = await navigator.credentials.get({
        publicKey: publicKeyCredentialRequestOptions
      });

      if (assertion) {
        // Weryfikacja zakończona sukcesem – odblokowujemy Enklawę Właściciela
        ownerEnclave.isUnlocked = true;
        ownerEnclave.failedAttempts = 0;
        ownerEnclave.lockedUntil = 0;
        ownerEnclave.logAudit('BIOMETRIC_AUTH_SUCCESS', 'Pomyślna weryfikacja tożsamości kluczem biometrycznym (Touch/FaceID).');
        ownerEnclave.saveState();

        // Inicjalizacja bezpiecznego repozytorium AES-GCM
        await secureVaultRepository.deriveKey(assertion.id || 'sovereign_biometric', 'ekotone_salt_biometric');

        this.notify();
        return { success: true };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, reason: `Weryfikacja biometryczna anulowana lub nieudana: ${msg}` };
    }

    return { success: false, reason: 'Brak danych uwierzytelniających.' };
  }

  notify() {
    this.listeners.forEach(fn => {
      try { fn(this); } catch {}
    });
  }

  /** @param {(enclave: BiometricEnclave) => void} fn */
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const biometricEnclave = new BiometricEnclave();
