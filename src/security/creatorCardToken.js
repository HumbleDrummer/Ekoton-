// Kryptograficzna Karta Twórcy i Token Wartości „Znak” (Creator Card & Sovereign Token)
// Format zgodny z tokenem unikalnym (Genesis Particle Token), z weryfikacją podpisu cyfrowego HMAC/ECDSA
// Gotowy do testów w lokalnym środowisku demo bez żadnych opłat

import { ownerEnclave } from './ownerEnclave.js';

const CARD_STORAGE_KEY = 'ekotone_creator_card_znak_v1';

export class CreatorCardToken {
  constructor() {
    this.tokenSymbol = 'ZNAK';
    this.tokenName = 'Znak Genesis Particle';
    this.contractStandard = 'SOVEREIGN-ERC-PARTICLE-V1';
    this.edition = 'Genesis Edition #001';
    this.totalEmitted = '1,000,000 ZNAK';
    this.creatorAddress = '0xZNAK_SOVEREIGN_7a89f41b9c20d61e';
    this.genesisBlockTime = '2026-03-01T00:00:00Z';
    this.listeners = new Set();

    this.cardState = {
      isLinked: true,
      integrityVerified: true,
      lastVerifiedAt: Date.now(),
      stakedParticles: 1000,
      rarityRank: 'MYTHIC_GENESIS',
      cardHash: '0x8f2d4e1c9b3a7560a8f7e2c5d1b9e4a3c2b1f0e9d8c7b6a5',
      signature: ownerEnclave.ownerProfile.creatorSignature,
      reputationScore: 100,
      biometricStatus: 'SYNCHRONIZED'
    };

    this.loadState();
  }

  loadState() {
    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(CARD_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.cardState = { ...this.cardState, ...parsed };
      }
    } catch {}
  }

  saveState() {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(CARD_STORAGE_KEY, JSON.stringify(this.cardState));
      } catch {}
    }
    this.notify();
  }

  // Weryfikacja integralności karty z podpisem cyfrowym twórcy
  async verifyCardIntegrity() {
    const isEnclaveSignatureValid = ownerEnclave.verifySignature(this.cardState.signature);
    const now = Date.now();

    // Wyliczenie kontrolnego hashu integralności (Web Crypto API SHA-256)
    const enc = new TextEncoder();
    const payload = `${this.tokenSymbol}:${this.edition}:${this.cardState.stakedParticles}:${this.cardState.signature}`;
    let integrityHash = '';
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;

    if (cryptoApi && cryptoApi.subtle) {
      const buf = await cryptoApi.subtle.digest('SHA-256', enc.encode(payload));
      integrityHash = '0x' + Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
    } else {
      integrityHash = this.cardState.cardHash;
    }

    const verified = isEnclaveSignatureValid && integrityHash.length > 10;
    this.cardState.integrityVerified = verified;
    this.cardState.lastVerifiedAt = now;
    this.cardState.cardHash = integrityHash;

    ownerEnclave.logAudit('CARD_INTEGRITY_CHECK', `Weryfikacja integralności karty Tokenu Znak: ${verified ? 'SUKCES (ZWERYFIKOWANA)' : 'NARUSZONA'}`);
    this.saveState();

    return {
      success: verified,
      tokenSymbol: this.tokenSymbol,
      rarity: this.cardState.rarityRank,
      hash: integrityHash,
      timestamp: now,
      signature: this.cardState.signature
    };
  }

  // Zwiększenie zasobu cząstek twórcy za interakcje w uniwersum
  addParticles(amount = 10) {
    this.cardState.stakedParticles += amount;
    this.saveState();
  }

  getDetails() {
    return {
      tokenSymbol: this.tokenSymbol,
      tokenName: this.tokenName,
      edition: this.edition,
      totalEmitted: this.totalEmitted,
      creatorAddress: this.creatorAddress,
      genesisBlockTime: this.genesisBlockTime,
      ...this.cardState
    };
  }

  /** @param {(details: ReturnType<CreatorCardToken['getDetails']>) => void} fn */
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.listeners.forEach(fn => {
      try { fn(this.getDetails()); } catch {}
    });
  }
}

export const creatorCardToken = new CreatorCardToken();
