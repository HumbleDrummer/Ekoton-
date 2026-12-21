const http = require('http');
const fs = require('fs');
const path = require('path');
const dns = require('dns').promises;
const {
  getPublicReleaseMode,
  isOwnerAuthenticatedReq,
  getReleaseStatus,
  claimFirstRunSecret,
  verifySecretInput,
  issueOwnerBearerToken,
  revokeBearerFromReq,
  signReleaseManifestPayload
} = require('./releaseAuthCore.cjs');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const DIST_DIR = path.join(__dirname, 'dist');
const ROOT_DIR = fs.existsSync(DIST_DIR) ? DIST_DIR : __dirname;

const MAX_JSON_BYTES = 256 * 1024; // 256 KB hard cap on API JSON bodies
const AUTH_WINDOW_MS = 5 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 8;
const authAttemptsByIp = new Map();

function applySecurityHeaders(res, { isHtml = false } = {}) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  if (isHtml) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https: wss: blob:; worker-src 'self' blob:; media-src 'self' blob: mediastream:; object-src 'none'; base-uri 'self'; form-action 'self';"
    );
  }
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkAuthRateLimit(req) {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = authAttemptsByIp.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttemptsByIp.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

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

const ALLOWED_PROXY_PORTS = new Set(['', '80', '443']);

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
      if (closeIdx === -1) {
        break;
      }
      const closeEnd = lower.indexOf('>', closeIdx);
      if (closeEnd === -1) {
        break;
      }
      out += ' ';
      i = closeEnd + 1;
    } else {
      const gt = input.indexOf('>', lt + 1);
      if (gt === -1) {
        break;
      }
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
      size += chunk.length;
      if (size > maxBytes) {
        overflow = true;
        chunks.length = 0;
        resolve({ __tooLarge: true });
        return;
      }
      chunks.push(chunk);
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
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  applySecurityHeaders(res);
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(parsedUrl.pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    if (pathname === '/healthz' || pathname === '/_ah/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('OK');
      return;
    }

    if (pathname === '/api/release/status' && req.method === 'GET') {
      sendJson(res, 200, { success: true, ...getReleaseStatus(req) });
      return;
    }

    if (pathname === '/api/release/claim' && req.method === 'POST') {
      const rl = checkAuthRateLimit(req);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { success: false, error: 'Zbyt wiele prób. Spróbuj ponownie za chwilę.' });
        return;
      }
      readJsonBody(req, 8 * 1024).then((data) => {
        if (data?.__tooLarge) {
          sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
          return;
        }
        const claimed = claimFirstRunSecret(data.secret);
        if (!claimed.ok) {
          sendJson(res, 400, { success: false, error: claimed.reason });
          return;
        }
        const session = issueOwnerBearerToken('scrypt_claim');
        sendJson(res, 200, { success: true, ...session, ...getReleaseStatus(req), ownerAuthenticated: true });
      });
      return;
    }

    if (pathname === '/api/release/unlock' && req.method === 'POST') {
      const rl = checkAuthRateLimit(req);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { success: false, error: 'Zbyt wiele prób. Spróbuj ponownie za chwilę.' });
        return;
      }
      readJsonBody(req, 8 * 1024).then((data) => {
        if (data?.__tooLarge) {
          sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
          return;
        }
        const verified = verifySecretInput(data.secret);
        if (!verified.ok) {
          sendJson(res, 403, { success: false, error: verified.reason });
          return;
        }
        const session = issueOwnerBearerToken(verified.mode);
        sendJson(res, 200, { success: true, ...session, ...getReleaseStatus(req), ownerAuthenticated: true });
      });
      return;
    }

    if (pathname === '/api/release/lock' && req.method === 'POST') {
      revokeBearerFromReq(req);
      sendJson(res, 200, { success: true, ownerAuthenticated: false });
      return;
    }

    if (pathname === '/api/release/sign-manifest' && req.method === 'POST') {
      if (!isOwnerAuthenticatedReq(req)) {
        sendJson(res, 401, { success: false, error: 'Wymagana autoryzacja właściciela (Bearer token).' });
        return;
      }
      readJsonBody(req, 64 * 1024).then((data) => {
        if (data?.__tooLarge) {
          sendJson(res, 413, { success: false, error: 'Manifest jest zbyt duży.' });
          return;
        }
        const signed = signReleaseManifestPayload(data);
        sendJson(res, 200, { success: true, ...signed });
      });
      return;
    }

    if (pathname === '/api/gemini/chat' && req.method === 'POST') {
      readJsonBody(req).then(async (data) => {
        try {
          if (data?.__tooLarge) {
            sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const { message, systemInstruction, history } = data || {};
          const apiKey = process.env.GEMINI_API_KEY;
          const publicBlocked = getPublicReleaseMode() && !isOwnerAuthenticatedReq(req);
          if (publicBlocked || !apiKey) {
            sendJson(res, 200, {
              success: false,
              fallback: true,
              error: publicBlocked
                ? 'Public Demo Edition: endpoint AI zablokowany'
                : 'GEMINI_API_KEY not configured'
            });
            return;
          }
          const { GoogleGenAI } = require('@google/genai');
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
          });
          const formattedContents = Array.isArray(history) && history.length > 0
            ? [
                ...history
                  .filter(m => m && typeof m.text === 'string' && m.text.trim())
                  .slice(-14)
                  .map(m => ({
                    role: m.role === 'model' || m.role === 'entity' ? 'model' : 'user',
                    parts: [{ text: m.text.trim() }]
                  })),
                { role: 'user', parts: [{ text: String(message || '') }] }
              ]
            : message;
          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: formattedContents,
            config: {
              systemInstruction: systemInstruction || 'Jesteś Ekotone – żywym bytem biomechanicznym w kosmicznym universum 3D.'
            }
          });
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, text: response.text }));
        } catch (err) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, fallback: true, error: err.message }));
        }
      });
      return;
    }

    // Endpoint dedykowany dla wyspecjalizowanych subagentów (Scout, Synthesizer, Choreographer, Sentinel)
    if (pathname === '/api/gemini/agent' && req.method === 'POST') {
      readJsonBody(req).then(async (data) => {
        try {
          if (data?.__tooLarge) {
            sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const { agentRole, taskPrompt, contextData } = data || {};
          const apiKey = process.env.GEMINI_API_KEY;
          const publicBlocked = getPublicReleaseMode() && !isOwnerAuthenticatedReq(req);
          if (publicBlocked || !apiKey) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: false,
              fallback: true,
              agentRole,
              output: publicBlocked
                ? 'Public Demo Edition: endpoint agenta AI jest zablokowany.'
                : `[Lokalny agent ${agentRole || 'scout'}]: Wykonano autonomicznie zadanie dla: ${taskPrompt || 'bez nazwy'}.`
            }));
            return;
          }
          const { GoogleGenAI } = require('@google/genai');
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
          });

          const agentInstructions = {
            web_scout: 'Jesteś Scout Agentem Ekotone. Przeszukujesz strony, wyodrębniasz surowe fakty, źródła i dane statystyczne. Odpowiadaj zwięźle, w punktach, po polsku.',
            synthesizer: 'Jesteś Synthesizer Agentem Ekotone. Integrujesz wiedzę z przeglądarki i witalności, tworząc zwięzłe konkluzje i narrację dla Ekotone.',
            choreographer: 'Jesteś Choreographer Agentem Ekotone. Przekładasz dane na sekwencję akrobacji 3D, gesty, barwy futra Marschnera i światła AR.',
            sentinel: 'Jesteś Sentinel Agentem Ekotone. Czuwasz nad Enklawą Właściciela, podpisem cyfrowym i integralnością operacji.'
          };

          const sys = agentInstructions[agentRole] || agentInstructions.web_scout;
          const fullPrompt = `${taskPrompt}\n\nKontekst wejściowy:\n${typeof contextData === 'string' ? contextData : JSON.stringify(contextData || {})}`;

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: fullPrompt,
            config: { systemInstruction: sys }
          });
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, agentRole, output: response.text }));
        } catch (err) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, fallback: true, error: err.message }));
        }
      });
      return;
    }

    // Bezpieczne proxy przeglądarki (Ekotone Web Browser Fetch — wyłączone w publicznym trybie demo)
    if (pathname === '/api/browser/fetch' && req.method === 'POST') {
      readJsonBody(req, 16 * 1024).then(async (data) => {
        try {
          if (getPublicReleaseMode() && !isOwnerAuthenticatedReq(req)) {
            sendJson(res, 403, { success: false, error: 'Public Demo Edition: proxy przeglądarki jest zablokowane.' });
            return;
          }
          if (data?.__tooLarge) {
            sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const { url } = data || {};
          if (!url || typeof url !== 'string') {
            sendJson(res, 400, { success: false, error: 'Brak wymaganego adresu URL' });
            return;
          }

          let targetUrl;
          try {
            targetUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
          } catch {
            sendJson(res, 400, { success: false, error: 'Nieprawidłowy format adresu URL' });
            return;
          }

          if (
            (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') ||
            !ALLOWED_PROXY_PORTS.has(targetUrl.port) ||
            targetUrl.username ||
            targetUrl.password
          ) {
            sendJson(res, 400, { success: false, error: 'Dozwolone są wyłącznie standardowe adresy http/https bez poświadczeń.' });
            return;
          }

          // Bezpieczeństwo: blokada localhost, metadanych chmury, adresów prywatnych oraz DNS rebinding (SSRF guard)
          if (await isBlockedResolvedHost(targetUrl.hostname)) {
            sendJson(res, 403, { success: false, error: 'Dostęp do sieci wewnętrznych i localhost jest zablokowany' });
            return;
          }

          const fetchModule = globalThis.fetch ? globalThis.fetch : null;
          if (!fetchModule) {
            sendJson(res, 500, { success: false, error: 'Runtime fetch jest niedostępny' });
            return;
          }

          const safeFetchUrl = new URL(`${targetUrl.pathname}${targetUrl.search}`, `${targetUrl.protocol}//${targetUrl.host}`);
          const webRes = await fetchModule(safeFetchUrl.href, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; EkotoneWebScout/2.0)',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            },
            redirect: 'manual',
            signal: AbortSignal.timeout(8000)
          });

          if (webRes.status >= 300 && webRes.status < 400) {
            sendJson(res, 403, { success: false, error: 'Przekierowania HTTP są zablokowane ze względów bezpieczeństwa.' });
            return;
          }

          const rawHtml = (await webRes.text()).slice(0, 512 * 1024);

          // Ekstrakcja tytułu i oczyszczonego tekstu w czasie liniowym O(n) bez podatności ReDoS
          const title = extractHtmlTitleLinear(rawHtml, targetUrl.hostname);
          const sanitizedText = stripBlockedHtmlBlocks(rawHtml)
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 15000); // do 15k znaków najważniejszej treści

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            url: safeFetchUrl.href,
            title,
            status: webRes.status,
            contentType: webRes.headers.get('content-type') || 'text/html',
            textContent: sanitizedText,
            rawHtmlSnippet: rawHtml.slice(0, 5000)
          }));
        } catch (err) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: `Błąd pobierania strony: ${err.message}` }));
        }
      });
      return;
    }

    // Analiza i ekstrakcja wiedzy z pobranej strony dla Ekotone (AI Knowledge Extraction)
    if (pathname === '/api/browser/extract' && req.method === 'POST') {
      readJsonBody(req).then(async (data) => {
        try {
          if (data?.__tooLarge) {
            sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const { url, title, textContent, userQuestion } = data || {};
          const apiKey = process.env.GEMINI_API_KEY;
          const publicBlocked = getPublicReleaseMode() && !isOwnerAuthenticatedReq(req);
          if (publicBlocked || !apiKey) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: false,
              fallback: true,
              summary: `[Tryb publiczny]: Strona ${title || url} została odczytana w trybie demo.`,
              facts: [publicBlocked ? 'Endpoint ekstrakcji AI wyłączony w edycji publicznej' : 'Brak klucza API w konfiguracji serwera']
            }));
            return;
          }
          const { GoogleGenAI } = require('@google/genai');
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
          });

          const prompt = `Przeanalizuj treść witryny "${title}" (${url}).
Pytanie lub cel użytkownika: ${userQuestion || 'Wyciągnij 3 najważniejsze fakty i zwięzłe podsumowanie dla Ekotone.'}

Treść strony:
${(textContent || '').slice(0, 8000)}

Odpowiedz zwięźle w języku polskim. Wypisz najpierw 1-2 zdaniowe podsumowanie, a następnie 3 kluczowe punkty w formacie punktorów.`;

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              systemInstruction: 'Jesteś wewnętrznym analitykiem przeglądarki Ekotone. Wyciągasz najcenniejsze informacje z sieci.'
            }
          });

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, extraction: response.text }));
        } catch (err) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: err.message }));
        }
      });
      return;
    }

    // Hybrydowe proxy encyklopedyczno-słownikowe: Wikipedia PL + Wikisłownik PL
    if (pathname === '/api/knowledge/pl' && (req.method === 'GET' || req.method === 'POST')) {
      (async () => {
        try {
          let query = (parsedUrl.searchParams.get('q') || '').trim();
          if (req.method === 'POST') {
            const json = await readJsonBody(req, 16 * 1024);
            if (json?.__tooLarge) {
              sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
              return;
            }
            if (json?.query) query = String(json.query).trim();
          }

          if (!query || query.length > 120) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Podaj hasło od 1 do 120 znaków.' }));
            return;
          }

          const headers = {
            'User-Agent': 'EkotoneKnowledgeHarvester/1.0 (contact: znakhumbledrummer@gmail.com)',
            'Accept': 'application/json'
          };

          let encyclopedia = null;
          let dictionary = null;

          const tryWikiSummary = async (title) => {
            const url = `https://pl.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;
            const r = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
            if (!r.ok) return null;
            const d = await r.json();
            if (!d || !d.extract || d.type === 'disambiguation') return null;
            return {
              title: d.title || title,
              summary: d.extract,
              description: d.description || 'Hasło encyklopedyczne',
              url: d.content_urls && d.content_urls.desktop ? d.content_urls.desktop.page : null,
              source: 'wikipedia_pl'
            };
          };

          encyclopedia = await tryWikiSummary(query).catch(() => null);
          if (!encyclopedia) {
            try {
              const searchUrl = `https://pl.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=3&namespace=0&format=json`;
              const sr = await fetch(searchUrl, { headers, signal: AbortSignal.timeout(4500) });
              if (sr.ok) {
                const sdata = await sr.json();
                const candidates = Array.isArray(sdata && sdata[1]) ? sdata[1] : [];
                for (const cand of candidates) {
                  encyclopedia = await tryWikiSummary(cand).catch(() => null);
                  if (encyclopedia) break;
                }
              }
            } catch {}
          }

          const firstWord = query.split(/\s+/)[0].toLowerCase();
          if (firstWord && firstWord.length >= 2) {
            try {
              const dictUrl = `https://pl.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(firstWord)}`;
              const dr = await fetch(dictUrl, { headers, signal: AbortSignal.timeout(4500) });
              if (dr.ok) {
                const ddata = await dr.json();
                const plEntries = Array.isArray(ddata && ddata.pl) ? ddata.pl : [];
                const cleanDefs = [];
                let pos = 'hasło';
                for (const block of plEntries.slice(0, 2)) {
                  if (block.partOfSpeech && pos === 'hasło') pos = block.partOfSpeech;
                  const defs = Array.isArray(block.definitions) ? block.definitions : [];
                  for (const def of defs.slice(0, 3)) {
                    const txt = stripBlockedHtmlBlocks(def.definition || '').replace(/\s+/g, ' ').trim();
                    if (txt) cleanDefs.push(txt);
                  }
                }
                if (cleanDefs.length > 0) {
                  dictionary = {
                    term: firstWord,
                    partOfSpeech: pos,
                    definition: cleanDefs.join(' · '),
                    source: 'wiktionary_pl'
                  };
                }
              }
            } catch {}
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: Boolean(encyclopedia || dictionary),
            query,
            encyclopedia,
            dictionary
          }));
        } catch (err) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, offline: true, error: err.message }));
        }
      })();
      return;
    }

    if (pathname === '/' || pathname === '/Ekoton-' || pathname === '/Ekoton-/') {
      pathname = '/index.html';
    }

    // Prevent directory traversal via strict segment filtering + realpath containment
    let safeSegments = pathname.split('/').filter((seg) => seg && seg !== '.' && seg !== '..' && !seg.includes('\\'));
    if (safeSegments[0] === 'Ekoton-') {
      safeSegments.shift();
    }
    let filePath = safeSegments.length === 0 ? path.join(ROOT_DIR, 'index.html') : path.join(ROOT_DIR, ...safeSegments);

    const resolvedRoot = fs.realpathSync(ROOT_DIR);
    const resolvedCandidate = path.resolve(filePath);
    if (resolvedCandidate !== resolvedRoot && !resolvedCandidate.startsWith(resolvedRoot + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    if (fs.existsSync(resolvedCandidate)) {
      const realCandidate = fs.realpathSync(resolvedCandidate);
      if (realCandidate !== resolvedRoot && !realCandidate.startsWith(resolvedRoot + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }
      filePath = realCandidate;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }

    if (!fs.existsSync(filePath)) {
      // Fallback to index.html for SPA navigation
      const fallbackPath = path.join(ROOT_DIR, 'index.html');
      if (fs.existsSync(fallbackPath)) {
        filePath = fallbackPath;
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    if (ext === '.html') {
      applySecurityHeaders(res, { isHtml: true });
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
    });

    const stream = fs.createReadStream(filePath);
    stream.on('error', (err) => {
      console.error('Stream error:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  } catch (err) {
    console.error('Request error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on ${HOST}:${PORT} (serving ${ROOT_DIR})`);
});
