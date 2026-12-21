// Shared HTTP security middleware core used by both server.js (production) and vite.config.ts (dev).
// Single source of truth for security headers, rate limiting, SSRF validation, body caps, and HTML sanitization.

const dns = require('dns').promises;

const MAX_JSON_BYTES = 256 * 1024; // 256 KB hard cap on API JSON bodies
const AUTH_WINDOW_MS = 5 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 8;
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

function getClientIp(req) {
  const fwd = req?.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req?.socket?.remoteAddress || 'unknown';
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

function isBlockedPrivateHost(rawHost) {
  let h = String(rawHost || '').toLowerCase().trim().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h.startsWith('::ffff:')) {
    const mapped = h.slice(7);
    if (mapped.includes('.')) {
      h = mapped;
    } else {
      return true;
    }
  }
  if (
    h === 'localhost' ||
    h === 'ip6-localhost' ||
    h === 'metadata.google.internal' ||
    h.endsWith('.internal') ||
    h.endsWith('.local') ||
    h === '::1' ||
    h === '::' ||
    h.startsWith('fc') ||
    h.startsWith('fd') ||
    h.startsWith('fe80:')
  ) {
    return true;
  }
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b, c, d] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    if (a > 255 || b > 255 || c > 255 || d > 255) return true;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }
  return false;
}

async function isBlockedResolvedHost(hostname) {
  if (isBlockedPrivateHost(hostname)) return true;
  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!Array.isArray(records) || records.length === 0) return true;
    return records.some((rec) => isBlockedPrivateHost(rec.address));
  } catch {
    return true;
  }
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
  ALLOWED_PROXY_PORTS,
  applySecurityHeaders,
  getClientIp,
  createAuthRateLimiter,
  checkAuthRateLimit,
  isBlockedPrivateHost,
  isBlockedResolvedHost,
  stripBlockedHtmlBlocks,
  extractHtmlTitleLinear,
  readJsonBody,
  sendJson
};
