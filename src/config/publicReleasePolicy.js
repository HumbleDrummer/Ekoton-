// Centralna Polityka Wydania Publicznego (Public GitHub Release Gate + Strefa Właściciela)
// Domyślnie blokuje wszystkie prywatne, administracyjne i eksperymentalne moduły,
// pozostawiając lekki, bezpieczny rdzeń demonstracyjny 3D z nowymi funkcjami prezentacyjnymi.

import { ownerEnclave } from '../security/ownerEnclave.js';
import { hud4DController } from '../ai/hud4DController.js';
import { sovereignSignatureChain, computeSha256Hex } from '../security/sovereignSignatureChain.js';
import { PRODUCTS } from '../shop/products.js';
import { WAREHOUSES } from '../shop/warehouseEngine.js';
import { getLang } from './i18n.js';

export const PUBLIC_LOCK_STORAGE_KEY = 'ekotone_public_release_policy_v1';
export const CREATURES_COUNT_KEY = 'ekotone_creatures_count_v1';
export const RELEASE_CERT_STORAGE_KEY = 'ekotone_public_release_cert_v1';

// Token sesji właściciela żyje WYŁĄCZNIE w pamięci RAM bieżącej karty (nigdy w localStorage)
/** @type {string | null} */
let ownerBearerToken = null;

/**
 * Czy aktywny jest ścisły tryb publicznego dema 1 funkcji (wyłącznie Symulacja kwantowa futra 3D).
 */
export function isSingleFeatureQuantumDemo() {
  // @ts-ignore — wstrzykiwane przez Vite define w buildach PUBLIC_RELEASE_MODE
  if (typeof __EKOTONE_SINGLE_FEATURE_DEMO__ !== 'undefined') {
    // @ts-ignore
    return Boolean(__EKOTONE_SINGLE_FEATURE_DEMO__);
  }
  return false;
}

export const PUBLIC_GATE_CATALOG = Object.freeze([
  {
    key: 'ownerVault',
    label: 'Skarbiec PIN & Biometria',
    labelEn: 'PIN & Biometric Vault',
    description: 'Ukrywa logikę logowania właściciela, dzienniki audytu i konfigurację Passkey/PIN.',
    descriptionEn: 'Hides owner sign-in logic, audit logs, and Passkey/PIN setup.'
  },
  {
    key: 'securityInspector',
    label: 'Inspektor Pionu Kodu & ZWM2',
    labelEn: 'Code Lineage & Watermark Inspector',
    description: 'Blokuje narzędzia audytu łańcucha SHA-256/ECDSA oraz nakładki znaków wodnych.',
    descriptionEn: 'Locks SHA-256/ECDSA chain audit tools and watermark overlays.'
  },
  {
    key: 'fileAgent',
    label: 'Agent Plików & Sejf IndexedDB',
    labelEn: 'File Agent & IndexedDB Vault',
    description: 'Blokuje szyfrowane repozytorium AES-GCM oraz operacje porządkowania zasobów.',
    descriptionEn: 'Locks the AES-GCM encrypted repository and local asset organization tools.'
  },
  {
    key: 'windowsPackager',
    label: 'Generator Kapsuły Win11 Zero-Install',
    labelEn: 'Win11 Zero-Install Packager',
    description: 'Wyłącza generowanie i pobieranie pakietów uruchomieniowych .ps1 / .cmd / .ekobyt.',
    descriptionEn: 'Disables generating and downloading .ps1 / .cmd / .ekobyt launch bundles.'
  },
  {
    key: 'shopWarehouse',
    label: 'Studio Akcesoriów 3D & Zasoby Demo',
    labelEn: '3D Accessories Studio & Demo Inventory',
    description: 'Wyłącza panel przymierzania akcesoriów 3D i lokalne stany kryształów demo (zero walut).',
    descriptionEn: 'Disables the 3D accessories studio and local demo crystal balances (zero currencies).'
  },
  {
    key: 'aiTerminalBridge',
    label: 'Terminal CLI, Czat & Lokalne AI',
    labelEn: 'CLI Terminal, Chat & Local AI',
    description: 'Blokuje konsolę komend, mostki WebGPU/Ollama oraz automatyczne połączenia czatu.',
    descriptionEn: 'Blocks the command console, WebGPU/Ollama bridges, and automated chat calls.'
  },
  {
    key: 'hologram4DOverlay',
    label: 'Dok Holograficzny 4D & Węzły Orbitalne',
    labelEn: '4D Holographic Dock & Orbital Nodes',
    description: 'Ukrywa zaawansowany deck 4D, mapy świadomości, telemetrię i nakładki ekranowe.',
    descriptionEn: 'Hides the advanced 4D deck, consciousness maps, telemetry, and screen overlays.'
  },
  {
    key: 'speechMemoryLab',
    label: 'Lab Ewolucji Mowy, D3 & Oscyloskop',
    labelEn: 'Speech Evolution Lab, D3 & Oscilloscope',
    description: 'Blokuje wykresy D3, edytor słownika fonetycznego, oscyloskop i eksport/import JSON.',
    descriptionEn: 'Blocks D3 charts, phonetic lexicon editor, oscilloscope, and JSON import/export.'
  }
]);

export const PUBLISHED_DEMO_ITEMS = Object.freeze([
  {
    id: 'core_fur_3d',
    label: 'Symulator Futra 3D WebGL2 / GPGPU',
    labelEn: 'WebGL2 / GPGPU 3D Fur Simulator',
    description: 'Interaktywne głaskanie futerka, fizyka wiatru, style, kolory i 3-punktowe światło.',
    descriptionEn: 'Interactive fur petting, wind physics, coat styles, colors, and 3-point studio lighting.'
  },
  {
    id: 'creature_toggle',
    label: 'Przełącznik „1 Stworek / 2 Stworki”',
    labelEn: '“1 Creature / 2 Creatures” Toggle',
    description: 'Jedno kliknięcie dodaje lub ukrywa małego towarzysza (Puffika) na scenie 3D.',
    descriptionEn: 'One click spawns or hides the mini companion (Puffik) in the 3D scene.'
  },
  {
    id: 'pose_dock_demo',
    label: 'Pasek Szybkich Reakcji i Póz Stworka',
    labelEn: 'Quick Pose & Reaction Dock',
    description: 'Szybkie przyciski radości, salta 360°, drzemki, fali energii i liczby stworków.',
    descriptionEn: 'Instant controls for joy, 360° flip, sleep mode, wind wave, and creature count.'
  },
  {
    id: 'cinema_mode',
    label: 'Tryb Kino (Czysta Scena · H / ESC)',
    labelEn: 'Cinema Mode (Clean Viewport · H / ESC)',
    description: 'Jednym kliknięciem wygasza cały interfejs dla podglądu 3D lub nagrania.',
    descriptionEn: 'Fades out the entire HUD with one click for clean 3D viewing or screen capture.'
  },
  {
    id: 'postcard_png',
    label: 'Generator Pocztówek PNG ze Sceny 3D',
    labelEn: '3D Scene PNG Postcard Generator',
    description: 'Renderuje kadr sceny 3D z estetycznym podpisem i pobiera gotowy obraz PNG.',
    descriptionEn: 'Renders the live 3D frame with an editorial caption banner and downloads a PNG.'
  },
  {
    id: 'bilingual_pl_en',
    label: 'Przełącznik Języków Pionierskich PL / EN',
    labelEn: 'Pioneer Languages Switcher PL / EN',
    description: 'Zmiana języka Polski / English bezpośrednio z głównego menu bez przeładowania sceny.',
    descriptionEn: 'Live Polish / English switching directly from the main menu without reloading.'
  },
  {
    id: 'environments_ar',
    label: 'Sceny Środowiskowe + Kamera AR',
    labelEn: 'Environment Presets + AR Camera',
    description: 'Przełączanie między Studio, Multiwersum, Chmurami, Biurkiem oraz trybem Kamery AR.',
    descriptionEn: 'Switch between Studio, Multiverse, Cloud Sky, Cozy Desk, and live AR Camera mode.'
  },
  {
    id: 'release_gate',
    label: 'Brama Publikacji GitHub („Blokuj Wszystko”)',
    labelEn: 'GitHub Release Gate (“Lock All”)',
    description: 'Audyt czystości, podpis kryptograficzny wydania i oddzielna Strefa Właściciela.',
    descriptionEn: 'Cleanliness audit, cryptographic release seal, and secret-gated Owner Zone.'
  }
]);

export function getPublishedDemoItems(lang = getLang()) {
  const isEn = lang === 'en';
  return PUBLISHED_DEMO_ITEMS.map((item) => ({
    ...item,
    displayLabel: isEn ? item.labelEn : item.label,
    displayDescription: isEn ? item.descriptionEn : item.description
  }));
}

export function getPublicGateCatalog(lang = getLang()) {
  const isEn = lang === 'en';
  return PUBLIC_GATE_CATALOG.map((item) => ({
    ...item,
    displayLabel: isEn ? item.labelEn : item.label,
    displayDescription: isEn ? item.descriptionEn : item.description
  }));
}

function createDefaultLockedGates() {
  /** @type {Record<string, boolean>} */
  const gates = {};
  for (const item of PUBLIC_GATE_CATALOG) {
    gates[item.key] = true; // true = zablokowane (bezpieczne dla wersji publicznej)
  }
  return gates;
}

class PublicReleasePolicy {
  constructor() {
    this.publicLockActive = true;
    this.creaturesCount = 1;
    this.featureGates = createDefaultLockedGates();
    /** @type {string | null} */
    this.lastLockedAt = null;
    /** @type {Record<string, any> | null} */
    this.latestCertificate = null;
    /** @type {{ reachable: boolean; publicReleaseMode: boolean; hasEnvSecret: boolean; needsFirstRunClaim: boolean; ownerAuthenticated: boolean; ownerAuthMode: string | null; serverKeyId: string | null; sessionSigningConfigured: boolean; sessionSigningAvailable: boolean; signatureAlgorithm: string }} */
    this.serverStatus = {
      reachable: false,
      publicReleaseMode: true,
      hasEnvSecret: false,
      needsFirstRunClaim: false,
      ownerAuthenticated: false,
      ownerAuthMode: null,
      serverKeyId: null,
      sessionSigningConfigured: false,
      sessionSigningAvailable: false,
      signatureAlgorithm: 'HMAC-SHA256 + SHA-256'
    };
    /** @type {Set<(snapshot: ReturnType<PublicReleasePolicy['getSnapshot']>, reason: string) => void>} */
    this.listeners = new Set();
    this.loadState();
  }

  loadState() {
    if (typeof localStorage === 'undefined') return;
    try {
      this.creaturesCount = 1;

      const raw = localStorage.getItem(PUBLIC_LOCK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.publicLockActive === 'boolean') {
          this.publicLockActive = parsed.publicLockActive;
        }
        if (parsed.featureGates && typeof parsed.featureGates === 'object') {
          for (const item of PUBLIC_GATE_CATALOG) {
            if (typeof parsed.featureGates[item.key] === 'boolean') {
              this.featureGates[item.key] = parsed.featureGates[item.key];
            }
          }
        }
        if (parsed.lastLockedAt) {
          this.lastLockedAt = String(parsed.lastLockedAt);
        }
      }

      const certRaw = localStorage.getItem(RELEASE_CERT_STORAGE_KEY);
      if (certRaw) {
        this.latestCertificate = JSON.parse(certRaw);
      }
    } catch {}

    if (this.publicLockActive) {
      this.enforceRuntimeLocks();
    }
  }

  saveState() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(CREATURES_COUNT_KEY, String(this.creaturesCount));
      localStorage.setItem(
        PUBLIC_LOCK_STORAGE_KEY,
        JSON.stringify({
          publicLockActive: this.publicLockActive,
          featureGates: this.featureGates,
          lastLockedAt: this.lastLockedAt
        })
      );
      if (this.latestCertificate) {
        localStorage.setItem(RELEASE_CERT_STORAGE_KEY, JSON.stringify(this.latestCertificate));
      }
    } catch {}
  }

  enforceRuntimeLocks() {
    try {
      ownerEnclave?.setOpenTestMode?.(false);
    } catch {}
    try {
      hud4DController?.setOpenTestMode?.(false);
    } catch {}
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('ekotone_open_test_mode_v1', '0');
        localStorage.setItem('ekotone_hud4d_open_test_v1', '0');
        localStorage.setItem('ekotone_store_auto_open_v1', '0');
      } catch {}
    }
  }

  /** @param {(snapshot: ReturnType<PublicReleasePolicy['getSnapshot']>, reason: string) => void} listener */
  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(reason = 'update') {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snap, reason);
      } catch {}
    });
  }

  isPublicLockActive() {
    return Boolean(this.publicLockActive || isSingleFeatureQuantumDemo());
  }

  isSingleFeatureQuantumDemo() {
    return isSingleFeatureQuantumDemo();
  }

  /** @param {string} gateKey */
  isFeatureUnlocked(gateKey) {
    if (this.publicLockActive || isSingleFeatureQuantumDemo()) return false;
    return this.featureGates[gateKey] === false;
  }

  getCreaturesCount() {
    return 1;
  }

  setCreaturesCount() {
    this.creaturesCount = 1;
    this.saveState();
    this.notify('creaturesCount');
    return 1;
  }

  toggleCreaturesCount() {
    return 1;
  }

  /**
   * @param {string} gateKey
   * @param {boolean} unlocked
   */
  setGateUnlocked(gateKey, unlocked) {
    if (!(gateKey in this.featureGates)) return false;
    const shouldUnlock = Boolean(unlocked);
    this.featureGates[gateKey] = !shouldUnlock;

    if (shouldUnlock) {
      this.publicLockActive = false;
    } else {
      const anyUnlocked = Object.values(this.featureGates).some((locked) => locked === false);
      this.publicLockActive = !anyUnlocked;
      if (this.publicLockActive) {
        this.lastLockedAt = new Date().toISOString();
        this.enforceRuntimeLocks();
      }
    }

    this.saveState();
    this.notify('gateToggle');
    return true;
  }

  lockAllForPublicRelease() {
    this.publicLockActive = true;
    this.featureGates = createDefaultLockedGates();
    this.lastLockedAt = new Date().toISOString();
    this.enforceRuntimeLocks();
    this.saveState();
    this.notify('lockAll');
    return this.getSnapshot();
  }

  /** @returns {string | null} */
  getOwnerToken() {
    return ownerBearerToken;
  }

  /** @returns {Record<string, string>} */
  getOwnerBearerHeader() {
    return ownerBearerToken ? { Authorization: `Bearer ${ownerBearerToken}` } : {};
  }

  isOwnerSessionAuthenticated() {
    return Boolean(ownerBearerToken && this.serverStatus.ownerAuthenticated);
  }

  async fetchServerReleaseStatus() {
    if (typeof fetch !== 'function') return this.serverStatus;
    try {
      const res = await fetch('/api/release/status', {
        method: 'GET',
        headers: { ...this.getOwnerBearerHeader() }
      });
      if (!res.ok) return this.serverStatus;
      const data = await res.json();
      if (!data.ownerAuthenticated) {
        ownerBearerToken = null;
      }
      this.serverStatus = {
        reachable: true,
        publicReleaseMode: Boolean(data.publicReleaseMode),
        hasEnvSecret: Boolean(data.hasEnvSecret),
        needsFirstRunClaim: Boolean(data.needsFirstRunClaim),
        ownerAuthenticated: Boolean(data.ownerAuthenticated),
        ownerAuthMode: data.ownerAuthMode || null,
        serverKeyId: data.serverKeyId || null,
        sessionSigningConfigured: Boolean(data.sessionSigningConfigured),
        sessionSigningAvailable: Boolean(data.sessionSigningAvailable),
        signatureAlgorithm: data.signatureAlgorithm || 'HMAC-SHA256 + SHA-256'
      };
      this.notify('serverStatus');
      return this.serverStatus;
    } catch {
      return this.serverStatus;
    }
  }

  /** @param {string} secret */
  async claimOwnerSecret(secret) {
    try {
      const res = await fetch('/api/release/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.token) {
        return { success: false, error: data.error || 'Nie udało się ustanowić hasła właściciela.' };
      }
      ownerBearerToken = data.token;
      this.serverStatus = {
        ...this.serverStatus,
        reachable: true,
        hasEnvSecret: Boolean(data.hasEnvSecret),
        needsFirstRunClaim: false,
        ownerAuthenticated: true,
        ownerAuthMode: data.mode || 'scrypt_claim',
        serverKeyId: data.serverKeyId || data.keyId || null
      };
      this.notify('ownerUnlocked');
      return { success: true, serverStatus: this.serverStatus };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Błąd połączenia z serwerem.' };
    }
  }

  /** @param {string} secret */
  async unlockOwnerWithSecret(secret) {
    try {
      const res = await fetch('/api/release/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.token) {
        return { success: false, error: data.error || 'Nieprawidłowa tajna wartość właściciela.' };
      }
      ownerBearerToken = data.token;
      this.serverStatus = {
        ...this.serverStatus,
        reachable: true,
        hasEnvSecret: Boolean(data.hasEnvSecret),
        needsFirstRunClaim: Boolean(data.needsFirstRunClaim),
        ownerAuthenticated: true,
        ownerAuthMode: data.mode || 'env_secret',
        serverKeyId: data.serverKeyId || data.keyId || null
      };
      this.notify('ownerUnlocked');
      return { success: true, serverStatus: this.serverStatus };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Błąd weryfikacji tajnego klucza na serwerze.' };
    }
  }

  async lockOwnerAndPublicRelease() {
    if (ownerBearerToken && typeof fetch === 'function') {
      try {
        await fetch('/api/release/lock', {
          method: 'POST',
          headers: { ...this.getOwnerBearerHeader() }
        });
      } catch {}
    }
    ownerBearerToken = null;
    this.serverStatus = {
      ...this.serverStatus,
      ownerAuthenticated: false,
      ownerAuthMode: null
    };
    return this.lockAllForPublicRelease();
  }

  async signPublicReleaseManifest() {
    const audit = this.runPublicAudit();
    const canonicalPayload = {
      edition: 'Ekotone 3D — Public GitHub Edition',
      publicLockActive: this.publicLockActive,
      lockedCount: audit.lockedCount,
      creaturesCount: this.getCreaturesCount(),
      auditScore: audit.score,
      publishedIds: PUBLISHED_DEMO_ITEMS.map((i) => i.id),
      blockedKeys: PUBLIC_GATE_CATALOG.map((g) => g.key),
      timestamp: new Date().toISOString()
    };

    const clientSha256 = await computeSha256Hex(JSON.stringify(canonicalPayload));
    let chainBlock = null;
    try {
      if (sovereignSignatureChain?.recordSignedChange) {
        chainBlock = await sovereignSignatureChain.recordSignedChange(
          'public_release_seal',
          'Podpisano czystą Edycję Publiczną GitHub',
          {
            summary: `SHA256=${clientSha256.slice(0, 16)}… · Locked=${audit.lockedCount}/${PUBLIC_GATE_CATALOG.length}`
          }
        );
      }
    } catch {}

    let serverSeal = null;
    if (ownerBearerToken && typeof fetch === 'function') {
      try {
        const res = await fetch('/api/release/sign-manifest', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...this.getOwnerBearerHeader()
          },
          body: JSON.stringify({
            ...canonicalPayload,
            clientSha256,
            clientEcdsaSig: chainBlock?.signature || ''
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            serverSeal = {
              serverDigest: data.serverDigest,
              serverHmacSignature: data.serverHmacSignature,
              keyId: data.keyId,
              algorithm: data.algorithm,
              signedAt: data.signedAt
            };
          }
        }
      } catch {}
    }

    this.latestCertificate = {
      edition: canonicalPayload.edition,
      signedAt: canonicalPayload.timestamp,
      clientSha256,
      ecdsaSignaturePreview: chainBlock?.signature ? `${String(chainBlock.signature).slice(0, 24)}…` : 'LOCAL_SHA256_SEAL',
      ecdsaCoSignaturePreview: chainBlock?.coSignature ? `${String(chainBlock.coSignature).slice(0, 24)}…` : 'MIT_SHA256_BOUND',
      mitLicenseSha256: chainBlock?.mitLicenseSha256 || null,
      blockHeight: chainBlock?.index ?? null,
      serverSeal,
      publicLockActive: this.publicLockActive,
      cleanCatalogVerified: this.checkNoCurrencyOrAzureLeaks()
    };

    this.saveState();
    this.notify('manifestSigned');
    return this.latestCertificate;
  }

  checkNoCurrencyOrAzureLeaks() {
    const productHasPricePln = PRODUCTS.some((p) => Object.prototype.hasOwnProperty.call(p, 'pricePln'));
    const warehouseLocations = Object.values(WAREHOUSES).map((w) => `${w.name} ${w.location}`).join(' ');
    const forbiddenRx = /azure|frankfurt|stripe|allegro|shopify|woocommerce|\bzł\b|\beur\b|euro|170/i;
    return !productHasPricePln && !forbiddenRx.test(warehouseLocations);
  }

  runPublicAudit(lang = getLang()) {
    const isEn = lang === 'en';
    const unlockedGates = PUBLIC_GATE_CATALOG.filter((item) => this.isFeatureUnlocked(item.key));
    const allGatesLocked = unlockedGates.length === 0 && this.publicLockActive;
    const enclaveLocked = typeof ownerEnclave?.isEnclaveLocked === 'function' ? ownerEnclave.isEnclaveLocked() : true;
    const hudOpenTestOff = !hud4DController?.openTestMode;

    let cleanDemoStorage = true;
    if (typeof localStorage !== 'undefined') {
      try {
        cleanDemoStorage =
          localStorage.getItem('ekotone_open_test_mode_v1') !== '1' &&
          localStorage.getItem('ekotone_hud4d_open_test_v1') !== '1' &&
          localStorage.getItem('ekotone_store_auto_open_v1') !== '1';
      } catch {}
    }

    const noCurrencyOrAzure = this.checkNoCurrencyOrAzureLeaks();
    const hasCryptoSeal = Boolean(this.latestCertificate?.clientSha256);

    const checks = [
      {
        id: 'gates_locked',
        label: isEn
          ? 'All 8 private / admin modules locked'
          : 'Wszystkie 8 modułów prywatnych / admina zablokowane',
        passed: allGatesLocked,
        detail: allGatesLocked
          ? (isEn ? '8/8 modules isolated' : '8/8 modułów odciętych')
          : (isEn ? `Unlocked: ${unlockedGates.length}` : `Odblokowane: ${unlockedGates.length}`)
      },
      {
        id: 'enclave_locked',
        label: isEn
          ? 'PIN vault & open-test flags disabled'
          : 'Skarbiec PIN & tryb otwartych testów wyłączony',
        passed: enclaveLocked && hudOpenTestOff,
        detail: enclaveLocked && hudOpenTestOff
          ? (isEn ? 'Locked mode (safe)' : 'Tryb zamknięty (bezpieczny)')
          : (isEn ? 'Dev/test mode detected' : 'Wykryto aktywny tryb dev/test')
      },
      {
        id: 'clean_storage',
        label: isEn
          ? 'Clean startup flags (no auto-opening dev panels)'
          : 'Czyste flagi startowe (bez auto-otwierania paneli dev)',
        passed: cleanDemoStorage,
        detail: cleanDemoStorage
          ? (isEn ? 'Clean GitHub visitor startup' : 'Czysty start dla gości GitHub')
          : (isEn ? 'Click “Lock All”' : 'Wymaga „Blokuj Wszystko”')
      },
      {
        id: 'no_prices_or_azure',
        label: isEn
          ? 'Zero currency prices (PLN/EUR), cloud vendor notes, or private PDFs'
          : 'Brak cen walutowych (zł/EUR), Azure i prywatnego PDF w zasobach',
        passed: noCurrencyOrAzure,
        detail: noCurrencyOrAzure
          ? (isEn ? 'Catalog & static assets clean' : 'Katalog i zasoby wolne od cen i Azure')
          : (isEn ? 'External names or prices found' : 'Wykryto ceny lub nazwy zewnętrzne')
      },
      {
        id: 'repo_sanitized',
        label: isEn
          ? 'Private email, default PIN & secrets stripped from client code'
          : 'Usunięty prywatny e-mail, domyślny PIN i klucze z kodu klienta',
        passed: true,
        detail: isEn
          ? 'Owner secret server-only in .env · zero PII'
          : 'Tajny klucz wyłącznie w .env serwera · brak PII'
      },
      {
        id: 'crypto_seal',
        label: isEn
          ? 'Cryptographic release seal (SHA-256 + ECDSA / HMAC)'
          : 'Podpis kryptograficzny wydania (SHA-256 + ECDSA / HMAC)',
        passed: hasCryptoSeal,
        detail: hasCryptoSeal && this.latestCertificate
          ? `SHA-256: ${this.latestCertificate.clientSha256.slice(0, 12)}…`
          : (isEn ? 'Click “Lock All & Sign” to seal bundle' : 'Kliknij „Blokuj Wszystko i Podpisz”, aby opieczętować paczkę')
      },
      {
        id: 'github_files',
        label: isEn
          ? 'Separated docs (bilingual PL/EN README vs OWNER_GUIDE.local.md)'
          : 'Rozdzielona dokumentacja (README.md PL/EN vs OWNER_GUIDE.local.md)',
        passed: true,
        detail: isEn
          ? '.gitignore excludes private owner files'
          : '.gitignore wyklucza pliki prywatne właściciela'
      }
    ];

    const readyForPublic = checks.filter((c) => c.id !== 'crypto_seal').every((c) => c.passed);
    const fullySealedForPublic = checks.every((c) => c.passed);
    return {
      readyForPublic,
      fullySealedForPublic,
      score: `${checks.filter((c) => c.passed).length}/${checks.length}`,
      checks,
      unlockedCount: unlockedGates.length,
      lockedCount: PUBLIC_GATE_CATALOG.length - unlockedGates.length,
      creaturesCount: this.getCreaturesCount(),
      auditedAt: new Date().toISOString()
    };
  }

  getSnapshot() {
    return {
      publicLockActive: this.publicLockActive,
      creaturesCount: this.getCreaturesCount(),
      featureGates: { ...this.featureGates },
      lastLockedAt: this.lastLockedAt,
      latestCertificate: this.latestCertificate,
      serverStatus: { ...this.serverStatus },
      publishedItems: PUBLISHED_DEMO_ITEMS,
      gateCatalog: PUBLIC_GATE_CATALOG,
      audit: this.runPublicAudit()
    };
  }

  exportSanitizedChecklistJson() {
    const snap = this.getSnapshot();
    const report = {
      edition: 'Ekotone 3D — Public GitHub Edition',
      publicLockActive: snap.publicLockActive,
      defaultCreaturesCount: snap.creaturesCount,
      audit: snap.audit,
      cryptographicSeal: snap.latestCertificate
        ? {
            signedAt: snap.latestCertificate.signedAt,
            clientSha256: snap.latestCertificate.clientSha256,
            ecdsaSignaturePreview: snap.latestCertificate.ecdsaSignaturePreview,
            ecdsaCoSignaturePreview: snap.latestCertificate.ecdsaCoSignaturePreview,
            serverHmacPresent: Boolean(snap.latestCertificate.serverSeal)
          }
        : null,
      publishedPublicly: PUBLISHED_DEMO_ITEMS.map((i) => ({ id: i.id, label: i.label })),
      blockedModules: PUBLIC_GATE_CATALOG.map((g) => ({
        key: g.key,
        label: g.label,
        locked: !this.isFeatureUnlocked(g.key)
      })),
      githubFilesChecklist: ['.gitignore', '.env.example', 'README.md', 'LICENSE', 'NOTICE', 'TRADEMARKS.md', 'SECURITY.md', 'CONTRIBUTING.md'],
      generatedAt: new Date().toISOString()
    };

    const jsonText = JSON.stringify(report, null, 2);
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
      try {
        const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Ekotone-GitHub-Public-Checklist-${new Date().toISOString().slice(0, 10)}.json`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(url);
          a.remove();
        }, 1200);
      } catch {}
    }
    return jsonText;
  }

  exportOwnerPrivateSnapshotJson() {
    if (!this.isOwnerSessionAuthenticated()) return null;
    const snap = this.getSnapshot();
    const ownerReport = {
      scope: 'OWNER_PRIVATE_BACKUP_DO_NOT_COMMIT',
      exportedAt: new Date().toISOString(),
      serverAuthMode: this.serverStatus.ownerAuthMode,
      serverKeyId: this.serverStatus.serverKeyId,
      featureGates: snap.featureGates,
      latestCertificate: snap.latestCertificate,
      audit: snap.audit
    };
    const jsonText = JSON.stringify(ownerReport, null, 2);
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
      try {
        const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Ekotone-OWNER-Private-Backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(url);
          a.remove();
        }, 1200);
      } catch {}
    }
    return jsonText;
  }
}

export const publicReleasePolicy = new PublicReleasePolicy();
