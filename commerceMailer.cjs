// Local email templates & honest outbox queue for Ekotone 3D commerce lifecycle.
// Does NOT pretend SMTP sent emails when SMTP is not configured (deliveryMode: 'LOCAL_OUTBOX_NO_SMTP').
const crypto = require('crypto');

function formatPln(minor, currency = 'PLN') {
  return `${(Number(minor || 0) / 100).toFixed(2).replace('.', ',')} ${currency}`;
}

function buildEmailRecord({ to, template, subject, body, orderId = null, licenseId = null }) {
  return {
    messageId: `MSG-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
    to: String(to || '').trim().toLowerCase(),
    template,
    subject,
    body,
    orderId,
    licenseId,
    deliveryMode: 'LOCAL_OUTBOX_NO_SMTP',
    smtpSent: false,
    createdAt: new Date().toISOString()
  };
}

function buildOrderCreatedEmail({ order, paymentInstructions }) {
  const bankLines = paymentInstructions?.configured
    ? [
        `Odbiorca: ${paymentInstructions.beneficiaryName}`,
        `IBAN: ${paymentInstructions.iban}`,
        ...(paymentInstructions.swift ? [`BIC/SWIFT: ${paymentInstructions.swift}`] : [])
      ]
    : ['Dane rachunku bankowego nie są jeszcze skonfigurowane (BANK_CONFIG_REQUIRED). Nie wysyłaj przelewu przed otrzymaniem oficjalnych danych.'];

  const consentLine = order.acceptDigitalImmediateConsent
    ? '\nPotwierdzenie zgody (art. 38 ust. 1 pkt 13): Zaznaczono żądanie rozpoczęcia dostarczania treści cyfrowych przed upływem 14 dni z przyjęciem do wiadomości utraty prawa odstąpienia po rozpoczęciu spełniania świadczenia.'
    : '\nNie zaznaczono zgody na utratę prawa odstąpienia przed upływem 14 dni.';

  return buildEmailRecord({
    to: order.customerEmail,
    template: 'ORDER_CREATED_PENDING_PAYMENT',
    orderId: order.orderId,
    subject: `Ekotone 3D — zamówienie ${order.orderId} oczekuje na przelew`,
    body: [
      `Dzień dobry ${order.customerName},`,
      '',
      `Twoje zamówienie ${order.orderId} zostało utworzone (status: ${order.status}).`,
      `Licencja: ${order.tierName} (${order.billingLabel})`,
      `Kwota do zapłaty: ${formatPln(order.amountMinor, order.currency)}`,
      `Tytuł przelewu (wpisz dokładnie): ${order.transferTitle}`,
      `Termin płatności: ${order.paymentDeadline}`,
      '',
      'Instrukcje przelewu:',
      ...bankLines,
      consentLine,
      '',
      'Licencja zostanie wydana wyłącznie po potwierdzeniu rzeczywistego wpływu środków przez administratora.'
    ].join('\n')
  });
}

function buildPaymentReviewEmail({ order }) {
  return buildEmailRecord({
    to: order.customerEmail,
    template: 'PAYMENT_REVIEW',
    orderId: order.orderId,
    subject: `Ekotone 3D — zgłoszono przelew dla zamówienia ${order.orderId}`,
    body: [
      `Dzień dobry ${order.customerName},`,
      '',
      `Otrzymaliśmy zgłoszenie wykonania przelewu dla zamówienia ${order.orderId}.`,
      'Status zamówienia: PAYMENT_REVIEW (w oczekiwaniu na ręczną weryfikację księgową).',
      'Samo zgłoszenie lub zrzut ekranu nie aktywuje jeszcze licencji.'
    ].join('\n')
  });
}

function buildLicenseIssuedEmail({ order, license }) {
  return buildEmailRecord({
    to: order.customerEmail,
    template: 'LICENSE_ISSUED_DOWNLOAD_AVAILABLE',
    orderId: order.orderId,
    licenseId: license.licenseId,
    subject: `Ekotone 3D — płatność potwierdzona, licencja ${license.licenseId} wydana`,
    body: [
      `Dzień dobry ${order.customerName},`,
      '',
      `Płatność za zamówienie ${order.orderId} (${formatPln(order.amountMinor, order.currency)}) została potwierdzona.`,
      `ID licencji: ${license.licenseId}`,
      `Klucz licencji: ${license.licenseKey}`,
      `Poziom: ${license.tierName} (użytek komercyjny: ${license.commercialUse ? 'TAK' : 'NIE'})`,
      `Limit stanowisk / urządzeń: ${license.seats} / ${license.maxDevices}`,
      '',
      'Aby pobrać aktualny pakiet / manifest licencji i zarządzać aktywacjami urządzeń, przejdź do:',
      'MOJE KONTO → MOJE ZAMÓWIENIA → MOJE LICENCJE → POBIERANIE.',
      '',
      'Uwaga: aktualnie w repozytorium nie ma instalatora desktopowego (.exe/.dmg/.AppImage) — pobierany jest podpisany manifest licencyjny JSON.'
    ].join('\n')
  });
}

function buildRefundEmail({ order, completed }) {
  return buildEmailRecord({
    to: order.customerEmail,
    template: completed ? 'REFUND_COMPLETED' : 'REFUND_PENDING',
    orderId: order.orderId,
    licenseId: order.licenseId || null,
    subject: completed
      ? `Ekotone 3D — zwrot zakończony (${order.orderId})`
      : `Ekotone 3D — rozpoczęto zwrot (${order.orderId})`,
    body: [
      `Dzień dobry ${order.customerName},`,
      '',
      completed
        ? `Zwrot środków dla zamówienia ${order.orderId} został zakończony (REFUNDED). Powiązana licencja została cofnięta (REVOKED) i pobieranie zostało zablokowane.`
        : `Rozpoczęto procedurę zwrotu dla zamówienia ${order.orderId} (REFUND_PENDING). Licencja i pobieranie zostały tymczasowo zawieszone.`
    ].join('\n')
  });
}

module.exports = {
  buildOrderCreatedEmail,
  buildPaymentReviewEmail,
  buildLicenseIssuedEmail,
  buildRefundEmail
};
