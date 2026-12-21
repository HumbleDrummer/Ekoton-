// Server-side Owner Setup store for Ekotone 3D (bank transfer, seller legal info, pricing approval).
// Stored strictly outside frontend bundle & outside Git (default: .commerce-data/owner-config.json, mode 0600).
// Never invents seller details, bank accounts, NIP, or legal approvals.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  PRODUCT_META,
  LICENSE_TIERS,
  getBankTransferConfig: getEnvBankConfig
} = require('./commerceConfig.cjs');

const ALLOWED_CURRENCIES = new Set(['PLN', 'EUR', 'USD', 'GBP']);
const ALLOWED_VAT_STATUSES = new Set([
  'unregistered_business',
  'vat_exempt_art113',
  'active_vat_payer',
  'other'
]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SWIFT_RE = /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/;

function getOwnerConfigPath() {
  const configured = (process.env.OWNER_CONFIG_PATH || '').trim();
  const relOrAbs = configured || path.join('.commerce-data', 'owner-config.json');
  if (relOrAbs.includes('\0')) {
    throw new Error('Nieprawidłowa ścieżka OWNER_CONFIG_PATH.');
  }
  return path.resolve(process.cwd(), relOrAbs);
}

function emptyOwnerConfig() {
  return {
    schemaVersion: 1,
    bank: {
      beneficiaryName: '',
      iban: '',
      swift: '',
      currency: 'PLN',
      updatedAt: null,
      updatedBy: null
    },
    seller: {
      legalName: '',
      address: '',
      taxId: '',
      vatStatus: '',
      supportEmail: '',
      updatedAt: null,
      updatedBy: null
    },
    pricing: {
      status: 'DRAFT', // 'DRAFT' | 'APPROVED'
      approvedAt: null,
      approvedBy: null,
      version: 'draft-2026-12-21',
      currency: 'PLN',
      overrides: {} // optional { [tierId]: { [cycleKey]: amountMinor } }
    }
  };
}

function loadOwnerConfig() {
  const filePath = getOwnerConfigPath();
  if (!fs.existsSync(filePath)) return emptyOwnerConfig();
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyOwnerConfig();
    const base = emptyOwnerConfig();
    return {
      schemaVersion: 1,
      bank: { ...base.bank, ...(parsed.bank || {}) },
      seller: { ...base.seller, ...(parsed.seller || {}) },
      pricing: {
        ...base.pricing,
        ...(parsed.pricing || {}),
        overrides: parsed.pricing?.overrides && typeof parsed.pricing.overrides === 'object'
          ? parsed.pricing.overrides
          : {}
      }
    };
  } catch {
    return emptyOwnerConfig();
  }
}

function saveOwnerConfig(cfg) {
  const filePath = getOwnerConfigPath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(cfg, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

/**
 * Validates IBAN format and ISO 13616 MOD-97 checksum.
 * NOTE: Does NOT verify bank account ownership!
 */
function validateIban(rawIban) {
  const cleaned = String(rawIban || '').replace(/\s+/g, '').toUpperCase();
  if (!cleaned) {
    return { valid: false, normalized: '', error: 'Numer IBAN jest wymagany.' };
  }
  if (cleaned.length < 15 || cleaned.length > 34) {
    return { valid: false, normalized: cleaned, error: 'IBAN musi mieć od 15 do 34 znaków (bez spacji).' };
  }
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(cleaned)) {
    return { valid: false, normalized: cleaned, error: 'Nieprawidłowy format IBAN (oczekiwano 2 litery kraju + 2 cyfry kontrolne + znaków alfanumerycznych).' };
  }
  if (cleaned.startsWith('PL') && cleaned.length !== 28) {
    return { valid: false, normalized: cleaned, error: 'Polski IBAN (PL) musi mieć dokładnie 28 znaków.' };
  }
  const rearranged = cleaned.slice(4) + cleaned.slice(0, 4);
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i += 1) {
    const code = rearranged.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      remainder = (remainder * 10 + (code - 48)) % 97;
    } else if (code >= 65 && code <= 90) {
      const val = code - 55; // A=10 .. Z=35
      remainder = (remainder * 10 + Math.floor(val / 10)) % 97;
      remainder = (remainder * 10 + (val % 10)) % 97;
    } else {
      return { valid: false, normalized: cleaned, error: 'IBAN zawiera niedozwolone znaki.' };
    }
  }
  if (remainder !== 1) {
    return { valid: false, normalized: cleaned, error: 'Nieprawidłowa suma kontrolna IBAN (MOD-97).' };
  }
  return { valid: true, normalized: cleaned, error: null };
}

function validateSwift(rawSwift) {
  const cleaned = String(rawSwift || '').replace(/\s+/g, '').toUpperCase();
  if (!cleaned) return { valid: true, normalized: '', error: null };
  if (!SWIFT_RE.test(cleaned)) {
    return { valid: false, normalized: cleaned, error: 'Nieprawidłowy kod BIC/SWIFT (8 lub 11 znaków alfanumerycznych).' };
  }
  return { valid: true, normalized: cleaned, error: null };
}

function maskIban(iban) {
  const cleaned = String(iban || '').replace(/\s+/g, '').toUpperCase();
  if (!cleaned || cleaned.length < 8) return '';
  return `${cleaned.slice(0, 4)} **** **** **** ${cleaned.slice(-4)}`;
}

/**
 * Resolves effective bank transfer configuration:
 * Environment variables (BANK_*) take priority over Owner Setup file when set,
 * otherwise uses owner-saved validated configuration.
 */
function getEffectiveBankConfig() {
  const envBank = getEnvBankConfig();
  if (envBank.configured) {
    return { ...envBank, source: 'env' };
  }
  const cfg = loadOwnerConfig();
  const hasOwnerBank = Boolean(cfg.bank.beneficiaryName && cfg.bank.iban);
  return {
    configured: hasOwnerBank,
    status: hasOwnerBank ? 'CONFIGURED' : 'BANK_CONFIG_REQUIRED',
    beneficiaryName: hasOwnerBank ? cfg.bank.beneficiaryName : null,
    iban: hasOwnerBank ? cfg.bank.iban : null,
    swift: cfg.bank.swift || null,
    currency: ALLOWED_CURRENCIES.has(cfg.bank.currency) ? cfg.bank.currency : 'PLN',
    source: hasOwnerBank ? 'owner_setup_file' : 'none'
  };
}

function getEffectiveTiers() {
  const cfg = loadOwnerConfig();
  const overrides = cfg.pricing.overrides || {};
  return LICENSE_TIERS.map((tier) => {
    const tierOverrides = overrides[tier.id] || {};
    const effectiveCycles = {};
    for (const [cycleKey, cycleDef] of Object.entries(tier.billingCycles || {})) {
      const customAmount = Number(tierOverrides[cycleKey]);
      effectiveCycles[cycleKey] = {
        ...cycleDef,
        recommendedAmountMinor: cycleDef.amountMinor,
        amountMinor: Number.isInteger(customAmount) && customAmount >= 100 ? customAmount : cycleDef.amountMinor
      };
    }
    return {
      ...tier,
      billingCycles: effectiveCycles
    };
  });
}

function getPricingApprovalState() {
  const cfg = loadOwnerConfig();
  return {
    status: cfg.pricing.status === 'APPROVED' ? 'APPROVED' : 'DRAFT',
    approvedAt: cfg.pricing.approvedAt || null,
    approvedBy: cfg.pricing.approvedBy || null,
    version: cfg.pricing.version || 'draft-2026-12-21',
    currency: ALLOWED_CURRENCIES.has(cfg.pricing.currency) ? cfg.pricing.currency : PRODUCT_META.currency
  };
}

function updateBankConfig({ beneficiaryName, iban, swift = '', currency = 'PLN', adminActor = 'owner_bearer' }) {
  const cleanBeneficiary = String(beneficiaryName || '').trim().slice(0, 160);
  if (cleanBeneficiary.length < 2) {
    return { ok: false, statusCode: 400, error: 'Nazwa odbiorcy / właściciela rachunku musi mieć min. 2 znaki.' };
  }
  const ibanCheck = validateIban(iban);
  if (!ibanCheck.valid) {
    return { ok: false, statusCode: 400, error: ibanCheck.error };
  }
  const swiftCheck = validateSwift(swift);
  if (!swiftCheck.valid) {
    return { ok: false, statusCode: 400, error: swiftCheck.error };
  }
  const normCurrency = String(currency || 'PLN').trim().toUpperCase();
  if (!ALLOWED_CURRENCIES.has(normCurrency)) {
    return { ok: false, statusCode: 400, error: 'Dozwolone waluty: PLN, EUR, USD, GBP.' };
  }

  const cfg = loadOwnerConfig();
  cfg.bank = {
    beneficiaryName: cleanBeneficiary,
    iban: ibanCheck.normalized,
    swift: swiftCheck.normalized,
    currency: normCurrency,
    updatedAt: new Date().toISOString(),
    updatedBy: adminActor
  };
  saveOwnerConfig(cfg);
  return {
    ok: true,
    statusCode: 200,
    bank: {
      configured: true,
      beneficiaryName: cfg.bank.beneficiaryName,
      ibanMasked: maskIban(cfg.bank.iban),
      swift: cfg.bank.swift || null,
      currency: cfg.bank.currency,
      updatedAt: cfg.bank.updatedAt,
      ownershipVerificationNotice: 'Zweryfikowano wyłącznie format i sumę kontrolną IBAN (MOD-97). Własność rachunku potwierdza wyłącznie właściciel.'
    }
  };
}

function updateSellerConfig({ legalName, address, taxId = '', vatStatus, supportEmail, adminActor = 'owner_bearer' }) {
  const cleanName = String(legalName || '').trim().slice(0, 200);
  if (cleanName.length < 2) {
    return { ok: false, statusCode: 400, error: 'Podaj imię i nazwisko lub nazwę firmy sprzedawcy.' };
  }
  const cleanAddress = String(address || '').trim().slice(0, 300);
  if (cleanAddress.length < 5) {
    return { ok: false, statusCode: 400, error: 'Podaj pełny adres sprzedawcy (wymagany przed sprzedażą publiczną).' };
  }
  const cleanTaxId = String(taxId || '').trim().slice(0, 40);
  const cleanVat = String(vatStatus || '').trim();
  if (!ALLOWED_VAT_STATUSES.has(cleanVat)) {
    return { ok: false, statusCode: 400, error: 'Wybierz prawidłowy status VAT / sposób rozliczenia.' };
  }
  const cleanEmail = String(supportEmail || '').trim().toLowerCase();
  if (!EMAIL_RE.test(cleanEmail)) {
    return { ok: false, statusCode: 400, error: 'Podaj poprawny adres e-mail wsparcia.' };
  }

  const cfg = loadOwnerConfig();
  cfg.seller = {
    legalName: cleanName,
    address: cleanAddress,
    taxId: cleanTaxId,
    vatStatus: cleanVat,
    supportEmail: cleanEmail,
    updatedAt: new Date().toISOString(),
    updatedBy: adminActor
  };
  saveOwnerConfig(cfg);
  return { ok: true, statusCode: 200, seller: cfg.seller };
}

function approvePricing({ approved = true, overrides = {}, adminActor = 'owner_bearer' }) {
  const cfg = loadOwnerConfig();
  const sanitizedOverrides = {};
  if (overrides && typeof overrides === 'object') {
    for (const tier of LICENSE_TIERS) {
      if (!tier.autoOrderAllowed) continue;
      const tOv = overrides[tier.id];
      if (!tOv || typeof tOv !== 'object') continue;
      sanitizedOverrides[tier.id] = {};
      for (const cycleKey of Object.keys(tier.billingCycles || {})) {
        if (tOv[cycleKey] === undefined || tOv[cycleKey] === null || tOv[cycleKey] === '') continue;
        const val = Number(tOv[cycleKey]);
        if (!Number.isInteger(val) || val < 100 || val > 100000000) {
          return {
            ok: false,
            statusCode: 400,
            error: `Nieprawidłowa kwota dla ${tier.id}.${cycleKey} (wymagana liczba całkowita w groszach ≥ 100).`
          };
        }
        sanitizedOverrides[tier.id][cycleKey] = val;
      }
    }
  }

  const nowIso = new Date().toISOString();
  cfg.pricing = {
    status: approved ? 'APPROVED' : 'DRAFT',
    approvedAt: approved ? nowIso : null,
    approvedBy: approved ? adminActor : null,
    version: approved ? `approved-${nowIso.slice(0, 10)}` : 'draft-2026-12-21',
    currency: 'PLN',
    overrides: sanitizedOverrides
  };
  saveOwnerConfig(cfg);
  return {
    ok: true,
    statusCode: 200,
    pricing: getPricingApprovalState(),
    tiers: getEffectiveTiers()
  };
}

function getOwnerSetupOverview() {
  const cfg = loadOwnerConfig();
  const effectiveBank = getEffectiveBankConfig();
  const sellerReady = Boolean(cfg.seller.legalName && cfg.seller.address && cfg.seller.vatStatus && cfg.seller.supportEmail);
  const pricingReady = cfg.pricing.status === 'APPROVED';
  const missingFields = [];
  if (!effectiveBank.configured) {
    missingFields.push('Dane rachunku bankowego (Nazwa odbiorcy, IBAN)');
  }
  if (!cfg.seller.legalName) missingFields.push('Imię i nazwisko / nazwa firmy sprzedawcy');
  if (!cfg.seller.address) missingFields.push('Adres sprzedawcy');
  if (!cfg.seller.vatStatus) missingFields.push('Status VAT / sposób rozliczenia');
  if (!cfg.seller.supportEmail) missingFields.push('Adres e-mail wsparcia');
  if (!pricingReady) missingFields.push('Zatwierdzenie cennika i oferty (obecnie DRAFT)');

  return {
    bank: {
      configured: effectiveBank.configured,
      status: effectiveBank.status,
      source: effectiveBank.source,
      beneficiaryName: effectiveBank.beneficiaryName || '',
      ibanMasked: effectiveBank.iban ? maskIban(effectiveBank.iban) : '',
      swift: effectiveBank.swift || '',
      currency: effectiveBank.currency || 'PLN',
      updatedAt: cfg.bank.updatedAt || null
    },
    seller: {
      configured: sellerReady,
      legalName: cfg.seller.legalName || '',
      address: cfg.seller.address || '',
      taxId: cfg.seller.taxId || '',
      vatStatus: cfg.seller.vatStatus || '',
      supportEmail: cfg.seller.supportEmail || '',
      updatedAt: cfg.seller.updatedAt || null
    },
    pricing: getPricingApprovalState(),
    tiers: getEffectiveTiers(),
    readiness: {
      bankReady: effectiveBank.configured,
      sellerReady,
      pricingApproved: pricingReady,
      missingCount: missingFields.length,
      missingFields
    }
  };
}

module.exports = {
  ALLOWED_CURRENCIES,
  ALLOWED_VAT_STATUSES,
  getOwnerConfigPath,
  loadOwnerConfig,
  validateIban,
  validateSwift,
  maskIban,
  getEffectiveBankConfig,
  getEffectiveTiers,
  getPricingApprovalState,
  updateBankConfig,
  updateSellerConfig,
  approvePricing,
  getOwnerSetupOverview
};
