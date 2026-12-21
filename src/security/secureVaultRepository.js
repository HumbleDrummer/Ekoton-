// Bezpieczne Repozytorium Danych Ekotone (Secure Data Vault Repository)
// Szyfrowanie At-Rest w standardzie Web Crypto API: AES-GCM (256-bit) + PBKDF2 (100,000 iteracji SHA-256)
// Izolowany magazyn IndexedDB z integralnością kryptograficzną

const VAULT_DB_NAME = 'ekotone_secure_vault_db';
const VAULT_DB_VERSION = 1;
const VAULT_STORE = 'encrypted_records';

export class SecureVaultRepository {
  constructor() {
    /** @type {IDBDatabase | null} */
    this.db = null;
    /** @type {CryptoKey | null} */
    this.cachedCryptoKey = null;
    /** @type {string | null} */
    this.vaultSalt = null;
    this.isUnlocked = false;
  }

  /** @returns {Promise<IDBDatabase>} */
  async openDB() {
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(VAULT_DB_NAME, VAULT_DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = /** @type {IDBOpenDBRequest} */ (e.target).result;
        if (!db.objectStoreNames.contains(VAULT_STORE)) {
          const store = db.createObjectStore(VAULT_STORE, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      };
      req.onsuccess = () => {
        this.db = req.result;
        resolve(this.db);
      };
      req.onerror = () => reject(req.error);
    });
  }

  // Wyprowadzanie klucza szyfrującego AES-GCM z hasła / biometrii za pomocą PBKDF2
  /**
   * @param {string} passphrase
   * @param {string} salt
   */
  async deriveKey(passphrase, salt) {
    const enc = new TextEncoder();
    const rawKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(passphrase),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );

    const derivedKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: enc.encode(salt),
        iterations: 100000,
        hash: 'SHA-256'
      },
      rawKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );

    this.cachedCryptoKey = derivedKey;
    this.isUnlocked = true;
    return derivedKey;
  }

  async ensureOpenTestKeyReady() {
    return this.cachedCryptoKey || null;
  }

  // Szyfrowanie rekordu danych (obiekt JSON -> szyfrogram AES-GCM z wektorem IV)
  /** @param {unknown} dataObj */
  async encryptData(dataObj) {
    if (!this.cachedCryptoKey) {
      throw new Error('Skarbiec zablokowany w Edycji Publicznej GitHub.');
    }

    const enc = new TextEncoder();
    const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV dla AES-GCM
    const encoded = enc.encode(JSON.stringify(dataObj));

    const cipherBuffer = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      this.cachedCryptoKey,
      encoded
    );

    return {
      iv: Array.from(iv),
      cipher: Array.from(new Uint8Array(cipherBuffer)),
      algorithm: 'AES-GCM-256'
    };
  }

  // Odszyfrowanie rekordu
  /** @param {{ iv: number[]; cipher: number[]; algorithm?: string }} encryptedPayload */
  async decryptData(encryptedPayload) {
    if (!this.cachedCryptoKey) {
      throw new Error('Skarbiec zablokowany w Edycji Publicznej GitHub.');
    }

    const iv = new Uint8Array(encryptedPayload.iv);
    const cipher = new Uint8Array(encryptedPayload.cipher);

    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      this.cachedCryptoKey,
      cipher
    );

    const dec = new TextDecoder();
    return JSON.parse(dec.decode(decryptedBuffer));
  }

  // Zapis zaszyfrowanego rekordu do repozytorium IndexedDB
  /**
   * @param {string} id
   * @param {string} category
   * @param {unknown} plainData
   */
  async saveRecord(id, category, plainData) {
    const db = await this.openDB();
    const encrypted = await this.encryptData(plainData);

    const record = {
      id,
      category,
      payload: encrypted,
      updatedAt: Date.now()
    };

    return new Promise((resolve, reject) => {
      const tx = db.transaction([VAULT_STORE], 'readwrite');
      const store = tx.objectStore(VAULT_STORE);
      const req = store.put(record);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  // Pobranie i odszyfrowanie rekordu
  /** @param {string} id */
  async getRecord(id) {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([VAULT_STORE], 'readonly');
      const store = tx.objectStore(VAULT_STORE);
      const req = store.get(id);
      req.onsuccess = async () => {
        const item = req.result;
        if (!item) {
          resolve(null);
          return;
        }
        try {
          const plain = await this.decryptData(item.payload);
          resolve({ id: item.id, category: item.category, data: plain, updatedAt: item.updatedAt });
        } catch (err) {
          reject(new Error('Błąd deszyfrowania rekordu. Niepoprawny klucz.'));
        }
      };
      req.onerror = () => reject(req.error);
    });
  }

  // Blokada skarbca i zniszczenie klucza w pamięci RAM
  lock() {
    this.cachedCryptoKey = null;
    this.isUnlocked = false;
  }
}

export const secureVaultRepository = new SecureVaultRepository();
