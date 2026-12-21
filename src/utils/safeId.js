// Safe cross-context ID & UUID generator (works on HTTPS, localhost, plain HTTP LAN, and Node.js).
// Never calls crypto.randomUUID() unguarded (unavailable outside secure contexts in browsers).

let fallbackCounter = 0;

/**
 * Generates an array of random bytes using Web Crypto CSPRNG when available.
 * @param {number} length
 * @returns {Uint8Array | null}
 */
function getCryptoBytes(length) {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    return null;
  }
  const bytes = new Uint8Array(length);
  cryptoApi.getRandomValues(bytes);
  return bytes;
}

/**
 * Converts bytes to a lowercase hex string.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Generates an RFC 4122 v4 UUID safely across secure and plain-HTTP origins.
 * @returns {string}
 */
export function generateSafeUuid() {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    try {
      return cryptoApi.randomUUID();
    } catch {
      // Fall through to getRandomValues on restricted contexts
    }
  }

  const bytes = getCryptoBytes(16);
  if (bytes) {
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC 4122
    const h = bytesToHex(bytes);
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
  }

  fallbackCounter += 1;
  const ts = Date.now().toString(16).padStart(12, '0').slice(-12);
  const cnt = fallbackCounter.toString(16).padStart(4, '0').slice(-4);
  const perf = (typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? Math.floor(performance.now() * 1000)
    : 0
  ).toString(16).padStart(12, '0').slice(-12);
  return `${ts.slice(0, 8)}-${ts.slice(8, 12)}-4${cnt.slice(1)}-8${cnt.slice(1)}-${perf}`;
}

/**
 * Generates a prefixed identifier safe for both secure contexts and plain HTTP LAN.
 * @param {string} prefix
 * @param {number} [byteLength=6]
 * @returns {string}
 */
export function generateSafeId(prefix, byteLength = 6) {
  const safePrefix = String(prefix || 'id');
  const bytes = getCryptoBytes(Math.max(4, byteLength));
  if (bytes) {
    return `${safePrefix}_${Date.now()}_${bytesToHex(bytes)}`;
  }
  fallbackCounter += 1;
  const perf = typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? Math.floor(performance.now() * 1000).toString(36)
    : '0';
  return `${safePrefix}_${Date.now()}_${fallbackCounter.toString(36)}_${perf}`;
}
