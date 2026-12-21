// Central source of truth for Ekotone 3D product catalog, pricing tiers (PLN drafts),
// package metadata, and server-side bank transfer environment configuration.
// Zero hardcoded bank details, NIP, legal address, or secrets.

const PRODUCT_META = {
  id: 'ekotone-3d',
  name: 'Ekotone 3D',
  packageName: 'fursim',
  version: '1.0.0',
  edition: 'Ekotone 3D — Komercyjny System Licencjonowania (DRAFT / LOCAL)',
  ownerContactEmail: 'znakhumbledrummer@gmail.com',
  currency: 'PLN',
  pricingApprovalStatus: 'DRAFT_OWNER_APPROVAL_REQUIRED',
  taxNote: 'Ceny robocze w PLN. Status netto/brutto (VAT) zależy od formy rozliczenia właściciela (działalność nierejestrowana / zwolnienie VAT art. 113 / czynny podatnik VAT) — wymaga zatwierdzenia właściciela i księgowego.'
};

const TERMS_VERSION = 'draft-2026-12-21';

const PRICING_SCENARIOS = {
  CONSERVATIVE: {
    id: 'CONSERVATIVE',
    label: 'Scenariusz zachowawczy (wejście na rynek)',
    multipliers: { PERSONAL: 0.75, PROFESSIONAL: 0.7, BUSINESS_STUDIO: 0.72 }
  },
  MARKET: {
    id: 'MARKET',
    label: 'Scenariusz rynkowy (referencyjny DRAFT)',
    multipliers: { PERSONAL: 1.0, PROFESSIONAL: 1.0, BUSINESS_STUDIO: 1.0 }
  },
  PREMIUM: {
    id: 'PREMIUM',
    label: 'Scenariusz premium (po walidacji i instalatorze desktopowym)',
    multipliers: { PERSONAL: 1.4, PROFESSIONAL: 1.45, BUSINESS_STUDIO: 1.6 }
  }
};

const LICENSE_TIERS = [
  {
    id: 'PERSONAL',
    name: 'Personal',
    tagline: 'Do nauki, hobbystycznych eksperymentów i niekomercyjnych pokazów 3D.',
    commercialUse: false,
    autoOrderAllowed: true,
    seats: 1,
    maxDevices: 1,
    updatesMonthsIncluded: 12,
    supportLevel: 'Dokumentacja + e-mail (best-effort)',
    renewalRatioPerpetual: 0.3,
    billingCycles: {
      perpetual: { amountMinor: 19900, label: 'Wieczysta (12 mies. aktualizacji)' },
      annual: { amountMinor: 9900, label: 'Roczna' },
      monthly: { amountMinor: 1900, label: 'Miesięczna' }
    },
    features: [
      'Silnik WebGL2/GPGPU i Marschner fur shading (tryb lokalny)',
      '1 użytkownik / 1 aktywne urządzenie',
      'Użytek wyłącznie prywatny i niekomercyjny',
      '12 miesięcy aktualizacji bezpieczeństwa i poprawek'
    ]
  },
  {
    id: 'PROFESSIONAL',
    name: 'Professional',
    tagline: 'Dla freelancerów, twórców 3D, technicznych artystów i niezależnych projektantów.',
    commercialUse: true,
    autoOrderAllowed: true,
    seats: 1,
    maxDevices: 2,
    updatesMonthsIncluded: 12,
    supportLevel: 'Priorytetowy e-mail (roboczo do 48h w dni robocze)',
    renewalRatioPerpetual: 0.3,
    billingCycles: {
      perpetual: { amountMinor: 69900, label: 'Wieczysta (12 mies. aktualizacji)' },
      annual: { amountMinor: 34900, label: 'Roczna' },
      monthly: { amountMinor: 4900, label: 'Miesięczna' }
    },
    features: [
      'Licencja komercyjna dla 1 twórcy',
      '1 użytkownik / 2 aktywne urządzenia (np. desktop + laptop)',
      'Moduły sceny 3D, AR, shaderów futra i narzędzi eksportu',
      '12 miesięcy aktualizacji + możliwość przeniesienia licencji'
    ]
  },
  {
    id: 'BUSINESS_STUDIO',
    name: 'Business / Studio',
    tagline: 'Dla zespołów, studiów kreatywnych, agencji i mniejszych firm produkcyjnych.',
    commercialUse: true,
    autoOrderAllowed: true,
    seats: 5,
    maxDevices: 10,
    updatesMonthsIncluded: 12,
    supportLevel: 'Dedykowane wsparcie e-mail + pomoc wdrożeniowa (podstawowa)',
    renewalRatioPerpetual: 0.3,
    billingCycles: {
      perpetual: { amountMinor: 249900, label: 'Wieczysta (5 stanowisk, 12 mies. aktualizacji)' },
      annual: { amountMinor: 129900, label: 'Roczna (5 stanowisk)' },
      monthly: { amountMinor: 14900, label: 'Miesięczna (5 stanowisk)' }
    },
    features: [
      'Licencja komercyjna dla zespołu do 5 stanowisk',
      'Do 10 aktywnych urządzeń w ramach organizacji',
      'Centralny podgląd zamówień i licencji w panelu klienta',
      'Możliwość dokupienia pakietów wdrożeniowych i utrzymaniowych'
    ]
  },
  {
    id: 'ENTERPRISE',
    name: 'Enterprise / Custom',
    tagline: 'Dla dużych organizacji wymagających SLA, audytu, integracji lub warunków niestandardowych.',
    commercialUse: true,
    autoOrderAllowed: false,
    seats: null,
    maxDevices: null,
    updatesMonthsIncluded: 12,
    supportLevel: 'Indywidualna umowa SLA (wycena ręczna)',
    renewalRatioPerpetual: null,
    annualEstimateFromMinor: 690000,
    billingCycles: {},
    features: [
      'Indywidualna liczba stanowisk i środowisk',
      'Umowa B2B, indywidualne warunki licencji i SLA',
      'Wsparcie wdrożeniowe, integracja proxy/CI i szkolenie zespołu',
      'Brak automatycznego zakupu — wymagany kontakt i oferta indywidualna'
    ]
  }
];

const PACKAGES = [
  {
    id: 'ekotone-web-pwa-spec',
    name: 'Ekotone 3D — Manifest wydania Web/PWA (specyfikacja)',
    version: '1.0.0',
    platform: 'WebGL2 / PWA (brak instalatora desktopowego .exe/.dmg/.AppImage w tym repo)',
    fileName: 'ekotone-3d-release-manifest-1.0.0.json',
    availableBinary: false,
    artifactStatus: 'SPEC_ONLY_NO_INSTALLER',
    sha256: null,
    note: 'Repozytorium zawiera aplikację webową/PWA (dist/ ~11 MB), ale NIE zawiera podpisanego instalatora desktopowego. Ten wpis serwuje wyłącznie zweryfikowany manifest licencyjny po opłaceniu zamówienia.'
  }
];

function isPublicSalesEnabled() {
  return process.env.PUBLIC_SALES_ENABLED === 'true';
}

function isCommerceLocalMode() {
  return process.env.COMMERCE_LOCAL_MODE === 'true';
}

function canAcceptOrders() {
  return isPublicSalesEnabled() || isCommerceLocalMode();
}

function getCommerceModeLabel() {
  if (isPublicSalesEnabled()) return 'PUBLIC_ENABLED';
  if (isCommerceLocalMode()) return 'LOCAL_TEST_ONLY';
  return 'DISABLED';
}

function getBankTransferConfig() {
  const beneficiaryName = (process.env.BANK_BENEFICIARY_NAME || '').trim();
  const iban = (process.env.BANK_IBAN || '').trim();
  const swift = (process.env.BANK_SWIFT || '').trim();
  const currency = ((process.env.BANK_CURRENCY || 'PLN').trim() || 'PLN').toUpperCase();
  const configured = Boolean(beneficiaryName && iban);
  return {
    configured,
    status: configured ? 'CONFIGURED' : 'BANK_CONFIG_REQUIRED',
    beneficiaryName: configured ? beneficiaryName : null,
    iban: configured ? iban : null,
    swift: swift || null,
    currency
  };
}

function findTier(tierId) {
  const normalized = String(tierId || '').trim().toUpperCase();
  return LICENSE_TIERS.find((t) => t.id === normalized) || null;
}

function findPackage(packageId) {
  const normalized = String(packageId || '').trim();
  return PACKAGES.find((p) => p.id === normalized) || null;
}

function getPublicCatalog() {
  const bank = getBankTransferConfig();
  return {
    product: PRODUCT_META,
    termsVersion: TERMS_VERSION,
    salesMode: getCommerceModeLabel(),
    publicSalesEnabled: isPublicSalesEnabled(),
    commerceLocalMode: isCommerceLocalMode(),
    ordersAcceptedNow: canAcceptOrders(),
    bankTransferReady: bank.configured,
    bankTransferStatus: bank.status,
    scenarios: Object.values(PRICING_SCENARIOS),
    tiers: LICENSE_TIERS.map((t) => ({
      id: t.id,
      name: t.name,
      tagline: t.tagline,
      commercialUse: t.commercialUse,
      autoOrderAllowed: t.autoOrderAllowed,
      seats: t.seats,
      maxDevices: t.maxDevices,
      updatesMonthsIncluded: t.updatesMonthsIncluded,
      supportLevel: t.supportLevel,
      annualEstimateFromMinor: t.annualEstimateFromMinor || null,
      billingCycles: t.billingCycles,
      features: t.features
    })),
    packages: PACKAGES.map((p) => ({
      id: p.id,
      name: p.name,
      version: p.version,
      platform: p.platform,
      fileName: p.fileName,
      availableBinary: p.availableBinary,
      artifactStatus: p.artifactStatus,
      sha256: p.sha256,
      note: p.note
    }))
  };
}

module.exports = {
  PRODUCT_META,
  TERMS_VERSION,
  PRICING_SCENARIOS,
  LICENSE_TIERS,
  PACKAGES,
  isPublicSalesEnabled,
  isCommerceLocalMode,
  canAcceptOrders,
  getCommerceModeLabel,
  getBankTransferConfig,
  findTier,
  findPackage,
  getPublicCatalog
};
