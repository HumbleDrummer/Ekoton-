// Server-side Release Auth, HMAC Session Tokens & Cryptographic Manifest Signing
// Zero secrets hardcoded: uses process.env.ADMIN_UNLOCK_SECRET (or one-time scrypt claim in RAM)
const crypto = require('crypto');

const SESSION_SIGNING_SECRET =
  (process.env.SESSION_SIGNING_SECRET && process.env.SESSION_SIGNING_SECRET.trim()) ||
  crypto.randomBytes(32).toString('hex');

const SERVER_KEY_ID = crypto
  .createHash('sha256')
  .update(SESSION_SIGNING_SECRET)
  .digest('hex')
  .slice(0, 16);

const TOKEN_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours
const revokedTokenIds = new Set();
let claimedSecretRecord = null; // { salt, hashHex } when ADMIN_UNLOCK_SECRET is unset

function getPublicReleaseMode() {
  return process.env.PUBLIC_RELEASE_MODE !== 'false';
}

function getEnvSecret() {
  return (process.env.ADMIN_UNLOCK_SECRET || '').trim();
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

function claimFirstRunSecret(candidate) {
  if (getEnvSecret()) {
    return { ok: false, reason: 'Tajny klucz ADMIN_UNLOCK_SECRET jest już skonfigurowany na serwerze.' };
  }
  if (claimedSecretRecord) {
    return { ok: false, reason: 'Dostęp właściciela został już ustanowiony dla tej instancji serwera.' };
  }
  const secret = String(candidate || '').trim();
  if (secret.length < 6 || secret.length > 128) {
    return { ok: false, reason: 'Hasło właściciela musi mieć od 6 do 128 znaków.' };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(secret, salt, 32).toString('hex');
  claimedSecretRecord = { salt, hashHex };
  return { ok: true };
}

function issueOwnerBearerToken(authMode = 'env_secret') {
  const now = Date.now();
  const payload = {
    sub: 'ekotone_owner',
    role: 'owner',
    mode: authMode,
    keyId: SERVER_KEY_ID,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: now,
    exp: now + TOKEN_TTL_MS
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigHex = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payloadB64).digest('hex');
  return {
    token: `${payloadB64}.${sigHex}`,
    expiresAt: new Date(payload.exp).toISOString(),
    keyId: SERVER_KEY_ID,
    mode: authMode
  };
}

function verifyOwnerBearerToken(token) {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.trim().split('.');
  if (parts.length !== 2) return { valid: false };
  const [payloadB64, sigHex] = parts;
  if (!payloadB64 || !sigHex) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payloadB64)
    .digest('hex');

  const sigBuf = Buffer.from(sigHex, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false };
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload || payload.role !== 'owner' || !payload.jti) return { valid: false };
    if (revokedTokenIds.has(payload.jti)) return { valid: false };
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) return { valid: false };
    return { valid: true, payload };
  } catch {
    return { valid: false };
  }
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

function revokeBearerFromReq(req) {
  const token = extractBearerFromReq(req);
  const check = verifyOwnerBearerToken(token);
  if (check.valid && check.payload?.jti) {
    revokedTokenIds.add(check.payload.jti);
    return true;
  }
  return false;
}

function signReleaseManifestPayload(manifestObj) {
  const canonicalJson = JSON.stringify({
    edition: String(manifestObj?.edition || 'Ekotone 3D — Public GitHub Edition'),
    publicLockActive: Boolean(manifestObj?.publicLockActive),
    lockedCount: Number(manifestObj?.lockedCount || 0),
    creaturesCount: Number(manifestObj?.creaturesCount || 1),
    auditScore: String(manifestObj?.auditScore || '0/0'),
    clientSha256: String(manifestObj?.clientSha256 || ''),
    clientEcdsaSig: String(manifestObj?.clientEcdsaSig || '').slice(0, 128),
    keyId: SERVER_KEY_ID
  });

  const serverDigest = crypto.createHash('sha256').update(canonicalJson, 'utf8').digest('hex');
  const serverHmacSignature = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`${canonicalJson}|${serverDigest}`)
    .digest('hex');

  return {
    canonicalJson,
    serverDigest,
    serverHmacSignature,
    keyId: SERVER_KEY_ID,
    algorithm: 'HMAC-SHA256 + SHA-256',
    signedAt: new Date().toISOString()
  };
}

function getReleaseStatus(req) {
  const hasEnvSecret = Boolean(getEnvSecret());
  const needsFirstRunClaim = !hasEnvSecret && !claimedSecretRecord;
  const authCheck = verifyOwnerBearerToken(extractBearerFromReq(req));
  return {
    publicReleaseMode: getPublicReleaseMode(),
    hasEnvSecret,
    needsFirstRunClaim,
    ownerAuthenticated: authCheck.valid,
    ownerAuthMode: authCheck.valid ? authCheck.payload.mode : null,
    serverKeyId: SERVER_KEY_ID,
    signatureAlgorithm: 'HMAC-SHA256 + SHA-256'
  };
}

module.exports = {
  getPublicReleaseMode,
  isOwnerAuthenticatedReq,
  getReleaseStatus,
  claimFirstRunSecret,
  verifySecretInput,
  issueOwnerBearerToken,
  verifyOwnerBearerToken,
  revokeBearerFromReq,
  signReleaseManifestPayload
};
