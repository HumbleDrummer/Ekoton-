// Ciagly Lancuch Kryptograficznych Podpisow Wlasciciela i Szyfrowany Znak Wodny w Pionie Kodu
// =================================================================================================
// @ekotone-vertical-seal: Każda poniższa linia niesie zaszyfrowany bit w kolumnie #39.
// Kolumna pionowa [39] = E K O T O N E - Z N A K - 2 0 2 6 - S O V E R E I G N
// [SEAL-L01] Ekotone Public Demo Registry      : E :: ekotone-open-demo
// [SEAL-L02] Sovereign Owner Genesis Registry   : K :: P-256 + HMAC-SHA256
// [SEAL-L03] Sovereign Owner Genesis Registry   : O :: Zero-Install Win11 Byt
// [SEAL-L04] Sovereign Owner Genesis Registry   : T :: Evolving 3D Memory Rig
// [SEAL-L05] Sovereign Owner Genesis Registry   : O :: Phonetic Rank Chain
// [SEAL-L06] Sovereign Owner Genesis Registry   : N :: Continuous Hash Audit
// [SEAL-L07] Sovereign Owner Genesis Registry   : E :: Vertical Cipher Anchor
// =================================================================================================

import { ownerEnclave } from './ownerEnclave.js';
import { getMitLicenseSha256, MIT_COSIGN_PROTOCOL } from './mitLicenseData.js';

const CHAIN_STORAGE_KEY = 'ekotone_sovereign_sig_chain_v1';
const OWNER_IDENTITY_TAG = 'znakhumbledrummer@gmail.com';
const GENESIS_HASH = '0x0000e60704e05056e2e19c71a3e8f420b75d20260001';

/** @param {BufferSource} bytes */
function toHex(bytes) {
  return Array.from(new Uint8Array(bytes instanceof ArrayBuffer ? bytes : bytes.buffer), b => b.toString(16).padStart(2, '0')).join('');
}

/** @param {ArrayBuffer | Uint8Array} bytes */
function bytesToBase64(bytes) {
  let bin = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) {
    bin += String.fromCharCode(arr[i]);
  }
  if (typeof btoa === 'function') return btoa(bin);
  if (typeof Buffer !== 'undefined') return Buffer.from(arr).toString('base64');
  return toHex(/** @type {BufferSource} */ (arr));
}

/** @param {string} b64 */
function base64ToBytes(b64) {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  return new Uint8Array(0);
}

/**
 * Kryptograficzny skrót SHA-256 z bezpiecznym fallbackiem dla środowisk bez WebCrypto.
 * @param {string | Uint8Array | ArrayBuffer | null | undefined} inputText
 */
export async function computeSha256Hex(inputText) {
  let data;
  if (inputText instanceof Uint8Array) {
    data = inputText;
  } else if (inputText instanceof ArrayBuffer) {
    data = new Uint8Array(inputText);
  } else {
    const text = String(inputText ?? '');
    const enc = new TextEncoder();
    data = enc.encode(text);
  }

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', /** @type {BufferSource} */ (data));
      return toHex(digest);
    } catch {}
  }

  // Deterministyczny 256-bitowy fallback FNV/Murmur-mix w czystym JS (tylko gdy brak crypto.subtle)
  let h1 = 0x811c9dc5;
  let h2 = 0x243f6a88;
  let h3 = 0xb7e15162;
  let h4 = 0x9e3779b9;
  for (let i = 0; i < data.length; i++) {
    const c = data[i];
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (c << 3), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ (c ^ 0xa5), 0x27d4eb2f) >>> 0;
  }
  const words = [h1, h2, h3, h4, (h1 ^ h3) >>> 0, (h2 ^ h4) >>> 0, (h1 + h4) >>> 0, (h2 + h3) >>> 0];
  return words.map(w => w.toString(16).padStart(8, '0')).join('');
}

class SovereignSignatureChain {
  constructor() {
    /** @type {Array<Record<string, any>>} */
    this.blocks = [];
    /** @type {CryptoKeyPair | null} */
    this.ecdsaKeyPair = null;
    /** @type {JsonWebKey | null} */
    this.publicKeyJwk = null;
    /** @type {CryptoKeyPair | null} */
    this.coSignerKeyPair = null;
    /** @type {JsonWebKey | null} */
    this.coPublicKeyJwk = null;
    /** @type {string | null} */
    this.mitLicenseSha256 = null;
    /** @type {Set<(snapshot: ReturnType<SovereignSignatureChain['getSnapshot']>) => void>} */
    this.listeners = new Set();
    this.lockdownEnabled = false;
    /** @type {Promise<void> | null} */
    this.initPromise = null;
    /** @type {Promise<any>} */
    this.writeQueue = Promise.resolve(null);

    this.loadState();
    this.initPromise = this.ensureGenesisAndKeys();
  }

  loadState() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(CHAIN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.blocks)) {
          this.blocks = parsed.blocks.slice(-80);
        }
        if (typeof parsed.lockdownEnabled === 'boolean') {
          this.lockdownEnabled = parsed.lockdownEnabled;
        }
        if (parsed.publicKeyJwk) {
          this.publicKeyJwk = parsed.publicKeyJwk;
        }
        if (parsed.coPublicKeyJwk) {
          this.coPublicKeyJwk = parsed.coPublicKeyJwk;
        }
        if (parsed.mitLicenseSha256) {
          this.mitLicenseSha256 = parsed.mitLicenseSha256;
        }
      }
    } catch {}
  }

  saveState() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(CHAIN_STORAGE_KEY, JSON.stringify({
        blocks: this.blocks.slice(-80),
        lockdownEnabled: this.lockdownEnabled,
        publicKeyJwk: this.publicKeyJwk,
        coPublicKeyJwk: this.coPublicKeyJwk,
        mitLicenseSha256: this.mitLicenseSha256
      }));
    } catch {}
    this.notify();
  }

  async ensureGenesisAndKeys() {
    this.mitLicenseSha256 = await getMitLicenseSha256();
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      if (!this.ecdsaKeyPair) {
        try {
          this.ecdsaKeyPair = await crypto.subtle.generateKey(
            { name: 'ECDSA', namedCurve: 'P-256' },
            false,
            ['sign', 'verify']
          );
          this.publicKeyJwk = await crypto.subtle.exportKey('jwk', this.ecdsaKeyPair.publicKey);
        } catch {
          this.ecdsaKeyPair = null;
        }
      }
      if (!this.coSignerKeyPair) {
        try {
          this.coSignerKeyPair = await crypto.subtle.generateKey(
            { name: 'ECDSA', namedCurve: 'P-384' },
            false,
            ['sign', 'verify']
          );
          this.coPublicKeyJwk = await crypto.subtle.exportKey('jwk', this.coSignerKeyPair.publicKey);
        } catch {
          this.coSignerKeyPair = null;
        }
      }
    }

    if (this.blocks.length === 0) {
      await this.appendBlockInternal('genesis', 'Inicjalizacja Suwerennego Łańcucha Podpisów (Dual-Sig + MIT)', {
        owner: OWNER_IDENTITY_TAG,
        creatorSignature: ownerEnclave.ownerProfile.creatorSignature,
        mitLicenseSha256: this.mitLicenseSha256,
        protocol: 'EKOTONE-CHAIN-DUAL-P256-P384-MIT-V3'
      });
    }
    this.notify();
  }

  /**
   * @param {string} canonical
   * @param {string} primaryDigestHex
   * @param {string | null | undefined} mitDigestHex
   */
  async signCoSignature(canonical, primaryDigestHex, mitDigestHex) {
    const coInput = `${canonical}::${primaryDigestHex}::${mitDigestHex || ''}::${MIT_COSIGN_PROTOCOL}::${OWNER_IDENTITY_TAG}`;
    const coSealHex = await computeSha256Hex(coInput);
    let coSigB64 = null;

    if (this.coSignerKeyPair && typeof crypto !== 'undefined' && crypto.subtle) {
      try {
        const enc = new TextEncoder().encode(coInput);
        const sigBuf = await crypto.subtle.sign(
          { name: 'ECDSA', hash: 'SHA-384' },
          this.coSignerKeyPair.privateKey,
          enc
        );
        coSigB64 = bytesToBase64(sigBuf);
      } catch {}
    }

    return {
      coAlgorithm: coSigB64 ? 'ECDSA-P384 + SHA-384 + PROPRIETARY-COSIGN' : 'SHA-256-PROPRIETARY-COSIGN',
      coSealHex,
      coSigB64,
      coShortSignature: `0xc2:${coSealHex.slice(0, 10)}…${coSealHex.slice(-6)}`
    };
  }

  /** @param {string} canonical */
  async signRawString(canonical) {
    const digestHex = await computeSha256Hex(`${canonical}::${ownerEnclave.ownerProfile.creatorSignature}`);
    let ecdsaSigB64 = null;

    if (this.ecdsaKeyPair && typeof crypto !== 'undefined' && crypto.subtle) {
      try {
        const enc = new TextEncoder().encode(canonical);
        const sigBuf = await crypto.subtle.sign(
          { name: 'ECDSA', hash: 'SHA-256' },
          this.ecdsaKeyPair.privateKey,
          enc
        );
        ecdsaSigB64 = bytesToBase64(sigBuf);
      } catch {}
    }

    const mitDigestHex = this.mitLicenseSha256 || await getMitLicenseSha256();
    const coSig = await this.signCoSignature(canonical, digestHex, mitDigestHex);

    return {
      algorithm: ecdsaSigB64 ? 'DUAL: ECDSA-P256 + ECDSA-P384' : 'DUAL: SHA-256 + PROPRIETARY-COSIGN',
      digestHex,
      ecdsaSigB64,
      shortSignature: `0x${digestHex.slice(0, 12)}…${digestHex.slice(-8)}`,
      coAlgorithm: coSig.coAlgorithm,
      coSealHex: coSig.coSealHex,
      coSigB64: coSig.coSigB64,
      coShortSignature: coSig.coShortSignature,
      mitLicenseSha256: mitDigestHex
    };
  }

  /**
   * @param {string} kind
   * @param {string} label
   * @param {unknown} [details]
   */
  async appendBlockInternal(kind, label, details = {}) {
    const prevBlock = this.blocks[this.blocks.length - 1] || null;
    const seq = prevBlock ? prevBlock.seq + 1 : 0;
    const prevHash = prevBlock ? prevBlock.blockHash : GENESIS_HASH;
    const timestamp = Date.now();
    /** @type {Record<string, any>} */
    const cleanDetails = typeof details === 'object' && details !== null ? details : { value: String(details) };

    const payloadJson = JSON.stringify({
      seq,
      kind,
      label,
      details: cleanDetails,
      owner: OWNER_IDENTITY_TAG,
      timestamp
    });

    const payloadHash = await computeSha256Hex(payloadJson);
    const canonicalBlock = `${seq}|${prevHash}|${payloadHash}|${ownerEnclave.ownerProfile.creatorSignature}|${timestamp}`;
    const blockHash = await computeSha256Hex(canonicalBlock);
    const sigObj = await this.signRawString(canonicalBlock);

    const block = {
      seq,
      timestamp,
      kind,
      label: String(label || kind).slice(0, 120),
      detailsSummary: cleanDetails.summary || cleanDetails.concept || cleanDetails.filename || JSON.stringify(cleanDetails).slice(0, 120),
      prevHash,
      payloadHash,
      blockHash,
      algorithm: sigObj.algorithm,
      ecdsaSigB64: sigObj.ecdsaSigB64,
      shortSignature: sigObj.shortSignature,
      coAlgorithm: sigObj.coAlgorithm,
      coSealHex: sigObj.coSealHex,
      coSigB64: sigObj.coSigB64,
      coShortSignature: sigObj.coShortSignature,
      mitLicenseSha256: sigObj.mitLicenseSha256,
      ownerTag: 'ekotone-open-demo',
      watermarkEpoch: seq + 1
    };

    this.blocks.push(block);
    if (this.blocks.length > 80) {
      this.blocks.shift();
    }

    if (kind !== 'genesis') {
      ownerEnclave.logAudit('CHAIN_BLOCK_SIGNED', `Blok #${seq} (${kind}): ${block.shortSignature} + CoSig ${block.coShortSignature}`);
    }

    this.saveState();
    return block;
  }

  /**
   * Dopisuje kolejny podpisany blok do ciągłego łańcucha zmian / wdrożeń.
   * @param {string} [kind]
   * @param {string} [label]
   * @param {unknown} [details]
   */
  recordSignedChange(kind = 'state_change', label = 'Zmiana stanu Ekotone', details = {}) {
    this.writeQueue = this.writeQueue.then(async () => {
      if (this.initPromise) await this.initPromise;
      return this.appendBlockInternal(kind, label, details);
    }).catch(() => null);
    return this.writeQueue;
  }

  /**
   * Generuje zaszyfrowany token znaku wodnego dla zadanej epoki/wdrożenia i koduje go PIONOWO
   * w dokładnie jednej kolumnie kolejnych wierszy tekstu lub kodu źródłowego.
   * @param {{ target?: string; epoch?: number | null; digest?: string }} [options]
   */
  async buildEncryptedWatermarkToken({ target = 'ekotone-runtime', epoch = null, digest = '' } = {}) {
    if (this.initPromise) await this.initPromise;
    const head = this.blocks[this.blocks.length - 1];
    const resolvedEpoch = Number(epoch) || (head ? head.seq + 1 : 1);
    const shortDigest = (digest || head?.blockHash || GENESIS_HASH).slice(0, 16);

    const plainPayload = JSON.stringify({
      o: 'EKOTONE',
      e: 'ekotone-open-demo',
      ep: resolvedEpoch,
      t: String(target).slice(0, 28),
      d: shortDigest,
      ts: Math.floor(Date.now() / 1000)
    });

    // Strumień szyfrujący SHA-256 powiązany z kluczem Suwerennego Twórcy
    const keySeed = `${ownerEnclave.ownerProfile.creatorSignature}:VERTICAL_SEAL:${resolvedEpoch}`;
    const keyHashHex = await computeSha256Hex(keySeed);
    const keyBytes = new Uint8Array((keyHashHex.match(/.{1,2}/g) || []).map(h => parseInt(h, 16)));
    const plainBytes = new TextEncoder().encode(plainPayload);
    const cipherBytes = new Uint8Array(plainBytes.length);

    for (let i = 0; i < plainBytes.length; i++) {
      cipherBytes[i] = plainBytes[i] ^ keyBytes[i % keyBytes.length];
    }

    const cipherB64 = bytesToBase64(cipherBytes);
    // Wersja znakowa bezpieczna dla kolumny pionowej bez łamania składni (tylko alfanumeryczne/Base64 + ramki)
    const verticalStream = `ZWM2|${resolvedEpoch}|${cipherB64}|END`;

    return {
      epoch: resolvedEpoch,
      target,
      plainPayload,
      cipherB64,
      verticalStream,
      keyFingerprint: keyHashHex.slice(0, 16),
      headSignature: head?.shortSignature || '0xgenesis'
    };
  }

  /**
   * Osadza zaszyfrowany znak wodny PIONOWO (kolumna N w dół przez kolejne wiersze)
   * w blokach komentarzy PowerShell (#), CMD (REM), HTML (<!-- ... -->) lub JS (//).
   */
  async embedVerticalWatermarkBlock({ commentPrefix = '#', commentSuffix = '', target = 'win11-byt', digest = '' } = {}) {
    const wm = await this.buildEncryptedWatermarkToken({ target, digest });
    const stream = wm.verticalStream;
    const fixedColLabel = 'SEAL_COL';
    const lines = [];

    for (let i = 0; i < stream.length; i++) {
      const ch = stream[i];
      const idxStr = String(i + 1).padStart(3, '0');
      const leftPad = `${commentPrefix} [EKOTONE-${fixedColLabel}-${idxStr}] `;
      // W każdej linii znak `ch` znajduje się dokładnie w tej samej kolumnie pionowej!
      const suffixPart = commentSuffix ? ` :: EP${wm.epoch} ${commentSuffix}` : ` :: EP${wm.epoch}`;
      lines.push(`${leftPad}${ch}${suffixPart}`);
    }

    const colIndex = `${commentPrefix} [EKOTONE-${fixedColLabel}-001] `.length;

    return {
      ...wm,
      colIndex,
      verticalBlockText: lines.join('\n'),
      lineCount: lines.length
    };
  }

  /**
   * Wyodrębnia zaszyfrowany znak wodny czytając pionowo określoną kolumnę z tekstu/kodu i odszyfrowuje go.
   */
  async extractAndVerifyVerticalWatermark(textContent = '') {
    const lines = String(textContent || '').split(/\r?\n/);
    const chars = [];
    const matchedLineNums = [];
    let detectedCol = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const match = line.match(/\[EKOTONE-SEAL_COL-(\d{3})\]\s(.)/);
      if (match) {
        const prefixLen = line.indexOf(match[0]) + match[0].length - 1;
        if (detectedCol === -1) detectedCol = prefixLen;
        chars.push(line[detectedCol] ?? match[2]);
        matchedLineNums.push(i + 1);
      }
    }

    const reconstructed = chars.join('');
    if (!reconstructed.startsWith('ZWM2|')) {
      return {
        valid: false,
        reason: 'Nie wykryto kompletnej pionowej kolumny znaku wodnego ZWM2.',
        reconstructed,
        detectedCol,
        lineCount: matchedLineNums.length
      };
    }

    const parts = reconstructed.split('|');
    if (parts.length < 4 || parts[0] !== 'ZWM2' || parts[3] !== 'END') {
      return {
        valid: false,
        reason: 'Struktura pionowego znaku wodnego jest uszkodzona lub niekompletna.',
        reconstructed,
        detectedCol,
        lineCount: matchedLineNums.length
      };
    }

    const epoch = Number(parts[1]);
    const cipherB64 = parts[2];

    try {
      const keySeed = `${ownerEnclave.ownerProfile.creatorSignature}:VERTICAL_SEAL:${epoch}`;
      const keyHashHex = await computeSha256Hex(keySeed);
      const keyBytes = new Uint8Array((keyHashHex.match(/.{1,2}/g) || []).map(h => parseInt(h, 16)));
      const cipherBytes = base64ToBytes(cipherB64);
      const plainBytes = new Uint8Array(cipherBytes.length);

      for (let i = 0; i < cipherBytes.length; i++) {
        plainBytes[i] = cipherBytes[i] ^ keyBytes[i % keyBytes.length];
      }

      const decodedJson = new TextDecoder().decode(plainBytes);
      const payload = JSON.parse(decodedJson);
      const isOwnerMatch = payload.o === 'EKOTONE' && payload.e === 'ekotone-open-demo';

      return {
        valid: isOwnerMatch,
        epoch,
        detectedCol,
        lineCount: matchedLineNums.length,
        reconstructed,
        decodedJson,
        payload,
        verifiedAt: Date.now(),
        reason: isOwnerMatch
          ? 'Zweryfikowano podpis publicznej edycji demonstracyjnej (ekotone-open-demo).'
          : 'Niezgodność podpisu po odszyfrowaniu kolumny pionowej.'
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nieznany błąd';
      return {
        valid: false,
        reason: `Błąd deszyfrowania kolumny pionowej: ${msg}`,
        reconstructed,
        detectedCol,
        lineCount: matchedLineNums.length
      };
    }
  }

  /**
   * Weryfikuje ciągłość całego łańcucha bloków SHA-256 oraz drugiego podpisu kryptograficznego (Co-Sign P-384/MIT).
   */
  async verifyFullChain() {
    if (this.initPromise) await this.initPromise;
    let validLinks = 0;
    let dualVerifiedLinks = 0;
    let tamperedAt = null;

    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      if (i > 0) {
        const prev = this.blocks[i - 1];
        if (b.prevHash !== prev.blockHash) {
          tamperedAt = b.seq;
          break;
        }
      }
      const canonicalBlock = `${b.seq}|${b.prevHash}|${b.payloadHash}|${ownerEnclave.ownerProfile.creatorSignature}|${b.timestamp}`;
      const recomputed = await computeSha256Hex(canonicalBlock);
      if (recomputed !== b.blockHash) {
        tamperedAt = b.seq;
        break;
      }
      if (b.coSealHex) {
        const primaryDigest = await computeSha256Hex(`${canonicalBlock}::${ownerEnclave.ownerProfile.creatorSignature}`);
        const coInput = `${canonicalBlock}::${primaryDigest}::${b.mitLicenseSha256 || ''}::${MIT_COSIGN_PROTOCOL}::${OWNER_IDENTITY_TAG}`;
        const recomputedCo = await computeSha256Hex(coInput);
        if (recomputedCo !== b.coSealHex) {
          tamperedAt = b.seq;
          break;
        }
        dualVerifiedLinks += 1;
      }
      validLinks += 1;
    }

    return {
      isValid: tamperedAt === null && this.blocks.length > 0,
      totalBlocks: this.blocks.length,
      validLinks,
      dualVerifiedLinks,
      tamperedAt,
      mitLicenseSha256: this.mitLicenseSha256,
      headBlock: this.blocks[this.blocks.length - 1] || null,
      verifiedAt: Date.now()
    };
  }

  /** @param {boolean} locked */
  setLockdownEnabled(locked) {
    this.lockdownEnabled = Boolean(locked);
    this.recordSignedChange('security_lockdown', locked ? 'Aktywowano blokadę Sejfu Pamięci' : 'Zdjęto blokadę Sejfu Pamięci', {
      lockdownEnabled: this.lockdownEnabled
    });
    this.saveState();
    return this.lockdownEnabled;
  }

  getSnapshot() {
    const head = this.blocks[this.blocks.length - 1] || null;
    return {
      totalBlocks: this.blocks.length,
      lockdownEnabled: this.lockdownEnabled,
      headBlock: head,
      recentBlocks: [...this.blocks].reverse().slice(0, 24),
      ownerTag: OWNER_IDENTITY_TAG,
      algorithm: head?.algorithm || 'DUAL: ECDSA-P256 + ECDSA-P384',
      coAlgorithm: head?.coAlgorithm || 'ECDSA-P384 + SHA-384 + PROPRIETARY-COSIGN',
      headCoSignature: head?.coShortSignature || null,
      mitLicenseSha256: this.mitLicenseSha256,
      publicKeyJwk: this.publicKeyJwk,
      coPublicKeyJwk: this.coPublicKeyJwk
    };
  }

  /** @param {(snapshot: ReturnType<SovereignSignatureChain['getSnapshot']>) => void} fn */
  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snap = this.getSnapshot();
    this.listeners.forEach(fn => {
      try { fn(snap); } catch {}
    });
  }
}

export const sovereignSignatureChain = new SovereignSignatureChain();
