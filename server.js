require('./envLoader.cjs').loadLocalEnvFiles();
const http = require('http');
const fs = require('fs');
const path = require('path');
const {
  getPublicReleaseMode,
  isOwnerAuthenticatedReq,
  getAuthenticatedCustomerEmail,
  getReleaseStatus,
  claimFirstRunSecret,
  verifySecretInput,
  issueOwnerBearerToken,
  issueCustomerSessionToken,
  revokeBearerFromReq,
  signReleaseManifestPayload
} = require('./releaseAuthCore.cjs');
const { handleCommerceRequest } = require('./commerceRouter.cjs');
const {
  ALLOWED_PROXY_PORTS,
  applySecurityHeaders,
  checkAuthRateLimit,
  checkApiRateLimit,
  isTrustedLocalRequest,
  safeExternalFetch,
  stripBlockedHtmlBlocks,
  extractHtmlTitleLinear,
  readJsonBody,
  sendJson
} = require('./securityMiddlewareCore.cjs');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const DIST_DIR = process.env.STATIC_DIST_DIR
  ? path.resolve(process.env.STATIC_DIST_DIR)
  : path.join(__dirname, 'dist');
const ROOT_DIR = DIST_DIR;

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
    const rawUrl = String(req.url || '/');
    const rawPathPart = rawUrl.split('?')[0].split('#')[0];
    let rawDecodedPath;
    try {
      rawDecodedPath = decodeURIComponent(rawPathPart);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Bad Request');
      return;
    }
    if (rawDecodedPath.includes('\0')) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Bad Request');
      return;
    }
    if (rawDecodedPath.split('/').filter(Boolean).some((seg) => seg === '..' || seg.includes('\\') || (seg.startsWith('.') && seg !== '.well-known'))) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Forbidden');
      return;
    }

    const parsedUrl = new URL(rawUrl, 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(parsedUrl.pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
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
        const claimed = claimFirstRunSecret(data.secret, {
          isLocalRequest: isTrustedLocalRequest(req)
        });
        if (!claimed.ok) {
          sendJson(res, claimed.statusCode || 403, { success: false, error: claimed.reason });
          return;
        }
        const session = issueOwnerBearerToken('scrypt_claim');
        if (!session.ok) {
          sendJson(res, session.statusCode || 503, { success: false, error: session.error });
          return;
        }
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
        if (!session.ok) {
          sendJson(res, session.statusCode || 503, { success: false, error: session.error });
          return;
        }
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
        if (!signed.ok) {
          sendJson(res, signed.statusCode || 503, { success: false, error: signed.error });
          return;
        }
        sendJson(res, 200, { success: true, ...signed });
      });
      return;
    }

    if (pathname === '/api/gemini/chat' && req.method === 'POST') {
      const rl = checkApiRateLimit(req);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { success: false, error: 'Zbyt wiele zapytań AI. Spróbuj ponownie za chwilę.' });
        return;
      }
      readJsonBody(req).then(async (data) => {
        try {
          if (data?.__tooLarge) {
            sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const requireAuth = getPublicReleaseMode() || process.env.REQUIRE_AUTH_FOR_AI !== 'false';
          const authBlocked = requireAuth && !isOwnerAuthenticatedReq(req);
          if (authBlocked) {
            sendJson(res, 403, {
              success: false,
              fallback: true,
              error: 'Endpoint AI wymaga autoryzacji właściciela.'
            });
            return;
          }
          const { message, systemInstruction, history } = data || {};
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey) {
            sendJson(res, 503, {
              success: false,
              fallback: true,
              error: 'GEMINI_API_KEY not configured'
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
          sendJson(res, 200, { success: true, text: response.text });
        } catch (err) {
          sendJson(res, 502, { success: false, fallback: true, error: err.message });
        }
      });
      return;
    }

    // Endpoint dedykowany dla wyspecjalizowanych subagentów (Scout, Synthesizer, Choreographer, Sentinel)
    if (pathname === '/api/gemini/agent' && req.method === 'POST') {
      const rl = checkApiRateLimit(req);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { success: false, error: 'Zbyt wiele zapytań agenta AI. Spróbuj ponownie za chwilę.' });
        return;
      }
      readJsonBody(req).then(async (data) => {
        try {
          if (data?.__tooLarge) {
            sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const { agentRole, taskPrompt, contextData } = data || {};
          const requireAuth = getPublicReleaseMode() || process.env.REQUIRE_AUTH_FOR_AI !== 'false';
          const authBlocked = requireAuth && !isOwnerAuthenticatedReq(req);
          if (authBlocked) {
            sendJson(res, 403, {
              success: false,
              fallback: true,
              agentRole,
              error: 'Endpoint agenta AI wymaga autoryzacji właściciela.'
            });
            return;
          }
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey) {
            sendJson(res, 503, {
              success: false,
              fallback: true,
              agentRole,
              error: 'GEMINI_API_KEY not configured'
            });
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
          sendJson(res, 200, { success: true, agentRole, output: response.text });
        } catch (err) {
          sendJson(res, 502, { success: false, fallback: true, error: err.message });
        }
      });
      return;
    }

    // Bezpieczne proxy przeglądarki (Ekotone Web Browser Fetch — wyłączone w publicznym trybie demo)
    if (pathname === '/api/browser/fetch' && req.method === 'POST') {
      const rl = checkApiRateLimit(req);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { success: false, error: 'Zbyt wiele żądań proxy. Spróbuj ponownie za chwilę.' });
        return;
      }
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

          const fetchRes = await safeExternalFetch(targetUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; EkotoneWebScout/2.0)',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            },
            timeoutMs: 8000,
            maxBytes: 512 * 1024
          });

          const rawHtml = fetchRes.text;

          // Ekstrakcja tytułu i oczyszczonego tekstu w czasie liniowym O(n) bez podatności ReDoS
          const title = extractHtmlTitleLinear(rawHtml, targetUrl.hostname);
          const sanitizedText = stripBlockedHtmlBlocks(rawHtml)
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 15000); // do 15k znaków najważniejszej treści

          sendJson(res, 200, {
            success: true,
            url: fetchRes.url,
            title,
            status: fetchRes.status,
            contentType: fetchRes.contentType,
            textContent: sanitizedText
          });
        } catch (err) {
          if (err?.statusCode === 400 || err?.statusCode === 403) {
            sendJson(res, err.statusCode, { success: false, error: err.message });
            return;
          }
          sendJson(res, 502, { success: false, error: `Błąd pobierania strony: ${err.message}` });
        }
      });
      return;
    }

    // Analiza i ekstrakcja wiedzy z pobranej strony dla Ekotone (AI Knowledge Extraction)
    if (pathname === '/api/browser/extract' && req.method === 'POST') {
      const rl = checkApiRateLimit(req);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { success: false, error: 'Zbyt wiele zapytań ekstrakcji AI. Spróbuj ponownie za chwilę.' });
        return;
      }
      readJsonBody(req).then(async (data) => {
        try {
          if (data?.__tooLarge) {
            sendJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const requireAuth = getPublicReleaseMode() || process.env.REQUIRE_AUTH_FOR_AI !== 'false';
          const authBlocked = requireAuth && !isOwnerAuthenticatedReq(req);
          if (authBlocked) {
            sendJson(res, 403, {
              success: false,
              fallback: true,
              error: 'Endpoint ekstrakcji AI wymaga autoryzacji właściciela.'
            });
            return;
          }
          const { url, title, textContent, userQuestion } = data || {};
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey) {
            sendJson(res, 503, {
              success: false,
              fallback: true,
              error: 'GEMINI_API_KEY not configured'
            });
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

          sendJson(res, 200, { success: true, extraction: response.text });
        } catch (err) {
          sendJson(res, 502, { success: false, error: err.message });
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
            sendJson(res, 400, { success: false, error: 'Podaj hasło od 1 do 120 znaków.' });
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

          sendJson(res, 200, {
            success: Boolean(encyclopedia || dictionary),
            query,
            encyclopedia,
            dictionary
          });
        } catch (err) {
          sendJson(res, 200, { success: false, offline: true, error: err.message });
        }
      })();
      return;
    }

    // === SYSTEM ZAMÓWIEŃ, PRZELEWÓW, LICENCJI I POBIERAŃ (/api/commerce/*) ===
    if (
      handleCommerceRequest(req, res, parsedUrl, {
        checkApiRateLimit,
        readJsonBody,
        sendJson,
        isOwnerAuthenticatedReq,
        getAuthenticatedCustomerEmail,
        issueCustomerSessionToken
      })
    ) {
      return;
    }

    if (pathname === '/' || pathname === '/Ekoton-' || pathname === '/Ekoton-/') {
      pathname = '/index.html';
    }

    // Fail-closed: never fall back to __dirname when production build (dist/) is missing
    if (!fs.existsSync(ROOT_DIR) || !fs.existsSync(path.join(ROOT_DIR, 'index.html'))) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Service Unavailable: production build (dist/) missing.');
      return;
    }

    if (pathname.includes('\0')) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const rawSegments = pathname.split('/').filter(Boolean);
    if (rawSegments.some((seg) => seg === '..' || seg.includes('\\') || (seg.startsWith('.') && seg !== '.well-known'))) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    // Prevent directory traversal via strict segment filtering + realpath containment
    let safeSegments = rawSegments.filter((seg) => seg !== '.');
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
