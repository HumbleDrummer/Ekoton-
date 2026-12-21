// Shared HTTP security middleware core used by both server.js (production) and vite.config.ts (dev).
// Single source of truth for security headers, rate limiting, SSRF validation, body caps, and HTML sanitization.

const dns = require('dns').promises;
const http = require('http');
const https = require('https');

const MAX_JSON_BYTES = 256 * 1024; // 256 KB hard cap on API JSON bodies
const AUTH_WINDOW_MS = 5 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 8;
const API_WINDOW_MS = 60 * 1000;
const API_MAX_ATTEMPTS = 20;
const ALLOWED_PROXY_PORTS = new Set(['', '80', '443']);

const DEFAULT_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https: wss: blob:; worker-src 'self' blob:; media-src 'self' blob: mediastream:; object-src 'none'; base-uri 'self'; form-action 'self';";

function applySecurityHeaders(res, { isHtml = false } = {}) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  if (isHtml) {
    res.setHeader('Content-Security-Policy', DEFAULT_CSP);
  }
}

function canonicalizeIp(rawIp) {
  let ip = String(rawIp || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!ip) return 'unknown';
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(mapped)) {
      return mapped;
    }
  }
  return ip;
}

function parseTrustedProxyIps() {
  const raw = process.env.TRUSTED_PROXY_IPS || '';
  return new Set(
    raw
      .split(',')
      .map((s) => canonicalizeIp(s))
      .filter((s) => s && s !== 'unknown')
  );
}

function isTrustedProxyIp(rawIp) {
  const allowlist = parseTrustedProxyIps();
  if (allowlist.size === 0) return false;
  return allowlist.has(canonicalizeIp(rawIp));
}

function getClientIp(req) {
  const remoteIp = canonicalizeIp(req?.socket?.remoteAddress || 'unknown');
  if (process.env.TRUST_PROXY === 'true' && isTrustedProxyIp(remoteIp)) {
    const fwd = req?.headers?.['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) {
      const hops = fwd
        .split(',')
        .map((h) => canonicalizeIp(h))
        .filter((h) => h && h !== 'unknown');
      if (hops.length > 0) {
        return hops[0];
      }
    }
  }
  return remoteIp;
}

function isLoopbackIp(rawIp) {
  const ip = canonicalizeIp(rawIp);
  return ip === '127.0.0.1' || ip === '::1';
}

function isTrustedLocalRequest(req) {
  return isLoopbackIp(req?.socket?.remoteAddress || '');
}

function parseAllowedHosts(raw) {
  const defaults = ['localhost', '127.0.0.1'];
  if (!raw || typeof raw !== 'string') return defaults;
  const parsed = raw
    .split(',')
    .map((h) => h.trim())
    .filter((h) => h && h !== '*' && h.toLowerCase() !== 'true' && !h.startsWith('*.'));
  return parsed.length > 0 ? parsed : defaults;
}

function createAuthRateLimiter({ windowMs = AUTH_WINDOW_MS, maxAttempts = AUTH_MAX_ATTEMPTS } = {}) {
  const attemptsByIp = new Map();

  return function checkAuthRateLimit(req) {
    const ip = getClientIp(req);
    const now = Date.now();
    const entry = attemptsByIp.get(ip);
    if (!entry || now > entry.resetAt) {
      attemptsByIp.set(ip, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }
    if (entry.count >= maxAttempts) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
    }
    entry.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  };
}

const checkAuthRateLimit = createAuthRateLimiter();
const checkApiRateLimit = createAuthRateLimiter({ windowMs: API_WINDOW_MS, maxAttempts: API_MAX_ATTEMPTS });

function isBlockedPrivateHost(rawHost) {
  let h = String(rawHost || '').toLowerCase().trim().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h.endsWith('.')) h = h.slice(0, -1);
  if (!h) return true;

  // Strip IPv6 zone ID if present (e.g. fe80::1%eth0)
  const zoneIdx = h.indexOf('%');
  if (zoneIdx !== -1) h = h.slice(0, zoneIdx);

  if (h.startsWith('::ffff:')) {
    const mapped = h.slice(7);
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(mapped)) {
      h = mapped;
    } else {
      // Hex IPv4-mapped IPv6 (e.g. ::ffff:7f00:1) — decode strictly or fail closed
      const hexParts = mapped.split(':');
      if (hexParts.length === 2 && /^[0-9a-f]{1,4}$/.test(hexParts[0]) && /^[0-9a-f]{1,4}$/.test(hexParts[1])) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        h = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      } else {
        return true;
      }
    }
  }

  // Block non-canonical IPv4 literals (hex, octal, integer, shortened like 127.1 or 0x7f000001)
  if (/^0x[0-9a-f]+$/.test(h) || /^\d+$/.test(h)) {
    return true;
  }
  const numericDotParts = h.split('.');
  if (numericDotParts.length >= 2 && numericDotParts.length <= 4 && numericDotParts.every((p) => /^(0x[0-9a-f]+|\d+)$/.test(p))) {
    if (numericDotParts.length !== 4) return true;
    if (numericDotParts.some((p) => p.startsWith('0x') || (p.length > 1 && p.startsWith('0')))) return true;
  }

  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h === 'ip6-localhost' ||
    h === 'ip6-loopback' ||
    h === 'metadata.google.internal' ||
    h.endsWith('.internal') ||
    h.endsWith('.local') ||
    h === '::1' ||
    h === '::' ||
    h === '0:0:0:0:0:0:0:0' ||
    h === '0:0:0:0:0:0:0:1' ||
    /^fc[0-9a-f]{0,2}:/.test(h) ||
    /^fd[0-9a-f]{0,2}:/.test(h) ||
    /^fe[89ab][0-9a-f]?:/.test(h) ||
    /^ff[0-9a-f]{0,2}:/.test(h)
  ) {
    return true;
  }
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    const c = Number(m[3]);
    const d = Number(m[4]);
    if (a > 255 || b > 255 || c > 255 || d > 255) return true;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 192 && b === 168) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;
  }
  return false;
}

async function resolveAndValidateExternalHost(hostname, lookupFn = (host) => dns.lookup(host, { all: true })) {
  if (isBlockedPrivateHost(hostname)) {
    return { blocked: true, reason: 'blocked_host', records: [] };
  }
  try {
    const records = await lookupFn(hostname);
    if (!Array.isArray(records) || records.length === 0) {
      return { blocked: true, reason: 'dns_empty', records: [] };
    }
    if (records.some((rec) => !rec || isBlockedPrivateHost(rec.address))) {
      return { blocked: true, reason: 'blocked_resolved_ip', records: [] };
    }
    return { blocked: false, reason: 'ok', records };
  } catch {
    return { blocked: true, reason: 'dns_error', records: [] };
  }
}

async function isBlockedResolvedHost(hostname) {
  const result = await resolveAndValidateExternalHost(hostname);
  return result.blocked;
}

/**
 * Fetches an external HTTP(S) URL with DNS pinning (single resolution, validated against
 * private/loopback/link-local/multicast ranges) to eliminate TOCTOU DNS rebinding, and
 * rejects redirects so redirect targets cannot bypass validation.
 */
async function safeExternalFetch(targetUrl, { headers = {}, timeoutMs = 8000, maxBytes = 512 * 1024, lookupFn } = {}) {
  const parsed = targetUrl instanceof URL ? targetUrl : new URL(String(targetUrl));
  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    !ALLOWED_PROXY_PORTS.has(parsed.port) ||
    parsed.username ||
    parsed.password
  ) {
    const err = new Error('Dozwolone są wyłącznie standardowe adresy http/https bez poświadczeń.');
    err.code = 'SSRF_INVALID_URL';
    err.statusCode = 400;
    throw err;
  }

  const check = await resolveAndValidateExternalHost(parsed.hostname, lookupFn);
  if (check.blocked) {
    const err = new Error('Dostęp do sieci wewnętrznych i localhost jest zablokowany');
    err.code = 'SSRF_BLOCKED';
    err.statusCode = 403;
    throw err;
  }

  const pinned = check.records[0];
  const transport = parsed.protocol === 'https:' ? https : http;
  const safePath = `${parsed.pathname}${parsed.search}`;

  return await new Promise((resolve, reject) => {
    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: safePath,
        method: 'GET',
        headers: {
          ...headers,
          Host: parsed.host
        },
        lookup: (_host, opts, cb) => {
          if (opts && opts.all) {
            cb(null, [{ address: pinned.address, family: pinned.family || 4 }]);
          } else {
            cb(null, pinned.address, pinned.family || 4);
          }
        },
        servername: parsed.protocol === 'https:' ? parsed.hostname : undefined,
        timeout: timeoutMs
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400) {
          res.resume();
          const err = new Error('Przekierowania HTTP są zablokowane ze względów bezpieczeństwa.');
          err.code = 'SSRF_REDIRECT_BLOCKED';
          err.statusCode = 403;
          reject(err);
          return;
        }
        const chunks = [];
        let total = 0;
        res.on('data', (chunk) => {
          if (total >= maxBytes) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          const remaining = maxBytes - total;
          chunks.push(buf.length > remaining ? buf.subarray(0, remaining) : buf);
          total += Math.min(buf.length, remaining);
          if (total >= maxBytes) {
            res.destroy();
          }
        });
        const finish = () => {
          resolve({
            status,
            contentType: String(res.headers['content-type'] || 'text/html'),
            text: Buffer.concat(chunks).toString('utf8'),
            pinnedIp: pinned.address,
            url: `${parsed.protocol}//${parsed.host}${safePath}`
          });
        };
        res.on('end', finish);
        res.on('close', finish);
        res.on('error', reject);
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Przekroczono limit czasu połączenia.'));
    });
    req.on('error', reject);
    req.end();
  });
}

function stripBlockedHtmlBlocks(html) {
  const input = String(html || '');
  const lower = input.toLowerCase();
  const blockedTags = ['script', 'style', 'noscript', 'svg'];
  let out = '';
  let i = 0;

  while (i < input.length) {
    const lt = input.indexOf('<', i);
    if (lt === -1) {
      out += input.slice(i);
      break;
    }
    out += input.slice(i, lt);

    let matchedTag = null;
    for (const tag of blockedTags) {
      if (lower.startsWith(`<${tag}`, lt)) {
        const nextCh = lower[lt + 1 + tag.length];
        if (!nextCh || nextCh === '>' || /\s/.test(nextCh)) {
          matchedTag = tag;
          break;
        }
      }
    }

    if (matchedTag) {
      const closeIdx = lower.indexOf(`</${matchedTag}`, lt + 1);
      if (closeIdx === -1) break;
      const closeEnd = lower.indexOf('>', closeIdx);
      if (closeEnd === -1) break;
      out += ' ';
      i = closeEnd + 1;
    } else {
      const gt = input.indexOf('>', lt + 1);
      if (gt === -1) break;
      out += ' ';
      i = gt + 1;
    }
  }

  return out;
}

function extractHtmlTitleLinear(rawHtml, fallbackTitle) {
  const lower = rawHtml.toLowerCase();
  const start = lower.indexOf('<title');
  if (start === -1) return fallbackTitle;
  const openEnd = rawHtml.indexOf('>', start);
  if (openEnd === -1) return fallbackTitle;
  const closeStart = lower.indexOf('</title>', openEnd + 1);
  if (closeStart === -1) return fallbackTitle;
  const candidate = rawHtml.slice(openEnd + 1, closeStart).replace(/\s+/g, ' ').trim();
  return candidate || fallbackTitle;
}

function readJsonBody(req, maxBytes = MAX_JSON_BYTES) {
  return new Promise((resolve) => {
    let size = 0;
    let overflow = false;
    const chunks = [];
    req.on('data', (chunk) => {
      if (overflow) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      if (size > maxBytes) {
        overflow = true;
        chunks.length = 0;
        resolve({ __tooLarge: true });
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (overflow) return;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw || '{}'));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

module.exports = {
  MAX_JSON_BYTES,
  AUTH_WINDOW_MS,
  AUTH_MAX_ATTEMPTS,
  API_WINDOW_MS,
  API_MAX_ATTEMPTS,
  ALLOWED_PROXY_PORTS,
  applySecurityHeaders,
  canonicalizeIp,
  parseTrustedProxyIps,
  isTrustedProxyIp,
  getClientIp,
  isLoopbackIp,
  isTrustedLocalRequest,
  parseAllowedHosts,
  createAuthRateLimiter,
  checkAuthRateLimit,
  checkApiRateLimit,
  isBlockedPrivateHost,
  resolveAndValidateExternalHost,
  isBlockedResolvedHost,
  safeExternalFetch,
  stripBlockedHtmlBlocks,
  extractHtmlTitleLinear,
  readJsonBody,
  sendJson
};
