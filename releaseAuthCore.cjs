// Server-side Release Auth, Customer Session Auth, HMAC Session Tokens & Cryptographic Manifest Signing
// Zero secrets hardcoded: uses process.env.ADMIN_UNLOCK_SECRET (or one-time scrypt claim in RAM)
// Fail-closed signing: in PUBLIC_RELEASE_MODE=true, missing/weak SESSION_SIGNING_SECRET returns 503 on signing operations.
const crypto = require('crypto');

const MIN_SIGNING_SECRET_LEN = 32;
const TOKEN_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours
const CUSTOMER_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const revokedTokenIds = new Set();
let claimedSecretRecord = null; // { salt, hashHex } when ADMIN_UNLOCK_SECRET is unset
let ephemeralDevSecret = null;

function getPublicReleaseMode() {
  return process.env.PUBLIC_RELEASE_MODE !== 'false';
}

function getEnvSecret() {
  return (process.env.ADMIN_UNLOCK_SECRET || '').trim();
}

function getRawSigningSecret() {
  return typeof process.env.SESSION_SIGNING_SECRET === 'string'
    ? process.env.SESSION_SIGNING_SECRET.trim()
    : '';
}

function resolveSigningSecretState() {
  const raw = getRawSigningSecret();
  if (raw.length > 0) {
    if (raw.length < MIN_SIGNING_SECRET_LEN) {
      return {
        configured: false,
        available: false,
        ephemeral: false,
        mode: 'too_short_fail_closed',
        secret: null,
        keyId: null,
        reason: `SESSION_SIGNING_SECRET jest za krótki (min. ${MIN_SIGNING_SECRET_LEN} znaków). Operacje podpisywania i sesji są zablokowane (fail-closed).`
      };
    }
    const keyId = crypto.createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 16);
    return {
      configured: true,
      available: true,
      ephemeral: false,
      mode: 'env_configured',
      secret: raw,
      keyId,
      reason: null
    };
  }

  if (getPublicReleaseMode()) {
    return {
      configured: false,
      available: false,
      ephemeral: false,
      mode: 'missing_fail_closed',
      secret: null,
      keyId: null,
      reason: 'SESSION_SIGNING_SECRET nie jest ustawiony w środowisku serwera. W trybie produkcyjnym/publicznym operacje sesji, podpisywania i tokenów pobierania są zablokowane (fail-closed).'
    };
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  const keyId = crypto.createHash('sha256').update(ephemeralDevSecret, 'utf8').digest('hex').slice(0, 16);
  return {
    configured: false,
    available: true,
    ephemeral: true,
    mode: 'dev_ephemeral',
    secret: ephemeralDevSecret,
    keyId,
    reason: null
  };
}

function hasSessionSigningSecret() {
  return resolveSigningSecretState().configured;
}

function getSessionSigningConfigStatus() {
  const st = resolveSigningSecretState();
  return {
    configured: st.configured,
    available: st.available,
    ephemeral: st.ephemeral,
    mode: st.mode,
    keyId: st.keyId,
    minLength: MIN_SIGNING_SECRET_LEN,
    reason: st.reason
  };
}

function signHmacHex(dataStr) {
  const st = resolveSigningSecretState();
  if (!st.available || !st.secret) {
    return { ok: false, statusCode: 503, error: st.reason || 'Brak klucza podpisywania sesji.' };
  }
  const sigHex = crypto.createHmac('sha256', st.secret).update(String(dataStr), 'utf8').digest('hex');
  return { ok: true, sigHex, keyId: st.keyId, ephemeral: st.ephemeral };
}

function verifyHmacHex(dataStr, sigHex) {
  const st = resolveSigningSecretState();
  if (!st.available || !st.secret) {
    return { valid: false, reason: 'signing_secret_unavailable', statusCode: 503 };
  }
  if (typeof sigHex !== 'string' || !sigHex) {
    return { valid: false, reason: 'missing_signature' };
  }
  const expected = crypto.createHmac('sha256', st.secret).update(String(dataStr), 'utf8').digest('hex');
  const sigBuf = Buffer.from(sigHex.trim(), 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, reason: 'invalid_signature' };
  }
  return { valid: true, keyId: st.keyId };
}

function constantTimeSha256Equal(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a || ''), 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(String(b || ''), 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifySecretInput(candidate) {
  const secret = String(candidate || '').trim();
  if (!secret || secret.length < 6) {
    return { ok: false, reason: 'Klucz właściciela musi mieć co najmniej 6 znaków.' };
  }

  const envSecret = getEnvSecret();
  if (envSecret) {
    if (constantTimeSha256Equal(secret, envSecret)) {
      return { ok: true, mode: 'env_secret' };
    }
    return { ok: false, reason: 'Nieprawidłowa tajna wartość właściciela.' };
  }

  if (!claimedSecretRecord) {
    return { ok: false, reason: 'Najpierw ustanów jednorazowe hasło właściciela dla tej sesji serwera.' };
  }

  const derived = crypto.scryptSync(secret, claimedSecretRecord.salt, 32);
  const stored = Buffer.from(claimedSecretRecord.hashHex, 'hex');
  if (derived.length === stored.length && crypto.timingSafeEqual(derived, stored)) {
    return { ok: true, mode: 'scrypt_claim' };
  }
  return { ok: false, reason: 'Nieprawidłowe hasło właściciela.' };
}

function claimFirstRunSecret(candidate, { isLocalRequest = false, allowPublicClaim = false } = {}) {
  if (getEnvSecret()) {
    return { ok: false, statusCode: 403, reason: 'Tajny klucz ADMIN_UNLOCK_SECRET jest już skonfigurowany na serwerze.' };
  }
  if (getPublicReleaseMode() && !allowPublicClaim) {
    return { ok: false, statusCode: 403, reason: 'Fail-closed: rejestracja hasła przez /api/release/claim jest wyłączona w trybie PUBLIC_RELEASE_MODE. Ustaw ADMIN_UNLOCK_SECRET w środowisku serwera.' };
  }
  if (!isLocalRequest) {
    return { ok: false, statusCode: 403, reason: 'Fail-closed: ustanowienie hasła pierwszego uruchomienia jest dozwolone wyłącznie z zaufanego połączenia loopback (localhost).' };
  }
  if (claimedSecretRecord) {
    return { ok: false, statusCode: 403, reason: 'Dostęp właściciela został już ustanowiony dla tej instancji serwera.' };
  }
  const secret = String(candidate || '').trim();
  if (secret.length < 6 || secret.length > 128) {
    return { ok: false, statusCode: 400, reason: 'Hasło właściciela musi mieć od 6 do 128 znaków.' };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(secret, salt, 32).toString('hex');
  claimedSecretRecord = { salt, hashHex };
  return { ok: true };
}

function issueSignedToken(payloadFields, ttlMs) {
  const st = resolveSigningSecretState();
  if (!st.available || !st.secret) {
    return {
      ok: false,
      statusCode: 503,
      error: st.reason || 'SESSION_SIGNING_SECRET nie jest dostępny (fail-closed).'
    };
  }
  const now = Date.now();
  const payload = {
    ...payloadFields,
    keyId: st.keyId,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: now,
    exp: now + ttlMs
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigHex = crypto.createHmac('sha256', st.secret).update(payloadB64).digest('hex');
  return {
    ok: true,
    token: `${payloadB64}.${sigHex}`,
    expiresAt: new Date(payload.exp).toISOString(),
    keyId: st.keyId,
    ephemeral: st.ephemeral
  };
}

function verifySignedToken(token, expectedRole) {
  const st = resolveSigningSecretState();
  if (!st.available || !st.secret) {
    return { valid: false, statusCode: 503, reason: 'signing_secret_unavailable' };
  }
  if (!token || typeof token !== 'string') return { valid: false, reason: 'missing_token' };
  const parts = token.trim().split('.');
  if (parts.length !== 2) return { valid: false, reason: 'malformed_token' };
  const [payloadB64, sigHex] = parts;
  if (!payloadB64 || !sigHex) return { valid: false, reason: 'malformed_token' };

  const sigCheck = verifyHmacHex(payloadB64, sigHex);
  if (!sigCheck.valid) return { valid: false, reason: sigCheck.reason };

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload || payload.role !== expectedRole || !payload.jti) return { valid: false, reason: 'invalid_role' };
    if (revokedTokenIds.has(payload.jti)) return { valid: false, reason: 'revoked' };
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) return { valid: false, reason: 'expired' };
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: 'invalid_payload' };
  }
}

function issueOwnerBearerToken(authMode = 'env_secret') {
  const issued = issueSignedToken(
    {
      sub: 'ekotone_owner',
      role: 'owner',
      mode: authMode
    },
    TOKEN_TTL_MS
  );
  if (!issued.ok) {
    return issued;
  }
  return {
    ok: true,
    token: issued.token,
    expiresAt: issued.expiresAt,
    keyId: issued.keyId,
    mode: authMode,
    ephemeral: issued.ephemeral
  };
}

function verifyOwnerBearerToken(token) {
  return verifySignedToken(token, 'owner');
}

function issueCustomerSessionToken(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) {
    return { ok: false, statusCode: 400, error: 'Nieprawidłowy adres email klienta.' };
  }
  const issued = issueSignedToken(
    {
      sub: `cust:${normalized}`,
      role: 'customer',
      email: normalized
    },
    CUSTOMER_TOKEN_TTL_MS
  );
  if (!issued.ok) {
    return issued;
  }
  return {
    ok: true,
    token: issued.token,
    expiresAt: issued.expiresAt,
    keyId: issued.keyId,
    email: normalized
  };
}

function verifyCustomerSessionToken(token) {
  const check = verifySignedToken(token, 'customer');
  if (!check.valid) return check;
  if (!check.payload?.email || typeof check.payload.email !== 'string') {
    return { valid: false, reason: 'missing_email' };
  }
  return check;
}

function extractBearerFromReq(req) {
  const authHeader = req?.headers?.authorization || req?.headers?.Authorization || '';
  if (typeof authHeader !== 'string') return '';
  if (!authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

function isOwnerAuthenticatedReq(req) {
  const token = extractBearerFromReq(req);
  return verifyOwnerBearerToken(token).valid;
}

function getAuthenticatedCustomerEmail(req) {
  const token = extractBearerFromReq(req);
  const check = verifyCustomerSessionToken(token);
  return check.valid ? check.payload.email : null;
}

function revokeBearerFromReq(req) {
  const token = extractBearerFromReq(req);
  const ownerCheck = verifyOwnerBearerToken(token);
  if (ownerCheck.valid && ownerCheck.payload?.jti) {
    revokedTokenIds.add(ownerCheck.payload.jti);
    return true;
  }
  const customerCheck = verifyCustomerSessionToken(token);
  if (customerCheck.valid && customerCheck.payload?.jti) {
    revokedTokenIds.add(customerCheck.payload.jti);
    return true;
  }
  return false;
}

function signReleaseManifestPayload(manifestObj) {
  const st = resolveSigningSecretState();
  if (!st.available || !st.secret) {
    return {
      ok: false,
      statusCode: 503,
      error: st.reason || 'SESSION_SIGNING_SECRET nie jest ustawiony (fail-closed).'
    };
  }
  const canonicalJson = JSON.stringify({
    edition: String(manifestObj?.edition || 'Ekotone 3D — Public GitHub Edition'),
    publicLockActive: Boolean(manifestObj?.publicLockActive),
    lockedCount: Number(manifestObj?.lockedCount || 0),
    creaturesCount: Number(manifestObj?.creaturesCount || 1),
    auditScore: String(manifestObj?.auditScore || '0/0'),
    clientSha256: String(manifestObj?.clientSha256 || ''),
    clientEcdsaSig: String(manifestObj?.clientEcdsaSig || '').slice(0, 128),
    keyId: st.keyId
  });

  const serverDigest = crypto.createHash('sha256').update(canonicalJson, 'utf8').digest('hex');
  const serverHmacSignature = crypto
    .createHmac('sha256', st.secret)
    .update(`${canonicalJson}|${serverDigest}`)
    .digest('hex');

  return {
    ok: true,
    canonicalJson,
    serverDigest,
    serverHmacSignature,
    keyId: st.keyId,
    algorithm: 'HMAC-SHA256 + SHA-256',
    signedAt: new Date().toISOString()
  };
}

function getReleaseStatus(req) {
  const hasEnvSecret = Boolean(getEnvSecret());
  const publicMode = getPublicReleaseMode();
  const signingState = resolveSigningSecretState();
  const needsFirstRunClaim = !hasEnvSecret && !claimedSecretRecord && !publicMode;
  const authCheck = verifyOwnerBearerToken(extractBearerFromReq(req));
  return {
    publicReleaseMode: publicMode,
    hasEnvSecret,
    needsFirstRunClaim,
    ownerAuthenticated: authCheck.valid,
    ownerAuthMode: authCheck.valid ? authCheck.payload.mode : null,
    serverKeyId: signingState.keyId,
    sessionSigningConfigured: signingState.configured,
    sessionSigningMode: signingState.mode,
    sessionSigningAvailable: signingState.available,
    requireAuthForAi: process.env.REQUIRE_AUTH_FOR_AI !== 'false',
    trustProxy: process.env.TRUST_PROXY === 'true',
    signatureAlgorithm: 'HMAC-SHA256 + SHA-256'
  };
}

module.exports = {
  MIN_SIGNING_SECRET_LEN,
  getPublicReleaseMode,
  hasSessionSigningSecret,
  getSessionSigningConfigStatus,
  signHmacHex,
  verifyHmacHex,
  isOwnerAuthenticatedReq,
  getAuthenticatedCustomerEmail,
  getReleaseStatus,
  claimFirstRunSecret,
  verifySecretInput,
  issueOwnerBearerToken,
  verifyOwnerBearerToken,
  issueCustomerSessionToken,
  verifyCustomerSessionToken,
  extractBearerFromReq,
  revokeBearerFromReq,
  signReleaseManifestPayload
};
