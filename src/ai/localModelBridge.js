// @ts-nocheck -- TODO: migrate to strict checkJs
// Podwójny mostek darmowych modeli lokalnych AI dla Ekotone, Puffika i Hologramu 4D:
// 1. Silnik przeglądarkowy WebGPU Zero-Install (@mlc-ai/web-llm: Qwen 2.5, Microsoft Phi-3.5)
// 2. Własne modele lokalne na komputerze PC (Ollama :11434 / LM Studio :1234: Phi-4, Bielik, Qwen, Gemma)

import { puffikSpeechEvolution } from './puffikSpeechEvolution.js';

const STORAGE_KEY = 'ekotone_local_model_bridge_v1';
const LOCAL_MODEL_ENDPOINTS = Object.freeze({
  ollama: ['http://localhost:11434', 'http://127.0.0.1:11434', 'http://[::1]:11434'],
  lmstudio: ['http://localhost:1234', 'http://127.0.0.1:1234', 'http://[::1]:1234']
});

export const WEBGPU_MODEL_CATALOG = Object.freeze([
  {
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    fallbackF32Id: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC',
    label: 'Qwen 2.5 1.5B (Zalecany PL · Przeglądarka)',
    family: 'Qwen 2.5',
    vramHint: '~1.05 GB VRAM',
    polishStrength: 'Najlepsza równowaga polszczyzny i szybkości bez instalacji'
  },
  {
    id: 'Phi-3.5-mini-instruct-q4f16_1-MLC',
    fallbackF32Id: 'Phi-3.5-mini-instruct-q4f32_1-MLC',
    label: 'Microsoft Phi-3.5 Mini (Przeglądarka WebGPU)',
    family: 'Microsoft Phi',
    vramHint: '~2.15 GB VRAM',
    polishStrength: 'Świetna logika i zwięzłość odpowiedzi z rodziny Microsoft Phi'
  },
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    fallbackF32Id: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC',
    label: 'Qwen 2.5 0.5B (Ultra-Lekki WebGPU)',
    family: 'Qwen 2.5',
    vramHint: '~0.42 GB VRAM',
    polishStrength: 'Błyskawiczne ładowanie na słabszych kartach i laptopach'
  }
]);

export const PC_LOCAL_MODEL_PRESETS = Object.freeze([
  { id: 'phi4', label: 'Microsoft Phi-4 (Najnowszy Phi PC)', family: 'Microsoft Phi' },
  { id: 'phi4-mini', label: 'Microsoft Phi-4 Mini (Szybki PC)', family: 'Microsoft Phi' },
  { id: 'phi3.5', label: 'Microsoft Phi-3.5 (Lekki PC)', family: 'Microsoft Phi' },
  { id: 'SpeakLeash/bielik-11b-v2.3-instruct:Q4_K_M', label: 'Bielik PL (Polski model narodowy)', family: 'Bielik PL' },
  { id: 'qwen2.5:3b', label: 'Qwen 2.5 3B (Wielojęzyczny PC)', family: 'Qwen 2.5' },
  { id: 'gemma3:4b', label: 'Gemma 3 4B (Google Open Weights)', family: 'Gemma 3' }
]);

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getLocalModelEndpoint(provider, endpoint) {
  try {
    const url = new URL(endpoint);
    if (
      !LOCAL_MODEL_ENDPOINTS[provider]?.includes(url.origin) ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export class LocalModelBridge {
  constructor() {
    this.provider = 'webgpu'; // 'webgpu' | 'ollama' | 'lmstudio'
    this.webgpuModelId = WEBGPU_MODEL_CATALOG[0].id;
    this.pcModelId = 'phi4';
    this.ollamaEndpoint = 'http://localhost:11434';
    this.lmstudioEndpoint = 'http://localhost:1234';

    this.autoSyncHologram = true;
    this.driveIdleConversations = true;

    this.status = 'idle'; // 'idle' | 'loading' | 'ready' | 'generating' | 'error'
    this.statusText = 'Gotowy do podłączenia darmowego modelu lokalnego';
    this.loadProgress = 0;
    this.lastError = '';
    this.lastCorsHint = '';

    this.detectedPcModels = [];
    this.pcConnected = false;

    this.webgpuSupported = null;
    this.shaderF16Supported = true;

    this.mlcEngine = null;
    this.loadedWebgpuModelId = null;
    this.activeAbortController = null;

    this.isThinking = false;
    this.isStreaming = false;
    this.streamPulse = 0;
    this.tokensPerSec = 0;
    this.totalLocalReplies = 0;
    this.lastModelUsed = '';
    this.lastStreamSnippet = '';

    this.listeners = new Set();
    this.pulseDecayTimer = null;

    this.loadPrefs();
  }

  loadPrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (['webgpu', 'ollama', 'lmstudio'].includes(p.provider)) this.provider = p.provider;
      if (typeof p.webgpuModelId === 'string' && p.webgpuModelId) this.webgpuModelId = p.webgpuModelId;
      if (typeof p.pcModelId === 'string' && p.pcModelId) this.pcModelId = p.pcModelId;
      const ollamaEndpoint = getLocalModelEndpoint('ollama', p.ollamaEndpoint);
      const lmstudioEndpoint = getLocalModelEndpoint('lmstudio', p.lmstudioEndpoint);
      if (ollamaEndpoint) this.ollamaEndpoint = ollamaEndpoint;
      if (lmstudioEndpoint) this.lmstudioEndpoint = lmstudioEndpoint;
      if (typeof p.autoSyncHologram === 'boolean') this.autoSyncHologram = p.autoSyncHologram;
      if (typeof p.driveIdleConversations === 'boolean') this.driveIdleConversations = p.driveIdleConversations;
    } catch {}
  }

  savePrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        provider: this.provider,
        webgpuModelId: this.webgpuModelId,
        pcModelId: this.pcModelId,
        ollamaEndpoint: this.ollamaEndpoint,
        lmstudioEndpoint: this.lmstudioEndpoint,
        autoSyncHologram: this.autoSyncHologram,
        driveIdleConversations: this.driveIdleConversations
      }));
    } catch {}
  }

  setProvider(next) {
    if (!['webgpu', 'ollama', 'lmstudio'].includes(next)) return this.provider;
    this.provider = next;
    this.lastError = '';
    this.lastCorsHint = '';
    if (next === 'webgpu') {
      if (this.mlcEngine) {
        this.status = 'ready';
        this.statusText = `Przeglądarka WebGPU gotowa: ${this.getShortModelName(this.loadedWebgpuModelId || this.webgpuModelId)}`;
      } else {
        this.status = 'idle';
        this.statusText = 'Kliknij „Załaduj model w przeglądarce”, aby uruchomić darmowy AI offline.';
      }
    } else if (this.pcConnected) {
      this.status = 'ready';
      this.statusText = `Połączono lokalnie (${next === 'ollama' ? 'Ollama' : 'LM Studio'}): ${this.pcModelId}`;
    } else {
      this.status = 'idle';
      this.statusText = `Kliknij „Wykryj modele PC”, aby połączyć ${next === 'ollama' ? 'Ollamę (:11434)' : 'LM Studio (:1234)'}.`;
    }
    this.savePrefs();
    this.notify();
    return this.provider;
  }

  setWebgpuModelId(modelId) {
    if (!modelId) return;
    this.webgpuModelId = String(modelId).trim();
    this.savePrefs();
    this.notify();
  }

  setPcModelId(modelId) {
    if (!modelId) return;
    this.pcModelId = String(modelId).trim();
    this.savePrefs();
    this.notify();
  }

  setEndpoint(provider, url) {
    const endpoint = getLocalModelEndpoint(provider, String(url || '').trim());
    if (!endpoint) return false;
    if (provider === 'ollama') this.ollamaEndpoint = endpoint;
    else if (provider === 'lmstudio') this.lmstudioEndpoint = endpoint;
    else return false;
    this.savePrefs();
    this.notify();
    return true;
  }

  setAutoSyncHologram(enabled) {
    this.autoSyncHologram = Boolean(enabled);
    this.savePrefs();
    this.notify();
    return this.autoSyncHologram;
  }

  setDriveIdleConversations(enabled) {
    this.driveIdleConversations = Boolean(enabled);
    this.savePrefs();
    this.notify();
    return this.driveIdleConversations;
  }

  getActiveModelId() {
    return this.provider === 'webgpu'
      ? (this.loadedWebgpuModelId || this.webgpuModelId)
      : this.pcModelId;
  }

  getShortModelName(id = '') {
    const s = String(id || '');
    if (!s) return 'Brak';
    return s.replace(/-q4f\d+_\d+-MLC(-1k)?/i, '').replace(/SpeakLeash\//i, '');
  }

  isReady() {
    if (this.provider === 'webgpu') {
      return Boolean(this.mlcEngine);
    }
    return this.pcConnected && Boolean(this.pcModelId);
  }

  async checkWebGPUCapability() {
    if (typeof navigator === 'undefined' || !navigator.gpu) {
      this.webgpuSupported = false;
      this.shaderF16Supported = false;
      return { supported: false, shaderF16: false, reason: 'Twoja przeglądarka nie udostępnia WebGPU — użyj Chrome/Edge lub połącz lokalną Ollamę na PC.' };
    }
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) {
        this.webgpuSupported = false;
        return { supported: false, shaderF16: false, reason: 'Brak aktywnego adaptera GPU WebGPU — użyj lokalnej Ollamy na PC.' };
      }
      this.webgpuSupported = true;
      this.shaderF16Supported = Boolean(adapter.features && adapter.features.has('shader-f16'));
      return { supported: true, shaderF16: this.shaderF16Supported, reason: 'WebGPU aktywne' };
    } catch (err) {
      this.webgpuSupported = false;
      return { supported: false, shaderF16: false, reason: err?.message || 'Błąd inicjalizacji WebGPU.' };
    }
  }

  async loadBrowserModel(requestedId = null) {
    const preset = WEBGPU_MODEL_CATALOG.find(m => m.id === (requestedId || this.webgpuModelId)) || WEBGPU_MODEL_CATALOG[0];
    this.provider = 'webgpu';
    this.webgpuModelId = preset.id;
    this.status = 'loading';
    this.loadProgress = 2;
    this.lastError = '';
    this.statusText = 'Sprawdzam wsparcie WebGPU na karcie graficznej…';
    this.notify();

    const cap = await this.checkWebGPUCapability();
    if (!cap.supported) {
      this.status = 'error';
      this.loadProgress = 0;
      this.lastError = cap.reason;
      this.statusText = cap.reason;
      this.notify();
      return { ok: false, error: cap.reason };
    }

    const effectiveModelId = cap.shaderF16 ? preset.id : (preset.fallbackF32Id || preset.id);
    this.statusText = `Inicjalizuję ${this.getShortModelName(effectiveModelId)}…`;
    this.notify();

    try {
      const webllm = await import('@mlc-ai/web-llm');
      if (this.mlcEngine && this.mlcEngine.unload) {
        try { await this.mlcEngine.unload(); } catch {}
      }

      const engine = await webllm.CreateMLCEngine(effectiveModelId, {
        initProgressCallback: (report) => {
          const pct = Math.round((Number(report?.progress) || 0) * 100);
          this.loadProgress = clamp(pct, 2, 100);
          const rawTxt = String(report?.text || '');
          if (rawTxt.toLowerCase().includes('cache') || rawTxt.toLowerCase().includes('fetch')) {
            this.statusText = `Pobieranie i zapis do Cache przeglądarki: ${this.loadProgress}%`;
          } else if (rawTxt.toLowerCase().includes('shader') || rawTxt.toLowerCase().includes('gpu')) {
            this.statusText = `Kompilacja shaderów WebGPU: ${this.loadProgress}%`;
          } else {
            this.statusText = `Przygotowanie modelu lokalnego: ${this.loadProgress}%`;
          }
          this.notify();
        }
      });

      this.mlcEngine = engine;
      this.loadedWebgpuModelId = effectiveModelId;
      this.status = 'ready';
      this.loadProgress = 100;
      this.statusText = `Model przeglądarkowy aktywny: ${this.getShortModelName(effectiveModelId)}`;
      this.savePrefs();
      this.notify();
      return { ok: true, modelId: effectiveModelId };
    } catch (err) {
      const msg = err?.message || 'Nie udało się uruchomić modelu WebGPU w przeglądarce.';
      this.status = 'error';
      this.loadProgress = 0;
      this.lastError = msg;
      this.statusText = `Błąd ładowania WebGPU: ${msg.slice(0, 96)}`;
      this.notify();
      return { ok: false, error: msg };
    }
  }

  async unloadBrowserModel() {
    if (this.mlcEngine && this.mlcEngine.unload) {
      try { await this.mlcEngine.unload(); } catch {}
    }
    this.mlcEngine = null;
    this.loadedWebgpuModelId = null;
    this.loadProgress = 0;
    if (this.provider === 'webgpu') {
      this.status = 'idle';
      this.statusText = 'Model przeglądarkowy rozładowany (zwolniono pamięć GPU).';
    }
    this.notify();
  }

  async detectLocalServerModels(targetProvider = null) {
    const prov = targetProvider || (this.provider === 'lmstudio' ? 'lmstudio' : 'ollama');
    this.provider = prov;
    const baseUrl = getLocalModelEndpoint(prov, prov === 'lmstudio' ? this.lmstudioEndpoint : this.ollamaEndpoint);
    if (!baseUrl) {
      const error = 'Adres serwera musi wskazywać na lokalny endpoint Ollama lub LM Studio.';
      this.lastError = error;
      this.status = 'error';
      this.statusText = error;
      this.notify();
      return { ok: false, error };
    }
    this.status = 'loading';
    this.lastError = '';
    this.lastCorsHint = '';
    this.statusText = `Skanuję lokalny serwer ${prov === 'ollama' ? 'Ollama' : 'LM Studio'} (${baseUrl})…`;
    this.notify();

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3200) : null;

    try {
      const url = prov === 'ollama' ? `${baseUrl}/api/tags` : `${baseUrl}/v1/models`;
      const res = await fetch(url, {
        method: 'GET',
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);

      if (!res.ok) {
        throw new Error(`Serwer odpowiedział statusem HTTP ${res.status}`);
      }
      const data = await res.json();
      const rawList = prov === 'ollama'
        ? (Array.isArray(data?.models) ? data.models.map(m => m.name || m.model).filter(Boolean) : [])
        : (Array.isArray(data?.data) ? data.data.map(m => m.id).filter(Boolean) : []);

      this.detectedPcModels = rawList;
      this.pcConnected = true;

      // Preferuj Microsoft Phi lub Bielik/Qwen jeśli wykryto na dysku
      if (rawList.length > 0 && !rawList.includes(this.pcModelId)) {
        const preferred = rawList.find(id => /phi4|phi-4|phi3|bielik|qwen|gemma/i.test(id)) || rawList[0];
        this.pcModelId = preferred;
      }

      this.status = 'ready';
      this.statusText = rawList.length > 0
        ? `Połączono (${rawList.length} modeli wykrytych): aktywny ${this.pcModelId}`
        : `Połączono z ${prov === 'ollama' ? 'Ollamą' : 'LM Studio'}, brak pobranych modeli — wpisz np. „phi4” po pobraniu.`;
      this.savePrefs();
      this.notify();
      return { ok: true, models: rawList };
    } catch (err) {
      if (timer) clearTimeout(timer);
      this.pcConnected = false;
      this.status = 'error';
      const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
      const corsGuide = prov === 'ollama'
        ? 'Ustaw w Windows zmienną OLLAMA_ORIGINS="*" i zrestartuj Ollamę (lub w PowerShell: $env:OLLAMA_ORIGINS="*"; ollama serve).'
        : 'Włącz CORS w ustawieniach serwera lokalnego LM Studio na porcie 1234.';
      this.lastCorsHint = isHttps
        ? `${corsGuide} Uwaga: z adresu HTTPS połączysz Ollamę lokalnie lub w Chrome/Edge z flagą localhost.`
        : corsGuide;
      this.lastError = err?.name === 'AbortError'
        ? `Przekroczono czas połączenia z ${baseUrl}`
        : `Brak odpowiedzi z ${baseUrl}`;
      this.statusText = `${this.lastError} · Uruchom serwer PC albo wybierz darmowy model WebGPU w przeglądarce.`;
      this.notify();
      return { ok: false, error: this.lastError, corsHint: this.lastCorsHint };
    }
  }

  bumpStreamPulse(intensity = 0.85, snippet = '') {
    this.streamPulse = clamp(Math.max(this.streamPulse, intensity), 0, 1);
    if (snippet) this.lastStreamSnippet = snippet.slice(-72);
    if (this.pulseDecayTimer) clearTimeout(this.pulseDecayTimer);
    this.pulseDecayTimer = setTimeout(() => {
      this.streamPulse = 0;
      this.notify();
    }, 220);
  }

  async generateChat({
    messages = [],
    systemPrompt = '',
    maxTokens = 220,
    temperature = 0.65,
    onToken = null
  } = {}) {
    if (!this.isReady()) {
      return { ok: false, text: '', error: 'Żaden model lokalny nie jest jeszcze załadowany ani połączony.' };
    }

    if (this.activeAbortController) {
      try { this.activeAbortController.abort(); } catch {}
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.activeAbortController = controller;

    this.isThinking = true;
    this.isStreaming = false;
    this.status = 'generating';
    this.streamPulse = 0.55;
    this.notify();

    const startedMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let fullText = '';
    let chunkCount = 0;

    const cleanMessages = [];
    if (systemPrompt) {
      cleanMessages.push({ role: 'system', content: String(systemPrompt) });
    }
    for (const m of messages) {
      if (!m || !m.content) continue;
      cleanMessages.push({
        role: m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content)
      });
    }

    try {
      if (this.provider === 'webgpu' && this.mlcEngine) {
        const stream = await this.mlcEngine.chat.completions.create({
          messages: cleanMessages,
          temperature,
          max_tokens: maxTokens,
          stream: true
        });
        for await (const chunk of stream) {
          if (controller?.signal?.aborted) break;
          const delta = chunk?.choices?.[0]?.delta?.content || '';
          if (delta) {
            this.isThinking = false;
            this.isStreaming = true;
            fullText += delta;
            chunkCount++;
            this.bumpStreamPulse(0.95, fullText);
            if (onToken) onToken(delta, fullText);
            if (chunkCount % 4 === 0) this.notify();
          }
        }
        this.lastModelUsed = this.getShortModelName(this.loadedWebgpuModelId || this.webgpuModelId);
      } else if (this.provider === 'ollama') {
        const baseUrl = getLocalModelEndpoint('ollama', this.ollamaEndpoint);
        if (!baseUrl) throw new Error('Adres Ollama musi wskazywać na lokalny endpoint.');
        const res = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller ? controller.signal : undefined,
          body: JSON.stringify({
            model: this.pcModelId || 'phi4',
            messages: cleanMessages,
            stream: true,
            options: { temperature, num_predict: maxTokens }
          })
        });
        if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);

        const reader = res.body?.getReader?.();
        if (reader) {
          const decoder = new TextDecoder();
          let carry = '';
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            carry += decoder.decode(value, { stream: true });
            const lines = carry.split('\n');
            carry = lines.pop() || '';
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                const parsed = JSON.parse(trimmed);
                const delta = parsed?.message?.content || '';
                if (delta) {
                  this.isThinking = false;
                  this.isStreaming = true;
                  fullText += delta;
                  chunkCount++;
                  this.bumpStreamPulse(0.95, fullText);
                  if (onToken) onToken(delta, fullText);
                  if (chunkCount % 4 === 0) this.notify();
                }
              } catch {}
            }
          }
        } else {
          const json = await res.json();
          fullText = json?.message?.content || '';
        }
        this.lastModelUsed = `Ollama · ${this.pcModelId}`;
      } else {
        const baseUrl = getLocalModelEndpoint('lmstudio', this.lmstudioEndpoint);
        if (!baseUrl) throw new Error('Adres LM Studio musi wskazywać na lokalny endpoint.');
        const res = await fetch(`${baseUrl}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller ? controller.signal : undefined,
          body: JSON.stringify({
            model: this.pcModelId || 'local-model',
            messages: cleanMessages,
            temperature,
            max_tokens: maxTokens,
            stream: false
          })
        });
        if (!res.ok) throw new Error(`Serwer OpenAI HTTP ${res.status}`);
        const json = await res.json();
        fullText = json?.choices?.[0]?.message?.content || '';
        this.lastModelUsed = `PC · ${this.pcModelId}`;
      }

      const elapsedSec = Math.max(0.15, ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedMs) / 1000);
      const estTokens = Math.max(1, Math.ceil(fullText.length / 3.8));
      this.tokensPerSec = Number((estTokens / elapsedSec).toFixed(1));
      this.totalLocalReplies += 1;

      this.isThinking = false;
      this.isStreaming = false;
      this.streamPulse = 0;
      this.status = 'ready';
      this.statusText = `Aktywny: ${this.lastModelUsed} (${this.tokensPerSec} tok/s)`;
      this.activeAbortController = null;
      this.notify();

      return { ok: Boolean(fullText.trim()), text: fullText.trim(), tokensPerSec: this.tokensPerSec, modelLabel: this.lastModelUsed };
    } catch (err) {
      this.isThinking = false;
      this.isStreaming = false;
      this.streamPulse = 0;
      this.activeAbortController = null;
      const aborted = err?.name === 'AbortError';
      this.status = aborted ? 'ready' : 'error';
      if (!aborted) {
        this.lastError = err?.message || 'Błąd zapytania lokalnego AI.';
        this.statusText = `Błąd modelu: ${this.lastError.slice(0, 80)}`;
      }
      this.notify();
      return { ok: false, text: '', error: this.lastError || 'Przerwano' };
    }
  }

  async generateCompanionBanter({ topic = 'idleAmbient', ekotoneJoy = 0.85, puffikDist = 2.6, environmentName = 'Studio' } = {}) {
    if (!this.isReady() || !this.driveIdleConversations || this.isThinking || this.isStreaming) {
      return null;
    }

    const topicHint = {
      greeting: 'maluchy właśnie podeszły blisko siebie i witają się wesoło',
      far: 'Puffik odszedł na drugi koniec przestrzeni i woła do Ekotone',
      handGuided: 'użytkownik przed chwilą prowadził niebieskiego Puffika ręką po scenie',
      petCare: 'użytkownik właśnie głaskał Ekotone',
      sleepyWhisper: 'jeden ze stworków przysypia i mówią do siebie szeptem',
      idleAmbient: 'w pokoju jest spokojna cisza i obserwują hologram'
    }[topic] || 'spokojna chwila w studiu 3D';

    const stageHint = puffikSpeechEvolution.getLlmStylePrompt();
    const prompt = `Sytuacja w scenie (${environmentName}, dystans ${puffikDist}m, radość ${Math.round(ekotoneJoy * 100)}%): ${topicHint}.
Poziom rozwoju mowy Puffika: ${stageHint}
Napisz dokładnie 2 bardzo krótkie, urocze kwestie po polsku (maksymalnie 11 słów każda), bez emoji i bez nawiasów:
PUFFIK: <kwestia małego niebieskiego przyjaciela z szafirowymi oczami dopasowana do jego etapu mowy>
EKOTONE: <odpowiedź starszego brata Ekotone>`;

    const res = await this.generateChat({
      messages: [{ role: 'user', content: prompt }],
      systemPrompt: 'Jesteś reżyserem krótkich dialogów dwóch zaprzyjaźionych stworków 3D po polsku. Zawsze zwracaj dokładnie dwie linijki zaczynające się od PUFFIK: i EKOTONE:.',
      maxTokens: 96,
      temperature: 0.78
    });

    if (!res.ok || !res.text) return null;
    const lines = res.text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parsed = [];
    for (const line of lines) {
      const mPuff = line.match(/^PUFFIK\s*:\s*(.+)$/i);
      const mEko = line.match(/^EKOTONE\s*:\s*(.+)$/i);
      if (mPuff && mPuff[1]) parsed.push({ speaker: 'puffik', text: mPuff[1].replace(/^["„]|["”]$/g, '').slice(0, 110) });
      else if (mEko && mEko[1]) parsed.push({ speaker: 'ekotone', text: mEko[1].replace(/^["„]|["”]$/g, '').slice(0, 110) });
    }
    if (parsed.length >= 2) {
      const pLine = parsed.find((t) => t.speaker === 'puffik')?.text || '';
      puffikSpeechEvolution.recordExperience('ai_sync', { utterance: pLine });
      return parsed.slice(0, 3);
    }
    return null;
  }

  getSnapshot() {
    return {
      provider: this.provider,
      webgpuModelId: this.webgpuModelId,
      loadedWebgpuModelId: this.loadedWebgpuModelId,
      pcModelId: this.pcModelId,
      ollamaEndpoint: this.ollamaEndpoint,
      lmstudioEndpoint: this.lmstudioEndpoint,
      detectedPcModels: [...this.detectedPcModels],
      pcConnected: this.pcConnected,
      autoSyncHologram: this.autoSyncHologram,
      driveIdleConversations: this.driveIdleConversations,
      status: this.status,
      statusText: this.statusText,
      loadProgress: this.loadProgress,
      lastError: this.lastError,
      lastCorsHint: this.lastCorsHint,
      ready: this.isReady(),
      activeModelShort: this.getShortModelName(this.getActiveModelId()),
      isThinking: this.isThinking,
      isStreaming: this.isStreaming,
      streamPulse: this.streamPulse,
      tokensPerSec: this.tokensPerSec,
      totalLocalReplies: this.totalLocalReplies,
      lastModelUsed: this.lastModelUsed
    };
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snap = this.getSnapshot();
    this.listeners.forEach(fn => {
      try { fn(snap); } catch {}
    });
  }
}

export const localModelBridge = new LocalModelBridge();
