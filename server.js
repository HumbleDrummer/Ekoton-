const http = require('http');
const fs = require('fs');
const path = require('path');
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

function readJsonBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => {
      if (body.length < 1_000_000) body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        resolve({});
      }
    });
  });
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
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    let pathname = decodeURIComponent(parsedUrl.pathname);

    if (pathname === '/healthz' || pathname === '/_ah/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('OK');
      return;
    }

    if (pathname === '/api/release/status' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, ...getReleaseStatus(req) }));
      return;
    }

    if (pathname === '/api/release/claim' && req.method === 'POST') {
      readJsonBody(req).then((data) => {
        const claimed = claimFirstRunSecret(data.secret);
        if (!claimed.ok) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: claimed.reason }));
          return;
        }
        const session = issueOwnerBearerToken('scrypt_claim');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, ...session, ...getReleaseStatus(req), ownerAuthenticated: true }));
      });
      return;
    }

    if (pathname === '/api/release/unlock' && req.method === 'POST') {
      readJsonBody(req).then((data) => {
        const verified = verifySecretInput(data.secret);
        if (!verified.ok) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: verified.reason }));
          return;
        }
        const session = issueOwnerBearerToken(verified.mode);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, ...session, ...getReleaseStatus(req), ownerAuthenticated: true }));
      });
      return;
    }

    if (pathname === '/api/release/lock' && req.method === 'POST') {
      revokeBearerFromReq(req);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, ownerAuthenticated: false }));
      return;
    }

    if (pathname === '/api/release/sign-manifest' && req.method === 'POST') {
      if (!isOwnerAuthenticatedReq(req)) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Wymagana autoryzacja właściciela (Bearer token).' }));
        return;
      }
      readJsonBody(req).then((data) => {
        const signed = signReleaseManifestPayload(data);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, ...signed }));
      });
      return;
    }

    if (pathname === '/api/gemini/chat' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const { message, systemInstruction, history } = JSON.parse(body || '{}');
          const apiKey = process.env.GEMINI_API_KEY;
          const publicBlocked = getPublicReleaseMode() && !isOwnerAuthenticatedReq(req);
          if (publicBlocked || !apiKey) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: false,
              fallback: true,
              error: publicBlocked
                ? 'Public Demo Edition: endpoint AI zablokowany'
                : 'GEMINI_API_KEY not configured'
            }));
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
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const { agentRole, taskPrompt, contextData } = JSON.parse(body || '{}');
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

    // Bezpieczne proxy przeglądarki (Ekotone Web Browser Fetch & CORS bypass)
    if (pathname === '/api/browser/fetch' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const { url } = JSON.parse(body || '{}');
          if (!url || typeof url !== 'string') {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Brak wymaganego adresu URL' }));
            return;
          }

          let targetUrl;
          try {
            targetUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Nieprawidłowy format adresu URL' }));
            return;
          }

          // Bezpieczeństwo: blokada localhost i adresów prywatnych sieci (SSRF guard)
          const hostname = targetUrl.hostname.toLowerCase();
          if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0' || hostname.startsWith('192.168.') || hostname.startsWith('10.') || hostname.endsWith('.internal')) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Dostęp do sieci wewnętrznych i localhost jest zablokowany' }));
            return;
          }

          const fetchModule = globalThis.fetch ? globalThis.fetch : null;
          if (!fetchModule) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Runtime fetch jest niedostępny' }));
            return;
          }

          const webRes = await fetch(targetUrl.toString(), {
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; EkotoneWebScout/2.0; +https://ekotone.ai)',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            },
            redirect: 'follow',
            signal: AbortSignal.timeout(8000)
          });

          const rawHtml = await webRes.text();

          // Ekstrakcja tytułu, metadanych i oczyszczonego tekstu (Reader Mode)
          let title = targetUrl.hostname;
          const titleMatch = rawHtml.match(/<title[^>]*>([^<]+)<\/title>/i);
          if (titleMatch && titleMatch[1]) {
            title = titleMatch[1].trim();
          }

          // Usuwanie skryptów, styli i niepotrzebnych tagów dla bezpiecznego podglądu tekstu
          const sanitizedText = rawHtml
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
            .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
            .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
            .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 15000); // do 15k znaków najważniejszej treści

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            url: targetUrl.toString(),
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
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const { url, title, textContent, userQuestion } = JSON.parse(body || '{}');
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
            const rawBody = await new Promise((resolve) => {
              let b = '';
              req.on('data', chunk => { b += chunk; });
              req.on('end', () => resolve(b));
            });
            try {
              const json = JSON.parse(rawBody || '{}');
              if (json.query) query = String(json.query).trim();
            } catch {}
          }

          if (!query || query.length > 120) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Podaj hasło od 1 do 120 znaków.' }));
            return;
          }

          const headers = {
            'User-Agent': 'EkotoneKnowledgeHarvester/1.0 (+https://ekotone.ai)',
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
                    const txt = String(def.definition || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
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

    if (pathname === '/') {
      pathname = '/index.html';
    }

    // Prevent directory traversal
    const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(ROOT_DIR, safePath);

    // Ensure the resolved path stays strictly inside ROOT_DIR
    const resolvedRoot = path.resolve(ROOT_DIR);
    const resolvedFile = path.resolve(filePath);
    if (resolvedFile !== resolvedRoot && !resolvedFile.startsWith(resolvedRoot + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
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
  console.log(`Server listening on http://${HOST}:${PORT} (serving ${ROOT_DIR})`);
});
