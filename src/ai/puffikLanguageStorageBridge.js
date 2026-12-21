// @ts-nocheck -- TODO: migrate to strict checkJs
// Most Pamięci Trwałej Mowy Puffika (Local Storage Bridge v2)
// Atomowo synchronizuje i utrwala wyuczone wzorce językowe, słownik, wagi intencji oraz postęp
// ewolucji mowy Puffika pomiędzy sesjami przeglądarki, z sumą kontrolną FNV-1a, kopią zapasową,
// migracją starszych kluczy oraz synchronizacją między kartami (storage event + flush przy zamknięciu).

export const BRIDGE_STORAGE_KEY = 'ekotone_puffik_language_bridge_v1';
export const BRIDGE_BACKUP_KEY = 'ekotone_puffik_language_bridge_backup_v1';
export const LEGACY_EVOLUTION_KEY = 'ekotone_puffik_speech_evolution_v1';
export const LEGACY_MEMORY_KEY = 'ekotone_puffik_speech_memory_v1';
export const BRIDGE_SCHEMA_VERSION = 2;

function safeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {}
  return null;
}

export function computeLanguageBridgeChecksum(payload) {
  const canonical = JSON.stringify({
    v: Number(payload?.schemaVersion || BRIDGE_SCHEMA_VERSION),
    evo: payload?.evolution || null,
    mem: payload?.memory || null
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function createEmptyEnvelope() {
  return {
    schemaVersion: BRIDGE_SCHEMA_VERSION,
    revision: 0,
    sessionCount: 1,
    updatedAt: 0,
    checksum: '',
    evolution: null,
    memory: null
  };
}

export class PuffikLanguageStorageBridge {
  constructor() {
    this.providers = new Map();
    this.lifecycleAttached = false;
    this.isApplyingExternal = false;
    this.memoryFallbackRaw = null;
    this.envelope = null;
    this.sessionIncremented = false;

    this.envelope = this.loadOrMigrateEnvelope();
    this.attachLifecycleHooks();
  }

  readKeyRaw(key) {
    const ls = safeLocalStorage();
    if (!ls) return this.memoryFallbackRaw;
    try {
      return ls.getItem(key);
    } catch {
      return this.memoryFallbackRaw;
    }
  }

  writeKeyRaw(key, val) {
    const ls = safeLocalStorage();
    if (!ls) {
      if (key === BRIDGE_STORAGE_KEY) this.memoryFallbackRaw = val;
      return false;
    }
    try {
      ls.setItem(key, val);
      return true;
    } catch {
      if (key === BRIDGE_STORAGE_KEY) this.memoryFallbackRaw = val;
      return false;
    }
  }

  parseVerifiedEnvelope(raw) {
    if (!raw || typeof raw !== 'string') return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      if (parsed.schemaVersion !== BRIDGE_SCHEMA_VERSION) return null;
      const expected = computeLanguageBridgeChecksum(parsed);
      if (parsed.checksum && parsed.checksum !== expected) {
        return null;
      }
      return {
        schemaVersion: BRIDGE_SCHEMA_VERSION,
        revision: Math.max(0, Number(parsed.revision) || 0),
        sessionCount: Math.max(1, Number(parsed.sessionCount) || 1),
        updatedAt: Math.max(0, Number(parsed.updatedAt) || 0),
        checksum: expected,
        evolution: parsed.evolution && typeof parsed.evolution === 'object' ? parsed.evolution : null,
        memory: parsed.memory && typeof parsed.memory === 'object' ? parsed.memory : null
      };
    } catch {
      return null;
    }
  }

  loadOrMigrateEnvelope() {
    const primary = this.parseVerifiedEnvelope(this.readKeyRaw(BRIDGE_STORAGE_KEY));
    if (primary) {
      if (!this.sessionIncremented && (primary.evolution || primary.memory)) {
        primary.sessionCount += 1;
        this.sessionIncremented = true;
      }
      return primary;
    }

    const backup = this.parseVerifiedEnvelope(this.readKeyRaw(BRIDGE_BACKUP_KEY));
    if (backup) {
      if (!this.sessionIncremented && (backup.evolution || backup.memory)) {
        backup.sessionCount += 1;
        this.sessionIncremented = true;
      }
      this.commitEnvelope(backup, { skipNotify: true });
      return backup;
    }

    // Automatyczna migracja ze starszych kluczy v1 (evolution + memory)
    const env = createEmptyEnvelope();
    let migrated = false;

    try {
      const rawEvo = this.readKeyRaw(LEGACY_EVOLUTION_KEY);
      if (rawEvo) {
        const parsedEvo = JSON.parse(rawEvo);
        if (parsedEvo && typeof parsedEvo === 'object') {
          env.evolution = parsedEvo;
          migrated = true;
        }
      }
    } catch {}

    try {
      const rawMem = this.readKeyRaw(LEGACY_MEMORY_KEY);
      if (rawMem) {
        const parsedMem = JSON.parse(rawMem);
        if (parsedMem && typeof parsedMem === 'object') {
          env.memory = parsedMem;
          migrated = true;
        }
      }
    } catch {}

    if (migrated) {
      env.revision = 1;
      env.sessionCount = 2;
      env.updatedAt = Date.now();
      this.sessionIncremented = true;
      this.commitEnvelope(env, { skipNotify: true });
    }

    return env;
  }

  commitEnvelope(nextEnv, { syncLegacy = true } = {}) {
    if (!nextEnv) return null;
    const envelope = {
      schemaVersion: BRIDGE_SCHEMA_VERSION,
      revision: Math.max(1, Number(nextEnv.revision) || 1),
      sessionCount: Math.max(1, Number(nextEnv.sessionCount) || 1),
      updatedAt: Date.now(),
      checksum: '',
      evolution: nextEnv.evolution || null,
      memory: nextEnv.memory || null
    };
    envelope.checksum = computeLanguageBridgeChecksum(envelope);
    this.envelope = envelope;

    const serialized = JSON.stringify(envelope);
    this.writeKeyRaw(BRIDGE_STORAGE_KEY, serialized);
    this.writeKeyRaw(BRIDGE_BACKUP_KEY, serialized);

    if (syncLegacy) {
      if (envelope.evolution) {
        this.writeKeyRaw(LEGACY_EVOLUTION_KEY, JSON.stringify(envelope.evolution));
      }
      if (envelope.memory) {
        this.writeKeyRaw(LEGACY_MEMORY_KEY, JSON.stringify(envelope.memory));
      }
    }

    return envelope;
  }

  readEvolutionState() {
    if (!this.envelope) this.envelope = this.loadOrMigrateEnvelope();
    return this.envelope?.evolution ? { ...this.envelope.evolution } : null;
  }

  writeEvolutionState(evolutionState) {
    if (this.isApplyingExternal) return this.getStatus();
    if (!this.envelope) this.envelope = this.loadOrMigrateEnvelope();
    const next = {
      ...this.envelope,
      revision: (this.envelope?.revision || 0) + 1,
      evolution: evolutionState ? { ...evolutionState, persistedAt: Date.now() } : null
    };
    this.commitEnvelope(next);
    return this.getStatus();
  }

  readMemoryState() {
    if (!this.envelope) this.envelope = this.loadOrMigrateEnvelope();
    return this.envelope?.memory ? { ...this.envelope.memory } : null;
  }

  writeMemoryState(memoryState) {
    if (this.isApplyingExternal) return this.getStatus();
    if (!this.envelope) this.envelope = this.loadOrMigrateEnvelope();
    const next = {
      ...this.envelope,
      revision: (this.envelope?.revision || 0) + 1,
      memory: memoryState ? { ...memoryState, persistedAt: Date.now() } : null
    };
    this.commitEnvelope(next);
    return this.getStatus();
  }

  registerProvider(name, { getState, applyExternalState } = {}) {
    if (!name) return;
    const list = this.providers.get(name) || [];
    list.push({ getState, applyExternalState });
    this.providers.set(name, list);
  }

  flushAllProviders() {
    if (!this.envelope) this.envelope = this.loadOrMigrateEnvelope();
    let changed = false;
    const next = {
      ...this.envelope,
      revision: (this.envelope?.revision || 0) + 1
    };

    const evoProviders = this.providers.get('evolution') || [];
    const primaryEvo = evoProviders[0];
    if (primaryEvo?.getState) {
      const evoState = primaryEvo.getState();
      if (evoState) {
        next.evolution = { ...evoState, persistedAt: Date.now() };
        changed = true;
      }
    }

    const memProviders = this.providers.get('memory') || [];
    const primaryMem = memProviders[0];
    if (primaryMem?.getState) {
      const memState = primaryMem.getState();
      if (memState) {
        next.memory = { ...memState, persistedAt: Date.now() };
        changed = true;
      }
    }

    if (changed) {
      this.commitEnvelope(next);
    }
    return this.getStatus();
  }

  reloadFromStorage({ notifyProviders = true } = {}) {
    const loaded = this.parseVerifiedEnvelope(this.readKeyRaw(BRIDGE_STORAGE_KEY))
      || this.parseVerifiedEnvelope(this.readKeyRaw(BRIDGE_BACKUP_KEY));
    if (!loaded) return false;
    this.envelope = loaded;

    if (notifyProviders) {
      this.isApplyingExternal = true;
      try {
        const evoProviders = this.providers.get('evolution') || [];
        for (const p of evoProviders) {
          if (p?.applyExternalState && loaded.evolution) {
            p.applyExternalState(loaded.evolution);
          }
        }
        const memProviders = this.providers.get('memory') || [];
        for (const p of memProviders) {
          if (p?.applyExternalState && loaded.memory) {
            p.applyExternalState(loaded.memory);
          }
        }
      } finally {
        this.isApplyingExternal = false;
      }
    }
    return true;
  }

  attachLifecycleHooks() {
    if (this.lifecycleAttached || typeof window === 'undefined') return;
    this.lifecycleAttached = true;

    if (typeof window.addEventListener === 'function') {
      window.addEventListener('storage', (ev) => {
        if (!ev || (ev.key !== BRIDGE_STORAGE_KEY && ev.key !== BRIDGE_BACKUP_KEY)) return;
        this.reloadFromStorage({ notifyProviders: true });
      });

      const flush = () => {
        try {
          this.flushAllProviders();
        } catch {}
      };
      window.addEventListener('pagehide', flush);
      window.addEventListener('beforeunload', flush);
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          try {
            this.flushAllProviders();
          } catch {}
        }
      });
    }
  }

  exportUnifiedSnapshot() {
    this.flushAllProviders();
    const env = this.envelope || createEmptyEnvelope();
    return {
      protocol: 'EKOTONE-PUFFIK-LANGUAGE-BRIDGE-V2',
      schemaVersion: BRIDGE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      revision: env.revision,
      sessionCount: env.sessionCount,
      checksum: env.checksum,
      evolution: env.evolution,
      memory: env.memory
    };
  }

  importUnifiedSnapshot(rawInput) {
    const parsed = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Nieprawidłowy format pliku kopii pamięci Puffika.');
    }

    const next = createEmptyEnvelope();
    next.revision = Math.max(1, (this.envelope?.revision || 0) + 1);
    next.sessionCount = Math.max(1, Number(parsed.sessionCount) || this.envelope?.sessionCount || 1);

    if (parsed.evolution && typeof parsed.evolution === 'object') {
      next.evolution = parsed.evolution;
    } else if (this.envelope?.evolution) {
      next.evolution = this.envelope.evolution;
    }

    if (parsed.memory && typeof parsed.memory === 'object') {
      next.memory = parsed.memory;
    } else if (Array.isArray(parsed.lexicon) || parsed.weights) {
      // Kompatybilność wsteczna z eksportem V1 z puffikSpeechMemory
      next.memory = {
        weights: parsed.weights,
        config: parsed.config,
        lexicon: parsed.lexicon,
        patterns: Array.isArray(parsed.patterns) ? parsed.patterns : [],
        cycles: Array.isArray(parsed.recentCycles) ? parsed.recentCycles : (Array.isArray(parsed.cycles) ? parsed.cycles : []),
        totalCycles: Number(parsed.totalCycles) || 0,
        accurateCycles: Number(parsed.accurateCycles) || 0,
        correctedCycles: Number(parsed.correctedCycles) || 0,
        lastAccuracyPct: Number(parsed.lastAccuracyPct) || 76
      };
    }

    this.commitEnvelope(next);
    this.reloadFromStorage({ notifyProviders: true });
    return this.getStatus();
  }

  getStatus() {
    const env = this.envelope || createEmptyEnvelope();
    return {
      schemaVersion: BRIDGE_SCHEMA_VERSION,
      storageAvailable: Boolean(safeLocalStorage()),
      revision: env.revision || 0,
      sessionCount: env.sessionCount || 1,
      updatedAt: env.updatedAt || 0,
      checksum: env.checksum || '',
      hasPersistedData: Boolean(env.evolution || env.memory)
    };
  }
}

export const puffikLanguageStorageBridge = new PuffikLanguageStorageBridge();
