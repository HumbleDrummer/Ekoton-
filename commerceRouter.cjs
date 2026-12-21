// Wspólny router HTTP dla /api/commerce/* (używany zarówno przez server.js, jak i vite.config.ts).
// Fail-closed: brak wycieku IBAN w katalogu publicznym, 403 dla operacji właściciela bez ważnego Bearer HMAC.
const commerceConfig = require('./commerceConfig.cjs');
const commerceStore = require('./commerceStore.cjs');
const ownerConfig = require('./ownerConfigStore.cjs');

/**
 * Obsługuje zapytania /api/commerce/*. Zwraca true, jeśli ścieżka pasowała i została obsłużona.
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {URL} parsedUrl
 * @param {{
 *   checkApiRateLimit: Function,
 *   readJsonBody: Function,
 *   sendJson: Function,
 *   isOwnerAuthenticatedReq: Function,
 *   getAuthenticatedCustomerEmail: Function,
 *   issueCustomerSessionToken: Function
 * }} deps
 * @returns {boolean}
 */
function handleCommerceRequest(req, res, parsedUrl, deps) {
  const pathname = parsedUrl.pathname;
  if (
    req.method === 'GET' &&
    (pathname === '/owner' ||
      pathname === '/owner/' ||
      pathname === '/owner-setup' ||
      pathname === '/owner-setup/' ||
      pathname === '/licencje' ||
      pathname === '/licencje/' ||
      pathname === '/license' ||
      pathname === '/license/')
  ) {
    res.writeHead(302, {
      Location: '/?setup=owner',
      'Cache-Control': 'no-store'
    });
    res.end();
    return true;
  }

  if (!pathname.startsWith('/api/commerce/')) {
    return false;
  }

  const {
    checkApiRateLimit,
    readJsonBody,
    sendJson,
    isOwnerAuthenticatedReq,
    getAuthenticatedCustomerEmail,
    issueCustomerSessionToken
  } = deps;

  if (pathname === '/api/commerce/catalog' && req.method === 'GET') {
    const baseCatalog = commerceConfig.getPublicCatalog();
    const effectiveBank = ownerConfig.getEffectiveBankConfig();
    const pricingApproval = ownerConfig.getPricingApprovalState();
    const effectiveTiers = ownerConfig.getEffectiveTiers().map((t) => ({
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
    }));
    sendJson(res, 200, {
      success: true,
      ...baseCatalog,
      bankTransferReady: effectiveBank.configured,
      bankTransferStatus: effectiveBank.status,
      pricingApprovalStatus: pricingApproval.status,
      pricingApprovedAt: pricingApproval.approvedAt,
      tiers: effectiveTiers
    });
    return true;
  }

  if (pathname === '/api/commerce/orders' && req.method === 'POST') {
    const rl = checkApiRateLimit(req);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      sendJson(res, 429, { success: false, error: 'Zbyt wiele żądań. Spróbuj ponownie za chwilę.' });
      return true;
    }
    if (!commerceConfig.canAcceptOrders()) {
      sendJson(res, 403, {
        success: false,
        error: 'Sprzedaż publiczna i lokalny tryb zamówień są wyłączone (PUBLIC_SALES_ENABLED=false, COMMERCE_LOCAL_MODE=false).'
      });
      return true;
    }
    readJsonBody(req, 16 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const created = commerceStore.createOrder({
        tierId: data?.tierId,
        billingCycle: data?.billingCycle,
        customerEmail: data?.customerEmail,
        customerName: data?.customerName,
        companyName: data?.companyName,
        taxId: data?.taxId,
        acceptedTermsVersion: data?.acceptedTermsVersion,
        acceptDigitalImmediateConsent: data?.acceptDigitalImmediateConsent,
        actor: 'customer_api'
      });
      if (!created.ok) {
        sendJson(res, created.statusCode || 400, { success: false, error: created.error });
        return;
      }
      const custSession = issueCustomerSessionToken(created.order.customerEmail);
      sendJson(res, 201, {
        success: true,
        order: created.order,
        customerToken: custSession.ok ? custSession.token : null,
        customerTokenExpiresAt: custSession.ok ? custSession.expiresAt : null,
        customerSessionAvailable: custSession.ok,
        customerSessionWarning: custSession.ok ? null : custSession.error
      });
    });
    return true;
  }

  const reviewMatch = pathname.match(/^\/api\/commerce\/orders\/([A-Za-z0-9-]+)\/payment-review$/);
  if (reviewMatch && req.method === 'POST') {
    const rl = checkApiRateLimit(req);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      sendJson(res, 429, { success: false, error: 'Zbyt wiele żądań. Spróbuj ponownie za chwilę.' });
      return true;
    }
    const isOwner = isOwnerAuthenticatedReq(req);
    const authCustomerEmail = getAuthenticatedCustomerEmail(req);
    if (!isOwner && !authCustomerEmail) {
      sendJson(res, 401, { success: false, error: 'Wymagana autoryzacja klienta (Bearer token) lub właściciela.' });
      return true;
    }
    readJsonBody(req, 8 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const email = isOwner && data?.customerEmail ? data.customerEmail : authCustomerEmail;
      const result = commerceStore.submitPaymentReview({
        orderId: reviewMatch[1],
        customerEmail: email,
        customerNote: data?.customerNote || ''
      });
      if (!result.ok) {
        sendJson(res, result.statusCode || 400, { success: false, error: result.error });
        return;
      }
      sendJson(res, 200, { success: true, order: result.order });
    });
    return true;
  }

  if (pathname === '/api/commerce/account' && req.method === 'GET') {
    const isOwner = isOwnerAuthenticatedReq(req);
    const authCustomerEmail = getAuthenticatedCustomerEmail(req);
    const targetEmail = isOwner && parsedUrl.searchParams.get('email')
      ? parsedUrl.searchParams.get('email')
      : authCustomerEmail;
    if (!targetEmail) {
      sendJson(res, 401, { success: false, error: 'Wymagana autoryzacja klienta (Bearer token) do podglądu konta.' });
      return true;
    }
    sendJson(res, 200, {
      success: true,
      email: String(targetEmail).trim().toLowerCase(),
      orders: commerceStore.listCustomerOrders(targetEmail),
      licenses: commerceStore.listCustomerLicenses(targetEmail),
      downloads: commerceStore.listCustomerDownloads(targetEmail)
    });
    return true;
  }

  if (pathname === '/api/commerce/downloads/token' && req.method === 'POST') {
    const rl = checkApiRateLimit(req);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      sendJson(res, 429, { success: false, error: 'Zbyt wiele żądań tokenu pobierania.' });
      return true;
    }
    const isOwner = isOwnerAuthenticatedReq(req);
    const authCustomerEmail = getAuthenticatedCustomerEmail(req);
    if (!isOwner && !authCustomerEmail) {
      sendJson(res, 401, { success: false, error: 'Wymagana autoryzacja klienta (Bearer token).' });
      return true;
    }
    readJsonBody(req, 8 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const email = isOwner && data?.customerEmail ? data.customerEmail : authCustomerEmail;
      const issued = commerceStore.issueDownloadToken({
        licenseId: data?.licenseId,
        customerEmail: email,
        packageId: data?.packageId || 'ekotone-web-pwa-spec'
      });
      if (!issued.ok) {
        sendJson(res, issued.statusCode || 403, { success: false, error: issued.error });
        return;
      }
      sendJson(res, 200, {
        success: true,
        ...issued,
        downloadUrl: `/api/commerce/downloads/${encodeURIComponent(issued.token)}`
      });
    });
    return true;
  }

  const dlMatch = pathname.match(/^\/api\/commerce\/downloads\/(.+)$/);
  if (dlMatch && req.method === 'GET') {
    const resolved = commerceStore.verifyAndResolveDownload(dlMatch[1]);
    if (!resolved.ok) {
      sendJson(res, resolved.statusCode || 403, { success: false, error: resolved.error });
      return true;
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', `attachment; filename="${resolved.fileName}"`);
    res.setHeader('X-Ekotone-Manifest-SHA256', resolved.manifestSha256);
    res.end(JSON.stringify({ ...resolved.manifest, manifestSha256: resolved.manifestSha256 }, null, 2));
    return true;
  }

  const licDeviceMatch = pathname.match(/^\/api\/commerce\/licenses\/([A-Za-z0-9-]+)\/(activate-device|transfer-device|recovery)$/);
  if (licDeviceMatch && req.method === 'POST') {
    const isOwner = isOwnerAuthenticatedReq(req);
    const authCustomerEmail = getAuthenticatedCustomerEmail(req);
    if (!isOwner && !authCustomerEmail) {
      sendJson(res, 401, { success: false, error: 'Wymagana autoryzacja klienta (Bearer token).' });
      return true;
    }
    readJsonBody(req, 8 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const licenseId = licDeviceMatch[1];
      const action = licDeviceMatch[2];
      const email = isOwner && data?.customerEmail ? data.customerEmail : authCustomerEmail;
      let result;
      if (action === 'activate-device') {
        result = commerceStore.activateDevice({
          licenseId,
          customerEmail: email,
          deviceId: data?.deviceId,
          deviceLabel: data?.deviceLabel
        });
      } else if (action === 'transfer-device') {
        result = commerceStore.transferDevice({
          licenseId,
          customerEmail: email,
          oldDeviceId: data?.oldDeviceId,
          newDeviceId: data?.newDeviceId,
          newDeviceLabel: data?.newDeviceLabel
        });
      } else {
        result = commerceStore.createRecoveryRequest({
          licenseId,
          customerEmail: email,
          reason: data?.reason
        });
      }
      if (!result.ok) {
        sendJson(res, result.statusCode || 400, { success: false, error: result.error });
        return;
      }
      sendJson(res, result.statusCode || 200, { success: true, ...result });
    });
    return true;
  }

  // --- Owner-only Admin Commerce Routes (403 without valid Owner Bearer Token) ---
  if (pathname === '/api/commerce/admin/overview' && req.method === 'GET') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    sendJson(res, 200, { success: true, ...commerceStore.getAdminOverview() });
    return true;
  }

  const adminConfirmMatch = pathname.match(/^\/api\/commerce\/admin\/orders\/([A-Za-z0-9-]+)\/confirm-payment$/);
  if (adminConfirmMatch && req.method === 'POST') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    readJsonBody(req, 8 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const confirmed = commerceStore.confirmPaymentAndIssueLicense({
        orderId: adminConfirmMatch[1],
        receivedAmountMinor: data?.receivedAmountMinor,
        currency: data?.currency,
        bankReference: data?.bankReference,
        adminActor: 'owner_bearer'
      });
      if (!confirmed.ok) {
        sendJson(res, confirmed.statusCode || 400, { success: false, error: confirmed.error });
        return;
      }
      sendJson(res, confirmed.statusCode || 200, { success: true, ...confirmed });
    });
    return true;
  }

  const adminRefundMatch = pathname.match(/^\/api\/commerce\/admin\/orders\/([A-Za-z0-9-]+)\/(refund|cancel)$/);
  if (adminRefundMatch && req.method === 'POST') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    readJsonBody(req, 8 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const orderId = adminRefundMatch[1];
      const op = adminRefundMatch[2];
      let targetState;
      if (op === 'cancel') {
        targetState = commerceStore.ORDER_STATES.CANCELLED;
      } else {
        targetState = data?.action === 'complete'
          ? commerceStore.ORDER_STATES.REFUNDED
          : commerceStore.ORDER_STATES.REFUND_PENDING;
      }
      const resTrans = commerceStore.transitionOrderState(orderId, targetState, {
        actor: 'owner_bearer',
        reason: data?.reason || ''
      });
      if (!resTrans.ok) {
        sendJson(res, resTrans.statusCode || 400, { success: false, error: resTrans.error });
        return;
      }
      sendJson(res, 200, { success: true, ...resTrans });
    });
    return true;
  }

  const adminLicStatusMatch = pathname.match(/^\/api\/commerce\/admin\/licenses\/([A-Za-z0-9-]+)\/status$/);
  if (adminLicStatusMatch && req.method === 'POST') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    readJsonBody(req, 8 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const result = commerceStore.setLicenseStatus({
        licenseId: adminLicStatusMatch[1],
        targetStatus: data?.status,
        adminActor: 'owner_bearer',
        reason: data?.reason || ''
      });
      if (!result.ok) {
        sendJson(res, result.statusCode || 400, { success: false, error: result.error });
        return;
      }
      sendJson(res, 200, { success: true, ...result });
    });
    return true;
  }

  // --- EKOTONE OWNER SETUP (wyłącznie uwierzytelniony właściciel — 403 bez Bearer tokenu) ---
  if (pathname === '/api/commerce/admin/owner-setup' && req.method === 'GET') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    sendJson(res, 200, { success: true, ...ownerConfig.getOwnerSetupOverview() });
    return true;
  }

  if (pathname === '/api/commerce/admin/owner-setup/bank' && req.method === 'POST') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    readJsonBody(req, 8 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const result = ownerConfig.updateBankConfig({
        beneficiaryName: data?.beneficiaryName,
        iban: data?.iban,
        swift: data?.swift,
        currency: data?.currency,
        adminActor: 'owner_bearer'
      });
      if (!result.ok) {
        sendJson(res, result.statusCode || 400, { success: false, error: result.error });
        return;
      }
      sendJson(res, 200, { success: true, ...result, readiness: ownerConfig.getOwnerSetupOverview().readiness });
    });
    return true;
  }

  if (pathname === '/api/commerce/admin/owner-setup/seller' && req.method === 'POST') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    readJsonBody(req, 8 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const result = ownerConfig.updateSellerConfig({
        legalName: data?.legalName,
        address: data?.address,
        taxId: data?.taxId,
        vatStatus: data?.vatStatus,
        supportEmail: data?.supportEmail,
        adminActor: 'owner_bearer'
      });
      if (!result.ok) {
        sendJson(res, result.statusCode || 400, { success: false, error: result.error });
        return;
      }
      sendJson(res, 200, { success: true, ...result, readiness: ownerConfig.getOwnerSetupOverview().readiness });
    });
    return true;
  }

  if (pathname === '/api/commerce/admin/owner-setup/approve-pricing' && req.method === 'POST') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    readJsonBody(req, 16 * 1024).then((data) => {
      if (data?.__tooLarge) {
        sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
        return;
      }
      const result = ownerConfig.approvePricing({
        approved: data?.approved !== false,
        overrides: data?.overrides || {},
        adminActor: 'owner_bearer'
      });
      if (!result.ok) {
        sendJson(res, result.statusCode || 400, { success: false, error: result.error });
        return;
      }
      sendJson(res, 200, { success: true, ...result, readiness: ownerConfig.getOwnerSetupOverview().readiness });
    });
    return true;
  }

  if (pathname === '/api/commerce/admin/outbox' && req.method === 'GET') {
    if (!isOwnerAuthenticatedReq(req)) {
      sendJson(res, 403, { success: false, error: 'Wymagana autoryzacja właściciela.' });
      return true;
    }
    sendJson(res, 200, {
      success: true,
      deliveryMode: 'LOCAL_OUTBOX_NO_SMTP',
      messages: commerceStore.listEmailOutbox()
    });
    return true;
  }

  sendJson(res, 404, { success: false, error: 'Nieznany endpoint /api/commerce.' });
  return true;
}

module.exports = {
  handleCommerceRequest
};
