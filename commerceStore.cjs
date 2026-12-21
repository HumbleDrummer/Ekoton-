// Local atomic JSON store & strict state machine for Ekotone 3D orders, manual bank transfers,
// license issuance, device activations, refunds, audit log, and HMAC-signed download tokens.
// Core rule: NO PAYMENT PROOF -> NO LICENSE -> NO DOWNLOAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const releaseAuth = require('./releaseAuthCore.cjs');
const {
  PRODUCT_META,
  TERMS_VERSION,
  findPackage
} = require('./commerceConfig.cjs');
const ownerConfig = require('./ownerConfigStore.cjs');
const mailer = require('./commerceMailer.cjs');

const ORDER_STATES = Object.freeze({
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAYMENT_REVIEW: 'PAYMENT_REVIEW',
  PAID: 'PAID',
  LICENSE_ISSUED: 'LICENSE_ISSUED',
  DOWNLOAD_AVAILABLE: 'DOWNLOAD_AVAILABLE',
  REFUND_PENDING: 'REFUND_PENDING',
  REFUNDED: 'REFUNDED',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
  SUSPENDED: 'SUSPENDED',
  REVOKED: 'REVOKED'
});

const PAYMENT_DEADLINE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const DOWNLOAD_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getStorePath() {
  const configured = (process.env.COMMERCE_DATA_PATH || '').trim();
  const relOrAbs = configured || path.join('.commerce-data', 'store.json');
  if (relOrAbs.includes('\0')) {
    throw new Error('Nieprawidłowa ścieżka COMMERCE_DATA_PATH.');
  }
  return path.resolve(process.cwd(), relOrAbs);
}

function emptyStore() {
  return {
    schemaVersion: 1,
    orders: [],
    licenses: [],
    usedBankReferences: [],
    recoveryRequests: [],
    emailOutbox: [],
    auditLog: []
  };
}

function loadStore() {
  const filePath = getStorePath();
  if (!fs.existsSync(filePath)) {
    return emptyStore();
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyStore();
    return {
      schemaVersion: 1,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      licenses: Array.isArray(parsed.licenses) ? parsed.licenses : [],
      usedBankReferences: Array.isArray(parsed.usedBankReferences) ? parsed.usedBankReferences : [],
      recoveryRequests: Array.isArray(parsed.recoveryRequests) ? parsed.recoveryRequests : [],
      emailOutbox: Array.isArray(parsed.emailOutbox) ? parsed.emailOutbox : [],
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : []
    };
  } catch {
    return emptyStore();
  }
}

function saveStore(store) {
  const filePath = getStorePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function appendAudit(store, { event, actor, orderId = null, licenseId = null, details = {} }) {
  store.auditLog.push({
    id: `AUD-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    event,
    actor: String(actor || 'system'),
    orderId,
    licenseId,
    details
  });
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function generateOrderId() {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `EKT-${d}-${rand}`;
}

function generateTransferTitle() {
  const a = crypto.randomBytes(2).toString('hex').toUpperCase();
  const b = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `EKOTONE-${a}-${b}`;
}

function generateLicenseKey(tierId) {
  const seg = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  return `EKOTONE-${tierId}-${seg()}-${seg()}-${seg()}`;
}

function sanitizeOrderForCustomer(order, { includeBankInstructions = false } = {}) {
  const base = {
    orderId: order.orderId,
    productId: order.productId,
    tierId: order.tierId,
    tierName: order.tierName,
    billingCycle: order.billingCycle,
    billingLabel: order.billingLabel,
    amountMinor: order.amountMinor,
    currency: order.currency,
    status: order.status,
    transferTitle: order.transferTitle,
    paymentDeadline: order.paymentDeadline,
    customerEmail: order.customerEmail,
    customerName: order.customerName,
    acceptedTermsVersion: order.acceptedTermsVersion,
    acceptDigitalImmediateConsent: order.acceptDigitalImmediateConsent,
    consentRecordedAt: order.consentRecordedAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    paidAt: order.paidAt || null,
    licenseId: order.licenseId || null,
    customerReviewNote: order.customerReviewNote || null
  };
  if (includeBankInstructions && (order.status === ORDER_STATES.PENDING_PAYMENT || order.status === ORDER_STATES.PAYMENT_REVIEW)) {
    const bank = ownerConfig.getEffectiveBankConfig();
    base.paymentInstructions = {
      status: bank.status,
      configured: bank.configured,
      beneficiaryName: bank.beneficiaryName,
      iban: bank.iban,
      swift: bank.swift,
      currency: order.currency,
      amountMinor: order.amountMinor,
      transferTitle: order.transferTitle,
      paymentDeadline: order.paymentDeadline,
      notice: bank.configured
        ? 'W tytule przelewu wpisz dokładnie podany identyfikator. Licencja zostanie wydana wyłącznie po ręcznej weryfikacji wpływu przez administratora.'
        : 'Dane rachunku bankowego nie są jeszcze skonfigurowane na serwerze (BANK_CONFIG_REQUIRED). Nie wysyłaj przelewu przed otrzymaniem oficjalnych danych.'
    };
  }
  return base;
}

function createOrder({
  tierId,
  billingCycle,
  customerEmail,
  customerName,
  acceptedTermsVersion,
  acceptDigitalImmediateConsent,
  companyName = '',
  taxId = '',
  actor = 'customer'
}) {
  const email = normalizeEmail(customerEmail);
  if (!EMAIL_RE.test(email)) {
    return { ok: false, statusCode: 400, error: 'Podaj poprawny adres email.' };
  }
  const cleanName = String(customerName || '').trim().slice(0, 120);
  if (cleanName.length < 2) {
    return { ok: false, statusCode: 400, error: 'Podaj imię i nazwisko lub nazwę firmy (min. 2 znaki).' };
  }
  const effectiveTiers = ownerConfig.getEffectiveTiers();
  const tier = effectiveTiers.find((t) => t.id === String(tierId || '').trim().toUpperCase()) || null;
  if (!tier) {
    return { ok: false, statusCode: 400, error: 'Nieznany poziom licencji.' };
  }
  if (!tier.autoOrderAllowed) {
    return {
      ok: false,
      statusCode: 400,
      error: `Poziom ${tier.name} wymaga indywidualnej wyceny i umowy — kontakt: ${PRODUCT_META.ownerContactEmail}.`
    };
  }
  const cycleKey = String(billingCycle || '').trim().toLowerCase();
  const cycle = tier.billingCycles[cycleKey];
  if (!cycle) {
    return { ok: false, statusCode: 400, error: 'Nieobsługiwany cykl rozliczeniowy dla wybranej licencji.' };
  }
  if (String(acceptedTermsVersion || '') !== TERMS_VERSION) {
    return {
      ok: false,
      statusCode: 400,
      error: `Wymagana akceptacja aktualnej wersji regulaminu (${TERMS_VERSION}).`
    };
  }

  const now = new Date();
  const order = {
    orderId: generateOrderId(),
    productId: PRODUCT_META.id,
    tierId: tier.id,
    tierName: tier.name,
    billingCycle: cycleKey,
    billingLabel: cycle.label,
    amountMinor: cycle.amountMinor,
    currency: PRODUCT_META.currency,
    status: ORDER_STATES.PENDING_PAYMENT,
    transferTitle: generateTransferTitle(),
    paymentDeadline: new Date(now.getTime() + PAYMENT_DEADLINE_MS).toISOString(),
    customerEmail: email,
    customerName: cleanName,
    companyName: String(companyName || '').trim().slice(0, 160) || null,
    taxId: String(taxId || '').trim().slice(0, 40) || null,
    acceptedTermsVersion: TERMS_VERSION,
    acceptDigitalImmediateConsent: Boolean(acceptDigitalImmediateConsent),
    consentRecordedAt: now.toISOString(),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    paidAt: null,
    bankReference: null,
    verifiedBy: null,
    licenseId: null,
    customerReviewNote: null
  };

  const store = loadStore();
  store.orders.push(order);
  appendAudit(store, {
    event: 'ORDER_CREATED',
    actor,
    orderId: order.orderId,
    details: {
      tierId: order.tierId,
      billingCycle: order.billingCycle,
      amountMinor: order.amountMinor,
      currency: order.currency,
      transferTitle: order.transferTitle,
      acceptDigitalImmediateConsent: order.acceptDigitalImmediateConsent
    }
  });
  const safeOrder = sanitizeOrderForCustomer(order, { includeBankInstructions: true });
  store.emailOutbox.push(mailer.buildOrderCreatedEmail({
    order: safeOrder,
    paymentInstructions: safeOrder.paymentInstructions
  }));
  saveStore(store);

  return {
    ok: true,
    statusCode: 201,
    order: safeOrder
  };
}

function submitPaymentReview({ orderId, customerEmail, customerNote = '' }) {
  const email = normalizeEmail(customerEmail);
  const store = loadStore();
  const order = store.orders.find((o) => o.orderId === String(orderId || '').trim());
  if (!order) {
    return { ok: false, statusCode: 404, error: 'Nie znaleziono zamówienia.' };
  }
  if (order.customerEmail !== email) {
    return { ok: false, statusCode: 403, error: 'Brak uprawnień do tego zamówienia.' };
  }
  if (order.status !== ORDER_STATES.PENDING_PAYMENT) {
    return {
      ok: false,
      statusCode: 409,
      error: `Nie można zgłosić przelewu w stanie ${order.status}.`
    };
  }
  if (Date.now() > Date.parse(order.paymentDeadline)) {
    order.status = ORDER_STATES.EXPIRED;
    order.updatedAt = new Date().toISOString();
    appendAudit(store, { event: 'ORDER_EXPIRED', actor: 'system', orderId: order.orderId });
    saveStore(store);
    return { ok: false, statusCode: 409, error: 'Termin płatności zamówienia wygasł (EXPIRED).' };
  }

  order.status = ORDER_STATES.PAYMENT_REVIEW;
  order.customerReviewNote = String(customerNote || '').trim().slice(0, 300) || null;
  order.updatedAt = new Date().toISOString();
  appendAudit(store, {
    event: 'PAYMENT_REVIEW_SUBMITTED',
    actor: email,
    orderId: order.orderId,
    details: { noteProvided: Boolean(order.customerReviewNote) }
  });
  store.emailOutbox.push(mailer.buildPaymentReviewEmail({ order }));
  saveStore(store);

  return {
    ok: true,
    statusCode: 200,
    order: sanitizeOrderForCustomer(order, { includeBankInstructions: true })
  };
}

function confirmPaymentAndIssueLicense({
  orderId,
  receivedAmountMinor,
  currency,
  bankReference,
  adminActor = 'owner'
}) {
  const ref = String(bankReference || '').trim();
  if (ref.length < 6 || ref.length > 120) {
    return { ok: false, statusCode: 400, error: 'Podaj prawidłowy identyfikator referencyjny przelewu (min. 6 znaków).' };
  }

  const store = loadStore();
  const order = store.orders.find((o) => o.orderId === String(orderId || '').trim());
  if (!order) {
    return { ok: false, statusCode: 404, error: 'Nie znaleziono zamówienia.' };
  }

  // Idempotency: same order already issued with same bankReference
  if (
    (order.status === ORDER_STATES.LICENSE_ISSUED || order.status === ORDER_STATES.DOWNLOAD_AVAILABLE) &&
    order.bankReference === ref &&
    order.licenseId
  ) {
    const existingLicense = store.licenses.find((l) => l.licenseId === order.licenseId) || null;
    return {
      ok: true,
      idempotent: true,
      statusCode: 200,
      order: sanitizeOrderForCustomer(order),
      license: existingLicense
    };
  }

  if (store.usedBankReferences.includes(ref)) {
    appendAudit(store, {
      event: 'PAYMENT_REPLAY_BLOCKED',
      actor: adminActor,
      orderId: order.orderId,
      details: { reason: 'duplicate_bank_reference' }
    });
    saveStore(store);
    return { ok: false, statusCode: 409, error: 'Ten identyfikator przelewu został już wykorzystany (ochrona przed powtórzeniem).' };
  }

  if (order.status !== ORDER_STATES.PENDING_PAYMENT && order.status !== ORDER_STATES.PAYMENT_REVIEW) {
    return {
      ok: false,
      statusCode: 409,
      error: `Nie można potwierdzić płatności dla zamówienia w stanie ${order.status}.`
    };
  }

  const parsedAmount = Number(receivedAmountMinor);
  if (!Number.isInteger(parsedAmount) || parsedAmount !== order.amountMinor) {
    appendAudit(store, {
      event: 'PAYMENT_AMOUNT_MISMATCH',
      actor: adminActor,
      orderId: order.orderId,
      details: { expectedMinor: order.amountMinor, receivedMinor: receivedAmountMinor }
    });
    saveStore(store);
    return {
      ok: false,
      statusCode: 400,
      error: `Niezgodna kwota przelewu: oczekiwano ${order.amountMinor}, otrzymano ${receivedAmountMinor}.`
    };
  }

  const normCurrency = String(currency || '').trim().toUpperCase();
  if (normCurrency !== order.currency) {
    appendAudit(store, {
      event: 'PAYMENT_CURRENCY_MISMATCH',
      actor: adminActor,
      orderId: order.orderId,
      details: { expectedCurrency: order.currency, receivedCurrency: normCurrency }
    });
    saveStore(store);
    return {
      ok: false,
      statusCode: 400,
      error: `Niezgodna waluta przelewu: oczekiwano ${order.currency}, otrzymano ${normCurrency || 'brak'}.`
    };
  }

  const tier = ownerConfig.getEffectiveTiers().find((t) => t.id === order.tierId) || null;
  const now = new Date();
  const nowIso = now.toISOString();
  const updatesUntil = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const expiresAt =
    order.billingCycle === 'annual'
      ? new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString()
      : order.billingCycle === 'monthly'
        ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null;

  const licenseId = `LIC-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const license = {
    licenseId,
    licenseKey: generateLicenseKey(order.tierId),
    orderId: order.orderId,
    productId: order.productId,
    tierId: order.tierId,
    tierName: order.tierName,
    billingCycle: order.billingCycle,
    customerEmail: order.customerEmail,
    customerName: order.customerName,
    commercialUse: Boolean(tier?.commercialUse),
    seats: tier?.seats ?? 1,
    maxDevices: tier?.maxDevices ?? 1,
    activatedDevices: [],
    status: 'ACTIVE',
    issuedAt: nowIso,
    updatesUntil,
    expiresAt,
    revokedAt: null,
    suspendedAt: null,
    statusReason: null
  };

  // Explicit state transitions recorded in append-only audit log
  order.paidAt = nowIso;
  order.bankReference = ref;
  order.verifiedBy = adminActor;
  order.status = ORDER_STATES.PAID;
  appendAudit(store, {
    event: 'ORDER_PAID_VERIFIED',
    actor: adminActor,
    orderId: order.orderId,
    details: { amountMinor: parsedAmount, currency: normCurrency, bankReference: ref }
  });

  order.licenseId = license.licenseId;
  order.status = ORDER_STATES.LICENSE_ISSUED;
  appendAudit(store, {
    event: 'LICENSE_ISSUED',
    actor: adminActor,
    orderId: order.orderId,
    licenseId: license.licenseId,
    details: { tierId: license.tierId, commercialUse: license.commercialUse }
  });

  order.status = ORDER_STATES.DOWNLOAD_AVAILABLE;
  order.updatedAt = nowIso;
  appendAudit(store, {
    event: 'DOWNLOAD_ENABLED',
    actor: adminActor,
    orderId: order.orderId,
    licenseId: license.licenseId
  });

  store.usedBankReferences.push(ref);
  store.licenses.push(license);
  store.emailOutbox.push(mailer.buildLicenseIssuedEmail({ order, license }));
  saveStore(store);

  return {
    ok: true,
    idempotent: false,
    statusCode: 200,
    order: sanitizeOrderForCustomer(order),
    license
  };
}

function transitionOrderState(orderId, targetState, { actor = 'owner', reason = '' } = {}) {
  const store = loadStore();
  const order = store.orders.find((o) => o.orderId === String(orderId || '').trim());
  if (!order) {
    return { ok: false, statusCode: 404, error: 'Nie znaleziono zamówienia.' };
  }

  const allowedTransitions = {
    [ORDER_STATES.PENDING_PAYMENT]: [ORDER_STATES.CANCELLED, ORDER_STATES.EXPIRED],
    [ORDER_STATES.PAYMENT_REVIEW]: [ORDER_STATES.CANCELLED, ORDER_STATES.EXPIRED],
    [ORDER_STATES.DOWNLOAD_AVAILABLE]: [ORDER_STATES.REFUND_PENDING, ORDER_STATES.SUSPENDED, ORDER_STATES.REVOKED],
    [ORDER_STATES.LICENSE_ISSUED]: [ORDER_STATES.REFUND_PENDING, ORDER_STATES.SUSPENDED, ORDER_STATES.REVOKED],
    [ORDER_STATES.REFUND_PENDING]: [ORDER_STATES.REFUNDED, ORDER_STATES.DOWNLOAD_AVAILABLE],
    [ORDER_STATES.SUSPENDED]: [ORDER_STATES.DOWNLOAD_AVAILABLE, ORDER_STATES.REVOKED]
  };

  const allowed = allowedTransitions[order.status] || [];
  if (!allowed.includes(targetState)) {
    return {
      ok: false,
      statusCode: 409,
      error: `Niedozwolone przejście stanu: ${order.status} → ${targetState}.`
    };
  }

  const nowIso = new Date().toISOString();
  const prevState = order.status;
  order.status = targetState;
  order.updatedAt = nowIso;

  const license = order.licenseId
    ? store.licenses.find((l) => l.licenseId === order.licenseId)
    : null;
  if (license) {
    if (targetState === ORDER_STATES.REFUNDED) {
      license.status = 'REVOKED';
      license.revokedAt = nowIso;
      license.statusReason = reason || 'REFUNDED';
    } else if (targetState === ORDER_STATES.REFUND_PENDING) {
      license.status = 'SUSPENDED';
      license.suspendedAt = nowIso;
      license.statusReason = reason || 'REFUND_PENDING';
    } else if (targetState === ORDER_STATES.SUSPENDED) {
      license.status = 'SUSPENDED';
      license.suspendedAt = nowIso;
      license.statusReason = reason || 'ADMIN_SUSPENDED';
    } else if (targetState === ORDER_STATES.REVOKED) {
      license.status = 'REVOKED';
      license.revokedAt = nowIso;
      license.statusReason = reason || 'ADMIN_REVOKED';
    } else if (targetState === ORDER_STATES.DOWNLOAD_AVAILABLE) {
      license.status = 'ACTIVE';
      license.suspendedAt = null;
      license.statusReason = reason || 'REACTIVATED';
    }
  }

  if (targetState === ORDER_STATES.REFUND_PENDING || targetState === ORDER_STATES.REFUNDED) {
    store.emailOutbox.push(mailer.buildRefundEmail({ order, completed: targetState === ORDER_STATES.REFUNDED }));
  }
  appendAudit(store, {
    event: `ORDER_${targetState}`,
    actor,
    orderId: order.orderId,
    licenseId: license ? license.licenseId : null,
    details: { from: prevState, to: targetState, reason: String(reason || '').slice(0, 240) }
  });
  saveStore(store);

  return {
    ok: true,
    statusCode: 200,
    order: sanitizeOrderForCustomer(order),
    license
  };
}

function setLicenseStatus({ licenseId, targetStatus, adminActor = 'owner', reason = '' }) {
  const store = loadStore();
  const license = store.licenses.find((l) => l.licenseId === String(licenseId || '').trim());
  if (!license) {
    return { ok: false, statusCode: 404, error: 'Nie znaleziono licencji.' };
  }
  const order = store.orders.find((o) => o.orderId === license.orderId);
  if (!order) {
    return { ok: false, statusCode: 404, error: 'Nie znaleziono powiązanego zamówienia.' };
  }
  if (license.status === 'REVOKED') {
    return { ok: false, statusCode: 409, error: 'Cofniętej licencji (REVOKED) nie można reaktywować.' };
  }

  const normalized = String(targetStatus || '').trim().toUpperCase();
  const map = {
    SUSPENDED: ORDER_STATES.SUSPENDED,
    REVOKED: ORDER_STATES.REVOKED,
    ACTIVE: ORDER_STATES.DOWNLOAD_AVAILABLE
  };
  if (!map[normalized]) {
    return { ok: false, statusCode: 400, error: 'Dozwolone statusy licencji: ACTIVE, SUSPENDED, REVOKED.' };
  }
  return transitionOrderState(order.orderId, map[normalized], { actor: adminActor, reason });
}

function activateDevice({ licenseId, customerEmail, deviceId, deviceLabel = '' }) {
  const email = normalizeEmail(customerEmail);
  const devId = String(deviceId || '').trim().slice(0, 128);
  if (devId.length < 4) {
    return { ok: false, statusCode: 400, error: 'Nieprawidłowy identyfikator urządzenia.' };
  }
  const store = loadStore();
  const license = store.licenses.find((l) => l.licenseId === String(licenseId || '').trim());
  if (!license) return { ok: false, statusCode: 404, error: 'Nie znaleziono licencji.' };
  if (license.customerEmail !== email) return { ok: false, statusCode: 403, error: 'Brak uprawnień do tej licencji.' };
  if (license.status !== 'ACTIVE') return { ok: false, statusCode: 403, error: `Licencja nie jest aktywna (${license.status}).` };

  const existing = license.activatedDevices.find((d) => d.deviceId === devId);
  if (existing) {
    return { ok: true, idempotent: true, statusCode: 200, license };
  }
  if (license.activatedDevices.length >= license.maxDevices) {
    return { ok: false, statusCode: 409, error: `Osiągnięto limit urządzeń (${license.maxDevices}). Użyj transferu licencji.` };
  }
  license.activatedDevices.push({
    deviceId: devId,
    label: String(deviceLabel || 'Urządzenie').trim().slice(0, 80),
    activatedAt: new Date().toISOString()
  });
  appendAudit(store, {
    event: 'DEVICE_ACTIVATED',
    actor: email,
    orderId: license.orderId,
    licenseId: license.licenseId,
    details: { deviceId: devId }
  });
  saveStore(store);
  return { ok: true, statusCode: 200, license };
}

function transferDevice({ licenseId, customerEmail, oldDeviceId, newDeviceId, newDeviceLabel = '' }) {
  const email = normalizeEmail(customerEmail);
  const oldId = String(oldDeviceId || '').trim();
  const newId = String(newDeviceId || '').trim().slice(0, 128);
  if (newId.length < 4) {
    return { ok: false, statusCode: 400, error: 'Nieprawidłowy identyfikator nowego urządzenia.' };
  }
  const store = loadStore();
  const license = store.licenses.find((l) => l.licenseId === String(licenseId || '').trim());
  if (!license) return { ok: false, statusCode: 404, error: 'Nie znaleziono licencji.' };
  if (license.customerEmail !== email) return { ok: false, statusCode: 403, error: 'Brak uprawnień do tej licencji.' };
  if (license.status !== 'ACTIVE') return { ok: false, statusCode: 403, error: `Licencja nie jest aktywna (${license.status}).` };

  const idx = license.activatedDevices.findIndex((d) => d.deviceId === oldId);
  if (idx === -1) return { ok: false, statusCode: 404, error: 'Nie znaleziono wskazanego starego urządzenia.' };
  license.activatedDevices[idx] = {
    deviceId: newId,
    label: String(newDeviceLabel || 'Nowe urządzenie').trim().slice(0, 80),
    activatedAt: new Date().toISOString()
  };
  appendAudit(store, {
    event: 'DEVICE_TRANSFERRED',
    actor: email,
    orderId: license.orderId,
    licenseId: license.licenseId,
    details: { oldDeviceId: oldId, newDeviceId: newId }
  });
  saveStore(store);
  return { ok: true, statusCode: 200, license };
}

function createRecoveryRequest({ licenseId, customerEmail, reason = '' }) {
  const email = normalizeEmail(customerEmail);
  const store = loadStore();
  const license = store.licenses.find((l) => l.licenseId === String(licenseId || '').trim());
  if (!license) return { ok: false, statusCode: 404, error: 'Nie znaleziono licencji.' };
  if (license.customerEmail !== email) return { ok: false, statusCode: 403, error: 'Brak uprawnień do tej licencji.' };
  const reqObj = {
    recoveryId: `REC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    licenseId: license.licenseId,
    customerEmail: email,
    reason: String(reason || '').trim().slice(0, 300),
    status: 'PENDING_OWNER_REVIEW',
    createdAt: new Date().toISOString()
  };
  store.recoveryRequests.push(reqObj);
  appendAudit(store, {
    event: 'LICENSE_RECOVERY_REQUESTED',
    actor: email,
    orderId: license.orderId,
    licenseId: license.licenseId,
    details: { recoveryId: reqObj.recoveryId }
  });
  saveStore(store);
  return { ok: true, statusCode: 201, recovery: reqObj };
}

function listCustomerOrders(email) {
  const norm = normalizeEmail(email);
  const store = loadStore();
  return store.orders
    .filter((o) => o.customerEmail === norm)
    .map((o) => sanitizeOrderForCustomer(o, { includeBankInstructions: true }));
}

function listCustomerLicenses(email) {
  const norm = normalizeEmail(email);
  const store = loadStore();
  return store.licenses.filter((l) => l.customerEmail === norm);
}

function listCustomerDownloads(email) {
  const norm = normalizeEmail(email);
  const store = loadStore();
  const activeLicenses = store.licenses.filter((l) => {
    if (l.customerEmail !== norm || l.status !== 'ACTIVE') return false;
    const order = store.orders.find((o) => o.orderId === l.orderId);
    return order && order.status === ORDER_STATES.DOWNLOAD_AVAILABLE;
  });
  const pkg = findPackage('ekotone-web-pwa-spec');
  return activeLicenses.map((l) => ({
    licenseId: l.licenseId,
    orderId: l.orderId,
    tierId: l.tierId,
    tierName: l.tierName,
    packageId: pkg.id,
    packageName: pkg.name,
    version: pkg.version,
    artifactStatus: pkg.artifactStatus,
    availableBinary: pkg.availableBinary,
    note: pkg.note
  }));
}

function listEmailOutbox() {
  const store = loadStore();
  return store.emailOutbox.slice(-100).reverse();
}

function getAdminOverview() {
  const store = loadStore();
  const bank = ownerConfig.getEffectiveBankConfig();
  return {
    totalOrders: store.orders.length,
    totalLicenses: store.licenses.length,
    totalEmailsQueued: store.emailOutbox.length,
    pendingPayment: store.orders.filter((o) => o.status === ORDER_STATES.PENDING_PAYMENT).length,
    paymentReview: store.orders.filter((o) => o.status === ORDER_STATES.PAYMENT_REVIEW).length,
    paidAndAvailable: store.orders.filter((o) => o.status === ORDER_STATES.DOWNLOAD_AVAILABLE).length,
    refunded: store.orders.filter((o) => o.status === ORDER_STATES.REFUNDED).length,
    orders: store.orders.slice().reverse(),
    licenses: store.licenses.slice().reverse(),
    recoveryRequests: store.recoveryRequests.slice().reverse(),
    emailOutbox: store.emailOutbox.slice(-50).reverse(),
    auditLog: store.auditLog.slice(-100).reverse(),
    bankTransferConfig: {
      configured: bank.configured,
      status: bank.status,
      source: bank.source,
      currency: bank.currency
    },
    pricingStatus: ownerConfig.getPricingApprovalState()
  };
}

function issueDownloadToken({ licenseId, customerEmail, packageId = 'ekotone-web-pwa-spec', ttlMs = DOWNLOAD_TOKEN_TTL_MS }) {
  const email = normalizeEmail(customerEmail);
  const pkg = findPackage(packageId);
  if (!pkg) return { ok: false, statusCode: 404, error: 'Nieznany pakiet do pobrania.' };

  const store = loadStore();
  const license = store.licenses.find((l) => l.licenseId === String(licenseId || '').trim());
  if (!license) return { ok: false, statusCode: 404, error: 'Nie znaleziono licencji.' };
  if (license.customerEmail !== email) return { ok: false, statusCode: 403, error: 'Brak uprawnień do pobrania tej licencji.' };

  const order = store.orders.find((o) => o.orderId === license.orderId);
  if (!order || order.status !== ORDER_STATES.DOWNLOAD_AVAILABLE || license.status !== 'ACTIVE') {
    return {
      ok: false,
      statusCode: 403,
      error: `Pobieranie zablokowane (status zamówienia: ${order?.status || 'BRAK'}, licencji: ${license.status}).`
    };
  }
  if (license.expiresAt && Date.now() > Date.parse(license.expiresAt)) {
    return { ok: false, statusCode: 403, error: 'Okres ważności subskrypcji licencji wygasł.' };
  }

  const exp = Date.now() + Math.max(1, Number(ttlMs) || DOWNLOAD_TOKEN_TTL_MS);
  const payload = {
    licenseId: license.licenseId,
    orderId: order.orderId,
    customerEmail: email,
    packageId: pkg.id,
    exp,
    nonce: crypto.randomBytes(8).toString('hex')
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = releaseAuth.signHmacHex(`dl:${payloadB64}`);
  if (!sig.ok) {
    return { ok: false, statusCode: sig.statusCode || 503, error: sig.error };
  }

  appendAudit(store, {
    event: 'DOWNLOAD_TOKEN_ISSUED',
    actor: email,
    orderId: order.orderId,
    licenseId: license.licenseId,
    details: { packageId: pkg.id, expiresAt: new Date(exp).toISOString() }
  });
  saveStore(store);

  return {
    ok: true,
    statusCode: 200,
    token: `${payloadB64}.${sig.sigHex}`,
    expiresAt: new Date(exp).toISOString(),
    packageId: pkg.id,
    artifactStatus: pkg.artifactStatus,
    availableBinary: pkg.availableBinary
  };
}

function verifyAndResolveDownload(token) {
  if (!token || typeof token !== 'string') {
    return { ok: false, statusCode: 400, error: 'Brak tokenu pobierania.' };
  }
  const parts = token.trim().split('.');
  if (parts.length !== 2) {
    return { ok: false, statusCode: 403, error: 'Nieprawidłowy format tokenu pobierania.' };
  }
  const [payloadB64, sigHex] = parts;
  const sigCheck = releaseAuth.verifyHmacHex(`dl:${payloadB64}`, sigHex);
  if (!sigCheck.valid) {
    return {
      ok: false,
      statusCode: sigCheck.statusCode || 403,
      error: sigCheck.statusCode === 503
        ? 'Klucz podpisywania serwera niedostępny (fail-closed).'
        : 'Nieprawidłowy podpis tokenu pobierania.'
    };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, statusCode: 403, error: 'Uszkodzony ładunek tokenu pobierania.' };
  }

  if (!payload || typeof payload.exp !== 'number' || Date.now() > payload.exp) {
    return { ok: false, statusCode: 410, error: 'Token pobierania wygasł. Wygeneruj nowy z panelu Moje Konto.' };
  }

  const store = loadStore();
  const license = store.licenses.find((l) => l.licenseId === payload.licenseId);
  const order = store.orders.find((o) => o.orderId === payload.orderId);
  const pkg = findPackage(payload.packageId);

  if (!license || !order || !pkg) {
    return { ok: false, statusCode: 404, error: 'Nie znaleziono zasobu powiązanego z tokenem.' };
  }
  if (license.customerEmail !== payload.customerEmail || order.customerEmail !== payload.customerEmail) {
    return { ok: false, statusCode: 403, error: 'Niezgodność właściciela licencji.' };
  }
  if (order.status !== ORDER_STATES.DOWNLOAD_AVAILABLE || license.status !== 'ACTIVE') {
    return {
      ok: false,
      statusCode: 403,
      error: `Dostęp do pobierania został cofnięty lub zawieszony (zamówienie: ${order.status}, licencja: ${license.status}).`
    };
  }

  appendAudit(store, {
    event: 'DOWNLOAD_MANIFEST_SERVED',
    actor: payload.customerEmail,
    orderId: order.orderId,
    licenseId: license.licenseId,
    details: { packageId: pkg.id }
  });
  saveStore(store);

  const manifestObj = {
    schema: 'ekotone-license-download-manifest/v1',
    product: PRODUCT_META.name,
    version: pkg.version,
    orderId: order.orderId,
    licenseId: license.licenseId,
    licenseKey: license.licenseKey,
    tierId: license.tierId,
    commercialUse: license.commercialUse,
    seats: license.seats,
    maxDevices: license.maxDevices,
    customerEmail: license.customerEmail,
    packageId: pkg.id,
    artifactStatus: pkg.artifactStatus,
    availableBinary: pkg.availableBinary,
    sha256: pkg.sha256,
    note: pkg.note,
    servedAt: new Date().toISOString()
  };
  const digest = crypto.createHash('sha256').update(JSON.stringify(manifestObj), 'utf8').digest('hex');

  return {
    ok: true,
    statusCode: 200,
    fileName: pkg.fileName,
    manifest: manifestObj,
    manifestSha256: digest
  };
}

module.exports = {
  ORDER_STATES,
  PAYMENT_DEADLINE_MS,
  DOWNLOAD_TOKEN_TTL_MS,
  getStorePath,
  loadStore,
  createOrder,
  submitPaymentReview,
  confirmPaymentAndIssueLicense,
  transitionOrderState,
  setLicenseStatus,
  activateDevice,
  transferDevice,
  createRecoveryRequest,
  listCustomerOrders,
  listCustomerLicenses,
  listCustomerDownloads,
  listEmailOutbox,
  getAdminOverview,
  issueDownloadToken,
  verifyAndResolveDownload
};
