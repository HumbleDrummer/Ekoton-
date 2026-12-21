// Kryptograficzna Karta Integralnosci i HMAC dla Shardu Danych „Znak” (Integrity Card)
// Generuje kryptograficzne podpisy HMAC-SHA256 dla kazdej interakcji uzytkownika,
// tworzac nienaruszalny lancuch autentycznosci (tamper-evident shard chain) dla lokalnej bazy danych.

import { ownerEnclave } from './ownerEnclave.js';
import { getMitLicenseSha256 } from './mitLicenseData.js';

const SHARD_STORAGE_KEY = 'ekotone_znak_shard_chain_v1';
const SECRET_KEY_STORAGE = 'ekotone_znak_hmac_secret_v1';
const DEFAULT_SHARD_ID = 'shard_znak_genesis_01';

export class IntegrityCard {
  constructor() {
    this.shardId = DEFAULT_SHARD_ID;
    this.tokenSymbol = 'ZNAK';
    this.algorithm = 'HMAC-SHA256';
    /** @type {string | null} */
    this.secretKeyRaw = null;
    /** @type {CryptoKey | null} */
    this.cryptoKey = null;
    /** @type {Set<(status: ReturnType<IntegrityCard['getShardStatus']>) => void>} */
    this.listeners = new Set();

    // Stan Shardu Danych Znak
    /** @type {{
     *   shardId: string;
     *   tokenSymbol: string;
     *   chainIndex: number;
     *   previousSignature: string;
     *   lastSignature: string;
     *   lastCoSignature?: string | null;
     *   mitLicenseSha256?: string | null;
     *   lastSignedAt: number;
     *   isAuthentic: boolean;
     *   statusLabel: string;
     *   totalVerifiedInteractions: number;
     *   recentBlocks: Array<{
     *     index: number;
     *     type: string;
     *     prevSignature: string;
     *     canonicalPayload?: string;
     *     shortSignature: string;
     *     fullSignature: string;
     *     coSignature?: string;
     *     timestamp: number;
     *   }>;
     * }} */
    this.shardState = {
      shardId: DEFAULT_SHARD_ID,
      tokenSymbol: 'ZNAK',
      chainIndex: 0,
      previousSignature: '0x0000000000000000000000000000000000000000000000000000000000000000',
      lastSignature: '0xgenesis_znak_7a89f41b9c20d61e9c71a3e8f420b75d',
      lastSignedAt: Date.now(),
      isAuthentic: true,
      statusLabel: 'AUTHENTIC',
      totalVerifiedInteractions: 0,
      recentBlocks: []
    };

    this.initPromise = this.init();
  }

  async init() {
    this.loadPersistedState();
    await this.initHmacKey();
    // Sprawdz bazowa autentycznosc shardu
    await this.verifyShardAuthenticity();
    this.notify();
  }

  loadPersistedState() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(SHARD_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.shardState = { ...this.shardState, ...parsed };
      }
    } catch (e) {
      console.warn('Nie udalo sie wczytac zapisanego shardu Znak:', e);
    }
  }

  savePersistedState() {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(SHARD_STORAGE_KEY, JSON.stringify({
          shardId: this.shardState.shardId,
          chainIndex: this.shardState.chainIndex,
          previousSignature: this.shardState.previousSignature,
          lastSignature: this.shardState.lastSignature,
          lastSignedAt: this.shardState.lastSignedAt,
          isAuthentic: this.shardState.isAuthentic,
          statusLabel: this.shardState.statusLabel,
          totalVerifiedInteractions: this.shardState.totalVerifiedInteractions,
          recentBlocks: this.shardState.recentBlocks.slice(-30)
        }));
      } catch (e) {
        console.warn('Blad zapisu shardu Znak w localStorage:', e);
      }
    }
    this.notify();
  }

  async initHmacKey() {
    // 1. Pobierz lub wygeneruj trwały sekret shardu twórcy
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    let rawSecret = typeof localStorage !== 'undefined' ? localStorage.getItem(SECRET_KEY_STORAGE) : null;
    if (!rawSecret) {
      if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
        throw new Error('Web Crypto CSPRNG (crypto.getRandomValues) is required to initialize integrity shard key.');
      }
      const randBytes = new Uint8Array(32);
      cryptoApi.getRandomValues(randBytes);
      rawSecret = Array.from(randBytes, b => b.toString(16).padStart(2, '0')).join('');
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(SECRET_KEY_STORAGE, rawSecret);
        } catch {}
      }
    }
    this.secretKeyRaw = rawSecret;

    // 2. Utwórz CryptoKey dla Web Crypto API HMAC-SHA256
    if (cryptoApi && cryptoApi.subtle) {
      try {
        const enc = new TextEncoder();
        const keyMaterial = enc.encode(`${rawSecret}:${ownerEnclave.ownerProfile.creatorSignature}:ZNAK_INTEGRITY_SHARD`);
        this.cryptoKey = await cryptoApi.subtle.importKey(
          'raw',
          keyMaterial,
          { name: 'HMAC', hash: 'SHA-256' },
          false,
          ['sign', 'verify']
        );
      } catch (err) {
        console.warn('Web Crypto HMAC importKey fallback:', err);
        this.cryptoKey = null;
      }
    }
  }

  // Obliczenie HMAC-SHA256 z danego ciagu tekstowego
  /** @param {string} message */
  async computeHmac(message) {
    const enc = new TextEncoder();
    const data = enc.encode(message);
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;

    if (cryptoApi && cryptoApi.subtle && this.cryptoKey) {
      try {
        const signatureBuf = await cryptoApi.subtle.sign('HMAC', this.cryptoKey, data);
        const hex = Array.from(new Uint8Array(signatureBuf), b => b.toString(16).padStart(2, '0')).join('');
        return `0x${hex}`;
      } catch (err) {
        console.warn('Web Crypto sign error, fallback to digest:', err);
      }
    }

    // Bezpieczny fallback SHA-256
    if (cryptoApi && cryptoApi.subtle) {
      const saltedData = enc.encode(`${this.secretKeyRaw}:${message}`);
      const buf = await cryptoApi.subtle.digest('SHA-256', saltedData);
      const hex = Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
      return `0x${hex}`;
    }

    // Ostateczny fallback hashowania bitowego
    let hash = 0;
    const str = `${this.secretKeyRaw}:${message}`;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return `0xfallback_${Math.abs(hash).toString(16).padStart(16, '0')}`;
  }

  /**
   * Generuje kryptograficzny podpis HMAC dla interakcji uzytkownika i dopisuje ja do shardu danych
   * @param {{ type?: string; text?: string; role?: string; details?: Record<string, unknown>; timestamp?: number }} [interaction]
   */
  async signInteraction(interaction = {}) {
    await this.initPromise;

    const timestamp = interaction.timestamp || Date.now();
    const type = interaction.type || 'interaction';
    const content = interaction.text || JSON.stringify(interaction.details || {}) || 'znak_tick';
    const prevSig = this.shardState.lastSignature;
    const nextIndex = this.shardState.chainIndex + 1;

    // Kanoniczny ciag danych wejsciowych dla podpisu HMAC
    const canonicalPayload = [
      this.shardId,
      nextIndex,
      prevSig,
      timestamp,
      type,
      content
    ].join('::');

    const signature = await this.computeHmac(canonicalPayload);
    const mitDigest = await getMitLicenseSha256();
    const coSignature = await this.computeHmac(`COSIGN_PROPRIETARY:${mitDigest}:${signature}:${nextIndex}`);

    // Zaktualizuj stan shardu
    this.shardState.previousSignature = prevSig;
    this.shardState.lastSignature = signature;
    this.shardState.lastCoSignature = coSignature;
    this.shardState.mitLicenseSha256 = mitDigest;
    this.shardState.chainIndex = nextIndex;
    this.shardState.lastSignedAt = timestamp;
    this.shardState.isAuthentic = true;
    this.shardState.statusLabel = 'AUTHENTIC';
    this.shardState.totalVerifiedInteractions += 1;

    // Zapisz wpis w historii ostatnich bloków wraz z hashem kanonicznym do prawdziwej weryfikacji łańcucha
    this.shardState.recentBlocks.push({
      index: nextIndex,
      type,
      prevSignature: prevSig,
      canonicalPayload,
      shortSignature: `${signature.slice(0, 10)}...${signature.slice(-6)}`,
      fullSignature: signature,
      coSignature,
      timestamp
    });

    if (this.shardState.recentBlocks.length > 50) {
      this.shardState.recentBlocks.shift();
    }

    // Logowanie audytu w enklawie
    ownerEnclave.logAudit('ZNAK_SHARD_SIGNED', `Dual HMAC block #${nextIndex} wygenerowany dla '${type}' (${signature.slice(0, 14)}... + coSig).`);

    this.savePersistedState();

    return {
      success: true,
      signature,
      coSignature,
      shortSignature: `${signature.slice(0, 10)}...${signature.slice(-6)}`,
      chainIndex: nextIndex,
      shardId: this.shardId,
      timestamp
    };
  }

  /**
   * Weryfikuje autentycznosc lokalnego shardu danych:
   * sprawdza format kryptograficzny podpisu, ciaglosc indeksow oraz przelicza HMAC-SHA256
   * kazdego zapisanego bloku wzgledem klucza Enklawy Wlasciciela.
   */
  async verifyShardAuthenticity() {
    const sig = this.shardState.lastSignature;
    const isHexHmac = typeof sig === 'string' && /^0x[0-9a-f]{64}$/i.test(sig);
    const isLegacyGenesis = sig === '0xgenesis_znak_7a89f41b9c20d61e9c71a3e8f420b75d' && this.shardState.chainIndex === 0;
    const isFallbackSig = typeof sig === 'string' && /^0xfallback_[0-9a-f]{16}$/i.test(sig);

    let chainIntact = typeof this.shardState.chainIndex === 'number' && this.shardState.chainIndex >= 0;
    let verifiedBlocks = 0;

    const blocks = Array.isArray(this.shardState.recentBlocks) ? this.shardState.recentBlocks : [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b || typeof b.index !== 'number' || typeof b.fullSignature !== 'string') {
        chainIntact = false;
        break;
      }
      if (i > 0) {
        const prev = blocks[i - 1];
        if (b.index !== prev.index + 1) {
          chainIntact = false;
          break;
        }
        if (b.prevSignature && b.prevSignature !== prev.fullSignature) {
          chainIntact = false;
          break;
        }
      }
      if (b.canonicalPayload) {
        const expected = await this.computeHmac(b.canonicalPayload);
        if (expected !== b.fullSignature) {
          chainIntact = false;
          break;
        }
      }
      verifiedBlocks += 1;
    }

    if (blocks.length > 0 && chainIntact) {
      const head = blocks[blocks.length - 1];
      if (head.fullSignature !== sig || head.index !== this.shardState.chainIndex) {
        chainIntact = false;
      }
    }

    const isEnclaveIntact = ownerEnclave.verifySignature(ownerEnclave.ownerProfile?.creatorSignature);
    const isAuthentic = Boolean((isHexHmac || isLegacyGenesis || isFallbackSig) && chainIntact && isEnclaveIntact);

    this.shardState.isAuthentic = isAuthentic;
    this.shardState.statusLabel = isAuthentic ? 'AUTHENTIC' : 'TAMPER_DETECTED';

    ownerEnclave.logAudit(
      'ZNAK_SHARD_VERIFICATION',
      `Weryfikacja shardu ${this.shardId}: status=${this.shardState.statusLabel}, bloków=${this.shardState.chainIndex}, sprawdzono=${verifiedBlocks}`
    );

    this.notify();

    return {
      isAuthentic,
      statusLabel: this.shardState.statusLabel,
      shardId: this.shardId,
      chainIndex: this.shardState.chainIndex,
      verifiedBlocks,
      lastSignature: this.shardState.lastSignature,
      shortSignature: `${String(this.shardState.lastSignature || '').slice(0, 10)}...${String(this.shardState.lastSignature || '').slice(-6)}`,
      algorithm: this.algorithm,
      totalInteractions: this.shardState.totalVerifiedInteractions,
      verifiedAt: Date.now()
    };
  }

  /**
   * Pobiera czytelny obiekt statusu shardu 'Znak' dla UI terminala
   */
  getShardStatus() {
    const sig = this.shardState.lastSignature || '0x000000000000';
    return {
      shardId: this.shardId,
      tokenSymbol: this.tokenSymbol,
      statusLabel: this.shardState.statusLabel,
      isAuthentic: this.shardState.isAuthentic,
      chainIndex: this.shardState.chainIndex,
      lastSignature: sig,
      lastCoSignature: this.shardState.lastCoSignature || null,
      mitLicenseSha256: this.shardState.mitLicenseSha256 || null,
      shortSignature: `${sig.slice(0, 8)}...${sig.slice(-4)}`,
      totalVerifiedInteractions: this.shardState.totalVerifiedInteractions,
      lastSignedAt: this.shardState.lastSignedAt,
      recentBlocks: this.shardState.recentBlocks
    };
  }

  /** @param {(status: ReturnType<IntegrityCard['getShardStatus']>) => void} listener */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    const status = this.getShardStatus();
    this.listeners.forEach(fn => {
      try { fn(status); } catch (err) { console.error(err); }
    });
  }
}

export const integrityCard = new IntegrityCard();
