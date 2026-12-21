import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { createRequire } from 'module';
import { VitePWA } from 'vite-plugin-pwa';

const require = createRequire(import.meta.url);
require('./envLoader.cjs').loadLocalEnvFiles();
const releaseAuth = require('./releaseAuthCore.cjs');
const { handleCommerceRequest } = require('./commerceRouter.cjs');
const {
  ALLOWED_PROXY_PORTS: ALLOWED_VITE_PROXY_PORTS,
  applySecurityHeaders,
  checkAuthRateLimit: checkViteAuthRateLimit,
  checkApiRateLimit: checkViteApiRateLimit,
  isTrustedLocalRequest,
  parseAllowedHosts,
  safeExternalFetch,
  stripBlockedHtmlBlocks,
  extractHtmlTitleLinear,
  readJsonBody: readViteJsonBody,
  sendJson: sendViteJson
} = require('./securityMiddlewareCore.cjs');

function geminiDevApiPlugin() {
  return {
    name: 'gemini-dev-api',
    configureServer(server: any) {
      server.middlewares.use((_req: any, res: any, next: any) => {
        applySecurityHeaders(res);
        next();
      });

      server.middlewares.use((req: any, res: any, next: any) => {
        try {
          const parsedUrl = new URL(String(req.url || '/'), 'http://localhost');
          if (
            handleCommerceRequest(req, res, parsedUrl, {
              checkApiRateLimit: checkViteApiRateLimit,
              readJsonBody: readViteJsonBody,
              sendJson: sendViteJson,
              isOwnerAuthenticatedReq: releaseAuth.isOwnerAuthenticatedReq,
              getAuthenticatedCustomerEmail: releaseAuth.getAuthenticatedCustomerEmail,
              issueCustomerSessionToken: releaseAuth.issueCustomerSessionToken
            })
          ) {
            return;
          }
        } catch {}
        next();
      });

      server.middlewares.use('/api/release/status', (req: any, res: any) => {
        sendViteJson(res, 200, { success: true, ...releaseAuth.getReleaseStatus(req) });
      });

      server.middlewares.use('/api/release/claim', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        const rl = checkViteAuthRateLimit(req);
        if (!rl.allowed) {
          res.setHeader('Retry-After', String(rl.retryAfterSec));
          sendViteJson(res, 429, { success: false, error: `Zbyt wiele prób. Odczekaj ${rl.retryAfterSec}s.` });
          return;
        }
        const data = await readViteJsonBody(req, 16 * 1024);
        if (data?.__tooLarge) {
          sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
          return;
        }
        const claimed = releaseAuth.claimFirstRunSecret(data.secret, {
          isLocalRequest: isTrustedLocalRequest(req)
        });
        if (!claimed.ok) {
          sendViteJson(res, claimed.statusCode || 403, { success: false, error: claimed.reason });
          return;
        }
        const session = releaseAuth.issueOwnerBearerToken('scrypt_claim');
        if (!session.ok) {
          sendViteJson(res, session.statusCode || 503, { success: false, error: session.error });
          return;
        }
        sendViteJson(res, 200, { success: true, ...session, ...releaseAuth.getReleaseStatus(req), ownerAuthenticated: true });
      });

      server.middlewares.use('/api/release/unlock', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        const rl = checkViteAuthRateLimit(req);
        if (!rl.allowed) {
          res.setHeader('Retry-After', String(rl.retryAfterSec));
          sendViteJson(res, 429, { success: false, error: `Zbyt wiele prób. Odczekaj ${rl.retryAfterSec}s.` });
          return;
        }
        const data = await readViteJsonBody(req, 16 * 1024);
        if (data?.__tooLarge) {
          sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
          return;
        }
        const verified = releaseAuth.verifySecretInput(data.secret);
        if (!verified.ok) {
          sendViteJson(res, 403, { success: false, error: verified.reason });
          return;
        }
        const session = releaseAuth.issueOwnerBearerToken(verified.mode);
        if (!session.ok) {
          sendViteJson(res, session.statusCode || 503, { success: false, error: session.error });
          return;
        }
        sendViteJson(res, 200, { success: true, ...session, ...releaseAuth.getReleaseStatus(req), ownerAuthenticated: true });
      });

      server.middlewares.use('/api/release/lock', (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        releaseAuth.revokeBearerFromReq(req);
        sendViteJson(res, 200, { success: true, ownerAuthenticated: false });
      });

      server.middlewares.use('/api/release/sign-manifest', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        if (!releaseAuth.isOwnerAuthenticatedReq(req)) {
          sendViteJson(res, 401, { success: false, error: 'Wymagana autoryzacja właściciela (Bearer token).' });
          return;
        }
        const data = await readViteJsonBody(req);
        if (data?.__tooLarge) {
          sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
          return;
        }
        const signed = releaseAuth.signReleaseManifestPayload(data);
        if (!signed.ok) {
          sendViteJson(res, signed.statusCode || 503, { success: false, error: signed.error });
          return;
        }
        sendViteJson(res, 200, { success: true, ...signed });
      });

      server.middlewares.use('/api/gemini/chat', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        const rl = checkViteApiRateLimit(req);
        if (!rl.allowed) {
          res.setHeader('Retry-After', String(rl.retryAfterSec));
          sendViteJson(res, 429, { success: false, error: 'Zbyt wiele zapytań AI. Spróbuj ponownie za chwilę.' });
          return;
        }
        try {
          const data = await readViteJsonBody(req);
          if (data?.__tooLarge) {
            sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const requireAuth = releaseAuth.getPublicReleaseMode() || process.env.REQUIRE_AUTH_FOR_AI !== 'false';
          if (requireAuth && !releaseAuth.isOwnerAuthenticatedReq(req)) {
            sendViteJson(res, 403, {
              success: false,
              fallback: true,
              error: 'Endpoint AI wymaga autoryzacji właściciela.'
            });
            return;
          }
          const { message, systemInstruction, history } = data || {};
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey) {
            sendViteJson(res, 503, {
              success: false,
              fallback: true,
              error: 'GEMINI_API_KEY not configured'
            });
            return;
          }
          const { GoogleGenAI } = await import('@google/genai');
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
          });
          const formattedContents = Array.isArray(history) && history.length > 0
            ? [
                ...history
                  .filter((m: any) => m && typeof m.text === 'string' && m.text.trim())
                  .slice(-14)
                  .map((m: any) => ({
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
          sendViteJson(res, 200, { success: true, text: response.text });
        } catch (err: any) {
          sendViteJson(res, 200, { success: false, fallback: true, error: err?.message || 'Error' });
        }
      });

      // Obsługa rejestracji i synchronizacji interakcji symulacji
      server.middlewares.use('/api/simulation/interactions', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        const payload = await readViteJsonBody(req);
        if (payload?.__tooLarge) {
          sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
          return;
        }
        sendViteJson(res, 200, {
          success: true,
          receivedAt: Date.now(),
          stored: true,
          type: payload?.type || 'batch',
          status: 'acknowledged_by_server'
        });
      });

      server.middlewares.use('/api/gemini/agent', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        const rl = checkViteApiRateLimit(req);
        if (!rl.allowed) {
          res.setHeader('Retry-After', String(rl.retryAfterSec));
          sendViteJson(res, 429, { success: false, error: 'Zbyt wiele zapytań agenta AI. Spróbuj ponownie za chwilę.' });
          return;
        }
        try {
          const data = await readViteJsonBody(req);
          if (data?.__tooLarge) {
            sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const { agentRole, taskPrompt, contextData } = data || {};
          const requireAuth = releaseAuth.getPublicReleaseMode() || process.env.REQUIRE_AUTH_FOR_AI !== 'false';
          if (requireAuth && !releaseAuth.isOwnerAuthenticatedReq(req)) {
            sendViteJson(res, 403, {
              success: false,
              fallback: true,
              agentRole,
              error: 'Endpoint agenta AI wymaga autoryzacji właściciela.'
            });
            return;
          }
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey) {
            sendViteJson(res, 503, {
              success: false,
              fallback: true,
              agentRole,
              error: 'GEMINI_API_KEY not configured'
            });
            return;
          }
          const { GoogleGenAI } = await import('@google/genai');
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
          });

          const agentInstructions: Record<string, string> = {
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
          sendViteJson(res, 200, { success: true, agentRole, output: response.text });
        } catch (err: any) {
          sendViteJson(res, 200, { success: false, fallback: true, error: err?.message || 'Error' });
        }
      });

      server.middlewares.use('/api/browser/fetch', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        const rl = checkViteApiRateLimit(req);
        if (!rl.allowed) {
          res.setHeader('Retry-After', String(rl.retryAfterSec));
          sendViteJson(res, 429, { success: false, error: 'Zbyt wiele żądań proxy. Spróbuj ponownie za chwilę.' });
          return;
        }
        try {
          if (releaseAuth.getPublicReleaseMode() && !releaseAuth.isOwnerAuthenticatedReq(req)) {
            sendViteJson(res, 403, { success: false, error: 'Public Demo Edition: proxy przeglądarki jest zablokowane.' });
            return;
          }
          const data = await readViteJsonBody(req, 16 * 1024);
          if (data?.__tooLarge) {
            sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const { url } = data || {};
          if (!url || typeof url !== 'string') {
            sendViteJson(res, 400, { success: false, error: 'Brak wymaganego adresu URL' });
            return;
          }

          let targetUrl: URL;
          try {
            targetUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
          } catch {
            sendViteJson(res, 400, { success: false, error: 'Nieprawidłowy format adresu URL' });
            return;
          }

          if (
            (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') ||
            !ALLOWED_VITE_PROXY_PORTS.has(targetUrl.port) ||
            targetUrl.username ||
            targetUrl.password
          ) {
            sendViteJson(res, 400, { success: false, error: 'Dozwolone są wyłącznie standardowe adresy http/https bez poświadczeń.' });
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
          const title = extractHtmlTitleLinear(rawHtml, targetUrl.hostname);
          const sanitizedText = stripBlockedHtmlBlocks(rawHtml)
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 15000);

          sendViteJson(res, 200, {
            success: true,
            url: fetchRes.url,
            title,
            status: fetchRes.status,
            contentType: fetchRes.contentType,
            textContent: sanitizedText
          });
        } catch (err: any) {
          if (err?.statusCode === 400 || err?.statusCode === 403) {
            sendViteJson(res, err.statusCode, { success: false, error: err.message });
            return;
          }
          sendViteJson(res, 200, { success: false, error: `Błąd pobierania strony: ${err?.message || 'Error'}` });
        }
      });

      server.middlewares.use('/api/browser/extract', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendViteJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }
        const rl = checkViteApiRateLimit(req);
        if (!rl.allowed) {
          res.setHeader('Retry-After', String(rl.retryAfterSec));
          sendViteJson(res, 429, { success: false, error: 'Zbyt wiele zapytań ekstrakcji AI. Spróbuj ponownie za chwilę.' });
          return;
        }
        try {
          const data = await readViteJsonBody(req);
          if (data?.__tooLarge) {
            sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
            return;
          }
          const requireAuth = releaseAuth.getPublicReleaseMode() || process.env.REQUIRE_AUTH_FOR_AI !== 'false';
          if (requireAuth && !releaseAuth.isOwnerAuthenticatedReq(req)) {
            sendViteJson(res, 403, {
              success: false,
              fallback: true,
              error: 'Endpoint ekstrakcji AI wymaga autoryzacji właściciela.'
            });
            return;
          }
          const { url, title, textContent, userQuestion } = data || {};
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey) {
            sendViteJson(res, 503, {
              success: false,
              fallback: true,
              error: 'GEMINI_API_KEY not configured'
            });
            return;
          }
          const { GoogleGenAI } = await import('@google/genai');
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

          sendViteJson(res, 200, { success: true, extraction: response.text });
        } catch (err: any) {
          sendViteJson(res, 200, { success: false, error: err?.message || 'Error' });
        }
      });

      // Hybrydowe proxy encyklopedyczno-słownikowe: Wikipedia PL + Wikisłownik PL
      server.middlewares.use('/api/knowledge/pl', async (req: any, res: any) => {
        try {
          const parsedUrl = new URL(req.url || '/', 'http://localhost:3000');
          let query = (parsedUrl.searchParams.get('q') || '').trim();

          if (req.method === 'POST') {
            const json = await readViteJsonBody(req, 16 * 1024);
            if (json?.__tooLarge) {
              sendViteJson(res, 413, { success: false, error: 'Żądanie jest zbyt duże.' });
              return;
            }
            if (json?.query) query = String(json.query).trim();
          }

          if (!query || query.length > 120) {
            sendViteJson(res, 400, { success: false, error: 'Podaj hasło od 1 do 120 znaków.' });
            return;
          }

          const headers = {
            'User-Agent': 'EkotoneKnowledgeHarvester/1.0 (contact: znakhumbledrummer@gmail.com)',
            'Accept': 'application/json'
          };

          let encyclopedia: Record<string, any> | null = null;
          let dictionary: Record<string, any> | null = null;

          const tryWikiSummary = async (title: string) => {
            const url = `https://pl.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;
            const r = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
            if (!r.ok) return null;
            const d: any = await r.json();
            if (!d || !d.extract || d.type === 'disambiguation') return null;
            return {
              title: d.title || title,
              summary: d.extract,
              description: d.description || 'Hasło encyklopedyczne',
              url: d.content_urls?.desktop?.page || null,
              source: 'wikipedia_pl'
            };
          };

          encyclopedia = await tryWikiSummary(query).catch(() => null);
          if (!encyclopedia) {
            try {
              const searchUrl = `https://pl.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=3&namespace=0&format=json`;
              const sr = await fetch(searchUrl, { headers, signal: AbortSignal.timeout(4500) });
              if (sr.ok) {
                const sdata: any = await sr.json();
                const candidates = Array.isArray(sdata?.[1]) ? sdata[1] : [];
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
                const ddata: any = await dr.json();
                const plEntries = Array.isArray(ddata?.pl) ? ddata.pl : [];
                const cleanDefs: string[] = [];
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

          sendViteJson(res, 200, {
            success: Boolean(encyclopedia || dictionary),
            query,
            encyclopedia,
            dictionary
          });
        } catch (err: any) {
          sendViteJson(res, 200, { success: false, offline: true, error: err?.message || 'Knowledge lookup error' });
        }
      });
    }
  };
}

const rawBasePath = process.env.VITE_BASE_PATH || '/';
const normalizedBasePath = rawBasePath.endsWith('/') ? rawBasePath : `${rawBasePath}/`;

export default defineConfig(({ mode }) => {
  require('./envLoader.cjs').loadLocalEnvFiles({ mode });
  const modeBasePath = process.env.VITE_BASE_PATH || normalizedBasePath;
  const modeNormalizedBasePath = modeBasePath.endsWith('/') ? modeBasePath : `${modeBasePath}/`;
  return {
  base: modeNormalizedBasePath,
  define: {
    __EKOTONE_SINGLE_FEATURE_DEMO__: JSON.stringify(
      process.env.SINGLE_FEATURE_DEMO !== 'false' && process.env.PUBLIC_RELEASE_MODE !== 'false'
    ),
  },
  plugins: [
    react(),
    geminiDevApiPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'favicon-32x32.png'],
      manifest: {
        id: normalizedBasePath,
        name: 'Ekotone 3D — Quantum Fur Demo',
        short_name: 'Ekotone Q-Fur',
        description: 'Publiczna demonstracja 3D: symulacja superpozycji i splątania stanów kwantowych futra Ekotone i Puffika.',
        theme_color: '#07090e',
        background_color: '#07090e',
        display: 'standalone',
        orientation: 'any',
        start_url: `${normalizedBasePath}?source=pwa_android`,
        scope: normalizedBasePath,
        categories: ['entertainment', 'simulation', 'utilities'],
        icons: [
          {
            src: `${normalizedBasePath}pwa-192x192.png`,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: `${normalizedBasePath}pwa-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: `${normalizedBasePath}pwa-maskable-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: `${normalizedBasePath}icon.svg`,
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        globIgnores: ['**/vendor-webllm*'],
        runtimeCaching: [
          {
            // Niestandardowy handler offline dla interakcji symulacji z kolejką Workbox BackgroundSync
            urlPattern: /^https?:\/\/[^\/]+\/api\/simulation\/(interactions|sync|telemetry)/i,
            handler: 'NetworkOnly',
            options: {
              backgroundSync: {
                name: 'ekotone-simulation-sync-queue',
                options: {
                  maxRetentionTime: 24 * 60 // Przechowuj próby synchronizacji do 24 godzin
                }
              }
            }
          },
          {
            // Niestandardowa kolejka offline dla dialogu z modelem Gemini
            urlPattern: /^https?:\/\/[^\/]+\/api\/gemini\/chat/i,
            handler: 'NetworkOnly',
            options: {
              backgroundSync: {
                name: 'ekotone-gemini-chat-queue',
                options: {
                  maxRetentionTime: 24 * 60
                }
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 365
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      },
      devOptions: {
        enabled: false,
        type: 'module'
      }
    })
  ],
  server: {
    port: 3000,
    host: '0.0.0.0',
    hmr: false,
    allowedHosts: parseAllowedHosts(process.env.VITE_ALLOWED_HOSTS),
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        grass: resolve(__dirname, 'grass.html'),
      },
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@mlc-ai/web-llm')) return 'vendor-webllm';
          if (id.includes('/three/') || id.includes('\\three\\')) return 'vendor-three';
          if (id.includes('/d3') || id.includes('\\d3')) return 'vendor-d3';
          if (id.includes('@google/genai')) return 'vendor-genai';
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('\\react-dom\\') || id.includes('\\react\\')) return 'vendor-react';
          return 'vendor-misc';
        },
      },
    },
  },
};
});
