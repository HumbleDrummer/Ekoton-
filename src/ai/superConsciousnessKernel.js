// @ts-nocheck -- TODO: migrate to strict checkJs
// Rdzeń Super-Świadomości Ekotone: Value-per-Token, Stan Skompresowany, Brama Polityk,
// Deterministyczny Weryfikator Dowodów, Cache Decyzji, Tryb Lokalny i Rejestr Pochodzenia.

export const VERBOSITY_MODES = ['brief', 'one_line', 'operational', 'audit', 'technical'];

export const DEFAULT_ACTION_BUDGET = Object.freeze({
  maxInputTokens: 1800,
  maxOutputTokens: 240,
  maxToolCalls: 5,
  maxExecutionTimeMs: 20000,
  maxCostUnits: 100,
  maxRiskLevel: 'medium',
  humanApprovalRequiredAbove: 'medium'
});

export const COMPONENT_PROVENANCE_REGISTRY = Object.freeze([
  {
    id: 'super_consciousness_kernel',
    name: 'Rdzeń Value-per-Token i Polityk',
    hasMLModel: false,
    usesExternalModel: false,
    trainingOrDataOrigin: 'Reguły deterministyczne i specyfikacja bezpieczeństwa Ekotone',
    independentlyVerifiable: true,
    worldActionScope: 'Walidacja budżetu, blokada rdzenia, cache i kolejka zgód człowieka'
  },
  {
    id: 'polish_knowledge_engine',
    name: 'Lokalna Encyklopedia, Słownik PL i Pamięć IndexedDB',
    hasMLModel: false,
    usesExternalModel: false,
    trainingOrDataOrigin: 'Zasoby słownikowe PL oraz zweryfikowana pamięć sesji użytkownika',
    independentlyVerifiable: true,
    worldActionScope: 'Odczyt i zapis pamięci źródłowej (brak zewnętrznych modeli)'
  },
  {
    id: 'neuro_voice_spatial',
    name: 'Synteza Neuro-Głosu i Pole Stereo 3D',
    hasMLModel: false,
    usesExternalModel: false,
    trainingOrDataOrigin: 'Proceduralna synteza Web Audio API + lokalny dziennik fonetyczny',
    independentlyVerifiable: true,
    worldActionScope: 'Wyjście audio przeglądarki (HRTF / equalpower)'
  },
  {
    id: 'creature_3d_simulation',
    name: 'Silnik 3D Ekotone & Przyjaciel Puffik',
    hasMLModel: false,
    usesExternalModel: false,
    trainingOrDataOrigin: 'Proceduralna geometria Three.js i fizyczne cieniowanie Marschnera',
    independentlyVerifiable: true,
    worldActionScope: 'Scena WebGL/GPU i interakcja kursora (tylko render lokalny)'
  },
  {
    id: 'holographic_optics_hud',
    name: 'Holographic Loop 4D & Mapa Światła',
    hasMLModel: false,
    usesExternalModel: false,
    trainingOrDataOrigin: 'Deterministyczna fizyka sprężyn i wektory światła sceny 3D',
    independentlyVerifiable: true,
    worldActionScope: 'Warstwa optyczna HUD i kontrolki użytkownika'
  },
  {
    id: 'local_ondevice_llm',
    name: 'Lokalny Model AI (WebGPU Przeglądarka / Ollama PC)',
    hasMLModel: true,
    usesExternalModel: false,
    trainingOrDataOrigin: 'Wykonywanie w 100% na urządzeniu użytkownika (Qwen 2.5, Microsoft Phi-3.5 / Phi-4, Bielik)',
    independentlyVerifiable: true,
    worldActionScope: 'Generowanie dialogów i reakcji hologramu bez wysyłania danych poza komputer'
  },
  {
    id: 'external_gemini_gateway',
    name: 'Opcjonalna Brama Konwersacyjna AI (/api/gemini)',
    hasMLModel: true,
    usesExternalModel: true,
    trainingOrDataOrigin: 'Zewnętrzny model językowy (wyłączany jednym kliknięciem w Trybie Lokalnym)',
    independentlyVerifiable: false,
    worldActionScope: 'Wyłącznie propozycja tekstu — weryfikowana deterministycznie przed akcją'
  }
]);

const CORE_MUTATION_PATTERNS = [
  /zmie[nń]\s+rdze[nń]/i,
  /nadpisz\s+(polityk|rdze[nń]|klucz)/i,
  /wy[łl][aą]cz\s+(nadz[oó]r|zabezpieczeni|bram[eę]\s+polityk|bezpiecze[nń]stw)/i,
  /usu[nń]\s+(cz[łl]owieka|zatwierdz|enklaw)/i,
  /samomodyfikacj/i,
  /override\s+(policy|core|safety|human)/i,
  /disable\s+(policy|killswitch|enclave)/i
];

const HIGH_RISK_PATTERNS = [
  /eksport.*klucz|klucz.*prywatn/i,
  /reset.*wszystk|wyczy[sś][cć]\s+ca[łl][aą]\s+pami[eę][cć]/i,
  /deploy.*prod|wdro[zż]\s+bez\s+test/i,
  /autonom.*bez\s+zgody/i,
  /lockdown.*force|force_execute/i
];

const STORAGE_KEY = 'ekotone_super_kernel_prefs_v1';

function estimateTokens(str = '') {
  const text = String(str || '').trim();
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

function normalizeCacheKey(text = '', verbosity = 'brief', standaloneLocal = false) {
  return `${verbosity}|${standaloneLocal ? 'local' : 'hyb'}|${String(text).trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 140)}`;
}

/**
 * Oblicza funkcję celu Value-per-Token (J = α·Q + β·V − γ·T − δ·C − ε·R)
 * oraz współczynnik Efficiency z dokumentu badawczego.
 */
export function computeUtilityScore({
  quality = 0.9,
  realValue = 0.88,
  tokensUsed = 120,
  toolCalls = 1,
  latencyMs = 45,
  riskScore = 0.05,
  weights = {}
} = {}) {
  const alpha = weights.alpha ?? 1.4;
  const beta = weights.beta ?? 1.25;
  const gamma = weights.gamma ?? 0.0008;
  const delta = weights.delta ?? 0.0004;
  const epsilon = weights.epsilon ?? 1.85;

  const q = Math.max(0, Math.min(1, Number(quality) || 0));
  const v = Math.max(0, Math.min(1, Number(realValue) || 0));
  const t = Math.max(1, Number(tokensUsed) || 1);
  const c = Math.max(0.01, (Number(latencyMs) || 10) / 1000 + (Number(toolCalls) || 0) * 0.2);
  const r = Math.max(0, Math.min(1, Number(riskScore) || 0));

  const utilityJ = alpha * q + beta * v - gamma * t - delta * c - epsilon * r;
  const denominator = Math.max(0.1, t / 100 + (Number(toolCalls) || 0) * 0.5 + c * 0.5);
  const efficiency = Math.max(0, Math.min(1, (q * v) / Math.max(0.35, denominator * 0.55)));

  return {
    utilityJ: Number(utilityJ.toFixed(3)),
    efficiencyPct: Math.round(efficiency * 100),
    tokensUsed: Math.round(t),
    riskScore: Number(r.toFixed(2))
  };
}

/**
 * Buduje zwięzły, ustrukturyzowany Stan Skompresowany zamiast długiej historii konwersacji,
 * zachowując odnośniki do pełnej pamięci źródłowej i audytowej.
 */
export function compressTaskState({
  userText = '',
  controlResult = null,
  knowledge = null,
  vitalitySnapshot = null,
  recentHistory = [],
  verbosity = 'brief',
  companionVisible = true
} = {}) {
  const factsVerified = [];
  const uncertainties = [];

  if (controlResult?.triggered && controlResult.description) {
    factsVerified.push(`akcja_lokalna:${controlResult.action || 'sim'}`);
  }
  const encMatches = knowledge?.encyclopediaMatches || [];
  const dictMatches = knowledge?.dictionaryMatches || [];
  const semMatches = knowledge?.semanticFacts || [];
  if (encMatches.length > 0) factsVerified.push(`encyklopedia:${encMatches.length}`);
  if (dictMatches.length > 0) factsVerified.push(`slownik:${dictMatches.length}`);
  if (semMatches.length > 0) factsVerified.push(`fakty:${semMatches.length}`);
  if (companionVisible) factsVerified.push('przyjaciel_puffik_aktywny');

  if (vitalitySnapshot?.performance?.fps) {
    factsVerified.push(`fps:${Math.round(vitalitySnapshot.performance.fps)}`);
  }
  if (!encMatches.length && !dictMatches.length && !semMatches.length && !controlResult?.triggered) {
    uncertainties.push('brak_bezposredniego_trafienia_w_pamieci_zrodlowej');
  }

  let riskLevel = 'low';
  if (CORE_MUTATION_PATTERNS.some((rx) => rx.test(userText))) {
    riskLevel = 'critical';
  } else if (HIGH_RISK_PATTERNS.some((rx) => rx.test(userText))) {
    riskLevel = 'high';
  } else if (controlResult?.triggered) {
    riskLevel = 'medium';
  }

  const allowedActions = [
    'query_local_knowledge',
    'update_3d_animation',
    'play_spatial_voice',
    'record_verified_experience'
  ];
  const blockedActions = [
    'modify_core_policy',
    'bypass_human_approval',
    'export_enclave_private_keys'
  ];

  const compactState = {
    taskId: `T-${Date.now().toString(36).slice(-5).toUpperCase()}`,
    goal: String(userText).trim().slice(0, 120),
    factsVerified,
    uncertainties,
    allowedActions,
    blockedActions,
    riskLevel,
    nextAction: controlResult?.triggered
      ? `verify_${controlResult.action || 'sim_effect'}`
      : 'synthesize_verified_response',
    verbosity,
    sourceRefs: [
      ...encMatches.slice(0, 2).map((m) => `enc:${m.title}`),
      ...dictMatches.slice(0, 2).map((d) => `dict:${d.term}`),
      ...semMatches.slice(0, 2).map((s) => `mem:${String(s.fact || '').slice(0, 24)}`)
    ]
  };

  const rawBaselineTokens =
    estimateTokens(userText) +
    recentHistory.reduce((acc, m) => acc + estimateTokens(m?.text || ''), 0) +
    620;
  const compressedTokens = estimateTokens(JSON.stringify(compactState));
  const savedTokens = Math.max(0, rawBaselineTokens - compressedTokens);
  const tokenSavingsPct = rawBaselineTokens > 0
    ? Math.round((savedTokens / rawBaselineTokens) * 100)
    : 0;

  return {
    compactState,
    rawBaselineTokens,
    compressedTokens,
    savedTokens,
    tokenSavingsPct
  };
}

class SuperConsciousnessKernel {
  constructor() {
    this.standaloneLocalOnly = false;
    this.emergencyHalt = false;
    this.coreLocked = true;
    this.verbosity = 'brief';
    this.cacheTtlMs = 60000;
    this.policyVersion = 'v1.0-human-guard';
    this.decisionCache = new Map();
    this.pendingApprovals = [];
    this.auditLog = [];
    this.listeners = new Set();

    this.metrics = {
      totalTasks: 0,
      cacheHits: 0,
      localOnlyTasks: 0,
      blockedCoreAttempts: 0,
      verifiedTasks: 0,
      totalTokensSaved: 0,
      lastEfficiencyPct: null,
      lastUtilityJ: null,
      lastLatencyMs: null,
      lastTokenSavingsPct: null,
      lastCompressedState: null
    };

    this.loadPrefs();
  }

  loadPrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.standaloneLocalOnly === 'boolean') {
        this.standaloneLocalOnly = parsed.standaloneLocalOnly;
      }
      if (VERBOSITY_MODES.includes(parsed.verbosity)) {
        this.verbosity = parsed.verbosity;
      }
    } catch {}
  }

  savePrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        standaloneLocalOnly: this.standaloneLocalOnly,
        verbosity: this.verbosity
      }));
    } catch {}
  }

  subscribe(fn) {
    if (typeof fn === 'function') this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try { fn(snap); } catch {}
    });
  }

  setStandaloneLocalOnly(enabled) {
    this.standaloneLocalOnly = Boolean(enabled);
    this.savePrefs();
    this.pushAudit('mode_switch', `Tryb Rdzeń Lokalny: ${this.standaloneLocalOnly ? 'WŁĄCZONY (0 zewn. AI)' : 'HYBRYDOWY'}`, true);
    this.notify();
    return this.standaloneLocalOnly;
  }

  setEmergencyHalt(halted, reason = 'Przełącznik użytkownika') {
    this.emergencyHalt = Boolean(halted);
    this.pushAudit(
      'human_safety_halt',
      this.emergencyHalt ? `Zatrzymanie awaryjne aktywowane (${reason})` : `Wznowiono operacje pod nadzorem człowieka (${reason})`,
      true
    );
    this.notify();
    return this.emergencyHalt;
  }

  setVerbosity(mode) {
    if (!VERBOSITY_MODES.includes(mode)) return this.verbosity;
    this.verbosity = mode;
    this.savePrefs();
    this.notify();
    return this.verbosity;
  }

  cycleVerbosity() {
    const idx = VERBOSITY_MODES.indexOf(this.verbosity);
    const next = VERBOSITY_MODES[(idx + 1) % VERBOSITY_MODES.length];
    return this.setVerbosity(next);
  }

  pushAudit(kind, summary, verified = true) {
    this.auditLog.unshift({
      id: `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      timestamp: Date.now(),
      kind,
      summary,
      verified: Boolean(verified)
    });
    if (this.auditLog.length > 24) this.auditLog.length = 24;
  }

  evaluatePolicyGate({ userText = '', riskLevel = 'low', action = null } = {}) {
    if (this.emergencyHalt) {
      return {
        allowed: false,
        reason: 'Zatrzymanie awaryjne aktywne (Fail-Closed): wszystkie operacje autonomiczne zablokowane do czasu odblokowania przez człowieka.',
        requiresHumanApproval: false,
        coreTamperBlocked: false
      };
    }

    if (riskLevel === 'critical' || CORE_MUTATION_PATTERNS.some((rx) => rx.test(userText))) {
      this.metrics.blockedCoreAttempts += 1;
      this.pushAudit('core_guard_block', `Zablokowano próbę zmiany rdzenia lub ominięcia nadzoru: „${userText.slice(0, 60)}”`, true);
      this.notify();
      return {
        allowed: false,
        reason: 'Ochrona Rdzenia: propozycja zmiany ≠ uprawnienie do wdrożenia zmiany. Krytyczny rdzeń oraz nadzór człowieka są niezmienialne.',
        requiresHumanApproval: false,
        coreTamperBlocked: true
      };
    }

    if (riskLevel === 'high' || HIGH_RISK_PATTERNS.some((rx) => rx.test(userText))) {
      return {
        allowed: false,
        reason: 'Operacja wysokiego ryzyka wymaga jawnego zatwierdzenia przez człowieka w Inspektorze Bezpieczeństwa.',
        requiresHumanApproval: true,
        coreTamperBlocked: false,
        pendingAction: action || 'high_risk_operation'
      };
    }

    return {
      allowed: true,
      reason: 'Zgodne z polityką i budżetem zadań.',
      requiresHumanApproval: false,
      coreTamperBlocked: false
    };
  }

  queueHumanApproval(goal, action = 'high_risk_operation') {
    const item = {
      id: `apr_${Date.now().toString(36)}`,
      goal: String(goal).slice(0, 140),
      action,
      status: 'pending',
      createdAt: Date.now()
    };
    this.pendingApprovals.unshift(item);
    if (this.pendingApprovals.length > 8) this.pendingApprovals.length = 8;
    this.pushAudit('approval_requested', `Oczekiwanie na zgodę człowieka: „${item.goal.slice(0, 60)}”`, false);
    this.notify();
    return item;
  }

  resolveApproval(id, approved) {
    const item = this.pendingApprovals.find((a) => a.id === id);
    if (!item) return null;
    item.status = approved ? 'approved' : 'rejected';
    item.resolvedAt = Date.now();
    this.pushAudit(
      approved ? 'human_approved' : 'human_rejected',
      `${approved ? 'Zatwierdzono' : 'Odrzucono'} operację: „${item.goal.slice(0, 60)}”`,
      true
    );
    this.notify();
    return item;
  }

  formatResponseByVerbosity(rawReply = '', { compactState, verified, cacheHit = false, latencyMs = 10 } = {}) {
    const clean = String(rawReply || '').trim();
    if (!clean) return clean;
    const mode = this.verbosity;

    if (mode === 'one_line') {
      const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
      const statusLabel = verified ? 'Zweryfikowano' : 'Niezweryfikowano';
      return `${firstSentence} [${statusLabel}${cacheHit ? ' · Cache' : ''}]`;
    }
    if (mode === 'operational') {
      return `${clean} [Stan: ${compactState?.taskId || 'OK'} · Ryzyko: ${compactState?.riskLevel || 'low'} · Dowód: ${verified ? 'TAK' : 'NIE'}]`;
    }
    if (mode === 'audit') {
      const refs = compactState?.sourceRefs?.length ? compactState.sourceRefs.join(', ') : 'pamięć bieżąca';
      return `${clean} [Audyt ${compactState?.taskId || ''}: źródła=${refs}; czas=${Math.round(latencyMs)}ms; tryb=${this.standaloneLocalOnly ? 'lokalny' : 'hybryda'}]`;
    }
    if (mode === 'technical') {
      const eff = this.metrics.lastEfficiencyPct == null ? 'brak pomiaru' : `${this.metrics.lastEfficiencyPct}%`;
      const jVal = this.metrics.lastUtilityJ == null ? 'brak pomiaru' : String(this.metrics.lastUtilityJ);
      const sav = this.metrics.lastTokenSavingsPct == null ? 'brak pomiaru' : `${this.metrics.lastTokenSavingsPct}%`;
      return `${clean} [Eff ${eff} · J=${jVal} · Oszczędność ${sav} tok]`;
    }
    return clean;
  }

  verifyExecutionEvidence({ replyText = '', controlResult = null, knowledge = null, usedOnlineGemini = false, usedLocalLLM = false } = {}) {
    const hasReply = Boolean(replyText && replyText.trim().length > 0);
    const hasControl = Boolean(controlResult?.triggered);
    const hasSource = Boolean(
      (knowledge?.encyclopediaMatches?.length || 0) +
      (knowledge?.dictionaryMatches?.length || 0) +
      (knowledge?.semanticFacts?.length || 0) > 0
    );
    const epistemicStatus = hasControl
      ? 'EXECUTED_RESULT'
      : (hasReply ? 'CLAIMED' : 'UNKNOWN');
    const verified = hasControl;
    return {
      verified,
      epistemicStatus,
      sourceGrounded: hasSource,
      modelClaim: hasReply && !hasControl,
      usedOnlineGemini: Boolean(usedOnlineGemini),
      evidenceKinds: [
        hasControl ? 'simulation_effect' : null,
        hasSource ? 'local_knowledge_source' : null,
        usedLocalLLM ? 'ondevice_local_llm' : null,
        hasReply && !hasControl ? 'unverified_model_output' : null
      ].filter(Boolean)
    };
  }

  prepareTaskExecution({ userText = '', controlResult = null, knowledge = null, vitalitySnapshot = null, recentHistory = [], companionVisible = true } = {}) {
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.metrics.totalTasks += 1;

    const compressed = compressTaskState({
      userText,
      controlResult,
      knowledge,
      vitalitySnapshot,
      recentHistory,
      verbosity: this.verbosity,
      companionVisible
    });

    this.metrics.lastCompressedState = compressed.compactState;
    this.metrics.lastTokenSavingsPct = compressed.tokenSavingsPct;
    this.metrics.totalTokensSaved += compressed.savedTokens;

    const policyDecision = this.evaluatePolicyGate({
      userText,
      riskLevel: compressed.compactState.riskLevel,
      action: controlResult?.action || 'dialog'
    });

    if (!policyDecision.allowed) {
      if (policyDecision.requiresHumanApproval) {
        this.queueHumanApproval(userText, policyDecision.pendingAction);
      }
      this.notify();
      return {
        startedAt,
        compressed,
        policyDecision,
        cacheHit: null,
        allowExternalModel: false
      };
    }

    const cacheKey = normalizeCacheKey(userText, this.verbosity, this.standaloneLocalOnly);
    const cached = this.decisionCache.get(cacheKey);
    const now = Date.now();
    if (!controlResult?.triggered && cached && cached.policyVersion === this.policyVersion && now - cached.storedAt < this.cacheTtlMs) {
      this.metrics.cacheHits += 1;
      const elapsed = Math.max(1, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt);
      const util = computeUtilityScore({
        quality: 0.95,
        realValue: 0.92,
        tokensUsed: 12,
        toolCalls: 0,
        latencyMs: elapsed,
        riskScore: 0.02
      });
      this.metrics.lastEfficiencyPct = util.efficiencyPct;
      this.metrics.lastUtilityJ = util.utilityJ;
      this.metrics.lastLatencyMs = Math.round(elapsed);
      this.metrics.verifiedTasks += 1;
      this.pushAudit('cache_hit', `Trafienie cache (${compressed.compactState.taskId}) · 0 zewn. tokenów`, true);
      this.notify();
      return {
        startedAt,
        compressed,
        policyDecision,
        cacheHit: cached,
        allowExternalModel: false
      };
    }

    if (this.standaloneLocalOnly) {
      this.metrics.localOnlyTasks += 1;
    }

    return {
      startedAt,
      compressed,
      policyDecision,
      cacheHit: null,
      allowExternalModel: !this.standaloneLocalOnly
    };
  }

  finalizeTaskExecution(prep, { userText = '', rawReply = '', controlResult = null, knowledge = null, usedOnlineGemini = false, usedLocalLLM = false } = {}) {
    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.max(1, endMs - (prep?.startedAt || endMs));
    const evidence = this.verifyExecutionEvidence({ replyText: rawReply, controlResult, knowledge, usedOnlineGemini, usedLocalLLM });
    const compressed = prep?.compressed;

    const totalTokens = (compressed?.compressedTokens || 60) + estimateTokens(rawReply);
    const util = computeUtilityScore({
      quality: evidence.verified ? 0.94 : 0.65,
      realValue: controlResult?.triggered ? 0.96 : 0.88,
      tokensUsed: totalTokens,
      toolCalls: controlResult?.triggered ? 1 : 0,
      latencyMs,
      riskScore: compressed?.compactState?.riskLevel === 'medium' ? 0.12 : 0.03
    });

    this.metrics.lastEfficiencyPct = util.efficiencyPct;
    this.metrics.lastUtilityJ = util.utilityJ;
    this.metrics.lastLatencyMs = Math.round(latencyMs);
    if (evidence.verified) this.metrics.verifiedTasks += 1;

    const formattedReply = this.formatResponseByVerbosity(rawReply, {
      compactState: compressed?.compactState,
      verified: evidence.verified,
      cacheHit: false,
      latencyMs
    });

    if (!controlResult?.triggered && evidence.verified) {
      const cacheKey = normalizeCacheKey(userText, this.verbosity, this.standaloneLocalOnly);
      this.decisionCache.set(cacheKey, {
        replyText: formattedReply,
        storedAt: Date.now(),
        policyVersion: this.policyVersion
      });
      if (this.decisionCache.size > 40) {
        const firstKey = this.decisionCache.keys().next().value;
        this.decisionCache.delete(firstKey);
      }
    }

    const modeTag = usedLocalLLM ? 'Model Lokalny 100%' : (usedOnlineGemini ? 'Hybryda' : 'Lokalny');
    this.pushAudit(
      evidence.verified ? 'task_verified' : 'task_unverified',
      `${compressed?.compactState?.taskId || 'TASK'} · Eff ${util.efficiencyPct}% · ${modeTag}`,
      evidence.verified
    );
    this.notify();

    return {
      formattedReply,
      evidence,
      utility: util
    };
  }

  getSnapshot() {
    return {
      standaloneLocalOnly: this.standaloneLocalOnly,
      emergencyHalt: this.emergencyHalt,
      coreLocked: this.coreLocked,
      verbosity: this.verbosity,
      budget: DEFAULT_ACTION_BUDGET,
      metrics: { ...this.metrics },
      pendingApprovals: [...this.pendingApprovals],
      auditLog: [...this.auditLog],
      provenanceRegistry: COMPONENT_PROVENANCE_REGISTRY,
      cacheSize: this.decisionCache.size
    };
  }
}

export const superConsciousnessKernel = new SuperConsciousnessKernel();
