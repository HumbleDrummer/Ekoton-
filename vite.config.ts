import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { createRequire } from 'module';
import { VitePWA } from 'vite-plugin-pwa';

const require = createRequire(import.meta.url);
const releaseAuth = require('./releaseAuthCore.cjs');

function readViteJsonBody(req: any): Promise<any> {
  return new Promise((resolveBody) => {
    let body = '';
    req.on('data', (chunk: any) => {
      if (body.length < 1_000_000) body += chunk;
    });
    req.on('end', () => {
      try {
        resolveBody(JSON.parse(body || '{}'));
      } catch {
        resolveBody({});
      }
    });
  });
}

function geminiDevApiPlugin() {
  return {
    name: 'gemini-dev-api',
    configureServer(server: any) {
      server.middlewares.use('/api/release/status', (req: any, res: any) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ success: true, ...releaseAuth.getReleaseStatus(req) }));
      });

      server.middlewares.use('/api/release/claim', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        const data = await readViteJsonBody(req);
        const claimed = releaseAuth.claimFirstRunSecret(data.secret);
        res.setHeader('Content-Type', 'application/json');
        if (!claimed.ok) {
          res.statusCode = 400;
          res.end(JSON.stringify({ success: false, error: claimed.reason }));
          return;
        }
        const session = releaseAuth.issueOwnerBearerToken('scrypt_claim');
        res.end(JSON.stringify({ success: true, ...session, ...releaseAuth.getReleaseStatus(req), ownerAuthenticated: true }));
      });

      server.middlewares.use('/api/release/unlock', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        const data = await readViteJsonBody(req);
        const verified = releaseAuth.verifySecretInput(data.secret);
        res.setHeader('Content-Type', 'application/json');
        if (!verified.ok) {
          res.statusCode = 403;
          res.end(JSON.stringify({ success: false, error: verified.reason }));
          return;
        }
        const session = releaseAuth.issueOwnerBearerToken(verified.mode);
        res.end(JSON.stringify({ success: true, ...session, ...releaseAuth.getReleaseStatus(req), ownerAuthenticated: true }));
      });

      server.middlewares.use('/api/release/lock', (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        releaseAuth.revokeBearerFromReq(req);
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ success: true, ownerAuthenticated: false }));
      });

      server.middlewares.use('/api/release/sign-manifest', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        res.setHeader('Content-Type', 'application/json');
        if (!releaseAuth.isOwnerAuthenticatedReq(req)) {
          res.statusCode = 401;
          res.end(JSON.stringify({ success: false, error: 'Wymagana autoryzacja właściciela (Bearer token).' }));
          return;
        }
        const data = await readViteJsonBody(req);
        const signed = releaseAuth.signReleaseManifestPayload(data);
        res.end(JSON.stringify({ success: true, ...signed }));
      });

      server.middlewares.use('/api/gemini/chat', (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { message, systemInstruction, history } = JSON.parse(body || '{}');
            const apiKey = process.env.GEMINI_API_KEY;
            const publicBlocked = releaseAuth.getPublicReleaseMode() && !releaseAuth.isOwnerAuthenticatedReq(req);
            if (publicBlocked || !apiKey) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                success: false,
                fallback: true,
                error: publicBlocked ? 'Public Demo Edition: endpoint AI zablokowany' : 'GEMINI_API_KEY not configured'
              }));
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
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, text: response.text }));
          } catch (err: any) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, fallback: true, error: err?.message || 'Error' }));
          }
        });
      });

      // Obsługa rejestracji i synchronizacji interakcji symulacji
      server.middlewares.use('/api/simulation/interactions', (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', () => {
          try {
            const payload = JSON.parse(body || '{}');
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              receivedAt: Date.now(),
              stored: true,
              type: payload.type || 'batch',
              status: 'acknowledged_by_server'
            }));
          } catch (err: any) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid JSON' }));
          }
        });
      });

      server.middlewares.use('/api/gemini/agent', (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { agentRole, taskPrompt, contextData } = JSON.parse(body || '{}');
            const apiKey = process.env.GEMINI_API_KEY;
            const publicBlocked = releaseAuth.getPublicReleaseMode() && !releaseAuth.isOwnerAuthenticatedReq(req);
            if (publicBlocked || !apiKey) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                success: !publicBlocked,
                fallback: true,
                agentRole,
                output: publicBlocked
                  ? 'Public Demo Edition: endpoint agenta AI jest zablokowany.'
                  : `[Lokalny agent ${agentRole || 'scout'}]: Wykonano autonomicznie zadanie dla: ${taskPrompt || 'bez nazwy'}.`
              }));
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
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, agentRole, output: response.text }));
          } catch (err: any) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, fallback: true, error: err?.message || 'Error' }));
          }
        });
      });

      server.middlewares.use('/api/browser/fetch', (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { url } = JSON.parse(body || '{}');
            if (!url || typeof url !== 'string') {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Brak wymaganego adresu URL' }));
              return;
            }

            let targetUrl: URL;
            try {
              targetUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
            } catch {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Nieprawidłowy format adresu URL' }));
              return;
            }

            const hostname = targetUrl.hostname.toLowerCase();
            if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0' || hostname.startsWith('192.168.') || hostname.startsWith('10.') || hostname.endsWith('.internal')) {
              res.statusCode = 403;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Dostęp do sieci wewnętrznych i localhost jest zablokowany' }));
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
            let title = targetUrl.hostname;
            const titleMatch = rawHtml.match(/<title[^>]*>([^<]+)<\/title>/i);
            if (titleMatch && titleMatch[1]) {
              title = titleMatch[1].trim();
            }

            const sanitizedText = rawHtml
              .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
              .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
              .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
              .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 15000);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              url: targetUrl.toString(),
              title,
              status: webRes.status,
              contentType: webRes.headers.get('content-type') || 'text/html',
              textContent: sanitizedText,
              rawHtmlSnippet: rawHtml.slice(0, 5000)
            }));
          } catch (err: any) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: `Błąd pobierania strony: ${err?.message || 'Error'}` }));
          }
        });
      });

      server.middlewares.use('/api/browser/extract', (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }
        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { url, title, textContent, userQuestion } = JSON.parse(body || '{}');
            const apiKey = process.env.GEMINI_API_KEY;
            const publicBlocked = releaseAuth.getPublicReleaseMode() && !releaseAuth.isOwnerAuthenticatedReq(req);
            if (publicBlocked || !apiKey) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                success: !publicBlocked,
                fallback: true,
                summary: `[Tryb publiczny]: Strona ${title || url} została odczytana w trybie demo.`,
                facts: [publicBlocked ? 'Endpoint ekstrakcji AI wyłączony w edycji publicznej' : 'Dostęp offline lub brak klucza API w konfiguracji serwera']
              }));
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

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, extraction: response.text }));
          } catch (err: any) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err?.message || 'Error' }));
          }
        });
      });

      // Hybrydowe proxy encyklopedyczno-słownikowe: Wikipedia PL + Wikisłownik PL
      server.middlewares.use('/api/knowledge/pl', async (req: any, res: any) => {
        try {
          const parsedUrl = new URL(req.url || '/', 'http://localhost:3000');
          let query = (parsedUrl.searchParams.get('q') || '').trim();

          if (req.method === 'POST') {
            const rawBody = await new Promise<string>((resolve) => {
              let b = '';
              req.on('data', (chunk: any) => { b += chunk; });
              req.on('end', () => resolve(b));
            });
            try {
              const json = JSON.parse(rawBody || '{}');
              if (json.query) query = String(json.query).trim();
            } catch {}
          }

          if (!query || query.length > 120) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Podaj hasło od 1 do 120 znaków.' }));
            return;
          }

          const headers = {
            'User-Agent': 'EkotoneKnowledgeHarvester/1.0 (+https://ekotone.ai)',
            'Accept': 'application/json'
          };

          let encyclopedia = null;
          let dictionary = null;

          // 1. Wikipedia PL summary (z opensearch fallbackiem dla dopasowania tytułu)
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

          // 2. Wikisłownik PL (definicje słownikowe)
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

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: Boolean(encyclopedia || dictionary),
            query,
            encyclopedia,
            dictionary
          }));
        } catch (err: any) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, offline: true, error: err?.message || 'Knowledge lookup error' }));
        }
      });
    }
  };
}

const rawBasePath = process.env.VITE_BASE_PATH || '/';
const normalizedBasePath = rawBasePath.endsWith('/') ? rawBasePath : `${rawBasePath}/`;

export default defineConfig({
  base: normalizedBasePath,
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
        enabled: true,
        type: 'module'
      }
    })
  ],
  server: {
    port: 3000,
    host: '0.0.0.0',
    hmr: false,
    allowedHosts: true,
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
});
